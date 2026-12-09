import { useState, type ReactNode } from "react";
import type { GameResult, ResultInfo } from "../context";
import { blankParts, toMarked } from "../content/phrases";
import { useT } from "../lib/i18n";
import type { SpecialGame } from "../lib/session";
import { speak } from "../lib/speech";
import { Sentence, SpeakButton } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, useQuiz } from "./chrome";

/** One question about a chunk ("give up", "heavy rain"): fill the gap in its sentence, or pick what it means. */
export interface ChunkQ {
  key: string; // word key of the chunk
  text: string; // "heavy rain"
  ja: string;
  en?: string;
  x: [string, string]; // "We had [heavy] {rain} last night." and its Japanese
  also?: string[]; // other words that fit the gap
  ask: [string, string]; // "Which adjective goes in?"
  meaning?: boolean; // the choices are meanings, and the sentence is shown whole
  answer: string;
  choices: string[];
}

const infoOf = (q: ChunkQ): ResultInfo => ({ text: q.text, ja: q.ja, add: { text: q.text, ja: q.ja, en: q.en, ex: [[toMarked(q.x[0]), q.x[1]]], source: "list" } });

/** The round shared by Phrases and Collocations: a sentence with a gap, and four words to choose from. */
export function ChunkQuiz({ game, questions, intro, onDone, onQuit }: { game: SpecialGame; questions: ChunkQ[]; intro: ReactNode; onDone: (r: GameResult) => void; onQuit: () => void }) {
  const t = useT();
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(questions, (q) => q.key, onDone, { autoNext: 2000 });
  const q = quiz.q;
  if (!q) return <EmptyGame game={game} text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  const parts = blankParts(q.x[0]);
  const answered = quiz.picked !== null;
  const pick = (c: string) => {
    quiz.answer(c, c === q.answer, { info: infoOf(q) });
    speak(q.x[0]);
  };
  const also = !q.meaning && q.also?.length ? q.also : null;

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game={game} onQuit={onQuit} progress={(quiz.i + (answered ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />

      <div className="no-scrollbar flex flex-1 flex-col justify-center overflow-y-auto px-5">
        <div className="text-center text-[11px] font-black tracking-[0.18em] text-mute uppercase">
          {quiz.isRetry ? t("もう一度！", "Once more!") + " · " : ""}
          {t(...q.ask)}
        </div>
        <div key={quiz.i} className="glass anim-pop mt-4 rounded-3xl px-5 py-6">
          <p className="text-[22px] leading-relaxed font-bold">
            {q.meaning || answered ? (
              <Sentence text={toMarked(q.x[0])} />
            ) : (
              <>
                {parts[0]}
                <span className="mx-0.5 inline-block min-w-[3.2em] translate-y-[0.1em] border-b-2 border-dashed border-fire/80 align-baseline">&nbsp;</span>
                {parts[2]}
              </>
            )}
          </p>
          {(!q.meaning || answered) && <p className="jp mt-3 text-sm leading-relaxed text-mute">{q.x[1]}</p>}
          {answered && (
            <div className="anim-up mt-4 flex items-center gap-3 border-t border-line pt-3">
              <div className="min-w-0 flex-1">
                <div className="font-black">
                  {q.text} <span className="jp text-sm font-bold text-white/80">= {q.ja}</span>
                </div>
                {q.en && <div className="text-xs text-mute">{q.en}</div>}
                {also && <div className="mt-0.5 text-xs font-bold text-mint">{t(`${also.join("、")} でもOK`, `${also.join(", ")} also works`)}</div>}
              </div>
              <SpeakButton text={q.x[0]} label={t("文を聞く", "Hear the sentence")} className="h-9 w-9" />
            </div>
          )}
        </div>
      </div>

      <div className={`grid gap-2.5 px-5 pt-3 ${q.meaning ? "grid-cols-1" : "grid-cols-2"} ${answered ? "pb-1" : "safe-bottom pb-6"}`}>
        {q.choices.map((c) => (
          <Choice key={c} state={quiz.stateOf(c, c === q.answer)} onClick={() => pick(c)} className={q.meaning ? "jp text-[15px]" : "text-xl"}>
            {c}
          </Choice>
        ))}
      </div>
      {answered && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}

      {!started && (
        <GameIntro game={game} onStart={() => setStarted(true)} onQuit={onQuit}>
          {intro}
        </GameIntro>
      )}
    </div>
  );
}
