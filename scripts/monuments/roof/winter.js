/**
 * The hammered copper on the roof of the Winter Palace (1892-1902, after the sandstone figures of Rastrelli's time) in clay: seven of its
 * figures, the vase and the trophy of the corners. Photographs show them from the square and the embankment, 25 to 100 m away.
 *
 *   youth    a young god: a strap across the bare breast, the mantle rolled round the hips, a long fall of it from the right forearm to the ground, fruit in that hand
 *   goddess  a matron, the mantle drawn across under the breast and over the left forearm, its end falling down her side
 *   mars     a helmeted warrior, bare to the hips, his left arm on a shield with a howling mask that stands on edge beside him
 *   minerva  a girl in a helmet with a brush, a short tunic over the long skirt, a hand on the hip
 *   sage, flora, hunter   an old man in a gown with a scroll, a girl with flowers, a bare youth with a spear: three more outlines
 *   vase     an urn with a garland and two great scrolls, out of its mouth looks a head in a crown of leaves
 *   leana, leano   the woman and the man who sit on the slopes of the gables; crown, shield, arms: the crown over the clock and the gilded cartouches
 *   trophy   a trunk of armour under a feathered helmet, two boys who hold flags at its sides
 *
 * `build` gives metres of the original: the figures are 3.2 m tall with their slab, the vase 2.4, the trophy 3.1.
 */
import { settle, body, crop, waves, clad, swags, falls, roll, disc, staff, slab, side, D, V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, intersect, offset, move, scale, limb, sheet, hanging, crested, laurel, lathe, flipX, noise3, skirt, pleats, hash, smoothstep, mark, spline } from '../lib/roof.js';
import { lady } from '../../chariots/lib/lady.js';
import { cuirass, putto, banner } from './things.js';
import { saint } from '../lib/saint.js';

const BASE = 0.055, up = (f, s) => settle(f, s, [0, BASE, 0]);
const FIG = 3.2 / 1.9;
/** The round piece of ground a figure stands on: no corner of it looks out over the post. */
const stand = ([x, z] = [0, 0], r = 0.3) => move(lathe([[-BASE, r + 0.02], [-0.02, r + 0.02], [0, r]]), M3.rotY(0), [x, 0, z]);

export async function build({ part = 'youth' } = {}) { return { youth, goddess, mars, minerva, vase, trophy, sage, flora, hunter, leana, leano, crown, shield, arms: () => shield({ wide: 0.92, arms: true }) }[part](); }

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

