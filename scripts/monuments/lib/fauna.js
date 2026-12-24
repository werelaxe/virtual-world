/**
 * Clay beasts and leaves for high reliefs: heads of animals and birds, coats, feathers, foliage, drawn in the pixels of a frontal
 * photograph (`lens`). Made for the pedestal of the monument to Krylov (Klodt, 1855: scripts/monuments/krylov/), where three dozen
 * animals of the fables stand round four walls.
 *
 * The frame of a wall: u to the right, v up from its foot, w out of it, metres. Heads are built in a unit frame of their own: 1 = from
 * the back of the skull to the nose, +z out of the muzzle, +y up, the middle of the skull at the origin; `put` sets them on the wall.
 */
import { V, M3, sphere, ellipsoid, cone, box, tube, spline, union, add, carve, move, scale, displace, noise3, hash, smoothstep, castRay } from '../../horse-tamers/lib/sdf.js';
import { face as lionFace, ear as roundEar } from '../../beasts/lions/face.js';
import { lay } from '../../beasts/lions/hair.js';

export const both = (fn) => [-1, 1].flatMap(fn);
/** A roll of clay through `[x, y, z, r]` points. */
export const T = (p, n = 4, o) => tube(spline(p, Math.max(2, (p.length - 1) * n)), o);
/** Degrees: where a head looks. yaw 0 = out of the wall, 90 = along +u; pitch up; roll. */
export const facing = (yaw, pitch = 0, roll = 0) => M3.mul(M3.rotY(yaw), M3.mul(M3.rotX(-pitch), M3.rotZ(roll)));
/** Where the heads stand: `{ kind, p, s }` for every head laid with `put`; krylov/regions.mjs gives each a share of the triangles of its own. */
export const HEADS = [];
export const put = (f, p, R, s) => { if (f.head) HEADS.push({ kind: f.head, p: V.add(p, V.mul(M3.apply(R, [0, 0, f.mid || 0.22]), s)), s }); return move(scale(f, s), R, p); };
const named = (f, head, mid) => Object.assign(f, { head, mid });
const wide = (f, s) => { f.slack = Math.max(f.slack || 0, s); return f; };

/**
 * The camera of a photograph that looks straight at a wall: `x0, yc` the pixel of its axis, `s` pixels a metre on the wall, `d` metres from the
 * wall, `vc` the height of the axis over the foot of the wall. `q(x, y, w)` is the point of the wall's frame seen at a pixel, `w` metres
 * out; `R` a roll and `E` an ellipsoid with radii in pixels; `k(w)` metres a pixel.
 */
export function lens({ x0, yc, s, d, vc }) {
  const k = (w = 0) => (1 - w / d) / s, q = (x, y, w = 0) => [(x - x0) * k(w), vc + (yc - y) * k(w), w];
  const pts = (list) => list.map(([x, y, r, w = 0]) => [...q(x, y, w), r * k(w)]);
  return { k, q, pts, R: (list, n = 4, o) => T(pts(list), n, o), E: (x, y, w, rx, ry, rw, rot = 0) => ellipsoid(q(x, y, w), [rx * k(w), ry * k(w), rw * k(w)], rot ? M3.rotZ(rot) : null) };
}

/* ------------------------------------------------------------------------------------------------- coats */

/**
 * Curly wool: the round heads of small locks, `size` metres apart, laid close like cobbles, each with a dimple where its curl turns in. (Noise here gave jagged
 * lumps: after the thinning a sheep looked cut out of broken stone.)
 */
export const wool = (f, size = 0.03, amp = 0.0055) => displace(f, (x, y, z) => {
  const px = x / size, py = y / size, pz = z / size, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz); let a = 9, b = 9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const u = ix + i, v = iy + j, w = iz + k, d = (u + 0.15 + 0.7 * hash(u, v, w) - px) ** 2 + (v + 0.15 + 0.7 * hash(v, w, u + 7) - py) ** 2 + (w + 0.15 + 0.7 * hash(w, u, v + 13) - pz) ** 2;
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  const e = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 1.9);
  return amp * (1.25 * e * (2 - e) - 0.55 - 0.3 * Math.exp(-a * 26));
}, amp * 1.2, amp * 4);

/** Hair in locks along `flow` (a direction, or a function of the point): `len` and `broad` metres of a lock; two waves of it, no finer: what is finer than the triangles only tears them. */
export function shag(f, flow, { len = 0.07, broad = 0.013, amp = 0.006 } = {}) {
  const at = typeof flow === 'function' ? flow : () => flow, B = broad * 1.45, L = len * 1.25;
  return displace(f, (x, y, z) => {
    const d = at(x, y, z), a = x * d[0] + y * d[1] + z * d[2], q = 0.8 * noise3(x / 0.09, y / 0.09, z / 0.09), px = (x - d[0] * a) / B + q, py = (y - d[1] * a) / B + q, pz = (z - d[2] * a) / B - q, u = a / L;
    const n = noise3(px + 0.3 * u, py - 0.25 * u, pz + u), m = noise3(px * 0.45 + 9, py * 0.45, pz * 0.45 + 0.6 * u);
    return amp * (0.55 - 1.75 * Math.abs(n) + 0.55 * m);
  }, amp * 1.4, amp * 4);
}
/** Down: every hair flows from the head's way to the ground. */
export const falling = (gx, gy = -1, gz = 0.2) => V.norm([gx, gy, gz]);

/* ------------------------------------------------------------------------------------------------- heads */

