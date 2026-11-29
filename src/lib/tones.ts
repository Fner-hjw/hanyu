/**
 * Tone feedback from a pitch track.
 *
 * 1. Expected tones come from the text (pinyin-pro, which applies the 一/不 tone changes) plus the
 *    3rd + 3rd → 2nd + 3rd rule.
 * 2. The voiced part of the recording is split into as many syllables as the text has, at pauses
 *    and energy dips.
 * 3. Each syllable's contour, in semitones relative to the speaker's own middle pitch, is classified
 *    as level-high (1), rising (2), low/dipping (3) or falling (4). Neutral tones aren't scored.
 *
 * This is a heuristic: clear, careful speech scores reliably; fast speech, whispering or a noisy room
 * won't. It's lenient where real speech varies (a 3rd tone is accepted as low, dipping or low-falling).
 */
import { pinyin } from "pinyin-pro";
import type { Frame } from "./pitch";

export type Tone = 1 | 2 | 3 | 4 | 5;
export type Expected = { ch: string; py: string; tone: Tone; /** other acceptable tones (e.g. 3rd-tone sandhi) */ alt: Tone[] };

const HAN = /[一-鿿]/;

export function expectedTones(text: string): Expected[] {
  const chars = [...text];
  const pys = pinyin(text, { toneType: "num", type: "array" }) as string[];
  const marks = pinyin(text, { type: "array" }) as string[];
  const out: Expected[] = [];
  // pinyin-pro returns one entry per character
  chars.forEach((ch, i) => {
    if (!HAN.test(ch)) return;
    const n = Number(/(\d)$/.exec(pys[i] ?? "")?.[1] ?? 0);
    out.push({ ch, py: marks[i] ?? "", tone: (n === 0 ? 5 : n) as Tone, alt: [] });
  });
  // 3rd + 3rd: the first becomes 2nd; in a run, all but the last usually do. Accept either.
  const orig = out.map((e) => e.tone);
  for (let i = 0; i < out.length - 1; i++) {
    if (orig[i] === 3 && orig[i + 1] === 3) out[i] = { ...out[i], tone: 2, alt: [3] };
  }
  return out;
}

/* ---------- segmentation ---------- */

type Seg = { from: number; to: number }; // frame indices, inclusive

function voicedRuns(frames: Frame[]): Seg[] {
  const levels = frames.map((f) => f.rms).sort((a, b) => a - b);
  const loud = levels[Math.floor(levels.length * 0.9)] ?? 0;
  const gate = Math.max(0.008, loud * 0.12);
  const voiced = frames.map((f) => f.f0 !== null && f.rms >= gate);
  const runs: Seg[] = [];
  let start = -1, gap = 0;
  for (let i = 0; i < voiced.length; i++) {
    if (voiced[i]) { if (start < 0) start = i; gap = 0; }
    else if (start >= 0 && ++gap > 2) { runs.push({ from: start, to: i - gap }); start = -1; gap = 0; }
  }
  if (start >= 0) runs.push({ from: start, to: voiced.length - 1 - gap });
  return runs.filter((r) => r.to - r.from >= 3); // under ~40 ms is a click, not a syllable
}

/** split runs into exactly n syllables: merge across the shortest pauses, or cut at the deepest energy dips */
export function segment(frames: Frame[], n: number): Seg[] {
  let runs = voicedRuns(frames);
  if (!runs.length || n <= 0) return [];
  while (runs.length > n) {
    let k = 0, best = Infinity;
    for (let i = 0; i < runs.length - 1; i++) { const g = runs[i + 1].from - runs[i].to; if (g < best) { best = g; k = i; } }
    runs = [...runs.slice(0, k), { from: runs[k].from, to: runs[k + 1].to }, ...runs.slice(k + 2)];
  }
  const smooth = (i: number) => { let s = 0, c = 0; for (let j = i - 2; j <= i + 2; j++) if (frames[j]) { s += frames[j].rms; c++; } return s / c; };
  while (runs.length < n) {
    // cut the longest run at its deepest energy dip (away from the edges)
    let k = 0;
    runs.forEach((r, i) => { if (r.to - r.from > runs[k].to - runs[k].from) k = i; });
    const r = runs[k];
    const len = r.to - r.from;
    if (len < 8) break;
    let cut = -1, low = Infinity;
    for (let i = r.from + Math.floor(len * 0.25); i <= r.to - Math.floor(len * 0.25); i++) { const v = smooth(i); if (v < low) { low = v; cut = i; } }
    const peak = Math.max(...Array.from({ length: len + 1 }, (_, j) => smooth(r.from + j)));
    if (cut < 0 || low > peak * 0.8) cut = r.from + Math.floor(len / 2); // no real dip: split evenly
    runs = [...runs.slice(0, k), { from: r.from, to: cut - 1 }, { from: cut + 1, to: r.to }, ...runs.slice(k + 1)];
  }
  return runs;
}

