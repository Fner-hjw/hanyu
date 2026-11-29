"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { rms, yin, type Frame } from "./pitch";

export const pitchSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== "undefined";

/**
 * Live pitch capture from the microphone. `start()` begins collecting frames (one per ~10 ms);
 * `stop()` returns them. With `autoStop`, it stops itself after a pause once something was said.
 * It can run alongside speech recognition (Chrome and Edge allow two readers of the microphone).
 */
export function usePitchCapture(opts: { autoStop?: boolean; maxMs?: number; onAutoStop?: (frames: Frame[]) => void } = {}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const frames = useRef<Frame[]>([]);
  const cleanup = useRef<(() => void) | null>(null);
  const optsRef = useRef(opts);
  useEffect(() => { optsRef.current = opts; });

  const stop = useCallback((): Frame[] => {
    cleanup.current?.();
    cleanup.current = null;
    setActive(false);
    setLevel(0);
    return frames.current;
  }, []);

  const start = useCallback(async () => {
    stop();
    setError(null);
    frames.current = [];
    if (!pitchSupported()) { setError("This browser can't analyse the microphone."); return false; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 2048;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const t0 = performance.now();
      let lastVoiced = 0, voicedFrames = 0;
      const tick = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        const t = performance.now() - t0;
        const r = rms(buf);
        const f0 = r > 0.006 ? yin(buf, ctx.sampleRate) : null;
        frames.current.push({ t, f0, rms: r });
        if (frames.current.length % 5 === 0) setLevel(Math.min(1, r * 8));
        if (f0) { lastVoiced = t; voicedFrames++; }
        const o = optsRef.current;
        const pauseAfterSpeech = o.autoStop && voicedFrames > 15 && t - lastVoiced > 800;
        if (pauseAfterSpeech || t > (o.maxMs ?? 8000)) {
          const got = stop();
          o.onAutoStop?.(got);
        }
      }, 10);
      cleanup.current = () => {
        clearInterval(tick);
        stream.getTracks().forEach((tr) => tr.stop());
        void ctx.close();
      };
      setActive(true);
      return true;
    } catch {
      setError("Couldn't use the microphone. Allow it for this site and try again.");
      return false;
    }
  }, [stop]);

  useEffect(() => () => { cleanup.current?.(); }, []);
  return { active, error, level, start, stop };
}
