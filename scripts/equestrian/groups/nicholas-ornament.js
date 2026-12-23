/**
 * The bronze ornament on the pedestal of Nicholas I in clay, one piece each: `nicholas-ornament:trophy` (the arms on the sides of
 * the marble drum: a coat of plate under a pointed helmet, a fan of banners, lances and axes, shields, guns and a drum heaped under
 * it), `nicholas-ornament:cartouche` (the open-work under the crown on the piers: two scrolls grown over with acanthus, laurel tied
 * below; the gilt cipher stands in its middle and is not part of it) and `nicholas-ornament:garland` (the thick swag of flowers,
 * fruit and leaves on the foot of the drum). Frame: x along the wall, y up from the lower edge, +z out of the wall; the model bends
 * them round its walls (nicholas-monument.js, `onWall`).
 */
import { ell, tube, loft, cone, add, mul, madd, cross, norm, mix, smooth, prng } from '../lib/clay.js';
import { cloth, body, strap, lockMesh, finishOf } from '../lib/dress.js';
import { part } from '../lib/soup.js';

export const cast = { cell: 0.0075, edge: 0.011 };
const TAU = Math.PI * 2;

/** A body turned round the axis `d` from `p`: `rows` = `[along, radius]`. */
function turned(p, d, rows, squash = 1, cap = 0.004) {
  const u0 = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], s = norm(cross(d, u0)), u = cross(s, d);
  return loft(rows.map(([t, r]) => ({ c: madd(p, d, t), u, s, rs: r, ru: r * squash })), { capA: cap, capB: cap });
}

/* ------------------------------------------------------------------------------------------------------ the arms */

const HUB = [0, 0.72, 0.03]; // where the lances cross behind the breast
/** `[degrees from plumb, how long, what stands on it]`, to either side. */
const POLES = [[7, 1.06, 'spear'], [13, 1.16, 'spear'], [19, 1.08, 'axe'], [25, 1.22, 'spear'], [30, 1.16, 'banner'], [37, 1.31, 'spear'], [43, 1.24, 'axe'], [49, 1.38, 'banner'], [56, 1.46, 'spear'], [62, 1.36, 'spear'], [69, 1.48, 'banner'], [75, 1.42, 'axe'], [81, 1.5, 'spear'], [89, 1.42, 'banner']];

