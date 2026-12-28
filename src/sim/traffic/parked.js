/**
 * Parked cars along the kerbs (README rule 20, street.md §2.2 and §9.4, life.md §3.4): nose to tail in the
 * parking strips of the navigation graph (`edgeParkL` / `edgeParkR`, 2 m wide), facing the direction of travel
 * of their side, with the occupancy of the street's tier; junction corners, crossings, signals and stops kept
 * free; on narrow side streets without a strip a few cars stand half on the pavement. Which kerbs carry a row is
 * decided by the bake (`pk` of a nav edge, tools/vw/streets.py). Deterministic: the same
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
import { BODY, BODY_INDEX, LIVERY, LIVERY_COLOURS, coachSeason, pickCoach, pickParkedVehicle, pickRankTaxi, pickWeddingCar, policeLook } from '../vehicles/catalog.js';
import { streetTier, kerbOccupancy } from './clock.js';
import { theCity } from '../../cities/index.js';
import { swept } from './sweep.js';
import { PARK } from '../../world/roads/lanes.js';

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

/**
 * A car of a row the city adds half on the pavement (`parking.lined`) stands at least this far from the water, metres
 * from its middle: the footway by the railing of a canal is no place for it (half a car, a pedestal, room to walk).
 */
const LINED_FROM_WATER = 2.2;
/** Gap between parked cars, metres (min, max). */
const GAP = [0.5, 1.5];
/** Kept free beyond the junction setback at a junction, metres. */
const CORNER_FREE = 5;
/** Kept free on each side of a stop's pole, metres. */
const STOP_FREE = 15;
/** Kept free before and after a crossing or signal node, metres. */
const CROSSING_FREE = 6;

const _s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
const _t = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };

const _near = new Int32Array(64);

/**
 * Does a point lie on the carriageway of another drivable edge (the other half of a dual carriageway, a
 * crossing street, a parallel driveway)? Within half its width plus `margin` of its centre line.
 */
function onOtherCarriageway(g, e, x, z, margin) {
  const n = g.edgesInRadius(x, z, 16, _near, 1);
  const vx = g.vx;
  const vz = g.vz;
  for (let k = 0; k < n; k++) {
    const o = _near[k];
    if (o === e) continue;
    const lim = g.edgeWidth[o] / 2 + margin;
    for (let v = g.edgeV0[o], v1 = g.edgeV0[o + 1] - 1; v < v1; v++) {
      const ax = vx[v];
      const az = vz[v];
      const dx = vx[v + 1] - ax;
      const dz = vz[v + 1] - az;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + dx * t - x;
      const qz = az + dz * t - z;
      if (qx * qx + qz * qz < lim * lim) return true;
    }
  }
  return false;
}

/** Half the width of a tram and the room a driver leaves to it, metres: nobody parks nearer to the rails. */
const TRAM_FREE = 1.25 + 0.35;

/** Would a tram on the rails of `tram` (the tram graph) hit a body of length `L`, half-width `hw` at the pose `at`? */
function onRails(tram, at, L, hw) {
  const n = tram.edgesInRadius(at.x, at.z, L / 2 + 6, _near, 1);
  const vx = tram.vx;
  const vz = tram.vz;
  const lim = TRAM_FREE + hw;
  for (let k = 0; k < n; k++) {
    const o = _near[k];
    for (let v = tram.edgeV0[o], v1 = tram.edgeV0[o + 1] - 1; v < v1; v++) {
      const ax = vx[v];
      const az = vz[v];
      const dx = vx[v + 1] - ax;
      const dz = vz[v + 1] - az;
      const l2 = dx * dx + dz * dz;
      // the middle of the body and its two ends
      for (let q = -1; q <= 1; q++) {
        const x = at.x + (at.hx * L * q) / 2;
        const z = at.z + (at.hz * L * q) / 2;
        let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + dx * t - x;
        const qz = az + dz * t - z;
        if (qx * qx + qz * qz < lim * lim) return true;
      }
    }
  }
  return false;
}

/**
 * Do two parked footprints (centre, unit heading, length, width) overlap, with a margin? Separating-axis
 * test on the four axes of the two rectangles.
 */
