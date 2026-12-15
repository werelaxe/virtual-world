/**
 * Water, weather and the stereo beds that are cheaper as a rendered loop than as a live graph (life.md §11.3):
 * water lapping at granite, rain on the pavement and on tin, distant thunder, a dripping pipe, the garden
 * chorus of small birds, the murmur of a crowd, leaves in the wind, the room tone of a yard.
 *
 * Mono recipes return a `Float32Array`; stereo beds return `[left, right]`. Beds are seamless loops normalised by
 * RMS (0.25), one-shots by peak (0.5).
 */
import { len, mixInto, normalize, normalizeRms, fadeEnds, Biquad, noiseFn, drift, Saw, ar, hann, seamless, stereo } from '../dsp.js';
import { noiseGrain, toneGrain, partials } from './common.js';
import { waterSlapGrain } from './vehicles.js';
import { sparrows, tits } from './animals.js';

const TAU = Math.PI * 2;
const BED_RMS = 0.25;

/** A continuous stereo layer: `fn(t, channel) -> sample` evaluated over `seconds` plus a cross-faded tail. */
function bed(sr, seconds, fn) {
  const total = len(sr, seconds + 0.6);
  const ch = stereo(total, (a, c) => {
    const g = fn(c);
    for (let i = 0; i < total; i++) a[i] = g(i / sr);
  });
  return [seamless(ch[0], sr, 0.6), seamless(ch[1], sr, 0.6)];
}

/**
 * Highpass a seamless loop in place without a click at the joint: the filter is primed with the loop's end, so
 * the start continues it. Takes the sub-audio rumble out of brown noise (it only eats headroom).
 */
function hpLoop(chans, sr, f = 45) {
  for (const a of chans) {
    const hp = new Biquad('highpass', f, 0.7, sr);
    const n = a.length;
    for (let i = Math.max(0, n - Math.round(sr * 1.5)); i < n; i++) hp.run(a[i]);
    for (let i = 0; i < n; i++) a[i] = hp.run(a[i]);
  }
  return chans;
}

/** Highpass a one-shot in place (the rumble of thunder below hearing). */
function hpShot(a, sr, f) {
  const hp = new Biquad('highpass', f, 0.7, sr);
  for (let i = 0; i < a.length; i++) a[i] = hp.run(a[i]);
  return a;
}

/** Water lapping at an embankment wall: slaps 0.3-1 a second, the slow heave of the river under them. */
export function waterLap(sr, r) {
  const L = 12;
  const chans = bed(sr, L, (c) => {
    const ns = noiseFn('brown', r);
    const f = new Biquad('lowpass', 260, 0.7, sr);
    const heave = drift(r, 0.35, sr);
    return () => f.run(ns()) * (0.5 + 0.35 * heave());
  });
  const n = chans[0].length;
  for (let c = 0; c < 2; c++) {
    for (let t = r.next(); t < n / sr; t += 0.6 + 1.4 * r.next()) {
      mixInto(chans[c], waterSlapGrain(sr, r), t * sr, 0.25 + 0.35 * r.next(), true);
    }
  }
  return normalizeRms(hpLoop(chans, sr, 70), BED_RMS * 0.8);
}

/** One slap of a wave against the wall (one-shot). */
export function waterSlap(sr, r) {
  const out = waterSlapGrain(sr, r);
  fadeEnds(out, sr, 0.001, 0.1);
  return normalize(out, 0.5);
}

/** Rain on the pavement: `noise(white) -> hp(1500)`, a fizz of fine drops and low plops from the puddles. */
export function rain(sr, r) {
  const L = 7;
  const chans = bed(sr, L, () => {
    const ns = noiseFn('white', r);
    const hp = new Biquad('highpass', 1500, 0.6, sr);
    const lp = new Biquad('lowpass', 9000, 0.6, sr);
    const d = drift(r, 0.4, sr);
    return () => lp.run(hp.run(ns())) * (0.8 + 0.15 * d());
  });
  const n = chans[0].length;
  for (let c = 0; c < 2; c++) {
    const a = chans[c];
    // plops: sines dropping quickly, 10-20 ms
    for (let t = 0; t < n / sr; t += 0.03 + 0.12 * r.next()) {
      const f = 500 + 700 * r.next();
      mixInto(a, toneGrain(sr, { f, f1: f * 0.6, a: 0.001, d: 0.006, dur: 0.03 }), t * sr, 0.15 + 0.2 * r.next(), true);
    }
    // a drip on tin now and then
    for (let t = 0; t < n / sr; t += 0.15 + 0.5 * r.next()) {
      mixInto(a, noiseGrain(sr, r, { f: 3500, q: 4, a: 0.0005, d: 0.0015, dur: 0.008 }), t * sr, 0.2 + 0.3 * r.next(), true);
    }
  }
  return normalizeRms(hpLoop(chans, sr), BED_RMS);
}

