/**
 * Riders: cyclists, people on rental kick scooters and food couriers on bicycles (life.md 6.5; month factors
 * 2.2). They ride the street graph of `ctx.world.nav` at the edge of the carriageway (the water side of a
 * one-way embankment, where the cycle lanes of the Fontanka are: street.md 9.2), every one registered in
 * `nav.occupancy`, and they obey the lights, give way at junctions and stop for people on the crossings as the
 * carriages do (carriages/sim.js).
 *
 * Where a car can pass a rider inside the lane, the rider is registered in a kerb strip of its own
 * (`KERB_STRIP`, a lane index no car uses): the cars go by, other riders and the junction rules still see it.
 * Where the roadway is too narrow, the rider takes the lane and the cars follow.
 *
 * Nobody rides over Nevsky: a cyclist gets off at the stop line and walks the bicycle across (life.md 6.5), then
 * mounts and goes on (`_onFoot`).
 *
 * The figures are drawn by the people renderer (render.js: the riding poses of rig.js `ACT`), the bicycles and
 * scooters by gearRender.js. Hosted by pedestrians.js: `update(dt)`, then `draw(R, G)` after the crowd's.
 */
import { Rng, seedFrom } from '../../core/rng.js';
import { DE, LIGHT, MOVER, NODE } from '../nav/const.js';
import { parkingRows } from '../traffic/parked.js';
import { LAYOUT, STRIDE, KIND, ARM, makeLook, createLookInfo, strideOf } from './look.js';
import { ROLE, roleKind, applyRole } from './roles.js';
import { ACT, BIKE, SCOOTER, PUSH_X } from './rig.js';
import { GEAR, VARIANT } from './gear.js';
import { ZONE, streetZone, monthOf, whiteNights } from './demand.js';
import { theCity } from '../../cities/index.js';
import { drawOpening } from '../../world/bridges/schedule.js';

/** Kinds of rider. */
export const RIDER = Object.freeze({ CYCLIST: 0, SCOOTER: 1, COURIER: 2 });

/** The lane index a rider reports while it keeps to the kerb strip (no car lane has it). */
export const KERB_STRIP = 7;
/** No rider is put within this of the lifting part of a drawbridge that is shut (its barriers stand 14 m off), metres. */
const SPAN_KEEP = 18;
/** A rider passes the player at this distance (m), centre to centre. */
const PASS_BY = 1.25;

/** life.md 2.2 "scooters and bicycles", January .. December. */
export const WHEEL_MONTH = Object.freeze([0, 0, 0.2, 0.6, 1, 1, 1, 1, 0.9, 0.5, 0.15, 0]);
/** Couriers ride all year (life.md 6.5), fewer of them on bicycles in the snow [estimate]. */
const COURIER_MONTH = Object.freeze([0.3, 0.3, 0.45, 0.8, 1, 1, 1, 1, 1, 0.8, 0.5, 0.3]);

const L = LAYOUT;
const CAP = 64;
const A_MAX = 0.9; // m/s2
const B_COMF = 1.6;
const T_HEAD = 1.0;
const S0 = 1.0;
const V_TURN = 2.6;
const PATIENCE = 20;
/** Walking the bicycle, m/s, and how long it takes to get off or on, seconds. */
const V_FOOT = 1.35;
const MOUNT_S = 0.7;
/** The carriageways nobody rides a bicycle over (key `people` of the city module). */
const walkOver = (name) => theCity().people.walkBikesOver(name || '');
/** A link between the two carriageways, or from a crossing to them, is part of the way across up to this length. */
const CROSS_LINK = 40;
const BIKE_TINTS = [0xb3262b, 0x2e6c54, 0x1e1f22, 0x4f6d93, 0xd8d3c8, 0xc77a1e, 0x2b4a7a, 0x6e6a64, 0x8a1e2b, 0x2f7f86];
/** Fleet colours of the rental scooters (street.md 10.12): yellow, purple, white-black. */
export const SCOOTER_FLEETS = Object.freeze([0xf5d21f, 0x7a3fc2, 0xf2f2f0]);
/** The share of rented scooters that carry two (life.md 6.5 "sometimes two on one"). */
export const SCOOTER_PAIRS = 0.12;
/** Where two stand on one deck: the one who steers and the passenger, metres ahead of the middle of the deck. */
const PAIR_FRONT = 0.13;
const PAIR_BACK = -0.22;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Riders per metre of one direction of a street at the best hour of a summer day, by zone (life.md 6.5: a
 * cyclist every 2-3 minutes past a point on the Fontanka, a tenth of that on tier C; a scooter every 1-2
 * minutes on Nevsky beyond the Fontanka; a courier per 100 m of tier B/C at meal times, about a third of them
 * on wheels).
 * @param {number} kind RIDER.* @param {number} zone ZONE.* @param {boolean} fontanka
 */
export function riderDensity(kind, zone, fontanka) {
  if (kind === RIDER.CYCLIST) {
    if (fontanka || zone === ZONE.NEVA) return 1 / 750;
    if (zone === ZONE.EMB || zone === ZONE.GRIB) return 1 / 1500;
    if (zone === ZONE.B || zone === ZONE.A) return 1 / 1800;
    if (zone === ZONE.N1 || zone === ZONE.N2 || zone === ZONE.N3) return 1 / 4000;
    if (zone === ZONE.C || zone === ZONE.NIGHT) return 1 / 7500;
    return 0;
  }
  if (kind === RIDER.SCOOTER) {
    if (zone === ZONE.N1 || zone === ZONE.N2) return 1 / 500;
    if (zone === ZONE.N3 || zone === ZONE.A || zone === ZONE.NEVA || fontanka) return 1 / 800;
    if (zone === ZONE.B || zone === ZONE.EMB || zone === ZONE.GRIB) return 1 / 1200;
    if (zone === ZONE.C || zone === ZONE.NIGHT) return 1 / 3000;
    return 0;
  }
  if (zone === ZONE.B || zone === ZONE.C || zone === ZONE.NIGHT) return 1 / 330;
  if (zone === ZONE.A || zone === ZONE.N1 || zone === ZONE.N2 || zone === ZONE.N3 || zone === ZONE.EMB || zone === ZONE.GRIB) return 1 / 600;
  if (zone === ZONE.NEVA) return 1 / 1200;
  if (zone === ZONE.D) return 1 / 2500;
  return 0;
}

