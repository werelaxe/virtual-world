/**
 * What stands round the monument to Catherine II: the ring of granite bollards with its chain of beads, the low hoop fence of the
 * flower bed, and the four candelabra of the garden, each with one hexagonal lantern above three.
 */
const D = Math.PI / 180;

/** The ring of the map: thirty bollards on a radius of 9.4 m (12 degrees apart on the photographs), the first 6 degrees off the front. */
export const CHAIN = { r: 9.3, n: 30, from: 6 };
/** The hoop fence of the bed: 42 palmettes on a rail. */
export const HOOP = { r: 11.72, n: 42 };
/** The candelabra stand where the map has its lamps, in the frame of the monument. */
export const LAMPS = [[-13.77, 13.16], [-13.34, -14.92], [14.07, 14.31], [14.99, -14.55]];
/** Lanterns of a candelabrum: [x, y (bottom of the glass), z]. */
export const LANTERN = { top: [0, 5.86, 0], ring: 0.72, y: 4.98, h: 0.62, light: 0.33 };

export function lanterns(p, turn) {
  return [[0, LANTERN.top[1], 0], ...[0, 120, 240].map((a) => [Math.sin((a + turn) * D) * LANTERN.ring, LANTERN.y, Math.cos((a + turn) * D) * LANTERN.ring])].map(([x, y, z]) => [p[0] + x, y, p[1] + z]);
}
/** One lantern of the lower three looks away from the monument. */
export const turnOf = (p) => Math.atan2(p[0], p[1]) / D + 180;

export function chain(g, M) {
  const { r, n, from } = CHAIN;
  if (g.far) return;
  const post = g.part((q) => {
    q.mat(M.grey);
    q.box({ w: 0.37, h: 0.17, d: 0.3, y: 0.05, z: 0 });
    // the shaft ends in a round arch, seen from both sides
    const pts = [[-0.155, 0.2], [0.155, 0.2]], k = q.near ? 7 : 4; for (let i = 0; i <= k; i++) pts.push([0.155 * Math.cos((i / k) * Math.PI), 0.34 + 0.13 * Math.sin((i / k) * Math.PI)]);
    q.extrude({ pts, z0: -0.125, z1: 0.125 });
    q.quad([-0.185, 0.22, 0.15], [0.185, 0.22, 0.15], [0.155, 0.25, 0.125], [-0.155, 0.25, 0.125]);
    q.quad([0.185, 0.22, -0.15], [-0.185, 0.22, -0.15], [-0.155, 0.25, -0.125], [0.155, 0.25, -0.125]);
    if (q.near) { q.mat(M.iron); q.lathe({ profile: [[0.1, 0.44], [0.105, 0.475], [0.085, 0.505], [0.045, 0.53], [0.02, 0.555], [0, 0.565]], segments: 8 }); }
  });
  for (let i = 0; i < n; i++) g.push().rotY(from + (i * 360) / n).at(0, 0, r).stamp(post).pop();
  g.mat(M.iron);
  const bead = g.near ? g.part((q) => q.ball({ rx: 0.036, ry: 0.088, rz: 0.036, segments: 5, rings: 3 })) : 0;
  for (let i = 0; i < n; i++) {
    const at = (t) => { const a = (from + ((i + t) * 360) / n) * D; return [Math.sin(a) * r, 0.47 - 0.3 * (1 - (2 * t - 1) ** 2), Math.cos(a) * r]; };
    if (!g.near) { g.tube({ path: [at(0.06), at(0.25), at(0.5), at(0.75), at(0.94)], r: 0.026, segments: 3 }); continue; }
    for (let k = 0; k < 11; k++) { const a = at(0.085 + (0.83 * k) / 11), b = at(0.085 + (0.83 * (k + 1)) / 11); g.push().at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).aim(b[0] - a[0], b[1] - a[1], b[2] - a[2]).stamp(bead).pop(); }
  }
}

