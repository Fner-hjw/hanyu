"use client";

import { loadChars, loadSentences, type CharInfo, type Sentence, type Word } from "./data";
import { resolveIds } from "./resolve";
import type { AppState, Fix } from "./store";
import { ALL_GRAMMAR } from "@/data/grammar-all";
import { ALL_DIALOGUES } from "@/data/dialogues-all";
import { READINGS } from "@/data/readings";
import { PHRASES } from "@/data/toolkit";
import type { GrammarPoint } from "@/data/types";
import { CONFUSABLES } from "@/data/confusables";
import { toPinyin } from "./text";
import { componentInfo, nodeFor, type CharNode } from "./charPath";
import { COMPONENTS } from "@/data/components";

/** four meanings to choose from: the right one plus three from similar items */
function glyphOptions(node: CharNode, chars: Record<string, CharInfo>): { options: string[]; answer: number } {
  const pool = node.kind === "comp"
    ? Object.keys(COMPONENTS).map((p) => componentInfo(p)?.meaning ?? "")
    : Object.values(chars).filter((v) => Math.abs(v[0] - node.level) <= 1).map((v) => v[2].split(";")[0].trim());
  const others = [...new Set(pool.filter((m) => m && m !== node.meaning && !node.meaning.includes(m)))].sort(() => Math.random() - 0.5).slice(0, 3);
  const options = [...others, node.meaning].sort(() => Math.random() - 0.5);
  return { options, answer: options.indexOf(node.meaning) };
}

/** Something reviewable behind a practice-card key (see the card id scheme in store.ts). */
export type Item =
  | { key: string; type: "listen"; zh: string; en: string; py?: string; audio?: string; source: string }
  | { key: string; type: "speak"; zh: string; en: string; audio?: string; source: string }
  | { key: string; type: "build"; zh: string; en: string; audio?: string }
  | { key: string; type: "choice"; prompt: string; options: string[]; answer: number; why?: string; context?: string[]; source: string; href?: string }
  | { key: string; type: "char"; ch: string; info?: CharInfo; words: Word[] }
  | { key: string; type: "fix"; fix: Fix }
  | { key: string; type: "conf"; a: Word; b: Word }
  | { key: string; type: "pattern"; g: GrammarPoint }
  | { key: string; type: "ime"; word: Word }
  | { key: string; type: "tone"; zh: string; py: string }
  | { key: string; type: "glyph"; node: CharNode; options: string[]; answer: number }
  | { key: string; type: "phrase"; zh: string; en: string; note?: string; situation: string };

export const ITEM_LABEL: Record<Item["type"], string> = {
  listen: "Listening", speak: "Speaking", build: "Sentence building", choice: "Question", char: "Writing",
  fix: "Your correction", conf: "Look-alikes", pattern: "Grammar pattern", ime: "Typing", tone: "Tones", glyph: "Characters", phrase: "Work phrase",
};

const sentenceLevel = (id: string) => Number(/^hsk(\d)/.exec(id)?.[1] ?? 0);
async function sentenceById(id: string): Promise<Sentence | undefined> {
  const l = sentenceLevel(id);
  return l ? (await loadSentences(l).catch(() => [])).find((s) => s.id === id) : undefined;
}

