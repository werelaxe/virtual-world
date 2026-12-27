/**
 * Turns the decoded `nav.vwz` (docs/data-format.md) into the compact typed arrays the navigation runtime works
 * on. Pure and DOM-free: it runs in a worker (`src/workers/tasks/nav.js`) and directly in the unit tests.
 *
 * World space throughout: `x = east`, `z = -north`, metres. A *directed edge* is `de = edge * 2 + dir`
 * (dir 0 = a -> b). "Right" means to the right of the direction of travel.
 */
import { theCity } from '../../cities/index.js';
import { PARK, parkRows } from '../../world/roads/lanes.js';
import { hash32 } from '../../core/rng.js';
import { tidyPavements } from './pavement.js';
import { NavGraph } from './graph.js';
import {
  NODE,
  EDGE,
  TRACK,
  DE,
  CLASS_RANK,
  LANE_WIDTH,
  PARKING_CLASSES,
  PARKING_STRIP,
  AMBER_S,
  ALL_RED_S,
} from './const.js';

/** Cell size of the spatial index, metres. */
export const GRID_CELL = 64;
/** Signal nodes closer than this along the streets share one controller, metres. */
const CLUSTER_REACH = 40;
/**
 * Controllers whose ways out meet at one node within this distance downstream (a junction drawn as several
 * parts, like площадь Восстания) share one controller, so that their crossing streams never have green at once.
 */
const MERGE_REACH = 45;
/** An approach that starts within this distance downstream of a node of its own controller is a link inside the junction: no light of its own, metres. */
const INTERNAL_REACH = 40;
/** Approaches whose bearings (mod 180) all differ by less than this may share a signal phase, radians. */
const GROUP_ANGLE = (25 * Math.PI) / 180;
/** Most phases a controller can have. */
const MAX_GROUPS = 6;
/** Approaches of this class rank and below are driveways (`CLASS_RANK.service`). */
const DRIVEWAY_RANK = 1;
/**
 * Common cycle of the controllers on the main streets (life.md §3.4: 70-110 s on tier A/B, 90-110 on Nevsky),
 * seconds: one cycle lets consecutive lights keep their offsets, which makes the green wave.
 */
const MAIN_CYCLE = 100;
/** Lowest class rank (tertiary) whose controllers run the common cycle. */
const MAIN_RANK = 5;
/** The street an approach goes on from is looked for this far back, metres. */
const LOAD_BACK = 60;
/** Shortest green of a phase, seconds. */
const MIN_GREEN = 15;
/**
 * Share of the green time the main road gets, by how many class ranks it is above the strongest crossing road
 * (0, 1, 2, 3+): an avenue against a side street gets about 70 % [E].
 */
const MAIN_SHARE = [0.54, 0.6, 0.66, 0.7];
/**
 * With three phases or more, a crossing phase of the main road's class (or one below) gets at least this share
 * of what it would get against the main road alone (estimate: enough for a bridge head, without halving the
 * main road's green where two such phases cross it).
 */
const CROSS_PART = 0.75;
/** The green wave travels at this share of the main road's speed limit (cruise between signals, life.md §3.4). */
const WAVE_SPEED = 0.8;
/** Lights this close behind one another, metres, are timed to each other whatever the names of their streets. */
const JOIN_REACH = 170;
/** Narrowest lane the layout accepts before it gives up a lane, metres. */
const MIN_LANE = 2.7;
/** Narrowest channel per direction that still leaves room for a parking strip, metres. */
const MIN_CHANNEL = 2.6;
/** Setback of the lane ends from the crossing carriageway: the kerb return, so that turns have a radius. */
const CORNER = 2.5;
/** Clear distance kept behind the line along which people cross on the pavement of the other street. */
const PAVEMENT_CLEAR = 2.5;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * @typedef {Object} GraphData the transferable form of one graph; `NavGraph` (graph.js) wraps it
 * @property {'streets'|'tram'|'rail'|'water'} kind
 * @property {string[]|null} classes
 * @property {number} nodeCount @property {number} edgeCount
 * @property {Float32Array} nodeX @property {Float32Array} nodeZ @property {Uint8Array} nodeFlags
 * @property {Int32Array} edgeA @property {Int32Array} edgeB
 * @property {Uint8Array} edgeClass @property {Uint16Array} edgeName
 * @property {Uint8Array} edgeLf @property {Uint8Array} edgeLb raw lane counts of the data
 * @property {Float32Array} edgeWidth metres @property {Float32Array} edgeSpeed m/s
 * @property {Uint16Array} edgeBridge @property {Uint16Array} edgeFlags
 * @property {Float32Array} edgeSl @property {Float32Array} edgeSr pavement offsets, metres (0 = none)
 * @property {Float32Array} edgeNarrow water graph: narrowest width, metres
 * @property {Float32Array} edgeMedian streets: one-way carriageways whose opposite carriageway is drawn closer
 *   than the two widths allow: metres from the centre line to the line between the two, on the left of the
 *   direction of travel (0 = no limit); the lanes are laid out to the right of it (`medianLimits`)
 * @property {Uint8Array} edgePark `pk` of the baked data: which kerbs carry parked cars (`PARK`, src/world/roads/lanes.js)
 * @property {Float32Array} edgeParkL @property {Float32Array} edgeParkR centre of the parking strip, metres from
 *   the centre line to the left / right of a -> b (0 = no strip)
 * @property {Float32Array} edgeLen metres
 * @property {Int32Array} edgeV0 first vertex of every edge (edgeCount + 1 entries)
 * @property {Float32Array} vx @property {Float32Array} vz vertices @property {Float32Array} vs distance from a
 * @property {Float32Array} vmx @property {Float32Array} vmz mitre vector to the right of a -> b
 * @property {Uint8Array} deLanes @property {Float32Array} deLane0 @property {Float32Array} deLaneW
 * @property {Float32Array} deTrim @property {Float32Array} deDirX @property {Float32Array} deDirZ
 * @property {Uint8Array} deRank @property {Uint8Array} deFlags
 * @property {Int32Array} nodeAdj0 @property {Int32Array} adj outgoing directed edges per node, clockwise
 * @property {{minX: number, minZ: number, cell: number, cols: number, rows: number, start: Int32Array, items: Int32Array}} grid
 * @property {Object|null} signals see `buildSignals`
 */

/**
 * Build everything from the decoded file.
 * @param {Object} json decoded `nav.vwz`
 * @param {{busLanes?: string[]}} [opts] `busLanes`: names of the streets whose kerb lane is a bus lane where a
 *   direction has at least three lanes (`DE.BUS_LANE`; the city config `sim.busLanes`)
 * @param {number[][]} [opts.moves] points of the streets to put elsewhere, see `movePoints`
 * @param {number[]} [opts.closed] ways on foot that are none, see `closeWays`
 * @returns {Object} `{ format, bounds, names, streets, tram, rail, water, squares, stations, transit, stats }`
 */
export function buildNav(json, opts = {}) {
  const t0 = now();
  if (!json || typeof json !== 'object') throw new Error('nav: the file is empty');
  if (json.format !== undefined && json.format !== 1) throw new Error(`nav: format ${json.format} is not supported`);
  const scale = json.scale > 0 ? json.scale : 10;
  const names = Array.isArray(json.names) && json.names.length ? json.names : [''];
  const streets = buildGraph(json.streets, 'streets', scale, opts && opts.moves, opts && opts.closed);
  markBusLanes(streets, names, (opts && opts.busLanes) || []);
  const tram = buildGraph(json.tram, 'tram', scale);
  const rail = buildGraph(json.rail, 'rail', scale);
  const water = buildGraph(json.water, 'water', scale);
  clearTramBeds(streets, tram);
  cutUnderpasses(streets);
  streets.signals = buildSignals(streets);
  alignForks(streets);
  tidyPavements(streets, tram);
  const squares = buildSquares(json.squares || [], streets, scale, names);
  streets.walkComp = walkComponents(streets, squares);
  // (a city may leave out a mode the map still knows: Moscow's trolleybuses)
  const { modes } = theCity().transit;
  const transit = buildRoutes((json.routes || []).filter((r) => !modes || !r || modes.includes(r.t)), streets, tram, scale, names);
  const stations = ((json.rail && json.rail.stations) || []).map((s) => ({
    name: names[s.n] || '',
    x: s.x / scale,
    z: 0 - s.y / scale,
  }));
  const b = json.bounds || [0, 0, 0, 0];
  return {
    format: 1,
    bounds: { minE: b[0], minN: b[1], maxE: b[2], maxN: b[3] },
    names,
    streets,
    tram,
    rail,
    water,
    squares,
    stations,
    transit,
    stats: {
      ms: now() - t0,
      nodes: streets.nodeCount,
      edges: streets.edgeCount,
      vertices: streets.vx.length,
      controllers: streets.signals.count,
      routes: transit.routes.length,
      stops: transit.stopX.length,
    },
  };
}

/**
 * Take ways on foot out of the graph that lead through the wall of a house or a fence without a gate: a pavement mapped
 * under an overhanging corner, a passage the outline of the house does not have. The robot walker (scripts/robot.mjs
 * `--close`) finds them. `closed`: flat records of 5, `x, y` of both ends of the edge in the units of the file, side (0 the
 * way itself, 1 / 2 the pavement to its left / right). An edge that is not there any more is left out.
 */
function closeWays({ nx, ny, ea, eb, edgeFlags, edgeSl, edgeSr }, closed) {
  const by = new Set();
  const ends = new Set();
  for (let i = 0; i + 4 < closed.length; i += 5) {
    by.add(closed.slice(i, i + 5).join());
    ends.add(closed[i] * 1e6 + closed[i + 1]);
  }
  for (let k = 0; k < ea.length; k++) {
    const a = ea[k];
    if (!ends.has(nx[a] * 1e6 + ny[a])) continue;
    const key = `${nx[a]},${ny[a]},${nx[eb[k]]},${ny[eb[k]]}`;
    if (by.has(`${key},0`)) {
      // cars do not go through a wall either
      if ((edgeFlags[k] & EDGE.WALK) !== 0) edgeFlags[k] = (edgeFlags[k] & ~EDGE.WALK) | EDGE.GATED;
    }
    if (by.has(`${key},1`)) edgeSl[k] = 0;
    if (by.has(`${key},2`)) edgeSr[k] = 0;
  }
}

/**
 * Put points of the graph elsewhere, before anything is derived from them. A driveway into a yard is often mapped a few
 * metres beside its gateway; where the house is hand-built the gateway is where the photographs have it, and people and
 * cars would come out of a shop window. `moves`: `[x, y, x', y', gate]` in the units of the file (0.1 m, east and north);
 * a point that is not there is left out. An edge between two points with `gate` 1 has a gate: no through traffic.
 * @returns {number[]} the edges with a gate
 */
function movePoints(g, moves, scale) {
  const key = (x, z) => Math.round(x * scale) * 1e6 + Math.round(-z * scale);
  const to = new Map(moves.map((m) => [m[0] * 1e6 + m[1], m]));
  const node = new Map();
  for (let i = 0; i < g.nodeX.length; i++) {
    const m = to.get(key(g.nodeX[i], g.nodeZ[i]));
    if (!m) continue;
    node.set(i, m);
    g.nodeX[i] = m[2] / scale;
    g.nodeZ[i] = -m[3] / scale;
  }
  const gated = [];
  for (let k = 0; k < g.edgeA.length; k++) {
    let hit = false;
    for (let i = g.edgeV0[k]; i < g.edgeV0[k + 1]; i++) {
      const m = to.get(key(g.vx[i], g.vz[i]));
      if (!m) continue;
      g.vx[i] = m[2] / scale;
      g.vz[i] = -m[3] / scale;
      hit = true;
    }
    if (!hit) continue;
    let len = 0;
    for (let i = g.edgeV0[k] + 1; i < g.edgeV0[k + 1]; i++) g.vs[i] = len += Math.hypot(g.vx[i] - g.vx[i - 1], g.vz[i] - g.vz[i - 1]);
    g.edgeLen[k] = len;
    const a = node.get(g.edgeA[k]);
    const b = node.get(g.edgeB[k]);
    if (a && b && a[4] && b[4]) gated.push(k);
  }
  return gated;
}

/**
 * `DE.BUS_LANE` on the directions of the named streets that have at least three lanes and are open to ordinary
 * traffic: their kerb lane is reserved for buses and trolleybuses (life.md 3.4, street.md 9.4 tier A).
 * @param {GraphData} g street graph @param {string[]} names string table @param {string[]} streets street names
 */
export function markBusLanes(g, names, streets) {
  if (!streets.length || !g.edgeCount) return;
  const want = new Uint8Array(names.length);
  for (let i = 0; i < names.length; i++) if (streets.includes(names[i])) want[i] = 1;
  for (let e = 0; e < g.edgeCount; e++) {
    if (!want[g.edgeName[e]]) continue;
    for (let dir = 0; dir < 2; dir++) {
      const de = 2 * e + dir;
      if (g.deLanes[de] >= 3 && g.deFlags[de] & DE.PUBLIC) g.deFlags[de] |= DE.BUS_LANE;
    }
  }
}

/* ------------------------------------------------------------------------------------------------ graph */

/**
 * @param {Object} src Graph of the data format
 * @param {'streets'|'tram'|'rail'|'water'} kind
 * @param {number} scale
 * @param {number[][]} [moves] see `movePoints`
 * @returns {GraphData}
 */
