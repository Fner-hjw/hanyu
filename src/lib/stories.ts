"use client";

import { chat, parseJson, type AiConfig } from "./ai";
import { coverage, learnedWords } from "./coverage";
import { fieldWords, loadLevel, type Word } from "./data";
import { FIELDS } from "@/data/fields";
import { unitCount, unitWords } from "./units";
import type { AppState } from "./store";

export type StoryMode = "read" | "listen";
export type StoryLength = "short" | "medium" | "long";
export const LENGTH_CHARS: Record<StoryLength, [number, number]> = { short: [120, 180], medium: [250, 350], long: [450, 600] };
export type Story = {
  id: string;
  created: string;
  mode: StoryMode;
  level: number;
  topic: string;
  titleZh: string;
  title: string;
  paragraphs: string[];
  /** words introduced on purpose (from the next Path unit) */
  newWords: { id?: string; zh: string; py: string; en: string }[];
  questions: { q: string; options: string[]; answer: number }[];
  /** share of the text known when it was written (same measure as the "you know" badge) */
  known0?: number;
};

const HISTORY = "hanyu:stories";
export function loadHistory(): Story[] {
  try { return JSON.parse(localStorage.getItem(HISTORY) ?? "[]"); } catch { return []; }
}
export function saveToHistory(st: Story) {
  try { localStorage.setItem(HISTORY, JSON.stringify([st, ...loadHistory().filter((x) => x.id !== st.id)].slice(0, 20))); } catch { /* full or blocked */ }
}

/** the learner's level for generated texts: the Path level they're working on */
export async function storyLevel(s: AppState): Promise<{ level: number; fresh: Word[] }> {
  for (let level = Math.min(6, Math.max(1, s.settings.pathLevel || 1)); level <= 6; level++) {
    const words = await loadLevel(level).catch(() => [] as Word[]);
    for (let u = 1; u <= unitCount(level); u++) {
      const fresh = unitWords(words, u).filter((w) => !s.cards[w.id] && !s.known[w.id]);
      if (fresh.length) return { level, fresh };
    }
  }
  return { level: 6, fresh: [] };
}

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

/**
 * Ask the learner's AI for a graded text built from words they know, with a few new words from
 * their next Path unit, and comprehension questions. Aimed at ~95% known words.
 */
export async function generateStory(cfg: AiConfig, s: AppState, o: { mode: StoryMode; topic: string; length: StoryLength; signal?: AbortSignal }): Promise<Story> {
  const { level, fresh } = await storyLevel(s);
  const known = [...(await learnedWords(s))].filter((w) => w.length <= 4);
  const sample = shuffle(known).slice(0, 160);
  // a work-field topic introduces that field's vocabulary instead of the next Path unit's
  const field = FIELDS.find((f) => f.title === o.topic);
  const pool = field ? fieldWords(field.id).filter((w) => !s.cards[w.id] && !s.known[w.id] && !known.includes(w.zh)) : fresh;
  const targets = shuffle(pool.filter((w) => w.zh.length <= 4)).slice(0, o.length === "short" ? 3 : 5);
  const [min, max] = LENGTH_CHARS[o.length];
  const kind = o.mode === "listen"
    ? "a spoken passage meant to be listened to (a short talk, voicemail, announcement, or a story told aloud): clear, natural spoken style"
    : "a short text to read (story, email, chat log, notice or diary entry)";
  const prompt =
    `Write ${kind} in simplified Chinese for an English-speaking learner at about HSK ${level}. Topic: ${o.topic}.\n` +
    `Length: ${min}–${max} Chinese characters, in 2–5 paragraphs.\n` +
    (sample.length ? `The learner already knows these words; build the text mainly from them and from very common function words (的, 了, 是, 在, 也, 很, 不, 都…):\n${sample.join("、")}\n` : `Use only very common HSK ${level} vocabulary.\n`) +
    (targets.length ? `Also use each of these new words once or twice, in a context that makes the meaning guessable: ${targets.map((w) => `${w.zh} (${w.en.split(";")[0]})`).join("、")}.\n` : "") +
    `Aim for at least 95% of the words being ones the learner knows. Full-width punctuation. Natural, correct mainland Mandarin.\n` +
    `Then write 3 multiple-choice comprehension questions in Chinese, each with 4 options in Chinese and one right answer; vary the right answer's position.\n` +
    `Return JSON only: {"titleZh": ..., "title": English title, "paragraphs": [...], "questions": [{"q": ..., "options": [4 strings], "answer": index 0-3}]}`;
  const out = await chat(cfg, {
    system: "You are an experienced writer of graded readers for learners of Chinese. You follow vocabulary limits carefully. Reply with JSON only.",
    messages: [{ role: "user", content: prompt }],
    effort: "medium", maxTokens: 6000, signal: o.signal,
  });
  const j = parseJson<Partial<Story>>(out);
  const paragraphs = (j?.paragraphs ?? []).filter((p): p is string => typeof p === "string" && p.trim().length > 0).map((p) => p.trim());
  if (!j || !paragraphs.length) throw new Error("The AI's answer didn't contain a usable text. Try again, or try another model.");
  const questions = (j.questions ?? []).filter((q) => q && typeof q.q === "string" && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).slice(0, 4);
  const text = paragraphs.join("");
  const knownSet = new Set((await learnedWords(s)));
  return {
    known0: coverage(paragraphs.join(""), knownSet) ?? undefined,
    id: Date.now().toString(36), created: new Date().toISOString(), mode: o.mode, level, topic: o.topic,
    titleZh: String(j.titleZh ?? "").trim() || "短文", title: String(j.title ?? "").trim() || o.topic,
    paragraphs, questions,
    newWords: targets.filter((w) => text.includes(w.zh)).map((w) => ({ id: w.id, zh: w.zh, py: w.py, en: w.en })),
  };
}