function footprintsOverlap(ax, az, ahx, ahz, aL, aW, bx, bz, bhx, bhz, bL, bW, margin) {
  const dx = bx - ax;
  const dz = bz - az;
  const al = aL / 2 + margin;
  const aw = aW / 2 + margin;
  const bl = bL / 2 + margin;
  const bw = bW / 2 + margin;
  // axes: a heading, a side, b heading, b side
  const c = ahx * bhx + ahz * bhz; // cos between headings
  const s = ahx * bhz - ahz * bhx; // sin between headings
  const ac = Math.abs(c);
  const as = Math.abs(s);
  if (Math.abs(dx * ahx + dz * ahz) > al + bl * ac + bw * as) return false;
  if (Math.abs(-dx * ahz + dz * ahx) > aw + bl * as + bw * ac) return false;
  if (Math.abs(dx * bhx + dz * bhz) > bl + al * ac + aw * as) return false;
  if (Math.abs(-dx * bhz + dz * bhx) > bw + al * as + aw * ac) return false;
  return true;
}

/** Drivable edges at a node (foot edges do not make a junction). */
function drivableDegree(g, node) {
  let n = 0;
  for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) if (g.deFlags[g.adj[p]] & DE.DRIVE || g.deFlags[g.adj[p] ^ 1] & DE.DRIVE) n++;
  return n;
}

/** Half the width of the way in kept free beside a gateway or a yard drive, beyond the drive itself, metres. */
const GATE_FREE = 1.6;

const _d = { x: 0, z: 0 };
/** Unit direction in which edge `o` leaves `node`. */
function leaving(g, o, node) {
  const v0 = g.edgeV0[o];
  const v1 = g.edgeV0[o + 1] - 1;
  const at = g.edgeA[o] === node;
  // (some metres on: the first piece of a drive is often a stub to the middle of the street)
  let v = at ? v0 : v1;
  const x0 = g.vx[v];
  const z0 = g.vz[v];
  let l = 0;
  do {
    v += at ? 1 : -1;
    l = Math.hypot(g.vx[v] - x0, g.vz[v] - z0);
  } while (l < 4 && (at ? v < v1 : v > v0));
  _d.x = l > 0 ? (g.vx[v] - x0) / l : 0;
  _d.z = l > 0 ? (g.vz[v] - z0) / l : 0;
  return _d;
}

/**
 * Where only gateways and yard drives join a street that goes straight on, its rows go on too: the way in is kept free,
 * and nothing at the kerb across the street. A street cut at every archway into pieces of 20-30 m would else have
 * hardly any room for a car.
 * @returns {number} metres kept free from the node along edge `e` at the kerb `side` (of a -> b); -1: a real corner
 */
function gateFree(g, e, node, side) {
  if (g.className(e) === 'service') return -1;
  let d = leaving(g, e, node);
  const hx = d.x;
  const hz = d.z;
  // the kerb asked for, on the right (+1) or left of the way that leaves the node
  const s = g.edgeA[e] === node ? side : -side;
  let on = 0;
  let free = 0;
  for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
    const de = g.adj[p];
    const o = de >> 1;
    if (o === e || !(g.deFlags[de] & DE.DRIVE || g.deFlags[de ^ 1] & DE.DRIVE)) continue;
    d = leaving(g, o, node);
    const along = d.x * hx + d.z * hz;
    if (g.className(o) !== 'service') {
      if (++on > 1 || along > -0.9) return -1;
      continue;
    }
    const across = -d.x * hz + d.z * hx; // > 0: to the right
    if (Math.abs(across) < 0.4) return -1;
    if (across * s > 0) free = Math.max(free, (g.edgeWidth[o] / 2 + GATE_FREE) / Math.abs(across) + (along > 0 ? along * 2 : 0));
  }
  return on === 1 ? free : -1;
}