export function hoops(g, M) {
  if (g.far) return;
  const { r, n } = HOOP, seg = g.seg(84, 42);
  g.mat(M.grey);
  g.lathe({ profile: [[12.06, 0], [12.06, 0.055], [11.92, 0.055], [11.92, 0]], segments: seg, crease: 20 });
  g.mat(M.iron);
  const at = (a, y) => [Math.sin(a * D) * r, y, Math.cos(a * D) * r];
  g.tube({ path: Array.from({ length: n }, (_, i) => at((i * 360) / n, 0.1)), r: 0.009, segments: g.near ? 4 : 3, closed: true });
  if (!g.near) return;
  const pal = g.part((q) => {
    q.lathe({ profile: [[0.01, 0], [0.01, 0.13]], segments: 4 });
    for (const [a, l] of [[0, 0.1], [36, 0.09], [-36, 0.09], [76, 0.075], [-76, 0.075]]) { q.push().at(0, 0.115, 0).rotZ(-a); q.face([[-0.006, 0, 0.004], [0.006, 0, 0.004], [0.017, l * 0.7, 0.004], [0, l, 0.004], [-0.017, l * 0.7, 0.004]]); q.face([[0.006, 0, -0.004], [-0.006, 0, -0.004], [-0.017, l * 0.7, -0.004], [0, l, -0.004], [0.017, l * 0.7, -0.004]]); q.pop(); }
  });
  for (let i = 0; i < n; i++) g.push().rotY((i * 360) / n).at(0, 0, r).stamp(pal).pop();
}

/** A hexagonal lantern that widens upwards, under a glazed roof with a cresting; origin at the foot of its cup. */
function lantern(q, M) {
  const y0 = 0.17, h = LANTERN.h, a = 0.235, b = 0.33, hex = (r, y) => Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * 2 * Math.PI) * r, y, Math.cos((i / 6) * 2 * Math.PI) * r]);
  q.mat(M.iron);
  if (q.far) { q.mat(M.glass); q.lathe({ profile: [[a, y0], [b, y0 + h]], segments: 4 }); q.mat(M.iron); q.lathe({ profile: [[b + 0.03, y0 + h], [0.05, y0 + h + 0.36], [0, y0 + h + 0.5]], segments: 4 }); return; }
  q.lathe({ profile: q.near ? [[0.05, -0.06], [0.1, 0.0], [0.09, 0.05], [0.2, 0.11], [a + 0.035, 0.14], [a + 0.035, y0], [a - 0.02, y0 + 0.02]] : [[0.05, -0.06], [0.09, 0.05], [a + 0.035, 0.15], [a, y0]], segments: q.near ? 12 : 6, crease: 20 });
  q.lathe({ profile: q.near ? [[b + 0.01, y0 + h - 0.01], [b + 0.05, y0 + h + 0.01], [b + 0.05, y0 + h + 0.12], [b + 0.075, y0 + h + 0.15], [b, y0 + h + 0.155]] : [[b + 0.01, y0 + h - 0.01], [b + 0.065, y0 + h + 0.13], [b, y0 + h + 0.155]], sides: 6, start: 0, crease: 20 });
  const lo = hex(a, y0), hi = hex(b, y0 + h), rf = hex(b - 0.01, y0 + h + 0.15), tp = hex(0.075, y0 + h + 0.41);
  if (q.near) for (let i = 0; i < 6; i++) { q.capsule(lo[i], hi[i], 0.02, 0.02, { segments: 4, caps: false }); q.capsule(rf[i], tp[i], 0.012, 0.012, { segments: 3, caps: false }); const j = (i + 1) % 6, m = hi[i].map((v, k) => (v + hi[j][k]) / 2); q.capsule([hi[i][0] * 1.13, y0 + h + 0.13, hi[i][2] * 1.13], [hi[i][0] * 1.17, y0 + h + 0.27, hi[i][2] * 1.17], 0.026, 0.005, { segments: 4, caps: false }); q.capsule([m[0] * 1.13, y0 + h + 0.14, m[2] * 1.13], [m[0] * 1.16, y0 + h + 0.22, m[2] * 1.16], 0.03, 0.005, { segments: 4, caps: false }); }
  q.lathe({ profile: q.near ? [[0.09, y0 + h + 0.4], [0.11, y0 + h + 0.43], [0.06, y0 + h + 0.46], [0.1, y0 + h + 0.5], [0.05, y0 + h + 0.54], [0.03, y0 + h + 0.6], [0, y0 + h + 0.61]] : [[0.1, y0 + h + 0.4], [0.08, y0 + h + 0.52], [0, y0 + h + 0.61]], segments: q.near ? 8 : 4 });
  q.mat(M.glass);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; q.quad(lo[i], lo[j], hi[j], hi[i]); q.quad(rf[i], rf[j], tp[j], tp[i]); }
}

