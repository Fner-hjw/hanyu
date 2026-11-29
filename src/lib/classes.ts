"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { levelOfId, loadLevel } from "./data";
import { unitWords } from "./units";
import { isLearned, streak, todayKey, wordCardIds, type AppState } from "./store";

/** Shared decks and classes (tables in supabase/schema.sql). */
export type DeckWord = { zh: string; py: string; en: string; id: string };
export type Deck = { id?: string; code: string; title: string; description: string; words: DeckWord[]; updated_at?: string };
export type Klass = { id: string; name: string; join_code?: string; owner?: string };
export type Assignment = { id: string; class_id: string; kind: "deck" | "unit"; ref: string; title: string; due: string | null; created_at: string };
export type MemberRow = { user_id: string; display_name: string; joined_at: string; stats?: MemberStats; stats_at?: string };
export type MemberStats = { streak: number; reviews7: number; known: number; lastActive: string | null; assignments: Record<string, number> };

/** codes people can read out or type: no 0/O or 1/I */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode(n: number): string {
  const a = new Uint32Array(n);
  crypto.getRandomValues(a);
  return [...a].map((x) => ALPHABET[x % ALPHABET.length]).join("");
}

/** the tables haven't been created: the caller shows setup instructions */
export const notSetUp = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST202" || /(decks|classes|join_class|get_deck)/.test(e.message ?? "") && /(not find|does not exist|schema cache)/.test(e.message ?? ""));
const fail = (e: { message?: string } | null) => { if (e) throw new Error(e.message ?? "Request failed"); };

/* ---------- decks ---------- */
export async function myDecks(sb: SupabaseClient, uid: string): Promise<Deck[]> {
  const { data, error } = await sb.from("decks").select("id,code,title,description,words,updated_at").eq("owner", uid).order("updated_at", { ascending: false });
  fail(error);
  return (data ?? []) as Deck[];
}
export async function createDeck(sb: SupabaseClient, uid: string, d: Omit<Deck, "code" | "id">): Promise<Deck> {
  const row = { owner: uid, code: makeCode(8), title: d.title.trim().slice(0, 80), description: d.description.trim().slice(0, 500), words: d.words.slice(0, 1000) };
  const { data, error } = await sb.from("decks").insert(row).select("id,code,title,description,words,updated_at").single();
  fail(error);
  return data as Deck;
}
export async function deleteDeck(sb: SupabaseClient, id: string) { const { error } = await sb.from("decks").delete().eq("id", id); fail(error); }
export async function openDeck(sb: SupabaseClient, code: string): Promise<Deck | null> {
  const { data, error } = await sb.rpc("get_deck", { deck_code: code.trim().toUpperCase() });
  fail(error);
  const row = (data as Deck[] | null)?.[0];
  return row ?? null;
}

