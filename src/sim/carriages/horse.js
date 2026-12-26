/**
 * The carriage horse (life.md §5.2): a heavy cross-bred of 1.65 m at the withers. The skin is cast on one solid
 * (horseform.js: ribs, shoulder blades, haunches, tendons, the bones of the head), so barrel, neck and legs pass into
 * each other; mane, tail and forelock are locks of hair laid on it; the black collar harness with brass (collar and
 * hames, saddle with terrets, girth, backstrap and crupper, breeching for a horse in shafts, bridle with blinkers,
 * browband, noseband and bit) is laid on the skin too, as is the rug for standing in the cold; a plume for coaches.
 *
 * Plain typed arrays (mesh.js); built once, in a worker when there is one.
 *
 * ## Modelling frame and rig
 *
 * Metres at withers 1.65 (instances scale it), x to the horse's LEFT, y up, z forward (towards the nose), origin
 * on the ground under the middle of the body: a right-handed frame, so a three.js yaw maps it without mirroring.
 * Legs: 0 left fore, 1 right fore, 2 left hind, 3 right hind. Joints and anchors: horserig.js.
 *
 * The rest pose stands square. The vertex shader (render.js) re-poses each vertex from the per-instance pose
 * written by gait.js:
 * - `a` = rig: `a0` part (`PART`), then per part:
 *   BODY: -; NECK: `a1` weight of the neck rotation, `a2` weight of the head rotation; HEAD: -;
 *   EAR: `a1` side (+1 left, -1 right), `a2` height up the ear 0..1; LEG: `a1` leg, `a2` segment 0..3,
 *   `a3` weight of the segment above (of the body for segment 0); TAIL: `a1` position along the tail 0..1;
 *   PLUME: `a1` height 0..1 (wobble).
 *   What a place of the trunk follows is a field of the place (`trunkRig`), the same for the skin of the barrel, the top
 *   of the legs, the mane and the straps: they slide together over the shoulder and the haunch.
 * - `b` = paint: `b0` region (`REGION`, one value a triangle), `b1` pattern coordinate (skin: -1 the trunk and the neck, 0 at the
 *   elbow / stifle .. 1 at the coronet, 3 at the poll .. 4 at the lips, 6 the ears; hair: a number of the lock; hoof: 0
 *   at the coronet .. 1 at the ground), `b2` group (`GROUP`: harness that
 *   some horses lack), `b3` baked ambient occlusion 0..1.
 *
 * Leg segments: fore 0 upper arm (point of shoulder A -> elbow E), 1 forearm (E -> knee K), 2 cannon
 * (K -> fetlock F), 3 pastern and hoof (rigid, turned by the hoof angle about F); hind 0 thigh (hip P ->
 * stifle S), 1 gaskin (S -> hock T), 2 cannon (T -> F), 3 pastern and hoof.
 */
import { MeshBuilder } from './mesh.js';
import { RIG } from './horserig.js';
import { MASS, cast, dist, lay, normalAt, shadeAt } from './horseform.js';

export { RIG, WITHERS } from './horserig.js';

export const PART = Object.freeze({ BODY: 0, NECK: 1, HEAD: 2, EAR: 3, LEG: 4, TAIL: 5, PLUME: 6 });
export const REGION = Object.freeze({
  COAT: 0,
  HAIR: 1, // mane, forelock, tail
  HOOF: 2,
  EYE: 3,
  LEATHER: 4,
  BRASS: 5,
  PLUME: 6,
  RUG: 7,
  RUG_TRIM: 8,
  STEEL: 9,
  CLOTH: 10, // the coloured cloth under the saddle pad
  FEATHER: 11, // the long hair of the fetlocks
  SOLE: 12, // the sole of the hoof, the dark inside of the ear
});
/** Harness groups: drawn only when the instance has the bit `1 << group` (group 0: always). */
export const GROUP = Object.freeze({ ALWAYS: 0, PLUME: 1, RUG: 2, BREECHING: 3, BLINKERS: 4 });

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** A small hash 0..1 of two numbers: the locks of hair are no two alike, and the same in every build. */
const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + 1.3) * 43758.5453;
  return s - Math.floor(s);
};
const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ------------------------------------------------------------------------------ what a place follows */

/** Planes across the neck: crest `[z, y]`, throat `[z, y]`, weight of the neck rotation, of the head. */
const NECK = [
  [[0.4, 1.64], [0.82, 1.06], 0, 0],
  [[0.5, 1.73], [0.92, 1.2], 0.15, 0],
  [[0.6, 1.83], [0.99, 1.35], 0.35, 0],
  [[0.7, 1.92], [1.04, 1.5], 0.55, 0],
  [[0.8, 1.995], [1.08, 1.63], 0.75, 0],
  [[0.89, 2.055], [1.11, 1.74], 0.9, 0.1],
  [[0.96, 2.09], [1.13, 1.83], 1, 0.35],
  [[1.02, 2.108], [1.15, 1.9], 1, 0.75],
];
const NECK_SIDE = NECK.map(([c, t]) => {
  const dz = c[0] - t[0];
  const dy = c[1] - t[1];
  const l = Math.hypot(dz, dy);
  return [t[0], t[1], dy / l, -dz / l];
});
/** A plane of the neck between the rows of the table: `k` 0..7. */
function neckPlane(k) {
  const i = Math.min(NECK.length - 2, Math.floor(k));
  const t = k - i;
  const a = NECK[i];
  const b = NECK[i + 1];
  const c = [lerp(a[0][0], b[0][0], t), lerp(a[0][1], b[0][1], t)];
  const d = [lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t)];
  return { c, d, wn: lerp(a[2], b[2], t), wh: lerp(a[3], b[3], t) };
}

/** How the skin of the shoulder and of the haunch goes with the leg: `[along the bone, weight of the body]`. */
const HOLD = [
  [[0, 0.85], [0.3, 0.55], [0.65, 0.2], [0.92, 0]],
  [[0, 0.9], [0.35, 0.6], [0.7, 0.25], [0.95, 0]],
];
function table(list, x) {
  if (x <= list[0][0]) return list[0][1];
  for (let k = 0; k < list.length - 1; k++) if (x <= list[k + 1][0]) return lerp(list[k][1], list[k + 1][1], (x - list[k][0]) / (list[k + 1][0] - list[k][0]));
  return list[list.length - 1][1];
}

/**
 * The leg's share of a place on the trunk (0: the body alone). `own` the place belongs to the leg's own net; the skin of the
 * barrel goes along a little over the shoulder blade and the haunch and not at all by the elbow and the stifle, where the
 * leg slides past the ribs.
 */
function legShare(p, fore, own) {
  const [A, B] = fore ? [RIG.fore.A, RIG.fore.E] : [RIG.hind.P, RIG.hind.S];
  const dz = B[0] - A[0];
  const dy = B[1] - A[1];
  const s = ((p[2] - A[0]) * dz + (p[1] - A[1]) * dy) / (dz * dz + dy * dy);
  const w = 1 - table(HOLD[fore ? 0 : 1], s);
  if (own) return w;
  const u = clamp(s);
  const d = Math.hypot(p[2] - A[0] - dz * u, p[1] - A[1] - dy * u);
  // (all of it where the leg's own flesh is, running out within two hands beyond)
  const R = fore ? lerp(0.2, 0.12, u) : lerp(0.29, 0.14, u);
  return Math.min(0.3, w) * (1 - smooth(0.3, 0.75, s)) * smooth(R + 0.17, R, d) * smooth(0.04, 0.14, Math.abs(p[0]));
}

