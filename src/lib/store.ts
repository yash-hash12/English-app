// Everything Andy owns, saved on his phone (localStorage): his words and decks, each
// word's memory, level stars, daily activity, streak and settings. Nothing leaves the phone.
import { useSyncExternalStore } from "react";
import { fromOldPlan, grade, type SrsRecord } from "./srs";

export type Lang = "ja" | "en";

export interface MyWord {
  text: string; // as shown, e.g. "reservation" or "give up"
  ja: string; // the Japanese meaning Andy chose (or typed)
  en?: string; // simple English definition
  ipa?: string;
  ex?: [string, string][]; // dictionary examples: ["I made a {reservation}.", "予約した。"]
  found?: string; // the sentence where he found the word
  source?: string; // where he found it: a SOURCE id or his own label
  sourceNote?: string; // e.g. "ONE PIECE ep. 12"
  note?: string; // memo / mnemonic
  mine?: string[]; // sentences he wrote himself ("Use it!")
  deck: string;
  added: number;
  custom?: boolean; // not from the dictionary
}

export interface Deck {
  id: string;
  name: string;
  emoji: string;
}

export interface DayLog {
  g: number; // games
  a: number; // answers
  c: number; // correct answers
  n: number; // words added
  u: number; // own sentences written
}

export interface Settings {
  lang: Lang;
  sound: boolean;
  haptics: boolean;
  voice: boolean;
  voiceRate: number;
  accent: "us" | "uk";
  showIpa: boolean;
  jaHints: boolean; // Japanese translations under game sentences
  dailyGoal: number; // answers per day
  reminderTime: string; // "20:00"
}

export interface Progress {
  words: Record<string, MyWord>; // key: lower-case text
  decks: Deck[];
  srs: Record<string, SrsRecord>;
  plan: number; // which memory plan the srs records follow (PLAN; older saves have none)
  stars: Record<string, number>; // "s1-3:slice" -> best stars
  best: Record<string, number>;
  xp: number;
  streak: { day: string; count: number; best: number };
  days: Record<string, DayLog>; // "2026-12-06" -> activity
  stats: { games: number; answers: number; correct: number };
  settings: Settings;
  lastBackup: number;
  installDismissed: boolean;
}

const KEY = "oboe-andy:v1";
/** 2: the meter (3 days, 2 weeks, 1 month…). Saves without it follow the old 7-box plan. */
export const PLAN = 2;
export const MAIN_DECK = "main";

export const defaultSettings = (): Settings => ({
  lang: "ja",
  sound: true,
  haptics: true,
  voice: true,
  voiceRate: 0.9,
  accent: "us",
  showIpa: true,
  jaHints: true,
  dailyGoal: 20,
  reminderTime: "20:00",
});

export const defaultProgress = (): Progress => ({
  words: {},
  decks: [{ id: MAIN_DECK, name: "", emoji: "📗" }],
  srs: {},
  plan: PLAN,
  stars: {},
  best: {},
  xp: 0,
  streak: { day: "", count: 0, best: 0 },
  days: {},
  stats: { games: 0, answers: 0, correct: 0 },
  settings: defaultSettings(),
  lastBackup: 0,
  installDismissed: false,
});

/** The word partners ("make a mistake") moved from Phrases to Collocations: their stars go too. */
function movedSets(m: Record<string, number> | undefined): Record<string, number> {
  const out = { ...(m ?? {}) };
  for (const [k, v] of Object.entries(out)) {
    const set = /^phrase:(co\d+)$/.exec(k)?.[1];
    if (!set) continue;
    out[`colloc:${set}`] = Math.max(out[`colloc:${set}`] ?? 0, v);
    delete out[k];
  }
  return out;
}

/** Memory records from a save made before the meter, moved to the new plan. */
function onNewPlan(srs: Record<string, SrsRecord>, now: number): Record<string, SrsRecord> {
  const out: Record<string, SrsRecord> = {};
  for (const [k, r] of Object.entries(srs)) if (r && typeof r === "object" && typeof r.box === "number") out[k] = fromOldPlan(r, now);
  return out;
}

