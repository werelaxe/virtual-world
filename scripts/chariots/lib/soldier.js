/**
 * A warrior in armour in clay for sheet copper, on the nude of the horse tamers (scripts/horse-tamers/lib/man.js): the Roman who leads a
 * horse of the Chariot of Glory, the old Russian warriors of the Narva Gate and of the arch of the General Staff.
 *
 * Frame: metres of a man 1.8 m tall, y = 0 under the soles, +z the way he faces, +x his left.
 */
import { mark } from './keep.js';
import { V, M3, sphere, cone, torus, box, union, add, carve, move, scale, intersect, offset, spline, hash, noise3, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { man } from '../../horse-tamers/lib/man.js';
import { head as headClay } from '../../horse-tamers/lib/head.js';
import { sheet, folds } from '../../horse-tamers/lib/drape.js';
import { strap } from '../../horse-tamers/lib/clay.js';
import { ellipsoid, skirt, pleats, joint, limb, orth } from './lady.js';

const D = Math.PI / 180, both = (fn) => [fn(1), fn(-1)];
export const TALL = 1.8;

/* ------------------------------------------------------------------------------------------------ helmets, in the frame of the head */

const shellOf = (r, c = [0, 0.03, -0.01]) => ellipsoid(c, r);
const above = (y, tilt = 0) => { const g = (x, Y, z) => (y + tilt * z - Y) * 0.95; g.b = [-1, y - Math.abs(tilt) * 0.3, -1, 1, 1, 1]; g.slack = 0; return g; };

/** Attic helmet: a skull cap with a raised brow plate, a neck guard, cheek pieces turned up, and a crest with a brush of horsehair. */
export function crested({ plume = 1, sweep = 0.12 } = {}) {
  let f = intersect(shellOf([0.094, 0.115, 0.118]), above(0.035, -0.12), 0.006);
  f = add(f, [
    [intersect(torus([0, 0.036, -0.008], 0.103, 0.012, M3.rotX(-6)), above(-1), 0.001), 0.006],
    // the brow plate rises to a point, volutes over the ears
    [limb(Array.from({ length: 13 }, (_, i) => { const a = (i - 6) / 6 * 80 * D; return [Math.sin(a) * 0.101, 0.05 + 0.045 * Math.cos(a) ** 6, Math.cos(a) * 0.121 - 0.008, 0.011]; })), 0.008],
    ...both((s) => [torus([0.1 * s, 0.045, -0.005], 0.017, 0.007, M3.rotZ(90)), 0.004]),
    ...both((s) => [limb([[0.09 * s, 0.03, 0.02, 0.012], [0.08 * s, -0.02, 0.035, 0.016], [0.068 * s, -0.06, 0.045, 0.01]]), 0.006]),
    [limb([[-0.08, 0.02, -0.08, 0.012], [0, -0.005, -0.135, 0.015], [0.08, 0.02, -0.08, 0.012]]), 0.01],
  ]);
  if (!plume) return f;
  // the crest: a rail over the skull and the brush standing on it, falling behind
  const rail = [], brush = [], n = 26;
  for (let i = 0; i <= n; i++) {
    const a = (62 - i / n * 190) * D, r0 = 0.128, p = [0, 0.03 + Math.sin(a + Math.PI / 2 - 62 * D + 0 ) * 0, 0]; void p;
    const e = 55 + i / n * 150, c = Math.cos(e * D), s = Math.sin(e * D), base = [0, 0.03 + s * 0.125, -0.01 + c * 0.125], out = [0, s, c];
    rail.push([...base, 0.012]);
    const L = (0.075 + 0.03 * Math.sin(i / n * Math.PI) + 0.05 * (i / n) ** 2) * plume, tip = V.add(V.mad(base, out, L), [0, -0.05 * (i / n) ** 2, -sweep * (0.35 + 0.65 * i / n) * L * 6 * 0.12]);
    for (const x of [-1, 0, 1]) brush.push(limb([[0.008 * x, base[1], base[2], 0.0105], [0.012 * x, (base[1] + tip[1]) / 2, (base[2] + tip[2]) / 2 + 0.004, 0.0125], [0.006 * x + 0.004 * (hash(i, x + 2) - 0.5), tip[1], tip[2], 0.006]]));
    void r0; void a;
  }
  return union(0.004, f, limb(rail), union(0.005, ...brush));
}
/** The pointed Russian helmet: a cone on a skull cap, rim with a double eagle or a star, spike, ear pieces; `peak` a peak and a nose bar, `mail` a mail collar. */
export function pointed({ h = 0.17, round = false, cross = false, peak = false, mail = false, bulge = 1, eagle = true } = {}) {
  const P = round ? [[0.02, 0.106], [0.05, 0.108], [0.08, 0.103], [0.105, 0.089], [0.125, 0.065], [0.138, 0.036], [0.144, 0.018], [0.158, 0.009]] : [[0.02, 0.105], [0.05, 0.107], [0.085, 0.104 * bulge], [0.12, 0.09 * bulge], [0.15, 0.066], [0.02 + h * 0.98, 0.034], [0.02 + h * 1.16, 0.015], [0.02 + h * 1.5, 0.007]];
  const cone1 = union(0.008, ...P.slice(0, -1).map((p, i) => cone([0, p[0] - 0.0, -0.008], [0, P[i + 1][0], -0.008], p[1] * 0.96, P[i + 1][1] * 0.96)));
  const oval = (x, y, z) => cone1(x * 1.06, y, z * 0.92 + 0.0) * 0.95; oval.b = [-0.12, -0.1, -0.14, 0.12, 0.35, 0.13]; oval.slack = 0;
  let f = intersect(oval, above(0.03, -0.05), 0.004);
  f = add(f, [[limb(Array.from({ length: 25 }, (_, i) => { const a = i * 15 * D; return [Math.sin(a) * 0.1, 0.034 + 0.005 * Math.cos(a), Math.cos(a) * 0.116 - 0.01, 0.0095]; })), 0.004], [sphere([0, round ? 0.152 : 0.02 + h * 1.18, -0.008], 0.013), 0.004], ...(cross ? [[union(0.001, box([0, 0.19, -0.008], [0.0065, 0.032, 0.0065], 0.002), box([0, 0.196, -0.008], [0.021, 0.0065, 0.0065], 0.002)), 0.003]] : []),
    ...Array.from({ length: 12 }, (_, i) => { const a = i * 30 * D + 0.26; return [limb([[Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.114 - 0.01, 0.0045], [Math.sin(a) * 0.09, 0.11, Math.cos(a) * 0.1 - 0.01, 0.0045], ...[round ? [Math.sin(a) * 0.055, 0.128, Math.cos(a) * 0.06 - 0.01, 0.0035] : [Math.sin(a) * 0.035, 0.02 + h * 0.9, Math.cos(a) * 0.038 - 0.01, 0.003]]]), 0.004]; }),
    ...both((s) => [ellipsoid([0.094 * s, -0.02, 0.005], [0.011, 0.055, 0.032]), 0.005])]);
  if (eagle) f = add(f, [[union(0.004, ellipsoid([0, 0.085, 0.1], [0.011, 0.024, 0.008]), ...both((s) => union(0.003, ellipsoid([0.02 * s, 0.09, 0.096], [0.017, 0.011, 0.006], M3.rotZ(28 * s)), sphere([0.007 * s, 0.114, 0.096], 0.0065)))), 0.003]]);
  if (peak) f = add(f, [[ellipsoid([0, 0.04, 0.115], [0.085, 0.008, 0.06], M3.rotX(16)), 0.006], [box([0, 0.0, 0.127], [0.007, 0.045, 0.004], 0.002), 0.003]]);
  if (mail) f = add(f, [[carve(ellipsoid([0, -0.045, -0.02], [0.105, 0.115, 0.115]), [[ellipsoid([0, -0.02, 0.09], [0.062, 0.115, 0.07]), 0.01]]), 0.01]]);
  return f;
}
/** A full beard in locks, `len` metres under the chin; and the moustache. */
export function beard(len = 0.06, { n = 34, seed = 5, w = 0.0085 } = {}) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * 2 - 1, a = t * 78 * D, row = i % 3, y0 = -0.05 - 0.018 * row - 0.03 * (1 - Math.abs(t)), x0 = Math.sin(a) * 0.066, z0 = 0.03 + Math.cos(a) * 0.056, l = len * (0.55 + 0.45 * Math.cos(a)) * (0.75 + 0.4 * hash(seed, i)), s = hash(seed, i, 2) - 0.5;
    list.push(limb([[x0, y0, z0, w * 0.7], [x0 * 0.95 + 0.012 * s, y0 - l * 0.4, z0 + 0.012, w], [x0 * 0.72 - 0.008 * s, y0 - l * 0.8, z0 + 0.012, w * 0.85], [x0 * 0.6 + 0.012 * s, y0 - l * 1.1, z0 + 0.004, w * 0.35]]));
  }
  for (const d of [1, -1]) list.push(limb([[0.002 * d, -0.052, 0.108, 0.006], [0.018 * d, -0.057, 0.103, 0.0075], [0.034 * d, -0.07, 0.088, 0.0065], [0.042 * d, -0.09, 0.078, 0.004]]));
  return union(0.004, ellipsoid([0, -0.085, 0.052], [0.05, 0.036, 0.05]), ...list);
}

