/**
 * The low sculpture of the gate of the Admiralty: the band of trophies under the great arch with the two-headed eagle in the middle (I. I. Terebenev, 1812), the
 * fasces in laurel on the two piers, the panels of three wreaths and two torches. Stucco after photographs of the gate from the street.
 *
 *   trophies   the arch itself is the frame: metres, x from the middle of the arch, y up from its springing, z out of the wall; r 3.0 to 4.06
 *   fasces     a bundle of rods with an axe under crossed ribbons between two boughs of laurel; 5.1 m, y from the foot
 *   wreaths    a panel 3.4 x 1.42 m, its middle at x = 0, y from the foot
 */
import { cuirass } from './roof/things.js';
import { disc, staff, limb, side, V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, intersect, move, scale, spline, hash } from './lib/roof.js';
import { leaf, wing, sprigs } from './lib/fauna.js';

const D = Math.PI / 180, R0 = 3.0, R1 = 4.06, RM = (R0 + R1) / 2;
const flat = (f, k = 0.45) => { const g = (x, y, z) => f(x, y, z / k) * k; g.b = [f.b[0], f.b[1], f.b[2] * k, f.b[3], f.b[4], f.b[5] * k]; g.slack = f.slack; return g; };
/** Sets a thing on the band: `deg` from the crown to the right, `r` from the middle of the arch, `turn` against the radius, `out` before the wall. */
const on = (deg, r, turn, f, s = 1, out = 0.05, k = 0.5) => move(flat(scale(f, s), k), M3.rotZ(-deg + turn), [Math.sin(deg * D) * r, Math.cos(deg * D) * r, out]);
const both = (fn) => [fn(-1), fn(1)];

/* ---------------------------------------------------------------------------------------------- things of the band, about a metre, y up, z out */

