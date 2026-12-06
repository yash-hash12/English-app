// Menus in Japanese or English (Settings → language). Strings live next to where they're
// used: t("日本語", "English").
import { getProgress, useProgress, type Lang } from "./store";

export type T = (ja: string, en: string) => string;

const JA: T = (ja) => ja;
const EN: T = (_ja, en) => en;

/** The same function object for a language, so effects that use it don't re-run. */
export const tr = (lang: Lang): T => (lang === "ja" ? JA : EN);

export function useT(): T {
  return tr(useProgress().settings.lang);
}

/** For code outside React components (game notes etc.). */
export const tNow: T = (ja, en) => tr(getProgress().settings.lang)(ja, en);
