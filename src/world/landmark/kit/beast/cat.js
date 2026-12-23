/**
 * The carved big cat: one lofted trunk from the rump to the skull (hips, tucked loin, rib cage, heavy shoulders),
 * legs lofted through real feline joints (shoulder, elbow, wrist; hip, stifle, hock), paws with four toes, a
 * tail with its tuft. The head with its carved face is in head.js and the mane in mane.js.
 *
 * Units: `u` = the height of the withers of the standing beast, in metres (the option `h`). The tables below are
 * in that unit, in the beast's frame: origin on the ground under the middle of the body, +y up, +z the way it
 * faces. Side -1 / +1 = the legs at -x / +x. The proportions are those of the lions of sculpture, not of the
 * zoo: a third heavier in the leg and the paw, the head half as big again.
 *
 * Poses: `stand` (four-square; a forepaw may rest on a ball), `sit` (on the haunches, forelegs straight) and
 * `lie` (couchant, the chest raised, forelegs stretched forward: the pose of a sphinx).
 */
import { Loft, TAU, DEG, add, sub, madd, norm, cross, dot, smooth, mix, rotX, rotY, mm, mv, grid, tube, blob, gauss, chainAt } from './mesh.js';

/* ------------------------------------------------------------------------------------- resolution */

/**
 * Counts per detail step: 0 = the mid level of the Geo, 1 = low, 2 = medium, 3 = high.
 * `tS` x `tU` the trunk grid, `leg` x `legN` a leg's, `paw` 0 a pad, 1 a bigger pad, 2 four toes, 3 toes with
 * claws.
 */
const RES = [
  { tS: 9, tU: 8, leg: 6, legN: 6, paw: 0, tail: 4, tailN: 5 },
  { tS: 14, tU: 10, leg: 8, legN: 9, paw: 1, tail: 5, tailN: 7 },
  { tS: 22, tU: 16, leg: 10, legN: 15, paw: 2, tail: 6, tailN: 10 },
  { tS: 34, tU: 24, leg: 16, legN: 24, paw: 3, tail: 8, tailN: 14 },
];

/**
 * Detail step of a beast for the level of the Geo: -1 far, 0 mid, 1 low, 2 medium, 3 high. The mid level is the
 * same whatever the detail asked for: it is seen from a block away, and every model within two kilometres is
 * drawn at it (the shadow casters), so its triangles count for the whole city.
 */
export function resOf(g, detail) {
  if (g.far) return -1;
  if (!g.near) return 0;
  return detail === 'high' || detail === 'full' ? 3 : detail === 'medium' ? 2 : 1;
}

/** The counts of a detail step; `k(n, min)` scales a count by the quality of the near level. */
export function resTable(g, r) {
  const q = g.near ? g.quality : 1;
  const k = (n, min = 3) => Math.max(min, Math.round(n * q));
  return { ...RES[r], r, q, k };
}

/* ------------------------------------------------------------------------------------------ poses */

/**
 * The trunk of each pose: stations `[y, z, w, up, lo]` from the tip of the rump to the base of the skull (rump
 * tip, rump, hips, loin, belly, ribs, shoulders, chest, neck base, neck, skull base), then the direction from the
 * base of the skull to the centre of the head `[y, z]` and the pitch of the head (degrees, + = nose down).
 */
