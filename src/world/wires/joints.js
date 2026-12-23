/**
 * The contact wires over the drawbridges (docs/style/street.md 6.5; DOM-free, no three.js).
 *
 * A contact wire cannot run on over a joint that opens: it is anchored beside the joint on both sides, and only a
 * short bridging piece spans the gap while the leaf is down. All eight drawbridges of the city carry trolleybus or
 * tram wires. Per joint two portals stand here, a steel pole at each edge of the deck with a span wire between them
 * [E: the position; the map has none]:
 *
 * - on the solid back wall of the pivot pier, behind the pit, and on the leaf `ROOT` metres from its axis: closer to
 *   the axis the wire would swing back through the first portal when the leaf rises;
 * - near the free end of the leaf, and across the joint from it: on the other leaf, or on the pier of a single leaf.
 *
 * `leafJoints` lays them out, `jointed` cuts a wire so that one straight piece spans each joint. The shader that
 * carries things on a leaf (bridges/leafShader.js) turns the pieces on the leaf with it and leaves out a piece that
 * reaches from a leaf to something else, so the bridging pieces are gone while a leaf is up and nothing hangs in the
 * air: no state, no rebuild.
 */
import { DRAW_SPANS } from '../bridges/schedule.js';
import { DRAW_DECKS, drawLeaves, leafRest } from '../bridges/draw.js';
import { drawStyle, lampStations } from '../bridges/leaf.js';
import { SPAN_ABOVE } from './kinds.js';

/** How far beyond the end of the tail (or of the leaf) the fixed portal stands, metres. */
export const BESIDE = 1.2;
/** How far from the axis the first portal on a leaf stands, metres. */
export const ROOT = 7;
/** Height of the poles above the deck, and how far inside the edge of the deck they stand, metres. */
export const POLE_HEIGHT = 7.2;
const POLE_IN = 0.6;
/** The poles keep this far from the lamp columns of the bridge, metres. */
const LAMP_CLEAR = 1.3;

/**
 * @typedef {Object} Portal
 * @property {number} a leaf coordinate along the span, from the axis of the first leaf
 * @property {boolean} moves it stands on a leaf
 * @property {number[]} p0 @property {number[]} p1 feet of the two poles, world x, y, z (leaf down)
 */

/**
 * @typedef {Object} JointedSpan
 * @property {string} name bridge @property {number} x @property {number} z middle of the span @property {number} r reach
 * @property {number} px @property {number} pz @property {number} dx @property {number} dz axis of the first leaf
 * @property {number} hw half-width of the deck
 * @property {[number, number][]} gaps stretches along the span that one piece of wire bridges, ascending
 * @property {Portal[]} portals two per gap
 */

/**
 * The joints of every drawbridge.
 * @param {number} [curb] @param {number} [waterLevel]
 * @returns {JointedSpan[]}
 */
export function leafJoints(curb = 0.15, waterLevel = -2.6) {
  const out = [];
  for (const sp of DRAW_SPANS) {
    const leaves = drawLeaves(sp.name, curb, waterLevel);
    const deck = DRAW_DECKS[sp.name];
    if (!leaves.length || !deck) continue;
    const l = leaves[0];
    const total = l.len + (leaves[1] ? leaves[1].len : 0);
    const st = drawStyle(sp.name);
    const lamps = st.lamp ? lampStations(deck, st.lampPitch).map((s) => (s - l.s0) * l.sd) : [];
    /** The first free place from `a` on in direction `dir`. */
    const free = (a, dir) => {
      const q = lamps.find((v) => Math.abs(v - a) < LAMP_CLEAR);
      return q === undefined ? a : q + dir * LAMP_CLEAR;
    };
    const gaps = [[-l.tail - BESIDE, free(ROOT, 1)]];
    if (leaves[1]) {
      gaps.push([l.len - BESIDE, l.len + BESIDE]);
      gaps.push([free(total - ROOT, -1), total + leaves[1].tail + BESIDE]);
    } else gaps.push([l.len - BESIDE, l.len + BESIDE]);
    const c = l.hw - POLE_IN;
    const portals = gaps.flat().map((a) => {
      const foot = (k) => [l.px + l.dx * a - l.dz * k, l.py + leafRest(l, a, curb), l.pz + l.dz * a + l.dx * k];
      return { a, moves: a > 0 && a < total, p0: foot(-c), p1: foot(c) };
    });
    out.push({ name: sp.name, x: l.px + (l.dx * total) / 2, z: l.pz + (l.dz * total) / 2, r: total / 2 + 12, px: l.px, pz: l.pz, dx: l.dx, dz: l.dz, hw: l.hw, gaps, portals });
  }
  return out;
}

