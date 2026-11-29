"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Bot, Check, Headphones, Pause, Play, Plus, Sparkles, Square } from "lucide-react";
import { Annotated } from "@/components/Annotated";
import { CoverageBadge } from "@/components/CoverageBadge";
import { SpeakButton } from "@/components/Speak";
import { Badge, PageHeader } from "@/components/ui";
import { AiError, useAiConfig } from "@/lib/ai";
import { FIELDS } from "@/data/fields";
import { speak, stopAll } from "@/lib/audio";
import { coverage, useLearnedWords } from "@/lib/coverage";
import { levelLabel } from "@/lib/data";
import { shuffleOptions } from "@/lib/shuffle";
import { generateStory, loadHistory, saveToHistory, type Story, type StoryLength, type StoryMode } from "@/lib/stories";
import { addCards, getState, logAnswers, useAppState, useHydrated } from "@/lib/store";

const TOPICS = ["Daily life", "At work", "Finance & business", "Travel", "Food", "Family & friends", "Health", "News-style report"];

export default function Page() {
  return useHydrated() ? <Stories /> : null;
}

function Stories() {
  const cfg = useAiConfig();
  const [story, setStory] = useState<Story | null>(null);
  if (story) return <StoryView key={story.id} story={story} onBack={() => { stopAll(); setStory(null); }} />;
  return (
    <div>
      <PageHeader title="Stories" subtitle="Texts and listening passages written for you: mostly words you already know, plus a few new ones from your next Path unit. Read or listen, then check your understanding." />
      {cfg ? <Setup onStory={setStory} /> : (
        <div className="card space-y-3 p-6">
          <div className="flex items-center gap-2 font-semibold"><Bot size={20} /> Connect your AI to start</div>
          <p className="text-sm text-muted">Stories are written by your own AI connection (a free Gemini key works, as do Claude, OpenAI, DeepSeek, OpenRouter, Ollama or a signed-in command-line tool).</p>
          <Link href="/account" className="btn btn-primary">Set up in Account → AI assistant</Link>
        </div>
      )}
      <History onOpen={setStory} />
    </div>
  );
}

function Setup({ onStory }: { onStory: (s: Story) => void }) {
  const cfg = useAiConfig()!;
  const [mode, setMode] = useState<StoryMode>("read");
  const fieldTopics = useAppState().settings.fields.filter((f) => f !== "office").map((f) => FIELDS.find((x) => x.id === f)?.title).filter((t): t is string => !!t);
  const topics = [...fieldTopics, ...TOPICS];
  const [topic, setTopic] = useState(topics[0]);
  const [custom, setCustom] = useState("");
  const [length, setLength] = useState<StoryLength>("medium");
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - start) / 1000)), 1000);
    return () => { clearInterval(id); setElapsed(0); };
  }, [busy]);
  useEffect(() => () => abort.current?.abort(), []);

  const go = async () => {
    setBusy(true); setErr(null);
    abort.current = new AbortController();
    try {
      const st = await generateStory(cfg, getState(), { mode, topic: custom.trim() || topic, length, signal: abort.current.signal });
      saveToHistory(st);
      onStory(st);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErr(e instanceof AiError ? e.message : String(e instanceof Error ? e.message : e));
    }
    setBusy(false);
  };

  return (
    <section className="card space-y-4 p-5">
      <div className="grid grid-cols-2 gap-2">
        {([["read", BookOpen, "Read", "a text with tap-a-word help"], ["listen", Headphones, "Listen", "a passage read aloud; text hidden until you're done"]] as const).map(([id, Icon, label, desc]) => (
          <button key={id} onClick={() => setMode(id)} className={`rounded-xl border p-3 text-left ${mode === id ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"}`}>
            <Icon size={18} className="text-accent" /><div className="mt-1 font-semibold">{label}</div><div className="text-xs text-muted">{desc}</div>
          </button>
        ))}
      </div>
      <div>
        <div className="eyebrow mb-2">Topic</div>
        <div className="flex flex-wrap gap-2">{topics.map((t) => <button key={t} className="chip" data-active={!custom && topic === t} onClick={() => { setTopic(t); setCustom(""); }}>{t}</button>)}</div>
        <input className="input mt-2" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="…or your own, e.g. a quarterly budget meeting" maxLength={120} />
      </div>
      <div>
        <div className="eyebrow mb-2">Length</div>
        <div className="flex flex-wrap gap-2">
          {([["short", "Short · 1–2 min"], ["medium", "Medium · 3–4 min"], ["long", "Long · 5+ min"]] as const).map(([id, label]) => <button key={id} className="chip" data-active={length === id} onClick={() => setLength(id)}>{label}</button>)}
        </div>
      </div>
      {busy ? (
        <div className="flex items-center gap-3 text-sm text-muted">Writing your {mode === "listen" ? "passage" : "text"}… {elapsed}s <button className="btn btn-sm" onClick={() => abort.current?.abort()}><Square size={12} /> Stop</button></div>
      ) : <button className="btn btn-primary w-full py-3" onClick={() => void go()}><Sparkles size={16} /> Write one for me</button>}
      {err && <p className="text-sm text-accent" role="alert">{err}</p>}
    </section>
  );
}