const TRUNK = {
  stand: {
    st: [
      [0.84, -0.7, 0.04, 0.04, 0.04], [0.81, -0.64, 0.135, 0.12, 0.16], [0.79, -0.5, 0.2, 0.165, 0.25], [0.8, -0.27, 0.185, 0.14, 0.2],
      [0.79, -0.03, 0.205, 0.15, 0.24], [0.775, 0.2, 0.22, 0.17, 0.29], [0.78, 0.42, 0.215, 0.2, 0.32], [0.8, 0.58, 0.185, 0.19, 0.29],
      [0.88, 0.69, 0.155, 0.17, 0.22], [0.99, 0.78, 0.14, 0.15, 0.18], [1.08, 0.85, 0.13, 0.13, 0.145],
    ],
    head: [0.36, 0.93], pitch: 14,
  },
  sit: {
    st: [
      [0.1, -0.6, 0.04, 0.04, 0.04], [0.14, -0.54, 0.15, 0.12, 0.12], [0.25, -0.44, 0.22, 0.16, 0.19], [0.45, -0.3, 0.195, 0.14, 0.19],
      [0.63, -0.16, 0.205, 0.145, 0.23], [0.8, -0.04, 0.22, 0.165, 0.27], [0.94, 0.06, 0.215, 0.185, 0.3], [1.04, 0.13, 0.185, 0.175, 0.28],
      [1.12, 0.18, 0.155, 0.16, 0.21], [1.2, 0.235, 0.14, 0.145, 0.175], [1.28, 0.29, 0.13, 0.13, 0.145],
    ],
    head: [0.42, 0.91], pitch: 6,
  },
  // seated with the forelegs far out in front and a long slanting back: the lions of the Petersburg bridges
  // (measured on photographs of Bank Bridge: the group is as long as it is high to the crown)
  sitLong: {
    st: [
      [0.12, -0.8, 0.04, 0.04, 0.04], [0.17, -0.73, 0.15, 0.13, 0.15], [0.3, -0.58, 0.225, 0.175, 0.23], [0.47, -0.37, 0.198, 0.15, 0.21],
      [0.62, -0.18, 0.205, 0.15, 0.24], [0.76, 0.0, 0.22, 0.165, 0.28], [0.89, 0.14, 0.215, 0.185, 0.31], [1.0, 0.22, 0.185, 0.175, 0.29],
      [1.1, 0.265, 0.155, 0.16, 0.22], [1.19, 0.295, 0.14, 0.145, 0.175], [1.28, 0.33, 0.13, 0.13, 0.145],
    ],
    head: [0.42, 0.91], pitch: 6,
  },
  lie: {
    st: [
      [0.2, -0.8, 0.04, 0.04, 0.04], [0.23, -0.74, 0.15, 0.12, 0.14], [0.27, -0.6, 0.215, 0.16, 0.21], [0.29, -0.34, 0.195, 0.14, 0.21],
      [0.3, -0.08, 0.205, 0.145, 0.23], [0.33, 0.15, 0.22, 0.16, 0.26], [0.4, 0.34, 0.215, 0.175, 0.29], [0.5, 0.46, 0.185, 0.17, 0.26],
      [0.61, 0.53, 0.155, 0.15, 0.2], [0.72, 0.585, 0.14, 0.135, 0.165], [0.82, 0.625, 0.13, 0.125, 0.14],
    ],
    head: [0.5, 0.87], pitch: 3,
  },
};

/** Legs of each pose for the side +1 (`x` is mirrored for -1): the chain of joints `[x, y, z]`. */
const LEGS = {
  stand: {
    F: [[0.12, 0.89, 0.36], [0.19, 0.7, 0.55], [0.19, 0.52, 0.36], [0.185, 0.2, 0.42], [0.185, 0.09, 0.45]],
    H: [[0.13, 0.82, -0.5], [0.2, 0.52, -0.33], [0.185, 0.3, -0.67], [0.185, 0.09, -0.6]],
    // a forepaw raised on a ball
    Fball: [[0.12, 0.89, 0.36], [0.19, 0.7, 0.55], [0.19, 0.55, 0.42], [0.19, 0.45, 0.72], [0.19, 0.43, 0.8]],
  },
  sit: {
    F: [[0.13, 0.96, 0.03], [0.19, 0.8, 0.22], [0.19, 0.6, 0.1], [0.185, 0.21, 0.2], [0.185, 0.09, 0.225]],
    H: [[0.17, 0.27, -0.42], [0.285, 0.38, -0.02], [0.275, 0.1, -0.34], [0.275, 0.07, -0.06]],
    // a forepaw on a ball (or on a cub: the Chinese guardian lions)
    Fball: [[0.13, 0.96, 0.03], [0.19, 0.8, 0.22], [0.195, 0.62, 0.12], [0.2, 0.39, 0.3], [0.2, 0.36, 0.36]],
  },
  sitLong: {
    F: [[0.13, 1.0, 0.1], [0.19, 0.8, 0.35], [0.195, 0.57, 0.2], [0.19, 0.2, 0.42], [0.19, 0.09, 0.465]],
    H: [[0.17, 0.32, -0.52], [0.285, 0.42, -0.17], [0.275, 0.1, -0.5], [0.275, 0.07, -0.16]],
    Fball: [[0.13, 1.0, 0.1], [0.19, 0.82, 0.34], [0.195, 0.64, 0.24], [0.2, 0.41, 0.46], [0.2, 0.38, 0.52]],
  },
  lie: {
    F: [[0.13, 0.47, 0.28], [0.2, 0.34, 0.47], [0.21, 0.11, 0.33], [0.2, 0.08, 0.67], [0.2, 0.08, 0.78]],
    H: [[0.17, 0.3, -0.6], [0.295, 0.22, -0.24], [0.29, 0.1, -0.6], [0.295, 0.07, -0.36]],
  },
};

