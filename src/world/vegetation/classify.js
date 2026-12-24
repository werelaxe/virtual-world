/**
 * What grows on one tile, read from the baked data (runs in a worker, see src/workers/tasks/vegetation.js).
 *
 * `classifyTile(tile, opts)` returns compact typed arrays for the vegetation system:
 * - `trees`, `shrubs`: instances, `INSTANCE_STRIDE` floats each (see `INST`), world coordinates;
 * - `hedges`: straight hedge pieces, `HEDGE_STRIDE` floats each; the trellis walls of the Summer Garden leave
 *   the plan's openings free (`rules.openings`, `cutOpening`) and make room for the statues of `rules.keepOut`
 *   (`statueZones`, `clearZone`: a shallow splayed niche, the statue seen from along its alley);
 * - `baskets`: hanging flower baskets on the lamp posts of the parade streets;
 * - `lawns`: the lawn, bed and scrub polygons in tile metres, for the grass field near the player;
 * - `works`: the berceaux, gates, basins and booths of the plan of `rules.works` (treillage.js), or null.
 *
 * Every tree prop of the data becomes a tree (mapped beats generated); the species comes from the context of
 * the tree (street.md §11.2: street row, canal bank, old garden, historic yard, Soviet district) and from the
 * named gardens (gardens.js). Tier E streets, which the pipeline leaves without trees, get rows on their
 * verges (street.md §11.1: 6-8 m apart). Nothing is planted on the parade streets.
 */
import { seedFrom, hashFloat, Rng } from '../../core/rng.js';
import { pointInRing, distSqToSegment } from '../../core/geo.js';
import { SPECIES, SP, CONTEXT, FAMILY, speciesWeights, pickSpecies } from './species.js';
import { buildWorks } from './treillage.js';
import { gravelAreas } from '../geom/gravel.js';

/** Floats per instance. */
export const INSTANCE_STRIDE = 12;
/** Offsets inside an instance: three vec4 attributes `iPos`, `iShp`, `iExt`. */
export const INST = Object.freeze({
  X: 0, Y: 1, Z: 2, H: 3, // iPos: base of the trunk (world), height
  CR: 4, ROT: 5, SEED: 6, SPECIES: 7, // iShp: crown radius (m), rotation (rad), seed 0..1, species index
  FLAGS: 8, LEAN: 9, LEAN_DIR: 10, TRUNK: 11, // iExt: TREE_FLAG bits, lean (rad), its direction, trunk diameter (m)
});

/** Bits of `INST.FLAGS`. */
export const TREE_FLAG = Object.freeze({
  CLIPPED: 1, // crown clipped to a box (Summer Garden style lindens, Nevsky row)
  LIFTED: 2, // lower crown lifted over a road (boulevards)
  DEAD: 4, // a bare skeleton (an elm in four, street.md §11.2)
  LIMEWASH: 8, // white band on the trunk (yards, tier E)
  YOUNG: 16, // young tree with stakes
  SYNTH: 32, // planted by this system (tier E verge)
});

/** Floats per hedge piece: x0, z0, x1, z1 (world), height, width, style, seed. */
export const HEDGE_STRIDE = 8;
/** Hedge styles. */
export const HEDGE_STYLE = Object.freeze({ CLIPPED: 0, TRELLIS: 1, LILAC: 2 });

/** Kinds of the lawn polygons (`lawns[k].k`). */
export const LAWN = Object.freeze({ MOWN: 1, ROUGH: 2, BED: 3, SCRUB: 4, WILD: 5 });

const GARDEN_KINDS = new Set(['park', 'garden', 'forest', 'cemetery']);
const SOVIET = new Set(['khrushchev', 'soviet_modernism', 'stalinist', 'contemporary']);
const DRIVABLE_SKIP = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'service', 'track']);
const MAIN_STREET = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'residential', 'unclassified', 'primary_link', 'secondary_link', 'tertiary_link']);
/** Area kinds where no verge tree may stand (paved, built or used). */
const NO_PLANT = new Set(['steps', 'footway', 'platform', 'pier', 'flowerbed', 'playground', 'pitch', 'sand', 'parking', 'pedestrian', 'railway', 'construction', 'industrial']);

