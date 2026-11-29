/**
 * Fit FSRS parameters to the learner's own review history.
 *
 * Built on ts-fsrs's memory model (next_state / forgetting_curve) and its official parameter
 * bounds, so it needs no extra download and runs anywhere. It minimises the log loss of the
 * model's recall predictions with a bounded coordinate search, regularised toward the default
 * parameters so a modest history can't pull them far. A share of the cards is held out:
 * fitted parameters are only offered when they predict those unseen cards better than the
 * defaults do.
 */
import { CLAMP_PARAMETERS, default_w, FSRSAlgorithm, generatorParameters, W17_W18_Ceiling } from "ts-fsrs";

/** a card's reviews: days since the previous review (0 = same day) and the rating 1–4 */
export type ReviewSeq = { dt: number[]; g: number[] };

/** Minimum history before fitting is worth it */
export const MIN_REVIEWS = 1000;
/** reviews that test a prediction (a later-day review of a card) */
export const MIN_INTERVALS = 400;

const DAY = 86400000;
/** days count from 4 a.m. local time, so a late-night session belongs to the evening before */
const dayIndex = (ms: number, offsetMin: number) => Math.floor((ms - offsetMin * 60000 - 4 * 3600000) / DAY);

/** turn the stored revlog (minutes × 10 + rating per entry) into review sequences */
export function toSequences(revlog: Record<string, number[]>, tzOffsetMin = new Date().getTimezoneOffset()): { id: string; seq: ReviewSeq }[] {
  const out: { id: string; seq: ReviewSeq }[] = [];
  for (const [id, list] of Object.entries(revlog)) {
    const sorted = [...list].sort((a, b) => a - b);
    const dt: number[] = [], g: number[] = [];
    let prev: number | null = null;
    for (const n of sorted) {
      const rating = n % 10;
      if (rating < 1 || rating > 4) continue;
      const d = dayIndex(Math.floor(n / 10) * 60000, tzOffsetMin);
      dt.push(prev === null ? 0 : Math.max(0, d - prev));
      g.push(rating);
      prev = d;
    }
    if (g.length) out.push({ id, seq: { dt, g } });
  }
  return out;
}

export const countIntervals = (seqs: { seq: ReviewSeq }[]) => seqs.reduce((a, { seq }) => a + seq.dt.slice(1).filter((d) => d > 0).length, 0);

const algoFor = (w: number[]) => new FSRSAlgorithm(generatorParameters({ w, enable_short_term: true }));
const EPS = 1e-6;

/** mean binary log loss of recall predictions over every later-day review */
export function logLoss(w: number[], seqs: ReviewSeq[]): { loss: number; n: number } {
  const algo = algoFor(w);
  let sum = 0, n = 0;
  for (const { dt, g } of seqs) {
    let mem: { stability: number; difficulty: number } | null = null;
    for (let i = 0; i < g.length; i++) {
      if (mem && dt[i] > 0) {
        const r = Math.min(1 - EPS, Math.max(EPS, algo.forgetting_curve(dt[i], mem.stability)));
        sum -= g[i] > 1 ? Math.log(r) : Math.log(1 - r);
        n++;
      }
      mem = algo.next_state(mem, dt[i], g[i]);
    }
  }
  return { loss: n ? sum / n : 0, n };
}

/** stable split of cards into training (≈80%) and held-out test sets */
function split<T extends { id: string }>(items: T[]): { train: T[]; test: T[] } {
  const train: T[] = [], test: T[] = [];
  for (const x of items) {
    let h = 2166136261;
    for (const ch of x.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    ((h >>> 0) % 5 === 0 ? test : train).push(x);
  }
  return { train, test };
}

export type FitResult = {
  w: number[];
  /** held-out log loss with the default and with the fitted parameters */
  testDefault: number;
  testFitted: number;
  trainCards: number;
  testCards: number;
  intervals: number;
  /** fitted parameters predict held-out cards better than the defaults */
  better: boolean;
};

export type FitOptions = { maxEvals?: number; lambda?: number; onProgress?: (done: number) => void; signal?: AbortSignal };

/**
 * Bounded coordinate search in normalised parameter space. Yields to the event loop between
 * evaluations so the page stays responsive.
 */
export async function fitParameters(revlog: Record<string, number[]>, opts: FitOptions = {}): Promise<FitResult> {
  const all = toSequences(revlog);
  const { train, test } = split(all);
  const tr = train.map((x) => x.seq), te = test.map((x) => x.seq);
  const bounds = CLAMP_PARAMETERS(W17_W18_Ceiling, true);
  const w0 = [...default_w];
  const lo = bounds.map((b) => b[0]), hi = bounds.map((b) => b[1]);
  const span = lo.map((l, i) => hi[i] - l);
  const lambda = opts.lambda ?? 0.02;
  const maxEvals = opts.maxEvals ?? 1200;

  const objective = (w: number[]) => {
    let reg = 0;
    for (let i = 0; i < w.length; i++) reg += ((w[i] - w0[i]) / span[i]) ** 2;
    return logLoss(w, tr).loss + (lambda * reg) / w.length;
  };

  let w = [...w0];
  let best = objective(w);
  let evals = 1;
  let step = 0.08;
  const tick = async () => {
    evals++;
    if (evals % 10 === 0) {
      opts.onProgress?.(Math.min(1, evals / maxEvals));
      await new Promise((r) => setTimeout(r, 0));
      if (opts.signal?.aborted) throw new DOMException("Stopped", "AbortError");
    }
  };
  while (step >= 0.004 && evals < maxEvals) {
    let improved = false;
    for (let i = 0; i < w.length && evals < maxEvals; i++) {
      for (const dir of [1, -1]) {
        const cand = [...w];
        cand[i] = Math.min(hi[i], Math.max(lo[i], w[i] + dir * step * span[i]));
        if (cand[i] === w[i]) continue;
        const v = objective(cand);
        await tick();
        if (v < best - 1e-7) { best = v; w = cand; improved = true; break; }
      }
    }
    if (!improved) step /= 2;
  }
  opts.onProgress?.(1);
  const testDefault = logLoss(w0, te).loss;
  const testFitted = logLoss(w, te).loss;
  const rounded = w.map((x) => Math.round(x * 10000) / 10000);
  return {
    w: rounded, testDefault, testFitted, trainCards: train.length, testCards: test.length, intervals: countIntervals(all),
    better: testFitted < testDefault - 0.001,
  };
}
