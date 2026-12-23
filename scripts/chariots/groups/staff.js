/** The Chariot of Glory on the arch of the General Staff in clay (S. Pimenov, V. Demut-Malinovsky, 1828). */
import { union, add } from '../../horse-tamers/lib/sdf.js';
import { lady, cloaked, pinned, wreath, laurel, move, scale, V, M3, TALL as ONE } from '../lib/lady.js';
import { soldier, crested, hanging, across } from '../lib/soldier.js';
import { drum, standard, spear } from '../lib/parts.js';
import { shield, trophyA, trophyB, trophyC, flyer } from '../lib/arms.js';
import { strap } from '../../horse-tamers/lib/clay.js';
import { steed, fallen, heavyTail, yoke, forelock } from '../lib/steed.js';

export const H = 2.95;
const BUILD = { base: 'cob', legs: 0.95, bone: 1.25, hoof: 1.25, barrel: 1.22, belly: 0.03, chest: 1.32, quarters: 1.2, neckThick: 1.42, neckLen: 1.18, crest: 0.02, head: 0.98, muscle: 1.4 };
const STAND = { base: 'stand', pitch: 6, neck: 44, arch: 16, HL: { z: -0.38 }, HR: { z: -0.46 } };
const HORSES = {
  // as they stand on the left half of the group (+x); the right half is their mirror image. The inner side is the horse's right.
  inner: { pose: { ...STAND, FR: [80, 4, null], FL: { z: 0.33 }, head: 42, turn: 6 }, look: 20, open: 6 },
  middle: { pose: { ...STAND, FL: [46, 4, null], FR: { z: 0.36 }, HL: { z: -0.46 }, HR: { z: -0.38 }, neck: 46, head: 38, turn: -6 }, look: -8, open: 3 },
  outer: { pose: { ...STAND, FR: [80, 0, null], FL: { z: 0.3 }, neck: 44, head: 50, turn: 14 }, look: 34, open: 10 },
};
export const CAR = { z: -2.45, r: 1.12, h: 3.85, floor: 3.1 }, TALL = 3.7, LEADER = 3.15;
export const STAGE = [
  { part: 'car', at: [0, 0, CAR.z] }, { part: 'glory', at: [0, CAR.floor, CAR.z - 0.1] },
  { part: 'edge', at: [0, 0, 0] },
  { part: 'leaderL', at: [-6.15, 0, 0.45] }, { part: 'leaderR', at: [6.15, 0, 0.45], mirror: true },
  { part: 'inner', at: [1.3, 0, 0], yaw: 8 }, { part: 'inner', at: [-1.3, 0, 0], yaw: -8, mirror: true },
  { part: 'middle', at: [2.85, 0, 0], yaw: 12 }, { part: 'middle', at: [-2.85, 0, 0], yaw: -12, mirror: true },
  { part: 'outer', at: [4.3, 0, 0], yaw: 9 }, { part: 'outer', at: [-4.3, 0, 0], yaw: -9, mirror: true },
];
export const TONE = '0.78,0.78,0.66';
export const VIEWS = { photo: { target: [0, 4.2, 0], yaw: 0, pitch: -24, dist: 62, span: 8.55, size: [1260, 700], light: [-0.2, 0.9, 0.4], sky: 0.9, key: 1.1 } };

export async function build({ part = 'outer' } = {}) {
  if (part === 'edge') { const { box } = await import('../../horse-tamers/lib/sdf.js'); return box([0, -0.6, -1.6], [7.6, 0.6, 3.4], 0.02); }
  if (part === 'car') return drum(CAR).field;
  if (part === 'glory') return glory();
  if (part === 'leaderL') return leader(0);
  if (part === 'leaderR') return leader(1);
  const own = { young, old, trophyA, trophyB, trophyC, spandrel }[part];
  if (own) return own();
  const q = HORSES[part];
  const a = steed({ h: H, build: BUILD, muscle: 0.9, stout: 0.016, ears: { L: [0.05, 1, 0], R: [-0.05, 1, 0], len: 0.19 }, ...q }), h = a.h;
  const y = yoke(h, a.body, { band: false, girth: false, boss: 0, ring: false });
  return union(0.004, add(a.body, [[fallen(h, { side: 0, len: 0.13, w: 0.034, n: 30 }), 0.012], [forelock(h), 0.01], [heavyTail(h, { to: 0.5 }), 0.03]]), y.field);
}

