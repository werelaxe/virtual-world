/**
 * The sculpture of the Admiralty tower (F. Shchedrin, S. Pimenov, V. Demut-Malinovsky, A. Anisimov, 1812; the 28 over the colonnade cast anew):
 * the heroes who sit on the corners of the attic, five of the statues over the upper colonnade, the flying Glories with their banners over the arch, the relief of the attic.
 * Metres of the original. Cream stone below, painted white above.
 */
import { marks } from '../../chariots/lib/keep.js';
import { settle, crop, limb, ellipsoid, union, add, intersect, side, move, scale, lathe, slab, staff, cone, box, torus, sphere, roll, hanging, V, M3, D, hash, noise3, flipX, crested, laurel, waves, beard } from '../lib/roof.js';
import { saint, longHair, hood } from '../lib/saint.js';
import { ARM, lance, targe, both2, flat, place } from './pediments.js';
import { arched, pinned } from '../lib/wings.js';

export async function build({ part = 'pyrrhus' } = {}) { return { pyrrhus, ajax, water, bacchus, fire, winter, isis, glory, fleet }[part](); }

/** A tall shield bent like a tile, `h` high, its face along +z, standing on the ground. */
const scutum = (h = 1.15, w = 0.3) => add(intersect(add((() => { const f = (x, y, z) => Math.hypot(x, z + 0.42) - 0.45; f.b = [-w, 0, -0.1, w, h, 0.1]; f.slack = 0; return f; })(), []), (() => { const f = (x, y, z) => Math.max(0.38 - Math.hypot(x, z + 0.42), Math.abs(x) - w, -y, y - h); f.b = [-w, 0, -0.2, w, h, 0.1]; f.slack = 0; return f; })(), 0.01), [[limb([[-w, 0.02, -0.07, 0.022], [-w, h, -0.07, 0.022]]), 0.01], [limb([[w, 0.02, -0.07, 0.022], [w, h, -0.07, 0.022]]), 0.01], [limb([[-w, h, -0.07, 0.022], [0, h, 0.03, 0.022], [w, h, -0.07, 0.022]]), 0.01]]);
/** The crest on its stalk: a fan of feathers that bows forward over the helmet and hangs down behind. */
const fan = () => union(0.006, ...Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = (-0.62 + t * 2.5), r = 0.19 - 0.02 * t, y = 0.03 + Math.cos(a) * r, z = -Math.sin(a) * r * 0.95; return limb([[0, y * 0.82, z * 0.82, 0.022], [0, y, z, 0.032], [0, y * 1.18 - (i === 0 ? 0.02 : 0), z * 1.22, 0.02]]); }), limb([[0, 0.12, 0, 0.02], [0, 0.2, 0.0, 0.02]]), limb([[0, -0.06, -0.2, 0.03], [0, -0.16, -0.19, 0.026], [0, -0.24, -0.16, 0.012]]));

/** A young hero on his rock: helmet with the fan crest, a cuirass, a cloak from the right shoulder across the back to the ground, the sword across the lap, a hand on the shield. */
function hero({ look, beardLen = 0, seed, right, left, legL = {}, legR = {}, up, crest = true, hair }) {
  const h = saint({
    pose: 'sit', dress: 'armour', cape: true, capeLow: 0.12, seed, hair: hair || union(0.004, crested({ plume: 0.05 }), ...(crest ? [fan()] : [])), beard: beardLen, girth: 3.2,
    at: [0, 0.66, -0.1], up, legs: { L: { ankle: [0.24, 0.085, 0.38], front: [0.3, 0, 1], ...legL }, R: { ankle: [-0.24, 0.085, 0.2], front: [-0.4, 0, 1], ...legR } }, head: { look, jaw: beardLen ? 1 : 0.75 }, arms: { R: right, L: left },
  });
  const rock = union(0.07, box([0, 0.3, -0.16], [0.26, 0.3, 0.22], 0.05), ellipsoid([0.05, 0.14, -0.05], [0.36, 0.2, 0.3]), ellipsoid([-0.1, 0.35, -0.26], [0.24, 0.3, 0.16]));
  const cloak = roll([[-0.16, 1.27, 0.08, 0.04], [-0.02, 1.24, 0.13, 0.042], [0.12, 1.2, 0.12, 0.045], [0.23, 1.14, 0.04, 0.045], [0.26, 1.0, -0.06, 0.05]].map((p) => [p[0], p[1] - 0.02, p[2] - 0.035, p[3] * 0.8]), 0.036, 44);
  return { h, f: union(0.01, add(h.f, [[cloak, 0.014]]), intersect(rock, side([0, 0, 0], [0, -1, 0]))) };
}
const HS = 2.05, on = (f, w = 1.0, d = 0.95, c = [0, 0, 0.05]) => settle(union(0.01, f, slab(w, 0.1, d, [c[0], 0.02, c[2]])), HS, [0, 0.08, 0]);
function pyrrhus() {
  const q = hero({
    seed: 3, up: [0, 1, 0.02], look: [0.35, -0.12, 1],
    right: { at: [0.02, 0.98, 0.3], hint: [-0.8, -0.5, 0], dir: [0.9, -0.1, 0.35], back: [0, 0.7, 0.7], kind: 'grip' }, left: { at: [0.5, 1.12, 0.14], hint: [0.8, -0.2, -0.5], dir: [0.4, -0.2, 0.9], back: [0.2, 1, 0] },
  });
  const sword = union(0.006, box([0.18, 0.96, 0.36], [0.2, 0.035, 0.022], 0.006, M3.rotY(-14)), sphere([-0.08, 0.98, 0.3], 0.036), box([0.06, 0.97, 0.33], [0.02, 0.07, 0.03]));
  return on(union(0.008, q.f, sword, move(scutum(1.12, 0.27), M3.rotY(40), [0.52, 0.02, 0.08])), 1.25, 1.0, [0.12, 0, 0.05]);
}
function ajax() {
  const q = hero({
    seed: 7, up: [-0.05, 1, 0.1], look: [-0.5, 0.05, 1], beardLen: 0.07, legL: { ankle: [0.2, 0.085, 0.16] }, legR: { ankle: [-0.26, 0.085, 0.42] }, crest: false, hair: crested({ plume: 1.2 }),
    right: { at: [-0.44, 1.32, 0.2], hint: [-0.7, -0.7, 0], dir: [-0.1, 0.5, 0.9], back: [-1, 0, 0], kind: 'grip' }, left: { at: [0.22, 0.9, 0.36], hint: [0.9, -0.2, -0.3], dir: [-0.2, -0.3, 1], back: [0.5, 0.8, 0] },
  });
  const shield = move(add(lathe([[-0.02, 0.38], [0.02, 0.38], [0.03, 0.34], [0.1, 0.22], [0.14, 0.08], [0.15, 0.02]]), []), M3.mul(M3.rotY(62), M3.rotX(78)), [0.42, 0.42, 0.1]);
  return on(union(0.008, q.f, staff([-0.46, 0.02, 0.32], [-0.42, 2.2, 0.16], { r: 0.024, tip: 0.24 }), shield), 1.25, 1.0, [0.02, 0, 0.05]);
}

