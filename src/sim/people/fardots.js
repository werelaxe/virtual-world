/**
 * People far away: one speck each, so that from the air (and down the length of Nevsky) the city beyond the
 * draw distance of the real figures is not empty. One draw call of points, nothing simulated.
 *
 * Where the specks stand follows the same numbers as the crowd (demand.js: people per 100 m of pavement by zone,
 * hour, season and weather; the busy squares of life.md 6.2), so Palace Square and Nevsky are thick with them on
 * a July evening and nearly bare in a January night. They are placed on the walk lanes and inside the outlines
 * of the pedestrian squares, deterministically (the same specks every time the place is seen at that hour).
 *
 * The city is cut into cells of 250 m. A cell's specks are worked out once (a few hundred edges per frame, inside
 * a time budget, nearest cells first) and kept while the cell is within reach; they are worked out again when the
 * hour, the weather or the density setting changes. Each speck carries a priority, so thinning the whole set to
 * the cap takes the same specks every time and nothing flickers.
 *
 * They walk: each speck goes to and fro at a walking pace along a straight piece of its lane (on a square most
 * stroll across it, the others stand), worked out in the vertex shader from the clock, so nothing is uploaded.
 *
 * A speck is hidden nearer than the draw distance of the figures (`near`): there the real people stand. From the air,
 * where a street is looked down on and the figures (a share of the real numbers, setting `pedestrians.density`) look
 * sparse, half of the specks stand between the far half of the figures too and make the numbers up.
 *
 * They have to be seen: from 80 m up Nevsky is two dark streams on the snow. So from the air a speck is never under
 * 2 x 4 pixels of a 720-line picture within 500 m, and the coats of the cold months are dark. A coat is lit as the
 * figures are, by the light of the hour (a dark one is nearly black against the snow); over wet stone, which is dark
 * itself, it is a little lighter. At eye level the marks are smaller: the people of the far bank are no picket fence.
 *
 * ```js
 * const far = new FarDots(ctx, crowd);   // crowd: zones, demand, the walk graph
 * far.density = 1; far.distance = 1500; far.near = crowd.drawDist;
 * far.update(dt);                        // every frame
 * far.stats();                           // { dots, cells, pending, shown, scale, ms }
 * ```
 */
import { BufferGeometry, BufferAttribute, Points, PointsMaterial, DynamicDrawUsage, Sphere, Vector3 } from 'three';
import { hashFloat, seedFrom, mulberry32 } from '../../core/rng.js';
import { EDGE } from '../nav/const.js';
import { ZONE } from './demand.js';

/** Side of a cell, metres. */
export const FAR_CELL = 250;
/** Most specks drawn at density 1 (the set is thinned evenly beyond it). */
export const FAR_CAP = 12000;
/** Most specks kept for one cell. */
const CELL_MAX = 2400;
/** Share of the real crowd that gets a speck at density 1. */
const SHARE = 0.8;
/** From this height over the ground on the specks begin to fill in between the figures, metres; from the second on they do in full. */
const AIR = [25, 60];
/** ... from this share of the figures' draw distance on. */
const AIR_NEAR = 0.45;
/** Longest way a speck walks from its middle before it turns round, metres. */
const STROLL = 34;
/** Share of the people of a lane and of a square who stand. */
const STAND_LANE = 0.1;
const STAND_SQUARE = 0.45;
/** Edges looked at between two looks at the clock while a cell is worked out. */
const BATCH = 12;

/** Coats and jackets seen from far away (sRGB bytes): mostly dark, some light, a few bright. */
const COATS = [
  [38, 40, 48], [30, 32, 38], [52, 56, 66], [70, 72, 78], [44, 52, 74], [58, 70, 96], [92, 96, 104], [120, 112, 100],
  [150, 138, 120], [176, 168, 154], [198, 196, 190], [84, 60, 50], [110, 44, 44], [150, 52, 48], [52, 84, 70], [176, 150, 60],
];
/** How many of them, from the front of the list, are worn in the cold months besides the dark red, the green and the mustard. */
const COLD = [0, 1, 2, 3, 4, 5, 0, 1, 2, 4, 6, 11, 12, 14, 0, 1, 3, 13, 15];
/** Summer adds light shirts and dresses. */
const SUMMER = [[214, 212, 206], [190, 200, 214], [222, 206, 180], [200, 96, 84], [96, 140, 176], [226, 226, 224], [180, 190, 150], [214, 170, 80]];

