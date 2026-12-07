import { useEffect, useMemo, useRef, useState } from "react";
import type { GameResult, ResultInfo, SpecialProps } from "../context";
import { soundSet, type SoundPair, type SoundSet } from "../content/sounds";
import { sfx } from "../lib/audio";
import { haptic } from "../lib/haptics";
import { useT } from "../lib/i18n";
import { shuffle } from "../lib/random";
import { canListen, canSpeak, listenOnce, speak, speakAll } from "../lib/speech";
import { Button, Icon } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, comboPoints, useQuiz } from "./chrome";

/** Sounds training: hear L vs R (and other pairs) and pick the word, or say it and see what the phone heard. */
export default function Sounds({ set, onDone, onQuit }: SpecialProps) {
  const t = useT();
  const [base, mode] = set.split(":");
  const ss = soundSet(base);
  if (!ss) return <EmptyGame game="sounds" text={t("このセットは見つかりませんでした。", "This set wasn't found.")} onQuit={onQuit} />;
  if (!canSpeak()) return <EmptyGame game="sounds" text={t("この端末では音声が使えないため、このトレーニングはできません。", "This device can't play speech, so this training isn't available.")} onQuit={onQuit} />;
  if (mode === "say") {
    if (!canListen()) return <EmptyGame game="sounds" text={t("この端末では音声認識が使えません。「聞き分け」で練習しよう！", "Speech recognition isn't available on this device. Try the listening practice!")} onQuit={onQuit} />;
    return <SayIt ss={ss} onDone={onDone} onQuit={onQuit} />;
  }
  return <HearIt ss={ss} onDone={onDone} onQuit={onQuit} />;
}

function Tip({ ss }: { ss: SoundSet }) {
  const t = useT();
  return (
    <details className="glass mx-5 rounded-2xl px-4 py-2.5 text-sm">
      <summary className="cursor-pointer font-bold text-fire">👄 {t("音の出し方のコツ", "How to make these sounds")}</summary>
      <p className="mt-2 leading-relaxed text-white/85">{t(...ss.tip)}</p>
    </details>
  );
}

// --- Listen and pick ----------------------------------------------------------------

interface HearQ {
  pair: SoundPair;
  play: "a" | "b";
}

const pairKey = (p: SoundPair) => `snd:${p.a}|${p.b}`;

/** Two choices means guessing gets half right, so stars need more than usual. */
const hearStars = (r: GameResult) => {
  const acc = r.correct / Math.max(1, r.total);
  return acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : acc >= 0.6 ? 1 : 0;
};

