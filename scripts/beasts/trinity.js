/**
 * The bronzes of the obelisks of Trinity Bridge as fields of clay, metres: `trinity-prow`, the prow of a galley that carries a lantern (four round each
 * obelisk), and `trinity-arms`, the arms of the city that lean on the pedestal towards the square. After a photograph of the pair (Commons), in which the
 * lamp of a traffic light and the people give the scale. Cast and thinned by eagles-bake.mjs.
 *
 * The prow grows out of the wall at z = 0 along +z; y = 0 is the gunwale at the wall. The lantern stands on the scroll of the stem, at `LAMP`.
 */
import { V, M3, sphere, ellipsoid, cone, tube, spline, union, add, carve, intersect, plane, box, displace, bounded } from '../horse-tamers/lib/sdf.js';
import { lock } from './lions/hair.js';

const T = (p, n = 8, o) => tube(spline(p, (p.length - 1) * n), o), both = (f) => [-1, 1].flatMap(f);
/** Where the foot of the lantern stands. */
export const LAMP = [0, 0.56, 1.2];

/** A volute in the plane of `u`, `v`: from the outside in, `turns` round. */
function volute(c, r, turns, a0, u, v, w, dir = 1) {
  const p = [];
  for (let i = 0; i <= turns * 16; i++) { const t = i / (turns * 16), a = a0 + dir * t * turns * 2 * Math.PI, q = r * Math.pow(1 - t, 0.85) + r * 0.08; p.push([...V.add(c, V.add(V.mul(u, q * Math.cos(a)), V.mul(v, q * Math.sin(a)))), w * (1 - 0.5 * t)]); }
  return union(0.01, tube(p), sphere(c, w * 1.15));
}

