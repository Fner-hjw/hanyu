"use client";

import { Target } from "lucide-react";
import { weakGrammar } from "@/lib/grammarDiag";
import { useAppState } from "@/lib/store";
import { Badge } from "./ui";

/** the grammar points behind the learner's own mistakes, worst first */
export function WeakGrammar({ onOpen }: { onOpen: (id: string) => void }) {
  const s = useAppState();
  const weak = weakGrammar(s, 5);
  if (!weak.length) return null;
  return (
    <section className="card mb-5 p-5" aria-labelledby="weak-grammar">
      <h2 id="weak-grammar" className="flex items-center gap-2 font-semibold"><Target size={18} className="text-accent" /> Your weak spots</h2>
      <p className="mb-3 text-sm text-muted">From your own mistakes: corrections in Talk, Compose and Work writing, and grammar drills you missed. The daily session gives these extra practice.</p>
      <ul className="space-y-2">
        {weak.map((w) => (
          <li key={w.g.id}>
            <button className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left hover:bg-card2" onClick={() => onOpen(w.g.id)}>
              <span className="min-w-0 flex-1">
                <span className="han text-lg font-semibold">{w.g.pattern}</span> <span className="text-sm text-muted">· {w.g.title}</span>
                {w.examples[0] && <span className="han mt-0.5 block truncate text-sm text-muted">{w.examples[0]}</span>}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {w.fromWriting > 0 && <Badge tone="accent">{w.fromWriting} in your writing</Badge>}
                {w.fromDrills > 0 && <Badge>{w.fromDrills} in drills</Badge>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
