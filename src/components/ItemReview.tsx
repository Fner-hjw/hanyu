"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Mic, RotateCcw, Square, Volume2, X } from "lucide-react";
import type { Item } from "@/lib/items";
import { ITEM_LABEL } from "@/lib/items";
import { sentenceAudio } from "@/lib/data";
import { playUrl, speak, stopAll } from "@/lib/audio";
import { compareHanzi, type Compared } from "@/lib/compare";
import { shuffleOptions } from "@/lib/shuffle";
import { recognitionSupported, useRecognizer } from "@/lib/speech";
import { tokenize, toPinyin } from "@/lib/text";
import { Badge } from "./ui";
import { Marked } from "./Marked";
import { SpeakButton } from "./Speak";
import { Writer } from "./Writer";
import { ImeTask } from "./ImeTask";
import { SayTones } from "./SayTones";
import { CharCard } from "./CharCard";
import { ToneFeedback } from "./ToneFeedback";
import { pitchSupported, usePitchCapture } from "@/lib/toneCapture";
import { scoreTones, speakerRef, updateSpeakerRef, type ToneResult } from "@/lib/tones";
import { getImeIndex, type ImeIndex } from "@/lib/ime";

/** self-grading choices; the score feeds `recordResult` (below 60 = missed) */
const SELF: [label: string, pct: number, tone: string][] = [["Missed it", 30, "hover:border-accent"], ["Shaky", 70, "hover:border-gold"], ["Got it", 95, "hover:border-good"]];

const dayNumber = () => Math.floor(Date.now() / 86400000);

function play(zh: string, audio?: string, slow = false) {
  stopAll();
  return audio ? playUrl(sentenceAudio(audio, slow), zh) : speak(zh, slow ? 0.65 : 0.85);
}

function SelfGrade({ onGrade }: { onGrade: (pct: number) => void }) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      {SELF.map(([label, pct, tone]) => (
        <button key={label} className={`rounded-2xl border border-line bg-card py-3 font-semibold transition-colors ${tone}`} onClick={() => onGrade(pct)}>{label}</button>
      ))}
    </div>
  );
}

function Next({ ok, onNext, children }: { ok: boolean; onNext: () => void; children?: React.ReactNode }) {
  return (
    <div className="pop mt-4">
      <div className={`mb-3 text-sm font-semibold ${ok ? "text-good" : "text-accent"}`}>{ok ? "✓ Correct" : "✗ Not quite: it will come back soon"}</div>
      {children}
      <button className="btn btn-primary mt-3 w-full py-3" onClick={onNext} autoFocus>Next <ArrowRight size={16} /></button>
    </div>
  );
}

/**
 * Review one practice item. `onDone(pct)` is called once with a 0–100 score; the caller records it.
 * Keyed by item.key from the parent so state resets per item.
 */
export function ItemReview({ item, onDone }: { item: Item; onDone: (pct: number) => void }) {
  return (
    <div className="card p-6 sm:p-8">
      <div className="mb-4 flex items-center gap-2"><Badge tone="sky">{ITEM_LABEL[item.type]}</Badge>{"source" in item && item.source !== ITEM_LABEL[item.type] && <span className="text-xs text-muted">{item.source}</span>}</div>
      {item.type === "listen" && <ListenItem item={item} onDone={onDone} />}
      {item.type === "speak" && <SpeakItem item={item} onDone={onDone} />}
      {item.type === "build" && <BuildItem item={item} onDone={onDone} />}
      {item.type === "choice" && <ChoiceItem item={item} onDone={onDone} />}
      {item.type === "pattern" && <PatternItem item={item} onDone={onDone} />}
      {item.type === "char" && <CharItem item={item} onDone={onDone} />}
      {item.type === "fix" && <FixItem item={item} onDone={onDone} />}
      {item.type === "conf" && <ConfItem item={item} onDone={onDone} />}
      {item.type === "ime" && <ImeItem item={item} onDone={onDone} />}
      {item.type === "glyph" && <GlyphItem item={item} onDone={onDone} />}
      {item.type === "phrase" && <PhraseItem item={item} onDone={onDone} />}
      {item.type === "tone" && <SayTones zh={item.zh} py={item.py} onNext={(score) => onDone(score ?? 65)} />}
    </div>
  );
}

type P<T extends Item["type"]> = { item: Extract<Item, { type: T }>; onDone: (pct: number) => void };

