/**
 * Plain-JavaScript DSP for the sound library: no WebAudio here, so every recipe runs (and is tested) in Node as
 * well as in the browser. Recipes write mono or stereo `Float32Array`s that the engine turns into AudioBuffers.
 *
 * Building blocks (the vocabulary of life.md §11.3): seeded noise in three colours, RBJ biquads (`lp`, `hp`,
 * `bp`, `peak`), band-limited saw (polyBLEP), sine and phasor helpers, envelopes, grains placed with wrap-around
 * (so a loop has no seam), normalisation, and `analyze()` (peak, RMS, duration, spectral centroid) used by the
 * offline measurements.
 *
 * ```js
 * const out = new Float32Array(sr * 0.2);
 * const r = new Rng(seedFrom('step', 3));
 * const n = noiseFn('pink', r);
 * const f = new Biquad('bandpass', 700, 1, sr);
 * for (let i = 0; i < out.length; i++) out[i] = f.run(n()) * ar(i / sr, 0.002, 0.04);
 * normalize(out, 0.5);
 * ```
 */
import { Rng } from '../core/rng.js';

export { Rng };

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------------------------------- filters */

/** RBJ cookbook biquad, direct form I. `bandpass` has 0 dB peak gain. */
export class Biquad {
  /**
   * @param {'lowpass'|'highpass'|'bandpass'|'peaking'|'notch'|'lowshelf'|'highshelf'} type
   * @param {number} freq Hz
   * @param {number} q
   * @param {number} sr sample rate
   * @param {number} [gainDb] for peaking and shelves
   */
  constructor(type, freq, q, sr, gainDb = 0) {
    this.type = type;
    this.sr = sr;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.b0 = this.b1 = this.b2 = this.a1 = this.a2 = 0;
    this.set(freq, q, gainDb);
  }

