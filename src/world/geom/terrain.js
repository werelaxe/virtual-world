/**
 * Mesh builder for the ground of one tile (DOM-free: runs in a worker, and in node for the unit tests):
 * raised land with kerb faces, the areas that lie on it, the roadway, the water surface with embankment
 * walls, bridge decks, and the lookup data behind `ctx.world.ground`.
 *
 * All meshes are in tile-local metres (x east, y up, z south, origin at the tile's south-west corner) and
 * share one vertex layout: `position` Float32 x3, `normal` Int8 x3 normalised, `color` Uint8 x3 normalised
 * (linear, the mean colour of the surface), `aGround` Uint8 x4 (not normalised):
 * - `x` = GROUND_KIND;
 * - `y` = index of the road surface (SURFACES) on roads, of the area kind (AREA_KINDS) on areas;
 * - `z` = material code (`MAT` of src/world/roads/surfaces.js): which procedural surface the shader draws;
 * - `w` = lay direction of oriented paving as a byte, `angle / pi * 256` with the angle measured in the plan
 *   from east towards north: the street axis for slabs and setts, the edge direction on kerbs; on worn lawn
 *   (`MAT.WORN`) how worn it is (230 next to the path, 100 further out).
 *
 * Near tiles only: the land behind each crossing slopes down to `RAMP_LOW` over the dropped kerb
 * (GROUND_KIND.RAMP, src/world/roads/ramps.js; the kerb face comes down with it), the asphalt of yard lanes is
 * told apart from the street roadway (`MAT.YARD`), and lawns along paths are trodden to earth (`MAT.WORN`).
 *
 * Land, areas and roadway are one mesh without coplanar faces: the areas are cut out of the land
 * (src/world/roads/clipping.js), so nothing has to be drawn as a decal and a tile is one draw call.
 * Pavements are split further by rule: granite slabs within reach of a parade street, stone flags along the
 * canals (docs/style/street.md 9.5), the city's plaza pattern (9.6).
 *
 * In a city with hills (`tile.h`, src/world/relief/field.js) heights stay those over the local ground and the shader adds
 * the hill; the polygons are cut along its lattice before they are triangulated (`cutPolygon`), upright faces after, the
 * water lies at `-drop` and the bed under it. Without `tile.h` nothing of this runs.
 */
import { MeshBuf } from './meshbuf.js';
import { triangulate, polygonArea, centroid, pointInRings } from './poly.js';
import { buildPolyGrid, classify, buildItemGrid } from './grid.js';
import { clipTrianglesByLevels, cutPolygon, latticeCrossings } from './clip.js';
import { cut, fieldOf, STEP } from '../relief/field.js';
import { gravelAreas } from './gravel.js';
import { closestOnPolyline, polylineLength, distSqToSegment, pointInRing } from '../../core/geo.js';
import { deckProfile } from '../bridges.js';
import { closeNotches, deckPlans, guardedEdges, guardSegs, slits, wallLine } from '../bridges/edges.js';
import {
  hexToRgb,
  srgbToLinearByte,
  KERB_COLOR,
  EMBANKMENT_COLOR,
  WATER_COLOR,
  DECK_COLOR,
  DECK_SIDE_COLOR,
} from '../palette.js';
import { MAT, roadMat, areaMat, matColor, areaMatColor, dominantAngle, angleByte, isDrivable, wayTier } from '../roads/surfaces.js';
import { difference, intersection, bufferLines, bufferPolygons } from '../roads/clipping.js';
import { offsetPolyline } from './offset.js';
import { tileWells, wellIslands, wellRows } from '../roads/wells.js';
import { tileCrossings, tileRamps, densifyNearRamps, rampHeight, rampPolygons, rampBoxes } from '../roads/ramps.js';

/** Depth of the river bed below the water surface, metres: embankment walls go down to it. */
export const WATER_BED_DEPTH = 1.4;
/** Height and thickness of the simple bridge parapet, metres. */
export const PARAPET_HEIGHT = 1.0;
export const PARAPET_WIDTH = 0.3;

/** Values of `aGround.x`. */
export const GROUND_KIND = Object.freeze({
  LAND: 0,
  ROAD: 1,
  KERB: 2,
  EMBANKMENT: 3,
  AREA: 4,
  WATER: 5,
  DECK: 6,
  DECK_SIDE: 7,
  PARAPET: 8,
  BED: 9,
  /** Sloped asphalt apron that replaces the kerb face along yard lanes and on squares. */
  APRON: 10,
  /** Dropped kerb at a pedestrian crossing: the lowered kerb stone and the pavement ramp behind it. */
  RAMP: 11,
});
/** Road surfaces of the data format, indexed by `aGround.y` on roads and by `polyAttr` in the query data. */
export const SURFACES = Object.freeze(['asphalt', 'sett', 'paving_stones', 'concrete', 'gravel', 'ground', 'wood', 'metal']);
/** Area kinds of the data format, indexed by `aGround.y` on areas. */
export const AREA_KINDS = Object.freeze([
  'steps', 'footway', 'platform', 'pier', 'flowerbed', 'playground', 'pitch', 'sand', 'scrub', 'grass', 'parking',
  'pedestrian', 'forest', 'garden', 'cemetery', 'railway', 'construction', 'industrial', 'park',
]);
/** Water kinds, indexed by `polyAttr` of water polygons in the query data. */
export const WATER_KINDS = Object.freeze(['water', 'river', 'canal', 'pond', 'lake', 'sea']);

const LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  aGround: [Uint8Array, 4],
};

const linear = (hex) => {
  const c = hexToRgb(hex) || [128, 128, 128];
  return [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
};
const linearRgb = (c) => [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));

function put(mb, v, x, y, z, nx, ny, nz, c, kind, sub, mat = 0, ang = 0) {
  const a = mb.a;
  a.position[v * 3] = x;
  a.position[v * 3 + 1] = y;
  a.position[v * 3 + 2] = z;
  a.normal[v * 3] = q8(nx);
  a.normal[v * 3 + 1] = q8(ny);
  a.normal[v * 3 + 2] = q8(nz);
  a.color[v * 3] = c[0];
  a.color[v * 3 + 1] = c[1];
  a.color[v * 3 + 2] = c[2];
  a.aGround[v * 4] = kind;
  a.aGround[v * 4 + 1] = sub;
  a.aGround[v * 4 + 2] = mat;
  a.aGround[v * 4 + 3] = ang;
}

/**
 * The lawn a crack in the plan belongs to: a polygon (flat rings in centimetres) without holes, on average under
 * 0.3 m wide, that has one of `lawns` just past its longest side.
 */
