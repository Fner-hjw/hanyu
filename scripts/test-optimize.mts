import assert from "node:assert/strict";
import { default_w, FSRSAlgorithm, generatorParameters } from "ts-fsrs";
import { countIntervals, fitParameters, logLoss, toSequences } from "../src/lib/optimize.ts";

/** simulate a learner whose memory follows `wTrue`; reviews are scheduled with the default model */
function simulate(wTrue: number[], cards: number, seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const truth = new FSRSAlgorithm(generatorParameters({ w: wTrue, enable_short_term: true }));
  const sched = new FSRSAlgorithm(generatorParameters({ w: [...default_w], enable_short_term: true }));
  const revlog: Record<string, number[]> = {};
  const start = Date.UTC(2026, 0, 1, 12) / 60000;
  for (let c = 0; c < cards; c++) {
    let t = start + Math.floor(rnd() * 30) * 1440;
    let memT: { stability: number; difficulty: number } | null = null;
    let memS: { stability: number; difficulty: number } | null = null;
    let dt = 0;
    const list: number[] = [];
    for (let i = 0; i < 8; i++) {
      let g: number;
      if (!memT) g = rnd() < 0.25 ? 1 : 3;
      else { const recalled = rnd() < truth.forgetting_curve(dt, memT.stability); g = recalled ? (rnd() < 0.15 ? 2 : 3) : 1; }
      list.push(t * 10 + g);
      memT = truth.next_state(memT, dt, g);
      memS = sched.next_state(memS, dt, g);
      dt = Math.max(1, Math.round(sched.next_interval(memS.stability, 0) * (0.8 + rnd() * 0.5)));
      t += dt * 1440;
    }
    revlog["h" + c] = list;
  }
  return revlog;
}

// a learner who forgets much faster than the defaults assume
const wTrue = [...default_w];
for (let i = 0; i < 4; i++) wTrue[i] = default_w[i] * 0.35; // weaker first memories
wTrue[8] = 1.2; // slower stability growth
const revlog = simulate(wTrue, 700, 7);
const seqs = toSequences(revlog, 0);
assert.equal(seqs.length, 700);
assert.ok(countIntervals(seqs) > 3000);
const trueLoss = logLoss(wTrue, seqs.map((x) => x.seq)).loss;
const t0 = Date.now();
const r = await fitParameters(revlog, { maxEvals: 600 });
console.log(`fit: default ${r.testDefault.toFixed(4)} → fitted ${r.testFitted.toFixed(4)} (true model ${trueLoss.toFixed(4)}) in ${Date.now() - t0} ms`);
assert.ok(r.better, "fitted parameters beat the defaults on held-out cards");
assert.ok(r.testFitted < r.testDefault - 0.01, "by a clear margin");
assert.equal(r.w.length, 21);

// a learner who matches the defaults: fitting shouldn't claim a real improvement
const same = await fitParameters(simulate([...default_w], 500, 3), { maxEvals: 300 });
console.log(`default learner: default ${same.testDefault.toFixed(4)} → fitted ${same.testFitted.toFixed(4)}`);
assert.ok(same.testFitted > same.testDefault - 0.01, "no large gain when the defaults are already right");

// revlog parsing: same-day reviews count as dt 0, ratings kept
const day = Date.UTC(2026, 0, 5, 12) / 60000;
const [one] = toSequences({ x: [day * 10 + 1, (day + 10) * 10 + 3, (day + 3 * 1440) * 10 + 3] }, 0);
assert.deepEqual(one.seq, { dt: [0, 0, 3], g: [1, 3, 3] });
console.log("optimize tests passed");
