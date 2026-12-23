/**
 * The bronze ornaments of the monument to Catherine II in clay: the bracket (a great scroll with an acanthus leaf, the fluted band that
 * sweeps down to it from a capital, the garland on the capital), the swag between two capitals, and the cartouche with her cipher under
 * the crown. Frame: units of the courtiers (the model is 1.8 times larger), y = 0 the top of the bronze ring, z out of the axis.
 */
import * as K from './court.js';

const { V, M3, sphere, cone, torus, box, tube, union, add, intersect, hash, noise3, smoothstep, ellipsoid, limb, orth, fold, grown, D, spline } = K, both = (fn) => [fn(1), fn(-1)];
/** The core behind the men: where the ornaments lie. */
export const CORE = 0.575;

/** A leaf of acanthus along `rib` (points [x, y, z, half width]); `n(i)` its outer side. Lobes in pairs, each a small gouge-cut tongue. */
export function acanthus(rib, out, { lobes = 6, t = 0.014, curl = 0.03, seed = 1 } = {}) {
  const L = spline(rib, 12), m = L.length - 1, at = (q) => { const f = Math.max(0, Math.min(1, q)) * m, i = Math.min(m - 1, Math.floor(f)); return L[i].map((v, k) => v + (L[i + 1][k] - v) * (f - i)); }, g = [];
  g.push(tube(L.filter((_, i) => i % 2 === 0).map((p, i, A) => [...p.slice(0, 3), t * (1.05 - 0.5 * i / A.length)])));
  for (let i = 0; i < lobes; i++) for (const s of [1, -1]) {
    const q = (i + 0.2) / lobes, a = at(q), b = at(q + 0.9 / lobes), c = at(q + 1.45 / lobes), o = V.norm(out(a)), d = V.norm(V.sub(b, a)), x = V.mul(V.norm(V.cross(d, o)), s), w = a[3], j = 0.85 + 0.3 * hash(seed, i, s);
    // the tongue leaves the rib, swings out and turns its tip up from the ground of the leaf
    g.push(limb([[...V.mad(a, o, -t * 0.2), t * 0.9], [...V.mad(V.mad(V.lerp(a, b, 0.7), x, w * 0.5 * j), o, t * 0.3), t * 1.45], [...V.mad(V.mad(V.lerp(b, c, 0.5), x, w * 0.92 * j), o, curl * 0.55), t * 1.1], [...V.mad(V.mad(c, x, w * 1.02 * j), o, curl), t * 0.42]]));
    g.push(limb([[...V.mad(V.mad(a, x, w * 0.1), o, 0), t * 0.7], [...V.mad(V.mad(V.lerp(a, b, 0.8), x, w * 0.3 * j), o, t * 0.8), t * 0.7], [...V.mad(V.mad(b, x, w * 0.62 * j), o, t * 0.9), t * 0.4]]));
  }
  return union(0.008, ...g);
}
/** A garland of laurel along `pts` ([x, y, z, radius]). */
export function garland(pts, { leaf = 0.034, seed = 1, step = 0.017 } = {}) {
  const L = spline(pts, 16), g = [tube(L.filter((_, i) => i % 2 === 0).map((p) => [p[0], p[1], p[2], p[3] * 0.72]))]; let s = 0, k = 0;
  for (let i = 1; i < L.length; i++) { s += V.dist(L[i], L[i - 1]); if (s < step) continue; s = 0; k++; const d = V.norm(V.sub(L[i], L[i - 1])), r = L[i][3], u = orth([0.3, 0.2, 1], d), v = V.cross(d, u); for (let j = 0; j < 4; j++) { const a = (j + (k % 2) * 0.5) / 4 * 2 * Math.PI + 0.3 * hash(seed, k, j), o = V.add(V.mul(u, Math.cos(a)), V.mul(v, Math.sin(a))); if (o[2] < -0.55) continue; g.push(ellipsoid(V.add(V.mad(L[i], o, r * 0.8), V.mul(d, 0.004)), [leaf * 0.33, leaf * 0.62, leaf * 0.15], M3.alongY(V.norm(V.mad(d, o, 0.42)), o))); } }
  return union(0.0025, ...g);
}
/** A volute seen from the side: a spiral ridge on the face of a disc; `x` where the face lies, `s` its side. */
const spiral = (c, R, x, s, r = 0.014, turns = 2.1, hand = 1) => tube(Array.from({ length: 64 }, (_, i) => { const t = i / 63, a = Math.PI / 2 + hand * t * turns * 2 * Math.PI, q = R * (1 - t) ** 0.85 * 0.94 + 0.012; return [x * s, c[1] + Math.sin(a) * q, c[0] + Math.cos(a) * q, r * (1.05 - 0.5 * t)]; }));

