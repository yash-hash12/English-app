import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exportBackup, mergeBackup, parseBackup } from "../lib/backup";
import { buildIndex, lemmaOf, search } from "../lib/dict";
import { chunks, letterTiles, meaningChoices, overlaps, soundsLike, textChoices } from "../lib/questions";
import { seeded } from "../lib/random";
import { LEVEL_SIZE, gameJa, levelsOf, type Item, type Session } from "../lib/session";
import { memoryHealth } from "../lib/memory";
import { INTERVALS, MAX_BOX, grade } from "../lib/srs";
import { addWords, defaultProgress, getProgress, normJa, recordGame, updateWord, wordKey } from "../lib/store";
import { markWord, parseMarked } from "../lib/text";
import { segsOf } from "../games/Spell";
import { buildBoards } from "../games/Match";
import { buildCollocQuestions } from "../games/Colloc";
import { COLLOCS, COLLOC_SETS } from "../content/collocations";
import { collocsFor, myCollocs } from "../lib/colloc";
import { setsOf, specialProgress } from "../lib/special";
import { normalize } from "../lib/store";
import { refreshedExamples } from "../lib/words";

const raw = JSON.parse(readFileSync(new URL("../../public/data/index.json", import.meta.url), "utf8"));
const idx = buildIndex(raw);

