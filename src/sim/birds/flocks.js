/**
 * The birds near the player: groups bound to the places of the tile data (sites.js), each with its own
 * behaviour, simulated while the player is near and drawn through the renderer's instance buffers.
 *
 * - Pigeons forage on squares, by monuments, benches and bins: they walk with a head bob and peck, walk aside
 *   at 2-3 m, and the flock flushes at 1-2.5 m from a walker (4-6 m from a runner) with a clatter, wheels round
 *   the block for 20-40 s on a circuit above the roofs and lands again: 60 % where they were, 40 % on the
 *   nearest roofline, from where they come down later. Rows of pigeons sit on the cornices of street fronts.
 * - Hooded crows and jackdaws walk on lawns with a rolling stride, walk away at 5-8 m and fly up to the tops of
 *   the nearest tall trees when pressed; single crows sit on tree tops.
 * - Sparrows hop by bushes and cafe tables and flush into the bush as one cloud, back within half a minute.
 * - Tits flit about the crowns of park trees.
 * - Gulls soar over every water body, drifting with the wind and following boats; single gulls stand on the
 *   parapets and railings of the embankments, drop off at 2-5 m and glide away; at night the herring gulls
 *   sit on the Neva.
 * - Mallards paddle along the banks, dabble, sleep by the landings, and swim up to anyone who stops at the
 *   railing; a duck leads her ducklings in early summer.
 *
 * The number of birds of every group follows the site's real count x the density setting x who is out at this
 * hour, season and weather (species.js `presence`). A group changes its number by sending birds away or
 * letting them fly in from out of sight, never by making them appear or vanish where the player can see.
 *
 * No three.js, no DOM: everything the birds need from the world comes through a `BirdWorld`, so the whole
 * simulation runs in unit tests.
 */
import { SP, SPECIES, LOOK, LOOKS, STRIDE, pickLook } from './species.js';
import { KIND } from './sites.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { FM, startOrbit, flightPoint, landOrbit, startCurve, curveAt, attitude, orbitPoint } from './flight.js';

/**
 * What the birds ask the world.
 * @typedef {Object} BirdWorld
 * @property {(x: number, z: number, yRef: number) => number} ground surface at or below `yRef` (ground, deck)
 * @property {(x: number, z: number) => number} top topmost surface (roofs where they are known)
 * @property {(x: number, z: number) => boolean} isWater
 * @property {(x: number, z: number) => number} waterY height of the water surface (with waves when known)
 * @property {(x: number, z: number) => boolean} frozen ice that carries
 * @property {(x: number, z: number, r: number, gy: number, out: {x: number, y: number, z: number}) => boolean} rail
 *   top of the nearest parapet or railing within `r` of a point whose ground is at `gy`
 */

/**
 * Who the birds fear.
 * @typedef {Object} Threat
 * @property {number} x @property {number} y @property {number} z feet of a walker, eye of a flyer
 * @property {number} speed m/s
 * @property {boolean} flying
 * @property {number} still seconds the player has not moved
 */

/** Bird states. */
export const ST = Object.freeze({ GROUND: 0, PERCH: 1, FLY: 2, SWIM: 3, HIDDEN: 4, GONE: 5 });

/** What a flight ends in (`Bird.next`). */
const NX = { GROUND: 0, PERCH: 1, SWIM: 3, HIDDEN: 4, REMOVE: 5, ORBIT: 6 };

/** Height of the body centre above the feet when standing, per family, metres at the family's reference size. */
export const LIFT = Object.freeze({ pigeon: 0.09, gull: 0.18, crow: 0.142, small: 0.043, duck: 0.035 });

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wrap = (a) => (a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a);
const _p = { x: 0, y: 0, z: 0 };
const _q = { x: 0, y: 0, z: 0 };
const _c = { x: 0, y: 0, z: 0 };
/** Candidate circuits of `_planCircuit`. */
const _cands = Array.from({ length: 10 }, () => ({ score: 0, score2: 0, cx: 0, cz: 0, H: 0, climb: 0, th0: 0, w: 0 }));

let _serial = 0;

/** One bird. Plain numbers only; recycled through a pool. */
/** A plain object whose number fields are doubles from the start (see Bird.constructor). */
function doubles(o) {
  const t = {};
  for (const k in o) t[k] = typeof o[k] === 'number' ? 0.5 : o[k];
  for (const k in o) t[k] = o[k];
  return t;
}

export class Bird {
  constructor() {
    // V8 keeps a number field as a small integer until a fraction is first written to it, and then deprecates the
    // hidden class of every bird at once: a storm of deoptimisations, one per field, at the first take-off of a
    // session (1.2 ms a frame instead of 0.1 in tests/birds harness runs). Written once with fractions here, every
    // number field is a double from the start.
    this.reset(0.5);
    this.reset();
  }

  /** @param {number} [f] 0; the constructor's first pass writes fractions (see above) */
  reset(f = 0) {
    this.id = ++_serial;
    this.look = 0;
    this.sp = 0;
    this.fam = '';
    this.size = 1 + f;
    this.lift = 0.1 + f;
    this.state = ST.GROUND;
    this.x = f;
    this.y = f;
    this.z = f;
    this.yaw = f;
    this.pitch = f;
    this.roll = f;
    this.vx = f;
    this.vy = f;
    this.vz = f;
    this.fold = 1 + f;
    this.flap = f;
    this.cycle = f;
    this.act = f;
    this.swim = f;
    this.still = f;
    this.fade = f;
    this.fadeTo = 1 + f;
    this.phase = f;
    // walking / swimming
    this.tx = f;
    this.tz = f;
    this.spd = f;
    this.wait = f;
    this.gy = f;
    this.gT = f;
    this.u = f;
    // home: a perch, a nest tree, a place in the group
    this.hx = f;
    this.hy = f;
    this.hz = f;
    this.hyaw = f;
    this.perch = -1;
    this.timer = f;
    this.delay = f - 1;
    this.lead = -1;
    this.call = f;
    // flight (see flight.js)
    this.fm = FM.NONE;
    this.ft = f;
    this.next = NX.GROUND;
    this.speedAir = 12 + f;
    this.p0x = this.p0y = this.p0z = f;
    this.v0x = this.v0y = this.v0z = f;
    this.T1 = this.T2 = this.T3 = f;
    this.ocx = this.ocy = this.ocz = f;
    this.oR = 30 + f;
    this.ow = 0.3 + f;
    this.oth = f;
    this.oH = 20 + f;
    this.oClimb = 5 + f;
    this.odh = f;
    this.lx = this.ly = this.lz = f;
    this.ax = this.ay = this.az = f;
    this.b1x = this.b1y = this.b1z = f;
    this.b2x = this.b2y = this.b2z = f;
    this.bT = 1 + f;
    this.bEase = f;
    this.landAt = Infinity;
    this.tcx = f;
    this.tcz = f;
    this.tR = 30 + f;
    this.tH = 15 + f;
    // a route of several curves that keeps clear of the roofs (Flocks._route): legs still to fly after this one,
    // the index of the current leg, the second waypoint, the destination with its h2, the speed
    this.rl = 0;
    this.leg = 0;
    this.w2x = this.w2y = this.w2z = f;
    this.dx3 = this.dy3 = this.dz3 = f;
    this.rh2 = f;
    this.rv = 12 + f;
    return this;
  }
}

/* ------------------------------------------------------------------------------------------ the group */

/** Which species and how a site's group behaves. */
const KIND_SP = {
  [KIND.PIGEON]: SP.PIGEON,
  [KIND.LEDGE]: SP.PIGEON,
  [KIND.CROW]: SP.CROW,
  [KIND.CROW_PERCH]: SP.CROW,
  [KIND.JACKDAW]: SP.JACKDAW,
  [KIND.SPARROW]: SP.SPARROW,
  [KIND.TIT]: SP.TIT,
  [KIND.GULL_AIR]: SP.GULL_HERRING,
  [KIND.GULL_PERCH]: SP.GULL_HERRING,
  [KIND.DUCK]: SP.MALLARD,
};

/** Kinds that live in the air or over water: simulated and drawn to the sky distance. */
const AIRY = new Set([KIND.GULL_AIR]);
/** Groups that live on the ground (their centre must be open ground). */
const GROUNDED = new Set([KIND.PIGEON, KIND.CROW, KIND.SPARROW, KIND.JACKDAW]);
/** Ground groups that a passing car or tram sends up (the `vehicles` hook). */
const ROADSIDE = new Set([KIND.PIGEON, KIND.CROW, KIND.SPARROW]);

export class Group {
  /**
   * @param {import('./sites.js').Site} site
   * @param {string} tile tile key
   * @param {number} index site index in its tile
   */
  constructor(site, tile, index) {
    // the number fields that will hold fractions start as fractions (see Bird.constructor)
    this.y = this.countT = this.cool = this.flushT = this.perchT = this.noonDue = this.approach = 0.5;
    this.ax = this.az = this.vehT = this.boatT = this.x = this.z = this.r = 0.5;
    this.site = site;
    this.kind = site.kind;
    this.tile = tile;
    this.key = `${tile}:${index}`;
    this.sp = KIND_SP[site.kind];
    this.x = site.x;
    this.z = site.z;
    this.r = site.r;
    this.y = 0;
    this.yOk = false;
    this.rng = new Rng(seedFrom('birds', site.seed));
    /** Fixed fraction that makes the rounding of small counts deterministic per site. */
    this.u = this.rng.next();
    /** @type {Bird[]} */
    this.birds = [];
    this.active = false;
    this.orphan = false;
    this.airy = AIRY.has(site.kind);
    this.target = 0;
    this.countT = 0;
    this.dist = Infinity;
    this.cool = 0;
    this.flushT = -1;
    this.circ = doubles({ cx: 0, cy: 0, cz: 0, R: 40, w: 0.3, th0: 0, H: 20, climb: 5, dur: 30 });
    /** Resolved perches `x, y, z, yaw` (LEDGE, GULL_PERCH, CROW_PERCH, TIT). @type {Float32Array|null} */
    this.perches = null;
    this.perchT = 0;
    /** Nearest ledge group, the roofline the pigeons of a square fly up to. @type {Group|null} */
    this.roofline = null;
    this.noonDue = -1;
    this.callT = this.rng.range(2, 30);
    this.approach = 0;
    this.ax = 0;
    this.az = 0;
    this.ducklings = false;
    this.mandarin = false;
    /** The nearest moving vehicle, as a threat (`Flocks.vehicles`); refreshed a few times a second. */
    this.veh = null;
    this.vehT = 0;
    /** Ducks: seconds to the next look for a passing boat. */
    this.boatT = 0;
  }
}

/* ------------------------------------------------------------------------------------------ the flocks */

/**
 * @typedef {Object} DrawParams
 * @property {number} distance draw distance of birds on the ground and on perches, metres
 * @property {number} sky draw distance of birds in the air, metres
 * @property {number} full detailed models within this distance (scaled per family by size)
 * @property {number} sprite flying birds beyond this distance are two-triangle sprites
 */

