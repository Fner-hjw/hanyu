"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Ear, Keyboard, Layers, Quote, Repeat } from "lucide-react";
import { BIZ_WORDS, DECKS, fieldWords, LEVEL_SIZES, levelLabel, OFFLINE_MISSING } from "@/lib/data";
import { FieldPicker } from "@/components/FieldPicker";
import { deckCounts, planSession } from "@/lib/resolve";
import { dueCount, PROD_UNLOCK_DAYS, skillOfMode, todayKey, updateSettings, useAppState, useHydrated, type AppState } from "@/lib/store";
import { CardSession } from "@/components/CardSession";
import { Badge, PageHeader } from "@/components/ui";

type Mode = AppState["settings"]["direction"];
const MODES: { id: Mode; label: string; icon: typeof Layers; desc: string }[] = [
  { id: "zh-en", label: "Recognise", icon: Layers, desc: "See 汉字, recall the meaning" },
  { id: "en-zh", label: "Recall", icon: Repeat, desc: "See English, produce the Chinese" },
  { id: "listen", label: "Listen", icon: Ear, desc: "Hear it, recall the meaning" },
  { id: "type", label: "Type pinyin", icon: Keyboard, desc: "Type the reading — auto-graded" },
  { id: "cloze", label: "Cloze", icon: Quote, desc: "Fill the gap in a real sentence" },
];

export default function Page() {
  return <Suspense fallback={null}><Flashcards /></Suspense>;
}

function Flashcards() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const [deck, setDeck] = useState<string | null>(params.get("deck"));
  if (!hydrated) return null;
  return deck ? <SessionLoader key={deck} deck={deck} onExit={() => setDeck(null)} /> : <Picker onPick={setDeck} />;
}

