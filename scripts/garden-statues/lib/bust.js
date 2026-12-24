/**
 * The parts of a bust as clay. A bust is a chest cut off below the breast and at the arms; the head comes from lib/head, the cloth from lib/mantle.js; the socle is drawn by the game itself.
 *
 * Frame: metres, y = 0 where the bust stands on its socle, +z to the front, +x to the figure's left. A bust of the garden is life size or a little more: 0.55 to 0.86 m high, the
 * pit of the neck about 0.21 m under the eyes. In a photograph of the museum the camera stands 2.8 to 2.9 m off, 0.76 m above the foot of the socle, looks down by 5.5 degrees, and its focal length is
 * 2.75 heights of the picture (measured on ЛС-7, ЛС-22 and ЛС-33 with `lookout`): begin with that.
 *
 *   const cam = lookout({ size, points, yaw })                 the camera from the corners of the socle, once; write its `text` down
 *   const chest = torso({ pit, wide, ... })                    { field, C }: C the frame of the chest, C.at(x left, y up, z out of the breast) from the pit of the neck
 *   const cut = silhouette(cam, [[px, py], ...])               the outline of the breast on the photograph: everything outside it is cut away
 *   flesh = add(chest.field, [[head.field, 0.02]])             the neck grows out of the breast; then cloth over it with a join of 2 mm
 *   build = hang(intersect(...), { ... }) or hollow(...)       a closed back in folds, or a back scooped out with a pier
 *
 * The cut:          silhouette (the outline on the photograph), sideCut (from the side), frontCut (from in front, when the photograph looks from the side), planCut (from above: no flat slabs at the arms), bowl (the underside), before(z) (flesh ends in front of a back of cloth)
 * The naked breast: torso, pectorals, ribs, muscles, breast, nipple, armpit, furrow
 * Dress:            tunic (pleated neck with a braid), lace, cuirass (armour, cut square or round at the neck), trim (a border: meander, ribs, tongues), and lib/mantle.js for a toga or a mantle that is one sheet with folds drawn on the photograph
 * Heavy cloth:      swathe (rolls and pits drawn on the photograph: a cloak round shoulders), hang (folds of the back), backCloth (the same behind a thin sheet), band (a strap, a ribbon), crease (one more fold), knot (loops and ends of a knotted cloth)
 * Slits:            mortar (lib/mortar.js): what is narrower than 9 mm between cloth and body is filled up to 2 or 3 mm under its lips, or it is a black line, and a black hole at the middle level
 * Surface:          worked, last of all
 *
 * A module of a bust (statues/<name>.js) exports PERSON, CAM or PHOTOS [{ file, cam, crop }], build({ parts }) -> field with `.head`, CLOSED, BOUNDS [x0, y0, z0, x1, y1, z1], FINE (height above which the cast is finer), SOCLE (from specs.js), RECIPE.
 * Traps: a thin sheet over a body needs clay right under it (offset(body, -0.0012)), or the cut opens holes; a sheet and a body with nearly the same surface make specks; the neck may join with 0.011 only where no cloth is near (0.004 otherwise).
 */
import { V, M3, tube, ellipsoid, sphere, union, add, carve, offset, intersect, displace, smoothstep, noise3, hash, spline, castRay } from '../../horse-tamers/lib/sdf.js';
import { limb } from './anatomy.js';
import { frame, trunk, deltoid, armpit, breast, nipple, furrow, snap, wide } from './body.js';
import { outline } from './sheet.js';
import { tress } from './hair.js';
export { socleMesh } from '../../../src/cities/spb/landmarks/summer-garden/socle.js';
export { breast, nipple, armpit, furrow, snap, frame };
export { mortar } from './mortar.js';

/** `outline` of lib/sheet.js, growing on beyond its table, so that a ray from the camera gets there. */
export function plate(line, g) { const L = outline(line, g), c = [0, 1].flatMap((i) => [Math.min(...line.map((p) => p[i])) - 0.04, Math.max(...line.map((p) => p[i])) + 0.04]); return (u, v) => L(u, v) + 0.9 * Math.hypot(Math.max(0, c[0] - u, u - c[1]), Math.max(0, c[2] - v, v - c[3])); }

/** A closed line with its corners taken off (each keeps its place to a few pixels): a corner of the drawing would run through the whole stone as an edge. */
export const rounded = (line, rounds = 2) => { let l = line; for (let r = 0; r < rounds; r++) l = l.flatMap((p, i) => { const q = l[(i + 1) % l.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(0.3, 0.012 / (d || 1)); return [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]]; }); return l; };

/**
 * What lies inside a line drawn round a part on a photograph, as a field (metres): intersect the clay with it, and the outline is right from there. The line is closed; draw it a little inside where cloth will be laid on top.
 * Cut the BODY with it before the cloth is laid (`inset` 0.01 to 0.015, the thickness of the cloth and half a fold), and only trim the finished bust with a loose one (`inset` -0.004): an outline that slices through a cloth shows its inside at the edge.
 * The line holds in the middle of the depth, at `at`; before and behind it the cut draws in like a pillow, `round` metres at `deep` metres from there (0 near the foot, which must stand), so that the stump of an arm and the flanks end round and not in a saw cut.
 * @param {object} cam photo()  @param {number[][]} line [[px, py], ...]  @param {number[]} at a point in the middle of the part, for the scale and the depth  @param {number} inset metres inside the drawn line
 */
