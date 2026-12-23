/**
 * The marble ground a statue stands on: a slab with its corners cut, worn and chipped, its top rising like earth to the feet,
 * and the name cut in its front face.
 */
import { cone, sphere, ellipsoid, union, carve, displace, noise3, hash } from '../../horse-tamers/lib/sdf.js';

const O = Array.from({ length: 15 }, (_, i) => [0.45 + 0.45 * Math.cos(i / 14 * 2 * Math.PI), 0.5 + 0.5 * Math.sin(i / 14 * 2 * Math.PI)]);
/** Roman capitals as strokes in a box 0.9 wide and 1 high. */
const LETTERS = {
  A: [[[0, 0], [0.45, 1], [0.9, 0]], [[0.17, 0.36], [0.73, 0.36]]], C: [O.slice(2, 13)], E: [[[0.7, 0], [0, 0], [0, 1], [0.7, 1]], [[0, 0.52], [0.55, 0.52]]], G: [[...O.slice(2, 12), [0.86, 0.12], [0.86, 0.42], [0.6, 0.42]]], H: [[[0.05, 0], [0.05, 1]], [[0.8, 0], [0.8, 1]], [[0.05, 0.52], [0.8, 0.52]]], I: [[[0.4, 0], [0.4, 1]]],
  M: [[[0, 0], [0.12, 1], [0.45, 0.2], [0.78, 1], [0.9, 0]]], N: [[[0.05, 0], [0.05, 1], [0.8, 0], [0.8, 1]]], O: [O], P: [[[0.05, 0], [0.05, 1], [0.5, 1], [0.72, 0.93], [0.8, 0.75], [0.72, 0.57], [0.5, 0.5], [0.05, 0.5]]],
  R: [[[0.05, 0], [0.05, 1], [0.5, 1], [0.72, 0.93], [0.8, 0.75], [0.72, 0.57], [0.5, 0.5], [0.05, 0.5]], [[0.4, 0.5], [0.85, 0]]],
  S: [[[0.72, 0.84], [0.5, 1], [0.25, 0.97], [0.12, 0.78], [0.25, 0.58], [0.55, 0.45], [0.72, 0.26], [0.6, 0.05], [0.32, 0], [0.08, 0.16]]], T: [[[0.05, 1], [0.85, 1]], [[0.45, 1], [0.45, 0]]], İ: [[[0.4, 0], [0.4, 1.22]], [[0.24, 0], [0.56, 0]], [[0.26, 1.22], [0.54, 1.22]], [[0.39, 1.46], [0.41, 1.46]]], V: [[[0, 1], [0.45, 0], [0.9, 1]]],
};

/** Cutters of a name on a vertical face at z, `h` high, from x0 to x1. */
export function inscription(text, x0, x1, y0, z, h, depth = 0.0021) {
  const step = (x1 - x0) / text.length, w = Math.min(h * 0.72, step * 0.78), cuts = [];
  [...text].forEach((ch, i) => { for (const s of LETTERS[ch] || []) for (let k = 0; k + 1 < s.length; k++) cuts.push(cone([x0 + i * step + s[k][0] * w, y0 + s[k][1] * h, z], [x0 + i * step + s[k + 1][0] * w, y0 + s[k + 1][1] * h, z], depth, depth)); });
  return union(0, ...cuts);
}

/**
 * @param {{half: number[], cut?: number, h?: number, top?: (x: number, z: number) => number, name?: any[], seed?: number}} o
 *   `half` extents in x and z, `cut` how much of each corner is taken off, `h` height of the edge, `top` how much the ground
 *   rises over it, `name` arguments of `inscription`
 */
export function slab({ half: [a, b], cut = 0, h = 0.1, top = () => 0, name = null, seed = 100 }) {
  const c = (a + b - cut) * Math.SQRT1_2, round = 0.005;
  const f = (x, y, z) => {
    const ax = Math.abs(x), az = Math.abs(z), side = Math.max(ax - a, az - b, cut ? (ax + az) * Math.SQRT1_2 - c : -1);
    const t = (y - h - top(x, z)) * 0.86, u = Math.max(side, t, -y), q = side > -round && t > -round ? Math.hypot(side + round, t + round) - round : u;
    return u > q ? u : q;
  };
  f.b = [-a, 0, -b, a, h + 0.12, b]; f.slack = 0;
  const worn = displace(f, (x, y, z) => 0.0011 * noise3(x * 14, y * 14, z * 14) + 0.0003 * noise3(x * 90, y * 90, z * 90), 0.002, 0.012), chips = [];
  for (let i = 0; i < 30; i++) {
    const s = i % 4, t = (hash(i, seed + 1) * 2 - 1), up = hash(i, seed + 2) > 0.45, r = 0.004 + 0.008 * hash(i, seed + 3) ** 2, p = s === 0 ? [t * (a - cut), b] : s === 1 ? [a, t * (b - cut)] : s === 2 ? [t * (a - cut), -b] : [-a, t * (b - cut)];
    chips.push([ellipsoid([p[0] * 1.012, up ? h + top(...p) + r * 0.35 : -r * 0.2, p[1] * 1.012], [r * (0.8 + hash(i, seed + 4)), r * 0.75, r * (0.8 + hash(i, seed + 5))]), 0.002]);
  }
  return carve(worn, [...chips, ...(name ? [[inscription(...name), 0.0008]] : [])]);
}

/** A root or a hem that runs over the edge ends on the pedestal like the slab: nothing of `f` reaches below y = 0. */
export function grounded(f) {
  const g = (x, y, z) => { const d = f(x, y, z); return d > -y ? d : -y; };
  g.b = f.b && [f.b[0], Math.max(0, f.b[1]), ...f.b.slice(2)]; g.slack = f.slack;
  return g;
}

/** Pebbly earth: a bed of low lumps, to hide where a root or a hem meets the slab. */
export function clods(list) { return union(0.012, ...list.map(([x, y, z, r]) => ellipsoid([x, y, z], [r, r * 0.6, r])), sphere([list[0][0], list[0][1], list[0][2]], 0.004)); }