/* ---------------- deck picker ---------------- */
function Picker({ onPick }: { onPick: (d: string) => void }) {
  const s = useAppState();
  const allDue = dueCount(s, "words");
  const itemsDue = dueCount(s, "items");
  const skill = skillOfMode(s.settings.direction);
  const mistakes = Object.keys(s.mistakes).length;
  const bank = Object.keys(s.bank).length;
  const room = Math.max(0, s.settings.newPerDay - (s.log[todayKey()]?.newCards ?? 0));
  const hsk = DECKS.filter((d) => d.kind === "hsk");
  const biz = DECKS.filter((d) => d.kind === "biz");
  const fields = DECKS.filter((d) => d.kind === "field");
  const mine = new Set(["office", ...(s.settings.fields ?? [])]);
  const phrasesDue = dueCount(s, Object.keys(s.cards).filter((k) => k.startsWith("ph:")));

  return (
    <div>
      <PageHeader title="Review" subtitle="Spaced repetition (FSRS) schedules every word right before you'd forget it. Pick a deck and a study mode." />

      <section className="card mb-6 p-5">
        <div className="eyebrow mb-3">Study mode</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODES.map(({ id, label, icon: Icon, desc }) => (
            <button key={id} onClick={() => updateSettings({ direction: id })}
              className={`rounded-xl border p-3 text-left transition-colors ${s.settings.direction === id ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"}`}>
              <Icon size={18} className="text-accent" />
              <div className="mt-1 text-sm font-semibold">{label}</div>
              <div className="text-[0.7rem] leading-tight text-muted">{desc}</div>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Each word keeps a separate memory per skill: <b className="text-fg">recognising</b> (Recognise, Type pinyin), <b className="text-fg">producing</b> (Recall, Cloze)
          and <b className="text-fg">hearing</b> it (Listen). New words start in recognition; their listening cards open once you&apos;ve passed a review, and production
          cards once you&apos;ve remembered the word for {PROD_UNLOCK_DAYS}+ days.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={s.settings.showPinyin} onChange={(e) => updateSettings({ showPinyin: e.target.checked })} /> Pinyin on the front</label>
          <span className="text-muted">New words left today: <b className="text-fg">{room}</b> / {s.settings.newPerDay}</span>
        </div>
      </section>

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <button className="card p-4 text-left hover:-translate-y-0.5 disabled:opacity-50" disabled={!allDue} onClick={() => onPick("due")}>
          <div className="eyebrow">All decks</div><div className="mt-1 text-2xl font-bold">{allDue}</div><div className="text-sm text-muted">word cards due, every skill</div>
        </button>
        <Link href="/practice/review" className="card p-4 text-left hover:-translate-y-0.5">
          <div className="eyebrow">Practice cards</div><div className="mt-1 text-2xl font-bold">{itemsDue}</div><div className="text-sm text-muted">sentences, grammar, characters due</div>
        </Link>
        <button className="card p-4 text-left hover:-translate-y-0.5 disabled:opacity-50" disabled={!mistakes} onClick={() => onPick("mistakes")}>
          <div className="eyebrow">Mistakes</div><div className="mt-1 text-2xl font-bold">{mistakes}</div><div className="text-sm text-muted">words you got wrong</div>
        </button>
        <button className="card p-4 text-left hover:-translate-y-0.5 disabled:opacity-50" disabled={!bank} onClick={() => onPick("bank")}>
          <div className="eyebrow">My word bank</div><div className="mt-1 text-2xl font-bold">{bank}</div><div className="text-sm text-muted">saved from reading</div>
        </button>
      </div>

      <h2 className="mb-3 font-semibold">HSK decks</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {hsk.map((d) => {
          const c = deckCounts(s, d.id, LEVEL_SIZES[d.level!], undefined, skill);
          return (
            <button key={d.id} onClick={() => onPick(d.id)} className="card p-4 text-left hover:-translate-y-0.5">
              <div className="font-semibold">{d.title}</div>
              <div className="text-xs text-muted">{d.subtitle}</div>
              <div className="mt-3 flex gap-1.5">{c.due > 0 && <Badge tone="accent">{c.due} due</Badge>}<Badge>{c.unseen.toLocaleString()} new</Badge></div>
            </button>
          );
        })}
      </div>

      <Link href="/toolkit?tab=phrases" className="card mb-4 flex items-center gap-3 p-4 hover:-translate-y-0.5">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Work phrases</span>
          <span className="block text-sm text-muted">127 ready-made phrases for meetings, calls, emails and negotiations{phrasesDue ? ` · ${phrasesDue} due` : ""}</span>
        </span>
        {phrasesDue > 0 && <Badge tone="accent">{phrasesDue} due</Badge>}
      </Link>
      <h2 className="mb-1 font-semibold">Work vocabulary</h2>
      <p className="mb-3 text-sm text-muted">Your fields first. Office essentials are for everyone; add the fields you work in.</p>
      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[...fields.filter((d) => mine.has(d.field!)), ...fields.filter((d) => !mine.has(d.field!))].map((d) => {
          const ids = fieldWords(d.field!).map((w) => w.id);
          const c = deckCounts(s, d.id, ids.length, ids, skill);
          const isMine = mine.has(d.field!);
          return (
            <button key={d.id} onClick={() => onPick(d.id)} className={`card p-4 text-left hover:-translate-y-0.5 ${isMine ? "ring-1 ring-accent/30" : ""}`}>
              <div className="font-semibold">{d.title}</div>
              <div className="text-xs text-muted">{d.subtitle}{isMine ? " · your field" : ""}</div>
              <div className="mt-3 flex gap-1.5">{c.due > 0 && <Badge tone="accent">{c.due} due</Badge>}<Badge>{c.unseen} new</Badge></div>
            </button>
          );
        })}
      </div>
      <details className="mb-2 text-sm">
        <summary className="cursor-pointer font-semibold text-accent">Choose your fields</summary>
        <div className="mt-3"><FieldPicker compact /></div>
      </details>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-accent">Decks by topic</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {biz.map((d) => {
            const ids = (d.topic ? BIZ_WORDS.filter((w) => w.topic === d.topic) : BIZ_WORDS).map((w) => w.id);
            const c = deckCounts(s, d.id, ids.length, ids, skill);
            return (
              <button key={d.id} onClick={() => onPick(d.id)} className="card p-4 text-left hover:-translate-y-0.5">
                <div className="font-semibold">{d.title}</div>
                <div className="text-xs text-muted">{d.subtitle}</div>
                <div className="mt-3 flex gap-1.5">{c.due > 0 && <Badge tone="accent">{c.due} due</Badge>}<Badge>{c.unseen} new</Badge></div>
              </button>
            );
          })}
        </div>
      </details>
    </div>
  );
}

/* ---------------- session ---------------- */
function deckTitle(deck: string) {
  const u = /^unit-(\d)-(\d+)$/.exec(deck);
  if (u) return `${levelLabel(+u[1])} · Unit ${u[2]}`;
  return ({ due: "All due cards", mistakes: "Mistakes", bank: "My word bank" } as Record<string, string>)[deck] ?? DECKS.find((d) => d.id === deck)?.title ?? deck;
}

function SessionLoader({ deck, onExit }: { deck: string; onExit: () => void }) {
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof planSession>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    // snapshot the state once: the queue shouldn't reshuffle while we review
    import("@/lib/store").then(({ getState }) => planSession(deck, getState())).then((p) => live && setPlan(p), (e) => live && setError(String(e)));
    return () => { live = false; };
  }, [deck]);
  if (error) return <p className="text-accent">{error === OFFLINE_MISSING ? error : `Couldn’t load deck: ${error}`}</p>;
  if (!plan) return <p className="text-muted">Preparing your session…</p>;
  return <CardSession title={deckTitle(deck)} plan={plan} onExit={onExit} />;
}