/** Two eyes: ball, lids, a drilled pupil. `out` degrees they look to the side. */
function eyes(f, { x, y, z, r, out = 45, up = 0, slant = 0, brow = 0.8 }) {
  const cuts = [], parts = [], holes = [], D = Math.PI / 180;
  for (const s of [-1, 1]) {
    const c = [s * x, y, z], R = M3.mul(M3.rotY(s * out), M3.mul(M3.rotX(-up), M3.rotZ(s * slant))), on = (a, h, k = 1) => V.add(c, M3.apply(R, [s * r * k * Math.sin(a * D) * Math.cos(h * D), r * k * Math.sin(h * D), r * k * Math.cos(a * D) * Math.cos(h * D)]));
    cuts.push([ellipsoid(V.add(c, M3.apply(R, [0, 0, r * 0.8])), [r * 1.5, r * 1.02, r * 0.95], R), r * 0.5]);
    const lid = (q, w) => T(q.map(([a, h, m]) => [...on(a, h, 1.05), w * r * m]), 4);
    parts.push([sphere(c, r), r * 0.05], [lid([[-72, -10, 0.6], [-36, 26, 1], [0, 38, 1.2], [38, 28, 1.05], [76, -4, 0.6]], 0.24 * brow), r * 0.12], [lid([[-72, -10, 0.6], [-28, -34, 0.9], [8, -40, 1], [44, -28, 0.9], [76, -4, 0.6]], 0.19), r * 0.12]);
    holes.push([ellipsoid(on(0, 2), [r * 0.34, r * 0.38, r * 0.34], R), r * 0.05]);
  }
  return carve(add(carve(f, cuts), parts), holes);
}
/** An ear like a leaf from `a` to `b`, half as wide as `w`, its hollow towards `fwd`. */
export function pinna(a, b, w, fwd = [0, 0, 1], bend = 0) {
  const n = V.norm(fwd), mid = (t) => V.mad(V.lerp(a, b, t), n, bend * w * Math.sin(Math.PI * t)), rad = [[0, 0.6], [0.3, 1], [0.62, 0.86], [0.88, 0.42], [1, 0.08]];
  const f = T(rad.map(([t, r]) => [...mid(t), r * w]), 3, { flat: 0.4, up: n });
  return carve(f, [[T(rad.slice(0, 4).map(([t, r]) => [...V.mad(mid(0.08 + t * 0.92), n, 0.34 * w), r * w * 0.68]), 3, { flat: 0.5, up: n }), w * 0.1]]);
}
const mouthLine = (pts, r = 0.009) => both((s) => [[T(pts.map(([x, y, z]) => [s * x, y, z, r]), 4), r * 1.4]]);

/** Wolf, fox, hound. `ears`: up, back, flop; `broad` of the skull, `long` of the muzzle, `open` degrees of the jaw. */
export function canine({ ears = 'up', broad = 1, long = 1, open = 0, ear = 1, deep = 1 } = {}) {
  const b = broad, L = (z) => (z > 0.12 ? 0.12 + (z - 0.12) * long : z), a = open * Math.PI / 180, J = (x, y, z) => { const dy = y + 0.07, dz = L(z) - 0.02; return [x, -0.07 + dy * Math.cos(a) - dz * Math.sin(a), 0.02 + dy * Math.sin(a) + dz * Math.cos(a)]; };
  let f = union(0.09, ellipsoid([0, 0.03, -0.1], [0.195 * b, 0.18, 0.25]), ellipsoid([0, 0.02, 0.08], [0.16 * b, 0.13, 0.17]), ...both((s) => ellipsoid([s * 0.12 * b, -0.05, 0.0], [0.085, 0.12, 0.16])));
  f = union(0.05, f, T([[0, -0.005, 0.08, 0.12 * b], [0, -0.03, L(0.28), 0.086 * b], [0, -0.05, L(0.46), 0.068 * b * deep], [0, -0.056, L(0.6), 0.056 * b * deep]]));
  f = add(f, both((s) => [[T([[s * 0.04, -0.075, L(0.58), 0.034], [s * 0.056 * b, -0.082, L(0.42), 0.038], [s * 0.08 * b, -0.085, L(0.26), 0.04]]), 0.03], [T([[s * 0.045, 0.1, 0.17, 0.026], [s * 0.1 * b, 0.115, 0.12, 0.03], [s * 0.15 * b, 0.07, 0.05, 0.024]]), 0.05]]));
  const jaw = T([[...J(0, -0.1, 0.02), 0.085], [...J(0, -0.125, 0.25), 0.058], [...J(0, -0.12, 0.45), 0.042], [...J(0, -0.115, 0.54), 0.034]]);
  f = union(0.022, f, jaw);
  if (open > 6) {
    f = carve(f, [[T([[0, -0.09, 0.0, 0.03], [...V.lerp([0, -0.085, L(0.3)], J(0, -0.1, 0.3), 0.5), 0.03 + open * 0.0011], [...V.lerp([0, -0.09, L(0.62)], J(0, -0.1, 0.62), 0.5), 0.03 + open * 0.0028]]), 0.02]]);
    f = add(f, [[T([[...J(0, -0.085, 0.1), 0.034], [...J(0, -0.07, 0.3), 0.034], [...J(0, -0.078, 0.44), 0.026]], 4, { flat: 0.45, up: [0, 1, 0] }), 0.012], ...both((s) => [[cone([s * 0.034, -0.085, L(0.55)], [s * 0.034, -0.135, L(0.56)], 0.014, 0.004), 0.006], [cone(J(s * 0.028, -0.1, 0.5), J(s * 0.028, -0.045, 0.51), 0.012, 0.004), 0.006]])]);
  } else f = carve(f, mouthLine([[0.012, -0.1, L(0.615)], [0.046, -0.108, L(0.5)], [0.074 * b, -0.11, L(0.32)], [0.098 * b, -0.085, L(0.18)]], 0.0095));
  f = add(f, [[ellipsoid([0, -0.025, L(0.625)], [0.042, 0.034, 0.034]), 0.012]]);
  f = carve(f, both((s) => [[sphere([s * 0.026, -0.03, L(0.655)], 0.012), 0.006]]));
  f = eyes(f, { x: 0.1 * b, y: 0.055, z: 0.14, r: 0.034, out: 42, up: 8, slant: 22 });
  const E = ears === 'flop' ? both((s) => [[T([[s * 0.15 * b, 0.1, -0.06, 0.05], [s * 0.21 * b, 0.02, -0.02, 0.085], [s * 0.215 * b, -0.12, 0.0, 0.1], [s * 0.19 * b, -0.23, 0.02, 0.05]], 4, { flat: 0.35, up: [s, 0.1, 0.25] }), 0.025]])
    : both((s) => [[ears === 'back' ? pinna([s * 0.12 * b, 0.1, -0.16], [s * 0.2 * b, 0.22 * ear, -0.42 * ear], 0.085, [s * 0.9, 0.5, 0.2]) : pinna([s * 0.125 * b, 0.12, -0.1], [s * 0.19 * b, 0.12 + 0.3 * ear, -0.13], 0.1, [s * 0.35, 0, 1]), 0.03]]);
  return named(wide(add(f, E), 0.01), 'canine', 0.2);
}