function helmet(plume = 1) {
  let f = ellipsoid([0, 0.05, 0], [0.24, 0.27, 0.24]);
  f = add(f, [[ellipsoid([0.2, -0.02, 0.06], [0.17, 0.05, 0.18], M3.rotZ(-22)), 0.03], [ellipsoid([-0.05, -0.17, 0.04], [0.17, 0.13, 0.19]), 0.04], [torus([0, 0.0, 0], 0.243, 0.022, M3.rotX(0)), 0.01]]);
  const H = Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = (60 + t * 170) * D, r = 0.27; return limb([[Math.cos(a) * r * 0.96, 0.05 + Math.sin(a) * r, 0.02, 0.05], [Math.cos(a + 0.2) * (r + 0.13 * plume), 0.05 + Math.sin(a + 0.2) * (r + 0.13 * plume), 0.05, 0.062], [Math.cos(a + 0.5) * (r + 0.2 * plume), 0.05 + Math.sin(a + 0.5) * (r + 0.19 * plume), 0.03, 0.02]]); });
  return carve(add(f, [[union(0.012, ...H), 0.015]]), [[ellipsoid([0.17, -0.1, 0.2], [0.09, 0.035, 0.09]), 0.01]]);
}
/** A long shield: `kind` oval with a face in rays, octagon with a rim and scrolls. */
function shield(kind = 'oval', w = 0.36, h = 0.52) {
  const E = (x, y) => (kind === 'oval' ? (Math.hypot(x / w, y / h) - 1) * w : Math.max(Math.abs(x) - w, Math.abs(y) - h, (Math.abs(x) + Math.abs(y) * 0.8 - w - h * 0.52) * 0.78));
  const dome = (x, y) => 0.16 * (1 - Math.min(1, (x / w) ** 2 * 0.5 + (y / h) ** 2 * 0.5)), f = (x, y, z) => { const e = E(x, y), rim = 0.035 * Math.exp(-(((e + 0.035) / 0.022) ** 2)) - 0.02 * Math.exp(-(((e + 0.09) / 0.02) ** 2)); return Math.max(e, z - dome(x, y) - rim, -z - 0.1) * 0.7; };
  f.b = [-w, -h, -0.1, w, h, 0.24]; f.slack = 0.01;
  if (kind === 'plain') return f;
  if (kind !== 'oval') return add(f, [...both((s) => [torus([s * 0.1, 0.2, 0.15], 0.07, 0.02, M3.rotX(90)), 0.01]), ...both((s) => [torus([s * 0.1, -0.2, 0.15], 0.07, 0.02, M3.rotX(90)), 0.01]), [ellipsoid([0, 0, 0.16], [0.1, 0.1, 0.05]), 0.02]]);
  const face = add(ellipsoid([0, 0.02, 0.16], [0.095, 0.125, 0.07]), [[ellipsoid([0, 0.0, 0.225], [0.018, 0.04, 0.025]), 0.012], ...both((s) => [ellipsoid([s * 0.04, 0.045, 0.215], [0.03, 0.01, 0.014]), 0.006]), [ellipsoid([0, -0.055, 0.21], [0.03, 0.011, 0.014]), 0.006]]);
  const rays = Array.from({ length: 18 }, (_, i) => { const a = i * 20 * D, l = i % 2 ? 0.2 : 0.25; return limb([[Math.sin(a) * 0.1, 0.02 + Math.cos(a) * 0.12, 0.155, 0.024], [Math.sin(a) * l, 0.02 + Math.cos(a) * l * 1.25, 0.15, 0.006]]); });
  return add(f, [[face, 0.015], ...rays.map((q) => [q, 0.006])]);
}
/** The tail of a sea beast rolled up like a horn, in scales. */
function tail() {
  const P = spline([[0.42, -0.36, 0.05, 0.05], [0.5, -0.05, 0.05, 0.12], [0.36, 0.24, 0.05, 0.2], [0.02, 0.33, 0.06, 0.23], [-0.32, 0.14, 0.07, 0.17], [-0.36, -0.16, 0.08, 0.115], [-0.16, -0.27, 0.1, 0.075], [-0.02, -0.14, 0.12, 0.045], [-0.1, -0.05, 0.12, 0.03]], 40);
  const S = [];
  for (let i = 3; i < 27; i++) { const p = P[i], q = P[i + 1], t = V.norm([q[0] - p[0], q[1] - p[1], 0]), n = [-t[1], t[0], 0], m = 5; for (let j = 0; j < m; j++) { const a = ((j + (i % 2) * 0.5) / (m - 0.5)) * 2.4 - 1.2, r = p[3]; S.push([ellipsoid([p[0] + n[0] * Math.sin(a) * r, p[1] + n[1] * Math.sin(a) * r, p[2] + Math.cos(a) * r * 0.97], [r * 0.3, r * 0.3, r * 0.12]), 0.004]); } }
  const fins = Array.from({ length: 5 }, (_, i) => { const a = (-60 + i * 24) * D; return limb([[0.42, -0.36, 0.05, 0.04], [0.42 + Math.sin(a) * 0.16, -0.36 - Math.cos(a) * 0.16, 0.07, 0.036], [0.42 + Math.sin(a) * 0.3, -0.36 - Math.cos(a) * 0.27, 0.05, 0.01]]); });
  return add(limb(P), [...S, ...fins.map((f) => [f, 0.012])]);
}
const barrel = (l = 0.9, r = 0.1) => union(0.008, cone([0, -l / 2, 0.06], [0, l / 2, 0.06], r * 1.2, r * 0.85), ...[-0.5, -0.32, 0.0, 0.34, 0.47].map((t, i) => torus([0, t * l, 0.06], r * (1.14 - 0.3 * (t + 0.5)), 0.02 + 0.012 * (i === 4), M3.rotX(0))), sphere([0, -l * 0.56, 0.06], r * 0.55));
const drum = () => { const Z = []; for (let i = 0; i < 9; i++) { const a = (i * 40) * D, b = a + 20 * D, q = (t, y) => [Math.sin(t) * 0.235, y, Math.cos(t) * 0.235, 0.012]; Z.push(limb([q(a, 0.15), q(b, -0.15)]), limb([q(b, -0.15), q(a + 40 * D, 0.15)])); } return union(0.006, cone([0, -0.17, 0], [0, 0.17, 0], 0.225, 0.225), torus([0, 0.18, 0], 0.225, 0.034, M3.rotX(0)), torus([0, -0.18, 0], 0.225, 0.034, M3.rotX(0)), ...Z); };
const anchor = () => union(0.012, cone([0, -0.5, 0.05], [0, 0.46, 0.05], 0.045, 0.036), torus([0, 0.55, 0.05], 0.09, 0.024, M3.rotX(90)), cone([-0.26, 0.36, 0.05], [0.26, 0.36, 0.05], 0.03, 0.03), limb(spline([[-0.36, -0.2, 0.05, 0.02], [-0.3, -0.4, 0.05, 0.045], [0, -0.52, 0.05, 0.055], [0.3, -0.4, 0.05, 0.045], [0.36, -0.2, 0.05, 0.02]], 16)), ...both((s) => ellipsoid([s * 0.34, -0.24, 0.05], [0.085, 0.1, 0.03], M3.rotZ(s * -28))));
const sword = (l = 1.1) => union(0.006, cone([0, -l * 0.5, 0.05], [0, l * 0.22, 0.05], 0.014, 0.05), box([0, l * 0.24, 0.05], [0.13, 0.022, 0.035], 0.012), cone([0, l * 0.26, 0.05], [0, l * 0.42, 0.05], 0.028, 0.032), sphere([0, l * 0.45, 0.05], 0.045));
const rope = (pts, r = 0.032) => { const P = spline(pts, pts.length * 9), Q = [0, Math.PI].map((ph) => limb(P.map((p, i) => [p[0] + Math.sin(i * 1.05 + ph) * r * 0.55, p[1] + Math.cos(i * 1.05 + ph) * r * 0.55, p[2] + Math.cos(i * 0.8 + ph) * r * 0.3, r * 0.68]))); return union(0.003, ...Q); };
const spray = (n, len, seed, arc = 120) => union(0.004, ...sprigs(Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - 0.5) * arc; return [Math.sin(a * D) * 0.06, Math.cos(a * D) * 0.06, 0.05 + 0.04 * hash(i, seed), a, len * (0.8 + 0.4 * hash(i, seed, 3))]; }), { kind: 'laurel', broad: 0.2, bend: 0.2, tip: 0.3, seed, thick: 0.014 }).map((q) => q[0]));