/** Glory: wings folded, the wreath held out in her right hand, the standard with the eagle lifted in her left. */
export function glory() {
  const up = [0.13, 1, 0.02], hold = [0.45, 2.1, 0.12];
  const g = lady({
    hip: { x: -0.03, turn: 0 }, legs: { L: { knee: [0.13, 0.57, 0.17], ankle: [0.14, 0.11, 0.0], toe: [0.3, 0, 1] }, R: { knee: [-0.13, 0.55, 0.05], ankle: [-0.12, 0.08, -0.02] } },
    arms: { L: { grip: true, at: hold, thumb: up, back: [0.5, 0, -1], hint: [1, -0.5, -0.1], lift: 0.06, front: [0, 0.2, 1] }, R: { at: [-0.44, 1.44, 0.4], dir: [-0.55, 0.05, 0.8], back: [0, 1, 0.1], hint: [-0.4, -1, -0.2], pose: 'hold' } },
    head: { yaw: -3, pitch: 6 }, bust: { hair: { curl: 1.3 }, wear: [laurel({ size: 1.7, y: 0.072, tilt: 8 })] },
    dress: { belt: 1.24, rays: 4.4, neck: (ax, z) => (z > 0 ? 1.45 + 0.5 * ax : 1.5 + 0.3 * ax), layers: [
      { y1: 1.25, y0: 0.5, ease: [0.012, 0.05], flare: [0.07, 0.07], power: 1.1, pleats: { n: 17, amp: 0.03, seed: 3, from: 0.2, mask: (t, v) => 0.12 + 0.88 * Math.min(1, Math.abs(t) / 0.8) ** 1.5 }, hem: (t) => 0.035 * Math.sin(t * 6 + 0.6) - 0.03 * Math.cos(t), cling: 0.026 },
      { y1: 0.8, y0: 0.04, ease: [0.0, 0.03], flare: [0.12, 0.11], pleats: { n: 19, amp: 0.04, seed: 8, from: 0.5 } }] },
  });
  // the festoon folds of the overfold, hanging from breast and hips
  let f = g.field;
  const U = [[0.115, 1.2, 0.13], [0.13, 1.1, 0.2], [0.145, 1.0, 0.27], [0.15, 0.9, 0.3], [0.15, 0.8, 0.29], [0.14, 0.7, 0.25]].map(([w, y, sag], i) => [strap(f, Array.from({ length: 13 }, (_, k) => { const t = k / 12 * 2 - 1; return [w * t - 0.01 * i, y - sag * 0.62 * (1 - Math.abs(t) ** 1.7), 0.35, 0.017 * (1 - 0.6 * Math.abs(t))]; }), 0.3), 0.02]);
  f = add(f, U);
  const wr = g.A.R.W([0.02, 0.115, -0.02]), st = standard({ up, face: [0, 0, 1], ring: [0.36, 0.24], tablet: [0.8, 0.46, 0.46], top: 1.1, bird: 0.86 }), S = TALL / ONE;
  const w = cloaked({ len: 1.42, wide: 0.41 });
  f = add(f, [[pinned(w, [0.075, 1.63, -0.15], [0.01, 1, -0.03], [1, 0, -0.1]), 0.012], [pinned(w, [-0.075, 1.63, -0.15], [-0.01, 1, -0.03], [-1, 0, -0.1]), 0.012], [wreath(V.add(wr, [-0.05, 0.01, 0.05]), [0.3, 1, -0.3], 0.085, 0.022), 0.004]]);
  return union(0.004, scale(f, S), move(st.field, st.R, V.mul(hold, S)));
}