/**
 * Sections along a leg: `[t, w, front, back, e]`: `t` in joints of its chain (foreleg: 0 the top of the shoulder
 * blade, 1 the middle of the shoulder, 2 the elbow, 3 the wrist, 4 the root of the paw; hind leg: 0 the hip, 1
 * the stifle, 2 the hock, 3 the root of the paw), `w` the lateral half width, the half thicknesses towards the
 * front and the back of the limb, the squareness. The shoulder is one mass from the withers to the elbow that
 * swells forward to the point of the shoulder.
 */
const LEG_R = {
  F: [
    [0, 0.04, 0.07, 0.07, 1], [0.5, 0.07, 0.105, 0.105, 1], [1, 0.094, 0.112, 0.132, 0.95], [1.5, 0.1, 0.108, 0.148, 0.92], [2, 0.092, 0.1, 0.138, 0.9], [2.25, 0.09, 0.104, 0.104, 0.9],
    [2.6, 0.084, 0.093, 0.088, 0.9], [3, 0.078, 0.082, 0.077, 0.9], [3.5, 0.08, 0.078, 0.075, 0.9], [4, 0.086, 0.08, 0.072, 0.9],
  ],
  H: [
    [0, 0.07, 0.125, 0.125, 1], [0.25, 0.108, 0.19, 0.18, 0.95], [0.55, 0.11, 0.175, 0.17, 0.92], [0.8, 0.1, 0.135, 0.14, 0.9], [1, 0.088, 0.105, 0.11, 0.9],
    [1.3, 0.092, 0.108, 0.12, 0.9], [1.65, 0.082, 0.088, 0.102, 0.9], [2, 0.072, 0.07, 0.09, 0.9], [2.3, 0.07, 0.068, 0.07, 0.9], [2.7, 0.071, 0.07, 0.068, 0.9], [3, 0.08, 0.076, 0.07, 0.9],
  ],
};

/** A leg bent further than this at a joint (degrees) is cut there into masses that lie on each other. */
const FOLD = { F: 78, H: 105 };

/** Tail paths for a tail lying to the side +1 (`x` mirrored): root to the tuft. */
const TAIL = {
  stand: [[0, 0.86, -0.67], [0.01, 0.81, -0.78], [0.03, 0.6, -0.86], [0.05, 0.36, -0.87], [0.07, 0.2, -0.83], [0.09, 0.14, -0.73]],
  sit: [[0, 0.11, -0.6], [0.11, 0.055, -0.67], [0.29, 0.05, -0.58], [0.38, 0.05, -0.37], [0.39, 0.05, -0.14], [0.36, 0.055, 0.03]],
  sitLong: [[0, 0.13, -0.79], [0.11, 0.055, -0.85], [0.29, 0.05, -0.75], [0.38, 0.05, -0.52], [0.39, 0.05, -0.28], [0.36, 0.055, -0.1]],
  lie: [[0, 0.2, -0.81], [0.13, 0.08, -0.89], [0.32, 0.055, -0.8], [0.41, 0.055, -0.6], [0.42, 0.075, -0.4], [0.38, 0.17, -0.32]],
  // seated, the tail brought round the haunch and laid over the thigh (the winged lions of Bank Bridge)
  sitOver: [[0, 0.11, -0.6], [0.1, 0.06, -0.645], [0.27, 0.06, -0.6], [0.385, 0.11, -0.47], [0.415, 0.3, -0.33], [0.375, 0.47, -0.23], [0.3, 0.525, -0.13]],
};

/**
 * How high the crown of a bare head of the classical size stands in each pose, in units (to size a beast by its
 * whole height: the option `total`).
 */
