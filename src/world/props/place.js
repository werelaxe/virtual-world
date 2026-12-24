/**
 * Where the street furniture of one tile stands, and what it is (DOM-free, pure; runs in a worker).
 * Rules: docs/style/street.md §10 (furniture), §2.1 (street tiers), §12 (palette), §14 (mistakes).
 *
 * Input: a decoded Tile of docs/data-format.md, the facade zones of its walls (facade/zones.js) and the city
 * constants. Output: flat records (kinds.js) that the main thread turns into instances of the model catalogue
 * (models.js) and into quads of the face atlas (signs, dials, posters, the names and routes of the stops).
 *
 * Every position is in tile-local three.js metres: x east, z south, from the tile's south-west corner (the
 * plan point (x, y) of the data is (x, -y)). Heights are metres above the local ground: the main thread adds
 * the ground height under each instance once the ground of the tile is known.
 *
 * Mapped props are drawn where the map puts them (street.md §14: no lines of benches and bins along ordinary
 * pavements), except that a bench or a bin mapped into a hedge stands in front of it (vegetation/benches.js).
 * Generated here, because the map has none: the posts, arms and heads of the signals and the
 * pedestrian heads of signalled crossings, controller cabinets, the 5.19 crossing signs, the other road signs
 * along the streets by tier, the shelter, sign, plates and bin of every stop, wheel guards at carriage arches
 * (§10.3), an urn by some garden benches.
 */
import { hashFloat } from '../../core/rng.js';
import { wayTier, isDrivable } from '../roads/surfaces.js';
import { PARK } from '../roads/lanes.js';
import { tileCrossings } from '../roads/ramps.js';
import { SOFA, hedgeLines, benchByHedge, benchLine, clearOfHedge, clearOfBenches, sofaGarden } from '../vegetation/benches.js';
import { MODEL, ADCOLUMN_APOTHEM } from './models.js';
import { TileMask, GROUND, AREA } from './mask.js';
import { STRIDE, I, FACE, FACE_FLAG, POSTERS, TEXT_BASE, HEAD, HEAD_STRIDE, SEAT_STRIDE } from './kinds.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Pack an sRGB hex colour into the float of the TINT slot (0 = keep the model's colour). */
export function tintOf(hex) {
  const v = parseInt(hex.slice(1), 16);
  return Math.max(1, v);
}

const TINTS = {
  granitePink: tintOf('#B5958A'),
  granitePink2: tintOf('#A88579'),
  graniteGrey: tintOf('#9C9A94'),
  graniteGrey2: tintOf('#8C8A85'),
  graniteDark: tintOf('#6F6D69'),
  concrete: tintOf('#9A978F'),
  concreteLight: tintOf('#B1ADA4'),
  concreteDark: tintOf('#807C74'),
  benchBrown: tintOf('#4A3526'),
  benchGreen: tintOf('#2F5A3C'),
  benchBlue: tintOf('#2E4F72'),
  benchWhite: tintOf('#ECEAE2'),
  ironBand: tintOf('#2A2420'),
  white: tintOf('#E2E2DC'),
  yellow: tintOf('#D9A400'),
  grey: tintOf('#8A8C8C'),
  terracotta: tintOf('#8E5A42'),
  graphite: tintOf('#3E4044'),
  containerGreen: tintOf('#2F5B3A'),
  containerGreen2: tintOf('#284D32'),
  containerGrey: tintOf('#6E7072'),
  containerBlue: tintOf('#2C4E7A'),
  containerSteel: tintOf('#9A9C9A'),
};

/** Bearing (degrees clockwise from north) → plan unit vector. */
function dirOf(d) {
  return [Math.sin(d * DEG), Math.cos(d * DEG)];
}

/** Yaw of a model whose front (+z) faces the plan direction (fx, fy). */
export function yawFacing(fx, fy) {
  return Math.atan2(fx, -fy);
}

/** Yaw of a model whose +x runs along the plan direction (dx, dy). */
export function yawAlong(dx, dy) {
  return Math.atan2(dy, dx);
}

/**
 * Plan offset of the model-local point (lx, lz) for a model turned by `yaw` (its +x runs along
 * (cos yaw, sin yaw) in the plan, its +z along (sin yaw, -cos yaw)).
 */
export function localToPlan(yaw, lx, lz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [lx * c + lz * s, lx * s - lz * c];
}

function distSqSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px;
  const qy = ay + dy * t - py;
  return qx * qx + qy * qy;
}

/* ------------------------------------------------------------------------------------------ output */

/** Collects the records of one tile. */
export class Out {
  constructor() {
    this.inst = [];
    this.models = [];
    this.faces = [];
    this.heads = [];
    this.seats = [];
    this.segs = [];
    this.stops = [];
    this.counts = {};
  }

  /**
   * One instance of a model at plan point (x, y), `h` metres above the ground.
   * @returns {number} instance index
   */
  put(model, x, y, h, yaw, sx = 1, sy = 1, sz = 1, lean = 0, tint = 0, seed = 0, a = 0, b = 0) {
    const k = this.models.length;
    this.models.push(model);
    this.inst.push(x, h, -y, yaw, sx, sy, sz, lean, seed, tint, a, b);
    return k;
  }

  /** A face of the atlas: a quad `w` × `h` centred at (x, y, hc), facing along yaw (its +z). */
  face(id, x, y, hc, yaw, w, h, flags = 0, seed = 0, lean = 0) {
    const k = this.faces.length / STRIDE;
    this.faces.push(x, hc, -y, yaw, w, h, 1, lean, id, flags, seed, 0);
    return k;
  }

  /** A box obstacle: half sizes hw (along the model's x) and hd (along z), heights y0..y1 above the ground. */
  box(x, y, yaw, hw, hd, y0, y1) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const X = x;
    const Z = -y;
    // local (u, v) → three (x, z): x = X + u c + v s, z = Z - u s + v c; ring with a negative signed area
    const P = [
      [-hw, -hd],
      [-hw, hd],
      [hw, hd],
      [hw, -hd],
    ].map(([u, v]) => [X + u * c + v * s, Z - u * s + v * c]);
    for (let k = 0; k < 4; k++) {
      const a = P[k];
      const b = P[(k + 1) % 4];
      this.segs.push(a[0], a[1], b[0], b[1], y0, y1);
    }
  }

  /** A thin wall from plan a to plan b, blocking from both sides, `t` thick. */
  wall(ax, ay, bx, by, y0, y1, t = 0.05) {
    const x1 = ax;
    const z1 = -ay;
    const x2 = bx;
    const z2 = -by;
    const L = Math.hypot(x2 - x1, z2 - z1);
    if (L < 1e-3) return;
    const ux = (x2 - x1) / L;
    const uz = (z2 - z1) / L;
    const nx = -uz * t * 0.5;
    const nz = ux * t * 0.5;
    this.segs.push(x1 + nx, z1 + nz, x2 + nx, z2 + nz, y0, y1);
    this.segs.push(x2 - nx, z2 - nz, x1 - nx, z1 - nz, y0, y1);
  }

  count(k) {
    this.counts[k] = (this.counts[k] || 0) + 1;
  }
}

/* --------------------------------------------------------------------------------------- the context */

/**
 * Everything about the tile that the placement rules ask.
 */
export class Context {
  constructor(tile, opts) {
    this.tile = tile;
    this.T = opts.tileSize || 250;
    this.i = opts.i;
    this.j = opts.j;
    this.e0 = this.i * this.T;
    this.n0 = this.j * this.T;
    this.key = `${this.i}_${this.j}`;
    this.density = Number.isFinite(opts.density) ? Math.max(0, Math.min(1, opts.density)) : 1;
    this.special = opts.special || null;
    this.zones = opts.zones || [];
    this.mask = opts.mask || new TileMask(tile, this.T);

    // parade lines near the tile (absolute planar, [width, e0, n0, e1, n1, ...])
    const T = this.T;
    this.parade = [];
    for (const pl of (this.special && this.special.parade) || []) {
      let near = false;
      for (let k = 1; k + 1 < pl.length && !near; k += 2) near = pl[k] > this.e0 - 60 && pl[k] < this.e0 + T + 60 && pl[k + 1] > this.n0 - 60 && pl[k + 1] < this.n0 + T + 60;
      if (near) this.parade.push(pl);
    }

    // ways in metres with their tier
    this.ways = [];
    for (const w of tile.ways || []) {
      if (!w || !Array.isArray(w.pl) || w.pl.length < 4) continue;
      const pts = w.pl.map((v) => v / 100);
      let L = 0;
      for (let k = 0; k + 3 < pts.length; k += 2) L += Math.hypot(pts[k + 2] - pts[k], pts[k + 3] - pts[k + 1]);
      const mid = pointAt(pts, L / 2);
      const drive = isDrivable(w.k);
      this.ways.push({ w, pts, L, drive, tier: wayTier(w, this.onParade(mid[0], mid[1])), width: w.w > 0 ? w.w : drive ? 7 : 2.5 });
    }

    // buildings: centroids and eras, outer rings in metres
    this.builds = [];
    for (const b of tile.buildings || []) {
      if (!b || !b.p || !b.p[0]) continue;
      const r = b.p[0];
      let cx = 0;
      let cy = 0;
      const n = r.length >> 1;
      for (let k = 0; k < n; k++) {
        cx += r[2 * k];
        cy += r[2 * k + 1];
      }
      this.builds.push({ b, cx: cx / n / 100, cy: cy / n / 100, era: b.era || 'historic', ring: r });
    }
    this._near = { way: null, d: 0, tx: 0, ty: 0, px: 0, py: 0, s: 0 };
  }

