/**
 * The sculpture of the Admiralty tower (F. Shchedrin, S. Pimenov, V. Demut-Malinovsky, A. Anisimov, 1812; the 28 over the colonnade cast anew):
 * the heroes who sit on the corners of the lower cube, five of the statues over the upper colonnade, the flying Glories over the arch.
 * Metres of the original. Cream stone below, painted white above.
 */
import { marks } from '../../chariots/lib/keep.js';
import { settle, crop, limb, ellipsoid, union, add, intersect, side, move, scale, lathe, slab, staff, cone, box, torus, sphere, roll, hanging, V, M3, D, hash, noise3, flipX, crested, laurel, waves, beard } from '../lib/roof.js';
import { saint, longHair, hood } from '../lib/saint.js';
import { ARM, lance, targe, heap, both2, scene } from './pediments.js';
import { pinned, raised } from '../../chariots/lib/lady.js';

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
/**
 * A Glory of the gate, after a close photograph: she flies to the viewer's left with her breast to us and her face in profile, blowing a long
 * straight trumpet; the wreath is in the other hand, thrown up; both wings stand up behind her; the mantle is wound about the hips in a
 * thick roll, comes over the arm and flies out behind; the bare legs are crossed at the shin. The other Glory is her mirror image.
 */
function glory() {
  const h = 4.1, S = h / 1.87, tilt = 48, deep = 0.62, R = M3.rotZ(tilt), out = (p) => M3.apply(R, p), into = (d) => V.norm(M3.apply(M3.rotZ(-tilt), d));
  const blow = into([-1, 0.03, 0.12]), mouth = [-0.075, 1.585, 0.1], grip = V.mad(mouth, blow, 0.37);
  const marked = marks.length;
  const g = saint({
    pose: 'stand', female: true, dress: 'half', mantle: 'none', hair: 'waves', seed: 4, low: 0.42, up: [0, 1, 0.02], head: { look: [blow[0] * 0.92, blow[1] * 0.4, 0.42] },
    legs: { L: { knee: [0.16, 0.5, 0.12], ankle: [0.02, 0.13, 0.06], front: [0.3, 0.1, 1], toe: [0.05, -0.8, 0.6] }, R: { knee: [-0.05, 0.47, 0.2], ankle: [0.09, 0.05, 0.16], front: [0, 0.1, 1], toe: [0.1, -0.8, 0.6] } },
    arms: { R: { at: [grip[0], grip[1] - 0.02, grip[2]], el: [-0.47, 1.46, 0.12], hint: [-1, -0.4, 0], dir: [0.2, 0.9, 0.3], back: [-0.8, 0.2, -0.5], kind: 'grip' }, L: { at: [0.58, 1.34, 0.16], el: [0.37, 1.16, 0.08], hint: [0.3, -1, 0], dir: [0.6, 0.7, 0.1], back: [0.6, -0.7, 0], kind: 'grip' } },
  });
  const H = (pts, r, n = 40) => roll(pts.map((p) => [p[0], p[1], p[2], (p[3] || 1) * r]), r, n);
  // the mantle: five rolls side by side, over the right arm, round the hips and out behind
  const mantle = union(0.018, ...[-2, -1, 0, 1, 2].map((i) => { const u = i * 0.052, v = i * 0.03; return H([[-0.42 + u * 0.3, 1.3 - v, 0.08, 0.6], [-0.38 + u * 0.7, 1.02 + u * 0.4, 0.16], [-0.27 + u * 0.3, 0.77 + u * 1.2, 0.2, 1.1], [-0.02 + u * 0.2, 0.79 + u * 1.3, 0.24, 1.2], [0.19 + u * 0.4, 0.9 + u * 1.2, 0.17 - Math.abs(v), 1.1], [0.38 + u * 0.7, 0.89 + u * 1.1, 0.02], [0.6 + u * 0.9, 0.74 + u * 1.1, -0.02 + 0.03 * (i % 2), 1.1], [0.76 + u, 0.55 + u, 0.02, 1.1], [0.9 + u * 0.5, 0.5 + u * 1.2 + 0.05 * (i % 2), 0.03, 0.9], [0.9 + u * 0.8, 0.36 + u, 0.05, 0.7]], 0.046, 80); }));
  const wreath = (() => { const c = [0.62, 1.42, 0.2]; return union(0.005, torus(c, 0.115, 0.026, M3.fromAxes(...(() => { const n = V.norm([0.3, 0.1, 1]), u = V.norm(V.cross([0, 1, 0], n)); return [u, n, V.cross(u, n)]; })())), ...Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return ellipsoid([c[0] + Math.cos(a) * 0.12, c[1] + Math.sin(a) * 0.12, c[2] - 0.03 * Math.cos(a) + 0.01 * (i % 2)], [0.04, 0.022, 0.024], M3.rotZ(a / D + 60)); })); })();
  const f = move(scale(union(0.012, g.f, mantle, wreath), S), R), P = (p) => V.mul(out(p), S);
  const a = P(mouth), b = V.add(a, [-0.78 * S, 0.03 * S, 0.1 * S]), m = V.lerp(a, b, 0.72), ax = V.norm(V.sub(b, a)), wing = raised({ len: 1.0, thick: 0.03 });
  const all = union(0.012, f, cone(a, m, 0.028, 0.05), cone(m, b, 0.05, 0.14), torus(b, 0.15, 0.03, (() => { const u = V.norm(V.cross([0, 1, 0], ax)); return M3.fromAxes(u, ax, V.cross(u, ax)); })()),
    pinned(wing, P([0.12, 1.42, -0.1]), [0.8, 0.6, -0.04], [0.5, -0.8, 0], S * 1.02), pinned(wing, V.add(P([-0.02, 1.44, -0.13]), [0, 0, -0.08]), [0.05, 1, -0.05], [0.95, 0.1, 0], S * 0.85));
  // her head keeps its share of the triangles where it comes to be
  for (const m of marks.slice(marked)) { const q = V.sub(P(m.c), P([0, 1, 0])); m.c = [q[0], q[1], q[2] * deep]; m.r *= S; }
  const c = P([0, 1, 0]), F = (x, y, z) => all(x + c[0], y + c[1], z / deep) * deep, q = all.b;
  F.b = [q[0] - c[0], q[1] - c[1], q[2] * deep, q[3] - c[0], q[4] - c[1], q[5] * deep]; F.slack = all.slack || 0;
  return F;
}
/**
 * The high relief of the attic, "The founding of the fleet" (I. Terebenev, 1812), 2.4 m high: under a laurel sits Russia with the club of Hercules and
 * the horn of plenty, Mercury touches it, Vulcan sits by the arms; to the left Minerva stands behind Peter, to whom Neptune hands the trident; a
 * Glory with the flag flies over the sea, tritons build and rig the ships. In plaster and white.
 */
