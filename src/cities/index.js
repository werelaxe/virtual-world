/**
 * The city module: everything the shared code has to know about one city and cannot read from its baked data.
 *
 * `src/cities/<id>/index.js` exports plain data and pure functions (no three.js, no system), so that workers and tests can
 * load it. Every key is optional: what a city leaves out, or a city without a module, gets the neutral rule of `NEUTRAL`.
 * Shared code never names a city, a street or a bridge; it asks the module:
 *
 * - a system has `ctx.city.mod.<key>` (set in `main.js` before the systems start), read in `init`, not per frame;
 * - pure functions that are asked by the name of a street or a bridge, on the main thread and in the workers alike, read
 *   `theCity().<key>`: the city of this page. A page holds one city, so `main.js` sets it once (`useCity`) and has every worker
 *   do the same before its first task (broadcast `city.use`, src/workers/tasks/city.js). Read it when asked, never while a
 *   module loads. Before anybody has set a city it is `NEUTRAL`; the unit tests start in Petersburg (tests/setup.js) and call
 *   `await useCity('msk')` where they want the other one.
 *
 * Big content keeps its own file and its own lazy glob (landmarks, walks, festive, salute, opening, underpasses).
 * The keys and their shapes: `docs/design/scale.md` §4.
 */
import climate from './climate.js';

const modules = import.meta.glob('./*/index.js');

