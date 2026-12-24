/**
 * The hammered copper on the roof of the Winter Palace (1892-1902, after the sandstone figures of Rastrelli's time) in clay: four of its
 * figures, the vase and the trophy of the corners. Photographs show them from the square and the embankment, 25 to 100 m away.
 *
 *   youth    a young god: a strap across the bare breast, the mantle rolled round the hips, a long fall of it from the right forearm to the ground, fruit in that hand
 *   goddess  a matron, the mantle drawn across under the breast and over the left forearm, its end falling down her side
 *   mars     a helmeted warrior, bare to the hips, his left arm on a shield with a howling mask that stands on edge beside him
 *   minerva  a girl in a helmet with a brush, a short tunic over the long skirt, a hand on the hip
 *   vase     a tall urn with a head between two scrolls on each side, out of its mouth a flame of acanthus
 *   trophy   a trunk of armour under a feathered helmet, two boys who hold flags at its sides
 *
 * `build` gives metres of the original: the figures are 3.2 m tall with their slab, the vase 2.4, the trophy 3.1.
 */
import { settle, body, crop, waves, clad, swags, falls, roll, disc, staff, slab, side, D, V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, intersect, offset, move, scale, limb, sheet, hanging, crested, laurel, lathe, flipX, noise3, skirt, pleats, hash, smoothstep, mark } from '../lib/roof.js';
import { lady } from '../../chariots/lib/lady.js';
import { cuirass, putto, banner } from './things.js';

const BASE = 0.055, up = (f, s) => settle(f, s, [0, BASE, 0]);
const FIG = 3.2 / 1.9;
/** The round piece of ground a figure stands on: no corner of it looks out over the post. */
const stand = ([x, z] = [0, 0], r = 0.3) => move(lathe([[-BASE, r + 0.02], [-0.02, r + 0.02], [0, r]]), M3.rotY(0), [x, 0, z]);

export async function build({ part = 'youth' } = {}) { return { youth, goddess, mars, minerva, vase, trophy }[part](); }

function youth() {
  const b = body({
    at: [-0.045, 0.915, 0], up: [0.03, 1, -0.015], front: [0.12, 0, 1], chest: [-0.08, 0, 1], hipUp: [-0.1, 1, 0],
    legs: { R: { ankle: [-0.1, 0.085, -0.02], front: [-0.15, 0, 1], toe: [-0.35, 0, 1] }, L: { ankle: [0.17, 0.09, 0.1], front: [0.3, 0, 1], toe: [0.4, 0, 1], bend: 8 } },
    arms: { R: { at: [-0.33, 1.13, 0.26], hint: [-0.5, -0.6, -0.6], dir: [-0.15, 0.25, 1], back: [-0.6, -0.8, 0] }, L: { at: [0.3, 0.93, 0.06], hint: [0.6, 0, -1], dir: [0.05, -1, 0.15], back: [1, 0, 0.2] } },
    head: { look: V.norm([0.55, -0.02, 1]), wear: crop({ size: 1.08 }), jaw: 0.6 }, brawn: 0.9,
  });
  const hips = clad([b.m.legs.L.field, b.m.legs.R.field, b.field], { bridge: 0.09, out: 0.03, amp: 0.02, fold: swags([-0.2, 1.02, 0.1], 10, [0.6, -1, 0], 0.3), where: intersect(side([0, 1.0, 0], [0.2, 1, 0.1]), side([0, 0.64, 0], [0.22, -1, 0.1]), 0.02) });
  const belt = roll([[-0.19, 1.0, 0.03, 0.03], [-0.1, 0.96, 0.15, 0.036], [0.05, 0.9, 0.16, 0.045], [0.17, 0.92, 0.08, 0.045], [0.19, 0.99, -0.06, 0.036], [0.02, 1.02, -0.14, 0.03], [-0.17, 1.01, -0.09, 0.03]], 0.036, 60);
  const strap = clad([b.field], { out: 0.018, where: intersect(side([0.02, 1.2, 0], [0.78, 0.62, 0]), intersect(side([-0.055, 1.17, 0], [-0.78, -0.62, 0]), side([0, 0.95, 0], [0, -1, 0]), 0.01), 0.01) });
  // the fall from the forearm to the slab, in long folds
  const T = [[-0.23, 1.16, -0.02], [-0.32, 1.18, 0.05], [-0.36, 1.17, 0.13], [-0.35, 1.15, 0.2]], L = [[-0.2, 0.02, -0.18], [-0.3, 0.03, -0.12], [-0.38, 0.03, -0.02], [-0.34, 0.1, 0.12]];
  const fall = hanging(T, L, { n: 4, amp: 0.045, seed: 4, hem: 0.06, thick: 0.03, mid: [[-0.24, 0.6, -0.1], [-0.36, 0.6, -0.06], [-0.44, 0.62, 0.06], [-0.4, 0.62, 0.18]] });
  const over = roll([[-0.24, 1.17, -0.06, 0.03], [-0.33, 1.2, 0.05, 0.04], [-0.37, 1.17, 0.17, 0.035]], 0.036, 20);
  const fruit = union(0.01, ...[[0, 0.05, 0], [0.05, 0.03, 0.03], [-0.05, 0.035, 0.02], [0, 0.03, 0.07], [0.03, 0.08, 0.04], [-0.04, 0.075, 0.05], [0.07, 0.05, -0.02], [-0.08, 0.05, -0.02]].map((p, i) => sphere(V.add([-0.34, 1.16, 0.36], p), 0.034 + 0.006 * (i % 3))), ...[-1, 0, 1].map((i) => ellipsoid([-0.38 + 0.02 * i, 1.19, 0.37 + 0.06 * i], [0.09, 0.02, 0.03], M3.rotZ(-20 + 20 * i))));
  const f = add(b.field, [[hips, 0.006], [strap, 0.006], [belt, 0.012], [fall, 0.01], [over, 0.014], [fruit, 0.008]]);
  return up(union(0.004, f, stand()), FIG);
}