/* ------------------------------------------------------------------------------------------------ the man */

/**
 * @param {Object} o
 * @param {number[]} [o.pelvis] @param {number} [o.turn] of the hips, degrees to his left @param {number} [o.twist] of the chest against the hips
 * @param {number[]} [o.lean] where the pit of the neck stands over the pelvis (x, z)
 * @param {{L: Object, R: Object}} o.legs `{ ankle, toe, front }` @param {{L: Object, R: Object}} o.arms `{ at, hint, dir, back, kind, el }`
 * @param {{yaw: number, pitch: number, roll: number, helmet: Function, beard: number}} o.head
 * @param {'muscle'|'scale'|null} [o.armour] @param {Object} [o.kilt] `{ y1, y0, strips, flare, hem }`
 */
export function soldier(o) {
  const pel = o.pelvis || [0, 0.92, 0], t0 = (o.turn || 0) * D, t1 = t0 + (o.twist || 0) * D, [lx, lz] = o.lean || [0, 0], Fp = [Math.sin(t0), 0, Math.cos(t0)], Sp = [Math.cos(t0), 0, -Math.sin(t0)], Fc = [Math.sin(t1), 0, Math.cos(t1)], Sc = [Math.cos(t1), 0, -Math.sin(t1)];
  const neck = [pel[0] + lx, pel[1] + 0.545, pel[2] + lz], sh = {}, hip = {}, knee = {}, kf = {}, el = {}, wr = {}, hand = {}, foot = {};
  for (const q of ['L', 'R']) {
    const s = q === 'L' ? 1 : -1, l = o.legs[q], a = o.arms[q];
    hip[q] = V.add(pel, V.add(V.mul(Sp, 0.09 * s), [0, -0.03, 0]));
    knee[q] = joint(hip[q], l.ankle, 0.425, 0.42, l.front); kf[q] = l.front; foot[q] = { toe: l.toe || l.front, up: l.up, bend: l.bend || 0 };
    sh[q] = V.add(neck, V.add(V.mul(Sc, 0.192 * s), V.add([0, -0.03 + (a.lift || 0), 0], V.mul(Fc, -0.01 + (a.fore || 0)))));
    el[q] = a.el || joint(sh[q], a.at, 0.29, 0.255, a.hint || [0.4 * s, -0.8, -0.4]); wr[q] = a.at;
    const far = V.dist(sh[q], a.at) / 0.545; if (far > 1.002) console.warn(`  soldier ${q}: the hand is ${far.toFixed(2)} of its reach away`);
    hand[q] = { dir: a.dir || V.sub(wr[q], el[q]), back: a.back, kind: a.kind || 'grip' };
  }
  const H = o.head || {}, ty = t1 + (H.yaw || 0) * D, tp = (H.pitch || 0) * D, look = [Math.sin(ty) * Math.cos(tp), Math.sin(tp), Math.cos(ty) * Math.cos(tp)], side = V.norm(V.cross([0, 1, 0], look)), up = V.norm(V.mad(V.cross(look, side), side, Math.sin((H.roll || 0) * D)));
  const at = V.add(neck, V.add([0, 0.195, 0], V.add(V.mul(Fc, 0.035), H.shift || [0, 0, 0])));
  const none = sphere([0, 0.03, -0.01], 0.02), m = man({
    s: 1, girth: o.girth ?? 2.4, pelvis: pel, pelvisFront: Fp, neck, chestFront: Fc, hip, knee, ankle: { L: o.legs.L.ankle, R: o.legs.R.ankle }, kneeFront: kf, sh, el, wr, foot, hand, flex: o.flex,
    head: { at, look, up, size: 0.98, hairField: union(0.003, H.helmet || none, H.beard ? beard(H.beard) : none), face: headClay({ cheek: 0.6, jaw: 1, mouth: 1.2, pout: 0.001, smile: -0.0012, lidU: 24, lidL: 14, brow: 1, open: 0, ...(H.features || {}) }) },
  });
  let f = m.field;
  const inv = V, loc = (x, y, z) => { const k = Math.min(1, Math.max(0, (y - pel[1]) / 0.545)), dx = x - pel[0] - lx * k, dz = z - pel[2] - lz * k, a = t0 + (t1 - t0) * k, c = Math.cos(a), s = Math.sin(a); return [dx * c - dz * s, y - pel[1], dx * s + dz * c]; }; void inv;
  const zone = (test, b) => { const g = (x, y, z) => test(...loc(x, y, z)); g.b = b || [pel[0] - 0.5, pel[1] - 0.4, pel[2] - 0.5, pel[0] + 0.5, pel[1] + 0.7, pel[2] + 0.5]; g.slack = 0; return g; };
  const wear = [];
  if (o.armour) {
    // the cuirass: the trunk grown thicker, cut round the arms, the neck and along the hips
    const lo = o.cut ?? 0.03, plate = intersect(offset(f, o.plate ?? 0.016), zone((x, y, z) => Math.max(Math.abs(x) * 0.96 - 0.172 + 0.25 * Math.max(0, y - 0.47), (lo + (z > 0 ? -0.045 : -0.01) * Math.cos(Math.min(1, Math.abs(x) / 0.13) * 1.57)) - y, y - 0.512 - 0.3 * Math.min(0.12, Math.abs(x)) + (z > 0 ? 0.045 : 0.01))), 0.006);
    let p = plate;
    if (o.armour === 'scale') {
      // plates in rows, each row over the next one's edge
      const row = 0.052, w = 0.05, q = (x, y, z) => { const v = plate(x, y, z); if (v > 0.03 || v < -0.03) return v - (v > 0 ? 0.006 : 0); const [a, b, c] = loc(x, y, z), j = Math.floor(b / row), u = b / row - j, th = Math.atan2(a, c) * 0.14 / w + (j % 2) * 0.5, k = Math.abs(2 * (th - Math.floor(th)) - 1); return v - 0.006 * (1 - u) * (1 - 0.45 * smoothstep(0.8, 1, k)); };
      q.b = plate.b.map((v, i) => v + (i < 3 ? -0.006 : 0.006)); q.slack = 0; p = q;
    }
    if (o.armour === 'chevron') {
      // bands of zigzag on the plates, a plain girdle between breast and belly
      const q = (x, y, z) => { const v = plate(x, y, z); if (v > 0.03 || v < -0.03) return v - (v > 0 ? 0.005 : 0); const [a, b, c] = loc(x, y, z), th = Math.atan2(a, c) * 0.15, tri = Math.abs(((th / 0.05) % 1 + 1) % 1 * 2 - 1), g = (b + 0.032 * tri) / 0.03, u = g - Math.floor(g), belt = Math.abs(b - 0.2) < 0.052; return v - (belt ? (Math.abs(Math.abs(b - 0.2) - 0.045) < 0.007 ? 0.007 : 0.005 * smoothstep(0.35, 0.5, u) * (1 - smoothstep(0.85, 1, u))) : 0.005 * smoothstep(0.3, 0.45, u) * (1 - smoothstep(0.8, 1, u))); };
      q.b = plate.b.map((v, i) => v + (i < 3 ? -0.007 : 0.007)); q.slack = 0; p = q;
    }
    wear.push([p, 0.002]);
    const hem = []; for (let i = 0; i <= 36; i++) { const a = i * 10 * D, Y = pel[1] + lo + (Math.cos(a) > 0 ? -0.045 : -0.01) * Math.cos(Math.min(1, Math.abs(Math.sin(a) * 0.15) / 0.13) * 1.57), d = V.add(V.mul(Sp, Math.sin(a)), V.mul(Fp, Math.cos(a))), c = [pel[0], Y, pel[2]]; let r = 0.3; for (let k = 0; k < 24 && r > 0.02; k++) { const v = plate(...V.mad(c, d, r).map((q, n) => (n === 1 ? Y + 0.02 : q))); if (v < 0.002) break; r -= v * 0.8; } hem.push([...V.mad(c, d, r), 0.0105]); }
    wear.push([limb(hem, 108), 0.004]);
  }
  if (o.kilt) {
    const k = o.kilt, y1 = pel[1] + (k.y1 ?? 0.06), y0 = k.y0 ?? 0.5, n = 6, S = [], e = k.ease ?? 0.012;
    for (let i = 0; i <= n; i++) { const v = i / n, y = y1 + (y0 - y1) * v, a = 0.148 + 0.018 * Math.sin(Math.min(1, v * 2) * 1.57); S.push([y, pel[0] + (k.shift?.[0] || 0) * v, pel[2] - 0.01 + (k.shift?.[1] || 0) * v, a + e + (k.flare?.[0] ?? 0.05) * v, 0.112 + e + (k.flare?.[1] ?? 0.06) * v]); }
    const strips = k.strips, fold = strips ? (() => { const g = (th, v) => { const q = th / 6.2832 * strips, u = Math.abs(2 * (q - Math.floor(q)) - 1); return 0.014 * (1 - smoothstep(0.72, 0.98, u)) * (0.6 + 0.4 * smoothstep(0.75, 0.95, v)); }; g.top = 0.014; return g; })() : pleats({ n: 19, amp: 0.02, seed: k.seed || 2, from: 0.4, ...(k.pleats || {}) });
    let t = skirt(S, fold, { hem: strips ? (th) => { const q = th / 6.2832 * strips, u = 2 * (q - Math.floor(q)) - 1; return 0.022 * u * u; } : k.hem || ((th) => 0.012 * Math.sin(th * 5 + 1)), hollow: 0.1, wall: 0.018 });
    const cut = (x, y, z) => y0 + 0.012 - y; cut.b = [-2, y0, -2, 2, 3, 2]; cut.slack = 0;
    // where a thigh presses against the cloth its folds and strips run on over it
    const over = (q) => { const o0 = offset(m.legs[q].field, 0.017), g = (x, y, z) => { const v = o0(x, y, z); return Math.abs(v) > 0.05 ? v - (v > 0 ? 0.02 : 0) : (v - fold(Math.atan2((x - pel[0]) / 0.17, (z - pel[2]) / 0.14), Math.min(1, Math.max(0, (y1 - y) / (y1 - y0))))) * 0.8; }; g.b = o0.b.map((v, i) => v + (i < 3 ? -0.02 : 0.02)); g.slack = 0; return g; };
    t = add(t, ['L', 'R'].map((q) => [intersect(over(q), intersect(cut, zone((x, y) => y - 0.0), 0.02), 0.02), 0.022]));
    wear.push([t, 0.004]);
    if (strips || k.fringe) for (let i = 0; i < 24; i++) { const a = i * 15 * D + t0, front = Math.cos(a - t0) > 0 ? 1 : 0; if (!front && !k.fringe) continue; const r = [0.18, 0.147], c = [pel[0] + Math.sin(a) * r[0], pel[1] + (front ? 0.0 : 0.02), pel[2] + Math.cos(a) * r[1]]; wear.push([limb([[...c, 0.018], [c[0] + Math.sin(a) * 0.012, c[1] - 0.55 * (k.tongue || 0.088), c[2] + Math.cos(a) * 0.012, 0.019], [c[0] + Math.sin(a) * 0.02, c[1] - (k.tongue || 0.088), c[2] + Math.cos(a) * 0.02, 0.014]]), 0.003]); }
    if (k.border) { const bd = intersect(offset(t, 0.006), (() => { const g = (x, y, z) => { const e = y - y0 - 0.045 + 0.012 * Math.abs(2 * (((Math.atan2(x - pel[0], z - pel[2]) * 6) % 1 + 1) % 1) - 1); return Math.max(e, y0 + 0.012 - y); }; g.b = [-2, y0, -2, 2, y0 + 0.06, 2]; g.slack = 0; return g; })(), 0.002); wear.push([bd, 0.002]); }
  }
  if (o.sleeves) for (const q of ['L', 'R']) {
    // short sleeves under the shoulder straps, a wide edge
    const a = sh[q], b = el[q], T = o.sleeves[q] ?? 0.62, F2 = (x, y, z) => { const d = V.sub(b, a), t = V.dot(V.sub([x, y, z], a), d) / V.dot(d, d); return Math.max(t - T, -0.35 - t) * 0.29; }; F2.b = [-2, -1, -2, 2, 3, 2]; F2.slack = 0;
    const lim = cone(V.lerp(a, b, -0.05), V.lerp(a, b, T), 0.09, 0.082); void lim;
    const folded = offset(m.arms[q].field, 0.016), g = (x, y, z) => folded(x, y, z) - 0.005 * Math.sin((x + y * 1.7 + z) * 60 + noise3(x * 9, y * 9, z * 9) * 4); g.b = folded.b; g.slack = 0.005;
    wear.push([intersect(g, F2, 0.006), 0.012]);
  }
  if (o.trousers) for (const q of ['L', 'R']) {
    // loose cloth gathered under the knee
    const a = hip[q], b = knee[q], c = o.legs[q].ankle, d = V.norm(V.sub(c, b)), low = o.trousers.low ?? 0.07, lim = (x, y, z) => V.dot(V.sub([x, y, z], b), d) - low; lim.b = [-2, 0.2, -2, 2, 1.2, 2]; lim.slack = 0;
    const g0 = offset(m.legs[q].field, 0.02), g = (x, y, z) => { const v = g0(x, y, z); if (Math.abs(v) > 0.04) return v - (v > 0 ? 0.014 : 0); const h = V.dot(V.sub([x, y, z], b), d), th = Math.atan2(x - b[0], z - b[2]); return v - 0.013 * (1 - Math.abs(2 * (((h * 13 + 0.35 * Math.sin(th * 2 + 1)) % 1 + 1) % 1) - 1) ** 1.6) * smoothstep(-0.24, -0.02, h); };
    g.b = g0.b.map((v, i) => v + (i < 3 ? -0.014 : 0.014)); g.slack = 0; void a;
    wear.push([intersect(g, lim, 0.012), 0.004]);
  }
  if (o.cuffs) for (const q of ['L', 'R']) if (o.cuffs[q] !== 0) {
    const a = el[q], b = wr[q], F2 = (x, y, z) => { const d = V.sub(b, a), t = V.dot(V.sub([x, y, z], a), d) / V.dot(d, d); return Math.max(0.12 - t, t - 0.92) * 0.25; }; F2.b = [-2, -1, -2, 2, 3, 2]; F2.slack = 0;
    wear.push([intersect(offset(m.arms[q].field, 0.011), F2, 0.004), 0.002], ...[0.14, 0.9].map((t) => [torus(V.lerp(a, b, t), t < 0.5 ? 0.052 : 0.037, 0.007, M3.alongY(V.norm(V.sub(b, a)), [0.1, 0.2, 1])), 0.004]));
  }
  if (o.boots) for (const q of ['L', 'R']) {
    const a = knee[q], b = o.legs[q].ankle, T = o.boots.top ?? 0.14, F2 = (x, y, z) => { const d = V.sub(b, a), t = V.dot(V.sub([x, y, z], a), d) / V.dot(d, d); return (T - t) * 0.42; }; F2.b = [-2, -1, -2, 2, 3, 2]; F2.slack = 0;
    const d = V.norm(V.sub(b, a)), c = V.mad(a, d, 0.42 * T + 0.01), n = V.norm(o.legs[q].front), toe = foot[q].toe, tn = V.norm(toe), fit = o.boots.fit ?? 1, bt = union(0.02, m.legs[q].field, ellipsoid(V.add(b, V.add(V.mul(tn, 0.082), [0, -0.034, 0])), [0.05 * fit, 0.036 * fit, 0.132 * fit], M3.fromAxes(V.cross([0, 1, 0], tn), [0, 1, 0], tn)), ellipsoid(V.add(b, V.add(V.mul(tn, 0.15), [0, -0.047, 0])), [0.05 * fit, 0.03 * fit, 0.074 * fit], M3.fromAxes(V.cross([0, 1, 0], tn), [0, 1, 0], tn)), cone(b, V.add(b, V.add(V.mul(tn, -0.012), [0, -0.034, 0])), 0.038, 0.034));
    wear.push([intersect(offset(bt, 0.01), F2, 0.004), 0.003], [torus(c, 0.064, 0.012, M3.alongY(d, n)), 0.006]);
    if (o.boots.greave) wear.push([ellipsoid(V.mad(V.lerp(a, b, 0.0), n, 0.045), [0.045, 0.055, 0.025], M3.alongY(d, n)), 0.01]);
  }
  if (o.star) { // an eight-pointed star with an eagle in its round
    const c0 = V.add([pel[0] + lx * 0.6, pel[1] + (o.star.y ?? 0.33), pel[2] + lz * 0.6], V.mul(Fc, 0.3)); let d = 0.3; for (let k = 0; k < 40; k++) { const v = f(...V.mad(c0, Fc, -(0.3 - d))); if (v < 0.026) break; d -= (v - 0.02) * 0.7; }
    const c = V.mad(c0, Fc, -(0.3 - d)), R = M3.fromAxes(Sc, [0, 1, 0], Fc), pts = [];
    const k = o.star.size ?? 0.095, Q = (x, y, z) => V.add(c, M3.apply(R, [x * k, y * k, z * k]));
    for (let i = 0; i < 8; i++) for (const t of [-1, 0, 1]) { const a = (i * 45 + t * 12) * D, l = t ? 0.86 : 1; pts.push(limb([[...Q(Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.02), 0.11 * k], [...Q(Math.sin(a) * l, Math.cos(a) * l, -0.02), 0.05 * k]])); }
    const E = (x, y, z, r, w = 0) => ellipsoid(Q(x, y, z), r.map((v) => v * k), M3.mul(R, M3.rotZ(w)));
    wear.push([union(0.002, ...pts, torus(c, 0.46 * k, 0.075 * k, M3.mul(R, M3.rotX(90))), E(0, 0, 0, [0.42, 0.42, 0.12]), ...both((s) => E(0.17 * s, 0.05, 0.12, [0.17, 0.1, 0.06], 28 * s)), E(0, -0.02, 0.13, [0.09, 0.24, 0.07]), ...both((s) => E(0.07 * s, 0.24, 0.13, [0.055, 0.07, 0.05]))), 0.003]);
  }
  f = add(f, wear);
  mark('head', V.add(at, [0, 0.02, 0]), 0.17); for (const q of ['L', 'R']) mark('hand' + q, V.mad(wr[q], V.norm(V.sub(wr[q], el[q])), 0.07), 0.105);
  return { field: f, m, neck, sh, el, wr, hip, knee, at, loc, Sp, Fp, Sc, Fc, pel, look };
}
/* ------------------------------------------------------------------------------------------------ cloaks */