/** A flag that hangs from the top of the band in deep straight folds, the lower hem drawn to one side. */
function cloth(w, h, seed, lean = 0.2) {
  const k = 5 + Math.floor(hash(seed, 1) * 2.5), ph = hash(seed, 2) * 6;
  const f = (x, y, z) => {
    const v = (h / 2 - y) / h, c = lean * v * v * h, W = (w / 2) * (0.86 + 0.24 * v), u = (x - c) / W, q = (u + 0.13 * Math.sin(2.2 * v + ph)) * k * Math.PI / 2;
    const s = 0.105 + (0.022 + 0.03 * v) * (Math.cos(q + ph) + 0.35 * Math.cos(2.1 * q + ph * 2)) + 0.05 * v, hem = 0.05 * Math.sin(3.1 * u + ph) + 0.09 * u;
    return Math.max((Math.abs(u) - 1) * W, y - h / 2, -h / 2 + hem - y, z - s, s - 0.05 - z) * 0.55;
  };
  f.b = [-w * 0.62, -h * 0.66, -0.02, w * 0.62 + Math.abs(lean) * h, h * 0.52, 0.32]; if (lean < 0) f.b[0] -= Math.abs(lean) * h; f.slack = 0.01;
  return union(0.01, f, box([0, h / 2, 0.09], [w * 0.44, 0.022, 0.05], 0.015));
}
const book = () => union(0.004, box([0, 0, 0.09], [0.2, 0.15, 0.06], 0.01), box([0, 0, 0.155], [0.15, 0.1, 0.008], 0.004), sphere([0, 0, 0.15], 0.045));
const wheel = () => union(0.006, torus([0, 0, 0.1], 0.2, 0.034, M3.rotX(90)), sphere([0, 0, 0.1], 0.06), ...[0, 45, 90, 135].map((a) => { const s = Math.sin(a * D) * 0.2, c = Math.cos(a * D) * 0.2; return cone([-s, -c, 0.1], [s, c, 0.1], 0.02, 0.02); }));

