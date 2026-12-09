// Collocations: words that go together ("heavy rain", "make a mistake", "good at").
// The same file feeds the dictionary build, so every one can also be searched and added.
import data from "./collocations.json";

/** What kind of word Andy picks for the gap. */
export type CollocKind = "verb" | "adj" | "prep" | "word";
export type CollocGroup = "verb" | "adj" | "prep" | "work";

export interface Colloc {
  c: string; // "make a mistake", as it goes in the dictionary
  gap: string; // "make", the word Andy picks
  ja: string;
  x: [string, string]; // "Don't worry if you [make] {a mistake}." — the gap in [], the rest of the chunk in {}
  wrong: string[]; // wrong choices (at least 3), each checked to make a wrong sentence
  also?: string[]; // also correct, never offered as a wrong answer
  k?: CollocKind; // when it differs from its set's kind ("business trip" in a set of verbs)
}

export interface CollocSet {
  id: string;
  group: CollocGroup;
  kind: CollocKind;
  name: [string, string];
  items: Colloc[];
}

export const COLLOC_SETS = data.sets as CollocSet[];
export const COLLOCS: Colloc[] = COLLOC_SETS.flatMap((s) => s.items);
export const collocSet = (id: string) => COLLOC_SETS.find((s) => s.id === id);
export const kindOf = (c: Colloc) => c.k ?? COLLOC_SETS.find((s) => s.items.includes(c))?.kind ?? "verb";

/** The set made from Andy's own words. */
export const MINE = "mine";

export const GROUPS: { id: CollocGroup; name: [string, string] }[] = [
  { id: "verb", name: ["動詞＋名詞", "Verb + noun"] },
  { id: "adj", name: ["形容詞＋名詞", "Adjective + noun"] },
  { id: "prep", name: ["前置詞", "Prepositions"] },
  { id: "work", name: ["仕事・TOEIC", "Work & TOEIC"] },
];