/** Minimal bounding box of a flat ring. */
function ringBox(r) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const x = r[i];
    const y = r[i + 1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

function inPoly(x, y, rings, box) {
  if (box && (x < box[0] || x > box[2] || y < box[1] || y > box[3])) return false;
  if (!pointInRing(x, y, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) if (pointInRing(x, y, rings[k])) return false;
  return true;
}

/** Squared distance from a point to the edges of a polygon (all rings). */
function edgeDistSq(x, y, rings) {
  let best = Infinity;
  for (const r of rings) {
    const n = r.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const d = distSqToSegment(x, y, r[j], r[j + 1], r[i], r[i + 1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function polylineDistSq(x, y, pl) {
  let best = Infinity;
  for (let i = 2; i < pl.length; i += 2) {
    const d = distSqToSegment(x, y, pl[i - 2], pl[i - 1], pl[i], pl[i + 1]);
    if (d < best) best = d;
  }
  return best;
}

/** Scale a ring of tile centimetres to metres (tile local, planar: x east, y north). */
function toMetres(ring) {
  const out = new Float64Array(ring.length);
  for (let i = 0; i < ring.length; i++) out[i] = ring[i] / 100;
  return out;
}

/**
 * Prepared features of a tile in tile metres, with bounding boxes.
 * @param {Object} tile decoded Tile of docs/data-format.md
 * @param {Object[]} mapped its areas (`gravelAreas`: the lawns that are gravel in life are gravel)
 */
function prepare(tile, mapped) {
  const areas = [];
  for (const a of mapped || []) {
    const rings = a.p.map(toMetres);
    areas.push({ k: a.k, s: a.s, was: a.was, rings, box: ringBox(rings[0]) });
  }
  const water = [];
  for (const w of tile.water || []) {
    const rings = w.p.map(toMetres);
    water.push({ k: w.k, rings, box: ringBox(rings[0]) });
  }
  const roads = [];
  for (const r of tile.roads || []) {
    const rings = r.p.map(toMetres);
    roads.push({ rings, box: ringBox(rings[0]) });
  }
  const buildings = [];
  for (const b of [...(tile.buildings || []), ...(tile.parts || [])]) {
    if (!b.p || !b.p[0]) continue;
    const rings = [toMetres(b.p[0])];
    const box = ringBox(rings[0]);
    buildings.push({ ar: b.ar, era: b.era, rings, box, cx: (box[0] + box[2]) / 2, cy: (box[1] + box[3]) / 2, part: b.b !== undefined || b.tn !== undefined });
  }
  const ways = [];
  for (const w of tile.ways || []) {
    if (!w.pl || w.br) continue;
    const pl = toMetres(w.pl);
    ways.push({ k: w.k, n: w.n || '', w: w.w || 6, pl, box: ringBox(pl), drivable: !DRIVABLE_SKIP.has(w.k) || w.k === 'service' });
  }
  return { areas, water, roads, buildings, ways };
}

const boxArea = (b) => (b[2] - b[0]) * (b[3] - b[1]);

function boxDist(x, y, box) {
  const dx = Math.max(box[0] - x, 0, x - box[2]);
  const dy = Math.max(box[1] - y, 0, y - box[3]);
  return Math.hypot(dx, dy);
}

/**
 * Share of Soviet and present-day buildings within a radius (street.md §2.1 tier E), and how many there are.
 * @returns {{soviet: number, count: number}}
 */
function sovietShare(x, y, buildings, r) {
  let n = 0;
  let s = 0;
  for (const b of buildings) {
    if (b.part) continue;
    if (boxDist(x, y, b.box) > r) continue;
    n++;
    if (SOVIET.has(b.ar)) s++;
  }
  return { soviet: n ? s / n : 0, count: n };
}

/** The named garden a planar point lies in, or null. */
function gardenAt(e, n, rules) {
  if (!rules) return null;
  for (const g of rules.gardens) {
    if (!g._box) g._box = ringBox(g.ring);
    if (e < g._box[0] || e > g._box[2] || n < g._box[1] || n > g._box[3]) continue;
    if (pointInRing(e, n, g.ring)) return g;
  }
  return null;
}

/** Whether a piece of parkland or wood (outline in tile metres) lies in a garden whose grass is kept short throughout. */
function mownGarden(ring, ox, oy, rules) {
  let inside = 0;
  for (let k = 0; k < ring.length; k += 2) {
    const g = gardenAt(ox + ring[k], oy + ring[k + 1], rules);
    if (g && g.mown) inside++;
  }
  return inside * 4 > ring.length; // more than half of its corners
}

/**
 * Context of a tree (street.md §11.2) and what the neighbourhood says about it.
 * @returns {{context: number, way: Object|null, wayDist: number}}
 */
function contextOf(x, y, f, row) {
  let garden = false;
  let onGrass = false;
  for (const a of f.areas) {
    const k = a.was || a.k; // the gravel of a garden is still the garden
    if (!GARDEN_KINDS.has(k) && k !== 'grass' && k !== 'scrub') continue;
    if (!inPoly(x, y, a.rings, a.box)) continue;
    if (GARDEN_KINDS.has(k) || k === 'scrub') garden = true;
    else onGrass = true;
    break;
  }
  if (onGrass && !garden) {
    // a lawn inside a park is cut out of the park polygon: look for the park around it
    for (const a of f.areas) {
      if (GARDEN_KINDS.has(a.was || a.k) && boxDist(x, y, a.box) < 25 && edgeDistSq(x, y, a.rings) < 25 * 25) {
        garden = true;
        break;
      }
    }
  }
  // nearest street
  let way = null;
  let wayDist = Infinity;
  for (const w of f.ways) {
    if (!w.drivable) continue;
    if (boxDist(x, y, w.box) > 30) continue;
    const d = Math.sqrt(polylineDistSq(x, y, w.pl)) - w.w / 2;
    if (d < wayDist) {
      wayDist = d;
      way = w;
    }
  }
  const sov = sovietShare(x, y, f.buildings, 45);
  if (sov.count >= 2 && sov.soviet > 0.5 && !garden) return { context: CONTEXT.SOVIET, way, wayDist, garden };
  if (garden) return { context: CONTEXT.GARDEN, way, wayDist, garden };
  let nearWater = false;
  for (const w of f.water) {
    if (w.k !== 'canal' && w.k !== 'river') continue;
    if (boxDist(x, y, w.box) > 18) continue;
    if (edgeDistSq(x, y, w.rings) < 18 * 18) {
      nearWater = true;
      break;
    }
  }
  if (nearWater) return { context: CONTEXT.CANAL, way, wayDist, garden };
  if (row || wayDist < 7) return { context: CONTEXT.STREET, way, wayDist, garden };
  if (sov.count >= 2 && sov.soviet > 0.34) return { context: CONTEXT.SOVIET, way, wayDist, garden };
  return { context: CONTEXT.YARD, way, wayDist, garden };
}

/**
 * Write one tree instance.
 * @param {Float32Array} out
 * @param {number} o offset
 */
function writeTree(out, o, wx, wy, wz, h, cr, species, flags, r) {
  const s = SPECIES[species];
  out[o + INST.X] = wx;
  out[o + INST.Y] = wy;
  out[o + INST.Z] = wz;
  out[o + INST.H] = h;
  out[o + INST.CR] = cr;
  out[o + INST.ROT] = r.next() * Math.PI * 2;
  out[o + INST.SEED] = r.next();
  out[o + INST.SPECIES] = species;
  out[o + INST.FLAGS] = flags;
  const leanMax = s.id === 'poplar' ? 0.13 : s.id === 'willow' || s.id === 'boxelder' ? 0.12 : s.family === FAMILY.CONIFER ? 0.02 : 0.05;
  out[o + INST.LEAN] = leanMax * (0.2 + 0.8 * r.next());
  out[o + INST.LEAN_DIR] = r.next() * Math.PI * 2;
  out[o + INST.TRUNK] = Math.max(0.06, s.trunk * Math.pow(h / 15, 1.1) * (0.8 + 0.4 * r.next()));
}

/**
 * Crown radius when the data has none, and a sane one when it has (street.md §11.2 crown envelopes).
 * Mapped crowns win; synthesised ones, and those of trees `raised` to the height of an old garden, lean towards
 * the species' proportions.
 */
function crownRadius(prop, h, species, r, raised = false) {
  const s = SPECIES[species];
  const own = (s.width * h) / 2;
  let cr = prop && prop.cr > 0 ? prop.cr : own;
  if (prop && prop.g) cr = cr * 0.5 + own * 0.5;
  else if (raised) cr = cr * 0.65 + own * 0.35;
  if (s.family === FAMILY.CONIFER) cr = Math.min(cr, own * 1.15);
  return Math.max(0.6, cr * (0.92 + 0.16 * r.next()));
}

/** Floats per keep-out of `opts.rules.keepOut`: e, n (planar), front e, front n (unit), width, depth (m). */
export const KEEP_STRIDE = 6;
/** Thickness of a trellis wall (the lattice and the clipped linden behind it), m. */
export const TRELLIS_WIDTH = 0.9;
/**
 * The place a trellis wall leaves to a statue (landmarks.md §3.16: the statues stand on the alley side, in front
 * of the green lattice or in a shallow niche of it, turned to the alley). Round every statue a zone is kept free
 * of the walls' centre lines: a trapezoid that opens towards the alley, `ZONE_SIDE` clear on either side of the
 * pedestal and `ZONE_AIR` behind it at the back, widening by `ZONE_SPLAY` metres per metre forwards up to
 * `ZONE_FRONT` in front of the pedestal's centre. A wall that runs through the zone is taken round its back and
 * its splayed sides (a shallow niche, the statue seen from along the lane); a mapped box round a statue loses
 * its side walls the same way; a wall that leaves through the front (the side wall of a corner statue) stays, and
 * so does a wall that only crosses in front further than `ZONE_OWN` (the other side of a narrow lane).
 */
const ZONE_MIN_WIDTH = 1.8;
const ZONE_SIDE = 0.45;
const ZONE_AIR = 0.25;
const ZONE_SPLAY = 1.5;
const ZONE_FRONT = 2.3;
const ZONE_OWN = 0.8;

/**
 * The zones of the statues near a tile, in tile metres, the wall's half width `hw` added: `c` centre, `f` front
 * (towards the alley), `r` right, `a` half width at the back, `b` depth behind the centre, `F` reach in front,
 * `s` splay, `own` (a wall crossing further in front than this is somebody else's), `T` the tile size (a line
 * that stops inside a zone on the edge of the tile goes on in the next tile: `clearZone`).
 * @param {number[]} keep `KEEP_STRIDE` floats per statue, planar @param {number} i0 @param {number} j0 planar
 *   origin of the tile @param {number} T tile size @param {number} hw
 */
export function statueZones(keep, i0, j0, T, hw) {
  const out = [];
  if (!keep || !keep.length) return out;
  for (let k = 0; k + KEEP_STRIDE <= keep.length; k += KEEP_STRIDE) {
    const x = keep[k] - i0, y = keep[k + 1] - j0;
    if (x < -10 || y < -10 || x > T + 10 || y > T + 10) continue;
    let fx = keep[k + 2], fy = keep[k + 3];
    const fl = Math.hypot(fx, fy) || 1;
    fx /= fl;
    fy /= fl;
    const w = keep[k + 4] > 0 ? keep[k + 4] : 1, d = keep[k + 5] > 0 ? keep[k + 5] : 1;
    out.push({
      k: k / KEEP_STRIDE,
      c: [x, y],
      f: [fx, fy],
      r: [fy, -fx],
      a: Math.max(ZONE_MIN_WIDTH / 2, w / 2 + ZONE_SIDE) + hw,
      b: d / 2 + ZONE_AIR + hw,
      F: Math.max(ZONE_FRONT, d / 2 + 1.6),
      s: ZONE_SPLAY,
      own: d / 2 + hw + ZONE_OWN,
      T,
    });
  }
  return out;
}

/**
 * Take one trellis line out of a statue's zone (see `ZONE_*`).
 * @param {number[][]} pts `[[x, y], ...]` tile metres @param {ReturnType<typeof statueZones>[0]} Z
 * @returns {number[][][]} the lines that remain (a line cut in two where it ended inside the zone)
 */
export function clearZone(pts, Z) {
  if (!pts || pts.length < 2) return [];
  const { a, b, F, s } = Z;
  const loc = (p) => {
    const dx = p[0] - Z.c[0], dy = p[1] - Z.c[1];
    return [dx * Z.r[0] + dy * Z.r[1], dx * Z.f[0] + dy * Z.f[1]];
  };
  const glob = (q) => [Z.c[0] + Z.r[0] * q[0] + Z.f[0] * q[1], Z.c[1] + Z.r[1] * q[0] + Z.f[1] * q[1]];
  const EPS = 1e-6;
  const inside = (q) => q[1] > -b + EPS && q[1] < F - EPS && Math.abs(q[0]) < a + s * (q[1] + b) - EPS;
  let L = pts.map(loc);
  // far from the zone: nothing to do
  const reach = Math.hypot(a + s * (F + b), Math.max(F, b)) + 0.01;
  let near = false;
  for (let k = 0; k + 1 < L.length && !near; k++) {
    const p = L[k], q = L[k + 1];
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.min(1, Math.max(0, -(p[0] * dx + p[1] * dy) / l2)) : 0;
    if (Math.hypot(p[0] + dx * t, p[1] + dy * t) < reach) near = true;
  }
  if (!near) return [pts];
  // a closed line that starts inside the zone: start it somewhere else
  const closed = L.length > 3 && Math.hypot(L[0][0] - L[L.length - 1][0], L[0][1] - L[L.length - 1][1]) < 1e-3;
  if (closed && inside(L[0])) {
    const k0 = L.findIndex((q) => !inside(q));
    if (k0 < 0) return [];
    const ring = L.slice(0, -1);
    L = [...ring.slice(k0), ...ring.slice(0, k0), ring[k0]];
  }
  // the part of a segment inside the trapezoid (Cyrus–Beck over its four sides)
  const clip = (p, q) => {
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    // each side as n·x <= c
    const sides = [[0, -1, b], [0, 1, F], [1, -s, a + s * b], [-1, -s, a + s * b]];
    for (const [nx, ny, c] of sides) {
      const den = nx * dx + ny * dy, num = c - (nx * p[0] + ny * p[1]);
      if (Math.abs(den) < 1e-12) {
        if (num < 0) return null;
        continue;
      }
      const t = num / den;
      if (den > 0) t1 = Math.min(t1, t);
      else t0 = Math.max(t0, t);
      if (t0 >= t1 - 1e-9) return null;
    }
    return [t0, t1];
  };
  const slope = Math.sqrt(1 + s * s), L1 = (F + b) * slope;
  // position along the open boundary: left front corner, left back, right back, right front corner
  const along = (q) => {
    if (Math.abs(q[1] + b) < 1e-4 && Math.abs(q[0]) <= a + 1e-4) return L1 + q[0] + a;
    return q[0] < 0 ? L1 - (q[1] + b) * slope : L1 + 2 * a + (q[1] + b) * slope;
  };
  const corners = [[L1, [-a, -b]], [L1 + 2 * a, [a, -b]]];
  const onFront = (q) => q && q[1] > F - 1e-4;
  /** The corners of the back between two positions along the open boundary, in order. */
  const between = (s0, s1) => {
    const mid = corners.filter(([sc]) => sc > Math.min(s0, s1) + 1e-4 && sc < Math.max(s0, s1) - 1e-4).map(([, q]) => q);
    if (s0 > s1) mid.reverse();
    return mid;
  };
  /** Where the edge of the tile through `P` (a point on it, inside the zone) crosses the open boundary, nearest to P. */
  const borderMeet = (P) => {
    const g = glob(P);
    let d = null;
    if (Math.abs(g[0]) < 0.03 || Math.abs(g[0] - Z.T) < 0.03) d = [Z.r[1], Z.f[1]]; // the edge runs along tile y
    else if (Math.abs(g[1]) < 0.03 || Math.abs(g[1] - Z.T) < 0.03) d = [Z.r[0], Z.f[0]];
    if (!d) return null;
    let best = null, bd = Infinity;
    const edges = [[[-(a + s * (F + b)), F], [-a, -b]], [[-a, -b], [a, -b]], [[a, -b], [a + s * (F + b), F]]];
    for (const [A, B] of edges) {
      const ex = B[0] - A[0], ey = B[1] - A[1];
      const den = d[0] * ey - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const u = ((A[0] - P[0]) * d[1] - (A[1] - P[1]) * d[0]) / den; // along the edge A->B
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const q = [A[0] + ex * u, A[1] + ey * u];
      const dist = Math.hypot(q[0] - P[0], q[1] - P[1]);
      if (dist < bd) {
        bd = dist;
        best = q;
      }
    }
    return best;
  };
  const out = [];
  let cur = [];
  let run = null;
  const close = () => {
    if (cur.length >= 2) out.push(cur);
    cur = [];
  };
  const finish = (X) => {
    const E = run.entry;
    const body = run.pts;
    run = null;
    let vmin = Infinity;
    for (const q of body) vmin = Math.min(vmin, q[1]);
    const keep = onFront(E) || onFront(X) || (E && X && vmin > Z.own);
    if (keep) {
      for (const q of E ? body.slice(1) : body) cur.push(q);
      return;
    }
    if (E && X) {
      // round the back of the zone
      for (const q of between(along(E), along(X))) cur.push(q);
      cur.push(X);
      return;
    }
    // the line stops inside the zone. On the edge of the tile it goes on in the next one, which sees the same
    // zone: both halves go round the back as far as the point where the tile's edge crosses it
    if (!E && !X) return; // all of it inside
    const P = E ? body[body.length - 1] : body[0];
    const M = Z.T > 0 ? borderMeet(P) : null;
    if (E) {
      if (M) for (const q of [...between(along(E), along(M)), M]) cur.push(q);
      close();
    } else cur = M ? [M, ...between(along(M), along(X)), X] : [X];
  };
  if (inside(L[0])) run = { entry: null, pts: [L[0]] };
  else cur.push(L[0]);
  for (let k = 1; k < L.length; k++) {
    const p = L[k - 1], q = L[k];
    const c = clip(p, q);
    if (!c) {
      if (run) finish(null);
      cur.push(q);
      continue;
    }
    const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    if (!run) {
      const E = at(c[0]);
      if (c[0] > 1e-9) cur.push(E);
      run = { entry: E, pts: [E] };
    }
    if (c[1] < 1 - 1e-9) {
      const X = at(c[1]);
      run.pts.push(X);
      finish(X);
      cur.push(q);
    } else run.pts.push(q);
  }
  if (run) finish(null);
  close();
  // no doubled points
  const res = [];
  for (const ln of out) {
    const g = [];
    for (const q of ln) {
      const w = glob(q);
      const l = g[g.length - 1];
      if (!l || Math.hypot(w[0] - l[0], w[1] - l[1]) > 1e-4) g.push(w);
    }
    // no point in the middle of a straight stretch (where a wall crossed the zone and stayed)
    for (let k = g.length - 2; k >= 1; k--) {
      const p = g[k - 1], q = g[k], n = g[k + 1];
      const cr = (q[0] - p[0]) * (n[1] - p[1]) - (q[1] - p[1]) * (n[0] - p[0]);
      const dt = (q[0] - p[0]) * (n[0] - q[0]) + (q[1] - p[1]) * (n[1] - q[1]);
      if (Math.abs(cr) < 1e-6 * Math.hypot(n[0] - p[0], n[1] - p[1]) && dt > 0) g.splice(k, 1);
    }
    if (g.length >= 2) res.push(g);
  }
  return res;
}

/**
 * Take the trellis lines out of the plan's openings (a berceau, a gate, a pavilion: `rules.openings`, six floats
 * each: x0, y0, x1, y1 planar, half width, 0): the part of a line inside the rectangle on the axis goes.
 * @param {number[][]} pts tile metres @param {number[]} box `[x0, y0, x1, y1, r]` tile metres
 * @returns {number[][][]}
 */
export function cutOpening(pts, box) {
  const [x0, y0, x1, y1, r] = box;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
  const tx = (x1 - x0) / len, ty = (y1 - y0) / len;
  const loc = (p) => [(p[0] - x0) * tx + (p[1] - y0) * ty, -(p[0] - x0) * ty + (p[1] - y0) * tx];
  const out = [];
  let cur = [];
  const close = () => {
    if (cur.length >= 2) out.push(cur);
    cur = [];
  };
  for (let k = 0; k < pts.length; k++) {
    if (k === 0) {
      const q = loc(pts[0]);
      if (!(q[0] > 0 && q[0] < len && Math.abs(q[1]) < r)) cur.push(pts[0]);
      continue;
    }
    const P = pts[k - 1], Q = pts[k];
    const p = loc(P), q = loc(Q);
    let t0 = 0, t1 = 1, hit = true;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    for (const [nx, ny, c] of [[-1, 0, 0], [1, 0, len], [0, 1, r], [0, -1, r]]) {
      const den = nx * dx + ny * dy, num = c - (nx * p[0] + ny * p[1]);
      if (Math.abs(den) < 1e-12) {
        if (num < 0) hit = false;
        continue;
      }
      const t = num / den;
      if (den > 0) t1 = Math.min(t1, t);
      else t0 = Math.max(t0, t);
    }
    if (!hit || t0 >= t1 - 1e-9) {
      cur.push(Q);
      continue;
    }
    const at = (t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t];
    if (t0 > 1e-9) cur.push(at(t0));
    close();
    if (t1 < 1 - 1e-9) cur.push(at(t1), Q);
  }
  close();
  return out;
}

/**
 * Hedges of a tile from the mapped barriers. The trellis walls of a garden leave the plan's openings free
 * (`cutOpening`) and make room for the statues of `rules.keepOut` (`clearZone`).
 * @returns {number[]}
 */
function hedgesOf(tile, f, ox, oz, rules, toPlanar, T) {
  const out = [];
  const o0 = toPlanar(0, 0);
  const keep = rules && rules.keepOut && rules.keepOut.length ? rules.keepOut : null;
  const zones = keep ? statueZones(keep, o0[0], o0[1], T, TRELLIS_WIDTH / 2) : [];
  const openings = [];
  const op = rules && rules.openings;
  if (op) {
    for (let k = 0; k + 6 <= op.length; k += 6) {
      const b = [op[k] - o0[0], op[k + 1] - o0[1], op[k + 2] - o0[0], op[k + 3] - o0[1], op[k + 4]];
      if (Math.max(b[0], b[2]) < -20 || Math.max(b[1], b[3]) < -20 || Math.min(b[0], b[2]) > T + 20 || Math.min(b[1], b[3]) > T + 20) continue;
      openings.push(b);
    }
  }
  for (const b of tile.barriers || []) {
    if (b.k !== 'hedge' || !b.pl) continue;
    const pl = toMetres(b.pl);
    // the garden of the first vertex decides the style
    const g = gardenAt(...toPlanar(pl[0], pl[1]), rules);
    let style = HEDGE_STYLE.CLIPPED;
    let h = b.h > 0 ? b.h : 1.2;
    if (g && g.hedge === 'trellis') style = HEDGE_STYLE.TRELLIS;
    else if (g && g.hedge === 'lilac') style = HEDGE_STYLE.LILAC;
    if (g && g.hedgeHeight && !(b.h > 0 && b.h !== 1.2)) h = g.hedgeHeight;
    if (style === HEDGE_STYLE.CLIPPED) h = Math.min(Math.max(h, 0.5), 2.2);
    const width = style === HEDGE_STYLE.TRELLIS ? TRELLIS_WIDTH : style === HEDGE_STYLE.LILAC ? 2.4 : Math.min(1.2, 0.5 + h * 0.3);
    const seed0 = seedFrom('hedge', ox, oz, pl[0], pl[1]);
    let lines = [pl];
    if (style === HEDGE_STYLE.TRELLIS && (zones.length || openings.length)) {
      let ls = [[]];
      for (let k = 0; k + 1 < pl.length; k += 2) ls[0].push([pl[k], pl[k + 1]]);
      for (const B of openings) ls = ls.flatMap((ln) => cutOpening(ln, B));
      for (const Z of zones) ls = ls.flatMap((ln) => clearZone(ln, Z));
      lines = ls.map((ln) => ln.flat());
    }
    for (let li = 0; li < lines.length; li++) {
      const seedL = li ? (seed0 + li * 15485863) % 100000 : seed0;
      hedgePieces(out, lines[li], ox, oz, h, width, style, seedL);
    }
  }
  return out;
}


/** Straight pieces of one hedge line (tile metres) into `out`. */
function hedgePieces(out, pl, ox, oz, h, width, style, seed0) {
  {
    for (let i = 2; i < pl.length; i += 2) {
      const x0 = pl[i - 2];
      const y0 = pl[i - 1];
      const x1 = pl[i];
      const y1 = pl[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.2) continue;
      // long straight runs are cut into pieces of at most 12 m (the shader shapes each piece)
      const parts = Math.max(1, Math.ceil(len / 12));
      for (let p = 0; p < parts; p++) {
        const t0 = p / parts;
        const t1 = (p + 1) / parts;
        out.push(
          ox + x0 + (x1 - x0) * t0,
          oz - (y0 + (y1 - y0) * t0),
          ox + x0 + (x1 - x0) * t1,
          oz - (y0 + (y1 - y0) * t1),
          h,
          width,
          style,
          ((seed0 + i * 7919 + p * 104729) % 100000) / 100000,
        );
      }
    }
  }
  return out;
}

/** Distance from a point (tile metres) to the nearest parade line, metres (planar parade lines). */
function paradeDist(e, n, parade) {
  let best = Infinity;
  for (const line of parade) {
    let d = Infinity;
    for (let i = 3; i < line.length; i += 2) {
      const dd = distSqToSegment(e, n, line[i - 2], line[i - 1], line[i], line[i + 1]);
      if (dd < d) d = dd;
    }
    d = Math.sqrt(d) - line[0];
    if (d < best) best = d;
  }
  return best;
}

/**
 * Is a tile point free for a planted tree (tier E synthesis)? On land, not on a paved or used area, clear of
 * buildings, roadway, water and the trees that are already there.
 */
function freeForTree(x, y, f, grid, clearTree) {
  for (const r of f.roads) {
    if (boxDist(x, y, r.box) > 1.5) continue;
    if (inPoly(x, y, r.rings, r.box) || edgeDistSq(x, y, r.rings) < 1.2 * 1.2) return false;
  }
  for (const w of f.water) {
    if (boxDist(x, y, w.box) > 3) continue;
    if (inPoly(x, y, w.rings, w.box) || edgeDistSq(x, y, w.rings) < 9) return false;
  }
  for (const b of f.buildings) {
    if (boxDist(x, y, b.box) > 5) continue;
    if (inPoly(x, y, b.rings, b.box) || edgeDistSq(x, y, b.rings) < 25) return false;
  }
  for (const a of f.areas) {
    if (!NO_PLANT.has(a.k)) continue;
    if (boxDist(x, y, a.box) > 1) continue;
    if (inPoly(x, y, a.rings, a.box) || edgeDistSq(x, y, a.rings) < 1) return false;
  }
  return !grid.near(x, y, clearTree);
}

/** A coarse grid of points for "is there a tree within d" queries. */
class PointGrid {
  constructor(cell = 8) {
    this.cell = cell;
    this.map = new Map();
  }
  add(x, y) {
    const k = `${Math.floor(x / this.cell)},${Math.floor(y / this.cell)}`;
    let a = this.map.get(k);
    if (!a) this.map.set(k, (a = []));
    a.push(x, y);
  }
  /** Is there a point within `d` (and further than `own`: a tree is no neighbour of itself)? */
  near(x, y, d, own = -1) {
    const c = this.cell;
    const r = Math.ceil(d / c);
    const ci = Math.floor(x / c);
    const cj = Math.floor(y / c);
    const d2 = d * d;
    for (let i = ci - r; i <= ci + r; i++) {
      for (let j = cj - r; j <= cj + r; j++) {
        const a = this.map.get(`${i},${j}`);
        if (!a) continue;
        for (let k = 0; k < a.length; k += 2) {
          const q = (a[k] - x) ** 2 + (a[k + 1] - y) ** 2;
          if (q < d2 && !(own > 0 && q < own * own)) return true;
        }
      }
    }
    return false;
  }
}

/**
 * Verge rows of a tier E street (street.md §11.1: a verge 3-6 m wide with a row of trees between kerb and
 * footway, 6-8 m apart). Candidate spots are tried on both sides at `w / 2 + 2.5 m` from the centre line.
 */
function vergeTrees(f, grid, rules, toPlanar, ox, oz, key, density, T = 250) {
  const out = [];
  if (!(density > 0)) return out;
  for (const w of f.ways) {
    if (!MAIN_STREET.has(w.k)) continue;
    if (rules && rules.boulevards && rules.boulevards.includes(w.n)) continue;
    // the street must run through a Soviet district: test at its middle
    const mid = Math.max(2, Math.floor(w.pl.length / 4) * 2);
    const sov = sovietShare((w.pl[mid - 2] + w.pl[mid]) / 2, (w.pl[mid - 1] + w.pl[mid + 1]) / 2, f.buildings, 60);
    if (!(sov.count >= 3 && sov.soviet > 0.5)) continue;
    const r = new Rng(seedFrom('verge', key, w.pl[0], w.pl[1]));
    const step = (6.5 + r.next() * 1.5) / Math.min(1.5, density);
    for (const side of [-1, 1]) {
      const off = w.w / 2 + 2.3 + r.next() * 1.2;
      let acc = r.next() * step;
      for (let i = 2; i < w.pl.length; i += 2) {
        const ax = w.pl[i - 2];
        const ay = w.pl[i - 1];
        const dx = w.pl[i] - ax;
        const dy = w.pl[i + 1] - ay;
        const len = Math.hypot(dx, dy);
        if (len < 0.01) continue;
        const ux = dx / len;
        const uy = dy / len;
        for (; acc < len; acc += step) {
          const px = ax + ux * acc - uy * off * side;
          const py = ay + uy * acc + ux * off * side;
          if (px < 0 || py < 0 || px >= T || py >= T) continue;
          if (r.next() < 0.12) continue; // gaps: a tree died, a drive
          if (!freeForTree(px, py, f, grid, 5)) continue;
          grid.add(px, py);
          out.push(px, py);
        }
        acc -= len;
      }
    }
  }
  return out;
}

/**
 * Shrubs scattered over a scrub area (street.md §11.5), deterministic lattice.
 */
function scrubShrubs(f, key, maxCount) {
  const out = [];
  for (let ai = 0; ai < f.areas.length && out.length < maxCount * 2; ai++) {
    const a = f.areas[ai];
    if (a.k !== 'scrub') continue;
    const r = new Rng(seedFrom('scrub', key, ai));
    const step = 3.2;
    const [x0, y0, x1, y1] = a.box;
    for (let y = Math.ceil(y0 / step) * step; y < y1; y += step) {
      for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) {
        const px = x + (r.next() - 0.5) * step * 0.9;
        const py = y + (r.next() - 0.5) * step * 0.9;
        if (r.next() < 0.35) continue;
        if (!inPoly(px, py, a.rings, a.box)) continue;
        out.push(px, py);
        if (out.length >= maxCount * 2) return out;
      }
    }
  }
  return out;
}

/**
 * The young street trees of `rules.rows` (gardens.js) that stand on tile `(i, j)`, as tree props; `young` keeps their
 * height out of the levelling of old rows.
 */
export function rowTrees(rules, i, j, T) {
  const out = [];
  for (const row of (rules && rules.rows) || []) {
    const [e0, n0] = row.from;
    const de = row.to[0] - e0, dn = row.to[1] - n0;
    const count = Math.round(Math.hypot(de, dn) / row.step);
    for (let k = 0; k <= count; k++) {
      const x = e0 + (de * k) / count - i * T, y = n0 + (dn * k) / count - j * T;
      if (x < 0 || y < 0 || x >= T || y >= T) continue;
      const u = hashFloat('young-row', row.name, k);
      out.push({ k: 'tree', x: Math.round(x * 100), y: Math.round(y * 100), h: row.h[0] + (row.h[1] - row.h[0]) * u, lt: 'b', row: 1, young: 1 });
    }
  }
  return out;
}

/**
 * Everything that grows on a tile.
 * @param {Object} tile decoded Tile
 * @param {Object} opts
 * @param {number} opts.i
 * @param {number} opts.j
 * @param {number} [opts.tileSize] metres, default 250
 * @param {number} [opts.curbHeight] default 0.15
 * @param {{gardens: Object[], boulevards: string[], clippedRows: string[], keepOut?: number[]}|null} [opts.rules]
 *   gardens.js; `keepOut`: the statues the trellis walls are set back behind (`KEEP_STRIDE` floats each, gardens.js
 *   `keepOutOf`)
 * @param {Array<number[]>} [opts.parade] parade lines `[halfWidth, e0, n0, e1, n1, ...]` (planar metres)
 * @param {number} [opts.synth] density of the tier E verge trees (0 = none), default 1
 * @returns {{trees: Float32Array, shrubs: Float32Array, hedges: Float32Array, baskets: Float32Array,
 *   lawns: Array<{k: number, rings: Float32Array[]}>, holes: Float32Array[], stats: Object}} `holes`: outlines
 *   (tile metres) of the buildings that stand on a lawn
 */
export function classifyTile(tile, opts) {
  const T = opts.tileSize || 250;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const rules = opts.rules || null;
  const parade = opts.parade || [];
  const i = opts.i;
  const j = opts.j;
  const key = `${i}_${j}`;
  const ox = i * T; // world x of the tile's west edge
  const oz = -j * T; // world z of the tile's south edge (north is -z)
  const toPlanar = (x, y) => [i * T + x, j * T + y];
  const f = prepare(tile, gravelAreas(tile.areas, rules && rules.gravel && rules.gravel.zones, { i, j, tileSize: T }));
  const stats = { trees: 0, mapped: 0, synth: 0, verge: 0, shrubs: 0, hedges: 0, baskets: 0, contexts: [0, 0, 0, 0, 0] };

  const props = tile.props || [];
  const treeProps = [];
  const shrubProps = [];
  const lamps = [];
  for (const p of props) {
    if (p.k === 'tree') treeProps.push(p);
    else if (p.k === 'shrub') shrubProps.push(p);
    else if (p.k === 'lamp' && p.m !== 'wall') lamps.push(p);
  }
  treeProps.push(...rowTrees(rules, i, j, T));

  const grid = new PointGrid(8);
  for (const p of treeProps) grid.add(p.x / 100, p.y / 100);
  const verge = opts.synth === 0 ? [] : vergeTrees(f, grid, rules, toPlanar, ox, oz, key, opts.synth === undefined ? 1 : opts.synth, T);

  const nTrees = treeProps.length + verge.length / 2;
  const trees = new Float32Array(nTrees * INSTANCE_STRIDE);
  let o = 0;
  const place = (x, y, prop, idx) => {
    const r = new Rng(seedFrom('tree', key, idx, Math.round(x * 100), Math.round(y * 100)));
    const row = !!(prop && prop.row);
    const ctx = contextOf(x, y, f, row);
    const [pe, pn] = toPlanar(x, y);
    // a tree in the gravel of a yard or a square inside a garden is a tree of that garden
    const g = ctx.garden || ctx.context === CONTEXT.YARD ? gardenAt(pe, pn, rules) : null;
    // the pipeline fills woods with one conifer in five; a garden of broad-leaved trees has none of those
    const needle = !!(prop && prop.lt === 'n' && !(prop.g && g && g.broadleaved));
    let override = g && g.mix ? g.mix : null;
    const wayName = ctx.way && ctx.wayDist < 12 ? ctx.way.n : '';
    const boulevard = !!(rules && wayName && rules.boulevards.includes(wayName)) && ctx.context !== CONTEXT.GARDEN;
    if (boulevard) override = { lime: 0.85, maple: 0.06, elm: 0.04, ash: 0.03, oak: 0.02 };
    if (prop && prop.young) override = { lime: 1 };
    const species = pickSpecies(speciesWeights(ctx.context, needle, override), r.next());
    const s = SPECIES[species];
    let h = prop && prop.h > 0 ? prop.h : (s.id === 'poplar' ? 24 : 13) * (0.8 + 0.4 * r.next());
    // the heights of the data are fillers, those of mapped trees too (8-17 m where the map gives none)
    let rowScale = 1;
    const old = !!(g && g.minHeight && prop && (prop.g || (g.old && r.next() < g.old)));
    if (old) h = Math.max(h, g.minHeight * (0.85 + 0.3 * r.next()));
    else if (prop && !prop.young && ctx.context !== CONTEXT.GARDEN && ctx.context !== CONTEXT.YARD && s.id !== 'poplar' && s.family !== FAMILY.CONIFER && grid.near(x, y, 16, 0.5)) {
      // trees of a row were planted together and stand level with each other: one height for the street (a stretch of
      // it, where it has no name), give or take a tenth
      const level = 11 + 5 * (wayName ? hashFloat('row', wayName) : hashFloat('row', Math.floor(pe / 160), Math.floor(pn / 160)));
      const data = h;
      h = level * (0.91 + 0.18 * r.next());
      rowScale = data > 0 ? h / data : 1;
    }
    if (s.id === 'rowan') h = Math.min(h, 5 + 3 * r.next());
    if (s.id === 'boxelder') h = Math.min(h, 7 + 5 * r.next());
    let flags = 0;
    if (!prop) flags |= TREE_FLAG.SYNTH;
    if (row && rules && wayName && rules.clippedRows.includes(wayName) && s.id === 'lime') flags |= TREE_FLAG.CLIPPED;
    // old garden trees over the clipped walls carry their crowns high (no branch through a trellis)
    if (boulevard || (ctx.context === CONTEXT.STREET && ctx.wayDist < 4) || (g && g.liftCrowns)) flags |= TREE_FLAG.LIFTED;
    // a dead elm waits for the saw in a yard or an outlying district; the show streets and gardens are cleared first
    if (s.id === 'elm' && r.next() < 0.25 && !g && (ctx.context === CONTEXT.SOVIET || (ctx.context === CONTEXT.YARD && ctx.wayDist > 25))) flags |= TREE_FLAG.DEAD;
    // limewashed trunks: housing estates and the inner yards, not the squares and streets of the centre
    if (!g && (ctx.context === CONTEXT.SOVIET || (ctx.context === CONTEXT.YARD && ctx.wayDist > 25)) && s.family !== FAMILY.CONIFER && r.next() < 0.3) flags |= TREE_FLAG.LIMEWASH;
    if (!prop) h = 7 + 9 * r.next();
    if (h < 9 && (!prop || prop.young)) flags |= TREE_FLAG.YOUNG;
    const cr = crownRadius(prop, h, species, r, old) * Math.sqrt(rowScale);
    writeTree(trees, o, ox + x, curb, oz - y, h, cr, species, flags, r);
    o += INSTANCE_STRIDE;
    stats.contexts[ctx.context]++;
  };
  treeProps.forEach((p, k) => {
    place(p.x / 100, p.y / 100, p, k);
    stats.mapped += p.g ? 0 : 1;
    stats.synth += p.g ? 1 : 0;
  });
  for (let k = 0; k < verge.length; k += 2) place(verge[k], verge[k + 1], null, treeProps.length + k);
  stats.trees = nTrees;
  stats.verge = verge.length / 2;

  // shrubs: mapped ones and a scatter over scrub
  const scatter = scrubShrubs(f, key, 400);
  const nShrubs = shrubProps.length + scatter.length / 2;
  const shrubs = new Float32Array(nShrubs * INSTANCE_STRIDE);
  o = 0;
  const shrub = (x, y, idx, mapped) => {
    const r = new Rng(seedFrom('shrub', key, idx, Math.round(x * 100), Math.round(y * 100)));
    const [pe, pn] = toPlanar(x, y);
    const g = gardenAt(pe, pn, rules);
    const lilac = (g && g.hedge === 'lilac') || r.next() < (mapped ? 0.45 : 0.25);
    const species = lilac ? SP.lilac : SP.shrub;
    const h = lilac ? 2.4 + 1.2 * r.next() : 1.2 + 1.4 * r.next();
    const cr = (lilac ? 1.3 : 0.9) * (0.8 + 0.5 * r.next()) * (h / 2.5) + 0.3;
    writeTree(shrubs, o, ox + x, curb, oz - y, h, cr, species, 0, r);
    o += INSTANCE_STRIDE;
  };
  shrubProps.forEach((p, k) => shrub(p.x / 100, p.y / 100, k, true));
  for (let k = 0; k < scatter.length; k += 2) shrub(scatter[k], scatter[k + 1], shrubProps.length + k, false);
  stats.shrubs = nShrubs;

  const hedges = new Float32Array(hedgesOf(tile, f, ox, oz, rules, toPlanar, T));
  stats.hedges = hedges.length / HEDGE_STRIDE;

  // hanging baskets: street lamps along the parade streets (street.md §6.3: one or two per L1 / L2 post)
  const bk = [];
  if (parade.length) {
    for (let k = 0; k < lamps.length; k++) {
      const p = lamps[k];
      if (p.t === 'park') continue;
      const [pe, pn] = toPlanar(p.x / 100, p.y / 100);
      if (paradeDist(pe, pn, parade) > 4) continue;
      const r = new Rng(seedFrom('basket', key, k));
      bk.push(ox + p.x / 100, curb, oz - p.y / 100, r.next() < 0.6 ? 2 : 1, ((p.d || 0) * Math.PI) / 180, r.next());
    }
  }
  const baskets = new Float32Array(bk);
  stats.baskets = bk.length / 6;

  // lawns for the grass field
  const lawns = [];
  for (const a of f.areas) {
    let k = 0;
    if (a.k === 'grass') k = LAWN.MOWN;
    // the squares and gardens of the centre are mown (street.md §11.5); only the depth of a big park (a tile full of
    // it) is left longer
    else if (a.k === 'park' || a.k === 'garden') k = boxArea(a.box) < 60000 ? LAWN.MOWN : LAWN.ROUGH;
    else if (a.k === 'cemetery') k = LAWN.ROUGH;
    else if (a.k === 'pitch' && (!a.s || a.s === 'grass')) k = LAWN.MOWN;
    else if (a.k === 'flowerbed') k = LAWN.BED;
    else if (a.k === 'scrub') k = LAWN.SCRUB;
    // a clump of trees in a garden is mapped as a wood too: long grass only in a real one
    else if (a.k === 'forest') k = boxArea(a.box) < 30000 ? LAWN.ROUGH : LAWN.WILD;
    if (!k) continue;
    if (k !== LAWN.BED && k !== LAWN.MOWN && mownGarden(a.rings[0], ox, j * T, rules)) k = LAWN.MOWN;
    lawns.push({ k, rings: a.rings.map((r) => Float32Array.from(r)), box: a.box });
  }
  // areas are not cut by buildings: the pavilions and palaces that stand on a lawn are holes in it
  const holes = [];
  if (lawns.length) {
    for (const b of f.buildings) {
      const bb = b.box;
      for (const l of lawns) {
        const lb = l.box;
        if (bb[0] > lb[2] || bb[2] < lb[0] || bb[1] > lb[3] || bb[3] < lb[1]) continue;
        holes.push(Float32Array.from(b.rings[0]));
        break;
      }
    }
  }
  for (const l of lawns) delete l.box;

  // the green architecture of the formal gardens that stands on this tile (treillage.js)
  const works = rules && rules.works ? buildWorks(rules.works, { i, j, tileSize: T, y: curb }) : null;
  if (works) {
    stats.works = works.triangles;
    for (const ring of works.holes) holes.push(Float32Array.from(ring, (v, k) => v - (k % 2 ? j * T : i * T)));
    delete works.holes;
  }

  return { trees, shrubs, hedges, baskets, lawns, holes, works, stats };
}
