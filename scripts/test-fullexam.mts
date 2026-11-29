import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// the data loaders fetch(); serve them from disk
globalThis.fetch = (async (p: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + p, "utf8")) })) as unknown as typeof fetch;
const { buildFullExam, FORMATS, sectionScore } = await import("../src/lib/fullExam.ts");
for (const l of [1, 2, 3, 4, 5, 6]) {
  const e = await buildFullExam(l, 1000 + l);
  const f = FORMATS[l];
  assert.equal(e.listening.length, f.listening.n, `HSK ${l} listening`);
  assert.equal(e.reading.length, f.reading.n, `HSK ${l} reading`);
  assert.equal(e.writing.length, f.writing ? f.writing.order + f.writing.compose : 0, `HSK ${l} writing`);
  const ids = [...e.listening, ...e.reading, ...e.writing].map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, `HSK ${l} has no repeated questions`);
  for (const q of [...e.listening, ...e.reading]) assert.ok(q.answer >= 0 && q.answer < q.options.length, `HSK ${l} ${q.id} answer in range`);
  for (const w of e.writing) if (w.kind === "order") assert.equal(w.pieces.join("").length, w.answer.length, `HSK ${l} order pieces make the sentence`);
}
assert.equal(sectionScore(30, 40), 75);
assert.equal(FORMATS[3].pass, 180);
console.log("full exam tests passed");