function trophy(C) {
  /* the coat of plate: breast, waist, the skirt of its tail */
  C.add(loft([[0.2, 0.3, 0.16], [0.3, 0.27, 0.16], [0.42, 0.225, 0.145], [0.58, 0.235, 0.15], [0.78, 0.3, 0.18], [0.95, 0.31, 0.175], [1.06, 0.24, 0.13], [1.14, 0.13, 0.095]].map(([y, rs, ru]) => ({ c: [0, y, 0.13], u: [0, 0, 1], s: [1, 0, 0], rs, ru, n: 2.3 })), { capA: 0.01, capB: 0.02 }));
  // rows of scales, every other row shifted by half
  C.relief((x, y, z) => {
    if (z < 0.1) return 0;
    const v = (1.06 - y) / 0.062, r = Math.floor(v), t = v - r, u = Math.atan2(x, z - 0.1) * 5.2 + 0.5 * (r & 1), c = Math.abs(u - Math.round(u)) * 2, tip = 1 - 0.55 * c * c - t;
    return tip > 0 ? 0.004 + 0.016 * t * (1 - 0.35 * c * c) * smooth(0, 0.12, tip) : 0;
  }, [-0.36, 0.4, 0.08, 0.36, 1.06, 0.4], 0.02);
  for (const s of [-1, 1]) {
    C.bump([s * 0.13, 0.86, 0.3], [0.12, 0.09, 0.07], 0.022);
    // the shoulder pieces in three lames
    for (let i = 0; i < 3; i++) C.add(ell([s * (0.32 + 0.025 * i), 1.02 - 0.075 * i, 0.13], [0.125 - 0.008 * i, 0.075, 0.135 - 0.01 * i]), 0.004);
  }
  // the round mirror plate on the breast, small ones under it
  const plate = (x, y, z, r, k = 0.03) => { C.add(ell([x, y, z], [r, r, k]), 0.004); C.add(turned([x, y, z], [0, 0, 1], [[-0.02, r * 1.1], [0.012, r * 1.1]]), 0.006); C.cut(turned([x, y, z], [0, 0, 1], [[0.006, r * 0.93], [0.06, r * 0.93]]), 0.005); C.add(ell([x, y, z], [r * 0.86, r * 0.86, k * 0.9]), 0.004); C.add(ell([x, y, z + k * 0.7], [r * 0.25, r * 0.25, 0.02]), 0.004); };
  plate(0, 0.8, 0.305, 0.115);
  for (const s of [-1, 1]) plate(s * 0.15, 0.6, 0.262, 0.05, 0.02);
  plate(0, 0.56, 0.275, 0.055, 0.02);
  /* the pointed helmet, a hood of mail under it */
  C.add(loft([[1.1, 0.2], [1.17, 0.18], [1.25, 0.158], [1.31, 0.158]].map(([y, r]) => ({ c: [0, y, 0.13], u: [0, 0, 1], s: [1, 0, 0], rs: r, ru: r })), {}));
  C.cut(ell([0, 1.24, 0.3], [0.06, 0.045, 0.05]), 0.03);
  C.add(turned([0, 1.29, 0.13], [0, 1, 0], [[0, 0.17], [0.03, 0.176], [0.05, 0.168], [0.12, 0.155], [0.2, 0.115], [0.28, 0.06], [0.33, 0.03], [0.42, 0.019], [0.54, 0.012], [0.62, 0.006]]), 0.004);
  C.add(turned([0, 1.292, 0.13], [0, 1, 0], [[0, 0.178], [0.034, 0.178]]), 0.004);
  C.add(cone([0, 1.36, 0.27], [0, 1.2, 0.31], 0.012, 0.009), 0.004); // the nose bar
  /* the shields leaning at its foot */
  const shield = (c, n, rx, ry, spokes) => {
    const X = norm(cross([0, 1, 0], n)), Y = cross(n, X);
    C.add(ell(c, [rx, ry, 0.05], [X, Y, n]), 0.004);
    const rim = [];
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; rim.push(add(c, add(mul(X, Math.cos(a) * rx * 0.97), mul(Y, Math.sin(a) * ry * 0.97)))); }
    C.add(tube(rim, 0.02, { sub: 1 }), 0.005);
    C.add(ell(madd(c, n, 0.05), [0.06, 0.06, 0.04], [X, Y, n]), 0.006);
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU, d = add(mul(X, Math.cos(a) * rx), mul(Y, Math.sin(a) * ry)); C.add(cone(add(madd(c, n, 0.048), mul(d, 0.2)), add(madd(c, n, 0.022), mul(d, 0.78)), 0.014, 0.022), 0.006); }
  };
  shield([0.62, 0.42, 0.13], norm([0.18, 0.18, 1]), 0.31, 0.31, 8);
  shield([-0.6, 0.4, 0.12], norm([-0.2, 0.16, 1]), 0.23, 0.35, 0);
  /* guns, a drum, balls */
  for (const [s, y, ang] of [[1, 0.13, 7], [-1, 0.12, 5], [1, 0.3, 17]]) {
    const d = norm([s * Math.cos((ang * Math.PI) / 180), Math.sin((ang * Math.PI) / 180), 0.06]);
    C.add(turned([s * 0.25, y, 0.13], d, [[0, 0.1], [0.12, 0.098], [0.16, 0.108], [0.2, 0.09], [0.55, 0.08], [0.58, 0.09], [0.62, 0.078], [0.92, 0.066], [0.98, 0.07], [1.03, 0.09], [1.06, 0.088]]), 0.004);
    const e = madd([s * 0.25, y, 0.13], d, 1.07);
    C.cut(cone(madd(e, d, -0.06), madd(e, d, 0.04), 0.045), 0.004);
  }
  C.add(turned([-0.42, 0.15, 0.24], norm([-0.5, 0.12, 1]), [[-0.12, 0.13], [0.12, 0.13]], 1, 0.02), 0.004);
  for (const t of [-0.12, 0.12]) C.add(turned(madd([-0.42, 0.15, 0.24], norm([-0.5, 0.12, 1]), t), norm([-0.5, 0.12, 1]), [[-0.018, 0.146], [0.018, 0.146]]), 0.004);
  for (const [x, y, z] of [[0.0, 0.075, 0.27], [0.15, 0.07, 0.25], [0.075, 0.18, 0.24], [0.3, 0.065, 0.28]]) C.add(ell([x, y, z], [0.078, 0.078, 0.078]), 0.003);
  return {};
}

