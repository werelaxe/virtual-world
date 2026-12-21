/**
 * The procedural carriage horse (life.md §5.2): a heavy cross-bred of 1.65 m at the withers, built from lofted
 * anatomical sections (barrel, neck, head with jowl, ears, eyes, legs with their real joints, hooves, mane,
 * forelock, tail) and dressed in a black collar harness with brass fittings (collar and hames, saddle pad with
 * terrets, girth, backstrap and crupper, breeching for a horse in shafts, bridle with blinkers, browband,
 * noseband and bit), a plume for coaches and a rug for standing in the cold.
 *
 * Plain typed arrays (mesh.js); built once, in a worker when there is one.
 *
 * ## Modelling frame and rig
 *
 * Metres at withers 1.65 (instances scale it), x to the horse's LEFT, y up, z forward (towards the nose), origin
 * on the ground under the middle of the body: a right-handed frame, so a three.js yaw maps it without mirroring.
 * Legs: 0 left fore, 1 right fore, 2 left hind, 3 right hind.
 *
 * The rest pose stands square. The vertex shader (render.js) re-poses each vertex from the per-instance pose
 * written by gait.js:
 * - `a` = rig: `a0` part (`PART`), then per part:
 *   BODY: -; NECK: `a1` weight of the neck rotation, `a2` weight of the head rotation; HEAD: -;
 *   EAR: `a1` side (+1 left, -1 right), `a2` height up the ear 0..1; LEG: `a1` leg, `a2` segment 0..3,
 *   `a3` weight of the segment above (of the body for segment 0); TAIL: `a1` position along the tail 0..1;
 *   PLUME: `a1` height 0..1 (wobble).
 * - `b` = paint: `b0` region (`REGION`), `b1` pattern coordinate (legs: 0 at the elbow / stifle, 1 at the
 *   coronet; head: 0 at the poll, 1 at the lips), `b2` group (`GROUP`: harness that some horses lack), `b3`
 *   baked ambient occlusion 0..1.
 *
 * Leg segments: fore 0 upper arm (point of shoulder A -> elbow E), 1 forearm (E -> knee K), 2 cannon
 * (K -> fetlock F), 3 pastern and hoof (rigid, turned by the hoof angle about F); hind 0 thigh (hip P ->
 * stifle S), 1 gaskin (S -> hock T), 2 cannon (T -> F), 3 pastern and hoof.
 */
import { MeshBuilder } from './mesh.js';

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
});
/** Harness groups: drawn only when the instance has the bit `1 << group` (group 0: always). */
export const GROUP = Object.freeze({ ALWAYS: 0, PLUME: 1, RUG: 2, BREECHING: 3, BLINKERS: 4 });

/** Height at the withers of the model, metres. */
export const WITHERS = 1.65;

/**
 * Rest joints in the sagittal plane `[z, y]`, metres, and the lateral offset of each leg.
 * Fore: A point of shoulder, E elbow, K knee, F fetlock, H hoof centre on the ground; S the pivot of the
 * shoulder blade (inside the body). Hind: P hip, S stifle, T hock, F fetlock, H hoof centre.
 */
export const RIG = Object.freeze({
  fore: { S: [0.4, 1.5], A: [0.8, 1.16], E: [0.53, 0.96], K: [0.54, 0.5], F: [0.54, 0.175], H: [0.62, 0], x: 0.165 },
  hind: { P: [-0.62, 1.28], S: [-0.4, 0.95], T: [-0.7, 0.57], F: [-0.69, 0.175], H: [-0.61, 0], x: 0.17 },
  /** Pivot of the neck rotation, and the poll (pivot of the head). */
  neck: [0.62, 1.4],
  poll: [1.04, 2.06],
  /** Head axis from the poll to the muzzle, unit `[z, y]`, and its length. */
  headDir: [0.5, -0.866],
  headLen: 0.62,
  /** Root of the tail. */
  tail: [-0.9, 1.5],
  /** Pivot of the body's pitch and roll. */
  torso: [0, 1.2],
  /** Ear bases `[x, y, z]` (left; the right one mirrors x). */
  ear: [0.065, 2.12, 1.0],
  /** Bit rings `[x, y, z]` (left), where the reins attach. */
  bit: [0.085, 1.62, 1.22],
  /** The hames' trace hooks `[x, y, z]` (left), where the traces attach. */
  hook: [0.24, 1.22, 0.62],
});

/* ------------------------------------------------------------------------------------- body profile */

/**
 * Barrel stations: `[z, top y, bottom y, y of the widest point, half width]`. The cross-section is a
 * superellipse whose top and bottom halves have their own radii.
 */
const BARREL = [
  [-0.975, 1.4, 1.3, 1.36, 0.02],
  [-0.955, 1.47, 1.15, 1.32, 0.1],
  [-0.92, 1.525, 1.0, 1.29, 0.17],
  [-0.86, 1.575, 0.92, 1.27, 0.22],
  [-0.76, 1.625, 0.87, 1.25, 0.26],
  [-0.64, 1.648, 0.87, 1.24, 0.278],
  [-0.5, 1.638, 0.9, 1.22, 0.288],
  [-0.38, 1.612, 0.945, 1.19, 0.292],
  [-0.24, 1.588, 0.905, 1.15, 0.306],
  [-0.08, 1.568, 0.85, 1.13, 0.316],
  [0.08, 1.566, 0.825, 1.13, 0.32],
  [0.22, 1.585, 0.82, 1.15, 0.31],
  [0.34, 1.625, 0.835, 1.18, 0.294],
  [0.46, 1.655, 0.875, 1.22, 0.268],
  [0.58, 1.63, 0.915, 1.22, 0.248],
  [0.68, 1.56, 0.965, 1.22, 0.234],
  [0.77, 1.46, 1.0, 1.2, 0.214],
  [0.84, 1.36, 1.035, 1.19, 0.18],
  [0.885, 1.27, 1.075, 1.17, 0.115],
  [0.905, 1.2, 1.12, 1.16, 0.03],
];

