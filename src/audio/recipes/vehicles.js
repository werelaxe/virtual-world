/**
 * Buffer recipes for the street's machines and horses (life.md §11.3): a car passing with Doppler, the tram
 * bell and rail joints, trolley shoes, bus brakes and doors, hooves in walk and trot with harness bells, iron
 * carriage tyres on setts, a horse's snort, a boat horn, a siren. Continuous engines whose pitch follows speed
 * are live graphs (live.js); this file holds what can be rendered once and replayed.
 *
 * `(sr, rng, opts) => Float32Array`, mono, peak 0.5. Loops (marked in library.js) are seamless: their grains
 * wrap around the end.
 */
import { len, mixInto, normalize, normalizeRms, fadeEnds, Biquad, noiseFn, Saw, Square, Sine, ar, hann, trap, seamless } from '../dsp.js';
import { noiseGrain, toneGrain, partials } from './common.js';

const TAU = Math.PI * 2;

function finish(out, sr, fadeOut = 0.03) {
  fadeEnds(out, sr, 0.001, fadeOut);
  return normalize(out, 0.5);
}

/**
 * A car passing at 7.5 m: tyres `noise(pink) -> bp(900, 0.7)`, engine `saw` at 30 + 1.2 v[km/h] Hz -> lp(400)
 * at -8 dB, a swell over 2-4 s with the Doppler drop at the moment of passing. 6 s, closest at 3 s.
 */
export function carPassby(sr, r) {
  const dur = 6;
  const tc = 3;
  const v = 9 + 10 * r.next(); // m/s
  const D = 5 + 4 * r.next();
  const kmh = v * 3.6;
  const fe = 30 + 1.2 * kmh;
  const n = len(sr, dur);
  const out = new Float32Array(n);
  const ns = noiseFn('pink', r);
  const ws = noiseFn('white', r);
  const tyre = new Biquad('bandpass', 900, 0.7, sr);
  const hiss = new Biquad('highpass', 2500, 0.7, sr);
  const eng = new Biquad('lowpass', 400, 0.9, sr);
  const saw = new Saw(sr);
  const sub = new Sine(sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = v * (t - tc);
    const dist = Math.hypot(x, D);
    const vr = (v * x) / dist; // > 0 moving away
    const dop = 340 / (340 + vr);
    if ((i & 31) === 0) tyre.set(900 * dop, 0.7);
    const amp = D / dist;
    const e = eng.run(saw.next(fe * dop)) + 0.5 * sub.next(fe * 0.5 * dop);
    out[i] = (tyre.run(ns()) * 1.0 + e * 0.4 + hiss.run(ws()) * 0.25 * amp) * amp * trap(t, dur, 0.3, 0.6);
  }
  return finish(out, sr, 0.2);
}

/** Tram bell: two strikes 0.25 s apart, 1 400 + 2 100 Hz with a 5 ms click. */
export function tramBell(sr, r) {
  const k = 0.97 + 0.06 * r.next();
  const out = new Float32Array(len(sr, 2.0));
  for (let s = 0; s < 2; s++) {
    const t = 0.01 + s * 0.25;
    const p = partials(
      sr,
      [
        [1400 * k, 1, 1.4, 0.8],
        [2100 * k, 0.7, 1.1],
        [3320 * k, 0.25, 0.6],
        [4870 * k, 0.12, 0.35],
      ],
      1.7,
      r,
    );
    mixInto(out, p, t * sr, s === 0 ? 1 : 0.85);
    mixInto(out, noiseGrain(sr, r, { f: 3000, q: 0.8, a: 0.0005, d: 0.0015, dur: 0.006 }), t * sr, 0.6);
  }
  return finish(out, sr, 0.15);
}

/**
 * Rail joints under a tram at 10 m/s: for each bogie a double thump (sine 70 Hz, 60 ms, with a click), the two
 * axles 1.9 m apart; joints every 12.5 m. A 5 s loop; play it with rate = speed / 10.
 */
export function tramJoints(sr, r) {
  const L = 5;
  const out = new Float32Array(len(sr, L));
  const period = 1.25;
  const axle = 0.19;
  const bogies = [0, 0.62];
  for (let p = 0; p < L / period; p++) {
    for (const b of bogies) {
      for (let a = 0; a < 2; a++) {
        const t = p * period + b + a * axle + 0.004 * (r.next() - 0.5);
        const g = 0.7 + 0.3 * r.next();
        mixInto(out, toneGrain(sr, { f: 72, f1: 58, a: 0.002, d: 0.018, dur: 0.08 }), t * sr, g, true);
        mixInto(out, noiseGrain(sr, r, { f: 2500, q: 2, a: 0.0005, d: 0.002 }), t * sr, 0.35 * g, true);
        mixInto(out, partials(sr, [[460, 0.4, 0.12], [1210, 0.3, 0.08]], 0.12, r), t * sr, 0.25 * g, true);
      }
    }
  }
  return normalize(out, 0.5);
}