/** A brown bear [photo of the front relief]: a round skull with a step down to a broad blunt snout, small eyes close together, heavy jowls, round ears. */
export function bearHead() {
  let f = union(0.12, ellipsoid([0, 0.06, -0.12], [0.3, 0.26, 0.28]), ellipsoid([0, 0.04, 0.06], [0.23, 0.19, 0.17]), ...both((s) => ellipsoid([s * 0.2, -0.07, -0.05], [0.13, 0.18, 0.2])));
  f = union(0.05, f, T([[0, -0.03, 0.14, 0.17], [0, -0.05, 0.3, 0.146], [0, -0.055, 0.44, 0.128], [0, -0.058, 0.52, 0.108]]), T([[0, -0.15, 0.05, 0.12], [0, -0.17, 0.28, 0.098], [0, -0.165, 0.43, 0.072]]));
  f = add(f, [[ellipsoid([0, -0.005, 0.6], [0.082, 0.056, 0.05]), 0.014], ...both((s) => [[T([[s * 0.045, 0.12, 0.2, 0.04], [s * 0.12, 0.135, 0.16, 0.046], [s * 0.19, 0.08, 0.07, 0.034]]), 0.06], [ellipsoid([s * 0.06, -0.1, 0.5], [0.066, 0.062, 0.085]), 0.03]])]);
  f = carve(f, [...mouthLine([[0.012, -0.145, 0.585], [0.075, -0.155, 0.5], [0.125, -0.15, 0.34], [0.155, -0.11, 0.2]], 0.013), [T([[0, -0.055, 0.645, 0.008], [0, -0.14, 0.6, 0.009]]), 0.012], ...both((s) => [[T([[s * 0.022, -0.012, 0.65, 0.014], [s * 0.046, 0.0, 0.638, 0.018], [s * 0.07, -0.02, 0.61, 0.009]]), 0.008]])]);
  f = eyes(f, { x: 0.112, y: 0.06, z: 0.205, r: 0.036, out: 34, up: 6, slant: 18, brow: 1 });
  return named(wide(add(f, both((s) => [[move(roundEar([0, 0, 0], s, 0.115), M3.rotX(-8), [s * 0.25, 0.27, -0.16]), 0.05]])), 0.01), 'bear', 0.2);
}

/** Sheep, ram, goat: `horns` none | ram | goat; `beard`. */
export function sheepHead({ horns = 'none', beard = false, ear = 1, slim = 1, cap = true } = {}) {
  let f = union(0.08, ellipsoid([0, 0.03, -0.1], [0.165, 0.18, 0.22]), ellipsoid([0, 0.05, 0.03], [0.13, 0.12, 0.16]), ...both((s) => ellipsoid([s * 0.075, -0.08, 0.0], [0.07, 0.12, 0.17])));
  // the nose is arched, most in a ram; the muzzle ends blunt, in two soft lips under slanting nostrils
  const arch = horns === 'ram' ? 0.035 : 0.012;
  f = union(0.05, f, T([[0, 0.05, 0.05, 0.125 * slim], [0, 0.025 + arch, 0.24, 0.105 * slim], [0, -0.035 + arch * 0.6, 0.42, 0.088], [0, -0.085, 0.53, 0.074]]), T([[0, -0.09, 0.05, 0.095], [0, -0.11, 0.3, 0.078], [0, -0.145, 0.47, 0.056]]));
  f = add(f, both((s) => [[ellipsoid([s * 0.034, -0.105, 0.56], [0.044, 0.042, 0.052]), 0.016], [T([[s * 0.05, 0.1, 0.1, 0.02], [s * 0.115, 0.115, 0.07, 0.027], [s * 0.15, 0.08, 0.0, 0.02]]), 0.035], [T([[s * 0.115, 0.0, 0.08, 0.02], [s * 0.072, -0.035, 0.24, 0.012]]), 0.035]]));
  f = carve(f, [...mouthLine([[0.008, -0.135, 0.605], [0.04, -0.13, 0.53], [0.072, -0.115, 0.4]], 0.008), ...both((s) => [[T([[s * 0.014, -0.092, 0.63, 0.008], [s * 0.04, -0.07, 0.608, 0.015], [s * 0.062, -0.05, 0.57, 0.008]]), 0.008]]), [T([[0, -0.1, 0.63, 0.008], [0, -0.15, 0.62, 0.008]]), 0.01]]);
  f = eyes(f, { x: 0.118, y: 0.06, z: 0.085, r: 0.034, out: 62, up: 4, slant: 6, brow: 1 });
  const P = [];
  if (cap) for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.03 + 0.1 * Math.sqrt(i / 14); P.push([sphere([r * Math.cos(a), 0.18 - r * 0.35 + 0.02 * hash(i, 3), 0.0 + r * Math.sin(a) * 0.9], 0.042 + 0.012 * hash(i, 5)), 0.012]); }
  const low = horns === 'ram' ? -0.1 : 0;
  P.push(...both((s) => [[pinna([s * 0.13, 0.06 + low, -0.12], [s * (0.14 + 0.24 * ear), -0.03 + low, -0.14], 0.075, [s * 0.1, -0.35, 1]), 0.03]]));
  if (horns === 'ram') for (const s of [-1, 1]) {
    const h = [];
    for (let i = 0; i <= 44; i++) { const t = i / 44, a = (-100 - 445 * t) * Math.PI / 180, r = 0.235 - 0.15 * t; h.push([s * (0.12 + 0.05 * t + 0.2 * t * t), 0.0 - r * Math.sin(a) - 0.02, -0.16 + r * Math.cos(a), (0.094 - 0.07 * t ** 1.2) * (1 + 0.075 * Math.cos(i * 2.1))]); }
    P.push([tube(h), 0.014]);
  }
  if (horns === 'goat') for (const s of [-1, 1]) {
    const h = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = (62 + 128 * t) * Math.PI / 180, r = 0.62; h.push([s * (0.06 + 0.1 * t + 0.03 * Math.sin(3 * t)), 0.14 + r * (Math.sin(a) - Math.sin(1.08)) + 0.0, -0.02 + r * (Math.cos(a) - Math.cos(1.08)), (0.082 - 0.066 * t) * (1 + (t < 0.85 ? 0.09 * Math.cos(i * 1.75) : 0))]); }
    P.push([tube(h), 0.012]);
  }
  if (beard) for (let i = 0; i < 9; i++) { const a = (i / 9 - 0.5) * 2; P.push([T([[a * 0.05, -0.16, 0.3 + 0.12 * hash(i, 2), 0.03], [a * 0.06, -0.3, 0.32 + 0.1 * hash(i, 2), 0.036], [a * 0.05 + 0.02 * Math.sin(i * 2), -0.42 - 0.1 * hash(i, 4), 0.28 + 0.1 * hash(i, 2), 0.024], [a * 0.03, -0.52 - 0.12 * hash(i, 4), 0.32 + 0.06 * hash(i, 6), 0.006]]), 0.008]); }
  return named(wide(add(f, P), 0.012), 'sheep', 0.2);
}

