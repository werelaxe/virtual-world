/**
 * The griffins of Bank Bridge (P. Sokolov, 1826), pressed in clay: winged lionesses seated on their haunches with the
 * forelegs far out, the head on a long upright neck, the jaws open on the chain, a ruff of C-shaped curls along the
 * jaw, the tail coming up before the thigh and over the back. The gilded parts are a piece of their own (`griffinGold`):
 * the wings, the strip down the nape, the crook of the lamp with its coronet.
 *
 * Measured on photographs taken after the restoration of 2019, in units of `u` = the height to the crown / 1.5; `[z, y]`
 * are points of the side view.
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { TAU, DEG, add, sub, madd, mv, norm, cross, dot, mix, smooth } from '../../src/world/landmark/kit/beast/mesh.js';

TRUNK.sitGriffin = {
  st: [
    [0.12, -0.8, 0.04, 0.04, 0.04], [0.17, -0.73, 0.15, 0.13, 0.15], [0.3, -0.58, 0.222, 0.175, 0.23], [0.46, -0.38, 0.196, 0.155, 0.2],
    [0.6, -0.19, 0.2, 0.15, 0.225], [0.74, -0.01, 0.215, 0.165, 0.265], [0.87, 0.12, 0.212, 0.18, 0.3], [0.98, 0.19, 0.19, 0.17, 0.28],
    [1.08, 0.225, 0.165, 0.165, 0.21], [1.18, 0.235, 0.138, 0.155, 0.17], [1.29, 0.25, 0.112, 0.13, 0.12],
  ],
  head: [0.42, 0.91], pitch: 0,
};
LEGS.sitGriffin = {
  F: [[0.12, 0.95, 0.06], [0.17, 0.79, 0.32], [0.19, 0.56, 0.22], [0.185, 0.2, 0.46], [0.185, 0.09, 0.51]],
  H: [[0.17, 0.32, -0.54], [0.285, 0.44, -0.27], [0.27, 0.1, -0.57], [0.285, 0.07, -0.14]],
};
TAIL.sitGriffin = [[0.1, 0.1, -0.42], [0.2, 0.12, -0.3], [0.275, 0.26, -0.2], [0.262, 0.44, -0.2], [0.225, 0.6, -0.26], [0.12, 0.715, -0.33], [0.0, 0.725, -0.4], [-0.075, 0.68, -0.45]];
CROWN.sitGriffin = 1.5;

/** The shoulder of a griffin: one mass that flows from the leg into the neck. */
export function shoulders(C, S) {
  const u = S.u;
  for (const s of [-1, 1]) C.ell([s * 0.115 * u, 0.86 * u, 0.13 * u], [0.115 * u, 0.25 * u, 0.2 * u], { k: 0.13 * u, ax: [[1, 0, 0], [0, 0.94, 0.342], [0, -0.342, 0.94]] });
}

