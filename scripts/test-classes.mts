import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.fetch = (async (p: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + p, "utf8")) })) as unknown as typeof fetch;
const { assignmentProgress, makeCode, notSetUp, summary } = await import("../src/lib/classes.ts");
const { DEFAULT_STATE, todayKey } = await import("../src/lib/store.ts");

// codes: readable alphabet, right length, different each time
const c = makeCode(6);
assert.match(c, /^[A-HJ-NP-Z2-9]{6}$/);
assert.notEqual(makeCode(8), makeCode(8));

// tables missing → show setup instructions instead of an error
assert.ok(notSetUp({ code: "PGRST205", message: "Could not find the table 'public.decks' in the schema cache" }));
assert.ok(notSetUp({ code: "42P01", message: 'relation "public.classes" does not exist' }));
assert.ok(!notSetUp({ code: "23505", message: "duplicate key" }));
assert.ok(!notSetUp(null));

// progress on assignments
const card = { due: "2027-01-01T00:00:00Z", stability: 10, difficulty: 5, elapsed_days: 0, scheduled_days: 10, reps: 3, lapses: 0, learning_steps: 0, state: 2 } as never;
const s = { ...DEFAULT_STATE, cards: { h1: card, h2: card, w001: card }, known: { h3: true as const }, log: { [todayKey()]: { reviews: 12, newCards: 3, correct: 10, practice: 4 } } };
const deckWords = [{ id: "w001", zh: "预算", py: "", en: "" }, { id: "w002", zh: "利润", py: "", en: "" }];
assert.equal(await assignmentProgress(s, { id: "a", class_id: "c", kind: "deck", ref: "X", title: "", due: null, created_at: "" }, deckWords), 50);
const unit = await assignmentProgress(s, { id: "b", class_id: "c", kind: "unit", ref: "unit-1-1", title: "", due: null, created_at: "" });
const firstUnit = JSON.parse(readFileSync("public/data/words-1.json", "utf8")).slice(0, 20).map((w: { i: string }) => w.i);
assert.equal(unit, Math.round((firstUnit.filter((id: string) => ["h1", "h2", "h3"].includes(id)).length / 20) * 100));
// the summary a teacher sees: counts only, no word lists
const sum = summary(s);
assert.equal(sum.reviews7, 16);
assert.equal(sum.known, 3);
assert.equal(sum.lastActive, todayKey());
assert.deepEqual(Object.keys(sum).sort(), ["known", "lastActive", "reviews7", "streak"]);
console.log("classes tests passed");