/** An ox [photo of the right relief]: a broad flat brow under curls, the horns set wide, a square wet muzzle with nostrils like commas, folds of skin round the eyes. */
function oxHead() {
  let f = union(0.08, ellipsoid([0, 0.07, -0.13], [0.2, 0.17, 0.2]), box([0, 0.07, 0.0], [0.115, 0.075, 0.1], 0.06), ...both((s) => ellipsoid([s * 0.115, -0.07, -0.02], [0.065, 0.16, 0.18])));
  f = union(0.05, f, T([[0, 0.05, 0.06, 0.142], [0, 0.012, 0.24, 0.122], [0, -0.03, 0.42, 0.112]]), ellipsoid([0, -0.07, 0.535], [0.142, 0.098, 0.1]), T([[0, -0.11, 0.05, 0.1], [0, -0.125, 0.3, 0.09], [0, -0.15, 0.5, 0.074]]), T([[-0.05, -0.08, 0.1, 0.09], [-0.045, -0.085, 0.42, 0.07]], 2), T([[0.05, -0.08, 0.1, 0.09], [0.045, -0.085, 0.42, 0.07]], 2));
  f = add(f, both((s) => [[T([[s * 0.07, 0.135, 0.09, 0.026], [s * 0.15, 0.135, 0.06, 0.034], [s * 0.19, 0.085, -0.02, 0.026]]), 0.04], [T([[s * 0.155, 0.0, 0.08, 0.026], [s * 0.118, -0.04, 0.22, 0.02], [s * 0.086, -0.05, 0.34, 0.012]]), 0.04], [T([[s * 0.05, -0.015, 0.618, 0.02], [s * 0.1, -0.02, 0.6, 0.026], [s * 0.128, -0.06, 0.565, 0.018]]), 0.018]]));
  f = carve(f, [...mouthLine([[0.01, -0.148, 0.618], [0.075, -0.148, 0.585], [0.125, -0.135, 0.5], [0.135, -0.12, 0.42]], 0.011), [T([[0, -0.04, 0.636, 0.007], [0, -0.14, 0.63, 0.009]]), 0.012],
    ...both((s) => [[T([[s * 0.052, -0.075, 0.632, 0.013], [s * 0.076, -0.048, 0.63, 0.021], [s * 0.108, -0.05, 0.602, 0.012]]), 0.01], ...[0, 1].map((i) => [T([[s * (0.13 - 0.01 * i), 0.02 - i * 0.03, 0.14 + i * 0.03, 0.006], [s * (0.168 - 0.008 * i), 0.0 - i * 0.026, 0.05 + i * 0.02, 0.007], [s * 0.18, 0.03 - i * 0.02, -0.03, 0.005]]), 0.012])])]);
  f = eyes(f, { x: 0.152, y: 0.072, z: 0.055, r: 0.042, out: 66, up: 6, slant: 4, brow: 1.1 });
  const P = both((s) => [[pinna([s * 0.17, 0.06, -0.17], [s * 0.45, -0.02, -0.17], 0.1, [0, -0.4, 1]), 0.03], [T([[s * 0.1, 0.18, -0.15, 0.076], [s * 0.2, 0.215, -0.14, 0.066]]), 0.03], [T([[s * 0.16, 0.2, -0.14, 0.058], [s * 0.3, 0.215, -0.1, 0.053], [s * 0.42, 0.22, -0.01, 0.04], [s * 0.5, 0.29, 0.06, 0.012]], 6), 0.008]]);
  for (let i = 0; i < 15; i++) { // the curls of the brow, in rows, each a small snail
    const r = Math.floor(i / 5), x = ((i % 5) - 2 + (r % 2) * 0.5) * 0.054, y = 0.232 - r * 0.045, z = -0.03 + r * 0.055 - x * x * 2.2, q = 0.034, a = 6.28 * hash(i, 3), h = i % 2 ? 1 : -1;
    P.push([T(Array.from({ length: 9 }, (_, j) => { const b = a + h * j * 0.85, k = q * (1 - j * 0.095); return [x + k * Math.cos(b), y + k * Math.sin(b) * 0.9, z + 0.022 - (k / q) * 0.012 - Math.sin(b) * k * 0.6, 0.0155]; }), 3), 0.005]);
  }
  return named(wide(add(f, P), 0.012), 'ox', 0.22);
}

