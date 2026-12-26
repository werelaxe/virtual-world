/**
 * The New Year and the fireworks (life.md §10.3, §10.6, §11.3): the organ of the carousel, skates on ice, the pans of
 * the fair, a sparkler, sleigh bells, the shells of a firework. All synthesised: no file, no licence.
 *
 * The organ plays two tunes that belong to everybody: the first waltz of "An der schönen blauen Donau" (J. Strauss II,
 * 1867) and the melody of «В лесу родилась ёлочка» (L. K. Bekman, 1905; he died in 1939; no words are sung).
 */
import { len, mixInto, normalize, normalizeRms, fadeEnds, seamless, Biquad, noiseFn, ar, hann } from '../dsp.js';
import { noiseGrain, toneGrain, partials } from './common.js';

/* ------------------------------------------------------------------------------------- the carousel */

const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** Hertz of a note as `c#5`, `bb4`. */
export function pitch(name) {
  const m = /^([a-g])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`no note "${name}"`);
  const k = STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
  return 440 * 2 ** ((k - 69) / 12);
}

/** `note:beats` in order (`-` a rest). @returns {Array<[number, number, number]>} beat, length in beats, Hz */
export function tune(text) {
  const out = [];
  let t = 0;
  for (const w of text.trim().split(/\s+/)) {
    const [n, d] = w.split(':');
    const l = d === undefined ? 1 : +d;
    if (n !== '-') for (const x of n.split('+')) out.push([t, l, pitch(x)]);
    t += l;
  }
  out.beats = t;
  return out;
}

/** 32 bars of three beats after a pick-up of one. */
export const WALTZ = `d4 d4 f#4 a4 a4 a5+f#5:.6 -:.4 a5+f#5:.6 -:.4 - f#5+d5:.6 -:.4 f#5+d5:.6 -:.4 -:2 d4
 d4 f#4 a4 a4 a5+f#5:.6 -:.4 a5+f#5:.6 -:.4 - g5+e5:.6 -:.4 g5+e5:.6 -:.4 -:2 c#4
 c#4 e4 b4 b4 b5+g5:.6 -:.4 b5+g5:.6 -:.4 - g5+e5:.6 -:.4 g5+e5:.6 -:.4 -:2 c#4
 c#4 e4 b4 b4 b5+g5:.6 -:.4 b5+g5:.6 -:.4 - f#5+d5:.6 -:.4 f#5+d5:.6 -:.4 -:2 d4
 d4 f#4 a4 d5 d6+a5:.6 -:.4 d6+a5:.6 -:.4 - a5+f#5:.6 -:.4 a5+f#5:.6 -:.4 -:2 d4
 d4 f#4 a4 d5 d6+b5:.6 -:.4 d6+b5:.6 -:.4 - b5+g5:.6 -:.4 b5+g5:.6 -:.4 -:2 e4
 e4 g4 b4 b4:4 g#4 a4 f#5:4 d5 f#4 f#4:2 e4 b4:2 a4 d4:2 -`;
/** The chords under it, one a bar. */
export const WALTZ_BARS = 'D D D D D D A A A A A A A A D D D D D D D G G G G G G D D A A D';
/** Eight bars of two beats after a pick-up of half a beat. */
export const YOLOCHKA = `c5:.5 a5:.5 a5:.5 g5:.5 a5:.5 f5:.5 c5:.5 c5:.5 c5:.5 a5:.5 a5:.5 bb5:.5 g5:.5 c6:1.5 c5:.5
 d5:.5 d5:.5 bb5:.5 bb5:.5 a5:.5 g5:.5 f5:.5 c5:.5 a5:.5 a5:.5 g5:.5 a5:.5 f5:1.5`;
export const YOLOCHKA_BARS = 'F F Gm C Bb F C F';

const CHORDS = {
  D: ['d3', 'a3', 'd4', 'f#4'],
  A: ['a2', 'g3', 'c#4', 'e4'],
  G: ['g2', 'g3', 'b3', 'd4'],
  F: ['f2', 'a3', 'c4', 'f4'],
  Gm: ['g2', 'g3', 'bb3', 'd4'],
  C: ['c3', 'g3', 'bb3', 'e4'],
  Bb: ['bb2', 'f3', 'bb3', 'd4'],
};

const TABLE = 2048;
function wave(parts) {
  const w = new Float32Array(TABLE + 1);
  for (let i = 0; i <= TABLE; i++) for (const [k, a] of parts) w[i] += a * Math.sin((2 * Math.PI * k * i) / TABLE);
  return w;
}

