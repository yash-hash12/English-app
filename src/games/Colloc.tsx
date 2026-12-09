import { useMemo } from "react";
import { useApp, type SpecialProps } from "../context";
import { MINE, collocSet, kindOf, type Colloc as Item, type CollocKind } from "../content/collocations";
import { blankParts } from "../content/phrases";
import { MINE_ROUND, MIN_MINE, myCollocs } from "../lib/colloc";
import { useT } from "../lib/i18n";
import { shuffle } from "../lib/random";
import { getProgress, wordKey } from "../lib/store";
import { ChunkQuiz, type ChunkQ } from "./ChunkQuiz";
import { EmptyGame } from "./chrome";

const ASK: Record<CollocKind, [string, string]> = {
  verb: ["入る動詞は？", "Which verb goes in?"],
  adj: ["入る形容詞は？", "Which adjective goes in?"],
  prep: ["入る前置詞は？", "Which preposition goes in?"],
  word: ["入る言葉は？", "Which word goes in?"],
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildCollocQuestions(items: Item[]): ChunkQ[] {
  return shuffle(items).map((c) => {
    // "[Take] {a look} at this." starts with the gap, so the choices start with a capital too.
    const first = !blankParts(c.x[0])[0].trim();
    const cap = first ? capital : (s: string) => s;
    return {
      key: wordKey(c.c),
      text: c.c,
      ja: c.ja,
      x: c.x,
      also: c.also,
      ask: ASK[kindOf(c)],
      answer: cap(c.gap),
      choices: shuffle([c.gap, ...c.wrong.slice(0, 3)]).map(cap),
    };
  });
}

/** Collocations: words that go together (heavy rain, make a mistake, good at). */
export default function Colloc({ set, onDone, onQuit }: SpecialProps) {
  const t = useT();
  const { idx } = useApp();
  const cs = set === MINE ? undefined : collocSet(set);
  const qs = useMemo(() => {
    if (set !== MINE) return buildCollocQuestions(cs?.items ?? []);
    const mine = myCollocs(getProgress(), idx);
    return mine.length >= MIN_MINE ? buildCollocQuestions(shuffle(mine).slice(0, MINE_ROUND)) : [];
  }, [set, cs, idx]);

  if (set !== MINE && !cs) return <EmptyGame game="colloc" text={t("このセットは見つかりませんでした。", "This set wasn't found.")} onQuit={onQuit} />;
  if (!qs.length)
    return <EmptyGame game="colloc" text={t("単語帳の単語に合うコロケーションがまだ足りません。単語を追加してみよう！", "Not enough collocations go with your words yet. Add a few more words!")} onQuit={onQuit} />;
  return (
    <ChunkQuiz
      game="colloc"
      questions={qs}
      onDone={onDone}
      onQuit={onQuit}
      intro={
        <>
          {set === MINE && <span className="mb-2 block font-bold text-white/90">{t("単語帳の単語に合う組み合わせから出題します。", "These go with words you saved.")}</span>}
          {t(
            "英語には決まった組み合わせがあります。「大雨」は big rain ではなく heavy rain、「ミスをする」は do ではなく make a mistake。",
            "Some words just go together: heavy rain, not big rain; make a mistake, not do a mistake. ",
          )}
          <b className="text-white">{t("合う言葉を選ぼう！", "Pick the word that fits!")}</b>
        </>
      }
    />
  );
}