/** Rain on the tin of window sills and roofs (and on a bridge deck overhead): dense 5 ms grains bp(3500, 4). */
export function rainRoof(sr, r) {
  const L = 6;
  const chans = bed(sr, L, () => {
    const ns = noiseFn('pink', r);
    const lp = new Biquad('lowpass', 700, 0.7, sr);
    const d = drift(r, 0.5, sr);
    return () => lp.run(ns()) * (0.35 + 0.1 * d());
  });
  const n = chans[0].length;
  for (let c = 0; c < 2; c++) {
    const a = chans[c];
    for (let t = 0; t < n / sr; t += 0.002 + 0.01 * r.next()) {
      mixInto(a, noiseGrain(sr, r, { f: 3500 * (0.8 + 0.4 * r.next()), q: 4, a: 0.0004, d: 0.0012, dur: 0.006 }), t * sr, 0.15 + 0.3 * r.next(), true);
    }
    // the hollow drumming of the sheet
    for (let t = 0; t < n / sr; t += 0.01 + 0.04 * r.next()) {
      mixInto(a, partials(sr, [[1100 * (0.9 + 0.2 * r.next()), 0.6, 0.05], [2350, 0.3, 0.03]], 0.06, r), t * sr, 0.12 * r.next(), true);
    }
  }
  return normalizeRms(hpLoop(chans, sr), BED_RMS);
}

/** Distant thunder: `noise(brown) -> lp(200)` rolling in 3-6 swells over 3-8 s; one variant in four cracks first. */
export function thunder(sr, r) {
  const d = 5 + 3 * r.next();
  const n = len(sr, d + 0.5);
  const out = new Float32Array(n);
  const ns = noiseFn('brown', r);
  const lp = new Biquad('lowpass', 320, 0.8, sr);
  const lp2 = new Biquad('lowpass', 190, 0.7, sr);
  const swells = [];
  const count = 3 + Math.floor(r.next() * 4);
  for (let k = 0; k < count; k++) swells.push([0.1 + (d * 0.6 * k) / count + 0.4 * r.next(), 0.4 + 0.6 * r.next(), 0.4 + 0.8 * r.next()]);
  const crack = r.next() < 0.25;
  const ws = noiseFn('white', r);
  const cf = new Biquad('bandpass', 900, 0.5, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let e = 0;
    for (const [t0, g, tau] of swells) e += g * ar(t - t0, 0.15, tau);
    e *= Math.exp(-t / (d * 0.6));
    let v = lp2.run(lp.run(ns())) * e * 2.5;
    if (crack) v += cf.run(ws()) * ar(t, 0.003, 0.12) * 0.6;
    out[i] = v;
  }
  hpShot(out, sr, 35);
  fadeEnds(out, sr, 0.01, 0.5);
  return normalize(out, 0.5);
}

/** A drip from a drainpipe into a puddle in a yard. */
export function drip(sr, r) {
  const out = new Float32Array(len(sr, 0.25));
  const f = 900 + 900 * r.next();
  mixInto(out, toneGrain(sr, { f, f1: f * 1.6, a: 0.001, d: 0.015, dur: 0.08 }), 0.003 * sr, 1);
  mixInto(out, noiseGrain(sr, r, { f: 3000, q: 2, a: 0.0005, d: 0.002 }), 0.003 * sr, 0.3);
  fadeEnds(out, sr, 0.0005, 0.05);
  return normalize(out, 0.5);
}

/** The garden chorus: sparrows in a bush, tits, a chaffinch in a tree; 16 s stereo loop. */
export function gardenBirds(sr, r) {
  const L = 16;
  const n = len(sr, L);
  const chans = [new Float32Array(n), new Float32Array(n)];
  const place = (grain, t, g) => {
    const pan = r.next();
    mixInto(chans[0], grain, t * sr, g * Math.cos((pan * Math.PI) / 2), true);
    mixInto(chans[1], grain, t * sr, g * Math.sin((pan * Math.PI) / 2), true);
  };
  for (let t = 0.5; t < L; t += 3 + 3 * r.next()) place(sparrows(sr, r), t, 0.5 + 0.3 * r.next());
  for (let t = 2; t < L; t += 5 + 5 * r.next()) place(tits(sr, r), t, 0.35 + 0.2 * r.next());
  // chaffinch: a falling run of notes with a flourish at the end
  for (let t = 4 + 4 * r.next(); t < L - 3; t += 8 + 4 * r.next()) {
    const s = new Float32Array(len(sr, 2.6));
    let f = 6200;
    let tt = 0;
    for (let k = 0; k < 12; k++) {
      mixInto(s, toneGrain(sr, { f, f1: f * 0.85, a: 0.003, d: 0.02, dur: 0.06, h: [0.1] }), tt * sr, 0.7);
      tt += 0.08 + (k > 8 ? 0.05 : 0);
      f *= k < 8 ? 0.97 : 0.92;
    }
    mixInto(s, toneGrain(sr, { f: 3500, f1: 5600, a: 0.01, d: 0.05, dur: 0.2, h: [0.15] }), tt * sr, 0.8);
    place(s, t, 0.3);
  }
  // a faint wash of leaves under them
  const ns = noiseFn('pink', r);
  const bp = new Biquad('bandpass', 3000, 0.4, sr);
  const dr = drift(r, 0.2, sr);
  for (let i = 0; i < n; i++) {
    const v = bp.run(ns()) * (0.04 + 0.03 * dr());
    chans[0][i] += v;
    chans[1][(i + 777) % n] += v;
  }
  return normalizeRms(hpLoop(chans, sr), BED_RMS * 0.6);
}