const ridgeFold = (q, keen = 1.5) => 1 - Math.abs(2 * (q - Math.floor(q)) - 1) ** keen;
/** The part of a cloak that lies across the breast from one shoulder to the other in hanging folds. `sag` how deep the last one hangs. */
export function across(S, { from = 'R', sag = [0.06, 0.2], n = 5, amp = 0.02, over = 0.02, out = 0.05, body = null } = {}) {
  if (!body) { const g = S.field, top = S.neck[1] + 0.03, b = (x, y, z) => { const v = g(x, y, z), w = (y - top) * 0.9; return v > w ? v : w; }; b.b = g.b; body = b; }
  const a0 = S.sh[from], b0 = S.sh[from === 'R' ? 'L' : 'R'], F = S.Fc, rows = [];
  for (let j = 0; j <= 5; j++) {
    const v = j / 5, row = [], a = V.add(V.lerp(a0, S.neck, 0.45), [0, 0.05 - 0.015 * v, 0]), b = V.add(V.lerp(b0, S.neck, 0.3 - 0.75 * v), [0, 0.06 - 0.02 * v, 0]), g = sag[0] + (sag[1] - sag[0]) * v;
    for (let i = 0; i <= 8; i++) { const t = i / 8, c = 4 * t * (1 - t), k = c ** 0.8; row.push(V.add(V.lerp(a, b, t), V.add([0, -g * k * (1 - 0.35 * (0.5 - t)), 0], V.mul(F, 0.05 + 0.13 * k ** 0.6)))); }
    rows.push(row);
  }
  return sheet(rows, { nu: 60, nv: 60, thick: 0.02, body, gap: over, hold: () => 0.9, side: from === 'R' ? 1 : -1, fold: (u, v) => amp * ridgeFold(v * n) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)))), hem: 1.2, taper: null }) || out;
}
/** Cloth hanging from a line of points `top` down to `low` (as many points): `folds` n, `amp`; `body` keeps it off the figure. */
export function hanging(top, low, { n = 7, amp = 0.03, seed = 1, body = null, gap = 0.02, mid = null, side = 1, thick = 0.02, hem = 0.03, nv = 60, start = 0.25 } = {}) {
  const rows = [], m = 6;
  for (let j = 0; j <= m; j++) { const v = j / m; rows.push(top.map((p, i) => { const q = mid ? V.lerp(V.lerp(p, mid[i], v), V.lerp(mid[i], low[i], v), v) : V.lerp(p, low[i], v); return V.add(q, [0, j === m ? hem * Math.sin(i * 2.4 + seed) : 0, 0]); })); }
  return sheet(rows, { nu: 90, nv, thick, body, gap, side, hem: 1.25, fold: (u, v) => { const q = u * n + 0.25 * Math.sin(v * 3 + seed) + 0.3 * Math.sin(u * 7 + seed * 2); return amp * (2 * ridgeFold(q, 1.6) - 1) * (0.6 + 0.6 * hash(seed, Math.floor(q))) * (start + (1 - start) * smoothstep(0, 0.6, v)); } });
}
export { V, M3, sphere, cone, torus, box, union, add, carve, move, scale, intersect, offset, spline, limb, ellipsoid, sheet, folds, strap, hash, orth, smoothstep, skirt, pleats };