export const CROWN = { stand: 1.3, sit: 1.5, sitLong: 1.5, lie: 1.05 };
/** The reach of each pose along z, from the rump to the toes or the nose, in units. */
export const SPAN = { stand: [-0.72, 1.26], sit: [-0.62, 0.69], sitLong: [-0.86, 0.8], lie: [-0.84, 1.03] };

/**
 * The skeleton of a pose in metres. `o` = the options of the big cat (`pose`, `girth`, `turn`, `bow`, `headU` =
 * half the width of the skull in units, `ball`, `paws`, `cross`, `tail`, `tailPath`, `neck`, `headAt`, `seat` = the
 * name of another table of the pose: `'long'` sitting, or one that scripts/beasts/ adds). Returns the trunk loft, the
 * head frame (centre `headC`, 3x3 rotation `Rh`, size `hs`), the leg chains per side, the tail path and the ball under
 * a paw.
 */
export function skeleton(u, o = {}) {
  const pose = TRUNK[o.pose] ? o.pose : 'stand';
  // the tables of the pose: a seated beast sits up straight or long (`seat`: another seat of scripts/beasts/)
  const other = o.seat ? pose + o.seat[0].toUpperCase() + o.seat.slice(1) : pose;
  const tab = TRUNK[other] ? other : pose;
  const T = TRUNK[tab];
  const k = o.girth || 1; // a heavier or a leaner body
  // `neck`: other stations for the neck base, the neck and the base of the skull (a sphinx carries its head upright); a
  // sixth number moves a station sideways
  const rowsT = o.neck ? T.st.slice(0, 8).concat(o.neck) : T.st;
  const st = rowsT.map(([y, z, w, up, lo, x = 0], i) => ({ p: [x * u, y * u, z * u], w: w * u * (i < 8 ? k : 1), up: up * u * (i < 8 ? k : 1), lo: lo * u * (i < 8 ? k : 1), e: i >= 2 && i <= 7 ? 0.86 : 1 }));
  // a heavier body still rests on the plinth: the belly does not sink into it
  if (pose !== 'stand') for (let i = 1; i < 8; i++) st[i].lo = Math.min(st[i].lo, st[i].p[1] + 0.01 * u);
  const turn = o.turn || 0, bow = (o.bow || 0) + (o.headAt ? 0 : T.pitch);
  const hs = (o.headU || 0.175) * u;
  const base = st[10].p;
  // the neck swells into the back of the skull and ends inside it
  st[10].w = Math.max(st[10].w, 0.78 * hs);
  st[10].up = Math.max(st[10].up, 0.76 * hs);
  st[10].lo = Math.max(st[10].lo, 0.72 * hs);
  st[9].w = Math.max(st[9].w, 0.72 * hs);
  const Rh = mm(rotY(turn), rotX(bow));
  // the head centre turns about the base of the skull
  const rel = [0, T.head[0] * hs * 0.8, T.head[1] * hs * 0.8];
  // `headAt` = [y, z] (or [y, z, x], for a head turned far to the side) in units puts the centre of the head itself
  const headC = o.headAt ? [(o.headAt[2] || 0) * u, o.headAt[0] * u, o.headAt[1] * u] : add(base, mv(mm(rotY(turn), rotX((o.bow || 0) * 0.6)), rel));
  // the last section of the neck lies inside the skull
  if (!o.headAt) st[10].p = [(base[0] + headC[0]) / 2, (base[1] + headC[1]) / 2, (base[2] + headC[2]) / 2];
  if (turn) {
    // the neck follows a turned head half-way
    st[9].x = mv(rotY(turn * 0.3), [1, 0, 0]);
    st[10].x = mv(rotY(turn * 0.7), [1, 0, 0]);
  }
  const trunk = new Loft(st);
  const L = LEGS[tab];
  const legs = { F: {}, H: {} };
  const ballSide = o.ball === true ? 1 : o.ball === 'L' || o.ball === -1 ? -1 : o.ball === 'R' || o.ball === 1 ? 1 : 0;
  let ball = null;
  for (const s of [-1, 1]) {
    let F = L.F;
    if (L.Fball && ballSide === s) {
      F = L.Fball;
      ball = L.ball ? { c: [s * L.ball[0] * u, L.ball[1] * u, L.ball[2] * u], r: L.ball[3] * u } : pose === 'sit' ? { c: [s * 0.2 * u, 0.15 * u, (tab === 'sitLong' ? 0.54 : 0.36) * u], r: 0.15 * u } : { c: [s * 0.19 * u, 0.185 * u, 0.83 * u], r: 0.185 * u };
    }
    legs.F[s] = F.map((p) => [p[0] * s * u, p[1] * u, p[2] * u]);
    legs.H[s] = (L.Hball && ballSide === s ? L.Hball : L.H).map((p) => [p[0] * s * u, p[1] * u, p[2] * u]);
  }
  if (pose === 'lie' && o.paws === 'crossed') {
    // the paw of the side `cross` lies over the other wrist
    const c = o.cross === -1 || o.cross === 'L' ? -1 : 1;
    const A = legs.F[c], B = legs.F[-c];
    A[3] = [c * 0.05 * u, 0.17 * u, 0.64 * u];
    A[4] = [-c * 0.04 * u, 0.175 * u, 0.72 * u];
    B[3] = [-c * 0.15 * u, 0.08 * u, 0.67 * u];
    B[4] = [-c * 0.13 * u, 0.08 * u, 0.78 * u];
  }
  const side = o.tail === -1 || o.tail === 'L' ? -1 : 1;
  const tail = (o.tailPath || TAIL[tab]).map((p) => [p[0] * side * u, p[1] * u, p[2] * u]);
  return { u, pose, seat: tab, trunk, st, hs, headC, Rh, turn, bow, legs, tail, tailSide: side, ball, ballSide };
}

