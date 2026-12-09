import { createContext, useContext } from "react";
import type { Index } from "./lib/dict";
import type { DeckGame, GameId, Session, SpecialGame } from "./lib/session";
import type { MyWord } from "./lib/store";

export type Tab = "today" | "words" | "lists" | "stats";

export type Route =
  | { name: "tab"; tab: Tab }
  | { name: "add"; text?: string; deck?: string }
  | { name: "settings" }
  | { name: "game"; game: DeckGame; makeSession: () => Session }
  | { name: "special"; game: SpecialGame; set: string };

export interface AppCtx {
  idx: Index;
  go: (r: Route) => void;
  back: () => void; // close the overlay screen, staying on the current tab
  toast: (text: string) => void;
  openWord: (key: string) => void;
  openUseIt: (key: string) => void;
}

export const Ctx = createContext<AppCtx | null>(null);
export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}

/** A word in the results list that Andy can add to his words with one tap. */
export interface ResultInfo {
  text: string;
  ja: string;
  say?: string; // what the 🔊 button reads (default: text, if it's English)
  add?: Omit<MyWord, "added" | "deck">;
}

/** What every game reports when it ends. */
export interface GameResult {
  score: number;
  correct: number;
  total: number;
  failed: boolean;
  results: Record<string, boolean>; // word key -> answered without a mistake
  info?: Record<string, ResultInfo>; // for words that may not be in Andy's list
  maxCombo?: number;
  stars?: number; // set by games that grade their own way (e.g. two-choice listening)
}

export interface GameProps {
  session: Session;
  onDone: (r: GameResult) => void;
  onQuit: () => void;
}

export interface SpecialProps {
  set: string;
  onDone: (r: GameResult) => void;
  onQuit: () => void;
}

export interface GameMeta {
  name: [string, string];
  glyph: string;
  tagline: [string, string];
  from: string;
  to: string;
}

export const GAMES: Record<GameId, GameMeta> = {
  slice: { name: ["スライス", "Slice"], glyph: "斬", tagline: ["飛んでくる正しい単語を斬る", "Swipe the right word as it flies"], from: "#ff8a5c", to: "#ff4f7e" },
  stack: { name: ["スタック", "Stack"], glyph: "積", tagline: ["落ちるブロックを正しい列へ", "Drop each block in the right column"], from: "#8b7bff", to: "#4fa8ff" },
  spell: { name: ["スペル", "Spell"], glyph: "綴", tagline: ["文字を並べて単語を作る", "Build the word letter by letter"], from: "#2fd39b", to: "#1fa6b8" },
  match: { name: ["マッチ", "Match"], glyph: "合", tagline: ["英語と日本語のペア探し", "Pair English with Japanese"], from: "#ff8fc7", to: "#9b7bff" },
  listen: { name: ["リスニング", "Listen"], glyph: "聴", tagline: ["聞いて、正しいものを選ぶ", "Hear it, then pick it"], from: "#ffc857", to: "#ff8a5c" },
  gap: { name: ["穴うめ", "Fill the gap"], glyph: "穴", tagline: ["文に入る単語はどれ？", "Which word fits the sentence?"], from: "#6cc4ff", to: "#2fd39b" },
  sounds: { name: ["発音トレーニング", "Sounds"], glyph: "音", tagline: ["L と R など、似た音を聞き分ける", "Hear L vs R and other tricky sounds"], from: "#c6f05a", to: "#2fb98c" },
  trap: { name: ["カタカナの罠", "Katakana traps"], glyph: "罠", tagline: ["英語では通じないカタカナ語", "Katakana words that aren't English"], from: "#ff6b81", to: "#ffb057" },
  phrase: { name: ["フレーズ", "Phrases"], glyph: "句", tagline: ["give up、pick up…", "give up, pick up…"], from: "#a993ff", to: "#ff8fc7" },
  colloc: { name: ["コロケーション", "Collocations"], glyph: "組", tagline: ["make a mistake、heavy rain…", "make a mistake, heavy rain…"], from: "#3ee0d0", to: "#5b7cff" },
};

export const DECK_GAMES: DeckGame[] = ["slice", "stack", "spell", "match", "listen", "gap"];
