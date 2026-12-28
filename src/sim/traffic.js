/**
 * Road traffic (system `traffic`, `ctx.world.traffic`): the moving cars near the player and the parked cars that
 * line every street (life.md §3, street.md §2.2, README rule 20). The parts live in src/sim/traffic/ and
 * src/sim/vehicles/:
 *
 * - vehicles/catalog.js  body types, shares, colours and liveries (life.md §3.1-3.3);
 * - vehicles/build.js    procedural bodies at three levels of detail (built in a worker, `vehicles.build`);
 * - vehicles/close.js    the close-up level over them, for the few vehicles one stands beside (`vehicles.buildClose`,
 *                        asked for only when `traffic.lodClose` is above 0); vehicles/nearest.js chooses them;
 * - vehicles/batch.js    one instanced draw per level for every body type (vertex-texture geometry), lamps,
 *                        plates, liveries, lacquer and dirt in the shader;
 * - traffic/clock.js     street tiers, lane densities, hour / month / weather factors, kerb occupancy;
 * - traffic/sim.js       the moving cars on the street graph of `ctx.world.nav`;
 * - traffic/occlusion.js rays against the walls of `ctx.world.collision`: cars appear and go out of sight behind
 *                        houses, not only outside the view cone;
 * - traffic/parked.js    the parked rows, deterministic per street.
 *
 * Moving and parked cars share one `VehicleBatch`: the parked cars are its static range (rebuilt when the camera
 * has moved a few metres or turned a few degrees), the moving ones its dynamic range (every frame). Three draw
 * calls plus the shadow pass of the nearest level, which goes into the nearest shadow map only; the draw call saved
 * there pays for the close-up level: at most `CLOSE_CAPACITY` vehicles within `traffic.lodClose` metres, the nearest
 * first, which leave a stand-in at the nearest level that only casts their shadow.
 *
 * Settings (`Движение`): `traffic.enabled`, `traffic.density`, `traffic.distance`, `traffic.drawDistance`,
 * `traffic.max`, `traffic.parkedDensity`, `traffic.parkedDistance`, `traffic.lodClose`, `traffic.lodNear`,
 * `traffic.lodMid`, `traffic.shadows`, `traffic.sound`, `traffic.headlights`.
 *
 * ```js
 * const T = ctx.world.traffic;
 * T.stats();            // { moving, drawn, parked, parkedDrawn, lod: [n0, n1, n2], close, triangles, ms, ... }
 * T.plateOf(car.seed, car.look)   // the number plate the shader draws on a vehicle: { text: 'А 123 ВС 78', ... }
 * T.sim.cars            // the moving cars: { x, y, z, yaw, v, look, lights, why, ... } (traffic/sim.js)
 * T.lineup([{ x, z, yaw: 45, type: 'sedan', colour: 0x2a4a8a, lights: T.LIGHTS.LOW }]);   // inspection; null ends
 * T.parkedAt(x, z, 0.3, out)   // walkers: is (x, z) within 0.3 m of a car that stands? out: centre, heading, push out
 * ```
 * The moving cars are in `ctx.world.nav.occupancy` (lanes, junctions, crossings); the parked ones are not movers
 * and are answered by `parkedAt` (a hashed grid of the rows kept around the player).
 *
 * Hooks used when present (checked at every call): `ctx.audio.loopOn / playAt` (engines of the nearest cars,
 * tyre hiss on a wet road, the far traffic bed, horns), `ctx.world.lampLight.addSource` (headlight pools on the
 * road at night; see `HeadlightPools` below for the contract).
 */
import { Matrix4, Vector3 } from 'three';
import { VehicleBatch, LIGHTS, linearColours, makePlateAtlas, plateOf } from './vehicles/batch.js';
import { BODY, BODY_INDEX, LIVERY } from './vehicles/catalog.js';
import { buildAllLods, packLod } from './vehicles/build.js';
import { Nearest } from './vehicles/nearest.js';
import { TrafficSim, WHY } from './traffic/sim.js';
import { Occlusion } from './traffic/occlusion.js';
import { parkedOnEdge, stopGrid, taxiRanks, policePosts, coachStand, weddingRow, COACH_HOURS, REC, P } from './traffic/parked.js';
import { MOVER } from './nav/const.js';
import { createLeaderInfo } from './nav/occupancy.js';
import { sitesOf } from './people/sites.js';
import { weddingSeason } from './people/demand.js';
import { seedFrom } from '../core/rng.js';
import { currentRelief } from '../world/relief.js';

const CATEGORY = 'Движение';

/** Instances per level of the shared batch: the nearest level is the expensive one (about 1 500-1 900 triangles). */
const CAPACITY = [96, 900, 3200];
/** Slots of the nearest level kept for moving cars when the parked rows are laid out. */
const LOD0_RESERVE = 24;
/**
 * The close-up level (vehicles/close.js): the vehicles one stands beside, at most this many, the nearest first, of which
 * the parked ones take at most `CLOSE_PARKED` (the rest is kept for what drives or waits at the light).
 */
const CLOSE_CAPACITY = 16;
const CLOSE_PARKED = 10;
/** The parked layout is rebuilt when the camera has moved this far (m) or turned this much (radians). */
const STATIC_MOVE = 5;
const STATIC_TURN = (8 * Math.PI) / 180;
/** Frustum margin of the parked layout: tan of the turn it must survive, per metre of distance. */
const STATIC_MARGIN = 0.2;
/** Parked edges generated per frame at most (each is a few dozen records). */
const PARK_EDGES_PER_FRAME = 40;
/** A teleport farther than this (metres) is an arrival: the street around the player is filled at once. */
const ARRIVE_JUMP = 60;
/** Milliseconds a frame the parked rows may take to generate. */
const PARK_MS_PER_FRAME = 0.5;
const PARK_TMP = 600;
/** Wedding cars come and go no nearer to the player than this (metres), unless he moved the clock or has just come. */
const WED_SEEN = 150;
/** Where he does not look they may come nearer than that, but no nearer than this (metres). */
const WED_NEAR = 40;
/** An arrival or a moved clock takes this long to settle: the weather of the new place and hour comes after it (seconds). */
const WED_SETTLE = 3;
const _wed = createLeaderInfo();