/* ------------------------------------------------------------------------------------------ trunk */

/** Anatomy pressed into the trunk: rib furrows on the flanks, the hollow of the loin, the line of the spine. */
function trunkRelief(u, lean) {
  return (s, phi) => {
    const sn = Math.sin(phi), cs = Math.cos(phi);
    const flank = Math.abs(sn);
    let d = 0;
    // ribs: furrows round the cage, strongest low on the flank
    const cage = smooth(3.7, 4.3, s) * smooth(6.1, 5.5, s);
    if (cage > 0 && lean > 0) d -= lean * 0.0075 * u * cage * flank * smooth(0.55, -0.35, cs) * (0.5 - 0.5 * Math.cos((s - 3.7) * TAU * 2.6));
    // the hollow of the flank in front of the thigh
    d -= 0.012 * u * gauss(s - 3.1, 0.5) * flank * gauss(cs + 0.25, 0.5);
    // the spine: a shallow furrow between the long back muscles
    d -= 0.006 * u * gauss(phi > Math.PI ? phi - TAU : phi, 0.16) * smooth(1.5, 2.5, s) * smooth(7.5, 6, s);
    return d;
  };
}

function drawTrunk(g, F, S, R, o) {
  const tr = S.trunk;
  const nphi = R.k(R.tU, 6) & ~1;
  const { rows, ss } = tr.rows({ s0: 0, s1: 10, ns: R.k(R.tS, 6), nphi, disp: R.r >= 2 ? trunkRelief(S.u, o.lean === undefined ? 0.6 : o.lean) : null, capStart: 0.02 * S.u, capEnd: 0.3 * S.hs });
  const cav = rows.map((row, i) => row.map((p, j) => {
    const phi = (j / nphi) * TAU;
    // the belly and what lies on the ground are in shade
    return (Math.cos(phi) < -0.5 ? 0.22 : 0) + (p[1] < 0.03 * S.u ? 0.3 : 0) + (ss[i] < 0.5 ? 0.2 : 0);
  }));
  grid(g, F, rows, { closed: true, flip: true, cav });
}

/* ------------------------------------------------------------------------------------------- legs */

/**
 * A leg along the chain of its joints. Where the chain bends gently the leg is one skin; where it folds (the
 * hind leg of a sitting beast, the elbow of a lying one) it is cut into masses with rounded ends that lie on
 * each other, as a carver blocks them out.
 */
