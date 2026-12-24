/**
 * Two ladies of the court in clay, for the monument to Catherine II: Princess Dashkova sitting over a book, and the empress in the
 * mantle with ermine. Both wear their own dress built here; heads, hands and small things come from lib/court.js.
 */
import * as K from './court.js';
import { skirt, pleats } from '../../chariots/lib/lady.js';
import { portrait } from '../../garden-statues/lib/portrait.js';
import { snail, tress } from '../../garden-statues/lib/hair.js';
import { leaf } from './fauna.js';
import { lockHair } from './bronze.js';
import { onto } from './general.js';
import { silkGown, pump } from './dashkova-gown.js';

const { V, M3, sphere, cone, torus, union, add, intersect, offset, hash, noise3, smoothstep, ellipsoid, limb, orth, fold, grown, D, sheet, snap, strapOn, posed, visage } = K, both = (fn) => [fn(1), fn(-1)];

/** A bare or sleeved arm: bones, a long sleeve that wrinkles where it bends. */
function arm(sh, el, wr, { r = [0.05, 0.041, 0.036, 0.027], creases = 0.008, seed = 1, n = 22 } = {}) {
  const du = V.norm(V.sub(el, sh)), df = V.norm(V.sub(wr, el)), f = union(0.02, cone(sh, el, r[0], r[1]), cone(el, V.lerp(el, wr, 0.3), r[1], r[2] * 1.08), cone(V.lerp(el, wr, 0.3), wr, r[2] * 1.08, r[3]));
  return creases ? grown(f, (x, y, z) => { const p = V.sub([x, y, z], el), t = V.dot(p, du) < 0 ? V.dot(p, du) : V.dot(p, df), q = noise3(x * 14 + seed * 3, y * 14, z * 14); return creases * fold(t * n + q * 1.2 + 0.4 * Math.sin(Math.atan2(p[0], p[2]) + seed), 1.4) * (0.45 + 0.55 * Math.exp(-((t / 0.1) ** 2))); }, 0.016) : f;
}
/** A flounce round an arm: rings of loops. */
const flounce = (c, d, r, { rows = 2, out = 0.03, len = 0.045, n = 8, seed = 1 } = {}) => union(0.003, ...Array.from({ length: rows }, (_, i) => K.lace(V.mad(c, V.norm(d), i * 0.02 - 0.012), d, { r: r * (1 - 0.06 * i), out: out * (1 - 0.15 * i), len, n: n + i, seed: seed + i })));
/** A ruffle along a line of points that lies on a body: `w` high, standing out along `n`. */
export function ruffle(pts, normal, { w = 0.016, loops = 22, seed = 1, r = 0.0062, stand = 0.5 } = {}) {
  const S = loops * 7, L = K.spline(pts, S), P = [], edge = [];
  for (let i = 0; i <= S; i++) {
    const p = L[Math.min(i, L.length - 1)], q = i / 7 * Math.PI * 2 * (1 + 0.04 * Math.sin(i * 0.31 + seed)), n = V.norm(normal(p)), e = V.norm(V.sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])); let u = V.norm(V.cross(n, e)); if (u[1] > 0) u = V.mul(u, -1);
    const deep = 1 + 0.25 * hash(seed, Math.floor(i / 7)), root = V.mad(p, n, r * 0.3), end = V.add(V.mad(V.mad(root, u, w * (0.92 + 0.1 * Math.cos(q)) * deep), n, w * stand * (0.55 + 0.5 * Math.sin(q))), V.mul(e, w * 0.42 * Math.cos(q)));
    P.push(cone(root, end, r * 0.62, r * 0.44)); edge.push([...end, r * 0.6]);
  }
  return union(0.002, ...P, K.tube(edge));
}

/**
 * Princess Ekaterina Dashkova, president of the two academies: she sits bent over an open book on her knees, the wide gown covers the bench.
 * Frame as the men: z out of the axis of the monument, y = 0 the bronze ring.
 */