  /** Retune (state is kept, so a sweep is smooth). */
  set(freq, q = 0.707, gainDb = 0) {
    const sr = this.sr;
    const f = Math.max(5, Math.min(freq, sr * 0.45));
    const w0 = (TAU * f) / sr;
    const cs = Math.cos(w0);
    const sn = Math.sin(w0);
    const alpha = sn / (2 * Math.max(0.05, q));
    let b0, b1, b2, a0, a1, a2;
    switch (this.type) {
      case 'highpass':
        b0 = (1 + cs) / 2;
        b1 = -(1 + cs);
        b2 = (1 + cs) / 2;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case 'bandpass':
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case 'notch':
        b0 = 1;
        b1 = -2 * cs;
        b2 = 1;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case 'peaking': {
        const A = Math.pow(10, gainDb / 40);
        b0 = 1 + alpha * A;
        b1 = -2 * cs;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cs;
        a2 = 1 - alpha / A;
        break;
      }
      case 'lowshelf':
      case 'highshelf': {
        const A = Math.pow(10, gainDb / 40);
        const s = 2 * Math.sqrt(A) * alpha;
        if (this.type === 'lowshelf') {
          b0 = A * (A + 1 - (A - 1) * cs + s);
          b1 = 2 * A * (A - 1 - (A + 1) * cs);
          b2 = A * (A + 1 - (A - 1) * cs - s);
          a0 = A + 1 + (A - 1) * cs + s;
          a1 = -2 * (A - 1 + (A + 1) * cs);
          a2 = A + 1 + (A - 1) * cs - s;
        } else {
          b0 = A * (A + 1 + (A - 1) * cs + s);
          b1 = -2 * A * (A - 1 + (A + 1) * cs);
          b2 = A * (A + 1 + (A - 1) * cs - s);
          a0 = A + 1 - (A - 1) * cs + s;
          a1 = 2 * (A - 1 - (A + 1) * cs);
          a2 = A + 1 - (A - 1) * cs - s;
        }
        break;
      }
      default: // lowpass
        b0 = (1 - cs) / 2;
        b1 = 1 - cs;
        b2 = (1 - cs) / 2;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }

  /** Filter one sample. */
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  /** Filter a range of an array in place. */
  process(a, start = 0, end = a.length) {
    for (let i = start; i < end; i++) a[i] = this.run(a[i]);
    return a;
  }

  reset() {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    return this;
  }
}

/** One-pole low-pass (cheap smoothing), coefficient from a cut-off in Hz. */
export class OnePole {
  constructor(freq, sr) {
    this.sr = sr;
    this.y = 0;
    this.set(freq);
  }
  set(freq) {
    this.k = 1 - Math.exp((-TAU * Math.max(1, freq)) / this.sr);
    return this;
  }
  run(x) {
    this.y += this.k * (x - this.y);
    return this.y;
  }
}

/* --------------------------------------------------------------------------------------------- noise */

/**
 * A noise generator of a colour, seeded.
 * @param {'white'|'pink'|'brown'} colour
 * @param {Rng} r
 * @returns {() => number} roughly unit-variance samples in about [-1, 1]
 */
export function noiseFn(colour, r) {
  if (colour === 'pink') {
    // Paul Kellet's refined pink filter
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    return () => {
      const w = r.next() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      const out = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
      return out * 0.11;
    };
  }
  if (colour === 'brown') {
    let last = 0;
    return () => {
      const w = r.next() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      return last * 3.5;
    };
  }
  return () => r.next() * 2 - 1;
}

/**
 * Fill an array with noise.
 * @param {Float32Array} a
 * @param {'white'|'pink'|'brown'} colour
 * @param {Rng} r
 */
export function fillNoise(a, colour, r) {
  const n = noiseFn(colour, r);
  for (let i = 0; i < a.length; i++) a[i] = n();
  return a;
}

/**
 * Slowly wandering random value (smoothed noise) for drifts and gusts: about `rate` changes per second.
 * @param {Rng} r @param {number} rate Hz @param {number} sr
 * @returns {() => number} values in about [-1, 1]
 */
export function drift(r, rate, sr) {
  let cur = r.next() * 2 - 1;
  let target = r.next() * 2 - 1;
  let t = 0;
  const step = rate / sr;
  return () => {
    t += step;
    if (t >= 1) {
      t -= 1;
      cur = target;
      target = r.next() * 2 - 1;
    }
    const s = t * t * (3 - 2 * t);
    return cur + (target - cur) * s;
  };
}

/* ------------------------------------------------------------------------------------------ oscillators */

function polyBlep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

/** Band-limited sawtooth with a running phase; call `next(freq)` once per sample. */
export class Saw {
  constructor(sr, phase = 0) {
    this.sr = sr;
    this.p = phase;
  }
  next(freq) {
    const dt = Math.min(0.5, Math.abs(freq) / this.sr);
    this.p += dt;
    if (this.p >= 1) this.p -= 1;
    return 2 * this.p - 1 - polyBlep(this.p, dt);
  }
}

/** Band-limited square (two saws). */
export class Square {
  constructor(sr, phase = 0) {
    this.a = new Saw(sr, phase);
    this.b = new Saw(sr, (phase + 0.5) % 1);
  }
  next(freq) {
    return 0.5 * (this.a.next(freq) - this.b.next(freq));
  }
}

/** Sine with a running phase (for glides). */
export class Sine {
  constructor(sr, phase = 0) {
    this.sr = sr;
    this.p = phase;
  }
  next(freq) {
    this.p += freq / this.sr;
    if (this.p >= 1) this.p -= Math.floor(this.p);
    return Math.sin(TAU * this.p);
  }
}

/* ----------------------------------------------------------------------------------------- envelopes */

/** Attack-decay envelope: linear rise over `a` s, exponential fall with time constant `d` s. */
export function ar(t, a, d) {
  if (t < 0) return 0;
  if (t < a) return t / a;
  return Math.exp(-(t - a) / d);
}

/** Raised-cosine window over [0, len]: 0 at both ends, 1 in the middle. */
export function hann(t, len) {
  if (t <= 0 || t >= len) return 0;
  return 0.5 - 0.5 * Math.cos((TAU * t) / len);
}

/** Smooth trapezoid: fade in over `a`, hold, fade out over `r`, total `len` seconds. */
export function trap(t, len, a, r) {
  if (t <= 0 || t >= len) return 0;
  let g = 1;
  if (t < a) g = 0.5 - 0.5 * Math.cos((Math.PI * t) / a);
  const tr = len - t;
  if (tr < r) g *= 0.5 - 0.5 * Math.cos((Math.PI * tr) / r);
  return g;
}

/** Linear interpolation through breakpoints `[[t0, v0], [t1, v1], ...]`. */
export function curve(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [t1, v1] = points[i];
    if (t <= t1) {
      const [t0, v0] = points[i - 1];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1);
    }
  }
  return points[points.length - 1][1];
}