/** The Russian eagle of the middle, 1.35 m from wing tip to wing tip and a little more: two crowned heads, the shield with St George, sceptre and orb. */
function eagle() {
  const L = [];
  let f = union(0.05, ellipsoid([0, 0.02, 0.08], [0.23, 0.33, 0.16]), ellipsoid([0, -0.28, 0.06], [0.13, 0.2, 0.1]));
  for (const s of [-1, 1]) {
    const edge = [[0.16, 0.12, 0.08], [0.36, 0.1, 0.1], [0.56, 0.28, 0.09], [0.8, 0.5, 0.06], [1.0, 0.68, 0.04]].map(([x, y, z]) => [x * s, y, z]), tips = [[0.2, -0.3, 0.07], [0.42, -0.28, 0.07], [0.66, -0.12, 0.05], [0.92, 0.16, 0.04], [1.08, 0.6, 0.03]].map(([x, y, z]) => [x * s, y, z]);
    f = add(f, [[wing(edge, tips, { n: 15, w: 0.05, out: [0, 0.2, 1] }), 0.012]]);
    // the neck in a bow, the head looks outwards with an open beak
    L.push([limb(spline([[s * 0.06, 0.22, 0.08, 0.13], [s * 0.15, 0.4, 0.1, 0.092], [s * 0.18, 0.53, 0.12, 0.072], [s * 0.22, 0.62, 0.13, 0.07]], 12)), 0.02], [ellipsoid([s * 0.27, 0.65, 0.13], [0.095, 0.068, 0.07]), 0.015], [limb([[s * 0.34, 0.665, 0.13, 0.036], [s * 0.42, 0.66, 0.13, 0.026], [s * 0.45, 0.61, 0.13, 0.009]]), 0.008], [limb([[s * 0.34, 0.625, 0.13, 0.024], [s * 0.42, 0.6, 0.13, 0.01]]), 0.004]);
    for (let r = 0; r < 5; r++) for (let j = -1; j <= 1; j++) { const p = V.lerp([s * 0.09, 0.28, 0.17], [s * 0.2, 0.58, 0.19], r / 4); L.push([limb([[p[0] + j * 0.05, p[1] + 0.02, p[2] - Math.abs(j) * 0.025, 0.026], [p[0] + j * 0.06, p[1] - 0.07, p[2] - Math.abs(j) * 0.02, 0.012]]), 0.003]); }
    const crown = (x, y, k) => union(0.006, torus([x, y, 0.12], 0.075 * k, 0.018 * k, M3.rotX(0)), ...[-1, -0.4, 0.4, 1].map((q) => limb([[x + q * 0.075 * k, y, 0.16, 0.017 * k], [x + q * 0.1 * k, y + 0.07 * k, 0.16, 0.022 * k], [x + q * 0.02, y + 0.13 * k, 0.15, 0.014 * k]])), sphere([x, y + 0.14 * k, 0.14], 0.026 * k), box([x, y + 0.2 * k, 0.14], [0.012 * k, 0.045 * k, 0.012], 0.004), box([x, y + 0.205 * k, 0.14], [0.032 * k, 0.012 * k, 0.012], 0.004));
    L.push([crown(s * 0.26, 0.74, 0.95), 0.006]); if (s > 0) L.push([crown(0, 0.76, 1.5), 0.006]);
    // the talons with the sceptre at her right, the orb at her left
    L.push([limb([[s * 0.12, -0.16, 0.12, 0.085], [s * 0.3, -0.24, 0.14, 0.055], [s * 0.5, -0.2, 0.15, 0.04], [s * 0.6, -0.15, 0.16, 0.05]]), 0.02]);
  }
  L.push([union(0.006, cone([-0.6, -0.42, 0.17], [-0.62, 0.22, 0.17], 0.024, 0.03), sphere([-0.62, 0.26, 0.17], 0.045), box([-0.62, 0.36, 0.17], [0.014, 0.06, 0.014], 0.004), box([-0.62, 0.37, 0.17], [0.045, 0.014, 0.014], 0.004)), 0.008]);
  L.push([union(0.006, sphere([0.62, -0.13, 0.16], 0.115), torus([0.62, -0.13, 0.16], 0.117, 0.014, M3.rotX(0)), box([0.62, 0.05, 0.16], [0.014, 0.075, 0.014], 0.004), box([0.62, 0.06, 0.16], [0.05, 0.014, 0.014], 0.004)), 0.008]);
  const tailF = [-34, -20, -7, 7, 20, 34].map((a, i) => limb([[0, -0.38, 0.1, 0.045], [Math.sin(a * D) * 0.14, -0.38 - Math.cos(a * D) * 0.13, 0.12 + 0.02 * (i % 2), 0.05], [Math.sin(a * D) * 0.25, -0.38 - Math.cos(a * D) * 0.24, 0.09, 0.018]]));
  L.push(...tailF.map((q) => [q, 0.006]));
  const sh = move(shield('plain', 0.15, 0.2), M3.rotZ(0), [0, 0.1, 0.2]), george = [ellipsoid([0, 0.11, 0.375], [0.07, 0.035, 0.025], M3.rotZ(10)), ellipsoid([0.01, 0.17, 0.375], [0.025, 0.045, 0.02]), cone([0.05, 0.21, 0.375], [-0.06, 0.03, 0.375], 0.009, 0.007)];
  L.push([sh, 0.006], ...george.map((q) => [q, 0.006]), ...[45, -45].map((a) => [move(box([0, 0, 0], [0.022, 0.13, 0.016], 0.006), M3.rotZ(a), [0, -0.2, 0.235]), 0.006]));
  return add(f, L);
}

