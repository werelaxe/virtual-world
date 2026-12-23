/**
 * The lion with the ball: the marble lions of the Loggia dei Lanzi (the "Medici lions") as St Petersburg cast and beat them in metal: the pair of
 * the Mikhailovsky Palace and of Yelagin Palace (cast iron, 1822-1824), the pair of the Palace Pier (beaten copper, 1832).
 *
 * Drawn over side photographs of the lions of the Mikhailovsky Palace. The unit is a square of that drawing, 0.121 m of the cast lion: `P(x, gx, gy)` is the
 * point at the column `gx`, the line `gy` of the grid, `x` squares from the middle plane; the soles stand on the line 11.75, the lion looks along -gx.
 * Worked with the left forepaw on the ball; the other one is turned over (`mirror`), with its own face.
 */
import { V, M3, sphere, ellipsoid, cone, tube, spline, plane, union, add, carve, intersect, move, scale, displace, noise3, hash, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { lay } from './hair.js';
import { face, ear } from './face.js';

export const GROUND = 11.75, P = (x, gx, gy) => [x, GROUND - gy, 10.6 - gx];
export const T = (p, n = 5, o) => tube(spline(p, (p.length - 1) * (n + 3)), o), E = (x, gx, gy, rx, rz, ry, tilt = 0) => ellipsoid(P(x, gx, gy), [rx, ry, rz], tilt ? M3.rotX(tilt) : null), C = (a, b, ra, rb) => cone(a, b, ra, rb);
const S = (x, gx, gy, r) => [...P(x, gx, gy), r];

/** A lion's paw: four toes with their knuckles, the dewclaw inside. `at` the middle of the wrist's foot, `yaw` deg, `s` size, `drape`: pitch of the toes, deg. */
export function paw(at, yaw, s = 1, pitch = 0, inner = 1) {
  const R = M3.mul(M3.rotY(yaw), M3.rotX(pitch)), q = (x, y, z) => V.add(at, M3.apply(R, [x * s, y * s, z * s])), parts = [];
  const f = union(0.25 * s, ellipsoid(q(0, 0.1, 0.05), [0.82 * s, 0.6 * s, 0.95 * s], R), ellipsoid(q(0, -0.12, 0.7), [0.88 * s, 0.42 * s, 0.7 * s], R));
  [-0.66, -0.23, 0.23, 0.66].forEach((x, i) => {
    const l = i === 1 || i === 2 ? 1 : 0.84, y = 0;
    parts.push([T([[...q(x * 0.75, 0.32 + y, 0.45), 0.24 * s], [...q(x, 0.3 + y, 1.0 * l), 0.3 * s], [...q(x * 1.06, 0.02, 1.46 * l), 0.3 * s], [...q(x * 1.06, -0.24, 1.62 * l), 0.2 * s]], 4), 0.09 * s]);
    parts.push([C(q(x * 1.06, -0.14, 1.74 * l), q(x * 1.06, -0.36, 1.93 * l), 0.1 * s, 0.03 * s), 0.05 * s]);
  });
  parts.push([ellipsoid(q(inner * 0.8, 0.12, 0.1), [0.2 * s, 0.26 * s, 0.34 * s], R), 0.1 * s]);
  const cuts = [-0.45, 0, 0.45].map((x) => [T([[...q(x * 0.8, 0.62, 0.55), 0.035 * s], [...q(x, 0.5, 1.05), 0.06 * s], [...q(x * 1.02, 0.1, 1.6), 0.05 * s], [...q(x * 1.02, -0.3, 1.7), 0.03 * s]], 5), 0.1 * s]);
  return carve(add(f, parts), cuts);
}

/**
 * @param {Object} o
 *   `mirror`, `turn` (deg, of the head towards the ball), `face` (options of face.js), `hair(p, n, F)`: how the mane grows, `lean` (how far the ribs show), `ball`: the column of the drawing the ball stands at, `beard` (0..1): the mane of the breast down to the elbows,
 *   `tail`: 'knot' (rolled up between the hind paws) or 'long' (the tip laid along the plinth), `high`: metres to the top of the mane
 */
export function medici(o = {}) {
  const { turn = 22, lean = 0.5, tail = 'knot', high = 1.37, ball = 3.15, beard = 0 } = o, U = ball - 3.15;
  /* ---- the body without the mane */
  let f = union(0.9,
    E(0, 9.2, 4.55, 1.75, 2.6, 2.35), E(0, 7.2, 4.9, 1.75, 1.7, 2.6), E(0, 11.6, 4.2, 1.5, 2.2, 1.95), E(0, 14.7, 3.75, 1.55, 1.9, 1.85), E(0, 5.4, 4.6, 1.5, 1.6, 2.2));
  const B = [];
  B.push([T([S(0, 8.6, 2.75, 0.5), S(0, 11, 2.7, 0.5), S(0, 13, 2.65, 0.52), S(0, 15, 2.4, 0.55), S(0, 16.4, 2.75, 0.5)]), 0.5]);
  // breast bone, belly
  B.push([T([S(0, 5.2, 6.4, 0.9), S(0, 7.4, 6.9, 1.0), S(0, 9.6, 6.3, 0.95), S(0, 11.6, 5.7, 0.85), S(0, 13.0, 5.4, 0.7)]), 0.7]);
  for (const s of [-1, 1]) {
    const L = s > 0;
    // the shoulder blade and the arm
    B.push([ellipsoid(P(s * 1.42, 6.9, 4.5), [0.62, 2.0, 1.15], M3.rotX(L ? 8 : 4)), 0.5]);
    B.push([ellipsoid(P(s * 1.62, 6.3, 5.6), [0.55, 1.15, 0.85], M3.rotX(10)), 0.4]);
    if (L) {
      // the lifted leg: the elbow under the ribs, the forearm nearly level, to the ball
      B.push([C(P(1.55, 6.9, 5.2), P(1.7, 6.9, 7.75), 1.12, 1.0), 0.6], [ellipsoid(P(1.72, 7.35, 7.1), [0.62, 1.25, 0.62], M3.rotX(-12)), 0.4]);
      B.push([T([S(1.7, 6.9 + U * 0.1, 7.9, 1.0), S(1.72, 5.7 + U * 0.4, 8.35, 0.98), S(1.66, 4.4 + U * 0.75, 9.05 - U * 0.06, 0.8), S(1.62, 3.3 + U, 9.4, 0.72), S(1.6, 2.5 + U, 9.55, 0.7)], 6), 0.4]);
      B.push([T([S(2.0, 6.5 + U * 0.2, 7.6, 0.45), S(2.1, 5.3 + U * 0.5, 8.3, 0.5), S(1.95, 4.0 + U * 0.8, 9.0, 0.36)]), 0.3], [T([S(1.3, 6.4 + U * 0.2, 8.6, 0.4), S(1.35, 5.2 + U * 0.55, 9.2, 0.42), S(1.45, 4.0 + U * 0.8, 9.7, 0.3)]), 0.3]);
      // the point of the elbow
      B.push([ellipsoid(P(1.75, 7.35, 8.35), [0.5, 0.5, 0.5]), 0.35]);
    } else {
      B.push([C(P(-1.5, 7.6, 5.4), P(-1.5, 8.6, 7.9), 1.1, 0.98), 0.6], [C(P(-1.5, 8.6, 7.8), P(-1.45, 8.95, 10.6), 0.98, 0.78), 0.4], [T([S(-1.85, 8.3, 7.9, 0.4), S(-1.9, 8.5, 9.0, 0.42), S(-1.75, 8.7, 10.2, 0.3)]), 0.25], [ellipsoid(P(-1.5, 9.35, 8.0), [0.55, 0.6, 0.5]), 0.35]);
    }
  }
  // the thigh, the knee, the shank with its tendon, the heel: the left leg thrust back, the right under the body
  B.push([ellipsoid(P(1.2, 15.6, 4.3), [0.95, 2.0, 1.9], M3.rotX(-18)), 0.45], [ellipsoid(P(1.42, 15.7, 5.9), [0.8, 1.6, 1.55], M3.rotX(-32)), 0.45], [ellipsoid(P(1.4, 16.8, 5.0), [0.7, 1.5, 0.8], M3.rotX(-10)), 0.4], [ellipsoid(P(1.5, 14.75, 6.35), [0.66, 0.72, 0.7]), 0.35],
    [T([S(1.5, 15.6, 6.7, 0.95), S(1.52, 16.9, 7.5, 0.82), S(1.5, 18.0, 8.05, 0.68), S(1.5, 18.42, 8.7, 0.6), S(1.5, 18.4, 9.8, 0.56), S(1.5, 18.35, 10.9, 0.6)], 6), 0.3], [ellipsoid(P(1.5, 18.75, 7.95), [0.4, 0.5, 0.42]), 0.25], [T([S(1.5, 17.7, 6.3, 0.35), S(1.5, 18.45, 7.2, 0.26), S(1.5, 18.85, 7.9, 0.28)]), 0.35]);
  B.push([ellipsoid(P(-1.2, 15.2, 4.4), [0.95, 2.0, 1.75], M3.rotX(4)), 0.45], [ellipsoid(P(-1.35, 14.7, 6.4), [0.8, 1.6, 1.15], M3.rotX(8)), 0.45], [T([S(-1.4, 14.5, 7.3, 0.95), S(-1.42, 14.75, 8.6, 0.76), S(-1.42, 14.95, 9.6, 0.62), S(-1.42, 14.5, 10.25, 0.6), S(-1.42, 13.6, 10.75, 0.6), S(-1.42, 13.0, 11.0, 0.6)], 6), 0.3], [ellipsoid(P(-1.42, 15.3, 9.95), [0.36, 0.42, 0.36]), 0.25]);
  // the flank: the fold of skin from the belly to the knee; the root of the tail
  B.push(...[-1, 1].map((s) => [ellipsoid(P(s * 1.08, 13.35, 5.35), [0.3, 0.8, 1.25], M3.rotX(-20)), 0.55]), [E(0, 12.9, 6.15, 0.42, 0.95, 0.55, -14), 0.3]);
  f = add(f, B);
  // ribs, the hollow before the thigh, the furrow behind the shoulder, the groove of the haunch, the buttocks
  const cuts = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) cuts.push([T([S(s * 1.5, 8.9 + i * 0.62, 3.3, 0.01), S(s * (1.8 - i * 0.03), 8.75 + i * 0.66, 4.4, 0.02 + 0.05 * lean), S(s * (1.72 - i * 0.05), 8.95 + i * 0.7, 5.5, 0.02 + 0.03 * lean), S(s * 1.35, 9.4 + i * 0.66, 6.3, 0.01)], 5), 0.42]);
    cuts.push([T([S(s * 1.75, 13.2, 2.9, 0.1), S(s * 1.62, 13.3, 3.8, 0.24), S(s * 1.7, 13.5, 4.9, 0.2), S(s * 1.75, 13.9, 5.6, 0.1)]), 0.6]);
    cuts.push([T([S(s * 2.05, 8.1, 3.4, 0.06), S(s * 2.12, 8.35, 4.8, 0.12), S(s * 2.1, 8.4, 6.0, 0.1), S(s * 1.9, 8.3, 6.9, 0.06)]), 0.45]);
    cuts.push([T([S(s * 2.2, 16.3, 4.2, 0.05), S(s * 2.32, 16.2, 5.3, 0.1), S(s * 2.3, 16.6, 6.4, 0.08), S(s * 2.1, 17.3, 7.2, 0.05)]), 0.4]);
  }
  cuts.push([T([S(0, 17.2, 3.4, 0.12), S(0, 17.7, 4.5, 0.2), S(0, 17.6, 6.0, 0.2)]), 0.4]);
  f = carve(f, cuts);
  f = add(f, [[paw(P(1.55, 2.35 + U, 9.85), 4, 0.92, 24, -1), 0.25], [paw(P(-1.45, 8.75, 11.13), -3, 0.92, 0, 1), 0.25], [paw(P(1.52, 17.85, 11.12), 5, 0.9, 0, -1), 0.25], [paw(P(-1.42, 13.0, 11.12), -4, 0.9, 0, 1), 0.25]]);
  // the tail
  const tl = tail === 'knot'
    ? [[T([S(0, 16.9, 3.1, 0.55), S(0.05, 17.7, 3.6, 0.42), S(0.2, 18.4, 4.9, 0.36), S(0.25, 18.6, 6.4, 0.34), S(0.1, 18.4, 8.2, 0.32), S(-0.1, 18.0, 9.8, 0.31), S(-0.2, 17.2, 10.95, 0.3), S(-0.25, 16.2, 11.35, 0.3), S(-0.3, 15.2, 11.35, 0.34)], 7), 0.25]]
    : [[T([S(0, 16.9, 3.1, 0.55), S(0.05, 17.8, 3.7, 0.4), S(0.25, 18.55, 5.2, 0.35), S(0.4, 18.75, 7.0, 0.32), S(0.35, 18.5, 9.0, 0.3), S(0.15, 17.6, 10.6, 0.29), S(-0.2, 16.0, 11.3, 0.29), S(-0.5, 14.2, 11.45, 0.3), S(-0.7, 12.8, 11.45, 0.32)], 7), 0.25]];
  f = add(f, tl);

  /* ---- the head, set on its neck and turned */
  const FH = 4.0, piv = P(0, 4.6, 4.2), R = M3.rotY(turn), hz = 8.62;
  const head = move(move(scale(union(0.02, face(o.face), ear([0.36, 1.12, -0.24], 1), ear([-0.36, 1.12, -0.24], -1)), FH), null, [0, GROUND - 6.4, hz]), R, [0, 0, 0], piv);
  // (a point of the face, in the units of face.js, on the finished lion in metres)
  const M = high / 11.35, spot = (x, y, z) => { const q = V.add(piv, M3.apply(R, V.sub([x * FH, y * FH + GROUND - 6.4, z * FH + hz], piv))); return [(o.mirror ? -1 : 1) * q[0] * M, q[1] * M, q[2] * M].map((v) => Math.round(v * 1e4) / 1e4); };
  const toHead = (p) => { const q = V.add(piv, M3.apply(M3.transpose(R), V.sub(p, piv))); return [q[0] / FH, (q[1] - GROUND + 6.4) / FH, (q[2] - hz) / FH]; };
  const way = (v) => M3.apply(R, v);

  /* ---- the mass under the mane */
  const at = (x, gx, gy) => V.add(piv, M3.apply(R, V.sub(P(x, gx, gy), piv))), mix = (x, gx, gy, k) => V.lerp(P(x, gx, gy), at(x, gx, gy), k);
  const mane2 = [], mane = union(0.7, ellipsoid(mix(0, 3.9, 3.35, 1), [2.25, 2.5, 1.95], R), ellipsoid(mix(0, 4.7, 5.0, 0.8), [1.95, 2.0, 1.45], R), ellipsoid(mix(0, 4.65, 6.4, 0.5), [1.5, 1.55, 0.95], M3.rotY(turn * 0.5)), ellipsoid(mix(0, 6.3, 2.9, 0.25), [1.6, 1.5, 2.2], M3.rotX(8)), T([S(0, 7, 2.2, 0.85), S(0, 8.6, 2.35, 0.6), S(0, 9.6, 2.5, 0.4)]));
  if (beard) mane2.push(ellipsoid(mix(0, 5.0, 7.0, 0.35), [1.55, 1.7 * beard, 1.35]), ellipsoid(P(0, 6.0, 7.9), [1.4, 1.35 * beard, 1.35]));
  f = union(0.25, f, union(0.6, mane, ...mane2));
  const hairless = f;
  f = union(0.1, f, head);

  /* ---- the mane */
  const F0 = toHead, ctx = { toHead: F0, way, turn, piv };
  const core = [mix(0, 3.4, 3.6, 1), mix(0, 4.2, 3.2, 1), mix(0, 4.6, 5.2, 0.8), mix(0, 4.8, 6.6, 0.5), P(0, 6, 3.8), P(0, 7.5, 3.6), P(0, 9, 3.6)], seed = o.seed || 1;
  // small locks first, close together, then the great ones over them with air between: the shadow of the gaps draws the mane
  const locks = [
    ...lay({ skin: f, core, seed: seed + 50, tries: 9000, gap: 1.2, k: 0.02, high: 0.7, cut: 0.2, at: (p, n) => { const g = o.hair(p, n, ctx); return g && { ...g, w: g.w * 0.62, order: g.order - 20, lift: g.lift * 0.6, strands: 3 }; } }),
    ...lay({ skin: f, core, seed, tries: 12000, gap: o.gap || 1.55, k: 0.015, high: 0.78, cut: 0.2, at: (p, n) => o.hair(p, n, ctx) }),
  ];
  // the fringe under the belly and behind the elbow, the tuft of the tail
  const fringe = lay({ skin: hairless, core: [P(0, 7.6, 6.6), P(0, 8.6, 6.6), P(0, 10, 6), P(0, 11.5, 5.6)], seed: 7, tries: 1500, gap: 1.2, k: 0.02, high: 0.7, cut: 0.13, steps: 8, at(p) {
    const gx = 10.6 - p[2], gy = GROUND - p[1], line = 7.0 - 0.02 * (gx - 8) - 0.16 * Math.max(0, gx - 10);
    if (gx < 7.5 || gx > 12.8 || gy < line - (gx < 8.6 ? 0.5 : 0.1) || gy > 8.4 || Math.abs(p[0]) > 1.75) return null;
    return { dir: V.norm([0, -1, -0.75]), w: gx < 9.6 ? 0.27 : 0.22, len: 5.4, order: gy * 0.4 - gx * 0.2, wave: 0.8, curl: 1.4, lift: 0.75 };
  } });
  const tuft = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.24, w = 0.2; tuft.push([T([S(s * 0.18, 17.35 + i * 0.05, 3.9 + i * 0.36, 0.1), S(s * 0.34, 17.62 + i * 0.03, 4.2 + i * 0.38, 0.13), S(s * 0.22, 17.8 + i * 0.02, 4.6 + i * 0.38, 0.05)], 4), 0.05]); void y; void w; }
  if (tail === 'knot') for (let i = 0; i < 9; i++) { const a = i * 0.7, q = (t, r) => S(-0.3 + 0.55 * r * Math.sin(a), 15.0 - t, 11.3 - 0.42 * r * Math.cos(a), 0.17 * (1 - t * 0.35)); tuft.push([T([q(-0.3, 0.5), q(0.1, 1), q(0.5, 1.02), q(0.85, 0.35)], 5), 0.03]); }
  else for (let i = 0; i < 8; i++) { const a = i * 0.79, q = (t, r) => S(-0.72 - t * 0.12 + 0.36 * r * Math.sin(a), 12.8 - t, 11.42 - 0.3 * r * Math.cos(a), 0.15 * (1 - t * 0.3)); tuft.push([T([q(-0.2, 0.5), q(0.4, 1), q(1.0, 1), q(1.7, 0.1)], 5), 0.03]); }
  f = add(f, [...fringe, ...locks, ...tuft]);

  // the ball, sunk a little in the plinth; everything cut off at the plinth
  f = union(0.05, f, sphere(P(1.62, ball, 11.0), 1.62));
  f = intersect(f, plane([0, 0, 0], [0, -1, 0]), 0.03);
  if (o.rough) f = displace(f, (x, y, z) => o.rough * noise3(x * 5, y * 5, z * 5), o.rough, 0.1);
  if (o.mirror) f = flip(f);
  f.count = [locks.length, fringe.length];
  const out = scale(f, M), y = 0.12 - 0.08 * (o.face?.open || 0.3);
  out.keys = { u: Math.round(high / 1.225 * 1e4) / 1e4, mouth: spot(0, y, 0.25), nose: spot(0, 0.335, 0.395), crown: spot(0, 1.14, 0), chin: spot(0, 0.02 - 0.17 * (o.face?.open || 0.3), 0.17), brow: spot(0, 0.86, 0.215), mouthSide: spot(o.mirror ? -0.2 : 0.2, 0.13, 0.05) };
  return out;
}

