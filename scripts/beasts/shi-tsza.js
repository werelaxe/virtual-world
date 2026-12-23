/**
 * The Manchurian guardian lions of Petrovskaya Embankment (Shi-Tsza, Jilin, 1906) as a field of clay (lib of
 * scripts/horse-tamers), read off photographs of both sides and of the front.
 *
 * What makes them these lions: an upright, narrow, hunched beast, 1.3 times as high as its slab is long; the back one convex
 * line from the head to the tail; a breast like a barrel; forelegs like columns; the head a good third of the height, a box
 * with a dome, ears like two flat leaves laid over it like a cap from the brows to the nape; the mouth a smooth dark cave with a
 * thick lip and one tongue standing in it, no teeth; three rows of flat whorls behind the cheeks; a collar with a bell and two
 * half-round pendants, flames, scales and wavy lines in low relief; the tail a flame that hugs the back and runs down over the
 * edge of the slab; all of it coarse grey granite with worn edges.
 *
 *   node scripts/chariots/cast.mjs ../../beasts/shi-tsza --part=male --png=<file> --cell=0.012 --views=90,40,0
 *   node scripts/beasts/shi-tsza-bake.mjs            both, into src/cities/spb/landmarks/beasts/
 *
 * Worked in units of the slab's length, then brought to metres (`SLAB`): x across, y up from the top of the slab, z forward.
 */
import { V, M3, sphere, ellipsoid, cone, box, tube, spline, plane, union, add, carve, intersect, displace, scale, castRay, noise3, hash } from '../horse-tamers/lib/sdf.js';

export const SLAB = 1.16;
const D = Math.PI / 180, two = (fn) => [-1, 1].flatMap(fn);
const T = (pts, n = 5, o) => tube(spline(pts, (pts.length - 1) * n), o);

/** A flat whorl of hair on the surface at `c`, looking along `n`: a low dome with a spiral cut into it. */
function whorl(c, n, R, h = R * 0.5, hand = 1, turns = 2.6, at = 0) {
  const z = V.norm(n), x = V.norm(V.cross(Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z)), y = V.cross(z, x), F = M3.fromAxes(x, y, z), e = ellipsoid(c, [R, R, h], F), a = R * 0.058;
  const f = (X, Y, Z) => {
    const d = e(X, Y, Z);
    if (d > a * 2) return d - a;
    const u = V.sub([X, Y, Z], c), p = V.dot(u, x), q = V.dot(u, y), r = Math.hypot(p, q) / R;
    return d + a * Math.cos(2 * Math.PI * (r * turns - (hand * Math.atan2(q, p)) / (2 * Math.PI) + at)) * Math.min(1, r * 5);
  };
  f.b = e.b.map((v, i) => v + (i < 3 ? -a : a)); f.slack = a * 2;
  return f;
}

