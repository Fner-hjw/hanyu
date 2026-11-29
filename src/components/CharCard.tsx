"use client";

import { useEffect, useState } from "react";
import { getChars, soundFamily, wordsWith, type CharNode } from "@/lib/charPath";
import type { Word } from "@/lib/data";
import { setNote, useAppState } from "@/lib/store";
import { SpeakButton } from "./Speak";
import { Writer } from "./Writer";

/** one character or component, explained through its parts, with words that use it */
export function CharCard({ node, compact = false, onPart }: { node: CharNode; compact?: boolean; onPart?: (glyph: string) => void }) {
  const s = useAppState();
  const [extra, setExtra] = useState<{ id: string; words: Word[]; family: { glyph: string; py: string }[] } | null>(null);
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const chars = await getChars();
      const words = node.kind === "char" ? await wordsWith(node.glyph, Math.max(2, node.level)).catch(() => []) : [];
      // a component that is a sound hint: show its family; a character: show the families of its parts
      const fam = node.kind === "comp" ? soundFamily(node.glyph, chars) : node.parts.map((p) => soundFamily(p.glyph, chars)).find((f) => f.some((x) => x.glyph === node.glyph) && f.length >= 3) ?? [];
      if (live) setExtra({ id: node.id, words, family: fam });
    })();
    return () => { live = false; };
  }, [node]);
  const ex = extra?.id === node.id ? extra : null;
  const note = draft?.id === node.id ? draft.text : (s.notes[node.id] ?? "");
  const size = typeof window !== "undefined" ? Math.min(compact ? 140 : 180, window.innerWidth - 120) : 160;

  return (
    <div className={`grid gap-4 ${compact ? "" : "sm:grid-cols-[auto_minmax(0,1fr)]"}`}>
      <div className="flex flex-col items-center gap-2">
        {node.kind === "char" && !compact ? <Writer key={node.glyph} ch={node.glyph} mode="watch" size={size} /> : <div className="hanzi text-8xl leading-none">{node.glyph}</div>}
        <div className="flex items-center gap-2 text-xl text-accent">{node.py}{node.kind === "char" && <SpeakButton text={node.glyph} size="sm" rate={0.7} />}</div>
        {node.kind === "comp" && <span className="text-xs text-muted">component</span>}
      </div>
      <div className="min-w-0 space-y-3">
        <div className="text-lg font-semibold">{node.meaning}</div>
        {node.parts.length > 0 && (
          <div>
            <div className="eyebrow mb-1">Built from</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {node.parts.map((p, i) => (
                <span key={p.glyph} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-muted">+</span>}
                  <button type="button" disabled={!onPart} onClick={() => onPart?.(p.glyph)} className="rounded-lg border border-line bg-card px-2 py-1 text-left enabled:hover:border-accent">
                    <span className="hanzi text-2xl">{p.glyph}</span> <span className="text-xs text-muted">{p.meaning}</span>
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
        {ex && ex.family.length > 0 && (
          <div>
            <div className="eyebrow mb-1">Sounds alike, shares a part</div>
            <div className="flex flex-wrap gap-1.5">{ex.family.map((f) => <span key={f.glyph} className="rounded-lg bg-card2 px-2 py-0.5"><span className="hanzi text-lg">{f.glyph}</span> <span className="text-xs text-muted">{f.py}</span></span>)}</div>
          </div>
        )}
        {ex && ex.words.length > 0 && (
          <div>
            <div className="eyebrow mb-1">In words</div>
            <ul className="space-y-0.5">
              {ex.words.map((w) => <li key={w.id} className="flex items-center gap-2 text-sm"><SpeakButton text={w.zh} size="sm" rate={0.8} /><span className="hanzi text-lg">{w.zh}</span><span className="text-accent">{w.py}</span><span className="truncate text-muted">{w.en.split(";")[0]}</span></li>)}
            </ul>
          </div>
        )}
        {!compact && (
          <label className="block">
            <span className="eyebrow">Your memory hook</span>
            <input className="input mt-1 text-sm" value={note} placeholder={node.parts.length ? `e.g. a picture linking ${node.parts.map((p) => p.glyph).join(" and ")} to “${node.meaning.split(";")[0]}”` : "A picture or story that makes it stick"}
              onChange={(e) => setDraft({ id: node.id, text: e.target.value })} onBlur={() => draft?.id === node.id && setNote(node.id, draft.text)} />
          </label>
        )}
        {compact && s.notes[node.id] && <p className="text-sm"><span className="text-muted">Your hook:</span> {s.notes[node.id]}</p>}
      </div>
    </div>
  );
}
