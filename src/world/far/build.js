/**
 * Far level of the city (DOM-free: runs in a worker, and in node for the unit tests): the simplified volumes of
 * `far.vwz` (docs/data-format.md) turned into one mesh per group of tiles.
 *
 * What a far building is made of:
 * - walls: one quad per footprint edge, from below the ground (or from `mh` for a raised part) to the eaves;
 *   a wall that stands against a neighbour at least as high is left out (it can never be seen), one against a
 *   lower neighbour starts at the neighbour's eaves and is blind (a firewall);
 * - the roof of the shape of the data, by the same roof builder as the near and mid levels
 *   (src/world/geom/roofs.js, coarse curved roofs), so domes, drums, cones and spires keep their silhouette;
 * - colours from the facade palette (src/world/facade/colors.js) with the same seeds as the tiles: street
 *   fronts, courtyard walls, exposed party walls and roofs each get the colour the house will have when the
 *   player arrives. Party walls are found geometrically (the far data has no wall flags), so the rule that
 *   neighbours never wear the same paint (`tileColorRanks`) is applied the same way;
 * - per-vertex data for the far shader (src/world/far/material.js): metres along the wall and storeys up
 *   (`uv`), and `aFar` = `[kind, levels, seed, flags]`.
 *
 * The index buffer is sorted by tile: `tiles[k] = { key, i, j, start, count }` gives the index range of each
 * tile, so the far system can leave out the tiles the tile system shows (src/world/far.js).
 *
 * Coordinates: the mesh is in metres relative to the group's origin, x east, y up, z south (world = origin +
 * local). Footprints come in tile centimetres as in the data format.
 */
import { buildRoof, PARTY } from '../geom/roofs.js';
import { triangulate, signedArea, centroid } from '../geom/poly.js';
import { MeshBuf } from '../geom/meshbuf.js';
import { facadeColors, tileColorRanks } from '../facade/colors.js';
import { srgbToLinearByte, hexToRgb } from '../palette.js';
import { seedFrom } from '../../core/rng.js';

/** Surface kinds of `aFar.x`. */
export const KIND_WALL = 0; // street front: windows
export const KIND_COURT = 1; // courtyard wall: windows, plainer
export const KIND_BLIND = 2; // wall without windows: firewalls, gables, towers, `nw`
export const KIND_ROOF = 3; // painted sheet metal, membrane
export const KIND_GOLD = 4; // gilding: metal that mirrors the sky
export const KIND_GLASS = 5; // glass curtain wall of a modern building
export const KIND_MAST = 6; // a lattice mast (the TV tower): steel, red and white bands at the top
/** Bits of `aFar.w`. */
export const FLAG_MODERN = 1; // era modern
export const FLAG_SOVIET = 2; // era soviet
export const FLAG_LANDMARK = 4; // a radial roof or a gilded part: kept at every detail level

/** Vertex layout of a far mesh. */
export const FAR_LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  uv: [Float32Array, 2],
  aFar: [Uint8Array, 4],
};
/** Item sizes of the attributes `geometryFromMeshData` does not know. */
export const FAR_ITEM_SIZES = { aFar: 4 };

/** Depth below the ground at which a wall starts (the far ground is a plane at the kerb height). */
const SINK = 1.0;
/** Gilding (docs/style/landmarks.md 1.3), sRGB. */
const GOLD = [212, 175, 55];
/** A storey taller than this is a tower or a hall: no window grid. */
const MAX_STOREY = 6.5;
const RADIAL = new Set(['dome', 'onion', 'cone', 'pyramidal']);

/**
 * @typedef {Object} FarDetail
 * @property {number} simplify extra Douglas-Peucker tolerance on the footprints, metres (0: as stored)
 * @property {number} minArea buildings with a smaller footprint are left out ...
 * @property {number} minHeight ... unless they are at least this tall (radial and gilded parts always stay)
 * @property {number} roofDetail `detail` of the roof builder (0 coarse curved roofs)
 */

/** Detail levels of the far mesh. */
export const DETAIL = {
  fine: { simplify: 0, minArea: 0, minHeight: 0, roofDetail: 0 },
  coarse: { simplify: 5, minArea: 150, minHeight: 18, roofDetail: 0 },
};

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};
const lin = (c) => [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];

/**
 * Douglas-Peucker simplification of a closed ring (flat `[x, y, ...]`). The two vertices farthest apart are
 * kept, so the shape cannot collapse onto one edge. Returns the ring itself when nothing is removed, null when
 * fewer than 3 vertices would remain.
 * @param {ArrayLike<number>} ring
 * @param {number} tol metres (same unit as the ring)
 * @returns {ArrayLike<number>|null}
 */
