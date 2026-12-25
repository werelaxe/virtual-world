/**
 * Live sounds: WebAudio graphs whose parameters follow the simulation (an engine's pitch follows the speed, the
 * wind's whistle the wind speed, the rush of flight the flying speed). Each factory has the signature
 *
 * ```js
 * (ac, out, o, kit) => instance
 * // ac: BaseAudioContext (an OfflineAudioContext in the measurements), out: AudioNode to connect to,
 * // o: options of the call ({ when, rate, wet, speed, seed, ... }), kit: see SoundKit in engine.js
 * // instance: { stop(t), setRate?(r, t), set?(key, value, t), tick?(until), duration? }
 * ```
 * and builds its nodes once; the engine owns `out` and disconnects it when the voice ends.
 */
const TAU = Math.PI * 2;

/**
 * Output trims: live loops come out at about -13 dBFS RMS at gain 1 (the RMS of the buffer beds, so that a
 * sound's `level` means the same for both kinds) where their crest factor allows it without clipping; the
 * quieter noise beds carry a `cal` correction in library.js instead. One-shots peak about -6 dBFS. Measured with
 * `audio.measure` (tests/audio.test.js and .shots/audio).
 */
const TRIM = { car: 0.45, bus: 0.6, trolley: 0.33, boat: 0.55, squeal: 0.6, city: 0.6, horn: 0.45 };
/** Gain of the wet-road hiss of the tyres. */
const WET = 0.3;

/** Bookkeeping of one live instance: its sources (to stop) and its parameter setters. */
export class Live {
  /** @param {BaseAudioContext} ac @param {number} when start time */
  constructor(ac, when) {
    this.ac = ac;
    this.when = when;
    this.sources = [];
    this._rate = [];
    this._params = new Map();
    this.duration = undefined;
  }
  /** Register a source node and start it at `when` (with a buffer offset). */
  src(node, offset = 0) {
    this.sources.push(node);
    try {
      node.start(this.when, offset);
    } catch {
      node.start(this.when);
    }
    return node;
  }
  /** `fn(rate, t)` runs on `setRate`. */
  onRate(fn) {
    this._rate.push(fn);
    return this;
  }
  /** `fn(value, t)` runs on `set(key, value)`. */
  on(key, fn) {
    this._params.set(key, fn);
    return this;
  }
  setRate(r, t) {
    for (const fn of this._rate) fn(r, t);
  }
  set(key, value, t) {
    const fn = this._params.get(key);
    if (fn) fn(value, t);
  }
  stop(t) {
    for (const s of this.sources) {
      try {
        s.stop(t);
      } catch {
        /* already stopped */
      }
    }
  }
}

/* ------------------------------------------------------------------------------------------ helpers */

export function gain(ac, v, ...to) {
  const g = ac.createGain();
  g.gain.value = v;
  for (const n of to) g.connect(n);
  return g;
}

export function filt(ac, type, f, q = 0.707, to = null) {
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  if (to) b.connect(to);
  return b;
}

function osc(ac, type, f, to = null) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.value = f;
  if (to) o.connect(to);
  return o;
}

/** A looping noise source of a colour (random start offset so that two instances never phase). */
export function noise(L, kit, colour, to, opts = {}) {
  const s = L.ac.createBufferSource();
  s.buffer = kit.noise(colour, !!opts.stereo);
  s.loop = true;
  if (opts.rate) s.playbackRate.value = opts.rate;
  s.connect(to);
  L.src(s, kit.random() * (s.buffer.duration - 0.1));
  return s;
}

/**
 * Slow random modulation of an AudioParam: `param += depth * drift`, where the drift changes about `hz` times a
 * second (a smoothed-noise control buffer played slowly).
 */
export function wobble(L, kit, param, hz, depth) {
  const s = L.ac.createBufferSource();
  s.buffer = kit.control();
  s.loop = true;
  s.playbackRate.value = hz; // the control buffer drifts at 1 change per second at rate 1
  const g = gain(L.ac, depth, param);
  s.connect(g);
  L.src(s, kit.random() * (s.buffer.duration - 0.1));
  return g;
}

export function setp(param, v, t, tau = 0.08) {
  try {
    param.setTargetAtTime(v, t, tau);
  } catch {
    param.value = v;
  }
}

/* ---------------------------------------------------------------------------------------- vehicles */

/**
 * Car: engine `saw` at 50 x rate Hz (about 30 + 1.2 v[km/h] at the rate traffic passes) -> lp(400), with the
 * tyre roar `noise(pink) -> bp(900, 0.7)` growing with speed. `setRate(0.6 + v / 12)` as the traffic system does.
 */
