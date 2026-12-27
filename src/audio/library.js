/**
 * The sound library: every synthesised sound by name, with its group, loudness and how it is made.
 *
 * A definition (`SoundDef`, see engine.js) is one of three kinds:
 * - `buffer`: a recipe `(sr, rng, opts) => Float32Array | [left, right]` rendered once per variant in plain
 *   JavaScript (recipes/*.js) and replayed; `freq` re-pitches it through the playback rate;
 * - `live`: a WebAudio graph built per voice (live.js) whose parameters follow the simulation;
 * - `sequence`: a score of buffer strokes (`[[t, name, freq, gain], ...]`) scheduled ahead as it plays (bells).
 *
 * Levels are dB(A) at `ref` metres (life.md §11.3); 75 dB is gain 1 (life.md §11.1). The names other systems
 * already call (`birds.*`, `traffic.*`, `people.*`, `rain`, `rain-roof`, `wind`, `thunder`) are aliases here.
 */
import { STEPS, land, splash } from './recipes/steps.js';
import * as A from './recipes/animals.js';
import * as V from './recipes/vehicles.js';
import * as N from './recipes/nature.js';
import * as B from './recipes/bells.js';
import * as F from './recipes/festive.js';
import * as L from './live.js';

/** Sound groups, each with its own volume setting. */
export const GROUPS = Object.freeze(['speech', 'ambience', 'traffic', 'nature', 'steps', 'bells']);

/** Ground materials of `ctx.world.ground.materialAt` and Way surfaces -> footstep recipe. */
export const SURFACE_STEP = Object.freeze({
  asphalt: 'asphalt',
  concrete: 'asphalt',
  setts: 'setts',
  sett: 'setts',
  cobblestone: 'setts',
  slabs: 'slabs',
  granite: 'slabs',
  paving_stones: 'slabs',
  gravel: 'gravel',
  sand: 'gravel',
  grass: 'grass',
  earth: 'earth',
  ground: 'earth',
  dirt: 'earth',
  metal: 'metal',
  wood: 'wood',
  water: 'water',
  snow: 'snow',
  slush: 'slush',
  wet: 'wet',
});

/**
 * Footstep sound for a surface, taking weather into account.
 * @param {string} [surface] a ground material or Way surface
 * @param {{wet?: boolean|number, snow?: boolean|number, cold?: boolean}} [o]
 * @returns {string} sound name `step.<x>`
 */
export function stepName(surface, o = {}) {
  let s = SURFACE_STEP[surface] || 'asphalt';
  const snow = typeof o.snow === 'number' ? o.snow > 0.3 : !!o.snow;
  const wet = typeof o.wet === 'number' ? o.wet > 0.3 : !!o.wet;
  if (snow && s !== 'water' && s !== 'metal' && s !== 'wood') s = o.cold === false ? 'slush' : 'snow';
  else if (wet && (s === 'asphalt' || s === 'slabs')) s = 'wet';
  return `step.${s}`;
}

const T = (n) => n; // readability marker for levels

/* ------------------------------------------------------------------------------------- sequences */

/** Pitches of the four quarter bells of the Peter and Paul carillon (life.md §11.5, E-). */
export const QUARTER_BELLS = Object.freeze([620, 520, 465, 390]);
/** Four-note changes rung on them; phrases follow in turn as in a clock chime. */
const PHRASES = [
  [0, 1, 2, 3],
  [2, 0, 1, 3],
  [2, 1, 0, 3],
  [0, 2, 1, 3],
  [2, 0, 1, 3],
];
const NOTE = 0.6;

function phrases(count, start, t0 = 0) {
  const notes = [];
  let t = t0;
  for (let p = 0; p < count; p++) {
    const ph = PHRASES[(start + p) % PHRASES.length];
    for (let k = 0; k < 4; k++) {
      notes.push([t, 'bell.chime', QUARTER_BELLS[ph[k]], k === 3 ? 1 : 0.85]);
      t += NOTE;
    }
    t += NOTE; // a rest between phrases
  }
  return { notes, end: t };
}