export function simplifyRing(ring, tol) {
  const n = ring.length >> 1;
  if (n <= 3 || !(tol > 0)) return ring;
  // anchor: vertex 0 and the vertex farthest from it
  let far = 0;
  let best = -1;
  for (let k = 1; k < n; k++) {
    const d = (ring[2 * k] - ring[0]) ** 2 + (ring[2 * k + 1] - ring[1]) ** 2;
    if (d > best) {
      best = d;
      far = k;
    }
  }
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[far] = 1;
  const tol2 = tol * tol;
  const stack = [0, far, far, n];
  while (stack.length) {
    const b = stack.pop();
    const a = stack.pop();
    if (b - a < 2) continue;
    const ax = ring[2 * a];
    const ay = ring[2 * a + 1];
    const bi = b % n;
    const bx = ring[2 * bi];
    const by = ring[2 * bi + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy;
    let idx = -1;
    let dmax = tol2;
    for (let k = a + 1; k < b; k++) {
      const px = ring[2 * k] - ax;
      const py = ring[2 * k + 1] - ay;
      let d;
      if (L2 < 1e-12) d = px * px + py * py;
      else {
        const c = px * dy - py * dx;
        d = (c * c) / L2;
      }
      if (d > dmax) {
        dmax = d;
        idx = k;
      }
    }
    if (idx >= 0) {
      keep[idx] = 1;
      stack.push(a, idx, idx, b);
    }
  }
  let m = 0;
  for (let k = 0; k < n; k++) m += keep[k];
  if (m === n) return ring;
  if (m < 3) return null;
  const out = new Float64Array(m * 2);
  let o = 0;
  for (let k = 0; k < n; k++) {
    if (!keep[k]) continue;
    out[o++] = ring[2 * k];
    out[o++] = ring[2 * k + 1];
  }
  return out;
}

/** True for a colour that reads as gilding (strong warm yellow), not as yellow paint. */
export function isGold(rgb) {
  if (!rgb) return false;
  const [r, g, b] = rgb;
  return r > 150 && b / r < 0.42 && g / r > 0.68 && g / r < 0.9;
}

/**
 * Colours of one far volume, as the tiles will draw it.
 * @param {Object} b FarBuilding
 * @param {Object} style `manifest.style`
 * @param {number} rank alternative wall choice (see `tileColorRanks`)
 * @returns {{wall: number[], court: number[], party: number[], roof: number[], gold: boolean, goldWall: boolean}}
 *   sRGB bytes
 */
export function farColors(b, style, rank = 0) {
  const fc = facadeColors(b, style, { rank });
  const rc = hexToRgb(b.rc);
  const c = hexToRgb(b.c);
  const radial = RADIAL.has(b.rs);
  return {
    wall: fc.wall,
    court: fc.court,
    party: fc.party,
    roof: fc.roof,
    gold: isGold(rc) || (radial && isGold(c) && !rc),
    goldWall: radial && isGold(c) && (b.h - (b.mh || 0)) > 3 * Math.max(1, b.lv || 1) * 2,
  };
}

/** Footprint rings of a far volume in plan metres relative to an origin (outer CCW, holes CW). */
function ringsOf(b, i, j, T, oe, on) {
  const out = [];
  const ox = i * T - oe;
  const oy = j * T - on;
  for (const r of b.p) {
    const n = r.length >> 1;
    const ring = new Float64Array(n * 2);
    for (let k = 0; k < n; k++) {
      ring[2 * k] = ox + r[2 * k] / 100;
      ring[2 * k + 1] = oy + r[2 * k + 1] / 100;
    }
    out.push(ring);
  }
  return out;
}

/* ------------------------------------------------------------------------------------- party walls */

const CELL = 24;

/**
 * Edges of a set of volumes in a spatial hash, for finding the walls two volumes share.
 * Each entry: `[vol, ring, k, ax, ay, bx, by]`.
 */
class EdgeIndex {
  constructor() {
    this.cells = new Map();
  }

  add(entry) {
    const [, , , ax, ay, bx, by] = entry;
    const x0 = Math.floor(Math.min(ax, bx) / CELL);
    const x1 = Math.floor(Math.max(ax, bx) / CELL);
    const y0 = Math.floor(Math.min(ay, by) / CELL);
    const y1 = Math.floor(Math.max(ay, by) / CELL);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = x * 73856093 + y;
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push(entry);
      }
    }
  }

  near(ax, ay, bx, by, fn) {
    const x0 = Math.floor((Math.min(ax, bx) - 2) / CELL);
    const x1 = Math.floor((Math.max(ax, bx) + 2) / CELL);
    const y0 = Math.floor((Math.min(ay, by) - 2) / CELL);
    const y1 = Math.floor((Math.max(ay, by) + 2) / CELL);
    const seen = new Set();
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const list = this.cells.get(x * 73856093 + y);
        if (!list) continue;
        for (const e of list) {
          if (seen.has(e)) continue;
          seen.add(e);
          fn(e);
        }
      }
    }
  }
}