/* ---------- classes ---------- */
export async function myClasses(sb: SupabaseClient, uid: string): Promise<{ teaching: Klass[]; joined: Klass[] }> {
  const [own, mem] = await Promise.all([
    sb.from("classes").select("id,name,join_code,owner").eq("owner", uid).order("created_at"),
    sb.from("class_members").select("class_id").eq("user_id", uid),
  ]);
  fail(own.error); fail(mem.error);
  const ids = (mem.data ?? []).map((m) => m.class_id as string);
  const joined = ids.length ? await sb.from("classes").select("id,name").in("id", ids) : { data: [], error: null };
  fail(joined.error);
  return { teaching: (own.data ?? []) as Klass[], joined: (joined.data ?? []) as Klass[] };
}
export async function createClass(sb: SupabaseClient, uid: string, name: string): Promise<Klass> {
  const { data, error } = await sb.from("classes").insert({ owner: uid, name: name.trim().slice(0, 80), join_code: makeCode(6) }).select("id,name,join_code,owner").single();
  fail(error);
  return data as Klass;
}
export async function deleteClass(sb: SupabaseClient, id: string) { const { error } = await sb.from("classes").delete().eq("id", id); fail(error); }
export async function joinClass(sb: SupabaseClient, code: string, name: string): Promise<string> {
  const { data, error } = await sb.rpc("join_class", { code: code.trim(), name: name.trim() });
  fail(error);
  return ((data as { class_name: string }[] | null)?.[0]?.class_name) ?? "";
}
export async function leaveClass(sb: SupabaseClient, classId: string, uid: string) { const { error } = await sb.from("class_members").delete().eq("class_id", classId).eq("user_id", uid); fail(error); }
export async function assignments(sb: SupabaseClient, classIds: string[]): Promise<Assignment[]> {
  if (!classIds.length) return [];
  const { data, error } = await sb.from("class_assignments").select("*").in("class_id", classIds).order("created_at");
  fail(error);
  return (data ?? []) as Assignment[];
}
export async function addAssignment(sb: SupabaseClient, a: Omit<Assignment, "id" | "created_at">) { const { error } = await sb.from("class_assignments").insert(a); fail(error); }
export async function removeAssignment(sb: SupabaseClient, id: string) { const { error } = await sb.from("class_assignments").delete().eq("id", id); fail(error); }
export async function members(sb: SupabaseClient, classId: string): Promise<MemberRow[]> {
  const [m, st] = await Promise.all([
    sb.from("class_members").select("user_id,display_name,joined_at").eq("class_id", classId).order("joined_at"),
    sb.from("member_stats").select("user_id,stats,updated_at").eq("class_id", classId),
  ]);
  fail(m.error); fail(st.error);
  const stats = new Map((st.data ?? []).map((x) => [x.user_id as string, x]));
  return ((m.data ?? []) as MemberRow[]).map((r) => ({ ...r, stats: stats.get(r.user_id)?.stats as MemberStats | undefined, stats_at: stats.get(r.user_id)?.updated_at as string | undefined }));
}
export async function removeMember(sb: SupabaseClient, classId: string, userId: string) { const { error } = await sb.from("class_members").delete().eq("class_id", classId).eq("user_id", userId); fail(error); }

/* ---------- what a member shares with the teacher ---------- */

/** share of an assignment's words the learner has started (cards) or marked known, 0–100 */
export async function assignmentProgress(s: AppState, a: Assignment, deckWords?: DeckWord[]): Promise<number> {
  let ids: string[] = [];
  if (a.kind === "deck") ids = (deckWords ?? []).map((w) => w.id);
  else {
    const m = /^unit-(\d)-(\d+)$/.exec(a.ref);
    if (m) ids = unitWords(await loadLevel(+m[1]), +m[2]).map((w) => w.id);
  }
  if (!ids.length) return 0;
  return Math.round((ids.filter((id) => s.cards[id] || s.known[id]).length / ids.length) * 100);
}

export function summary(s: AppState): Omit<MemberStats, "assignments"> {
  let reviews7 = 0, last: string | null = null;
  const d = new Date();
  for (let i = 0; i < 7; i++) { const l = s.log[todayKey(d)]; reviews7 += (l?.reviews ?? 0) + (l?.practice ?? 0); d.setDate(d.getDate() - 1); }
  for (const k of Object.keys(s.log)) if ((s.log[k].reviews || s.log[k].practice) && (!last || k > last)) last = k;
  const known = wordCardIds(s).filter((id) => isLearned(s, id) && levelOfId(id) >= 0).length;
  return { streak: streak(s), reviews7, known, lastActive: last };
}

/** upload the summary to every class the learner is in (at most every 20 minutes) */
export async function shareStats(sb: SupabaseClient, uid: string, s: AppState, force = false) {
  const key = `hanyu:classstats:${uid}`;
  try { if (!force && Date.now() - Number(localStorage.getItem(key) ?? 0) < 20 * 60000) return; } catch { /* ignore */ }
  const { data: mem, error } = await sb.from("class_members").select("class_id").eq("user_id", uid);
  if (error || !mem?.length) return;
  const classIds = mem.map((m) => m.class_id as string);
  const asg = await assignments(sb, classIds).catch(() => [] as Assignment[]);
  const decks = new Map<string, DeckWord[]>();
  for (const a of asg) if (a.kind === "deck" && !decks.has(a.ref)) decks.set(a.ref, (await openDeck(sb, a.ref).catch(() => null))?.words ?? []);
  const base = summary(s);
  for (const cid of classIds) {
    const progress: Record<string, number> = {};
    for (const a of asg.filter((x) => x.class_id === cid)) progress[a.id] = await assignmentProgress(s, a, decks.get(a.ref));
    await sb.from("member_stats").upsert({ class_id: cid, user_id: uid, stats: { ...base, assignments: progress }, updated_at: new Date().toISOString() });
  }
  try { localStorage.setItem(key, String(Date.now())); } catch { /* ignore */ }
}
