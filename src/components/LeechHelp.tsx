"use client";

import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { loadChars, loadSentences, sentenceAudio, type CharInfo, type Example, type Word } from "@/lib/data";
import { setNote, useAppState } from "@/lib/store";
import { SpeakButton } from "./Speak";
import { AiExamples } from "./AiExamples";

type Help = { parts: { ch: string; info?: CharInfo }[]; lookalikes: { ch: string; py: string; en: string }[]; more: Example[] };

const HAN = /[一-鿿]/;
const partsOf = (i?: CharInfo) => (i ? [i[5], i[6]].filter((p) => p && HAN.test(p)) : []);

async function buildHelp(word: Word): Promise<Help> {
  const chars = await loadChars().catch(() => ({}) as Record<string, CharInfo>);
  const own = [...new Set([...word.zh])].filter((c) => HAN.test(c));
  const parts = own.map((ch) => ({ ch, info: chars[ch] }));
  // characters that share a building block with one of this word's characters: the usual source of mix-ups
  const blocks = new Set(own.flatMap((c) => partsOf(chars[c])));
  const lookalikes: Help["lookalikes"] = [];
  if (blocks.size) {
    for (const [ch, info] of Object.entries(chars)) {
      if (own.includes(ch) || info[0] > Math.max(3, word.level + 1)) continue;
      if (partsOf(info).some((p) => blocks.has(p))) lookalikes.push({ ch, py: info[1], en: info[2].split(";")[0] });
      if (lookalikes.length >= 6) break;
    }
  }
  const more: Example[] = [...word.ex];
  if (word.level >= 1 && word.level <= 6) {
    const sents = await loadSentences(word.level).catch(() => []);
    for (const x of sents) {
      if (more.length >= 4) break;
      if (x.z.includes(word.zh) && !more.some((e) => e.zh === x.z)) more.push({ id: x.id, zh: x.z, py: x.p, en: x.e });
    }
  }
  return { parts, lookalikes, more: more.slice(0, 4) };
}

/**
 * Shown on the back of a card the learner keeps forgetting: the word's building blocks,
 * characters that look alike, more example sentences, and a place to write a memory hook.
 */
export function LeechHelp({ word }: { word: Word }) {
  const s = useAppState();
  const [help, setHelp] = useState<{ id: string; h: Help } | null>(null);
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const text = draft?.id === word.id ? draft.text : (s.notes[word.id] ?? "");

  useEffect(() => {
    let live = true;
    buildHelp(word).then((h) => live && setHelp({ id: word.id, h }));
    return () => { live = false; };
  }, [word]);
  const h = help?.id === word.id ? help.h : null;

  return (
    <div className="mx-auto mt-4 max-w-md rounded-xl border border-accent/30 bg-accent-soft/40 p-3 text-left text-sm" onClick={(e) => e.stopPropagation()}>
      <div className="mb-2 flex items-center gap-1.5 font-semibold"><Lightbulb size={15} className="text-accent" /> This one keeps slipping: try a new angle</div>
      {h && h.parts.some((p) => p.info) && (
        <div className="mb-2">
          <div className="eyebrow mb-1">Building blocks</div>
          <ul className="space-y-0.5">
            {h.parts.map(({ ch, info }) => (
              <li key={ch}>
                <span className="hanzi text-lg">{ch}</span> <span className="text-accent">{info?.[1]}</span> <span className="text-muted">{info?.[2].split(";")[0]}</span>
                {partsOf(info).length > 0 && <span className="text-muted"> = <span className="hanzi text-fg">{partsOf(info).join(" + ")}</span></span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {h && h.lookalikes.length > 0 && (
        <div className="mb-2">
          <div className="eyebrow mb-1">Don&apos;t confuse with</div>
          <div className="flex flex-wrap gap-1.5">
            {h.lookalikes.map((l) => <span key={l.ch} className="rounded-lg bg-card px-2 py-0.5" title={l.en}><span className="hanzi text-base">{l.ch}</span> <span className="text-xs text-muted">{l.py} · {l.en}</span></span>)}
          </div>
        </div>
      )}
      {h && h.more.length > 1 && (
        <div className="mb-2">
          <div className="eyebrow mb-1">More examples</div>
          <ul className="space-y-1.5">
            {h.more.slice(1).map((e) => (
              <li key={e.zh} className="flex items-start gap-2">
                <SpeakButton text={e.zh} src={e.id ? sentenceAudio(e.id) : undefined} size="sm" />
                <span><span className="han">{e.zh}</span><span className="block text-xs text-muted">{e.en}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {h && h.more.length < 3 && <div className="mb-2"><AiExamples key={word.id} word={word} have={h.more.length} /></div>}
      <label className="block">
        <span className="eyebrow">Your memory hook</span>
        <textarea className="input mt-1 min-h-16 text-sm" value={text} placeholder="A picture, a story, a sound-alike… whatever makes it stick"
          onChange={(e) => setDraft({ id: word.id, text: e.target.value })} onBlur={() => draft?.id === word.id && setNote(word.id, draft.text)} />
      </label>
    </div>
  );
}
