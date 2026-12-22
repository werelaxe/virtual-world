/**
 * The Manchurian guardian lions of Petrovskaya Embankment (Shi-Tsza, Jilin, about 1906), pressed in clay: nothing of
 * a real lion in them. An upright, bull-necked body with a breast like a barrel; a head like a box: a dome with leaf
 * ears laid back along it, eyes that bulge under cloud-shaped brows, a flat nose with round wings, a mouth like a
 * frog's, open to the ears, a row of flat teeth along its arch and the tongue standing up in front; behind the cheeks
 * three rows of hair rolled up like snails; a collar with a bell and tassels; the haunches, shoulders and back carved
 * in low relief (ribbons, scales); a tail like a flame that stands up behind and runs down over the edge of the plinth.
 * One has the right paw on a ball, the other the left paw on a cub. Measured on photographs (side view and three-
 * quarter view), in units of `u` = the height / 1.5.
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { TAU, DEG, add, sub, madd, mv, norm, cross, dot, mix, smooth } from '../../src/world/landmark/kit/beast/mesh.js';
import { headFrame } from './face.js';

/** The seat (`seat: 'guardian'`): upright, thick, the hind paws beside the forelegs. */
TRUNK.sitGuardian = {
  st: [
    [0.1, -0.4, 0.05, 0.05, 0.05], [0.15, -0.35, 0.2, 0.17, 0.15], [0.29, -0.27, 0.26, 0.21, 0.25], [0.46, -0.17, 0.262, 0.235, 0.27],
    [0.6, -0.06, 0.275, 0.25, 0.31], [0.72, 0.04, 0.29, 0.255, 0.35], [0.82, 0.12, 0.292, 0.255, 0.385], [0.91, 0.17, 0.28, 0.25, 0.38],
    [0.99, 0.19, 0.265, 0.245, 0.33], [1.07, 0.205, 0.25, 0.24, 0.29], [1.15, 0.23, 0.235, 0.22, 0.26],
  ],
  head: [0.3, 0.2], pitch: 0,
};
LEGS.sitGuardian = {
  F: [[0.15, 0.95, 0.1], [0.215, 0.78, 0.34], [0.22, 0.55, 0.23], [0.205, 0.22, 0.4], [0.205, 0.09, 0.43]],
  H: [[0.2, 0.32, -0.25], [0.335, 0.44, 0.04], [0.33, 0.11, -0.3], [0.335, 0.08, 0.02]],
  Fball: [[0.15, 0.95, 0.1], [0.225, 0.78, 0.36], [0.235, 0.57, 0.28], [0.225, 0.35, 0.5], [0.225, 0.32, 0.555]],
  ball: [0.225, 0.13, 0.6, 0.13],
};
TAIL.sitGuardian = TAIL.sit;
CROWN.sitGuardian = 1.5;

