// When each of Andy's words shows up in his games: a meter for each word.
//
// A word he saves shows up in his games. Answer it right and its meter fills up: the word
// rests and stays out of the games. The meter slowly drains, and when it drops to the line
// the word comes back for a check. Right again, and it rests longer: 3 days, then 2 weeks,
// a month, 3 months, and 6 months from then on. A mistake brings it back into the games
// until he gets it right, and its rests start again from 3 days.
//
// A right answer while it rests (the word turned up anyway, in a list level or a practice
// round) changes nothing: pushing the date back each time would keep a word that comes up
// often from ever being checked, so its rests could never grow.
//
// A word comes back on a day, not at a clock time: right at 9 pm and it's back three days
// later from the early morning, so it's waiting whenever he plays that day.

export interface SrsRecord {
  box: number; // 0 = in the games (new, or missed); 1..MAX_BOX = checks passed in a row
  due: number; // epoch ms: when it comes back (the start of a day); 0 while in the games
  last?: number; // epoch ms: when this rest began (its last right answer, or the mistake)
  right: number;
  wrong: number;
}

const HOUR = 3600_000;
export const DAY = 24 * HOUR;
/** How many days a word rests after each check it passes: box 1 = 3 days, box 2 = 2 weeks… */
export const REST_DAYS = [0, 3, 14, 30, 90, 180];
export const MAX_BOX = REST_DAYS.length - 1;
/** A new day starts at 4 am: a word due "tomorrow" isn't waiting yet in a round at 1 am. */
export const DAY_START_HOUR = 4;
/** The meter is full right after a right answer; the word comes back when it drains to here. */
export const LINE = 0.25;

export const newRecord = (): SrsRecord => ({ box: 0, due: 0, right: 0, wrong: 0 });

/** The start (4 am) of the day `days` after the day `now` falls on. */
export function dayAfter(now: number, days: number): number {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1); // 1 am still counts as the day before
  d.setDate(d.getDate() + days);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

/** Whole days from `now`'s day to `t`'s day (0 = today, 1 = tomorrow). */
export function daysUntil(t: number, now: number): number {
  return Math.round((dayAfter(t, 0) - dayAfter(now, 0)) / DAY);
}

export function grade(rec: SrsRecord | undefined, correct: boolean, now: number): SrsRecord {
  const r = rec ? { ...rec } : newRecord();
  if (!correct) {
    r.wrong++;
    r.box = 0; // back in the games until he gets it right
    r.due = 0;
    r.last = now;
    return r;
  }
  r.right++;
  if (r.box > 0 && now < r.due) return r; // resting: practice, the plan stays
  r.box = Math.min(MAX_BOX, r.box + 1);
  r.last = now;
  r.due = dayAfter(now, REST_DAYS[r.box]);
  return r;
}

/** True while the word stays out of the games. */
export const resting = (rec: SrsRecord | undefined, now: number) => !!rec && rec.box > 0 && now < rec.due;

/**
 * The word's meter, 0..1: full right after a right answer, draining steadily to LINE on the
 * day it comes back, then on towards empty. 0 for a word that is new or was just missed.
 */
export function meter(rec: SrsRecord | undefined, now: number): number {
  if (!rec || rec.box === 0) return 0;
  const start = rec.last ?? rec.due - REST_DAYS[rec.box] * DAY;
  const left = (rec.due - now) / Math.max(rec.due - start, HOUR); // 1 at the start, 0 when due
  return Math.max(0, Math.min(1, LINE + (1 - LINE) * left));
}

/** The plan before the meter: 7 boxes, from 4 hours up to 3 months. Older saves use it. */
const OLD_HOURS = [0, 4, 24, 72, 168, 336, 720, 2160];
const OLD_TO_NEW = [0, 0, 1, 1, 2, 2, 3, 4];

/**
 * A record from the old plan, moved to the new one. Each box gets the rest of the same length
 * or the next shorter one, counted from when its old rest began. A word in box 1 (right once a
 * few hours ago, or just missed) goes back into the games, and a word already due stays due.
 */
export function fromOldPlan(rec: SrsRecord, now: number): SrsRecord {
  const old = Math.max(0, Math.min(OLD_HOURS.length - 1, Math.round(rec.box) || 0));
  const box = OLD_TO_NEW[old];
  const counts = { right: rec.right ?? 0, wrong: rec.wrong ?? 0 };
  if (!box || !Number.isFinite(rec.due)) return { ...counts, box: 0, due: 0 };
  const last = rec.due - OLD_HOURS[old] * HOUR;
  const due = rec.due <= now ? rec.due : dayAfter(last, REST_DAYS[box]);
  return { ...counts, box, due, last };
}