function lawnOfCrack(p, lawns) {
  const r = p[0];
  if (p.length > 1) return null;
  let area = 0, around = 0, best = 0, at = 0;
  for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) {
    area += r[j] * r[k + 1] - r[k] * r[j + 1];
    const l = Math.hypot(r[k] - r[j], r[k + 1] - r[j + 1]);
    around += l;
    if (l > best) {
      best = l;
      at = k;
    }
  }
  const wide = Math.abs(area) / (around || 1);
  if (wide > 30) return null;
  const j = at ? at - 2 : r.length - 2;
  const mx = (r[at] + r[j]) / 2, my = (r[at + 1] + r[j + 1]) / 2;
  const nx = (r[at + 1] - r[j + 1]) / (best || 1), ny = (r[j] - r[at]) / (best || 1);
  for (const d of [8, -8, 2 * wide + 8, -2 * wide - 8]) {
    for (const a of lawns) if (pointInRings(mx + nx * d, my + ny * d, a.p)) return a;
  }
  return null;
}

/** How far the triangles of a piece may cover more or less than the piece itself, square centimetres. */
const COVER_TOL = 1500;

/** Do the triangles cover the polygon and nothing else? */
function covers(rings, { verts, tris }) {
  let a = 0;
  for (let k = 0; k < tris.length; k += 3) {
    const p = tris[k] * 2;
    const q = tris[k + 1] * 2;
    const r = tris[k + 2] * 2;
    a += Math.abs((verts[q] - verts[p]) * (verts[r + 1] - verts[p + 1]) - (verts[r] - verts[p]) * (verts[q + 1] - verts[p + 1])) / 2;
  }
  return Math.abs(a - Math.abs(polygonArea(rings))) <= COVER_TOL;
}

/**
 * The triangles of a piece of the ground. On whole centimetres what is left of the land beside an area is often joined
 * by strips of no width whose two sides cross each other; triangulated as it is, such a piece covered its neighbours
 * (asphalt over the slabs along the kerb). It is opened then: strips under 4 cm go, the rest stays as it was.
 * @param {ArrayLike<number>[]} rings centimetres
 * @returns {Array<{verts: number[], tris: number[]}>}
 */
export function groundTriangles(rings) {
  const whole = triangulate(rings);
  if (covers(rings, whole)) return [whole];
  const out = [];
  for (const p of bufferPolygons(bufferPolygons([rings], -2), 2)) {
    const t = triangulate(p);
    if (covers(p, t)) out.push(t);
    else for (const q of bufferPolygons(bufferPolygons([p], -5), 5)) out.push(triangulate(q));
  }
  return out;
}

/**
 * The triangles of a piece of the ground on a hill: as `groundTriangles`, and none crosses a line of the lattice of the
 * relief. (Where even the opened piece has an outline that crosses itself it comes back whole, for the cut of the
 * finished mesh.)
 * @param {ArrayLike<number>[]} rings centimetres @param {number} step of the lattice, centimetres
 */
export function hillTriangles(rings, step) {
  const whole = cutPolygon(rings, step);
  if (whole && covers(rings, whole)) return [whole];
  const out = [];
  for (const p of bufferPolygons(bufferPolygons([rings], -2), 2)) {
    const t = cutPolygon(p, step);
    if (t && covers(p, t)) out.push(t);
    else for (const q of groundTriangles(p)) out.push(q);
  }
  return out;
}

/**
 * A flat polygon (rings in centimetres) at height `y`, facing up; with `hOf(x, y)` (plan metres) the height of
 * every vertex comes from that function instead (the gentle slopes of dropped kerbs). `lattice`: step of the relief
 * lattice in centimetres, 0 in a flat city.
 */
function flatPolygon(mb, rings, y, color, kind, sub, mat = 0, ang = 0, hOf = null, lattice = 0) {
  for (const { verts, tris } of lattice ? hillTriangles(rings, lattice) : groundTriangles(rings)) {
    const n = verts.length >> 1;
    const v0 = mb.vertices(n);
    for (let k = 0; k < n; k++) {
      const h = hOf ? hOf(verts[2 * k] / 100, verts[2 * k + 1] / 100) : y;
      put(mb, v0 + k, verts[2 * k] / 100, h, -verts[2 * k + 1] / 100, 0, 1, 0, color, kind, sub, mat, ang);
    }
    for (let k = 0; k < tris.length; k += 3) mb.tri(v0 + tris[k], v0 + tris[k + 1], v0 + tris[k + 2]);
  }
}

/**
 * A quad along the plan segment a -> b (metres), facing the right-hand side of that direction (the outside
 * of a counter-clockwise ring): vertical, or leaning outwards when its foot is pushed out by `out` metres.
 */
function wallQuad(mb, ax, ay, bx, by, a0, a1, b0, b1, color, kind, mat = 0, ang = 0, out = 0) {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  let nx = dy / l;
  let ny = 0;
  let nz = dx / l;
  const ox = (dy / l) * out;
  const oy = (-dx / l) * out;
  if (out > 0) {
    // the face of a slope: rise (a1 - a0) over the run `out`
    const rise = Math.max(1e-6, a1 - a0);
    const k = Math.hypot(rise, out);
    nx = (nx * rise) / k;
    nz = (nz * rise) / k;
    ny = out / k;
  }
  const v = mb.vertices(4);
  put(mb, v, ax + ox, a0, -(ay + oy), nx, ny, nz, color, kind, 0, mat, ang);
  put(mb, v + 1, bx + ox, b0, -(by + oy), nx, ny, nz, color, kind, 0, mat, ang);
  put(mb, v + 2, bx, b1, -by, nx, ny, nz, color, kind, 0, mat, ang);
  put(mb, v + 3, ax, a1, -ay, nx, ny, nz, color, kind, 0, mat, ang);
  mb.quad(v, v + 1, v + 2, v + 3);
}

function onBorder(ax, ay, bx, by, S) {
  return (
    (ax <= 1 && bx <= 1) || (ax >= S - 1 && bx >= S - 1) || (ay <= 1 && by <= 1) || (ay >= S - 1 && by >= S - 1)
  );
}

/**
 * Walk the edges of a polygon and report, for every stretch that is not a tile-border cut, what lies on the
 * outside: `emit(ax, ay, bx, by, kind)` in metres with kind 0 nothing known (land, or outside the tile),
 * 1 road, 2 water.
 */
function outsideOfEdges(rings, S, grid, polyKind, emit) {
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = ring[j];
      const ay = ring[j + 1];
      const bx = ring[i];
      const by = ring[i + 1];
      if (onBorder(ax, ay, bx, by, S)) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const L = Math.hypot(dx, dy);
      if (L < 0.5) continue;
      const ox = (dy / L) * 4; // 4 cm to the right: outside
      const oy = (-dx / L) * 4;
      const m = Math.max(1, Math.ceil(L / 300));
      let spanStart = 0;
      let spanKind = -1;
      for (let s = 0; s <= m; s++) {
        let kind = -1;
        if (s < m) {
          const t = (s + 0.5) / m;
          const px = ax + dx * t + ox;
          const py = ay + dy * t + oy;
          if (px < 0 || py < 0 || px > S || py > S) kind = 0;
          else {
            const p = classify(grid, px, py);
            kind = p < 0 ? 0 : polyKind[p];
          }
        }
        if (kind !== spanKind) {
          if (spanKind > 0) {
            const t0 = spanStart / m;
            const t1 = s / m;
            emit((ax + dx * t0) / 100, (ay + dy * t0) / 100, (ax + dx * t1) / 100, (ay + dy * t1) / 100, spanKind);
          }
          spanStart = s;
          spanKind = kind;
        }
      }
    }
  }
}