/** The mask. Head units as in face.js; returns the same key points as `lionFace`. */
export function guardianFace(C, H, f, o = {}) {
  const { hs, at, ax, r } = headFrame(H);
  const E = (x, y, z, rx, ry, rz, k, more) => C.ell(at(x, y, z), r(rx, ry, rz), { ax, k: k * hs, ...more });
  const L = (pts, st, k, more) => C.chain(pts.map((p) => at(...p)), st.map((q) => [q[0], ...q.slice(1).map((v) => v * hs)]), { k: k * hs, x: ax[0], ...more });
  const D = (p, q, rad, a) => C.dent(at(...p), typeof rad === 'number' ? rad * hs : r(...rad), a * hs, { to: q ? at(...q) : undefined, ax });
  const two = (fn) => {
    fn(-1);
    fn(1);
  };
  // the skull: a dome, square at the temples; the block of the muzzle as wide as the cheeks
  E(0, 0.28, -0.2, 1.0, 0.82, 1.02, 0.2);
  E(0, 0.1, 0.35, 0.94, 0.72, 0.62, 0.25);
  C.box(at(0, -0.12, 0.78), r(0.72, 0.3, 0.52), { ax, k: 0.2 * hs, round: 0.24 * hs });
  two((s) => E(s * 0.68, -0.2, 0.35, 0.34, 0.5, 0.5, 0.2));
  // the lower jaw: a broad shovel that stands far down
  C.box(at(0, -1.0, 0.56), r(0.66, 0.2, 0.6), { ax, k: 0.12 * hs, round: 0.18 * hs });
  two((s) => L([[s * 0.72, -0.25, 0.3], [s * 0.76, -0.62, 0.4], [s * 0.66, -0.98, 0.42]], [[0, 0.24, 0.3], [1, 0.18, 0.24], [2, 0.18, 0.24]], 0.16));
  // the throat under the jaw
  E(0, -1.0, 0.0, 0.8, 0.5, 0.75, 0.2);

  // the mouth: an arch cut from side to side, higher in the middle
  L([[0, -0.6, 0.1], [0, -0.58, 0.6], [0, -0.55, 1.1], [0, -0.55, 1.9]], [[0, 0.45, 0.12], [1, 0.6, 0.25], [2, 0.6, 0.27, 0.25], [3, 0.6, 0.27, 0.25]], 0.06, { cut: true });
  two((s) => L([[s * 0.35, -0.62, 0.55], [s * 0.7, -0.6, 0.72], [s * 1.0, -0.58, 0.82]], [[0, 0.16, 0.2], [1, 0.2, 0.2], [2, 0.24, 0.22]], 0.05, { cut: true, x: ax[2] }));
  // the upper lip: a roll that follows the arch from one corner over the front to the other
  const lip = (y0, arch, w, zf, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    const c = Math.cos(a), fr = Math.sin(a) ** 0.55;
    return [Math.sign(c) * Math.abs(c) ** 0.7 * w, y0 + arch * fr, mix(0.42, zf, fr)];
  });
  L(lip(-0.42, 0.16, 0.8, 1.31), [[0, 0.05], [2, 0.085], [6, 0.095], [10, 0.085], [12, 0.05]], 0.07, { n: 2 });
  const arc = (y0, arch, w, zf, n) => {
    const p = lip(y0, arch, w, zf, 60), at0 = [0];
    for (let i = 1; i < p.length; i++) at0.push(at0[i - 1] + Math.hypot(...sub(p[i], p[i - 1])));
    return Array.from({ length: n }, (_, q) => {
      const l = (at0[60] * (q + 0.5)) / n;
      let i = 1;
      while (at0[i] < l) i++;
      const t = (l - at0[i - 1]) / (at0[i] - at0[i - 1]);
      return { p: lerp(p[i - 1], p[i], t), d: norm(sub(p[i], p[i - 1])) };
    });
  };
  // a wrinkle above the lip that runs round the muzzle
  L(lip(-0.24, 0.12, 0.84, 1.27).map((p) => [p[0], p[1] + 0.02, p[2]]), [[0, 0.02], [6, 0.03], [12, 0.02]], 0.03, { n: 2, cut: true });
  // the teeth: flat blocks along the arch, the fangs at the corners of the front
  const upper = arc(-0.47, 0.16, 0.72, 1.25, 19);
  upper.forEach(({ p, d }, i) => {
    if (i < 1 || i > 17) return;
    const X = mv(H.R, d), Z = norm(cross(X, ax[1]));
    const fangs = i === 6 || i === 12;
    C.box(at(p[0], p[1] - (fangs ? 0.09 : 0.03), p[2]), r(0.066, fangs ? 0.18 : 0.11, 0.05), { ax: [X, ax[1], Z], k: 0.01 * hs, round: 0.022 * hs });
  });
  // the lower lip and its teeth
  L(lip(-0.86, 0.0, 0.72, 1.12), [[0, 0.05], [6, 0.075], [12, 0.05]], 0.05, { n: 2 });
  arc(-0.8, 0, 0.64, 1.05, 15).forEach(({ p, d }, i) => {
    if (i < 1 || i > 13 || (i > 5 && i < 9)) return;
    C.box(at(...p), r(0.06, 0.09, 0.05), { ax: [mv(H.R, d), ax[1], norm(cross(mv(H.R, d), ax[1]))], k: 0.01 * hs, round: 0.022 * hs });
  });
  // the tongue: from the throat over the jaw, its tip curling up behind the lower teeth
  L([[0, -0.78, 0.3], [0, -0.78, 0.65], [0, -0.74, 0.92], [0, -0.58, 1.06], [0, -0.46, 1.03]], [[0, 0.3, 0.12], [1, 0.3, 0.1], [2, 0.25, 0.09], [3, 0.18, 0.075], [4, 0.09, 0.05]], 0.03);
  D([0, -0.68, 0.6], [0, -0.52, 1.12], [0.05, 0.08, 0.08], -0.03);

  // the nose: low and broad, the wings like two balls, the nostrils looking forward
  L([[0, 0.5, 0.86], [0, 0.26, 1.06], [0, 0.06, 1.28]], [[0, 0.16, 0.14], [1, 0.22, 0.16], [2, 0.3, 0.16]], 0.1);
  E(0, -0.02, 1.36, 0.24, 0.16, 0.16, 0.08);
  two((s) => {
    E(s * 0.29, -0.05, 1.29, 0.19, 0.17, 0.19, 0.05);
    E(s * 0.24, -0.08, 1.48, 0.085, 0.07, 0.12, 0.03, { cut: true });
    // the fold from the wing of the nose round the muzzle, and the wrinkles beside the bridge
    D([s * 0.5, 0.05, 1.18], [s * 0.82, -0.1, 0.7], [0.05, 0.05, 0.1], -0.045);
    for (let i = 0; i < 3; i++) D([s * 0.12, 0.22 + 0.13 * i, 1.24 - 0.14 * i], [s * 0.36, 0.17 + 0.13 * i, 1.12 - 0.14 * i], [0.05, 0.035, 0.08], -0.035);

    // the eye: a ball that stands out of the head, thick lids, a deep pupil
    const ex = 0.47, ey = 0.42, ez = 0.86, R = 0.215;
    E(s * (ex + 0.02), ey, ez + 0.16, 0.33, 0.27, 0.12, 0.1, { cut: true });
    E(s * ex, ey, ez, R, R, R, 0.02);
    const on = (rr, a, e) => {
      const al = a * DEG + 0.32, el = e * DEG;
      return [s * (ex + Math.sin(al) * Math.cos(el) * rr), ey + Math.sin(el) * rr, ez + Math.cos(al) * Math.cos(el) * rr];
    };
    E(...on(R * 1.03, -6, -4), 0.06, 0.06, 0.06, 0.015, { cut: true });
    const lid = (e, rad, a0, a1) => {
      const pts = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6, a = Math.sin(Math.PI * t) ** 0.8;
        pts.push(on(R + 0.02, mix(a0, a1, t), mix(-8, 14, t) + e * a));
      }
      L(pts, [[0, rad * 0.6], [3, rad], [6, rad * 0.6]], 0.04, { x: ax[2] });
    };
    lid(46, 0.055, -80, 84);
    lid(-44, 0.05, -80, 84);
    // the brow: a cloud, three rolls standing over the eye, a spiral at its outer end
    L([[s * 0.14, 0.7, 1.0], [s * 0.32, 0.84, 0.97], [s * 0.58, 0.84, 0.85], [s * 0.84, 0.68, 0.62]], [[0, 0.1, 0.1], [1, 0.13, 0.13], [2, 0.12, 0.12], [3, 0.09, 0.09]], 0.05);
    L([[s * 0.22, 0.98, 0.84], [s * 0.48, 1.03, 0.74], [s * 0.76, 0.9, 0.55], [s * 0.96, 0.66, 0.34]], [[0, 0.07, 0.07], [1, 0.1, 0.09], [2, 0.1, 0.09], [3, 0.05, 0.05]], 0.03);
    snail(C, at(s * 0.9, 0.52, 0.58), mv(H.R, norm([s * 0.75, 0.15, 0.65])), 0.19 * hs, 0.12 * hs, s, 1.6);
    // the leaf of the ear laid back along the dome, with its rib and its rolled edge
    const eA = [s * 0.66, 0.93, 0.42], eB = [s * 0.86, 0.92, -0.1], eC = [s * 0.84, 0.72, -0.78];
    const nrm = mv(H.R, norm([s * 0.8, 0.62, 0]));
    const cr = norm(cross(nrm, mv(H.R, norm(sub(eC, eA)))));
    L([eA, eB, eC], [[0, 0.1, 0.07], [0.6, 0.27, 0.1], [1.2, 0.25, 0.1], [2, 0.03, 0.05]], 0.03, { x: cr });
    const lift = (p, v) => [p[0] + s * 0.8 * v, p[1] + 0.62 * v, p[2]];
    L([lift(eA, 0.11), lift(eB, 0.12), lift(eC, 0.07)], [[0, 0.03, 0.03], [0.6, 0.15, 0.05], [1.2, 0.13, 0.05], [2, 0.01, 0.02]], 0.03, { x: cr, cut: true });
    L([lift(eA, 0.02), lift(eB, 0.075), lift(eC, 0.02)], [[0, 0.025], [1, 0.032], [2, 0.02]], 0.02, { x: cr });
    // the flame of hair at the corner of the mouth
    L([[s * 0.8, -0.5, 0.6], [s * 0.96, -0.46, 0.4], [s * 0.98, -0.24, 0.2], [s * 0.92, -0.16, 0.36]], [[0, 0.05], [1, 0.1, 0.08], [2, 0.09, 0.07], [3, 0.03]], 0.04, { strands: 2, sd: 0.02 * hs });
    // the swirl under the lower lip
    snail(C, at(s * 0.26, -1.06, 1.13), mv(H.R, norm([s * 0.2, -0.2, 1])), 0.17 * hs, 0.08 * hs, s, 1.7);
  });
  // the boss on the forehead between the clouds
  E(0, 0.72, 0.92, 0.14, 0.13, 0.14, 0.05);
  // the hair of the crown: flat waves combed back over the dome
  for (let i = -3; i <= 3; i++) D([i * 0.15, 1.0, 0.45], [i * 0.21, 0.98, -0.95], [0.035, 0.06, 0.05], -0.035);
  return {
    mouth: at(0, -0.6, 1.1),
    mouthSide: (s) => at(s * 0.8, -0.6, 0.5),
    nose: at(0, -0.02, 1.5),
    crown: at(0, 1.1, -0.15),
    brow: at(0, 0.8, 1.0),
    chin: at(0, -1.2, 1.0),
    region: { c: at(0, -0.1, 0.4), half: r(1.2, 1.4, 1.2), ax },
  };
}