const W = 1.5, stood = (f, w = 0.6) => settle(union(0.01, f, slab(w, 0.07, 0.55, [0, 0.03, 0])), W, [0, 0.05, 0]);
/** The girl of the waters: bare to the hips, one knee raised on a stone, her hands draw the cloth over an urn at her side. */
function water() {
  const g = saint({ pose: 'stand', female: true, dress: 'half', mantle: 'none', hair: 'long', seed: 4, up: [-0.04, 1, 0.02], head: { look: [0.05, -0.05, 1] }, legs: { L: { ankle: [0.1, 0.09, -0.04] }, R: { ankle: [-0.1, 0.24, 0.16], front: [-0.15, 0, 1], bend: 0 } }, arms: { R: { at: [-0.33, 1.02, 0.12], hint: [-0.7, -0.4, -0.6], dir: [0, -0.7, 0.6], back: [-0.8, 0.5, 0] }, L: { at: [-0.16, 0.98, 0.28], hint: [0.7, -0.7, 0.4], dir: [-0.9, -0.2, 0.2], back: [0, 0.8, 0.6] } } });
  const urn = lathe([[0.3, 0.09], [0.36, 0.06], [0.5, 0.15], [0.72, 0.18], [0.84, 0.1], [0.9, 0.12]]);
  return stood(union(0.012, g.f, move(urn, M3.rotY(0), [-0.34, 0, 0.06]), hanging([[-0.22, 0.98, 0.26], [-0.32, 0.98, 0.24], [-0.42, 0.94, 0.14], [-0.44, 0.9, 0.02]], [[-0.2, 0.1, 0.2], [-0.34, 0.05, 0.2], [-0.46, 0.05, 0.1], [-0.48, 0.05, -0.04]], { n: 4, amp: 0.035, seed: 3, thick: 0.05 }), ellipsoid([-0.12, 0.08, 0.16], [0.16, 0.12, 0.14])), 0.72);
}
/** Autumn: a youth who drinks from a cup, grapes in the lowered hand, a mantle over a trunk with a vine. */
function bacchus() {
  const g = saint({ pose: 'stand', dress: 'half', mantle: 'none', hair: union(0.004, crop({ size: 1.1 }), laurel({ size: 1.5 })), seed: 8, low: 0.52, up: [0.03, 1, -0.02], head: { look: [-0.25, 0.02, 1], jaw: 0.6 }, arms: { R: { at: [-0.07, 1.46, 0.27], hint: [-0.9, -0.6, 0.1], dir: [0.5, 0.7, 0.1], back: [-0.4, 0, 1], kind: 'grip' }, L: { at: [0.33, 0.93, 0.02], hint: [0.6, 0, -1], dir: [0.02, -1, 0.1], back: [1, 0, 0] } } });
  const grapes = union(0.01, ...Array.from({ length: 11 }, (_, i) => sphere([0.33 + 0.045 * Math.cos(i * 2.4) * (1 - i / 14), 0.8 - 0.014 * i, 0.04 + 0.045 * Math.sin(i * 2.4) * (1 - i / 14)], 0.028)));
  const trunk = limb([[-0.34, 0.02, -0.04, 0.12], [-0.31, 0.45, -0.06, 0.1], [-0.33, 0.95, -0.06, 0.08]]), cup = lathe([[1.44, 0.03], [1.5, 0.022], [1.56, 0.05], [1.62, 0.055]]);
  const fall = hanging([[-0.2, 1.42, -0.08], [-0.32, 1.38, 0.0], [-0.4, 1.3, 0.05], [-0.42, 1.2, -0.02]], [[-0.24, 0.4, 0.06], [-0.4, 0.3, 0.1], [-0.5, 0.34, 0.02], [-0.44, 0.4, -0.12]], { n: 4, amp: 0.04, seed: 5, thick: 0.05 });
  return stood(union(0.012, g.f, grapes, trunk, fall, move(cup, M3.rotY(0), [-0.04, 0, 0.27]), ...Array.from({ length: 7 }, (_, i) => sphere([-0.3 + 0.08 * Math.sin(i * 2), 0.12 + 0.11 * i, 0.06 + 0.03 * Math.cos(i * 3)], 0.035))), 0.75);
}
/** Fire: a woman in a girt tunic lifts a burning torch high, the other hand gathers her skirt. */
function fire() {
  const g = saint({ pose: 'step', female: true, hair: 'waves', mantle: 'none', sash: 'L', sleeve: 0.12, seed: 10, up: [-0.02, 1, 0.0], head: { look: [0.55, 0.05, 1] }, arms: { L: { at: [0.44, 1.78, 0.08], el: [0.44, 1.5, 0.06], hint: [1, -0.4, 0], dir: [-0.02, 1, 0.05], back: [0.4, 0, -1], kind: 'grip' }, R: { at: [-0.31, 0.92, 0.06], hint: [-0.7, 0, -0.8], dir: [0, -1, 0.3], back: [-1, 0, 0], kind: 'grip' } } });
  const torch = union(0.012, cone([0.45, 1.76, 0.1], [0.44, 2.02, 0.09], 0.026, 0.045), ...Array.from({ length: 5 }, (_, i) => limb([[0.44, 2.0, 0.09, 0.05], [0.44 + 0.04 * Math.cos(i * 1.26), 2.1, 0.09 + 0.04 * Math.sin(i * 1.26), 0.034], [0.44 + 0.01 * Math.cos(i), 2.24 + 0.03 * (i % 2), 0.09, 0.01]])));
  const gather = hanging([[-0.36, 0.9, -0.03], [-0.34, 0.9, 0.1], [-0.2, 0.88, 0.17]], [[-0.34, 0.1, -0.2], [-0.36, 0.05, 0.12], [-0.1, 0.12, 0.28]], { n: 4, amp: 0.04, seed: 3, thick: 0.05 });
  return stood(union(0.012, g.f, torch, gather), 0.68);
}
/** Winter: an old man in a hood, bare-breasted, his arms wrapped round himself, a fire pot at his feet. */
function winter() {
  const g = saint({ pose: 'stand', dress: 'half', mantle: 'L', hem: 0.2, noFall: true, hair: hood(), beard: 0.16, seed: 12, up: [0, 1, 0.1], head: { look: [-0.2, -0.25, 1], jaw: 1 }, arms: { R: { at: [0.1, 1.28, 0.2], hint: [-0.9, -0.6, 0.2], dir: [1, 0.2, -0.1], back: [0, 0.3, 1] }, L: { at: [-0.1, 1.2, 0.23], hint: [0.9, -0.6, 0.2], dir: [-1, 0.2, -0.1], back: [0, 0.3, 1] } } });
  const pot = union(0.02, lathe([[0.02, 0.1], [0.08, 0.06], [0.14, 0.12], [0.22, 0.13], [0.24, 0.1]]), ...[0, 1, 2, 3].map((i) => limb([[0.05 * Math.cos(i * 1.6), 0.22, 0.05 * Math.sin(i * 1.6), 0.05], [0.02 * Math.cos(i), 0.42 + 0.05 * (i % 2), 0.0, 0.01]])));
  return stood(union(0.012, g.f, move(pot, M3.rotY(0), [-0.3, 0, 0.12]), hanging([[-0.16, 1.5, -0.05], [0, 1.52, -0.12], [0.18, 1.48, -0.06]], [[-0.3, 0.1, -0.14], [0, 0.05, -0.24], [0.3, 0.1, -0.14]], { n: 5, amp: 0.045, seed: 8, thick: 0.05 })), 0.74);
}
/** Isis: veiled, a tall jar on the shoulder, a bowl held out over an altar. */
function isis() {
  const g = saint({ pose: 'stand', female: true, hair: 'veil', mantle: 'R', hem: 0.45, noFall: true, seed: 14, sleeve: 0.4, up: [0.02, 1, 0], head: { look: [-0.3, -0.12, 1] }, arms: { R: { at: [-0.36, 1.16, 0.26], hint: [-0.7, -0.6, -0.2], dir: [-0.3, 0.1, 1], back: [0, -1, 0] }, L: { at: [0.3, 1.46, 0.12], hint: [0.9, -0.7, 0], dir: [0, 1, 0.1], back: [1, 0, 0] } } });
  const jar = lathe([[1.36, 0.03], [1.44, 0.07], [1.6, 0.11], [1.74, 0.08], [1.8, 0.045], [1.88, 0.06]]), altar = lathe([[0.02, 0.14], [0.1, 0.14], [0.14, 0.1], [0.84, 0.085], [0.88, 0.12], [0.96, 0.12]]);
  return stood(union(0.012, g.f, move(jar, M3.rotY(0), [0.32, 0, 0.03]), move(altar, M3.rotY(0), [-0.42, 0, 0.18]), ellipsoid([-0.4, 1.19, 0.34], [0.09, 0.035, 0.09]), limb([[-0.42, 0.96, 0.18, 0.06], [-0.41, 1.08, 0.18, 0.02]])), 0.95);
}
/** What stands out of a wall whose plane is z = 0; a thin back stays, to be sunk in it. */
const proud = (f, back = -0.05) => { const g = intersect(f, side([0, 0, back], [0, 0, -1])); g.b = [f.b[0], f.b[1], Math.max(f.b[2], back - 0.02), ...f.b.slice(3)]; g.slack = f.slack || 0; return g; };
/** A relief: depth pressed to `k`; the heads marked since `n` go with it. */
const pressed = (f, k, n) => { for (const m of marks.slice(n)) m.c = [m.c[0], m.c[1], m.c[2] * k]; const g = (x, y, z) => f(x, y, z / k) * k; g.b = [f.b[0], f.b[1], f.b[2] * k, f.b[3], f.b[4], f.b[5] * k]; g.slack = f.slack || 0; return g; };

