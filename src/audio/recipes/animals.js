/**
 * Voices of the city's animals (life.md §7, §11.3): pigeons, gulls, crows, jackdaws, sparrows, tits, ducks,
 * swifts, a rat, a cat, a dog. Each recipe is `(sr, rng, opts) => Float32Array` (mono, peak 0.5); variants
 * differ by the seed, which moves pitch, tempo and the number of notes.
 */
import { len, mixInto, normalize, fadeEnds, Biquad, noiseFn, Sine, Saw, hann, ar, curve } from '../dsp.js';
import { noiseGrain, toneGrain, voiced } from './common.js';

const TAU = Math.PI * 2;

function finish(out, sr, fadeOut = 0.03) {
  fadeEnds(out, sr, 0.001, fadeOut);
  return normalize(out, 0.5);
}

/** Pigeon coo: "oo-ROO-oo", 1.2 s, sine gliding 330 -> 300 Hz with a 12 Hz tremolo. */
export function pigeonCoo(sr, r) {
  const k = 0.92 + 0.16 * r.next();
  const dur = 1.35;
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const s1 = new Sine(sr);
  const s2 = new Sine(sr);
  const s3 = new Sine(sr);
  const ns = noiseFn('pink', r);
  const breath = new Biquad('bandpass', 600, 1.5, sr);
  // syllables: [start, end, f0, fPeak, fEnd, level]
  const syl = [
    [0.02, 0.27, 300, 310, 302, 0.55],
    [0.36, 0.88, 318, 345, 298, 1.0],
    [0.96, 1.3, 304, 300, 288, 0.6],
  ];
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let f = 300;
    let g = 0;
    for (const [a, b, f0, fp, fe, lv] of syl) {
      if (t >= a && t < b) {
        const u = (t - a) / (b - a);
        f = u < 0.4 ? f0 + (fp - f0) * (u / 0.4) : fp + (fe - fp) * ((u - 0.4) / 0.6);
        g = lv * Math.pow(hann(t - a, b - a), 0.6);
      }
    }
    f *= k;
    const trem = 1 - 0.45 * (0.5 + 0.5 * Math.sin(TAU * 12 * t));
    const v = s1.next(f) + 0.25 * s2.next(2 * f) + 0.07 * s3.next(3 * f);
    out[i] = (v + 0.06 * breath.run(ns())) * g * trem;
  }
  return finish(out, sr);
}

/** A flock flushing: 8-12 wing claps at about 10 Hz per bird, several birds, then the whoosh of the flock. */
export function pigeonFlush(sr, r) {
  const dur = 2.4;
  const out = new Float32Array(len(sr, dur));
  const birds = 4 + Math.floor(r.next() * 5);
  for (let b = 0; b < birds; b++) {
    const start = 0.01 + 0.3 * r.next();
    const rate = 9 + 2.5 * r.next();
    const claps = 8 + Math.floor(r.next() * 5);
    for (let c = 0; c < claps; c++) {
      const t = start + c / rate + 0.006 * (r.next() - 0.5);
      const g = (1 - c / (claps + 2)) * (0.6 + 0.4 * r.next());
      mixInto(out, noiseGrain(sr, r, { f: 2500 * (0.8 + 0.4 * r.next()), q: 2, a: 0.001, d: 0.005 }), t * sr, g);
      // the low "thup" of the wing stroke
      mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 450, q: 1, a: 0.002, d: 0.008 }), t * sr, 0.4 * g);
    }
  }
  // whoosh: noise -> lp sweeping 800 -> 300 Hz over 1.5 s
  const n = len(sr, 1.6);
  const w = new Float32Array(n);
  const ns = noiseFn('pink', r);
  const f = new Biquad('lowpass', 800, 0.9, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 31) === 0) f.set(800 * Math.pow(300 / 800, t / 1.6), 0.9);
    w[i] = f.run(ns()) * hann(t, 1.6);
  }
  mixInto(out, w, 0.35 * sr, 0.9);
  return finish(out, sr, 0.1);
}

