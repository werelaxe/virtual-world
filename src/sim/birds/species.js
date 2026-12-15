/**
 * The birds of the city: species table, plumage variants ("looks") and the rules for who is out when.
 *
 * Numbers are those of `docs/style/life.md` §7.1 (sizes, speeds, colours: field-guide values; places, group
 * sizes and reactions: the author's estimates there). Pure data and pure functions, no three.js: unit tested
 * in node and safe in workers.
 */

/** Floats per bird in the renderer's instance buffers (see render.js). */
export const STRIDE = 16;

/**
 * The noon gun per city (life.md 11.5): where it fires. Every pigeon flock, and gulls and crows on perches,
 * within `range` metres take off when the sound arrives (12:00:00 + distance / 340 s).
 */
export const NOON_GUN = Object.freeze({
  spb: Object.freeze({ lat: 59.9488, lon: 30.317, range: 1500 }),
});

/**
 * Feeding spots by monuments that the tile data does not carry as `memorial` props because they are hand-built
 * landmarks (life.md 7.1: pigeons gather "around every memorial statue", "80–200 on big squares"). Each one is
 * a pigeon group like those of the tiles: centre, radius of its patch (metres), number of birds at full density.
 */
export const FEEDING = Object.freeze({
  spb: Object.freeze([
    // Palace Square: south-east of the Alexander Column, between the column and the arch of the General Staff
    Object.freeze({ lat: 59.93889, lon: 30.31599, r: 8, n: 40 }),
  ]),
});

/**
 * Winter roosts of the crows (life.md 7.1: "from October to March they gather at dusk, wheeling and calling for
 * 20–30 min before dropping into park trees"): the densest stands of tall trees of the big gardens, found in the
 * baked props with tools/dump_area.py (mean tree height 17–20 m). `r` radius of the wheeling flock, metres.
 */
export const ROOSTS = Object.freeze({
  spb: Object.freeze([
    Object.freeze({ lat: 59.944, lon: 30.3357, r: 70 }), // Летний сад
    Object.freeze({ lat: 59.94, lon: 30.3335, r: 60 }), // Михайловский сад
    Object.freeze({ lat: 59.9455, lon: 30.3722, r: 70 }), // Таврический сад
    Object.freeze({ lat: 59.936, lon: 30.3065, r: 50 }), // Александровский сад
  ]),
});

/**
 * The easter egg with a source (life.md 7.1, [S:DPB]): one mandarin drake among the mallards of the Лебяжья
 * канавка. A point on the canal (checked in the baked water, which names it) and a pattern for the water's name.
 */
export const MANDARIN = Object.freeze({
  spb: Object.freeze({ lat: 59.9449, lon: 30.3333, water: /Лебяжья/ }),
});

/** Speed of sound, m/s. */
export const SOUND_SPEED = 340;

/** Species ids (index into `SPECIES`). */
export const SP = Object.freeze({
  PIGEON: 0,
  CROW: 1,
  JACKDAW: 2,
  SPARROW: 3,
  TIT: 4,
  SWIFT: 5,
  GULL_BH: 6,
  GULL_COMMON: 7,
  GULL_HERRING: 8,
  MALLARD: 9,
});

/** Mesh families: one detailed model (and one draw call) per family. */
export const FAMILIES = Object.freeze(['pigeon', 'gull', 'crow', 'small', 'duck']);

/**
 * @typedef {Object} Species
 * @property {string} key
 * @property {string} name Russian name (for debug output and UI hints)
 * @property {string|null} family mesh family, null for species that are only ever drawn as the far model
 * @property {number} length bill to tail, metres
 * @property {number} span wingspan, metres
 * @property {[number, number]} walk walking / hopping / swimming speed, m/s
 * @property {[number, number]} fly cruising air speed, m/s
 * @property {number} flapHz wing beats per second in level flight
 * @property {number} glide 0 flaps all the time .. 1 mostly glides
 * @property {[number, number]} flush distance at which it takes off from a walking person, metres
 * @property {[number, number]} flushRun the same for a runner
 * @property {number} aside distance at which it starts to walk away, metres
 * @property {number} cap share of the hard cap this species may take (guards the budget)
 */

