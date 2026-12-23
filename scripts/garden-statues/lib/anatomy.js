/**
 * Anatomy in clay: tapered limbs, hands and feet as blended ellipsoids and rounded cones hung on joints.
 * Every builder takes joint positions in metres (world) and returns a field. Proportions are those of an
 * over-life-size classical figure; `s` scales the girths.
 */
import { V, M3, sphere, ellipsoid, cone, union, add, spline } from '../../horse-tamers/lib/sdf.js';
import { sweep } from './sweep.js';

/**
 * A bare foot standing on the ground plane y = ground. `toe` is the direction the foot points (horizontal).
 * The big toe is on the inner side (side +1 = her left foot, inner side is -x of the foot frame).
 */
export function foot(ankle, toe, side, ground, s = 1) {
  const f = V.norm([toe[0], 0, toe[2]]);           // forward
  const r = [f[2] * side, 0, -f[0] * side];        // towards the outer side of the foot
  const P = (fw, out, h) => [ankle[0] + f[0] * fw + r[0] * out, ground + h, ankle[2] + f[2] * fw + r[2] * out];
  const R = M3.fromAxes(r, [0, 1, 0], f);
  const parts = [
    ellipsoid(P(-0.022 * s, 0, 0.034), [0.033 * s, 0.036, 0.042 * s], R),                        // heel
    cone(V.add(ankle, [0, -0.01, 0]), P(-0.005, 0, 0.055), 0.033 * s, 0.036 * s),                 // ankle into the foot
    sphere(V.add(ankle, V.add(V.mul(r, 0.026 * s), [0, -0.012, 0])), 0.0125 * s),                   // outer ankle bone
    sphere(V.add(ankle, V.add(V.mul(r, -0.027 * s), [0, 0.0, 0.004])), 0.0135 * s),                // inner ankle bone
    ellipsoid(P(0.06 * s, 0.004, 0.042), [0.04 * s, 0.03, 0.075 * s], M3.mul(R, M3.rotX(14))),    // instep, sloping to the toes
    ellipsoid(P(0.125 * s, -0.012 * s, 0.022), [0.036 * s, 0.021, 0.045 * s], R),                 // ball, inner
    ellipsoid(P(0.11 * s, 0.022 * s, 0.018), [0.03 * s, 0.018, 0.05 * s], R),                     // ball, outer
    cone(P(-0.02, 0.012 * s, 0.014), P(0.1 * s, 0.03 * s, 0.014), 0.014, 0.014),                  // outer edge of the sole
  ];
  // toes: big toe first (inner side), each two joints lying on the ground
  const toes = [[-0.03, 0.165, 0.048, 0.0155], [-0.006, 0.168, 0.046, 0.0115], [0.013, 0.16, 0.04, 0.0105], [0.029, 0.148, 0.034, 0.0098], [0.042, 0.133, 0.028, 0.0092]];
  const toeFields = toes.map(([out, start, len, rad], i) => {
    const a = P(start * s, out * s, rad * 1.25), m = P((start + len * 0.55) * s, out * s * 1.04, rad * 1.02), b = P((start + len) * s, out * s * 1.06, rad * 0.86);
    return union(0.003, cone(a, m, rad * s * 1.02, rad * s * 0.95), cone(m, b, rad * s * 0.95, rad * s * 0.9), sphere(V.add(m, [0, rad * 0.25, 0]), rad * s * 0.9));
  });
  return add(union(0.02, ...parts), toeFields.map((t) => [t, 0.006]));
}

/**
 * A hand. Frame: origin at the wrist, `R` columns = [x: towards the thumb side, y: towards the fingers, z: back of the hand].
 * @param {number[]} wrist @param {number[]} R rotation (hand frame to world)
 * @param {object} pose  curl: per finger [mcp, pip, dip] degrees (index..little); spread: degrees per finger;
 *                       thumb: [[dir], [dir], [dir]] three unit directions in the hand frame for its segments
 * @param {number} s scale (1 = a 0.2 m hand)
 */
export function hand(wrist, R, pose, s = 1, fat = 1) {
  const W = (p) => V.add(wrist, M3.apply(R, V.mul(p, s)));
  const mcp = [[0.031, 0.098, 0.0], [0.0105, 0.103, 0.002], [-0.0105, 0.098, 0.001], [-0.029, 0.088, -0.003]];
  const seg = [[0.047, 0.028, 0.024], [0.052, 0.032, 0.025], [0.048, 0.03, 0.024], [0.037, 0.022, 0.021]];
  const rad = [0.0098, 0.0102, 0.0095, 0.0083].map((r) => r * fat);
  const fingers = [], kn = pose.knuckle ?? 1;
  const knuckles = [];
  for (let i = 0; i < 4; i++) {
    const curl = pose.curl[i], sp = (pose.spread?.[i] ?? 0) * Math.PI / 180;
    let p = mcp[i], ang = 0;
    const parts = [];
    for (let j = 0; j < 3; j++) {
      ang += curl[j] * Math.PI / 180;
      const d = [Math.sin(sp) * Math.cos(ang), Math.cos(sp) * Math.cos(ang), -Math.sin(ang)];
      const q = V.mad(p, d, seg[i][j]);
      const r0 = rad[i] * (1 - 0.1 * j), r1 = rad[i] * (1 - 0.1 * (j + 1)) * (j === 2 ? 0.92 : 1);
      parts.push(cone(W(p), W(q), r0 * s, r1 * s));
      if (j > 0) parts.push(sphere(W(V.mad(p, [0, 0, 1], 0.001)), r0 * s * 1.06));     // the joint a little proud
      p = q;
    }
    fingers.push(union(0.0025 * s, ...parts));
    knuckles.push(sphere(W(V.add(mcp[i], [0, -0.004, 0.004])), rad[i] * s * 1.12 * kn));
  }
  // thumb
  const t0 = [0.03, 0.022, -0.008];
  const tl = [0.046, 0.036, 0.03], tr = [0.0135, 0.0115, 0.0105, 0.009].map((r) => r * fat);
  let p = t0;
  const thumb = [];
  for (let j = 0; j < 3; j++) {
    const q = V.mad(p, V.norm(pose.thumb[j]), tl[j]);
    thumb.push(cone(W(p), W(q), tr[j] * s, tr[j + 1] * s));
    p = q;
  }
  const palm = union(0.012 * s,
    ellipsoid(W([0.0, 0.055, -0.004]), [0.042 * s, 0.05 * s, 0.016 * s], R),
    ellipsoid(W([0.002, 0.09, -0.002]), [0.043 * s, 0.018 * s, 0.013 * s * kn], R),          // the row of knuckles
    ellipsoid(W([0.022, 0.035, -0.014]), [0.022 * s, 0.035 * s, 0.017 * s], R),         // ball of the thumb
    ellipsoid(W([-0.025, 0.04, -0.01]), [0.016 * s, 0.04 * s, 0.014 * s], R),           // heel of the hand
    ellipsoid(W([0.0, 0.005, 0.0]), [0.03 * s, 0.025 * s, 0.021 * s], R),               // wrist
    ...knuckles,
  );
  return add(palm, [[union(0.004 * s, ...thumb), 0.008 * s], ...fingers.map((f) => [f, 0.005 * s])]);
}

/**
 * A fleshy limb as one form: a soft tube through [x, y, z, r] points. Baroque arms have no joints to speak of, only
 * a swelling and a taper; the elbow and the wrist are where the radius falls.
 */
export function limb(points, steps = 0) { return sweep(spline(points, steps || (points.length - 1) * 4)); }
