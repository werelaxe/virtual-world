/**
 * The bronze eagles of the monuments as fields of clay, each after a photograph of its own original: the eagle on the attic of Singer House with its
 * drapery and olive branch, the two-headed eagles at the corners of the Alexander Column, those on the obelisks of Trinity Bridge, the gilt one of the
 * Rumyantsev obelisk. scripts/beasts/eagles-bake.mjs casts and thins them.
 *
 * Unit: the bird from its soles to the crown of its head; y up, z forward, x to its left. A wing is written as it is seen from the front (`fly`): the
 * roots of the long feathers along the arm, the way each points and how long it is; the rows of coverts lie over their roots on both faces, small round
 * feathers over the arm, and the whole wing leans back from the shoulder by `sweep`.
 */
import { V, M3, sphere, ellipsoid, cone, tube, spline, union, add, carve, intersect, move, scale, hash, smoothstep, box } from '../horse-tamers/lib/sdf.js';
import { lock, lay } from './lions/hair.js';

const T = (p, n = 6, o) => tube(spline(p, (p.length - 1) * n), o), D2 = Math.PI / 180, both = (f) => [-1, 1].flatMap(f);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A list of control rows read at 0..1. */
const read = (rows, t) => { const u = Math.min(rows.length - 1 - 1e-9, Math.max(0, t * (rows.length - 1))), i = Math.floor(u); return lerp(rows[i], rows[i + 1], u - i); };

/** One feather: a thin blade with a rib along the middle, round at the end, bowed by `bow` along `n`. */
function plume(a, b, w, n, { bow = 0, side = [0, 0, 0], thick = 0.22, blunt = 1, cut = 0.09 } = {}) {
  const P = [[0, 0.55], [0.2, 0.86], [0.45, 1], [0.7, 0.98], [0.9, blunt > 0.5 ? 0.86 : 0.6], [1, blunt > 0.5 ? 0.5 : 0.12]];
  return lock(P.map(([t, k]) => { const c = V.add(V.mad(V.lerp(a, b, t), n, bow * Math.sin(t * Math.PI * 0.75)), V.mul(side, Math.sin(t * Math.PI))); return [...c, w * k, ...n]; }), { strands: 2, high: thick, cut });
}

/**
 * A wing of the left side (turned over for the right one).
 * @param {{fly: number[][], count: number, w: number[], sweep: number, bend?: number, rows?: number[][], arm: number[][]}} o `fly`: rows `[x, y, degrees, length]` from the
 *   body to the tip (0 = straight out, 90 = up); `w`: half the width of the first and of the last feather; `rows`: coverts `[length, count, half width]`, lengths
 *   against the long feather there; `arm`: `[x, y, r]`; `bend`: how far the tips come forward
 */
function wing(s, o) {
  const cs = Math.cos(o.sweep * D2), sn = Math.sin(o.sweep * D2), x0 = 0.12, z0 = o.z ?? -0.03;
  // a point of the front view on the leaning wing; the face of the wing looks forward and outward
  const at = (x, y, z = 0) => { const u = x - x0; return [s * (x0 + u * cs + z * sn), y, z0 - u * sn + z * cs + (o.bend || 0) * u * u]; };
  const N = [s * sn, 0, cs], parts = [], K = 0.006;
  const blade = (t, len, w, z, k, turn = 0) => {
    const [x, y, deg, L] = read(o.fly, t), a = (deg + turn) * D2, d = [Math.cos(a), Math.sin(a)], l = L * len, p = at(x, y, z), q = at(x + d[0] * l, y + d[1] * l, z * 0.5);
    // (every blade lies a little aslant, its edge under the next one)
    const side = V.norm(V.sub(at(x - d[1], y + d[0]), at(x, y))), n = V.norm(V.add(N, V.mul(side, -0.22 * k)));
    parts.push([plume(p, q, w, z < 0 ? V.mul(n, -1) : n, { bow: z === 0 ? 0 : 0.01, side: V.mul(side, (o.curve || 0) * l), blunt: o.blunt ?? 1 }), K]);
  };
  for (let i = 0; i < o.count; i++) { const t = i / (o.count - 1); blade(t, 1, o.w[0] + (o.w[1] - o.w[0]) * t, (i % 2 ? 0.004 : -0.004), 1); }
  (o.rows || [[0.56, 13, 0.05], [0.36, 13, 0.043], [0.22, 12, 0.036]]).forEach(([len, n, w], j) => { for (const f of [1, -1]) for (let i = 0; i < n; i++) blade((i + (j % 2) * 0.4) / (n - 0.4), len * (0.92 + 0.16 * hash(i, j, 3)), w, f * (0.014 + 0.011 * j), f); });
  const arm = T(o.arm.map(([x, y, r, z = 0]) => [...at(x, y, z), r]), 7);
  return { parts, arm, at, N };
}

