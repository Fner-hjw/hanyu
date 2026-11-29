"use client";

import { DEFAULT_RETENTION, totalRevlog, updateSettings, useAppState } from "@/lib/store";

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
      <p className="mt-3 text-xs text-muted">
        {s.settings.fsrsW ? "Using scheduler parameters fitted to your own reviews. " : ""}
        {logged.toLocaleString()} reviews in your history so far.
        {s.settings.examDate && r < 0.93 ? " With an exam date set, 93% keeps more words ready for the day." : ""}
      </p>
    </section>
  );
}
