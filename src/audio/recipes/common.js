/**
 * Grains shared by the recipes: a filtered noise burst, a gliding sine or saw, a bank of damped partials.
 * Each returns a fresh mono `Float32Array` that the caller mixes in with `mixInto`.
 */
import { Biquad, noiseFn, ar, len, Sine, Saw } from '../dsp.js';

/**
 * Filtered noise burst with an attack-decay envelope.
 * @param {number} sr
 * @param {import('../dsp.js').Rng} r
 * @param {Object} o
 * @param {'white'|'pink'|'brown'} [o.colour]
 * @param {'bandpass'|'lowpass'|'highpass'} [o.type]
 * @param {number} o.f centre / cut-off, Hz
 * @param {number} [o.f1] end frequency of a sweep over the grain, Hz
 * @param {number} [o.q]
 * @param {number} [o.a] attack, s
 * @param {number} o.d decay time constant, s
 * @param {number} [o.dur] length, s (default attack + 6 decay constants)
 * @param {number} [o.second] optional second filter in series: low-pass cut-off, Hz
 */
export function noiseGrain(sr, r, o) {
  const a = o.a ?? 0.001;
  const dur = o.dur ?? a + o.d * 6;
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const ns = noiseFn(o.colour || 'white', r);
  const f = new Biquad(o.type || 'bandpass', o.f, o.q ?? 1, sr);
  const lp = o.second ? new Biquad('lowpass', o.second, 0.707, sr) : null;
  const sweep = o.f1 !== undefined && o.f1 !== o.f;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if (sweep && (i & 31) === 0) f.set(o.f * Math.pow(o.f1 / o.f, t / dur), o.q ?? 1);
    let v = f.run(ns());
    if (lp) v = lp.run(v);
    out[i] = v * ar(t, a, o.d);
  }
  return out;
}

/**
 * Sine (with optional harmonics) gliding exponentially from `f` to `f1`.
 * @param {number} sr
 * @param {Object} o
 * @param {number} o.f start Hz
 * @param {number} [o.f1] end Hz
 * @param {number} [o.a] attack s
 * @param {number} o.d decay time constant s
 * @param {number} [o.dur] s
 * @param {number[]} [o.h] amplitudes of harmonics 2, 3, ...
 */
export function toneGrain(sr, o) {
  const a = o.a ?? 0.002;
  const dur = o.dur ?? a + o.d * 6;
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const f1 = o.f1 ?? o.f;
  const h = o.h || [];
  const osc = [new Sine(sr, 0), ...h.map(() => new Sine(sr, 0))];
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = o.f * Math.pow(f1 / o.f, Math.min(1, t / dur));
    let v = osc[0].next(f);
    for (let k = 0; k < h.length; k++) v += h[k] * osc[k + 1].next(f * (k + 2));
    out[i] = v * ar(t, a, o.d);
  }
  return out;
}

/**
 * A saw following a frequency function through band-pass formants, with an amplitude function.
 * @param {number} sr
 * @param {number} dur s
 * @param {(t: number) => number} freq Hz at time t
 * @param {(t: number) => number} amp 0..1 at time t
 * @param {Array<[number, number, number]>} formants [Hz, Q, gain]
 * @param {Object} [o]
 * @param {(t: number) => Array<number>} [o.formantAt] retune formant frequencies over time (one per formant)
 * @param {number} [o.noise] amount of breath noise mixed into the source
 * @param {import('../dsp.js').Rng} [o.r]
 */
export function voiced(sr, dur, freq, amp, formants, o = {}) {
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const saw = new Saw(sr, 0);
  const bank = formants.map(([f, q]) => new Biquad('bandpass', f, q, sr));
  const ns = o.noise ? noiseFn('white', o.r) : null;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if (o.formantAt && (i & 63) === 0) {
      const fs = o.formantAt(t);
      for (let k = 0; k < bank.length; k++) bank[k].set(fs[k], formants[k][1]);
    }
    const g = amp(t);
    if (g <= 0) {
      for (let k = 0; k < bank.length; k++) bank[k].run(0);
      saw.next(freq(t));
      continue;
    }
    let src = saw.next(freq(t));
    if (ns) src += o.noise * ns();
    let v = 0;
    for (let k = 0; k < bank.length; k++) v += formants[k][2] * bank[k].run(src);
    out[i] = v * g;
  }
  return out;
}

/**
 * A bank of exponentially decaying partials: `[[Hz, amplitude, T60 seconds], ...]`. Partials may beat: a
 * fourth entry splits the partial into two at +-beat/2 Hz.
 * @param {number} sr
 * @param {Array<number[]>} partials
 * @param {number} dur s
 * @param {import('../dsp.js').Rng} r for start phases
 */
export function partials(sr, partials, dur, r) {
  const n = len(sr, dur);
  const out = new Float32Array(n);
  for (const p of partials) {
    const [f, amp, t60, beat = 0] = p;
    if (f >= sr * 0.45) continue;
    const k = Math.exp(-6.91 / (t60 * sr)); // per-sample amplitude factor reaching -60 dB at t60
    const lines = beat ? [f - beat / 2, f + beat / 2] : [f];
    for (const fl of lines) {
      // rotating phasor: two multiplications per sample
      const w = (2 * Math.PI * fl) / sr;
      const c = Math.cos(w);
      const s = Math.sin(w);
      const ph = r.next() * 2 * Math.PI;
      let x = Math.cos(ph);
      let y = Math.sin(ph);
      let g = amp / lines.length;
      const end = Math.min(n, Math.ceil(t60 * 1.2 * sr));
      for (let i = 0; i < end; i++) {
        out[i] += g * y;
        const nx = x * c - y * s;
        y = x * s + y * c;
        x = nx;
        g *= k;
      }
    }
  }
  return out;
}