/** The head of an eagle at the origin of the neck, looking along +z: flat crown, brow over a deep eye, a great hooked beak a little open. */
function headOf() {
  let f = union(0.02, ellipsoid([0, 0, 0], [0.05, 0.05, 0.062]), ellipsoid([0, 0.012, 0.03], [0.041, 0.034, 0.048]), ellipsoid([0, -0.022, 0.012], [0.042, 0.04, 0.05]));
  f = add(f, [[T([[0, 0.012, 0.06, 0.026], [0, 0.012, 0.09, 0.0245], [0, 0.0, 0.116, 0.017], [0, -0.024, 0.127, 0.0085], [0, -0.04, 0.124, 0.003]]), 0.008], [T([[0, -0.024, 0.055, 0.018], [0, -0.03, 0.084, 0.013], [0, -0.036, 0.104, 0.005]]), 0.006]]);
  f = carve(f, [[T([[-0.05, -0.014, 0.045, 0.003], [-0.03, -0.012, 0.075, 0.0035], [-0.012, -0.018, 0.1, 0.003]]), 0.004], [T([[0.05, -0.014, 0.045, 0.003], [0.03, -0.012, 0.075, 0.0035], [0.012, -0.018, 0.1, 0.003]]), 0.004], ...both((s) => [[ellipsoid([s * 0.043, 0.012, 0.036], [0.014, 0.012, 0.018]), 0.006], [ellipsoid([s * 0.02, 0.012, 0.09], [0.006, 0.0035, 0.007]), 0.003]])]);
  return add(f, both((s) => [[sphere([s * 0.036, 0.011, 0.037], 0.0115), 0.001], [T([[s * 0.03, 0.03, 0.066, 0.008], [s * 0.042, 0.03, 0.042, 0.011], [s * 0.046, 0.022, 0.012, 0.009]]), 0.007]]));
}

/** A crown of size `r` standing on the origin. */
function crown(r) {
  const parts = [[ellipsoid([0, 0.62 * r, 0], [0.74 * r, 0.6 * r, 0.74 * r]), 0.02 * r], [sphere([0, 1.32 * r, 0], 0.17 * r), 0.03 * r], [box([0, 1.72 * r, 0], [0.055 * r, 0.27 * r, 0.05 * r], 0.02 * r), 0.03 * r], [box([0, 1.78 * r, 0], [0.18 * r, 0.055 * r, 0.05 * r], 0.02 * r), 0.03 * r]];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); parts.push([T([[c * 0.6 * r, 0.2 * r, s * 0.6 * r, 0.09 * r], [c * 0.84 * r, 0.62 * r, s * 0.84 * r, 0.085 * r], [c * 0.6 * r, 1.08 * r, s * 0.6 * r, 0.07 * r], [c * 0.12 * r, 1.22 * r, s * 0.12 * r, 0.06 * r]], 4), 0.02 * r], [sphere([c * 0.7 * r, 0.36 * r, s * 0.7 * r], 0.12 * r), 0.02 * r]); }
  return add(tube(Array.from({ length: 25 }, (_, i) => { const a = (i * Math.PI) / 12; return [0.56 * r * Math.cos(a), 0.1 * r, 0.56 * r * Math.sin(a), 0.13 * r]; })), parts);
}

