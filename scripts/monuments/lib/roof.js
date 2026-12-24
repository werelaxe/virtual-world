/**
 * Clay for the sculpture that stands on buildings: a figure by the places of its joints in any pose (standing, sitting, kneeling, lying),
 * the cloth that lies on it, wings, shields, helmets and the vases of a balustrade. These figures are seen from 25 to 300 metres, so what
 * counts here is the outline against the sky, the large folds and the holes between arm and body; small forms are left out.
 *
 * Frame: metres of a figure 1.8 m tall, y up, +z the way it faces, +x its left. On the clay of scripts/horse-tamers and scripts/chariots.
 */
import { V, M3, sphere, cone, torus, box, union, add, carve, move, scale, intersect, offset, spline, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { man } from '../../horse-tamers/lib/man.js';
import { head as headClay } from '../../horse-tamers/lib/head.js';
import { sheet } from '../../horse-tamers/lib/drape.js';
import { ellipsoid, joint, limb, orth, coiffure, laurel, skirt, pleats } from '../../chariots/lib/lady.js';
import { crested, beard, hanging } from '../../chariots/lib/soldier.js';
import { flipX, lathe } from '../../chariots/lib/parts.js';
import { mark, marks } from '../../chariots/lib/keep.js';

export const D = Math.PI / 180, both = (fn) => [fn(1), fn(-1)], bearing = (yaw, pitch = 0) => [Math.sin(yaw * D) * Math.cos(pitch * D), Math.sin(pitch * D), Math.cos(yaw * D) * Math.cos(pitch * D)];
const fieldOf = (g, b) => { g.b = b; g.slack = 0; return g; };
/** Put a finished figure where it stands: turned by `R`, then moved by `t` (metres of the figure), then `s` times as large. The marks of its head follow. */
export function settle(f, s = 1, t = [0, 0, 0], R = null) {
  for (const m of marks) if (!m.set) { m.c = V.mul(V.add(R ? M3.apply(R, m.c) : m.c, t), s); m.r *= s; m.set = 1; }
  const g = R || t.some((v) => v) ? move(f, R, t) : f; return s === 1 ? g : scale(g, s);
}
/** A half space: inside where `n · (p - c) < 0`. */
export const side = (c, n) => { const u = V.norm(n), k = V.dot(u, c); return fieldOf((x, y, z) => u[0] * x + u[1] * y + u[2] * z - k, [-9, -9, -9, 9, 9, 9]); };

/**
 * The nude by its joints.
 * @param {Object} o
 * @param {number[]} [o.at] middle of the hips @param {number[]} [o.up] the spine @param {number[]} [o.front] of the hips @param {number[]} [o.chest] front of the chest
 * @param {{L: Object, R: Object}} o.legs `{ ankle, front, toe, knee }` (metres from the ground of the figure) @param {{L: Object, R: Object}} o.arms `{ at, hint, dir, back, kind, lift }`
 * @param {{look: number[], roll: number, wear: Function, beard: number, features: Object, shift: number[]}} [o.head]
 */
export function body(o) {
  const at = o.at || [0, 0.92, 0], up = V.norm(o.up || [0, 1, 0]), F = orth(o.front || [0, 0, 1], up), Fc = orth(o.chest || o.front || [0, 0, 1], up), S = V.cross(up, F), Sc = V.cross(up, Fc), neck = V.mad(at, up, o.spine ?? 0.545), hipUp = V.norm(o.hipUp || up), Sh = V.norm(V.cross(hipUp, F));
  const sh = {}, hip = {}, knee = {}, kf = {}, el = {}, wr = {}, hand = {}, foot = {}, ankle = {};
  for (const q of ['L', 'R']) {
    const s = q === 'L' ? 1 : -1, l = o.legs[q], a = o.arms[q];
    hip[q] = V.mad(V.mad(at, Sh, 0.09 * s), hipUp, -0.03);
    ankle[q] = l.ankle; kf[q] = l.front; knee[q] = l.knee || joint(hip[q], l.ankle, 0.425, 0.42, l.front); foot[q] = { toe: l.toe || l.front, up: l.up, bend: l.bend || 0 };
    sh[q] = V.mad(V.mad(V.mad(neck, Sc, 0.192 * s), up, -0.03 + (a.lift || 0)), Fc, -0.01 + (a.fore || 0));
    el[q] = a.el || joint(sh[q], a.at, 0.29, 0.255, a.hint || [0.4 * s, -0.8, -0.4]); wr[q] = V.dist(sh[q], a.at) > 0.545 ? V.mad(sh[q], V.norm(V.sub(a.at, sh[q])), 0.545) : a.at;
    hand[q] = { dir: a.dir || V.sub(wr[q], el[q]), back: a.back || [s, 0, -0.3], kind: a.kind || 'rest' };
  }
  const H = o.head || {}, look = V.norm(H.look || Fc), hu = V.norm(V.lerp([0, 1, 0], up, 0.5)), sd = V.norm(V.cross(hu, look)), tilt = V.norm(V.mad(V.cross(look, sd), sd, Math.sin((H.roll || 0) * D)));
  const skull = V.add(V.mad(V.mad(neck, V.norm(V.lerp(up, hu, 0.5)), 0.195), Fc, 0.035), H.shift || [0, 0, 0]);
  const m = man({
    s: 1, girth: o.girth ?? 2.4, brawn: o.brawn, lax: o.lax, pelvis: at, pelvisUp: hipUp, pelvisFront: F, neck, chestFront: Fc, hip, knee, ankle, kneeFront: kf, sh, el, wr, foot, hand, flex: o.flex,
    head: { at: skull, look, up: tilt, size: H.size ?? 1.0, hairField: union(0.004, H.wear || crop(), ...(H.beard ? [beard(H.beard, { w: 0.0105, n: 26 })] : [])), face: headClay({ cheek: 0.6, jaw: H.jaw ?? 0.8, mouth: 1.2, brow: 1, lidU: 24, lidL: 14, open: 0, ...(H.features || {}) }) },
  });
  mark('head', skull, 0.17);
  const loc = (x, y, z) => { const p = V.sub([x, y, z], at); return [V.dot(p, S), V.dot(p, up), V.dot(p, F)]; };
  return { field: m.field, m, neck, sh, el, wr, hip, knee, ankle, at, up, F, Fc, S, Sc, skull, look, tilt, loc, H: (p) => V.add(skull, M3.apply(M3.fromAxes(V.cross(tilt, look), tilt, look), p)) };
}

/* --------------------------------------------------------------------------------------------- what is on a head */

/** Short curls as one lively mass. */
export function crop({ n = 46, size = 1, seed = 3 } = {}) {
  const list = [ellipsoid([0, 0.045, -0.018], [0.084 * size, 0.092 * size, 0.1 * size])];
  for (let i = 0; i < n; i++) { const y = 1 - 1.45 * (i + 0.5) / n, r = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.39996 + seed, p = [Math.sin(a) * r, y, Math.cos(a) * r]; if (p[2] > 0.45 && p[1] < 0.5) continue; list.push(ellipsoid([p[0] * 0.088 * size, 0.045 + p[1] * 0.096 * size, -0.018 + p[2] * 0.104 * size], [0.021, 0.021, 0.019])); }
  return union(0.006, ...list);
}
/** Hair in waves to a knot at the nape, of a goddess. */
export const waves = (o = {}) => coiffure({ knot: [0.1, 1.2, 1.25], curl: 1.2, ...o });
/** Long wild hair of a river god: heavy locks from the crown to the shoulders. */
export function mane({ len = 0.17, n = 18, seed = 2, wreath = true } = {}) {
  const list = [ellipsoid([0, 0.045, -0.02], [0.09, 0.095, 0.105])];
  for (let i = 0; i < n; i++) { const a = (62 + (i / (n - 1)) * 236) * D, w = 0.02 * (hash(seed, i) - 0.5), c = Math.cos(a), s = Math.sin(a), l = len * (0.75 + 0.45 * hash(seed, i, 1)); list.push(limb([[s * 0.06, 0.115, c * 0.06 - 0.02, 0.016], [s * 0.1 + w, 0.05, c * 0.11 - 0.02, 0.022], [s * 0.108 - w, -0.03 - l * 0.25, c * 0.115 - 0.03, 0.021], [s * 0.1 + 2 * w, -0.03 - l * 0.75, c * 0.1 - 0.04, 0.016]])); }
  if (wreath) list.push(laurel({ size: 1.5, y: 0.07, tilt: 8 }));
  return union(0.005, ...list);
}
export const crownOf = (n = 9, h = 0.055) => union(0.004, torus([0, 0.085, -0.012], 0.095, 0.011), ...Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return cone([Math.sin(a) * 0.095, 0.085, Math.cos(a) * 0.095 - 0.012], [Math.sin(a) * 0.112, 0.085 + h, Math.cos(a) * 0.112 - 0.012], 0.016, 0.004); }));

