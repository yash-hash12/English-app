// Question building blocks shared by the games: look-alike words, meaning choices,
// and example sentences to blank out.
import { commonWords, lev, lookAlikes } from "./dict";
import { pick, shuffle, type Rng } from "./random";
import { rowJa, type Ex, type Item, type Session } from "./session";
import { parseMarked } from "./text";
import HOMOPHONES from "../content/homophones.json";

// Words that sound the same (right / write / rite), from the CMU dictionary.
const SOUND = new Map<string, number>();
(HOMOPHONES as string[][]).forEach((g, i) => g.forEach((w) => SOUND.set(w, i)));

/** Two words that sound the same read aloud, so a listening question can't tell them apart. */
export function soundsLike(a: string, b: string): boolean {
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  if (x === y) return true;
  const g = SOUND.get(x);
  return g !== undefined && g === SOUND.get(y);
}

const PARTICLES = ["up", "down", "in", "out", "on", "off", "away", "back", "over", "for", "after", "into", "around", "with"];

/** Phrasal-verb look-alikes: same verb, other particle ("give up" → "give in", "give out"). */
function phraseVariants(text: string, rng: Rng): string[] {
  const parts = text.split(/\s+/);
  const pi = parts.findIndex((p, i) => i > 0 && PARTICLES.includes(p.toLowerCase()));
  if (pi < 0) return [];
  return shuffle(
    PARTICLES.filter((p) => p !== parts[pi].toLowerCase()),
    rng,
  ).map((p) => [...parts.slice(0, pi), p, ...parts.slice(pi + 1)].join(" "));
}

/**
 * `n` wrong English answers for `item`: words spelled alike (from Andy's list first, then the
 * dictionary), then other words from the round. Never a word that shares a meaning, and with
 * `heard`, never one that sounds the same.
 */
export function textDecoys(s: Session, item: Item, n: number, rng: Rng = Math.random, heard = false): string[] {
  const out: string[] = [];
  const target = item.text.toLowerCase();
  const sameMeaning = new Set(s.pool.filter((i) => i.id !== item.id && overlaps(i.ja, item.ja)).map((i) => i.text.toLowerCase()));
  const add = (t: string) => {
    const k = t.toLowerCase();
    if (out.length >= n || k === target || sameMeaning.has(k) || out.some((o) => o.toLowerCase() === k)) return;
    if (heard && soundsLike(k, target)) return;
    out.push(t);
  };
  if (item.phrase) {
    for (const v of phraseVariants(item.text, rng).slice(0, Math.ceil(n / 2))) add(v);
    for (const i of shuffle(s.pool, rng)) if (i.phrase) add(i.text);
  }
  const close = s.pool.filter((i) => i.id !== item.id && lev(i.text.toLowerCase(), target) <= Math.max(2, Math.ceil(target.length / 3)));
  for (const i of shuffle(close, rng)) add(i.text);
  if (!item.phrase) for (const r of lookAlikes(s.idx, target, n * 2, new Set([target]), rng)) if (rng() < 0.8) add(r.w);
  for (const i of shuffle(s.pool, rng)) add(i.text);
  for (const r of commonWords(s.idx, n * 3, new Set([target]), "", rng)) add(r.w);
  return shuffle(out, rng);
}

/** Meaning choices (Japanese): the answer plus meanings of other words. */
export function meaningChoices(s: Session, item: Item, n = 4, rng: Rng = Math.random, heard = false): { choices: string[]; answer: string } {
  const answer = item.ja;
  const choices = [answer];
  const add = (m: string, word: string) => {
    if (heard && soundsLike(word, item.text)) return; // "flour": 花 (flower) would be right too
    if (choices.length < n && m && m !== "?" && !choices.some((c) => c === m || overlaps(c, m))) choices.push(m);
  };
  for (const i of shuffle(s.pool, rng)) if (i.id !== item.id) add(i.ja, i.text);
  const pos = s.idx.byKey.get(item.id)?.pos ?? "";
  for (const r of commonWords(s.idx, n * 4, new Set([item.id]), pos, rng)) add(rowJa(r.ja), r.w);
  return { choices: shuffle(choices, rng), answer };
}

/** Two meanings that share a term ("予約、指定" / "予約") would both look right. */
export function overlaps(a: string, b: string) {
  const ta = a.split(/[、,，;；]/).map((x) => x.trim());
  const tb = b.split(/[、,，;；]/).map((x) => x.trim());
  return ta.some((x) => x && tb.includes(x));
}

/** English choices: the answer plus look-alikes. */
export function textChoices(s: Session, item: Item, n = 4, rng: Rng = Math.random, heard = false): { choices: string[]; answer: string } {
  return { choices: shuffle([item.text, ...textDecoys(s, item, n - 1, rng, heard)], rng), answer: item.text };
}

export interface GapQ {
  item: Item;
  ex: Ex;
  before: string;
  target: string;
  after: string;
}

/** A sentence with the word blanked out: Andy's own sentences first, then dictionary examples. */
export function gapQuestion(item: Item, rng: Rng = Math.random, avoid?: Set<string>): GapQ | null {
  const usable = item.ex.filter((e) => parseMarked(e.en) && !avoid?.has(e.en));
  if (!usable.length) return null;
  const mine = usable.filter((e) => e.mine);
  const ex = mine.length && rng() < 0.7 ? pick(mine, rng) : pick(usable, rng);
  const m = parseMarked(ex.en)!;
  return { item, ex, ...m };
}

/** Letters for the spelling game: the word's letters plus a few decoys. */
export function letterTiles(word: string, extra: number, rng: Rng = Math.random): string[] {
  const letters = word.toLowerCase().replace(/[^a-z]/g, "").split("");
  const pool = "eaiourstnlcdmhpgbyfwkv".split("");
  const out = [...letters];
  for (let g = 0; out.length < letters.length + extra && g < 50; g++) {
    const c = pick(pool, rng);
    if (!letters.includes(c) || rng() < 0.15) out.push(c);
  }
  return shuffle(out, rng);
}

/** Split a long word into 2–3 letter chunks ("vegetable" → veg·et·able) for big words. */
export function chunks(word: string): string[] {
  const w = word.toLowerCase();
  const out: string[] = [];
  let i = 0;
  while (i < w.length) {
    const rest = w.length - i;
    const size = rest <= 3 ? rest : rest === 4 ? 2 : /[aeiou]/.test(w[i + 2] ?? "") ? 2 : 3;
    out.push(w.slice(i, i + size));
    i += size;
  }
  return out;
}
