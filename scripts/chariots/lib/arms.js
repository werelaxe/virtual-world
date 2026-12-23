/** Trophies in clay: shields with their reliefs, helmets, the trunk of armour, laurel and oak, and the flying Glories of the spandrels. */
import { V, M3, skirt, move, scale, add, carve, union, intersect, sphere, cone, torus, box, ellipsoid, limb, hash, lady, pinned, raised, soaring, wreath, laurel, TALL, smoothstep } from './lady.js';
import { lathe, standard } from './parts.js';
import { strap } from '../../horse-tamers/lib/clay.js';

const D = Math.PI / 180;
/** A flat convex plate, corners `[x, y]` anticlockwise, from z = -t to z = 0, with rounded edges. */
export function plate(pts, t, k = 0.012) {
  const n = pts.length, E = pts.map(([x, y], i) => { const [a, b] = pts[(i + 1) % n], l = Math.hypot(a - x, b - y); return [(b - y) / l, -(a - x) / l, ((b - y) * x - (a - x) * y) / l]; });
  const f = (x, y, z) => { let d = -Infinity; for (const e of E) { const v = e[0] * x + e[1] * y - e[2]; if (v > d) d = v; } const w = Math.abs(z + t / 2) - t / 2, a = Math.max(d + k, 0), b = Math.max(w + k, 0); return Math.min(Math.max(d, w) + k, 0) + Math.hypot(a, b) - k; };
  const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]);
  f.b = [Math.min(...X), Math.min(...Y), -t, Math.max(...X), Math.max(...Y), 0]; f.slack = 0;
  return f;
}
const outline = {
  hex: (w, h) => [[-w * 0.42, -h], [w * 0.42, -h], [w, -h * 0.36], [w, h * 0.36], [w * 0.42, h], [-w * 0.42, h], [-w, h * 0.36], [-w, -h * 0.36]],
  oval: (w, h) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * Math.PI; return [Math.sin(a) * w, -Math.cos(a) * h]; }),
};
const leaf = (at, dir, up, l, w, t = 0.019) => ellipsoid(V.mad(at, V.norm(dir), l * 0.55), [w, l * 0.6, t], M3.alongY(V.norm(dir), up));
/** A rosette of `n` petals facing +z. */
export function rosette(c, r, n = 5) {
  const list = [ellipsoid(c, [r * 0.26, r * 0.26, r * 0.3])];
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) { const a = (i + ring * 0.5) / n * 2 * Math.PI, q = ring ? 0.7 : 0.5; list.push(ellipsoid(V.add(c, [Math.sin(a) * r * q, Math.cos(a) * r * q, ring ? -r * 0.08 : r * 0.05]), [r * 0.3, r * 0.36, r * 0.14], M3.mul(M3.rotZ(-a / D), M3.rotX(-14)))); }
  return union(r * 0.05, ...list);
}
/**
 * A shield in the plane z = 0, its face to +z, `w` x `h` metres from edge to edge: a rim, a border of laurel, a round boss with a
 * rosette, above and below it a winged thunderbolt. `kind` hex or oval; `rich` 0 leaves only the boss.
 */
