/**
 * The seated lion of the Lion Bridge (P. Sokolov, cast 1826): it sits upright on its haunches with straight forelegs, the bar of the chain in its teeth.
 *
 * Drawn over a side photograph (half the height of the beast is the head with its mane) and a photograph of the face: a face as broad as it is high, the
 * bridge of the nose a flat board from brow to leather, the eyes far apart and looking outwards under short thick brows, the halves of the upper lip two
 * heavy bags over the open mouth; the mane in long wavy strands that part over the brow, fall beside the cheeks in tiers and end in round curls.
 *
 * The unit is a square of that drawing, 0.18 m of the lion: `P(x, gx, gy)` as in medici.js; the paws stand on the line 12.7, it looks along -gx.
 */
import { V, M3, ellipsoid, cone, tube, spline, plane, union, add, carve, intersect, move, scale, hash, smoothstep } from '../../horse-tamers/lib/sdf.js';
import { lay } from './hair.js';
import { face } from './face.js';
import { paw } from './medici.js';

const GROUND = 12.7, P = (x, gx, gy) => [x, GROUND - gy, 10 - gx];
const T = (p, n = 8, o) => tube(spline(p, (p.length - 1) * n), o), S = (x, gx, gy, r) => [...P(x, gx, gy), r];

/** @param {{high?: number, seed?: number, face?: Object}} o `high`: metres to the top of the mane */
export function seated(o = {}) {
  const { high = 2.1, seed = 11 } = o;
  /* ---- the body: a barrel leaning up from the haunches to the shoulders */
  let f = union(1.0,
    ellipsoid(P(0, 8.9, 7.4), [1.75, 2.5, 2.05], M3.rotX(-28)), ellipsoid(P(0, 10.8, 9.0), [1.7, 2.3, 2.0], M3.rotX(-46)), ellipsoid(P(0, 13.0, 10.6), [1.75, 1.75, 2.1], M3.rotX(-20)), ellipsoid(P(0, 9.1, 6.3), [1.8, 2.3, 1.6], M3.rotX(-14)));
  const B = [];
  B.push([T([S(0, 9.6, 5.3, 0.6), S(0, 11.4, 6.7, 0.5), S(0, 13.0, 7.9, 0.5), S(0, 14.7, 9.2, 0.55), S(0, 15.6, 10.6, 0.55)]), 0.6]);
  B.push([T([S(0, 7.0, 8.0, 0.9), S(0, 8.4, 9.4, 0.8), S(0, 10.0, 10.5, 0.8), S(0, 11.4, 11.4, 0.8)]), 0.7]);
  for (const s of [-1, 1]) {
    // the shoulder and the straight foreleg
    B.push([ellipsoid(P(s * 1.45, 8.0, 7.4), [0.72, 1.9, 1.2], M3.rotX(-12)), 0.5]);
    B.push([T([S(s * 1.42, 8.0, 7.6, 1.05), S(s * 1.42, 7.55, 9.0, 0.92), S(s * 1.38, 7.05, 10.2, 0.78), S(s * 1.36, 6.6, 11.3, 0.66), S(s * 1.36, 6.4, 12.1, 0.68)]), 0.35]);
    B.push([T([S(s * 1.72, 7.9, 8.3, 0.4), S(s * 1.74, 7.4, 9.5, 0.42), S(s * 1.62, 6.9, 10.8, 0.3)]), 0.3], [ellipsoid(P(s * 1.42, 8.35, 9.2), [0.5, 0.6, 0.45]), 0.35]);
    B.push([T([S(s * 1.3, 7.4, 10.6, 0.34), S(s * 1.3, 6.98, 11.6, 0.3)]), 0.3]);
    // the haunch, a great oval folded on itself; the knee before the belly; the long hind foot forward along the slab
    B.push([ellipsoid(P(s * 1.45, 13.3, 10.3), [0.95, 2.05, 2.0], M3.rotX(-35)), 0.4], [ellipsoid(P(s * 1.85, 12.5, 10.5), [0.72, 1.55, 1.25], M3.rotX(-30)), 0.4]);
    B.push([T([S(s * 2.0, 12.8, 10.6, 0.8), S(s * 2.02, 11.7, 10.4, 0.72), S(s * 1.98, 11.2, 10.75, 0.62)]), 0.3]);
    B.push([T([S(s * 1.95, 13.6, 11.6, 0.8), S(s * 1.98, 12.4, 12.0, 0.7), S(s * 1.98, 11.0, 12.1, 0.62), S(s * 1.98, 9.9, 12.15, 0.6)]), 0.25]);
  }
  f = add(f, B);
  const cuts = [];
  for (const s of [-1, 1]) {
    // the line of the haunch against the ribs, the hollow of the flank, the fold of the knee; a few ribs
    cuts.push([T([S(s * 1.5, 12.4, 7.4, 0.06), S(s * 1.95, 11.8, 8.5, 0.12), S(s * 2.15, 11.3, 9.6, 0.12), S(s * 1.95, 10.75, 10.5, 0.1), S(s * 1.7, 10.6, 11.2, 0.06)]), 0.4]);
    cuts.push([T([S(s * 2.6, 11.2, 11.35, 0.05), S(s * 2.66, 12.3, 11.3, 0.1), S(s * 2.6, 13.4, 10.9, 0.05)]), 0.3]);
    for (let i = 0; i < 5; i++) cuts.push([T([S(s * 1.6, 9.7 + i * 0.5, 6.3 + i * 0.42, 0.01), S(s * 1.95, 9.3 + i * 0.5, 7.5 + i * 0.42, 0.045), S(s * 1.85, 8.9 + i * 0.5, 8.7 + i * 0.4, 0.03)]), 0.45]);
    cuts.push([T([S(s * 2.15, 9.1, 6.4, 0.04), S(s * 2.2, 8.95, 7.7, 0.1), S(s * 2.05, 8.6, 8.9, 0.05)]), 0.45]);
  }
  f = carve(f, cuts);
  f = add(f, [-1, 1].flatMap((s) => [[paw(P(s * 1.36, 6.25, 12.1), s * 3, 0.88, 0, -s), 0.25], [paw(P(s * 1.98, 9.9, 12.12), s * 5, 0.88, 0, -s), 0.25]]));
  // the tail comes round the left haunch, its tuft beside the hind paw
  f = add(f, [[T([S(0, 15.6, 10.9, 0.5), S(0.6, 16.3, 11.9, 0.4), S(1.9, 15.8, 12.35, 0.34), S(2.9, 14.4, 12.4, 0.32), S(3.15, 12.8, 12.4, 0.32), S(3.05, 11.7, 12.38, 0.36)]), 0.25]]);

  /* ---- the head */
  const FH = 4.35, up = 6.05, hz = 3.1, R = M3.rotX(4), piv = P(0, 8.2, 4.0);
  const place = (g) => move(move(scale(g, FH), null, [0, GROUND - up, hz]), R, [0, 0, 0], piv);
  const spotAt = (x, y, z) => V.add(piv, M3.apply(R, V.sub([x * FH, y * FH + GROUND - up, z * FH + hz], piv)));
  const toHead = (p) => { const q = V.add(piv, M3.apply(M3.transpose(R), V.sub(p, piv))); return [q[0] / FH, (q[1] - GROUND + up) / FH, (q[2] - hz) / FH]; };
  const mane = union(0.8, ellipsoid(P(0, 8.35, 3.45), [2.3, 2.3, 1.6]), ellipsoid(P(0, 9.0, 5.4), [2.35, 2.4, 1.6]), ...[-1, 1].map((s) => ellipsoid(P(s * 1.55, 8.1, 5.6), [0.85, 2.1, 1.35])), ellipsoid(P(0, 7.75, 8.15), [1.9, 1.5, 1.45]), ellipsoid(P(0, 9.0, 4.9), [1.7, 2.6, 1.3], M3.rotX(-8)));
  f = union(0.25, f, mane);
  f = union(0.1, f, place(face(o.face)));

  /* ---- the mane: tiers of long strands */
  const hair = (p) => {
    const q = toHead(p), gx = 10 - p[2], gy = GROUND - p[1], ax = Math.abs(q[0]), sx = Math.sign(p[0]) || 1, oval = Math.hypot(q[0] / 0.445, (q[1] - 0.5) / 0.57);
    if (q[2] > -0.22 && oval < (q[1] > 0.66 ? 1.09 : 1) && q[2] > -0.2 - (1 - oval) * 0.4) return null;
    if (q[2] > -0.12 && q[1] < 0.2 && q[1] > -0.1 && ax < 0.24) return null;
    // where it ends: a slope from the withers to the breast between the forelegs
    const edge = gy < 6 ? 10.7 : 10.7 - (gy - 6) * 1.35, over = gx - edge, low = smoothstep(3.6, 5.6, gy);
    if (over > -0.1 || gy > 9.4 || (gy > 7.4 && Math.abs(p[0]) > 1.75 - (gy - 7.4) * 0.35)) return null;
    const rim = 1 - smoothstep(1.0, 1.45, oval), top = smoothstep(0.86, 1.12, q[1]);
    let d = V.norm([sx * (0.75 * rim + 0.1) * (1 - low * 0.7), -1.0 + 1.0 * top - 0.4 * low, -0.75 * (1 - low * 0.65)]);
    if (q[2] > -0.35 && q[1] > 0.93) d = V.norm([sx * (0.5 + ax), 0.75 - ax, -0.6]);
    const small = 0.6 + 0.4 * smoothstep(0, 1.0, -over), w = 0.36 * small * (0.85 + 0.3 * hash(Math.round(p[0] * 9), Math.round(p[1] * 9), Math.round(p[2] * 9)));
    return { dir: d, w, len: 7, order: q[2] * 4 - gy * 0.55, wave: 1.1, curl: 3.8, lift: 0.8 * small + 0.1, strands: 5 };
  };
  const core = [P(0, 8.4, 2.9), P(0, 8.6, 3.8), P(0, 8.9, 5.2), P(0, 7.9, 3.4), P(0, 7.6, 4.8), P(0, 7.6, 6.2), P(0, 7.4, 7.6), P(0, 8.6, 5)];
  f = add(f, [
    ...lay({ skin: f, core, seed: seed + 50, tries: 9000, gap: 1.2, k: 0.02, high: 0.7, cut: 0.2, at: (p) => { const g = hair(p); return g && { ...g, w: g.w * 0.62, order: g.order - 20, lift: g.lift * 0.6, strands: 3 }; } }),
    ...lay({ skin: f, core, seed, tries: 12000, gap: 1.45, k: 0.015, high: 0.75, cut: 0.2, at: hair }),
  ]);
  const tuft = [];
  for (let i = 0; i < 8; i++) { const a = i * 0.79, q = (t, r) => S(3.05 - t * 0.12 + 0.38 * r * Math.sin(a), 11.7 - t, 12.36 - 0.32 * r * Math.cos(a), 0.16 * (1 - t * 0.3)); tuft.push([T([q(-0.2, 0.5), q(0.4, 1), q(1.0, 1), q(1.6, 0.1)], 5), 0.03]); }
  f = intersect(add(f, tuft), plane([0, 0, 0], [0, -1, 0]), 0.03);
  const M = high / 11.75, key = (x, y, z) => spotAt(x, y, z).map((v) => Math.round(v * M * 1e4) / 1e4), J = o.face?.open || 0.3, out = scale(f, M);
  out.keys = { u: Math.round((high / 1.5) * 1e4) / 1e4, mouth: key(0, 0.12 - J * 0.1, 0.25), nose: key(0, 0.335, 0.395), crown: key(0, 1.16, 0), chin: key(0, 0.02 - 0.17 * J, 0.17), brow: key(0, 0.86, 0.215), mouthSide: key(0.2, 0.13, 0.05) };
  return out;
}

export const BRIDGE = { high: 2.1, face: { open: 0.56, sad: 0.75, wide: 1.16, pad: 1.02, hang: 0.025, nose: 1.22, eyeX: 0.262, eyeY: 0.675, eye: 1.0, out: 22, brow: 1.45, knot: 0.88, smile: 0.5, teeth: 1, jaw: 1.12 } };
export const build = () => seated(BRIDGE);
