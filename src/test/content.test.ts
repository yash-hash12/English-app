// Checks on the hand-written training content: every question has exactly one right answer.
import { describe, expect, it } from "vitest";
import { TRAPS } from "../content/katakana";
import { COLLOC, PARTICLES, PHRASAL, PHRASE_SETS, blankParts, toMarked } from "../content/phrases";
import { SOUND_SETS } from "../content/sounds";
import { TRAP_SETS } from "../lib/special";
import { markWord } from "../lib/text";

describe("phrases", () => {
  it("phrasal verbs blank out their particle, which is never also a wrong choice", () => {
    for (const p of PHRASAL) {
      expect(blankParts(p.x[0])[1]).toBe(p.p);
      expect(PARTICLES).toContain(p.p);
      expect(p.also ?? []).not.toContain(p.p);
      expect(toMarked(p.x[0])).toMatch(/\{[^}]+\}/);
    }
  });
  it("word partners blank out the base verb, and no wrong verb also fits", () => {
    for (const c of COLLOC) {
      expect(blankParts(c.x[0])[1].toLowerCase()).toBe(c.v);
      expect(c.wrong).not.toContain(c.v);
      expect(c.wrong.length).toBeGreaterThanOrEqual(3);
      for (const a of c.also ?? []) expect(c.wrong).not.toContain(a);
    }
  });
  it("sets have unique ids and 10 items or fewer", () => {
    const ids = PHRASE_SETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of PHRASE_SETS) expect(s.items.length).toBeLessThanOrEqual(10);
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
