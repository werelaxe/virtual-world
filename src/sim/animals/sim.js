/**
 * The behaviour of the rats and cats near the player (life.md §7.2, §7.3, §13), independent of three.js.
 *
 * - **Who is out** is decided from stable ids, the day and the hour (`ratsOut`, `catOut`): the same yard has the
 *   same cat on the same day, a bin enclosure has its sortie of rats at the same minutes of the same evening.
 * - **Rats** live in colonies at the bin enclosures of yards, on the bottom steps of the descents to the water
 *   and along the walls of canals (swimming), and at the foot of garden hedges. They come out of their hole (a
 *   basement vent, a drain outlet, a burrow), run along the wall in short dashes with pauses, sniff, sit up; when a
 *   person comes within 6-8 m they freeze for 0.5-1 s and bolt along the wall back into the hole. They never
 *   leave the wall line, so they never cross an open street.
 * - **Cats** have a seat for the hour: a ground-floor window sill, a basement vent ledge, the bonnet of a parked
 *   car, a spot in the yard, a manhole in the cold, a passage arch at night or in the rain. They sit, lie, wash,
 *   stretch, now and then walk to another seat; they watch a person from 6 m and the pigeons; the shy ones walk
 *   off at 3-4 m (run when chased) and slip into a vent or an arch; the tame ones come over with the tail up
 *   when the person stands still. Two cats of the Hermitage lie in the Great Courtyard in summer; two bronze cats
 *   sit on their ledges on Малая Садовая.
 * - Agents exist only within the simulation radius; a cat never appears in view (it comes in while the place is
 *   out of sight, or out of a hole), rats appear and vanish at their holes.
 *
 * The world is reached through a small interface `W` (see `AnimalSim` constructor) so this file runs in tests.
 */
import { hashFloat, rng } from '../../core/rng.js';
import { RAT, CAT, CAT_COATS, RAT_LOOKS, COAT, pickShare, ratActivity, catActivity, shelterShare } from './species.js';
import { Poser, CAT_POSE, RAT_POSE } from './pose.js';
import { S, HOLE, WALL } from './sites.js';

/** Rat states. */
export const RST = Object.freeze({ OUT: 0, RUN: 1, PAUSE: 2, SITUP: 3, FREEZE: 4, FLEE: 5, HOME: 6, GONE: 7 });
/** Cat states. */
export const CST = Object.freeze({ REST: 0, WALK: 1, WATCH: 2, APPROACH: 3, GREET: 4, FLEE: 5, LEAVE: 6, JUMP: 7, GONE: 8, STATUE: 9 });
/** Colony kinds. */
export const COLONY = Object.freeze({ BIN: 0, BANK: 1, HEDGE: 2 });
/** Cat seat kinds. */
export const SEAT = Object.freeze({ YARD: 0, SILL: 1, VENT: 2, BONNET: 3, MANHOLE: 4, ARCH: 5, BRONZE: 6, HERMITAGE: 7 });

/** Probability of a sortie per hour of darkness (life.md 7.2): per bin enclosure, per 100 m of bank, of hedge. */
const SORTIE = [0.25, 0.15, 0.1];
/** Bank and hedge colonies are this far apart (metres): the per-100 m rate is scaled by it. */
const COLONY_SPACING = [0, 45, 30];
/** One cat in one yard out of three (life.md 7.3). */
const YARD_CAT = 1 / 3;
/** A cat in a street arch at night, per arch. */
const ARCH_CAT = 0.12;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
/** Compass yaw of a direction in the world (x east, z south). */
const yawOf = (dx, dz) => Math.atan2(dx, -dz);

/**
 * How many rats of a colony are out at an absolute hour (`day * 24 + hour`): each hour of the colony's life has
 * its own draw; a sortie starts at a random minute of the hour and lasts 30-75 minutes, with 1-3 rats.
 * @param {string} key colony id
 * @param {number} abs absolute time in hours
 * @param {number} p sortie probability for this hour (rate x activity x density)
 * @returns {number} rats out now (0..3)
 */
export function ratsOut(key, abs, p) {
  const h = Math.floor(abs);
  // a sortie lasts 30-75 min [E: life.md gives the rate, not the length; long enough that a yard at night
  // has its rats out about one visit in four to five, the October-November peak one in two or three]
  for (let s = h - 2; s <= h; s++) {
    if (hashFloat('rat-sortie', key, s) >= p) continue;
    const start = s + hashFloat('rat-start', key, s);
    const dur = (30 + 45 * hashFloat('rat-dur', key, s)) / 60;
    if (abs >= start && abs < start + dur) {
      const u = hashFloat('rat-n', key, s);
      return u < 0.5 ? 1 : u < 0.82 ? 2 : 3;
    }
  }
  return 0;
}

/**
 * Is the cat of a yard (or an arch) out now? The cat is the same every day (`catLook`); whether it is out today,
 * and in which 90-minute slot, is drawn per day and slot.
 * @param {string} key @param {number} day @param {number} hour
 * @param {number} today chance the place has its cat out today @param {number} now chance per slot (activity)
 * @returns {number} -1 when not out, else a slot number (seat choice draws on it)
 */
export function catOut(key, day, hour, today, now) {
  if (hashFloat('cat-day', key, day) >= today) return -1;
  const slot = Math.floor(hour / 1.5);
  if (hashFloat('cat-slot', key, day, slot) >= now) return -1;
  return slot;
}

/** Coat, temper and size of the cat of a place: stable across days. */
export function catLook(key) {
  const coat = pickShare(CAT_COATS, hashFloat('cat-coat', key));
  return { coat, tame: hashFloat('cat-tame', key) < CAT.tame, scale: lerp(CAT.scale[0], CAT.scale[1], hashFloat('cat-size', key)), seed: hashFloat('cat-seed', key) };
}

/* --------------------------------------------------------------------------------------------- rats */

/**
 * A rat colony: a line (a wall foot, a bank, a hedge) with a hole on it and a feeding spot.
 * Positions on the line: `a + d * s + n * off`, `n` pointing away from the wall (into the yard, into the water).
 */
class Colony {
  constructor(key, kind, x, z) {
    this.key = key;
    this.kind = kind;
    this.x = x;
    this.z = z;
    this.ready = false;
    this.ax = 0;
    this.az = 0;
    this.dx = 1;
    this.dz = 0;
    this.nx = 0;
    this.nz = 1;
    this.len = 1;
    /** s of the feeding spot and how far from the wall it is. */
    this.feedS = 0;
    this.feedOff = 0.12;
    /** s of the hole, -1: a hole at the end of the line, behind the bins. */
    this.holeS = 0;
    /** Hole decal: kind (0 none), world position, facing, size. */
    this.hole = { kind: 0, x: 0, y: 0, z: 0, nx: 0, nz: 1, size: 0.25 };
    /** Swimming colony: the rats move in the water along the wall; `landing` s range on the steps. */
    this.swim = false;
    this.landA = 0;
    this.landB = -1;
    this.landY = 0;
    this.waterY = 0;
  }

  point(s, off, out) {
    out.x = this.ax + this.dx * s + this.nx * off;
    out.z = this.az + this.dz * s + this.nz * off;
    return out;
  }
}

const _p = { x: 0, z: 0 };