  onParade(x, y) {
    const e = this.e0 + x;
    const n = this.n0 + y;
    for (const pl of this.parade) {
      for (let k = 1; k + 3 < pl.length; k += 2) if (distSqSeg(e, n, pl[k], pl[k + 1], pl[k + 2], pl[k + 3]) < 9) return true;
    }
    return false;
  }

  /** True when a landmark's clear zone takes things of this kind at the plan point. */
  zoned(x, y, what, kind) {
    if (!this.zones.length) return false;
    const e = this.e0 + x;
    const n = this.n0 + y;
    for (const z of this.zones) {
      const rule = z[what];
      if (!rule) continue;
      if (Array.isArray(rule) && !rule.includes(kind)) continue;
      const dx = e - z.e;
      const dn = n - z.n;
      if (dx * dx + dn * dn <= z.r * z.r) return true;
    }
    return false;
  }

  /**
   * The nearest way within `maxD` (a reused object, or null).
   * @param {(w: Object) => boolean} [filter]
   */
  nearWay(x, y, maxD, filter) {
    let best = maxD * maxD;
    let hit = null;
    const o = this._near;
    for (const W of this.ways) {
      if (filter && !filter(W)) continue;
      const p = W.pts;
      let s = 0;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k];
        const ay = p[k + 1];
        const bx = p[k + 2];
        const by = p[k + 3];
        const dx = bx - ax;
        const dy = by - ay;
        const L2 = dx * dx + dy * dy;
        const L = Math.sqrt(L2);
        let t = L2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + dx * t;
        const qy = ay + dy * t;
        const d2 = (qx - x) ** 2 + (qy - y) ** 2;
        if (d2 < best) {
          best = d2;
          hit = W;
          o.tx = L > 0 ? dx / L : 1;
          o.ty = L > 0 ? dy / L : 0;
          o.px = qx;
          o.py = qy;
          o.s = s + L * t;
        }
        s += L;
      }
    }
    if (!hit) return null;
    o.way = hit;
    o.d = Math.sqrt(best);
    return o;
  }

  /** Era of the houses around a point: 'historic' | 'soviet' | 'modern'. */
  eraAt(x, y, r = 70) {
    let h = 0;
    let s = 0;
    let m = 0;
    const r2 = r * r;
    for (const B of this.builds) {
      const d2 = (B.cx - x) ** 2 + (B.cy - y) ** 2;
      if (d2 > r2) continue;
      const w = 1 / (1 + d2 / 400);
      if (B.era === 'soviet') s += w;
      else if (B.era === 'modern') m += w;
      else h += w;
    }
    if (s > h && s >= m) return 'soviet';
    if (m > h && m > s) return 'modern';
    return 'historic';
  }

  /**
   * The nearest building wall within `maxD` of a plan point.
   * @returns {{px: number, py: number, nx: number, ny: number, tx: number, ty: number, d: number}|null}
   */
  nearWall(x, y, maxD) {
    let best = maxD * maxD;
    let out = null;
    for (const B of this.builds) {
      if ((B.cx - x) ** 2 + (B.cy - y) ** 2 > 200 * 200) continue;
      const r = B.ring;
      const n = r.length >> 1;
      for (let k = 0; k < n; k++) {
        const q = (k + 1) % n;
        const ax = r[2 * k] / 100;
        const ay = r[2 * k + 1] / 100;
        const bx = r[2 * q] / 100;
        const by = r[2 * q + 1] / 100;
        const d2 = distSqSeg(x, y, ax, ay, bx, by);
        if (d2 >= best) continue;
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 0.5) continue;
        const tx = (bx - ax) / L;
        const ty = (by - ay) / L;
        let t = ((x - ax) * tx + (y - ay) * ty) / L;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        best = d2;
        // outer rings run counter-clockwise: the outside is on the right
        out = { px: ax + (bx - ax) * t, py: ay + (by - ay) * t, nx: ty, ny: -tx, tx, ty, d: Math.sqrt(d2) };
      }
    }
    return out;
  }
}

/** Point at distance s along a flat polyline (metres). */
function pointAt(pts, s) {
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const l = Math.hypot(pts[k + 2] - pts[k], pts[k + 3] - pts[k + 1]);
    if (s <= l || k + 4 >= pts.length) {
      const t = l > 0 ? Math.max(0, Math.min(1, s / l)) : 0;
      return [pts[k] + (pts[k + 2] - pts[k]) * t, pts[k + 1] + (pts[k + 3] - pts[k + 1]) * t, l > 0 ? (pts[k + 2] - pts[k]) / l : 1, l > 0 ? (pts[k + 3] - pts[k + 1]) / l : 0];
    }
    s -= l;
  }
  return [pts[0], pts[1], 1, 0];
}

/* -------------------------------------------------------------------------------------------- signs */

/**
 * A sign post with faces stacked from the top: `faces` = [[faceId, w, h, flags], ...]; the top face's upper
 * edge at `top`. The faces look along `yaw`.
 */
function signPost(out, x, y, yaw, faces, top, seed) {
  const f = [Math.sin(yaw), -Math.cos(yaw)]; // plan direction of the faces
  out.put(MODEL.sign_post, x, y, 0, yaw, 1, Math.max(0.75, (top + 0.12) / 3.3), 1, 0, 0, seed);
  let yTop = top;
  for (const [id, w, h, flags] of faces) {
    const hc = yTop - h / 2;
    const fx = x + f[0] * 0.045;
    const fy = y + f[1] * 0.045;
    out.face(id, fx, fy, hc, yaw, w, h, flags, seed);
    out.put(MODEL.sign_clamp, fx, fy, hc + h * 0.25, yaw, Math.min(1, w / 0.7), 1, 1, 0, 0, seed);
    if (h > 0.3) out.put(MODEL.sign_clamp, fx, fy, hc - h * 0.25, yaw, Math.min(1, w / 0.7), 1, 1, 0, 0, seed);
    yTop -= h + 0.04;
  }
  out.box(x, y, yaw, 0.05, 0.05, 0, 3.3);
}

/* ------------------------------------------------------------------------------------- the placement */

/**
 * @typedef {Object} PlaceOptions
 * @property {number} i @property {number} j tile indices
 * @property {number} [tileSize]
 * @property {number} [density] 0..1, share of the generated extras (road signs, urns, cabinets)
 * @property {Object} [special] the city's ground special (cityGround(...).ground): parade lines and plazas
 * @property {Array<{e: number, n: number, r: number, props: boolean|string[]}>} [zones] landmark clear zones
 * @property {{walls: Array}} [facade] facade zones of the tile (facade/zones.js), for the wheel guards
 * @property {TileMask} [mask]
 */

/**
 * Place the street furniture of one tile.
 * @param {Object} tile decoded Tile
 * @param {PlaceOptions} opts
 */