export function bracket() {
  const C = [0.985, 0.325], R = 0.225, W = 0.105, path = [[0.6, 1.62], [0.606, 1.35], [0.625, 1.1], [0.675, 0.88], [0.76, 0.7], [0.87, 0.585], [0.985, 0.55], [1.07, 0.53]].map(([z, y]) => [0, y, z]), L = spline(path, 9), S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + V.dist(L[i], L[i - 1])); const len = S[S.length - 1];
  // the band: three rows of beads between fillets, wider below; found in the plane (z, y)
  const band = (x, y, z) => { let b = 9, s = 0, side = 1; for (let i = 0; i < L.length - 1; i++) { const p = L[i], ey = L[i + 1][1] - p[1], ez = L[i + 1][2] - p[2], qy = y - p[1], qz = z - p[2], t = Math.max(0, Math.min(1, (qy * ey + qz * ez) / (ey * ey + ez * ez))), d = Math.hypot(qy - ey * t, qz - ez * t); if (d < b) { b = d; s = S[i] + t * (S[i + 1] - S[i]); side = qz * -ey + qy * ez > 0 ? 1 : -1; } }
    const v = s / len, w = 0.066 + 0.036 * smoothstep(0.1, 1, v), u = Math.abs(x) / w, rel = side > 0 ? 0.006 * (u > 0.86 ? 1 : 0) + 0.005 * smoothstep(0.5, 0.2, Math.abs(((u * 2.4 + 0.5) % 1) - 0.5)) * 0 : 0, gr = side > 0 ? 0.0055 * (Math.exp(-(((u - 0.36) / 0.045) ** 2)) + Math.exp(-(((u - 0.82) / 0.04) ** 2))) : 0, q = Math.abs(x) - w, e = b - 0.024 - rel + gr;
    return (q > 0 && e > 0 ? Math.hypot(q, e) : Math.max(q, e)) * 0.85; };
  band.b = [-0.13, 0.4, 0.5, 0.13, 1.7, 1.15]; band.slack = 0;
  const beads = []; for (let i = 0; i < 46; i++) { const v = 0.2 + 0.72 * i / 45, k = Math.min(L.length - 2, S.findIndex((q) => q > v * len) - 1), p = V.lerp(L[k], L[k + 1], (v * len - S[k]) / (S[k + 1] - S[k])), d = V.norm(V.sub(L[k + 1], L[k])), n = [0, -d[2], d[1]], o = n[2] < 0 || (n[1] < 0 && Math.abs(n[2]) < 0.2) ? V.mul(n, -1) : n, w = 0.066 + 0.036 * smoothstep(0.1, 1, v); for (const u of [-0.6, 0, 0.6]) beads.push(sphere(V.add(V.mad(p, o, 0.026), [u * w, 0, 0]), 0.0098)); }
  // the scroll: a drum with the spiral on both faces, the leaf over its outer side
  const drum = (x, y, z) => { const r = Math.hypot(z - C[0], y - C[1]) - R, q = Math.abs(x) - W + 0.012; return r > 0 && q > 0 ? Math.hypot(r, q) - 0.012 : Math.max(r, q) - 0.012; }; drum.b = [-W - 0.01, C[1] - R - 0.02, C[0] - R - 0.02, W + 0.01, C[1] + R + 0.02, C[0] + R + 0.02]; drum.slack = 0;
  const arc = (a, r, w) => [0, C[1] + Math.sin(a * D) * r, C[0] + Math.cos(a * D) * r, w], leaf = acanthus([arc(-88, R + 0.012, 0.05), arc(-60, R + 0.016, 0.09), arc(-25, R + 0.018, 0.112), arc(10, R + 0.018, 0.112), arc(45, R + 0.022, 0.095), arc(72, R + 0.045, 0.06), arc(84, R + 0.085, 0.03)], (p) => [0, p[1] - C[1], p[2] - C[0]], { lobes: 8, t: 0.0155, curl: 0.034, seed: 4 });
  const tip = arc(80, R + 0.085, 0), foot = [-1, 0, 1].map((i) => acanthus([[0.06 * i, 0.155, 1.13, 0.02], [0.075 * i, 0.115, 1.185, 0.034], [0.09 * i, 0.085, 1.222, 0.026], [0.1 * i, 0.088, 1.246, 0.012]], () => [0.3 * i, 0.7, 0.7], { lobes: 3, t: 0.0135, curl: 0.018, seed: 9 + i }));
  /* ---- the capital: a swelling fluted shield with a string of husks, two small scrolls and a leaf on top */
  const bow = (t) => [0, 1.88 - 0.46 * t, 0.665 + 0.085 * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.8], shield = (x, y, z) => { const t = (1.88 - y) / 0.46, q = 0.665 + 0.085 * Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) ** 0.8, w = 0.084 - 0.02 * smoothstep(0.4, 1.05, t), u = Math.abs(x), rel = 0.009 * Math.abs(Math.sin(u / 0.021 * Math.PI / 2)) ** 0.6; return Math.max((z - q - rel + 0.008) * 0.8, 0.5 - z, u - w, y - 1.88, 1.42 - y) * 0.85; }; shield.b = [-0.1, 1.4, 0.5, 0.1, 1.9, 0.78]; shield.slack = 0;
  const husks = Array.from({ length: 8 }, (_, i) => { const t = 0.1 + 0.1 * i, p = bow(t); return ellipsoid([0, p[1], p[2] + 0.012], [0.0135 - 0.0007 * i, 0.019, 0.0125]); });
  const top = [...both((s) => union(0.003, cone([0.078 * s, 1.885, 0.62], [0.078 * s, 1.885, 0.745], 0.036), torus([0.078 * s, 1.885, 0.748], 0.026, 0.0085, M3.rotX(90)), sphere([0.078 * s, 1.885, 0.752], 0.0115))), acanthus([[0, 1.78, 0.745, 0.03], [0, 1.85, 0.768, 0.05], [0, 1.915, 0.78, 0.04], [0, 1.935, 0.815, 0.016]], () => [0, 0.2, 1], { lobes: 4, t: 0.012, curl: 0.02 }), ...both((s) => union(0.003, cone([0.07 * s, 1.44, 0.6], [0.07 * s, 1.44, 0.705], 0.028), torus([0.07 * s, 1.44, 0.707], 0.019, 0.007, M3.rotX(90))))];
  const ears = both((s) => acanthus([[0.095 * s, 1.6, 0.655, 0.02], [0.125 * s, 1.66, 0.67, 0.032], [0.15 * s, 1.74, 0.675, 0.026], [0.175 * s, 1.77, 0.69, 0.01]], () => [0.2 * s, 0, 1], { lobes: 4, t: 0.011, curl: 0.014, seed: 3 + s }));
  const sw = garland([[-0.125, 1.67, 0.675, 0.014], [-0.115, 1.55, 0.695, 0.018], [-0.075, 1.42, 0.725, 0.022], [0, 1.36, 0.735, 0.024], [0.075, 1.42, 0.725, 0.022], [0.115, 1.55, 0.695, 0.018], [0.125, 1.67, 0.675, 0.014]], { seed: 2 });
  return add(union(0.006, band, drum), [[union(0.001, ...beads), 0.0015], [union(0.002, ...both((s) => spiral(C, R, W - 0.004, s, 0.0165)), ...both((s) => ellipsoid([W * s, C[1], C[0]], [0.016, 0.026, 0.026]))), 0.003], [leaf, 0.004], [ellipsoid(tip, [0.034, 0.018, 0.024], M3.rotX(-20)), 0.008], [box([0, 0.0385, 1.09], [0.146, 0.0385, 0.155], 0.004), 0.002], [box([0, 0.078, 1.085], [0.132, 0.012, 0.142], 0.008), 0.003], [union(0.003, ...foot), 0.004],
    [shield, 0.004], [union(0.001, ...husks), 0.002], ...top.map((f) => [f, 0.004]), ...ears.map((f) => [f, 0.004]), [sw, 0.003]]);
}