class Rat {
  constructor(key, colony, k, sim) {
    this.key = key;
    this.colony = colony;
    this.kind = 'rat';
    const seed = hashFloat('rat-seed', key);
    this.seed = seed;
    this.R = rng('rat', key);
    this.poser = new Poser('rat', seed);
    this.look = pickShare(RAT_LOOKS, hashFloat('rat-look', key));
    this.scale = lerp(RAT.scale[0], RAT.scale[1], hashFloat('rat-size', key));
    this.bold = hashFloat('rat-bold', key) < 0.25;
    this.s = colony.holeS;
    this.off = colony.swim ? 0.18 : 0.1;
    this.ts = this.s;
    this.toff = this.off;
    this.v = 0;
    this.state = RST.OUT;
    this.t = 0.2 + k * 0.7;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.alive = true;
    this.leaving = false;
    this.inWater = colony.swim;
    this.squeakT = 5 + this.R.next() * 30;
    colony.point(this.s, this.off, _p);
    this.x = _p.x;
    this.z = _p.z;
    this.y = sim.W.ground(this.x, this.z);
    this.yaw = yawOf(colony.nx, colony.nz);
    this.visibleT = 0;
  }
}

/* --------------------------------------------------------------------------------------------- cats */

class Cat {
  constructor(key, look, seat, sim) {
    this.key = key;
    this.kind = 'cat';
    this.coat = look.coat;
    this.tame = look.tame;
    this.scale = look.scale;
    this.seed = look.seed;
    this.R = rng('cat', key, sim.day);
    this.poser = new Poser('cat', this.seed);
    this.seat = seat;
    this.x = seat.x;
    this.y = seat.y;
    this.z = seat.z;
    this.yaw = seat.yaw;
    this.state = seat.kind === SEAT.BRONZE ? CST.STATUE : CST.REST;
    this.t = 2 + this.R.next() * 6;
    this.perched = seat.perched;
    this.tx = seat.x;
    this.tz = seat.z;
    this.v = 0;
    this.alive = true;
    this.leaving = false;
    this.stillT = 0;
    this.greeted = false;
    this.sprintT = 0;
    this.meowT = 20 + this.R.next() * 60;
    this.jump = null;
    this.watchBird = 0;
    this.fight = 0;
    const p = this.poser;
    if (seat.kind === SEAT.BRONZE) {
      p.setPosture(CAT_POSE.SIT);
      p.w.set(p.wt);
      p.eyes = 1;
    } else {
      this._restPosture();
      p.w.set(p.wt);
    }
  }

  _restPosture() {
    const s = this.seat;
    const u = this.R.next();
    let k = CAT_POSE.SIT;
    if (s.kind === SEAT.SILL || s.kind === SEAT.BONNET || s.kind === SEAT.MANHOLE) k = u < 0.6 ? CAT_POSE.LOAF : CAT_POSE.SIT;
    else if (s.kind === SEAT.HERMITAGE) k = u < 0.45 ? CAT_POSE.SPHINX : u < 0.8 ? CAT_POSE.LOAF : CAT_POSE.SIT;
    else if (s.kind === SEAT.ARCH) k = u < 0.7 ? CAT_POSE.SIT : CAT_POSE.LOAF;
    else k = u < 0.45 ? CAT_POSE.SIT : u < 0.75 ? CAT_POSE.LOAF : CAT_POSE.SPHINX;
    this.poser.setPosture(k);
    this.posture = k;
  }
}

/* --------------------------------------------------------------------------------------------- the simulation */

/**
 * @typedef {Object} AnimalWorld what the simulation asks the world
 * @property {(x: number, z: number, yRef?: number) => number} ground height of the walkable surface
 * @property {(x: number, z: number) => boolean} water
 * @property {(x: number, z: number) => number} waterY
 * @property {(x: number, z: number, r: number, y: number) => boolean} blocked a wall or a solid at the point
 * @property {(x: number, y: number, z: number, r: number) => boolean} inView inside the camera frustum
 * @property {(name: string, x: number, y: number, z: number, gain: number, o?: Object) => void} sound
 * @property {(x: number, z: number, r: number, out: Array<Object>) => number} cars parked cars: `{x, y, z, yaw}`
 *   of the bonnet top and the car's compass heading
 * @property {(x: number, z: number, r: number) => {x: number, z: number}|null} birds nearest ground flock
 * @property {(x: number, z: number, r: number) => void} flush startle the birds there
 * @property {boolean} props benches and manholes are drawn
 */

