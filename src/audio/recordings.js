/**
 * The recordings of `public/data/sounds/` (docs/sounds.md) behind the names of the sound library.
 *
 * Every entry is laid over the synthesised sound of the same name (`AudioEngine.record`): group, level, reference
 * distance and the rest are taken from there unless they are given here, and the synthesis stays as the stand-in while
 * a file is on its way or when it is missing. Names the library does not have exist only as recordings: they are
 * silent without their file. Levels, places and times stay those of docs/style/life.md §11.
 *
 * `cal` corrects files whose loudness (A-weighted) lies under the convention because their weight is in the bass, and
 * holds the bed of the avenue back a little: a real one drowns the gulls, steps and voices that make the place alive.
 *
 * Loops that follow the simulation (engines, trams, wind) are factories, as in live.js: they map the same parameters
 * (`setRate`, `set('speed', ..)`) to the rate, gain and cross-fade of recorded loops.
 */
import { Live, gain, filt, setp, noise, wobble, trolleyWhine } from './live.js';
import { playCut } from './samples.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Start one looping cut of a file at its own level. @returns {AudioParam} its playback rate */
function reel(L, kit, id, to, variant = 0, rate = 1) {
  const s = kit.sample(id);
  const c = playCut(L.ac, s, variant, gain(L.ac, s.gain, to), { when: L.when, rate, loop: true, at: kit.random() });
  L.sources.push(c.src);
  return c.src.playbackRate;
}

/** The same mono loop from two different places of the file, left and right. @returns {AudioParam[]} rates */
function broad(L, kit, id, to, variant = 0, rate = 1, width = 0.8) {
  if (typeof L.ac.createStereoPanner !== 'function') return [reel(L, kit, id, to, variant, rate)];
  return [-1, 1].map((side) => {
    const p = L.ac.createStereoPanner();
    p.pan.value = side * width;
    p.connect(gain(L.ac, 0.75, to));
    return reel(L, kit, id, p, variant, rate * (1 + side * 0.012));
  });
}

const pick = (kit, o, n) => (Number.isInteger(o.variant) ? ((o.variant % n) + n) % n : Math.floor(kit.random() * n));

/**
 * Gears of a car or a bus: the speed of the engine (1 = idling) at a road speed. It falls at every change up; a change
 * down comes later than the change up, so a steady speed near the limit does not hunt between two gears.
 */
export function gearbox(shifts, low, high) {
  let g = 0;
  return (v) => {
    while (g < shifts.length && v > shifts[g]) g++;
    while (g > 0 && v < shifts[g - 1] * 0.75) g--;
    const from = g ? shifts[g - 1] * 0.6 : 0;
    const to = g < shifts.length ? shifts[g] : shifts[g - 1] * 1.6;
    return (g ? low : 1) + (high - (g ? low : 1)) * clamp01((v - from) / (to - from));
  };
}

/* ------------------------------------------------------------------------------------------ vehicles */

/** A car: the rush of the tyres grows with speed, under it the engine (`setRate(0.6 + v / 12)`, v in m/s). */
function car(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const k = Math.floor(kit.random() * 1000);
  const box = gearbox([4, 8, 13], 1.25, 1.75);
  const lp = filt(ac, 'lowpass', 1500, 0.5, null);
  const rg = gain(ac, 0, out);
  lp.connect(rg);
  const roll = reel(L, kit, 'car-roll', lp, k);
  const eg = gain(ac, 0, out);
  const idle = reel(L, kit, 'car-idle', eg, k);
  const tone = 0.92 + 0.16 * kit.random();
  const apply = (r, t, tau) => {
    const v = Math.max(0, (r - 0.6) * 12);
    const x = v / 14;
    setp(rg.gain, Math.min(1.35, x ** 0.85), t, tau);
    setp(lp.frequency, 1300 + 500 * v, t, tau);
    setp(roll, tone * (0.8 + 0.2 * Math.min(1.6, x)), t, tau);
    setp(eg.gain, 0.8 / (1 + v / 10), t, tau);
    setp(idle, tone * box(v), t, 0.18);
  };
  apply(o.rate ?? 1, o.when, 0.01);
  L.onRate((r, t) => apply(r, t, 0.12));
  return L;
}

