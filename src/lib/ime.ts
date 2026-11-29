"use client";

import { BIZ_WORDS, loadChars, loadLevel, type Word } from "./data";

/** a candidate in the input-method list */
export type Candidate = { zh: string; py: string; en: string; id?: string; level: number };
export type ImeIndex = Map<string, Candidate[]>;

/** pinyin as typed on a keyboard: no tones, no spaces or apostrophes, ü as v */
export function keyOf(py: string): string {
  return py.normalize("NFD").toLowerCase().replace(/u\u0308/g, "v").replace(/ü/g, "v").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
}
/** clean up what the learner typed (tone numbers, spaces and apostrophes are ignored; ü/u: → v) */
export const cleanTyped = (s: string) => s.toLowerCase().replace(/ü|u:/g, "v").replace(/[^a-z]/g, "");

/** build the candidate index: HSK 1–6 and business words, plus single characters */
export function buildIndex(words: Word[], chars: Record<string, [number, string, string, ...unknown[]]>): ImeIndex {
  const idx: ImeIndex = new Map();
  const add = (k: string, c: Candidate) => {
    if (!k) return;
    const list = idx.get(k) ?? [];
    if (!list.some((x) => x.zh === c.zh)) list.push(c);
    idx.set(k, list);
  };
  for (const w of words) add(keyOf(w.py), { zh: w.zh, py: w.py, en: w.en, id: w.id, level: w.level || 4 });
  for (const [ch, info] of Object.entries(chars)) for (const p of String(info[1]).split(/[,，\s]+/)) add(keyOf(p), { zh: ch, py: p, en: String(info[2]).split(";")[0], level: Number(info[0]) || 6 });
  // like a real input method: common (lower-level) words first, words before single characters
  for (const list of idx.values()) list.sort((a, b) => a.level - b.level || [...b.zh].length - [...a.zh].length);
  return idx;
}

let cached: Promise<ImeIndex> | null = null;
export function getImeIndex(): Promise<ImeIndex> {
  cached ??= (async () => {
    const [levels, chars] = await Promise.all([Promise.all([1, 2, 3, 4, 5, 6].map((l) => loadLevel(l).catch(() => [] as Word[]))), loadChars().catch(() => ({}))]);
    return buildIndex([...levels.flat(), ...BIZ_WORDS], chars as Record<string, [number, string, string]>);
  })();
  cached.catch(() => { cached = null; });
  return cached;
}

/** candidates for what has been typed so far: exact matches first, like an input method */
export function candidatesFor(idx: ImeIndex, typed: string, limit = 9): Candidate[] {
  const k = cleanTyped(typed);
  if (!k) return [];
  return (idx.get(k) ?? []).slice(0, limit);
}

/** how many other words share this word's keyboard pinyin: the more, the more useful the drill */
export const homophoneCount = (idx: ImeIndex, w: { zh: string; py: string }) => (idx.get(keyOf(w.py)) ?? []).filter((c) => c.zh !== w.zh).length;
