// Turning dictionary entries into Andy's saved words.
import type { Entry } from "./dict";
import { shortJa } from "./session";
import { MAIN_DECK, type MyWord } from "./store";
import type { T } from "./i18n";
import { daysUntil } from "./srs";

export interface AddOptions {
  ja?: string;
  deck?: string;
  source?: string;
  sourceNote?: string;
  found?: string;
  note?: string;
}

export function wordFromEntry(e: Entry, o: AddOptions = {}): Omit<MyWord, "added"> {
  return {
    text: e.w,
    ja: o.ja?.trim() || shortJa(e.j),
    en: e.d,
    ipa: e.i,
    ex: e.x?.slice(0, 3),
    found: o.found?.trim() || undefined,
    source: o.source || undefined,
    sourceNote: o.sourceNote?.trim() || undefined,
    note: o.note?.trim() || undefined,
    deck: o.deck ?? MAIN_DECK,
  };
}

/**
 * A saved word keeps a copy of its dictionary examples. When the dictionary has since dropped
 * one of them (a bad example, like a name taken for the word), the fresh examples; else null.
 */
export function refreshedExamples(w: Omit<MyWord, "added">, e: Entry | null): [string, string][] | null {
  if (w.custom || !w.ex?.length || !e?.x?.length) return null;
  const fresh = new Set(e.x.map(([en]) => en));
  return w.ex.every(([en]) => fresh.has(en)) ? null : e.x.slice(0, 3);
}

/** How long a rest is: "3日", "2週間", "1か月", "半年". */
export function restText(days: number, t: T): string {
  if (days < 7) return t(`${days}日`, `${days} day${days === 1 ? "" : "s"}`);
  if (days < 28) {
    const w = Math.round(days / 7);
    return t(`${w}週間`, `${w} week${w === 1 ? "" : "s"}`);
  }
  if (days >= 180 && days < 210) return t("半年", "6 months");
  const m = Math.round(days / 30);
  return t(`${m}か月`, `${m} month${m === 1 ? "" : "s"}`);
}

/** When a resting word comes back, by the day: "明日", "あと3日", "あと2週間". */
export function backWhen(due: number, now: number, t: T): string {
  const d = daysUntil(due, now);
  if (d <= 0) return t("今日", "today");
  if (d === 1) return t("明日", "tomorrow");
  if (d < 14) return t(`あと${d}日`, `in ${d} days`);
  if (d < 45) return t(`あと${Math.round(d / 7)}週間`, `in ${Math.round(d / 7)} weeks`);
  return t(`あと${Math.round(d / 30)}か月`, `in ${Math.round(d / 30)} months`);
}

/** The same as a sentence: "あと3日でゲームに戻ってきます". */
export function backText(due: number, now: number, t: T): string {
  const when = backWhen(due, now, t);
  const d = daysUntil(due, now);
  return d <= 1 ? t(`${when}、ゲームに戻ってきます`, `Back in your games ${when}`) : t(`${when}でゲームに戻ってきます`, `Back in your games ${when}`);
}

export const deckName = (d: { id: string; name: string }, t: T) => d.name || (d.id === MAIN_DECK ? t("メイン", "Main") : "?");