/**
 * How many of the riders of a summer evening are out: by the hour, the month and the weather.
 * @param {number} kind RIDER.* @param {number} hour 0..24 @param {number} day 1..365
 * @param {{temp: number, rain: number, snow: number}} w
 */
export function riderShare(kind, hour, day, w) {
  const m = monthOf(day).month;
  const h = ((hour % 24) + 24) % 24;
  const rain = (w && w.rain) || 0;
  const snow = (w && w.snow) || 0;
  const temp = w && w.temp !== undefined ? w.temp : 15;
  if (kind === RIDER.COURIER) {
    // 12-14 and 18-22 in full, a third otherwise, a few at night; in all weather
    let k = h < 7.5 ? 0.06 : h < 9 ? 0.2 : (h >= 12 && h < 14) || (h >= 18 && h < 22) ? 1 : h < 23.5 ? 0.34 : 0.1;
    k *= COURIER_MONTH[m] * (1 - 0.3 * rain) * (1 - 0.4 * snow);
    return k;
  }
  let k;
  if (kind === RIDER.CYCLIST) k = h < 5 ? 0.03 : h < 7 ? 0.3 : h < 10 ? 0.9 : h < 17 ? 0.7 : h < 21 ? 1 : h < 23 ? 0.45 : 0.15;
  else k = h < 1 ? 0.3 : h < 7 ? 0.05 : h < 10 ? 0.6 : h < 17 ? 0.7 : h < 23 ? 1 : 0.5;
  if (whiteNights(day) && (h < 3 || h >= 22)) k = Math.max(k, 0.35);
  k *= WHEEL_MONTH[m] * Math.max(0, 1 - 0.85 * Math.min(1, rain * 1.6)) * Math.max(0, 1 - 1.5 * snow);
  if (temp < 0) k *= 0.15;
  else if (temp < 6) k *= 0.5;
  return k;
}

/**
 * Where a rider keeps on a directed edge.
 * @param {import('../nav/graph.js').NavGraph} g @param {number} de
 * @param {number} side +1 the right kerb, -1 the left (the water side of a one-way embankment)
 * @param {{lane: number, offset: number, strip: boolean}} out `lane` to follow, `offset` metres right of its
 *   centre, `strip`: a car passes inside the lane (the rider reports `KERB_STRIP`)
 */
export function riderLine(g, de, side, out) {
  const e = de >> 1;
  const lanes = Math.max(1, g.lanes(de));
  const lane = side > 0 ? lanes - 1 : 0;
  const c = g.laneOffset(de, lane);
  const lw = g.laneWidth(de) || 3.2;
  const fwd = (de & 1) === 0;
  const w = g.edgeWidth[e] > 0 ? g.edgeWidth[e] : lanes * lw * (g.lanes(de ^ 1) > 0 ? 2 : 1);
  // metres from the centre line of the edge to the kerb on the rider's side, measured to the right of travel
  let lat = side * (w / 2 - 0.6);
  // parked cars along that kerb: keep out of the doors
  const rows = parkingRows(g, e);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.yard) continue;
    const off = fwd ? r.offset : -r.offset;
    if (Math.sign(off) !== side) continue;
    const inner = Math.abs(off) - (r.half ? 0.9 + 0.45 : 1.0 + 0.4);
    if (side * lat > inner) lat = side * inner;
  }
  // never beyond the middle of the kerb lane on the other side, never across the centre of a two-way street
  const gap = side * (lat - c) - 0.3 - 0.9; // between the rider and a car in the middle of the lane
  if (gap >= 0.3) {
    out.lane = lane;
    out.offset = lat - c;
    out.strip = true;
  } else {
    out.lane = lane;
    out.offset = side * Math.max(0, Math.min(lw / 2 - 0.55, side * (lat - c)));
    out.strip = false;
  }
  return out;
}

const _sm = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _line = { lane: 0, offset: 0, strip: false };

class Rider {
  constructor(nav, slot) {
    this.slot = slot;
    this.live = false;
    this.kind = 0;
    this.cur = new nav.LaneCursor(nav.streets);
    this.occ = -1;
    this.v = 0;
    this.v0 = 5;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.hx = 0;
    this.hz = 1;
    this.side = 1;
    this.sideDe = -1;
    this.strip = true;
    /** The same for the street he turns into next. */
    this.nextStrip = true;
    this.target = 0;
    this.wheel = 0;
    this.crank = 0;
    this.foot = 0;
    this.tint = 0;
    this.aux = 0;
    this.lean = 0;
    this.commitDe = -1;
    this.red = false;
    this.stall = 0;
    this.held = 0;
    this.fade = 1;
    this.gone = false;
    this.roll = 0;
    this.bell = 0;
    /** Metres to the left of the line while going round the player, and how fast that changes (m/s). */
    this.dodge = 0;
    this.sway = 0;
    /** Walking the bicycle (0 riding .. 1 on foot), whether that is wanted, the phase of the steps. */
    this.walk = 0;
    this.afoot = false;
    this.gait = 0;
    /** The junction of Nevsky whose carriageway is being crossed on foot, -1 none: the cars stop as for walkers. */
    this.crossing = -1;
    /** Two on one scooter: a passenger stands behind the one who steers. */
    this.pair = false;
  }
}

