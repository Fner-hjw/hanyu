"use client";

import { useMemo, useState } from "react";
import { forecast } from "@/lib/forecast";
import { useAppState } from "@/lib/store";

/** reviews expected over the next 30 days, existing cards plus the follow-ups of new words */
export function Forecast() {
  const s = useAppState();
  const [pace, setPace] = useState(s.settings.newPerDay);
  const days = useMemo(() => forecast(s, 30, pace), [s, pace]);
  const W = 560, H = 170, pad = { l: 30, r: 4, t: 8, b: 22 };
  const totals = days.map((d) => d.reviews + d.fromNew);
  const max = Math.max(10, ...totals);
  const plotH = H - pad.t - pad.b, slot = (W - pad.l - pad.r) / days.length, bw = slot * 0.65;
  const week = totals.slice(0, 7).reduce((a, b) => a + b, 0);
  const busiest = totals.indexOf(Math.max(...totals));
  const fmt = (k: string) => new Date(k + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return (
    <section className="card p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Coming up: reviews in the next 30 days</h2>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">If I learn</span>
          <select className="input w-auto py-1 text-sm" value={pace} onChange={(e) => setPace(+e.target.value)} aria-label="New words per day for the forecast">
            {[0, 5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <span className="text-muted">new words a day</span>
        </label>
      </div>
      <p className="mb-3 text-sm text-muted">
        Next 7 days: about <b className="text-fg">{week}</b> reviews ({Math.round(week / 7)} a day). Busiest: <b className="text-fg">{fmt(days[busiest].key)}</b> with {totals[busiest]}.
        {pace !== s.settings.newPerDay && " Change your daily new words under Today → Settings."}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Forecast of reviews per day for the next 30 days at ${pace} new words a day: ${week} in the next week, busiest day ${fmt(days[busiest].key)} with ${totals[busiest]}`}>
        {[0, 0.5, 1].map((f) => {
          const y = pad.t + plotH * (1 - f);
          return <g key={f}><line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="var(--line)" /><text x={pad.l - 4} y={y + 3} textAnchor="end" fontSize={9} fill="var(--muted)">{Math.round(max * f)}</text></g>;
        })}
        {days.map((d, i) => {
          const cx = pad.l + slot * i + slot / 2, base = pad.t + plotH;
          const hr = (d.reviews / max) * plotH, hn = (d.fromNew / max) * plotH;
          return (
            <g key={d.key}>
              <title>{`${fmt(d.key)}: ${d.reviews} reviews of current cards, ${d.fromNew} from new words`}</title>
              <rect x={cx - bw / 2} y={base - hr} width={bw} height={hr} rx={1.5} fill="var(--accent)" />
              <rect x={cx - bw / 2} y={base - hr - hn} width={bw} height={hn} rx={1.5} fill="var(--gold)" />
              {i % 7 === 0 && <text x={cx} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--muted)">{d.key.slice(5)}</text>}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-accent" />Cards you have now</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gold" />From new words</span>
      </div>
      <p className="mt-2 text-xs text-muted">Assumes you remember each card when it comes up; forgotten cards add a few more.</p>
    </section>
  );
}
