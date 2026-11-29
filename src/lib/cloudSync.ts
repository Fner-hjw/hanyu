import { changedChunks, chunkHash, joinChunks, splitState } from "./chunks";
import { fingerprint, mergeStates } from "./merge";
import { DEFAULT_STATE, type AppState } from "./store";

/** what the sync needs from the Supabase client (narrow, so tests can fake it) */
type Res<T> = PromiseLike<{ data: T | null; error: { code?: string; message?: string } | null }>;
type Query = Res<{ key: string; data: unknown; updated_at: string }[]> & { gt: (col: string, v: string) => Query };
export type ChunkClient = {
  from(table: "progress_chunks"): {
    select(cols: string): { eq(col: string, v: string): { order(col: string): { limit(n: number): Query } } };
    upsert(rows: { user_id: string; key: string; data: unknown }[], opts: { onConflict: string }): Res<null>;
  };
  from(table: "progress"): { select(cols: string): { eq(col: string, v: string): { maybeSingle(): Res<{ data: AppState }> } } };
};
export type SyncMeta = { lastPull: string | null; known: Record<string, string>; legacyChecked?: boolean };
export type SyncIO = { getLocal: () => AppState; setLocal: (s: AppState) => void; readMeta: () => SyncMeta; writeMeta: (m: SyncMeta) => void };

const missingTable = (e: { code?: string; message?: string }) => e.code === "42P01" || e.code === "PGRST205" || /progress_chunks/.test(e.message ?? "");
/** re-read a little before the last pull: a write whose transaction started earlier can commit late */
const OVERLAP_MS = 2 * 60 * 1000;

/**
 * Incremental sync: download chunks changed on the server since the last pull, merge them in,
 * upload only chunks whose content changed. Returns "unavailable" if the chunk table hasn't been
 * created yet (see supabase/schema.sql), so the caller can fall back to the whole-row sync.
 */
export async function syncChunks(sb: ChunkClient, uid: string, io: SyncIO): Promise<"ok" | "unavailable"> {
  const meta = io.readMeta();
  let q = sb.from("progress_chunks").select("key,data,updated_at").eq("user_id", uid).order("updated_at").limit(2000);
  if (meta.lastPull) q = q.gt("updated_at", new Date(new Date(meta.lastPull).getTime() - OVERLAP_MS).toISOString());
  const { data: rows, error } = await q;
  if (error) { if (missingTable(error)) return "unavailable"; throw error; }
  const pulled = rows ?? [];
  let remote: AppState | null = pulled.length ? joinChunks(Object.fromEntries(pulled.map((r) => [r.key, r.data]))) : null;
  for (const r of pulled) meta.known[r.key] = chunkHash(r.data);
  // the first time: adopt progress saved by earlier versions in the single-row table
  if (!meta.legacyChecked) {
    const { data } = await sb.from("progress").select("data").eq("user_id", uid).maybeSingle();
    if (data?.data) {
      const legacy = { ...DEFAULT_STATE, ...data.data } as AppState;
      remote = remote ? mergeStates(remote, legacy) : legacy;
    }
    meta.legacyChecked = true;
  }
  const local = io.getLocal();
  const merged = remote ? mergeStates(local, remote) : local;
  if (fingerprint(merged) !== fingerprint(local)) io.setLocal(merged);
  const chunks = splitState(merged);
  const changed = changedChunks(chunks, meta.known);
  for (let i = 0; i < changed.length; i += 40) {
    const batch = changed.slice(i, i + 40).map((key) => ({ user_id: uid, key, data: chunks[key] }));
    const { error: ue } = await sb.from("progress_chunks").upsert(batch, { onConflict: "user_id,key" });
    if (ue) throw ue;
    for (const b of batch) meta.known[b.key] = chunkHash(b.data);
  }
  if (pulled.length) meta.lastPull = pulled[pulled.length - 1].updated_at;
  io.writeMeta(meta);
  return "ok";
}

/** bytes a sync uploaded, for tests and diagnostics */
export const payloadSize = (rows: { data: unknown }[]) => rows.reduce((a, r) => a + JSON.stringify(r.data).length, 0);
