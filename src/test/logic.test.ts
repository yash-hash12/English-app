import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exportBackup, mergeBackup, parseBackup } from "../lib/backup";
import { buildIndex, lemmaOf, search } from "../lib/dict";
import { chunks, letterTiles } from "../lib/questions";
import { seeded } from "../lib/random";
import { LEVEL_SIZE, levelsOf } from "../lib/session";
import { memoryHealth } from "../lib/memory";
import { INTERVALS, MAX_BOX, grade } from "../lib/srs";
import { addWords, defaultProgress, getProgress, recordGame, wordKey } from "../lib/store";
import { markWord, parseMarked } from "../lib/text";
import { segsOf } from "../games/Spell";

const raw = JSON.parse(readFileSync(new URL("../../public/data/index.json", import.meta.url), "utf8"));
const idx = buildIndex(raw);

describe("memory (spaced repetition)", () => {
  it("climbs a box when right and due, drops to box 1 when wrong", () => {
    const now = 1_000_000;
    const a = grade(undefined, true, now);
    expect(a.box).toBe(1);
    expect(a.due).toBe(now + INTERVALS[1]);
    const crammed = grade(a, true, now + 1000); // not due yet: no climb
    expect(crammed.box).toBe(1);
    const b = grade(a, true, a.due);
    expect(b.box).toBe(2);
    const c = grade(b, false, b.due);
    expect(c.box).toBe(1);
    expect(c.wrong).toBe(1);
  });
  it("scores memory 0% for words never practised and 100% for fully learned ones", () => {
    const now = 1_000_000;
    const words = { cat: { text: "cat", ja: "猫", deck: "main", added: 1 }, dog: { text: "dog", ja: "犬", deck: "main", added: 2 } };
    const fresh = { ...defaultProgress(), words };
    expect(memoryHealth(fresh, now)).toBe(0);
    const learned = { box: MAX_BOX, due: now + 1000, right: 9, wrong: 0 };
    expect(memoryHealth({ ...fresh, srs: { cat: learned, dog: learned } }, now)).toBe(1);
    expect(memoryHealth({ ...fresh, srs: { cat: learned } }, now)).toBe(0.5);
  });
});

describe("store", () => {
  it("adds words once and only grades Andy's own words", () => {
    const n = addWords([
      { text: "Reservation", ja: "予約", deck: "main" },
      { text: "reservation", ja: "予約", deck: "main" },
    ]);
    expect(n).toBe(1);
    const k = wordKey("Reservation");
    expect(getProgress().words[k].text).toBe("Reservation");
    const xp = recordGame({ key: "s1-1:slice", stars: 3, score: 1000, results: { [k]: true, other: false }, correct: 1, total: 2 });
    expect(xp).toBeGreaterThan(0);
    const p = getProgress();
    expect(p.srs[k].box).toBe(1);
    expect(p.srs.other).toBeUndefined();
    expect(p.stars["s1-1:slice"]).toBe(3);
  });
});

describe("backup", () => {
  it("round-trips and merges without losing words", () => {
    const a = { ...defaultProgress(), words: { cat: { text: "cat", ja: "猫", deck: "main", added: 1 } } };
    const b = { ...defaultProgress(), words: { dog: { text: "dog", ja: "犬", deck: "main", added: 2 } } };
    const back = parseBackup(exportBackup(a));
    expect(back.words.cat.ja).toBe("猫");
    const m = mergeBackup(a, b);
    expect(Object.keys(m.words).sort()).toEqual(["cat", "dog"]);
    expect(() => parseBackup("{}")).toThrow();
    expect(() => parseBackup("not json")).toThrow();
  });
});

describe("dictionary", () => {
  it("finds base forms of inflected words", () => {
    expect(lemmaOf(idx, "went")).toBe("go");
    expect(lemmaOf(idx, "reservations")).toBe("reservation");
    expect(lemmaOf(idx, "ran")).toBe("run");
    expect(lemmaOf(idx, "happier")).toBe("happy");
  });
  it("searches English and Japanese", () => {
    expect(search(idx, "reserv").some((r) => r.key === "reservation")).toBe(true);
    expect(search(idx, "予約").some((r) => r.key === "reservation")).toBe(true);
    expect(search(idx, "give up").some((r) => r.key === "give up")).toBe(true);
  });
});

describe("text", () => {
  it("marks a word, an inflected form and a split phrase", () => {
    expect(markWord("I made a reservation.", "make", idx)).toBe("I {made} a reservation.");
    expect(markWord("Don't give up!", "give up", idx)).toBe("Don't {give up}!");
    expect(markWord("I'll pick you up at six.", "pick up", idx)).toBe("I'll {pick you up} at six.");
    expect(markWord("Please recycle plastic bottles.", "plastic bottle", idx)).toBe("Please recycle {plastic bottles}.");
    expect(markWord("I take one-on-one lessons.", "one-on-one", idx)).toBe("I take {one-on-one} lessons.");
    expect(markWord("One more, one on that one.", "one-on-one", idx)).toBeNull();
    expect(markWord("Don’t worry about it! Next time.", "Don't worry about it!", idx)).toBe("{Don’t worry about it}! Next time.");
    expect(markWord("Nothing here.", "cat", idx)).toBeNull();
    expect(parseMarked("I {ate} it.")).toEqual({ before: "I ", target: "ate", after: " it." });
  });
});

describe("game building blocks", () => {
  it("splits words for the spelling game", () => {
    expect(chunks("vegetable").join("")).toBe("vegetable");
    expect(chunks("vegetable").every((c) => c.length >= 2 && c.length <= 3)).toBe(true);
    expect(segsOf("happy").unit).toBe("letter");
    expect(segsOf("T-shirt").segs.filter((s) => !s.slot).map((s) => s.label)).toEqual(["-"]);
    expect(segsOf("reservation").unit).toBe("chunk");
    expect(segsOf("give up").segs.filter((s) => s.slot).map((s) => s.label)).toEqual(["give", "up"]);
    const tiles = letterTiles("happy", 3, seeded(1));
    for (const ch of "happy") expect(tiles.filter((t) => t === ch).length).toBeGreaterThanOrEqual([..."happy"].filter((c) => c === ch).length);
  });
  it("cuts lists into levels without tiny leftovers", () => {
    const words = Array.from({ length: 45 }, (_, i) => `w${i}`);
    const lv = levelsOf("s1", words);
    expect(lv.map((l) => l.words.length)).toEqual([LEVEL_SIZE, 25]);
    expect(lv.flatMap((l) => l.words)).toEqual(words);
  });
});
