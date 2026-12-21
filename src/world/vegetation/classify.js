/**
 * What grows on one tile, read from the baked data (runs in a worker, see src/workers/tasks/vegetation.js).
 *
 * `classifyTile(tile, opts)` returns compact typed arrays for the vegetation system:
 * - `trees`, `shrubs`: instances, `INSTANCE_STRIDE` floats each (see `INST`), world coordinates;
 * - `hedges`: straight hedge pieces, `HEDGE_STRIDE` floats each; the trellis walls of the Summer Garden are set
 *   back behind the statues of `rules.keepOut`, one run behind a row, splayed returns (`setbacksNear`,
 *   `setBackLine`; a niche, `routeRoundNiches`, for a statue with no main wall near);
 * - `baskets`: hanging flower baskets on the lamp posts of the parade streets;
 * - `lawns`: the lawn, bed and scrub polygons in tile metres, for the grass field near the player.
 *
 * Every tree prop of the data becomes a tree (mapped beats generated); the species comes from the context of
 * the tree (street.md §11.2: street row, canal bank, old garden, historic yard, Soviet district) and from the
 * named gardens (gardens.js). Tier E streets, which the pipeline leaves without trees, get rows on their
 * verges (street.md §11.1: 6-8 m apart). Nothing is planted on the parade streets.
 */
import { seedFrom, Rng } from '../../core/rng.js';
import { pointInRing, distSqToSegment } from '../../core/geo.js';
import { SPECIES, SP, CONTEXT, FAMILY, speciesWeights, pickSpecies } from './species.js';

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
 */