/** The field seen in a mirror (x turned over). */
export function flip(f) {
  const g = (x, y, z, l) => f(-x, y, z, l);
  g.b = [-f.b[3], f.b[1], f.b[2], -f.b[0], f.b[4], f.b[5]]; g.slack = f.slack || 0;
  g.local = f.local ? (c, r) => flip(f.local([-c[0], c[1], c[2]], r)) : null;
  return g;
}

/**
 * The mane of the cast pair: long S-shaped locks combed back from the brow, over the crest of the back in a wedge, down beside the cheeks and on to the
 * breast; none on the shoulder. The hair of the forehead sweeps up.
 */
export function combed(p, n, c) {
  const q = c.toHead(p), gx = 10.6 - p[2], gy = GROUND - p[1], ax = Math.abs(q[0]);
  // the face stays bare: an oval with its brow at the hair line, open to the breast below
  const oval = Math.hypot(q[0] / 0.4, (q[1] - 0.5) / 0.56);
  if (q[2] > -0.24 && oval < 1 && q[2] > -0.2 - (1 - oval) * 0.4) return null;
  if (q[2] > -0.15 && q[1] < 0.2 && q[1] > -0.12 && ax < 0.3) return null;
  // the edge of the mane on the shoulder, squares of the drawing: the line `gx` it reaches at each height
  const edge = gy < 2.4 ? 10.1 : gy < 4.2 ? 10.1 - (gy - 2.4) * 2.35 : 5.9 - (gy - 4.2) * 0.1, over = gx - edge;
  if (over > -0.15 || gy > 7.7) return null;
  const near = smoothstep(0.05, 0.5, -q[2] - 0.1), rim = 1 - smoothstep(1.0, 1.45, oval);
  // back and down from the face; up off the forehead; straight back along the crest; down on the breast
  const back = c.way([Math.sign(q[0]) * 0.55 * rim, 0, -1]), top = smoothstep(0.95, 1.2, q[1]), low = 1 - smoothstep(-0.1, 0.35, q[1]);
  let d = V.norm(V.add(V.mul(back, 1 - 0.75 * low), [0, -0.75 + 0.95 * top - 0.6 * low, 0]));
  if (q[2] > -0.35 && q[1] > 0.95) d = V.norm([d[0] + 0.5 * Math.sign(q[0]), 0.9, d[2] * 0.6]);
  if (gx > 7) d = V.norm([Math.sign(p[0]) * 0.25, -0.4, -1]);
  const small = 0.55 + 0.45 * smoothstep(0, 1.3, -over), w = 0.4 * small * (0.75 + 0.25 * near) * (0.85 + 0.3 * hash(Math.round(p[0] * 9), Math.round(p[1] * 9), Math.round(p[2] * 9)));
  return { dir: d, w, len: 5.8, order: q[2] * 4 + (q[1] - 0.5) * 0.4, wave: 0.95, curl: 2.4, lift: 1.0 * small + 0.1, strands: 5 };
}

