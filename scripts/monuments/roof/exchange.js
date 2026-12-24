/**
 * The two groups on the attics of the Exchange (S. Sukhanov's workshop after F. Shchedrin and others, 1808-1810), Pudost stone, in metres.
 *   neptune     east, after two frontal photographs: the crowned god sits on a shell with one arm out over the waters, the trident in the other hand;
 *               two sea horses at each knee; at the left a river goddess leans on a rudder, at the right an old river god on a horn of plenty
 *   navigation  west: Navigation with a rudder and Mercury between two rivers; no close photograph was at hand, composed after the description
 * One pixel of the photograph is 0.018 m: the window behind is 20 m wide, the whole group 16 m.
 */
import { union, add, intersect, move, scale, box, ellipsoid, limb, cone, sphere, lathe, side, torus, staff, hanging, roll, crownOf, crop, flipX, V, M3, D, hash } from '../lib/roof.js';
import { saint, longHair } from '../lib/saint.js';
import { steed, brush, forelock } from '../../chariots/lib/steed.js';
import { marks } from '../../chariots/lib/keep.js';

export async function build({ part = 'neptune' } = {}) { return { neptune, navigation, bust: () => bust() }[part](); }
const S = 3.4, both2 = (R, L) => ({ R, L }), at = (f, p, R = null) => move(f, R || M3.rotY(0), p);
/** The heads that `make` marks go with what is done to the figure afterwards: they keep their share of the triangles. */
const carry = (make, to, s = 1) => { const n = marks.length, f = make(); for (const m of marks.slice(n)) { m.c = to(m.c); m.r *= s; } return f; };
const figure = (o, p, yaw = 0, s = S) => move(scale(carry(() => saint(o).f, (c) => V.add(M3.apply(M3.rotY(yaw), V.mul(c, s)), p), s), s), M3.rotY(yaw), p);
const mirrored = (make) => flipX(carry(make, (c) => [-c[0], c[1], c[2]]));
const GROUND = Object.assign((x, y) => -y, { b: [-30, 0, -9, 30, 30, 9], slack: 0 });

/** The fore part of a sea horse that rises from the waves: chest, neck, head, a ridged mane. Its nose along +z. */
function bust({ turn = 10, head = 40, neck = 22, arch = 20, pitch = 10 } = {}) {
  const a = steed({ h: 3.0, build: { base: 'parade', neckThick: 1.4, neckLen: 1.0, crest: 0.05, barrel: 1.2, chest: 1.1, head: 1.18 }, muscle: 0.8, wide: [0.03, 0.2], pose: { base: 'prance', pitch, arch, neck, head, turn, drop: 0.05, FL: [70, 0, null], FR: [60, 0, null] } });
  return union(0.004, add(a.body, [[brush(a.h), 0.012], [forelock(a.h), 0.01]]));
}

/** Water that breaks over the edge of the plinth. */
const waves = (x0, x1, z, seed, h = 0.32) => union(0.12, ...Array.from({ length: Math.round((x1 - x0) / 0.55) }, (_, i) => { const x = x0 + i * 0.55 + 0.2 * hash(seed, i); return limb([[x - 0.45, 0.1, z, 0.1], [x - 0.15, 0.2 + h * hash(seed, i, 1), z + 0.16, 0.16], [x + 0.25, 0.22 + h * 0.8 * hash(seed, i, 2), z + 0.1, 0.13], [x + 0.55, 0.1, z - 0.05, 0.08]]); }));
/** A horn of plenty that stands on its tip, fruit heaped in its mouth. */
const horn = () => union(0.02, limb([[-0.5, 0.35, 0.1, 0.12], [-0.18, 0.2, 0.05, 0.2], [0.12, 0.6, 0, 0.3], [0.2, 1.15, 0, 0.42]]), torus([0.22, 1.5, 0], 0.46, 0.09), torus([0.16, 0.95, 0], 0.37, 0.05), ...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = 0.4 * Math.sqrt(i / 16); return sphere([0.22 + r * Math.cos(a), 1.7 + 0.2 * (1 - i / 16), r * Math.sin(a)], 0.15); }));
/** A steering oar with a volute at its head. */
const rudder = (h = 3.9) => union(0.02, limb([[0, 0.1, 0, 0.12], [0, h * 0.55, 0, 0.12], [0.03, h * 0.92, 0, 0.1]]), box([0.12, h * 0.3, 0], [0.34, h * 0.29, 0.08], 0.05), torus([-0.07, h * 0.93, 0], 0.15, 0.075, M3.rotX(90)));

