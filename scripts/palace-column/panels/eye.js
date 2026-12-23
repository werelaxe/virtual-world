/**
 * The All-Seeing Eye on the attic over the side of the arch: an eye in a triangle in rays, in a wreath of two great oak branches.
 * Read off the same photograph as `arch.js`. What the board leaves at zero is not there (`meta.cut`).
 */
import * as A from '../lib/arms.js';
import { hash } from '../lib/board.js';

export const size = { w: 2.2, h: 1.12 };
export const cut = true;

export default function eye(B) {
  const x = 0, y = 0.42, R = 0.3;
  // the branches: from the ribbon at the foot out and up on both sides, leaves with lobes over each other, acorns between them
  for (const s of [-1, 1]) for (let ring = 3; ring >= 0; ring--) for (let i = 0, n = 13 + ring * 2; i < n; i++) {
    const h = (k) => hash(i + ring * 40, s + 2, k), a = -80 + ((i + 0.5 * (ring % 2)) / (n - 1)) * 158, q = R * 0.98 + ring * 0.09 + 0.03 * h(2), g = a * A.D, px = x + s * Math.cos(g) * q * 1.18, py = y + Math.sin(g) * q * 0.96;
    if (py < 0.0 || py > 0.88) continue;
    const turn = a + 46 * (h(4) - 0.2);
    oak(B, px, py, s > 0 ? turn : 180 - turn, 0.2 + 0.05 * h(3), 0.05 + 0.05 * (3 - ring) * 0.6 + 0.04 * h(5));
    if (i % 3 === 1 && ring < 3) for (const o of [-1, 1]) B.egg(px + s * 0.05 + o * 0.02, py + 0.03 - o * 0.02, 0.021, 0.029, 0.045, { z: 0.13 });
  }
  // the disc in its two rims, the rays, the triangle and the eye
  B.egg(x, y, R, R, 0.11, { p: 9 }); A.rings(B, x, y, [[R * 0.97, 0.022, 0.03], [R * 0.86, 0.01, 0.014]]);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, q = i % 2 ? 0.8 : 0.72; B.fold([[x + Math.cos(a) * R * 0.3, y + Math.sin(a) * R * 0.3, 0.008, 0.022], [x + Math.cos(a) * R * q, y + Math.sin(a) * R * q, 0.012, 0.022]], { ends: 0.03, crease: 0.2 }); }
  const T = [[-0.125, -0.07], [0.125, -0.07], [0, 0.13]].map(([u, v]) => [x + u, y + v]);
  B.slab(T, { h: 0.15, round: 0.006 }); B.slab(A.inset(T, 0.02), { h: 0.135, round: 0.004, op: 'over' }); B.egg(x, y - 0.012, 0.055, 0.026, 0.022, { z: 0.135 }); B.egg(x, y - 0.012, 0.018, 0.018, 0.016, { z: 0.152 });
  B.groove([[x - 0.06, y + 0.012], [x, y + 0.03], [x + 0.06, y + 0.012]], 0.006, 0.012); B.groove([[x - 0.056, y - 0.03], [x, y - 0.045], [x + 0.056, y - 0.03]], 0.006, 0.01);
  // the ribbon that ties the branches
  for (const s of [-1, 1]) B.rod([[x + s * 0.02, 0.05, 0.035, 0.12], [x + s * 0.16, 0.09, 0.03, 0.1], [x + s * 0.3, 0.05, 0.022, 0.08]]);
}

/** An oak leaf: round lobes on both sides of a sunk rib, the tip curling out of the wall. */
function oak(B, x, y, dir, len, z) {
  B.place({ x, y, rot: dir - 90, z }, () => {
    const w = len * 0.36;
    B.lay([-w * 1.2, 0, w * 1.2, len], (u, v) => {
      const t = v / len, base = w * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.55 * (0.55 + 0.6 * t * (1.5 - t)), lob = Math.abs(Math.sin(t * Math.PI * 3.3 + 0.35)) ** 0.7, e = base * (0.62 + 0.5 * lob), q = Math.abs(u) / (e || 1e-9);
      if (q >= 1) return NaN;
      return 0.018 + 0.05 * t * t + 0.03 * Math.sqrt(1 - q * q) * (0.5 + 0.5 * lob) - 0.02 * Math.exp(-((u / (w * 0.1)) ** 2));
    });
  });
}
