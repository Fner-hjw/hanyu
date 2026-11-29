"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Copy, GraduationCap, Layers, Plus, Trash2, Users } from "lucide-react";
import { useSync } from "@/components/SyncProvider";
import { Badge, PageHeader, Progress } from "@/components/ui";
import { lookupWords } from "@/lib/analyzeText";
import {
  addAssignment, assignmentProgress, assignments as listAssignments, createClass, createDeck, deleteClass, deleteDeck, joinClass, leaveClass,
  members as listMembers, myClasses, myDecks, notSetUp, openDeck, removeAssignment, removeMember, shareStats,
  type Assignment, type Deck, type Klass, type MemberRow,
} from "@/lib/classes";
import { levelLabel } from "@/lib/data";
import { getSupabase, syncConfigured } from "@/lib/supabase";
import { unitCount } from "@/lib/units";
import { addFoundWords, getState, useAppState, useHydrated } from "@/lib/store";

export default function Page() {
  return <Suspense fallback={null}><Gate /></Suspense>;
}
function Gate() {
  return useHydrated() ? <Classes /> : null;
}

const errText = (e: unknown) => String(e instanceof Error ? e.message : e);

function Classes() {
  const params = useSearchParams();
  const deckCode = params.get("deck");
  const { email, userId } = useSync();
  const sb = getSupabase();
  return (
    <div className="space-y-6">
      <PageHeader title="Classes & shared decks" subtitle="Share a word list by link, or run a class: assign decks and Path units, and see how your learners are doing. Learners share only a short summary (streak, reviews this week, words known, assignment progress), never their full progress." />
      {deckCode && <SharedDeck code={deckCode} />}
      {!syncConfigured || !sb ? (
        <p className="card-flat p-4 text-sm">Classes and shared decks need cloud sync. Set up Supabase as described under <Link href="/account" className="font-semibold text-accent">Account</Link>.</p>
      ) : !email || !userId ? (
        <p className="card-flat p-4 text-sm"><Link href="/account" className="font-semibold text-accent">Sign in</Link> to create decks, join a class or teach one.</p>
      ) : <SignedIn uid={userId} />}
    </div>
  );
}

/* ---------- someone opened a shared deck link ---------- */
function SharedDeck({ code }: { code: string }) {
  const s = useAppState();
  const sb = getSupabase();
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!sb) return;
    openDeck(sb, code).then(setDeck, (e) => setErr(errText(e)));
  }, [sb, code]);
  if (!sb) return null;
  if (err) return <p className="text-sm text-accent">{err}</p>;
  if (deck === undefined) return <p className="text-muted">Opening the deck…</p>;
  if (deck === null) return <p className="card-flat p-4 text-sm">No deck with the code {code}.</p>;
  const fresh = deck.words.filter((w) => !s.cards[w.id]);
  return (
    <section className="card space-y-3 p-5">
      <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-lg font-semibold">{deck.title}</h2><Badge>{deck.words.length} words</Badge></div>
      {deck.description && <p className="text-sm text-muted">{deck.description}</p>}
      <ul className="flex flex-wrap gap-1.5">{deck.words.slice(0, 60).map((w) => <li key={w.zh} className="rounded-lg bg-card2 px-2 py-0.5" title={`${w.py} · ${w.en}`}><span className="hanzi">{w.zh}</span> <span className="text-xs text-muted">{w.en.split(";")[0]}</span></li>)}</ul>
      {added ? <p className="text-sm text-good"><Check size={14} className="mr-1 inline" />Added. They&apos;re in your reviews now. <Link href="/flashcards?deck=due" className="font-semibold underline">Start</Link></p>
        : <button className="btn btn-primary" disabled={!fresh.length} onClick={() => { addFoundWords(fresh.map((w) => ({ ...w, sentence: "", src: deck.title }))); setAdded(true); }}><Plus size={16} /> {fresh.length ? `Add ${fresh.length} words to my review` : "You already have all of these"}</button>}
    </section>
  );
}