export class AnimalSim {
  /**
   * @param {AnimalWorld} W
   * @param {{caps?: {rat: number, cat: number}, places?: Object, toWorld?: Function, waterLevel?: number}} [opts]
   */
  constructor(W, opts = {}) {
    this.W = W;
    this.caps = opts.caps || { rat: 12, cat: 10 };
    this.waterLevel = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
    /** @type {Map<string, {key: string, sites: Object, x0: number, z0: number, x1: number, z1: number, colonies: Colony[]}>} */
    this.tiles = new Map();
    /** @type {Map<string, Rat>} */
    this.rats = new Map();
    /** @type {Map<string, Cat>} */
    this.cats = new Map();
    this.density = { rat: 1, cat: 1 };
    this.radius = { rat: 55, cat: 60 };
    this.day = 172;
    this.hour = 12;
    this.abs = 0;
    this.env = { sunAlt: 30, rain: 0, snow: 0, temp: 10, night: 0, wet: 0 };
    this.player = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, still: 0, active: true, flying: false };
    this._scanT = 0;
    /** Draw distance of the cats: a cat never appears in view nearer than this. */
    this.drawCat = 50;
    this.counts = { rats: 0, cats: 0, colonies: 0, yards: 0, spawnedRats: 0, spawnedCats: 0, fled: 0, hid: 0 };
    this.places = opts.places || null;
    this.toWorld = opts.toWorld || null;
    this._bronze = [];
    this._hermitage = null;
    if (this.places && this.toWorld) {
      for (const b of this.places.bronze || []) {
        const p = this.toWorld(b.lat, b.lon);
        this._bronze.push({ ...b, x: p.x, z: p.z });
      }
      if (this.places.hermitage) {
        const h = this.places.hermitage;
        const p = this.toWorld(h.lat, h.lon);
        this._hermitage = { ...h, x: p.x, z: p.z };
      }
    }
    this._cars = [];
    for (let k = 0; k < 16; k++) this._cars.push({ x: 0, y: 0, z: 0, yaw: 0, d: 0 });
  }

  /* ---------------------------------------------------------------- tiles */

  /** Sites of a tile arrived (sites.js records, world coordinates). */
  addTile(key, sites, bounds) {
    const colonies = [];
    const b = sites.bins;
    for (let k = 0; k < b.length; k += S.BIN) colonies.push(new Colony(`${key}:b${k / S.BIN}`, COLONY.BIN, b[k], b[k + 1]));
    // banks: one colony per COLONY_SPACING metres of bank
    const bk = sites.banks;
    let last = null;
    for (let k = 0; k < bk.length; k += S.BANK) {
      if (last && Math.hypot(bk[k] - last[0], bk[k + 1] - last[1]) < COLONY_SPACING[COLONY.BANK]) continue;
      last = [bk[k], bk[k + 1]];
      const c = new Colony(`${key}:w${k / S.BANK}`, COLONY.BANK, bk[k], bk[k + 1]);
      c.nx = bk[k + 2];
      c.nz = bk[k + 3];
      colonies.push(c);
    }
    const hd = sites.hedges;
    last = null;
    for (let k = 0; k < hd.length; k += S.HEDGE) {
      if (last && Math.hypot(hd[k] - last[0], hd[k + 1] - last[1]) < COLONY_SPACING[COLONY.HEDGE]) continue;
      last = [hd[k], hd[k + 1]];
      const c = new Colony(`${key}:h${k / S.HEDGE}`, COLONY.HEDGE, hd[k], hd[k + 1]);
      c.nx = hd[k + 2];
      c.nz = hd[k + 3];
      colonies.push(c);
    }
    this.tiles.set(key, { key, sites, x0: bounds.x0, z0: bounds.z0, x1: bounds.x1, z1: bounds.z1, colonies });
  }

  removeTile(key) {
    this.tiles.delete(key);
  }

  /** Nearest wall of a tile to a point: index or -1. */
  _nearestWall(sites, x, z, maxD, kindMask = 3) {
    const W = sites.walls;
    let best = -1;
    let bd = maxD * maxD;
    for (let k = 0; k < W.length; k += S.WALL) {
      if (!(W[k + 7] & kindMask)) continue;
      const ax = W[k];
      const az = W[k + 1];
      const dx = W[k + 2] - ax;
      const dz = W[k + 3] - az;
      const L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
      const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
      if (d < bd) {
        bd = d;
        best = k / S.WALL;
      }
    }
    return best;
  }

  /** Lay out a colony's line and hole the first time it is needed (ground probes for the banks). */
  _prepare(tile, c) {
    if (c.ready) return c.ready !== 'bad';
    const W = this.W;
    const sites = tile.sites;
    c.ready = 'bad';
    if (c.kind === COLONY.BIN) {
      // the wall with the nearest vent within reach, else the nearest courtyard wall
      const H = sites.holes;
      let hk = -1;
      let hd = RAT.holeReach * RAT.holeReach;
      for (let k = 0; k < H.length; k += S.HOLE) {
        const d = (H[k] - c.x) ** 2 + (H[k + 2] - c.z) ** 2;
        if (d < hd) {
          hd = d;
          hk = k;
        }
      }
      const wi = hk >= 0 ? H[hk + 6] : this._nearestWall(sites, c.x, c.z, 4, WALL.COURT);
      if (wi < 0) return false;
      const w = sites.walls;
      const o = wi * S.WALL;
      const L = w[o + 9];
      c.ax = w[o];
      c.az = w[o + 1];
      c.dx = (w[o + 2] - w[o]) / L;
      c.dz = (w[o + 3] - w[o + 1]) / L;
      c.nx = w[o + 4];
      c.nz = w[o + 5];
      c.len = L;
      const fs = (c.x - c.ax) * c.dx + (c.z - c.az) * c.dz;
      c.feedS = clamp(fs, 0.3, L - 0.3);
      c.feedOff = clamp((c.x - c.ax) * c.nx + (c.z - c.az) * c.nz, 0.12, 1.6);
      if (hk >= 0) {
        c.holeS = clamp((H[hk] - c.ax) * c.dx + (H[hk + 2] - c.az) * c.dz, 0.2, L - 0.2);
        c.hole.kind = 0; // the vent is drawn from the tile's holes already
      } else {
        // behind the bin enclosure, at the nearer end of the wall
        c.holeS = c.feedS < L / 2 ? 0.25 : L - 0.25;
      }
      c.ready = true;
      return true;
    }
    if (c.kind === COLONY.HEDGE) {
      c.dx = -c.nz;
      c.dz = c.nx;
      c.len = 12;
      c.ax = c.x - c.dx * 6;
      c.az = c.z - c.dz * 6;
      c.feedS = 6 + (hashFloat('hedge-feed', c.key) - 0.5) * 6;
      c.feedOff = 0.5 + hashFloat('hedge-off', c.key) * 0.8;
      c.holeS = 6 + (hashFloat('hedge-hole', c.key) - 0.5) * 8;
      c.point(c.holeS, -0.12, _p);
      c.hole.kind = HOLE.BURROW;
      c.hole.x = _p.x;
      c.hole.z = _p.z;
      c.hole.y = W.ground(_p.x, _p.z);
      c.hole.nx = c.nx;
      c.hole.nz = c.nz;
      c.hole.size = 0.11;
      // the line must be open ground: probe a few points
      for (let s = 0; s <= 12; s += 3) {
        c.point(s, 0.2, _p);
        if (W.water(_p.x, _p.z) || W.blocked(_p.x, _p.z, 0.1, W.ground(_p.x, _p.z) + 0.05)) return false;
      }
      c.ready = true;
      return true;
    }
    // a bank: along the wall face, the water on the +n side; find the steps of a descent nearby
    c.dx = -c.nz;
    c.dz = c.nx;
    c.len = 20;
    c.ax = c.x - c.dx * 10;
    c.az = c.z - c.dz * 10;
    const wy = W.waterY(c.x + c.nx * 1.5, c.z + c.nz * 1.5);
    c.waterY = wy;
    let a = -1;
    let b = -1;
    let ly = 0;
    for (let s = 0; s <= 20; s += 0.5) {
      c.point(s, -0.9, _p);
      const g = W.ground(_p.x, _p.z, wy + 0.5);
      if (g < wy + 0.9 && g > wy + 0.05 && !W.water(_p.x, _p.z)) {
        if (a < 0) a = s;
        b = s;
        ly = g;
      }
    }
    c.swim = true;
    if (a >= 0 && b - a >= 1) {
      c.landA = a;
      c.landB = b;
      c.landY = ly;
      c.feedS = (a + b) / 2;
      c.feedOff = -0.7;
    } else {
      c.landB = -1;
      c.feedS = 10;
      c.feedOff = 0.2;
    }
    // the drain outlet: in the wall face a few metres along, just above the water
    const hs = c.landB >= 0 ? (c.landB + 2.5 < 19 ? c.landB + 2.5 : c.landA - 2.5) : 10 + (hashFloat('drain', c.key) - 0.5) * 10;
    c.holeS = clamp(hs, 0.5, 19.5);
    c.point(c.holeS, 0.015, _p);
    c.hole.kind = HOLE.DRAIN;
    c.hole.x = _p.x;
    c.hole.z = _p.z;
    c.hole.y = wy + 0.42;
    c.hole.nx = c.nx;
    c.hole.nz = c.nz;
    c.hole.size = 0.16;
    c.ready = true;
    return true;
  }

  /* ---------------------------------------------------------------- who is out */

  _scan() {
    const P = this.player;
    const rr = this.radius.rat;
    const cr = this.radius.cat;
    const env = this.env;
    const ratAct = ratActivity({ hour: this.hour, sunAlt: env.sunAlt, day: this.day, rain: env.rain, snow: env.snow });
    const dark = env.night;
    const catAct = catActivity({ hour: this.hour, sunAlt: env.sunAlt, rain: env.rain, snow: env.snow, temp: env.temp });
    const shelter = shelterShare({ rain: env.rain, snow: env.snow });
    const cold = env.temp < 2 || env.snow > 0.2;
    /** @type {Array<{key: string, d: number, colony: Colony, k: number}>} */
    const wantRats = [];
    /** @type {Array<{key: string, d: number, seat: Object, look: Object}>} */
    const wantCats = [];
    let colonies = 0;
    let yards = 0;
    for (const tile of this.tiles.values()) {
      const dx = Math.max(tile.x0 - P.x, 0, P.x - tile.x1);
      const dz = Math.max(tile.z0 - P.z, 0, P.z - tile.z1);
      const td = Math.hypot(dx, dz);
      if (td > Math.max(rr, cr)) continue;
      // ---- rats
      if (this.density.rat > 0 && td <= rr) {
        for (const c of tile.colonies) {
          const d = Math.hypot(c.x - P.x, c.z - P.z);
          if (d > rr) continue;
          colonies++;
          // by day only the bins of the yards, and only the bold few (1/20 as often, life.md 7.2)
          let act = ratAct;
          if (c.kind !== COLONY.BIN) act *= clamp((dark - 0.2) / 0.5, 0, 1);
          let p = SORTIE[c.kind] * act * this.density.rat;
          if (c.kind !== COLONY.BIN) p *= COLONY_SPACING[c.kind] / 100;
          // the rats of a yard keep in while someone stands in the middle of it
          const n = ratsOut(c.key, this.abs, Math.min(0.95, p));
          if (!n) continue;
          if (!this._prepare(tile, c)) continue;
          for (let k = 0; k < n; k++) wantRats.push({ key: `${c.key}:${k}`, d, colony: c, k });
        }
      }
      // ---- cats
      if (this.density.cat > 0 && td <= cr) {
        const s = tile.sites;
        const Y = s.yards;
        for (let k = 0; k < Y.length; k += S.YARD) {
          const yi = k / S.YARD;
          const d = Math.hypot(Y[k] - P.x, Y[k + 1] - P.z);
          if (d > cr + 10) continue;
          yards++;
          const key = `${tile.key}:y${yi}`;
          const slot = catOut(key, this.day, this.hour, YARD_CAT * this.density.cat, catAct);
          if (slot < 0) continue;
          const seat = this._seat(tile, yi, key, slot, shelter, cold);
          if (!seat) continue;
          const sd = Math.hypot(seat.x - P.x, seat.z - P.z);
          if (sd > cr) continue;
          wantCats.push({ key, d: sd, seat, look: catLook(key) });
        }
        // arches at night (and in the rain): a pair of eyes in the dark
        const A = s.arches;
        const archP = ARCH_CAT * this.density.cat * Math.max(dark, shelter * 0.6);
        if (archP > 0.001) {
          for (let k = 0; k < A.length; k += S.ARCH) {
            if (!A[k + 6]) continue;
            const ai = k / S.ARCH;
            const key = `${tile.key}:a${ai}`;
            if (hashFloat('arch-cat', key, this.day, Math.floor(this.hour / 2)) >= archP) continue;
            const depth = Math.min(2.2, 0.8 + hashFloat('arch-depth', key) * 1.6);
            const x = A[k] + A[k + 2] * depth + (hashFloat('arch-side', key) - 0.5) * Math.min(1, A[k + 4] * 0.4) * -A[k + 3];
            const z = A[k + 1] + A[k + 3] * depth + (hashFloat('arch-side', key) - 0.5) * Math.min(1, A[k + 4] * 0.4) * A[k + 2];
            const d = Math.hypot(x - P.x, z - P.z);
            if (d > cr) continue;
            const y = this.W.ground(x, z, 1);
            wantCats.push({ key, d, seat: { kind: SEAT.ARCH, x, y, z, yaw: yawOf(-A[k + 2], -A[k + 3]), perched: false, yard: A[k + 7], tile, arch: k }, look: catLook(key) });
          }
        }
      }
    }
    // the Hermitage cats
    const H = this._hermitage;
    if (H && this.density.cat > 0 && Math.hypot(H.x - P.x, H.z - P.z) < cr + H.r) {
      const month = monthOf(this.day);
      const dry = env.rain < 0.05 && env.wet < 0.4;
      const summer = month >= H.summer[0] && month <= H.summer[1] && dry;
      const range = summer ? H.cats : H.other;
      const n = range[0] + Math.floor(hashFloat('hermitage-n', this.day) * (range[1] - range[0] + 1));
      const day = env.sunAlt > -4;
      for (let k = 0; k < n && day; k++) {
        const key = `hermitage:${k}`;
        const seat = this._hermitageSeat(key, k);
        if (!seat) continue;
        const d = Math.hypot(seat.x - P.x, seat.z - P.z);
        if (d > cr) continue;
        const look = catLook(key);
        // a few of them are the tame old residents
        wantCats.push({ key, d, seat, look });
      }
    }
    // the bronze cats of Малая Садовая: always there
    for (const b of this._bronze) {
      const d = Math.hypot(b.x - P.x, b.z - P.z);
      if (d > cr) continue;
      const seat = this._bronzeSeat(b);
      if (seat) wantCats.push({ key: `bronze:${b.id}`, d, seat, look: { coat: COAT.bronze, tame: false, scale: 0.82, seed: hashFloat('bronze', b.id) } });
    }
    this.counts.colonies = colonies;
    this.counts.yards = yards;
    this._reconcile(wantRats, wantCats);
  }

  /** A cat's seat for a 90-minute slot: chosen among what the yard offers. */
  _seat(tile, yi, key, slot, shelter, cold) {
    const s = tile.sites;
    const W = this.W;
    const u = hashFloat('cat-seat', key, this.day, slot);
    const pick = (list, stride, filter) => {
      const ids = [];
      for (let k = 0; k < list.length; k += stride) if (filter(k)) ids.push(k);
      if (!ids.length) return -1;
      return ids[Math.floor(hashFloat('cat-pick', key, this.day, slot, stride) * ids.length)];
    };
    // in the rain the cat of the yard sits in the yard's arch
    if (shelter > 0.3 && hashFloat('cat-shelter', key, this.day, slot) < shelter) {
      const k = pick(s.arches, S.ARCH, (k) => s.arches[k + 7] === yi);
      if (k >= 0) {
        const A = s.arches;
        const x = A[k] + A[k + 2] * 1.2;
        const z = A[k + 1] + A[k + 3] * 1.2;
        return { kind: SEAT.ARCH, x, y: W.ground(x, z, 1), z, yaw: yawOf(-A[k + 2], -A[k + 3]), perched: false, yard: yi, tile, arch: k };
      }
    }
    // the bonnet of a parked car near the yard in the cold or at dusk (the engine is warm)
    if ((cold || this.env.night > 0.3) && u < 0.3) {
      const Y = s.yards;
      const o = yi * S.YARD;
      const n = W.cars(Y[o], Y[o + 1], 30, this._cars);
      if (n > 0) {
        const c = this._cars[Math.floor(hashFloat('cat-car', key, this.day, slot) * n)];
        return { kind: SEAT.BONNET, x: c.x, y: c.y, z: c.z, yaw: c.yaw + (hashFloat('cat-car-yaw', key) < 0.5 ? 0 : Math.PI / 2), perched: true, yard: yi, tile };
      }
    }
    if (u < 0.4) {
      const k = pick(s.sills, S.SILL, (k) => s.sills[k + 8] === yi);
      if (k >= 0) {
        const L = s.sills;
        const flip = hashFloat('cat-sill-dir', key, this.day) < 0.5 ? 1 : -1;
        return { kind: SEAT.SILL, x: L[k], y: L[k + 1], z: L[k + 2], yaw: yawOf(L[k + 3] * flip, L[k + 4] * flip), perched: true, yard: yi, tile, nx: L[k + 5], nz: L[k + 6] };
      }
    }
    if (u < 0.65) {
      const k = pick(s.holes, S.HOLE, (k) => s.holes[k + 5] === HOLE.VENT && s.walls[s.holes[k + 6] * S.WALL + 6] === yi);
      if (k >= 0) {
        const H = s.holes;
        const x = H[k] + H[k + 3] * 0.32;
        const z = H[k + 2] + H[k + 4] * 0.32;
        return { kind: SEAT.VENT, x, y: W.ground(x, z), z, yaw: yawOf(H[k + 3], H[k + 4]), perched: false, yard: yi, tile };
      }
    }
    if (cold && this.W.props) {
      const M = s.manholes;
      const Y = s.yards;
      const o = yi * S.YARD;
      for (let k = 0; k < M.length; k += S.MANHOLE) {
        if (Math.hypot(M[k] - Y[o], M[k + 1] - Y[o + 1]) < 25) {
          return { kind: SEAT.MANHOLE, x: M[k], y: W.ground(M[k], M[k + 1]), z: M[k + 1], yaw: hashFloat('mh', key) * TAU, perched: false, yard: yi, tile };
        }
      }
    }
    // a spot in the yard
    const Y = s.yards;
    const o = yi * S.YARD;
    const first = Y[o + 5];
    const count = Y[o + 6];
    if (!count) return null;
    const pk = (first + Math.floor(hashFloat('cat-pt', key, this.day, slot) * count)) * S.PT;
    const x = s.pts[pk];
    const z = s.pts[pk + 1];
    return { kind: SEAT.YARD, x, y: W.ground(x, z), z, yaw: hashFloat('cat-yaw', key, this.day, slot) * TAU, perched: false, yard: yi, tile };
  }

  _hermitageSeat(key, k) {
    const H = this._hermitage;
    // points of the yards within the place's radius, drawn by the cat's number
    const cand = [];
    for (const tile of this.tiles.values()) {
      const s = tile.sites;
      const Y = s.yards;
      for (let o = 0; o < Y.length; o += S.YARD) {
        if (Math.hypot(Y[o] - H.x, Y[o + 1] - H.z) > H.r) continue;
        for (let q = 0; q < Y[o + 6]; q++) cand.push([tile, (Y[o + 5] + q) * S.PT]);
      }
    }
    if (!cand.length) return null;
    const [tile, pk] = cand[Math.floor(hashFloat('hermitage-pt', key, this.day) * cand.length)];
    const x = tile.sites.pts[pk];
    const z = tile.sites.pts[pk + 1];
    return { kind: SEAT.HERMITAGE, x, y: this.W.ground(x, z), z, yaw: hashFloat('hermitage-yaw', key, this.day) * TAU, perched: false, yard: tile.sites.pts[pk + 2], tile };
  }

  _bronzeSeat(b) {
    // the street wall nearest to the point: the cat sits on its ledge, looking across the street
    for (const tile of this.tiles.values()) {
      if (b.x < tile.x0 - 5 || b.x > tile.x1 + 5 || b.z < tile.z0 - 5 || b.z > tile.z1 + 5) continue;
      const wi = this._nearestWall(tile.sites, b.x, b.z, 12, WALL.STREET);
      if (wi < 0) continue;
      const w = tile.sites.walls;
      const o = wi * S.WALL;
      const L = w[o + 9];
      const dx = (w[o + 2] - w[o]) / L;
      const dz = (w[o + 3] - w[o + 1]) / L;
      const t = clamp((b.x - w[o]) * dx + (b.z - w[o + 1]) * dz, 0.5, L - 0.5);
      const nx = w[o + 4];
      const nz = w[o + 5];
      const ground = this.W.ground(w[o] + dx * t + nx * 1, w[o + 1] + dz * t + nz * 1);
      const belt = w[o + 8];
      const y = b.belt && belt > ground + 2.5 ? belt : ground + b.y;
      const x = w[o] + dx * t + nx * 0.17;
      const z = w[o + 1] + dz * t + nz * 0.17;
      return { kind: SEAT.BRONZE, x, y, z, yaw: yawOf(nx, nz), perched: true, yard: -1, tile };
    }
    return null;
  }

  _reconcile(wantRats, wantCats) {
    const W = this.W;
    wantRats.sort((a, b) => a.d - b.d);
    wantCats.sort((a, b) => a.d - b.d);
    const keepR = new Set();
    for (let k = 0; k < wantRats.length && keepR.size < this.caps.rat; k++) keepR.add(wantRats[k].key);
    const keepC = new Set();
    for (let k = 0; k < wantCats.length && keepC.size < this.caps.cat; k++) keepC.add(wantCats[k].key);
    // retire: rats go home, cats leave when out of sight
    for (const r of this.rats.values()) if (!keepR.has(r.key)) r.leaving = true;
    for (const c of this.cats.values()) if (!keepC.has(c.key)) c.leaving = true;
    // spawn: rats come out of their hole; cats appear only out of sight
    for (const w of wantRats) {
      if (!keepR.has(w.key)) continue;
      const r = this.rats.get(w.key);
      if (r) {
        r.leaving = false;
        continue;
      }
      if (this.rats.size >= this.caps.rat) continue;
      const nr = new Rat(w.key, w.colony, w.k, this);
      this.rats.set(w.key, nr);
      this.counts.spawnedRats++;
    }
    for (const w of wantCats) {
      if (!keepC.has(w.key)) continue;
      const c = this.cats.get(w.key);
      if (c) {
        c.leaving = false;
        continue;
      }
      if (this.cats.size >= this.caps.cat) continue;
      const s = w.seat;
      // never pop into view: wait until the seat is out of sight (the statues are always there)
      if (s.kind !== SEAT.BRONZE && W.inView(s.x, s.y + 0.15, s.z, 0.4) && w.d < this.drawCat + 5) continue;
      // a seat inside a wall or on the water is no seat
      if (s.kind !== SEAT.BRONZE && !s.perched && (W.water(s.x, s.z) || W.blocked(s.x, s.z, 0.12, s.y + 0.05))) continue;
      this.cats.set(w.key, new Cat(w.key, w.look, s, this));
      this.counts.spawnedCats++;
    }
  }

  /* ---------------------------------------------------------------- update */

  /**
   * @param {number} dt seconds
   * @param {{day: number, hour: number, sunAlt: number, rain: number, snow: number, temp: number, night: number,
   *   wet: number}} env
   * @param {{x: number, y: number, z: number, vx: number, vz: number, flying?: boolean}} player
   */
  update(dt, env, player) {
    this.day = env.day;
    this.hour = env.hour;
    this.abs = env.day * 24 + env.hour;
    const e = this.env;
    e.sunAlt = env.sunAlt;
    e.rain = env.rain;
    e.snow = env.snow;
    e.temp = env.temp;
    e.night = env.night;
    e.wet = env.wet;
    const P = this.player;
    P.x = player.x;
    P.y = player.y;
    P.z = player.z;
    P.vx = player.vx || 0;
    P.vz = player.vz || 0;
    P.speed = Math.hypot(P.vx, P.vz);
    P.flying = !!player.flying;
    P.still = P.speed < 0.25 && !P.flying ? P.still + dt : 0;
    this._scanT -= dt;
    if (this._scanT <= 0) {
      this._scanT = 0.5;
      this._scan();
    }
    const far = Math.max(this.radius.rat, this.radius.cat) + 15;
    for (const r of this.rats.values()) {
      this._rat(r, dt);
      if (!r.alive || Math.hypot(r.x - P.x, r.z - P.z) > far) {
        this.rats.delete(r.key);
      }
    }
    for (const c of this.cats.values()) {
      this._cat(c, dt);
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      // a cat whose time is over goes when nobody sees it
      const gone = (d > far || (c.leaving && c.state !== CST.STATUE)) && !this.W.inView(c.x, c.y + 0.15, c.z, 0.5);
      if (!c.alive || gone || d > far + 30) this.cats.delete(c.key);
    }
    this.counts.rats = this.rats.size;
    this.counts.cats = this.cats.size;
  }

  /* ---------------------------------------------------------------- a rat */

  _rat(r, dt) {
    const c = r.colony;
    const W = this.W;
    const P = this.player;
    const p = r.poser;
    const R = r.R;
    const d = Math.hypot(P.x - r.x, P.z - r.z);
    // the person: alarm within 6-8 m unless standing still far off; a person in the air does not count
    const alarm = !P.flying && P.y - r.y < 4 && d < lerp(RAT.alarm[0], RAT.alarm[1], r.seed) && !(P.still > 2 && d > RAT.ignoreStill);
    r.t -= dt;
    if (alarm && r.state !== RST.FREEZE && r.state !== RST.FLEE && r.state !== RST.HOME && r.state !== RST.GONE) {
      r.state = RST.FREEZE;
      r.t = lerp(RAT.freeze[0], RAT.freeze[1], R.next()) * (P.speed > 3 ? 0.4 : 1);
      r.v = 0;
      this.counts.fled++;
    }
    if (r.leaving && (r.state === RST.RUN || r.state === RST.PAUSE || r.state === RST.SITUP)) {
      r.state = RST.HOME;
      r.ts = c.holeS;
      r.toff = c.swim ? 0.18 : 0.1;
    }
    switch (r.state) {
      case RST.OUT:
        if (r.t <= 0) this._ratNext(r);
        break;
      case RST.PAUSE:
      case RST.SITUP:
        r.v = 0;
        if (r.t <= 0) this._ratNext(r);
        break;
      case RST.RUN:
        if (this._ratMove(r, dt)) {
          r.state = R.next() < 0.22 && !r.inWater ? RST.SITUP : RST.PAUSE;
          r.t = lerp(RAT.pause[0], RAT.pause[1], R.next());
        }
        break;
      case RST.FREEZE:
        r.v = 0;
        if (r.t <= 0) {
          r.state = RST.FLEE;
          r.ts = c.holeS;
          r.toff = c.swim ? 0.18 : 0.08;
          r.v = lerp(RAT.sprint[0], RAT.sprint[1], R.next());
          if (R.next() < 0.5) W.sound('rat.squeak', r.x, r.y, r.z, 0.7);
        }
        break;
      case RST.FLEE:
      case RST.HOME:
        if (r.state === RST.HOME) r.v = r.inWater ? RAT.swim : lerp(RAT.explore[0], RAT.explore[1], r.seed);
        if (this._ratMove(r, dt)) {
          r.state = RST.GONE;
          r.alive = false;
          this.counts.hid++;
        }
        break;
      default:
        break;
    }
    // pose
    const moving = r.v > 0.05 && (r.state === RST.RUN || r.state === RST.FLEE || r.state === RST.HOME);
    p.speed = moving ? (r.inWater ? 0.6 : r.v) : 0;
    p.rate = r.state === RST.FLEE || r.state === RST.FREEZE ? 10 : 5;
    if (r.state === RST.SITUP) p.setPosture(RAT_POSE.SITUP);
    else if (r.state === RST.FREEZE) p.setPosture(RAT_POSE.CROUCH);
    else p.setPosture(RAT_POSE.STAND);
    p.tailStraight = r.state === RST.FLEE ? 1 : 0;
    p.sniff = r.state === RST.PAUSE || r.state === RST.SITUP || r.state === RST.OUT ? 1 : 0.2;
    p.ears = r.state === RST.FREEZE || r.state === RST.FLEE ? 0.7 : 0;
    p.lookPitch = r.state === RST.SITUP ? 0.25 : r.state === RST.PAUSE ? 0.1 + 0.15 * Math.sin(r.t * 3 + r.seed * 9) : 0;
    p.lookYaw = r.state === RST.PAUSE ? 0.5 * Math.sin(r.t * 1.7 + r.seed * 5) : r.state === RST.FREEZE ? clamp(angDiff(r.yaw, yawOf(P.x - r.x, P.z - r.z)), -0.8, 0.8) : 0;
    p.swim = r.inWater ? 0.045 : 0;
    p.step(dt);
    // occasional squeaks while out at night
    r.squeakT -= dt;
    if (r.squeakT <= 0) {
      r.squeakT = 20 + R.next() * 50;
      if (r.state === RST.PAUSE || r.state === RST.RUN) W.sound('rat.squeak', r.x, r.y, r.z, 0.35);
    }
  }

  /** Next move of a foraging rat: a short dash along the wall around the feeding spot, or out to it. */
  _ratNext(r) {
    const c = r.colony;
    const R = r.R;
    const toFeed = Math.abs(r.s - c.feedS) > 2.5;
    let ts;
    let toff;
    if (c.landB >= 0 && c.kind === COLONY.BANK) {
      // a descent: up and down the bottom steps, sometimes into the water and back
      if (r.inWater && R.next() < 0.7) {
        ts = clamp(r.s + (R.next() - 0.5) * 2, c.landA, c.landB);
        toff = -0.5 - R.next() * 0.6;
      } else if (!r.inWater && R.next() < 0.15) {
        ts = r.s + (R.next() - 0.5) * 3;
        toff = 0.2;
      } else {
        ts = toFeed ? c.feedS + (R.next() - 0.5) * 1.5 : clamp(r.s + (R.next() - 0.5) * 3, c.landA, c.landB);
        toff = -0.4 - R.next() * 0.9;
      }
    } else if (toFeed) {
      ts = c.feedS + (R.next() - 0.5) * 1.2;
      toff = c.swim ? 0.2 : 0.1;
    } else {
      const step = (0.5 + R.next() * 2) * (R.next() < 0.5 ? -1 : 1);
      ts = c.feedS + clamp(r.s + step - c.feedS, -4, 4);
      toff = c.swim ? 0.18 + R.next() * 0.3 : R.next() < 0.4 ? Math.min(c.feedOff, 0.1 + R.next() * 1.3) : 0.1;
    }
    r.ts = clamp(ts, 0.1, c.len - 0.1);
    r.toff = toff;
    r.state = RST.RUN;
    r.v = r.inWater ? RAT.swim : lerp(RAT.explore[0], RAT.explore[1], R.next());
  }

  /** Move a rat towards (ts, toff) on its line; returns true when there. */
  _ratMove(r, dt) {
    const c = r.colony;
    const ds = r.ts - r.s;
    const doff = r.toff - r.off;
    const dist = Math.hypot(ds, doff);
    // a rat crossing out from the wall leaves along the wall first: the along-wall part goes first
    let done = false;
    let step = r.v * dt;
    if (dist <= step || dist < 1e-4) {
      r.s = r.ts;
      r.off = r.toff;
      done = true;
    } else {
      const f = step / dist;
      r.s += ds * f;
      r.off += doff * f;
    }
    if (dist > 1e-4) {
      const fx = (c.dx * ds + c.nx * doff) / dist;
      const fz = (c.dz * ds + c.nz * doff) / dist;
      const target = yawOf(fx, fz);
      const turn = angDiff(r.yaw, target);
      r.yaw += clamp(turn, -12 * dt, 12 * dt);
    }
    c.point(r.s, r.off, _p);
    const W = this.W;
    r.x = _p.x;
    r.z = _p.z;
    if (c.swim) {
      const wet = r.off > 0.02;
      r.inWater = wet;
      r.y = wet ? c.waterY : c.landB >= 0 ? c.landY : W.ground(r.x, r.z, c.waterY + 0.5);
    } else {
      r.y = W.ground(r.x, r.z, r.y + 0.3);
    }
    return done;
  }

  /* ---------------------------------------------------------------- a cat */

  _cat(c, dt) {
    const W = this.W;
    const P = this.player;
    const p = c.poser;
    const R = c.R;
    if (c.state === CST.STATUE) {
      p.speed = 0;
      p.step(dt);
      return;
    }
    const dx = P.x - c.x;
    const dz = P.z - c.z;
    const d = Math.hypot(dx, dz);
    const sameLevel = !P.flying && Math.abs(P.y - c.y) < 2.5;
    const toward = d > 0.01 ? -(P.vx * dx + P.vz * dz) / d : 0;
    const chased = sameLevel && P.speed > 2.5 && toward > 1.5 && d < 9;
    const shyAt = lerp(CAT.shyAt[0], CAT.shyAt[1], c.seed);
    c.t -= dt;
    c.meowT -= dt;
    // ---- reactions
    if (c.state !== CST.FLEE && c.state !== CST.JUMP && c.state !== CST.GONE) {
      if (chased) {
        if (c.perched) this._catJumpDown(c);
        else this._catFlee(c, true);
      } else if (sameLevel && (!c.tame || c.perched) && d < (c.perched ? 1.4 : shyAt) && c.state !== CST.LEAVE) {
        if (c.perched) this._catJumpDown(c);
        else this._catFlee(c, P.speed > 1.8);
      } else if (sameLevel && c.tame && !c.perched && P.still > CAT.tameWait && d < CAT.watch && d > 0.8 && !c.greeted && c.state !== CST.APPROACH && c.state !== CST.GREET) {
        c.state = CST.APPROACH;
        c.greeted = true;
        if (c.meowT < 15) c.meowT = 0;
      }
    }
    if (c.leaving && c.state === CST.REST && !c.perched && R.next() < dt * 0.2) this._catLeave(c);
    switch (c.state) {
      case CST.REST:
      case CST.WATCH: {
        p.speed = 0;
        const watching = sameLevel && d < CAT.watch;
        if (watching) {
          c.state = CST.WATCH;
          const rel = angDiff(c.yaw, yawOf(dx, dz));
          p.lookYaw = clamp(rel, -1.25, 1.25);
          p.lookPitch = clamp(Math.atan2(P.y - c.y - 0.3, d) * 0.6, -0.3, 0.5);
          // turn the body round slowly when the person is behind it
          if (Math.abs(rel) > 1.6 && !c.perched && c.posture === CAT_POSE.SIT) c.yaw += clamp(rel, -0.8 * dt, 0.8 * dt);
        } else {
          c.state = CST.REST;
          if (c.t <= 0) this._catIdle(c);
        }
        // pigeons nearby: watch them, crouched, the tail twitching
        if (!watching && !c.perched) {
          const b = W.birds(c.x, c.z, 9);
          if (b) {
            c.watchBird = Math.min(1, c.watchBird + dt);
            p.lookYaw = clamp(angDiff(c.yaw, yawOf(b.x - c.x, b.z - c.z)), -1.25, 1.25);
            if (c.watchBird > 0.99 && c.posture !== CAT_POSE.CROUCH && R.next() < dt * 0.3) {
              c.posture = CAT_POSE.CROUCH;
              p.setPosture(CAT_POSE.CROUCH);
              c.yaw = yawOf(b.x - c.x, b.z - c.z);
              p.lookYaw = 0;
            }
          } else c.watchBird = Math.max(0, c.watchBird - dt);
        }
        p.tailUp = 0;
        // the tip of the tail twitches when watching
        break;
      }
      case CST.WALK:
      case CST.LEAVE:
      case CST.APPROACH: {
        let tx = c.tx;
        let tz = c.tz;
        let speed = lerp(CAT.walk[0], CAT.walk[1], c.seed);
        if (c.state === CST.APPROACH) {
          tx = P.x;
          tz = P.z;
          if (d < 0.75 || P.still < 1) {
            c.state = CST.GREET;
            c.t = 6 + R.next() * 6;
            c.posture = CAT_POSE.SIT;
            p.setPosture(CAT_POSE.SIT);
            break;
          }
        } else if (c.state === CST.LEAVE) speed *= 1.15;
        p.tailUp = c.state === CST.APPROACH ? 1 : 0;
        if (this._catMove(c, tx, tz, speed, dt)) {
          if (c.state === CST.LEAVE && c.leaving) {
            if (!W.inView(c.x, c.y, c.z, 0.5)) c.alive = false;
          }
          c.state = CST.REST;
          c.t = 4 + R.next() * 10;
          this._catSettle(c);
        }
        break;
      }
      case CST.GREET: {
        p.speed = 0;
        p.tailUp = 1;
        p.lookYaw = clamp(angDiff(c.yaw, yawOf(dx, dz)), -1.2, 1.2);
        p.lookPitch = clamp(Math.atan2(P.y - c.y - 0.3, Math.max(d, 0.3)) * 0.7, 0, 0.7);
        if (c.t <= 0 || d > 3) {
          c.state = CST.REST;
          c.t = 6;
          p.tailUp = 0;
        }
        break;
      }
      case CST.FLEE: {
        c.sprintT -= dt;
        const speed = c.sprintT > 0 ? lerp(CAT.sprint[0], CAT.sprint[1], c.seed) * c.fear : CAT.trot;
        if (this._catMove(c, c.tx, c.tz, speed, dt) || c.blockedT > 0.6) {
          if (c.hideHole) {
            // slipped through the vent window
            c.alive = false;
            this.counts.hid++;
          } else {
            c.state = CST.REST;
            c.t = 3 + R.next() * 5;
            this._catSettle(c);
            if (c.leaving && !W.inView(c.x, c.y, c.z, 0.5)) c.alive = false;
          }
        }
        // a sprinting cat sends the pigeons up
        if (c.sprintT > 0) W.flush(c.x, c.z, 2.5);
        break;
      }
      case CST.JUMP: {
        const j = c.jump;
        j.t += dt;
        const f = Math.min(1, j.t / j.T);
        c.x = lerp(j.x0, j.x1, f);
        c.z = lerp(j.z0, j.z1, f);
        c.y = lerp(j.y0, j.y1, f) + Math.sin(Math.PI * f) * j.h;
        p.speed = 2;
        if (f >= 1) {
          c.perched = false;
          c.jump = null;
          this._catFlee(c, false);
          c.state = CST.LEAVE;
        }
        break;
      }
      default:
        break;
    }
    // a fight at night: two yards' cats meet seldom, but they are heard
    if (this.env.night > 0.6 && c.state === CST.REST && !c.perched && c.fight <= 0 && R.next() < dt / 900) {
      c.fight = 4 + R.next() * 3;
      W.sound('cat.fight', c.x, c.y + 0.2, c.z, 1);
    }
    if (c.fight > 0) {
      c.fight -= dt;
      p.ears = 1;
      p.setPosture(CAT_POSE.CROUCH);
      if (c.fight <= 0) p.setPosture(c.posture);
    } else {
      p.ears = c.state === CST.FLEE ? 0.8 : 0;
    }
    // a meow now and then: to a person standing near, at dawn and dusk
    if (c.meowT <= 0) {
      c.meowT = 30 + R.next() * 90;
      if ((c.state === CST.APPROACH || c.state === CST.GREET || (c.state === CST.WATCH && c.tame)) && d < 12) W.sound('cat.meow', c.x, c.y + 0.25, c.z, 0.8);
    }
    p.eyes = c.state === CST.REST && (c.posture === CAT_POSE.LOAF || c.posture === CAT_POSE.SPHINX) && this.env.sunAlt > 5 ? 0.35 : 1;
    p.rate = c.state === CST.FLEE ? 9 : 2.5;
    p.step(dt);
  }

  /** What a resting cat does next: look round, wash, lie down, sit up, stretch and walk. */
  _catIdle(c) {
    const R = c.R;
    const p = c.poser;
    const u = R.next();
    c.t = 3 + R.next() * 8;
    p.lookYaw = (R.next() - 0.5) * 1.6;
    p.lookPitch = (R.next() - 0.4) * 0.3;
    if (c.perched || c.seat.kind === SEAT.ARCH) {
      if (u < 0.3) {
        c.posture = c.posture === CAT_POSE.SIT ? CAT_POSE.LOAF : CAT_POSE.SIT;
        p.setPosture(c.posture);
      } else if (u < 0.4 && c.posture === CAT_POSE.SIT) {
        p.setPosture(CAT_POSE.WASH);
        c.t = 6 + R.next() * 6;
      } else p.setPosture(c.posture);
      return;
    }
    if (u < 0.12 && c.posture === CAT_POSE.SIT) {
      p.setPosture(CAT_POSE.WASH);
      c.t = 6 + R.next() * 8;
    } else if (u < 0.3) {
      c.posture = [CAT_POSE.SIT, CAT_POSE.LOAF, CAT_POSE.SPHINX][Math.floor(R.next() * 3)];
      p.setPosture(c.posture);
    } else if (u < 0.42 && c.seat.kind !== SEAT.HERMITAGE) {
      // stretch, then walk to another spot of the yard (20 % of the time on the move, life.md 7.3)
      p.setPosture(CAT_POSE.STRETCH);
      c.t = 1.6;
      c.nextWalk = true;
    } else if (c.nextWalk) {
      c.nextWalk = false;
      const t = this._yardPoint(c);
      if (t) {
        c.tx = t.x;
        c.tz = t.z;
        c.state = CST.WALK;
        c.blockedT = 0;
      }
    } else p.setPosture(c.posture);
  }

  _catSettle(c) {
    c.posture = c.R.next() < 0.5 ? CAT_POSE.SIT : CAT_POSE.LOAF;
    c.poser.setPosture(c.posture);
    c.poser.speed = 0;
  }

  _yardPoint(c) {
    const s = c.seat.tile && c.seat.tile.sites;
    if (!s || c.seat.yard < 0) return null;
    const Y = s.yards;
    const o = c.seat.yard * S.YARD;
    if (o >= Y.length || !Y[o + 6]) return null;
    const pk = (Y[o + 5] + Math.floor(c.R.next() * Y[o + 6])) * S.PT;
    return { x: s.pts[pk], z: s.pts[pk + 1] };
  }

  /** Off the sill or the bonnet: a jump of 0.4 s to the ground 0.6 m out. */
  _catJumpDown(c) {
    const s = c.seat;
    const W = this.W;
    let ox = s.nx !== undefined ? s.nx : Math.sin(c.yaw + Math.PI / 2);
    let oz = s.nz !== undefined ? s.nz : -Math.cos(c.yaw + Math.PI / 2);
    // away from the person
    const P = this.player;
    if ((P.x - c.x) * ox + (P.z - c.z) * oz > 0 && s.kind === SEAT.BONNET) {
      ox = -ox;
      oz = -oz;
    }
    const x1 = c.x + ox * 0.7;
    const z1 = c.z + oz * 0.7;
    c.jump = { t: 0, T: 0.45, x0: c.x, z0: c.z, y0: c.y, x1, z1, y1: W.ground(x1, z1, c.y), h: 0.15 };
    c.state = CST.JUMP;
    c.yaw = yawOf(ox, oz);
    c.poser.setPosture(CAT_POSE.STAND);
  }

  /** Run (or walk off) away from the person: to a vent window of the yard, an arch, or just away. */
  _catFlee(c, run) {
    const P = this.player;
    const s = c.seat.tile && c.seat.tile.sites;
    c.state = run ? CST.FLEE : CST.LEAVE;
    c.sprintT = run ? CAT.sprintTime * (0.6 + 0.4 * c.seed) : 0;
    c.fear = run ? 1 : 0.5;
    c.hideHole = false;
    c.blockedT = 0;
    let best = null;
    let bd = Infinity;
    const ax = c.x - P.x;
    const az = c.z - P.z;
    const al = Math.hypot(ax, az) || 1;
    if (s) {
      // a vent window: shy cats slip through it (life.md 7.3)
      const H = s.holes;
      for (let k = 0; k < H.length; k += S.HOLE) {
        if (H[k + 5] !== HOLE.VENT) continue;
        const hx = H[k] + H[k + 3] * 0.15;
        const hz = H[k + 2] + H[k + 4] * 0.15;
        const d = Math.hypot(hx - c.x, hz - c.z);
        if (d > 14) continue;
        // not towards the person
        if (((hx - c.x) * ax + (hz - c.z) * az) / (al * (d || 1)) < -0.3) continue;
        if (d < bd) {
          bd = d;
          best = { x: hx, z: hz, hole: true };
        }
      }
    }
    if (!best) {
      // away from the person, as far as the walls allow
      const W = this.W;
      for (let tries = 0; tries < 8; tries++) {
        const a = yawOf(ax, az) + (c.R.next() - 0.5) * 1.6;
        const L = run ? 8 + c.R.next() * 6 : 4 + c.R.next() * 4;
        const tx = c.x + Math.sin(a) * L;
        const tz = c.z - Math.cos(a) * L;
        if (!W.water(tx, tz) && !W.blocked(tx, tz, 0.15, W.ground(tx, tz, c.y) + 0.05)) {
          best = { x: tx, z: tz, hole: false };
          break;
        }
      }
    }
    if (!best) {
      c.state = CST.WATCH;
      return;
    }
    c.tx = best.x;
    c.tz = best.z;
    c.hideHole = !!best.hole && (run || !c.tame);
    c.poser.setPosture(CAT_POSE.STAND);
    c.perched = false;
  }

  _catLeave(c) {
    this._catFlee(c, false);
  }

  /** Walk towards a point, checking walls; returns true when there (or stuck). */
  _catMove(c, tx, tz, speed, dt) {
    const W = this.W;
    const dx = tx - c.x;
    const dz = tz - c.z;
    const dist = Math.hypot(dx, dz);
    const p = c.poser;
    if (dist < 0.15) {
      p.speed = 0;
      return true;
    }
    const target = yawOf(dx, dz);
    const turn = angDiff(c.yaw, target);
    const rate = speed > 3 ? 7 : 3.5;
    c.yaw += clamp(turn, -rate * dt, rate * dt);
    // walk only roughly facing the way
    const v = speed * clamp(1 - Math.abs(turn) / 1.6, 0.15, 1);
    const step = Math.min(dist, v * dt);
    const nx = c.x + Math.sin(c.yaw) * step;
    const nz = c.z - Math.cos(c.yaw) * step;
    const ny = W.ground(nx, nz, c.y + 0.4);
    if (Math.abs(ny - c.y) > 0.45 || W.water(nx, nz) || W.blocked(nx, nz, 0.12, ny + 0.05)) {
      c.blockedT = (c.blockedT || 0) + dt;
      p.speed = 0;
      if (c.blockedT > 0.6) return true;
      return false;
    }
    c.blockedT = 0;
    c.x = nx;
    c.z = nz;
    c.y = ny;
    p.speed = v;
    return false;
  }

  /* ---------------------------------------------------------------- queries */

  /** Holes worth drawing near a point: vents of the tiles and the holes of prepared colonies. */
  holesNear(x, z, r, out, max) {
    let n = 0;
    const r2 = r * r;
    for (const tile of this.tiles.values()) {
      if (Math.max(tile.x0 - x, 0, x - tile.x1) > r || Math.max(tile.z0 - z, 0, z - tile.z1) > r) continue;
      const H = tile.sites.holes;
      for (let k = 0; k < H.length && n < max; k += S.HOLE) {
        const d2 = (H[k] - x) ** 2 + (H[k + 2] - z) ** 2;
        if (d2 > r2) continue;
        const o = out[n++];
        o.kind = H[k + 5];
        o.x = H[k];
        o.y = H[k + 1];
        o.z = H[k + 2];
        o.nx = H[k + 3];
        o.nz = H[k + 4];
        o.size = H[k + 7];
        o.d2 = d2;
        o.ground = true;
      }
      for (const c of tile.colonies) {
        if (!c.ready || c.ready === 'bad' || !c.hole.kind || n >= max) continue;
        const d2 = (c.hole.x - x) ** 2 + (c.hole.z - z) ** 2;
        if (d2 > r2) continue;
        const o = out[n++];
        o.kind = c.hole.kind;
        o.x = c.hole.x;
        o.y = c.hole.y;
        o.z = c.hole.z;
        o.nx = c.hole.nx;
        o.nz = c.hole.nz;
        o.size = c.hole.size;
        o.d2 = d2;
        o.ground = false;
      }
    }
    return n;
  }
}

/** Month 1..12 of a day of the year. */
export function monthOf(day) {
  const ends = [31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
  for (let m = 0; m < 12; m++) if (day <= ends[m]) return m + 1;
  return 12;
}