/* ---------- classification ---------- */

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** f0 values of a segment in semitones from `ref`, with octave jumps folded back and a light median filter */
export function contour(frames: Frame[], seg: Seg, ref: number): number[] {
  const raw = frames.slice(seg.from, seg.to + 1).filter((f) => f.f0).map((f) => 12 * Math.log2(f.f0! / ref));
  const fixed: number[] = [];
  for (const v of raw) {
    let x = v;
    const prev = fixed.at(-1);
    if (prev !== undefined) { while (x - prev > 7) x -= 12; while (prev - x > 7) x += 12; }
    fixed.push(x);
  }
  return fixed.map((_, i) => median(fixed.slice(Math.max(0, i - 2), i + 3)));
}

export type Shape = { tone: Exclude<Tone, 5> | null; start: number; end: number; low: number; height: number };

/** classify one syllable's contour (semitones relative to the speaker's middle pitch) */
export function classify(c: number[], isolated: boolean): Shape {
  if (c.length < 4) return { tone: null, start: 0, end: 0, low: 0, height: 0 };
  // ignore the first and last bits: onsets and tails wobble
  const core = c.slice(Math.floor(c.length * 0.12), Math.ceil(c.length * 0.9));
  const q = Math.max(1, Math.floor(core.length / 4));
  const start = mean(core.slice(0, q)), end = mean(core.slice(-q)), height = mean(core);
  const lowIdx = core.indexOf(Math.min(...core));
  const low = core[lowIdx];
  const rise = end - start;
  const dip = Math.min(start, end) - low;
  const dipInMiddle = lowIdx > core.length * 0.2 && lowIdx < core.length * 0.8;
  let tone: Shape["tone"];
  if (dipInMiddle && dip >= 1.2 && end - low >= 1.5) tone = 3; // dipping (full 3rd tone)
  else if (rise >= 1.8) tone = 2; // rising
  else if (rise <= -2.2) tone = start <= -1 && !isolated ? 3 : 4; // falling; starting low it's a half-3rd
  else tone = isolated ? (height < -3 ? 3 : 1) : height >= -1.2 ? 1 : 3; // level: high = 1st, low = 3rd
  return { tone, start, end, low, height };
}

export type SyllableResult = Expected & { got: Shape["tone"]; ok: boolean | null; contour: number[] };
export type ToneResult = {
  syllables: SyllableResult[];
  /** % of scored syllables right, or null if none could be scored */
  score: number | null;
  heard: boolean;
  /** median f0 of this recording, for updating the speaker's baseline */
  median: number | null;
};

/**
 * Score a pitch track against the tones of `text`. `ref` is the speaker's usual middle pitch (Hz)
 * when known; without it the recording's own median is used, which can't tell high from low in a
 * short utterance that stays on one level.
 */
export function scoreTones(frames: Frame[], text: string, opts: { ref?: number | null } = {}): ToneResult {
  const exp = expectedTones(text);
  const segs = segment(frames, exp.length);
  const voicedF0 = frames.filter((f) => f.f0).map((f) => f.f0!);
  if (!exp.length || segs.length < Math.max(1, Math.ceil(exp.length * 0.6)) || voicedF0.length < 5) {
    return { syllables: exp.map((e) => ({ ...e, got: null, ok: null, contour: [] })), score: null, heard: voicedF0.length >= 5, median: voicedF0.length ? median(voicedF0) : null };
  }
  // reference: the middle of the speaker's range, so the same rules work for low and high voices
  const own = median(voicedF0);
  // trust a stored baseline unless this recording is far from it (a different speaker, or a shout)
  const ref = opts.ref && Math.abs(12 * Math.log2(own / opts.ref)) < 6 ? opts.ref : own;
  const isolated = exp.length === 1;
  const syllables = exp.map((e, i): SyllableResult => {
    const seg = segs[i];
    if (!seg) return { ...e, got: null, ok: null, contour: [] };
    const c = contour(frames, seg, ref);
    const shape = classify(c, isolated);
    const scored = e.tone !== 5 && shape.tone !== null;
    const ok = scored ? shape.tone === e.tone || e.alt.includes(shape.tone as Tone) : null;
    return { ...e, got: shape.tone, ok, contour: c };
  });
  const scored = syllables.filter((x) => x.ok !== null);
  return { syllables, score: scored.length ? Math.round((scored.filter((x) => x.ok).length / scored.length) * 100) : null, heard: true, median: own };
}

/* ---------- the speaker's baseline (per device) ---------- */
const BASE_KEY = "hanyu:voice-f0";
/** the learner's usual middle pitch in Hz, learned from earlier recordings (null until there is one) */
export function speakerRef(): number | null {
  try { const v = Number(localStorage.getItem(BASE_KEY)); return v > 0 ? v : null; } catch { return null; }
}
/** fold a recording's median pitch into the baseline (slow moving average, ignores outliers) */
export function updateSpeakerRef(medianHz: number | null) {
  if (!medianHz) return;
  try {
    const cur = speakerRef();
    const next = !cur ? medianHz : Math.abs(12 * Math.log2(medianHz / cur)) > 6 ? cur : cur * 0.8 + medianHz * 0.2;
    localStorage.setItem(BASE_KEY, String(Math.round(next * 10) / 10));
  } catch { /* storage blocked */ }
}