function SignedIn({ uid }: { uid: string }) {
  const sb = getSupabase()!;
  const [setup, setSetup] = useState(false);
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [classes, setClasses] = useState<{ teaching: Klass[]; joined: Klass[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      const [d, c] = await Promise.all([myDecks(sb, uid), myClasses(sb, uid)]);
      setDecks(d); setClasses(c); setErr(null);
    } catch (e) {
      const m = errText(e);
      if (notSetUp({ message: m })) setSetup(true); else setErr(m);
    }
  }, [sb, uid]);
  useEffect(() => { const t = setTimeout(() => void reload(), 0); return () => clearTimeout(t); }, [reload]);
  if (setup) return <p className="card-flat p-4 text-sm">The class tables aren&apos;t set up in your Supabase project yet. Run the &ldquo;Shared decks and classes&rdquo; block of <code>supabase/schema.sql</code> in the Supabase SQL editor, then reload.</p>;
  if (err) return <p className="text-sm text-accent" role="alert">{err}</p>;
  if (!decks || !classes) return <p className="text-muted">Loading…</p>;
  return (
    <>
      <JoinedClasses uid={uid} classes={classes.joined} onChange={reload} />
      <Decks uid={uid} decks={decks} onChange={reload} />
      <Teaching uid={uid} classes={classes.teaching} decks={decks} onChange={reload} />
    </>
  );
}

/* ---------- learner: classes I'm in ---------- */
function JoinedClasses({ uid, classes, onChange }: { uid: string; classes: Klass[]; onChange: () => void }) {
  const sb = getSupabase()!;
  const s = useAppState();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [asg, setAsg] = useState<Assignment[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  useEffect(() => {
    let live = true;
    listAssignments(sb, classes.map((c) => c.id)).then(async (list) => {
      if (!live) return;
      setAsg(list);
      const p: Record<string, number> = {};
      for (const a of list) p[a.id] = await assignmentProgress(getState(), a, a.kind === "deck" ? (await openDeck(sb, a.ref).catch(() => null))?.words : undefined);
      if (live) setProgress(p);
    }, () => {});
    return () => { live = false; };
  }, [sb, classes, s.cards]);
  const join = async () => {
    setMsg(null);
    try { const n = await joinClass(sb, code, name); setMsg(`Joined ${n}.`); setCode(""); await shareStats(sb, uid, getState(), true); onChange(); }
    catch (e) { setMsg(errText(e)); }
  };
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} /> Your classes</h2>
      {classes.map((c) => (
        <div key={c.id} className="card p-4">
          <div className="flex items-center gap-2"><span className="font-semibold">{c.name}</span>
            <button className="ml-auto text-xs text-muted underline" onClick={async () => { if (confirm(`Leave ${c.name}?`)) { await leaveClass(sb, c.id, uid); onChange(); } }}>Leave</button></div>
          <ul className="mt-2 space-y-2">
            {asg.filter((a) => a.class_id === c.id).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1">{a.title}{a.due && <span className="text-muted"> · due {a.due}</span>}</span>
                <Progress className="w-24" value={progress[a.id] ?? 0} tone="good" label={`${a.title} progress`} />
                <span className="w-10 text-right text-xs">{progress[a.id] ?? 0}%</span>
                {a.kind === "deck" ? <Link className="btn btn-sm" href={`/classes?deck=${a.ref}`}>Open deck</Link> : <Link className="btn btn-sm" href={`/learn/${a.ref.split("-")[1]}/${a.ref.split("-")[2]}`}>Open unit</Link>}
              </li>
            ))}
            {!asg.some((a) => a.class_id === c.id) && <li className="text-sm text-muted">No assignments yet.</li>}
          </ul>
        </div>
      ))}
      <div className="card-flat flex flex-wrap items-end gap-2 p-4">
        <label className="block"><span className="eyebrow">Class code</span><input className="input mt-1 w-32 uppercase" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} /></label>
        <label className="block flex-1"><span className="eyebrow">Your name, as the teacher will see it</span><input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></label>
        <button className="btn btn-primary" disabled={code.trim().length < 6 || !name.trim()} onClick={() => void join()}>Join</button>
        {msg && <p className="w-full text-sm" role="status">{msg}</p>}
      </div>
    </section>
  );
}