/** Tyres alone: the hiss of a wet road (`wet: true` or `set('wet', 0..1)`), the plain rush of a dry one. */
function tyres(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const k = Math.floor(kit.random() * 1000);
  const wet = o.wet ? 1 : o.wetness ?? 0;
  const wg = gain(ac, wet, out);
  const dg = gain(ac, 0.8 * (1 - wet), out);
  const rate = 0.85 + 0.15 * (o.rate ?? 1);
  const a = reel(L, kit, 'car-wet', wg, k, rate);
  const b = reel(L, kit, 'car-roll', dg, k, rate);
  L.onRate((r, t) => {
    setp(a, 0.85 + 0.15 * r, t);
    setp(b, 0.85 + 0.15 * r, t);
  });
  L.on('wet', (v, t) => {
    setp(wg.gain, v, t, 0.3);
    setp(dg.gain, 0.8 * (1 - v), t, 0.3);
  });
  return L;
}

/** A bus: the diesel through its gears, the tyres (`setRate(0.55 + 0.7 min(1, v / 11))`). */
function bus(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const k = Math.floor(kit.random() * 1000);
  const box = gearbox([3.5, 7], 1.2, 1.7);
  const eg = gain(ac, 0.7, out);
  const idle = reel(L, kit, 'bus-idle', eg, k);
  const rg = gain(ac, 0, out);
  const roll = reel(L, kit, 'car-roll', rg, k, 0.7);
  const tone = 0.95 + 0.1 * kit.random();
  const apply = (r, t, tau) => {
    const v = Math.max(0, ((r - 0.55) / 0.7) * 11);
    setp(idle, tone * box(v), t, tau * 2);
    setp(eg.gain, 0.6 + 0.4 * clamp01(v / 5), t, tau);
    setp(rg.gain, 0.6 * (v / 11) ** 0.9, t, tau);
    setp(roll, 0.65 + 0.012 * v, t, tau);
  };
  apply(o.rate ?? 1, o.when, 0.01);
  L.onRate((r, t) => apply(r, t, 0.15));
  return L;
}

/** A trolleybus: tyres, and the drive singing quietly over them (`setRate(1 + v / 6)`); no recording of the drive. */
function trolleybus(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const soft = filt(ac, 'lowpass', 2600, 0.5, gain(ac, 0.3, out));
  const whine = trolleyWhine(ac, soft, o, kit);
  const rg = gain(ac, 0, out);
  const roll = reel(L, kit, 'car-roll', rg, Math.floor(kit.random() * 1000), 0.72);
  const apply = (r, t, tau) => {
    const v = Math.max(0, (r - 1) * 6);
    setp(rg.gain, Math.min(1.2, (v / 9) ** 0.9), t, tau);
    setp(roll, 0.68 + 0.012 * v, t, tau);
    whine.setRate(r, t);
  };
  apply(o.rate ?? 1, o.when, 0.01);
  L.onRate((r, t) => apply(r, t, 0.15));
  L.sources.push(whine);
  return L;
}

