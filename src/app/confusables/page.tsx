"use client";

import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import { CONFUSABLES, type ConfusableSet } from "@/data/confusables";
import { ItemSession } from "@/components/ItemSession";
import { SpeakButton } from "@/components/Speak";
import { Badge, PageHeader, plural } from "@/components/ui";
import { useAsync } from "@/lib/data";
import { resolveIds } from "@/lib/resolve";
import { useAppState, useHydrated } from "@/lib/store";

export default function Page() {
  return useHydrated() ? <Confusables /> : null;
}

const drillKeys = (set: ConfusableSet) => set.drills.map((_, i) => `cs:${set.id}:${i}`);

function Confusables() {
  const s = useAppState();
  const [run, setRun] = useState<{ title: string; keys: string[] } | null>(null);
  const pairs = Object.entries(s.confusions).sort(([, a], [, b]) => b.count - a.count || b.last.localeCompare(a.last));
  const pairKey = pairs.map(([k]) => k).join(",");
  const words = useAsync(() => resolveIds([...new Set(pairs.flatMap(([k]) => k.split("|")))], s), [pairKey]);
  const byId = useMemo(() => new Map((words.data ?? []).map((w) => [w.id, w])), [words.data]);
  const mixups = pairs.map(([k, c]) => ({ key: k, count: c.count, ws: k.split("|").map((id) => byId.get(id)) })).filter((p) => p.ws.every(Boolean));

  if (run) return <ItemSession key={run.title} keys={run.keys} title={run.title} onExit={() => setRun(null)} exitLabel="All sets" />;

  const mixAll = () => {
    const keys = CONFUSABLES.flatMap(drillKeys).sort(() => Math.random() - 0.5).slice(0, 12);
    setRun({ title: "Mixed contrast drill", keys });
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Look-alikes" subtitle="Characters that look alike and words that overlap in meaning, side by side with drills. Pairs you mix up in quizzes and games are collected here too."
        actions={<button className="btn btn-primary" onClick={mixAll}><Play size={16} /> Mixed drill</button>} />

      <section>
        <h2 className="mb-1 text-lg font-semibold">Your mix-ups</h2>
        {mixups.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet. When you pick the wrong word in a quiz or the matching game, the pair is saved here. Pairs you mix up twice get a contrast card that comes back in practice review.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Pairs you picked by mistake in quizzes and games.</p>
            <ul className="card mb-3 divide-y divide-line overflow-hidden">
              {mixups.slice(0, 30).map((p) => (
                <li key={p.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                  {p.ws.map((w) => w && (
                    <span key={w.id} className="flex min-w-0 items-center gap-1.5">
                      <SpeakButton text={w.zh} size="sm" rate={0.8} />
                      <span className="hanzi text-xl">{w.zh}</span><span className="text-sm text-accent">{w.py}</span>
                      <span className="max-w-[12rem] truncate text-sm text-muted">{w.en.split(";")[0]}</span>
                    </span>
                  ))}
                  <span className="ml-auto"><Badge tone={p.count >= 2 ? "accent" : "muted"}>{p.count}×</Badge></span>
                </li>
              ))}
            </ul>
            <button className="btn" onClick={() => setRun({ title: "Your mix-ups", keys: mixups.slice(0, 15).map((p) => `conf:${p.key}`) })}>
              <Play size={15} /> Drill {plural(Math.min(15, mixups.length), "pair")}
            </button>
          </>
        )}
      </section>

      {(["chars", "words"] as const).map((kind) => (
        <section key={kind}>
          <h2 className="mb-3 text-lg font-semibold">{kind === "chars" ? "Characters that look alike" : "Words that overlap"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CONFUSABLES.filter((c) => c.kind === kind).map((c) => {
              const missed = drillKeys(c).filter((k) => s.mistakes[k]).length;
              return (
                <div key={c.id} className="card flex flex-col gap-2 p-4">
                  <div className="flex items-center gap-2"><span className="font-semibold">{c.title}</span><Badge>HSK {c.level}</Badge>{missed > 0 && <Badge tone="accent">{missed} missed</Badge>}</div>
                  <ul className="space-y-0.5">
                    {c.items.map((i) => (
                      <li key={i.zh} className="flex items-center gap-2">
                        <SpeakButton text={i.zh} size="sm" rate={0.8} />
                        <span className="hanzi text-xl">{i.zh}</span><span className="text-sm text-accent">{i.py}</span><span className="text-sm text-muted">{i.en}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm text-muted">{c.tip}</p>
                  <button className="btn btn-sm mt-auto self-start" onClick={() => setRun({ title: c.title, keys: drillKeys(c) })}><Play size={14} /> Drill ({c.drills.length})</button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
