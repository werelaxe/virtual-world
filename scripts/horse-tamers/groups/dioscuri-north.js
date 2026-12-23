/**
 * Before the Manege, on the side of Konnogvardeisky Boulevard: the other Dioscurus of P. Triscorni (1810) after the
 * Quirinal. The horse is the pair of the southern one turned round, but the hero is not: he stands quietly in front of it
 * with his weight on both feet, his right arm stretched out to the horse's mane, his head turned to it in profile; the
 * chlamys is wound round his left forearm, which rests on the empty cuirass. Metres of the city, +z = towards the avenue.
 */
import { V, union, add } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin } from '../lib/horse.js';
import { sheet, folds } from '../lib/drape.js';
import { man } from '../lib/man.js';
import { pillar, cuirass, coil } from '../lib/antique.js';
import { pose as south, mane, tail, marble, ground, SIDE } from './dioscuri-south.js';

export const FRONT = camera({ eye: [10.45, -1.47, 36.45], yaw: 20.58, pitch: 0, focal: 4400, cx: 800, cy: 800 });
export const CAM = FRONT;
export const VIEWS = { front: { cam: FRONT, photo: '.shots/w4-klodt-groups/refs/rid/n-front.jpg', crop: [900, 160, 1420, 700, 1.8] } };
/** The other brother: longer curls thrown back from the brow. */
export const HEAD = { visage: { width: 0.99, taper: 1.05, eye: { open: 0.012 }, mouth: { part: 0.0028 }, nose: { tip: 0.027 } }, hair: { locks: { seed: 211, n: 150, len: 0.074, width: 0.0095, combs: 3, wave: 0.7, waves: 1.7, turn: 1.6, line: 0.03, nape: -0.55, lift: 0.016, up: 0.7, wind: [0.1, -0.15, -0.35] } } };
/** What the caster looks at closely: the head (lib/lens.js). */
export const LENS = { c: [0.4951, 2.5376, 0.04], r: 0.22, m: 2.3 };
const D = -0.56, TURN = -8 * Math.PI / 180;
/** From the southern horse to this one: the mirror, and a turn, so that its croup comes behind the man. */
const m = (v) => { const x = -v[0] + 0.68 + D, c = Math.cos(TURN), s = Math.sin(TURN), a = x - D; return [D + a * c + v[2] * s, v[1], v[2] * c - a * s]; };
/** A place on the enlarged study picture, `z` metres towards the avenue. */
const q = (X, Y, z) => { const v = FRONT.atZ((994.3 - 560 + X / 2.6515) * 2, (788.6 - 720 + Y / 2.6515) * 2, z); return [v[0], v[1] * 0.95, v[2]]; };

/** The same horse in the mirror; the head stretched further out, the forelegs a little lower. */
export function pose() {
  const sec = (a) => a.map((e) => ({ ...e, top: m(e.top), bot: m(e.bot) })), leg = (a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) ? m(v) : v]));
  const o = south(), h = o.head, n = (v) => [-v[0], v[1], v[2]];
  return {
    ...o, trunk: sec(o.trunk), neck: sec(o.neck),
    head: { ...h, poll: m(h.poll), muzzle: V.add(m(h.muzzle), [-0.03, -0.02, 0.02]), open: 9, ears: { ...h.ears, L: n(h.ears.R), R: n(h.ears.L), faceL: n(h.ears.faceR), faceR: n(h.ears.faceL) } },
    fore: { L: leg(o.fore.R), R: leg(o.fore.L) }, hind: { L: leg(o.hind.R), R: leg(o.hind.L) },
  };
}