/**
 * City rules of the ground: plain data, made by `src/cities/<id>/ground.js` and handed to the workers.
 * @typedef {Object} GroundSpecial
 * @property {number[][]} [parade] centre lines of the parade (tier A) streets, each
 *   `[halfWidth, e0, n0, e1, n1, ...]` in planar metres
 * @property {number} [paradeReach] metres of pavement beside a parade roadway that are granite slabs (9)
 * @property {Array<{ring: number[], angle?: number}>} [plazas] outlines (planar metres, flat e/n) of the squares
 *   paved with the city's plaza pattern, and the direction of the pattern (radians from east towards north)
 * @property {number} [yardReach] pavement farther than this from every street is courtyard ground (14)
 * @property {Array} [gravel] zones (planar metres) inside which mapped lawn is gravel (gravel.js `gravelAreas`)
 */

/**
 * @typedef {Object} TerrainOptions
 * @property {'near'|'mid'} [lod] `mid`: no kerb faces, no parapets, no material lookup
 * @property {number} i tile index
 * @property {number} j tile index
 * @property {number} [tileSize] metres (250)
 * @property {number} [curbHeight] (0.15)
 * @property {number} [waterLevel] (-2.6)
 * @property {GroundSpecial} [special]
 */

/**
 * @typedef {Object} GroundQuery
 * @property {import('./grid.js').PolyGrid} grid road and water polygons, tile centimetres (x east, y north)
 * @property {Uint8Array} polyKind per polygon: 1 road, 2 water
 * @property {Uint8Array} polyAttr per polygon: index into SURFACES (roads) or WATER_KINDS (water)
 * @property {Uint8Array} polyMat per polygon of `grid`: material code `MAT` (roads; 0 on water)
 * @property {import('./grid.js').PolyGrid|null} matGrid the pieces of the land (pavement zones and areas); null at `mid`
 * @property {Uint8Array|null} matAttr per piece of `matGrid`: material code `MAT`
 * @property {Array<{id: number, k: string, mat: number, rings: Float32Array[], bbox: number[], ax: Float64Array, L: number, rise: number, ramp: number, th: number}>} decks
 *   bridge deck pieces: rings and bbox `[minX, minY, maxX, maxY]` in tile centimetres, axis in absolute metres
 * @property {Float32Array|null} wells stair wells of underpasses (src/world/roads/wells.js `wellHeight`), near LOD
 * @property {Float32Array} ramps dropped kerbs at the crossings (src/world/roads/ramps.js: `rampHeight` gives the
 *   height of the land near them); empty at `mid`
 * @property {Float32Array} segs parapet segments for collision, `x1, z1, x2, z2, y0, y1` (tile-local metres)
 * @property {import('./grid.js').ItemGrid|null} segGrid
 */

const EMPTY_RAMPS = new Float32Array(0);
const PAVED_SURFACES = new Set([undefined, null, '', 'asphalt', 'paving_stones', 'concrete']);
/** How far the slope of a yard lane's edge runs out over the asphalt at the full kerb height, metres. */
const APRON_RUN = 0.32;

const YARD_CLASSES = new Set(['service', 'living_street', 'track']);

/** Lines of `special.parade` that reach the tile, in tile centimetres, with their reach. */
function paradeLines(special, e0, n0, T) {
  const lines = [];
  const deltas = [];
  if (!special || !Array.isArray(special.parade)) return { lines, deltas };
  const reach = special.paradeReach > 0 ? special.paradeReach : 9;
  for (const pl of special.parade) {
    const d = pl[0] + reach;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let k = 1; k + 1 < pl.length; k += 2) {
      if (pl[k] < minX) minX = pl[k];
      if (pl[k] > maxX) maxX = pl[k];
      if (pl[k + 1] < minY) minY = pl[k + 1];
      if (pl[k + 1] > maxY) maxY = pl[k + 1];
    }
    if (maxX < e0 - d || minX > e0 + T + d || maxY < n0 - d || minY > n0 + T + d) continue;
    const out = [];
    for (let k = 1; k + 1 < pl.length; k += 2) out.push(Math.round((pl[k] - e0) * 100), Math.round((pl[k + 1] - n0) * 100));
    lines.push(out);
    deltas.push(d * 100);
  }
  return { lines, deltas };
}

/** Direction (radians, `[0, pi)`) of the line of `lines` that passes closest to a point. */
function nearestLineAngle(lines, x, y) {
  let best = Infinity;
  let ang = 0;
  for (const pl of lines) {
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const d = distSqToSegment(x, y, pl[k], pl[k + 1], pl[k + 2], pl[k + 3]);
      if (d < best) {
        best = d;
        ang = Math.atan2(pl[k + 3] - pl[k + 1], pl[k + 2] - pl[k]);
      }
    }
  }
  ang %= Math.PI;
  return ang < 0 ? ang + Math.PI : ang;
}

/** The drivable ways of a tile on the ground, for deciding what a kerb belongs to. */
function streetIndex(tile) {
  const out = [];
  for (const w of tile.ways || []) {
    if (!w || !Array.isArray(w.pl) || w.pl.length < 4 || w.br || !isDrivable(w.k)) continue;
    const pl = w.pl;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let k = 0; k < pl.length; k += 2) {
      if (pl[k] < minX) minX = pl[k];
      if (pl[k] > maxX) maxX = pl[k];
      if (pl[k + 1] < minY) minY = pl[k + 1];
      if (pl[k + 1] > maxY) maxY = pl[k + 1];
    }
    out.push({ pl, half: (w.w > 0 ? w.w : 4) * 50, yard: YARD_CLASSES.has(w.k) || !!w.tn, minX, minY, maxX, maxY });
  }
  return out;
}

/** True when the roadway beside a point (tile centimetres) belongs to a yard lane and not to a street. */
function isYardKerb(streets, x, y) {
  let best = 500; // a kerb lies within the half width of its way, give or take
  let yard = false;
  for (const s of streets) {
    const r = s.half + best;
    if (x < s.minX - r || x > s.maxX + r || y < s.minY - r || y > s.maxY + r) continue;
    const pl = s.pl;
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const d = Math.sqrt(distSqToSegment(x, y, pl[k], pl[k + 1], pl[k + 2], pl[k + 3])) - s.half;
      // A street wins over a yard lane at the same distance: the mouth of a lane has the street's kerb.
      if (d < best - (s.yard ? 0 : 60)) {
        best = Math.max(d, -1e9);
        yard = s.yard;
      }
    }
  }
  return yard;
}

