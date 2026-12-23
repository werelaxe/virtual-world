/** What stands and hangs about a chariot group: the car, the standard with the double eagle, spears, trophies. Metres, y up. */
import { V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, move, scale, intersect, offset, hash, limb, wing, orth } from './lady.js';

const D = Math.PI / 180, both = (fn) => [fn(1), fn(-1)];

/** A solid of revolution round the y axis with an open profile [[y, r], ...]; `squash` narrows it along z; a shell of thickness `t` if given. */
export function lathe(prof, { t = 0, squash = 1, soft = 0.8, c = [0, 0, 0] } = {}) {
  const P = prof.slice().sort((a, b) => a[0] - b[0]), y0 = P[0][0], y1 = P[P.length - 1][0], N = 200, T = new Float64Array(N + 2);
  for (let i = 0; i <= N + 1; i++) { const y = y0 + (y1 - y0) * Math.min(1, i / N); let k = 0; while (k < P.length - 2 && y > P[k + 1][0]) k++; const q = Math.min(1, Math.max(0, (y - P[k][0]) / (P[k + 1][0] - P[k][0]))); T[i] = P[k][1] + (P[k + 1][1] - P[k][1]) * q; }
  const R = Math.max(...P.map((p) => p[1])), inv = N / (y1 - y0), iq = 1 / squash;
  const f = (x, y, z) => {
    y -= c[1];
    const u = Math.min(N, Math.max(0, (y - y0) * inv)), i = u | 0, r = T[i] + (T[i + 1] - T[i]) * (u - i), d = (Math.hypot(x - c[0], (z - c[2]) * iq) - r) * squash;
    const v = Math.max(d, y - y1, y0 - y);
    return (t ? Math.max(v, -Math.max(d + t, y0 - 1 - y)) : v) * soft;
  };
  f.b = [c[0] - R, c[1] + y0, c[2] - R * squash, c[0] + R, c[1] + y1, c[2] + R * squash]; f.slack = 0;
  return f;
}

/** A bird's head in profile on a neck: the neck from `a` over `b` to `c`, beak towards `dir`. */
function beaked(a, b, c, dir, s) {
  const up = [0, 1, 0], P = (f, u) => V.add(c, V.add(V.mul(dir, f * s), V.mul(up, u * s)));
  return union(0.012 * s, limb([[...a, 0.055 * s], [...b, 0.042 * s], [...c, 0.04 * s]]), ellipsoid(P(0.01, 0.01), [0.045 * s, 0.04 * s, 0.036 * s], M3.fromAxes(dir, up, V.cross(dir, up))),
    limb([[...P(0.04, 0.012), 0.02 * s], [...P(0.08, 0.004), 0.014 * s], [...P(0.092, -0.03), 0.005 * s]]));
}
/** An imperial crown, `s` metres wide. */
export function crown(c, s) {
  const at = (x, y, z) => V.add(c, V.mul([x, y, z], s)), arc = (a) => limb(Array.from({ length: 7 }, (_, i) => { const t = i / 6 * Math.PI; return [...at(Math.cos(t) * 0.5 * Math.cos(a), 0.12 + Math.sin(t) * 0.5, Math.cos(t) * 0.42 * Math.sin(a)), 0.07 * s]; }));
  return union(0.03 * s, torus(at(0, 0, 0), 0.4 * s, 0.09 * s), ellipsoid(at(0, 0.26, 0), [0.38 * s, 0.3 * s, 0.32 * s]), arc(0), arc(Math.PI / 2), sphere(at(0, 0.7, 0), 0.1 * s), box(at(0, 0.92, 0), [0.05 * s, 0.17 * s, 0.05 * s], 0.01 * s), box(at(0, 0.95, 0), [0.14 * s, 0.045 * s, 0.045 * s], 0.01 * s));
}
/** The double eagle, wings hanging spread, standing on y = 0 of its own frame, `s` metres from its feet to its heads. Faces +z. */
export function eagle(s = 0.62) {
  const w = wing({
    bone: [[0.05, 0.0, 0.05], [0.13, 0.13, 0.05], [0.26, 0.2, 0.042], [0.36, 0.16, 0.032], [0.46, 0.06, 0.02]],
    rows: [{ n: 8, t: [1, 0.55], dir: [128, 160], len: [0.4, 0.5, 0.4], w: 0.085 }, { n: 6, t: [0.5, 0.08], dir: [164, 184], len: [0.36, 0.26], w: 0.085 }, { n: 9, t: [0.97, 0.1], dir: [132, 180], len: [0.2, 0.22, 0.16], w: 0.075, lift: 0.014 }, { n: 8, t: [0.9, 0.1], dir: [136, 180], len: [0.1, 0.11, 0.09], w: 0.066, lift: 0.028 }],
    thick: 0.012, k: 0.006,
  });
  const list = [ellipsoid([0, 0.46, 0], [0.12, 0.2, 0.085]), ellipsoid([0, 0.55, 0.03], [0.105, 0.11, 0.075]), ...both((d) => limb([[0.05 * d, 0.36, 0, 0.055], [0.1 * d, 0.2, 0.02, 0.035], [0.1 * d, 0.03, 0.03, 0.022]])), ...both((d) => limb([[0.06 * d, 0.02, 0.05, 0.02], [0.15 * d, 0.02, 0.05, 0.02]]))];
  for (let i = -2; i <= 2; i++) list.push(ellipsoid([0.045 * i, 0.17 - Math.abs(i) * 0.015, -0.01], [0.032, 0.16, 0.014], M3.rotZ(i * 9)));
  const q = [...both((d) => beaked([0.04 * d, 0.62, 0], [0.105 * d, 0.74, 0], [0.105 * d, 0.86, 0.005], [d, 0, 0], 1.25)), ...both((d) => move(d > 0 ? w : flipX(w), null, [0.05 * d, 0.5, -0.01])), crown([0, 1.0, 0], 0.17), limb([[0, 0.62, 0, 0.03], [0, 0.98, 0, 0.022]])];
  return scale(union(0.012, union(0.02, ...list), ...q), s);
}
export const flipX = (f) => { const g = (x, y, z) => f(-x, y, z); g.b = [-f.b[3], f.b[1], f.b[2], -f.b[0], f.b[4], f.b[5]]; g.slack = f.slack; return g; };