export function silhouette(cam, line, at = [0, 0.3, 0], inset = 0, { round = 0.05, deep = 0.13 } = {}) {
  const mid = cam.project(at)[2], m = mid / cam.focal, L = plate(rounded(line.map(([x, y]) => [x * m, -y * m])), 0.003), q = [0, 0, 0], f = (x, y, z) => { q[0] = x; q[1] = y; q[2] = z; const p = cam.project(q); return p[2] > 0.05 ? L(p[0] * m, -p[1] * m) * 0.92 + inset + pillow((p[2] - mid) / deep, round, y) : 1; };
  f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0.002; return f;
}
/** How far a cut draws in at the share `t` of its depth: nothing in the middle, `round` at the ends, less under 0.06 m where the bust stands. */
const pillow = (t, round, y) => (round ? round * (1 - Math.sqrt(1 - Math.min(1, t * t))) * smoothstep(-0.01, 0.06, y) : 0);
/** The same for the side the museum did not photograph: `line` `[[z, y], ...]` in metres, the bust seen from its left. The default is the common one: full at the breast, drawn in to the slab of the socle. It holds in the middle; `deep` metres to the left and right of it the bust is `round` metres thinner. */
export const PROFILE = [[0.075, -0.01], [0.115, 0.05], [0.15, 0.14], [0.165, 0.25], [0.15, 0.36], [0.13, 0.5], [0.13, 1], [-0.3, 1], [-0.24, 0.5], [-0.19, 0.38], [-0.165, 0.25], [-0.135, 0.1], [-0.09, -0.01]];
export function sideCut(line = PROFILE, inset = 0, { round = 0.045, deep = 0.24 } = {}) { const L = plate(line, 0.004), f = (x, y, z) => L(z, y) * 0.95 + inset + pillow(x / deep, round, y); f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0.002; return f; }
/** The same from in front, needed when the photograph looks at the bust from the side and its outline (`silhouette`) says nothing of the front view: `line` runs [x, y] from the foot up the figure's left side to the neck, `right` the other side (default: the mirror of `line`). */
export function frontCut(line, right = null, inset = 0) { const L = plate(rounded([...line, ...(right || line).map(([x, y]) => [-Math.abs(x), y]).reverse()]), 0.004), f = (x, y, z) => L(x, y) * 0.95 + inset; f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0.002; return f; }

/** What lies in front of the plane z = `z`: a breast whose back is all cloth is cut there, and the cloth goes on behind it. */
export function before(z = -0.1) { const f = (x, y, Z) => z - Z; f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0; return f; }

/** Rounds a bust in plan, so that its outline does not meet its sides at an edge: an ellipse of half axes `a` (across) and `b` (front to back) round z = `z`; `rear`: only what lies behind `z`, for a back that ends in a slab while the front is right. Intersect with it softly. */
export function planCut(a = 0.31, b = 0.2, z = 0, x = 0, { rear = false } = {}) { const m = Math.min(a, b), f = (X, y, Z) => (Math.hypot((X - x) / a, (rear ? Math.min(0, Z - z) : Z - z) / b) - 1) * m; f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0.002; return f; }

/** The underside of a bust: at its foot no wider than an ellipse `a` (across) by `b` (front to back) round (`x`, `z`), opening like a bowl to `wide` by `deep` at `up` metres. No bust hangs over its socle with a flat sawn edge: intersect the finished breast with it (0.02). */
export function bowl({ a = 0.13, b = 0.1, x = 0, z = 0, up = 0.2, wide = 0.4, deep = 0.28 } = {}) { const f = (X, y, Z) => { const t = Math.min(1, Math.max(0, y / up)), k = 1 - (1 - t) ** 1.6, A = a + (wide - a) * k, B = b + (deep - b) * k; return (Math.hypot((X - x) / A, (Z - z) / B) - 1) * Math.min(A, B) * 0.55; }; f.b = [-2, -2, -2, 2, 2, 2]; f.slack = 0.002; return f; }

/**
 * A chest with its shoulders. `pit` the pit of the neck; `wide` from the middle to the joint of the shoulder; `yaw`, `lean` degrees the chest is turned to its left and leans forward; `s` size; `deep` share of its depth;
 * `male` 0..1 muscles of the breast; `bony` 0..1 a starved chest: collar bones, hollows over them; `neck` a stump under the head's own neck (radius, or 0); `raise` how far each shoulder is lifted `[left, right]`;
 * `elbow` `{ L, R }` where the arms run to (metres in the frame of the chest from the joint), `arms: false` none.
 */