export function dashkova(mark) {
  // everything in the frame of the sitting figure (dashkova-gown.js); at the end she is turned to her right, towards Derzhavin, as on the photographs
  const TURN = M3.rotY(-31), PLACE = [0, 0, 0.885], note = (n, c, r) => mark(n, V.add(PLACE, M3.apply(TURN, c)), r);
  const P = [0, 0.63, 0], N = [0, 1.12, 0.065], up = V.norm(V.sub(N, P)), Sx = orth([1, 0, 0], up), Cz = V.cross(Sx, up), C = (a, b, c) => V.add(V.lerp(P, N, b), V.add(V.mul(Sx, a), V.mul(Cz, c))), CR = M3.fromAxes(Sx, up, Cz);
  const sh = { L: C(0.138, 0.82, -0.012), R: C(-0.138, 0.82, -0.012) }, wr = { L: [0.142, 0.688, 0.228], R: [-0.135, 0.69, 0.21] }, el = { L: K.joint(sh.L, wr.L, 0.265, 0.235, [0.9, -0.5, -0.4]), R: K.joint(sh.R, wr.R, 0.265, 0.235, [-0.9, -0.5, -0.4]) };
  const waist = C(0, 0.27, 0.0), torso = union(0.045, ellipsoid(C(0, 0.6, 0.002), [0.13, 0.135, 0.098], CR), ellipsoid(C(0, 0.8, -0.012), [0.118, 0.07, 0.07], CR), ellipsoid(C(0, 0.4, 0.004), [0.108, 0.12, 0.09], CR), ...both((s) => ellipsoid(C(0.058 * s, 0.665, 0.074), [0.056, 0.055, 0.05], CR)), cone(V.mad(sh.L, up, 0.0), V.mad(sh.R, up, 0.0), 0.047), ...['L', 'R'].map((q) => cone(V.mad(N, Cz, -0.018), V.mad(sh[q], up, 0.006), 0.036, 0.04)));
  // the bodice: a fitted front with folds drawn to the point of the waist, a low neck
  const neck = (x, y, z) => { const p = V.sub([x, y, z], P), a = V.dot(p, Sx), b = V.dot(p, up), c = V.dot(p, Cz), e = Math.hypot(a, (b - 0.5) * (c > 0 ? 0.72 : 1.25)); return Math.max(0.1 - e, Math.abs(a) - 0.15); }, bod = intersect(grown(offset(torso, 0.012), (x, y, z) => { const p = V.sub([x, y, z], waist), a = V.dot(p, Sx), b = V.dot(p, up); return 0.006 * fold(Math.atan2(a, b + 0.05) * 3.4 + 0.5 * noise3(x * 9, y * 9, z * 9)) * smoothstep(0.02, 0.1, b); }, 0.008), K.cutter((x, y, z) => neck(x, y, z) * 0.8), 0.006);
  const gown = intersect(silkGown().field, K.cutter((x, y, z) => { const a = M3.apply(TURN, [x, 0, z]); return Math.max(-0.002 - y, Math.hypot(a[0], a[2] + PLACE[2]) - 1.236 - 0.2 * smoothstep(0.05, 0.3, y)); }), 0.012), girdle = Array.from({ length: 19 }, (_, i) => { const a = i / 18 * 2 * Math.PI; return [...C(Math.sin(a) * 0.112, 0.245 - 0.03 * Math.cos(a), Math.cos(a) * 0.094), 0.012]; });
  const wear = [[bod, 0.004], [gown, 0.02], [limb(girdle, 54), 0.005]];
  /* ---- arms: a ruched sleeve to the elbow, two flounces, the bare forearm */
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    const d = V.norm(V.sub(wr[q], el[q])), up1 = arm(sh[q], V.mad(el[q], d, 0.02), V.mad(el[q], d, 0.045), { r: [0.057, 0.06, 0.056, 0.048], creases: 0.017, seed: 3 + s, n: 15 });
    wear.push([up1, 0.012], [arm(V.mad(el[q], d, 0.02), V.lerp(el[q], wr[q], 0.4), wr[q], { r: [0.036, 0.034, 0.03, 0.0215], creases: 0 }), 0.004], [flounce(V.mad(el[q], d, 0.035), d, 0.043, { rows: 2, out: 0.026, len: 0.05, n: 9, seed: 2 + s }), 0.003], [torus(V.mad(el[q], d, 0.034), 0.046, 0.0085, M3.alongY(d)), 0.004]);
    const h = K.handClay(wr[q], q === 'L' ? [-0.62, -0.5, 0.6] : [0.5, -0.52, 0.7], q === 'L' ? [0.15, 0.85, 0.5] : [-0.35, 0.72, 0.6], q === 'L' ? 'R' : 'L', { curl: [[14, 18, 10], [18, 20, 12], [22, 24, 12], [26, 26, 14]], thumb: [[0.8, 0.5, -0.2], [0.65, 0.75, -0.2], [0.5, 0.85, -0.2]] }, 0.92); wear.push([h.field || h, 0.006]); note('hand' + q, V.mad(wr[q], d, 0.07), 0.1);
  }
  const bk = K.book([-0.018, 0.608, 0.312], [0.1, 0.62, -0.78], [0.0, 0.8, 0.6], 0.115, 0.15, 9, 0.017);
  /* ---- the ruffled neck, the ribbon and the star */
  const skin = offset(torso, 0.018), nl = Array.from({ length: 19 }, (_, i) => { const a = (i / 18 - 0.5) * 2 * 2.7, c = Math.cos(a); return snap(skin, C(Math.sin(a) * 0.112, (0.5 - (c > 0 ? 0.148 : 0.075) * c) / 0.5, c > 0 ? 0.03 + 0.09 * c : 0.03 + 0.1 * c)); });
  wear.push([ruffle(nl, (p) => V.sub(p, C(0, 0.7, -0.03)), { w: 0.03, loops: 24, r: 0.0088 }), 0.004]);
  const sash = strapOn([C(-0.105, 0.9, 0.02), C(-0.095, 0.83, 0.09), C(-0.04, 0.66, 0.15), C(0.05, 0.45, 0.13), C(0.11, 0.28, 0.06)], { w: 0.062, t: 0.011, body: offset(torso, 0.018), n: 34 });
  wear.push([sash, 0.002]); const all = add(torso, wear.slice()); wear.push([K.star(all, C(0.075, 0.67, 0.18), Cz, up, 0.036, 0), 0.0015], [bk, 0.002]);
  // the shoe that peeps out from under the hem, worked with flowers
  wear.push([pump(), 0.004]);
  /* ---- the head, bent over the page */
  const look = V.norm([Math.sin(-9 * D) * Math.cos(-33 * D), Math.sin(-33 * D), Math.cos(-9 * D) * Math.cos(-33 * D)]), hx = V.norm(V.cross([0.06, 1, 0], look)), HR = M3.fromAxes(hx, V.cross(look, hx), look), at = V.add(V.mad(N, up, 0.105), [-0.012, 0.0, 0.075]), Hd = (p) => V.add(at, M3.apply(HR, V.mul(p, 1)));
  wear.push([cone(V.mad(N, Cz, -0.012), Hd([0, -0.03, -0.022]), 0.05, 0.047), 0.022]); for (const [q, k] of dashkovaHead()) wear.push([posed(q, HR, at, 1), k]);
  note('head', at, 0.16);
  return posed(add(torso, wear), TURN, PLACE, 1);
}