/** Fill in fields missing from older saves or imported backups. */
export function normalize(p: Partial<Progress>, now = Date.now()): Progress {
  const d = defaultProgress();
  const decks = Array.isArray(p.decks) && p.decks.length ? p.decks : d.decks;
  if (!decks.some((x) => x.id === MAIN_DECK)) decks.unshift(d.decks[0]);
  const words: Record<string, MyWord> = {};
  for (const [k, w] of Object.entries(p.words ?? {})) {
    if (!w || typeof w.text !== "string") continue;
    words[k] = { ...w, deck: decks.some((x) => x.id === w.deck) ? w.deck : MAIN_DECK, ja: w.ja ?? "", added: w.added ?? 0 };
  }
  return {
    ...d,
    ...p,
    words,
    decks,
    srs: (p.plan ?? 1) < PLAN ? onNewPlan(p.srs ?? {}, now) : (p.srs ?? {}),
    plan: PLAN,
    stars: movedSets(p.stars),
    best: movedSets(p.best),
    streak: { ...d.streak, ...(p.streak ?? {}) },
    days: p.days ?? {},
    stats: { ...d.stats, ...(p.stats ?? {}) },
    settings: { ...d.settings, ...(p.settings ?? {}) },
    lastBackup: p.lastBackup ?? 0,
    installDismissed: p.installDismissed ?? false,
  };
}

function load(): Progress {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return defaultProgress();
    const saved = JSON.parse(raw);
    const p = normalize(saved);
    if ((saved?.plan ?? 1) < PLAN) {
      // Moved to the meter: store the result so every load agrees, and keep the old save once.
      try {
        localStorage.setItem(KEY, JSON.stringify(p));
        if (!localStorage.getItem(`${KEY}:plan1`)) localStorage.setItem(`${KEY}:plan1`, raw);
      } catch {
        /* saved with his next change */
      }
    }
    return p;
  } catch {
    // Starting empty would overwrite his words on the next save. Keep a copy so they can be recovered.
    try {
      if (raw && !localStorage.getItem(`${KEY}:unreadable`)) localStorage.setItem(`${KEY}:unreadable`, raw);
    } catch {
      /* no room for a copy */
    }
    return defaultProgress();
  }
}

let state: Progress = typeof localStorage === "undefined" ? defaultProgress() : load();
const listeners = new Set<() => void>();

let saveFailed = false;
/** The phone refused the last save (storage full or blocked): changes only last until the app closes. */
export const saveProblem = () => saveFailed;

export function commit(next: Progress) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true; // keep going in memory, and warn him (App)
  }
  listeners.forEach((l) => l());
}

export const getProgress = () => state;

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export const dayKey = (now = Date.now()) => new Date(now).toLocaleDateString("en-CA");
export const wordKey = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ").replace(/[’‘]/g, "'");

function bumpDay(p: Progress, patch: Partial<DayLog>, now: number): Record<string, DayLog> {
  const k = dayKey(now);
  const cur = p.days[k] ?? { g: 0, a: 0, c: 0, n: 0, u: 0 };
  const next = { ...cur };
  for (const [f, v] of Object.entries(patch) as [keyof DayLog, number][]) next[f] = (next[f] ?? 0) + v;
  return { ...p.days, [k]: next };
}

/** Practising (a game or an own sentence) keeps the streak alive. */
function touchStreak(p: Progress, now: number) {
  const d = dayKey(now);
  let { day, count, best } = p.streak;
  if (day !== d) {
    count = day === dayKey(now - 86_400_000) ? count + 1 : 1;
    day = d;
  }
  return { day, count, best: Math.max(best, count) };
}

export function liveStreak(p: Progress, now = Date.now()): number {
  return p.streak.day === dayKey(now) || p.streak.day === dayKey(now - 86_400_000) ? p.streak.count : 0;
}

// --- Words ---------------------------------------------------------------------------

/** Meanings as one tidy list: "猫、 ねこ,,猫、" → "猫、ねこ". */
export function normJa(ja: string): string {
  const parts = ja
    .split(/[、,，;；]/)
    .map((x) => x.trim())
    .filter(Boolean);
  return [...new Set(parts)].join("、");
}