function prepare(tile) {
  const areas = [];
  for (const a of tile.areas || []) {
    const rings = a.p.map(toMetres);
    areas.push({ k: a.k, s: a.s, rings, box: ringBox(rings[0]) });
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

/**
 * Context of a tree (street.md §11.2) and what the neighbourhood says about it.
 * @returns {{context: number, way: Object|null, wayDist: number}}
 */
function contextOf(x, y, f, row) {
  let garden = false;
  let onGrass = false;
  for (const a of f.areas) {
    if (!GARDEN_KINDS.has(a.k) && a.k !== 'grass' && a.k !== 'scrub') continue;
    if (!inPoly(x, y, a.rings, a.box)) continue;
    if (GARDEN_KINDS.has(a.k) || a.k === 'scrub') garden = true;
    else onGrass = true;
    break;
  }
  if (onGrass && !garden) {
    // a lawn inside a park is cut out of the park polygon: look for the park around it
    for (const a of f.areas) {
      if (GARDEN_KINDS.has(a.k) && boxDist(x, y, a.box) < 25 && edgeDistSq(x, y, a.rings) < 25 * 25) {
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
 * Mapped crowns win; synthesised ones lean towards the species' proportions.
 */
function crownRadius(prop, h, species, r) {
  const s = SPECIES[species];
  const own = (s.width * h) / 2;
  let cr = prop && prop.cr > 0 ? prop.cr : own;
  if (prop && prop.g) cr = cr * 0.5 + own * 0.5;
  if (s.family === FAMILY.CONIFER) cr = Math.min(cr, own * 1.15);
  return Math.max(0.6, cr * (0.92 + 0.16 * r.next()));
}

/** Floats per keep-out of `opts.rules.keepOut`: e, n (planar), front e, front n (unit), width, depth (m). */
export const KEEP_STRIDE = 6;
/**
 * The niche a trellis wall makes round a statue (landmarks.md §3.16: the statues stand on the alley side, in
 * front of the green lattice, each with a little air round it): clear width at least NICHE_MIN_WIDTH and the
 * pedestal plus NICHE_SIDE on either side; NICHE_BACK behind the pedestal; the niche reaches NICHE_FRONT
 * in front of the pedestal's front face towards the alley (only the hedge behind that line is rerouted).
 */
const NICHE_MIN_WIDTH = 1.8;
const NICHE_SIDE = 0.5;
const NICHE_BACK = 0.3;
const NICHE_FRONT = 0.7;

/**
 * The keep-out rectangles of the statues near a tile, in tile metres, with the hedge's half width added: `c`
 * centre, `f` front (towards the alley), `r` right, `a` half width, `b` depth behind the centre, `front` reach in
 * front of the centre.
 */
function nichesNear(keep, i0, j0, T, hw) {
  const out = [];
  if (!keep || !keep.length) return out;
  for (let k = 0; k + KEEP_STRIDE <= keep.length; k += KEEP_STRIDE) {
    const x = keep[k] - i0, y = keep[k + 1] - j0;
    if (x < -8 || y < -8 || x > T + 8 || y > T + 8) continue;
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
      a: Math.max(NICHE_MIN_WIDTH / 2, w / 2 + NICHE_SIDE) + hw,
      b: d / 2 + NICHE_BACK + hw,
      front: d / 2 + NICHE_FRONT,
    });
  }
  return out;
}

/** Parameter range [t0, t1] of the segment p -> q inside the niche rectangle (shrunk by `eps`), or null. */
function clipNiche(N, p, q, eps) {
  const u0 = (p[0] - N.c[0]) * N.r[0] + (p[1] - N.c[1]) * N.r[1];
  const v0 = (p[0] - N.c[0]) * N.f[0] + (p[1] - N.c[1]) * N.f[1];
  const du = (q[0] - p[0]) * N.r[0] + (q[1] - p[1]) * N.r[1];
  const dv = (q[0] - p[0]) * N.f[0] + (q[1] - p[1]) * N.f[1];
  let t0 = 0, t1 = 1;
  // Liang-Barsky against -a <= u <= a, -b <= v <= front
  const lim = [
    [-du, u0 + N.a - eps],
    [du, N.a - eps - u0],
    [-dv, v0 + N.b - eps],
    [dv, N.front - eps - v0],
  ];
  for (const [pp, qq] of lim) {
    if (Math.abs(pp) < 1e-12) {
      if (qq < 0) return null;
      continue;
    }
    const t = qq / pp;
    if (pp < 0) {
      if (t > t1) return null;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return null;
      if (t < t1) t1 = t;
    }
  }
  return t1 - t0 > 1e-9 ? [t0, t1] : null;
}

/**
 * The way round a niche rectangle from boundary point `e` to boundary point `x` (tile metres): along its sides
 * and back, never along its front (the alley side) when there is a choice. Returns the corners passed, in order.
 */
function aroundNiche(N, e, x) {
  const loc = (p) => [(p[0] - N.c[0]) * N.r[0] + (p[1] - N.c[1]) * N.r[1], (p[0] - N.c[0]) * N.f[0] + (p[1] - N.c[1]) * N.f[1]];
  const A = N.a, B = N.b, F = N.front;
  // corners: front-left, back-left, back-right, front-right; edges between them, the last one (back to the
  // first corner) is the front
  const C = [[-A, F], [-A, -B], [A, -B], [A, F]];
  const L = [F + B, 2 * A, F + B, 2 * A];
  const total = L[0] + L[1] + L[2] + L[3];
  const perim = (p) => {
    const [u, v] = loc(p);
    const d = [Math.abs(u + A), Math.abs(v + B), Math.abs(u - A), Math.abs(v - F)];
    let k = 0;
    for (let m = 1; m < 4; m++) if (d[m] < d[k]) k = m;
    const s0 = k === 0 ? 0 : k === 1 ? L[0] : k === 2 ? L[0] + L[1] : L[0] + L[1] + L[2];
    const along = k === 0 ? F - v : k === 1 ? u + A : k === 2 ? v + B : A - u;
    return s0 + Math.min(Math.max(along, 0), L[k]);
  };
  const frontFrom = L[0] + L[1] + L[2];
  const se = perim(e), sx = perim(x);
  // length of the front edge covered walking forward from s to s + len (s < total, len < total)
  const ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  const frontOn = (s, len) => ov(s, s + len, frontFrom, total) + ov(s, s + len, frontFrom + total, 2 * total);
  const fwd = (sx - se + total) % total;
  const back = total - fwd;
  const fF = frontOn(se, fwd), fB = frontOn(sx, back);
  const forward = fF < fB - 1e-6 || (Math.abs(fF - fB) <= 1e-6 && fwd <= back);
  // corner k sits at perimeter position S[k]
  const S = [0, L[0], L[0] + L[1], L[0] + L[1] + L[2]];
  const out = [];
  const pt = (k) => [N.c[0] + C[k][0] * N.r[0] + C[k][1] * N.f[0], N.c[1] + C[k][0] * N.r[1] + C[k][1] * N.f[1]];
  if (forward) {
    const pass = [];
    for (let k = 0; k < 4; k++) {
      const d = (S[k] - se + total) % total;
      if (d > 1e-6 && d < fwd - 1e-6) pass.push([d, k]);
    }
    pass.sort((p, q) => p[0] - q[0]);
    for (const [, k] of pass) out.push(pt(k));
  } else {
    const pass = [];
    for (let k = 0; k < 4; k++) {
      const d = (se - S[k] + total) % total;
      if (d > 1e-6 && d < back - 1e-6) pass.push([d, k]);
    }
    pass.sort((p, q) => p[0] - q[0]);
    for (const [, k] of pass) out.push(pt(k));
  }
  return out;
}

/**
 * Reroute a hedge line round the niches of the statues it would touch: the part inside a niche rectangle is
 * replaced by the way round its sides and back, so that the statue stands in front of the wall with air round
 * it and the alley keeps its width. A line that starts or ends inside a niche is cut at its edge.
 * @param {number[][]} pts `[[x, y], ...]` tile metres
 * @param {Object[]} niches from `nichesNear`
 * @returns {number[][][]} the lines that remain
 */
export function routeRoundNiches(pts, niches) {
  let lines = [pts];
  const EPS = 0.02;
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (const N of niches) {
    const next = [];
    for (const line of lines) {
      let cur = [line[0]];
      let inside = false;
      // where the line came into the niche (null: it started inside)
      let entry = null;
      const leave = (x) => {
        if (entry) {
          for (const c of aroundNiche(N, entry, x)) cur.push(c);
          cur.push(x);
        } else cur = [x];
        inside = false;
        entry = null;
      };
      const enter = (p, q, r, first) => {
        if (r[0] <= 1e-9 && first) {
          cur = [];
          entry = null;
        } else {
          if (r[0] > 1e-9) cur.push(lerp(p, q, r[0]));
          entry = cur[cur.length - 1];
        }
        inside = true;
        if (r[1] < 1 - 1e-9) {
          leave(lerp(p, q, r[1]));
          cur.push(q);
        }
      };
      for (let k = 0; k + 1 < line.length; k++) {
        const p = line[k], q = line[k + 1];
        const r = clipNiche(N, p, q, EPS);
        if (!inside) {
          if (!r) cur.push(q);
          else enter(p, q, r, k === 0);
          continue;
        }
        if (r && r[0] <= 1e-9) {
          // still inside at p
          if (r[1] < 1 - 1e-9) {
            leave(lerp(p, q, r[1]));
            cur.push(q);
          }
          continue;
        }
        // p lies on the edge: the line left there; the rest of the segment as from outside
        leave(p);
        if (!r) cur.push(q);
        else enter(p, q, r, false);
      }
      // a line that ends inside stops at the niche's edge
      if (cur.length >= 2) next.push(cur);
    }
    lines = next;
  }
  return lines;
}

/**
 * The set-back of the trellis walls behind the statues (landmarks.md §3.16: the statues stand on the alley side,
 * in front of the lattice). The mapped lines often wrap a box round each statue, which leaves it recessed behind
 * the face of its wall and hidden from along the alley. Instead the wall behind a statue is set back: its face
 * SET_AIR behind the pedestal over the pedestal plus NICHE_SIDE on either side (at least NICHE_MIN_WIDTH clear),
 * with returns splayed at 45° back to the wall line, so the statue reads from along the lane. Statues on one wall
 * and one side less than RUN_GAP apart share one continuous set-back (a row of statues stands in front of one
 * straight run of lattice, not each in a box). Only the wall's own band is moved (up to SET_BAND in front of its
 * face), never towards the alley.
 */
const SET_AIR = 0.3;
/** Thickness of a trellis wall (lattice and the clipped linden behind it), m. */
const TRELLIS_WIDTH = 0.9;
const RUN_GAP = 22;
const SET_BAND = 0.75;
/** A main wall: a straight piece at least MAIN_MIN_LEN long whose centre line passes within MAIN_REACH of the statue. */
const MAIN_MIN_LEN = 2.5;
const MAIN_REACH = 2.6;

/**
 * The set-backs the statues near a tile ask of its trellis lines, in tile metres: a frame on the main wall (`o`
 * a point of its centre line, `t` along it, `n` towards the alley) and the profile of the new centre line: `vb`
 * (negative: behind the old line) over `u0..u1` along `t`, rising at 45° outside, applied up to `vlim`.
 * Statues the walls do not reach get no set-back; the ones with no main wall near are left to `nichesNear`.
 * @param {number[]} keep `KEEP_STRIDE` floats per statue, planar
 * @param {number[][][]} lines trellis lines of the tile, `[[x, y], ...]` tile metres
 * @param {number} hw half width of the wall
 * @returns {{runs: Object[], handled: Set<number>}} `handled`: indices (k / KEEP_STRIDE) of the statues a main
 *   wall took care of
 */
export function setbacksNear(keep, lines, i0, j0, T, hw) {
  const runs = [];
  const handled = new Set();
  if (!keep || !keep.length || !lines.length) return { runs, handled };
  const segs = [];
  const all = [];
  for (const ln of lines) {
    for (let k = 0; k + 1 < ln.length; k++) {
      const p = ln[k], q = ln[k + 1];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 1e-6) continue;
      const s = { p, q, len, t: [(q[0] - p[0]) / len, (q[1] - p[1]) / len] };
      all.push(s);
      if (len >= MAIN_MIN_LEN) segs.push(s);
    }
  }
  // first hit of a ray (from `a` along unit `d`, up to `max`) on any wall centre line widened by hw
  const ray = (a, d, max) => {
    let best = Infinity;
    for (const s of all) {
      const n = [-s.t[1], s.t[0]];
      const den = d[0] * n[0] + d[1] * n[1];
      if (Math.abs(den) < 1e-9) continue;
      for (const off of [-hw, hw]) {
        const tt = ((s.p[0] - a[0]) * n[0] + (s.p[1] - a[1]) * n[1] + off) / den;
        if (tt < 0 || tt > max || tt >= best) continue;
        const u = (a[0] + d[0] * tt - s.p[0]) * s.t[0] + (a[1] + d[1] * tt - s.p[1]) * s.t[1];
        if (u >= 0 && u <= s.len) best = tt;
      }
    }
    return best;
  };
  // does a wall piece (parallel to `s`, or any with `anyDir`) cross the box u0..u1 (along `s`), v0..v1 (across,
  // towards side `sd`)?
  const parallelIn = (s, sd, u0, u1, v0, v1, anyDir = false) => {
    const n = [-s.t[1] * sd, s.t[0] * sd];
    const uv = (p) => [(p[0] - s.p[0]) * s.t[0] + (p[1] - s.p[1]) * s.t[1], (p[0] - s.p[0]) * n[0] + (p[1] - s.p[1]) * n[1]];
    for (const q of all) {
      if (q === s || (!anyDir && Math.abs(q.t[0] * s.t[0] + q.t[1] * s.t[1]) < 0.9)) continue;
      const [a0, b0] = uv(q.p), [a1, b1] = uv(q.q);
      let t0 = 0, t1 = 1;
      let ok = true;
      for (const [pp, qq] of [[-(a1 - a0), a0 - u0], [a1 - a0, u1 - a0], [-(b1 - b0), b0 - v0], [b1 - b0, v1 - b0]]) {
        if (Math.abs(pp) < 1e-12) {
          if (qq < 0) ok = false;
          continue;
        }
        const r = qq / pp;
        if (pp < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
      if (ok && t0 <= t1) return true;
    }
    return false;
  };
  const att = [];
  for (let k = 0; k + KEEP_STRIDE <= keep.length; k += KEEP_STRIDE) {
    const c = [keep[k] - i0, keep[k + 1] - j0];
    if (c[0] < -8 || c[1] < -8 || c[0] > T + 8 || c[1] > T + 8) continue;
    let fx = keep[k + 2], fy = keep[k + 3];
    const fl = Math.hypot(fx, fy) || 1;
    fx /= fl;
    fy /= fl;
    const w = keep[k + 4] > 0 ? keep[k + 4] : 1, d = keep[k + 5] > 0 ? keep[k + 5] : 1;
    // the main wall: near, long, and preferably behind the statue rather than beside it
    let best = null;
    for (const s of segs) {
      const along = (c[0] - s.p[0]) * s.t[0] + (c[1] - s.p[1]) * s.t[1];
      const n = [-s.t[1], s.t[0]];
      const fn = fx * n[0] + fy * n[1];
      // a wall behind the statue may stop just short of it (a mapped box round the statue, the wall going on
      // beyond); one beside it must run past it (not the other wall of a corner)
      if (Math.abs(fn) >= 0.5 ? along < -2 || along > s.len + 2 : along < 0.5 || along > s.len - 0.5) continue;
      const off = (c[0] - s.p[0]) * n[0] + (c[1] - s.p[1]) * n[1];
      const tc = Math.max(0, Math.min(s.len, along));
      const dist = Math.hypot(c[0] - s.p[0] - s.t[0] * tc, c[1] - s.p[1] - s.t[1] * tc);
      if (dist > MAIN_REACH) continue;
      // a statue past the end of its wall: only where the wall goes on beyond it (a mapped box round it), not at
      // a corner or a wall's end
      const sd = fn < 0 ? -1 : 1;
      if (along < 0 && !parallelIn(s, sd, along - 3, along, -0.4, 0.4)) continue;
      if (along > s.len && !parallelIn(s, sd, along, along + 3, -0.4, 0.4)) continue;
      // a statue behind the line it looks at: only inside a mapped box (wall behind it or going back beside it),
      // not a statue that faces a wall
      const sv = sd * off;
      if (Math.abs(fn) >= 0.5 && sv < -0.1 && !parallelIn(s, sd, along - 1.2, along + 1.2, sv - 1.6, sv - 0.2, true)) continue;
      const score = ((Math.abs(fn) + 0.25) * Math.min(s.len, 8)) / (0.5 + dist);
      if (!best || score > best.score) best = { s, n, off, fn, along, score };
    }
    if (!best) continue;
    handled.add(k / KEEP_STRIDE);
    const { s } = best;
    let n = best.n, off = best.off;
    // the alley side: where the statue looks; for one that looks along its wall, the side its centre stands on,
    // or when it stands on the line, the side of the nearer wall across (an alley is narrower than a bosquet)
    let side = Math.sign(best.fn);
    if (Math.abs(best.fn) < 0.5 && Math.abs(off) > 0.25) side = Math.sign(off);
    else if (Math.abs(best.fn) < 0.5) {
      const q = [c[0] - n[0] * off, c[1] - n[1] * off];
      const plus = ray([q[0] + n[0] * 2, q[1] + n[1] * 2], n, 14);
      const minus = ray([q[0] - n[0] * 2, q[1] - n[1] * 2], [-n[0], -n[1]], 14);
      side = plus < minus ? 1 : minus < plus ? -1 : Math.sign(off) || Math.sign(best.fn) || 1;
    }
    if (side < 0) {
      n = [-n[0], -n[1]];
      off = -off;
    }
    const t = s.t;
    // the pedestal's half extents along the wall and across it
    const rx = fy, ry = -fx;
    const eu = Math.abs(fx * t[0] + fy * t[1]) * (d / 2) + Math.abs(rx * t[0] + ry * t[1]) * (w / 2);
    const ev = Math.abs(fx * n[0] + fy * n[1]) * (d / 2) + Math.abs(rx * n[0] + ry * n[1]) * (w / 2);
    let vb = off - ev - SET_AIR - hw;
    // proud of the wall with air behind already: nothing to do
    if (vb >= -0.08) continue;
    const a = Math.max(NICHE_MIN_WIDTH / 2, eu + NICHE_SIDE) + hw;
    // a mapped box a little deeper than the set-back is flattened with it, not left behind as a double wall
    let deep = vb;
    for (const q of all) {
      const ends = [q.p, q.q].map((p) => [(p[0] - s.p[0]) * t[0] + (p[1] - s.p[1]) * t[1], (p[0] - s.p[0]) * n[0] + (p[1] - s.p[1]) * n[1]]);
      const [[ua, va], [ub, vq]] = ends;
      for (const [u, v] of [[ua, va], [ub, vq]]) if (u >= best.along - a && u <= best.along + a && v < vb && v >= vb - 0.8) deep = Math.min(deep, v);
    }
    if (deep < vb) vb = deep - 0.02;
    att.push({ o: s.p, t, n, uc: best.along, a, vb, id: k / KEEP_STRIDE });
  }
  // rows: statues on one wall line and one side, close along it, share a run (in the frame of the first)
  att.sort((p, q) => p.o[0] - q.o[0] || p.o[1] - q.o[1] || p.uc - q.uc);
  const used = new Array(att.length).fill(false);
  for (let i = 0; i < att.length; i++) {
    if (used[i]) continue;
    const A = att[i];
    const members = [{ uc: A.uc, a: A.a, vb: A.vb, id: A.id }];
    used[i] = true;
    for (let j = i + 1; j < att.length; j++) {
      if (used[j]) continue;
      const B = att[j];
      if (B.t[0] * A.t[0] + B.t[1] * A.t[1] < 0.985 && B.t[0] * A.t[0] + B.t[1] * A.t[1] > -0.985) continue;
      if (B.n[0] * A.n[0] + B.n[1] * A.n[1] < 0.98) continue;
      // the same line: B's frame origin lies on A's line
      if (Math.abs((B.o[0] - A.o[0]) * A.n[0] + (B.o[1] - A.o[1]) * A.n[1]) > 0.4) continue;
      const bo = (B.o[0] - A.o[0]) * A.t[0] + (B.o[1] - A.o[1]) * A.t[1];
      const buc = bo + B.uc * (B.t[0] * A.t[0] + B.t[1] * A.t[1]);
      members.push({ uc: buc, a: B.a, vb: B.vb, id: B.id, j });
    }
    // chain the members along the line: neighbours less than RUN_GAP apart
    members.sort((p, q) => p.uc - q.uc);
    const start = members.findIndex((m) => m.j === undefined);
    let lo = start, hi = start;
    while (lo > 0 && members[lo].uc - members[lo].a - (members[lo - 1].uc + members[lo - 1].a) < RUN_GAP) lo--;
    while (hi + 1 < members.length && members[hi + 1].uc - members[hi + 1].a - (members[hi].uc + members[hi].a) < RUN_GAP) hi++;
    let u0 = Infinity, u1 = -Infinity, vb = 0;
    const ids = [];
    for (let m = lo; m <= hi; m++) {
      const M = members[m];
      ids.push(M.id);
      if (M.j !== undefined) used[M.j] = true;
      u0 = Math.min(u0, M.uc - M.a);
      u1 = Math.max(u1, M.uc + M.a);
      vb = Math.min(vb, M.vb);
    }
    runs.push({ o: A.o, t: A.t, n: A.n, u0, u1, vb, vlim: hw + SET_BAND, ids });
  }
  return { runs, handled };
}

/**
 * Set a line back by one run of `setbacksNear`: every point of the line within the wall's band that lies in
 * front of the run's profile moves straight back onto it (so a straight wall gets a flat set-back with 45°
 * returns, a mapped box round a statue is flattened, a wall end is pulled back). Points behind the profile or in
 * front of the band stay.
 * @param {number[][]} pts `[[x, y], ...]` tile metres
 * @param {{o: number[], t: number[], n: number[], u0: number, u1: number, vb: number, vlim: number}} R
 * @returns {number[][]}
 */
export function setBackLine(pts, R) {
  const P = (u) => (u < R.u0 ? R.vb + (R.u0 - u) : u > R.u1 ? R.vb + (u - R.u1) : R.vb);
  const loc = (p) => {
    const dx = p[0] - R.o[0], dy = p[1] - R.o[1];
    return [dx * R.t[0] + dy * R.t[1], dx * R.n[0] + dy * R.n[1]];
  };
  const glob = (u, v) => [R.o[0] + R.t[0] * u + R.n[0] * v, R.o[1] + R.t[1] * u + R.n[1] * v];
  const moved = (u, v) => v <= R.vlim + 1e-9 && v > P(u);
  const out = [];
  const push = (u, v) => {
    const g = glob(u, v);
    const l = out[out.length - 1];
    if (!l || Math.hypot(g[0] - l[0], g[1] - l[1]) > 1e-4) out.push(g);
  };
  const L = pts.map(loc);
  if (!L.length) return [];
  for (let k = 0; k < L.length; k++) {
    const [ua, va] = L[k];
    if (k === 0) {
      push(ua, moved(ua, va) ? P(ua) : va);
      continue;
    }
    const [u0, v0] = L[k - 1];
    const du = ua - u0, dv = va - v0;
    // where the segment crosses a corner of the profile, the profile itself, or the edge of the band
    const ts = [];
    if (Math.abs(du) > 1e-12) for (const uu of [R.u0, R.u1]) ts.push((uu - u0) / du);
    // v - P(u) on each straight piece of the profile: left splay (u < u0), flat, right splay (u > u1)
    for (const [cu, c0] of [[1, -R.vb - R.u0], [0, -R.vb], [-1, -R.vb + R.u1]]) {
      // g(t) = v0 + dv t + cu (u0 + du t) + c0
      const g0 = v0 + cu * u0 + c0, g1 = dv + cu * du;
      if (Math.abs(g1) > 1e-12) ts.push(-g0 / g1);
    }
    if (Math.abs(dv) > 1e-12) ts.push((R.vlim - v0) / dv);
    const inner = ts.filter((x) => x > 1e-9 && x < 1 - 1e-9).sort((x, y) => x - y);
    for (const tt of [...inner, 1]) {
      const u = u0 + du * tt, v = v0 + dv * tt;
      const at = Math.abs(v - R.vlim) < 1e-7 && v > P(u);
      if (at && tt < 1) {
        // leaving or entering the band: both the moved and the unmoved point, in order
        if (dv > 0) {
          push(u, P(u));
          push(u, v);
        } else {
          push(u, v);
          push(u, P(u));
        }
      } else push(u, moved(u, v) ? P(u) : v);
    }
  }
  return out;
}

/**
 * Hedges of a tile from the mapped barriers. Trellis walls are set back behind the statues of `keepOut`
 * (`setbacksNear`); a statue with no main wall near gets a niche (`routeRoundNiches`).
 * @returns {number[]}
 */
function hedgesOf(tile, f, ox, oz, rules, toPlanar, T) {
  const out = [];
  const o0 = toPlanar(0, 0);
  const keep = rules && rules.keepOut && rules.keepOut.length ? rules.keepOut : null;
  const walls = [];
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
    walls.push({ pl, style, h, width, seed0: seedFrom('hedge', ox, oz, pl[0], pl[1]) });
  }
  // the trellis walls: set back behind the statues on them, a niche round a statue with no main wall near
  let setbacks = null;
  let niches = null;
  if (keep) {
    const lines = [];
    for (const W of walls) {
      if (W.style !== HEDGE_STYLE.TRELLIS) continue;
      W.pts = [];
      for (let k = 0; k + 1 < W.pl.length; k += 2) W.pts.push([W.pl[k], W.pl[k + 1]]);
      lines.push(W.pts);
    }
    if (lines.length) {
      setbacks = setbacksNear(keep, lines, o0[0], o0[1], T, TRELLIS_WIDTH / 2);
      niches = nichesNear(keep, o0[0], o0[1], T, TRELLIS_WIDTH / 2).filter((N) => !setbacks.handled.has(N.k));
    }
  }
  for (const W of walls) {
    let lines = [W.pl];
    if (W.pts && setbacks) {
      let pts = W.pts;
      for (const R of setbacks.runs) pts = setBackLine(pts, R);
      let ls = pts.length >= 2 ? [pts] : [];
      if (niches.length) ls = ls.flatMap((ln) => routeRoundNiches(ln, niches));
      lines = ls.map((ln) => ln.flat());
    }
    for (let li = 0; li < lines.length; li++) {
      const seedL = li ? (W.seed0 + li * 15485863) % 100000 : W.seed0;
      hedgePieces(out, lines[li], ox, oz, W.h, W.width, W.style, seedL);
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
  near(x, y, d) {
    const c = this.cell;
    const r = Math.ceil(d / c);
    const ci = Math.floor(x / c);
    const cj = Math.floor(y / c);
    const d2 = d * d;
    for (let i = ci - r; i <= ci + r; i++) {
      for (let j = cj - r; j <= cj + r; j++) {
        const a = this.map.get(`${i},${j}`);
        if (!a) continue;
        for (let k = 0; k < a.length; k += 2) if ((a[k] - x) ** 2 + (a[k + 1] - y) ** 2 < d2) return true;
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
  const f = prepare(tile);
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
    const g = ctx.garden ? gardenAt(pe, pn, rules) : null;
    const needle = !!(prop && prop.lt === 'n');
    let override = g && g.mix ? g.mix : null;
    const wayName = ctx.way && ctx.wayDist < 12 ? ctx.way.n : '';
    const boulevard = !!(rules && wayName && rules.boulevards.includes(wayName)) && ctx.context !== CONTEXT.GARDEN;
    if (boulevard) override = { lime: 0.85, maple: 0.06, elm: 0.04, ash: 0.03, oak: 0.02 };
    const species = pickSpecies(speciesWeights(ctx.context, needle, override), r.next());
    const s = SPECIES[species];
    let h = prop && prop.h > 0 ? prop.h : (s.id === 'poplar' ? 24 : 13) * (0.8 + 0.4 * r.next());
    if (g && g.minHeight && prop && prop.g) h = Math.max(h, g.minHeight * (0.85 + 0.3 * r.next()));
    if (s.id === 'rowan') h = Math.min(h, 5 + 3 * r.next());
    if (s.id === 'boxelder') h = Math.min(h, 7 + 5 * r.next());
    let flags = 0;
    if (!prop) flags |= TREE_FLAG.SYNTH;
    if (row && rules && wayName && rules.clippedRows.includes(wayName) && s.id === 'lime') flags |= TREE_FLAG.CLIPPED;
    if (boulevard || (ctx.context === CONTEXT.STREET && ctx.wayDist < 4)) flags |= TREE_FLAG.LIFTED;
    if (s.id === 'elm' && r.next() < 0.25) flags |= TREE_FLAG.DEAD;
    if ((ctx.context === CONTEXT.YARD || ctx.context === CONTEXT.SOVIET) && s.family !== FAMILY.CONIFER && r.next() < 0.3) flags |= TREE_FLAG.LIMEWASH;
    if (!prop) {
      h = 7 + 9 * r.next();
      if (h < 9) flags |= TREE_FLAG.YOUNG;
    }
    const cr = crownRadius(prop, h, species, r);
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
    else if (a.k === 'park' || a.k === 'garden' || a.k === 'cemetery') k = LAWN.ROUGH;
    else if (a.k === 'pitch' && (!a.s || a.s === 'grass')) k = LAWN.MOWN;
    else if (a.k === 'flowerbed') k = LAWN.BED;
    else if (a.k === 'scrub') k = LAWN.SCRUB;
    else if (a.k === 'forest') k = LAWN.WILD;
    if (!k) continue;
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

  return { trees, shrubs, hedges, baskets, lawns, holes, stats };
}