/** The princess's head: an oval face with lowered lids, hair combed up high in waves with a wreath of loops on top, a long lock that falls on her breast. */
function dashkovaHead() {
  const face = portrait('ideal', { high: { crown: 0.124, brow: 0.0235, eye: 0.0035, nose: -0.0445, mouth: -0.0625, chin: -0.1115 }, wide: { temple: 0.0705, bone: 0.0685, jaw: 0.0585, chin: 0.0365 }, cheek: 0.0048, chin: { out: 0.0055, w: 0.0165, h: 0.0135, under: 0.003 },
    eye: { gap: 0.0308, w: 0.0168, open: 0.0066, lid: 0.0048 }, brow: { edge: 0.6, arch: 0.0058, deep: 0.0105, out: 0.0012 }, nose: { root: 0.0128, tip: 0.0198, hump: 0.0006, bridge: 0.0048, wings: 0.0148 }, mouth: { w: 0.0195, upper: 0.0062, lower: 0.0088, full: 0.0038, bow: 0.0016, smile: 0.0008 } });
  const c = [0, 0.052, -0.02], R = [0.079, 0.1, 0.098], parts = [[face, 0.003]], wavy = both((s) => [
    [[7 * s, 0.38, -0.002, 0.7], [9 * s, 0.56, 0.012], [12 * s, 0.76, 0.014], [16 * s, 0.93, 0.006]], [[21 * s, 0.36, -0.002, 0.7], [26 * s, 0.52, 0.013], [34 * s, 0.72, 0.015], [44 * s, 0.9, 0.006]], [[34 * s, 0.28, -0.002, 0.8], [43 * s, 0.42, 0.013], [58 * s, 0.62, 0.015], [74 * s, 0.86, 0.006]],
    [[41 * s, 0.12, -0.003, 0.8], [56 * s, 0.24, 0.012], [77 * s, 0.48, 0.015], [96 * s, 0.8, 0.006]], [[45 * s, -0.04, -0.004, 0.7], [64 * s, 0.03, 0.01], [90 * s, 0.26, 0.014], [116 * s, 0.7, 0.006]], [[56 * s, -0.2, -0.003, 0.7], [80 * s, -0.16, 0.009], [106 * s, 0.08, 0.013], [134 * s, 0.6, 0.006]],
    [[104 * s, -0.42, 0.0, 0.8], [118 * s, -0.14, 0.01], [140 * s, 0.2, 0.012], [156 * s, 0.62, 0.006]], [[146 * s, -0.55, 0.0], [158 * s, -0.2, 0.01], [168 * s, 0.2, 0.012], [172 * s, 0.7, 0.006]]]).flat();
  parts.push(...lockHair(wavy, { r: 0.0142, c, R, seed: 31, wave: 0.3, waves: 1.9, deep: 0.0034 }));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI, p = [Math.sin(a) * 0.043, 0.163 + 0.006 * hash(i, 3), -0.026 + Math.cos(a) * 0.038], n = V.norm([Math.sin(a), 0.55, Math.cos(a)]); parts.push([snail(p, n, 0.0245 + 0.004 * hash(i, 5), { turns: 1.4, hand: i % 2 ? 1 : -1, at: 90 * i, thick: 0.36, rise: 0.4 }), 0.0025]); }
  parts.push([ellipsoid([0, 0.155, -0.026], [0.042, 0.026, 0.037]), 0.008]);
  const lock = (p, r, seed) => parts.push([tress(p.map(([x, y, z, k = 1]) => [x, y, z, r * k]), (q) => V.norm([q[0] * 2, 0, 0.3 + q[2]]), { flat: 0.78, strands: 3, deep: 0.003, wave: 0.55, waves: 2.6, twist: 34, phase: seed, seed }), 0.004]);
  lock([[-0.066, -0.01, -0.045, 0.8], [-0.074, -0.065, -0.028], [-0.066, -0.125, 0.012], [-0.07, -0.18, 0.05], [-0.064, -0.232, 0.076, 0.75]], 0.0155, 2); lock([[0.066, -0.01, -0.05, 0.8], [0.072, -0.07, -0.05], [0.064, -0.13, -0.022], [0.07, -0.175, 0.01, 0.75]], 0.0145, 5);
  return parts;
}

/**
 * Her head (frame of the head, metres): hair combed up from a high brow and waved back over the temples, curls over the ears, long locks on the neck
 * that roll up on the shoulders, and over it, standing like a diadem, the wreath of broad laurel leaves that lie over one another. Parts for `add`.
 */
