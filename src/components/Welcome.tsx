"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Compass, Play } from "lucide-react";
import { levelLabel } from "@/lib/data";
import { updateSettings, useAppState } from "@/lib/store";
import { FieldPicker } from "./FieldPicker";

const PACES: [number, string, string][] = [
  [5, "Light", "about 10 minutes a day"],
  [10, "Steady", "about 15–20 minutes a day"],
  [20, "Intensive", "30+ minutes a day"],
];

/** first-run setup: level, work fields, daily pace, then straight into the first session */
export function Welcome() {
  const s = useAppState();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<number | null>(null);
  const finish = () => updateSettings({ onboarded: true });
  const steps = ["Your level", "Your work", "Your pace"];

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="welcome-title">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 id="welcome-title" className="text-lg font-semibold">Welcome! Let&apos;s set up your plan <span className="hanzi text-accent">欢迎</span></h2>
        <button className="text-xs text-muted underline" onClick={finish}>Skip</button>
      </div>
      <ol className="mb-4 flex gap-2 text-xs" aria-label="Steps">
        {steps.map((t, i) => <li key={t} aria-current={i === step ? "step" : undefined} className={`rounded-full px-2.5 py-1 ${i === step ? "bg-accent text-accent-fg" : i < step ? "bg-accent-soft" : "bg-card2 text-muted"}`}>{i + 1}. {t}</li>)}
      </ol>

      {step === 0 && (
        <div>
          <p className="mb-3 text-sm">How much Chinese do you know? New words will start at this level.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <button className={`rounded-xl border p-3 text-left ${level === 1 ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"}`} onClick={() => setLevel(1)}>
              <div className="font-semibold">Just starting</div><div className="text-xs text-muted">Begin with HSK 1</div>
            </button>
            <Link href="/test" onClick={() => updateSettings({ onboarded: true })} className="rounded-xl border border-line p-3 text-left hover:bg-card2">
              <div className="flex items-center gap-1.5 font-semibold"><Compass size={15} /> Not sure</div><div className="text-xs text-muted">Take the 5–10 minute level check; it sets your starting level</div>
            </Link>
            <div className={`rounded-xl border p-3 ${level && level > 1 ? "border-accent bg-accent-soft" : "border-line"}`}>
              <label className="font-semibold" htmlFor="start-level">I know my level</label>
              <select id="start-level" className="input mt-1 py-1 text-sm" value={level && level > 1 ? level : ""} onChange={(e) => setLevel(+e.target.value)}>
                <option value="" disabled>Choose…</option>
                {[2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>New words from {levelLabel(l)}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button className="btn btn-primary" disabled={!level} onClick={() => { updateSettings({ pathLevel: level!, deck: `hsk-${level}`, targetLevel: Math.max(level! + 1, Math.min(6, s.settings.targetLevel)) }); setStep(1); }}>
              Next <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <p className="mb-3 text-sm">Which work vocabulary do you need? Office essentials are for everyone; add your fields. About a third of your daily new words will come from them.</p>
          <FieldPicker />
          <div className="mt-4 flex justify-between">
            <button className="btn" onClick={() => setStep(0)}><ArrowLeft size={15} /> Back</button>
            <button className="btn btn-primary" onClick={() => setStep(2)}>Next <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <p className="mb-3 text-sm">How many new words a day? Reviews grow with it: roughly five reviews per new word once you&apos;re under way.</p>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Daily pace">
            {PACES.map(([n, label, time]) => (
              <button key={n} role="radio" aria-checked={s.settings.newPerDay === n} onClick={() => updateSettings({ newPerDay: n, dailyGoal: n * 3 })}
                className={`rounded-xl border p-3 text-left ${s.settings.newPerDay === n ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"}`}>
                <div className="font-semibold">{label} · {n} new words</div><div className="text-xs text-muted">{time}</div>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-2">
            <button className="btn" onClick={() => setStep(1)}><ArrowLeft size={15} /> Back</button>
            <Link href="/session" className="btn btn-primary" onClick={finish}><Play size={15} /> Start my first session</Link>
          </div>
          <p className="mt-3 text-xs text-muted">You can change all of this later: level on the Path, fields in Review, pace under Today → Settings.</p>
        </div>
      )}
    </section>
  );
}