/** A donkey: a big head, round flat cheeks, a hollow over the eye, a soft heavy muzzle, long ears, a stiff forelock. */
function donkeyHead() {
  let f = union(0.08, ellipsoid([0, 0.06, -0.12], [0.15, 0.17, 0.2]), ellipsoid([0, 0.075, 0.04], [0.118, 0.1, 0.15]), ...both((s) => ellipsoid([s * 0.09, -0.075, -0.01], [0.05, 0.165, 0.175])));
  f = union(0.045, f, T([[0, 0.05, 0.02, 0.13], [0, 0.03, 0.22, 0.102], [0, -0.012, 0.4, 0.088]]), ellipsoid([0, -0.065, 0.525], [0.1, 0.088, 0.105]), T([[0, -0.1, 0.08, 0.085], [0, -0.115, 0.32, 0.072], [0, -0.15, 0.5, 0.062]]), T([[0, -0.06, 0.1, 0.095], [0, -0.065, 0.42, 0.078]], 2));
  f = add(f, both((s) => [[T([[s * 0.055, 0.14, 0.09, 0.02], [s * 0.118, 0.13, 0.055, 0.027], [s * 0.145, 0.08, -0.02, 0.02]]), 0.035], [T([[s * 0.125, 0.015, 0.09, 0.022], [s * 0.094, -0.015, 0.22, 0.016], [s * 0.066, -0.025, 0.33, 0.01]]), 0.035], [T([[s * 0.035, -0.015, 0.612, 0.016], [s * 0.074, -0.01, 0.585, 0.022], [s * 0.098, -0.05, 0.54, 0.014]]), 0.016], [ellipsoid([s * 0.032, -0.112, 0.6], [0.045, 0.04, 0.036]), 0.02]]));
  f = carve(f, [...mouthLine([[0.01, -0.148, 0.625], [0.056, -0.146, 0.585], [0.09, -0.13, 0.48], [0.098, -0.115, 0.4]], 0.01), ...both((s) => [[T([[s * 0.036, -0.062, 0.622, 0.012], [s * 0.058, -0.03, 0.612, 0.021], [s * 0.082, -0.025, 0.575, 0.011]]), 0.01], [ellipsoid([s * 0.125, 0.13, -0.02], [0.03, 0.03, 0.045]), 0.04], [T([[s * 0.12, -0.03, 0.17, 0.008], [s * 0.135, -0.16, 0.13, 0.01], [s * 0.12, -0.225, 0.02, 0.007]]), 0.03]])]);
  f = eyes(f, { x: 0.122, y: 0.075, z: 0.065, r: 0.04, out: 64, up: 6, slant: 4, brow: 1.05 });
  const P = both((s) => [[pinna([s * 0.085, 0.18, -0.16], [s * 0.2, 0.6, -0.2], 0.095, [s * 0.45, 0, 1]), 0.03]]);
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.022; P.push([T([[x * 0.8, 0.22, -0.16, 0.022], [x * 1.1, 0.24 + 0.02 * hash(i, 1), -0.05, 0.026], [x * 1.5 + 0.02 * (hash(i, 2) - 0.5), 0.17, 0.06 + 0.03 * hash(i, 4), 0.009]]), 0.006]); }
  return named(wide(add(f, P), 0.012), 'donkey', 0.22);
}

/** Donkey, horse, ox, boar: long faces. */
export function longHead({ kind = 'donkey' } = {}) {
  if (kind === 'ox') return oxHead();
  if (kind === 'donkey') return donkeyHead();
  const pig = kind === 'boar', w = pig ? 1.05 : 1;
  let f = union(0.09, ellipsoid([0, 0.06, -0.12], [0.15 * w, 0.17, 0.2]), T([[0, 0.05, -0.02, 0.135 * w], [0, 0.0, 0.24, 0.1 * w], [0, -0.05, 0.46, pig ? 0.074 : 0.08 * w], [0, -0.075, 0.58, pig ? 0.068 : 0.082 * w]]), ...both((s) => ellipsoid([s * 0.07 * w, -0.09, -0.02], [0.06, 0.15, 0.17])));
  f = union(0.04, f, T([[0, -0.12, 0.05, 0.07], [0, -0.13, 0.32, 0.05], [0, -0.145, 0.52, 0.046]]));
  f = add(f, both((s) => [[T([[s * 0.1 * w, 0.01, 0.12, 0.018], [s * 0.085 * w, -0.03, 0.27, 0.014]]), 0.03], [T([[s * 0.05, 0.14, 0.08, 0.02], [s * 0.12 * w, 0.125, 0.05, 0.026], [s * 0.145 * w, 0.08, -0.02, 0.018]]), 0.035]]));
  if (pig) f = add(f, [[ellipsoid([0, -0.07, 0.615], [0.088, 0.084, 0.034]), 0.014], ...[0, 1, 2].map((i) => [T([[-0.075, -0.03, 0.44 + i * 0.045, 0.011], [0, 0.012 - i * 0.008, 0.44 + i * 0.045, 0.013], [0.075, -0.03, 0.44 + i * 0.045, 0.011]]), 0.014]), ...both((s) => [[T([[s * 0.07, -0.14, 0.42, 0.017], [s * 0.1, -0.11, 0.45, 0.015], [s * 0.11, -0.04, 0.44, 0.005]]), 0.006]])]);
  f = carve(f, [...mouthLine([[0.01, -0.14, pig ? 0.58 : 0.64], [0.05 * w, -0.14, 0.55], [0.075 * w, -0.125, 0.42]], 0.009), ...both((s) => [[ellipsoid(pig ? [s * 0.032, -0.066, 0.65] : [s * 0.052 * w, -0.055, 0.63], pig ? [0.016, 0.026, 0.024] : [0.018, 0.028, 0.03], M3.rotZ(s * -24)), 0.012]])]);
  f = eyes(f, { x: 0.118 * w, y: 0.075, z: 0.06, r: pig ? 0.03 : 0.036, out: 64, up: 6, slant: 4 });
  const P = [];
  if (kind === 'horse') P.push(...both((s) => [[pinna([s * 0.08, 0.17, -0.16], [s * 0.13, 0.36, -0.15], 0.055, [s * 0.35, 0, 1]), 0.025]]));
  if (pig) P.push(...both((s) => [[pinna([s * 0.12, 0.13, -0.14], [s * 0.36, 0.2, -0.12], 0.1, [s * 0.1, -0.1, 1]), 0.03]]));
  return named(wide(add(f, P), 0.012), kind, 0.22);
}