/**
 * A clock with bells of its own (`tune` of `sounds.chimes`, src/cities/<id>/sounds.js): one run down them for every quarter.
 * @param {{bells: number[], runs: number[][], note: number, rest: number}} tune
 */
function runs(tune, count) {
  const notes = [];
  let t = 0;
  for (let p = 0; p < count; p++) {
    const run = tune.runs[p % tune.runs.length];
    run.forEach((b, k) => notes.push([t + k * tune.note, 'bell.chime', tune.bells[b], k === run.length - 1 ? 1 : 0.8]));
    t += run.length * tune.note + tune.rest;
  }
  return { notes, end: t };
}

/** The quarter chime: `count` 1, 2 or 3 phrases (4 is the full hour without the count). */
export function scoreQuarter(o) {
  const count = Math.max(1, Math.min(4, Math.round(o.count ?? 1)));
  if (o.tune) return runs(o.tune, count).notes;
  return phrases(count, [0, 1, 3, 1][count - 1]).notes;
}

/** The hour: four phrases, then the hour counted on a deeper bell, one stroke every 2.2 s. */
export function scoreHour(o) {
  const hours = Math.max(1, Math.min(12, Math.round(o.hours ?? 12)));
  const { notes, end } = o.tune ? runs(o.tune, 4) : phrases(4, 1);
  const { hour, stroke } = o.tune || { hour: B.BELL_BASE.hour, stroke: 2.2 };
  for (let h = 0; h < hours; h++) notes.push([end + 1.2 + h * stroke, 'bell.hour', hour, 1]);
  return notes;
}

/** The carillon: `notes` as `[[t, Hz], ...]`, by default the five changes on the quarter bells. */
export function scoreCarillon(o) {
  if (Array.isArray(o.notes) && o.notes.length) return o.notes.map(([t, f, g = 1]) => [t, 'bell.chime', f, g]);
  return phrases(5, 0).notes;
}

/**
 * Благовест: the big bell alone, three slow strokes each left to die for 8-10 s, then one stroke every
 * 2.5-3 s (life.md §11.5). `duration` seconds (default 150), `pitch` of the big bell (Hz).
 */
export function scoreBlagovest(o, r) {
  const dur = o.duration ?? 150;
  const f = o.pitch ?? 128;
  const notes = [];
  let t = 0;
  for (let k = 0; k < 3; k++, t += 8 + 2 * r.next()) notes.push([t, 'bell.big', f, 1]);
  for (; t < dur; t += 2.5 + 0.5 * r.next()) notes.push([t, 'bell.big', f, 0.9 + 0.1 * r.next()]);
  return notes;
}

/**
 * Трезвон: all bells in a dance rhythm, the big bell on every beat (2 s), middle bells alternating on the half
 * beats, the small bells rolling 6-8 notes a second in threes; `bursts` of 40-60 s with pauses of 5-10 s
 * (default 1 burst of `duration` s, default 50).
 */
export function scoreTrezvon(o, r) {
  const bursts = Math.max(1, Math.round(o.bursts ?? 1));
  const k = o.scale ?? 1;
  const big = (o.pitch ?? 128) * 1;
  const mid = [340 * k, 425 * k];
  const small = [1050 * k, 1250 * k, 1420 * k, 1180 * k];
  const notes = [];
  let t0 = 0;
  for (let b = 0; b < bursts; b++) {
    const dur = o.duration ?? 40 + 20 * r.next();
    const beat = 2;
    for (let t = 0; t < dur; t += beat) {
      notes.push([t0 + t, 'bell.big', big, 1]);
      notes.push([t0 + t + beat / 2, 'bell.middle', mid[(t / beat) % 2 | 0], 0.8]);
      if (r.next() < 0.5) notes.push([t0 + t + beat / 4, 'bell.middle', mid[1 - ((t / beat) % 2 | 0)], 0.5]);
      // small bells: triplets, 7 notes a second
      const step = 1 / 7;
      for (let s = 0; s < beat / step - 0.5; s++) {
        const tri = s % 3;
        notes.push([t0 + t + s * step + 0.01 * r.next(), 'bell.small', small[(tri + (s / 3) | 0) % small.length], tri === 0 ? 0.9 : 0.55]);
      }
    }
    t0 += dur + 5 + 5 * r.next();
  }
  notes.sort((a, b) => a[0] - b[0]);
  for (const n of notes) n[3] *= 0.75; // all bells together: keep the sum of the strokes under full scale
  return notes;
}