function HearIt({ ss, onDone, onQuit }: { ss: SoundSet; onDone: SpecialProps["onDone"]; onQuit: () => void }) {
  const t = useT();
  const qs = useMemo<HearQ[]>(() => shuffle(ss.pairs).slice(0, 10).map((pair) => ({ pair, play: Math.random() < 0.5 ? "a" : "b" })), [ss]);
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(qs, (q) => pairKey(q.pair), (r) => onDone({ ...r, stars: hearStars(r) }), { autoNext: 1700 });
  const q = quiz.q;

  useEffect(() => {
    if (started && q && quiz.i > 0) {
      const timer = setTimeout(() => speak(q.pair[q.play], true), 250);
      return () => clearTimeout(timer);
    }
  }, [started, quiz.i, q]);

  if (!q) return <EmptyGame game="sounds" text={t("このセットで出せる問題が足りませんでした。", "This set doesn't have enough pairs.")} onQuit={onQuit} />;
  const word = q.pair[q.play];
  const pick = (side: "a" | "b") => {
    const p = q.pair;
    const info: ResultInfo = { text: `${p.a} / ${p.b}`, ja: `${p.ja[0]} / ${p.ja[1]}`, say: `${p.a}, ${p.b}` };
    quiz.answer(side, side === q.play, { info });
    // Hear them side by side: first the one that was played.
    setTimeout(() => speakAll(q.play === "a" ? [p.a, p.b] : [p.b, p.a], true, 0.8), 300);
  };

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="sounds" onQuit={onQuit} progress={(quiz.i + (quiz.picked ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />
      <Tip ss={ss} />

      <div className="flex flex-1 flex-col items-center justify-center px-5">
        <div className="text-[11px] font-black tracking-[0.18em] text-mute uppercase">
          {quiz.isRetry ? t("もう一度！", "Once more!") + " · " : ""}
          {t(`${ss.label[0]} と ${ss.label[1]}、どっちに聞こえた？`, `${ss.label[0]} or ${ss.label[1]}: which did you hear?`)}
        </div>
        <div className="mt-6 flex items-center gap-4">
          <button
            onClick={() => speak(word, true)}
            aria-label={t("もう一度聞く", "Play again")}
            className="press flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-[#c6f05a] to-[#2fb98c] text-ink shadow-[0_0_40px_rgba(198,240,90,0.4)]"
          >
            <span className="scale-[2.2]">{Icon.speaker}</span>
          </button>
          <button onClick={() => speak(word, true, 0.55)} aria-label={t("ゆっくり聞く", "Play slowly")} className="press flex h-14 w-14 items-center justify-center rounded-full bg-white/8">
            <span className="scale-125">{Icon.turtle}</span>
          </button>
        </div>
        <div className="mt-5 h-14 text-center">
          {quiz.picked && (
            <div className="anim-up text-sm text-white/85">
              {t(`正解は「${word}」`, `It was “${word}”`)}
              <button onClick={() => speakAll([q.pair.a, q.pair.b], true, 0.75)} className="press ml-2 rounded-full bg-white/8 px-3 py-1 text-xs font-bold">
                🔁 {t("聞き比べ", "Compare")}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-3 px-5 ${quiz.picked ? "pb-1" : "safe-bottom pb-6"}`}>
        {(["a", "b"] as const).map((side, i) => (
          <Choice key={side} state={quiz.stateOf(side, side === q.play)} onClick={() => pick(side)} className="min-h-24 flex-col">
            <span className="text-2xl font-black">{q.pair[side]}</span>
            <span className="jp mt-0.5 text-xs font-bold text-mute">{q.pair.ja[i]}</span>
          </Choice>
        ))}
      </div>
      {quiz.picked && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}

      {!started && (
        <GameIntro
          game="sounds"
          onQuit={onQuit}
          onStart={() => {
            setStarted(true);
            speak(qs[0].pair[qs[0].play], true);
          }}
        >
          <b className="text-white">{t(`${ss.label[0]} と ${ss.label[1]}`, `${ss.label[0]} and ${ss.label[1]}`)}</b>
          {t("：読み上げられた単語はどっち？ 最初は難しくても、聞くほど耳が慣れてきます。音を出してね！", ": which word did you hear? It's hard at first, but your ears get used to it. Turn your sound on!")}
        </GameIntro>
      )}
    </div>
  );
}

// --- Say it ------------------------------------------------------------------------------

// Words that sound the same as a target, so the phone writing them still counts.
const SAME_SOUND: Record<string, string[]> = {
  right: ["write", "rite", "wright"],
  light: ["lite"],
  road: ["rode", "rowed"],
  load: ["lode"],
  rain: ["reign", "rein"],
  lane: ["lain"],
  berry: ["bury"],
  flee: ["flea"],
  sink: ["sync"],
  sum: ["some"],
  seem: ["seam"],
  there: ["their", "they're"],
  dough: ["doe"],
  hall: ["haul"],
  fair: ["fare"],
  hair: ["hare"],
  hire: ["higher"],
  feet: ["feat"],
  hear: ["here"],
  see: ["sea"],
  sell: ["cell"],
  sign: ["sine"],
  shoe: ["shoo"],
  steal: ["steel"],
  wheel: ["we'll"],
  but: ["butt"],
  walk: ["wok"],
  heart: ["hart"],
  board: ["bored"],
  fur: ["fir"],
  turn: ["tern"],
  curb: ["kerb"],
  bin: ["been"],
  though: ["tho"],
};

const tokens = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);
const says = (alt: string | undefined, word: string) => {
  if (!alt) return false;
  const ok = new Set([word, ...(SAME_SOUND[word] ?? [])]);
  return tokens(alt).some((x) => ok.has(x));
};

interface SayQ {
  word: string;
  ja: string;
  other: string;
}

type SayPhase = "ready" | "listening" | "right" | "wrong" | "unclear" | "error";

function SayIt({ ss, onDone, onQuit }: { ss: SoundSet; onDone: SpecialProps["onDone"]; onQuit: () => void }) {
  const t = useT();
  const qs = useMemo<SayQ[]>(
    () =>
      shuffle(ss.pairs)
        .slice(0, 8)
        .map((p) => (Math.random() < 0.5 ? { word: p.a, ja: p.ja[0], other: p.b } : { word: p.b, ja: p.ja[1], other: p.a })),
    [ss],
  );
  const [started, setStarted] = useState(false);
  const [qi, setQi] = useState(0);
  const [phase, setPhase] = useState<SayPhase>("ready");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const st = useRef({ score: 0, combo: 0, maxCombo: 0, correct: 0, results: {} as Record<string, boolean>, info: {} as Record<string, ResultInfo> });
  const stop = useRef<(() => void) | null>(null);
  // Each tap on the mic is one attempt. Stopping the mic (Skip, the next word, leaving) makes the
  // browser report "aborted" a moment later; that late answer belongs to an old attempt and is ignored.
  const attempt = useRef(0);
  const q = qs[qi];
  const key = `say:${q.word}`;

  const stopListening = () => {
    attempt.current++;
    stop.current?.();
    stop.current = null;
  };

  useEffect(() => stopListening, []);

  const finishWord = (ok: boolean) => {
    const s = st.current;
    s.results[key] = ok;
    s.info[key] = { text: q.word, ja: q.ja };
    if (ok) s.correct++;
  };

  const next = () => {
    stopListening();
    if (qi + 1 >= qs.length) {
      const s = st.current;
      onDone({ score: s.score, correct: s.correct, total: qs.length, failed: false, results: s.results, info: s.info, maxCombo: s.maxCombo });
      return;
    }
    setQi(qi + 1);
    setPhase("ready");
    setHeard("");
    setTries(0);
  };

  const skip = () => {
    finishWord(false);
    st.current.combo = 0;
    next();
  };

  const listen = () => {
    if (phase === "listening") return;
    setPhase("listening");
    setHeard("");
    const id = ++attempt.current;
    const l = listenOnce(5000);
    stop.current = l.stop;
    l.promise.then(
      (alts) => {
        if (id !== attempt.current) return;
        stop.current = null;
        const s = st.current;
        const top = alts[0];
        const right = says(top, q.word) || (alts.some((a) => says(a, q.word)) && !says(top, q.other));
        if (right) {
          const ok = tries <= 1;
          finishWord(ok);
          s.combo++;
          s.maxCombo = Math.max(s.maxCombo, s.combo);
          s.score += comboPoints(tries === 0 ? 100 : 60, s.combo);
          setHeard(top ?? q.word);
          setPhase("right");
          sfx.correct();
          haptic.good();
          return;
        }
        if (!alts.length) {
          setPhase("unclear");
          return;
        }
        s.combo = 0;
        setTries((n) => n + 1);
        setHeard(top);
        setPhase(says(top, q.other) ? "wrong" : "unclear");
        sfx.wrong();
        haptic.bad();
      },
      (err: Error) => {
        if (id !== attempt.current) return;
        stop.current = null;
        const code = err.message;
        if (code === "no-speech" || code === "aborted") {
          setPhase("unclear");
          return;
        }
        setError(
          code === "not-allowed" || code === "service-not-allowed"
            ? t("マイクが使えません。ブラウザの設定でマイクの使用を許可してください。", "The microphone isn't allowed. Please allow it in your browser settings.")
            : code === "audio-capture"
              ? t("マイクが見つかりません。", "No microphone was found.")
              : code === "network"
                ? t("音声認識にはインターネット接続が必要です。", "Speech recognition needs an internet connection.")
                : t("音声認識がうまく動きませんでした。", "Speech recognition didn't work."),
        );
        setPhase("error");
      },
    );
  };

  // A right answer moves on by itself.
  useEffect(() => {
    if (phase !== "right") return;
    const timer = setTimeout(next, 1600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const out = tries >= 3;
  const done = phase === "right";

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="sounds" onQuit={onQuit} progress={(qi + (done ? 1 : 0)) / qs.length} score={st.current.score} combo={st.current.combo} right={<Count i={qi} n={qs.length} />} />
      <Tip ss={ss} />

      <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
        <div className="text-[11px] font-black tracking-[0.18em] text-mute uppercase">{t("この単語を言ってみよう", "Say this word")}</div>
        <div key={qi} className="anim-pop mt-3 text-5xl font-black">
          {q.word}
        </div>
        <div className="jp mt-1 text-sm text-mute">{q.ja}</div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => speak(q.word, true)} className="press flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-sm font-bold">
            {Icon.speaker} {t("お手本", "Listen")}
          </button>
          <button onClick={() => speakAll([q.word, q.other], true, 0.75)} className="press flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-2 text-sm font-bold">
            🔁 {q.word} / {q.other}
          </button>
        </div>

        <div className="mt-8 flex h-36 items-center justify-center">
          <button
            onClick={listen}
            disabled={done || phase === "error" || out}
            aria-label={t("タップして話す", "Tap and speak")}
            className={`press relative flex h-28 w-28 items-center justify-center rounded-full text-ink disabled:opacity-40 ${phase === "listening" ? "bg-rose text-white" : "bg-gradient-to-br from-[#c6f05a] to-[#2fb98c]"}`}
          >
            {phase === "listening" && <span className="anim-ring absolute inset-0 rounded-full border-4 border-rose" />}
            <span className="scale-[1.8]">{Icon.mic}</span>
          </button>
        </div>

        <div className="min-h-16 max-w-xs" role="status">
          {phase === "ready" && <p className="text-sm text-mute">{t("マイクをタップして、はっきり言ってみよう", "Tap the mic and say it clearly")}</p>}
          {phase === "listening" && <p className="anim-flicker text-sm font-bold text-rose">{t("聞いています…", "Listening…")}</p>}
          {phase === "right" && <p className="anim-pop text-lg font-black text-mint">✓ {t(`「${heard}」と聞こえました！`, `I heard “${heard}”!`)}</p>}
          {phase === "wrong" && (
            <p className="anim-up text-sm font-bold text-[#ffb3bf]">
              {t(`「${heard}」に聞こえました。`, `That sounded like “${heard}”.`)} {t("コツを見て、もう一度！", "Check the tip and try again!")}
            </p>
          )}
          {phase === "unclear" && <p className="anim-up text-sm font-bold text-amber">{heard ? t(`「${heard}」と聞こえました。もう一度！`, `I heard “${heard}”. Try again!`) : t("聞き取れませんでした。もう一度！", "I didn't catch that. Try again!")}</p>}
          {phase === "error" && <p className="text-sm font-bold text-rose">{error}</p>}
        </div>
      </div>

      {done ? (
        <NextBar ok onNext={next} />
      ) : (
        <div className="safe-bottom flex gap-2 px-5 pt-2 pb-5">
          {phase === "error" ? (
            <Button variant="ghost" className="flex-1" onClick={onQuit}>
              {t("やめる", "Quit")}
            </Button>
          ) : null}
          <Button variant={out ? "cream" : "ghost"} className="flex-1" onClick={skip}>
            {out ? `${t("次へ", "Next")} →` : t("スキップ", "Skip")}
          </Button>
        </div>
      )}

      {!started && (
        <GameIntro game="sounds" onStart={() => setStarted(true)} onQuit={onQuit}>
          <b className="text-white">{t("マイクに向かって単語を言うと、スマホが何と聞き取ったか教えてくれます。", "Say the word to your phone and see what it heard.")}</b>{" "}
          {t("まずお手本を聞いてから言ってみよう。最初にマイクの許可を聞かれたら「許可」を押してね。", "Listen to the model first. If asked for microphone access, tap Allow.")}
        </GameIntro>
      )}
    </div>
  );
}