/** The urn: a foot, a ribbed bowl hung with a garland of flowers, two great scrolls for handles; out of its mouth looks a head in a crown of leaves. */
function vase() {
  const f = lathe([[0, 0.34], [0.08, 0.34], [0.12, 0.26], [0.36, 0.2], [0.46, 0.23], [0.5, 0.23], [0.52, 0.17], [0.58, 0.22], [0.76, 0.36], [0.94, 0.42], [1.02, 0.4], [1.2, 0.44], [1.42, 0.42], [1.54, 0.34], [1.6, 0.36], [1.66, 0.33], [1.7, 0.2]]), L = [];
  L.push([box([0, 0.04, 0], [0.37, 0.045, 0.37], 0.01), 0.01], [torus([0, 0.48, 0], 0.22, 0.045), 0.01], [torus([0, 1.0, 0], 0.42, 0.03), 0.015]);
  for (let i = 0; i < 14; i++) { const a = (i + 0.5) * 360 / 14 * D, P = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; L.push([limb([[...P(0.2, 0.56), 0.035], [...P(0.34, 0.74), 0.07], [...P(0.41, 0.9), 0.07], [...P(0.4, 0.97), 0.03]]), 0.01]); }
  for (const s of [1, -1]) {
    // a handle: out of the foot of the bowl, up and out, rolled in at the shoulder
    const pts = [[0.36, 0.86, 0.06], [0.56, 0.98, 0.085], [0.72, 1.18, 0.09], [0.74, 1.42, 0.09], [0.6, 1.58, 0.085], [0.44, 1.52, 0.08], [0.42, 1.38, 0.07], [0.54, 1.34, 0.06]];
    for (const z of [-0.075, 0.075]) L.push([limb(spline(pts.map(([x, y, r]) => [x * s, y, z, r]), 26).map((q) => [q[0], q[1], q[2], q[3] || 0.08])), 0.02]);
    // the garland from handle to handle, on both faces
    for (let i = 0; i < 9; i++) { const t = (i / 8) * 2 - 1, x = 0.4 * t, y = 1.2 + 0.2 * t * t - 0.03 * hash(i, 3), z = Math.sqrt(Math.max(0.02, 0.47 * 0.47 - x * x)) * s; L.push([ellipsoid([x, y, z * 1.02], [0.075, 0.065, 0.065]), 0.008], [sphere([x + 0.05, y - 0.07, z], 0.045), 0.008]); }
  }
  // the head in a crown of leaves, a bush of the same leaves behind it
  L.push([ellipsoid([0, 1.7, 0], [0.27, 0.12, 0.22]), 0.03], [cone([0, 1.68, 0], [0, 1.86, 0.03], 0.15, 0.13), 0.02]);
  L.push([ellipsoid([0, 2.03, 0.06], [0.185, 0.23, 0.19]), 0.02], [cone([0, 2.1, 0.24], [0, 1.985, 0.285], 0.022, 0.036), 0.016], [ellipsoid([0, 1.86, 0.17], [0.07, 0.05, 0.06]), 0.02], [ellipsoid([0, 1.925, 0.235], [0.055, 0.02, 0.025]), 0.008]);
  for (const s of [1, -1]) L.push([limb([[0.03 * s, 2.125, 0.245, 0.024], [0.14 * s, 2.12, 0.175, 0.02]]), 0.012], [limb([[0.185 * s, 2.14, 0.04, 0.05], [0.225 * s, 1.94, -0.01, 0.055], [0.2 * s, 1.76, 0.0, 0.05]]), 0.012]);
  L.push([torus([0, 2.2, 0.05], 0.19, 0.04, M3.rotX(12)), 0.01]);
  for (let i = -3; i <= 3; i++) { const a = i * 33 * D, l = 0.4 - 0.02 * i * i; L.push([limb([[Math.sin(a) * 0.14, 2.2 + 0.02 * Math.cos(a), 0.05, 0.055], [Math.sin(a) * 0.3, 2.18 + Math.cos(a) * l * 0.6, 0.02, 0.1], [Math.sin(a) * 0.4, 2.18 + Math.cos(a) * l, 0.07, 0.06]]), 0.008]); }
  for (let i = 0; i < 5; i++) { const a = (130 + i * 25) * D; L.push([limb([[Math.sin(a) * 0.14, 1.95, Math.cos(a) * 0.13, 0.08], [Math.sin(a) * 0.24, 2.3, Math.cos(a) * 0.22, 0.1], [Math.sin(a) * 0.3, 2.46, Math.cos(a) * 0.3, 0.06]]), 0.02]); }
  return scale(add(f, L), 2.4 / 2.66);
}

