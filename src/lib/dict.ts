// Word data. The search index holds every word (~38k) with its short Japanese meaning and
// frequency; full entries (definitions, IPA, example sentences) are split by first letter
// and loaded when needed. Both are cached for offline use by the service worker.
import { shuffle, type Rng } from "./random";

const BASE = import.meta.env.BASE_URL;

export interface Entry {
  w: string; // headword as shown
  j: string[]; // short Japanese meanings
  s?: string[]; // all senses (Japanese)
  p?: string; // parts of speech, most used first: n v a r
  d?: string; // English definition
  i?: string; // IPA (US)
  x?: [string, string][]; // example sentences: ["I {ate} it.", "それを食べた。"]
  e?: string; // English-only example
}

export interface Row {
  w: string;
  key: string;
  ja: string; // short meanings joined with "；"
  z: number; // zipf frequency × 10 (70 = extremely common, 30 = rare)
  pos: string; // main part of speech
}

export interface Index {
  rows: Row[]; // most common first
  byKey: Map<string, Row>;
  irr: Record<string, string>; // irregular form -> base ("went" -> "go")
  forms: Map<string, string[]>; // base -> irregular forms
  byLen: Map<number, Row[]>; // common single words by length (for look-alike decoys)
}

// Function words: never suggested from pasted text, never used as decoys.
export const FUNCTION = new Set(
  `a an the and or but nor so yet if then than because while though although since until unless whether as of to in on at by for from with without within into onto upon about above below over under between among through during before after against across along around behind beside besides beyond toward towards via per i me my mine myself you your yours yourself he him his himself she her hers herself it its itself we us our ours ourselves they them their theirs themselves this that these those who whom whose which what whatever whoever where when why how there here be am is are was were been being have has had do does did will would shall should can could may might must ought not no yes all any some each every either neither both few many much more most other another such own same one none nothing something anything everything someone anyone everyone somebody anybody everybody also too very just only even still already up down out off away back o'clock mr mrs ms dr etc ok oh im dont`.split(
    /\s+/,
  ),
);

let indexPromise: Promise<Index> | null = null;
let indexCache: Index | null = null;

export function buildIndex(raw: { w: [string, string, number, string][]; irr: Record<string, string> }): Index {
  const rows: Row[] = raw.w.map(([w, ja, z, pos]) => ({ w, key: w.toLowerCase(), ja, z, pos }));
  const byKey = new Map<string, Row>();
  for (const r of rows) if (!byKey.has(r.key)) byKey.set(r.key, r);
  const forms = new Map<string, string[]>();
  for (const [f, b] of Object.entries(raw.irr)) forms.set(b, [...(forms.get(b) ?? []), f]);
  const byLen = new Map<number, Row[]>();
  for (const r of rows) {
    if (r.z < 34 || !/^[a-z]+$/.test(r.key) || FUNCTION.has(r.key) || raw.irr[r.key]) continue;
    const l = r.key.length;
    if (!byLen.has(l)) byLen.set(l, []);
    byLen.get(l)!.push(r);
  }
  return { rows, byKey, irr: raw.irr, forms, byLen };
}