/** Rig of a place on the trunk or the neck, into `a`. */
function trunkRig(p, a) {
  let wn = 0;
  let wh = 0;
  const S = (k) => (p[2] - NECK_SIDE[k][0]) * NECK_SIDE[k][2] + (p[1] - NECK_SIDE[k][1]) * NECK_SIDE[k][3];
  let s0 = S(0);
  if (s0 > 0) {
    wn = 1;
    wh = NECK[NECK.length - 1][3];
    for (let k = 1; k < NECK.length; k++) {
      const s1 = S(k);
      if (s1 < 0) {
        const t = s0 / (s0 - s1);
        wn = lerp(NECK[k - 1][2], NECK[k][2], t);
        wh = lerp(NECK[k - 1][3], NECK[k][3], t);
        break;
      }
      s0 = s1;
    }
  }
  const f = legShare(p, true, false);
  const h = legShare(p, false, false);
  const w = Math.max(f, h);
  if (w > wn && w > 0.002) {
    a[0] = PART.LEG;
    a[1] = (f >= h ? 0 : 2) + (p[0] >= 0 ? 0 : 1);
    a[2] = 0;
    a[3] = 1 - w;
  } else {
    a[0] = wn > 0 ? PART.NECK : PART.BODY;
    a[1] = wn;
    a[2] = wh;
    a[3] = 0;
  }
  return a;
}

/** Weight of the neck rotation at the collar (the hames and their trace hooks move with it). */
export const COLLAR_WEIGHT = 0.2;

/* ---------------------------------------------------------------------------------------- the skin */

/** Head frame -> model: `t` along the axis from the poll, `f` towards the face, `x` to the side. */
export function headPoint(t, f, x) {
  const [az, ay] = RIG.headDir;
  return [x, RIG.poll[1] + ay * t + az * f, RIG.poll[0] + az * t - ay * f];
}

/**
 * A net of rings: each `{ p, n, a, b, hid, side }`, side the way the face looks if not `n`, hid a corner under the skin of the neighbouring part; with `o.hide`
 * faces that are hidden whole are left out (not where a leg moves out of the way). `o.cap` closes the last ring with a fan.
 */
function net(m, rings, o = {}) {
  const N = rings[0].length;
  const first = m.count;
  const put = (v) => {
    m.setA(...v.a).setB(...v.b);
    return m.vertex(v.p[0], v.p[1], v.p[2], v.n[0], v.n[1], v.n[2]);
  };
  for (const r of rings) for (const v of r) put(v);
  const face = (a, b, c, va, vb, vc) => {
    const u = [vb.p[0] - va.p[0], vb.p[1] - va.p[1], vb.p[2] - va.p[2]];
    const w = [vc.p[0] - va.p[0], vc.p[1] - va.p[1], vc.p[2] - va.p[2]];
    const g = cross(u, w);
    const [na, nb, nc] = [va.side || va.n, vb.side || vb.n, vc.side || vc.n];
    const s = g[0] * (na[0] + nb[0] + nc[0]) + g[1] * (na[1] + nb[1] + nc[1]) + g[2] * (na[2] + nb[2] + nc[2]);
    if (s >= 0) m.tri(a, b, c);
    else m.tri(a, c, b);
  };
  const J = o.open ? N - 1 : N;
  for (let k = 0; k < rings.length - 1; k++) {
    for (let j = 0; j < J; j++) {
      const j1 = (j + 1) % N;
      const q = [rings[k][j], rings[k][j1], rings[k + 1][j1], rings[k + 1][j]];
      if (o.hide && q.every((v) => v.hid)) continue;
      const i = [first + k * N + j, first + k * N + j1, first + (k + 1) * N + j1, first + (k + 1) * N + j];
      face(i[0], i[1], i[2], q[0], q[1], q[2]);
      face(i[0], i[2], i[3], q[0], q[2], q[3]);
    }
  }
  if (o.cap) {
    const R = rings[rings.length - 1];
    const c = [0, 0, 0];
    for (const v of R) for (let i = 0; i < 3; i++) c[i] += v.p[i] / N;
    const mid = { ...R[0], p: o.cap === true ? c : o.cap, n: unit([c[0] - rings[rings.length - 2].reduce((t, v) => t + v.p[0] / N, 0), c[1] - rings[rings.length - 2].reduce((t, v) => t + v.p[1] / N, 0), c[2] - rings[rings.length - 2].reduce((t, v) => t + v.p[2] / N, 0)]) };
    const ci = put(mid);
    for (let j = 0; j < N; j++) face(ci, first + (rings.length - 1) * N + j, first + (rings.length - 1) * N + ((j + 1) % N), mid, R[j], R[(j + 1) % N]);
  }
}

/**
 * A ring cast from `c` in the plane of `up` and the side: on the whole solid, but no more than `slack` over the part alone
 * (`low` below it; there the ring dives into the neighbour and is hidden). `sink` metres under the skin.
 */