/** The whole band: the eagle over the crown, then to each side, no two halves alike: a flag, arms, a flag, a shield. */
function trophies() {
  const e = move(flat(eagle(), 0.8), M3.rotY(0), [0, RM + 0.02, 0.13]), P = [e];
  const flag = (deg, turn, s, seed, mirror) => union(0.006, on(deg, RM - 0.02, turn, cloth(0.8, 0.98, seed, -0.24 * mirror), s, 0.03, 0.9), on(deg - mirror * 4, RM, turn + mirror * 62, staff([0, -0.62, 0], [0, 0.62, 0], { r: 0.024, tip: 0.2 }), 1, 0.1), on(deg + mirror * 5, RM + 0.42, turn + mirror * 74, staff([0, -0.5, 0], [0, 0.5, 0], { r: 0.022, tip: 0.18 }), 1, 0.06));
  // right half
  P.push(flag(17.5, -6, 0.98, 2, 1), on(25, RM - 0.12, 40, sword(1.0), 1, 0.12), on(29, RM + 0.2, 30, spray(9, 0.34, 3)), on(32.5, RM - 0.16, 10, helmet(1.1), 1.0, 0.1, 0.62), flag(36.5, 16, 0.92, 5, 1), on(43, RM + 0.26, 60, barrel(0.75, 0.075), 1, 0.08),
    on(49, RM + 0.1, 10, disc(0.4, { dome: 0.16 }), 1, 0.05, 0.62), on(50, RM - 0.3, 74, barrel(0.85, 0.095), 1, 0.12), on(57, RM + 0.33, 20, spray(9, 0.3, 7)), on(58, RM - 0.12, 25, scale(cuirass(), 0.36), 1, 0.06, 0.6), flag(63, 22, 0.95, 8, 1), on(69, RM + 0.2, -20, drum(), 0.8, 0.09), on(71, RM - 0.3, 35, anchor(), 0.62, 0.1),
    on(76, RM - 0.32, -30, spray(9, 0.3, 11)), on(81.5, RM + 0.12, -4, shield('octagon', 0.37, 0.5), 1, 0.05, 0.85), on(83, RM - 0.32, 60, helmet(0.9), 0.72, 0.13, 0.62), on(76, RM + 0.36, 50, sword(0.8), 1, 0.1));
  for (const s of [-1, 1]) P.push(on(s * 10.6, RM - 0.2, s * -38, anchor(), 0.62, 0.05), on(s * 11, RM - 0.02, s * 10, rope([[0.1, -0.42, 0.05], [-0.1, -0.2, 0.06], [0.06, 0.05, 0.07], [-0.02, 0.35, 0.05]], 0.028), 1, 0.12), on(s * 21, RM - 0.42, s * -70, rope([[0, -0.4, 0.05], [0.05, -0.1, 0.07], [-0.05, 0.15, 0.07], [0.02, 0.42, 0.05]], 0.034), 1, 0.13));
  P.push(on(41.5, RM - 0.05, 0, wheel(), 0.62, 0.1), on(45.5, RM + 0.36, 12, book(), 0.7, 0.06), on(54, RM + 0.22, 20, helmet(0.8), 0.6, 0.12, 0.62), on(66, RM - 0.2, 30, wheel(), 0.7, 0.12), on(73.5, RM - 0.02, 14, book(), 0.9, 0.12), on(54, RM - 0.38, 30, disc(0.17, { dome: 0.08 }), 1, 0.13));
  P.push(on(-31.5, RM + 0.33, 10, book(), 0.9, 0.08), on(-36.5, RM + 0.02, 0, wheel(), 0.8, 0.1), on(-41, RM - 0.36, -30, spray(9, 0.26, 23)), on(-51, RM + 0.02, -20, disc(0.18, { dome: 0.08 }), 1, 0.13), on(-55, RM - 0.38, -30, spray(9, 0.28, 24)), on(-65.5, RM + 0.06, -10, book(), 0.8, 0.11), on(-76, RM - 0.08, 10, wheel(), 0.75, 0.13), on(-78, RM + 0.36, -20, helmet(0.7), 0.55, 0.1, 0.62));
  // left half
  P.push(flag(-17.5, 6, 0.98, 4, -1), on(-24.5, RM + 0.16, -52, barrel(0.8, 0.08), 1, 0.1), on(-26, RM - 0.26, -70, rope([[0, -0.5, 0.05], [0.12, -0.2, 0.06], [-0.08, 0.1, 0.07], [0.1, 0.45, 0.05]]), 1, 0.12), on(-29, RM + 0.05, 20, disc(0.24, { dome: 0.12 }), 1, 0.12, 0.62), on(-33, RM + 0.26, -20, spray(9, 0.32, 13)), on(-34, RM - 0.2, -60, spray(11, 0.34, 14)),
    on(-38, RM + 0.2, -75, sword(1.0), 1, 0.12), flag(-44, -20, 0.98, 9, -1), on(-46.5, RM - 0.24, -48, barrel(0.9, 0.1), 1, 0.14), on(-52, RM + 0.34, -10, drum(), 0.62, 0.08), on(-60, RM + 0.04, -36, tail(), 0.92, 0.07, 0.6), on(-67.5, RM - 0.3, 20, spray(9, 0.3, 17)), on(-69.5, RM + 0.26, -60, barrel(0.6, 0.085), 1, 0.1), on(-71.5, RM - 0.12, 0, disc(0.2, { dome: 0.1 }), 1, 0.13, 0.62), on(-73.5, RM + 0.08, 30, drum(), 0.72, 0.08),
    on(-82, RM - 0.2, 6, shield('oval', 0.3, 0.44), 1, 0.05, 0.85), on(-82.5, RM + 0.3, -14, helmet(1.0), 0.86, 0.1, 0.62), on(-77, RM - 0.38, 40, spray(7, 0.26, 19)), on(-87, RM + 0.32, 80, spray(7, 0.26, 21)));
  // a ground of small things under them, and the edge of the band
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const a = s * (15 + i * 5.1), q = hash(i, s + 3); P.push(on(a, RM + (q - 0.5) * 0.55, 90 * hash(i, 5, s + 2) - 45, i % 3 === 0 ? staff([0, -0.45, 0], [0, 0.45, 0], { r: 0.024, tip: 0.2 }) : i % 3 === 1 ? spray(7, 0.26, 40 + i + s) : cone([0, -0.35, 0], [0, 0.35, 0], 0.06, 0.05), 1, 0.03)); }
  const G = (x, y, z) => { const r = Math.hypot(x, y); return Math.max(R0 + 0.02 - r, r - R1 + 0.02, z - 0.03, -z - 0.05, -y + 0.02); };
  G.b = [-R1, 0, -0.05, R1, R1, 0.04]; G.slack = 0.01;
  const all = union(0.008, G, ...P), cut = (x, y, z) => Math.max(all(x, y, z), -y + 0.02, Math.abs(x) < 1.25 ? -9 : Math.hypot(x, y) - R1 - 0.0);
  cut.b = [-R1, 0, -0.05, R1, R1 + 0.75, 0.5]; cut.slack = 0.01;
  return cut;
}