function dressTrophy(g, F, C) {
  const rnd = prng(41);
  for (const s of [-1, 1]) POLES.forEach(([deg, l, what], i) => {
    const a = ((deg + (rnd() - 0.5) * 3) * Math.PI) / 180, d = norm([s * Math.sin(a), Math.cos(a), 0.02]), X = [d[1], -d[0], 0], z = 0.02 + 0.02 * (i % 3);
    const c = [HUB[0], HUB[1], HUB[2] + z], tip = madd(c, d, l);
    strap(g, F, null, [c, tip], 0.036, 0.018, { free: true, up: [0, 0, 1], n: 6 });
    if (what === 'spear') {
      body(g, F, [[-0.02, 0.022, 0.022], [0.02, 0.026, 0.024], [0.045, 0.018, 0.018], [0.1, 0.05, 0.018], [0.22, 0.003, 0.004]].map(([t, w, th]) => ring(madd(tip, d, t), X, [0, 0, 1], w, th, 8)), { k: 0.001 });
      body(g, F, [[-0.16, 0.024, 0.02], [-0.12, 0.05, 0.04], [-0.04, 0.03, 0.026]].map(([t, w, th]) => ring(madd(tip, d, t), X, [0, 0, 1], w, th, 8)), { k: 0.002 });
    } else if (what === 'axe') {
      const at = (t, x) => madd(madd(tip, d, t), X, s * x);
      body(g, F, [[0.02, -0.12, 0.05], [0.09, -0.1, 0.1], [0.17, -0.09, 0.13], [0.21, -0.1, 0.15]].map(([x, lo, hi], k) => [at(lo, x), at(lo, x).map((v, q) => v + (q === 2 ? 0.02 - 0.004 * k : 0)), at(hi, x).map((v, q) => v + (q === 2 ? 0.02 - 0.004 * k : 0)), at(hi, x)]), { k: 0.001 });
      body(g, F, [[0, 0.02, 0.02], [0.05, 0.028, 0.016], [0.15, 0.003, 0.004]].map(([t, w, th]) => ring(madd(tip, d, t), X, [0, 0, 1], w, th, 8)), { k: 0.001 });
    } else {
      // a banner bunched along its pole: the folds fan out from the finial and fall towards the shields
      const from = 0.5, G = [];
      for (let v = 0; v <= 4; v++) {
        const e = v / 4, p = madd(c, d, l * mix(0.97, from, e)), dn = norm([s * mix(0.42, 0.05, e) * Math.sin(a) + s * 0.1, -1 + 0.2 * e, 0]), ln = mix(0.62, 0.34, e) * (0.75 + 0.35 * Math.sin(a));
        G.push([0, 0.3, 0.65, 1].map((q) => add(madd(p, dn, ln * q), [s * 0.03 * Math.sin(q * 4 + v), 0, 0.035 + 0.075 * Math.sin(q * 2.4)])));
      }
      cloth(g, F, null, G, { n: 7, depth: 0.052, th: 0.011, back: [HUB[0], HUB[1], -2], seed: 50 + i * 3 + s, top: 0.55, wander: 0.8, born: 0.2, lean: 0.9, soft: 0.8, roll: 1.8 });
      body(g, F, [[-0.02, 0.024, 0.022], [0.03, 0.05, 0.02], [0.07, 0.026, 0.02], [0.12, 0.04, 0.016], [0.2, 0.003, 0.004]].map(([t, w, th]) => ring(madd(tip, d, t), X, [0, 0, 1], w, th, 8)), { k: 0.001 });
    }
  });
  // the lappets of its skirt
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) / 9) * 2.8, x = Math.sin(a), z = Math.cos(a), p = [x * 0.28, 0.3, 0.13 + z * 0.16], N = norm([x, 0, z]);
    lockMesh(g, F, [p, madd([p[0], 0.2, p[2]], N, 0.03), madd([p[0], 0.07, p[2]], N, 0.055)], 0.042, 0.016, { up: N, ridges: 1, cut: 0.3, root: 0.95, full: 0.7, tip: 0.8 });
  }
  strap(g, F, C, [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((a) => [Math.sin(a) * 0.24, 0.47, 0.13 + Math.cos(a) * 0.16]), 0.05, 0.014, { groove: true, n: 24 });
  // a sabre and branches of oak and laurel along the foot
  lockMesh(g, F, [[0.9, 0.62, 0.1], [0.72, 0.34, 0.2], [0.5, 0.12, 0.24], [0.26, 0.0, 0.2]], 0.034, 0.018, { up: [0, 0, 1], ridges: 1, root: 0.7, full: 0.5, tip: 0.2 });
  for (const s of [-1, 1]) {
    const stem = (t) => [s * mix(0.1, 1.42, t), 0.03 + 0.16 * t * t, 0.2 - 0.1 * t];
    part(g, 0.004, () => g.tube({ path: Array.from({ length: 9 }, (_, i) => stem(i / 8)), r: 0.018, segments: 14 }));
    for (let i = 0; i < 34; i++) {
      const t = (i + 0.4) / 34, d = norm([s * (0.9 + 0.3 * rnd()), [1, -0.55, 0.25][i % 3] * (0.8 + 0.4 * rnd()), 0.35]), p = stem(t);
      lockMesh(g, F, [madd(p, d, -0.015), madd(madd(p, d, 0.085), [0, 0, 1], 0.012), madd(p, d, 0.19)], 0.047, 0.013, { up: norm([0, 0.2, 1]), ridges: 2, cut: 0.5, root: 0.3, full: 0.45, tip: 0.05 });
    }
  }
}
const ring = (c, X, Z, w, th, n) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return add(c, add(mul(X, Math.cos(a) * w), mul(Z, Math.sin(a) * th))); });