function empressHead() {
  const face = portrait('matron', { high: { crown: 0.126, brow: 0.0255, eye: 0.0045, nose: -0.0425, mouth: -0.063, chin: -0.1155 }, wide: { temple: 0.0755, bone: 0.0758, jaw: 0.071, chin: 0.049 }, square: 2.35, cheek: 0.0076, jowl: 0.0046, bone: 0.0004, age: 0.12, chin: { out: 0.0056, w: 0.021, h: 0.0155, under: 0.0065 },
    eye: { gap: 0.0325, w: 0.0168, open: 0.0136, lid: 0.0036, pupil: 0.003 }, brow: { edge: 0.8, arch: 0.0066, deep: 0.0112, out: 0.0022 }, nose: { root: 0.0125, tip: 0.0205, up: 0.0008, hump: 0.0014, bridge: 0.0056, ball: 0.0086, wings: 0.0166, wing: 0.9 }, mouth: { w: 0.0245, upper: 0.0058, lower: 0.0084, full: 0.0034, smile: 0.003, bow: 0.0012, part: 0.0014 } });
  const parts = [[face, 0.003]], c = [0, 0.034, -0.014], R = [0.082, 0.094, 0.103];
  const at = (a, e, l) => { const q = Math.sqrt(Math.max(0, 1 - e * e)); return V.add(c, [Math.sin(a * D) * q * (R[0] + l), e * (R[1] + l), Math.cos(a * D) * q * (R[2] + l)]); }, out = (p) => V.norm([(p[0] - c[0]) / R[0] ** 2, (p[1] - c[1]) / R[1] ** 2, (p[2] - c[2]) / R[2] ** 2]);
  parts.push(...lockHair(both((s) => [
    [[5 * s, 0.6, -0.002, 0.7], [7 * s, 0.76, 0.02], [10 * s, 0.92, 0.02], [30 * s, 0.98, 0.01]], [[15 * s, 0.58, -0.002, 0.7], [20 * s, 0.73, 0.02], [32 * s, 0.87, 0.02], [70 * s, 0.93, 0.01]],
    [[25 * s, 0.54, -0.002, 0.7], [33 * s, 0.67, 0.018], [50 * s, 0.76, 0.014], [90 * s, 0.8, 0.01]], [[33 * s, 0.48, -0.002, 0.8], [44 * s, 0.57, 0.012], [64 * s, 0.6, 0.014], [100 * s, 0.6, 0.01]],
    [[38 * s, 0.38, -0.002, 0.8], [51 * s, 0.44, 0.012, 1.1], [74 * s, 0.4, 0.015, 1.1], [108 * s, 0.34, 0.01]], [[41 * s, 0.26, -0.003, 0.8], [56 * s, 0.29, 0.011, 1.1], [80 * s, 0.18, 0.016, 1.2], [110 * s, 0.08, 0.011]],
    [[43 * s, 0.12, -0.004, 0.7], [60 * s, 0.13, 0.01, 1.1], [83 * s, -0.04, 0.016, 1.2], [112 * s, -0.16, 0.011]],
    [[120 * s, 0.75, 0.004], [140 * s, 0.4, 0.008], [150 * s, 0, 0.01], [158 * s, -0.4, 0.008]], [[165 * s, 0.7, 0.004], [168 * s, 0.35, 0.008], [170 * s, 0, 0.01], [172 * s, -0.45, 0.008]], [[122 * s, 0.35, 0.004], [128 * s, 0.05, 0.01], [132 * s, -0.3, 0.012], [140 * s, -0.6, 0.008]]]).flat(), { r: 0.0135, c, R, seed: 72, wave: 0.26, waves: 1.5, deep: 0.0036 }));
  // the mass behind the neck, curls over the ears, long locks down the neck
  parts.push([union(0.03, ellipsoid([0, -0.03, -0.082], [0.072, 0.07, 0.042]), ellipsoid([0, -0.125, -0.075], [0.07, 0.07, 0.034])), 0.014]);
  const roll = (x, y, z, r, o, h, a = 80) => parts.push([snail([x, y, z], V.norm(o), r, { turns: 1.6, hand: h, at: a, thick: 0.32, rise: 0.4 }), 0.0025]);
  for (const s of [1, -1]) {
    
    const lock = (p, r, seed) => parts.push([tress(p.map(([x, y, z, k = 1]) => [x * s, y, z, r * k]), (q) => V.norm([q[0] * 3, 0, 0.35 + q[2]]), { flat: 0.72, strands: 4, deep: 0.0032, wave: 0.42, waves: 1.7, twist: 26, phase: seed * (s > 0 ? 1 : 1.7), seed: seed + s }), 0.004]);
    lock([[0.076, 0.022, 0.03, 0.8], [0.088, 0.0, 0.022], [0.096, -0.022, 0.0], [0.09, -0.036, -0.02], [0.082, -0.026, -0.03, 0.6]], 0.0145, 4.1); lock([[0.084, 0.012, -0.012, 0.8], [0.097, -0.02, -0.02], [0.098, -0.052, -0.012], [0.086, -0.064, 0.006], [0.081, -0.05, 0.012, 0.6]], 0.0155, 5.7); lock([[0.084, 0.01, -0.045, 0.8], [0.095, -0.03, -0.055], [0.09, -0.07, -0.046], [0.094, -0.1, -0.03, 0.7]], 0.017, 6.3);
    lock([[0.08, -0.03, -0.04], [0.09, -0.075, -0.045, 1.1], [0.078, -0.12, -0.036, 1.1], [0.082, -0.16, -0.018, 0.9]], 0.0175, 1.3); lock([[0.066, -0.05, -0.07], [0.076, -0.11, -0.075, 1.1], [0.08, -0.165, -0.06, 1.05], [0.1, -0.2, -0.035, 0.8]], 0.0185, 2.9);
    roll(0.086 * s, -0.098, -0.018, 0.021, [s, 0.1, 0.75], s, 30); roll(0.083 * s, -0.152, -0.002, 0.022, [s * 0.8, 0.2, 1], -s, 150); roll(0.112 * s, -0.19, -0.012, 0.021, [s * 0.6, 0.7, 0.8], s, 250);
  }
  // the wreath: pairs of leaves from behind the ears to the middle of the brow, one over another, the points up and forward; berries between them
  const path = [[128, -0.12], [106, 0.2], [83, 0.5], [58, 0.74], [32, 0.88], [6, 0.93]], way = (t) => { const q = Math.min(4.999, Math.max(0, t * 5)), i = Math.floor(q), f = q - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; };
  for (const s of [1, -1]) {
    const P = (t, l) => { const [a, e] = way(t); return at(a * s, e, l); };
    parts.push([limb(Array.from({ length: 12 }, (_, i) => [...P(i / 11, 0.019), 0.0052])), 0.002]);
    for (let i = 0; i < 7; i++) for (const k of [-1, 1]) {
      const h = (n) => hash(i * 2 + (k > 0), n, s + 2), t = (i + 0.1 + 0.42 * (k > 0)) / 7.6, a = P(t, 0.02), b = P(Math.min(1, t + 0.12), 0.02), n = out(a), f = V.norm(V.sub(b, a)), w = V.norm(V.cross(n, f)), side = (V.dot(w, [0, 1, 0]) > 0 ? 1 : -1) * k, d = V.norm(V.add(V.mad(f, w, side * (0.34 + 0.3 * h(1))), V.mul(n, 0.1 + 0.16 * h(2))));
      parts.push([leaf(V.mad(a, w, side * 0.004), d, V.norm(V.mad(n, w, side * (0.3 - 0.5 * h(3)))), 0.066 + 0.012 * h(4), 0.0165 + 0.003 * h(5), { bend: 0.1 + 0.16 * h(6), fold: 0.36, thick: 0.0036, seed: i * 9 + k + s }), 0.0012]);
    }
    for (let i = 0; i < 5; i++) { const p = P((i + 0.7) / 5.2, 0.027); parts.push([sphere(V.add(p, [0, 0.004, 0]), 0.0058), 0.0015]); }
  }
  // over the middle the points of the two boughs meet
  for (const [x, dx, l, k] of [[-0.004, 0.75, 0.06, 1], [0.006, -0.6, 0.064, 2], [0.004, 0.12, 0.05, 3]]) parts.push([leaf(V.add(at(0, 0.93, 0.02), [x, 0.001, -0.004 * k]), V.norm([dx, 0.55, -0.1]), [0, 0.25, 1], l, 0.0165, { bend: 0.2, fold: 0.36, thick: 0.0036, seed: 70 + k }), 0.0012]);
  return parts;
}