function ListenItem({ item, onDone }: P<"listen">) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => void play(item.zh, item.audio), 250); return () => { clearTimeout(t); stopAll(); }; }, [item]);
  return (
    <div className="text-center">
      <p className="text-sm text-muted">Listen and try to understand the whole sentence.</p>
      <div className="mt-4 flex justify-center gap-2">
        <button className="btn" onClick={() => void play(item.zh, item.audio)}><Volume2 size={16} /> Play</button>
        <button className="btn" onClick={() => void play(item.zh, item.audio, true)}>Slow</button>
      </div>
      {shown ? (
        <div className="pop mt-5 border-t border-line pt-5">
          <div className="han text-2xl">{item.zh}</div>
          {item.py && <div className="mt-1 text-sm text-muted">{item.py}</div>}
          <div className="mt-1">{item.en}</div>
          <SelfGrade onGrade={onDone} />
        </div>
      ) : <button className="btn btn-primary mt-5 w-full py-3" onClick={() => setShown(true)}>Show the sentence</button>}
    </div>
  );
}

function SpeakItem({ item, onDone }: P<"speak">) {
  const rec = useRecognizer();
  const pitch = usePitchCapture();
  const { active: pitchActive, stop: stopPitch } = pitch;
  const [tones, setTones] = useState<ToneResult | null>(null);
  const [result, setResult] = useState<Compared | null>(null);
  const [shown, setShown] = useState(false);
  const scored = useRef<string[] | null>(null);
  const canMic = typeof window !== "undefined" && recognitionSupported();
  useEffect(() => {
    if (rec.listening || !rec.alternatives.length || scored.current === rec.alternatives) return;
    const alts = rec.alternatives;
    const best = alts.map((a) => compareHanzi(item.zh, a)).sort((x, y) => y.score - x.score)[0];
    const frames = stopPitch();
    const tr = frames.length ? scoreTones(frames, item.zh, { ref: speakerRef() }) : null;
    if (tr) updateSpeakerRef(tr.median);
    const t = setTimeout(() => { scored.current = alts; setResult(best); setTones(tr); setShown(true); }, 0);
    return () => clearTimeout(t);
  }, [rec.listening, rec.alternatives, item, stopPitch]);
  useEffect(() => { if (!rec.listening && pitchActive && !rec.alternatives.length) { const t = setTimeout(stopPitch, 300); return () => clearTimeout(t); } }, [rec.listening, rec.alternatives, pitchActive, stopPitch]);
  // recognition forgives tones, so the tone check counts for 30% when there is one
  const total = result ? (tones?.score != null ? Math.round(result.score * 0.7 + tones.score * 0.3) : result.score) : 0;
  return (
    <div className="text-center">
      <div className="text-xl font-semibold">{item.en}</div>
      <p className="mt-1 text-sm text-muted">Say it in Chinese{canMic ? "; tap the mic" : " out loud"}, then compare with the model.</p>
      {shown && (result ? <div className="mt-4"><Marked result={result} /></div> : <div className="han pop mt-4 text-2xl">{item.zh}</div>)}
      {tones && <div className="mt-3"><ToneFeedback result={tones} compact /></div>}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button className="btn" onClick={() => { setShown(true); void play(item.zh, item.audio); }}><Volume2 size={16} /> Model</button>
        {canMic && (rec.listening
          ? <button className="btn btn-primary h-14 w-14 animate-pulse rounded-full p-0" onClick={rec.stop} aria-label="Stop listening"><Square size={20} /></button>
          : <button className="btn btn-primary h-14 w-14 rounded-full p-0" onClick={() => { stopAll(); setResult(null); setTones(null); rec.reset(); rec.start({ target: item.zh }); if (pitchSupported()) void pitch.start(); }} aria-label="Speak"><Mic size={22} /></button>)}
      </div>
      {rec.error && <p className="mt-2 text-sm text-accent">{rec.error}</p>}
      {result ? (
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn" onClick={() => { setResult(null); setTones(null); rec.reset(); }}><RotateCcw size={15} /> Try again</button>
          <button className="btn btn-primary" onClick={() => onDone(total)}>Score {total}% <ArrowRight size={15} /></button>
        </div>
      ) : shown && <SelfGrade onGrade={onDone} />}
      {!shown && <button className="btn mt-4 w-full py-3" onClick={() => setShown(true)}>Show the Chinese</button>}
    </div>
  );
}