/* ------------------------------------------------------------------------------------------------- the cartouche */

/** An acanthus leaf: five lobes about a rib, curling out of the wall. */
function leaf(g, F, p, d, l, w, o = {}) {
  const out = o.out || [0, 0, 1], S = norm(cross(d, out)), curl = o.curl === undefined ? 0.35 : o.curl;
  const lobe = (ang, ll, ww, s0) => {
    const a = norm(add(mul(d, Math.cos(ang)), mul(S, Math.sin(ang)))), c0 = madd(p, d, l * s0), q = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; q.push(madd(madd(c0, a, ll * (t - 0.12 * curl * t * t)), out, 0.012 + ll * curl * (Math.sin(t * 2.6) * 0.5 - 0.02))); }
    lockMesh(g, F, q, ww, 0.016, { up: out, ridges: 2, cut: 0.5, root: 0.5, full: 0.5, tip: 0.25 });
  };
  lobe(0, l, w * 0.24, 0);
  for (const s of [-1, 1]) for (const [ang, ll, ww, s0] of [[0.24, 0.62, 0.17, 0.3], [0.42, 0.62, 0.19, 0.14], [0.68, 0.56, 0.19, 0.06], [1.0, 0.46, 0.18, 0.02], [1.4, 0.34, 0.16, 0]]) lobe(s * ang, l * ll, w * ww, s0);
}