function castRing(c, up, N, far, own, all, slack, sink = 0, low = slack) {
  const ring = [];
  for (let j = 0; j < N; j++) {
    const th = (j / N) * TAU;
    const s = Math.sin(th);
    const q = Math.cos(th);
    const d = unit([s, up[1] * q, up[2] * q]);
    const t0 = cast(c[0], c[1], c[2], d[0], d[1], d[2], far, own);
    const t = cast(c[0], c[1], c[2], d[0], d[1], d[2], t0 + lerp(low, slack, smooth(-0.6, 0.2, q)), all) - sink;
    const p = [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
    const deep = dist(p[0], p[1], p[2], all) < -0.006;
    const hid = sink > 0.028 || deep;
    const n = normalAt(p[0], p[1], p[2], all);
    // (inside the neighbour the skin faces as the part itself does, or it is seen through when the leg swings out)
    const side = deep ? normalAt(p[0], p[1], p[2], own) : n;
    ring.push({ p, n, side, th, hid, a: [0, 0, 0, 0], b: [0, -1, 0, hid ? 0.6 : shadeAt(p, n)] });
  }
  return ring;
}

/** Stations of the barrel, z, and the far model's. */
const BARREL = [-0.925, -0.9, -0.855, -0.79, -0.71, -0.62, -0.53, -0.44, -0.35, -0.24, -0.11, 0.03, 0.16, 0.28, 0.39, 0.49, 0.58, 0.67, 0.75, 0.815, 0.855];
const BARREL_FAR = [-0.915, -0.83, -0.6, -0.36, -0.05, 0.27, 0.45, 0.64, 0.82];
const axisY = (z) => lerp(1.29, 1.165, smooth(-0.7, 0.5, z));

/** The terrets on the saddle pad (left; mirror x for the right), where the reins run through. */
export const TERRET = (() => {
  const s = Math.sin(0.36);
  const c = Math.cos(0.36);
  const t = cast(0, 1.2, 0.2, s, c, 0, 0.6, MASS.TRUNK);
  return [s * t, 1.2 + c * t + 0.065, 0.2];
})();

/** Leg rings: `[segment, along 0..1, blend, step forward of the bone]`; the blend as in the header (`meta`). */
const FORE_RINGS = [
  [0, 0.02, 0, 0], [0, 0.3, 0, 0], [0, 0.58, 0, -0.01], [0, 0.85, 0, -0.01],
  [1, 0.05, 0.4, 0], [1, 0.15, 0.08, 0], [1, 0.3, 0, 0], [1, 0.5, 0, 0], [1, 0.7, 0, 0], [1, 0.84, 0, 0], [1, 0.91, 0.08, 0], [1, 0.965, 0.3, 0],
  [2, 0.01, 0.55, -0.004], [2, 0.06, 0.28, -0.008], [2, 0.13, 0.05, -0.01], [2, 0.28, 0, -0.012], [2, 0.55, 0, -0.012], [2, 0.8, 0, -0.012], [2, 0.9, 0.05, -0.012],
];
const HIND_RINGS = [
  [0, -0.3, 0, 0], [0, 0.02, 0, 0], [0, 0.3, 0, -0.04], [0, 0.6, 0, -0.05], [0, 0.88, 0, -0.06],
  [1, 0.08, 0.4, -0.05], [1, 0.22, 0.1, -0.04], [1, 0.4, 0, -0.03], [1, 0.58, 0, -0.022], [1, 0.73, 0, -0.018], [1, 0.84, 0, -0.016], [1, 0.92, 0.1, -0.012],
  [2, 0, 0.5, -0.012], [2, 0.07, 0.25, -0.012], [2, 0.15, 0.05, -0.012], [2, 0.3, 0, -0.014], [2, 0.55, 0, -0.014], [2, 0.8, 0, -0.014], [2, 0.9, 0.05, -0.014],
];
const FORE_FAR = [0, 1, 3, 5, 7, 9, 12, 15, 18].map((k) => FORE_RINGS[k]);
const HIND_FAR = [0, 1, 2, 4, 6, 8, 10, 12, 15, 18].map((k) => HIND_RINGS[k]);

/** Stations of the head along its axis, metres from the poll; the middle of a ring lies at `headMid`. */
const HEAD = [-0.025, 0, 0.03, 0.065, 0.1, 0.135, 0.165, 0.19, 0.215, 0.245, 0.28, 0.32, 0.36, 0.4, 0.44, 0.475, 0.505, 0.53, 0.55, 0.57, 0.588, 0.604, 0.618, 0.627];
const HEAD_FAR = [-0.02, 0.05, 0.15, 0.25, 0.38, 0.5, 0.58, 0.62];
const headMid = (t) => lerp(-0.045, 0.003, smooth(0.15, 0.5, t));

function skin(m, far) {
  const N = far ? 9 : 24;
  // ---- barrel
  net(m, (far ? BARREL_FAR : BARREL).map((z) => {
    const r = castRing([0, axisY(z), z], [0, 1, 0], N, 0.55, MASS.TRUNK | MASS.DOCK, MASS.ALL & ~MASS.HEAD, 0.11, 0, 0.03);
    for (const v of r) trunkRig(v.p, v.a);
    return r;
  }), { cap: true });
  // (the buttocks close behind the last ring)
  {
    const z = far ? -0.915 : -0.925;
    const R = castRing([0, axisY(z), z], [0, 1, 0], N, 0.55, MASS.TRUNK | MASS.DOCK, MASS.ALL & ~MASS.HEAD, 0.11, 0, 0.03);
    const inner = R.map((v) => {
      const p = [v.p[0] * 0.5, lerp(axisY(z), v.p[1], 0.5), z - 0.02];
      const n = lay(p, 0, MASS.TRUNK | MASS.DOCK | MASS.HIND);
      return { ...v, p, n, side: n, a: trunkRig(p, [0, 0, 0, 0]), b: [0, -1, 0, shadeAt(p, n) * 0.9] };
    });
    for (const v of R) trunkRig(v.p, v.a);
    net(m, [R, inner], { cap: true });
  }

  // ---- neck
  const ks = far ? [0, 1.6, 3.4, 5.2, 7] : [0, 0.5, 1, 1.5, 2, 2.6, 3.2, 3.9, 4.6, 5.3, 6, 6.5, 7];
  net(m, ks.map((k) => {
    const P = neckPlane(k);
    const up = unit([0, P.c[1] - P.d[1], P.c[0] - P.d[0]]);
    const r = castRing([0, (P.c[1] + P.d[1]) / 2, (P.c[0] + P.d[0]) / 2], up, far ? 8 : 20, 0.6, MASS.NECK, k > 5 ? MASS.NECK : MASS.ALL & ~MASS.HEAD, 0.1, 0.045 * smooth(5.4, 7.2, k));
    for (const v of r) trunkRig(v.p, v.a);
    return r;
  }), { hide: true });

  // ---- head
  const [az, ay] = RIG.headDir;
  const hs = far ? HEAD_FAR : HEAD;
  net(m, hs.map((t) => {
    const r = castRing(headPoint(t, headMid(t), 0), [0, az, -ay], far ? 8 : 24, 0.3, MASS.HEAD, t < 0.09 ? MASS.HEAD | MASS.NECK : MASS.HEAD, 0.05);
    for (const v of r) {
      v.a[0] = PART.HEAD;
      v.b[1] = 3 + clamp((t + 0.02) / 0.65);
    }
    return r;
  }), { cap: headPoint(0.632, -0.004, 0) });

  legs(m, far);
  eyes(m, far);
  ears(m, far);
}

function legs(m, far) {
  for (let leg = 0; leg < 4; leg++) {
    const fore = leg < 2;
    const L = fore ? RIG.fore : RIG.hind;
    const own = fore ? MASS.FORE : MASS.HIND;
    const side = leg % 2 === 0 ? 1 : -1;
    const J = fore ? [L.A, L.E, L.K, L.F] : [L.P, L.S, L.T, L.F];
    const RINGS = fore ? (far ? FORE_FAR : FORE_RINGS) : far ? HIND_FAR : HIND_RINGS;
    const M = far ? 5 : 12;
    // forward across each bone, and across the joints half of either
    const perp = [0, 1, 2].map((k) => {
      const dz = J[k + 1][0] - J[k][0];
      const dy = J[k + 1][1] - J[k][1];
      const l = Math.hypot(dz, dy);
      return dy < 0 ? [-dy / l, dz / l] : [dy / l, -dz / l];
    });
    const rings = [];
    for (const [seg, along, w, off] of RINGS) {
      let q = perp[seg];
      const mix = (o, t) => (q = [lerp(q[0], o[0], t), lerp(q[1], o[1], t)]);
      if (seg < 2 && along > 0.75) mix(perp[seg + 1], 2 * (along - 0.75));
      if (seg > 0 && along < 0.25) mix(perp[seg - 1], 2 * (0.25 - along));
      const l = Math.hypot(q[0], q[1]);
      q = [q[0] / l, q[1] / l];
      const x0 = side * (seg === 0 ? lerp(fore ? 0.185 : 0.155, L.x + 0.01, along) : seg === 1 ? lerp(L.x + 0.01, L.x, along) : L.x);
      const c = [x0, lerp(J[seg][1], J[seg + 1][1], along) + q[1] * off, lerp(J[seg][0], J[seg + 1][0], along) + q[0] * off];
      const r = castRing(c, [0, q[1], q[0]], M, seg === 0 ? 0.36 : 0.22, own, MASS.ALL & ~MASS.HEAD & ~MASS.NECK, 0.02, along < 0 ? 0.03 : 0); // (the first: inside the haunch, to close the slit when the leg swings back)
      const below = along > 0.5 && w > 0;
      for (const v of r) {
        v.b[1] = Math.max(0, seg + along) / 3;
        if (seg === 0) {
          v.a = [PART.LEG, leg, 0, 1 - legShare(v.p, fore, true)];
        } else v.a = below ? [PART.LEG, leg, seg + 1, 1 - w] : [PART.LEG, leg, seg, w];
      }
      rings.push(r);
    }
    // fetlock and pastern down to the coronet, in segment 3 (rigid): the rings lean to the slope of the hoof
    const [hz] = L.H;
    const F = L.F;
    const PAST = [[-0.05, 0, 0.45], [0.05, 0.1, 0.12], [0.38, 0.28, 0], [0.7, 0.42, 0]].filter((_, k) => !far || k > 0);
    for (const [u, tilt, w] of PAST) {
      const c = [side * L.x, lerp(F[1], 0.075, u), lerp(F[0], hz - 0.02, u) + (u < 0.1 ? -0.006 : 0)];
      const r = castRing(c, [0, Math.sin(tilt), Math.cos(tilt)], M, 0.12, own, own, 0.01);
      for (const v of r) {
        v.a = [PART.LEG, leg, 3, w];
        v.b[1] = 0.85 + 0.15 * clamp(u);
      }
      rings.push(r);
    }
    const crown = (rx, rz, y0, y1, dz, region, pat) => Array.from({ length: M }, (_, j) => {
      const th = (j / M) * TAU;
      const s = Math.sin(th);
      const c = Math.cos(th);
      return { p: [side * L.x + s * rx, lerp(y0, y1, (1 + c) / 2), hz + dz + c * rz], n: unit([s / rx, 9, c / rz]), a: [PART.LEG, leg, 3, 0], b: [region, pat, 0, 1] };
    });
    const slope = fore ? 1 : 0.94;
    // the coronet: a soft lip over the wall
    rings.push(crown(0.0515 * slope, 0.0525, 0.045, 0.095, -0.024, REGION.COAT, 1));
    for (const v of rings[rings.length - 1]) v.n = unit([v.n[0], 6, v.n[2]]);
    net(m, rings);
    // the hoof: a wall that slopes with the pastern, high at the toe and low at the heels, the bevel, the sole
    const walls = [
      [0.0505, 0.0515, 0.043, 0.093, -0.024, 0], [0.0585, 0.0615, 0.022, 0.048, -0.005, 0.5], [0.0655, 0.0705, 0.006, 0.006, 0.01, 1],
    ].filter((_, k) => !far || k !== 1);
    const hoof = walls.map(([rx, rz, y0, y1, dz, u]) => {
      const r = crown(rx * slope, rz, y0, y1, dz, REGION.HOOF, u);
      for (const v of r) v.n = unit([v.n[0] / 1, 11, v.n[2]]);
      return r;
    });
    net(m, hoof);
    const rim = hoof[hoof.length - 1].map((v) => ({ ...v, n: unit([v.n[0], -0.4, v.n[2]]) }));
    const under = hoof[hoof.length - 1].map((v) => ({ ...v, p: [lerp(v.p[0], side * L.x, 0.06), 0.0015, lerp(v.p[2], hz, 0.06)], n: [0, -1, 0], b: [REGION.SOLE, 0, 0, 0.8] }));
    net(m, [rim.map((v) => ({ ...v, b: [REGION.SOLE, 0, 0, 1] })), under], { cap: true });
    // the hair behind the fetlock
    if (!far) {
      for (let k = 0; k < 5; k++) {
        const s = (k - 2) / 2;
        const p0 = [side * L.x + s * 0.032, F[1] + 0.012 - 0.01 * Math.abs(s), F[0] - 0.045 + 0.014 * s * s];
        const pts = [p0, [p0[0] + s * 0.004, p0[1] - 0.028, p0[2] - 0.013], [p0[0] + s * 0.002, p0[1] - 0.052 - 0.012 * hash(leg, k), p0[2] - 0.004 + 0.008 * hash(k, leg)]];
        lock(m, pts, 0.042, 0.014, unit([s * 0.8, 0.1, -1]), () => [PART.LEG, leg, 3, 0], [REGION.FEATHER, hash(k, leg + 5), 0, 0.95]);
      }
    }
  }
}

/** The balls of the eyes in their lids. */
function eyes(m, far) {
  for (const side of [1, -1]) {
    m.setA(PART.HEAD).setB(REGION.EYE, 0, 0, 1);
    const c = headPoint(0.2, 0.024, side * 0.0835);
    m.ellipsoid(c, 0.0165, 0.0205, 0.0205, far ? 5 : 12, far ? 3 : 8);
    if (far) continue;
    // the lids: a heavy one with a crease above, a thin one below
    for (const [up, r, bulge] of [[1, 0.0062, 0.0165], [-1, 0.0042, 0.0135]]) {
      const pts = [];
      for (let k = 0; k <= 7; k++) {
        const u = -1 + (2 * k) / 7;
        const p = headPoint(0.2 + u * 0.027, 0.026 + up * bulge * Math.cos(u * 1.4) - 0.005 * u, side * (0.0958 - 0.013 * u * u));
        pts.push(p);
      }
      m.setB(REGION.SOLE, 1, 0, 1);
      m.tube(pts, pts.map((_, k) => r * (0.55 + 0.45 * Math.sin((Math.PI * k) / 7))), 5);
    }
  }
}

/** Ears: cupped leaves on the poll, open to the front, the tips curled in. */
function ears(m, far) {
  const K = far ? 3 : 8;
  const Q = far ? 4 : 10;
  for (const side of [1, -1]) {
    const [ex, ey, ez] = RIG.ear;
    const rings = [];
    for (let k = 0; k <= K; k++) {
      const u = k / K;
      const w = 0.032 * Math.pow(Math.sin(Math.PI * clamp(0.16 + 0.84 * u, 0, 1) ** 0.85), 0.75) + 0.0012;
      const d = lerp(0.034, 0.006, u);
      const mid = [side * (ex + 0.03 * Math.sin(u * 2) - 0.012 * u * u), ey - 0.045 + u * 0.175, ez + 0.012 * Math.sin(u * 2.4)];
      const ring = [];
      for (let j = 0; j < Q; j++) {
        const th = (j / Q) * TAU;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const front = c > 0.2;
        // (the cup: the front of the ring falls back into the leaf above the root)
        const cz = front ? c * d * lerp(1, -0.55, smooth(0.06, 0.3, u)) : c * d;
        ring.push({ p: [mid[0] + s * w, mid[1], mid[2] + cz], n: unit([s, 0.1, front && u > 0.1 ? 0.8 : c]), a: [PART.EAR, side, u, 0], b: [front && u > 0.1 && u < 0.97 ? REGION.SOLE : REGION.COAT, 2, 0, front ? lerp(0.45, 0.9, u) : 1] });
      }
      rings.push(ring);
    }
    // (one region a triangle: the leaf and its lining are two nets)
    if (far) {
      for (const r of rings) for (const v of r) v.b = [REGION.COAT, 6, 0, v.b[3]];
      net(m, rings, { cap: true });
      continue;
    }
    const back = [];
    const inner = [];
    for (const r of rings) {
      const order = Array.from({ length: Q }, (_, i) => r[(i + Math.floor(Q / 4)) % Q]);
      back.push(order.slice(0, Q / 2 + 2).map((v) => ({ ...v, b: [REGION.COAT, 6, 0, 1] })));
      const f = [r[(Q - Math.ceil(Q / 4) + 1) % Q], ...Array.from({ length: Q / 2 - 1 }, (_, i) => r[(Q - Math.ceil(Q / 4) + 2 + i) % Q])];
      inner.push(f.map((v) => ({ ...v, b: [REGION.SOLE, 2, 0, v.b[3]] })));
    }
    net(m, back, { open: true });
    net(m, inner, { open: true });
  }
}

/* ------------------------------------------------------------------------------------------- hair */

/**
 * A lock: a ribbon with a ridge and a back along `pts`, `width` at its broadest, running out to a point. `n0` is outwards
 * at the root (or `norms`, one a point), `rig(p, u)` what it follows.
 */
function lock(m, pts, width, thick, n0, rig, b, norms = null) {
  const K = pts.length;
  const rings = [];
  for (let k = 0; k < K; k++) {
    const p = pts[k];
    const q0 = pts[Math.max(0, k - 1)];
    const q1 = pts[Math.min(K - 1, k + 1)];
    const t = unit([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]);
    const n1 = norms ? norms[k] : n0;
    const w = unit(cross(t, n1));
    const n = unit(cross(w, t));
    const u = k / (K - 1);
    const h = (width / 2) * (k === K - 1 ? 0.04 : Math.min(1, 0.35 + 2.4 * u) * Math.sqrt(1 - u * 0.82));
    const d = thick * (k === K - 1 ? 0.1 : 1 - 0.6 * u);
    const at = (s, o) => [p[0] + w[0] * s + n[0] * o, p[1] + w[1] * s + n[1] * o, p[2] + w[2] * s + n[2] * o];
    const a = rig(p, u);
    const bb = [b[0], b[1], b[2], b[3] * lerp(0.8, 1, u)];
    const nn = (s, o) => unit([n[0] * o + w[0] * s, n[1] * o + w[1] * s, n[2] * o + w[2] * s]);
    rings.push([
      { p: at(-h, 0), n: nn(-0.75, 0.65), a, b: bb },
      { p: at(-h * 0.1, d), n: nn(0, 1), a, b: bb },
      { p: at(h, 0), n: nn(0.75, 0.65), a, b: bb },
      { p: at(0, -d * 0.4), n: nn(0, -1), a, b: bb },
    ]);
  }
  net(m, rings);
}

function hair(m, far) {
  const on = MASS.NECK | MASS.TRUNK | MASS.FORE;
  // ---- the mane falls on the right side, shorter towards the withers; a second, thinner layer over the first
  const locks = far ? 7 : 22;
  for (let layer = 0; layer < (far ? 1 : 2); layer++) {
    for (let i = 0; i < locks; i++) {
      const u = (i + (layer ? 0.5 : 0) + 0.5 * (hash(i, layer) - 0.5)) / locks;
      const P = neckPlane(0.75 + 6.15 * u);
      const down = unit([0, P.d[1] - P.c[1], P.d[0] - P.c[0]]);
      const len = lerp(0.15, 0.27, smooth(0, 0.45, u)) * (0.8 + 0.4 * hash(i, 7 + layer)) * (layer ? 0.8 : 1);
      const start = [0.004, P.c[1] + 0.004, P.c[0]];
      const steps = far ? 3 : 5;
      const pts = [];
      const norms = [];
      const lean = -0.18 + 0.36 * hash(i, 3 + layer);
      for (let k = 0; k <= steps; k++) {
        const v = k / steps;
        const s = v * len;
        const p = [start[0] - s * (0.95 - 0.35 * v) - 0.006, start[1] + down[1] * s * (0.35 + 0.85 * v) - 0.005, start[2] + down[2] * s * (0.35 + 0.85 * v) + lean * s * 0.5];
        const n = lay(p, 0.007 + 0.007 * layer + 0.01 * v * hash(i, 11), on);

        pts.push(p);
        norms.push([...n]);
      }
      lock(m, pts, (far ? 0.12 : 0.06) * (0.8 + 0.4 * hash(i, 5)), far ? 0.02 : 0.011, null, (p) => trunkRig(p, [0, 0, 0, 0]), [REGION.HAIR, hash(i, 21 + layer), 0, layer ? 1 : 0.86], norms);
    }
  }
  // (the parting along the crest)
  {
    const K = far ? 5 : 14;
    const rings = Array.from({ length: K + 1 }, (_, i) => {
      const P = neckPlane(lerp(0.6, 6.9, i / K));
      const up = unit([0, P.c[1] - P.d[1], P.c[0] - P.d[0]]);
      const o = [-0.006, P.c[1], P.c[0]];
      lay(o, -0.004, on);
      const r = 0.017 * Math.sin(Math.PI * clamp(0.1 + 0.85 * (i / K)));
      return Array.from({ length: 5 }, (_, j) => {
        const th = (j / 5) * TAU;
        const d = [Math.sin(th), up[1] * Math.cos(th), up[2] * Math.cos(th)];
        const p = [o[0] + d[0] * r * 1.3, o[1] + d[1] * r, o[2] + d[2] * r];
        return { p, n: d, a: trunkRig(p, [0, 0, 0, 0]), b: [REGION.HAIR, 0.35, 0, 1] };
      });
    });
    net(m, rings);
  }
  // ---- the forelock, between the ears down the forehead
  if (!far) {
    for (let i = 0; i < 7; i++) {
      const s = (i - 3) / 3;
      const len = 0.2 * (0.75 + 0.35 * hash(i, 31)) * (1 - 0.25 * s * s);
      const pts = [];
      const norms = [];
      for (let k = 0; k <= 5; k++) {
        const v = k / 5;
        const p = headPoint(-0.045 + v * (len + 0.03), 0.12, s * 0.02 + (s * 0.028 + 0.012 * (hash(i, 33) - 0.5)) * v);
        const n = lay(p, 0.004 + 0.004 * (1 - v) + 0.004 * hash(i, 35), MASS.HEAD | MASS.NECK);
        pts.push(p);
        norms.push([...n]);
      }
      lock(m, pts, 0.034, 0.009, null, () => [PART.HEAD, 0, 0, 0], [REGION.HAIR, hash(i, 37), 0, 0.95], norms);
    }
  }
  // ---- the tail: a dark heart and the locks round the dock, down to the hocks
  const T = RIG.tail;
  const fall = (v) => [T[1] - 0.02 - 0.93 * (0.1 * v + 0.9 * v * v * (1.55 - 0.55 * v)), T[0] - 0.055 - 0.085 * Math.sin(Math.min(1, v * 2.4) * 1.5)];
  const tail = (_, u) => [PART.TAIL, u, 0, 0];
  {
    const K = far ? 4 : 7;
    const rings = [];
    for (let k = 0; k <= K; k++) {
      const v = k / K;
      const [y, z] = fall(v * 0.93);
      const r = 0.034 + 0.04 * Math.sin(Math.PI * Math.min(1, 0.15 + v * 0.8)) * (far ? 1.35 : 1);
      rings.push(Array.from({ length: far ? 5 : 8 }, (_, j) => {
        const th = (j / (far ? 5 : 8)) * TAU;
        return { p: [Math.sin(th) * r * 1.05, y, z + Math.cos(th) * r * 0.72], n: unit([Math.sin(th), 0.1, Math.cos(th)]), a: tail(0, v), b: [REGION.HAIR, 0.3, 0, far ? 0.95 : 0.7] };
      }));
    }
    net(m, rings, { cap: true });
  }
  if (far) return;
  for (let i = 0; i < 24; i++) {
    const th = (i * 0.618 * TAU) % TAU;
    const root = 0.2 * hash(i, 41);
    const len = 0.78 + 0.24 * hash(i, 43);
    const wide = 0.052 + 0.03 * hash(i, 45);
    const pts = [];
    const norms = [];
    for (let k = 0; k <= 6; k++) {
      const v = k / 6;
      const w = root * (1 - v) + v * len;
      const [y, z] = fall(w);
      const r = lerp(0.03, wide, Math.sin(Math.min(1, w * 1.5) * 1.57)) * (1 - 0.35 * v * v);
      const a = th + 0.5 * (hash(i, 47) - 0.5) * v;
      pts.push([Math.sin(a) * r * 1.15, y, z + Math.cos(a) * r * 0.85]);
      norms.push(unit([Math.sin(a), 0.15, Math.cos(a)]));
    }
    lock(m, pts, 0.046, 0.011, null, (p, u) => tail(p, root * (1 - u) + u * len), [REGION.HAIR, hash(i, 49), 0, 1], norms);
  }
}

/* -------------------------------------------------------------------------------------- the harness */

/** Points between points: a Catmull-Rom curve through `pts` in `n` steps. */
function curve(pts, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(f));
    const t = f - k;
    const P = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(pts.length - 1, k + 2)]];
    out.push([0, 1, 2].map((c) => 0.5 * (2 * P[1][c] + (P[2][c] - P[0][c]) * t + (2 * P[0][c] - 5 * P[1][c] + 4 * P[2][c] - P[3][c]) * t * t + (3 * P[1][c] - P[0][c] - 3 * P[2][c] + P[3][c]) * t * t * t)));
  }
  return out;
}
const mirrored = (pts) => [...pts, ...pts.slice(0, -1).reverse().map((p) => [-p[0], p[1], p[2]])];

