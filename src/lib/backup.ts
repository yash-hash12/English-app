// Backup / restore: everything as one text (JSON) to copy, share or save as a file.
import type { SrsRecord } from "./srs";
import { normalize, type Progress } from "./store";

interface BackupFile {
  app: "oboe-andy";
  v: 1;
  exported: string;
  progress: Progress;
}

export function exportBackup(p: Progress, now = new Date()): string {
  const file: BackupFile = { app: "oboe-andy", v: 1, exported: now.toISOString(), progress: p };
  return JSON.stringify(file);
}

export class BackupError extends Error {}

/** Parse a backup. Throws BackupError if the text isn't one. */
export function parseBackup(text: string): Progress {
  let obj: unknown;
  try {
    obj = JSON.parse(text.trim());
  } catch {
    throw new BackupError("invalid");
  }
  const f = obj as Partial<BackupFile>;
  if (!f || f.app !== "oboe-andy" || !f.progress || typeof f.progress !== "object") throw new BackupError("not-ours");
  return normalize(f.progress);
}

const activity = (r?: SrsRecord) => (r ? r.right + r.wrong : -1);

/** Merge: union of words and decks, the more-practised memory, best stars, all activity days. */
export function mergeBackup(cur: Progress, inc: Progress): Progress {
  const words = { ...inc.words };
  for (const [k, w] of Object.entries(cur.words)) {
    const other = words[k];
    words[k] = other ? { ...other, ...Object.fromEntries(Object.entries(w).filter(([, v]) => v !== undefined)), mine: [...new Set([...(other.mine ?? []), ...(w.mine ?? [])])] } : w;
  }
  const decks = [...cur.decks];
  for (const d of inc.decks) if (!decks.some((x) => x.id === d.id)) decks.push(d);
  const srs = { ...inc.srs };
  for (const [k, r] of Object.entries(cur.srs)) if (activity(r) >= activity(srs[k])) srs[k] = r;
  const stars = { ...inc.stars };
  for (const [k, v] of Object.entries(cur.stars)) stars[k] = Math.max(v, stars[k] ?? 0);
  const best = { ...inc.best };
  for (const [k, v] of Object.entries(cur.best)) best[k] = Math.max(v, best[k] ?? 0);
  const days = { ...inc.days };
  for (const [k, d] of Object.entries(cur.days)) {
    const o = days[k];
    days[k] = o ? { g: Math.max(o.g, d.g), a: Math.max(o.a, d.a), c: Math.max(o.c, d.c), n: Math.max(o.n, d.n), u: Math.max(o.u, d.u) } : d;
  }
  return normalize({
    ...cur,
    words,
    decks,
    srs,
    stars,
    best,
    days,
    xp: Math.max(cur.xp, inc.xp),
    stats: cur.stats.games >= inc.stats.games ? cur.stats : inc.stats,
    streak: cur.streak.count >= inc.streak.count ? { ...cur.streak, best: Math.max(cur.streak.best, inc.streak.best) } : { ...inc.streak, best: Math.max(cur.streak.best, inc.streak.best) },
  });
}
