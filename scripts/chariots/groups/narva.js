/** The Narva Triumphal Gate in clay: the six horses of Klodt, Pimenov's Victory. */
import { union, add } from '../../horse-tamers/lib/sdf.js';
import { lady, folded, soaring, pinned, wreath, palm, laurel, move, scale, limb, sphere, cone, ellipsoid, V, M3, TALL as ONE, smoothstep } from '../lib/lady.js';
import { soldier, pointed, hanging, across, box, intersect } from '../lib/soldier.js';
import { strap } from '../../horse-tamers/lib/clay.js';
import { biga, spear } from '../lib/parts.js';
import { flyer } from '../lib/arms.js';
import { steed, brush, heavyTail, yoke, forelock } from '../lib/steed.js';

export const H = 3.1;
const HEFT = { fore: 1.12, hind: 1.22, quarter: 1.24, hoof: 1.05 };
const BUILD = { base: 'parade', neckThick: 1.42, neckLen: 1.08, crest: 0.04, barrel: 1.26, belly: 0.03, chest: 1.14, quarters: 1.34, bone: 1.2, hoof: 1.2, legs: 0.96, head: 1.14 };
const LEV = { base: 'prance', arch: 18, drop: 0.07, neck: 22 };
const HORSES = {
  // from the car outwards; each stands on the left of the group (+x), its twin on the right is its mirror image
  inner: { pose: { ...LEV, pitch: 34, FL: [60, 0, null], FR: [72, 6, null], HL: { z: -0.22, tilt: 14 }, HR: { z: -0.12, tilt: 16 }, head: 38, turn: 2 } },
  middle: { pose: { ...LEV, pitch: 32, FL: [84, 24, null], FR: [66, -4, null], HL: { z: -0.1, tilt: 16 }, HR: { z: -0.24, tilt: 14 }, head: 45, turn: 28 } },
  outer: { pose: { ...LEV, pitch: 33, FL: [92, 32, null], FR: [66, 2, null], HL: { z: -0.08, tilt: 16 }, HR: { z: -0.26, tilt: 14 }, arch: 22, head: 42, turn: 46 } },
};
export const CAR = { z: -3.5, floor: 2.0, s: 1.22, y: 0.35 }, VICTORY = 4.3, GENIUS = 3.9, WARRIOR = 3.6;
export const STAGE = [
  { part: 'car', at: [0, CAR.y, CAR.z] }, { part: 'victory', at: [0, CAR.floor * CAR.s + CAR.y, CAR.z - 0.1] },
  { part: 'inner', at: [1.3, 0, 0], yaw: 12 }, { part: 'inner', at: [-1.3, 0, 0], yaw: -12, mirror: true },
  { part: 'middle', at: [3.4, 0, -0.1], yaw: 22 }, { part: 'middle', at: [-3.4, 0, -0.1], yaw: -22, mirror: true },
  { part: 'outer', at: [5.2, 0, -0.5], yaw: 38 }, { part: 'outer', at: [-5.2, 0, -0.5], yaw: -38, mirror: true },
];
export const TONE = '0.62,1,0.72';
export const VIEWS = { chest: { target: [1.6, 3.4, 0], yaw: 0, pitch: 14, dist: 36, span: 3.2, size: [1000, 800], light: [-0.6, 0.55, 0.6] }, victory: { target: [0, 5.6, -3.4], yaw: 0, pitch: 8, dist: 36, span: 3.6, size: [800, 1100], light: [-0.6, 0.55, 0.6] }, photo: { target: [0, 5.1, 0], yaw: 0, pitch: 9, dist: 32, span: 10.6, size: [1276, 814], light: [-0.6, 0.55, 0.6] } };

export function build({ part = 'outer' } = {}) {
  const own = { car: () => scale(biga({ floor: CAR.floor }), CAR.s), victory, geniusA, geniusB, warriorA, warriorB, spandrel }[part];
  if (own) return own();
  const q = HORSES[part];
  const a = steed({ h: H, build: BUILD, muscle: 0.8, heft: HEFT, wide: [0.03, 0.2], ...q }), h = a.h;
  const y = yoke(h, a.body, { w: 0.115, t: 0.008, edge: 0.007, vee: 24, band: false, girth: false, boss: 0.05, ring: false, high: 0.46 });
  return union(0.004, add(a.body, [[brush(h), 0.012], [forelock(h), 0.01], [heavyTail(h), 0.03]]), y.field);
}

