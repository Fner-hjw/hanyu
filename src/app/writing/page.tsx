"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ComposePractice } from "@/components/ComposePractice";
import { ArrowLeft, Bot, CheckCircle2, Circle, Eye, Square } from "lucide-react";
import { SpeakButton } from "@/components/Speak";
import { Badge, PageHeader } from "@/components/ui";
import { FIELDS } from "@/data/fields";
import { WRITING_TASKS, type WritingTask } from "@/data/writing-tasks";
import { AiError, chat, parseJson, useAiConfig } from "@/lib/ai";
import { GRAMMAR_TAG_INSTRUCTION, grammarId } from "@/lib/grammarDiag";
import { logAnswers, saveFix, useAppState, useHydrated } from "@/lib/store";

type Feedback = {
  score: number;
  must: { item: string; met: boolean; note?: string }[];
  tone: { ok: boolean; note: string };
  corrections: { you: string; better: string; why: string; grammar?: string | null }[];
  improved: string;
};

const SCORES = "hanyu:writing-scores";
const readScores = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SCORES) ?? "{}"); } catch { return {}; } };
const saveScore = (id: string, n: number) => { try { const s = readScores(); s[id] = Math.max(s[id] ?? 0, n); localStorage.setItem(SCORES, JSON.stringify(s)); } catch { /* ignore */ } };

export default function Page() {
  return <Suspense fallback={null}><Gate /></Suspense>;
}
function Gate() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"tasks" | "sentences">(params.get("mode") === "sentences" ? "sentences" : "tasks");
  if (!useHydrated()) return null;
  return (
    <div>
      <PageHeader title="Writing" subtitle="Write Chinese and get it checked: real workplace texts (emails, messages, summaries), or single sentences with a word, a grammar pattern or a translation." />
      <div className="mb-5 flex gap-2" role="tablist" aria-label="Writing practice">
        <button role="tab" aria-selected={mode === "tasks"} className="chip" data-active={mode === "tasks"} onClick={() => setMode("tasks")}>Work tasks</button>
        <button role="tab" aria-selected={mode === "sentences"} className="chip" data-active={mode === "sentences"} onClick={() => setMode("sentences")}>Sentences</button>
      </div>
      {mode === "tasks" ? <Writing /> : <ComposePractice />}
    </div>
  );
}

