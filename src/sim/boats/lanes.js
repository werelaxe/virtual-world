/**
 * The lanes the boats follow at run time, and what the fairway survey (fairway.js, in a worker) needs to lay them.
 * DOM-free.
 *
 * ```js
 * const input = fairwayInput(net, places, toWorld);       // centre lines, landings, ships, tiles wanted
 * const plan = await ctx.workers.call('boats.fairway', ...);  // fairway.js Fairway.plan(input)
 * const lanes = makeLanes(plan, input);                       // Lane[] by id
 * lanes.classic.at(s, d, out);                                // point and heading, d metres right of the lane
 * ```
 */
import { laneFor } from './fairway.js';
import { TYPES } from './types.js';

/** Waterways of a city that boats use, beyond the ones on the routes themselves. */
const TILE_REACH = 75;

/**
 * Everything the survey needs, as plain arrays (it is sent to a worker).
 * @param {import('./network.js').WaterNet} net
 * @param {Object} places where boats go in this city (`boats` of the city module) @param {(lat: number, lon: number) => {x: number, z: number}} toWorld
 * @param {{tileSize?: number}} [o]
 * @returns {{routes: Object[], landings: Object[], moored: Object[], flotilla: Object|null, tiles: number[][],
 *   failed: string[]}}
 */
export function fairwayInput(net, places, toWorld, o = {}) {
  const T = o.tileSize || 250;
  const names = net.edges.map((e) => e.name);
  const routes = [];
  const failed = [];
  const add = (def, list) => {
    const pts = def.points.map(([lat, lon, name, flag]) => {
      const w = toWorld(lat, lon);
      const hit = net.nearest(w.x, w.z, 600, (e) => net.navigable(e) && (!name || net.edges[e].name === name));
      if (!hit) return null;
      const q = net.pointAt(hit.e, hit.s);
      return { x: q.x, z: q.z, turn: flag === 'turn' };
    });
    const r = pts.some((p) => !p)
      ? null
      : net.buildRoute(pts, { closed: def.closed !== false, ok: (e) => net.navigable(e), lane: (e, w) => (w >= 90 && !def.tall ? laneFor(w) : 0), id: def.id, step: 2 });
    if (!r) {
      failed.push(def.id);
      return;
    }
    list.push({
      id: def.id,
      closed: r.closed,
      step: r.step,
      x: r.x,
      z: r.z,
      half: r.half,
      edge: r.edge,
      names,
      types: def.types.map((t) => TYPES[t]).filter(Boolean),
      tall: !!def.tall,
      gated: def.gated !== false,
      calls: def.calls !== false,
    });
  };
  for (const def of places.routes) add(def, routes);
  for (const def of places.special || []) add(def, routes);
  const tiles = new Map();
  for (const r of routes) {
    for (let i = 0; i < r.x.length; i += 8) {
      for (const dx of [-TILE_REACH, 0, TILE_REACH]) {
        for (const dz of [-TILE_REACH, 0, TILE_REACH]) {
          const a = Math.floor((r.x[i] + dx) / T);
          const b = Math.floor(-(r.z[i] + dz) / T);
          tiles.set(a + '_' + b, [a, b]);
        }
      }
    }
  }
  const landings = (places.landings || []).map(([lat, lon, water, label, kind]) => ({ ...toWorld(lat, lon), water, label, kind, key: `L${lat.toFixed(4)},${lon.toFixed(4)}` }));
  const moored = [];
  if (places.meteor && TYPES.meteor) {
    const w = toWorld(places.meteor.pier[0], places.meteor.pier[1]);
    moored.push({ type: TYPES.meteor, x: w.x, z: w.z, label: 'Метеор', water: places.meteor.water, key: 'meteor-pier', gap: places.meteor.gap });
  }
  if (places.catamaran) {
    const w = toWorld(places.catamaran.pier[0], places.catamaran.pier[1]);
    moored.push({ type: TYPES.catamaran, x: w.x, z: w.z, label: 'Катамаран в Кронштадт', water: places.catamaran.water, key: 'catamaran-pier', gap: places.catamaran.gap });
  }
  for (const m of places.moored || []) {
    const t = TYPES[m.type];
    if (!t) continue;
    const w = toWorld(m.lat, m.lon);
    const e = { type: t, x: w.x, z: w.z, label: m.label, months: m.months, days: m.days, water: m.water, key: m.key || m.label, ghost: m.ghost };
    if (m.to) {
      const b = toWorld(m.to[0], m.to[1]);
      const l = Math.hypot(b.x - w.x, b.z - w.z) || 1;
      e.hx = (b.x - w.x) / l;
      e.hz = (b.z - w.z) / l;
    }
    moored.push(e);
  }
  return { routes, landings, moored, flotilla: places.flotilla || null, tiles: [...tiles.values()], failed };
}