function goddess() {
  const g = lady({
    hip: { x: 0.03, turn: -10 }, legs: { L: { knee: [0.12, 0.54, 0.05], ankle: [0.11, 0.08, -0.02], toe: [0.3, 0, 1] }, R: { knee: [-0.09, 0.56, 0.14], ankle: [-0.13, 0.09, 0.02], toe: [-0.35, 0, 1] } },
    arms: { R: { at: [0.03, 1.22, 0.2], dir: [1, 0.25, -0.1], back: [0, 0.3, 1], hint: [-0.8, -0.8, 0.1], pose: 'hold' }, L: { at: [0.3, 1.08, 0.2], dir: [0.1, 0.05, 1], back: [0.3, 1, 0], hint: [0.6, -0.5, -0.6], pose: 'hold' } },
    head: { yaw: -26, pitch: 2 }, bust: { hair: { curl: 1.3, knot: [0.3, 1.3, 1.3], top: 1.2 } },
    dress: { belt: 1.2, neck: (ax, z) => (z > 0 ? 1.42 + 0.7 * ax : 1.5 + 0.35 * ax), layers: [{ y1: 1.2, y0: 0.04, ease: [0.012, 0.03], flare: [0.055, 0.06], shift: [-0.01, -0.02], pleats: { n: 17, amp: 0.034, seed: 4, from: 0.3, wander: 0.4 }, hem: (t) => 0.02 * Math.sin(t * 7), cut: 0.3, cling: 0.02, soft: 0.05 }] },
  });
  // the mantle: a wide wrap from the left shoulder behind, under the right arm, across the belly over the left forearm
  const wrap = clad([g.Lg.L.field, g.Lg.R.field, ellipsoid([0.02, 1.04, 0.0], [0.17, 0.2, 0.135]), ellipsoid([0.0, 0.62, -0.03], [0.17, 0.3, 0.13])], { bridge: 0.1, out: 0.036, amp: 0.02, fold: (x, y, z) => { const t = (y - 1.14) * 1.0 + (0.3 - x) * 0.55 - z * 0.1; return 5.6 * t + 1.1 * (0.3 - x) * t + 0.35 * noise3(x * 5, y * 4, z * 5); }, keen: 2, where: intersect(side([0, 1.17, 0], [-0.3, 1, 0.1]), side([0, 0.42, 0], [0.5, -1, 0.05]), 0.02) });
  const edge = roll([[-0.18, 1.12, -0.08, 0.03], [-0.19, 1.1, 0.06, 0.032], [-0.05, 1.1, 0.19, 0.04], [0.13, 1.12, 0.21, 0.042], [0.28, 1.13, 0.16, 0.038]], 0.036, 50);
  const T = [[0.2, 1.15, 0.0], [0.28, 1.16, 0.06], [0.34, 1.15, 0.14], [0.31, 1.13, 0.22]], L = [[0.16, 0.2, -0.16], [0.29, 0.12, -0.1], [0.36, 0.22, 0.04], [0.28, 0.42, 0.18]];
  const fall = hanging(T, L, { n: 4, amp: 0.045, seed: 9, hem: 0.08, thick: 0.03, mid: [[0.22, 0.66, -0.1], [0.36, 0.64, -0.04], [0.42, 0.68, 0.08], [0.34, 0.74, 0.2]] });
  const back = hanging([[0.2, 1.52, -0.03], [0.12, 1.55, -0.1], [-0.02, 1.5, -0.13], [-0.13, 1.4, -0.12]], [[0.3, 0.5, -0.16], [0.14, 0.36, -0.27], [-0.05, 0.4, -0.27], [-0.18, 0.7, -0.17]], { n: 5, amp: 0.035, seed: 2, thick: 0.03 });
  const f = add(g.field, [[wrap, 0.012], [edge, 0.014], [fall, 0.012], [back, 0.016]]);
  return up(union(0.004, f, stand()), 3.2 / 1.93);
}