/* the sculpture of the gables: origin where the seat meets the slope, legs down it towards -x; the slope falls 33 degrees */
const SLOPE = 33, wedge = (w, x = -0.34) => move(box([x, -0.03, 0.05], [w, 0.09, 0.3], 0.02), M3.rotZ(SLOPE), [0, 0, 0]);
const LEAN = (o) => ({ pose: 'lie', at: [0.02, 0.17, 0], hipUp: [0.5, 1, 0], ...o, legs: { L: { knee: [-0.38, 0.16, 0.2], ankle: [-0.62, -0.28, 0.24], front: [0, 1, 0.5], toe: [-0.8, -0.35, 0.5] }, R: { knee: [-0.42, -0.06, 0.06], ankle: [-0.8, -0.4, 0.08], front: [-0.2, 1, 0.5], toe: [-0.8, -0.35, 0.4] } } });
/** A woman sitting on the slope, a cloak over her knees, one hand at her breast. */
function leana() {
  const g = saint(LEAN({ up: [0.16, 0.98, 0.05], female: true, dress: 'robe', mantle: 'none', hair: 'waves', seed: 3, sleeve: 0.55, head: { look: [-0.35, -0.05, 1], jaw: 0.6 },
    arms: { L: { at: [0.38, 0.2, 0.12], hint: [0.7, 0.2, -0.6], dir: [0.2, -0.9, 0.3], back: [0.9, 0, 0.3] }, R: { at: [0.02, 0.6, 0.27], hint: [-0.9, -0.5, 0], dir: [0.8, 0.3, 0.2], back: [-0.2, 0.2, 1] } } }));
  const shawl = limb([[...g.b.sh.R, 0.07], [...V.lerp(g.b.sh.R, g.b.sh.L, 0.5), 0.05].map((v, i) => v + (i === 2 ? 0.13 : i === 1 ? -0.06 : 0)), [...g.b.sh.L, 0.07]]);
  const over = hanging([[-0.06, 0.28, 0.3], [-0.24, 0.3, 0.32], [-0.42, 0.22, 0.24], [-0.5, 0.04, 0.04]], [[-0.5, -0.24, 0.42], [-0.74, -0.34, 0.38], [-0.98, -0.5, 0.18], [-0.92, -0.5, -0.06]], { n: 5, amp: 0.035, seed: 4, thick: 0.035 });
  return scale(union(0.014, g.f, shawl, over, wedge(0.72)), 1.72);
}
/** A bearded man leaning on his arm, bare to the hips, the other hand on his knee. */
function leano() {
  const g = saint(LEAN({ up: [0.3, 0.94, 0.02], dress: 'half', mantle: 'none', hair: 'curls', beard: 0.09, brawn: 1.15, seed: 8, head: { look: [0.1, 0.05, 1], jaw: 1 },
    arms: { L: { at: [0.56, 0.24, 0.1], hint: [0.8, 0.3, -0.5], dir: [0.5, -0.8, 0.3], back: [0.6, 0.6, 0.2] }, R: { at: [-0.3, 0.27, 0.26], hint: [-0.8, 0.2, -0.6], dir: [-0.8, -0.2, 0.4], back: [0, 0.9, 0.3] } } }));
  const roll2 = roll([[0.2, 0.3, -0.12, 0.05], [0.28, 0.2, 0.05, 0.055], [0.12, 0.16, 0.2, 0.05], [-0.12, 0.2, 0.24, 0.045]], 0.05, 26);
  return scale(union(0.014, g.f, roll2, box([0.5, 0.09, 0.02], [0.17, 0.14, 0.22], 0.05), wedge(0.72)), 1.72);
}
/** The imperial crown on its cushion, 1.6 m. */
function crown() {
  const L = [[ellipsoid([0, 0.1, 0], [0.62, 0.1, 0.62]), 0.02], [intersect(lathe([[0.1, 0.5], [0.2, 0.55], [0.36, 0.56], [0.46, 0.5]]), side([0, 0.1, 0], [0, -1, 0])), 0.012]], R = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  for (const s of [1, -1]) L.push([intersect(ellipsoid([0.1 * s, 0.68, 0], [0.5, 0.52, 0.56]), intersect(side([0.045 * s, 0, 0], [-s, 0, 0]), side([0, 0.45, 0], [0, -1, 0])), 0.02), 0.012]);
  for (let i = 0; i < 8; i++) { const a = i * 45 * D; L.push([ellipsoid(R(a, 0.55, 0.52), [0.09, 0.13, 0.09]), 0.01], [sphere(R(a + 0.39, 0.56, 0.46), 0.055), 0.008]); }
  for (let i = 0; i < 9; i++) { const a = (-80 + i * 20) * D; L.push([sphere([0, 0.68 + Math.cos(a) * 0.53, Math.sin(a) * 0.57], 0.055), 0.008]); }
  L.push([sphere([0, 1.32, 0], 0.11), 0.01], [box([0, 1.56, 0], [0.035, 0.16, 0.035], 0.006), 0.006], [box([0, 1.58, 0], [0.12, 0.035, 0.035], 0.006), 0.004]);
  return add(cone([0, 0.12, 0], [0, 0.4, 0], 0.5, 0.52), L);
}
/** The gilded cartouche of a gable, 3 x 3.1 m, the back flat at z = 0: a swelling field in a frame of scrolls, sprays of flowers above, a shell below. */
function shield({ wide = 1, arms = false } = {}) {
  const L = [], C = (pts, r, z, k = 0.02) => { for (const s of [1, -1]) L.push([limb(spline(pts.map(([x, y, q]) => [x * s * wide, y, z, q || r]), pts.length * 5).map((q) => [q[0], q[1], q[2], q[3] || r])), k]); };
  // the frame: a scroll at each shoulder and at each hip
  C([[0.1, 2.52, 0.09], [0.35, 2.36, 0.1], [0.62, 2.42, 0.11], [0.86, 2.6, 0.1], [1.02, 2.44, 0.09], [0.9, 2.28, 0.08], [0.8, 2.36, 0.06]], 0.1, 0.2);
  C([[0.86, 2.3, 0.1], [0.98, 1.95, 0.12], [0.84, 1.55, 0.12], [0.98, 1.2, 0.11], [1.12, 0.98, 0.1], [1.0, 0.78, 0.09], [0.84, 0.86, 0.08], [0.9, 0.98, 0.06]], 0.1, 0.18);
  C([[0.92, 1.1, 0.1], [0.7, 0.86, 0.12], [0.5, 0.6, 0.11], [0.2, 0.44, 0.1], [0, 0.42, 0.1]], 0.1, 0.18);
  const field = union(0.12, ellipsoid([0, 1.62, 0.05], [0.8 * wide, 0.8, 0.16]), ellipsoid([0, 0.98, 0.05], [0.62 * wide, 0.5, 0.14]), ellipsoid([0.42 * wide, 1.98, 0.04], [0.42, 0.42, 0.13]), ellipsoid([-0.42 * wide, 1.98, 0.04], [0.42, 0.42, 0.13]));
  // the small shield on top with rays, the shell below, flowers and leaves round about
  L.push([ellipsoid([0, 2.72, 0.12], [0.24, 0.32, 0.12]), 0.02], [torus([0, 2.72, 0.14], 0.26, 0.05, M3.rotX(90)), 0.014]);
  for (let i = -3; i <= 3; i++) { const a = i * 24 * D; L.push([limb([[Math.sin(a) * 0.1, 0.36, 0.12, 0.05], [Math.sin(a) * 0.36, 0.36 - Math.cos(a) * 0.34, 0.16, 0.07]]), 0.012]); }
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const x = (0.95 + 0.12 * Math.cos(i * 1.9)) * s * wide, y = 2.62 + 0.15 * Math.sin(i * 1.9); L.push([sphere([x, y, 0.2], 0.085), 0.012], [ellipsoid([(1.04 + 0.05 * Math.sin(i * 2.1)) * s * wide, 2.26 - 0.34 * i, 0.09], [0.24, 0.12, 0.1], M3.rotZ(s * (46 - 26 * i))), 0.03]); }
  if (arms) for (const s of [1, -1]) {
    // standards, a drum, barrels and pikes to both sides, falling with the slope of the gable
    const m = (f) => (s > 0 ? f : flipX(f));
    L.push([m(banner([0.9, 0.5, 0.1], [2.2, 2.5, 0.12], [1, -0.35, 0.05], { w: 1.25, h: 1.25, seed: 3 })), 0.012], [m(banner([1.3, 0.4, 0.1], [3.3, 1.7, 0.12], [0.9, -0.5, 0.05], { w: 1.1, h: 1.0, seed: 6 })), 0.012]);
    for (const [a, r, q] of [[10, 0.05, 2.9], [22, 0.05, 2.7], [38, 0.05, 2.2], [54, 0.05, 1.9]]) L.push([m(staff([0.9, 0.4, 0.1], [0.9 + Math.cos(a * D) * q, 0.4 + Math.sin(a * D) * q, 0.14], { r, tip: 0.3 })), 0.006]);
    L.push([m(cone([1.4, 0.36, 0.14], [2.9, 0.42, 0.18], 0.16, 0.12)), 0.01], [m(ellipsoid([1.9, 0.8, 0.16], [0.36, 0.34, 0.2])), 0.02], [m(torus([1.9, 0.8, 0.2], 0.33, 0.05, M3.rotX(80))), 0.01], [m(ellipsoid([3.3, 0.46, 0.12], [0.4, 0.2, 0.14])), 0.02], [m(ellipsoid([1.35, 1.25, 0.1], [0.5, 0.55, 0.14])), 0.05], [m(ellipsoid([2.5, 0.8, 0.1], [0.6, 0.34, 0.12])), 0.05]);
  }
  return intersect(add(field, L), side([0, 0, 0], [0, 0, -1]));
}

