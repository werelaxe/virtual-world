/** Harness in bronze: the headstall with its bit, and reins. */
import { V, M3, union, torus } from './sdf.js';
import { strapOn } from './drape.js';
import { cord } from './horse.js';

/**
 * Cheek straps from the corners of the mouth over the poll, a ring at each end of the bit.
 * @param {object} h the horse @param {{nose?: boolean, brow?: boolean, w?: number}} [o] with a nose band, a brow band
 * @returns {{field: Function, ring: {L: number[], R: number[]}}}
 */
export function headstall(h, { nose = false, brow = false, w = 0.042, ringY = -0.17 } = {}) {
  const W = h.head.W, H = h.head.field, s = h.head.s, parts = [], ring = {};
  for (const [q, d] of [['L', 1], ['R', -1]]) {
    ring[q] = W([0.066 * d, ringY, 0.44]);
    parts.push(strapOn([W([0.052 * d, ringY + 0.005, 0.425]), W([0.075 * d, -0.13, 0.32]), W([0.095 * d, -0.095, 0.2]), W([0.09 * d, -0.055, 0.08]), W([0.07 * d, -0.01, -0.02]), W([0.035 * d, 0.045, -0.055])], { w: w * s, t: 0.016, body: H, lift: 0.003 }));
    parts.push(torus(ring[q], 0.03 * s, 0.0075 * s, M3.mul(h.head.R, M3.rotZ(90))));
    if (nose) parts.push(strapOn([W([0.0, 0.045, 0.3]), W([0.045 * d, 0.02, 0.31]), W([0.08 * d, -0.05, 0.32]), W([0.08 * d, -0.13, 0.32]), W([0.05 * d, -0.2, 0.31]), W([0.0, -0.24, 0.3])], { w: w * s, t: 0.016, body: H, lift: 0.003 }));
    if (brow) parts.push(strapOn([W([0.0, 0.07, 0.03]), W([0.05 * d, 0.05, 0.03]), W([0.09 * d, -0.02, 0.03])], { w: w * s, t: 0.016, body: H, lift: 0.003 }));
  }
  parts.push(strapOn([W([0.035, 0.045, -0.055]), W([0, 0.055, -0.06]), W([-0.035, 0.045, -0.055])], { w: w * s, t: 0.016, up: [0, 1, 0] }));
  parts.push(cord([[...W([0.066, ringY + 0.005, 0.44]), 0.011], [...W([0, -0.14, 0.45]), 0.011], [...W([-0.066, ringY + 0.005, 0.44]), 0.011]], 6));
  return { field: union(0.003, ...parts), ring };
}

/** A twisted rope: two or three strands round a line of [x, y, z, r]. */
export function rope(line, { turns = 10, strands = 2 } = {}) {
  const n = line.length - 1, out = [];
  let up = [0, 1, 0.01];
  const fr = line.map((p, i) => { const t = V.norm(V.sub(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)])); up = V.norm(V.mad(up, t, -V.dot(up, t))); return [up, V.cross(up, t)]; });
  for (let k = 0; k < strands; k++) out.push(cord(line.map((p, i) => { const a = (i / n * turns + k / strands) * Math.PI * 2, r = p[3]; return [...V.add(p.slice(0, 3), V.add(V.mul(fr[i][0], Math.cos(a) * r * 0.5), V.mul(fr[i][1], Math.sin(a) * r * 0.5))), r * 0.62]; }), n * 2));
  return union(0.002, ...out);
}
