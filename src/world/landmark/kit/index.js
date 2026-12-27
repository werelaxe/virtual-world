/**
 * The landmark kit in one object. A model's `build(k, env)` receives it as `k`:
 *
 * ```js
 * export function build(k, env) {
 *   const g = k.geo(env);              // a Geo for the level being built
 *   g.mat(k.M.granitePink);
 *   g.stylobate({ w: 12, d: 8, n: 3 });
 *   g.portico({ ... });
 *   return g;
 * }
 * ```
 * Every kit function exists twice: as `k.name(g, options)` and as a method `g.name(options)`.
 * DOM-free: runs in workers and in node.
 */
import { Geo, LODS, ringArea2 } from './geo.js';
import * as solids from './solids.js';
import * as orders from './orders.js';
import * as openings from './openings.js';
import * as facades from './facade.js';
import * as domes from './domes.js';
import * as sculpture from './sculpture.js';
import * as texts from './text.js';
import * as photos from './photo.js';
import * as mats from '../mats.js';

const FUNCS = {
  // solids
  box: solids.box, wedge: solids.wedge, prism: solids.prism, extrude: solids.extrude, lathe: solids.lathe, cyl: solids.cyl,
  ball: solids.ball, capsule: solids.capsule, torus: solids.torus, tube: solids.tube, sweep: solids.sweep, sweepV: solids.sweepV,
  loft: solids.loft, stairs: solids.stairs, stylobate: solids.stylobate, arch: solids.arch, wallOpenings: solids.wallOpenings,
  vault: solids.vault, niche: solids.niche,
  // orders
  column: orders.column, pilaster: orders.pilaster, entablature: orders.entablature, pediment: orders.pediment,
  colonnade: orders.colonnade, portico: orders.portico, arcade: orders.arcade, balustrade: orders.balustrade,
  // openings
  window: openings.win, door: openings.door, oculus: openings.oculus,
  // facades
  facade: facades.facade, wall: facades.wall, roof: facades.roof,
  // domes and spires
  dome: domes.dome, drum: domes.drum, cross: domes.cross, ship: domes.ship, finial: domes.finial, spire: domes.spire,
  lantern: domes.lantern, tentRoof: domes.tentRoof, kokoshnik: domes.kokoshnik, kokoshnikRing: domes.kokoshnikRing,
  // sculpture
  figure: sculpture.figure, wings: sculpture.wings, horse: sculpture.horse, rider: sculpture.rider, lion: sculpture.lion,
  sphinx: sculpture.sphinx, griffin: sculpture.griffin, eagle: sculpture.eagle, vase: sculpture.vase, wreath: sculpture.wreath,
  garland: sculpture.garland, trophy: sculpture.trophy, quadriga: sculpture.quadriga, relief: sculpture.relief,
  bust: sculpture.bust,
  // text
  text: texts.text, plaque: texts.plaque, clock: texts.clock,
  // photo surfaces
  photo: photos.photo,
};

let installed = false;
function install() {
  if (installed) return;
  installed = true;
  for (const name in FUNCS) {
    const fn = FUNCS[name];
    if (name in Geo.prototype) throw new Error(`landmark kit: Geo already has "${name}"`);
    Object.defineProperty(Geo.prototype, name, {
      value(...args) {
        return fn(this, ...args);
      },
      writable: true,
      configurable: true,
    });
  }
}

/**
 * The kit object handed to `build(k, env)`.
 * @typedef {typeof FUNCS & {
 *   Geo: typeof Geo, geo: (env?: Object) => Geo, M: typeof mats.M, mat: typeof mats.mat, KIND: typeof mats.KIND,
 *   PATTERN: typeof mats.PATTERN, hex: typeof mats.hex, mix: typeof mats.mix, withPattern: typeof mats.withPattern,
 *   tint: typeof mats.tint, ORDERS: typeof orders.ORDERS, POSES: typeof sculpture.POSES,
 *   HORSE_POSES: typeof sculpture.HORSE_POSES, profiles: typeof solids.profiles
 * }} Kit
 */

/** @returns {Kit} */
export function createKit() {
  install();
  return {
    ...FUNCS,
    Geo,
    LODS,
    /** A new `Geo` for the level and quality of `env` (pass the `env` of `build`). */
    geo: (env = {}) => new Geo({ lod: env.lod, quality: env.quality, seed: env.seed }),
    M: mats.M,
    mat: mats.mat,
    KIND: mats.KIND,
    PATTERN: mats.PATTERN,
    hex: mats.hex,
    mix: mats.mix,
    withPattern: mats.withPattern,
    tint: mats.tint,
    ORDERS: orders.ORDERS,
    POSES: sculpture.POSES,
    HORSE_POSES: sculpture.HORSE_POSES,
    profiles: solids.profiles,
    entasis: orders.entasis,
    eachSegment: orders.eachSegment,
    arcPath: orders.arcPath,
    archPoints: solids.archPoints,
    openingOutline: solids.openingOutline,
    domeProfile: domes.domeProfile,
    kokoshnikOutline: domes.kokoshnikOutline,
    offsetPath: facades.offsetPath,
    planLine: facades.planLine,
    rectPath: facades.rectPath,
    ringArea2,
  };
}

export { Geo, LODS };
