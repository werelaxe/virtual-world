/**
 * The high reliefs in the four pediments of St Isaac's, cast in bronze after I. Vitali (south, west) and H. Lemaire (north, east), 1841-1846.
 * The figures stand almost free before a dark ground, 3 to 5.5 m tall in the middle, bowed and lying towards the corners.
 *
 *   south  the Adoration of the Magi: the Virgin on a high seat with the Child, two kings from the left, Joseph over a block, one king on his face, shepherds
 *   west   Theodosius and Flacilla before St Isaac, who blesses them; courtiers; in the left corner lies the architect with the model of the cathedral
 *   north  the Resurrection: Christ over the open tomb between two angels, the guard in flight, the women
 *   east   St Isaac stops the emperor Valens on his ride, soldiers seize him
 *
 * A row of the table is one figure: `x`, `y` metres in the pediment (x to the viewer's right, y from its floor), `s` metres of a figure to one
 * of 1.8 m, `yaw` where it turns (90 = to the viewer's right), `flip` the pose in a mirror, the rest goes to `saint`. The relief is flattened to `DEEP`.
 */
import { union, add, move, scale, box, ellipsoid, limb, cone, sphere, lathe, side, intersect, disc, staff, hanging, flipX, torus, V, M3, D, hash } from '../lib/roof.js';
import { pinned, folded } from '../../chariots/lib/lady.js';
import { marks } from '../../chariots/lib/keep.js';
import { offset } from '../../horse-tamers/lib/sdf.js';
import { saint } from '../lib/saint.js';

const DEEP = 0.62;
/** All that is above the floor of the pediment. */
export const GROUND = Object.assign((x, y) => 0.01 - y, { b: [-30, 0, -9, 30, 30, 9], slack: 0 });
export async function build({ part = 'south' } = {}) {
  return scene(await { south, west, north, east }[part](), 18.2);
}
/** Figures and things on a ledge `half` metres to each side. */
export const scene = ({ list, extra }, half) => intersect(union(0.01, ...list.map(place), ...extra.map(flat), box([0, 0.16, 0.02], [half, 0.17, 0.42], 0.03)), GROUND);
export const flat = (f) => { const g = (x, y, z) => f(x, y, z / DEEP) * DEEP; g.b = [f.b[0], f.b[1], f.b[2] * DEEP, f.b[3], f.b[4], f.b[5] * DEEP]; g.slack = f.slack || 0; return g; };
export function place(q) {
  const { x, y = 0.3, z = 0, s, yaw = 0, flip, wings, train, ...o } = q;
  const n = marks.length;
  let { f, b } = saint({ sleeve: 0.8, ...o });
  // the head keeps its share of the triangles where it comes to stand
  for (const m of marks.slice(n)) { const c = V.add(M3.apply(M3.rotY(yaw), V.mul([flip ? -m.c[0] : m.c[0], m.c[1], m.c[2]], s)), [x, y, z / DEEP]); m.c = [c[0], c[1], c[2] * DEEP]; m.r *= s; }
  if (train) f = add(f, [[tail(b, train, o.seed || 1), 0.03]]);
  if (wings) { const W = (k) => pinned(offset(folded({ len: 1.05, wide: 0.32 }), 0.01), V.add(b.neck, [0.07 * k, 0.04, -0.12]), [0.35 * k, 0.94, 0], [0.9 * k, 0.1, -0.4], wings); f = add(f, [[W(1), 0.02], [W(-1), 0.02]]); }
  return flat(move(scale(flip ? flipX(f) : f, s / 1.0), M3.rotY(yaw), [x, y, z / DEEP]));
}
/** The end of a long garment that lies behind the figure on the ground, `len` metres of it: a heavy slope of cloth in folds. */
function tail(b, len, seed) {
  const H = (q, u, d) => V.add(V.add(b.at, V.mul(b.S, q)), V.add([0, u, 0], V.mul([b.F[0], 0, b.F[2]], -d))), G = (q, d) => { const p = H(q, 0, d); return [p[0], 0.02, p[2]]; };
  const sheet = hanging([H(0.2, 0.02, 0.0), H(0.15, 0.1, 0.12), H(0, 0.12, 0.16), H(-0.15, 0.1, 0.12), H(-0.2, 0.02, 0.0)], [G(0.42, len * 0.55), G(0.24, len * 0.95), G(0, len * 1.1), G(-0.24, len * 0.9), G(-0.42, len * 0.5)], { n: 6, amp: 0.05, seed, thick: 0.05, mid: [H(0.34, -b.at[1] * 0.62, len * 0.24), H(0.2, -b.at[1] * 0.5, len * 0.42), H(0, -b.at[1] * 0.46, len * 0.5), H(-0.2, -b.at[1] * 0.5, len * 0.42), H(-0.34, -b.at[1] * 0.62, len * 0.24)] });
  return union(0.06, sheet, ellipsoid(V.add(G(0, len * 0.35), [0, b.at[1] * 0.2, 0]), [0.24, b.at[1] * 0.32, len * 0.34], M3.fromAxes(b.S, [0, 1, 0], b.F)));
}
/** A lidded vessel. */
const jar = (r = 0.09) => lathe([[-r * 1.5, r * 0.6], [-r * 1.2, r * 0.35], [-r * 0.6, r], [0.02, r * 1.1], [r * 0.5, r * 0.6], [r * 0.9, r * 0.75], [r * 1.5, r * 0.2], [r * 1.9, r * 0.05]]);
const at = (f, p, R = null) => move(f, R || M3.rotY(0), p);
/** Cloth and rocks that run out into the corner. */
const heap = (x0, x1, h, seed) => union(0.12, ...Array.from({ length: 7 }, (_, i) => { const t = i / 6, x = x0 + (x1 - x0) * t; return limb([[x, 0.3, 0.1 + 0.3 * hash(seed, i), 0.16 + h * 0.3 * (1 - t)], [x + (x1 - x0) * 0.11, 0.3 + h * (1 - t) * (0.5 + 0.5 * hash(seed, i, 1)), 0.1, 0.15 + h * 0.2 * (1 - t)], [x + (x1 - x0) * 0.2, 0.3, 0.35 * hash(seed, i, 2), 0.12]]); }));