/**
 * A strap laid on the skin along `pts`: `w` wide, its face `thick` over the skin. `rig` 'trunk' (the field), or the four
 * numbers of `a`; `on` the masses it lies on.
 */
function strap(m, pts, w, n, o = {}) {
  const on = o.on || MASS.ALL & ~MASS.HEAD;
  const thick = o.thick || 0.007;
  const mid = curve(pts, m.far ? Math.max(3, n >> 2) : n);
  const norms = mid.map((p) => (o.free ? unit(o.free(p)) : lay(p, 0, on)));
  const rings = mid.map((p, k) => {
    const q0 = mid[Math.max(0, k - 1)];
    const q1 = mid[Math.min(mid.length - 1, k + 1)];
    const t = unit([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]);
    const s = unit(cross(t, norms[k]));
    const edge = (h) => {
      const e = [p[0] + s[0] * h, p[1] + s[1] * h, p[2] + s[2] * h];
      if (!o.free && !o.flat) lay(e, 0, on);
      return e;
    };
    const out = (e, l) => [e[0] + norms[k][0] * l, e[1] + norms[k][1] * l, e[2] + norms[k][2] * l];
    const l = edge(-w / 2);
    const r = edge(w / 2);
    const a = o.rig ? o.rig : trunkRig(p, [0, 0, 0, 0]);
    const b = [o.region ?? REGION.LEATHER, o.pat || 0, o.group || 0, 1];
    const nn = (q, c) => unit([norms[k][0] * c + s[0] * q, norms[k][1] * c + s[1] * q, norms[k][2] * c + s[2] * q]);
    return [
      { p: out(l, -0.004), n: nn(-1, 0.15), a, b: [b[0], b[1], b[2], 0.6] },
      { p: out(l, thick), n: nn(-0.4, 1), a, b },
      { p: out(p, thick * 1.35), n: nn(0, 1), a, b },
      { p: out(r, thick), n: nn(0.4, 1), a, b },
      { p: out(r, -0.004), n: nn(1, 0.15), a, b: [b[0], b[1], b[2], 0.6] },
    ];
  });
  net(m, rings, { open: true });
  return { mid, norms };
}

