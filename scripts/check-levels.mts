// Checks that beginner dialogues and readings stay within their HSK level's vocabulary.
// Words are matched longest-first against the HSK lists; for each item it reports words from a
// higher level. Allowed: names and places below, numbers, and at most a few words one level up.
// Usage: npx tsx scripts/check-levels.mts [--all]   (--all also reports the older content)
import { readFileSync } from "node:fs";
import { DIALOGUES_BASIC } from "../src/data/dialogues-basic.ts";
import { READINGS_BASIC } from "../src/data/readings-basic.ts";
import { ALL_DIALOGUES } from "../src/data/dialogues-all.ts";
import { READINGS } from "../src/data/readings.ts";
import { SCENARIOS } from "../src/data/scenarios.ts";

const NAMES = ["王明", "李月", "小李", "小王", "张月", "李先生", "王先生", "小月", "王小月", "白白", "小张", "小陈", "小林", "小马", "小周", "小明", "大卫", "王经理",
  "北京", "上海", "中国", "美国", "英国", "日本", "东方", "高", "王", "李", "张", "陈", "林", "马", "周", "姓高"];
const level = new Map<string, number>();
for (let l = 1; l <= 7; l++) for (const w of JSON.parse(readFileSync(`public/data/words-${l}.json`, "utf8")) as { z: string }[]) if (!level.has(w.z)) level.set(w.z, l);
for (const n of NAMES) level.set(n, 0);
const HAN = /[一-鿿]/;
const NUM = /^[零一二三四五六七八九十百千万两半]+$/;

/** single characters that are fine at any level (parts of HSK 1 words used on their own: 没(有), 杯(子), erhua 儿) */
const FREE = new Set(["没", "儿", "杯", "个", "块", "分", "点", "岁", "号", "次"]);

/**
 * Split a run of Chinese into words, choosing the split with the lowest cost: an HSK word costs
 * 1 plus a penalty for each level above the text's level; a character outside every list costs a lot.
 * This reads 十分钟 as 十 + 分钟 and 一个人 as 一 + 个 + 人, not as higher-level 十分 / 个人.
 */
function words(text: string, target: number): [string, number | undefined][] {
  const out: [string, number | undefined][] = [];
  for (const run of text.match(/[一-鿿]+/g) ?? []) {
    const c = [...run];
    const best: { cost: number; prev: number; w: string; lv: number | undefined }[] = [{ cost: 0, prev: -1, w: "", lv: 0 }];
    for (let i = 1; i <= c.length; i++) {
      best[i] = { cost: Infinity, prev: -1, w: "", lv: undefined };
      for (let n = 1; n <= Math.min(6, i); n++) {
        const w = c.slice(i - n, i).join("");
        let lv = level.get(w);
        if (lv === undefined && (NUM.test(w) || (n === 1 && FREE.has(w)))) lv = 0;
        const cost = lv === undefined ? (n === 1 ? 100 : Infinity) : 1 + Math.max(0, lv - target) * 10;
        if (best[i - n].cost + cost < best[i].cost) best[i] = { cost: best[i - n].cost + cost, prev: i - n, w, lv };
      }
    }
    const seg: [string, number | undefined][] = [];
    for (let i = c.length; i > 0; i = best[i].prev) seg.unshift([best[i].w, best[i].lv]);
    out.push(...seg);
  }
  return out;
}

type Item = { id: string; level: number; texts: string[] };
const basicIds = new Set([...DIALOGUES_BASIC.map((d) => d.id), ...READINGS_BASIC.map((r) => r.id), "s-coffee-order", "s-meet-colleague", "s-ask-for-help"]);
const all = process.argv.includes("--all");
const items: Item[] = [
  ...ALL_DIALOGUES.map((d) => ({ id: d.id, level: d.level, texts: [...d.lines.map((l) => l.zh), ...d.questions.flatMap((q) => [q.q, ...q.options])] })),
  ...READINGS.map((r) => ({ id: r.id, level: r.level, texts: [r.text, ...r.questions.flatMap((q) => [q.q, ...q.options])] })),
  ...SCENARIOS.map((sc) => ({ id: sc.id, level: sc.level, texts: [sc.opening, ...sc.phrases.map((p) => p.zh)] })),
].filter((it) => it.level <= 3 && (all || basicIds.has(it.id)));

