/**
 * What the three sea nymphs at the gate of the Admiralty share: the cameras of the photographs, ways to draw on them, the globe, a woman's body.
 *
 * Frame of the group: x = 0 the middle of the slab, +x to the right of one who stands before it, +z towards the street, y = 0 the top of the slab. One woman is
 * about 1.74 high; the stones are twice that.
 */
import { photo } from '../../garden-statues/lib/photo.js';
import { trunk, leg, arm, shoulders, frame } from '../../garden-statues/lib/body.js';
import { foot } from '../../garden-statues/lib/anatomy.js';
import { hand } from '../../horse-tamers/lib/man.js';
import { mantle, wrap, net } from '../../garden-statues/lib/mantle.js';
import { V, M3, sphere, ellipsoid, tube, spline, union, add, carve, sketch } from '../lib/river.js';

/** From the street (N2), from the left (R, L), a little from the right (N6), square from the right and from below (N7, N10). Nineteen points, errors under 12 pixels. */
export const N2 = photo({ eye: [-0.666, -2.845, 12.625], yaw: -2.45, pitch: -17.84, roll: -0.1, focal: 6924.8, size: [1280, 1478] });
export const R = photo({ eye: [-10.34, -2.928, 18.318], yaw: -29.44, pitch: -10.96, roll: 0.09, focal: 12897.2, size: [1280, 1707] });
export const L = photo({ eye: [-18.383, -2.932, 17.211], yaw: -46.95, pitch: -9.25, roll: -0.04, focal: 14760.7, size: [1280, 1707] });
export const N6 = photo({ eye: [2.333, -2.61, 9.723], yaw: 13.08, pitch: -20.7, roll: 2.09, focal: 7394.4, size: [1280, 1827] });
export const N7 = photo({ eye: [8.504, -2.834, 0.399], yaw: 87.95, pitch: -25.93, roll: 0.99, focal: 7459.5, size: [1280, 1830] });
export const N10 = photo({ eye: [3.353, -1.829, 1.929], yaw: 59.45, pitch: -36.9, roll: 2.29, focal: 3300.4, size: [1280, 1707] });

/** Drawing from the side: the third number of a point is its x, not its z. */
export const beside = (cam) => sketch({ ...cam, reach: 30, atZ: (x, y, d) => cam.at(x, y, d) });
export const S2 = sketch({ ...N2, reach: 16 }), SR = sketch({ ...R, reach: 24 }), S6 = sketch({ ...N6, reach: 14 }), S7 = beside(N7), S10 = beside(N10), SL = beside(L);

const H = 0.74, line = (kind, ends) => (h, w, ...p) => ({ [kind]: p, h: h * H, w, ends });
export const fold = line('ridge', [0.03, 0.005]), pit = line('dart', [0.03, 0.012]), soft = line('ridge', [0.09, 0.12]), dale = line('dart', [0.09, 0.12]);
/** The same lines of another photograph. */
export const seen = (cam, lines) => lines.map((l) => ({ ...l, in: cam }));

/** A cloth that goes round: `hull` plain masses, `axis` from its top to its foot, lines in the pixels of any photograph or as `{ t: degrees from the front, y }`. */
export function round(hull, axis, lines, { cell = 0.012, soft: rounds = 3, front = [0, 0, 1], cam = N2, ...o } = {}) {
  return mantle(wrap(hull, { axis, front, cell, soft: rounds, reach: 0.6 }), { photo: cam, step: 0.0045, half: 0.009, spread: 0.06, belly: 0.2, rounds: 3, ...o, lines }).field;
}
/** A cloth through rows of points in space. */
export const panel = (rows, lines, { cam = N2, ...o } = {}) => mantle(net(rows, { cell: 0.011 }), { photo: cam, step: 0.0045, half: 0.0095, spread: 0.055, belly: 0.2, rounds: 3, ...o, lines }).field;

export const GLOBE = { c: [0.045, 1.951, 0.045], r: 0.5 };
/** Out of the globe at a point near it, and the point laid `d` off its skin. */
export const outward = (p) => V.norm(V.sub(p, GLOBE.c));
export const onGlobe = (p, d = 0) => V.mad(GLOBE.c, outward(p), GLOBE.r + d);