/** @type {ReadonlyArray<Species>} */
export const SPECIES = Object.freeze([
  { key: 'pigeon', name: 'сизый голубь', family: 'pigeon', length: 0.32, span: 0.65, walk: [0.2, 0.4], fly: [12, 18], flapHz: 6.5, glide: 0.25, flush: [1.0, 2.5], flushRun: [4, 6], aside: 2.8 },
  { key: 'crow', name: 'серая ворона', family: 'crow', length: 0.5, span: 1.0, walk: [0.4, 0.6], fly: [10, 14], flapHz: 3.5, glide: 0.15, flush: [3.0, 4.0], flushRun: [7, 10], aside: 7 },
  { key: 'jackdaw', name: 'галка', family: 'crow', length: 0.33, span: 0.7, walk: [0.4, 0.6], fly: [12, 15], flapHz: 4.8, glide: 0.3, flush: [5, 7], flushRun: [9, 12], aside: 9 },
  { key: 'sparrow', name: 'воробей', family: 'small', length: 0.15, span: 0.23, walk: [0.3, 0.5], fly: [8, 11], flapHz: 14, glide: 0, flush: [1.5, 3.0], flushRun: [4, 6], aside: 3.5 },
  { key: 'tit', name: 'синица', family: 'small', length: 0.14, span: 0.24, walk: [0.2, 0.4], fly: [7, 10], flapHz: 13, glide: 0, flush: [1.2, 2.5], flushRun: [3, 5], aside: 3 },
  { key: 'swift', name: 'стриж', family: null, length: 0.17, span: 0.45, walk: [0, 0], fly: [15, 25], flapHz: 8, glide: 0.6, flush: [0, 0], flushRun: [0, 0], aside: 0 },
  { key: 'gull_bh', name: 'озёрная чайка', family: 'gull', length: 0.38, span: 1.0, walk: [0.3, 0.5], fly: [9, 13], flapHz: 3.6, glide: 0.55, flush: [2, 3], flushRun: [5, 7], aside: 4 },
  { key: 'gull_common', name: 'сизая чайка', family: 'gull', length: 0.43, span: 1.15, walk: [0.3, 0.5], fly: [9, 13], flapHz: 3.3, glide: 0.6, flush: [4, 6], flushRun: [8, 10], aside: 7 },
  { key: 'gull_herring', name: 'серебристая чайка', family: 'gull', length: 0.6, span: 1.4, walk: [0.3, 0.5], fly: [9, 14], flapHz: 2.8, glide: 0.75, flush: [3, 5], flushRun: [6, 9], aside: 6 },
  { key: 'mallard', name: 'кряква', family: 'duck', length: 0.56, span: 0.9, walk: [0.3, 0.6], fly: [18, 22], flapHz: 6, glide: 0, flush: [0, 0], flushRun: [0, 0], aside: 0 },
]);

/**
 * Reference length of each family's detailed model, metres: a look's `scale` is its species length divided
 * by this.
 */
export const FAMILY_LENGTH = Object.freeze({ pigeon: 0.32, gull: 0.6, crow: 0.5, small: 0.15, duck: 0.56 });

/**
 * @typedef {Object} Look
 * @property {string} key
 * @property {number} sp species id
 * @property {string|null} family mesh family (null: far model only)
 * @property {number} variant palette row inside the family
 * @property {number} scale size relative to the family model
 * @property {[string, string, string, string]} far colours of the far model: body, head, wing, wing tip
 * @property {number} aspect half span divided by body length (far model)
 * @property {number} sweep how far the wing tip is swept back, in body lengths (far model)
 * @property {number} chord wing chord in body lengths (far model)
 * @property {number} stance body tilt when standing, radians (far model)
 * @property {number} stand height of the body centre above the feet when standing, in body lengths (far model)
 */

