import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "../context";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { meaningChoices, textChoices } from "../lib/questions";
import { shuffle } from "../lib/random";
import type { Session } from "../lib/session";
import { speak } from "../lib/speech";
import { Count, EmptyGame, GameIntro, GameTop, Note } from "./chrome";

const COLS = 3;
const MAX_STONES = 5;

interface Q {
  key: string; // word key (for memory)
  kind: "meaning" | "word"; // English → meaning, or meaning → English
  prompt: string;
  options: string[]; // one per column
  answer: string;
  explain: string;
  say: string;
  stone: string;
}

const threeOf = (choices: string[], answer: string) => shuffle([answer, ...shuffle(choices.filter((c) => c !== answer)).slice(0, COLS - 1)]);

function buildQuestions(s: Session): Q[] {
  const out: Q[] = [];
  const reps = s.items.length <= 3 ? 3 : s.items.length <= 6 ? 2 : 1;
  for (let r = 0; r < reps; r++)
    for (const [i, item] of s.items.entries()) {
      if ((i + r) % 2 === 0) {
        const q = meaningChoices(s, item, 4);
        out.push({ key: item.id, kind: "meaning", prompt: item.text, options: threeOf(q.choices, q.answer), answer: q.answer, explain: `${item.text} = ${item.ja}`, say: item.text, stone: item.text });
      } else {
        const q = textChoices(s, item, 4);
        out.push({ key: item.id, kind: "word", prompt: item.ja, options: threeOf(q.choices, q.answer), answer: q.answer, explain: `${item.ja} = ${item.text}`, say: item.text, stone: item.text });
      }
    }
  const q = shuffle(out).slice(0, 15);
  for (let i = 1; i < q.length; i++) if (q[i].key === q[i - 1].key && i + 1 < q.length) [q[i], q[i + 1]] = [q[i + 1], q[i]];
  return q;
}

type Phase = "fall" | "good" | "bad" | "over";

/**
 * Stack: a block falls into one of three columns, each labelled with an answer. Tap a column
 * to steer the block in and drop it. Right answers clear a stone from the tallest pile; wrong
 * ones leave a stone behind. If a column fills up, the round is over.
 */