function prow() {
  // the hull: a bowl cut off by the sheer that rises to the stem, clinker-built
  const E = ellipsoid([0, 0.42, -0.06], [0.56, 1.06, 1.17]);
  const hull = displace(E, (x, y, z) => { const a = Math.atan2(Math.abs(x) / 0.56, (0.42 - y) / 1.06), q = ((a * 9) / Math.PI) % 1; return 0.018 * (q < 0.86 ? 1 - q / 0.86 : (q - 0.86) / 0.14) * Math.min(1, Math.max(0, z + 0.2) * 4); }, 0.018, 0.05);
  let f = intersect(hull, plane([0, 0.02, 0], [0, 1, -0.16]), 0.02);
  f = intersect(f, plane([0, 0, 0], [0, 0, -1]), 0.005);
  f = bounded(f, [-0.6, -0.68, -0.02, 0.6, 0.3, 1.16]);
  const P = [];
  // the gunwales in a rope, the stem that runs up from the keel and rolls forward into the scroll under the lamp
  for (const s of [-1, 1]) {
    P.push([T([[s * 0.55, 0.03, 0.0, 0.05], [s * 0.53, 0.06, 0.3, 0.05], [s * 0.42, 0.12, 0.65, 0.048], [s * 0.2, 0.21, 0.97, 0.046], [s * 0.03, 0.3, 1.12, 0.044]]), 0.012]);
    P.push([T([[s * 0.57, -0.12, 0.0, 0.026], [s * 0.53, -0.09, 0.3, 0.026], [s * 0.43, -0.02, 0.62, 0.025], [s * 0.22, 0.08, 0.94, 0.024]]), 0.01]);
    P.push([volute([s * 0.56, 0.03, 0.08], 0.15, 1.6, s > 0 ? Math.PI : 0, [1, 0, 0], [0, 1, 0], 0.045, s > 0 ? -1 : 1), 0.015]);
    // the shields along the side
    for (const [x, y, z, a] of [[0.545, -0.2, 0.2, 80], [0.48, -0.17, 0.5, 62]]) P.push([ellipsoid([s * x, y, z], [0.03, 0.085, 0.085], M3.rotY(s * (90 - a))), 0.008], [sphere([s * (x + 0.028), y, z + 0.012], 0.022), 0.006]);
  }
  P.push([T([[0, -0.66, 0.0, 0.05], [0, -0.6, 0.35, 0.05], [0, -0.42, 0.72, 0.05], [0, -0.14, 0.98, 0.052], [0, 0.16, 1.1, 0.056], [0, 0.36, 1.12, 0.06]]), 0.02]);
  P.push([volute([0, 0.4, 1.2], 0.115, 1.5, Math.PI, [0, 0, 1], [0, 1, 0], 0.05, -1), 0.015], [cone([0, 0.47, 1.2], [0, 0.56, 1.2], 0.045, 0.06), 0.02]);
  // the ram: three blades under the stem
  // the mask on the bow: Neptune, his beard spreading over the planks
  const c = [0, 0.13, 1.07];
  P.push([ellipsoid(c, [0.105, 0.135, 0.1]), 0.02], [ellipsoid(V.add(c, [0, 0.055, 0.07]), [0.085, 0.045, 0.045]), 0.02], [cone(V.add(c, [0, 0.04, 0.1]), V.add(c, [0, -0.025, 0.125]), 0.017, 0.026), 0.012], [T([[-0.07, 0.155, 1.15, 0.014], [-0.03, 0.18, 1.175, 0.02], [0, 0.17, 1.18, 0.014], [0.03, 0.18, 1.175, 0.02], [0.07, 0.155, 1.15, 0.014]]), 0.01], ...both((s) => [[ellipsoid(V.add(c, [s * 0.055, -0.02, 0.075]), [0.035, 0.03, 0.03]), 0.02], [sphere(V.add(c, [s * 0.036, 0.018, 0.087]), 0.014), 0.003]]));
  const n = [0, 0.1, 1], L = (p, w) => P.push([lock(spline(p.map(([x, y, z], i) => [x, y, z, w * [0.7, 1, 0.95, 0.3][i], ...V.norm([x * 2, n[1], 1])]), 9), { strands: 3, high: 0.6, cut: 0.14 }), 0.006]);
  for (let i = -3; i <= 3; i++) { const x = i * 0.034, k = Math.abs(i); L([[x * 0.8, 0.06, 1.16 - k * 0.012], [x * 1.4, -0.04, 1.16 - k * 0.022], [x * 2.1 + 0.02, -0.16 + k * 0.02, 1.08 - k * 0.035], [x * 2.9 - 0.02, -0.27 + k * 0.045, 0.98 - k * 0.05]], 0.032); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) L([[s * 0.03, 0.25 - i * 0.012, 1.12], [s * (0.1 + i * 0.008), 0.24 - i * 0.05, 1.1], [s * (0.16 + i * 0.012), 0.16 - i * 0.06, 1.03], [s * (0.22 + i * 0.01), 0.15 - i * 0.075, 0.97]], 0.034);
  P.push([T([[-0.06, 0.055, 1.155, 0.008], [-0.03, 0.075, 1.18, 0.016], [0, 0.07, 1.185, 0.01], [0.03, 0.075, 1.18, 0.016], [0.06, 0.055, 1.155, 0.008]]), 0.004]);
  f = add(f, P);
  return carve(f, [[T([[-0.03, 0.05, 1.185, 0.004], [0, 0.056, 1.2, 0.007], [0.03, 0.05, 1.185, 0.004]]), 0.006]]);
}