/** The empress: 1.75 m to the crown of her head, y = 0 under the soles, +z the way she faces, +x her left. */
export function empress(mark) {
  const body = union(0.05, ellipsoid([0, 1.29, 0.0], [0.138, 0.14, 0.1]), ellipsoid([0, 1.395, -0.016], [0.135, 0.065, 0.074]), ellipsoid([0, 1.13, 0.004], [0.122, 0.13, 0.1]), ...both((s) => ellipsoid([0.066 * s, 1.292, 0.082], [0.064, 0.064, 0.058])), cone([0.165, 1.4, -0.02], [-0.165, 1.4, -0.02], 0.048), ...both((s) => cone([0, 1.47, -0.02], [0.155 * s, 1.41, -0.02], 0.04, 0.045)));
  const bodice = grown(offset(body, 0.012), (x, y) => { const low = smoothstep(1.24, 1.12, y); return 0.008 * low * fold(y * 24 + x * 3 + 0.8 * noise3(x * 9, y * 9, 3), 1.4) + 0.004 * (1 - low) * fold(Math.atan2(x, y - 1.02) * 6, 1.5); }, 0.01);
  // the dress falls from a gathered girdle in long folds; the right foot comes out under the hem
  const P = pleats({ n: 17, amp: 0.042, from: 0.3, seed: 11, warp: 0.5, crest: 1.6, split: 0.3, wander: 0.3, drift: (th, v) => 0.12 * v * Math.sin(th + 0.6) }), gown = union(0.03, skirt([[1.1, 0, 0.002, 0.128, 0.108], [1.04, 0, 0.004, 0.15, 0.13], [0.93, 0, 0.004, 0.176, 0.152], [0.72, 0.004, 0.006, 0.194, 0.17], [0.46, 0.008, 0.012, 0.212, 0.19], [0.2, 0.012, 0.018, 0.24, 0.22], [0.02, 0.014, 0.024, 0.272, 0.256]], P, { hollow: 0, soft: 0.68 }),
    // the thigh and the knee of the free leg show through the cloth
    limb([[-0.07, 0.86, 0.08, 0.06], [-0.075, 0.55, 0.15, 0.062], [-0.06, 0.25, 0.14, 0.05]]), limb([[0.12, 0.2, 0.19, 0.022], [0.0, 0.09, 0.262, 0.026], [-0.12, 0.06, 0.26, 0.02]]), limb([[0.2, 0.14, 0.12, 0.024], [0.12, 0.055, 0.24, 0.026], [0.02, 0.035, 0.285, 0.018]]), limb([[-0.22, 0.3, 0.1, 0.02], [-0.19, 0.12, 0.17, 0.026], [-0.1, 0.03, 0.265, 0.02]]));
  const sh = { L: [0.172, 1.395, -0.016], R: [-0.172, 1.395, -0.016] }, wr = { L: [0.262, 0.862, 0.115], R: [-0.31, 0.9, 0.17] }, el = { L: K.joint(sh.L, wr.L, 0.3, 0.255, [0.7, 0, -0.9]), R: K.joint(sh.R, wr.R, 0.3, 0.255, [-0.7, 0, -0.9]) };
  const wear = [[bodice, 0.004], [intersect(gown, K.cutter((x, y) => -y), 0.003), 0.006], [union(0.004, ...[0, 1, 2].map((i) => limb(Array.from({ length: 25 }, (_, k) => { const a = k / 24 * 2 * Math.PI, w = 0.004 * Math.sin(a * 16 + i); return [Math.sin(a) * (0.137 + w), 1.1 - 0.013 * i, 0.003 + Math.cos(a) * (0.118 + w), 0.0085]; }), 96))), 0.003]];
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    const d = V.norm(V.sub(wr[q], el[q])); wear.push([arm(sh[q], el[q], V.mad(wr[q], d, -0.012), { r: [0.054, 0.047, 0.044, 0.034], creases: 0.0105, seed: 5 + s, n: 21 }), 0.016], [flounce(V.mad(wr[q], d, -0.018), d, 0.03, { rows: 1, out: 0.014, len: 0.032, n: 8 }), 0.003], [cone(V.mad(wr[q], d, -0.03), wr[q], 0.026, 0.0225), 0.004]);
    const g = q === 'R' ? K.handClay(wr[q], [0.12, -0.42, 0.9], [-0.95, 0.1, 0.2], 'L', 'grip', 0.95) : K.handClay(wr[q], [0.02, -0.92, 0.35], [0.9, 0.05, 0.3], 'R', 'grip', 0.95); wear.push([g.field || g, 0.006]); mark('hand' + q, V.mad(wr[q], d, 0.07), 0.1);
  }
  /* ---- the sceptre in her right hand, the wreath in the left */
  const gR = K.grip(wr.R, [0.12, -0.42, 0.9], [-0.95, 0.1, 0.2], 'R'), ax = V.norm([-0.13, 1, 0.07]), at = (t) => V.mad(gR.c, ax, t), RS = M3.alongY(ax);
  wear.push([add(cone(at(-0.13), at(0.4), 0.0125, 0.0095), [[ellipsoid(at(-0.15), [0.017, 0.027, 0.017], RS), 0.004], [ellipsoid(at(-0.185), [0.009, 0.016, 0.009], RS), 0.003], ...[-0.115, -0.09, 0.075, 0.1, 0.23, 0.25, 0.385].map((t) => [torus(at(t), 0.0135, 0.0045, RS), 0.002]), [ellipsoid(at(0.165), [0.0165, 0.055, 0.0165], RS), 0.004], [ellipsoid(at(0.315), [0.0145, 0.05, 0.0145], RS), 0.004], [ellipsoid(at(0.415), [0.018, 0.017, 0.018], RS), 0.003], [union(0.003, cone(at(0.425), at(0.46), 0.006, 0.004), cone(V.add(at(0.446), [0.013, 0, 0]), V.add(at(0.446), [-0.013, 0, 0]), 0.0042)), 0.002]]), 0.002]);
  const gL = K.grip(wr.L, [0.02, -0.92, 0.35], [0.9, 0.05, 0.3], 'L'), wc = V.add(gL.c, [0.012, -0.085, 0.035]), wn = V.norm([0.6, 0.1, 0.8]), wx = orth([1, 0, -0.75], wn), wy = V.cross(wn, wx);
  wear.push([union(0.003, torus(wc, 0.082, 0.0085, M3.alongY(wn)), ...Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 2 * Math.PI, e = (i % 3 - 1), t = V.norm(V.add(V.mul(wx, -Math.sin(a)), V.mul(wy, Math.cos(a)))), o = V.add(V.mul(wx, Math.cos(a)), V.mul(wy, Math.sin(a))), c = V.add(V.mad(wc, o, 0.082 + 0.012 * e), V.mul(wn, 0.009 * (i % 2 ? 1 : -1))); return ellipsoid(c, [0.0095, 0.0235, 0.0058], M3.alongY(V.norm(V.mad(t, o, 0.45 * e)), wn)); })), 0.002]);
  /* ---- the ribbon from the right shoulder to the left hip, with a bow and the cross that hangs from it */
  const over = offset(union(0.02, body, bodice), 0.004), sash = strapOn([[-0.11, 1.465, -0.02], [-0.105, 1.42, 0.07], [-0.05, 1.31, 0.17], [0.03, 1.2, 0.15], [0.1, 1.1, 0.1], [0.145, 1.02, 0.03]], { w: 0.078, t: 0.012, body: over, n: 44 }), line = sash.line;
  wear.push([grown(sash, (x, y, z) => { let b = 9, v = 0; for (let i = 0; i < line.length - 1; i += 2) { const r = V.dist(line[i], [x, y, z]); if (r < b) { b = r; v = V.dot(V.sub([x, y, z], line[i]), V.norm(V.cross(V.norm(V.sub(line[i + 1], line[i])), [0, 0, 1]))); } } return 0.005 * fold(v / 0.04 + 0.3, 1.4); }, 0.007), 0.002]);
  const bw = [0.142, 1.045, 0.085]; wear.push([union(0.004, sphere(bw, 0.013), ...both((s) => ellipsoid(V.add(bw, [0.026 * s, 0.006, -0.008 * s]), [0.028, 0.015, 0.011], M3.rotZ(16 * s))), limb([[...bw, 0.01], ...[[0.15, 0.95, 0.12, 0.013], [0.14, 0.84, 0.15, 0.015], [0.155, 0.74, 0.17, 0.013]]]), limb([[...bw, 0.01], [0.175, 0.94, 0.09, 0.012], [0.185, 0.82, 0.12, 0.014], [0.18, 0.72, 0.14, 0.011]])), 0.003]);
  /* ---- the mantle: from the shoulders to the ground, over the edge of the drum behind her and down in a train of hanging folds between
     the heads of Orlov and Chichagov, a long corner on her left; a broad border of fur, eagles woven into the cloth */
  const TR = 2.43, tr = (r) => r.map((q) => V.mul(q, 1 / TR)), mrow = (y, r) => r.map(([x, z]) => [x, y, z]);
  const mant = [mrow(1.42, [[-0.165, 0.05], [-0.2, -0.05], [-0.1, -0.1], [0, -0.112], [0.1, -0.1], [0.2, -0.05], [0.165, 0.05]]), mrow(1.15, [[-0.235, 0.03], [-0.27, -0.09], [-0.14, -0.175], [0, -0.2], [0.14, -0.18], [0.27, -0.09], [0.235, 0.03]]), mrow(0.8, [[-0.31, 0.05], [-0.315, -0.1], [-0.17, -0.25], [0, -0.32], [0.17, -0.27], [0.315, -0.1], [0.31, 0.04]]), mrow(0.42, [[-0.335, 0.06], [-0.35, -0.12], [-0.2, -0.36], [0, -0.46], [0.2, -0.38], [0.355, -0.12], [0.35, 0.05]]),
    tr([[-0.85, 0.08, 0.1], [-0.97, 0.2, -0.42], [-0.52, 0.4, -1.2], [0.05, 0.5, -1.5], [0.58, 0.42, -1.35], [1.02, 0.2, -0.5], [0.94, 0.08, 0.02]]), tr([[-0.98, -0.1, -0.72], [-1.0, -0.02, -1.15], [-0.52, 0.06, -1.68], [0.1, 0.1, -1.95], [0.68, 0.06, -1.85], [1.18, 0.0, -1.15], [1.15, -0.1, -0.7]]),
    // behind the drum it hangs to the heads of Orlov and Chichagov, gathered at the two corners of the cornice and lower in the middle [photos Commons]
    tr([[-1.04, -0.55, -1.05], [-0.92, -0.56, -1.3], [-0.42, -0.64, -1.66], [0.1, -0.76, -1.86], [0.62, -0.66, -1.78], [1.12, -0.5, -1.4], [1.22, -0.5, -0.95]]), tr([[-0.99, -1.05, -1.05], [-0.83, -1.07, -1.22], [-0.4, -1.22, -1.52], [0.1, -1.42, -1.7], [0.56, -1.32, -1.6], [1.0, -1.1, -1.3], [1.13, -1.1, -0.98]]),
    tr([[-0.94, -1.58, -1.02], [-0.72, -1.6, -1.1], [-0.34, -1.77, -1.3], [0.1, -1.97, -1.44], [0.5, -1.87, -1.33], [0.88, -1.62, -1.14], [1.06, -1.66, -0.98]]), tr([[-0.87, -2.05, -1.02], [-0.62, -2.05, -1.06], [-0.3, -2.2, -1.15], [0.1, -2.4, -1.2], [0.45, -2.3, -1.15], [0.78, -2.05, -1.07], [0.99, -2.15, -0.95]])];
  // the swags: [where on the cloth it hangs, how deep, how high the fold stands]; the lip of a fold is steep below and runs out above
  const SW = [[0.585, 0.05, 0.03], [0.61, 0.115, 0.045], [0.645, 0.17, 0.052], [0.69, 0.205, 0.055], [0.745, 0.215, 0.05], [0.805, 0.2, 0.04]];
  const swags = (u, v) => { const T = Math.min(1, Math.max(0, (0.95 - u) / 0.88)); let f = 0; SW.forEach(([v0, deep, a], k) => { const t = T ** (0.78 + 0.5 * hash(k, 41)), arc = 4 * t * (1 - t) * (k % 2 ? smoothstep(k > 2 ? 1 : 0, k > 2 ? 0.72 : 0.3, T) ** 0.5 : 1); const d = v - v0 - deep * arc ** 0.55 - 0.012 * Math.sin(u * 9 + k * 2.1), w = 0.075, q = d < 0 ? Math.max(0, 1 + d / w) ** 1.6 : Math.max(0, 1 - d / (w * 0.3)); f = Math.max(f, a * (0.35 + 0.65 * arc) * q); }); return f; };
  // an eagle with two heads in the cloth, `e` = how high at a point (a across, b down) of its own square
  const eagle = (a, b) => { const o = (x, y, rx, ry, t = 0) => { const X = a - x, Y = b - y, c = Math.cos(t), k = Math.sin(t); return 1 - ((X * c + Y * k) / rx) ** 2 - ((Y * c - X * k) / ry) ** 2; }; return Math.sqrt(Math.max(0, o(0, 0.05, 0.22, 0.5), o(0.5, -0.25, 0.2, 0.55, -0.35), o(-0.5, -0.25, 0.2, 0.55, 0.35), o(0.75, -0.1, 0.13, 0.42, -0.2), o(-0.75, -0.1, 0.13, 0.42, 0.2), o(0.19, -0.6, 0.15, 0.13), o(-0.19, -0.6, 0.15, 0.13), o(0, 0.72, 0.28, 0.24), o(0, -0.88, 0.14, 0.13))); };
  const spots = [[0.2, 0.3], [0.38, 0.24], [0.6, 0.27], [0.8, 0.32], [0.3, 0.41], [0.5, 0.38], [0.7, 0.42], [0.86, 0.47], [0.17, 0.48], [0.4, 0.53], [0.6, 0.55], [0.78, 0.57], [0.25, 0.6], [0.47, 0.67], [0.68, 0.71], [0.2, 0.74], [0.85, 0.72], [0.36, 0.81], [0.56, 0.84], [0.8, 0.86]];
  const furry = (p) => 0.0055 * noise3(p[0] * 40, p[1] * 32, p[2] * 40) + 0.003 * noise3(p[0] * 80, p[1] * 66, p[2] * 80);
  const mantle = sheet(mant, { nu: 200, nv: 270, thick: 0.02, body: union(0.02, gown, body), gap: 0.018, side: -1, hem: 1.4, fold: (u, v, p) => {
    const q = u * 9.4 + 0.3 * Math.sin(v * 3 + 5 * u) + 0.2 * Math.sin(u * 9 + 1) + 0.3 * Math.sin(v * 5 + u * 7), k = 0.66 + 0.55 * hash(4, Math.floor(q)), e = Math.min(u, 1 - u), w = smoothstep(0.57, 0.66, v + 0.05 * Math.sin(u * 6)) * smoothstep(0.02, 0.12, e);
    const long = 0.058 * (2 * k * fold(q, 1.5) - 0.75) * (0.2 + 0.8 * smoothstep(0, 0.4, v)) * smoothstep(0, 0.06, e), sag = swags(u, v) + (0.25 - 0.2 * smoothstep(0.6, 0.72, v)) * long - 0.012;
    let f = 0; const wide = 0.5 + 0.75 * v; for (const [a, b] of spots) { const A = (u - a) * wide / 0.062, B = (v - b) * 2.35 / 0.062; if (Math.abs(A) < 1.1 && Math.abs(B) < 1.1) f = 0.0105 * eagle(A, B); }
    const band = Math.max(smoothstep(0.075, 0.064, e), smoothstep(0.968, 0.974, v));
    return long * (1 - w) + sag * w + f * (1 - band) + band * (0.011 + furry(p));
  } });
  const fur = (x, y, z) => furry([x, y, z]), edge = both((s) => { const L = []; for (let i = 0; i <= 16; i++) { const v = i / 16 * 0.6; L.push([...mantle.at(s > 0 ? 0.985 : 0.015, v), 0.022 + 0.006 * Math.sin(v * 14 + s)]); } return grown(limb(L, 40), fur, 0.01); });
  // the fur sides are turned out over the arms: a second layer that ends in a waving edge, higher on her right
  const flap = both((s) => { const h = s > 0 ? [0.5, 0.56, 0.65, 0.74] : [0.7, 0.73, 0.79, 0.84], row = (y, z) => z.map(([a, b], i) => [a * s, Array.isArray(y) ? y[i] : y, b]); return sheet([row(1.22, [[0.235, 0.05], [0.272, -0.02], [0.266, -0.1], [0.2, -0.165]]), row(1.05, [[0.262, 0.065], [0.3, -0.01], [0.3, -0.1], [0.24, -0.185]]), row(0.88, [[0.29, 0.075], [0.325, -0.005], [0.325, -0.1], [0.265, -0.21]]), row(h, [[0.315, 0.09], [0.352, 0.0], [0.35, -0.11], [0.29, -0.235]])], { nu: 90, nv: 60, thick: 0.02, body: union(0.01, gown, body), gap: 0.03, side: s > 0 ? -1 : 1, hem: 1.5, fold: (u, v, p) => 0.03 * v * (2 * fold(u * 3.2 + 0.2 * Math.sin(v * 4), 1.3) - 0.7) + furry(p) }); });
  wear.push([intersect(mantle, K.cutter((x, y, z) => Math.min(-0.074 - y, 0.56 - 0.116 * smoothstep(-0.2, -0.34, y) - Math.hypot(x, z))), 0.003), 0.003], ...edge.map((e) => [e, 0.01]), ...flap.map((e) => [e, 0.006]));
  // the cape of ermine to the elbows, open in front, with the tails
  const cape = (() => { const f = [], n = 27; for (const [y, rx, zf, zb, o] of [[1.462, 0.096, 0.062, -0.075, 60], [1.42, 0.178, 0.09, -0.1, 62], [1.33, 0.234, 0.105, -0.145, 60], [1.235, 0.258, 0.118, -0.175, 58], [1.165, 0.275, 0.122, -0.19, 57]]) f.push(Array.from({ length: n }, (_, i) => { const a = (o + (360 - 2 * o) * i / (n - 1)) * D, c = Math.cos(a); return [Math.sin(a) * rx, y - 0.02 * Math.max(0, -c), c > 0 ? c * zf * 1.25 : -c * zb]; })); return sheet(f, { nu: 130, nv: 40, thick: 0.03, body: union(0.02, body, ...['L', 'R'].map((q) => cone(sh[q], el[q], 0.056, 0.05))), gap: 0.022, side: -1, hem: 1.3, fold: (u, v) => 0.008 * (2 * fold(u * 13, 1.5) - 1) * v }); })();
  const tail = Array.from({ length: 34 }, (_, i) => { const v = 0.24 + 0.27 * (i % 3) + 0.05 * hash(3, i), u = 0.03 + 0.94 * ((i + 0.5 * (i % 3)) / 35), p = cape.at(u, Math.min(0.95, v)), o = V.norm([p[0] * 0.8, 0.2, p[2] * 1.4]), q = V.add(V.mad(p, o, 0.004), [0, -0.036, 0]); return cone(V.mad(p, o, 0.017), V.mad(q, o, 0.017), 0.0062, 0.0035); });
  wear.push([add(grown(cape, fur, 0.011), [[union(0.002, ...tail), 0.002]]), 0.004]);
  // a frill of lace round the neck of the dress
  const nl = Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * 2 * 2.6, c = Math.cos(a); return [Math.sin(a) * 0.116, 1.458 - 0.055 * Math.max(0, c), -0.008 + c * (c > 0 ? 0.105 : 0.075)]; });
  wear.push([ruffle(nl.map((p) => snap(offset(body, 0.013), p)), (p) => [p[0], 0.05, p[2] + 0.02], { w: 0.034, loops: 17, r: 0.0085 }), 0.004]);
  { const all = add(body, wear.slice(0, 3)); wear.push([K.star(all, [0.092, 1.325, 0.22], [0.25, 0.1, 1], [0, 1, 0], 0.046, 0), 0.0015]); }
  // the shoe under the hem
  wear.push([union(0.014, ellipsoid([0.052, 0.036, 0.262], [0.031, 0.03, 0.08], M3.euler(14, 8, 0)), ellipsoid([0.066, 0.024, 0.318], [0.022, 0.018, 0.038], M3.rotY(14))), 0.008]);
  /* ---- the head [photo Commons, from below]: broad and full, a firm soft chin with another under it, the shade of a smile */
  const HR = M3.euler(-7, -3, 0), hc = [-0.004, 1.632, 0.018]; wear.push([union(0.03, cone([0, 1.42, -0.014], V.add(hc, M3.apply(HR, [0, -0.045, -0.018])), 0.063, 0.0585), ellipsoid([0, 1.44, -0.02], [0.1, 0.035, 0.06])), 0.022]);
  for (const [f, k] of empressHead()) wear.push([posed(f, HR, hc, 1), k]);
  mark('head', hc, 0.17);
  { // the chain of St Andrew over the lace, and from it the crowned eagle with two heads
    const all = add(body, wear.slice(0, 12)), on = (x, y, l = 0.004) => V.add(onto(all, [x, y, 0.35], [0, 0, 1], 0.4), [0, 0, l]);
    const links = Array.from({ length: 17 }, (_, i) => { const t = (i - 8) / 8; return [0.098 * Math.sin(t * 1.45), 1.405 + 0.062 * Math.abs(t) ** 1.7, 0]; }).map(([x, y]) => on(x, y, 0.003));
    wear.push([union(0.002, ...links.map((p, i) => (i % 2 ? torus(p, 0.0066, 0.0026, M3.alongY(V.norm([p[0], 0.05, 0.1]))) : ellipsoid(p, [0.0095, 0.0075, 0.006])))), 0.0015]);
    const e = on(0.012, 1.345, 0.006), q = (x, y, z = 0) => V.add(e, [x, y, z]);
    wear.push([union(0.0016, ellipsoid(q(0, 0), [0.0125, 0.022, 0.009]), ellipsoid(q(0, -0.03), [0.013, 0.013, 0.006]), ...both((s) => limb([[...q(0.002 * s, 0.012), 0.0066], [...q(0.011 * s, 0.026), 0.0056], [...q(0.0165 * s, 0.0325), 0.0062], [...q(0.026 * s, 0.029), 0.0026]])), ...both((s) => ellipsoid(q(0.0155 * s, 0.0425), [0.005, 0.005, 0.005])), ellipsoid(q(0, 0.055), [0.011, 0.0095, 0.009]), sphere(q(0, 0.068), 0.0036),
      ...both((s) => Array.from({ length: 6 }, (_, i) => { const a = (62 - 25 * i) * D, l = 0.036 - 0.003 * Math.abs(i - 1.5); return limb([[...q(0.009 * s, 0.008), 0.006], [...q(s * (0.012 + 0.55 * l * Math.cos(a)), 0.006 + 0.6 * l * Math.sin(a)), 0.0052], [...q(s * (0.012 + l * Math.cos(a)), 0.006 + l * Math.sin(a), -0.003), 0.003]]); })).flat()), 0.0016]);
  }
  return add(body, wear);
}