describe("memory (spaced repetition)", () => {
  it("climbs a box when right and due, drops to box 1 when wrong", () => {
    const now = 1_000_000;
    const a = grade(undefined, true, now);
    expect(a.box).toBe(1);
    expect(a.due).toBe(now + INTERVALS[1]);
    const crammed = grade(a, true, now + 1000); // not due yet: no climb, and the date stays
    expect(crammed.box).toBe(1);
    expect(crammed.due).toBe(a.due);
    expect(crammed.right).toBe(2);
    const b = grade(a, true, a.due);
    expect(b.box).toBe(2);
    const c = grade(b, false, b.due);
    expect(c.box).toBe(1);
    expect(c.wrong).toBe(1);
  });
  it("a word that comes up in every game still climbs, on schedule", () => {
    // Always right, played every day: early answers mustn't keep pushing its review back.
    const DAY = 86400_000;
    let r = grade(undefined, true, 0);
    const level: Record<number, number> = {};
    for (let day = 1; day <= 120; day++) {
      r = grade(r, true, day * DAY);
      level[day] = r.box;
    }
    expect(level[7]).toBe(4); // reviewed after 4 h, 1 day, 3 days: now every week
    expect(level[30]).toBe(6); // every month
    expect(level[120]).toBe(MAX_BOX); // every 3 months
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

const item = (text: string, ja: string): Item => ({ id: wordKey(text), text, ja, ex: [], phrase: /\s/.test(text) });
const round = (items: Item[], pool: Item[] = items): Session => ({ mode: "my", key: "", title: "", items, pool, difficulty: 0, idx, progress: defaultProgress() });

describe("meanings", () => {
  it("tidies several meanings typed by hand", () => {
    expect(normJa("予約、 指定,予約；席、")).toBe("予約、指定、席");
    expect(normJa("、、")).toBe("");
  });
  it("never lets an edit wipe out the meaning", () => {
    addWords([{ text: "rather", ja: "むしろ", deck: "main" }]);
    updateWord(wordKey("rather"), { ja: "むしろ、かなり、" });
    expect(getProgress().words.rather.ja).toBe("むしろ、かなり");
    updateWord(wordKey("rather"), { ja: " 、 " });
    expect(getProgress().words.rather.ja).toBe("むしろ、かなり");
  });
  it("shows only a short meaning in games, however many he saved", () => {
    const long = gameJa("予約、指定、席の確保、遠慮、保留、予約済み");
    expect(long.split("、").length).toBeLessThanOrEqual(3);
    expect(long.length).toBeLessThanOrEqual(14);
    expect(gameJa("むしろ")).toBe("むしろ");
    expect(gameJa("")).toBe("?");
  });
  it("sees meanings that share a term as the same", () => {
    expect(overlaps("予約、指定", "予約")).toBe(true);
    expect(overlaps("予約，指定", "指定")).toBe(true);
    expect(overlaps("予約", "約束")).toBe(false);
  });
});

describe("choices", () => {
  const words = [
    item("reservation", "予約、指定"),
    item("booking", "予約"),
    item("appointment", "約束、予約"),
    item("promise", "約束"),
    item("apple", "りんご"),
    item("dog", "犬"),
    item("cat", "猫"),
  ];
  it("never offers a wrong meaning that is also right", () => {
    for (let n = 0; n < 30; n++) {
      const { choices, answer } = meaningChoices(round(words), words[0], 4, seeded(n));
      expect(choices).toHaveLength(4);
      expect(choices.filter((c) => overlaps(c, answer))).toEqual([answer]);
    }
  });
  it("never offers a wrong word that means the same", () => {
    for (let n = 0; n < 30; n++) {
      const { choices } = textChoices(round(words), words[1], 4, seeded(n));
      expect(choices).toContain("booking");
      expect(choices).not.toContain("reservation");
      expect(choices).not.toContain("appointment");
    }
  });
  it("never asks to tell apart words that sound the same", () => {
    expect(soundsLike("right", "write")).toBe(true);
    expect(soundsLike("Flour", "flower")).toBe(true);
    expect(soundsLike("light", "right")).toBe(false);
    const sounds = [item("right", "右、正しい"), item("write", "書く"), item("flower", "花"), item("flour", "小麦粉"), ...words];
    for (let n = 0; n < 30; n++) {
      const heard = textChoices(round(sounds), sounds[0], 4, seeded(n), true).choices;
      expect(heard.filter((c) => soundsLike(c, "right"))).toEqual(["right"]);
      const meaning = meaningChoices(round(sounds), sounds[3], 4, seeded(n), true).choices;
      expect(meaning).not.toContain("花");
    }
  });
  it("deals Match boards with no two cards that both fit", () => {
    for (let n = 0; n < 20; n++) {
      const boards = buildBoards(round(words.slice(0, 3), words));
      expect(boards.length).toBeGreaterThan(0);
      for (const b of boards) {
        expect(b.length).toBeGreaterThanOrEqual(2);
        for (const x of b) for (const y of b) if (x !== y) expect(overlaps(x.item.ja, y.item.ja)).toBe(false);
      }
    }
    // Three words that all mean the same still make a playable board, topped up from his other words.
    const boards = buildBoards(round(words.slice(0, 3), words));
    expect(boards.flat().length).toBeGreaterThanOrEqual(4);
  });
});

describe("collocations", () => {
  const names = (word: string) => collocsFor(word, idx).map((c) => c.c);
  it("go with the words they use, in any form, in the order of the sets", () => {
    expect(names("rain")).toEqual(expect.arrayContaining(["heavy rain", "light rain"]));
    expect(names("tooth")).toContain("brush your teeth");
    expect(names("teeth")).toContain("brush your teeth");
    expect(names("make")[0]).toBe("make a mistake");
    expect(names("at")).toEqual(expect.arrayContaining(["good at", "at night", "look at"]));
  });
  it("don't link through little words, unrelated base forms or whole phrases", () => {
    expect(names("a")).toEqual([]);
    expect(names("good")).toContain("good at");
    expect(names("good")).not.toContain("do your best"); // best is not "good" here
    expect(names("give up")).toEqual([]);
    expect(names("")).toEqual([]);
  });
  it("'My words' gathers saved collocations and the ones that go with saved words", () => {
    const p = { ...defaultProgress(), words: { rain: { text: "rain", ja: "雨", deck: "main", added: 1 }, "heavy rain": { text: "heavy rain", ja: "大雨", deck: "main", added: 2 }, "take a test": { text: "take a test", ja: "", deck: "main", added: 3 } } };
    const mine = myCollocs(p, idx).map((c) => c.c);
    expect(mine).toEqual(expect.arrayContaining(["heavy rain", "light rain", "take a test"]));
    expect(new Set(mine).size).toBe(mine.length);
  });
  it("make questions with four different choices, capitalised when the gap starts the sentence", () => {
    const qs = buildCollocQuestions(COLLOCS);
    expect(qs.length).toBe(COLLOCS.length);
    for (const q of qs) {
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.answer);
    }
    expect(qs.find((q) => q.text === "take a look")?.answer).toBe("Take");
    expect(qs.find((q) => q.text === "heavy rain")?.answer).toBe("heavy");
  });
  it("count every set's stars, but not the changing 'My words' set", () => {
    expect(setsOf("colloc")).toEqual(COLLOC_SETS.map((s) => s.id));
    const p = { ...defaultProgress(), stars: { "colloc:co1": 3, "colloc:mine": 3 } };
    expect(specialProgress(p, "colloc")).toEqual([3, COLLOC_SETS.length * 3]);
  });
  it("take the stars earned when the word partners were in Phrases", () => {
    const p = normalize({ stars: { "phrase:co1": 2, "colloc:co1": 1, "phrase:co3": 3, "phrase:pv1": 3 }, best: { "phrase:co2": 500, "colloc:co2": 300 } });
    expect(p.stars).toEqual({ "colloc:co1": 2, "colloc:co3": 3, "phrase:pv1": 3 });
    expect(p.best).toEqual({ "colloc:co2": 500 });
  });
});

describe("saved examples", () => {
  const entry = { w: "itch", j: ["かゆみ"], x: [["She had an {itch} to see her child.", "a"], ["My body {itches} all over.", "b"]] as [string, string][] };
  const word = (ex: [string, string][], custom = false) => ({ text: "itch", ja: "かゆみ", deck: "main", ex, custom });
  it("are replaced when the dictionary dropped one of them", () => {
    expect(refreshedExamples(word([["She had an {itch} to see her child.", "a"], ["I go by {Itch}.", "c"]]), entry)).toEqual(entry.x);
  });
  it("are kept when they're all still in the dictionary, or the word is his own", () => {
    expect(refreshedExamples(word([["My body {itches} all over.", "b"]]), entry)).toBeNull();
    expect(refreshedExamples(word([["I go by {Itch}.", "c"]], true), entry)).toBeNull();
    expect(refreshedExamples(word([["I go by {Itch}.", "c"]]), null)).toBeNull();
  });
});