function head() {
  // the skull and the block of the face; the forehead falls back from the brows, the crown is flat
  const base = union(0.06,
    ellipsoid([0, 1.1, 0.15], [0.205, 0.215, 0.235]), ellipsoid([0, 1.15, 0.27], [0.175, 0.15, 0.17]), box([0, 1.03, 0.365], [0.165, 0.085, 0.165], 0.07),
    ...two((s) => [ellipsoid([s * 0.15, 0.96, 0.21], [0.075, 0.13, 0.13]), ellipsoid([s * 0.1, 1.0, 0.44], [0.085, 0.06, 0.085])]), ellipsoid([0, 0.88, 0.16], [0.2, 0.16, 0.2]));
  // the lower jaw, a broad shovel, and the swirl of a beard under it
  const jaw = union(0.03, box([0, 0.835, 0.36], [0.145, 0.045, 0.155], 0.04), ellipsoid([0, 0.8, 0.3], [0.15, 0.07, 0.16]));
  let f = union(0.05, base, jaw);
  // the cave of the mouth: an arch, higher in the middle of each side, the front of the lip hanging over it
  f = carve(f, [[ellipsoid([0, 0.915, 0.45], [0.3, 0.052, 0.185]), 0.012], [ellipsoid([0, 0.93, 0.36], [0.135, 0.075, 0.17]), 0.02], ...two((s) => [[ellipsoid([s * 0.15, 0.935, 0.41], [0.09, 0.062, 0.1], M3.rotX(-12)), 0.015]])]);
  // the throat fills the middle: no light comes through from side to side
  const parts = [[box([0, 0.925, 0.29], [0.07, 0.08, 0.165], 0.03), 0.02]];
  for (const s of [-1, 1]) {
    // the lips: one roll from the middle of the front round to the corner and back along the jaw
    parts.push([T([[0, 0.962, 0.528, 0.02], [s * 0.075, 0.968, 0.518, 0.021], [s * 0.148, 0.99, 0.45, 0.02], [s * 0.178, 0.985, 0.36, 0.018], [s * 0.178, 0.94, 0.285, 0.017], [s * 0.172, 0.89, 0.29, 0.016], [s * 0.155, 0.872, 0.38, 0.018], [s * 0.115, 0.873, 0.48, 0.02], [s * 0.05, 0.875, 0.512, 0.02], [0, 0.876, 0.515, 0.02]], 6), 0.02]);
    // the fold over the lip, from the wing of the nose to the cheek
    parts.push([T([[s * 0.09, 1.045, 0.5, 0.016], [s * 0.155, 1.05, 0.43, 0.022], [s * 0.19, 1.02, 0.34, 0.02], [s * 0.198, 0.96, 0.27, 0.014]]), 0.025]);
    // the nose: low and broad with two balls for wings
    parts.push([ellipsoid([s * 0.052, 1.066, 0.532], [0.044, 0.04, 0.042]), 0.02]);
    // the eye: a ball in thick lids under the brow
    parts.push([sphere([s * 0.098, 1.158, 0.4], 0.042), 0.008]);
    parts.push([T([[s * 0.048, 1.145, 0.435, 0.008], [s * 0.075, 1.19, 0.442, 0.014], [s * 0.115, 1.2, 0.425, 0.015], [s * 0.15, 1.165, 0.385, 0.01]]), 0.012], [T([[s * 0.05, 1.14, 0.437, 0.008], [s * 0.085, 1.115, 0.445, 0.012], [s * 0.125, 1.12, 0.42, 0.012], [s * 0.15, 1.155, 0.385, 0.008]]), 0.012]);
    // the brow: a cloud, two rolls, the outer end wound up
    parts.push([T([[s * 0.022, 1.195, 0.452, 0.02], [s * 0.06, 1.228, 0.44, 0.03], [s * 0.115, 1.24, 0.405, 0.03], [s * 0.165, 1.205, 0.35, 0.022]]), 0.02]);
    parts.push([whorl([s * 0.178, 1.135, 0.345], [s * 0.8, 0.1, 0.55], 0.047, 0.024, s, 2), 0.01]);
    // the leaf of the ear: broad, flat, from the brow over the dome down to the curls of the nape, a rib along it
    const n = V.norm([s * 0.8, 0.6, -0.12]), L = V.norm([s * 0.2, -0.52, -1]), F = M3.fromAxes(V.norm(V.cross(L, n)), n, V.norm(V.cross(V.cross(L, n), n)));
    parts.push([ellipsoid([s * 0.138, 1.195, 0.12], [0.1, 0.034, 0.215], F), 0.012]);
    parts.push([T([[s * 0.085, 1.27, 0.3, 0.018], [s * 0.125, 1.262, 0.19, 0.022], [s * 0.168, 1.205, 0.06, 0.018], [s * 0.19, 1.12, -0.05, 0.01]], 6, { flat: 0.6, up: n }), 0.012]);
  }
  parts.push([ellipsoid([0, 1.085, 0.515], [0.05, 0.05, 0.055]), 0.03], [T([[0, 1.2, 0.43, 0.034], [0, 1.15, 0.45, 0.032], [0, 1.1, 0.49, 0.034]]), 0.04], [ellipsoid([0, 1.215, 0.435], [0.03, 0.03, 0.03]), 0.015]);
  // the tongue: broad at its root, the tip standing up behind the lower lip
  parts.push([T([[0, 0.87, 0.26, 0.05], [0, 0.882, 0.38, 0.055], [0, 0.89, 0.46, 0.05], [0, 0.935, 0.492, 0.034], [0, 0.968, 0.49, 0.012]], 6, { flat: 0.55, up: [0, 0.8, -0.6] }), 0.012]);
  // the beard: two whorls under the lip and a tuft on the breast
  for (const s of [-1, 1]) parts.push([whorl([s * 0.06, 0.825, 0.495], [s * 0.35, -0.2, 1], 0.052, 0.026, s, 2), 0.012], [whorl([s * 0.135, 0.815, 0.4], [s * 1, -0.25, 0.4], 0.055, 0.028, -s, 2), 0.012]);
  f = add(f, parts);
  f = carve(f, [...two((s) => [[ellipsoid([s * 0.05, 1.05, 0.572], [0.016, 0.014, 0.02]), 0.006], [sphere([s * 0.108, 1.158, 0.446], 0.014), 0.004]]), ...two((s) => [0, 1, 2].map((i) => [T([[s * 0.035, 1.115 + 0.024 * i, 0.505 - 0.02 * i, 0.007], [s * 0.095, 1.1 + 0.02 * i, 0.478 - 0.012 * i, 0.005]]), 0.01]))]);
  // the whorls of the mane: rows from behind the cheek round the nape; every one touches its neighbours
  const curls = [];
  const rows = [[1.075, 74, 0.068, 5], [0.965, 66, 0.07, 5], [0.855, 60, 0.068, 5], [0.765, 78, 0.058, 5]];
  rows.forEach(([y, a0, R, m], r) => {
    for (const s of [-1, 1]) for (let i = 0; i < m; i++) {
      const a = (a0 + (r % 2) * 9 + i * (174 - a0) / (m - 0.65)) * D * s, dir = [Math.sin(a), 0.05, Math.cos(a)], o = V.add([0, y, 0.13], V.mul(dir, 0.7)), t = castRay(f, o, V.mul(dir, -1), 1.2);
      const q = V.mad(o, dir, -(t ?? 0.46)), lift = 0.004;
      curls.push([whorl(V.mad(q, dir, lift), V.norm([dir[0], 0.12, dir[2]]), R, R * 0.52, s * (i % 2 ? 1 : 1), 2.7, hash(r, i, 3)), 0.006]);
    }
  });
  return add(f, curls);
}

