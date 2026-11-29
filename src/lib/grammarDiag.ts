"use client";

import { ALL_GRAMMAR } from "@/data/grammar-all";
import type { GrammarPoint } from "@/data/types";
import type { AppState } from "./store";

const byId = new Map(ALL_GRAMMAR.map((g) => [g.id, g]));

/** compact list for AI prompts: "g-ba: 把 + O + V + result (the 把 construction)" */
export const GRAMMAR_INDEX = ALL_GRAMMAR.map((g) => `${g.id}: ${g.pattern} (${g.title})`).join("\n");

/** instruction appended to correction prompts so each correction names its grammar point */
export const GRAMMAR_TAG_INSTRUCTION =
  `For each correction, add "grammar": the id of the grammar point it is mainly about, chosen from this list, or null if it is about vocabulary, word choice or something not listed:\n${GRAMMAR_INDEX}`;

/** keep only ids that exist */
export const grammarId = (x: unknown): string | undefined => (typeof x === "string" && byId.has(x) ? x : undefined);

export type WeakPoint = { g: GrammarPoint; score: number; fromWriting: number; fromDrills: number; examples: string[] };

/**
 * Grammar points the learner struggles with, worst first. Sources: AI corrections tagged with a
 * grammar point (Talk, Compose, writing tasks) and missed grammar drills. Recent evidence counts more;
 * points the learner has since got right (no open mistakes, stable card) fade out.
 */
export function weakGrammar(s: AppState, limit = 5): WeakPoint[] {
  const now = Date.now();
  const recency = (iso: string) => { const days = (now - +new Date(iso)) / 86400000; return days < 14 ? 1 : days < 60 ? 0.6 : 0.3; };
  const acc = new Map<string, WeakPoint>();
  const get = (id: string) => {
    const g = byId.get(id);
    if (!g) return null;
    let w = acc.get(id);
    if (!w) { w = { g, score: 0, fromWriting: 0, fromDrills: 0, examples: [] }; acc.set(id, w); }
    return w;
  };
  for (const f of Object.values(s.fixes ?? {})) {
    if (!f.g) continue;
    const w = get(f.g);
    if (!w) continue;
    w.score += 2 * recency(f.added);
    w.fromWriting++;
    if (w.examples.length < 3) w.examples.push(`${f.you} → ${f.better}`);
  }
  for (const [key, m] of Object.entries(s.mistakes)) {
    const [kind, id] = key.split(":");
    if (kind !== "grammar" && kind !== "gp") continue;
    const w = get(id);
    if (!w) continue;
    w.score += m.count * recency(m.last);
    w.fromDrills += m.count;
  }
  // a pattern card that has become stable means it's been learned: weaken the signal
  for (const w of acc.values()) {
    const c = s.cards[`gp:${w.g.id}`];
    if (c && c.stability > 20 && !s.mistakes[`gp:${w.g.id}`]) w.score *= 0.4;
  }
  return [...acc.values()].filter((w) => w.score >= 1).sort((a, b) => b.score - a.score).slice(0, limit);
}
