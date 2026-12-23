/**
 * The fairway: where exactly a boat can go. The water graph (network.js) gives a route its order of waterways and
 * a rough centre line; this survey lays the real lane into the real water (life.md 8.4): inside the granite banks
 * of the tile data, through the spans of the bridges as they are drawn (between the piers, under the crown of the
 * vault), round the landings, the boats rafted at them and the moored ships. DOM-free, no three.js: it runs in a
 * worker (`ctx.workers.call('boats.fairway', ...)`) and in the unit tests.
 *
 * ```js
 * const survey = new Fairway({ tileSize: 250, curb: 0.15, waterLevel: -2.6, field });
 * survey.addTile(i, j, tile);             // decoded tiles around the routes
 * const plan = survey.plan({ routes, landings, moored, flotilla, types });
 * plan.routes[0].x, .z, .spread, .types, .crossings, .gates    // see Plan below
 * ```
 *
 * ## The lane
 *
 * Every route is an elastic band: a chain of points, each free to slide along the normal of the centre line inside
 * `[lo, hi]` (the banks, the piers, whatever lies at the wall), pulled towards its place right of the middle and
 * smoothed until it bends no more than the water makes it. Because the lane is where it has to be under every
 * bridge, a boat needs no steering of its own there: the traffic (sim.js) moves along the lane and never aside.
 *
 * ## Gates
 *
 * Where the lanes of two directions come closer than two boats can pass (nearly every arched bridge, the whole
 * Winter Canal, the narrow stretches of the Kryukov Canal) the stretch is a *gate*: one direction at a time.
 *
 * World frame: x east, z south; a heading `(hx, hz)` has `(-hz, hx)` on its right.
 */
import { buildBridges } from '../../world/bridges/build.js';
import { buildEmbankments } from '../../world/embankments/build.js';
import { drawSpan } from '../../world/bridges/schedule.js';

/** Free height a boat keeps under the drawn vault of a bridge, metres (real boats clear by a hand's breadth). */
export const VAULT_MARGIN = 0.07;
/** Water kept free between the side of a hull and a wall, a pier or a moored boat, metres. */
const SIDE = 0.8;
/** Metres between two boats passing each other. */
const PASS = 0.7;
/** Beam of the broadest of the canal boats, metres. */
const WIDEST = 5.2;
/** The bend a canal boat takes without its stern sweeping the wall, metres. */
const BEND = 18;
/** How far the banks are looked for on either side, metres. */
const REACH = 70;
/** Spacing of the elastic band, metres. */
const CTRL = 4;

/* ------------------------------------------------------------------------------------------- the water */

/** Exact water: the polygons of the tiles as bitmaps of 0.5 m cells, made on demand. */
export class WaterRaster {
  constructor(tileSize = 250, cell = 0.5) {
    this.T = tileSize;
    this.cell = cell;
    this.N = Math.round(tileSize / cell);
    /** @type {Map<number, {water: Object[], bits: Uint8Array|null}>} */
    this.tiles = new Map();
  }

  /** @param {number} i @param {number} j @param {{p: ArrayLike<number>[]}[]} water rings in tile centimetres */
  add(i, j, water) {
    this.tiles.set((i + 4096) * 8192 + j + 4096, { water: water || [], bits: null });
  }

  /** Take a rectangle off the water (the granite of a descent stands in it). */
  cut(x, z, hx, hz, length, beam) {
    for (let a = -length / 2; a <= length / 2; a += this.cell / 2) {
      for (let c = -beam / 2; c <= beam / 2; c += this.cell / 2) this._set(x + hx * a - hz * c, z + hz * a + hx * c, 0);
    }
  }

  _set(x, z, v) {
    const i = Math.floor(x / this.T);
    const j = Math.floor(-z / this.T);
    const t = this.tiles.get((i + 4096) * 8192 + j + 4096);
    if (!t || !t.water.length) return;
    if (!t.bits) t.bits = this._fill(t.water);
    t.bits[Math.floor((-z - j * this.T) / this.cell) * this.N + Math.floor((x - i * this.T) / this.cell)] = v;
  }

  /** Is the world point on water? */
  at(x, z) {
    const T = this.T;
    const i = Math.floor(x / T);
    const j = Math.floor(-z / T);
    const t = this.tiles.get((i + 4096) * 8192 + j + 4096);
    if (!t || !t.water.length) return false;
    if (!t.bits) t.bits = this._fill(t.water);
    const N = this.N;
    const cx = Math.min(N - 1, Math.floor((x - i * T) / this.cell));
    const cy = Math.min(N - 1, Math.floor((-z - j * T) / this.cell));
    return t.bits[cy * N + cx] === 1;
  }

  _fill(water) {
    const N = this.N;
    const c = this.cell * 100;
    const bits = new Uint8Array(N * N);
    const xs = [];
    for (const w of water) {
      for (let y = 0; y < N; y++) {
        const yc = (y + 0.5) * c;
        xs.length = 0;
        for (const r of w.p) {
          for (let a = 0, n = r.length; a < n; a += 2) {
            const b = (a + 2) % n;
            const y0 = r[a + 1];
            const y1 = r[b + 1];
            if (y0 <= yc !== y1 <= yc) xs.push(r[a] + ((yc - y0) / (y1 - y0)) * (r[b] - r[a]));
          }
        }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = Math.max(0, Math.ceil(xs[k] / c - 0.5));
          const b = Math.min(N - 1, Math.floor(xs[k + 1] / c - 0.5));
          for (let x = a; x <= b; x++) bits[y * N + x] = 1;
        }
      }
    }
    return bits;
  }

  /** Metres of water from a point in a direction, up to `max`. */
  ray(x, z, dx, dz, max) {
    let d = 0;
    while (d < max && this.at(x + dx * (d + 0.5), z + dz * (d + 0.5))) d += 0.5;
    return Math.min(d, max);
  }

  /** The stretch of water `[from, to]` on the line through a point that is nearest to it, or null. */
  band(x, z, nx, nz, max, out) {
    let o = 0;
    if (!this.at(x, z)) {
      o = NaN;
      for (let a = 0.5; a <= 18; a += 0.5) {
        if (this.at(x + nx * a, z + nz * a)) {
          o = a;
          break;
        }
        if (this.at(x - nx * a, z - nz * a)) {
          o = -a;
          break;
        }
      }
      if (Number.isNaN(o)) return null;
    }
    out[0] = o - this.ray(x + nx * o, z + nz * o, -nx, -nz, max);
    out[1] = o + this.ray(x + nx * o, z + nz * o, nx, nz, max);
    return out;
  }
}

/* ------------------------------------------------------------------------------------------ geometry */

/** Station and side of a world point on a bridge axis (planar `[e, n, ...]`): `{ s, d, ux, uz }`, d + to the left. */
function onAxis(ax, x, z, out) {
  const e = x;
  const n = -z;
  let best = Infinity;
  let acc = 0;
  for (let i = 2; i < ax.length; i += 2) {
    const dx = ax[i] - ax[i - 2];
    const dy = ax[i + 1] - ax[i - 1];
    const l2 = dx * dx + dy * dy;
    const l = Math.sqrt(l2) || 1;
    let t = l2 > 0 ? ((e - ax[i - 2]) * dx + (n - ax[i - 1]) * dy) / l2 : 0;
    // the first and last pieces reach on past their ends
    if (t < 0 && i > 2) t = 0;
    if (t > 1 && i < ax.length - 2) t = 1;
    const qx = e - (ax[i - 2] + dx * t);
    const qy = n - (ax[i - 1] + dy * t);
    const d2 = qx * qx + qy * qy;
    if (d2 < best) {
      best = d2;
      out.s = acc + l * t;
      out.d = (-dy * (e - ax[i - 2]) + dx * (n - ax[i - 1])) / l;
      out.ux = dx / l;
      out.uz = -dy / l;
    }
    acc += l;
  }
  return out;
}

/** Station of the underside of a deck at a point `onAxis` has placed: the piers of a skewed bridge slant across it. */
const stationOf = (b, q) => q.s - (b.skew || 0) * q.d;

/** How fast that station changes along a direction. */
const stationRate = (b, q, nx, nz) => nx * q.ux + nz * q.uz - (b.skew || 0) * (nx * q.uz - nz * q.ux);

/** Height of the roof of a vessel type at a distance from its middle line (`roof`: `[half width, height]` rows). */
export function roofAt(roof, d) {
  for (const r of roof) if (d <= r[0]) return r[1];
  return 0;
}

/** Does an outline pass under a vault at a station? A vault falls to both sides: the corners of the outline decide. */
export function clears(under, q, roof, level, spare = 0) {
  for (const r of roof) if (under(q + r[0] + spare) < level + r[1] || under(q - r[0] - spare) < level + r[1]) return false;
  return true;
}

/**
 * Stations of a span where a vessel fits under the vault: the widest unbroken range of its middle line.
 * @param {(s: number) => number} under height of the underside at a station, world y
 * @param {{a: number, b: number}} span @param {{beam: number, roof: number[][]}} t @param {number} waterLevel
 * @param {number} [margin] free height to keep @param {number} [spare] free width to keep on either side
 * @returns {number[]|null} `[from, to]`
 */
export function spanBand(under, span, t, waterLevel, margin = VAULT_MARGIN, spare = 0) {
  const STEP = 0.25;
  const side = t.beam / 2 + 0.45;
  let best = null;
  let start = NaN;
  for (let q = span.a + side; ; q += STEP) {
    let ok = q <= span.b - side + 1e-6;
    if (ok) {
      ok = clears(under, q, t.roof, waterLevel + margin, spare);
    }
    if (ok && Number.isNaN(start)) start = q;
    if (!ok && !Number.isNaN(start)) {
      const r = [start, q - STEP];
      if (!best || r[1] - r[0] > best[1] - best[0]) best = r;
      start = NaN;
    }
    if (q > span.b - side) break;
  }
  return best;
}

