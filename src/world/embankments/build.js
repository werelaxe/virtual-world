/**
 * Embankment builder for one tile (DOM-free: runs in a worker and in the unit tests).
 *
 * Along every bank of the tile (shore.js) it decides the treatment (rules.js) and builds
 * - one mesh: battered granite wall faces with a crown stone, the solid parapet of the Neva with its piers,
 *   grass banks, the low granite course of the garden banks, descents to the water;
 * - instance lists for the railing kit (patterns.js): iron bays and granite pedestals, mooring rings;
 * - collision segments along parapets and railings, unbroken round every corner, and the walkable triangles of the
 *   descents.
 *
 * A bank is cut exactly where the decks of the bridges begin and end (bridges/edges.js): where a deck lies level with
 * it there is the way onto the bridge and no railing, and the railing of the bridge takes over at that very corner.
 *
 * Mesh layout: `position` Float32 x3 (tile-local metres: x east, y up, z south), `normal` Int8 x3,
 * `color` Uint8 x3 (linear), `aEmb` Float32 x3: x = metres along the bank (block pattern), y = KIND of
 * patterns.js, z = a random number per piece.
 */
import { MeshBuf } from '../geom/meshbuf.js';
import { buildPolyGrid, classify, buildItemGrid } from '../geom/grid.js';
import { hashFloat } from '../../core/rng.js';
import { shoreSegments, chainRuns, simplifyLine, offsetLine, splitAtCorners, divideLine, bayCount, lineLength, pointAt } from './shore.js';
import { closeNotches, deckPlans, cutAtDecks, onDeck, DROP } from '../bridges/edges.js';
import { classifyBank, isBeach, WALL, RAIL, POST, RAILINGS, WALLS, SLOPE_RUN, SLOPE_MAX_WIDTH, IRON_COLOR, IRON_GRI_COLOR, ownCorners } from './rules.js';
import { KIND } from './patterns.js';
import { theCity } from '../../cities/index.js';
import { cut as cutOnLattice, fieldOf, STEP } from '../relief/field.js';

/** Depth of the river bed below the water (the same as terrain.js). */
const BED_DEPTH = 1.4;
/** Floats per railing bay: x0, y0, z0, x1, y1, z1, RAIL type, colour (0xRRGGBB). */
export const BAY_STRIDE = 8;
/** Floats per pedestal: x, y, z, dirX, dirZ (unit, along the railing), POST type, colour, scale. */
export const POST_STRIDE = 8;

const LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  aEmb: [Float32Array, 3],
};

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** sRGB hex -> linear bytes. */
export function lin(hex) {
  return [
    Math.round(toLinear(((hex >> 16) & 255) / 255) * 255),
    Math.round(toLinear(((hex >> 8) & 255) / 255) * 255),
    Math.round(toLinear((hex & 255) / 255) * 255),
  ];
}

// the stone of small waters and of the great river: the city's (`banks.stone`), set when a tile is begun
let C_CANAL = null;
let C_NEVA = null;
const C_GRASS = lin(0x5d7240);
const C_SAND = lin(0xb9a783);
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));

/** Mesh writer in tile-local world coordinates. */
export class Stone {
  constructor() {
    this.mb = new MeshBuf(LAYOUT, 4096);
  }

  /** One vertex. */
  v(x, y, z, nx, ny, nz, c, u, kind, rnd) {
    const mb = this.mb;
    const i = mb.vertex();
    const a = mb.a;
    a.position[i * 3] = x;
    a.position[i * 3 + 1] = y;
    a.position[i * 3 + 2] = z;
    a.normal[i * 3] = q8(nx);
    a.normal[i * 3 + 1] = q8(ny);
    a.normal[i * 3 + 2] = q8(nz);
    a.color[i * 3] = c[0];
    a.color[i * 3 + 1] = c[1];
    a.color[i * 3 + 2] = c[2];
    a.aEmb[i * 3] = u;
    a.aEmb[i * 3 + 1] = kind;
    a.aEmb[i * 3 + 2] = rnd;
    return i;
  }