export function shield({ w = 0.9, h = 1.5, kind = 'hex', t = 0.07, rich = 1, dome = 0.05, seed = 1 } = {}) {
  const a = w / 2, b = h / 2, O = outline[kind], rim = 0.055 * Math.min(1.2, w), list = [];
  let f = plate(O(a, b), t);
  f = carve(f, [[move(plate(O(a - rim, b - rim * 1.2), t), null, [0, 0, t - 0.022]), 0.006]]);
  const swell = intersect(ellipsoid([0, 0, -0.02], [a * 0.98, b * 0.98, dome + 0.03]), plate(O(a - rim * 1.5, b - rim * 1.7), 0.4 + t), 0.01);
  list.push([swell, 0.015]);
  const R = Math.min(a * 0.44, 0.24), z = dome;
  list.push([torus([0, 0, z], R, R * 0.13, M3.rotX(90)), 0.004], [rosette([0, 0, z], R * 0.92), 0.004]);
  if (rich) {
    const P = O(a - rim * 2.9, b - rim * 3.1), n = P.length, L = [];
    let len = 0; const cum = P.map((p, i) => { const q = P[(i + 1) % n], v = len; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return v; });
    const m = Math.round(len / 0.085);
    for (let i = 0; i < m; i++) { const s = i / m * len; let j = n - 1; while (cum[j] > s) j--; const p = P[j], q = P[(j + 1) % n], u = (s - cum[j]) / Math.hypot(q[0] - p[0], q[1] - p[1]), at = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 0], up = at[0] > 0 ? 1 : -1, dir = V.norm([(q[0] - p[0]) * up, (q[1] - p[1]) * up, 0]), sd = V.cross([0, 0, 1], dir), lay = 0.012 + dome * 0.75 * Math.max(0, 1 - (at[0] / a) ** 2 - (at[1] / b) ** 2);
      for (const d of [1, -1]) L.push(leaf([at[0], at[1], lay + 0.006], V.mad(dir, sd, d * 0.75), [0, 0, 1], 0.07, 0.019)); if (hash(seed, i, 2) < 0.45) L.push(sphere(V.add(at, V.mad([0, 0, lay + 0.016], sd, 0.03 * (hash(seed, i, 3) - 0.5))), 0.013)); }
    for (const d of [1, -1]) {
      const y0 = d * (R + 0.02), y1 = d * (b - rim * 4.6), l = Math.abs(y1 - y0), r = Math.min(0.055, l * 0.2);
      if (l < 0.12) continue;
      for (let i = 0; i < 7; i++) L.push(ellipsoid([0, y0 + (y1 - y0) * (i + 0.5) / 7, z * 0.82 + 0.01], [r * (1.12 - 0.09 * i), l / 9, r * 0.8], M3.rotZ(24)));
      for (const q of [1, -1]) for (let i = 0; i < 5; i++) L.push(leaf([q * r * 0.8, y0 + d * l * (0.2 + 0.06 * i), z * 0.7], [q * (1 - 0.12 * i), d * (0.35 + 0.35 * i), 0], [0, 0, 1], Math.min(a * 0.5, 0.17) * (1 - 0.07 * i), 0.018, 0.011));
    }
    list.push([union(0.003, ...L), 0.004]);
  }
  return add(f, list);
}
/** The helmet of the great trophy: rolled brim with cheek pieces, a band of palmettes, a crown of acanthus and a nest of feathers. The brim's front is at y = 0, the rim `r` metres wide. */
export function helm(r = 0.38) {
  let f = lathe([[0, r], [0.05 * r, r * 1.02], [0.35 * r, r * 0.86], [0.62 * r, r * 0.8], [0.95 * r, r * 0.93], [1.02 * r, r * 0.96], [1.3 * r, r * 0.86], [1.62 * r, r * 0.52], [1.7 * r, r * 0.4]]);
  f = carve(f, [[ellipsoid([0, -0.02, 0], [r * 0.9, r * 0.75, r * 0.9]), 0.02]]);
  const L = [];
  for (let i = 0; i < 16; i++) { const a = i * 22.5 * D, u = [Math.sin(a), 0, Math.cos(a)], P = (k, y) => [u[0] * r * k, y * r, u[2] * r * k]; L.push(limb([[...P(0.98, 1.02), r * 0.07], [...P(0.95, 1.25), r * 0.13], [...P(0.78, 1.5), r * 0.12], [...P(0.66, 1.58), r * 0.06]])); for (let k = -1; k <= 1; k++) { const b = a + k * 0.1; L.push(cone([Math.sin(b * 1) * r * 0.86, 0.42 * r, Math.cos(b) * r * 0.86], [Math.sin(a + k * 0.2) * r * 0.9, (0.86 - 0.08 * Math.abs(k)) * r, Math.cos(a + k * 0.2) * r * 0.9], r * 0.022, r * 0.045)); } }
  for (let i = 0; i < 9; i++) { const a = i * 40 * D, u = [Math.sin(a), 0, Math.cos(a)]; L.push(limb([[u[0] * r * 0.2, 1.66 * r, u[2] * r * 0.2, r * 0.09], [u[0] * r * 0.34, 2.0 * r, u[2] * r * 0.34, r * 0.11], [u[0] * r * 0.5, 2.12 * r, u[2] * r * 0.5, r * 0.08]])); }
  for (const d of [1, -1]) L.push(leaf([d * r * 0.72, 0.02, r * 0.62], [d * 0.55, -0.75, 0.42], [d * 0.6, 0.2, 0.7], r * 0.5, r * 0.17, r * 0.05));
  return add(f, [[union(r * 0.02, ...L), r * 0.03], [torus([0, r * 0.05, 0], r * 1.0, r * 0.05), 0.01]]);
}
/** A broad spearhead with barbs. */
const point = (at, dir, l = 0.36) => { const Y = M3.alongY(V.norm(dir), [0, 0, 1]), P = (x, y) => [x * l, y * l], f = union(0.006, move(plate([P(-0.22, -0.04), P(0, -0.12), P(0.22, -0.04), P(0.12, 0.45), P(0, 1), P(-0.12, 0.45)], l * 0.09, 0.006), null, [0, 0, l * 0.045]), cone([0, 0, 0], [0, l * 0.96, 0], l * 0.085, l * 0.012), torus([0, -l * 0.1, 0], l * 0.08, l * 0.045)); return move(f, Y, at); };

