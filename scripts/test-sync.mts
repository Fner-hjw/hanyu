import assert from "node:assert/strict";
import { State } from "ts-fsrs";
import { changedChunks, chunkHash, joinChunks, splitState } from "../src/lib/chunks.ts";
import { syncChunks, type ChunkClient, type SyncMeta } from "../src/lib/cloudSync.ts";
import { fingerprint, mergeStates } from "../src/lib/merge.ts";
import { DEFAULT_STATE, type AppState, type StoredCard } from "../src/lib/store.ts";

const card = (reps: number, last: string): StoredCard => ({ due: "2027-01-01T00:00:00.000Z", stability: 5, difficulty: 5, elapsed_days: 0, scheduled_days: 5, reps, lapses: 0, learning_steps: 0, state: State.Review, last_review: last }) as StoredCard;
const big = (): AppState => {
  const cards: AppState["cards"] = {}, revlog: AppState["revlog"] = {};
  for (let i = 0; i < 6000; i++) { cards["h" + i] = card(3, "2026-11-01T00:00:00Z"); revlog["h" + i] = Array.from({ length: 10 }, (_, k) => 295000000 + k * 10 + 3); }
  return { ...DEFAULT_STATE, cards, revlog, log: { "2026-10-30": { reviews: 50, newCards: 5, correct: 40 }, "2026-11-01": { reviews: 30, newCards: 5, correct: 25 } } };
};

// ---- split / join round trip
const s0 = big();
const parts = splitState(s0);
assert.equal(fingerprint(joinChunks(parts)), fingerprint(s0), "chunks join back to the same state");
assert.ok(Object.keys(parts).some((k) => k.startsWith("log/2026-11")));
assert.deepEqual(changedChunks(parts, Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, chunkHash(v)]))), [], "nothing changed → nothing to upload");

// ---- a fake Supabase holding progress_chunks rows, with a server clock
let clock = Date.parse("2026-11-29T10:00:00Z");
const server = new Map<string, { key: string; data: unknown; updated_at: string }>();
let uploaded: { key: string; data: unknown }[] = [];
const sb = {
  from(table: string) {
    if (table === "progress") return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
    return {
      select: () => ({ eq: () => ({ order: () => ({ limit: () => {
        let since = "";
        const q = { gt: (_c: string, v: string) => { since = v; return q; }, then: (res: (v: unknown) => void) => res({ data: [...server.values()].filter((r) => !since || r.updated_at > since).sort((a, b) => a.updated_at.localeCompare(b.updated_at)), error: null }) };
        return q;
      } }) }) }),
      upsert: async (rows: { key: string; data: unknown }[]) => {
        for (const r of rows) { clock += 1000; server.set(r.key, { key: r.key, data: JSON.parse(JSON.stringify(r.data)), updated_at: new Date(clock).toISOString() }); }
        uploaded.push(...rows);
        return { data: null, error: null };
      },
    };
  },
} as unknown as ChunkClient;
const device = (initial: AppState) => {
  let state = initial, meta: SyncMeta = { lastPull: null, known: {} };
  return {
    get state() { return state; }, set state(v) { state = v; },
    sync: () => syncChunks(sb, "u1", { getLocal: () => state, setLocal: (v) => { state = v; }, readMeta: () => JSON.parse(JSON.stringify(meta)), writeMeta: (m) => { meta = m; } }),
  };
};

const full = JSON.stringify(s0).length;
const phone = device(s0);
uploaded = [];
await phone.sync();
const first = uploaded.reduce((a, r) => a + JSON.stringify(r.data).length, 0);
console.log(`first sync uploads everything: ${(first / 1e6).toFixed(2)} MB in ${uploaded.length} chunks (whole state ${(full / 1e6).toFixed(2)} MB)`);

// one review on the phone: only a few chunks go up
phone.state = { ...phone.state, cards: { ...phone.state.cards, h42: card(4, "2026-11-29T09:00:00Z") }, revlog: { ...phone.state.revlog, h42: [...phone.state.revlog.h42, 295100003] }, log: { ...phone.state.log, "2026-11-29": { reviews: 1, newCards: 0, correct: 1 } } };
uploaded = [];
await phone.sync();
const after = uploaded.reduce((a, r) => a + JSON.stringify(r.data).length, 0);
console.log(`after one review: ${uploaded.length} chunks, ${(after / 1e3).toFixed(1)} KB (${((after / full) * 100).toFixed(1)}% of a whole-state upload)`);
assert.ok(uploaded.length <= 4 && after < full * 0.06, "a single review uploads a small fraction");
uploaded = [];
await phone.sync();
assert.equal(uploaded.length, 0, "nothing changed → nothing uploaded");

// a laptop with older, different progress converges with the phone
const laptop = device({ ...DEFAULT_STATE, cards: { h42: card(2, "2026-10-01T00:00:00Z"), w001: card(1, "2026-11-28T00:00:00Z") }, known: { h9999: true } });
await laptop.sync();
assert.equal(laptop.state.cards.h42.reps, 4, "laptop gets the phone's newer review");
assert.ok(laptop.state.cards.w001 && laptop.state.known.h9999, "and keeps its own");
assert.equal(Object.keys(laptop.state.cards).length, 6001);
await phone.sync();
assert.ok(phone.state.cards.w001 && phone.state.known.h9999, "phone gets the laptop's changes");
assert.equal(fingerprint(phone.state), fingerprint(laptop.state), "both devices end up identical");
assert.equal(fingerprint(mergeStates(phone.state, laptop.state)), fingerprint(phone.state));
console.log("sync tests passed");