  /**
   * A quad a-b-c-d (world points as [x, y, z]) wound so that it faces the hint direction.
   * `ua`, `ub`: the pattern coordinate at a/d and at b/c.
   */
  quad(a, b, c, d, hx, hy, hz, col, ua, ub, kind, rnd) {
    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = d[0] - a[0];
    const e2y = d[1] - a[1];
    const e2z = d[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    let l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) {
      // degenerate at a: take the normal at c
      const f1x = d[0] - c[0];
      const f1y = d[1] - c[1];
      const f1z = d[2] - c[2];
      const f2x = b[0] - c[0];
      const f2y = b[1] - c[1];
      const f2z = b[2] - c[2];
      nx = f1y * f2z - f1z * f2y;
      ny = f1z * f2x - f1x * f2z;
      nz = f1x * f2y - f1y * f2x;
      l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) return;
    }
    nx /= l;
    ny /= l;
    nz /= l;
    const flip = nx * hx + ny * hy + nz * hz < 0;
    if (flip) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const i0 = this.v(a[0], a[1], a[2], nx, ny, nz, col, ua, kind, rnd);
    const i1 = this.v(b[0], b[1], b[2], nx, ny, nz, col, ub, kind, rnd);
    const i2 = this.v(c[0], c[1], c[2], nx, ny, nz, col, ub, kind, rnd);
    const i3 = this.v(d[0], d[1], d[2], nx, ny, nz, col, ua, kind, rnd);
    if (flip) this.mb.quad(i0, i3, i2, i1);
    else this.mb.quad(i0, i1, i2, i3);
  }

  /**
   * A strip between two lines that follow one base polyline (flat x, y in tile metres, y north):
   * line A at heights `ya`, line B at heights `yb` (numbers, or arrays per vertex).
   * `hint`: 1 faces the right-hand side of the base (the water), -1 the left, 2 up, -2 down.
   */
  strip(A, ya, B, yb, hint, col, kind, rnd, u0 = 0, first = 0, last = (A.length >> 1) - 1) {
    let u = u0;
    for (let k = first; k < last; k++) {
      const dx = A[2 * k + 2] - A[2 * k];
      const dy = A[2 * k + 3] - A[2 * k + 1];
      const l = Math.hypot(dx, dy);
      const ya0 = typeof ya === 'number' ? ya : ya[k];
      const ya1 = typeof ya === 'number' ? ya : ya[k + 1];
      const yb0 = typeof yb === 'number' ? yb : yb[k];
      const yb1 = typeof yb === 'number' ? yb : yb[k + 1];
      let hx = 0;
      let hy = 0;
      let hz = 0;
      if (hint === 2) hy = 1;
      else if (hint === -2) hy = -1;
      else {
        // right-hand side of the direction (dx, dy) in plan is world (dy, dx)
        hx = (dy / (l || 1)) * hint;
        hz = (dx / (l || 1)) * hint;
      }
      this.quad(
        [A[2 * k], ya0, -A[2 * k + 1]],
        [A[2 * k + 2], ya1, -A[2 * k + 3]],
        [B[2 * k + 2], yb1, -B[2 * k + 3]],
        [B[2 * k], yb0, -B[2 * k + 1]],
        hx,
        hy,
        hz,
        col,
        u,
        u + l,
        kind,
        rnd,
      );
      u += l;
    }
    return u;
  }

  /**
   * A box standing on a plan rectangle given by its centre, unit direction (dx, dy in plan) and half sizes
   * along and across; from `y0` to `y1`; `t` insets the top.
   */
  block(cx, cy, dx, dy, ha, hc, y0, y1, col, kind, rnd, t = 0, top = true) {
    const px = dy; // right-hand side
    const py = -dx;
    const corner = (a, c, y, inset) => [cx + dx * (a - Math.sign(a) * inset) + px * (c - Math.sign(c) * inset), y, -(cy + dy * (a - Math.sign(a) * inset) + py * (c - Math.sign(c) * inset))];
    const b = [corner(-ha, hc, y0, 0), corner(ha, hc, y0, 0), corner(ha, -hc, y0, 0), corner(-ha, -hc, y0, 0)];
    const tp = [corner(-ha, hc, y1, t), corner(ha, hc, y1, t), corner(ha, -hc, y1, t), corner(-ha, -hc, y1, t)];
    const dirs = [
      [px, py],
      [dx, dy],
      [-px, -py],
      [-dx, -dy],
    ];
    for (let f = 0; f < 4; f++) {
      const g = (f + 1) % 4;
      const w = f % 2 === 0 ? 2 * ha : 2 * hc;
      this.quad(b[f], b[g], tp[g], tp[f], dirs[f][0], 0.01, -dirs[f][1], col, 0, w, kind, rnd);
    }
    if (top) this.quad(tp[0], tp[1], tp[2], tp[3], 0, 1, 0, col, 0, 2 * ha, kind, rnd);
  }

  finish() {
    return this.mb.finish();
  }
}

