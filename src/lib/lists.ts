// Built-in word lists (NGSL core words in five stages + the TOEIC list), split into levels.
import type { Entry } from "./dict";
import { levelsOf, type Level } from "./session";
import type { Progress } from "./store";

const BASE = import.meta.env.BASE_URL;

export interface Stage {
  id: string;
  name: [string, string]; // [ja, en]
  words: string[];
  levels: Level[];
}

let listsPromise: Promise<Stage[]> | null = null;

export function loadLists(): Promise<Stage[]> {
  listsPromise ??= fetch(`${BASE}data/lists.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`lists ${r.status}`);
      return r.json();
    })
    .then((raw: { stages: { id: string; name: [string, string]; words: string[] }[] }) => raw.stages.map((s) => ({ ...s, levels: levelsOf(s.id, s.words) })))
    .catch((e) => {
      listsPromise = null;
      throw e;
    });
  return listsPromise;
}

const stageCache = new Map<string, Promise<Record<string, Entry>>>();

export function loadStage(id: string): Promise<Record<string, Entry>> {
  let p = stageCache.get(id);
  if (!p) {
    p = fetch(`${BASE}data/list-${id}.json`).then((r) => {
      if (!r.ok) throw new Error(`stage ${r.status}`);
      return r.json();
    });
    p.catch(() => stageCache.delete(id));
    stageCache.set(id, p);
  }
  return p;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Today's word: from the core lists, one Andy doesn't have yet. Same all day. */
export function wordOfTheDay(stages: Stage[], p: Progress, day: string): { stage: string; word: string } | null {
  const total = Object.keys(p.words).length;
  const ids = total < 60 ? ["s1", "s2"] : total < 200 ? ["s2", "s3"] : ["s3", "s4", "s5"];
  const pool: { stage: string; word: string }[] = [];
  for (const s of stages) if (ids.includes(s.id)) for (const w of s.words) if (!p.words[w]) pool.push({ stage: s.id, word: w });
  if (!pool.length) return null;
  return pool[hash(day) % pool.length];
}