/**
 * A lock rolled up like a snail: a cone `h` high on a disc of the radius `rad` that stands on the surface at `c`,
 * pointing along `n`; `hand` = which way it turns.
 */
export function snail(C, c, n, rad, h, hand = 1, turns = 2.3) {
  const X = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)), Y = cross(n, X);
  C.ell(c, [rad * 0.96, rad * 0.96, h * 0.75], { ax: [X, Y, n], k: rad * 0.12 });
  const m = Math.round(turns * 7);
  const tube = rad / (turns + 0.75) / 1.9;
  const pts = [], st = [];
  for (let i = 0; i <= m; i++) {
    const t = i / m, a = hand * t * turns * TAU + 0.6;
    const q = (rad - tube) * (1 - t) + tube * 0.25 * t;
    pts.push(madd(madd(madd(c, X, Math.cos(a) * q), Y, Math.sin(a) * q), n, h * (0.12 + 0.88 * t ** 0.8)));
    st.push([i, tube * mix(1.12, 0.95, t)]);
  }
  C.chain(pts, st, { k: rad * 0.05, n: 2, x: n });
}

/** The rows of snail curls behind the face, from ear to ear round the back of the neck. */
export function guardianMane(C, S, H, o = {}) {
  const u = S.u, hs = H.hs;
  const at = (x, y, z) => add(H.C, mv(H.R, [x * hs, y * hs, z * hs]));
  const ax = [mv(H.R, [1, 0, 0]), mv(H.R, [0, 1, 0]), mv(H.R, [0, 0, 1])];
  // the bed the curls sit on
  C.ell(at(0, -0.2, -0.45), [1.06 * hs, 1.05 * hs, 0.98 * hs], { ax, k: 0.08 * u });
  C.ell(at(0, -0.72, -0.35), [1.05 * hs, 0.75 * hs, 0.95 * hs], { ax, k: 0.08 * u });
  C.table = null;
  const curls = [];
  const rows = [[0.44, 48, 0.235], [0.04, 40, 0.25], [-0.38, 40, 0.255], [-0.8, 42, 0.25], [-1.2, 52, 0.22]];
  rows.forEach(([y, a0, rr], q) => {
    const n = 5 - (q > 3 ? 1 : 0);
    // from behind the cheek round the back: the angle is counted from the nose
    for (let i = 0; i <= 2 * n; i++) {
      const s = i <= n ? 1 : -1, t = i <= n ? i / n : (2 * n - i + 1) / n - 1 / n;
      if (i > n && t > 0.999) continue;
      const a = mix(a0 + (q % 2 ? 24 : 10), 180, Math.min(1, t)) * DEG * s;
      const p0 = at(Math.sin(a) * 1.15, y, Math.cos(a) * 1.15 - 0.42);
      const { p, n: nn } = C.onto(p0, u);
      curls.push([p, nn, rr * hs, s]);
    }
  });
  for (const [p, n, rad, s] of curls) snail(C, madd(p, n, -0.01 * u), n, rad, rad * 0.72, s, 2.4);
  // the nape: three flat locks under the curls
  C.table = null;
  void o;
}