export function buildGraph(src, kind, scale, moves, closed) {
  src = src || {};
  const nodes = src.nodes || {};
  const nx = nodes.x || [];
  const ny = nodes.y || [];
  const nf = nodes.f || [];
  const ed = src.edges || {};
  const ea = ed.a || [];
  const eb = ed.b || [];
  const pn = ed.pn || [];
  const pl = src.pl || [];
  const classes = Array.isArray(src.classes) ? src.classes : null;
  const N = nx.length;
  const E = ea.length;
  const inv = 1 / scale;

  const nodeX = new Float32Array(N);
  const nodeZ = new Float32Array(N);
  const nodeFlags = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    nodeX[i] = nx[i] * inv;
    nodeZ[i] = 0 - ny[i] * inv;
    nodeFlags[i] = nf[i] | 0;
  }

  /* ---- polylines */
  let total = 0;
  for (let k = 0; k < E; k++) total += (pn[k] | 0) + 2;
  let vx = new Float32Array(total);
  let vz = new Float32Array(total);
  let vs = new Float32Array(total);
  const edgeA = new Int32Array(E);
  const edgeB = new Int32Array(E);
  const edgeV0 = new Int32Array(E + 1);
  const edgeLen = new Float32Array(E);
  let o = 0;
  let v = 0;
  for (let k = 0; k < E; k++) {
    const a = ea[k];
    const b = eb[k];
    if (!(a >= 0 && a < N && b >= 0 && b < N)) throw new Error(`nav: ${kind} edge ${k} refers to a missing node`);
    edgeA[k] = a;
    edgeB[k] = b;
    edgeV0[k] = v;
    let x = nx[a];
    let y = ny[a];
    let px = x;
    let py = y;
    let len = 0;
    vx[v] = x * inv;
    vz[v] = 0 - y * inv;
    vs[v] = 0;
    v++;
    const n = pn[k] | 0;
    for (let q = 0; q < n; q++) {
      x += pl[o++];
      y += pl[o++];
      if (x === px && y === py) continue; // repeated point
      len += Math.hypot(x - px, y - py) * inv;
      vx[v] = x * inv;
      vz[v] = 0 - y * inv;
      vs[v] = len;
      v++;
      px = x;
      py = y;
    }
    x = nx[b];
    y = ny[b];
    if (x !== px || y !== py || v - edgeV0[k] < 2) {
      len += Math.hypot(x - px, y - py) * inv;
      vx[v] = x * inv;
      vz[v] = 0 - y * inv;
      vs[v] = len;
      v++;
    }
    edgeLen[k] = len;
  }
  if (o !== pl.length && pl.length) throw new Error(`nav: ${kind} polyline data does not match the edges (${o} of ${pl.length})`);
  edgeV0[E] = v;
  if (v < total) {
    vx = vx.slice(0, v);
    vz = vz.slice(0, v);
    vs = vs.slice(0, v);
  }
  const gated = moves && moves.length ? movePoints({ nodeX, nodeZ, vx, vz, vs, edgeA, edgeB, edgeV0, edgeLen }, moves, scale) : [];

  /* ---- mitre vectors: where the line offset by 1 m to the right passes each vertex */
  const vmx = new Float32Array(v);
  const vmz = new Float32Array(v);
  for (let k = 0; k < E; k++) {
    const v0 = edgeV0[k];
    const v1 = edgeV0[k + 1];
    let pdx = 0;
    let pdz = 0;
    let have = false;
    for (let i = v0; i < v1; i++) {
      let ndx = 0;
      let ndz = 0;
      let next = false;
      if (i + 1 < v1) {
        const dx = vx[i + 1] - vx[i];
        const dz = vz[i + 1] - vz[i];
        const l = Math.hypot(dx, dz);
        if (l > 0) {
          ndx = dx / l;
          ndz = dz / l;
          next = true;
        }
      }
      if (have && next) {
        // right normal of (dx, dz) is (-dz, dx)
        const dot = pdx * ndx + pdz * ndz;
        const s = 1 / Math.max(1 + dot, 0.5);
        vmx[i] = (-pdz - ndz) * s;
        vmz[i] = (pdx + ndx) * s;
      } else if (next) {
        vmx[i] = -ndz;
        vmz[i] = ndx;
      } else if (have) {
        vmx[i] = -pdz;
        vmz[i] = pdx;
      } else {
        vmx[i] = 0;
        vmz[i] = 1;
      }
      if (next) {
        pdx = ndx;
        pdz = ndz;
        have = true;
      }
    }
  }

  /* ---- edge columns */
  const col = (name) => ed[name] || null;
  const ck = col('k');
  const cn = col('n');
  const clf = col('lf');
  const clb = col('lb');
  const cw = col('w');
  const csp = col('sp');
  const cbr = col('br');
  const cf = col('f');
  const csl = col('sl');
  const csr = col('sr');
  const cwn = col('wn');
  const cml = col('ml');
  const cpk = col('pk');
  const edgeClass = new Uint8Array(E);
  const edgeName = new Uint16Array(E);
  const edgeLf = new Uint8Array(E);
  const edgeLb = new Uint8Array(E);
  const edgeWidth = new Float32Array(E);
  const edgeSpeed = new Float32Array(E);
  const edgeBridge = new Uint16Array(E);
  const edgeFlags = new Uint16Array(E);
  const edgeSl = new Float32Array(E);
  const edgeSr = new Float32Array(E);
  const edgeNarrow = new Float32Array(E);
  const edgePark = new Uint8Array(E);
  if (cpk) for (let k = 0; k < E; k++) edgePark[k] = cpk[k];
  const edgeParkL = new Float32Array(E);
  const edgeParkR = new Float32Array(E);
  for (let k = 0; k < E; k++) {
    if (ck) edgeClass[k] = ck[k];
    if (cn) edgeName[k] = cn[k];
    if (clf) edgeLf[k] = Math.min(255, clf[k]);
    if (clb) edgeLb[k] = Math.min(255, clb[k]);
    if (cw) edgeWidth[k] = cw[k] * 0.1;
    if (csp) edgeSpeed[k] = csp[k] / 3.6;
    if (cbr) edgeBridge[k] = cbr[k];
    if (cf) edgeFlags[k] = cf[k];
    if (csl) edgeSl[k] = csl[k] * 0.1;
    if (csr) edgeSr[k] = csr[k] * 0.1;
    if (cwn) edgeNarrow[k] = cwn[k] * 0.1;
  }
  for (const k of gated) edgeFlags[k] |= EDGE.GATED;
  if (closed && closed.length) closeWays({ nx, ny, ea, eb, edgeFlags, edgeSl, edgeSr }, closed);
  // the line between two carriageways drawn too close: from the data, or worked out here for a file baked
  // before the column existed
  let edgeMedian;
  if (cml) {
    edgeMedian = new Float32Array(E);
    for (let k = 0; k < E; k++) edgeMedian[k] = cml[k] * 0.1;
  } else if (kind === 'streets') edgeMedian = medianLimits({ edgeCount: E, edgeV0, vx, vz, vs, edgeLen, edgeLf, edgeLb, edgeWidth });
  else edgeMedian = new Float32Array(E);
  // footways mapped inside a carriageway of the data
  const foot = kind === 'streets' ? footLimits({ edgeCount: E, edgeV0, vx, vz, vs, edgeLen, edgeLf, edgeLb, edgeWidth, edgeBridge, edgeClass, classes }) : null;

  /* ---- directed edges: lanes */
  const D = E * 2;
  const deLanes = new Uint8Array(D);
  const deLane0 = new Float32Array(D);
  const deLaneW = new Float32Array(D);
  const deFlags = new Uint8Array(D);
  const classRank = new Uint8Array(classes ? classes.length : 1);
  const classLaneW = new Float32Array(classes ? classes.length : 1);
  const classPark = new Uint8Array(classes ? classes.length : 1);
  if (classes) {
    for (let c = 0; c < classes.length; c++) {
      classRank[c] = CLASS_RANK[classes[c]] || 0;
      const base = classes[c].endsWith('_link') ? classes[c].slice(0, -5) : classes[c];
      classLaneW[c] = LANE_WIDTH[base] || 3.1;
      classPark[c] = PARKING_CLASSES.includes(classes[c]) ? 1 : 0;
    }
  }
  if (kind === 'streets') {
    const noPark = EDGE.TUNNEL | EDGE.PASSAGE | EDGE.ROUNDABOUT | EDGE.PRIVATE;
    for (let k = 0; k < E; k++) {
      const lf = edgeLf[k];
      const lb = edgeLb[k];
      const n = lf + lb;
      if (n === 0) continue;
      const w = edgeWidth[k] > 0 ? edgeWidth[k] : n * 3;
      const c = edgeClass[k];
      const dirs = (lf > 0 ? 1 : 0) + (lb > 0 ? 1 : 0);
      // the room to the left and to the right of a -> b: half the width, less on the side of an opposite
      // carriageway drawn closer than that (the lanes of the two must not run into each other)
      let wl = w / 2;
      let wr = w / 2;
      const med = dirs === 1 && edgeMedian[k] > 0 && edgeMedian[k] < w / 2 ? edgeMedian[k] : 0;
      if (med > 0 && lf > 0) wl = med;
      else if (med > 0) wr = med;
      // ... and less beside a footway mapped inside the carriageway, where no car parks between the two (a bridge,
      // an embankment): never so much that a lane is lost
      const pk = edgePark[k];
      const settled = (pk & PARK.DECIDED) !== 0;
      if ((settled ? !(pk & (PARK.LEFT | PARK.RIGHT)) : !classPark[c]) || edgeBridge[k] || edgeFlags[k] & noPark) {
        const fl = foot[2 * k];
        const fr = foot[2 * k + 1];
        const least = n * MIN_LANE;
        if (fr > 0 && fr < wr) wr = Math.min(wr, Math.max(fr, least - wl));
        if (fl > 0 && fl < wl) wl = Math.min(wl, Math.max(fl, least - wr));
      }
      let rows = 0;
      if (!settled && classPark[c] && !edgeBridge[k] && !(edgeFlags[k] & noPark)) {
        if (med > 0) rows = wl + wr - PARKING_STRIP >= MIN_CHANNEL ? 1 : 0;
        else if ((w - 2 * PARKING_STRIP) / dirs >= MIN_CHANNEL) rows = 2;
        else if ((w - PARKING_STRIP) / dirs >= MIN_CHANNEL) rows = 1;
      }
      let parkLeft = rows === 2;
      let parkRight = rows === 2;
      if (rows === 1 && med > 0) {
        // nobody parks along the line between the carriageways: the row is at the kerb
        if (lf > 0) parkRight = true;
        else parkLeft = true;
      } else if (rows === 1) {
        // One row: the same compass side along the whole street, chosen from the street's name.
        const v0 = edgeV0[k];
        const v1 = edgeV0[k + 1] - 1;
        const dx = vx[v1] - vx[v0];
        const dz = vz[v1] - vz[v0];
        const flip = Math.abs(dx) >= Math.abs(dz) ? dx < 0 : dz < 0;
        const bit = (hash32(edgeName[k] * 7919 + c) & 1) === 1;
        if (bit !== flip) parkRight = true;
        else parkLeft = true;
      }
      if (settled && !edgeBridge[k] && !(edgeFlags[k] & noPark)) {
        // the bake has decided the rows of this street
        const got = parkRows(pk, wl, wr, dirs, med > 0 && lf > 0, med > 0 && lf === 0);
        parkLeft = got.left;
        parkRight = got.right;
        rows = (parkLeft ? 1 : 0) + (parkRight ? 1 : 0);
      }
      const band = wl + wr - rows * PARKING_STRIP;
      const nfw = lf > 0 ? Math.max(1, Math.min(lf, Math.floor((band * lf) / n / MIN_LANE))) : 0;
      const nbw = lb > 0 ? Math.max(1, Math.min(lb, Math.floor((band * lb) / n / MIN_LANE))) : 0;
      const lw = Math.min(classLaneW[c], band / (nfw + nbw));
      // the middle of the lanes, to the right of a -> b
      const centre = (wr - (parkRight ? PARKING_STRIP : 0) - (wl - (parkLeft ? PARKING_STRIP : 0))) * 0.5;
      const d0 = centre + ((nbw - nfw) * lw) / 2; // the line between the two directions
      deLanes[2 * k] = nfw;
      deLanes[2 * k + 1] = nbw;
      deLane0[2 * k] = d0 + 0.5 * lw;
      deLane0[2 * k + 1] = -d0 + 0.5 * lw;
      deLaneW[2 * k] = deLaneW[2 * k + 1] = lw;
      if (parkLeft) edgeParkL[k] = w / 2 - PARKING_STRIP / 2;
      if (parkRight) edgeParkR[k] = w / 2 - PARKING_STRIP / 2;
      const pub = !(edgeFlags[k] & (EDGE.PRIVATE | EDGE.GATED | EDGE.PSV));
      if (nfw) deFlags[2 * k] |= DE.DRIVE | (pub ? DE.PUBLIC : 0);
      if (nbw) deFlags[2 * k + 1] |= DE.DRIVE | (pub ? DE.PUBLIC : 0);
    }
  } else {
    for (let k = 0; k < E; k++) {
      const oneway = kind === 'tram' && edgeFlags[k] & TRACK.ONEWAY;
      const service = kind !== 'water' && edgeFlags[k] & TRACK.SERVICE;
      // Boats keep to the right of the fairway: a fifth of the narrowest width off the centre line.
      const off = kind === 'water' ? Math.min(12, Math.max(0, edgeNarrow[k] * 0.2)) : 0;
      deLanes[2 * k] = 1;
      deLanes[2 * k + 1] = oneway ? 0 : 1;
      deLane0[2 * k] = deLane0[2 * k + 1] = off;
      deLaneW[2 * k] = deLaneW[2 * k + 1] = kind === 'water' ? Math.max(2, edgeNarrow[k] * 0.4) : 2.6;
      deFlags[2 * k] |= DE.DRIVE | (service ? 0 : DE.PUBLIC);
      if (!oneway) deFlags[2 * k + 1] |= DE.DRIVE | (service ? 0 : DE.PUBLIC);
    }
  }

  /* ---- directions leaving each node */
  const deDirX = new Float32Array(D);
  const deDirZ = new Float32Array(D);
  for (let k = 0; k < E; k++) {
    const v0 = edgeV0[k];
    const v1 = edgeV0[k + 1] - 1;
    const reach = Math.min(6, edgeLen[k] * 0.5);
    // from a
    let i = v0 + 1;
    while (i < v1 && vs[i] < reach) i++;
    let dx = vx[i] - vx[v0];
    let dz = vz[i] - vz[v0];
    let l = Math.hypot(dx, dz);
    if (!(l > 1e-6)) {
      dx = 1;
      dz = 0;
      l = 1;
    }
    deDirX[2 * k] = dx / l;
    deDirZ[2 * k] = dz / l;
    // from b
    i = v1 - 1;
    while (i > v0 && edgeLen[k] - vs[i] < reach) i--;
    dx = vx[i] - vx[v1];
    dz = vz[i] - vz[v1];
    l = Math.hypot(dx, dz);
    if (!(l > 1e-6)) {
      dx = -1;
      dz = 0;
      l = 1;
    }
    deDirX[2 * k + 1] = dx / l;
    deDirZ[2 * k + 1] = dz / l;
  }

  /* ---- adjacency: outgoing directed edges of every node, clockwise from north */
  const nodeAdj0 = new Int32Array(N + 1);
  for (let k = 0; k < E; k++) {
    nodeAdj0[edgeA[k] + 1]++;
    nodeAdj0[edgeB[k] + 1]++;
  }
  for (let i = 0; i < N; i++) nodeAdj0[i + 1] += nodeAdj0[i];
  const adj = new Int32Array(D);
  const fill = new Int32Array(N);
  for (let k = 0; k < E; k++) {
    adj[nodeAdj0[edgeA[k]] + fill[edgeA[k]]++] = 2 * k;
    adj[nodeAdj0[edgeB[k]] + fill[edgeB[k]]++] = 2 * k + 1;
  }
  const bearing = (de) => {
    const b = Math.atan2(deDirX[de], -deDirZ[de]);
    return b < 0 ? b + Math.PI * 2 : b;
  };
  for (let i = 0; i < N; i++) {
    const a0 = nodeAdj0[i];
    const a1 = nodeAdj0[i + 1];
    for (let p = a0 + 1; p < a1; p++) {
      const de = adj[p];
      const bd = bearing(de);
      let q = p - 1;
      while (q >= a0 && (bearing(adj[q]) > bd || (bearing(adj[q]) === bd && adj[q] > de))) {
        adj[q + 1] = adj[q];
        q--;
      }
      adj[q + 1] = de;
    }
  }

  /** @type {GraphData} */
  const g = {
    kind,
    classes,
    classRank,
    nodeCount: N,
    edgeCount: E,
    nodeX,
    nodeZ,
    nodeFlags,
    edgeA,
    edgeB,
    edgeClass,
    edgeName,
    edgeLf,
    edgeLb,
    edgeWidth,
    edgeSpeed,
    edgeBridge,
    edgeFlags,
    edgeSl,
    edgeSr,
    edgeNarrow,
    edgeMedian,
    edgePark,
    edgeParkL,
    edgeParkR,
    edgeLen,
    edgeV0,
    vx,
    vz,
    vs,
    vmx,
    vmz,
    deLanes,
    deLane0,
    deLaneW,
    deTrim: new Float32Array(D),
    deDirX,
    deDirZ,
    deRank: new Uint8Array(D),
    deFlags,
    nodeAdj0,
    adj,
    grid: null,
    signals: null,
  };
  if (kind === 'streets') widenLinks(g, classLaneW);
  computeTrims(g);
  computeRanks(g);
  computeThrough(g);
  computeBridgeEnds(g);
  computeReach(g);
  g.grid = buildGrid(g, GRID_CELL);
  return g;
}