/**
 * One of the Glories: she leans over the arch from the viewer's right, the trunk half upright, the legs trailing down behind her. All
 * points of the hands and feet in the metres of the wall. `turn`: how far the breast is turned from us to the middle.
 */
function flyer({ hips, tilt, S, turn, look, hands, el, feet, knees, seed, bare = 0.42 }) {
  const R = M3.rotZ(tilt), Rb = M3.rotZ(-tilt), c = [0, 0.92, 0], to = (q) => V.add(M3.apply(Rb, V.mul(V.sub(q, hips), 1 / S)), c), dir = (d) => V.norm(M3.apply(Rb, d)), n = marks.length;
  const g = saint({
    pose: 'stand', noDrop: true, female: true, dress: 'half', mantle: 'none', hair: 'waves', seed, at: c, up: [0, 1, 0.02], chest: [-Math.sin(turn * D), 0, Math.cos(turn * D)], front: [-Math.sin(turn * 0.5 * D), 0, Math.cos(turn * 0.5 * D)], low: bare, head: { look: dir(look) },
    legs: { L: { knee: to(knees[0]), ankle: to(feet[0]), front: dir([0.2, 0.3, 1]), toe: dir([1, -0.55, 0.15]) }, R: { knee: to(knees[1]), ankle: to(feet[1]), front: dir([0.1, 0.2, 1]), toe: dir([1, -0.7, 0.2]) } },
    arms: { R: { at: to(hands[0]), el: to(el[0]), dir: dir([-1, 0.1, 0.1]), back: dir([0, 1, 0.4]), kind: 'grip' }, L: { at: to(hands[1]), el: to(el[1]), dir: dir([-0.6, -0.6, 0.4]), back: dir([0.4, 0.6, 0.6]), kind: 'grip' } },
  });
  const P = (p) => V.add(M3.apply(R, V.mul(V.sub(p, c), S)), hips), body = move(scale(move(g.f, M3.rotY(0), V.mul(c, -1)), S), R, hips);
  for (const m of marks.slice(n)) { m.c = P(m.c); m.r *= S; }
  return { f: body, P, n, neck: P(g.b.neck) };
}
/** A bundle of `m` rolls of cloth side by side along the points `[x, y, z, spread]`, twisting over one another. */
const bundle = (pts, m = 5, r = 0.085, seed = 1) => union(0.035, ...Array.from({ length: m }, (_, i) => { const u = (i - (m - 1) / 2) / ((m - 1) / 2 || 1); return roll(pts.map(([x, y, z, w = 0.25], j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = u * w * (0.85 + 0.3 * hash(seed, i, j)); return [x - ((b[1] - a[1]) / l) * q, y + ((b[0] - a[0]) / l) * q, z + 0.05 * Math.cos(i * 2.1 + j * 0.9), r * (0.75 + 0.5 * hash(seed, i, j, 1))]; }), r, 60); }));

/**
 * The two Glories of the gate (I. Terebenev), after a close photograph (Wikimedia Commons): they fly to one
 * another and lower two banners over the keystone. The poles cross, each runs from the hand at an angel's hip up to the far side; the cloths
 * hang from the upper halves and are gathered in the other hand, their ends fall below it. The right one shows us her breast, the left one
 * bends over the pole and is seen from the side. x from the middle of the arch, y from the lowest foot.
 */