function cartouche(C) {
  /* the crown: a band, two swelling halves of ribs, the arch with its cross */
  const cy = 1.36;
  C.add(loft([[0, 0.17], [0.05, 0.175], [0.07, 0.165]].map(([y, r]) => ({ c: [0, cy + y, 0.06], u: [0, 0, 1], s: [1, 0, 0], rs: r, ru: r * 0.62 })), { capA: 0.004, capB: 0.004 }));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const a = mix(-0.6, 1.45, i / 4), k = Math.sin(a), z = Math.cos(a), P = [[0.075, 0.9], [0.15, 1.2], [0.23, 1.12], [0.29, 0.7], [0.31, 0.3]].map(([y, r]) => [s * (0.05 + 0.13 * r * Math.max(0.05, 0.35 + 0.65 * k)), cy + y, 0.06 + 0.105 * r * z]);
    C.add(tube(P, [0.036, 0.046, 0.044, 0.034, 0.02], { sub: 2 }), 0.012);
  }
  C.add(tube([[0, cy + 0.07, 0.17], [0, cy + 0.2, 0.19], [0, cy + 0.32, 0.12], [0, cy + 0.35, 0.05]], [0.03, 0.02], { up: [0, 0, 1] }), 0.006);
  C.add(ell([0, cy + 0.375, 0.06], [0.04, 0.04, 0.04]), 0.004);
  C.add(cone([0, cy + 0.4, 0.06], [0, cy + 0.49, 0.06], 0.011), 0.003);
  C.add(cone([-0.036, cy + 0.45, 0.06], [0.036, cy + 0.45, 0.06], 0.011), 0.003);
  for (let i = 0; i <= 8; i++) { const a = mix(-1.4, 1.4, i / 8); C.add(ell([Math.sin(a) * 0.176, cy + 0.035, 0.06 + Math.cos(a) * 0.11], [0.018, 0.018, 0.018]), 0.003); }
  /* the frame: on either side a scroll rolled in above and another below, their stems bound together */
  const curl = (cx, y, r, a0, turns, s, dir) => { const P = []; for (let i = 0; i <= 20; i++) { const t = i / 20, a = a0 + dir * turns * TAU * t, q = r * (1 - 0.8 * t); P.push([s * (cx + Math.cos(a) * q), y + Math.sin(a) * q, 0.05 + 0.045 * t]); } return P; };
  for (const s of [-1, 1]) {
    const up = [[s * 0.1, 1.33, 0.05], [s * 0.22, 1.36, 0.05], [s * 0.35, 1.3, 0.05], ...curl(0.28, 1.14, 0.13, 0.5, 1.25, s, -1)];
    const lo = [[s * 0.39, 1.02, 0.05], [s * 0.43, 0.84, 0.05], [s * 0.42, 0.66, 0.05], [s * 0.37, 0.5, 0.05], ...curl(0.25, 0.42, 0.13, 0.4, 1.2, s, -1)];
    for (const P of [up, lo]) { C.add(tube(P, P.map((_, i) => [0.03 - 0.012 * (i / P.length), 0.034]), { up: [0, 0, 1] }), 0.004); C.cut(tube(P.map((p) => [p[0], p[1], p[2] + 0.034]), P.map((_, i) => 0.011 - 0.004 * (i / P.length)), {}), 0.004); }
    for (const [x, y] of [[0.29, 1.13], [0.26, 0.41]]) C.add(ell([s * x, y, 0.1], [0.032, 0.032, 0.026]), 0.004);
    C.add(cone([s * 0.38, 1.04, 0.075], [s * 0.42, 0.97, 0.075], 0.045), 0.006); // the band that ties them
  }
  return {};
}

