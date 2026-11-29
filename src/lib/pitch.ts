/**
 * Pitch (f0) tracking for tone feedback, all on the device.
 * YIN (de Cheveigné & Kawahara 2002) on a downsampled signal, which is plenty for voice pitch.
 */

export type Frame = { t: number; f0: number | null; rms: number };

export const F0_MIN = 60;
export const F0_MAX = 500;

/** average neighbouring samples down to roughly 16 kHz (a crude low-pass, fine for pitch) */
export function decimate(buf: Float32Array, sampleRate: number): { x: Float32Array; sr: number } {
  const k = Math.max(1, Math.floor(sampleRate / 16000));
  if (k === 1) return { x: buf, sr: sampleRate };
  const x = new Float32Array(Math.floor(buf.length / k));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let j = 0; j < k; j++) s += buf[i * k + j];
    x[i] = s / k;
  }
  return { x, sr: sampleRate / k };
}

export function rms(buf: Float32Array): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, buf.length));
}

/** f0 in Hz of one analysis window, or null when it isn't clearly voiced */
export function yin(buf: Float32Array, sampleRate: number, threshold = 0.15): number | null {
  const { x, sr } = decimate(buf, sampleRate);
  const tauMin = Math.floor(sr / F0_MAX);
  const tauMax = Math.min(Math.floor(sr / F0_MIN), Math.floor(x.length / 2));
  const w = x.length - tauMax;
  if (w <= 0 || tauMax <= tauMin + 2) return null;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) { const v = x[i] - x[i + tau]; s += v * v; }
    d[tau] = s;
  }
  // cumulative mean normalised difference
  const cm = new Float32Array(tauMax + 1);
  cm[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run ? (d[tau] * tau) / run : 1; }
  let best = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cm[tau] < threshold) {
      while (tau + 1 <= tauMax && cm[tau + 1] < cm[tau]) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) {
    // no dip under the threshold: accept the global minimum only if it is reasonably clear
    let m = tauMin;
    for (let tau = tauMin; tau <= tauMax; tau++) if (cm[tau] < cm[m]) m = tau;
    if (cm[m] > 0.3) return null;
    best = m;
  }
  // parabolic interpolation around the dip
  const a = cm[best - 1] ?? cm[best], b = cm[best], c = cm[best + 1] ?? cm[best];
  const den = a - 2 * b + c;
  const shift = den ? (a - c) / (2 * den) : 0;
  const f0 = sr / (best + (Math.abs(shift) < 1 ? shift : 0));
  return f0 >= F0_MIN && f0 <= F0_MAX ? f0 : null;
}

/** analyse a whole recording (used by tests and for recorded clips): one frame per `hopMs` */
export function track(samples: Float32Array, sampleRate: number, hopMs = 10, winMs = 45): Frame[] {
  const hop = Math.round((sampleRate * hopMs) / 1000), win = Math.round((sampleRate * winMs) / 1000);
  const out: Frame[] = [];
  for (let start = 0; start + win <= samples.length; start += hop) {
    const w = samples.subarray(start, start + win);
    const level = rms(w);
    out.push({ t: (start / sampleRate) * 1000, f0: level > 0.005 ? yin(w, sampleRate) : null, rms: level });
  }
  return out;
}