/** A link this short between two wider stretches of one carriageway is no narrowing of the street, metres. */
const LINK_MAX = 40;
/** The narrowest lane such a link is given, metres. */
const LINK_LANE = 2.6;
/** "Straight on" between two edges: the cosine of the largest turn (about 20 degrees). */
const LINK_COS = 0.94;

/**
 * A short one-way link that carries fewer lanes than both the edge that runs straight into it and the edge it
 * runs straight on into (OpenStreetMap: the few metres between the two carriageways of a crossing avenue,
 * tagged with the lanes of a turn; a piece between two parking rows) gets their number of lanes: else three
 * lanes of an avenue squeeze through one at every such piece and the green of its lights passes a third of
 * what it should. Never on a bridge (a bridge narrower than its street is real). The lanes stay centred where
 * they were; kerb parking on the piece goes.
 * @param {GraphData} g @param {Float32Array} classLaneW lane width by class
 */
function widenLinks(g, classLaneW) {
  const { edgeCount: E, edgeA, edgeB, edgeLen, edgeBridge, edgeClass, edgeWidth, edgeParkL, edgeParkR, deLanes, deLane0, deLaneW, deFlags, deDirX, deDirZ, nodeAdj0, adj } = g;
  let n = 0;
  const want = new Uint8Array(E * 2);
  for (let de = 0; de < E * 2; de++) {
    const e = de >> 1;
    if (!(deFlags[de] & DE.DRIVE) || deFlags[de ^ 1] & DE.DRIVE || edgeBridge[e] || edgeLen[e] > LINK_MAX) continue;
    const a = de & 1 ? edgeB[e] : edgeA[e];
    const b = de & 1 ? edgeA[e] : edgeB[e];
    // the widest edge that arrives straight on, and the widest it leaves straight into
    let lin = 0;
    for (let p = nodeAdj0[a]; p < nodeAdj0[a + 1]; p++) {
      const inc = adj[p] ^ 1;
      if (inc === (de ^ 1) || !(deFlags[inc] & DE.DRIVE)) continue;
      if (-(deDirX[inc ^ 1] * deDirX[de] + deDirZ[inc ^ 1] * deDirZ[de]) > LINK_COS && deLanes[inc] > lin) lin = deLanes[inc];
    }
    if (lin <= deLanes[de]) continue;
    let lout = 0;
    for (let p = nodeAdj0[b]; p < nodeAdj0[b + 1]; p++) {
      const o = adj[p];
      if (o === (de ^ 1) || !(deFlags[o] & DE.DRIVE)) continue;
      if (-(deDirX[de ^ 1] * deDirX[o] + deDirZ[de ^ 1] * deDirZ[o]) > LINK_COS && deLanes[o] > lout) lout = deLanes[o];
    }
    if (Math.min(lin, lout) > deLanes[de]) want[de] = Math.min(lin, lout);
  }
  for (let de = 0; de < E * 2; de++) {
    let m = want[de];
    if (!m) continue;
    const e = de >> 1;
    // as many of them as fit side by side in the width of the piece (narrower lanes over these few metres)
    const w = edgeWidth[e] > 0 ? edgeWidth[e] : deLanes[de] * 3;
    let lw = Math.max(deLaneW[de], Math.min(classLaneW[edgeClass[e]] || 3.1, 3.2));
    while (m > deLanes[de] && m * lw > w + 0.01) {
      if (w / m >= LINK_LANE) lw = w / m;
      else m--;
    }
    if (m <= deLanes[de]) continue;
    const half = (m * lw) / 2;
    let mid = deLane0[de] + ((deLanes[de] - 1) * deLaneW[de]) / 2;
    mid = Math.max(-w / 2 + half, Math.min(w / 2 - half, mid));
    deLanes[de] = m;
    deLaneW[de] = deLaneW[de ^ 1] = lw;
    deLane0[de] = mid - ((m - 1) * lw) / 2;
    edgeParkL[e] = 0;
    edgeParkR[e] = 0;
    n++;
  }
  g.widened = n;
}

/** A branch of a fork no longer than this gets its lanes in line with the street it leaves, metres ... */
const FORK_SHORT = 14;
/** ... when the outer lane of the street would jump sideways by more than this, metres (and this much of it stays). */
const FORK_JUMP = 2;
const FORK_LEFT = 0.5;

/** Whether the cars in the lanes of `o`, moved `by` metres to the right, stay on the roadway of the streets at node `c`. */
function paved(graph, c, o, by) {
  const g = graph;
  const P = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  const own = g.edgeWidth[o >> 1] / 2;
  const a = g.laneOffset(o, 0) + by - 0.9;
  const b = g.laneOffset(o, g.deLanes[o] - 1) + by + 0.9;
  const s0 = g.laneStart(o);
  const s1 = g.laneEnd(o);
  for (const off of [a, b]) {
    if (Math.abs(off) <= own) continue;
    for (let k = 0; k <= 4; k++) {
      graph.sample(o, s0 + ((s1 - s0) * k) / 4, off, P, 0);
      let on = false;
      for (let p = g.nodeAdj0[c]; p < g.nodeAdj0[c + 1] && !on; p++) {
        const e = g.adj[p] >> 1;
        if (e === o >> 1 || !((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE)) continue;
        for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1 && !on; v++) {
          const dx = g.vx[v + 1] - g.vx[v];
          const dz = g.vz[v + 1] - g.vz[v];
          const l = Math.hypot(dx, dz) || 1;
          const at = Math.max(0, Math.min(l, ((P.x - g.vx[v]) * dx + (P.z - g.vz[v]) * dz) / l));
          on = Math.hypot(P.x - g.vx[v] - (dx / l) * at, P.z - g.vz[v] - (dz / l) * at) <= g.edgeWidth[e] / 2;
        }
      }
      if (!on) return false;
    }
  }
  return true;
}

/**
 * A slip road leaves the outer lane of its avenue, but OpenStreetMap draws it from the axis of the avenue: who takes
 * it from the kerb lane first swings over the lanes beside it, towards the axis, and back out (Ligovsky before
 * Vosstaniya square: under the wheels of the bus in the next lane). The lanes of its first piece, when that is a short
 * one, are moved over to where the avenue's outer lane is; it reaches its own line on the piece after it.
 * @param {GraphData} g
 */
function alignForks(g) {
  const graph = new NavGraph(g);
  const P = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  const Q = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  let n = 0;
  for (let de = 0; de < g.edgeCount * 2; de++) {
    if (!(g.deFlags[de] & DE.DRIVE) || g.deLanes[de] < 2) continue;
    const c = graph.endNode(de);
    for (let p = g.nodeAdj0[c]; p < g.nodeAdj0[c + 1]; p++) {
      const o = g.adj[p];
      if (o === (de ^ 1) || !(g.deFlags[o] & DE.DRIVE) || g.deFlags[o ^ 1] & DE.DRIVE || g.edgeLen[o >> 1] > FORK_SHORT || g.edgeBridge[o >> 1]) continue;
      if (Math.abs(graph.turn(de, o)) > 0.6 || !graph._fork(de)) continue;
      // (the only way into it)
      let ways = 0;
      for (let q = g.nodeAdj0[c]; q < g.nodeAdj0[c + 1]; q++) if (g.deFlags[g.adj[q] ^ 1] & DE.DRIVE) ways++;
      if (ways !== 1) continue;
      const mask = graph.lanesToward(de, o);
      const top = g.deLanes[de] - 1;
      const right = !(mask & 1) && (mask >> top) & 1;
      const left = mask & 1 && !((mask >> top) & 1);
      if (!right && !left) continue;
      const lane = right ? top : 0;
      graph.sample(de, graph.laneEnd(de), graph.laneOffset(de, lane), P, 0);
      graph.sample(o, graph.laneStart(o), graph.laneOffset(o, graph.laneInto(de, lane, o)), Q, 0);
      // metres to the right of the lane it comes from
      const jump = (Q.z - P.z) * P.hx - (Q.x - P.x) * P.hz;
      if (right ? jump > -FORK_JUMP : jump < FORK_JUMP) continue;
      const by = (right ? -jump - FORK_LEFT : -jump + FORK_LEFT) / Math.max(0.7, P.hx * Q.hx + P.hz * Q.hz);
      // (as far as there is asphalt under them: of the piece itself, or of the streets it lies between)
      for (let part = 1; part > 0.3; part -= 0.2) {
        if (!paved(graph, c, o, by * part)) continue;
        g.deLane0[o] += by * part;
        // (nobody parks on these few metres)
        g.edgeParkL[o >> 1] = 0;
        g.edgeParkR[o >> 1] = 0;
        n++;
        break;
      }
    }
  }
  g.forksAligned = n;
}

/**
 * Reachability for a quick "no route" answer, over the nodes and every drivable direction:
 * - `nodeWcc[n]`: weakly connected component (ignoring directions);
 * - `nodeScc[n]`: strongly connected component, numbered in Tarjan's completion order, so that a component
 *   only ever reaches components with a number not above its own. A vehicle can get from node u to node v
 *   only if `nodeWcc[u] === nodeWcc[v] && nodeScc[v] <= nodeScc[u]` (necessary, not sufficient: the router's
 *   own rules, bus lanes and yards, may still forbid the way).
 * @param {GraphData} g
 */