/** A foot: three toes forward, one back, each with a claw; `R` turns it. */
function foot(c, R, grip = 0) {
  const q = (x, y, z) => V.add(c, M3.apply(R, [x, y, z])), parts = [[sphere(q(0, 0.012, 0), 0.026), 0.012]];
  for (const [a, l] of [[-34, 0.105], [0, 0.12], [34, 0.105], [180, 0.075]]) {
    const x = Math.sin(a * D2), z = Math.cos(a * D2), p = (t, y, r) => [...q(x * l * t, y, z * l * t), r];
    parts.push([T([p(0.1, 0.018, 0.02), p(0.45, 0.034, 0.02), p(0.8, 0.016 - grip * 0.02, 0.0185), p(1.0, -0.006 - grip * 0.05, 0.016)]), 0.008], [T([p(1.0, 0.004 - grip * 0.05, 0.012), p(1.18, 0.0 - grip * 0.07, 0.009), p(1.28, -0.028 - grip * 0.08, 0.003)]), 0.003]);
    for (const t of [0.4, 0.62, 0.84]) parts.push([ellipsoid(q(x * l * t, 0.036 - Math.abs(t - 0.45) * 0.03 - grip * 0.02 * t, z * l * t), [0.017, 0.009, 0.0085], M3.mul(R, M3.rotY(a))), 0.004]);
  }
  return parts;
}

/**
 * @param {Object} o `heads` 1 | 2, `look` (deg, of the single head), `wing` (see above), `legs`: 'stand' | 'open' (thrown out, holding `hold`), `shield`, `crowns`, `tail`: rows
 *   `[x, y, z, w]` of the ends of its feathers from the middle outwards, `lean` (deg, of the body backwards), `extra(f, api)`
 */
