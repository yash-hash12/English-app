// Phrasal verbs ("give up"), word partners ("make a mistake") and everyday expressions.
// The same file feeds the dictionary build, so these can also be searched and added.
import data from "./phrases.json";

export interface Phrasal {
  v: string; // give
  p: string; // up
  ja: string;
  en?: string;
  x: [string, string]; // "Don't {give} [up]!" — verb in {}, particle in []
  also?: string[]; // other particles that also fit, never offered as a wrong answer
}

export interface Colloc {
  v: string; // make
  o: string; // a mistake
  ja: string;
  x: [string, string]; // "Don't worry if you [make] {a mistake}." — verb in [], partner in {}
  wrong: string[];
  also?: string[]; // also correct, never offered as a wrong answer
}

export interface PhraseSet {
  id: string;
  kind: "phrasal" | "colloc";
  name: [string, string];
  items: (Phrasal | Colloc)[];
}

export const PHRASAL = data.phrasal as Phrasal[];
export const COLLOC = data.colloc as Colloc[];
export const EXPR = data.expr as { w: string; ja: string[]; x: [string, string] }[];

const PHRASAL_NAMES: [string, string][] = [
  ["句動詞 1：毎日の動作", "Phrasal verbs 1: every day"],
  ["句動詞 2：人と気持ち", "Phrasal verbs 2: people"],
  ["句動詞 3：勉強・仕事", "Phrasal verbs 3: study & work"],
  ["句動詞 4：外出・移動", "Phrasal verbs 4: going out"],
  ["句動詞 5：いろいろ", "Phrasal verbs 5: mixed"],
];
const COLLOC_NAMES: [string, string][] = [
  ["make と do", "make or do"],
  ["take と have", "take or have"],
  ["get・keep・tell…", "get, keep, tell…"],
  ["いろいろな組み合わせ", "More partners"],
];

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export const PHRASE_SETS: PhraseSet[] = [
  ...chunk(PHRASAL, 10).map((items, i) => ({ id: `pv${i + 1}`, kind: "phrasal" as const, name: PHRASAL_NAMES[i] ?? [`句動詞 ${i + 1}`, `Phrasal verbs ${i + 1}`], items })),
  ...chunk(COLLOC, 10).map((items, i) => ({ id: `co${i + 1}`, kind: "colloc" as const, name: COLLOC_NAMES[i] ?? [`組み合わせ ${i + 1}`, `Partners ${i + 1}`], items })),
];

export const phraseSet = (id: string) => PHRASE_SETS.find((s) => s.id === id);

export const isPhrasal = (x: Phrasal | Colloc): x is Phrasal => "p" in x;
export const phraseText = (x: Phrasal | Colloc) => (isPhrasal(x) ? `${x.v} ${x.p}` : `${x.v} ${x.o}`);

/** "I'll {pick} you [up]." → "I'll {pick you up}." (the marked form the rest of the app uses) */
export function toMarked(s: string): string {
  const a = s.search(/[{[]/);
  const ends = [...s.matchAll(/[}\]]/g)];
  if (a < 0 || !ends.length) return s;
  const b = ends[ends.length - 1].index!;
  return s.slice(0, a) + "{" + s.slice(a, b + 1).replace(/[{}[\]]/g, "") + "}" + s.slice(b + 1);
}

/** Sentence parts around the [blank]: "Don't {give} [up]!" → ["Don't give ", "up", "!"] */
export function blankParts(s: string): [string, string, string] {
  const m = /^(.*?)\[([^\]]+)\](.*)$/s.exec(s);
  const clean = (t: string) => t.replace(/[{}]/g, "");
  return m ? [clean(m[1]), m[2], clean(m[3])] : [clean(s), "", ""];
}

export const PARTICLES = ["up", "down", "in", "out", "on", "off", "away", "back", "over", "for", "after", "into", "along"];