/** Neck sections: crest `[z, y]`, throat `[z, y]`, half width, weight of the neck rotation, of the head. */
const NECK = [
  [[0.4, 1.64], [0.82, 1.06], 0.205, 0, 0],
  [[0.5, 1.73], [0.92, 1.2], 0.2, 0.15, 0],
  [[0.6, 1.83], [0.99, 1.35], 0.18, 0.35, 0],
  [[0.7, 1.92], [1.04, 1.5], 0.158, 0.55, 0],
  [[0.8, 1.995], [1.08, 1.63], 0.138, 0.75, 0],
  [[0.89, 2.055], [1.11, 1.74], 0.122, 0.9, 0.1],
  [[0.96, 2.09], [1.13, 1.83], 0.11, 1, 0.35],
  [[1.02, 2.108], [1.15, 1.9], 0.102, 1, 0.75],
];

/** Weight of the neck rotation at the collar (the hames and their trace hooks move with it). */
export const COLLAR_WEIGHT = NECK[1][3] + (NECK[2][3] - NECK[1][3]) * 0.25;

/**
 * Head stations along the head axis from the poll: `[t metres, face offset, jaw offset, half width]`. The face
 * side is the forehead and the bridge of the nose (flat and broad), the jaw side the cheeks and the chin.
 */
const HEAD = [
  [-0.02, 0.04, 0.085, 0.072],
  [0.02, 0.075, 0.145, 0.095],
  [0.08, 0.095, 0.205, 0.113],
  [0.15, 0.1, 0.225, 0.121],
  [0.22, 0.1, 0.205, 0.122],
  [0.29, 0.092, 0.155, 0.107],
  [0.36, 0.083, 0.11, 0.089],
  [0.43, 0.078, 0.085, 0.078],
  [0.5, 0.076, 0.075, 0.074],
  [0.55, 0.077, 0.074, 0.08],
  [0.585, 0.071, 0.072, 0.079],
  [0.61, 0.056, 0.063, 0.067],
  [0.628, 0.026, 0.041, 0.041],
];

/**
 * Leg rings: `[segment, along 0..1, lateral radius, fore-aft radius, fore-aft offset, blend]`; the blend is the
 * weight of the segment above (along < 0.5) or of the segment below (along > 0.5), for the rings at the joints.
 */
const FORE_RINGS = [
  [0, 0.0, 0.085, 0.095, -0.05, 0.85],
  [0, 0.3, 0.11, 0.13, -0.02, 0.55],
  [0, 0.65, 0.105, 0.13, -0.01, 0.2],
  [0, 0.92, 0.092, 0.115, -0.02, 0],
  [1, 0.02, 0.085, 0.112, -0.012, 0.45],
  [1, 0.14, 0.08, 0.1, 0, 0.05],
  [1, 0.35, 0.07, 0.083, 0.004, 0],
  [1, 0.62, 0.056, 0.065, 0.002, 0],
  [1, 0.86, 0.05, 0.057, 0, 0],
  [1, 0.97, 0.058, 0.064, 0.004, 0.25],
  [2, 0.06, 0.056, 0.062, 0.002, 0.55],
  [2, 0.2, 0.044, 0.054, -0.004, 0],
  [2, 0.55, 0.041, 0.052, -0.006, 0],
  [2, 0.82, 0.045, 0.057, -0.006, 0],
  [2, 0.97, 0.054, 0.067, -0.012, 0.15],
];
const HIND_RINGS = [
  [0, 0.0, 0.17, 0.23, 0, 0.9],
  [0, 0.35, 0.172, 0.25, -0.03, 0.6],
  [0, 0.7, 0.152, 0.225, -0.05, 0.25],
  [0, 0.95, 0.128, 0.195, -0.06, 0],
  [1, 0.08, 0.112, 0.178, -0.065, 0.4],
  [1, 0.3, 0.097, 0.152, -0.055, 0],
  [1, 0.55, 0.079, 0.116, -0.035, 0],
  [1, 0.8, 0.062, 0.088, -0.018, 0],
  [1, 0.97, 0.062, 0.09, -0.03, 0.25],
  [2, 0.05, 0.058, 0.082, -0.02, 0.55],
  [2, 0.16, 0.048, 0.066, -0.006, 0.05],
  [2, 0.5, 0.042, 0.056, -0.004, 0],
  [2, 0.82, 0.045, 0.058, -0.006, 0],
  [2, 0.97, 0.054, 0.068, -0.012, 0.15],
];
/** The far model's leg rings: the joints, the top and the bottom, one ring in the middle of each bone. */
const FORE_FAR = [0, 1, 2, 4, 7, 10, 12, 14].map((k) => FORE_RINGS[k]);
const HIND_FAR = [0, 1, 4, 6, 9, 11, 13].map((k) => HIND_RINGS[k]);

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Superellipse point: `c` cos, `s` sin, exponent `e` (1 = ellipse, < 1 boxier). */
function sup(c, e) {
  return Math.sign(c) * Math.pow(Math.abs(c), e);
}

/* ------------------------------------------------------------------------------------- the surfaces */

/** A point of the barrel surface at station values and ring angle `th` (0 = top, pi/2 = left side). */
function barrelPoint(st, th, out) {
  const [z, top, bot, yw, hw] = st;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const r = c > 0 ? top - yw : yw - bot;
  out[0] = sup(s, 0.85) * hw;
  out[1] = yw + sup(c, 0.9) * r;
  out[2] = z;
  return out;
}

/** Interpolated barrel station at z. */
function barrelAt(z) {
  for (let k = 0; k < BARREL.length - 1; k++) {
    const a = BARREL[k];
    const b = BARREL[k + 1];
    if (z <= b[0]) {
      const t = Math.max(0, (z - a[0]) / (b[0] - a[0]));
      return [z, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t)];
    }
  }
  return BARREL[BARREL.length - 1].slice();
}

/** A ring of the neck: section values and angle `th` (0 = crest, pi = throat, pi/2 = left). */
function neckPoint(sec, th, out) {
  const [crest, throat, hw] = sec;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const t = (1 - c) / 2;
  // the crest is narrow, the middle of the neck full, the throat rounded
  const wf = 0.45 + 0.55 * Math.sin(Math.min(Math.PI, th * 1.15 + 0.05));
  out[0] = s * hw * wf;
  out[1] = lerp(crest[1], throat[1], t);
  out[2] = lerp(crest[0], throat[0], t);
  return out;
}