function drawLeg(g, F, S, R, kind, side, o) {
  const u = S.u, k = o.brawn || 1;
  let pts = S.legs[kind][side];
  let swell = 0;
  if (kind === 'F') {
    // the spine of the shoulder runs from the withers to the elbow; the point of the shoulder is a swelling of
    // its front, not a corner of the limb
    const J = pts;
    const d = sub(J[2], J[0]);
    const t1 = dot(sub(J[1], J[0]), d) / (dot(d, d) || 1e-9);
    const foot = madd(J[0], d, t1);
    const off = sub(J[1], foot);
    swell = Math.hypot(off[1], off[2]) * 0.62;
    const mid = [J[1][0], foot[1] + off[1] * 0.3, foot[2] + off[2] * 0.3];
    pts = [J[0], mid, J[2], J[3], J[4]];
  }
  const n = pts.length - 1;
  const table = kind === 'F' ? LEG_R.F.map((row) => [row[0], row[1], row[2] + (swell / (u * k)) * gauss(row[0] - 1, 0.55), row[3], row[4]]) : LEG_R.H;
  // where the chain folds
  const cuts = [0];
  for (let i = 1; i < n; i++) {
    const a = norm(sub(pts[i], pts[i - 1])), b = norm(sub(pts[i + 1], pts[i]));
    if (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / DEG > FOLD[kind]) cuts.push(i);
  }
  cuts.push(n);
  const nphi = R.k(R.leg, 5) & ~1;
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c], b = cuts[c + 1];
    const sub2 = pts.slice(a, b + 1);
    const at = (t) => chainAt(sub2, t - a);
    const st = [];
    const push = (p, row, kk) => st.push({ p, w: row[1] * u * k * kk, up: row[2] * u * k * kk, lo: row[3] * u * k * kk, e: kk < 1 ? 1 : row[4], x: [1, 0, 0] });
    const inside = table.filter((row) => row[0] >= a - 1e-6 && row[0] <= b + 1e-6);
    // a rounded end at a cut (and at the hip): two shrinking sections beyond the joint
    const round = (row, e, dirSign, deep = 1) => {
      const r = Math.max(row[2], row[3]) * u * k;
      const list = [[0.45, 0.88], [0.85, 0.55]].map(([d, kk]) => [madd(e.p, e.t, dirSign * d * r * deep), kk]);
      if (dirSign < 0) list.reverse();
      for (const [p, kk] of list) push(p, row, kk);
      return r;
    };
    let capStart = 0.02 * u, capEnd = 0;
    capStart = round(inside[0], at(a), -1) * 0.2;
    for (const row of inside) push(at(row[0]).p, row, 1);
    // the wrist is closed too, inside the paw: a heavy leg (`brawn`) is thicker than the paw that covers its end
    capEnd = round(inside[inside.length - 1], at(b), 1, b < n ? 1 : 0.5) * 0.2;
    const loft = new Loft(st);
    const share = (b - a) / n;
    const { rows } = loft.rows({ ns: Math.max(4, Math.round(R.k(R.legN, 5) * (0.25 + 0.75 * share))), nphi, capStart, capEnd });
    const cav = rows.map((row) => row.map((p, j) => 0.2 * Math.max(0, -side * Math.sin((j / nphi) * TAU)) + (p[1] < 0.02 * u ? 0.3 : 0)));
    grid(g, F, rows, { closed: true, flip: true, cav });
  }
}

/**
 * A paw at the end of the chain: the pad under the last joint and four toes in front of it, pointing along `fwd`
 * and resting on a surface whose normal is `up` (the ground, or the top of a ball).
 */