export function carEngine(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  out = gain(ac, TRIM.car, out);
  const r0 = o.rate ?? 1;
  const lp = filt(ac, 'lowpass', 300 + 150 * r0, 1.5, out);
  const eg = gain(ac, 0.5, lp);
  const a = osc(ac, 'sawtooth', 50 * r0, eg);
  const b = osc(ac, 'sawtooth', 100.6 * r0);
  const bg = gain(ac, 0.35, eg);
  b.connect(bg);
  const sub = osc(ac, 'sine', 25 * r0);
  const sg = gain(ac, 0.6, out);
  sub.connect(sg);
  L.src(a);
  L.src(b);
  L.src(sub);
  const tg = gain(ac, Math.min(1, Math.max(0, (r0 - 0.6) / 1.4)) * 0.9, out);
  const tf = filt(ac, 'bandpass', 900, 0.7, tg);
  noise(L, kit, 'pink', tf);
  wobble(L, kit, a.detune, 0.7, 15);
  L.onRate((r, t) => {
    setp(a.frequency, 50 * r, t);
    setp(b.frequency, 100.6 * r, t);
    setp(sub.frequency, 25 * r, t);
    setp(lp.frequency, 300 + 150 * r, t);
    setp(tg.gain, Math.min(1, Math.max(0, (r - 0.6) / 1.4)) * 0.9, t, 0.2);
  });
  return L;
}

/**
 * Tyres: dry `noise(pink) -> bp(900, 0.7)`; on a wet road (`wet: true` or `set('wet', 1)`) a long hiss
 * `noise(white) -> hp(2000)` at +4 dB. `setRate` moves the band with speed.
 */
export function carTyres(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const wet0 = o.wet ? 1 : o.wetness ?? 0;
  const dg = gain(ac, 1.6, out);
  const df = filt(ac, 'bandpass', 900 * (o.rate ?? 1), 0.7, dg);
  noise(L, kit, 'pink', df);
  const wg = gain(ac, WET * wet0, out);
  const wf = filt(ac, 'highpass', 2000, 0.7, wg);
  const wl = filt(ac, 'lowpass', 9000, 0.7, wf);
  noise(L, kit, 'white', wl);
  wobble(L, kit, wg.gain, 1.5, 0.15 * wet0);
  L.onRate((r, t) => setp(df.frequency, 700 + 200 * r, t));
  L.on('wet', (v, t) => setp(wg.gain, WET * v, t, 0.3));
  return L;
}

/**
 * Trolleybus drive: two detuned saws -> bp(f, 4) whose pitch glides 400 -> 1 200 Hz with speed
 * (`setRate(1..3)`), the motor hum under it and the tyres as a car.
 */
export function trolleyWhine(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  out = gain(ac, TRIM.trolley, out);
  const r0 = o.rate ?? 1;
  const bp = filt(ac, 'bandpass', 400 * r0, 4, gain(ac, 1.2, out));
  const a = osc(ac, 'sawtooth', 400 * r0, bp);
  const b = osc(ac, 'sawtooth', 402.4 * r0, bp);
  const hum = osc(ac, 'sine', 100, gain(ac, 0.25, out));
  L.src(a);
  L.src(b);
  L.src(hum);
  const tf = filt(ac, 'bandpass', 900, 0.7, gain(ac, 0.35, out));
  noise(L, kit, 'pink', tf);
  L.onRate((r, t) => {
    setp(a.frequency, 400 * r, t, 0.3);
    setp(b.frequency, 402.4 * r, t, 0.3);
    setp(bp.frequency, 400 * r, t, 0.3);
  });
  return L;
}

/** Bus engine: as a car, an octave lower and louder, with the knock of the cylinders gating a band of noise. */
export function busDiesel(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  out = gain(ac, TRIM.bus, out);
  const r0 = o.rate ?? 1;
  const lp = filt(ac, 'lowpass', 260, 1.2, out);
  const a = osc(ac, 'sawtooth', 26 * r0, gain(ac, 0.6, lp));
  const b = osc(ac, 'sawtooth', 52.3 * r0, gain(ac, 0.4, lp));
  L.src(a);
  L.src(b);
  // knock: noise bp(1500) amplitude-modulated by a square at the firing rate
  const kg = gain(ac, 0.12, out);
  const kf = filt(ac, 'bandpass', 1500, 1, kg);
  noise(L, kit, 'white', kf);
  const fire = osc(ac, 'square', 13 * r0, gain(ac, 0.1, kg.gain));
  L.src(fire);
  const rg = gain(ac, 0.5, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 120, 0.7, rg));
  L.onRate((r, t) => {
    setp(a.frequency, 26 * r, t, 0.2);
    setp(b.frequency, 52.3 * r, t, 0.2);
    setp(fire.frequency, 13 * r, t, 0.2);
  });
  return L;
}