/**
 * The kerb lines of a tile: the edges of the land along the roadway, joined into polylines in the order of
 * the land rings, so the land is on the left of a line and the roadway on its right. The same edges get a kerb
 * face (or an apron, for `yard` lines) from `buildTerrain`.
 * @param {Object} tile decoded Tile of the data format
 * @param {{tileSize?: number, special?: GroundSpecial, i?: number, j?: number}} [opts]
 * @returns {Array<{pts: number[], yard: boolean, closed: boolean}>} `pts` flat `x, y` in tile metres (y north)
 */
export function kerbLines(tile, opts = {}) {
  const T = opts.tileSize || 250;
  const S = T * 100;
  const okPoly = (p) => Array.isArray(p) && p.length && p[0].length >= 6;
  const polys = [];
  const kinds = [];
  for (const r of tile.roads || []) if (r && okPoly(r.p)) (polys.push(r.p), kinds.push(1));
  for (const w of tile.water || []) if (w && okPoly(w.p)) (polys.push(w.p), kinds.push(2));
  const grid = buildPolyGrid(S, 64, polys);
  const polyKind = Uint8Array.from(kinds);
  const streets = streetIndex(tile);
  const plazas = [];
  const special = opts.special;
  if (special && special.plazas && opts.i !== undefined) {
    for (const z of special.plazas) {
      const ring = [];
      for (let k = 0; k + 1 < z.ring.length; k += 2) ring.push((z.ring[k] - opts.i * T) * 100, (z.ring[k + 1] - opts.j * T) * 100);
      plazas.push(ring);
    }
  }
  const out = [];
  for (const p of (tile.land || []).filter(okPoly)) {
    for (const ring of p) {
      const first = out.length;
      let cur = null;
      outsideOfEdges([ring], S, grid, polyKind, (ax, ay, bx, by, kind) => {
        if (kind !== 1) {
          cur = null;
          return;
        }
        const mx = (ax + bx) * 50;
        const my = (ay + by) * 50;
        let yard = isYardKerb(streets, mx, my);
        for (const z of plazas) if (pointInRing(mx, my, z)) yard = true;
        const n = cur ? cur.pts.length : 0;
        if (cur && cur.yard === yard && Math.abs(cur.pts[n - 2] - ax) < 1e-6 && Math.abs(cur.pts[n - 1] - ay) < 1e-6) cur.pts.push(bx, by);
        else {
          cur = { pts: [ax, ay, bx, by], yard, closed: false };
          out.push(cur);
        }
      });
      // the ring closes: its last line may run on into its first
      if (out.length > first) {
        const a = out[out.length - 1];
        const b = out[first];
        const n = a.pts.length;
        if (Math.abs(a.pts[n - 2] - b.pts[0]) < 1e-6 && Math.abs(a.pts[n - 1] - b.pts[1]) < 1e-6 && a.yard === b.yard) {
          if (a === b) a.closed = true;
          else {
            b.pts = a.pts.concat(b.pts.slice(2));
            out.pop();
          }
        }
      }
    }
  }
  return out;
}

/**
 * @param {Object} tile decoded Tile of the data format
 * @param {TerrainOptions} opts
 * @returns {{land: Object|null, road: null, areas: null, water: Object|null, bridges: Object|null, query: GroundQuery, stats: Object}}
 *   meshes are `MeshData` (see meshbuf.js). `land` is the whole ground: bed, pavements, areas, roadway, kerb
 *   faces and embankment walls. `road` and `areas` are always null (kept for callers of the older layout).
 */