export function loadIndex(): Promise<Index> {
  indexPromise ??= fetch(`${BASE}data/index.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`index ${r.status}`);
      return r.json();
    })
    .then((raw) => (indexCache = buildIndex(raw)))
    .catch((e) => {
      indexPromise = null;
      throw e;
    });
  return indexPromise;
}

export const getIndex = () => indexCache;

const shards = new Map<string, Promise<Record<string, Entry>>>();

export const shardOf = (key: string) => (/^[a-z]/.test(key) ? key[0] : "_");

/** One letter of the full dictionary. Fails (and is tried again next time) when it can't be loaded. */
export function loadShard(letter: string): Promise<Record<string, Entry>> {
  let p = shards.get(letter);
  if (!p) {
    p = fetch(`${BASE}data/dict/${letter}.json`).then((r) => {
      if (!r.ok) throw new Error(`dictionary part ${letter}: HTTP ${r.status}`);
      return r.json() as Promise<Record<string, Entry>>;
    });
    shards.set(letter, p);
    p.catch(() => shards.delete(letter));
  }
  return p;
}

/** A word's full entry, or null when there is none or it can't be loaded (offline). */
export async function getEntry(key: string): Promise<Entry | null> {
  try {
    const shard = await loadShard(shardOf(key));
    return shard[key] ?? null;
  } catch {
    return null;
  }
}

export const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

// --- Searching ----------------------------------------------------------------------------

const JP = /[぀-ヿ一-鿿]/;
export const hasJapanese = (s: string) => JP.test(s);

/** English prefix search, or Japanese → English when the query is Japanese. */
export function search(idx: Index, q: string, n = 8): Row[] {
  const s = q.trim().toLowerCase().replace(/\s+/g, " ").replace(/[’‘]/g, "'");
  if (!s) return [];
  if (hasJapanese(s)) {
    const hits: { r: Row; score: number }[] = [];
    for (const r of idx.rows) {
      if (!r.ja.includes(s)) continue;
      const terms = r.ja.split("；");
      const score = (terms[0] === s ? 30 : 0) + (terms.includes(s) ? 20 : 0) + (terms.some((t) => t.startsWith(s)) ? 8 : 0) + r.z / 4;
      hits.push({ r, score });
      if (hits.length > 400) break;
    }
    return hits
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map((h) => h.r);
  }
  const out: Row[] = [];
  const push = (r?: Row) => r && !out.includes(r) && out.push(r);
  push(idx.byKey.get(s));
  const lem = lemmaOf(idx, s);
  if (lem) push(idx.byKey.get(lem));
  for (const r of idx.rows) {
    if (out.length >= n) break;
    if (r.key.startsWith(s)) push(r);
  }
  return out.slice(0, n);
}

/** Base form of a word as it appears in text ("went" → "go", "studies" → "study"). */
export function lemmaOf(idx: Index, token: string): string | null {
  const w = token
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^'+|'+$/g, "");
  if (!w) return null;
  const irr = idx.irr[w];
  if (irr && idx.byKey.has(irr)) return irr;
  const self = idx.byKey.get(w);
  const cands: string[] = [];
  const add = (c: string, pos: string) => {
    const r = idx.byKey.get(c);
    if (r && c.length > 1 && pos.includes(r.pos || "?")) cands.push(c);
  };
  if (w.endsWith("'s")) add(w.slice(0, -2), "nvar?");
  if (w.endsWith("ies")) add(w.slice(0, -3) + "y", "nv");
  if (w.endsWith("es")) add(w.slice(0, -2), "nv");
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1), "nv");
  if (w.endsWith("ied")) add(w.slice(0, -3) + "y", "v");
  if (w.endsWith("ed")) {
    if (/(.)\1ed$/.test(w)) add(w.slice(0, -3), "v");
    add(w.slice(0, -2), "v");
    add(w.slice(0, -1), "v");
  }
  if (w.endsWith("ing")) {
    if (/(.)\1ing$/.test(w)) add(w.slice(0, -4), "v");
    add(w.slice(0, -3), "v");
    add(w.slice(0, -3) + "e", "v");
  }
  if (w.endsWith("ier")) add(w.slice(0, -3) + "y", "a");
  if (w.endsWith("iest")) add(w.slice(0, -4) + "y", "a");
  if (w.endsWith("er")) {
    if (/(.)\1er$/.test(w)) add(w.slice(0, -3), "a");
    add(w.slice(0, -2), "a");
    add(w.slice(0, -1), "a");
  }
  if (w.endsWith("est")) {
    if (/(.)\1est$/.test(w)) add(w.slice(0, -4), "a");
    add(w.slice(0, -3), "a");
    add(w.slice(0, -2), "a");
  }
  const base = cands[0];
  if (!base) return self ? self.key : null;
  if (!self) return base;
  // Both exist: keep a common noun in its own right ("building", "morning", "feeling").
  if (self.pos === "n" && self.z >= 43 && !w.endsWith("s")) return self.key;
  return idx.byKey.get(base)!.z >= self.z - 5 ? base : self.key;
}

/** Forms a word may take in a sentence (for spotting it in text). */
export function formsOf(word: string, idx?: Index | null): string[] {
  const w = word.toLowerCase();
  const f = new Set([w]);
  if (/^[a-z]+$/.test(w)) {
    if (/(s|x|z|ch|sh)$/.test(w)) f.add(w + "es");
    else if (/[^aeiou]y$/.test(w)) f.add(w.slice(0, -1) + "ies");
    else f.add(w + "s");
    if (w.endsWith("e")) ["d", "r", "st"].forEach((s) => f.add(w + s)), f.add(w.slice(0, -1) + "ing");
    else if (/[^aeiou]y$/.test(w)) ["ied", "ier", "iest"].forEach((s) => f.add(w.slice(0, -1) + s)), f.add(w + "ing");
    else {
      ["ed", "ing", "er", "est"].forEach((s) => f.add(w + s));
      if (/(^|[^aeiou])[aeiou][bdgklmnprt]$/.test(w)) ["ed", "ing", "er", "est"].forEach((s) => f.add(w + w.slice(-1) + s));
    }
  }
  for (const x of idx?.forms.get(w) ?? []) f.add(x);
  return [...f];
}

// --- Look-alikes and decoys ------------------------------------------------------------------

export function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** Common words spelled like `word` (quiet → quite, quit, quest). */
export function lookAlikes(idx: Index, word: string, n: number, exclude: Set<string>, rng: Rng = Math.random): Row[] {
  const key = word.toLowerCase();
  const L = key.length;
  const scored: [number, Row][] = [];
  for (let len = L - 2; len <= L + 2; len++)
    for (const r of idx.byLen.get(len) ?? []) {
      if (r.key === key || exclude.has(r.key)) continue;
      const d = lev(key, r.key);
      if (d > Math.max(2, Math.ceil(L / 3))) continue;
      scored.push([d - (r.key[0] === key[0] ? 0.6 : 0) - (r.key.slice(-2) === key.slice(-2) ? 0.3 : 0) - r.z / 120 + rng() * 0.8, r]);
    }
  scored.sort((a, b) => a[0] - b[0]);
  return scored.slice(0, n).map((s) => s[1]);
}

/** Random common words (for meaning decoys), preferring the same part of speech. */
export function commonWords(idx: Index, n: number, exclude: Set<string>, pos = "", rng: Rng = Math.random): Row[] {
  const pool = idx.rows.slice(0, 6000).filter((r) => r.z >= 40 && /^[a-z]+$/.test(r.key) && !FUNCTION.has(r.key) && !exclude.has(r.key) && !idx.irr[r.key]);
  const same = pos ? pool.filter((r) => r.pos === pos) : [];
  return shuffle(same.length >= n * 3 ? same : pool, rng).slice(0, n);
}