export function eagle(o) {
  const two = o.heads === 2, open = o.legs === 'open', W = both((s) => [wing(s, o.wing)]);
  const st = o.stout || 1;
  let body = union(0.06, ellipsoid([0, 0.575, 0.02], [0.155 * st, 0.165, 0.128 * st]), ellipsoid([0, 0.43, 0.005], [0.128 * st, 0.175, 0.112 * st]), ellipsoid([0, 0.31, -0.03], [0.095, 0.12, 0.085]), ...both((s) => [ellipsoid([s * 0.1, 0.62, -0.015], [0.075, 0.1, 0.075])]));
  const heads = [], cores = [[0, 0.62, 0], [0, 0.52, 0], [0, 0.42, 0], [0, 0.32, -0.02]];
  const H0 = headOf();
  const R1 = o.look || 0;
  if (two) for (const s of [-1, 1]) {
    body = union(0.035, body, T([[s * 0.03, 0.62, 0.01, 0.115], [s * 0.075, 0.73, 0.015, 0.076], [s * 0.12, 0.81, 0.02, 0.056], [s * 0.145, 0.875, 0.025, 0.05]]));
    heads.push([move(H0, M3.mul(M3.rotY(s * (o.out ?? 82)), M3.rotX(6)), [s * 0.158, 0.925, 0.028]), 0.02]); cores.push([s * 0.075, 0.73, 0.015], [s * 0.12, 0.81, 0.02], [s * 0.14, 0.86, 0.02]);
  } else {
    const q = V.add([0, 0.9, 0.055], [Math.sin(R1 * D2) * 0.03, 0, 0]);
    body = union(0.04, body, T([[0, 0.62, 0.02, 0.125], [0, 0.73, 0.03, 0.092], [q[0] * 0.5, 0.82, 0.042, 0.068], [q[0], 0.885, 0.05, 0.053]]));
    heads.push([move(H0, M3.mul(M3.rotY(R1), M3.rotX(8)), [q[0], 0.945, 0.055]), 0.022]); cores.push([0, 0.73, 0.03], [q[0] * 0.5, 0.82, 0.042], [q[0], 0.88, 0.05]);
  }
  // the thighs in their feathers, the shanks, the feet
  const hips = both((s) => [{ s, a: open ? [s * 0.1, 0.33, 0.02] : [s * 0.085, 0.35, 0.02], k: open ? [s * 0.205, 0.215, 0.05] : [s * 0.095, 0.16, 0.035], f: open ? [s * 0.265, 0.15, 0.075] : [s * 0.1, 0.02, 0.035] }]);
  for (const h of hips) { body = union(0.03, body, cone(h.a, h.k, 0.088 * st, 0.047 * st)); cores.push(V.lerp(h.a, h.k, 0.2), V.lerp(h.a, h.k, 0.6), V.lerp(h.a, h.k, 0.85)); }
  const arms = union(0.01, ...W.map((w) => w.arm));
  body = union(0.03, body, arms);
  for (let i = 0; i < 9; i++) { const w = read(o.wing.arm.map((q) => q.slice(0, 3)), 0.15 + i * 0.1); for (const k of [0, 1]) cores.push(W[k].at(w[0], w[1])); }
  let f = body;
  /* the coat: small feathers over breast, neck, thighs and the arms of the wings */
  const coat = (p) => {
    const ax = Math.abs(p[0]), sx = Math.sign(p[0]) || 1;
    const hip = hips.some((h) => { const t = Math.min(1, Math.max(0, V.dot(V.sub(p, h.a), V.sub(h.k, h.a)) / V.dot(V.sub(h.k, h.a), V.sub(h.k, h.a)))); return V.dist(p, V.lerp(h.a, h.k, t)) < 0.1 && p[1] < 0.38; });
    if (hip) { const h = hips[sx < 0 ? 0 : 1], d = V.norm(V.sub(h.k, h.a)); return { dir: V.norm(V.add(d, [0, -0.4, -0.1])), w: 0.017, len: 5.2, order: -p[1] * -10 - 2, wave: 0.2, curl: 0.3, lift: 0.5, strands: 2 }; }
    if (ax > 0.19 && p[1] > 0.45 || ax > 0.26) { const [, , deg] = read(o.wing.fly, Math.min(1, (ax - 0.12) / 0.5)), a = deg * D2; return { dir: V.norm([sx * Math.cos(a), Math.sin(a), -0.05]), w: 0.026, len: 3.6, order: -5, wave: 0, curl: 0, lift: 0.45, strands: 2 }; }
    if (o.shield && p[2] > 0.05 && ax < 0.115 && p[1] < 0.62 && p[1] > 0.3) return null;
    const up = smoothstep(0.66, 0.86, p[1]);
    return { dir: V.norm([sx * 0.12, -1, 0]), w: 0.026 - 0.011 * up, len: 3.0 + 1.6 * up, order: p[1] * 10, wave: 0.1, curl: 0.15, lift: 0.5, strands: 2 };
  };
  const down = lay({ skin: body, core: cores, seed: 5, tries: o.tries || 14000, reach: 0.7, gap: 1.15, k: 0.0035, steps: 5, high: 0.42, cut: 0.3, at: coat });
  const parts = [...heads];
  for (const h of hips) {
    parts.push([T([[...V.lerp(h.a, h.k, 0.85), 0.036], [...h.k, 0.029], [...h.f, 0.021]]), 0.012]);
    // the scales of the shank
    parts.push(...foot(h.f, open ? M3.mul(M3.rotY(h.s * 40), M3.rotX(48)) : M3.rotY(h.s * 10), open ? 0.6 : o.grip || 0));
  }
  // the tail: long broad feathers over one another
  (o.tail || []).forEach(([x, y, z, w], i) => { for (const s of x ? [-1, 1] : [1]) parts.push([plume([s * x * 0.12, 0.3, -0.075 + (open ? 0.03 : 0)], [s * x, y, z], w, V.norm([s * x * 0.5, open ? 0 : 0.35, 1]), { bow: -0.012 - i * 0.003, thick: 0.18 }), 0.005]); });
  f = add(f, [...W.flatMap((w) => w.parts), ...parts, ...down]);
  if (o.shield) {
    const c = [0, 0.475, 0.055], R = M3.rotX(-6);
    f = add(f, [[intersect(ellipsoid(c, [0.128, 0.176, 0.118], R), union(0.01, box([0, 0.49, 0.1], [0.115, 0.1, 0.12], 0.02), ellipsoid([0, 0.43, 0.1], [0.115, 0.135, 0.12])), 0.012), 0.004]]);
    f = carve(f, [...[-3, -2, -1, 0, 1, 2, 3].map((i) => [T([[i * 0.029, 0.5, 0.171 - i * i * 0.0036, 0.004], [i * 0.028, 0.42, 0.174 - i * i * 0.0036, 0.0045], [i * 0.022, 0.34, 0.146 - i * i * 0.002, 0.003]]), 0.004]), [T([[-0.1, 0.52, 0.128, 0.004], [-0.05, 0.522, 0.16, 0.004], [0, 0.523, 0.171, 0.004], [0.05, 0.522, 0.16, 0.004], [0.1, 0.52, 0.128, 0.004]]), 0.004]]);
  }
  if (o.crowns) {
    const cr = [];
    for (const s of [-1, 1]) cr.push([move(crown(0.05), M3.rotZ(-s * 5), [s * 0.155, 0.965, 0.02]), 0.006]);
    cr.push([move(crown(0.085), null, [0, 1.09, 0.0]), 0.004]);
    // what carries it: the ribbons that fly from it, curl and come down to the small crowns
    for (const s of [-1, 1]) cr.push([tube(spline([[s * 0.035, 1.105, -0.01, 0.022], [s * 0.1, 1.135, -0.018, 0.022], [s * 0.17, 1.1, -0.012, 0.023], [s * 0.23, 1.13, -0.02, 0.024], [s * 0.29, 1.085, -0.012, 0.026], [s * 0.315, 1.02, -0.02, 0.02]], 40), { flat: 0.34, up: [0, 0.2, 1] }), 0.004], [T([[s * 0.03, 1.1, -0.01, 0.014], [s * 0.05, 1.03, 0.0, 0.013], [s * 0.05, 0.93, 0.0, 0.014], [s * 0.03, 0.8, 0.0, 0.02]]), 0.01]);
    f = add(f, cr);
  }
  if (o.extra) f = o.extra(f, { hips, W });
  return f;
}