export function torso({ pit = [0, 0.42, 0.06], wide: W = 0.172, yaw = 0, lean = 0, roll = 0, s = 1, deep = 1, male = 0.6, bony = 0, neck = 0.052, raise = [0, 0], elbow = {}, arms = true, belly = 1 } = {}) {
  const R = M3.mul(M3.rotY(yaw), M3.mul(M3.rotX(lean), M3.rotZ(-roll))), C = frame(pit, M3.apply(R, [0, 1, 0]), M3.apply(R, [0, 0, 1])), at = (x, y, z) => C.at(x * s, y * s, z * s), k = W / 0.172;
  const row = (y, w, f, b, z = -0.05) => { const c = at(0, y, z); return [c[0], c[1], c[2], w * s * k, f * s * deep, b * s * deep, yaw]; };
  let f = trunk([row(0.012, 0.07, 0.03, 0.055), row(-0.03, 0.135, 0.05, 0.072), row(-0.085, 0.158, 0.083, 0.084), row(-0.16, 0.158, 0.106, 0.088), row(-0.24, 0.148, 0.1 + 0.004 * belly, 0.084), row(-0.33, 0.134, 0.084 + 0.012 * belly, 0.074), row(-0.44, 0.126, 0.08 + 0.012 * belly, 0.07)]);
  const parts = [], sh = {}, el = {};
  for (const [q, d] of [['L', 1], ['R', -1]]) {
    const up = raise[d > 0 ? 0 : 1], S = sh[q] = at(W * d, -0.032 + up, -0.05), E = el[q] = V.add(S, C.dir((elbow[q] || [0.035, -0.26, 0.01]).map((v, i) => v * s * (i ? 1 : d))));
    parts.push([limb([[...at(0.03 * d, 0.012, -0.055), 0.042 * s], [...V.lerp(at(0.05 * d, 0.0, -0.05), S, 0.45), 0.044 * s], [...V.mad(S, C.z, -0.004 * s), 0.05 * s]]), 0.045 * s], [limb([[...at(0.07 * d, -0.1, -0.09), 0.05 * s], [...V.mad(V.lerp(at(0.09 * d, -0.09, -0.08), S, 0.6), C.z, -0.012 * s), 0.046 * s]]), 0.04 * s], [limb([[...at(0.06 * d, -0.09, -0.01), 0.044 * s], [...V.lerp(at(0.09 * d, -0.08, -0.012), S, 0.62), 0.04 * s]]), 0.04 * s]);
    if (arms) parts.push([limb([[...S, 0.05 * s], [...V.lerp(S, E, 0.35), 0.049 * s], [...V.lerp(S, E, 0.7), 0.046 * s], [...E, 0.043 * s]]), 0.03 * s], [deltoid(C, S, E, d, s * (1 - 0.1 * bony), 1 + 0.3 * male), 0.034 * s]);
    parts.push([limb([[...at(0.013 * d, -0.002, 0.0), (0.0075 + 0.0015 * bony) * s], [...V.add(V.lerp(at(0.013 * d, 0.004, 0.0), S, 0.5), C.dir([0, 0.03 * s, (0.012 + 0.008 * bony) * s])), (0.0075 + 0.001 * bony) * s], [...V.add(S, C.dir([-0.01 * d * s, 0.036 * s, 0.004 * s])), 0.01 * s]]), (0.024 - 0.012 * bony) * s]);   // the collar bone
    if (male) parts.push([wide(ellipsoid(at(0.078 * d, -0.115, 0.012), [0.078 * s, 0.058 * s, 0.04 * s * (0.8 + 0.3 * male)], M3.mul(C.R, M3.rotZ(-14 * d)))), 0.03 * s], [limb([[...at(0.03 * d, -0.07, 0.02), 0.022 * s], [...V.lerp(at(0.07 * d, -0.075, 0.015), S, 0.55), 0.03 * s], [...V.lerp(S, E, 0.32), 0.024 * s]]), 0.028 * s]);
  }
  if (neck) parts.push([limb([[...at(0, -0.05, -0.035), (neck + 0.012) * s], [...at(0, 0.03, -0.045), neck * s]]), 0.04 * s]);
  f = add(f, parts);
  const cuts = [[ellipsoid(V.mad(snap(f, at(0, 0.004, 0.03)), C.z, 0.004 * s), [0.013 * s, 0.0105 * s, 0.0075 * s], C.R), 0.009 * s]];
  for (const d of [1, -1]) if (bony) cuts.push([wide(ellipsoid(at(0.062 * d, 0.028, -0.002), [0.04 * s, 0.016 * s, 0.022 * s * bony], M3.mul(C.R, M3.rotZ(-8 * d)))), 0.022 * s]);
  return { field: carve(f, cuts), C, at, sh, el, s };
}

/** The lines of a man's breast on a torso: the lower edge of the muscle, the groove down the middle, the fold of the armpit, nipples; `k` how deep. Cuts and pads for `muscles`. */
export function pectorals(T, { k = 1, y = 0, tips = true, open = [0, 0] } = {}) {
  const { at, s, field: f, sh, el } = T, cuts = [furrow(f, [at(0, -0.03, 0.06), at(0, -0.1, 0.07), at(0, -0.19 + y, 0.07)], 0.006 * s * k, 0.022 * s, 0.35)], pads = [];
  for (const [q, d] of [['L', 1], ['R', -1]]) {
    cuts.push(furrow(f, [at(0.012 * d, -0.182 + y, 0.08), at(0.06 * d, -0.192 + y, 0.075), at(0.115 * d, -0.168 + y, 0.05), at(0.15 * d, -0.115 + y, 0.02)], 0.0075 * s * k, 0.028 * s, 0.3));
    cuts.push(armpit(f, [[V.add(V.lerp(sh[q], el[q], 0.12), V.sub(at(-0.036 * d, -0.01, 0.05), at(0, 0, 0))), 0.2], [V.add(V.lerp(sh[q], el[q], 0.38), V.sub(at(-0.042 * d, 0, 0.04), at(0, 0, 0))), 1], [V.add(V.lerp(sh[q], el[q], 0.7), V.sub(at(-0.046 * d, 0, 0.03), at(0, 0, 0))), 1]], 0.009 * s, 0.018 * s));
    if (tips && !open[d > 0 ? 0 : 1]) pads.push(...nipple(f, at(0.092 * d, -0.158 + y, 0.08), T.C.z, 0.9));
  }
  return { cuts, pads };
}
/** Ribs under the skin, `n` of them from `y0` down, `step` apart: a hollow between every two, from the breast bone out and down; `k` how deep. Cuts. */
export function ribs(T, { n = 6, y0 = -0.075, step = 0.031, k = 1, from = 0.028, to = 0.13, fall = 0.035, side = [1, -1] } = {}) {
  const { at, s, field: f } = T; return side.flatMap((d) => Array.from({ length: n }, (_, i) => { const y = y0 - step * i, j = 1 + 0.2 * (hash(i, d + 3, 7) - 0.5); return furrow(f, [at(from * d, y, 0.08), at((from + (to - from) * 0.4) * d, y - 0.003 * j, 0.08), at((from + (to - from) * 0.75) * d, y - fall * 0.45, 0.06), at(to * d, y - fall * j, 0.03)], 0.0055 * s * k * j, 0.017 * s, 0.25); }));
}
/** Lay muscles into a chest: the cuts, then the pads. */
export const muscles = (f, ...lists) => add(carve(f, lists.flatMap((l) => (Array.isArray(l) ? l : l.cuts))), lists.flatMap((l) => (Array.isArray(l) ? [] : l.pads || [])));