/** Head local frame -> model: `t` along the axis from the poll, `f` towards the face, `x` lateral. */
function headPoint(t, f, x, out) {
  const [az, ay] = RIG.headDir;
  const fz = -ay;
  const fy = az; // face direction: the axis turned 90 degrees towards the front
  out[0] = x;
  out[1] = RIG.poll[1] + ay * t + fy * f;
  out[2] = RIG.poll[0] + az * t + fz * f;
  return out;
}

function headStation(t) {
  for (let k = 0; k < HEAD.length - 1; k++) {
    const a = HEAD[k];
    const b = HEAD[k + 1];
    if (t <= b[0]) {
      const u = Math.max(0, (t - a[0]) / (b[0] - a[0]));
      return [t, lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
    }
  }
  return HEAD[HEAD.length - 1].slice();
}

/** A head ring point: station, angle (0 = face side, pi = jaw side, pi/2 = left). */
function headRingPoint(st, th, out) {
  const [t, face, jaw, hw] = st;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const f = c > 0 ? sup(c, 0.7) * face : sup(c, 1.1) * jaw;
  // broad flat forehead, narrow between the jaws
  const wf = c > 0 ? 1 - 0.1 * c : 1 + 0.5 * c;
  return headPoint(t, f, sup(s, 0.8) * hw * wf, out);
}

/** The terrets on the saddle pad (left; mirror x for the right), where the reins run through. */
export const TERRET = (() => {
  const t = [0, 0, 0];
  barrelPoint(barrelAt(0.24), 0.38, t);
  return [t[0], t[1] + 0.085, t[2]];
})();

/* ---------------------------------------------------------------------------------------- the build */

/**
 * Build the horse.
 * @param {Object} [o]
 * @param {number} [o.sides] ring resolution of the body (default 16, far 9)
 * @param {boolean} [o.detail] false: the cheap far model
 * @returns {{vertices: Float32Array, indices: Uint16Array|Uint32Array, count: number, triangles: number}}
 */
export function buildHorse(o = {}) {
  const far = o.detail === false;
  const m = new MeshBuilder();
  tune(m, far);
  const N = o.sides || (far ? 7 : 16);
  // the far model keeps the stations that carry the silhouette and the joints, and drops the ones between
  const pick = (list, keep) => (far ? list.filter((_, k) => keep(k, list.length - 1)) : list);
  const tmp = [0, 0, 0];

  // ---- barrel
  {
    const rings = [];
    const zs = [];
    for (let k = 0; k < BARREL.length; k++) {
      if (far && k % 2 === 1 && k < BARREL.length - 1 && k > 1) continue;
      zs.push(BARREL[k][0]);
      if (!far && k < BARREL.length - 1 && BARREL[k + 1][0] - BARREL[k][0] > 0.1) zs.push((BARREL[k][0] + BARREL[k + 1][0]) / 2);
    }
    for (const z of zs) {
      const st = barrelAt(z);
      const ring = [];
      for (let j = 0; j < N; j++) {
        barrelPoint(st, (j / N) * TAU, tmp);
        ring.push(tmp[0], tmp[1], tmp[2]);
      }
      rings.push(ring);
    }
    m.setA(PART.BODY);
    m.loft(rings, {
      capStart: true,
      capEnd: true,
      attr: (k, j, a, b) => {
        const z = zs[k];
        const th = j < 0 ? 0 : (j / N) * TAU;
        // darker under the belly and in the groin
        const under = Math.max(0, -Math.cos(th));
        const groin = Math.exp(-((z + 0.42) ** 2) / 0.02) * under;
        b[0] = REGION.COAT;
        b[1] = 0;
        b[2] = 0;
        b[3] = 1 - 0.28 * under * under - 0.25 * groin;
      },
    });
  }

  // ---- neck
  {
    const rings = [];
    const secs = pick(NECK, (k, last) => k <= 2 || k === last || k % 2 === 0);
    for (const sec of secs) {
      const ring = [];
      for (let j = 0; j < N; j++) {
        neckPoint(sec, (j / N) * TAU, tmp);
        ring.push(tmp[0], tmp[1], tmp[2]);
      }
      rings.push(ring);
    }
    m.loft(rings, {
      attr: (k, j, a, b) => {
        a[0] = PART.NECK;
        a[1] = secs[k][3];
        a[2] = secs[k][4];
        b[0] = REGION.COAT;
        b[1] = 0;
        b[2] = 0;
        const th = j < 0 ? 0 : (j / N) * TAU;
        b[3] = 1 - 0.18 * Math.max(0, -Math.cos(th));
      },
    });
  }

  // ---- head
  const headStart = m.count;
  {
    const ts = [];
    for (const st of pick(HEAD, (k, last) => k % 2 === 0 || k === last)) ts.push(st[0]);
    const rings = [];
    for (const t of ts) {
      const st = headStation(t);
      const ring = [];
      for (let j = 0; j < N; j++) {
        headRingPoint(st, (j / N) * TAU, tmp);
        ring.push(tmp[0], tmp[1], tmp[2]);
      }
      rings.push(ring);
    }
    m.setA(PART.HEAD);
    m.loft(rings, {
      capStart: true,
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.HEAD;
        b[0] = REGION.COAT;
        b[1] = (ts[k] + 0.02) / 0.65;
        b[2] = 0;
        b[3] = 1;
      },
    });
    // eyes: dark glossy domes on the sides of the forehead, under a slight brow
    for (const side of [1, -1]) {
      const st = headStation(0.2);
      const c = [0, 0, 0];
      headPoint(0.2, 0.035, side * (st[3] * 0.93), c);
      m.setA(PART.HEAD).setB(REGION.EYE, 0, 0, 1);
      const e0 = m.count;
      m.ellipsoid(c, 0.026, 0.022, 0.03, 10, 6);
      // brow: a small arch above the eye
      if (!far) {
        m.setB(REGION.COAT, 0.3, 0, 0.9);
        const bc = [0, 0, 0];
        headPoint(0.185, 0.07, side * st[3] * 0.86, bc);
        m.ellipsoid(bc, 0.022, 0.016, 0.04, 8, 4);
      }
      void e0;
    }
  }

  // ---- ears: cupped leaves on the poll, open to the front
  for (const side of [1, -1]) {
    const [ex, ey, ez] = RIG.ear;
    const rings = [];
    const H = 0.165;
    const K = far ? 3 : 7;
    for (let k = 0; k <= K; k++) {
      const u = k / K;
      const w = 0.038 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (1 - 0.25 * u) + 0.002;
      const d = 0.026 * (1 - u) + 0.004;
      const y = ey + u * H;
      const z = ez + 0.02 * u - 0.012 * u * u;
      const x = side * (ex + 0.025 * u);
      const ring = [];
      const M = far ? 4 : 8;
      for (let j = 0; j < M; j++) {
        const th = (j / M) * TAU;
        // a cup: the front face is hollow
        const cz = Math.cos(th);
        const sx = Math.sin(th);
        const hollow = cz > 0 ? 0.35 : 1;
        ring.push(x + sx * w, y, z + cz * d * hollow);
      }
      rings.push(ring);
    }
    m.loft(rings, {
      capStart: false,
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.EAR;
        a[1] = side;
        a[2] = k / K;
        b[0] = REGION.COAT;
        b[1] = 0;
        b[2] = 0;
        b[3] = j >= 0 && Math.cos(((j < 0 ? 0 : j) / 8) * TAU) > 0.3 ? 0.55 : 1;
      },
    });
  }

  // ---- legs
  for (let leg = 0; leg < 4; leg++) {
    const fore = leg < 2;
    const L = fore ? RIG.fore : RIG.hind;
    const side = leg % 2 === 0 ? 1 : -1;
    const x0 = side * L.x;
    const J = fore ? [L.A, L.E, L.K, L.F] : [L.P, L.S, L.T, L.F];
    const RINGS = fore ? (far ? FORE_FAR : FORE_RINGS) : far ? HIND_FAR : HIND_RINGS;
    const M = far ? 4 : 8;
    const rings = [];
    const meta = [];
    for (const [seg, along, rx, rz, off, w] of RINGS) {
      const p0 = J[seg];
      const p1 = J[seg + 1];
      const dz = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const l = Math.hypot(dz, dy);
      // forward perpendicular of the segment in the (z, y) plane
      let pz = dy / l;
      let py = -dz / l;
      if (pz < 0) {
        pz = -pz;
        py = -py;
      }
      const cz = lerp(p0[0], p1[0], along) + pz * off;
      const cy = lerp(p0[1], p1[1], along) + py * off;
      const ring = [];
      for (let j = 0; j < M; j++) {
        const th = (j / M) * TAU;
        // the back of the cannon is flat (the tendons), the front rounded
        const c = Math.cos(th);
        const s = Math.sin(th);
        const rr = seg === 2 && c < 0 ? 0.85 : 1;
        ring.push(x0 + s * rx * (seg === 0 ? 1 : 0.95), cy + py * c * rz * rr, cz + pz * c * rz * rr);
      }
      rings.push(ring);
      // a ring near the top of a segment blends with the segment above (the body for segment 0); one near its
      // bottom blends with the segment below
      if (along > 0.5 && w > 0) meta.push([seg + 1, 1 - w, (seg + along) / 3]);
      else meta.push([seg, w, (seg + along) / 3]);
    }
    m.loft(rings, {
      capStart: true,
      attr: (k, j, a, b) => {
        const [seg, w, u] = meta[k];
        a[0] = PART.LEG;
        a[1] = leg;
        a[2] = seg;
        a[3] = w;
        b[0] = REGION.COAT;
        b[1] = u;
        b[2] = 0;
        b[3] = seg === 0 ? 0.92 : 1;
      },
    });
    // pastern, coronet and hoof, in segment 3 (rigid)
    const F = L.F;
    const H = L.H;
    const hz = H[0];
    const pr = [];
    const pm = [];
    // pastern rings from the fetlock to the coronet; the coronet sits on the hoof, sloping
    const PR = [
      [F[0] + 0.004, F[1] + 0.045, 0.05, 0.06, -0.15],
      [F[0], F[1], 0.056, 0.067, 0.0],
      [lerp(F[0], hz - 0.012, 0.35), lerp(F[1], 0.08, 0.35), 0.05, 0.056, 0.25],
      [lerp(F[0], hz - 0.012, 0.75), lerp(F[1], 0.08, 0.75), 0.047, 0.052, 0.55],
      [hz - 0.012, 0.085, 0.052, 0.058, 0.8],
    ].filter((_, k) => !far || k !== 0 && k !== 3);
    const M2 = far ? 4 : 9;
    for (const [z, y, rx, rz, u] of PR) {
      const ring = [];
      for (let j = 0; j < M2; j++) {
        const th = (j / M2) * TAU;
        const c = Math.cos(th);
        const s = Math.sin(th);
        // the feathering of the fetlock sticks out at the back
        const back = c < 0 ? 1 + 0.12 * (1 - Math.abs(u)) * -c : 1;
        ring.push(x0 + s * rx, y + 0.015 * c * (1 - u), z + c * rz * back);
      }
      pr.push(ring);
      pm.push(u);
    }
    m.loft(pr, {
      capStart: true,
      attr: (k, j, a, b) => {
        a[0] = PART.LEG;
        a[1] = leg;
        a[2] = 3;
        a[3] = k === 0 ? 0.92 : k === 1 ? 0.5 : 0;
        b[0] = k === 1 && j >= 0 && Math.cos((j / M2) * TAU) < -0.2 ? REGION.FEATHER : REGION.COAT;
        b[1] = 0.85 + 0.15 * Math.max(0, pm[k]);
        b[2] = 0;
        b[3] = 1;
      },
    });
    // the hoof: wall from the coronet (front high, heels low) to the ground, then the sole
    const hr = [];
    const HM = far ? 5 : 11;
    const levels = [
      [0.0, 0.054, 0.058, -0.016], // coronet
      [0.5, 0.064, 0.072, -0.006],
      [1.0, 0.07, 0.082, 0.0], // ground
    ].filter((_, k) => !far || k !== 1);
    for (const [u, rx, rz, dzc] of levels) {
      const ring = [];
      for (let j = 0; j < HM; j++) {
        const th = (j / HM) * TAU;
        const c = Math.cos(th);
        const s = Math.sin(th);
        // the wall is tall at the toe and low at the heel
        const top = 0.085 + 0.012 * c;
        const heelCut = c < -0.3 ? 0.012 * -c : 0;
        const y = u >= 1 ? 0.002 : top * (1 - u) + heelCut * u * 0;
        ring.push(x0 + s * rx, Math.max(0.002, y), hz + dzc + c * rz);
      }
      hr.push(ring);
    }
    m.loft(hr, {
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.LEG;
        a[1] = leg;
        a[2] = 3;
        a[3] = 0;
        b[0] = REGION.HOOF;
        b[1] = 1;
        b[2] = 0;
        b[3] = k === hr.length - 1 ? 0.7 : 1;
      },
    });
  }

  // ---- tail: the dock arches out, the hair falls to the hocks
  {
    const pts = [];
    const rads = [];
    const us = [];
    const T = RIG.tail;
    const path = [
      [T[0] + 0.03, T[1] + 0.01, 0.055, 0.075],
      [T[0] - 0.04, T[1] + 0.0, 0.052, 0.07],
      [T[0] - 0.1, T[1] - 0.06, 0.06, 0.07],
      [T[0] - 0.13, T[1] - 0.15, 0.075, 0.075],
      [T[0] - 0.145, T[1] - 0.28, 0.095, 0.085],
      [T[0] - 0.15, T[1] - 0.42, 0.105, 0.088],
      [T[0] - 0.148, T[1] - 0.56, 0.1, 0.082],
      [T[0] - 0.14, T[1] - 0.7, 0.09, 0.07],
      [T[0] - 0.13, T[1] - 0.82, 0.075, 0.058],
      [T[0] - 0.12, T[1] - 0.9, 0.055, 0.042],
      [T[0] - 0.11, T[1] - 0.95, 0.025, 0.02],
    ].filter((_, k) => !far || k % 2 === 0);
    let len = 0;
    for (let k = 0; k < path.length; k++) {
      if (k > 0) len += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]);
      us.push(len);
    }
    const rings = [];
    const M = far ? 5 : 9;
    for (let k = 0; k < path.length; k++) {
      const [z, y, rx, rz] = path[k];
      const q0 = path[Math.max(0, k - 1)];
      const q1 = path[Math.min(path.length - 1, k + 1)];
      const dz = q1[0] - q0[0];
      const dy = q1[1] - q0[1];
      const l = Math.hypot(dz, dy) || 1;
      const pz = -dy / l;
      const py = dz / l;
      const ring = [];
      for (let j = 0; j < M; j++) {
        const th = (j / M) * TAU;
        // strands: a slightly ragged outline
        const rag = 1 + 0.08 * Math.sin(th * 5 + k * 1.7) * (k / path.length);
        ring.push(Math.sin(th) * rx * rag, y + py * Math.cos(th) * rz * rag, z + pz * Math.cos(th) * rz * rag);
      }
      rings.push(ring);
      pts.push([z, y]);
      rads.push(rx);
    }
    m.loft(rings, {
      capStart: true,
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.TAIL;
        a[1] = us[k] / len;
        b[0] = k < 2 ? REGION.COAT : REGION.HAIR;
        b[1] = us[k] / len;
        b[2] = 0;
        b[3] = 1;
      },
    });
  }

  // ---- mane: a curtain of hair from the poll to the withers, falling on the left side
  {
    const rings = [];
    const meta = [];
    const K = far ? 6 : 12;
    for (let k = 0; k <= K; k++) {
      const u = k / K; // 0 at the withers, 1 at the poll
      const f = 1 + u * (NECK.length - 2);
      const i0 = Math.min(NECK.length - 2, Math.floor(f));
      const t = f - i0;
      const a = NECK[i0];
      const b2 = NECK[i0 + 1];
      const cz = lerp(a[0][0], b2[0][0], t);
      const cy = lerp(a[0][1], b2[0][1], t);
      const tz = lerp(a[1][0], b2[1][0], t) - cz;
      const ty = lerp(a[1][1], b2[1][1], t) - cy;
      const tl = Math.hypot(tz, ty);
      const dz = tz / tl;
      const dy = ty / tl;
      const hang = 0.16 + 0.05 * Math.sin(u * 9.1) * 0.5;
      const lift = 0.025;
      // four points: crest right, crest top, outer tip, inner tip
      const hw = lerp(a[2], b2[2], t);
      const ring = [
        -0.025, cy + lift * 0.4, cz - 0.01,
        0.035, cy + lift, cz - 0.015,
        hw * 0.95 + 0.04, cy + dy * hang + 0.01, cz + dz * hang - 0.02,
        hw * 0.7, cy + dy * hang * 0.95, cz + dz * hang * 0.95,
      ];
      rings.push(ring);
      const wn = lerp(a[3], b2[3], t);
      const wh = lerp(a[4], b2[4], t);
      meta.push([wn, wh]);
    }
    m.loft(rings, {
      capStart: true,
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.NECK;
        a[1] = meta[k][0];
        a[2] = meta[k][1];
        b[0] = REGION.HAIR;
        b[1] = 0;
        b[2] = 0;
        b[3] = j === 3 ? 0.7 : 1;
      },
    });
    // forelock: a tuft from between the ears down the forehead
    const fr = [];
    const FK = 5;
    for (let k = 0; k <= FK && !far; k++) {
      const u = k / FK;
      const t = -0.03 + u * 0.2;
      const st = headStation(Math.max(-0.02, t));
      const w = 0.045 * (1 - 0.5 * u) + 0.01;
      const p0 = [0, 0, 0];
      const p1 = [0, 0, 0];
      const p2 = [0, 0, 0];
      headPoint(t, st[1] + 0.012 + 0.012 * (1 - u), -w, p0);
      headPoint(t, st[1] + 0.028 + 0.01 * (1 - u), 0, p1);
      headPoint(t, st[1] + 0.012 + 0.012 * (1 - u), w, p2);
      fr.push([...p0, ...p1, ...p2]);
    }
    if (!far) m.loft(fr, {
      closed: false,
      attr: (k, j, a, b) => {
        a[0] = PART.HEAD;
        b[0] = REGION.HAIR;
        b[1] = 0;
        b[2] = 0;
        b[3] = 1;
      },
    });
  }

  buildHarness(m, headStart);
  return m.finish();
}