/** The arms of the city: the shield with two anchors and a sceptre, under a crown, between palm branches; it leans on the wall at z = 0. 1.5 m high. */
function arms() {
  const parts = [], R = M3.rotX(0);
  let f = intersect(ellipsoid([0, 0.66, -0.06], [0.33, 0.46, 0.17], R), union(0.02, box([0, 0.78, 0.05], [0.3, 0.26, 0.2], 0.03), ellipsoid([0, 0.55, 0.05], [0.3, 0.36, 0.3])), 0.02);
  // the rim, the two anchors crossed under the sceptre
  const rim = Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * 2 * Math.PI, x = Math.sin(a), y = Math.cos(a), k = y > 0 ? 0.9 + 0.12 * Math.abs(x) : 1 - 0.1 * Math.abs(x); return [0.295 * x * (y > 0 ? 1.0 : 0.98), 0.66 + (y > 0 ? 0.38 : 0.42) * y * k, 0.045, 0.032]; });
  parts.push([tube(rim), 0.012]);
  for (const s of [-1, 1]) {
    parts.push([tube([[-s * 0.15, 0.48, 0.115, 0.018], [s * 0.15, 0.88, 0.115, 0.018]]), 0.006], [T([[-s * 0.24, 0.56, 0.1, 0.012], [-s * 0.19, 0.45, 0.115, 0.018], [-s * 0.07, 0.42, 0.115, 0.012]]), 0.006], [tube([[s * 0.09, 0.9, 0.1, 0.013], [s * 0.21, 0.82, 0.1, 0.013]]), 0.006]);
    for (let i = 0; i < 9; i++) { const t = i / 8, p = [s * (0.12 + 0.3 * Math.sin(t * 2.2)), 0.2 + 0.95 * t, 0.03], a = 0.35 + t * 0.5; for (const q of [1, -0.55]) { const d = [s * q * Math.sin(a + 0.4), Math.cos(a) * 0.9, 0.1]; parts.push([lock(spline([[...p, 0.018, 0, 0, 1], [...V.mad(p, d, 0.09), 0.03, 0, 0, 1], [...V.mad(p, d, 0.2), 0.008, 0, 0, 1]], 8), { strands: 2, high: 0.5, cut: 0.1 }), 0.004]); } }
    parts.push([T(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [s * (0.12 + 0.3 * Math.sin(t * 2.2)), 0.2 + 0.95 * t, 0.025, 0.015]; }), 3), 0.006]);
    parts.push([volute([s * 0.2, 0.16, 0.07], 0.12, 1.5, s > 0 ? 0 : Math.PI, [1, 0, 0], [0, 1, 0], 0.04, s), 0.015]);
  }
  parts.push([tube([[0, 0.42, 0.13, 0.014], [0, 0.92, 0.13, 0.016]]), 0.005], [sphere([0, 0.95, 0.13], 0.032), 0.006]);
  // the crown
  const y = 1.1;
  parts.push([T([[-0.17, y, 0.05, 0.035], [-0.09, y - 0.02, 0.13, 0.035], [0, y - 0.03, 0.155, 0.035], [0.09, y - 0.02, 0.13, 0.035], [0.17, y, 0.05, 0.035]]), 0.01], [ellipsoid([0, y + 0.13, 0.04], [0.16, 0.14, 0.1]), 0.012], [sphere([0, y + 0.3, 0.05], 0.036), 0.012], [box([0, y + 0.38, 0.05], [0.012, 0.055, 0.012], 0.004), 0.006], [box([0, y + 0.385, 0.05], [0.04, 0.012, 0.012], 0.004), 0.004]);
  for (const [x, z] of [[-0.18, 0.05], [-0.1, 0.12], [0, 0.145], [0.1, 0.12], [0.18, 0.05]]) parts.push([T([[x, y, z, 0.02], [x * 1.12, y + 0.15, z * 1.08, 0.021], [x * 0.45, y + 0.27, 0.08, 0.016]]), 0.006]);
  f = add(f, parts);
  return bounded(intersect(f, plane([0, 0, 0], [0, 0, -1]), 0.004), [-0.55, 0, -0.01, 0.55, 1.62, 0.32]);
}

export const BRONZES = { 'trinity-prow': { make: prow, high: 0.62, title: 'Нос галеры на обелиске Троицкого моста' }, 'trinity-arms': { make: arms, high: 1.5, title: 'Герб на обелиске Троицкого моста' } };
export const build = ({ part }) => BRONZES[part].make();