function BuildItem({ item, onDone }: P<"build">) {
  const pieces = useMemo(() => {
    const toks = tokenize(item.zh).map((t) => t.text).filter((t) => /[一-鿿A-Za-z0-9]/.test(t));
    const sh = shuffleOptions(toks, 0, item.key).options;
    return sh.join("") === toks.join("") && sh.length > 1 ? [...sh.slice(1), sh[0]] : sh;
  }, [item]);
  const target = useMemo(() => item.zh.replace(/[^一-鿿A-Za-z0-9]/g, ""), [item]);
  const [picked, setPicked] = useState<number[]>([]);
  const [done, setDone] = useState<boolean | null>(null);
  const built = picked.map((i) => pieces[i]).join("");
  useEffect(() => {
    if (picked.length === pieces.length && done === null) { const t = setTimeout(() => setDone(built === target), 0); return () => clearTimeout(t); }
  }, [picked, pieces, built, target, done]);
  return (
    <div>
      <div className="text-center text-xl font-semibold">{item.en}</div>
      <p className="mt-1 text-center text-sm text-muted">Tap the pieces in the right order.</p>
      <div className="han mt-4 min-h-12 rounded-xl bg-card2 p-3 text-center text-2xl">{built || <span className="text-base text-muted">…</span>}</div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {pieces.map((p, i) => <button key={i} className="opt han px-3 text-xl" disabled={picked.includes(i) || done !== null} onClick={() => setPicked([...picked, i])}>{p}</button>)}
      </div>
      {done === null && picked.length > 0 && <div className="mt-3 text-center"><button className="btn btn-sm" onClick={() => setPicked(picked.slice(0, -1))}>Undo</button></div>}
      {done !== null && (
        <Next ok={done} onNext={() => onDone(done ? 100 : 30)}>
          <div className="flex items-center gap-2"><SpeakButton text={item.zh} src={item.audio ? sentenceAudio(item.audio) : undefined} size="sm" /><span className="han text-xl">{item.zh}</span></div>
        </Next>
      )}
    </div>
  );
}

function Choice({ k, prompt, options, answer, why, onDone, children }: { k: string; prompt: string; options: string[]; answer: number; why?: string; onDone: (pct: number) => void; children?: React.ReactNode }) {
  const sh = useMemo(() => shuffleOptions(options, answer, k), [options, answer, k]);
  const [p, setP] = useState<number | null>(null);
  return (
    <div>
      {children}
      <div className="han mb-4 text-xl">{prompt}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {sh.options.map((o, i) => (
          <button key={i} className="opt han" disabled={p !== null} data-state={p === null ? undefined : i === sh.answer ? "right" : i === p ? "wrong" : undefined} onClick={() => setP(i)}>
            <span className="flex items-center justify-between gap-2">{o}{p !== null && i === sh.answer && <Check size={16} className="text-good" />}{p === i && i !== sh.answer && <X size={16} className="text-accent" />}</span>
          </button>
        ))}
      </div>
      {p !== null && <Next ok={p === sh.answer} onNext={() => onDone(p === sh.answer ? 100 : 20)}>{why && <p className="text-sm">{why}</p>}</Next>}
    </div>
  );
}

function ChoiceItem({ item, onDone }: P<"choice">) {
  return (
    <Choice k={item.key} prompt={item.prompt} options={item.options} answer={item.answer} why={item.why} onDone={onDone}>
      {item.context && (
        <details className="card-flat mb-4 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Show the text</summary>
          <div className="han mt-2 space-y-1.5 text-base">{item.context.map((l, i) => <p key={i}>{l}</p>)}</div>
        </details>
      )}
      {item.href && <Link href={item.href} className="mb-2 inline-block text-xs text-accent">open the lesson →</Link>}
    </Choice>
  );
}

function PatternItem({ item, onDone }: P<"pattern">) {
  const g = item.g;
  // a different drill from the pattern each day
  const [n] = useState(() => dayNumber() % Math.max(1, g.exercises.length));
  const x = g.exercises[n];
  const [hint, setHint] = useState(false);
  if (!x) return null;
  return (
    <Choice k={`${item.key}:${n}`} prompt={x.prompt.replace(/___/g, "＿＿")} options={x.options} answer={x.answer} why={x.why} onDone={onDone}>
      <div className="mb-3"><span className="han text-xl font-semibold">{g.pattern}</span> <span className="text-sm text-muted">· {g.title}</span></div>
      {hint ? <p className="pop mb-3 text-sm text-muted">{g.explain}</p> : <button className="mb-3 text-sm text-accent" onClick={() => setHint(true)}>Remind me how it works</button>}
    </Choice>
  );
}

function CharItem({ item, onDone }: P<"char">) {
  const [last, setLast] = useState<number | null>(null);
  const size = typeof window !== "undefined" ? Math.min(260, window.innerWidth - 96) : 260;
  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-sm text-muted">Write this character from memory.</p>
      <div className="mt-2 text-xl text-accent">{item.info?.[1] ?? ""}</div>
      <div className="text-muted">{item.info?.[2].split(";").slice(0, 2).join("; ")}</div>
      <div className="mt-3"><Writer ch={item.ch} mode="recall" size={size} onDone={(m, strokes) => setLast(Math.max(0, Math.round(100 * (1 - m / Math.max(1, strokes)))))} /></div>
      {last !== null && (
        <div className="w-full">
          <Next ok={last >= 60} onNext={() => onDone(last)}><div className="text-sm">Accuracy {last}% · <span className="hanzi text-2xl">{item.ch}</span></div></Next>
        </div>
      )}
    </div>
  );
}

