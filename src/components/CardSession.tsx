"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Info, PenLine } from "lucide-react";
import { Rating, type Grade } from "ts-fsrs";
import { sentenceAudio, type Word } from "@/lib/data";
import type { SessionPlan } from "@/lib/resolve";
import { checkPinyin } from "@/lib/pinyin";
import { playUrl, speak, stopAll } from "@/lib/audio";
import { isLeech, parseCardId, previewIntervals, reviewCard, SKILL_LABEL, skillOfMode, useAppState, type AppState, type Skill } from "@/lib/store";
import { Badge, Empty, Progress } from "./ui";
import { SpeakButton } from "./Speak";
import { WordSheet } from "./WordSheet";
import { LeechHelp } from "./LeechHelp";

type Mode = AppState["settings"]["direction"];

/** how a card is shown when the chosen mode belongs to another skill */
function modeFor(skill: Skill, preferred: Mode): Mode {
  if (skillOfMode(preferred) === skill) return preferred;
  return skill === "rec" ? "zh-en" : skill === "prod" ? "cloze" : "listen";
}
/**
 * Flashcard review over a planned queue of card ids (any skill). `onFinish` replaces the
 * end screen (used by the daily session to move on to the next step).
 */
export function CardSession({ title, plan, onExit, onFinish, exitLabel = "Decks" }: {
  title: string; plan: SessionPlan; onExit: () => void; onFinish?: (stats: { done: number; good: number; again: number }) => void; exitLabel?: string;
}) {
  const s = useAppState();
  const mode = s.settings.direction;
  const [queue, setQueue] = useState(plan.queue);
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<"exact" | "tones" | "wrong" | null>(null);
  const [stats, setStats] = useState({ done: 0, good: 0, again: 0 });
  const [details, setDetails] = useState<Word | null>(null);
  const [started] = useState(() => new Date());
  const inputRef = useRef<HTMLInputElement>(null);

  const cardId = queue[0];
  const parsed = cardId ? parseCardId(cardId) : null;
  const cardSkill: Skill = parsed?.type === "word" ? parsed.skill : "rec";
  const w = parsed?.type === "word" ? plan.words.get(parsed.wordId) : undefined;
  const ex = w?.ex.find((e) => e.zh.includes(w.zh));
  const want = modeFor(cardSkill, mode);
  const effMode: Mode = want === "cloze" && !ex ? "en-zh" : want;
  const card = cardId ? s.cards[cardId] : undefined;

  const playWord = useCallback((word: Word) => speak(word.zh, Math.min(s.settings.speed, 0.85)), [s.settings.speed]);

  // listening mode: play on show
  useEffect(() => {
    if (w && effMode === "listen" && !flipped) playWord(w);
  }, [w, effMode, flipped, playWord]);
  useEffect(() => { if (effMode === "type" && !flipped) inputRef.current?.focus(); }, [w, effMode, flipped]);

  const reveal = useCallback(() => {
    if (!w || flipped) return;
    if (effMode === "type") {
      const v = typed.trim() ? checkPinyin(typed, w.py) : "wrong";
      setVerdict(v);
    }
    setFlipped(true);
    if (ex?.id) playUrl(sentenceAudio(ex.id), ex.zh); else playWord(w);
  }, [w, flipped, effMode, typed, ex, playWord]);

  const rate = useCallback((g: Grade) => {
    if (!w || !cardId) return;
    stopAll();
    reviewCard(cardId, g);
    setStats((x) => ({ done: x.done + 1, good: x.good + (g >= Rating.Good ? 1 : 0), again: x.again + (g === Rating.Again ? 1 : 0) }));
    setFlipped(false); setTyped(""); setVerdict(null);
    setQueue((q) => (g === Rating.Again ? [...q.slice(1, 4), q[0], ...q.slice(4)] : q.slice(1)));
  }, [w, cardId]);

  const suggested: Grade | null = verdict === "exact" ? Rating.Good : verdict === "tones" ? Rating.Hard : verdict === "wrong" ? Rating.Again : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (details) return;
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA";
      if (!flipped && (e.key === "Enter" || (e.key === " " && !inInput))) { e.preventDefault(); reveal(); return; }
      if (flipped && !inInput) {
        if (e.key === "Enter" && suggested) { e.preventDefault(); rate(suggested); }
        else if (["1", "2", "3", "4"].includes(e.key)) rate(+e.key as Grade);
        else if (e.key === " ") { e.preventDefault(); rate(Rating.Good); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flipped, reveal, rate, suggested, details]);

  const preview = useMemo(() => (flipped && cardId ? previewIntervals(cardId, s) : null), [flipped, cardId, s]);

  useEffect(() => { if (!cardId && onFinish) onFinish(stats); }, [cardId, onFinish, stats]);

  if (!w && onFinish) return null;
  if (!w) {
    const mins = Math.max(1, Math.round((new Date().getTime() - started.getTime()) / 60000));
    return (
      <div className="mx-auto max-w-lg">
        {stats.done === 0 ? (
          <Empty title="Nothing to study in this deck right now">All caught up. Try another deck or raise your daily new-word limit on the Today page.</Empty>
        ) : (
          <div className="card pop p-8 text-center">
            <div className="hanzi text-5xl text-accent">太棒了！</div>
            <p className="mt-3 text-lg font-semibold">{stats.done} reviews in {mins} min</p>
            <p className="text-muted">{Math.round((stats.good / stats.done) * 100)}% remembered · {stats.again} sent back for another look</p>
          </div>
        )}
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn btn-primary" onClick={onExit}>Choose another deck</button>
          <Link href="/" className="btn">Today</Link>
        </div>
      </div>
    );
  }

  const remaining = queue.length;
  const total = plan.queue.length;
  const blanked = ex ? ex.zh.replace(w.zh, "＿".repeat([...w.zh].length)) : "";

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3 text-sm">
        <button onClick={onExit} className="flex items-center gap-1 text-muted hover:text-fg"><ArrowLeft size={15} /> {exitLabel}</button>
        <span className="font-semibold">{title}</span>
        <span className="ml-auto text-muted">{remaining} left</span>
      </div>
      <Progress label="Session progress" value={((total - Math.min(total, remaining)) / Math.max(1, total)) * 100} className="mb-4" />

      <div className="card relative min-h-[18rem] p-6 sm:p-8" onClick={() => effMode !== "type" && !flipped && reveal()}>
        <span className="absolute left-4 top-4 flex gap-1.5">
          {!card && <Badge tone="gold">{cardSkill === "rec" ? "New" : "Unlocked"}</Badge>}
          {plan.skill === "mixed" && <Badge>{SKILL_LABEL[cardSkill]}</Badge>}
          {isLeech(card) && <Badge tone="accent">Leech · {card!.lapses}× forgotten</Badge>}
        </span>
        <button className="absolute right-4 top-4 rounded-full p-1.5 text-muted hover:bg-accent-soft" aria-label="Word details" onClick={(e) => { e.stopPropagation(); setDetails(w); }}><Info size={18} /></button>

        {/* front */}
        <div className="flex flex-col items-center justify-center gap-3 pt-6 text-center">
          {(effMode === "zh-en" || effMode === "type") && (
            <>
              <div className="hanzi text-7xl leading-tight">{w.zh}</div>
              {s.settings.showPinyin && effMode !== "type" && !flipped && <div className="text-xl text-accent">{w.py}</div>}
              {effMode !== "type" && <SpeakButton text={w.zh} rate={0.8} />}
            </>
          )}
          {effMode === "en-zh" && !flipped && <div className="max-w-md text-2xl font-semibold">{w.en || "(no definition)"}</div>}
          {effMode === "listen" && !flipped && (<><div className="text-sm text-muted">Listen and recall the meaning</div><SpeakButton text={w.zh} rate={0.8} size="lg" /></>)}
          {effMode === "cloze" && !flipped && ex && (
            <><div className="han max-w-lg text-2xl leading-relaxed">{blanked}</div><div className="text-sm text-muted">{ex.en}</div><div className="text-xs text-muted">Which word fills the gap? ({w.en})</div></>
          )}
          {effMode === "type" && !flipped && (
            <form className="mt-2 w-full max-w-xs" onSubmit={(e) => { e.preventDefault(); reveal(); }}>
              <input ref={inputRef} className="input text-center text-lg" value={typed} onChange={(e) => setTyped(e.target.value)}
                placeholder="pinyin, e.g. yin2hang2" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Type the pinyin" />
              <div className="mt-1 text-[0.7rem] text-muted">Tone numbers or marks; leave tones off if unsure</div>
            </form>
          )}
          {!flipped && effMode !== "type" && <div className="mt-6 text-xs text-muted">Tap or press Space to reveal</div>}
        </div>

        {/* back */}
        {flipped && (
          <div className="pop mt-4 border-t border-line pt-5 text-center">
            {effMode !== "zh-en" && effMode !== "type" && <div className="hanzi text-6xl leading-tight">{w.zh}</div>}
            {verdict && (
              <div className={`mb-2 text-sm font-semibold ${verdict === "exact" ? "text-good" : verdict === "tones" ? "text-gold-ink" : "text-accent"}`}>
                {verdict === "exact" ? "✓ Correct" : verdict === "tones" ? "Letters right — check the tones" : `✗ You typed “${typed || "nothing"}”`}
              </div>
            )}
            <div className="flex items-center justify-center gap-2 text-xl text-accent">{w.py} <SpeakButton text={w.zh} rate={0.8} size="sm" /></div>
            <div className="mt-1 text-xl">{w.en}</div>
            {w.pos.length > 0 && <div className="mt-1 text-xs text-muted">{w.pos.join(" · ")}</div>}
            {ex && (
              <div className="mx-auto mt-4 max-w-md rounded-xl bg-card2 p-3 text-left">
                <div className="flex items-start gap-2">
                  <SpeakButton text={ex.zh} src={ex.id ? sentenceAudio(ex.id) : undefined} size="sm" />
                  <div><div className="han text-lg">{ex.zh}</div>{ex.py && <div className="text-xs text-muted">{ex.py}</div>}<div className="text-sm text-muted">{ex.en}</div></div>
                </div>
              </div>
            )}
            {s.notes[w.id] && !isLeech(card) && <div className="mx-auto mt-3 max-w-md text-left text-sm"><PenLine size={13} className="mr-1 inline text-muted" />{s.notes[w.id]}</div>}
            {isLeech(card) && <LeechHelp word={w} />}
          </div>
        )}
      </div>

      {flipped ? (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {([[Rating.Again, "Again", "1"], [Rating.Hard, "Hard", "2"], [Rating.Good, "Good", "3"], [Rating.Easy, "Easy", "4"]] as [Grade, string, string][]).map(([g, label, key]) => (
            <button key={label} onClick={() => rate(g)}
              className={`rounded-2xl border bg-card py-3 transition-colors hover:bg-accent-soft ${suggested === g ? "border-accent ring-2 ring-accent/30" : "border-line"}`}>
              <div className="font-semibold">{label}</div>
              <div className="text-xs text-muted">{preview?.[g]} <span className="hidden sm:inline">· {key}</span></div>
            </button>
          ))}
        </div>
      ) : (
        <button onClick={reveal} className="btn btn-primary mt-4 w-full py-3">{effMode === "type" ? "Check" : "Show answer"}</button>
      )}
      <p className="mt-3 hidden text-center text-xs text-muted sm:block">Shortcuts: Space/Enter reveal · 1–4 rate · Enter accepts the suggested rating</p>
      <WordSheet word={details} onClose={() => setDetails(null)} />
    </div>
  );
}