/** Look ids. The order is the row order of the far model's uniform arrays: append only. */
export const LOOK = Object.freeze({
  PIGEON_BLUE: 0,
  PIGEON_CHEQUER: 1,
  PIGEON_DARK: 2,
  PIGEON_RED: 3,
  PIGEON_PIED: 4,
  CROW: 5,
  JACKDAW: 6,
  SPARROW_M: 7,
  SPARROW_F: 8,
  SPARROW_TREE: 9,
  TIT_GREAT: 10,
  TIT_BLUE: 11,
  SWIFT: 12,
  GULL_BH_SUMMER: 13,
  GULL_BH_WINTER: 14,
  GULL_COMMON: 15,
  GULL_HERRING: 16,
  GULL_HERRING_YOUNG: 17,
  DRAKE: 18,
  DUCK: 19,
  DRAKE_ECLIPSE: 20,
  DUCKLING: 21,
  MANDARIN: 22,
});

const look = (key, sp, variant, far, shape = {}) => {
  const s = SPECIES[sp];
  return Object.freeze({
    key,
    sp,
    family: s.family,
    variant,
    scale: (s.family ? s.length / FAMILY_LENGTH[s.family] : 1) * (shape.size || 1),
    far,
    aspect: shape.aspect !== undefined ? shape.aspect : (s.span * 0.5) / s.length,
    sweep: shape.sweep !== undefined ? shape.sweep : 0.25,
    chord: shape.chord !== undefined ? shape.chord : 0.36,
    stance: shape.stance !== undefined ? shape.stance : 0.4,
    stand: shape.stand !== undefined ? shape.stand : 0.36,
    length: s.length * (shape.size || 1),
  });
};

const PIGEON_SHAPE = { sweep: 0.3, chord: 0.38, stance: 0.5, stand: 0.36 };
const CROW_SHAPE = { sweep: 0.12, chord: 0.42, stance: 0.38, stand: 0.36 };
const SMALL_SHAPE = { sweep: 0.15, chord: 0.4, stance: 0.6, stand: 0.36 };
const GULL_SHAPE = { sweep: 0.42, chord: 0.27, stance: 0.2, stand: 0.36 };
const DUCK_SHAPE = { sweep: 0.3, chord: 0.3, stance: 0.05, stand: 0.08 };