/* ---------- shared decks ---------- */
function Decks({ uid, decks, onChange }: { uid: string; decks: Deck[]; onChange: () => void }) {
  const sb = getSupabase()!;
  const s = useAppState();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const bankWords = Object.values(s.bank).map((b) => b.zh);
  const create = async () => {
    setBusy(true); setMsg(null);
    try {
      const words = await lookupWords(text.split(/[\n,，、;；\s]+/));
      if (!words.length) throw new Error("None of these were recognised as Chinese words.");
      await createDeck(sb, uid, { title, description: desc, words });
      setOpen(false); setTitle(""); setDesc(""); setText(""); onChange();
    } catch (e) { setMsg(errText(e)); }
    setBusy(false);
  };
  const link = (code: string) => `${window.location.origin}/classes?deck=${code}`;
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Layers size={18} /> Your shared decks</h2>
      {decks.length === 0 && !open && <p className="text-sm text-muted">Make a word list (your team&apos;s product terms, a client&apos;s vocabulary) and share it with a link.</p>}
      {decks.map((d) => (
        <div key={d.code} className="card flex flex-wrap items-center gap-2 p-3 text-sm">
          <span className="font-semibold">{d.title}</span><Badge>{d.words.length} words</Badge><Badge tone="sky">{d.code}</Badge>
          <span className="ml-auto flex gap-1">
            <button className="btn btn-sm" onClick={async () => { await navigator.clipboard.writeText(link(d.code)).catch(() => {}); setCopied(d.code); setTimeout(() => setCopied(null), 2000); }}><Copy size={13} /> {copied === d.code ? "Copied" : "Copy link"}</button>
            <button className="btn btn-sm" aria-label={`Delete ${d.title}`} onClick={async () => { if (confirm(`Delete ${d.title}?`)) { await deleteDeck(sb, d.id!); onChange(); } }}><Trash2 size={13} /></button>
          </span>
        </div>
      ))}
      {open ? (
        <div className="card space-y-3 p-4">
          <label className="block"><span className="eyebrow">Title</span><input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></label>
          <label className="block"><span className="eyebrow">Description (optional)</span><input className="input mt-1" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={500} /></label>
          <label className="block"><span className="eyebrow">Words: one per line, or separated by commas</span><textarea className="han input mt-1 min-h-32" value={text} onChange={(e) => setText(e.target.value)} placeholder={"现金流\n应收账款\n供应链"} /></label>
          {bankWords.length > 0 && <button className="text-sm text-accent underline" onClick={() => setText((t) => [t, ...bankWords].filter(Boolean).join("\n"))}>Add my {bankWords.length} saved words</button>}
          <div className="flex gap-2"><button className="btn btn-primary" disabled={busy || !title.trim() || !text.trim()} onClick={() => void create()}>{busy ? "Looking up words…" : "Create deck"}</button><button className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
          {msg && <p className="text-sm text-accent">{msg}</p>}
        </div>
      ) : <button className="btn" onClick={() => setOpen(true)}><Plus size={15} /> New deck</button>}
    </section>
  );
}

/* ---------- teacher ---------- */
function Teaching({ uid, classes, decks, onChange }: { uid: string; classes: Klass[]; decks: Deck[]; onChange: () => void }) {
  const sb = getSupabase()!;
  const [name, setName] = useState("");
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><GraduationCap size={18} /> Classes you teach</h2>
      {classes.map((c) => <TeachClass key={c.id} c={c} decks={decks} onChange={onChange} />)}
      <div className="card-flat flex flex-wrap items-end gap-2 p-4">
        <label className="block flex-1"><span className="eyebrow">New class</span><input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Shanghai finance team" maxLength={80} /></label>
        <button className="btn btn-primary" disabled={!name.trim()} onClick={async () => { await createClass(sb, uid, name); setName(""); onChange(); }}>Create</button>
      </div>
    </section>
  );
}

