/**
 * A draped figure in one call: the saints, angels, guards and kings of a pediment. The pose gives the joints, the dress lies on proxies of
 * the trunk and on the legs, so a figure can stand, sit, kneel or lie. Made for sculpture that is seen from 25 metres and more: large folds,
 * a clear outline; no small forms. Metres of a figure 1.8 m tall, +z the way it faces, +x its left.
 */
import { body, clad, crop, hanging, limb, ellipsoid, union, add, intersect, side, move, settle, waves, crested, laurel, crownOf, cone, sphere, torus, roll, V, M3, D, noise3, hash, scale } from './roof.js';

const lr = (L, R) => ({ L, R });
/** Joints of a pose; anything of `o` overrides it. */
const POSES = {
  stand: () => ({ at: [0.01, 0.92, 0], up: [0.02, 1, -0.02], hipUp: [0.08, 1, 0], legs: lr({ ankle: [0.1, 0.085, -0.03], front: [0.2, 0, 1], toe: [0.35, 0, 1] }, { ankle: [-0.15, 0.09, 0.11], front: [-0.25, 0, 1], toe: [-0.35, 0, 1], bend: 8 }), low: 0.07 }),
  step: () => ({ at: [0, 0.89, 0.02], up: [0, 1, 0.1], legs: lr({ ankle: [0.1, 0.1, -0.33], front: [0.15, 0, 1], toe: [0.3, 0, 1], bend: 30 }, { ankle: [-0.12, 0.085, 0.24], front: [-0.1, 0, 1], toe: [-0.15, 0, 1] }), low: 0.08 }),
  sit: () => ({ at: [0, 0.6, -0.12], up: [0, 1, -0.06], legs: lr({ ankle: [0.17, 0.085, 0.36], front: [0.25, 0, 1], toe: [0.35, 0, 1] }, { ankle: [-0.15, 0.085, 0.24], front: [-0.25, 0, 1], toe: [-0.3, 0, 1] }), low: 0.1 }),
  kneel: () => ({ at: [0, 0.6, -0.02], up: [0, 1, 0.1], legs: lr({ ankle: [0.14, 0.085, 0.33], front: [0.2, 0.2, 1], toe: [0.2, 0, 1] }, { knee: [-0.12, 0.09, 0.08], ankle: [-0.12, 0.07, -0.33], front: [0, -1, 0.1], toe: [0, -0.9, -0.5] }), low: 0.02 }),
  adore: () => ({ at: [0, 0.5, -0.04], up: [0, 1, 0.14], legs: lr({ knee: [0.12, 0.08, 0.05], ankle: [0.11, 0.07, -0.36], front: [0, -1, 0.1], toe: [0, -0.9, -0.5] }, { knee: [-0.12, 0.08, 0.1], ankle: [-0.11, 0.07, -0.31], front: [0, -1, 0.1], toe: [0, -0.9, -0.5] }), low: 0.01 }),
  bow: () => ({ at: [0, 0.48, -0.1], up: [0, 0.75, 0.75], legs: lr({ knee: [0.12, 0.08, 0.05], ankle: [0.11, 0.07, -0.36], front: [0, -1, 0.1], toe: [0, -0.9, -0.5] }, { knee: [-0.12, 0.08, 0.1], ankle: [-0.11, 0.07, -0.31], front: [0, -1, 0.1], toe: [0, -0.9, -0.5] }), low: 0.01 }),
  // half lying, the trunk to its left (+x), the legs to its right, the front to the viewer
  lie: () => ({ at: [0, 0.17, 0], up: [0.72, 0.7, 0], front: [0, 0.1, 1], chest: [0.1, 0.05, 1], hipUp: [1, 0.3, 0], legs: lr({ ankle: [-0.7, 0.1, 0.16], knee: [-0.34, 0.36, 0.12], front: [0, 1, 0.5], toe: [-0.7, 0, 0.6] }, { ankle: [-0.8, 0.09, 0.06], front: [-0.1, 0.3, 1], toe: [-0.8, 0.1, 0.5] }), low: -0.5 }),
};
const ARMS = { L: { at: [0.3, 1.0, 0.1], hint: [0.6, -0.2, -0.8] }, R: { at: [-0.3, 1.0, 0.1], hint: [-0.6, -0.2, -0.8] } };

