"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Play, X } from "lucide-react";
import { CharCard } from "@/components/CharCard";
import { ItemSession } from "@/components/ItemSession";
import { PageHeader, Progress } from "@/components/ui";
import { buildPath, charUsage, getChars, nodeFor, UNIT, type CharNode } from "@/lib/charPath";
import { loadLevels, OFFLINE_MISSING, type CharInfo } from "@/lib/data";
import { markKnown, updateSettings, useAppState, useHydrated } from "@/lib/store";

export default function Page() {
  return useHydrated() ? <Characters /> : null;
}

const RANGES = [2, 3, 4, 5, 6];

function Characters() {
  const s = useAppState();
  const maxLevel = s.settings.charLevel || Math.min(6, Math.max(2, (s.settings.pathLevel || 1) + 1));
  const [data, setData] = useState<{ chars: Record<string, CharInfo>; usage: Map<string, number> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([getChars(), loadLevels([1, 2, 3, 4, 5, 6])]).then(
      ([chars, words]) => live && setData({ chars, usage: charUsage(words) }),
      (e) => live && setError(String(e instanceof Error ? e.message : e)),
    );
    return () => { live = false; };
  }, []);
  const path = useMemo(() => (data ? buildPath(data.chars, maxLevel, data.usage) : []), [data, maxLevel]);
  const done = (n: CharNode) => !!s.cards[n.id] || !!s.known[n.id];
  const units = useMemo(() => Array.from({ length: Math.ceil(path.length / UNIT) }, (_, i) => path.slice(i * UNIT, (i + 1) * UNIT)), [path]);

  if (error) return <p className="text-accent">{error === OFFLINE_MISSING ? error : `Couldn’t load characters: ${error}`}</p>;
  if (!data) return <p className="text-muted">Loading characters…</p>;
  if (unit !== null && units[unit]) return <UnitView key={unit} index={unit} items={units[unit]} chars={data.chars} onBack={() => setUnit(null)} onNext={() => setUnit(unit + 1 < units.length ? unit + 1 : null)} />;

  const learned = path.filter(done).length;
  const next = units.findIndex((u) => u.some((n) => !done(n)));
  return (
    <div className="space-y-5">
      <PageHeader title="Characters" subtitle="Learn characters through the parts they're built from: 好 after 女 and 子, 请 after 讠 and 青. Parts repeat across thousands of characters, so each one you learn makes the next ones easier." />
      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Characters up to</span>
          {RANGES.map((l) => <button key={l} className="chip" data-active={maxLevel === l} onClick={() => updateSettings({ charLevel: l })}>HSK {l}</button>)}
        </div>
        <div className="flex items-baseline justify-between text-sm"><span><b>{learned}</b> of {path.length} learned</span><span className="text-muted">{path.filter((n) => n.kind === "comp").length} components · {path.filter((n) => n.kind === "char").length} characters</span></div>
        <Progress value={(learned / Math.max(1, path.length)) * 100} label="Characters learned" />
        {next >= 0 && <button className="btn btn-primary" onClick={() => setUnit(next)}><Play size={16} /> {learned ? "Continue" : "Start"}: unit {next + 1}</button>}
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Units</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {units.map((u, i) => {
            const d = u.filter(done).length;
            return (
              <button key={i} onClick={() => setUnit(i)} className={`card p-3 text-left hover:-translate-y-0.5 ${i === next ? "ring-2 ring-accent/40" : ""}`} aria-label={`Unit ${i + 1}: ${u.map((n) => n.glyph).join(" ")}, ${d} of ${u.length} learned`}>
                <div className="flex items-center justify-between text-xs text-muted"><span>Unit {i + 1}</span>{d === u.length && <Check size={14} className="text-good" />}</div>
                <div className="hanzi mt-1 truncate text-xl tracking-wide">{u.map((n) => n.glyph).join("")}</div>
                <Progress className="mt-2" value={(d / u.length) * 100} tone="good" label={`Unit ${i + 1} progress`} />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function UnitView({ index, items, chars, onBack, onNext }: { index: number; items: CharNode[]; chars: Record<string, CharInfo>; onBack: () => void; onNext: () => void }) {
  const [i, setI] = useState(0);
  const [quiz, setQuiz] = useState(false);
  const [part, setPart] = useState<CharNode | null>(null);
  const [finished, setFinished] = useState<{ done: number; ok: number } | null>(null);
  const ids = items.map((n) => n.id);
  if (quiz) {
    return finished ? (
      <div className="card pop mx-auto max-w-lg p-8 text-center">
        <div className="hanzi text-5xl text-accent">{finished.ok === finished.done ? "全对！" : "不错！"}</div>
        <p className="mt-2 font-semibold">{finished.ok} / {finished.done} right</p>
        <p className="text-sm text-muted">These now come back in your practice reviews, spaced out so they stick.</p>
        <div className="mt-4 flex justify-center gap-2"><button className="btn btn-primary" onClick={onNext}>Next unit <ArrowRight size={15} /></button><button className="btn" onClick={onBack}>All units</button></div>
      </div>
    ) : <ItemSession keys={ids} title={`Unit ${index + 1} · check yourself`} onExit={onBack} exitLabel="Units" onFinish={setFinished} />;
  }
  const n = items[i];
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center gap-3 text-sm">
        <button onClick={onBack} className="flex items-center gap-1 text-muted hover:text-fg"><ArrowLeft size={15} /> Units</button>
        <span className="font-semibold">Unit {index + 1}</span>
        <span className="ml-auto text-muted">{i + 1}/{items.length}</span>
      </div>
      <Progress className="mb-4" value={((i + 1) / items.length) * 100} label="Unit progress" />
      <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Characters in this unit">
        {items.map((x, k) => <button key={x.id} role="tab" aria-selected={k === i} onClick={() => { setI(k); setPart(null); }} className={`hanzi rounded-lg px-2 py-0.5 text-xl ${k === i ? "bg-accent text-accent-fg" : "bg-card2"}`}>{x.glyph}</button>)}
      </div>
      <div className="card p-5 sm:p-6"><CharCard key={n.id} node={n} onPart={(g) => setPart(nodeFor(g, chars))} /></div>
      {part && (
        <div className="card pop relative mt-3 p-4">
          <button className="absolute right-3 top-3 text-muted hover:text-fg" onClick={() => setPart(null)} aria-label="Close"><X size={16} /></button>
          <CharCard key={part.id} node={part} compact />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button className="btn" disabled={i === 0} onClick={() => { setI(i - 1); setPart(null); }}><ArrowLeft size={15} /> Back</button>
        {i + 1 < items.length
          ? <button className="btn btn-primary" onClick={() => { setI(i + 1); setPart(null); }}>Next <ArrowRight size={15} /></button>
          : <button className="btn btn-primary" onClick={() => setQuiz(true)}><Play size={15} /> Check yourself</button>}
        <button className="ml-auto text-sm text-muted underline" onClick={() => { markKnown(ids); onNext(); }}>I know these already</button>
      </div>
    </div>
  );
}