/* ----------------------------------------------------------------------------------------- the list */

const SR = 32000;
const LOW = 22050;

/** @type {Object<string, import('./engine.js').SoundDef>} */
export const LIBRARY = {
  /* ---- footsteps and the listener's body (group steps) */
  ...Object.fromEntries(
    Object.keys(STEPS).map((s) => [
      `step.${s}`,
      { kind: 'buffer', group: 'steps', recipe: STEPS[s], sr: SR, variants: 6, level: T(50), ref: 1, desc: `footstep on ${s}` },
    ]),
  ),
  'player.land': { kind: 'buffer', group: 'steps', recipe: land, sr: LOW, variants: 3, level: 58, ref: 1, desc: 'landing thump' },
  'player.splash': { kind: 'buffer', group: 'steps', recipe: splash, sr: SR, variants: 2, level: 70, ref: 1, desc: 'falling into water' },
  'flight.rush': { kind: 'live', group: 'steps', create: L.flightRush, loop: true, level: 68, cal: 6, ref: 1, desc: 'rush of air in flight, set("speed", m/s)' },

  /* ---- road traffic (group traffic; muffled behind walls) */
  'car.engine': { kind: 'live', group: 'traffic', create: L.carEngine, loop: true, level: 68, ref: 7.5, street: true, doppler: true, desc: 'car engine and tyre roar, setRate(0.6 + v/12)' },
  'car.tyres': { kind: 'live', group: 'traffic', create: L.carTyres, loop: true, level: 62, ref: 7.5, street: true, doppler: true, desc: 'tyres; wet: true adds the long hiss' },
  'car.wet': { kind: 'live', group: 'traffic', create: L.carTyres, loop: true, level: 64, ref: 7.5, street: true, doppler: true, opts: { wet: true }, desc: 'tyre hiss on a wet road' },
  'car.passby': { kind: 'buffer', group: 'traffic', recipe: V.carPassby, sr: SR, variants: 4, level: 68, ref: 7.5, street: true, desc: 'a car passing, with Doppler (6 s)' },
  'car.horn': { kind: 'live', group: 'traffic', create: L.carHorn, level: 90, ref: 5, street: true, maxDistance: 400, desc: 'car horn, duration option' },
  'bus.diesel': { kind: 'live', group: 'traffic', create: L.busDiesel, loop: true, level: 76, ref: 7.5, street: true, doppler: true, desc: 'bus engine, setRate' },
  'bus.brake': { kind: 'buffer', group: 'traffic', recipe: V.busBrake, sr: SR, variants: 3, level: 70, ref: 7.5, street: true, desc: 'air brake hiss' },
  'bus.doors': { kind: 'buffer', group: 'traffic', recipe: V.busDoors, sr: SR, variants: 1, level: 65, ref: 5, street: true, desc: 'door beeps and pshh' },
  'trolleybus.whine': { kind: 'live', group: 'traffic', create: L.trolleyWhine, loop: true, level: 68, ref: 7.5, street: true, doppler: true, desc: 'trolleybus drive, setRate 1..3 = 400..1200 Hz' },
  'trolley.tick': { kind: 'buffer', group: 'traffic', recipe: V.trolleyTick, sr: SR, variants: 3, level: 45, ref: 10, street: true, desc: 'trolley shoes passing a span wire' },
  'tram.joints': { kind: 'buffer', group: 'traffic', recipe: V.tramJoints, sr: LOW, variants: 1, loop: true, level: 72, ref: 7.5, street: true, desc: 'rail joints at 10 m/s (rate = v/10)' },
  'tram.rumble': { kind: 'live', group: 'traffic', create: L.tramRumble, loop: true, level: 76, cal: 3, ref: 7.5, street: true, doppler: true, desc: 'tram rumble, roar and joints, set("speed", m/s)' },
  'tram.squeal': { kind: 'live', group: 'traffic', create: L.tramSqueal, loop: true, level: 80, ref: 7.5, street: true, maxDistance: 400, desc: 'flange squeal on a curve' },
  'tram.bell': { kind: 'buffer', group: 'traffic', recipe: V.tramBell, sr: SR, variants: 3, level: 80, ref: 10, street: true, maxDistance: 300, desc: 'tram bell, two strikes' },
  siren: { kind: 'buffer', group: 'traffic', recipe: V.siren, sr: SR, variants: 2, level: 105, ref: 10, street: true, far: true, maxDistance: 900, desc: 'siren wail (8 s)' },
  'horse.walk': { kind: 'buffer', group: 'traffic', recipe: V.horseWalk, sr: SR, variants: 2, loop: true, level: 67, ref: 7.5, street: true, desc: 'hooves at a walk with harness bells (loop)' },
  'horse.trot': { kind: 'buffer', group: 'traffic', recipe: V.horseTrot, sr: SR, variants: 2, loop: true, level: 69, ref: 7.5, street: true, desc: 'hooves at a trot with harness bells (loop)' },
  'horse.hoof': { kind: 'buffer', group: 'traffic', recipe: V.horseHoof, sr: SR, variants: 4, level: 64, ref: 7.5, street: true, desc: 'one hoof strike' },
  'horse.snort': { kind: 'buffer', group: 'traffic', recipe: V.horseSnort, sr: LOW, variants: 3, level: 62, ref: 5, street: true, desc: 'a snort' },
  'harness.bells': { kind: 'buffer', group: 'traffic', recipe: V.harnessBells, sr: SR, variants: 4, level: 50, ref: 5, street: true, desc: 'harness bells shaken by one step' },
  'carriage.wheels': { kind: 'buffer', group: 'traffic', recipe: V.carriageWheels, sr: LOW, variants: 2, loop: true, level: 62, ref: 7.5, street: true, desc: 'iron tyres on setts (loop)' },
  'door.entry': { kind: 'buffer', group: 'ambience', recipe: V.entryDoor, sr: SR, variants: 2, level: 58, ref: 3, desc: 'entry-phone beep, lock and a heavy door' },
  'boat.engine': { kind: 'live', group: 'traffic', create: L.boatEngine, loop: true, level: 65, ref: 15, doppler: true, maxDistance: 400, desc: 'canal boat engine, setRate' },
  'boat.horn': { kind: 'buffer', group: 'traffic', recipe: V.boatHorn, sr: LOW, variants: 2, level: 95, ref: 30, far: true, maxDistance: 2000, desc: 'boat horn (2-3 s)' },
  'boat.wash': { kind: 'buffer', group: 'nature', recipe: V.boatWash, sr: LOW, variants: 3, level: 55, ref: 3, maxDistance: 120, desc: 'a wake slapping the wall (12 s)' },

  /* ---- birds and animals (group nature) */
  'pigeon.coo': { kind: 'buffer', group: 'nature', recipe: A.pigeonCoo, sr: LOW, variants: 5, level: 47, ref: 5, desc: 'pigeon coo, oo-ROO-oo' },
  'pigeon.flap': { kind: 'buffer', group: 'nature', recipe: A.pigeonFlush, sr: SR, variants: 4, level: 62, ref: 5, desc: 'a flock flushing: wing claps and whoosh' },
  'gull.call': { kind: 'buffer', group: 'nature', recipe: A.gullCall, sr: SR, variants: 4, level: 78, ref: 10, maxDistance: 500, desc: 'herring gull long call (5-7 s)' },
  'gull.cry': { kind: 'buffer', group: 'nature', recipe: A.gullCry, sr: SR, variants: 4, level: 66, ref: 10, maxDistance: 300, desc: 'black-headed gull krreeah' },
  'crow.caw': { kind: 'buffer', group: 'nature', recipe: A.crowCaw, sr: SR, variants: 4, level: 68, ref: 10, maxDistance: 300, desc: 'hooded crow, 3-5 caws' },
  jackdaw: { kind: 'buffer', group: 'nature', recipe: A.jackdaw, sr: SR, variants: 3, level: 60, ref: 10, desc: 'jackdaw tchak' },
  sparrows: { kind: 'buffer', group: 'nature', recipe: A.sparrows, sr: SR, variants: 4, level: 52, ref: 5, desc: 'a bush of sparrows' },
  tits: { kind: 'buffer', group: 'nature', recipe: A.tits, sr: SR, variants: 4, level: 52, ref: 5, desc: 'great tit tea-cher' },
  mallard: { kind: 'buffer', group: 'nature', recipe: A.mallard, sr: SR, variants: 3, level: 60, ref: 10, desc: 'mallard quacks' },
  swifts: { kind: 'buffer', group: 'nature', recipe: A.swifts, sr: SR, variants: 3, level: 58, ref: 20, maxDistance: 250, desc: 'swifts screaming past' },
  'bird.splash': { kind: 'buffer', group: 'nature', recipe: A.birdSplash, sr: SR, variants: 3, level: 55, ref: 5, desc: 'a duck landing on water' },
  'rat.squeak': { kind: 'buffer', group: 'nature', recipe: A.ratSqueak, sr: SR, variants: 3, level: 42, ref: 2, desc: 'rat squeaks' },
  'cat.meow': { kind: 'buffer', group: 'nature', recipe: A.catMeow, sr: SR, variants: 4, level: 56, ref: 2, desc: 'cat meow' },
  'dog.bark': { kind: 'buffer', group: 'nature', recipe: A.dogBark, sr: SR, variants: 3, level: 78, ref: 5, desc: 'a dog barking in a yard' },

  /* ---- water and weather (group nature) */
  'water.lap': { kind: 'buffer', group: 'nature', recipe: N.waterLap, sr: LOW, variants: 1, loop: true, level: 52, ref: 3, desc: 'water lapping at granite (stereo loop)' },
  'water.slap': { kind: 'buffer', group: 'nature', recipe: N.waterSlap, sr: LOW, variants: 4, level: 52, ref: 3, desc: 'one wave on the wall' },
  wind: { kind: 'live', group: 'nature', create: L.wind, loop: true, level: 58, cal: 6, ref: 1, street: true, desc: 'wind bed, set("speed", m/s)', env: (inst, e, t) => inst.set && inst.set('speed', e.windSpeed, t) },
  rain: { kind: 'buffer', group: 'nature', recipe: N.rain, sr: SR, variants: 1, loop: true, level: 55, ref: 1, desc: 'rain on the pavement (stereo loop)' },
  'rain.roof': { kind: 'buffer', group: 'nature', recipe: N.rainRoof, sr: SR, variants: 1, loop: true, level: 60, ref: 1, desc: 'rain on tin sills and roofs (stereo loop)' },
  thunder: { kind: 'buffer', group: 'nature', recipe: N.thunder, sr: 16000, variants: 4, level: 90, ref: 300, far: true, maxDistance: 20000, desc: 'distant thunder (5-8 s)' },
  drip: { kind: 'buffer', group: 'nature', recipe: N.drip, sr: SR, variants: 4, level: 45, ref: 2, desc: 'a drip from a drainpipe' },

  /* ---- bells and the gun (group bells; heard far) */
  'bell.big': { kind: 'buffer', group: 'bells', recipe: B.bellBig, sr: 16000, variants: 2, level: 85, ref: 100, far: true, maxDistance: 2500, baseFreq: B.BELL_BASE.big, desc: 'one stroke of a big bell (freq option)' },
  'bell.middle': { kind: 'buffer', group: 'bells', recipe: B.bellMiddle, sr: LOW, variants: 2, level: 78, ref: 100, far: true, maxDistance: 2000, baseFreq: B.BELL_BASE.middle, desc: 'one stroke of a middle bell' },
  'bell.small': { kind: 'buffer', group: 'bells', recipe: B.bellSmall, sr: SR, variants: 3, level: 72, ref: 100, far: true, maxDistance: 1500, baseFreq: B.BELL_BASE.small, desc: 'one stroke of a small bell' },
  'bell.chime': { kind: 'buffer', group: 'bells', recipe: B.bellChime, sr: LOW, variants: 2, level: 78, ref: 100, far: true, maxDistance: 1800, baseFreq: B.BELL_BASE.chime, desc: 'a carillon bell (quarter chimes)' },
  'bell.hour': { kind: 'buffer', group: 'bells', recipe: B.bellHour, sr: 16000, variants: 1, level: 82, ref: 100, far: true, maxDistance: 2200, baseFreq: B.BELL_BASE.hour, desc: 'the bell that counts the hours' },
  'chime.quarter': { kind: 'sequence', group: 'bells', score: scoreQuarter, level: 78, ref: 100, far: true, maxDistance: 1800, desc: 'quarter chime of a tower clock (Peter and Paul, or its `tune`), count 1-3' },
  'chime.hour': { kind: 'sequence', group: 'bells', score: scoreHour, level: 80, ref: 100, far: true, maxDistance: 2200, desc: 'four phrases and the hour count, hours 1-12' },
  carillon: { kind: 'sequence', group: 'bells', score: scoreCarillon, level: 78, ref: 100, far: true, maxDistance: 1800, desc: 'carillon, notes [[t, Hz]]' },
  'bells.blagovest': { kind: 'sequence', group: 'bells', score: scoreBlagovest, level: 85, ref: 100, far: true, maxDistance: 2500, desc: 'call to service: the big bell, duration s' },
  'bells.trezvon': { kind: 'sequence', group: 'bells', score: scoreTrezvon, level: 85, ref: 100, far: true, maxDistance: 2500, desc: 'festive peal of all bells' },
  cannon: { kind: 'buffer', group: 'bells', recipe: B.cannon, sr: SR, variants: 2, level: 110, ref: 100, far: true, maxDistance: 6000, desc: 'the noon gun, open line of sight' },
  'cannon.street': { kind: 'buffer', group: 'bells', recipe: (sr, r) => B.cannon(sr, r, { muffled: true }), sr: LOW, variants: 1, level: 104, ref: 100, far: true, maxDistance: 6000, desc: 'the noon gun heard inside streets' },

  /* ---- the New Year and the fireworks (recipes/festive.js; feast.js, fireworks.js) */
  'carousel.organ': { kind: 'buffer', group: 'ambience', recipe: F.carouselOrgan, sr: 16000, variants: 1, loop: true, level: 72, ref: 5, maxDistance: 140, desc: 'the band organ of the carousel: a waltz and a song (54 s loop)' },
  'skate.rink': { kind: 'buffer', group: 'ambience', recipe: F.skateRink, sr: LOW, variants: 1, loop: true, level: 58, ref: 5, maxDistance: 45, desc: 'skates of a few people on ice (loop)' },
  'fair.pans': { kind: 'buffer', group: 'ambience', recipe: F.fairPans, sr: LOW, variants: 1, loop: true, level: 54, ref: 2, maxDistance: 25, desc: 'pans, pots and a ladle behind a counter (loop)' },
  'sparkler.fizz': { kind: 'buffer', group: 'ambience', recipe: F.sparkler, sr: SR, variants: 1, loop: true, level: 50, ref: 1.5, maxDistance: 16, desc: 'a burning sparkler (loop)' },
  'sleigh.bells': { kind: 'buffer', group: 'ambience', recipe: F.sleighBells, sr: SR, variants: 3, level: 64, ref: 3, maxDistance: 60, desc: 'a string of sleigh bells shaken' },
  'salute.burst': { kind: 'buffer', group: 'nature', recipe: F.saluteBurst, sr: LOW, variants: 4, level: 93, ref: 500, far: true, maxDistance: 6000, desc: 'a firework shell bursting over the river' },
  'salute.burst.street': { kind: 'buffer', group: 'nature', recipe: (sr, r) => F.saluteBurst(sr, r, { street: true }), sr: 16000, variants: 2, level: 86, ref: 500, far: true, maxDistance: 6000, desc: '... heard inside streets' },
  'salute.crackle': { kind: 'buffer', group: 'nature', recipe: F.saluteCrackle, sr: SR, variants: 3, level: 78, ref: 500, far: true, maxDistance: 3000, desc: 'crackling stars' },
  'salute.lift': { kind: 'buffer', group: 'nature', recipe: F.saluteLift, sr: LOW, variants: 3, level: 78, ref: 500, far: true, maxDistance: 2500, desc: 'a mortar throwing a shell' },

  /* ---- beds of the place (group ambience; follow the listener) */
  'amb.city': { kind: 'live', group: 'ambience', create: L.cityHum, loop: true, level: 60, cal: 4, ref: 1, street: true, desc: 'far traffic of the city, set("night", 0..1)', env: (inst, e, t) => inst.set && inst.set('night', e.night, t) },
  'amb.traffic': { kind: 'live', group: 'traffic', create: L.cityHum, loop: true, level: 72, cal: 4, ref: 1, street: true, desc: 'far traffic bed driven by the traffic system', env: (inst, e, t) => inst.set && inst.set('night', e.night, t) },
  'amb.crowd': { kind: 'buffer', group: 'speech', recipe: N.crowd, sr: LOW, variants: 1, loop: true, level: 64, ref: 1, street: true, desc: 'crowd murmur (stereo loop)' },
  'amb.courtyard': { kind: 'buffer', group: 'ambience', recipe: N.courtyard, sr: 16000, variants: 1, loop: true, level: 40, ref: 1, desc: 'room tone of a closed yard' },
  'amb.leaves': { kind: 'buffer', group: 'ambience', recipe: N.leaves, sr: SR, variants: 1, loop: true, level: 48, ref: 1, desc: 'leaves of a garden in the wind' },
  'amb.birds': { kind: 'buffer', group: 'nature', recipe: N.gardenBirds, sr: SR, variants: 1, loop: true, level: 50, ref: 1, desc: 'garden chorus of small birds' },
  'amb.water': { kind: 'buffer', group: 'nature', recipe: N.waterLap, sr: LOW, variants: 1, loop: true, level: 52, ref: 1, desc: 'water at the embankment wall' },
  'amb.air': { kind: 'live', group: 'ambience', create: L.openAir, loop: true, level: 50, cal: 10, ref: 1, desc: 'open air above the roofs' },
  'amb.night': { kind: 'live', group: 'ambience', create: L.nightHum, loop: true, level: 40, cal: 2, ref: 1, street: true, desc: 'what is left of the city at 03:00' },
};