function glory() {
  const A = flyer({ hips: [2.42, 1.2, 0.12], tilt: 40, S: 2.12, turn: 8, seed: 4, look: [-1, -0.12, 0.35], el: [[1.05, 1.62, 0.32], [2.2, 1.22, 0.62]], hands: [[0.98, 1.68, 0.46], [1.86, 0.98, 0.66]], knees: [[3.36, 1.0, 0.36], [3.18, 0.72, 0.5]], feet: [[4.2, 0.45, 0.2], [3.86, 0.2, 0.3]] });
  const flip = (p) => [-p[0], p[1], p[2]];
  const B0 = marks.length, B = flyer({ hips: [2.46, 1.24, 0.1], tilt: 44, S: 2.12, turn: 44, seed: 9, look: [-1, -0.2, 0.25], el: [[1.9, 1.58, 0.5], [1.96, 1.02, 0.5]], hands: [[1.08, 1.58, 0.5], [2.0, 0.82, 0.62]], knees: [[3.4, 0.86, 0.42], [3.3, 1.16, 0.24]], feet: [[4.28, 0.22, 0.24], [4.1, 0.5, 0.12]] });
  for (const m of marks.slice(B0)) m.c = flip(m.c);
  const mantleA = bundle([[1.96, 1.42, 0.55, 0.12], [2.2, 1.16, 0.62, 0.2], [2.62, 1.18, 0.6, 0.26], [3.0, 1.5, 0.4, 0.26], [3.36, 1.62, 0.26, 0.26], [3.8, 1.42, 0.2, 0.28], [4.2, 1.5, 0.18, 0.24], [4.42, 1.24, 0.16, 0.2], [4.28, 1.0, 0.14, 0.14]], 5, 0.095, 3), lapA = bundle([[2.3, 1.05, 0.6, 0.18], [2.8, 0.92, 0.62, 0.26], [3.3, 0.86, 0.55, 0.24], [3.72, 0.72, 0.42, 0.16], [3.9, 0.5, 0.34, 0.1]], 4, 0.09, 5);
  const mantleB = flipX(union(0.03, bundle([[2.02, 1.5, 0.46, 0.14], [2.3, 1.3, 0.56, 0.24], [2.75, 1.56, 0.46, 0.26], [3.2, 1.86, 0.3, 0.26], [3.7, 1.98, 0.22, 0.24], [4.2, 2.06, 0.2, 0.24], [4.5, 1.8, 0.16, 0.18]], 5, 0.095, 7), bundle([[2.2, 0.98, 0.6, 0.2], [2.7, 1.0, 0.62, 0.3], [3.2, 1.02, 0.52, 0.3], [3.8, 0.98, 0.36, 0.22], [4.3, 1.06, 0.24, 0.16]], 5, 0.09, 8)));
  // the wings: the near one opens up and out, its feathers run down behind; the other shows over the head
  const wings = (q, up = [-0.92, 0.42, 0]) => union(0.02, pinned(arched({ len: 0.92, wide: 0.46 }), V.add(q.neck, [0.3, 0.08, -0.1]), up, [0.42, 0.92, 0], 2.05), pinned(arched({ len: 0.55, wide: 0.34 }), [q.neck[0] + 0.34, q.neck[1] + 0.12, 0.02], [0.3, 0.95, 0], [-0.95, 0.3, 0], 2.0));
  // the banners: poles, cloths, gathered ends
  const pole = (s, z) => { const a = [2.15 * s, 0.84, z], b = [-1.2 * s, 3.02, z]; return union(0.01, staff(a, b, { r: 0.042 }), cone(b, V.add(b, [-0.2 * s, 0.13, 0]), 0.085, 0.012)); };
  const on = (s, t, z) => [2.15 * s - 3.35 * s * t, 0.84 + 2.18 * t, z];
  const back = hanging([on(-1, 0.93, 0.18), on(-1, 0.8, 0.2), on(-1, 0.66, 0.2), on(-1, 0.52, 0.2)], [[0.98, 1.62, 0.16], [0.7, 1.35, 0.22], [0.4, 1.2, 0.2], [0.1, 1.2, 0.16]], { n: 6, amp: 0.055, seed: 4, thick: 0.06, mid: [[1.06, 2.2, 0.26], [0.75, 1.85, 0.3], [0.45, 1.6, 0.28], [0.2, 1.5, 0.22]] });
  const front = hanging([on(1, 0.95, 0.34), on(1, 0.82, 0.36), on(1, 0.68, 0.36), on(1, 0.52, 0.36), on(1, 0.38, 0.38)], [[-0.92, 1.35, 0.3], [-0.55, 1.12, 0.36], [0.0, 1.06, 0.4], [0.5, 1.22, 0.42], [0.86, 1.6, 0.46]], { n: 8, amp: 0.07, seed: 2, thick: 0.06, mid: [[-1.0, 2.1, 0.42], [-0.62, 1.6, 0.52], [-0.1, 1.4, 0.54], [0.4, 1.45, 0.5], [0.78, 1.66, 0.46]] });
  const end = (s, x, y) => hanging([[x - 0.12, y, 0.34], [x, y + 0.03, 0.42], [x + 0.12, y, 0.36]], [[x - 0.34 + 0.06 * s, y - 0.62, 0.3], [x + 0.04 * s, y - 0.72, 0.46], [x + 0.32 + 0.06 * s, y - 0.6, 0.3]], { n: 5, amp: 0.07, seed: 5 + s, thick: 0.07, hem: 0.07 });
  const all = union(0.02, A.f, mantleA, lapA, wings(A), flipX(B.f), mantleB, flipX(wings(B, [-0.84, 0.54, 0])), pole(1, 0.32), pole(-1, 0.18), back, front, end(1, 1.08, 1.6), end(-1, -1.22, 1.55));
  return proud(pressed(all, 0.72, A.n));
}

