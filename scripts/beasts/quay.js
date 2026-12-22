/**
 * The bronze supports at the ends of the benches on the sphinx landing (University Embankment, K. Thon, 1834), pressed
 * in clay: Empire monopods, a maned lion's head and breast on a single clawed leg, with a pair of wings that sweep out
 * behind it to a point; the upper edge of the wings lies level with the crown, like an arm-rest. Russian Wikipedia calls
 * them winged lions ("griffins"). Silhouette and size are measured on a photograph of the quay taken from across the
 * Neva (head to foot 1.25 m, nose to wing tip 1.1 m, the leg 0.3 m wide up to 0.57 m); what is finer than that, the
 * feathers and the leaves on the leg, follows the pattern of such supports [E]. Units of `u`, `[z, y]` in the side view.
 */
import { sub, norm, cross, mix, smooth } from '../../src/world/landmark/kit/beast/mesh.js';
import { feather } from './griffin.js';
import { paw } from './body.js';

export function monopod(C, S) {
  const u = S.u, P = (z, y, x = 0) => [x * u, y * u, z * u];
  // the breast, swelling forward like the prow of a boat, and the leg that narrows down to the paw
  C.ell(P(0.14, 1.0), [0.2 * u, 0.26 * u, 0.22 * u], { k: 0.08 * u });
  C.chain([P(0.12, 1.1), P(0.2, 0.86), P(0.17, 0.62), P(0.08, 0.4), P(0.07, 0.22), P(0.1, 0.08)], [[0, 0.19 * u, 0.19 * u], [1, 0.185 * u, 0.19 * u], [2, 0.15 * u, 0.155 * u], [3, 0.115 * u, 0.115 * u], [4, 0.115 * u, 0.11 * u], [5, 0.13 * u, 0.12 * u]], { k: 0.07 * u, n: 6 });
  // the tendons down the shank and the hock behind it
  for (const s of [-1, 1]) C.chain([P(0.23, 0.66, s * 0.085), P(0.165, 0.42, s * 0.07), P(0.17, 0.2, s * 0.07)], [[0, 0.02 * u], [1, 0.024 * u], [2, 0.016 * u]], { k: 0.035 * u, n: 4 });
  C.ell(P(-0.03, 0.36), [0.06 * u, 0.09 * u, 0.05 * u], { k: 0.05 * u });
  const L = { u, pose: 'sit', legs: { F: { 1: [[0, 0.14 * u, 0.1 * u]] } } };
  paw(C, L, 'F', 1, { size: 1.55 });
  // the low base it was cast with
  C.box(P(0.2, -0.015), [0.24 * u, 0.035 * u, 0.33 * u], { round: 0.012 * u });

  // the leaves that wrap the leg where it leaves the breast: three in front, one on either side
  for (const [a, len, w] of [[0, 0.36, 0.085], [-0.95, 0.31, 0.075], [0.95, 0.31, 0.075], [-1.85, 0.26, 0.07], [1.85, 0.26, 0.07]]) {
    const at = (y, r) => [Math.sin(a) * r * u, y * u, (0.17 + Math.cos(a) * r - smooth(0.7, 0.4, y) * 0.05) * u];
    const x = [Math.cos(a), 0, -Math.sin(a)];
    C.chain([at(0.88, 0.17), at(0.88 - len * 0.45, 0.178), at(0.88 - len * 0.85, 0.165), at(0.88 - len, 0.2), at(0.88 - len * 0.97, 0.235)], [[0, w * 0.6 * u, 0.02 * u], [1, w * u, 0.024 * u], [2, w * 0.8 * u, 0.022 * u], [3, w * 0.5 * u, 0.02 * u], [4, w * 0.2 * u, 0.012 * u]], { x, k: 0.012 * u, n: 5, strands: 3, sd: 0.012 * u });
  }

  // the wings: nine long quills each, fanning from the breast back; the lowest is the thick leading edge
  const N = 9, TIP = -0.86, TOP = 1.47;
  const half = (z, y) => mix(0.185, 0.03, smooth(0.1, TIP - 0.05, z)) + 0.02 * smooth(1.1, 1.4, y);
  const quill = (t) => {
    const a = [mix(0.08, 0.06, t), mix(1.28, 0.74, t)], b = [mix(-0.2, TIP, t ** 0.8), TOP + 0.02 * t];
    const c = [mix(a[0], b[0], 0.52) - 0.02 * t, mix(a[1], b[1], 0.42) - 0.08 * t];
    return (f) => [0, 1].map((q) => (1 - f) ** 2 * a[q] + 2 * f * (1 - f) * c[q] + f * f * b[q]);
  };
  // one body of metal between the two wings
  const mid = quill(0.55);
  C.chain([0.02, 0.35, 0.7, 0.95].map((f) => P(...mid(f))), [[0, 0.15 * u, 0.2 * u], [1, 0.115 * u, 0.2 * u], [2, 0.07 * u, 0.12 * u], [3, 0.028 * u, 0.045 * u]], { k: 0.03 * u, n: 6, cap: 0.5 });
  for (const s of [-1, 1]) {
    const sheet = ([z, y], lift = 0) => [s * (half(z, y) + lift) * u, y * u, z * u];
    const face = ([z, y]) => {
      const n = norm(cross(sub(sheet([z, y + 0.02]), sheet([z, y - 0.02])), sub(sheet([z + 0.02, y]), sheet([z - 0.02, y]))));
      return n[0] * s < 0 ? [-n[0], -n[1], -n[2]] : n;
    };
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), q = quill(t), lead = i === N - 1, w = mix(0.038, 0.05, t);
      const f = [0, 0.25, 0.5, 0.75, 1], pts = f.map((v) => q(v));
      C.chain(pts.map((p, j) => sheet(p, lead ? 0.006 : -0.004 * j * 0.5)), [[0, w * 0.8 * u, (lead ? 0.04 : 0.018) * u], [2, w * 1.05 * u, (lead ? 0.036 : 0.018) * u], [3, w * u, (lead ? 0.028 : 0.016) * u], [4, w * 0.5 * u, 0.013 * u]], {
        x: pts.map((p, j) => norm(cross(face(p), norm(sub(sheet(pts[Math.min(4, j + 1)]), sheet(pts[Math.max(0, j - 1)])))))),
        k: 0.004 * u, n: 5,
      });
    }
    // the coverts, two rows of short broad feathers on the quills
    for (const [n, f0, len, lift, wide] of [[7, 0.2, 0.3, 0.02, 0.056], [6, 0.02, 0.27, 0.034, 0.056]]) {
      for (let i = 0; i < n; i++) {
        const t = mix(0.1, 0.93, i / (n - 1)), q = quill(t), A = q(f0), B = q(f0 + len * mix(1.25, 0.85, t));
        feather(C, sheet(A, lift - 0.016), sheet(B, lift), wide * u, 0.014 * u, face(A), 0, 0.004 * u, 0.25);
      }
    }
  }
}