/**
 * Victory on the car (the drone photograph of 2018): she bends over the rim with her head bowed, the right arm out from the shoulder,
 * the forearm hanging, a wreath held flat under the fingers; the left arm down with a broad palm that stands up along it. A peplos
 * girt low with a straight edge at the hips, a roll of cloth from the left shoulder across the breast to a knot at the right side, the
 * skirt open over both knees; wings thrown up and back.
 */
export function victory() {
  const g = lady({
    hip: { x: 0.02, lean: 0.33, turn: 3 }, legs: { L: { knee: [0.13, 0.55, 0.23], ankle: [0.14, 0.09, 0.12], toe: [0.2, 0, 1], press: 1 }, R: { knee: [-0.12, 0.53, 0.12], ankle: [-0.13, 0.11, -0.14], toe: [-0.25, 0, 1], press: 1 } },
    arms: { R: { at: [-0.34, 1.27, 0.45], el: [-0.425, 1.365, 0.24], dir: [0.3, -0.75, 0.45], back: [-0.35, 0.35, 0.85], pose: 'hold' }, L: { grip: true, at: [0.3, 0.8, 0.12], thumb: [0.04, 1, -0.04], back: [0.9, 0, 0.35], hint: [0.5, 0, -1] } },
    head: { yaw: -8, pitch: 27 }, bust: { hair: { knot: [0.7, 1.1, 1.1], top: 1.1 }, wear: [laurel({ size: 1.1 })] },
    dress: { belt: 1.24, rays: 5, layers: [
      { y1: 1.26, y0: 0.77, ease: [0.012, 0.05], flare: [0.05, 0.04], shift: [0.0, -0.02], pleats: { n: 19, amp: 0.024, seed: 4 }, hem: (t) => 0.012 * Math.sin(t * 7) },
      { y1: 0.95, y0: 0.06, ease: [0.0, 0.03], flare: [0.09, 0.16], shift: [0.02, -0.16], power: 1.5, pleats: { n: 17, amp: 0.045, seed: 6, from: 0.4, wander: 0.5 }, cut: 0.44, hem: (t) => 0.4 * Math.exp(-(((Math.abs(t - 0.06) - 0.62) / 0.42) ** 2)) + 0.02 * Math.sin(t * 5), hollow: 0.2 }] },
  });
  let f = g.field;
  // the roll across the breast and its knot at the right side, folds that hang between them
  f = add(f, [[strap(f, [[0.17, 1.47, 0.24, 0.032], [0.1, 1.36, 0.26, 0.04], [0.0, 1.24, 0.26, 0.042], [-0.1, 1.13, 0.25, 0.04], [-0.165, 1.06, 0.19, 0.036]], 0.45), 0.018], [strap(f, [[0.18, 1.4, 0.2, 0.018], [0.13, 1.25, 0.25, 0.024], [0.02, 1.09, 0.25, 0.024], [-0.1, 1.01, 0.24, 0.02], [-0.17, 1.01, 0.17, 0.012]], 0.4), 0.014],
    [strap(f, [[0.17, 1.22, 0.2, 0.014], [0.09, 1.0, 0.25, 0.022], [-0.03, 0.92, 0.25, 0.022], [-0.15, 0.96, 0.18, 0.012]], 0.4), 0.014], [limb([[-0.16, 1.07, 0.13, 0.034], [-0.185, 1.0, 0.13, 0.03], [-0.2, 0.86, 0.12, 0.034], [-0.21, 0.68, 0.1, 0.03], [-0.215, 0.56, 0.08, 0.018]]), 0.02]]);
  const w = soaring({ len: 1.0 }), S = VICTORY / ONE, wr = g.A.R.wr;
  f = add(f, [...[1, -1].map((d) => [pinned(w, [0.075 * d, 1.42, 0.03], [0.33 * d, 1, -0.3], [0.34 * d, -0.1, -1]), 0.014]), [wreath(V.add(wr, [0.05, -0.17, 0.08]), [0.06, 1, 0.16], 0.125, 0.024), 0.004],
    [palm(V.add(g.A.L.W([0.002, 0.078, -0.03]), [-0.01, -0.1, 0.0]), [0.4, 1.78, 0.02], [0.1, 0.05, 1], { leaves: 12, len: 0.17, w: 0.024, bow: 0.03, from: 0.42 }), 0.004]]);
  return scale(f, S);
}

