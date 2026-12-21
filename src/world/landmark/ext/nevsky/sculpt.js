/**
 * Organic sculpture for the Nevsky Prospekt models (the Horse Tamers of Anichkov Bridge first): bodies, limbs
 * and heads as continuous smooth lofts along spline paths. The kit's figures are built from capsules with balls
 * at the joints, which reads as an artist's wooden mannequin at walking distance; here every limb is one skin
 * from the shoulder or hip to the hand or hoof, swelling for muscles and narrowing at the joints.
 *
 * - `organicLoft(g, ctrl, o)`: the primitive (a Catmull-Rom spline through control sections).
 * - `klodtHorse(g, o)`: a horse after P. Klodt, standing, stepping or rearing; returns key points (bit, poll).
 * - `athlete(g, o)`: a nude male figure posed by a pelvis frame and targets for the hands and feet (two-bone IK).
 *
 * Pure and worker-safe (no three.js, no DOM, no Math.random). All coordinates are in the current frame of the
 * Geo; sizes in metres. Both return points in that frame so that reins can join a hand to a bit.
 */

const DEG = Math.PI / 180;

/* ------------------------------------------------------------------------------------------- vectors */

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const madd = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
function norm(a, fb = [0, 1, 0]) {
  const l = len(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : fb.slice();
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** 3x3 rotation matrices (row-major) in the kit's conventions: rotX tips +y towards +z, rotY turns +z towards +x. */
function rx(a) {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
function ry(a) {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
function rz(a) {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
function mm(A, B) {
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return o;
}
const mv = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
/** yaw, then pitch (lean forward = +), then roll: the orientation of a body part. */
const orient = (yaw = 0, pitch = 0, roll = 0) => mm(ry(yaw), mm(rx(pitch), rz(roll)));

/* ----------------------------------------------------------------------------------------- the loft */

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/**
 * A smooth skin through control sections. `ctrl`: `[{ p: [x, y, z], rx, ry, s?: [x, y, z] }]`, the centre, the
 * half widths across (`rx`, along the side vector) and through (`ry`, along `t × side`) the section, and
 * optionally the side vector at that section (default `o.side`, else +x). The centre line and the radii are
 * interpolated by Catmull-Rom with `o.steps` samples per span (fewer below the near level).
 * @param {Object} g Geo
 * @param {Array<Object>} ctrl
 * @param {{side?: number[], steps?: number, n?: number, e?: number, cap?: boolean}} [o]
 */
export function organicLoft(g, ctrl, o = {}) {
  const m = ctrl.length;
  if (m < 2) return g;
  const steps = Math.max(1, Math.round((o.steps || 3) * (g.near ? 1 : 0.5)));
  const n = Math.max(6, g.seg(o.n || 14, Math.max(6, (o.n || 14) >> 1), 5, 5));
  const e = o.e || 2.2;
  const side0 = o.side || [1, 0, 0];
  // sample the spline
  const S = [];
  const at = (i) => ctrl[Math.max(0, Math.min(m - 1, i))];
  for (let i = 0; i < m - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const last = i === m - 2;
    for (let k = 0; k <= (last ? steps : steps - 1); k++) {
      const t = k / steps;
      const p = [0, 1, 2].map((j) => cr(a.p[j], b.p[j], c.p[j], d.p[j], t));
      const rX = Math.max(0.003, cr(a.rx, b.rx, c.rx, d.rx, t));
      const rY = Math.max(0.003, cr(a.ry, b.ry, c.ry, d.ry, t));
      const sa = b.s || side0, sb = c.s || side0;
      S.push({ p, rx: rX, ry: rY, s: lerp(sa, sb, t) });
    }
  }
  // rings
  const ex = 2 / e;
  const cs = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    cs.push([Math.sign(c) * Math.pow(Math.abs(c), ex), Math.sign(s) * Math.pow(Math.abs(s), ex)]);
  }
  const rings = [];
  let prevU = null;
  for (let i = 0; i < S.length; i++) {
    const A = S[Math.max(0, i - 1)].p, B = S[Math.min(S.length - 1, i + 1)].p;
    const t = norm(sub(B, A), [0, 0, 1]);
    let s = sub(S[i].s, mul(t, dot(S[i].s, t)));
    if (len(s) < 1e-4) s = prevU ? cross(prevU, t) : Math.abs(t[1]) < 0.9 ? cross([0, 1, 0], t) : [1, 0, 0];
    s = norm(s, [1, 0, 0]);
    const u = norm(cross(t, s), [0, 1, 0]);
    prevU = u;
    const R = [];
    for (const [px, py] of cs) R.push(madd(madd(S[i].p, s, px * S[i].rx), u, py * S[i].ry));
    rings.push(R);
  }
  g.loft({ rings, smooth: true, capStart: o.cap !== false, capEnd: o.cap !== false });
  return g;
}

/** A section helper: `{ p, rx, ry }`. */
const sec = (p, rX, rY, s) => (s ? { p, rx: rX, ry: rY, s } : { p, rx: rX, ry: rY });

/**
 * Two-bone inverse kinematics: the middle joint of a limb from `root` towards `target` with segment lengths
 * `l1`, `l2`, bending towards `pole`. Returns `{ mid, end }`; `end` is the target, or the nearest reachable point.
 */
export function ik(root, target, l1, l2, pole) {
  const d0 = sub(target, root);
  const dir = norm(d0, [0, -1, 0]);
  const d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-3, len(d0)));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hgt = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let pp = sub(pole, mul(dir, dot(pole, dir)));
  pp = norm(pp, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
  const mid = madd(madd(root, dir, a), pp, hgt);
  return { mid, end: madd(root, dir, d) };
}

/* ------------------------------------------------------------------------------------------ the horse */

/** Body of the horse, rest pose, in h: [z, top, bottom, half width]. */
const HB = [
  [-0.56, 0.885, 0.77, 0.04],
  [-0.535, 0.945, 0.69, 0.11],
  [-0.48, 0.985, 0.63, 0.165],
  [-0.38, 1.0, 0.6, 0.192],
  [-0.24, 0.975, 0.585, 0.2],
  [-0.08, 0.955, 0.56, 0.21],
  [0.08, 0.965, 0.555, 0.214],
  [0.22, 0.995, 0.57, 0.202],
  [0.32, 1.012, 0.595, 0.18],
  [0.41, 0.975, 0.62, 0.15],
  [0.48, 0.905, 0.65, 0.11],
  [0.525, 0.83, 0.69, 0.055],
];

/** The section of the rest body at `z` (in h): centre y, half height, half width. */
export function horseSection(z) {
  let i = 0;
  while (i < HB.length - 2 && HB[i + 1][0] < z) i++;
  const a = HB[i], b = HB[i + 1];
  const t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  const top = a[1] + (b[1] - a[1]) * t, bot = a[2] + (b[2] - a[2]) * t, w = a[3] + (b[3] - a[3]) * t;
  return { y: (top + bot) / 2, hh: (top - bot) / 2, w };
}

/**
 * A horse after Klodt, standing on the origin and facing +z, `h` = height at the withers.
 * `pose`: `pitch` (degrees, the front rises; the body turns about the hip), `drop` (h: the hindquarters sink on
 * bent hocks), `FL`/`FR`: front legs `[forearm, cannon, pastern]` angles in degrees from the vertical, + forward
 * (a forearm raised to the horizontal is 90; the cannon hangs back from it, e.g. 90, −20), `HL`/`HR`: hind hooves
 * `[z (h), cannon tilt (deg, + = hock forward)]` on the ground, `neck` (degrees of the neck above the horizontal),
 * `arch` (h, crest bulge), `turn` (degrees, the neck and head turn to the horse's left, +x), `head` (degrees of
 * the face from the vertical, + = nose forward; 90 = level, more = thrown back), `ears` (−1 pinned .. 1 pricked),
 * `tail` ({ lift, swing, ground }: degrees and whether it reaches the ground), `mouth` (degrees open).
 * Below the near level a coarser version of the same shapes is drawn. Returns points in the current frame:
 * `{ bit: [l, r], mouth, poll, withers, back }`.
 * @param {Object} g @param {{h: number, pose?: Object, seed?: number}} o
 */
export function klodtHorse(g, o) {
  const h = o.h || 2;
  const P = { pitch: 0, drop: 0, FL: [4, 4, 30], FR: [-3, -3, 30], HL: [-0.36, 0], HR: [-0.42, 4], neck: 52, arch: 0.04, turn: 0, head: 38, ears: 1, tail: {}, ...(o.pose || {}) };
  const near = g.near;
  const N = near ? 1 : 0.6;
  // body transform: pitch about the hip, then the drop
  const piv = [0, 0.66 * h, -0.36 * h];
  const Rb = rx(-P.pitch);
  const B = (x, y, z) => add(add(mv(Rb, sub([x * h, y * h, z * h], piv)), piv), [0, -P.drop * h, 0]);
  const Bdir = (v) => mv(Rb, v);
  const side = Bdir([1, 0, 0]);

  // ---- the body: one loft from the buttocks to the breast
  g.with(() => {
    const ctrl = HB.map(([z, top, bot, w]) => sec(B(0, (top + bot) / 2, z), w * h, ((top - bot) / 2) * h));
    organicLoft(g, ctrl, { side, n: 22, steps: 3, e: 2.35 });
  });
  // ---- legs
  const legSec = (pts, radii) => pts.map((p, i) => sec(p, radii[i][0] * h, radii[i][1] * h));
  const downDir = (a) => [0, -Math.cos(a * DEG), Math.sin(a * DEG)];
  const front = (sx, A) => {
    const S = B(sx * 0.11, 0.78, 0.36), E = B(sx * 0.115, 0.6, 0.31);
    const K = madd(E, downDir(A[0]), 0.3 * h);
    const F = madd(K, downDir(A[0] + A[1]), 0.25 * h);
    const pa = A[0] + A[1] + (A[2] === undefined ? 30 : A[2]);
    const C = madd(F, downDir(pa), 0.085 * h);
    const T = madd(C, downDir(pa * 0.5 + (A[0] + A[1]) * 0.5 - 10), 0.07 * h);
    const mid = (p, q, t) => lerp(p, q, t);
    const S0 = B(sx * 0.035, 0.8, 0.33);
    const pts = [S0, S, E, mid(E, K, 0.35), mid(E, K, 0.82), K, mid(K, F, 0.5), F, mid(F, C, 0.5), C, T];
    const rad = [[0.05, 0.08], [0.085, 0.15], [0.08, 0.1], [0.06, 0.075], [0.045, 0.052], [0.047, 0.056], [0.031, 0.042], [0.04, 0.052], [0.03, 0.036], [0.04, 0.042], [0.047, 0.05]];
    organicLoft(g, legSec(pts, rad), { side: [1, 0, 0], n: 12, steps: 2, e: 2.1 });
    return T;
  };
  const hind = (sx, Hh) => {
    const Hj = B(sx * 0.12, 0.8, -0.36);
    const bottom = [sx * 0.1 * h, 0, Hh[0] * h];
    // pastern and hoof stand on the ground, the cannon rises from the fetlock
    const C = add(bottom, [0, 0.065 * h, -0.025 * h]);
    const F = add(C, [0, 0.07 * h, -0.055 * h]);
    const tilt = (Hh[1] || 0) * DEG;
    const Ho = add(F, [0, Math.cos(tilt) * 0.27 * h, Math.sin(tilt) * 0.27 * h]);
    const { mid: St, end: Ho2 } = ik(Hj, Ho, 0.33 * h, 0.31 * h, Bdir([0, -0.2, 1]));
    const pts = [B(sx * 0.035, 0.84, -0.42), Hj, lerp(Hj, St, 0.55), St, lerp(St, Ho2, 0.5), Ho2, lerp(Ho2, F, 0.5), F, lerp(F, C, 0.5), C, bottom];
    const rad = [[0.06, 0.09], [0.095, 0.17], [0.085, 0.14], [0.068, 0.11], [0.05, 0.078], [0.04, 0.066], [0.031, 0.042], [0.04, 0.052], [0.03, 0.036], [0.04, 0.042], [0.047, 0.05]];
    organicLoft(g, legSec(pts, rad), { side: [1, 0, 0], n: 12, steps: 2, e: 2.1 });
    return { St, Ho: Ho2 };
  };
  const hoofL = front(1, P.FL), hoofR = front(-1, P.FR);
  hind(1, P.HL);
  hind(-1, P.HR);

  // ---- neck and head (turned together about the root of the neck)
  const root = B(0, 0.84, 0.36);
  const Rt = ry(P.turn || 0);
  const T = (p) => add(mv(Rt, sub(p, root)), root);
  const na = P.neck * DEG;
  const nd = [0, Math.sin(na), Math.cos(na)];
  const nu = [0, Math.cos(na), -Math.sin(na)]; // above the neck line (the crest side)
  const L = 0.62 * h;
  const npt = (t, up) => madd(madd(root, nd, t * L), nu, up * h);
  const arch = P.arch || 0;
  const neckC = [
    [-0.1, -0.02, 0.12, 0.21],
    [0.12, 0.0 + arch * 0.6, 0.105, 0.18],
    [0.38, arch, 0.085, 0.14],
    [0.64, arch * 0.85, 0.07, 0.108],
    [0.88, arch * 0.4, 0.06, 0.088],
    [1.02, 0.0, 0.055, 0.078],
  ];
  const nsec = neckC.map(([t, up, w, d]) => sec(T(npt(t, up)), w * h, d * h));
  organicLoft(g, nsec, { side: mv(Rt, [1, 0, 0]), n: 16, steps: 3, e: 2.25 });
  const poll = T(npt(1.0, 0));
  // the mane: a thick crest along the top of the neck and short locks lying down its sides
  if (!g.far) {
    const crest = [];
    for (let i = 0; i <= 6; i++) {
      const t = 0.02 + (0.95 * i) / 6;
      const d = 0.14 - 0.06 * t; // the neck's half depth there (h)
      crest.push(sec(T(npt(t, arch * Math.sin(t * Math.PI) * 0.9 + d * 0.86)), 0.035 * h * (1 - 0.35 * t), 0.04 * h));
    }
    organicLoft(g, crest, { side: mv(Rt, [1, 0, 0]), n: 10, steps: 2 });
    if (near) {
      for (let i = 0; i < 12; i++) {
        const t = 0.08 + (0.86 * i) / 11;
        const sw = (i * 7) % 3 === 0 ? -1 : 1; // most fall to the horse's right
        const d = 0.14 - 0.06 * t;
        const base = T(npt(t, arch * Math.sin(t * Math.PI) * 0.9 + d * 0.9));
        const fall = norm(mv(Rt, add(add(mul(nu, -0.55), [sw * 0.8, 0, 0]), mul(nd, -0.25))));
        const ln = (0.07 + 0.03 * ((i * 5) % 3)) * h;
        const tip = madd(base, fall, ln);
        organicLoft(g, [sec(base, 0.018 * h, 0.03 * h), sec(madd(lerp(base, tip, 0.55), mv(Rt, [sw, 0, 0]), 0.012 * h), 0.016 * h, 0.022 * h), sec(madd(tip, mv(Rt, [sw, 0, 0]), 0.004 * h), 0.004 * h, 0.006 * h)], {
          side: mv(Rt, nd),
          n: 6,
          steps: 2,
        });
      }
    }
  }
  // the head: poll to muzzle, deep at the jaw
  const ha = P.head * DEG;
  const hd = mv(Rt, [0, -Math.cos(ha), Math.sin(ha)]);
  const hside = mv(Rt, [1, 0, 0]);
  const hup = norm(cross(hd, hside)); // forehead side
  const HL = 0.44 * h;
  const hpt = (t, up) => madd(madd(poll, hd, t * HL), hup, up * h);
  const headC = [
    [-0.08, 0.0, 0.052, 0.07],
    [0.06, -0.035, 0.07, 0.115],
    [0.22, -0.03, 0.066, 0.105],
    [0.42, -0.005, 0.052, 0.078],
    [0.66, 0.0, 0.046, 0.064],
    [0.86, -0.004, 0.05, 0.066],
    [0.97, -0.008, 0.044, 0.056],
    [1.02, -0.012, 0.02, 0.026],
  ];
  organicLoft(g, headC.map(([t, up, w, d]) => sec(hpt(t, up), w * h, d * h)), { side: hside, n: 16, steps: 2, e: 2.3 });
  if (near) {
    // the open mouth: the lower jaw drops a little
    if (P.mouth) {
      const jd = mv(Rt, [0, -Math.cos(ha + P.mouth * DEG), Math.sin(ha + P.mouth * DEG)]);
      const j0 = madd(hpt(0.55, -0.045), hd, 0);
      organicLoft(g, [sec(j0, 0.035 * h, 0.022 * h), sec(madd(j0, jd, 0.25 * HL), 0.032 * h, 0.02 * h), sec(madd(j0, jd, 0.43 * HL), 0.02 * h, 0.012 * h)], { side: hside, n: 8, steps: 2 });
    }
    // ears, eyes, nostrils, forelock
    const ear = P.ears === undefined ? 1 : P.ears;
    for (const sx of [-1, 1]) {
      const b0 = madd(madd(hpt(0.02, 0.05), hside, sx * 0.04 * h), hd, 0);
      const dir = norm(add(add(mul(hup, 0.6 * ear + 0.05), mul(hd, -0.55 - 0.3 * (1 - ear))), mul(hside, sx * 0.3)));
      organicLoft(g, [sec(b0, 0.022 * h, 0.014 * h), sec(madd(b0, dir, 0.05 * h), 0.02 * h, 0.012 * h), sec(madd(b0, dir, 0.095 * h), 0.004 * h, 0.004 * h)], { side: hd, n: 8, steps: 2 });
      const eye = madd(hpt(0.2, 0.02), hside, sx * 0.064 * h);
      g.ball({ r: 0.018 * h, x: eye[0], y: eye[1], z: eye[2], segments: 8, rings: 5 });
      const nos = madd(hpt(0.9, 0.012), hside, sx * 0.035 * h);
      g.ball({ r: 0.016 * h, x: nos[0], y: nos[1], z: nos[2], segments: 7, rings: 4 });
    }
    const fl = hpt(0.03, 0.06);
    organicLoft(g, [sec(fl, 0.03 * h, 0.012 * h), sec(madd(fl, hd, 0.1 * h), 0.025 * h, 0.01 * h), sec(madd(fl, hd, 0.17 * h), 0.008 * h, 0.005 * h)], { side: hside, n: 8, steps: 2 });
  }

  // ---- the tail: falls and flows; when `ground`, it reaches the pedestal (Klodt's third support)
  {
    const tp = P.tail || {};
    const t0 = B(0, 0.9, -0.55);
    const back = Bdir([0, 0, -1]);
    const lift = (tp.lift || 0) * DEG;
    const sw = (tp.swing || 0) * DEG;
    const d0 = norm(add(mul(back, Math.cos(lift)), [Math.sin(sw) * 0.4, Math.sin(lift), 0]));
    const p1 = madd(t0, d0, 0.12 * h);
    let pts;
    if (tp.ground) {
      const end = [Math.sin(sw) * 0.25 * h, 0.02 * h, t0[2] - 0.32 * h];
      const p2 = lerp(p1, end, 0.4);
      p2[2] -= 0.12 * h;
      const p3 = lerp(p1, end, 0.75);
      p3[0] += 0.05 * h;
      pts = [t0, p1, p2, p3, end, add(end, [0.04 * h, -0.015 * h, -0.08 * h])];
    } else {
      const p2 = add(madd(p1, d0, 0.08 * h), [0.03 * h, -0.2 * h, -0.03 * h]);
      const p3 = add(p2, [-0.04 * h, -0.22 * h, 0.02 * h]);
      const p4 = add(p3, [0.03 * h, -0.18 * h, 0]);
      pts = [t0, p1, p2, p3, p4];
    }
    const rr = tp.ground ? [[0.04, 0.05], [0.05, 0.065], [0.065, 0.085], [0.07, 0.08], [0.06, 0.05], [0.01, 0.01]] : [[0.04, 0.05], [0.05, 0.065], [0.06, 0.08], [0.055, 0.07], [0.012, 0.015]];
    organicLoft(g, pts.map((p, i) => sec(p, rr[i][0] * h * 0.75, rr[i][1] * h)), { side: [1, 0, 0], n: 10, steps: 3, e: 2.0 });
  }
  void N;
  const bitMid = hpt(0.84, -0.035);
  return {
    mouth: bitMid,
    bit: [madd(bitMid, hside, 0.055 * h), madd(bitMid, hside, -0.055 * h)],
    poll,
    nose: hpt(0.86, 0),
    headDir: hd,
    headSide: hside,
    headUp: hup,
    headLen: HL,
    withers: B(0, 1.0, 0.3),
    back: B(0, 0.97, -0.05),
    hoofL,
    hoofR,
    body: (x, y, z) => B(x, y, z),
    bodyRot: Rb,
  };
}

/* -------------------------------------------------------------------------------------- the athlete */

/** Torso sections of the standing figure, in H: [y, half width, half depth, forward offset]. */
const TORSO = [
  [0.452, 0.036, 0.042, 0.004],
  [0.478, 0.08, 0.066, -0.006],
  [0.51, 0.098, 0.082, -0.012],
  [0.545, 0.102, 0.088, -0.016],
  [0.58, 0.097, 0.078, -0.006],
  [0.62, 0.093, 0.072, 0.004],
  [0.66, 0.1, 0.077, 0.009],
  [0.7, 0.114, 0.085, 0.014],
  [0.738, 0.126, 0.092, 0.016],
  [0.768, 0.132, 0.086, 0.008],
  [0.792, 0.128, 0.074, -0.004],
  [0.81, 0.118, 0.064, -0.008],
  [0.826, 0.09, 0.055, -0.008],
  [0.84, 0.056, 0.048, -0.004],
  [0.852, 0.042, 0.045, 0.0],
  [0.868, 0.038, 0.042, 0.006],
  [0.884, 0.036, 0.04, 0.01],
];
const HEAD = [
  [0.872, 0.036, 0.042, 0.01],
  [0.888, 0.04, 0.05, 0.016],
  [0.905, 0.043, 0.056, 0.014],
  [0.93, 0.046, 0.06, 0.009],
  [0.952, 0.047, 0.062, 0.004],
  [0.972, 0.045, 0.059, -0.002],
  [0.988, 0.037, 0.05, -0.006],
  [0.999, 0.02, 0.03, -0.008],
  [1.003, 0.005, 0.007, -0.008],
];

/** The torso table at height `y` (in H): `[half width, half depth, forward offset]`, linearly interpolated. */
function torsoAt(y) {
  let i = 0;
  while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++;
  const a = TORSO[i], b = TORSO[i + 1];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

/**
 * The carved anatomy of the athlete's torso (near level only): pectorals, the six blocks of the abdomen, the
 * iliac crests over the hips ("the belt of Apollo"), the collarbones, the shoulder blades, the long back muscles
 * either side of the spine and the buttocks. Each is a small spindle sunk into the torso skin, so that its edge
 * makes the crease a sculptor cuts; they follow the torso into the pose (`torsoPt`, the chest and pelvis turns).
 */
function anatomy(g, H, torsoPt, fOf, sideAt, Rc, Rp) {
  const front = (y) => { const t = torsoAt(y); return t[2] + t[1]; };
  const back = (y) => { const t = torsoAt(y); return t[2] - t[1]; };
  const bump = (c, dir, l, w, d, side) => {
    const u = norm(dir, [0, 1, 0]);
    organicLoft(g, [
      sec(madd(c, u, -l), w * 0.2, d * 0.2),
      sec(madd(c, u, -l * 0.55), w * 0.82, d * 0.8),
      sec(c, w, d),
      sec(madd(c, u, l * 0.55), w * 0.82, d * 0.8),
      sec(madd(c, u, l), w * 0.2, d * 0.2),
    ], { side, n: 10, steps: 1, e: 2 });
  };
  const up = mv(Rc, [0, 1, 0]);
  for (const sx of [-1, 1]) {
    // the pectorals: broad flat masses from the breastbone to the armpit, their lower edge a firm crease
    const yp = 0.742;
    bump(torsoPt(sx * 0.054, yp, front(yp) - 0.02, fOf(yp)), mv(Rc, [sx, -0.32, 0]), 0.052 * H, 0.03 * H, 0.022 * H, up);
    // the abdomen: three pairs of blocks either side of the midline
    for (const [y, w] of [[0.69, 0.017], [0.655, 0.018], [0.618, 0.019]]) {
      bump(torsoPt(sx * 0.025, y, front(y) - 0.011, fOf(y)), mv(Rc, [0, 1, 0]), 0.016 * H, w * H, 0.013 * H, sideAt(y));
    }
    // the iliac crest and the oblique over it, running down and in towards the groin
    bump(torsoPt(sx * 0.074, 0.565, front(0.565) - 0.026, 0), mv(Rp, [sx * 0.55, 0.8, -0.1]), 0.045 * H, 0.016 * H, 0.016 * H, mv(Rp, [0, 0, 1]));
    // the collarbone, from the breastbone to the point of the shoulder
    g.tube({ path: [torsoPt(sx * 0.014, 0.808, front(0.808) - 0.008, 1), torsoPt(sx * 0.06, 0.814, front(0.808) - 0.012, 1), torsoPt(sx * 0.104, 0.806, 0.004, 1)], radii: [0.006 * H, 0.007 * H, 0.008 * H], segments: 5 });
    // the shoulder blade, its lower point towards the spine
    bump(torsoPt(sx * 0.062, 0.75, back(0.75) + 0.016, fOf(0.75)), mv(Rc, [sx * 0.25, 1, 0]), 0.045 * H, 0.032 * H, 0.014 * H, mv(Rc, [1, 0, 0]));
    // the long back muscles either side of the spine, so that the spine lies in a furrow
    bump(torsoPt(sx * 0.024, 0.6, back(0.6) + 0.015, fOf(0.6)), mv(Rc, [0, 1, 0]), 0.075 * H, 0.016 * H, 0.016 * H, sideAt(0.6));
    // the buttock
    bump(torsoPt(sx * 0.046, 0.488, back(0.488) + 0.028, 0), mv(Rp, [sx * 0.15, 1, 0]), 0.042 * H, 0.042 * H, 0.032 * H, mv(Rp, [1, 0, 0]));
  }
}

/**
 * A nude male figure (Klodt's youths: an athletic build, 8 heads tall). Posed by targets in the current frame:
 * `pelvis: { p: [x, y, z] (the middle of the hip joints), yaw, lean (+ forward), roll }`,
 * `spine: { bend, side, twist }` (degrees, added from the waist to the chest), `head: { yaw, nod, tilt }`,
 * `hands: { R: { at, pole }, L: {...} }` (wrist targets and elbow pole directions), `feet: { R: { at, pole, dir,
 * toe }, L }` (ankle targets, knee poles, foot direction, toe pitch). The figure's left is its +x before the yaw.
 * Returns `{ handR, handL, head, chest }` (fist centres and the head centre) in the current frame.
 * @param {Object} g @param {Object} o
 */
export function athlete(g, o) {
  const H = o.h || 2.2;
  const near = g.near;
  const pv = o.pelvis || {};
  const P0 = pv.p || [0, 0.5 * H, 0];
  const Rp = orient(pv.yaw || 0, pv.lean || 0, pv.roll || 0);
  const sp = o.spine || {};
  const Rs = (f) => orient((sp.twist || 0) * f, (sp.bend || 0) * f, (sp.side || 0) * f);
  const pivotY = 0.62;
  // a point of the torso in the standing figure (x, y abs, z in H) → current frame
  const torsoPt = (x, y, z, f) => {
    const loc = [x * H, (y - 0.5) * H, z * H];
    const pivot = [0, (pivotY - 0.5) * H, 0];
    const r = y > pivotY - 0.02 ? add(mv(Rs(f), sub(loc, pivot)), pivot) : loc;
    return add(mv(Rp, r), P0);
  };
  const fOf = (y) => smooth((y - 0.6) / (0.77 - 0.6));
  const sideAt = (y) => mv(Rp, mv(Rs(y > pivotY - 0.02 ? fOf(y) : 0), [1, 0, 0]));
  const Rc = mm(Rp, Rs(1)); // chest orientation

  // ---- torso and neck
  organicLoft(g, TORSO.map(([y, w, d, z]) => sec(torsoPt(0, y, z, fOf(y)), w * H, d * H, sideAt(y))), { n: 18, steps: 2, e: 2.15 });
  if (near) anatomy(g, H, torsoPt, fOf, sideAt, Rc, Rp);
  // ---- head
  const hp = o.head || {};
  const neckTop = torsoPt(0, 0.85, 0, 1);
  const Rh = mm(Rc, orient(hp.yaw || 0, hp.nod || 0, hp.tilt || 0));
  const headPt = (x, y, z) => add(mv(Rh, [x * H, (y - 0.85) * H, z * H]), neckTop);
  const hside = mv(Rh, [1, 0, 0]);
  organicLoft(g, HEAD.map(([y, w, d, z]) => sec(headPt(0, y, z), w * H, d * H)), { side: hside, n: 16, steps: 2, e: 2.1 });
  if (!g.far) {
    // nose (a ridge from the brow to the tip), brow ridge, chin, mouth, ears
    organicLoft(g, [sec(headPt(0, 0.952, 0.062), 0.007 * H, 0.005 * H), sec(headPt(0, 0.935, 0.069), 0.008 * H, 0.007 * H), sec(headPt(0, 0.919, 0.074), 0.011 * H, 0.008 * H), sec(headPt(0, 0.913, 0.068), 0.011 * H, 0.005 * H)], { side: hside, n: 8, steps: 2 });
    organicLoft(g, [sec(headPt(-0.036, 0.951, 0.05), 0.003 * H, 0.003 * H), sec(headPt(-0.017, 0.955, 0.06), 0.005 * H, 0.004 * H), sec(headPt(0, 0.953, 0.062), 0.005 * H, 0.004 * H), sec(headPt(0.017, 0.955, 0.06), 0.005 * H, 0.004 * H), sec(headPt(0.036, 0.951, 0.05), 0.003 * H, 0.003 * H)], { side: [0, 1, 0], n: 6, steps: 2 });
    const chin = headPt(0, 0.885, 0.055);
    g.ball({ rx: 0.016 * H, ry: 0.012 * H, rz: 0.011 * H, x: chin[0], y: chin[1], z: chin[2], segments: 8, rings: 5 });
    const lip = headPt(0, 0.9, 0.066);
    g.ball({ rx: 0.013 * H, ry: 0.004 * H, rz: 0.005 * H, x: lip[0], y: lip[1], z: lip[2], segments: 8, rings: 4 });
    for (const sx of [-1, 1]) {
      const ear = headPt(sx * 0.044, 0.935, -0.006);
      g.ball({ rx: 0.006 * H, ry: 0.016 * H, rz: 0.01 * H, x: ear[0], y: ear[1], z: ear[2], segments: 6, rings: 4 });
    }
    // short curly hair: a cap over the crown and the back of the head with small locks on it
    const cap = headPt(0, 0.972, -0.01);
    g.push().at(cap[0], cap[1], cap[2]);
    g.ball({ rx: 0.05 * H, ry: 0.034 * H, rz: 0.06 * H, segments: near ? 12 : 6, rings: near ? 6 : 4 });
    g.pop();
    if (near) {
      for (let i = 0; i < 26; i++) {
        const a = (i * 2.39996) % (Math.PI * 2); // golden angle round the crown
        const r = Math.sqrt((i + 0.5) / 26);
        const px = Math.sin(a) * 0.05 * r, pz = Math.cos(a) * 0.06 * r - 0.01;
        const yy = 0.972 + 0.034 * Math.sqrt(Math.max(0, 1 - r * r)) - 0.004;
        if (pz > 0.04 && r > 0.8) continue; // keep the forehead clear
        const c = headPt(px, yy, pz);
        g.ball({ r: 0.009 * H, x: c[0], y: c[1], z: c[2], segments: 5, rings: 3 });
      }
    }
  }

  // ---- arms
  const hands = o.hands || {};
  const out = { head: headPt(0, 0.94, 0), chest: torsoPt(0, 0.74, 0, 1) };
  for (const [key, sx] of [['R', -1], ['L', 1]]) {
    const hand = hands[key] || {};
    const Sh = torsoPt(sx * 0.11, 0.785, -0.005, 1);
    const target = hand.at || add(Sh, mv(Rc, [sx * 0.05 * H, -0.34 * H, 0.02 * H]));
    const pole = hand.pole || mv(Rc, [sx * 0.3, -0.2, -1]);
    const l1 = 0.188 * H, l2 = 0.158 * H;
    const { mid: El, end: Wr } = ik(Sh, target, l1, l2, pole);
    const ua = norm(sub(El, Sh)), fa = norm(sub(Wr, El));
    const bendN = cross(ua, fa);
    const s = len(bendN) > 0.05 ? norm(bendN) : norm(cross(ua, mv(Rc, [0, 0, 1])), [1, 0, 0]);
    const back = norm(sub(madd(El, ua, 0), lerp(Sh, Wr, 0.5)), mul(ua, -1)); // the elbow side
    const handDir = hand.dir ? norm(hand.dir) : fa;
    const fist = madd(Wr, handDir, 0.05 * H);
    const ctrl = [
      sec(madd(Sh, mv(Rc, [-sx, -0.6, 0]), 0.045 * H), 0.026 * H, 0.03 * H),
      sec(madd(Sh, mv(Rc, [-sx * 0.3, -0.1, 0]), 0.012 * H), 0.04 * H, 0.044 * H),
      sec(madd(madd(Sh, ua, 0.045 * H), mv(Rc, [sx, 0, 0]), 0.012 * H), 0.043 * H, 0.047 * H),
      sec(madd(madd(Sh, ua, 0.45 * l1), back, -0.005 * H), 0.035 * H, 0.04 * H),
      sec(madd(Sh, ua, 0.85 * l1), 0.029 * H, 0.032 * H),
      sec(madd(El, back, 0.004 * H), 0.027 * H, 0.03 * H),
      sec(madd(El, fa, 0.25 * l2), 0.032 * H, 0.029 * H),
      sec(madd(El, fa, 0.7 * l2), 0.025 * H, 0.02 * H),
      sec(Wr, 0.022 * H, 0.015 * H),
      sec(madd(Wr, handDir, 0.035 * H), 0.03 * H, 0.02 * H),
      sec(fist, 0.029 * H, 0.025 * H),
      sec(madd(fist, handDir, 0.028 * H), 0.011 * H, 0.011 * H),
    ];
    organicLoft(g, ctrl, { side: s, n: 12, steps: 2, e: 2.1 });
    out['hand' + key] = fist;
  }

  // ---- legs
  const feet = o.feet || {};
  for (const [key, sx] of [['R', -1], ['L', 1]]) {
    const ft = feet[key] || {};
    const Hj = torsoPt(sx * 0.052, 0.5, 0.0, 0);
    const fwd = mv(Rp, [0, 0, 1]);
    const target = ft.at || [Hj[0], 0.05 * H, Hj[2]];
    const pole = ft.pole || fwd;
    const l1 = 0.25 * H, l2 = 0.24 * H;
    const { mid: Kn, end: An } = ik(Hj, target, l1, l2, pole);
    const th = norm(sub(Kn, Hj)), sh = norm(sub(An, Kn));
    const bendN = cross(th, sh);
    const s = len(bendN) > 0.05 ? norm(bendN) : norm(cross(th, pole), [1, 0, 0]);
    const kneeFront = norm(sub(Kn, lerp(Hj, An, 0.5)), pole); // where the kneecap points
    const calfBack = mul(kneeFront, -1);
    const ctrl = [
      sec(madd(Hj, mv(Rp, [-sx * 0.5, 1, -0.1]), 0.06 * H), 0.04 * H, 0.05 * H),
      sec(madd(Hj, mv(Rp, [-sx * 0.2, 1, 0]), 0.02 * H), 0.055 * H, 0.068 * H),
      sec(madd(Hj, th, 0.04 * H), 0.06 * H, 0.07 * H),
      sec(madd(madd(Hj, th, 0.4 * l1), kneeFront, 0.006 * H), 0.06 * H, 0.063 * H),
      sec(madd(Hj, th, 0.82 * l1), 0.045 * H, 0.047 * H),
      sec(madd(Kn, kneeFront, 0.005 * H), 0.04 * H, 0.042 * H),
      sec(madd(madd(Kn, sh, 0.22 * l2), calfBack, 0.012 * H), 0.042 * H, 0.05 * H),
      sec(madd(madd(Kn, sh, 0.45 * l2), calfBack, 0.009 * H), 0.037 * H, 0.042 * H),
      sec(madd(Kn, sh, 0.78 * l2), 0.026 * H, 0.029 * H),
      sec(An, 0.024 * H, 0.027 * H),
      sec(madd(An, sh, 0.035 * H), 0.027 * H, 0.031 * H),
    ];
    organicLoft(g, ctrl, { side: s, n: 12, steps: 2, e: 2.1 });
    // the foot: heel to toes along `dir`, pitched by `toe` (degrees, + = heel raised)
    let fd = ft.dir ? norm([ft.dir[0], 0, ft.dir[2]]) : norm([fwd[0], 0, fwd[2]]);
    const pitch = (ft.toe || 0) * DEG;
    const fdir = norm(add(mul(fd, Math.cos(pitch)), [0, -Math.sin(pitch), 0]));
    const heel = madd(add(An, [0, -0.03 * H, 0]), fdir, -0.025 * H);
    const fs = norm(cross([0, 1, 0], fdir), [1, 0, 0]);
    const fc = [
      sec(madd(heel, [0, 1, 0], 0.012 * H), 0.026 * H, 0.03 * H),
      sec(madd(heel, fdir, 0.05 * H), 0.034 * H, 0.024 * H),
      sec(add(madd(heel, fdir, 0.1 * H), [0, -0.004 * H, 0]), 0.04 * H, 0.016 * H),
      sec(add(madd(heel, fdir, 0.135 * H), [0, -0.008 * H, 0]), 0.036 * H, 0.011 * H),
      sec(add(madd(heel, fdir, 0.152 * H), [0, -0.01 * H, 0]), 0.016 * H, 0.007 * H),
    ];
    organicLoft(g, fc, { side: fs, n: 10, steps: 2, e: 2.4 });
    out['knee' + key] = Kn;
    out['foot' + key] = An;
  }
  return out;
}

export { DEG as SCULPT_DEG, add as vadd, sub as vsub, mul as vmul, madd as vmadd, norm as vnorm, lerp as vlerp, cross as vcross, len as vlen, orient, mv };
