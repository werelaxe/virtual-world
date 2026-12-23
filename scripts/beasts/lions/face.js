/**
 * The face of the marble lions of Florence and of their cousins in St Petersburg, as a field of clay. One unit = from the hair line to the chin.
 * x to the beast's left, y up (0 the chin, 1 the hair line), z forward (0.39 the tip of the nose).
 *
 * It is a man's sorrow on a lion's mask: a long flat bridge of the nose, broad as the forehead's furrow, running straight down into the leather of the
 * nose; the inner ends of the brows drawn up; big round eyes far apart, in lids; heavy pads of the upper lip that hang over the mouth.
 */
import { V, M3, sphere, ellipsoid, cone, box, tube, spline, union, add, carve } from '../../horse-tamers/lib/sdf.js';

const both = (fn) => [-1, 1].flatMap(fn), T = (p, n = 5, o) => tube(spline(p, (p.length - 1) * n), o);

/**
 * @param {{open?: number, sad?: number, eyeX?: number, eyeY?: number, eye?: number, out?: number, wide?: number, pad?: number, hang?: number, nose?: number, smile?: number, teeth?: number, brow?: number, jaw?: number, iris?: boolean}} o
 *   `open`: how far the jaw hangs, 0..1; `sad`: how far the inner ends of the brows are drawn up; `out`: how far the eyes look outwards, degrees;
 *   `wide`: of the whole face; `pad`: size of the halves of the upper lip, `hang`: how low they come; `nose`: width of its bridge; `teeth`: 0..1; `knot`: the inner ends of the brows swollen to a ball beside the root of the nose, 0..1
 */
