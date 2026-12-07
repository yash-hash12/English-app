import { useEffect, useMemo, useState } from "react";
import type { GameProps } from "../context";
import { useT } from "../lib/i18n";
import { meaningChoices, textChoices } from "../lib/questions";
import { shuffle } from "../lib/random";
import type { Item, Session } from "../lib/session";
import { canSpeak, speak } from "../lib/speech";
import { useProgress } from "../lib/store";
import { Icon } from "../components/ui";
import { Choice, Count, EmptyGame, GameIntro, GameTop, NextBar, useQuiz } from "./chrome";

interface Q {
  item: Item;
  kind: "word" | "meaning"; // which word did you hear? / what does it mean?
  choices: string[];
  answer: string;
}

function buildQuestions(s: Session): Q[] {
  const reps = s.items.length <= 4 ? 2 : 1;
  const list: Item[] = [];
  for (let r = 0; r < reps; r++) list.push(...shuffle(s.items));
  const items = list.slice(0, 10);
  for (let i = 1; i < items.length; i++) if (items[i].id === items[i - 1].id && i + 1 < items.length) [items[i], items[i + 1]] = [items[i + 1], items[i]];
  const seen = new Set<string>();
  return items.map((item, i) => {
    // The first time a word comes up: pick what you heard. Later (or every other one): its meaning.
    const kind = seen.has(item.id) || i % 2 === 1 ? "meaning" : "word";
    seen.add(item.id);
    // Heard, not read: no two choices may sound the same (right / write).
    const c = kind === "word" ? textChoices(s, item, 4, Math.random, true) : meaningChoices(s, item, 4, Math.random, true);
    return { item, kind, ...c };
  });
}

/** Listen: hear a word, then pick it (or its meaning). */
export default function Listen({ session, onDone, onQuit }: GameProps) {
  const t = useT();
  const { showIpa } = useProgress().settings;
  const qs = useMemo(() => buildQuestions(session), [session]);
  const [started, setStarted] = useState(false);
  const quiz = useQuiz(qs, (q) => q.item.id, onDone);
  const q = quiz.q;

  // Say each new question's word (the first one is said from the Start tap: iPhones need that).
  useEffect(() => {
    if (started && q && quiz.i > 0) {
      const timer = setTimeout(() => speak(q.item.text, true), 250);
      return () => clearTimeout(timer);
    }
  }, [started, quiz.i, q]);

  if (!canSpeak()) return <EmptyGame game="listen" text={t("この端末では音声が使えないため、このゲームは遊べません。", "This device can't play speech, so this game isn't available.")} onQuit={onQuit} />;
  if (!q) return <EmptyGame game="listen" text={t("このゲームで出せる問題が足りませんでした。", "There weren't enough words to make this game.")} onQuit={onQuit} />;

  const pick = (c: string) => {
    quiz.answer(c, c === q.answer, { info: { text: q.item.text, ja: q.item.ja } });
    setTimeout(() => speak(q.item.text, true), 350);
  };

  return (
    <div className="relative flex h-full flex-col">
      <GameTop game="listen" onQuit={onQuit} progress={(quiz.i + (quiz.picked ? 1 : 0)) / quiz.n} score={quiz.score} combo={quiz.combo} right={<Count i={quiz.i} n={quiz.n} />} />

      <div className="flex flex-1 flex-col items-center justify-center px-5">
        <div className="text-[11px] font-black tracking-[0.18em] text-mute uppercase">
          {quiz.isRetry ? t("もう一度！", "Once more!") + " · " : ""}
          {q.kind === "word" ? t("聞こえた単語はどれ？", "Which word did you hear?") : t("聞こえた単語の意味は？", "What does the word mean?")}
        </div>
        <div className="mt-6 flex items-center gap-4">
          <button
            onClick={() => speak(q.item.text, true)}
            aria-label={t("もう一度聞く", "Play again")}
            className={`press flex h-28 w-28 items-center justify-center rounded-full text-ink shadow-[0_0_40px_rgba(255,200,87,0.45)] ${quiz.picked ? "bg-white/15 text-white" : "bg-gradient-to-br from-amber to-[#ff8a5c]"}`}
          >
            <span className="scale-[2.2]">{Icon.speaker}</span>
          </button>
          <button onClick={() => speak(q.item.text, true, 0.55)} aria-label={t("ゆっくり聞く", "Play slowly")} className="press flex h-14 w-14 items-center justify-center rounded-full bg-white/8">
            <span className="scale-125">{Icon.turtle}</span>
          </button>
        </div>
        <div className="mt-5 h-16 text-center">
          {quiz.picked && (
            <div className="anim-up">
              <div className="text-3xl font-black">{q.item.text}</div>
              <div className="jp text-sm text-mute">
                {showIpa && q.item.ipa && <span className="ipa mr-2">{q.item.ipa}</span>}
                {q.item.ja}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={`grid gap-2.5 px-5 ${quiz.picked ? "pb-1" : "safe-bottom pb-6"} ${q.kind === "word" ? "grid-cols-2" : "grid-cols-1"}`}>
        {q.choices.map((c) => (
          <Choice key={c} state={quiz.stateOf(c, c === q.answer)} onClick={() => pick(c)} className={q.kind === "word" ? "text-lg" : "jp text-[15px]"}>
            {c}
          </Choice>
        ))}
      </div>
      {quiz.picked && <NextBar ok={!!quiz.ok} onNext={quiz.next} />}

      {!started && (
        <GameIntro
          game="listen"
          onQuit={onQuit}
          onStart={() => {
            setStarted(true);
            speak(qs[0].item.text, true);
          }}
        >
          {t("単語が読み上げられます。", "You'll hear a word. ")}
          <b className="text-white">{t("聞こえた単語か、その意味を選ぼう。", "Pick the word you heard, or its meaning.")}</b> {t("🔊でもう一度、🐢でゆっくり聞けます。音を出してね！", "🔊 plays it again, 🐢 plays it slowly. Turn your sound on!")}
        </GameIntro>
      )}
    </div>
  );
}