/* three more of the figures, by their outline from the square */
function sage() { const g = saint({ pose: 'stand', dress: 'robe', mantle: 'L', hair: 'long', beard: 0.17, seed: 21, head: { look: [-0.5, -0.1, 1], jaw: 1 }, arms: { R: { at: [-0.12, 1.2, 0.27], hint: [-0.9, -0.5, 0], dir: [0.5, 0.7, 0.2], back: [-0.5, 0, 1] }, L: { at: [0.28, 1.05, 0.22], hint: [0.9, -0.2, -0.4], dir: [0, 0, 1], back: [1, -0.3, 0] } } }); return up(union(0.008, g.f, limb([[0.26, 1.0, 0.24, 0.045], [0.24, 1.26, 0.3, 0.045]]), stand()), 3.2 / 1.92); }
function flora() { const g = saint({ pose: 'step', female: true, dress: 'robe', mantle: 'none', cape: true, capeLow: 0.3, hair: 'laurel', seed: 33, sleeve: 0.2, head: { look: [0.45, 0.05, 1], jaw: 0.55 }, arms: { R: { at: [-0.4, 1.3, 0.18], hint: [-0.8, -0.6, -0.3], dir: [-0.4, 0.7, 0.5], back: [-0.8, 0, 0.3] }, L: { at: [0.16, 1.16, 0.25], hint: [0.9, -0.5, 0], dir: [-0.7, 0.2, 0.4], back: [0.4, 0, 1] } } }); return up(union(0.008, g.f, ...[0, 1, 2, 3, 4].map((i) => sphere([-0.44 + 0.055 * Math.cos(i * 1.3), 1.42 + 0.045 * Math.sin(i * 1.7), 0.24 + 0.03 * Math.sin(i)], 0.045)), stand()), 3.2 / 1.95); }
function hunter() { const g = saint({ pose: 'stand', dress: 'half', mantle: 'none', cape: true, capeLow: 0.14, hair: 'curls', seed: 12, brawn: 1.05, head: { look: [-0.7, 0.05, 1], jaw: 0.8 }, arms: { L: { at: [0.42, 1.36, 0.12], hint: [0.9, -0.4, -0.3], dir: [0.1, 1, 0.1], back: [1, 0, 0], kind: 'grip' }, R: { at: [-0.24, 0.98, 0.12], hint: [-0.9, 0, -0.6], dir: [0.5, -0.5, 0.6], back: [-0.9, 0, 0.2] } } }); return up(union(0.008, g.f, staff([0.45, 0.02, 0.14], [0.41, 2.1, 0.11], { r: 0.022, tip: 0.18 }), stand()), 3.2 / 1.92); }

