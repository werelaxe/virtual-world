/**
 * The sounds of the scooter one rides, synthesised and handed to the audio engine (`ctx.audio.define`):
 * - `scooter.roll` (loop): small solid tyres. `set('speed', m/s)`, `set('surface', material)`: a soft rush on asphalt,
 *   the tick of the joints on slabs, a rattle at the pitch of the stones on setts;
 * - `scooter.motor` (loop): the whine of the hub motor, `set('speed')`, `set('load', 0..1)`;
 * - `scooter.bump`, `scooter.brake`, `scooter.beep` (the lock opens: rate 1; closes: lower);
 * - `bike.bell`: ding-ding. The cyclists of people/riders.js ring it as well.
 */
import { len, mixInto, normalize, fadeEnds } from '../../audio/dsp.js';
import { noiseGrain, toneGrain, partials } from '../../audio/recipes/common.js';

/** Per surface: [level of the rush, its band Hz, level of the knocks, metres between them, their band Hz]. */
const SURF = {
  asphalt: [0.5, 620, 0.06, 0.9, 170],
  slabs: [0.5, 700, 0.55, 0.6, 210],
  setts: [0.6, 480, 1.3, 0.13, 260],
  gravel: [0.9, 1900, 0.5, 0.06, 700],
  earth: [0.5, 380, 0.15, 0.4, 130],
  grass: [0.45, 900, 0.1, 0.4, 130],
  wood: [0.5, 420, 0.9, 0.18, 190],
  metal: [0.6, 1100, 0.4, 0.5, 420],
};

const to = (param, v, t, tau = 0.08) => param.setTargetAtTime(v, t, tau);