/**
 * The back of a bust scooped out as the carvers do it, so that a wall of `wall` metres stays in front and at the sides and a pier in the middle carries the head. `y` [from, to] heights, `deep` how far in from the back, `wide` half width,
 * `pier` half width of the pier (0 = none), `closed` true leaves the back as it is.
 */
export function hollow(f, { y = [0.02, 0.36], deep = 0.1, wide: W = 0.15, back = -0.16, pier = 0.045, closed = false } = {}) {
  if (closed) return f; const c = [0, (y[0] + y[1]) / 2, back], cave = ellipsoid(c, [W, (y[1] - y[0]) / 2, deep]);
  return carve(f, [[pier ? carve(cave, [[tube([[0, y[0] - 0.1, back + deep * 0.62, pier], [0, y[1] + 0.1, back + deep * 0.5, pier * 1.15]]), 0.03]]) : cave, 0.012]]);
}

/**
 * The hem of a tunic round the neck: cloth `thick` metres over the chest below a line `edge` [[x, y], ...] in the frame of the chest (left to right over the front), its first `band` metres in small pleats, then a braid of scrolls.
 * `pleat` metres from one to the next.
 */
export function tunic(T, { edge, thick = 0.005, band = 0.024, pleat = 0.011, braid = 0.026, deep = 0.0022, behind = -0.02 }) {
  const { C, field } = T, e = spline(edge.map(([x, y]) => [x, y, 0]), 40), cloth = offset(field, thick), line = (x) => { if (x <= e[0][0]) return [e[0][1], 1]; for (let i = 1; i < e.length; i++) if (x <= e[i][0]) { const t = (x - e[i - 1][0]) / (e[i][0] - e[i - 1][0]), sl = (e[i][1] - e[i - 1][1]) / (e[i][0] - e[i - 1][0]); return [e[i - 1][1] + (e[i][1] - e[i - 1][1]) * t, Math.sqrt(1 + sl * sl)]; } return [e[e.length - 1][1], 1]; };
  const f = (x, y, z, lim) => {
    const p = [x - C.o[0], y - C.o[1], z - C.o[2]], a = V.dot(p, C.x), b = V.dot(p, C.y), c = V.dot(p, C.z); let d = cloth(x, y, z, lim); if (c < behind || d > 0.02) return Math.max(d, c < behind ? -1 : (b - line(a)[0]) * 0.8);
    const [l, sl] = line(a), v = (l - b) / sl; if (v > -0.004 && d > -0.012) {
      const w = 1 - Math.min(1, Math.abs(d) / 0.012); let h = 0;
      if (v < band) h = deep * (Math.abs(Math.sin(Math.PI * a / pleat + 0.6 * noise3(a * 60, 3, 0))) - 0.55) * smoothstep(0, 0.004, band - v) - 0.0012 * smoothstep(band - 0.004, band, v);
      else if (v < band + braid) { const u = (v - band) / braid, q = a / (braid * 0.95), i = Math.floor(q), r = Math.hypot((q - i - 0.5) * 0.95, u - 0.5), an = Math.atan2(u - 0.5, (q - i - 0.5) * (i % 2 ? 1 : -1)); h = 0.6 * deep * (r < 0.42 ? Math.cos(6.2832 * (r * 3.4 - an / 6.2832)) : -0.6) + (u < 0.1 || u > 0.9 ? 0.6 * deep : 0); }
      d -= h * w;
    }
    const k = 0.004, g = (b - l) * 0.8, m = k - Math.abs(d - g); return m <= 0 ? Math.max(d, g) : Math.max(d, g) + m * m / (4 * k);
  };
  f.b = cloth.b; f.slack = (field.slack || 0) + deep + 0.001; return f;
}

/**
 * A border of lace drawn on a photograph: a thin strip `w` metres wide (half) along `pts` pixels, its free edge in scallops, pierced with two rows of eyelets and small flowers between them.
 */
export function lace(f, cam, pts, { w = 0.018, thick = 0.0035, step = 0.0125, side = 1 } = {}) {
  const P = spline(pts.map(([x, y]) => { const q = cam.onto(f, x, y); if (!q) throw new Error(`the pixel ${x},${y} is beside the clay`); return q; }), pts.length * 8), len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + V.dist(P[i], P[i - 1])); const L = len[P.length - 1], n = Math.round(L / step), e = 0.004, out = (p) => V.norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);
  const at = (d, v) => { let i = 1; while (i < P.length - 1 && len[i] < d) i++; const p = V.lerp(P[i - 1], P[i], Math.min(1, (d - len[i - 1]) / (len[i] - len[i - 1] || 1))), N = out(p), D = V.norm(V.sub(P[i], P[i - 1])), S = V.norm(V.cross(N, D)); return snap(f, V.mad(p, S, v * side)); }, cloth = offset(f, thick), pads = [], holes = [];
  // the ground of it: balls of cloth side by side, cut to a skin of `thick` over the body
  for (let i = 0; i <= n * 2; i++) for (const v of [-0.55, 0.15]) pads.push(sphere(at(i / 2 / n * L, v * w), w * 0.62)); for (let i = 0; i < n; i++) pads.push(sphere(at((i + 0.5) / n * L, 0.72 * w), step * 0.52));
  for (let i = 0; i < n; i++) { const d = (i + 0.5) / n * L; holes.push([sphere(V.mad(at(d, 0.82 * w), out(at(d, 0.82 * w)), thick), 0.0022), 0.0006]); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832 + i, q = at(d + Math.cos(a) * 0.0042 + (i % 2) * 0.002, 0.18 * w + Math.sin(a) * 0.0042); holes.push([sphere(V.mad(q, out(q), thick), 0.0014), 0.0005]); } const q = at(i / n * L, -0.35 * w); holes.push([sphere(V.mad(q, out(q), thick), 0.0018), 0.0006]); }
  return carve(intersect(cloth, union(0.002, ...pads), 0.0015), holes);
}

