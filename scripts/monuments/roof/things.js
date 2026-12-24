/** Arms, boys and banners for the trophies of a roof. Metres of the original, y up, +z the front. */
import { body, crop, disc, staff, side, D, V, M3, sphere, ellipsoid, cone, torus, box, union, add, carve, intersect, offset, move, scale, limb, sheet, hash, lathe } from '../lib/roof.js';

/** A trunk of armour on its stump, 2.9 m to the top of the helmet: breastplate with the muscles, straps at the shoulders and hips, a closed helmet with a peak and a mass of feathers that falls to one side. */
export function cuirass() {
  const S = [[0, 0.3], [0.5, 0.36], [0.78, 0.42], [0.86, 0.36], [1.0, 0.33], [1.12, 0.36], [1.4, 0.46], [1.62, 0.49], [1.8, 0.44], [1.92, 0.3], [2.02, 0.17], [2.1, 0.14]], L = [];
  let f = lathe(S, { squash: 0.72 });
  for (const s of [1, -1]) {
    L.push([ellipsoid([0.17 * s, 1.62, 0.26], [0.19, 0.15, 0.11]), 0.04], [ellipsoid([0.43 * s, 1.76, 0], [0.17, 0.15, 0.2]), 0.04]);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; L.push([limb([[0.5 * s, 1.72, 0.14 * Math.sin(a), 0.05], [0.62 * s, 1.5, 0.2 * Math.sin(a), 0.048], [0.64 * s, 1.34, 0.22 * Math.sin(a), 0.03]]), 0.008]); }
  }
  L.push([ellipsoid([0, 1.3, 0.24], [0.13, 0.24, 0.08]), 0.05], [torus([0, 1.0, 0], 0.35, 0.045, M3.mul(M3.rotX(0), [1, 0, 0, 0, 1, 0, 0, 0, 1])), 0.02]);
  for (let i = 0; i < 17; i++) { const a = (i / 17) * 2 * Math.PI, P = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r * 0.74]; L.push([limb([[...P(0.35, 0.98), 0.055], [...P(0.44, 0.72), 0.06], [...P(0.47, 0.48 - 0.05 * (i % 2)), 0.036]]), 0.01]); }
  f = add(f, L);
  // the helmet, turned a little to one side
  const c = [0, 2.3, 0.02], R = M3.mul(M3.rotY(-26), M3.rotX(-4)), H = [];
  let h = ellipsoid([0, 0.06, -0.02], [0.2, 0.26, 0.25]);
  h = add(h, [[ellipsoid([0, 0.05, 0.2], [0.2, 0.035, 0.18], M3.rotX(14)), 0.02], [ellipsoid([0, -0.08, 0.1], [0.15, 0.15, 0.16]), 0.03], [ellipsoid([0, -0.17, -0.12], [0.2, 0.05, 0.17], M3.rotX(-20)), 0.03]]);
  for (let i = 0; i < 9; i++) { const t = i / 8, a = -0.3 + t * 2.3; H.push(limb([[0.02, 0.3 * Math.cos(a * 0.4), 0.16 - 0.26 * t, 0.06], [0.05 + 0.04 * hash(i), 0.36 + 0.14 * Math.sin(Math.PI * t), 0.24 - 0.5 * t, 0.085], [0.1, 0.34 + 0.16 * Math.sin(Math.PI * t) - 0.16 * t, 0.36 - 0.85 * t, 0.055]])); }
  return union(0.012, f, move(add(h, [[union(0.02, ...H), 0.02]]), R, c));
}

/** A boy `h` metres tall with chubby limbs; one arm lifted to the shaft of a flag beside him (`up`), or both round something low. */
export function putto({ arm = 'up', h = 1.12 } = {}) {
  const S = h / 1.72, u = arm === 'up';
  const b = body({
    at: [0, 0.8, 0], up: [u ? -0.12 : 0.1, 1, 0.05], front: [0, 0, 1], spine: 0.5, girth: 6,
    legs: { L: { ankle: [0.16, 0.09, -0.05], front: [0.3, 0, 1], toe: [0.4, 0, 1] }, R: { ankle: [-0.12, 0.09, 0.14], front: [-0.25, 0, 1], toe: [-0.3, 0, 1] } },
    arms: u ? { L: { at: [0.32, 1.64, 0.12], hint: [1, -0.3, 0], back: [1, 0, -0.2] }, R: { at: [-0.34, 1.18, 0.22], hint: [-1, -0.5, -0.4], back: [-0.5, 0.5, 0] } } : { L: { at: [0.3, 1.02, 0.22], hint: [1, -0.4, -0.4], back: [0.4, 0.8, 0] }, R: { at: [-0.36, 1.36, 0.2], hint: [-1, -0.6, 0], back: [-1, 0.2, 0] } },
    head: { look: V.norm([u ? 0.6 : -0.5, 0.05, 1]), wear: crop({ size: 1.24 }), size: 1.38, jaw: 0.4, shift: [0, 0.0, 0.01] },
  });
  const fat = union(0.05, b.field, ellipsoid([0, 0.96, 0.06], [0.19, 0.19, 0.17]), ...['L', 'R'].flatMap((q) => [cone(b.hip[q], b.knee[q], 0.13, 0.1), cone(b.knee[q], b.ankle[q], 0.095, 0.062), cone(b.sh[q], b.el[q], 0.07, 0.06), cone(b.el[q], b.wr[q], 0.06, 0.042)]));
  const sash = intersect(offset(fat, 0.02), intersect(side([0, 0.98, 0], [0.3, 1, 0]), side([0, 0.8, 0], [0.3, -1, 0]), 0.01), 0.01);
  return scale(union(0.006, fat, sash), S);
}

/** A flag on a pole from `a` to `b` with a spearhead; the cloth, `h` high, falls to the side `out` in folds, its lower corner heavy. */
export function banner(a, b, out, { w = 0.7, h = 1.2, seed = 1 } = {}) {
  const d = V.norm(V.sub(b, a)), top = V.mad(b, d, -0.08), T = [], L = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4; T.push(V.add(V.mad(top, d, -t * h * 0.35), V.mul(out, w * t * 0.7))); L.push(V.add(V.mad(top, d, -h), V.add(V.mul(out, w * (0.12 + t * 0.8)), [0, -h * 0.32 * Math.sin(t * 2.6), 0.03 * Math.sin(i * 2)]))); }
  const cloth = sheet([0, 0.25, 0.5, 0.75, 1].map((v) => T.map((p, i) => V.add(V.lerp(p, L[i], v), [0, 0, 0.06 * Math.sin(v * 3 + i)]))), { nu: 60, nv: 60, thick: 0.035, fold: (u, v) => 0.06 * Math.sin(u * 13 + v * 2 + seed) * (0.35 + 0.65 * u) });
  return union(0.01, staff(a, b, { r: 0.026, tip: 0.24 }), cloth);
}
void [sphere, box, carve, disc, D];