/**
 * Level of detail: the far model drops the small brass (studs, rosettes, bells, bit rings) and uses fewer
 * sides everywhere; the near one keeps small round things cheap.
 */
function tune(m, far) {
  m.far = far;
  const E = m.ellipsoid.bind(m);
  m.ellipsoid = (c, rx, ry, rz, nu = 10, nv = 6) => {
    const r = Math.max(rx, ry, rz);
    if (far && r < 0.03) return m.count;
    if (r < 0.03) {
      nu = Math.min(nu, 6);
      nv = Math.min(nv, 3);
    }
    if (far) {
      nu = Math.max(4, Math.round(nu * 0.6));
      nv = Math.max(3, Math.round(nv * 0.6));
    }
    return E(c, rx, ry, rz, nu, nv);
  };
  const Tr = m.torus.bind(m);
  m.torus = (c, ax, ay, R, r, nM = 16, nm = 6, arc, start) => {
    if (far && (Array.isArray(R) ? R[0] : R) < 0.05) return m.count;
    return Tr(c, ax, ay, R, r, far ? Math.max(6, nM >> 1) : nM, far ? 3 : nm, arc, start);
  };
  const Tu = m.tube.bind(m);
  m.tube = (pts, radius, n = 6, o = {}) => Tu(pts, radius, far ? Math.min(n, 4) : n, o);
}