/** A tram: the rolling, the rail joints of the library at its speed (`set('speed', m/s)` or `setRate(v / 10)`). */
function tram(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const rg = gain(ac, 0, out);
  const roll = reel(L, kit, 'tram-roll', rg, Math.floor(kit.random() * 1000));
  const jg = gain(ac, 0, out);
  const joints = ac.createBufferSource();
  joints.buffer = kit.buffer('tram.joints', 0);
  joints.loop = true;
  joints.connect(filt(ac, 'lowpass', 1800, 0.5, jg));
  if (joints.buffer) L.src(joints, kit.random() * 4);
  const useJoints = o.joints !== false;
  const apply = (v, t, tau) => {
    v = Math.max(0, v);
    setp(rg.gain, 0.08 + Math.min(1.25, (v / 10) ** 0.8), t, tau);
    setp(roll, 0.72 + 0.028 * Math.min(18, v), t, tau);
    setp(jg.gain, useJoints && v > 0.5 ? 0.3 + Math.min(0.35, v / 40) : 0, t, tau);
    setp(joints.playbackRate, Math.max(0.05, v / 10), t, tau);
  };
  apply(o.speed ?? (o.rate ?? 1) * 10, o.when, 0.01);
  L.on('speed', (v, t) => apply(v, t, 0.3));
  L.onRate((r, t) => apply(r * 10, t, 0.3));
  return L;
}

/** Wheels singing in a curve; every tram has its own pitch. */
function squeal(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, 0.9, out);
  wobble(L, kit, g.gain, 1.5, 0.3);
  reel(L, kit, 'tram-squeal', g, 0, 0.86 + 0.3 * kit.random());
  return L;
}

/** Engine of a boat: `setRate(0.5 .. 1.8)` as the boats give it is spread to a believable range of revolutions. */
const boat = (file, n) => (ac, out, o, kit) => {
  const L = new Live(ac, o.when);
  const tone = 0.93 + 0.14 * kit.random();
  const of = (r) => tone * (0.72 + 0.36 * r);
  const rate = reel(L, kit, file, out, pick(kit, o, n), of(o.rate ?? 1));
  L.onRate((r, t) => setp(rate, of(r), t, 0.4));
  return L;
};

/** A car horn, held for `duration` seconds (default: as it was recorded). */
function horn(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const s = kit.sample('car-horn');
  const k = pick(kit, o, s.cuts.length);
  const g = gain(ac, s.gain, out);
  const c = playCut(ac, s, k, g, { when: o.when, rate: (o.rate ?? 1) * (0.97 + 0.06 * kit.random()) });
  L.sources.push(c.src);
  const d = Math.max(0.12, Math.min(c.length, o.duration ?? c.length));
  g.gain.setValueAtTime(s.gain, o.when + d - 0.03);
  g.gain.linearRampToValueAtTime(0, o.when + d);
  L.duration = d;
  return L;
}

/** A kitchen radio on a window sill: a tune through a loudspeaker the size of a hand. */
const RADIO = ['music-violin', 'music-accordion', 'music-sax'];
function radio(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const lo = filt(ac, 'lowpass', 3200, 0.7, gain(ac, 1.6, out));
  const hi = filt(ac, 'highpass', 420, 0.8, lo);
  reel(L, kit, RADIO[Math.floor(kit.random() * RADIO.length)], hi, 0, 1);
  return L;
}

/** A siren: a loop, or with `seconds` a while of it fading in and out (a car passing somewhere else). */
const siren = (seconds) => (ac, out, o, kit) => {
  const L = new Live(ac, o.when);
  const g = gain(ac, seconds ? 0 : 1, out);
  reel(L, kit, 'siren', g, pick(kit, o, 3), 0.97 + 0.06 * kit.random());
  if (seconds) {
    const d = o.duration ?? seconds;
    g.gain.setTargetAtTime(1, o.when, d / 8);
    g.gain.setTargetAtTime(0, o.when + d * 0.6, d / 10);
    L.duration = d;
  }
  return L;
};

/* ----------------------------------------------------------------------------------- weather and beds */

/** Wind: two gusty loops left and right, brighter and higher as it grows (`set('speed', m/s)`), the bass under them. */
function wind(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const lp = filt(ac, 'lowpass', 900, 0.4, out);
  const k = Math.floor(kit.random() * 2);
  const rates = [...broad(L, kit, 'wind', lp, k, 0.9), ...broad(L, kit, 'wind', gain(ac, 0.6, lp), k + 1, 0.78)];
  const low = gain(ac, 0.3, out);
  noise(L, kit, 'brown', filt(ac, 'lowpass', 150, 0.7, low), { stereo: true });
  wobble(L, kit, low.gain, 0.2, 0.2);
  const apply = (v, t) => {
    setp(lp.frequency, 700 + 330 * Math.min(20, Math.max(0, v)), t, 0.5);
    for (const [i, r] of rates.entries()) setp(r, (i < 2 ? 0.84 : 0.72) + 0.014 * Math.min(20, v), t, 0.5);
  };
  apply(o.speed ?? 6, o.when);
  L.on('speed', apply);
  return L;
}

