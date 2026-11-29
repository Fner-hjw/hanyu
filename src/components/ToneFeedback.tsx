"use client";

import type { ToneResult } from "@/lib/tones";

const NAME: Record<number, string> = { 1: "high level", 2: "rising", 3: "low / dipping", 4: "falling", 5: "neutral" };
/** the textbook shape of each tone, in the same semitone space as the learner's contour */
const MODEL: Record<number, number[]> = { 1: [3, 3], 2: [-1, 1.5, 4], 3: [-2, -6, -2], 4: [5, -4], 5: [-1, -1] };

function Curve({ pts, w, h, dashed, className }: { pts: number[]; w: number; h: number; dashed?: boolean; className: string }) {
  if (pts.length < 2) return null;
  const y = (v: number) => h / 2 - (Math.max(-8, Math.min(8, v)) / 8) * (h / 2 - 3);
  const d = pts.map((v, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * (w - 6) + 3).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return <path d={d} fill="none" strokeWidth={dashed ? 2 : 3} strokeLinecap="round" strokeDasharray={dashed ? "4 4" : undefined} className={className} />;
}

/** per-syllable pitch contours (yours, solid) against the expected tone shape (dashed) */
export function ToneFeedback({ result, compact = false }: { result: ToneResult; compact?: boolean }) {
  if (!result.heard) return <p className="text-sm text-muted">No voice picked up for the tone check. Speak a little louder or closer to the microphone.</p>;
  if (result.score === null) return <p className="text-sm text-muted">Couldn&apos;t make out the separate syllables for the tone check. Try saying it a bit more slowly.</p>;
  const w = compact ? 46 : 58, h = compact ? 40 : 48;
  const scored = result.syllables.filter((s) => s.ok !== null);
  return (
    <div>
      <div className="mb-1.5 text-sm">
        <span className="font-semibold">Tones: {scored.filter((s) => s.ok).length}/{scored.length}</span>
        <span className="text-muted"> · dashed = expected shape, solid = your voice</span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {result.syllables.map((s, i) => (
          <div key={i} className={`rounded-lg border px-1 pb-1 text-center ${s.ok === false ? "border-accent/50 bg-accent-soft/50" : s.ok ? "border-good/40" : "border-line"}`}
            title={s.ok === null ? (s.tone === 5 ? "neutral tone, not scored" : "couldn't hear this one clearly") : `expected ${NAME[s.tone]}${s.got ? `, heard ${NAME[s.got]}` : ""}`}>
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
              <line x1={2} x2={w - 2} y1={h / 2} y2={h / 2} className="stroke-line" strokeWidth={1} />
              <Curve pts={MODEL[s.tone]} w={w} h={h} dashed className="stroke-muted" />
              <Curve pts={s.contour.length > 30 ? s.contour.filter((_, k) => k % Math.ceil(s.contour.length / 30) === 0) : s.contour} w={w} h={h}
                className={s.ok === false ? "stroke-accent" : s.ok ? "stroke-good" : "stroke-sky"} />
            </svg>
            <div className="hanzi text-lg leading-tight">{s.ch}</div>
            <div className="text-[0.65rem] text-muted">{s.py}</div>
            {s.ok === false && s.got && <div className="text-[0.6rem] leading-tight text-accent">{NAME[s.got]}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
