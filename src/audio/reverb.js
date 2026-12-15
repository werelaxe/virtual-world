/**
 * Space (life.md §11.4): impulse responses for the convolution reverb, generated in plain JavaScript.
 *
 * | preset | T60, s | character |
 * |---|---|---|
 * | `wide` (Nevsky, 25-60 m) | 0.7 | diffuse |
 * | `street` (12-20 m between 20 m walls) | 1.1 | a flutter between the two walls on sharp sounds |
 * | `yard` (yard well 10 x 15 m, walls 20 m) | 1.9 | strong flutter echo, 6-10 repeats 60-90 ms apart |
 * | `arch` (passage 3 x 15 m) | 0.8 | a boom at 100-150 Hz; steps doubled |
 * | `square` (Palace Square) | - | one clear echo 0.7-1.4 s after any sharp sound |
 * | `bridge` (under a canal bridge) | 0.6 | bright and close |
 * | `open` (garden, water, the air) | 0 | dry |
 *
 * Snow on the ground multiplies every time by 0.6 (`makeImpulse(..., { snow: true })`).
 */
import { Rng, Biquad, OnePole, len } from './dsp.js';
import { seedFrom } from '../core/rng.js';

/** @type {Object<string, {t60: number, wet: number, flutter?: number[], boom?: number, echo?: number[], bright?: boolean}>} */
export const REVERB = Object.freeze({
  wide: { t60: 0.7, wet: 0.18 },
  street: { t60: 1.1, wet: 0.26, flutter: [0.055, 5] },
  yard: { t60: 1.9, wet: 0.45, flutter: [0.075, 9] },
  arch: { t60: 0.8, wet: 0.5, boom: 125, flutter: [0.02, 4] },
  square: { t60: 0.5, wet: 0.22, echo: [1.05, 0.35] },
  bridge: { t60: 0.6, wet: 0.4, bright: true },
  open: { t60: 0.25, wet: 0 },
});

/**
 * Stereo impulse response of a preset.
 * @param {number} sr sample rate
 * @param {string} preset key of REVERB
 * @param {{snow?: boolean}} [o]
 * @returns {[Float32Array, Float32Array]}
 */
export function makeImpulse(sr, preset, o = {}) {
  const p = REVERB[preset] || REVERB.open;
  const t60 = Math.max(0.15, p.t60 * (o.snow ? 0.6 : 1));
  const tail = p.echo ? Math.max(t60, p.echo[0] + 0.6) : t60;
  const n = len(sr, tail + 0.05);
  const out = [new Float32Array(n), new Float32Array(n)];
  const k = 6.91 / t60;
  for (let c = 0; c < 2; c++) {
    const r = new Rng(seedFrom('reverb', preset, c));
    const a = out[c];
    // diffuse tail: noise, decaying, getting darker as it decays (air and soft surfaces eat the top first)
    const lp = new OnePole(p.bright ? 12000 : 8000, sr);
    for (let i = 0; i < Math.min(n, len(sr, t60 * 1.1)); i++) {
      const t = i / sr;
      lp.set((p.bright ? 12000 : 8000) * Math.exp(-t * 2.2) + 600);
      const pre = t < 0.004 ? t / 0.004 : 1;
      a[i] = lp.run(r.next() * 2 - 1) * Math.exp(-k * t) * pre;
    }
    // flutter: discrete repeats between parallel walls
    if (p.flutter) {
      const [gap, count] = p.flutter;
      for (let m = 1; m <= count; m++) {
        const t = m * gap * (1 + 0.04 * (r.next() - 0.5)) + (c ? gap * 0.08 : 0);
        const i = Math.round(t * sr);
        const g = 0.9 * Math.exp(-k * t);
        for (let j = 0; j < 24 && i + j < n; j++) a[i + j] += g * (1 - j / 24) * (j % 2 ? -1 : 1);
      }
    }
    // one clear echo from a far concave front
    if (p.echo) {
      const [t0, g0] = p.echo;
      const i0 = Math.round((t0 + (c ? 0.02 : 0)) * sr);
      const e = new Biquad('lowpass', 3000, 0.7, sr);
      for (let j = 0; j < len(sr, 0.12) && i0 + j < n; j++) a[i0 + j] += e.run((r.next() * 2 - 1) * Math.exp(-j / (sr * 0.02))) * g0 * 3;
    }
    // a boom: a resonance at 100-150 Hz under the arch
    if (p.boom) {
      const b = new Biquad('peaking', p.boom, 2, sr, 9);
      b.process(a);
    }
  }
  // equal energy for every preset: the wet gain alone decides how much is heard
  let e = 0;
  for (const a of out) for (let i = 0; i < n; i++) e += a[i] * a[i];
  const s = e > 0 ? 1 / Math.sqrt(e / 2) : 0;
  for (const a of out) for (let i = 0; i < n; i++) a[i] *= s * 0.5;
  return out;
}