export function face(o = {}) {
  const { open = 0.3, sad = 1, eyeX = 0.205, eyeY = 0.665, eye = 1, out = 6, wide = 1, pad = 1, hang = 0, nose = 1, smile = 0, teeth = 0.5, brow = 1, jaw = 1, iris = true, knot = 0 } = o;
  const J = open * 0.17, X = wide;
  let f = union(0.1,
    ellipsoid([0, 0.66, -0.22], [0.385 * X, 0.42, 0.42]), ellipsoid([0, 0.46, -0.04], [0.29 * X, 0.42, 0.26]),
    ...both((s) => [ellipsoid([s * 0.12 * X, 0.87, 0.045], [0.17 * X, 0.16, 0.15]), ellipsoid([s * 0.23 * X, 0.5, 0.0], [0.125 * X, 0.2, 0.17]), ellipsoid([s * 0.19 * X, 0.3, -0.13], [0.12 * X, 0.2, 0.22])]));
  // the muzzle: a block under the bridge, the pads in front of it
  f = union(0.06, f, box([0, 0.42, 0.1], [0.165 * X, 0.24, 0.2], 0.09), ellipsoid([0, 0.27, 0.11], [0.235 * X, 0.14, 0.22]));
  const P = [];
  for (const s of [-1, 1]) {
    P.push([ellipsoid([s * 0.12 * X * pad, 0.24 - hang * 0.5, 0.23], [0.135 * X * pad, 0.1 * pad, 0.142]), 0.05], [ellipsoid([s * 0.165 * X * pad, 0.195 - hang, 0.14], [0.098 * X * pad, 0.078 * pad, 0.16]), 0.06]);
    // cheek bone, and the muscle from it down to the corner of the mouth
    P.push([T([[s * 0.19 * X, 0.53, 0.13, 0.035], [s * 0.27 * X, 0.545, 0.04, 0.04], [s * 0.34 * X, 0.55, -0.1, 0.035]]), 0.1], [T([[s * 0.17 * X, 0.4, 0.18, 0.02], [s * 0.24 * X, 0.32, 0.07, 0.03], [s * 0.255 * X, 0.22, -0.03, 0.035], [s * 0.2 * X, 0.12, -0.06, 0.03]]), 0.09]);
  }
  f = add(f, P);
  // the bridge of the nose: flat, with an edge down each side, from between the brows to the leather
  const N = nose;
  f = add(f, [[tube(spline([[0, 0.86, 0.125, 0.09 * N], [0, 0.72, 0.185, 0.095 * N], [0, 0.56, 0.245, 0.102 * N], [0, 0.43, 0.3, 0.115 * N], [0, 0.35, 0.325, 0.112 * N]], 16), { flat: 0.62, up: [0, 0.42, 0.91] }), 0.045]]);
  for (const s of [-1, 1]) f = add(f, [[T([[s * 0.066 * N, 0.8, 0.18, 0.022], [s * 0.07 * N, 0.68, 0.232, 0.022], [s * 0.078 * N, 0.52, 0.285, 0.025], [s * 0.09 * N, 0.41, 0.33, 0.028]]), 0.035]]);
  // sockets, then the balls, the lids and the brows
  f = carve(f, both((s) => [[ellipsoid([s * (eyeX + 0.008), eyeY + 0.003, 0.225], [0.112 * eye, 0.07 * eye, 0.1]), 0.035], [ellipsoid([s * (eyeX - 0.075), eyeY - 0.02, 0.25], [0.028, 0.05, 0.05]), 0.04]]));
  const E = [];
  for (const s of [-1, 1]) {
    const c = [s * eyeX, eyeY, 0.095], R = M3.rotY(s * out), r = 0.092 * eye, on = (a, h, k = 1) => V.add(c, M3.apply(R, [s * r * k * Math.sin(a) * Math.cos(h), r * k * Math.sin(h), r * k * Math.cos(a) * Math.cos(h)]));
    E.push([sphere(c, r), 0.004]);
    const D = Math.PI / 180, lid = (q, w) => T(q.map(([a, h, k, m]) => [...on(a * D, h * D, k), w * m]), 6);
    E.push([lid([[-66, -14, 1.0, 0.6], [-36, 23, 1.05, 1], [-2, 35, 1.07, 1.15], [34, 27, 1.06, 1.05], [70, -4, 1.02, 0.6]], 0.021), 0.005], [lid([[-66, -14, 1.0, 0.6], [-28, -31, 1.04, 0.9], [6, -36, 1.05, 1], [40, -27, 1.05, 0.9], [70, -4, 1.02, 0.6]], 0.017), 0.006]);
    // the upper lid runs up into the brow; the brow is a soft roll, its inner end raised and swollen
    E.push([T([[s * 0.1, 0.77 + sad * 0.05, 0.19, 0.03 * brow], [s * 0.15, 0.775 + sad * 0.02, 0.185, 0.036 * brow], [s * 0.22, 0.772, 0.16, 0.034 * brow], [s * 0.3 * X, 0.735 - sad * 0.02, 0.08, 0.028 * brow], [s * 0.345 * X, 0.68 - sad * 0.03, -0.01, 0.022 * brow]]), 0.06]);
    if (knot) E.push([ellipsoid([s * 0.15, 0.8 + sad * 0.03, 0.2], [0.075 * knot, 0.09 * knot, 0.06], M3.rotZ(s * -22)), 0.035], [ellipsoid([s * 0.135, 0.71, 0.2], [0.04 * knot, 0.075, 0.05], M3.rotZ(s * -8)), 0.045]);
    E.push([ellipsoid([s * 0.215, 0.575, 0.12], [0.09, 0.035, 0.07]), 0.06]);
  }
  f = add(f, E);
  if (iris) f = carve(f, both((s) => { const R = M3.rotY(s * out), c = [s * eyeX, eyeY + 0.004, 0.095], r = 0.092 * eye, q = V.add(c, M3.apply(R, [0, 0, r])); return [[ellipsoid(q, [0.019, 0.021, 0.024], R), 0.003], [tube(Array.from({ length: 19 }, (_, i) => { const a = (i * Math.PI) / 9; return [...V.add(c, V.mul(V.norm(M3.apply(R, [0.043 * Math.cos(a), 0.044 * Math.sin(a), 0.081])), r + 0.001)), 0.0065]; })), 0.003]]; }));
  // the furrow of the forehead
  f = carve(f, [[T([[0, 0.93, 0.215, 0.012], [0, 0.85, 0.24, 0.018], [0, 0.76, 0.262, 0.012]]), 0.04], ...both((s) => [[T([[s * 0.075, 0.86, 0.235, 0.008], [s * 0.06, 0.8, 0.252, 0.012], [s * 0.07, 0.735, 0.255, 0.008]]), 0.03]])]);
  // the leather of the nose: broad wings, comma-shaped nostrils, the cleft down to the lip
  f = add(f, [[ellipsoid([0, 0.335, 0.345], [0.1 * N, 0.052, 0.056]), 0.025], ...both((s) => [[ellipsoid([s * 0.078 * N, 0.335, 0.325], [0.05 * N, 0.045, 0.056]), 0.02]]), [T([[0, 0.325, 0.375, 0.026], [0, 0.28, 0.368, 0.02], [0, 0.24, 0.35, 0.016]]), 0.02]]);
  f = carve(f, [...both((s) => [[T([[s * 0.046 * N, 0.293, 0.392, 0.012], [s * 0.066 * N, 0.297, 0.378, 0.022], [s * 0.094 * N, 0.316, 0.35, 0.018], [s * 0.116 * N, 0.345, 0.318, 0.008]]), 0.012]]), [T([[0, 0.25, 0.392, 0.006], [0, 0.2, 0.38, 0.011], [0, 0.13, 0.33, 0.014]]), 0.025]]);
  // rows of whisker spots
  if (o.spots) f = carve(f, both((s) => [0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((j) => { const y = 0.255 - i * 0.034 - hang * 0.5, x = s * (0.09 + j * 0.034) * X * pad, z = 0.225 + 0.142 * Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - 0.112 * X * pad) / (0.125 * X * pad)) ** 2 - ((y - 0.225 + hang * 0.5) / (0.112 * pad)) ** 2)); return [sphere([x, y, z + 0.003], 0.0075), 0.008]; }))));
  // the mouth: a slot under the pads that widens with the jaw, drawn back and down to its corner
  const Y = 0.125 - hang * 0.9, cy = Y + 0.055 + smile * 0.05;
  const mouth = union(0.02, ellipsoid([0, Y - J * 0.5, 0.1], [0.165 * X, 0.016 + J * 0.5, 0.215]), ...both((s) => T([[s * 0.1 * X, Y - J * 0.5, 0.2, 0.014 + J * 0.42], [s * 0.18 * X, Y + 0.01 - J * 0.35, 0.1, 0.014 + J * 0.4], [s * 0.232 * X, cy - J * 0.12, -0.03, 0.012 + J * 0.2]])));
  const low = union(0.05, ellipsoid([0, 0.045 - J * 0.95, 0.04], [0.135 * X * jaw, 0.085, 0.14]), ellipsoid([0, 0.08 - J * 0.6, -0.12], [0.19 * X * jaw, 0.12, 0.2]));
  f = union(0.03, f, low);
  f = carve(f, [[mouth, 0.014]]);
  const lip = [];
  for (const s of [-1, 1]) {
    lip.push([T([[0, 0.088 - J, 0.168, 0.018], [s * 0.07 * X, 0.09 - J, 0.147, 0.018], [s * 0.135 * X, 0.1 - J * 0.8, 0.07, 0.017], [s * 0.2 * X, cy - 0.025 - J * 0.38, 0.0, 0.015], [s * 0.225 * X, cy - 0.005 - J * 0.15, -0.04, 0.012]]), 0.02]);
    if (teeth > 0) {
      lip.push([cone([s * 0.082 * X, 0.15 - hang * 0.7, 0.215], [s * 0.078 * X, 0.105 - hang * 0.7 - teeth * 0.035 - J * 0.2, 0.22], 0.018, 0.005), 0.004], [cone([s * 0.07 * X, 0.075 - J, 0.13], [s * 0.069 * X, 0.12 - J + teeth * 0.02, 0.136], 0.017, 0.005), 0.004]);
      for (let i = 0; i < 6; i++) lip.push([ellipsoid([s * (0.012 + i * (i < 3 ? 0.019 : 0.024)) * X, 0.1 - J * (1 - i * 0.05) + (i > 3 ? 0.006 : 0), 0.153 - i * i * 0.0048], [0.0105, 0.016, 0.0105]), 0.003]);
    }
  }
  if (open > 0.12) lip.push([T([[0, 0.05 - J * 0.6, -0.1, 0.09], [0, 0.07 - J * 0.8, 0.05, 0.085], [0, 0.085 - J * 0.9, 0.105, 0.055]], 5, { flat: 0.35, up: [0, 1, 0.1] }), 0.01]);
  f = add(f, lip);
  // the chin with its tuft
  return add(f, [[ellipsoid([0, 0.025 - J, 0.125], [0.08 * jaw, 0.055, 0.055]), 0.04]]);
}

/** A round ear laid in the mane, its hollow forward and out; `s` the side, sized for a face of one unit. */
export function ear(c, s, r = 0.13) {
  const F = M3.mul(M3.rotY(s * 38), M3.rotX(-14)), at = (x, y, z) => V.add(c, M3.apply(F, [x * r, y * r, z * r]));
  let f = union(0.02, ellipsoid(at(0, 0, 0), [r, r * 1.02, r * 0.42], F), ellipsoid(at(0, -0.6, -0.1), [r * 0.8, r * 0.7, r * 0.5], F));
  return carve(f, [[ellipsoid(at(-s * 0.05, -0.08, 0.5), [r * 0.7, r * 0.74, r * 0.48], F), r * 0.12]]);
}
