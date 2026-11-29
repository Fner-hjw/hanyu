"use client";

import { useEffect, useState } from "react";
import { Keyboard, RotateCcw } from "lucide-react";
import { ImeTask } from "@/components/ImeTask";
import { PageHeader, Progress } from "@/components/ui";
import { levelLabel, loadLevel, OFFLINE_MISSING, type Word } from "@/lib/data";
import { getImeIndex, homophoneCount, type Candidate, type ImeIndex } from "@/lib/ime";
import { addConfusion, getState, isLearned, recordResult, useHydrated } from "@/lib/store";

const ROUND = 10;

export default function Page() {
  return useHydrated() ? <Typing /> : null;
}

/** words for a round: ones you've learned first, preferring words with homophones (where picking matters) */
async function pickRound(level: number, idx: ImeIndex): Promise<Word[]> {
  const s = getState();
  const words = (await loadLevel(level)).filter((w) => w.zh.length <= 4 && /[a-z]/i.test(w.py));
  const score = (w: Word) => (isLearned(s, w.id) ? 2 : 0) + Math.min(2, homophoneCount(idx, w)) + Math.random() * 1.5;
  return words.sort((a, b) => score(b) - score(a)).slice(0, ROUND);
}

function Typing() {
  const [idx, setIdx] = useState<ImeIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(() => Math.min(6, Math.max(1, Number(/^hsk-(\d)$/.exec(getState().settings.deck)?.[1] ?? getState().settings.targetLevel - 1))));
  const [round, setRound] = useState<Word[] | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [n, setN] = useState(0);

  useEffect(() => { getImeIndex().then(setIdx, (e) => setError(String(e instanceof Error ? e.message : e))); }, []);
  // a new round whenever the level changes or "Another round" is pressed
  useEffect(() => {
    if (!idx) return;
    let live = true;
    pickRound(level, idx).then(
      (r) => { if (live) { setRound(r); setI(0); setScore(0); } },
      (e) => live && setError(String(e instanceof Error ? e.message : e)),
    );
    return () => { live = false; };
  }, [idx, level, n]);

  const done = (pct: number, picked: Candidate | null) => {
    const w = round![i];
    recordResult(`ime:${w.id}`, pct);
    if (pct < 60 && picked?.id && picked.id !== w.id) addConfusion(w.id, picked.id);
    if (pct >= 60) setScore((x) => x + 1);
    setI((x) => x + 1);
  };

  if (error) return <p className="text-accent">{error === OFFLINE_MISSING ? error : `Couldn’t load words: ${error}`}</p>;
  const w = round?.[i];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Typing" subtitle="Most Chinese you write at work is typed: pinyin in, characters out. Practise picking the right characters among words that sound the same." />
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Level">
        {[1, 2, 3, 4, 5, 6].map((l) => <button key={l} className="chip" data-active={level === l} onClick={() => { setLevel(l); setRound(null); }}>{levelLabel(l)}</button>)}
      </div>
      {!idx || !round ? <p className="text-muted">Loading the word list…</p> : w ? (
        <>
          <div className="mb-2 flex items-center gap-3 text-xs text-muted"><span>{i + 1}/{round.length}</span><Progress className="flex-1" value={(i / round.length) * 100} /></div>
          <div className="card p-6 sm:p-8"><ImeTask key={w.id + i} word={w} idx={idx} onDone={done} /></div>
          <p className="mt-3 text-center text-xs text-muted">Misses come back in practice review; picking a wrong homophone saves the pair under Look-alikes.</p>
        </>
      ) : (
        <div className="card pop p-8 text-center">
          <Keyboard className="mx-auto text-accent" size={32} />
          <p className="mt-2 text-lg font-semibold">{score} / {round.length} typed right</p>
          <button className="btn btn-primary mt-4" onClick={() => { setRound(null); setN((x) => x + 1); }}><RotateCcw size={15} /> Another round</button>
        </div>
      )}
    </div>
  );
}