/**
 * Heavy drilled cloth, as the workshops cut it for a cloak: thick soft rolls side by side, and hollows drilled deep between and into them. `rolls` `[[[px, py, half width in px, lift 0..1?], ...], ...]` and `pits` `[[px, py, half width, half length, turn in degrees, depth 0..1?], ...]`
 * in pixels of the photograph; a point beside the outline of `f` lies where its line of sight comes nearest to it. `lift` is how much of its half width a roll stands proud (0.35), `k` how softly rolls join (metres).
 */
export function swathe(f, cam, { rolls = [], pits = [], k = 0.009, flat = 0.8, z = [-0.24, 0.24] }) {
  const near = (px, py) => { const { o, d } = cam.ray(px, py), t0 = (z[1] - o[2]) / d[2], t1 = (z[0] - o[2]) / d[2]; let best = t0, least = 1e9; for (let i = 0; i <= 90; i++) { const t = t0 + (t1 - t0) * i / 90, p = V.mad(o, d, t), v = f(p[0], p[1], p[2], 0.3); if (v < least) { least = v; best = t; } if (v <= 0) { let a = t - (t1 - t0) / 90, b = t; for (let j = 0; j < 12; j++) { const m = (a + b) / 2, q = V.mad(o, d, m); if (f(q[0], q[1], q[2], 0.3) > 0) a = m; else b = m; } best = (a + b) / 2; break; } } const p = V.mad(o, d, best), e = 0.004, g = V.norm([f(p[0] + e, p[1], p[2], 0.3) - f(p[0] - e, p[1], p[2], 0.3), f(p[0], p[1] + e, p[2], 0.3) - f(p[0], p[1] - e, p[2], 0.3), f(p[0], p[1], p[2] + e, 0.3) - f(p[0], p[1], p[2] - e, 0.3)]); return { p, d, g, off: Math.max(0, least), m: best / cam.focal }; };
  const parts = rolls.map((line) => limb(line.map(([x, y, w, l = 0.35]) => { const q = near(x, y), r = w * q.m, c = V.mad(q.p, q.g, (l * 2 - 1) * r * flat); return [...(q.off > 0.4 * r ? V.mad(c, q.g, 0.4 * r - q.off) : c), r]; })));
  const cloth = union(k, ...parts), whole = union(0.004, f, cloth);
  return add(carve(cloth, pits.map(([x, y, a, b, turn = 0, deep = 0.7]) => { const { o, d } = cam.ray(x, y), t = castRay((X, Y, Z) => whole(X, Y, Z), o, d, 9) ?? 0; const p = V.mad(o, d, t), m = t / cam.focal, u = turn * Math.PI / 180, up = V.norm(V.add(V.mul(cam.up, Math.cos(u)), V.mul(V.cross(d, cam.up), Math.sin(u)))), n = V.norm(V.sub(V.mul(d, -1), V.mul(up, -V.dot(d, up)))); const R = M3.fromAxes(V.cross(up, n), up, n), w = Math.min(a, b), l = Math.max(a, b);
    // the drill went in last, at the bottom of a soft valley that runs out at both ends
    return [[ellipsoid(V.mad(p, d, -0.35 * w * m), [a * m * (a < b ? 2 : 1.7), b * m * (a < b ? 1.7 : 2), w * m * (0.9 + 0.5 * deep)], R), 0.012], [ellipsoid(V.mad(p, d, (0.5 + 0.4 * deep) * w * m), [a * m * 0.86, b * m * 0.86, (0.5 * w + 0.5 * l) * m * deep * 1.4], R), 0.006]]; }).flat()), []);
}

/**
 * Folds that hang where no photograph shows them, behind and at the sides of a cloth: `f` swells and sinks along lines that run down from the neck and spread (`spread`: how much wider they lie at the foot). `az` [from, to] degrees round the axis at z = `z`
 * (0 = the front, 90 = the figure's left, 180 = the back, going up past 180), `y` [from, to] heights, `wide` metres of a fold, `amp` metres. Every fold has a width, a lean and a depth of its own; some die out on the way up, some on the way down, and a third of them is hardly there: folds that all run from neck to foot make a scallop shell. The flesh must end in front of it (`before`), or it covers the folds.
 */
export function hang(f, { az = [90, 270], y = [0.02, 0.42], wide: W = 0.05, amp = 0.007, spread = 0.7, z: zc = -0.02, back = -0.11, seed = 1, soft = 18 } = {}) {
  const d = (X, Y, Z) => {
    let a = Math.atan2(X, Z - zc) * 57.29578; if (a < az[0] - soft) a += 360; const w = smoothstep(az[0] - soft, az[0] + soft, a) * (1 - smoothstep(az[1] - soft, az[1] + soft, a)) * smoothstep(y[0] - 0.03, y[0] + 0.03, Y) * (1 - smoothstep(y[1] - 0.05, y[1] + 0.02, Y)); if (w <= 0) return 0;
    const s = X + Math.sign(X) * Math.max(0, Z - back) * smoothstep(0, 0.07, Math.abs(X)), u = s / (W * (1 + spread * (0.5 - (Y - y[0]) / (y[1] - y[0])))) + 0.8 * noise3(X * 5, Y * 4, seed) + seed * 0.37, i = Math.floor(u), t = u - i, up = (Y - y[0]) / (y[1] - y[0]), e = hash(i, 11, seed), h = (0.12 + 1.15 * hash(i, 5, seed) ** 1.6) * (e < 0.45 ? 1 - 0.8 * smoothstep(0.3 + e, 0.75 + e, up) : e > 0.75 ? 0.25 + 0.75 * smoothstep(e - 0.65, e - 0.2, up) : 1), q = 0.36 + 0.4 * hash(i, 9, seed);
    return amp * w * (h * Math.pow(Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(q))), 0.8) - 0.45);
  };
  const g = (X, Y, Z, lim = 1e9) => { const v = f(X, Y, Z, lim + 2 * amp); return v > 4 * amp || v < -4 * amp ? v : v - d(X, Y, Z); }; g.b = f.b && f.b.map((v, i) => v + (i < 3 ? -amp : amp)); g.slack = (f.slack || 0) + 2 * amp; return g;
}