/** The standard of Glory: a staff through `foot` along `up`, over the hand at `foot` a ring wreath, a tablet and the eagle. */
export function standard({ up = [0, 1, 0], face = [0, 0, 1], below = 1.2, ring = [0.33, 0.2], tablet = [0.75, 0.4, 0.42], top = 0.98, bird = 0.62 } = {}) {
  const y = V.norm(up), z = orth(face, y), R = M3.fromAxes(V.cross(y, z), y, z), [rh, rr] = ring, [th, tw, tt] = tablet;
  const list = [cone([0, -below, 0], [0, top + 0.03, 0], 0.03, 0.026), torus([0, rh, 0], rr, 0.035, M3.rotX(90)), ellipsoid([0, rh, 0], [0.065, 0.1, 0.06]), sphere([0, rh - rr - 0.02, 0], 0.045), sphere([0, rh + rr + 0.02, 0], 0.045)];
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, s = i % 2 ? 1 : -1, p = [Math.sin(a) * (rr + 0.018 * s), rh + Math.cos(a) * (rr + 0.018 * s), 0]; for (const w of [1, -1]) list.push(ellipsoid([p[0], p[1], 0.022 * w], [0.014, 0.038, 0.01], M3.rotZ(-a / D - 90 + 22 * s))); }
  list.push(box([0, th + tt / 2, 0], [tw / 2, tt / 2, 0.022], 0.008), ...[0, 1].map((k) => box([0, th + tt * k, 0], [tw / 2 + 0.012, 0.018, 0.034], 0.006)), ...both((d) => box([tw / 2 * d, th + tt / 2, 0], [0.016, tt / 2, 0.034], 0.006)));
  list.push(move(eagle(bird), null, [0, top + 0.2, 0]));
  return { field: union(0.006, ...list), R, W: (p) => M3.apply(R, p) };
}

/**
 * The car of Glory: a tall drum open behind, a laurel torus round its rim, cornice, a band of relief between mouldings.
 * Stands on y = 0, its front towards +z, `r` the radius under the rim, `h` to the top of the rim, `floor` where the rider stands.
 */