export class Flocks {
  /**
   * @param {BirdWorld} world
   * @param {{sound?: (name: string, x: number, y: number, z: number, gain: number) => void}} [opts]
   */
  constructor(world, opts = {}) {
    this.world = world;
    this.sound = opts.sound || null;
    /** @type {Group[]} */
    this.groups = [];
    /** @type {Map<string, Group[]>} groups per tile key */
    this.byTile = new Map();
    /** Active groups sorted by distance to the player. @type {Group[]} */
    this.active = [];
    /** @type {Bird[]} */
    this.pool = [];
    this.density = 0.7;
    /** @type {import('./species.js').Presence|null} */
    this.pres = null;
    this.hour = 12;
    this.prevHour = 12;
    this.day = 172;
    this.wind = { x: 0, z: 0 };
    /** Seconds since start. */
    this.time = 0;
    /** @type {DrawParams} */
    this.draw = { distance: 150, sky: 600, full: 60, sprite: 200 };
    /** Noon gun: world position and range, or null. */
    this.gun = null;
    /**
     * Where the one mandarin drake of the city swims (life.md 7.1: the Лебяжья канавка): `{x, z, water}` with a
     * pattern for the name of the water, or null. It joins the duck group of that water nearest to the point.
     * @type {{x: number, z: number, water: RegExp}|null}
     */
    this.mandarinAt = null;
    /** Boats near a point, for gulls to follow: `(x, z, r, out[]) => count` with out entries `{x, z, hx, hz, speed}`. */
    this.boats = null;
    this._boatList = [];
    /**
     * Moving vehicles near a point, so that a car or a tram flushes pigeons off the roadway:
     * `(x, z, r, out) => boolean`, filling `out` `{x, z, vx, vz, speed}` with the nearest one within `r`.
     */
    this.vehicles = null;
    this.counts = { birds: 0, groups: 0, active: 0, flying: 0, takeoffs: 0, removed: 0, spawned: 0, flushes: 0, byVehicle: 0 };
    this._sortT = 0;
    this._rng = new Rng(seedFrom('birds', 'flocks'));
    this._view = null;
    this._tx = 0;
    this._ty = 0;
    this._tz = 0;
  }

  /* ------------------------------------------------------------------------------------- tiles */

  /**
   * The sites of a tile arrived (worker result). Replaces what the tile had.
   * @param {string} key @param {import('./sites.js').Site[]} sites
   */
  addTile(key, sites) {
    this.removeTile(key);
    const list = [];
    for (let k = 0; k < sites.length; k++) {
      const g = new Group(sites[k], key, k);
      list.push(g);
      this.groups.push(g);
    }
    this.byTile.set(key, list);
    for (const g of list) this._link(g);
    // pigeons of a square may fly up to ledges in the neighbouring tiles
    for (const g of this.groups) if (g.kind === KIND.PIGEON && !g.roofline) this._link(g);
  }

  /** The tile is gone: its groups leave as soon as none of their birds can be seen. */
  removeTile(key) {
    const list = this.byTile.get(key);
    if (!list) return;
    this.byTile.delete(key);
    for (const g of list) g.orphan = true;
  }

  _link(g) {
    if (g.kind !== KIND.PIGEON) return;
    let best = null;
    let bd = 120 * 120;
    for (const h of this.groups) {
      if (h.kind !== KIND.LEDGE || h.orphan) continue;
      const d = (h.x - g.x) ** 2 + (h.z - g.z) ** 2;
      if (d < bd) {
        bd = d;
        best = h;
      }
    }
    g.roofline = best;
  }

  /* ----------------------------------------------------------------------------------- frame */

  /**
   * Advance the simulation.
   * @param {number} dt seconds
   * @param {Threat} threat
   * @param {{x: number, y: number, z: number, fx?: number, fz?: number}} cam camera position (and forward)
   */
  update(dt, threat, cam) {
    this.time += dt;
    this.setThreat(threat);
    this._view = cam;
    const pres = this.pres;
    if (!pres) return;
    const D = this.draw;
    let birds = 0;
    let flying = 0;

    // activation, deactivation, removal of orphans
    for (let k = this.groups.length - 1; k >= 0; k--) {
      const g = this.groups[k];
      // gulls over the water show white against it and are kept a third further (life.md 13)
      const reach = (g.airy ? D.sky * 1.33 : D.distance) + 30 + g.r;
      const dx = g.x - threat.x;
      const dz = g.z - threat.z;
      g.dist = Math.sqrt(dx * dx + dz * dz);
      if (!g.active) {
        if (!g.orphan && g.dist < reach) this._activate(g);
        else if (g.orphan) {
          this.groups.splice(k, 1);
          continue;
        }
      } else if (g.orphan || g.dist > reach + 40) {
        if (this._unseen(g, cam)) {
          this._deactivate(g);
          if (g.orphan) this.groups.splice(k, 1);
          continue;
        }
      }
    }

    // keep the active list sorted by distance (near birds get the detailed models first)
    const act = this.active;
    act.length = 0;
    for (const g of this.groups) if (g.active) act.push(g);
    for (let i = 1; i < act.length; i++) {
      const g = act[i];
      let j = i - 1;
      while (j >= 0 && act[j].dist > g.dist) {
        act[j + 1] = act[j];
        j--;
      }
      act[j + 1] = g;
    }

    const gunFired = this._noon();
    for (let k = 0; k < act.length; k++) {
      const g = act[k];
      if (gunFired && g.noonDue >= 0 && this._crossed(g.noonDue)) this._noonFlush(g, threat);
      const th = this.vehicles !== null && ROADSIDE.has(g.kind) && g.dist < D.distance ? this._vehicle(g, dt, threat) : threat;
      this._group(g, dt, th, cam);
      birds += g.birds.length;
      for (let i = 0; i < g.birds.length; i++) if (g.birds[i].state === ST.FLY) flying++;
    }
    this.prevHour = this.hour;
    this.counts.birds = birds;
    this.counts.groups = this.groups.length;
    this.counts.active = act.length;
    this.counts.flying = flying;
  }

  /** The threat a group reacts to: the player, or a car or tram that is nearer (polled a few times a second). */
  _vehicle(g, dt, threat) {
    let v = g.veh;
    if (v === null) v = g.veh = doubles({ x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, flying: false, still: 0, on: false });
    g.vehT -= dt;
    if (g.vehT <= 0) {
      g.vehT = 0.15 + g.u * 0.1;
      v.on = this.vehicles(g.x, g.z, g.r + 14, v) === true;
      v.y = g.y;
    } else if (v.on) {
      v.x += v.vx * dt;
      v.z += v.vz * dt;
    }
    if (!v.on) return threat;
    return Math.hypot(v.x - g.x, v.z - g.z) < g.dist ? v : threat;
  }