/** One of the sea: the trunk of a man or a woman out of the waves, two tails of a fish wound below it. `q` as in a row of `place`, `y` where the hips are. */
function merman({ x, y = 0.55, z = 0.2, s = 1, yaw = 0, flip, seed = 1, coil = 1, fin = 1.7, ...o }) {
  const n = marks.length, g = saint({ pose: 'stand', dress: 'nude', hair: 'curls', seed, ...o }), hip = g.b.at, body = intersect(g.f, side(V.add(hip, [0, -0.08, 0]), [0, -1, 0]), 0.02);
  const T = [[hip[0], hip[1] + 0.02, hip[2], 0.15], [hip[0] + 0.02, hip[1] - 0.2, hip[2] + 0.08, 0.16], [hip[0] + 0.14 * coil, hip[1] - 0.42, hip[2] + 0.12, 0.135], [hip[0] + 0.4 * coil, hip[1] - 0.5, hip[2] + 0.12, 0.115], [hip[0] + 0.6 * coil, hip[1] - 0.36, hip[2] + 0.08, 0.095], [hip[0] + 0.72 * coil, hip[1] - 0.14, hip[2] + 0.04, 0.07], [hip[0] + 0.86 * coil, hip[1] + 0.02, hip[2] + 0.02, 0.045]];
  const line = limb(T), scaly = (px, py, pz) => { const v = line(px, py, pz); return v > 0.05 ? v : v - 0.006 * Math.max(0, Math.sin(px * 74 + Math.floor(py * 16) * 1.57)) * Math.abs(Math.sin(py * 50)); }; scaly.b = line.b; scaly.slack = 0.01;
  const e = T[6], fan = union(0.012, ...Array.from({ length: 5 }, (_, i) => { const a = (-40 + i * 24) * D; return ellipsoid([e[0] + Math.sin(a) * 0.13 * coil * fin, e[1] + Math.cos(a) * 0.13 * fin, e[2]], [0.045, 0.15 * fin, 0.03], M3.rotZ(-a / D * coil)); }));
  const skirtLeaves = union(0.012, ...Array.from({ length: 9 }, (_, i) => { const a = i * 40 * D; return ellipsoid([hip[0] + Math.sin(a) * 0.15, hip[1] - 0.05, hip[2] + Math.cos(a) * 0.13], [0.055, 0.1, 0.03], M3.rotY(a / D)); }));
  const f = union(0.02, body, scaly, fan, skirtLeaves), R = M3.rotY(yaw), t = [x - hip[0] * s, y - hip[1] * s, z / 0.62];
  for (const m of marks.slice(n)) { const c = V.add(M3.apply(R, V.mul([flip ? -m.c[0] : m.c[0], m.c[1], m.c[2]], s)), t); m.c = [c[0], c[1], c[2] * 0.62]; m.r *= s; }
  return flat(move(scale(flip ? flipX(f) : f, s), R, t));
}
/** The stern of a ship of the line seen from behind: a round transom with two galleries of windows, posts, a rail. */
function stern(x, y, w = 1.0, h = 1.0) {
  const L = [flat(ellipsoid([x, y + h * 0.42, -0.02], [w * 0.62, h * 0.62, 0.34])), limb([[x - w * 0.6, y + h * 0.72, 0.2, 0.035], [x - w * 0.36, y + h * 0.98, 0.2, 0.035], [x, y + h * 1.07, 0.2, 0.035], [x + w * 0.36, y + h * 0.98, 0.2, 0.035], [x + w * 0.6, y + h * 0.72, 0.2, 0.035]])];
  for (const v of [0.3, 0.62]) { L.push(box([x, y + h * v, 0.16], [w * 0.6, 0.035, 0.06], 0.01), box([x, y + h * (v + 0.26), 0.16], [w * 0.56, 0.028, 0.05], 0.01)); for (let i = -3; i <= 3; i++) L.push(box([x + i * w * 0.165, y + h * (v + 0.13), 0.17], [0.022, h * 0.12, 0.04], 0.006)); }
  L.push(box([x, y, 0.1], [0.05, h * 0.4, 0.1], 0.01));
  return union(0.012, ...L);
}
const mast = (x, y0, y1, z = 0.02) => union(0.01, cone([x, y0, z], [x, y1, z], 0.05, 0.04), cone([x - 0.4, y1 - 0.28, z + 0.05], [x + 0.4, y1 - 0.22, z + 0.05], 0.026, 0.026), ...[-1, 1].map((q) => cone([x + q * 0.55, y0 + 0.2, z], [x, y1 - 0.1, z], 0.016, 0.014)));
const anchor = (x, y, r, turn) => move(union(0.012, cone([0, -r, 0], [0, r, 0], 0.045, 0.04), torus([0, r * 1.12, 0], 0.08, 0.022, M3.rotX(90)), box([0, r * 0.82, 0], [r * 0.5, 0.055, 0.05], 0.01), limb([[-r * 0.72, -r * 0.42, 0, 0.03], [-r * 0.5, -r * 0.84, 0, 0.05], [0, -r * 1.05, 0, 0.062], [r * 0.5, -r * 0.84, 0, 0.05], [r * 0.72, -r * 0.42, 0, 0.03]]), ...[-1, 1].map((q) => ellipsoid([q * r * 0.66, -r * 0.5, 0], [0.1, 0.13, 0.03], M3.rotZ(q * 30)))), M3.rotZ(turn), [x, y, 0.24]);
const coilOf = (x, y, w, m = 4) => union(0.012, ...Array.from({ length: m }, (_, i) => limb([[x - w, y + i * 0.095, 0.1, 0.05], [x - w * 0.5, y + i * 0.095 - 0.02, 0.24, 0.05], [x + w * 0.5, y + i * 0.095 - 0.02, 0.24, 0.05], [x + w, y + i * 0.095, 0.1, 0.05]])));
const reeds = (x, y, seed, h = 0.7, n = 8) => union(0.012, ...Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - 0.5) * 1.5, q = h * (0.75 + 0.4 * hash(seed, i)); return limb([[x + a * 0.12, y, 0.12, 0.028], [x + a * 0.3 * q, y + q * 0.6, 0.18, 0.045], [x + a * 0.62 * q, y + q * Math.cos(a * 0.6), 0.14, 0.008]]); }));
/** Waves and rock along the foot of the panel. */
const shore = (x0, x1, h, seed) => union(0.05, ...Array.from({ length: Math.round((x1 - x0) / 0.42) }, (_, i) => { const x = x0 + (i + 0.5) * 0.42, q = h * (0.6 + 0.8 * hash(seed, i)); return limb([[x - 0.3, 0.02, 0.1, 0.07], [x - 0.05, q, 0.2, 0.08], [x + 0.18, q * 0.75, 0.26, 0.06], [x + 0.34, 0.04, 0.2, 0.05]]); }));

/**
 * The high relief of the attic, "The founding of the fleet in Russia" (I. Terebenev, 1812), after a photograph of the whole length: 23 m by 2.1 m, full from
 * end to end. From the left: ships' sterns and people of the sea; a genius with a trumpet; Glory with the flag flies over the waves; tritons blow shells;
 * Neptune stands in his shell and holds out the trident to Peter; behind Peter Minerva; Russia with a crown sits under a laurel, Vulcan at her feet, Mercury at her side; a
 * river nymph with a shield; children carry a log; tritons work at the shipyard before the walls of the fortress; anchors, ropes, logs, a ship on the stocks.
 */
