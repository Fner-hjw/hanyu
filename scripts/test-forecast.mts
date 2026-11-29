import assert from "node:assert/strict";
import { State } from "ts-fsrs";
import { forecast, newWordPace } from "../src/lib/forecast.ts";
import { DEFAULT_STATE, todayKey, type AppState, type StoredCard } from "../src/lib/store.ts";

const now = Date.now();
const card = (dueInDays: number, stability: number): StoredCard =>
  ({ due: new Date(now + dueInDays * 86400000).toISOString(), stability, difficulty: 5, elapsed_days: 0, scheduled_days: 5, reps: 3, lapses: 0, learning_steps: 0, state: State.Review, last_review: new Date(now - 5 * 86400000).toISOString() }) as StoredCard;
const cards: AppState["cards"] = {};
for (let i = 0; i < 100; i++) cards["h" + i] = card(i % 10, 10);
const s: AppState = { ...DEFAULT_STATE, cards };

const none = forecast(s, 30, 0);
assert.equal(none.length, 30);
assert.equal(none.slice(0, 10).reduce((a, d) => a + d.reviews, 0), 100, "every due card shows up once in its first 10 days");
assert.ok(none.every((d) => d.fromNew === 0));
const later = none.slice(10).reduce((a, d) => a + d.reviews, 0);
assert.ok(later > 0 && later < 100, "reviewed cards come back later, at longer intervals");

const withNew = forecast(s, 30, 10);
const fromNew = withNew.reduce((a, d) => a + d.fromNew, 0);
assert.ok(fromNew > 300, `new words add follow-up reviews (${fromNew})`);
assert.ok(withNew[1].fromNew > 0, "a new word is reviewed again soon after");
// existing-card reviews don't depend on the new-word pace
assert.deepEqual(withNew.map((d) => d.reviews), none.map((d) => d.reviews));

// pace: average of the last study days, or the setting with too little history
assert.equal(newWordPace({}, 12), 12);
const log: AppState["log"] = {};
const d = new Date();
for (let i = 0; i < 5; i++) { log[todayKey(d)] = { reviews: 10, newCards: 8, correct: 8 }; d.setDate(d.getDate() - 1); }
assert.equal(newWordPace(log, 20), 8);
console.log("forecast tests passed");
