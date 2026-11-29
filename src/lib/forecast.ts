"use client";

import { createEmptyCard, Rating, type Card } from "ts-fsrs";
import { parseCardId, scheduler, toCard, todayKey, type AppState } from "./store";

export type ForecastDay = { key: string; reviews: number; fromNew: number };

const DAY = 86400000;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/**
 * Expected reviews per day for the next `days` days. Every card that falls due is assumed to be
 * reviewed and remembered (Good), then rescheduled with the learner's own FSRS settings; cards
 * forgotten along the way would add a little more. `newPerDay` new words join each day, and
 * their own follow-up reviews are counted separately (`fromNew`).
 */
export function forecast(s: AppState, days = 30, newPerDay = s.settings.newPerDay): ForecastDay[] {
  const f = scheduler();
  const t0 = startOfDay(Date.now());
  const out: ForecastDay[] = Array.from({ length: days }, (_, i) => ({ key: todayKey(new Date(t0 + i * DAY)), reviews: 0, fromNew: 0 }));
  type Sim = { card: Card; fromNew: boolean };
  const queue: Sim[] = Object.entries(s.cards).map(([, c]) => ({ card: toCard(c), fromNew: false }));
  // new words: today's remaining allowance, then the full allowance each day
  const newToday = Math.max(0, newPerDay - (s.log[todayKey()]?.newCards ?? 0));
  for (let d = 0; d < days; d++) {
    const n = d === 0 ? newToday : newPerDay;
    for (let i = 0; i < n; i++) {
      const c = createEmptyCard(new Date(t0 + d * DAY + 9 * 3600000));
      queue.push({ card: c, fromNew: true });
    }
  }
  const end = t0 + days * DAY;
  // each card: step through its reviews inside the window
  for (const item of queue) {
    let card = item.card;
    for (let guard = 0; guard < 60; guard++) {
      const due = Math.max(card.due.getTime(), t0);
      if (due >= end) break;
      const d = Math.floor((due - t0) / DAY);
      // a brand-new card's first look is the "new word", not a review
      if (!(item.fromNew && card.reps === 0)) out[d][item.fromNew ? "fromNew" : "reviews"]++;
      card = f.next(card, new Date(due), Rating.Good).card;
    }
  }
  return out;
}

/** pace of new words: the average over the last 14 days with any study, or the daily setting */
export function newWordPace(log: AppState["log"], newPerDay: number): number {
  const days: number[] = [];
  const d = new Date();
  for (let i = 0; i < 28 && days.length < 14; i++) {
    const l = log[todayKey(d)];
    if (l && (l.reviews || l.practice)) days.push(l.newCards ?? 0);
    d.setDate(d.getDate() - 1);
  }
  return days.length >= 3 ? days.reduce((a, b) => a + b, 0) / days.length : newPerDay;
}

export const countWordCards = (s: AppState) => Object.keys(s.cards).filter((id) => parseCardId(id).type === "word").length;