  _unseen(g, cam) {
    const lim = (g.airy ? this.draw.sky : this.draw.distance) + 5;
    for (const b of g.birds) {
      if (b.state === ST.HIDDEN || b.fade <= 0.01) continue;
      const d = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z);
      if (d < (b.state === ST.FLY ? this.draw.sky : lim)) return false;
    }
    return true;
  }

  _activate(g) {
    const W = this.world;
    g.active = true;
    if (GROUNDED.has(g.kind)) this._openGround(g);
    g.y = W.ground(g.x, g.z, 6);
    if (g.kind === KIND.DUCK || g.kind === KIND.GULL_AIR) g.y = W.waterY(g.x, g.z);
    g.yOk = true;
    g.flushT = -1;
    g.cool = 0;
    g.countT = 0;
    g.perches = null;
    g.perchT = 0;
    this._resolvePerches(g);
    if (this.gun) {
      const d = Math.hypot(g.x - this.gun.x, g.z - this.gun.z);
      const flushes = g.kind === KIND.PIGEON || g.kind === KIND.LEDGE || g.kind === KIND.GULL_PERCH || g.kind === KIND.CROW_PERCH;
      g.noonDue = flushes && d < this.gun.range ? 12 + d / 340 / 3600 : -1;
    }
    if (g.kind === KIND.DUCK) {
      g.ducklings = g.u < 0.35;
      g.mandarin = this._mandarinGroup(g);
    }
    // populate in place: the group is at the edge of the draw distance (or the player has just arrived)
    const n = this._target(g);
    g.target = n;
    for (let k = 0; k < n; k++) this._spawn(g, false);
  }

  /**
   * A ground group whose centre the site finder put under a house of the next tile (a tile only knows its own
   * buildings) moves to the nearest open ground within 20 m.
   */
  _openGround(g) {
    const W = this.world;
    const ok = (x, z) => {
      const y = W.ground(x, z, 6);
      return W.top(x, z) < y + 1.5 && !W.isWater(x, z);
    };
    if (ok(g.x, g.z)) return;
    for (let r = 2; r <= 20; r += 2) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + r;
        const x = g.x + Math.cos(a) * r;
        const z = g.z + Math.sin(a) * r;
        if (ok(x, z)) {
          g.x = x;
          g.z = z;
          return;
        }
      }
    }
  }

  _deactivate(g) {
    g.active = false;
    for (const b of g.birds) this.pool.push(b);
    g.birds.length = 0;
  }

  /** How many birds the group should have now. */
  _target(g) {
    const p = this.pres;
    const s = g.site;
    let f = 0;
    switch (g.kind) {
      case KIND.PIGEON:
        f = p.pigeonGround;
        break;
      case KIND.LEDGE:
        f = p.pigeonLedge;
        break;
      case KIND.CROW:
        f = p.crowGround;
        break;
      case KIND.JACKDAW:
        f = p.jackdaw;
        break;
      case KIND.CROW_PERCH:
        f = p.crowPerch;
        break;
      case KIND.SPARROW:
        f = p.sparrow;
        break;
      case KIND.TIT:
        f = p.tit;
        break;
      case KIND.GULL_AIR:
        f = s.big ? Math.max(0.5 * (p.gullHerring + p.gullCommon) + 0.25 * p.gullBh, p.gullRaft) : 0.55 * p.gullBh + 0.25 * p.gullCommon + 0.2 * p.gullHerring;
        break;
      case KIND.GULL_PERCH:
        f = p.gullPerch * (s.big ? 1 : 0.7);
        break;
      case KIND.DUCK:
        f = p.duck;
        break;
      default:
        f = 0;
    }
    let n = Math.floor(s.n * this.density * f + g.u);
    if (g.kind === KIND.LEDGE) n = Math.min(n, (s.pts.length / 4) | 0);
    return Math.max(0, n);
  }

  /* ----------------------------------------------------------------------------------- spawning */

  _bird(g) {
    const b = this.pool.length ? this.pool.pop().reset() : new Bird();
    const R = g.rng;
    b.u = R.next();
    b.phase = R.next();
    let sp = g.sp;
    if (g.kind === KIND.GULL_AIR || g.kind === KIND.GULL_PERCH) sp = this._gullSpecies(g, b.u);
    b.sp = sp;
    b.look = pickLook(sp, R.next(), this.pres);
    if (g.kind === KIND.DUCK && g.mandarin && g.birds.length === 0) b.look = LOOK.MANDARIN;
    const look = LOOKS[b.look];
    b.fam = look.family || '';
    b.size = R.range(0.93, 1.07);
    b.lift = (b.fam ? LIFT[b.fam] * look.scale : look.stand * look.length) * b.size;
    const s = SPECIES[sp];
    b.speedAir = R.range(s.fly[0], s.fly[1]);
    b.spd = 0;
    b.wait = R.range(0, 2);
    b.call = R.range(5, 60);
    b.yaw = R.range(-Math.PI, Math.PI);
    b.flap = 0;
    return b;
  }

  _gullSpecies(g, u) {
    const p = this.pres;
    if (g.kind === KIND.GULL_PERCH) return g.site.big ? (u < 0.75 ? SP.GULL_HERRING : SP.GULL_COMMON) : u < 0.6 * p.gullBh / Math.max(0.15, p.gullBh) ? SP.GULL_BH : u < 0.8 ? SP.GULL_COMMON : SP.GULL_HERRING;
    const bh = g.site.big ? 0.25 : 0.6;
    const wBh = bh * p.gullBh;
    const wCo = 0.25 * p.gullCommon;
    const wHe = (g.site.big ? 0.5 : 0.2) * p.gullHerring;
    const t = u * (wBh + wCo + wHe || 1);
    return t < wBh ? SP.GULL_BH : t < wBh + wCo ? SP.GULL_COMMON : SP.GULL_HERRING;
  }

  /**
   * Add one bird to a group.
   * @param {Group} g
   * @param {boolean} arrive true: fly in from out of sight; false: appear in place (the group cannot be seen)
   */
  _spawn(g, arrive) {
    const b = this._bird(g);
    g.birds.push(b);
    this.counts.spawned++;
    const W = this.world;
    const R = g.rng;
    // the resting place
    switch (g.kind) {
      case KIND.PIGEON:
      case KIND.CROW:
      case KIND.JACKDAW:
      case KIND.SPARROW: {
        this._groundSpot(g, b, R.range(0, g.r), _p);
        b.hx = _p.x;
        b.hz = _p.z;
        b.hy = _p.y + b.lift;
        b.next = NX.GROUND;
        break;
      }
      case KIND.LEDGE:
      case KIND.CROW_PERCH:
      case KIND.TIT:
      case KIND.GULL_PERCH: {
        if (!this._freePerch(g, b)) {
          // nowhere to sit: this bird is not needed
          g.birds.pop();
          this.pool.push(b);
          return null;
        }
        b.next = NX.PERCH;
        break;
      }
      case KIND.DUCK:
      case KIND.GULL_AIR: {
        const pts = g.site.pts;
        const k = (R.int(0, (pts.length >> 1) - 1) << 1) | 0;
        b.hx = pts[k] + R.range(-2, 2);
        b.hz = pts[k + 1] + R.range(-2, 2);
        if (!W.isWater(b.hx, b.hz)) {
          b.hx = pts[k];
          b.hz = pts[k + 1];
        }
        b.hy = W.waterY(b.hx, b.hz) + b.lift;
        b.next = NX.SWIM;
        break;
      }
      default:
        break;
    }
    if (g.kind === KIND.GULL_AIR) {
      const raft = g.site.big && this.pres.gullRaft > b.u;
      if (!raft) {
        this._soar(g, b, true);
        b.state = ST.FLY;
        b.fade = arrive ? 0 : 1;
        b.fadeTo = 1;
        b.fold = 0;
        if (arrive) this._arriveFrom(g, b, true);
        return b;
      }
    }
    if (g.kind === KIND.DUCK && g.ducklings && this.pres.ducklings && g.birds.length > 1 && g.birds.length <= 9 && b.u < 0.95) {
      // a string of ducklings behind the first bird (a duck)
      b.look = LOOK.DUCKLING;
      const look = LOOKS[b.look];
      b.lift = LIFT.duck * look.scale * b.size;
      b.lead = g.birds[g.birds.length - 2].id;
      if (g.birds.length === 2) g.birds[0].look = LOOK.DUCK;
    }
    if (!arrive) {
      this._settle(g, b);
      b.fade = 0;
      b.fadeTo = 1;
      return b;
    }
    this._arriveFrom(g, b, false);
    return b;
  }

  /** Put a bird at its resting place in its resting state. */
  _settle(g, b) {
    b.x = b.hx;
    b.y = b.hy;
    b.z = b.hz;
    b.vx = b.vy = b.vz = 0;
    b.fm = FM.NONE;
    b.fold = 1;
    b.flap = 0;
    b.pitch = 0;
    b.roll = 0;
    b.act = 0;
    b.tx = b.x;
    b.tz = b.z;
    b.gy = b.hy - b.lift;
    b.gT = 0;
    if (b.next === NX.PERCH) {
      b.state = ST.PERCH;
      b.yaw = b.hyaw + g.rng.range(-0.4, 0.4);
      b.timer = g.rng.range(20, 120);
    } else if (b.next === NX.SWIM) {
      b.state = ST.SWIM;
      b.swim = this.world.frozen(b.x, b.z) ? 0 : 1;
      b.wait = g.rng.range(0, 6);
    } else if (b.next === NX.HIDDEN) {
      b.state = ST.HIDDEN;
      b.fade = 0;
      b.fadeTo = 0;
    } else {
      b.state = ST.GROUND;
      b.wait = g.rng.range(0.2, 3);
    }
  }

  /** Fly a new bird in from out of sight to its resting place. */
  _arriveFrom(g, b, soar) {
    const R = g.rng;
    // from behind the camera when the group is in front of it, else from anywhere
    const v = this._view;
    let a = R.range(-Math.PI, Math.PI);
    if (v && Math.hypot(v.fx, v.fz) > 0.2) a = Math.atan2(-v.fz, -v.fx) + R.range(-1, 1);
    const dist = Math.max(160, (g.airy ? this.draw.sky * 0.5 : this.draw.distance) + 40);
    const sx = g.x + Math.cos(a) * dist;
    const sz = g.z + Math.sin(a) * dist;
    const sy = Math.max(g.y + 30, this.world.top(sx, sz) + 20);
    b.state = ST.FLY;
    b.fold = 0;
    b.flap = 1;
    b.fade = 0;
    b.fadeTo = 1;
    b.x = sx;
    b.y = sy;
    b.z = sz;
    if (soar) {
      // a gull joins the soaring from afar: start the circle where it is and let it drift to its centre
      b.ocx = sx;
      b.ocz = sz;
      b.ocy = sy - b.oH;
      return;
    }
    // already under way towards its place, over the roofs
    const l = Math.hypot(b.hx - sx, b.hz - sz) || 1;
    b.vx = ((b.hx - sx) / l) * b.speedAir;
    b.vy = 0;
    b.vz = ((b.hz - sz) / l) * b.speedAir;
    b.fm = FM.CURVE;
    this._route(b, b.hx, b.hy, b.hz, 0, 6, b.speedAir, 2, b.next);
    b.yaw = Math.atan2(b.hx - sx, -(b.hz - sz));
  }

  /** A point on the ground of the group's area, at most `reach` from its centre. */
  _groundSpot(g, b, reach, out) {
    const W = this.world;
    const R = g.rng;
    for (let t = 0; t < 6; t++) {
      const a = R.range(-Math.PI, Math.PI);
      const d = t < 5 ? Math.sqrt(R.next()) * reach : 0;
      const x = g.x + Math.cos(a) * d;
      const z = g.z + Math.sin(a) * d;
      const y = W.ground(x, z, g.y + 1);
      if (t < 5 && (Math.abs(y - g.y) > 0.35 || W.top(x, z) > y + 1.5 || W.isWater(x, z))) continue;
      out.x = x;
      out.y = y;
      out.z = z;
      return out;
    }
    out.x = g.x;
    out.y = g.y;
    out.z = g.z;
    return out;
  }

  /* --------------------------------------------------------------------------------- perches */

  _resolvePerches(g) {
    const W = this.world;
    const pts = g.site.pts;
    if (g.kind === KIND.LEDGE) {
      const n = pts.length >> 2;
      const P = new Float32Array(n * 5);
      let unsure = 0;
      for (let k = 0; k < n; k++) {
        const x = pts[k * 4];
        const z = pts[k * 4 + 1];
        const eave = pts[k * 4 + 2];
        const yaw = pts[k * 4 + 3];
        const ox = x + Math.sin(yaw) * 1.5;
        const oz = z - Math.cos(yaw) * 1.5;
        const gOut = W.ground(ox, oz, 6);
        const roof = W.top(x, z);
        let y = gOut + eave;
        if (roof > gOut + eave * 0.75 && roof < gOut + eave + 4) y = roof;
        else unsure++;
        P.set([x, y, z, yaw, 0], k * 5);
      }
      g.perches = P;
      g.perchT = unsure ? 8 : Infinity;
    } else if (g.kind === KIND.GULL_PERCH) {
      // the top of the parapet or railing; until the embankment has been built (a worker), the pavement in
      // front of it, asked again every few seconds: the gull then hops up
      const gy = W.ground(pts[0], pts[1], 6);
      const old = g.perches && g.perches.length === 5 ? g.perches : null;
      const P = old || new Float32Array(5);
      const occ = old ? P[4] : 0;
      const found = W.rail(pts[0], pts[1], 2.5, gy, _q);
      if (found) P.set([_q.x, _q.y, _q.z, pts[3], occ]);
      else P.set([pts[0], gy, pts[1], pts[3], occ]);
      g.perches = P;
      g.perchT = found ? Infinity : 3;
      g.ax = pts[4];
      g.az = pts[5];
      if (found && old) {
        for (const b of g.birds) {
          if (b.state !== ST.PERCH || b.perch !== 0) continue;
          const y = P[1] + b.lift;
          if (Math.abs(b.y - y) < 0.2) continue;
          b.hx = P[0];
          b.hy = y;
          b.hz = P[2];
          this._hop(b, P[0], y, P[2], 0.5, 0.4, NX.PERCH);
        }
      }
    } else if (g.kind === KIND.CROW_PERCH || g.kind === KIND.TIT || g.kind === KIND.CROW || g.kind === KIND.JACKDAW) {
      // trees: x, z, height, crown radius
      const n = pts.length >> 2;
      const per = g.kind === KIND.TIT ? 6 : 1;
      const P = new Float32Array(n * per * 5);
      let m = 0;
      for (let k = 0; k < n; k++) {
        const x = pts[k * 4];
        const z = pts[k * 4 + 1];
        const h = pts[k * 4 + 2];
        const cr = pts[k * 4 + 3];
        const gy = W.ground(x, z, 6);
        for (let s = 0; s < per; s++) {
          if (per === 1) P.set([x + g.rng.range(-0.3, 0.3), gy + h - 0.15, z + g.rng.range(-0.3, 0.3), g.rng.range(-3, 3), 0], m * 5);
          else {
            const a = g.rng.range(-Math.PI, Math.PI);
            const rr = cr * g.rng.range(0.55, 0.85);
            P.set([x + Math.cos(a) * rr, gy + h - cr * g.rng.range(0.5, 1.3), z + Math.sin(a) * rr, a + Math.PI * 0.5, 0], m * 5);
          }
          m++;
        }
      }
      g.perches = P.subarray(0, m * 5);
      g.perchT = Infinity;
    }
  }

  /** Give a bird a free perch of its group (home fields). False when there is none. */
  _freePerch(g, b, avoidX, avoidZ) {
    const P = g.perches;
    if (!P || P.length === 0) return false;
    const n = P.length / 5;
    let k0 = g.rng.int(0, n - 1);
    for (let t = 0; t < n; t++) {
      const k = (k0 + t) % n;
      if (P[k * 5 + 4] > 0 && g.kind !== KIND.TIT && g.kind !== KIND.CROW && g.kind !== KIND.JACKDAW) continue;
      if (avoidX !== undefined && (P[k * 5] - avoidX) ** 2 + (P[k * 5 + 2] - avoidZ) ** 2 < 9) continue;
      if (b.perch >= 0 && b.perch < n) P[b.perch * 5 + 4] = Math.max(0, P[b.perch * 5 + 4] - 1);
      P[k * 5 + 4] += 1;
      b.perch = k;
      b.hx = P[k * 5];
      b.hy = P[k * 5 + 1] + b.lift;
      b.hz = P[k * 5 + 2];
      b.hyaw = P[k * 5 + 3];
      return true;
    }
    return false;
  }

  _releasePerch(g, b) {
    const P = g.perches;
    if (P && b.perch >= 0 && b.perch * 5 + 4 < P.length) P[b.perch * 5 + 4] = Math.max(0, P[b.perch * 5 + 4] - 1);
    b.perch = -1;
  }

  /* --------------------------------------------------------------------------------- group update */

  _group(g, dt, threat, cam) {
    const R = g.rng;
    // the number of birds follows the hour and the weather, one bird at a time
    g.countT -= dt;
    if (g.countT <= 0) {
      g.countT = R.range(1.5, 3.5);
      g.target = this._target(g);
      const seen = g.dist < (g.airy ? this.draw.sky : this.draw.distance) + 10;
      let live = 0;
      for (const b of g.birds) if (b.next !== NX.REMOVE) live++;
      if (live < g.target) this._spawn(g, seen);
      else if (live > g.target) this._sendAway(g, seen, cam);
    }
    if (g.perchT !== Infinity) {
      g.perchT -= dt;
      if (g.perchT <= 0) this._resolvePerches(g);
    }
    if (g.cool > 0) g.cool -= dt;
    switch (g.kind) {
      case KIND.PIGEON:
      case KIND.LEDGE:
        this._pigeons(g, dt, threat);
        break;
      case KIND.CROW:
      case KIND.JACKDAW:
      case KIND.CROW_PERCH:
        this._crows(g, dt, threat);
        break;
      case KIND.SPARROW:
        this._sparrows(g, dt, threat);
        break;
      case KIND.TIT:
        this._tits(g, dt);
        break;
      case KIND.GULL_AIR:
      case KIND.GULL_PERCH:
        this._gulls(g, dt, threat);
        break;
      case KIND.DUCK:
        this._ducks(g, dt, threat);
        break;
      default:
        break;
    }
    // common: flight, fading, removal, calls
    const asleep = this.pres.asleep;
    for (let i = g.birds.length - 1; i >= 0; i--) {
      const b = g.birds[i];
      if (b.state === ST.FLY) {
        this._fly(g, b, dt);
        // a bird on its way out is gone as soon as nobody can see it any more
        if (b.next === NX.REMOVE && b.ft > 2 && this._outOfSight(b, cam)) b.state = ST.GONE;
      }
      b.fade += Math.sign(b.fadeTo - b.fade) * Math.min(Math.abs(b.fadeTo - b.fade), dt * (b.state === ST.HIDDEN ? 4 : 0.8));
      b.still = b.state === ST.PERCH || b.state === ST.SWIM || b.state === ST.GROUND ? (asleep > 0.5 && b.u < asleep ? 1 : 0) : 0;
      if (b.state === ST.GONE) {
        this._releasePerch(g, b);
        g.birds.splice(i, 1);
        this.pool.push(b);
        this.counts.removed++;
        continue;
      }
      if (b.state !== ST.FLY && b.state !== ST.HIDDEN && b.fold < 1) b.fold = Math.min(1, b.fold + dt * 4);
      b.call -= dt;
      if (b.call <= 0) this._call(g, b);
    }
  }

  /** Beyond the sky distance, or more than 60 m off and outside the view cone. */
  _outOfSight(b, cam) {
    const dx = b.x - cam.x;
    const dy = b.y - cam.y;
    const dz = b.z - cam.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > this.draw.sky * this.draw.sky) return true;
    if (d2 < 60 * 60 || cam.fx === undefined) return false;
    const along = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (along <= 0) return true;
    const side = Math.sqrt(Math.max(0, d2 - along * along));
    return side > along * (cam.tan || 1.3) + 3;
  }

  /** One bird too many: it leaves (flies off when it can be seen, else it just goes). */
  _sendAway(g, seen, cam) {
    // the bird farthest from the camera, and not one that is already leaving
    let pick = null;
    let bd = -1;
    for (const b of g.birds) {
      if (b.next === NX.REMOVE || b.lead >= 0) continue;
      const d = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2;
      if (d > bd) {
        bd = d;
        pick = b;
      }
    }
    if (!pick) return;
    if (!seen || pick.state === ST.HIDDEN) {
      pick.state = ST.GONE;
      return;
    }
    this._leave(g, pick, cam);
  }

  /** Fly away beyond the draw distance, then be removed. */
  _leave(g, b, cam) {
    const R = g.rng;
    let ax = b.x - cam.x;
    let az = b.z - cam.z;
    const l = Math.hypot(ax, az) || 1;
    ax /= l;
    az /= l;
    const a = Math.atan2(az, ax) + R.range(-0.8, 0.8);
    // far enough to be out of sight when the path ends: flying birds are drawn to the sky distance
    const far = this.draw.sky * (g.airy ? 1.35 : 1) + 60;
    const tx = b.x + Math.cos(a) * far;
    const tz = b.z + Math.sin(a) * far;
    const ty = Math.max(b.y + 25, this.world.top(tx, tz) + 25);
    this._releasePerch(g, b);
    this._takeoff(b);
    this._route(b, tx, ty, tz, 3, 0, b.speedAir, 1, NX.REMOVE);
  }

  /**
   * Fly along a curve to a point, keeping clear of the roofs: one curve when it is clear, else up over the
   * highest roof on the way, across, and down (two or three curves joined without a kink in speed).
   * Call after `_takeoff`; sets `b.next`.
   */
  _route(b, x3, y3, z3, h1, h2, speed, ease, next) {
    const W = this.world;
    const x0 = b.x;
    const y0 = b.y;
    const z0 = b.z;
    const flying = b.fm !== FM.NONE && Math.hypot(b.vx, b.vy, b.vz) > 2;
    b.next = next;
    b.rl = 0;
    b.leg = 0;
    const lands = ease === 0 || ease === 2;
    startCurve(b, x0, y0, z0, x3, y3, z3, h1, h2, speed, ease);
    if (flying) this._carryOn(b, lands);
    if (this._curveClear(b)) return;
    const dx = x3 - x0;
    const dz = z3 - z0;
    const L = Math.hypot(dx, dz);
    if (L < 2) return;
    const ux = dx / L;
    const uz = dz / L;
    // the highest roof along the way, away from the two ends (every 3 m: a lane between two houses is 6 m wide)
    const n = Math.min(320, Math.max(4, Math.ceil(L / 3)));
    let M = -Infinity;
    for (let k = 1; k < n; k++) {
      const d = (k / n) * L;
      if (d < 1.5 || L - d < 3) continue;
      const t = W.top(x0 + ux * d, z0 + uz * d);
      if (t > M) M = t;
    }
    const H = Math.max(M + 6, Math.min(y0, y3) + 1);
    const v = Math.max(3, speed);
    b.rv = v;
    b.dx3 = x3;
    b.dy3 = y3;
    b.dz3 = z3;
    b.rh2 = h2;
    // climb and descend as steeply as the houses next to the two ends require
    let a1 = Math.min(0.4 * L, Math.max(4, Math.abs(H - y0) * 0.9));
    const down = y3 < H - 2;
    let a2 = down ? Math.min(0.4 * L, Math.max(4, (H - y3) * 0.9)) : 0;
    for (let k = 1; k < n; k++) {
      const d = (k / n) * L;
      if (d > a1 && L - d > a2) continue;
      const t = W.top(x0 + ux * d, z0 + uz * d) + 2;
      if (d <= a1 && d >= 1.5 && t > y0 && H > t) a1 = Math.max(1.5, Math.min(a1, (d * (H - y0)) / (t - y0)));
      const e = L - d;
      if (down && e <= a2 && e >= 3 && t > y3 && H > t) a2 = Math.max(1.5, Math.min(a2, (e * (H - y3)) / (t - y3)));
    }
    if (a1 + a2 > L * 0.9) {
      a1 = L * 0.5;
      a2 = down ? L * 0.5 : 0;
    }
    // first leg: up to the cruising height
    const w1x = x0 + ux * a1;
    const w1z = z0 + uz * a1;
    startCurve(b, x0, y0, z0, w1x, H, w1z, 0, 0.3 * (H - y0), v, flying ? 3 : 1);
    if (flying) this._carryOn(b, false);
    else b.bT = Math.max(0.6, (2 * Math.hypot(a1, H - y0)) / v);
    if (down) {
      b.w2x = x3 - ux * a2;
      b.w2y = H;
      b.w2z = z3 - uz * a2;
      b.rl = 2;
    } else b.rl = 1;
  }

  /** The next leg of a route. */
  _nextLeg(b) {
    b.rl--;
    b.leg++;
    const x0 = b.x;
    const y0 = b.y;
    const z0 = b.z;
    const v = b.rv;
    if (b.rl > 0) {
      // across, level
      startCurve(b, x0, y0, z0, b.w2x, b.w2y, b.w2z, 0, 0, v, 3);
      b.bT = Math.max(0.3, Math.hypot(b.w2x - x0, b.w2z - z0) / v);
    } else {
      // down to the destination, slowing (or on, at speed, when the route goes on beyond it)
      const land = b.next !== NX.REMOVE && b.next !== NX.ORBIT;
      startCurve(b, x0, y0, z0, b.dx3, b.dy3, b.dz3, 0.3 * (y0 - b.dy3), b.rh2, v, land ? 2 : 3);
      const len = Math.hypot(b.dx3 - x0, b.dy3 - y0, b.dz3 - z0);
      b.bT = Math.max(0.5, ((land ? 2 : 1) * len) / v);
    }
  }

  /**
   * Start the curve in the direction the bird is already flying, at its speed (no kink when a route begins);
   * `lands`: slowing down to the end of it.
   */
  _carryOn(b, lands) {
    const v = Math.hypot(b.vx, b.vy, b.vz);
    const len = Math.hypot(b.lx - b.p0x, b.ly - b.p0y, b.lz - b.p0z);
    b.bT = Math.max(0.4, ((lands ? 2 : 1) * len) / Math.max(3, v));
    b.bEase = lands ? 2 : 3;
    const k = b.bT / (lands ? 6 : 3);
    b.b1x = b.p0x + b.vx * k;
    b.b1y = b.p0y + b.vy * k;
    b.b1z = b.p0z + b.vz * k;
  }

  /**
   * Leave the circle for the place in (hx, hy, hz): a glide off the circle when the way there is clear of the
   * roofs, else a route over them.
   */
  _landFrom(b, next) {
    const W = this.world;
    const dx = b.hx - b.x;
    const dz = b.hz - b.z;
    const L = Math.hypot(dx, dz);
    let clear = true;
    for (let k = 1; k < 12 && clear; k++) {
      const s = k / 12;
      if ((1 - s) * L < 3) break;
      const y = b.y + (b.hy - b.y) * s;
      if (y < W.top(b.x + dx * s, b.z + dz * s) + 1) clear = false;
    }
    if (clear) {
      landOrbit(b, b.ft, b.hx, b.hy, b.hz, b.speedAir);
      b.next = next;
    } else this._route(b, b.hx, b.hy, b.hz, 0, 2, b.speedAir, 0, next);
  }

  /** Does the current curve keep clear of the roofs (away from its two ends)? */
  _curveClear(b) {
    const W = this.world;
    const len = Math.hypot(b.lx - b.p0x, b.lz - b.p0z);
    const n = Math.min(240, Math.max(20, Math.ceil(len / 3)));
    for (let k = 1; k < n; k++) {
      curveAt(b, k / n, _c);
      const d0 = Math.hypot(_c.x - b.p0x, _c.z - b.p0z);
      const d3 = Math.hypot(_c.x - b.lx, _c.z - b.lz);
      if (d0 < 1.5 || d3 < 3) continue;
      if (_c.y < W.top(_c.x, _c.z) + 1) return false;
    }
    return true;
  }

  _takeoff(b) {
    if (b.state !== ST.FLY) {
      this.counts.takeoffs++;
      b.state = ST.FLY;
      b.flap = 1;
      b.act = 0;
      b.swim = 0;
      b.vx = b.vy = b.vz = 0;
    }
    b.landAt = Infinity;
  }

  /* ----------------------------------------------------------------------------------- flying */

  _fly(g, b, dt) {
    b.ft += dt;
    const ox = b.x;
    const oy = b.y;
    const oz = b.z;
    if (b.fm === FM.ORBIT && b.landAt !== Infinity && b.ft >= b.landAt && b.T2 === Infinity) this._landTarget(g, b);
    const done = b.fm === FM.NONE ? true : flightPoint(b, b.ft, _p);
    if (b.fm !== FM.NONE) {
      b.x = _p.x;
      b.y = _p.y;
      b.z = _p.z;
    }
    // never inside a roof or below the ground: lift the bird over what is under it
    if (b.fm === FM.ORBIT && b.ft > 0.5 && (b.T2 === Infinity || b.ft < b.T2 + b.T3 * 0.6)) {
      b.gT -= dt;
      if (b.gT <= 0) {
        // what is under the bird and what it flies into in the next two seconds
        const W = this.world;
        const v = this._view;
        const near = v !== null && Math.abs(b.x - v.x) + Math.abs(b.z - v.z) < 120;
        // each bird on its own beat, so that a flock that took off together does not query in the same frame
        b.gT = (near ? 0.12 : 0.3) * (0.7 + 0.6 * b.u);
        b.gy = Math.max(
          W.top(b.x, b.z),
          W.top(b.x + b.vx * 0.35, b.z + b.vz * 0.35),
          W.top(b.x + b.vx, b.z + b.vz),
          W.top(b.x + b.vx * 2, b.z + b.vz * 2),
        );
      }
      const floor = b.gy + 1.5;
      if (b.y < floor) {
        b.ocy += Math.min(floor - b.y, 12 * dt);
        b.y = Math.max(b.y, Math.min(floor - 0.5, this.world.top(b.x, b.z) + 1));
      }
    }
    const k = dt > 0 ? 1 - Math.exp(-dt * 12) : 0;
    if (dt > 0) {
      b.vx += ((b.x - ox) / dt - b.vx) * k;
      b.vy += ((b.y - oy) / dt - b.vy) * k;
      b.vz += ((b.z - oz) / dt - b.vz) * k;
    }
    attitude(b, dt, g.kind === KIND.GULL_AIR ? 0.6 : 0.8);
    // fold the legs and spread the wings in the first moment, fold them again on landing
    const sp = SPECIES[b.sp];
    let fold = 0;
    if (b.fm === FM.CURVE) {
      const u = b.bT > 0 ? b.ft / b.bT : 1;
      const last = b.rl === 0 && b.next !== NX.REMOVE && b.next !== NX.ORBIT;
      fold = Math.max(b.leg === 0 ? 1 - b.ft / 0.22 : 0, last ? smooth(0.88, 1, u) : 0);
    } else if (b.fm === FM.ORBIT) {
      fold = Math.max(1 - b.ft / 0.22, b.T2 === Infinity ? 0 : smooth(0.86, 1, (b.ft - b.T2) / Math.max(0.1, b.T3)));
    }
    b.fold = b.fold < fold ? fold : Math.max(fold, b.fold - dt * 5);
    // wing beats: hard on take-off, climbing and braking; glides in between as the species does
    let want = 1;
    if (b.vy < -1.2) want = 0.12;
    else if (b.vy < 0.6) {
      const gl = sp.glide;
      const wave = Math.sin(this.time * (0.35 + b.u * 0.3) + b.u * 40);
      want = wave > 1 - 2 * gl ? 0.08 : 1;
    }
    if ((b.ft < 1.2 && b.leg === 0) || b.fold > 0.3) want = 1;
    if (g.kind === KIND.GULL_AIR && this.wind) {
      // soaring on the wind: gulls beat less the stronger it blows
      const w = Math.hypot(this.wind.x, this.wind.z);
      if (w > 4 && b.vy > -0.5 && b.ft > 2) want *= 0.4;
    }
    b.flap += (want - b.flap) * (1 - Math.exp(-dt * 3));
    if (done) this._arrived(g, b);
  }

  /** The path has ended. */
  _arrived(g, b) {
    if (b.rl > 0) {
      this._nextLeg(b);
      return;
    }
    b.leg = 0;
    switch (b.next) {
      case NX.REMOVE:
        b.state = ST.GONE;
        return;
      case NX.ORBIT:
        this._soar(g, b, false);
        return;
      case NX.HIDDEN:
        b.state = ST.HIDDEN;
        b.fadeTo = 0;
        b.fm = FM.NONE;
        b.timer = g.rng.range(10, 30);
        return;
      default:
        b.x = b.lx;
        b.y = b.ly;
        b.z = b.lz;
        b.hx = b.x;
        b.hy = b.y;
        b.hz = b.z;
        b.fm = FM.NONE;
        b.vx = b.vy = b.vz = 0;
        b.pitch = 0;
        b.roll = 0;
        b.flap = 0;
        b.fold = 1;
        b.gy = b.y - b.lift;
        b.gT = 0.3;
        if (b.next === NX.PERCH) {
          b.state = ST.PERCH;
          b.timer = g.rng.range(25, 120);
        } else if (b.next === NX.SWIM) {
          b.state = ST.SWIM;
          b.swim = this.world.frozen(b.x, b.z) ? 0 : 1;
          b.wait = g.rng.range(0.5, 4);
          if (b.sp === SP.MALLARD) this._emit('splash', b, 0.6);
        } else {
          b.state = ST.GROUND;
          b.wait = g.rng.range(0.5, 2.5);
          b.tx = b.x;
          b.tz = b.z;
        }
    }
  }

  /* ------------------------------------------------------------------------------------- walking */

  /**
   * Walk or hop about the group's area, pecking; walk aside from the threat.
   * @returns {number} distance to the threat
   */
  _walk(g, b, dt, threat, aside) {
    const s = SPECIES[b.sp];
    const R = g.rng;
    const dx = b.x - threat.x;
    const dz = b.z - threat.z;
    const dy = threat.flying ? (b.y - threat.y) * 0.8 : 0;
    const d = Math.sqrt(dx * dx + dz * dz + dy * dy);
    if (d < aside) {
      // walk aside, away from the threat
      const l = Math.hypot(dx, dz) || 1;
      const away = aside + 1.2 - d;
      const tx = b.x + (dx / l) * away + R.range(-0.4, 0.4);
      const tz = b.z + (dz / l) * away + R.range(-0.4, 0.4);
      if (this._okGround(g, tx, tz)) {
        b.tx = tx;
        b.tz = tz;
        b.spd = s.walk[1] * 1.6;
        b.wait = 0;
        b.act = 0;
      }
    }
    if (b.wait > 0) {
      b.wait -= dt;
      if (b.wait <= 0) {
        // the next little walk
        const a = R.range(-Math.PI, Math.PI);
        const step = R.range(0.25, 1.6) * (b.sp === SP.CROW ? 2 : 1);
        let tx = b.x + Math.cos(a) * step;
        let tz = b.z + Math.sin(a) * step;
        const ox = tx - g.x;
        const oz = tz - g.z;
        const lim = g.r + (b.sp === SP.PIGEON ? 2 : 1);
        if (ox * ox + oz * oz > lim * lim) {
          // drift back towards the middle of the group
          tx = b.x + (g.x - b.x) * 0.3;
          tz = b.z + (g.z - b.z) * 0.3;
        }
        if (this._okGround(g, tx, tz)) {
          b.tx = tx;
          b.tz = tz;
        }
        b.spd = R.range(s.walk[0], s.walk[1]);
        b.act = 0;
      }
      return d;
    }
    const mx = b.tx - b.x;
    const mz = b.tz - b.z;
    const ml = Math.hypot(mx, mz);
    if (ml < 0.04) {
      b.wait = R.range(0.4, b.sp === SP.SPARROW ? 1.5 : 3.5);
      b.act = R.chance(0.7) ? 1 : 0;
      return d;
    }
    // turn first, then walk
    const want = Math.atan2(mx, -mz);
    const dy2 = wrap(want - b.yaw);
    const turn = (b.sp === SP.SPARROW ? 14 : 5) * dt;
    b.yaw = wrap(b.yaw + Math.max(-turn, Math.min(turn, dy2)));
    if (Math.abs(dy2) < 0.6) {
      const v = Math.min(b.spd, ml / Math.max(dt, 1e-3));
      b.x += (mx / ml) * v * dt;
      b.z += (mz / ml) * v * dt;
      const look = LOOKS[b.look];
      const stride = (b.sp === SP.PIGEON ? 0.09 : b.sp === SP.CROW || b.sp === SP.JACKDAW ? 0.2 : 0.11) * look.scale * b.size;
      b.cycle = (b.cycle + (v * dt) / stride) % 16;
    }
    b.act = 0;
    b.gT -= dt;
    if (b.gT <= 0) {
      b.gT = 0.12;
      b.gy = this.world.ground(b.x, b.z, g.y + 1);
    }
    // up a kerb at once (feet never sink into it), down it with a small drop
    const yw = b.gy + b.lift;
    b.y += (yw - b.y) * Math.min(1, dt * (yw > b.y ? 30 : 10));
    return d;
  }

  _okGround(g, x, z) {
    const W = this.world;
    const y = W.ground(x, z, g.y + 1);
    return Math.abs(y - g.y) < 0.4 && W.top(x, z) < y + 1.5 && !W.isWater(x, z);
  }

  /** Flush distance of one bird from the threat (walker or runner). */
  _flushDist(b, threat) {
    const s = SPECIES[b.sp];
    const run = threat.speed > 2.6 || threat.flying;
    const r = run ? s.flushRun : s.flush;
    return r[0] + (r[1] - r[0]) * b.u;
  }

  /* ------------------------------------------------------------------------------------- pigeons */

  _pigeons(g, dt, threat) {
    const R = g.rng;
    let flush = false;
    let fx = 0;
    let fz = 0;
    const near = threat.flying || Math.hypot(threat.x - g.x, threat.z - g.z) < g.r + 12;
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state === ST.GROUND) {
        const d = this._walk(g, b, dt, threat, near ? SPECIES[b.sp].aside : 0);
        if (near && d < this._flushDist(b, threat)) {
          flush = true;
          fx = b.x;
          fz = b.z;
        }
      } else if (b.state === ST.PERCH) {
        // on a cornice: shuffle now and then; the pigeons of a square come down again after a while
        b.timer -= dt;
        if (b.timer <= 0) {
          if (g.kind === KIND.PIGEON && Math.hypot(threat.x - g.x, threat.z - g.z) > g.r + 6) {
            this._groundSpot(g, b, g.r * 0.8, _p);
            this._takeoff(b);
            this._route(b, _p.x, _p.y + b.lift, _p.z, 1.5, 3, b.speedAir * 0.7, 0, NX.GROUND);
            this._releaseRoof(g, b);
          } else {
            b.yaw = wrap(b.hyaw + R.range(-0.5, 0.5));
            b.timer = R.range(20, 90);
          }
        }
        if (threat.flying || g.kind === KIND.LEDGE) {
          const d = Math.hypot(b.x - threat.x, (b.y - threat.y) * 0.8, b.z - threat.z);
          if (d < this._flushDist(b, threat) + 1) {
            flush = true;
            fx = b.x;
            fz = b.z;
          }
        }
      }
    }
    if (flush && g.cool <= 0) this._flush(g, threat, fx, fz, R.range(20, 40));
    // birds waiting for their turn to take off
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.delay >= 0 && b.state !== ST.FLY) {
        b.delay -= dt;
        if (b.delay < 0) this._launch(g, b);
      }
    }
  }

  _releaseRoof(g, b) {
    if (g.roofline && b.perch >= 0) {
      const P = g.roofline.perches;
      if (P && b.perch * 5 + 4 < P.length) P[b.perch * 5 + 4] = Math.max(0, P[b.perch * 5 + 4] - 1);
    }
    b.perch = -1;
  }

  /**
   * The flock takes off together, staggered by distance from the cause, onto a circuit round the block.
   * @param {Group} g @param {Threat|null} threat @param {number} fx @param {number} fz where it started
   * @param {number} dur seconds on the circuit
   */
  _flush(g, threat, fx, fz, dur) {
    const R = g.rng;
    let ax = fx - (threat ? threat.x : g.x);
    let az = fz - (threat ? threat.z : g.z);
    let l = Math.hypot(ax, az);
    if (l < 0.1) {
      const a = R.range(-Math.PI, Math.PI);
      ax = Math.cos(a);
      az = Math.sin(a);
      l = 1;
    }
    ax /= l;
    az /= l;
    this._planCircuit(g, ax, az, dur);
    g.cool = 6;
    this.counts.flushes++;
    if (threat !== null && threat === g.veh) this.counts.byVehicle++;
    let n = 0;
    for (const b of g.birds) {
      if (b.state !== ST.GROUND && b.state !== ST.PERCH) continue;
      if (b.delay >= 0) continue;
      const d = Math.hypot(b.x - fx, b.z - fz);
      b.delay = d * 0.04 + R.range(0, 0.35);
      n++;
    }
    if (n > 0) this._emit('pigeon_flush', g, Math.min(1, 0.4 + n / 30));
  }

  /** Choose a circle round the block that clears the roofs, turning away from the threat. */
  _planCircuit(g, ax, az, dur) {
    const W = this.world;
    const R = g.rng;
    const c = g.circ;
    const v = R.range(10, 14);
    const R0 = R.range(30, 60);
    const H0 = R.range(15, 30);
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      for (let r = 0; r < 5; r++) {
        const rot = [0, 0.6, -0.6, 1.3, -1.3][r];
        const ca = Math.cos(rot);
        const sa = Math.sin(rot);
        const dx = ax * ca - az * sa;
        const dz = ax * sa + az * ca;
        // centre to the side of the launch direction; the circle passes through the flock
        const px = -dz * sgn;
        const pz = dx * sgn;
        const cx = g.x + px * R0;
        const cz = g.z + pz * R0;
        let roof = 0;
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * TAU;
          const h = W.top(cx + Math.cos(a) * R0, cz + Math.sin(a) * R0) - g.y;
          if (h > roof) roof = h;
        }
        // the first seconds of the climb must clear what stands next to the flock
        const H = Math.max(H0, roof + 6);
        const climb = Math.min(10, Math.max(4, H / 3.5));
        let hit = 0;
        for (let t = 0.5; t < 6; t += 0.5) {
          const th = Math.atan2(g.z - cz, g.x - cx) + (sgn > 0 ? -1 : 1) * ((v * t) / R0);
          const qx = cx + Math.cos(th) * R0;
          const qz = cz + Math.sin(th) * R0;
          const y = H * smooth(0, climb, t);
          const top = W.top(qx, qz) - g.y + 1.5;
          if (top > y) hit += top - y;
        }
        const score = hit * 10 + roof + Math.abs(rot) * 3;
        const q = _cands[sgn > 0 ? 5 + r : r];
        q.score = score;
        q.cx = cx;
        q.cz = cz;
        q.H = H;
        q.climb = climb;
        q.th0 = Math.atan2(g.z - cz, g.x - cx);
        q.w = (sgn > 0 ? -1 : 1) * (v / R0);
      }
    }
    // the best three looked at closely: the band the birds fly in (each keeps its offset from the flock), every
    // 6 m, so that a column or a spire is not missed; the circle goes over the highest thing in it
    // (in score order, stopping as soon as the next one cannot beat the best: its score2 is never below its score)
    _cands.sort((a, b) => a.score - b.score);
    let pick = null;
    for (let k = 0; k < 3; k++) {
      const q = _cands[k];
      if (pick !== null && q.score >= pick.score2) break;
      let roof = 0;
      for (let ring = -1; ring <= 1; ring++) {
        const rr = R0 + ring * (g.r + 4);
        const m = Math.max(12, Math.ceil((TAU * rr) / 6));
        for (let s = 0; s < m; s++) {
          const a = (s / m) * TAU;
          const h = W.top(q.cx + Math.cos(a) * rr, q.cz + Math.sin(a) * rr) - g.y;
          if (h > roof) roof = h;
        }
      }
      q.H = Math.max(q.H, roof + 5);
      q.score2 = q.score + Math.max(0, q.H - H0) * 2;
      if (pick === null || q.score2 < pick.score2) pick = q;
    }
    c.cx = pick.cx;
    c.cz = pick.cz;
    c.cy = g.y;
    c.R = R0;
    c.H = pick.H;
    c.climb = Math.min(10, Math.max(pick.climb, pick.H / 3.5));
    // the circle passes through the flock at angle th0, turning so that the flock leaves along (dx, dz)
    c.th0 = pick.th0;
    c.w = pick.w;
    c.dur = dur;
  }

  /** One pigeon leaves the ground (or its ledge) for the flock's circuit. */
  _launch(g, b) {
    const R = g.rng;
    const c = g.circ;
    this._takeoff(b);
    if (g.kind === KIND.PIGEON && b.perch >= 0) this._releaseRoof(g, b);
    // thrown up and away along the circle's direction
    const th = c.th0;
    const sg = c.w > 0 ? 1 : -1;
    const tx = -Math.sin(th) * sg;
    const tz = Math.cos(th) * sg;
    startOrbit(b, b.x, b.y, b.z, tx * 2.5, 3.2, tz * 2.5, c, 0, R.range(-3, 3), R.range(-4, 4), 3);
    // the circle is shared, but each bird keeps its own offset from the place it started; a bird on a ledge
    // starts from there, the circle's height stays the same
    b.ocx += b.x - g.x;
    b.ocz += b.z - g.z;
    const base = b.y - b.lift;
    b.oH = Math.max(3, c.cy + c.H - base);
    b.ocy = base;
    b.landAt = c.dur + R.range(0, 4);
    b.speedAir = Math.abs(c.w) * c.R;
    b.next = NX.GROUND;
    b.delay = -1;
  }

  /** Where a circling pigeon comes down: back to the square, or up on the roofline. */
  _landTarget(g, b) {
    const R = g.rng;
    const W = this.world;
    if (g.kind === KIND.LEDGE) {
      // back to its own place on the cornice
      if (b.perch < 0 && !this._freePerch(g, b)) {
        b.landAt = Infinity;
        this._leave(g, b, { x: g.x, y: g.y, z: g.z });
        return;
      }
      this._landFrom(b, NX.PERCH);
      return;
    }
    const roof = g.roofline && g.roofline.active && g.roofline.perches ? g.roofline : null;
    const crowded = this._threatNear(g);
    if (roof && (R.chance(0.4) || crowded)) {
      const P = roof.perches;
      const n = P.length / 5;
      const k = R.int(0, n - 1);
      const yaw = P[k * 5 + 3];
      const off = R.range(-1.5, 1.5);
      b.hx = P[k * 5] + Math.cos(yaw) * off;
      b.hz = P[k * 5 + 2] + Math.sin(yaw) * off;
      b.hy = P[k * 5 + 1] + b.lift;
      b.hyaw = yaw;
      b.perch = k;
      P[k * 5 + 4] += 1;
      this._landFrom(b, NX.PERCH);
      return;
    }
    if (crowded) {
      // the player stands in the middle of the square: once more round
      b.landAt = b.ft + R.range(10, 20);
      if (b.ft > 120) this._leave(g, b, { x: g.x, y: g.y, z: g.z });
      return;
    }
    // somewhere on the square, at a distance from the player
    for (let t = 0; t < 6; t++) {
      this._groundSpot(g, b, g.r, _p);
      if (Math.hypot(_p.x - this._tx, _p.z - this._tz) > 6) break;
    }
    b.hx = _p.x;
    b.hz = _p.z;
    b.hy = W.ground(_p.x, _p.z, g.y + 1) + b.lift;
    this._landFrom(b, NX.GROUND);
  }

  _threatNear(g) {
    return Math.hypot(this._tx - g.x, this._tz - g.z) < g.r + 4 && this._ty < g.y + 8;
  }

  /* --------------------------------------------------------------------------------------- crows */

  _crows(g, dt, threat) {
    const R = g.rng;
    const perchGroup = g.kind === KIND.CROW_PERCH;
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state === ST.GROUND) {
        const s = SPECIES[b.sp];
        const d = this._walk(g, b, dt, threat, s.aside);
        // flies up when pressed: straight at it, or close
        const coming = threat.speed > 0.4 || threat.flying;
        if (d < this._flushDist(b, threat) && coming) this._toTree(g, b, threat);
        else {
          b.timer -= dt;
          if (b.timer <= 0) {
            b.timer = R.range(30, 120);
            if (R.chance(0.25)) this._toTree(g, b, threat);
          }
        }
      } else if (b.state === ST.PERCH) {
        b.timer -= dt;
        const d = Math.hypot(b.x - threat.x, (b.y - threat.y) * (threat.flying ? 1 : 0.3), b.z - threat.z);
        if (d < this._flushDist(b, threat) + (threat.flying ? 3 : 0)) {
          // too close even up here: off to another tree
          if (this._freePerch(g, b, b.x, b.z)) this._hop(b, b.hx, b.hy, b.hz, 2, 1.5, NX.PERCH);
          else this._leave(g, b, threat);
        } else if (b.timer <= 0) {
          if (!perchGroup && Math.hypot(threat.x - g.x, threat.z - g.z) > SPECIES[b.sp].aside + g.r) {
            // back down to the lawn
            this._releasePerch(g, b);
            this._groundSpot(g, b, g.r, _p);
            this._hop(b, _p.x, _p.y + b.lift, _p.z, 1, 4, NX.GROUND);
          } else {
            b.yaw = wrap(b.yaw + R.range(-1, 1));
            b.timer = R.range(30, 120);
          }
        }
      }
    }
  }

  /** A crow flies up to a refuge tree of its group (or just away). */
  _toTree(g, b, threat) {
    if (this._freePerch(g, b)) {
      this._hop(b, b.hx, b.hy, b.hz, 3, 2, NX.PERCH);
      b.timer = g.rng.range(30, 90);
      if (g.rng.chance(0.5)) this._emit(b.sp === SP.JACKDAW ? 'jackdaw' : 'crow', b, 1);
    } else this._leave(g, b, threat);
  }

  /** A short flight from where the bird is to a point. */
  _hop(b, x, y, z, h1, h2, next) {
    this._takeoff(b);
    this._route(b, x, y, z, h1, h2, b.speedAir * 0.75, 0, next);
  }

  /* -------------------------------------------------------------------------------------- sparrows */

  _sparrows(g, dt, threat) {
    const R = g.rng;
    const pts = g.site.pts;
    const bush = pts.length >= 4 && pts[2] >= 0.8;
    let flush = false;
    const near = threat.flying || Math.hypot(threat.x - g.x, threat.z - g.z) < g.r + 8;
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state === ST.GROUND) {
        const d = this._walk(g, b, dt, threat, near ? SPECIES[b.sp].aside : 0);
        if (near && d < this._flushDist(b, threat)) flush = true;
      } else if (b.state === ST.HIDDEN || (b.state === ST.PERCH && !bush)) {
        b.timer -= dt;
        if (b.timer <= 0) {
          if (Math.hypot(threat.x - g.x, threat.z - g.z) > g.r + 5) {
            this._groundSpot(g, b, g.r, _p);
            if (b.state === ST.HIDDEN) {
              // out of the bush, where nobody saw it go in
              b.state = ST.PERCH;
              b.fade = 1;
              b.fadeTo = 1;
            }
            this._hop(b, _p.x, _p.y + b.lift, _p.z, 0.6, 0.5, NX.GROUND);
          } else b.timer = R.range(4, 10);
        }
      }
    }
    if (flush && g.cool <= 0) {
      g.cool = 4;
      this.counts.flushes++;
      if (threat === g.veh) this.counts.byVehicle++;
      for (const b of g.birds) {
        if (b.state !== ST.GROUND) continue;
        if (bush) {
          // into the bush as one cloud
          const tx = pts[0] + R.range(-0.4, 0.4);
          const tz = pts[1] + R.range(-0.4, 0.4);
          const ty = this.world.ground(pts[0], pts[1], g.y + 1) + pts[2] * R.range(0.3, 0.7);
          this._hop(b, tx, ty, tz, 0.8, 0.4, NX.HIDDEN);
        } else {
          // no cover: up to the nearest perch-like spot a few metres off, back soon
          const a = R.range(-Math.PI, Math.PI);
          this._groundSpot(g, b, g.r + 4, _p);
          const tx = _p.x + Math.cos(a) * 6;
          const tz = _p.z + Math.sin(a) * 6;
          if (this._okGround(g, tx, tz)) this._hop(b, tx, this.world.ground(tx, tz, g.y + 1) + b.lift, tz, 1.5, 1, NX.PERCH);
          else this._hop(b, _p.x, _p.y + b.lift, _p.z, 1.5, 1, NX.PERCH);
        }
        b.timer = R.range(8, 30);
      }
      this._emit('sparrows', g, 0.7);
    }
  }

  /* ------------------------------------------------------------------------------------------ tits */

  _tits(g, dt) {
    const R = g.rng;
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state !== ST.PERCH) continue;
      b.timer -= dt;
      if (b.timer > 0) continue;
      b.timer = R.range(1.5, 6);
      const ox = b.x;
      const oz = b.z;
      if (this._freePerch(g, b, ox, oz) && Math.hypot(b.hx - ox, b.hz - oz) < 25) this._hop(b, b.hx, b.hy, b.hz, 0.4, 0.3, NX.PERCH);
    }
  }

  /* ----------------------------------------------------------------------------------------- gulls */

  _gulls(g, dt, threat) {
    const R = g.rng;
    const W = this.world;
    if (g.kind === KIND.GULL_AIR) {
      // follow a boat that passes (black-headed gulls, behind the stern)
      g.perchT = Infinity;
      g.flushT -= dt;
      let boat = null;
      if (this.boats && g.flushT <= 0) {
        g.flushT = 3;
        const list = this._boatList;
        const n = this.boats(g.x, g.z, 180, list);
        boat = n > 0 ? list[0] : null;
        g.ax = boat ? boat.x - boat.hx * 10 : NaN;
        g.az = boat ? boat.z - boat.hz * 10 : NaN;
      }
      for (let i = 0; i < g.birds.length; i++) {
        const b = g.birds[i];
        if (b.state === ST.FLY && b.fm === FM.ORBIT && b.next === NX.ORBIT) {
          b.timer -= dt;
          if (b.timer <= 0) {
            // nightfall over the Neva: the herring gulls come down to sleep on the water in a raft
            if (g.site.big && this.pres.gullRaft > b.u) {
              this._settleOnWater(g, b);
              continue;
            }
            this._soarTarget(g, b);
          }
          // the circle drifts towards its wanted centre, radius and height
          const k = 1 - Math.exp(-dt * 0.25);
          const mx = (b.tcx - b.ocx) * k;
          const mz = (b.tcz - b.ocz) * k;
          const ml = Math.hypot(mx, mz);
          const lim = 4 * dt;
          b.ocx += ml > lim ? (mx / ml) * lim : mx;
          b.ocz += ml > lim ? (mz / ml) * lim : mz;
          b.oR += (b.tR - b.oR) * k;
          b.oH += (b.tH - b.oH) * k;
        } else if (b.state === ST.SWIM) {
          this._paddle(g, b, dt, threat, false);
          // morning: the raft breaks up
          if (this.pres.gullRaft < b.u * 0.9) {
            b.timer -= dt;
            if (b.timer < -5) this._soar(g, b, false);
          }
        }
      }
      return;
    }
    // a gull on a parapet
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state === ST.PERCH) {
        const d = Math.hypot(b.x - threat.x, (b.y - threat.y) * 0.6, b.z - threat.z);
        if (d < this._flushDist(b, threat)) {
          // drops off the perch and glides out over the water
          this._releasePerch(g, b);
          const wx = g.ax + R.range(-4, 4);
          const wz = g.az + R.range(-4, 4);
          const wy = W.waterY(wx, wz) + R.range(3, 6);
          this._takeoff(b);
          this._route(b, wx, wy, wz, -0.6, 0, b.speedAir * 0.8, 1, NX.ORBIT);
          b.timer = R.range(30, 90);
          if (R.chance(0.6)) this._emit(b.sp === SP.GULL_BH ? 'gull_bh' : 'gull', b, 1);
        } else {
          b.timer -= dt;
          if (b.timer <= 0) {
            b.timer = R.range(8, 40);
            b.yaw = wrap(b.hyaw + R.range(-1.2, 1.2));
          }
        }
      } else if (b.state === ST.FLY && b.fm === FM.ORBIT && b.next !== NX.REMOVE) {
        b.timer -= dt;
        if (b.timer <= 0 && b.T2 === Infinity) {
          const P = g.perches;
          const clear = P && Math.hypot(P[0] - threat.x, P[2] - threat.z) > 12;
          if (clear && this._freePerch(g, b)) {
            this._landFrom(b, NX.PERCH);
          } else b.timer = R.range(10, 30);
        }
      }
    }
  }

  /** Put a gull on a soaring circle over its water. */
  _soar(g, b, fresh) {
    const R = g.rng;
    const W = this.world;
    this._takeoff(b);
    const pts = g.kind === KIND.GULL_AIR ? g.site.pts : null;
    let cx = b.x;
    let cz = b.z;
    if (pts && pts.length >= 2) {
      const k = R.int(0, (pts.length >> 1) - 1) << 1;
      cx = pts[k];
      cz = pts[k + 1];
    }
    const wy = W.waterY(cx, cz);
    const R0 = R.range(14, 40);
    // over the houses of the banks when the circle reaches them
    const H = Math.max(R.range(5, 22), this._roofAround(cx, cz, R0 + 6) - wy + 5);
    const c = { cx, cy: wy, cz, R: R0, w: (R.chance(0.5) ? 1 : -1) * (b.speedAir / R0), th0: R.range(-Math.PI, Math.PI), H, climb: fresh ? 0.01 : 6 };
    if (fresh) {
      startOrbit(b, 0, 0, 0, 0, 0, 0, c, 0, 0, 0, 0);
      b.T1 = 0;
      orbitPoint(b, 0, _p);
      b.x = _p.x;
      b.y = _p.y;
      b.z = _p.z;
      b.yaw = c.th0 + (c.w > 0 ? Math.PI : 0);
    } else {
      startOrbit(b, b.x, b.y, b.z, b.vx * 0.6, Math.max(1, b.vy * 0.5 + 1.5), b.vz * 0.6, c, 0, 0, 0, 4);
    }
    b.tcx = cx;
    b.tcz = cz;
    b.tR = R0;
    b.tH = H;
    b.timer = fresh ? R.range(0, 30) : R.range(20, 60);
    b.next = NX.ORBIT;
  }

  /** A soaring gull picks a new place over its water; black-headed gulls tag along behind a boat. */
  _soarTarget(g, b) {
    const R = g.rng;
    const W = this.world;
    b.timer = R.range(15, 50);
    const pts = g.site.pts;
    if (b.sp === SP.GULL_BH && Number.isFinite(g.ax) && R.chance(0.7)) {
      b.tcx = g.ax + R.range(-4, 4);
      b.tcz = g.az + R.range(-4, 4);
      b.tR = R.range(5, 10);
      b.tH = R.range(3, 10);
      b.timer = R.range(4, 8);
      if (R.chance(0.3)) this._emit('gull_bh', b, 1);
      return;
    }
    const k = R.int(0, (pts.length >> 1) - 1) << 1;
    let cx = pts[k];
    let cz = pts[k + 1];
    // drift downwind and hang into the wind
    if (this.wind) {
      cx += this.wind.x * R.range(1, 4);
      cz += this.wind.z * R.range(1, 4);
    }
    let R0 = R.range(12, g.site.big ? 45 : 28);
    let H = R.range(5, g.site.big ? 30 : 20);
    // keep clear of the houses along the banks: a smaller circle, or over them
    const wy = W.waterY(cx, cz);
    let roof = this._roofAround(cx, cz, R0 + 6) - wy;
    if (roof > H - 3 && roof >= 32) {
      R0 *= 0.6;
      roof = this._roofAround(cx, cz, R0 + 6) - wy;
    }
    if (roof > H - 4) H = roof + 5;
    b.tcx = cx;
    b.tcz = cz;
    b.tR = R0;
    b.tH = H;
  }

  /** A soaring gull glides down from its circle onto the water by one of the group's points. */
  _settleOnWater(g, b) {
    const R = g.rng;
    const W = this.world;
    const pts = g.site.pts;
    const k = (R.int(0, (pts.length >> 1) - 1) << 1) | 0;
    b.hx = pts[k] + R.range(-4, 4);
    b.hz = pts[k + 1] + R.range(-4, 4);
    if (!W.isWater(b.hx, b.hz)) {
      b.hx = pts[k];
      b.hz = pts[k + 1];
    }
    b.hy = W.waterY(b.hx, b.hz) + b.lift;
    this._landFrom(b, NX.SWIM);
  }

  /** The highest roof on a circle and at its centre (12 points). */
  _roofAround(cx, cz, r) {
    const W = this.world;
    let top = W.top(cx, cz);
    for (let s = 0; s < 11; s++) {
      const a = (s / 11) * TAU;
      const t = W.top(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
      if (t > top) top = t;
    }
    return top;
  }

  /* ----------------------------------------------------------------------------------------- ducks */

  _ducks(g, dt, threat) {
    const R = g.rng;
    const W = this.world;
    // someone stops at the railing: the ducks come for bread
    const close = g.dist < g.r + 18 && !threat.flying;
    if (close && threat.still > 3) {
      if (g.approach <= 0) {
        // the water point nearest to the player
        const pts = g.site.pts;
        let bd = Infinity;
        for (let k = 0; k < pts.length; k += 2) {
          const d = (pts[k] - threat.x) ** 2 + (pts[k + 1] - threat.z) ** 2;
          if (d < bd) {
            bd = d;
            g.ax = pts[k];
            g.az = pts[k + 1];
          }
        }
        g.approach = bd < 15 * 15 ? 1 : -1;
        if (g.approach > 0) {
          // from there straight towards the player as far as the water goes, then a metre back from the wall
          const L = Math.sqrt(bd);
          if (L > 0.5) {
            const ux = (threat.x - g.ax) / L;
            const uz = (threat.z - g.az) / L;
            let t = 0;
            while (t + 0.5 < L && W.isWater(g.ax + ux * (t + 0.5), g.az + uz * (t + 0.5))) t += 0.5;
            t = Math.max(0, t - 1.2);
            g.ax += ux * t;
            g.az += uz * t;
          }
        }
        // they notice at once: everyone paddling about turns towards the railing within a second or so
        if (g.approach > 0) {
          for (const b of g.birds) if (b.state === ST.SWIM && b.lead < 0) b.wait = R.range(0.2, 1.5);
        }
      }
    } else g.approach = 0;
    // a boat coming: everyone near its track paddles hard to the nearest wall on their side
    g.boatT -= dt;
    if (this.boats !== null && g.boatT <= 0) {
      g.boatT = 1.5 + g.u;
      const list = this._boatList;
      if (this.boats(g.x, g.z, g.r + 40, list) > 0) this._duckWall(g, list[0]);
    }
    for (let i = 0; i < g.birds.length; i++) {
      const b = g.birds[i];
      if (b.state === ST.SWIM) this._paddle(g, b, dt, threat, g.approach > 0);
    }
  }

  /** @param {Group} g @param {{x: number, z: number, hx: number, hz: number}} bt the boat */
  _duckWall(g, bt) {
    const W = this.world;
    for (const b of g.birds) {
      if (b.state !== ST.SWIM || b.lead >= 0) continue;
      const rx = b.x - bt.x;
      const rz = b.z - bt.z;
      const along = rx * bt.hx + rz * bt.hz;
      if (along < -8 || along > 40) continue;
      let px = rx - along * bt.hx;
      let pz = rz - along * bt.hz;
      let pl = Math.hypot(px, pz);
      if (pl > 12) continue;
      if (pl < 0.3) {
        px = -bt.hz;
        pz = bt.hx;
        pl = 1;
      }
      px /= pl;
      pz /= pl;
      let t = 0;
      while (t < 20 && W.isWater(b.x + px * (t + 0.5), b.z + pz * (t + 0.5))) t += 0.5;
      t = t >= 20 ? 6 : Math.max(0, t - 0.6);
      b.tx = b.x + px * t;
      b.tz = b.z + pz * t;
      b.spd = 1.2;
      b.wait = 0;
    }
  }

  /** Swim about the group's water, or follow the bird ahead, or come over to the player. */
  _paddle(g, b, dt, threat, beg) {
    const R = g.rng;
    const W = this.world;
    const frozen = b.swim < 0.5;
    if (b.lead >= 0) {
      // a duckling: keep 0.35 m behind the bird in front
      let lead = null;
      for (const o of g.birds) if (o.id === b.lead) lead = o;
      if (!lead) b.lead = -1;
      else {
        const fx = lead.x - Math.sin(lead.yaw) * 0.32;
        const fz = lead.z + Math.cos(lead.yaw) * 0.32;
        b.tx = fx;
        b.tz = fz;
        b.spd = 0.9;
        b.wait = 0;
      }
    }
    if (b.lead < 0 && b.wait > 0) {
      b.wait -= dt;
      b.act = !frozen && b.u < 0.5 && !b.still ? 1 : 0;
      if (b.wait <= 0) {
        const pts = g.site.pts;
        let tx;
        let tz;
        if (beg) {
          // wait 2-4 m from the player, on the water: a fan opening away from the wall
          const a = Math.atan2(g.az - threat.z, g.ax - threat.x) + R.range(-1.3, 1.3);
          const r = R.range(0.3, 2.4);
          tx = g.ax + Math.cos(a) * r;
          tz = g.az + Math.sin(a) * r;
          b.spd = SPECIES[b.sp].walk[1] * 1.8; // a hurried paddle, short of the 1.2 m/s sprint
        } else {
          const k = R.int(0, (pts.length >> 1) - 1) << 1;
          tx = pts[k] + R.range(-2.5, 2.5);
          tz = pts[k + 1] + R.range(-2.5, 2.5);
          b.spd = R.range(SPECIES[b.sp].walk[0], SPECIES[b.sp].walk[1]);
        }
        if (W.isWater(tx, tz) && !this._pathLeavesWater(b.x, b.z, tx, tz)) {
          b.tx = tx;
          b.tz = tz;
        } else b.wait = R.range(0.5, 2);
      }
    }
    if (b.lead >= 0 || b.wait <= 0) {
      const mx = b.tx - b.x;
      const mz = b.tz - b.z;
      const ml = Math.hypot(mx, mz);
      if (ml < 0.08) {
        if (b.lead < 0) b.wait = beg ? R.range(1, 4) : R.range(2, 12);
      } else {
        const want = Math.atan2(mx, -mz);
        const dy = wrap(want - b.yaw);
        const turn = 1.6 * dt;
        b.yaw = wrap(b.yaw + Math.max(-turn, Math.min(turn, dy)));
        const v = Math.min(b.spd, ml / Math.max(dt, 1e-3)) * (Math.abs(dy) < 1.2 ? 1 : 0.3);
        const nx = b.x + Math.sin(b.yaw) * v * dt;
        const nz = b.z - Math.cos(b.yaw) * v * dt;
        if (W.isWater(nx, nz)) {
          b.x = nx;
          b.z = nz;
        } else b.wait = 0.5;
        if (frozen) {
          const look = LOOKS[b.look];
          b.cycle = (b.cycle + (v * dt) / (0.16 * look.scale * b.size)) % 16;
        }
      }
      b.act = 0;
    }
    b.gT -= dt;
    if (b.gT <= 0) {
      b.gT = 0.12;
      b.gy = W.waterY(b.x, b.z);
    }
    b.y += (b.gy + b.lift - b.y) * Math.min(1, dt * 6);
    // a gentle roll and pitch on the waves
    b.roll = Math.sin(this.time * 1.7 + b.u * 20) * 0.04;
    b.pitch = Math.sin(this.time * 1.3 + b.u * 11) * 0.03;
  }

  _pathLeavesWater(x0, z0, x1, z1) {
    const W = this.world;
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      if (!W.isWater(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return true;
    }
    return false;
  }

  /** @param {Group} g @returns {boolean} the duck group nearest to `mandarinAt` on its water, within 80 m */
  _mandarinGroup(g) {
    const M = this.mandarinAt;
    if (M === null || !M.water.test(g.site.name || '')) return false;
    let best = null;
    let bd = 80 * 80;
    for (const q of this.groups) {
      if (q.kind !== KIND.DUCK || !M.water.test(q.site.name || '')) continue;
      const d = (q.site.x - M.x) ** 2 + (q.site.z - M.z) ** 2;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best === g;
  }

  /* ------------------------------------------------------------------------------------ noon gun */

  _noon() {
    return this.gun && this.prevHour < 12.01 && this.hour >= 12 && this.hour < 12.05;
  }

  _crossed(due) {
    return this.prevHour < due && this.hour >= due;
  }

  _noonFlush(g, threat) {
    const R = g.rng;
    if (g.kind === KIND.PIGEON || g.kind === KIND.LEDGE) {
      g.cool = 0;
      this._flush(g, null, g.x + R.range(-1, 1), g.z + R.range(-1, 1), R.range(30, 60));
      return;
    }
    for (const b of g.birds) {
      if (b.state !== ST.PERCH) continue;
      if (g.kind === KIND.GULL_PERCH) {
        this._releasePerch(g, b);
        const wx = g.ax;
        const wz = g.az;
        this._takeoff(b);
        this._route(b, wx, this.world.waterY(wx, wz) + 6, wz, -0.5, 0, b.speedAir * 0.8, 1, NX.ORBIT);
        b.timer = R.range(30, 60);
      } else if (this._freePerch(g, b, b.x, b.z)) this._hop(b, b.hx, b.hy, b.hz, 4, 2, NX.PERCH);
    }
  }

  /* ---------------------------------------------------------------------------------------- calls */

  _call(g, b) {
    const R = g.rng;
    const h = this.hour;
    const asleep = this.pres.asleep > 0.5 && b.u < this.pres.asleep;
    b.call = R.range(20, 90);
    if (asleep && !(b.sp === SP.GULL_HERRING && this.pres.light > 0.2)) return;
    switch (b.sp) {
      case SP.PIGEON:
        if (b.state === ST.PERCH || (b.state === ST.GROUND && R.chance(0.3))) this._emit('pigeon_coo', b, 0.7);
        b.call = R.range(15, 60);
        break;
      case SP.CROW:
        this._emit('crow', b, 1);
        b.call = R.range(60, 180);
        break;
      case SP.JACKDAW:
        this._emit('jackdaw', b, 0.8);
        b.call = R.range(30, 120);
        break;
      case SP.SPARROW:
        // chatter in the morning above all
        if (b === g.birds[0]) this._emit('sparrows', b, h > 5 && h < 11 ? 1 : 0.5);
        b.call = h > 5 && h < 11 ? R.range(3, 10) : R.range(10, 40);
        break;
      case SP.TIT:
        if (b === g.birds[0]) this._emit('tits', b, 0.6);
        b.call = R.range(10, 40);
        break;
      case SP.GULL_HERRING:
      case SP.GULL_COMMON: {
        // long calls from particular birds; in June at dawn one every few seconds from the roofs
        const chorus = this.day > 150 && this.day < 200 && h >= 3 && h < 5;
        this._emit('gull', b, 1);
        b.call = chorus ? R.range(5, 15) : R.range(25, 90) * Math.max(1, g.birds.length / 4);
        break;
      }
      case SP.GULL_BH:
        this._emit('gull_bh', b, 0.8);
        b.call = R.range(15, 60);
        break;
      case SP.MALLARD:
        if (b.lead < 0 && b === g.birds[0]) this._emit('mallard', b, 0.8);
        b.call = R.range(60, 180);
        break;
      default:
        break;
    }
  }

  _emit(name, at, gain) {
    if (this.sound && at) this.sound(name, at.x, at.y, at.z, gain);
  }

  /* ------------------------------------------------------------------------------------- drawing */

  /**
   * Write every visible bird into the renderer's buckets.
   * @param {Object} sink a `BirdRenderer` (or a stand-in with the same buckets)
   * @param {{x: number, y: number, z: number, fx: number, fy: number, fz: number, tan: number}} view
   *   camera position, unit forward, tangent of half the diagonal field of view
   */
  write(sink, view) {
    const act = this.active;
    for (let k = 0; k < act.length; k++) {
      const g = act[k];
      for (let i = 0; i < g.birds.length; i++) writeBird(sink, g.birds[i], view, this.draw, g.airy);
    }
  }

  /** Track the threat for decisions made deep inside the group logic. */
  setThreat(t) {
    this._tx = t.x;
    this._ty = t.y;
    this._tz = t.z;
  }

  /** Every bird of every active group (for tests and debugging). */
  *birds() {
    for (const g of this.active) for (const b of g.birds) yield b;
  }
}

/**
 * Write one bird into the right bucket of the renderer.
 * @param {Object} sink @param {Bird} b @param {Object} view @param {DrawParams} D
 * @param {boolean} [airy] the bird belongs to an air group (drawn to the sky distance)
 * @returns {number} 0 not drawn, 1 detailed, 2 far model, 3 sprite
 */
export function writeBird(sink, b, view, D, airy = false) {
  if (b.state === ST.HIDDEN || b.state === ST.GONE) return 0;
  const dx = b.x - view.x;
  const dy = b.y - view.y;
  const dz = b.z - view.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const flying = b.state === ST.FLY;
  const lim = flying || airy ? D.sky * (b.sp >= SP.GULL_BH && b.sp <= SP.GULL_HERRING ? 1.33 : 1) : D.distance;
  let s = b.fade * (1 - smooth(lim * 0.85, lim, d));
  if (s <= 0.003) return 0;
  // outside the view cone
  const along = dx * view.fx + dy * view.fy + dz * view.fz;
  if (along < -1) return 0;
  const px = dx - view.fx * along;
  const py = dy - view.fy * along;
  const pz = dz - view.fz * along;
  const reach = along * view.tan + 1.5;
  if (px * px + py * py + pz * pz > reach * reach) return 0;

  const look = LOOKS[b.look];
  const sp = SPECIES[b.sp];
  const fullD = D.full * Math.sqrt(look.length / 0.32);
  let bucket = null;
  let lod = 0;
  if (b.fam && d < fullD) {
    bucket = sink.full[b.fam];
    lod = 1;
    if (bucket.count >= bucket.cap) bucket = null;
  }
  if (!bucket && (d < D.sprite || !flying)) {
    bucket = sink.far;
    lod = 2;
    if (bucket.count >= bucket.cap) bucket = null;
  }
  if (!bucket) {
    if (!flying) return 0;
    bucket = sink.sprite;
    lod = 3;
    if (bucket.count >= bucket.cap) return 0;
  }
  const a = bucket.array;
  const o = bucket.count++ * STRIDE;
  const lift = lod === 1 ? b.lift : look.stand * look.length * b.size;
  a[o] = b.x;
  a[o + 1] = b.y - b.fold * lift;
  a[o + 2] = b.z;
  a[o + 3] = lod === 1 ? look.scale * b.size * s : b.size * s;
  a[o + 4] = b.yaw;
  a[o + 5] = b.pitch;
  a[o + 6] = b.roll;
  a[o + 7] = b.fold;
  a[o + 8] = b.phase;
  a[o + 9] = flying ? b.flap : 0;
  a[o + 10] = b.cycle;
  a[o + 11] = b.act;
  a[o + 12] = lod === 1 ? look.variant : b.look;
  a[o + 13] = sp.flapHz;
  a[o + 14] = b.state === ST.SWIM ? b.swim : 0;
  a[o + 15] = b.still;
  // a soft contact shadow under the birds that stand close by
  if (lod === 1 && !flying && b.swim < 0.5 && sink.shadow.count < sink.shadow.cap) {
    const sh = sink.shadow.array;
    const q = sink.shadow.count++ * 8;
    sh[q] = b.x;
    sh[q + 1] = b.y - lift + 0.005;
    sh[q + 2] = b.z;
    sh[q + 3] = look.length * 0.42 * b.size;
    sh[q + 4] = 0.42 * s;
    sh[q + 5] = b.yaw;
    sh[q + 6] = 1.5;
    sh[q + 7] = 0;
  }
  return lod;
}
