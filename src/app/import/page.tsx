"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen, Check, FileText, Layers, Plus, Trash2, Upload } from "lucide-react";
import { Annotated } from "@/components/Annotated";
import { CoverageBadge } from "@/components/CoverageBadge";
import { SpeakButton } from "@/components/Speak";
import { Badge, PageHeader } from "@/components/ui";
import { fieldById } from "@/data/fields";
import { analyzeText, deleteDoc, loadDocs, saveDoc, suggested, type Analysis, type Found, type SavedDoc } from "@/lib/analyzeText";
import { coverage, learnedWords, useLearnedWords } from "@/lib/coverage";
import { levelLabel } from "@/lib/data";
import { ACCEPT, fileToText, tidy } from "@/lib/docText";
import { addFoundWords, getState, useAppState, useHydrated } from "@/lib/store";
import { Bookmarklet } from "./Bookmarklet";

export default function Page() {
  return <Suspense fallback={null}><Gate /></Suspense>;
}
function Gate() {
  return useHydrated() ? <Import /> : null;
}

function Import() {
  const params = useSearchParams();
  // text shared from another app (share target) or sent by the bookmarklet
  const shared = params.get("text") ?? "";
  // some apps share only a link: pages can't be fetched from another site, so ask for the text
  const onlyLink = !shared && !!params.get("url");
  const [title, setTitle] = useState(params.get("title") ?? "");
  const [text, setText] = useState(shared);
  const [source, setSource] = useState(params.get("url") ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ a: Analysis; doc: SavedDoc } | null>(null);
  const [open, setOpen] = useState<SavedDoc | null>(null);
  const [docs, setDocs] = useState<SavedDoc[]>(loadDocs);
  const known = useLearnedWords(useAppState());
  const fileRef = useRef<HTMLInputElement>(null);
  const autoRan = useRef(false);

  const analyze = async (t: string, ttl: string, src?: string) => {
    const clean = tidy(t);
    if (!/[一-鿿]/.test(clean)) { setErr("There's no Chinese in this text."); return; }
    setErr(null); setBusy("Finding the words you don't know yet…");
    try {
      const a = await analyzeText(clean, getState());
      const known0 = coverage(clean, await learnedWords(getState())) ?? undefined;
      const doc: SavedDoc = { known0, id: Date.now().toString(36), title: ttl.trim() || clean.slice(0, 18).replace(/\s+/g, " ") + (clean.length > 18 ? "…" : ""), text: clean, added: new Date().toISOString(), source: src || undefined };
      saveDoc(doc);
      setDocs(loadDocs());
      setResult({ a, doc });
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    }
    setBusy(null);
  };

  // shared text: analyse straight away
  useEffect(() => {
    if (autoRan.current || !shared) return;
    autoRan.current = true;
    const t = setTimeout(() => void analyze(shared, params.get("title") ?? "", params.get("url") ?? ""), 0);
    return () => clearTimeout(t);
    // run once for the shared text
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr(null); setBusy(`Reading ${f.name}…`);
    try {
      const t = await fileToText(f);
      setText(t); setTitle(f.name.replace(/\.[^.]+$/, "")); setSource(f.name);
      setBusy(null);
      await analyze(t, f.name.replace(/\.[^.]+$/, ""), f.name);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e)); setBusy(null);
    }
  };

  if (open) return <DocView doc={open} onBack={() => setOpen(null)} onDelete={() => { deleteDoc(open.id); setDocs(loadDocs()); setOpen(null); }} />;
  if (result) return <Results a={result.a} doc={result.doc} onBack={() => setResult(null)} onRead={() => { setOpen(result.doc); setResult(null); }} />;

  return (
    <div className="space-y-5">
      <PageHeader title="Your material" subtitle="Bring in an email, report, contract or article from work. See which words you don't know yet, and turn them into cards that keep the sentence you met them in. Everything stays on this device." />
      {onlyLink && (
        <p className="card-flat p-3 text-sm" role="status">
          You shared a link ({params.get("url")}). Browsers can&apos;t read other sites&apos; pages directly, so select the text on that page and share or copy it instead, or use the bookmarklet below.
        </p>
      )}
      <section className="card space-y-3 p-5">
        <label className="block">
          <span className="eyebrow">Title (optional)</span>
          <input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Supplier email, Q3 report" maxLength={80} />
        </label>
        <label className="block">
          <span className="eyebrow">Paste Chinese text</span>
          <textarea className="han input mt-1 min-h-40 text-lg" value={text} onChange={(e) => setText(e.target.value)} placeholder="粘贴邮件、报告、合同或文章……" />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-primary" disabled={!!busy || !text.trim()} onClick={() => void analyze(text, title, source)}><FileText size={16} /> Find new words</button>
          <span className="text-sm text-muted">or</span>
          <button className="btn" disabled={!!busy} onClick={() => fileRef.current?.click()}><Upload size={16} /> Open a file</button>
          <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} aria-label="Open a file" />
          <span className="text-xs text-muted">PDF, Word (.docx), text or HTML</span>
        </div>
        {busy && <p className="text-sm text-muted" role="status">{busy}</p>}
        {err && <p className="text-sm text-accent" role="alert">{err}</p>}
      </section>

      {docs.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Your documents</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {docs.map((d) => (
              <li key={d.id}>
                <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent-soft" onClick={() => setOpen(d)}>
                  <FileText size={16} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{d.title}</span>
                  <KnownNow text={d.text} then={d.known0} known={known} />
                  <span className="shrink-0 text-xs text-muted">{new Date(d.added).toLocaleDateString()}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Bookmarklet />
    </div>
  );
}

const KIND_LABEL = (f: Found) => (f.kind === "field" ? fieldById(f.field ?? "")?.title ?? "Work" : f.kind === "hsk" ? levelLabel(f.level!) : "Other");

function Results({ a, doc, onBack, onRead }: { a: Analysis; doc: SavedDoc; onBack: () => void; onRead: () => void }) {
  const s = useAppState();
  const [pick, setPick] = useState<Set<string>>(() => suggested(a, s.settings.fields ?? []));
  const [show, setShow] = useState<"new" | "learning" | "known">("new");
  const [added, setAdded] = useState(0);
  const counts = { new: 0, learning: 0, known: 0 };
  for (const w of a.words) counts[w.status]++;
  const list = a.words.filter((w) => w.status === show);
  const toggle = (id: string) => setPick((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const add = () => {
    const items = a.words.filter((w) => pick.has(w.id) && w.status === "new");
    addFoundWords(items.map((w) => ({ id: w.id, zh: w.zh, py: w.py, en: w.en, sentence: w.sentence, src: doc.title })));
    setAdded(items.length);
    setPick(new Set());
  };
  const fieldCounts = new Map<string, number>();
  for (const w of a.words) if (w.status === "new" && w.kind === "field") fieldCounts.set(w.field!, (fieldCounts.get(w.field!) ?? 0) + 1);

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> Your material</button>
      <PageHeader title={doc.title} subtitle={`${a.chars.toLocaleString()} characters · ${a.sentences} sentences`} />
      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4"><div className="eyebrow">You know</div><div className="mt-1 text-2xl font-bold">{a.coverage ?? "—"}%</div><div className="text-xs text-muted">of the text</div></div>
        <div className="card p-4"><div className="eyebrow">New words</div><div className="mt-1 text-2xl font-bold">{counts.new}</div><div className="text-xs text-muted">{fieldCounts.size ? [...fieldCounts].map(([f, n]) => `${n} ${fieldById(f)?.title.split(" ")[0]}`).join(" · ") : "to pick from"}</div></div>
        <div className="card p-4"><div className="eyebrow">Learning</div><div className="mt-1 text-2xl font-bold">{counts.learning}</div><div className="text-xs text-muted">already in review</div></div>
      </div>
      {added > 0 && (
        <p className="card-flat pop flex flex-wrap items-center gap-2 p-3 text-sm" role="status">
          <Check size={16} className="text-good" /> Added {added} words. Each card shows the sentence from this text.
          <Link href="/flashcards?deck=due" className="btn btn-sm btn-primary ml-auto"><Layers size={14} /> Review them now</Link>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show">
        {(["new", "learning", "known"] as const).map((k) => <button key={k} className="chip" data-active={show === k} onClick={() => setShow(k)}>{k === "new" ? "New" : k === "learning" ? "Learning" : "Known"} · {counts[k]}</button>)}
        <button className="btn btn-sm ml-auto" onClick={onRead}><BookOpen size={14} /> Read it with help</button>
      </div>
      {show === "new" && list.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button className="btn btn-primary" disabled={!pick.size} onClick={add}><Plus size={16} /> Add {pick.size} to review</button>
          <button className="text-accent underline" onClick={() => setPick(new Set(list.map((w) => w.id)))}>Select all</button>
          <button className="text-accent underline" onClick={() => setPick(new Set())}>None</button>
          <span className="text-xs text-muted">Pre-selected: terms from your fields, then the most frequent words</span>
        </div>
      )}
      <ul className="card divide-y divide-line overflow-hidden">
        {list.length === 0 && <li className="p-5 text-center text-sm text-muted">Nothing here.</li>}
        {list.slice(0, 300).map((w) => (
          <li key={w.id} className="flex items-start gap-3 px-4 py-3">
            {show === "new" && (
              <input type="checkbox" className="mt-2 h-4 w-4 shrink-0" checked={pick.has(w.id)} onChange={() => toggle(w.id)} aria-label={`Add ${w.zh}`} disabled={!!s.cards[w.id]} />
            )}
            <SpeakButton text={w.zh} size="sm" rate={0.8} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="hanzi text-xl">{w.zh}</span><span className="text-sm text-accent">{w.py}</span>
                <Badge tone={w.kind === "field" ? "gold" : w.kind === "hsk" ? "sky" : "muted"}>{KIND_LABEL(w)}</Badge>
                {w.count > 1 && <span className="text-xs text-muted">×{w.count}</span>}
              </div>
              <div className="truncate text-sm text-muted">{w.en}</div>
              <div className="han mt-0.5 truncate text-sm">{w.sentence}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DocView({ doc, onBack, onDelete }: { doc: SavedDoc; onBack: () => void; onDelete: () => void }) {
  const known = useLearnedWords(useAppState());
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> Your material</button>
        <button onClick={onDelete} className="ml-auto flex items-center gap-1 text-sm text-muted hover:text-accent"><Trash2 size={14} /> Delete</button>
      </div>
      <div>
        <h1 className="text-2xl font-semibold">{doc.title}</h1>
        <div className="mt-1 flex items-center gap-2 text-sm text-muted">{doc.source && <span className="truncate">{doc.source}</span>}<CoverageBadge text={doc.text} known={known} /></div>
      </div>
      <Growth text={doc.text} then={doc.known0} since={doc.added} known={known} />
      <p className="text-xs text-muted">Tap any word for its meaning; save words you want to learn.</p>
      <div className="card space-y-3 p-5">
        {doc.text.split(/\n+/).filter((p) => p.trim()).slice(0, 200).map((p, i) => <Annotated key={i} text={p} size="text-lg" source={doc.title} />)}
      </div>
    </div>
  );
}

/** "61% → 89%": how much more of a saved text the learner knows now */
function KnownNow({ text, then, known }: { text: string; then?: number; known: Set<string> | null }) {
  if (!known) return null;
  const now = coverage(text, known);
  if (now === null) return null;
  return (
    <span className="shrink-0 text-xs text-muted">
      {then !== undefined && then !== now ? <>{then}% → <b className={now > then ? "text-good" : ""}>{now}%</b></> : <>{now}% known</>}
    </span>
  );
}

function Growth({ text, then, since, known }: { text: string; then?: number; since: string; known: Set<string> | null }) {
  if (!known || then === undefined) return null;
  const now = coverage(text, known);
  if (now === null) return null;
  const days = Math.max(0, Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(since.slice(0, 10))) / 86400000));
  if (now <= then) return <p className="card-flat p-3 text-sm">You knew {then}% of this text when you added it{days ? ` ${days} days ago` : ""}. Add its new words to your reviews and watch this number grow.</p>;
  return (
    <div className="card-flat flex items-center gap-4 p-3" role="status">
      <div className="text-2xl font-bold"><span className="text-muted">{then}%</span> → <span className="text-good">{now}%</span></div>
      <p className="text-sm">When you added this{days ? ` ${days} day${days === 1 ? "" : "s"} ago` : ""} you knew {then}% of it. Now you know {now}%: {now - then} points more of a real text from your work.</p>
    </div>
  );
}