export class Riders {
  /**
   * @param {object} ctx engine context (`world.nav`)
   * @param {import('./crowd.js').Crowd} host the crowd: clock, weather, camera, the player
   */
  constructor(ctx, host) {
    this.ctx = ctx;
    this.host = host;
    const nav = ctx.world.nav;
    this.nav = nav && !nav.empty && nav.streets && nav.streets.edgeCount > 0 ? nav : null;
    this.g = this.nav ? this.nav.streets : null;
    this.occ = this.nav ? this.nav.occupancy : null;
    this.signals = this.nav ? this.nav.signals : null;
    this.router = this.nav ? this.nav.router : null;
    this.rng = new Rng(seedFrom('riders', (ctx.city && ctx.city.id) || 'city'));
    this._look = new Rng(1);
    this._info = createLookInfo();
    /** Riders alive. */
    this.count = 0;
    this.pool = [];
    this.rec = new Float32Array(CAP * STRIDE);
    /** The passengers of the scooters that carry two. */
    this.rec2 = new Float32Array(CAP * STRIDE);
    /** Setting: how many (1 = life.md). */
    this.density = 1;
    /** Setting: metres. */
    this.distance = 220;
    this._plan = 0;
    this._serial = 0;
    this._edges = new Int32Array(512);
    this._want = [0, 0, 0];
    this._have = [0, 0, 0];
    this._pick = [-1, -1, -1];
    this._sum = [0, 0, 0];
    this._lead = this.nav ? this.nav.createLeaderInfo() : null;
    this._lead2 = this.nav ? this.nav.createLeaderInfo() : null;
    this._block = this.nav ? this.nav.createBlockInfo() : null;
    this._water = new Map();
    this._area = { cx: 0, cz: 0, radius: 300, weigh: null };
    this._weighDe = -1;
    this._area.weigh = (o) => this._weigh(o);
    this._zone = new Map();
    this._nevNodes = null;
    this._overs = new Map();
    this.drawn = 0;
    this.stats_ = { spawned: 0, removed: 0, redStops: 0, yields: 0, walked: 0 };
  }

  /** Which side of a one-way embankment the water is on: +1 right of `de`, -1 left, 0 unknown or not an embankment. */
  _waterSide(de) {
    const e = de >> 1;
    let s = this._water.get(e);
    if (s === undefined) {
      s = 0;
      const g = this.g;
      const P = this.host.places;
      const name = (g.nameOf(e) || '').toLowerCase();
      if (P && name.includes('набережная') && !(g.lanes(2 * e) > 0 && g.lanes(2 * e + 1) > 0)) {
        const d = 2 * e;
        const len = g.length(d);
        const w = g.edgeWidth[e] > 0 ? g.edgeWidth[e] : 8;
        let right = 0;
        let left = 0;
        let known = 0;
        for (let k = 1; k <= 3; k++) {
          g.sample(d, (len * k) / 4, 0, _sm, 0);
          for (let off = w / 2 + 4; off <= w / 2 + 16; off += 4) {
            const br = P.blockedAt(_sm.x - _sm.hz * off, _sm.z + _sm.hx * off);
            const bl = P.blockedAt(_sm.x + _sm.hz * off, _sm.z - _sm.hx * off);
            if (br >= 0 && bl >= 0) known++;
            if (br === 3) right++;
            if (bl === 3) left++;
          }
        }
        // tiles not read yet: ask again later
        if (!known) return 0;
        s = right > left ? 1 : left > right ? -1 : 0;
      }
      this._water.set(e, s);
    }
    return de & 1 ? -s : s;
  }

  /** The side a rider keeps to on `de`. */
  _sideOf(de) {
    const g = this.g;
    if (g.lanes(de ^ 1) > 0) return 1;
    const w = this._waterSide(de);
    return w < 0 ? -1 : 1;
  }

  _zoneOf(e) {
    let z = this._zone.get(e);
    if (z === undefined) {
      const g = this.g;
      g.sample(2 * e, g.length(2 * e) / 2, 0, _sm, 0);
      const name = g.nameOf(e) || '';
      z = streetZone(g.className(e), name, g.lanes(2 * e) + g.lanes(2 * e + 1), _sm.x, _sm.z);
      if (theCity().people.cycleStreet(name)) z += 100;
      this._zone.set(e, z);
    }
    return z;
  }

  /** Is this junction on Nevsky? */
  _onWalkOver(node) {
    if (!this._nevNodes) {
      const g = this.g;
      this._nevNodes = new Uint8Array(g.nodeAdj0.length);
      for (let e = 0; e < g.edgeCount; e++) {
        if (!(g.lanes(2 * e) > 0 || g.lanes(2 * e + 1) > 0) || !walkOver(g.nameOf(e))) continue;
        this._nevNodes[g.endNode(2 * e)] = 1;
        this._nevNodes[g.endNode(2 * e + 1)] = 1;
      }
    }
    return this._nevNodes[node] === 1;
  }