export function addWords(list: Omit<MyWord, "added">[], now = Date.now()): number {
  const words = { ...state.words };
  let added = 0;
  for (const w of list) {
    const k = wordKey(w.text);
    if (!k || words[k]) continue;
    words[k] = { ...w, text: w.text.trim(), ja: normJa(w.ja) || w.ja, added: now + added };
    added++;
  }
  if (added) commit({ ...state, words, days: bumpDay(state, { n: added }, now) });
  return added;
}

export function updateWord(k: string, patch: Partial<MyWord>) {
  const w = state.words[k];
  if (!w) return;
  const clean: Record<string, unknown> = {};
  for (const [f, v] of Object.entries(patch)) clean[f] = typeof v === "string" && f !== "ja" ? v.trim() || undefined : v;
  if (typeof patch.ja === "string") clean.ja = normJa(patch.ja) || w.ja; // never empty
  commit({ ...state, words: { ...state.words, [k]: { ...w, ...(clean as Partial<MyWord>) } } });
}

export function removeWord(k: string) {
  const words = { ...state.words };
  delete words[k];
  const srs = { ...state.srs };
  delete srs[k];
  commit({ ...state, words, srs });
}

/** Save a sentence Andy wrote with the word: it counts as a strong review. */
export function addMySentence(k: string, sentence: string, now = Date.now()) {
  const w = state.words[k];
  if (!w || !sentence.trim()) return;
  const words = { ...state.words, [k]: { ...w, mine: [...(w.mine ?? []), sentence.trim()] } };
  const srs = { ...state.srs, [k]: grade(state.srs[k], true, now) };
  commit({ ...state, words, srs, xp: state.xp + 25, streak: touchStreak(state, now), days: bumpDay(state, { u: 1 }, now) });
}

export function removeMySentence(k: string, i: number) {
  const w = state.words[k];
  if (!w?.mine) return;
  updateWord(k, { mine: w.mine.filter((_, j) => j !== i) });
}

// --- Decks ---------------------------------------------------------------------------

export function addDeck(name: string, emoji: string): string {
  const id = `d${Date.now().toString(36)}`;
  commit({ ...state, decks: [...state.decks, { id, name: name.trim(), emoji }] });
  return id;
}

export function updateDeck(id: string, patch: Partial<Deck>) {
  commit({ ...state, decks: state.decks.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
}

/** Delete a deck; its words move to the main deck. */
export function removeDeck(id: string) {
  if (id === MAIN_DECK) return;
  const words: Record<string, MyWord> = {};
  for (const [k, w] of Object.entries(state.words)) words[k] = w.deck === id ? { ...w, deck: MAIN_DECK } : w;
  commit({ ...state, decks: state.decks.filter((d) => d.id !== id), words });
}

// --- Settings --------------------------------------------------------------------------

export function updateSettings(patch: Partial<Settings>) {
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function setFlags(patch: Partial<Pick<Progress, "lastBackup" | "installDismissed">>) {
  commit({ ...state, ...patch });
}

export function resetAll() {
  commit({ ...defaultProgress(), settings: state.settings });
}

// --- Games -------------------------------------------------------------------------------

export interface GameOutcome {
  key: string; // "s1-3:slice" for built-in levels, "" for Andy's own words
  stars: number;
  score: number;
  results: Record<string, boolean>; // word key -> answered without a mistake
  correct: number;
  total: number;
}

/** Record a finished game. Only words in Andy's list get their memory updated. Returns XP. */
export function recordGame(o: GameOutcome, now = Date.now()): number {
  const srs = { ...state.srs };
  for (const [k, ok] of Object.entries(o.results)) if (state.words[k]) srs[k] = grade(srs[k], ok, now);
  const stars = { ...state.stars };
  const best = { ...state.best };
  if (o.key) {
    stars[o.key] = Math.max(stars[o.key] ?? 0, o.stars);
    best[o.key] = Math.max(best[o.key] ?? 0, o.score);
  }
  const xp = Math.round(o.score / 10) + o.stars * 15;
  const stats = { games: state.stats.games + 1, answers: state.stats.answers + o.total, correct: state.stats.correct + o.correct };
  commit({
    ...state,
    srs,
    stars,
    best,
    xp: state.xp + xp,
    streak: touchStreak(state, now),
    stats,
    days: bumpDay(state, { g: 1, a: o.total, c: o.correct }, now),
  });
  return xp;
}