/** A candelabrum at the origin; `turn`: where the first of the three lower lanterns looks. */
export function candelabrum(g, M, turn) {
  const s = g.seg(16, 8, 5);
  if (g.far) {
    g.mat(M.redPolished).cyl({ r: 1.22, h: 0.45, segments: 6 });
    g.mat(M.iron);
    g.lathe({ profile: [[0.75, 0.45], [0.5, 1.6], [0.16, 2.5], [0.1, 5.5]], segments: 4 });
  } else {
    g.mat(M.redPolished);
    g.lathe({ profile: [[1.22, 0], [1.22, 0.42], [1.19, 0.45], [0.7, 0.46]], segments: g.seg(28, 14), crease: 25 });
    g.mat(M.dark);
    g.lathe({ profile: [[0.84, 0.45], [0.84, 0.66], [0.82, 0.69], [0.8, 0.78], [0.72, 0.86], [0.66, 0.88]], segments: g.seg(24, 12), crease: 25 });
    if (g.near) for (let i = 0; i < 4; i++) { g.push().rotY(turn + i * 90); g.box({ w: 0.46, h: 0.42, d: 0.2, y: 0.46, z: 0.76 }); g.pop(); }
    g.mat(M.iron);
    // the pedestal with festoons
    g.lathe({ profile: [[0.68, 0.87], [0.68, 0.94], [0.6, 0.99], [0.62, 1.05], [0.56, 1.12], [0.53, 1.5], [0.59, 1.54], [0.59, 1.6], [0.5, 1.63]], sides: 8, crease: 20 });
    if (g.near) for (let i = 0; i < 8; i++) {
      const a0 = i * 45 * D, a1 = (i + 1) * 45 * D, p = (a, y, r) => [Math.sin(a) * r, y, Math.cos(a) * r];
      g.garland(p(a0, 1.5, 0.585), p(a1, 1.5, 0.585), 0.13, 0.03);
      g.capsule(p(a0, 1.49, 0.59), p(a0, 1.25, 0.58), 0.04, 0.018, { segments: 5, rings: 1 });
      g.capsule(p(a0, 1.14, 0.57), p(a0, 0.98, 0.63), 0.026, 0.05, { segments: 5, rings: 1 });
    }
    // the foot of the post spreads like a skirt, then flutes, rings and a drum of leaves
    g.lathe({ profile: [[0.5, 1.63], [0.42, 1.69], [0.3, 1.78], [0.24, 1.9], [0.21, 2.2], [0.185, 2.68]], segments: g.near ? 24 : 8, lobes: g.near ? 12 : 0, lobeDepth: 0.06 });
    g.lathe({ profile: [[0.185, 2.68], [0.23, 2.71], [0.24, 2.76], [0.2, 2.8], [0.15, 2.84], [0.155, 3.16], [0.18, 3.18], [0.18, 3.22], [0.125, 3.26], [0.092, 4.42], [0.13, 4.44], [0.14, 4.49], [0.11, 4.53], [0.16, 4.66], [0.21, 4.79], [0.15, 4.83], [0.12, 4.92]], segments: s, crease: 26 });
    if (g.near) {
      for (let i = 0; i < 8; i++) { g.push().rotY(i * 45); g.ball({ rx: 0.035, ry: 0.11, rz: 0.02, y: 3.0, z: 0.155, segments: 5, rings: 4 }); g.ball({ rx: 0.045, ry: 0.1, rz: 0.03, y: 4.7, z: 0.165, segments: 5, rings: 4 }); g.pop(); }
    }
    // the stem to the top lantern
    g.lathe({ profile: [[0.12, 4.92], [0.1, 5.0], [0.16, 5.12], [0.21, 5.32], [0.2, 5.42], [0.12, 5.5], [0.09, 5.56], [0.12, 5.6], [0.07, 5.68], [0.07, 5.74]], segments: s, crease: 24 });
    // the three arms
    for (const a of [0, 120, 240]) {
      g.push().rotY(turn + a);
      const e = LANTERN.ring, y = LANTERN.y - 0.24;
      g.tube({ path: [[0, 4.72, 0.12], [0, 4.7, 0.3], [0, 4.67, 0.5], [0, 4.68, e - 0.04], [0, y + 0.13, e + 0.05], [0, y + 0.2, e]], r: g.near ? 0.032 : 0.036, segments: g.near ? 6 : 3 });
      if (g.near) { g.tube({ path: [[0, 4.58, 0.12], [0, 4.56, 0.26], [0, 4.62, 0.36], [0, 4.67, 0.34], [0, 4.64, 0.28]], r: 0.018, segments: 4 }); g.ball({ r: 0.052, y: 4.67, z: 0.42, segments: 7, rings: 5 }); g.ball({ r: 0.045, y: 4.67, z: e + 0.01, segments: 7, rings: 5 }); }
      g.pop();
    }
  }
  const part = g.part((q) => lantern(q, M));
  for (const [x, y, z] of lanterns([0, 0], turn)) g.push().at(x, y - 0.17, z).rotY(turn).stamp(part).pop();
}
