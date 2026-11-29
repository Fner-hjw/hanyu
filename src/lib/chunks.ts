/**
 * Progress split into chunks for incremental cloud sync. Each chunk is one row
 * (user_id, key, data) in `progress_chunks`; only chunks whose content changed are uploaded,
 * and only chunks changed on the server since the last pull are downloaded.
 *
 * Keys:  cards/NN, revlog/NN, contexts/NN, mistakes/NN (hashed buckets)
 *        log/YYYY-MM (by month)   ·   one chunk each for the remaining fields
 * Joining chunks gives a partial AppState that mergeStates() combines with the local one.
 */
import { DEFAULT_STATE, type AppState } from "./store";

const BUCKETS: Partial<Record<keyof AppState, number>> = { cards: 64, revlog: 64, contexts: 8, mistakes: 8, notes: 4, bank: 4, known: 8, fixes: 4, confusions: 2 };
const SINGLE: (keyof AppState)[] = ["grammarDone", "dialoguesDone", "readingsDone", "writing", "tests", "settings"];

function fnv(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const bucketOf = (id: string, n: number) => String(fnv(id) % n).padStart(2, "0");

/** stable JSON (sorted keys) so equal content always hashes the same */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v);
}
export const chunkHash = (v: unknown) => fnv(stable(v)).toString(36) + ":" + stable(v).length.toString(36);

/** split a state into chunks keyed as described above */
export function splitState(s: AppState): Record<string, unknown> {
  const out: Record<string, Record<string, unknown>> = {};
  const put = (key: string, id: string, value: unknown) => ((out[key] ??= {})[id] = value);
  for (const [field, n] of Object.entries(BUCKETS) as [keyof AppState, number][]) {
    for (const [id, v] of Object.entries((s[field] ?? {}) as Record<string, unknown>)) put(`${field}/${bucketOf(id, n)}`, id, v);
  }
  for (const [day, v] of Object.entries(s.log ?? {})) put(`log/${day.slice(0, 7)}`, day, v);
  const res: Record<string, unknown> = { ...out };
  for (const f of SINGLE) res[f] = s[f];
  return res;
}

/** rebuild a (partial) state from chunks; fields with no chunk are left empty */
export function joinChunks(chunks: Record<string, unknown>): AppState {
  const s: Record<string, unknown> = { ...DEFAULT_STATE, cards: {}, log: {}, revlog: {}, contexts: {}, mistakes: {}, notes: {}, bank: {}, known: {}, fixes: {}, confusions: {} };
  for (const [key, v] of Object.entries(chunks)) {
    const [field] = key.split("/");
    if (key.includes("/")) s[field] = { ...(s[field] as object), ...(v as object) };
    else if (field === "settings") s.settings = { ...DEFAULT_STATE.settings, ...(v as object) };
    else s[field] = v;
  }
  return s as unknown as AppState;
}

/** keys whose content differs from what the server is known to have */
export function changedChunks(chunks: Record<string, unknown>, known: Record<string, string>): string[] {
  return Object.keys(chunks).filter((k) => known[k] !== chunkHash(chunks[k]));
}