export function drum({ r = 1.12, h = 3.85, floor = 3.1, y0 = 0.75, squash = 1, open = 66, relief = true, eagleS = 0.95 } = {}) {
  const pr = [[y0, r * 0.62], [y0 + 0.06, r * 0.66], [y0 + 0.24, r * 0.78], [y0 + 0.36, r * 0.93], [y0 + 0.5, r * 0.96], [y0 + 0.56, r * 1.0], [y0 + 0.64, r * 1.0], [y0 + 0.7, r * 0.95], [y0 + 1.22, r * 0.93], [y0 + 1.26, r * 0.98], [y0 + 1.34, r * 0.98], [y0 + 1.38, r * 0.94], [h - 0.66, r * 0.97], [h - 0.6, r * 1.02], [h - 0.5, r * 1.04], [h - 0.46, r * 1.0], [h - 0.36, r * 1.02], [h - 0.26, r * 1.12], [h - 0.17, r * 1.13], [h - 0.14, r * 1.08], [h - 0.06, r * 1.06]];
  let f = lathe(pr, { squash });
  // the hollow over the floor and the way in from behind
  const back = -r * squash * Math.cos(open * D);
  const well = lathe([[floor, r * 0.86], [h + 0.3, r * 0.9]], { squash }), gate = box([0, floor + 1.0, back - r], [r * 1.3, 1.0, r], 0.02);
  f = carve(f, [[well, 0.01], [gate, 0.03]]);
  const at = (a, k, y) => [Math.sin(a) * r * k, y, Math.cos(a) * r * k * squash], rim = [], n = 72, a0 = (180 - open) * D;
  for (let i = 0; i <= n; i++) { const a = -a0 + 2 * a0 * i / n; rim.push([...at(a, 1.0, h - 0.06), 0.085]); }
  const list = [limb(rim, n)];
  // the laurel of the rim: leaves in five rows running from the front to both ends
  for (let i = 0; i < 46; i++) for (const d of [1, -1]) for (let k = 0; k < 5; k++) {
    const a = d * (i + (k % 2) * 0.5) / 46 * a0, e = (-70 + k * 50) * D, u = V.norm([Math.sin(a), 0, Math.cos(a) * squash]), out = V.add(V.mul(u, Math.cos(e)), [0, Math.sin(e), 0]), t = [Math.cos(a) * d, 0, -Math.sin(a) * d], dir = V.norm(V.mad(t, out, 0.3));
    list.push(ellipsoid(V.mad(at(a, 1.0, h - 0.06), out, 0.082), [0.026, 0.058, 0.014], M3.alongY(dir, out)));
  }
  for (const a of [0, 1.0, -1.0, 2.0, -2.0]) if (Math.abs(a) < a0) list.push(torus(at(a, 1.0, h - 0.06), 0.09, 0.022, M3.alongY([Math.cos(a), 0, -Math.sin(a)], [0, 1, 0])));
  if (relief) {
    // in the band: the spread eagle in front, swags from rosette to rosette round the sides
    const y = h - 0.66, sw = (x0, x1, y1, sag, rr) => limb(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = x0 + (x1 - x0) * t; return [...at(a, 0.955, y1 - sag * 4 * t * (1 - t)), rr * (0.6 + 1.6 * t * (1 - t))]; }), 24);
    for (const d of [1, -1]) {
      list.push(sw(0.62 * d, 1.32 * d, y - 0.16, 0.36, 0.05), sw(1.32 * d, 2.02 * d, y - 0.16, 0.36, 0.05));
      for (const a of [0.62, 1.32, 2.02]) if (a < a0) list.push(ellipsoid(at(a * d, 0.97, y - 0.14), [0.085, 0.085, 0.05], M3.rotY(a * d / D)), limb([[...at(a * d, 0.965, y - 0.2), 0.03], [...at(a * d + 0.03, 0.965, y - 0.42), 0.04], [...at(a * d - 0.02, 0.965, y - 0.62), 0.018]]));
      for (let i = 0; i < 4; i++) list.push(limb([[...at(0.97 * d + (i - 1.5) * 0.09, 0.955, y - 0.12 - 0.02 * i), 0.032], [...at(0.97 * d + (i - 1.5) * 0.12, 0.965, y - 0.28), 0.04]]));
    }
    list.push(wrapped(flatten(eagle(eagleS), 0.75), r * 0.95, y - eagleS * 1.06, squash));
  }
  // the flutes of the lower drum
  const cuts = [];
  for (let i = -9; i <= 9; i++) { const a = i / 9 * a0 * 0.97; cuts.push([cone(at(a, 1.0, y0 + 0.8), at(a, 0.98, y0 + 1.12), 0.05), 0.01]); }
  f = carve(f, cuts);
  return { field: union(0.01, add(f, list.map((l) => [l, 0.008]))), at, r, h, floor };
}