function computeReach(g) {
  const { nodeCount: N, nodeAdj0, adj, deFlags, edgeA, edgeB } = g;
  const endOf = (de) => (de & 1 ? edgeA[de >> 1] : edgeB[de >> 1]);
  // weak components: union-find over drivable edges
  const parent = new Int32Array(N);
  for (let i = 0; i < N; i++) parent[i] = i;
  const find = (n) => {
    while (parent[n] !== n) {
      parent[n] = parent[parent[n]];
      n = parent[n];
    }
    return n;
  };
  for (let e = 0; e < g.edgeCount; e++) {
    if (!((deFlags[2 * e] | deFlags[2 * e + 1]) & DE.DRIVE)) continue;
    const ra = find(edgeA[e]);
    const rb = find(edgeB[e]);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  const nodeWcc = new Int32Array(N);
  for (let i = 0; i < N; i++) nodeWcc[i] = find(i);
  // strong components: iterative Tarjan
  const index = new Int32Array(N).fill(-1);
  const low = new Int32Array(N);
  const onStack = new Uint8Array(N);
  const stack = new Int32Array(N);
  const callNode = new Int32Array(N);
  const callPos = new Int32Array(N);
  const nodeScc = new Int32Array(N);
  let sp = 0;
  let next = 0;
  let comps = 0;
  for (let root = 0; root < N; root++) {
    if (index[root] >= 0) continue;
    let depth = 0;
    callNode[0] = root;
    callPos[0] = nodeAdj0[root];
    index[root] = low[root] = next++;
    stack[sp++] = root;
    onStack[root] = 1;
    while (depth >= 0) {
      const v = callNode[depth];
      const p = callPos[depth];
      if (p < nodeAdj0[v + 1]) {
        callPos[depth] = p + 1;
        const o = adj[p];
        if (!(deFlags[o] & DE.DRIVE)) continue;
        const w = endOf(o);
        if (index[w] < 0) {
          index[w] = low[w] = next++;
          stack[sp++] = w;
          onStack[w] = 1;
          depth++;
          callNode[depth] = w;
          callPos[depth] = nodeAdj0[w];
        } else if (onStack[w] && index[w] < low[v]) low[v] = index[w];
        continue;
      }
      if (low[v] === index[v]) {
        let w;
        do {
          w = stack[--sp];
          onStack[w] = 0;
          nodeScc[w] = comps;
        } while (w !== v);
        comps++;
      }
      depth--;
      if (depth >= 0) {
        const u = callNode[depth];
        if (low[v] < low[u]) low[u] = low[v];
      }
    }
  }
  g.nodeWcc = nodeWcc;
  g.nodeScc = nodeScc;
}

/**
 * Components of the walking network (`streets.walkComp[node]`): nodes joined by an edge people walk along (the
 * WALK flag or a pavement side) or by a square they share. A walk route between nodes of different components
 * does not exist.
 * @param {GraphData} g street graph
 * @param {Array<{gates: Int32Array}>} squares
 * @returns {Int32Array}
 */
export function walkComponents(g, squares) {
  const N = g.nodeCount;
  const parent = new Int32Array(N);
  for (let i = 0; i < N; i++) parent[i] = i;
  const find = (n) => {
    while (parent[n] !== n) {
      parent[n] = parent[parent[n]];
      n = parent[n];
    }
    return n;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  for (let e = 0; e < g.edgeCount; e++) {
    if (g.edgeFlags[e] & EDGE.WALK || g.edgeSl[e] > 0 || g.edgeSr[e] > 0) union(g.edgeA[e], g.edgeB[e]);
  }
  for (const sq of squares) for (let k = 1; k < sq.gates.length; k++) union(sq.gates[0], sq.gates[k]);
  const comp = new Int32Array(N);
  for (let i = 0; i < N; i++) comp[i] = find(i);
  return comp;
}

/**
 * How far before its end node the lanes of every directed edge stop (`deTrim`): the junction area, where the
 * carriageways (and pavement lines) of the other streets overlap this one, plus the kerb return. Vehicles
 * cross it on a connection curve.
 * @param {GraphData} g
 */
function computeTrims(g) {
  const { nodeCount: N, nodeAdj0, adj, deFlags, deDirX, deDirZ, edgeWidth, edgeLen, edgeSl, edgeSr, deTrim } = g;
  const streets = g.kind === 'streets';
  for (let n = 0; n < N; n++) {
    const a0 = nodeAdj0[n];
    const a1 = nodeAdj0[n + 1];
    let legs = 0;
    for (let p = a0; p < a1; p++) if ((deFlags[adj[p]] | deFlags[adj[p] ^ 1]) & DE.DRIVE) legs++;
    if (legs < 2) continue;
    for (let p = a0; p < a1; p++) {
      const o = adj[p];
      if (!((deFlags[o] | deFlags[o ^ 1]) & DE.DRIVE)) continue;
      const e = o >> 1;
      const len = edgeLen[e];
      let trim = streets ? Math.min(2.5, len * 0.3) : Math.min(1.5, len * 0.25);
      if (streets) {
        const hw = edgeWidth[e] * 0.5;
        for (let q = a0; q < a1; q++) {
          if (q === p) continue;
          const o2 = adj[q];
          if (!((deFlags[o2] | deFlags[o2 ^ 1]) & DE.DRIVE)) continue;
          const cos = deDirX[o] * deDirX[o2] + deDirZ[o] * deDirZ[o2];
          if (cos < -0.866) continue; // the street simply goes on (more than 150 degrees apart)
          const sin = Math.max(0.34, Math.sqrt(Math.max(0, 1 - cos * cos)));
          // the other carriageway, or its pavement line where it has one (people cross along that line)
          const e2 = o2 >> 1;
          const pave = Math.max(edgeSl[e2], edgeSr[e2]);
          const reach = Math.max(edgeWidth[e2] * 0.5 + CORNER, pave > 0 ? pave + PAVEMENT_CLEAR : 0);
          const d = (reach + hw * Math.max(cos, -0.5)) / sin;
          if (d > trim) trim = d;
        }
        trim = Math.min(trim, 22, len * 0.45);
      }
      deTrim[o ^ 1] = trim; // of the direction that arrives at n
    }
  }
}

/**
 * Priority of every approach at its end node (`deRank`): 0 behind a stop sign, 1 behind a give-way sign,
 * 4 + class rank otherwise, 40 on a roundabout. Signs are looked for up to 45 m back along the approach.
 * @param {GraphData} g
 */
function computeRanks(g) {
  if (g.kind !== 'streets') {
    for (let de = 0; de < g.deRank.length; de++) g.deRank[de] = g.deFlags[de] & DE.DRIVE ? 10 : 0;
    return;
  }
  const { edgeCount: E, edgeA, edgeB, edgeClass, edgeFlags, edgeLen, nodeFlags, nodeAdj0, adj, deFlags, deRank, classRank } = g;
  for (let de = 0; de < E * 2; de++) {
    if (!(deFlags[de] & DE.DRIVE)) continue;
    const e = de >> 1;
    let rank = 4 + classRank[edgeClass[e]];
    if (edgeFlags[e] & EDGE.ROUNDABOUT) rank = 40;
    else {
      // walk back along the approach
      let cur = de;
      let dist = 0;
      for (let hop = 0; hop < 5; hop++) {
        const ce = cur >> 1;
        const dir = cur & 1;
        const start = dir ? edgeB[ce] : edgeA[ce];
        dist += edgeLen[ce];
        const f = nodeFlags[start];
        if (f & (NODE.GIVE_WAY | NODE.STOP)) {
          const applies = !(f & (NODE.FORWARD | NODE.BACKWARD)) || (dir === 0 ? f & NODE.FORWARD : f & NODE.BACKWARD);
          if (applies) {
            rank = f & NODE.STOP ? 0 : 1;
            deFlags[de] |= f & NODE.STOP ? DE.STOP : DE.YIELD;
            break;
          }
        }
        if (dist > 45) break;
        // the only other drivable edge at `start` that arrives there
        let prev = -1;
        let count = 0;
        for (let p = nodeAdj0[start]; p < nodeAdj0[start + 1]; p++) {
          const o = adj[p];
          if (o === cur) continue;
          if ((deFlags[o] | deFlags[o ^ 1]) & DE.DRIVE) {
            count++;
            if (deFlags[o ^ 1] & DE.DRIVE) prev = o ^ 1;
          }
        }
        if (count !== 1 || prev < 0) break;
        cur = prev;
      }
    }
    deRank[de] = rank;
  }
}

/**
 * `DE.THROUGH`: public directed edges from which a vehicle can go on for ever without a U-turn (or leave the
 * city at a BORDER node). Ambient traffic keeps to these, so it never drives into a cul-de-sac.
 * @param {GraphData} g
 */
function computeThrough(g) {
  const { edgeCount: E, edgeA, edgeB, nodeFlags, nodeAdj0, adj, deFlags } = g;
  const D = E * 2;
  const alive = new Uint8Array(D);
  const succ = new Uint8Array(D);
  const queue = new Int32Array(D);
  let qn = 0;
  for (let de = 0; de < D; de++) alive[de] = deFlags[de] & DE.PUBLIC ? 1 : 0;
  for (let de = 0; de < D; de++) {
    if (!alive[de]) continue;
    const end = de & 1 ? edgeA[de >> 1] : edgeB[de >> 1];
    if (nodeFlags[end] & NODE.BORDER) {
      succ[de] = 255;
      continue;
    }
    let c = 0;
    for (let p = nodeAdj0[end]; p < nodeAdj0[end + 1]; p++) {
      const o = adj[p];
      if (alive[o] && o !== (de ^ 1) && c < 250) c++;
    }
    succ[de] = c;
    if (c === 0) queue[qn++] = de;
  }
  for (let qi = 0; qi < qn; qi++) {
    const de = queue[qi];
    alive[de] = 0;
    const start = de & 1 ? edgeB[de >> 1] : edgeA[de >> 1];
    for (let p = nodeAdj0[start]; p < nodeAdj0[start + 1]; p++) {
      const pred = adj[p] ^ 1; // arrives at `start`
      if (pred === (de ^ 1) || !alive[pred] || succ[pred] === 255) continue;
      if (--succ[pred] === 0) queue[qn++] = pred;
    }
  }
  for (let de = 0; de < D; de++) if (alive[de]) deFlags[de] |= DE.THROUGH;
}

/** `DE.BRIDGE_START` / `DE.BRIDGE_END`: where an edge on a bridge meets edges that are not on that bridge. */
function computeBridgeEnds(g) {
  const { edgeCount: E, edgeA, edgeB, edgeBridge, nodeAdj0, adj, deFlags } = g;
  const endAt = (node, br) => {
    let other = false;
    for (let p = nodeAdj0[node]; p < nodeAdj0[node + 1]; p++) if (edgeBridge[adj[p] >> 1] !== br) other = true;
    // the last edge of a bridge that leads nowhere still ends at the abutment
    return other || nodeAdj0[node + 1] - nodeAdj0[node] === 1;
  };
  for (let k = 0; k < E; k++) {
    const br = edgeBridge[k];
    if (!br) continue;
    if (endAt(edgeA[k], br)) {
      deFlags[2 * k] |= DE.BRIDGE_START;
      deFlags[2 * k + 1] |= DE.BRIDGE_END;
    }
    if (endAt(edgeB[k], br)) {
      deFlags[2 * k] |= DE.BRIDGE_END;
      deFlags[2 * k + 1] |= DE.BRIDGE_START;
    }
  }
}

/**
 * Uniform grid over the edges: every cell lists the edges that pass through it (or brush it).
 * @param {GraphData} g @param {number} cell
 */
function buildGrid(g, cell) {
  const { edgeCount: E, edgeV0, vx, vz } = g;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < vx.length; i++) {
    if (vx[i] < minX) minX = vx[i];
    if (vx[i] > maxX) maxX = vx[i];
    if (vz[i] < minZ) minZ = vz[i];
    if (vz[i] > maxZ) maxZ = vz[i];
  }
  if (!(maxX >= minX)) {
    minX = minZ = 0;
    maxX = maxZ = 1;
  }
  const cols = Math.max(1, Math.ceil((maxX - minX + 0.01) / cell));
  const rows = Math.max(1, Math.ceil((maxZ - minZ + 0.01) / cell));
  const start = new Int32Array(cols * rows + 1);
  const last = new Int32Array(cols * rows).fill(-1);
  let items = null;
  const visit = (e, x0, z0, x1, z1, write) => {
    // split long segments so that the bounding box of a piece never covers more than a few cells
    const pieces = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) / cell));
    for (let s = 0; s < pieces; s++) {
      const ax = x0 + ((x1 - x0) * s) / pieces;
      const az = z0 + ((z1 - z0) * s) / pieces;
      const bx = x0 + ((x1 - x0) * (s + 1)) / pieces;
      const bz = z0 + ((z1 - z0) * (s + 1)) / pieces;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - minX) / cell));
      const i1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx) - minX) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - minZ) / cell));
      const j1 = Math.min(rows - 1, Math.floor((Math.max(az, bz) - minZ) / cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * cols + i;
          if (last[c] === e) continue;
          last[c] = e;
          if (write) items[start[c] + fillCount[c]++] = e;
          else start[c + 1]++;
        }
      }
    }
  };
  let fillCount = null;
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 1) {
      for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
      items = new Int32Array(start[cols * rows]);
      fillCount = new Int32Array(cols * rows);
      last.fill(-1);
    }
    for (let e = 0; e < E; e++) {
      for (let i = edgeV0[e]; i < edgeV0[e + 1] - 1; i++) visit(e, vx[i], vz[i], vx[i + 1], vz[i + 1], pass === 1);
    }
  }
  return { minX, minZ, cell, cols, rows, start, items };
}

/* ----------------------------------------------------------------------------------- close carriageways */

/** An opposite carriageway counts when it runs within this cosine of the opposite heading. */
const MEDIAN_COS = -0.8;
/** ... and beside the point looked at, not beyond its own end, metres along the street. */
const MEDIAN_ALONG = 2;

/**
 * Where two one-way carriageways of opposite directions are drawn closer than their two half widths, their
 * inside lanes would lie in each other (OpenStreetMap draws both lines by eye: Ligovsky, the old Nevsky, the
 * Admiralty Embankment...). For every such edge: how far from its centre line, to the left of its direction of
 * travel, the line between the two carriageways runs: the distance between the centre lines shared in
 * proportion to the two widths. Looked at in the middle half of the edge (at 1/4, 1/2 and 3/4 of its length;
 * where the two meet at a junction nothing can be done) and the smallest taken.
 *
 * The bake writes the same as the edge column `ml` (tools/vw/nav.py `median_limits`, the same rule); this one
 * serves the files baked before it.
 * @param {{edgeCount: number, edgeV0: Int32Array, vx: Float32Array, vz: Float32Array, vs: Float32Array,
 *   edgeLen: Float32Array, edgeLf: Uint8Array, edgeLb: Uint8Array, edgeWidth: Float32Array}} d
 * @returns {Float32Array} metres per edge, 0 = no limit
 */
export function medianLimits(d) {
  const { edgeCount: E, edgeV0, vx, vz, vs, edgeLen, edgeLf, edgeLb, edgeWidth } = d;
  const out = new Float32Array(E);
  const oneWay = (k) => (edgeLf[k] > 0) !== (edgeLb[k] > 0) && edgeWidth[k] > 0;
  // the segments of the one-way carriageways in a grid of 32 m cells
  const CELL = 32;
  let wMax = 0;
  const cells = new Map();
  for (let k = 0; k < E; k++) {
    if (!oneWay(k)) continue;
    if (edgeWidth[k] > wMax) wMax = edgeWidth[k];
    for (let v = edgeV0[k]; v < edgeV0[k + 1] - 1; v++) {
      const i0 = Math.floor(Math.min(vx[v], vx[v + 1]) / CELL);
      const i1 = Math.floor(Math.max(vx[v], vx[v + 1]) / CELL);
      const j0 = Math.floor(Math.min(vz[v], vz[v + 1]) / CELL);
      const j1 = Math.floor(Math.max(vz[v], vz[v + 1]) / CELL);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const key = j * 65536 + i;
          let list = cells.get(key);
          if (!list) cells.set(key, (list = []));
          list.push(k, v);
        }
      }
    }
  }
  for (let k = 0; k < E; k++) {
    if (!oneWay(k)) continue;
    const sign = edgeLf[k] > 0 ? 1 : -1; // travel along a -> b or against it
    const wk = edgeWidth[k];
    const reach = (wk + wMax) / 2;
    let best = Infinity;
    for (let q = 1; q <= 3; q++) {
      // the point at q / 4 of the length and the heading there
      const s = (edgeLen[k] * q) / 4;
      let v = edgeV0[k];
      const vEnd = edgeV0[k + 1] - 2;
      while (v < vEnd && vs[v + 1] < s) v++;
      const sx = vx[v + 1] - vx[v];
      const sz = vz[v + 1] - vz[v];
      const sl = Math.hypot(sx, sz);
      if (!(sl > 0)) continue;
      const t = Math.min(1, Math.max(0, (s - vs[v]) / sl));
      const px = vx[v] + sx * t;
      const pz = vz[v] + sz * t;
      const hx = (sx / sl) * sign;
      const hz = (sz / sl) * sign;
      const i0 = Math.floor((px - reach) / CELL);
      const i1 = Math.floor((px + reach) / CELL);
      const j0 = Math.floor((pz - reach) / CELL);
      const j1 = Math.floor((pz + reach) / CELL);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const list = cells.get(j * 65536 + i);
          if (!list) continue;
          for (let m = 0; m < list.length; m += 2) {
            const o = list[m];
            if (o === k) continue;
            const u = list[m + 1];
            const ox = vx[u + 1] - vx[u];
            const oz = vz[u + 1] - vz[u];
            const ol = Math.hypot(ox, oz);
            if (!(ol > 0)) continue;
            const os = edgeLf[o] > 0 ? 1 : -1;
            if (((ox * hx + oz * hz) / ol) * os > MEDIAN_COS) continue; // not the opposite direction
            // the nearest point of that segment
            let a = ((px - vx[u]) * ox + (pz - vz[u]) * oz) / (ol * ol);
            a = a < 0 ? 0 : a > 1 ? 1 : a;
            const rx = vx[u] + ox * a - px;
            const rz = vz[u] + oz * a - pz;
            if (Math.abs(rx * hx + rz * hz) > MEDIAN_ALONG) continue;
            const left = rx * hz - rz * hx; // left of the heading (+X east, +Z south)
            if (left < 0.5 || left >= (wk + edgeWidth[o]) / 2 - 0.05) continue;
            const lim = (left * wk) / (wk + edgeWidth[o]);
            if (lim < best) best = lim;
          }
        }
      }
    }
    if (best < Infinity) out[k] = best;
  }
  return out;
}

/** Classes of the paths `footLimits` looks for. */
const FOOT_CLASSES = new Set(['footway', 'path', 'pedestrian', 'steps']);
/** A path runs along a street within this cosine of its heading. */
const FOOT_COS = 0.96;
/** Room between the centre line of a footway and the lanes beside it: half of those who walk there, metres. */
const FOOT_KEEP = 0.9;

/**
 * Footways mapped inside the carriageway of the data (the width of a street is often a guess from its number of
 * lanes, and wider than the real one: the Bolsheokhtinsky bridge, the embankments): how far the lanes of a street
 * may reach to the left and to the right of its centre line a -> b, so that cars keep off those who walk there.
 * Looked at at 1/4, 1/2 and 3/4 of the length, on the same bridge or both on the ground; a side counts when the
 * path is there at two of the three (one that only crosses or meets the street is not), the smallest is taken.
 * @param {{edgeCount: number, edgeV0: Int32Array, vx: Float32Array, vz: Float32Array, vs: Float32Array,
 *   edgeLen: Float32Array, edgeLf: Uint8Array, edgeLb: Uint8Array, edgeWidth: Float32Array,
 *   edgeBridge: Uint16Array, edgeClass: Uint8Array, classes: string[]}} d
 * @returns {Float32Array} two per edge, left and right of a -> b, metres (0 = no limit)
 */
