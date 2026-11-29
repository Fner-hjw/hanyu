// Structural checks for the look-alikes content. Usage: npx tsx scripts/check-confusables.mts
import { readFileSync } from "node:fs";
import { CONFUSABLES } from "../src/data/confusables.ts";

const problems: string[] = [];
const warn = (m: string) => problems.push(m);
const shard = new Map<number, Record<string, [string, string][]>>();
const norm = (p: string) => p.normalize("NFC").replace(/[\s·]/g, "").toLowerCase();
const ced = (w: string) => {
  const n = w.codePointAt(0)! % 64;
  if (!shard.has(n)) shard.set(n, JSON.parse(readFileSync(`public/dict/${n}.json`, "utf8")));
  return (shard.get(n)![w] ?? []).map(([p]) => norm(p));
};
const ids = new Set<string>();
let drills = 0;
for (const c of CONFUSABLES) {
  if (ids.has(c.id)) warn(`dup id ${c.id}`); ids.add(c.id);
  if (c.items.length < 2) warn(`${c.id}: fewer than 2 items`);
  if (new Set(c.items.map((i) => i.zh)).size !== c.items.length) warn(`${c.id}: duplicate items`);
  for (const i of c.items) {
    const readings = ced(i.zh.replace(/儿$/, "")).concat(ced(i.zh));
    // tone sandhi: 一 and 不 are listed with their base tones
    const sandhi = (x: string) => (i.zh.startsWith("一") ? x.replace(/^y[ìí]/, "yī") : i.zh.startsWith("不") ? x.replace(/^bú/, "bù") : x);
    const ok = i.py.split("/").map((x) => sandhi(norm(x)).replace(/r$/, "")).some((p) => readings.some((r) => r.replace(/r$/, "") === p));
    if (!ok) warn(`${c.id}: ${i.zh} "${i.py}" not among CC-CEDICT readings ${JSON.stringify([...new Set(readings)])}`);
  }
  if (c.drills.length < 2) warn(`${c.id}: only ${c.drills.length} drills`);
  if (c.kind === "words" || c.items.length > 2) {
    // every option should be the answer somewhere, so the set isn't one-sided
    for (const i of c.items) if (!c.drills.some((d) => d.answer === i.zh)) warn(`${c.id}: ${i.zh} is never the answer`);
  }
  c.drills.forEach((d, n) => {
    drills++;
    const where = `${c.id}#${n}`;
    if (!c.items.some((i) => i.zh === d.answer)) warn(`${where}: answer ${d.answer} not in the set`);
    const gaps = (d.prompt.match(/＿/g) ?? []).length;
    if (gaps !== [...d.answer].length) warn(`${where}: ${gaps} gap marks for a ${[...d.answer].length}-character answer`);
    if (!/^[^＿]*＿+[^＿]*$/.test(d.prompt)) warn(`${where}: gap marks must form one run`);
    if (/[一-鿿][,?!:;"]|[,?!:;"][一-鿿]/.test(d.prompt)) warn(`${where}: ASCII punctuation next to Chinese`);
    if (!d.en || !d.why) warn(`${where}: missing English or explanation`);
  });
}
console.log(`look-alikes: ${CONFUSABLES.length} sets, ${drills} drills`);
console.log(problems.length ? `${problems.length} problems:\n- ` + problems.join("\n- ") : "no problems");
process.exitCode = problems.length ? 1 : 0;
