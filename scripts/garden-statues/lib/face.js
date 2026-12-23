/**
 * A carved face and skull as one lofted form with relief, instead of a heap of blended balls.
 *
 * Local frame: origin between the ears, +z out of the face, +y up, +x her left; metres for a head 0.24 m from chin to
 * crown. Every horizontal section is a superellipse whose half width `w(y)` and front `zf(y)` come from two drawn
 * curves (the front view and the profile), the jaw is the section cut by a slanting plane and rounded, and the
 * features (nose, sockets, eyeballs with lids, lips, chin) are heights added along z in the coordinates of the front
 * view. So a face is a table of curves and a dozen numbers with anatomical names: another statue changes the numbers.
 */
import { V, M3, ellipsoid, tube, spline, add, carve, smax } from '../../horse-tamers/lib/sdf.js';

/** Monotone-ish cubic through [t, value] knots, tabulated for speed. */
export function curve(knots, lo, hi, n = 256) {
  const k = knots.slice().sort((a, b) => a[0] - b[0]);
  const at = (t) => {
    if (t <= k[0][0]) return k[0][1];
    if (t >= k[k.length - 1][0]) return k[k.length - 1][1];
    let i = 0;
    while (t > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], s = (t - k[i][0]) / h;
    const slope = (j) => (j <= 0 || j >= k.length - 1) ? 0 : (k[j + 1][1] - k[j - 1][1]) / (k[j + 1][0] - k[j - 1][0]);
    const m0 = slope(i) * h, m1 = slope(i + 1) * h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * k[i][1] + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * k[i + 1][1] + (s3 - s2) * m1;
  };
  const tab = new Float64Array(n + 2);
  for (let i = 0; i <= n + 1; i++) tab[i] = at(lo + (hi - lo) * i / n);
  const inv = n / (hi - lo);
  return (t) => {
    let u = (t - lo) * inv;
    u = u < 0 ? 0 : u > n ? n : u;
    const i = u | 0;
    return tab[i] + (tab[i + 1] - tab[i]) * (u - i);
  };
}

/** A smooth bump: 1 at the centre, 0 from distance 1 on. */
export const bump = (dx, dy) => { const q = 1 - dx * dx - dy * dy; return q <= 0 ? 0 : q * q; };

/**
 * @param {object} [o]
 * @param {number} [o.cheek] fullness of the cheeks, metres added   @param {number} [o.jaw] width factor of the lower face
 * @param {number} [o.smile] lift of the corners of the mouth, metres   @param {number} [o.mouth] half width of the mouth, metres
 * @param {number} [o.lips] fullness of the lips (1 = default)   @param {number} [o.nose] size of the nose (1 = default)
 * @param {number} [o.open] how open the eyes are (1 = wide, 0.6 = calm)   @param {number} [o.brow] weight of the brow
 * @param {number} [o.chin] projection of the chin, metres   @param {number} [o.width] width factor of the whole face
 * @param {number} [o.bone] strength of the cheek bones (1 = default, 0 = a child's round face)
 * @param {number} [o.eyes] size of the eyes (1 = default)   @param {number} [o.socket] depth of the sockets (1 = default)
 */
