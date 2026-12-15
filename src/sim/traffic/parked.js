/**
 * Parked cars along the kerbs (README rule 20, street.md §2.2 and §9.4, life.md §3.4): nose to tail in the
 * parking strips of the navigation graph (`edgeParkL` / `edgeParkR`, 2 m wide), facing the direction of travel
 * of their side, with the occupancy of the street's tier; junction corners, crossings, signals and stops kept
 * free; on narrow side streets without a strip a few cars stand half on the pavement. Deterministic: the same
 * street always gets the same cars, from a seed made of its geometry and name.
 *
 * Pure: works on a `NavGraph`; the traffic system turns the records into instances.
 *
 * ```js
 * const n = parkedOnEdge(graph, edge, { stops, dayOfYear }, out, 0);   // records written into `out`
 * out[k * REC + P.X] ...                                                // see P
 * ```
 */
import { rng as makeRng } from '../../core/rng.js';
import { EDGE, NODE, DE } from '../nav/const.js';
import { BODY, pickParkedVehicle } from '../vehicles/catalog.js';
import { streetTier, kerbOccupancy } from './clock.js';

/** Fields of a parked-car record (Float32Array, `REC` floats each). Same layout as the batch's packed record. */
export const P = Object.freeze({
  X: 0,
  Y: 1,
  Z: 2,
  YAW: 3,
  PITCH: 4,
  ROLL: 5,
  TYPE: 6,
  LIVERY: 7,
  SEED: 8,
  DIRT: 9,
  PAINT: 10, // 3 floats, sRGB 0..1 (the batch converts)
  ACCENT: 13, // 3 floats
  METALLIC: 16,
  LIGHTS: 17,
  SPIN: 18,
  STEER: 19,
});
/** Floats per record. */
export const REC = 20;

/** Gap between parked cars, metres (min, max). */
const GAP = [0.5, 1.5];
/** Kept free beyond the junction setback at a junction, metres. */
const CORNER_FREE = 5;
/** Kept free on each side of a stop's pole, metres. */
const STOP_FREE = 15;
/** Kept free before and after a crossing or signal node, metres. */
const CROSSING_FREE = 6;

const _s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };

/** Drivable edges at a node (foot edges do not make a junction). */
function drivableDegree(g, node) {
  let n = 0;
  for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) if (g.deFlags[g.adj[p]] & DE.DRIVE || g.deFlags[g.adj[p] ^ 1] & DE.DRIVE) n++;
  return n;
}

function freeAtEnd(g, e, node, de) {
  const f = g.nodeFlags[node];
  let free = 0;
  if (f & (NODE.CROSSING | NODE.SIGNAL | NODE.CROSSING_SIGNALS)) free = Math.max(free, CROSSING_FREE + 2);
  const deg = drivableDegree(g, node);
  if (deg >= 3) free = Math.max(free, g.deTrim[de] + CORNER_FREE);
  else if (deg === 1) free = Math.max(free, 3); // dead end: room to turn
  // foot ways joining the node: a crossing or a path to a door; leave it free
  if (g.degree(node) > deg) free = Math.max(free, 4);
  if (g.nodeFlags[node] & NODE.BORDER) free = Math.max(free, 2);
  return free;
}

/**
 * Stops as a flat grid for the "keep the stop free" test.
 * @param {{stopPX: Float32Array, stopPZ: Float32Array, stopCount: number}|null} transit
 * @returns {{cell: number, map: Map<number, number[]>}|null}
 */
export function stopGrid(transit) {
  if (!transit || !transit.stopPX) return null;
  const count = transit.stopCount !== undefined ? transit.stopCount : transit.stopPX.length;
  if (!count) return null;
  const cell = 32;
  const map = new Map();
  for (let k = 0; k < count; k++) {
    const x = transit.stopPX[k];
    const z = transit.stopPZ[k];
    const key = Math.floor(x / cell) * 65536 + Math.floor(z / cell);
    let a = map.get(key);
    if (!a) map.set(key, (a = []));
    a.push(x, z);
  }
  return { cell, map };
}

function nearStop(grid, x, z, r) {
  if (!grid) return false;
  const c = grid.cell;
  const i0 = Math.floor((x - r) / c);
  const i1 = Math.floor((x + r) / c);
  const j0 = Math.floor((z - r) / c);
  const j1 = Math.floor((z + r) / c);
  const r2 = r * r;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const a = grid.map.get(i * 65536 + j);
      if (!a) continue;
      for (let k = 0; k < a.length; k += 2) {
        const dx = a[k] - x;
        const dz = a[k + 1] - z;
        if (dx * dx + dz * dz < r2) return true;
      }
    }
  }
  return false;
}

/**
 * The rows an edge can carry: `[side, offset, facingForward, half]` for the left (-1) and right (+1) kerb of
 * the direction a -> b. `offset` is the lateral position of the car's centre line, metres right of a -> b.
 * @param {import('../nav/graph.js').NavGraph} g @param {number} e
 * @returns {Array<{side: number, offset: number, forward: boolean, half: boolean}>}
 */