export function footLimits(d) {
  const { edgeCount: E, edgeV0, vx, vz, vs, edgeLen, edgeLf, edgeLb, edgeWidth, edgeBridge, edgeClass, classes } = d;
  const out = new Float32Array(2 * E);
  if (!classes) return out;
  const foot = classes.map((c) => FOOT_CLASSES.has(c));
  const CELL = 32;
  const cells = new Map();
  for (let k = 0; k < E; k++) {
    if (!foot[edgeClass[k]] || edgeLf[k] + edgeLb[k] > 0) continue;
    for (let v = edgeV0[k]; v < edgeV0[k + 1] - 1; v++) {
      const i0 = Math.floor(Math.min(vx[v], vx[v + 1]) / CELL);
      const i1 = Math.floor(Math.max(vx[v], vx[v + 1]) / CELL);
      const j0 = Math.floor(Math.min(vz[v], vz[v + 1]) / CELL);
      const j1 = Math.floor(Math.max(vz[v], vz[v + 1]) / CELL);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const key = j * 65536 + i;
          let list = cells.get(key);
          if (!list) cells.set(key, (list = []));
          list.push(k, v);
        }
      }
    }
  }
  if (cells.size === 0) return out;
  const near = [0, 0]; // the nearest path at the point looked at, left and right
  const best = [0, 0];
  const seen = [0, 0];
  for (let k = 0; k < E; k++) {
    const w = edgeWidth[k];
    if (edgeLf[k] + edgeLb[k] === 0 || !(w > 0)) continue;
    const reach = w / 2 + FOOT_KEEP;
    best[0] = best[1] = Infinity;
    seen[0] = seen[1] = 0;
    for (let q = 1; q <= 3; q++) {
      const s = (edgeLen[k] * q) / 4;
      let v = edgeV0[k];
      const vEnd = edgeV0[k + 1] - 2;
      while (v < vEnd && vs[v + 1] < s) v++;
      const sx = vx[v + 1] - vx[v];
      const sz = vz[v + 1] - vz[v];
      const sl = Math.hypot(sx, sz);
      if (!(sl > 0)) continue;
      const t = Math.min(1, Math.max(0, (s - vs[v]) / sl));
      const px = vx[v] + sx * t;
      const pz = vz[v] + sz * t;
      const hx = sx / sl;
      const hz = sz / sl;
      near[0] = near[1] = Infinity;
      const i0 = Math.floor((px - reach) / CELL);
      const i1 = Math.floor((px + reach) / CELL);
      const j0 = Math.floor((pz - reach) / CELL);
      const j1 = Math.floor((pz + reach) / CELL);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const list = cells.get(j * 65536 + i);
          if (!list) continue;
          for (let m = 0; m < list.length; m += 2) {
            if (edgeBridge[list[m]] !== edgeBridge[k]) continue;
            const u = list[m + 1];
            const ox = vx[u + 1] - vx[u];
            const oz = vz[u + 1] - vz[u];
            const ol = Math.hypot(ox, oz);
            if (!(ol > 0) || Math.abs(ox * hx + oz * hz) < FOOT_COS * ol) continue;
            const a = ((px - vx[u]) * ox + (pz - vz[u]) * oz) / (ol * ol);
            if (a < 0 || a > 1) continue;
            const right = -(vx[u] + ox * a - px) * hz + (vz[u] + oz * a - pz) * hx;
            const side = right < 0 ? 0 : 1;
            const dist = right < 0 ? -right : right;
            // (one along the middle belongs to another drawing of the place: no room beside it anyway)
            if (dist > 1.8 && dist < reach && dist < near[side]) near[side] = dist;
          }
        }
      }
      for (let i = 0; i < 2; i++) {
        if (near[i] === Infinity) continue;
        seen[i]++;
        if (near[i] < best[i]) best[i] = near[i];
      }
    }
    for (let i = 0; i < 2; i++) if (seen[i] >= 2) out[2 * k + i] = best[i] - FOOT_KEEP;
  }
  return out;
}

/** Half of the body of a tram and the room walkers take beside their line, metres: nearer to a track nobody strolls. */
const TRAM_CLEAR = 2.7;
/** Half of the body of a tram and a little, metres: whose line runs that near to a track walks in the tram. */
const TRAM_IN = 1.6;

/**
 * The tram beds of the avenues are nobody's pavement: a street of two one-way roads has its rails between them
 * (Sredny, Sadovaya at Sennaya, Liteyny, Novocherkassky), the data gives every side of a road with free ground
 * beside it a pavement, and people strolled between the rails with the trams going through them. The left side of
 * a one-way road whose walking line runs in the body of a tram at half of its length or more loses its pavement;
 * the way across the street by the crossings stays. Any other pavement goes when its line runs in the body of a
 * tram for most of its length (the right side of Камчатская улица), and so do the ways to walk on that do (the
 * tracks of a depot yard, mapped as driveways).
 * @param {GraphData} g street graph, changed in place (`edgeSl`, `edgeSr`, `edgeFlags`) @param {GraphData} tram
 * @returns {number} metres of pavement taken away
 */
export function clearTramBeds(g, tram) {
  if (!tram.edgeCount) return 0;
  const { edgeV0, vx, vz, edgeLen, deLanes } = g;
  const { grid } = tram;
  let gone = 0;
  /** Is there a track within `clear` (<= `TRAM_CLEAR`) of a point that runs the way (hx, hz) does? */
  const onRails = (x, z, hx, hz, clear) => {
    const i0 = Math.max(0, Math.floor((x - TRAM_CLEAR - grid.minX) / grid.cell));
    const i1 = Math.min(grid.cols - 1, Math.floor((x + TRAM_CLEAR - grid.minX) / grid.cell));
    const j0 = Math.max(0, Math.floor((z - TRAM_CLEAR - grid.minZ) / grid.cell));
    const j1 = Math.min(grid.rows - 1, Math.floor((z + TRAM_CLEAR - grid.minZ) / grid.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * grid.cols + i;
        for (let q = grid.start[c]; q < grid.start[c + 1]; q++) {
          const e = grid.items[q];
          for (let v = tram.edgeV0[e]; v < tram.edgeV0[e + 1] - 1; v++) {
            const ox = tram.vx[v + 1] - tram.vx[v];
            const oz = tram.vz[v + 1] - tram.vz[v];
            const l2 = ox * ox + oz * oz;
            if (!(l2 > 0) || Math.abs(ox * hx + oz * hz) < 0.9 * Math.sqrt(l2)) continue;
            const t = Math.min(1, Math.max(0, ((x - tram.vx[v]) * ox + (z - tram.vz[v]) * oz) / l2));
            const dx = tram.vx[v] + ox * t - x;
            const dz = tram.vz[v] + oz * t - z;
            if (dx * dx + dz * dz < clear * clear) return true;
          }
        }
      }
    }
    return false;
  };
  /** Which share of the line `off` metres to the right of `e` runs within `clear` of a track. */
  const share = (e, off, clear) => {
    let n = 0;
    let on = 0;
    for (let v = edgeV0[e]; v < edgeV0[e + 1] - 1; v++) {
      const sx = vx[v + 1] - vx[v];
      const sz = vz[v + 1] - vz[v];
      const l = Math.sqrt(sx * sx + sz * sz);
      if (!(l > 0)) continue;
      const hx = sx / l;
      const hz = sz / l;
      const m = Math.max(1, Math.round(l / 4));
      for (let k = 0; k < m; k++) {
        const s = (l * (k + 0.5)) / m;
        n += l / m;
        if (onRails(vx[v] + hx * s - hz * off, vz[v] + hz * s + hx * off, hx, hz, clear)) on += l / m;
      }
    }
    return n > 0 ? on / n : 0;
  };
  for (let e = 0; e < g.edgeCount; e++) {
    const fw = deLanes[2 * e] > 0;
    const oneWay = fw !== deLanes[2 * e + 1] > 0;
    for (let side = 0; side < 2; side++) {
      const pave = side === 0 ? g.edgeSl : g.edgeSr;
      if (pave[e] === 0) continue;
      const off = side === 0 ? -pave[e] : pave[e]; // to the right of a -> b
      const left = oneWay && fw === (side === 0); // left of the traffic
      if (left ? share(e, off, TRAM_CLEAR) < 0.5 : share(e, off, TRAM_IN) < 0.6) continue;
      pave[e] = 0;
      gone += edgeLen[e];
    }
    if (g.edgeFlags[e] & EDGE.WALK && edgeLen[e] > 6 && share(e, 0, TRAM_IN) >= 0.6) {
      g.edgeFlags[e] &= ~EDGE.WALK;
      gone += edgeLen[e];
    }
  }
  return gone;
}

/** A footway over a street of this rank or above needs a crossing (`CLASS_RANK`: tertiary). */
const CUT_RANK = 5;

/**
 * Footways that cross the carriageway of a real street and have no node there pass under it (the galleries and
 * stairs below the deck of the Bolsheokhtinsky and the Kantemirovsky bridge, passages mapped without a layer).
 * The ground of the city has one level there, the deck: people came up through the lanes with no crossing and no
 * light, and no driver expects them. They are nobody's way (`EDGE.WALK` is taken off); their ends stay.
 * @param {GraphData} g street graph, changed in place (`edgeFlags`)
 * @returns {number} edges cut
 */
export function cutUnderpasses(g) {
  const { edgeV0, vx, vz, edgeA, edgeB, edgeFlags, edgeBridge, deLanes, classRank, edgeClass, grid } = g;
  let cut = 0;
  const crossed = (f) => {
    for (let u = edgeV0[f]; u < edgeV0[f + 1] - 1; u++) {
      const ax = vx[u];
      const az = vz[u];
      const bx = vx[u + 1];
      const bz = vz[u + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - grid.minX) / grid.cell));
      const i1 = Math.min(grid.cols - 1, Math.floor((Math.max(ax, bx) - grid.minX) / grid.cell));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - grid.minZ) / grid.cell));
      const j1 = Math.min(grid.rows - 1, Math.floor((Math.max(az, bz) - grid.minZ) / grid.cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const c = j * grid.cols + i;
          for (let q = grid.start[c]; q < grid.start[c + 1]; q++) {
            const e = grid.items[q];
            if (deLanes[2 * e] + deLanes[2 * e + 1] === 0 || classRank[edgeClass[e]] < CUT_RANK) continue;
            // (one of the two on the ground and the other on a deck: a real way under or over it)
            if ((edgeBridge[e] === 0) !== (edgeBridge[f] === 0) || (edgeFlags[e] ^ edgeFlags[f]) & EDGE.TUNNEL) continue;
            if (edgeA[e] === edgeA[f] || edgeA[e] === edgeB[f] || edgeB[e] === edgeA[f] || edgeB[e] === edgeB[f]) continue;
            for (let v = edgeV0[e]; v < edgeV0[e + 1] - 1; v++) {
              const s1 = (bx - ax) * (vz[v] - az) - (bz - az) * (vx[v] - ax);
              const s2 = (bx - ax) * (vz[v + 1] - az) - (bz - az) * (vx[v + 1] - ax);
              if (s1 * s2 >= 0) continue;
              const ox = vx[v + 1] - vx[v];
              const oz = vz[v + 1] - vz[v];
              if ((ox * (az - vz[v]) - oz * (ax - vx[v])) * (ox * (bz - vz[v]) - oz * (bx - vx[v])) < 0) return true;
            }
          }
        }
      }
    }
    return false;
  };
  for (let f = 0; f < g.edgeCount; f++) {
    if (!(edgeFlags[f] & EDGE.WALK) || edgeFlags[f] & EDGE.CROSSING || deLanes[2 * f] + deLanes[2 * f + 1] > 0) continue;
    if (!crossed(f)) continue;
    edgeFlags[f] &= ~EDGE.WALK;
    cut++;
  }
  return cut;
}

/* ---------------------------------------------------------------------------------------------- signals */

/**
 * Signal controllers of the street graph: every node with SIGNAL or CROSSING_SIGNALS belongs to one controller;
 * nodes within 40 m of each other along the streets share it (the two carriageways of an avenue, the stop
 * lines mapped before a junction, the crossings around it).
 *
 * Controllers whose ways out meet within 45 m downstream (one junction drawn as several parts) are merged too,
 * and an approach that starts downstream of a node of its own controller (a link inside the junction) gets no
 * light: a car that entered on green is not stopped again inside the box.
 *
 * A controller runs a fixed cycle. Its vehicle approaches are sorted into groups: approaches that run parallel
 * or opposite to each other (bearings within 25 degrees mod 180) and whose ways straight on do not cross. A
 * group is one phase, phases follow each other separated by amber and all-red, a controller with a single
 * group gets a pedestrian phase. Group 0 is the main road (highest class, then widest); it gets the larger
 * share of the green by how far its class is above the crossing roads (`MAIN_SHARE`), the crossing phases get
 * at least 15 s each.
 *
 * Controllers on tertiary roads and above run one common cycle (`MAIN_CYCLE`), and the consecutive lights along
 * a named main street (a *corridor*: Nevsky, Sadovaya, Liteyny, the embankments...) are offset by the distance
 * along the street over the cruise speed: a green wave in the direction of travel of a one-way street, towards
 * the centre on a two-way one. Other controllers take their offset from the position along their main bearing.
 *
 * @param {GraphData} g
 * @returns {{count: number, cycle: Float32Array, offset: Float32Array, phase0: Int32Array, phases: Uint8Array,
 *   x: Float32Array, z: Float32Array, node: Int32Array, phStart: Float32Array, phGreen: Float32Array,
 *   phBearing: Float32Array, deCtl: Int32Array, deGroup: Uint8Array, deLeg: Uint8Array, deInner: Uint8Array,
 *   nodeCtl: Int32Array}}
 *   `deCtl[de]`: controller at the END node of `de` (or -1); `deGroup[de]`: phase index of the vehicle approach
 *   `de`, 255 when the lights do not apply to it; `deLeg[de]`: phase index of the leg for pedestrians crossing
 *   it, 255 when the node has no controller; `deInner[de]`: 1 for a drivable link inside a junction drawn as
 *   several nodes (from one of its nodes, or from between them, to another): it has no light of its own, a
 *   vehicle that passed the stop line of an approach drives on over it until it is out of the junction. The
 *   links of the middle count too when the lights stand at the stop lines around it and no node of it has any.
 *
 * The map often carries lights on some of the ways into a junction only (Sredny Avenue at the 8th and 9th lines:
 * the two lines have them, the avenue has none). A street that runs into the inner links of a junction without
 * passing a light of it gets one there, in the phase its direction belongs to: otherwise it would drive through
 * the green of the cross street. Driveways do not, they give way.
 */