export function buildTerrain(tile, opts) {
  const near = opts.lod !== 'mid';
  const T = opts.tileSize || 250;
  const S = T * 100;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const waterLevel = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
  const bed = waterLevel - WATER_BED_DEPTH;
  const e0 = opts.i * T;
  const n0 = opts.j * T;
  const special = opts.special || null;
  // the hill under the tile: null in a flat city
  const field = fieldOf(tile);
  const lattice = field ? STEP * 100 : 0;
  /** Level of the water at a plan point (metres), and of the bed under it. */
  const waterAt = field ? (x, y) => field.waterY(x, -y) : () => waterLevel;
  const bedAt = field ? (x, y) => waterAt(x, y) - WATER_BED_DEPTH : () => bed;
  closeNotches(tile, T);
  const wells = tileWells(tile, T);
  if (wells.length) wellIslands(tile, wells);

  const okPoly = (p) => Array.isArray(p) && p.length && p[0].length >= 6;
  const roads = (tile.roads || []).filter((r) => r && okPoly(r.p));
  const waters = (tile.water || []).filter((w) => w && okPoly(w.p));
  const lands = (tile.land || []).filter(okPoly);
  const areas = gravelAreas((tile.areas || []).filter((a) => a && okPoly(a.p)), special && special.gravel, { i: opts.i, j: opts.j, tileSize: T });

  /* ---- city zones that reach this tile */
  const parade = paradeLines(special, e0, n0, T);
  const plazas = [];
  let plazaAngle = 0;
  for (const z of (special && special.plazas) || []) {
    const ring = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let k = 0; k + 1 < z.ring.length; k += 2) {
      const x = Math.round((z.ring[k] - e0) * 100);
      const y = Math.round((z.ring[k + 1] - n0) * 100);
      ring.push(x, y);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (ring.length < 6 || maxX < 0 || minX > S || maxY < 0 || minY > S) continue;
    plazas.push([ring]);
    plazaAngle = z.angle || 0;
  }
  const inPlaza = (x, y) => {
    for (const p of plazas) if (pointInRing(x, y, p[0])) return true;
    return false;
  };

  // Point location for roads and water; everything else is land.
  const polys = [];
  const kinds = [];
  const attrs = [];
  const mats = [];
  const roadMats = [];
  for (const r of roads) {
    let m = roadMat(r.s);
    if (m === MAT.SETT && plazas.length) {
      const c = centroid(r.p[0]);
      if (inPlaza(c[0], c[1])) m = MAT.PLAZA;
    }
    roadMats.push(m);
    polys.push(r.p);
    kinds.push(1);
    attrs.push(Math.max(0, SURFACES.indexOf(r.s)));
    mats.push(m);
  }
  for (const w of waters) {
    polys.push(w.p);
    kinds.push(2);
    attrs.push(Math.max(0, WATER_KINDS.indexOf(w.k)));
    mats.push(0);
  }
  const grid = buildPolyGrid(S, 64, polys);
  const polyKind = Uint8Array.from(kinds);
  const polyAttr = Uint8Array.from(attrs);
  const polyMat = Uint8Array.from(mats);

  const cKerb = linear(KERB_COLOR);
  const cEmb = linear(EMBANKMENT_COLOR);
  const cWater = linear(WATER_COLOR);

  /* ---- the pieces of the land: pavement zones and areas, no two overlapping */
  /** @type {Array<{p: number[][], kind: number, sub: number, mat: number, ang: number, c: number[]}>} */
  const pieces = [];
  const addPieces = (list, kind, sub, mat, ang, color) => {
    const c = color || linearRgb(matColor(mat));
    for (const p of list) pieces.push({ p, kind, sub, mat, c, ang: ang === undefined ? angleByte(dominantAngle(p, S)) : ang });
  };
  const lineAngle = (p) => {
    const c = centroid(p[0]);
    return angleByte(nearestLineAngle(parade.lines, c[0], c[1]));
  };

  let rest = areas.length ? difference(lands, areas.map((a) => a.p)) : lands;
  let paved = []; // areas that are pavement: they follow the zone they lie in
  for (const a of areas) {
    const ki = Math.max(0, AREA_KINDS.indexOf(a.k));
    if ((a.k === 'footway' || a.k === 'pedestrian') && (PAVED_SURFACES.has(a.s) || a.s === 'sett')) paved.push({ a, ki, p: [a.p] });
    else {
      const m = areaMat(a.k, a.s);
      addPieces([a.p], GROUND_KIND.AREA, ki, m, undefined, linearRgb(areaMatColor(a.k, a.s, m)));
    }
  }

  // Squares with the city's pattern.
  if (plazas.length) {
    const pa = angleByte(plazaAngle);
    addPieces(intersection(rest, plazas), GROUND_KIND.LAND, 0, MAT.PLAZA, pa);
    rest = difference(rest, plazas);
    for (const e of paved) {
      addPieces(intersection(e.p, plazas), GROUND_KIND.AREA, e.ki, MAT.PLAZA, pa);
      e.p = difference(e.p, plazas);
    }
  }
  // Granite slabs along the parade streets.
  if (parade.lines.length) {
    const zone = bufferLines(parade.lines, parade.deltas);
    for (const p of intersection(rest, zone)) addPieces([p], GROUND_KIND.LAND, 0, MAT.SLABS, lineAngle(p));
    rest = difference(rest, zone);
    for (const e of paved) {
      if (e.a.s === 'sett' || !e.p.length) continue;
      for (const p of intersection(e.p, zone)) addPieces([p], GROUND_KIND.AREA, e.ki, MAT.SLABS, lineAngle(p));
      e.p = difference(e.p, zone);
    }
  }
  for (const e of paved) {
    const m = areaMat(e.a.k, e.a.s);
    addPieces(e.p, GROUND_KIND.AREA, e.ki, m, undefined, linearRgb(areaMatColor(e.a.k, e.a.s, m)));
  }
  paved = null;
  // Stone along the water: slabs on the river embankments, old flags along the canals.
  for (const pass of [['river', 'sea'], ['canal']]) {
    const ws = waters.filter((w) => pass.includes(w.k)).map((w) => w.p);
    if (!ws.length || !rest.length) continue;
    const zone = bufferPolygons(ws, 340);
    addPieces(intersection(rest, zone), GROUND_KIND.LAND, 0, pass[0] === 'canal' ? MAT.FLAGS : MAT.SLABS);
    rest = difference(rest, zone);
  }
  // A crack beside a lawn, where the map draws the lawn and its path a hand apart, is trodden lawn, not asphalt.
  const lawns = areas.filter((a) => [MAT.GRASS, MAT.FOREST].includes(areaMat(a.k, a.s)));
  if (rest.length && lawns.length) {
    rest = rest.filter((p) => {
      const a = lawnOfCrack(p, lawns);
      if (!a) return true;
      const m = areaMat(a.k, a.s), worn = near && m === MAT.GRASS;
      addPieces([p], GROUND_KIND.AREA, Math.max(0, AREA_KINDS.indexOf(a.k)), worn ? MAT.WORN : m, worn ? 230 : undefined, linearRgb(areaMatColor(a.k, a.s, m)));
      return false;
    });
  }
  // What is left is cast asphalt: the pavement of a street within reach of one, courtyard ground beyond.
  const streets = streetIndex(tile);
  if (rest.length) {
    const reach = (special && special.yardReach > 0 ? special.yardReach : 14) * 100;
    const lines = [];
    const deltas = [];
    for (const s of streets) {
      if (s.yard) continue;
      lines.push(s.pl);
      deltas.push(s.half + reach);
    }
    if (lines.length) {
      const zone = bufferLines(lines, deltas);
      addPieces(intersection(rest, zone), GROUND_KIND.LAND, 0, MAT.PAVEMENT);
      rest = difference(rest, zone);
    }
    addPieces(rest, GROUND_KIND.LAND, 0, MAT.YARD);
  }

  /* ---- lawns worn along the paths (near only): trodden to earth at the edge, thinning out within 0.75 m.
     The lay-angle byte of these pieces carries how worn they are (the lawn has no lay). */
  if (near) {
    const foot = [];
    for (const a of areas) if (a.k === 'footway' || a.k === 'steps' || a.k === 'pedestrian') foot.push(a.p);
    if (foot.length && pieces.some((q) => q.mat === MAT.GRASS)) {
      const inner = bufferPolygons(foot, 30);
      const outer = bufferPolygons(foot, 75);
      const kept = [];
      for (const q of pieces) {
        const o = q.mat === MAT.GRASS ? intersection([q.p], outer) : [];
        if (!o.length) {
          kept.push(q);
          continue;
        }
        for (const p of difference([q.p], outer)) kept.push({ ...q, p });
        for (const p of intersection(o, inner)) kept.push({ ...q, p, mat: MAT.WORN, ang: 230 });
        for (const p of difference(o, inner)) kept.push({ ...q, p, mat: MAT.WORN, ang: 100 });
      }
      pieces.length = 0;
      for (const q of kept) pieces.push(q);
    }
  }

  /* ---- dropped kerbs at the crossings (near only): the land behind them slopes down to the roadway */
  let ramps = EMPTY_RAMPS;
  let kerbs = [];
  if (near) {
    kerbs = kerbLines(tile, { tileSize: T, special, i: opts.i, j: opts.j });
    const crossings = tileCrossings(tile, { tileSize: T, i: opts.i, j: opts.j, special });
    ramps = tileRamps(tile, crossings, kerbs, T).ramps;
  }
  const rampBox = rampBoxes(ramps);
  const nearRamp = (minX, minY, maxX, maxY) => {
    for (let k = 0; k < rampBox.length; k += 4) {
      if (maxX >= rampBox[k] && minX <= rampBox[k + 2] && maxY >= rampBox[k + 1] && minY <= rampBox[k + 3]) return true;
    }
    return false;
  };
  const rampAt = (x, y) => rampHeight(ramps, x, y, curb);
  if (ramps.length) {
    const cut = rampPolygons(ramps);
    const kept = [];
    for (const q of pieces) {
      const ring = q.p[0];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let k = 0; k < ring.length; k += 2) {
        if (ring[k] < minX) minX = ring[k];
        if (ring[k] > maxX) maxX = ring[k];
        if (ring[k + 1] < minY) minY = ring[k + 1];
        if (ring[k + 1] > maxY) maxY = ring[k + 1];
      }
      // (only the ramps this piece lies at: three polygons to a ramp)
      const own = [];
      for (let k = 0; k < rampBox.length; k += 4) {
        if (maxX < rampBox[k] * 100 || minX > rampBox[k + 2] * 100 || maxY < rampBox[k + 1] * 100 || minY > rampBox[k + 3] * 100) continue;
        const c = (k / 4) * 3;
        own.push(cut[c], cut[c + 1], cut[c + 2]);
      }
      const inside = own.length ? intersection([q.p], own) : [];
      if (!inside.length) {
        kept.push(q);
        continue;
      }
      for (const p of difference([q.p], own)) kept.push({ ...q, p });
      for (const p of inside) kept.push({ ...q, p, ramp: true });
    }
    pieces.length = 0;
    for (const q of kept) pieces.push(q);
  }

  /* ---- the stair wells of underpasses (near only): the pavement is open over them, the barriers build the inside */
  if (near && wells.length) {
    const holes = wells.map((w) => [w.ring]);
    const kept = [];
    for (const q of pieces) for (const p of difference([q.p], holes)) kept.push({ ...q, p });
    pieces.length = 0;
    for (const q of kept) pieces.push(q);
  }

  /* ---- one mesh: bed, land, roadway, kerbs, embankment walls */
  const land = new MeshBuf(LAYOUT, 4096);
  {
    // One quad under everything at the level of the river bed: the bed itself, and a dark backing behind the
    // hairline gaps that coordinate rounding leaves between ground polygons.
    const c = linear('#3b3a35');
    const m = field ? Math.round(T / STEP) : 1; // (on a hill it follows the ground, post by post)
    const v = land.vertices(field ? (m + 1) * (m + 1) : 4);
    if (field) {
      for (let j = 0; j <= m; j++) {
        for (let i = 0; i <= m; i++) put(land, v + j * (m + 1) + i, i * STEP, bedAt(i * STEP, j * STEP), -j * STEP, 0, 1, 0, c, GROUND_KIND.BED, 0);
      }
      for (let j = 0; j < m; j++) for (let i = 0, q = v + j * (m + 1); i < m; i++, q++) land.quad(q, q + 1, q + m + 2, q + m + 1);
    } else {
      put(land, v, 0, bed, 0, 0, 1, 0, c, GROUND_KIND.BED, 0);
      put(land, v + 1, T, bed, 0, 0, 1, 0, c, GROUND_KIND.BED, 0);
      put(land, v + 2, T, bed, -T, 0, 1, 0, c, GROUND_KIND.BED, 0);
      put(land, v + 3, 0, bed, -T, 0, 1, 0, c, GROUND_KIND.BED, 0);
      land.quad(v, v + 1, v + 2, v + 3);
    }
  }
  /** The wall under an edge at the water, from its top down to the bed. */
  const bankWall = (ax, ay, bx, by, top) => {
    const at = [ax, ay];
    if (field) latticeCrossings(ax, ay, bx, by, STEP, at);
    at.push(bx, by);
    for (let k = 0; k + 3 < at.length; k += 2) {
      wallQuad(land, at[k], at[k + 1], at[k + 2], at[k + 3], bedAt(at[k], at[k + 1]), top, bedAt(at[k + 2], at[k + 3]), top, cEmb, GROUND_KIND.EMBANKMENT);
    }
  };
  for (const q of pieces) flatPolygon(land, q.p, curb, q.c, q.ramp ? GROUND_KIND.RAMP : q.kind, q.sub, q.mat, q.ang, q.ramp ? rampAt : null, lattice);
  let kerbLength = 0;
  const cApron = linearRgb(matColor(MAT.PAVEMENT));
  for (const p of lands) {
    outsideOfEdges(p, S, grid, polyKind, (ax, ay, bx, by, kind) => {
      if (kind === 2) bankWall(ax, ay, bx, by, curb);
      else if (near) {
        const mx = (ax + bx) * 50;
        const my = (ay + by) * 50;
        const ang = angleByte(Math.atan2(by - ay, bx - ax));
        // (no kerb stone along yard lanes: see the aprons below)
        if (isYardKerb(streets, mx, my) || (plazas.length && inPlaza(mx, my))) return;
        if (ramps.length && nearRamp(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by))) {
          // the face comes down with the dropped kerb: short quads that follow the height of the land
          const len = Math.hypot(bx - ax, by - ay);
          const at = densifyNearRamps([ax, ay, bx, by], rampBox, 0.25, rampAt);
          let px = ax;
          let py = ay;
          let ph = rampAt(ax, ay);
          for (let s = 2; s < at.length; s += 2) {
            const qx = at[s];
            const qy = at[s + 1];
            const qh = rampAt(qx, qy);
            wallQuad(land, px, py, qx, qy, 0, ph, 0, qh, cKerb, GROUND_KIND.KERB, MAT.KERB, ang);
            px = qx;
            py = qy;
            ph = qh;
          }
          kerbLength += len;
        } else {
          wallQuad(land, ax, ay, bx, by, 0, curb, 0, curb, cKerb, GROUND_KIND.KERB, MAT.KERB, ang);
          kerbLength += Math.hypot(bx - ax, by - ay);
        }
      }
    });
  }
  // Along yard lanes the asphalt runs up to the pavement in a slope, without a kerb stone. One strip per line with
  // mitred corners: quads leaning out one by one left wedges at every corner. It gets flatter with the dropped kerb of
  // a yard entrance and is closed at its ends.
  for (const line of kerbs) {
    if (!line.yard) continue;
    const pts = densifyNearRamps(line.pts, rampBox, 0.25, rampAt);
    const n = pts.length >> 1;
    if (n < 2) continue;
    const dirs = offsetPolyline(pts, -1, line.closed); // one metre to the right: over the roadway
    const hs = new Float64Array(n);
    for (let k = 0; k < n; k++) hs[k] = ramps.length ? rampAt(pts[2 * k], pts[2 * k + 1]) : curb;
    const footOf = (k) => {
      const out = APRON_RUN * Math.max(0.15, hs[k] / curb);
      return [pts[2 * k] + (dirs[2 * k] - pts[2 * k]) * out, pts[2 * k + 1] + (dirs[2 * k + 1] - pts[2 * k + 1]) * out];
    };
    const m = line.closed ? n : n - 1;
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % n;
      const ax = pts[2 * k];
      const ay = pts[2 * k + 1];
      const bx = pts[2 * q];
      const by = pts[2 * q + 1];
      const l = Math.hypot(bx - ax, by - ay);
      if (l < 0.005) continue;
      const [fax, fay] = footOf(k);
      const [fbx, fby] = footOf(q);
      const ang = angleByte(Math.atan2(by - ay, bx - ax));
      const rise = (hs[k] + hs[q]) / 2;
      const run = APRON_RUN * Math.max(0.15, rise / curb);
      const s = Math.hypot(rise, run);
      const nx = ((by - ay) / l) * (rise / s);
      const nz = ((bx - ax) / l) * (rise / s);
      const ny = run / s;
      const v = land.vertices(4);
      put(land, v, fax, 0, -fay, nx, ny, nz, cApron, GROUND_KIND.APRON, 0, MAT.PAVEMENT, ang);
      put(land, v + 1, fbx, 0, -fby, nx, ny, nz, cApron, GROUND_KIND.APRON, 0, MAT.PAVEMENT, ang);
      put(land, v + 2, bx, hs[q], -by, nx, ny, nz, cApron, GROUND_KIND.APRON, 0, MAT.PAVEMENT, ang);
      put(land, v + 3, ax, hs[k], -ay, nx, ny, nz, cApron, GROUND_KIND.APRON, 0, MAT.PAVEMENT, ang);
      land.quad(v, v + 1, v + 2, v + 3);
    }
    if (line.closed) continue;
    for (const [k, q] of [[0, 1], [n - 1, n - 2]]) {
      if (hs[k] < 0.05) continue;
      // the end of the strip: a small upright triangle that looks away from it
      const ex = pts[2 * k] - pts[2 * q];
      const ey = pts[2 * k + 1] - pts[2 * q + 1];
      const l = Math.hypot(ex, ey) || 1;
      const [fx, fy] = footOf(k);
      const v = land.vertices(3);
      const c = [[pts[2 * k], 0, pts[2 * k + 1]], [fx, 0, fy], [pts[2 * k], hs[k], pts[2 * k + 1]]];
      for (let z = 0; z < 3; z++) put(land, v + z, c[z][0], c[z][1], -c[z][2], ex / l, 0, -ey / l, cApron, GROUND_KIND.APRON, 0, MAT.PAVEMENT, 0);
      if (k === 0) land.tri(v, v + 1, v + 2);
      else land.tri(v, v + 2, v + 1);
    }
  }
  // The asphalt drives of yards and lanes (street.md 9.9: tier D, patched wall to wall) are told apart from the
  // street roadway they join: everything near a yard lane and away from every street.
  let lanes = null;
  if (near) {
    const yl = [];
    const yd = [];
    const sl = [];
    const sd = [];
    for (const s of streets) {
      if (s.yard) (yl.push(s.pl), yd.push(s.half + 60));
      // the drive across the pavement of a street is kept in order like the street: no bare earth there
      else (sl.push(s.pl), sd.push(s.half + 450));
    }
    if (yl.length) {
      lanes = bufferLines(yl, yd);
      if (sl.length && lanes.length) lanes = difference(lanes, bufferLines(sl, sd));
      if (!lanes.length) lanes = null;
    }
  }
  for (let k = 0; k < roads.length; k++) {
    const r = roads[k];
    const m = roadMats[k];
    const si = Math.max(0, SURFACES.indexOf(r.s));
    // the lay of the patches and setts: the direction of the streets the polygon is made of
    const ang = m === MAT.PLAZA ? angleByte(plazaAngle) : angleByte(dominantAngle(r.p, S));
    if (lanes && m === MAT.ASPHALT) {
      const yard = intersection([r.p], lanes);
      if (yard.length) {
        for (const p of difference([r.p], lanes)) flatPolygon(land, p, 0, linearRgb(matColor(m)), GROUND_KIND.ROAD, si, m, ang, null, lattice);
        for (const p of yard) flatPolygon(land, p, 0, linearRgb(matColor(MAT.YARD)), GROUND_KIND.ROAD, si, MAT.YARD, angleByte(dominantAngle(p, S)), null, lattice);
      } else flatPolygon(land, r.p, 0, linearRgb(matColor(m)), GROUND_KIND.ROAD, si, m, ang, null, lattice);
    } else flatPolygon(land, r.p, 0, linearRgb(matColor(m)), GROUND_KIND.ROAD, si, m, ang, null, lattice);
    outsideOfEdges(r.p, S, grid, polyKind, (ax, ay, bx, by, kind) => {
      if (kind === 2) bankWall(ax, ay, bx, by, 0);
    });
  }

  let matGrid = null;
  let matAttr = null;
  if (near) {
    matGrid = buildPolyGrid(S, 64, pieces.map((q) => q.p));
    matAttr = Uint8Array.from(pieces.map((q) => q.mat));
  }

  /* ---- water surface */
  const water = new MeshBuf(LAYOUT, 256);
  for (const w of waters) flatPolygon(water, w.p, waterLevel, cWater, GROUND_KIND.WATER, Math.max(0, WATER_KINDS.indexOf(w.k)), 0, 0, field ? waterAt : null, lattice);

  /* ---- bridge decks */
  const bridges = new MeshBuf(LAYOUT, 512);
  const decks = [];
  const segs = [];
  let plans = null;
  const cDeck = linear(DECK_COLOR);
  const cSide = linear(DECK_SIDE_COLOR);
  const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
  for (const b of tile.bridges || []) {
    if (!b || !Array.isArray(b.p) || !b.p.length || b.p[0].length < 6 || !Array.isArray(b.ax) || b.ax.length < 4) continue;
    const L = b.L > 0 ? b.L : polylineLength(b.ax);
    if (!(L > 0)) continue;
    const rise = Number(b.rise) || 0;
    const ramp = b.ramp > 0 ? Math.min(0.5, b.ramp) : 0.5;
    const th = b.th > 0 ? b.th : 0.6;
    const prof = { L, rise, ramp };
    const deckMat = b.k === 'foot' ? MAT.SLABS : b.k === 'rail' ? MAT.BALLAST : MAT.ASPHALT;
    const deckAng = angleByte(Math.atan2(b.ax[b.ax.length - 1] - b.ax[1], b.ax[b.ax.length - 2] - b.ax[0]));
    const sAt = (xc, yc) => closestOnPolyline(e0 + xc / 100, n0 + yc / 100, b.ax, hit).s;
    const hAt = (s) => deckProfile(prof, s, curb);
    const step = Math.max(2, Math.min(6, (L * ramp) / 8));

    // Top: triangulate, then cut along the axis so the arch is followed closely.
    const { verts, tris } = triangulate(b.p);
    let soup = [];
    for (let k = 0; k < tris.length; k++) {
      const x = verts[2 * tris[k]];
      const y = verts[2 * tris[k] + 1];
      soup.push(x, y, sAt(x, y));
    }
    if (rise > 0.01) {
      const levels = [];
      const rampLen = L * ramp;
      for (let s = step; s < rampLen - 0.5; s += step) levels.push(s, L - s);
      if (ramp < 0.499) levels.push(rampLen, L - rampLen);
      levels.sort((p, q) => p - q);
      soup = clipTrianglesByLevels(soup, 3, 2, levels);
    }
    const nv = soup.length / 3;
    const v0 = bridges.vertices(nv * (near ? 2 : 1));
    for (let t = 0; t < nv; t += 3) {
      const px = [];
      for (let k = 0; k < 3; k++) {
        const o = (t + k) * 3;
        px.push(soup[o] / 100, hAt(soup[o + 2]), -soup[o + 1] / 100);
      }
      const ux = px[3] - px[0];
      const uy = px[4] - px[1];
      const uz = px[5] - px[2];
      const vx = px[6] - px[0];
      const vy = px[7] - px[1];
      const vz = px[8] - px[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      for (let k = 0; k < 3; k++) put(bridges, v0 + t + k, px[k * 3], px[k * 3 + 1], px[k * 3 + 2], nx, ny, nz, cDeck, GROUND_KIND.DECK, 0, deckMat, deckAng);
      bridges.tri(v0 + t, v0 + t + 1, v0 + t + 2);
      if (near) {
        // underside
        for (let k = 0; k < 3; k++) put(bridges, v0 + nv + t + k, px[k * 3], px[k * 3 + 1] - th, px[k * 3 + 2], 0, -1, 0, cSide, GROUND_KIND.DECK_SIDE, 0);
        bridges.tri(v0 + nv + t, v0 + nv + t + 2, v0 + nv + t + 1);
      }
    }

    // Sides and parapets along the real edges of the deck.
    for (const ring of b.p) {
      const n = ring.length;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax = ring[j];
        const ay = ring[j + 1];
        const bx = ring[i];
        const by = ring[i + 1];
        if (onBorder(ax, ay, bx, by, S)) continue;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const ox = dy / len; // outward (right-hand side), unit
        const oy = -dx / len;
        const m = Math.max(1, Math.ceil(len / (step * 100)));
        let px = ax;
        let py = ay;
        let ph = hAt(sAt(ax, ay));
        for (let s = 1; s <= m; s++) {
          const qx = ax + (dx * s) / m;
          const qy = ay + (dy * s) / m;
          const qh = hAt(sAt(qx, qy));
          wallQuad(bridges, px / 100, py / 100, qx / 100, qy / 100, ph - th, ph, qh - th, qh, cSide, GROUND_KIND.DECK_SIDE);
          // What is beside the deck here? A parapet is needed where there is a drop.
          const mx = (px + qx) / 2 + ox * 80;
          const my = (py + qy) / 2 + oy * 80;
          const mh = (ph + qh) / 2;
          let below = curb;
          if (mx >= 0 && my >= 0 && mx <= S && my <= S) {
            const p = classify(grid, mx, my);
            below = p < 0 ? curb : polyKind[p] === 2 ? waterAt(mx / 100, my / 100) : 0;
          } else if (b.wt) below = waterAt(mx / 100, my / 100);
          if (mh - below > 0.6) {
            const w = PARAPET_WIDTH * 100;
            const ix0 = (px - ox * w) / 100;
            const iy0 = (py - oy * w) / 100;
            const ix1 = (qx - ox * w) / 100;
            const iy1 = (qy - oy * w) / 100;
            if (near) {
              const P = PARAPET_HEIGHT;
              wallQuad(bridges, px / 100, py / 100, qx / 100, qy / 100, ph, ph + P, qh, qh + P, cSide, GROUND_KIND.PARAPET);
              wallQuad(bridges, ix1, iy1, ix0, iy0, qh, qh + P, ph, ph + P, cSide, GROUND_KIND.PARAPET);
              const v = bridges.vertices(4);
              put(bridges, v, px / 100, ph + P, -py / 100, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 1, qx / 100, qh + P, -qy / 100, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 2, ix1, qh + P, -iy1, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 3, ix0, ph + P, -iy0, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              bridges.quad(v, v + 1, v + 2, v + 3);
            }
          }
          px = qx;
          py = qy;
          ph = qh;
        }
      }
    }

    // Collision: blocks from the deck side only, along the same edges as the railing of the bridges layer, so that
    // no invisible wall stands across the way onto a bridge or between two decks.
    plans = plans || deckPlans(tile, { ...opts, tileSize: S / 100, curbHeight: curb });
    const topAt = (x, y) => hAt(sAt(x * 100, y * 100));
    const plan = plans.find((d) => d.b === b);
    const ground = { grid, polyKind, S, curb, decks: plans };
    for (const c of guardedEdges(plan, ground, topAt)) {
      guardSegs(segs, wallLine(c, PARAPET_WIDTH), topAt, th, PARAPET_HEIGHT);
    }

    // Lookup data.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const rings = b.p.map((r) => Float32Array.from(r));
    for (let k = 0; k < b.p[0].length; k += 2) {
      minX = Math.min(minX, b.p[0][k]);
      maxX = Math.max(maxX, b.p[0][k]);
      minY = Math.min(minY, b.p[0][k + 1]);
      maxY = Math.max(maxY, b.p[0][k + 1]);
    }
    decks.push({ id: b.id, k: b.k || 'road', mat: deckMat, rings, bbox: [minX, minY, maxX, maxY], ax: Float64Array.from(b.ax), L, rise, ramp, th });

    // Sills over the slits between the end of the deck and what it leads to, a hair under both.
    for (const q of slits(plan, ground)) {
      const v = bridges.vertices(4);
      for (let k = 0; k < 4; k++) put(bridges, v + k, q[2 * k], topAt(q[2 * k], q[2 * k + 1]) - 0.012, -q[2 * k + 1], 0, 1, 0, cDeck, GROUND_KIND.DECK, 0, deckMat, deckAng);
      bridges.quad(v + 3, v + 2, v + 1, v);
      const xs = [q[0], q[2], q[4], q[6]].map((c) => c * 100);
      const ys = [q[1], q[3], q[5], q[7]].map((c) => c * 100);
      decks.push({ ...decks[decks.length - 1], rings: [Float32Array.from(q, (c) => c * 100)], bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
  }

  const segArr = new Float32Array(segs);
  // (on a hill: kerb faces, aprons and decks along its lattice; the polygons are cut already)
  const landMesh = cut(land.finish(), field);
  const waterMesh = cut(water.finish(), field);
  const bridgeMesh = cut(bridges.finish(), field);
  return {
    land: landMesh,
    road: null,
    areas: null,
    water: waterMesh,
    bridges: bridgeMesh,
    query: {
      grid,
      polyKind,
      polyAttr,
      polyMat,
      matGrid,
      matAttr,
      ramps,
      wells: near && wells.length ? wellRows(wells) : null,
      decks,
      segs: segArr,
      segGrid: buildItemGrid(segArr, segArr.length / 6, 6, 0, 1, 2, 2, 8),
    },
    stats: {
      triangles:
        (landMesh ? landMesh.triangles : 0) + (waterMesh ? waterMesh.triangles : 0) + (bridgeMesh ? bridgeMesh.triangles : 0),
      pieces: pieces.length,
      kerb: kerbLength,
      ramps: ramps.length / 5,
    },
  };
}
