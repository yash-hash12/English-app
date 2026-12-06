// Working with English text: finding a word inside a sentence, marking it ("I {ate} it."),
// and picking words out of a pasted paragraph.
import { FUNCTION, formsOf, lemmaOf, type Index, type Row } from "./dict";

export const TOKEN = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

/** Split a marked example into its parts: "I {ate} it." → { before: "I ", target: "ate", after: " it." } */
export function parseMarked(s: string): { before: string; target: string; after: string } | null {
  const m = /^(.*?)\{([^}]+)\}(.*)$/s.exec(s);
  return m ? { before: m[1], target: m[2], after: m[3] } : null;
}

export const unmark = (s: string) => s.replace(/[{}]/g, "");

/**
 * Mark `word` (or a phrase, or an inflected form) inside a sentence.
 * Returns null when the sentence doesn't contain it.
 */
export function markWord(sentence: string, word: string, idx?: Index | null): string | null {
  const clean = unmark(sentence);
  // Hyphens split words like spaces do ("one-on-one" is three tokens), but a hyphenated word
  // must appear in one piece, without a word in between.
  const parts = word
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^\p{L}'\s-]/gu, " ") // "Don't worry about it!" → no "!"
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean);
  if (!parts.length) return null;
  const loose = !word.includes("-");
  const heads = new Set(formsOf(parts[0], idx));
  const tails = new Set(parts.length > 1 ? formsOf(parts[parts.length - 1], idx) : []); // "plastic bottles"
  const toks = [...clean.matchAll(TOKEN)].map((m) => ({ t: m[0].toLowerCase().replace(/’/g, "'"), a: m.index!, b: m.index! + m[0].length }));
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const head = heads.has(t.t) || (idx ? lemmaOf(idx, t.t) === parts[0] : false);
    if (!head) continue;
    if (parts.length === 1) return clean.slice(0, t.a) + "{" + clean.slice(t.a, t.b) + "}" + clean.slice(t.b);
    // phrase: the rest must follow, allowing one word in between ("give it up")
    let j = i + 1;
    let k = 1;
    let gaps = 0;
    while (k < parts.length && j < toks.length) {
      if (toks[j].t === parts[k] || (k === parts.length - 1 && tails.has(toks[j].t))) {
        k++;
        j++;
      } else if (loose && gaps < 1 && k === 1) {
        gaps++;
        j++;
      } else break;
    }
    if (k === parts.length) {
      const end = toks[j - 1].b;
      return clean.slice(0, t.a) + "{" + clean.slice(t.a, end) + "}" + clean.slice(end);
    }
  }
  return null;
}

/** Sentences of a pasted text (lines and . ! ? boundaries). */
export function sentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/\n+|(?<=[.!?…])\s+(?=[A-Z"“'‘(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface Candidate {
  key: string;
  row: Row;
  sentence: string; // where it appears
  surface: string; // as written
}

/**
 * The words in a pasted text that are worth adding: known to the dictionary, not function
 * words, not already in Andy's list. Rarer words first.
 */
export function extractCandidates(text: string, idx: Index, have: Set<string>): Candidate[] {
  const seen = new Map<string, Candidate>();
  for (const s of sentences(text)) {
    for (const m of s.matchAll(TOKEN)) {
      const surface = m[0];
      const low = surface.toLowerCase().replace(/’/g, "'");
      if (low.length < 2 || FUNCTION.has(low) || /n't$/.test(low)) continue;
      const key = lemmaOf(idx, low);
      if (!key || FUNCTION.has(key) || have.has(key) || seen.has(key)) continue;
      const row = idx.byKey.get(key);
      if (!row) continue;
      // Skip capitalised words mid-sentence the dictionary only knows in lower case (names).
      if (/^[A-Z]/.test(surface) && m.index! > 0 && row.w === row.key && row.z < 40) continue;
      seen.set(key, { key, row, sentence: s, surface });
    }
  }
  return [...seen.values()].sort((a, b) => a.row.z - b.row.z);
}

/** Does Andy's sentence use the word (any form)? */
export const usesWord = (sentence: string, word: string, idx?: Index | null) => markWord(sentence, word, idx) !== null;

/** Known phrases ("give up", "by the way") inside a pasted text, in any verb form. */
export function findPhrases(text: string, idx: Index, phrases: string[], have: Set<string>): Candidate[] {
  const out: Candidate[] = [];
  const ss = sentences(text);
  for (const ph of phrases) {
    const key = ph.toLowerCase();
    const row = idx.byKey.get(key);
    if (!row || have.has(key)) continue;
    for (const s of ss) {
      const m = markWord(s, ph, idx);
      if (!m) continue;
      out.push({ key, row, sentence: s, surface: parseMarked(m)?.target ?? ph });
      break;
    }
  }
  return out;
}