function distToLines(px, py, lines) {
  let best = Infinity;
  for (const pl of lines) {
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k];
      const ay = pl[k + 1];
      const dx = pl[k + 2] - ax;
      const dy = pl[k + 3] - ay;
      const l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
      const d = Math.hypot(px - ax - dx * t, py - ay - dy * t);
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * @typedef {Object} Stretch a piece of a bank with one treatment
 * @property {number[]} pts flat x, y (tile metres, water on the right)
 * @property {number} top height of the wall top
 * @property {number} wall WALL @property {number} rail RAIL @property {boolean} parapet
 * @property {boolean} covered a bridge deck lies level with it: the way onto the bridge, without a railing
 * @property {boolean} under a bridge deck lies over it, but higher than a step: the railing stays
 * @property {boolean} low so near above it that the railing would come through the deck: only the collision of it stays
 * @property {boolean} sand
 * @property {number} startJoin what the stretch touches at its start: 0 nothing (end of the bank), 1 the tile
 *   border, 2 a bridge, 3 another treatment
 * @property {number} endJoin
 */

/** A break in a mapped wall up to this long is a landing, and so is a bank this near the edge of a mapped pier, metres. */
const LANDING = 25;
const LANDING_EDGE = 1.6;

/**
 * The front of a landing is stone down into the water, not a slope: where the map has a pier, and where it breaks off
 * the wall of a bank for a few metres (the pier of the Bezborodko dacha, the sphinxes on the Malaya Nevka).
 * @param {{wall: number, sand: boolean, landing: boolean, covered: boolean, under: boolean, len: number}[]} seg
 * @param {boolean} closed the bank is a ring
 */
function stoneLandings(seg, closed) {
  const n = seg.length;
  const stone = (s) => s && !s.covered && !s.under && (s.wall === WALL.NEVA || s.wall === WALL.CANAL);
  for (const s of seg) if (s.landing) Object.assign(s, { wall: WALL.CANAL, sand: false });
  for (let k = 0; k < n; k++) {
    const before = seg[k > 0 ? k - 1 : closed ? n - 1 : -1];
    if (seg[k].wall !== WALL.SLOPE || !stone(before)) continue;
    let e = k;
    let len = 0;
    while (e < n && seg[e].wall === WALL.SLOPE && len <= LANDING) len += seg[e++].len;
    if (len > LANDING || !stone(e < n ? seg[e] : closed ? seg[0] : null)) continue;
    for (; k < e; k++) Object.assign(seg[k], { wall: before.wall, sand: false, landing: true });
  }
}

/**
 * Split the banks of a tile into stretches of one treatment each.
 * @param {Object} tile decoded Tile
 * @param {{i: number, j: number, tileSize?: number, curbHeight?: number, waterLevel?: number}} opts
 * @returns {{stretches: Stretch[], grid: Object, polyKind: Uint8Array, S: number, decks: import('../bridges/edges.js').DeckPlan[]}}
 */
export function bankStretches(tile, opts) {
  const T = opts.tileSize || 250;
  const S = T * 100;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const e0 = opts.i * T;
  const n0 = opts.j * T;
  const ok = (p) => Array.isArray(p) && p.length && p[0].length >= 6;
  closeNotches(tile, T);
  const roads = (tile.roads || []).filter((r) => r && ok(r.p));
  const waters = (tile.water || []).filter((w) => w && ok(w.p));
  const lands = (tile.land || []).filter(ok);
  const polys = [];
  const kinds = [];
  for (const r of roads) {
    polys.push(r.p);
    kinds.push(1);
  }
  for (const w of waters) {
    polys.push(w.p);
    kinds.push(2);
  }
  const grid = buildPolyGrid(S, 64, polys);
  const polyKind = Uint8Array.from(kinds);
  const decks = deckPlans(tile, { ...opts, tileSize: T, curbHeight: curb });
  const out = { stretches: [], grid, polyKind, S, decks };
  if (!waters.length) return out;

  const srcPolys = [];
  const tops = [];
  for (const p of lands) {
    srcPolys.push(p);
    tops.push(curb);
  }
  for (const r of roads) {
    srcPolys.push(r.p);
    tops.push(0);
  }
  const runs = chainRuns(shoreSegments(srcPolys, tops, S, grid, polyKind));
  // the outlines of the basins a landmark opens in the land: its walls and parapets are the model's (world/landmark/basin.js)
  const basins = (tile.basins || []).map((r) => [...r, r[0], r[1]].map((v) => v / 100));
  const piers = (tile.areas || []).filter((a) => a && a.k === 'pier' && ok(a.p)).map((a) => [...a.p[0], a.p[0][0], a.p[0][1]].map((v) => v / 100));
  const walls = [];
  for (const b of tile.barriers || []) {
    if (b && b.wt && Array.isArray(b.pl) && b.pl.length >= 4 && (b.k === 'retaining_wall' || b.k === 'wall' || b.k === 'city_wall')) {
      walls.push(b.pl.map((v) => v / 100));
    }
  }
  /** the roadways of the other runs at the water: where one lies along the very line of the land, its railing is enough */
  const roadShore = (run) => runs.flatMap((r) => (r === run ? [] : r.top.flatMap((top, k) => (top > 0 ? [] : [r.pts.slice(2 * k, 2 * k + 4)]))));
  const onEdge = (x, y) => x < 0.03 || y < 0.03 || x > T - 0.03 || y > T - 0.03;

  for (const run of runs) {
    if (lineLength(run.pts) < 1.5) continue;
    const simp = simplifyLine(run.pts, 0.05, tile.h ? STEP : 0);
    // remember which original segment each simplified vertex starts
    const segOf = simp.index;
    let pts = simp.pts;
    const attrOf = (k) => Math.min(run.w.length - 1, segOf[Math.min(segOf.length - 1, k)]);
    // the bank is cut exactly where decks begin and end (edges.js), so that no iron runs across a way onto a bridge
    const cut = cutAtDecks(pts, (k) => run.top[attrOf(k)], decks);
    pts = cut.pts;
    const n = pts.length >> 1;
    const beside = roadShore(run);
    // per segment: treatment key
    const seg = [];
    for (let k = 0; k < n - 1; k++) {
      const mx = (pts[2 * k] + pts[2 * k + 2]) / 2;
      const my = (pts[2 * k + 1] + pts[2 * k + 3]) / 2;
      const len = Math.hypot(pts[2 * k + 2] - pts[2 * k], pts[2 * k + 3] - pts[2 * k + 1]);
      const o = attrOf(cut.src[k]);
      const water = waters[run.w[o] - roads.length] || {};
      const walled = walls.length > 0 && distToLines(mx, my, walls) < 5;
      const c = classifyBank(water.n, water.k, e0 + mx, n0 + my, walled);
      const covered = cut.deck[k] === 1;
      const under = cut.deck[k] >= 2;
      const low = cut.deck[k] === 3;
      // a bank under a bridge is an abutment: always a wall
      if ((covered || under) && (c.wall === WALL.SLOPE || c.wall === WALL.LOW || c.wall === WALL.NONE)) {
        c.wall = WALL.CANAL;
      }
      // (a roadway that reaches the water where no deck goes on keeps its railing: there is nothing to drive onto)
      if (run.top[o] > 0 && distToLines(mx, my, beside) < 0.15) {
        c.rail = RAIL.NONE;
        c.parapet = false;
      }
      if (basins.length && distToLines(mx, my, basins) < 0.1) Object.assign(c, { wall: WALL.NONE, rail: RAIL.NONE, parapet: false });
      seg.push({
        wall: c.wall,
        rail: covered || low ? RAIL.NONE : c.rail,
        parapet: covered || low ? false : c.parapet,
        covered,
        under,
        low: low && (c.parapet || c.rail !== RAIL.NONE),
        top: run.top[o],
        sand: c.wall === WALL.SLOPE && isBeach(water.n, water.k, e0 + mx, n0 + my),
        landing: c.wall === WALL.SLOPE && piers.length > 0 && distToLines(mx, my, piers) < LANDING_EDGE,
        len,
        key: '',
      });
    }
    stoneLandings(seg, run.closed);
    for (const s of seg) s.key = `${s.wall}|${s.rail}|${s.parapet ? 1 : 0}|${s.covered ? 1 : 0}|${s.under ? 1 : 0}${s.low ? 1 : 0}|${s.top}|${s.sand ? 1 : 0}`;
    // short odd pieces take the treatment of what comes before them (never across a bridge edge)
    for (let k = 1; k < seg.length; k++) {
      if (seg[k].key === seg[k - 1].key || seg[k].covered !== seg[k - 1].covered || seg[k].under !== seg[k - 1].under || seg[k].top !== seg[k - 1].top) continue;
      let len = 0;
      let e = k;
      while (e < seg.length && seg[e].key === seg[k].key) len += seg[e++].len;
      if (len < 6) for (let q = k; q < e; q++) Object.assign(seg[q], { ...seg[k - 1], len: seg[q].len });
    }
    let first = 0;
    for (let k = 1; k <= seg.length; k++) {
      if (k < seg.length && seg[k].key === seg[first].key) continue;
      const s = seg[first];
      const sp = pts.slice(2 * first, 2 * k + 2);
      const join = (idx, other) => {
        if (other) return other.covered !== s.covered ? 2 : 3;
        if (run.closed) return 3;
        return onEdge(pts[2 * idx], pts[2 * idx + 1]) ? 1 : 0;
      };
      out.stretches.push({
        pts: sp,
        top: s.top,
        wall: s.wall,
        rail: s.rail,
        parapet: s.parapet,
        covered: s.covered,
        under: s.under,
        low: s.low,
        sand: s.sand,
        landing: s.landing,
        startJoin: join(first, first > 0 ? seg[first - 1] : run.closed ? seg[seg.length - 1] : null),
        endJoin: join(k, k < seg.length ? seg[k] : run.closed ? seg[0] : null),
      });
      first = k;
    }
  }
  return out;
}

/** Distance from a bank point to the far side of the water, probing along the outward normal. */
function waterWidth(grid, polyKind, S, x, y, nx, ny) {
  const steps = [1.5, 3, 4.5, 6, 9, 13.5, 18];
  for (const d of steps) {
    const px = (x + nx * d) * 100;
    const py = (y + ny * d) * 100;
    if (px < 0 || py < 0 || px > S || py > S) return 30;
    const p = classify(grid, px, py);
    if (p < 0 || polyKind[p] !== 2) return d;
  }
  return 30;
}

/**
 * @param {Object} tile decoded Tile of the data format
 * @param {{lod?: 'near'|'mid', i: number, j: number, tileSize?: number, curbHeight?: number, waterLevel?: number,
 *   descentsOnly?: boolean}} opts `descentsOnly`: no geometry, `stats.list` says where the descents to the water are
 * @returns {{mesh: Object|null, bays: Float32Array, posts: Float32Array, segs: Float32Array, segGrid: Object|null,
 *   tris: Float32Array, triGrid: Object|null, stats: Object}}
 */
export function buildEmbankments(tile, opts) {
  const near = opts.lod !== 'mid';
  const T = opts.tileSize || 250;
  const waterLevel = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
  const bed = waterLevel - BED_DEPTH;
  const { stone } = theCity().banks;
  C_CANAL = lin(stone.canal);
  C_NEVA = lin(stone.river);
  const seed = ((opts.i + 512) * 4099 + (opts.j + 512)) | 0;
  const { stretches, grid, polyKind, S, decks } = bankStretches(tile, opts);
  // corners of the bridges whose landmark model builds them in stone: the iron runs into that stone, without a pedestal
  const own = [];
  for (const b of tile.bridges || []) if (b && ownCorners(b.n) && Array.isArray(b.p) && b.p[0]) own.push(b.p[0]);
  const ownCorner = (x, y) => {
    for (const r of own) for (let q = 0; q < r.length; q += 2) if (Math.hypot(r[q] / 100 - x, r[q + 1] / 100 - y) < 1.2) return true;
    return false;
  };
  const st = new Stone();
  const bays = [];
  const posts = [];
  const segs = [];
  const tris = [];
  const stats = { stretches: stretches.length, bays: 0, posts: 0, descents: 0, triangles: 0 };
  if (opts.descentsOnly) stats.list = [];
  const W = WALLS;
  const P = { x: 0, y: 0, dx: 1, dy: 0, seg: 0 };

  /**
   * Collision along a piece of bank, `inset` inside its edge and without a break at the corners (the bays leave bits
   * out there); the segments run against the bank, so that their solid side faces the land.
   */
  const guards = [];
  const guard = (line, inset, y0, y1) => {
    const face = offsetLine(line, -inset);
    const m = face.length;
    for (let k = 0; k + 3 < m; k += 2) {
      // (a deck that runs along the bank can lie half a metre above it: from there the railing must not be a step)
      const deckY = highestDeck(decks, face[k], face[k + 1], face[k + 2], face[k + 3], y0 + DROP);
      const dx = face[k + 2] - face[k];
      const dy = face[k + 3] - face[k + 1];
      const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
      for (let q = 0; q < pieces; q++) {
        const a = q / pieces;
        const b = (q + 1) / pieces;
        segs.push(face[k] + dx * b, -(face[k + 1] + dy * b), face[k] + dx * a, -(face[k + 1] + dy * a), y0, Math.max(y1, deckY + 1));
      }
    }
    guards.push({ ax: line[0], ay: line[1], bx: line[m - 2], by: line[m - 1], fx: face[0], fy: face[1], tx: face[m - 2], ty: face[m - 1], y0, y1 });
  };

  let si = 0;
  for (const s of stretches) {
    si++;
    const pts = s.pts;
    const n = pts.length >> 1;
    const top = s.top;
    const rnd = hashFloat(seed, si);
    const length = lineLength(pts);
    const neva = s.wall === WALL.NEVA;
    const col = neva ? C_NEVA : C_CANAL;
    const kind = neva ? KIND.NEVA : KIND.CANAL;

    /* ---- where a descent goes (decided first: parapets and railings leave a gap for it) */
    let gap = null;
    if (near && !s.covered && !s.under && (s.wall === WALL.CANAL || s.wall === WALL.NEVA) && (s.rail !== RAIL.NONE || s.parapet)) {
      gap = planDescent(s, length, seed, si, tile, T, waterLevel);
    }
    // the boats (src/sim/boats/worker.js) only ask where the descents are: no geometry
    if (opts.descentsOnly) {
      if (gap) stats.list.push({ ax: gap.ax, ay: gap.ay, bx: gap.bx, by: gap.by, neva, spec: gap.spec, flight: gap.flight });
      continue;
    }

    /* ---- walls */
    if (s.wall === WALL.CANAL || s.wall === WALL.NEVA) {
      const f0 = 0.06;
      const cOut = near ? W.crownOut : f0;
      const faceTop = top - (near ? W.crownH : 0);
      const lineF = offsetLine(pts, f0);
      const lineB = offsetLine(pts, f0 + W.batter * (faceTop - bed));
      st.strip(lineF, faceTop, lineB, bed, 1, col, kind, rnd);
      if (near) {
        // the crown stone: a cordon of half-round section in five flats (street.md 7.1)
        const lineC = offsetLine(pts, cOut);
        const lineC2 = offsetLine(pts, cOut - 0.02);
        const lineT = offsetLine(pts, cOut - 0.07);
        st.strip(pts, top, lineT, top, 2, col, KIND.PLAIN, rnd);
        st.strip(lineT, top, lineC2, top - 0.03, 2, col, KIND.PLAIN, rnd);
        st.strip(lineC2, top - 0.03, lineC, top - 0.09, 1, col, KIND.PLAIN, rnd);
        st.strip(lineC, top - 0.09, lineC, top - W.crownH + 0.09, 1, col, KIND.PLAIN, rnd);
        st.strip(lineC, top - W.crownH + 0.09, lineC2, top - W.crownH + 0.03, 1, col, KIND.PLAIN, rnd);
        st.strip(lineC2, top - W.crownH + 0.03, lineF, top - W.crownH, 1, col, KIND.PLAIN, rnd);
        // mooring rings in the face
        // (on a grid along the face, half a pitch in: the wall shader draws the rust that runs from each, materials.js)
        if (!s.covered && !s.under) {
          for (let at = W.ringPitch / 2; at < length - 1.5; at += W.ringPitch) {
            pointAt(pts, at, P);
            const drop = W.ringDrop + (neva ? 0.2 : 0);
            const off = f0 + W.batter * (drop - W.crownH) + 0.01;
            // the ring's +z looks out of the wall when its x runs along the bank
            posts.push(P.x + P.dy * off, top - drop, -(P.y - P.dx * off), P.dx, -P.dy, POST.RING, IRON_COLOR, 1);
          }
        }
      }
    } else if (s.wall === WALL.SLOPE || s.wall === WALL.LOW) {
      // a bank of grass (or sand) from the land edge down into the water
      const colS = s.sand ? C_SAND : C_GRASS;
      const kindS = s.sand ? KIND.SAND : KIND.GRASS;
      const foot = new Array(n * 2);
      const drop = top - (waterLevel - 0.3);
      for (let k = 0; k < n; k++) {
        // the bisector of the corner, stretched so that the bank is as steep beside a corner as elsewhere
        const a = Math.max(1, k);
        const b = Math.min(n - 1, k + 1);
        let ax = pts[2 * a] - pts[2 * a - 2];
        let ay = pts[2 * a + 1] - pts[2 * a - 1];
        const la = Math.hypot(ax, ay) || 1;
        ax /= la;
        ay /= la;
        const lb = Math.hypot(pts[2 * b] - pts[2 * b - 2], pts[2 * b + 1] - pts[2 * b - 1]) || 1;
        const bx = (pts[2 * b] - pts[2 * b - 2]) / lb;
        const by = (pts[2 * b + 1] - pts[2 * b - 1]) / lb;
        let dx = ax + bx;
        let dy = ay + by;
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        let mitre = 1 / Math.max(0.65, dx * ax + dy * ay);
        const width = waterWidth(grid, polyKind, S, pts[2 * k], pts[2 * k + 1], dy, -dx);
        const w = Math.max(0.5, Math.min(SLOPE_MAX_WIDTH, drop * (s.sand ? 2.4 : SLOPE_RUN), width * 0.3));
        // where the banks of a short piece would run into each other at its foot they stay narrow
        if (ax * by - ay * bx < 0 && w * mitre * Math.abs(dx * ay - dy * ax) > 0.8 * Math.min(la, lb)) mitre = 1;
        foot[2 * k] = pts[2 * k] + dy * w * mitre;
        foot[2 * k + 1] = pts[2 * k + 1] - dx * w * mitre;
      }
      const lineIn = offsetLine(pts, -0.05);
      st.strip(lineIn, top + 0.01, foot, waterLevel - 0.3, 2, colS, kindS, rnd);
      if (near && s.wall === WALL.LOW) {
        // the low granite course along the top of the bank
        const a = offsetLine(pts, 0.02);
        const b = offsetLine(pts, -W.lowW);
        st.strip(a, top - 0.2, a, top + W.lowH, 1, C_CANAL, KIND.ASHLAR, rnd);
        st.strip(a, top + W.lowH, b, top + W.lowH, 2, C_CANAL, KIND.PLAIN, rnd);
        st.strip(b, top + W.lowH, b, top, -1, C_CANAL, KIND.ASHLAR, rnd);
      }
    }

    if (s.covered) continue;
    if (s.low && near) {
      // nobody creeps between the bank and the deck above it into the water (the deck is walked on over this)
      guard(pts, W.parapetW, top, top + DROP + 0.4);
    }

    /* ---- the solid parapet of the Neva */
    if (s.parapet) {
      const pieces = gap ? cutLine(pts, gap.gaps) : [pts];
      for (const piece of pieces) {
        // (a hand higher than the stone: nobody steps over it from the plinth of a monument)
        guard(piece, guardInset(s), top, top + W.parapetH + 0.1);
        if (lineLength(piece) >= 0.4) parapet(st, piece, top, rnd, near);
      }
      if (near) {
        const count = Math.floor(length / W.pierPitch);
        for (let k = 1; k <= count; k++) {
          const at = (length * k) / (count + 1);
          if (gap && at > gap.at - 1.5 && at < gap.at + gap.total + 1.5) continue;
          pointAt(pts, at, P);
          st.block(P.x - P.dy * (W.parapetW / 2), P.y + P.dx * (W.parapetW / 2), P.dx, P.dy, W.pierL / 2, W.pierW / 2, top, top + W.pierH - 0.06, C_NEVA, KIND.ASHLAR, rnd, 0, false);
          st.block(P.x - P.dy * (W.parapetW / 2), P.y + P.dx * (W.parapetW / 2), P.dx, P.dy, W.pierL / 2 + 0.04, W.pierW / 2 + 0.04, top + W.pierH - 0.06, top + W.pierH + 0.04, C_NEVA, KIND.PLAIN, rnd, 0.03);
        }
      }
    }

    /* ---- iron railings between pedestals */
    if (near && s.rail !== RAIL.NONE) {
      const def = RAILINGS[s.rail];
      const inset = railInset(s.rail);
      const iron = s.rail === RAIL.GRI ? IRON_GRI_COLOR : IRON_COLOR;
      // (the line is cut where a descent begins and ends: beside its entry the iron goes on to a pedestal)
      const pieces = gap ? cutLine(pts, gap.gaps) : [pts];
      for (let q = 0; q < pieces.length; q++) {
        const line = offsetLine(pieces[q], -inset);
        guard(pieces[q], guardInset(s), top, top + def.ironH + def.lift);
        const parts = splitAtCorners(line, (12 * Math.PI) / 180).filter(([a, b]) => pathLength(line, a, b) >= 0.3);
        // what the piece touches at its two ends (see Stretch)
        const startJoin = q === 0 && !(gap && gap.gaps[0][0] < 0.05) ? s.startJoin : 0;
        const endJoin = q === pieces.length - 1 ? s.endJoin : 0;
        for (let pi = 0; pi < parts.length; pi++) {
          const [a, b] = parts[pi];
          const count = bayCount(pathLength(line, a, b), def.pitch);
          const div = divideLine(line, a, b, count);
          for (let k = 0; k < count; k++) {
            const x0 = div[2 * k];
            const y0 = div[2 * k + 1];
            const x1 = div[2 * k + 2];
            const y1 = div[2 * k + 3];
            const l = Math.hypot(x1 - x0, y1 - y0) || 1;
            const dx = (x1 - x0) / l;
            const dy = (y1 - y0) / l;
            // the pedestal at the start of the bay
            const firstOfAll = pi === 0 && k === 0;
            const last = pi === parts.length - 1 && k === count - 1;
            const bare0 = firstOfAll && startJoin === 2 && ownCorner(x0, y0);
            const bare1 = last && endJoin === 2 && ownCorner(x1, y1);
            if (def.post !== POST.NONE && !bare0) {
              const corner = firstOfAll && startJoin === 2;
              posts.push(x0, top, -y0, dx, -dy, corner ? POST.CORNER : def.post, 0xffffff, 1);
            }
            const h = def.postW / 2;
            const h0 = bare0 ? -0.25 : h;
            const h1 = bare1 ? -0.25 : h;
            bays.push(x0 + dx * h0, top + def.lift, -(y0 + dy * h0), x1 - dx * h1, top + def.lift, -(y1 - dy * h1), s.rail, iron);
            // the last pedestal of the stretch; at a tile border the next tile starts with one
            if (last && def.post !== POST.NONE && endJoin !== 1 && !bare1) {
              posts.push(x1, top, -y1, dx, -dy, endJoin === 2 ? POST.CORNER : def.post, 0xffffff, 1);
            }
          }
        }
      }
    }

    /* ---- the descent itself */
    if (gap) {
      descent(st, s, gap, top, waterLevel, bed, rnd, segs, tris);
      stats.descents++;
    }
  }

  // where two stretches of different treatment meet at a corner their lines end apart
  for (const g of guards) {
    for (const o of guards) {
      // (the water polygons of the map meet to within centimetres; the entry of a descent is wider than this)
      if (Math.hypot(g.bx - o.ax, g.by - o.ay) > 0.3 || Math.hypot(g.tx - o.fx, g.ty - o.fy) < 0.02) continue;
      segs.push(o.fx, -o.fy, g.tx, -g.ty, Math.min(g.y0, o.y0), Math.max(g.y1, o.y1));
    }
  }

  const mesh = cutOnLattice(st.finish(), fieldOf(tile)); // (a flat city: as it is)
  const segArr = new Float32Array(segs);
  const triArr = new Float32Array(tris);
  stats.bays = bays.length / BAY_STRIDE;
  stats.posts = posts.length / POST_STRIDE;
  stats.triangles = mesh ? mesh.triangles : 0;
  return {
    mesh,
    bays: new Float32Array(bays),
    posts: new Float32Array(posts),
    segs: segArr,
    segGrid: buildItemGrid(segArr, segArr.length / 6, 6, 0, 1, 2, 2, 8),
    tris: triArr,
    triGrid: buildItemGrid(triArr, triArr.length / 9, 9, 0, 2, 3, 3, 8),
    stats,
  };
}

/** Height of the highest deck, not above `max`, beside a piece of railing (looked at 0.3 m to its left), or -Infinity. */
function highestDeck(decks, ax, ay, bx, by, max) {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const ox = (-(by - ay) / len) * 0.3;
  const oy = ((bx - ax) / len) * 0.3;
  let best = -Infinity;
  for (const d of decks) {
    if (Math.max(ax, bx) + 0.3 < d.x0 || Math.min(ax, bx) - 0.3 > d.x1 || Math.max(ay, by) + 0.3 < d.y0 || Math.min(ay, by) - 0.3 > d.y1) continue;
    const m = Math.max(1, Math.ceil(len));
    for (let q = 0; q <= m; q++) {
      const x = ax + ((bx - ax) * q) / m + ox;
      const y = ay + ((by - ay) * q) / m + oy;
      if (!onDeck(d, x, y)) continue;
      const h = d.top(x, y);
      if (h <= max && h > best) best = h;
    }
  }
  return best;
}

/** How far inside the edge of the bank the iron stands. */
const railInset = (rail) => (RAILINGS[rail].post === POST.NONE ? 0.12 : 0.26);

/** How far inside the edge of the bank the collision of its railing or parapet runs. @param {Stretch} s */
export function guardInset(s) {
  return s.parapet ? WALLS.parapetW + WALLS.plinthOut : railInset(s.rail) + 0.12;
}

/** Length of a polyline between two of its vertices. */
function pathLength(pts, a, b) {
  let len = 0;
  for (let k = a; k < b; k++) len += Math.hypot(pts[2 * k + 2] - pts[2 * k], pts[2 * k + 3] - pts[2 * k + 1]);
  return len;
}

/** The parts of a polyline outside the intervals `[from, to]` of its length (sorted, not overlapping). */
function cutLine(pts, gaps) {
  const out = [];
  const P = { x: 0, y: 0, dx: 1, dy: 0, seg: 0 };
  const L = lineLength(pts);
  const part = (a, b) => {
    if (b - a < 0.05) return;
    const piece = [];
    pointAt(pts, a, P);
    piece.push(P.x, P.y);
    const sa = P.seg;
    pointAt(pts, b, P);
    const sb = P.seg;
    for (let k = sa + 1; k <= sb; k++) piece.push(pts[2 * k], pts[2 * k + 1]);
    pointAt(pts, b, P);
    piece.push(P.x, P.y);
    out.push(piece);
  };
  let a = 0;
  for (const g of gaps) {
    part(a, Math.max(a, g[0]));
    a = Math.min(L, g[1]);
  }
  part(a, L);
  return out;
}

/** The granite parapet of the Neva along a line: 1.0 high, 0.45 wide, a plinth on the pavement side. */
function parapet(st, pts, top, rnd, near) {
  const W = WALLS;
  const outer = offsetLine(pts, 0.0);
  const inner = offsetLine(pts, -W.parapetW);
  const h = top + W.parapetH;
  const n = pts.length >> 1;
  if (near) {
    const capO = offsetLine(pts, 0.035);
    const capI = offsetLine(pts, -W.parapetW - 0.035);
    const plI = offsetLine(pts, -W.parapetW - W.plinthOut);
    st.strip(outer, top - 0.02, outer, h - 0.1, 1, C_NEVA, KIND.ASHLAR, rnd);
    st.strip(capO, h - 0.1, capO, h, 1, C_NEVA, KIND.PLAIN, rnd);
    st.strip(capO, h, capI, h, 2, C_NEVA, KIND.PLAIN, rnd);
    st.strip(capI, h, capI, h - 0.1, -1, C_NEVA, KIND.PLAIN, rnd);
    st.strip(inner, h - 0.1, inner, top + W.plinthH, -1, C_NEVA, KIND.ASHLAR, rnd);
    st.strip(inner, top + W.plinthH, plI, top + W.plinthH - 0.03, 2, C_NEVA, KIND.PLAIN, rnd);
    st.strip(plI, top + W.plinthH - 0.03, plI, top, -1, C_NEVA, KIND.PLAIN, rnd);
    // the two ends
    for (const k of [0, n - 1]) {
      const sgn = k === 0 ? -1 : 1;
      const a = Math.max(0, k - 1);
      const b = Math.min(n - 1, a + 1);
      const dx = pts[2 * b] - pts[2 * a];
      const dy = pts[2 * b + 1] - pts[2 * a + 1];
      const l = Math.hypot(dx, dy) || 1;
      st.quad(
        [outer[2 * k], top, -outer[2 * k + 1]],
        [inner[2 * k], top, -inner[2 * k + 1]],
        [inner[2 * k], h, -inner[2 * k + 1]],
        [outer[2 * k], h, -outer[2 * k + 1]],
        (dx / l) * sgn,
        0,
        (-dy / l) * sgn,
        C_NEVA,
        0,
        W.parapetW,
        KIND.PLAIN,
        rnd,
      );
    }
  } else {
    st.strip(outer, top, outer, h, 1, C_NEVA, KIND.PLAIN, rnd);
    st.strip(outer, h, inner, h, 2, C_NEVA, KIND.PLAIN, rnd);
    st.strip(inner, h, inner, top, -1, C_NEVA, KIND.PLAIN, rnd);
  }
}

/* -------------------------------------------------------------------------------------------- descents */

/** Measures of the two kinds of descent (street.md 7.4), metres. */
const DESCENTS = {
  canal: { width: 1.9, rise: 0.16, tread: 0.36, landing: 4.2, above: 0.35, entry: 1.9, double: false },
  neva: { width: 2.6, rise: 0.14, tread: 0.36, landing: 6.0, above: 0.4, entry: 2.6, double: true },
};

/**
 * Decide whether a stretch gets a descent and where: at a mapped `steps` area that touches the bank, else by
 * a seeded draw that gives about one per 260 m of canal bank and one per 320 m of the Neva (street.md 7.4).
 * It needs a straight piece of wall away from corners, bridges and the tile border.
 * @returns {{gaps: number[][], at: number, total: number, spec: Object}|null} `gaps`: the openings in the parapet
 *   as `[from, to]` in metres along the stretch; `at`: where the structure begins, `total` its length
 */
function planDescent(s, length, seed, si, tile, T, waterLevel) {
  const neva = s.wall === WALL.NEVA;
  const spec = neva ? DESCENTS.neva : DESCENTS.canal;
  const steps = Math.ceil((s.top - (waterLevel + spec.above)) / spec.rise);
  const flight = steps * spec.tread;
  const total = spec.double ? 2 * (spec.entry + flight) + spec.landing : spec.entry + flight + spec.landing;
  const margin = 5;
  if (length < total + 2 * margin) return null;
  // candidate positions: mapped steps first
  const P = { x: 0, y: 0, dx: 1, dy: 0, seg: 0 };
  let at = -1;
  for (const a of tile.areas || []) {
    if (!a || a.k !== 'steps' || !Array.isArray(a.p) || !a.p.length) continue;
    const ring = a.p[0];
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < ring.length; k += 2) {
      cx += ring[k];
      cy += ring[k + 1];
    }
    cx /= (ring.length / 2) * 100;
    cy /= (ring.length / 2) * 100;
    // project on the stretch
    let best = Infinity;
    let bs = 0;
    let acc = 0;
    for (let k = 0; k + 3 < s.pts.length; k += 2) {
      const ax = s.pts[k];
      const ay = s.pts[k + 1];
      const dx = s.pts[k + 2] - ax;
      const dy = s.pts[k + 3] - ay;
      const l2 = dx * dx + dy * dy;
      const l = Math.sqrt(l2);
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l2)) : 0;
      const d = Math.hypot(cx - ax - dx * t, cy - ay - dy * t);
      if (d < best) {
        best = d;
        bs = acc + l * t;
      }
      acc += l;
    }
    if (best < 6) {
      at = Math.max(margin, Math.min(length - total - margin, bs - spec.entry / 2));
      break;
    }
  }
  if (at < 0) {
    const pitch = neva ? 320 : 260;
    if (hashFloat(seed ^ 0x5bd1, si) > length / pitch) return null;
    at = margin + hashFloat(seed ^ 0x77, si) * (length - total - 2 * margin);
  }
  // the wall must be straight there
  pointAt(s.pts, at, P);
  const ax = P.x;
  const ay = P.y;
  pointAt(s.pts, at + total, P);
  const bx = P.x;
  const by = P.y;
  const chord = Math.hypot(bx - ax, by - ay);
  if (chord < total - 0.05) return null;
  for (let q = 1; q < 6; q++) {
    pointAt(s.pts, at + (total * q) / 6, P);
    const d = Math.abs((P.x - ax) * (by - ay) - (P.y - ay) * (bx - ax)) / chord;
    if (d > 0.12) return null;
  }
  // stay inside the tile
  const pad = spec.width + 1;
  for (const [x, y] of [
    [ax, ay],
    [bx, by],
  ]) {
    if (x < pad || y < pad || x > T - pad || y > T - pad) return null;
  }
  const gaps = spec.double
    ? [
        [at, at + spec.entry],
        [at + total - spec.entry, at + total],
      ]
    : [[at, at + spec.entry]];
  return { gaps, at, total, spec, steps, flight, ax, ay, bx, by };
}

