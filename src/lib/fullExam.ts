"use client";

import { loadLevel, loadSentences, type Word } from "./data";
import { clozeQs, grammarQs, listeningQs, shuffle, vocabQs, type ExamQ } from "./exam";
import { rng } from "./quiz";
import { shuffleOptions } from "./shuffle";
import { tokenize } from "./text";
import { ALL_DIALOGUES } from "@/data/dialogues-all";
import { READINGS } from "@/data/readings";

/**
 * Full-length practice exams modelled on the HSK layout: listening, reading and (from HSK 3)
 * writing, each timed and scored out of 100 like the real test. Question counts and times follow
 * the classic HSK papers; the question types are this app's (it can't reproduce every official
 * format, e.g. picture questions).
 */
export type WriteQ =
  | { id: string; kind: "order"; pieces: string[]; answer: string; en: string; audioId?: string }
  | { id: string; kind: "compose"; word: Word; model?: { zh: string; en: string } };

export type SectionFormat = { n: number; minutes: number };
export type Format = { listening: SectionFormat; reading: SectionFormat; writing?: { order: number; compose: number; minutes: number }; pass: number };

export const FORMATS: Record<number, Format> = {
  1: { listening: { n: 20, minutes: 15 }, reading: { n: 20, minutes: 17 }, pass: 120 },
  2: { listening: { n: 35, minutes: 25 }, reading: { n: 25, minutes: 22 }, pass: 120 },
  3: { listening: { n: 40, minutes: 35 }, reading: { n: 30, minutes: 30 }, writing: { order: 10, compose: 0, minutes: 15 }, pass: 180 },
  4: { listening: { n: 45, minutes: 30 }, reading: { n: 40, minutes: 40 }, writing: { order: 10, compose: 5, minutes: 25 }, pass: 180 },
  5: { listening: { n: 45, minutes: 30 }, reading: { n: 45, minutes: 45 }, writing: { order: 8, compose: 2, minutes: 40 }, pass: 180 },
  6: { listening: { n: 50, minutes: 35 }, reading: { n: 50, minutes: 50 }, writing: { order: 5, compose: 3, minutes: 45 }, pass: 180 },
};

/** dialogues read aloud, then comprehension questions (longer listening, like the real exam's second part) */
function dialogueQs(level: number, n: number, seed: number): ExamQ[] {
  const r = rng(seed);
  const pool = shuffle(ALL_DIALOGUES.filter((d) => Math.abs(d.level - level) <= 1), r);
  const out: ExamQ[] = [];
  for (const d of pool) {
    if (out.length >= n) break;
    const text = d.lines.map((l) => l.zh).join("");
    d.questions.forEach((q, i) => {
      if (out.length >= n) return;
      out.push({
        id: `dl-${d.id}-${i}`, section: "listening", level, prompt: q.q, audio: { text },
        ...shuffleOptions(q.options, q.answer, `dl-${d.id}-${i}`), optionsHan: true,
        explain: `${d.titleZh}`, mistake: { key: `dlg:${d.id}:${i}`, kind: "sentence" },
      });
    });
  }
  return out;
}

/** reading passages at about this level, as many as needed for `n` questions */
function passages(level: number, n: number, seed: number): ExamQ[] {
  const r = rng(seed);
  const pool = shuffle(READINGS.filter((x) => Math.abs(x.level - level) <= 1), r);
  const out: ExamQ[] = [];
  for (const pick of pool) {
    if (out.length >= n) break;
    pick.questions.forEach((q, i) => {
      if (out.length >= n) return;
      out.push({
        id: `p-${pick.id}-${i}`, section: "reading", level, passage: pick.text, prompt: q.q,
        ...shuffleOptions(q.options, q.answer, `p-${pick.id}-${i}`), optionsHan: true,
        mistake: { key: `read:${pick.id}:${i}`, kind: "sentence" },
      });
    });
  }
  return out;
}

export type FullExam = { level: number; listening: ExamQ[]; reading: ExamQ[]; writing: WriteQ[] };

export async function buildFullExam(level: number, seed: number): Promise<FullExam> {
  const f = FORMATS[level];
  const [words, sents] = await Promise.all([loadLevel(level), loadSentences(Math.min(level, 6))]);
  // listening: single sentences, then dialogues from HSK 3 up
  const nDialogue = level >= 3 ? Math.round(f.listening.n * 0.3) : 0;
  const dl = dialogueQs(level, nDialogue, seed + 7);
  const nSent = f.listening.n - dl.length;
  const listening = [...listeningQs(sents, level, Math.ceil(nSent / 2), Math.floor(nSent / 2), seed), ...dl];
  // reading: vocabulary and grammar, gap-filling in real sentences, then passages
  const nPass = level >= 2 ? Math.round(f.reading.n * (level >= 4 ? 0.4 : 0.25)) : 0;
  const nVocab = Math.round(f.reading.n * 0.25), nGram = Math.round(f.reading.n * 0.2);
  const pass = passages(level, nPass, seed + 4);
  const vocab = vocabQs(words, level, nVocab * 2, seed + 1).slice(0, nVocab);
  const gram = grammarQs(level, nGram, seed + 2);
  const cloze = clozeQs(sents, words, level, f.reading.n - pass.length - vocab.length - gram.length + 10, seed + 3);
  const head = [...vocab, ...gram, ...cloze].slice(0, f.reading.n - pass.length);
  const reading = [...head, ...pass].map((q) => ({ ...q, section: q.section === "listening" ? q.section : ("reading" as const), id: `r-${q.id}` }));
  // writing
  const writing: WriteQ[] = [];
  if (f.writing) {
    const r = rng(seed + 9);
    const pick = shuffle(sents.filter((x) => [...x.z].length >= 8 && [...x.z].length <= 22), r);
    for (const s of pick) {
      if (writing.length >= f.writing.order) break;
      const toks = tokenize(s.z).map((t) => t.text).filter((t) => /[一-鿿A-Za-z0-9]/.test(t));
      if (toks.length < 4 || toks.length > 8) continue;
      let pieces = shuffle(toks, r);
      if (pieces.join("") === toks.join("")) pieces = [...pieces.slice(1), pieces[0]];
      writing.push({ id: `wo-${s.id}`, kind: "order", pieces, answer: toks.join(""), en: s.e, audioId: s.id });
    }
    const cands = shuffle(words.filter((w) => [...w.zh].length >= 2 && w.ex.some((e) => e.zh.includes(w.zh))), r).slice(0, f.writing.compose);
    for (const w of cands) {
      const ex = w.ex.find((e) => e.zh.includes(w.zh));
      writing.push({ id: `wc-${w.id}`, kind: "compose", word: w, model: ex ? { zh: ex.zh, en: ex.en } : undefined });
    }
  }
  return { level, listening, reading, writing };
}

/** section score out of 100 (official HSK sections are each worth 100 points) */
export const sectionScore = (right: number, total: number) => (total ? Math.round((right / total) * 100) : 0);