/** The great trophy of the arch, 3.9 m high: a trunk in a cuirass under a feathered helmet, two shields at the shoulders, two before the skirt, more behind them, spears, an axe and an eagle. */
export function trophyA() {
  let f = skirt([[0.3, 0.42], [1.4, 0.48], [1.62, 0.55], [1.78, 0.6], [1.94, 0.5], [2.08, 0.37], [2.2, 0.36], [2.4, 0.42], [2.66, 0.46], [2.84, 0.4], [2.93, 0.24]].map(([y, r]) => [y, 0, 0, r, r * 0.62]), null, { hollow: 0, soft: 0.8, lid: 0.03 });
  const L = [], z = (y, x, k = 0.6) => 0.62 * Math.sqrt(Math.max(0.0001, k * k - x * x)), A = (e) => { L.push(e); };
  for (const d of [1, -1]) A([ellipsoid([0.2 * d, 2.63, 0.2], [0.2, 0.15, 0.12], M3.rotZ(12 * d)), 0.03]);
  A([torus([0, 2.74, 0.29], 0.1, 0.022, M3.rotX(76)), 0.005]); A([move(rosette([0, 0, 0], 0.09), M3.rotX(-14), [0, 2.74, 0.295]), 0.004]);
  for (const [y, r] of [[2.42, 0.42], [2.31, 0.385]]) for (let i = -5; i <= 5; i++) { const a = i * 0.21, q = [Math.sin(a) * r, y, Math.cos(a) * r * 0.62 + 0.012]; A([ellipsoid(q, [0.045, 0.052, 0.034], M3.rotY(a / D * 1.3)), 0.004]); }
  // belt: a palmette between two scrolls with rosettes, below it a fretted band
  for (const [i, s] of [[-2, 0.7], [-1, 0.9], [0, 1], [1, 0.9], [2, 0.7]]) A([leaf([0.03 * i, 1.74, z(0, 0.03 * i, 0.6) + 0.01], [0.42 * i, 1.0, 0.05], [0, 0, 1], 0.2 * s, 0.026, 0.02), 0.006]);
  for (const d of [1, -1]) { const c = [0.27 * d, 1.76, z(0, 0.27, 0.6) + 0.015]; A([rosette(c, 0.085, 6), 0.004]); A([strap(f, Array.from({ length: 22 }, (_, i) => { const a = i / 21 * 5.4 + 0.4, q = 0.12 + 0.1 * (i / 21) ** 2; return [c[0] - d * Math.cos(a) * q, c[1] - Math.sin(a) * q * 0.8, 1, 0.016]; }), 0.8), 0.005]); A([rosette([0.49 * d, 1.86, z(0, 0.49, 0.56)], 0.06, 6), 0.004]); }
  for (let i = -7; i <= 7; i++) { const a = i * 0.19; A([box([Math.sin(a) * 0.53, 1.55, Math.cos(a) * 0.53 * 0.62], [0.014, 0.075, 0.014], 0.004), 0.004]); }
  for (const y of [1.46, 1.64]) A([limb(Array.from({ length: 31 }, (_, i) => { const a = (i / 30 - 0.5) * 3.2; return [Math.sin(a) * 0.545, y, Math.cos(a) * 0.545 * 0.62, 0.02]; }), 60), 0.004]);
  for (let i = -3; i <= 3; i++) A([box([0.13 * i, 0.95, 0.27 - 0.012 * i * i], [0.055, 0.5, 0.03], 0.012), 0.004]);
  for (let i = -2; i <= 2; i++) A([cone([0.085 * i, 0, 0.12], [0.085 * i, 0.55, 0.12], 0.05, 0.05), 0.004], [cone([0.06 * i, 2.8, 0.05], [0.055 * i, 3.1, 0.05], 0.045, 0.045), 0.004]);
  f = add(f, L);
  const parts = [f, move(helm(0.39), M3.rotX(-6), [0, 3.02, 0.03])];
  for (const d of [1, -1]) {
    parts.push(move(shield({ w: 0.78, h: 1.5, seed: 3 + d }), M3.mul(M3.rotZ(-9 * d), M3.mul(M3.rotY(34 * d), M3.rotX(4))), [0.7 * d, 2.55, 0.26]));
    parts.push(move(shield({ w: 0.92, h: 1.56, seed: 5 + d }), M3.mul(M3.rotZ(-2 * d), M3.mul(M3.rotY(10 * d), M3.rotX(-8))), [0.49 * d, 0.79, 0.47]));
    parts.push(move(shield({ w: 1.06, h: 1.62, kind: 'oval', seed: 9 + d }), M3.mul(M3.rotZ(-5 * d), M3.rotY(26 * d)), [0.68 * d, 0.84, 0.05]));
    for (const [x, y] of [[1.0, 3.22], [0.62, 3.25]]) { const a = [x * d, y, -0.02], b = [x * 0.62 * d, 1.4, -0.05]; parts.push(cone(b, a, 0.028, 0.026), point(a, V.sub(a, b), 0.42)); }
  }
  // the axe with its rods, the eagle
  parts.push(cone([0.75, 0.9, -0.05], [1.02, 2.28, -0.05], 0.035, 0.03), ...[-1, 0, 1].map((i) => cone([0.62 + 0.07 * i, 1.0, -0.03], [0.86 + 0.07 * i, 2.1, -0.03], 0.034, 0.034)));
  parts.push(intersect(ellipsoid([1.08, 1.96, -0.03], [0.19, 0.27, 0.03]), box([1.12, 1.96, 0], [0.16, 0.4, 0.2], 0.01), 0.01));
  const E = []; for (let i = 0; i < 7; i++) E.push(leaf([-0.92 - 0.02 * i, 1.98 - 0.05 * i, 0.0], [-0.5 + 0.07 * i, -1, 0], [0, 0, 1], 0.5 - 0.035 * i, 0.055, 0.02)); parts.push(union(0.012, ...E, ellipsoid([-0.93, 2.02, 0.0], [0.13, 0.22, 0.09], M3.rotZ(20)), ellipsoid([-0.98, 2.24, 0.04], [0.065, 0.08, 0.06]), cone([-1.03, 2.24, 0.06], [-1.1, 2.2, 0.07], 0.028, 0.012)));
  return union(0.006, ...parts);
}
/** A leafy scroll: a stem of [x, y] points in the plane z = 0 with lobed leaves on both sides. */
function spray(pts, { n = 9, len = 0.26, w = 0.06, seed = 1, z = 0.05 } = {}) {
  const line = limb(pts.map(([x, y], i) => [x, y, z, 0.03 - 0.018 * i / (pts.length - 1)])), list = [], m = pts.length - 1;
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const t = Math.min(m - 0.001, (i + 0.5 + 0.25 * s) / n * m), k = Math.floor(t), u = t - k, a = pts[k], b = pts[k + 1], at = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z], dir = V.norm([b[0] - a[0], b[1] - a[1], 0]), o = V.cross([0, 0, 1], dir), v = V.norm(V.add(V.mad(dir, o, 0.95 * s), [0, 0, 0.35 * (hash(seed, i, s + 3) - 0.3)])), l = len * (0.75 + 0.4 * hash(seed, i, s)), q = V.norm(V.cross(v, [0, 0, 1]));
    list.push(leaf(at, v, [0, 0, 1], l, w * 0.72, 0.024));
    for (const c of [0.32, 0.62]) for (const e of [1, -1]) list.push(ellipsoid(V.add(V.mad(at, v, l * c), V.mul(q, e * w * 0.62)), [w * 0.5, w * 0.62, 0.02]));
  }
  return union(0.01, line, ...list);
}
/** The hanging trophy between the columns, 3.4 m high: a helmet with a crown of feathers over a long shield, oak above and laurel below on both sides. y = 0 at its foot. */
export function trophyB() {
  const S = move(shield({ w: 0.92, h: 1.72, dome: 0.08, t: 0.1 }), null, [0, 1.36, 0.14]), parts = [S, lathe([[0, 0.2], [0.1, 0.3], [0.2, 0.2], [0.3, 0.26]], { squash: 0.5 })];
  for (const d of [1, -1]) {
    parts.push(spray([[0.3, 2.0], [0.55, 1.82], [0.78, 1.95], [0.86, 2.2], [0.7, 2.36], [0.6, 2.22]].map(([x, y]) => [x * d, y]), { n: 8, len: 0.27, w: 0.075, seed: 2 }));
    parts.push(spray([[0.3, 1.25], [0.6, 1.4], [0.76, 1.62]].map(([x, y]) => [x * d, y]), { n: 5, len: 0.22, w: 0.06, seed: 4 }));
    parts.push(spray([[0.1, 0.34], [0.42, 0.45], [0.7, 0.68], [0.78, 0.98]].map(([x, y]) => [x * d, y]), { n: 8, len: 0.26, w: 0.07, seed: 7 }));
    parts.push(spray([[0.1, 0.3], [0.35, 0.18], [0.52, 0.06]].map(([x, y]) => [x * d, y]), { n: 5, len: 0.2, w: 0.055, seed: 5 }));
  }
  const H = [];
  for (let i = -5; i <= 5; i++) { const a = i * 0.3; H.push(limb([[Math.sin(a) * 0.22, 2.76, 0.1 + 0.16 * Math.cos(a), 0.05], [Math.sin(a) * 0.4, 2.76 + 0.2 * Math.cos(a * 0.8), 0.12 + 0.22 * Math.cos(a), 0.075], [Math.sin(a) * 0.5, 2.78 + 0.36 * Math.cos(a * 0.8), 0.12 + 0.3 * Math.cos(a), 0.05]])); }
  for (let i = 0; i < 6; i++) { const a = i * 60 * D; H.push(ellipsoid([Math.sin(a) * 0.09, 3.28 + 0.02 * (i % 2), 0.12 + Math.cos(a) * 0.09], [0.075, 0.11, 0.075])); }
  const dome = add(lathe([[2.26, 0.3], [2.34, 0.4], [2.46, 0.42], [2.66, 0.4], [2.9, 0.33], [3.12, 0.17], [3.2, 0.08]]), [[union(0.015, ...H), 0.015], [torus([0, 2.5, 0], 0.415, 0.03), 0.01], [torus([0, 2.35, 0], 0.4, 0.025), 0.01], ...Array.from({ length: 13 }, (_, i) => [rosette([Math.sin((i - 6) * 0.24) * 0.41, 2.425, Math.cos((i - 6) * 0.24) * 0.41], 0.04, 4), 0.003])]);
  parts.push(move(carve(dome, [[ellipsoid([0, 2.2, 0.05], [0.3, 0.2, 0.3]), 0.02]]), null, [0, 0, 0.02]), cone([0, 2.1, 0.05], [0, 2.4, 0.05], 0.17, 0.2));
  return union(0.008, ...parts);
}
/** An oak twig: three lobed leaves in a fan from `at` along `dir` in the plane of the wall, two acorns; `s` its length. */
function oak(at, dir, s = 0.5, seed = 1) {
  const u = V.norm(dir), list = [];
  for (const [i, a] of [[0, -46], [1, 2], [2, 44]]) {
    const w = V.norm(V.add(M3.apply(M3.rotZ(a + 14 * (hash(seed, i, 1) - 0.5)), u), [0, 0, 0.22 * hash(seed, i, 2)])), l = s * (i === 1 ? 1 : 0.78), q = V.norm(V.cross([0, 0, 1], w));
    list.push(ellipsoid(V.mad(at, w, l * 0.5), [l * 0.11, l * 0.5, 0.032], M3.alongY(w, [0, 0, 1])), limb([[...V.add(at, [0, 0, 0.02]), 0.018], [...V.add(V.mad(at, w, l * 0.9), [0, 0, 0.03]), 0.01]]));
    for (const [c, r] of [[0.3, 0.1], [0.52, 0.13], [0.74, 0.11]]) for (const e of [1, -1]) list.push(ellipsoid(V.add(V.mad(at, w, l * (c + 0.04 * e)), V.mul(q, e * l * 0.13)), [l * r, l * r * 0.85, 0.028]));
  }
  for (const e of [1, -1]) list.push(ellipsoid(V.add(V.mad(at, u, s * 0.24), [e * u[1] * 0.07, -e * u[0] * 0.07, 0.06]), [0.032, 0.045, 0.032]));
  return union(0.012, ...list);
}
/**
 * The leaning trophy over an arch, 4.2 m high and 3.6 m wide, for the side of the vault on its right: a trunk in a draped
 * cuirass under an open helmet with an oak crest, round it a many-sided shield above, a round one below, a large one on the
 * right, a sword, a standard with an eagle, a bundle of spears and quivers at the foot, twigs of oak between them. The wall is z = 0.
 */
