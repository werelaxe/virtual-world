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
 * A hand closed round something: the hilt of a sword, a staff, a bunch of cloth. The fingers are laid round the bar joint by
 * joint, so they touch it whatever its thickness; the back of the hand runs from the wrist to the knuckles.
 * @param {object} o
 * @param {number[]} o.wrist where the forearm ends
 * @param {number[]} o.at the middle of the grip, on the axis of the bar   @param {number[]} o.dir the axis, from the little finger to the forefinger
 * @param {number|number[]} o.r radius of the bar (one for every finger, forefinger first, where a bunch swells)
 * @param {number} o.side +1 the left hand, -1 the right   @param {number[]} o.back from the bar to the back of the hand
 * @param {number} [o.s] scale   @param {number} [o.fat] thickness of the fingers   @param {number} [o.knuckle] degrees from `back` to the knuckles
 * @param {number[]} [o.fan] metres each finger is moved along the bar   @param {number[]} [o.tight] 1 = the finger lies on the bar
 * @param {number[][]|null} [o.thumb] its joints as [degrees round the bar (against the fingers), metres along it, metres off it]; null hides it
 * @returns {{field: Function, fingers: number[][][], place: Function}}
 */
export function hold({ wrist, at, dir, r, side, back, s = 1, fat = 1, knuckle = 58, fan = [0, 0, 0, 0], tight = [1, 1, 1, 1], thumb = [[25, 0.03, 0.012], [75, 0.044, 0.006], [128, 0.046, 0.002], [172, 0.04, 0.001]] }) {
  const x = V.norm(dir), e0 = V.norm(V.sub(back, V.mul(x, V.dot(back, x)))), e1 = V.mul(V.cross(e0, x), side), RAD = Math.PI / 180;
  const place = (deg, up, rho) => V.add(V.mad(at, x, up * s), V.add(V.mul(e0, Math.cos(deg * RAD) * rho), V.mul(e1, Math.sin(deg * RAD) * rho)));
  const along = [0.0315, 0.0105, -0.0105, -0.03], seg = [[0.047, 0.029, 0.023], [0.052, 0.033, 0.024], [0.048, 0.031, 0.023], [0.038, 0.023, 0.02]], rad = [0.0102, 0.0106, 0.0099, 0.0087], fingers = [], fields = [], knuckles = [];
  for (let i = 0; i < 4; i++) {
    const R = Array.isArray(r) ? r[i] : r, f = rad[i] * fat * s, up = along[i] + fan[i];
    let deg = knuckle - i * 3, rho = R + f + 0.007 * s;
    const p = [place(deg, up, rho)];
    for (let j = 0; j < 3; j++) { const next = R + f * (1 - 0.08 * j) + (1 - tight[i]) * 0.012 * j, L = seg[i][j] * s, c = Math.max(-1, Math.min(1, (rho * rho + next * next - L * L) / (2 * rho * next))); deg += Math.acos(c) / RAD; rho = next; p.push(place(deg, up * (1 - 0.05 * (j + 1)), rho)); }
    fingers.push(p);
    const parts = [];
    for (let j = 0; j < 3; j++) { parts.push(cone(p[j], p[j + 1], f * (1 - 0.09 * j), f * (1 - 0.09 * (j + 1)) * (j === 2 ? 0.94 : 1))); if (j) parts.push(sphere(V.mad(p[j], V.norm(V.sub(p[j], V.mad(at, x, up * s))), 0.0012 * s), f * (1 - 0.09 * j) * 1.02)); }
    fields.push(union(0.003 * s, ...parts));
    knuckles.push(sphere(V.mad(p[0], e0, 0.001 * s), f * 1.16));
  }
  const root = [0, 1, 2, 3].map((i) => V.lerp(wrist, fingers[i][0], 0.16)), mean = V.mul(fingers.reduce((q, f) => V.add(q, f[0]), [0, 0, 0]), 0.25), heel = V.mad(V.lerp(wrist, mean, 0.45), e0, -0.006 * s);
  const palm = union(0.016 * s, ...root.map((p, i) => cone(p, fingers[i][0], 0.0165 * s, 0.0115 * s)), sphere(heel, 0.021 * s), sphere(wrist, 0.0225 * s), ...knuckles);
  let f = add(palm, fields.map((q) => [q, 0.0045 * s]));
  if (thumb) {
    const R = Array.isArray(r) ? r[0] : r, t = thumb.map(([d, up, off], j) => place(-d, up, R + [0.016, 0.0135, 0.012, 0.0105][j] * fat * s + off)), tr = [0.0165, 0.0135, 0.012, 0.0098].map((v) => v * fat * s);
    f = add(f, [[union(0.004 * s, cone(V.lerp(wrist, t[0], 0.45), t[0], 0.018 * s, tr[0]), cone(t[0], t[1], tr[0], tr[1]), cone(t[1], t[2], tr[1], tr[2]), cone(t[2], t[3], tr[2], tr[3])), 0.01 * s]]);
    fingers.push(t);
  }
  return { field: f, fingers, place };
}

/**
 * A fleshy limb as one form: a soft tube through [x, y, z, r] points. Baroque arms have no joints to speak of, only
 * a swelling and a taper; the elbow and the wrist are where the radius falls.
 */
export function limb(points, steps = 0) { return sweep(spline(points, steps || (points.length - 1) * 4)); }