/**
 * How many specks a walk lane gets (before thinning) and the priority of each.
 * @param {number} per100 people per 100 m of this pavement right now
 * @param {number} len metres @param {number} k everything else (side share, lumpiness, density setting, SHARE)
 * @returns {number} expected specks (may be fractional: speck j shows while `(j + u) / expected < scale`)
 */
export function farExpect(per100, len, k) {
  const e = (per100 * len * k) / 100;
  return e > 0 ? e : 0;
}

/**
 * The colour of speck `u` (0..1) on day `day`.
 * @param {number} u @param {number} day 1..365 @param {number[]|Uint8Array} out @param {number} o offset
 */
export function farColor(u, day, out, o) {
  const summer = day > 135 && day < 260;
  if (day < 100 || day > 304) {
    const w = COATS[COLD[Math.min(COLD.length - 1, Math.floor(u * COLD.length))]];
    out[o] = w[0];
    out[o + 1] = w[1];
    out[o + 2] = w[2];
    return;
  }
  const n = COATS.length + (summer ? SUMMER.length * 2 : 0);
  const i = Math.min(n - 1, Math.floor(u * n));
  const c = i < COATS.length ? COATS[i] : SUMMER[(i - COATS.length) % SUMMER.length];
  out[o] = c[0];
  out[o + 1] = c[1];
  out[o + 2] = c[2];
}

const _s = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _a = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _b = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };

export class FarDots {
  /**
   * @param {Object} ctx engine context (`scene`, `env`, `camera`, `player`)
   * @param {import('./crowd.js').Crowd} crowd the crowd: its nav graph, zones and demand
   * @param {{headless?: boolean}} [opts] `headless`: no three.js objects (tests, node runs)
   */
  constructor(ctx, crowd, opts = {}) {
    this.ctx = ctx;
    this.crowd = crowd;
    /** Setting: how many (0 none, 1 normal). */
    this.density = 1;
    /** Setting: how far specks are kept, metres. */
    this.distance = 1500;
    /** Specks nearer than this to the camera are hidden (the draw distance of the figures), metres. */
    this.near = 220;
    this.cap = Math.round(FAR_CAP * 2);
    /** @type {Map<number, {key: number, cx: number, cz: number, n: number, pos: Float32Array, col: Uint8Array, pri: Float32Array, walk: Float32Array, epoch: number, done: boolean}>} */
    this.cells = new Map();
    this._queue = [];
    this._job = null;
    this._edges = new Int32Array(16384);
    this._jPos = new Float32Array(CELL_MAX * 3);
    this._jCol = new Uint8Array(CELL_MAX * 3);
    this._jPri = new Float32Array(CELL_MAX);
    this._jWalk = new Float32Array(CELL_MAX * 4);
    this._jIdx = new Uint32Array(CELL_MAX);
    this._zone = null; // zones of edges the crowd could not keep (their tile not read)
    this._epoch = 0;
    this._epochKey = '';
    this._cx = 1e9;
    this._cz = 1e9;
    this._dirty = false;
    this._since = 0;
    this._order = [];
    /** Height of the paving of each square met so far. @type {Map<number, number>} */
    this._sqY = new Map();
    this.shown = 0;
    this.scale = 1;
    this.ms = 0;
    this.total = 0;
    this.pos = new Float32Array(this.cap * 3);
    this.col = new Uint8Array(this.cap * 3);
    /** Per speck: half of the way it walks (x, y, z metres; 0 stands) and its phase 0..1. */
    this.walk = new Float32Array(this.cap * 4);
    this._time = 0;
    this.points = null;
    if (!opts.headless && ctx.scene) {
      const g = new BufferGeometry();
      const pa = new BufferAttribute(this.pos, 3);
      pa.setUsage(DynamicDrawUsage);
      const ca = new BufferAttribute(this.col, 3, true);
      ca.setUsage(DynamicDrawUsage);
      g.setAttribute('position', pa);
      g.setAttribute('color', ca);
      const wa = new BufferAttribute(this.walk, 4);
      wa.setUsage(DynamicDrawUsage);
      g.setAttribute('aWalk', wa);
      g.setDrawRange(0, 0);
      g.boundingSphere = new Sphere(new Vector3(), 1e7);
      const m = new PointsMaterial({ size: 1.8, sizeAttenuation: true, vertexColors: true, fog: true });
      this.uniforms = { uFarNear: { value: this.near }, uFarFull: { value: this.near }, uFarLight: { value: 1 }, uFarTime: { value: 0 }, uFarAir: { value: 0 } };
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uFarNear = this.uniforms.uFarNear;
        sh.uniforms.uFarFull = this.uniforms.uFarFull;
        sh.uniforms.uFarLight = this.uniforms.uFarLight;
        sh.uniforms.uFarTime = this.uniforms.uFarTime;
        sh.uniforms.uFarAir = this.uniforms.uFarAir;
        // an upright mark the size of a man, of at least 2 x 4 pixels of 720 lines from the air (1 x 2 far off), of
        // 1.5 x 3 (1 x 2) at eye level; nothing where the real figures are drawn, half of them where they thin out
        // as seen from the air. Seen from above a man is shorter; from 6 pixels on he has a head and narrower legs
        sh.vertexShader = sh.vertexShader
          .replace('void main() {', 'uniform float uFarNear;\nuniform float uFarFull;\nuniform float uFarTime;\nuniform float uFarAir;\nattribute vec4 aWalk;\nvarying float vFarHalf;\nvarying float vFarMan;\nvoid main() {')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float farA = length(aWalk.xyz);
            if (farA > 0.5) {
              float farT = fract(uFarTime * (1.1 + 0.45 * fract(aWalk.w * 7.31)) / (4.0 * farA) + aWalk.w);
              transformed += aWalk.xyz * (4.0 * abs(farT - 0.5) - 1.0);
            }`,
          )
          .replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb = pow(max(vColor.rgb, vec3(1e-4)), vec3(2.2));') // (the coats are kept in sRGB)
          .replace(
            '#include <fog_vertex>',
            `#include <fog_vertex>
            float farD = length(mvPosition.xyz);
            float farOff = smoothstep(500.0, 1400.0, farD);
            float farMin = max(2.0, scale * mix(mix(0.0084, 0.0052, farOff), mix(0.0112, 0.0062, farOff), uFarAir));
            float farDown = clamp(-(viewMatrix[1].x * mvPosition.x + viewMatrix[1].y * mvPosition.y + viewMatrix[1].z * mvPosition.z) / max(farD, 1.0), 0.0, 1.0);
            gl_PointSize = clamp(gl_PointSize * projectionMatrix[1][1] * (sqrt(1.0 - farDown * farDown) + 0.2 * farDown), farMin, max(farMin, scale * 0.028));
            vFarHalf = clamp(1.0 / gl_PointSize, 0.15, 0.27);
            vFarMan = smoothstep(5.0, 6.0, gl_PointSize);
            if (farD < uFarNear || (farD < uFarFull && fract(aWalk.w * 13.7) > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
          );
        sh.fragmentShader = sh.fragmentShader
          .replace(
            'void main() {',
            `uniform float uFarLight;
varying float vFarHalf;
varying float vFarMan;
void main() {
  float farW = gl_PointCoord.y < 0.17 ? 0.55 : gl_PointCoord.y < 0.58 ? 1.0 : 0.7;
  if (abs(gl_PointCoord.x - 0.5) > vFarHalf * mix(1.0, farW, vFarMan)) discard;`,
          )
          .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= uFarLight * (gl_PointCoord.y < 0.28 ? 1.25 : 1.0);');
      };
      this.points = new Points(g, m);
      this.points.frustumCulled = false;
      this.points.name = 'people-far';
      this.points.matrixAutoUpdate = false;
      ctx.scene.add(this.points);
    }
  }

  /** 0 at eye height .. 1 from the height at which the specks fill in between the figures. */
  static air(y) {
    const u = Math.max(0, Math.min(1, (y - AIR[0]) / (AIR[1] - AIR[0])));
    return u * u * (3 - 2 * u);
  }