/**
 * Lane offset right of the middle of the water, metres, for water of a (true) width: boats pass each other with
 * about a metre between them on the canals and keep well to their side of a river.
 * @param {number} w
 */
export function laneFor(w) {
  if (w >= 90) return Math.min(70, w * 0.18);
  const room = Math.max(0, w / 2 - 2.6 - SIDE);
  return Math.min(room, Math.max(3.1, w * 0.21));
}

/* -------------------------------------------------------------------------------------------- survey */

/**
 * @typedef {Object} RouteIn a route as network.js laid it
 * @property {string} id @property {boolean} closed @property {number} step
 * @property {ArrayLike<number>} x @property {ArrayLike<number>} z centre line (rivers of 90 m and more: the lane)
 * @property {ArrayLike<number>} half half the mapped width of the water
 * @property {ArrayLike<number>} edge graph edge per point @property {string[]} names waterway of every edge
 * @property {Object[]} types vessel types that want to use it (types.js) @property {boolean} [tall] for the ships
 *   that need the lifting span
 */

/**
 * @typedef {Object} RouteOut
 * @property {string} id @property {number} step @property {number} n
 * @property {Float32Array} x @property {Float32Array} z the lane, a point every `step` metres
 * @property {Float32Array} half half the mapped width @property {Int32Array} edge
 * @property {Float32Array} spread how far to either side of the lane a boat may keep its own line (rivers)
 * @property {string[]} types the ids of the types that fit everywhere on it
 * @property {{s0: number, s1: number, bridge: number, name: string, crown: number, draw: boolean}[]} crossings
 *   stretches under a deck, `crown` the free height over the lane above still water
 * @property {{gate: number, s0: number, s1: number, dir: number}[]} gates
 */

export class Fairway {
  /**
   * @param {Object} o
   * @param {number} [o.tileSize] @param {number} [o.curb] @param {number} [o.waterLevel]
   * @param {Object|null} [o.field] crop of channel 0 of the shore field (bridges/build.js), as the bridges are drawn
   */
  constructor(o = {}) {
    this.T = o.tileSize || 250;
    this.curb = o.curb ?? 0.15;
    this.level = o.waterLevel ?? -2.6;
    this.field = o.field || null;
    this.water = new WaterRaster(this.T);
    /** @type {Map<number, Object>} bridge id -> `{ id, n, ax, hw, spans, under, draw }` */
    this.bridges = new Map();
    /** descents to the water: `{ x, z, hx, hz, nx, nz, neva, ... }`, the landing step at the water */
    this.descents = [];
  }

  /** @param {number} i @param {number} j @param {Object} tile decoded tile (docs/data-format.md) */
  addTile(i, j, tile) {
    if (!tile) return;
    this.water.add(i, j, tile.water);
    const opts = { i, j, tileSize: this.T, curbHeight: this.curb, waterLevel: this.level, lod: 'near' };
    if (tile.bridges && tile.bridges.length) {
      const r = buildBridges(tile, { ...opts, field: this.field, infoOnly: true });
      for (const b of r.bridges) if (!this.bridges.has(b.id) && b.spans.length) this.bridges.set(b.id, b);
    }
    if (tile.water && tile.water.length && (tile.land || tile.roads)) {
      const list = buildEmbankments(tile, { ...opts, descentsOnly: true }).stats.list || [];
      for (const d of list) this._descent(d, i * this.T, j * this.T);
    }
  }

  _descent(d, e0, n0) {
    const L = Math.hypot(d.bx - d.ax, d.by - d.ay) || 1;
    const hx = (d.bx - d.ax) / L;
    const hz = -(d.by - d.ay) / L;
    // the water is right of the direction of the bank
    const nx = -hz;
    const nz = hx;
    const sp = d.spec;
    // the landing step: at the far end of a single flight, between the two flights of the Neva kind
    const mid = sp.double ? L / 2 : sp.entry + d.flight + sp.landing / 2;
    const x0 = e0 + d.ax;
    const z0 = -(n0 + d.ay);
    this.water.cut(x0 + hx * (L / 2) + nx * (sp.width / 2 - 0.1), z0 + hz * (L / 2) + nz * (sp.width / 2 - 0.1), hx, hz, L, sp.width + 0.2);
    this.descents.push({
      x: x0 + hx * mid,
      z: z0 + hz * mid,
      hx,
      hz,
      nx,
      nz,
      neva: !!d.neva,
      width: sp.width,
      landing: sp.landing,
      total: L,
      mid,
      y: this.level + sp.above,
    });
  }

  /**
   * @param {Object} o
   * @param {RouteIn[]} o.routes
   * @param {{x: number, z: number, water: string, label: string, kind: string, key: string}[]} [o.landings]
   * @param {{type: Object, x: number, z: number, water?: string, label: string}[]} [o.moored]
   * @param {{bridge: string, count: number}|null} [o.flotilla]
   * @returns {{routes: RouteOut[], gates: number, landings: Object[], calls: Object<string, Object[]>, moored: Object[],
   *   stations: Object[]}}
   */
  plan(o) {
    this.obstacles = [];
    const routes = o.routes.map((r) => this._centre(r));
    const moored = this._moored(o.moored || [], routes);
    const landings = this._landings(o.landings || [], routes);
    const out = routes.map((r) => this._lane(r));
    const gates = this._gates(out);
    this._trim(out, landings);
    const calls = this._calls(out, landings);
    const stations = o.flotilla ? this._stations(o.flotilla, out) : [];
    return { routes: out.map((r) => r.out), gates, landings, calls, moored, stations };
  }

  /** Places of the rafts that a passing boat would brush are given up. */
  _trim(list, landings) {
    for (const l of landings) {
      const keep = [];
      let inner = false; // (the one between it and the wall stays)
      for (const s of l.raft) {
        let ok = s.row === 0 || inner;
        for (const e of list) {
          if (!ok || e.C.r.tall) continue;
          const o = e.out;
          for (let i = 0; i < o.n; i++) {
            const dx = o.x[i] - s.x;
            const dz = o.z[i] - s.z;
            if (Math.abs(dx) + Math.abs(dz) > 60 || Math.abs(dx * s.hx + dz * s.hz) > 22) continue;
            if (Math.abs(dz * s.hx - dx * s.hz) < 2.6 + e.hb + 0.7 + Math.min(1.5, o.spread[i])) {
              ok = false;
              break;
            }
          }
        }
        inner = ok;
        if (ok) keep.push(s);
      }
      l.raft = keep;
    }
  }

  /* ---------------------------------------------------------------------------------- the centre line */

  /** The control points of a route with their normals and the band of water across them. */
  _centre(r) {
    const every = Math.max(1, Math.round((r.tall ? 2 * CTRL : CTRL) / r.step));
    const n = Math.floor(r.x.length / every);
    const C = {
      r,
      n,
      closed: r.closed,
      x: new Float64Array(n),
      z: new Float64Array(n),
      nx: new Float64Array(n),
      nz: new Float64Array(n),
      half: new Float64Array(n),
      edge: new Int32Array(n),
      wlo: new Float64Array(n),
      whi: new Float64Array(n),
      beam: 0,
    };
    for (const t of r.types) if (t.beam > C.beam) C.beam = t.beam;
    for (let i = 0; i < n; i++) {
      const k = i * every;
      C.x[i] = r.x[k];
      C.z[i] = r.z[k];
      C.half[i] = r.half[k];
      C.edge[i] = r.edge[k];
    }
    this._round(C);
    this._normals(C);
    const b = [0, 0];
    for (let i = 0; i < n; i++) {
      const got = this.water.band(C.x[i], C.z[i], C.nx[i], C.nz[i], REACH, b);
      if (!got) {
        C.wlo[i] = -C.half[i];
        C.whi[i] = C.half[i];
        continue;
      }
      // a side canal opening beside the lane is not part of this water
      const cap = C.half[i] * 2 >= 90 ? REACH : Math.max(9, C.half[i] * 1.5);
      C.wlo[i] = Math.max(b[0], -cap);
      C.whi[i] = Math.min(b[1], cap);
    }
    return C;
  }

  /** Round the corners the mapped centre lines make where one water turns into another, as far as the water goes. */
  _round(C) {
    const n = C.n;
    const X = C.x.slice();
    const Z = C.z.slice();
    const rounds = C.r.tall ? 900 : 46;
    const water = this.water;
    for (let it = 0; it < rounds; it++) {
      for (let i = 0; i < n; i++) {
        if (!C.closed && (i === 0 || i === n - 1)) continue;
        const a = (i - 1 + n) % n;
        const b = (i + 1) % n;
        const x = C.x[i] + ((C.x[a] + C.x[b]) / 2 - C.x[i]) * 0.5;
        const z = C.z[i] + ((C.z[a] + C.z[b]) / 2 - C.z[i]) * 0.5;
        // keep a little water around the point (under a deck the bank may be mapped anywhere)
        if (it % 6 === 5 && !clearAround(water, x, z, 3.4) && clearAround(water, C.x[i], C.z[i], 3.4)) continue;
        X[i] = x;
        Z[i] = z;
      }
      C.x.set(X);
      C.z.set(Z);
    }
  }

  _normals(C) {
    const n = C.n;
    for (let i = 0; i < n; i++) {
      const a = C.closed ? (i - 2 + n) % n : Math.max(0, i - 2);
      const b = C.closed ? (i + 2) % n : Math.min(n - 1, i + 2);
      const tx = C.x[b] - C.x[a];
      const tz = C.z[b] - C.z[a];
      const l = Math.hypot(tx, tz) || 1;
      C.nx[i] = -tz / l;
      C.nz[i] = tx / l;
    }
  }