/** A bald crown with a ring of hair. */
export const tonsure = () => union(0.006, ...Array.from({ length: 17 }, (_, i) => { const a = (75 + i * 13.1) * D; return ellipsoid([Math.sin(a) * 0.082, 0.035 + 0.012 * hash(i, 4), Math.cos(a) * 0.092 - 0.012], [0.026, 0.042, 0.026]); }));
/** Hair to the shoulders, parted, of Christ or an angel. */
export const longHair = ({ len = 0.15 } = {}) => { const L = [ellipsoid([0, 0.045, -0.018], [0.085, 0.088, 0.1])]; for (let i = 0; i < 15; i++) { const a = (72 + i * 15.4) * D, s = Math.sin(a), c = Math.cos(a), w = 0.012 * (hash(i, 9) - 0.5); L.push(limb([[s * 0.05, 0.11, c * 0.05 - 0.02, 0.016], [s * 0.093, 0.02, c * 0.1 - 0.012, 0.019], [s * 0.09 + w, -0.07, c * 0.1 - 0.02, 0.018], [s * 0.1 - w, -0.08 - len * 0.6, c * 0.1 - 0.03, 0.011]])); } return union(0.005, ...L); };
export const turban = () => union(0.012, ellipsoid([0, 0.09, -0.015], [0.1, 0.075, 0.11]), ...[0, 1, 2].map((i) => torus([0, 0.065 + 0.022 * i, -0.012], 0.1 - 0.012 * i, 0.026, M3.mul(M3.rotX(-14 + 12 * i), M3.rotZ(10 - 10 * i)))), sphere([0, 0.17, -0.01], 0.022));
export const veil = () => union(0.01, ellipsoid([0, 0.035, -0.03], [0.1, 0.112, 0.115]), limb([[0, 0.02, -0.1, 0.07], [0, -0.12, -0.11, 0.075], [0, -0.22, -0.1, 0.09]]));
export const hood = () => union(0.01, ellipsoid([0, 0.045, -0.02], [0.108, 0.108, 0.118]), limb([[0.085, 0.02, 0.0, 0.035], [0.085, -0.1, 0.0, 0.035], [0.06, -0.2, 0.03, 0.04]]), limb([[-0.085, 0.02, 0.0, 0.035], [-0.085, -0.1, 0.0, 0.035], [-0.06, -0.2, 0.03, 0.04]]));
export const mitre = () => union(0.008, cone([0, 0.03, -0.012], [0, 0.17, -0.012], 0.1, 0.09), ellipsoid([0, 0.19, -0.012], [0.092, 0.085, 0.07]), torus([0, 0.05, -0.012], 0.098, 0.016));
const WEAR = { curls: () => crop(), bald: tonsure, long: longHair, waves: () => waves(), helmet: () => crested({ plume: 0.9 }), turban, veil, hood, mitre, crown: () => union(0.004, crop(), crownOf()), laurel: () => union(0.004, crop(), laurel({ size: 1.4 })) };

/**
 * @param {Object} o joints of `body` where they differ from the pose, and
 *   `pose` stand | step | sit | kneel | adore | bow | lie, `dress` robe | half (bare to the hips) | armour | nude, `mantle` L | R | cape | none,
 *   `noDrop` no cloth between the legs under the hips (for one who flies), `hair` key of WEAR or a field, `beard` metres, `low` hem of the robe, `sleeve` how wide, `props` fields in the figure's metres, `seed`
 * @returns {{f: Function, b: Object}} the clay and the body's key points
 */