/** How far a neighbour's wall may be from this one and still count as the same wall, metres. */
const SHARE_DIST = 1.6;

/**
 * Which part of an edge is covered by antiparallel edges of other volumes, and how high those stand.
 * @returns {{cover: number, top: number, base: number}} `cover` share of the edge's length lying against other
 *   volumes, `top` lowest eaves height among them (Infinity when none), `base` highest base among them
 */
function sharedWall(index, self, ax, ay, bx, by, vols, emitted) {
  const dx = bx - ax;
  const dy = by - ay;
  const L = Math.hypot(dx, dy);
  if (L < 0.5) return { cover: 0, top: Infinity, base: -Infinity };
  const ux = dx / L;
  const uy = dy / L;
  const spans = [];
  let top = Infinity;
  let base = -Infinity;
  index.near(ax, ay, bx, by, (e) => {
    if (e[0] === self || (emitted && !vols[e[0]].emit)) return;
    const ex = e[5] - e[3];
    const ey = e[6] - e[4];
    const EL = Math.hypot(ex, ey);
    if (EL < 0.5) return;
    if ((ex * ux + ey * uy) / EL > -0.94) return; // not antiparallel
    // distance of the other edge's ends from this edge's line
    const d1 = Math.abs((e[3] - ax) * uy - (e[4] - ay) * ux);
    const d2 = Math.abs((e[5] - ax) * uy - (e[6] - ay) * ux);
    if (d1 > SHARE_DIST || d2 > SHARE_DIST) return;
    const t1 = (e[3] - ax) * ux + (e[4] - ay) * uy;
    const t2 = (e[5] - ax) * ux + (e[6] - ay) * uy;
    const s0 = Math.max(0, Math.min(t1, t2));
    const s1 = Math.min(L, Math.max(t1, t2));
    if (s1 - s0 < 0.3) return;
    spans.push(s0, s1);
    const v = vols[e[0]];
    if (v.eaves < top) top = v.eaves;
    if (v.y0 > base) base = v.y0;
  });
  if (!spans.length) return { cover: 0, top, base };
  // union of the covered spans
  const order = [];
  for (let k = 0; k < spans.length; k += 2) order.push([spans[k], spans[k + 1]]);
  order.sort((p, q) => p[0] - q[0]);
  let covered = 0;
  let cs = order[0][0];
  let ce = order[0][1];
  for (let k = 1; k < order.length; k++) {
    if (order[k][0] <= ce) ce = Math.max(ce, order[k][1]);
    else {
      covered += ce - cs;
      cs = order[k][0];
      ce = order[k][1];
    }
  }
  covered += ce - cs;
  return { cover: covered / L, top, base };
}

function addEdges(index, vi, rings) {
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const n = ring.length >> 1;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      index.add([vi, r, k, ring[2 * k], ring[2 * k + 1], ring[2 * k1], ring[2 * k1 + 1]]);
    }
  }
}

/** `sharedWall` for every edge of a volume's rings; `emitted`: only neighbours that are drawn count. */
function sharedWalls(index, vi, rings, vols, emitted = false) {
  const out = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const n = ring.length >> 1;
    const walls = new Array(n);
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      walls[k] = sharedWall(index, vi, ring[2 * k], ring[2 * k + 1], ring[2 * k1], ring[2 * k1 + 1], vols, emitted);
    }
    out.push(walls);
  }
  return out;
}

/* ------------------------------------------------------------------------------------------- build */

/**
 * @typedef {Object} FarTileInput
 * @property {number} i
 * @property {number} j
 * @property {Object[]} list FarBuildings of the tile
 */

/**
 * @typedef {Object} FarGroupOptions
 * @property {FarTileInput[]} tiles tiles of the group, in the order their ranges should have
 * @property {number} tileSize metres
 * @property {number} originE planar east of the group's origin, metres
 * @property {number} originN planar north of the group's origin, metres
 * @property {Object} [style] `manifest.style`
 * @property {Set<number>|number[]} [replaced] ids drawn by a landmark model: left out
 * @property {'fine'|'coarse'|FarDetail} [detail]
 * @property {(e: number, n: number) => number} [ground] what lies at a planar point: 1 roadway, 2 water, 0 other
 *   (from the overview picture); tells street fronts from courtyard walls. Without it outer rings are street
 *   fronts and holes are courtyards
 */

/**
 * @typedef {Object} FarGroupResult
 * @property {import('../geom/meshbuf.js').MeshData|null} mesh
 * @property {{key: string, i: number, j: number, start: number, count: number}[]} tiles index range per tile
 * @property {Object} stats volumes, skipped, walls, hiddenWalls, triangles, ms
 */