/**
 * The back of a cloth as a solid of its own, in folds (`hang`): `f` (the body and what the cloth hangs on) `lift` metres thicker (0.02: a mantle stands 10 to 13 mm off what it hangs on, and the folds must stay outside it), behind the plane z = `z` and below the height `top` in the middle, 7 cm less at the shoulders. Join it with a bust whose cloth is a thin sheet (`mantle`): folds cut into the
 * sheet itself would open it. The other options are those of `hang`.
 */
export function backCloth(f, { z = -0.07, lift = 0.021, top = 0.42, ...o } = {}) {
  const lid = (x, y) => (y - top + 1.7 * x * x) * 0.85, behind = (x, y, Z) => Z - z; lid.b = behind.b = [-2, -2, -2, 2, 2, 2]; lid.slack = behind.slack = 0;
  return hang(intersect(intersect(offset(f, lift), behind, 0.014), lid, 0.034), { az: [95, 265], y: [0.01, top - 0.01], wide: 0.07, amp: 0.012, spread: 0.8, z, back: z - 0.1, ...o });
}

/** A flat band laid on `f` through `pts`: a strap, a baldric, a ribbon, the twisted end of a mantle. `w` half width (a number or one a point), `thick` share, `folds` grooves along it, `lift` metres over the skin, `free` points not laid down (index list). */
export function band(f, pts, w = 0.012, { thick = 0.3, folds = 0, lift = 0.001, deep = 0.0012, twist = 0, seed = 1, free = [], steps = 10 } = {}) {
  const P = pts.map((p, i) => { const g = (e) => V.norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]), hw = Array.isArray(w) ? w[i] : w; if (free.includes(i)) return [...p, hw]; const q = snap(f, p); return [...V.mad(q, g(0.004), lift), hw]; });
  const out = (p) => { const e = 0.004; return [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]; };
  return tress(P, out, { flat: thick, strands: Math.max(1, folds), deep: folds ? deep : 0.0002, wave: folds ? 0.1 : 0, waves: 1, twist, steps, seed });
}

/**
 * A roll of cloth drawn on a photograph: `pts` `[[px, py, half width mm, lift mm], ...]` fall on `f` through `cam` (a pixel beside the body: give `[x, y, z, w, lift]` in metres and mm instead). `keen` 0..1 how sharp its crest is, `strands` small folds along it.
 */
export function crease(f, cam, pts, { keen = 0.5, strands = 1, deep = 0.0012, steps = 8, seed = 1, twist = 0 } = {}) {
  const e = 0.004, out = (p) => [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)];
  const P = pts.map((p) => { const q = p.length > 4 ? snap(f, p.slice(0, 3)) : cam.onto(f, p[0], p[1]); if (!q) throw new Error(`the pixel ${p} is beside the clay`); const [w, l = 0] = p.slice(p.length > 4 ? 3 : 2); return [...V.mad(q, V.norm(out(q)), (l - w * (0.75 - 0.35 * keen)) / 1000), w / 1000]; });
  return tress(P, out, { flat: 0.75, strands, deep: strands > 1 ? deep : 0.0002, wave: 0.1, waves: 1, twist, steps, seed });
}

/**
 * A knot of cloth: a wrap round the middle, loops that stand out with a deep hollow in each, ends that hang down.
 * `at` its middle, `out` away from the body, `r` metres, `loops` `[[degrees clockwise from the top, length in r, width in r], ...]`, `ends` `[[degrees, length in r, width in r], ...]`.
 */
export function knot({ at, out = [0, 0, 1], up = [0, 1, 0], r = 0.035, loops = [[-55, 1.5, 0.75], [50, 1.5, 0.7]], ends = [[165, 2.6, 0.5], [200, 2.8, 0.55]], seed = 1 }) {
  const F = frame(at, up, out), P = (a, l, z = 0) => { const t = a * Math.PI / 180; return F.at(Math.sin(t) * l * r * -1, Math.cos(t) * l * r, z * r); }, parts = [], cuts = [];
  parts.push([wide(ellipsoid(F.at(0, 0, 0.28 * r), [0.42 * r, 0.5 * r, 0.42 * r], F.R), 0.01), 0.006]);
  loops.forEach(([a, l, w], i) => {
    const j = 1 + 0.25 * (hash(i, 2, seed) - 0.5), up2 = V.sub(P(a, 1), F.o), y = V.norm(up2), R = M3.fromAxes(V.cross(y, F.z), y, F.z), c = P(a, 0.35 + l * 0.42, 0.3 * j);
    parts.push([wide(ellipsoid(c, [w * r * 0.62, l * r * 0.55, w * r * 0.62], R), 0.01), 0.004]);
    // the mouth of the loop: a hollow that looks forwards and down
    cuts.push([ellipsoid(V.add(P(a, 0.42 + l * 0.44, 0.75 * j), [0, 0, 0]), [w * r * 0.3, l * r * 0.32, w * r * 0.55], R), 0.004]);
    for (const q of [-1, 1]) cuts.push([limb([[...V.add(P(a, 0.4, 0.62), V.mul(R.length ? M3.apply(R, [1, 0, 0]) : F.x, q * 0.2 * w * r)), 0.05 * r], [...V.add(P(a, 0.3 + l * 0.6, 0.72 * j), V.mul(M3.apply(R, [1, 0, 0]), q * 0.42 * w * r)), 0.075 * r], [...V.add(P(a, 0.3 + l * 0.95, 0.3), V.mul(M3.apply(R, [1, 0, 0]), q * 0.36 * w * r)), 0.04 * r]]), 0.004]);
  });
  const tails = ends.map(([a, l, w], i) => tress([[...P(a, 0.2, 0.2), w * r * 0.5], [...P(a - 6, l * 0.35, 0.42), w * r * 0.85], [...P(a + 5 * (hash(i, 5, seed) - 0.5) * 2, l * 0.7, 0.32), w * r * 1.05], [...P(a, l, 0.2), w * r * 1.1]], () => F.z, { flat: 0.5, strands: 3, deep: 0.16 * r * w * 1.6, wave: 0.25, waves: 0.7, twist: 10, steps: 12, phase: i * 2, seed: seed + i }));
  return add(carve(union(0.004, ...parts.map((p) => p[0])), cuts), tails.map((t) => [t, 0.003]));
}

