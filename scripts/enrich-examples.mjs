// Improves word examples from the recorded sentence corpus. Safe to re-run; also runs at the end of build-data.mjs.
//  1. Fills in English for corpus sentences that shipped with "placeholder" (src/data/sentence-en-fixes.json),
//     in public/data/sentences-*.json and in every word example that quotes them.
//  2. Gives HSK 7–9 words up to two more examples taken from the corpus (these have real recordings).
// Usage: node scripts/enrich-examples.mjs
import { readFileSync, writeFileSync } from "node:fs";

const fixes = JSON.parse(readFileSync("src/data/sentence-en-fixes.json", "utf8"));
const bad = (e) => !e || e === "placeholder";
let fixedSentences = 0, fixedExamples = 0, added = 0, wordsEnriched = 0;

const corpus = [];
for (let l = 1; l <= 6; l++) {
  const file = `public/data/sentences-${l}.json`;
  const list = JSON.parse(readFileSync(file, "utf8"));
  let changed = false;
  for (const s of list) {
    if (bad(s.e) && fixes[s.id]) { s.e = fixes[s.id]; fixedSentences++; changed = true; }
    corpus.push(s);
  }
  if (changed) writeFileSync(file, JSON.stringify(list));
}
const byId = new Map(corpus.map((s) => [s.id, s]));

const MAX_EXTRA = 2;
for (let l = 1; l <= 7; l++) {
  const file = `public/data/words-${l}.json`;
  const words = JSON.parse(readFileSync(file, "utf8"));
  let changed = false;
  for (const w of words) {
    for (const x of w.x) {
      if (bad(x[3]) && x[0] && byId.get(x[0]) && !bad(byId.get(x[0]).e)) { x[3] = byId.get(x[0]).e; fixedExamples++; changed = true; }
    }
    if (l !== 7) continue;
    const have = new Set(w.x.map((x) => x[1]));
    // short, translated sentences that really contain the word, shortest first
    const extra = corpus
      .filter((s) => s.z.includes(w.z) && !have.has(s.z) && !bad(s.e) && [...s.z].length <= 30)
      .sort((a, b) => a.z.length - b.z.length)
      .slice(0, Math.max(0, MAX_EXTRA + 1 - w.x.length));
    if (extra.length) {
      w.x.push(...extra.map((s) => [s.id, s.z, s.p, s.e]));
      added += extra.length; wordsEnriched++; changed = true;
    }
  }
  if (changed) writeFileSync(file, JSON.stringify(words));
}
const left = corpus.filter((s) => bad(s.e)).length;
console.log(`fixed ${fixedSentences} sentence translations and ${fixedExamples} word examples; added ${added} recorded examples to ${wordsEnriched} HSK 7–9 words; ${left} corpus sentences still untranslated`);