export default function Stack({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const qs = useMemo(() => buildQuestions(session), [session]);
  const [started, setStarted] = useState(false);
  const [qi, setQi] = useState(0);
  const [col, setCol] = useState(1);
  const [phase, setPhase] = useState<Phase>("fall");
  const [stones, setStones] = useState<string[][]>(() => Array.from({ length: COLS }, () => []));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [clearing, setClearing] = useState<number | null>(null);
  const wellRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const yRef = useRef(0);
  const dropRef = useRef(false);
  const colRef = useRef(1);
  const stats = useRef({ correct: 0, score: 0, results: {} as Record<string, boolean>, maxCombo: 0, combo: 0 });
  const stonesRef = useRef(stones);
  stonesRef.current = stones;
  const q = qs[qi];

  const geometry = () => {
    const h = wellRef.current?.clientHeight ?? 500;
    const stoneH = Math.min(46, h / (MAX_STONES + 3.2));
    return { h, stoneH, blockH: stoneH * 1.7 };
  };

  const land = useCallback(
    (c: number) => {
      const ok = q.options[c] === q.answer;
      const st = stats.current;
      if (ok) {
        st.combo++;
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.correct++;
        const { h, blockH } = geometry();
        const height = 1 - yRef.current / Math.max(1, h - blockH);
        const mult = Math.min(3, 1 + Math.floor(st.combo / 3) * 0.5);
        st.score += Math.round((100 + Math.max(0, height) * 120) * mult);
        if (!(q.key in st.results)) st.results[q.key] = true;
        sfx.correct();
        haptic.good();
        speak(q.say); // after the chime
        setPhase("good");
        // Reward: clear a stone from the tallest column.
        const cur = stonesRef.current;
        const tallest = cur.reduce((best, s, i) => (s.length > cur[best].length ? i : best), 0);
        if (cur[tallest].length) {
          setClearing(tallest);
          setTimeout(() => setStones((now) => now.map((s, i) => (i === tallest ? s.slice(0, -1) : s))), 350);
        }
      } else {
        st.combo = 0;
        st.results[q.key] = false;
        sfx.wrong();
        haptic.bad();
        speak(q.say); // after the buzzer
        const next = stonesRef.current.map((s, i) => (i === c ? [...s, q.stone] : s));
        setStones(next);
        setPhase(next[c].length >= MAX_STONES ? "over" : "bad");
      }
      setScore(st.score);
      setCombo(st.combo);
    },
    [q],
  );

  // Falling loop (direct DOM updates for smoothness)
  useEffect(() => {
    if (!started || phase !== "fall" || !q) return;
    const { h, stoneH, blockH } = geometry();
    const fallSec = Math.max(4.2, (9.5 - session.difficulty * 0.8) * Math.pow(0.965, qi));
    yRef.current = 0;
    dropRef.current = false;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const c = colRef.current;
      const floor = h - stones[c].length * stoneH - blockH - 6;
      yRef.current += (dropRef.current ? h * 2.6 : h / fallSec) * dt;
      if (yRef.current >= floor) {
        yRef.current = floor;
        if (blockRef.current) blockRef.current.style.transform = `translateY(${floor}px)`;
        land(c);
        return;
      }
      if (blockRef.current) blockRef.current.style.transform = `translateY(${yRef.current}px)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, phase, qi]);

  // After feedback: next block, or finish
  useEffect(() => {
    if (phase === "fall") return;
    const timer = setTimeout(
      () => {
        setClearing(null);
        const st = stats.current;
        if (phase === "over" || qi + 1 >= qs.length) {
          onDone({ score: st.score, correct: st.correct, total: qs.length, failed: phase === "over", results: st.results, maxCombo: st.maxCombo });
          return;
        }
        const start = Math.floor(Math.random() * COLS);
        colRef.current = start;
        setCol(start);
        setQi(qi + 1);
        setPhase("fall");
      },
      phase === "good" ? 900 : phase === "bad" ? 2200 : 1800,
    );
    return () => clearTimeout(timer);
  }, [phase, qi, qs.length, onDone]);

  const steer = (c: number) => {
    if (phase !== "fall" || !started) return;
    colRef.current = c;
    setCol(c);
    dropRef.current = true;
    sfx.tap();
    haptic.tap();
  };

  if (!q) return <EmptyGame game="stack" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__stack = { answerCol: q.options.indexOf(q.answer), phase };
  const { stoneH, blockH } = geometry();
  const danger = Math.max(...stones.map((s) => s.length)) >= MAX_STONES - 1;
  const en = q.kind === "meaning"; // the block shows English, the columns Japanese

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="stack" onQuit={onQuit} progress={(qi + (phase !== "fall" ? 1 : 0)) / qs.length} score={score} combo={combo} right={<Count i={qi} n={qs.length} />} />

      <div className="px-4 text-center">
        <div className="text-[11px] font-black tracking-[0.18em] text-mute uppercase">{en ? t("この単語の意味は？", "What does it mean?") : t("この意味の英単語は？", "Which English word?")}</div>
        <div className="mt-1 flex h-10 items-center justify-center">
          {phase === "bad" || phase === "over" ? <Note>{q.explain}</Note> : phase === "good" ? <Note tone="good">✓ {q.explain}</Note> : null}
        </div>
      </div>

      {/* Well */}
      <div ref={wellRef} className={`relative mx-4 mt-1 flex-1 overflow-hidden rounded-[26px] border ${danger ? "border-rose/40" : "border-line"} bg-black/20`}>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-sky/10 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-rose/35" style={{ bottom: MAX_STONES * stoneH }} />
        <div className="absolute inset-0 grid grid-cols-3">
          {Array.from({ length: COLS }, (_, i) => (
            <button key={i} aria-label={`${t("列", "Column")} ${i + 1}: ${q.options[i]}`} onClick={() => steer(i)} className={`relative border-white/5 ${i ? "border-l" : ""} ${col === i && phase === "fall" ? "bg-white/[0.04]" : ""}`}>
              <div className="absolute inset-x-1.5 bottom-1.5 flex flex-col-reverse gap-1">
                {stones[i].map((s, j) => (
                  <div
                    key={j}
                    className={`flex items-center justify-center truncate rounded-xl bg-gradient-to-b from-[#3b4b46] to-[#2a3733] px-1 text-sm font-extrabold text-white/55 shadow-inner ${clearing === i && j === stones[i].length - 1 ? "opacity-0" : ""}`}
                    style={{ height: stoneH - 4 }}
                  >
                    <span className="truncate">{s}</span>
                  </div>
                ))}
              </div>
            </button>
          ))}
        </div>
        {started && (
          <div
            key={qi}
            ref={blockRef}
            className="pointer-events-none absolute top-0 left-0 px-1.5"
            style={{ width: `${100 / COLS}%`, transform: "translateY(0px)", marginLeft: `${(col * 100) / COLS}%`, transition: "margin-left 0.12s ease-out" }}
          >
            <div
              className={`flex items-center justify-center rounded-2xl px-1.5 text-center text-ink shadow-[0_10px_24px_-6px_rgba(0,0,0,0.6)] ${
                phase === "good" ? "anim-pop bg-mint" : phase === "bad" || phase === "over" ? "anim-shake bg-[#ffb3bf]" : "bg-gradient-to-b from-[#fffdf3] to-[#e7e0c6]"
              }`}
              style={{ height: blockH, boxShadow: phase === "fall" ? "0 0 22px rgba(108,196,255,0.45)" : undefined }}
            >
              <span className={`line-clamp-2 leading-tight font-black break-words ${en ? (q.prompt.length > 10 ? "text-base" : "text-xl") : `jp ${q.prompt.length > 6 ? "text-sm" : "text-lg"}`}`}>{q.prompt}</span>
            </div>
          </div>
        )}
      </div>

      {/* Answer labels */}
      <div className="safe-bottom grid grid-cols-3 gap-2 px-4 pt-2.5 pb-5">
        {q.options.map((o, i) => {
          let cls = "glass";
          if (phase !== "fall") {
            if (o === q.answer) cls = "bg-mint/20 ring-2 ring-mint";
            else if (i === col) cls = "bg-rose/15 ring-2 ring-rose/60";
          } else if (i === col) cls = "glass ring-2 ring-sky/60";
          return (
            <button key={`${qi}-${i}`} onClick={() => steer(i)} className={`press anim-up flex min-h-16 items-center justify-center rounded-2xl px-1.5 py-2 text-center leading-tight font-extrabold ${cls} ${en ? "jp text-[13px]" : "text-sm"}`}>
              <span className="line-clamp-3 break-words">{o}</span>
            </button>
          );
        })}
      </div>

      {!started && (
        <GameIntro game="stack" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("ブロックが落ちてきます。下の3つの答えから正しいものの", "A block falls. ")}
          <b className="text-white">{t("列をタップ", "Tap the column")}</b>
          {t("して落とそう。間違えると石が積もります。てっぺんまで積もったら終わり！", " with the right answer to drop it there. Wrong answers pile up as stones. Don't let a column reach the top!")}
        </GameIntro>
      )}
    </div>
  );
}
