"use client";

import { BIZ_WORDS, loadLevel, type Word } from "./data";
import { learnedWords } from "./coverage";
import { lookup, refineTokens } from "./dict";
import { tokenize } from "./text";
import { isLearned, type AppState } from "./store";
import { FIELDS, type FieldId } from "@/data/fields";

export type Found = {
  zh: string;
  py: string;
  en: string;
  /** card id the word is studied under */
  id: string;
  kind: "hsk" | "field" | "other";
  level?: number;
  field?: FieldId;
  /** times it appears in the text */
  count: number;
  /** first sentence it appears in */
  sentence: string;
  status: "known" | "learning" | "new";
};
export type Analysis = { words: Found[]; coverage: number | null; sentences: number; chars: number };

const HAN = /[一-鿿]/;
/** very common grammar words: not worth listing as "new" even for a beginner */
const SKIP = new Set("的了是在我你他她它们这那个不也就都和与及或而但要会能可以有没很太吗呢吧啊么什怎哪谁多少几一二三四五六七八九十百千万亿上下中里外前后对把被让给从到向往为于以之其等".split(""));

let hskByZh: Promise<Map<string, Word>> | null = null;
function hskMap(): Promise<Map<string, Word>> {
  hskByZh ??= Promise.all([1, 2, 3, 4, 5, 6, 7].map((l) => loadLevel(l).catch(() => [] as Word[]))).then((levels) => {
    const m = new Map<string, Word>();
    for (const w of levels.flat()) if (!m.has(w.zh)) m.set(w.zh, w);
    return m;
  });
  hskByZh.catch(() => { hskByZh = null; });
  return hskByZh;
}

const bizByZh = new Map(BIZ_WORDS.map((w) => [w.zh, w]));
/** which of the learner's fields a business-pack word belongs to (their own fields first) */
function fieldOf(w: Word, mine: string[]): FieldId | undefined {
  const fits = FIELDS.filter((f) => f.topics.includes(w.topic!) || f.also.includes(w.zh));
  return (fits.find((f) => mine.includes(f.id)) ?? fits[0])?.id;
}

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[。！？!?；;\n])/).map((x) => x.trim()).filter((x) => HAN.test(x));
}

/** find every distinct word in a text and sort out which ones the learner still needs */
export async function analyzeText(text: string, s: AppState): Promise<Analysis> {
  const [hsk, learned] = await Promise.all([hskMap(), learnedWords(s)]);
  const sentences = splitSentences(text);
  const seen = new Map<string, Found>();
  let han = 0, known = 0;
  const mine = ["office", ...(s.settings.fields ?? [])];
  for (const sent of sentences) {
    const tokens = await refineTokens(tokenize(sent));
    for (const t of tokens) {
      if (!t.isZh || !HAN.test(t.text)) continue;
      const len = [...t.text].length;
      han += len;
      const prev = seen.get(t.text);
      if (prev) { prev.count++; if (prev.status === "known") known += len; continue; }
      const h = hsk.get(t.text), b = bizByZh.get(t.text);
      let f: Found;
      if (b) {
        // work vocabulary takes priority: its card has a work example and belongs to a field
        f = { zh: t.text, py: b.py, en: b.en, id: b.id, kind: "field", field: fieldOf(b, mine), level: h?.level, count: 1, sentence: sent, status: "new" };
      } else if (h) {
        f = { zh: t.text, py: h.py, en: h.en, id: h.id, kind: "hsk", level: h.level, count: 1, sentence: sent, status: "new" };
      } else {
        const entries = await lookup(t.text);
        if (!entries.length) continue; // names, numbers and odd splits: not words to learn
        f = { zh: t.text, py: entries[0][0], en: entries.map((e) => e[1]).join("; ").slice(0, 120), id: `bank:${t.text}`, kind: "other", count: 1, sentence: sent, status: "new" };
      }
      const hskId = h?.id;
      if (learned.has(t.text) || (hskId && isLearned(s, hskId)) || isLearned(s, f.id) || (len === 1 && SKIP.has(t.text))) f.status = "known";
      else if (s.cards[f.id] || (hskId && s.cards[hskId])) f.status = "learning";
      if (f.status === "known") known += len;
      seen.set(t.text, f);
    }
  }
  const order = { new: 0, learning: 1, known: 2 } as const;
  const words = [...seen.values()].sort((a, b) =>
    order[a.status] - order[b.status] || b.count - a.count || (a.level ?? 8) - (b.level ?? 8));
  return { words, coverage: han ? Math.round((known / han) * 100) : null, sentences: sentences.length, chars: han };
}

/** the words worth adding by default: terms from the learner's fields first, then the most frequent real words */
export function suggested(a: Analysis, fields: string[], max = 20): Set<string> {
  const mine = new Set(["office", ...fields]);
  const rank = (w: Found) => (w.kind === "field" && w.field && mine.has(w.field) && w.field !== "office" ? 0 : w.kind === "field" ? 1 : 2);
  return new Set(a.words.filter((w) => w.status === "new" && [...w.zh].length >= 2).sort((x, y) => rank(x) - rank(y) || y.count - x.count).slice(0, max).map((w) => w.id));
}

/* ---------- saved documents (per device) ---------- */
/** `known0`: share of the text the learner knew when it was imported (same measure as the "you know" badge) */
export type SavedDoc = { id: string; title: string; text: string; added: string; source?: string; known0?: number };
const DOCS = "hanyu:docs";
export function loadDocs(): SavedDoc[] {
  try { return JSON.parse(localStorage.getItem(DOCS) ?? "[]"); } catch { return []; }
}
export function saveDoc(d: SavedDoc) {
  try { localStorage.setItem(DOCS, JSON.stringify([d, ...loadDocs().filter((x) => x.id !== d.id)].slice(0, 20))); } catch { /* full or blocked */ }
}
export function deleteDoc(id: string) {
  try { localStorage.setItem(DOCS, JSON.stringify(loadDocs().filter((x) => x.id !== id))); } catch { /* ignore */ }
}

/** look up a list of words (one per entry) as HSK, work-vocabulary or dictionary words, for shared decks */
export async function lookupWords(list: string[]): Promise<{ zh: string; py: string; en: string; id: string }[]> {
  const hsk = await hskMap();
  const out: { zh: string; py: string; en: string; id: string }[] = [];
  for (const raw of list) {
    const zh = raw.trim();
    if (!HAN.test(zh) || out.some((w) => w.zh === zh)) continue;
    const b = bizByZh.get(zh), h = hsk.get(zh);
    if (b) out.push({ zh, py: b.py, en: b.en, id: b.id });
    else if (h) out.push({ zh, py: h.py, en: h.en, id: h.id });
    else {
      const e = await lookup(zh);
      if (e.length) out.push({ zh, py: e[0][0], en: e.map((x) => x[1]).join("; ").slice(0, 120), id: `bank:${zh}` });
    }
  }
  return out;
}
