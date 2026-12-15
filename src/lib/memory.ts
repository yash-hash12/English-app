// How each of Andy's words is doing. Every word is a firefly with a meter (srs.ts): a right
// answer fills it and the word rests, glowing, out of the games. As the meter drains the glow
// dims, and when it reaches the line the word comes back into the games to be lit again.
import { meter, resting, type SrsRecord } from "./srs";
import type { Progress } from "./store";

/** new: never practised. fading: its turn in the games (back for a check, or missed). glowing: resting. */
export type Status = "new" | "fading" | "glowing";

export function status(rec: SrsRecord | undefined, now = Date.now()): Status {
  if (!rec || (rec.box === 0 && rec.right + rec.wrong === 0)) return "new";
  return resting(rec, now) ? "glowing" : "fading";
}

/** 0..1 brightness of the firefly glow: its meter, never quite dark. */
export function glow(rec: SrsRecord | undefined, now = Date.now()): number {
  return Math.max(0.12, meter(rec, now));
}

/** Words whose turn it is: missed and back-for-a-check first (longest waiting first), then new ones (oldest first). */
export function needsPractice(p: Progress, now = Date.now(), deck?: string): string[] {
  const mine = Object.keys(p.words).filter((k) => !deck || p.words[k].deck === deck);
  const fading = mine.filter((k) => status(p.srs[k], now) === "fading").sort((a, b) => p.srs[a].due - p.srs[b].due);
  const fresh = mine.filter((k) => status(p.srs[k], now) === "new").sort((a, b) => p.words[a].added - p.words[b].added);
  return [...fading, ...fresh];
}

/** How full the meters are on average, 0..1, with words never practised as empty. */
export function memoryHealth(p: Progress, now = Date.now()): number {
  const mine = Object.keys(p.words);
  if (!mine.length) return 0;
  return mine.reduce((s, k) => s + meter(p.srs[k], now), 0) / mine.length;
}

export function counts(p: Progress, now = Date.now()) {
  const c = { glowing: 0, fading: 0, new: 0 };
  for (const k of Object.keys(p.words)) c[status(p.srs[k], now)]++;
  return c;
}

/** The resting word that comes back first. */
export function nextBack(p: Progress, now = Date.now()): { key: string; due: number } | null {
  let best: { key: string; due: number } | null = null;
  for (const k of Object.keys(p.words)) {
    const r = p.srs[k];
    if (resting(r, now) && (!best || r.due < best.due)) best = { key: k, due: r.due };
  }
  return best;
}

/** Words ready for "Use it!": answered right at least once, no own sentence yet. */
export function useItCandidates(p: Progress): string[] {
  return Object.keys(p.words)
    .filter((k) => (p.srs[k]?.box ?? 0) >= 1 && !(p.words[k].mine?.length))
    .sort((a, b) => (p.srs[b]?.box ?? 0) - (p.srs[a]?.box ?? 0) || p.words[a].added - p.words[b].added);
}