export function monkeyHead() {
  let f = union(0.1, ellipsoid([0, 0.08, -0.1], [0.3, 0.3, 0.33]), ellipsoid([0, -0.08, 0.12], [0.2, 0.19, 0.22]));
  f = union(0.05, f, ellipsoid([0, -0.13, 0.28], [0.15, 0.12, 0.13]), ellipsoid([0, -0.2, 0.2], [0.14, 0.09, 0.15]));
  f = add(f, [[T([[-0.2, 0.08, 0.16, 0.035], [-0.09, 0.12, 0.24, 0.045], [0, 0.1, 0.25, 0.04], [0.09, 0.12, 0.24, 0.045], [0.2, 0.08, 0.16, 0.035]]), 0.05], [ellipsoid([0, -0.03, 0.32], [0.05, 0.06, 0.05]), 0.03]]);
  f = carve(f, [...mouthLine([[0, -0.165, 0.415], [0.07, -0.165, 0.375], [0.13, -0.14, 0.28]], 0.012), ...both((s) => [[sphere([s * 0.022, -0.055, 0.37], 0.014), 0.008]])]);
  f = eyes(f, { x: 0.085, y: 0.035, z: 0.215, r: 0.04, out: 14, slant: 0 });
  return named(wide(add(f, both((s) => [[pinna([s * 0.27, 0.12, -0.08], [s * 0.36, -0.1, -0.1], 0.1, [s * 0.6, 0, 1]), 0.02]])), 0.012), 'monkey', 0.1);
}

export function catHead() {
  let f = union(0.08, ellipsoid([0, 0.04, -0.06], [0.29, 0.27, 0.3]), ellipsoid([0, -0.05, 0.15], [0.19, 0.15, 0.18]));
  f = add(f, [...both((s) => [[ellipsoid([s * 0.06, -0.1, 0.3], [0.08, 0.06, 0.07]), 0.02]]), [ellipsoid([0, -0.17, 0.24], [0.07, 0.05, 0.08]), 0.03], [ellipsoid([0, -0.035, 0.35], [0.032, 0.024, 0.03]), 0.012]]);
  f = eyes(f, { x: 0.12, y: 0.06, z: 0.17, r: 0.045, out: 28, slant: 20 });
  return wide(add(f, both((s) => [[pinna([s * 0.17, 0.18, -0.06], [s * 0.26, 0.44, -0.07], 0.13, [s * 0.3, 0, 1]), 0.03]])), 0.012);
}

/** A bird's head. `beak`: crow, eagle, crane, hen, dove. */
export function birdHead({ beak = 'crow' } = {}) {
  const eagle = beak === 'eagle', crane = beak === 'crane', small = beak === 'dove' || beak === 'hen';
  let f = union(0.08, ellipsoid([0, 0.0, 0], [0.2, 0.21, 0.27]), ellipsoid([0, -0.02, 0.17], [0.13, 0.13, 0.15]));
  const B = eagle ? [[0, 0.03, 0.22, 0.1], [0, 0.04, 0.4, 0.085], [0, -0.01, 0.52, 0.06], [0, -0.11, 0.57, 0.026], [0, -0.17, 0.555, 0.006]]
    : crane ? [[0, 0, 0.2, 0.085], [0, -0.01, 0.5, 0.055], [0, -0.02, 0.8, 0.036], [0, -0.03, 1.1, 0.012]]
      : small ? [[0, -0.01, 0.22, 0.07], [0, -0.02, 0.36, 0.046], [0, -0.05, 0.48, 0.012]] : [[0, 0.01, 0.2, 0.1], [0, 0.01, 0.42, 0.074], [0, -0.03, 0.62, 0.046], [0, -0.08, 0.74, 0.01]];
  f = union(0.02, f, T(B, 5), T(B.slice(0, -1).map(([x, y, z, r]) => [x, y - r * 0.85, z * 0.97, r * 0.5]), 5));
  f = add(f, both((s) => [[T([[s * 0.09, 0.1, 0.2, 0.028], [s * 0.15, 0.115, 0.08, 0.035], [s * 0.17, 0.08, -0.05, 0.02]]), 0.03]]));
  f = carve(f, mouthLine(B.slice(0, -1).map(([, y, z, r]) => [r * 0.8, y - r * 0.55, z]), 0.008));
  f = eyes(f, { x: 0.135, y: 0.045, z: 0.09, r: 0.045, out: 74, slant: 0 });
  const P = [];
  if (beak === 'hen') { for (let i = 0; i < 6; i++) P.push([T([[0, 0.17 - i * 0.012, 0.2 - i * 0.085, 0.035], [0, 0.32 - Math.abs(i - 2) * 0.03, 0.16 - i * 0.1, 0.022]], 3), 0.02]); P.push(...both((s) => [[ellipsoid([s * 0.05, -0.23, 0.2], [0.035, 0.11, 0.06]), 0.02]])); }
  return wide(add(f, P), 0.01);
}