/** A buckle or a ring keeper: a small brass frame at a point of the skin, across the way `t`. */
function buckle(m, p, n, t, w, a, group = 0) {
  if (m.far) return;
  const s = unit(cross(t, n));
  m.setA(...a).setB(REGION.BRASS, 0, group, 1);
  m.torus([p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012], s, unit(cross(n, s)), [w * 0.55, w * 0.36], 0.0032, 8, 4);
}

function harness(m) {
  const far = m.far;
  const body = MASS.ALL & ~MASS.HEAD;
  const mask = MASS.NECK | MASS.TRUNK | MASS.FORE;
  // ---- collar: a stiff padded roll round the base of the neck against the shoulders, the hames in its groove
  {
    const P = neckPlane(1.25);
    const mid = [0, (P.c[1] + P.d[1]) / 2, (P.c[0] + P.d[0]) / 2];
    const up = unit([0, P.c[1] - P.d[1], P.c[0] - P.d[0]]);
    const fwd = [0, -up[2], up[1]]; // along the neck towards the head
    const K = far ? 10 : 30;
    const raw = Array.from({ length: K }, (_, k) => {
      const th = (k / K) * TAU;
      const d = unit([Math.sin(th), up[1] * Math.cos(th), up[2] * Math.cos(th)]);
      return Math.max(cast(...mid, ...d, 0.6, MASS.NECK | MASS.TRUNK), Math.min(0.4, cast(...mid, ...d, 0.6, mask)));
    });
    const R = raw.map((_, k) => {
      let s = 0;
      for (let i = -2; i <= 2; i++) s += raw[(k + i + K) % K] / 5;
      return Math.max(s, raw[k] - 0.012);
    });
    const at = (k, o, f) => {
      const th = (k / K) * TAU;
      const i = Math.floor(k);
      const r = lerp(R[((i % K) + K) % K], R[(((i + 1) % K) + K) % K], k - i) + o;
      const d = unit([Math.sin(th), up[1] * Math.cos(th), up[2] * Math.cos(th)]);
      return [d[0] * r, mid[1] + d[1] * r + fwd[1] * f, mid[2] + d[2] * r + fwd[2] * f];
    };
    const rig = [PART.NECK, COLLAR_WEIGHT, 0, 0];
    const Q = far ? 5 : 10;
    const rings = [];
    for (let k = 0; k <= K; k++) {
      const c = Math.cos((k / K) * TAU);
      // fuller low at the sides, where the pull is; slim over the crest
      const o = lerp(0.034, 0.046, smooth(0.8, -0.4, c));
      const l = lerp(0.036, 0.056, smooth(0.9, -0.3, c));
      rings.push(Array.from({ length: Q }, (_, j) => {
        const a = (j / Q) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // the groove for the hames at the front of the outer side
        const g = 1 - 0.18 * Math.exp(-(((a - 0.75) / 0.35) ** 2));
        const p = at(k, 0.8 * o + o * ca * g, l * sa * g - 0.01);
        const e = at(k, 0.8 * o + o * ca * g + 0.01 * ca, l * sa * g - 0.01 + 0.01 * sa);
        return { p, n: unit([e[0] - p[0], e[1] - p[1], e[2] - p[2]]), a: rig, b: [REGION.LEATHER, 0, 0, ca < -0.5 ? 0.45 : 1] };
      }));
    }
    net(m, rings);
    for (const side of far ? [] : [1, -1]) {
      // (th 0 the crest, half way round the breast)
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const k = side * lerp(0.055, 0.44, i / 14) * K;
        pts.push(at(k, 0.069 + 0.008 * Math.sin((Math.PI * i) / 14), 0.028));
      }
      pts.unshift([pts[0][0] + side * 0.012, pts[0][1] + 0.05, pts[0][2] - 0.008], [pts[0][0] + side * 0.004, pts[0][1] + 0.025, pts[0][2] - 0.004]);
      m.setA(...rig).setB(REGION.BRASS, 0, 0, 1);
      m.tube(pts, pts.map((_, i) => (i < 2 ? 0.006 : i > 14 ? 0.007 : 0.0105)), 7, { capEnd: true });
      m.ellipsoid(pts[0], 0.014, 0.014, 0.014, 6, 4);
      // the draught: a plate on the hames, the tug and its buckle
      const h = [side * RIG.hook[0], RIG.hook[1], RIG.hook[2]];
      m.setB(REGION.STEEL, 0, 0, 1);
      m.ellipsoid(h, 0.012, 0.024, 0.02, 6, 4);
      // terrets of the hames for the reins
      m.setB(REGION.BRASS, 0, 0, 1);
      const r = at(side * 0.17 * K, 0.092, 0.03);
      m.torus(r, [1, 0, 0], [0, 1, 0], 0.02, 0.0035, 10, 4);
    }
    if (!far) {
      // hame straps at the top and under the throat
      for (const [k0, w] of [[0, 0.055], [0.5, 0.05]]) {
        const pts = [];
        for (let i = -2; i <= 2; i++) pts.push(at((k0 + (i * w) / 2) * K, k0 ? 0.078 : 0.06 + 0.004 * Math.abs(i), k0 ? 0.024 : 0.016));
        strap(m, pts, 0.022, 6, { rig, free: (p) => [p[0], p[1] - mid[1], p[2] - mid[2]] });
      }
    }
  }

  // ---- the saddle: a narrow padded seat for the terrets on a coloured cloth, the girth under the ribs
  {
    const z = TERRET[2];
    const arc = (a0, a1, n, zz = z) => Array.from({ length: n + 1 }, (_, i) => {
      const th = lerp(a0, a1, i / n);
      const d = unit([Math.sin(th), Math.cos(th), 0]);
      const t = cast(0, 1.2, zz, d[0], d[1], 0, 0.6, MASS.TRUNK);
      return [d[0] * t, 1.2 + d[1] * t, zz];
    });
    const back = [PART.BODY, 0, 0, 0];
    if (!far) strap(m, arc(-1.12, 1.12, 8), 0.17, 12, { region: REGION.CLOTH, thick: 0.008, rig: back, on: MASS.TRUNK });
    strap(m, arc(-1.02, 1.02, 8), 0.115, 14, { thick: 0.026, rig: back, on: MASS.TRUNK });
    strap(m, arc(1, TAU - 1, 14, z + 0.012), 0.062, 24, { on: body });
    if (!far) {
      m.setA(...back);
      for (const side of [1, -1]) {
        m.setB(REGION.BRASS, 0, 0, 1);
        m.torus([side * TERRET[0], TERRET[1] - 0.012, TERRET[2]], [1, 0, 0], [0, 1, 0], 0.024, 0.0042, 12, 5);
        for (const [a, dz] of [[0.75, 0.042], [0.75, -0.042], [0.95, 0.042], [0.95, -0.042]]) {
          const d = [side * Math.sin(a), Math.cos(a)];
          const t = cast(0, 1.2, z + dz, d[0], d[1], 0, 0.6, MASS.TRUNK) + 0.029;
          m.ellipsoid([d[0] * t, 1.2 + d[1] * t, z + dz], 0.007, 0.007, 0.007, 6, 3);
        }
        const g = arc(side * 1.25, side * 1.26, 1, z + 0.012)[0];
        buckle(m, g, normalAt(...g, body), [0, 1, 0], 0.05, trunkRig(g, [0, 0, 0, 0]));
      }
      // the backstrap along the spine and the crupper round the dock
      const spine = [z - 0.05, 0.02, -0.2, -0.42, -0.62, -0.78, -0.87].map((zz) => [0, 1.2 + cast(0, 1.2, zz, 0, 1, 0, 0.6, MASS.TRUNK | MASS.DOCK), zz]);
      strap(m, spine, 0.03, 18, { on: MASS.TRUNK | MASS.DOCK });
      const loop = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * TAU;
        return [Math.sin(a) * 0.052, 1.492 + Math.cos(a) * 0.05, -0.925 - 0.02 * Math.cos(a)];
      });
      m.setA(PART.BODY).setB(REGION.LEATHER, 0, 0, 1);
      m.tube(loop, 0.0105, 6);
    }
  }

  // ---- breeching (a horse in shafts): a broad strap round the buttocks held by two hip straps
  {
    const group = GROUP.BREECHING;
    const round = mirrored([[0.29, 1.19, 0.02], [0.3, 1.18, -0.22], [0.31, 1.165, -0.45], [0.31, 1.15, -0.68], [0.24, 1.14, -0.86], [0.12, 1.135, -0.93], [0, 1.135, -0.9]]);
    // (across the hollow between the buttocks the strap is straight)
    strap(m, round, 0.055, far ? 40 : 30, { group, thick: 0.009, on: body });
    if (!far) {
      for (const zz of [-0.4, -0.66]) {
        const pts = mirrored([[0.31, 1.17, zz - 0.02], [0.27, 1.38, zz], [0.14, 1.58, zz + 0.02], [0, 1.64, zz + 0.03]]);
        strap(m, pts, 0.026, 16, { group });
      }
      for (const side of [1, -1]) {
        const p = [side * 0.3, 1.2, 0.0];
        const n = lay(p, 0, body);
        buckle(m, p, n, [0, 0, 1], 0.045, trunkRig(p, [0, 0, 0, 0]), group);
      }
    }
  }

  if (!far) bridle(m);
  plume(m);
  rug(m);
}