/**
 * Tram: rumble `noise(brown) -> lp(120)` growing with speed, roar `noise(pink) -> bp(900, 1)`, and the rail
 * joints (a buffer of double thumps at 10 m/s replayed at speed / 10). `set('speed', m/s)` or `setRate(v / 10)`.
 * `joints: false` for rebuilt track without joints.
 */
export function tramRumble(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const v0 = o.speed ?? (o.rate ?? 1) * 10;
  const rg = gain(ac, 0, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 120, 0.8, rg));
  const pg = gain(ac, 0, out);
  noise(L, kit, 'pink', filt(ac, 'bandpass', 900, 1, pg));
  const motor = osc(ac, 'triangle', 300, gain(ac, 0.04, out));
  L.src(motor);
  const jg = gain(ac, 0, out);
  const joints = ac.createBufferSource();
  joints.buffer = kit.buffer('tram.joints', 0);
  joints.loop = true;
  joints.connect(jg);
  if (joints.buffer) L.src(joints, kit.random() * 4);
  const useJoints = o.joints !== false;
  const apply = (v, t) => {
    v = Math.max(0, v);
    setp(rg.gain, Math.min(1.2, 0.15 + v / 10), t, 0.3);
    setp(pg.gain, Math.min(0.7, v / 20), t, 0.3);
    setp(jg.gain, useJoints && v > 0.5 ? Math.min(1, 0.4 + v / 15) : 0, t, 0.3);
    setp(joints.playbackRate, Math.max(0.05, v / 10), t, 0.3);
    setp(motor.frequency, 300 + 70 * v, t, 0.3);
  };
  apply(v0, o.when);
  L.on('speed', apply);
  L.onRate((r, t) => apply(r * 10, t));
  return L;
}

/** Flange squeal on a tight curve: `sine` 2.2-3.5 kHz wobbling +-3 % at 6 Hz. */
export function tramSqueal(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  out = gain(ac, TRIM.squeal, out);
  const f = 2200 + 1300 * kit.random();
  const g = gain(ac, 0.5, out);
  const a = osc(ac, 'sine', f, g);
  const b = osc(ac, 'sine', f * 2.03, gain(ac, 0.12, out));
  const lfo = osc(ac, 'sine', 6);
  const depth = gain(ac, f * 0.03, a.frequency);
  lfo.connect(depth);
  lfo.connect(gain(ac, f * 0.06, b.frequency));
  wobble(L, kit, g.gain, 2, 0.35);
  L.src(a);
  L.src(b);
  L.src(lfo);
  return L;
}

/** Canal boat: `saw` at 30-40 Hz -> lp(200) and the exhaust burble (noise gated at the firing rate). */
export function boatEngine(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  out = gain(ac, TRIM.boat, out);
  const r0 = o.rate ?? 1;
  const f0 = 32 + 8 * kit.random();
  const lp = filt(ac, 'lowpass', 200, 1, out);
  const a = osc(ac, 'sawtooth', f0 * r0, gain(ac, 0.8, lp));
  L.src(a);
  const bg = gain(ac, 0.2, out);
  noise(L, kit, 'pink', filt(ac, 'bandpass', 380, 1.2, bg));
  const fire = osc(ac, 'square', f0 * 0.5 * r0, gain(ac, 0.18, bg.gain));
  L.src(fire);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 90, 0.7, gain(ac, 0.6, out)));
  L.onRate((r, t) => {
    setp(a.frequency, f0 * r, t, 0.3);
    setp(fire.frequency, f0 * 0.5 * r, t, 0.3);
  });
  return L;
}

/* -------------------------------------------------------------------------------------- air, beds */

/**
 * Wind: `noise(pink) -> bp(400, 0.6)` with a slow random gain and gusts; above 8 m/s a faint whistle
 * `noise -> bp(2200, 20)` with its centre wandering. `set('speed', m/s)`.
 */
export function wind(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, 0.8, out);
  const bp = filt(ac, 'bandpass', 400, 0.6, g);
  noise(L, kit, 'pink', bp, { stereo: true });
  wobble(L, kit, g.gain, 0.25, 0.45);
  wobble(L, kit, bp.frequency, 0.15, 120);
  const low = gain(ac, 0.5, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 150, 0.7, low), { stereo: true });
  wobble(L, kit, low.gain, 0.2, 0.3);
  const wg = gain(ac, 0, out);
  const wf = filt(ac, 'bandpass', 2200, 20, wg);
  noise(L, kit, 'white', wf);
  wobble(L, kit, wf.frequency, 0.3, 350);
  const apply = (v, t) => {
    setp(wg.gain, Math.max(0, Math.min(1, (v - 8) / 6)) * 2.5, t, 0.5);
    setp(bp.frequency, 300 + 25 * v, t, 0.5);
  };
  apply(o.speed ?? 6, o.when);
  L.on('speed', apply);
  return L;
}