/**
 * The mane of the copper pair of the Palace Pier: short waved locks close to one another, in even rows, like a fleece over the whole neck; it comes down the
 * breast to the elbows.
 */
export function curled(p, n, c) {
  const q = c.toHead(p), gx = 10.6 - p[2], gy = GROUND - p[1], ax = Math.abs(q[0]), oval = Math.hypot(q[0] / 0.4, (q[1] - 0.5) / 0.55);
  if (q[2] > -0.24 && oval < 1 && q[2] > -0.2 - (1 - oval) * 0.4) return null;
  if (q[2] > -0.12 && q[1] < 0.2 && q[1] > -0.06 && ax < 0.26) return null;
  const edge = gy < 2.4 ? 10.4 : gy < 3.7 ? 10.4 - (gy - 2.4) * 1.3 : gy < 6 ? 8.7 - (gy - 3.7) * 0.5 : 7.55 - (gy - 6) * 0.45, over = gx - edge;
  if (over > -0.12 || gy > 9.2 || (gy > 7 && Math.abs(p[0]) > 1.25 + (9.2 - gy) * 0.25)) return null;
  const rim = 1 - smoothstep(1.0, 1.4, oval), top = smoothstep(0.95, 1.2, q[1]), low = smoothstep(4.6, 6.4, gy);
  const back = c.way([Math.sign(q[0]) * (0.35 + 0.4 * rim), 0, -1]);
  let d = V.norm(V.add(V.mul(back, 1 - 0.72 * low), [0, -0.95 + 0.9 * top - 0.4 * low, 0]));
  if (q[2] > -0.35 && q[1] > 0.95) d = V.norm([d[0] + 0.5 * Math.sign(q[0]), 0.9, d[2] * 0.6]);
  if (gx > 7.4 && gy < 4.5) d = V.norm([Math.sign(p[0]) * 0.3, -0.5, -1]);
  const small = 0.62 + 0.38 * smoothstep(0, 1.0, -over), w = 0.32 * small * (0.85 + 0.3 * hash(Math.round(p[0] * 9), Math.round(p[1] * 9), Math.round(p[2] * 9)));
  return { dir: d, w, len: 4.6, order: q[2] * 4 - gy * 0.5, wave: 1.15, curl: 2.8, lift: 0.75 * small + 0.1, strands: 4 };
}

export const CAST_EAST = { turn: 24, seed: 3, high: 1.37, lean: 0.15, face: { open: 0.55, sad: 1, teeth: 0.8, smile: 0.2, eye: 1.12, eyeX: 0.212 }, hair: combed };
export const CAST_WEST = { turn: 27, seed: 5, high: 1.37, lean: 0.15, mirror: true, face: { open: 0.2, sad: 1.05, teeth: 0.4, eye: 1.12, eyeX: 0.212 }, hair: combed };
export const PIER = { turn: 44, seed: 9, high: 1.85, lean: 0.3, mirror: true, ball: 5.0, beard: 1, tail: 'long', gap: 1.35, face: { open: 0.5, sad: 1.35, teeth: 0.7, eye: 1.06, eyeX: 0.21, brow: 1.2 }, hair: curled };
export const build = ({ part }) => medici({ 'mikhailovsky-east': CAST_EAST, 'mikhailovsky-west': CAST_WEST, 'palace-pier-lion': PIER }[part]);
