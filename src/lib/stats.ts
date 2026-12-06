// Activity summaries for the Stats screen and the daily goal.
import { dayKey, type DayLog, type Progress } from "./store";

export const emptyDay = (): DayLog => ({ g: 0, a: 0, c: 0, n: 0, u: 0 });

export function todayLog(p: Progress, now = Date.now()): DayLog {
  return p.days[dayKey(now)] ?? emptyDay();
}

/** The last `n` days, oldest first. */
export function lastDays(p: Progress, n = 7, now = Date.now()) {
  return Array.from({ length: n }, (_, i) => {
    const t = now - (n - 1 - i) * 86_400_000;
    const key = dayKey(t);
    return { key, date: new Date(t), log: p.days[key] ?? emptyDay() };
  });
}

export function sum(logs: DayLog[]): DayLog {
  return logs.reduce((s, l) => ({ g: s.g + l.g, a: s.a + l.a, c: s.c + l.c, n: s.n + l.n, u: s.u + l.u }), emptyDay());
}

/** Words most often missed (and still not solid). */
export function mostMissed(p: Progress, n = 5): string[] {
  return Object.keys(p.words)
    .filter((k) => (p.srs[k]?.wrong ?? 0) > 0)
    .sort((a, b) => (p.srs[b].wrong - p.srs[b].right * 0.3) - (p.srs[a].wrong - p.srs[a].right * 0.3))
    .slice(0, n);
}

export function sourceCounts(p: Progress): [string, number][] {
  const c = new Map<string, number>();
  for (const w of Object.values(p.words)) if (w.source) c.set(w.source, (c.get(w.source) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1]);
}

/** Days in the last `n` with any practice. */
export const activeDays = (p: Progress, n = 30, now = Date.now()) => lastDays(p, n, now).filter((d) => d.log.g || d.log.u).length;
