/**
 * The twenty-nine seated lions of the fence of the Bezborodko dacha (Sverdlovskaya embankment, 40), 1780s: the seat and the
 * ears, read off photographs of the fence (Wikimedia Commons, "29 lions 1", "Дача Безбородко, ограда02", "Дача
 * Кушелева-Безбородко (2004-07-31), ограда, 05"). Units of the tables: `u`, two thirds of the height of the lion (185 pixels on
 * the second lion of the first photograph, which shows it square to the flank).
 *
 * A plain, soft model under many coats of paint: the forelegs stand straight as posts, the back runs in one line from the
 * mane to the rump, the muzzle is long, square and closed, the mane falls in broad waving strands from the parting over the brow
 * to the shoulders, the ears are great open bowls, and the tail comes round the left haunch and over the hind paw.
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { headFrame } from './face.js';

TRUNK.sitFence = {
  st: [
    [0.12, -0.61, 0.04, 0.04, 0.04], [0.17, -0.56, 0.15, 0.14, 0.15], [0.31, -0.45, 0.215, 0.185, 0.25], [0.48, -0.29, 0.2, 0.165, 0.22],
    [0.63, -0.13, 0.2, 0.16, 0.25], [0.77, 0.01, 0.21, 0.17, 0.29], [0.89, 0.11, 0.21, 0.19, 0.31], [0.99, 0.18, 0.185, 0.18, 0.29],
    [1.07, 0.22, 0.16, 0.17, 0.23], [1.14, 0.26, 0.15, 0.16, 0.19], [1.2, 0.3, 0.14, 0.14, 0.15],
  ],
  head: [0.3, 0.9], pitch: 0,
};
LEGS.sitFence = {
  F: [[0.12, 0.93, 0.12], [0.17, 0.76, 0.31], [0.175, 0.55, 0.255], [0.17, 0.2, 0.33], [0.17, 0.09, 0.37]],
  H: [[0.17, 0.3, -0.4], [0.28, 0.37, -0.09], [0.27, 0.1, -0.4], [0.275, 0.07, -0.09]],
};
TAIL.sitFence = [[0, 0.1, -0.6], [0.13, 0.06, -0.655], [0.31, 0.055, -0.57], [0.41, 0.055, -0.38], [0.42, 0.09, -0.2], [0.405, 0.18, -0.08], [0.395, 0.17, 0.02], [0.42, 0.07, 0.06], [0.45, 0.04, 0.12]];
CROWN.sitFence = 1.5;

/** What the common face lacks: the upper lip hangs over a chin that lies back, with a tuft of hair under it. */
export function fenceChin(C, H, long = 1) {
  const { hs, at, ax } = headFrame(H);
  const z = (v) => 0.6 + (v - 0.6) * long;
  C.ell(at(0, -0.93, z(1.66)), [0.6 * hs, 0.27 * hs, 0.27 * hs], { ax, k: 0.1 * hs, cut: true });
  // the hair lies close behind the cheek: no hollow is left open there
  for (const s of [-1, 1]) C.ell(at(s * 0.98, -0.2, -0.02), [0.34 * hs, 0.5 * hs, 0.42 * hs], { ax, k: 0.12 * hs });
  for (const [x, l] of [[-0.14, 0.16], [0.14, 0.2], [0, 0.26]]) C.chain([at(x, -0.96, z(0.98)), at(x * 1.3, -1.1, z(1.0)), at(x * 0.9, -1.06 - l, z(0.9))], [[0, 0.13 * hs], [1, 0.12 * hs], [2, 0.05 * hs]], { k: 0.08 * hs, n: 3 });
}

/** The ears: thick bowls open to the front and the side, high on the head, clear of the hair (press them last). */
export function bowlEars(C, H) {
  const { hs, at, ax } = headFrame(H);
  const dir = (v) => [0, 1, 2].map((q) => ax[0][q] * v[0] + ax[1][q] * v[1] + ax[2][q] * v[2]);
  for (const s of [-1, 1]) {
    const N0 = [s * 0.86, 0.12, 0.5], U0 = [s * -0.1, 0.97, -0.05];
    const l = Math.hypot(...N0), n = N0.map((v) => v / l), d = U0[0] * n[0] + U0[1] * n[1] + U0[2] * n[2];
    const u0 = U0.map((v, i) => v - d * n[i]), m = Math.hypot(...u0);
    const N = dir(n), U = dir(u0.map((v) => v / m)), X = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]];
    const o = at(s * 1.42, 0.7, -0.36);
    const p = (a, b, e) => o.map((v, i) => v + hs * (X[i] * a + U[i] * b + N[i] * e));
    C.ell(p(0, 0, -0.12), [0.43 * hs, 0.47 * hs, 0.3 * hs], { ax: [X, U, N], k: 0.09 * hs });
    C.ell(p(0, -0.02, 0.16), [0.29 * hs, 0.33 * hs, 0.27 * hs], { ax: [X, U, N], k: 0.06 * hs, cut: true });
  }
}