/** A lion's head in his mane, in the units of beasts/lions/face.js (1 = from the hair line to the chin); the nose looks along +z. `big`: of the mane. */
export function lionHead({ face = {}, seed = 1, big = 1, down = 0.9, w = 0.105, ears = true } = {}) {
  const c = [0, 0.5, -0.4], mass = union(0.18, ellipsoid([0, 0.58, -0.42], [0.66 * big, 0.72 * big, 0.55]), ellipsoid([0, 0.05, -0.42], [0.62 * big, 0.7 * down, 0.5]), ellipsoid([0, 0.5, -0.85], [0.6 * big, 0.68 * big, 0.55]));
  const head = union(0.03, lionFace(face), ...(ears ? both((s) => roundEar([s * 0.4, 1.02, -0.22], s, 0.125)) : [])), bare = union(0.05, mass, head);
  const locks = lay({ skin: bare, core: [c, [0, 0.9, -0.5], [0, 0.0, -0.45], [0, 0.5, -0.9]], seed, tries: 5200, gap: 1.42, reach: 2.4, k: 0.012, steps: 8, high: 0.8, cut: 0.2, at(p, n) {
    const oval = Math.hypot(p[0] / 0.39, (p[1] - 0.52) / 0.53);
    if ((p[2] > -0.24 && oval < 1) || p[2] < -1.15 || n[1] < -0.9) return null;
    const rim = 1 - smoothstep(1, 1.6, oval), top = smoothstep(0.85, 1.15, p[1]), low = 1 - smoothstep(0, 0.35, p[1]);
    const d = V.norm([Math.sign(p[0]) * (0.35 + 0.5 * rim) * (1 - 0.5 * low), -0.85 + 1.25 * top * rim - 0.5 * low, -0.9 + 0.45 * low]);
    return { dir: d, w: w * (0.72 + 0.4 * hash(Math.round(p[0] * 40), Math.round(p[1] * 40), 3)) * (0.75 + 0.25 * (1 - rim)), len: 5.2, order: p[2] * 4 - p[1], wave: 0.8, curl: 1.5, lift: 0.9, strands: 3 };
  } });
  return named(wide(add(bare, locks), 0.02), 'lion', 0);
}

/** A foot of a beast of prey: four toes with claws. `a` the ankle, `R` its turn (+z along the toes), `s` metres of its length. */
export function paw(a, R, s, claws = true) {
  const q = (x, y, z) => V.add(a, M3.apply(R, [x * s, y * s, z * s])), P = [];
  [-0.33, -0.115, 0.115, 0.33].forEach((x, i) => {
    const l = i === 1 || i === 2 ? 1 : 0.86;
    P.push([T([[...q(x * 0.7, 0.02, 0.1), 0.13 * s], [...q(x, 0.03, 0.42 * l), 0.15 * s], [...q(x * 1.05, -0.09, 0.68 * l), 0.14 * s], [...q(x * 1.05, -0.17, 0.78 * l), 0.09 * s]], 4), 0.03 * s]);
    if (claws) P.push([cone(q(x * 1.05, -0.1, 0.8 * l), q(x * 1.08, -0.24, 0.94 * l), 0.045 * s, 0.012 * s), 0.02 * s]);
  });
  return add(ellipsoid(q(0, 0, 0.05), [0.36 * s, 0.22 * s, 0.4 * s], R), P);
}
/** A cloven hoof under the ankle `a`, `s` its height. */
export const hoof = (a, s, yaw = 0) => { const R = M3.rotY(yaw), q = (x, y, z) => V.add(a, M3.apply(R, [x * s, y * s, z * s])); return union(0.1 * s, ...both((k) => cone(q(k * 0.22, 0.1, 0), q(k * 0.28, -0.9, 0.28), 0.28 * s, 0.36 * s))); };

/* ------------------------------------------------------------------------------------------------- feathers */

/**
 * A folded or spread wing: rows of quills laid over one another along the arc `edge` (points where the quills grow from, near the shoulder first)
 * and pointing to the matching points of `tips`; `n` quills; `out` the side that is seen. Two shorter rows lie over the roots.
 */
export function wing(edge, tips, { n = 9, w = 0.02, out = [0, 0, 1], thick = 0.35, cover = true } = {}) {
  const A = spline(edge, 40), B = spline(tips, 40), P = [], at = (L, t) => L[Math.round(t * 40)], o = V.norm(out);
  const row = (m, from, to, k, lift) => { for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, a = at(A, t), b = at(B, t), p = V.mad(V.lerp(a, b, from), o, lift), e = V.mad(V.lerp(a, b, to), o, lift - 0.15 * w), mid = V.mad(V.lerp(p, e, 0.5), o, 0.25 * w + (i % 2) * 0.12 * w); P.push([T([[...p, w * 0.6 * k], [...mid, w * k], [...e, w * 0.4 * k]], 4, { flat: thick, up: o }), 0.0015]); } };
  row(n, 0, 1, 1, 0);
  if (cover) { row(Math.round(n * 1.2), -0.02, 0.62, 0.9, w * 0.42); row(Math.round(n * 1.4), -0.05, 0.34, 0.78, w * 0.8); }
  return add(T(edge.map((p) => [...p, w * 0.9]), 6), P);
}

/* ------------------------------------------------------------------------------------------------- leaves */