/** A genius of the attic with a spear on which two wreaths hang, a palm in the lowered hand. As she stands on the left; the right one is her mirror image. */
export function geniusA() {
  const hold = [-0.3, 1.6, 0.17], g = lady({
    hip: { x: 0.03, turn: 3 }, legs: { L: { knee: [0.13, 0.57, 0.14], ankle: [0.13, 0.1, -0.02], toe: [0.25, 0, 1] } },
    arms: { R: { grip: true, at: hold, thumb: [0, 1, 0], back: [-0.5, 0.1, -0.9], el: [-0.425, 1.385, 0.02] }, L: { grip: true, at: [0.33, 0.8, 0.1], thumb: [-0.05, 1, 0.12], back: [0.9, 0, 0.4], hint: [0.5, 0, -1] } },
    head: { yaw: -8, pitch: -4 }, bust: { hair: { part: false, knot: [-0.3, 0.6, 0.9] } },
    dress: { belt: 1.29, rays: 4.2, neck: (ax, z) => (z > 0 ? 1.43 + 0.3 * ax : 1.48 + 0.3 * ax), layers: [
      { y1: 1.3, y0: 0.56, ease: [0.012, 0.045], flare: [0.06, 0.06], power: 1.2, pleats: { n: 15, amp: 0.03, seed: 9, from: 0.25, drift: (t, v) => -0.25 * v }, hem: (t) => 0.07 * Math.sin(t) + 0.018 * Math.sin(t * 7), cling: 0.02, soft: 0.04 },
      { y1: 0.8, y0: 0.05, ease: [0.0, 0.025], flare: [0.06, 0.07], pleats: { n: 18, amp: 0.034, seed: 12, from: 0.5 } }] },
  });
  let f = g.field;
  // a lock of hair on the shoulder, the festoon between breast and hip
  f = add(f, [[strap(f, [[0.1, 1.2, 0.35, 0.02], [0.02, 1.08, 0.35, 0.026], [-0.06, 1.02, 0.35, 0.018], [-0.12, 1.03, 0.35, 0.01]], 0.4), 0.02], [strap(f, [[0.13, 1.1, 0.35, 0.018], [0.04, 0.94, 0.35, 0.026], [-0.05, 0.88, 0.35, 0.018], [-0.12, 0.9, 0.35, 0.01]], 0.4), 0.02],
    [limb([[0.06, 1.7, 0.03, 0.02], [0.085, 1.62, 0.045, 0.022], [0.09, 1.54, 0.075, 0.021], [0.1, 1.46, 0.105, 0.016], [0.085, 1.4, 0.125, 0.008]]), 0.006]]);
  const w = folded({ len: 1.2, wide: 0.3 }), S = GENIUS / ONE, sp = scale(spear(2.62 * S, 1.25), 1 / S);
  f = add(f, [...[1, -1].map((d) => [pinned(w, [0.09 * d, 1.56, -0.13], [0.14 * d, 1, -0.04], [d, -0.1, d > 0 ? 0.1 : -0.3]), 0.012]), [palm([0.35, 0.56, 0.08], [0.27, 1.88, 0.2], [-0.1, 0.05, 1], { leaves: 19, len: 0.19, w: 0.014, bow: 0.02, from: 0.22 }), 0.004]]);
  f = union(0.003, f, move(sp, null, [hold[0], 0.0, hold[2]]), wreath([hold[0], 1.84, hold[2]], [0.12, 1, 0.8], 0.125, 0.021), wreath([hold[0], 2.02, hold[2]], [-0.1, 1, 0.75], 0.095, 0.019));
  return scale(f, S);
}
/** A genius of the attic with the long trumpet, the wreath raised in the other hand, a mantle rolled round the hips. */
export function geniusB() {
  const g = lady({
    hip: { x: -0.03, turn: -5 }, legs: { L: { knee: [0.12, 0.56, 0.15], ankle: [0.14, 0.1, 0.02], toe: [0.3, 0, 1] }, R: { knee: [-0.12, 0.55, 0.07], ankle: [-0.1, 0.09, 0], toe: [-0.2, 0, 1] } },
    arms: { R: { grip: true, at: [-0.41, 0.95, 0.12], thumb: [0.32, 1, 0.04], back: [-0.8, 0.2, 0.5], hint: [-0.6, 0, -0.8] }, L: { at: [0.58, 1.72, 0.2], dir: [0.15, 1, 0.1], back: [0.2, 0.1, -1], hint: [0.3, -1, 0], pose: 'hold' } },
    head: { yaw: 7, pitch: -4 }, bust: { hair: { knot: [0.2, 0.8, 1] } },
    dress: { belt: 1.27, rays: 5.6, neck: (ax, z) => (z > 0 ? 1.4 + 0.8 * ax : 1.48 + 0.3 * ax), layers: [
      { y1: 1.28, y0: 1.0, ease: [0.012, 0.04], flare: [0.015, 0.015], pleats: { n: 20, amp: 0.014, seed: 5, from: 0.6 }, legs: false, hollow: 0 },
      { y1: 1.08, y0: 0.05, ease: [0.0, 0.03], flare: [0.05, 0.06], pleats: { n: 18, amp: 0.036, seed: 14, from: 0.4, split: 0.45 }, cling: 0.017, soft: 0.034 }] },
  });
  let f = g.field;
  // the roll of the mantle slants across the hips, its end hangs from the raised arm's side
  const roll = (dy, r, k) => limb(Array.from({ length: 21 }, (_, i) => { const a = i * 18 * D2, c = g.ln(1.03); return [c[0] + Math.sin(a) * (0.198 + 0.004 * k), 1.0 + dy + 0.07 * Math.sin(a) + 0.03 * Math.cos(a * 2 + k), c[2] + Math.cos(a) * (0.142 + 0.004 * k) + 0.005, r * (0.85 + 0.25 * Math.sin(a * 3 + k * 2))]; }), 60);
  f = add(f, [[union(0.01, roll(0.05, 0.022, 0), roll(0.015, 0.03, 1), roll(-0.025, 0.026, 2), roll(-0.06, 0.018, 3)), 0.008], ...[1, -1].map((d) => [strap(f, [[0.12 * d, 1.47, 0.07, 0.009], [0.05 * d, 1.38, 0.15, 0.011], [-0.03 * d, 1.31, 0.15, 0.011], [-0.1 * d, 1.26, 0.14, 0.009]], 0.3), 0.004])]);
  const cl = hanging([[0.1, 1.55, -0.06], [0.17, 1.55, -0.03], [0.24, 1.5, 0.0], [0.3, 1.46, 0.0]], [[0.12, 0.42, -0.16], [0.24, 0.36, -0.1], [0.3, 0.4, 0.02], [0.36, 0.5, 0.0]], { n: 5, amp: 0.03, seed: 4, body: null });
  const w = folded({ len: 1.2, wide: 0.3 }), S = GENIUS / ONE, a = [-0.445, 0.86, 0.117], b = [-0.17, 1.8, 0.155], hp = g.A.R.W([0.002, 0.078, -0.03]), dir = V.norm(V.sub(b, a)), A0 = V.mad(hp, dir, -0.12), B0 = V.mad(hp, dir, 0.92), horn = union(0.004, cone(A0, V.mad(A0, dir, 0.85), 0.011, 0.017), sphere(A0, 0.017), sphere(V.mad(A0, dir, 0.3), 0.02), limb([[...V.mad(A0, dir, 0.8), 0.018], [...V.mad(A0, dir, 0.95), 0.03], [...B0, 0.062]]), torusAt(B0, dir, 0.075, 0.012));
  f = add(f, [[cl, 0.01], ...[1, -1].map((d) => [pinned(w, [0.09 * d, 1.58, -0.13], [0.1 * d, 1, -0.04], [d, -0.05, d > 0 ? 0.12 : -0.3]), 0.012]), [wreath(V.add(g.A.L.W([0.0, 0.12, -0.02]), [0.02, 0.05, 0]), [0.1, 0.35, 1], 0.115, 0.022), 0.004]]);
  return scale(union(0.003, f, horn), S);
}
const D2 = Math.PI / 180;
const torusAt = (c, n, R, r) => { const m = M3.alongY(n, [1, 0, 0.1]); return limb(Array.from({ length: 25 }, (_, i) => [...V.add(c, M3.apply(m, [Math.cos(i * 15 * D2) * R, 0, Math.sin(i * 15 * D2) * R])), r])); };