export function buildSignals(g) {
  const { nodeCount: N, edgeCount: E, nodeX, nodeZ, nodeFlags, nodeAdj0, adj, edgeA, edgeB, edgeLen, edgeFlags, edgeClass, edgeName, edgeBridge, edgeWidth, edgeSpeed, deFlags, deDirX, deDirZ, classRank } = g;
  const D = E * 2;
  const deCtl = new Int32Array(D).fill(-1);
  const deGroup = new Uint8Array(D).fill(255);
  const deLeg = new Uint8Array(D).fill(255);
  const deInner = new Uint8Array(D);
  const innerCtl = new Int32Array(D).fill(-1); // the controller of an inner link
  const nodeCtl = new Int32Array(N).fill(-1);
  const drivable = (e) => ((deFlags[2 * e] | deFlags[2 * e + 1]) & DE.DRIVE) !== 0;
  const controlled = new Uint8Array(N);
  let any = 0;
  for (let n = 0; n < N; n++) {
    if (!(nodeFlags[n] & (NODE.SIGNAL | NODE.CROSSING_SIGNALS))) continue;
    for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
      if (drivable(adj[p] >> 1)) {
        controlled[n] = 1;
        any++;
        break;
      }
    }
  }
  const empty = {
    count: 0,
    cycle: new Float32Array(0),
    offset: new Float32Array(0),
    phase0: new Int32Array(1),
    phases: new Uint8Array(0),
    x: new Float32Array(0),
    z: new Float32Array(0),
    node: new Int32Array(0),
    phStart: new Float32Array(0),
    phGreen: new Float32Array(0),
    phBearing: new Float32Array(0),
    deCtl,
    deGroup,
    deLeg,
    deInner,
    nodeCtl,
  };
  if (!any) return empty;

  /* ---- clusters: union-find over controlled nodes that are close along the streets */
  const parent = new Int32Array(N);
  for (let n = 0; n < N; n++) parent[n] = n;
  const find = (n) => {
    while (parent[n] !== n) {
      parent[n] = parent[parent[n]];
      n = parent[n];
    }
    return n;
  };
  const seenAt = new Float32Array(N).fill(-1);
  const seenBy = new Int32Array(N).fill(-1);
  const stackN = new Int32Array(512);
  const stackD = new Float32Array(512);
  for (let n = 0; n < N; n++) {
    if (!controlled[n]) continue;
    let sp = 0;
    stackN[sp] = n;
    stackD[sp++] = CLUSTER_REACH;
    seenBy[n] = n;
    seenAt[n] = CLUSTER_REACH;
    while (sp > 0) {
      const cur = stackN[--sp];
      const left = stackD[sp];
      for (let p = nodeAdj0[cur]; p < nodeAdj0[cur + 1]; p++) {
        const o = adj[p];
        const e = o >> 1;
        if (!drivable(e) && !(edgeFlags[e] & EDGE.CROSSING)) continue;
        const rest = left - edgeLen[e];
        if (rest < 0) continue;
        const other = o & 1 ? edgeA[e] : edgeB[e];
        if (seenBy[other] === n && seenAt[other] >= rest) continue;
        seenBy[other] = n;
        seenAt[other] = rest;
        if (controlled[other]) {
          const ra = find(n);
          const rb = find(other);
          if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
        }
        if (sp < stackN.length) {
          stackN[sp] = other;
          stackD[sp++] = rest;
        }
      }
    }
  }

  /* ---- clusters whose ways out converge: forwards along the traffic, up to MERGE_REACH, never through the
     lights of another cluster; an uncontrolled junction reached from two clusters merges them */
  const legs = (n) => {
    let k = 0;
    for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) if (drivable(adj[p] >> 1)) k++;
    return k;
  };
  const reachBy = new Int32Array(N).fill(-1);
  seenBy.fill(-1);
  for (let n = 0; n < N; n++) {
    if (!controlled[n]) continue;
    const root = find(n);
    let sp = 0;
    stackN[sp] = n;
    stackD[sp++] = MERGE_REACH;
    seenBy[n] = n;
    seenAt[n] = MERGE_REACH;
    while (sp > 0) {
      const cur = stackN[--sp];
      const left = stackD[sp];
      for (let p = nodeAdj0[cur]; p < nodeAdj0[cur + 1]; p++) {
        const o = adj[p];
        if (!(deFlags[o] & DE.DRIVE)) continue;
        const e = o >> 1;
        const rest = left - edgeLen[e];
        if (rest < 0) continue;
        const other = o & 1 ? edgeA[e] : edgeB[e];
        if (seenBy[other] === n && seenAt[other] >= rest) continue;
        seenBy[other] = n;
        seenAt[other] = rest;
        if (controlled[other]) {
          if (find(other) !== find(root)) continue; // the lights of the next junction
        } else if (legs(other) >= 3) {
          const r0 = reachBy[other];
          if (r0 < 0) reachBy[other] = root;
          else {
            const ra = find(r0);
            const rb = find(root);
            if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
          }
        }
        if (sp < stackN.length) {
          stackN[sp] = other;
          stackD[sp++] = rest;
        }
      }
    }
  }

  /* ---- one controller per cluster */
  const ctlOf = new Map();
  const members = [];
  for (let n = 0; n < N; n++) {
    if (!controlled[n]) continue;
    const r = find(n);
    let c = ctlOf.get(r);
    if (c === undefined) {
      c = members.length;
      ctlOf.set(r, c);
      members.push([]);
    }
    members[c].push(n);
    nodeCtl[n] = c;
  }
  const C = members.length;
  const cycle = new Float32Array(C);
  const offset = new Float32Array(C);
  const phase0 = new Int32Array(C + 1);
  const phases = new Uint8Array(C);
  const cx = new Float32Array(C);
  const cz = new Float32Array(C);
  const cnode = new Int32Array(C);
  const phStart = [];
  const phGreen = [];
  const phBearing = [];
  const mainName = new Int32Array(C);
  const mainSpeed = new Float32Array(C);
  const mainAppr = new Array(C);
  const LOST = AMBER_S + ALL_RED_S;
  const modPi = (a) => {
    a %= Math.PI;
    return a < 0 ? a + Math.PI : a;
  };
  const diffPi = (a, b) => {
    const d = Math.abs(modPi(a) - modPi(b));
    return d > Math.PI / 2 ? Math.PI - d : d;
  };

  // the exit a vehicle takes when it goes straight on, and whether two such moves at one node cross
  const straightOf = (de) => {
    const n = de & 1 ? edgeA[de >> 1] : edgeB[de >> 1];
    const ax = -deDirX[de ^ 1];
    const az = -deDirZ[de ^ 1];
    let best = -1;
    let bestDot = -2;
    for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
      const o = adj[p];
      if (o === (de ^ 1) || !(deFlags[o] & DE.DRIVE)) continue;
      const dot = ax * deDirX[o] + az * deDirZ[o];
      if (dot > bestDot) {
        bestDot = dot;
        best = o;
      }
    }
    return best;
  };
  const legOf = (n, o) => {
    for (let p = nodeAdj0[n], i = 0; p < nodeAdj0[n + 1]; p++, i++) if (adj[p] === o) return i;
    return -1;
  };
  const crosses = (in1, out1, in2, out2) => {
    if (out1 < 0 || out2 < 0 || out1 === out2) return false; // merging is a matter of priority, not of phases
    const n = in1 & 1 ? edgeA[in1 >> 1] : edgeB[in1 >> 1];
    const M = (nodeAdj0[n + 1] - nodeAdj0[n]) * 2;
    const a = legOf(n, in1 ^ 1) * 2;
    const b = legOf(n, out1) * 2 + 1;
    const c2 = legOf(n, in2 ^ 1) * 2;
    const d = legOf(n, out2) * 2 + 1;
    const span = (b - a + M) % M;
    return (c2 - a + M) % M < span !== (d - a + M) % M < span;
  };

  // is `node` (not controlled) reached from a node of controller `c` within INTERNAL_REACH, backwards along the
  // traffic, not through other lights and not over the approach `skip` itself? Then the approach that starts
  // there is a link inside the junction
  const visit = new Int32Array(N).fill(-1);
  let stamp = 0;
  const insideOf = (node, c, skip) => {
    stamp++;
    let sp = 0;
    stackN[sp] = node;
    stackD[sp++] = INTERNAL_REACH;
    visit[node] = stamp;
    while (sp > 0) {
      const cur = stackN[--sp];
      const left = stackD[sp];
      for (let p = nodeAdj0[cur]; p < nodeAdj0[cur + 1]; p++) {
        const o = adj[p];
        const e = o >> 1;
        if (e === skip || !(deFlags[o ^ 1] & DE.DRIVE)) continue; // arrives at cur
        const rest = left - edgeLen[e];
        if (rest < 0) continue;
        const other = o & 1 ? edgeA[e] : edgeB[e];
        if (controlled[other]) {
          if (nodeCtl[other] === c) return true;
          continue;
        }
        if (visit[other] === stamp) continue;
        visit[other] = stamp;
        if (sp < stackN.length) {
          stackN[sp] = other;
          stackD[sp++] = rest;
        }
      }
    }
    return false;
  };

  /* ---- the middle of a junction whose lights stand at its edges (stop lines and crossings mapped before it, as
     on Nevsky at Sadovaya): no lights there, but the links between are inside the junction like the others.
     A node belongs to it when streams of one controller meet in it: two ways in, both from its lights */
  const fwBy = new Int32Array(N).fill(-1);
  const fwAt = new Float32Array(N);
  const middle = new Int32Array(N).fill(-1);
  const reached = [];
  for (let c = 0; c < C; c++) {
    reached.length = 0;
    let sp = 0;
    for (const n of members[c]) {
      stackN[sp] = n;
      stackD[sp++] = INTERNAL_REACH;
      fwBy[n] = c;
      fwAt[n] = INTERNAL_REACH;
    }
    while (sp > 0) {
      const cur = stackN[--sp];
      const left = stackD[sp];
      for (let p = nodeAdj0[cur]; p < nodeAdj0[cur + 1]; p++) {
        const o = adj[p];
        if (!(deFlags[o] & DE.DRIVE)) continue;
        const rest = left - edgeLen[o >> 1];
        const other = o & 1 ? edgeA[o >> 1] : edgeB[o >> 1];
        if (rest < 0 || controlled[other] || (fwBy[other] === c && fwAt[other] >= rest)) continue;
        if (fwBy[other] !== c) reached.push(other);
        fwBy[other] = c;
        fwAt[other] = rest;
        if (sp < stackN.length) {
          stackN[sp] = other;
          stackD[sp++] = rest;
        }
      }
    }
    const from = (o) => (o & 1 ? edgeB[o >> 1] : edgeA[o >> 1]);
    const inside = (n) => (controlled[n] ? nodeCtl[n] === c : fwBy[n] === c);
    for (const n of reached) {
      let ways = 0;
      let out = 0;
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
        const o = adj[p];
        if (deFlags[o] & DE.DRIVE) out++;
        if (deFlags[o ^ 1] & DE.DRIVE && inside(from(o ^ 1)) && edgeLen[o >> 1] <= INTERNAL_REACH) ways++;
      }
      if (ways >= 2 && out >= 1) middle[n] = c;
    }
    // a node on the way to the middle: a change of tags (two legs), or a fork behind the lights whose branches all
    // end in the middle (1-я линия at Университетская набережная: who stood at the end of its first piece to look
    // who comes stood across the junction)
    for (let turn = 0; turn < 2; turn++) {
      for (const n of reached) {
        if (middle[n] === c) continue;
        let inn = 0;
        let to = 0;
        let off = 0;
        for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
          const o = adj[p];
          if (deFlags[o ^ 1] & DE.DRIVE) inn += inside(from(o ^ 1)) && !(deFlags[o] & DE.DRIVE) ? 1 : 9;
          if (!(deFlags[o] & DE.DRIVE)) continue;
          const other = o & 1 ? edgeA[o >> 1] : edgeB[o >> 1];
          if (middle[other] === c && edgeLen[o >> 1] <= INTERNAL_REACH) to++;
          else off++;
        }
        if (inn === 1 && to > 0 && (off === 0 || legs(n) === 2)) middle[n] = c;
      }
    }
    for (const n of reached) {
      if (middle[n] !== c) continue;
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
        const de = adj[p] ^ 1; // arrives at n
        if (deFlags[de] & DE.DRIVE && inside(from(de)) && edgeLen[de >> 1] <= INTERNAL_REACH) {
          deInner[de] = 1;
          innerCtl[de] = c;
        }
      }
    }
  }

  // the way straight on from an approach through the junction, node by node: [in, out, in, out ...]; two such ways
  // cross when they do so at any node they share, not only where the lights of the approaches stand
  const wayThrough = (de, c) => {
    const way = [];
    let inn = de;
    for (let k = 0; k < 8; k++) {
      const n = inn & 1 ? edgeA[inn >> 1] : edgeB[inn >> 1];
      if (k > 0 && nodeCtl[n] !== c && middle[n] !== c && (controlled[n] || !insideOf(n, c, -1))) break;
      const out = straightOf(inn);
      if (out < 0) break;
      way.push(inn, out);
      if (edgeLen[out >> 1] > INTERNAL_REACH && nodeCtl[out & 1 ? edgeA[out >> 1] : edgeB[out >> 1]] !== c) break;
      inn = out;
    }
    return way;
  };
  const waysCross = (a, b) => {
    for (let i = 0; i < a.length; i += 2) {
      const n = a[i] & 1 ? edgeA[a[i] >> 1] : edgeB[a[i] >> 1];
      for (let j = 0; j < b.length; j += 2) {
        if (a[i] === b[j] || (b[j] & 1 ? edgeA[b[j] >> 1] : edgeB[b[j] >> 1]) !== n) continue;
        if (crosses(a[i], a[i + 1], b[j], b[j + 1])) return true;
      }
    }
    return false;
  };

  // ways into a junction that pass none of its lights, by controller
  const unlit = new Array(C);
  const findUnlit = () => {
    for (let de = 0; de < D; de++) {
      if (!(deFlags[de] & DE.DRIVE) || deInner[de] || classRank[edgeClass[de >> 1]] <= DRIVEWAY_RANK) continue;
      const n = de & 1 ? edgeA[de >> 1] : edgeB[de >> 1];
      const from = de & 1 ? edgeB[de >> 1] : edgeA[de >> 1];
      if (controlled[n]) continue;
      let c = -1;
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) if (adj[p] !== (de ^ 1) && innerCtl[adj[p]] >= 0) c = innerCtl[adj[p]];
      if (c < 0 || nodeCtl[from] === c || (!controlled[from] && insideOf(from, c, de >> 1))) continue;
      (unlit[c] || (unlit[c] = [])).push(de);
    }
  };
  // (the inner links at the lighted nodes are known only after every controller has been looked at)
  for (let c = 0; c < C; c++) {
    for (const n of members[c]) {
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
        const de = adj[p] ^ 1;
        const e = de >> 1;
        if (!(deFlags[de] & DE.DRIVE)) continue;
        const from = de & 1 ? edgeB[e] : edgeA[e];
        if (from !== n && (controlled[from] ? nodeCtl[from] === c : insideOf(from, c, e))) innerCtl[de] = c;
      }
    }
  }
  findUnlit();

  /**
   * Class rank of the traffic an approach brings: that of the street it goes on from without a turn. The last 37 m
   * after Благовещенский мост are mapped as part of the square, a class below the bridge, and its four lanes got the
   * green of a side street: a queue of twenty cars that hardly moved all day.
   */
  const loadRank = (de) => {
    let r = classRank[edgeClass[de >> 1]];
    if (r <= DRIVEWAY_RANK) return r;
    let at = de;
    for (let way = edgeLen[de >> 1]; way < LOAD_BACK; way += edgeLen[at >> 1]) {
      const from = at & 1 ? edgeB[at >> 1] : edgeA[at >> 1];
      let best = -1;
      let least = 0.5;
      for (let p = nodeAdj0[from]; p < nodeAdj0[from + 1]; p++) {
        const q = adj[p] ^ 1; // arrives there
        if (q === (at ^ 1) || !(deFlags[q] & DE.DRIVE)) continue;
        // (the heading at the end of `q` against the one at the start of `at`)
        const t = Math.abs(Math.atan2(deDirX[q ^ 1] * -deDirZ[at] + deDirZ[q ^ 1] * deDirX[at], -deDirX[q ^ 1] * deDirX[at] - deDirZ[q ^ 1] * deDirZ[at]));
        if (t < least) {
          least = t;
          best = q;
        }
      }
      if (best < 0) break;
      at = best;
      r = Math.max(r, classRank[edgeClass[at >> 1]]);
    }
    return r;
  };

  for (let c = 0; c < C; c++) {
    const nodes = members[c];
    let sx = 0;
    let sz = 0;
    for (const n of nodes) {
      sx += nodeX[n];
      sz += nodeZ[n];
    }
    cx[c] = sx / nodes.length;
    cz[c] = sz / nodes.length;
    cnode[c] = nodes[0];

    // approaches: directed edges arriving at a controlled node from outside the cluster
    const appr = [];
    let widest = 0;
    for (const n of nodes) {
      const f = nodeFlags[n];
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
        const out = adj[p];
        const e = out >> 1;
        if (!drivable(e)) continue;
        const de = out ^ 1; // arrives at n
        deCtl[de] = c;
        if (edgeWidth[e] > widest) widest = edgeWidth[e];
        if (!(deFlags[de] & DE.DRIVE)) continue;
        if (f & NODE.SIGNAL && f & (NODE.FORWARD | NODE.BACKWARD)) {
          if (!((de & 1) === 0 ? f & NODE.FORWARD : f & NODE.BACKWARD)) continue;
        }
        const from = de & 1 ? edgeB[e] : edgeA[e];
        if ((from !== n && nodeCtl[from] === c) || (from !== n && controlled[from] && find(from) === find(n)) || (from !== n && !controlled[from] && insideOf(from, c, e))) {
          // a link inside the junction (the last case: one that starts between its nodes)
          deInner[de] = 1;
          innerCtl[de] = c;
          continue;
        }
        appr.push({ de, rank: classRank[edgeClass[e]], load: loadRank(de), width: edgeWidth[e], lanes: g.deLanes[de], bearing: Math.atan2(-deDirX[out], deDirZ[out]), speed: edgeSpeed[e] });
      }
    }
    for (const de of unlit[c] || []) {
      const e = de >> 1;
      const out = de ^ 1;
      deCtl[de] = c;
      if (edgeWidth[e] > widest) widest = edgeWidth[e];
      appr.push({ de, rank: classRank[edgeClass[e]], load: loadRank(de), width: edgeWidth[e], lanes: g.deLanes[de], bearing: Math.atan2(-deDirX[out], deDirZ[out]), speed: edgeSpeed[e] });
    }
    // Phases: an approach joins a group only when it runs parallel (or opposite) to every member and its way
    // straight on crosses none of theirs; the main street (highest class, then the widest) seeds group 0.
    appr.sort((a, b) => b.rank - a.rank || b.width - a.width || a.de - b.de);
    const groups = [];
    for (const a of appr) {
      a.way = wayThrough(a.de, c);
      let best = -1;
      let bestD = Infinity;
      let kept = false;
      for (let k = 0; k < groups.length; k++) {
        let worst = 0;
        let clash = false;
        for (const m of groups[k].members) {
          const d = diffPi(a.bearing, m.bearing);
          if (d > worst) worst = d;
          if (waysCross(a.way, m.way)) clash = true;
        }
        if (clash && worst <= GROUP_ANGLE) kept = true;
        if (clash || worst > GROUP_ANGLE) continue;
        if (worst < bestD) {
          bestD = worst;
          best = k;
        }
      }
      // parallel to a stream it crosses further in (a slip road that swings over the avenue): with the cross
      // street, when it is in the way of nobody there, rather than a phase of its own
      if (best < 0 && kept) {
        for (let k = 1; k < groups.length; k++) {
          if (groups[k].members.some((m) => waysCross(a.way, m.way))) continue;
          const d = diffPi(a.bearing, groups[k].bearing);
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
      // a driveway gets no phase of its own out of the time of two streets: it comes out with the one it crosses
      // least, giving way to everybody (its rank is the lowest)
      if (best < 0 && a.rank <= DRIVEWAY_RANK && groups.length >= 2) {
        let fewest = Infinity;
        for (let k = groups.length - 1; k >= 1; k--) {
          const n = groups[k].members.reduce((q, m) => q + (waysCross(a.way, m.way) ? 1 : 0), 0);
          if (n < fewest) {
            fewest = n;
            best = k;
          }
        }
      }
      if (best < 0 && groups.length >= MAX_GROUPS) {
        // out of phases (never seen in real data): share the phase of the most parallel group
        for (let k = 0; k < groups.length; k++) {
          const d = diffPi(a.bearing, groups[k].bearing);
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
      if (best < 0) {
        groups.push({ bearing: modPi(a.bearing), rank: a.rank, load: a.load, speed: a.speed, members: [a] });
        best = groups.length - 1;
      } else {
        groups[best].members.push(a);
        groups[best].rank = Math.max(groups[best].rank, a.rank);
        groups[best].load = Math.max(groups[best].load, a.load);
        groups[best].speed = Math.max(groups[best].speed, a.speed);
      }
      deGroup[a.de] = best;
    }
    if (groups.length === 0) groups.push({ bearing: 0, rank: 0, load: 0, speed: 11, members: [] });

    const top = groups.reduce((m, q) => Math.max(m, q.rank), 0);
    const main = top >= MAIN_RANK;
    let cyc = main ? MAIN_CYCLE : top >= 4 ? 80 : 70;
    const n = groups.length;
    const green = new Array(n);
    if (n === 1) {
      // vehicles, then a pedestrian phase long enough to cross the widest carriageway (20 to 30 s on avenues)
      const ped = Math.max(18, Math.min(30, 8 + widest * 1.2));
      green[0] = cyc - 2 * LOST - ped;
    } else {
      if (!main) cyc += 10 * (n - 2);
      const avail = cyc - n * LOST;
      // the main road takes its share by how far its class is above the strongest crossing road, the crossing
      // phases share the rest by their classes, each at least MIN_GREEN
      let other = 0;
      let low = 99;
      for (let k = 1; k < n; k++) {
        other = Math.max(other, groups[k].load);
        low = Math.min(low, groups[k].load);
      }
      const share = MAIN_SHARE[Math.max(0, Math.min(3, groups[0].load - other))];
      // ... but people must still get across it: the crossing phases last at least the walk over its width
      const wide0 = groups[0].members.reduce((m, a) => Math.max(m, a.width), 0);
      const ped = Math.max(18, Math.min(30, 8 + wide0 * 1.2));
      green[0] = Math.min(avail * share, cyc - ped - LOST - ALL_RED_S);
      const rest = avail - green[0];
      let wsum = 0;
      const weight = new Array(n).fill(0);
      for (let k = 1; k < n; k++) wsum += weight[k] = 1 + Math.min(2, 0.5 * (groups[k].load - low));
      for (let k = 1; k < n; k++) green[k] = (rest * weight[k]) / wsum;
      // phases below the minimum take their time from the others, the main road last
      let short = 0;
      for (let k = 1; k < n; k++) if (green[k] < MIN_GREEN) short += MIN_GREEN - green[k];
      if (short > 0) {
        let spare = 0;
        for (let k = 1; k < n; k++) if (green[k] > MIN_GREEN) spare += green[k] - MIN_GREEN;
        const take = Math.min(short, spare);
        for (let k = 1; k < n; k++) {
          if (green[k] < MIN_GREEN) green[k] = MIN_GREEN;
          else if (spare > 0) green[k] -= ((green[k] - MIN_GREEN) / spare) * take;
        }
        green[0] = Math.max(MIN_GREEN, green[0] - (short - take));
      }
      // a crossing phase of the main road's own class (or one below) is no side street: with a third phase in
      // the cycle it would be left a fifth of it (the bridge at Birzhevaya Square), so it takes from the main
      // road until the two stand nearly as they would alone (`MAIN_SHARE`, `CROSS_PART`), less for fewer
      // lanes (a turning pocket)
      const lanes0 = groups[0].members.reduce((m, a) => Math.max(m, a.lanes), 1);
      let pool = green[0];
      let parts = 1;
      const part = new Array(n).fill(0);
      for (let k = 1; k < n; k++) {
        const diff = groups[0].load - groups[k].load;
        if (diff > 1) continue;
        const sh = MAIN_SHARE[Math.max(0, diff)];
        const lanesK = groups[k].members.reduce((m, a) => Math.max(m, a.lanes), 1);
        part[k] = ((1 - sh) / sh) * CROSS_PART * Math.sqrt(Math.min(1, lanesK / lanes0));
        if (green[k] >= green[0] * part[k]) part[k] = 0; // has that much already
        else {
          pool += green[k];
          parts += part[k];
        }
      }
      if (parts > 1) {
        const g0 = Math.min(green[0], pool / parts);
        for (let k = 1; k < n; k++) if (part[k] > 0) green[k] = Math.max(green[k], g0 * part[k]);
        green[0] = Math.max(MIN_GREEN, g0);
      }
      let sum = green.reduce((s, w) => s + w, 0);
      if (sum > avail && sum < avail + 4) {
        // a second or two over: off the longest, the lights along the street keep their common cycle
        const k = green.indexOf(Math.max(...green));
        const cut = Math.min(sum - avail, Math.max(0, green[k] - MIN_GREEN));
        green[k] -= cut;
        sum -= cut;
      }
      if (sum > avail + 1e-6) cyc = sum + n * LOST; // too many phases for the common cycle
      else green[0] += avail - sum;
    }
    cycle[c] = cyc;
    phase0[c] = phStart.length;
    phases[c] = n;
    let t = 0;
    for (let k = 0; k < n; k++) {
      phStart.push(t);
      phGreen.push(green[k]);
      phBearing.push(groups[k].bearing);
      t += green[k] + LOST;
    }
    // offset along the main bearing (the corridors below replace it by the distance along the street)
    const ux = Math.sin(groups[0].bearing);
    const uz = -Math.cos(groups[0].bearing);
    const wave = Math.max(8, WAVE_SPEED * (groups[0].speed || 11));
    const jitter = (hash32(nodes[0] * 31 + 7) / 4294967296 - 0.5) * 4;
    let off = ((cx[c] * ux + cz[c] * uz) / wave + jitter) % cyc;
    if (off < 0) off += cyc;
    offset[c] = off;
    // the main street of the controller: the name of the widest approach of the highest class in group 0
    let best = null;
    for (const a of groups[0].members) if (!best || a.rank > best.rank || (a.rank === best.rank && a.width > best.width)) best = a;
    mainName[c] = best ? edgeName[best.de >> 1] : 0;
    mainSpeed[c] = best ? best.speed : 0;
    mainAppr[c] = groups[0].members.map((a) => a.de);

    // pedestrians: a drivable leg of a controlled node belongs to the phase of the vehicles that arrive on it,
    // and else to the phase whose bearing is nearest (the vehicles that leave over it)
    for (const node of nodes) {
      for (let p = nodeAdj0[node]; p < nodeAdj0[node + 1]; p++) {
        const out = adj[p];
        if (!drivable(out >> 1)) continue;
        if (deGroup[out ^ 1] !== 255) {
          deLeg[out ^ 1] = deGroup[out ^ 1];
          continue;
        }
        const b = Math.atan2(deDirX[out], -deDirZ[out]);
        let best = 0;
        let bestD = Infinity;
        for (let k = 0; k < n; k++) {
          const d = diffPi(b, groups[k].bearing);
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
        deLeg[out ^ 1] = best;
      }
    }
    for (const de of unlit[c] || []) deLeg[de] = deGroup[de];
  }
  phase0[C] = phStart.length;

  const corridor = corridorOffsets(g, members, cycle, offset, cx, cz, mainName, mainSpeed, mainAppr, deGroup);
  joinCorridors(g, corridor, { cycle, offset, phase0, phStart, mainAppr, mainSpeed, nodeCtl, deCtl, deGroup });
  return {
    count: C,
    cycle,
    offset,
    phase0,
    phases,
    x: cx,
    z: cz,
    node: cnode,
    phStart: Float32Array.from(phStart),
    phGreen: Float32Array.from(phGreen),
    phBearing: Float32Array.from(phBearing),
    deCtl,
    deGroup,
    deLeg,
    deInner,
    nodeCtl,
  };
}

/**
 * Green waves: the controllers on the common cycle whose main street has one name (a corridor) are offset by the
 * distance along that street over the cruise speed. Distances come from a Dijkstra over the edges of that name
 * and the bridges that carry it, from one end of every connected piece. The wave runs in the direction of travel
 * of a one-way street and towards the centre (the origin of the city) on a two-way one.
 * @returns {Int32Array} the corridor of every controller, -1 for one that stands alone
 */
function corridorOffsets(g, members, cycle, offset, cx, cz, mainName, mainSpeed, mainAppr, deGroup) {
  const { nodeCount: N, nodeAdj0, adj, edgeA, edgeB, edgeLen, edgeName, edgeBridge, edgeClass, classRank, deFlags } = g;
  const C = members.length;
  const corridor = new Int32Array(C).fill(-1);
  let corridors = 0;
  const byName = new Map();
  for (let c = 0; c < C; c++) {
    if (cycle[c] !== MAIN_CYCLE || !mainName[c]) continue;
    let list = byName.get(mainName[c]);
    if (!list) byName.set(mainName[c], (list = []));
    list.push(c);
  }
  const dist = new Float64Array(N).fill(Infinity);
  const touched = [];
  const hn = [];
  const hd = [];
  const push = (n, d) => {
    let i = hn.length;
    hn.push(n);
    hd.push(d);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hd[p] <= d) break;
      hn[i] = hn[p];
      hd[i] = hd[p];
      i = p;
    }
    hn[i] = n;
    hd[i] = d;
  };
  const pop = () => {
    const n = hn[0];
    const ln = hn.pop();
    const ld = hd.pop();
    if (hn.length) {
      let i = 0;
      const L = hn.length;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= L) break;
        if (m + 1 < L && hd[m + 1] < hd[m]) m++;
        if (hd[m] >= ld) break;
        hn[i] = hn[m];
        hd[i] = hd[m];
        i = m;
      }
      hn[i] = ln;
      hd[i] = ld;
    }
    return n;
  };
  const along = (name, e) =>
    ((deFlags[2 * e] | deFlags[2 * e + 1]) & DE.DRIVE) !== 0 && (edgeName[e] === name || (edgeBridge[e] !== 0 && classRank[edgeClass[e]] >= MAIN_RANK));
  const dijkstra = (name, src) => {
    for (const k of touched) dist[k] = Infinity;
    touched.length = 0;
    hn.length = hd.length = 0;
    dist[src] = 0;
    touched.push(src);
    push(src, 0);
    while (hn.length) {
      const d0 = hd[0];
      const n = pop();
      if (d0 > dist[n]) continue;
      for (let p = nodeAdj0[n]; p < nodeAdj0[n + 1]; p++) {
        const o = adj[p];
        const e = o >> 1;
        if (!along(name, e)) continue;
        const other = o & 1 ? edgeA[e] : edgeB[e];
        const nd = d0 + edgeLen[e];
        if (nd < dist[other]) {
          if (dist[other] === Infinity) touched.push(other);
          dist[other] = nd;
          push(other, nd);
        }
      }
    }
  };
  const sOf = (c) => {
    let m = Infinity;
    for (const k of members[c]) if (dist[k] < m) m = dist[k];
    return m;
  };
  for (const [name, list] of byName) {
    if (list.length < 2) continue;
    // every controller starts from a node of its own on the street (a crossing light on a side street is not)
    const left = new Set();
    const seed = new Map();
    for (const c of list) {
      for (const k of members[c]) {
        let on = false;
        for (let p = nodeAdj0[k]; p < nodeAdj0[k + 1] && !on; p++) on = along(name, adj[p] >> 1);
        if (on) {
          seed.set(c, k);
          left.add(c);
          break;
        }
      }
    }
    while (left.size >= 2) {
      const first = left.values().next().value;
      dijkstra(name, seed.get(first));
      const comp = [];
      let far = first;
      let farD = -1;
      for (const c of left) {
        const d = sOf(c);
        if (d === Infinity) continue;
        comp.push(c);
        if (d > farD) {
          farD = d;
          far = c;
        }
      }
      for (const c of comp) left.delete(c);
      if (comp.length < 2) continue;
      // from the far end of the piece
      let farNode = seed.get(far);
      for (const k of members[far]) if (dist[k] < Infinity && !(dist[k] <= dist[farNode])) farNode = k;
      dijkstra(name, farNode);
      const s = comp.map(sOf);
      let sMax = 0;
      let end = far;
      comp.forEach((c, i) => {
        if (s[i] < Infinity && s[i] > sMax) {
          sMax = s[i];
          end = c;
        }
      });
      // direction: the main-street approaches vote with their direction of travel
      let vote = 0;
      let votes = 0;
      let speed = 0;
      for (const c of comp) {
        speed += mainSpeed[c];
        for (const de of mainAppr[c]) {
          const e = de >> 1;
          if (edgeName[e] !== name || deGroup[de] !== 0) continue;
          const a = de & 1 ? edgeB[e] : edgeA[e];
          const b = de & 1 ? edgeA[e] : edgeB[e];
          if (dist[a] === Infinity || dist[b] === Infinity || dist[a] === dist[b]) continue;
          vote += dist[b] > dist[a] ? 1 : -1;
          votes++;
        }
      }
      let dir;
      if (votes > 0 && Math.abs(vote) >= 0.6 * votes) dir = Math.sign(vote);
      else dir = Math.hypot(cx[far], cz[far]) >= Math.hypot(cx[end], cz[end]) ? 1 : -1;
      const v = Math.max(8, (WAVE_SPEED * speed) / comp.length);
      comp.forEach((c, i) => {
        if (s[i] === Infinity) return;
        const x = dir > 0 ? s[i] : sMax - s[i];
        offset[c] = (x / v) % MAIN_CYCLE;
        corridor[c] = corridors;
      });
      corridors++;
    }
  }
  return corridor;
}