export function trophyC() {
  const lean = M3.rotZ(-20), foot = [-0.42, 1.31, 0.2], at = (x, y, z = 0) => V.add(M3.apply(lean, [x, y, z]), foot);
  // the trunk, upright in its own frame: the skirt of straps, the belly, the breast
  const BODY = [[-0.02, 0.46], [0.12, 0.45], [0.5, 0.39], [0.62, 0.41], [0.8, 0.43], [1.1, 0.46], [1.34, 0.48], [1.5, 0.42], [1.6, 0.27], [1.72, 0.19]];
  let f = skirt(BODY.map(([y, r]) => [y, 0, 0, r, r * 0.7]), null, { hollow: 0.06, soft: 0.8, lid: 0.03 });
  // a point on the front of the trunk
  const on = (x, y, out = 0) => { let i = 0; while (i < BODY.length - 2 && BODY[i + 1][0] < y) i++; const [a, q] = BODY[i], [b, w] = BODY[i + 1], r = q + (w - q) * Math.min(1, Math.max(0, (y - a) / (b - a))), k = Math.min(0.985, Math.abs(x) / r); return [Math.sign(x) * k * r, y, 0.7 * r * Math.sqrt(1 - k * k) + out]; };
  const L = [], A = (e) => L.push(e);
  for (let i = -4; i <= 4; i++) { const a = i * 0.34, r = 0.43, z = Math.cos(a) * r * 0.72; A([box([Math.sin(a) * r, 0.24, z], [0.06, 0.25, 0.03], 0.014, M3.rotY(a / D)), 0.004]); A([ellipsoid([Math.sin(a) * (r + 0.03), 0.06, Math.cos(a) * (r + 0.03) * 0.72 + 0.01], [0.034, 0.045, 0.02], M3.rotY(a / D)), 0.004]); }
  // the lower edge of the cuirass dips in the middle over the belly; a belt of cloth over it
  for (const [y, r] of [[0.62, 0.028], [0.69, 0.018]]) A([limb(Array.from({ length: 33 }, (_, i) => { const t = i / 16 - 1; return [...on(0.42 * t, y - 0.13 * Math.max(0, 1 - (t / 0.55) ** 2) + 0.045 * Math.sin(t * 9)), r]; }), 64), 0.006]);
  A([ellipsoid(on(0, 0.8, -0.05), [0.22, 0.16, 0.09]), 0.04]); A([ellipsoid(on(0, 0.79, 0.045), [0.028, 0.034, 0.02]), 0.008]);
  for (const d of [1, -1]) A([ellipsoid(on(0.18 * d, 1.22, -0.03), [0.18, 0.13, 0.06], M3.rotZ(10 * d)), 0.05]);
  // the mantle: from the shoulder on the right it falls in folds across the breast and tucks under the arm on the left
  for (const [a, b, dip, r, x1] of [[1.5, 1.44, 0.05, 0.034, -0.4], [1.48, 1.3, 0.12, 0.044, -0.44], [1.45, 1.2, 0.2, 0.034, -0.45], [1.41, 1.02, 0.16, 0.052, -0.44], [1.37, 0.96, 0.26, 0.036, -0.4], [1.31, 0.82, 0.2, 0.046, -0.42]]) A([limb(Array.from({ length: 25 }, (_, j) => { const t = j / 24, x = 0.43 + (x1 - 0.43) * t, y = a + (b - a) * t - dip * Math.sin(Math.PI * t ** 0.8); return [...on(x, y, 0.004 + 0.022 * Math.sin(Math.PI * t)), r * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)))]; }), 48), 0.045]);
  for (const [y, r] of [[1.56, 0.05], [1.49, 0.04]]) A([limb([-0.34, -0.2, 0, 0.2, 0.36].map((x, i) => [...on(x, y - 0.02 * Math.abs(i - 2), 0.02), r])), 0.02]);
  f = add(f, L);
  // the short sleeve on the right with its folds, the arm-hole on the left
  const S = [[0.42, 1.42, 0.12], [0.6, 0.94, 0.22]], sl = add(cone(S[0], S[1], 0.13, 0.185), Array.from({ length: 5 }, (_, i) => { const a = -1.3 + i * 0.65, o = (r) => [Math.sin(a) * r, 0, Math.cos(a) * r]; return [limb([[...V.add(S[0], o(0.12)), 0.026], [...V.add(V.lerp(S[0], S[1], 0.5), o(0.155)), 0.036], [...V.add(S[1], o(0.17)), 0.044]]), 0.02]; }));
  const parts = [move(union(0.02, f, carve(sl, [[ellipsoid(V.add(S[1], [0.03, -0.1, 0.02]), [0.13, 0.14, 0.13]), 0.02]])), lean, foot)];
  // the post and the open helmet, a rolled brow, cheek pieces, a comb of oak
  parts.push(cone(at(0, 1.5, 0.02), at(0.06, 2.3, 0.0), 0.2, 0.2));
  const hf = M3.mul(M3.rotZ(-16), M3.mul(M3.rotX(8), M3.rotY(-10))), h = [0.2, 3.52, 0.24];
  let dome = ellipsoid([0, 0.04, -0.02], [0.41, 0.46, 0.43]);
  dome = carve(dome, [[ellipsoid([0, -0.36, 0.26], [0.27, 0.36, 0.42]), 0.02], [box([0, -0.62, 0], [0.6, 0.3, 0.6], 0.01), 0.02]]);
  const H = [], arc = (y, r, t, k = 1) => limb(Array.from({ length: 25 }, (_, i) => { const a = (i / 12 - 1) * 1.75; return [Math.sin(a) * r, y - 0.13 * (1 - Math.cos(a)) * k, Math.cos(a) * r - 0.01, t]; }), 48);
  H.push([arc(0.06, 0.43, 0.04), 0.015], [arc(0.14, 0.415, 0.022), 0.008], [arc(-0.01, 0.455, 0.026), 0.008]);
  for (let i = -3; i <= 3; i++) { const a = i * 0.36; H.push([leaf([Math.sin(a) * 0.4, 0.19, Math.cos(a) * 0.4], [Math.sin(a) * -0.25, 1, -0.35], [Math.sin(a), 0.3, Math.cos(a)], 0.17, 0.05, 0.02), 0.006]); }
  for (const d of [1, -1]) H.push([ellipsoid([0.35 * d, -0.25, 0.1], [0.06, 0.25, 0.17], M3.rotX(-14)), 0.02], [move(rosette([0, 0, 0], 0.075, 6), M3.rotY(66 * d), [0.4 * d, -0.06, 0.16]), 0.006], [limb(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 5.2, q = 0.15 - 0.009 * i; return [(0.4 + 0.012 * i) * d, 0.06 + Math.cos(a) * q, -0.12 + Math.sin(a) * q, 0.05 - 0.0015 * i]; }), 30), 0.02]);
  H.push([limb([[0, 0.42, 0.2, 0.05], [0, 0.56, 0.04, 0.08], [0, 0.54, -0.16, 0.09], [0, 0.34, -0.34, 0.07]]), 0.03]);
  parts.push(move(add(dome, H), hf, h), oak([0.24, 3.98, 0.26], [-0.12, 1, 0], 0.42, 3), oak([0.42, 3.92, 0.22], [0.55, 1, 0], 0.46, 5));
  // the shields: many-sided above, round below, the large one on the right
  parts.push(move(shield({ w: 0.98, h: 1.0, seed: 21 }), M3.mul(M3.rotZ(6), M3.mul(M3.rotY(-16), M3.rotX(-6))), [-0.84, 3.0, 0.2]));
  parts.push(move(shield({ w: 0.88, h: 1.06, kind: 'oval', seed: 23 }), M3.mul(M3.rotZ(-8), M3.rotY(-20)), [-0.95, 2.1, 0.2]));
  parts.push(move(shield({ w: 1.1, h: 1.3, seed: 25, dome: 0.08 }), M3.mul(M3.rotZ(-16), M3.mul(M3.rotY(16), M3.rotX(-4))), [0.72, 2.12, 0.24]));
  // the sword
  const p = [-0.87, 2.78, 0.34], q = [-0.78, 2.42, 0.38], e = [-0.5, 1.86, 0.36], u = V.norm(V.sub(q, p)), sd = V.norm(V.cross(u, [0, 0, 1]));
  parts.push(union(0.01, sphere(p, 0.075), cone(p, q, 0.05, 0.045), ...[0.25, 0.5, 0.75].map((t) => torus(V.lerp(p, q, t), 0.048, 0.012, M3.alongY(u, [0, 0, 1]))), limb([[...V.mad(q, sd, -0.27), 0.05], [...q, 0.055], [...V.mad(q, sd, 0.27), 0.05]]), sphere(V.mad(q, sd, 0.29), 0.06), sphere(V.mad(q, sd, -0.29), 0.06)), box(V.lerp(q, e, 0.5), [0.075, 0.34, 0.03], 0.012, M3.alongY(V.norm(V.sub(q, e)), [0, 0, 1])));
  // the standard
  const st = standard({ up: [0.62, 0.8, 0.05], face: [0, 0, 1], below: 0.75, ring: [0.84, 0.13], tablet: [0.38, 0.42, 0.26], top: 0.8, bird: 0.78 });
  parts.push(move(union(0.01, st.field, cone([0, 0.8, 0], [0, 1.3, 0], 0.03, 0.05)), st.R, [0.74, 2.7, 0.2]));
  // at the foot: butts of spears fanned to the left, a quiver with bands, two points, a second quiver
  for (const [a, b, c] of [[-1.13, 1.52, 0.055], [-1.04, 1.32, 0.06], [-0.93, 1.16, 0.062], [-0.8, 1.04, 0.06]]) { const k = [a, b, 0.1], o = [-0.45, 1.75, 0.16]; parts.push(cone(o, k, c * 0.8, c), torus(V.lerp(k, o, 0.12), c, 0.014, M3.alongY(V.norm(V.sub(k, o)), [0, 0, 1]))); }
  const qa = [-0.42, 1.5, 0.2], qb = [-0.66, 0.52, 0.17], qu = V.norm(V.sub(qb, qa));
  parts.push(cone(qa, V.lerp(qa, qb, 0.97), 0.15, 0.16), ...[[0.62, 0.028], [0.78, 0.034], [0.97, 0.03]].map(([t, r]) => torus(V.lerp(qa, qb, t), 0.165, r, M3.alongY(qu, [0, 0, 1]))), ...[-1, 0, 1].map((i) => cone(V.add(V.lerp(qa, qb, 0.5), [0.1 * i, 0, 0.12 - 0.03 * i * i]), V.add(V.lerp(qa, qb, 0.76), [0.1 * i, 0, 0.13 - 0.03 * i * i]), 0.028, 0.028)), cone(qb, V.mad(qb, qu, 0.26), 0.11, 0.05), sphere(V.mad(qb, qu, 0.27), 0.055));
  parts.push(cone([-0.34, 1.4, 0.2], [-0.38, 0.42, 0.16], 0.06, 0.07), sphere([-0.38, 0.38, 0.16], 0.075), cone([-0.16, 1.4, 0.18], [-0.18, 0.8, 0.16], 0.1, 0.12), torus([-0.18, 0.82, 0.16], 0.12, 0.03), torus([-0.175, 0.94, 0.165], 0.115, 0.02));
  // the oak
  for (const [i, [x, y, a, b, s]] of [[-0.78, 3.42, -0.1, 1, 0.42], [-1.12, 3.22, -0.9, 0.55, 0.42], [-1.2, 2.72, -1, -0.12, 0.4], [-1.12, 1.84, -0.85, -0.6, 0.42], [1.2, 2.14, 0.9, 0.5, 0.4], [0.9, 1.62, 0.5, -0.85, 0.36], [1.12, 2.66, 0.9, 0.5, 0.4], [0.0, 0.86, 0.75, -0.55, 0.4], [-0.74, 0.8, -1, -0.1, 0.36], [-0.72, 0.42, -0.55, -0.7, 0.44], [-0.4, 0.38, 0.7, -0.7, 0.4]].entries()) parts.push(oak([x, y, 0.08], [a, b, 0], s, 31 + i));
  const all = union(0.007, ...parts), b = all.b;
  return intersect(all, box([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, 0.95], [(b[3] - b[0]) / 2 + 0.1, (b[4] - b[1]) / 2 + 0.1, 0.97], 0.004), 0.004);
}
/**
 * A flying woman in high relief for a spandrel, facing to +x: `tilt` degrees her body leans forward, `yaw` how far she shows her profile,
 * `hand` where the wreath is held in her own frame, `wing` { up, trail, kind, len, s } in the final frame. Scaled to `h` metres when she stands.
 */
