// Leitner-style spaced repetition, shown in the app as fireflies that glow and fade.
// box 0 = never seen; 1..7 = increasingly well known. A word answered correctly once
// it's due climbs a box; a mistake drops it back to box 1 so it returns soon.
// A right answer before it's due (the word turned up in a game anyway) is practice: it
// changes neither the box nor the review date. Pushing the date back each time would
// keep a word that comes up often from ever being due, so it could never climb.

export interface SrsRecord {
  box: number;
  due: number; // epoch ms
  right: number;
  wrong: number;
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const INTERVALS = [0, 4 * HOUR, 1 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 90 * DAY];
export const MAX_BOX = INTERVALS.length - 1;

export const newRecord = (): SrsRecord => ({ box: 0, due: 0, right: 0, wrong: 0 });

export function grade(rec: SrsRecord | undefined, correct: boolean, now: number): SrsRecord {
  const r = rec ? { ...rec } : newRecord();
  if (correct) {
    r.right++;
    if (r.box > 0 && now < r.due) return r; // practice before it's due: the plan stays
    r.box = Math.min(MAX_BOX, r.box + 1);
  } else {
    r.wrong++;
    r.box = 1;
  }
  r.due = now + INTERVALS[r.box];
  return r;
}

export const isDue = (rec: SrsRecord | undefined, now: number) => !!rec && rec.box > 0 && rec.due <= now;

/** 0..1 mastery used for colouring tiles. */
export const mastery = (rec: SrsRecord | undefined) => (rec ? rec.box / MAX_BOX : 0);