const KEY = [[1, 1, 1, 0], [1, 0, 1, 0], [1, 0, 1, 1]];
/**
 * A border that lies flat on `f` along `pts` (points in metres; they are laid on the surface): the woven or embossed edge of a cuirass, a collar, a lapel, a shoulder strap. `w` half width, `thick` metres over the skin, `step` metres from one motif to the next, `deep` metres of relief;
 * `kind` 'key' (a meander between two rims: ЛС-10, ЛС-87), 'rib' (small ribs across: the lapel of ЛС-16), 'tongues' (a row of leather tongues hanging from the line to the side `v` > 0), 'plain' (two rims). Laid over the skin with `add(f, [[trim(...), 0.0008]])`.
 */
export function trim(f, pts, { w = 0.014, thick = 0.0035, step = 0.024, deep = 0.0014, kind = 'key', sharp = false } = {}) {
  const P = (sharp ? pts.flatMap((p, i) => (i ? Array.from({ length: 6 }, (_, k) => V.lerp(pts[i - 1], p, (k + 1) / 6)) : [p])) : spline(pts, pts.length * 6)).map((p) => snap(f, p)), e = 0.004, n = P.length - 1, L = [0]; for (let i = 1; i <= n; i++) L.push(L[i - 1] + V.dist(P[i], P[i - 1]));
  const out = P.map((p) => V.norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)])), dir = P.slice(1).map((p, i) => V.norm(V.sub(p, P[i]))), pat = (s, v) => {
    const a = Math.abs(v) / w; if (kind === 'rib') return 0.75 * Math.cos(6.2832 * s / step) - 0.25; if (kind === 'tongues') { const u = Math.abs((((s / step) % 1) + 1) % 1 - 0.5) * 2; return 1 - 1.8 * smoothstep(0.74, 0.95, u) - 2.6 * smoothstep(0.55, 0.62, Math.hypot(Math.max(0, v / w - 0.4), u * 0.55)); }
    const rim = smoothstep(0.76, 0.82, a); if (rim > 0.99 || kind === 'plain') return rim * 2 - 1; const u = (((s / step) % 1) + 1) % 1 * 4, y = Math.min(2.99, Math.max(0, (v / w / 0.66 + 1) * 1.5)), on = (c, r) => (r < 0 || r > 2 ? 0 : KEY[r][((c % 4) + 4) % 4]), c = Math.floor(u - 0.5), r = Math.floor(y - 0.5), s1 = smoothstep(0.32, 0.68, u - 0.5 - c), s2 = smoothstep(0.32, 0.68, y - 0.5 - r);
    return Math.max(rim * 2 - 1, a > 0.7 ? -1 : 2 * ((on(c, r) * (1 - s1) + on(c + 1, r) * s1) * (1 - s2) + (on(c, r + 1) * (1 - s1) + on(c + 1, r + 1) * s1) * s2) - 1);
  };
  const box = [0, 1, 2].map((c) => [Math.min(...P.map((p) => p[c])) - 2 * w - thick, Math.max(...P.map((p) => p[c])) + 2 * w + thick]), g = (x, y, z, lim = 1e9) => {
    const far = Math.max(box[0][0] - x, x - box[0][1], box[1][0] - y, y - box[1][1], box[2][0] - z, z - box[2][1]); if (far > 0.006) return far; const d = f(x, y, z, lim) - thick; let best = 1e9, s = 0, v = 0, end = 0;
    for (let i = 0; i < n; i++) { const p = P[i], u = dir[i], q = [x - p[0], y - p[1], z - p[2]], l = L[i + 1] - L[i], t0 = V.dot(q, u), t = Math.max(0, Math.min(l, t0)), D = [q[0] - u[0] * t, q[1] - u[1] * t, q[2] - u[2] * t], N = out[i], h = V.dot(D, N), r = D[0] * D[0] + D[1] * D[1] + D[2] * D[2] - h * h; if (r < best) { best = r; s = L[i] + t; v = V.dot(D, V.cross(N, u)); end = (i === 0 && t0 < 0) || (i === n - 1 && t0 > l) ? 1 : 0; } }
    const across = Math.sqrt(Math.max(0, best)), edge = (end ? Math.max(across, Math.abs(v)) + 0 : across) - (end ? 0 : w), m = Math.max(d - (Math.abs(d) < 0.008 && edge < 0.002 ? deep * pat(s, v) * 0.5 : 0), edge * 0.8); return m;
  };
  g.b = box.map((b) => b[0]).concat(box.map((b) => b[1])); g.slack = (f.slack || 0) + deep + 0.001; return g;
}

