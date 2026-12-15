/**
 * Footsteps and the listener's own body (life.md §11.3, row "footsteps"): one grain per step, heel then a
 * softer roll of the toe. Surfaces follow `ctx.world.ground.materialAt` (`asphalt`, `setts`, `slabs` = granite
 * slabs, `gravel`, `grass`, `earth`, `metal`, `wood`, `water`) plus `snow`, `slush` and `wet` asphalt.
 *
 * Every recipe is `(sr, rng, opts) => Float32Array` (mono), normalised to a peak of 0.5.
 */
import { len, mixInto, normalize, fadeEnds, Biquad, noiseFn, ar } from '../dsp.js';
import { noiseGrain, toneGrain, partials } from './common.js';

/** Body of a heel strike on hard ground: a short band of noise and a low thump. */
function strike(sr, r, out, at, o) {
  const g = o.gain ?? 1;
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: o.f ?? 700, q: o.q ?? 1, a: 0.0008, d: o.d ?? 0.011 }), at * sr, 1.0 * g);
  mixInto(out, toneGrain(sr, { f: o.thump ?? 95, f1: (o.thump ?? 95) * 0.7, a: 0.001, d: 0.016 }), at * sr, (o.low ?? 0.35) * g);
  mixInto(out, noiseGrain(sr, r, { f: 3200, q: 0.8, a: 0.004, d: 0.018 }), (at + 0.004) * sr, (o.scuff ?? 0.1) * g);
}

/** The hard heel tick of a granite slab or sett: bp(2200, 6), 15 ms. */
function tick(sr, r, out, at, gain, f = 2200) {
  mixInto(out, noiseGrain(sr, r, { f, q: 6, a: 0.0004, d: 0.0035 }), at * sr, gain);
}

/** Gravel crunch: micro-grains bp(3500, 1) spread over `span` seconds. */
function crunch(sr, r, out, at, span, count, gain, f = 3500) {
  for (let k = 0; k < count; k++) {
    const t = at + span * Math.pow(r.next(), 1.4);
    const gg = gain * (0.4 + 0.6 * r.next()) * (1 - (t - at) / (span * 1.3));
    mixInto(out, noiseGrain(sr, r, { f: f * (0.7 + 0.6 * r.next()), q: 1.2, a: 0.0005, d: 0.002 + 0.003 * r.next() }), t * sr, gg);
  }
}

/** A drop of water: a sine chirping upwards, the "plink" of a splash. */
function droplet(sr, r, out, at, gain) {
  const f = 900 + 1800 * r.next();
  mixInto(out, toneGrain(sr, { f, f1: f * (1.4 + 0.6 * r.next()), a: 0.001, d: 0.008 + 0.01 * r.next(), dur: 0.05 }), at * sr, gain);
}

function finish(out, sr) {
  fadeEnds(out, sr, 0.0005, 0.02);
  return normalize(out, 0.5);
}

function step(sr, r, dur, fn) {
  const out = new Float32Array(len(sr, dur));
  const toe = 0.045 + 0.04 * r.next();
  fn(out, 0.004, 1);
  fn(out, toe, 0.35 + 0.25 * r.next());
  return finish(out, sr);
}