function freeAtEnd(g, e, node, de, side) {
  const f = g.nodeFlags[node];
  let free = 0;
  if (f & (NODE.CROSSING | NODE.SIGNAL | NODE.CROSSING_SIGNALS)) free = Math.max(free, CROSSING_FREE + 2);
  const deg = drivableDegree(g, node);
  const gate = deg >= 3 ? gateFree(g, e, node, side) : -1;
  if (gate >= 0) free = Math.max(free, gate, 0.3);
  else if (deg >= 3) free = Math.max(free, g.deTrim[de] + CORNER_FREE);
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

/** Is a stop of `grid` within `r` metres of (x, z)? */
export function nearStop(grid, x, z, r) {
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

/** A stable hash of a node's position (decimetres), for choices that must survive a re-bake. */
function hashNode(g, n) {
  return (Math.imul(Math.round(g.nodeX[n] * 10), 73856093) ^ Math.imul(Math.round(g.nodeZ[n] * 10), 19349663)) >>> 0;
}

/** The share of the kerb taken on a street that the city lines with cars at both kerbs, 0 elsewhere. */
function linedShare(name) {
  const f = theCity().parking.lined;
  return f ? f(name) : 0;
}

/**
 * The rows an edge can carry: `[side, offset, facingForward, half]` for the left (-1) and right (+1) kerb of
 * the direction a -> b. `offset` is the lateral position of the car's centre line, metres right of a -> b.
 * A yard driveway (class `service`) carries one row on the driveway itself (`yard: true`).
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
  if (k === 'service') {
    // a driveway in a yard (README rule 20: courtyards hold parked cars too): one row along one side, on the
    // driveway itself (its corridor is clear of walls), leaving a lane to pass; either way round
    if (g.edgeLen[e] < 12) return rows;
    const h = hashNode(g, g.edgeA[e]) ^ hashNode(g, g.edgeB[e]);
    const side = h & 1 ? 1 : -1;
    rows.push({ side, offset: side * Math.max(0.6, w / 2 - 0.95), forward: (h & 2) === 0, half: false, yard: true });
    return rows;
  }
  const pk = g.edgePark ? g.edgePark[e] : 0;
  // a street the city lines with cars at both kerbs (key `parking.lined` of the city module: the embankments of the canals)
  const lined = (k === 'residential' || k === 'unclassified' || k === 'living_street' || k === 'tertiary') && lf + lb <= 2 && linedShare(g.nameOf(e)) > 0;
  for (const side of [-1, 1]) {
    const strip = side > 0 ? g.edgeParkR[e] : g.edgeParkL[e];
    // the direction of travel along this kerb: the right kerb of a -> b belongs to a -> b when it has lanes
    const forward = side > 0 ? lf > 0 : lb === 0;
    if (strip > 0) {
      rows.push({ side, offset: side * strip, forward, half: false });
      continue;
    }
    if (pk & PARK.DECIDED) {
      // the bake has decided on this street: no strip here, at most a row half on the pavement
      if (pk & (side > 0 ? PARK.HALF_RIGHT : PARK.HALF_LEFT)) rows.push({ side, offset: side * (w / 2 + 0.05), forward, half: true });
      else if (lined) {
        // the map gives this kerb no row (its roadway is drawn narrower than the real one): the cars stand with their
        // outer wheels on the pavement, clear of the car that passes in the nearest lane (0.9 m half a car, 0.15 m of air)
        const de = side > 0 ? 2 * e : 2 * e + 1;
        const lanes = g.deLanes[de];
        const centre = lanes > 0 ? g.laneOffset(de, lanes - 1) : -g.laneOffset(de ^ 1, 0);
        const off = Math.max(w / 2 + 0.35, centre + 1.95);
        if (off <= w / 2 + 0.7) rows.push({ side, offset: side * off, forward, half: true, lined: true });
      }
      continue;
    }
    // (data without the column) room left at the kerb beyond the outer lane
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

/** Of the cars at the kerb within reach of a taxi rank, this share are taxis waiting for a fare. */
const RANK_SHARE = 0.35;
/** A railway station's rank reaches this far, a square's this far beyond its edge, metres. */
const RANK_STATION = 125;
const RANK_SQUARE = 25;
/** They come and go with the museums. */
export const COACH_HOURS = Object.freeze([9, 20.5]);

/** Is edge `e` one where coaches wait: by its name (key `parking` of the city module), and with a strip along the right kerb? */
export function coachStand(g, e) {
  return theCity().parking.coach(g.nameOf(e)) && g.edgeWidth[e] >= 7.4 && g.edgeLen[e] >= 40 && g.className(e) !== 'service' && g.edgeParkR[e] > 0;
}

/**
 * Where taxis wait (life.md §3.1, §3.3): by the railway stations and round the pedestrian squares that have
 * a name. For `parkedOnEdge(..., { ranks })`.
 * @param {{stations?: {name?: string, x: number, z: number}[], squares?: {name?: string, bbox?: number[], area?: number}[]}} nav
 * @param {RegExp} [terminus] which station names are termini
 * @returns {{x: number, z: number, r: number}[]}
 */
export function taxiRanks(nav, terminus = theCity().parking.terminus) {
  const out = [];
  for (const st of (nav && nav.stations) || []) if (Number.isFinite(st.x + st.z) && terminus.test(st.name || '')) out.push({ x: st.x, z: st.z, r: RANK_STATION });
  for (const sq of (nav && nav.squares) || []) {
    const b = sq.bbox;
    if (!sq.name || !b || !(sq.area > 1500)) continue;
    out.push({ x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 + RANK_SQUARE });
  }
  return out;
}

/**
 * The edges on which one of the parked cars is a patrol car on its post (`parking.police` of the city module: `street` a street
 * with cars at its kerb, the piece nearest to `by` when that is given; where nobody can stand there, of the street `or`). For `parkedOnEdge(..., { posts })`.
 * @param {import('../nav/graph.js').NavGraph} g
 * @param {ReturnType<typeof stopGrid>} [stops]
 * @param {import('../nav/graph.js').NavGraph} [rails] the tram graph (see `parkedOnEdge`)
 * @returns {number[]}
 */
export function policePosts(g, stops, rails) {
  const { police } = theCity().parking;
  const out = [];
  if (!police.length) return out;
  const tmp = new Float32Array(REC * 64);
  // the edges of the streets asked for, in one pass (a name is looked at once)
  const known = new Map();
  const of = new Map(police.flatMap((at) => [at.street, at.by, at.or]).filter(Boolean).map((re) => [re, []]));
  for (let e = 0; e < g.edgeCount; e++) {
    let hits = known.get(g.edgeName[e]);
    if (!hits) known.set(g.edgeName[e], (hits = [...of].filter(([re]) => re.test(g.nameOf(e))).map(([, l]) => l)));
    for (const l of hits) l.push(e);
  }
  for (const at of police) {
    if (at.by && !of.get(at.by).length) continue;
    let e = postOn(of.get(at.street), at.by ? of.get(at.by) : null);
    if (e < 0 && at.or && of.get(at.street).length) e = postOn(of.get(at.or), of.get(at.street));
    if (e >= 0) out.push(e);
  }
  return out;

  /** Of the edges `own`: the nearest to the edges `by` (else the longest) with a car whose place a patrol car can take. */
  function postOn(own, by) {
    const list = [];
    for (const e of own) {
      const x = (g.nodeX[g.edgeA[e]] + g.nodeX[g.edgeB[e]]) / 2;
      const z = (g.nodeZ[g.edgeA[e]] + g.nodeZ[g.edgeB[e]]) / 2;
      let d = by ? Infinity : -g.edgeLen[e];
      if (by) for (const o of by) d = Math.min(d, Math.hypot(g.nodeX[g.edgeA[o]] - x, g.nodeZ[g.edgeA[o]] - z));
      list.push([d, e]);
    }
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, e] of list) {
      const n = parkedOnEdge(g, e, { stops, rails, posts: [e], dayOfYear: 172 }, tmp, 0, 64);
      for (let i = 0; i < n; i++) if (tmp[i * REC + P.LIVERY] === LIVERY.POLICE) return e;
    }
    return -1;
  }
}

