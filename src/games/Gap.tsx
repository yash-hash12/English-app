import { useMemo, useState } from "react";
import type { GameProps } from "../context";
import { useT } from "../lib/i18n";
import { gapQuestion, textChoices, type GapQ } from "../lib/questions";
import { shuffle } from "../lib/random";
import type { Item, Session } from "../lib/session";
import { speak } from "../lib/speech";
import { useProgress } from "../lib/store";
import { parseMarked, unmark } from "../lib/text";
import { Sentence, SpeakButton } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, useQuiz } from "./chrome";

interface Q {
  item: Item;
  gap: GapQ;
  choices: string[];
}

const hasExample = (i: Item) => i.ex.some((e) => parseMarked(e.en));

function buildQuestions(s: Session): Q[] {
  const items = shuffle(s.items.filter(hasExample));
  // Few of this round's words have examples? Borrow other words that do.
  for (const i of shuffle(s.pool.filter(hasExample))) {
    if (items.length >= 6) break;
    if (!items.some((x) => x.id === i.id)) items.push(i);
  }
  const used = new Set<string>();
  const out: Q[] = [];
  for (let pass = 0; pass < 2 && out.length < 6; pass++)
    for (const item of items.slice(0, 10)) {
      if (out.length >= 10 || (pass === 1 && out.length >= 6)) break;
      const gap = gapQuestion(item, Math.random, used);
      if (!gap) continue;
      used.add(gap.ex.en);
      out.push({ item, gap, choices: textChoices(s, item, 4).choices });
    }
  return out;
}

/** Fill the gap: an example sentence with the word taken out. Which word goes in? */
export default function Gap({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const { jaHints } = useProgress().settings;
  const qs = useMemo(() => buildQuestions(session), [session]);
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(qs, (q) => q.item.id, onDone, { autoNext: 2200 });
  const q = quiz.q;

  if (!qs.length)
    return (
      <EmptyGame
        game="gap"
        text={t(
          "例文のある単語がまだありません。単語を見つけた文を登録したり、「Use it!」で自分の文を作ったりすると遊べるようになります。",
          "None of these words has an example sentence yet. Save the sentence where you found a word, or write your own with \"Use it!\", and this game opens up.",
        )}
        onQuit={onQuit}
      />
    );
  if (!q) return <EmptyGame game="gap" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  const { item, gap } = q;
  const inflected = gap.target.toLowerCase() !== item.text.toLowerCase();
  const pick = (c: string) => {
    quiz.answer(c, c === item.text, { info: { text: item.text, ja: item.ja } });
    speak(unmark(gap.ex.en));
  };

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="gap" onQuit={onQuit} progress={(quiz.i + (quiz.picked ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />

      <div className="no-scrollbar flex flex-1 flex-col justify-center overflow-y-auto px-5">
        <div className="text-center text-[11px] font-black tracking-[0.18em] text-mute uppercase">
          {quiz.isRetry ? t("もう一度！", "Once more!") + " · " : ""}
          {t("空いているところに入る単語は？", "Which word fills the gap?")}
        </div>
        <div key={quiz.i} className="glass anim-pop mt-4 rounded-3xl px-5 py-6">
          {gap.ex.mine && <div className="mb-2 text-xs font-black text-fire">✍️ {t("あなたが登録した文", "From your notes")}</div>}
          <p className="text-[22px] leading-relaxed font-bold">
            <Sentence text={gap.ex.en} blank={!quiz.picked} />
          </p>
          {gap.ex.ja && (jaHints || quiz.picked) && <p className="jp mt-3 text-sm leading-relaxed text-mute">{gap.ex.ja}</p>}
          {quiz.picked && (
            <div className="anim-up mt-4 flex items-center gap-3 border-t border-line pt-3">
              <div className="min-w-0 flex-1">
                <div className="font-black">
                  {item.text}
                  {inflected && <span className="ml-2 text-sm font-bold text-mute">→ {gap.target}</span>}
                </div>
                <div className="jp truncate text-sm text-mute">{item.ja}</div>
              </div>
              <SpeakButton text={unmark(gap.ex.en)} label={t("文を聞く", "Hear the sentence")} />
            </div>
          )}
        </div>
        {inflected && !quiz.picked && <p className="mt-3 text-center text-xs text-mute">{t("ヒント：文の中では形が変わっています", "Hint: the word changes form in this sentence")}</p>}
      </div>

      <div className={`grid grid-cols-2 gap-2.5 px-5 pt-3 ${quiz.picked ? "pb-1" : "safe-bottom pb-6"}`}>
        {q.choices.map((c) => (
          <Choice key={c} state={quiz.stateOf(c, c === item.text)} onClick={() => pick(c)} className="text-lg">
            {c}
          </Choice>
        ))}
      </div>
      {quiz.picked && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}

      {!started && (
        <GameIntro game="gap" onStart={() => setStarted(true)} onQuit={onQuit}>
          {t("例文の中から単語がひとつ消えています。", "One word is missing from each sentence. ")}
          <b className="text-white">{t("入る単語を選ぼう。", "Pick the word that fits.")}</b> {t("単語が文の中でどう使われるかが身につきます。", "You'll learn how words are really used.")}
        </GameIntro>
      )}
    </div>
  );
}