/** Resolve practice-card keys into items, in the order given. Keys that no longer resolve are skipped. */
export async function resolveItems(keys: string[], s: AppState): Promise<Item[]> {
  // words needed by char / conf items, resolved in one go
  const confIds = [...keys.filter((k) => k.startsWith("conf:")).flatMap((k) => k.slice(5).split("|")), ...keys.filter((k) => k.startsWith("ime:")).map((k) => k.slice(4))];
  const words = new Map((await resolveIds([...new Set(confIds)], s)).map((w) => [w.id, w]));
  const needChars = keys.some((k) => k.startsWith("char:") || k.startsWith("ch:") || k.startsWith("cp:"));
  const chars = needChars ? await loadChars().catch(() => ({}) as Record<string, CharInfo>) : {};
  const out: Item[] = [];
  for (const key of keys) {
    const [kind, a, b, c] = key.split(":");
    if (kind === "listen") {
      const x = await sentenceById(a);
      if (x) out.push({ key, type: "listen", zh: x.z, en: x.e, py: x.p, audio: x.id, source: "Listening" });
    } else if (kind === "build") {
      const x = await sentenceById(a);
      if (x) out.push({ key, type: "build", zh: x.z, en: x.e, audio: x.id });
    } else if (kind === "speak") {
      if (a === "s") { const x = await sentenceById(b); if (x) out.push({ key, type: "speak", zh: x.z, en: x.e, audio: x.id, source: "Speaking" }); }
      else if (a === "p") { const p = PHRASES.find((g) => g.id === b)?.phrases[+c]; if (p) out.push({ key, type: "speak", zh: p.zh, en: p.en, source: "Work phrase" }); }
      else if (a === "d") { const l = ALL_DIALOGUES.find((d) => d.id === b)?.lines[+c]; if (l) out.push({ key, type: "speak", zh: l.zh, en: l.en, source: "Dialogue role-play" }); }
    } else if (kind === "grammar") {
      const g = ALL_GRAMMAR.find((x) => x.id === a); const x = g?.exercises[+b];
      if (g && x) out.push({ key, type: "choice", prompt: x.prompt.replace(/___/g, "＿＿"), options: x.options, answer: x.answer, why: x.why, source: `Grammar · ${g.pattern}`, href: "/grammar" });
    } else if (kind === "gp") {
      const g = ALL_GRAMMAR.find((x) => x.id === a);
      if (g) out.push({ key, type: "pattern", g });
    } else if (kind === "read") {
      const r = READINGS.find((x) => x.id === a); const q = r?.questions[+b];
      if (r && q) out.push({ key, type: "choice", prompt: q.q, options: q.options, answer: q.answer, context: r.text.split(/\n+/), source: `Reading · ${r.titleZh}`, href: "/reader" });
    } else if (kind === "dlg") {
      const d = ALL_DIALOGUES.find((x) => x.id === a); const q = d?.questions[+b];
      if (d && q) out.push({ key, type: "choice", prompt: q.q, options: q.options, answer: q.answer, context: d.lines.map((l) => `${l.who}：${l.zh}`), source: `Dialogue · ${d.titleZh}`, href: `/dialogues/${a}` });
    } else if (kind === "char" && a) {
      out.push({ key, type: "char", ch: a, info: chars[a], words: [] });
    } else if (kind === "cs") {
      const set = CONFUSABLES.find((x) => x.id === a); const d = set?.drills[+b];
      if (set && d) out.push({ key, type: "choice", prompt: d.prompt, options: set.items.map((i) => i.zh), answer: set.items.findIndex((i) => i.zh === d.answer), why: `${d.en} ${d.why}`, source: `Look-alikes · ${set.title}`, href: "/confusables" });
    } else if (kind === "ime") {
      const w = words.get(key.slice(4));
      if (w) out.push({ key, type: "ime", word: w });
    } else if ((kind === "ch" || kind === "cp") && a) {
      const node = nodeFor(a, chars, kind === "cp" ? "comp" : "char");
      if (node) out.push({ key, type: "glyph", node, ...glyphOptions(node, chars) });
    } else if (kind === "ph") {
      const g = PHRASES.find((x) => x.id === a); const p = g?.phrases[+b];
      if (g && p) out.push({ key, type: "phrase", zh: p.zh, en: p.en, note: p.note, situation: g.situation });
    } else if (kind === "tone") {
      const zh = key.slice(5);
      if (zh) out.push({ key, type: "tone", zh, py: toPinyin(zh) });
    } else if (kind === "fix") {
      const f = s.fixes[key];
      if (f) out.push({ key, type: "fix", fix: f });
    } else if (kind === "conf") {
      const [x, y] = key.slice(5).split("|").map((id) => words.get(id));
      if (x && y) out.push({ key, type: "conf", a: x, b: y });
    }
  }
  return out;
}