function nearRank(ranks, x, z) {
  for (let i = 0; i < ranks.length; i++) {
    const k = ranks[i];
    const dx = x - k.x;
    const dz = z - k.z;
    if (dx * dx + dz * dz < k.r * k.r) return true;
  }
  return false;
}

/** Clear width between the middle of a parked car and the middle of one that drives past it in a yard, metres. */
const YARD_PASS = 2;

/**
 * Where a car drives on a yard driveway that carries a row of parked cars: the shift off its lane, metres to its
 * right (0 on every other edge). The driveway is some 4 m wide and has a lane each way on paper; the row takes
 * the half of one of them, so both ways use the strip that is left.
 * @param {import('../nav/graph.js').NavGraph} g @param {number} de directed edge
 */
export function yardShift(g, de) {
  let known = shifts.get(g);
  if (!known) shifts.set(g, (known = new Float32Array(g.edgeCount * 2).fill(NaN)));
  const y = known[de];
  return y === y ? y : (known[de] = shiftBesideRow(g, de));
}

const shifts = new WeakMap();

function shiftBesideRow(g, de) {
  const e = de >> 1;
  if (g.className(e) !== 'service') return 0;
  const row = parkingRows(g, e)[0];
  if (!row || !row.yard) return 0;
  // metres right of a -> b, towards the row: where the lane is, and the nearest to the row a car may drive
  const lane = (de & 1 ? -1 : 1) * g.laneOffset(de, 0) * row.side;
  const most = Math.max(row.offset * row.side - YARD_PASS, 0.95 - g.edgeWidth[e] / 2);
  return lane <= most ? 0 : (most - lane) * row.side * (de & 1 ? -1 : 1);
}