let failed = 0;
for (const it of items) {
  const above = new Map<string, number>(), unknown = new Set<string>();
  let total = 0;
  for (const t of it.texts) for (const [w, lv] of words(t, it.level)) {
    total += [...w].length;
    if (lv === undefined) unknown.add(w);
    else if (lv > it.level) above.set(w, lv);
  }
  const tooHigh = [...above].filter(([, lv]) => lv > it.level + 1);
  const oneUp = [...above].filter(([, lv]) => lv === it.level + 1);
  // a few words one level up are fine (2 for HSK 1–2, 4 for HSK 3); nothing two levels up
  const bad = basicIds.has(it.id) && (tooHigh.length > 0 || oneUp.length > (it.level <= 2 ? 2 : 4) || unknown.size > 0);
  if (bad) failed++;
  if (bad || all) {
    console.log(`${bad ? "✗" : "·"} ${it.id} (HSK ${it.level}, ${total} chars)`);
    if (oneUp.length) console.log(`    one level up: ${oneUp.map(([w, l]) => `${w}(${l})`).join(" ")}`);
    if (tooHigh.length) console.log(`    too high:     ${tooHigh.map(([w, l]) => `${w}(${l})`).join(" ")}`);
    if (unknown.size) console.log(`    not in HSK:   ${[...unknown].join(" ")}`);
  }
}
// structure of the beginner content
const problems: string[] = [];
const asciiPunct = (t: string) => /[一-鿿][,?!:;]|[,?!:;][一-鿿]/.test(t);
const mcq = (where: string, q: { q: string; options: string[]; answer: number }) => {
  if (q.options.length !== 4) problems.push(`${where}: ${q.options.length} options`);
  if (new Set(q.options).size !== q.options.length) problems.push(`${where}: duplicate options`);
  if (q.answer < 0 || q.answer >= q.options.length) problems.push(`${where}: answer out of range`);
  if ([q.q, ...q.options].some(asciiPunct)) problems.push(`${where}: ASCII punctuation`);
};
const ids = new Set<string>();
for (const d of DIALOGUES_BASIC) {
  if (ids.has(d.id)) problems.push(`duplicate id ${d.id}`); ids.add(d.id);
  if (d.lines.length < 8) problems.push(`${d.id}: only ${d.lines.length} lines`);
  if (d.questions.length !== 3) problems.push(`${d.id}: ${d.questions.length} questions`);
  d.lines.forEach((l, i) => { if (!l.en) problems.push(`${d.id} L${i}: no English`); if (asciiPunct(l.zh)) problems.push(`${d.id} L${i}: ASCII punctuation`); });
  d.questions.forEach((q, i) => mcq(`${d.id} Q${i}`, q));
}
for (const r of READINGS_BASIC) {
  if (ids.has(r.id)) problems.push(`duplicate id ${r.id}`); ids.add(r.id);
  if (r.glossary.length < 4 || r.glossary.length > 8) problems.push(`${r.id}: ${r.glossary.length} glossary words`);
  for (const g of r.glossary) if (!r.text.includes(g.zh.split("……")[0])) problems.push(`${r.id}: glossary word ${g.zh} not in the text`);
  if (asciiPunct(r.text)) problems.push(`${r.id}: ASCII punctuation`);
  r.questions.forEach((q, i) => mcq(`${r.id} Q${i}`, q));
}
const clash = [...ids].filter((id) => [...ALL_DIALOGUES, ...READINGS].filter((x) => x.id === id).length > 1);
if (clash.length) problems.push(`ids used twice across all content: ${clash.join(", ")}`);
const pos = [0, 0, 0, 0];
for (const x of [...DIALOGUES_BASIC, ...READINGS_BASIC]) for (const q of x.questions) pos[q.answer]++;
console.log(`answer positions ${pos.join("/")}`);
if (Math.max(...pos) > pos.reduce((a, b) => a + b, 0) * 0.4) problems.push(`answers clustered ${pos.join("/")}`);
if (problems.length) { console.log(problems.join("\n")); failed += problems.length; }
console.log(`${items.length} items checked, ${failed} problems`);
process.exitCode = failed ? 1 : 0;
