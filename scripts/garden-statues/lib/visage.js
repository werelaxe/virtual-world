/**
 * A portrait face: the second face of the library, for heads that are looked at from close by. Like `face` (face.js) it is a loft
 * with relief in the frame of the head (origin between the ears, +z out of the face, +y up, +x her left), but every feature has its
 * own place and measure in metres, taken from the photograph with `headFrom` of photo.js, and is modelled softly: a nose that lands on
 * the cheeks without a crease, eyes with a raised upper lid, a fold above it and a corner on each side, lips that roll into the skin.
 * Two heads with different measures are different people, not the same mask.
 */
import { V, M3, ellipsoid, carve, smax, smin, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { curve, bump } from './face.js';

const mix = (a, b, t) => a + (b - a) * t;

/**
 * All lengths in metres for a head 0.24 m high.
 * @param {object} [o]
 * @param {{crown?: number, brow?: number, eye?: number, nose?: number, mouth?: number, chin?: number}} [o.high] heights: top of the forehead, middle of the brow,
 *   middle of the eye, under the nose, the parting of the lips, the chin
 * @param {number} [o.width] factor of the whole width   @param {number} [o.jaw] of the jaw   @param {number} [o.taper] of the chin (1: oval, 1.3 broad, 0.8 pointed)
 * @param {number} [o.cheek] fullness of the cheeks   @param {number} [o.bone] of the cheek bones   @param {number} [o.chin] how far the chin stands out   @param {number} [o.under] flesh under the chin
 * @param {{gap?: number, w?: number, open?: number, tilt?: number, lid?: number, fold?: number, ball?: number, deep?: number, pupil?: number}} [o.eye] half the distance, half the
 *   width, the height of the opening, how much the outer corner rises, thickness of the lids, depth of the fold above the upper one, how far the ball stands out, depth of a drilled pupil (0: blank)
 * @param {{edge?: number, arch?: number, deep?: number, out?: number}} [o.brow] sharpness, how high it arches, depth of the hollow beside the nose, weight of the bone over the eye
 * @param {{root?: number, tip?: number, hump?: number, bridge?: number, ball?: number, wings?: number, up?: number}} [o.nose] height at the eyes and at the tip, a hump, half width
 *   of the bridge and of the tip, half width over the wings, how much the tip turns up
 * @param {{w?: number, upper?: number, lower?: number, full?: number, bow?: number, smile?: number, part?: number}} [o.mouth] half width, height of the lips, how far they stand out, notch, corners, depth of the parting
 * @param {number} [o.age] 0..1   @param {number} [o.male] 0..1
 */
export function visage(o = {}) {
  const high = { crown: 0.126, brow: 0.0235, eye: 0.004, nose: -0.047, mouth: -0.0655, chin: -0.1165, ...o.high }, { width = 1, jaw = 1, taper = 1, cheek = 0.004, bone = 0.0018, chin = 0.005, under = 0.002, age = 0, male = 0 } = o;
  const eye = { gap: 0.031, w: 0.0165, open: 0.0105, tilt: 0.0006, lid: 0.0019, fold: 0.0014, ball: 0, deep: 1, pupil: 0, ...o.eye }, brow = { edge: 0.75, arch: 0.0045, deep: 0.0105, out: 0.0018 + 0.003 * male, ...o.brow };
  const nose = { root: 0.0115, tip: 0.0262, hump: 0, bridge: 0.0066, ball: 0.0094, wings: 0.0165, up: 0, ...o.nose }, mouth = { w: 0.0215, upper: 0.0072, lower: 0.0088, full: 0.0046, bow: 0.0012, smile: 0.0008, part: 0.0017, ...o.mouth };
  const Y0 = -0.16, Y1 = 0.16, tab = (k, n = 512) => curve(k, Y0, Y1, n);
  // the loft is that of face.js, its rows moved to the heights of this head
  const std = { chin: -0.118, mouth: -0.0658, nose: -0.05, eye: 0.0034, brow: 0.0235, crown: 0.13 }, lift = tab([[-0.15, std.chin - high.chin], ...Object.keys(std).map((n) => [high[n], std[n] - high[n]])]);
  const zf = curve([[-0.125, 0.060], [-0.116, 0.0765], [-0.106, 0.0855], [-0.095, 0.0885], [-0.084, 0.0885], [-0.072, 0.0895], [-0.06, 0.0905], [-0.046, 0.0895], [-0.03, 0.087], [-0.012, 0.0855], [0.004, 0.0862], [0.02, 0.0895], [0.036, 0.0925 - 0.002 * male], [0.052, 0.0918 - 0.003 * male], [0.07, 0.0865 - 0.003 * male], [0.088, 0.0755], [0.104, 0.0595], [0.118, 0.038], [0.126, 0.018], [0.13, 0.004]], -0.14, 0.14);
  const J = jaw * (1 + 0.05 * male), w = curve([[-0.125, 0.022 * taper], [-0.116, 0.034 * taper], [-0.106, 0.043 * mix(J, taper, 0.6)], [-0.094, 0.0512 * mix(J, taper, 0.3)], [-0.08, 0.0578 * J], [-0.066, 0.0626 * J], [-0.05, 0.0665 * mix(J, 1, 0.3)], [-0.032, 0.0697], [-0.012, 0.0712], [0.01, 0.0728], [0.034, 0.0738], [0.056, 0.0725], [0.076, 0.067], [0.094, 0.0565], [0.108, 0.044], [0.12, 0.028], [0.128, 0.01], [0.13, 0.004]], -0.14, 0.14);
  const zb = curve([[-0.13, 0.03], [-0.08, 0.05], [-0.04, 0.074], [0.0, 0.092], [0.04, 0.1], [0.075, 0.092], [0.1, 0.07], [0.118, 0.04], [0.13, 0.004]], -0.14, 0.14);
  const N = 2.25, iN = 1 / N, loft = (x, y) => { const v = y + lift(y), W = w(v), a = Math.abs(x / width); return a < W ? zf(v) * Math.pow(1 - Math.pow(a / W, N), iN) : 0; };

  const B = high.nose, E = high.eye, R = high.brow, M = high.mouth, C = high.chin, long = E - B;
  const ridge = tab([[B - 0.007, 0], [B - 0.0015, 0.0035], [B + 0.0016, 0.012 - 0.12 * nose.up], [B + 0.0045, nose.tip * 0.72], [B + 0.008, nose.tip * 0.94], [B + 0.0118 + nose.up * 0.3, nose.tip], [B + 0.0175, nose.tip * 0.97], [B + long * 0.5, mix(nose.tip, nose.root, 0.5) + nose.hump * 0.6], [B + long * 0.72, mix(nose.tip, nose.root, 0.78) + nose.hump], [E + 0.002, nose.root], [mix(E, R, 0.62), nose.root * 0.74], [R + 0.006, nose.root * 0.3], [R + 0.018, 0]], 1024);
  const half = tab([[B - 0.007, 0.006], [B, 0.0078], [B + 0.005, nose.ball * 0.96], [B + 0.0105, nose.ball], [B + 0.017, mix(nose.ball, nose.bridge, 0.55)], [B + long * 0.55, nose.bridge], [E + 0.002, nose.bridge], [mix(E, R, 0.7), nose.bridge * 1.35], [R + 0.004, nose.bridge * 2.2], [R + 0.016, nose.bridge * 3.2]], 1024);
  // the line of the brow: from the root of the nose up over the eye and down to the temple
  const browAt = (ax) => R + brow.arch * (1 - ((ax - eye.gap * 1.02) / 0.021) ** 2) - brow.arch * 0.5;
  const zc = loft(eye.gap, E) - 0.0052 + eye.ball, slope = (loft(eye.gap - 0.006, E) - loft(eye.gap + 0.01, E)) / 0.016;

  const relief = (x, y) => {
    const ax = x < 0 ? -x : x;
    let h = cheek * bump((ax - 0.036) / 0.036, (y - B - 0.014) / 0.044);
    h += bone * bump((ax - 0.047) / 0.022, (y - E + 0.0165) / 0.018);
    h += chin * bump(ax / 0.025, (y - C - 0.0205) / 0.0215) + under * bump(ax / 0.04, (y - C - 0.006) / 0.02);
    h -= 0.0024 * bump(ax / 0.019, (y - M + 0.0165) / 0.0085);                               // between lip and chin
    h += 0.0024 * bump(ax / 0.032, (y - M - 0.002) / 0.026);                                 // the muzzle
    // the hollow of the eye under the brow
    const by = browAt(ax), up = (by - y) / mix(0.016, 0.0085, brow.edge);
    if (up > -0.6 && y > E - 0.024 && ax < 0.064) {
      const e = smoothstep(-0.15, 1, up), side = bump((ax - eye.gap * 0.9) / 0.034, (y - E - 0.001) / 0.027), inner = bump((ax - eye.gap * 0.5) / 0.0125, (y - E - 0.0075) / 0.015);
      h -= e * (brow.deep * 0.72 * Math.sqrt(side) * side + brow.deep * 0.4 * eye.deep * inner);
    }
    h += brow.out * bump((ax - eye.gap * 1.05) / 0.027, (y - by - 0.003) / 0.0095);
    if (male) h += male * (0.002 * bump(ax / 0.014, (y - R) / 0.013) + 0.0026 * bump((ax - 0.016) / 0.016, (y - C - 0.016) / 0.014) - 0.0016 * bump(ax / 0.004, (y - C - 0.018) / 0.012));
    if (age) {
      const d = B + 0.004 - y, f = (ax - 0.0165 - 0.68 * d + 8.5 * d * d) / 0.008, v = (y - M - 0.001) / 0.031;      // from the wing of the nose round the corner of the mouth
      h += age * (0.0022 * bump((f - 1.25) / 1.3, v) - 0.0026 * bump(f, v) + 0.0018 * bump((ax - eye.gap) / 0.017, (y - E + 0.018) / 0.0085) - 0.002 * bump((ax - eye.gap - 0.002) / 0.02, (y - E + 0.0262) / 0.007));
      h -= age * (0.0045 * bump((ax - 0.046) / 0.02, (y - M - 0.014) / 0.03) + 0.003 * bump((ax - 0.056) / 0.015, (y - R - 0.016) / 0.028));
      h += age * 0.0011 * Math.cos((y - R - 0.026 + 6 * ax * ax) * 620) * bump(ax / 0.045, (y - R - 0.028) / 0.026) - age * 0.0015 * bump((ax - 0.0052) / 0.0035, (y - R) / 0.012);
    }
    // the nose: a round back that lands softly, wings set off from the tip
    if (ax < 0.034 && y > B - 0.009 && y < R + 0.02) {
      const n = ridge(y) * Math.exp(-0.6931 * Math.pow(ax / half(y), 2.3 + 0.4 * smoothstep(B + 0.028, B + 0.012, y))) * smoothstep(0.034, 0.026, ax), wx = nose.wings - 0.0062, wing = 0.0104 * Math.pow(bump((ax - wx + 0.0008) / 0.0092, (y - B - 0.0078) / 0.0112), 0.85);
      { const k = 0.0052 * smoothstep(0, 0.006, Math.max(n, wing)); h += k > 1e-6 ? -smin(-n, -wing, k) : Math.max(n, wing); } h -= 0.0007 * bump((ax - nose.wings - 0.0015) / 0.0028, (y - B - 0.0075) / 0.008);
    }
    return h;
  };
  const lips = (x, y) => {
    const ax = Math.abs(x), t = ax / mouth.w;
    if (t > 1.5 || y > M + 0.018 || y < M - 0.022) return 0;
    const l = Math.max(0, 1 - t * t), ym = M + mouth.smile * t * t - 0.0008 * Math.exp(-((x / 0.0052) ** 2)) + 0.0005 * Math.exp(-(((ax - 0.009) / 0.005) ** 2)), T = Math.pow(l, 0.62);
    const yt = ym + 0.0012 + mouth.upper * Math.pow(l, 0.8) - mouth.bow * Math.exp(-((x / 0.0036) ** 2)) + 0.4 * mouth.bow * Math.exp(-(((ax - 0.0062) / 0.004) ** 2)), yb = ym - 0.001 - mouth.lower * Math.pow(Math.max(0, 1 - (t / 0.97) ** 2), 0.68);
    let h = 0;
    if (y >= ym) { const s = (y - ym) / (yt - ym); if (s < 1.25) h = mouth.full * T * (0.7 + 0.3 * smoothstep(0, 0.34, s)) * (1 - smoothstep(0.2, 1.25, s)); }
    else { const s = (ym - y) / (ym - yb); if (s < 1.3) h = mouth.full * 1.15 * T * (0.609 + 0.391 * smoothstep(0, 0.45, s)) * (1 - smoothstep(0.45, 1.3, s)); }
    const g = (y - ym) / 0.0021;      // the two lips meet at the same height and without a crease: a jump or a sharp V tears into teeth on the lattice
    h -= mouth.part * Math.exp(-g * g) * smoothstep(1.12, 0.9, t) + (0.4 + 0.5 * mouth.part / 0.0017) * 0.0017 * bump((ax - mouth.w) / 0.0048, (y - ym) / 0.0042);
    return h - 0.0011 * bump(ax / 0.0042, (y - M - 0.0125) / 0.0072);                     // the groove under the nose
  };
  /** the eye as absolute depth, -1 where there is none */
  const eyeAt = (ax, y) => {
    const dx = ax - eye.gap, dy = y - E - eye.tilt * dx / eye.w, u = dx / eye.w;
    if (Math.abs(u) > 1.35 || dy > 0.019 || dy < -0.016) return -1;
    const rx = eye.w * 1.32, ry = 0.0158, q = 1 - (dx / rx) ** 2 - (dy / ry) ** 2; if (q <= 0) return -1;
    const l = Math.max(0, 1 - u * u), top = eye.open * 0.62 * Math.pow(l, 0.62) * (1 - 0.1 * u), low = -eye.open * 0.38 * Math.pow(l, 0.8) * (1 + 0.12 * u);
    const ball = 0.0098 * Math.sqrt(q), a = smoothstep(-0.0012, 0.0015, dy - top), b = smoothstep(-0.0013, 0.0019, low - dy);
    // the edge of the lid is its thickest, above it a fold
    const crest = eye.lid * (1 + 0.35 * Math.exp(-(((dy - top - 0.0014) / 0.0014) ** 2))), fold = eye.fold * Math.exp(-(((dy - top - 0.0052) / 0.0016) ** 2)) * Math.sqrt(l);
    // towards both corners the two lids become one: left at their own thickness they meet in a step of two millimetres, which the lattice tears;
    // beside the nose they thin out into the hollow of the socket; and the whole patch sinks away before it ends, or its rim would be a jump
    const meet = smoothstep(0.7, 1.02, Math.abs(u)), rim = smoothstep(0.03, 0.3, q), thin = 1 - 0.72 * smoothstep(-0.5, -1.02, u);
    let z = zc - 0.0098 + ball - slope * Math.max(dx, -eye.w) + rim * (a * mix(crest, eye.lid * 0.85, meet) - fold + b * eye.lid * mix(0.75, 0.85, meet)) * thin - 0.007 * (1 - rim);
    z -= 0.0016 * (bump((u - 1.0) / 0.24, dy / 0.0036) + bump((u + 1.02) / 0.26, (dy + 0.0005) / 0.0036));   // both corners
    if (eye.pupil) z -= eye.pupil * bump((dx - 0.0006) / 0.0032, (dy - 0.0008) / 0.0034) + eye.pupil * 0.35 * Math.exp(-(((Math.hypot(dx, dy - 0.0008) - 0.0056) / 0.0007) ** 2));
    return z;
  };
  const jl = Math.hypot(0.085, 0.056), jy = -0.085 / jl, jz = -0.056 / jl, jd = jy * (C + 0.0065) + jz * 0.066, LIP = 0.42;
  const f = (x, y, z) => {
    const v = y + lift(y), px = x / width, W = w(v), F = zf(v), ax = px < 0 ? -px : px;
    let zz = z;
    if (z > 0.015 && ax < 0.07) {
      let h = relief(px, y) + lips(px, y);
      if (ax > eye.gap - 0.024 && ax < eye.gap + 0.024 && y > E - 0.018 && y < E + 0.021) { const ez = eyeAt(ax, y); if (ez > 0) h = smax(h, ez - (ax < W ? F * Math.pow(1 - Math.pow(ax / W, N), iN) : 0), 0.0045); }
      const fade = z > 0.045 ? 1 : (z - 0.015) / 0.03;
      zz = z - h * fade * fade * (3 - 2 * fade);
    }
    const D = zz > 0 ? F : zb(v), g = Math.pow(Math.pow(ax / W, N) + Math.pow(Math.abs(zz) / D, N), iN);
    let d = (g - 1) * (W < D ? W : D);
    if (v - 0.13 > d) d = v - 0.13;
    return smax(d, jy * y + jz * z - jd - under * 0.5, 0.03) * LIP;
  };
  f.b = [-0.095 * width, -0.142, -0.12, 0.095 * width, 0.145, 0.145];
  f.slack = 0;
  return carve(f, [1, -1].map((s) => [ellipsoid([0.0058 * s * width, B + 0.0008, zf(B + lift(B)) + 0.0098], [0.0027, 0.0023, 0.0052], M3.rotX(-18)), 0.001]));
}
/** The point of the skin at (x, y) of the front view: where to set a curl, a tear or the start of a lock. */
export const skin = (f, x, y) => { let z = 0.15; for (let i = 0; i < 60; i++) { const d = f(x, y, z); if (d < 1e-4) break; z -= d; } return V.add([x, y, z], [0, 0, 0]); };
