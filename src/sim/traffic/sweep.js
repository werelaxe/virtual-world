/**
 * Where turning vehicles pass: nobody parks there. A van that turns out of a gateway swings its tail over the first
 * car of a row that begins right at the corner, and a car that comes down a bend of a yard cuts its inside.
 *
 * ```js
 * swept(graph, edge, pose, L, W, shiftOf)   // would a car parked at `pose` stand in the way of the traffic of `edge`?
 * ```
 * Looks at the lanes of the edge itself beside the place, and, near its ends, at every turn of the junction there with
 * the way the body makes behind the nose (the rear axle follows it, as in `TrafficSim._pose`).
 */
import { DE } from '../nav/const.js';
import { createConnection } from '../nav/graph.js';

/** The body looked after: a car in the yards, the medium truck of life.md §3.2 in the streets: length, half width. */
const CAR = { L: 4.7, hw: 0.95, rear: 3.75 };
const TRUCK = { L: 7.5, hw: 1.25, rear: 5.9 };
/** Metres of way between two poses, and how near to a node its turns matter. */
const STEP = 0.8;
const NEAR = 15;
/** What the two may brush by on paper, metres (the mirrors are folded, the driver keeps a little aside). */
const SIDE_SLACK = 0.12;

const _p = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
let _conn = null;
/** Poses of the bodies that turn at a node (x, z, hx, hz each), by graph, kind of body and node. */
const cache = new WeakMap();

function poses(g, node, body, shiftOf) {
  let maps = cache.get(g);
  if (!maps) cache.set(g, (maps = [new Map(), new Map()]));
  const map = maps[body === CAR ? 0 : 1];
  const known = map.get(node);
  if (known) return known;
  if (map.size > 4000) map.clear();
  const conn = _conn || (_conn = createConnection());
  const out = [];
  const usable = (o) => (g.deFlags[o] & DE.DRIVE) !== 0 && (g.deFlags[o] & DE.PUBLIC) !== 0;
  for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
    const from = g.adj[p] ^ 1;
    if (!usable(from) || g.carLanes(from) === 0) continue;
    for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) {
      const to = g.adj[q];
      if (to === (from ^ 1) || !usable(to) || g.carLanes(to) === 0) continue;
      const mid = g.carLanes(from) > 1 && Math.abs(g.turn(from, to)) < 0.3;
      // (straight on over a wide junction nobody leaves the lanes)
      if (mid) continue;
      const lane = g.turn(from, to) > 0 ? g.carLanes(from) - 1 : 0;
      const into = g.laneInto(from, lane, to);
      const o0 = g.laneOffset(from, lane) + shiftOf(g, from);
      const o1 = g.laneOffset(to, into) + shiftOf(g, to);
      g.connect(from, o0, to, o1, conn, 0);
      let rx = NaN;
      let rz = 0;
      const end = conn.length + Math.min(body.L + 2, g.laneEnd(to) - g.laneStart(to));
      for (let d = 0; d <= end; d += STEP) {
        if (d < conn.length) g.sampleConnection(conn, d, _p);
        else g.sample(to, g.laneStart(to) + d - conn.length, o1, _p, 0);
        if (rx !== rx) {
          rx = _p.x - _p.hx * body.rear;
          rz = _p.z - _p.hz * body.rear;
        }
        let hx = _p.x - rx;
        let hz = _p.z - rz;
        const l = Math.hypot(hx, hz) || 1;
        hx /= l;
        hz /= l;
        rx = _p.x - hx * body.rear;
        rz = _p.z - hz * body.rear;
        out.push(_p.x - (hx * body.L) / 2, _p.z - (hz * body.L) / 2, hx, hz);
      }
    }
  }
  const list = Float32Array.from(out);
  map.set(node, list);
  return list;
}

/** Do two rectangles (centre, unit heading, half length, half width) overlap? */
function meet(ax, az, ahx, ahz, al, aw, bx, bz, bhx, bhz, bl, bw) {
  const dx = bx - ax;
  const dz = bz - az;
  const c = Math.abs(ahx * bhx + ahz * bhz);
  const s = Math.abs(ahx * bhz - ahz * bhx);
  return (
    Math.abs(dx * ahx + dz * ahz) < al + bl * c + bw * s &&
    Math.abs(dz * ahx - dx * ahz) < aw + bl * s + bw * c &&
    Math.abs(dx * bhx + dz * bhz) < bl + al * c + aw * s &&
    Math.abs(dz * bhx - dx * bhz) < bw + al * s + aw * c
  );
}

/**
 * @param {import('../nav/graph.js').NavGraph} g @param {number} e the edge the car is parked on
 * @param {{x: number, z: number, hx: number, hz: number}} at its centre and unit heading
 * @param {number} s how far along the edge (a -> b) it stands, metres @param {number} L @param {number} W
 * @param {(g: Object, de: number) => number} shiftOf how far off its lane a car drives there (`yardShift`)
 */
export function swept(g, e, at, s, L, W, shiftOf) {
  const body = g.className(e) === 'service' ? CAR : TRUCK;
  const len = g.edgeLen[e];
  const hl = L / 2;
  const hw = W / 2;
  // the lanes beside it
  for (let dir = 0; dir < 2; dir++) {
    const de = 2 * e + dir;
    const n = g.carLanes(de);
    if (n === 0 || !(g.deFlags[de] & DE.PUBLIC)) continue;
    const off = g.laneOffset(de, body === CAR ? 0 : n - 1) + shiftOf(g, de);
    const here = dir === 0 ? s : len - s;
    // the body follows its nose along the lane, and on a bend it cuts the inside
    const from = Math.max(0, here - hl - 5);
    const to = Math.min(len, here + hl + body.L);
    let rx = NaN;
    let rz = 0;
    for (let sd = from; sd <= to; sd += STEP) {
      g.sample(de, sd, off, _p, 0);
      if (rx !== rx) {
        rx = _p.x - _p.hx * body.rear;
        rz = _p.z - _p.hz * body.rear;
      }
      let hx = _p.x - rx;
      let hz = _p.z - rz;
      const l = Math.hypot(hx, hz) || 1;
      hx /= l;
      hz /= l;
      rx = _p.x - hx * body.rear;
      rz = _p.z - hz * body.rear;
      if (meet(at.x, at.z, at.hx, at.hz, hl, hw - SIDE_SLACK, _p.x - (hx * body.L) / 2, _p.z - (hz * body.L) / 2, hx, hz, body.L / 2, body.hw)) return true;
    }
  }
  // the turns at the ends
  for (let k = 0; k < 2; k++) {
    if ((k === 0 ? s : len - s) > NEAR + hl) continue;
    const list = poses(g, k === 0 ? g.edgeA[e] : g.edgeB[e], body, shiftOf);
    const r = body.L / 2 + hl + 1;
    for (let i = 0; i < list.length; i += 4) {
      const dx = list[i] - at.x;
      const dz = list[i + 1] - at.z;
      if (dx * dx + dz * dz > r * r) continue;
      if (meet(at.x, at.z, at.hx, at.hz, hl, hw - SIDE_SLACK, list[i], list[i + 1], list[i + 2], list[i + 3], body.L / 2, body.hw)) return true;
    }
  }
  return false;
}