/**
 * Build the far mesh of a group of tiles.
 * @param {FarGroupOptions} opts
 * @returns {FarGroupResult}
 */
export function buildFarGroup(opts) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const T = opts.tileSize || 250;
  const oe = opts.originE || 0;
  const on = opts.originN || 0;
  const style = opts.style || {};
  const replaced = opts.replaced instanceof Set ? opts.replaced : new Set(opts.replaced || []);
  const det = typeof opts.detail === 'object' && opts.detail ? opts.detail : DETAIL[opts.detail || 'fine'] || DETAIL.fine;
  const ground = typeof opts.ground === 'function' ? opts.ground : null;
  const stats = { volumes: 0, skipped: 0, walls: 0, hiddenWalls: 0, partyWalls: 0, triangles: 0, roofs: 0, ms: 0 };

  // ---- the volumes of the group, in plan metres relative to the origin
  const vols = [];
  const index = new EdgeIndex();
  for (let ti = 0; ti < opts.tiles.length; ti++) {
    const t = opts.tiles[ti];
    for (const b of t.list || []) {
      if (!b || !Array.isArray(b.p) || !b.p.length || replaced.has(b.id)) {
        stats.skipped++;
        continue;
      }
      const rings = ringsOf(b, t.i, t.j, T, oe, on);
      const area = signedArea(rings[0]);
      if (!(area > 0.5)) {
        stats.skipped++;
        continue;
      }
      const radial = RADIAL.has(b.rs);
      const h = Math.max(0.5, Number(b.h) || 0);
      const mh = Math.max(0, Math.min(h - 0.5, Number(b.mh) || 0));
      let rh = Math.max(0, Number(b.rh) || 0);
      if (b.rs === 'flat') rh = 0;
      if (rh > h - mh - 0.2) rh = Math.max(0, h - mh - 0.2);
      const vi = vols.length;
      vols.push({ b, ti, rings, h, mh, rh, eaves: h - rh, y0: mh > 0 ? mh : -SINK, radial, area, wf: null, emit: null });
      addEdges(index, vi, rings);
    }
  }

  // ---- party walls of the data's footprints: the flags for the colour ranks (the same at every detail)
  for (let vi = 0; vi < vols.length; vi++) {
    const v = vols[vi];
    v.shared = sharedWalls(index, vi, v.rings, vols);
    v.wf = v.shared.map((walls) => Uint8Array.from(walls, (w) => (w.cover > 0.6 ? PARTY : 0)));
  }
  const ranks = new Map();
  for (let ti = 0; ti < opts.tiles.length; ti++) {
    const list = [];
    for (const v of vols) if (v.ti === ti) list.push({ ...v.b, wf: v.wf });
    if (list.length < 2) continue;
    for (const [id, r] of tileColorRanks(list, style)) ranks.set(id, r);
  }

  // ---- what is drawn at this detail: small volumes left out, footprints simplified further
  let emitIndex = index;
  if (det.simplify > 0 || det.minArea > 0 || det.minHeight > 0) {
    emitIndex = new EdgeIndex();
    for (let vi = 0; vi < vols.length; vi++) {
      const v = vols[vi];
      const keep = v.radial || isGold(hexToRgb(v.b.rc)) || v.area >= det.minArea || v.h >= det.minHeight;
      if (!keep) {
        v.emit = null;
        stats.skipped++;
        continue;
      }
      let rings = v.rings;
      if (det.simplify > 0 && !v.radial) {
        const out = [];
        // never more than a fraction of the footprint's size, so a small tower keeps its shape
        const tol = Math.min(det.simplify, 0.15 * Math.sqrt(v.area));
        for (let r = 0; r < rings.length; r++) {
          const s = simplifyRing(rings[r], tol);
          if (s && Math.abs(signedArea(s)) > (r === 0 ? 0.5 : 60)) out.push(s);
          else if (r === 0) break;
        }
        rings = out.length ? out : null;
      }
      v.emit = rings;
      if (rings) addEdges(emitIndex, vi, rings);
      else stats.skipped++;
    }
    for (let vi = 0; vi < vols.length; vi++) {
      const v = vols[vi];
      if (!v.emit) continue;
      v.emitShared = sharedWalls(emitIndex, vi, v.emit, vols, true);
    }
  } else {
    for (const v of vols) {
      v.emit = v.rings;
      v.emitShared = v.shared;
    }
  }

  // ---- geometry, tile by tile
  const mb = new MeshBuf(FAR_LAYOUT, 4096);
  const tiles = [];
  let vStart = 0;
  for (let ti = 0; ti < opts.tiles.length; ti++) {
    const t = opts.tiles[ti];
    const start = mb.indexCount;
    for (; vStart < vols.length && vols[vStart].ti === ti; vStart++) {
      if (vols[vStart].emit) emitVolume(mb, vols[vStart], style, ranks, det, ground, oe, on, stats);
    }
    const count = mb.indexCount - start;
    tiles.push({ key: `${t.i}_${t.j}`, i: t.i, j: t.j, start, count });
  }
  const mesh = mb.finish();
  stats.triangles = mesh ? mesh.triangles : 0;
  stats.volumes = vols.filter((v) => v.emit).length;
  stats.ms = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) / 10;
  return { mesh, tiles, stats };
}

