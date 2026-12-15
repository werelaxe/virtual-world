/**
 * Bells and the noon gun (life.md §11.3 row "bells", §11.5).
 *
 * A stroke has partials at 0.5, 1, 1.2, 1.5, 2, 2.5, 3 and 4.2 x the nominal pitch with amplitudes 0.6, 1, 0.7,
 * 0.5, 0.6, 0.3, 0.25, 0.15, each decaying with `T = T0 (f0 / f)^0.7`, plus a 5 ms noise strike. Russian bells
 * are not tuned to a scale: the engine replays one stroke at any pitch (`freq` option -> playback rate).
 * The lower partials beat slowly, as cast bells do.
 */
import { len, mixInto, normalize, fadeEnds, Biquad, noiseFn, ar } from '../dsp.js';
import { noiseGrain, toneGrain, partials } from './common.js';

const RATIOS = [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4.2];
const AMPS = [0.6, 1, 0.7, 0.5, 0.6, 0.3, 0.25, 0.15];

/**
 * One stroke of a bell.
 * @param {number} sr
 * @param {import('../dsp.js').Rng} r
 * @param {number} f0 nominal pitch, Hz
 * @param {number} T0 decay (to -60 dB) of the nominal, s
 * @param {number} dur rendered length, s
 * @param {number} [strike] level of the clapper's noise strike
 */
export function bellStroke(sr, r, f0, T0, dur, strike = 0.5) {
  const list = RATIOS.map((k, i) => {
    const f = f0 * k * (1 + 0.004 * (r.next() - 0.5));
    const T = T0 * Math.pow(f0 / f, 0.7);
    return [f, AMPS[i], T, i < 3 ? 0.3 + 0.9 * r.next() : 0];
  });
  // the clang of the first instant: high inharmonic partials that die at once
  list.push([f0 * 5.4, 0.12, T0 * 0.05], [f0 * 6.8, 0.08, T0 * 0.035]);
  const out = partials(sr, list, dur, r);
  mixInto(out, noiseGrain(sr, r, { f: Math.min(sr * 0.4, f0 * 6), q: 0.7, a: 0.0005, d: 0.0015, dur: 0.008 }), 0, strike);
  fadeEnds(out, sr, 0.0005, Math.min(1.5, dur * 0.2));
  return normalize(out, 0.5);
}

/** Nominal pitches of the rendered strokes (the engine scales the playback rate from these). */
export const BELL_BASE = Object.freeze({
  big: 135,
  middle: 380,
  small: 1150,
  chime: 520,
  hour: 250,
});

export const bellBig = (sr, r) => bellStroke(sr, r, BELL_BASE.big, 14, 16, 0.35);
export const bellMiddle = (sr, r) => bellStroke(sr, r, BELL_BASE.middle, 6, 9, 0.45);
export const bellSmall = (sr, r) => bellStroke(sr, r, BELL_BASE.small, 2.2, 4, 0.5);
/** A carillon bell of the Peter and Paul tower (the quarter phrases). */
export const bellChime = (sr, r) => bellStroke(sr, r, BELL_BASE.chime, 3.5, 5, 0.4);
/** The deeper bell that counts the hours. */
export const bellHour = (sr, r) => bellStroke(sr, r, BELL_BASE.hour, 8, 10, 0.4);

/**
 * The noon gun at the source: a crack (`noise(white)`, 2 ms attack, lp sweeping 4 000 -> 150 Hz in 0.6 s) with a
 * deep thump (`sine` 55 Hz decaying in 0.8 s), 3-5 echoes from the embankment fronts over 0.4-1.5 s and a 3-4 s
 * rumble rolling down the river. `muffled`: heard inside streets, a thump through lp(400) without the crack.
 */
export function cannon(sr, r, o = {}) {
  const muffled = !!o.muffled;
  const dur = 6.5;
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const crackLen = len(sr, 0.9);
  const crack = new Float32Array(crackLen);
  const ws = noiseFn('white', r);
  const lp = new Biquad('lowpass', 4000, 0.7, sr);
  for (let i = 0; i < crackLen; i++) {
    const t = i / sr;
    if ((i & 15) === 0) lp.set(4000 * Math.pow(150 / 4000, Math.min(1, t / 0.6)), 0.7);
    crack[i] = lp.run(ws()) * ar(t, 0.002, 0.12);
  }
  const thump = toneGrain(sr, { f: 62, f1: 48, a: 0.004, d: 0.25, dur: 1.2 });
  if (!muffled) mixInto(out, crack, 0.002 * sr, 1.4);
  mixInto(out, thump, 0.002 * sr, muffled ? 1.2 : 0.9);
  // echoes: copies of the shot, darker and weaker
  const echoes = 3 + Math.floor(r.next() * 3);
  for (let k = 0; k < echoes; k++) {
    const t = 0.4 + (1.1 * k) / echoes + 0.15 * r.next();
    const g = (muffled ? 0.25 : 0.35) * Math.pow(0.7, k) * (0.7 + 0.3 * r.next());
    const e = crack.slice();
    new Biquad('lowpass', 1200 / (1 + k), 0.7, sr).process(e);
    mixInto(out, e, t * sr, g * 2);
    mixInto(out, thump, t * sr, g * 0.6);
  }
  // the rumble rolling down the river
  const rn = len(sr, 4.5);
  const rumble = new Float32Array(rn);
  const bs = noiseFn('brown', r);
  const rl = new Biquad('lowpass', 160, 0.7, sr);
  for (let i = 0; i < rn; i++) {
    const t = i / sr;
    rumble[i] = rl.run(bs()) * ar(t, 0.6, 1.2) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.7 * t));
  }
  mixInto(out, rumble, 0.3 * sr, muffled ? 2.2 : 1.6);
  if (muffled) new Biquad('lowpass', 400, 0.7, sr).process(out);
  new Biquad('highpass', 32, 0.7, sr).process(out); // the brown rumble's sub-audio drift only eats headroom
  fadeEnds(out, sr, 0.0005, 1.0);
  return normalize(out, 0.5);
}