/* -------------------------------------------------------------------------------------- the harness */

/**
 * A band that follows a surface: `pointAt(u, v)` gives the surface point for u along the band and v across it
 * (both 0..1); the band stands `lift` off the surface along the outward normal estimated from neighbours.
 */
function band(m, pointAt, nu, nv, lift, thick) {
  if (m.far) {
    nu = Math.max(1, Math.ceil(nu / 3));
    nv = Math.max(1, Math.ceil(nv / 2));
  }
  const P = (u, v) => pointAt(u, v);
  const rings = [];
  for (let k = 0; k <= nu; k++) {
    const u = k / nu;
    const ring = [];
    const outer = [];
    const inner = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const p = P(u, v);
      outer.push(p);
    }
    // normal: cross of the band tangents
    for (let j = 0; j <= nv; j++) {
      const p = outer[j];
      const pu0 = P(Math.max(0, u - 0.02), j / nv);
      const pu1 = P(Math.min(1, u + 0.02), j / nv);
      const pv0 = outer[Math.max(0, j - 1)];
      const pv1 = outer[Math.min(nv, j + 1)];
      const tu = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const tv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let n = [tu[1] * tv[2] - tu[2] * tv[1], tu[2] * tv[0] - tu[0] * tv[2], tu[0] * tv[1] - tu[1] * tv[0]];
      const nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      inner.push([p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift]);
      outer[j] = [p[0] + n[0] * (lift + thick), p[1] + n[1] * (lift + thick), p[2] + n[2] * (lift + thick)];
    }
    // a closed section: outer edge forward, inner edge back
    for (let j = 0; j <= nv; j++) ring.push(...outer[j]);
    for (let j = nv; j >= 0; j--) ring.push(...inner[j]);
    rings.push(ring);
  }
  return m.loft(rings, { capStart: true, capEnd: true });
}

