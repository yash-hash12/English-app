import { useMemo, useState } from "react";
import type { ResultInfo, SpecialProps } from "../context";
import { PARTICLES, PHRASAL, blankParts, isPhrasal, phraseSet, phraseText, toMarked, type Colloc, type Phrasal } from "../content/phrases";
import { useT } from "../lib/i18n";
import { shuffle } from "../lib/random";
import { speak } from "../lib/speech";
import { wordKey } from "../lib/store";
import { Sentence, SpeakButton } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, useQuiz } from "./chrome";

interface Q {
  item: Phrasal | Colloc;
  kind: "blank" | "meaning";
  parts: [string, string, string]; // sentence around the blank
  answer: string;
  choices: string[];
}

/** Meanings that share a kanji (戻る / 戻ってくる) could both look right, so they never appear together. */
const kanji = (s: string) => new Set([...s].filter((c) => /[\u4e00-\u9fff]/.test(c)));
const sharesKanji = (a: string, b: string) => {
  const kb = kanji(b);
  return a === b || [...kanji(a)].some((c) => kb.has(c));
};

function buildQuestions(items: (Phrasal | Colloc)[]): Q[] {
  return shuffle(items).map((item) => {
    const parts = blankParts(item.x[0]);
    if (isPhrasal(item)) {
      if (Math.random() < 0.3) {
        // What does it mean here?
        const others = shuffle(PHRASAL.filter((p) => !sharesKanji(p.ja, item.ja))).map((p) => p.ja);
        return { item, kind: "meaning", parts, answer: item.ja, choices: shuffle([item.ja, ...others.slice(0, 3)]) };
      }
      const fits = new Set([item.p, ...(item.also ?? [])]);
      const wrong = shuffle(PARTICLES.filter((p) => !fits.has(p))).slice(0, 3);
      return { item, kind: "blank", parts, answer: item.p, choices: shuffle([item.p, ...wrong]) };
    }
    return { item, kind: "blank", parts, answer: item.v, choices: shuffle([item.v, ...item.wrong.slice(0, 3)]) };
  });
}

const infoOf = (item: Phrasal | Colloc): ResultInfo => {
  const text = phraseText(item);
  return { text, ja: item.ja, add: { text, ja: item.ja, en: isPhrasal(item) ? item.en : undefined, ex: [[toMarked(item.x[0]), item.x[1]]], source: "list" } };
};

/** Phrases: phrasal verbs (get up, give up…) and word partners (make a mistake, take a photo…). */
export default function Phrase({ set, onDone, onQuit }: SpecialProps) {
  const t = useT();
  const ps = phraseSet(set);
  const qs = useMemo(() => buildQuestions(ps?.items ?? []), [ps]);
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(qs, (q) => wordKey(phraseText(q.item)), onDone, { autoNext: 2000 });
  const q = quiz.q;

  if (!ps) return <EmptyGame game="phrase" text={t("このセットは見つかりませんでした。", "This set wasn't found.")} onQuit={onQuit} />;
  if (!q) return <EmptyGame game="phrase" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  const { item, parts } = q;
  const answered = quiz.picked !== null;
  const pick = (c: string) => {
    quiz.answer(c, c === q.answer, { info: infoOf(item) });
    speak(item.x[0]);
  };
  const also = !isPhrasal(item) && item.also?.length ? item.also : null;

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="phrase" onQuit={onQuit} progress={(quiz.i + (answered ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />

      <div className="no-scrollbar flex flex-1 flex-col justify-center overflow-y-auto px-5">
        <div className="text-center text-[11px] font-black tracking-[0.18em] text-mute uppercase">
          {quiz.isRetry ? t("もう一度！", "Once more!") + " · " : ""}
          {q.kind === "meaning" ? t("この文での意味は？", "What does it mean here?") : isPhrasal(item) ? t("入る単語は？", "Which word goes in?") : t("入る動詞は？", "Which verb goes in?")}
        </div>
        <div key={quiz.i} className="glass anim-pop mt-4 rounded-3xl px-5 py-6">
          <p className="text-[22px] leading-relaxed font-bold">
            {q.kind === "meaning" || answered ? (
              <Sentence text={toMarked(item.x[0])} />
            ) : (
              <>
                {parts[0]}
                <span className="mx-0.5 inline-block min-w-[3.2em] translate-y-[0.1em] border-b-2 border-dashed border-fire/80 align-baseline">&nbsp;</span>
                {parts[2]}
              </>
            )}
          </p>
          {(q.kind === "blank" || answered) && <p className="jp mt-3 text-sm leading-relaxed text-mute">{item.x[1]}</p>}
          {answered && (
            <div className="anim-up mt-4 flex items-center gap-3 border-t border-line pt-3">
              <div className="min-w-0 flex-1">
                <div className="font-black">
                  {phraseText(item)} <span className="jp text-sm font-bold text-white/80">= {item.ja}</span>
                </div>
                {isPhrasal(item) && item.en && <div className="text-xs text-mute">{item.en}</div>}
                {also && <div className="mt-0.5 text-xs font-bold text-mint">{t(`${also.join("、")} でもOK`, `${also.join(", ")} also works`)}</div>}
              </div>
              <SpeakButton text={item.x[0]} label={t("文を聞く", "Hear the sentence")} className="h-9 w-9" />
            </div>
          )}
        </div>
      </div>

      <div className={`grid gap-2.5 px-5 pt-3 ${q.kind === "meaning" ? "grid-cols-1" : "grid-cols-2"} ${answered ? "pb-1" : "safe-bottom pb-6"}`}>
        {q.choices.map((c) => (
          <Choice key={c} state={quiz.stateOf(c, c === q.answer)} onClick={() => pick(c)} className={q.kind === "meaning" ? "jp text-[15px]" : "text-xl"}>
            {c}
          </Choice>
        ))}
      </div>
      {answered && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}

      {!started && (
        <GameIntro game="phrase" onStart={() => setStarted(true)} onQuit={onQuit}>
          {ps.kind === "phrasal" ? (
            <>
              {t("英語では、動詞に up や off をつけると別の意味になります（get up = 起きる）。", "In English, a verb plus a small word like up or off can mean something new (get up = wake and leave bed). ")}
              <b className="text-white">{t("文に入る単語を選ぼう！", "Pick the word that fits!")}</b>
            </>
          ) : (
            <>
              {t("「ミスをする」は do ではなく make a mistake。英語には決まった組み合わせがあります。", "In English you make a mistake but do your homework. Some words just go together. ")}
              <b className="text-white">{t("合う動詞を選ぼう！", "Pick the verb that fits!")}</b>
            </>
          )}
        </GameIntro>
      )}
    </div>
  );
}