const oval = (y = 0.045, x = 0.38, z = 0.36, c = 0.05) => { const g = (X, Y, Z) => Math.max((Math.hypot(X / x, (Z - c) / z) - 1) * z, Math.abs(Y + y) - y) * 0.95; g.b = [-x, -2 * y, c - z, x, 0.001, c + z]; g.slack = 0; return g; };
/** The younger warrior: a wreath lies on his outstretched left hand, the right on the hip; chevron armour with the star of St Andrew, tunic, trousers, greaves. */
export function warriorA() {
  const m = soldier({
    pelvis: [0.02, 0.915, 0], turn: -6, twist: 8, lean: [-0.01, 0.02], girth: 2.2,
    legs: { R: { ankle: [-0.12, 0.075, -0.13], front: [-0.45, 0, 1] }, L: { ankle: [0.1, 0.075, 0.14], front: [0.22, 0, 1] } },
    arms: { R: { at: [-0.265, 0.965, -0.02], el: [-0.42, 1.215, -0.05], dir: [0.55, -0.8, 0.1], back: [-0.85, -0.5, 0.2], kind: 'rest' }, L: { at: [0.645, 1.385, 0.24], dir: [0.95, 0.02, 0.3], back: [0, -1, 0.1], hint: [0.1, -1, -0.3], kind: 'rest', lift: 0.02 } },
    head: { yaw: 10, pitch: -4, helmet: pointed({ round: true, cross: true }), beard: 0.018, features: { brow: 1 } },
    armour: 'chevron', cut: 0.045, kilt: { y0: 0.545, y1: 0.08, fringe: true, border: true, flare: [0.045, 0.05], pleats: { n: 15, amp: 0.024 } }, star: { y: 0.262 }, sleeves: { L: 0.9, R: 0.55 }, trousers: { low: 0.075 }, cuffs: { L: 1, R: 1 }, boots: { top: 0.2 },
  });
  let f = m.field;
  f = add(f, [[across(m, { from: 'R', sag: [0.1, 0.27], n: 5, amp: 0.024 }), 0.008], [ellipsoid(V.add(V.lerp(m.sh.R, m.neck, 0.42), [0, 0.03, 0.085]), [0.03, 0.026, 0.022]), 0.01], ...[0, 1, 2, 3, 4, 5].map((i) => { const a = m.sh.R, d = V.norm(V.sub(m.el.R, a)), c = V.mad(a, d, 0.12), t = (i - 2.5) * 0.45, o = [-Math.cos(t) * 0.9, 0.25, Math.sin(t)]; return [limb([[...V.mad(c, o, 0.066), 0.016], [...V.mad(V.mad(c, d, 0.07), o, 0.074), 0.013]]), 0.004]; })]);
  const T = [[-0.13, 1.5, -0.1], [0.02, 1.52, -0.12], [0.17, 1.51, -0.09], [0.3, 1.47, -0.02], [0.42, 1.43, 0.06], [0.5, 1.41, 0.1]], L = [[-0.32, 0.3, -0.24], [-0.12, 0.3, -0.3], [0.1, 0.26, -0.3], [0.3, 0.34, -0.26], [0.47, 0.6, -0.16], [0.52, 0.86, -0.04]];
  f = add(f, [[hanging(T, L, { n: 7, amp: 0.034, seed: 5, mid: T.map((p, i) => [p[0] * 0.95 + L[i][0] * 0.1, p[1] - 0.12, p[2] - 0.16]), side: 1 }), 0.012]]);
  f = union(0.004, f, wreath(V.add(m.wr.L, [0.12, 0.055, 0.05]), [0.03, 1, 0.06], 0.1, 0.027, 20), oval());
  return scale(f, WARRIOR / 1.86);
}
/** The bearded warrior: a pointed helmet with a peak, plates in rows, the cloak on his right shoulder, the left hand on the sabre. */
export function warriorB() {
  const m = soldier({
    pelvis: [-0.01, 0.915, 0], turn: 4, twist: -6, lean: [0.0, 0.015], girth: 2.7,
    legs: { R: { ankle: [-0.13, 0.075, 0.1], front: [-0.3, 0, 1] }, L: { ankle: [0.13, 0.075, -0.06], front: [0.35, 0, 1] } },
    arms: { R: { at: [-0.58, 1.18, 0.2], dir: [-0.85, -0.3, 0.4], back: [-0.2, 0.95, 0.1], hint: [0, -1, -0.4], kind: 'rest' }, L: { at: [0.25, 1.05, 0.13], el: [0.42, 1.24, -0.05], dir: [-0.5, -0.5, 0.75], back: [0.75, 0.2, 0.55], kind: 'grip' } },
    head: { yaw: -12, pitch: -8, helmet: pointed({ h: 0.19, peak: true, mail: true }), beard: 0.07 },
    armour: 'scale', cut: 0.09, kilt: { y0: 0.6, y1: 0.12, border: true, flare: [0.045, 0.05], pleats: { n: 11, amp: 0.022 } }, sleeves: { L: 0.95, R: 0.95 }, trousers: { low: 0.06 }, cuffs: { L: 1, R: 1 }, boots: { top: 0.22 },
  });
  let f = m.field;
  // the sash and the slung belt of the sabre
  const sash = (y, tilt, r, k) => limb(Array.from({ length: 21 }, (_, i) => { const a = i * 18 * D2; return [m.pel[0] + Math.sin(a) * (0.182 + k), m.pel[1] + y - tilt * Math.sin(a), m.pel[2] + Math.cos(a) * (0.147 + k), r]; }), 60);
  f = add(f, [[union(0.008, sash(0.09, 0.035, 0.022, 0), sash(0.055, 0.04, 0.022, 0.004)), 0.004], [limb([[0.0, 1.0, 0.16, 0.018], [0.005, 0.9, 0.175, 0.024], [0.01, 0.8, 0.185, 0.018]]), 0.006]]);
  const T = [[-0.44, 1.38, 0.04], [-0.34, 1.44, -0.03], [-0.2, 1.51, -0.1], [-0.04, 1.52, -0.12], [0.1, 1.51, -0.1], [0.2, 1.47, -0.08]], L = [[-0.5, 0.5, -0.06], [-0.44, 0.36, -0.18], [-0.24, 0.3, -0.28], [0.0, 0.28, -0.3], [0.2, 0.32, -0.28], [0.36, 0.44, -0.2]];
  f = add(f, [[across(m, { from: 'L', sag: [0.09, 0.19], n: 4, amp: 0.022 }), 0.008], [hanging(T, L, { n: 7, amp: 0.034, seed: 9, mid: T.map((p, i) => [p[0] * 0.95 + L[i][0] * 0.1, p[1] - 0.1, p[2] - 0.15]) }), 0.012]]);
  // the sabre: hilt under his hand, the scabbard down along the thigh
  const h = m.m.hands.L.hold || m.wr.L, up = V.norm([-0.28, 1, 0.22]), P = (t, o = 0) => V.add(V.mad([0.215, 1.05, 0.2], up, t), [0, 0, o]); void h;
  f = add(f, [[union(0.004, limb([[...P(0.13), 0.014], [...P(0.0), 0.012], [...P(-0.05), 0.013]]), sphere(P(0.145), 0.021), limb([[...V.add(P(-0.045), [-0.06, 0.0, 0.03]), 0.009], [...P(-0.045), 0.012], [...V.add(P(-0.045), [0.06, 0, -0.03]), 0.009]]), limb([[...P(-0.06), 0.02], [...P(-0.3, -0.03), 0.02], [...P(-0.55, -0.1), 0.018], [...P(-0.68, -0.16), 0.013]])), 0.004]]);
  f = union(0.004, f, oval());
  return scale(f, WARRIOR / 1.86);
}
void box; void intersect; void smoothstep;

/** The Glory over the archivolt, left of the keystone (I. Leppe): she lies along the arch, the wreath lifted over her head. */
export const spandrel = () => flyer({ h: 2.9, tilt: 30, yaw: 26, seed: 12, blow: 0.5, reach: { at: [0.3, 1.98, 0.2], dir: [0.15, 0.95, 0.25], back: [0.4, 0, -0.9], hint: [1, -0.2, 0] }, second: { at: [-0.4, 0.94, 0.16] }, wing: { up: [-0.9, 0.36, 0], trail: [-0.4, -0.9, 0], len: 1.0 }, wreathN: [0.1, 0.1, 1], scarf: false, deep: 0.7 });

export const SCALE = { victory: VICTORY / ONE, geniusA: GENIUS / ONE, geniusB: GENIUS / ONE, warriorA: WARRIOR / 1.86, warriorB: WARRIOR / 1.86 };