/**
 * Write the parked cars of one edge.
 * @param {import('../nav/graph.js').NavGraph} g street graph
 * @param {number} e edge
 * @param {{stops?: ReturnType<typeof stopGrid>, rails?: import('../nav/graph.js').NavGraph, dayOfYear?: number,
 *   density?: number}} opts `density` multiplies the tier's occupancy (the setting); `rails`: the tram graph, nobody
 *   parks where its trams run; `ranks`: where taxis wait (`taxiRanks`); `coaches`: tourist coaches stand at their
 *   places now; `posts`: the edges with a patrol car on its post (`policePosts`); `shore(x, z)`: metres to the nearest
 *   bank, negative on land (`ctx.world.water.shoreDistanceAt`): the rows the city adds half on the pavement keep off the
 *   footway by the water
 * @param {Float32Array} out records, `REC` floats each
 * @param {number} at first record index to write
 * @param {number} [max] most records to write
 * @returns {number} records written
 */
export function parkedOnEdge(g, e, opts, out, at, max = Infinity) {
  const rows = parkingRows(g, e);
  if (!rows.length && opts.posts && opts.posts.includes(e) && g.deLanes[2 * e] + g.deLanes[2 * e + 1] > 0) {
    // nobody may stop here but the patrol car on its post: alone, half on the pavement, out of the way of the traffic
    rows.push({ side: 1, offset: g.edgeWidth[e] / 2 + 0.05, forward: g.deLanes[2 * e] > 0, half: true, lone: true });
  }
  if (!rows.length) return 0;
  const tier = streetTier(g, e);
  const name = g.nameOf(e);
  let occ = kerbOccupancy(tier, name, !!(g.edgePark && g.edgePark[e] & PARK.DECIDED)) * (opts.density !== undefined ? opts.density : 1);
  if (occ <= 0) return 0;
  const len = g.edgeLen[e];
  const a = g.edgeA[e];
  const b = g.edgeB[e];
  // seed from the geometry and the name, so a re-bake that renumbers edges keeps the same cars
  const seedX = Math.round(g.nodeX[a] * 10);
  const seedZ = Math.round(g.nodeZ[a] * 10);
  const seedX2 = Math.round(g.nodeX[b] * 10);
  let n = 0;
  let post = !!opts.posts && opts.posts.includes(e);
  for (const row of rows) {
    const s0 = freeAtEnd(g, e, a, 2 * e + 1, row.side);
    const s1 = len - freeAtEnd(g, e, b, 2 * e, row.side);
    if (s1 - s0 < 4) continue;
    const r = makeRng('parked', seedX, seedZ, seedX2, row.side, g.edgeName[e]);
    const rowOcc = row.half && !row.lined ? occ * 0.45 : occ;
    // where the row begins: a little jitter so that rows on both kerbs do not line up
    let s = s0 + r.range(0, 2.5);
    // coaches first, nose to tail with their engines running, the cars behind them (their own dice)
    if (opts.coaches && row.side > 0 && row.forward && !row.half && coachStand(g, e)) {
      const cr = makeRng('coach', seedX, seedZ, seedX2);
      let want = Math.round(cr.range(3, 15) * coachSeason(opts.dayOfYear || 172) * Math.min(1, opts.density !== undefined ? opts.density : 1));
      let first = true;
      while (want-- > 0 && at + n < out.length / REC && n < max) {
        const look = pickCoach(cr, { dayOfYear: opts.dayOfYear });
        const body = BODY[look.type];
        const L = body.L;
        if (s + L + 2 > s1) break;
        const sd = s + L / 2;
        const off = g.edgeWidth[e] / 2 - body.W / 2 - 0.06;
        const seed = cr.next();
        const step = L + cr.range(0.9, 2.2);
        g.sample(2 * e, sd, off, _s, 1);
        g.sample(2 * e, sd - L / 2, off, _t, 1);
        let ok = _t.hx * _s.hx + _t.hz * _s.hz > 0.99;
        g.sample(2 * e, sd + L / 2, off, _t, 1);
        ok = ok && _t.hx * _s.hx + _t.hz * _s.hz > 0.99 && !(opts.stops && nearStop(opts.stops, _s.x, _s.z, STOP_FREE + L / 2)) && !onOtherCarriageway(g, e, _s.x, _s.z, 0.6);
        if (!ok) {
          s += 3;
          if (first) want++; // (the first spot may lie on the bend at the corner)
          if (s > s1) break;
          continue;
        }
        first = false;
        const o = (at + n) * REC;
        out[o + P.X] = _s.x;
        out[o + P.Y] = _s.y;
        out[o + P.Z] = _s.z;
        out[o + P.YAW] = Math.atan2(-_s.hx, -_s.hz);
        out[o + P.PITCH] = Math.atan(_s.slope || 0);
        out[o + P.ROLL] = 0;
        out[o + P.TYPE] = look.type;
        out[o + P.LIVERY] = look.livery;
        out[o + P.SEED] = seed;
        out[o + P.DIRT] = look.dirt;
        writeHex(out, o + P.PAINT, look.colour);
        writeHex(out, o + P.ACCENT, look.accent || 0);
        out[o + P.METALLIC] = look.metallic ? 1 : 0;
        out[o + P.LIGHTS] = 32;
        out[o + P.SPIN] = seed * 6.28;
        out[o + P.STEER] = 0;
        n++;
        s += step;
      }
    }
    // the car placed before on this row: on a bend the inner kerb is shorter than the centre line
    let prev = -1;
    let miss = 0;
    // the place just tried would not do: the same car a little further on, not another throw of the dice
    let again = false;
    // Empty places are dealt out along the row, not thrown for each: on a kerb nine tenths full every tenth place or so
    // is free, and a row of four between two gateways never stands empty by bad luck.
    let owed = r.next();
    while (s < s1 && at + n < out.length / REC && n < max) {
      const look = pickParkedVehicle(r, { dayOfYear: opts.dayOfYear, tier });
      const body = BODY[look.type];
      const L = body.L;
      if (s + L > s1) {
        // the last place of the row: a smaller car may fit it
        if (++miss > 3 || s1 - s < 3.8) break;
        continue;
      }
      const gap = r.range(GAP[0], GAP[1]);
      const spare = r.range(0.6, 1.4);
      if (!again) owed += (1 - rowOcc) * spare;
      const fill = owed < 1 || again || row.lone;
      const seed = r.next();
      const hazard = r.next() < 1 / 40;
      if (row.lone && L < BODY[BODY_INDEX.police].L - 0.45) continue;
      if (!fill) {
        // an empty space, about one car long
        owed -= 1;
        s += r.range(4.5, 6.5) + gap;
        continue;
      }
      again = true;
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
      // (`opts.shore`: metres to the bank, negative on land; without it nothing is known of the water)
      if (row.lined && opts.shore && opts.shore(_s.x, _s.z) > -LINED_FROM_WATER) {
        s += L + gap;
        continue;
      }
      // no parking on a sharp bend: the two ends of the car must point roughly the same way
      g.sample(de, Math.max(0, sd - L / 2), off, _t, 1);
      const bendCos = _t.hx * _s.hx + _t.hz * _s.hz;
      g.sample(de, Math.min(len, sd + L / 2), off, _t, 1);
      if (bendCos < 0.94 || _t.hx * _s.hx + _t.hz * _s.hz < 0.94) {
        s += 1.5;
        continue;
      }
      // the inner kerb of one half of a dual carriageway, or a corner reaching into a crossing street
      if (onOtherCarriageway(g, e, _s.x, _s.z, 0.6)) {
        s += 2;
        continue;
      }
      // trams run here (a reserved track mapped as a service road, rails beside the kerb): nobody parks on the rails
      if (opts.rails && onRails(opts.rails, _s, L, body.W / 2)) {
        s += 2;
        continue;
      }
      // where the traffic passes with its tail in a turn, or cuts the inside of a bend: nobody leaves a car there
      if (swept(g, e, _s, sc, L, row.half ? body.W - 0.3 : body.W, yardShift)) {
        s += 0.75;
        continue;
      }
      if (prev >= 0) {
        const q = prev * REC;
        const pb = BODY[out[q + P.TYPE]];
        const pyaw = out[q + P.YAW];
        if (footprintsOverlap(out[q + P.X], out[q + P.Z], -Math.sin(pyaw), -Math.cos(pyaw), pb.L, pb.W, _s.x, _s.z, _s.hx, _s.hz, L, body.W, 0.15)) {
          s += 1;
          continue;
        }
      }
      again = false;
      // a rank: every other car there is a taxi waiting with its lamp lit and the driver inside (its own dice,
      // so that the row keeps its cars whether or not somebody asks for ranks)
      let lk = look;
      let lights = 32 | (hazard || (look.livery === LIVERY.PARCEL && seed < 0.85) ? 4 | 8 : 0);
      if (opts.ranks && L >= 4.4 && !row.half && nearRank(opts.ranks, _s.x, _s.z)) {
        const rr = makeRng('rank', Math.round(_s.x * 10), Math.round(_s.z * 10));
        if (rr.next() < RANK_SHARE) {
          lk = pickRankTaxi(rr, { dayOfYear: opts.dayOfYear });
          lights = 64;
        }
      }
      // the patrol car on its post stands in the place of the first car of about its size
      if (post && L >= BODY[BODY_INDEX.police].L - 0.45) {
        lk = policeLook(makeRng('post', Math.round(_s.x * 10), Math.round(_s.z * 10)), opts.dayOfYear);
        lights = 32;
        post = false;
      }
      const o = (at + n) * REC;
      prev = at + n;
      out[o + P.X] = _s.x;
      out[o + P.Y] = _s.y + (row.half ? 0.075 : 0);
      out[o + P.Z] = _s.z;
      out[o + P.YAW] = Math.atan2(-_s.hx, -_s.hz);
      out[o + P.PITCH] = Math.atan(_s.slope || 0);
      // half on the pavement: the kerb-side wheels up on the kerb. The kerb is on the car's right when it
      // stands on the right of its own direction (offset > 0 in its frame).
      out[o + P.ROLL] = row.half ? (off > 0 ? 1 : -1) * 0.085 : 0;
      out[o + P.TYPE] = lk.type;
      out[o + P.LIVERY] = lk.livery;
      out[o + P.SEED] = seed;
      out[o + P.DIRT] = lk.dirt;
      writeHex(out, o + P.PAINT, lk.colour);
      writeHex(out, o + P.ACCENT, lk.accent || 0);
      out[o + P.METALLIC] = lk.metallic ? 1 : 0;
      out[o + P.LIGHTS] = lights;
      out[o + P.SPIN] = r.next() * 6.28;
      out[o + P.STEER] = r.next() < 0.2 ? r.range(-0.35, 0.35) : 0;
      n++;
      s += L + gap;
      if (row.lone) break;
    }
  }
  return n;
}