function drawPaw(g, F, S, R, kind, side, o = {}) {
  const u = S.u;
  const pts = S.legs[kind][side];
  const root = pts[pts.length - 1];
  const up = norm(o.up || [0, 1, 0]);
  let fwd = o.fwd || [0, 0, 1];
  fwd = norm(madd(fwd, up, -dot(fwd, up)), [0, 0, 1]);
  const X = cross(up, fwd); // across the paw
  const k = (kind === 'F' ? 1 : 0.9) * (o.size || 1);
  const W = 0.21 * u * k, Lp = 0.235 * u * k, Hh = 0.115 * u * k;
  // `ground` is how far under the root the resting surface lies
  const drop = o.ground === undefined ? root[1] : o.ground;
  const base = madd(root, up, -drop);
  const P = (x, y, z) => [base[0] + X[0] * x + up[0] * y + fwd[0] * z, base[1] + X[1] * x + up[1] * y + fwd[1] * z, base[2] + X[2] * x + up[2] * y + fwd[2] * z];
  const axes = [X, up, fwd];
  if (R.paw <= 1) {
    blob(g, F, P(0, Hh * 0.5, Lp * 0.36), [W * 0.5, Hh * 0.56, Lp * 0.62], { seg: R.paw ? 8 : 6, rings: R.paw ? 5 : 4, axes, cav: 0.05 });
    return;
  }
  // the body of the paw behind the toes
  blob(g, F, P(0, Hh * 0.58, Lp * 0.34), [W * 0.5, Hh * 0.66, Lp * 0.56], { seg: R.r >= 3 ? 12 : 8, rings: R.r >= 3 ? 6 : 5, axes, cav: 0.05 });
  // four short thick toes, fanned: the knuckle high, the tip down on the ground
  const toes = [[-0.35, -11, 0.93], [-0.118, -4, 1], [0.118, 4, 1], [0.35, 11, 0.93]];
  for (const [tx, fan, tl] of toes) {
    const ca = Math.cos(fan * DEG), sa = Math.sin(fan * DEG);
    const r = W * 0.19;
    const q = (z, y) => P(tx * W + sa * z, y, z * ca);
    const chain = [q(Lp * 0.5, Hh * 0.62), q(Lp * 0.7 * tl, Hh * 0.74), q(Lp * 0.87 * tl, Hh * 0.56), q(Lp * 0.95 * tl, r * 0.95)];
    tube(g, F, chain, [[0, r * 0.9, r * 0.85], [1, r * 1.1, r * 1.05], [2, r * 1.1, r * 1.05], [3, r * 0.9, r * 0.88]], {
      seg: R.r >= 3 ? 8 : 5,
      ref: up,
      endCap: true,
      capRings: R.r >= 3 ? 2 : 1,
      startCap: 'pole',
      // the clefts between the toes are dark
      cav: (t, a) => 0.08 + 0.5 * Math.abs(Math.sin(a)) ** 2 * (t > 0.6 ? 1 : 0.5),
    });
    if (R.paw >= 3) {
      // the claw: a small hooked point out of the toe
      const c0 = q(Lp * 0.97 * tl, r * 0.95), c1 = q(Lp * 1.06 * tl, r * 0.55), c2 = q(Lp * 1.09 * tl, r * 0.1);
      tube(g, F, [c0, c1, c2], [[0, r * 0.36, r * 0.42], [1, r * 0.26, r * 0.3], [2, r * 0.05, r * 0.07]], { seg: 4, ref: up, endCap: 'pole', cav: () => 0.25 });
    }
  }
}

/* ------------------------------------------------------------------------------------------- tail */

function drawTail(g, F, S, R, o) {
  const u = S.u;
  const pts = S.tail;
  const n = pts.length - 1;
  const r0 = 0.048 * u, r1 = 0.03 * u;
  const m = R.k(R.tailN, 4);
  const st = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m;
    const r = mix(r0, r1, smooth(0, 0.5, t));
    st.push([t * n, r, r]);
  }
  tube(g, F, pts, st, { seg: R.k(R.tail, 4), ref: [0, 1, 0.3], cav: () => 0.1 });
  const a = pts[n - 1], b = pts[n];
  const d = norm(sub(b, a));
  if (o.tuft === false) {
    blob(g, F, b, [r1, r1, r1], { seg: 5, rings: 3 });
    return;
  }
  // the tuft: a flame of hair at the end
  const tip = madd(b, d, 0.17 * u);
  const lob = R.r >= 2 ? { n: R.r >= 3 ? 6 : 4, a: 0.2 } : null;
  tube(g, F, [madd(b, d, -0.02 * u), madd(b, d, 0.07 * u), tip], [[0, r1 * 0.9, r1 * 0.9], [0.6, r1 * 2.1, r1 * 1.9, 0, null, lob], [1.2, r1 * 2.3, r1 * 2, 0, null, lob], [1.7, r1 * 1.3, r1 * 1.2, 0, null, lob], [2, r1 * 0.2, r1 * 0.2]], {
    seg: R.r >= 3 ? 12 : R.r === 2 ? 8 : 5,
    ref: [0, 1, 0.3],
    endCap: 'pole',
    cav: (t, a2) => 0.12 + (lob ? 0.3 * (0.5 - 0.5 * Math.cos(lob.n * a2)) : 0),
  });
}