  /* ------------------------------------------------------------------------- what lies along the banks */

  /** Is a rectangle on the water (with a margin), and clear of the decks and of what already lies there? */
  _free(x, z, hx, hz, L, B, margin = 0.2, clearBridge = 6) {
    const rx = -hz;
    const rz = hx;
    for (let a = -1; a <= 1.001; a += 2 / Math.max(4, Math.ceil(L / 3))) {
      for (const c of [-1, -0.33, 0.33, 1]) {
        const px = x + hx * a * (L / 2 + margin) + rx * c * (B / 2 + margin);
        const pz = z + hz * a * (L / 2 + margin) + rz * c * (B / 2 + margin);
        if (!this.water.at(px, pz)) return false;
      }
    }
    const q = { s: 0, d: 0, ux: 0, uz: 0 };
    const r = L / 2 + clearBridge;
    for (const b of this.bridges.values()) {
      if (Math.abs(b.ax[0] - x) + Math.abs(-b.ax[1] - z) > 900) continue;
      onAxis(b.ax, x, z, q);
      if (q.s < -r || q.s > b.L + r) continue;
      if (q.d < b.hw[0] + r && q.d > -b.hw[1] - r) {
        const along = Math.abs(hx * q.ux + hz * q.uz);
        // lying along the deck only the beam counts
        const need = (L / 2) * Math.sqrt(Math.max(0, 1 - along * along)) + (B / 2) * along + clearBridge;
        if (q.d < b.hw[0] + need && q.d > -b.hw[1] - need) return false;
      }
    }
    for (const w of this.obstacles) if (boxesTouch(x, z, hx, hz, L / 2 + 0.6, B / 2 + 0.3, w.x, w.z, w.hx, w.hz, w.length / 2, w.beam / 2)) return false;
    return true;
  }

  /** The control point of any route nearest to a place on a named water. */
  _nearest(routes, x, z, name, max) {
    let best = null;
    let bd = max;
    for (const C of routes) {
      for (let i = 0; i < C.n; i++) {
        const d = Math.hypot(C.x[i] - x, C.z[i] - z);
        if (d < bd && (!name || C.r.names[C.edge[i]] === name)) {
          bd = d;
          best = { C, i, d };
        }
      }
    }
    return best;
  }

  /** The ships that do not move (life.md 8.5): at the wall, their side a metre off it. */
  _moored(list, routes) {
    const out = [];
    for (const m of list) {
      const t = m.type;
      let done = null;
      if (m.hx !== undefined) {
        // anchored in the stream
        if (this._free(m.x, m.z, m.hx, m.hz, t.length, t.beam, 1, 4)) done = { x: m.x, z: m.z, hx: m.hx, hz: m.hz };
      } else {
        const hit = this._nearest(routes, m.x, m.z, m.water || '', 420);
        if (!hit) continue;
        const { C, i } = hit;
        const side = (m.x - C.x[i]) * C.nx[i] + (m.z - C.z[i]) * C.nz[i] >= 0 ? 1 : -1;
        // slide along the bank until there is room for the whole ship
        const hx0 = C.nz[i];
        const hz0 = -C.nx[i];
        for (let k = 0; k < 40 && !done; k++) {
          const a = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 6;
          const px = C.x[i] + hx0 * a;
          const pz = C.z[i] + hz0 * a;
          const w = this._wall(px, pz, C.nx[i] * side, C.nz[i] * side, t.length);
          if (!w) continue;
          const off = t.beam / 2 + (m.gap ?? 1.2);
          const x = w.x - w.nx * off;
          const z = w.z - w.nz * off;
          if (this._free(x, z, w.hx, w.hz, t.length, t.beam, 0.2, 10)) done = { x, z, hx: w.hx, hz: w.hz, quay: { x: w.x, z: w.z, nx: -w.nx, nz: -w.nz, gap: m.gap ?? 1.2 } };
        }
      }
      if (!done) continue;
      const M = { ...done, type: t.id, length: t.length, beam: t.beam, label: m.label, months: m.months || null, days: m.days || null, key: m.key || m.label, extra: m.extra || null };
      out.push(M);
      if (!m.ghost) this.obstacles.push({ x: M.x, z: M.z, hx: M.hx, hz: M.hz, length: M.length, beam: M.beam });
    }
    return out;
  }