/**
 * Lights that stand close behind one another on streets of different names (a quay that changes its name at a
 * junction, the crossing just beyond the corner): the corridors, and the lights that belong to none, are shifted as
 * a whole so that the green of the one behind comes when the traffic the one in front lets through gets there.
 * Without that the crossing 40 m past the junction of Адмиралтейская наб. turned red with the green of the junction,
 * its queue stood across the junction, and the green was lost. The closest pairs first; every piece is shifted to
 * fit one neighbour, so the waves inside the corridors stay as they are.
 */
function joinCorridors(g, corridor, sig) {
  const { nodeAdj0, adj, edgeA, edgeB, edgeLen, deFlags, deDirX, deDirZ } = g;
  const { cycle, offset, phase0, phStart, mainAppr, mainSpeed, nodeCtl, deCtl, deGroup } = sig;
  const C = corridor.length;
  const links = [];
  for (let b = 0; b < C; b++) {
    if (cycle[b] !== MAIN_CYCLE) continue;
    for (const de of mainAppr[b] || []) {
      let cur = de;
      let d = edgeLen[de >> 1];
      for (let hop = 0; hop < 12 && d < JOIN_REACH; hop++) {
        const node = cur & 1 ? edgeB[cur >> 1] : edgeA[cur >> 1];
        // the straightest way in
        let inc = -1;
        let best = 0.7;
        for (let p = nodeAdj0[node]; p < nodeAdj0[node + 1]; p++) {
          const o = adj[p];
          if (o === cur || !(deFlags[o ^ 1] & DE.DRIVE)) continue;
          const cos = -(deDirX[o] * deDirX[cur] + deDirZ[o] * deDirZ[cur]);
          if (cos > best) {
            best = cos;
            inc = o ^ 1;
          }
        }
        if (inc < 0) break;
        const a = nodeCtl[node];
        if (a >= 0 && a !== b && deCtl[inc] === a && deGroup[inc] !== 255) {
          if (cycle[a] === MAIN_CYCLE) links.push({ a, b, d, k: deGroup[inc] });
          break;
        }
        d += edgeLen[inc >> 1];
        cur = inc;
      }
    }
  }
  links.sort((p, q) => p.d - q.d || p.a - q.a || p.b - q.b);
  // the pieces that are shifted as a whole
  const piece = new Int32Array(C);
  const list = [];
  const at = new Map();
  for (let c = 0; c < C; c++) {
    const k = corridor[c];
    if (k >= 0 && at.has(k)) piece[c] = at.get(k);
    else {
      piece[c] = list.length;
      list.push([]);
      if (k >= 0) at.set(k, piece[c]);
    }
    list[piece[c]].push(c);
  }
  for (const l of links) {
    const pa = piece[l.a];
    const pb = piece[l.b];
    if (pa === pb) continue;
    const v = Math.max(8, WAVE_SPEED * (mainSpeed[l.b] || 11));
    const by = offset[l.a] + phStart[phase0[l.a] + l.k] + l.d / v - offset[l.b];
    const small = list[pb].length <= list[pa].length ? pb : pa;
    const big = small === pb ? pa : pb;
    for (const c of list[small]) {
      let o = (offset[c] + (small === pb ? by : -by)) % MAIN_CYCLE;
      if (o < 0) o += MAIN_CYCLE;
      offset[c] = o;
      piece[c] = big;
      list[big].push(c);
    }
    list[small] = [];
  }
}