/**
 * The car of the Narva Gate: a cup with a garland rim and a lion's head in front, open behind, a sloping floor, side rails that end in
 * a scroll, two spoked wheels on the axle. Stands on y = 0, the front towards +z.
 */
export function biga({ floor = 1.5, rim = 2.75, r = 1.08, wheel = 0.95, track = 1.34 } = {}) {
  const cup = lathe([[1.12, r * 0.3], [1.18, r * 0.5], [1.32, r * 0.72], [1.55, r * 0.88], [1.6, r * 0.93], [1.68, r * 0.93], [1.72, r * 0.89], [2.05, r * 0.96], [rim - 0.24, r * 1.0], [rim - 0.2, r * 1.05], [rim - 0.12, r * 1.05], [rim - 0.08, r]], { squash: 0.92 });
  const well = lathe([[floor, r * 0.84], [rim + 0.4, r * 0.93]], { squash: 0.92 }), back = box([0, 2.4, -1.6], [3, 1.6, 1.42], 0.02);
  let f = carve(cup, [[well, 0.01], [back, 0.01]]);
  const at = (a, k, y) => [Math.sin(a) * r * k, y, Math.cos(a) * r * k * 0.92], list = [], rimA = 100 * D;
  // the floor slopes back from the cup, the sides stand on it
  const slope = M3.rotX(-10);
  list.push([box([0, floor - 0.13, -0.85], [r * 0.93, 0.06, 0.95], 0.02, slope), 0.02], [box([0, floor - 0.27, -1.72], [r * 0.95, 0.09, 0.07], 0.03, slope), 0.01]);
  for (const d of [1, -1]) {
    const x = r * 0.98 * d, side = (() => { // a panel between the floor and a hollow upper line
      const top = [[0.1, rim - 0.1], [-0.3, 2.5], [-0.7, 2.28], [-1.05, 2.36], [-1.3, 2.62], [-1.45, 2.4], [-1.62, 1.8], [-1.78, 1.3]], h = (z) => { for (let i = 0; i < top.length - 1; i++) if (z <= top[i][0] && z >= top[i + 1][0]) { const t = (top[i][0] - z) / (top[i][0] - top[i + 1][0]); return top[i][1] + (top[i + 1][1] - top[i][1]) * t * t * (3 - 2 * t); } return 0; };
      const g = (X, y, z) => Math.max(Math.abs(X - x) - 0.03, (y - h(z)) * 0.5, 1.15 - y + z * -0.12, z - 0.12, -1.8 - z) * 0.9; g.b = [x - 0.04, 1.1, -1.8, x + 0.04, rim + 0.05, 0.12]; g.slack = 0; return g; })();
    list.push([side, 0.006]);
    list.push([limb([[x, rim - 0.02, 0.1, 0.06], [x, 2.55, -0.3, 0.05], [x, 2.32, -0.7, 0.05], [x * 1.01, 2.44, -1.05, 0.055], [x * 1.02, 2.74, -1.28, 0.075], [x * 1.02, 2.84, -1.45, 0.09], [x * 1.02, 2.72, -1.6, 0.085], [x * 1.01, 2.45, -1.58, 0.065], [x, 1.95, -1.62, 0.055], [x, 1.45, -1.76, 0.055], [x, 1.15, -1.84, 0.05]], 90), 0.008]);
    // an acanthus on the panel
    for (let i = 0; i < 5; i++) list.push([limb([[x + 0.035 * d, 1.45, -0.62, 0.035], [x + 0.045 * d, 1.75 + 0.05 * i, -0.62 - (i - 2) * 0.1, 0.045], [x + 0.035 * d, 2.02 - 0.05 * Math.abs(i - 2), -0.62 - (i - 2) * 0.25, 0.016]]), 0.012]);
  }
  // garland round the rim: fruit and leaves bound with a ribbon
  const line = []; for (let i = 0; i <= 40; i++) line.push([...at(-rimA + 2 * rimA * i / 40, 1.01, rim), 0.085]);
  list.push([limb(line, 80), 0.01]);
  for (let i = 0; i < 40; i++) for (let k = 0; k < 6; k++) { const a = -rimA + 2 * rimA * (i + (k % 2) * 0.5) / 40, e = (-80 + k * 52) * D, u = V.norm(at(a, 1, 0)), out = V.add(V.mul(u, Math.cos(e)), [0, Math.sin(e), 0]), s = a > 0 ? 1 : -1, dir = V.norm(V.mad([Math.cos(a) * s, 0, -Math.sin(a) * s], out, 0.25)); list.push([hash(i, k) > 0.72 ? sphere(V.mad(at(a, 1.01, rim), out, 0.085), 0.034) : ellipsoid(V.mad(at(a, 1.01, rim), out, 0.085), [0.027, 0.058, 0.014], M3.alongY(dir, out)), 0.004]); }
  // swags under it, and the lion with a ring in his mouth
  for (const d of [1, -1]) list.push([limb(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = d * (0.3 + 1.15 * t); return [...at(a, 1.0, rim - 0.3 - 1.1 * t * (1 - t)), 0.025 + 0.12 * t * (1 - t)]; }), 30), 0.01], [ellipsoid(at(1.45 * d, 1.0, rim - 0.28), [0.08, 0.08, 0.08]), 0.01]);
  list.push([lion([0, rim - 0.52, r * 0.98], 1.15), 0.012]);
  // the end of the pole between the horses at it: a small lion's head
  list.push([limb([[0, 1.2, r * 0.3, 0.12], [0, 1.36, r * 0.95, 0.1], [0, 1.62, r * 1.62, 0.085]]), 0.03], [lion([0, 1.66, r * 1.66], 0.66), 0.03]);
  // axle and wheels
  list.push([cone([-track - 0.12, wheel, -0.62], [track + 0.12, wheel, -0.62], 0.085, 0.085), 0.02], [box([0, 1.12, -0.55], [0.55, 0.12, 0.45], 0.05), 0.03]);
  for (const d of [1, -1]) {
    list.push([spoked([track * d, wheel, -0.62], wheel, d), 0.01]);
  }
  f = add(f, list);
  return f;
}
/** A wheel in the plane across x: felloe, turned spokes, hub; `ornate` lays leaves round the felloe. */
export function spoked(c, wheel, d = 1, { n = 8, ornate = false, t = 0.065 } = {}) {
  const sp = [torus(c, wheel - 0.07, t, M3.rotZ(90)), torus(c, wheel - 0.18, 0.03, M3.rotZ(90)), ellipsoid(c, [0.2, 0.15, 0.15]), torus([c[0] + 0.1 * d, c[1], c[2]], 0.13, 0.03, M3.rotZ(90)), sphere([c[0] + 0.2 * d, c[1], c[2]], 0.06)];
  for (let i = 0; i < n; i++) { const a = i * 360 / n * D + 0.2, u = [0, Math.cos(a), Math.sin(a)], P = (q) => V.mad(c, u, q); sp.push(cone(P(0.1), P(0.4), 0.05, 0.036), sphere(P(0.42), 0.056), cone(P(0.42), P(wheel - 0.12), 0.034, 0.046)); }
  if (ornate) for (let i = 0; i < 40; i++) { const a = i * 9 * D, u = [0, Math.cos(a), Math.sin(a)], w = [0, -Math.sin(a), Math.cos(a)], q = V.mad(c, u, wheel - 0.07); sp.push(ellipsoid([q[0] + d * (t + 0.004), q[1], q[2]], [0.018, 0.05, 0.034], M3.alongY(V.norm(V.mad(w, u, i % 2 ? 0.45 : -0.45)), [1, 0, 0]))); }
  return union(0.012, ...sp);
}
/** A lion's mask with a ring, `s` = 1 for a head 0.5 m high; faces +z. */
export function lion(c, s = 1) {
  const P = (x, y, z) => V.add(c, V.mul([x, y, z], s)), E = (x, y, z, r, R) => ellipsoid(P(x, y, z), r.map((v) => v * s), R), list = [];
  // the mane: rows of thick locks that lie round the face, each turned over at its end
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 15; i++) { const h = hash(i, ring, 5), a = (i + ring * 0.5 + 0.3 * h) * 24 * D, r0 = 0.105 + 0.045 * ring, r1 = r0 + 0.085 + 0.02 * h, q = 0.13 - 0.055 * ring, g = 0.22 + 0.2 * h; list.push(limb([[...P(Math.sin(a) * r0, Math.cos(a) * r0, q), 0.026 * s], [...P(Math.sin(a + g * 0.5) * (r0 + r1) * 0.52, Math.cos(a + g * 0.5) * (r0 + r1) * 0.54, q - 0.01), 0.034 * s], [...P(Math.sin(a + g) * r1, Math.cos(a + g) * r1 * 1.05, q - 0.05), 0.026 * s], [...P(Math.sin(a + g * 1.5) * r1 * 0.98, Math.cos(a + g * 1.5) * r1 * 1.03, q - 0.075), 0.015 * s]])); }
  let f = union(0.03 * s, E(0, 0, 0.05, [0.17, 0.19, 0.13]), E(0, 0.04, 0.13, [0.1, 0.1, 0.08]), E(0, -0.05, 0.19, [0.07, 0.055, 0.075]), ...both((d) => E(0.04 * d, -0.07, 0.2, [0.045, 0.04, 0.05])));
  f = add(f, [[E(0, 0.0, 0.2, [0.03, 0.09, 0.05], M3.rotX(-20)), 0.02 * s], [E(0, -0.025, 0.26, [0.036, 0.022, 0.02]), 0.006 * s], ...both((d) => [E(0.05 * d, 0.06, 0.185, [0.04, 0.018, 0.026], M3.rotZ(-14 * d)), 0.01 * s]), ...both((d) => [E(0.115 * d, 0.13, 0.08, [0.034, 0.04, 0.025], M3.rotZ(-30 * d)), 0.01 * s])]);
  f = carve(f, [...both((d) => [E(0.05 * d, 0.028, 0.2, [0.024, 0.016, 0.02]), 0.006 * s]), [E(0, -0.115, 0.21, [0.05, 0.022, 0.06]), 0.008 * s]]);
  f = add(f, [...both((d) => [sphere(P(0.05 * d, 0.03, 0.185), 0.015 * s), 0.001]), [union(0.004, ...list), 0.02 * s], [torus(P(0, -0.21, 0.2), 0.09 * s, 0.018 * s, M3.rotX(82)), 0.004]]);
  return f;
}