  /**
   * The light on somebody who stands in the street, as a factor of the colour of the coat: half of the sky and of
   * the ground round him, the sun on a part of what is seen of him, the lamps at night. A little less over snow (the
   * eye takes the white for its measure), more over wet stone.
   * @param {Object} env `ambientSky`, `ambientGround`, `sunColor`, their intensities, `snowCover`, `wetness`, `lampsOn`
   */
  static light(env) {
    const lum = (c, d) => (c ? 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b : d);
    const num = (v, d) => (typeof v === 'number' && v >= 0 ? v : d);
    const s = Math.min(1, num(env.snowCover, 0));
    const w = Math.min(1, num(env.wetness, 0)) * (1 - s);
    const sky = 0.5 * (lum(env.ambientSky, 0.73) + lum(env.ambientGround, 0.4)) * num(env.ambientIntensity, 1.5);
    const sun = 0.4 * lum(env.sunColor, 0.96) * num(env.sunIntensity, 3);
    return ((sky + sun) / Math.PI + 0.1 * Math.min(1, num(Number(env.lampsOn), 0))) * (1 - 0.2 * s) * (1 + 0.55 * w);
  }

  /** The cell that holds (x, z). */
  static key(x, z) {
    return (Math.floor(x / FAR_CELL) + 4096) * 8192 + (Math.floor(z / FAR_CELL) + 4096);
  }

  /** @param {number} dt seconds */
  update(dt) {
    const C = this.crowd;
    const t0 = performance.now();
    if (!C || !C.nav || !C.g || !(this.density > 0)) {
      if (this.shown !== 0) this._show(0);
      this.ms = 0;
      return;
    }
    const x = C.px;
    const z = C.pz;
    // the hour, the weather and the setting decide how many stand where: another epoch, every cell again in turn
    const W = C.weather || {};
    const key = `${Math.floor(C.hour * 2)}|${Math.floor((C.day || 1) / 7)}|${W.rain > 0.15 ? 1 : 0}|${W.snow > 0.15 ? 1 : 0}|${Math.round((W.temp || 0) / 6)}|${this.density.toFixed(2)}`;
    if (key !== this._epochKey) {
      this._epochKey = key;
      this._epoch++;
      this._cx = 1e9;
    }
    if (Math.abs(x - this._cx) > 60 || Math.abs(z - this._cz) > 60) {
      this._cx = x;
      this._cz = z;
      this._plan(x, z);
    }
    // work: inside a share of the frame's time (a slow frame leaves more)
    const budget = Math.max(0.5, Math.min(8, dt * 1000 * 0.04));
    while (this._job || this._queue.length > 0) {
      if (!this._job) {
        this._job = this._start(this._queue.pop());
        if (performance.now() - t0 > budget) break;
      }
      if (this._step(this._job, t0 + budget)) {
        this._job = null;
        this._dirty = true;
      }
      if (performance.now() - t0 > budget) break;
    }
    this._since += dt;
    if (this._dirty && (this._since > 0.4 || this._queue.length === 0)) {
      this._dirty = false;
      this._since = 0;
      this._assemble();
    }
    this._time += dt;
    if (this.uniforms) {
      this.uniforms.uFarTime.value = this._time;
      const env = this.ctx.env || {};
      const cam = this.ctx.camera;
      const full = Math.max(0, this.near - 6);
      const air = FarDots.air(cam && cam.position ? cam.position.y : 0);
      this.uniforms.uFarFull.value = full;
      this.uniforms.uFarNear.value = full * (1 - (1 - AIR_NEAR) * air);
      this.uniforms.uFarAir.value = air;
      this.uniforms.uFarLight.value = FarDots.light(env);
    }
    this.ms = this.ms * 0.95 + (performance.now() - t0) * 0.05;
  }