/**
 * The band organ of the carousel, a loop: the waltz, then the song twice.
 * @param {number} sr @param {import('../dsp.js').Rng} r
 */
export function carouselOrgan(sr, r) {
  const lead = wave([[1, 1], [2, 0.55], [3, 0.36], [4, 0.24], [5, 0.12], [6, 0.12], [8, 0.07]]);
  const flute = wave([[1, 1], [2, 0.16], [3, 0.08]]);
  const bass = wave([[1, 1], [2, 0.5], [3, 0.3], [4, 0.12]]);
  const W = 60 / 172;
  const Y = 60 / 96;
  const waltz = tune(WALTZ);
  const song = tune(YOLOCHKA);
  const waltzLen = 97 * W;
  const songLen = (16 * Y) + 0.5 * Y;
  const n = len(sr, waltzLen + 2 * songLen);
  const out = new Float32Array(n);
  const pipe = (table, t, d, f, g, chiff) => {
    if (f > sr * 0.4) return;
    const m = len(sr, d + 0.05);
    const o = Math.round(t * sr);
    const det = 1 + 0.0035 * (r.next() - 0.5);
    let p = r.next();
    const dp = (f * det) / sr;
    for (let i = 0; i < m; i++) {
      const s = i / sr;
      const e = Math.min(1, s / 0.022) * Math.min(1, Math.max(0, (d + 0.05 - s) / 0.05));
      p += dp * (1 + 0.0012 * Math.sin(37 * s));
      p -= Math.floor(p);
      const q = p * TABLE;
      const k = q | 0;
      out[(o + i) % n] += g * e * (1 + 0.1 * Math.sin(37 * s)) * (table[k] + (table[k + 1] - table[k]) * (q - k));
    }
    if (chiff) mixInto(out, noiseGrain(sr, r, { f: Math.min(sr * 0.4, f * 3), q: 2, a: 0.002, d: 0.012, dur: 0.05 }), o, chiff, true);
  };
  const bell = new Map();
  const glock = (t, f, g) => {
    const h = f * 2;
    if (h > sr * 0.42) return;
    const key = Math.round(h);
    if (!bell.has(key)) bell.set(key, partials(sr, [[h, 1, 0.9, 0], [Math.min(h * 2.76, sr * 0.46), 0.25, 0.25, 0]], 0.9, r));
    mixInto(out, bell.get(key), Math.round(t * sr), g, true);
  };
  const play = (t0, beat, notes, legato) => {
    for (const [b, l, f] of notes) {
      const t = t0 + b * beat;
      const d = Math.max(0.09, l * beat * legato);
      pipe(lead, t, d, f, 0.2, 0.05);
      pipe(flute, t, d, f * 2, 0.07, 0);
      glock(t, f, 0.12);
    }
  };
  // a waltz: bass on one, the chord on two and three; the bars begin after the pick-up
  play(0, W, waltz, 0.92);
  WALTZ_BARS.split(/\s+/).forEach((c, k) => {
    const [lo, ...hi] = CHORDS[c];
    const t = (1 + 3 * k) * W;
    pipe(bass, t, 0.8 * W, pitch(lo) * (k % 2 && c !== 'A' ? 0.75 : 1), 0.26, 0.04);
    for (const b of [1, 2]) for (const h of hi) pipe(flute, t + b * W, 0.42 * W, pitch(h), 0.095, 0.02);
    // the triangle and the drum of the figures on the front
    mixInto(out, noiseGrain(sr, r, { f: 5200, q: 3, a: 0.001, d: 0.05, dur: 0.2 }), Math.round(t * sr), 0.05, true);
  });
  for (let v = 0; v < 2; v++) {
    const t0 = waltzLen + v * songLen;
    play(t0, Y, song, 0.86);
    YOLOCHKA_BARS.split(/\s+/).forEach((c, k) => {
      const [lo, ...hi] = CHORDS[c];
      const t = t0 + (0.5 + 2 * k) * Y;
      for (const b of [0, 1]) {
        pipe(bass, t + b * Y, 0.4 * Y, pitch(lo) * (b ? 0.75 : 1), 0.26, 0.04);
        for (const h of hi) pipe(flute, t + (b + 0.5) * Y, 0.3 * Y, pitch(h), 0.095, 0.02);
      }
    });
  }
  const box = new Biquad('peaking', 900, 0.8, sr, 4);
  box.process(out);
  return normalizeRms(out, 0.13, 0.9);
}