/**
 * The rush of air in flight, rising with speed: a broad band moving up with speed, a hiss growing with its
 * square, the buffeting of the low end. `set('speed', m/s)` or `setRate(v / 30)`.
 */
export function flightRush(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const bg = gain(ac, 0, out);
  const bp = filt(ac, 'bandpass', 500, 0.5, bg);
  noise(L, kit, 'pink', bp, { stereo: true });
  const hg = gain(ac, 0, out);
  noise(L, kit, 'white', filt(ac, 'highpass', 3500, 0.7, hg), { stereo: true });
  const lg = gain(ac, 0, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 110, 0.8, lg), { stereo: true });
  wobble(L, kit, lg.gain, 6, 0.25);
  wobble(L, kit, bg.gain, 0.4, 0.1);
  const apply = (v, t) => {
    const s = Math.max(0, Math.min(1, v / 80));
    setp(bg.gain, 0.2 + 0.8 * s, t, 0.25);
    setp(bp.frequency, 300 + 1800 * s, t, 0.25);
    setp(hg.gain, 0.6 * s * s, t, 0.25);
    setp(lg.gain, 0.3 + 0.6 * s, t, 0.25);
  };
  apply(o.speed ?? (o.rate ?? 1) * 30, o.when);
  L.on('speed', apply);
  L.onRate((r, t) => apply(r * 30, t));
  return L;
}

/**
 * The far traffic of the city: `noise(brown) -> lp(250)` plus `noise(pink) -> bp(800, 0.5)` at -10 dB, a random
 * drift of +-2 dB at 0.1 Hz. At night (`set('night', 1)`) it becomes a hum `lp(150)` that never quite stops.
 */
export function cityHum(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, TRIM.city, out);
  const lp = filt(ac, 'lowpass', 250, 0.7, gain(ac, 1.6, g));
  noise(L, kit, 'brown', lp, { stereo: true });
  const pg = gain(ac, 0.32, g);
  noise(L, kit, 'pink', filt(ac, 'bandpass', 800, 0.5, pg), { stereo: true });
  wobble(L, kit, g.gain, 0.1, 0.23 * TRIM.city);
  const apply = (n, t) => {
    setp(lp.frequency, 250 - 100 * n, t, 1);
    setp(pg.gain, 0.32 * (1 - 0.8 * n), t, 1);
  };
  apply(o.night ?? 0, o.when);
  L.on('night', apply);
  return L;
}

/** The open air above the roofs: a soft, wide wind with slow swells. */
export function openAir(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, 0.9, out);
  noise(L, kit, 'pink', filt(ac, 'lowpass', 520, 0.6, g), { stereo: true });
  const bg = gain(ac, 0.4, out);
  noise(L, kit, 'pink', filt(ac, 'bandpass', 260, 0.5, bg), { stereo: true });
  wobble(L, kit, g.gain, 0.08, 0.5);
  wobble(L, kit, bg.gain, 0.12, 0.25);
  return L;
}

/** The night hum: what is left of the city at 03:00, `lp(150)`, around 40 dB. */
export function nightHum(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, 1.5, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 150, 0.7, g), { stereo: true });
  wobble(L, kit, g.gain, 0.05, 0.3);
  return L;
}

/* --------------------------------------------------------------------------------------- one-shots */

/** A car horn of a given length (`duration`, default 0.35 s): square 420 + 500 Hz. */
export function carHorn(ac, out, o) {
  const L = new Live(ac, o.when);
  const d = Math.max(0.12, Math.min(2, o.duration ?? 0.35));
  const g = gain(ac, 0, out);
  const bp = filt(ac, 'bandpass', 1500, 0.6, g);
  const a = osc(ac, 'square', 420, bp);
  const b = osc(ac, 'square', 500, bp);
  L.src(a);
  L.src(b);
  const t0 = o.when;
  const top = 0.5 * TRIM.horn;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(top, t0 + 0.01);
  g.gain.setValueAtTime(top, t0 + d - 0.02);
  g.gain.linearRampToValueAtTime(0, t0 + d);
  a.stop(t0 + d + 0.02);
  b.stop(t0 + d + 0.02);
  L.duration = d + 0.03;
  return L;
}

export { TAU };