export function face(o = {}) {
  const jaw = o.jaw ?? 1, cheek = o.cheek ?? 0.004, smile = o.smile ?? 0.0016, wm = o.mouth ?? 0.0225, lips = o.lips ?? 1;
  const bone = o.bone ?? 1, ns = o.nose ?? 1, open = o.open ?? 0.8, brow = o.brow ?? 1, chin = o.chin ?? 0.0055, broad = 1 / (o.width ?? 1), es = o.eyes ?? 1, socket = o.socket ?? 1;
  const Y0 = -0.14, Y1 = 0.14;
  // the profile without nose and lips, and the front view
  const zf = curve([[-0.125, 0.060], [-0.116, 0.0765], [-0.106, 0.0855], [-0.095, 0.0885], [-0.084, 0.0885], [-0.072, 0.0895], [-0.06, 0.0905], [-0.046, 0.0895], [-0.03, 0.087],
    [-0.012, 0.0855], [0.004, 0.0862], [0.02, 0.0895], [0.036, 0.0925], [0.052, 0.0918], [0.07, 0.0865], [0.088, 0.0755], [0.104, 0.0595], [0.118, 0.038], [0.126, 0.018], [0.13, 0.004]], Y0, Y1);
  const w = curve([[-0.125, 0.022], [-0.116, 0.034], [-0.106, 0.043 * jaw], [-0.094, 0.0512 * jaw], [-0.08, 0.0578 * jaw], [-0.066, 0.0626 * jaw], [-0.05, 0.0665 * jaw], [-0.032, 0.0697], [-0.012, 0.0712],
    [0.01, 0.0728], [0.034, 0.0738], [0.056, 0.0725], [0.076, 0.067], [0.094, 0.0565], [0.108, 0.044], [0.12, 0.028], [0.128, 0.01], [0.13, 0.004]], Y0, Y1);
  const zb = curve([[-0.13, 0.03], [-0.08, 0.05], [-0.04, 0.074], [0.0, 0.092], [0.04, 0.1], [0.075, 0.092], [0.1, 0.07], [0.118, 0.04], [0.13, 0.004]], Y0, Y1);
  // nose: height of the ridge over the face and its half width
  const nh = curve([[-0.056, 0], [-0.052, 0.0018], [-0.0485, 0.0075], [-0.0452, 0.0165], [-0.0415, 0.0236], [-0.0368, 0.0268], [-0.03, 0.0256], [-0.02, 0.0206], [-0.01, 0.0158], [0.0, 0.0122], [0.01, 0.0096], [0.02, 0.0064], [0.03, 0.0028], [0.042, 0]], Y0, Y1, 1024);
  const nb = curve([[-0.054, 0.0075], [-0.049, 0.0095], [-0.0445, 0.0135], [-0.039, 0.016], [-0.03, 0.0158], [-0.02, 0.015], [-0.01, 0.0145], [0.002, 0.0138], [0.012, 0.0145], [0.022, 0.019], [0.034, 0.025]], Y0, Y1);

  /** the relief in front of the lofted form at (x, y) of the front view */
  const relief = (x, y) => {
    const ax = x < 0 ? -x : x;
    let h = 0;
    // forehead, cheeks, chin
    h += cheek * bump((ax - 0.036) / 0.034, (y + 0.032) / 0.04);
    h += 0.0032 * bone * bump((ax - 0.047) / 0.021, (y + 0.0125) / 0.018);                 // the cheek bone under the outer corner of the eye
    h -= 0.0022 * bone * bump((ax - 0.0445) / 0.019, (y + 0.0625) / 0.026);                // the cheek falls in beside the mouth
    h += 0.0016 * bump((ax - 0.021) / 0.016, (y - 0.047) / 0.02);                          // the two swellings of the forehead
    h += chin * bump(ax / 0.024, (y + 0.0975) / 0.02);
    h -= 0.0034 * bump(ax / 0.02, (y + 0.0825) / 0.0085);                                  // between lip and chin
    h -= 0.0012 * bump((ax - 0.0245 - (y + 0.05) * -0.22) / 0.0075, (y + 0.05) / 0.016);   // the fold beside the mouth, hardly there
    h += 0.0022 * bump(ax / 0.03, (y + 0.063) / 0.024);                                    // the muzzle
    // the socket: a shallow hollow with a firm upper edge along the brow, deepest beside the nose
    const by = 0.0225 - 0.0035 * ((ax - 0.03) / 0.022) ** 2;                               // the line of the brow
    if (ax < 0.066 && y < by + 0.006 && y > -0.022) {
      const up = (by - y) / 0.0165, s0 = up < 0 ? 0 : up > 1 ? 1 : up, edge = s0 * s0 * (3 - 2 * s0);
      const side = bump((ax - 0.0305) / 0.034, (y - 0.002) / 0.026);
      h -= 0.0118 * socket * edge * Math.sqrt(side) * side;
      h -= 0.0018 * socket * bump((ax - 0.0165) / 0.01, (y - 0.005) / 0.012);
    }
    h += 0.0024 * brow * bump((ax - 0.034) / 0.027, (y - by - 0.004) / 0.0105);
    // nose
    const b = nb(y) * (0.5 + 0.5 * ns) * 1.12, t = ax / b;
    if (t < 1.6) {
      const H = Math.max(0, nh(y)) * ns;
      const q = t < 1 ? 1 - t * t : 0;
      // a firm flank below, running out softly into the cheek and, higher up, into the brow
      const m = y < -0.034 ? 0.5 : y > 0.004 ? 1 : 0.5 + 0.5 * (y + 0.034) / 0.038;
      let n = H * q * (1 - m + m * q);
      // the wings, set off from the tip by a soft groove
      const wing = 0.0128 * ns * Math.pow(bump((ax - 0.0102 * ns) / 0.0084, (y + 0.0396) / 0.0096), 0.6);
      h += Math.pow(n ** 4 + wing ** 4, 0.25);
    }
    return h;
  };
  /** height of the lids and the ball over the lofted form at the centre of the eye, as absolute z; -1 where there is none */
  const EX = 0.0318, EY = 0.0034, ER = 0.0158 * es, EW = 0.0158 * es, TU = 0.003, TL = 0.002;
  const eye = (ax, y, zc) => {
    const dx = ax - EX, dy = y - EY, r2 = dx * dx + dy * dy, R = ER + TU;
    if (r2 > R * R) return -1;
    const ballZ = Math.sqrt(Math.max(0, ER * ER - r2));
    // the opening: a lens between two lid edges, the upper more arched and highest towards the nose
    const u = dx / EW, l = 1 - u * u, ll = Math.sqrt(l * l + 0.004) * 0.5 + l * 0.5;       // runs out softly past the corners
    const yu = EY + 0.0008 + 0.0074 * es * open * ll * (1.12 - 0.2 * ll - 0.2 * u) - 0.0006 * u, yl = EY - 0.0006 - 0.0043 * es * open * ll * (1 + 0.15 * u) - 0.0006 * u;
    const su = (y - yu) / 0.0032 + 0.5, sl = (yl - y) / 0.0034 + 0.5;
    const mu = su < 0 ? 0 : su > 1 ? 1 : su * su * (3 - 2 * su), ml = sl < 0 ? 0 : sl > 1 ? 1 : sl * sl * (3 - 2 * sl);
    return zc - ER + ballZ + (l < 0 ? Math.max(0, 1 + l * 2) : 1) * (mu > ml ? mu * TU : ml * TL);
  };
  // lips
  const mouth = (x, y) => {
    const ax = Math.abs(x), t = ax / wm;
    if (t > 1.45 || y > -0.048 || y < -0.084) return 0;
    const l = t < 1 ? 1 - t * t : 0;
    const ym = -0.0658 + smile * t * t - 0.0009 * Math.exp(-((x / 0.0055) ** 2)) + 0.0006 * Math.exp(-(((ax - 0.0095) / 0.005) ** 2));
    const yt = ym + 0.0016 + 0.0078 * Math.pow(l, 0.85) - 0.0014 * Math.exp(-((x / 0.0036) ** 2)) + 0.0006 * Math.exp(-(((ax - 0.006) / 0.004) ** 2));
    const yb = ym - 0.0014 - 0.0098 * Math.pow(Math.max(0, 1 - (t / 0.98) ** 2), 0.72);
    let h = 0;
    const taper = Math.pow(l, 0.45);
    if (y >= ym) { const s = (y - ym) / (yt - ym); if (s < 1) h = 0.0052 * lips * taper * 1.55 * Math.pow(s + 0.02, 0.4) * (1 - s) * (1 + 0.35 * s); }
    else { const s = (ym - y) / (ym - yb); if (s < 1) h = 0.0056 * lips * taper * 1.45 * Math.pow(s + 0.02, 0.38) * Math.pow(1 - s, 0.85); }
    // the parting line, fading at the corners into a small dimple
    const g = (y - ym) / 0.0013;
    h -= 0.0026 * Math.exp(-g * g) * (t < 1.02 ? 1 : 0) * Math.min(1, (1.06 - t) / 0.12);
    h -= 0.0022 * bump((ax - wm - 0.0008) / 0.006, (y - ym) / 0.006);
    // the groove under the nose
    h -= 0.0011 * bump(ax / 0.0042, (y + 0.0535) / 0.0068);
    return h;
  };
  const N = 2.25, iN = 1 / N;
  const zc0 = zf(EY) * Math.pow(1 - Math.pow(EX / w(EY), N), iN) - 0.0044;
  // the slanting plane under the jaw, from the chin back to the corner below the ear
  const jl = Math.hypot(0.085, 0.056), jy = -0.085 / jl, jz = -0.056 / jl, jd = jy * -0.1115 + jz * 0.066;
  const LIP = 0.42;
  const f = (x, y, z) => {
    x *= broad;
    const W = w(y), F = zf(y), ax = x < 0 ? -x : x;
    let zz = z;
    if (z > 0.015 && ax < 0.07) {
      let h = relief(x, y) + mouth(x, y);
      if (ax > 0.012 && ax < 0.052 && y > -0.016 && y < 0.024) {
        const ez = eye(ax, y, zc0);
        if (ez > 0) {
          const zl = ax < W ? F * Math.pow(1 - Math.pow(ax / W, N), iN) : 0;
          h = smax(h, ez - zl, 0.003);
        }
      }
      const fade = z > 0.045 ? 1 : (z - 0.015) / 0.03;
      zz = z - h * fade * fade * (3 - 2 * fade);
    }
    const D = zz > 0 ? F : zb(y);
    const g = Math.pow(Math.pow(ax / W, N) + Math.pow(Math.abs(zz) / D, N), iN);
    let d = (g - 1) * (W < D ? W : D);
    const top = y - 0.13;
    if (top > d) d = top;
    d = smax(d, jy * y + jz * z - jd, 0.03);
    return d * LIP;
  };
  f.b = [-0.095, -0.14, -0.12, 0.095, 0.145, 0.145];           // wide: the field runs lower than the distance
  f.slack = 0;
  // nostrils, and the ears
  return carve(f, [1, -1].map((s) => [ellipsoid([0.0066 * s, -0.0478, zf(-0.045) + 0.0095], [0.0036, 0.0036, 0.0062]), 0.0012]));
}