/**
 * The cloth under the talons of the eagle of Singer House: hung from the ledge between a corner at the right hand and the gathers under the left foot; its lower
 * edge falls aslant to a point. The folds spring from the gathers, sag and die out towards the far corner; under the gathers they hang plumb.
 */
function drapery() {
  const E = [[-0.92, 0.05], [0.27, 0.05], [0.29, -0.3], [0.2, -0.62], [0.1, -0.92], [0.02, -0.86], [-0.06, -0.7], [-0.24, -0.58], [-0.44, -0.5], [-0.66, -0.3]], Gx = 0.14, Gy = 0.06;
  // how far inside the outline a point of the wall is
  const inside = (x, y) => { let d = 1e9, w = 0; for (let i = 0; i < E.length; i++) { const [ax, ay] = E[i], [bx, by] = E[(i + 1) % E.length], ex = bx - ax, ey = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) w ^= 1; } return w ? d : -d; };
  const Z = (x, y) => {
    const dx = Gx - x, dy = Gy - y, rr = Math.hypot(dx, dy) + 1e-6, sag = dy + 0.42 * Math.max(0, dx) * Math.max(0, 0.95 - dx) , a = Math.atan2(sag, Math.max(0.02, dx)), swag = smoothstep(0.02, 0.2, dx) * (1 - smoothstep(0.72, 1.02, dx)), hang = 1 - smoothstep(-0.02, 0.12, dx);
    const ridge = (q) => { const c = 0.5 + 0.5 * Math.cos(q); return c * c * (3 - 2 * c); };
    return 0.12 + 0.05 * swag * smoothstep(0.02, 0.3, rr) * ridge(a * 15 + 0.6) + 0.055 * hang * ridge(x * 62 + 0.8 * y) * smoothstep(-0.03, 0.12, dy) + 0.03 * smoothstep(0.5, 0.1, dx) * smoothstep(0.35, 0.0, dy);
  };
  const f = (x, y, z) => { const q = inside(x, y), d = (Math.abs(z - Z(x, y)) - 0.013) * 0.42, e = -q * 0.9; return Math.max(d, e); };
  f.b = [-0.96, -0.95, 0.04, 0.33, 0.09, 0.34]; f.slack = 0.05; f.local = null;
  // the hem
  const hem = E.slice(2).concat([E[0]]).map(([x, y]) => [x * 0.985, y + 0.012]);
  return union(0.01, f, tube(spline(hem.map(([x, y]) => [x, y, Z(x, y), 0.014]), 30).map(([x, y, , q]) => [x, y, Z(x, y), q])));
}

/* ------------------------------------------------------------------------------------------------ the birds */

