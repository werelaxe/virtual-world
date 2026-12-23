/**
 * The figures of the pedestal: a head, hands and arms pressed into the board from the fields of the garden statues, and
 * cloth as a mass with folds drawn on it. Coordinates are metres of the panel, read off the rectified photographs.
 */
import { M3, V, sphere } from '../../horse-tamers/lib/sdf.js';
import { hand } from '../../garden-statues/lib/anatomy.js';
import { bust, laurel, HANDS } from '../../chariots/lib/lady.js';
import { box, inside, loop, hash } from './board.js';
import * as A from './arms.js';

const D = Math.PI / 180;

export { M3, V, HANDS, laurel, sphere };

/** A head: `x, y` between the ears, `yaw` 90 = profile to the right, `pitch` + = bowed, `s` size (1 = 0.24 m), `z` of its middle. */
export function head(B, x, y, { yaw = 0, pitch = 0, roll = 0, s = 1.6, z = 0.2, k = 0.62, hair = {}, wear = [], features = {} } = {}) {
  B.place({ x, y }, () => B.cast(bust({ hair, wear, features: { nose: 1.05, open: 0.95, brow: 1.2, ...features } }), { R: M3.euler(yaw, pitch, roll), s, k, z }));
}

/** A hand: `at` the wrist `[x, y, z]`, `dir` where the fingers point, `back` where its back looks, `left` whose hand. */
export function palmOf(B, at, dir, back, { left = false, pose = 'open', s = 1.6, k = 0.8, fat = 1.12 } = {}) {
  const y = V.norm(dir), z = V.norm(V.sub(back, V.mul(y, V.dot(back, y)))), sd = left ? 1 : -1, R = M3.fromAxes(V.mul(V.cross(y, z), sd), y, z);
  B.place({ x: at[0], y: at[1] }, () => B.cast(hand([0, 0, 0], R, typeof pose === 'string' ? HANDS[pose] : pose, 1, fat), { s, k, z: at[2] }));
}

/** Flesh: limbs `[x, y, radius, z]` melted together. */
export function flesh(B, limbs, r = 0.05, k = 0.8) { limbs.forEach((L, i) => B.rod(L, { k, op: i ? 'melt' : 'max', r })); }

/** Cloth over a body: the outline `P`, `h` its thickness at the edge, `swell` how far it bulges, `reach` how wide the bulge rises. Returns its mask. */
export function gown(B, P, { h = 0.06, swell = 0.1, reach = 0.16, round = 0.014, op = 'max', r = 0.04, n = 6, k = 1 } = {}) {
  const Q = loop(P, n);
  B.lay(box(Q), (u, v) => {
    const d = inside(Q, u, v);
    if (d < 0) return NaN;
    const e = d < round ? 1 - d / round : 0, t = Math.min(1, d / reach);
    return h - round * (1 - Math.sqrt(1 - e * e)) + swell * k * Math.sqrt(1 - (1 - t) ** 2);
  }, op, r);
  return B.mask(Q);
}

/** Folds on a cloth: `[[x, y], ...]` with one half width and height for all, or points that carry their own. */
export function draw(B, mask, list, w = 0.016, a = 0.024, o = {}) {
  for (const [j, L] of list.entries()) {
    // no two folds of one breadth, and every one has a steep side and a soft one
    const q = Array.isArray(L[0]) ? { p: L } : L, h = hash(Math.round(q.p?.[0]?.[0] * 1000 || 0), j, 3), W = (q.w ?? w) * (0.8 + 0.5 * h), A = (q.a ?? a) * (0.85 + 0.35 * h), n = q.p.length - 1;
    B.fold(q.p.map((p, i) => [p[0], p[1], p[2] ?? W * (0.75 + 0.45 * Math.sin((Math.PI * (i + 0.5)) / (n + 1))), p[3] ?? A]), { mask, lean: q.lean ?? 0.9 * (hash(j, Math.round(q.p[0][1] * 1000), 5) - 0.5), ends: q.ends ?? 0.1, crease: q.crease ?? 0.45, ...o });
  }
}
/** Creases, cut in. */
export function cut(B, mask, list, w = 0.012, d = 0.022) { for (const L of list) B.groove(L, w, d, { mask }); }

/** The edge of a cloth seen from below or folded over: a wavy hem along `P`, a thin roll with the shadow under it. */
export function hem(B, P, { r = 0.012, z = 0.05, dark = 0.03 } = {}) { B.groove(P.map(([x, y]) => [x + 0.004, y - 0.014]), 0.014, dark); B.rod(P.map(([x, y]) => [x, y, r, z])); }