/** A line of relief drawn on the skin: raised (`a` > 0) or cut, `w` wide; `pts` near the surface. */
export function relief(C, pts, w, a, u, more = {}) {
  const line = pts.map((p) => C.onto(p, u));
  return () => C.chain(line.map((q) => madd(q.p, q.n, a > 0 ? a - w * 0.45 : 0)), more.st ? more.st.map(([t, k]) => [t, w * k, w * (a > 0 ? 0.55 : 0.5) * k]) : [[0, w * 0.4, w * 0.4], [0.3 * (line.length - 1), w, w * 0.55], [line.length - 1, w * 0.25, w * 0.25]], { x: line.map((q, i) => norm(cross(q.n, sub(line[Math.min(line.length - 1, i + 1)].p, line[Math.max(0, i - 1)].p)))), k: 0.006 * u, cut: a < 0, n: 4 });
}

/** What the carver drew on the body: scales on the haunches, flames at the elbows, ribbons on the back, the collar. */
export function guardianDress(C, S, H, o = {}) {
  const u = S.u;
  const P = (x, y, z) => [x * u, y * u, z * u];
  C.table = null;
  const later = [];
  for (const s of [-1, 1]) {
    // scales on the thigh: a shield of round bosses
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      const a = P(s * 0.42, 0.29 + 0.062 * i + (j % 2) * 0.031, -0.17 + 0.06 * j);
      if (Math.hypot(i - 2, (j - 1.5) * 1.1) > 2.5) continue;
      const q = C.onto(a, u);
      later.push(() => C.ell(madd(q.p, q.n, -0.016 * u), 0.034 * u, { k: 0.006 * u }));
    }
    // the notched border of the haunch
    const rim = [];
    for (let i = 0; i <= 15; i++) {
      const a = mix(-112, 30, i / 15) * DEG;
      rim.push(C.onto(P(s * 0.4, 0.37 + 0.25 * Math.sin(a) * 1.02, -0.08 - 0.25 * Math.cos(a)), u));
    }
    rim.forEach((q, i) => {
      if (i) later.push(() => C.ell(madd(lerp(rim[i - 1].p, q.p, 0.5), q.n, -0.012 * u), 0.026 * u, { k: 0.008 * u }));
    });
    // flames: at the elbow, on the shoulder, on the flank and along the back: S-shaped ribbons with pointed ends
    const flame = (y, z, dir, len, w, bend, x = 0.34) => {
      const d = [0, Math.sin(dir * DEG), Math.cos(dir * DEG)], q = [0, d[2], -d[1]];
      const pts = Array.from({ length: 8 }, (_, i) => {
        const t = i / 7, a = bend * Math.sin(t * TAU * 0.85) * (0.4 + 0.6 * t);
        return P(s * x, y + d[1] * len * t + q[1] * a, z + d[2] * len * t + q[2] * a);
      });
      later.push(relief(C, pts, w * u, 0.013 * u, u, { st: [[0, 0.2], [1.6, 0.9], [3.2, 1], [5.4, 0.62], [7, 0.12]] }));
    };
    flame(0.72, 0.26, 200, 0.3, 0.042, 0.045);
    flame(0.65, 0.26, 188, 0.3, 0.04, 0.04);
    flame(0.585, 0.24, 176, 0.24, 0.036, 0.035);
    flame(0.98, 0.26, 192, 0.32, 0.04, -0.05);
    flame(0.88, 0.14, 205, 0.3, 0.038, 0.05);
    flame(0.8, -0.02, 212, 0.28, 0.036, -0.045, 0.3);
    flame(1.0, -0.06, 236, 0.32, 0.038, 0.045, 0.2);
    flame(0.9, -0.2, 240, 0.28, 0.036, -0.04, 0.12);
    flame(0.98, -0.12, 246, 0.3, 0.036, 0.04, 0.05);
    // a ball of muscle on the shoulder with a spiral
    const c = C.onto(P(s * 0.36, 0.76, 0.33), u);
    later.push(() => snail(C, madd(c.p, c.n, -0.012 * u), c.n, 0.07 * u, 0.02 * u, s, 1.8));
  }
  // the collar: a flat band round the neck, a cloth with a scalloped edge under it, the bell and two tassels
  const ring = (y, dz, n = 20) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU;
    return C.onto(P(Math.sin(a) * 0.42, y + dz * Math.cos(a), 0.2 + 0.42 * Math.cos(a)), u);
  });
  const band = ring(0.9, -0.07, 24);
  // the cloth under it: its edge runs in scallops
  const edge = Array.from({ length: 41 }, (_, i) => {
    const a = mix(-100, 100, i / 40) * DEG;
    return C.onto(P(Math.sin(a) * 0.4, 0.8 - 0.05 * Math.cos(a) - 0.035 * Math.abs(Math.sin((i / 40) * Math.PI * 5)), 0.18 + 0.42 * Math.cos(a)), u);
  });
  const b = C.onto(P(0, 0.75, 0.56), u), b2 = [-1, 1].map((s) => C.onto(P(s * 0.17, 0.75, 0.5), u));
  for (const fn of later) fn();
  C.chain(band.map((q) => madd(q.p, q.n, 0.002 * u)), [[0, 0.03 * u, 0.02 * u], [24, 0.03 * u, 0.02 * u]], { x: [0, 1, 0], k: 0.004 * u, n: 2 });
  C.chain(edge.map((q) => q.p), [[0, 0.014 * u, 0.012 * u], [40, 0.014 * u, 0.012 * u]], { x: [0, 1, 0], k: 0.006 * u, n: 2 });
  // the bell: a ball with its slit and a loop
  C.ell(madd(b.p, b.n, 0.03 * u), 0.06 * u, { k: 0.004 * u });
  C.chain([madd(b.p, b.n, 0.06 * u), madd(b.p, b.n, 0.1 * u)].map((p) => add(p, [0, -0.03 * u, 0])), [[0, 0.045 * u, 0.007 * u], [1, 0.045 * u, 0.007 * u]], { cut: true, k: 0.004 * u, n: 1 });
  C.chain([add(madd(b.p, b.n, 0.03 * u), [0, 0.05 * u, 0]), madd(add(b.p, [0, 0.11 * u, 0]), b.n, 0.02 * u)], [[0, 0.018 * u], [1, 0.022 * u]], { k: 0.01 * u, n: 1 });
  b2.forEach((q) => {
    const p = madd(q.p, q.n, 0.012 * u);
    C.chain([add(p, [0, 0.05 * u, 0]), p, add(p, [0, -0.09 * u, 0.0])], [[0, 0.024 * u, 0.02 * u], [1, 0.034 * u, 0.024 * u], [2, 0.044 * u, 0.026 * u]], { k: 0.006 * u, strands: 3, sd: 0.008 * u });
  });

  // the tail: a flame of locks from the edge of the plinth, some standing, some falling over the edge
  const root = P(0, 0.16, -0.46);
  C.ell(P(0, 0.26, -0.47), [0.13 * u, 0.22 * u, 0.1 * u], { k: 0.05 * u });
  const lock = (pts, w, t) => C.chain(pts.map((p) => P(...p)), [[0, w * 0.7 * u, t * 0.7 * u], [1, w * u, t * u], [2, w * 0.95 * u, t * u], [3, w * 0.3 * u, t * 0.4 * u]], { x: [1, 0, 0], k: 0.008 * u, strands: 2, sd: 0.02 * u, n: 9 });
  for (const s of [-1, 1]) {
    lock([[s * 0.1, 0.1, -0.46], [s * 0.24, 0.24, -0.45], [s * 0.26, 0.38, -0.44], [s * 0.17, 0.5, -0.4]], 0.075, 0.06);
    lock([[s * 0.04, 0.1, -0.5], [s * 0.15, 0.27, -0.54], [s * 0.17, 0.44, -0.53], [s * 0.08, 0.58, -0.46]], 0.085, 0.06);
    lock([[s * 0.09, 0.2, -0.52], [s * 0.19, 0.06, -0.56], [s * 0.2, -0.08, -0.54], [s * 0.13, -0.2, -0.51]], 0.08, 0.05);
    lock([[s * 0.03, 0.22, -0.55], [s * 0.1, 0.04, -0.61], [s * 0.12, -0.14, -0.58], [s * 0.05, -0.32, -0.52]], 0.08, 0.05);
  }
  lock([[0, 0.12, -0.52], [0.02, 0.32, -0.6], [-0.01, 0.5, -0.59], [0.03, 0.66, -0.48]], 0.09, 0.065);
  lock([[0, 0.26, -0.58], [-0.02, 0.06, -0.65], [0.02, -0.14, -0.62], [-0.02, -0.36, -0.54]], 0.08, 0.055);
  void root;
}

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The cub under the paw: on its back, the head outwards, biting at the paw. `c` = the middle of its belly, `r` = half its height. */
export function cub(C, c, r, yaw) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  // +z = towards its head, +y up, +x across
  const V = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
  const P = (x, y, z) => add(c, V(x * r, y * r, z * r));
  const ax = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  const E = (x, y, z, a, b, d, k, more) => C.ell(P(x, y, z), [a * r, b * r, d * r], { ax, k: k * r, ...more });
  C.chain([P(0, -0.35, -1.25), P(0, -0.25, -0.5), P(0, -0.2, 0.35), P(0, -0.1, 0.95)], [[0, 0.45 * r, 0.45 * r], [1, 0.66 * r, 0.62 * r], [2, 0.64 * r, 0.62 * r], [3, 0.45 * r, 0.45 * r]], { x: ax[0], k: 0.1 * r });
  // the head: a ball with a snub nose, the mouth open, round eyes, ears, curls behind
  E(0, 0.05, 1.42, 0.62, 0.58, 0.58, 0.15);
  E(0, -0.05, 1.86, 0.4, 0.34, 0.32, 0.15);
  E(0, 0.1, 2.12, 0.17, 0.1, 0.12, 0.06);
  C.chain([P(-0.6, -0.12, 1.75), P(0, -0.16, 2.22), P(0.6, -0.12, 1.75)], [[0, 0.05 * r], [1, 0.09 * r], [2, 0.05 * r]], { cut: true, k: 0.03 * r, x: ax[1] });
  for (const s of [-1, 1]) {
    E(s * 0.27, 0.3, 1.86, 0.13, 0.13, 0.13, 0.04);
    E(s * 0.27, 0.45, 1.82, 0.2, 0.09, 0.16, 0.05);
    E(s * 0.5, 0.5, 1.42, 0.16, 0.2, 0.1, 0.06);
    for (const [y, z] of [[0.3, 1.1], [-0.12, 1.15], [0.1, 0.8]]) snail(C, P(s * 0.56, y, z), V(s, 0.2, 0), 0.24 * r, 0.14 * r, s, 1.7);
    // the paws: the forelegs hold the great paw, the hind ones are drawn up
    C.chain([P(s * 0.45, 0.0, 0.7), P(s * 0.72, 0.35, 0.72), P(s * 0.62, 0.78, 0.6)], [[0, 0.24 * r], [1, 0.2 * r], [2, 0.19 * r]], { k: 0.08 * r });
    E(s * 0.58, 0.86, 0.56, 0.2, 0.16, 0.24, 0.05);
    C.chain([P(s * 0.45, -0.2, -0.95), P(s * 0.75, 0.3, -0.75), P(s * 0.7, 0.45, -1.15)], [[0, 0.32 * r], [1, 0.26 * r], [2, 0.18 * r]], { k: 0.08 * r });
    E(s * 0.7, 0.5, -1.28, 0.18, 0.2, 0.22, 0.05);
  }
}
