import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, candidatesFor, cleanTyped, homophoneCount, keyOf } from "../src/lib/ime.ts";

assert.equal(keyOf("yínháng"), "yinhang");
assert.equal(keyOf("lǜshī"), "lvshi");
assert.equal(keyOf("nǚ'ér"), "nver");
assert.equal(keyOf("Xī'ān"), "xian");
assert.equal(cleanTyped("yin2 hang2"), "yinhang");
assert.equal(cleanTyped("nu:er"), "nver");

const raw = (l: number) => JSON.parse(readFileSync(`public/data/words-${l}.json`, "utf8")) as { i: string; z: string; p: string; e: string; l: number }[];
const words = [1, 2, 3, 4].flatMap((l) => raw(l).map((r) => ({ id: r.i, zh: r.z, py: r.p, en: r.e, pos: [], level: r.l, ex: [] })));
const chars = JSON.parse(readFileSync("public/data/chars.json", "utf8"));
const idx = buildIndex(words, chars);

const shi = candidatesFor(idx, "shi");
assert.ok(shi.length === 9 && shi.some((c) => c.zh === "是"), "a common syllable lists the usual characters");
assert.equal(candidatesFor(idx, "shi", 50).length > 9, true);
const yh = candidatesFor(idx, "yinhang").map((c) => c.zh);
assert.ok(yh.includes("银行"), "two-syllable words resolve");
const ta = candidatesFor(idx, "ta").map((c) => c.zh);
assert.ok(["他", "她", "它"].every((x) => ta.includes(x)), "他/她/它 are all candidates");
assert.ok(homophoneCount(idx, { zh: "他", py: "tā" }) >= 2);
assert.deepEqual(candidatesFor(idx, "zzz"), []);
const lv = candidatesFor(idx, "lv").map((c) => c.zh);
assert.ok(lv.includes("绿"), "ü typed as v");
const first = candidatesFor(idx, "shijian")[0];
assert.ok(first && first.level <= 2, "common words come first");
console.log("ime tests passed");
