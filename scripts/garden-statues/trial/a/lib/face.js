/**
 * A carved face and skull as one lofted form with relief, instead of a heap of blended balls.
 *
 * Local frame: origin between the ears, +z out of the face, +y up, +x her left; metres for a head 0.23 m from chin to
 * crown. Every horizontal section is a superellipse whose half width `w(y)` and front `zf(y)` come from two drawn
 * curves (the front view and the profile), the jaw is the section cut by a slanting plane and rounded, and the
 * features (nose, sockets, eyeballs with lids, lips, chin) are heights added along z in the coordinates of the front
 * view. So a face is a table of curves and a dozen numbers with anatomical names: another statue changes the numbers.
 */
import { V, M3, ellipsoid, tube, spline, add, carve, smax } from './sdf.js';

/** Monotone-ish cubic through [t, value] knots, tabulated for speed. */
function curve(knots, lo, hi, n = 256) {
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
const bump = (dx, dy) => { const q = 1 - dx * dx - dy * dy; return q <= 0 ? 0 : q * q; };

/**
 * A young round face after the antique. y = 0 is the level of the eyes; the chin is at -0.105, the crown at 0.122.
 * @param {object} [o]
 * @param {number} [o.width] width factor of the whole face   @param {number} [o.jaw] width factor of the lower face
 * @param {number} [o.cheek] fullness of the cheeks, metres added   @param {number} [o.chin] projection of the chin, metres
 * @param {number} [o.smile] lift of the corners of the mouth, metres   @param {number} [o.mouth] half width of the mouth, metres
 * @param {number} [o.lips] fullness of the lips (1 = default)   @param {number} [o.nose] size of the nose (1 = default)
 * @param {number} [o.eyes] size of the eyes (1 = default)   @param {number} [o.open] how open they are (1 = wide)
 * @param {number} [o.brow] weight of the brow   @param {number} [o.socket] depth of the sockets (1 = default)
 */
export function face(o = {}) {
  const jaw = o.jaw ?? 1, cheek = o.cheek ?? 0.003, smile = o.smile ?? 0.0006, wm = o.mouth ?? 0.0206, lips = o.lips ?? 1;
  const ns = o.nose ?? 0.94, open = o.open ?? 1, brow = o.brow ?? 1, chin = o.chin ?? 0.0058, broad = 1 / (o.width ?? 1), es = o.eyes ?? 1.12, socket = o.socket ?? 1;
  const Y0 = -0.13, Y1 = 0.13;
  // the profile without nose, lips and chin, and the front view
  const zf = curve([[-0.113, 0.04], [-0.108, 0.0555], [-0.101, 0.069], [-0.092, 0.0795], [-0.082, 0.0845], [-0.069, 0.0857], [-0.056, 0.0868], [-0.042, 0.0868], [-0.026, 0.0858],
    [-0.008, 0.0855], [0.008, 0.0872], [0.022, 0.0902], [0.036, 0.0915], [0.05, 0.0898], [0.066, 0.084], [0.082, 0.0735], [0.097, 0.0585], [0.11, 0.0385], [0.118, 0.02], [0.122, 0.004]], Y0, Y1);
  const w = curve([[-0.112, 0.014], [-0.106, 0.0285], [-0.099, 0.0385 * jaw], [-0.09, 0.0465 * jaw], [-0.078, 0.0535 * jaw], [-0.064, 0.0596 * jaw], [-0.048, 0.0649], [-0.03, 0.0686], [-0.012, 0.0705],
    [0.006, 0.0708], [0.026, 0.0702], [0.046, 0.0678], [0.064, 0.062], [0.082, 0.0525], [0.097, 0.0415], [0.11, 0.027], [0.118, 0.013], [0.122, 0.004]], Y0, Y1);
  const zb = curve([[-0.12, 0.03], [-0.07, 0.05], [-0.035, 0.074], [0.0, 0.092], [0.035, 0.1], [0.07, 0.092], [0.095, 0.07], [0.112, 0.04], [0.122, 0.004]], Y0, Y1);
  // nose: height of the ridge over the face and its half width; short, on a broad bridge that runs almost straight on from the forehead
  const nh = curve([[-0.0415, 0], [-0.0388, 0.0022], [-0.036, 0.0078], [-0.0332, 0.0146], [-0.0299, 0.0193], [-0.0262, 0.0209], [-0.0225, 0.0202], [-0.0155, 0.0173], [-0.008, 0.0141], [0.0, 0.0111], [0.01, 0.0083], [0.02, 0.0052], [0.03, 0.0022], [0.042, 0]], Y0, Y1, 1024);
  const nb = curve([[-0.0415, 0.0125], [-0.032, 0.0142], [-0.0255, 0.0152], [-0.0175, 0.0142], [-0.009, 0.0132], [0.0, 0.0132], [0.01, 0.0152], [0.019, 0.0215], [0.03, 0.028]], Y0, Y1);
  // the line of the brow over |x|: it springs from the side of the nose, stands highest over the outer half of the eye and falls to the temple
  const by = (ax) => { const t = (ax - 0.035) / (ax < 0.035 ? 0.024 : 0.034); return 0.0246 - (ax < 0.035 ? 0.0042 : 0.0115) * t * t; };

  /** the relief in front of the lofted form at (x, y) of the front view */
  const relief = (x, y) => {
    const ax = x < 0 ? -x : x;
    let h = 0;
    // cheeks, chin, the groove above it, the muzzle
    h += cheek * bump((ax - 0.038) / 0.034, (y + 0.036) / 0.044);
    h += chin * bump(ax / 0.036, (y + 0.086) / 0.0235);
    h -= 0.0024 * bump(ax / 0.024, (y + 0.0716) / 0.009);
    h += 0.0045 * bump(ax / 0.036, (y + 0.053) / 0.027);
    // the socket: a hollow under a firm brow, deepest over the ball and beside the nose, hardly felt on the cheek
    const b0 = by(ax);
    if (ax < 0.07 && y < b0 + 0.007 && y > -0.026) {
      const up = (b0 + 0.007 - y) / 0.0195, s0 = up < 0 ? 0 : up > 1 ? 1 : up, edge = s0 * s0 * (3 - 2 * s0);
      const dn = (y + 0.026) / 0.038, s1 = dn < 0 ? 0 : dn > 1 ? 1 : dn;
      const across = bump((ax - 0.0325) / 0.0385, 0);
      h -= 0.0076 * socket * edge * Math.pow(across, 0.8) * (0.12 * s1 + 0.88 * s1 * s1 * (3 - 2 * s1));
      h -= 0.0012 * socket * bump((ax - 0.0195) / 0.013, (y - 0.0055) / 0.016);
    }
    h += 0.0022 * brow * bump((ax - 0.033) / 0.036, (y - b0 - 0.0055) / 0.0125);
    // nose
    const b = nb(y) * (0.4 + 0.6 * ns), t = ax / b;
    if (t < 2.4) {
      const H = Math.max(0, nh(y)) * ns, q = t < 1 ? 1 - t * t : 0;
      const f2 = t < 1.7 ? 1 - t * t / 2.89 : 0, n = H * (0.76 * Math.pow(q, 1.4) + 0.24 * f2 * f2);      // a rounded ridge on a soft foot
      // the wings, set off from the tip by a soft groove
      const wing = 0.0092 * ns * Math.pow(bump((ax - 0.0104 * ns) / 0.0082, (y + 0.0303) / 0.0094), 0.7);
      h += Math.pow(n ** 3 + wing ** 3, 1 / 3);
    }
    return h;
  };
  /** the eye as absolute z: a full ball behind two lids; -1 where there is none */
  const EX = 0.0333, EY = 0.0006, ER = 0.0182 * es, EW = 0.0172 * es, TU = 0.0036, TL = 0.0024;
  const eye = (ax, y, zc) => {
    const dx = ax - EX, dy = y - EY, r2 = dx * dx + dy * dy, R = ER;
    if (r2 > R * R) return -1;
    const ballZ = Math.sqrt(R * R - r2);
    // the almond between the lid edges: the upper one well arched and heavy, the lower almost level, the outer corner a little lower
    const u = dx / EW, l = 1 - u * u, ll = Math.sqrt(l * l + 0.004) * 0.5 + l * 0.5;
    const yu = EY + 0.0002 + 0.0088 * es * open * ll * (1.15 - 0.2 * ll - 0.16 * u) - 0.0012 * u, yl = EY - 0.0006 - 0.0052 * es * open * ll * (1 + 0.14 * u) - 0.0012 * u;
    const su = (y - yu) / 0.0026 + 0.5, sl = (yl - y) / 0.0036 + 0.5;
    const mu = su < 0 ? 0 : su > 1 ? 1 : su * su * (3 - 2 * su), ml = sl < 0 ? 0 : sl > 1 ? 1 : sl * sl * (3 - 2 * sl);
    // the upper lid is a band: a soft fold parts it from the brow
    const crease = 0.0015 * Math.exp(-(((y - yu - 0.0058) / 0.0018) ** 2)) * Math.max(0, l);
    return zc - ER + ballZ - 0.34 * dx + (l < 0 ? Math.max(0, 1 + l * 2) : 1) * (mu > ml ? mu * TU : ml * TL) - crease;
  };
  // lips: a small closed mouth, the upper lip a flat bow, the lower one short and full, both edges soft
  const YM = -0.0548;
  const mouth = (x, y) => {
    const ax = Math.abs(x), t = ax / wm;
    if (t > 1.5 || y > YM + 0.018 || y < YM - 0.0185) return 0;
    const l = t < 1 ? 1 - t * t : 0;
    const ym = YM + smile * t * t - 0.0008 * Math.exp(-((x / 0.0055) ** 2)) + 0.0006 * Math.exp(-(((ax - 0.0095) / 0.005) ** 2));
    const yt = ym + 0.0012 + 0.0068 * Math.pow(l, 0.8) - 0.0012 * Math.exp(-((x / 0.0036) ** 2)) + 0.0006 * Math.exp(-(((ax - 0.006) / 0.004) ** 2));
    const yb = ym - 0.0014 - 0.0086 * Math.pow(Math.max(0, 1 - (t / 0.9) ** 2), 0.7);
    let h = 0;
    const taper = Math.pow(l, 0.6);
    if (y >= ym) { const s = (y - ym) / (yt - ym); if (s < 1) h = 0.005 * lips * taper * Math.pow(s + 0.06, 0.45) * Math.pow(1 - s, 1.35) * (1 + 0.9 * s); }
    else { const s = (ym - y) / (ym - yb); if (s < 1) h = 0.0068 * lips * taper * Math.pow(s + 0.06, 0.5) * Math.pow(1 - s, 1.15); }
    // the parting line, ending in soft corners
    const g = (y - ym) / 0.0016;
    h -= 0.0021 * Math.exp(-g * g) * Math.max(0, Math.min(1, (1.08 - t) / 0.2));
    h -= 0.0013 * bump((ax - wm + 0.0002) / 0.0085, (y - ym) / 0.0085);
    // the groove under the nose
    h -= 0.0009 * bump(ax / 0.0046, (y - YM - 0.0115) / 0.0062);
    return h;
  };
  const N = 2.3, iN = 1 / N;
  const zc0 = zf(EY) * Math.pow(1 - Math.pow(EX / w(EY), N), iN) - 0.0018;
  // the slanting plane under the jaw, from the chin back to the corner below the ear; the flesh under it is round
  const jl = Math.hypot(0.085, 0.033), jy = -0.085 / jl, jz = -0.033 / jl, jd = jy * -0.1055 + jz * 0.05;
  const LIP = 0.42;
  const f = (x, y, z) => {
    x *= broad;
    const W = w(y), F = zf(y), ax = x < 0 ? -x : x;
    let zz = z;
    if (z > 0.015 && ax < 0.07) {
      let h = relief(x, y) + mouth(x, y);
      if (ax > 0.009 && ax < 0.056 && y > -0.021 && y < 0.024) {
        const ez = eye(ax, y, zc0);
        if (ez > 0) {
          const zl = ax < W ? F * Math.pow(1 - Math.pow(ax / W, N), iN) : 0;
          h = smax(h, ez - zl, 0.004);
        }
      }
      const fade = z > 0.045 ? 1 : (z - 0.015) / 0.03;
      zz = z - h * fade * fade * (3 - 2 * fade);
    }
    const B = zb(y), D = zz > 0 ? F : B;
    const g = Math.pow(Math.pow(ax / W, N) + Math.pow(Math.abs(zz) / D, N), iN);
    let d = (g - 1) * Math.min(W, F, B);
    const top = y - 0.122;
    if (top > d) d = top;
    d = smax(d, jy * y + jz * z - jd, 0.032);
    return d * LIP;
  };
  f.b = [-0.085, -0.13, -0.11, 0.085, 0.135, 0.135];
  f.slack = 0;
  // the nostrils are only marked
  return carve(f, [1, -1].map((s) => [ellipsoid([0.0062 * s, -0.0412, zf(-0.04) + 0.0085], [0.003, 0.0022, 0.0042]), 0.0022]));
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