/* ------------------------------------------------------------------------------------- the whole */

/**
 * Draw the body of a big cat (trunk, legs, paws, tail, the ball) for the skeleton `S`. The head and the mane are
 * drawn by the caller (kit/beast/index.js), which knows what kind of beast this is. `o`: `lean` (0..1, how far
 * the ribs show), `brawn` (leg thickness), `pawF` / `pawH` (options of the paws: `size`, `fwd`, `up`, `ground`),
 * `tail: false`, `tuft: false`, `forelegs: false` (a sphinx with arms of its own), `orb: false` (the ball under
 * the raised paw is not drawn: the caller puts something else there).
 */
export function drawBody(g, F, S, R, o = {}) {
  drawTrunk(g, F, S, R, o);
  for (const side of [-1, 1]) {
    if (o.forelegs !== false) {
      drawLeg(g, F, S, R, 'F', side, o);
      if (S.ball && S.ballSide === side) {
        // the paw lies on the top of the ball, toes over its curve
        const root = S.legs.F[side][4];
        const top = S.ball.c[1] + S.ball.r;
        drawPaw(g, F, S, R, 'F', side, { ...(o.pawF || {}), up: norm([0, 1, 0.25]), fwd: [0, -0.25, 1], ground: Math.max(0.04 * S.u, root[1] - top + 0.03 * S.u) });
      } else {
        const A = S.legs.F[side];
        // a crossed paw points the way its forearm lies
        const fwd = S.pose === 'lie' ? norm([A[4][0] - A[3][0], 0, A[4][2] - A[3][2]], [0, 0, 1]) : [0, 0, 1];
        drawPaw(g, F, S, R, 'F', side, { fwd, ...(o.pawF || {}) });
      }
    }
    drawLeg(g, F, S, R, 'H', side, o);
    drawPaw(g, F, S, R, 'H', side, o.pawH);
  }
  if (S.ball && o.orb !== false) blob(g, F, S.ball.c, [S.ball.r, S.ball.r, S.ball.r], { seg: R.r >= 3 ? 20 : R.r === 2 ? 14 : 8, rings: R.r >= 3 ? 12 : R.r === 2 ? 8 : 5 });
  if (o.tail !== false) drawTail(g, F, S, R, o);
}

/** The far silhouette of a big cat: a few boxes (about 50 triangles). */
export function farBody(g, S, o = {}) {
  const u = S.u;
  const box = (w, h, d, x, y, z) => g.box({ w, h, d, x, y, z });
  if (S.pose === 'stand') {
    box(0.36 * u, 0.46 * u, 1.25 * u, 0, 0.52 * u, -0.05 * u);
    for (const z of [-0.5, 0.42]) box(0.36 * u, 0.54 * u, 0.2 * u, 0, 0, z * u);
  } else if (S.seat === 'sitLong') {
    box(0.5 * u, 0.5 * u, 0.6 * u, 0, 0, -0.45 * u);
    box(0.4 * u, 0.62 * u, 0.62 * u, 0, 0.42 * u, 0.0 * u);
    box(0.36 * u, 0.5 * u, 0.2 * u, 0, 0, 0.4 * u);
  } else if (S.pose === 'sit') {
    box(0.5 * u, 0.44 * u, 0.74 * u, 0, 0, -0.22 * u);
    box(0.36 * u, 0.68 * u, 0.4 * u, 0, 0.38 * u, 0.0 * u);
    box(0.36 * u, 0.44 * u, 0.16 * u, 0, 0, 0.2 * u);
  } else {
    box(0.5 * u, 0.42 * u, 1.3 * u, 0, 0, -0.18 * u);
    box(0.4 * u, 0.2 * u, 0.6 * u, 0, 0, 0.7 * u);
    box(0.32 * u, 0.34 * u, 0.3 * u, 0, 0.38 * u, 0.44 * u);
  }
  if (o.head !== false) {
    const c = S.headC, hs = S.hs * (o.maned ? 1.4 : 1.0);
    box(hs * 2, hs * 2.1, hs * 2.5, c[0], c[1] - hs * 1.0, c[2] + hs * 0.2);
  }
}

export { TRUNK, LEGS, TAIL, LEG_R, trunkRelief };