/** Is the wall from (ax, ay) to (bx, by) with outward normal (nx, ny) a street front? Plan metres. */
function streetFront(ground, ax, ay, bx, by, nx, ny, oe, on) {
  const L = Math.hypot(bx - ax, by - ay);
  const ts = L > 12 ? [0.2, 0.5, 0.8] : [0.5];
  for (const t of ts) {
    const px = ax + (bx - ax) * t + oe;
    const py = ay + (by - ay) * t + on;
    for (const d of [5, 9, 14]) {
      const c = ground(px + nx * d, py + ny * d);
      if (c === 1 || c === 2) return true;
    }
  }
  return false;
}

/**
 * A lattice mast: a volume far taller than wide (the TV tower, landmarks.md 2: 326 m, open steel lattice,
 * tapering, red-and-white top third). Its parts (the mast and the platforms on it) are drawn as tapering
 * prisms of `KIND_MAST`; the shader paints the bands by height.
 */
export function isMast(b, area, mh = 0) {
  const h = Number(b.h) || 0;
  return h > 150 && area < 1200 && (h - mh > 120 || mh > 100) && b.rs !== 'dome' && b.rs !== 'onion';
}

function emitMast(mb, v, stats) {
  const ring = v.emit[0];
  const n = ring.length >> 1;
  const [cx, cy] = centroid(ring);
  const y0 = v.mh > 0 ? v.mh : -SINK;
  const y1 = v.h;
  // the mast itself tapers to a third of its base; a platform keeps its width
  const taper = v.mh > 100 ? 1 : 0.33;
  const c = lin([200, 203, 205]);
  const seed = seedFrom('far', v.b.id) & 255;
  const flags = FLAG_SOVIET | FLAG_LANDMARK;
  let along = 0;
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    const ax = ring[2 * k], ay = ring[2 * k + 1];
    const bx = ring[2 * k1], by = ring[2 * k1 + 1];
    const tx0 = cx + (ax - cx) * taper, ty0 = cy + (ay - cy) * taper;
    const tx1 = cx + (bx - cx) * taper, ty1 = cy + (by - cy) * taper;
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 0.05) continue;
    // face normal of the slanted quad (world: x = plan x, z = -plan y)
    const ux = bx - ax, uz = -(by - ay);
    const wx = tx0 - ax, wy = y1 - y0, wz = -(ty0 - ay);
    let nx = 0 * wz - uz * wy;
    let ny = uz * wx - ux * wz;
    let nz = ux * wy - 0 * wx;
    const NL = Math.hypot(nx, ny, nz) || 1;
    nx /= NL;
    ny /= NL;
    nz /= NL;
    const vi = mb.vertices(4);
    put(mb, vi, ax, y0, -ay, nx, ny, nz, c, along, y0, KIND_MAST, 0, seed, flags);
    put(mb, vi + 1, bx, y0, -by, nx, ny, nz, c, along + L, y0, KIND_MAST, 0, seed, flags);
    put(mb, vi + 2, tx1, y1, -ty1, nx, ny, nz, c, along + L, y1, KIND_MAST, 0, seed, flags);
    put(mb, vi + 3, tx0, y1, -ty0, nx, ny, nz, c, along, y1, KIND_MAST, 0, seed, flags);
    mb.tri(vi, vi + 1, vi + 2);
    mb.tri(vi, vi + 2, vi + 3);
    along += L;
    stats.walls++;
  }
  // the cap
  const top = new Float64Array(n * 2);
  for (let k = 0; k < n; k++) {
    top[2 * k] = cx + (ring[2 * k] - cx) * taper;
    top[2 * k + 1] = cy + (ring[2 * k + 1] - cy) * taper;
  }
  const { verts, tris } = triangulate([top]);
  const base = mb.vertices(verts.length >> 1);
  for (let k = 0; k < verts.length >> 1; k++) put(mb, base + k, verts[2 * k], y1, -verts[2 * k + 1], 0, 1, 0, c, 0, y1, KIND_MAST, 0, seed, flags);
  for (let t = 0; t < tris.length; t += 3) mb.tri(base + tris[t], base + tris[t + 1], base + tris[t + 2]);
}

