"use client";

import { useEffect, useState } from "react";
import { BIZ_WORDS, levelOfId, loadLevel } from "./data";
import { isLearned, wordCardIds, type AppState, isWordId } from "./store";

const HAN = /[一-鿿]/;
/** the band where reading builds vocabulary: enough known to follow, enough new to learn from */
export const SWEET_SPOT = [90, 98] as const;

/** Chinese strings of every word the learner has learned (passed a review, or marked as known) */
export async function learnedWords(s: AppState): Promise<Set<string>> {
  const ids = [...new Set([...wordCardIds(s), ...Object.keys(s.known).filter(isWordId)])].filter((id) => isLearned(s, id));
  const levels = [...new Set(ids.map(levelOfId).filter((l) => l > 0))];
  const byId = new Map<string, string>();
  for (const w of (await Promise.all(levels.map((l) => loadLevel(l).catch(() => [])))).flat()) byId.set(w.id, w.zh);
  for (const w of BIZ_WORDS) byId.set(w.id, w.zh);
  for (const [id, b] of Object.entries(s.bank)) byId.set(id, b.zh);
  return new Set(ids.map((id) => byId.get(id)).filter((z): z is string => !!z));
}

/**
 * Share of a text's Chinese characters that belong to words the learner knows, matching the
 * longest known word (up to 4 characters) at each position. Returns 0–100, or null if no Chinese.
 */
export function coverage(text: string, known: Set<string>): number | null {
  const chars = [...text];
  let han = 0, covered = 0;
  for (let i = 0; i < chars.length; ) {
    if (!HAN.test(chars[i])) { i++; continue; }
    let took = 0;
    for (let n = Math.min(4, chars.length - i); n >= 1; n--) {
      const w = chars.slice(i, i + n).join("");
      if (HAN.test(chars[i + n - 1]) && known.has(w)) { took = n; break; }
    }
    if (took) { han += took; covered += took; i += took; } else { han++; i++; }
  }
  return han ? Math.round((covered / han) * 100) : null;
}

export const coverageTone = (pct: number) => (pct < SWEET_SPOT[0] ? "gold" : pct > SWEET_SPOT[1] ? "sky" : "good") as "gold" | "sky" | "good";
export const coverageNote = (pct: number) =>
  pct < SWEET_SPOT[0] ? "challenging: many new words" : pct > SWEET_SPOT[1] ? "easy: little new" : "just right for learning";

/** learned words, recomputed when the set of cards changes */
export function useLearnedWords(s: AppState): Set<string> | null {
  const [known, setKnown] = useState<{ key: string; set: Set<string> } | null>(null);
  const key = `${Object.keys(s.cards).length}|${Object.keys(s.known).length}|${Object.keys(s.bank).length}`;
  useEffect(() => {
    let live = true;
    learnedWords(s).then((set) => live && setKnown({ key, set }));
    return () => { live = false; };
    // recompute when the number of cards/known words changes, not on every review
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return known?.set ?? null;
}