/** @type {Object<string, (sr: number, r: import('../dsp.js').Rng, o: Object) => Float32Array>} */
export const STEPS = {
  asphalt: (sr, r) =>
    step(sr, r, 0.22, (out, t, g) => strike(sr, r, out, t, { gain: g, f: 650 + 150 * r.next(), d: 0.011 })),

  wet: (sr, r) =>
    step(sr, r, 0.25, (out, t, g) => {
      strike(sr, r, out, t, { gain: g, f: 700, d: 0.01, scuff: 0.05 });
      // a thin film of water: a short bright hiss and a drop or two
      mixInto(out, noiseGrain(sr, r, { type: 'highpass', f: 2500, q: 0.7, a: 0.003, d: 0.03 }), (t + 0.003) * sr, 0.35 * g);
      if (r.next() < 0.7) droplet(sr, r, out, t + 0.02 + 0.03 * r.next(), 0.12 * g);
    }),

  slabs: (sr, r) =>
    step(sr, r, 0.24, (out, t, g) => {
      strike(sr, r, out, t, { gain: g * 0.85, f: 900, q: 1.2, d: 0.01, low: 0.25 });
      tick(sr, r, out, t, 0.9 * g);
    }),

  setts: (sr, r) =>
    step(sr, r, 0.24, (out, t, g) => {
      // as granite, with a random level per stone and a second clack where the boot meets an edge
      const k = 0.55 + 0.6 * r.next();
      strike(sr, r, out, t, { gain: g * 0.8, f: 800, q: 1.2, d: 0.01, low: 0.3 });
      tick(sr, r, out, t, 0.8 * g * k, 1900 + 800 * r.next());
      if (r.next() < 0.6) tick(sr, r, out, t + 0.012 + 0.01 * r.next(), 0.35 * g * k, 1500);
    }),

  gravel: (sr, r) =>
    step(sr, r, 0.3, (out, t, g) => {
      strike(sr, r, out, t, { gain: 0.35 * g, f: 500, d: 0.012, low: 0.4, scuff: 0 });
      crunch(sr, r, out, t, 0.12, 8, 0.9 * g);
      crunch(sr, r, out, t + 0.01, 0.1, 5, 0.45 * g, 1500);
    }),

  grass: (sr, r) =>
    step(sr, r, 0.3, (out, t, g) => {
      mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 1800, q: 0.6, a: 0.015, d: 0.04 }), t * sr, 0.8 * g);
      mixInto(out, toneGrain(sr, { f: 75, f1: 55, a: 0.003, d: 0.02 }), t * sr, 0.3 * g);
      crunch(sr, r, out, t + 0.01, 0.08, 4, 0.15 * g, 5000);
    }),

  earth: (sr, r) =>
    step(sr, r, 0.26, (out, t, g) => {
      strike(sr, r, out, t, { gain: g, f: 420, q: 0.8, d: 0.014, low: 0.6, scuff: 0.05 });
      crunch(sr, r, out, t, 0.06, 3, 0.25 * g, 2500);
    }),

  metal: (sr, r) => {
    // a riveted steel deck: the heel rings the plate, a low boom from the span
    const out = new Float32Array(len(sr, 0.6));
    const d = 0.94 + 0.12 * r.next();
    const ring = (t, g) => {
      strike(sr, r, out, t, { gain: 0.6 * g, f: 1500, q: 1, d: 0.006, low: 0.5, thump: 85 });
      const p = partials(
        sr,
        [
          [310 * d, 0.5, 0.25],
          [742 * d, 0.6, 0.3],
          [1290 * d, 0.4, 0.22],
          [2150 * d, 0.3, 0.15],
          [3420 * d, 0.18, 0.1],
        ],
        0.45,
        r,
      );
      mixInto(out, p, t * sr, 0.35 * g);
    };
    ring(0.004, 1);
    ring(0.05 + 0.03 * r.next(), 0.4);
    return finish(out, sr);
  },

  wood: (sr, r) =>
    step(sr, r, 0.3, (out, t, g) => {
      // timber deck of a pier: sine 180 Hz, 80 ms thump, a hollow box resonance and a knock
      mixInto(out, toneGrain(sr, { f: 180 + 20 * r.next(), f1: 160, a: 0.002, d: 0.025, dur: 0.12 }), t * sr, 0.9 * g);
      mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 420, q: 5, a: 0.001, d: 0.03 }), t * sr, 0.5 * g);
      mixInto(out, noiseGrain(sr, r, { f: 1100, q: 2, a: 0.0005, d: 0.006 }), t * sr, 0.35 * g);
      if (g === 1 && r.next() < 0.25) {
        // a plank creaks now and then
        const c = new Float32Array(len(sr, 0.15));
        const f = new Biquad('bandpass', 750, 6, sr);
        let ph = 0;
        for (let i = 0; i < c.length; i++) {
          const tt = i / sr;
          ph += (85 + 60 * tt) / sr;
          ph -= Math.floor(ph);
          c[i] = f.run(ph * 2 - 1) * Math.sin((Math.PI * tt) / 0.15);
        }
        mixInto(out, c, (t + 0.03) * sr, 0.25);
      }
    }),

  water: (sr, r) => {
    // shallow water: a splash, a few drops, the low plunge of the foot
    const out = new Float32Array(len(sr, 0.45));
    mixInto(out, noiseGrain(sr, r, { f: 2400, f1: 900, q: 0.9, a: 0.004, d: 0.05, dur: 0.3 }), 0.004 * sr, 1);
    mixInto(out, toneGrain(sr, { f: 220, f1: 90, a: 0.004, d: 0.03, dur: 0.15 }), 0.004 * sr, 0.4);
    const drops = 4 + Math.floor(r.next() * 5);
    for (let k = 0; k < drops; k++) droplet(sr, r, out, 0.03 + 0.25 * r.next(), 0.25 + 0.2 * r.next());
    return finish(out, sr);
  },

  snow: (sr, r) =>
    step(sr, r, 0.32, (out, t, g) => {
      // dry snow below -5 C: a squeak sweeping 900 -> 2200 Hz in 150 ms over a soft crunch
      mixInto(out, noiseGrain(sr, r, { f: 900, f1: 2200, q: 8, a: 0.02, d: 0.05, dur: 0.15 }), t * sr, 0.9 * g);
      crunch(sr, r, out, t, 0.1, 10, 0.3 * g, 3000);
    }),

  slush: (sr, r) =>
    step(sr, r, 0.32, (out, t, g) => {
      // lp(600) squelch: low noise wobbling at ~30 Hz, then a wet drop
      const n = len(sr, 0.16);
      const s = new Float32Array(n);
      const ns = noiseFn('pink', r);
      const f = new Biquad('lowpass', 600, 1.5, sr);
      for (let i = 0; i < n; i++) {
        const tt = i / sr;
        s[i] = f.run(ns()) * ar(tt, 0.01, 0.04) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 30 * tt));
      }
      mixInto(out, s, t * sr, 1.2 * g);
      if (r.next() < 0.5) droplet(sr, r, out, t + 0.05, 0.1 * g);
    }),
};

