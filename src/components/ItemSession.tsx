"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { resolveItems, type Item } from "@/lib/items";
import { getState, recordResult } from "@/lib/store";
import { Empty, Progress } from "./ui";
import { ItemReview } from "./ItemReview";

/** Run through practice items (due practice cards or fresh ones); each result goes to `recordResult`. */
export function ItemSession({ keys, title, onExit, onFinish, exitLabel = "Back" }: {
  keys: string[]; title: string; onExit?: () => void; onFinish?: (stats: { done: number; ok: number }) => void; exitLabel?: string;
}) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [i, setI] = useState(0);
  const [stats, setStats] = useState({ done: 0, ok: 0 });
  useEffect(() => {
    let live = true;
    resolveItems(keys, getState()).then((x) => live && setItems(x), () => live && setItems([]));
    return () => { live = false; };
    // the key list is a snapshot taken when the session starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const item = items?.[i];
  useEffect(() => { if (items && !item) onFinish?.(stats); }, [items, item, stats, onFinish]);

  if (!items) return <p className="text-muted">Preparing…</p>;
  if (!item) {
    return stats.done === 0
      ? <Empty title="Nothing due here">All caught up.</Empty>
      : <div className="card pop p-6 text-center"><p className="text-lg font-semibold">{stats.done} practice items · {Math.round((stats.ok / stats.done) * 100)}% right</p><p className="text-sm text-muted">Misses come back on their own, scheduled like flashcards.</p></div>;
  }
  const done = (pct: number) => {
    // grammar patterns and characters stay on a schedule once practised; other items only after a miss
    recordResult(item.key, pct, { schedule: /^(gp|ch|cp|ph):/.test(item.key) });
    setStats((s) => ({ done: s.done + 1, ok: s.ok + (pct >= 60 ? 1 : 0) }));
    setI((x) => x + 1);
  };
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3 text-sm">
        {onExit && <button onClick={onExit} className="flex items-center gap-1 text-muted hover:text-fg"><ArrowLeft size={15} /> {exitLabel}</button>}
        <span className="font-semibold">{title}</span>
        <span className="ml-auto text-muted">{items.length - i} left</span>
      </div>
      <Progress label="Session progress" value={(i / items.length) * 100} className="mb-4" />
      <ItemReview key={item.key + i} item={item} onDone={done} />
    </div>
  );
}