const isSection = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** What holds where a city says nothing. Sections are merged key by key, everything else is replaced whole. */
export const NEUTRAL = Object.freeze({
  id: '',
  // one table for the facades, the signs, the lamps, the traffic and the people. `tierOf(name, class, e, n)`: the tier the city's
  // own list gives a street (docs/style*/street.md 2; W R A V P B C D E), undefined: its class decides. `isMain(name)`: the show
  // street. `flood(name, class, e, n)`: its fronts are floodlit, 0 not, 1 until about 01:00, 2 to sunrise. `flowOf(...)`: the row of
  // `flows` it belongs to (src/sim/traffic/clock.js), -1 by class. `complete`: `tierOf` answers for every carriageway
  streets: Object.freeze({ tierOf: () => undefined, isMain: () => false, flood: () => 0, flows: Object.freeze([]), flowOf: () => -1, complete: false }),
  // which lamp stands where (src/world/lamps/place.js); a missing `pick`, `foot`, `park` or `wall` means plain modern posts
  lamps: Object.freeze({ posts: Object.freeze([]), squares: Object.freeze([]), pick: null, foot: null, park: null, wall: null, colour: null, roofCables: Object.freeze({}) }),
  // zones, squares and scenes (src/sim/people/{demand,crowd,sites}.js); `table`: rows of people per hour that differ, `months`: factors,
  // `sunny`: factors of the north and the south pavement of the show street, `weeknight`: the evening places outside Friday and Saturday
  people: Object.freeze({ zoneOf: () => '', table: Object.freeze({}), months: null, squares: Object.freeze({}), squareLandmarks: Object.freeze({}), sites: Object.freeze({}), walkBikesOver: () => false, cycleStreet: () => false, cadets: false, sunny: null, weeknight: 0.35 }),
  // the kerbs (src/sim/traffic/parked.js): names of the termini, streets where coaches wait, posts of the patrol cars,
  // streets without a parked car, `share` of the kerb taken by tier where it differs, `lined(name)`: the share of the kerb taken on a
  // street that is lined with cars at both kerbs whatever its tier (an embankment of a canal), 0 elsewhere
  parking: Object.freeze({ terminus: /вокзал/i, coach: () => false, police: Object.freeze([]), never: () => false, share: Object.freeze({}), lined: () => 0 }),
  // rules of the ground (src/world/roads/cityGround.js) and of the planting (src/world/vegetation/gardens.js)
  ground: Object.freeze({ ground: null, plazaGlsl: '' }),
  gardens: Object.freeze({ gardens: Object.freeze([]), boulevards: Object.freeze([]), clippedRows: Object.freeze([]) }),
  // the roofs (src/world/roofMaterial.js): `gildSky`, how much of the sky's own colour gilding mirrors, 1 all of it
  roofs: Object.freeze({ gildSky: 1 }),
  climate,
  // the world beyond the data (src/world/far/outer.js); `label`: what is left of it at density 0
  outer: Object.freeze({ label: 'земля', sea: null, lands: Object.freeze([]), rivers: Object.freeze([]), districts: Object.freeze([]), rise: null, needle: null }),
  // how an address is written: the parts of a house in words, and the city's own name in front of what is searched
  address: Object.freeze({ long: false, self: null }),
  // days with a night that is not dark, [first, last]; `null`: none
  whiteNights: null,
  days: Object.freeze([
    Object.freeze({ label: 'Лето', text: '22 июня', month: 6, day: 22 }),
    Object.freeze({ label: 'Новый год', text: '31 декабря, 23:50', month: 12, day: 31, hour: 23 + 50 / 60 }),
    Object.freeze({ label: 'Золотая осень', text: '5 октября', month: 10, day: 5 }),
    Object.freeze({ label: 'Зимнее солнцестояние', text: '21 декабря', month: 12, day: 21 }),
    Object.freeze({ label: 'Весна', text: '20 апреля', month: 4, day: 20 }),
  ]),
  sounds: Object.freeze({ voices: false, gun: null, touts: Object.freeze([]), chimes: null, towers: Object.freeze([]), easterDay: 102, river: null, horns: null, guitar: null, main: null }),
  birds: Object.freeze({ gun: null, feeding: Object.freeze([]), roosts: Object.freeze([]), mandarin: null, gulls: Object.freeze({ share: 0.3, days: null, roofs: false }), crows: 1, swifts: Object.freeze([138, 222]) }),
  animals: null,
  bridges: Object.freeze({ named: Object.freeze({}), whole: Object.freeze({}), river: () => false, draw: null }),
  banks: Object.freeze({ classify: null, beach: null, ownCorners: Object.freeze(new Set()), stone: Object.freeze({ canal: 0x9d9187, river: 0xa98d83, bridge: 0xa8938b }) }),
  ice: null,
  boats: null,
  carriages: null,
  transit: Object.freeze({
    modes: null,
    share: (m) => (m.retro ? 0 : 1),
    livery: null,
    routeLamps: false,
    whiteBoards: 0,
    electricWhine: false,
    plate: Object.freeze([7, 7, 7]),
    slogan: '',
    service: Object.freeze([0.3, 0.1, 0, 0, 0, 0.3, 0.7, 0.9, 1, 1, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.9, 1, 1, 0.9, 0.7, 0.6, 0.5, 0.4]),
    headway: () => [8, 12],
    cap: Object.freeze({ road: 50, tram: 14 }),
  }),
  scooter: Object.freeze({ season: Object.freeze([121, 304]), limit: 20, zones: null, texts: Object.freeze({ season: 'с мая по октябрь', place: 'В городе', slow: 'В парках' }) }),
  plates: Object.freeze({ regions: Object.freeze(['77']) }),
  // what hangs on the walls (src/world/signage/place.js): plain white district plates, trades by their words, no chains
  signage: Object.freeze({
    plate: () => 'D',
    cornerPlate: () => 'D',
    sidePlate: (type) => type,
    plateY: 0,
    parts: null,
    words: null,
    chains: Object.freeze({}),
    oldTrades: null,
    lit: Object.freeze({}),
    litElse: 0.65,
    inscription: Object.freeze([]),
    stair: 'Подъезд',
    metro: 'box',
  }),
});

/**
 * @param {Object|null|undefined} own the default export of a city's `index.js`
 * @returns {Object} `own` over `NEUTRAL`, frozen
 */
export function withNeutral(own) {
  const out = { ...NEUTRAL };
  for (const key of Object.keys(own || {})) {
    out[key] = isSection(own[key]) && isSection(NEUTRAL[key]) ? Object.freeze({ ...NEUTRAL[key], ...own[key] }) : own[key];
  }
  return Object.freeze(out);
}

const loaded = new Map();

/**
 * The module of a city, merged over the neutral rules. A city without one (freshly baked, or the test city) gets the neutral rules alone.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export function cityModule(id) {
  if (!loaded.has(id)) {
    const load = modules[`./${id}/index.js`];
    loaded.set(id, load ? load().then((m) => withNeutral(m.default)) : Promise.resolve(withNeutral({ id })));
  }
  return loaded.get(id);
}

let now = NEUTRAL;

/** The module of the city this page (this worker) shows: `NEUTRAL` until `useCity` was called. @returns {Object} */
export const theCity = () => now;

/**
 * Make a city the one this thread shows (once per page, before the systems start).
 * @param {string} id
 * @returns {Promise<Object>} its module
 */
export async function useCity(id) {
  now = await cityModule(id);
  return now;
}