/** Between two capitals: the swag, the bows it hangs on, their ribbons and two short drops. Its middle lies on the axis +z. */
export function swag() {
  const P = (a, y, r) => [Math.sin(a * D) * r, y, Math.cos(a * D) * r], g = [garland([[...P(-27, 1.665, 0.62), 0.014], [...P(-19, 1.555, 0.635), 0.022], [...P(-9, 1.49, 0.645), 0.028], [...P(0, 1.47, 0.65), 0.03], [...P(9, 1.49, 0.645), 0.028], [...P(19, 1.555, 0.635), 0.022], [...P(27, 1.665, 0.62), 0.014]], { leaf: 0.042, step: 0.02, seed: 5 })];
  for (const s of [1, -1]) {
    const k = P(27.5 * s, 1.675, 0.625); g.push(garland([[...k, 0.013], [...P(29.5 * s, 1.56, 0.625), 0.019], [...P(29 * s, 1.44, 0.625), 0.021], [...P(29.5 * s, 1.37, 0.62), 0.009]], { leaf: 0.036, step: 0.018, seed: 7 + s }), sphere(k, 0.018));
    // the ribbon: two loops and fluttering ends
    const rib = (pts, w) => { const L = spline(pts, 7); return union(0.004, ...L.slice(1).map((p, i) => cone(p, L[i], 0.0065)), ...L.slice(1).map((p, i) => cone(V.add(p, [0, w, 0]), V.add(L[i], [0, w, 0]), 0.0065)), ...L.slice(1).map((p, i) => cone(V.add(p, [0, w / 2, 0.003]), V.add(L[i], [0, w / 2, 0.003]), 0.0065))); };
    g.push(rib([k, P(21 * s, 1.715, 0.655), P(16 * s, 1.7, 0.67), P(18 * s, 1.675, 0.645), k], 0.02), rib([k, P(22 * s, 1.63, 0.655), P(14 * s, 1.625, 0.675), P(9 * s, 1.6, 0.65), P(5 * s, 1.63, 0.665)], 0.022), rib([k, P(33 * s, 1.71, 0.65), P(35 * s, 1.68, 0.64), k], 0.018));
  }
  return union(0.002, ...g);
}