function buildHarness(m, headStart) {
  void headStart;
  const tmp = [0, 0, 0];
  const leather = (part, a1 = 0, a2 = 0, group = 0) => {
    m.setA(part, a1, a2, 0).setB(REGION.LEATHER, 0, group, 1);
  };

  // ---- collar: a thick padded roll around the base of the neck, against the shoulders
  {
    const s0 = NECK[1];
    const s1 = NECK[2];
    const t = 0.25;
    const sec = [
      [lerp(s0[0][0], s1[0][0], t), lerp(s0[0][1], s1[0][1], t)],
      [lerp(s0[1][0], s1[1][0], t), lerp(s0[1][1], s1[1][1], t)],
      lerp(s0[2], s1[2], t),
    ];
    const wn = COLLAR_WEIGHT;
    const rings = [];
    const K = m.far ? 8 : 16;
    const M = m.far ? 4 : 7;
    for (let k = 0; k <= K; k++) {
      const th = (k / K) * TAU;
      neckPoint([sec[0], sec[1], sec[2] + 0.02], th, tmp);
      const c = [tmp[0], tmp[1], tmp[2]];
      // outward direction in the plane of the section
      const mid = [0, (sec[0][1] + sec[1][1]) / 2, (sec[0][0] + sec[1][0]) / 2];
      let o = [c[0] - mid[0], c[1] - mid[1], c[2] - mid[2]];
      const ol = Math.hypot(o[0], o[1], o[2]) || 1;
      o = [o[0] / ol, o[1] / ol, o[2] / ol];
      // the roll is thickest at the sides, where the traces pull
      const r = 0.045 + 0.02 * Math.abs(Math.sin(th));
      const ring = [];
      for (let j = 0; j < M; j++) {
        const a = (j / M) * TAU;
        // along the neck axis (backwards) and outward
        const ax = [0, -0.6, -0.8];
        const p = [c[0] + o[0] * (r * (1 + Math.cos(a)) * 0.9), c[1] + o[1] * (r * (1 + Math.cos(a)) * 0.9) + ax[1] * Math.sin(a) * r, c[2] + o[2] * (r * (1 + Math.cos(a)) * 0.9) + ax[2] * Math.sin(a) * r];
        ring.push(p[0], p[1], p[2]);
      }
      rings.push(ring);
    }
    m.loft(rings, {
      attr: (k, j, a, b) => {
        a[0] = PART.NECK;
        a[1] = wn;
        a[2] = 0;
        a[3] = 0;
        b[0] = REGION.LEATHER;
        b[1] = 0;
        b[2] = 0;
        b[3] = 1;
      },
    });
    // hames: brass-capped bars along the sides of the collar, with knobs above it
    for (const side of m.far ? [] : [1, -1]) {
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const th = 0.25 + (k / 8) * 2.3;
        neckPoint([sec[0], sec[1], sec[2] + 0.085], side > 0 ? th : TAU - th, tmp);
        pts.push([tmp[0], tmp[1] + 0.0, tmp[2] + 0.02]);
      }
      // a knob above the collar
      const top = pts[0];
      pts.unshift([top[0] * 0.8, top[1] + 0.09, top[2] - 0.02]);
      m.setA(PART.NECK, wn, 0, 0).setB(REGION.BRASS, 0, 0, 1);
      m.tube(pts, 0.014, 6, { capStart: true, capEnd: true });
      m.ellipsoid(pts[0], 0.026, 0.026, 0.026, 8, 5);
      // trace hook on the side of the hames
      m.setB(REGION.STEEL, 0, 0, 1);
      m.ellipsoid([side * RIG.hook[0], RIG.hook[1], RIG.hook[2]], 0.025, 0.035, 0.03, 6, 4);
      // brass bells hanging from the collar
      m.setB(REGION.BRASS, 0, 0, 1);
      neckPoint([sec[0], sec[1], sec[2] + 0.07], side > 0 ? 1.9 : TAU - 1.9, tmp);
      m.ellipsoid([tmp[0], tmp[1] - 0.03, tmp[2]], 0.022, 0.025, 0.022, 8, 5);
    }
  }

  // ---- saddle pad with terrets, on the back behind the withers; coloured cloth under it
  {
    const z0 = 0.12;
    const z1 = 0.36;
    const at = (lift) => (u, v) => {
      const z = lerp(z0, z1, u);
      const st = barrelAt(z);
      barrelPoint(st, lerp(-0.95, 0.95, v), tmp);
      return [tmp[0], tmp[1] + lift, tmp[2]];
    };
    m.setA(PART.BODY).setB(REGION.CLOTH, 0, 0, 1);
    if (!m.far) band(m, (u, v) => {
      const z = lerp(z0 - 0.04, z1 + 0.04, u);
      const st = barrelAt(z);
      barrelPoint(st, lerp(-1.05, 1.05, v), tmp);
      return [tmp[0], tmp[1], tmp[2]];
    }, 4, 8, 0.004, 0.006);
    m.setA(PART.BODY).setB(REGION.LEATHER, 0, 0, 1);
    band(m, at(0), 4, 8, 0.012, 0.025);
    // brass studs along the pad's edges
    m.setB(REGION.BRASS, 0, 0, 1);
    for (const side of [1, -1]) {
      for (let k = 0; k < 3; k++) {
        const z = lerp(z0 + 0.03, z1 - 0.03, k / 2);
        barrelPoint(barrelAt(z), side * 0.85, tmp);
        m.ellipsoid([tmp[0] * 1.04, tmp[1] + 0.03, tmp[2]], 0.012, 0.012, 0.012, 6, 4);
      }
      // terret: a ring standing on the pad for the reins
      barrelPoint(barrelAt(0.24), side * 0.38, tmp);
      m.torus([tmp[0], tmp[1] + 0.085, tmp[2]], [0, 0, 1], [0, 1, 0], 0.035, 0.008, 10, 4);
    }
    // girth: a band round the belly under the pad
    m.setB(REGION.LEATHER, 0, 0, 1);
    band(m, (u, v) => {
      const z = lerp(0.26, 0.32, v);
      const st = barrelAt(z);
      barrelPoint(st, lerp(0.9, TAU - 0.9, u), tmp);
      return [tmp[0], tmp[1], tmp[2]];
    }, 12, 1, 0.006, 0.008);
    // backstrap along the spine to the crupper under the tail
    if (!m.far) band(m, (u, v) => {
      const z = lerp(z1, -0.93, u);
      const st = barrelAt(z);
      barrelPoint(st, lerp(-0.07, 0.07, v), tmp);
      return [tmp[0], tmp[1], tmp[2]];
    }, 14, 1, 0.004, 0.008);
  }

  // ---- breeching (for a horse in shafts): round the hindquarters, held up by a hip strap (not in the far
  // model, where it is a few pixels, like the bridle)
  if (!m.far) {
    const g = GROUP.BREECHING;
    m.setA(PART.BODY).setB(REGION.LEATHER, 0, g, 1);
    const yb = 1.08;
    band(m, (u, v) => {
      // round the back from the left flank to the right one, at the height yb
      const th = lerp(-2.25, 2.25, u);
      const z = -0.36 - 0.6 * Math.cos(th * 0.62) ** 0.7;
      const st = barrelAt(Math.max(-0.95, z));
      const side = Math.sign(Math.sin(th)) || 1;
      // the point on the ring at height yb
      const r = st[3] - st[2];
      const c = Math.max(-1, Math.min(1, (yb + v * 0.07 - st[3]) / Math.max(0.05, r)));
      const ang = Math.acos(-c);
      barrelPoint(st, Math.PI - ang * side, tmp);
      return [tmp[0], tmp[1], tmp[2]];
    }, 16, 1, 0.008, 0.01);
    // hip strap: from the backstrap over the croup down to the breeching
    for (const zz of [-0.5, -0.7]) {
      band(m, (u, v) => {
        const st = barrelAt(zz + v * 0.05);
        barrelPoint(st, lerp(-1.65, 1.65, u), tmp);
        return [tmp[0], tmp[1], tmp[2]];
      }, 10, 1, 0.006, 0.007);
    }
  }

  // ---- bridle
  if (!m.far) {
    const headBand = (t0, t1, th0, th1, lift = 0.006, thick = 0.007, region = REGION.LEATHER, group = 0) => {
      m.setA(PART.HEAD).setB(region, 0, group, 1);
      band(m, (u, v) => {
        const st = headStation(lerp(t0, t1, v));
        headRingPoint([st[0], st[1] * 1.02, st[2] * 1.02, st[3] * 1.03], lerp(th0, th1, u), tmp);
        return [tmp[0], tmp[1], tmp[2]];
      }, 14, 1, lift, thick);
    };
    headBand(0.0, 0.035, -2.6, 2.6); // crownpiece behind the ears
    headBand(0.045, 0.075, -1.35, 1.35, 0.008, 0.008, REGION.BRASS); // browband
    headBand(0.4, 0.44, -Math.PI, Math.PI); // noseband
    // throatlatch: from the crown down behind the jowl
    m.setA(PART.HEAD).setB(REGION.LEATHER, 0, 0, 1);
    band(m, (u, v) => {
      const t = lerp(0.03, 0.12, u);
      const st = headStation(t);
      headRingPoint([st[0], st[1], st[2] * 1.04 + 0.01, st[3] * 1.04], lerp(1.8 + v * 0.05, TAU - 1.8, u), tmp);
      return [tmp[0], tmp[1], tmp[2]];
    }, 10, 1, 0.006, 0.007);
    // cheekpieces from the crown to the bit
    for (const side of [1, -1]) {
      band(m, (u, v) => {
        const t = lerp(0.02, 0.56, u);
        const st = headStation(t);
        headRingPoint([st[0], st[1], st[2] * 1.03, st[3] * 1.04], side * lerp(1.35, 1.75, u) + side * v * 0.08, tmp);
        return [tmp[0], tmp[1], tmp[2]];
      }, 10, 1, 0.006, 0.008);
      // bit ring at the corner of the mouth
      m.setB(REGION.STEEL, 0, 0, 1);
      m.torus([side * RIG.bit[0], RIG.bit[1], RIG.bit[2]], [0, -0.866, -0.5], [0, 0.5, -0.866], 0.024, 0.005, 10, 4);
      // blinker: a rounded leather plate beside the eye, with a brass rosette
      const st = headStation(0.19);
      const c = [0, 0, 0];
      headPoint(0.19, 0.045, side * (st[3] + 0.04), c);
      m.setB(REGION.LEATHER, 0, GROUP.BLINKERS, 1);
      const rings = [];
      for (const [dx, sc] of [[-0.008, 1], [0.008, 1], [0.012, 0.85]]) {
        const ring = [];
        for (let j = 0; j < 10; j++) {
          const a = (j / 10) * TAU;
          const [az, ay] = RIG.headDir;
          ring.push(c[0] + side * dx, c[1] + (ay * Math.cos(a) * 0.065 + az * Math.sin(a) * 0.05) * sc, c[2] + (az * Math.cos(a) * 0.065 - ay * Math.sin(a) * 0.05) * sc);
        }
        rings.push(ring);
      }
      m.loft(rings, { capStart: true, capEnd: true });
      m.setB(REGION.BRASS, 0, GROUP.BLINKERS, 1);
      m.ellipsoid([c[0] + side * 0.016, c[1], c[2]], 0.008, 0.02, 0.02, 6, 4);
      m.setB(REGION.BRASS, 0, 0, 1);
      // rosette at the browband ends
      const r = [0, 0, 0];
      headPoint(0.06, 0.06, side * (headStation(0.06)[3] + 0.012), r);
      m.ellipsoid(r, 0.012, 0.022, 0.022, 6, 4);
    }
  }

  // ---- plume on the crownpiece (coaches)
  {
    const base = [0, RIG.poll[1] + 0.07, RIG.poll[0] - 0.02];
    const rings = [];
    const K = m.far ? 3 : 6;
    const S = m.far ? 5 : 9;
    const us = [];
    for (let k = 0; k <= K; k++) {
      const u = k / K;
      const r = 0.012 + 0.07 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - 0.3 * u) + 0.004;
      const y = base[1] + u * 0.34;
      const z = base[2] - 0.12 * u * u;
      const ring = [];
      for (let j = 0; j < S; j++) {
        const a = (j / S) * TAU;
        const rag = 1 + 0.18 * Math.sin(a * 4 + k * 2.1);
        ring.push(Math.sin(a) * r * rag, y + Math.cos(a) * r * 0.3, z + Math.cos(a) * r * rag);
      }
      rings.push(ring);
      us.push(u);
    }
    m.loft(rings, {
      capStart: true,
      capEnd: true,
      attr: (k, j, a, b) => {
        a[0] = PART.PLUME;
        a[1] = us[k];
        b[0] = REGION.PLUME;
        b[1] = us[k];
        b[2] = GROUP.PLUME;
        b[3] = 1;
      },
    });
  }

  // ---- rug over the back (standing in the cold)
  {
    m.setA(PART.BODY).setB(REGION.RUG, 0, GROUP.RUG, 1);
    band(m, (u, v) => {
      const z = lerp(-0.86, 0.44, u);
      const st = barrelAt(z);
      const th = lerp(-1.95, 1.95, v);
      barrelPoint(st, th, tmp);
      // the cloth hangs off the body below the widest point
      const hang = Math.max(0, Math.abs(th) - 1.45) * 0.07;
      return [tmp[0] + Math.sign(tmp[0]) * hang, tmp[1] - hang * 0.4, tmp[2]];
    }, 8, 9, 0.025, 0.012);
    m.setB(REGION.RUG_TRIM, 0, GROUP.RUG, 1);
    for (const side of [1, -1]) {
      band(m, (u, v) => {
        const z = lerp(-0.86, 0.44, u);
        const st = barrelAt(z);
        const th = side * lerp(1.83, 1.97, v);
        barrelPoint(st, th, tmp);
        const hang = Math.max(0, Math.abs(th) - 1.45) * 0.07;
        return [tmp[0] + Math.sign(tmp[0]) * hang, tmp[1] - hang * 0.4, tmp[2]];
      }, 10, 1, 0.04, 0.008);
    }
  }
}

/** Rest joints of a leg as a flat list `[z0, y0, z1, y1, z2, y2, z3, y3]` (fore: A E K F; hind: P S T F). */
export function restJoints(fore) {
  const L = fore ? RIG.fore : RIG.hind;
  const J = fore ? [L.A, L.E, L.K, L.F] : [L.P, L.S, L.T, L.F];
  return J.flat();
}