/** The Roman who leads the outer horse: his left hand at its muzzle, the spear in the right, the cloak thrown over the arm. `n` 0 on the left of the group, 1 the other, given as his mirror image. */
export function leader(n = 0) {
  const up = n ? V.norm([-0.26, 1, 0.1]) : V.norm([-0.31, 1, -0.03]), hold = n ? [-0.52, 1.02, 0.2] : [-0.47, 0.96, 0.14], S = LEADER / 1.8;
  const m = soldier({
    turn: n ? 14 : 8, twist: n ? 14 : 20, lean: [0.0, 0.03], pelvis: [0, 0.905, 0],
    legs: { R: { ankle: [-0.17, 0.075, 0.24], front: [-0.35, 0, 1] }, L: { ankle: [0.17, 0.09, -0.22], front: [0.35, 0, 1], bend: 6 } },
    arms: { L: { at: n ? [0.5, 1.66, 0.33] : [0.56, 1.72, 0.27], dir: [0.8, 0.45, 0.35], back: [-0.4, 0.9, 0.1], hint: [0.2, -1, 0.1], kind: 'rest', lift: 0.04 }, R: { at: V.add(hold, [0.045, 0.0, -0.045]), dir: V.cross(up, [0.3, 0, -1]), back: [-0.7, 0.15, -0.75], hint: [-0.5, -0.3, -0.7] } },
    head: { yaw: n ? 34 : 48, pitch: n ? 4 : 14, helmet: crested({ plume: n ? 0.95 : 1.15 }) }, armour: 'muscle', kilt: { y0: 0.5, strips: 17, flare: [0.06, 0.07], ease: 0.02 }, sleeves: { L: 0.45, R: 0.62 }, boots: { top: 0.2 },
  });
  // the cloak: over the shoulder and the upper arm, its end hanging in front, the rest behind down to the knee
  const a = V.lerp(m.sh.L, m.neck, 0.35), b = V.lerp(m.sh.L, m.el.L, 0.95), T = [0, 0.33, 0.66, 1].map((t) => V.add(V.lerp(a, b, t), [0, 0.075 - 0.01 * t, 0.0]));
  const back = hanging(T, [[-0.06, 0.62, -0.3], [0.1, 0.56, -0.34], [0.28, 0.6, -0.3], [0.44, 0.78, -0.2]], { n: 6, amp: 0.035, seed: 3 + n, mid: T.map((p, i) => [p[0] - 0.02, p[1] - 0.05, p[2] - 0.2 - 0.02 * i]) });
  const front = hanging(T, T.map((p, i) => [p[0] + 0.02 * i, p[1] - (n ? 0.3 : 0.36) + 0.05 * (i % 2), p[2] + 0.12]), { n: 3.5, amp: 0.024, seed: 7 + n, side: -1, mid: T.map((p) => [p[0], p[1] + 0.02, p[2] + 0.13]), nv: 36 });
  const f = add(m.field, [[union(0.012, back, front), 0.01]]), sp = spear(3.95, 0.95), R = (() => { const z = V.norm(V.mad([0, 0, 1], up, -up[2])); return M3.fromAxes(V.cross(up, z), up, z); })();
  const at = V.mul(hold, S), t = at[1] / up[1];
  return union(0.004, scale(f, S), move(sp, R, V.mad(at, up, -t)));
}