/** The ruff: a comb of curls from behind the ear down along the jaw to the chin. */
export function ruff(C, H, o = {}) {
  const hs = H.hs;
  const n = o.n || 15;
  const f = (x, y, z) => add(H.C, mv(H.R, [x * hs, y * hs, z * hs]));
  const drop = Math.sin((o.open || 0) * DEG);
  // the line the roots stand on: from under the ear, down behind the cheek, forward under the jaw
  const line = [[0.9, 0.36, -0.36], [0.98, -0.02, -0.26], [0.94, -0.42, -0.06], [0.82, -0.8 - 0.1 * drop, 0.26], [0.58, -1.02 - 0.5 * drop, 0.64], [0.26, -1.08 - 0.8 * drop, 0.98]];
  const at = (t) => {
    const u = Math.min(line.length - 1.0001, Math.max(0, t * (line.length - 1))), i = Math.floor(u), q = u - i;
    return [0, 1, 2].map((k) => mix(line[i][k], line[i + 1][k], q));
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = at(t), q = at(Math.min(1, t + 0.03)), r = at(Math.max(0, t - 0.03));
      const T = norm(sub(q, r));
      // out of the head, away from the face
      const out = norm([p[0], p[1] * 0.35 - 0.15, -0.25]);
      const away = norm(cross(T, out)); // along the surface, square to the line
      const back = away[2] < 0 || (Math.abs(away[2]) < 0.3 && away[1] < 0) ? away : [-away[0], -away[1], -away[2]];
      const L = (o.long || 0.62) * mix(0.75, 1, Math.sin(Math.PI * Math.min(1, t * 1.15)));
      const P = (a, b, c) => f(s * (p[0] + back[0] * a + T[0] * b + out[0] * c), p[1] + back[1] * a + T[1] * b + out[1] * c, p[2] + back[2] * a + T[2] * b + out[2] * c);
      const w = 0.085;
      // a C: stands out from the root, sweeps back and hooks towards the chin at its end
      C.chain([P(-0.06, -0.03, -0.02), P(0.14 * L, -0.07, 0.13), P(0.5 * L, -0.06, 0.15), P(0.85 * L, 0.03, 0.09), P(0.98 * L, 0.16, 0.04)], [[0, w * 0.7 * hs], [1, w * 1.05 * hs], [2, w * hs], [3, w * 0.85 * hs], [4, w * 0.35 * hs]], { k: 0.02 * hs, n: 4 });
    }
  }
}

/** The side view of a wing: the tips of the feathers from the front of the shoulder round the back to the tip, the
 * line their roots stand on, and the leading edge, as `[z, y]`. */
const WING = {
  tips: [[0.17, 0.745], [0.07, 0.695], [-0.05, 0.68], [-0.17, 0.69], [-0.29, 0.75], [-0.385, 0.87], [-0.45, 1.03], [-0.51, 1.2], [-0.555, 1.38], [-0.585, 1.57], [-0.59, 1.78], [-0.555, 2.02]],
  roots: [[0.13, 0.93], [0.1, 0.96], [0.07, 1.0], [0.04, 1.05], [0.01, 1.1], [-0.02, 1.16], [-0.055, 1.22], [-0.09, 1.29], [-0.13, 1.37], [-0.17, 1.45], [-0.215, 1.53], [-0.26, 1.6]],
  edge: [[0.14, 0.86], [0.11, 0.98], [0.04, 1.12], [-0.05, 1.29], [-0.15, 1.47], [-0.275, 1.65], [-0.42, 1.85], [-0.565, 2.045]],
};

