"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronRight, Dumbbell, Layers, Play, Repeat, Sparkles } from "lucide-react";
import { CardSession } from "@/components/CardSession";
import { ItemSession } from "@/components/ItemSession";
import { PageHeader, plural } from "@/components/ui";
import { FOCUS_LABEL, planDaily, type DailyPlan } from "@/lib/daily";
import { levelLabel, OFFLINE_MISSING } from "@/lib/data";
import { getState, useHydrated } from "@/lib/store";

type StepId = "reviews" | "new" | "practice" | "focus";

export default function Page() {
  return useHydrated() ? <Daily /> : null;
}

function Daily() {
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<StepId | null>(null);
  const [done, setDone] = useState<Partial<Record<StepId, string>>>({});

  useEffect(() => {
    let live = true;
    // planned once from a snapshot: the session shouldn't reshuffle as you work through it
    planDaily(getState()).then((p) => live && setPlan(p), (e) => live && setError(String(e instanceof Error ? e.message : e)));
    return () => { live = false; };
  }, []);

  const finish = useCallback((id: StepId, summary: string) => {
    setDone((d) => ({ ...d, [id]: summary }));
    setStep(null);
  }, []);

  if (error) return <p className="text-accent">{error === OFFLINE_MISSING ? error : `Couldn’t plan today’s session: ${error}`}</p>;
  if (!plan) return <p className="text-muted">Planning today’s session…</p>;

  const steps: { id: StepId; title: string; desc: string; count: number; icon: typeof Layers }[] = [
    { id: "reviews", title: "Reviews", desc: plan.reviewsLeft ? `the most overdue word cards (${plan.reviewsLeft} more wait in Review)` : "word cards due today, every skill", count: plan.reviews.queue.length, icon: Repeat },
    { id: "new", title: "New words", desc: (plan.unit ? `from ${levelLabel(plan.unit.level)} · Unit ${plan.unit.unit} of the Path` : "from the Path") + (plan.fieldNew ? `, plus ${plan.fieldNew} for your work` : ""), count: plan.newWords?.queue.length ?? 0, icon: Sparkles },
    { id: "practice", title: "Practice cards", desc: "sentences, grammar, characters and corrections due again", count: plan.practice.length, icon: Layers },
    { id: "focus", title: "Skills", desc: plan.focus.weakest ? `listening, speaking, grammar${plan.focus.counts.writing ? ", writing" : ""}, two work phrases, with extra ${FOCUS_LABEL[plan.focus.weakest].toLowerCase()} (your weakest)` : "a mix of skills", count: plan.focus.keys.length, icon: Dumbbell },
  ];
  const todo = steps.filter((x) => x.count > 0 && !done[x.id]);
  const next = todo[0];
  const total = steps.reduce((a, x) => a + x.count, 0);
  const minutes = Math.max(5, Math.round(plan.reviews.queue.length * 0.15 + (plan.newWords?.queue.length ?? 0) * 0.5 + plan.practice.length * 0.5 + plan.focus.keys.length * 0.7));

  if (step === "reviews") return <CardSession title="Daily session · Reviews" plan={plan.reviews} exitLabel="Session" onExit={() => setStep(null)} onFinish={(x) => finish("reviews", `${x.done} reviewed · ${x.done ? Math.round((x.good / x.done) * 100) : 0}% remembered`)} />;
  if (step === "new" && plan.newWords) return <CardSession title="Daily session · New words" plan={plan.newWords} exitLabel="Session" onExit={() => setStep(null)} onFinish={(x) => finish("new", `${plural(x.done, "card")} studied`)} />;
  if (step === "practice") return <ItemSession keys={plan.practice} title="Daily session · Practice cards" exitLabel="Session" onExit={() => setStep(null)} onFinish={(x) => finish("practice", `${x.done} done · ${x.done ? Math.round((x.ok / x.done) * 100) : 0}% right`)} />;
  if (step === "focus") return <ItemSession keys={plan.focus.keys} title="Daily session · Skills" exitLabel="Session" onExit={() => setStep(null)} onFinish={(x) => finish("focus", `${x.done} done · ${x.done ? Math.round((x.ok / x.done) * 100) : 0}% right`)} />;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Daily session" subtitle={total ? `About ${minutes} minutes today. Work through the steps in order; each one picks up where you left your learning.` : "Nothing planned right now."} />
      {plan.examDays !== null && plan.examDays > 0 && (
        <p className="card-flat mb-4 p-3 text-sm">
          {plan.examDays} days to your exam. New words follow the pace you need, and {plan.examDays <= 60 ? "listening and grammar get extra time." : "the skills block follows your weakest skill."}
          {plan.examDays <= 30 && <> Try a <Link href="/test" className="font-semibold text-accent">mock exam</Link> this week.</>}
        </p>
      )}
      <ol className="space-y-2">
        {steps.map((x, i) => {
          const finished = !!done[x.id];
          const empty = x.count === 0;
          const Icon = x.icon;
          return (
            <li key={x.id}>
              <button disabled={finished || empty} onClick={() => setStep(x.id)}
                className={`card flex w-full items-center gap-4 p-4 text-left transition-colors ${next?.id === x.id ? "ring-2 ring-accent/40" : ""} ${finished || empty ? "opacity-60" : "hover:bg-accent-soft"}`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${finished ? "bg-good/15 text-good" : "bg-accent-soft text-accent"}`}>{finished ? <Check size={20} /> : <Icon size={20} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{i + 1}. {x.title} {!empty && <span className="font-normal text-muted">· {x.count}</span>}</span>
                  <span className="block text-sm text-muted">{finished ? done[x.id] : empty ? "nothing for today" : x.desc}</span>
                </span>
                {!finished && !empty && <ChevronRight size={18} className="text-muted" />}
              </button>
            </li>
          );
        })}
      </ol>
      {next ? (
        <button className="btn btn-primary mt-5 w-full py-3" onClick={() => setStep(next.id)}><Play size={16} /> {Object.keys(done).length ? "Continue" : "Start"}: {next.title}</button>
      ) : (
        <div className="card pop mt-5 p-6 text-center">
          <div className="hanzi text-4xl text-accent">{total ? "今天完成了！" : "休息一下"}</div>
          <p className="mt-2 text-muted">{total ? "That's today's session done. Anything you missed is already scheduled to come back." : "No reviews or new words are waiting. Read something from the library or chat in Talk."}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/" className="btn">Today</Link>
            <Link href="/reader" className="btn">Read</Link>
          </div>
        </div>
      )}
    </div>
  );
}
