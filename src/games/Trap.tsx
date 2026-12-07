import { useMemo, useState } from "react";
import { useApp, type ResultInfo, type SpecialProps } from "../context";
import { TRAPS, type Trap as TrapItem } from "../content/katakana";
import { useT, type T } from "../lib/i18n";
import { shuffle } from "../lib/random";
import { trapSet } from "../lib/special";
import { speak } from "../lib/speech";
import { markWord } from "../lib/text";
import { Sentence, SpeakButton } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, useQuiz } from "./chrome";

interface Q {
  trap: TrapItem;
  options: string[]; // "what do English speakers say?" (traps only)
}

function optionsFor(trap: TrapItem): string[] {
  const bad = (w: string) => trap.say.some((s) => s.toLowerCase() === w.toLowerCase());
  const out = [trap.say[0]];
  if (!bad(trap.literal)) out.push(trap.literal);
  for (const o of shuffle(TRAPS.filter((x) => x.id !== trap.id && !x.real))) {
    if (out.length >= 4) break;
    const w = o.say[0];
    if (!bad(w) && !out.some((x) => x.toLowerCase() === w.toLowerCase())) out.push(w);
  }
  return shuffle(out);
}

const kanaWord = (kana: string) => kana.replace(/（[^）]*）/g, "").trim();

function infoOf(trap: TrapItem, t: T, idx: Parameters<typeof markWord>[2]): ResultInfo {
  if (trap.real) return { text: `${trap.kana} = ${trap.literal}`, ja: t("英語でも同じ意味", "The same in English"), say: trap.literal };
  const say = trap.say[0];
  return {
    text: `${trap.kana} → ${say}`,
    ja: `“${trap.literal}” = ${t(...trap.means)}`,
    say,
    add: { text: say, ja: kanaWord(trap.kana), ex: [[markWord(trap.ex[0], say, idx) ?? trap.ex[0], trap.ex[1]]], source: "list" },
  };
}