/** Trolley shoes passing a span wire: two 15 ms ticks bp(4000, 8), 80 ms apart. */
export function trolleyTick(sr, r) {
  const out = new Float32Array(len(sr, 0.35));
  for (let k = 0; k < 2; k++) {
    const t = 0.005 + k * 0.08;
    mixInto(out, noiseGrain(sr, r, { f: 4000, q: 8, a: 0.0005, d: 0.0035, dur: 0.02 }), t * sr, 1 - 0.2 * k);
    mixInto(out, partials(sr, [[2830, 0.3, 0.15], [5100, 0.15, 0.08]], 0.15, r), t * sr, 0.3);
  }
  return finish(out, sr);
}

/** Bus brakes: a 0.4 s hiss `noise(white) -> hp(3000)`. */
export function busBrake(sr, r) {
  const d = 0.4 + 0.15 * r.next();
  const n = len(sr, d + 0.1);
  const out = new Float32Array(n);
  const ns = noiseFn('white', r);
  const f = new Biquad('highpass', 3000, 0.7, sr);
  const b = new Biquad('bandpass', 5200, 1.2, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = ns();
    out[i] = (f.run(x) + 0.5 * b.run(x)) * trap(t, d + 0.08, 0.01, 0.12);
  }
  return finish(out, sr);
}

/** Bus doors: three beeps 880, 698, 587 Hz of 0.15 s, the "pshh" of the doors, a rubber thud. */
export function busDoors(sr, r) {
  const out = new Float32Array(len(sr, 1.5));
  [880, 698, 587].forEach((f, k) => {
    const n = len(sr, 0.15);
    const s = new Float32Array(n);
    const o = new Sine(sr);
    for (let i = 0; i < n; i++) s[i] = o.next(f) * trap(i / sr, 0.15, 0.005, 0.01);
    mixInto(out, s, (0.02 + k * 0.2) * sr, 0.35);
  });
  mixInto(out, noiseGrain(sr, r, { f: 2200, q: 0.6, a: 0.01, d: 0.09, dur: 0.35 }), 0.66 * sr, 1);
  mixInto(out, toneGrain(sr, { f: 110, f1: 70, a: 0.003, d: 0.04, dur: 0.2 }), 1.05 * sr, 0.6);
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', type: 'lowpass', f: 300, q: 0.7, a: 0.003, d: 0.03 }), 1.05 * sr, 0.5);
  return finish(out, sr);
}

/** One hoof strike: a 12 ms click bp(2000, 4) and a 25 ms knock bp(600, 3). `bright`: on setts, +6 dB clack. */
function hoof(sr, r, out, t, g, bright, wrap) {
  mixInto(out, noiseGrain(sr, r, { f: 2000 * (0.85 + 0.3 * r.next()), q: 4, a: 0.0005, d: 0.003, dur: 0.014 }), t * sr, g * (bright ? 1 : 0.5), wrap);
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 600 * (0.85 + 0.3 * r.next()), q: 3, a: 0.001, d: 0.007, dur: 0.03 }), t * sr, g * 0.8, wrap);
  mixInto(out, toneGrain(sr, { f: 160, f1: 110, a: 0.001, d: 0.01, dur: 0.05 }), t * sr, g * 0.25, wrap);
}

/** Harness bells: random 30 ms sines at 3-5 kHz. */
function jingle(sr, r, out, t, g, wrap) {
  const count = 1 + Math.floor(r.next() * 3);
  for (let k = 0; k < count; k++) {
    const f = 3000 + 2000 * r.next();
    mixInto(out, partials(sr, [[f, 1, 0.09], [f * 2.71, 0.3, 0.05]], 0.1, r), (t + 0.02 * r.next()) * sr, g * (0.5 + 0.5 * r.next()), wrap);
  }
}

/** A horse walking: four evenly spaced strikes per 1.0 s stride, harness bells; a 4 s loop. */
export function horseWalk(sr, r) {
  const L = 4;
  const out = new Float32Array(len(sr, L));
  for (let s = 0; s < 4; s++) {
    for (let f = 0; f < 4; f++) {
      const t = s + f * 0.25 + 0.012 * (r.next() - 0.5);
      const g = (f % 2 === 0 ? 1 : 0.8) * (0.8 + 0.2 * r.next());
      hoof(sr, r, out, t, g, true, true);
      jingle(sr, r, out, t, 0.12, true);
    }
  }
  return normalize(out, 0.5);
}