function Writing() {
  const [task, setTask] = useState<WritingTask | null>(null);
  const s = useAppState();
  const [scores, setScores] = useState(readScores);
  if (task) return <TaskView key={task.id} task={task} onBack={() => { setScores(readScores()); setTask(null); }} />;
  const mine = new Set(s.settings.fields ?? []);
  const list = [...WRITING_TASKS].sort((a, b) => Number(!!b.field && mine.has(b.field)) - Number(!!a.field && mine.has(a.field)) || a.level - b.level);
  return (
    <div>
      <p className="mb-3 text-sm text-muted">Your AI checks grammar and whether the tone fits a Chinese workplace. Corrections come back as review cards.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((t) => (
          <button key={t.id} onClick={() => setTask(t)} className="card flex flex-col gap-1.5 p-4 text-left hover:-translate-y-0.5">
            <div className="font-semibold">{t.title}</div>
            <div className="line-clamp-2 text-sm text-muted">{t.brief}</div>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              <Badge>{t.register}</Badge><Badge>HSK {t.level}</Badge>
              {t.field && <Badge tone={mine.has(t.field) ? "gold" : "muted"}>{FIELDS.find((f) => f.id === t.field)?.title}</Badge>}
              {scores[t.id] !== undefined && <Badge tone="good">best {scores[t.id]}</Badge>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TaskView({ task, onBack }: { task: WritingTask; onBack: () => void }) {
  const cfg = useAiConfig();
  const [text, setText] = useState("");
  const [fb, setFb] = useState<Feedback | null>(null);
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [showPhrases, setShowPhrases] = useState(false);
  const [checks, setChecks] = useState<Record<number, boolean>>({});
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const han = (text.match(/[一-鿿]/g) ?? []).length;

  const check = async () => {
    if (!cfg || han < 5) return;
    setBusy(true); setErr(null); setFb(null); setRaw("");
    abort.current = new AbortController();
    try {
      const out = await chat(cfg, {
        system: "You are a demanding but kind Chinese business-writing coach for English-speaking professionals. You judge correctness, and whether the register and politeness fit a mainland Chinese workplace. Reply with JSON only.",
        messages: [{ role: "user", content:
          `Task: ${task.title}. Situation: ${task.brief}\nType of text: ${task.register}. Learner level: about HSK ${task.level}.\n` +
          (task.incoming ? `They are replying to this message from ${task.incoming.from}: ${task.incoming.text}\n` : "") +
          `The text must: ${task.must.map((m, i) => `${i + 1}. ${m}`).join(" ")}\n\nLearner's text:\n${text}\n\n` +
          `Return one JSON object: {"score": 0-100 overall, "must": [{"item": each requirement in English, "met": true/false, "note": short English}], ` +
          `"tone": {"ok": true/false, "note": one or two English sentences on register and politeness (e.g. 您 vs 你, set phrases, too blunt or too stiff for this type of text)}, ` +
          `"corrections": up to 6 most useful fixes as [{"you": exact phrase from their text, "better": corrected natural Chinese, "why": short English, "grammar": grammar id or null}], ` +
          `"improved": their whole text rewritten as a native professional would write it, keeping their content}. Simplified characters only.\n\n${GRAMMAR_TAG_INSTRUCTION}` }],
        effort: "medium", maxTokens: 6000, signal: abort.current.signal,
      });
      const j = parseJson<Feedback>(out);
      if (j && typeof j.score === "number") {
        setFb(j);
        saveScore(task.id, Math.round(j.score));
        logAnswers("recall", j.score >= 60 ? 1 : 0, 1);
        for (const c of j.corrections ?? []) if (c.you && c.better && c.you !== c.better) saveFix({ you: c.you, better: c.better, why: c.why, src: "write", g: grammarId(c.grammar) });
      } else setRaw(out);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErr(e instanceof AiError ? e.message : String(e instanceof Error ? e.message : e));
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> All tasks</button>
      <div>
        <h1 className="text-2xl font-semibold">{task.title}</h1>
        <div className="mt-1 flex flex-wrap gap-1.5"><Badge>{task.register}</Badge><Badge>HSK {task.level}</Badge></div>
      </div>
      <p>{task.brief}</p>
      {task.incoming && (
        <div className="card-flat p-4">
          <div className="mb-1 flex items-center gap-2 text-xs text-muted">From {task.incoming.from} <SpeakButton text={task.incoming.text} size="sm" /></div>
          <div className="han whitespace-pre-line text-lg">{task.incoming.text}</div>
        </div>
      )}
      <div className="card p-4">
        <div className="eyebrow mb-2">Your text must</div>
        <ul className="space-y-1 text-sm">
          {task.must.map((m, i) => {
            const r = fb?.must?.[i];
            const met = r ? r.met : !!checks[i];
            return (
              <li key={i} className="flex items-start gap-2">
                <button type="button" aria-pressed={met} aria-label={`${m}: ${met ? "done" : "not yet"}`} disabled={!!fb} onClick={() => setChecks((c) => ({ ...c, [i]: !c[i] }))} className="mt-0.5 shrink-0">
                  {met ? <CheckCircle2 size={16} className="text-good" /> : <Circle size={16} className={r ? "text-accent" : "text-muted"} />}
                </button>
                <span>{m}{r?.note && <span className="text-muted"> · {r.note}</span>}</span>
              </li>
            );
          })}
        </ul>
        <button className="mt-3 text-sm text-accent" onClick={() => setShowPhrases(!showPhrases)}>{showPhrases ? "Hide" : "Show"} useful phrases</button>
        {showPhrases && <div className="mt-2 flex flex-wrap gap-1.5">{task.phrases.map((p) => <span key={p} className="han rounded-lg bg-card2 px-2 py-0.5">{p}</span>)}</div>}
      </div>
      <label className="block">
        <span className="eyebrow">Your text</span>
        <textarea className="han input mt-1 min-h-48 text-lg" value={text} onChange={(e) => setText(e.target.value)} placeholder="用中文写……" />
        <span className="text-xs text-muted">{han} characters</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {cfg ? (busy
          ? <><span className="text-sm text-muted">Checking…</span><button className="btn btn-sm" onClick={() => abort.current?.abort()}><Square size={12} /> Stop</button></>
          : <button className="btn btn-primary" disabled={han < 5} onClick={() => void check()}><Bot size={16} /> Check my text</button>)
          : <span className="text-sm text-muted"><Bot size={14} className="mr-1 inline" /><Link href="/account" className="font-semibold text-accent">Connect your AI</Link> for feedback; meanwhile tick off the list and compare with the model answer.</span>}
        <button className="btn" onClick={() => setShowModel(!showModel)}><Eye size={16} /> {showModel ? "Hide" : "Show"} a model answer</button>
      </div>
      {err && <p className="text-sm text-accent" role="alert">{err}</p>}
      {raw && <p className="whitespace-pre-wrap text-sm">{raw}</p>}
      {fb && (
        <section className="card pop space-y-3 p-5">
          <div className="flex items-center gap-3"><span className="text-3xl font-bold">{Math.round(fb.score)}</span><span className="text-sm text-muted">/ 100</span></div>
          <div className={`rounded-xl p-3 text-sm ${fb.tone?.ok ? "bg-good-soft" : "bg-gold-soft"}`}><b>Tone:</b> {fb.tone?.note}</div>
          {fb.corrections?.length > 0 && (
            <div>
              <div className="eyebrow mb-1.5">Corrections · saved to your practice reviews</div>
              <ul className="space-y-2">
                {fb.corrections.map((c, i) => (
                  <li key={i} className="rounded-xl bg-card2 p-3 text-sm">
                    <div className="han text-muted line-through decoration-1">{c.you}</div>
                    <div className="flex items-center gap-2"><span className="han text-base">{c.better}</span><SpeakButton text={c.better} size="sm" /></div>
                    <div className="text-xs text-muted">{c.why}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fb.improved && (
            <div>
              <div className="eyebrow mb-1.5">How a native professional might write it</div>
              <div className="han whitespace-pre-line rounded-xl bg-card2 p-3 text-lg">{fb.improved}</div>
            </div>
          )}
        </section>
      )}
      {showModel && (
        <section className="card-flat p-4">
          <div className="eyebrow mb-1.5">Model answer</div>
          <div className="han whitespace-pre-line text-lg">{task.model}</div>
          <p className="mt-2 text-xs text-muted">One good way to do it; yours can be different and still right.</p>
        </section>
      )}
    </div>
  );
}