/** The globe: two bands between double lines that cross low at the back, and the square patches with a bolt in them; `turn` degrees about the vertical. */
export function globe(turn = 0) {
  const { c, r } = GLOBE, cut = [], Q = M3.rotY(turn);
  const on = (cam, x, y) => { const q = cam.onto(sphere(c, r), x, y, 0, 40); if (!q) throw new Error(`the globe is not at ${x}, ${y}`); return q; };
  // a ring is the cut of a plane: normal and distance fitted to nine points of two photographs (error 8 mm); the other group has the same globe turned about the vertical
  for (const [N, k] of [[[-0.42, 0.75, -0.51], -0.118], [[-0.42, 0.75, -0.51], -0.162], [[-0.5, 0.79, -0.35], -0.226], [[-0.5, 0.79, -0.35], -0.264]]) {
    const n = V.norm(M3.apply(Q, N)), q = Math.sqrt(r * r - k * k), o = V.mad(c, n, k), X = V.norm(V.cross(n, [0.3, 1, 0.2])), Y = V.cross(n, X);
    cut.push([tube(Array.from({ length: 73 }, (_, i) => { const t = i / 72 * 2 * Math.PI; return [...V.add(o, V.add(V.mul(X, Math.cos(t) * q), V.mul(Y, Math.sin(t) * q))), 0.0052]; })), 0.003]);
  }
  const f = carve(sphere(c, r), cut), pits = [], bolts = [];
  for (const [cam, x, y, w] of [[R, 433, 392, 0.036], [L, 485, 243, 0.015], [L, 598, 285, 0.018], [L, 438, 406, 0.016], [L, 800, 402, 0.016], [N2, 945, 380, 0.02], [N7, 755, 165, 0.02], [N7, 630, 324, 0.022], [N7, 600, 590, 0.021], [N7, 712, 816, 0.014]]) {
    const p = V.add(c, M3.apply(Q, V.sub(on(cam, x, y), c))), n = outward(p), z = V.norm(V.mad([0.1, 1, 0], n, -V.dot([0.1, 1, 0], n))), X = V.cross(z, n);
    const g = (a, b, d) => { const q = V.sub([a, b, d], p); return Math.max(Math.abs(V.dot(q, X)) - w, Math.abs(V.dot(q, z)) - w, Math.abs(V.dot(q, n)) - 0.009); }; g.b = p.map((v) => v - w * 1.8).concat(p.map((v) => v + w * 1.8)); g.slack = 0;
    pits.push([g, 0.002]); bolts.push([sphere(V.mad(p, n, -0.01), 0.0075), 0.002]);
  }
  return add(carve(f, pits), bolts);
}

/** Straight fingers laid on a ball. */
export const FLAT = { curl: [[6, 10, 6], [7, 11, 6], [8, 12, 7], [11, 14, 8]], spread: [-7, -1, 5, 12], thumb: [[0.82, 0.55, -0.12], [0.66, 0.74, -0.1], [0.45, 0.88, -0.08]] };

/**
 * A woman in the clay of the garden library: a trunk through drawn sections, round arms, hands of the horse tamers. `J` { s, trunk: sections of body.js, chest: { o: pit of the neck, up, front },
 * sh, el, wr, hip, knee, ankle, kneeFront, toe: { L, R }, hand: { L: { dir, back, kind, size }, R }, arm: which side of an upper arm is the biceps }; `breasts` `[[tip, the way it looks, size], ...]`;
 * `head` as from headFrom: { at, R, s }; `feet` which of them are seen.
 */
export function woman({ J, breasts = [], head, feet = ['L', 'R'], turn = 1, stout = 1.16 }) {
  const s = J.s, C = frame(J.chest.o, J.chest.up, J.chest.front), skull = (p) => M3.apply(head.R, V.mul(p, head.s));
  let f = shoulders(trunk(J.trunk), { C, head: head.at, skull, sh: J.sh, el: J.el, s, neck: 0.054, turn, pit: 0.4 });
  for (const [p, o, r = 0.056] of breasts) {
    const n = V.norm(o), c = V.mad(p, n, -r * 0.9), up = [0, 1, 0];
    f = add(f, [[ellipsoid(V.mad(c, up, -0.003), [r, r * 0.98, r], null), 0.022], [ellipsoid(V.add(V.mad(c, n, -r * 0.3), V.mul(up, r * 0.8)), [r * 0.85, r * 0.8, r * 0.6]), 0.045]]);
    f = add(f, [[ellipsoid(V.mad(p, n, -0.002), [0.012, 0.0065, 0.012], M3.alongY(n, [0.1, 1, 0.1])), 0.003], [sphere(V.mad(p, n, 0.0012), 0.0056), 0.003]]);
  }
  const parts = [];
  for (const q of ['L', 'R']) {
    const d = q === 'L' ? 1 : -1, h = J.hand[q], k = h.size || 1, m = V.mad(J.wr[q], V.norm(h.dir), 0.03 * s);
    parts.push([arm({ sh: J.sh[q], el: J.el[q], wr: J.wr[q], into: m, root: C.at(0.075 * d, -0.055, -0.012), front: J.arm?.[q] || [0, 0, 1], s, r: 1.02 }).field, 0.03], [hand(J.wr[q], h.dir, h.back, q === 'L' ? 'R' : 'L', h.kind || FLAT, s * k).field, 0.012]);
    parts.push([leg({ hip: J.hip[q], knee: J.knee[q], ankle: J.ankle[q], front: J.kneeFront[q], side: d, s: s * (feet.includes(q) ? stout : 1), dimples: 0 }).field, 0.04]);
    if (feet.includes(q)) parts.push([J.foot?.[q] || foot(J.ankle[q], J.toe[q], d, 0, s * 1.14), 0.014]);
  }
  return add(f, parts);
}

export { V, M3, sphere, ellipsoid, tube, spline, union, add, carve };