/**
 * One leaf: a thin bent shell. `a` its foot, `dir` the way it points, `out` its upper side, `len`, `broad` (half width) in metres; `kind`: oak
 * (round lobes), vine (five points), laurel, plain, fir; `bend`: how far the tip hangs; `fold`: how deep the middle rib lies.
 */
export function leaf(a, dir, out, len, broad, { kind = 'laurel', bend = 0.25, fold = 0.3, thick = 0.0055, seed = 0 } = {}) {
  const t = V.norm(dir), n = V.norm(V.mad(out, t, -V.dot(out, t))), b = V.cross(t, n), ph = 6.28 * hash(seed, 11);
  const half = (u) => {
    if (u <= 0 || u >= 1) return 0;
    if (kind === 'oak') return broad * (Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.05)) ** 0.75 * (0.42 + 0.58 * u)) * (1.12 + 0.36 * Math.cos(u * 25 + 0.6)) * 1.12;
    if (kind === 'vine') return broad * Math.sqrt(Math.max(0, Math.sin(Math.PI * u ** 0.72))) * (0.98 + 0.3 * Math.cos(u * 17.5 - 2.4));
    return broad * Math.sin(Math.PI * u ** 0.85) ** 0.9;
  };
  const f = (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], s = px * t[0] + py * t[1] + pz * t[2], c = px * b[0] + py * b[1] + pz * b[2], h = px * n[0] + py * n[1] + pz * n[2];
    const u = Math.min(1, Math.max(0, s / len)), w = half(u), lift = len * (0.35 * bend * Math.sin(Math.PI * u) - bend * u * u) + fold * (Math.abs(c) - 0.3 * broad) + 0.05 * broad * Math.sin(u * 14 + ph);
    const over = s < 0 ? -s : s > len ? s - len : 0, e = Math.max(0, Math.abs(c) - w, over), g = Math.abs(h - lift) - thick;
    return e > 0 ? Math.hypot(e, Math.max(0, g)) * 0.72 - 0.0006 : g * 0.72;
  };
  const R = Math.max(broad * 1.6, len * (0.3 + Math.abs(bend))) + thick, m = V.mad(a, t, len / 2), ext = [0, 1, 2].map((i) => Math.abs(t[i]) * len / 2 + Math.abs(b[i]) * broad * 1.6 + Math.abs(n[i]) * R + thick);
  f.b = [m[0] - ext[0], m[1] - ext[1], m[2] - ext[2], m[0] + ext[0], m[1] + ext[1], m[2] + ext[2]];
  f.slack = 0.006;
  return f;
}

/**
 * A bough thick with leaves that hang over one another like tiles. `rows`: `[[x, y, w], ...]` lines (points of the wall's frame) along which the leaves are
 * rooted, the upper ones first; `n` leaves a metre; `down` the way they hang.
 */
export function tiles(rows, { n = 16, len = 0.1, broad = 0.034, kind = 'plain', down = [0, -1, 0.35], out = [0, 0.3, 1], bend = 0.2, seed = 1, spread = 0.5, thick = 0.0055 } = {}) {
  const P = [];
  rows.forEach((row, r) => {
    let L = 0;
    for (let i = 1; i < row.length; i++) L += V.dist(row[i], row[i - 1]);
    const m = Math.max(1, Math.round(L * n)), S = spline(row, 60);
    for (let i = 0; i < m; i++) {
      const h = (k) => hash(i * 7 + r * 131, k, seed), p = S[Math.min(60, Math.max(0, Math.round(((i + 0.5 + 0.5 * (h(1) - 0.5)) / m) * 60)))], tilt = spread * 2 * (h(2) - 0.5);
      const d = V.norm([down[0] + tilt, down[1] + 0.35 * (h(3) - 0.5), down[2] + 0.5 * (h(4) - 0.5)]), l = len * (0.8 + 0.45 * h(5));
      P.push([leaf([p[0] + 0.012 * (h(6) - 0.5), p[1] + 0.03 * (h(7) - 0.5), p[2] + 0.02 * (h(8) - 0.5)], d, V.norm([out[0] + 0.7 * (h(9) - 0.5), out[1] + 0.4 * (h(10) - 0.5), out[2]]), l, broad * (0.85 + 0.3 * h(12)), { kind, bend: bend * (0.6 + 0.9 * h(13)), seed: seed * 100 + i, thick }), 0.0015]);
    }
  });
  return P;
}
/** Leaves strewn at given places: `[x, y, w, degrees in the plane of the wall (0 = up, clockwise), length]`. */
export const sprigs = (list, { kind = 'vine', broad = 0.5, bend = 0.3, tip = 0.35, seed = 1, thick = 0.0055 } = {}) => list.map(([x, y, z, deg, len], i) => {
  const a = deg * Math.PI / 180, d = [Math.sin(a), Math.cos(a), tip * (0.6 + 0.8 * hash(i, seed, 1))];
  return [leaf([x, y, z], d, [0.6 * (hash(i, seed, 2) - 0.5), 0.35 + 0.5 * (hash(i, seed, 3) - 0.5), 1], len, len * broad, { kind, bend, seed: seed * 50 + i, thick }), 0.0015];
});
/** A cluster of grapes hanging from `p`. */
export const grapes = (p, wdt, len, r) => { const G = []; for (let i = 0; i < 34; i++) { const t = (i + 0.5) / 34, a = i * 2.4, rr = wdt * Math.sin(Math.PI * Math.min(0.96, 0.22 + 0.76 * t)) ** 0.8; G.push(sphere([p[0] + rr * Math.cos(a), p[1] - t * len, p[2] + Math.max(-0.01, rr * Math.sin(a) * 0.85)], r * (0.9 + 0.2 * hash(i, 4)))); } return union(0.002, ...G); };
export { V, M3, sphere, ellipsoid, cone, box, tube, spline, union, add, carve, move, scale, displace, noise3, hash, smoothstep, castRay };
