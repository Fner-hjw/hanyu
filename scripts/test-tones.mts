import assert from "node:assert/strict";
import { track, yin } from "../src/lib/pitch.ts";
import { classify, expectedTones, scoreTones } from "../src/lib/tones.ts";

const SR = 44100;
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---- pitch tracker on pure tones
for (const f of [90, 140, 220, 330]) {
  const buf = new Float32Array(2048);
  for (let i = 0; i < buf.length; i++) for (let h = 1; h <= 6; h++) buf[i] += Math.sin((2 * Math.PI * f * h * i) / SR) / h;
  const got = yin(buf, SR)!;
  assert.ok(Math.abs(got - f) / f < 0.02, `yin ${f} Hz → ${got}`);
}
const silence = new Float32Array(2048).map(() => (rnd() - 0.5) * 0.002);
assert.equal(yin(silence, SR), null, "noise isn't voiced");

// ---- synthetic speech: each syllable follows a tone shape (semitones around the speaker's base)
type Shape = (x: number) => number; // x in 0..1 → semitones
const ISOLATED: Record<number, Shape> = {
  1: () => 3, 2: (x) => -1 + 5 * x, 3: (x) => (x < 0.6 ? -2 - 5 * (x / 0.6) : -7 + 6 * ((x - 0.6) / 0.4)), 4: (x) => 5 - 9 * x,
};
const CONNECTED: Record<number, Shape> = {
  1: () => 2.5, 2: (x) => -1.5 + 4 * x, 3: (x) => -3.5 - 3 * x, 4: (x) => 4.5 - 8 * x, 5: () => -1,
};
function speak(tones: number[], base: number, opts: { gapMs?: number; isolated?: boolean; noise?: number } = {}) {
  const dur = opts.isolated ? 0.42 : 0.24;
  const gap = (opts.gapMs ?? 70) / 1000;
  const shapes = opts.isolated ? ISOLATED : CONNECTED;
  const total = 0.15 + tones.length * (dur + gap) + 0.15;
  const out = new Float32Array(Math.round(total * SR));
  let phase = 0;
  let t0 = 0.15;
  for (const tone of tones) {
    const d = tone === 5 ? dur * 0.6 : dur;
    const n = Math.round(d * SR), start = Math.round(t0 * SR);
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const f = base * 2 ** ((shapes[tone] ?? (() => 0))(x) / 12);
      phase += (2 * Math.PI * f) / SR;
      const env = Math.min(1, x / 0.08, (1 - x) / 0.12) * 0.5;
      let v = 0;
      for (let h = 1; h <= 8; h++) v += Math.sin(phase * h) / h;
      out[start + i] += env * v;
    }
    t0 += d + gap;
  }
  for (let i = 0; i < out.length; i++) out[i] += (rnd() - 0.5) * (opts.noise ?? 0.004);
  return track(out, SR);
}

const check = (text: string, tones: number[], base: number, opts: Parameters<typeof speak>[2] & { ref?: number } = {}) => {
  const r = scoreTones(speak(tones, base, opts), text, { ref: opts.ref });
  return { r, got: r.syllables.map((s) => s.got) };
};

// isolated syllables, low and high voices
for (const base of [110, 210]) {
  for (const [text, tone] of [["妈", 1], ["麻", 2], ["马", 3], ["骂", 4]] as const) {
    const { r, got } = check(text, [tone], base, { isolated: true });
    assert.equal(got[0], tone, `${text} at ${base} Hz heard as tone ${got[0]}`);
    assert.equal(r.score, 100);
  }
  // a wrong tone is caught
  assert.equal(check("妈", [4], base, { isolated: true }).r.score, 0, "falling instead of level is marked wrong");
}

// connected speech, with pauses and without
for (const gapMs of [70, 0]) {
  for (const base of [115, 205]) {
    const { r, got } = check("今天学习", [1, 1, 2, 2], base, { gapMs });
    assert.deepEqual(got, [1, 1, 2, 2], `今天学习 gap ${gapMs} base ${base}: ${got}`);
    assert.equal(r.score, 100);
    const four = check("飞机场去", [1, 1, 3, 4], base, { gapMs });
    assert.deepEqual(four.got, [1, 1, 3, 4], `1-1-3-4 gap ${gapMs} base ${base}: ${four.got}`);
  }
}
// noisy room
assert.equal(check("电话", [4, 4], 160, { noise: 0.04 }).r.score, 100, "moderate noise");

// expected tones: 一/不 changes and 3rd-tone sandhi
const e = expectedTones("你好，不是一个");
assert.deepEqual(e.map((x) => x.tone), [2, 3, 2, 4, 2, 4]);
assert.deepEqual(e[0].alt, [3], "the sandhi 3rd tone is also accepted as 3");
assert.deepEqual(expectedTones("我很好").map((x) => x.tone), [2, 2, 3]);
assert.equal(expectedTones("妈妈")[1].tone, 5, "neutral tone");
// sandhi accepted either way
assert.equal(check("你好", [2, 3], 150).r.score, 100);
assert.equal(check("你好", [3, 3], 150, { ref: 150 }).r.score, 100, "with the speaker's baseline, an all-low 3-3 is heard as low");
// a baseline from someone else's voice is ignored
assert.equal(check("今天", [1, 1], 220, { ref: 100 }).r.score, 100);
// neutral tones aren't scored
const nt = check("妈妈", [1, 5], 200);
assert.equal(nt.r.syllables[1].ok, null);
assert.equal(nt.r.score, 100);

// nothing said
const quiet = scoreTones(track(new Float32Array(SR).map(() => (rnd() - 0.5) * 0.002), SR), "你好");
assert.equal(quiet.score, null);
assert.equal(quiet.heard, false);

// classify basics
assert.equal(classify([0, 0, 0, 0, 0, 0, 0, 0], false).tone, 1);
assert.equal(classify([4, 3, 2, 0, -1, -2, -3, -4], false).tone, 4);
console.log("tone tests passed");