function mars() {
  const b = body({
    at: [0.02, 0.915, 0], up: [0.02, 1, -0.02], front: [-0.1, 0, 1], chest: [0.05, 0, 1], hipUp: [0.08, 1, 0],
    legs: { L: { ankle: [0.1, 0.085, -0.03], front: [0.2, 0, 1], toe: [0.4, 0, 1] }, R: { ankle: [-0.17, 0.09, 0.12], front: [-0.3, 0, 1], toe: [-0.4, 0, 1], bend: 8 } },
    arms: { R: { at: [0.02, 1.13, 0.24], hint: [-0.9, -0.5, 0], dir: [0.95, -0.05, 0.3], back: [0, 0.4, 1], kind: 'grip' }, L: { at: [0.41, 1.02, 0.1], hint: [0.8, -0.2, -0.8], dir: [0.4, -0.5, 0.8], back: [0.5, 0.8, 0.2] } },
    head: { look: V.norm([-0.75, 0.02, 1]), wear: crested({ plume: 0.9, sweep: 0.3 }), jaw: 1 }, girth: 2.8,
  });
  const hips = clad([b.m.legs.L.field, b.m.legs.R.field, b.field], { bridge: 0.1, out: 0.03, amp: 0.024, fold: swags([0.2, 1.05, 0.1], 9, [-0.5, -1, 0], 0.35), where: intersect(side([0, 0.99, 0], [-0.12, 1, 0.12]), side([0, 0.5, 0], [-0.3, -1, 0.05]), 0.02) });
  const belt = roll([[0.2, 1.02, 0.02, 0.036], [0.12, 0.97, 0.14, 0.04], [-0.03, 0.93, 0.17, 0.04], [-0.16, 0.95, 0.09, 0.036], [-0.18, 1.0, -0.05, 0.03], [0, 1.02, -0.14, 0.03], [0.17, 1.02, -0.1, 0.03]], 0.036, 60);
  const fall = hanging([[0.12, 1.02, 0.14], [0.2, 1.04, 0.09], [0.23, 1.04, 0.0], [0.2, 1.03, -0.09]], [[0.1, 0.16, 0.17], [0.23, 0.08, 0.13], [0.3, 0.05, -0.02], [0.22, 0.1, -0.16]], { n: 4, amp: 0.04, seed: 6, thick: 0.03, hem: 0.06 });
  const shield = move(disc(0.42, { face: true }), M3.mul(M3.rotY(28), M3.rotX(-6)), [0.42, 0.5, 0.17]);
  const f = add(b.field, [[hips, 0.006], [belt, 0.012], [fall, 0.012]]);
  return up(union(0.006, f, shield, staff([-0.1, 1.12, 0.29], [0.24, 1.11, 0.33], { r: 0.022 }), stand([0.1, 0.02], 0.34)), 3.25 / 1.98);
}