const curveAt = (pts, t) => {
  const n = pts.length - 1, u = Math.min(n, Math.max(0, t * n)), i = Math.min(n - 1, Math.floor(u)), f = u - i;
  const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)];
  return b.map((_, q) => 0.5 * (2 * b[q] + (-a[q] + c[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * f ** 3));
};

/**
 * One feather: a smooth blade with a rib, from `a` to `b`, `w` half wide, its face along `N`; `point` (0..1) = how
 * sharply it runs out. The barbs are left out on purpose: at the scale of a wing they are finer than the triangles of
 * the baked levels, and what is left of them looks like crumpled foil.
 */
export function feather(C, a, b, w, th, N, bend, k, point = 0) {
  const d = sub(b, a), L = Math.hypot(...d), D = norm(d), X = norm(cross(N, D));
  const p = (t, off = 0) => madd(madd(madd(a, D, L * t), X, bend * L * 4 * t * (1 - t)), N, off + 0.07 * L * t * t);
  C.chain([p(0), p(0.33), p(0.66), p(0.9), p(1)], [[0, w * 0.6, th], [1, w * 0.95, th], [2, w, th * 0.95], [3, w * mix(0.94, 0.72, point), th * 0.8], [4, w * mix(0.58, 0.26, point), th * 0.5]], { x: X, k, n: 4, cap: 1 });
  C.chain([p(0.0, th * 0.8), p(0.5, th * 0.92), p(0.97, th * 0.55)], [[0, w * 0.15, th * 0.5], [1, w * 0.12, th * 0.45], [2, w * 0.05, th * 0.25]], { x: X, k: th * 0.2, n: 4 });
}

/** The gilded parts of a griffin: both wings, the strip on the nape, the crook and the coronet of the lamp. */
export function griffinGold(C, B) {
  const u = B.u;
  for (const s of [-1, 1]) {
    // the sheet of the wing: on the shoulder below, standing off and leaning outwards above; hollow like a hand
    const sheet = (z, y, lift = 0) => {
      const e = smooth(0.7, 1.95, y);
      const x = 0.212 + 0.018 * smooth(0.7, 0.9, y) + 0.012 * e + 0.05 * e * e - 0.035 * smooth(0.1, -0.5, z) * (1 - e) - 0.015 * smooth(-0.1, -0.5, z) * e;
      return [s * (x + lift) * u, y * u, z * u];
    };
    const normalAt = (z, y) => {
      const a = sheet(z + 0.02, y), b = sheet(z - 0.02, y), c = sheet(z, y + 0.02), d = sheet(z, y - 0.02);
      const n = norm(cross(sub(c, d), sub(a, b)));
      return n[0] * s < 0 ? [-n[0], -n[1], -n[2]] : n;
    };
    // the bed under the feathers, thin, so that no light comes through between them
    const mid = [0.06, 0.22, 0.38, 0.54, 0.7, 0.84];
    C.chain(mid.map((t) => {
      const a = curveAt(WING.roots, t), b = curveAt(WING.tips, t);
      return sheet(mix(a[0], b[0], 0.42), mix(a[1], b[1], 0.42));
    }), [[0, 0.085 * u, 0.016 * u], [1, 0.14 * u, 0.018 * u], [2, 0.17 * u, 0.018 * u], [3, 0.17 * u, 0.017 * u], [4, 0.13 * u, 0.015 * u], [5, 0.07 * u, 0.012 * u]], {
      x: mid.map((t) => {
        const a = curveAt(WING.roots, t), b = curveAt(WING.tips, t);
        return norm(sub(sheet(...b), sheet(...a)));
      }), n: 4,
    });
    const row = (n, f0, f1, wide, lift, th, t0 = 0, t1 = 1, inner = 0) => {
      for (let i = 0; i < n; i++) {
        const t = mix(t0, t1, i / (n - 1));
        const a = curveAt(WING.roots, t), b = curveAt(WING.tips, t);
        const q = (f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)];
        const A = q(f0), Bq = q(f1);
        const N0 = normalAt(...q((f0 + f1) / 2));
        const N = inner ? [-N0[0], -N0[1], -N0[2]] : N0;
        feather(C, sheet(...A, lift - 0.012), sheet(...Bq, lift), wide * u * mix(0.95, 1.02, t) * mix(1, 0.72, smooth(0.72, 1, t)), th * u, N, (s * (inner ? -1 : 1)) * 0.05 * smooth(0.3, 1, t), 0.0035 * u, smooth(0.35, 0.95, t));
      }
    };
    row(16, 0.15, 1, 0.068, 0, 0.0125);
    row(14, 0.02, 0.74, 0.062, 0.018, 0.012, 0, 0.97);
    row(12, -0.05, 0.5, 0.054, 0.034, 0.0115, 0, 0.9);
    row(10, -0.1, 0.29, 0.046, 0.048, 0.011, 0, 0.78);
    row(9, 0.0, 0.55, 0.066, -0.016, 0.011, 0.25, 0.95, 1);
    // the leading edge: a sheaf of three long quills that ends in the tip of the wing
    const E = WING.edge.map((p) => sheet(p[0], p[1], 0.012));
    C.chain(E, [[0, 0.012 * u, 0.012 * u], [1, 0.04 * u, 0.034 * u], [2, 0.048 * u, 0.045 * u], [4, 0.045 * u, 0.036 * u], [6, 0.03 * u, 0.022 * u], [7, 0.01 * u, 0.01 * u]], { x: WING.edge.map((p) => norm(cross(normalAt(...p), [0, 0.8, -0.6]))), k: 0.012 * u, n: 4, strands: 3, sd: 0.012 * u });
    // the second fold before it, that curls outwards at its end
    const G = [[0.165, 0.84, 0.03], [0.14, 0.96, 0.048], [0.085, 1.1, 0.06], [0.01, 1.25, 0.07], [-0.05, 1.37, 0.085], [-0.095, 1.44, 0.105]];
    C.chain(G.map((p) => sheet(...p)), [[0, 0.012 * u, 0.012 * u], [1, 0.036 * u, 0.028 * u], [2, 0.05 * u, 0.036 * u], [4, 0.036 * u, 0.028 * u], [5, 0.012 * u, 0.012 * u]], { x: G.map((p) => norm(cross(normalAt(p[0], p[1]), [0, 0.85, -0.5]))), k: 0.014 * u, n: 4, strands: 2, sd: 0.01 * u });
  }
  // the strip down the nape, from the crook to between the wings
  const P = (z, y, x = 0) => [x * u, y * u, z * u];
  C.chain([P(0.15, 1.45), P(0.085, 1.34), P(0.055, 1.2), P(0.02, 1.08), P(-0.06, 0.96)], [[0, 0.05 * u, 0.02 * u], [1, 0.06 * u, 0.03 * u], [2, 0.075 * u, 0.035 * u], [4, 0.13 * u, 0.04 * u]], { n: 5, strands: 3, sd: 0.008 * u });
  // the leaf on the crown and the crook that grows from it
  C.chain([P(0.37, 1.505), P(0.27, 1.515), P(0.15, 1.485), P(0.045, 1.55), P(-0.015, 1.68), P(0.035, 1.795), P(0.17, 1.838), P(0.25, 1.842)], [[0, 0.008 * u, 0.008 * u], [1, 0.045 * u, 0.018 * u], [2, 0.052 * u, 0.032 * u], [3, 0.034 * u, 0.03 * u], [4, 0.024 * u, 0.024 * u], [5, 0.02 * u, 0.02 * u], [7, 0.017 * u, 0.017 * u]], { n: 7, strands: 2, sd: 0.006 * u });
  // the coronet over the globe: a cap with a flared rim, beads on it, a knob
  const g = GLOBE, c = P(g.z, g.y);
  const R = g.r * u;
  C.ell([c[0], c[1] + R * 0.72, c[2]], [R * 0.95, R * 0.24, R * 0.95]);
  const ring = (y, r) => Array.from({ length: 25 }, (_, i) => [c[0] + Math.sin((i / 24) * TAU) * r, c[1] + y, c[2] + Math.cos((i / 24) * TAU) * r]);
  C.chain(ring(R * 0.66, R * 0.9), [[0, R * 0.09], [24, R * 0.09]], { x: [0, 1, 0], k: 0.004 * u, n: 1 });
  C.chain(ring(R * 0.84, R * 0.95), [[0, R * 0.055], [24, R * 0.055]], { x: [0, 1, 0], k: 0.004 * u, n: 1 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    C.ell([c[0] + Math.sin(a) * R * 0.98, c[1] + R * 0.93, c[2] + Math.cos(a) * R * 0.98], R * 0.085, { k: 0.003 * u });
  }
  C.ell([c[0], c[1] + R * 1.04, c[2]], [R * 0.16, R * 0.12, R * 0.16], { k: 0.01 * u });
  C.ell([c[0], c[1] + R * 1.2, c[2]], R * 0.09, { k: 0.01 * u });
  // hollow underneath, for the globe
  C.ell(c, R * 1.0, { cut: true, k: 0.002 * u });
  return { u };
}

/** The globe of the lamp: `[z, y]` of its middle and its radius. */
export const GLOBE = { z: 0.385, y: 1.725, r: 0.15 };

export { dot };