export function parkingRows(g, e) {
  const rows = [];
  const lf = g.deLanes[2 * e];
  const lb = g.deLanes[2 * e + 1];
  if (lf + lb === 0) return rows;
  const f = g.edgeFlags[e];
  if (f & (EDGE.TUNNEL | EDGE.PASSAGE | EDGE.ROUNDABOUT) || g.edgeBridge[e]) return rows;
  const w = g.edgeWidth[e];
  const k = g.className(e);
  for (const side of [-1, 1]) {
    const strip = side > 0 ? g.edgeParkR[e] : g.edgeParkL[e];
    // the direction of travel along this kerb: the right kerb of a -> b belongs to a -> b when it has lanes
    const forward = side > 0 ? lf > 0 : lb === 0;
    if (strip > 0) {
      rows.push({ side, offset: side * strip, forward, half: false });
      continue;
    }
    // tier B: room left at the kerb beyond the outer lane
    const de = side > 0 ? 2 * e : 2 * e + 1;
    const lanes = g.deLanes[de];
    let outer;
    if (lanes > 0) outer = g.laneOffset(de, lanes - 1) + g.deLaneW[de] / 2;
    else {
      // a one-way street seen from its other kerb: the lanes of the other direction, mirrored
      const o = de ^ 1;
      outer = -(g.laneOffset(o, 0) - g.deLaneW[o] / 2);
    }
    const free = w / 2 - outer;
    if (free >= 2.05 && !(g.deFlags[de] & DE.BUS_LANE)) {
      rows.push({ side, offset: side * (w / 2 - 1.0), forward, half: false });
      continue;
    }
    // narrow side streets: half on the pavement where the pavement is wide enough
    const walk = side > 0 ? g.edgeSr[e] : g.edgeSl[e];
    if ((k === 'residential' || k === 'unclassified' || k === 'living_street') && walk > 0 && (walk - w / 2) * 2 >= 2.6 && w >= 4.5) {
      rows.push({ side, offset: side * (w / 2 + 0.05), forward, half: true });
    }
  }
  return rows;
}

/**
 * Write the parked cars of one edge.
 * @param {import('../nav/graph.js').NavGraph} g street graph
 * @param {number} e edge
 * @param {{stops?: ReturnType<typeof stopGrid>, dayOfYear?: number, density?: number}} opts `density` multiplies
 *   the tier's occupancy (the setting)
 * @param {Float32Array} out records, `REC` floats each
 * @param {number} at first record index to write
 * @param {number} [max] most records to write
 * @returns {number} records written
 */
export function parkedOnEdge(g, e, opts, out, at, max = Infinity) {
  const rows = parkingRows(g, e);
  if (!rows.length) return 0;
  const tier = streetTier(g, e);
  const name = g.nameOf(e);
  let occ = kerbOccupancy(tier, name) * (opts.density !== undefined ? opts.density : 1);
  if (occ <= 0) return 0;
  const len = g.edgeLen[e];
  const a = g.edgeA[e];
  const b = g.edgeB[e];
  const s0 = freeAtEnd(g, e, a, 2 * e + 1);
  const s1 = len - freeAtEnd(g, e, b, 2 * e);
  if (s1 - s0 < 4) return 0;
  // seed from the geometry and the name, so a re-bake that renumbers edges keeps the same cars
  const seedX = Math.round(g.nodeX[a] * 10);
  const seedZ = Math.round(g.nodeZ[a] * 10);
  const seedX2 = Math.round(g.nodeX[b] * 10);
  let n = 0;
  for (const row of rows) {
    const r = makeRng('parked', seedX, seedZ, seedX2, row.side, g.edgeName[e]);
    const rowOcc = row.half ? occ * 0.45 : occ;
    // where the row begins: a little jitter so that rows on both kerbs do not line up
    let s = s0 + r.range(0, 2.5);
    while (s < s1 && at + n < out.length / REC && n < max) {
      const look = pickParkedVehicle(r, { dayOfYear: opts.dayOfYear, tier });
      const body = BODY[look.type];
      const L = body.L;
      if (s + L > s1) break;
      const gap = r.range(GAP[0], GAP[1]);
      const fill = r.next() < rowOcc;
      const seed = r.next();
      const hazard = r.next() < 1 / 40;
      if (!fill) {
        // an empty space, about one car long
        s += r.range(4.5, 6.5) + gap;
        continue;
      }
      const sc = s + L / 2;
      // position on the row: sample the edge in the direction the car faces
      const de = row.forward ? 2 * e : 2 * e + 1;
      const sd = row.forward ? sc : len - sc;
      const off = row.forward ? row.offset : -row.offset;
      g.sample(de, sd, off, _s, 1);
      if (opts.stops && nearStop(opts.stops, _s.x, _s.z, STOP_FREE)) {
        s += L + gap;
        continue;
      }
      const o = (at + n) * REC;
      out[o + P.X] = _s.x;
      out[o + P.Y] = _s.y + (row.half ? 0.075 : 0);
      out[o + P.Z] = _s.z;
      out[o + P.YAW] = Math.atan2(-_s.hx, -_s.hz);
      out[o + P.PITCH] = Math.atan(_s.slope || 0);
      // half on the pavement: the kerb-side wheels up on the kerb. The kerb is on the car's right when it
      // stands on the right of its own direction (offset > 0 in its frame).
      out[o + P.ROLL] = row.half ? (off > 0 ? 1 : -1) * 0.085 : 0;
      out[o + P.TYPE] = look.type;
      out[o + P.LIVERY] = look.livery;
      out[o + P.SEED] = seed;
      out[o + P.DIRT] = look.dirt;
      writeHex(out, o + P.PAINT, look.colour);
      writeHex(out, o + P.ACCENT, look.accent || 0);
      out[o + P.METALLIC] = look.metallic ? 1 : 0;
      out[o + P.LIGHTS] = 32 | (hazard ? 4 | 8 : 0);
      out[o + P.SPIN] = r.next() * 6.28;
      out[o + P.STEER] = r.next() < 0.2 ? r.range(-0.35, 0.35) : 0;
      n++;
      s += L + gap;
    }
  }
  return n;
}

function writeHex(out, o, hex) {
  out[o] = ((hex >> 16) & 255) / 255;
  out[o + 1] = ((hex >> 8) & 255) / 255;
  out[o + 2] = (hex & 255) / 255;
}