/** Herring gull long call: 2-3 low notes, then 8-14 "kyow" notes at about 2.5 a second, slowing; 5-7 s. */
export function gullCall(sr, r) {
  const low = 2 + Math.floor(r.next() * 2);
  const notes = 8 + Math.floor(r.next() * 7);
  const k = 0.93 + 0.14 * r.next();
  const events = [];
  let t = 0.02;
  for (let i = 0; i < low; i++) {
    events.push({ t, d: 0.3, f0: 520 * k, f1: 470 * k, g: 0.5 });
    t += 0.42;
  }
  t += 0.08;
  for (let i = 0; i < notes; i++) {
    const u = i / (notes - 1);
    events.push({ t, d: 0.25 + 0.06 * u, f0: 1100 * k * (1 - 0.06 * u), f1: 750 * k, g: (i === 0 ? 0.8 : 1) * (1 - 0.45 * u) });
    t += 0.38 + 0.2 * u * u; // slowing at the end
  }
  const dur = t + 0.3;
  const out = new Float32Array(len(sr, dur));
  for (const e of events) {
    const note = voiced(
      sr,
      e.d,
      (tt) => e.f0 * Math.pow(e.f1 / e.f0, tt / e.d),
      (tt) => e.g * Math.pow(hann(tt, e.d), 0.5) * (tt < 0.01 ? tt / 0.01 : 1),
      [
        [1800, 3, 1],
        [2800, 3, 0.7],
        [1050, 2.5, 0.5],
      ],
      { noise: 0.08, r },
    );
    mixInto(out, note, e.t * sr, 1);
  }
  return finish(out, sr);
}

/** Black-headed gull: a harsh 0.4 s "krreeah", saw 900 -> 700 Hz multiplied by noise. */
export function gullCry(sr, r) {
  const dur = 0.45 + 0.1 * r.next();
  const n = len(sr, dur + 0.05);
  const out = new Float32Array(n);
  const saw = new Saw(sr);
  const ns = noiseFn('white', r);
  const rough = new Biquad('lowpass', 250, 0.7, sr);
  const f1 = new Biquad('bandpass', 2200, 1.5, sr);
  const f2 = new Biquad('bandpass', 3600, 3, sr);
  const k = 0.9 + 0.2 * r.next();
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = curve([[0, 820 * k], [0.08, 920 * k], [dur, 690 * k]], t);
    const src = saw.next(f) * (0.55 + 3 * rough.run(ns()));
    out[i] = (f1.run(src) + 0.6 * f2.run(src)) * ar(t, 0.02, dur * 0.45) * (t < dur ? 1 : 0.2);
  }
  return finish(out, sr);
}

/** Hooded crow: 3-5 calls 0.45 s apart, saw 600 -> 520 Hz through bp(1800, 2), rasped at 80 Hz. */
export function crowCaw(sr, r) {
  const calls = 3 + Math.floor(r.next() * 3);
  const k = 0.92 + 0.16 * r.next();
  const out = new Float32Array(len(sr, calls * 0.45 + 0.4));
  for (let c = 0; c < calls; c++) {
    const d = 0.32 + 0.06 * r.next();
    const g = 1 - 0.12 * c;
    const note = voiced(
      sr,
      d,
      (t) => 600 * k * Math.pow(520 / 600, t / d),
      (t) => g * ar(t, 0.025, d * 0.5) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(TAU * 80 * t))),
      [
        [1800, 2, 1],
        [1050, 2, 0.6],
        [3000, 3, 0.25],
      ],
      { noise: 0.35, r },
    );
    mixInto(out, note, (0.02 + c * 0.45 + 0.03 * r.next()) * sr, 1);
  }
  return finish(out, sr);
}

/** Jackdaw: "tchak", an 80 ms saw chirp 1500 -> 1100 Hz, in twos and threes. */
export function jackdaw(sr, r) {
  const calls = 2 + Math.floor(r.next() * 2);
  const out = new Float32Array(len(sr, calls * 0.3 + 0.2));
  for (let c = 0; c < calls; c++) {
    const k = 0.95 + 0.1 * r.next();
    const note = voiced(
      sr,
      0.085,
      (t) => 1500 * k * Math.pow(1100 / 1500, t / 0.085),
      (t) => ar(t, 0.006, 0.03),
      [
        [2500, 2, 1],
        [1500, 2, 0.6],
      ],
      { noise: 0.2, r },
    );
    mixInto(out, note, (0.02 + c * (0.22 + 0.1 * r.next())) * sr, 1);
  }
  return finish(out, sr);
}

