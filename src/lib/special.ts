// The special training sets (sounds, katakana traps, phrases, collocations) and their stars.
import { TRAPS, TRAP_LEVEL_SIZE, type Trap } from "../content/katakana";
import { COLLOC_SETS } from "../content/collocations";
import { PHRASE_SETS } from "../content/phrases";
import { SOUND_SETS } from "../content/sounds";
import { seeded, shuffle } from "./random";
import type { SpecialGame } from "./session";
import type { Progress } from "./store";

export interface TrapSet {
  id: string;
  n: number;
  items: Trap[];
}

// Mixed once with a fixed seed, so each set always has the same words and a mix of traps and real English.
export const TRAP_SETS: TrapSet[] = (() => {
  const mixed = shuffle(TRAPS, seeded(7));
  const out: TrapSet[] = [];
  for (let i = 0; i < mixed.length; i += TRAP_LEVEL_SIZE) out.push({ id: `t${out.length + 1}`, n: out.length + 1, items: mixed.slice(i, i + TRAP_LEVEL_SIZE) });
  return out;
})();

export const trapSet = (id: string) => TRAP_SETS.find((s) => s.id === id);

export const specialKey = (game: SpecialGame, set: string) => `${game}:${set}`;

export function specialStars(p: Progress, game: SpecialGame, set: string): number {
  return p.stars[specialKey(game, set)] ?? 0;
}

/** The fixed sets of a training, in order ("My words" isn't one: it changes with his words). */
export function setsOf(game: SpecialGame): string[] {
  if (game === "sounds") return SOUND_SETS.map((s) => s.id);
  if (game === "trap") return TRAP_SETS.map((s) => s.id);
  if (game === "colloc") return COLLOC_SETS.map((s) => s.id);
  return PHRASE_SETS.map((s) => s.id);
}

/** Stars earned / stars possible for one kind of training. */
export function specialProgress(p: Progress, game: SpecialGame): [number, number] {
  const sets = setsOf(game);
  let got = 0;
  for (const s of sets) got += Math.max(specialStars(p, game, s), game === "sounds" ? specialStars(p, game, `${s}:say`) : 0);
  return [got, sets.length * 3];
}