function bridle(m) {
  const on = MASS.HEAD | MASS.NECK;
  const head = [PART.HEAD, 0, 0, 0];
  const H = headPoint;
  const put = (pts, w, n, o = {}) => strap(m, pts, w, n, { rig: head, on, thick: 0.0055, ...o });
  // the crownpiece behind the ears and down behind the eyes to the bit
  put(mirrored([H(0.527, -0.022, 0.062), H(0.4, -0.03, 0.07), H(0.28, -0.045, 0.09), H(0.17, -0.05, 0.1), H(0.07, -0.02, 0.1), H(-0.01, 0.0, 0.095), H(-0.032, 0.03, 0.078), H(-0.046, 0.055, 0.045), H(-0.05, 0.065, 0)]), 0.021, 44, { flat: true });
  // the browband under the ears, brass on leather
  put(mirrored([H(0.035, -0.005, 0.1), H(0.04, 0.06, 0.08), H(0.05, 0.12, 0.03), H(0.053, 0.125, 0)]), 0.026, 16);
  put(mirrored([H(0.035, 0.03, 0.1), H(0.041, 0.07, 0.075), H(0.05, 0.12, 0.03), H(0.053, 0.125, 0)]), 0.013, 14, { region: REGION.BRASS, thick: 0.009 });
  // the noseband all round, the throatlash loose behind the jaw
  put(mirrored([H(0.4, 0.09, 0), H(0.4, 0.05, 0.06), H(0.405, -0.02, 0.09), H(0.415, -0.08, 0.05), H(0.42, -0.1, 0)]), 0.027, 24);
  {
    // (a ring from the crownpiece round the throat, found from inside: between jaw and neck the nearest skin is no guide)
    const top = H(-0.03, 0.04, 0);
    const low = H(0.265, -0.14, 0);
    const c = [0, (top[1] + low[1]) / 2, (top[2] + low[2]) / 2];
    const up = unit([0, top[1] - low[1], top[2] - low[2]]);
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const th = 0.62 + ((Math.PI - 0.62) * k) / 12;
      const d = [Math.sin(th), up[1] * Math.cos(th), up[2] * Math.cos(th)];
      const r = cast(...c, ...d, 0.5, on) + 0.002 + 0.01 * (k / 12) ** 2;
      pts.push([d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]);
    }
    put(mirrored(pts), 0.014, 36, { free: (p) => [p[0], p[1] - c[1], p[2] - c[2]] });
  }
  for (const side of [1, -1]) {
    // the bit: a ring at the corner of the lips
    const b = [side * RIG.bit[0], RIG.bit[1], RIG.bit[2]];
    m.setA(...head).setB(REGION.STEEL, 0, 0, 1);
    m.torus(b, [0, RIG.headDir[1], RIG.headDir[0]], [0, RIG.headDir[0], -RIG.headDir[1]], 0.03, 0.0042, 14, 5);
    m.tube([[b[0], b[1], b[2]], [b[0] * 0.5, b[1] + 0.003, b[2]]], 0.006, 5);
    // rosette where browband and cheekpiece meet
    const r = H(0.037, 0.005, side * 0.12);
    const n = lay(r, 0.012, on);
    m.setB(REGION.BRASS, 0, 0, 1);
    m.ellipsoid(r, 0.007, 0.016, 0.016, 8, 4);
    // the blinker: a curved leather plate on the cheekpiece that stands off before the eye
    const E = (u, v, o) => {
      // u along the head, v towards the face, both -1..1 rounded to a soft square
      const k = 1 - 0.16 * u * u * v * v;
      return H(0.192 + u * k * 0.052, 0.014 + v * k * 0.052, side * (0.118 + 0.02 * (v + 1) * 0.5 + 0.012 * (1 - v * v) + o));
    };
    for (const o of [0.003, -0.003]) {
      const rings = [];
      for (let i = 0; i <= 6; i++) {
        rings.push(Array.from({ length: 7 }, (_, j) => {
          const u = -1 + i / 3;
          const v = -1 + j / 3;
          const edge = Math.max(Math.abs(u), Math.abs(v)) > 0.99 ? 0 : 1;
          const n2 = unit([side * Math.sign(o), -0.1 * u, 0.1 * v]);
          return { p: E(u, v, o * edge), n: n2, a: head, b: [REGION.LEATHER, 0, GROUP.BLINKERS, o > 0 ? 1 : 0.6] };
        }));
      }
      net(m, rings, { open: true });
    }
    m.setA(...head).setB(REGION.BRASS, 0, GROUP.BLINKERS, 1);
    m.ellipsoid(E(0, 0, 0.008), 0.005, 0.015, 0.015, 10, 4);
    m.tube([[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1]].map(([u, v]) => E(u * 0.97, v * 0.97, 0.002)), 0.0028, 4);
  }
}