/* ------------------------------------------------------------------------------------------ the fair */

/** One stroke of a skate: the blade bites, slides and lets go. */
function stroke(sr, r, d) {
  const n = len(sr, d);
  const out = new Float32Array(n);
  const ns = noiseFn('white', r);
  const bp = new Biquad('bandpass', 2600, 0.9, sr);
  const hi = new Biquad('highpass', 1300, 0.7, sr);
  const f = 1900 + 1500 * r.next();
  let g = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 31) === 0) {
      bp.set(f * (1 + 0.5 * (t / d)), 0.9);
      g = 0.6 + 0.4 * r.next();
    }
    out[i] = hi.run(bp.run(ns())) * g * Math.sin(Math.PI * Math.min(1, t / d) ** 0.6) ** 1.5;
  }
  return out;
}

/** Eight or so people skating, a loop of ten seconds. */
export function skateRink(sr, r) {
  const n = len(sr, 10);
  const out = new Float32Array(n);
  for (let who = 0; who < 7; who++) {
    const beat = 0.62 + 0.4 * r.next();
    const g = 0.35 + 0.65 * r.next();
    for (let t = r.next() * beat; t < 10; t += beat * (0.9 + 0.2 * r.next())) {
      if (r.next() < 0.18) t += 1.2 * r.next(); // gliding
      mixInto(out, stroke(sr, r, beat * (0.55 + 0.3 * r.next())), Math.round(t * sr), g * (0.7 + 0.5 * r.next()), true);
      if (r.next() < 0.05) mixInto(out, stroke(sr, r, 0.5), Math.round((t + 0.1) * sr), g * 1.8, true); // a stop
    }
  }
  return normalizeRms(out, 0.1);
}

/** The pans and the kettles behind the counters: sizzling fat, a bubbling pot, a ladle on the rim now and then. */
export function fairPans(sr, r) {
  const d = 9;
  const n = len(sr, d + 0.6);
  const out = new Float32Array(n);
  const ns = noiseFn('white', r);
  const hp = new Biquad('highpass', 2400, 0.6, sr);
  let e = 0.5;
  for (let i = 0; i < n; i++) {
    if ((i & 255) === 0) e += (0.35 + 0.3 * r.next() - e) * 0.08;
    out[i] = hp.run(ns()) * e * 0.16;
  }
  for (let k = 0; k < 900; k++) {
    const g = r.next() ** 3;
    mixInto(out, noiseGrain(sr, r, { f: 3000 + 5000 * r.next(), q: 1.5, a: 0.0003, d: 0.0015 + 0.003 * r.next(), dur: 0.02 }), Math.round(r.next() * d * sr), 0.5 * g);
  }
  for (let t = 0.2; t < d - 0.3; t += 0.09 + 0.2 * r.next()) {
    const f = 240 + 260 * r.next();
    mixInto(out, toneGrain(sr, { f, f1: f * 1.5, a: 0.006, d: 0.02, dur: 0.07 }), Math.round(t * sr), 0.1 + 0.12 * r.next());
  }
  for (const t of [2.1, 2.35, 6.4]) mixInto(out, partials(sr, [[1900 + 300 * r.next(), 1, 0.12, 0], [4300, 0.5, 0.08, 0]], 0.3, r), Math.round(t * sr), 0.16);
  return normalizeRms(seamless(out, sr, 0.6), 0.09);
}

/** A sparkler: a dry, bright fizz, a loop of three seconds. */
export function sparkler(sr, r) {
  const n = len(sr, 3.3);
  const out = new Float32Array(n);
  const ns = noiseFn('white', r);
  const hp = new Biquad('highpass', 4200, 0.7, sr);
  for (let i = 0; i < n; i++) out[i] = hp.run(ns()) * 0.12;
  for (let k = 0; k < 700; k++) mixInto(out, noiseGrain(sr, r, { f: 5000 + 6000 * r.next(), q: 1.2, a: 0.0002, d: 0.001 + 0.002 * r.next(), dur: 0.012 }), Math.round(r.next() * 3.2 * sr), 0.2 + 0.8 * r.next() ** 2);
  return normalizeRms(seamless(out, sr, 0.3), 0.09);
}

