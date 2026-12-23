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

/** An old garden flower seen as a ring: a thick scalloped rim of petals round a wide drilled heart. */
export function ringFlower(c, axis, R, seed = 0) {
  const m = M3.alongY(axis, [0.2, 0.3, 1]), n = 6 + Math.floor(3 * hash(seed, 5)), parts = [], ph = hash(seed, 3) * 6.28;
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.2832 + ph, g = 0.9 + 0.2 * hash(seed, 30 + k);
    parts.push(ellipsoid(V.add(c, M3.apply(m, [Math.cos(a) * R * 0.64, 0, Math.sin(a) * R * 0.64])), [R * 0.37 * g, R * 0.36, R * 0.37 * g], m));
  }
  return carve(union(R * 0.1, ...parts, ellipsoid(V.mad(c, axis, -R * 0.12), [R * 0.72, R * 0.36, R * 0.72], m)), [[cone(V.mad(c, axis, -R * 0.15), V.mad(c, axis, R), R * 0.25, R * 0.42), R * 0.12]]);
}

/** A heavy closed bud: a drop with two or three petals wrapped round it. */
export function bud(c, axis, R, seed = 0) {
  const m = M3.alongY(axis, [0.3, 0.2, 1]), at = (x, y, z) => V.add(c, M3.apply(m, [x * R, y * R, z * R]));
  const drop = union(R * 0.35, ellipsoid(at(0, -0.12, 0), [R * 0.86, R * 0.9, R * 0.86], m), cone(at(0, 0.2, 0), at(0, 0.95, 0), R * 0.5, R * 0.16));
  const cuts = [];
  // the edges of the outer petals wind up round the drop, each over the next
  for (let k = 0; k < 4; k++) {
    const a = k * 1.62 + hash(seed, 41 + k) * 0.7, q = (t) => { const b = a + 1.9 * t * t, y = -0.8 + 1.45 * t, r = 0.87 * Math.sqrt(Math.max(0.12, 1 - ((y + 0.12) / 0.94) ** 2)); return at(Math.cos(b) * r, y, Math.sin(b) * r); };
    for (let i = 0; i < 7; i++) cuts.push([cone(q(i / 7), q((i + 1) / 7), R * (0.05 + 0.05 * i / 7), R * (0.05 + 0.05 * (i + 1) / 7)), R * 0.09]);
  }
  return carve(drop, cuts);
}

/** An anemone: an open cup of broad petals in two rows, the outer ones turned back, round a button in a drilled ring. */
export function anemone(c, axis, R, seed = 0, { petals = 6 } = {}) {
  const m = M3.alongY(axis, [0.25, 0.3, 1]), at = (x, y, z) => V.add(c, M3.apply(m, [x * R, y * R, z * R])), parts = [], ph = hash(seed, 3) * 6.28;
  for (const [row, r, y, w, n] of [[0, 0.66, -0.06, 0.42, petals], [1, 0.42, 0.1, 0.32, petals - 1]]) for (let k = 0; k < n; k++) {
    const a = (k + 0.5 * row) / n * 6.2832 + ph, g = 0.92 + 0.16 * hash(seed, 50 + k + 10 * row), tilt = M3.mul(M3.fromAxes([Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]), M3.rotZ(row ? 34 : 14));
    // a petal is a flat egg, scooped inside, its rim higher than its foot
    parts.push(ellipsoid(at(Math.cos(a) * r, y, Math.sin(a) * r), [R * w * 0.98 * g, R * 0.2, R * w * 1.06 * g], M3.mul(m, tilt)));
  }
  const cup = carve(union(R * 0.05, ...parts, ellipsoid(at(0, -0.16, 0), [R * 0.6, R * 0.3, R * 0.6], m)), [[ellipsoid(at(0, 0.52, 0), [R * 0.46, R * 0.44, R * 0.46], m), R * 0.1]]);
  return union(R * 0.03, cup, ellipsoid(at(0, 0.1, 0), [R * 0.19, R * 0.17, R * 0.19], m));
}
