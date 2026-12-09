// Which collocations go with a word ("rain" → heavy rain, light rain), and the ones that go
// with Andy's own words for the "My words" set.
import { COLLOCS, type Colloc } from "../content/collocations";
import { lemmaOf, type Index } from "./dict";
import type { Progress } from "./store";

/** "My words" needs at least this many to make a round. */
export const MIN_MINE = 4;
/** Questions in one "My words" round. */
export const MINE_ROUND = 10;

// Little words that never link: "make a mistake" goes with make and mistake, not with "a".
const SKIP = new Set("a an the my your his her its our their me you him us them it this that these those some any".split(" "));

/** A word and its base form, when the base form plainly comes from it ("teeth" → tooth, but not "best" → good). */
function linkForms(token: string, idx: Index): string[] {
  const w = token.toLowerCase();
  const base = lemmaOf(idx, w);
  return base && base !== w && base[0] === w[0] ? [w, base] : [w];
}

const order = new Map(COLLOCS.map((c, i) => [c, i]));
const byOrder = (a: Colloc, b: Colloc) => order.get(a)! - order.get(b)!;
const byText = new Map(COLLOCS.map((c) => [c.c.toLowerCase(), c]));

let built: { idx: Index; map: Map<string, Colloc[]> } | null = null;
function linkMap(idx: Index): Map<string, Colloc[]> {
  if (built?.idx === idx) return built.map;
  const map = new Map<string, Colloc[]>();
  for (const c of COLLOCS) {
    const forms = new Set(
      c.c
        .toLowerCase()
        .split(" ")
        .filter((t) => !SKIP.has(t))
        .flatMap((t) => linkForms(t, idx)),
    );
    for (const f of forms) map.set(f, [...(map.get(f) ?? []), c]);
  }
  built = { idx, map };
  return map;
}

/** Collocations that use this word, in the order of the sets. A phrase gets none. */
export function collocsFor(word: string, idx: Index): Colloc[] {
  const w = word.trim().toLowerCase();
  if (!w || /\s/.test(w)) return [];
  const map = linkMap(idx);
  return [...new Set(linkForms(w, idx).flatMap((f) => map.get(f) ?? []))].sort(byOrder);
}

/** Collocations Andy saved, and the ones that go with words he saved. */
export function myCollocs(p: Progress, idx: Index): Colloc[] {
  const out = new Set<Colloc>();
  for (const k of Object.keys(p.words)) {
    const own = byText.get(k);
    if (own) out.add(own);
    for (const c of collocsFor(k, idx)) out.add(c);
  }
  return [...out].sort(byOrder);
}