/** Cars of a wedding stand this far from the kerb, and from each other (min, max), metres. */
const WED_KERB = 0.2;
const WED_GAP = [0.9, 1.7];
/**
 * Kept free before the first of them where the street begins (whoever turns into it must see the row and pull out),
 * after it at the stop line, and at a stop line whose right turn needs the kerb lane (whoever has driven round the row
 * must get back into it: traffic/sim.js `PASS_BACK` and a coach's length).
 */
const WED_START = 10;
const WED_END = 4;
const WED_BACK = 34;
const _wide = new Int32Array(256);

/**
 * The cars of the wedding parties (life.md §3.3): a white limousine and one or two large sedans to a party, nose to
 * tail at the right-hand kerb of the street nearest to `site.at`, on the side where that point lies. These streets
 * have no parking strip: the row stands in the kerb lane, as it does in the city, so it only stands where another lane
 * leads past it, and the caller must register every car as a halted mover (`occupancy.halt` 2).
 * @param {import('../nav/graph.js').NavGraph} g street graph
 * @param {{id: string, at: number[], n: number}} site `at` planar metres (e, n), `n` cars wanted
 * @param {{stops?: ReturnType<typeof stopGrid>, dayOfYear?: number, density?: number}} opts
 * @param {Float32Array} out records, `REC` floats each, from the first on
 * @returns {{de: number, lane: number, s: number[], n: number}|null} the directed edge and lane, where each front stands
 */
