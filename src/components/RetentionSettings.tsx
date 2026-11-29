"use client";

import { useMemo, useRef, useState } from "react";
import { countIntervals, fitParameters, MIN_INTERVALS, MIN_REVIEWS, toSequences, type FitResult } from "@/lib/optimize";
import { DEFAULT_RETENTION, getState, totalRevlog, updateSettings, useAppState } from "@/lib/store";
import { Progress } from "./ui";

const OPTIONS: [value: number, label: string, note: string][] = [
  [0.8, "80%", "fewest reviews; you'll forget more often"],
  [0.85, "85%", "lighter load, a few more lapses"],
  [0.9, "90%", "the usual balance (default)"],
  [0.93, "93%", "more reviews, steadier recall"],
  [0.95, "95%", "close to exam cramming: many more reviews"],
];

/**
 * Desired retention: the chance of still remembering a card when it comes due. Higher means
 * shorter intervals and more reviews; FSRS's workload rises steeply above ~93%.
 */
export function RetentionSettings() {
  const s = useAppState();
  const r = s.settings.retention || DEFAULT_RETENTION;
  const logged = totalRevlog(s);
  return (
    <section className="card p-5">
      <h2 className="mb-1 font-semibold">How much to remember</h2>
      <p className="mb-4 text-sm text-muted">
        The scheduler times each review for the moment your chance of remembering drops to this target. Higher targets mean shorter gaps and more reviews.
        A change applies from each card&apos;s next review.
      </p>
      <div className="grid gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Desired retention">
        {OPTIONS.map(([v, label, note]) => (
          <button key={v} role="radio" aria-checked={Math.abs(r - v) < 0.001} onClick={() => updateSettings({ retention: v })}
            className={`rounded-xl border p-3 text-left transition-colors ${Math.abs(r - v) < 0.001 ? "border-accent bg-accent-soft" : "border-line hover:bg-card2"}`}>
            <div className="text-lg font-bold">{label}</div>
            <div className="text-[0.7rem] leading-tight text-muted">{note}</div>
          </button>
        ))}
      </div>
      {s.settings.examDate && r < 0.93 && <p className="mt-3 text-xs text-muted">With an exam date set, 93% keeps more words ready for the day.</p>}
      <FitPanel logged={logged} />
    </section>
  );
}

/** fit the scheduler's memory model to this learner's own reviews */
function FitPanel({ logged }: { logged: number }) {
  const s = useAppState();
  const intervals = useMemo(() => countIntervals(toSequences(s.revlog)), [s.revlog]);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<FitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const ready = logged >= MIN_REVIEWS && intervals >= MIN_INTERVALS;
  const pct = (x: number) => `${(x * 100).toFixed(1)}`;

  const run = async () => {
    setResult(null); setError(null); setProgress(0);
    abort.current = new AbortController();
    try {
      setResult(await fitParameters(getState().revlog, { onProgress: setProgress, signal: abort.current.signal }));
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(String(e));
    }
    setProgress(null);
  };

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="font-semibold">Fit the scheduler to you</h3>
      <p className="mt-1 text-sm text-muted">
        Everyone forgets at their own pace. With enough history, the scheduler&apos;s memory model can be tuned to how <i>you</i> remember,
        and it is only used if it predicts reviews it hasn&apos;t seen better than the standard model. Runs on this device; it takes a few seconds.
      </p>
      <p className="mt-2 text-xs text-muted">
        {logged.toLocaleString()} reviews recorded · {intervals.toLocaleString()} of them on a later day.
        {!ready && ` Fitting opens at ${MIN_REVIEWS.toLocaleString()} reviews with at least ${MIN_INTERVALS} on a later day.`}
        {s.settings.fsrsW && " Currently using parameters fitted to your reviews."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {progress === null
          ? <button className="btn btn-sm" disabled={!ready} onClick={() => void run()}>{s.settings.fsrsW ? "Fit again" : "Fit to my reviews"}</button>
          : <button className="btn btn-sm" onClick={() => abort.current?.abort()}>Stop</button>}
        {s.settings.fsrsW && progress === null && <button className="btn btn-sm" onClick={() => { updateSettings({ fsrsW: null }); setResult(null); }}>Back to the standard model</button>}
      </div>
      {progress !== null && <Progress value={progress * 100} className="mt-3" />}
      {error && <p className="mt-2 text-sm text-accent">{error}</p>}
      {result && (
        <div className="card-flat pop mt-3 p-3 text-sm">
          <p>
            Prediction error on {result.testCards} cards held back for testing: <b>{pct(result.testDefault)}</b> with the standard model,{" "}
            <b>{pct(result.testFitted)}</b> fitted to you (log loss, lower is better).
          </p>
          {result.better ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-good">The fitted model predicts your memory better.</span>
              <button className="btn btn-primary btn-sm" onClick={() => { updateSettings({ fsrsW: result.w }); setResult(null); }}>Use it</button>
            </div>
          ) : (
            <p className="mt-2 text-muted">The standard model already fits you as well, so nothing changes. Try again after more reviews.</p>
          )}
        </div>
      )}
    </div>
  );
}
