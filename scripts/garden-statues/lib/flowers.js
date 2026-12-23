/**
 * Carved flowers. A baroque garden rose is a ball or a cup of petals rolled one round the other, their rims turned
 * out, with a hole drilled in the heart that stays dark in any light.
 */
import { V, M3, ellipsoid, union, carve, cone, hash } from '../../horse-tamers/lib/sdf.js';

/**
 * A rose as one field. `axis` points out of the flower, `R` is its outer radius.
 * @param {{hole?: number, flat?: number, step?: number, deep?: number, petals?: number}} [o] `hole` radius of the drilled
 *   heart (share of R), `flat` height against width (1 = a ball), `step` angle between petal rims (radians),
 *   `deep` relief of the petals (share of R), `petals` lobes per turn
 */
export function rose(c, axis, R, seed = 0, o = {}) {
  const m = M3.alongY(axis, [0.3, 0.2, 1]);
  const [a0, a1, a2, a3, a4, a5, a6, a7, a8] = m;
  const [cx, cy, cz] = c;
  const hr = (o.hole ?? (0.24 + 0.1 * hash(seed, 24))) * R, flat = o.flat ?? (0.78 + 0.2 * hash(seed, 22));
  const step = o.step ?? (0.66 + 0.12 * hash(seed, 25)), deep = (o.deep ?? 0.2) * R, np = o.petals ?? (hash(seed, 7) > 0.5 ? 3 : 2);
  const phase = hash(seed, 3), lean = (hash(seed, 5) - 0.5) * 0.4;
  const ph1 = hash(seed, 6) * 6.28, ph2 = hash(seed, 8) * 6.28, ph3 = hash(seed, 9) * 6.28;
  const f = (x, y, z) => {
    const qx = x - cx, qy = y - cy, qz = z - cz;
    const px = a0 * qx + a3 * qy + a6 * qz + lean * R * 0.3, py = (a1 * qx + a4 * qy + a7 * qz) / flat, pz = a2 * qx + a5 * qy + a8 * qz;
    const rho = Math.sqrt(px * px + pz * pz), r = Math.sqrt(rho * rho + py * py);
    let d = r - R;
    if (d < 0.02) {
      const th = Math.atan2(rho, py), ang = Math.atan2(pz, px);
      // rings of petals: their rims wander, and every ring parts at its own places, so the petals overlap like tiles
      const s = (th + 0.09 * Math.cos(2 * ang + ph1) + 0.07 * Math.cos(3 * ang + ph2)) / step + phase, id = Math.floor(s), fr = s - id;
      // from the heart outwards: a gap, the rim of the next petal turned out, its long back falling away
      let v = fr < 0.28 ? fr / 0.28 : 1 - (fr - 0.28) / 0.72;
      v = fr < 0.28 ? v * v * (3 - 2 * v) : v * (2 - v) * 0.6 + v * 0.4;
      const c = Math.cos((ang * (np + (id & 1)) + id * 2.4 + ph3) * 0.5), lobe = 1 - (1 - c * c) ** 6;
      const fade = th > 2 ? Math.max(0, 1 - (th - 2) / 0.8) : 1;
      d += deep * (1 - v * (0.35 + 0.65 * lobe)) * fade;
      if (py > 0) { const h = hr - rho; const dd = Math.min(h, r - R * 0.3); if (dd > d) d = dd; }
    }
    return d * 0.55;
  };
  const B = R * 1.08 * Math.max(1, flat) + 0.003;              // (the field runs lower than the distance)
  f.b = [cx - B, cy - B, cz - B, cx + B, cy + B, cz + B];
  return f;
}

/** A small open flower: five round petals about a drilled eye. */
export function floret(c, axis, R, seed = 0) {
  const m = M3.alongY(axis, [0.2, 0.3, 1]), parts = [], ph = hash(seed, 3) * 72;
  for (let k = 0; k < 5; k++) {
    const a = (k * 72 + ph) * Math.PI / 180;
    parts.push(ellipsoid(V.add(c, M3.apply(m, [Math.cos(a) * R * 0.6, 0, Math.sin(a) * R * 0.6])), [R * 0.44, R * 0.34, R * 0.44], m));
  }
  return carve(union(R * 0.12, ...parts, ellipsoid(c, [R * 0.5, R * 0.42, R * 0.5], m)), [[cone(V.mad(c, axis, R * 0.05), V.mad(c, axis, R), R * 0.2), R * 0.08]]);
}

/** A leaf lying along `dir` with its face to `up`, cut by a midrib. */
export function leaf(c, dir, up, L, W) {
  const y = V.norm(dir), R = M3.alongY(y, up);
  const at = (a, b) => V.add(c, M3.apply(R, [0, a, b]));
  return carve(ellipsoid(c, [W, L, W * 0.42], R), [[cone(at(-L * 0.9, W * 0.5), at(L * 0.95, W * 0.36), W * 0.13), W * 0.12]]);
}