/* -------------------------------------------------------------------------------------------- buffers */

/** Seconds to samples. */
export function len(sr, seconds) {
  return Math.max(1, Math.round(sr * seconds));
}

/**
 * Add `src` into `dst` at a sample offset, with a gain. With `wrap` the part past the end continues at the
 * start (grains of a loop never cut at the seam).
 */
export function mixInto(dst, src, offset, gain = 1, wrap = false) {
  const n = dst.length;
  offset = Math.round(offset);
  for (let i = 0; i < src.length; i++) {
    let k = offset + i;
    if (k >= n || k < 0) {
      if (!wrap) continue;
      k = ((k % n) + n) % n;
    }
    dst[k] += src[i] * gain;
  }
  return dst;
}

/**
 * Scale so that the peak is `target`. Silent input stays silent.
 * @returns {Float32Array|Float32Array[]} the same array(s)
 */
export function normalize(a, target = 0.5) {
  const chans = Array.isArray(a) ? a : [a];
  let peak = 0;
  for (const c of chans) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]));
  if (peak > 1e-9) {
    const k = target / peak;
    for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k;
  }
  return a;
}

/** Scale so that the RMS is `target` (a loop bed is set by its average level, not its peaks), then clamp peaks. */
export function normalizeRms(a, target = 0.12, ceiling = 0.95) {
  const chans = Array.isArray(a) ? a : [a];
  let s = 0;
  let n = 0;
  for (const c of chans) {
    for (let i = 0; i < c.length; i++) s += c[i] * c[i];
    n += c.length;
  }
  const rms = Math.sqrt(s / Math.max(1, n));
  if (rms > 1e-9) {
    const k = target / rms;
    for (const c of chans) for (let i = 0; i < c.length; i++) c[i] = Math.max(-ceiling, Math.min(ceiling, c[i] * k));
  }
  return a;
}

/** Short linear fades at both ends (no click at start or end of a one-shot). */
export function fadeEnds(a, sr, fadeIn = 0.002, fadeOut = 0.01) {
  const ni = Math.min(a.length, Math.round(sr * fadeIn));
  const no = Math.min(a.length, Math.round(sr * fadeOut));
  for (let i = 0; i < ni; i++) a[i] *= i / ni;
  for (let i = 0; i < no; i++) a[a.length - 1 - i] *= i / no;
  return a;
}

/**
 * Make a continuous loop seamless: cross-fade its last `fade` seconds into its start, then cut them off.
 * @returns {Float32Array} a new, shorter array
 */
export function seamless(a, sr, fade = 0.5) {
  const nf = Math.min(Math.floor(a.length / 3), Math.round(sr * fade));
  const n = a.length - nf;
  const out = a.slice(0, n);
  for (let i = 0; i < nf; i++) {
    const t = i / nf;
    const g = Math.sqrt(t);
    const h = Math.sqrt(1 - t);
    out[i] = a[i] * g + a[n + i] * h;
  }
  return out;
}

/** A stereo pair from two mono generators (`fn(channel)` fills a fresh array). */
export function stereo(n, fn) {
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  fn(l, 0);
  fn(r, 1);
  return [l, r];
}

/* ----------------------------------------------------------------------------------------- analysis */