  /**
   * The wall across the water from a point: where a straight quay of a length touches it.
   * @returns {{x: number, z: number, hx: number, hz: number, nx: number, nz: number}|null} `n` points into the wall
   */
  _wall(x, z, nx, nz, length) {
    const hit = (px, pz) => {
      if (!this.water.at(px, pz)) return NaN;
      const d = this.water.ray(px, pz, nx, nz, 400);
      return d < 400 ? d : NaN;
    };
    const tx = nz;
    const tz = -nx;
    const h = length / 2;
    const a = hit(x + tx * h, z + tz * h);
    const b = hit(x - tx * h, z - tz * h);
    if (Number.isNaN(a) || Number.isNaN(b)) return null;
    const ax = x + tx * h + nx * a;
    const az = z + tz * h + nz * a;
    const bx = x - tx * h + nx * b;
    const bz = z - tz * h + nz * b;
    const l = Math.hypot(ax - bx, az - bz) || 1;
    const hx = (ax - bx) / l;
    const hz = (az - bz) / l;
    let ox = -hz;
    let oz = hx;
    if (ox * nx + oz * nz < 0) {
      ox = -ox;
      oz = -oz;
    }
    // the bank may bulge between the ends
    let back = 0;
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const px = bx + (ax - bx) * t;
      const pz = bz + (az - bz) * t;
      let q = 0;
      while (q < 14 && !this.water.at(px - ox * (q + 0.5), pz - oz * (q + 0.5))) q += 0.5;
      back = Math.max(back, q);
    }
    if (back > 10) return null;
    return { x: (ax + bx) / 2 - ox * back, z: (az + bz) / 2 - oz * back, hx, hz, nx: ox, nz: oz };
  }

  /**
   * The landings: a pontoon moored to the granite landing of a descent (street.md 7.4), so that the player walks
   * down the steps onto it. The named places take the descent nearest to them, more are added along the canals.
   */
  _landings(list, routes) {
    const out = [];
    const used = new Set();
    const q = { s: 0, d: 0, ux: 0, uz: 0 };
    const place = (d, water, label, kind, key) => {
      if (used.has(d)) return null;
      // the water across the landing
      const w = this.water.ray(d.x + d.nx * (d.width + 0.5), d.z + d.nz * (d.width + 0.5), d.nx, d.nz, 120) + d.width;
      const neva = kind === 'neva';
      if (!neva && w < 21) return null;
      const small = !neva && w < 36;
      const type = neva ? 'stage' : small ? 'pontoonS' : 'pontoon';
      const L = neva ? 24 : small ? 10 : 16;
      const B = neva ? 6 : small ? 3 : 4.4;
      // beside the landing step, reaching past its end rather than along the flight
      const shifts = d.neva ? [0] : [(L - d.landing) / 2, (L - d.landing) / 4, 0];
      for (const sh of shifts) {
        const off = d.width + 0.12 + B / 2;
        const x = d.x + d.hx * sh + d.nx * off;
        const z = d.z + d.hz * sh + d.nz * off;
        if (!this._free(x, z, d.hx, d.hz, L, B, -0.6, 8)) continue;
        const land = { key, label, kind, type, x, z, hx: d.hx, hz: d.hz, nx: d.nx, nz: d.nz, length: L, beam: B, water, step: { x: d.x, z: d.z, y: d.y, w: d.width, sh }, width: w, berth: neva ? 6.4 : 5.7, raft: [] };
        used.add(d);
        out.push(land);
        this.obstacles.push({ x, z, hx: d.hx, hz: d.hz, length: L, beam: B, wx: d.nx, wz: d.nz, landing: land });
        return land;
      }
      return null;
    };
    for (const p of list) {
      const cands = [];
      for (const d of this.descents) {
        const dist = Math.hypot(d.x - p.x, d.z - p.z);
        if (dist > 260 || d.neva !== (p.kind === 'neva')) continue;
        const hit = this._nearest(routes, d.x + d.nx * 6, d.z + d.nz * 6, p.water, p.kind === 'neva' ? 260 : 60);
        if (hit) cands.push([dist, d]);
      }
      cands.sort((a, b) => a[0] - b[0]);
      for (const [, d] of cands) if (place(d, p.water, p.label, p.kind, p.key)) break;
    }
    // more of them along the canals and the small rivers, a few hundred metres apart
    for (const d of this.descents) {
      if (d.neva || used.has(d)) continue;
      if (out.some((l) => Math.hypot(l.x - d.x, l.z - d.z) < 330)) continue;
      const hit = this._nearest(routes, d.x + d.nx * 6, d.z + d.nz * 6, '', 45);
      if (!hit || hit.C.half[hit.i] * 2 >= 90) continue;
      const water = hit.C.r.names[hit.C.edge[hit.i]];
      place(d, water, `Причал: ${water}`, 'canal', `S${Math.round(d.x)},${Math.round(d.z)}`);
    }
    // the boats that wait their turn at the piers of the Fontanka, rafted side by side at the wall (life.md 8.3)
    for (const l of out) {
      if (l.water !== 'Фонтанка' || l.width < 34) continue;
      const slots = [];
      for (const dir of [1, -1]) {
        for (let k = 0; k < 2 && slots.length < 5; k++) {
          const a = dir * (l.length / 2 + 24 + 11 + k * 24);
          const px = l.x + l.hx * a;
          const pz = l.z + l.hz * a;
          const w = this._wall(px + l.nx * 6, pz + l.nz * 6, -l.nx, -l.nz, 20);
          if (!w) break;
          const mk = (row) => ({ x: w.x - w.nx * (0.45 + 2.6 + row * 5.5), z: w.z - w.nz * (0.45 + 2.6 + row * 5.5), hx: w.hx, hz: w.hz, row });
          const inner = mk(0);
          if (!this._free(inner.x, inner.z, w.hx, w.hz, 21.5, 5.2, 0, 14)) break;
          if (this.descents.some((d) => Math.hypot(d.x - inner.x, d.z - inner.z) < 22 && Math.abs((d.x - inner.x) * w.hx + (d.z - inner.z) * w.hz) < 10.5 + d.total)) break;
          slots.push(inner);
          // others outside it, up to three abreast where the river leaves room for both ways
          for (let row = 1; row < 3 && slots.length < 5 && l.width > 32 + row * 8; row++) {
            const outer = mk(row);
            if (!this._free(outer.x, outer.z, w.hx, w.hz, 21.5, 5.2, 0, 14)) break;
            slots.push(outer);
          }
        }
        if (slots.length) break;
      }
      l.raft = slots;
      for (const s of slots) this.obstacles.push({ x: s.x, z: s.z, hx: s.hx, hz: s.hz, length: 21.5, beam: 5.3, wx: l.nx, wz: l.nz, landing: l });
    }
    // the berth beside each pontoon stays free of through traffic
    for (const l of out) {
      const off = l.beam / 2 + l.berth / 2 + 0.3;
      this.obstacles.push({ x: l.x + l.nx * off, z: l.z + l.nz * off, hx: l.hx, hz: l.hz, length: Math.max(l.length, 20), beam: l.berth, wx: l.nx, wz: l.nz, soft: true, landing: l });
    }
    void q;
    return out;
  }

  /* --------------------------------------------------------------------------------------- the lane */

  /**
   * Lay the lane of one route: an elastic band pulled to its place right of the middle, kept off the banks, off what
   * lies at them, and inside the stations of every span where the boats fit.
   */
  _lane(C) {
    const { r, n } = C;
    const hb = Math.min(C.beam, r.tall ? 14 : 6) / 2;
    // the middle of the water, smoothed over a couple of boat lengths
    const want = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let m = 0;
      let w = 0;
      for (let q = -4; q <= 4; q++) {
        const k = C.closed ? (i + q + n) % n : Math.max(0, Math.min(n - 1, i + q));
        m += (C.wlo[k] + C.whi[k]) / 2;
        w += C.whi[k] - C.wlo[k];
      }
      const river = C.half[i] * 2 >= 90;
      want[i] = river ? 0 : m / 9 + (r.tall ? 0 : laneFor(Math.min(w / 9, C.half[i] * 2.6)));
    }
    // (where the walls step back at the end of a bridge the lane does not leap aside: a hull would swing its ends into
    // the other lane)
    if (!r.tall) {
      const raw = want.slice();
      for (let i = 0; i < n; i++) {
        let a = 0;
        let w = 0;
        for (let q = -7; q <= 7; q++) {
          const k = C.closed ? (i + q + n) % n : Math.max(0, Math.min(n - 1, i + q));
          a += raw[k] * (8 - Math.abs(q));
          w += 8 - Math.abs(q);
        }
        want[i] = a / w;
      }
    }
    const cross = this._crossings(C, want);
    this._lead(C, cross, want);
    const B = {
      C,
      hb,
      cross,
      wx: new Float64Array(n),
      wz: new Float64Array(n),
      x: new Float64Array(n),
      z: new Float64Array(n),
      // free water wanted round the middle of the boat
      // (a ship of 100 m and more swings its ends out on a bend)
      keep: new Float64Array(n).fill(hb + (r.tall ? 5 : SIDE)),
      // where the banks were last looked at
      sx: new Float64Array(n).fill(1e9),
      sz: new Float64Array(n),
      deck: new Uint8Array(n),
      near: null,
    };
    for (let i = 0; i < n; i++) {
      B.x[i] = B.wx[i] = C.x[i] + C.nx[i] * want[i];
      B.z[i] = B.wz[i] = C.z[i] + C.nz[i] * want[i];
    }
    // the obstacles each point can meet
    B.near = Array.from({ length: n }, () => null);
    this.obstacles.forEach((w) => {
      const reach = Math.hypot(w.length, w.beam) / 2 + 26;
      for (let i = 0; i < n; i++) {
        const dx = w.x - C.x[i];
        const dz = w.z - C.z[i];
        if (dx * dx + dz * dz < reach * reach) (B.near[i] || (B.near[i] = [])).push(w);
      }
    });
    for (const [span, rounds] of r.tall ? [[16, 60], [8, 60], [4, 60], [2, 60], [1, 60]] : [[8, 30], [4, 50], [2, 70], [1, 90]]) this._relax(B, span, rounds);
    // the ends of a long hull swing out in a bend: give them the room, and lay the lane again
    const L = r.types.reduce((m, t) => Math.max(m, Math.min(24, t.length)), 0);
    for (let i = 0; i < n; i++) {
      const a = C.closed ? (i - 2 + n) % n : Math.max(0, i - 2);
      const b = C.closed ? (i + 2) % n : Math.min(n - 1, i + 2);
      const k = Math.abs(turn(B.x[a], B.z[a], B.x[i], B.z[i], B.x[b], B.z[b]));
      const more = Math.min(1.6, ((L * L) / 8) * k * 0.8);
      if (more < 0.15) continue;
      for (let q = -2; q <= 2; q++) {
        const c = C.closed ? (i + q + n) % n : Math.max(0, Math.min(n - 1, i + q));
        B.keep[c] = Math.max(B.keep[c], hb + SIDE + more);
        B.sx[c] = 1e9;
      }
    }
    this._relax(B, 3, 60);
    this._relax(B, 1, 120);
    if (!r.tall && r.gated) this._ease(B);
    return this._finish(B);
  }

  /**
   * Open the sharp bends: a hull of twenty metres and more cannot follow a turn of five metres. Where the lane bends
   * tighter than `BEND` it lets go of its place right of the middle and swings as wide as the banks leave it room.
   */
  _ease(B) {
    const { C, x, z } = B;
    const n = C.n;
    const free = (B.free = new Float64Array(n));
    const at = (i) => (C.closed ? (i + 2 * n) % n : Math.max(0, Math.min(n - 1, i)));
    for (let round = 0; round < 20; round++) {
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = at(i - 2);
        const b = at(i + 2);
        if (Math.abs(turn(x[a], z[a], x[i], z[i], x[b], z[b])) * BEND < 1) continue;
        any = true;
        for (let q = -11; q <= 11; q++) {
          const k = at(i + q);
          free[k] = Math.max(free[k], Math.min(1, (12 - Math.abs(q)) / 5));
        }
      }
      if (!any) break;
      this._relax(B, 4, 24);
      this._relax(B, 2, 30);
      this._relax(B, 1, 30);
    }
  }

  /** Bend the wanted line towards the spans it has to take, from as far off as a boat would begin to steer for them. */
  _lead(C, cross, want) {
    const n = C.n;
    const step = C.r.tall ? 2 * CTRL : CTRL;
    for (let pass = 0; pass < 3; pass++) {
      for (const c of cross) {
        const im = (((c.i0 + c.i1) >> 1) + n) % n;
        onAxis(c.b.ax, C.x[im], C.z[im], _q);
        const rate = stationRate(c.b, _q, C.nx[im], C.nz[im]);
        if (Math.abs(rate) < 0.2) continue;
        const su = stationOf(c.b, _q) + want[im] * rate;
        const room = (c.band[1] - c.band[0]) / 2;
        const big = C.r.tall || C.half[im] * 2 >= 90;
        // (wide enough for two: right of the middle of the arch by half of what they need to pass each other)
        // (the one it meets may be the broadest of the canal boats, whatever this route is for)
        const least = (C.beam + 0.8) / 2;
        // (only under a deck so long that one at a time would hold up the canal: the Pevchesky Bridge, 72 m)
        const two = big || !C.r.gated || c.b.hw[0] + c.b.hw[1] < 40 ? 0 : Math.max(least, Math.min(room - 0.02, (WIDEST + 0.8) / 2));
        const m = Math.min(room, big ? 3 : two && room >= two && room < two + 0.4 ? 0.02 : 0.2);
        let to = Math.max(c.band[0] + m, Math.min(c.band[1] - m, su));
        if (two && room >= two) {
          const mid = (c.band[0] + c.band[1]) / 2;
          const edge = mid + Math.sign(rate) * Math.min(two, room - m);
          if ((to - edge) * rate < 0) to = edge;
          // and it stays on its side the whole length of the deck
          if (pass === 2 && room < two + 0.4) {
            c.tight = true;
            c.band = rate > 0 ? [edge - 0.05, Math.max(edge, c.band[1])] : [Math.min(edge, c.band[0]), edge + 0.05];
          }
        }
        const go = to - su;
        const by = go / rate;
        if (Math.abs(by) < 0.05) continue;
        const flat = (c.i1 - c.i0) / 2 + 9 / step;
        const D = Math.max(C.r.tall ? 260 : 26, Math.abs(by) * (C.r.tall ? 9 : 6)) / step;
        const reach = Math.min(Math.floor(n / 2) - 1, Math.ceil(flat + D));
        for (let q = -reach; q <= reach; q++) {
          const i = im + q;
          if (!C.closed && (i < 0 || i >= n)) continue;
          const t = 1 - Math.max(0, Math.abs(q) - flat) / D;
          if (t <= 0) continue;
          want[(i + n) % n] += by * t * t * t * (t * (t * 6 - 15) + 10);
        }
      }
    }
  }

  /** Rounds of the elastic band: every point goes towards the smooth curve through its neighbours. */
  _relax(B, span, rounds) {
    const { C, x, z } = B;
    const n = C.n;
    const X = new Float64Array(n);
    const Z = new Float64Array(n);
    const at = (i) => (C.closed ? (i + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i);
    for (let it = 0; it < rounds; it++) {
      X.set(x);
      Z.set(z);
      for (let i = 0; i < n; i++) {
        if (!C.closed && (i < 2 * span || i >= n - 2 * span)) continue;
        const a1 = at(i - span);
        const b1 = at(i + span);
        const a2 = at(i - 2 * span);
        const b2 = at(i + 2 * span);
        const ax = (X[a1] + X[b1]) / 2;
        const az = (Z[a1] + Z[b1]) / 2;
        // half way between the straight chord and the smooth curve through four neighbours
        // (in a sharp bend it is the curve alone that counts: the band swings as wide as the water lets it)
        const f = B.free ? B.free[i] : 0;
        const c = 0.6 + 0.4 * f;
        const mx = ((ax * 8 - X[a2] - X[b2]) / 6) * c + ax * (1 - c) - X[i];
        const mz = ((az * 8 - Z[a2] - Z[b2]) / 6) * c + az * (1 - c) - Z[i];
        let tx = X[b1] - X[a1];
        let tz = Z[b1] - Z[a1];
        const l = Math.hypot(tx, tz) || 1;
        tx /= l;
        tz /= l;
        // across: smooth, and a gentle pull to the wanted place; along: keep the points evenly spaced
        const across = (mx * -tz + mz * tx) * 0.7 + ((B.wx[i] - X[i]) * -tz + (B.wz[i] - Z[i]) * tx) * 0.02 * (1 - f);
        const along = ((ax - X[i]) * tx + (az - Z[i]) * tz) * 0.5;
        x[i] = X[i] - tz * across + tx * along;
        z[i] = Z[i] + tx * across + tz * along;
      }
      this._hold(B, it % 3 === 2 || it === rounds - 1);
    }
  }

  /** Push the points of the band out of whatever they may not touch. */
  _hold(B, banks) {
    const { C, x, z, hb } = B;
    const n = C.n;
    for (let i = 0; i < n; i++) {
      const list = B.near[i];
      if (!list) continue;
      for (const w of list) {
        const keep = hb + (w.soft ? 0.6 : SIDE);
        const dx = x[i] - w.x;
        const dz = z[i] - w.z;
        const a = dx * w.hx + dz * w.hz;
        const c = -dx * w.hz + dz * w.hx;
        const qa = Math.abs(a) - w.length / 2;
        const qc = Math.abs(c) - w.beam / 2;
        if (qa > keep || qc > keep) continue;
        if (qa > 0 && qc > 0) {
          const d = Math.hypot(qa, qc);
          if (d >= keep) continue;
          const f = (keep - d) / (d || 1);
          x[i] += Math.sign(a) * qa * f * w.hx - Math.sign(c) * qc * f * w.hz;
          z[i] += Math.sign(a) * qa * f * w.hz + Math.sign(c) * qc * f * w.hx;
        } else {
          // off the wall it lies at: always across, towards the open water
          const side = w.wx !== undefined ? (w.wx * -w.hz + w.wz * w.hx >= 0 ? 1 : -1) : Math.sign(c) || 1;
          const m = (w.beam / 2 + keep) * side - c;
          x[i] += -w.hz * m;
          z[i] += w.hx * m;
        }
      }
    }
    // past the end of an arch that just holds two boats the lane parts from the other one little by little
    for (const c of B.cross) {
      if (!c.tight) continue;
      for (let k = c.i0 - 7; k <= c.i1 + 7; k++) {
        const i = C.closed ? (k + 2 * n) % n : k;
        if (i < 0 || i >= n) continue;
        onAxis(c.b.ax, x[i], z[i], _q);
        const over = Math.max(_q.d - c.b.hw[0], -c.b.hw[1] - _q.d);
        if (over < 0 || over > 22) continue;
        const su = stationOf(c.b, _q);
        const more = 0.02 + over * over * 0.003;
        const m = su < c.band[0] - more ? c.band[0] - more - su : su > c.band[1] + more ? c.band[1] + more - su : 0;
        x[i] += _q.ux * m;
        z[i] += _q.uz * m;
      }
    }
    if (banks) {
      for (let i = 0; i < n; i++) {
        if (B.deck[i] || Math.abs(x[i] - B.sx[i]) + Math.abs(z[i] - B.sz[i]) < 0.12) continue;
        const keep = B.keep[i];
        let k = 0;
        let px = 0;
        let pz = 0;
        for (let q = 0; q < RING; q++) {
          if (this.water.at(x[i] + RING_X[q] * keep, z[i] + RING_Z[q] * keep)) continue;
          k++;
          px -= RING_X[q];
          pz -= RING_Z[q];
        }
        if (k) {
          let l = Math.hypot(px, pz);
          if (l < 0.5) {
            // nothing but land around, or walls on both sides: towards the middle of the water
            px = C.x[i] - x[i];
            pz = C.z[i] - z[i];
            l = Math.hypot(px, pz) || 1;
          }
          // a straight wall at a distance d hides acos(d / keep) / pi of the ring
          const m = Math.min(keep, keep * (1 - Math.cos((Math.PI * k) / RING))) * 0.8;
          x[i] += (px / l) * m;
          z[i] += (pz / l) * m;
        } else {
          B.sx[i] = x[i];
          B.sz[i] = z[i];
        }
      }
    }
    for (const c of B.cross) {
      for (let k = c.i0 - (c.pad[0] + c.pad[1] > 14 ? 9 : 5); k <= c.i1 + (c.pad[0] + c.pad[1] > 14 ? 9 : 5); k++) {
        const i = C.closed ? (k + n) % n : k;
        if (i < 0 || i >= n) continue;
        onAxis(c.b.ax, x[i], z[i], _q);
        B.deck[i] = _q.d < c.b.hw[0] + 0.5 && _q.d > -c.b.hw[1] - 0.5 ? 1 : 0;
        if (_q.d > c.b.hw[0] + c.pad[0] || _q.d < -c.b.hw[1] - c.pad[1]) continue;
        const su = stationOf(c.b, _q);
        const m = su < c.band[0] ? c.band[0] - su : su > c.band[1] ? c.band[1] - su : 0;
        x[i] += _q.ux * m;
        z[i] += _q.uz * m;
      }
    }
  }

  /** How far a boat may go to either side of the lane at a point: rivers and the wide Fontanka. */
  _room(B, i, most) {
    const { C, x, z, hb } = B;
    const n = C.n;
    const a = C.closed ? (i - 1 + n) % n : Math.max(0, i - 1);
    const b = C.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    const l = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1;
    const nx = -(z[b] - z[a]) / l;
    const nz = (x[b] - x[a]) / l;
    let room = most;
    for (const s of [1, -1]) room = Math.min(room, this.water.ray(x[i], z[i], nx * s, nz * s, most + hb + SIDE + 0.5) - hb - SIDE);
    for (const w of B.near[i] || []) {
      const dx = x[i] - w.x;
      const dz = z[i] - w.z;
      const qa = Math.abs(dx * w.hx + dz * w.hz) - w.length / 2 - 10;
      const qc = Math.abs(-dx * w.hz + dz * w.hx) - w.beam / 2;
      if (qa < 0) room = Math.min(room, qc - hb - 0.4);
    }
    for (const c of B.cross) {
      const near = c.i0 < 0 ? i >= c.i0 + n - 6 || i <= c.i1 + 6 : i >= c.i0 - 6 && i <= c.i1 + 6;
      if (!near) continue;
      onAxis(c.b.ax, x[i], z[i], _q);
      if (_q.d > c.b.hw[0] + 14 || _q.d < -c.b.hw[1] - 14) continue;
      const su = stationOf(c.b, _q);
      room = Math.min(room, su - c.band[0], c.band[1] - su);
    }
    return Math.max(0, room);
  }

  /** The crossings of a route: which span it takes and where in it a boat fits. */
  _crossings(C, want) {
    const { r, n } = C;
    const out = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < n; i++) {
      minX = Math.min(minX, C.x[i]);
      maxX = Math.max(maxX, C.x[i]);
      minZ = Math.min(minZ, C.z[i]);
      maxZ = Math.max(maxZ, C.z[i]);
    }
    const types = r.types.slice().sort((a, b) => b.roof[0][1] - a.roof[0][1]);
    for (const b of this.bridges.values()) {
      const m = b.ax.length;
      const cx = (b.ax[0] + b.ax[m - 2]) / 2;
      const cz = -(b.ax[1] + b.ax[m - 1]) / 2;
      const rad = b.L / 2 + 100;
      if (cx < minX - rad || cx > maxX + rad || cz < minZ - rad || cz > maxZ + rad) continue;
      let i0 = -1;
      const runs = [];
      for (let i = 0; i <= n; i++) {
        let on = false;
        if (i < n && Math.hypot(C.x[i] - cx, C.z[i] - cz) < rad) {
          onAxis(b.ax, C.x[i], C.z[i], _q);
          on = _q.s > 0 && _q.s < b.L && _q.d < b.hw[0] + CTRL / 2 && _q.d > -b.hw[1] - CTRL / 2 && Math.abs(C.nx[i] * _q.ux + C.nz[i] * _q.uz) > 0.3;
        }
        if (on && i0 < 0) i0 = i;
        if (!on && i0 >= 0) {
          runs.push([i0, i - 1]);
          i0 = -1;
        }
      }
      // a crossing over the seam of a closed route
      if (C.closed && runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === n - 1) {
        const last = runs.pop();
        runs[0][0] = last[0] - n;
      }
      for (const [a, z] of runs) {
        // a crossing goes in at one side of the deck and out at the other
        const d0 = onAxis(b.ax, C.x[(a + n) % n], C.z[(a + n) % n], _q).d;
        const d1 = onAxis(b.ax, C.x[(z + n) % n], C.z[(z + n) % n], _q).d;
        if (Math.abs(d1 - d0) < (b.hw[0] + b.hw[1]) * 0.5) continue;
        const im = (((a + z) >> 1) + n) % n;
        const q = { ...onAxis(b.ax, C.x[im], C.z[im], _q) };
        const s0 = stationOf(b, q) + want[im] * stationRate(b, q, C.nx[im], C.nz[im]);
        let band = null;
        let span = -1;
        const wide = C.half[im] * 2 >= 90;
        if (r.tall && b.draw >= 0 && b.spans[b.draw]) {
          // the lifting span, its middle
          const sp = b.spans[b.draw];
          const c = (sp.a + sp.b) / 2;
          band = [c - 5, c + 5];
          span = b.draw;
        } else {
          for (const t of types) {
            let bd = Infinity;
            for (let k = 0; k < b.spans.length; k++) {
              // a boat on a bend cuts the lane with its bow and stern: some width to spare where the arch has it
              let g = spanBand(b.under, b.spans[k], t, this.level, VAULT_MARGIN, 0.35);
              if (!g || g[1] - g[0] < 0.2) g = spanBand(b.under, b.spans[k], t, this.level, VAULT_MARGIN, 0.15);
              if (!g || g[1] - g[0] < 0.2) g = spanBand(b.under, b.spans[k], t, this.level);
              if (g && wide) g = this._wetBand(g, b, q, C.x[im], C.z[im]);
              if (!g || g[1] - g[0] < 0.2) continue;
              const d = Math.max(0, g[0] - s0, s0 - g[1]);
              if (d < bd) {
                bd = d;
                band = g;
                span = k;
              }
            }
            if (band) {
              // an arch where two boats just pass, each hard by its own side: the width to spare goes for that
              const pass = Math.max(C.beam, WIDEST) + 0.8;
              if (band[1] - band[0] < pass) {
                const g = spanBand(b.under, b.spans[span], t, this.level, VAULT_MARGIN, 0.15);
                if (g && g[1] - g[0] >= pass) band = g;
              }
              break;
            }
          }
        }
        if (!band) {
          // nothing of this route fits: the types are struck off in _finish; keep the highest span
          let top = -Infinity;
          for (let k = 0; k < b.spans.length; k++) {
            const c = (b.spans[k].a + b.spans[k].b) / 2;
            if (b.under(c) > top) {
              top = b.under(c);
              band = [c, c];
              span = k;
            }
          }
          if (!band) continue;
        }
        // straight for the arch some way before it: far out where a canal ends in a river, or the bow comes
        // under the vault aslant; elsewhere there is no room for that
        const by = (band[0] + band[1]) / 2 - stationOf(b, q);
        const pad = [7, 7];
        for (const s of [0, 1]) {
          const nx = s ? -q.uz : q.uz;
          const nz = s ? q.ux : -q.ux;
          const go = b.hw[s] + 1 - (s ? -q.d : q.d);
          const mx = C.x[im] + q.ux * by + nx * go;
          const mz = C.z[im] + q.uz * by + nz * go;
          const w = this.water;
          if (w.ray(mx, mz, nx, nz, 70) < 70) continue;
          if (w.ray(mx + nx * 22, mz + nz * 22, q.ux, q.uz, 45) >= 45 && w.ray(mx + nx * 22, mz + nz * 22, -q.ux, -q.uz, 45) >= 45) pad[s] = 19;
        }
        out.push({ b, i0: a, i1: z, band, span, pad });
      }
    }
    return out;
  }

  /** The part of a span with water before and behind the deck: the end spans of the long bridges stand over the bank. */
  _wetBand(g, b, q, x, z) {
    const at = stationOf(b, q);
    const wet = (s) => {
      for (const k of [0, 1]) {
        const nx = k ? -q.uz : q.uz;
        const nz = k ? q.ux : -q.ux;
        const go = b.hw[k] + 5 - (k ? -q.d : q.d);
        if (!this.water.at(x + q.ux * (s - at) + nx * go, z + q.uz * (s - at) + nz * go)) return false;
      }
      return true;
    };
    let [a, c] = g;
    while (a < c && !(wet(a) && wet(a - 5))) a += 1;
    while (c > a && !(wet(c) && wet(c + 5))) c -= 1;
    return c - a > 0.2 ? [a, c] : null;
  }

  /** The lane as evenly spaced points, with what a boat needs to know along it. */
  _finish(B) {
    const { C, cross } = B;
    const { r, n } = C;
    const m = C.closed ? n + 1 : n;
    const cum = new Float64Array(m);
    const px = (i) => B.x[i % n];
    const pz = (i) => B.z[i % n];
    for (let i = 1; i < m; i++) cum[i] = cum[i - 1] + Math.hypot(px(i) - px(i - 1), pz(i) - pz(i - 1));
    const total = cum[m - 1];
    const N = Math.max(4, Math.round(total / 2) + (C.closed ? 0 : 1));
    const step = total / (C.closed ? N : N - 1);
    const o = {
      id: r.id,
      closed: C.closed,
      n: N,
      step,
      length: total,
      x: new Float32Array(N),
      z: new Float32Array(N),
      half: new Float32Array(N),
      edge: new Int32Array(N),
      spread: new Float32Array(N),
      types: [],
      crossings: [],
      gates: [],
    };
    const lat = new Float64Array(N);
    let k = 0;
    const w = r.tall ? 0 : 1;
    for (let i = 0; i < N; i++) {
      const s = Math.min(total, i * step);
      while (k < m - 2 && cum[k + 1] < s) k++;
      const l = cum[k + 1] - cum[k];
      const t = l > 0 ? (s - cum[k]) / l : 0;
      // a cubic through the control points, so that the heading turns evenly
      const a = C.closed ? (k - 1 + n) % n : Math.max(0, k - 1);
      const d = C.closed ? (k + 2) % n : Math.min(n - 1, k + 2);
      o.x[i] = cubic(px(a), px(k), px(k + 1), px(d), t);
      o.z[i] = cubic(pz(a), pz(k), pz(k + 1), pz(d), t);
      const near = (t < 0.5 ? k : k + 1) % n;
      o.half[i] = C.half[near];
      o.edge[i] = C.edge[near];
      lat[i] = near;
      // rivers and the wide Fontanka: room for the fast to pass the slow
      const width = C.half[near] * 2;
      const most = width >= 150 ? 20 : width >= 90 ? 9 : width >= 40 ? 2.6 : 0;
      if (w && most) o.spread[i] = this._room(B, near, most);
    }
    // the spread opens and closes gently
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < N * 2; i++) o.spread[i % N] = Math.min(o.spread[i % N], (i % N === 0 && !C.closed ? o.spread[0] : o.spread[(i - 1) % N]) + 0.06 * step);
      for (let i = N * 2 - 2; i >= 0; i--) o.spread[i % N] = Math.min(o.spread[i % N], ((i + 1) % N === 0 && !C.closed ? o.spread[N - 1] : o.spread[(i + 1) % N]) + 0.06 * step);
    }
    // under the decks: how high the vault is over the lane, and who fits
    const fits = new Map(r.types.map((t) => [t, true]));
    for (const c of cross) {
      let s0 = Infinity;
      let s1 = -Infinity;
      let crown = Infinity;
      let ref = NaN;
      for (let i = 0; i < N; i++) {
        const kn = lat[i];
        const inRun = c.i0 < 0 ? kn >= c.i0 + n - 2 || kn <= c.i1 + 2 : kn >= c.i0 - 2 && kn <= c.i1 + 2;
        if (!inRun) continue;
        onAxis(c.b.ax, o.x[i], o.z[i], _q);
        if (_q.d > c.b.hw[0] || _q.d < -c.b.hw[1]) continue;
        let s = i * step;
        if (Number.isNaN(ref)) ref = s;
        if (C.closed && s - ref > total / 2) s -= total;
        s0 = Math.min(s0, s);
        s1 = Math.max(s1, s);
        const su = stationOf(c.b, _q);
        crown = Math.min(crown, c.b.under(su) - this.level);
        if (r.tall) continue;
        for (const t of r.types) {
          if (!fits.get(t)) continue;
          if (!clears(c.b.under, su, t.roof, this.level + 0.02)) {
            fits.set(t, false);
            o.blocked = o.blocked || {};
            o.blocked[t.id] = `${c.b.n || c.b.id} ${crown.toFixed(2)}`;
          }
        }
      }
      if (s1 < s0) continue;
      o.crossings.push({ s0: C.closed && s0 < 0 ? s0 + total : s0, s1, bridge: c.b.id, name: c.b.n || '', crown, draw: !!(r.tall && drawSpan(c.b.n)) });
    }
    o.crossings.sort((a, b) => a.s0 - b.s0);
    for (const t of r.types) {
      if (!fits.get(t)) continue;
      let ok = true;
      for (let i = 0; i < N && ok; i++) if (!t.canal && !r.tall && o.half[i] * 2 < 70) ok = false;
      if (ok) o.types.push(t.id);
    }
    return { C, out: o, hb: Math.min(C.beam, r.tall ? 14 : 9) / 2 };
  }

  /* ----------------------------------------------------------------------------------------- the gates */

  /**
   * How far the ends of the longest boat of a route stand off its lane on a bend, per lane point, metres: the
   * middle of a boat keeps to the lane and its hull is straight (sim.js `_pose`).
   */
  _swing(e, HX, HZ) {
    const o = e.out;
    const out = new Float32Array(o.n);
    let long = 0;
    for (const t of e.C.r.types) if (t.canal) long = Math.max(long, t.length);
    if (!long) return out;
    const h = Math.round((long * 0.3) / o.step);
    const f = Math.round((long * 0.5) / o.step);
    const at = (i) => (o.closed ? (i + o.n) % o.n : Math.max(0, Math.min(o.n - 1, i)));
    for (let i = 0; i < o.n; i++) {
      const a = at(i + h);
      const b = at(i - h);
      const l = Math.hypot(o.x[a] - o.x[b], o.z[a] - o.z[b]) || 1;
      const ux = (o.x[a] - o.x[b]) / l;
      const uz = (o.z[a] - o.z[b]) / l;
      for (const s of [1, -1]) {
        const j = at(i + s * f);
        const dx = o.x[i] + ux * s * long * 0.5 - o.x[j];
        const dz = o.z[i] + uz * s * long * 0.5 - o.z[j];
        out[j] = Math.max(out[j], Math.abs(dx * HZ[j] - dz * HX[j]));
      }
    }
    return out;
  }

  /**
   * A long gate whose one end is also crossed by a third lane (the Winter Canal, whose mouth lies on the way of the
   * Moika traffic) becomes two: those who come along the canal may wait inside it for the mouth, those who go in take
   * both at once, so the Moika traffic waits only for boats that are at the mouth.
   */
  _split(segs, find, list) {
    for (const s of segs.slice()) {
      const e = list[s.ri];
      const o = e.out;
      if ((s.b - s.a) * o.step < 200 || s.gate !== undefined) continue;
      const root = find(s.id);
      const others = segs.filter((q) => q !== s && q.links.length && find(q.id) === root);
      const long = others.find((q) => q.dir === -s.dir && (q.b - q.a) * list[q.ri].out.step > 200);
      const cross = others.filter((q) => q !== long);
      if (!long || !cross.length) continue;
      // the first point of this lane that a third one comes near
      let c = -1;
      for (let k = s.a; k <= s.b && c < 0; k++) {
        const i = (k + o.n) % o.n;
        for (const q of cross) {
          const p = list[q.ri].out;
          const need = e.hb + list[q.ri].hb + PASS + 0.5;
          for (let j = q.a - 10; j <= q.b + 10; j++) {
            const m = (j + 2 * p.n) % p.n;
            if ((p.x[m] - o.x[i]) ** 2 + (p.z[m] - o.z[i]) ** 2 < need * need) {
              c = k;
              break;
            }
          }
          if (c >= 0) break;
        }
      }
      if (c < 0 || (c - s.a) * o.step < 120) continue;
      c -= Math.ceil(1.5 / o.step);
      const f = list[long.ri].out;
      const i = (c + o.n) % o.n;
      let c2 = long.a;
      let bd = Infinity;
      for (let j = long.a; j <= long.b; j++) {
        const m = (j + f.n) % f.n;
        const d = (f.x[m] - o.x[i]) ** 2 + (f.z[m] - o.z[i]) ** 2;
        if (d < bd) (bd = d), (c2 = j);
      }
      const mouth = `m${root}`;
      const canal = `c${root}`;
      const add = (q, a, b, gate, more) => segs.push({ ...q, id: segs.length, set: segs.length, a, b, gate, links: [q], ...more });
      add(s, c, s.b, mouth, { after: true, inner: true });
      add(long, c2 + 1, long.b, canal, { after: true });
      s.b = c - 1;
      s.gate = canal;
      long.b = c2;
      long.gate = mouth;
      for (const q of cross) q.gate = mouth;
    }
  }

  /** Stretches where opposite lanes are too close for two boats: marked on the routes; returns their number. */
  _gates(list) {
    const cell = 24;
    const grid = new Map();
    const key = (x, z) => Math.floor(x / cell) * 65536 + Math.floor(z / cell);
    const hx = [];
    const hz = [];
    const swing = [];
    list.forEach((e, ri) => {
      const o = e.out;
      const HX = new Float32Array(o.n);
      const HZ = new Float32Array(o.n);
      for (let i = 0; i < o.n; i++) {
        const a = o.closed ? (i - 1 + o.n) % o.n : Math.max(0, i - 1);
        const b = o.closed ? (i + 1) % o.n : Math.min(o.n - 1, i + 1);
        const l = Math.hypot(o.x[b] - o.x[a], o.z[b] - o.z[a]) || 1;
        HX[i] = (o.x[b] - o.x[a]) / l;
        HZ[i] = (o.z[b] - o.z[a]) / l;
        const k = key(o.x[i], o.z[i]);
        let g = grid.get(k);
        if (!g) grid.set(k, (g = []));
        g.push(ri, i);
      }
      hx.push(HX);
      hz.push(HZ);
      swing.push(this._swing(e, HX, HZ));
    });
    // every sample with a sample of an opposite lane too close to it, and one such partner
    const segs = [];
    const mate = list.map((e) => new Int32Array(e.out.n * 2).fill(-1));
    list.forEach((e, ri) => {
      const o = e.out;
      if (e.C.r.tall || !e.C.r.gated) return;
      for (let i = 0; i < o.n; i++) {
        if (o.half[i] * 2 >= 90) continue;
        const cx = Math.floor(o.x[i] / cell);
        const cz = Math.floor(o.z[i] / cell);
        let bd = Infinity;
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            const g = grid.get((cx + a) * 65536 + cz + b);
            if (!g) continue;
            for (let q = 0; q < g.length; q += 2) {
              const f = list[g[q]];
              if (f.C.r.tall || !f.C.r.gated) continue;
              const j = g[q + 1];
              const p = f.out;
              if (hx[ri][i] * hx[g[q]][j] + hz[ri][i] * hz[g[q]][j] > -0.35) continue;
              const d = Math.hypot(p.x[j] - o.x[i], p.z[j] - o.z[i]);
              if (d < e.hb + f.hb + PASS + Math.max(0, swing[ri][i] + swing[g[q]][j] - 0.3) && d < bd) {
                bd = d;
                mate[ri][i * 2] = g[q];
                mate[ri][i * 2 + 1] = j;
              }
            }
          }
        }
      }
    });
    list.forEach((e, ri) => {
      const o = e.out;
      const M = mate[ri];
      const gap = Math.round(34 / o.step);
      let first = -1;
      let last = -1;
      const own = [];
      for (let i = 0; i < o.n; i++) {
        if (M[i * 2] < 0) continue;
        if (first >= 0 && i - last > gap) {
          own.push([first, last]);
          first = i;
        }
        if (first < 0) first = i;
        last = i;
      }
      if (first >= 0) own.push([first, last]);
      if (o.closed && own.length > 1 && own[0][0] + o.n - own[own.length - 1][1] <= gap) {
        const z = own.pop();
        own[0][0] = z[0] - o.n;
      }
      for (const [a, b] of own) segs.push({ ri, a, b, id: segs.length, set: segs.length, dir: 0, links: [] });
    });
    const find = (s) => {
      while (segs[s].set !== s) s = segs[s].set;
      return s;
    };
    const holds = (s, ri, j) => s.ri === ri && ((j >= s.a && j <= s.b) || (s.a < 0 && j >= s.a + list[ri].out.n));
    for (const s of segs) {
      const n = list[s.ri].out.n;
      for (let k = s.a; k <= s.b; k++) {
        const i = (k + n) % n;
        const mr = mate[s.ri][i * 2];
        if (mr < 0) continue;
        const j = mate[s.ri][i * 2 + 1];
        const o = segs.find((q) => holds(q, mr, j));
        if (!o || o === s) continue;
        if (!s.links.includes(o)) {
          s.links.push(o);
          o.links.push(s);
        }
        const a = find(s.id);
        const b = find(o.id);
        if (a !== b) segs[a].set = b;
      }
    }
    // opposite sides of a gate have opposite signs
    for (const s of segs) {
      if (s.dir) continue;
      s.dir = 1;
      const stack = [s];
      while (stack.length) {
        const c = stack.pop();
        for (const l of c.links) {
          if (l.dir) continue;
          l.dir = -c.dir;
          stack.push(l);
        }
      }
    }
    this._split(segs, find, list);
    // a boat that waits at a mouth must leave room for the one that comes out: the hold point goes back until it does
    // (and for those of its own direction that go in by another way)
    const WAIT = 26;
    const mates = new Map();
    for (const s of segs) {
      if (!s.links.length) continue;
      const root = s.gate ?? find(s.id);
      (mates.get(root) || mates.set(root, []).get(root)).push(s);
    }
    for (let round = 0; round < 2; round++) for (const s of segs) {
      if (!s.links.length || s.after) continue;
      const e = list[s.ri];
      const o = e.out;
      const back = Math.round(4 / o.step);
      for (let tries = 0; tries < 20; tries++) {
        let hit = false;
        for (const l of mates.get(s.gate ?? find(s.id))) {
          if (l === s || (l.dir === s.dir && l.ri === s.ri)) continue;
          const f = list[l.ri];
          const p = f.out;
          const need = e.hb + f.hb + PASS + (l.dir === s.dir ? 0 : 0.5);
          // those that come out: the water past the far end; those that go in: from a boat's length inside
          const v0 = l.dir === s.dir ? Math.round((need + 3) / p.step) + l.a : l.b;
          const v1 = l.dir === s.dir ? Math.min(WAIT + 40, (l.b - l.a) * p.step) : WAIT + 6;
          for (let u = 0; u <= WAIT && !hit; u += 2) {
            const i = o.closed ? (s.a - Math.round((2.5 + u) / o.step) + 2 * o.n) % o.n : Math.max(0, s.a - Math.round((2.5 + u) / o.step));
            for (let v = 0; v <= v1; v += 2) {
              const j = p.closed ? (v0 + Math.round(v / p.step) + 2 * p.n) % p.n : Math.max(0, Math.min(p.n - 1, v0 + Math.round(v / p.step)));
              const m = need + Math.max(0, swing[s.ri][i] + swing[l.ri][j] - 0.3);
              if ((p.x[j] - o.x[i]) ** 2 + (p.z[j] - o.z[i]) ** 2 < m * m) {
                hit = true;
                break;
              }
            }
          }
        }
        if (!hit) break;
        s.a -= back;
      }
    }
    const ids = new Map();
    for (const s of segs) {
      if (!s.links.length) continue;
      const root = s.gate ?? find(s.id);
      if (!ids.has(root)) ids.set(root, ids.size);
      const o = list[s.ri].out;
      o.gates.push({ gate: ids.get(root), s0: ((s.a + 2 * o.n) % o.n) * o.step, s1: ((s.b + o.n) % o.n) * o.step, dir: s.dir, inner: !!s.inner });
    }
    for (const e of list) {
      const o = e.out;
      o.gates.sort((a, b) => a.s0 - b.s0);
      // near a gate everybody keeps to the middle of the lane
      for (const g of o.gates) {
        const len = (((g.s1 - g.s0) % o.length) + o.length) % o.length;
        for (let u = -60; u <= len + 60; u += o.step) {
          const i = Math.round((g.s0 + u) / o.step);
          if (!o.closed && (i < 0 || i >= o.n)) continue;
          const k = Math.max(0, Math.max(-u, u - len) - 32) / 28;
          const q = ((i % o.n) + o.n) % o.n;
          o.spread[q] = Math.min(o.spread[q], 6 * Math.min(1, k));
        }
      }
    }
    return ids.size;
  }

  /* ----------------------------------------------------------------------------------------- the calls */

  /** Where the boats of each route can lie: beside the pontoons and in the rafts on their right-hand side. */
  _calls(list, landings) {
    const calls = {};
    for (const e of list) {
      const o = e.out;
      const c = [];
      calls[o.id] = c;
      if (e.C.r.tall || e.C.r.calls === false) continue;
      for (let li = 0; li < landings.length; li++) {
        const l = landings[li];
        const put = (x, z, hx, hz, half, extra) => {
          let bi = -1;
          let bd = Infinity;
          for (let i = 0; i < o.n; i++) {
            const d = Math.hypot(o.x[i] - x, o.z[i] - z);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          if (bi < 0 || bd > (l.kind === 'neva' ? 130 : 34)) return;
          const a = o.closed ? (bi - 2 + o.n) % o.n : Math.max(0, bi - 2);
          const b = o.closed ? (bi + 2) % o.n : Math.min(o.n - 1, bi + 2);
          const L = Math.hypot(o.x[b] - o.x[a], o.z[b] - o.z[a]) || 1;
          const tx = (o.x[b] - o.x[a]) / L;
          const tz = (o.z[b] - o.z[a]) / L;
          const dx = x - o.x[bi];
          const dz = z - o.z[bi];
          const lat = dx * -tz + dz * tx;
          const dot = tx * hx + tz * hz;
          if (lat < half || Math.abs(dot) < 0.85) return;
          let s = bi * o.step + dx * tx + dz * tz;
          if (o.closed) s = ((s % o.length) + o.length) % o.length;
          else if (s < 60 || s > o.length - 60) return;
          // the way to the berth and back to the lane lies between two bridges
          let before = Infinity;
          let after = Infinity;
          const wrap = (v) => (o.closed ? ((v % o.length) + o.length) % o.length : v < 0 ? Infinity : v);
          for (const q of o.crossings) {
            before = Math.min(before, wrap(s - q.s1));
            after = Math.min(after, wrap(q.s0 - s));
          }
          if (extra.raft < 0 && Math.min(before, after) < Math.max(24, lat * 2.6)) return;
          c.push({ before: before - 4, after: after - 4, s, d: lat, x, z, landing: li, hx: hx * Math.sign(dot), hz: hz * Math.sign(dot), ...extra });
        };
        // (d is the side of the pontoon: a boat of beam B lies at d - B / 2 - 0.25)
        put(l.x + l.nx * (l.beam / 2), l.z + l.nz * (l.beam / 2), l.hx, l.hz, 1, { raft: -1 });
        l.raft.forEach((s, k) => put(s.x, s.z, s.hx, s.hz, 2, { raft: k }));
      }
      c.sort((p, q) => p.s - q.s);
    }
    return calls;
  }

  /* -------------------------------------------------------------------------------- the night flotilla */

  /**
   * Stations of the excursion ships that wait for a bridge to open (life.md 8.4, 10.4): two loose ranks on either
   * side of it, 40-100 m off, bows to the bridge, the way of the convoy left free.
   */
  _stations(f, list) {
    let br = null;
    for (const b of this.bridges.values()) if (b.n === f.bridge) br = b;
    const dr = drawSpan(f.bridge);
    if (!br || !dr) return [];
    const m = br.ax.length;
    const x0 = br.ax[0];
    const z0 = -br.ax[1];
    const ux = (br.ax[m - 2] - x0) / (Math.hypot(br.ax[m - 2] - x0, -br.ax[m - 1] - z0) || 1);
    const uz = (-br.ax[m - 1] - z0) / (Math.hypot(br.ax[m - 2] - x0, -br.ax[m - 1] - z0) || 1);
    const nx = -uz;
    const nz = ux;
    const tall = list.filter((e) => e.C.r.tall);
    const out = [];
    for (const side of [1, -1]) {
      for (const [rank, dist] of [
        [0, 52],
        [1, 98],
      ]) {
        let k = 0;
        for (let a = 16 + rank * 9; a <= br.L - 14; a += 17.5) {
          const h = hash2(Math.round(a), rank * 2 + (side > 0 ? 1 : 0));
          const da = (h % 100) / 100 - 0.5;
          const dd = ((h >> 8) % 100) / 100 - 0.5;
          const off = (side > 0 ? br.hw[1] : br.hw[0]) + dist + dd * 9;
          const x = x0 + ux * (a + da * 5) + nx * side * off;
          const z = z0 + uz * (a + da * 5) + nz * side * off;
          const yaw = (((h >> 16) % 100) / 100 - 0.5) * 0.16;
          const c = Math.cos(yaw);
          const s = Math.sin(yaw);
          const hx = -nx * side * c + nz * side * s;
          const hz = -nz * side * c - nx * side * s;
          if (!this._free(x, z, hx, hz, 35, 8, 6, 14)) continue;
          // clear of the ships of the convoy and of the other stations
          let ok = true;
          for (const e of tall) for (let i = 0; i < e.out.n && ok; i += 2) if (boxesTouch(x, z, hx, hz, 18, 5, e.out.x[i], e.out.z[i], 1, 0, 11, 11)) ok = false;
          for (const q of out) if (ok && boxesTouch(x, z, hx, hz, 19, 5.5, q.x, q.z, q.hx, q.hz, 18, 4.5)) ok = false;
          if (!ok) continue;
          // the way it comes in: straight on from open water behind it
          let run = 0;
          while (run < 520 && this.water.at(x - hx * (run + 40), z - hz * (run + 40)) && this.water.at(x - hx * (run + 40) - hz * 9, z - hz * (run + 40) + hx * 9) && this.water.at(x - hx * (run + 40) + hz * 9, z - hz * (run + 40) - hx * 9)) run += 10;
          out.push({ x, z, hx, hz, rank, side, run: Math.max(0, run - 20), k: k++ });
        }
      }
    }
    return out;
  }
}