function TeachClass({ c, decks, onChange }: { c: Klass; decks: Deck[]; onChange: () => void }) {
  const sb = getSupabase()!;
  const [asg, setAsg] = useState<Assignment[]>([]);
  const [mem, setMem] = useState<MemberRow[]>([]);
  const [kind, setKind] = useState<"deck" | "unit">(decks.length ? "deck" : "unit");
  const [deck, setDeck] = useState(decks[0]?.code ?? "");
  const [level, setLevel] = useState(1);
  const [unit, setUnit] = useState(1);
  const [due, setDue] = useState("");
  const load = useCallback(async () => {
    const [a, m] = await Promise.all([listAssignments(sb, [c.id]), listMembers(sb, c.id)]);
    setAsg(a); setMem(m);
  }, [sb, c.id]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);
  const add = async () => {
    const d = decks.find((x) => x.code === deck);
    await addAssignment(sb, kind === "deck"
      ? { class_id: c.id, kind, ref: deck, title: d?.title ?? deck, due: due || null }
      : { class_id: c.id, kind, ref: `unit-${level}-${unit}`, title: `${levelLabel(level)} · Unit ${unit}`, due: due || null });
    void load();
  };
  return (
    <div className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{c.name}</span>
        <span className="text-sm text-muted">Join code</span><Badge tone="sky">{c.join_code}</Badge>
        <button className="ml-auto text-xs text-muted underline" onClick={async () => { if (confirm(`Delete the class ${c.name}? Members and assignments are removed.`)) { await deleteClass(sb, c.id); onChange(); } }}>Delete class</button>
      </div>
      <div>
        <div className="eyebrow mb-1">Assignments</div>
        <ul className="space-y-1 text-sm">
          {asg.map((a) => <li key={a.id} className="flex items-center gap-2">{a.title}{a.due && <span className="text-muted">· due {a.due}</span>}<button className="ml-auto text-muted hover:text-accent" aria-label={`Remove ${a.title}`} onClick={async () => { await removeAssignment(sb, a.id); void load(); }}><Trash2 size={13} /></button></li>)}
          {!asg.length && <li className="text-muted">None yet.</li>}
        </ul>
        <div className="mt-2 flex flex-wrap items-end gap-2 text-sm">
          <select className="input w-auto py-1" value={kind} onChange={(e) => setKind(e.target.value as "deck" | "unit")} aria-label="Assignment type"><option value="unit">Path unit</option><option value="deck" disabled={!decks.length}>Shared deck</option></select>
          {kind === "deck" ? (
            <select className="input w-auto py-1" value={deck} onChange={(e) => setDeck(e.target.value)} aria-label="Deck">{decks.map((d) => <option key={d.code} value={d.code}>{d.title}</option>)}</select>
          ) : (
            <>
              <select className="input w-auto py-1" value={level} onChange={(e) => { setLevel(+e.target.value); setUnit(1); }} aria-label="Level">{[1, 2, 3, 4, 5, 6, 7].map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}</select>
              <select className="input w-auto py-1" value={unit} onChange={(e) => setUnit(+e.target.value)} aria-label="Unit">{Array.from({ length: unitCount(level) }, (_, i) => <option key={i} value={i + 1}>Unit {i + 1}</option>)}</select>
            </>
          )}
          <input type="date" className="input w-auto py-1" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date (optional)" />
          <button className="btn btn-sm btn-primary" onClick={() => void add()}><Plus size={13} /> Assign</button>
        </div>
      </div>
      <div>
        <div className="eyebrow mb-1">Members · {mem.length}</div>
        {mem.length === 0 ? <p className="text-sm text-muted">Share the join code: learners enter it under Classes.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="py-1 pr-3 font-medium">Name</th><th className="pr-3 font-medium">Streak</th><th className="pr-3 font-medium">Last 7 days</th><th className="pr-3 font-medium">Words known</th>{asg.map((a) => <th key={a.id} className="pr-3 font-medium">{a.title}</th>)}<th /></tr></thead>
              <tbody>
                {mem.map((m) => (
                  <tr key={m.user_id} className="border-t border-line">
                    <td className="py-1.5 pr-3">{m.display_name}<div className="text-xs text-muted">{m.stats?.lastActive ? `active ${m.stats.lastActive}` : "no activity shared yet"}</div></td>
                    <td className="pr-3">{m.stats?.streak ?? "—"}</td>
                    <td className="pr-3">{m.stats?.reviews7 ?? "—"}</td>
                    <td className="pr-3">{m.stats?.known ?? "—"}</td>
                    {asg.map((a) => <td key={a.id} className="pr-3">{m.stats?.assignments?.[a.id] !== undefined ? `${m.stats.assignments[a.id]}%` : "—"}</td>)}
                    <td><button className="text-muted hover:text-accent" aria-label={`Remove ${m.display_name}`} onClick={async () => { if (confirm(`Remove ${m.display_name} from the class?`)) { await removeMember(sb, c.id, m.user_id); void load(); } }}><Trash2 size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
