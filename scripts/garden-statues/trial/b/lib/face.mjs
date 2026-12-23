/**
 * A carved head in its own upright space: origin at the middle of the skull at the level of the eyes, +y up, +z the
 * face, +x her left. Lengths are given in head units (1 = half the height of the head) and laid down in metres.
 * The mass is a loft through the profile of the face and its outline from the front, so that both can be set
 * directly; the features are strokes and small masses on it, made for one side and repeated on the other.
 */
import { Clay, loft } from './clay.mjs';
import { curve, ellipsoid, frame, rng, roundCone, smin, tube } from './forms.mjs';

const F0 = frame([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);

/** The masks: `profile` = z of the midline by y (without the nose), `half` = half the width of the face by y. */
export const MASKS = {
  /** A plump young woman of a Venetian garden marble: broad forehead, straight nose, full cheeks, round chin. */
  flora: {
    rows: [
      // y, half width, front z
      [-1.05, 0.16, 0.42], [-0.97, 0.31, 0.6], [-0.88, 0.41, 0.7], [-0.77, 0.485, 0.735], [-0.67, 0.538, 0.742], [-0.55, 0.588, 0.748], [-0.42, 0.622, 0.75], [-0.28, 0.643, 0.747], [-0.12, 0.65, 0.746],
      [0.04, 0.66, 0.762], [0.18, 0.662, 0.786], [0.34, 0.658, 0.795], [0.52, 0.635, 0.765], [0.7, 0.575, 0.675], [0.86, 0.45, 0.5],
    ],
    back: -0.8,
    square: 2.2,
  },
};

/** Carve the bare head (no hair) into a fresh piece of clay over `vol`. `hu` = metres per head unit. */
export function face(vol, hu, mask = MASKS.flora) {
  const u = (v) => v * hu;
  const c = new Clay(vol, [u(-1.05), u(-1.3), u(-1.1)], [u(1.05), u(1.15), u(1.15)]);
  const both = (f) => (x, y, z) => f(Math.abs(x), y, z);
  const ell = (x, y, z, a, b, d) => ellipsoid(F0, [u(x), u(y), u(z)], [u(a), u(b), u(d)]);
  const cone = (a, b, ra, rb) => roundCone(a.map(u), b.map(u), u(ra), u(rb));
  /** Strokes in head units; `m` repeats them on her other side. */
  const S = (az, p, lines, m = true, el = 0) => {
    const out = [];
    for (const pts of lines) {
      const q = pts.map((a) => a.map(u));
      out.push({ az, el, p, pts: q, raw: true });
      if (m) out.push({ az: -az, el, p, pts: q.map((a) => [-a[0], a[1], a[2], a[3]]), raw: true });
    }
    return out;
  };
  // ---- the mass
  c.add(loft(mask.rows.map(([y, w, z]) => [u(y), u(-w), u(w), u(mask.back + 0.4 * Math.max(0, Math.min(1, (-0.4 - y) / 0.5))), u(z)]), { n: mask.square, cz: u(0.02) }));
  c.addFn(ell(0, 0.2, -0.08, 0.68, 0.78, 0.86), u(0.12));
  c.addFn(both(ell(0.32, -0.2, 0.41, 0.24, 0.27, 0.26)), u(0.22));
  c.addFn(ell(0, -0.83, 0.585, 0.23, 0.155, 0.178), u(0.16));
  // the fullness under the chin
  c.addFn(ell(0, -0.9, 0.26, 0.27, 0.16, 0.34), u(0.2));
  c.soften(0.003, 4);
  // ---- the sockets: a broad hollow under the brow, deepest beside the root of the nose, gone at the temple
  c.strokes([
    ...S(0, 'round', [
      [[0.13, 0.05, 0.14, -0.05], [0.2, 0.05, 0.165, -0.056], [0.3, 0.045, 0.17, -0.044], [0.41, 0.01, 0.15, -0.022], [0.5, -0.04, 0.13, 0]],
      [[0.116, 0.1, 0.07, -0.006], [0.122, 0.03, 0.08, -0.022], [0.135, -0.05, 0.075, -0.012]],
    ]),
  ]);
  // ---- the nose: straight, its ridge runs on into the brow
  const nose = (x, y, z) => {
    let d = cone([0, 0.2, 0.73], [0, -0.19, 0.86], 0.068, 0.062)(x, y, z);
    d = smin(d, ell(0, -0.226, 0.862, 0.068, 0.058, 0.066)(x, y, z), u(0.05));
    d = smin(d, ell(0.08, -0.27, 0.8, 0.05, 0.046, 0.082)(Math.abs(x), y, z), u(0.07));
    return smin(d, cone([0, -0.268, 0.85], [0, -0.312, 0.785], 0.04, 0.045)(x, y, z), u(0.05));
  };
  c.addFn(nose, u(0.1));
  // ---- the eyes: the smooth ball, then the lids laid over it
  c.addFn(both((x, y, z) => {
    // a smooth blank ball, almond-shaped where it comes out of the socket, turned a little outwards
    const dx = x - u(0.278), dz = z - u(0.563), px = dx * 0.956 - dz * 0.292, pz = dx * 0.292 + dz * 0.956, py = y - u(-0.012);
    const qx = px / 0.19, qy = py / 0.142, qz = pz / 0.15, l = Math.hypot(qx, qy, qz);
    return ((l - u(1)) * l) / (Math.hypot(qx / 0.19, qy / 0.142, qz / 0.15) + 1e-9);
  }), u(0.02));
  const upper = [[0.134, -0.034], [0.172, 0.038], [0.238, 0.078], [0.314, 0.07], [0.375, 0.022], [0.424, -0.05]];
  const lower = [[0.134, -0.034], [0.188, -0.082], [0.26, -0.106], [0.328, -0.1], [0.382, -0.078], [0.424, -0.05]];
  c.strokes([
    // the lids
    ...S(0, 'broad', [upper.map(([x, y], i) => [x, y + 0.023, 0.038, [0.004, 0.02, 0.028, 0.028, 0.018, 0.003][i]])]),
    ...S(0, 'round', [lower.map(([x, y], i) => [x, y - 0.024, 0.036, i === 0 || i === 5 ? 0.001 : 0.005])]),
    // the crisp edge of each lid on the ball
    ...S(0, 'sharp', [upper.map(([x, y]) => [x, y - 0.008, 0.026, -0.024]), lower.map(([x, y]) => [x, y + 0.004, 0.018, -0.009])]),
    // the crease over the upper lid, and the hollow at the inner corner
    ...S(0, 'round', [[[0.14, 0.04, 0.03, -0.002], [0.18, 0.096, 0.032, -0.008], [0.25, 0.128, 0.034, -0.011], [0.325, 0.117, 0.034, -0.01], [0.395, 0.062, 0.034, -0.004], [0.436, 0.0, 0.034, 0]]]),
    ...S(0, 'round', [[[0.114, -0.028, 0.036, -0.008], [0.12, -0.034, 0.036, -0.008]]]),
    // the brow: the edge of the forehead's plane, clear at the root of the nose, gone before the temple
    ...S(0, 'round', [[[0.13, 0.2, 0.09, 0], [0.2, 0.225, 0.095, 0.008], [0.31, 0.226, 0.1, 0.01], [0.43, 0.18, 0.09, 0.006], [0.53, 0.1, 0.08, 0]]]),
  ]);
  // ---- the wings of the nose and the nostrils
  c.strokes([
    ...S(0, 'sharp', [[[0.105, -0.215, 0.03, -0.002], [0.138, -0.255, 0.036, -0.008], [0.142, -0.3, 0.034, -0.009], [0.115, -0.33, 0.026, -0.003]]]),
  ]);
  c.cutFn(both(ell(0.045, -0.326, 0.84, 0.017, 0.016, 0.028)), u(0.014));
  // ---- the mouth: the soft muzzle, small full lips, the line between them nearly straight
  c.addFn(ell(0, -0.51, 0.57, 0.3, 0.21, 0.168), u(0.18));
  c.strokes([
    ...S(0, 'round', [[[0.0, -0.375, 0.036, -0.004], [0.0, -0.445, 0.04, -0.011]]], false),
    ...S(0, 'round', [
      [[0.185, -0.565, 0.026, 0.0], [0.125, -0.526, 0.044, 0.012], [0.055, -0.492, 0.048, 0.0215], [0.0, -0.499, 0.046, 0.016]],
    ]),
    ...S(0, 'round', [[[-0.17, -0.582, 0.032, 0.002], [-0.1, -0.592, 0.054, 0.02], [0, -0.597, 0.062, 0.028], [0.1, -0.592, 0.054, 0.02], [0.17, -0.582, 0.032, 0.002]]], false),
    ...S(0, 'round', [[[-0.13, -0.69, 0.07, -0.003], [0, -0.7, 0.08, -0.014], [0.13, -0.69, 0.07, -0.003]]], false),
    ...S(0, 'sharp', [[[-0.188, -0.573, 0.02, -0.004], [-0.12, -0.552, 0.026, -0.021], [-0.045, -0.54, 0.028, -0.028], [0, -0.546, 0.028, -0.028], [0.045, -0.54, 0.028, -0.028], [0.12, -0.552, 0.026, -0.021], [0.188, -0.573, 0.02, -0.004]]], false),
    ...S(0, 'round', [[[0.205, -0.565, 0.07, -0.005], [0.212, -0.59, 0.07, -0.005]]]),
  ]);
  return c;
}

/**
 * Hair drawn back from the face in waves, carved as masses: a cap over the skull, open round the face; on it broad
 * bands run from the parting and from the edge of the face over the ears to the nape, swinging together; a valley
 * between every two bands, and a few combed lines along each. `put(spheres, k)` splats spheres into the head.
 */
export function hair(vol, hu, put, o = {}) {
  const u = (v) => v * hu;
  const R = rng(o.seed || 5);
  const c = new Clay(vol, [u(-1.2), u(-1.2), u(-1.3)], [u(1.2), u(1.3), u(1.1)]);
  const ell = (x, y, z, a, b, d) => ellipsoid(F0, [u(x), u(y), u(z)], [u(a), u(b), u(d)]);
  c.addFn(ell(0, 0.22, -0.11, 0.865, 0.87, 0.94));
  // fuller at the temples, gathered low on the nape
  for (const s of [1, -1]) c.addFn(ell(0.64 * s, 0.06, 0.08, 0.25, 0.38, 0.38), u(0.14));
  c.addFn(ell(0.02, -0.34, -0.6, 0.5, 0.34, 0.4), u(0.2));
  // guides, `[azimuth, height angle]` from the middle of the head, from the edge of the face backwards: the valleys
  const G = [
    [[52, -34], [66, -37], [86, -41], [108, -46], [140, -51], [178, -56]],
    [[52, -20], [66, -25], [84, -31], [106, -39], [138, -47], [178, -54]],
    [[49, -5], [62, -11], [80, -20], [104, -30], [136, -41], [178, -51]],
    [[45, 9], [57, 3], [75, -8], [100, -20], [134, -34], [178, -47]],
    [[38, 21], [52, 16], [71, 5], [96, -8], [130, -25], [177, -43]],
    [[27, 31], [44, 28], [66, 18], [92, 5], [126, -14], [176, -38]],
    [[9, 40], [32, 41], [61, 32], [90, 18], [122, -3], [174, -33]],
    [[4, 56], [40, 57], [74, 46], [100, 28], [128, 7], [150, -12], [176, -32]],
    [[8, 74], [60, 69], [94, 54], [116, 34], [138, 11], [156, -10], [178, -34]],
    [[100, 84], [116, 69], [128, 52], [140, 32], [152, 9], [166, -14], [180, -38]],
    [[168, 84], [170, 66], [172, 46], [174, 24], [176, 2], [179, -18], [181, -42]],
  ];
  const lines = G.map((g) => curve(g.map((p) => [...p, 0])));
  /** A line of the flow at `t` (between the guides), `side` 1 or -1: points on the hair with the way it waves. */
  const flow = (t, side, n = 40, s0 = 0, s1 = 1) => {
    const i = Math.min(G.length - 2, Math.floor(t)), f = t - i, A = lines[i], B = lines[i + 1], out = [];
    const at = (s) => { const p = A(s), q = B(s); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
    for (let k = 0; k <= n; k++) {
      const s = s0 + ((s1 - s0) * k) / n, p = at(s), q = at(Math.min(1, s + 0.02)), cs = Math.max(0.3, Math.cos((p[1] * Math.PI) / 180));
      const da = (q[0] - p[0]) * cs, de = q[1] - p[1], l = Math.hypot(da, de) || 1;
      // the bands swing together, a little later in each
      const w = 3.3 * Math.sin(s * 14.5 + 0.42 * t + (side > 0 ? 0.9 : 0)) * Math.min(1, 6 * s) * (1 - 0.6 * s);
      out.push([(p[0] - (w * de) / l / cs) * side, p[1] + (w * da) / l, s]);
    }
    return out;
  };
  const on3 = (pts, w, h) => ({ p: h < 0 ? 'sharp' : 'round', raw: true, pts3: pts.map(([az, el, s], k) => {
    const { p } = onHead(c, hu, az, el);
    return [u(p[0]), u(p[1]), u(p[2]), u(typeof w === 'function' ? w(s, k) : w), u(h) * Math.min(1, 4 * (1.04 - s)) * Math.min(1, (h < 0 ? 0.3 : 0.55) + 4.5 * s)];
  }) });
  const back = (t) => 0.42 + 0.58 * Math.max(0, 1 - Math.max(0, 1.2 - t) * 0.2);
  for (const side of [1, -1]) {
    const list = [];
    for (let t = 0.5; t < G.length - 1; t += 1) {
      const strong = t < 6.6 ? 1 : 0.55;
      list.push(on3(flow(t, side), (s) => 0.135 * (1 - 0.45 * s), 0.04 * strong * back(t)));
    }
    c.strokes(list);
    const cut = [];
    for (let t = 1; t < G.length - 1; t += 1) cut.push(on3(flow(t, side), (s) => 0.075 * (1 - 0.35 * s), t < 7 ? -0.075 : -0.045));
    c.strokes(cut);
    // combed: unequal lines along the bands, some running out before the end
    const comb = [];
    for (let t = 0.5; t < G.length - 1; t += 1) for (const f of [-0.3, -0.08, 0.17, 0.34]) {
      const s0 = 0.02 + 0.12 * R(), s1 = 0.55 + 0.42 * R(), q = Math.max(0.02, t + f + 0.05 * (R() - 0.5));
      comb.push(on3(flow(q, side, 30, s0, s1), 0.026 + 0.008 * R(), -0.012 - 0.01 * R()));
    }
    c.strokes(comb);
  }
  // open round the face; it ends over the ears and on the nape
  c.cutFn(ell(0, -0.3, 0.9, 0.8, 0.98, 0.86), u(0.19));
  c.keepFn((x, y, z) => (u(-0.46) + 0.55 * (z + u(0.1)) - y) * 0.88, u(0.1));
  c.merge('add', 0.003);
  // the lobe of the ear under the hair, and the curls that turn in behind it
  for (const s of [1, -1]) {
    put([[0.7, -0.16, 0.05, 0.05], [0.705, -0.25, 0.075, 0.06], [0.69, -0.33, 0.1, 0.054], [0.67, -0.365, 0.12, 0.042]].map(([x, y, z, r]) => [x * s * hu, y * hu, z * hu, r * hu]), 0.004);
    [[-0.44, -0.16, 1], [-0.6, -0.3, 1.1], [-0.5, -0.5, 1.15]].forEach(([cy, cz, q], i) => {
      const pts = [];
      for (let k = 0; k <= 40; k++) {
        const t = k / 40, a = 1.2 + t * 8.2 + i * 1.4, r = 0.16 * q * (1 - 0.72 * t);
        pts.push([(0.52 + 0.1 * t - 0.14 * i + 0.02 * Math.cos(a)) * s * hu, (cy + Math.sin(a) * r) * hu, (cz + Math.cos(a) * r) * hu, (0.07 - 0.028 * t) * hu]);
      }
      put(tube(pts, { min: 0.0009 }), 0.004);
    });
  }
}

/** Where a ray from the middle of the head at azimuth `az` and height angle `el` leaves the clay (head units). */
export function onHead(vol, hu, az, el) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], o = [0, 0.22, -0.12];
  for (let t = 1.5; t > 0.3; t -= 0.01) {
    const p = [0, 1, 2].map((k) => o[k] + d[k] * t);
    if (vol.sample(p[0] * hu, p[1] * hu, p[2] * hu) < 0) return { p, d };
  }
  return { p: o, d };
}
