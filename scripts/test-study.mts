import assert from "node:assert/strict";
import { Rating, State } from "ts-fsrs";
import {
  addConfusion, areaAccuracy, areaOf, buildQueue, DEFAULT_STATE, dueItems, getState, isLeech, parseCardId, recordResult, replaceState,
  reviewCard, saveFix, skillCardId, skillOfMode, skillUnlocked, updateSettings, type AppState, type StoredCard,
} from "../src/lib/store.ts";
import { fingerprint, mergeStates } from "../src/lib/merge.ts";
import { migrateMistakes } from "../src/lib/store.ts";
import { coverage } from "../src/lib/coverage.ts";
import { shouldRemind } from "../src/lib/reminders.ts";

// ---- card ids
assert.deepEqual(parseCardId("h12"), { type: "word", skill: "rec", wordId: "h12" });
assert.deepEqual(parseCardId("p:h12"), { type: "word", skill: "prod", wordId: "h12" });
assert.deepEqual(parseCardId("e:bank:银行"), { type: "word", skill: "ear", wordId: "bank:银行" });
assert.deepEqual(parseCardId("bank:银行"), { type: "word", skill: "rec", wordId: "bank:银行" });
assert.deepEqual(parseCardId("listen:hsk1_3"), { type: "item", key: "listen:hsk1_3" });
assert.equal(skillCardId("h1", "prod"), "p:h1");
assert.equal(skillOfMode("cloze"), "prod");
assert.equal(skillOfMode("type"), "rec");
assert.equal(skillOfMode("listen"), "ear");
assert.equal(areaOf("speak:s:x"), "speaking");
assert.equal(areaOf("p:h1"), "recall");
assert.equal(areaOf("gp:g-bi"), "grammar");

// ---- recordResult: misses get scheduled, passes on uncarded items don't create cards
replaceState(DEFAULT_STATE);
recordResult("listen:hsk1_1", 30);
let s = getState();
assert.ok(s.cards["listen:hsk1_1"], "a miss creates a practice card");
assert.equal(s.mistakes["listen:hsk1_1"].count, 1);
recordResult("listen:hsk1_2", 95);
assert.ok(!getState().cards["listen:hsk1_2"], "a pass doesn't create a card");
recordResult("listen:hsk1_1", 95);
s = getState();
assert.ok(!s.mistakes["listen:hsk1_1"], "a later pass clears the mistake");
assert.equal(s.cards["listen:hsk1_1"].reps, 2, "and grades the existing card");
recordResult("gp:g-x", 100, { schedule: true });
assert.ok(getState().cards["gp:g-x"], "schedule: true always keeps a card");
recordResult("h5", 100);
assert.ok(!getState().cards["h5"], "word passes in quizzes don't touch the word's schedule");
recordResult("h5", 0);
assert.ok(getState().cards["h5"], "word misses do");
const day = Object.values(getState().log)[0];
assert.equal(day.practice, 6, "each result counts as practice");
assert.equal(day.reviews, 0, "but not as a flashcard review");
assert.deepEqual(day.sk?.listening, [2, 3]);
assert.equal(areaAccuracy(getState(), 30, 1).listening.pct, 67);
assert.ok(getState().revlog["listen:hsk1_1"].length === 2, "review history is recorded");

// ---- due practice cards
const past = new Date(Date.now() - 60000).toISOString();
const card = (p: Partial<StoredCard>): StoredCard =>
  ({ due: past, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 1, lapses: 0, learning_steps: 0, state: State.Review, ...p }) as StoredCard;
const S = (p: Partial<AppState>): AppState => ({ ...DEFAULT_STATE, ...p });
assert.deepEqual(dueItems(S({ cards: { h1: card({}), "char:好": card({}), "p:h1": card({}) } })), ["char:好"], "only practice cards are items");

// ---- skill unlocking
const st = S({ cards: { h1: card({ stability: 5 }), h2: card({ stability: 1 }), h3: card({ state: State.Learning }) } });
assert.ok(skillUnlocked(st, "h1", "prod"));
assert.ok(!skillUnlocked(st, "h2", "prod"), "production waits for a stable recognition card");
assert.ok(skillUnlocked(st, "h2", "ear"));
assert.ok(!skillUnlocked(st, "h3", "ear"), "listening waits for a passed review");
const q = buildQueue(st, [{ id: "h1" }, { id: "h2" }, { id: "h3" }, { id: "h4" }], { newLimit: 10, skill: "prod" });
assert.deepEqual(q.fresh, ["p:h1"]);
assert.deepEqual(q.due, []);
assert.deepEqual(buildQueue(st, [{ id: "h1" }, { id: "h4" }], { newLimit: 10 }).fresh, ["h4"]);

// ---- separate memories per skill
replaceState(DEFAULT_STATE);
reviewCard("h1", Rating.Good);
reviewCard("p:h1", Rating.Again);
s = getState();
assert.ok(s.cards.h1 && s.cards["p:h1"], "two cards for one word");
assert.equal(Object.values(s.log)[0].newCards, 1, "the production card isn't a new word");
assert.ok(!s.mistakes["p:h1"] && !s.mistakes.h1, "production misses don't list the word as a recognition mistake");
assert.ok(isLeech(card({ lapses: 4 })) && !isLeech(card({ lapses: 3 })));