function dressCartouche(g, F, C) {
  for (const s of [-1, 1]) {
    leaf(g, F, [s * 0.38, 0.99, 0.07], norm([s * 0.1, 1, 0]), 0.42, 0.26);
    leaf(g, F, [s * 0.42, 0.96, 0.07], norm([s * -0.04, -1, 0]), 0.42, 0.26);
    leaf(g, F, [s * 0.4, 0.62, 0.07], norm([s * -0.35, -0.8, 0]), 0.36, 0.24);
    leaf(g, F, [s * 0.4, 0.68, 0.06], norm([s * -0.75, 0.6, 0]), 0.29, 0.19);
    leaf(g, F, [s * 0.36, 0.94, 0.06], norm([s * -0.8, -0.25, 0]), 0.24, 0.16);
    leaf(g, F, [s * 0.16, 1.33, 0.08], norm([s * 0.12, -1, 0]), 0.24, 0.17);
    leaf(g, F, [s * 0.24, 1.36, 0.06], norm([s * 1, 0.3, 0]), 0.24, 0.17);
    leaf(g, F, [s * 0.2, 0.36, 0.08], norm([s * -0.6, 0.7, 0]), 0.2, 0.15);
    leaf(g, F, [s * 0.34, 0.36, 0.06], norm([s * 0.8, -0.35, 0]), 0.2, 0.15);
    // laurel from the knot below round the outside, and up inside the scrolls
    for (let i = 0; i < 26; i++) {
      const t = i / 25, p = [s * (0.05 + 0.4 * Math.sin(t * 1.75)), 0.12 + 0.42 * t * t, 0.07], d = norm([s * [0.95, 0.2, 0.7][i % 3], [0.1, 0.95, 0.6][i % 3], 0.2]);
      lockMesh(g, F, [p, madd(p, d, 0.07), madd(p, d, 0.15)], 0.036, 0.012, { up: [0, 0, 1], ridges: 2, root: 0.25, full: 0.45, tip: 0.05 });
    }
    // the ends of the ribbon
    const w = [[s * 0.03, 0.13, 0.1], [s * 0.14, 0.17, 0.14], [s * 0.24, 0.1, 0.09], [s * 0.33, 0.13, 0.12], [s * 0.42, 0.05, 0.07]], v = [[s * 0.02, 0.11, 0.1], [s * 0.09, 0.04, 0.12], [s * 0.17, 0.045, 0.08], [s * 0.24, -0.03, 0.09]];
    for (const P of [w, v]) lockMesh(g, F, P, 0.045, 0.014, { up: [0, 0.25, 1], ridges: 2, cut: 0.4, root: 0.4, full: 0.6, tip: 0.8 });
    // the loop of the bow
    lockMesh(g, F, [[0, 0.13, 0.11], [s * 0.08, 0.21, 0.15], [s * 0.17, 0.23, 0.13], [s * 0.13, 0.15, 0.13], [s * 0.02, 0.12, 0.12]], 0.036, 0.016, { up: [0, 0, 1], ridges: 1, cut: 0.4, root: 0.5, full: 0.6, tip: 0.5 });
  }
  part(g, 0.004, () => { g.push().at(0, 0.13, 0.13); g.lathe({ profile: [[0, -0.04], [0.035, -0.025], [0.04, 0.0], [0.035, 0.025], [0, 0.04]], segments: 24 }); g.pop(); });
}

/* --------------------------------------------------------------------------------------------------- the garland */