export function placeTile(tile, opts) {
  const C = new Context(tile, opts);
  const out = new Out();
  const props = (tile.props || []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  const byKind = new Map();
  for (const p of props) {
    let l = byKind.get(p.k);
    if (!l) byKind.set(p.k, (l = []));
    l.push(p);
  }
  const list = (k) => byKind.get(k) || [];
  const reserved = []; // [x, y, r] spots taken by posts (road signs keep away)

  const crossings = tileCrossings(tile, { tileSize: C.T, i: C.i, j: C.j, special: C.special });

  placeSignals(C, out, list('signal'), crossings, reserved);
  placeCrossingSigns(C, out, crossings, reserved);
  placeStops(C, out, list('stop'), reserved);
  placeRoadSigns(C, out, crossings, list('signal'), reserved);
  placeBenches(C, out, list('bench'), list('bin'));
  placeBins(C, out, list('bin'));
  placeBollards(C, out, list('bollard'));
  placeGuards(C, out, opts.facade);
  placeSmall(C, out, byKind);
  placeFountains(C, out, list('fountain'));
  placeMonuments(C, out, list('memorial'), 'memorial');
  placeMonuments(C, out, list('artwork'), 'artwork');
  placeSubways(C, out, list('subway'));

  return {
    inst: new Float32Array(out.inst),
    models: new Uint16Array(out.models),
    faces: new Float32Array(out.faces),
    heads: new Float32Array(out.heads),
    seats: new Float32Array(out.seats),
    segs: new Float32Array(out.segs),
    stops: out.stops,
    stats: { instances: out.models.length, faces: out.faces.length / STRIDE, heads: out.heads.length / HEAD_STRIDE, seats: out.seats.length / SEAT_STRIDE, solids: out.segs.length / 6, counts: out.counts },
  };
}

/* ------------------------------------------------------------------------------------------ signals */

function placeSignals(C, out, signals, crossings, reserved) {
  const posts = []; // {x, y, ped: boolean, k: index of the post instance, head: index of the vehicle head}
  const cabinets = [];
  for (const p of signals) {
    const x = p.x / 100;
    const y = p.y / 100;
    const seed = hashFloat('sig', C.key, p.x, p.y);
    const near = C.nearWay(x, y, 30, (W) => W.drive);
    let d = Number.isFinite(p.d) ? p.d : null;
    if (d === null && near) {
      // facing the nearest road: travel along it with the road on the left
      const bx = near.px - x;
      const by = near.py - y;
      // travel direction t with right normal (ty, -tx) pointing away from the road
      let tx = near.tx;
      let ty = near.ty;
      if (ty * -bx + -tx * -by < 0) {
        tx = -tx;
        ty = -ty;
      }
      d = ((Math.atan2(tx, ty) / DEG) + 360) % 360;
    }
    if (d === null) continue;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const t = dirOf(d);
    const f = [-t[0], -t[1]]; // the lights face oncoming traffic
    const rn = [t[1], -t[0]]; // right of the traffic: away from the road
    const yawF = yawFacing(f[0], f[1]);
    const tier = near ? near.way.tier : 'C';
    const width = near ? near.way.width : 7;
    const mast = (tier === 'A' || tier === 'B') && width >= 10 && seed < 0.7 && !near?.way.w.br;
    const headIdx = [];
    if (mast) {
      out.put(MODEL.sig_mast, x, y, 0, yawF, 1, 1, 1, 0, 0, seed);
      const L = Math.min(width * 0.55, 7.5);
      const ay = 6.35;
      const armYaw = yawAlong(-rn[0], -rn[1]);
      out.put(MODEL.sig_arm, x, y, ay, armYaw, L, 1, 1, 0, 0, seed);
      const n = width >= 14 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const s = k === 0 ? L - 0.5 : L * 0.45;
        const hx = x - rn[0] * s + f[0] * 0.08;
        const hy = y - rn[1] * s + f[1] * 0.08;
        headIdx.push(out.put(MODEL.sig_head, hx, hy, ay - 0.07 - 1.2 - 0.04, yawF, 1, 1, 1, 0, 0, seed));
      }
      // a repeater on the mast for the near lane
      headIdx.push(out.put(MODEL.sig_head_s, x + f[0] * 0.24, y + f[1] * 0.24, 2.5, yawF, 1, 1, 1, 0, 0, seed));
      out.box(x, y, 0, 0.14, 0.14, 0, 6.6);
    } else {
      const k = out.put(MODEL.sig_post, x, y, 0, yawF, 1, 1.03, 1, 0, 0, seed);
      headIdx.push(out.put(MODEL.sig_head, x + f[0] * 0.17, y + f[1] * 0.17, 2.4, yawF, 1, 1, 1, 0, 0, seed));
      posts.push({ x, y, k, head: headIdx[0], yaw: yawF, f });
      out.box(x, y, 0, 0.08, 0.08, 0, 3.6);
    }
    for (const h of headIdx) out.heads.push(h, x, -y, d, HEAD.VEHICLE);
    reserved.push([x, y, 2.5]);
    out.count('signal');

    // one controller cabinet per signalled junction (signals within 45 m share it)
    if (!cabinets.some((c) => (c[0] - x) ** 2 + (c[1] - y) ** 2 < 45 * 45)) {
      cabinets.push([x, y]);
      if (hashFloat('cab', C.key, p.x, p.y) < 0.8 * (0.5 + 0.5 * C.density)) {
        for (const back of [1.3, 1.9, 2.5]) {
          const cx = x + rn[0] * back - t[0] * 0.8;
          const cy = y + rn[1] * back - t[1] * 0.8;
          if (!C.mask.free(cx, cy, 0.45)) continue;
          const cy2 = yawFacing(-rn[0], -rn[1]);
          out.put(MODEL.sig_box, cx, cy, 0, cy2, 1, 1, 1, 0, 0, seed);
          out.box(cx, cy, cy2, 0.32, 0.2, 0, 1.45);
          out.count('cabinet');
          break;
        }
      }
    }
  }

  // pedestrian heads at both ends of every signalled crossing
  for (const c of crossings) {
    if (!c.sg || c.plaza) continue;
    const n = [c.ty, -c.tx];
    const half = c.wRoad / 2 + 0.7;
    const d = (Math.atan2(c.tx, c.ty) / DEG + 360) % 360;
    for (const side of [1, -1]) {
      const ex = c.x + n[0] * half * side;
      const ey = c.y + n[1] * half * side;
      if (ex < 0 || ey < 0 || ex >= C.T || ey >= C.T) continue;
      // the head looks across the road, to the people waiting at the other end
      const fx = -n[0] * side;
      const fy = -n[1] * side;
      const yaw = yawFacing(fx, fy);
      const seed = hashFloat('ped', C.key, c.p.x, c.p.y, side);
      let post = null;
      let best = 3.5 * 3.5;
      for (const P of posts) {
        const d2 = (P.x - ex) ** 2 + (P.y - ey) ** 2;
        if (d2 < best) {
          best = d2;
          post = P;
        }
      }
      let hx;
      let hy;
      if (post) {
        if (!post.ped) {
          // make room under the vehicle head: raise it and lengthen the post
          post.ped = true;
          out.inst[post.k * STRIDE + I.SY] = 1.125;
          out.inst[post.head * STRIDE + I.Y] = 2.75;
        }
        hx = post.x + fx * 0.17;
        hy = post.y + fy * 0.17;
      } else {
        const spot = C.mask.nudge(ex, ey, n[0] * side, n[1] * side, 0.15, 2.5);
        if (!spot) continue;
        out.put(MODEL.sig_post, spot[0], spot[1], 0, yaw, 1, 0.86, 1, 0, 0, seed);
        out.box(spot[0], spot[1], 0, 0.08, 0.08, 0, 3.1);
        posts.push({ x: spot[0], y: spot[1], k: -1, head: -1, ped: true });
        reserved.push([spot[0], spot[1], 2.5]);
        hx = spot[0] + fx * 0.17;
        hy = spot[1] + fy * 0.17;
      }
      const k = out.put(MODEL.sig_ped, hx, hy, 2.0, yaw, 1, 1, 1, 0, 0, seed);
      out.heads.push(k, ex, -ey, d, HEAD.PED);
      out.count('pedhead');
    }
  }
}

/* --------------------------------------------------------------------------------- crossing signs */