/** The joints whose span a line crosses. @param {{x0: number, z0: number, x1: number, z1: number}} L @param {JointedSpan[]} joints */
function crossed(L, joints) {
  return joints.filter((j) => L.x0 < j.x + j.r && L.x1 > j.x - j.r && L.z0 < j.z + j.r && L.z1 > j.z - j.r);
}

/**
 * Cut a wire at the joints: the points inside a gap go, its two ends become points, so that a single straight piece
 * bridges it.
 * @param {Float32Array} w world x, y, z per point
 * @param {{x0: number, z0: number, x1: number, z1: number}} L bounding box of the line
 * @param {JointedSpan[]} joints
 * @returns {Float32Array} `w` itself where no joint is crossed
 */
export function jointed(w, L, joints) {
  for (const j of crossed(L, joints)) {
    const n = w.length / 3;
    const at = (k) => (w[k * 3] - j.px) * j.dx + (w[k * 3 + 2] - j.pz) * j.dz;
    const off = (k) => -(w[k * 3] - j.px) * j.dz + (w[k * 3 + 2] - j.pz) * j.dx;
    const out = [];
    let cut = false;
    for (let k = 0; k < n; k++) {
      const a = at(k);
      if (Math.abs(off(k)) > j.hw || !j.gaps.some((g) => a > g[0] && a < g[1])) out.push(w[k * 3], w[k * 3 + 1], w[k * 3 + 2]);
      else cut = true;
      if (k + 1 >= n) break;
      // the ends of the gaps between this point and the next, in the order of the wire
      const b = at(k + 1);
      const ends = j.gaps.flat().filter((g) => (g - a) * (g - b) < 0);
      if (b < a) ends.reverse();
      for (const g of ends) {
        const t = (g - a) / (b - a);
        if (Math.abs(off(k) + (off(k + 1) - off(k)) * t) > j.hw) continue;
        for (let q = 0; q < 3; q++) out.push(w[k * 3 + q] + (w[k * 3 + 3 + q] - w[k * 3 + q]) * t);
        cut = true;
      }
    }
    if (cut) w = Float32Array.from(out);
  }
  return w;
}

/**
 * The span wires of the portals and their droppers, for the lines that cross them.
 * @param {JointedSpan} j
 * @param {Array<{wires: Float32Array[], x0: number, z0: number, x1: number, z1: number}>} wires jointed contact wires
 * @returns {{spans: number[][], poles: number[][]}} spans: `[x0, y0, z0, x1, y1, z1, sag, dropper]`; poles: `[x, y, z]`.
 *   Empty when no wire crosses the bridge
 */
export function portalWires(j, wires) {
  const spans = [];
  const poles = [];
  const near = wires.filter((L) => crossed(L, [j]).length);
  for (const p of j.portals) {
    // where the wires hang on this portal
    const hung = [];
    for (const L of near) {
      for (const w of L.wires) {
        for (let k = 0; k < w.length; k += 3) {
          const a = (w[k] - j.px) * j.dx + (w[k + 2] - j.pz) * j.dz;
          const c = -(w[k] - j.px) * j.dz + (w[k + 2] - j.pz) * j.dx;
          if (Math.abs(a - p.a) < 0.02 && Math.abs(c) < j.hw) hung.push([w[k], w[k + 1], w[k + 2], c]);
        }
      }
    }
    if (!hung.length) continue;
    poles.push(p.p0, p.p1);
    // from pole to pole over the wires, as the span wires of the streets hang (lamps/place.js `_station`)
    hung.sort((u, v) => u[3] - v[3]);
    const first = hung[0];
    const last = hung[hung.length - 1];
    const y = Math.max(...hung.map((h) => h[1])) + SPAN_ABOVE;
    const top = Math.min(p.p0[1] + POLE_HEIGHT - 0.25, y + 0.3);
    const wire = (a, b, share) => spans.push([...a, ...b, share * Math.hypot(b[0] - a[0], b[2] - a[2]), 0]);
    wire([p.p0[0], top, p.p0[2]], [first[0], y, first[2]], 0.015);
    if (last[3] - first[3] > 0.2) wire([first[0], y, first[2]], [last[0], y, last[2]], 0.002);
    wire([last[0], y, last[2]], [p.p1[0], top, p.p1[2]], 0.015);
    for (const h of hung) spans.push([h[0], y - 0.005, h[2], h[0], h[1] + 0.01, h[2], 0, 1]);
  }
  return { spans, poles };
}
