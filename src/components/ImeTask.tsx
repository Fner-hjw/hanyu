"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { candidatesFor, cleanTyped, keyOf, type Candidate, type ImeIndex } from "@/lib/ime";
import type { Word } from "@/lib/data";
import { SpeakButton } from "./Speak";

/**
 * One input-method task: see a sentence with a gap (or just the meaning), type the word's pinyin
 * without tones, then pick the right characters from the candidate list (1–9 or click).
 * `onDone(pct, picked)` fires once the learner moves on.
 */
export function ImeTask({ word, idx, onDone }: { word: Word; idx: ImeIndex; onDone: (pct: number, picked: Candidate | null) => void }) {
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ex = useMemo(() => word.ex.find((e) => e.zh.includes(word.zh)), [word]);
  const cands = useMemo(() => candidatesFor(idx, typed), [idx, typed]);
  const target = keyOf(word.py);
  const done = picked !== null || gaveUp;
  const ok = picked?.zh === word.zh;
  useEffect(() => { input.current?.focus(); }, [word]);

  const choose = (c: Candidate) => { if (!done) setPicked(c); };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (done) { if (e.key === "Enter") { e.preventDefault(); onDone(ok ? 100 : 0, picked); } return; }
    if (/^[1-9]$/.test(e.key) && cands[+e.key - 1]) { e.preventDefault(); choose(cands[+e.key - 1]); }
    else if ((e.key === " " || e.key === "Enter") && cands[0]) { e.preventDefault(); choose(cands[0]); }
  };
  const k = cleanTyped(typed);
  const hint = !k ? "Type the pinyin without tones (v for ü), then pick the characters"
    : cands.length ? "Pick with 1–9, Space for the first, or click"
    : target.startsWith(k) ? "Keep typing…" : "No word is spelled like that: check the spelling";

  return (
    <div>
      {ex ? (
        <div className="text-center">
          <div className="han text-2xl leading-relaxed">{ex.zh.split(word.zh).map((part, i, a) => (
            <span key={i}>{part}{i < a.length - 1 && <span className={`mx-0.5 inline-block min-w-[2.2em] border-b-2 ${done ? (ok ? "border-good text-good" : "border-accent text-accent") : "border-accent"}`}>{done ? (picked?.zh ?? "") : "\u00a0"}</span>}</span>
          ))}</div>
          <div className="mt-1 text-sm text-muted">{ex.en}</div>
          <div className="mt-1 text-xs text-muted">The gap: {word.en.split(";")[0]}</div>
        </div>
      ) : (
        <div className="text-center"><div className="text-xl font-semibold">{word.en.split(";").slice(0, 2).join("; ")}</div><div className="text-xs text-muted">Type this word</div></div>
      )}

      <div className="mx-auto mt-5 max-w-sm">
        <input ref={input} className="input text-center text-lg" value={typed} disabled={done} onChange={(e) => setTyped(e.target.value)} onKeyDown={onKey}
          placeholder="pinyin, e.g. yinhang" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="Type the pinyin" />
        {!done && <div className="mt-1 text-center text-[0.7rem] text-muted">{hint}</div>}
        {!done && cands.length > 0 && (
          <ol className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Candidates">
            {cands.map((c, i) => (
              <li key={c.zh}>
                <button className="rounded-lg border border-line bg-card px-2.5 py-1.5 hover:border-accent" onClick={() => choose(c)}>
                  <span className="mr-1 text-xs text-muted">{i + 1}</span><span className="han text-xl">{c.zh}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {!done && <div className="mt-3 text-center"><button className="text-xs text-muted underline" onClick={() => setGaveUp(true)}>Show me</button></div>}
      </div>

      {done && (
        <div className="pop mt-4 text-center">
          <div className={`text-sm font-semibold ${ok ? "text-good" : "text-accent"}`}>
            {ok ? "✓ Correct" : picked ? `✗ ${picked.zh} (${picked.py}) means “${picked.en.split(";")[0]}”` : "Here it is"}
          </div>
          <div className="mt-2 flex items-center justify-center gap-2"><span className="hanzi text-3xl">{word.zh}</span><span className="text-accent">{word.py}</span><SpeakButton text={word.zh} size="sm" /></div>
          {!ok && k !== target && <div className="mt-1 text-xs text-muted">Typed as <b className="text-fg">{target}</b></div>}
          <button className="btn btn-primary mt-4 w-full py-3" onClick={() => onDone(ok ? 100 : 0, picked)} autoFocus>Next <ArrowRight size={16} /></button>
        </div>
      )}
    </div>
  );
}