function placeCrossingSigns(C, out, crossings, reserved) {
  for (const c of crossings) {
    if (!c.way || c.plaza || c.way.br || c.way.tn) continue;
    if (c.sg && hashFloat('xs', C.key, c.p.x, c.p.y) > 0.5) continue;
    const n = [c.ty, -c.tx];
    for (const side of [1, -1]) {
      // the sign for the traffic that keeps this side on its right, at the near edge of the zebra
      const t = [c.tx * side, c.ty * side];
      const rn = [n[0] * side, n[1] * side];
      let x = c.x + rn[0] * (c.wRoad / 2 + 0.6) - t[0] * (c.zl / 2 + 0.3);
      let y = c.y + rn[1] * (c.wRoad / 2 + 0.6) - t[1] * (c.zl / 2 + 0.3);
      if (x < 0 || y < 0 || x >= C.T || y >= C.T) continue;
      if (C.zoned(x, y, 'props', 'sign')) continue;
      const spot = C.mask.nudge(x, y, rn[0], rn[1], 0.12, 2);
      if (!spot) continue;
      [x, y] = spot;
      if (reserved.some((r) => (r[0] - x) ** 2 + (r[1] - y) ** 2 < 1.5 * 1.5)) continue;
      const yaw = yawFacing(-t[0], -t[1]);
      signPost(out, x, y, yaw, [[FACE.CROSS, 0.7, 0.7, FACE_FLAG.BACKART]], 2.75, hashFloat('xs', C.key, c.p.x, side));
      reserved.push([x, y, 6]);
      out.count('crossingSign');
    }
  }
}

/* ------------------------------------------------------------------------------------- road signs */

const SIGN_MENU = {
  A: [
    [0.45, [FACE.NOSTOP, FACE.TOW]],
    [0.35, [FACE.PARKING, FACE.PAID]],
    [0.2, [FACE.MAIN]],
  ],
  B: [
    [0.5, [FACE.NOSTOP, FACE.TOW]],
    [0.3, [FACE.PARKING, FACE.PAID]],
    [0.2, [FACE.MAIN]],
  ],
  C: [
    [0.4, [FACE.NOSTOP]],
    [0.3, [FACE.PARKING, FACE.PAID]],
    [0.3, [FACE.MAIN]],
  ],
  D: [[1, [FACE.GIVEWAY]]],
};
/** Road signs along a street per 100 m of street by tier (street.md 10.9, minus the crossing pairs). */
const SIGNS_PER_100 = { A: 2.2, B: 2.6, C: 1.6, D: 0.3 };

function faceSize(id) {
  if (id === FACE.TOW || id === FACE.PAID) return [0.7, 0.35];
  if (id === FACE.GIVEWAY) return [0.9, 0.8];
  return [0.7, 0.7];
}

/**
 * A post that the width of the way put deep into the pavement goes back to the kerb, 0.4 m from it: in the middle
 * of a narrow pavement it stands in everybody's way. (No kerb within 3 m: a square, it stays.)
 */
function atKerb(mask, x, y, rn) {
  for (let s = 0.2; s <= 3; s += 0.2) {
    if (mask.free(x - rn[0] * s, y - rn[1] * s, 0.1)) continue;
    const back = s - 0.5;
    return back > 0.2 ? [x - rn[0] * back, y - rn[1] * back] : [x, y];
  }
  return [x, y];
}

function placeRoadSigns(C, out, crossings, signals, reserved) {
  const avoid = [];
  for (const c of crossings) avoid.push([c.x, c.y, 12]);
  for (const s of signals) avoid.push([s.x / 100, s.y / 100, 12]);
  const free = (x, y) => {
    for (const a of avoid) if ((a[0] - x) ** 2 + (a[1] - y) ** 2 < a[2] * a[2]) return false;
    for (const r of reserved) if ((r[0] - x) ** 2 + (r[1] - y) ** 2 < 8 * 8) return false;
    return true;
  };
  for (const W of C.ways) {
    const w = W.w;
    if (!W.drive || w.br || w.tn || W.tier === 'P') continue;
    const s0 = Number.isFinite(w.s0) ? w.s0 : 0;
    // one-way entry signs at the start of a one-way way
    if (w.ow && s0 === 0 && W.L > 12) {
      const [px, py, tx, ty] = pointAt(W.pts, 6);
      const rn = [ty, -tx];
      const x = px + rn[0] * (W.width / 2 + 0.6);
      const y = py + rn[1] * (W.width / 2 + 0.6);
      const spot = C.mask.free(x, y, 0.15) ? [x, y] : C.mask.nudge(x, y, rn[0], rn[1], 0.15, 2);
      if (spot && free(spot[0], spot[1]) && !C.zoned(spot[0], spot[1], 'props', 'sign')) {
        const id = w.ow > 0 ? FACE.ONEWAY : FACE.NOENTRY;
        signPost(out, spot[0], spot[1], yawFacing(-tx, -ty), [[id, 0.7, 0.7, 0]], 2.75, hashFloat('ow', w.id));
        reserved.push([spot[0], spot[1], 8]);
        out.count('roadSign');
      }
    }
    const per = (SIGNS_PER_100[W.tier] || 0) * C.density;
    if (per <= 0) continue;
    const step = 100 / per;
    const phase = hashFloat('rs', w.id) * step;
    // spots at s0 + s = phase + k * step along the whole OSM way
    let k = Math.ceil((s0 - phase) / step);
    for (;; k++) {
      const sAbs = phase + k * step;
      const s = sAbs - s0;
      if (s > W.L) break;
      if (s < 0) continue;
      const r = hashFloat('rs', w.id, k);
      const side = (k & 1) === 0 ? 1 : -1;
      if (w.ow && side < 0 && r < 0.5) continue; // one-way streets keep most signs on the right
      const [px, py, tx0, ty0] = pointAt(W.pts, s);
      const tx = tx0 * side;
      const ty = ty0 * side;
      const rn = [ty, -tx];
      let x = px + rn[0] * (W.width / 2 + 0.6);
      let y = py + rn[1] * (W.width / 2 + 0.6);
      if (x < 0 || y < 0 || x >= C.T || y >= C.T) continue;
      const spot = C.mask.free(x, y, 0.15) ? atKerb(C.mask, x, y, rn) : C.mask.nudge(x, y, rn[0], rn[1], 0.15, 1.5);
      if (!spot) continue;
      [x, y] = spot;
      if (!free(x, y) || C.zoned(x, y, 'props', 'sign')) continue;
      const menu = SIGN_MENU[W.tier] || SIGN_MENU.C;
      let pick = menu[0][1];
      let acc = 0;
      const u = hashFloat('rsk', w.id, k);
      for (const [p, ids] of menu) {
        acc += p;
        if (u < acc) {
          pick = ids;
          break;
        }
      }
      // no sign of paid parking where the bake says that nobody parks (Невский проспект): stopping is forbidden there
      const bay = side > 0 ? PARK.RIGHT | PARK.HALF_RIGHT : PARK.LEFT | PARK.HALF_LEFT;
      if (pick[0] === FACE.PARKING && w.pk & PARK.DECIDED && !(w.pk & bay)) pick = menu[0][1];
      const faces = pick.map((id) => {
        const [fw, fh] = faceSize(id);
        return [id, fw, fh, 0];
      });
      signPost(out, x, y, yawFacing(-tx, -ty), faces, 2.95, r);
      reserved.push([x, y, 8]);
      out.count('roadSign');
    }
  }
}

/* -------------------------------------------------------------------------------------------- stops */