export function weddingRow(g, site, opts, out) {
  const x = site.at[0];
  const z = -site.at[1];
  const m = g.edgesInRadius(x, z, 75, _wide, 1);
  let best = -1;
  let bestD = Infinity;
  let bestS = 0;
  for (let k = 0; k < m; k++) {
    const e = _wide[k];
    if (g.edgeFlags[e] & (EDGE.TUNNEL | EDGE.PASSAGE | EDGE.ROUNDABOUT) || g.edgeBridge[e] || g.edgeLen[e] < 30) continue;
    let along = 0;
    for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
      const dx = g.vx[v + 1] - g.vx[v];
      const dz = g.vz[v + 1] - g.vz[v];
      const l = Math.hypot(dx, dz);
      if (!(l > 0)) continue;
      const t = Math.max(0, Math.min(1, ((x - g.vx[v]) * dx + (z - g.vz[v]) * dz) / (l * l)));
      const d = Math.hypot(g.vx[v] + dx * t - x, g.vz[v] + dz * t - z);
      // on the right of a -> b, or of b -> a
      const right = dx * (z - g.vz[v]) - dz * (x - g.vx[v]) > 0;
      const de = right ? 2 * e : 2 * e + 1;
      if (d < bestD && g.carLanes(de) >= 2 && !g.busLane(de)) {
        bestD = d;
        best = de;
        bestS = right ? along + l * t : g.edgeLen[e] - along - l * t;
      }
      along += l;
    }
  }
  if (best < 0) return null;
  const de = best;
  const e = de >> 1;
  const lane = g.deLanes[de] - 1;
  let end = WED_END;
  for (let i = 0, node = g.endNode(de); i < g.degree(node); i++) {
    const o = g.out(node, i);
    if (o !== (de ^ 1) && g.deLanes[o] > 0 && !((g.lanesToward(de, o) >> (lane - 1)) & 1)) end = WED_BACK;
  }
  const s0 = g.laneStart(de) + WED_START;
  const s1 = g.stopS(de) - end;
  const want = Math.round(site.n * Math.min(1, opts.density !== undefined ? opts.density : 1));
  const r = makeRng('wedding', site.id, opts.dayOfYear || 0);
  // party by party, the limousine in front; ribbons of one colour
  const looks = [];
  const gaps = [];
  let total = 0;
  for (let k = 0, left = 0, accent = 0; k < want; k++) {
    const lead = left === 0;
    if (lead) left = 1 + (r.next() < 0.6 ? 2 : 1);
    left--;
    // (a sedan where the last limousine would not fit)
    const long = lead && total + BODY[BODY_INDEX.limo].L + 0.4 <= s1 - s0;
    const look = pickWeddingCar(r, long ? 'limo' : 'wedcar');
    if (lead) accent = look.accent;
    else if (!(look.colour === 0xf1f2f0 && accent === LIVERY_COLOURS.ribbon[4])) look.accent = accent;
    const gap = r.range(WED_GAP[0], WED_GAP[1]);
    if (total + BODY[look.type].L + 0.4 > s1 - s0) break;
    looks.push(look);
    gaps.push(gap);
    total += BODY[look.type].L + gap;
  }
  if (!looks.length) return null;
  // the first car in front (the largest `s`), the row about the point asked for
  let front = Math.max(s0 + total - gaps[gaps.length - 1], Math.min(s1, bestS + total / 2));
  const res = { de, lane, s: [], n: 0 };
  for (let k = 0; k < looks.length; k++) {
    const look = looks[k];
    const body = BODY[look.type];
    const mid = front - body.L / 2;
    const seed = r.next();
    const off = g.edgeWidth[e] / 2 - body.W / 2 - WED_KERB;
    g.sample(de, mid, off, _s, 1);
    if (!(opts.stops && nearStop(opts.stops, _s.x, _s.z, STOP_FREE))) {
      const o = res.n * REC;
      out[o + P.X] = _s.x;
      out[o + P.Y] = _s.y;
      out[o + P.Z] = _s.z;
      out[o + P.YAW] = Math.atan2(-_s.hx, -_s.hz) + (seed - 0.5) * 0.02;
      out[o + P.PITCH] = Math.atan(_s.slope || 0);
      out[o + P.ROLL] = 0;
      out[o + P.TYPE] = look.type;
      out[o + P.LIVERY] = look.livery;
      out[o + P.SEED] = seed;
      out[o + P.DIRT] = look.dirt;
      writeHex(out, o + P.PAINT, look.colour);
      writeHex(out, o + P.ACCENT, look.accent);
      out[o + P.METALLIC] = look.metallic ? 1 : 0;
      out[o + P.LIGHTS] = 32;
      out[o + P.SPIN] = seed * 6.28;
      out[o + P.STEER] = 0;
      res.s.push(front);
      res.n++;
    }
    front -= body.L + gaps[k];
  }
  return res.n ? res : null;
}

function writeHex(out, o, hex) {
  out[o] = ((hex >> 16) & 255) / 255;
  out[o + 1] = ((hex >> 8) & 255) / 255;
  out[o + 2] = (hex & 255) / 255;
}