/* ---------------------------------------------------------------------------------------------- squares */

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const zi = ring[i + 1];
    const zj = ring[j + 1];
    if (zi > z !== zj > z && x < ((ring[j] - ring[i]) * (z - zi)) / (zj - zi) + ring[i]) inside = !inside;
  }
  return inside;
}

function distToRing(x, z, ring) {
  let best = Infinity;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const ax = ring[j];
    const az = ring[j + 1];
    const dx = ring[i] - ax;
    const dz = ring[i + 1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Pedestrian squares in world coordinates, with their *gates*: the street-graph nodes that carry something
 * walkable and lie in the square or on its edge. A pedestrian route may walk straight from gate to gate.
 */
function buildSquares(src, g, scale, names) {
  const out = [];
  const walkNode = new Uint8Array(g.nodeCount);
  for (let e = 0; e < g.edgeCount; e++) {
    if (g.edgeFlags[e] & EDGE.WALK || g.edgeSl[e] > 0 || g.edgeSr[e] > 0) {
      walkNode[g.edgeA[e]] = 1;
      walkNode[g.edgeB[e]] = 1;
    }
  }
  for (const sq of src) {
    const poly = sq && sq.p;
    if (!Array.isArray(poly) || !poly.length || !poly[0] || poly[0].length < 6) continue;
    const rings = poly.map((r) => {
      const f = new Float32Array(r.length);
      for (let i = 0; i < r.length; i += 2) {
        f[i] = r[i] / scale;
        f[i + 1] = 0 - r[i + 1] / scale;
      }
      return f;
    });
    const outer = rings[0];
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let area = 0;
    for (let i = 0, n = outer.length, j = n - 2; i < n; j = i, i += 2) {
      minX = Math.min(minX, outer[i]);
      maxX = Math.max(maxX, outer[i]);
      minZ = Math.min(minZ, outer[i + 1]);
      maxZ = Math.max(maxZ, outer[i + 1]);
      area += outer[j] * outer[i + 1] - outer[i] * outer[j + 1];
    }
    const gates = [];
    for (let n = 0; n < g.nodeCount; n++) {
      if (!walkNode[n]) continue;
      const x = g.nodeX[n];
      const z = g.nodeZ[n];
      if (x < minX - 3 || x > maxX + 3 || z < minZ - 3 || z > maxZ + 3) continue;
      let inside = inRing(x, z, outer);
      for (let h = 1; inside && h < rings.length; h++) if (inRing(x, z, rings[h])) inside = false;
      if (inside || distToRing(x, z, outer) < 3) gates.push(n);
    }
    out.push({
      name: names[sq.n] || '',
      rings,
      bbox: [minX, minZ, maxX, maxZ],
      area: Math.abs(area) / 2,
      gates: Int32Array.from(gates),
    });
  }
  return out;
}

/* ----------------------------------------------------------------------------------------------- routes */

/**
 * Transit routes as directed-edge sequences with distances, the stops as typed arrays, and the index
 * "which routes pass this edge" for both graphs.
 */
function buildRoutes(src, streets, tram, scale, names) {
  const routes = [];
  const sRoute = [];
  const sRun = [];
  const sIndex = [];
  const sD = [];
  const sAlong = [];
  const sName = [];
  const sPX = [];
  const sPZ = [];
  const sX = [];
  const sZ = [];
  const perEdge = { streets: [], tram: [] }; // pairs (edge, route * 2 + dir)
  for (const r of src) {
    if (!r || !Array.isArray(r.runs)) continue;
    const kind = r.t === 'tram' ? 'tram' : 'streets';
    const g = kind === 'tram' ? tram : streets;
    const runs = [];
    let length = 0;
    const index = routes.length;
    for (const refs of r.runs) {
      const des = new Int32Array(refs.length);
      const cum = new Float32Array(refs.length + 1);
      let ok = true;
      for (let i = 0; i < refs.length; i++) {
        const ref = refs[i];
        const e = Math.abs(ref) - 1;
        if (!(e >= 0 && e < g.edgeCount)) {
          ok = false;
          break;
        }
        des[i] = e * 2 + (ref < 0 ? 1 : 0);
        cum[i + 1] = cum[i] + g.edgeLen[e];
        perEdge[kind].push(e, index * 2 + (ref < 0 ? 1 : 0));
      }
      if (!ok) continue;
      runs.push({ des, cum, length: cum[refs.length], start: length });
      length += cum[refs.length];
    }
    if (!runs.length) continue;
    const stop0 = sRoute.length;
    for (const s of r.stops || []) {
      const run = runs[s[0]];
      if (!run || !(s[1] >= 0 && s[1] < run.des.length)) continue;
      const de = run.des[s[1]];
      const e = de >> 1;
      const d = Math.max(0, Math.min(g.edgeLen[e], s[2] * 0.1));
      // position on the centre line
      const along = de & 1 ? g.edgeLen[e] - d : d;
      let i = g.edgeV0[e] + 1;
      const v1 = g.edgeV0[e + 1] - 1;
      while (i < v1 && g.vs[i] < along) i++;
      const seg = g.vs[i] - g.vs[i - 1];
      const t = seg > 0 ? Math.max(0, Math.min(1, (along - g.vs[i - 1]) / seg)) : 0;
      sRoute.push(index);
      sRun.push(s[0]);
      sIndex.push(s[1]);
      sD.push(d);
      sAlong.push(run.cum[s[1]] + d);
      sName.push(s[3] | 0);
      sPX.push(s[4] / scale);
      sPZ.push(0 - s[5] / scale);
      sX.push(g.vx[i - 1] + (g.vx[i] - g.vx[i - 1]) * t);
      sZ.push(g.vz[i - 1] + (g.vz[i] - g.vz[i - 1]) * t);
    }
    routes.push({
      index,
      id: r.id,
      type: r.t || 'bus',
      ref: r.ref || '',
      name: r.n || '',
      from: r.from || '',
      to: r.to || '',
      color: r.c || '',
      master: r.m || 0,
      graph: kind,
      runs,
      length,
      stop0,
      stopCount: sRoute.length - stop0,
    });
  }
  const csr = (g, pairs) => {
    const start = new Int32Array(g.edgeCount + 1);
    // drop repeats of the same (edge, route and direction)
    const seen = new Set();
    const keep = [];
    for (let i = 0; i < pairs.length; i += 2) {
      const key = pairs[i] * 65536 + pairs[i + 1];
      if (seen.has(key)) continue;
      seen.add(key);
      keep.push(pairs[i], pairs[i + 1]);
      start[pairs[i] + 1]++;
    }
    for (let e = 0; e < g.edgeCount; e++) start[e + 1] += start[e];
    const items = new Int32Array(keep.length / 2);
    const fill = new Int32Array(g.edgeCount);
    for (let i = 0; i < keep.length; i += 2) items[start[keep[i]] + fill[keep[i]]++] = keep[i + 1];
    return { start, items };
  };
  return {
    routes,
    stopRoute: Int32Array.from(sRoute),
    stopRun: Uint8Array.from(sRun),
    stopIndex: Int32Array.from(sIndex),
    stopD: Float32Array.from(sD),
    stopAlong: Float32Array.from(sAlong),
    stopName: Int32Array.from(sName),
    stopPX: Float32Array.from(sPX),
    stopPZ: Float32Array.from(sPZ),
    stopX: Float32Array.from(sX),
    stopZ: Float32Array.from(sZ),
    onStreets: csr(streets, perEdge.streets),
    onTram: csr(tram, perEdge.tram),
  };
}