function placeStops(C, out, stops, reserved) {
  let idx = 0;
  for (const p of stops) {
    const x0 = p.x / 100;
    const y0 = p.y / 100;
    if (C.mask.at(x0, y0) === GROUND.BUILDING) continue;
    const seed = hashFloat('stop', C.key, p.x, p.y);
    let d = Number.isFinite(p.d) ? p.d : null;
    const near = C.nearWay(x0, y0, 25, (W) => W.drive);
    if (d === null) {
      if (!near) continue;
      let tx = near.tx;
      let ty = near.ty;
      // keep the stop on the right of the traffic
      if (ty * (x0 - near.px) - tx * (y0 - near.py) < 0) {
        tx = -tx;
        ty = -ty;
      }
      d = (Math.atan2(tx, ty) / DEG + 360) % 360;
    }
    const t = dirOf(d);
    const rn = [t[1], -t[0]]; // away from the road
    // the kerb: walk towards the road until the roadway starts
    let kx = x0;
    let ky = y0;
    if (C.mask.at(x0, y0) === GROUND.LAND) {
      for (let s = 0; s <= 8; s += 0.25) {
        const qx = x0 - rn[0] * s;
        const qy = y0 - rn[1] * s;
        const g = C.mask.at(qx, qy);
        if (g === GROUND.ROAD) {
          kx = qx + rn[0] * 0.25;
          ky = qy + rn[1] * 0.25;
          break;
        }
        if (g !== GROUND.LAND && g !== GROUND.OUT) break;
      }
    }
    const tram = p.t === 'tram';
    const k = idx++;
    const stopRec = { k, x: 0, z: 0, t: p.t || 'bus', name: p.n || '', d, nameFace: -1, routeFaces: [] };

    // the shelter: open towards the road, its roof edge half a metre behind the kerb
    let shelter = null;
    if (p.sh) {
      for (const shift of [0, -2.5, 2.5, -5]) {
        for (const back of [1.6, 1.9, 2.3]) {
          const cx = kx + rn[0] * back + t[0] * shift;
          const cy = ky + rn[1] * back + t[1] * shift;
          let ok = true;
          for (const u of [-2.2, -1.1, 0, 1.1, 2.2]) {
            if (!C.mask.free(cx + t[0] * u, cy + t[1] * u, 0.7)) {
              ok = false;
              break;
            }
          }
          if (ok) {
            shelter = [cx, cy];
            break;
          }
        }
        if (shelter) break;
      }
    }
    const yawS = yawFacing(-rn[0], -rn[1]); // the open front towards the road
    if (shelter) {
      const [cx, cy] = shelter;
      const board = hashFloat('board', C.key, p.x, p.y) < 0.4;
      out.put(board ? MODEL.shelter_board : MODEL.shelter, cx, cy, 0, yawS, 1, 1, 1, 0, 0, seed);
      const at = (lx, lz) => {
        const o = localToPlan(yawS, lx, lz);
        return [cx + o[0], cy + o[1]];
      };
      // the name band along the roof edge
      let q = at(0, 1.116);
      stopRec.nameFace = out.face(TEXT_BASE + 2 * k, q[0], q[1], 2.52, yawS, 4.7, 0.24, 0, seed);
      // the city map inside and the posters of the light box (both sides)
      q = at(1.3, -0.835);
      out.face(FACE.MAP, q[0], q[1], 1.55, yawS, 0.9, 1.2, 0, seed);
      const poster = FACE.POSTER + Math.floor(hashFloat('poster', C.key, p.x, p.y) * POSTERS);
      q = at(-2.5 - 0.095, -0.13);
      out.face(poster, q[0], q[1], 1.15, yawS - Math.PI / 2, 1.25, 1.8, FACE_FLAG.LIT | FACE_FLAG.POSTER, seed);
      q = at(-2.5 + 0.095, -0.13);
      out.face(FACE.POSTER + ((poster - FACE.POSTER + 3) % POSTERS), q[0], q[1], 1.15, yawS + Math.PI / 2, 1.25, 1.8, FACE_FLAG.LIT | FACE_FLAG.POSTER, seed);
      // walls: the back, the light box end and the glass end
      let a = at(-2.5, -0.85);
      let b = at(2.5, -0.85);
      out.wall(a[0], a[1], b[0], b[1], 0, 2.6, 0.06);
      a = at(-2.5, -0.85);
      b = at(-2.5, 0.57);
      out.wall(a[0], a[1], b[0], b[1], 0, 2.6, 0.18);
      a = at(2.5, -0.85);
      b = at(2.5, 0.55);
      out.wall(a[0], a[1], b[0], b[1], 0, 2.6, 0.05);
      // seats on its bench
      const sq = at(0, -0.62);
      out.seats.push(sq[0], 0.47, -sq[1], yawS, 2.5);
      // a bin at the east end
      const bq = at(2.95, 0.2);
      if (C.mask.free(bq[0], bq[1], 0.25)) {
        out.put(MODEL.bin_u1, bq[0], bq[1], 0, yawS, 1, 1, 1, 0, 0, seed);
        out.box(bq[0], bq[1], yawS, 0.2, 0.2, 0, 0.85);
      }
      reserved.push([cx, cy, 4]);
      out.count('shelter');
    }

    // the stop sign at the head of the stop, 0.6 m behind the kerb
    let sx = kx + rn[0] * 0.6 + t[0] * 3.2;
    let sy = ky + rn[1] * 0.6 + t[1] * 3.2;
    if (!C.mask.free(sx, sy, 0.12)) {
      const s2 = C.mask.nudge(sx, sy, rn[0], rn[1], 0.12, 2);
      if (s2) [sx, sy] = s2;
      else {
        sx = x0;
        sy = y0;
      }
    }
    const yawP = yawFacing(-t[0], -t[1]);
    const fx = sx + Math.sin(yawP) * 0.045;
    const fy = sy - Math.cos(yawP) * 0.045;
    out.put(MODEL.sign_post, sx, sy, 0, yawP, 1, 1, 1, 0, 0, seed);
    out.box(sx, sy, 0, 0.05, 0.05, 0, 3.3);
    out.face(tram ? FACE.TRAM : FACE.BUS, fx, fy, 2.65, yawP, 0.7, 0.7, FACE_FLAG.BACKART, seed);
    out.put(MODEL.sign_clamp, fx, fy, 2.82, yawP, 1, 1, 1, 0, 0, seed);
    out.put(MODEL.sign_clamp, fx, fy, 2.48, yawP, 1, 1, 1, 0, 0, seed);
    // the white plate of the routes under it, on both sides
    stopRec.routeFaces.push(out.face(TEXT_BASE + 2 * k + 1, fx, fy, 2.02, yawP, 0.7, 0.5, 0, seed));
    const bx = sx - Math.sin(yawP) * 0.045;
    const by = sy + Math.cos(yawP) * 0.045;
    stopRec.routeFaces.push(out.face(TEXT_BASE + 2 * k + 1, bx, by, 2.02, yawP + Math.PI, 0.7, 0.5, 0, seed));
    if (!shelter) {
      // the name on a plate under the routes
      stopRec.nameFace = out.face(TEXT_BASE + 2 * k, fx, fy, 1.66, yawP, 0.7, 0.18, 0, seed);
    }
    out.put(MODEL.sign_clamp, fx, fy, 2.02, yawP, 1, 1, 1, 0, 0, seed);
    stopRec.x = sx;
    stopRec.z = -sy;
    out.stops.push(stopRec);
    reserved.push([sx, sy, 6]);
    out.count('stop');
  }
}

/* ------------------------------------------------------------------------------------------ benches */

/** Seat heights and lengths of the bench models. */
const BENCH = {
  [MODEL.bench_bn1]: [0.455, 2.7, 0.3],
  [MODEL.bench_bn2]: [0.42, 2.0, 0.3],
  [MODEL.bench_bn3]: [0.46, 3.0, 0.32],
  [MODEL.bench_bn5]: [0.45, 1.5, 0.28],
  [MODEL.bench_bn6]: [SOFA.seat, SOFA.L, SOFA.back],
};