function History({ onOpen }: { onOpen: (s: Story) => void }) {
  const [list] = useState(loadHistory);
  const learned = useLearnedWords(useAppState());
  if (!list.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-semibold">Recent</h2>
      <ul className="card divide-y divide-line overflow-hidden">
        {list.map((s) => (
          <li key={s.id}><button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent-soft" onClick={() => onOpen(s)}>
            {s.mode === "listen" ? <Headphones size={16} className="text-muted" /> : <BookOpen size={16} className="text-muted" />}
            <span className="hanzi">{s.titleZh}</span><span className="truncate text-sm text-muted">{s.title}</span>
            <span className="ml-auto flex shrink-0 items-center gap-2">
              {learned && s.known0 !== undefined && (() => {
                const now = coverage(s.paragraphs.join(""), learned);
                return now !== null && now > s.known0 ? <span className="text-xs text-muted">{s.known0}% → <b className="text-good">{now}%</b></span> : null;
              })()}
              <Badge>{levelLabel(s.level)}</Badge>
            </span>
          </button></li>
        ))}
      </ul>
    </section>
  );
}

function StoryView({ story, onBack }: { story: Story; onBack: () => void }) {
  const s = useAppState();
  const learned = useLearnedWords(s);
  const listen = story.mode === "listen";
  const [showText, setShowText] = useState(!listen);
  const [playing, setPlaying] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const stopped = useRef(false);
  useEffect(() => () => { stopped.current = true; stopAll(); }, []);
  const qs = story.questions.map((q, i) => ({ ...q, ...shuffleOptions(q.options, q.answer, story.id + i) }));

  const playAll = async () => {
    stopAll(); stopped.current = false;
    for (let i = 0; i < story.paragraphs.length && !stopped.current; i++) {
      setPlaying(i);
      await speak(story.paragraphs[i], slow ? 0.65 : Math.min(0.95, s.settings.speed));
    }
    setPlaying(null);
  };
  const stop = () => { stopped.current = true; stopAll(); setPlaying(null); };
  const check = () => {
    setChecked(true);
    const right = qs.filter((q, i) => picks[i] === q.answer).length;
    logAnswers(listen ? "listening" : "reading", right, qs.length);
    if (listen) setShowText(true);
  };
  // coverage against words learned before this story (its new words don't count as known)
  const known = learned && new Set([...learned].filter((w) => !story.newWords.some((n) => n.zh === w)));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> Stories</button>
      <div>
        <h1 className="hanzi text-3xl">{story.titleZh}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
          {story.title} <Badge>{levelLabel(story.level)}</Badge> <CoverageBadge text={story.paragraphs.join("")} known={known} />
          <span className="flex items-center gap-1 text-xs"><Bot size={12} /> written by your AI</span>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        {playing === null
          ? <button className="btn btn-primary btn-sm" onClick={() => void playAll()}><Play size={14} /> {listen ? "Play the passage" : "Read aloud"}</button>
          : <button className="btn btn-sm" onClick={stop}><Pause size={14} /> Stop</button>}
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> Slower</label>
        {listen && !showText && <button className="ml-auto text-sm text-muted underline" onClick={() => setShowText(true)}>Show the text</button>}
      </div>

      {showText ? (
        <div className="card space-y-3 p-5">
          {story.paragraphs.map((p, i) => <div key={i} className={playing === i ? "rounded-lg bg-accent-soft/60" : ""}><Annotated text={p} size="text-xl" source={story.titleZh} /></div>)}
        </div>
      ) : (
        <div className="card p-6 text-center text-sm text-muted">
          <Headphones className="mx-auto mb-2 text-accent" size={28} />
          Listen as many times as you like, then answer the questions. The text appears when you check your answers.
          {playing !== null && <div className="mt-2 text-accent">Paragraph {playing + 1} of {story.paragraphs.length}</div>}
        </div>
      )}

      {story.newWords.length > 0 && (
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">New words in this {listen ? "passage" : "text"}</h2>
            {story.newWords.some((w) => w.id && !s.cards[w.id]) && (
              <button className="btn btn-sm" onClick={() => addCards(story.newWords.flatMap((w) => (w.id ? [w.id] : [])))}><Plus size={14} /> Add all to review</button>
            )}
          </div>
          <ul className="space-y-1">
            {story.newWords.map((w) => (
              <li key={w.zh} className="flex items-center gap-2">
                <SpeakButton text={w.zh} size="sm" rate={0.8} />
                <span className="hanzi text-lg">{w.zh}</span><span className="text-sm text-accent">{w.py}</span><span className="truncate text-sm text-muted">{w.en.split(";")[0]}</span>
                {w.id && s.cards[w.id] && <Check size={14} className="ml-auto shrink-0 text-good" />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {qs.length > 0 && (
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Did you get it?</h2>
          {qs.map((q, i) => (
            <div key={i}>
              <div className="han mb-2 text-lg">{i + 1}. {q.q}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, k) => (
                  <button key={k} className="opt han" disabled={checked} onClick={() => setPicks((p) => ({ ...p, [i]: k }))}
                    data-state={checked ? (k === q.answer ? "right" : picks[i] === k ? "wrong" : undefined) : picks[i] === k ? "picked" : undefined}>{o}</button>
                ))}
              </div>
            </div>
          ))}
          {checked
            ? <p className="font-semibold">{qs.filter((q, i) => picks[i] === q.answer).length} / {qs.length} right</p>
            : <button className="btn btn-primary w-full" disabled={Object.keys(picks).length < qs.length} onClick={check}>Check answers</button>}
          <p className="text-xs text-muted">The questions are AI-written too; if one seems wrong, trust the text.</p>
        </section>
      )}
    </div>
  );
}