/** In-place iterative radix-2 FFT of `re`, `im` (length a power of two). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const ang = -TAU / size;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let s = 0; s < n; s += size) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = s + k;
        const b = a + half;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/**
 * @typedef {Object} SoundMetrics
 * @property {number} seconds length of the rendered signal
 * @property {number} peak largest absolute sample
 * @property {number} peakDb peak in dBFS
 * @property {number} rmsDb RMS over the audible part, dBFS
 * @property {number} duration seconds from the first to the last 10 ms window within 40 dB of the loudest one
 * @property {number} centroid spectral centroid of the audible part, Hz (magnitude-weighted)
 * @property {number} low share of spectral energy below 250 Hz
 * @property {number} high share of spectral energy above 4 kHz
 * @property {number} clipped samples at or beyond 0.999
 * @property {boolean} silent true when the peak is below -60 dBFS
 */

/**
 * Measure a rendered sound (mono or the channels of a stereo signal, averaged).
 * @param {Float32Array|Float32Array[]} data
 * @param {number} sr
 * @returns {SoundMetrics}
 */
export function analyze(data, sr) {
  const chans = Array.isArray(data) ? data : [data];
  const n = chans[0].length;
  const mono = new Float32Array(n);
  let peak = 0;
  let clipped = 0;
  for (const c of chans) {
    for (let i = 0; i < n; i++) {
      const v = c[i];
      mono[i] += v / chans.length;
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
    }
  }
  const win = Math.max(1, Math.round(sr * 0.01));
  const frames = Math.ceil(n / win);
  const fr = new Float64Array(frames);
  let maxFr = 0;
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const end = Math.min(n, (f + 1) * win);
    for (let i = f * win; i < end; i++) s += mono[i] * mono[i];
    fr[f] = s / Math.max(1, end - f * win);
    if (fr[f] > maxFr) maxFr = fr[f];
  }
  const floor = maxFr * 1e-4; // -40 dB
  let first = -1;
  let last = -1;
  let sum = 0;
  let cnt = 0;
  for (let f = 0; f < frames; f++) {
    if (fr[f] > floor && maxFr > 0) {
      if (first < 0) first = f;
      last = f;
    }
  }
  if (first >= 0) {
    for (let f = first; f <= last; f++) {
      sum += fr[f];
      cnt++;
    }
  }
  const rms = cnt ? Math.sqrt(sum / cnt) : 0;
  // spectrum of the audible part: averaged magnitude of Hann-windowed frames of 2048
  const N = 2048;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const mag = new Float64Array(N / 2);
  const s0 = first >= 0 ? first * win : 0;
  const s1 = last >= 0 ? Math.min(n, (last + 1) * win) : n;
  const hop = Math.max(N / 2, Math.floor((s1 - s0) / 48));
  let used = 0;
  for (let start = s0; start < s1 || used === 0; start += hop) {
    for (let i = 0; i < N; i++) {
      const k = start + i;
      re[i] = k < n ? mono[k] * (0.5 - 0.5 * Math.cos((TAU * i) / (N - 1))) : 0;
      im[i] = 0;
    }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) mag[i] += Math.hypot(re[i], im[i]);
    used++;
    if (start + N >= s1) break;
  }
  let wsum = 0;
  let msum = 0;
  let e = 0;
  let eLow = 0;
  let eHigh = 0;
  for (let i = 1; i < N / 2; i++) {
    const f = (i * sr) / N;
    wsum += f * mag[i];
    msum += mag[i];
    const p = mag[i] * mag[i];
    e += p;
    if (f < 250) eLow += p;
    if (f > 4000) eHigh += p;
  }
  const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  const r1 = (v) => Math.round(v * 10) / 10;
  return {
    seconds: r1((n / sr) * 100) / 100,
    peak: Math.round(peak * 1000) / 1000,
    peakDb: r1(db(peak)),
    rmsDb: r1(db(rms)),
    duration: first >= 0 ? Math.round(((last - first + 1) * win * 100) / sr) / 100 : 0,
    centroid: msum > 0 ? Math.round(wsum / msum) : 0,
    low: e > 0 ? Math.round((eLow / e) * 100) / 100 : 0,
    high: e > 0 ? Math.round((eHigh / e) * 100) / 100 : 0,
    clipped,
    silent: peak < 0.001,
  };
}