/** An ear on the side `s` (+1 her left): the shell, the rolled rim and the lobe, set back and leaning. */
export function ear(s, at = [0.0735, -0.006, -0.004], size = 1) {
  const c = [at[0] * s, at[1], at[2]];
  const R = M3.mul(M3.rotY(18 * s), M3.rotX(-12));
  const P = (x, y, z) => V.add(c, M3.apply(R, [x * s * size, y * size, z * size]));
  const rim = [[0.004, -0.004, 0.0125, 0.0022], [0.0085, 0.012, 0.0135, 0.0028], [0.011, 0.024, 0.006, 0.003], [0.0125, 0.0255, -0.005, 0.0032], [0.013, 0.015, -0.0135, 0.0032], [0.0115, 0.0, -0.013, 0.003], [0.0085, -0.014, -0.006, 0.003], [0.006, -0.0215, 0.002, 0.0042], [0.005, -0.02, 0.0065, 0.0036]];
  const shell = ellipsoid(P(0.003, 0.003, 0.0), [0.0075 * size, 0.0265 * size, 0.0145 * size], R);
  const f = add(carve(shell, [[ellipsoid(P(0.012, 0.0, 0.002), [0.0085 * size, 0.0135 * size, 0.0085 * size], R), 0.003]]),
    [[tube(spline(rim.map(([x, y, z, r]) => [...P(x, y, z), r * size]), 30)), 0.0022],
      [tube(spline([[...P(0.0085, 0.016, -0.006), 0.0018 * size], [...P(0.0095, 0.004, -0.0075), 0.0022 * size], [...P(0.0075, -0.009, -0.001), 0.0022 * size]], 10)), 0.002],
      [ellipsoid(P(0.006, -0.002, 0.0112), [0.0026 * size, 0.0046 * size, 0.003 * size], R), 0.002]]);
  return f;
}