/** Trees in the wind: the breeze gives way to the strong wind between 5 and 12 m/s (`set('speed', m/s)`). */
function leaves(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const soft = gain(ac, 1, out);
  const strong = gain(ac, 0, out);
  broad(L, kit, 'leaves', soft, 0);
  broad(L, kit, 'leaves', strong, 1);
  const apply = (v, t) => {
    const x = clamp01((v - 5) / 7);
    setp(soft.gain, Math.cos((x * Math.PI) / 2), t, 1.5);
    setp(strong.gain, Math.sin((x * Math.PI) / 2), t, 1.5);
  };
  apply(o.speed ?? 4, o.when);
  L.on('speed', apply);
  return L;
}

/** The far city: a wide motorway behind the houses; at night (`set('night', 1)`) only its bass is left. */
const farCity = (night) => (ac, out, o, kit) => {
  const L = new Live(ac, o.when);
  const g = gain(ac, 1, out);
  const lp = filt(ac, 'lowpass', 2500, 0.4, g);
  broad(L, kit, 'far-traffic', lp, 0, night ? 0.9 : 1, 0.9);
  wobble(L, kit, g.gain, 0.08, 0.2);
  const apply = (n, t) => {
    setp(lp.frequency, 3200 * (1 - n) + 420 * n, t, 1);
    setp(g.gain, 1 + 0.5 * n, t, 1);
  };
  apply(night ? 1 : o.night ?? 0, o.when);
  if (!night) L.on('night', apply);
  return L;
};

/** The real ringing of a Petersburg church in `bursts` with short rests (options as those of the synthesised peal). */
function peal(ac, out, o, kit) {
  const L = new Live(ac, o.when);
  const g = gain(ac, 0, out);
  reel(L, kit, 'bell-peal', g);
  const n = Math.max(1, Math.round(o.bursts ?? 1));
  let t = o.when;
  for (let b = 0; b < n; b++) {
    const d = o.duration ?? 45 + 20 * kit.random();
    g.gain.setTargetAtTime(1, t, 0.15);
    g.gain.setTargetAtTime(0, t + d, 1.3);
    t += d + 7 + 4 * kit.random();
  }
  L.duration = t - o.when;
  return L;
}

/* ------------------------------------------------------------------------------------------ the table */

const step = (file) => ({ file, jitter: [0.07, 2.5] });
/** Street music and what else only a recording can give: loops. */
const music = (file, level, more) => ({ file, group: 'ambience', level, ref: 3, loop: true, street: true, maxDistance: 160, ...more });

/** Seconds a sound nobody can see the cause of may come late while its file is fetched. */
const LAZY = 4;

