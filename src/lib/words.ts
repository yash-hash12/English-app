// Turning dictionary entries into Andy's saved words.
import type { Entry } from "./dict";
import { shortJa } from "./session";
import { MAIN_DECK, type MyWord } from "./store";
import type { T } from "./i18n";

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

/** "in 3 days", "in 4 hours" — when a word will start to fade. */
export function untilText(ms: number, t: T): string {
  const h = ms / 3600_000;
  if (h < 1) return t("もうすぐ", "soon");
  if (h < 24) return t(`あと${Math.round(h)}時間`, `in ${Math.round(h)} h`);
  const d = Math.round(h / 24);
  if (d < 45) return t(`あと${d}日`, `in ${d} day${d === 1 ? "" : "s"}`);
  const m = Math.round(d / 30);
  return t(`あと${m}か月`, `in ${m} months`);
}

export const deckName = (d: { id: string; name: string }, t: T) => d.name || (d.id === MAIN_DECK ? t("メイン", "Main") : "?");