/** One bough that climbs beside the bundle, with leaves in threes, crossing it under the ribbon. */
function fasces() {
  const H = 5.1, L = [], top = H - 0.62;
  let f = null;
  for (let i = 0; i < 7; i++) { const a = (-75 + i * 25) * D; const c = cone([Math.sin(a) * 0.185, 0.02, Math.cos(a) * 0.13], [Math.sin(a) * 0.185, top - 0.16, Math.cos(a) * 0.13], 0.043, 0.043); f = f ? union(0.004, f, c) : c; }
  L.push([box([0, (top - 0.16) / 2, 0.02], [0.18, (top - 0.18) / 2, 0.1], 0.02), 0.004]);
  for (const y of [0.1, top - 0.14, top - 0.05, top + 0.03]) L.push([box([0, y, 0.05], [0.235 + 0.02 * (y > top), 0.038, 0.17], 0.02), 0.006]);
  // the axe: a point, a blade to one side and a spike to the other
  L.push([cone([0, top, 0.08], [0, H - 0.18, 0.08], 0.05, 0.036), 0.01], [ellipsoid([0, H - 0.1, 0.08], [0.05, 0.13, 0.03]), 0.01]);
  const blade = intersect(ellipsoid([0.02, H - 0.36, 0.08], [0.26, 0.2, 0.035]), side([0, H - 0.3, 0.08], [-1, 0, 0]), 0.01); L.push([blade, 0.01], [limb([[0, H - 0.34, 0.08, 0.05], [-0.14, H - 0.36, 0.08, 0.04], [-0.24, H - 0.4, 0.08, 0.012]]), 0.01]);
  // crossed ribbons
  for (const y of [1.0, 2.55]) for (const s of [-1, 1]) L.push([limb(spline([[-0.23 * s, y - 0.2, 0.08, 0.045], [-0.1 * s, y - 0.09, 0.18, 0.05], [0.1 * s, y + 0.09, 0.185, 0.05], [0.23 * s, y + 0.2, 0.08, 0.045]], 14)), 0.008]);
  for (const s of [-1, 1]) {
    const P = spline([[0.08 * s, 0.3, 0.14], [0.36 * s, 0.75, 0.07], [0.3 * s, 1.25, 0.07], [0.5 * s, 1.75, 0.06], [0.3 * s, 2.4, 0.09], [0.44 * s, 2.9, 0.06], [0.54 * s, 3.4, 0.06], [0.38 * s, 3.9, 0.06], [0.42 * s, 4.35, 0.06]], 70);
    L.push([limb(P.map((p, i) => [...p, 0.03 - 0.016 * i / 70])), 0.008]);
    for (let i = 5; i < 70; i += 6) { const p = P[i], q = P[Math.min(69, i + 1)], a = Math.atan2(q[0] - p[0], q[1] - p[1]) / D, o = i % 12 < 6 ? 1 : -1; for (const [d, l] of [[o * 58, 0.27], [o * 20, 0.29], [o * 96, 0.23]]) L.push([leaf([p[0], p[1], p[2] + 0.01], [Math.sin((a + d) * D), Math.cos((a + d) * D), 0.3], [0, 0.2, 1], l, l * 0.3, { kind: 'laurel', bend: 0.25, thick: 0.013, seed: i + s }), 0.003]); }
    for (let i = 0; i < 3; i++) { const p = P[69], a = (i - 1) * 45; L.push([leaf(p, [Math.sin(a * D), Math.cos(a * D), 0.3], [0, 0, 1], 0.26, 0.075, { kind: 'laurel', bend: 0.25, thick: 0.013, seed: i }), 0.003]); }
  }
  return add(f, L);
}

