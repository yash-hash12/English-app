// Checks on the hand-written training content: every question has exactly one right answer.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLLOCS, COLLOC_SETS, GROUPS, kindOf } from "../content/collocations";
import { TRAPS } from "../content/katakana";
import { EXPR, PARTICLES, PHRASAL, PHRASE_SETS, blankParts, phraseText, toMarked } from "../content/phrases";
import { SOUND_SETS } from "../content/sounds";
import { FUNCTION, buildIndex, formsOf, lemmaOf } from "../lib/dict";
import { TRAP_SETS } from "../lib/special";
import { TOKEN, markWord, parseMarked } from "../lib/text";

const idx = buildIndex(JSON.parse(readFileSync(new URL("../../public/data/index.json", import.meta.url), "utf8")));

describe("phrases", () => {
  it("phrasal verbs blank out their particle, which is never also a wrong choice", () => {
    for (const p of PHRASAL) {
      expect(blankParts(p.x[0])[1]).toBe(p.p);
      expect(PARTICLES).toContain(p.p);
      expect(p.also ?? []).not.toContain(p.p);
      expect(toMarked(p.x[0])).toMatch(/\{[^}]+\}/);
    }
  });
  it("sets have unique ids and 10 items or fewer", () => {
    const ids = PHRASE_SETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of PHRASE_SETS) expect(s.items.length).toBeLessThanOrEqual(10);
  });
});

describe("collocations", () => {
  it("blank out their gap word, and no wrong choice is the answer or also fits", () => {
    for (const c of COLLOCS) {
      expect(blankParts(c.x[0])[1].toLowerCase(), c.c).toBe(c.gap);
      expect(c.c.toLowerCase().split(" "), c.c).toContain(c.gap);
      expect(c.wrong.length, c.c).toBeGreaterThanOrEqual(3);
      expect(new Set(c.wrong).size, c.c).toBe(c.wrong.length);
      expect(c.wrong, c.c).not.toContain(c.gap);
      expect(c.also ?? [], c.c).not.toContain(c.gap);
      for (const a of c.also ?? []) expect(c.wrong, c.c).not.toContain(a);
      expect(c.ja && c.x[1], c.c).toBeTruthy();
    }
  });
  it("use the whole collocation in their sentence", () => {
    const little = new Set(["a", "an", "the", "my", "your", "some"]);
    const bad: string[] = [];
    for (const c of COLLOCS) {
      const span = parseMarked(toMarked(c.x[0]))?.target ?? "";
      const toks = [...span.matchAll(TOKEN)].map((m) => m[0].toLowerCase());
      for (const w of c.c.toLowerCase().split(" ").filter((w) => !little.has(w))) {
        const forms = new Set(formsOf(w, idx));
        if (!toks.some((t) => forms.has(t) || lemmaOf(idx, t) === w)) bad.push(`${c.c}: ${w} / ${c.x[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("prepositions sets ask for a preposition, and every kind has a question label", () => {
    for (const s of COLLOC_SETS) for (const c of s.items) if (kindOf(c) === "prep") expect(FUNCTION.has(c.gap), c.c).toBe(true);
    expect(COLLOCS.map(kindOf).every((k) => ["verb", "adj", "prep", "word"].includes(k))).toBe(true);
  });
  it("sets have unique ids, a known group and 10 items or fewer; collocations are unique", () => {
    const ids = COLLOC_SETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("mine");
    for (const s of COLLOC_SETS) {
      expect(s.items.length).toBeLessThanOrEqual(10);
      expect(GROUPS.map((g) => g.id)).toContain(s.group);
    }
    const keys = COLLOCS.map((c) => c.c.toLowerCase());
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    // The word partners that moved from Phrases keep their set ids, so their stars still fit.
    for (const id of ["co1", "co2", "co3", "co4"]) expect(ids).toContain(id);
  });
  it("aren't also a phrasal verb or an expression", () => {
    const others = new Set([...PHRASAL.map(phraseText), ...EXPR.map((e) => e.w.toLowerCase())]);
    expect(COLLOCS.map((c) => c.c.toLowerCase()).filter((k) => others.has(k))).toEqual([]);
  });
});

describe("katakana traps", () => {
  it("have examples that use what English speakers say", () => {
    for (const t of TRAPS) expect(t.say.length).toBeGreaterThan(0);
    const missing = TRAPS.filter((t) => !markWord(t.ex[0], t.say[0])).map((t) => `${t.id}: "${t.say[0]}" / ${t.ex[0]}`);
    expect(missing).toEqual([]);
  });
  it("have unique ids and every trap in exactly one set", () => {
    const ids = TRAPS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(TRAP_SETS.flatMap((s) => s.items).length).toBe(TRAPS.length);
  });
});

describe("sound pairs", () => {
  it("differ, and don't repeat within a set", () => {
    for (const s of SOUND_SETS) {
      const seen = new Set<string>();
      for (const p of s.pairs) {
        expect(p.a).not.toBe(p.b);
        const k = [p.a, p.b].sort().join("|");
        expect(seen.has(k), `${s.id}: ${k}`).toBe(false);
        seen.add(k);
      }
      expect(s.pairs.length).toBeGreaterThanOrEqual(8);
    }
  });
});