function minerva() {
  const g = lady({
    hip: { x: -0.03, turn: 12 }, legs: { R: { knee: [-0.12, 0.54, 0.04], ankle: [-0.11, 0.08, -0.03], toe: [-0.3, 0, 1] }, L: { knee: [0.11, 0.56, 0.16], ankle: [0.17, 0.09, 0.07], toe: [0.4, 0, 1] } },
    arms: { L: { at: [0.24, 0.99, 0.08], dir: [-0.6, -0.45, 0.65], back: [0.5, 0.3, 0.8], hint: [1, 0.1, -0.5], pose: 'hold' }, R: { grip: true, at: [-0.4, 1.02, 0.18], thumb: [0.1, 1, 0], back: [-1, 0, 0.1], hint: [-0.4, -0.6, -0.8] } },
    head: { yaw: 30, pitch: 4 }, bust: { hair: { curl: 1.1, knot: [-0.6, 1.0, 1.1] }, wear: [crested({ plume: 1.35, sweep: 0.35 })] },
    dress: { belt: 1.17, neck: (ax, z) => (z > 0 ? 1.46 + 0.4 * ax : 1.52 + 0.3 * ax), over: 0.02, layers: [
      { y1: 1.17, y0: 0.78, ease: [0.012, 0.03], flare: [0.07, 0.07], pleats: { n: 15, amp: 0.03, seed: 7, from: 0.3 }, hem: (t) => 0.03 * Math.sin(t * 5 + 1), cut: 0.86, cling: 0.02, soft: 0.05 },
      { y1: 0.9, y0: 0.05, ease: [0.0, 0.01], flare: [0.06, 0.08], shift: [0.02, -0.03], pleats: { n: 15, amp: 0.036, seed: 3, from: 0.3, wander: 0.5 }, hem: (t) => 0.02 * Math.sin(t * 6), cut: 0.24, cling: 0.018, soft: 0.05 }] },
  });
  // the mantle: a bunch over the left arm, thrown back, and a wind-blown length behind
  const back = hanging([[-0.2, 1.52, -0.02], [-0.08, 1.56, -0.09], [0.08, 1.55, -0.1], [0.2, 1.5, -0.04]], [[-0.34, 0.5, -0.16], [-0.14, 0.24, -0.3], [0.14, 0.24, -0.32], [0.36, 0.42, -0.2]], { n: 6, amp: 0.045, seed: 5, thick: 0.032, hem: 0.06 });
  const bunch = roll([[0.2, 1.52, -0.05, 0.034], [0.3, 1.34, -0.09, 0.036], [0.36, 1.18, -0.03, 0.042], [0.3, 1.04, 0.07, 0.036]], 0.036, 30);
  const shaft = staff([-0.43, -0.0, 0.2], [-0.375, 2.16, 0.17], { r: 0.018, tip: 0.2 });
  const f = add(g.field, [[back, 0.012], [bunch, 0.016]]);
  return up(union(0.004, f, shaft, stand([-0.05, 0], 0.32)), 3.2 / 1.98);
}