/** A band of embroidery along a hem: a key pattern. */
export function key(B, P, w = 0.02, a = 0.007, step = 0.036) {
  const L = P;
  let run = 0;
  for (let i = 1; i < L.length; i++) {
    const [ax, ay] = L[i - 1], [bx, by] = L[i], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l;
    for (const s of [-1.25, 1.25]) B.groove([[ax + nx * w * s, ay + ny * w * s], [bx + nx * w * s, by + ny * w * s]], 0.005, a, { n: 1 });
    for (let s = step - (run % step); s < l; s += step) { const x = ax + ((bx - ax) * s) / l, y = ay + ((by - ay) * s) / l; B.groove([[x - nx * w * 0.7, y - ny * w * 0.7], [x + nx * w * 0.7, y + ny * w * 0.7]], 0.006, a, { n: 1 }); }
    run += l;
  }
}

/** A flat layer of arms over the whole ground, for what shows in the gaps between the great pieces. */
export function litter(B, { seed = 1, b = [-2.5, 0.05, 2.5, 2.7], step = 0.34, z = 0.012 } = {}) {
  let i = 0;
  for (let y = b[1] + step * 0.4; y < b[3]; y += step * 0.8) for (let x = b[0] + (i % 2) * step * 0.5; x < b[2]; x += step, i++) {
    const h = (k) => hash(seed, i, k), px = x + (h(1) - 0.5) * step * 0.6, py = y + (h(2) - 0.5) * step * 0.6, rot = (h(3) - 0.5) * 150, kind = Math.floor(h(4) * 6), q = [Math.sin(rot * D) * 0.24, Math.cos(rot * D) * 0.24];
    if (kind === 0) A.quiver(B, [px - q[0], py - q[1]], [px + q[0], py + q[1]], 0.055 + 0.02 * h(5), { z, k: 0.6, arrows: h(6) < 0.5 ? 5 : 0, seed: i });
    else if (kind === 1) A.sword(B, [px - q[0], py - q[1]], [px + q[0], py + q[1]], 0.035, { z, hilt: 0.11 });
    else if (kind === 2) A.bundle(B, [px - q[0], py - q[1]], [px + q[0], py + q[1]], 0.07, { z: z * 0.5 });
    else if (kind === 3) B.place({ x: px, y: py, rot, z }, () => A.roundShield(B, 0.15 + 0.04 * h(5), 0.19 + 0.05 * h(6), { h: 0.03, dome: 0.03, boss: 0.03, r: 0.045, rim: 0.03, field: h(7) < 0.4 ? 'scales' : 'vine', seed: i }));
    else if (kind === 4) B.place({ x: px, y: py, rot, z }, () => { const P = [[-0.1, -0.17], [0.1, -0.17], [0.1, 0.17], [-0.1, 0.17]]; B.slab(P, { h: 0.035 }); A.arabesque(B, [-0.08, -0.15, 0.08, 0.15], 0.045, null, i, 0.012); for (const u of [-0.088, 0.088]) A.beads(B, [[u, -0.16], [u, 0.16]], 0.007, 0.022); });
    else A.branch(B, [[px - q[0], py - q[1]], [px + q[0], py + q[1]]], { n: 6, len: 0.13, w: 0.026, z, seed: i, lobes: h(5) < 0.5 ? 4 : 0 });
  }
}

/** The ground of the panel behind the heap: shafts and blades that rise over its upper edge, straps, a dark hollow between them. */
export function behind(B, { seed = 1, from = -2.6, to = 2.6, n = 46, low = 2.25 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = from + ((to - from) * (i + 0.5 + 0.5 * (hash(seed, i, 1) - 0.5))) / n, c = (from + to) / 2, lean = (x - c) * 0.1 + 0.16 * (hash(seed, i, 2) - 0.5), top = 2.93 + 0.16 * hash(seed, i, 3), kind = hash(seed, i, 4);
    B.rod([[x - lean * 2, low - 0.2, 0.016, 0.012], [x, top - 0.2, 0.016, 0.018 + 0.02 * hash(seed, i, 5)]], { n: 1 });
    B.place({ x, y: top - 0.24, rot: -lean * 60 }, () => {
      const P = kind < 0.6 ? loop([[0, 0, 0], [0.035, 0.1], [0.024, 0.2], [0, 0.32, 0], [-0.024, 0.2], [-0.035, 0.1]], 5) : loop([[0, 0, 0], [0.045, 0.06], [0.05, 0.2], [0.02, 0.36, 0], [-0.03, 0.2], [-0.028, 0.06]], 5);
      B.lay(box(P), (u, v) => { const d = inside(P, u, v); return d < 0 ? NaN : 0.03 + Math.min(d, 0.04) * 0.7 + 0.02 * hash(seed, i, 6); });
    });
  }
}