/** Landing after a jump or a fall: a heavy body thump (the surface layer is added by the engine). */
export function land(sr, r) {
  const out = new Float32Array(len(sr, 0.35));
  mixInto(out, toneGrain(sr, { f: 75, f1: 42, a: 0.002, d: 0.05, dur: 0.3 }), 0.002 * sr, 1);
  mixInto(out, noiseGrain(sr, r, { colour: 'brown', type: 'lowpass', f: 300, q: 0.7, a: 0.002, d: 0.04 }), 0.002 * sr, 0.8);
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 900, q: 0.8, a: 0.001, d: 0.012 }), 0.003 * sr, 0.35);
  return finish(out, sr);
}

/** Falling into the water from the embankment: impact, plunge, a curtain of drops. */
export function splash(sr, r) {
  const out = new Float32Array(len(sr, 1.4));
  mixInto(out, noiseGrain(sr, r, { f: 3000, f1: 700, q: 0.7, a: 0.005, d: 0.12, dur: 0.8 }), 0, 1);
  mixInto(out, noiseGrain(sr, r, { colour: 'brown', type: 'lowpass', f: 400, q: 0.7, a: 0.01, d: 0.15, dur: 0.9 }), 0, 0.9);
  mixInto(out, toneGrain(sr, { f: 160, f1: 55, a: 0.01, d: 0.12, dur: 0.6 }), 0.02 * sr, 0.5);
  const drops = 18 + Math.floor(r.next() * 10);
  for (let k = 0; k < drops; k++) droplet(sr, r, out, 0.08 + 1.0 * Math.pow(r.next(), 1.6), 0.15 + 0.2 * r.next());
  return finish(out, sr);
}
