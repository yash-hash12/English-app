// How strong each word's memory is. Every word is a firefly: it glows while the memory
// is fresh and fades as its review comes due. Playing with it makes it glow again.
import { INTERVALS, MAX_BOX, type SrsRecord } from "./srs";
import type { Progress } from "./store";

export type Status = "new" | "fading" | "glowing";

export function status(rec: SrsRecord | undefined, now = Date.now()): Status {
  if (!rec || rec.box === 0) return "new";
  return now >= rec.due ? "fading" : "glowing";
}

/** 0..1 brightness of the firefly glow. */
export function glow(rec: SrsRecord | undefined, now = Date.now()): number {
  if (!rec || rec.box === 0) return 0.12;
  const full = 0.35 + 0.65 * (rec.box / MAX_BOX);
  if (now < rec.due) return full;
  const over = Math.min(1, (now - rec.due) / Math.max(INTERVALS[rec.box], 4 * 3600_000));
  return Math.max(0.1, full * (1 - 0.75 * over));
}

/** Words that need attention: fading first (most overdue first), then new ones (oldest first). */
export function needsPractice(p: Progress, now = Date.now(), deck?: string): string[] {
  const mine = Object.keys(p.words).filter((k) => !deck || p.words[k].deck === deck);
  const fading = mine.filter((k) => status(p.srs[k], now) === "fading").sort((a, b) => p.srs[a].due - p.srs[b].due);
  const fresh = mine.filter((k) => status(p.srs[k], now) === "new").sort((a, b) => p.words[a].added - p.words[b].added);
  return [...fading, ...fresh];
}

/** How well all words are remembered, 0..1: the average glow, with words never practised as 0. */
export function memoryHealth(p: Progress, now = Date.now()): number {
  const mine = Object.keys(p.words);
  if (!mine.length) return 0;
  return mine.reduce((s, k) => s + (status(p.srs[k], now) === "new" ? 0 : glow(p.srs[k], now)), 0) / mine.length;
}

export function counts(p: Progress, now = Date.now()) {
  const c = { glowing: 0, fading: 0, new: 0 };
  for (const k of Object.keys(p.words)) c[status(p.srs[k], now)]++;
  return c;
}

/** Words ready for "Use it!": remembered for a day or more, no own sentence yet. */
export function useItCandidates(p: Progress): string[] {
  return Object.keys(p.words)
    .filter((k) => (p.srs[k]?.box ?? 0) >= 3 && !(p.words[k].mine?.length))
    .sort((a, b) => (p.srs[b]?.box ?? 0) - (p.srs[a]?.box ?? 0) || p.words[a].added - p.words[b].added);
}