/* --------------------------------------------------------------------------------------------- cloth */

const ridge = (q, keen = 1.6) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** keen;
/**
 * Cloth that lies on limbs: `parts` grown together by `bridge` metres (so that it spans from knee to knee), `out` thick, with folds.
 * `fold(x, y, z)` gives the phase of the folds (one fold each time it grows by 1) or `{ q, a }` with their height; `where` a field that keeps only the part inside it.
 */
export function clad(parts, { bridge = 0.08, out = 0.022, amp = 0.02, fold = null, where = null, soft = 0.012, keen = 1.6 } = {}) {
  const f0 = offset(parts.length > 1 ? union(bridge, ...parts) : parts[0], out), top = Math.abs(amp) * 1.2;
  const f = !fold ? f0 : fieldOf((x, y, z) => { const v = f0(x, y, z); if (v > 0.07 || v < -0.07) return v - (v > 0 ? top : 0); const w = fold(x, y, z), q = w.q === undefined ? w : w.q, a = w.a === undefined ? 1 : w.a; return (v - amp * a * (2 * ridge(q, keen) - 1) * (0.55 + 0.65 * hash(11, Math.floor(q)))) * 0.8; }, f0.b.map((v, i) => v + (i < 3 ? -top : top)));
  return where ? intersect(f, where, soft) : f;
}
/** Phase of folds that hang in curves from a hip `c` over a leg: like rings round `c`, `n` to a metre, drawn out along `d`. */
export const swags = (c, n = 9, d = [0, -1, 0], pull = 0.4) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]]; return n * (Math.hypot(...p) + pull * V.dot(p, d)) + 0.25 * noise3(x * 6, y * 6, z * 6); };
/** Phase of folds that run down: they count round the axis through `c`. */
export const falls = (c, n = 16, twist = 0) => (x, y, z) => Math.atan2(x - c[0], z - c[2]) / (2 * Math.PI) * n + twist * (y - c[1]) + 0.2 * noise3(x * 5, y * 3, z * 5);
/** A thick rolled edge of a mantle through points (snapped by the caller), with its twist. */
export const roll = (pts, r = 0.03, n = 0, twist = 1.4) => { const P = spline(pts.map((p) => [p[0], p[1], p[2], p[3] || r]), n || pts.length * 7), L = []; for (const k of [0, 1, 2]) L.push(limb(P.filter((_, i) => i % 2 === 0).map((p, i) => { const a = k * 2.094 + i * twist * 0.5, b = p[3] * 0.62; return [p[0] + Math.sin(a) * b, p[1] + Math.cos(a) * b, p[2] + Math.cos(a + 1) * b * 0.6, p[3] * 0.62]; }))); return union(0.012, limb(P), ...L); };

