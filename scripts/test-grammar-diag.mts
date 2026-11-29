import assert from "node:assert/strict";
import { DEFAULT_STATE, type AppState } from "../src/lib/store.ts";
import { grammarId, weakGrammar } from "../src/lib/grammarDiag.ts";

const now = new Date().toISOString();
const old = new Date(Date.now() - 100 * 86400000).toISOString();
const s: AppState = {
  ...DEFAULT_STATE,
  fixes: {
    "fix:1": { you: "我吃饭在家", better: "我在家吃饭", why: "", src: "talk", added: now, g: "g-zai-place" },
    "fix:2": { you: "他在公司工作在", better: "他在公司工作", why: "", src: "compose", added: now, g: "g-zai-place" },
    "fix:3": { you: "x", better: "y", why: "", src: "write", added: old, g: "g-ba" },
    "fix:4": { you: "x", better: "y", why: "", src: "write", added: now },
  },
  mistakes: {
    "grammar:g-ba:0": { kind: "grammar", count: 3, last: now },
    "listen:hsk1-0001": { kind: "listen", count: 5, last: now },
  },
};
const weak = weakGrammar(s);
assert.deepEqual(weak.map((w) => w.g.id), ["g-zai-place", "g-ba"], "writing mistakes and drill misses both count, recent ones more");
assert.equal(weak[0].fromWriting, 2);
assert.equal(weak[1].fromDrills, 3);
assert.ok(weak[0].examples[0].includes("→"));
assert.equal(grammarId("g-ba"), "g-ba");
assert.equal(grammarId("g-made-up"), undefined, "unknown ids from the AI are dropped");
assert.equal(grammarId(null), undefined);
// a pattern that has become stable fades out
const stable = weakGrammar({ ...s, cards: { "gp:g-zai-place": { due: now, stability: 40, difficulty: 5, elapsed_days: 0, scheduled_days: 40, reps: 6, lapses: 0, learning_steps: 0, state: 2 } as never } });
assert.equal(stable[0].g.id, "g-ba");
console.log("grammar diagnosis tests passed");
