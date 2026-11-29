"use client";

import { useState } from "react";
import { ArrowRight, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { speak, stopAll } from "@/lib/audio";
import type { Frame } from "@/lib/pitch";
import { pitchSupported, usePitchCapture } from "@/lib/toneCapture";
import { scoreTones, speakerRef, updateSpeakerRef, type ToneResult } from "@/lib/tones";
import { ToneFeedback } from "./ToneFeedback";

/**
 * Say a syllable, word or short phrase and see your pitch against the expected tones.
 * `onNext(score)` gets the tone score (null when nothing could be scored).
 */
export function SayTones({ zh, py, en, onNext, nextLabel = "Next" }: { zh: string; py: string; en?: string; onNext: (score: number | null) => void; nextLabel?: string }) {
  const [result, setResult] = useState<ToneResult | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const finish = (frames: Frame[]) => {
    const r = scoreTones(frames, zh, { ref: speakerRef() });
    updateSpeakerRef(r.median);
    setResult(r);
    if (r.score !== null) setBest((b) => Math.max(b ?? 0, r.score!));
  };
  const cap = usePitchCapture({ autoStop: true, maxMs: 6000, onAutoStop: finish });
  if (!pitchSupported()) return <p className="text-sm text-muted">This browser can&apos;t analyse the microphone; try Chrome, Edge or Safari.</p>;

  const record = async () => { stopAll(); setResult(null); await cap.start(); };
  return (
    <div className="text-center">
      <div className="hanzi text-6xl">{zh}</div>
      <div className="mt-1 text-xl text-accent">{py}</div>
      {en && <div className="text-sm text-muted">{en.split(";")[0]}</div>}
      <div className="mt-5 flex items-center justify-center gap-3">
        <button className="btn" onClick={() => void speak(zh, 0.7)}><Volume2 size={16} /> Model</button>
        {cap.active ? (
          <button className="btn btn-primary relative h-16 w-16 rounded-full p-0" onClick={() => finish(cap.stop())} aria-label="Stop recording">
            <span className="absolute inset-0 rounded-full bg-accent/30" style={{ transform: `scale(${1 + cap.level * 0.6})` }} />
            <Square size={20} className="relative" />
          </button>
        ) : (
          <button className="btn btn-primary h-16 w-16 rounded-full p-0" onClick={() => void record()} aria-label="Say it"><Mic size={24} /></button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{cap.active ? "Listening… it stops by itself when you pause" : "Tap the mic and say it clearly; listening to the model first helps"}</p>
      {cap.error && <p className="mt-2 text-sm text-accent">{cap.error}</p>}
      {result && <div className="pop mt-4"><ToneFeedback result={result} /></div>}
      {result && (
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn" onClick={() => void record()}><RotateCcw size={15} /> Again</button>
          <button className="btn btn-primary" onClick={() => onNext(best)}>{nextLabel} <ArrowRight size={15} /></button>
        </div>
      )}
      {!result && !cap.active && <button className="mt-4 text-xs text-muted underline" onClick={() => onNext(null)}>Skip</button>}
    </div>
  );
}