/** A paw with four round toes, each with its two joints; `yaw` of the foot. */
function paw(c, w, h, l, yaw = 0) {
  const R = M3.rotY(yaw), at = (x, y, z) => V.add(c, M3.apply(R, [x * w, y * h, z * l])), parts = [];
  const f = ellipsoid(at(0, 0.05, -0.15), [w * 0.95, h * 1.0, l * 0.9], R);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.5, q = 1 - 0.12 * Math.abs(i - 1.5); parts.push([ellipsoid(at(x, 0.2, 0.42 * q), [w * 0.3, h * 0.8, l * 0.42], R), 0.008], [ellipsoid(at(x, -0.28, 0.84 * q), [w * 0.29, h * 0.62, l * 0.34], R), 0.006]); }
  return add(f, parts);
}

export function build({ part = 'male' } = {}) {
  const male = part === 'male', b = male ? -1 : 1;
  // the trunk: haunches, the hunched back, the barrel of the breast, the thick neck
  let f = union(0.12, ellipsoid([0, 0.2, -0.24], [0.21, 0.22, 0.23]), ellipsoid([0, 0.42, -0.13], [0.225, 0.26, 0.235]), ellipsoid([0, 0.585, 0.2], [0.235, 0.225, 0.315]), ellipsoid([0, 0.5, 0.26], [0.19, 0.18, 0.225]), ellipsoid([0, 0.61, -0.035], [0.2, 0.21, 0.25]), ellipsoid([0, 0.82, 0.16], [0.18, 0.16, 0.21]));
  const S = [];
  // the foreleg that stands: a column
  const o = -b;
  S.push([union(0.05, cone([o * 0.165, 0.56, 0.17], [o * 0.195, 0.33, 0.27], 0.135, 0.1), cone([o * 0.195, 0.33, 0.27], [o * 0.195, 0.1, 0.35], 0.1, 0.078)), 0.06], [paw([o * 0.2, 0.066, 0.385], 0.098, 0.068, 0.105, o * 4), 0.02]);
  // the lifted one: the elbow out, the paw flat on the ball
  S.push([union(0.05, cone([b * 0.165, 0.56, 0.15], [b * 0.215, 0.37, 0.2], 0.135, 0.095), cone([b * 0.215, 0.37, 0.2], [b * 0.225, 0.275, 0.34], 0.095, 0.075)), 0.06], [paw([b * 0.23, 0.245, 0.385], 0.098, 0.062, 0.105, b * 4), 0.02]);
  for (const s of [-1, 1]) {
    // the haunch, a disc that stands off the body; the hind foot beside the forelegs
    S.push([ellipsoid([s * 0.185, 0.27, -0.17], [0.085, 0.25, 0.205], M3.rotX(12)), 0.025], [cone([s * 0.215, 0.1, -0.33], [s * 0.225, 0.085, -0.08], 0.1, 0.07), 0.03], [paw([s * 0.232, 0.062, -0.035], 0.08, 0.062, 0.1, s * 3), 0.015]);
  }
  f = add(f, S);

  // the relief on the skin: found by a ray from the side (or from in front) on to the body
  const skin = f, on = (p, dir) => { const oo = V.mad(p, dir, 0.9), t = castRay(skin, oo, V.mul(dir, -1), 1.6); return V.mad(oo, dir, -(t ?? 0.9)); };
  const R = [], side = (s, y, z) => on([0, y, z], [s, 0, 0]), ring = (y, a, back = 0.13) => on([0, y, back], [Math.sin(a * D), 0, Math.cos(a * D)]);
  const line = (P, w, n = 5) => R.push([T(P.map((p, i) => [...p, w * (P.length > 2 && (i === 0 || i === P.length - 1) ? 0.55 : 1)]), n), 0.006]);
  for (const s of [-1, 1]) {
    // scales on the haunch, inside its notched rim
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const y = 0.24 + i * 0.046, z = -0.27 + j * 0.05 + (i % 2) * 0.025; if (Math.hypot((y - 0.355) / 0.13, (z + 0.165) / 0.13) > 1) continue; const p = side(s, y, z); R.push([ellipsoid(V.mad(p, [s, 0, 0], -0.0105), [0.018, 0.027, 0.029]), 0.004]); }
    const rim = Array.from({ length: 23 }, (_, i) => { const a = (200 - i * 10.5) * D; return side(s, 0.275 + 0.2 * Math.sin(a), -0.165 + 0.165 * Math.cos(a) + 0.03 * Math.sin(a)); });
    rim.forEach((p, i) => { if (i) line([rim[i - 1], p], 0.0085, 2); if (i % 1 === 0) R.push([ellipsoid(V.mad(p, [s, 0, 0], 0.002), [0.01, 0.007, 0.014]), 0.003]); });
    // the fringe down the back of the foreleg
    const leg = s === o ? [[0.6, 0.03], [0.48, 0.07], [0.36, 0.17], [0.24, 0.23], [0.14, 0.275]] : [[0.6, 0.02], [0.5, 0.05], [0.4, 0.1], [0.32, 0.16], [0.28, 0.24]];
    const fr = spline(leg.map(([y, z]) => side(s, y, z)), 26);
    line(fr.filter((_, i) => i % 5 === 0), 0.014); fr.forEach((p) => R.push([ellipsoid([p[0] + s * 0.004, p[1] - 0.006, p[2] - 0.012], [0.01, 0.0075, 0.018], M3.rotX(-40)), 0.003]));
    // flames on the shoulder, the flank and the back: tongues drawn with a wavy double line
    const flame = (y, z, dir, len, w) => { const c = Math.cos(dir * D), q = Math.sin(dir * D), at = (t, v) => side(s, y + q * len * t + c * v, z - c * len * t + q * v), wave = (t) => 0.02 * Math.sin(t * 7); for (const e of [-1, 1]) line([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => at(t, wave(t) + e * w * (1 - t) ** 0.7 * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t + 0.25))))), 0.0075); line([0.05, 0.3, 0.55, 0.78].map((t) => at(t, wave(t))), 0.006); };
    flame(0.67, 0.2, 14, 0.26, 0.032); flame(0.57, 0.02, -4, 0.22, 0.028); flame(0.76, 0.04, -14, 0.22, 0.026); flame(0.49, -0.12, 20, 0.16, 0.022); flame(0.65, -0.1, -24, 0.17, 0.022);
    // small leaves on the shoulder before the fringe
    for (const [y, z, d] of [[0.7, 0.24, 30], [0.66, 0.3, 14], [0.61, 0.23, 40], [0.56, 0.31, 20], [0.52, 0.24, 48], [0.47, 0.29, 30]]) { const c = Math.cos(d * D), q = Math.sin(d * D), at = (t, v) => side(s, y - q * t - c * v, z - c * t + q * v); for (const e of [-1, 1]) line([[0, 0], [0.03, 0.02], [0.062, 0.014], [0.09, 0]].map(([t, v]) => at(t, e * v)), 0.0065); }
    // the spiral of the shoulder and three wrinkles over the elbow
    { const p = side(s, 0.63, 0.11); R.push([whorl(V.mad(p, [s, 0, 0], -0.01), [s, 0.1, 0.1], 0.046, 0.017, s, 2), 0.004]); }
    // the pendants of the collar: half-round purses with a slit
    const p = ring(0.545, s * 36, 0.2), n = V.norm([Math.sin(s * 37 * D), -0.1, Math.cos(37 * D)]), F = M3.fromAxes(V.norm(V.cross([0, 1, 0], n)), V.cross(n, V.norm(V.cross([0, 1, 0], n))), n);
    R.push([ellipsoid(p, [0.047, 0.05, 0.026], F), 0.005], [box(V.add(p, V.add(V.mul(n, 0.016), [0, 0.014, 0])), [0.05, 0.006, 0.012], 0.003, F), 0.003]);
  }
  // the collar: two bands from the nape down on to the breast, the lower one scalloped, a zigzag between the pendants, the bell
  const band = (y0, y1, w, sc = 0) => { const P = Array.from({ length: 49 }, (_, i) => { const a = -180 + i * 7.5, k = (1 + Math.cos(a * D)) / 2; return ring(y0 + (y1 - y0) * k - sc * Math.abs(Math.sin(a * D * 6)), a); }); line(P, w, 1); };
  band(0.79, 0.7, 0.0125); band(0.765, 0.665, 0.0105); band(0.725, 0.605, 0.0125, 0.012);
  line(Array.from({ length: 11 }, (_, i) => ring(0.545 + (i % 2 ? 0.01 : -0.01), -21 + i * 4.2, 0.2)), 0.0075, 3);
  { const p = ring(0.7, 0); R.push([sphere(V.add(p, [0, 0.0, 0.008]), 0.046), 0.006], [box(V.add(p, [0, -0.012, 0.05]), [0.04, 0.005, 0.02], 0.002), 0.002]); }
  // the spine: a row of small knobs down the back
  for (let i = 0; i < 9; i++) { const y = 0.78 - i * 0.05, p = on([0, y, 0], [0, 0.35, -1].map((v) => v / Math.hypot(0.35, 1))); R.push([ellipsoid(p, [0.02, 0.022, 0.014]), 0.008]); }
  f = add(f, R);

  // the head on its neck
  f = union(0.035, f, scale(head(), 1.1, [0, 1.3, 0.15]));

  // what lies under the paw; then all of it sits flat on the slab
  f = held(f, male, b);
  f = intersect(f, plane([0, 0, 0], [0, -1, 0]), 0.004);

  // the tail: a flame of locks along the back, its root on the slab, half of it hanging over the edge
  const lock = (P) => T(P, 7, { flat: 0.7, up: [0, 0.1, -1] }), tail = [], K = 0.014;
  for (const s of [-1, 1]) {
    tail.push([lock([[s * 0.05, 0.0, -0.52, 0.06], [s * 0.1, 0.14, -0.555, 0.07], [s * 0.105, 0.27, -0.545, 0.062], [s * 0.07, 0.37, -0.505, 0.034]]), K], [lock([[s * 0.03, 0.0, -0.56, 0.06], [s * 0.05, 0.17, -0.6, 0.066], [s * 0.045, 0.32, -0.585, 0.056], [s * 0.022, 0.42, -0.53, 0.034]]), K]);
    tail.push([lock([[s * 0.12, 0.04, -0.48, 0.05], [s * 0.15, 0.13, -0.49, 0.056], [s * 0.15, 0.23, -0.465, 0.046], [s * 0.125, 0.3, -0.425, 0.026]]), K]);
    tail.push([lock([[s * 0.06, 0.1, -0.57, 0.06], [s * 0.1, -0.04, -0.58, 0.06], [s * 0.085, -0.16, -0.565, 0.048], [s * 0.05, -0.24, -0.54, 0.03]]), K], [lock([[s * 0.12, 0.1, -0.51, 0.05], [s * 0.15, -0.02, -0.53, 0.05], [s * 0.135, -0.12, -0.53, 0.028]]), K]);
  }
  tail.push([lock([[0, 0.12, -0.61, 0.06], [0.01, -0.04, -0.62, 0.06], [-0.005, -0.18, -0.59, 0.046], [0.005, -0.27, -0.55, 0.03]]), K]);
  let tl = add(union(0.05, ellipsoid([0, 0.17, -0.5], [0.15, 0.24, 0.115]), ellipsoid([0, -0.08, -0.54], [0.12, 0.17, 0.05])), tail);
  // the strands of every lock
  const cuts = [];
  for (const s of [-1, 1]) for (const d of [-0.02, 0.018]) { cuts.push([T([[s * 0.05 + d, 0.06, -0.606, 0.007], [s * 0.05 + d, 0.2, -0.645, 0.009], [s * 0.04 + d * 0.7, 0.34, -0.618, 0.007], [s * 0.02, 0.42, -0.556, 0.005]]), 0.006], [T([[s * 0.1 + d, 0.02, -0.61, 0.005], [s * 0.118 + d, 0.15, -0.612, 0.007], [s * 0.115 + d * 0.7, 0.28, -0.575, 0.005]]), 0.006], [T([[s * 0.095 + d, 0.02, -0.637, 0.005], [s * 0.1 + d, -0.08, -0.632, 0.006], [s * 0.075 + d * 0.6, -0.18, -0.595, 0.005]]), 0.006]); }
  for (const d of [-0.02, 0.02]) cuts.push([T([[d, 0.06, -0.683, 0.006], [d, -0.08, -0.68, 0.007], [d * 0.6, -0.22, -0.61, 0.005]]), 0.006]);
  tl = carve(tl, cuts);
  f = union(0.03, f, tl);

  // coarse granite, worn: the edges soft, the surface pitted
  f = displace(f, (x, y, z) => 0.0013 * noise3(x * 30, y * 30, z * 30) + 0.0008 * noise3(x * 80 + 9, y * 80, z * 80), 0.0021, 0.02);
  return scale(f, SLAB);
}
/** The ball with its ribbon, or the cub. */
function held(f, male, b) {
  if (male) {
    const c = [b * 0.232, 0.107, 0.385], parts = [];
    for (const [tilt, w] of [[24, 0.008], [-30, 0.008]]) { const Q = M3.rotZ(tilt), P = Array.from({ length: 25 }, (_, i) => { const a = i * 15 * D; return [...V.add(c, M3.apply(Q, [Math.cos(a) * 0.105, 0, Math.sin(a) * 0.105])), w]; }); parts.push([tube(P), 0.004]); }
    f = union(0.008, f, add(sphere(c, 0.107), parts));
  } else f = union(0.01, f, cub([b * 0.232, 0.1, 0.4], b));
  return f;
}