/** A string of sleigh bells shaken a few times. */
export function sleighBells(sr, r) {
  const out = new Float32Array(len(sr, 2.6));
  const shakes = 4 + Math.floor(r.next() * 3);
  for (let s = 0; s < shakes; s++) {
    const t = 0.02 + s * 0.27 + 0.02 * r.next();
    for (let k = 0; k < 14; k++) {
      const f = 2300 + 2600 * r.next();
      mixInto(out, partials(sr, [[f, 1, 0.22, 0], [Math.min(f * 1.51, sr * 0.45), 0.5, 0.14, 0], [Math.min(f * 2.27, sr * 0.45), 0.3, 0.08, 0]], 0.35, r), Math.round((t + 0.07 * r.next()) * sr), (0.2 + 0.3 * r.next()) * (s % 2 ? 0.7 : 1));
    }
  }
  fadeEnds(out, sr, 0.001, 0.3);
  return normalize(out, 0.5);
}

/* --------------------------------------------------------------------------------------- the firework */

/**
 * A shell bursting at a distance (life.md §11.3): a thump round 60 Hz, a short crack, the echoes of the embankment
 * fronts over 0.8-2 s, a rumble that rolls down the river. `street`: what is left of it between houses.
 */
export function saluteBurst(sr, r, o = {}) {
  const n = len(sr, 4.2);
  const out = new Float32Array(n);
  const f = 52 + 22 * r.next();
  const thump = toneGrain(sr, { f: f * 1.5, f1: f * 0.8, a: 0.003, d: 0.16, dur: 0.9 });
  const m = len(sr, 0.5);
  const crack = new Float32Array(m);
  const ws = noiseFn('white', r);
  const lp = new Biquad('lowpass', 3000, 0.7, sr);
  for (let i = 0; i < m; i++) {
    const t = i / sr;
    if ((i & 15) === 0) lp.set(180 + 3200 * Math.exp(-t / 0.05), 0.7);
    crack[i] = lp.run(ws()) * ar(t, 0.0015, 0.07);
  }
  mixInto(out, thump, 2, 1.1);
  mixInto(out, crack, 2, 1.0);
  const echoes = 4 + Math.floor(r.next() * 3);
  for (let k = 0; k < echoes; k++) {
    const t = 0.35 + (1.7 * k) / echoes + 0.2 * r.next();
    const g = 0.34 * 0.74 ** k * (0.6 + 0.4 * r.next());
    const e = crack.slice();
    new Biquad('lowpass', 1300 / (1 + 0.8 * k), 0.7, sr).process(e);
    mixInto(out, e, Math.round(t * sr), g * 1.7);
    mixInto(out, thump, Math.round(t * sr), g * 0.7);
  }
  const bs = noiseFn('brown', r);
  const rl = new Biquad('lowpass', 210, 0.7, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] += rl.run(bs()) * ar(t - 0.1, 0.35, 0.9) * 1.1;
  }
  if (o.street) new Biquad('lowpass', 420, 0.7, sr).process(out);
  new Biquad('highpass', 32, 0.7, sr).process(out);
  fadeEnds(out, sr, 0.0005, 0.8);
  return normalize(out, 0.5);
}

/** The crackle of falling stars: hundreds of tiny reports that thin out. */
export function saluteCrackle(sr, r) {
  const d = 2.6;
  const out = new Float32Array(len(sr, d + 0.4));
  for (let k = 0; k < 420; k++) {
    const t = d * r.next() ** 1.35;
    mixInto(out, noiseGrain(sr, r, { f: 1400 + 3600 * r.next(), q: 0.9, a: 0.0004, d: 0.003 + 0.006 * r.next(), dur: 0.04 }), Math.round(t * sr), (0.15 + 0.85 * r.next() ** 2) * (1 - 0.7 * (t / d)));
  }
  fadeEnds(out, sr, 0.004, 0.4);
  return normalize(out, 0.5);
}

/** A mortar throwing a shell: a hollow cough at the ground. */
export function saluteLift(sr, r) {
  const out = new Float32Array(len(sr, 0.9));
  const f = 85 + 30 * r.next();
  mixInto(out, toneGrain(sr, { f: f * 1.4, f1: f * 0.7, a: 0.004, d: 0.09, dur: 0.5 }), 2, 1);
  mixInto(out, noiseGrain(sr, r, { f: 520, q: 0.7, a: 0.002, d: 0.05, dur: 0.4 }), 2, 0.7);
  for (let i = 0; i < out.length; i++) out[i] *= 1 - 0.3 * hann(i / sr, 0.9);
  fadeEnds(out, sr, 0.0005, 0.3);
  return normalize(out, 0.5);
}