function fleet() {
  const list = [
    { x: 1.15, y: 0.5, s: 1.22, yaw: -8, pose: 'sit', female: true, hair: 'crown', mantle: 'L', hem: 0.06, seed: 2, head: { look: [-0.4, -0.05, 1] }, arms: both2({ at: [-0.42, 0.98, 0.2], hint: [-0.9, -0.3, 0], kind: 'grip' }, { at: [0.36, 1.0, 0.28], hint: [0.9, -0.3, 0] }), props: [limb([[-0.44, 0.2, 0.26, 0.075], [-0.44, 0.7, 0.22, 0.05], [-0.42, 1.05, 0.2, 0.028]]), limb([[0.3, 0.86, 0.3, 0.03], [0.44, 0.96, 0.3, 0.06], [0.56, 1.12, 0.28, 0.1], [0.6, 1.28, 0.26, 0.14]]), ...[0, 1, 2, 3, 4].map((i) => sphere([0.6 + 0.08 * Math.cos(i * 1.3), 1.38, 0.26 + 0.08 * Math.sin(i * 1.3)], 0.055))] },
    { x: -0.15, z: -0.12, s: 1.27, yaw: -20, pose: 'stand', female: true, dress: 'robe', hair: 'helmet', mantle: 'L', seed: 4, arms: ARM.spear, props: [lance(-0.36, 1.9)] },
    { x: -1.2, z: 0.12, s: 1.3, yaw: -46, pose: 'step', dress: 'armour', hair: 'laurel', cape: true, capeLow: 0.05, seed: 5, arms: both2({ at: [-0.2, 1.3, 0.5], hint: [-0.7, -0.7, 0], dir: [0, 0.2, 1] }, { at: [0.3, 1.0, 0.14], hint: [0.9, 0, -0.5] }) },
    { x: -2.65, z: 0.12, s: 1.3, yaw: 46, pose: 'step', dress: 'half', hair: 'crown', beard: 0.15, mantle: 'L', noFall: true, seed: 6, head: { look: [0, 0, 1], jaw: 1 }, arms: both2({ at: [-0.26, 1.3, 0.42], hint: [-0.8, -0.7, 0], dir: [0, 0.3, 1], kind: 'grip' }, { at: [0.34, 1.0, 0.1], hint: [0.9, 0, -0.5] }), props: [staff([-0.28, 0.1, 0.5], [-0.26, 1.82, 0.42], { r: 0.022 }), ...[-0.09, 0, 0.09].map((d) => cone([-0.26 + d, 1.68, 0.42], [-0.26 + d, 1.92, 0.42], 0.018, 0.01)), box([-0.26, 1.68, 0.42], [0.1, 0.015, 0.015])] },
    { x: 2.55, z: 0.15, s: 1.3, yaw: -50, pose: 'step', dress: 'nude', hair: 'helmet', cape: true, seed: 7, up: [0, 0.96, 0.28], arms: both2({ at: [-0.2, 1.34, 0.5], hint: [-0.7, -0.7, 0] }, { at: [0.3, 1.0, 0.2], hint: [0.9, 0, -0.5], kind: 'grip' }), props: [staff([0.3, 0.7, 0.26], [0.32, 1.5, 0.12], { r: 0.018 })] },
    { x: 4.0, z: 0.1, s: 1.3, yaw: -30, pose: 'sit', dress: 'half', hair: 'curls', beard: 0.13, seed: 8, head: { look: [0.2, -0.1, 1], jaw: 1 }, arms: both2({ at: [-0.3, 0.86, 0.36], hint: [-0.9, -0.2, 0], kind: 'grip' }, { at: [0.34, 0.95, 0.3], hint: [0.9, -0.2, 0] }), props: [targe([0.52, 0.5, 0.36], 0.34), cone([-0.3, 0.1, 0.4], [-0.3, 0.9, 0.36], 0.025, 0.025), box([-0.3, 0.12, 0.4], [0.12, 0.06, 0.06], 0.01), box([-0.05, 0.3, -0.05], [0.3, 0.3, 0.22], 0.03)] },
    { x: 5.6, z: 0.1, s: 1.28, yaw: 40, pose: 'step', dress: 'nude', hair: 'curls', seed: 9, up: [0, 0.95, 0.3], arms: both2({ at: [-0.16, 1.5, 0.3], hint: [-1, -0.4, 0] }, { at: [0.24, 1.46, 0.3], hint: [1, -0.4, 0] }), props: [cone([-0.7, 1.66, 0.1], [0.9, 1.34, 0.32], 0.07, 0.09)] },
    { x: 6.9, z: 0.12, s: 1.25, yaw: -36, flip: true, pose: 'bow', dress: 'half', hair: 'curls', seed: 11, up: [0, 0.75, 0.66], arms: ARM.give, props: [box([0, 0.5, 0.6], [0.28, 0.24, 0.2], 0.03)] },
    { x: -5.0, z: 0.14, s: 1.25, yaw: -30, pose: 'kneel', dress: 'half', hair: 'curls', beard: 0.08, seed: 12, up: [0, 0.9, 0.42], arms: both2({ at: [-0.2, 1.5, 0.4], hint: [-0.9, -0.4, 0], kind: 'grip' }, { at: [0.16, 0.9, 0.5], hint: [0.9, -0.4, 0] }), props: [cone([-0.2, 1.3, 0.4], [-0.2, 1.66, 0.36], 0.02, 0.02), box([-0.2, 1.66, 0.36], [0.1, 0.05, 0.05], 0.01)] },
    { x: -7.4, z: 0.12, s: 1.25, yaw: 44, pose: 'bow', dress: 'nude', hair: 'curls', seed: 13, up: [0, 0.7, 0.7], arms: ARM.give },
  ];
  const heads = marks.length, wing = at3(scale(glory(), 0.36), [-4.1, 1.93, -0.1]);
  marks.length = heads;
  // the hull on the stocks with its mast and shrouds, the laurel over Russia, rope and rocks
  const hull = add(ellipsoid([-6.3, 1.0, 0], [1.15, 0.55, 0.42]), []), ship = union(0.02, intersect(hull, side([0, 1.08, 0], [0, 1, 0])), box([-6.3, 1.08, 0], [1.1, 0.05, 0.36], 0.02), cone([-6.3, 1.0, 0], [-6.3, 2.55, 0], 0.05, 0.03), cone([-6.95, 1.9, 0.05], [-5.65, 1.9, 0.05], 0.03, 0.03), ...[-1, 1].map((q) => cone([-6.3 + q * 0.8, 1.1, 0.1], [-6.3, 2.4, 0.02], 0.025, 0.02)));
  const tree = union(0.02, limb([[1.75, 0.5, -0.3, 0.1], [1.65, 1.5, -0.3, 0.07], [1.3, 2.3, -0.25, 0.05], [0.7, 2.55, -0.2, 0.03]]), ...Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = i * 2.4; return ellipsoid([1.9 - 1.6 * t + 0.16 * Math.cos(a), 2.35 + 0.2 * Math.sin(a) * (1 - t * 0.4), -0.2], [0.15, 0.06, 0.07], M3.rotZ(a / D)); }));
  return scene({ list, extra: [wing, ship, tree, box([1.1, 0.4, -0.05], [0.8, 0.22, 0.4], 0.08), heap(6.9, 8.0, 0.5, 5), heap(-7.2, -8.0, 0.5, 6), staff([-3.55, 1.25, 0.1], [-3.0, 2.5, 0.1], { r: 0.02 }), hanging([[-3.05, 2.45, 0.1], [-3.15, 2.15, 0.12], [-3.3, 1.8, 0.12]], [[-2.3, 2.5, 0.12], [-2.3, 2.2, 0.16], [-2.4, 1.95, 0.14]], { n: 4, amp: 0.05, seed: 2, thick: 0.05 })] }, 8.05);
}
const at3 = (f, p) => move(f, M3.rotY(0), p);
void [ellipsoid, scale, noise3, hash, waves, beard, longHair, flipX, torus, V, D];