/** Three wreaths tied with ribbons, two burning torches between them, a sunk ground in a plain frame. */
function wreaths() {
  const W = 1.7, H = 1.42, L = [];
  let f = union(0.004, box([0, H / 2, -0.02], [W, H / 2, 0.03], 0.004), ...both((s) => box([s * (W - 0.035), H / 2, 0.03], [0.035, H / 2, 0.05], 0.006)), box([0, 0.035, 0.03], [W, 0.035, 0.06], 0.006), box([0, H - 0.035, 0.03], [W, 0.035, 0.06], 0.006));
  for (const x of [-1.08, 0, 1.08]) {
    const c = [x, H / 2 - 0.02], r = 0.4;
    L.push([torus([c[0], c[1], 0.05], r, 0.045, M3.rotX(90)), 0.01]);
    for (let i = 0; i < 26; i++) for (const o of [-1, 0, 1]) { const t = (i + 0.3 * o) / 26, s = t < 0.5 ? 1 : -1, a = t * 2 * Math.PI, p = [c[0] + Math.sin(a) * (r + o * 0.03), c[1] - Math.cos(a) * (r + o * 0.03), 0.09 + (o ? 0 : 0.025)], up = [Math.cos(a) * s, Math.sin(a) * s], out = [Math.sin(a), -Math.cos(a)]; L.push([leaf(p, [up[0] + out[0] * o * 0.6, up[1] + out[1] * o * 0.6, 0.35], [out[0] * o * 0.4, out[1] * o * 0.4, 1], 0.15, 0.042, { kind: 'laurel', bend: 0.3, thick: 0.016, seed: i * 3 + o }), 0.002]); }
    for (const s of [-1, 1]) L.push([limb(spline([[c[0], c[1] - r, 0.12, 0.03], [c[0] + s * 0.1, c[1] - r - 0.05, 0.12, 0.03], [c[0] + s * 0.2, c[1] - r - 0.02, 0.09, 0.026], [c[0] + s * 0.3, c[1] - r - 0.09, 0.06, 0.028], [c[0] + s * 0.4, c[1] - r - 0.07, 0.05, 0.012]], 18)), 0.006]);
    L.push([ellipsoid([c[0], c[1] - r, 0.13], [0.06, 0.05, 0.04]), 0.006]);
  }
  for (const x of [-0.54, 0.54]) {
    L.push([cone([x, 0.12, 0.07], [x, 0.86, 0.07], 0.03, 0.06), 0.006], ...[0.14, 0.4, 0.66, 0.86].map((y, i) => [torus([x, y, 0.07], 0.034 + 0.011 * i, 0.017, M3.rotX(0)), 0.005]), [ellipsoid([x, 0.92, 0.07], [0.085, 0.05, 0.07]), 0.01]);
    for (let i = 0; i < 5; i++) { const s = i - 2; L.push([limb([[x + s * 0.024, 0.95, 0.08, 0.034], [x + s * 0.05, 1.08 + 0.02 * (i % 2), 0.09, 0.034], [x + s * 0.03 + 0.02, 1.25 - 0.05 * Math.abs(s), 0.08, 0.008]]), 0.01]); }
  }
  return add(f, L);
}