function defineSettings(settings) {
  const def = (d) => settings.define({ category: CATEGORY, ...d });
  def({
    key: 'traffic.enabled',
    label: 'Машины на улицах',
    description: 'Движущиеся и припаркованные автомобили',
    type: 'bool',
    default: true,
  });
  def({
    key: 'traffic.density',
    label: 'Машины: плотность движения',
    description: 'Доля настоящего числа машин на улицах (1 — как в жизни в этот час)',
    type: 'range',
    min: 0,
    max: 1.5,
    step: 0.05,
    default: 1,
    presets: { low: 0.5, medium: 0.75, high: 1, ultra: 1 },
  });
  def({
    key: 'traffic.distance',
    label: 'Машины: радиус движения',
    description: 'В этом радиусе вокруг вас машины ездят по улицам',
    type: 'range',
    min: 100,
    max: 700,
    step: 10,
    unit: 'м',
    default: 400,
    presets: { low: 220, medium: 300, high: 400, ultra: 500 },
  });
  def({
    key: 'traffic.drawDistance',
    label: 'Машины: дальность прорисовки',
    description: 'Дальше этого расстояния машины не рисуются',
    type: 'range',
    min: 100,
    max: 1500,
    step: 50,
    unit: 'м',
    default: 500,
    presets: { low: 300, medium: 400, high: 500, ultra: 700 },
  });
  def({
    key: 'traffic.max',
    label: 'Машины: не больше',
    description: 'Предел одновременно едущих машин вокруг вас',
    type: 'range',
    min: 20,
    max: 400,
    step: 10,
    default: 300,
    presets: { low: 100, medium: 200, high: 300, ultra: 380 },
  });
  def({
    key: 'traffic.parkedDensity',
    label: 'Машины: сколько припарковано',
    description: 'Доля занятых мест у тротуаров (1 — как в жизни)',
    type: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    default: 1,
    presets: { low: 0.5, medium: 0.8, high: 1, ultra: 1 },
  });
  def({
    key: 'traffic.parkedDistance',
    label: 'Машины: дальность припаркованных',
    description: 'До этого расстояния видны машины у тротуаров',
    type: 'range',
    min: 40,
    max: 600,
    step: 10,
    unit: 'м',
    default: 300,
    presets: { low: 120, medium: 200, high: 300, ultra: 450 },
  });
  def({
    key: 'traffic.lodNear',
    label: 'Машины: полная детализация до',
    description: 'Ближе этого расстояния у машин зеркала, ручки, диски и номера',
    type: 'range',
    min: 5,
    max: 100,
    step: 5,
    unit: 'м',
    default: 45,
    presets: { low: 25, medium: 35, high: 45, ultra: 60 },
  });
  def({
    key: 'traffic.lodClose',
    label: 'Машины: вид вплотную до',
    description: 'Ближайшие машины в этом радиусе (не больше шестнадцати) рисуются для взгляда в упор: круглые арки, диски с тормозами за спицами, дворники, антенна, выхлопная труба. 0 — выключено',
    type: 'range',
    min: 0,
    max: 30,
    step: 1,
    unit: 'м',
    default: 15,
    presets: { low: 0, medium: 10, high: 15, ultra: 20 },
  });
  def({
    key: 'traffic.lodMid',
    label: 'Машины: средняя детализация до',
    description: 'Дальше этого расстояния машины рисуются коробками с огнями',
    type: 'range',
    min: 20,
    max: 400,
    step: 10,
    unit: 'м',
    default: 150,
    presets: { low: 90, medium: 120, high: 150, ultra: 220 },
  });
  def({
    key: 'traffic.shadows',
    label: 'Машины: тени',
    description: 'Ближние машины отбрасывают тени от солнца',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  def({
    key: 'traffic.sound',
    label: 'Машины: звук',
    description: 'Моторы ближних машин, шум шин на мокрой дороге, гудки',
    type: 'bool',
    default: true,
  });
  def({
    key: 'traffic.urgent',
    label: 'Машины: скорая и полиция на вызове',
    description: 'Время от времени по улице проезжает скорая или патрульная машина с мигалкой и сиреной',
    type: 'bool',
    default: true,
  });
  def({
    key: 'traffic.service',
    label: 'Машины: коммунальная техника',
    description: 'Поливальные и подметальные машины, снегоуборщики, мусоровозы, экскурсионные автобусы и фургоны на аварийке',
    type: 'bool',
    default: true,
  });
  def({
    key: 'traffic.headlights',
    label: 'Машины: свет фар на дороге',
    description: 'Ночью фары ближних машин освещают асфальт',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
}

/* ------------------------------------------------------------------------------------------- helpers */

const _proj = new Matrix4();
const _inv = new Matrix4();
const _dir = new Vector3();
const _weather = { rain: 0, snow: 0, fog: 0, cover: 0 };
/** Frustum planes as 24 floats (nx, ny, nz, d), filled from the camera every frame. */
const _planes = new Float32Array(24);
/** Frustum the parked layout was built for (planes at build time). */
const _staticPlanes = new Float32Array(24);

function framePlanes(cam, out) {
  cam.updateMatrixWorld();
  _inv.copy(cam.matrixWorld).invert();
  _proj.multiplyMatrices(cam.projectionMatrix, _inv);
  const m = _proj.elements;
  const me0 = m[0], me1 = m[1], me2 = m[2], me3 = m[3];
  const me4 = m[4], me5 = m[5], me6 = m[6], me7 = m[7];
  const me8 = m[8], me9 = m[9], me10 = m[10], me11 = m[11];
  const me12 = m[12], me13 = m[13], me14 = m[14], me15 = m[15];
  setPlane(out, 0, me3 - me0, me7 - me4, me11 - me8, me15 - me12);
  setPlane(out, 1, me3 + me0, me7 + me4, me11 + me8, me15 + me12);
  setPlane(out, 2, me3 + me1, me7 + me5, me11 + me9, me15 + me13);
  setPlane(out, 3, me3 - me1, me7 - me5, me11 - me9, me15 - me13);
  setPlane(out, 4, me3 - me2, me7 - me6, me11 - me10, me15 - me14);
  setPlane(out, 5, me3 + me2, me7 + me6, me11 + me10, me15 + me14);
}

function setPlane(out, i, x, y, z, w) {
  const l = Math.hypot(x, y, z) || 1;
  out[i * 4] = x / l;
  out[i * 4 + 1] = y / l;
  out[i * 4 + 2] = z / l;
  out[i * 4 + 3] = w / l;
}

/** Sphere against the frustum (the far plane is ignored: distances are tested separately). */
function inPlanes(pl, x, y, z, r) {
  y += currentRelief().lift(x, z); // where a hill puts it (0 in a flat city)
  for (let i = 0; i < 24; i += 4) {
    if (i === 16) continue;
    if (pl[i] * x + pl[i + 1] * y + pl[i + 2] * z + pl[i + 3] < -r) return false;
  }
  return true;
}

function setGain(h, v) {
  if (!h) return;
  if (typeof h.setGain === 'function') h.setGain(v);
  else if (typeof h.setVolume === 'function') h.setVolume(v);
  else if (h.gain && typeof h.gain.setTargetAtTime === 'function') h.gain.setTargetAtTime(v, 0, 0.2);
  else if (h.gain && 'value' in h.gain) h.gain.value = v;
}

function stopHandle(h) {
  if (!h) return;
  if (typeof h.stop === 'function') h.stop();
  else if (typeof h === 'function') h();
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/* -------------------------------------------------------------------------------------- parked rows */

/** Floats per car in the walkers' obstacle grid, its cell size (m) and hash size. */
const OBS = 6;
const OBS_CELL = 12;
const OBS_HASH = 4096;
function obsHash(ix, iz) {
  return ((ix * 73856093) ^ (iz * 19349663)) & (OBS_HASH - 1);
}

/**
 * The parked cars around the camera: records per edge of the street graph, generated as the player moves
 * (a few dozen edges per frame) and laid out into the batch's static range.
 */
export class ParkedRows {
  /** @param {Object} nav @param {{id: string, at: number[], n: number}[]} [weddings] rows of wedding cars (people/sites.js `cars`) */
  constructor(nav, weddings = []) {
    this.nav = nav;
    this.g = nav.streets;
    this.weddings = weddings;
    /** Rows asked for while the player stands by (he moved the clock), waiting for a gap in the traffic. */
    this._wedAsk = [];
    this._wx = Infinity;
    this._wz = Infinity;
    /** The clock was moved by hand since the last look at the wedding rows. */
    this._leapt = false;
    /** When he last came or moved the clock (`occupancy.time`), and the rows laid out for a day. */
    this._freeAt = -Infinity;
    this._wedRows = [];
    /** Rows by edge; those of the wedding cars under -1, -2, ... @type {Map<number, {n: number, recs: Float32Array, x: number, z: number, r: number}>} */
    this.edges = new Map();
    this._q = new Int32Array(8192);
    this._tmp = new Float32Array(PARK_TMP * REC);
    this._pending = [];
    this._seen = new Uint32Array(this.g.edgeCount);
    this._stamp = 0;
    this._at = { x: Infinity, z: Infinity, r: 0 };
    /** Metres to the nearest bank, negative on land; set by the system once the water has its shore field. @type {?function(number, number): number} */
    this.shore = null;
    this.stops = stopGrid(nav.transit);
    /** Where taxis wait: by the stations, round the squares. */
    this.ranks = taxiRanks(nav);
    /** The tram graph: nobody parks on the rails. */
    this.rails = nav.tram || null;
    this.posts = policePosts(this.g, this.stops, this.rails);
    this.density = 1;
    this.dayOfYear = 172;
    /** Tourist coaches stand at their places (by the hour, see `setHour`). */
    this.coaches = false;
    this._hour = -1;
    this.count = 0;
    /** Set when records were added or dropped: the static layout must be rebuilt. */
    this.dirty = true;
    /** Bumped with every change of the records (the obstacle grid follows it). */
    this.version = 0;
    // obstacle grid for walkers: per car x z fx fz hl hw, chained per hashed cell
    this._gridVer = -1;
    this._obs = new Float32Array(OBS * 512);
    this._next = new Int32Array(512);
    this._head = new Int32Array(OBS_HASH).fill(-1);
  }

  /**
   * True when (x, z) lies within `pad` metres of a parked car's footprint (an oriented rectangle). With `out`
   * the car is written there: `{ x, z, fx, fz, hl, hw, px, pz }`, the centre, the unit heading, the half length
   * and half width (without pad) and the shortest move (px, pz) that takes the point out of the grown footprint.
   * @param {number} x @param {number} z @param {number} [pad] @param {object|null} [out]
   */
  at(x, z, pad = 0, out = null) {
    if (!this.count) return false;
    if (this._gridVer !== this.version) this._grid();
    const O = this._obs;
    const cx = Math.floor(x / OBS_CELL);
    const cz = Math.floor(z / OBS_CELL);
    // a car is filed under the cell of its centre; a footprint (half length <= 6.5 m) plus pad reaches one cell over
    const reach = pad > OBS_CELL - 7 ? 2 : 1;
    for (let iz = cz - reach; iz <= cz + reach; iz++) {
      for (let ix = cx - reach; ix <= cx + reach; ix++) {
        for (let k = this._head[obsHash(ix, iz)]; k >= 0; k = this._next[k]) {
          const o = k * OBS;
          const dx = x - O[o];
          const dz = z - O[o + 1];
          const hl = O[o + 4] + pad;
          const hw = O[o + 5] + pad;
          if (dx * dx + dz * dz > hl * hl + hw * hw) continue;
          const fx = O[o + 2];
          const fz = O[o + 3];
          const a = dx * fx + dz * fz; // along the car
          const c = dx * -fz + dz * fx; // across (right of the heading)
          if (Math.abs(a) > hl || Math.abs(c) > hw) continue;
          if (out) {
            out.x = O[o];
            out.z = O[o + 1];
            out.fx = fx;
            out.fz = fz;
            out.hl = O[o + 4];
            out.hw = O[o + 5];
            const ea = hl - Math.abs(a);
            const ec = hw - Math.abs(c);
            if (ec <= ea) {
              const m = (c < 0 ? -ec : ec) + (c < 0 ? -0.01 : 0.01);
              out.px = -fz * m;
              out.pz = fx * m;
            } else {
              const m = (a < 0 ? -ea : ea) + (a < 0 ? -0.01 : 0.01);
              out.px = fx * m;
              out.pz = fz * m;
            }
          }
          return true;
        }
      }
    }
    return false;
  }

  _grid() {
    this._gridVer = this.version;
    this._head.fill(-1);
    if (this._next.length < this.count) {
      const cap = Math.max(this.count, this._next.length * 2);
      this._obs = new Float32Array(OBS * cap);
      this._next = new Int32Array(cap);
    }
    const O = this._obs;
    let k = 0;
    for (const ent of this.edges.values()) {
      const R = ent.recs;
      for (let j = 0; j < ent.n && k < this._next.length; j++, k++) {
        const r = j * REC;
        const b = BODY[R[r + P.TYPE]] || BODY[0];
        const yaw = R[r + P.YAW];
        const o = k * OBS;
        O[o] = R[r + P.X];
        O[o + 1] = R[r + P.Z];
        O[o + 2] = -Math.sin(yaw);
        O[o + 3] = -Math.cos(yaw);
        O[o + 4] = b.L * 0.5;
        O[o + 5] = b.W * 0.5 + 0.1; // mirrors
        const h = obsHash(Math.floor(O[o] / OBS_CELL), Math.floor(O[o + 1] / OBS_CELL));
        this._next[k] = this._head[h];
        this._head[h] = k;
      }
    }
  }

  /** The day of the year (a new one is a moved clock to the rows of the wedding cars). */
  setDay(day) {
    if (day === this.dayOfYear) return;
    this.dayOfYear = day;
    this._leapt = true;
  }

  /**
   * The hour of the day: the coaches come in the morning and leave in the evening. Rows in front of the player
   * stay as they are (nothing appears or vanishes there), unless the clock was moved by hand.
   */
  setHour(h, x, z, on = true) {
    const coaches = on && h >= COACH_HOURS[0] && h < COACH_HOURS[1];
    const jump = this._hour >= 0 && Math.abs(h - this._hour) > 0.5;
    if (jump) this._leapt = true;
    this._hour = h;
    if (coaches === this.coaches) return;
    this.coaches = coaches;
    for (const [e, rec] of this.edges) {
      if (!coachStand(this.g, e) || (!jump && Math.hypot(rec.x - x, rec.z - z) - rec.r < 150)) continue;
      this.edges.delete(e);
      this.count -= rec.n;
      this.dirty = true;
      this.version++;
      this._at.x = Infinity;
    }
  }

  /**
   * The cars of the wedding parties (parked.js `weddingRow`): they stand in the kerb lane of streets without a
   * parking strip, so each is a halted mover of the occupancy register too, and the traffic, the buses and the
   * carriages go round it. Call before the traffic moves: a row is laid out where no car of the simulation can be
   * yet (beyond `r`), at an arrival, or when its lane has a gap; it goes when it is out of sight. A party that comes
   * while the player stands by (the rain is over, it strikes twelve) gets its cars where he does not look.
   * @param {boolean} on parties are out (people/demand.js `weddingSeason`)
   * @param {number} r the traffic lives this far round (x, z)
   * @param {import('./traffic/sim.js').TrafficSim} [sim] whose cars make room at an arrival; its `isVisible` tells
   *   where the player looks
   */
  setWeddings(on, x, z, r, sim = null) {
    const occ = this.nav.occupancy;
    if (!this.weddings.length || !occ) return;
    const jump = Math.hypot(x - this._wx, z - this._wz) > ARRIVE_JUMP;
    if (jump || this._leapt) this._freeAt = occ.time;
    const free = Math.abs(occ.time - this._freeAt) <= WED_SETTLE;
    const seen = sim && sim.isVisible;
    this._wx = x;
    this._wz = z;
    this._leapt = false;
    for (let i = 0; i < this.weddings.length; i++) {
      const w = this.weddings[i];
      const d = Math.hypot(w.at[0] - x, -w.at[1] - z);
      const key = -1 - i;
      const ent = this.edges.get(key);
      if (ent && (d > r + 140 || ((!on || ent.day !== this.dayOfYear) && (free || d > WED_SEEN)))) this._dropWedding(key, ent);
      const stands = this.edges.has(key);
      if (free) this._wedAsk[i] = on && !stands;
      if (!on || d > r + 90 || stands) continue;
      const come = this._wedAsk[i] || d > WED_SEEN;
      if (!come && (!seen || d < WED_NEAR || seen(w.at[0], 0, -w.at[1]))) continue;
      const row = this._wedRow(i);
      if (!row) continue;
      if (!come) {
        let k = 0;
        while (k < row.n && !seen(row.recs[k * REC + P.X], row.recs[k * REC + P.Y], row.recs[k * REC + P.Z])) k++;
        if (k < row.n) continue;
      }
      // cars of the simulation may be there already: at an arrival they make room, else wait for a gap in the lane
      const from = row.s[row.n - 1] - BODY[row.recs[(row.n - 1) * REC + P.TYPE]].L - 25;
      if (free && sim && !jump) sim.clearStretch(row.de, row.lane, from, row.s[0] + 2);
      if (!jump && d < r + 20 && occ.leader(row.de, row.lane, from, -1, _wed) && from + _wed.gap < row.s[0] + 2) continue;
      this._wedAsk[i] = false;
      const made = this._entry(row.recs.slice(), row.n);
      made.day = this.dayOfYear;
      made.ids = row.s.map((s, k) => {
        const b = BODY[row.recs[k * REC + P.TYPE]];
        const id = occ.add(MOVER.CAR, b.L, b.W);
        occ.update(id, row.de, row.lane, s, 0);
        occ.halt[id] = 2;
        return id;
      });
      this.edges.set(key, made);
    }
  }

  /** The cars of place `i` today (kept: the place may wait for a gap in the traffic). */
  _wedRow(i) {
    const had = this._wedRows[i];
    if (had && had.day === this.dayOfYear) return had.row;
    const row = weddingRow(this.g, this.weddings[i], { stops: this.stops, dayOfYear: this.dayOfYear }, this._tmp);
    const kept = row && row.n > 0 ? { ...row, recs: this._tmp.slice(0, row.n * REC) } : null;
    this._wedRows[i] = { day: this.dayOfYear, row: kept };
    return kept;
  }

  _dropWedding(key, ent) {
    for (const id of ent.ids) this.nav.occupancy.remove(id);
    this.edges.delete(key);
    this.count -= ent.n;
    this.dirty = true;
    this.version++;
  }

  /** Take the wedding cars off the streets (the traffic is switched off or goes). */
  clearWeddings() {
    for (const [e, ent] of this.edges) if (e < 0) this._dropWedding(e, ent);
    this._wx = Infinity;
    this._freeAt = -Infinity;
  }

  clear() {
    this.clearWeddings();
    this.edges.clear();
    this._pending.length = 0;
    this._at.x = Infinity;
    this.count = 0;
    this.dirty = true;
    this.version++;
  }

  /** Keep the edges within `r` of (x, z); generate a few missing ones. */
  update(x, z, r) {
    const g = this.g;
    if (!g.edgeCount) return;
    const at = this._at;
    if (Math.hypot(x - at.x, z - at.z) > 15 || at.r !== r) {
      at.x = x;
      at.z = z;
      at.r = r;
      const n = g.edgesInRadius(x, z, r + 40, this._q, 1);
      const stamp = ++this._stamp;
      this._pending.length = 0;
      for (let k = 0; k < n; k++) {
        const e = this._q[k];
        this._seen[e] = stamp;
        if (!this.edges.has(e)) this._pending.push(e);
      }
      for (const [e, rec] of this.edges) {
        if (e >= 0 && this._seen[e] !== stamp) {
          this.edges.delete(e);
          this.count -= rec.n;
          this.dirty = true;
          this.version++;
        }
      }
      // nearest first
      const vx = g.nodeX;
      const vz = g.nodeZ;
      this._pending.sort((a, b) => {
        const da = (vx[g.edgeA[a]] - x) ** 2 + (vz[g.edgeA[a]] - z) ** 2;
        const db = (vx[g.edgeA[b]] - x) ** 2 + (vz[g.edgeA[b]] - z) ** 2;
        return db - da;
      });
    }
    // a few edges a frame, within a time budget (the first fill after a teleport takes some frames)
    let budget = PARK_EDGES_PER_FRAME;
    const t0 = performance.now();
    while (this._pending.length && budget-- > 0) {
      this._make(this._pending.pop());
      if (performance.now() - t0 > PARK_MS_PER_FRAME) break;
    }
  }

  _make(e) {
    const g = this.g;
    const n = parkedOnEdge(g, e, { stops: this.stops, rails: this.rails, ranks: this.ranks, posts: this.posts, coaches: this.coaches, dayOfYear: this.dayOfYear, density: this.density, shore: this.shore }, this._tmp, 0, PARK_TMP);
    if (n === 0) {
      this.edges.set(e, { n: 0, recs: null, x: 0, z: 0, r: 0 });
      return;
    }
    this.edges.set(e, this._entry(this._tmp.slice(0, n * REC), n));
  }

  /** The records of a row as an entry of `edges`: linear colours, the middle and the reach of the row. */
  _entry(recs, n) {
    let mx = 0;
    let mz = 0;
    for (let k = 0; k < n; k++) {
      const o = k * REC;
      mx += recs[o + P.X];
      mz += recs[o + P.Z];
      // linear colours once, here
      for (let c = 0; c < 3; c++) {
        recs[o + P.PAINT + c] = srgbToLinear(recs[o + P.PAINT + c]);
        recs[o + P.ACCENT + c] = srgbToLinear(recs[o + P.ACCENT + c]);
      }
    }
    mx /= n;
    mz /= n;
    let r = 0;
    for (let k = 0; k < n; k++) r = Math.max(r, Math.hypot(recs[k * REC + P.X] - mx, recs[k * REC + P.Z] - mz));
    this.count += n;
    this.dirty = true;
    this.version++;
    return { n, recs, x: mx, z: mz, r: r + 4 };
  }
}

/* ------------------------------------------------------------------------------------ headlight pools */

/**
 * Strength of a dipped beam's pool on the road, in units of the lamp light's `headlight` source. A street lamp's
 * pool is capped at `LAMP_CAP` (world/lamps/light.js); on a lit street a dipped beam brightens the asphalt a few
 * metres ahead about as much as a lamp does and does not burn it out.
 */
const BEAM = 0.3;

/**
 * Pools of headlight on the road in front of the nearest moving cars at night, through the lamp-light system
 * when there is one. Contract used (all optional, checked at every call):
 * `lampLight.addSource({ x, y, z, dx, dy, dz, color, intensity, range, angle, kind: 'headlight' }) -> handle`;
 * the handle is moved with `handle.set(params)` or `handle.update(params)` (or `lampLight.updateSource(handle,
 * params)`) and dropped with `handle.remove()` (or `lampLight.removeSource(handle)`).
 */
class HeadlightPools {
  constructor(ctx, n = 4) {
    this.ctx = ctx;
    this.slots = [];
    for (let i = 0; i < n; i++) this.slots.push({ h: null, p: { x: 0, y: 0.7, z: 0, dx: 0, dy: -0.12, dz: -1, color: 0xfff0d8, intensity: 0, range: 28, angle: 0.55, kind: 'headlight' } });
    this.failed = false;
    this._near = [];
  }

  update(cars, cam, on) {
    const LL = this.ctx.world && this.ctx.world.lampLight;
    if (this.failed || !LL || typeof LL.addSource !== 'function') return;
    try {
      const near = this._near;
      near.length = 0;
      if (on) {
        for (const c of cars) {
          if (c.tunnel || !(c.lights & LIGHTS.LOW)) continue;
          const d2 = (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2;
          if (d2 > 90 * 90) continue;
          c._d2 = d2;
          near.push(c);
        }
        near.sort((a, b) => a._d2 - b._d2);
      }
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        const c = near[i];
        if (!c) {
          if (s.h) this._drop(LL, s);
          continue;
        }
        const p = s.p;
        p.x = c.fx + c.bx * 0.2;
        p.y = c.y + 0.7;
        p.z = c.fz + c.bz * 0.2;
        p.dx = c.bx;
        p.dz = c.bz;
        p.intensity = BEAM;
        if (!s.h) s.h = LL.addSource(p) || null;
        else if (typeof s.h.set === 'function') s.h.set(p);
        else if (typeof s.h.update === 'function') s.h.update(p);
        else if (typeof LL.updateSource === 'function') LL.updateSource(s.h, p);
      }
    } catch (err) {
      this.failed = true;
      console.warn('[traffic] headlight pools disabled:', err && err.message);
    }
  }

  _drop(LL, s) {
    if (typeof s.h.remove === 'function') s.h.remove();
    else if (typeof LL.removeSource === 'function') LL.removeSource(s.h);
    s.h = null;
  }

  dispose() {
    const LL = this.ctx.world && this.ctx.world.lampLight;
    for (const s of this.slots) {
      try {
        if (s.h && LL) this._drop(LL, s);
      } catch (err) {
        /* ignore */
      }
      s.h = null;
    }
  }
}

/* ------------------------------------------------------------------------------------------- sound */

/** Engines of the nearest few cars, tyre hiss on a wet road, the far traffic bed and horns (life.md §12). */
class TrafficSound {
  constructor(ctx, n = 3) {
    this.ctx = ctx;
    this.slots = [];
    for (let i = 0; i < n; i++) {
      const pos = { x: 0, y: 0.5, z: 0 };
      this.slots.push({ pos, get: () => pos, engine: null, tyres: null, ge: 0, gt: 0, car: null });
    }
    this.bed = null;
    this.bedLevel = 0;
    /** The siren of the car on a call: a loop that follows it. */
    this.siren = null;
    this.sirenPos = { x: 0, y: 1.8, z: 0 };
    this.sirenGet = () => this.sirenPos;
    this.failed = false;
    this._near = [];
    this._horns = [];
    this._hornBudget = 2;
  }

  update(dt, sim, cam, enabled, wetness) {
    const A = this.ctx.audio;
    if (!A || this.failed) return;
    try {
      if (!enabled) {
        this.stopAll();
        sim.takeHorns(this._horns);
        this._horns.length = 0;
        return;
      }
      const near = this._near;
      near.length = 0;
      let within300 = 0;
      for (const c of sim.cars) {
        const d2 = (c.x - cam.x) ** 2 + (c.y - cam.y) ** 2 + (c.z - cam.z) ** 2;
        if (d2 < 90000 && c.v > 1) within300++;
        if (d2 < 60 * 60 && !c.tunnel) {
          c._d2 = d2;
          near.push(c);
        }
      }
      near.sort((a, b) => a._d2 - b._d2);
      if (typeof A.loopOn === 'function') {
        for (let i = 0; i < this.slots.length; i++) {
          const s = this.slots[i];
          const c = near[i] || null;
          s.car = c;
          const ge = c ? 0.12 + 0.88 * Math.min(1, c.v / 14) : 0;
          const gt = c ? Math.min(1, wetness * 1.2) * Math.min(1, c.v / 8) : 0;
          if (c) {
            s.pos.x = c.x;
            s.pos.y = c.y + 0.5;
            s.pos.z = c.z;
          }
          if (!s.engine && ge > 0.01) s.engine = A.loopOn('traffic.engine', s.get, { gain: 0, volume: 0 }) || null;
          if (s.engine) {
            if (Math.abs(ge - s.ge) > 0.02) {
              s.ge = ge;
              setGain(s.engine, ge);
            }
            if (c && typeof s.engine.setRate === 'function') s.engine.setRate(0.6 + c.v / 12);
            if (ge <= 0.01 && s.ge <= 0.03) {
              stopHandle(s.engine);
              s.engine = null;
              s.ge = 0;
            }
          }
          if (!s.tyres && gt > 0.02) s.tyres = A.loopOn('traffic.tyres', s.get, { gain: 0, volume: 0, wet: true }) || null;
          if (s.tyres) {
            if (Math.abs(gt - s.gt) > 0.02) {
              s.gt = gt;
              setGain(s.tyres, gt);
            }
            if (gt <= 0.01 && s.gt <= 0.03) {
              stopHandle(s.tyres);
              s.tyres = null;
              s.gt = 0;
            }
          }
        }
        // the far bed: 45 + 10 log10(N) dB, at most 72 (life.md §12); the sound is at 72 dB with gain 1
        const db = within300 > 0 ? Math.min(72, 45 + 10 * Math.log10(within300)) : 40;
        const level = 10 ** ((db - 72) / 20);
        if (!this.bed) this.bed = A.loopOn('traffic.bed', () => cam, { gain: 0, volume: 0, follow: true }) || null;
        if (this.bed && Math.abs(level - this.bedLevel) > 0.005) {
          this.bedLevel = level;
          setGain(this.bed, level);
        }
      }
      // the siren of an ambulance or a patrol car on a call (wanted: `traffic.siren`, a wail that loops; until
      // the library has it, the 8 s wail it has, restarted as it ends; a missing name is silent)
      let call = null;
      for (const c of sim.cars) {
        if (c.urgent && (call === null || (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2 < (call.x - cam.x) ** 2 + (call.z - cam.z) ** 2)) call = c;
      }
      if (call) {
        this.sirenPos.x = call.x;
        this.sirenPos.y = call.y + 1.8;
        this.sirenPos.z = call.z;
        const has = typeof A.has === 'function' ? (n) => A.has(n) : () => false;
        if (has('traffic.siren')) {
          if (!this.siren && typeof A.loopOn === 'function') this.siren = A.loopOn('traffic.siren', this.sirenGet, { gain: 0.9, volume: 0.9 }) || null;
        } else if (has('siren') && typeof A.playAt === 'function') {
          this._sirenT = (this._sirenT || 0) - dt;
          if (this._sirenT <= 0) {
            this._sirenT = 7.6;
            A.playAt('siren', { x: call.x, y: call.y + 1.8, z: call.z }, { gain: 0.8, volume: 0.8 });
          }
        }
      } else {
        if (this.siren) {
          stopHandle(this.siren);
          this.siren = null;
        }
        this._sirenT = 0;
      }
      // horns (rare: the simulation only hoots at a player standing in the way, and only after a while)
      this._hornBudget = Math.min(2, this._hornBudget + dt * 0.2);
      const horns = sim.takeHorns(this._horns);
      for (const c of horns) {
        if (typeof A.playAt !== 'function' || this._hornBudget < 1) break;
        this._hornBudget--;
        A.playAt('traffic.horn', { x: c.fx, y: c.y + 0.8, z: c.fz }, { gain: 0.9, volume: 0.9, duration: 0.2 + c.seed * 0.3 });
      }
      horns.length = 0;
    } catch (err) {
      this.failed = true;
      console.warn('[traffic] sound disabled:', err && err.message);
    }
  }

  stopAll() {
    for (const s of this.slots) {
      try {
        stopHandle(s.engine);
        stopHandle(s.tyres);
      } catch (err) {
        /* ignore */
      }
      s.engine = s.tyres = null;
      s.ge = s.gt = 0;
    }
    try {
      stopHandle(this.bed);
    } catch (err) {
      /* ignore */
    }
    this.bed = null;
    this.bedLevel = 0;
    try {
      stopHandle(this.siren);
    } catch (err) {
      /* ignore */
    }
    this.siren = null;
  }
}

/* ------------------------------------------------------------------------------------------- system */

let state = null;

async function buildGeometry(ctx) {
  try {
    const r = await ctx.workers.call('vehicles.build', { width: 1024 }, { timeout: 120000, priority: 2 });
    if (r && r.lods && r.lods.length === 3) return { lods: r.lods, ms: r.ms, where: 'worker' };
  } catch (err) {
    console.warn('[traffic] worker build failed, building on the main thread:', err && err.message);
  }
  const t0 = performance.now();
  const lods = buildAllLods(BODY).map((l) => packLod(l, 1024));
  return { lods, ms: performance.now() - t0, where: 'main' };
}

/** The close-up level, built once it is asked for (a worker, else here). */
async function buildCloseGeometry(ctx) {
  try {
    const r = await ctx.workers.call('vehicles.buildClose', { width: 1024 }, { timeout: 120000, priority: 1 });
    if (r && r.lod && r.lod.index) return { lod: r.lod, ms: r.ms, where: 'worker' };
  } catch (err) {
    console.warn('[traffic] worker build of the close-up level failed, building on the main thread:', err && err.message);
  }
  // (the builder is loaded only now: the first load does not carry it outside the worker)
  const { buildCloseLod, packCloseLod } = await import('./vehicles/close.js');
  const t0 = performance.now();
  const lod = packCloseLod(buildCloseLod(BODY), 1024);
  return { lod, ms: performance.now() - t0, where: 'main' };
}

const _look = { type: 0, colour: 0, accent: 0, livery: 0, metallic: false, dirt: 0 };
const _lin = new Float32Array(6);
const _nearParked = new Nearest(CLOSE_CAPACITY);
const _nearMoving = new Nearest(CLOSE_CAPACITY);

export default {
  id: 'traffic',
  deps: ['nav'],
  after: ['tiles', 'player'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const set = ctx.settings;
    const geo = await buildGeometry(ctx);
    const batch = new VehicleBatch(ctx, geo.lods, {
      name: 'cars',
      capacity: CAPACITY,
      atlas: makePlateAtlas(),
      plates: ctx.city.mod && ctx.city.mod.plates,
      shadows: true,
      nearShadows: true,
    });
    for (const m of batch.meshes) ctx.scene.add(m);
    batch.lods[0].mesh.castShadow = !!set.get('traffic.shadows');

    const nav = ctx.world.nav;
    const hasNav = !!(nav && !nav.empty && nav.streets && nav.streets.edgeCount > 0);
    const sim = hasNav ? new TrafficSim(nav, { seed: seedFrom('traffic', ctx.city.id || 'city'), capacity: set.get('traffic.max') }) : null;
    if (sim) {
      sim.onSpawn = (c) => {
        c.lin = linearColours(c.look, c.lin || new Float32Array(6));
      };
    }
    const parked = hasNav ? new ParkedRows(nav, sitesOf(ctx.city.id).weddings.flatMap((w) => w.cars || [])) : null;
    const s = {
      ctx,
      batch,
      sim,
      parked,
      geo,
      sound: new TrafficSound(ctx),
      pools: new HeadlightPools(ctx),
      off: [],
      ms: 0,
      msMax: 0,
      drawn: 0,
      parkedDrawn: 0,
      lastStatic: { x: Infinity, y: 0, z: 0, dx: 0, dy: 0, dz: -1, n: -1 },
      staticDirty: true,
      lineup: null,
      visible: true,
      wasEnabled: true,
      prevWorld: ctx.world.traffic,
      drawDist: set.get('traffic.drawDistance'),
      visDist: 150,
      lodNear: set.get('traffic.lodNear'),
      lodMid: set.get('traffic.lodMid'),
      lodClose: set.get('traffic.lodClose') || 0,
      closeGeo: null,
      closeAsked: false,
    };
    state = s;
    // the close-up level costs a second of a worker and its textures: only where the setting asks for it
    const wantClose = () => {
      if (s.closeAsked || !(set.get('traffic.lodClose') > 0)) return;
      s.closeAsked = true;
      buildCloseGeometry(ctx).then((g) => {
        if (state !== s) return;
        s.closeGeo = g;
        const mesh = batch.setClose(g.lod, CLOSE_CAPACITY);
        mesh.visible = s.visible;
        ctx.scene.add(mesh);
        s.staticDirty = true;
      });
    };
    wantClose();
    s.off.push(set.onChange('traffic.lodClose', wantClose));
    if (sim) {
      sim.isVisible = (x, y, z) => {
        const cam = ctx.camera.position;
        const d2 = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2;
        if (d2 > s.visDist * s.visDist) return false;
        return inPlanes(_planes, x, y + 0.8, z, 4);
      };
      // in the view cone but behind a house: front, middle and rear of the body all hidden from the camera
      s.occlusion = new Occlusion(() => (ctx.world.collision && ctx.world.collision.store) || null);
      sim.isOccluded = (x, y, z, hx, hz, L) => s.occlusion.bodyHidden(ctx.camera.position, x, y, z, hx, hz, L);
    }
    const restatic = () => {
      s.staticDirty = true;
    };
    if (sim && nav.occupancy && nav.occupancy.bodyTests) {
      // the last look of a walker at the kerb: the bodies of the cars (nav/occupancy.js `bodyNear`)
      const tests = nav.occupancy.bodyTests;
      const bodyTest = (x0, z0, x1, z1, key, key2) => sim.stepInto(x0, z0, x1, z1, key, key2);
      tests.push(bodyTest);
      s.off.push(() => {
        const i = tests.indexOf(bodyTest);
        if (i >= 0) tests.splice(i, 1);
      });
    }
    s.off.push(set.onChange('traffic.shadows', (v) => (batch.lods[0].mesh.castShadow = !!v)));
    s.off.push(
      set.onChange('traffic.parkedDensity', () => {
        if (parked) parked.clear();
      }),
    );
    for (const k of ['traffic.parkedDistance', 'traffic.lodNear', 'traffic.lodMid', 'traffic.lodClose', 'traffic.drawDistance']) s.off.push(set.onChange(k, restatic));
    s.off.push(
      set.onChange('traffic.enabled', (v) => {
        if (!v && sim) sim.clear();
        restatic();
      }),
    );
    s.off.push(
      ctx.events.on('player:teleport', (e) => {
        if (parked) parked._at.x = Infinity;
        restatic();
        // an arrival (not a step off a boat): the street around the player gets its cars at once
        if (sim && e && Number.isFinite(e.x) && Math.hypot(e.x - sim.px, e.z - sim.pz) > ARRIVE_JUMP) sim.arrive();
      }),
    );

    const api = {
      LIGHTS,
      WHY,
      LIVERY,
      BODY,
      sim,
      batch,
      parked,
      /**
       * Parked cars as obstacles for walkers (pedestrians, animals): nav.occupancy holds only what moves on the
       * lanes. True when (x, z) is within `pad` metres of a parked car's footprint; with `out` it receives
       * `{ x, z, fx, fz, hl, hw, px, pz }` (centre, unit heading, half length and width, and the shortest move
       * out of the padded footprint). Only the rows kept around the player exist (`traffic.parkedDistance`).
       * Allocation-free, a hashed grid of 12 m cells. The same goes for whatever stands still in the traffic
       * now, a car in a queue or at its line, a bus, a tram (`out.live` tells them from the parked ones): people
       * walk round the bumper or wait until it moves on. `y`: the height of who asks (a queue on a bridge is in
       * nobody's way below it). `vMax`: count those that creep up to this speed too, with a second's way ahead of them.
       * @param {number} x @param {number} z @param {number} [pad] @param {object|null} [out] @param {number} [y] @param {number} [vMax]
       */
      parkedAt(x, z, pad = 0, out = null, y = NaN, vMax) {
        if (s.lineup) return false;
        if (parked && parked.at(x, z, pad, out)) {
          if (out) out.live = false;
          return true;
        }
        return !!sim && sim.standingAt(x, z, pad, out, y, vMax);
      },
      /**
       * The number plate drawn on a vehicle (the shader composes it from the seed): `{ text, letters, digits, region }`.
       * @param {number} seed the vehicle's seed (`car.seed`, a parked record's `P.SEED`) @param {{livery?: number}} [look]
       */
      plateOf(seed, look) {
        return plateOf(seed, batch.regions, !!look && look.livery === LIVERY.POLICE);
      },
      /** The moving cars (empty without a street graph). */
      get cars() {
        return sim ? sim.cars : [];
      },
      /** Numbers for the debug overlay, the budget and the tests. */
      stats() {
        const counts = batch.counts();
        return {
          moving: sim ? sim.cars.length : 0,
          target: sim ? Math.round(sim.target) : 0,
          drawn: s.drawn,
          parked: parked ? parked.count : 0,
          parkedDrawn: s.parkedDrawn,
          lod: counts,
          close: batch.closeCount(),
          triangles: Math.round(batch.triangles()),
          drawCalls: counts.filter((n) => n > 0).length + (batch.closeCount() > 0 ? 1 : 0),
          ms: Math.round(s.ms * 1000) / 1000,
          msMax: Math.round(s.msMax * 1000) / 1000,
          geometryMs: Math.round(geo.ms),
          geometryBuiltIn: geo.where,
          closeGeometryMs: s.closeGeo ? Math.round(s.closeGeo.ms) : null,
          sim: sim ? { ...sim.stats, effRadius: Math.round(sim.effRadius), time: Math.round(sim.time), occSegTests: s.occlusion ? s.occlusion.tests : 0 } : null,
        };
      },
      /**
       * Show posed vehicles instead of the traffic, for looking at the models (null restores the traffic).
       * Entry: `{ x, z, y?, yaw (compass degrees), type: id or index, colour, accent, livery, metallic, dirt,
       * lights, steer, spin, seed, lod }` (`lod: -1` asks for the close-up level whatever the distance).
       */
      lineup(list) {
        s.lineup = list ? list.map((e) => ({ ...e, type: typeof e.type === 'string' ? BODY_INDEX[e.type] : e.type || 0 })) : null;
        s.staticDirty = true;
        return s.lineup ? s.lineup.length : 0;
      },
    };
    ctx.world.traffic = api;
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    const t0 = performance.now();
    const set = ctx.settings;
    const batch = s.batch;
    const enabled = !!set.get('traffic.enabled');
    if (enabled !== s.visible) {
      s.visible = enabled;
      for (const m of batch.meshes) m.visible = enabled;
    }
    if (!enabled) {
      if (s.wasEnabled) {
        s.sound.stopAll();
        s.pools.dispose();
        if (s.parked) s.parked.clearWeddings();
        s.wasEnabled = false;
      }
      return;
    }
    s.wasEnabled = true;
    const cam = ctx.camera;
    const cp = cam.position;
    framePlanes(cam, _planes);
    s.drawDist = set.get('traffic.drawDistance');
    s.visDist = Math.max(150, 0.5 * s.drawDist);
    s.lodNear = set.get('traffic.lodNear');
    s.lodMid = Math.max(s.lodNear, set.get('traffic.lodMid'));
    s.lodClose = batch.close ? Math.min(s.lodNear, set.get('traffic.lodClose') || 0) : 0;

    if (s.lineup) {
      writeLineup(s, cp);
      finish(s, t0);
      return;
    }

    // ---- moving cars
    const env = ctx.env;
    const sim = s.sim;
    if (sim) {
      const p = ctx.player && ctx.player.position ? ctx.player.position : cp;
      sim.capacity = set.get('traffic.max');
      sim.setArea(p.x, p.z, set.get('traffic.distance'));
      sim.urgent = set.get('traffic.urgent') !== false;
      const rain = env.rain || 0;
      sim.roles.on = sim.halts = set.get('traffic.service') !== false;
      const weather = ctx.world.weather;
      _weather.rain = rain;
      _weather.snow = env.snow || 0;
      _weather.fog = typeof env.fog === 'number' ? env.fog : 0;
      _weather.cover = (weather && weather.roadSnow) || 0;
      sim.setClock(env.time, env.dayOfYear, _weather, set.get('traffic.density'), {
        lowBeams: env.night > 0.15 || rain > 0.3 || !!env.lampsOn,
        wetness: env.wetness || 0,
      });
      sim.setPlayer(p.x, p.y, p.z, !!(ctx.player && ctx.player.mode === 'walk'));
      // the people of the city, where that system runs: cars brake for anybody on the carriageway
      sim.transit = ctx.world.transit || null; // (its `vehicles`: the bodies of the buses and trams)
      const people = ctx.world.pedestrians;
      sim.walkers = people && people.crowd && people.crowd.key1 ? people.crowd : null;
      // the wedding cars stand before the traffic of an arrival is laid out round them
      if (s.parked) {
        const hour = typeof env.time === 'number' ? env.time : 12;
        s.parked.setDay(env.dayOfYear || 172);
        s.parked.setHour(hour, cp.x, cp.z, sim.halts);
        s.parked.setWeddings(sim.halts && weddingSeason(s.parked.dayOfYear, hour, _weather) >= 0, p.x, p.z, set.get('traffic.distance'), sim);
      }
      sim.step(dt);
    }

    // ---- parked rows
    const parked = s.parked;
    if (parked) {
      if (!parked.shore) {
        // the banks, once the water knows them: the rows are laid out anew, clear of the footways by the railings
        const water = ctx.world.water;
        if (water && water.field) {
          parked.shore = (x, z) => water.shoreDistanceAt(x, z);
          parked.clear();
        }
      }
      parked.density = set.get('traffic.parkedDensity');
      parked.update(cp.x, cp.z, set.get('traffic.parkedDistance'));
    }
    cam.getWorldDirection(_dir);
    const ls = s.lastStatic;
    const turn = Math.acos(Math.max(-1, Math.min(1, _dir.x * ls.dx + _dir.y * ls.dy + _dir.z * ls.dz)));
    if (s.staticDirty || (parked && parked.dirty) || Math.hypot(cp.x - ls.x, cp.y - ls.y, cp.z - ls.z) > STATIC_MOVE || turn > STATIC_TURN) {
      ls.x = cp.x;
      ls.y = cp.y;
      ls.z = cp.z;
      ls.dx = _dir.x;
      ls.dy = _dir.y;
      ls.dz = _dir.z;
      _staticPlanes.set(_planes);
      layoutParked(s, cp, set.get('traffic.parkedDistance'));
      s.staticDirty = false;
      if (parked) parked.dirty = false;
    }

    // ---- moving cars into the dynamic range
    batch.beginDynamic();
    let drawn = 0;
    if (sim) {
      const D2 = s.drawDist * s.drawDist;
      const n0 = s.lodNear * s.lodNear;
      const n1 = s.lodMid * s.lodMid;
      // the nearest few beside the camera at the close-up level, as many as the parked ones have left
      const nc = s.lodClose * s.lodClose;
      const near = _nearMoving;
      near.reset(nc > 0 ? CLOSE_CAPACITY - batch.closeCount() : 0);
      if (near.max > 0) {
        for (const c of sim.cars) {
          if (c.tunnel) continue;
          const d2 = (c.x - cp.x) ** 2 + (c.y - cp.y) ** 2 + (c.z - cp.z) ** 2;
          if (d2 < nc && batch.close.packed.index[c.look.type] >= 0 && inPlanes(_planes, c.x, c.y + 0.9, c.z, c.L * 0.5 + 0.6)) near.offer(d2, c, 0);
        }
      }
      for (const c of sim.cars) {
        if (c.tunnel) continue;
        const d2 = (c.x - cp.x) ** 2 + (c.y - cp.y) ** 2 + (c.z - cp.z) ** 2;
        if (d2 > D2) continue;
        if (!inPlanes(_planes, c.x, c.y + 0.9, c.z, c.L * 0.5 + 0.6)) continue;
        if (d2 < nc && near.has(c, 0) && batch.addClose(c.x, c.y, c.z, c.yaw, c.pitch, c.lean, c.look, c.seed, c.spin, c.steer, c.lights, c.lin)) {
          drawn++;
          continue;
        }
        let lod = d2 < n0 ? 0 : d2 < n1 ? 1 : 2;
        while (lod < 3 && !batch.add(lod, c.x, c.y, c.z, c.yaw, c.pitch, c.lean, c.look, c.seed, c.spin, c.steer, c.lights, c.lin)) lod++;
        if (lod < 3) drawn++;
      }
    }
    batch.endDynamic();
    s.drawn = drawn;

    // ---- sound and light
    if (sim) {
      s.sound.update(dt, sim, cp, !!set.get('traffic.sound'), env.wetness || 0);
      s.pools.update(sim.cars, cp, !!set.get('traffic.headlights') && env.night > 0.3);
    }
    finish(s, t0);
  },

  dispose() {
    const s = state;
    if (!s) return;
    state = null;
    for (const fn of s.off) if (typeof fn === 'function') fn();
    s.sound.stopAll();
    s.pools.dispose();
    if (s.sim) s.sim.dispose();
    if (s.parked) s.parked.clearWeddings();
    for (const m of s.batch.meshes) if (m.parent) m.parent.remove(m);
    s.batch.dispose();
    const w = s.ctx.world;
    if (w.traffic && w.traffic.batch === s.batch) w.traffic = s.prevWorld || null;
  },
};

function finish(s, t0) {
  const ms = performance.now() - t0;
  s.ms = s.ms * 0.95 + ms * 0.05;
  s.msMax = Math.max(s.msMax * 0.995, ms);
}

/** The parked rows within the distance and (generously) in view, into the static range. */
function layoutParked(s, cp, dist) {
  const batch = s.batch;
  batch.beginStatic();
  let n = 0;
  const parked = s.parked;
  if (parked) {
    const D2 = dist * dist;
    const n0 = s.lodNear * s.lodNear;
    const n1 = s.lodMid * s.lodMid;
    const reserve = Math.min(LOD0_RESERVE, CAPACITY[0] >> 1);
    // the nearest few at the close-up level: the layout stays while the camera walks `STATIC_MOVE`, so half of that further
    const rc = s.lodClose > 0 ? s.lodClose + STATIC_MOVE * 0.5 : 0;
    const nc = rc * rc;
    const near = _nearParked;
    near.reset(nc > 0 ? CLOSE_PARKED : 0);
    if (near.max > 0) {
      const index = batch.close.packed.index;
      for (const ent of parked.edges.values()) {
        if (!ent.n || Math.hypot(ent.x - cp.x, ent.z - cp.z) - ent.r > rc) continue;
        const R = ent.recs;
        for (let k = 0; k < ent.n; k++) {
          const o = k * REC;
          const d2 = (R[o + P.X] - cp.x) ** 2 + (R[o + P.Y] - cp.y) ** 2 + (R[o + P.Z] - cp.z) ** 2;
          if (d2 >= nc || !(index[R[o + P.TYPE]] >= 0)) continue;
          if (inPlanes(_staticPlanes, R[o + P.X], R[o + P.Y] + 0.9, R[o + P.Z], BODY[R[o + P.TYPE]].L * 0.5 + 0.6 + Math.sqrt(d2) * STATIC_MARGIN)) near.offer(d2, ent, k);
        }
      }
    }
    for (const ent of parked.edges.values()) {
      if (!ent.n) continue;
      const de = Math.hypot(ent.x - cp.x, ent.z - cp.z) - ent.r;
      if (de > dist) continue;
      if (!inPlanes(_staticPlanes, ent.x, 1, ent.z, ent.r + 3 + Math.max(0, de) * STATIC_MARGIN)) continue;
      const R = ent.recs;
      for (let k = 0; k < ent.n; k++) {
        const o = k * REC;
        const x = R[o + P.X];
        const y = R[o + P.Y];
        const z = R[o + P.Z];
        const d2 = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2;
        if (d2 > D2) continue;
        const type = R[o + P.TYPE];
        const b = BODY[type];
        if (!inPlanes(_staticPlanes, x, y + 0.9, z, b.L * 0.5 + 0.6 + Math.sqrt(d2) * STATIC_MARGIN)) continue;
        let lod = d2 < n0 ? 0 : d2 < n1 ? 1 : 2;
        if (lod === 0 && batch.room(0) <= reserve) lod = 1;
        _look.type = type;
        _look.livery = R[o + P.LIVERY];
        _look.dirt = R[o + P.DIRT];
        _look.metallic = R[o + P.METALLIC] > 0.5;
        for (let c = 0; c < 3; c++) {
          _lin[c] = R[o + P.PAINT + c];
          _lin[3 + c] = R[o + P.ACCENT + c];
        }
        if (d2 < nc && near.has(ent, k) && batch.addClose(x, y, z, R[o + P.YAW], R[o + P.PITCH], R[o + P.ROLL], _look, R[o + P.SEED], R[o + P.SPIN], R[o + P.STEER], R[o + P.LIGHTS], _lin)) {
          n++;
          continue;
        }
        while (lod < 3 && !batch.add(lod, x, y, z, R[o + P.YAW], R[o + P.PITCH], R[o + P.ROLL], _look, R[o + P.SEED], R[o + P.SPIN], R[o + P.STEER], R[o + P.LIGHTS], _lin)) lod++;
        if (lod < 3) n++;
      }
    }
  }
  batch.endStatic();
  s.parkedDrawn = n;
}

/** The inspection line-up: every entry posed where it was asked, at the level its distance asks for. */
function writeLineup(s, cp) {
  const batch = s.batch;
  batch.beginStatic();
  batch.endStatic();
  batch.beginDynamic();
  const g = s.ctx.world.ground;
  for (const e of s.lineup) {
    const y = e.y !== undefined ? e.y : g && typeof g.heightAt === 'function' ? g.heightAt(e.x, e.z) : 0;
    const d = Math.hypot(e.x - cp.x, y - cp.y, e.z - cp.z);
    let lod = e.lod !== undefined ? e.lod : d < s.lodNear ? 0 : d < s.lodMid ? 1 : 2;
    _look.type = e.type;
    _look.colour = e.colour !== undefined ? e.colour : 0x8a8d90;
    _look.accent = e.accent || 0;
    _look.livery = e.livery || 0;
    _look.metallic = e.metallic !== undefined ? !!e.metallic : true;
    _look.dirt = e.dirt || 0;
    const yaw = (-(e.yaw || 0) * Math.PI) / 180;
    const seed = e.seed !== undefined ? e.seed : 0.37;
    if ((lod < 0 || (e.lod === undefined && d < s.lodClose)) && batch.addClose(e.x, y, e.z, yaw, e.pitch || 0, e.roll || 0, _look, seed, e.spin || 0, e.steer || 0, e.lights || 0)) continue;
    if (lod < 0) lod = 0;
    while (lod < 3 && !batch.add(lod, e.x, y, e.z, yaw, e.pitch || 0, e.roll || 0, _look, seed, e.spin || 0, e.steer || 0, e.lights || 0)) lod++;
  }
  batch.endDynamic();
  s.drawn = s.lineup.length;
  s.parkedDrawn = 0;
}
