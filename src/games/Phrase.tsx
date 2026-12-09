import { useMemo } from "react";
import type { SpecialProps } from "../context";
import { PARTICLES, PHRASAL, phraseSet, phraseText, type Phrasal } from "../content/phrases";
import { useT } from "../lib/i18n";
import { shuffle } from "../lib/random";
import { wordKey } from "../lib/store";
import { ChunkQuiz, type ChunkQ } from "./ChunkQuiz";
import { EmptyGame } from "./chrome";

/** Meanings that share a kanji (戻る / 戻ってくる) could both look right, so they never appear together. */
const kanji = (s: string) => new Set([...s].filter((c) => /[一-鿿]/.test(c)));
const sharesKanji = (a: string, b: string) => {
  const kb = kanji(b);
  return a === b || [...kanji(a)].some((c) => kb.has(c));
};

function buildQuestions(items: Phrasal[]): ChunkQ[] {
  return shuffle(items).map((item) => {
    const text = phraseText(item);
    const base = { key: wordKey(text), text, ja: item.ja, en: item.en, x: item.x };
    if (Math.random() < 0.3) {
      // What does it mean here?
      const others = shuffle(PHRASAL.filter((p) => !sharesKanji(p.ja, item.ja))).map((p) => p.ja);
      return { ...base, ask: ["この文での意味は？", "What does it mean here?"], meaning: true, answer: item.ja, choices: shuffle([item.ja, ...others.slice(0, 3)]) };
    }
    const fits = new Set([item.p, ...(item.also ?? [])]);
    const wrong = shuffle(PARTICLES.filter((p) => !fits.has(p))).slice(0, 3);
    return { ...base, also: item.also, ask: ["入る単語は？", "Which word goes in?"], answer: item.p, choices: shuffle([item.p, ...wrong]) };
  });
}

/** Phrases: phrasal verbs (get up, give up…). */
export default function Phrase({ set, onDone, onQuit }: SpecialProps) {
  const t = useT();
  const ps = phraseSet(set);
  const qs = useMemo(() => buildQuestions(ps?.items ?? []), [ps]);
  if (!ps) return <EmptyGame game="phrase" text={t("このセットは見つかりませんでした。", "This set wasn't found.")} onQuit={onQuit} />;
  return (
    <ChunkQuiz
      game="phrase"
      questions={qs}
      onDone={onDone}
      onQuit={onQuit}
      intro={
        <>
          {t("英語では、動詞に up や off をつけると別の意味になります（get up = 起きる）。", "In English, a verb plus a small word like up or off can mean something new (get up = wake and leave bed). ")}
          <b className="text-white">{t("文に入る単語を選ぼう！", "Pick the word that fits!")}</b>
        </>
      }
    />
  );
}
