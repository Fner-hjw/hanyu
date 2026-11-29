"use client";

import { loadLevel, loadSentences, type Word } from "./data";
import { coverage, learnedWords } from "./coverage";
import { planSession, type SessionPlan } from "./resolve";
import { unitCount, unitWords } from "./units";
import { areaAccuracy, dueItems, todayKey, type AppState, type SkillArea } from "./store";
import { ALL_GRAMMAR } from "@/data/grammar-all";

/** caps so the whole session stays around 15–20 minutes */
export const DAILY_CAPS = { reviews: 60, practice: 15 };
type FocusArea = Extract<SkillArea, "listening" | "speaking" | "grammar" | "writing">;
const FOCUS: FocusArea[] = ["listening", "speaking", "grammar", "writing"];
export const FOCUS_LABEL: Record<FocusArea, string> = { listening: "Listening", speaking: "Speaking", grammar: "Grammar", writing: "Writing" };

export type DailyPlan = {
  reviews: SessionPlan;
  /** more word reviews are due than fit today */
  reviewsLeft: number;
  newWords: SessionPlan | null;
  unit: { level: number; unit: number } | null;
  practice: string[];
  focus: { keys: string[]; weakest: FocusArea | null; counts: Record<FocusArea, number> };
  examDays: number | null;
};

const daysUntil = (iso: string) => Math.ceil((new Date(iso + "T00:00:00").getTime() - Date.now()) / 86400000);
/** deterministic per day, so reopening the session today shows the same picks */
function dayRng(salt: string) {
  let h = 2166136261;
  for (const ch of todayKey() + salt) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const pickN = <T,>(xs: T[], n: number, rnd: () => number) => [...xs].sort(() => rnd() - 0.5).slice(0, n);

/** the first Path unit that still has words you haven't started (or marked known) */
async function nextUnit(s: AppState): Promise<{ level: number; unit: number; words: Word[] } | null> {
  for (let level = 1; level <= 7; level++) {
    const words = await loadLevel(level).catch(() => [] as Word[]);
    for (let unit = 1; unit <= unitCount(level); unit++) {
      const ws = unitWords(words, unit);
      if (ws.some((w) => !s.cards[w.id] && !s.known[w.id])) return { level, unit, words: ws };
    }
  }
  return null;
}

/** recommended new words per day to reach the target level by the exam date (null without a date) */
function examPace(s: AppState, startedUpToTarget: number, totalUpToTarget: number): number | null {
  if (!s.settings.examDate) return null;
  const d = daysUntil(s.settings.examDate);
  if (d <= 0) return null;
  return Math.ceil(Math.max(0, totalUpToTarget - startedUpToTarget) / d);
}

/**
 * Today's guided session: due word reviews (every skill), a few new words from the next Path
 * unit, due practice cards, and a short skills block that leans on the weakest skill
 * (and on exam sections when an exam is close).
 */
export async function planDaily(s: AppState): Promise<DailyPlan> {
  const all = await planSession("due", s);
  const reviews: SessionPlan = { ...all, queue: all.queue.slice(0, DAILY_CAPS.reviews) };

  // new words: the next unit, within today's allowance (raised to the exam pace when that is higher)
  const unit = await nextUnit(s);
  let newWords: SessionPlan | null = null;
  const examDays = s.settings.examDate ? daysUntil(s.settings.examDate) : null;
  if (unit) {
    const { LEVEL_SIZES } = await import("./levels");
    let total = 0;
    for (let l = 1; l <= s.settings.targetLevel; l++) total += LEVEL_SIZES[l];
    const started = Object.keys(s.cards).filter((id) => /^h\d+$/.test(id) && Number(id.slice(1)) <= total).length + Object.keys(s.known).length;
    const pace = examPace(s, started, total);
    const perDay = Math.min(30, Math.max(s.settings.newPerDay, pace ?? 0));
    const room = Math.max(0, perDay - (s.log[todayKey()]?.newCards ?? 0));
    if (room > 0) {
      const p = await planSession(`unit-${unit.level}-${unit.unit}`, s, { newLimit: room, skill: "rec" });
      const fresh = p.queue.filter((id) => !s.cards[id]);
      if (fresh.length) newWords = { ...p, queue: fresh, due: 0, fresh: fresh.length };
    }
  }

  const practice = dueItems(s).slice(0, DAILY_CAPS.practice);

  // skills block: one item per skill, two more for the weakest (untried skills count as weak)
  const acc = areaAccuracy(s, 30);
  const score = (a: FocusArea) => acc[a].pct ?? 60;
  const learned = await learnedWords(s);
  const canWrite = [...learned].join("").length >= 10;
  const areas = FOCUS.filter((a) => a !== "writing" || canWrite);
  const weakest = areas.length ? [...areas].sort((a, b) => score(a) - score(b))[0] : null;
  const counts = Object.fromEntries(FOCUS.map((a) => [a, areas.includes(a) ? 1 : 0])) as Record<FocusArea, number>;
  if (weakest) counts[weakest] += 2;
  if (examDays !== null && examDays > 0 && examDays <= 60) { counts.listening += 1; counts.grammar += 1; } // HSK sections

  const level = Math.min(6, unit?.level ?? s.settings.targetLevel);
  const rnd = dayRng("focus");
  const keys: string[] = [];
  // sentences mostly made of words you know: comprehensible, and they recycle your vocabulary
  const sentences = (await Promise.all([level - 1, level].filter((l) => l >= 1).map((l) => loadSentences(l).catch(() => [])))).flat();
  const fitting = sentences.filter((x) => x.z.length >= 6 && x.z.length <= 30 && (coverage(x.z, learned) ?? 0) >= 80);
  const pool = fitting.length >= 10 ? fitting : sentences.filter((x) => x.z.length <= 20);
  const fresh = (k: string) => !s.cards[k];
  const sents = pickN(pool, 20, rnd);
  keys.push(...sents.map((x) => `listen:${x.id}`).filter(fresh).slice(0, counts.listening));
  keys.push(...sents.slice(10).map((x) => `speak:s:${x.id}`).filter(fresh).slice(0, counts.speaking));
  // grammar: patterns not studied yet first, then ones studied longest ago
  const gPool = ALL_GRAMMAR.filter((g) => g.level <= level);
  const unstudied = gPool.filter((g) => !s.grammarDone[g.id] && !s.cards[`gp:${g.id}`]);
  keys.push(...[...unstudied.slice(0, 1), ...pickN(gPool.filter((g) => !unstudied.slice(0, 1).includes(g)), 3, rnd)].slice(0, counts.grammar).map((g) => `gp:${g.id}`));
  if (counts.writing) {
    const chars = [...new Set([...learned].join("").split(""))].filter((c) => /[一-鿿]/.test(c) && (s.writing[c] ?? 0) < 80 && fresh(`char:${c}`));
    keys.push(...pickN(chars, counts.writing, rnd).map((c) => `char:${c}`));
  }

  return {
    reviews, reviewsLeft: Math.max(0, all.queue.length - reviews.queue.length), newWords, unit: unit && { level: unit.level, unit: unit.unit },
    practice, focus: { keys: pickN(keys, keys.length, rnd), weakest, counts }, examDays,
  };
}