/** The cub: on its back under the paw, the head to the front and up, holding the paw with all four feet. */
function cub(c, b) {
  const P = (x, y, z) => [c[0] + b * x, c[1] + y, c[2] + z];
  const body = union(0.03, ellipsoid(P(0.0, -0.02, -0.03), [0.085, 0.075, 0.125], M3.rotX(8)), ellipsoid(P(0.015, 0.02, 0.08), [0.068, 0.066, 0.065]), ellipsoid(P(0.02, 0.015, 0.135), [0.046, 0.04, 0.035]));
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push([cone(P(s * 0.06, 0.0, 0.03), P(s * 0.095, 0.075, 0.02), 0.032, 0.026), 0.015], [ellipsoid(P(s * 0.09, 0.1, 0.03), [0.03, 0.026, 0.036]), 0.01], [cone(P(s * 0.06, -0.02, -0.09), P(s * 0.1, 0.04, -0.09), 0.038, 0.028), 0.015], [ellipsoid(P(s * 0.095, 0.065, -0.09), [0.03, 0.026, 0.036]), 0.01]);
    parts.push([sphere(P(0.017 + s * 0.028, 0.055, 0.115), 0.013), 0.004], [whorl(P(0.015 + s * 0.062, 0.02, 0.065), [s, 0.2, 0.1], 0.036, 0.018, s, 1.8), 0.006], [whorl(P(0.015 + s * 0.055, -0.04, 0.055), [s, -0.3, 0.2], 0.034, 0.018, -s, 1.8), 0.006], [ellipsoid(P(0.015 + s * 0.045, 0.078, 0.07), [0.016, 0.02, 0.012]), 0.008]);
  }
  parts.push([ellipsoid(P(0.02, 0.034, 0.165), [0.018, 0.013, 0.013]), 0.008]);
  return carve(add(body, parts), [[ellipsoid(P(0.02, 0.002, 0.17), [0.036, 0.009, 0.035]), 0.006]]);
}