function placeBenches(C, out, benches, bins) {
  const binSpots = bins.map((p) => [p.x / 100, p.y / 100]);
  const hedges = benches.length ? hedgeLines(C.tile) : [];
  const stood = [];
  for (const p of benches) {
    let x = p.x / 100;
    let y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('bench', C.key, p.x, p.y);
    const area = C.mask.areaAt(x, y);
    const era = C.eraAt(x, y);
    const near = C.nearWay(x, y, 30);
    const tierA = near && near.way.tier === 'A';
    let yaw;
    if (Number.isFinite(p.d)) {
      const f = dirOf(p.d);
      yaw = yawFacing(f[0], f[1]);
    } else if (near) {
      yaw = yawFacing(near.px - x || 1e-3, near.py - y);
    } else yaw = seed * TAU;
    const u = hashFloat('bench-kind', C.key, p.x, p.y);
    let model;
    let tint = 0;
    const garden = area === AREA.GARDEN || area === AREA.GRASS || area === AREA.CEMETERY;
    const yard = !near || (near.way.tier === 'D' && near.d > 6);
    if (area === AREA.PLAY || (yard && !garden && era !== 'historic')) model = MODEL.bench_bn5;
    else if (garden && era === 'historic') model = u < 0.85 ? MODEL.bench_bn1 : MODEL.bench_bn2;
    else if (garden) model = MODEL.bench_bn2;
    else if (area === AREA.PED || tierA) model = u < 0.7 ? MODEL.bench_bn1 : MODEL.bench_bn3;
    else if (era === 'soviet') model = u < 0.6 ? MODEL.bench_bn2 : MODEL.bench_bn5;
    else if (era === 'modern') model = u < 0.5 ? MODEL.bench_bn3 : MODEL.bench_bn2;
    else model = u < 0.6 ? MODEL.bench_bn1 : MODEL.bench_bn2;
    if (model === MODEL.bench_bn2) tint = seed < 0.55 ? TINTS.benchBrown : TINTS.benchGreen;
    else if (model === MODEL.bench_bn5) tint = [TINTS.benchGreen, TINTS.benchBlue, TINTS.benchBrown, TINTS.yellow][Math.floor(seed * 4)];
    // against a hedge: its back to the leaves, clear of them; the short bench where the long one has no room
    const sofa = hedges.length > 0 && C.special && sofaGarden(C.special.sofas, C.e0 + x, C.n0 + y);
    const by = benchByHedge(hedges, x, y, Math.sin(yaw), -Math.cos(yaw), [sofa ? SOFA.L : BENCH[model][1], BENCH[MODEL.bench_bn2][1]], stood);
    let scale = 1;
    if (by) {
      x = by.x;
      y = by.y;
      yaw = yawFacing(by.fx, by.fy);
      stood.push(...benchLine(x, y, by.fx, by.fy, by.L));
      if (sofa) {
        model = MODEL.bench_bn6;
        tint = 0;
        scale = by.L / SOFA.L;
      } else if (by.L < BENCH[model][1]) {
        model = MODEL.bench_bn2;
        tint = TINTS.benchGreen;
      }
    }
    const [seatH, L0, back] = BENCH[model];
    const L = L0 * scale;
    out.put(model, x, y, 0, yaw, scale, 1, 1, 0, tint, seed);
    out.seats.push(x, seatH, -y, yaw, L);
    out.box(x, y, yaw, L / 2, back, 0, 0.9);
    out.count('bench');
    // an urn at the end of some garden benches (street.md 10.2), unless a bin is mapped close
    if (garden && model !== MODEL.bench_bn5 && hashFloat('urn', C.key, p.x, p.y) < 0.5 * C.density) {
      if (binSpots.some((b) => (b[0] - x) ** 2 + (b[1] - y) ** 2 < 36)) continue;
      // at the bench's free end: not against a neighbouring bench of a row
      let ux = NaN;
      let uy = NaN;
      for (const side of [1, -1]) {
        const o = localToPlan(yaw, side * (L / 2 + 0.45), -0.05);
        const cx = x + o[0];
        const cy = y + o[1];
        if (!C.mask.free(cx, cy, 0.25)) continue;
        if (benches.some((q) => q !== p && (q.x / 100 - cx) ** 2 + (q.y / 100 - cy) ** 2 < 1.6 * 1.6)) continue;
        ux = cx;
        uy = cy;
        break;
      }
      if (!Number.isFinite(ux)) continue;
      const gild = era === 'historic' && hashFloat('gild', C.key, p.x) < 0.25;
      out.put(MODEL.bin_u2, ux, uy, 0, yaw, 1, 1, 1, 0, gild ? 0 : TINTS.ironBand, seed);
      out.box(ux, uy, 0, 0.22, 0.22, 0, 0.75);
      binSpots.push([ux, uy]);
      out.count('urn');
    }
  }
}

/* --------------------------------------------------------------------------------------------- bins */

function placeBins(C, out, bins) {
  const hedges = bins.length ? hedgeLines(C.tile) : [];
  for (const p of bins) {
    const [x, y] = clearOfBenches(out.seats, ...clearOfHedge(hedges, p.x / 100, p.y / 100, 0.32), 0.3);
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('bin', C.key, p.x, p.y);
    const area = C.mask.areaAt(x, y);
    const era = C.eraAt(x, y);
    const near = C.nearWay(x, y, 25, (W) => W.drive);
    const tier = near ? near.way.tier : 'D';
    const garden = area === AREA.GARDEN || area === AREA.GRASS || area === AREA.CEMETERY;
    let model = MODEL.bin_u1;
    let tint = 0;
    if ((garden && era === 'historic') || tier === 'A') {
      model = MODEL.bin_u2;
      const gild = tier === 'A' ? seed < 0.25 : seed < 0.1;
      tint = gild ? 0 : TINTS.ironBand;
    } else if (era === 'soviet' || tier === 'D') {
      if (seed < 0.45) {
        model = MODEL.bin_u3;
        tint = [TINTS.concrete, TINTS.concreteLight, TINTS.concreteDark][Math.floor(seed * 6.6) % 3];
      } else model = seed < 0.6 ? MODEL.bin_u1h : MODEL.bin_u1;
    } else model = seed < 0.3 ? MODEL.bin_u1h : MODEL.bin_u1;
    out.put(model, x, y, 0, seed * TAU, 1, 1, 1, 0, tint, seed);
    out.box(x, y, 0, 0.22, 0.22, 0, 0.85);
    out.count('bin');
  }
}

/* ----------------------------------------------------------------------------------------- bollards */

function placeBollards(C, out, bollards) {
  for (const p of bollards) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('bol', C.key, p.x, p.y);
    const near = C.nearWay(x, y, 15, (W) => W.drive);
    const tier = near ? near.way.tier : 'D';
    // a row of bollards keeps one model: decide by the 6 m cell
    const cell = hashFloat('bolrow', C.key, Math.floor(x / 6), Math.floor(y / 6));
    if (tier === 'A' || tier === 'B') {
      out.put(MODEL.bollard_k2, x, y, 0, 0, 1, 1, 1, 0, 0, seed);
      out.box(x, y, 0, 0.08, 0.08, 0, 0.9);
    } else {
      const tint = cell < 0.5 ? TINTS.grey : cell < 0.8 ? TINTS.white : TINTS.yellow;
      out.put(MODEL.bollard_k3, x, y, 0, seed * TAU, 1, 1, 1, 0, tint, seed);
      out.box(x, y, 0, 0.22, 0.22, 0, 0.32);
    }
    out.count('bollard');
  }
}

/* ------------------------------------------------------------------------------------- wheel guards */

/** Share of carriage arches with wheel guards by tier (street.md 10.3). */
const GUARD_P = { A: 1, B: 0.6, C: 0.5, D: 0.5, P: 0.5 };

function placeGuards(C, out, facade) {
  if (!facade || !facade.walls) return;
  for (const w of facade.walls) {
    if (w.kind !== 'street' && w.kind !== 'court') continue;
    if (!w.ground || !w.ground.length) continue;
    if (w.base > 0.6) continue; // a raised volume: no arch on the ground
    for (const o of w.ground) {
      if (o.type !== 'arch' || o.u1 - o.u0 < 2.0) continue;
      const mx = w.a[0] + w.dir[0] * (o.u0 + o.u1) * 0.5;
      const my = w.a[1] + w.dir[1] * (o.u0 + o.u1) * 0.5;
      if (mx < 0 || my < 0 || mx >= C.T || my >= C.T) continue;
      if (C.zoned(mx, my, 'props', 'bollard')) continue;
      let tier = 'D';
      if (w.kind === 'street') {
        const near = C.nearWay(mx, my, 40, (W) => W.drive);
        if (near) tier = near.way.tier;
      }
      const u = hashFloat('guard', w.bid, Math.round(o.u0 * 10), w.kind);
      if (u >= (GUARD_P[tier] || 0.5)) continue;
      const iron = hashFloat('guard-mat', w.bid) < 0.45;
      const yaw = yawFacing(w.normal[0], w.normal[1]);
      for (const uu of [o.u0 + 0.1, o.u1 - 0.1]) {
        const dep = (w.depthAt ? w.depthAt(uu) : 0) + 0.16;
        const x = w.a[0] + w.dir[0] * uu + w.normal[0] * dep;
        const y = w.a[1] + w.dir[1] * uu + w.normal[1] * dep;
        if (C.mask.at(x, y) === GROUND.WATER) continue;
        const seed = hashFloat('guard', w.bid, Math.round(uu * 10));
        const lean = (seed - 0.5) * 0.06;
        if (iron) out.put(MODEL.guard_iron, x, y, 0, yaw, 1, 1, 1, lean, 0, seed);
        else out.put(MODEL.guard_granite, x, y, 0, yaw, 1, 0.95 + seed * 0.1, 1, lean, seed < 0.5 ? TINTS.graniteGrey : TINTS.granitePink2, seed);
        out.box(x, y, yaw, 0.15, 0.15, 0, 0.9);
        out.count('guard');
      }
    }
  }
}

/* ------------------------------------------------------------------------------------------- metro */

/**
 * Underpass stairs for the metro entrances that stand free of the houses (street.md 10.5). Entrances within
 * 14 m of a street wall are vestibules in the ground floor: the signage system marks those. The well lies along
 * the nearest street, its deep end at the entrance point (where the signage system puts the `М` pole), on free
 * pavement; one per 14 m.
 */
