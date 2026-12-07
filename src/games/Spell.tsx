import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "../context";
import { PARTICLES } from "../content/phrases";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { chunks, letterTiles, textDecoys } from "../lib/questions";
import { shuffle } from "../lib/random";
import type { Item, Session } from "../lib/session";
import { speak } from "../lib/speech";
import { useProgress } from "../lib/store";
import { Icon } from "../components/ui";
import { Count, GameIntro, GameTop, Note } from "./chrome";

type Unit = "letter" | "chunk" | "word";
interface Seg {
  label: string;
  slot: boolean; // built by Andy (otherwise shown: spaces, hyphens, apostrophes)
}
interface Tile {
  id: number;
  label: string;
}
interface Round {
  item: Item;
  unit: Unit;
  segs: Seg[];
  tiles: Tile[];
}

const FILLER = ["the", "a", "to", "of", "for", "with", "it", "my"];

/** Split a word or phrase into the pieces Andy puts together. */
export function segsOf(text: string): { unit: Unit; segs: Seg[] } {
  const t = text.trim();
  if (/\s/.test(t)) return { unit: "word", segs: t.split(/(\s+)/).filter(Boolean).map((p) => ({ label: /\s/.test(p) ? " " : p, slot: !/\s/.test(p) })) };
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length <= 7) return { unit: "letter", segs: [...t].map((ch) => ({ label: ch, slot: /[A-Za-z]/.test(ch) })) };
  const segs: Seg[] = [];
  for (const part of t.split(/([^A-Za-z]+)/).filter(Boolean)) {
    if (!/[A-Za-z]/.test(part)) {
      segs.push({ label: part, slot: false });
      continue;
    }
    let i = 0;
    for (const c of chunks(part)) {
      segs.push({ label: part.slice(i, i + c.length), slot: true });
      i += c.length;
    }
  }
  return { unit: "chunk", segs };
}

function buildRounds(s: Session): Round[] {
  const reps = s.items.length <= 3 ? 2 : 1;
  const list: Item[] = [];
  for (let r = 0; r < reps; r++) list.push(...shuffle(s.items));
  const items = list.slice(0, 8);
  for (let i = 1; i < items.length; i++) if (items[i].id === items[i - 1].id && i + 1 < items.length) [items[i], items[i + 1]] = [items[i + 1], items[i]];
  let id = 0;
  return items.map((item) => {
    const { unit, segs } = segsOf(item.text);
    const real = segs.filter((x) => x.slot).map((x) => x.label);
    const has = new Set(real.map((x) => x.toLowerCase()));
    let labels: string[];
    if (unit === "letter") {
      labels = letterTiles(item.text, Math.min(3, 2 + s.difficulty), Math.random);
    } else if (unit === "chunk") {
      const extra: string[] = [];
      for (const d of textDecoys(s, item, 3)) for (const c of chunks(d.replace(/[^A-Za-z]/g, ""))) if (c.length > 1 && !has.has(c) && !extra.includes(c)) extra.push(c);
      labels = shuffle([...real, ...shuffle(extra).slice(0, 2)]);
    } else {
      const particle = real.some((w) => PARTICLES.includes(w.toLowerCase()));
      const pool = shuffle(particle ? PARTICLES : FILLER).filter((w) => !has.has(w));
      labels = shuffle([...real, ...pool.slice(0, real.length >= 3 ? 2 : 3)]);
    }
    return { item, unit, segs, tiles: labels.map((label) => ({ id: id++, label })) };
  });
}

type Phase = "play" | "built" | "burnt";