/** Katakana traps: does this katakana word mean the same in English? If not, what do people say? */
export default function Trap({ set, onDone, onQuit }: SpecialProps) {
  const t = useT();
  const { idx } = useApp();
  const ts = trapSet(set);
  const qs = useMemo<Q[]>(() => shuffle(ts?.items ?? []).map((trap) => ({ trap, options: trap.real ? [] : optionsFor(trap) })), [ts]);
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(qs, (q) => `trap:${q.trap.id}`, onDone, { autoNext: 0 });
  const q = quiz.q;

  if (!ts) return <EmptyGame game="trap" text={t("このセットは見つかりませんでした。", "This set wasn't found.")} onQuit={onQuit} />;
  if (!q) return <EmptyGame game="trap" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="trap" onQuit={onQuit} progress={(quiz.i + (quiz.picked ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />
      <TrapCard key={quiz.i} q={q} quiz={quiz} info={infoOf(q.trap, t, idx)} />
      {!started && (
        <GameIntro game="trap" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("日本で使うカタカナ語には、", "Many katakana words come from English but ")}
          <b className="text-white">{t("英語では通じないもの", "mean something else in English")}</b>
          {t("がたくさんあります。英語でも同じ意味かどうか、見分けよう！", ", or aren't English at all. Can you tell which ones are safe?")}
        </GameIntro>
      )}
    </div>
  );
}

function TrapCard({ q, quiz, info }: { q: Q; quiz: ReturnType<typeof useQuiz<Q>>; info: ResultInfo }) {
  const t = useT();
  const { trap } = q;
  const [stage, setStage] = useState<1 | 2>(1);
  const answered = quiz.picked !== null;

  const judge = (same: boolean) => {
    if (!same && !trap.real) {
      setStage(2); // right so far: now, what do English speakers say?
      return;
    }
    quiz.answer(same ? "same" : "diff", same === trap.real, { info });
    speak(trap.say[0]);
  };
  const choose = (w: string) => {
    quiz.answer(w, trap.say.some((s) => s.toLowerCase() === w.toLowerCase()), { info });
    speak(trap.say[0]);
  };

  return (
    <>
      <div className="no-scrollbar flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 text-center">
        {quiz.isRetry && <div className="mb-1 text-[11px] font-black tracking-[0.18em] text-mute uppercase">{t("もう一度！", "Once more!")}</div>}
        <div className="jp anim-pop text-5xl leading-tight font-black">{trap.kana}</div>
        <div className="mt-2 text-xl font-extrabold text-white/80">“{trap.literal}”</div>

        {!answered && (
          <p className="mt-6 max-w-xs text-[15px] leading-relaxed font-bold text-white/90">
            {stage === 1
              ? t(`英語の “${trap.literal}” は、「${kanaWord(trap.kana)}」の意味で通じる？`, `In English, does “${trap.literal}” mean ${kanaWord(trap.kana)}?`)
              : t("正解！英語では通じません。では、英語では何と言う？", "Right, it doesn't! So what do English speakers say?")}
          </p>
        )}

        {answered && (
          <div className={`anim-up mt-5 w-full rounded-3xl px-4 py-4 text-left ${quiz.ok ? "bg-mint/10 ring-1 ring-mint/30" : "bg-rose/10 ring-1 ring-rose/30"}`}>
            <div className={`text-sm font-black ${quiz.ok ? "text-mint" : "text-[#ffb3bf]"}`}>{quiz.ok ? t("正解！", "Correct!") : t("ざんねん！", "Not quite!")}</div>
            {trap.real ? (
              <p className="mt-1 font-bold">{t(`“${trap.literal}” は英語でも同じ意味で通じます。`, `“${trap.literal}” means the same in English.`)}</p>
            ) : (
              <>
                <p className="mt-1 text-lg font-black">
                  <span className="jp">{kanaWord(trap.kana)}</span> → {trap.say.join(" / ")}
                </p>
                <p className="mt-1 text-sm text-white/85">
                  {t(`英語の “${trap.literal}” は：`, `In English, “${trap.literal}” means: `)}
                  <span className="jp font-bold">{t(...trap.means)}</span>
                </p>
              </>
            )}
            <div className="mt-3 flex items-start gap-3 border-t border-line pt-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  <Sentence text={markWord(trap.ex[0], trap.say[0]) ?? trap.ex[0]} />
                </p>
                <p className="jp mt-0.5 text-xs text-mute">{trap.ex[1]}</p>
              </div>
              <SpeakButton text={trap.ex[0]} className="h-9 w-9" />
            </div>
          </div>
        )}
      </div>

      {stage === 1 || (answered && trap.real) ? (
        <div className={`grid grid-cols-2 gap-3 px-5 pt-3 ${answered ? "pb-1" : "safe-bottom pb-6"}`}>
          <Choice state={quiz.stateOf("same", trap.real)} onClick={() => judge(true)} className="min-h-20 flex-col">
            <span className="text-2xl">⭕</span>
            <span className="text-sm">{t("通じる", "Same in English")}</span>
          </Choice>
          <Choice state={quiz.stateOf("diff", !trap.real)} onClick={() => judge(false)} className="min-h-20 flex-col">
            <span className="text-2xl">❌</span>
            <span className="text-sm">{t("通じない", "Not the same")}</span>
          </Choice>
        </div>
      ) : (
        <div className={`grid grid-cols-2 gap-2.5 px-5 pt-3 ${answered ? "pb-1" : "safe-bottom pb-6"}`}>
          {q.options.map((w) => (
            <Choice key={w} state={quiz.stateOf(w, trap.say.some((s) => s.toLowerCase() === w.toLowerCase()))} onClick={() => choose(w)} className="text-lg">
              {w}
            </Choice>
          ))}
        </div>
      )}
      {answered && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}
    </>
  );
}