/** A horse trotting: two blurred pairs per 0.75 s stride, harness bells on each pair; a 3 s loop. */
export function horseTrot(sr, r) {
  const L = 3;
  const out = new Float32Array(len(sr, L));
  for (let s = 0; s < 4; s++) {
    for (let p = 0; p < 2; p++) {
      const t = s * 0.75 + p * 0.375 + 0.008 * (r.next() - 0.5);
      const gap = 0.015 + 0.02 * r.next();
      hoof(sr, r, out, t, 1, true, true);
      hoof(sr, r, out, t + gap, 0.75, true, true);
      jingle(sr, r, out, t, 0.2, true);
    }
  }
  return normalize(out, 0.5);
}

/** The harness bells shaken by one step (carriages: played with each strike of a fore hoof). */
export function harnessBells(sr, r) {
  const out = new Float32Array(len(sr, 0.25));
  jingle(sr, r, out, 0.002, 1, false);
  return finish(out, sr);
}

/** One strike of a hoof (for a horse that shifts its weight while standing). */
export function horseHoof(sr, r) {
  const out = new Float32Array(len(sr, 0.12));
  hoof(sr, r, out, 0.003, 1, true, false);
  return finish(out, sr);
}

/** A snort: 0.5 s `noise -> lp(700)` fluttering at 25 Hz. */
export function horseSnort(sr, r) {
  const d = 0.5 + 0.2 * r.next();
  const n = len(sr, d + 0.05);
  const out = new Float32Array(n);
  const ns = noiseFn('white', r);
  const f = new Biquad('lowpass', 700, 1, sr);
  const h = new Biquad('bandpass', 2500, 0.8, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = ns();
    const flutter = 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * 25 * t));
    out[i] = (f.run(x) + 0.25 * h.run(x)) * flutter * ar(t, 0.04, d * 0.35);
  }
  return finish(out, sr);
}

/** Iron carriage tyres on setts: `noise -> bp(500, 1)` rumbling at the sett rate, small knocks; a 4 s loop. */
export function carriageWheels(sr, r) {
  const L = 4.5;
  const n = len(sr, L);
  const out = new Float32Array(n);
  const ns = noiseFn('pink', r);
  const f = new Biquad('bandpass', 500, 1, sr);
  const g = new Biquad('bandpass', 1300, 2, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = ns();
    const rumble = 0.6 + 0.4 * Math.abs(Math.sin(TAU * 12 * t + 2 * Math.sin(TAU * 0.7 * t)));
    out[i] = (f.run(x) * rumble + 0.2 * g.run(x)) * 0.8;
  }
  const loop = seamless(out, sr, 0.5);
  const T = loop.length / sr;
  for (let t = 0; t < T; t += 0.05 + 0.15 * r.next()) {
    mixInto(loop, noiseGrain(sr, r, { f: 900 + 900 * r.next(), q: 3, a: 0.0005, d: 0.004, dur: 0.02 }), t * sr, 0.15 + 0.25 * r.next(), true);
  }
  return normalizeRms(loop, 0.15);
}

/** A boat horn: `square` 350 + 440 Hz for 2-3 s. */
export function boatHorn(sr, r) {
  const d = 2 + r.next();
  const n = len(sr, d + 0.3);
  const out = new Float32Array(n);
  const a = new Square(sr);
  const b = new Square(sr, 0.3);
  const f = new Biquad('lowpass', 1800, 0.8, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const bend = 1 - 0.03 * Math.exp(-t / 0.08);
    out[i] = f.run(a.next(350 * bend) + 0.8 * b.next(440 * bend)) * trap(t, d, 0.05, 0.25);
  }
  return finish(out, sr);
}

/** A siren passing in the distance: `square -> bp(1200, 1)`, wail 650 <-> 1 500 Hz with a 4 s period; 8 s. */
export function siren(sr, r) {
  const d = 8;
  const n = len(sr, d);
  const out = new Float32Array(n);
  const sq = new Square(sr);
  const f = new Biquad('bandpass', 1200, 1, sr);
  const ph = r.next();
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const u = (t / 4 + ph) % 1;
    const w = u < 0.5 ? u * 2 : 2 - u * 2; // triangle
    const fr = 650 + 850 * (0.5 - 0.5 * Math.cos(Math.PI * w));
    out[i] = Math.tanh(1.5 * f.run(sq.next(fr))) * trap(t, d, 1.5, 2.5);
  }
  return finish(out, sr);
}