/** @type {ReadonlyArray<Look>} */
export const LOOKS = Object.freeze([
  look('pigeon_blue', SP.PIGEON, 0, ['#7F8791', '#4F5661', '#A3ABB5', '#3d4148'], PIGEON_SHAPE),
  look('pigeon_chequer', SP.PIGEON, 1, ['#757c86', '#4a505a', '#666d76', '#33363c'], PIGEON_SHAPE),
  look('pigeon_dark', SP.PIGEON, 2, ['#2e3036', '#25272c', '#2c2e33', '#1c1d20'], PIGEON_SHAPE),
  look('pigeon_red', SP.PIGEON, 3, ['#8a5a45', '#7a4a3a', '#c9b9ad', '#a88f80'], PIGEON_SHAPE),
  look('pigeon_pied', SP.PIGEON, 4, ['#9aa0a8', '#d9d8d4', '#cfd2d6', '#e6e6e2'], PIGEON_SHAPE),
  look('crow', SP.CROW, 0, ['#9A9C9F', '#141517', '#17181b', '#141517'], CROW_SHAPE),
  look('jackdaw', SP.JACKDAW, 1, ['#2a2b2f', '#3a3c41', '#1c1d21', '#17181b'], CROW_SHAPE),
  look('sparrow_m', SP.SPARROW, 0, ['#9c8a70', '#6f6558', '#7a5a3c', '#5d4a38'], SMALL_SHAPE),
  look('sparrow_f', SP.SPARROW, 1, ['#a69680', '#8f7f66', '#86694a', '#665340'], SMALL_SHAPE),
  look('sparrow_tree', SP.SPARROW, 2, ['#a39078', '#7a4426', '#7a5a3c', '#5d4a38'], SMALL_SHAPE),
  look('tit_great', SP.TIT, 3, ['#cdbd45', '#15171c', '#5f7387', '#44566a'], SMALL_SHAPE),
  look('tit_blue', SP.TIT, 4, ['#d4c853', '#3d6fb0', '#3f6aa5', '#35598c'], { ...SMALL_SHAPE, size: 0.85 }),
  look('swift', SP.SWIFT, 0, ['#2b2622', '#2b2622', '#2b2622', '#231f1c'], { sweep: 0.95, chord: 0.2, stance: 0, stand: 0.2 }),
  look('gull_bh_summer', SP.GULL_BH, 3, ['#F1F1EE', '#4a3328', '#C9CED4', '#1B1C1E'], GULL_SHAPE),
  look('gull_bh_winter', SP.GULL_BH, 4, ['#F1F1EE', '#e9e9e6', '#C9CED4', '#1B1C1E'], GULL_SHAPE),
  look('gull_common', SP.GULL_COMMON, 2, ['#F1F1EE', '#eeeeea', '#A9B0B8', '#1B1C1E'], GULL_SHAPE),
  look('gull_herring', SP.GULL_HERRING, 0, ['#F1F1EE', '#f0f0ec', '#B4BAC1', '#1B1C1E'], GULL_SHAPE),
  look('gull_herring_young', SP.GULL_HERRING, 1, ['#8B7B68', '#a39683', '#7d6e5c', '#3a322b'], GULL_SHAPE),
  look('drake', SP.MALLARD, 0, ['#B9B9B4', '#1F5A3A', '#8a8580', '#4a4640'], DUCK_SHAPE),
  look('duck', SP.MALLARD, 1, ['#7A6248', '#8a7256', '#6f5a43', '#4a3e30'], DUCK_SHAPE),
  look('drake_eclipse', SP.MALLARD, 2, ['#7A6248', '#6f5c46', '#6f5a43', '#4a3e30'], DUCK_SHAPE),
  look('duckling', SP.MALLARD, 3, ['#a8914c', '#b39b52', '#4f3f2b', '#4f3f2b'], { ...DUCK_SHAPE, size: 0.3 }),
  look('mandarin', SP.MALLARD, 4, ['#c9954a', '#c8702a', '#d98a2f', '#3a3a52'], { ...DUCK_SHAPE, size: 0.8 }),
]);

/* ------------------------------------------------------------------------------------------- calendar */

/**
 * True when `day` lies in the inclusive range, which may wrap over the new year.
 * @param {number} day 1..365 @param {number} from @param {number} to
 */