function fleet() {
  const up = (x, y, z = 0.3) => ({ at: [x, y, z], hint: [Math.sign(x), -0.4, 0.2], kind: 'grip' }), n = marks.length;
  const list = [
    { x: -9.42, y: 0.7, z: 0.08, s: 0.72, yaw: 40, pose: 'step', dress: 'half', hair: 'curls', girth: 3.2, seed: 21, up: [0, 0.95, 0.3], arms: both2({ at: [-0.1, 1.5, 0.4], hint: [-1, -0.4, 0], kind: 'grip' }, { at: [0.2, 1.4, 0.36], hint: [1, -0.4, 0] }), wings: 0.7, props: [cone([-0.02, 1.62, 0.3], [-0.35, 1.8, 0.95], 0.03, 0.12)] },
    // Neptune in his shell, Peter, Minerva
    { x: -2.75, y: 0.24, z: 0.16, s: 1.0, yaw: 52, pose: 'step', dress: 'nude', hair: 'long', beard: 0.15, cape: true, capeLow: 0.4, seed: 6, up: [0, 1, 0.16], head: { look: [0, 0, 1], jaw: 1 }, arms: both2({ at: [-0.2, 1.3, 0.5], hint: [-0.7, -0.7, 0], kind: 'grip' }, { at: [0.3, 1.0, 0.34], hint: [0.9, 0, -0.5], kind: 'grip' }), props: [staff([-0.24, 0.55, 0.34], [-0.2, 1.62, 0.62], { r: 0.026 }), ...[-0.13, 0, 0.13].map((d) => cone([-0.2, 1.6, 0.62 + d], [-0.2, 1.92, 0.68 + d], 0.026, 0.014)), cone([-0.2, 1.6, 0.47], [-0.2, 1.6, 0.77], 0.024, 0.024)] },
    { x: -1.24, y: 0.24, z: 0.16, s: 0.99, yaw: -38, pose: 'step', dress: 'armour', hair: 'laurel', cape: true, capeLow: 0.05, mantle: 'L', noFall: true, hem: 0.7, seed: 5, arms: both2({ at: [-0.3, 1.24, 0.46], hint: [-0.7, -0.7, 0], dir: [-0.2, 0.2, 1] }, { at: [0.24, 1.06, 0.24], hint: [0.9, -0.3, -0.3] }) },
    { x: -0.62, y: 0.24, z: 0.02, s: 0.97, yaw: -14, pose: 'stand', female: true, hair: 'helmet', mantle: 'L', seed: 4, arms: ARM.spear, props: [lance(-0.36, 1.86)] },
    // Vulcan by the arms, Russia on her rock, Mercury
    { x: 0.16, y: 0.2, z: 0.14, s: 0.86, yaw: 24, pose: 'sit', dress: 'half', hair: 'curls', beard: 0.13, seed: 8, up: [0, 0.94, 0.34], head: { look: [0.3, 0.1, 1], jaw: 1 }, arms: both2({ at: [-0.26, 0.86, 0.36], hint: [-0.9, -0.2, 0], kind: 'grip' }, { at: [0.3, 0.9, 0.36], hint: [0.9, -0.2, 0] }), props: [cone([-0.28, 0.4, 0.42], [-0.26, 1.0, 0.36], 0.028, 0.028), box([-0.28, 0.4, 0.42], [0.13, 0.07, 0.07], 0.01)] },
    { x: 1.28, y: 0.28, z: 0.12, s: 1.08, yaw: -10, pose: 'sit', female: true, hair: 'crown', mantle: 'L', hem: 0.06, seed: 2, head: { look: [-0.5, -0.05, 1] }, arms: both2({ at: [-0.44, 0.98, 0.2], hint: [-0.9, -0.3, 0], kind: 'grip' }, { at: [0.36, 0.92, 0.28], hint: [0.9, -0.3, 0] }), props: [limb([[-0.46, 0.1, 0.26, 0.075], [-0.46, 0.66, 0.22, 0.05], [-0.44, 1.04, 0.2, 0.028]])] },
    { x: 2.16, y: 0.16, z: 0.1, s: 0.98, yaw: -24, pose: 'step', dress: 'nude', hair: 'helmet', cape: true, capeLow: 0.5, seed: 7, head: { look: [-0.6, -0.1, 1] }, arms: both2({ at: [-0.24, 1.2, 0.34], hint: [-0.8, -0.6, 0] }, { at: [0.36, 1.06, 0.24], hint: [0.9, 0, -0.5], kind: 'grip' }), props: [staff([0.4, 0.62, 0.3], [0.44, 1.5, 0.22], { r: 0.02 }), ellipsoid([0.45, 1.46, 0.24], [0.12, 0.05, 0.03])] },
    // the nymph with the shield, two children at the reeds, one with a log
    { x: 3.35, y: 0.06, z: 0.22, s: 0.86, pose: 'lie', female: true, dress: 'half', hair: 'long', seed: 12, up: [0.4, 0.9, 0], head: { look: [0.7, 0.2, 0.6] }, arms: both2({ at: [0.3, 0.62, 0.42], hint: [-0.4, -0.8, 0.3] }, { at: [0.86, 1.02, 0.2], hint: [0.9, -0.3, 0.2], kind: 'grip' }), props: [move(disc3(0.3), M3.rotZ(0), [0.92, 1.28, 0.16])] },
    { x: 4.5, y: 0.32, z: 0.14, s: 0.62, yaw: 20, pose: 'stand', dress: 'nude', hair: 'curls', girth: 3.6, head: { size: 1.18 }, seed: 13, arms: ARM.breast },
    { x: 5.02, y: 0.28, z: 0.18, s: 0.6, yaw: 60, pose: 'step', dress: 'nude', hair: 'curls', girth: 3.6, head: { size: 1.18 }, seed: 14, up: [0, 0.94, 0.36], arms: ARM.give },
    { x: 5.4, y: 0.4, z: 0.06, s: 0.6, yaw: 60, pose: 'step', dress: 'nude', hair: 'curls', girth: 3.6, head: { size: 1.18 }, seed: 15, arms: both2(up(-0.2, 1.5), up(0.2, 1.5)) },
  ];
  const sea = [
    { x: -10.92, y: 0.6, s: 0.88, yaw: 14, female: true, hair: 'long', seed: 31, coil: -1, arms: both2({ at: [-0.05, 1.05, 0.3], hint: [-0.9, -0.5, 0] }, { at: [0.3, 1.0, 0.2], hint: [0.9, 0, -0.5] }), head: { look: [0.5, -0.2, 1] } },
    { x: -10.42, y: 0.62, z: 0.12, s: 0.9, yaw: 0, seed: 32, coil: 0.5, arms: both2({ at: [-0.36, 1.04, 0.1], hint: [-0.9, 0, -0.5] }, { at: [0.36, 1.04, 0.14], hint: [0.9, 0, -0.5] }), head: { look: [0.4, 0, 1] } },
    { x: -9.94, y: 0.6, s: 0.88, yaw: 24, seed: 33, coil: 1.15, arms: both2({ at: [-0.3, 1.04, 0.3], hint: [-0.8, -0.4, 0] }, { at: [0.28, 0.98, 0.3], hint: [0.9, 0, -0.5] }) },
    { x: -6.42, y: 0.66, s: 1.06, yaw: 6, seed: 34, coil: 1, beard: 0.08, up: [0.06, 1, 0], arms: both2({ at: [-0.4, 1.78, 0.2], hint: [-1, -0.5, 0.2], kind: 'grip' }, { at: [0.5, 1.0, 0.12], hint: [0.9, -0.2, -0.3] }), head: { look: [-0.6, 0.5, 0.7] }, props: [cone([-0.16, 1.72, 0.24], [-0.56, 1.95, 0.24], 0.035, 0.1), sphere([-0.6, 1.97, 0.24], 0.1)] },
    { x: -5.72, y: 0.78, z: 0.05, s: 0.92, yaw: 30, seed: 35, coil: 0.4, arms: both2({ at: [-0.1, 1.72, 0.3], hint: [-1, -0.5, 0.2], kind: 'grip' }, { at: [0.3, 1.74, 0.26], hint: [0.9, -0.2, -0.3], kind: 'grip' }), head: { look: [0.3, 0.4, 0.9] }, props: [ellipsoid([0.22, 1.86, 0.3], [0.2, 0.1, 0.09])] },
    { x: -5.12, y: 0.66, z: 0.26, s: 0.98, yaw: -8, seed: 36, coil: -0.9, beard: 0.15, hair: 'long', arms: both2({ at: [-0.3, 0.98, 0.26], hint: [-0.9, 0, -0.5] }, { at: [0.1, 1.24, 0.3], hint: [0.9, -0.5, 0] }) },
    { x: -4.38, y: 0.68, z: 0.2, s: 0.98, yaw: 34, seed: 37, coil: -0.8, beard: 0.14, arms: both2({ at: [-0.1, 1.16, 0.44], hint: [-0.7, -0.7, 0] }, { at: [0.2, 1.12, 0.46], hint: [0.9, -0.5, 0] }), head: { look: [0.2, -0.1, 1] } },
    { x: 5.95, y: 0.58, z: 0.22, s: 0.98, yaw: -10, seed: 38, coil: -1, beard: 0.12, arms: both2({ at: [0.1, 1.16, 0.3], hint: [-0.9, -0.5, 0] }, { at: [-0.1, 1.24, 0.3], hint: [0.9, -0.5, 0] }) },
    { x: 6.72, y: 0.6, z: 0.24, s: 1.06, yaw: 28, seed: 39, coil: 0.9, up: [-0.1, 1, 0.14], arms: both2({ at: [-0.4, 1.2, 0.3], hint: [-0.7, -0.7, 0], kind: 'grip' }, { at: [0.34, 1.0, 0.24], hint: [0.9, -0.2, 0], kind: 'grip' }), props: [limb([[0.2, 1.52, 0.02, 0.026], [0.3, 1.2, 0.2, 0.026], [0.36, 0.9, 0.26, 0.026], [0.42, 0.5, 0.2, 0.026]])] },
    { x: 7.42, y: 0.56, z: 0.12, s: 0.94, yaw: 10, seed: 40, coil: 1.1, fin: 2, arms: both2({ at: [-0.3, 1.0, 0.24], hint: [-0.8, -0.3, 0] }, { at: [0.4, 0.98, 0.2], hint: [0.9, -0.2, 0] }), head: { look: [-0.4, 0, 1] } },
  ];
  const figures = [...list.map(place), ...sea.map(merman)];
  // Glory with the flag over the sea: she flies to the left, her feet trail to the right
  const k = 0.5, at = [-7.75, 0.98, 0.12], w = (p) => V.add(V.mul(p, k), at), m0 = marks.length, F = flyer({ hips: w([0, 0, 0]), tilt: 62, S: 1.02, turn: 20, seed: 16, look: [-1, 0.05, 0.4], el: [w([-1.3, 0.5, 0.4]), w([-0.9, 0.1, 0.6])], hands: [w([-1.8, 0.75, 0.5]), w([-1.4, -0.2, 0.7])], knees: [w([0.95, -0.3, 0.3]), w([0.9, -0.55, 0.4])], feet: [w([1.75, -0.75, 0.2]), w([1.7, -1.05, 0.3])] });
  const flyerAll = pressed(union(0.015, F.f, pinned(arched({ len: 0.85, wide: 0.42 }), V.add(F.neck, [0.12, 0.08, -0.06]), [-0.86, 0.5, 0], [0.5, 0.86, 0], 1.0), bundle([w([-0.5, 0.15, 0.6]), w([0, -0.15, 0.6]), w([0.6, -0.1, 0.5]), w([1.2, -0.2, 0.36]), w([1.8, -0.25, 0.26])].map((p) => [...p, 0.13]), 4, 0.05, 6)), 0.7, m0);
  const flagPole = staff([-8.15, 0.3, 0.32], [-8.92, 2.02, 0.2], { r: 0.026 }), flag = hanging([[-8.9, 1.98, 0.22], [-8.76, 1.66, 0.24], [-8.62, 1.34, 0.26]], [[-9.2, 2.02, 0.2], [-9.14, 1.72, 0.24], [-8.98, 1.36, 0.2]], { n: 4, amp: 0.05, seed: 2, thick: 0.05 });
  // the shell of Neptune with its scroll, the mantle that blows round him in a ring
  const shell = union(0.03, ...Array.from({ length: 6 }, (_, i) => { const u = i / 5; return limb([[-3.95 + 0.16 * u, 1.3 - 0.75 * u, 0.12, 0.05], [-3.72 + 0.3 * u, 0.55 - 0.12 * u, 0.3, 0.07], [-3.1, 0.2 + 0.1 * u, 0.36, 0.07], [-2.2, 0.16 + 0.12 * u, 0.34, 0.06]]); }), torus([-2.0, 0.44, 0.2], 0.2, 0.07, M3.rotX(90)), torus([-1.98, 0.43, 0.24], 0.09, 0.05, M3.rotX(90)));
  const sail = bundle([[-2.72, 1.68, 0.1, 0.05], [-3.0, 1.95, 0.08, 0.08], [-3.4, 1.86, 0.08, 0.1], [-3.56, 1.5, 0.1, 0.12], [-3.36, 1.1, 0.14, 0.13], [-3.02, 0.92, 0.2, 0.1]], 4, 0.045, 11);
  // the laurel, Russia's rock, the horn of plenty, sacks and casks
  const tree = union(0.02, limb([[1.95, 0.3, 0.0, 0.07], [1.9, 1.1, -0.02, 0.05], [1.65, 1.7, 0, 0.04], [1.2, 1.95, 0, 0.025]]), limb([[1.88, 1.2, 0, 0.04], [2.3, 1.78, 0, 0.03], [2.8, 1.92, 0, 0.02]]), ...Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = i * 2.4; return ellipsoid([0.75 + 2.25 * t + 0.1 * Math.cos(a), 1.86 + 0.16 * Math.sin(a) - 0.1 * (2 * t - 1) ** 2, 0.03], [0.12, 0.045, 0.04], M3.rotZ(a / D)); }));
  const plenty = union(0.02, limb([[1.62, 0.95, 0.42, 0.03], [1.86, 0.75, 0.46, 0.08], [1.8, 0.5, 0.48, 0.13]]), ...Array.from({ length: 9 }, (_, i) => sphere([1.72 + 0.12 * Math.cos(i * 1.4), 0.3 + 0.1 * Math.sin(i * 1.4), 0.46], 0.055)));
  const goods = union(0.03, ellipsoid([2.72, 0.42, 0.24], [0.24, 0.26, 0.2]), ellipsoid([2.55, 0.26, 0.34], [0.2, 0.18, 0.16]), cone([3.02, 0.1, 0.4], [3.02, 0.4, 0.4], 0.14, 0.15), torus([3.02, 0.38, 0.4], 0.15, 0.025));
  // the yard: the walls of the fortress with watch-boxes, houses behind in low relief, the crane, the ship on the stocks, logs, ropes and anchors
  const wall = union(0.01, ...[[2.85, 4.3, 1.28], [4.3, 8.1, 1.4], [8.1, 9.2, 1.28]].map(([a, b, y]) => box([(a + b) / 2, y - 0.2, -0.01], [(b - a) / 2, 0.24, 0.05], 0.005)), ...[[2.85, 4.3, 1.28], [4.3, 8.1, 1.4], [8.1, 9.2, 1.28]].map(([a, b, y]) => box([(a + b) / 2, y + 0.03, 0.02], [(b - a) / 2, 0.025, 0.055], 0.005)), ...[2.9, 4.3, 8.0, 8.4, 9.15].map((x) => union(0.01, cone([x, 1.3, 0.05], [x, 1.52, 0.05], 0.06, 0.06), sphere([x, 1.54, 0.05], 0.065))), box([6.4, 1.62, -0.01], [1.15, 0.2, 0.04], 0.005), box([5.6, 1.66, 0], [0.3, 0.12, 0.05], 0.005), ellipsoid([6.85, 1.82, 0], [0.18, 0.16, 0.05]), ellipsoid([4.9, 1.5, 0], [0.2, 0.12, 0.05]), cone([7.4, 1.45, 0], [7.4, 1.95, 0], 0.16, 0.02));
  const crane = union(0.012, box([5.92, 1.2, 0.05], [0.05, 0.85, 0.05], 0.008), box([5.72, 1.93, 0.1], [0.72, 0.05, 0.045], 0.008, M3.rotZ(-14)), box([5.12, 2.02, 0.12], [0.16, 0.1, 0.07], 0.01), cone([6.3, 1.78, 0.1], [6.72, 1.32, 0.12], 0.016, 0.016));
  const flagR = hanging([[7.42, 1.98, 0.03], [7.42, 1.86, 0.05], [7.42, 1.74, 0.05]], [[8.0, 2.0, 0.04], [8.04, 1.88, 0.06], [8.0, 1.76, 0.05]], { n: 3, amp: 0.03, seed: 9, thick: 0.035 });
  const stocks = union(0.015, stern(10.52, 1.06, 0.92, 0.92), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => cone([10.52 + i * 0.17, 0.5, 0.16], [10.52 + i * 0.15, 1.2, 0.18], 0.04, 0.045)), box([9.72, 1.4, 0.05], [0.045, 0.7, 0.05], 0.008), box([11.3, 1.2, 0.08], [0.05, 0.9, 0.06], 0.008), ...[0.5, 0.8, 1.1, 1.4, 1.7].map((y) => box([11.42, y, 0.02], [0.14, 0.03, 0.05], 0.006)));
  const logs = union(0.014, ...[0, 1].flatMap((r) => Array.from({ length: 12 - r }, (_, i) => cone([8.85 + r * 0.1 + i * 0.2, 0.2 + r * 0.17, -0.02], [8.85 + r * 0.1 + i * 0.2, 0.2 + r * 0.17, 0.42 - r * 0.06], 0.092, 0.092))), box([10.0, 0.08, 0.2], [1.3, 0.05, 0.22], 0.02));
  const planks = union(0.008, ...Array.from({ length: 9 }, (_, i) => box([8.02 + i * 0.09, 0.44, 0.06], [0.04, 0.22, 0.04], 0.008)));
  const extra = [flagPole, flag, stern(-10.96, 0.95, 0.72, 0.8), stern(-10.12, 0.98, 0.7, 0.76), mast(-11.2, 1.5, 2.12), mast(-10.3, 1.5, 2.12), mast(-9.7, 1.4, 2.1), shell, sail, tree, plenty, goods, wall, crane, flagR, stocks, logs, planks, anchor(9.35, 0.72, 0.42, -52), anchor(10.35, 0.78, 0.46, 128), coilOf(9.75, 0.62, 0.3), coilOf(10.75, 0.6, 0.28), reeds(3.05, 0.35, 3, 0.75, 6), reeds(4.2, 0.12, 4, 0.8), reeds(4.75, 0.05, 5, 0.6), flat(box([1.25, 0.3, 0.05], [0.7, 0.26, 0.4], 0.08)), box([-0.95, 0.16, 0.16], [0.75, 0.06, 0.24], 0.02), box([-0.95, 0.06, 0.14], [0.62, 0.05, 0.2], 0.02), targe([0.62, 0.36, 0.44], 0.22), shore(-11.5, 11.4, 0.12, 6), shore(-11.5, -3.9, 0.2, 8), shore(2.6, 8.7, 0.17, 9)];
  const all = intersect(union(0.008, ...figures, flyerAll, ...extra), fleetBox);
  return proud(all);
}
/** Nothing leaves the panel. */
const fleetBox = (() => { const f = box([0, 1.08, 0.2], [11.55, 1.08, 1.4], 0.01); return f; })();
/** A round shield with an anchor on it, its face to the viewer. */
const disc3 = (r) => union(0.006, scale(ellipsoid([0, 0, 0], [1, 1, 0.16]), r), torus([0, 0, 0.02], r, 0.03, M3.rotX(90)), cone([0, -r * 0.6, 0.06], [0, r * 0.55, 0.06], 0.022, 0.02), cone([-r * 0.45, r * 0.3, 0.05], [r * 0.45, r * 0.3, 0.05], 0.018, 0.018));
void [ellipsoid, scale, noise3, hash, waves, beard, longHair, flipX, torus, V, D];