/** A bush of sparrows: chirps sine 4000 -> 3000 Hz in 60 ms, 2-6 a second, from two or three birds. */
export function sparrows(sr, r) {
  const dur = 2.6;
  const out = new Float32Array(len(sr, dur));
  const birds = 2 + Math.floor(r.next() * 2);
  for (let b = 0; b < birds; b++) {
    const k = 0.9 + 0.2 * r.next();
    const rate = 2 + 4 * r.next();
    for (let t = 0.02 + r.next() * 0.3; t < dur - 0.1; t += (0.5 + r.next()) / rate) {
      const f = 4000 * k * (0.95 + 0.1 * r.next());
      const d = 0.05 + 0.03 * r.next();
      // a quick rise then the fall: two glides
      mixInto(out, toneGrain(sr, { f: f * 0.88, f1: f, a: 0.004, d: 0.01, dur: 0.012, h: [0.15] }), t * sr, 0.5);
      mixInto(out, toneGrain(sr, { f, f1: f * 0.75, a: 0.003, d: d * 0.4, dur: d, h: [0.2] }), (t + 0.01) * sr, 0.8 * (0.6 + 0.4 * r.next()));
    }
  }
  return finish(out, sr);
}

/** Great tit "tea-cher tea-cher" (or a blue tit's thin "tsee-tsee-chirrr" in odd variants). */
export function tits(sr, r) {
  const out = new Float32Array(len(sr, 1.9));
  const k = 0.94 + 0.12 * r.next();
  if (r.next() < 0.6) {
    const reps = 3 + Math.floor(r.next() * 2);
    for (let i = 0; i < reps; i++) {
      const t = 0.02 + i * 0.36;
      mixInto(out, toneGrain(sr, { f: 6300 * k, f1: 5900 * k, a: 0.005, d: 0.03, dur: 0.09 }), t * sr, 0.8);
      mixInto(out, toneGrain(sr, { f: 4400 * k, f1: 4200 * k, a: 0.005, d: 0.04, dur: 0.11, h: [0.1] }), (t + 0.12) * sr, 1);
    }
  } else {
    for (let i = 0; i < 2; i++) mixInto(out, toneGrain(sr, { f: 7800 * k, f1: 7400 * k, a: 0.01, d: 0.05, dur: 0.15 }), (0.02 + i * 0.22) * sr, 0.7);
    for (let i = 0; i < 9; i++) mixInto(out, toneGrain(sr, { f: 5200 * k, f1: 4300 * k, a: 0.003, d: 0.012, dur: 0.04 }), (0.5 + i * 0.055) * sr, 0.8);
  }
  return finish(out, sr);
}

/** Mallard: 5-8 quacks at 4 a second, falling in level; saw ~400 Hz through bp(1000, 2) + bp(2500, 2). */
export function mallard(sr, r) {
  const quacks = 5 + Math.floor(r.next() * 4);
  const out = new Float32Array(len(sr, quacks * 0.25 + 0.35));
  const k = 0.92 + 0.16 * r.next();
  for (let q = 0; q < quacks; q++) {
    const d = 0.15 + 0.04 * r.next();
    const g = 1 - (0.7 * q) / quacks;
    const note = voiced(
      sr,
      d,
      (t) => curve([[0, 380 * k], [0.03, 430 * k], [d, 330 * k]], t),
      (t) => g * ar(t, 0.012, d * 0.45),
      [
        [1000, 2, 1],
        [2500, 2, 0.6],
        [1700, 3, 0.3],
      ],
      { noise: 0.15, r },
    );
    mixInto(out, note, (0.02 + q * (0.22 + 0.06 * r.next())) * sr, 1);
  }
  return finish(out, sr);
}