/* --------------------------------------------------------------------------------------------- arms and other things */

/** A round convex shield, face +z, `r` metres; `face` a grotesque mask with open mouth on it. */
export function disc(r = 0.4, { face = false, dome = 0.14, rim = 0.035 } = {}) {
  let f = intersect(ellipsoid([0, 0, -r * 0.55], [r * 1.12, r * 1.12, r * 0.55 + dome]), side([0, 0, -0.02], [0, 0, -1]), 0.01);
  f = intersect(f, fieldOf((x, y) => Math.hypot(x, y) - r, [-r, -r, -1, r, r, 1]), 0.01);
  const L = [[torus([0, 0, 0.0], r * 0.97, rim, M3.rotX(90)), 0.01]];
  if (face) {
    const k = r / 0.4, E = (x, y, z, a, b, c, w = 0) => ellipsoid([x * k, y * k, z * k], [a * k, b * k, c * k], M3.rotZ(w));
    L.push([union(0.02 * k, E(0, 0.01, 0.12, 0.17, 0.22, 0.07), ...both((s) => E(0.075 * s, 0.085, 0.175, 0.07, 0.024, 0.03, 16 * s)), E(0, -0.0, 0.2, 0.034, 0.075, 0.045), ...both((s) => E(0.1 * s, -0.03, 0.165, 0.05, 0.05, 0.035)), E(0, -0.19, 0.15, 0.09, 0.045, 0.05)), 0.02]);
    f = add(f, L); f = carve(f, [...both((s) => [E(0.075 * s, 0.045, 0.21, 0.036, 0.02, 0.035), 0.01]), [E(0, -0.115, 0.21, 0.07, 0.042, 0.06), 0.014]]);
    return add(f, [[union(0.012 * k, ...Array.from({ length: 20 }, (_, i) => { const a = (i * 18 - 90) * D, w = 0.03 * Math.sin(i * 2.3); return limb([[Math.sin(a) * 0.17 * k, (Math.cos(a) * 0.21 + 0.01) * k, 0.13 * k, 0.026 * k], [Math.sin(a + w) * 0.25 * k, (Math.cos(a + w) * 0.29) * k, 0.12 * k, 0.03 * k], [Math.sin(a - w * 4) * 0.33 * k, Math.cos(a - w * 4) * 0.35 * k, 0.07 * k, 0.012 * k]]); })), 0.015]]);
  }
  return add(f, [...L, [ellipsoid([0, 0, dome], [r * 0.24, r * 0.24, r * 0.16]), 0.02], [torus([0, 0, dome * 0.72], r * 0.5, rim * 0.5, M3.rotX(90)), 0.01]]);
}
/** A staff or spear from `a` to `b`, `tip` metres of blade. */
export const staff = (a, b, { r = 0.017, tip = 0 } = {}) => { const d = V.norm(V.sub(b, a)); return tip ? union(0.004, cone(a, b, r, r), ellipsoid(V.mad(b, d, tip * 0.45), [tip * 0.16, tip * 0.55, r * 0.9], M3.alongY(d, [0, 0, 1]))) : cone(a, b, r, r * 0.9); };
/** A block or slab the figure stands on. */
export const slab = (w, h, d, c = [0, 0, 0], r = 0.012) => box([c[0], c[1] - h / 2, c[2]], [w / 2, h / 2, d / 2], r);

export { V, M3, sphere, cone, torus, box, union, add, carve, move, scale, intersect, offset, spline, hash, noise3, smoothstep, sheet, ellipsoid, joint, limb, orth, laurel, skirt, pleats, crested, beard, hanging, flipX, lathe, mark };