function trophy() {
  const c = cuirass();
  const boyL = move(putto({ arm: 'up', h: 1.55 }), M3.rotY(24), [0.66, 0.12, 0.14]), boyR = move(flipX(putto({ arm: 'down', h: 1.5 })), M3.rotY(-30), [-0.68, 0.1, 0.12]);
  const flags = [banner([0.42, 0.3, -0.12], [1.02, 2.5, -0.2], [1, -0.1, -0.1], { w: 0.7, h: 1.3, seed: 2 }), flipX(banner([0.42, 0.3, -0.12], [0.98, 2.2, -0.2], [1, -0.1, 0.1], { w: 0.62, h: 1.2, seed: 5 })), flipX(banner([0.3, 0.5, -0.3], [0.6, 2.62, -0.36], [1, -0.05, -0.2], { w: 0.4, h: 1.0, seed: 7 }))];
  const gun = [move(cone([0, 0, -0.5], [0, 0, 0.55], 0.13, 0.1), M3.mul(M3.rotY(68), M3.rotX(6)), [0.62, 0.16, 0.36]), move(torus([0, 0, 0.55], 0.1, 0.035, M3.rotX(90)), M3.mul(M3.rotY(68), M3.rotX(6)), [0.62, 0.16, 0.36])];
  const arms = [staff([-0.5, 0.2, -0.2], [-1.12, 1.7, -0.25], { r: 0.022, tip: 0.26 }), staff([0.5, 0.2, -0.25], [1.2, 1.75, -0.28], { r: 0.022, tip: 0.26 })];
  return union(0.006, c, boyL, boyR, ...flags, ...gun, ...arms, box([0, 0.03, 0], [0.86, 0.05, 0.42], 0.01));
}
void [smoothstep, laurel, carve, skirt, pleats, falls, waves, mark, hash, sheet, offset];