/** The plume on the crownpiece (coaches): a spray of feathers from a brass cup. */
function plume(m) {
  const base = headPoint(-0.05, 0.085, 0);
  const far = m.far;
  if (!far) {
    m.setA(PART.PLUME, 0).setB(REGION.BRASS, 0, GROUP.PLUME, 1);
    m.tube([[0, base[1] - 0.02, base[2]], [0, base[1] + 0.03, base[2]]], [0.007, 0.014], 7, { capEnd: true });
  }
  const n = far ? 4 : 12;
  for (let i = 0; i < n; i++) {
    const th = (i * 0.618 * TAU) % TAU;
    const out = i === 0 ? 0 : 0.035 + 0.055 * hash(i, 61);
    const h = 0.2 + 0.1 * hash(i, 63) - out * 0.6;
    const pts = [];
    const K = far ? 3 : 5;
    for (let k = 0; k <= K; k++) {
      const v = k / K;
      pts.push([Math.sin(th) * out * v * (0.5 + v), base[1] + 0.02 + h * Math.sin(v * 1.75) / Math.sin(1.75) * (1 - 0.15 * v * v * (out / 0.09)), base[2] + Math.cos(th) * out * v * (0.5 + v) - 0.05 * v * v]);
    }
    lock(m, pts, far ? 0.09 : 0.045, far ? 0.03 : 0.014, unit([Math.sin(th), 0.4, Math.cos(th) + 0.01]), (_, u) => [PART.PLUME, u, 0, 0], [REGION.PLUME, hash(i, 65), GROUP.PLUME, 1]);
  }
}