/**
 * A cuirass over a chest: a shell `thick` over the skin with its neck cut out, the muscles beaten into it (`pectorals` of the torso itself show through), a fringe of leather tongues at the arms (`tongues` round an arm). The chest itself is in it: take the result in place of `T.field`.
 * `cut` 'square' (ЛС-10, ЛС-37, ЛС-87: the neck cut square, a broad border with a meander along it that runs up into the shoulder straps) or 'round' (a rolled edge, narrow straps with a ring and a tie). `neck` half the width of the opening, `drop` how far below the pit of the neck it reaches (shares of the
 * size of the chest). The edge of the arm hole is a roll; the sleeve below it comes from the tongues. What is told of one man alone (a gorgon, a scalloped edge) is added on top with `limb`, `trim` and `ellipsoid` through `CAM.onto`.
 */
export function cuirass(T, { thick = 0.007, cut = 'square', neck = cut === 'square' ? 0.066 : 0.085, drop = cut === 'square' ? 0.075 : 0.055, strap: sw = 0.017, border = 0.0155, tongues = 8, kind = 'key' } = {}) {
  const { field: f, at, s, sh, el, C } = T, S = offset(f, thick), arm = ['L', 'R'].map((q) => ellipsoid(V.mad(V.lerp(sh[q], el[q], 0.34), V.norm(V.sub(el[q], sh[q])), 0.2 * s), [0.095 * s, 0.2 * s, 0.11 * s], C.R)), more = [];
  const plane = (d, o) => { const h = (x, y, z) => (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2]; h.b = [-2, -2, -2, 2, 2, 2]; h.slack = 0; return h; };
  const hole = cut === 'square' ? intersect(intersect(plane(C.x, at(neck, 0, 0)), plane(V.mul(C.x, -1), at(-neck, 0, 0)), 0.004), intersect(plane(V.mul(C.y, -1), at(0, -drop, 0)), plane(V.mul(C.z, -1), at(0, 0, -0.07)), 0.004), 0.004) : ellipsoid(at(0, 0.02, 0.01), [neck * s, (drop + 0.02) * s, 0.12 * s], C.R);
  const shell = carve(S, [[hole, 0.002], ...arm.map((a) => [a, 0.004])]);
  // the roll round the arm hole, the leather tongues under it, a second row of them behind the first
  for (const q of ['L', 'R']) {
    const ax = V.norm(V.sub(el[q], sh[q])), u = V.norm(V.cross(ax, C.z)), w = V.cross(u, ax), ring = (t, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 6.2832, c = V.lerp(sh[q], el[q], t); return V.add(c, V.add(V.mul(u, Math.cos(a) * 0.056 * s), V.mul(w, Math.sin(a) * 0.056 * s))); });
    const bare = limb([[...sh[q], 0.05 * s], [...V.lerp(sh[q], el[q], 0.35), 0.0505 * s], [...V.lerp(sh[q], el[q], 0.7), 0.047 * s], [...el[q], 0.043 * s]]);
    more.push([limb(ring(0.36).map((p) => [...snap(bare, p), 0.0075 * s])), 0.002]); const n = 0.32 / tongues * s; more.push([trim(offset(bare, 0.001), ring(0.56).reverse(), { w: 0.042 * s, thick: 0.0055, step: n, deep: 0.005, kind: 'tongues' }), 0.0008]);
  }
  if (cut === 'square') {
    const n = neck + border * 0.95, b = drop + border * 0.95; more.push([trim(S, [at(-neck - border, -b, 0.09), at(0, -b, 0.1), at(neck + border, -b, 0.09)], { w: border * s, thick: 0.004, kind, step: 0.027 * s }), 0.0008]);
    for (const d of [1, -1]) more.push([trim(S, [at(n * d, 0.05, -0.06), at(n * d, 0.045, -0.02), at(n * d, -0.01, 0.03), at(n * d, -0.05, 0.06), at(n * d, -b - 0.012, 0.085)], { w: sw * s, thick: 0.006, kind, step: 0.027 * s }), 0.0008]);
  } else {
    more.push([tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32 - 0.5) * 2.5 + Math.PI, p = snap(S, at(-Math.sin(a) * neck, 0.02 + Math.cos(a) * (drop + 0.02), 0.07)); return [...p, 0.0045 * s]; })), 0.003]);
    for (const d of [1, -1]) {
      more.push([band(S, [at(0.1 * d, 0.01, -0.08), at(0.1 * d, 0.03, -0.045), at(0.098 * d, 0.0, 0.0), at(0.088 * d, -0.055, 0.05), at(0.082 * d, -0.085, 0.07)], 0.022 * s, { thick: 0.22, lift: 0.004 }), 0.0015]);
      const ring = snap(S, at(0.082 * d, -0.095, 0.08)); more.push([tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.2832; return [...V.add(ring, C.dir([Math.cos(a) * 0.0095 * s, Math.sin(a) * 0.0095 * s, 0.004 * s])), 0.0026 * s]; })), 0.0008], [knot({ at: V.add(snap(S, at(0.078 * d, -0.125, 0.08)), C.dir([0, 0, 0.003])), out: C.z, r: 0.013 * s, seed: d + 2 }), 0.0015]);
    }
  }
  return add(add(f, [[shell, 0.0012]]), more);
}

/** What the hand leaves: nothing on a bust is quite even. */
export const worked = (f, a = 0.0004) => displace(f, (x, y, z) => a * (noise3(x * 35, y * 30, z * 35) + 0.5 * noise3(x * 95 + 5, y * 85, z * 95)), a * 1.5, 0.006);
export { sphere, ellipsoid, tube, union, add, carve, offset, intersect, V, M3, limb };