const TAIL = [[0.17, 0.03, -0.2, 0.05], [0.12, 0.0, -0.2, 0.05], [0.06, -0.02, -0.19, 0.05], [0, -0.03, -0.18, 0.05]];

/** The attic of Singer House: the wings thrown up, the long primaries parted like fingers, the shield on the breast, the talons on a hung cloth with an olive branch. */
const SINGER = {
  heads: 1, stout: 1.16, look: -48, shield: true, grip: 0.4, tail: [[0.15, 0.1, -0.2, 0.05], [0.08, 0.07, -0.2, 0.05], [0, 0.06, -0.19, 0.05]],
  wing: { sweep: 12, bend: 0.12, count: 18, w: [0.062, 0.05], arm: [[0.11, 0.62, 0.075], [0.2, 0.8, 0.066], [0.31, 1.01, 0.056], [0.42, 1.04, 0.034], [0.6, 1.2, 0.02]],
    fly: [[0.15, 0.56, -86, 0.42], [0.2, 0.62, -62, 0.5], [0.27, 0.72, -36, 0.58], [0.33, 0.83, -10, 0.66], [0.37, 0.92, 14, 0.78], [0.39, 0.99, 32, 1.0], [0.38, 1.04, 45, 1.24]],
    rows: [[0.62, 16, 0.056], [0.44, 16, 0.05], [0.29, 15, 0.043], [0.17, 14, 0.036]] },
  extra(f) {
    // the cloth: hung from the edge under the talons in a swag to the right hand, gathered in the middle, its point down the wall of the attic
    f = union(0.012, f, drapery());
    // the ledge under the feet, then the olive branch thrust out to its left
    f = union(0.02, f, tube([[-0.8, 0.0, 0.02, 0.05], [0.25, 0.0, 0.02, 0.05]]));
    const stem = spline([[0.1, 0.0, 0.16], [0.3, -0.06, 0.2], [0.52, 0.0, 0.2], [0.72, 0.1, 0.18], [0.88, 0.14, 0.16]].map((p) => [...p, 0.013]), 24), leaf = [];
    stem.forEach((p, i) => { if (i < 7 || i > 24) return; for (const s of [-1, 1]) if ((i + (s > 0 ? 1 : 0)) % 2 === 0) { const a = (18 + s * 48 + (hash(i, s, 2) - 0.5) * 20) * D2, l = 0.17 + 0.05 * hash(i, s, 4), n = V.norm([0.1, 0.35, 1]); leaf.push([plume(p.slice(0, 3), [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, p[2] + 0.03 * (hash(i, s, 5) - 0.3)], 0.04, n, { bow: 0.012, blunt: 0, thick: 0.34 }), 0.003]); if (hash(i, s, 6) > 0.6) leaf.push([ellipsoid([p[0] + 0.02, p[1] + s * 0.035, p[2] + 0.02], [0.017, 0.014, 0.014]), 0.003]); } });
    leaf.push([plume(stem[stem.length - 1].slice(0, 3), [1.04, 0.2, 0.15], 0.04, V.norm([0.1, 0.3, 1]), { blunt: 0, thick: 0.34 }), 0.003]);
    return add(f, [[tube(stem), 0.004], ...leaf]);
  },
};
/** The corner of the pedestal of the Alexander Column: two heads, the wings arched up and let down along both walls. */
const COLUMN = {
  heads: 2, out: 72, grip: 0.3, tail: TAIL,
  wing: { sweep: 42, count: 14, w: [0.056, 0.074], curve: -0.05, arm: [[0.11, 0.62, 0.075], [0.23, 0.68, 0.06], [0.36, 0.86, 0.056], [0.47, 1.05, 0.054], [0.6, 1.08, 0.046], [0.76, 0.9, 0.03]],
    fly: [[0.17, 0.58, -78, 0.46], [0.27, 0.68, -76, 0.66], [0.37, 0.82, -74, 0.88], [0.48, 0.99, -70, 1.1], [0.6, 1.05, -65, 1.2], [0.72, 0.96, -62, 1.12]],
    rows: [[0.62, 13, 0.058], [0.46, 13, 0.052], [0.32, 12, 0.046], [0.19, 11, 0.04]] },
};
/** The obelisks of Trinity Bridge: the imperial eagle, narrow and tall, its wings nearly upright, crowns with their ribbons, the sword and the sceptre in the talons. */
const TRINITY = {
  heads: 2, out: 86, legs: 'open', crowns: true, tail: [[0.2, 0.04, -0.05, 0.045], [0.15, -0.0, -0.05, 0.048], [0.08, -0.03, -0.05, 0.05], [0, -0.05, -0.05, 0.05]],
  wing: { sweep: 24, bend: 0.3, count: 11, w: [0.042, 0.042], arm: [[0.1, 0.6, 0.07], [0.18, 0.72, 0.05], [0.25, 0.87, 0.04], [0.3, 1.0, 0.022]], blunt: 0.6,
    fly: [[0.14, 0.54, -56, 0.27], [0.18, 0.62, -24, 0.31], [0.22, 0.73, 6, 0.35], [0.24, 0.84, 34, 0.39], [0.25, 0.93, 58, 0.42], [0.24, 0.99, 78, 0.4]],
    rows: [[0.6, 11, 0.034], [0.38, 10, 0.031], [0.2, 9, 0.027]] },
  extra(f, { hips }) {
    const [r, l] = hips.map((h) => h.f), P = [];
    // the sword in the right talons, the sceptre in the left
    const sw = (t, x = 0, z = 0) => [r[0] - 0.02 + t * -0.13 + x, r[1] - 0.05 + t * 0.22 + x * 0.6, r[2] + 0.03 + z];
    P.push([tube([[...sw(-0.5), 0.02], [...sw(1.4), 0.015], [...sw(1.75), 0.004]], { flat: 0.4, up: [0, 0, 1] }), 0.003], [tube([[...sw(-0.35, -0.06), 0.012], [...sw(-0.35, 0.06), 0.012]]), 0.004], [sphere(sw(-0.85), 0.022), 0.004], [tube([[...sw(-0.35), 0.011], [...sw(-0.8), 0.011]]), 0.004]);
    const sc = (t) => [l[0] + 0.01 + t * 0.12, l[1] - 0.05 + t * 0.26, l[2] + 0.03];
    P.push([tube([[...sc(-0.5), 0.011], [...sc(1.2), 0.012]]), 0.003], [ellipsoid(sc(1.32), [0.026, 0.036, 0.026]), 0.006], [sphere(sc(1.12), 0.018), 0.004], [sphere(sc(-0.5), 0.017), 0.004]);
    // the column of the tail stands on the ball under it
    return union(0.03, add(f, P), T([[0, 0.3, -0.03, 0.055], [0, 0.1, -0.03, 0.05], [0, -0.06, -0.02, 0.06]]));
  },
};
/** The Rumyantsev obelisk: gilt, on a ball, the wings half open and hanging. */
const RUMYANTSEV = {
  heads: 1, look: 58, grip: 0.8, tail: [[0.13, 0.05, -0.22, 0.05], [0.07, 0.03, -0.22, 0.05], [0, 0.02, -0.21, 0.05]],
  wing: { sweep: 10, bend: 0.16, count: 11, w: [0.05, 0.066], arm: [[0.11, 0.62, 0.075], [0.24, 0.74, 0.056], [0.4, 0.82, 0.05], [0.54, 0.77, 0.04], [0.62, 0.62, 0.024]],
    fly: [[0.16, 0.57, -84, 0.34], [0.26, 0.68, -86, 0.5], [0.38, 0.76, -86, 0.64], [0.5, 0.76, -82, 0.76], [0.58, 0.68, -78, 0.76]],
    rows: [[0.62, 11, 0.05], [0.44, 11, 0.045], [0.29, 10, 0.04], [0.16, 9, 0.034]] },
};

export const EAGLES = {
  'singer-eagle': { bird: SINGER, high: 2.35, title: 'Орёл дома Зингера' },
  'column-eagle': { bird: COLUMN, high: 1.0, title: 'Орёл Александровской колонны' },
  'trinity-eagle': { bird: TRINITY, high: 1.2, title: 'Орёл обелиска Троицкого моста' },
  'rumyantsev-eagle': { bird: RUMYANTSEV, high: 0.86, title: 'Орёл обелиска «Румянцева победам»' },
};
export const build = ({ part }) => { const e = EAGLES[part]; return scale(eagle(e.bird), e.high); };