/** A boat's wake reaching the wall: 6-10 slaps swelling and dying over 12 s. */
export function boatWash(sr, r) {
  const d = 12;
  const out = new Float32Array(len(sr, d));
  const waves = 6 + Math.floor(r.next() * 5);
  const period = 1.1 + 0.4 * r.next();
  for (let k = 0; k < waves; k++) {
    const t = 0.3 + k * period + 0.15 * (r.next() - 0.5);
    if (t > d - 1) break;
    const g = Math.sin((Math.PI * (k + 0.5)) / waves) * (0.7 + 0.3 * r.next());
    mixInto(out, waterSlapGrain(sr, r), t * sr, g);
  }
  return finish(out, sr, 0.5);
}

/** One slap of water on granite: noise -> lp(1200), attack 30 ms, decay 250 ms, then a faint 0.5 s trickle. */
export function waterSlapGrain(sr, r) {
  const n = len(sr, 0.9);
  const out = new Float32Array(n);
  const ns = noiseFn('pink', r);
  const ws = noiseFn('white', r);
  const lp = new Biquad('lowpass', 1000 + 500 * r.next(), 0.8, sr);
  const body = new Biquad('bandpass', 180 + 80 * r.next(), 1.5, sr);
  const hp = new Biquad('highpass', 2000, 0.7, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const x = ns();
    const e = ar(t, 0.03, 0.08);
    out[i] = (lp.run(x) + 0.8 * body.run(x)) * e + hp.run(ws()) * 0.12 * hann(t - 0.15, 0.6);
  }
  // the gloop: air pockets closing under the wave ring as small bubbles whose pitch rises as they shrink
  const bubbles = 2 + Math.floor(r.next() * 4);
  for (let k = 0; k < bubbles; k++) {
    const f = 280 + 650 * r.next();
    const g = toneGrain(sr, { f, f1: f * (1.2 + 0.3 * r.next()), a: 0.001, d: 0.02 + 0.03 * r.next(), dur: 0.15 });
    mixInto(out, g, (0.02 + 0.3 * r.next()) * sr, 0.25 + 0.3 * r.next());
  }
  return out;
}

/** The click-and-hoot of a car horn: square 420 + 500 Hz. */
export function carHorn(sr, r) {
  const d = 0.25 + 0.25 * r.next();
  const n = len(sr, d + 0.05);
  const out = new Float32Array(n);
  const a = new Square(sr);
  const b = new Square(sr, 0.4);
  const f = new Biquad('bandpass', 1500, 0.6, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] = Math.tanh(2 * f.run(a.next(420) + b.next(500))) * trap(t, d, 0.008, 0.02);
  }
  return finish(out, sr);
}

/** An entry-phone and a heavy door in a yard: a two-tone beep 1 000 / 1 300 Hz for 1 s, the magnetic clunk,
 *  the door closing 4 s later (life.md §11.3, row "entry-phone and door"). */
export function entryDoor(sr, r) {
  const out = new Float32Array(len(sr, 5.6));
  const bn = len(sr, 1);
  const beep = new Float32Array(bn);
  const o = new Sine(sr);
  for (let i = 0; i < bn; i++) {
    const t = i / sr;
    const f = Math.floor(t / 0.125) % 2 ? 1300 : 1000;
    beep[i] = o.next(f) * trap(t, 1, 0.005, 0.01) * 0.6;
  }
  mixInto(out, beep, 0.02 * sr, 0.35);
  // the lock releases: a click and a low clunk
  mixInto(out, noiseGrain(sr, r, { f: 2500, q: 3, a: 0.0005, d: 0.003 }), 1.1 * sr, 0.5);
  mixInto(out, toneGrain(sr, { f: 140, f1: 90, a: 0.002, d: 0.03, dur: 0.15 }), 1.1 * sr, 0.6);
  // the door swings shut: a heavy thump and a rattle of the frame
  const t = 4.6 + 0.4 * r.next();
  mixInto(out, toneGrain(sr, { f: 85, f1: 55, a: 0.003, d: 0.08, dur: 0.5 }), t * sr, 1);
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', type: 'lowpass', f: 500, q: 0.7, a: 0.002, d: 0.05 }), t * sr, 0.8);
  for (let k = 0; k < 4; k++) mixInto(out, noiseGrain(sr, r, { f: 1800 + 800 * r.next(), q: 4, a: 0.0005, d: 0.004 }), (t + 0.03 + k * 0.035) * sr, 0.3 / (k + 1));
  return finish(out, sr, 0.1);
}