  /** Which cells are wanted round (x, z): new ones and stale ones are queued, far ones forgotten. */
  _plan(x, z) {
    const R = this.distance;
    const order = this._order;
    order.length = 0;
    const i0 = Math.floor((x - R) / FAR_CELL);
    const i1 = Math.floor((x + R) / FAR_CELL);
    const j0 = Math.floor((z - R) / FAR_CELL);
    const j1 = Math.floor((z + R) / FAR_CELL);
    const queue = this._queue;
    queue.length = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) * FAR_CELL;
        const cz = (j + 0.5) * FAR_CELL;
        const d = Math.hypot(cx - x, cz - z);
        if (d > R) continue;
        const key = (i + 4096) * 8192 + (j + 4096);
        let c = this.cells.get(key);
        if (!c) {
          c = { key, cx, cz, n: 0, pos: null, col: null, pri: null, walk: null, epoch: -1, done: false, d: 0 };
          this.cells.set(key, c);
        }
        c.d = d;
        order.push(c);
        if (c.epoch !== this._epoch && !(this._job && this._job.cell === c)) queue.push(c);
      }
    }
    // nearest last: the queue is taken from its end
    queue.sort((a, b) => b.d - a.d);
    for (const [key, c] of this.cells) {
      if (Math.hypot(c.cx - x, c.cz - z) > R + 2 * FAR_CELL && !(this._job && this._job.cell === c)) this.cells.delete(key);
    }
    this._dirty = true;
  }

  _start(cell) {
    const C = this.crowd;
    const g = C.g;
    if (!this._zone || this._zone.length !== g.edgeCount) this._zone = new Uint8Array(g.edgeCount).fill(255);
    let n = g.edgesInRadius(cell.cx, cell.cz, FAR_CELL * 0.75, this._edges, 2);
    if (n > this._edges.length) n = this._edges.length;
    // one cell at a time: the scratch buffers are shared
    return { cell, edges: this._edges, count: n, i: 0, n: 0, pos: this._jPos, col: this._jCol, pri: this._jPri, walk: this._jWalk, epoch: this._epoch, squares: false };
  }

  /** Work on a cell until `until` (performance.now() time); true when it is finished. */
  _step(job, until) {
    const C = this.crowd;
    const g = C.g;
    const w = C.walk;
    const cell = job.cell;
    const x0 = cell.cx - FAR_CELL * 0.5;
    const z0 = cell.cz - FAR_CELL * 0.5;
    const dem = C.demand;
    const K = this.density * SHARE;
    const day = C.day || 172;
    if (!job.squares) {
      job.squares = true;
      this._squares(job, x0, z0, K, day);
    }
    const edges = job.edges;
    const count = job.count;
    const dUnknown = 0.5 * (dem.density(ZONE.GARDEN) + dem.density(ZONE.D));
    while (job.i < count) {
      const stop = Math.min(count, job.i + BATCH);
      for (; job.i < stop; job.i++) {
        const e = edges[job.i];
        const f = g.edgeFlags[e];
        if (f & (EDGE.TUNNEL | EDGE.CROSSING)) continue;
        const len = g.edgeLen[e];
        if (!(len > 1)) continue;
        // an edge belongs to the cell its middle lies in
        g.sample(e * 2, len * 0.5, 0, _s, 0);
        if (_s.x < x0 || _s.x >= x0 + FAR_CELL || _s.z < z0 || _s.z >= z0 + FAR_CELL) continue;
        let zone = C.edgeZone[e];
        let per;
        if (zone === 255) {
          zone = this._zone[e];
          if (zone === 255) {
            zone = C.zoneOf(e);
            // not kept by the crowd: its tile is not read, so a path may be a garden's or a yard's
            this._zone[e] = C.edgeZone[e] === 255 && zone === ZONE.GARDEN ? 254 : zone;
            if (this._zone[e] === 254) zone = 254;
          }
        }
        if (zone === ZONE.SQUARE) continue; // the squares have their own
        per = zone === 254 ? dUnknown : dem.density(zone);
        if (!(per > 0) || C.edgeIndoor[e]) continue;
        const lump = 0.5 + hashFloat('ped-lump', e);
        for (let side = 0; side < 3; side++) {
          if (!w.walkable(e, side)) continue;
          const id = e * 3 + side;
          if (side > 0 && C.median(id)) continue;
          const exp = farExpect(per, len, C.edgeSideK[id] * lump * K);
          if (exp <= 0) continue;
          // the lane's own stream of numbers: the same specks whenever it is worked out
          const rnd = mulberry32(seedFrom('far', id));
          const u = rnd();
          const hw = Math.min(3.5, Math.max(0.4, w.halfWidth(id << 1) * 0.8));
          for (let j = 0; j + u < exp && job.n < CELL_MAX; j++) {
            const s = rnd() * len;
            const lat = (rnd() - 0.5) * 2 * hw;
            w.sample(id << 1, s, lat, _s, 2);
            const o = job.n * 3;
            job.pos[o] = _s.x;
            job.pos[o + 1] = _s.y + 1.0;
            job.pos[o + 2] = _s.z;
            farColor(rnd(), day, job.col, o);
            job.pri[job.n] = (j + u) / exp;
            const ph = rnd();
            this._stroll(job.walk, job.n * 4, id << 1, s, rnd() < STAND_LANE ? 0 : Math.min(STROLL, s, len - s), lat, g.edgeBridge && g.edgeBridge[e] > 0 ? 2 : 0);
            job.walk[job.n * 4 + 3] = ph;
            job.n++;
          }
        }
      }
      if (performance.now() > until) return false;
    }
    // sorted by priority: thinning takes a prefix
    const n = job.n;
    const idx = this._jIdx.subarray(0, n);
    const jp = job.pri;
    for (let k = 0; k < n; k++) idx[k] = k;
    idx.sort((a, b) => jp[a] - jp[b]);
    const pos = new Float32Array(n * 3);
    const col = new Uint8Array(n * 3);
    const pri = new Float32Array(n);
    const walk = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      const q = idx[k];
      pos[k * 3] = job.pos[q * 3];
      pos[k * 3 + 1] = job.pos[q * 3 + 1];
      pos[k * 3 + 2] = job.pos[q * 3 + 2];
      col[k * 3] = job.col[q * 3];
      col[k * 3 + 1] = job.col[q * 3 + 1];
      col[k * 3 + 2] = job.col[q * 3 + 2];
      pri[k] = job.pri[q];
      for (let c = 0; c < 4; c++) walk[k * 4 + c] = job.walk[q * 4 + c];
    }
    cell.pos = pos;
    cell.col = col;
    cell.pri = pri;
    cell.walk = walk;
    cell.n = n;
    cell.epoch = job.epoch;
    cell.done = true;
    return true;
  }

  /**
   * The way a speck walks: the straight piece of the lane round its place, `half` metres at most each way (halved
   * while the lane bends away from it). Writes x, y, z of half the way at `out[o]`; zeros for one who stands.
   */
  _stroll(out, o, wd, s, half, lat, mode) {
    const w = this.crowd.walk;
    out[o] = out[o + 1] = out[o + 2] = 0;
    for (let h = half; h >= 2.5; h *= 0.5) {
      w.sample(wd, s - h, lat, _a, mode);
      w.sample(wd, s + h, lat, _b, mode);
      if (Math.abs((_a.x + _b.x) * 0.5 - _s.x) + Math.abs((_a.z + _b.z) * 0.5 - _s.z) > 0.7) continue;
      out[o] = (_b.x - _a.x) * 0.5;
      out[o + 1] = mode === 2 ? (_b.y - _a.y) * 0.5 : 0;
      out[o + 2] = (_b.z - _a.z) * 0.5;
      return;
    }
  }

  /** People standing and strolling on the pedestrian squares (the part of each that lies in the job's cell). */
  _squares(job, x0, z0, K, day) {
    const C = this.crowd;
    const w = C.walk;
    const sq = w.squares;
    if (!sq || sq.length === 0) return;
    const sqK = C.demand.density(ZONE.SQUARE) / 16;
    if (!(sqK > 0)) return;
    const x1 = x0 + FAR_CELL;
    const z1 = z0 + FAR_CELL;
    for (let i = 0; i < sq.length; i++) {
      const b = sq[i].bbox;
      if (b[2] < x0 || b[0] > x1 || b[3] < z0 || b[1] > z1) continue;
      const per = typeof C.squarePer === 'function' ? C.squarePer(i) : 3;
      const exp = ((sq[i].area * per) / 1000) * sqK * K * 1.2;
      if (exp <= 0) continue;
      const bw = b[2] - b[0];
      const bh = b[3] - b[1];
      // candidates over the whole outline, the same for every cell it touches; this cell keeps its own
      const tries = Math.min(6000, Math.ceil(exp * Math.max(1, (bw * bh) / Math.max(1, sq[i].area))) + 8);
      const rnd = mulberry32(seedFrom('far-sq', i));
      for (let k = 0; k < tries && job.n < CELL_MAX; k++) {
        const x = b[0] + rnd() * bw;
        const z = b[1] + rnd() * bh;
        const pr = rnd();
        const cu = rnd();
        const ph = rnd();
        const dir = rnd() * Math.PI * 2;
        let half = rnd() < STAND_SQUARE ? 0 : 8 + (STROLL - 8) * rnd();
        if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
        if (!w.inSquare(i, x, z)) continue;
        // a square is level: its height is asked once
        let y = this._sqY.get(i);
        if (y === undefined) {
          y = 0.15;
          try {
            const h = C.g.heights.walk(x, z, 0);
            if (Number.isFinite(h)) y = h;
          } catch (err) {
            /* no ground there */
          }
          this._sqY.set(i, y);
        }
        const o = job.n * 3;
        job.pos[o] = x;
        job.pos[o + 1] = y + 1.0;
        job.pos[o + 2] = z;
        farColor(cu, day, job.col, o);
        // about `exp` candidates fall inside the outline: each is one person, shown while its priority allows
        job.pri[job.n] = pr;
        // who strolls keeps inside the square
        const ux = Math.cos(dir);
        const uz = Math.sin(dir);
        while (half > 0 && !(w.inSquare(i, x + ux * half, z + uz * half) && w.inSquare(i, x - ux * half, z - uz * half))) half = half > 4 ? half * 0.5 : 0;
        const q = job.n * 4;
        job.walk[q] = ux * half;
        job.walk[q + 1] = 0;
        job.walk[q + 2] = uz * half;
        job.walk[q + 3] = ph;
        job.n++;
      }
    }
  }

  /** The specks of the wanted cells into the draw buffer, thinned to the cap. */
  _assemble() {
    const order = this._order;
    let total = 0;
    for (const c of order) total += c.n;
    this.total = total;
    const cap = Math.min(this.cap, Math.round(FAR_CAP * Math.min(2, Math.max(0.05, this.density))));
    // thinning: every speck with a priority under `scale`; two rounds settle the count under the cap
    let scale = total > cap ? cap / total : 1;
    let n = 0;
    for (let round = 0; round < 3; round++) {
      n = 0;
      for (const c of order) n += this._prefix(c, scale);
      if (n <= cap) break;
      scale *= (cap / n) * 0.98;
    }
    let o = 0;
    const pos = this.pos;
    const col = this.col;
    const walk = this.walk;
    for (const c of order) {
      const m = Math.min(this._prefix(c, scale), this.cap - o);
      if (m <= 0) continue;
      pos.set(c.pos.subarray(0, m * 3), o * 3);
      col.set(c.col.subarray(0, m * 3), o * 3);
      walk.set(c.walk.subarray(0, m * 4), o * 4);
      o += m;
    }
    this.scale = scale;
    this._show(o);
  }

  /** How many specks of a cell have a priority under `scale`. */
  _prefix(c, scale) {
    if (!c.pri || c.n === 0) return 0;
    if (scale >= 1) return c.n;
    let lo = 0;
    let hi = c.n;
    const pri = c.pri;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pri[mid] < scale) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  _show(n) {
    this.shown = n;
    if (!this.points) return;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    if (n > 0) {
      const pa = g.attributes.position;
      const ca = g.attributes.color;
      pa.clearUpdateRanges();
      ca.clearUpdateRanges();
      pa.addUpdateRange(0, n * 3);
      ca.addUpdateRange(0, n * 3);
      pa.needsUpdate = true;
      ca.needsUpdate = true;
      const wa = g.attributes.aWalk;
      wa.clearUpdateRanges();
      wa.addUpdateRange(0, n * 4);
      wa.needsUpdate = true;
    }
    this.points.visible = n > 0;
  }

  /**
   * Work out every wanted cell now, whatever it takes (tools and pictures; a session lets `update` spread it).
   * @returns {number} specks shown
   */
  flush() {
    const C = this.crowd;
    if (!C || !C.g || !(this.density > 0)) return 0;
    this._plan(C.px, C.pz);
    this._cx = C.px;
    this._cz = C.pz;
    while (this._job || this._queue.length > 0) {
      if (!this._job) this._job = this._start(this._queue.pop());
      if (this._step(this._job, Infinity)) this._job = null;
    }
    this._dirty = false;
    this._assemble();
    return this.shown;
  }

  /** Forget everything (a jump far away). */
  reset() {
    this.cells.clear();
    this._queue.length = 0;
    this._job = null;
    this._order.length = 0;
    this._cx = 1e9;
    this._show(0);
  }

  stats() {
    return { dots: this.total, shown: this.shown, cells: this._order.length, pending: this._queue.length + (this._job ? 1 : 0), scale: Math.round(this.scale * 1000) / 1000, ms: Math.round(this.ms * 1000) / 1000 };
  }

  dispose() {
    if (this.points) {
      if (this.points.parent) this.points.parent.remove(this.points);
      this.points.geometry.dispose();
      this.points.material.dispose();
      this.points = null;
    }
    this.cells.clear();
  }
}