/** Broader than the anatomy allows: the figure drawn out sideways and in depth. (The field stays a lower bound of the distance while both are over 1.) */
const wide = (f, kx, kz = 1) => Object.assign((x, y, z) => f(x / kx, y, z / kz), { b: [f.b[0] * kx, f.b[1], f.b[2] * kz, f.b[3] * kx, f.b[4], f.b[5] * kz], slack: f.slack });
const crowned = union(0.006, longHair(), torus([0, 0.085, -0.012], 0.1, 0.018), ...Array.from({ length: 9 }, (_, i) => { const a = i * 40 * D; return cone([0.1 * Math.sin(a), 0.08, 0.1 * Math.cos(a) - 0.012], [0.115 * Math.sin(a), 0.165, 0.115 * Math.cos(a) - 0.012], 0.024, 0.01); }));
/** The god: measured on the photograph taken straight at him he sits 5 m high from his feet to the crown, his shoulders with the mantle 2.9 m wide, half as large again as the rivers. */
function neptune() {
  const god = wide(figure({
    pose: 'sit', dress: 'half', mantle: 'none', noFall: true, hair: crowned, beard: 0.2, seed: 5, low: 0.66, girth: 4.2, at: [0, 0.76, -0.1], up: [-0.02, 1, 0.03], head: { look: [-0.42, -0.08, 1], jaw: 1, size: 1.12 },
    legs: { L: { knee: [0.22, 0.68, 0.36], ankle: [0.3, 0.1, 0.44], front: [0.4, 0, 1] }, R: { knee: [-0.2, 0.7, 0.36], ankle: [-0.17, 0.1, 0.28], front: [-0.2, 0, 1] } },
    arms: both2({ at: [-0.7, 1.3, 0.2], hint: [-0.2, -1, 0], dir: [-1, 0.04, 0.1], back: [0, 1, 0.1] }, { at: [0.28, 1.86, 0.12], el: [0.33, 1.54, 0.02], hint: [1, -0.2, 0], dir: [-0.05, 1, 0.1], back: [0.8, 0, -0.4], kind: 'grip' }),
    props: [
      // the mantle: over the right arm in a long fall to the seat, and from the raised arm down behind the other side
      hanging([[-0.42, 1.36, 0.06], [-0.33, 1.4, 0.1], [-0.24, 1.42, 0.06]], [[-0.4, 0.76, 0.04], [-0.31, 0.68, 0.1], [-0.22, 0.7, 0.06]], { n: 4, amp: 0.05, seed: 3, thick: 0.055, mid: [[-0.42, 1.08, 0.08], [-0.32, 1.06, 0.13], [-0.23, 1.06, 0.08]] }),
      hanging([[-0.42, 1.36, -0.06], [-0.3, 1.42, -0.08], [-0.16, 1.44, -0.1]], [[-0.4, 0.8, -0.12], [-0.3, 0.72, -0.14], [-0.18, 0.7, -0.16]], { n: 4, amp: 0.045, seed: 4, thick: 0.05 }),
      hanging([[0.36, 1.62, 0.04], [0.28, 1.46, -0.02], [0.2, 1.42, -0.06]], [[0.42, 0.84, -0.04], [0.33, 0.76, -0.08], [0.22, 0.74, -0.14]], { n: 4, amp: 0.05, seed: 6, thick: 0.05, mid: [[0.38, 1.24, 0.0], [0.3, 1.12, -0.03], [0.2, 1.1, -0.1]] }),
      hanging([[-0.14, 1.42, -0.12], [0, 1.46, -0.14], [0.14, 1.42, -0.12]], [[-0.3, 0.6, -0.3], [0, 0.55, -0.34], [0.3, 0.6, -0.3]], { n: 6, amp: 0.04, seed: 8, thick: 0.05 }),
      limb([[-0.13, 0.78, 0.2, 0.05], [-0.1, 0.45, 0.4, 0.05], [-0.08, 0.14, 0.34, 0.03]]), limb([[-0.05, 0.8, 0.22, 0.045], [-0.02, 0.5, 0.36, 0.05], [-0.01, 0.12, 0.3, 0.03]]),
    ],
  }, [-0.05, 0.62, 0], 0, S * 0.98), 1.24, 1.1);
  // the trident: a thin shaft of iron that goes on far over the hand, a small light head with three barbed points
  const hx = 1.12, G = [hx, 7.9, 0.5], F = [hx - 0.1, 2.2, 0.75], prong = (d) => union(0.004, limb([[G[0], 7.86, G[2], 0.05], [G[0] + d * 0.75, 7.9, G[2], 0.05], [G[0] + d, 8.15, G[2], 0.05], [G[0] + d * 1.12, 8.72 + (d ? 0 : 0.1), G[2], 0.035]]), cone([G[0] + d * 1.1, 8.6 + (d ? 0 : 0.1), G[2]], [G[0] + d * 1.17, 8.95 + (d ? 0 : 0.1), G[2]], 0.1, 0.02)), trident = union(0.01, cone(F, G, 0.075, 0.065), prong(-0.36), prong(0), prong(0.36));
  // the great shell he rides on: its fan stands up behind his hips on both sides; the rock under his feet
  const shell = union(0.03, ...Array.from({ length: 13 }, (_, i) => { const a = (-102 + i * 17) * D; return limb([[-0.05, 1.3, -0.4, 0.25], [-0.05 + Math.sin(a) * 1.4, 1.55 + Math.cos(a) * 1.2, -0.72, 0.26], [-0.05 + Math.sin(a) * 2.6, 1.6 + Math.cos(a) * 2.2, -0.55, 0.22]]); }), box([0, 1.2, -0.45], [1.15, 1.2, 0.6], 0.2)), rock = union(0.15, box([0, 0.42, 0.75], [1.45, 0.3, 0.6], 0.15), ellipsoid([-0.9, 0.5, 0.9], [0.5, 0.28, 0.4]), ellipsoid([0.95, 0.5, 1.1], [0.55, 0.26, 0.4]));
  const H = (o, x, y, z, yaw, s = 0.86, flip = false) => intersect(at(move(scale(carry(() => (flip ? mirrored(() => bust(o)) : bust(o)), (c) => V.add(M3.apply(M3.rotY(yaw), V.mul(c, s)), [x, y, z]), s), s), M3.rotY(yaw), [0, 0, 0]), [x, y, z]), side([0, 0.2, 0], [0, -1, 0]));
  const horses = [H({ turn: 6, head: 44 }, -1.35, -0.75, -0.15, -80), H({ turn: 8, head: 52, neck: 10 }, -1.05, -1.3, 0.2, -24, 0.9), H({ turn: 6, head: 44 }, 0.75, -0.95, 0.35, 74, 0.9, true), H({ turn: 10, head: 10, neck: 40 }, 1.35, -0.35, -0.55, 66, 0.86, true)];
  return intersect(union(0.02, god, trident, shell, rock, ...horses, goddess(), old(), waves(-4.6, 4.4, 1.15, 3), waves(-4.4, 4.2, 0.7, 9, 0.2), box([0, 0.12, 0.05], [4.75, 0.16, 1.35], 0.05), box([0, 0.0, 0], [8.0, 0.08, 1.2], 0.03)), GROUND);
}
/** The river at the viewer's left: her legs stretched out to the left, bare to the hips, her head in profile to the god, both hands on the rudder. */
function goddess() {
  return union(0.02, figure({
    pose: 'lie', female: true, dress: 'half', mantle: 'none', noFall: true, hair: 'waves', seed: 11, up: [0.1, 1, 0], low: 0.55, head: { look: [0.95, 0.12, 0.35] }, turn: 0,
    arms: both2({ at: [0.32, 0.6, 0.34], hint: [-0.2, -1, 0.4], dir: [1, 0.1, 0.1], back: [0, 0.6, 0.8] }, { at: [0.46, 1.0, 0.14], hint: [0.7, -0.8, 0], dir: [0.1, 1, 0.1], back: [0.9, 0, 0.3], kind: 'grip' }),
  }, [-5.0, -0.1, 0.1], 0), at(rudder(3.9), [-3.45, 0.1, 0.1], M3.rotZ(-3)));
}
/** The river at the right: an old man with long wet hair, his legs stretched to the right, the arm on a jar under a cloth, the horn of plenty behind him. */
function old(o = {}) {
  return union(0.02, mirrored(() => figure({
    pose: 'lie', dress: 'half', mantle: 'none', noFall: true, hair: 'long', beard: 0.2, seed: 13, up: [0.06, 1, -0.02], low: 0.2, girth: 3.0, head: { look: [0.55, 0.0, 0.9], jaw: 1, size: 1.05, ...o.head },
    arms: both2({ at: [-0.4, 0.72, 0.02], hint: [-1, -0.3, -0.4], dir: [-0.4, -0.6, 0.3], back: [-0.7, 0.6, 0] }, { at: [0.46, 0.5, 0.34], hint: [0.9, -0.2, -0.2], dir: [0.1, -0.7, 0.7], back: [0.5, 0.6, 0.3] }),
  }, [-5.0, -0.1, 0.1], 0)), move(scale(horn(), 1.5), M3.rotZ(-10), [6.3, 0.0, -0.3]), at(lathe([[-0.7, 0.3], [-0.45, 0.5], [0.1, 0.56], [0.5, 0.36], [0.62, 0.42], [0.8, 0.4]]), [3.6, 0.75, 0.35], M3.mul(M3.rotY(-20), M3.rotZ(76))), hanging([[4.0, 1.55, 0.5], [3.6, 1.5, 0.75], [3.2, 1.35, 0.7]], [[4.1, 0.3, 1.1], [3.6, 0.2, 1.3], [3.0, 0.25, 1.1]], { n: 5, amp: 0.1, seed: 4, thick: 0.12 }));
}
function navigation() {
  const nav = figure({ pose: 'sit', female: true, hair: union(0.004, crop({ size: 1.1 }), crownOf(7, 0.08)), mantle: 'L', noFall: true, hem: 0.08, seed: 21, at: [0, 0.72, -0.12], head: { look: [0.35, 0, 1] }, arms: both2({ at: [-0.5, 1.12, 0.22], hint: [-0.9, -0.4, 0], dir: [-0.2, 0.9, 0.2], kind: 'grip' }, { at: [0.34, 1.0, 0.36], hint: [0.8, -0.6, 0], dir: [0.5, 0.1, 0.9], back: [0, -1, 0] }), props: [ellipsoid([0.38, 1.1, 0.44], [0.11, 0.11, 0.11])] }, [-0.7, 0.62, 0]);
  const mercury = figure({ pose: 'stand', dress: 'nude', cape: true, capeLow: 0.3, hair: union(0.004, crop(), ellipsoid([0, 0.1, -0.01], [0.12, 0.05, 0.13]), ellipsoid([0, 0.06, -0.01], [0.17, 0.015, 0.18]), ...[1, -1].map((k) => ellipsoid([0.15 * k, 0.15, -0.05], [0.03, 0.09, 0.05], M3.rotZ(-24 * k)))), seed: 22, head: { look: [-0.5, -0.05, 1], jaw: 0.7 }, arms: both2({ at: [-0.34, 1.02, 0.2], hint: [-0.8, 0, -0.6] }, { at: [0.36, 1.42, 0.24], hint: [0.9, -0.6, 0], dir: [0, 0.7, 0.6], kind: 'grip' }), props: [staff([0.36, 1.2, 0.24], [0.4, 1.95, 0.26], { r: 0.02 }), torus([0.385, 1.62, 0.25], 0.055, 0.016, M3.rotX(90)), torus([0.39, 1.76, 0.25], 0.045, 0.014, M3.rotX(90)), limb([[0.2, 1.9, 0.24, 0.02], [0.32, 1.96, 0.25, 0.04], [0.4, 1.93, 0.25, 0.03], [0.48, 1.96, 0.25, 0.04], [0.6, 1.9, 0.24, 0.02]])] }, [1.55, 0.35, -0.05], -12, 2.95);
  const prow = union(0.05, box([-0.7, 1.25, -0.35], [0.95, 1.25, 0.6], 0.15), limb([[-2.0, 0.5, 0.3, 0.3], [-2.6, 0.9, 0.35, 0.28], [-2.95, 1.7, 0.35, 0.2], [-2.8, 2.3, 0.35, 0.14], [-2.5, 2.35, 0.35, 0.1]])), bale = union(0.03, at(lathe([[0, 0.4], [0.25, 0.5], [0.6, 0.54], [0.95, 0.5], [1.2, 0.4]]), [2.75, 0.25, 0.3]), ellipsoid([3.3, 0.45, 0.6], [0.45, 0.3, 0.35]));
  return intersect(union(0.02, nav, mercury, prow, bale, at(rudder(4.3), [-2.35, 0.1, 0.55], M3.rotZ(6)), mirrored(() => old({ head: { look: [0.8, 0.1, 0.6] } })), mirrored(goddess), waves(-4.6, 4.4, 1.05, 5), box([0, 0.3, 0.6], [2.5, 0.3, 0.6], 0.1), box([0, 0.12, 0.05], [4.75, 0.16, 1.35], 0.05), box([0, 0.0, 0], [8.0, 0.08, 1.2], 0.03)), GROUND);
}
void [roll];
