// Pieces every game shares: the top bar, the "how to play" card, teaching notes, answer
// buttons, and a small engine for the quiz-style games (one question at a time).
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GAMES, type GameResult, type ResultInfo } from "../context";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import type { GameId } from "../lib/session";
import { primeSpeech } from "../lib/speech";
import { Button, Hearts, Icon, IconButton } from "../components/ui";

/** Top bar shared by every game. */
export function GameTop({
  game,
  onQuit,
  progress,
  score,
  combo = 0,
  hearts,
  maxHearts = 3,
  right,
}: {
  game: GameId;
  onQuit: () => void;
  progress: number;
  score: number;
  combo?: number;
  hearts?: number;
  maxHearts?: number;
  right?: ReactNode;
}) {
  const t = useT();
  const g = GAMES[game];
  return (
    <div className="safe-top relative z-20 px-4 pt-3">
      <div className="flex items-center gap-3">
        <button aria-label={t("やめる", "Quit")} onClick={onQuit} className="press flex h-10 w-10 items-center justify-center rounded-2xl bg-white/6 text-mute">
          {Icon.close}
        </button>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/8" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, progress) * 100)}>
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${Math.min(1, progress) * 100}%`, background: `linear-gradient(90deg, ${g.from}, ${g.to})`, boxShadow: `0 0 12px ${g.from}88` }}
          />
        </div>
        {hearts !== undefined ? <Hearts n={hearts} max={maxHearts} /> : right}
      </div>
      <div className="mt-2 flex h-6 items-center justify-between px-1">
        <span className="text-lg font-black text-fire tabular-nums">{score.toLocaleString()}</span>
        {combo >= 2 && (
          <span key={combo} className="anim-pop rounded-full bg-fire/15 px-2.5 py-0.5 text-sm font-black text-fire">
            {combo} combo{combo >= 5 ? " 🔥" : ""}
          </span>
        )}
      </div>
    </div>
  );
}

/** Small "3/10" counter for the top bar. */
export const Count = ({ i, n }: { i: number; n: number }) => (
  <span className="min-w-10 text-right text-xs font-black text-mute tabular-nums">
    {Math.min(i + 1, n)}/{n}
  </span>
);

/** "How to play" card shown before a game starts (it also unlocks audio on phones). */
export function GameIntro({ game, children, onStart, onQuit, extra }: { game: GameId; children: ReactNode; onStart: () => void; onQuit: () => void; extra?: ReactNode }) {
  const t = useT();
  const g = GAMES[game];
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-night/85 px-8 text-center backdrop-blur-md">
      {/* It covers the game's own quit button, so it needs its own way back. */}
      <div className="safe-top absolute inset-x-0 top-0 flex px-3 pt-3">
        <IconButton label={t("戻る", "Back")} onClick={onQuit} className="bg-white/8 text-white/80">
          {Icon.close}
        </IconButton>
      </div>
      <div className="relative">
        <div className="absolute inset-2 rounded-[30px] blur-2xl" style={{ background: g.from, opacity: 0.55 }} />
        <div className="jp anim-float relative flex h-28 w-28 items-center justify-center rounded-[30px] text-6xl text-white shadow-2xl" style={{ background: `linear-gradient(140deg, ${g.from}, ${g.to})` }}>
          {g.glyph}
        </div>
      </div>
      <h2 className="mt-6 text-3xl font-black">{t(...g.name)}</h2>
      <div className="mt-3 max-w-xs text-[15px] leading-relaxed text-mute">{children}</div>
      {extra}
      <button
        onClick={() => {
          sfx.unlock();
          primeSpeech();
          sfx.tap();
          haptic.tap();
          onStart();
        }}
        className="press mt-8 rounded-2xl px-12 py-4 text-lg font-black text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.6)]"
        style={{ background: `linear-gradient(140deg, ${g.from}, ${g.to})` }}
      >
        {t("スタート", "Start")}
      </button>
    </div>
  );
}

/** Teaching note shown after an answer. */
export function Note({ children, tone = "bad" }: { children: ReactNode; tone?: "bad" | "good" }) {
  return (
    <div className={`anim-up mx-auto max-w-sm rounded-2xl px-4 py-2 text-center text-sm font-bold ${tone === "bad" ? "bg-rose/12 text-[#ffb3bf]" : "bg-mint/12 text-mint"}`} role="status">
      {children}
    </div>
  );
}

export type ChoiceState = "idle" | "right" | "wrong" | "answer" | "dim";

/** An answer button for the quiz-style games. */
export function Choice({ state, onClick, children, className = "", lang }: { state: ChoiceState; onClick: () => void; children: ReactNode; className?: string; lang?: string }) {
  const look: Record<ChoiceState, string> = {
    idle: "glass",
    right: "anim-pop bg-mint/20 ring-2 ring-mint text-white",
    wrong: "anim-shake bg-rose/15 ring-2 ring-rose/70",
    answer: "bg-mint/10 ring-2 ring-mint/70",
    dim: "glass opacity-45",
  };
  return (
    <button
      lang={lang}
      data-choice=""
      disabled={state !== "idle"}
      onClick={onClick}
      className={`press relative flex min-h-14 w-full items-center justify-center rounded-2xl px-3 py-3 text-center leading-snug font-extrabold transition disabled:cursor-default ${look[state]} ${className}`}
    >
      {children}
      {state === "right" && <span className="absolute top-1/2 right-3 -translate-y-1/2 text-mint">{Icon.check}</span>}
    </button>
  );
}

/** The bar under an answered question: a "next" button (and room for an explanation above it). */
export function NextBar({ onNext, ok }: { onNext: () => void; ok: boolean }) {
  const t = useT();
  return (
    <div className="safe-bottom anim-up px-5 pt-2 pb-5">
      <Button variant={ok ? "primary" : "cream"} className="w-full" onClick={onNext} autoFocus>
        {t("次へ", "Next")} →
      </Button>
    </div>
  );
}

/** Shown when a round can't be built (e.g. no example sentences yet). */
export function EmptyGame({ game, text, onQuit }: { game: GameId; text: string; onQuit: () => void }) {
  const t = useT();
  const g = GAMES[game];
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
      <div className="jp flex h-24 w-24 items-center justify-center rounded-[28px] text-5xl text-white/80 opacity-60" style={{ background: `linear-gradient(140deg, ${g.from}, ${g.to})` }}>
        {g.glyph}
      </div>
      <p className="max-w-xs leading-relaxed text-white/85">{text}</p>
      <Button variant="ghost" onClick={onQuit}>
        {t("戻る", "Back")}
      </Button>
    </div>
  );
}

/** Points for a right answer, with a growing multiplier for a streak. */
export const comboPoints = (base: number, combo: number) => {
  const mult = Math.min(3, 1 + Math.floor(combo / 3) * 0.5);
  return Math.round(base * mult);
};

interface QuizEntry<Q> {
  q: Q;
  retry: boolean; // a second chance at a question missed earlier
}

/**
 * The flow of a quiz-style game: one question at a time, points and combos, and every
 * missed question asked once more at the end (that try doesn't change the result).
 */
export function useQuiz<Q>(questions: Q[], keyOf: (q: Q) => string, onDone: (r: GameResult) => void, opts: { retry?: boolean; autoNext?: number } = {}) {
  const { retry = true, autoNext = 1300 } = opts;
  const queue = useRef<QuizEntry<Q>[]>(questions.map((q) => ({ q, retry: false })));
  const st = useRef({ score: 0, combo: 0, maxCombo: 0, correct: 0, results: {} as Record<string, boolean>, info: {} as Record<string, ResultInfo> });
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [, render] = useState(0);
  const iRef = useRef(0);
  const finished = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  const entry = queue.current[i] as QuizEntry<Q> | undefined;

  const next = useCallback(() => {
    const cur = iRef.current;
    if (cur + 1 >= queue.current.length) {
      if (finished.current) return;
      finished.current = true;
      const s = st.current;
      done.current({ score: s.score, correct: s.correct, total: questions.length, failed: false, results: s.results, info: s.info, maxCombo: s.maxCombo });
      return;
    }
    iRef.current = cur + 1;
    setI(cur + 1);
    setPicked(null);
    setOk(null);
  }, [questions.length]);

  /** Record an answer. `choice` identifies the button pressed. */
  const answer = (choice: string, right: boolean, o: { points?: number; info?: ResultInfo } = {}) => {
    if (!entry || picked !== null) return;
    const s = st.current;
    const k = keyOf(entry.q);
    if (o.info) s.info[k] = o.info;
    if (!entry.retry) {
      if (right) s.correct++;
      s.results[k] = right && s.results[k] !== false;
    }
    if (right) {
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.score += comboPoints((o.points ?? 100) * (entry.retry ? 0.5 : 1), s.combo);
      sfx.correct();
      haptic.good();
    } else {
      s.combo = 0;
      sfx.wrong();
      haptic.bad();
      const later = queue.current.slice(i + 1).some((e) => keyOf(e.q) === k);
      if (retry && !entry.retry && !later) queue.current.push({ q: entry.q, retry: true });
    }
    setPicked(choice);
    setOk(right);
    render((n) => n + 1);
  };

  // Right answers move on by themselves; after a mistake Andy taps "Next" when he's read the note.
  useEffect(() => {
    if (ok !== true || !autoNext) return;
    const timer = setTimeout(next, autoNext);
    return () => clearTimeout(timer);
  }, [ok, next, autoNext]);

  return {
    i,
    q: entry?.q,
    isRetry: entry?.retry ?? false,
    n: queue.current.length,
    picked,
    ok,
    answer,
    next,
    score: st.current.score,
    combo: st.current.combo,
    /** The look of an answer button, once answered. */
    stateOf: (choice: string, isAnswer: boolean): ChoiceState => (picked === null ? "idle" : choice === picked ? (ok ? "right" : "wrong") : isAnswer ? "answer" : "dim"),
  };
}