/** Spell: build the English word from letter tiles before the fuse burns out. */
export default function Spell({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const { showIpa } = useProgress().settings;
  const rounds = useMemo(() => buildRounds(session), [session]);
  const [started, setStarted] = useState(false);
  const [ri, setRi] = useState(0);
  const [filled, setFilled] = useState(0);
  const [used, setUsed] = useState<Set<number>>(new Set());
  const [phase, setPhase] = useState<Phase>("play");
  const [timeLeft, setTimeLeft] = useState(1);
  const [shake, setShake] = useState<number | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [gain, setGain] = useState<string | null>(null);
  const misses = useRef(0); // wrong taps on the current piece
  const clean = useRef(true); // no mistakes or hints in this round
  const results = useRef<Record<string, boolean>>({});
  const stats = useRef({ correct: 0, score: 0, maxCombo: 0 });
  const startRef = useRef(0);

  const round = rounds[ri];
  const slots = useMemo(() => round.segs.map((x, i) => (x.slot ? i : -1)).filter((i) => i >= 0), [round]);
  const perPiece = round.unit === "letter" ? 1500 : 2600;
  const duration = (6500 + slots.length * perPiece) * (1 - session.difficulty * 0.06);
  const need = slots[filled] !== undefined ? round.segs[slots[filled]].label.toLowerCase() : "";
  const track = (ok: boolean) => {
    const k = round.item.id;
    results.current[k] = ok && results.current[k] !== false;
  };

  useEffect(() => {
    startRef.current = performance.now();
  }, [ri, started]);

  const next = useCallback(() => {
    if (ri + 1 >= rounds.length) {
      const st = stats.current;
      onDone({ score: st.score, correct: st.correct, total: rounds.length, failed: false, results: results.current, maxCombo: st.maxCombo });
      return;
    }
    setRi(ri + 1);
    setFilled(0);
    setUsed(new Set());
    setPhase("play");
    setTimeLeft(1);
    setGain(null);
    setHint(null);
    misses.current = 0;
    clean.current = true;
  }, [ri, rounds.length, onDone]);

  // Fuse
  useEffect(() => {
    if (!started || phase !== "play") return;
    let raf = 0;
    const tick = () => {
      const left = 1 - (performance.now() - startRef.current) / duration;
      setTimeLeft(Math.max(0, left));
      if (left <= 0) {
        track(false);
        setStreak(0);
        setPhase("burnt");
        sfx.wrong();
        haptic.bad();
        speak(round.item.text, true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, phase, duration, round]);

  useEffect(() => {
    if (phase === "play") return;
    const timer = setTimeout(next, phase === "built" ? 1500 : 2800);
    return () => clearTimeout(timer);
  }, [phase, next]);

  const hintTile = () => round.tiles.find((x) => !used.has(x.id) && x.label.toLowerCase() === need)?.id ?? null;

  const tap = (tile: Tile) => {
    if (phase !== "play" || used.has(tile.id)) return;
    if (tile.label.toLowerCase() !== need) {
      clean.current = false;
      misses.current++;
      setShake(tile.id);
      setTimeout(() => setShake(null), 360);
      startRef.current -= duration * 0.12;
      setStreak(0);
      if (misses.current >= 2) setHint(hintTile());
      sfx.wrong();
      haptic.bad();
      return;
    }
    sfx.tap();
    haptic.tap();
    misses.current = 0;
    setHint(null);
    setUsed(new Set([...used, tile.id]));
    const n = filled + 1;
    setFilled(n);
    if (n === slots.length) {
      track(clean.current);
      const st = stats.current;
      const s = clean.current ? streak + 1 : 0;
      const mult = Math.min(3, 1 + Math.floor(s / 2) * 0.5);
      const pts = Math.round((60 * slots.length + 80 + timeLeft * 150) * mult * (clean.current ? 1 : 0.5));
      st.score += pts;
      if (clean.current) st.correct++;
      st.maxCombo = Math.max(st.maxCombo, s);
      setScore(st.score);
      setStreak(s);
      setGain(`+${pts}${mult > 1 ? ` ×${mult}` : ""}`);
      setPhase("built");
      sfx.forge();
      haptic.good();
      speak(round.item.text);
    }
  };

  const askHint = () => {
    if (phase !== "play") return;
    clean.current = false;
    startRef.current -= duration * 0.08;
    setHint(hintTile());
    sfx.tap();
  };

  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__spell = { need: slots.slice(filled).map((i) => round.segs[i].label), phase };
  const fuse = timeLeft > 0.5 ? "#d7f75b" : timeLeft > 0.25 ? "#ffc857" : "#ff6b81";
  const letterW = slots.length > 6 ? "w-9" : "w-10";

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="spell" onQuit={onQuit} progress={(ri + (phase !== "play" ? 1 : 0)) / rounds.length} score={score} combo={streak} right={<Count i={ri} n={rounds.length} />} />

      <div className="flex flex-1 flex-col items-center justify-center px-5">
        <div className="text-[11px] font-black tracking-[0.2em] text-mute uppercase">{t("英語でつづろう", "Spell it in English")}</div>
        <div key={ri} className="jp anim-pop mt-2 text-center text-3xl leading-tight font-black">
          {round.item.ja}
        </div>
        {round.item.en && <div className="mt-1 line-clamp-2 max-w-xs text-center text-sm text-mute">{round.item.en}</div>}
        <div className="mt-2 flex items-center gap-2">
          {showIpa && round.item.ipa && <span className="ipa text-sm text-mute">{round.item.ipa}</span>}
          <button onClick={() => speak(round.item.text, true)} aria-label={t("発音を聞く", "Hear the word")} className="press flex h-9 w-9 items-center justify-center rounded-full bg-white/8">
            {Icon.speaker}
          </button>
        </div>

        <div className={`mt-6 flex flex-wrap items-end justify-center gap-1.5 ${phase === "burnt" ? "anim-shake" : ""}`}>
          {round.segs.map((sg, i) => {
            if (!sg.slot) return sg.label === " " ? <span key={i} className="w-3" /> : <span key={i} className="pb-2 text-3xl font-black text-white/70">{sg.label}</span>;
            const n = slots.indexOf(i);
            const done = n < filled || phase !== "play";
            const cur = n === filled && phase === "play";
            return (
              <div
                key={i}
                className={`flex h-14 items-center justify-center rounded-xl text-[26px] font-black transition ${round.unit === "letter" ? letterW : "min-w-14 px-2.5"} ${
                  done
                    ? phase === "burnt" && n >= filled
                      ? "anim-pop bg-rose/80 text-white"
                      : "anim-pop bg-gradient-to-b from-[#fffdf3] to-[#e7e0c6] text-ink shadow-[0_4px_0_#c9c0a3]"
                    : `border-2 border-dashed ${cur ? "border-fire bg-fire/5" : "border-white/15"}`
                } ${phase === "built" ? "shadow-[0_0_26px_rgba(94,230,176,0.7)]" : ""}`}
              >
                {done ? sg.label : ""}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex h-12 items-center">
          {gain ? (
            <span className="anim-pop text-lg font-black text-mint">{gain} ✨</span>
          ) : phase === "burnt" ? (
            <Note>{t(`時間切れ！ 正解は ${round.item.text}`, `Time's up! It's ${round.item.text}`)}</Note>
          ) : null}
        </div>

        <div className="mt-1 flex w-full max-w-xs items-center gap-2">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/8">
            <div className="h-full rounded-full" style={{ width: `${timeLeft * 100}%`, background: fuse, boxShadow: `0 0 12px ${fuse}` }} />
          </div>
          <span className={phase === "play" && timeLeft < 0.3 ? "anim-flicker" : ""}>🔥</span>
        </div>
      </div>

      <div className="safe-bottom px-4 pb-6">
        <div className="flex flex-wrap justify-center gap-2.5">
          {round.tiles.map((tile) => {
            const isUsed = used.has(tile.id);
            return (
              <button
                key={tile.id}
                disabled={phase !== "play" || isUsed || !started}
                onClick={() => tap(tile)}
                className={`press flex h-14 items-center justify-center rounded-2xl bg-gradient-to-b from-[#fffdf3] to-[#e7e0c6] text-2xl font-black text-ink shadow-[0_5px_0_#c9c0a3] active:translate-y-1 active:shadow-none disabled:opacity-25 ${
                  round.unit === "letter" ? "w-14" : "min-w-16 px-3"
                } ${shake === tile.id ? "anim-shake !from-[#ffc2cc] !to-[#ff9db0]" : ""} ${hint === tile.id ? "ring-4 ring-fire" : ""}`}
              >
                {tile.label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex justify-center">
          <button onClick={askHint} disabled={phase !== "play" || !started} className="press rounded-full bg-white/6 px-4 py-2 text-sm font-bold text-mute disabled:opacity-30">
            💡 {t("ヒント", "Hint")}
          </button>
        </div>
      </div>

      {!started && (
        <GameIntro game="spell" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("日本語の意味を見て、", "See the meaning, then ")}
          <b className="text-white">{t("タイルを順番にタップ", "tap the tiles in order")}</b>
          {t("して英単語を作ろう。導火線が燃えつきる前に！ 🔊で発音も聞けます。", " to build the English word before the fuse burns out. 🔊 plays the word.")}
        </GameIntro>
      )}
    </div>
  );
}

