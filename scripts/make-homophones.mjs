// Writes src/content/homophones.json: groups of common words that sound the same
// (right / write / rite), from the CMU Pronouncing Dictionary. The listening games use it
// so two choices never sound alike. Needs ./sources (scripts/fetch-sources.sh).
// Run with: node scripts/make-homophones.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { dictionary } = await import(join(root, "sources/npm/cmu-pronouncing-dictionary-3.0.0/package/index.js"));
const index = JSON.parse(readFileSync(join(root, "public/data/index.json"), "utf8"));

// Words the games can show: the dictionary's rows down to zipf 2.5 (fairly rare).
const words = new Set(index.w.filter((r) => r[2] >= 25 && /^[a-z]+$/.test(r[0])).map((r) => r[0]));
const bySound = new Map();
for (const [w, ph] of Object.entries(dictionary)) {
  if (!words.has(w)) continue;
  const key = ph.replace(/\d/g, ""); // stress doesn't change which word you hear
  if (!bySound.has(key)) bySound.set(key, new Set());
  bySound.get(key).add(w);
}
// Alternative pronunciations, e.g. "read(1)", join the same groups.
for (const [w, ph] of Object.entries(dictionary)) {
  const m = /^([a-z]+)\(\d\)$/.exec(w);
  if (!m || !words.has(m[1])) continue;
  const key = ph.replace(/\d/g, "");
  if (bySound.has(key)) bySound.get(key).add(m[1]);
}
const groups = [...bySound.values()].filter((g) => g.size > 1).map((g) => [...g].sort());
groups.sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(join(root, "src/content/homophones.json"), JSON.stringify(groups) + "\n");
console.log(`${groups.length} groups, ${groups.reduce((n, g) => n + g.length, 0)} words`);