/** The urn: a foot, a ribbed bowl, on both sides a head in a cap of plumes, scrolls between them, the bush of leaves above the mouth. */
function vase() {
  const f = lathe([[0, 0.3], [0.09, 0.3], [0.13, 0.22], [0.2, 0.16], [0.36, 0.13], [0.42, 0.18], [0.5, 0.19], [0.64, 0.27], [0.86, 0.35], [1.1, 0.4], [1.3, 0.4], [1.42, 0.33], [1.52, 0.24], [1.6, 0.25], [1.68, 0.33], [1.72, 0.33], [1.74, 0.2]]), L = [];
  L.push([box([0, 0.04, 0], [0.33, 0.045, 0.33], 0.01), 0.01], [torus([0, 0.39, 0], 0.15, 0.045), 0.01], [torus([0, 0.98, 0], 0.37, 0.03), 0.015]);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) * 30 * D, P = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; L.push([limb([[...P(0.2, 0.52), 0.035], [...P(0.29, 0.68), 0.062], [...P(0.35, 0.86), 0.062], [...P(0.36, 0.95), 0.03]]), 0.01]); }
  for (const s of [1, -1]) {
    // a head with a crown of leaves, looking along x
    const E = (x, y, z, r, w = 0) => ellipsoid([x * s, y, z], r, M3.rotZ(w * s));
    L.push([union(0.025, E(0.47, 1.18, 0, [0.16, 0.2, 0.145]), E(0.63, 1.16, 0, [0.05, 0.07, 0.036]), E(0.58, 1.03, 0, [0.07, 0.055, 0.07]), ...[1, -1].map((q) => E(0.59, 1.22, 0.06 * q, [0.045, 0.02, 0.045])), ...[1, -1].map((q) => limb([[0.42 * s, 1.24, 0.13 * q, 0.05], [0.44 * s, 1.05, 0.15 * q, 0.045], [0.4 * s, 0.9, 0.12 * q, 0.03]]))), 0.02]);
    for (let i = -2; i <= 2; i++) L.push([limb([[0.44 * s, 1.34, 0.065 * i, 0.045], [0.5 * s, 1.45 - 0.012 * i * i, 0.085 * i, 0.05], [0.6 * s, 1.5 - 0.016 * i * i, 0.1 * i, 0.022]]), 0.01]);
    // the other axis: a round shield in a frame of scrolls
    L.push([ellipsoid([0, 1.2, 0.38 * s], [0.17, 0.2, 0.09]), 0.01], [torus([0, 1.2, 0.41 * s], 0.2, 0.045, M3.rotX(90)), 0.012]);
    for (const q of [1, -1]) L.push([limb(Array.from({ length: 11 }, (_, i) => { const a = (-60 + i * 40) * D, r = 0.2 * 0.87 ** i; return [(0.2 + Math.cos(a) * r * 0.5) * q, 1.5 + Math.sin(a) * r, (0.26 + 0.1 * Math.cos(a) * r) * s, 0.055 - 0.002 * i]; })), 0.012]);
  }
  // the bush of acanthus: broad leaves that rise and curl over at the tip, each its own height, one tall in the middle
  for (let i = 0; i < 8; i++) {
    const low = i > 4, a = (low ? i * 120 + 24 : i * 72 + 14 * hash(i, 2)) * D, h = low ? 0.42 + 0.1 * hash(i, 5) : 0.66 + 0.22 * hash(i, 5), w = low ? 0.3 : 0.17, P = (r, y, d = 0) => [Math.sin(a + d) * r, 1.66 + y, Math.cos(a + d) * r];
    L.push([limb([[...P(w * 0.4, 0), 0.075], [...P(w * 0.75, h * 0.45), 0.09], [...P(w * 1.1, h * 0.82), 0.095], [...P(w * 1.7, h), 0.07], [...P(w * 2.1, h * 0.86), 0.03]]), 0.012]);
    for (const q of [1, -1]) for (const v of [0.35, 0.66]) L.push([limb([[...P(w * (0.6 + 0.6 * v), h * v), 0.06], [...P(w * (0.85 + 0.9 * v), h * (v + 0.13), 0.55 * q), 0.035]]), 0.014]);
  }
  L.push([limb([[0, 1.7, 0, 0.09], [0.02, 2.2, 0.02, 0.085], [0.0, 2.44, 0.03, 0.07], [-0.09, 2.52, 0.05, 0.035]]), 0.012]);
  return scale(add(f, L), 2.5 / 2.55);
}

function trophy() {
  const c = cuirass();
  const boyL = move(putto({ arm: 'up', h: 1.55 }), M3.rotY(24), [0.66, 0.12, 0.14]), boyR = move(flipX(putto({ arm: 'down', h: 1.5 })), M3.rotY(-30), [-0.68, 0.1, 0.12]);
  const flags = [banner([0.42, 0.3, -0.12], [1.02, 2.5, -0.2], [1, -0.1, -0.1], { w: 0.7, h: 1.3, seed: 2 }), flipX(banner([0.42, 0.3, -0.12], [0.98, 2.2, -0.2], [1, -0.1, 0.1], { w: 0.62, h: 1.2, seed: 5 })), flipX(banner([0.3, 0.5, -0.3], [0.6, 2.62, -0.36], [1, -0.05, -0.2], { w: 0.4, h: 1.0, seed: 7 }))];
  const gun = [move(cone([0, 0, -0.5], [0, 0, 0.55], 0.13, 0.1), M3.mul(M3.rotY(68), M3.rotX(6)), [0.62, 0.16, 0.36]), move(torus([0, 0, 0.55], 0.1, 0.035, M3.rotX(90)), M3.mul(M3.rotY(68), M3.rotX(6)), [0.62, 0.16, 0.36])];
  const arms = [staff([-0.5, 0.2, -0.2], [-1.12, 1.7, -0.25], { r: 0.022, tip: 0.26 }), staff([0.5, 0.2, -0.25], [1.2, 1.75, -0.28], { r: 0.022, tip: 0.26 })];
  return union(0.006, c, boyL, boyR, ...flags, ...gun, ...arms, box([0, 0.03, 0], [0.86, 0.05, 0.42], 0.01));
}
void [smoothstep, laurel, carve, skirt, pleats, falls, waves, mark, hash, sheet, offset];