export function joints() {
  return {
    s: 1.47, girth: 2.3, pelvis: q(430, 412, 0.03), pelvisFront: [0.38, 0, 0.92], pelvisUp: [-0.08, 0.99, 0.02],
    neck: q(452, 274, 0.03), chestFront: [0.4, 0.04, 0.9],
    hip: { L: q(454, 426, -0.04), R: q(407, 424, 0.08) }, knee: { L: q(470, 505, 0.3), R: q(402, 512, 0.32) }, ankle: { L: [0.88, 0.135, 0.24], R: [0.18, 0.122, 0.22] },
    kneeFront: { L: [0.5, 0.2, 0.85], R: [0.1, 0.2, 0.97] },
    sh: { L: q(490, 298, -0.12), R: q(414, 288, 0.12) }, el: { L: q(502, 356, -0.2), R: q(352, 278, 0.24) }, wr: { L: q(500, 388, 0.12), R: q(312, 234, 0.12) },
    foot: { L: { toe: [0.7, 0, 0.72], up: [0, 1, 0] }, R: { toe: [-0.05, 0, 1], up: [0, 1, 0] } },
    hand: { L: { dir: [0.05, -0.15, 0.98], back: [0.8, 0.6, 0], kind: 'grip' }, R: { dir: [-0.6, 0.75, -0.2], back: [0.3, 0.5, 0.8], kind: 'grip' } },
    head: { at: q(449, 236, 0.04), look: [-0.82, 0.12, 0.55], up: [0.1, 0.99, 0.05], ...HEAD },
  };
}
export const youth = () => man(joints());

/** The chlamys: rounds of cloth on the forearm, the ends hanging over the cuirass. */
function chlamys(y, j) {
  const e = j.el.L, w = j.wr.L, a = V.lerp(e, w, 0.02), b = V.lerp(e, w, 0.8), mid = V.lerp(a, b, 0.5);
  const at = (dx, yy, dz) => [mid[0] + dx, yy, mid[2] + dz];
  const pl = (seed) => folds([{ u: 0.18, w: 0.14, h: 0.045, sharp: 0.6, bend: 0.03 }, { u: 0.45, w: 0.14, h: 0.055, sharp: 0.7, bend: -0.02 }, { u: 0.75, w: 0.13, h: 0.05, sharp: 0.6, bend: 0.03 }], { n: 7, amp: 0.012, seed, warp: 0.15, crisp: true });
  const Y = mid[1];
  return union(0.012, coil(a, b, { r: 0.115, t: 0.038, n: 6, slant: 0.5 }),
    sheet([
      [at(-0.02, Y + 0.09, -0.24), at(-0.02, Y + 0.1, -0.06), at(-0.03, Y + 0.09, 0.1), at(-0.04, Y + 0.06, 0.22)], [at(0.1, Y + 0.05, -0.26), at(0.1, Y + 0.06, -0.06), at(0.1, Y + 0.05, 0.12), at(0.09, Y + 0.02, 0.24)],
      [at(0.17, Y - 0.1, -0.27), at(0.17, Y - 0.1, -0.06), at(0.17, Y - 0.1, 0.13), at(0.15, Y - 0.12, 0.24)], [at(0.19, Y - 0.25, -0.26), at(0.19, Y - 0.27, -0.06), at(0.18, Y - 0.25, 0.12), at(0.16, Y - 0.23, 0.22)],
      [at(0.2, Y - 0.4, -0.22), at(0.19, Y - 0.34, -0.06), at(0.18, Y - 0.39, 0.1), at(0.16, Y - 0.3, 0.2)],
    ], { nu: 80, nv: 80, thick: 0.03, side: -1, hem: 1.4, fold: pl(41) }));
}

export function build() {
  const h = marble(horse(pose())), j = joints(), y = man(j), hv = hooves(h, { shod: false });
  const side = (X, Y, d = 0) => { const v = SIDE.at((1283.1 - 360 + X / 2.2446) * 2, (784.1 - 760 + Y / 2.2446) * 2, 0.68 + d); return m(v); };
  const beast = add(skin(h, { veins: 0.3, folds: 0.4 }), [...Object.values(hv).map((v) => [v.field, 0.008]), [mane(h, 1, 1), 0.012], [tail(side), 0.016]]);
  return ground(0.004, beast, y.field, chlamys(y, j), cuirass([j.el.L[0] + 0.12, 0, -0.14], [0.97, 0, 0.24], 1.54, [-0.04, 1, 0.02]), pillar([D, 0, 0.17], { w: 0.46, d: 0.42, h: 1.36, stub: 0.12 }));
}
