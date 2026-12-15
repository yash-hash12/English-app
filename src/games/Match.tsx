import { useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "../context";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { overlaps } from "../lib/questions";
import { shuffle } from "../lib/random";
import type { Item, Session } from "../lib/session";
import { speak } from "../lib/speech";
import { EmptyGame, GameIntro, GameTop, Note } from "./chrome";

interface Card {
  pair: number;
  side: "en" | "ja";
}
interface Pair {
  id: number;
  item: Item;
}

const PER_BOARD = 6;

export function buildBoards(s: Session): Pair[][] {
  const boards: Pair[][] = [[], []];
  let id = 0;
  const used = new Set<string>();
  // No two cards with the same text, or meanings that overlap, on one board.
  const fits = (bd: Pair[], item: Item) => bd.length < PER_BOARD && !bd.some((x) => overlaps(x.item.ja, item.ja) || x.item.text.toLowerCase() === item.text.toLowerCase());
  const put = (bd: Pair[], item: Item) => {
    bd.push({ id: id++, item });
    used.add(item.id);
  };
  for (const item of shuffle(s.items)) {
    const bd = boards.find((b) => fits(b, item));
    if (bd) put(bd, item);
  }
  // Too few words, or too many sharing a meaning? Top each board up to 4 pairs (from the
  // round's spare words if it has them, else from the pool).
  for (const bd of boards) {
    if (!bd.length) continue;
    for (const item of s.fill ?? shuffle(s.pool)) {
      if (bd.length >= 4) break;
      if (!used.has(item.id) && fits(bd, item)) put(bd, item);
    }
  }
  return boards.filter((b) => b.length >= 2);
}

const enSize = (text: string) => (text.length <= 7 ? "text-xl" : text.length <= 12 ? "text-base" : "text-sm");

/** Match: a calm board of pairs. Tap an English word, then its Japanese meaning. */
export default function Match({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const boards = useMemo(() => buildBoards(session), [session]);
  const [started, setStarted] = useState(false);
  const [bi, setBi] = useState(0);
  const board = useMemo(() => boards[bi] ?? [], [boards, bi]);
  const cards = useMemo<Card[]>(() => shuffle(board.flatMap((p) => [{ pair: p.id, side: "en" as const }, { pair: p.id, side: "ja" as const }])), [board]);
  const [sel, setSel] = useState<Card | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<Card[]>([]);
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const missed = useRef(new Set<number>());
  const results = useRef<Record<string, boolean>>({});
  const stats = useRef({ correct: 0, score: 0, combo: 0, maxCombo: 0 });
  const total = boards.reduce((n, b) => n + b.length, 0);
  const done = boards.slice(0, bi).reduce((n, b) => n + b.length, 0) + matched.size;
  const pairOf = (id: number) => board.find((p) => p.id === id)!;

  // Board cleared → next board / finish
  useEffect(() => {
    if (!board.length || matched.size < board.length) return;
    const timer = setTimeout(() => {
      if (bi + 1 < boards.length) {
        setBi(bi + 1);
        setMatched(new Set());
        setSel(null);
        setNote(null);
      } else {
        const st = stats.current;
        onDone({ score: st.score, correct: st.correct, total, failed: false, results: results.current, maxCombo: st.maxCombo });
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [matched, board, bi, boards.length, onDone, total]);

  const choose = (c: Card) => {
    if (matched.has(c.pair) || wrong.length) return;
    if (!sel || sel.side === c.side) {
      setSel(sel && sel.pair === c.pair && sel.side === c.side ? null : c);
      // An English card's sound is its word; other taps click.
      if (c.side === "en" && !(sel && sel.pair === c.pair)) speak(pairOf(c.pair).item.text);
      else sfx.tap();
      haptic.tap();
      return;
    }
    const st = stats.current;
    if (sel.pair === c.pair) {
      const p = pairOf(c.pair);
      const clean = !missed.current.has(p.id);
      st.combo++;
      st.maxCombo = Math.max(st.maxCombo, st.combo);
      if (clean) st.correct++;
      st.score += Math.round((clean ? 120 : 50) * Math.min(3, 1 + Math.floor(st.combo / 3) * 0.5));
      results.current[p.item.id] = clean && results.current[p.item.id] !== false;
      setScore(st.score);
      setCombo(st.combo);
      setMatched(new Set([...matched, p.id]));
      setSel(null);
      setNote({ text: `${p.item.text} = ${p.item.ja}`, good: true });
      sfx.correct();
      haptic.good();
      speak(p.item.text); // after the chime
    } else {
      const en = sel.side === "en" ? pairOf(sel.pair) : pairOf(c.pair);
      missed.current.add(en.id);
      results.current[en.item.id] = false;
      st.combo = 0;
      setCombo(0);
      setWrong([sel, c]);
      setNote({ text: `${en.item.text} = ${en.item.ja}`, good: false });
      sfx.wrong();
      haptic.bad();
      setTimeout(() => {
        setWrong([]);
        setSel(null);
      }, 650);
    }
  };

  if (!boards.length) return <EmptyGame game="match" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  return (
    <div className="relative flex h-full flex-col">
      <GameTop
        game="match"
        onQuit={onQuit}
        progress={done / total}
        score={score}
        combo={combo}
        right={
          <span className="text-xs font-black text-mute tabular-nums">
            {bi + 1}/{boards.length}
          </span>
        }
      />
      <div className="px-4 text-center text-[11px] font-black tracking-[0.18em] text-mute uppercase">{t("英語と意味のペアを見つけよう", "Match each word with its meaning")}</div>
      <div className="mt-1 flex h-10 items-center justify-center px-4">{note && <Note tone={note.good ? "good" : "bad"}>{note.text}</Note>}</div>

      <div key={bi} className="stagger safe-bottom grid flex-1 auto-rows-fr grid-cols-3 gap-2.5 px-4 pt-1 pb-6">
        {cards.map((c) => {
          const p = pairOf(c.pair);
          const isSel = sel?.pair === c.pair && sel.side === c.side;
          const isWrong = wrong.some((w) => w.pair === c.pair && w.side === c.side);
          const isDone = matched.has(c.pair);
          const base = isDone
            ? "scale-95 border border-mint/30 bg-mint/10 text-mint"
            : c.side === "en"
              ? "bg-gradient-to-b from-[#fffdf3] to-[#e7e0c6] text-ink shadow-[0_5px_0_#c9c0a3]"
              : "border border-pink/25 bg-gradient-to-b from-pink/20 to-violet/5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]";
          return (
            // The wrapper takes the board's entrance animation, so the card's own shake isn't overridden by it.
            <div key={`${c.pair}${c.side}`} className="flex">
              <button
                data-pair={c.pair}
                data-side={c.side}
                data-done={isDone || undefined}
                onClick={() => choose(c)}
                disabled={isDone}
                className={`press relative flex min-h-20 flex-1 items-center justify-center rounded-2xl px-1.5 text-center break-words transition duration-300 ${base} ${isSel ? "scale-[1.04] ring-4 ring-pink" : ""} ${isWrong ? "anim-shake ring-4 ring-rose" : ""}`}
              >
                {isDone && (
                  <span aria-hidden className="absolute top-1.5 right-2 text-xs font-black">
                    ✓
                  </span>
                )}
                {c.side === "en" ? (
                  <span className={`leading-tight font-black ${enSize(p.item.text)} ${isDone ? "opacity-70" : ""}`}>{p.item.text}</span>
                ) : (
                  <span className={`jp line-clamp-3 text-[13px] leading-tight font-extrabold ${isDone ? "opacity-70" : ""}`}>{p.item.ja}</span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {!started && (
        <GameIntro game="match" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("時間制限なしのゆったりゲーム。", "A calm one with no timer. ")}
          <b className="text-white">{t("英単語（白いカード）", "Tap an English word (white card)")}</b>
          {t("をタップしてから、その意味のカードをタップしよう。", ", then the card with its meaning.")}
        </GameIntro>
      )}
    </div>
  );
}