export function saint(o = {}) {
  const P = POSES[o.pose || 'stand'](), seed = o.seed || 1, dress = o.dress || 'robe';
  const q = { ...P, ...o, legs: { L: { ...P.legs.L, ...(o.legs?.L || {}) }, R: { ...P.legs.R, ...(o.legs?.R || {}) } }, arms: { L: { ...ARMS.L, ...(o.arms?.L || {}) }, R: { ...ARMS.R, ...(o.arms?.R || {}) } }, head: { ...(o.head || {}), wear: typeof o.hair === 'function' ? o.hair : WEAR[o.hair || 'curls'](), beard: o.beard } };
  const b = body(q), T = (x, u, z) => V.add(b.at, V.add(V.add(V.mul(b.Sc, x), V.mul(b.up, u)), V.mul(b.Fc, z))), Rt = M3.fromAxes(b.Sc, b.up, b.Fc), fem = o.female, L = [];
  const trunk = [ellipsoid(T(0, 0.38, 0.0), [0.17, 0.19, 0.125], Rt), ellipsoid(T(0, 0.14, 0.0), [0.155, 0.2, 0.12], Rt), limb([[...b.sh.L, 0.07], [...T(0, 0.5, -0.01), 0.075], [...b.sh.R, 0.07]]), ...(fem ? [1, -1].map((s) => ellipsoid(T(0.078 * s, 0.36, 0.115), [0.06, 0.058, 0.05], Rt)) : [])];
  const seat = ellipsoid(b.at, [0.175, 0.15, 0.15], Rt), legs = [b.m.legs.L.field, b.m.legs.R.field], n3 = (x, y, z, k = 5) => noise3(x * k + seed, y * k, z * k);
  const low = o.low ?? P.low, lying = o.pose === 'lie', drop = lying || o.noDrop ? [] : [ellipsoid([b.at[0], Math.max(0.12, b.at[1] * 0.45), b.at[2] - 0.02], [0.15, b.at[1] * 0.5, 0.12])];
  // folds: they run with the thighs in a lap and hang where the leg stands
  const ax = lying ? V.norm(b.up) : [0, 1, 0], ph = (x, y, z) => { const s = V.dot([x - b.at[0], y - b.at[1], z - b.at[2]], b.S), u = V.dot([x - b.at[0], y - b.at[1], z - b.at[2]], ax); return Math.atan2(s, 0.25 + Math.abs(u) * 0.5 + 0.3 * Math.max(0, z)) * 4.2 + 0.7 * s * u + 0.5 * n3(x, y * 0.6, z); };
  if (dress === 'robe' || dress === 'half') {
    const top = dress === 'half' ? 0.1 : 0.24, w = intersect(side(T(0, top, 0), V.add(b.up, V.mul(b.S, dress === 'half' ? -0.2 : 0))), lying ? side(V.lerp(b.ankle.L, b.ankle.R, 0.5), V.sub(b.ankle.R, b.at)) : side([0, low, 0], [0.12 * (hash(seed) - 0.5), -1, 0.05]), 0.015);
    L.push([clad([...legs, seat, ...drop, ellipsoid(T(0, 0.14, 0), [0.155, 0.2, 0.12], Rt)], { bridge: 0.15, out: 0.036, amp: 0.026, fold: ph, keen: 1.8, where: w }), 0.012]);
    if (dress === 'half' || o.sash) L.push([roll(Array.from({ length: 9 }, (_, i) => { const a = i * 45 * D; return [...T(Math.sin(a) * 0.185, 0.06 - 0.05 * Math.sin(a + 1) * (o.sash === 'R' ? -1 : 1), Math.cos(a) * 0.15), 0.034]; }), 0.034, 54), 0.012]);
  }
  if (dress === 'robe') {
    const rays = (x, y, z) => { const p = V.sub([x, y, z], T(0, 0.53, 0)), s = V.dot(p, b.Sc), u = V.dot(p, b.up); return Math.atan2(s, 0.12 - u) * 5 + 0.4 * n3(x, y, z); };
    L.push([clad(trunk, { bridge: 0.06, out: 0.018, amp: 0.018, fold: rays, where: side(T(0, 0.2, 0), V.mul(b.up, -1)) }), 0.01]);
    L.push([limb(Array.from({ length: 13 }, (_, i) => { const a = i * 30 * D; return [...T(Math.sin(a) * 0.168, 0.21, Math.cos(a) * 0.137), 0.018]; })), 0.01]);
    for (const s of ['L', 'R']) { const k = o.sleeve ?? 1, d = V.sub(b.wr[s], b.el[s]), e = V.mad(b.el[s], d, 0.62 * Math.min(1, k)), sag = [0, -0.05 * k, 0]; if (k > 0.05) L.push([clad([limb([[...b.sh[s], 0.078], [...V.lerp(b.sh[s], b.el[s], 0.55), 0.07 + 0.01 * k], [...V.add(b.el[s], V.mul(sag, 0.3)), 0.066 + 0.014 * k], [...V.add(e, V.mul(sag, 0.6)), 0.06 + 0.02 * k]])], { out: 0.0, amp: 0.014, fold: (x, y, z) => { const p = V.sub([x, y, z], b.el[s]); return 11 * V.dot(p, V.norm(d)) + 6 * V.dot(p, V.norm(V.sub(b.el[s], b.sh[s]))) + n3(x, y, z); } }), 0.012]); }
  }
  if (dress === 'armour') {
    L.push([clad(trunk, { bridge: 0.05, out: 0.016 }), 0.008], [clad([...legs, seat, ellipsoid(T(0, 0.1, 0), [0.16, 0.18, 0.13], Rt)], { bridge: 0.13, out: 0.045, amp: 0.028, fold: (x, y, z) => Math.atan2(x - b.at[0], z - b.at[2]) * 3.2, where: intersect(side(T(0, 0.12, 0), b.up), side(V.lerp(V.lerp(b.hip.L, b.knee.L, 0.75), V.lerp(b.hip.R, b.knee.R, 0.75), 0.5), V.sub(V.lerp(b.knee.L, b.knee.R, 0.5), b.at)), 0.01) }), 0.01]);
    for (const s of ['L', 'R']) L.push([ellipsoid(V.add(b.sh[s], [0, 0.0, 0]), [0.088, 0.09, 0.09]), 0.02], [cone(b.knee[s], b.ankle[s], 0.062, 0.05), 0.01]);
  }
  const m = o.mantle ?? (dress === 'robe' ? 'L' : 'none');
  if (m === 'L' || m === 'R') {
    const s = m === 'L' ? 1 : -1, nrm = V.add(V.mul(b.Sc, -0.88 * s), V.mul(b.up, 0.42)), c = T(-0.03 * s, 0.34, 0), hem = o.hem ?? (lying ? 0.1 : Math.max(low + 0.12, b.at[1] * 0.4)), arm = limb([[...b.sh[m], 0.085], [...b.el[m], 0.088], [...V.lerp(b.el[m], b.wr[m], 0.5), 0.07]]);
    const w = intersect(side(c, nrm), lying ? side(V.lerp(b.hip.R, b.ankle.R, 0.62), V.sub(b.ankle.R, b.at)) : side([0, hem, 0], [-0.35 * s, -1, 0.05]), 0.02);
    const fold = (x, y, z) => { const p = V.sub([x, y, z], b.sh[m]); return 6.5 * V.dot(p, V.norm(nrm)) * (1 + 0.5 * Math.hypot(...p)) + 0.6 * n3(x, y, z); };
    L.push([clad([...trunk.slice(0, 3), arm, ...legs, seat, ...drop], { bridge: 0.12, out: 0.055, amp: 0.026, fold, keen: 1.8, where: w }), 0.014]);
    if (!lying && !o.noFall) { const a = V.lerp(b.el[m], b.wr[m], 0.45), y = Math.max(0.12, hem - 0.12); L.push([hanging([V.add(a, [0.02 * s, 0.04, -0.09]), V.add(a, [0.06 * s, 0.05, 0]), V.add(a, [0.02 * s, 0.04, 0.08])], [[a[0] - 0.02 * s, y, a[2] - 0.13], [a[0] + 0.09 * s, y - 0.06, a[2] - 0.02], [a[0], y + 0.1, a[2] + 0.09]], { n: 3, amp: 0.035, seed, thick: 0.028 }), 0.014]); }
  }
  if (m === 'cape' || o.cape) {
    const y = o.capeLow ?? Math.max(0.08, b.at[1] - 0.72), B = V.mul(b.Fc, -1), p = (s, u, d) => V.add(T(s, u, 0), V.mul(B, d));
    const g = (s, d) => { const a = p(s, 0, d); return [a[0], y, a[2]]; };
    L.push([hanging([V.add(b.sh.R, [0, 0.06, 0.03]), p(-0.12, 0.56, 0.1), p(0, 0.55, 0.13), p(0.12, 0.56, 0.1), V.add(b.sh.L, [0, 0.06, 0.03])], [g(-0.34, 0.12), g(-0.17, 0.26), g(0, 0.3), g(0.17, 0.26), g(0.34, 0.12)], { n: 6, amp: 0.04, seed, thick: 0.03 }), 0.014]);
  }
  for (const f of o.props || []) L.push([f, 0.006]);
  return { f: add(b.field, L), b };
}
void [move, settle, scale];