  /** The way straight over Nevsky (or one of its two carriageways) from the end of `de`, -1 when there is none. */
  _over(de) {
    let o = this._overs.get(de);
    if (o === undefined) {
      const g = this.g;
      o = -1;
      const node = g.endNode(de);
      if (this._onWalkOver(node) && !walkOver(g.nameOf(de >> 1))) {
        let best = 0.8;
        for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
          const q = g.adj[p];
          if (q === (de ^ 1) || !(g.lanes(q) > 0) || !(g.deFlags[q] & DE.DRIVE) || walkOver(g.nameOf(q >> 1))) continue;
          const t = Math.abs(g.turn(de, q));
          if (t < best) {
            best = t;
            o = q;
          }
        }
      }
      this._overs.set(de, o);
    }
    return o;
  }

  /**
   * Where a cyclist goes on foot: 2 here (on the way over Nevsky), 1 from the end of this street on (off the
   * bicycle at the stop line), 0 not at all.
   */
  _onFoot(r) {
    if (r.kind !== RIDER.CYCLIST) return 0;
    const g = this.g;
    const cur = r.cur;
    const de = cur.de;
    const nx = cur.next;
    const over = this._over(de);
    // the short link that leads to Nevsky from the crossing before it
    const link = nx >= 0 && g.length(nx) <= CROSS_LINK && this._over(nx) >= 0;
    if (cur.onConn) return (over >= 0 && nx === over) || link ? 2 : 0;
    if (over >= 0) return g.length(de) <= CROSS_LINK ? 2 : 1;
    // across: a few steps more, to the kerb
    if (r.afoot && this._onWalkOver(g.endNode(de ^ 1)) && !walkOver(g.nameOf(de >> 1)) && cur.s < Math.min(g.length(de) - 1, g.laneStart(de) + 7)) return 2;
    return link ? 1 : 0;
  }

  /** Tell the cars on Nevsky that somebody on foot is on the crossing at `node` (-1: no longer). */
  _setCrossing(r, node) {
    if (r.crossing === node) return;
    if (r.crossing >= 0) this._crossLegs(r.crossing, false);
    r.crossing = node;
    if (node >= 0) this._crossLegs(node, true);
  }

  _crossLegs(node, enter) {
    const g = this.g;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const q = g.adj[p];
      if (!walkOver(g.nameOf(q >> 1)) || !((g.deFlags[q] | g.deFlags[q ^ 1]) & DE.DRIVE)) continue;
      if (enter) this.occ.crossEnter(q ^ 1);
      else this.occ.crossLeave(q ^ 1);
    }
  }

  /** On foot at the edge of the carriageway: is no car about to drive over the way across within `horizon` seconds? */
  _wayClear(node, horizon) {
    const g = this.g;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const q = g.adj[p];
      if (!walkOver(g.nameOf(q >> 1)) || !((g.deFlags[q] | g.deFlags[q ^ 1]) & DE.DRIVE)) continue;
      if (!this.occ.crossingClear(q ^ 1, horizon)) return false;
    }
    return true;
  }

  /** Weight of a way out of a junction: riders keep to their street and off the motorways. */
  _weigh(o) {
    const g = this.g;
    const e = o >> 1;
    const cls = g.className(e);
    if (cls === 'motorway' || cls === 'trunk' || cls === 'motorway_link' || cls === 'trunk_link') return 0.02;
    let w = cls === 'primary' ? 1.5 : cls === 'secondary' ? 3 : cls === 'tertiary' ? 2.5 : 1;
    if (this._weighDe >= 0) {
      const a = g.nameOf(this._weighDe >> 1);
      if (a && a === g.nameOf(e)) w *= 4;
    }
    return w;
  }

  /* --------------------------------------------------------------------------------------- population */

  /** Count what the streets around the player should carry and put riders where they are short. */
  _populate(fresh) {
    const g = this.g;
    const H = this.host;
    const R = Math.max(60, Math.min(this.distance, H.drawDist || 220)) + 40;
    const px = H.px;
    const pz = H.pz;
    const n = g.edgesInRadius(px, pz, R, this._edges, 3);
    const want = this._want;
    const sum = this._sum;
    const pick = this._pick;
    const share = [riderShare(0, H.hour, H.day, H.weather), riderShare(1, H.hour, H.day, H.weather), riderShare(2, H.hour, H.day, H.weather)];
    for (let k = 0; k < 3; k++) {
      sum[k] = 0;
      pick[k] = -1;
    }
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      const e = this._edges[i];
      for (let d = 0; d < 2; d++) {
        const de = 2 * e + d;
        if (!(g.lanes(de) > 0) || !(g.deFlags[de] & DE.PUBLIC) || !(g.deFlags[de] & DE.DRIVE)) continue;
        const len = g.laneEnd(de) - g.laneStart(de);
        if (len < 8) continue;
        const zf = this._zoneOf(e);
        const fontanka = zf >= 100;
        const zone = fontanka ? zf - 100 : zf;
        for (let k = 0; k < 3; k++) {
          const w = len * riderDensity(k, zone, fontanka);
          if (w <= 0) continue;
          sum[k] += w;
          if (rng.next() * sum[k] < w) pick[k] = de;
        }
      }
    }
    const have = this._have;
    have[0] = have[1] = have[2] = 0;
    for (const r of this.pool) if (r.live && !r.gone) have[r.kind]++;
    let room = CAP - this.count;
    for (let k = 0; k < 3; k++) {
      const exp = sum[k] * share[k] * this.density;
      // a fraction of a rider is a rider part of the time (the street is rarely quite empty of them)
      want[k] = Math.floor(exp) + (hashTick(H._time, k) < exp - Math.floor(exp) ? 1 : 0);
      let tries = fresh ? 6 : 1;
      while (have[k] < want[k] && room > 0 && tries-- > 0 && pick[k] >= 0) {
        if (this._spawn(k, pick[k], fresh)) {
          have[k]++;
          room--;
        }
        // another street for the next one
        if (n > 0) {
          const e = this._edges[Math.floor(rng.next() * n)];
          const de = 2 * e + (rng.next() < 0.5 ? 0 : 1);
          if (g.lanes(de) > 0 && g.deFlags[de] & DE.PUBLIC && g.deFlags[de] & DE.DRIVE && riderDensity(k, this._zoneOf(e) % 100, this._zoneOf(e) >= 100) > 0) pick[k] = de;
        }
      }
    }
  }

  /** Put a rider of `kind` somewhere on `de`, out of sight. */
  _spawn(kind, de, fresh) {
    const g = this.g;
    const H = this.host;
    const s0 = g.laneStart(de) + 3;
    const s1 = g.laneEnd(de) - 3;
    if (s1 <= s0) return false;
    const s = s0 + this.rng.next() * (s1 - s0);
    const side = this._sideOf(de);
    riderLine(g, de, side, _line);
    g.sample(de, s, g.laneOffset(de, _line.lane) + _line.offset, _sm, 1);
    const dx = _sm.x - H.px;
    const dz = _sm.z - H.pz;
    const d2 = dx * dx + dz * dz;
    const R = Math.max(60, Math.min(this.distance, H.drawDist || 220));
    if (d2 < 30 * 30 || d2 > (R + 30) * (R + 30)) return false;
    // not out of thin air in front of the camera (the first seconds after a jump may)
    if (!fresh && d2 < (R - 25) * (R - 25) && H.visible(_sm.x, _sm.y, _sm.z)) return false;
    // not between the barriers of a drawbridge that is shut
    if (H._shut.length > 0 && H._shutSpanAt(_sm.x, _sm.z, SPAN_KEEP)) return false;
    // room on the line
    if (this.occ.leader(de, _line.strip ? KERB_STRIP : _line.lane, s - 9, -1, this._lead) && this._lead.gap < 12) return false;
    let r = null;
    for (const q of this.pool) {
      if (!q.live) {
        r = q;
        break;
      }
    }
    if (!r) {
      if (this.pool.length >= CAP) return false;
      r = new Rider(this.nav, this.pool.length);
      this.pool.push(r);
    }
    r.live = true;
    r.gone = false;
    r.kind = kind;
    r.cur.place(de, _line.lane, s);
    r.cur.offset = _line.offset;
    r.side = side;
    r.sideDe = de;
    r.strip = _line.strip;
    r.nextStrip = _line.strip;
    r.target = _line.offset;
    r.commitDe = -1;
    r.red = false;
    r.stall = 0;
    r.held = 0;
    r.fade = fresh ? 1 : 0;
    r.foot = 0;
    r.roll = 0;
    r.bell = 0;
    r.dodge = 0;
    r.sway = 0;
    r.walk = 0;
    r.afoot = false;
    r.gait = 0;
    r.crossing = -1;
    const rng = this.rng;
    const u = rng.next();
    // 12-22 km/h on a bicycle, 15-20 on a scooter, 18-25 a courier (life.md 6.5)
    r.v0 = kind === RIDER.CYCLIST ? 3.4 + 2.7 * u : kind === RIDER.SCOOTER ? 4.2 + 1.4 * u : 5 + 1.9 * u;
    r.v = r.v0 * 0.9;
    r.wheel = rng.next() * 6.28;
    r.crank = rng.next();
    // the person
    const o = r.slot * STRIDE;
    const seed = seedFrom('rider', this._serial++, de);
    const lr = this._look;
    lr.seed = seed >>> 0;
    lr._a = lr.seed;
    lr._spare = null;
    const role = kind === RIDER.CYCLIST ? ROLE.CYCLIST : kind === RIDER.SCOOTER ? ROLE.SCOOTERIST : ROLE.BIKE_COURIER;
    makeLook(lr, roleKind(role, lr.next()), H.weather, this.rec, o, this._info);
    const res = applyRole(this.rec, o, role, lr, { temp: H.weather.temp });
    this.rec[o + L.ARMS] = res.arms;
    this.rec[o + L.LEAN] = res.lean;
    r.lean = res.lean;
    r.pair = false;
    if (kind === RIDER.SCOOTER) {
      r.tint = SCOOTER_FLEETS[Math.floor(lr.next() * SCOOTER_FLEETS.length) % SCOOTER_FLEETS.length];
      r.aux = 0;
      // sometimes two on one: a friend behind, hands on the sides of the one who steers; they go slower
      if (lr.next() < SCOOTER_PAIRS) {
        r.pair = true;
        r.v0 *= 0.85;
        r.v = r.v0 * 0.9;
        makeLook(lr, KIND.STUDENT, H.weather, this.rec2, o, this._info);
        const res2 = applyRole(this.rec2, o, ROLE.SCOOTERIST, lr, { temp: H.weather.temp });
        this.rec2[o + L.ARMS] = res2.arms;
        this.rec2[o + L.LEAN] = res2.lean;
      }
    } else if (kind === RIDER.COURIER) {
      r.tint = lr.next() < 0.6 ? 0x1e1f22 : 0x4a4d52;
      r.aux = VARIANT.BIKE_RACK;
    } else {
      r.tint = BIKE_TINTS[Math.floor(lr.next() * BIKE_TINTS.length) % BIKE_TINTS.length];
      const v = lr.next();
      r.aux = v < 0.3 ? VARIANT.BIKE_BARE : v < 0.6 ? VARIANT.BIKE_GUARDS : v < 0.82 ? VARIANT.BIKE_RACK : VARIANT.BIKE_BASKET;
    }
    r.occ = this.occ.add(MOVER.OTHER, kind === RIDER.SCOOTER ? 1.15 : 1.8, 0.6);
    this._sync(r);
    this._report(r);
    this.count++;
    this.stats_.spawned++;
    return true;
  }

  _remove(r) {
    if (!r.live) return;
    if (r.occ >= 0) this.occ.remove(r.occ);
    r.occ = -1;
    this._setCrossing(r, -1);
    r.live = false;
    this.count--;
    this.stats_.removed++;
  }

  _sync(r) {
    r.cur.sample(_sm, 1);
    r.x = _sm.x;
    r.y = _sm.y;
    r.z = _sm.z;
    r.hx = _sm.hx;
    r.hz = _sm.hz;
    if (r.dodge !== 0) {
      r.x += r.hz * r.dodge;
      r.z -= r.hx * r.dodge;
    }
  }

  /** No car beside a rider on the left, none about to pass him: he may leave his line to that side. */
  _roomLeft(r) {
    const cur = r.cur;
    if (cur.onConn) return true;
    const back = 14;
    // (the lane beside the kerb strip; one who rides in the lane itself looks at the same lane behind him)
    if (!this.occ.leader(cur.de, cur.lane, cur.s - back, r.occ, this._lead2)) return true;
    const at = this._lead2.gap - back; // the tail of the first car from there on, metres before the rider
    if (at > 2.5) return true;
    return this._lead2.speed < 0.3 && at < -7;
  }

  _report(r) {
    const c = r.cur;
    // (in a junction he is on the line of the street he comes to, and on that of the other kind while he changes)
    const strip = c.onConn ? r.nextStrip : r.strip;
    const other = c.onConn && r.nextStrip !== r.strip ? (strip ? c.occLane : KERB_STRIP) : -1;
    this.occ.update(r.occ, c.occDe, strip ? KERB_STRIP : c.occLane, c.occS, r.v, other);
    if (!c.onConn) this.occ.setNext(r.occ, c.next);
  }

  /**
   * Whoever is in front on the rider's line, into the next street too: there he looks at the line he will keep to,
   * the kerb strip or the lane (`LaneCursor.leader` knows of car lanes only, and a rider who stood at the kerb just
   * round the corner was ridden into).
   */
  _ahead(r, range) {
    const cur = r.cur;
    if (cur.onConn || cur.next < 0) return this.occ.leaderAhead(r.occ, -1, 0, 0, range, this._lead);
    const len = Math.max(1, this.g.deTrim[cur.de] + this.g.laneStart(cur.next));
    return this.occ.leaderAhead(r.occ, cur.next, r.nextStrip ? KERB_STRIP : cur.nextLane, len, range, this._lead);
  }

  /* ------------------------------------------------------------------------------------------ riding */

  /** @param {number} dt seconds */
  update(dt) {
    if (!this.nav) return;
    const H = this.host;
    if (H.seasonLeaps !== this._leaps) {
      // another season: other riders, other clothes
      if (this._leaps !== undefined) this.reset();
      this._leaps = H.seasonLeaps;
    }
    this._plan -= dt;
    const fresh = H._settle > 0;
    if (this._plan <= 0 || (fresh && this._plan < 1.2)) {
      this._plan = 1.5;
      this._area.cx = H.px;
      this._area.cz = H.pz;
      this._area.radius = Math.max(120, this.distance + 60);
      this._populate(fresh);
    }
    const R = Math.max(60, Math.min(this.distance, H.drawDist || 220)) + 70;
    for (const r of this.pool) {
      if (!r.live) continue;
      const dx = r.x - H.px;
      const dz = r.z - H.pz;
      if (dx * dx + dz * dz > R * R || (H._shut.length > 0 && this._onRaised(r))) {
        this._remove(r);
        continue;
      }
      this._ride(r, dt);
    }
  }

  /** On a leaf that is up: the clock was set to the night while the rider was on the bridge. */
  _onRaised(r) {
    const H = this.host;
    const b = H._shutSpanAt(r.x, r.z, 0);
    return b !== null && drawOpening(b.name, H.hour, H.day) > 0.02;
  }

  /** Over the head of the kind: more riders than the hour asks for leave at the edge of the area. */
  _ride(r, dt) {
    const g = this.g;
    const cur = r.cur;
    const H = this.host;
    if (r.gone) {
      r.fade -= dt * 1.5;
      if (r.fade <= 0) {
        this._remove(r);
        return;
      }
    } else if (r.fade < 1) r.fade = Math.min(1, r.fade + dt * 1.5);
    // the way on
    if (!cur.onConn && cur.next < 0 && cur.toEnd() < 45) {
      this._weighDe = cur.de;
      // (who has got off to cross Nevsky crosses it)
      const over = r.kind === RIDER.CYCLIST ? this._over(cur.de) : -1;
      const nx = over >= 0 ? over : this.router.nextRandom(cur.de, this.rng.next(), this._area);
      if (nx >= 0 && nx !== (cur.de ^ 1)) {
        riderLine(g, nx, this._sideOf(nx), _line);
        cur.setNext(nx, _line.lane);
        r.nextStrip = _line.strip;
      } else if (cur.toEnd() < 1) {
        // nowhere to go: leave when nobody looks, at once at the edge of the city
        r.held += dt;
        if (r.held > 1 && (!H.visible(r.x, r.y, r.z) || r.held > 6)) r.gone = true;
      }
    }
    let v = r.v;
    let vmax = r.v0;
    // a turn ahead, a narrow place, people about
    if (!cur.onConn && cur.next >= 0 && Math.abs(g.turn(cur.de, cur.next)) > 0.45) {
      const d = Math.max(0.5, cur.toEnd());
      vmax = Math.min(vmax, Math.sqrt(V_TURN * V_TURN + 2 * 1.2 * d));
    } else if (cur.onConn && Math.abs(g.turn(cur.de, cur.next)) > 0.45) vmax = Math.min(vmax, V_TURN);
    // over Nevsky on foot, beside the bicycle: off at the stop line, on again behind the crossing
    const foot = this._onFoot(r);
    if (foot === 2 && !r.afoot) vmax = 0;
    if (r.afoot) {
      if (foot === 0) r.afoot = false;
    } else if (v < 0.35 && (foot === 2 || (foot === 1 && cur.toStop() < 2))) {
      r.afoot = true;
      this.stats_.walked++;
    }
    const wk = r.afoot ? 1 : 0;
    if (r.walk !== wk) r.walk = wk ? Math.min(1, r.walk + dt / MOUNT_S) : Math.max(0, r.walk - dt / MOUNT_S);
    if (r.walk > 0) vmax = Math.min(vmax, r.walk < 1 ? 0.05 : V_FOOT);
    let a = v <= vmax ? A_MAX * (1 - Math.pow(v / Math.max(vmax, 0.3), 4)) : -Math.min(1.6, (v - vmax) * 1.5);
    const aFree = a;
    let hard = Infinity;
    // whoever rides in front on my line
    if (this._ahead(r, Math.max(25, v * 5))) {
      a = Math.min(a, aFree + idm(v, this._lead.gap - 0.4, this._lead.speed));
      hard = Math.min(hard, this._lead.gap - 0.5);
    }
    if (r.strip && !cur.onConn) {
      // beside the cars: a bus at the kerb is not passed on the inside; past standing cars slowly
      const lane = cur.lane;
      if (this.occ.leader(cur.de, lane, cur.s, r.occ, this._lead2) && this._lead2.gap < 30) {
        const k = this._lead2.kind;
        if ((k === MOVER.BUS || k === MOVER.TROLLEYBUS || k === MOVER.TRAM || k === MOVER.CARRIAGE) && this._lead2.speed < 3) {
          a = Math.min(a, aFree + idm(v, this._lead2.gap - 0.6, this._lead2.speed));
          hard = Math.min(hard, this._lead2.gap - 0.8);
        } else if (this._lead2.speed < 1 && this._lead2.gap < 10 && v > 2.8) a = Math.min(a, -1.2);
      }
    }
    let dStop = Math.min(this._stopDistance(r), this._gateGap(r));
    if (foot === 1 && r.walk < 1) dStop = Math.min(dStop, Math.max(0, cur.toStop()));
    if (dStop < Infinity) {
      a = Math.min(a, aFree + idm(v, dStop + S0 * 0.7, 0));
      hard = Math.min(hard, dStop);
    }
    // the player on foot in the way: the bell, slower, and round him - on the left, or between him and the kerb
    let shift = 0;
    if (H._hasPlayer) {
      const dx = H.px - (r.x - r.hz * r.dodge);
      const dz = H.pz - (r.z + r.hx * r.dodge);
      const along = dx * r.hx + dz * r.hz;
      const left = dx * r.hz - dz * r.hx;
      if (along > -1.2 && along < 14 && Math.abs(left) < PASS_BY) {
        shift = left < 0.7 ? left + PASS_BY : left - PASS_BY;
        if (along > -0.3 && along < 12 && Math.abs(left - r.dodge) < PASS_BY - 0.3) {
          a = Math.min(a, aFree + idm(v, Math.max(0, along - 0.9) + S0 * 0.5, 0));
          hard = Math.min(hard, Math.max(0, along - 1.1));
          if (along < 9 && v > 2 && r.bell <= 0) {
            r.bell = 6;
            const A = this.ctx.audio;
            if (A && typeof A.has === 'function' && A.has('bike.bell') && r.kind !== RIDER.SCOOTER) A.playAt('bike.bell', { x: r.x, y: r.y + 1, z: r.z });
          }
        }
      }
    }
    r.sway = 0;
    if (shift !== r.dodge && (shift <= r.dodge || this._roomLeft(r))) {
      const rate = Math.sign(shift - r.dodge) * (0.3 + 0.28 * v);
      const step = Math.abs(rate) * dt;
      if (Math.abs(shift - r.dodge) <= step) r.dodge = shift;
      else {
        r.dodge += Math.sign(rate) * step;
        r.sway = rate;
      }
    }
    if (r.bell > 0) r.bell -= dt;
    if (a < -3.5) a = -3.5;
    let v2 = Math.max(0, v + a * dt);
    let ds = 0.5 * (v + v2) * dt;
    if (hard < Infinity) {
      const lim = Math.max(0, hard);
      if (ds > lim) {
        ds = lim;
        v2 = Math.min(v2, lim / Math.max(dt, 1e-3));
      }
    }
    r.v = v2;
    if (v2 < 0.3) r.stall += dt;
    else r.stall = 0;
    const prevDe = cur.de;
    if (ds > 0) cur.advance(ds);
    if (cur.de !== prevDe || r.sideDe !== cur.de) {
      // a new street: which kerb, whether the cars can pass
      if (!cur.onConn) {
        r.side = this._sideOf(cur.de);
        riderLine(g, cur.de, r.side, _line);
        r.sideDe = cur.de;
        r.strip = _line.strip;
        r.target = _line.offset;
        if (cur.lane !== _line.lane && !cur.onConn) cur.changeLane(_line.lane, 18);
        r.commitDe = -1;
      }
    }
    // on the carriageway of Nevsky on foot: from the kerb until the back wheel is off it
    if (r.walk > 0 && r.afoot) {
      if (cur.onConn) this._setCrossing(r, this._over(cur.de) === cur.next ? g.endNode(cur.de) : -1);
      else if (r.crossing >= 0 && (g.endNode(cur.de ^ 1) !== r.crossing || cur.s > g.laneStart(cur.de) + 1.5)) this._setCrossing(r, -1);
    } else if (r.crossing >= 0) this._setCrossing(r, -1);
    // drift to the line (no jump when the street changes)
    if (!cur.onConn) {
      const d = r.target - cur.offset;
      const step = Math.min(Math.abs(d), (0.25 + 0.12 * v2) * dt);
      cur.offset += Math.sign(d) * step;
    }
    const ohx = r.hx;
    const ohz = r.hz;
    this._sync(r);
    this._report(r);
    // lean into the turn; wheels and cranks
    const turn = dt > 0 ? (ohx * r.hz - ohz * r.hx) / dt : 0; // rad/s, positive to the right
    const want = Math.max(-0.3, Math.min(0.3, (turn * v2) / 9.8));
    r.roll += (want - r.roll) * Math.min(1, dt * 4);
    const wr = r.kind === RIDER.SCOOTER ? SCOOTER.wheelR : BIKE.wheelR;
    r.wheel = (r.wheel + ds / wr) % (Math.PI * 2000);
    // pedal while holding or gaining speed, coast when braking and into a turn
    if (r.kind !== RIDER.SCOOTER && a > -0.25 && v2 > 0.5) r.crank = (r.crank + ds / 5.2) % 1000;
    if (r.walk > 0.5) r.gait = (r.gait + ds / strideOf(this.rec[r.slot * STRIDE + L.H], Math.max(v2, 0.4), this.rec[r.slot * STRIDE + L.SEED])) % 1000;
    // a foot down at a stand
    const down = v2 < 0.6 ? 1 : 0;
    r.foot += (down - r.foot) * Math.min(1, dt * (down ? 5 : 7));
  }

  /** Room up to the stop line before the barrier of a drawbridge that is shut (nav/draw.js); Infinity: none. */
  _gateGap(r) {
    const dr = this.nav.draw;
    if (!dr || !dr.any || !dr.streets) return Infinity;
    const cur = r.cur;
    if (cur.onConn) return Infinity;
    const t = dr.streets;
    const de = cur.de;
    const gate = t.leadGate[de];
    if (gate < 0 || !dr.closed[t.gateB[gate]]) return Infinity;
    const d = de === gate ? t.gateS[gate] - cur.s : this.g.edgeLen[de >> 1] - cur.s + t.leadDist[de];
    return d < -1.5 ? Infinity : Math.max(0, d - 1);
  }

  /** Distance to the line the rider must stop at: a red light, people on the crossing, others' right of way. */
  _stopDistance(r) {
    const g = this.g;
    const cur = r.cur;
    const red = r.red;
    r.red = false;
    if (cur.onConn) return Infinity;
    const de = cur.de;
    const dStop = cur.toStop();
    const v = r.v;
    if (dStop > Math.max(30, (v * v) / (2 * B_COMF) + 15)) return Infinity;
    const nx = cur.next;
    if (nx < 0) return Math.max(0, cur.toEnd());
    if (dStop < 0) r.commitDe = de;
    if (r.commitDe === de) return Infinity;
    const sig = this.signals;
    const occ = this.occ;
    const st = sig ? sig.vehicle(de) : LIGHT.NONE;
    if (st === LIGHT.RED || st === LIGHT.RED_AMBER || (st === LIGHT.AMBER && (v * v) / (2 * B_COMF * 1.5) < dStop)) {
      if (!red) this.stats_.redStops++;
      r.red = true;
      return dStop;
    }
    if (st === LIGHT.AMBER) r.commitDe = de;
    // on foot it takes three times as long: not into a green that is nearly over
    if (st === LIGHT.GREEN && r.afoot) {
      const full = sig.greenShare(de) * sig.data.cycle[sig.controller(de)];
      if (sig.greenLeft(de) < Math.min(16, full * 0.6)) return dStop;
    }
    const node = g.endNode(de);
    if (r.afoot && this._over(de) === nx) return this._wayClear(node, r.stall < 12 ? 4.5 : 2.5) ? Infinity : dStop;
    if (occ.pedsCrossing(de, nx) > 0) return dStop;
    if (st === LIGHT.NONE && g.nodeFlags[node] & NODE.CROSSING && occ.pedsWaiting(de, nx) > 0) return dStop;
    if (g.degree(node) >= 3 && r.stall < PATIENCE) {
      const eta = Math.max(0, cur.toEnd()) / Math.max(v, 1.5);
      if (occ.junctionBlocked(r.occ, de, nx, eta, this._block)) {
        this.stats_.yields++;
        return dStop;
      }
    }
    return Infinity;
  }

  /* ------------------------------------------------------------------------------------------ drawing */

  /**
   * Figures into the people renderer (after the crowd's own `draw`, which reserves `host.extraFigures` more),
   * bicycles and scooters into the gear renderer.
   */
  draw(R, G) {
    const H = this.host;
    const D = Math.min(this.distance, H.drawDist || 220);
    const near = H.lodNear || 18;
    const mid = H.lodMid || 60;
    const far = Math.max(mid, H.lodFar || 140);
    const rec = this.rec;
    const s = H._sphere;
    let drawn = 0;
    for (const r of this.pool) {
      if (!r.live) continue;
      const dx = r.x - H.camX;
      const dy = r.y - H.camY;
      const dz = r.z - H.camZ;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > D) continue;
      if (H._hasCam) {
        s.center.set(r.x, r.y + 0.9, r.z);
        s.radius = 1.6;
        if (!H._frustum.intersectsSphere(s)) continue;
      }
      let lod = d < near ? 0 : d < mid ? 1 : d < far ? 2 : 3;
      if (lod === 0 && R.lods[0].count >= R.lods[0].capacity) lod = 1;
      const l = R.lods[lod];
      if (l.count >= l.capacity) continue;
      const o = r.slot * STRIDE;
      const out = l.data;
      const p = l.count * STRIDE;
      for (let k = 0; k < STRIDE; k++) out[p + k] = rec[o + k];
      const yaw = Math.atan2(-r.hx, -r.hz) + Math.max(-0.45, Math.min(0.45, r.sway / Math.max(r.v, 1.2)));
      const fade = Math.min(r.fade, d > D - 15 ? Math.max(0, (D - d) / 15) : 1);
      const scooter = r.kind === RIDER.SCOOTER;
      const fwd = r.pair ? PAIR_FRONT : 0;
      out[p + L.X] = r.x + r.hx * fwd;
      out[p + L.Y] = r.y + (scooter ? SCOOTER.deckY : 0);
      out[p + L.Z] = r.z + r.hz * fwd;
      out[p + L.YAW] = yaw;
      out[p + L.PHASE] = scooter ? 0 : r.crank % 1;
      out[p + L.SPEED] = 0;
      out[p + L.SIT] = (scooter ? ACT.SCOOTER : ACT.BIKE) + 0.9 * r.foot;
      out[p + L.HEAD] = 0;
      if (r.walk > 0) {
        // beside the bicycle, on its left, both hands on the bars
        const k = r.walk * r.walk * (3 - 2 * r.walk) * PUSH_X;
        out[p + L.X] = r.x + r.hz * k;
        out[p + L.Z] = r.z - r.hx * k;
        if (r.walk > 0.5) {
          out[p + L.SIT] = ACT.PUSH;
          out[p + L.PHASE] = r.gait % 1;
          out[p + L.SPEED] = r.v;
          out[p + L.ARMS] = ARM.ACT + 16 * ARM.ACT;
          out[p + L.LEAN] = 0.04;
        }
      }
      out[p + L.FADE] = fade;
      l.count++;
      drawn++;
      if (r.pair && l.count < l.capacity) {
        // the passenger: the same stance a step behind, both feet on the deck
        const p2 = l.count * STRIDE;
        const rec2 = this.rec2;
        for (let k = 0; k < STRIDE; k++) out[p2 + k] = rec2[o + k];
        out[p2 + L.X] = r.x + r.hx * PAIR_BACK;
        out[p2 + L.Y] = r.y + SCOOTER.deckY;
        out[p2 + L.Z] = r.z + r.hz * PAIR_BACK;
        out[p2 + L.YAW] = yaw;
        out[p2 + L.PHASE] = 0;
        out[p2 + L.SPEED] = 0;
        out[p2 + L.SIT] = ACT.SCOOTER;
        out[p2 + L.HEAD] = 0.25;
        out[p2 + L.FADE] = fade;
        l.count++;
        drawn++;
      }
      if (d < 90 && R.shadows.count < R.shadows.capacity) {
        const sh = R.shadows.data;
        const q = R.shadows.count * 4;
        sh[q] = r.x;
        sh[q + 1] = r.y;
        sh[q + 2] = r.z;
        sh[q + 3] = 0.42;
        R.shadows.count++;
      }
      _put.tint = r.tint;
      _put.aux = r.aux;
      _put.spin = r.wheel;
      _put.phase = scooter ? 0 : r.crank % 1;
      _put.fade = fade;
      // a standing bicycle leans on the foot that is down
      _put.roll = (r.roll * (1 - r.foot) - 0.07 * r.foot * (scooter ? 0.5 : 1)) * (1 - r.walk);
      G.put(scooter ? GEAR.SCOOTER : GEAR.BIKE, r.x, r.y, r.z, yaw, _put);
    }
    this.drawn = drawn;
  }

  /** Forget everyone (a jump, the end of the system). */
  reset() {
    for (const r of this.pool) this._remove(r);
    this._plan = 0;
  }

  stats() {
    const k = [0, 0, 0];
    let strip = 0;
    let stopped = 0;
    let pairs = 0;
    for (const r of this.pool) {
      if (!r.live) continue;
      k[r.kind]++;
      if (r.strip) strip++;
      if (r.v < 0.3) stopped++;
      if (r.pair) pairs++;
    }
    return { riders: this.count, cyclists: k[0], scooters: k[1], couriers: k[2], want: this._want.slice(), strip, stopped, pairs, drawn: this.drawn, ...this.stats_ };
  }

  dispose() {
    this.reset();
    this.pool.length = 0;
  }
}

const _put = { scale: 1, tint: 0xffffff, tint2: 0xffffff, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, aux: 0, stretch: 1, pose: 0, drop: 0 };

/** The IDM interaction term for an obstacle `gap` metres ahead moving at `vl`. */
function idm(v, gap, vl) {
  const dv = v - vl;
  const sStar = S0 + Math.max(0, v * T_HEAD + (v * dv) / (2 * Math.sqrt(A_MAX * B_COMF)));
  const s = Math.max(gap, 0.05);
  return -A_MAX * (sStar / s) * (sStar / s);
}

/** A number 0..1 that changes every twenty seconds (which of the fractional riders is out). */
function hashTick(t, k) {
  const n = Math.floor((t || 0) / 20) * 3 + k;
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