function rollLoop(ac, out, o, kit) {
  const when = o.when || 0;
  const mk = (type, f, q) => {
    const b = ac.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const vol = (v) => {
    const g = ac.createGain();
    g.gain.value = v;
    return g;
  };
  const src = (colour) => {
    const s = ac.createBufferSource();
    s.buffer = kit.noise(colour);
    s.loop = true;
    s.start(when, kit.random() * 1.5);
    return s;
  };
  // the rush of the tyres
  const rush = src('pink');
  const band = mk('bandpass', 620, 0.6);
  const rushG = vol(0);
  rush.connect(band).connect(rushG).connect(out);
  // the knocks: a deeper band opened by a short pulse at every stone
  const body = src('brown');
  const body2 = mk('bandpass', 200, 0.8);
  const gate = vol(0);
  const knockG = vol(0);
  body.connect(body2).connect(gate).connect(knockG).connect(out);
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 8;
  const shape = ac.createWaveShaper();
  const curve = new Float32Array(257);
  for (let k = 0; k <= 256; k++) curve[k] = Math.exp(-(k / 256) * 7);
  shape.curve = curve;
  osc.connect(shape).connect(gate.gain);
  osc.start(when);
  let v = 0;
  let S = SURF.asphalt;
  const apply = (t) => {
    const k = Math.min(1, v / 5.5);
    to(rushG.gain, S[0] * k * k ** 0.4, t);
    to(band.frequency, S[1] * (0.6 + 0.5 * k), t);
    to(knockG.gain, S[2] * 2.2 * Math.min(1, v / 3) * (v > 0.1 ? 1 : 0), t);
    to(body2.frequency, S[4] * (0.8 + 0.4 * k), t);
    to(osc.frequency, Math.max(0.3, Math.min(60, v / S[3])), t);
  };
  return {
    set(key, value, t) {
      if (key === 'speed') v = Math.abs(value);
      else if (key === 'surface') S = SURF[value] || SURF.asphalt;
      apply(t);
    },
    stop(t) {
      rush.stop(t);
      body.stop(t);
      osc.stop(t);
    },
  };
}

function motorLoop(ac, out, o) {
  const when = o.when || 0;
  const gain = ac.createGain();
  gain.gain.value = 0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.connect(gain).connect(out);
  const parts = [[1, 'triangle', 0.6], [2.98, 'sine', 0.3], [6.02, 'sine', 0.12]].map(([k, type, g]) => {
    const q = ac.createOscillator();
    q.type = type;
    q.frequency.value = 60 * k;
    const a = ac.createGain();
    a.gain.value = g;
    q.connect(a).connect(lp);
    q.start(when);
    return [q, k];
  });
  let v = 0;
  let load = 0;
  const apply = (t) => {
    const f = 55 + 62 * v;
    for (const [q, k] of parts) to(q.frequency, f * k, t, 0.05);
    to(lp.frequency, 500 + 260 * v, t);
    to(gain.gain, v < 0.1 ? 0 : (0.05 + 0.3 * load) * Math.min(1, v / 1.5), t, 0.1);
  };
  return {
    set(key, value, t) {
      if (key === 'speed') v = Math.abs(value);
      else if (key === 'load') load = value;
      apply(t);
    },
    stop(t) {
      for (const [q] of parts) q.stop(t);
    },
  };
}

function done(out, sr, tail = 0.03) {
  fadeEnds(out, sr, 0.0005, tail);
  return normalize(out, 0.5);
}

/** Two strokes of a small brass dome. */
export function bell(sr, r) {
  const out = new Float32Array(len(sr, 1.5));
  const k = 0.98 + 0.04 * r.next();
  for (const [t, g] of [[0.005, 1], [0.17, 0.8]]) {
    const f = 2350 * k;
    // (Hz, amplitude, seconds to -60 dB, beats)
    const p = partials(sr, [[f, 1, 1.1, 5], [f * 1.52, 0.35, 0.6], [f * 2.71, 0.5, 0.35], [f * 4.3, 0.18, 0.15]], 1.3, r);
    mixInto(out, p, Math.round(t * sr), g);
    mixInto(out, noiseGrain(sr, r, { f: 6500, q: 1, d: 0.003 }), Math.round(t * sr), 0.25 * g);
  }
  return done(out, sr, 0.2);
}

function bumpSound(sr, r) {
  const out = new Float32Array(len(sr, 0.4));
  mixInto(out, noiseGrain(sr, r, { colour: 'brown', type: 'lowpass', f: 260, d: 0.035 }), 0, 1);
  mixInto(out, toneGrain(sr, { f: 95, f1: 60, d: 0.05 }), 0, 0.7);
  // the folding joint of the stem rattles after it
  for (const t of [0.045, 0.085, 0.14]) mixInto(out, noiseGrain(sr, r, { f: 2300 + 900 * r.next(), q: 3, d: 0.007 }), Math.round(t * sr), 0.35);
  return done(out, sr);
}

function beep(sr, r) {
  const out = new Float32Array(len(sr, 0.42));
  for (const [t, f] of [[0, 1320], [0.13, 1980]]) mixInto(out, toneGrain(sr, { f, d: 0.09, dur: 0.12 }), Math.round(t * sr), 0.8);
  return done(out, sr);
}

function squeal(sr, r) {
  const out = new Float32Array(len(sr, 0.5));
  mixInto(out, noiseGrain(sr, r, { colour: 'white', f: 3100, f1: 2500, q: 5, a: 0.05, d: 0.13, dur: 0.5 }), 0, 1);
  mixInto(out, noiseGrain(sr, r, { colour: 'pink', f: 900, q: 0.8, a: 0.04, d: 0.15, dur: 0.5 }), 0, 0.8);
  return done(out, sr, 0.1);
}

const DEFS = {
  'scooter.roll': { kind: 'live', group: 'steps', create: rollLoop, loop: true, level: 60, ref: 1, desc: 'small solid tyres, set speed and surface' },
  'scooter.motor': { kind: 'live', group: 'steps', create: motorLoop, loop: true, level: 52, ref: 1, desc: 'hub motor, set speed and load' },
  'scooter.bump': { kind: 'buffer', group: 'steps', recipe: bumpSound, sr: 22050, variants: 3, level: 62, ref: 1, desc: 'a kerb under the wheels' },
  'scooter.brake': { kind: 'buffer', group: 'steps', recipe: squeal, sr: 32000, variants: 2, level: 50, ref: 1, desc: 'hard braking' },
  'scooter.beep': { kind: 'buffer', group: 'steps', recipe: beep, sr: 32000, variants: 1, level: 50, ref: 1, desc: 'the lock opens' },
  'bike.bell': { kind: 'buffer', group: 'traffic', recipe: bell, sr: 32000, variants: 3, level: 66, ref: 1, maxDistance: 80, desc: 'bicycle bell, ding-ding' },
};

export function defineSounds(A) {
  for (const k in DEFS) if (!A.has(k)) A.define(k, DEFS[k]);
}