/** A party of swifts screaming past: sine 5-7 kHz with a 40 Hz trill, 0.8 s, Doppler drop. */
export function swifts(sr, r) {
  const out = new Float32Array(len(sr, 1.6));
  const birds = 2 + Math.floor(r.next() * 3);
  for (let b = 0; b < birds; b++) {
    const t0 = 0.02 + 0.6 * r.next();
    const f0 = 5200 + 1600 * r.next();
    const n = len(sr, 0.8);
    const s = new Float32Array(n);
    const osc = new Sine(sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const dop = 1.06 - 0.12 * (t / 0.8); // passing: pitch falls
      const f = f0 * dop + 500 * Math.sin(TAU * 40 * t);
      s[i] = osc.next(f) * hann(t, 0.8) * (0.6 + 0.4 * Math.sin(TAU * 40 * t + 1));
    }
    mixInto(out, s, t0 * sr, 0.6 + 0.4 * r.next());
  }
  return finish(out, sr);
}

/** A rat: two to four squeaks of 40-90 ms, 4-7 kHz with quick chirps. */
export function ratSqueak(sr, r) {
  const out = new Float32Array(len(sr, 0.7));
  const n = 2 + Math.floor(r.next() * 3);
  for (let i = 0; i < n; i++) {
    const f = 4200 + 2500 * r.next();
    const d = 0.04 + 0.05 * r.next();
    const up = r.next() < 0.5;
    mixInto(out, toneGrain(sr, { f: up ? f * 0.85 : f, f1: up ? f : f * 0.8, a: 0.004, d: d * 0.4, dur: d, h: [0.25, 0.08] }), (0.02 + i * 0.13 + 0.04 * r.next()) * sr, 0.7 + 0.3 * r.next());
  }
  return finish(out, sr);
}

/** A cat: "mi-aow", 0.8 s; voice glides 500 -> 800 -> 450 Hz, the mouth opens i -> a -> u. */
export function catMeow(sr, r) {
  const d = 0.7 + 0.25 * r.next();
  const k = 0.9 + 0.2 * r.next();
  const out = voiced(
    sr,
    d + 0.05,
    (t) => curve([[0, 520 * k], [d * 0.35, 780 * k], [d, 430 * k]], t) * (1 + 0.01 * Math.sin(TAU * 6 * t)),
    (t) => (t < d ? Math.pow(hann(t, d), 0.4) : 0),
    [
      [600, 4, 1],
      [1900, 6, 0.8],
      [3200, 6, 0.3],
    ],
    {
      noise: 0.05,
      r,
      formantAt: (t) => {
        const u = Math.min(1, t / d);
        return [curve([[0, 450], [0.4, 950], [1, 650]], u), curve([[0, 2300], [0.4, 1500], [1, 950]], u), 3000];
      },
    },
  );
  return finish(out, sr);
}

/** A dog in a yard: 2-3 barks, 0.15 s bursts of saw 500 Hz through bp(900, 1). */
export function dogBark(sr, r) {
  const barks = 2 + Math.floor(r.next() * 2);
  const out = new Float32Array(len(sr, barks * 0.38 + 0.3));
  const k = 0.85 + 0.3 * r.next();
  for (let b = 0; b < barks; b++) {
    const d = 0.14 + 0.04 * r.next();
    const note = voiced(
      sr,
      d,
      (t) => curve([[0, 560 * k], [0.03, 600 * k], [d, 420 * k]], t),
      (t) => ar(t, 0.008, d * 0.35),
      [
        [900, 1, 1],
        [2000, 2, 0.5],
      ],
      { noise: 0.6, r },
    );
    mixInto(out, note, (0.02 + b * (0.3 + 0.12 * r.next())) * sr, 1);
  }
  return finish(out, sr);
}

/** A duck or a gull landing on the water: a slap and a few drops. */
export function birdSplash(sr, r) {
  const out = new Float32Array(len(sr, 0.7));
  mixInto(out, noiseGrain(sr, r, { f: 1800, f1: 800, q: 0.8, a: 0.01, d: 0.06, dur: 0.4 }), 0.005 * sr, 1);
  for (let k = 0; k < 6; k++) {
    const f = 1000 + 1500 * r.next();
    mixInto(out, toneGrain(sr, { f, f1: f * 1.5, a: 0.001, d: 0.01, dur: 0.04 }), (0.05 + 0.4 * r.next()) * sr, 0.25);
  }
  return finish(out, sr);
}