const _w = { i: 0, j: 0, t: 0 };

/** One lane: the survey's points with everything a boat asks for on its way. */
export class Lane {
  /** @param {import('./fairway.js').RouteOut} r @param {string[]} names waterway name per graph edge */
  constructor(r, names) {
    this.id = r.id;
    this.closed = r.closed;
    this.n = r.n;
    this.step = r.step;
    this.length = r.length;
    this.x = r.x;
    this.z = r.z;
    this.half = r.half;
    this.edge = r.edge;
    this.spread = r.spread;
    this.types = r.types;
    this.crossings = r.crossings;
    this.gates = r.gates;
    /** stretches shared with the convoy (links.js zonesOf) */
    this.zones = [];
    const n = r.n;
    const names2 = (this.names = [...new Set(names)]);
    const idx = new Map(names2.map((s, i) => [s, i]));
    /** waterway per point, an index into `names` */
    this.name = new Uint8Array(n);
    /** unit heading per point */
    this.hx = new Float32Array(n);
    this.hz = new Float32Array(n);
    /** curvature per point, + turning right, evened out over a few metres */
    this.curv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.name[i] = idx.get(names[r.edge[i]]) || 0;
      const a = this._i(i - 1);
      const b = this._i(i + 1);
      const l = Math.hypot(r.x[b] - r.x[a], r.z[b] - r.z[a]) || 1;
      this.hx[i] = (r.x[b] - r.x[a]) / l;
      this.hz[i] = (r.z[b] - r.z[a]) / l;
    }
    for (let i = 0; i < n; i++) {
      const a = this._i(i - 3);
      const b = this._i(i + 3);
      const cross = this.hx[a] * this.hz[b] - this.hz[a] * this.hx[b];
      this.curv[i] = Math.asin(Math.max(-1, Math.min(1, cross))) / (6 * r.step);
    }
    /** speed the bends allow, m/s, with room to slow down for them */
    this.vmax = new Float32Array(n);
    // (the hydrofoil leans into its bends)
    const open = r.types.every((t) => t.foils) ? 1.1 : 0.5;
    for (let i = 0; i < n; i++) this.vmax[i] = Math.min(30, Math.sqrt((r.half[i] * 2 >= 90 ? open : 0.24) / Math.max(1e-4, Math.abs(this.curv[i]))));
    this._slowInTime();
    /** is the point under a deck? (the crossing index + 1) */
    this.under = new Uint8Array(n);
    this.crossings.forEach((c, k) => {
      const m = Math.ceil(this.ahead(c.s0, c.s1) / r.step);
      for (let q = 0; q <= m; q++) this.under[this._i(Math.floor(c.s0 / r.step) + q)] = k + 1;
    });
  }

  /** Room to slow down before every slow stretch. */
  _slowInTime() {
    const { n, vmax } = this;
    for (let i = n * 2 - 2; i >= 0; i--) {
      if (!this.closed && i >= n - 1) continue;
      const q = vmax[(i + 1) % n];
      vmax[i % n] = Math.min(vmax[i % n], Math.sqrt(q * q + 2 * 0.2 * this.step));
    }
  }

  /** A speed limit from `a` to `b` metres along the lane. */
  limit(a, b, v) {
    for (let i = Math.max(0, Math.floor(a / this.step)); i < this.n && i * this.step <= b; i++) this.vmax[i] = Math.min(this.vmax[i], v);
    this._slowInTime();
  }

  _i(i) {
    const n = this.n;
    if (this.closed) return ((i % n) + n) % n;
    return i < 0 ? 0 : i >= n ? n - 1 : i;
  }

  /** Bring a distance into the lane. */
  wrap(s) {
    const L = this.length;
    if (this.closed) return s >= 0 && s < L ? s : ((s % L) + L) % L;
    return s < 0 ? 0 : s > L ? L : s;
  }

  /** Metres along the lane from `a` forward to `b` (closed: always 0..length). */
  ahead(a, b) {
    const d = b - a;
    if (!this.closed) return d;
    return d >= 0 ? d % this.length : (d % this.length) + this.length;
  }

  /** Signed distance along the lane from `a` to `b`, the shorter way round. */
  delta(a, b) {
    const d = this.ahead(a, b);
    return this.closed && d > this.length / 2 ? d - this.length : d;
  }

  /** Index of the lane point nearest to `s`. */
  index(s) {
    return this._i(Math.round(this.wrap(s) / this.step));
  }

  _find(s) {
    const f = this.wrap(s) / this.step;
    let i = Math.floor(f);
    if (this.closed) {
      if (i >= this.n) i = 0;
      _w.i = i;
      _w.j = i + 1 === this.n ? 0 : i + 1;
      _w.t = f - Math.floor(f);
    } else {
      if (i > this.n - 2) i = this.n - 2;
      _w.i = i;
      _w.j = i + 1;
      _w.t = Math.min(1, f - i);
    }
    return _w;
  }

  /**
   * Point and heading at `s`, `d` metres right of the lane.
   * @param {number} s @param {number} d @param {{x: number, z: number, hx: number, hz: number}} out
   */
  at(s, d, out) {
    const w = this._find(s);
    const { i, j, t } = w;
    let hx = this.hx[i] + (this.hx[j] - this.hx[i]) * t;
    let hz = this.hz[i] + (this.hz[j] - this.hz[i]) * t;
    const l = Math.hypot(hx, hz) || 1;
    hx /= l;
    hz /= l;
    out.x = this.x[i] + (this.x[j] - this.x[i]) * t - hz * d;
    out.z = this.z[i] + (this.z[j] - this.z[i]) * t + hx * d;
    out.hx = hx;
    out.hz = hz;
    return out;
  }

  /** Interpolated value of one of the per-point arrays. */
  value(arr, s) {
    const w = this._find(s);
    return arr[w.i] + (arr[w.j] - arr[w.i]) * w.t;
  }

  /** Name of the waterway at `s`. */
  nameAt(s) {
    return this.names[this.name[this.index(s)]];
  }
}

