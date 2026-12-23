/**
 * The cast-iron lions of the Mikhailovsky Palace (the Russian Museum), St Petersburg foundry, 1824 (the plinth says so:
 * «Издѣліе С.-Петербургск. К. завода 1824 года»): the stance and the ears, read off two photographs that show the pair
 * square to the flank (Wikimedia Commons, "Musée russe - statue (1)" and "(2)"). Units of the tables: `u`, the height of
 * the back over the shoulders (262 pixels on the first photograph).
 *
 * - `standCast`: the walk of the Medici lions: the hind leg under the raised paw stands far back, the other one steps
 *   under the belly; the head hangs in front of the breast below the line of the back; the tail falls behind the hock
 *   and comes back along the plinth between the hind feet.
 * - `castEars`: the ears, which these lions show clear of the mane.
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { headFrame } from './face.js';

TRUNK.standCast = {
  st: [
    [0.86, -0.56, 0.04, 0.04, 0.04], [0.84, -0.5, 0.135, 0.12, 0.16], [0.81, -0.32, 0.195, 0.2, 0.23], [0.815, -0.09, 0.18, 0.2, 0.225],
    [0.79, 0.09, 0.19, 0.2, 0.25], [0.765, 0.25, 0.205, 0.215, 0.29], [0.755, 0.4, 0.2, 0.225, 0.33], [0.765, 0.55, 0.18, 0.21, 0.34],
    [0.79, 0.67, 0.165, 0.2, 0.28], [0.81, 0.78, 0.15, 0.17, 0.2], [0.82, 0.88, 0.14, 0.15, 0.16],
  ],
  head: [0.2, 0.93], pitch: 20,
};
LEGS.standCast = {
  F: [[0.12, 0.88, 0.36], [0.185, 0.68, 0.55], [0.185, 0.45, 0.36], [0.18, 0.19, 0.44], [0.18, 0.085, 0.465]],
  Fball: [[0.12, 0.88, 0.4], [0.19, 0.68, 0.58], [0.19, 0.49, 0.52], [0.19, 0.335, 0.78], [0.19, 0.29, 0.86]],
  ball: [0.19, 0.05, 0.83, 0.187],
  // the hind leg of the other side steps under the belly, the one under the raised paw stands far back
  H: [[0.13, 0.84, -0.3], [0.19, 0.53, -0.08], [0.18, 0.21, -0.22], [0.18, 0.085, 0.0]],
  Hball: [[0.13, 0.84, -0.36], [0.2, 0.55, -0.29], [0.185, 0.35, -0.67], [0.185, 0.09, -0.68]],
};
TAIL.standCast = [[0, 0.9, -0.52], [0, 0.8, -0.63], [0, 0.65, -0.71], [0, 0.46, -0.745], [0.0, 0.28, -0.69], [0.02, 0.13, -0.52], [0.03, 0.06, -0.33], [0.04, 0.045, -0.24]];
CROWN.standCast = 1.2;

/** The round ears of the cast lion, a shell open to the front and the side, standing free of the locks (press them last). */
export function castEars(C, H) {
  const { hs, at, ax } = headFrame(H);
  for (const s of [-1, 1]) {
    const c = [s * 1.42, 0.74, -0.42], n = [s * 0.55, 0.08, 0.83], up = [s * 0.35, 0.92, -0.18];
    const dir = (v) => [0, 1, 2].map((q) => ax[0][q] * v[0] + ax[1][q] * v[1] + ax[2][q] * v[2]);
    const nl = Math.hypot(...n), N = dir(n.map((v) => v / nl));
    const d = up[0] * n[0] / nl + up[1] * n[1] / nl + up[2] * n[2] / nl;
    const u0 = up.map((v, i) => v - d * n[i] / nl), ul = Math.hypot(...u0), U = dir(u0.map((v) => v / ul));
    const X = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]];
    const p = (a, b, e) => { const b0 = at(...c); return b0.map((v, i) => v + hs * (X[i] * a + U[i] * b + N[i] * e)); };
    C.ell(p(0, 0, -0.04), [0.33 * hs, 0.36 * hs, 0.15 * hs], { ax: [X, U, N], k: 0.05 * hs });
    C.ell(p(-0.12 * s, -0.24, -0.1), [0.3 * hs, 0.3 * hs, 0.22 * hs], { ax: [X, U, N], k: 0.1 * hs });
    C.ell(p(0.0, 0.02, 0.12), [0.22 * hs, 0.26 * hs, 0.14 * hs], { ax: [X, U, N], k: 0.05 * hs, cut: true });
  }
}