const LINE = (t) => [mix(-1.22, 1.22, t), 0.5 - 0.33 * 4 * t * (1 - t) + 0.04 * Math.sin(t * 9), 0.1];
function garland(C) {
  const P = Array.from({ length: 25 }, (_, i) => LINE(i / 24));
  C.add(tube(P, P.map((_, i) => 0.035 + 0.045 * Math.sin((i / 24) * Math.PI)), { sub: 1 }));
  const rnd = prng(7);
  // fruit: apples, grapes, pears
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26, r = 0.09 + 0.07 * Math.sin(Math.PI * t), a = (rnd() - 0.5) * 2.4, c = add(LINE(t), [0, Math.sin(a) * r, Math.cos(a) * r * 0.9]);
    if (i % 4 === 1) for (let k = 0; k < 11; k++) C.add(ell(add(c, [(rnd() - 0.5) * 0.11, (rnd() - 0.62) * 0.13, (rnd() - 0.2) * 0.05]), [0.024, 0.024, 0.024]), 0.002);
    else if (i % 4 === 3) { C.add(ell(c, [0.055, 0.052, 0.052]), 0.003); C.cut(ell(madd(c, norm([0, -0.3, 1]), 0.056), [0.012, 0.012, 0.01]), 0.006); }
  }
  for (const s of [-1, 1]) C.add(ell([s * 1.24, 0.52, 0.09], [0.07, 0.075, 0.07]), 0.004);
  return {};
}
function dressGarland(g, F) {
  const rnd = prng(23);
  const rose = (c, N, r) => {
    const X = norm(cross([0.2, 1, 0.1], N)), Y = cross(N, X);
    for (const [q, n, l, tilt] of [[0.18, 3, 0.5, 1.2], [0.42, 5, 0.62, 0.75], [0.68, 6, 0.7, 0.3]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + q * 5, d = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))), p = madd(madd(c, d, r * q * 0.45), N, r * 0.25);
      lockMesh(g, F, [p, madd(madd(p, d, r * l * 0.5), N, r * 0.35 * tilt + r * 0.1), madd(madd(p, d, r * l), N, r * 0.35 * tilt - r * 0.06)], r * 0.42, r * 0.11, { up: norm(madd(N, d, -0.5 * tilt)), ridges: 1, cut: 0.3, root: 0.5, full: 0.65, tip: 0.6 });
    }
  };
  for (let i = 0; i < 23; i++) {
    const t = (i + 0.5) / 23, r = 0.1 + 0.075 * Math.sin(Math.PI * t), a = ((i * 2) % 5) / 5 * 2.2 - 1.0, N = norm([(rnd() - 0.5) * 0.5, Math.sin(a) * 0.8, 1]);
    rose(add(LINE(t), [0, Math.sin(a) * r * 0.8, r * 0.75]), N, 0.075 + 0.035 * Math.sin(Math.PI * t) + 0.012 * (i % 3));
  }
  for (let i = 0; i < 210; i++) {
    const t = (i + rnd()) / 210, r = 0.085 + 0.08 * Math.sin(Math.PI * t), a = (rnd() - 0.5) * 3.4, c = add(LINE(t), [0, Math.sin(a) * r * 0.9, Math.max(0, Math.cos(a)) * r * 0.75]);
    const d = norm([(rnd() - 0.5) * 1.6, Math.sin(a) * 1.3, 0.5 * rnd()]), l = 0.15 + 0.08 * rnd();
    lockMesh(g, F, [madd(c, d, -0.02), madd(madd(c, d, l * 0.5), [0, 0, 1], 0.025), madd(c, d, l)], 0.05 + 0.014 * rnd(), 0.014, { up: norm([d[0] * 0.2, Math.sin(a) * 0.6, 1]), ridges: 2, cut: 0.5, root: 0.3, full: 0.5, tip: 0.1 });
  }
  // knots at the ends, their ribbons fluttering over the band and down
  for (const s of [-1, 1]) {
    for (const P of [[[1.2, 0.5, 0.1], [1.02, 0.6, 0.14], [0.84, 0.56, 0.1], [0.66, 0.63, 0.12], [0.5, 0.58, 0.05]], [[1.24, 0.5, 0.1], [1.33, 0.36, 0.13], [1.26, 0.22, 0.08], [1.35, 0.09, 0.1], [1.29, -0.02, 0.04]], [[1.22, 0.5, 0.12], [1.15, 0.36, 0.14], [1.2, 0.24, 0.1], [1.13, 0.13, 0.1]]])
      lockMesh(g, F, P.map(([x, y, z]) => [s * x, y, z]), 0.055, 0.016, { up: [0, 0.2, 1], ridges: 2, cut: 0.4, root: 0.5, full: 0.7, tip: 0.8 });
    for (const q of [-1, 1]) lockMesh(g, F, [[s * 1.24, 0.52, 0.14], [s * (1.24 + q * 0.09), 0.62, 0.17], [s * (1.24 + q * 0.15), 0.6, 0.14], [s * (1.24 + q * 0.07), 0.53, 0.14]], 0.04, 0.016, { up: [0, 0, 1], ridges: 1, cut: 0.3, root: 0.5, full: 0.6, tip: 0.5 });
  }
}

const PIECES = { trophy: [trophy, dressTrophy], cartouche: [cartouche, dressCartouche], garland: [garland, dressGarland] };
export function model(C, { piece }) {
  if (!PIECES[piece]) throw new Error(`which piece? ${Object.keys(PIECES).join(', ')}`);
  return { ...PIECES[piece][0](C), C, piece };
}
export function trim(g, { C, piece }) { PIECES[piece][1](g, finishOf(g, 5), C); }