function placeSubways(C, out, subways) {
  const placed = [];
  for (const p of subways) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (placed.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < 14 * 14)) continue;
    if (C.zoned(x, y, 'props', 'subway') || C.zoned(x, y, 'props', 'metro')) continue;
    if (C.nearWall(x, y, 14)) continue;
    const near = C.nearWay(x, y, 40);
    const tx = near ? near.tx : 1;
    const ty = near ? near.ty : 0;
    const dirs = [
      [tx, ty],
      [-tx, -ty],
      [ty, -tx],
      [-ty, tx],
    ];
    const u = hashFloat('subway', C.key, p.x, p.y);
    if (u < 0.5) [dirs[0], dirs[1]] = [dirs[1], dirs[0]];
    for (const [dx, dy] of dirs) {
      let ok = true;
      for (const s of [1.2, 3.5, 6, 8.5, 11]) {
        if (!C.mask.free(x + dx * s, y + dy * s, 2.6)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const yaw = yawFacing(dx, dy);
      out.put(MODEL.subway_stair, x, y, 0, yaw, 1, 1, 1, 0, u < 0.7 ? TINTS.graniteGrey : TINTS.granitePink, u);
      const [ox, oy] = localToPlan(yaw, 0, 6.1);
      out.box(x + ox, y + oy, yaw, 2.68, 5.85, 0, 1.25);
      placed.push([x, y]);
      out.count('subway');
      break;
    }
  }
}

/* --------------------------------------------------------------------- hydrants, post, flags, clocks... */

function placeSmall(C, out, byKind) {
  const list = (k) => byKind.get(k) || [];
  for (const p of list('hydrant')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    out.put(MODEL.hydrant, x, y, 0, hashFloat('hyd', p.x, p.y) * TAU);
    out.count('hydrant');
  }

  for (const p of list('postbox')) {
    const x = p.x / 100;
    const y = p.y / 100;
    const seed = hashFloat('post', C.key, p.x, p.y);
    const wall = C.nearWall(x, y, 1.6);
    if (wall) {
      const px = wall.px + wall.nx * 0.16;
      const py = wall.py + wall.ny * 0.16;
      const yaw = yawFacing(wall.nx, wall.ny);
      out.put(MODEL.postbox_wall, px, py, 0, yaw, 1, 1, 1, 0, 0, seed);
      const q = localToPlan(yaw, 0, 0.146);
      out.face(FACE.POST, px + q[0], py + q[1], 1.25, yaw, 0.32, 0.13, 0, seed);
    } else {
      if (C.mask.at(x, y) === GROUND.BUILDING) continue;
      const near = C.nearWay(x, y, 30);
      const yaw = near ? yawFacing(near.px - x || 1e-3, near.py - y) : seed * TAU;
      out.put(MODEL.postbox_post, x, y, 0, yaw, 1, 1, 1, 0, 0, seed);
      const q = localToPlan(yaw, 0, 0.136);
      out.face(FACE.POST, x + q[0], y + q[1], 1.2, yaw, 0.32, 0.13, 0, seed);
      out.box(x, y, yaw, 0.22, 0.14, 0, 1.5);
    }
    out.count('postbox');
  }

  for (const p of list('flagpole')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('flag', C.key, p.x, p.y);
    const s = 0.85 + seed * 0.3;
    out.put(MODEL.flagpole, x, y, 0, 0, 1, s, 1, 0, 0, seed);
    out.put(MODEL.flag, x, y, 9.85 * s - 1.0, 0, 1, 1, 1, 0, 0, seed);
    out.box(x, y, 0, 0.1, 0.1, 0, 10 * s);
    out.count('flagpole');
  }

  for (const p of list('adcolumn')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('adc', C.key, p.x, p.y);
    const near = C.nearWay(x, y, 30);
    const yaw = near ? yawFacing(near.px - x || 1e-3, near.py - y) : seed * TAU;
    out.put(MODEL.adcolumn, x, y, 0, yaw, 1, 1, 1, 0, 0, seed);
    for (let k = 0; k < 3; k++) {
      const a = yaw + (k * TAU) / 3;
      const q = localToPlan(a, 0, ADCOLUMN_APOTHEM + 0.005);
      const id = FACE.POSTER + Math.floor(hashFloat('adc-p', C.key, p.x, k) * POSTERS);
      out.face(id, x + q[0], y + q[1], 1.96, a, 1.4, 3.0, FACE_FLAG.LIT | FACE_FLAG.POSTER, seed);
    }
    out.box(x, y, 0, 0.55, 0.55, 0, 3.9);
    out.count('adcolumn');
  }

  for (const p of list('billboard')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    if (C.eraAt(x, y) === 'historic' && C.onParade(x, y)) continue;
    const seed = hashFloat('bb', C.key, p.x, p.y);
    let yaw;
    if (Number.isFinite(p.d)) {
      const f = dirOf(p.d);
      yaw = yawFacing(f[0], f[1]);
    } else {
      const near = C.nearWay(x, y, 40, (W) => W.drive);
      yaw = near ? yawFacing(near.px - x || 1e-3, near.py - y) : seed * TAU;
    }
    out.put(MODEL.billboard, x, y, 0, yaw, 1, 1, 1, 0, 0, seed);
    for (const side of [1, -1]) {
      const a = side > 0 ? yaw : yaw + Math.PI;
      const q = localToPlan(yaw, 0, 0.155 * side);
      const id = FACE.POSTER + Math.floor(hashFloat('bb-p', C.key, p.x, side) * POSTERS);
      out.face(id, x + q[0], y + q[1], 6.05, a, 6.0, 3.0, FACE_FLAG.LIT | FACE_FLAG.POSTER, seed);
    }
    out.box(x, y, yaw, 0.26, 0.26, 0, 4.5);
    out.count('billboard');
  }

  for (const p of list('clock')) {
    const x = p.x / 100;
    const y = p.y / 100;
    const seed = hashFloat('clock', C.key, p.x, p.y);
    const wall = p.t === 'wall' ? C.nearWall(x, y, 3) : null;
    let yaw;
    let px = x;
    let py = y;
    let yc;
    if (wall) {
      px = wall.px + wall.nx * 0.7;
      py = wall.py + wall.ny * 0.7;
      yaw = yawAlong(wall.nx, wall.ny); // model +x is the outward normal
      out.put(MODEL.clock_wall, px, py, 0, yaw, 1, 1, 1, 0, 0, seed);
      yc = 4.0;
    } else {
      if (C.mask.at(x, y) === GROUND.BUILDING) continue;
      const near = C.nearWay(x, y, 40);
      yaw = near ? yawFacing(near.tx, near.ty) : seed * TAU;
      out.put(MODEL.clock_post, x, y, 0, yaw, 1, 1, 1, 0, 0, seed);
      out.box(x, y, 0, 0.18, 0.18, 0, 4.0);
      yc = 4.45;
    }
    for (const side of [1, -1]) {
      const q = localToPlan(yaw, 0, 0.106 * side);
      out.face(FACE.DIAL, px + q[0], py + q[1], yc, side > 0 ? yaw : yaw + Math.PI, 0.86, 0.86, FACE_FLAG.LIT, seed);
    }
    out.count('clock');
  }

  for (const p of list('bikeparking')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (!C.mask.free(x, y, 0.3)) continue;
    const near = C.nearWay(x, y, 30);
    const yaw = near ? yawAlong(near.tx, near.ty) : hashFloat('bike', p.x, p.y) * TAU;
    out.put(MODEL.bike_rack, x, y, 0, yaw, 1, 1, 1, 0, 0, hashFloat('bike', C.key, p.x, p.y));
    out.count('bikeparking');
  }

  for (const p of list('planter')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('planter', C.key, p.x, p.y);
    const tint = [TINTS.concrete, TINTS.graphite, TINTS.terracotta, TINTS.concreteLight][Math.floor(seed * 4)];
    out.put(MODEL.planter, x, y, 0, seed * TAU, 1, 1, 1, 0, tint, seed);
    out.box(x, y, 0, 0.5, 0.5, 0, 0.5);
    out.count('planter');
  }

  for (const p of list('block')) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const seed = hashFloat('block', C.key, p.x, p.y);
    const near = C.nearWay(x, y, 20);
    const yaw = (near ? yawAlong(near.tx, near.ty) : 0) + (seed - 0.5) * 0.3;
    const tint = [TINTS.concrete, TINTS.concreteDark, TINTS.concreteLight][Math.floor(seed * 3)];
    out.put(MODEL.block, x, y, 0, yaw, 1, 1, 1, 0, tint, seed);
    out.box(x, y, yaw, 0.6, 0.3, 0, 0.6);
    out.count('block');
  }

  for (const p of list('liftgate')) {
    const x = p.x / 100;
    const y = p.y / 100;
    const seed = hashFloat('lift', C.key, p.x, p.y);
    const d = Number.isFinite(p.d) ? p.d : 0;
    const t = dirOf(d);
    const n = [t[1], -t[0]];
    const w = Math.max(2.5, Math.min(7, (p.w > 0 ? p.w : 3.5) + 0.2));
    // the post beside the way, the boom across it
    let side = hashFloat('lift-side', C.key, p.x) < 0.5 ? 1 : -1;
    let px = x + n[0] * side * (w / 2 + 0.3);
    let py = y + n[1] * side * (w / 2 + 0.3);
    if (C.mask.at(px, py) === GROUND.BUILDING) {
      side = -side;
      px = x + n[0] * side * (w / 2 + 0.3);
      py = y + n[1] * side * (w / 2 + 0.3);
    }
    if (C.mask.at(px, py) === GROUND.BUILDING) continue;
    const yawArm = yawAlong(-n[0] * side, -n[1] * side);
    out.put(MODEL.lift_post, px, py, 0, yawArm, 1, 1, 1, 0, 0, seed);
    out.put(MODEL.lift_arm, px - n[0] * side * 0.2, py - n[1] * side * 0.2, 0.88, yawArm, w + 0.2, 1, 1, 0, 0, seed);
    out.box(px, py, 0, 0.16, 0.16, 0, 1.0);
    out.count('liftgate');
  }
}