const _q = { s: 0, d: 0, ux: 0, uz: 0 };

/** Directions the banks are felt for around a boat. */
const RING = 24;
const RING_X = Float64Array.from({ length: RING }, (_, k) => Math.cos((k * 2 * Math.PI) / RING));
const RING_Z = Float64Array.from({ length: RING }, (_, k) => Math.sin((k * 2 * Math.PI) / RING));

function clearAround(water, x, z, r) {
  const q = r * 0.7071;
  return (
    water.at(x + r, z) && water.at(x - r, z) && water.at(x, z + r) && water.at(x, z - r) &&
    water.at(x + q, z + q) && water.at(x - q, z - q) && water.at(x + q, z - q) && water.at(x - q, z + q)
  );
}

/** Signed curvature through three points, + turning right. */
function turn(ax, az, bx, bz, cx, cz) {
  const ux = bx - ax;
  const uz = bz - az;
  const vx = cx - bx;
  const vz = cz - bz;
  const lu = Math.hypot(ux, uz);
  const lv = Math.hypot(vx, vz);
  if (lu < 1e-6 || lv < 1e-6) return 0;
  return (2 * (ux * vz - uz * vx)) / (lu * lv * (lu + lv));
}

/** Catmull-Rom. */
function cubic(p0, p1, p2, p3, t) {
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}

/** Do two oriented rectangles overlap? Half extents `a` along the heading, `b` across. */
export function boxesTouch(x0, z0, hx0, hz0, a0, b0, x1, z1, hx1, hz1, a1, b1) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const c = Math.abs(hx0 * hx1 + hz0 * hz1);
  const s = Math.abs(hx0 * hz1 - hz0 * hx1);
  if (Math.abs(dx * hx0 + dz * hz0) > a0 + a1 * c + b1 * s) return false;
  if (Math.abs(-dx * hz0 + dz * hx0) > b0 + a1 * s + b1 * c) return false;
  if (Math.abs(dx * hx1 + dz * hz1) > a1 + a0 * c + b0 * s) return false;
  if (Math.abs(-dx * hz1 + dz * hx1) > b1 + a0 * s + b0 * c) return false;
  return true;
}

function hash2(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x5bd1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}
