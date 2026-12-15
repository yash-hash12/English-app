// What a game round plays with: the words to practise (items), other words that may
// appear as answers, and how hard it should be.
import type { Entry, Index } from "./dict";
import { needsPractice } from "./memory";
import { shuffle, type Rng } from "./random";
import { meter } from "./srs";
import type { MyWord, Progress } from "./store";
import { markWord } from "./text";

export interface Ex {
  en: string; // marked: "I made a {reservation}."
  ja?: string;
  mine?: boolean; // Andy's own sentence or the one he found the word in
}

export interface Item {
  id: string; // word key
  text: string;
  ja: string; // meaning used in games
  en?: string;
  ipa?: string;
  ex: Ex[];
  phrase: boolean;
}

export type DeckGame = "slice" | "stack" | "spell" | "match" | "listen" | "gap";
export type SpecialGame = "sounds" | "trap" | "phrase" | "colloc";
export type GameId = DeckGame | SpecialGame;

export interface Session {
  mode: "my" | "list";
  key: string; // "s1-3" for built-in levels, "" for Andy's words
  title: string;
  items: Item[];
  pool: Item[];
  /** Words a game may borrow when the round is too short for it (Match, Gap), best first. Unset: any from the pool. */
  fill?: Item[];
  /** A round of Andy's words with none of them due: practice that leaves every meter as it is. */
  practice?: boolean;
  difficulty: number; // 0 (gentle) .. 3 (fast)
  idx: Index;
  progress: Progress;
}

export const shortJa = (j: string[]) => j.slice(0, 2).join("、");
export const rowJa = (ja: string) => ja.split("；").slice(0, 2).join("、");

/**
 * The meaning the games show for one of Andy's words: his first few meanings, short enough
 * to fit and not stand out next to the wrong choices (which have one or two).
 */
export function gameJa(ja: string): string {
  let parts = ja
    .split(/[、,，;；]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 3);
  while (parts.length > 1 && parts.join("、").length > 14) parts = parts.slice(0, -1);
  return parts.join("、") || "?";
}

export function itemFromWord(k: string, w: MyWord, idx?: Index | null): Item {
  const ex: Ex[] = [];
  for (const s of w.mine ?? []) {
    const m = markWord(s, w.text, idx);
    if (m) ex.push({ en: m, mine: true });
  }
  if (w.found) {
    const m = markWord(w.found, w.text, idx);
    if (m) ex.push({ en: m, mine: true });
  }
  for (const [en, ja] of w.ex ?? []) ex.push({ en, ja });
  return { id: k, text: w.text, ja: gameJa(w.ja ?? ""), en: w.en, ipa: w.ipa, ex, phrase: /\s/.test(w.text.trim()) };
}

export function itemFromEntry(key: string, e: Entry): Item {
  return { id: key, text: e.w, ja: shortJa(e.j), en: e.d, ipa: e.i, ex: (e.x ?? []).map(([en, ja]) => ({ en, ja })), phrase: /\s/.test(e.w) };
}

export const MIN_WORDS = 3;
const FOCUS = 10;

/**
 * A round with Andy's own words: only the ones whose turn it is (missed or back for a check,
 * then new ones), up to 10. Resting words stay out. With none waiting it's a practice round
 * over all his words, lowest meter first, where right answers change nothing.
 * A game that needs more words than that borrows from `fill`: the words nearest to coming
 * back first, so the ones he has only just got right stay out of sight.
 */
export function mySession(idx: Index, p: Progress, opts: { deck?: string; title?: string } = {}, rng: Rng = Math.random, now = Date.now()): Session {
  const keys = Object.keys(p.words).filter((k) => !opts.deck || p.words[k].deck === opts.deck);
  const turn = needsPractice(p, now, opts.deck);
  const waiting = new Set(turn);
  const others = shuffle(
    keys.filter((k) => !waiting.has(k)),
    rng,
  ).sort((a, b) => meter(p.srs[a], now) - meter(p.srs[b], now));
  const practice = !turn.length;
  const focus = (practice ? others : turn).slice(0, FOCUS);
  const all = keys.map((k) => itemFromWord(k, p.words[k], idx));
  const byKey = new Map(all.map((i) => [i.id, i]));
  const inRound = new Set(focus);
  return {
    mode: "my",
    key: "",
    title: opts.title ?? "",
    items: focus.map((k) => byKey.get(k)!),
    pool: all,
    fill: [...turn, ...others].filter((k) => !inRound.has(k)).map((k) => byKey.get(k)!),
    practice,
    difficulty: Math.min(2, Math.floor(keys.length / 40)),
    idx,
    progress: p,
  };
}

export interface Level {
  id: string; // "s1-3"
  stage: string; // "s1"
  n: number; // 1-based
  words: string[];
}

export const LEVEL_SIZE = 20;

export function levelsOf(stageId: string, words: string[]): Level[] {
  const out: Level[] = [];
  for (let i = 0; i < words.length; i += LEVEL_SIZE) out.push({ id: `${stageId}-${out.length + 1}`, stage: stageId, n: out.length + 1, words: words.slice(i, i + LEVEL_SIZE) });
  // fold a tiny tail into the previous level
  if (out.length > 1 && out[out.length - 1].words.length < 8) {
    const tail = out.pop()!;
    out[out.length - 1].words.push(...tail.words);
  }
  return out;
}

/** A round over a built-in level, playable whether or not Andy has those words. */
export function levelSession(idx: Index, lv: Level, entries: Record<string, Entry>, p: Progress, title: string, rng: Rng = Math.random): Session {
  const all = lv.words.filter((w) => entries[w]).map((w) => (p.words[w] ? itemFromWord(w, p.words[w], idx) : itemFromEntry(w, entries[w])));
  const stageN = Number(lv.stage.replace(/\D/g, "")) || 4;
  return {
    mode: "list",
    key: lv.id,
    title,
    items: shuffle(all, rng).slice(0, 12),
    pool: all,
    difficulty: Math.min(3, Math.floor(stageN / 2)),
    idx,
    progress: p,
  };
}