function emitVolume(mb, v, style, ranks, det, ground, oe, on, stats) {
  if (isMast(v.b, v.area, v.mh)) {
    emitMast(mb, v, stats);
    return;
  }
  const b = v.b;
  const col = farColors(b, style, ranks.get(b.id) || 0);
  const seed = seedFrom('far', b.id) & 255;
  const era = b.era === 'modern' ? FLAG_MODERN : b.era === 'soviet' ? FLAG_SOVIET : 0;
  const flags = era | (v.radial || col.gold ? FLAG_LANDMARK : 0);
  const lv = Math.max(0, Math.min(255, Math.round(Number(b.lv) || 0)));
  // storeys are counted from the foot of the volume (the ground, or `mh` for a raised part): uv.y
  const foot = Math.max(0, v.mh);
  const wallH = v.eaves - foot;
  const storeyH = lv > 0 ? wallH / lv : wallH;
  const windows = !b.nw && lv > 0 && storeyH <= MAX_STOREY && storeyH >= 2.2 && wallH > 2;
  const sv = { foot, storeyH: windows ? storeyH : 0 };
  const glass = b.ar === 'contemporary' && windows && hexToRgb(b.c) === null && seedFrom('glass', b.id) % 3 === 0;

  const wallLin = lin(col.goldWall ? GOLD : col.wall);
  const courtLin = lin(col.court);
  const partyLin = lin(col.party);
  const roofLin = lin(col.gold ? GOLD : col.roof);
  const rings = v.emit;
  const flagsOut = [];

  // ---- walls
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const n = ring.length >> 1;
    const wf = new Uint8Array(n);
    flagsOut.push(wf);
    let along = 0;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ax = ring[2 * k];
      const ay = ring[2 * k + 1];
      const bx = ring[2 * k1];
      const by = ring[2 * k1 + 1];
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 0.05) continue;
      const nx = (by - ay) / L;
      const ny = -(bx - ax) / L;
      const sw = v.emitShared[r][k];
      if (sw.cover > 0.6) wf[k] = PARTY;
      let y0 = v.y0;
      let kind;
      let c;
      if (sw.cover > 0.8 && sw.top >= v.eaves - 0.3 && sw.base <= v.y0 + 0.3) {
        // against a neighbour at least as high: never seen
        stats.hiddenWalls++;
        along += L;
        continue;
      }
      if (sw.cover > 0.8 && sw.base <= v.y0 + 0.3 && sw.top > y0) {
        // against a lower neighbour: only the part above it shows, a blind firewall
        y0 = sw.top;
        kind = KIND_BLIND;
        c = partyLin;
        stats.partyWalls++;
      } else if (col.goldWall) {
        kind = KIND_GOLD;
        c = wallLin;
      } else if (!windows) {
        kind = KIND_BLIND;
        c = wallLin;
      } else if (glass) {
        kind = KIND_GLASS;
        c = wallLin;
      } else {
        const street = ground ? streetFront(ground, ax, ay, bx, by, nx, ny, oe, on) : r === 0;
        kind = street ? KIND_WALL : KIND_COURT;
        c = street ? wallLin : courtLin;
      }
      if (v.eaves - y0 < 0.05) {
        along += L;
        continue;
      }
      wallQuad(mb, ax, ay, bx, by, nx, ny, y0, v.eaves, along, L, sv, c, kind, lv, seed, flags);
      stats.walls++;
      along += L;
    }
  }

  // ---- roof: the shape of the data, ending against the walls it shares with neighbours as at the near level
  let res = null;
  const shape = v.rh > 0.05 ? b.rs : 'flat';
  try {
    res = buildRoof(rings, { shape, rh: v.rh, detail: det.roofDetail, b, flags: flagsOut, asMapped: true });
  } catch {
    res = null;
  }
  if (!res || !res.roof.length) res = { roof: flatRoof(rings), wall: [], built: 'flat', shape: 'flat' };
  stats.roofs++;
  const smooth = v.radial && res.built === 'radial' && res.shape !== 'pyramidal';
  emitSoup(mb, res.roof, v.eaves, col.gold ? KIND_GOLD : KIND_ROOF, roofLin, lv, seed, flags, smooth);
  if (res.wall && res.wall.length) emitGables(mb, res.wall, v.eaves, sv, col.goldWall ? KIND_GOLD : KIND_BLIND, wallLin, lv, seed, flags);
}

function flatRoof(rings) {
  const { verts, tris } = triangulate(rings);
  const out = [];
  for (const t of tris) out.push(verts[2 * t], verts[2 * t + 1], 0, 0, 0);
  return out;
}