/* ---------------------------------------------------------------------------------------- fountains */

function placeFountains(C, out, fountains) {
  for (const p of fountains) {
    const x = p.x / 100;
    const y = p.y / 100;
    const g = C.mask.at(x, y);
    if (g === GROUND.BUILDING || g === GROUND.WATER) continue;
    const seed = hashFloat('fount', C.key, p.x, p.y);
    const r = Math.max(1.2, Math.min(18, p.r > 0 ? p.r : 2.5));
    const tint = seed < 0.5 ? TINTS.graniteGrey : seed < 0.8 ? TINTS.granitePink : TINTS.concrete;
    // the rim in blocks of about 1.2 m, counter-clockwise (the water on the left, the model's -z)
    const n = Math.max(10, Math.min(72, Math.round((TAU * r) / 1.2)));
    const a0 = seed * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU;
      const b = a0 + ((k + 1) / n) * TAU;
      const ax = x + Math.cos(a) * r;
      const ay = y + Math.sin(a) * r;
      const bx = x + Math.cos(b) * r;
      const by = y + Math.sin(b) * r;
      const L = Math.hypot(bx - ax, by - ay);
      out.put(MODEL.fount_rim, ax, ay, 0, yawAlong((bx - ax) / L, (by - ay) / L), L * 1.01, 1, 1, 0, tint, seed);
    }
    out.put(MODEL.fount_floor, x, y, 0, 0, r - 0.2, 1, r - 0.2, 0, 0, seed);
    out.put(MODEL.water_disc, x, y, 0.34, 0, r - 0.22, 1, r - 0.22, 0, 0, seed);
    const big = r >= 2.2;
    if (big) {
      const s = r >= 5 ? 1.35 : 1;
      out.put(MODEL.fount_bowl, x, y, 0, seed * TAU, s, s, s, 0, tint, seed);
      out.box(x, y, 0, 0.5 * s, 0.5 * s, 0, 1.4 * s);
      const H = Math.max(1.2, Math.min(4.5, r * 0.55));
      out.put(MODEL.water_jet, x, y, 1.6 * s, 0, Math.min(r * 0.3, H * 0.5), H, Math.min(r * 0.3, H * 0.5), 0, 0, seed, 1);
    } else {
      const H = Math.max(0.6, r * 0.5);
      out.put(MODEL.water_jet, x, y, 0.3, 0, r * 0.35, H, r * 0.35, 0, 0, seed, 1);
    }
    if (r >= 6) {
      const m = Math.min(16, Math.round(r * 1.2));
      for (let k = 0; k < m; k++) {
        const a = a0 + (k / m) * TAU;
        const jx = x + Math.cos(a) * r * 0.62;
        const jy = y + Math.sin(a) * r * 0.62;
        out.put(MODEL.water_jet, jx, jy, 0.3, 0, 0.5, 1.4, 0.5, 0, 0, hashFloat(seed, k), 1);
      }
    }
    out.count('fountain');
  }
}

/* --------------------------------------------------------------------------- memorials and artworks */

const SKIP_TYPES = new Set(['plaque', 'mural', 'graffiti', 'mosaic', 'painting', 'relief', 'tilework', 'street_art', 'pavement_plaque', 'blue_plaque', 'stolperstein', 'wall_painting', 'inscription', 'ghost_bike', 'tile', 'bench']);

/** Lions, sphinxes and griffins by name: the famous ones are landmark models, and no other may turn into a man on a pedestal. */
const BEASTS = /^(\S+[ -])?(лев|львы|сфинксы?|грифоны?)$/i;

function placeMonuments(C, out, list, kind) {
  for (const p of list) {
    const x = p.x / 100;
    const y = p.y / 100;
    if (C.mask.at(x, y) === GROUND.BUILDING) continue;
    const t = typeof p.t === 'string' ? p.t.toLowerCase() : '';
    if (SKIP_TYPES.has(t)) continue;
    if (typeof p.n === 'string' && BEASTS.test(p.n)) continue;
    const seed = hashFloat(kind, C.key, p.x, p.y);
    const wall = C.nearWall(x, y, 2.2);
    if (!t && wall) continue; // untyped against a wall: a plaque or a mural
    const near = C.nearWay(x, y, 50);
    let yaw = near ? yawFacing(near.px - x || 1e-3, near.py - y) : seed * TAU;
    if (wall && wall.d < 2.2) yaw = yawFacing(wall.nx, wall.ny);
    const pink = seed < 0.4;
    const tint = pink ? (seed < 0.2 ? TINTS.granitePink : TINTS.granitePink2) : seed < 0.7 ? TINTS.graniteGrey : TINTS.graniteGrey2;
    const s = 0.95 + hashFloat('mon-s', C.key, p.x) * 0.15;
    let r = 0.6;
    let h = 2;
    if (t === 'bust') {
      out.put(MODEL.herm, x, y, 0, yaw, s, s, s, 0, tint, seed);
      out.put(MODEL.bust, x, y, 1.75 * s, yaw, s, s, s, 0, 0, seed);
      r = 0.35 * s;
      h = 2.5;
    } else if (t === 'stele' || t === 'memorial' || t === 'war_memorial' || (t === 'monument' && seed > 0.7) || (!t && kind === 'memorial')) {
      out.put(MODEL.stele, x, y, 0, yaw, s, s, s, 0, tint, seed);
      r = 0.5;
      h = 2.6;
    } else if (t === 'obelisk' || t === 'column') {
      out.put(MODEL.obelisk, x, y, 0, yaw, s, s, s, 0, pink ? TINTS.granitePink : TINTS.graniteGrey, seed);
      r = 0.6;
      h = 4;
    } else if (t === 'stone' || t === 'boulder' || t === 'rock') {
      out.put(MODEL.boulder, x, y, 0, yaw, s, s, s, 0, seed < 0.5 ? TINTS.graniteDark : TINTS.granitePink2, seed);
      r = 0.6;
      h = 0.9;
    } else if (t === 'cross') {
      out.put(MODEL.cross, x, y, 0, yaw, s, s, s, 0, tint, seed);
      r = 0.3;
      h = 1.9;
    } else if (t === 'vase' || t === 'installation' || t === 'architecture' || t === 'urn' || (!t && seed < 0.5)) {
      out.put(MODEL.vase, x, y, 0, yaw, s, s, s, 0, tint, seed);
      r = 0.45;
      h = 1.8;
    } else {
      // statue, sculpture, monument and the untyped rest: a figure on a pedestal
      out.put(MODEL.pedestal, x, y, 0, yaw, s, s, s, 0, tint, seed);
      out.put(MODEL.statue, x, y, 1.55 * s, yaw, s * 1.05, s * 1.05, s * 1.05, 0, 0, seed);
      r = 0.75 * s;
      h = 3.6;
    }
    out.box(x, y, yaw, r, r, 0, h);
    out.count(kind);
  }
}
