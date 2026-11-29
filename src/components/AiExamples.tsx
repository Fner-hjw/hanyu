"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Bot, Square } from "lucide-react";
import { AiError, chat, parseJson, useAiConfig } from "@/lib/ai";
import { toPinyin } from "@/lib/text";
import type { Word } from "@/lib/data";
import { SpeakButton } from "./Speak";

type Ex = { zh: string; en: string };
const KEY = "hanyu:ai-examples";
/** cached per device, so a word's generated examples are only asked for once */
function readCache(): Record<string, Ex[]> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
function writeCache(id: string, ex: Ex[]) {
  try {
    const c = readCache();
    c[id] = ex;
    const keys = Object.keys(c);
    for (const k of keys.slice(0, Math.max(0, keys.length - 500))) delete c[k]; // keep the newest 500 words
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch { /* storage full or blocked */ }
}

/**
 * "More examples": a few extra sentences for a word, written by the learner's connected AI.
 * Labelled as AI-written, since they haven't been reviewed like the built-in examples.
 */
export function AiExamples({ word, have }: { word: Word; have: number }) {
  const cfg = useAiConfig();
  const [ex, setEx] = useState<{ id: string; list: Ex[] } | null>(() => {
    const c = typeof window !== "undefined" ? readCache()[word.id] : undefined;
    return c ? { id: word.id, list: c } : null;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const list = ex?.id === word.id ? ex.list : null;

  const ask = async () => {
    if (!cfg) return;
    setBusy(true); setErr(null);
    abort.current = new AbortController();
    const level = word.level >= 1 && word.level <= 7 ? (word.level === 7 ? "HSK 7–9" : `HSK ${word.level}`) : "intermediate";
    try {
      const out = await chat(cfg, {
        system: "You write example sentences for Chinese learners. Natural, everyday mainland Mandarin, simplified characters, full-width punctuation. Reply with JSON only.",
        messages: [{ role: "user", content:
          `Word: ${word.zh} (${word.py}): ${word.en}\nLevel: ${level}\n` +
          `Write 3 short example sentences (8–20 characters) that use this exact word in its most common senses, in different situations (at least one at work). ` +
          `Use simpler words than the target where you can. Return [{"zh": ..., "en": natural English translation}].` }],
        effort: "low", maxTokens: 1500, signal: abort.current.signal,
      });
      const j = parseJson<Ex[]>(out);
      const good = (Array.isArray(j) ? j : []).filter((e) => e && typeof e.zh === "string" && e.zh.includes(word.zh) && typeof e.en === "string").slice(0, 3);
      if (!good.length) throw new Error("The AI's answer didn't contain usable sentences. Try again.");
      setEx({ id: word.id, list: good });
      writeCache(word.id, good);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErr(e instanceof AiError ? e.message : String(e instanceof Error ? e.message : e));
    }
    setBusy(false);
  };

  if (list) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs text-muted"><Bot size={13} /> Written by your AI; not reviewed</div>
        {list.map((e) => (
          <div key={e.zh} className="card-flat flex items-start gap-3 p-3">
            <SpeakButton text={e.zh} size="sm" className="mt-0.5" />
            <div className="min-w-0"><div className="han text-[1.05rem]">{e.zh}</div><div className="text-xs text-muted">{toPinyin(e.zh)}</div><div className="text-sm text-muted">{e.en}</div></div>
          </div>
        ))}
      </div>
    );
  }
  if (!cfg) {
    return have < 2 ? <p className="text-xs text-muted"><Bot size={13} className="mr-1 inline" /><Link href="/account" className="font-semibold text-accent">Connect your AI</Link> to get more example sentences for any word.</p> : null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {busy
        ? <><span className="text-muted">Writing examples…</span><button className="btn btn-sm" onClick={() => abort.current?.abort()}><Square size={12} /> Stop</button></>
        : <button className="btn btn-sm" onClick={() => void ask()}><Bot size={14} /> More examples</button>}
      {err && <span className="text-accent">{err}</span>}
    </div>
  );
}