export function inSeason(day, from, to) {
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Day-of-year marks used below (non-leap year). */
export const DAYS = Object.freeze({
  SWIFT_FROM: 135, // 15 May
  SWIFT_TO: 227, // 15 August
  BH_GULL_FROM: 91, // April
  BH_GULL_TO: 304, // October
  BH_HOOD_FROM: 91, // chocolate hood April..July
  BH_HOOD_TO: 212,
  DUCKLINGS_FROM: 145, // late May
  DUCKLINGS_TO: 212, // July
  ECLIPSE_FROM: 182, // drakes look like ducks in July and August
  ECLIPSE_TO: 243,
  TITS_FROM: 274, // most visible October..April
  TITS_TO: 120,
  ROOST_FROM: 274, // crows gather at dusk October..March
  ROOST_TO: 90,
  ICE_FROM: 335, // canals frozen 1 December..15 March (life.md §2.1, §8.6)
  ICE_TO: 74,
});

/**
 * @typedef {Object} Conditions
 * @property {number} day day of the year, 1..365
 * @property {number} hour local clock, 0..24
 * @property {number} sunAlt sun altitude, degrees
 * @property {number} [rain] 0..1
 * @property {number} [snow] 0..1
 * @property {number} [wind] m/s
 */

/**
 * @typedef {Object} Presence
 * Share of each population that is out, 0..1 (multiplies the real numbers of §7.1 and the density setting).
 * @property {number} light 0 at night .. 1 by day (civil dawn to dusk)
 * @property {number} pigeonGround pigeons foraging on the ground
 * @property {number} pigeonLedge pigeons sitting on cornices (all of them at night and in rain)
 * @property {number} pigeonAir flocks circling far away
 * @property {number} crowGround @property {number} crowPerch
 * @property {number} crowRoost the wheeling flocks of winter dusk
 * @property {number} jackdaw
 * @property {number} sparrow @property {number} tit
 * @property {number} swift @property {number} swiftLow 1: racing at roof height, 0: high over the city
 * @property {number} gullBh @property {number} gullCommon @property {number} gullHerring gulls in the air
 * @property {number} gullPerch gulls standing on parapets, lamps, roofs
 * @property {number} gullRaft gulls sitting on the big water (the night roost on the Neva, or riding out rain)
 * @property {number} duck ducks on the water
 * @property {number} asleep 0..1: birds that are present sit still (night, hard rain)
 * @property {boolean} hood black-headed gulls wear the chocolate hood
 * @property {boolean} ducklings @property {boolean} eclipse @property {boolean} ice
 */

/**
 * Who is out under the given conditions.
 * @param {Conditions} c
 * @param {Presence} [out]
 * @returns {Presence}
 */
export function presence(c, out = /** @type {any} */ ({})) {
  const day = c.day;
  const rain = Math.min(1, Math.max(0, c.rain || 0));
  const snow = Math.min(1, Math.max(0, c.snow || 0));
  const wind = c.wind || 0;
  // Civil twilight: the sun 6 degrees below the horizon. Birds wake a little before it and settle a little after.
  const light = smooth(-7.5, -4, c.sunAlt);
  const dry = 1 - 0.85 * rain;
  const calm = 1 - 0.5 * smooth(8, 14, wind);
  const snowing = 1 - 0.5 * snow;

  out.light = light;
  out.pigeonGround = light * dry * calm * snowing;
  out.pigeonLedge = 0.45 + 0.55 * (1 - out.pigeonGround);
  out.pigeonAir = light * (1 - rain) * calm;
  out.crowGround = light * (1 - 0.6 * rain);
  out.crowPerch = 0.6 + 0.4 * (1 - out.crowGround);
  // Life.md 7.1: they wheel for 20-30 min before dropping into the trees. In December the sun sinks about
  // 4.5 degrees an hour at sunset, so the window from 0 to -3.5 degrees gives a flock 30-45 min, its gathering
  // included.
  const dusk = smooth(-3.5, -2.5, c.sunAlt) * (1 - smooth(-1, 0, c.sunAlt));
  out.crowRoost = inSeason(day, DAYS.ROOST_FROM, DAYS.ROOST_TO) && c.hour > 12 ? dusk * (1 - 0.5 * rain) : 0;
  out.jackdaw = light * (1 - 0.6 * rain);
  out.sparrow = light * (1 - 0.7 * rain) * snowing;
  out.tit = light * (1 - 0.6 * rain) * (inSeason(day, DAYS.TITS_FROM, DAYS.TITS_TO) ? 1 : 0.35);
  const swifts = inSeason(day, DAYS.SWIFT_FROM, DAYS.SWIFT_TO) ? 1 : 0;
  out.swift = swifts * light * (1 - rain);
  // Dawn, and from two hours before sunset: low over the roofs. The sun is then below about 12 degrees.
  out.swiftLow = 1 - smooth(10, 16, c.sunAlt);
  // Gulls fly through the white nights; in real darkness they sit on the water. Rain grounds about half of
  // them; on the big water they ride it out in a raft (estimate).
  const gullLight = smooth(-12, -5, c.sunAlt);
  const gullWx = 1 - 0.5 * rain;
  out.gullBh = (inSeason(day, DAYS.BH_GULL_FROM, DAYS.BH_GULL_TO) ? 1 : 0.15) * gullLight * gullWx;
  out.gullCommon = gullLight * gullWx;
  out.ice = inSeason(day, DAYS.ICE_FROM, DAYS.ICE_TO);
  out.gullHerring = (out.ice ? 0.6 : 1) * gullLight * gullWx;
  out.gullPerch = 0.35 + 0.65 * gullLight;
  out.gullRaft = Math.max(1 - gullLight, 0.5 * rain) * (out.ice ? 0.3 : 1);
  out.duck = out.ice ? 0.5 : 1;
  out.asleep = Math.max(1 - light, smooth(0.6, 0.9, rain) * 0.6);
  out.hood = inSeason(day, DAYS.BH_HOOD_FROM, DAYS.BH_HOOD_TO);
  out.ducklings = inSeason(day, DAYS.DUCKLINGS_FROM, DAYS.DUCKLINGS_TO);
  out.eclipse = inSeason(day, DAYS.ECLIPSE_FROM, DAYS.ECLIPSE_TO);
  return out;
}

/* --------------------------------------------------------------------------------------------- looks */

const PIGEON_MORPHS = [LOOK.PIGEON_BLUE, LOOK.PIGEON_CHEQUER, LOOK.PIGEON_DARK, LOOK.PIGEON_RED, LOOK.PIGEON_PIED];
const PIGEON_SHARES = [0.4, 0.3, 0.15, 0.05, 0.1];

/**
 * The plumage of one bird.
 * @param {number} sp species id
 * @param {number} u uniform random number in [0, 1) of this bird
 * @param {{hood?: boolean, eclipse?: boolean}} [season] from `presence`
 * @returns {number} look id
 */
export function pickLook(sp, u, season) {
  switch (sp) {
    case SP.PIGEON: {
      let x = u;
      for (let k = 0; k < PIGEON_MORPHS.length; k++) {
        x -= PIGEON_SHARES[k];
        if (x < 0) return PIGEON_MORPHS[k];
      }
      return LOOK.PIGEON_BLUE;
    }
    case SP.CROW:
      return LOOK.CROW;
    case SP.JACKDAW:
      return LOOK.JACKDAW;
    case SP.SPARROW:
      return u < 0.4 ? LOOK.SPARROW_M : u < 0.8 ? LOOK.SPARROW_F : LOOK.SPARROW_TREE;
    case SP.TIT:
      return u < 0.65 ? LOOK.TIT_GREAT : LOOK.TIT_BLUE;
    case SP.SWIFT:
      return LOOK.SWIFT;
    case SP.GULL_BH:
      return season && season.hood ? LOOK.GULL_BH_SUMMER : LOOK.GULL_BH_WINTER;
    case SP.GULL_COMMON:
      return LOOK.GULL_COMMON;
    case SP.GULL_HERRING:
      // One in three is a mottled brown young bird.
      return u < 1 / 3 ? LOOK.GULL_HERRING_YOUNG : LOOK.GULL_HERRING;
    case SP.MALLARD:
      if (u < 0.55) return season && season.eclipse ? LOOK.DRAKE_ECLIPSE : LOOK.DRAKE;
      return LOOK.DUCK;
    default:
      return LOOK.PIGEON_BLUE;
  }
}

/**
 * Parse `#rrggbb` to linear RGB (the palettes are written in sRGB, shaders work in linear).
 * @param {string} hex
 * @param {number[]|Float32Array} [out] @param {number} [o] offset
 * @returns {number[]|Float32Array}
 */
export function hexToLinear(hex, out = [0, 0, 0], o = 0) {
  const v = parseInt(hex.slice(1), 16);
  for (let k = 0; k < 3; k++) {
    const c = ((v >> (16 - 8 * k)) & 255) / 255;
    out[o + k] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  return out;
}