/** Names other systems call, mapped onto the library (with extra options). */
export const ALIASES = {
  'birds.crow': ['crow.caw'],
  'birds.gull': ['gull.call'],
  'birds.gull_bh': ['gull.cry'],
  'birds.jackdaw': ['jackdaw'],
  'birds.mallard': ['mallard'],
  'birds.pigeon_coo': ['pigeon.coo'],
  'birds.pigeon_flush': ['pigeon.flap'],
  'birds.sparrows': ['sparrows'],
  'birds.splash': ['bird.splash'],
  'birds.tits': ['tits'],
  'birds.swifts': ['swifts'],
  'traffic.engine': ['car.engine'],
  'traffic.tyres': ['car.tyres'],
  'traffic.bed': ['amb.traffic'],
  'traffic.horn': ['car.horn'],
  'people.crowd': ['amb.crowd'],
  'rain-roof': ['rain.roof'],
  'step.sett': ['step.setts'],
  'step.granite': ['step.slabs'],
  'step.paving_stones': ['step.slabs'],
};

/**
 * Dispatchers: a name whose real sound depends on the options (`surface`, `wet`, `snow`).
 * @type {Object<string, {pick: (o: Object) => string, level?: number, group?: string}>}
 */
export const DISPATCH = {
  step: { pick: (o) => stepName(o.surface, o) },
  'people.step': { pick: (o) => stepName(o.surface, o), level: 48 },
};