const PIER = 3.75;
/** The spear in a hand at `hold`, its foot on the ground, as long as `len` metres. */
const armed = (f, S, hold, up, len) => { const z = V.norm(V.mad([0, 0, 1], up, -up[2])), R = M3.fromAxes(V.cross(up, z), up, z), at = V.mul(hold, S), t = at[1] / up[1]; return union(0.004, scale(f, S), move(spear(len, 1.05), R, V.mad(at, up, -t))); };
/** The young warrior of the left pier: the spear in his lifted right hand, the left one on the rim of a tall shield, the helmet's crest standing forward. */
export function young() {
  const up = V.norm([0.03, 1, 0.02]), hold = [-0.46, 1.4, 0.12];
  const m = soldier({
    turn: -3, twist: 4, lean: [0.03, 0], pelvis: [-0.02, 0.905, 0],
    legs: { R: { ankle: [-0.12, 0.075, 0.0], front: [-0.3, 0, 1] }, L: { ankle: [0.14, 0.09, 0.1], front: [0.4, 0, 1], bend: 10 } },
    arms: { R: { at: V.add(hold, [0.05, 0, -0.045]), dir: V.cross(up, [0.5, 0, -1]), back: [-0.7, 0.15, -0.75], hint: [-0.9, -1, -0.2] }, L: { at: [0.41, 0.93, 0.1], dir: [0.5, -0.6, 0.6], back: [0.6, 0.75, 0], hint: [0.6, 0, -1], kind: 'rest' } },
    head: { yaw: 24, pitch: 2, helmet: crested({ plume: 1.25, sweep: 0.5 }) }, armour: 'muscle', kilt: { y0: 0.52, strips: 19, tongue: 0.15, flare: [0.05, 0.06], ease: 0.016 }, sleeves: { L: 0.45, R: 0.5 }, boots: { top: 0.22 },
  });
  const T = [[-0.3, 1.52, 0.01], [-0.2, 1.56, -0.06], [-0.06, 1.55, -0.1], [0.12, 1.52, -0.1]], L = [[-0.42, 0.46, -0.08], [-0.34, 0.36, -0.22], [-0.1, 0.34, -0.28], [0.14, 0.44, -0.24]];
  const f = add(m.field, [[hanging(T, L, { n: 6.5, amp: 0.036, seed: 4, mid: T.map((p) => [p[0] * 1.25, p[1] - 0.12, p[2] - 0.12]) }), 0.012], [across(m, { from: 'R', sag: [0.05, 0.12], n: 3, amp: 0.018 }), 0.008]]);
  const S = PIER / 1.92, g = armed(f, S, hold, up, 4.3);
  return union(0.004, g, move(shield({ w: 0.98, h: 1.92, kind: 'oval', dome: 0.1 }), M3.mul(M3.rotZ(-9), M3.mul(M3.rotY(24), M3.rotX(-6))), [1.02, 0.95, 0.12]));
}
/** The old warrior of the right pier: bearded, the spear in his lifted left hand, a wreath in the lowered right one, the shield behind him. */
export function old() {
  const up = V.norm([-0.02, 1, 0.02]), hold = [0.46, 1.42, 0.1];
  const m = soldier({
    turn: 4, twist: -4, lean: [-0.03, 0], pelvis: [0.02, 0.905, 0],
    legs: { L: { ankle: [0.12, 0.075, 0.0], front: [0.3, 0, 1] }, R: { ankle: [-0.14, 0.09, 0.12], front: [-0.35, 0, 1], bend: 10 } },
    arms: { L: { at: V.add(hold, [-0.05, 0, -0.045]), dir: V.cross(up, [0.5, 0, 1]), back: [0.7, 0.15, -0.75], hint: [0.9, -1, -0.2] }, R: { at: [-0.35, 0.94, 0.19], dir: [-0.15, -0.8, 0.55], back: [-0.8, 0, 0.5], hint: [-0.7, 0, -1], kind: 'rest' } },
    head: { yaw: -6, pitch: 6, helmet: crested({ plume: 0.55, sweep: 0.4 }), beard: 0.05, features: { brow: 0.9 } }, armour: 'muscle', kilt: { y0: 0.52, strips: 19, tongue: 0.15, flare: [0.05, 0.06], ease: 0.016 }, sleeves: { L: 0.5, R: 0.5 }, boots: { top: 0.22 },
  });
  const T = [[0.3, 1.52, 0.01], [0.2, 1.56, -0.06], [0.06, 1.55, -0.1], [-0.12, 1.52, -0.1]], L = [[0.42, 0.5, -0.06], [0.34, 0.36, -0.22], [0.1, 0.32, -0.28], [-0.16, 0.4, -0.24]];
  const f = add(m.field, [[hanging(T, L, { n: 6.5, amp: 0.036, seed: 14, side: -1, mid: T.map((p) => [p[0] * 1.25, p[1] - 0.12, p[2] - 0.12]) }), 0.012], [across(m, { from: 'L', sag: [0.05, 0.16], n: 4, amp: 0.02 }), 0.008]]);
  const S = PIER / 1.92, g = armed(union(0.004, f, wreath(V.add(m.wr.R, [-0.05, -0.12, 0.07]), [0.35, 0.2, 1], 0.115, 0.024, 20)), S, hold, up, 4.3);
  return union(0.004, g, move(shield({ w: 0.98, h: 1.9, kind: 'oval', dome: 0.1, rich: 1 }), M3.mul(M3.rotZ(13), M3.mul(M3.rotY(-20), M3.rotX(-6))), [-0.92, 0.98, -0.34]));
}
/** The Glory of the left spandrel. */
export const spandrel = () => flyer({ h: 3.3, tilt: 17, yaw: 42, seed: 2, blow: 0.55, globe: 0.34, wing: { up: [-0.93, 0.44, 0], trail: [-0.5, -0.86, 0], len: 1.12 }, reach: { at: [0.36, 1.8, 0.34], dir: [0.5, 0.6, 0.6], back: [0.3, 0.6, -0.7] }, head: { yaw: 2, pitch: 0 } });

export const SCALE = { glory: TALL / ONE, leaderL: LEADER / 1.8, leaderR: LEADER / 1.8, young: PIER / 1.92, old: PIER / 1.92 };
