"use client";

import { BIZ_WORDS, levelOfId, loadDeck, loadLevel, type Word } from "./data";
import { buildQueue, dueCount, parseCardId, skillCardId, skillOfMode, wordCardIds, type AppState, type BankWord, type Skill } from "./store";

export const bankWord = (id: string, b: Pick<BankWord, "zh" | "py" | "en" | "ex">): Word => ({
  id, zh: b.zh, py: b.py, en: b.en, pos: [], level: 0,
  ex: b.ex ? [{ zh: b.ex.zh, py: "", en: b.ex.en ?? "" }] : [],
});

/** Look up words for arbitrary ids (HSK, business pack, personal bank). */
export async function resolveIds(ids: string[], s: AppState): Promise<Word[]> {
  const levels = [...new Set(ids.map(levelOfId).filter((l) => l > 0))];
  const pools = await Promise.all(levels.map(loadLevel));
  const map = new Map<string, Word>();
  for (const w of [...pools.flat(), ...BIZ_WORDS]) map.set(w.id, w);
  for (const [id, b] of Object.entries(s.bank)) map.set(id, bankWord(id, b));
  return ids.map((id) => map.get(id)).filter((w): w is Word => !!w);
}

/** `queue` holds card ids (see `skillCardId`); `words` is keyed by word id */
export type SessionPlan = { words: Map<string, Word>; queue: string[]; due: number; fresh: number; skill: Skill | "mixed" };

/** a sentence the learner met the word in (their own documents) goes first: it beats a textbook example */
export function withContexts(plan: SessionPlan, s: AppState): SessionPlan {
  if (!Object.keys(s.contexts ?? {}).length) return plan;
  const words = new Map(plan.words);
  for (const [id, w] of words) {
    const c = s.contexts[id];
    if (c && c.zh.includes(w.zh) && !w.ex.some((e) => e.zh === c.zh)) words.set(id, { ...w, ex: [{ zh: c.zh, py: "", en: c.src ? `from ${c.src}` : "from your text" }, ...w.ex] });
  }
  return { ...plan, words };
}

export async function planSession(deck: string, s: AppState, opts: { newLimit?: number; skill?: Skill } = {}): Promise<SessionPlan> {
  return withContexts(await planSessionRaw(deck, s, opts), s);
}

async function planSessionRaw(deck: string, s: AppState, opts: { newLimit?: number; skill?: Skill } = {}): Promise<SessionPlan> {
  let pool: Word[];
  let newLimit = opts.newLimit ?? s.settings.newPerDay;
  const skill = opts.skill ?? skillOfMode(s.settings.direction);
  if (deck === "due") {
    // every word card that is due, whatever its skill
    const now = Date.now();
    const due = Object.keys(s.cards)
      .filter((id) => parseCardId(id).type === "word" && new Date(s.cards[id].due).getTime() <= now)
      .sort((a, b) => +new Date(s.cards[a].due) - +new Date(s.cards[b].due));
    const ids = [...new Set(due.map((id) => (parseCardId(id) as { wordId: string }).wordId))];
    pool = await resolveIds(ids, s);
    const words = new Map(pool.map((w) => [w.id, w]));
    const queue = due.filter((id) => words.has((parseCardId(id) as { wordId: string }).wordId));
    return { words, queue, due: queue.length, fresh: 0, skill: "mixed" };
  } else if (deck === "mistakes") {
    pool = await resolveIds(Object.keys(s.mistakes), s);
    // mistakes are always studied, even if not due yet
    const words = new Map(pool.map((w) => [w.id, w]));
    return { words, queue: pool.map((w) => w.id), due: pool.length, fresh: 0, skill: "rec" };
  } else if (deck === "bank") {
    pool = Object.entries(s.bank).map(([id, b]) => bankWord(id, b));
    newLimit = Math.max(newLimit, pool.length);
  } else {
    pool = await loadDeck(deck);
    if (deck.startsWith("unit-") && opts.newLimit === undefined) newLimit = Math.max(newLimit, pool.length); // finishing a unit is the point
  }
  const q = buildQueue(s, pool, { newLimit, skill });
  // interleave: three reviews, then one new word
  const queue: string[] = [];
  const due = [...q.due], fresh = [...q.fresh];
  while (due.length || fresh.length) {
    queue.push(...due.splice(0, 3));
    if (fresh.length) queue.push(fresh.shift()!);
  }
  return { words: new Map(pool.map((w) => [w.id, w])), queue, due: q.due.length, fresh: q.fresh.length, skill };
}

/** cheap per-deck counts for the picker, no data loading */
export function deckCounts(s: AppState, deck: string, size: number, ids?: string[], skill: Skill = "rec") {
  const inDeck = ids ?? wordCardIds(s).filter((id) => (deck.startsWith("hsk-") ? levelOfId(id) === +deck.slice(4) : false));
  const started = inDeck.filter((id) => s.cards[id] || s.known[id]).length;
  return { due: dueCount(s, inDeck.map((id) => skillCardId(id, skill))), unseen: Math.max(0, size - started) };
}