/**
 * A lane of its own between two poses: how a ship leaves its lane for a place in the flotilla or for a pier.
 * @param {{x: number, z: number, hx: number, hz: number}} a @param {{x: number, z: number, hx: number, hz: number}} b
 * @param {number} [bend] how far the ends reach along their headings, of the distance between them
 */
export function linkLane(a, b, bend = 0.42) {
  const D = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const h = D * bend;
  const px = [a.x, a.x + a.hx * h, b.x - b.hx * h, b.x];
  const pz = [a.z, a.z + a.hz * h, b.z - b.hz * h, b.z];
  const M = Math.max(16, Math.ceil(D));
  const X = new Float64Array(M + 1);
  const Z = new Float64Array(M + 1);
  const cum = new Float64Array(M + 1);
  for (let k = 0; k <= M; k++) {
    const t = k / M;
    const u = 1 - t;
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    X[k] = w[0] * px[0] + w[1] * px[1] + w[2] * px[2] + w[3] * px[3];
    Z[k] = w[0] * pz[0] + w[1] * pz[1] + w[2] * pz[2] + w[3] * pz[3];
    if (k) cum[k] = cum[k - 1] + Math.hypot(X[k] - X[k - 1], Z[k] - Z[k - 1]);
  }
  const length = cum[M];
  const n = Math.max(8, Math.round(length / 2) + 1);
  const step = length / (n - 1);
  const x = new Float32Array(n);
  const z = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(length, i * step);
    while (k < M - 1 && cum[k + 1] < s) k++;
    const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    x[i] = X[k] + (X[k + 1] - X[k]) * t;
    z[i] = Z[k] + (Z[k + 1] - Z[k]) * t;
  }
  return new Lane({ id: 'link', closed: false, n, step, length, x, z, half: new Float32Array(n).fill(120), edge: new Int32Array(n), spread: new Float32Array(n), types: [], crossings: [], gates: [] }, ['']);
}

/**
 * The lanes of a plan with their definitions.
 * @param {Object} plan Fairway.plan result @param {Object} input what it was made from
 * @param {Object} places where boats go in this city (`boats` of the city module)
 * @returns {Object<string, {id: string, label: string, lane: Lane, types: string[], weights: number[], weight: number,
 *   night: boolean, def: Object}>}
 */
export function makeLanes(plan, input, places) {
  const defs = new Map([...(places.routes || []), ...(places.special || [])].map((d) => [d.id, d]));
  const names = input.routes.length ? input.routes[0].names : [];
  const out = {};
  for (const r of plan.routes) {
    const def = defs.get(r.id);
    if (!def) continue;
    const lane = new Lane(r, names);
    if (def.city) {
      const c = lane.crossings.find((q) => q.name === def.city.bridge);
      if (c && def.city.below) lane.limit(0, c.s1 + 40, def.city.v);
      else if (c) lane.limit(c.s0 - 40, lane.length, def.city.v);
    }
    const weights = r.types.map((t) => (def.typeWeights ? def.typeWeights[def.types.indexOf(t)] : 1));
    out[r.id] = { id: r.id, label: def.label || r.id, lane, types: r.types, weights, weight: def.weight || 0, night: !!def.night, def };
  }
  return out;
}