/** Those who stand behind in lower relief and close the gaps: `[x, s, yaw, look, seed]`. */
const crowd = (rows) => rows.map(([x, s, yaw, look, seed]) => ({ x, z: -0.42, s, yaw, seed, pose: 'stand', train: 0.4, ...{
  man: { hair: 'curls', beard: 0.1, mantle: 'L', arms: ARM.breast }, old: { hair: 'turban', beard: 0.16, mantle: 'R', cape: true, capeLow: 0.05, arms: ARM.pray }, woman: { female: true, hair: 'veil', mantle: 'R', arms: ARM.pray },
  soldier: { dress: 'armour', hair: 'helmet', mantle: 'none', cape: true, capeLow: 0.05, arms: ARM.spear, props: [lance(-0.36, 1.85)] }, monk: { hair: 'hood', beard: 0.12, mantle: 'none', cape: true, capeLow: 0.05, arms: ARM.breast } }[look] }));
const both2 = (R, L) => ({ R, L });
/** Arms used again and again: folded for prayer, stretched to the front, one hand to heaven, on the breast, a spear held upright, down on the ground. */
const ARM = {
  pray: both2({ at: [-0.04, 1.2, 0.34], hint: [-0.8, -0.7, 0], dir: [0.2, 0.9, 0.3] }, { at: [0.04, 1.2, 0.34], hint: [0.8, -0.7, 0], dir: [-0.2, 0.9, 0.3] }),
  give: both2({ at: [-0.14, 1.12, 0.56], hint: [-0.6, -0.9, 0], dir: [0.2, 0.2, 1] }, { at: [0.14, 1.16, 0.54], hint: [0.6, -0.9, 0], dir: [-0.2, 0.2, 1] }),
  point: both2({ at: [-0.3, 1.86, 0.26], hint: [-0.9, -0.1, 0], dir: [-0.1, 1, 0.2], back: [-0.5, 0, -0.9] }, { at: [0.36, 1.06, 0.24], hint: [0.9, -0.3, -0.4], dir: [0.4, -0.2, 0.9] }),
  bless: both2({ at: [-0.18, 1.46, 0.48], hint: [-0.8, -0.7, 0], dir: [0, 0.7, 0.7], back: [-0.5, 0.3, -0.8] }, { at: [0.2, 1.06, 0.3], hint: [0.9, -0.3, -0.3], dir: [-0.3, 0.3, 0.9] }),
  breast: both2({ at: [0.02, 1.26, 0.22], hint: [-0.9, -0.6, 0], dir: [1, 0.2, 0], back: [0, 0.2, 1] }, { at: [0.28, 0.98, 0.16], hint: [0.9, 0, -0.5] }),
  spear: both2({ at: [-0.36, 1.3, 0.24], hint: [-0.8, -0.6, 0], dir: [0, 0.3, 1], back: [-1, 0, 0], kind: 'grip' }, { at: [0.3, 1.02, 0.16], hint: [0.9, 0, -0.5] }),
};
const lance = (x = -0.36, h = 2.5) => staff([x, 0.02, 0.33], [x - 0.02, h, 0.3], { r: 0.024, tip: 0.24 });
/** A soldier's round or long shield, its face to the viewer. */
const targe = (p, r = 0.36) => at(disc(r), p);
function south() {
  const list = [
    ...crowd([[-5.5, 2.3, 40, 'old', 31], [-2.1, 2.75, 30, 'man', 32], [3.7, 2.55, -36, 'old', 33], [6.6, 2.05, -40, 'man', 34], [-10.7, 1.55, 40, 'woman', 35], [10.1, 1.75, -40, 'woman', 36]]),
    // the Virgin and the Child
    { x: 0.1, y: 1.2, s: 2.95, yaw: -6, pose: 'sit', female: true, hair: 'veil', mantle: 'L', hem: 0.05, low: 0.04, seed: 2, head: { look: [-0.5, -0.25, 1] }, cape: true, capeLow: 0.05, train: 0.5, arms: both2({ at: [-0.2, 1.0, 0.28], hint: [-0.9, -0.3, 0], dir: [0.5, 0.3, 0.8], back: [-0.6, -0.8, 0] }, { at: [0.12, 0.92, 0.36], hint: [0.9, -0.3, 0], dir: [-0.9, 0.1, 0.4], back: [0, 0.4, 1] }) },
    { x: -0.42, y: 2.75, z: 0.62, s: 1.6, yaw: -28, pose: 'sit', dress: 'nude', hair: 'curls', at: [0, 0.5, 0], legs: both2({ ankle: [-0.16, 0.16, 0.36] }, { ankle: [0.16, 0.1, 0.38] }), girth: 5, head: { size: 1.3, look: [-0.3, 0, 1] }, arms: both2({ at: [-0.45, 1.16, 0.26], hint: [-0.7, -0.7, 0], dir: [-0.6, 0.3, 0.5] }, { at: [0.2, 0.9, 0.34], hint: [0.9, -0.3, 0] }) },
    // the crowned king with the vessel, behind the one who kneels in his long mantle
    { x: -3.95, s: 2.75, z: -0.2, yaw: 58, train: 0.9, pose: 'step', hair: 'crown', beard: 0.09, mantle: 'none', cape: true, capeLow: 0.06, seed: 4, up: [0, 1, 0.3], head: { look: [0, -0.05, 1], jaw: 1 }, arms: both2({ at: [-0.14, 1.24, 0.62], hint: [-0.6, -0.9, 0], dir: [0.3, 0.3, 1], back: [-0.2, -0.9, 0.3] }, { at: [0.1, 1.42, 0.66], hint: [0.7, -0.8, 0], dir: [-0.2, 0.5, 1], back: [0.7, -0.3, 0] }), props: [at(jar(0.12), [0, 1.46, 0.8])] },
    { x: -3.35, z: 0.5, s: 2.75, yaw: 60, train: 1.0, flip: true, pose: 'kneel', hair: 'turban', beard: 0.13, mantle: 'R', hem: 0.1, seed: 6, cape: true, capeLow: 0.02, head: { look: [0.1, 0.25, 1], jaw: 1 }, arms: both2({ at: [-0.1, 1.05, 0.46], hint: [-0.8, -0.6, 0] }, { at: [0.12, 1.0, 0.44], hint: [0.8, -0.6, 0] }), props: [box([0, 1.03, 0.56], [0.13, 0.06, 0.09], 0.01), box([0, 1.12, 0.52], [0.13, 0.012, 0.09], 0.01, M3.rotX(-34))] },
    // the page, the kneeling servant with a jar, the youth who lies back and points
    { x: -7.0, z: -0.1, s: 2.0, train: 0.5, yaw: 26, pose: 'stand', hair: 'curls', mantle: 'L', hem: 0.3, seed: 8, girth: 3.4, head: { size: 1.15, look: [0.5, -0.1, 1] }, arms: both2({ at: [-0.06, 1.14, 0.26], hint: [-0.9, -0.4, 0] }, { at: [0.14, 1.12, 0.26], hint: [0.9, -0.4, 0] }), props: [at(jar(0.07), [0.03, 1.2, 0.3])] },
    { x: -9.4, z: 0.35, s: 2.3, yaw: 66, train: 0.8, pose: 'kneel', dress: 'half', hair: 'waves', seed: 9, up: [0, 0.85, 0.5], head: { look: [0, -0.35, 1] }, arms: both2({ at: [-0.12, 0.76, 0.72], hint: [-0.7, -0.7, 0], dir: [0.2, -0.2, 1] }, { at: [0.12, 0.72, 0.74], hint: [0.7, -0.7, 0], dir: [-0.2, -0.2, 1] }), props: [at(jar(0.15), [0, 0.7, 0.92])] },
    { x: -12.6, z: 0.3, s: 2.2, yaw: 0, pose: 'lie', dress: 'half', hair: 'curls', seed: 10, up: [0.55, 0.83, 0], head: { look: [0.9, 0.2, 0.5] }, arms: both2({ at: [0.3, 0.72, 0.36], hint: [-0.4, -0.8, 0.3], dir: [1, 0.4, 0.1] }, { at: [0.72, 0.34, 0.12], hint: [0.9, 0.3, -0.3], dir: [0.8, -0.3, 0.2] }) },
    // Joseph with crossed arms on the block
    { x: 2.35, z: -0.15, s: 2.85, yaw: -30, pose: 'stand', hair: 'bald', beard: 0.12, mantle: 'L', hem: 0.35, seed: 12, up: [0.06, 1, 0.24], head: { look: [-0.3, -0.25, 1], jaw: 1 }, arms: both2({ at: [0.05, 1.14, 0.4], hint: [-0.9, -0.5, 0.2], dir: [1, -0.1, 0.1], back: [0, 0.5, 0.9] }, { at: [-0.05, 1.05, 0.42], hint: [0.9, -0.5, 0.2], dir: [-1, 0.1, 0.1], back: [0, 0.5, 0.9] }) },
    // the king who bows to the ground
    { x: 4.4, z: 0.75, s: 2.85, yaw: -76, train: 1.1, pose: 'bow', hair: 'curls', beard: 0.12, mantle: 'R', hem: 0.05, noFall: true, cape: true, capeLow: 0.03, seed: 14, up: [0, 0.42, 0.92], at: [0, 0.55, -0.12], head: { look: [0, -0.5, 1], jaw: 1 }, arms: both2({ at: [-0.18, 0.2, 0.86], hint: [-0.7, -0.3, 0], dir: [0, -0.5, 1] }, { at: [0.16, 0.18, 0.92], hint: [0.7, -0.3, 0], dir: [0, -0.4, 1] }) },
    // a woman who bends with folded hands, a shepherd with his boy
    { x: 5.35, z: -0.25, s: 2.4, yaw: -55, train: 0.6, pose: 'step', female: true, hair: 'veil', mantle: 'L', noFall: true, hem: 0.3, seed: 16, up: [0, 0.92, 0.42], head: { look: [0, -0.2, 1] }, arms: both2({ at: [-0.04, 1.36, 0.52], hint: [-0.8, -0.8, 0], dir: [0.2, 0.9, 0.3] }, { at: [0.04, 1.36, 0.52], hint: [0.8, -0.8, 0], dir: [-0.2, 0.9, 0.3] }) },
    { x: 7.2, z: 0.45, s: 1.75, train: 0.5, yaw: -66, pose: 'kneel', dress: 'half', hair: 'curls', seed: 17, head: { size: 1.12, look: [0, 0.2, 1] }, arms: both2({ at: [-0.1, 1.12, 0.4], hint: [-0.7, -0.8, 0], dir: [0.3, 0.8, 0.4] }, { at: [0.06, 1.1, 0.42], hint: [0.7, -0.8, 0], dir: [-0.3, 0.8, 0.4] }) },
    { x: 8.55, z: 0.0, s: 2.25, yaw: -58, train: 1.0, flip: true, pose: 'kneel', dress: 'half', hair: 'curls', seed: 18, up: [0, 1, 0.2], head: { look: [0.2, 0.05, 1] }, arms: both2({ at: [-0.42, 1.0, 0.34], hint: [-0.8, -0.3, -0.3] }, { at: [0.02, 1.0, 0.48], hint: [0.8, -0.6, 0] }) },
    { x: 11.9, z: 0.3, s: 2.45, yaw: -80, train: 0.9, pose: 'bow', dress: 'half', hair: 'curls', seed: 19, up: [0, 0.2, 0.98], at: [0, 0.42, -0.2], head: { look: [0, -0.3, 1] }, arms: both2({ at: [-0.16, 0.12, 0.82], hint: [-0.8, -0.2, 0], dir: [0, -0.3, 1] }, { at: [0.16, 0.1, 0.8], hint: [0.8, -0.2, 0], dir: [0, -0.3, 1] }) },
  ];
  const extra = [
    box([0.1, 0.75, 0.05], [1.95, 0.62, 0.8], 0.04), box([0.1, 1.9, -0.5], [0.95, 0.95, 0.7], 0.04), box([2.0, 1.35, 0.5], [0.55, 1.05, 0.5], 0.04),
    heap(-15.2, -17.6, 0.75, 3), heap(13.2, 17.4, 0.7, 5), at(scale(jar(0.4), 1), [-14.9, 0.9, 0.5]),
  ];
  return { list, extra };
}
/** The cathedral the architect holds: four porticos, the drum in its columns, the dome and the small ones. A metre long. */
const model = () => union(0.006, box([0, 0.12, 0], [0.42, 0.12, 0.34], 0.01), box([0, 0.1, 0], [0.24, 0.1, 0.48], 0.01), box([0, 0.02, 0], [0.5, 0.03, 0.52], 0.01), lathe([[0.22, 0.2], [0.36, 0.2], [0.37, 0.16], [0.52, 0.16], [0.53, 0.19], [0.58, 0.19], [0.6, 0.15], [0.7, 0.13], [0.79, 0.07], [0.83, 0.03], [0.93, 0.02]]), ...[1, -1].flatMap((a) => [1, -1].map((b) => at(lathe([[0.22, 0.07], [0.36, 0.07], [0.4, 0.05], [0.44, 0.01]]), [0.3 * a, 0, 0.24 * b]))), ...[-1.5, -0.5, 0.5, 1.5].map((i) => cone([0.11 * i, 0.03, 0.5], [0.11 * i, 0.19, 0.5], 0.02, 0.02)));
function west() {
  const list = [
    ...crowd([[-1.0, 2.7, 40, 'man', 41], [1.9, 2.75, -20, 'monk', 42], [4.1, 2.45, -30, 'man', 43], [-5.2, 2.2, 40, 'woman', 44], [9.7, 1.75, -40, 'man', 45], [-10.8, 1.6, 40, 'man', 46]]),
    // the saint in a monk's cloak blesses; the emperor and Flacilla bow before him
    { x: 0.5, z: 0.1, s: 3.05, yaw: -48, pose: 'stand', hair: 'hood', beard: 0.2, mantle: 'none', cape: true, capeLow: 0.05, low: 0.04, seed: 3, sleeve: 1.1, train: 0.45, head: { look: [0, -0.15, 1], jaw: 1 }, arms: ARM.bless },
    { x: -2.2, z: 0.35, s: 2.75, yaw: 62, pose: 'kneel', dress: 'armour', hair: 'laurel', beard: 0.05, cape: true, capeLow: 0.04, seed: 5, train: 1.2, head: { look: [0, 0.05, 1] }, arms: ARM.breast },
    { x: -4.0, z: -0.2, s: 2.75, yaw: 50, pose: 'bow', female: true, hair: 'veil', mantle: 'L', noFall: true, hem: 0.2, up: [0, 0.94, 0.34], at: [0, 0.78, -0.05], legs: both2({ knee: [-0.12, 0.42, 0.1], ankle: [-0.12, 0.09, -0.16], front: [0, 0, 1], toe: [0, 0, 1] }, { knee: [0.12, 0.42, 0.16], ankle: [0.12, 0.09, 0.0], front: [0, 0, 1], toe: [0, 0, 1] }), seed: 7, train: 1.0, arms: ARM.pray },
    { x: 3.1, z: -0.1, s: 2.65, yaw: -30, pose: 'stand', hair: 'curls', beard: 0.12, mantle: 'R', hem: 0.35, seed: 9, head: { look: [-0.4, -0.1, 1], jaw: 1 }, arms: ARM.breast },
    { x: 4.9, z: 0.45, s: 2.6, yaw: -66, pose: 'kneel', dress: 'armour', hair: 'curls', cape: true, capeLow: 0.05, seed: 11, train: 0.9, arms: ARM.pray },
    { x: 6.5, z: -0.15, s: 2.1, yaw: -46, pose: 'stand', dress: 'armour', hair: 'helmet', mantle: 'none', cape: true, seed: 12, arms: ARM.spear, props: [lance(-0.36, 1.9)] },
    { x: 8.4, z: 0.35, s: 2.25, yaw: -60, flip: true, pose: 'kneel', hair: 'curls', beard: 0.07, mantle: 'L', noFall: true, hem: 0.15, seed: 14, up: [0, 0.92, 0.38], train: 0.9, arms: ARM.breast },
    { x: 11.4, z: 0.3, s: 2.35, yaw: -78, pose: 'bow', hair: 'curls', mantle: 'R', noFall: true, hem: 0.05, seed: 15, up: [0, 0.5, 0.87], at: [0, 0.5, -0.14], train: 0.9, arms: both2({ at: [-0.16, 0.5, 0.72], hint: [-0.8, -0.2, 0], dir: [0, 0.3, 1] }, { at: [0.12, 0.46, 0.74], hint: [0.8, -0.2, 0], dir: [0, 0.3, 1] }) },
    { x: -6.3, z: 0.3, s: 2.6, yaw: 60, flip: true, pose: 'kneel', hair: 'curls', mantle: 'L', noFall: true, hem: 0.15, seed: 16, train: 1.0, arms: ARM.pray },
    { x: -7.4, z: -0.25, s: 1.95, yaw: 36, pose: 'stand', dress: 'armour', hair: 'helmet', cape: true, seed: 17, arms: ARM.spear, props: [lance(-0.36, 1.85)] },
    { x: -9.3, z: 0.35, s: 2.15, yaw: 58, pose: 'kneel', hair: 'curls', beard: 0.06, mantle: 'R', noFall: true, hem: 0.12, seed: 18, up: [0, 0.94, 0.34], train: 0.9, arms: ARM.breast },
    // Montferrand lies in the corner in a Roman cloak and lifts the model
    { x: -12.9, z: 0.3, s: 2.15, flip: true, pose: 'lie', dress: 'half', hair: 'curls', seed: 19, up: [0.6, 0.8, 0], head: { look: [-0.6, 0.1, 0.8] }, arms: both2({ at: [-0.02, 0.62, 0.34], hint: [-0.4, -0.7, 0.4], dir: [-0.8, 0.2, 0.4], back: [0, -1, 0] }, { at: [0.72, 0.2, 0.12], hint: [0.9, 0.3, -0.3], dir: [0.8, -0.3, 0.3] }) },
  ];
  return { list, extra: [at(scale(model(), 1.25), [-12.2, 1.35, 0.85], M3.rotY(24)), heap(-15.0, -17.5, 0.6, 7), heap(13.4, 17.4, 0.65, 8), box([0.6, 0.55, 0.1], [2.0, 0.35, 0.8], 0.04)] };
}
function north() {
  const guard = { dress: 'armour', hair: 'helmet', mantle: 'none' };
  const list = [
    ...crowd([[-3.6, 2.45, -30, 'soldier', 51], [-5.8, 2.1, -40, 'soldier', 52], [-10.2, 1.65, -40, 'soldier', 53], [5.9, 2.15, -40, 'woman', 54], [8.1, 1.95, -44, 'woman', 55], [10.3, 1.65, -40, 'man', 56], [3.6, 2.4, -30, 'woman', 57]]),
    // Christ over the open tomb, the shroud over one shoulder
    { x: 0, y: 1.3, z: 0.2, s: 2.35, yaw: 0, pose: 'step', dress: 'half', hair: 'long', beard: 0.06, mantle: 'L', noFall: true, hem: 0.4, low: 0.2, seed: 2, head: { look: [0.1, 0.25, 1] }, arms: { ...ARM.point, R: { ...ARM.point.R, at: [-0.34, 1.8, 0.2] } }, props: [hanging([[0.3, 1.5, -0.1], [0.1, 1.55, -0.16], [-0.15, 1.45, -0.14]], [[0.75, 0.4, -0.2], [0.45, 0.2, -0.3], [0.1, 0.25, -0.2]], { n: 4, amp: 0.05, seed: 4, thick: 0.04 })] },
    { x: -2.5, z: 0.35, s: 2.65, yaw: 40, pose: 'adore', female: true, hair: 'long', mantle: 'none', sash: 'L', seed: 4, wings: 1.0, train: 0.7, head: { look: [0.1, 0.35, 1] }, arms: ARM.pray },
    { x: 2.5, z: 0.35, s: 2.65, yaw: -40, flip: true, pose: 'kneel', female: true, hair: 'long', mantle: 'none', sash: 'L', seed: 5, wings: 1.0, train: 0.7, head: { look: [0.1, 0.35, 1] }, arms: ARM.point },
    // the watch: one starts back behind his shield, one runs, one has fallen
    { x: -4.6, z: -0.1, s: 2.4, yaw: -58, pose: 'step', ...guard, cape: true, seed: 6, up: [0, 0.94, -0.34], head: { look: [-0.3, 0.2, -0.4] }, arms: both2({ at: [-0.5, 1.5, 0.3], hint: [-0.6, -0.8, 0] }, { at: [0.3, 1.5, 0.4], hint: [0.8, -0.6, 0] }), props: [targe([0.36, 1.45, 0.5], 0.36)] },
    { x: -6.8, z: 0.4, s: 2.45, yaw: -66, pose: 'kneel', ...guard, cape: true, train: 0.5, seed: 7, up: [0, 0.88, 0.46], head: { look: [0.5, 0.5, 0.6] }, arms: both2({ at: [-0.3, 0.6, 0.7], hint: [-0.8, -0.2, 0] }, { at: [0.2, 1.56, 0.42], hint: [0.8, -0.3, 0] }) },
    { x: -9.0, z: 0.1, s: 1.85, yaw: -52, pose: 'step', ...guard, cape: true, seed: 8, up: [0, 0.85, 0.5], arms: ARM.spear, props: [lance(-0.36, 1.7)] },
    { x: -12.0, z: 0.35, s: 2.2, flip: false, pose: 'lie', ...guard, seed: 9, up: [0.7, 0.7, 0], head: { look: [0.7, 0.5, 0.6] }, arms: both2({ at: [0.18, 0.76, 0.36], hint: [-0.4, -0.7, 0.3] }, { at: [0.7, 0.28, 0.14], hint: [0.9, 0.3, -0.3] }) },
    // the women with the ointment
    { x: 4.8, z: 0.0, s: 2.4, yaw: -46, pose: 'step', female: true, hair: 'veil', mantle: 'L', hem: 0.3, seed: 10, train: 0.5, arms: both2({ at: [-0.36, 1.5, 0.36], hint: [-0.7, -0.7, 0], dir: [-0.3, 0.8, 0.4] }, { at: [0.12, 1.12, 0.28], hint: [0.8, -0.5, 0] }), props: [at(jar(0.08), [0.06, 1.16, 0.34])] },
    { x: 6.9, z: 0.4, s: 2.5, yaw: -58, pose: 'kneel', female: true, hair: 'waves', mantle: 'R', noFall: true, hem: 0.12, seed: 11, train: 1.0, arms: ARM.pray },
    { x: 9.1, z: 0.05, s: 2.3, yaw: -48, flip: true, pose: 'bow', female: true, hair: 'veil', mantle: 'L', noFall: true, hem: 0.1, seed: 12, up: [0, 0.86, 0.5], train: 0.9, arms: ARM.give, props: [at(jar(0.1), [0, 1.12, 0.66])] },
    { x: 12.0, z: 0.35, s: 2.2, flip: true, pose: 'lie', ...guard, seed: 13, up: [0.62, 0.78, 0], head: { look: [0.5, 0.6, 0.6] }, arms: both2({ at: [0.24, 0.86, 0.32], hint: [-0.4, -0.7, 0.3] }, { at: [0.72, 0.28, 0.14], hint: [0.9, 0.3, -0.3] }), props: [targe([-0.2, 0.42, 0.4], 0.3)] },
  ];
  // the tomb with its lid pushed off, the rays behind Christ
  const rays = Array.from({ length: 15 }, (_, i) => { const a = (-84 + i * 12) * D, r = 2.6 + 0.5 * (i % 2); return cone([Math.sin(a) * 0.5, 3.6 + Math.cos(a) * 0.5, -0.62], [Math.sin(a) * r * 0.9, Math.min(5.9 - Math.abs(Math.sin(a) * r) * 0.33, 3.6 + Math.cos(a) * r), -0.62], 0.13, 0.06); });
  return { list, extra: [box([0, 0.75, -0.05], [1.5, 0.5, 0.75], 0.05), box([0, 1.24, -0.05], [1.65, 0.09, 0.85], 0.03), box([1.7, 0.75, 0.3], [0.14, 0.85, 0.7], 0.03, M3.rotZ(-24)), ...rays, heap(-14.4, -17.5, 0.6, 9), heap(14.4, 17.5, 0.6, 11)] };
}
async function east() {
  const horse = await (await import('../../chariots/groups/narva.js')).build({ part: 'outer' }), hs = 0.84;
  const list = [
    ...crowd([[-3.8, 2.4, 40, 'soldier', 61], [0.6, 2.75, 20, 'soldier', 62], [4.2, 2.45, -30, 'soldier', 63], [8.0, 1.95, -40, 'soldier', 64], [-7.7, 1.95, 40, 'man', 65], [-10.4, 1.65, 40, 'woman', 66], [10.6, 1.6, -40, 'man', 67]]),
    // the hermit in the emperor's way, his arm lifted; a guard seizes him from behind
    { x: -0.9, z: 0.35, s: 2.75, yaw: 58, pose: 'step', hair: 'hood', beard: 0.2, mantle: 'none', cape: true, capeLow: 0.05, low: 0.05, seed: 3, sleeve: 1.1, head: { look: [0.2, 0.25, 1], jaw: 1 }, arms: ARM.point, train: 0.5 },
    { x: -2.7, z: -0.05, s: 2.65, yaw: 60, pose: 'step', dress: 'armour', hair: 'helmet', cape: true, seed: 5, up: [0, 0.95, 0.3], arms: both2({ at: [-0.12, 1.4, 0.56], hint: [-0.8, -0.6, 0], kind: 'grip' }, { at: [0.24, 1.16, 0.54], hint: [0.8, -0.6, 0], kind: 'grip' }) },
    // Valens in the saddle leans back
    { x: 2.8, y: 1.45, z: 0.1, s: 2.0, yaw: -58, pose: 'sit', dress: 'armour', hair: 'laurel', beard: 0.05, cape: true, capeLow: 0.1, seed: 6, at: [0, 0.72, 0], up: [0, 1, -0.12], legs: both2({ ankle: [-0.34, 0.12, 0.16], front: [-0.6, 0, 1] }, { ankle: [0.34, 0.12, 0.16], front: [0.6, 0, 1] }), arms: both2({ at: [-0.46, 1.3, 0.32], hint: [-0.7, -0.7, 0], dir: [-0.4, 0.6, 0.7] }, { at: [0.08, 1.02, 0.38], hint: [0.8, -0.5, 0], kind: 'grip' }) },
    { x: 5.3, z: 0.1, s: 2.3, yaw: -44, pose: 'stand', dress: 'armour', hair: 'helmet', cape: true, seed: 7, arms: ARM.spear, props: [lance(-0.36, 1.72)] },
    { x: 6.9, z: 0.4, s: 2.05, yaw: -56, pose: 'step', dress: 'armour', hair: 'helmet', seed: 8, up: [0, 0.94, 0.3], arms: both2({ at: [-0.3, 1.3, 0.5], hint: [-0.8, -0.5, 0] }, { at: [0.2, 1.1, 0.4], hint: [0.8, -0.5, 0] }), props: [targe([0.28, 1.05, 0.52], 0.34)] },
    { x: 9.1, z: 0.3, s: 2.15, yaw: -62, pose: 'kneel', hair: 'curls', mantle: 'L', noFall: true, hem: 0.12, seed: 9, train: 0.9, arms: ARM.pray },
    { x: 12.2, z: 0.35, s: 2.15, flip: true, pose: 'lie', dress: 'half', hair: 'curls', seed: 10, up: [0.55, 0.83, 0], head: { look: [0.8, 0.3, 0.6] }, arms: both2({ at: [0.26, 0.74, 0.36], hint: [-0.4, -0.7, 0.3] }, { at: [0.72, 0.3, 0.14], hint: [0.9, 0.3, -0.3] }) },
    { x: -4.7, z: 0.4, s: 2.6, yaw: 62, pose: 'kneel', hair: 'curls', beard: 0.13, mantle: 'R', noFall: true, hem: 0.12, seed: 11, train: 1.1, arms: ARM.pray },
    { x: -6.6, z: -0.1, s: 2.1, yaw: 44, pose: 'stand', female: true, hair: 'veil', mantle: 'L', hem: 0.35, seed: 12, train: 0.5, arms: ARM.breast },
    { x: -8.7, z: 0.35, s: 2.2, yaw: 60, flip: true, pose: 'bow', hair: 'curls', beard: 0.08, mantle: 'L', noFall: true, hem: 0.08, seed: 13, up: [0, 0.84, 0.54], train: 1.0, arms: ARM.give },
    { x: -12.2, z: 0.35, s: 2.15, pose: 'lie', dress: 'half', hair: 'curls', beard: 0.08, seed: 14, up: [0.6, 0.8, 0], head: { look: [0.8, 0.3, 0.6] }, arms: both2({ at: [0.24, 0.8, 0.36], hint: [-0.4, -0.7, 0.3], dir: [1, 0.5, 0] }, { at: [0.72, 0.3, 0.14], hint: [0.9, 0.3, -0.3] }) },
  ];
  return { list, extra: [move(scale(horse, hs), M3.rotY(-62), [2.5, 0.3, 0.0]), heap(-14.6, -17.5, 0.6, 13), heap(14.4, 17.5, 0.6, 15)] };
}
void [ellipsoid, cone, sphere, side, intersect, disc, staff, hanging, torus, D];
export { ARM, lance, targe, jar, heap, both2 };