// ---- retention setting changes intervals
replaceState(DEFAULT_STATE);
const base = card({ stability: 10, due: past, last_review: new Date(Date.now() - 10 * 86400000).toISOString(), scheduled_days: 10 });
replaceState(S({ cards: { h1: base } }));
reviewCard("h1", Rating.Good);
const at90 = new Date(getState().cards.h1.due).getTime();
replaceState(S({ cards: { h1: base } }));
updateSettings({ retention: 0.8 });
reviewCard("h1", Rating.Good);
assert.ok(new Date(getState().cards.h1.due).getTime() > at90, "lower retention → longer interval");

// ---- fixes and confusions
replaceState(DEFAULT_STATE);
const id = saveFix({ you: "我很喜欢吃饭在家", better: "我很喜欢在家吃饭", why: "Place goes before the verb.", src: "talk" });
assert.ok(getState().fixes[id] && getState().cards[id], "a correction becomes a card");
assert.equal(saveFix({ you: "我很喜欢吃饭在家", better: "我很喜欢在家吃饭", why: "x", src: "talk" }), id, "saved once");
addConfusion("h2", "h1");
assert.ok(getState().confusions["h1|h2"] && !getState().cards["conf:h1|h2"], "first mix-up is noted");
addConfusion("h1", "h2");
assert.equal(getState().confusions["h1|h2"].count, 2);
assert.ok(getState().cards["conf:h1|h2"], "second mix-up gets a contrast card");

// ---- merge of the new fields
const a = S({ revlog: { h1: [10, 20] }, fixes: { "fix:a": { you: "x", better: "y", why: "", src: "talk", added: "2026-11-01" } }, confusions: { "h1|h2": { count: 1, last: "2026-11-01T00:00:00Z" } }, log: { d: { reviews: 1, newCards: 0, correct: 1, sk: { vocab: [1, 1] } } } });
const b = S({ revlog: { h1: [20, 30], h2: [5] }, confusions: { "h1|h2": { count: 3, last: "2026-10-01T00:00:00Z" } }, log: { d: { reviews: 2, newCards: 0, correct: 1, sk: { vocab: [1, 2], listening: [0, 1] } } } });
const m = mergeStates(a, b);
assert.deepEqual(m.revlog.h1, [10, 20, 30]);
assert.equal(m.confusions["h1|h2"].count, 3);
assert.equal(m.confusions["h1|h2"].last, "2026-11-01T00:00:00Z");
assert.deepEqual(m.log.d.sk, { vocab: [1, 2], listening: [0, 1] });
assert.ok(m.fixes["fix:a"]);
assert.equal(fingerprint(mergeStates(a, b)), fingerprint(mergeStates(b, a)), "commutative");
assert.equal(fingerprint(mergeStates(m, b)), fingerprint(m), "idempotent");

// ---- coverage
const known = new Set(["我", "喜欢", "吃", "苹果"]);
assert.equal(coverage("我喜欢吃苹果。", known), 100);
assert.equal(coverage("我喜欢吃香蕉。", known), 67);
assert.equal(coverage("Hello", known), null);

// ---- reminders
const noon = new Date(2026, 10, 29, 12, 0);
const snap = { hour: 9, due: [noon.getTime() - 1000], studied: "", at: 0 };
assert.ok(shouldRemind(snap, null, noon));
assert.ok(!shouldRemind({ ...snap, hour: 13 }, null, noon), "not before the hour");
assert.ok(!shouldRemind({ ...snap, studied: "2026-11-29" }, null, noon), "not after studying");
assert.ok(!shouldRemind(snap, "2026-11-29", noon), "once a day");
assert.ok(!shouldRemind({ ...snap, due: [] }, null, noon), "only with cards due");
assert.ok(!shouldRemind({ ...snap, hour: -1 }, null, noon), "off");

// ---- old mistakes get cards
const legacy = S({ mistakes: {
  "listen:hsk1-0001": { kind: "listen", count: 2, last: "2026-10-01T00:00:00Z" },
  h9: { kind: "word", count: 1, last: "2026-10-02T00:00:00Z" },
  "weird:thing": { kind: "sentence", count: 1, last: "2026-10-02T00:00:00Z" },
}, cards: { h9: card({ due: "2027-01-01T00:00:00Z" }) } });
const mig = migrateMistakes(legacy);
assert.ok(mig.cards["listen:hsk1-0001"], "legacy practice mistake gets a card");
assert.ok(new Date(mig.cards["listen:hsk1-0001"].due) <= new Date(), "due right away");
assert.equal(mig.cards.h9.due, "2027-01-01T00:00:00Z", "existing cards untouched");
assert.ok(!mig.cards["weird:thing"], "unknown kinds skipped");
assert.equal(migrateMistakes(mig), mig, "idempotent");
replaceState(legacy);
assert.ok(getState().cards["listen:hsk1-0001"], "applied when state is loaded or synced");

console.log("study tests passed");