/** The cartouche on the front: an oval with beads and the cipher Е II, scrolled parchment round it, leaves below, the crown on its cushion above. */
export function cartouche() {
  const lean = 11, c = [0, 1.7, 0.765], R = M3.rotX(lean), Q = (x, y, z) => V.add(c, M3.apply(R, [x, y, z])), oval = (a, k = 1) => Q(Math.sin(a) * 0.128 * k, Math.cos(a) * 0.172 * k, 0.022);
  const plate = union(0.02, ellipsoid(Q(0, 0, -0.012), [0.158, 0.205, 0.05], R), ellipsoid(Q(0, -0.01, -0.03), [0.205, 0.235, 0.04], R)), beads = Array.from({ length: 44 }, (_, i) => sphere(oval(i / 44 * 2 * Math.PI, 1), 0.0098)), rim = tube(Array.from({ length: 41 }, (_, i) => [...oval(i / 40 * 2 * Math.PI, 1.13), 0.0085]));
  // the cipher: a round Е and the figure II inside
  const e = 0.041, letter = union(0.002, limb([[...Q(0.05, 0.085, e - 0.008), 0.0065], [...Q(0.0, 0.112, e - 0.004), 0.0105], [...Q(-0.05, 0.08, e - 0.004), 0.0125], [...Q(-0.045, 0.03, e), 0.0115], [...Q(0.004, 0.012, e), 0.008]], 24), limb([[...Q(0.004, 0.012, e), 0.008], [...Q(-0.055, -0.005, e), 0.0115], [...Q(-0.066, -0.062, e - 0.004), 0.013], [...Q(-0.016, -0.112, e - 0.004), 0.011], [...Q(0.05, -0.09, e - 0.008), 0.0065]], 24), ...[-0.004, 0.026].map((x) => limb([[...Q(x + 0.012, 0.042, e + 0.004), 0.0082], [...Q(x + 0.012, -0.06, e + 0.004), 0.0082]])), ...[0.045, -0.063].map((y) => limb([[...Q(-0.008, y, e + 0.004), 0.0055], [...Q(0.052, y, e + 0.004), 0.0055]])));
  // the parchment: rolled lugs at the corners, broad scrolls down both sides
  const frame = both((s) => union(0.012, limb([[...Q(0.08 * s, 0.225, 0.01), 0.026], [...Q(0.165 * s, 0.215, 0.012), 0.032], [...Q(0.215 * s, 0.15, 0.012), 0.024], [...Q(0.19 * s, 0.06, 0.0), 0.022], [...Q(0.205 * s, -0.04, 0.0), 0.028], [...Q(0.165 * s, -0.14, 0.008), 0.03], [...Q(0.1 * s, -0.215, 0.012), 0.028], [...Q(0.03 * s, -0.24, 0.02), 0.022]], 60), cone(Q(0.185 * s, 0.22, -0.03), Q(0.205 * s, 0.215, 0.06), 0.034), cone(Q(0.17 * s, -0.17, -0.03), Q(0.175 * s, -0.18, 0.05), 0.03))), eyes = both((s) => union(0.001, torus(Q(0.206 * s, 0.215, 0.064), 0.022, 0.0085, M3.mul(R, M3.rotX(90))), torus(Q(0.176 * s, -0.18, 0.054), 0.019, 0.008, M3.mul(R, M3.rotX(90)))));
  const sides = both((s) => union(0.004, acanthus([[...Q(0.18 * s, -0.09, 0), 0.03], [...Q(0.25 * s, -0.02, 0), 0.055], [...Q(0.27 * s, 0.08, 0), 0.05], [...Q(0.315 * s, 0.15, 0.0), 0.02]], () => [0.25 * s, 0, 1], { lobes: 5, t: 0.0135, curl: 0.024, seed: 5 + s }), acanthus([[...Q(0.2 * s, 0.02, -0.02), 0.03], [...Q(0.29 * s, 0.1, -0.03), 0.05], [...Q(0.34 * s, 0.06, -0.04), 0.02]], () => [0.3 * s, 0, 1], { lobes: 4, t: 0.0125, curl: 0.02, seed: 8 + s })));
  const below = [acanthus([[...Q(0, -0.19, 0.02), 0.06], [...Q(0, -0.3, 0.012), 0.105], [...Q(0, -0.42, -0.012), 0.08], [...Q(0, -0.54, -0.05), 0.03], [...Q(0, -0.585, -0.045), 0.01]], () => [0, 0, 1], { lobes: 7, t: 0.0155, curl: 0.03, seed: 2 }), ...both((s) => acanthus([[...Q(0.06 * s, -0.2, 0.01), 0.04], [...Q(0.15 * s, -0.285, 0.0), 0.06], [...Q(0.21 * s, -0.345, -0.012), 0.045], [...Q(0.235 * s, -0.31, 0.01), 0.018]], () => [0.2 * s, 0, 1], { lobes: 5, t: 0.0135, curl: 0.026, seed: 12 + s }))];
  /* ---- the cushion, drawn over the edge of the cornice like cloth, and on it the great crown */
  const kc = [0, 2.19, 0.745], cloth = grown(union(0.03, ellipsoid([0, 2.105, 0.75], [0.2, 0.06, 0.115]), ellipsoid([0, 2.02, 0.815], [0.17, 0.075, 0.06]), ...both((s) => limb([[0.05 * s, 2.13, 0.8, 0.03], [0.16 * s, 2.09, 0.8, 0.034], [0.235 * s, 1.99, 0.79, 0.024]]))), (x, y, z) => 0.016 * fold(Math.atan2(x, y - 1.8) * 5.2 + 0.4 * noise3(x * 8, y * 8, z * 8), 1.35) * smoothstep(0.0, 0.05, Math.abs(x) + 0.03), 0.018);
  const half = (s) => { const f = ellipsoid(V.add(kc, [0.046 * s, 0.095, 0]), [0.084, 0.098, 0.115]); return intersect(grown(f, (x, y, z) => { const p = [x - 0.046 * s, y - kc[1] - 0.095, z - kc[2]], a = Math.atan2(p[2], p[0] * s + 0.02), b = Math.atan2(p[1], Math.hypot(p[0], p[2])); return 0.006 * Math.abs(Math.sin((a * 5 + b * 6))) * Math.abs(Math.sin((a * 5 - b * 6))); }, 0.008), K.cutter((x) => 0.02 - x * s), 0.004); };
  const ridge = Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 2.7; return sphere(V.add(kc, [0, 0.1 + Math.cos(a) * 0.1, Math.sin(a) * 0.115]), 0.0155); }), edgeB = both((s) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.7; return sphere(V.add(kc, [0.031 * s, 0.1 + Math.cos(a) * 0.098, Math.sin(a) * 0.116]), 0.0095); })).flat(), band = union(0.002, torus(V.add(kc, [0, 0.018, 0]), 0.1, 0.012), torus(V.add(kc, [0, -0.012, 0]), 0.1, 0.012), ...Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 2 * Math.PI; return sphere(V.add(kc, [Math.sin(a) * 0.107, 0.003, Math.cos(a) * 0.107]), 0.0088); }));
  const orb = V.add(kc, [0, 0.237, 0]), cross = union(0.0015, cone(V.add(orb, [0, 0.03, 0]), V.add(orb, [0, 0.092, 0]), 0.0075, 0.0125), cone(V.add(orb, [0.029, 0.062, 0]), V.add(orb, [0, 0.062, 0]), 0.012, 0.007), cone(V.add(orb, [-0.029, 0.062, 0]), V.add(orb, [0, 0.062, 0]), 0.012, 0.007)), rays = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI; return sphere(V.add(orb, [Math.cos(a) * 0.031, Math.sin(a) * 0.031, 0]), 0.0078); });
  return add(union(0.01, plate, ...frame), [[union(0.001, ...beads), 0.0015], [rim, 0.003], [letter, 0.002], ...eyes.map((f) => [f, 0.002]), ...sides.map((f) => [f, 0.005]), ...below.map((f) => [f, 0.005]), [cloth, 0.012], [union(0.004, half(1), half(-1), ellipsoid(V.add(kc, [0, 0.09, 0]), [0.03, 0.095, 0.112])), 0.004], [union(0.002, ...ridge), 0.002], [union(0.001, ...edgeB), 0.002], [band, 0.003], [union(0.002, sphere(orb, 0.0245), ...rays, cross), 0.003]]);
}