function put(mb, v, x, y, z, nx, ny, nz, c, u, w, kind, lv, seed, flags) {
  const a = mb.a;
  const p = v * 3;
  a.position[p] = x;
  a.position[p + 1] = y;
  a.position[p + 2] = z;
  a.normal[p] = q8(nx);
  a.normal[p + 1] = q8(ny);
  a.normal[p + 2] = q8(nz);
  a.color[p] = c[0];
  a.color[p + 1] = c[1];
  a.color[p + 2] = c[2];
  a.uv[v * 2] = u;
  a.uv[v * 2 + 1] = w;
  const f = v * 4;
  a.aFar[f] = kind;
  a.aFar[f + 1] = lv;
  a.aFar[f + 2] = seed;
  a.aFar[f + 3] = flags;
}

/** Storey coordinate of a height: storeys above the foot of the volume (0 without a window grid). */
function storeyAt(sv, y) {
  return sv.storeyH > 0 ? (y - sv.foot) / sv.storeyH : -1;
}

/**
 * One wall quad. Plan (ax, ay) -> (bx, by) with the interior on the left; outward plan normal (nx, ny).
 * World: x = plan x, z = -plan y. Counter-clockwise seen from outside.
 */
function wallQuad(mb, ax, ay, bx, by, nx, ny, y0, y1, along, L, sv, c, kind, lv, seed, flags) {
  const v = mb.vertices(4);
  const s0 = storeyAt(sv, y0);
  const s1 = storeyAt(sv, y1);
  put(mb, v, ax, y0, -ay, nx, 0, -ny, c, along, s0, kind, lv, seed, flags);
  put(mb, v + 1, bx, y0, -by, nx, 0, -ny, c, along + L, s0, kind, lv, seed, flags);
  put(mb, v + 2, bx, y1, -by, nx, 0, -ny, c, along + L, s1, kind, lv, seed, flags);
  put(mb, v + 3, ax, y1, -ay, nx, 0, -ny, c, along, s1, kind, lv, seed, flags);
  mb.tri(v, v + 1, v + 2);
  mb.tri(v, v + 2, v + 3);
}

/** Roof soup of `buildRoof` (x, y, h, u, v per vertex) at the eaves height. */
function emitSoup(mb, soup, eaves, kind, c, lv, seed, flags, smooth) {
  const S = 5;
  const n = soup.length / S;
  if (n < 3) return;
  let normals = null;
  if (smooth) normals = smoothNormals(soup);
  const v0 = mb.vertices(n);
  for (let t = 0; t < n; t += 3) {
    const a = t * S;
    const b = a + S;
    const cc = b + S;
    // world positions
    const ax = soup[a], ay = eaves + soup[a + 2], az = -soup[a + 1];
    const bx = soup[b], by = eaves + soup[b + 2], bz = -soup[b + 1];
    const cx = soup[cc], cy = eaves + soup[cc + 2], cz = -soup[cc + 1];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const wx = cx - ax, wy = cy - ay, wz = cz - az;
    let fx = uy * wz - uz * wy;
    let fy = uz * wx - ux * wz;
    let fz = ux * wy - uy * wx;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl;
    fy /= fl;
    fz /= fl;
    const P = [ax, ay, az, bx, by, bz, cx, cy, cz];
    for (let k = 0; k < 3; k++) {
      const vi = v0 + t + k;
      let nx = fx, ny = fy, nz = fz;
      if (normals) {
        nx = normals[(t + k) * 3];
        ny = normals[(t + k) * 3 + 1];
        nz = normals[(t + k) * 3 + 2];
      }
      put(mb, vi, P[3 * k], P[3 * k + 1], P[3 * k + 2], nx, ny, nz, c, 0, -1, kind, lv, seed, flags);
    }
    mb.tri(v0 + t, v0 + t + 1, v0 + t + 2);
  }
}

/** Gable and firewall faces above the eaves (`wall` soup of `buildRoof`: x, y, h, edge, along). */
function emitGables(mb, soup, eaves, sv, kind, c, lv, seed, flags) {
  const S = 5;
  const n = soup.length / S;
  if (n < 3) return;
  const v0 = mb.vertices(n);
  for (let t = 0; t < n; t += 3) {
    const P = [];
    for (let k = 0; k < 3; k++) {
      const o = (t + k) * S;
      P.push(soup[o], eaves + soup[o + 2], -soup[o + 1], soup[o + 4]);
    }
    const ux = P[4] - P[0], uy = P[5] - P[1], uz = P[6] - P[2];
    const wx = P[8] - P[0], wy = P[9] - P[1], wz = P[10] - P[2];
    let fx = uy * wz - uz * wy;
    let fy = uz * wx - ux * wz;
    let fz = ux * wy - uy * wx;
    const fl = Math.hypot(fx, fy, fz) || 1;
    for (let k = 0; k < 3; k++) {
      const y = P[4 * k + 1];
      const s = storeyAt(sv, y);
      put(mb, v0 + t + k, P[4 * k], y, P[4 * k + 2], fx / fl, fy / fl, fz / fl, c, P[4 * k + 3], s, kind, lv, seed, flags);
    }
    mb.tri(v0 + t, v0 + t + 1, v0 + t + 2);
  }
}