/** A relief modelled flat on the plane z = 0 laid round a drum of radius `r` about the y axis, `y` up from its own zero. */
export function wrapped(f, r, y0 = 0, squash = 1) {
  const g = (x, y, z) => { z /= squash; const q = Math.hypot(x, z); return z < 0 && Math.abs(x) < 1e-9 ? 1 : f(Math.atan2(x, z) * r, y - y0, q - r) * 0.85; }, w = Math.max(-f.b[0], f.b[3]), a = Math.min(Math.PI, w / r), R = r + f.b[5];
  g.b = [-R * Math.sin(Math.min(a, Math.PI / 2)), f.b[1] + y0, (a > Math.PI / 2 ? R : r + f.b[2]) * Math.cos(a) * squash, R * Math.sin(Math.min(a, Math.PI / 2)), f.b[4] + y0, R * squash]; g.slack = f.slack || 0;
  return g;
}
/** The same thing with less depth, `k` of what it was. */
export function flatten(f, k) { const g = (x, y, z) => f(x, y, z / k) * k; g.b = [f.b[0], f.b[1], f.b[2] * k, f.b[3], f.b[4], f.b[5] * k]; g.slack = f.slack || 0; return g; }

/** A lyre in the plane z = 0, its foot on y = 0, `h` high. */
export function lyre(h = 0.6) {
  const k = h, L = (pts) => limb(pts.map(([x, y, z, r]) => [x * k, y * k, z * k, r * k])), list = [];
  list.push(box([0, 0.035 * k, 0], [0.2 * k, 0.035 * k, 0.1 * k], 0.012 * k), box([0, 0.085 * k, 0], [0.15 * k, 0.02 * k, 0.075 * k], 0.01 * k), ellipsoid([0, 0.22 * k, 0], [0.22 * k, 0.14 * k, 0.085 * k]));
  for (const d of [1, -1]) list.push(L([[0.17 * d, 0.24, 0, 0.05], [0.26 * d, 0.42, 0, 0.048], [0.23 * d, 0.6, 0, 0.038], [0.17 * d, 0.78, 0, 0.032], [0.2 * d, 0.93, 0, 0.034], [0.29 * d, 0.99, 0, 0.032], [0.33 * d, 0.92, 0, 0.026], [0.29 * d, 0.88, 0, 0.02]]));
  list.push(cone([-0.24 * k, 0.8 * k, 0], [0.24 * k, 0.8 * k, 0], 0.022 * k), ellipsoid([0, 0.86 * k, 0], [0.05 * k, 0.07 * k, 0.03 * k]));
  for (let i = -2; i <= 2; i++) list.push(cone([0.035 * i * k, 0.28 * k, 0.07 * k], [0.04 * i * k, 0.8 * k, 0.02 * k], 0.0105 * k, 0.0095 * k));
  return union(0.012 * k, ...list);
}
/** A small standing figure for a relief, `h` metres high: a Muse with something in her hands. `what`: lyre, globe, scroll, mask. */
export function reliefMuse(h = 0.8, what = 'lyre', d = 1) {
  const E = (x, y, z, r, R) => ellipsoid([x * d, y, z], r, R && M3.rotZ(R * d)), L = (p) => limb(p.map(([x, y, z, r]) => [x * d, y, z, r])), folds = [];
  for (let i = 0; i < 8; i++) { const x = -0.16 + i * 0.046; folds.push(L([[x * 0.55, 0.98, 0.09, 0.014], [x * 0.9 + 0.01, 0.6, 0.1, 0.022], [x * 1.15, 0.12, 0.09, 0.027]])); }
  const list = [union(0.03, E(0, 0.55, 0, [0.15, 0.5, 0.08]), E(0.0, 0.16, 0, [0.19, 0.17, 0.08]), E(0.06, 0.62, 0.05, [0.07, 0.3, 0.07], -4)), E(0, 1.22, 0.02, [0.14, 0.24, 0.085]), ...[1, -1].map((s) => E(0.062 * s, 1.3, 0.09, [0.05, 0.05, 0.045])), E(0.02, 1.66, 0.05, [0.085, 0.12, 0.08]), E(0.02, 1.71, 0.035, [0.1, 0.1, 0.075]), E(0.0, 1.5, 0.03, [0.05, 0.08, 0.045]), L([[-0.16, 1.4, 0.03, 0.045], [-0.26, 1.16, 0.06, 0.04], [-0.1, 1.08, 0.12, 0.032], [0.02, 1.12, 0.14, 0.034]])];
  const arm = (p) => list.push(L([[0.16, 1.4, 0.03, 0.045], ...p]));
  if (what === 'lyre') { arm([[0.24, 1.18, 0.06, 0.04], [0.2, 1.05, 0.13, 0.034]]); list.push(move(scale(flatten(lyre(0.55), 0.6), 1), null, [0.16 * d, 1.08, 0.11])); }
  if (what === 'globe') { arm([[0.3, 1.3, 0.05, 0.04], [0.4, 1.5, 0.08, 0.034]]); list.push(E(0.42, 1.6, 0.08, [0.095, 0.095, 0.07])); }
  if (what === 'scroll') { arm([[0.26, 1.16, 0.06, 0.04], [0.14, 1.02, 0.13, 0.034]]); list.push(L([[0.12, 0.9, 0.14, 0.03], [0.06, 1.2, 0.15, 0.03]])); }
  if (what === 'mask') { arm([[0.28, 1.2, 0.05, 0.04], [0.38, 1.36, 0.1, 0.034]]); list.push(E(0.4, 1.42, 0.11, [0.075, 0.1, 0.05])); }
  list.push(L([[0.12, 1.45, 0.08, 0.03], [0.0, 1.3, 0.12, 0.022], [-0.12, 1.1, 0.1, 0.022], [-0.18, 0.7, 0.08, 0.03], [-0.2, 0.3, 0.07, 0.022]]));
  return scale(union(0.012, ...list, ...folds), h / 1.8);
}
/** The car of Apollo: a half-round drum between two garlands with the Muses on it, a pole that ends in a lion's head, wheels with leaves on the felloes. */
export function currus({ r = 1.02, rim = 2.9, low = 1.12, floor = 2.0, wheel = 1.0, track = 1.36, axle = -0.35, tip = rim + 0.17 } = {}) {
  const wall = lathe([[low - 0.42, r * 0.7], [low - 0.36, r * 0.82], [low - 0.2, r * 0.86], [low - 0.12, r * 0.98], [low + 0.06, r * 0.98], [low + 0.12, r * 0.93], [rim - 0.3, r * 0.98], [rim - 0.27, r * 1.03], [rim - 0.2, r * 1.03], [rim - 0.17, r * 0.99], [rim, r * 1.0]]), well = lathe([[floor, r * 0.86], [rim + 0.4, r * 0.9]]), gate = box([0, 2.5, -r - 0.55], [r * 1.2, 2.4 - floor * 0.2, r * 0.9], 0.03);
  let f = carve(wall, [[well, 0.01], [gate, 0.02]]);
  const at = (a, k, y) => [Math.sin(a) * r * k, y, Math.cos(a) * r * k], list = [], A = 118 * D;
  const garland = (y, k, q, m) => { list.push([limb(Array.from({ length: 41 }, (_, i) => [...at(-A + 2 * A * i / 40, k, y), q]), 90), 0.01]); for (let i = 0; i < m; i++) for (const d of [1, -1]) for (let j = 0; j < 6; j++) { const a = d * (i + (j % 2) * 0.5) / m * A, e = (-90 + j * 50) * D, u = V.norm(at(a, 1, 0)), out = V.add(V.mul(u, Math.cos(e)), [0, Math.sin(e), 0]), dir = V.norm(V.mad([Math.cos(a) * d, 0, -Math.sin(a) * d], out, 0.34)); list.push([ellipsoid(V.mad(at(a, k, y), out, q * 0.98), [0.028, 0.062, 0.014], M3.alongY(dir, out)), 0.003]); } };
  garland(rim + 0.04, 1.0, 0.095, 24); garland(low - 0.02, 0.99, 0.085, 24);
  for (let i = 0; i < 52; i++) list.push([ellipsoid(at(-A + 2 * A * (i + 0.5) / 52, 1.03, rim - 0.235), [0.03, 0.026, 0.026]), 0.004]);
  for (const [a, w, d] of [[-0.42, 'lyre', -1], [0.36, 'globe', 1], [1.0, 'mask', 1], [-1.05, 'scroll', -1]]) list.push([turned(flatten(reliefMuse(1.24, w, d), 1.05), a, r * 0.945, low + 0.13), 0.012]);
  // the pole: out of the lower garland, bent up to the height of the rider's knees
  const P = [[0, low - 0.18, r * 0.9, 0.1], [0, low - 0.08, r * 1.2, 0.1], [0, low + 0.25, r * 1.52, 0.092], [0, low + 0.9, r * 1.72, 0.084], [0, tip - 0.19, r * 1.84, 0.08]];
  list.push([limb(P), 0.02], ...[1, 2].map((i) => [torus(P[i].slice(0, 3), 0.115, 0.03, M3.alongY(V.norm(V.sub(P[i + 1], P[i - 1])), [1, 0, 0])), 0.008]));
  for (let i = 0; i < 8; i++) { const a = i * 45 * D; list.push([limb([2, 3, 4].map((q) => [P[q][0] + Math.sin(a) * P[q][3], P[q][1], P[q][2] + Math.cos(a) * P[q][3], 0.022])), 0.004]); }
  list.push([lion([0, tip, r * 1.9], 0.78), 0.01], [torus([0, tip - 0.23, r * 1.845], 0.105, 0.028), 0.006]);
  list.push([cone([-track - 0.1, wheel, axle], [track + 0.1, wheel, axle], 0.085, 0.085), 0.02], ...[1, -1].map((d) => [spoked([track * d, wheel, axle], wheel, d, { ornate: true, t: 0.09 }), 0.01]));
  f = add(f, list);
  return f;
}
/** A flat relief set on a drum at the angle `a` (radians), not bent. */
export const turned = (f, a, r, y0) => move(f, M3.rotY(a / D), [Math.sin(a) * r, y0, Math.cos(a) * r]);

/** A spear along the y axis: leaf-shaped head, collar, shaft `len` long, its foot on y = 0. */
export function spear(len = 4.2, s = 1) {
  const y = len - 0.62 * s;
  return union(0.006, cone([0, 0.05, 0], [0, y, 0], 0.03 * s, 0.026 * s), cone([0, 0, 0], [0, 0.12, 0], 0.012 * s, 0.034 * s), sphere([0, y, 0], 0.055 * s), cone([0, y + 0.02, 0], [0, y + 0.18 * s, 0], 0.036 * s, 0.026 * s), intersect(ellipsoid([0, y + 0.32 * s, 0], [0.075 * s, 0.32 * s, 0.024 * s]), box([0, y + 0.4 * s, 0], [0.2 * s, 0.32 * s, 0.1], 0), 0.01));
}
void hash; void offset;