/**
 * Build a descent: an entry platform level with the pavement, a flight of granite steps along the wall and a
 * landing just above the water (the Neva kind: two flights down to one landing between them). It stands in
 * front of the wall, on the water side.
 */
function descent(st, s, gap, top, waterLevel, bed, rnd, segs, tris) {
  const { spec, steps, flight, ax, ay, bx, by, total } = gap;
  const dx = (bx - ax) / Math.hypot(bx - ax, by - ay);
  const dy = (by - ay) / Math.hypot(bx - ax, by - ay);
  const px = dy; // towards the water
  const py = -dx;
  const neva = s.wall === WALL.NEVA;
  const col = neva ? C_NEVA : C_CANAL;
  const w = spec.width;
  const yLand = waterLevel + spec.above;
  const balW = 0.3;
  const balH = 0.9;
  // plan point: `a` metres along from the start of the structure, `c` metres out from the wall line
  const at = (a, c, y) => [ax + dx * a + px * c, y, -(ay + dy * a + py * c)];
  const walk = (a0, y0, a1, y1) => {
    const p0 = at(a0, -0.05, y0);
    const p1 = at(a1, -0.05, y1);
    const p2 = at(a1, w, y1);
    const p3 = at(a0, w, y0);
    tris.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  };
  const guard = (a0, y0, a1, y1) => {
    // a granite balustrade along the outer edge, and its collision (blocks from the stair side)
    const o0 = at(a0, w, y0);
    const o1 = at(a1, w, y1);
    const i0 = at(a0, w - balW, y0);
    const i1 = at(a1, w - balW, y1);
    const up = (p, h) => [p[0], p[1] + h, p[2]];
    st.quad(o0, o1, up(o1, balH), up(o0, balH), px, 0, -py, col, a0, a1, KIND.ASHLAR, rnd);
    st.quad(i0, i1, up(i1, balH), up(i0, balH), -px, 0, py, col, a0, a1, KIND.ASHLAR, rnd);
    st.quad(up(o0, balH), up(o1, balH), up(i1, balH), up(i0, balH), 0, 1, 0, col, a0, a1, KIND.PLAIN, rnd);
    // a0 < a1 always: a segment against the direction of the bank blocks the side of the wall (the stair)
    segs.push(i1[0], i1[2], i0[0], i0[2], Math.min(y0, y1), Math.max(y0, y1) + balH);
  };
  const endCap = (a, y0, y1, sgn) => {
    st.quad(at(a, 0, y0), at(a, w, y0), at(a, w, y1), at(a, 0, y1), dx * sgn, 0, -dy * sgn, col, 0, w, KIND.ASHLAR, rnd);
  };
  /** entry platform + flight going in direction sgn from a0; returns where the flight ends */
  const unit = (a0, sgn) => {
    const e1 = a0 + sgn * spec.entry;
    const lo = Math.min(a0, e1);
    const hi = Math.max(a0, e1);
    // entry platform
    st.quad(at(lo, 0, top), at(hi, 0, top), at(hi, w, top), at(lo, w, top), 0, 1, 0, col, lo, hi, KIND.STEP, rnd);
    st.quad(at(lo, w, bed), at(hi, w, bed), at(hi, w, top), at(lo, w, top), px, 0, -py, col, lo, hi, KIND.CANAL + (neva ? 1 : 0), rnd);
    endCap(a0, bed, top + balH, -sgn);
    st.quad(at(a0, 0, top), at(a0, w, top), at(a0, w, top + balH), at(a0, 0, top + balH), dx * sgn, 0, -dy * sgn, col, 0, w, KIND.ASHLAR, rnd);
    {
      // nobody walks off the far end of the platform, nor through the slit between it and the railing of the bank
      const c0 = at(a0, -guardInset(s), top);
      const c1 = at(a0, w, top);
      if (sgn > 0) segs.push(c1[0], c1[2], c0[0], c0[2], top, top + balH);
      else segs.push(c0[0], c0[2], c1[0], c1[2], top, top + balH);
    }
    walk(lo, top, hi, top);
    guard(lo, top, hi, top);
    // the end of the platform's balustrade towards the entry stays open: people come from the pavement side
    // steps
    const rise = (top - yLand) / steps;
    for (let k = 0; k < steps; k++) {
      const s0 = e1 + sgn * k * spec.tread;
      const s1 = e1 + sgn * (k + 1) * spec.tread;
      const y = top - (k + 1) * rise;
      const a = Math.min(s0, s1);
      const b = Math.max(s0, s1);
      st.quad(at(a, 0, y), at(b, 0, y), at(b, w, y), at(a, w, y), 0, 1, 0, col, a, b, KIND.STEP, rnd);
      // riser at the upper edge of the tread
      st.quad(at(s0, 0, y), at(s0, w, y), at(s0, w, y + rise), at(s0, 0, y + rise), dx * sgn, 0, -dy * sgn, col, 0, w, KIND.STEP, rnd);
      st.quad(at(a, w, bed), at(b, w, bed), at(b, w, y), at(a, w, y), px, 0, -py, col, a, b, KIND.CANAL + (neva ? 1 : 0), rnd);
    }
    const f1 = e1 + sgn * flight;
    walk(Math.min(e1, f1), sgn > 0 ? top : yLand, Math.max(e1, f1), sgn > 0 ? yLand : top);
    // balustrade down the flight in four pieces
    for (let q = 0; q < 4; q++) {
      const s0 = e1 + (sgn * flight * q) / 4;
      const s1 = e1 + (sgn * flight * (q + 1)) / 4;
      const y0 = top - ((top - yLand) * q) / 4;
      const y1 = top - ((top - yLand) * (q + 1)) / 4;
      if (sgn > 0) guard(s0, y0, s1, y1);
      else guard(s1, y1, s0, y0);
    }
    return f1;
  };
  let l0;
  let l1;
  if (spec.double) {
    l0 = unit(0, 1);
    l1 = unit(total, -1);
  } else {
    l0 = unit(0, 1);
    l1 = l0 + spec.landing;
    endCap(l1, bed, yLand, 1);
  }
  // the landing
  st.quad(at(l0, 0, yLand), at(l1, 0, yLand), at(l1, w, yLand), at(l0, w, yLand), 0, 1, 0, col, l0, l1, KIND.STEP, rnd);
  st.quad(at(l0, w, bed), at(l1, w, bed), at(l1, w, yLand), at(l0, w, yLand), px, 0, -py, col, l0, l1, KIND.CANAL + (neva ? 1 : 0), rnd);
  walk(l0, yLand, l1, yLand);
}