/** Smooth normals of a roof soup (radial roofs): averaged over coincident vertices, area weighted. */
function smoothNormals(soup) {
  const S = 5;
  const n = soup.length / S;
  const sum = new Map();
  const keys = new Array(n);
  const out = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const a = t * S;
    const b = a + S;
    const c = b + S;
    // world frame: (x, h, -y)
    const ux = soup[b] - soup[a], uy = soup[b + 2] - soup[a + 2], uz = -(soup[b + 1] - soup[a + 1]);
    const wx = soup[c] - soup[a], wy = soup[c + 2] - soup[a + 2], wz = -(soup[c + 1] - soup[a + 1]);
    const fx = uy * wz - uz * wy;
    const fy = uz * wx - ux * wz;
    const fz = ux * wy - uy * wx;
    for (let k = 0; k < 3; k++) {
      const o = (t + k) * S;
      const key = `${Math.round(soup[o] * 50)},${Math.round(soup[o + 1] * 50)},${Math.round(soup[o + 2] * 50)}`;
      keys[t + k] = key;
      let s = sum.get(key);
      if (!s) sum.set(key, (s = [0, 0, 0]));
      s[0] += fx;
      s[1] += fy;
      s[2] += fz;
      out[(t + k) * 3] = fx;
      out[(t + k) * 3 + 1] = fy;
      out[(t + k) * 3 + 2] = fz;
    }
  }
  for (let v = 0; v < n; v++) {
    const s = sum.get(keys[v]);
    const fl = Math.hypot(out[v * 3], out[v * 3 + 1], out[v * 3 + 2]) || 1;
    const sl = Math.hypot(s[0], s[1], s[2]) || 1;
    // keep a crease where the face turns sharply away from the average (the rim of a dome on its drum)
    const cos = (out[v * 3] * s[0] + out[v * 3 + 1] * s[1] + out[v * 3 + 2] * s[2]) / (fl * sl);
    if (cos > 0.5) {
      out[v * 3] = s[0] / sl;
      out[v * 3 + 1] = s[1] / sl;
      out[v * 3 + 2] = s[2] / sl;
    } else {
      out[v * 3] /= fl;
      out[v * 3 + 1] /= fl;
      out[v * 3 + 2] /= fl;
    }
  }
  return out;
}

/**
 * The tiles of a group in the order their index ranges are written, and the group's origin.
 * Groups are `size` x `size` tiles aligned on the tile range's minimum corner.
 * @param {{iMin: number, jMin: number, iMax: number, jMax: number}} range inclusive tile range of the city
 * @param {number} size tiles per group side
 * @returns {{key: string, gi: number, gj: number, i0: number, j0: number, i1: number, j1: number}[]}
 */
export function farGroups(range, size) {
  const out = [];
  for (let i0 = range.iMin; i0 <= range.iMax; i0 += size) {
    for (let j0 = range.jMin; j0 <= range.jMax; j0 += size) {
      const gi = (i0 - range.iMin) / size;
      const gj = (j0 - range.jMin) / size;
      out.push({ key: `${gi}_${gj}`, gi, gj, i0, j0, i1: Math.min(range.iMax, i0 + size - 1), j1: Math.min(range.jMax, j0 + size - 1) });
    }
  }
  return out;
}

/**
 * Pick the index ranges to draw: the tiles for which `visible(k)` is true, copied to the front of `dst`.
 * @param {Uint16Array|Uint32Array} src the full index, sorted by tile
 * @param {Uint16Array|Uint32Array} dst same length
 * @param {{start: number, count: number}[]} tiles
 * @param {(k: number) => boolean} visible
 * @returns {number} indices to draw
 */
export function compactTiles(src, dst, tiles, visible) {
  let n = 0;
  let runStart = -1;
  let runEnd = -1;
  const flush = () => {
    if (runEnd > runStart) {
      if (runStart !== n) dst.set(src.subarray(runStart, runEnd), n);
      else if (dst !== src) dst.set(src.subarray(runStart, runEnd), n);
      n += runEnd - runStart;
    }
  };
  for (let k = 0; k < tiles.length; k++) {
    const t = tiles[k];
    if (!t.count || !visible(k)) continue;
    if (t.start === runEnd) runEnd += t.count;
    else {
      flush();
      runStart = t.start;
      runEnd = t.start + t.count;
    }
  }
  flush();
  return n;
}