const VOWELS = [
  [800, 1200],
  [500, 900],
  [500, 1800],
  [320, 2300],
  [370, 800],
  [650, 1600],
];

/** The murmur of a crowd: eight voices babbling with formants retuned every 100-200 ms; 10 s stereo loop. */
export function crowd(sr, r) {
  const L = 10;
  const n = len(sr, L);
  const chans = [new Float32Array(n), new Float32Array(n)];
  for (let v = 0; v < 8; v++) {
    const male = r.next() < 0.5;
    const f0 = male ? 105 + 40 * r.next() : 185 + 60 * r.next();
    const saw = new Saw(sr, r.next());
    const ns = noiseFn('pink', r);
    const F1 = new Biquad('bandpass', 500, 3, sr);
    const F2 = new Biquad('bandpass', 1500, 3, sr);
    const F3 = new Biquad('bandpass', 2500, 4, sr);
    const cons = new Biquad('bandpass', 3500, 1.2, sr);
    const out = new Float32Array(n);
    let next = 0;
    let sylEnd = 0;
    let sylStart = 0;
    let gap = 0;
    let vowel = VOWELS[0];
    let pitch = f0;
    let consonant = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if (t >= next) {
        // a new syllable, or a pause between phrases
        if (r.next() < 0.12) gap = 0.3 + 0.7 * r.next();
        else gap = 0;
        sylStart = t + gap;
        const dur = 0.12 + 0.18 * r.next();
        sylEnd = sylStart + dur;
        next = sylEnd + 0.02 + 0.05 * r.next();
        vowel = VOWELS[Math.floor(r.next() * VOWELS.length)];
        F1.set(vowel[0], 3);
        F2.set(vowel[1], 3);
        pitch = f0 * (0.9 + 0.25 * r.next());
        consonant = r.next() < 0.5 ? 1 : 0;
      }
      let e = 0;
      if (t >= sylStart && t < sylEnd) e = Math.sin((Math.PI * (t - sylStart)) / (sylEnd - sylStart));
      const src = saw.next(pitch * (1 - 0.1 * ((t - sylStart) / 0.3)));
      let s = (F1.run(src) + 0.7 * F2.run(src) + 0.3 * F3.run(src)) * e;
      const nz = ns();
      if (consonant && t >= sylStart && t < sylStart + 0.03) s += cons.run(nz) * 0.8;
      else cons.run(nz);
      out[i] = s;
    }
    const pan = r.next();
    const off = Math.floor(r.next() * n);
    mixInto(chans[0], out, off, Math.cos((pan * Math.PI) / 2), true);
    mixInto(chans[1], out, off, Math.sin((pan * Math.PI) / 2), true);
  }
  // distance: the murmur is heard through the air of a street, its top rolled off
  for (const c of chans) new Biquad('lowpass', 3500, 0.7, sr).process(c);
  return normalizeRms(hpLoop(chans, sr), BED_RMS);
}

/** Leaves of a garden in the wind: pink noise bp(2500) rustling in gusts; 12 s stereo loop. */
export function leaves(sr, r) {
  const L = 12;
  const chans = bed(sr, L, () => {
    const ns = noiseFn('pink', r);
    const bp = new Biquad('bandpass', 2600, 0.5, sr);
    const hp = new Biquad('highpass', 700, 0.7, sr);
    const gust = drift(r, 0.15, sr);
    const flutter = drift(r, 9, sr);
    return () => {
      const g = Math.max(0, 0.55 + 0.45 * gust());
      return hp.run(bp.run(ns())) * g * g * (0.75 + 0.25 * flutter());
    };
  });
  return normalizeRms(hpLoop(chans, sr), BED_RMS);
}

/** Room tone of a closed yard: a low, faint hum of the city through four walls; 10 s stereo loop. */
export function courtyard(sr, r) {
  const L = 10;
  const chans = bed(sr, L, () => {
    const ns = noiseFn('brown', r);
    const lp = new Biquad('lowpass', 180, 0.7, sr);
    const pn = noiseFn('pink', r);
    const bp = new Biquad('bandpass', 450, 0.8, sr);
    const d = drift(r, 0.1, sr);
    return () => lp.run(ns()) * (0.8 + 0.2 * d()) + 0.08 * bp.run(pn());
  });
  return normalizeRms(hpLoop(chans, sr), BED_RMS);
}
