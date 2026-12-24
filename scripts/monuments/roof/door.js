/**
 * The bronze doors of St Isaac's (I. Vitali, 1841-1846), 5 x 9.6 m, made after Ghiberti's: two leaves, each with a relief of several figures above,
 * a saint standing free in a niche in the middle, a relief below, heads that look out of round frames at the corners, rosettes between.
 * Metres; the plane of the leaves is z = 0. The scenes are of the kind, not copied from a photograph.
 */
import { union, add, carve, move, scale, box, ellipsoid, torus, sphere, limb, side, intersect, cone, V, M3, D } from '../lib/roof.js';
import { saint } from '../lib/saint.js';
import { marks } from '../../chariots/lib/keep.js';
import { ARM, lance } from './pediments.js';

const W = 2.44, H = 9.56, DEEP = 0.42, both2 = (R, L) => ({ R, L });
function figure({ x, y, z = 0.05, s, yaw = 0, ...o }) {
  const n = marks.length, { f } = saint({ sleeve: 0.8, ...o });
  for (const m of marks.slice(n)) { const c = V.add(M3.apply(M3.rotY(yaw), V.mul(m.c, s)), [x, y, z / DEEP]); m.c = [c[0], c[1], c[2] * DEEP]; m.r *= s; }
  const g = move(scale(f, s), M3.rotY(yaw), [x, y, z / DEEP]), q = (a, b, c) => g(a, b, c / DEEP) * DEEP; q.b = [g.b[0], g.b[1], g.b[2] * DEEP, g.b[3], g.b[4], g.b[5] * DEEP]; q.slack = g.slack || 0;
  return q;
}
const LOOK = {
  man: { hair: 'curls', beard: 0.09, mantle: 'L', arms: ARM.breast }, old: { hair: 'bald', beard: 0.14, mantle: 'R', arms: ARM.bless }, woman: { female: true, hair: 'veil', mantle: 'R', arms: ARM.pray }, give: { hair: 'curls', mantle: 'L', noFall: true, arms: ARM.give },
  soldier: { dress: 'armour', hair: 'helmet', mantle: 'none', cape: true, arms: ARM.spear, props: [lance(-0.36, 2.1)] }, kneel: { pose: 'kneel', hair: 'curls', mantle: 'L', noFall: true, hem: 0.12, arms: ARM.pray }, bow: { pose: 'bow', female: true, hair: 'veil', mantle: 'R', noFall: true, hem: 0.1, up: [0, 0.8, 0.6], arms: ARM.give },
  bishop: { hair: 'mitre', beard: 0.15, mantle: 'none', cape: true, capeLow: 0.05, low: 0.05, arms: ARM.bless }, angel: { female: true, hair: 'long', mantle: 'none', sash: 'L', arms: ARM.point },
};
/** A scene in a frame `w` x `h` whose lower left corner is (x, y): figures `[look, x, yaw, size]`, walls and trees behind. */
function scene(x, y, w, h, rows, seed) {
  const list = rows.map(([look, u, yaw, s = 1], i) => figure({ pose: 'stand', ...LOOK[look], x: x + w * (0.5 + u), y: y + 0.1, z: 0.0 + 0.05 * (i % 2), s: h * 0.45 * s, yaw, seed: seed + i }));
  const back = [box([x + w * 0.2, y + h * 0.42, 0], [w * 0.09, h * 0.42, 0.05], 0.01), box([x + w * 0.2, y + h * 0.84, 0], [w * 0.13, h * 0.03, 0.07], 0.01), box([x + w * 0.83, y + h * 0.36, 0], [w * 0.1, h * 0.36, 0.05], 0.01), limb([[x + w * 0.62, y + h * 0.3, 0.02, 0.03], [x + w * 0.6, y + h * 0.75, 0.02, 0.025]]), ...[0, 1, 2, 3, 4].map((i) => ellipsoid([x + w * (0.6 + 0.09 * Math.cos(i * 1.4)), y + h * (0.8 + 0.07 * Math.sin(i * 1.4)), 0.02], [w * 0.09, h * 0.07, 0.05]))];
  const clip = box([x + w / 2, y + h / 2, 0.2], [w / 2, h / 2, 0.4], 0.0);
  return intersect(union(0.008, ...list, ...back, box([x + w / 2, y + 0.05, 0.05], [w / 2, 0.06, 0.12], 0.02)), clip);
}
/** One leaf, its middle at x = 0 and its foot at y = 0. */
function leaf(up, low, who, seed) {
  const w = W - 0.44, x = -w / 2, P = [[0.95, 2.05], [3.35, 3.15], [6.85, 2.05]];
  let plate = box([0, H / 2, -0.02], [W / 2 - 0.02, H / 2, 0.1], 0.01);
  for (const [y, h] of P) plate = carve(plate, [[box([0, y + h / 2, 0.16], [w / 2, h / 2, 0.16], 0.01), 0.01]]);
  const rim = P.map(([y, h]) => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => box([a * (w / 2 + 0.03), y + h / 2 + b * (h / 2 + 0.03), 0.085], [a ? 0.028 : w / 2 + 0.05, b ? 0.028 : h / 2 + 0.05, 0.03], 0.01))).flat();
  // the niche: two pilasters and an arch, the saint on a bracket
  const [ny, nh] = P[1], arch = [...[-1, 1].map((q) => box([q * w * 0.36, ny + nh * 0.4, 0.03], [0.07, nh * 0.4, 0.07], 0.01)), limb(Array.from({ length: 13 }, (_, i) => { const a = i * 15 * D; return [Math.cos(a) * w * 0.36, ny + nh * 0.78 + Math.sin(a) * w * 0.24, 0.03, 0.055]; })), box([0, ny + 0.07, 0.1], [w * 0.4, 0.07, 0.14], 0.02)];
  const heads = [[-1, 3.18], [1, 3.18], [-1, 6.68], [1, 6.68]].map(([q, y]) => union(0.01, torus([q * (W / 2 - 0.36), y, 0.08], 0.13, 0.026, M3.rotX(90)), ellipsoid([q * (W / 2 - 0.36), y + 0.01, 0.13], [0.062, 0.085, 0.09]), ellipsoid([q * (W / 2 - 0.36), y - 0.09, 0.1], [0.1, 0.05, 0.06])));
  const rosettes = [[0, 3.18], [0, 6.68], [0, 0.62], [-0.7, 0.62], [0.7, 0.62], [0, 9.2], [-0.7, 9.2], [0.7, 9.2]].map(([a, y]) => union(0.008, sphere([a, y, 0.1], 0.045), ...[0, 1, 2, 3, 4, 5].map((i) => ellipsoid([a + 0.085 * Math.cos(i * 60 * D), y + 0.085 * Math.sin(i * 60 * D), 0.085], [0.05, 0.03, 0.025], M3.rotZ(i * 60)))));
  return union(0.004, plate, ...rim, ...arch, ...heads, ...rosettes, scene(x, P[2][0], w, P[2][1], up, seed), scene(x, P[0][0], w, P[0][1], low, seed + 20), figure({ x: 0, y: ny + 0.14, z: 0.1, s: 1.36, pose: 'stand', seed: seed + 40, ...LOOK[who] }));
}
export async function build() {
  const shift = (f, x) => move(f, M3.rotY(0), [x, 0, 0]), n = marks.length;
  const left = leaf([['kneel', -0.26, 60], ['bishop', 0.02, -10, 1.04], ['woman', 0.24, -40], ['man', 0.38, -30, 0.96]], [['soldier', -0.36, 30], ['give', -0.14, 40], ['bow', 0.14, -60], ['old', 0.34, -40, 1.02]], 'bishop', 1);
  for (const m of marks.slice(n)) m.c[0] -= W / 2 + 0.02;
  const k = marks.length;
  const right = leaf([['man', -0.36, 30, 0.96], ['angel', -0.1, 20, 1.04], ['kneel', 0.18, -60], ['woman', 0.36, -40]], [['old', -0.34, 40], ['woman', -0.12, 20], ['kneel', 0.14, -50], ['soldier', 0.36, -30, 1.02]], 'soldier', 60);
  for (const m of marks.slice(k)) m.c[0] += W / 2 + 0.02;
  return union(0.004, shift(left, -W / 2 - 0.02), shift(right, W / 2 + 0.02), box([0, H / 2, 0.06], [0.07, H / 2, 0.07], 0.02), box([-0.3, 5.0, 0.12], [0.03, 0.2, 0.05], 0.02));
}
void [add, side, cone];