function FixItem({ item, onDone }: P<"fix">) {
  const f = item.fix;
  const [shown, setShown] = useState(false);
  // blank out what the learner got wrong, keep what they got right
  const cloze = useMemo(() => {
    const cmp = compareHanzi(f.better, f.you);
    return cmp.chars.map((c) => (c.mark === "ok" || !/[一-鿿]/.test(c.ch) ? c.ch : "＿")).join("");
  }, [f]);
  return (
    <div>
      <p className="text-sm text-muted">You once wrote this{f.src === "talk" ? " in Talk" : " in Compose"}. How would a native speaker say it?</p>
      <div className="han mt-2 text-lg text-muted line-through decoration-1">{f.you}</div>
      {f.en && <div className="mt-1 text-sm">{f.en}</div>}
      <div className="han mt-3 rounded-xl bg-card2 p-3 text-2xl tracking-wide">{shown ? f.better : cloze}</div>
      {shown ? (
        <div className="pop mt-3">
          <div className="flex items-center gap-2"><SpeakButton text={f.better} size="sm" /><span className="text-sm">{f.why}</span></div>
          <SelfGrade onGrade={onDone} />
        </div>
      ) : <button className="btn btn-primary mt-4 w-full py-3" onClick={() => { setShown(true); void speak(f.better, 0.85); }}>Show the natural version</button>}
    </div>
  );
}

function ConfItem({ item, onDone }: P<"conf">) {
  // ask for one of the pair, alternating by day so both sides get practised
  const [flip] = useState(() => dayNumber() % 2 === 1);
  const target = flip ? item.b : item.a;
  const options = [item.a.zh, item.b.zh];
  return (
    <Choice k={item.key} prompt={`Which one means “${target.en.split(";")[0]}”?`} options={options} answer={flip ? 1 : 0} onDone={onDone}
      why={`${item.a.zh} (${item.a.py}): ${item.a.en.split(";")[0]} · ${item.b.zh} (${item.b.py}): ${item.b.en.split(";")[0]}`}>
      <p className="mb-2 text-sm text-muted">You have mixed these two up before.</p>
    </Choice>
  );
}

function ImeItem({ item, onDone }: P<"ime">) {
  const [idx, setIdx] = useState<ImeIndex | null>(null);
  useEffect(() => { let live = true; getImeIndex().then((x) => live && setIdx(x), () => live && onDone(0)); return () => { live = false; }; }, [onDone]);
  return idx ? <ImeTask word={item.word} idx={idx} onDone={(pct) => onDone(pct)} /> : <p className="text-muted">Loading…</p>;
}

function GlyphItem({ item, onDone }: P<"glyph">) {
  const [p, setP] = useState<number | null>(null);
  const n = item.node;
  return (
    <div>
      <div className="text-center"><div className="hanzi text-8xl leading-none">{n.glyph}</div><p className="mt-2 text-sm text-muted">What does this {n.kind === "comp" ? "component" : "character"} mean?</p></div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {item.options.map((o, i) => (
          <button key={i} className="opt" disabled={p !== null} data-state={p === null ? undefined : i === item.answer ? "right" : i === p ? "wrong" : undefined} onClick={() => setP(i)}>{o}</button>
        ))}
      </div>
      {p !== null && <Next ok={p === item.answer} onNext={() => onDone(p === item.answer ? 100 : 20)}><CharCard node={n} compact /></Next>}
    </div>
  );
}

function PhraseItem({ item, onDone }: P<"phrase">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="text-center">
      <p className="text-xs text-muted">{item.situation}</p>
      <div className="mt-2 text-xl font-semibold">{item.en}</div>
      {item.note && <div className="mt-1 text-xs text-muted">{item.note}</div>}
      <p className="mt-2 text-sm text-muted">Say it in Chinese, out loud, then check.</p>
      {shown ? (
        <div className="pop mt-4 border-t border-line pt-4">
          <div className="flex items-center justify-center gap-2"><span className="han text-2xl">{item.zh}</span><SpeakButton text={item.zh} size="sm" rate={0.85} /></div>
          <div className="mt-1 text-sm text-muted">{toPinyin(item.zh)}</div>
          <SelfGrade onGrade={onDone} />
        </div>
      ) : <button className="btn btn-primary mt-4 w-full py-3" onClick={() => { setShown(true); void speak(item.zh, 0.85); }}>Show the phrase</button>}
    </div>
  );
}