const PARTS = { trophies: [trophies, [-4.1, 0.0, -0.06, 4.1, 4.75, 0.42]], fasces: [fasces, [-0.95, -0.02, -0.12, 0.95, 5.12, 0.36]], wreaths: [wreaths, [-1.72, -0.02, -0.06, 1.72, 1.44, 0.3]] };
const want = (process.argv.find((a) => a.startsWith('--parts=')) || '--parts=trophies').slice(8);
export const BOUNDS = PARTS[want]?.[1] || PARTS.trophies[1];
export const CLOSED = true;
const cam = (y, span, aspect, o = {}) => ({ yaw: 0, pitch: -8, dist: 14, target: [0, y, 0], span, aspect, ...o });
export const VIEWS = { front: cam(2.35, 5, 1.75), below: cam(2.35, 5, 1.75, { yaw: -16, pitch: -32 }), middle: cam(3.7, 1.9, 1.6), right: { ...cam(2.2, 4, 0.9), target: [2.9, 2.0, 0] }, left: { ...cam(2.2, 4, 0.9), target: [-2.9, 2.0, 0] }, tall: cam(2.55, 5.3, 0.45), top: cam(4.0, 2.4, 0.9), panel: cam(0.71, 1.6, 2.3) };
export function build(params = {}) { const part = params.parts?.[0] || want; return PARTS[part][0](); }