export function flyer({ h = 3.1, tilt = 36, yaw = 42, seed = 1, reach = {}, wing = {}, second = null, wreathN = [0, 0.2, 1], blow = 0.4, globe = 0, scarf = true, deep = 0.75, crown = true, spread = null, head = {} } = {}) {
  const g = lady({
    hip: { x: 0.0, lean: 0.06, turn: -6 }, legs: { L: { knee: [0.12, 0.6, 0.16], ankle: [0.12, 0.2, -0.16], toe: [0.1, -0.7, 0.8] }, R: { knee: [-0.1, 0.52, -0.02], ankle: [-0.1, 0.13, -0.3], toe: [-0.1, -0.8, 0.6], press: 1 } },
    arms: { L: { at: [0.36, 1.66, 0.42], dir: [0.35, 0.5, 0.75], back: [0.5, 0.6, -0.5], hint: [0.3, -1, 0], pose: 'hold', ...reach }, R: { at: [-0.42, 1.02, 0.1], dir: [-0.3, -0.9, 0.3], back: [-0.9, 0.2, 0.2], hint: [-0.8, 0, -1], pose: 'hold', ...second } },
    head: { yaw: -8, pitch: -4, ...head }, bust: { hair: { knot: [0.2, 1, 1.1] }, wear: crown ? [laurel({ size: 1.2 })] : [] },
    dress: { belt: 1.26, rays: 5, layers: [
      { y1: 1.27, y0: 0.84, ease: [0.012, 0.045], flare: [0.05, 0.06], shift: [0, -0.1], pleats: { n: 19, amp: 0.03, seed: seed + 3 }, hem: (t) => 0.03 * Math.sin(t * 7 + seed) },
      { y1: 1.0, y0: 0.06, ease: [0, 0.03], flare: [0.13, 0.24], shift: [0, -blow], power: 1.6, pleats: { n: 15, amp: 0.055, split: 0.1, seed: seed + 7, from: 0.4, wander: 0.5, drift: (t, v) => 0.4 * v * v * Math.sin(t + 0.5) }, hem: (t) => 0.06 * Math.sin(t * 5 + seed) + 0.08 * Math.max(0, -Math.cos(t)), hollow: 0.16, wall: 0.045 }] },
  });
  const S = h / TALL, Q = M3.mul(M3.rotZ(-tilt), M3.rotY(yaw)), O = [0, 0, 0], P = (p) => V.add(O, V.mul(M3.apply(Q, p), S));
  let f = scale(g.field, S); f = move(f, Q, O);
  const wL = P(g.A.L.W([0.0, 0.12, 0.0])), sh = P([-0.05, 1.42, -0.1]), w = wing.kind === 'soar' ? soaring({ len: wing.len || 1.05, thick: 0.017 }) : raised({ len: wing.len || 0.95, thick: 0.017 }), list = [];
  list.push([pinned(w, sh, wing.up || [-0.86, 0.5, -0.05], wing.trail || [-0.4, -0.9, 0], S * (wing.s || 1)), 0.02]);
  if (spread) list.push([pinned(w, V.add(P([0.06, 1.42, -0.1]), [0, 0, -0.1]), spread.up, spread.trail, S * (spread.s || 1)), 0.02]);
  list.push([wreath(V.add(wL, [0.09 * S, 0.02, 0.02]), wreathN, 0.1 * S, 0.026 * S, 18), 0.005]);
  if (scarf) { // a long scarf from the raised arm, blown in an S
    const a = P(V.lerp(g.sh.L, g.A.L.el, 0.75)), mk = (o, z) => limb([[0, 0, 0], [0.16, -0.5, 0.06], [0.1, -1.05, 0], [-0.24, -1.5, 0.05], [-0.42, -1.78, 0.02], [-0.2, -1.98, 0.05], [0.0, -1.8, 0.06]].map(([x, y, q], i) => [a[0] + (x + o * (i > 3 ? 0.6 : 1)) * S * 0.55, a[1] + y * S * 0.5, a[2] + q + z, 0.05 + 0.012 * Math.sin(i)]));
    list.push([union(0.03, mk(0, 0), mk(0.1, 0.03), mk(-0.1, 0.02), mk(0.2, 0)), 0.02]);
    const b = P([-0.16, 0.95, -0.16]), fly = (o, l) => limb([[0, 0, 0], [-0.4, 0.1, 0.03], [-0.8, 0.02 + o * 0.5, 0], [-1.1 * l, -0.16 + o, 0.05], [-1.2 * l, -0.4 + o, 0.02], [-1.0 * l, -0.5 + o, 0.04]].map(([x, y, q]) => [b[0] + x * S * 0.55, b[1] + (y + o * 0.6) * S * 0.55, b[2] + q, 0.06]));
    list.push([union(0.03, ...[-2, -1, 0, 1, 2].map((i) => fly(0.085 * i, 1 - 0.03 * i * i))), 0.025]);
  }
  f = add(f, list);
  if (globe) { const p = P([-0.1, 0.05, -0.34]); f = union(0.01, f, sphere([p[0], p[1] - globe * 0.92, p[2] * 0.6], globe)); }
  const cz = P([0, 1, 0])[2], b = f.b, k = deep;
  const flat = (x, y, z) => f(x, y, z / k + cz) * k;
  flat.b = [b[0], b[1], (b[2] - cz) * k, b[3], b[4], (b[5] - cz) * k]; flat.slack = f.slack || 0;
  return flat;
}
void smoothstep;