/** @type {Object<string, Partial<import('./engine.js').SoundDef>>} */
export const RECORDED = {
  // steps
  'step.asphalt': step('step-asphalt'),
  'step.slabs': step('step-slabs'),
  'step.setts': step('step-setts'),
  'step.wet': step('step-wet'),
  'step.gravel': step('step-gravel'),
  'step.grass': step('step-grass'),
  'step.earth': step('step-earth'),
  'step.metal': step('step-metal'),
  'step.wood': step('step-wood'),
  'step.water': step('step-water'),
  'step.snow': step('step-snow'),
  'step.slush': step('step-slush'),
  'player.land': step('land'),
  'player.splash': { file: 'splash' },

  // birds and animals
  'gull.call': { file: 'gull-call', jitter: [0.06, 3], late: LAZY },
  'gull.cry': { file: 'gull-black', jitter: [0.05, 2.5], late: LAZY },
  'gull.flock': { file: 'gull-flock', group: 'nature', level: 78, ref: 10, street: true, maxDistance: 500, jitter: [0.05, 2], late: 3 },
  'crow.caw': { file: 'crow', jitter: [0.05, 2.5], late: LAZY },
  jackdaw: { file: 'jackdaw', jitter: [0.05, 2], late: LAZY },
  sparrows: { file: 'sparrows', jitter: [0.04, 2], late: LAZY },
  tits: { file: 'tits', jitter: [0.07, 2], late: LAZY },
  swifts: { file: 'swifts', jitter: [0.05, 2], late: LAZY },
  mallard: { file: 'mallard', jitter: [0.06, 2.5], late: LAZY },
  'pigeon.coo': { file: 'pigeon-coo', jitter: [0.05, 2], late: LAZY },
  'pigeon.flap': { file: 'pigeon-flap', jitter: [0.07, 2] },
  'dog.bark': { file: 'dog', jitter: [0.05, 2] },
  'cat.meow': { file: 'cat', jitter: [0.06, 2] },
  'animals.cat_fight': { file: 'cat-fight', group: 'nature', level: 72, ref: 3, street: true, jitter: [0.05, 2], late: LAZY },
  'rat.squeak': { file: 'rat', jitter: [0.08, 2] },
  'animals.rustle': { file: 'rustle', group: 'nature', level: 48, ref: 2, jitter: [0.08, 3] },
  'amb.birds': { file: 'garden-birds', wide: 0.8 },

  // road traffic and rails
  'car.engine': { files: ['car-roll', 'car-idle'], create: car },
  'car.tyres': { files: ['car-wet', 'car-roll'], create: tyres },
  'car.wet': { files: ['car-wet', 'car-roll'], create: tyres },
  'car.passby': { file: 'car-pass', jitter: [0.06, 2] },
  'car.passby.wet': { file: 'car-pass-wet', group: 'traffic', level: 70, ref: 7.5, street: true, jitter: [0.06, 2] },
  'moto.passby': { file: 'moto', group: 'traffic', level: 80, ref: 7.5, street: true, maxDistance: 400, jitter: [0.05, 2], late: LAZY },
  'car.horn': { files: ['car-horn'], create: horn },
  'bus.diesel': { files: ['bus-idle', 'car-roll'], create: bus },
  'bus.brake': { file: 'air-brake', jitter: [0.06, 2] },
  'bus.doors': { file: 'bus-doors' },
  'trolleybus.whine': { files: ['car-roll'], create: trolleybus },
  'tram.rumble': { files: ['tram-roll'], create: tram, cal: 2 },
  'tram.squeal': { files: ['tram-squeal'], create: squeal },
  'tram.bell': { file: 'tram-bell', jitter: [0.02, 1] },
  siren: { files: ['siren'], create: siren(14), late: 5 },
  'traffic.siren': { files: ['siren'], create: siren(0), group: 'traffic', level: 102, ref: 10, loop: true, far: true, street: true, doppler: true, maxDistance: 900 },

  // horses
  'horse.hoof': { file: 'hoof', jitter: [0.07, 3] },
  'horse.snort': { file: 'horse-snort', jitter: [0.06, 2] },
  'harness.bells': { file: 'harness', jitter: [0.05, 3] },
  'carriage.wheels': { file: 'carriage' },

  // water and boats
  'water.lap': { file: 'water-lap', wide: 0.7 },
  'water.slap': { file: 'water-slap', jitter: [0.08, 3] },
  'amb.water': { file: 'water-lap', wide: 0.8 },
  'boat.engine': { files: ['boat-engine'], create: boat('boat-engine', 2), cal: 3 },
  'boat.cargo': { files: ['boat-ship'], create: boat('boat-ship', 1), group: 'traffic', level: 70, ref: 15, loop: true, street: true, doppler: true, maxDistance: 500, cal: 2 },
  'boat.horn': { file: 'boat-horn', late: 3 },
  'boat.horn.deep': { file: 'boat-horn-deep', group: 'traffic', level: 100, ref: 30, far: true, street: true, maxDistance: 2500, late: 3 },
  'boat.halyards': { file: 'halyards', group: 'nature', level: 52, ref: 10, loop: true, maxDistance: 120 },

  // weather and the beds of the city
  rain: { file: 'rain', wide: 0.8 },
  'rain.roof': { file: 'rain-roof', wide: 0.7 },
  'rain.pipe': { file: 'rain-pipe', group: 'nature', level: 54, ref: 1.5, loop: true },
  drip: { file: 'drip', jitter: [0.12, 4] },
  thunder: { file: 'thunder', jitter: [0.08, 2], late: 4 },
  wind: { files: ['wind'], create: wind },
  'amb.leaves': { files: ['leaves'], create: leaves, cal: 3, env: (inst, e, t) => inst.set && inst.set('speed', e.windSpeed || 0, t) },
  'amb.city': { files: ['far-traffic'], create: farCity(false) },
  'amb.night': { files: ['far-traffic'], create: farCity(true), cal: 4 },
  'amb.traffic': { file: 'near-traffic', wide: 0.8, cal: -4 },
  // (where people are simulated murmur.js mixes three sizes of crowd)
  'amb.crowd': { file: 'crowd-medium' },
  'amb.courtyard': { file: 'courtyard', wide: 0.7 },

  // the street and its houses
  'door.entry': { file: 'door', late: LAZY },
  'bike.bell': { file: 'bike-bell', group: 'traffic', level: 72, ref: 3, jitter: [0.05, 2] },
  'suitcase.pass': { file: 'suitcase', group: 'ambience', level: 62, ref: 3, jitter: [0.07, 2], late: LAZY },
  'snow.shovel': { file: 'shovel', group: 'ambience', level: 66, ref: 3, street: true, jitter: [0.05, 2], late: LAZY },
  'cafe.crockery': { file: 'crockery', group: 'ambience', level: 58, ref: 3, jitter: [0.06, 4], late: LAZY },
  'bottle.bank': { file: 'bottles', group: 'ambience', level: 78, ref: 5, street: true, jitter: [0.04, 2], late: LAZY },
  'crossing.signal': { file: 'crossing', group: 'traffic', level: 55, ref: 3, loop: true, maxDistance: 60 },
  playground: { file: 'playground', group: 'ambience', level: 60, ref: 15, loop: true, wide: 0.4, maxDistance: 150 },
  'metro.hall': { file: 'metro-hall', group: 'ambience', level: 64, ref: 6, loop: true, wide: 0.5, maxDistance: 60, cal: 4 },
  // (from a window of the same yard: the walls that shut out the street do not shut it out)
  'window.piano': music('music-piano', 62, { ref: 5, street: false }),
  'window.radio': { files: RADIO, create: radio, group: 'ambience', level: 56, ref: 5, loop: true, maxDistance: 60, late: LAZY },

  // bells: the chimes of the Peter and Paul tower stay synthesised, they are tuned notes
  'bell.big': { file: 'bell-big', jitter: [0.004, 1.5] },
  'bell.middle': { file: 'bell-middle', jitter: [0.004, 1.5] },
  'bell.small': { file: 'bell-small', jitter: [0.004, 1.5] },
  'bells.trezvon': { files: ['bell-peal'], create: peal, late: 8 },

  // street musicians
  'busker.guitar': music('music-guitar', 68, { cal: 4 }),
  'busker.violin': music('music-violin', 74),
  'busker.sax': music('music-sax', 80),
  'busker.accordion': music('music-accordion', 76),
  'busker.flute': music('music-flute', 72),
  'busker.brass': music('music-brass', 84, { maxDistance: 250 }),
  'busker.band': music('music-band', 84, { maxDistance: 250, cal: 3 }),
};