/** The rug for standing in the cold: over the back from the withers to the tail, hanging free below the ribs. */
function rug(m) {
  const far = m.far;
  const nu = far ? 4 : 9;
  const nv = far ? 6 : 16;
  const on = MASS.TRUNK | MASS.HIND | MASS.FORE;
  const at = (u, v) => {
    const z = lerp(-0.9, 0.36, u);
    const th = lerp(-2.0, 2.0, v);
    const s = Math.abs(th);
    const dir = (q) => [Math.sin(q), Math.cos(q)];
    const top = 1.55; // where the cloth leaves the body and hangs
    const d = dir(Math.min(s, top));
    const c = axisY(z);
    const t = cast(0, c, z, d[0], d[1], 0, 0.62, on) + 0.022 + 0.026 * smooth(0.13, 0.07, Math.abs(z - TERRET[2])) * smooth(1.35, 1.05, s);
    let x = d[0] * t;
    let y = c + d[1] * t;
    if (s > top) {
      y -= (s - top) * 0.62;
      x += 0.012 + 0.014 * Math.sin(z * 21) * ((s - top) / 0.45);
    }
    return [Math.sign(th || 1) * x, y, z + 0.012 * Math.sin(th * 3) * (u < 0.05 ? 1 : 0)];
  };
  const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => at(i / nu, j / nv)));
  const rings = (lift, region, pick) => grid.map((row, i) => row.map((p, j) => {
    const a = grid[Math.min(nu, i + 1)][j];
    const b = grid[Math.max(0, i - 1)][j];
    const c = row[Math.min(nv, j + 1)];
    const e = row[Math.max(0, j - 1)];
    let n = unit(cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - e[0], c[1] - e[1], c[2] - e[2]]));
    if (n[0] * p[0] + n[1] * (p[1] - 1.2) < 0) n = [-n[0], -n[1], -n[2]];
    return { p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n: lift < 0 ? [-n[0], -n[1], -n[2]] : n, a: [PART.BODY, 0, 0, 0], b: [region, 0, GROUP.RUG, lift < 0 ? 0.5 : 1] };
  })).filter((_, i) => !pick || pick(i));
  net(m, rings(0.004, REGION.RUG), { open: true });
  if (far) return;
  net(m, rings(-0.004, REGION.RUG), { open: true });
  // the binding along the hems
  for (const j of [0, nv]) {
    m.setA(PART.BODY).setB(REGION.RUG_TRIM, 0, GROUP.RUG, 1);
    m.tube(grid.map((r) => r[j]), 0.008, 5);
  }
  for (const i of [0, nu]) m.tube(grid[i].filter((_, j) => j % 2 === 0), 0.008, 5);
}

/* ---------------------------------------------------------------------------------------- the build */

/** The far model keeps small round things out and has fewer sides everywhere. */
function tune(m, far) {
  m.far = far;
  if (!far) return;
  const E = m.ellipsoid.bind(m);
  m.ellipsoid = (c, rx, ry, rz, nu = 10, nv = 6) => E(c, rx, ry, rz, Math.max(4, Math.round(nu * 0.6)), Math.max(3, Math.round(nv * 0.6)));
}

/**
 * Build the horse.
 * @param {Object} [o]
 * @param {boolean} [o.detail] false: the cheap far model
 * @param {boolean} [o.bare] without harness, plume and rug (inspection)
 * @returns {{vertices: Float32Array, indices: Uint16Array|Uint32Array, count: number, triangles: number}}
 */
export function buildHorse(o = {}) {
  const m = new MeshBuilder();
  tune(m, o.detail === false);
  skin(m, m.far);
  hair(m, m.far);
  if (!o.bare) harness(m);
  return m.finish();
}

/** Rest joints of a leg as a flat list `[z0, y0, z1, y1, z2, y2, z3, y3]` (fore: A E K F; hind: P S T F). */
export function restJoints(fore) {
  const L = fore ? RIG.fore : RIG.hind;
  const J = fore ? [L.A, L.E, L.K, L.F] : [L.P, L.S, L.T, L.F];
  return J.flat();
}
