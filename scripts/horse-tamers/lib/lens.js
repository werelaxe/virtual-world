/**
 * A magnifying glass for the caster: the lattice has one cell size for the whole group, too wide for the eyelids of a man 2.3 m high.
 * `lens` bends space so that the ball of `r` metres round `c` is cast `m` times larger, with a smooth passage outwards; the mesh is bent
 * back afterwards (`unbend`), so that there is no seam and the cells of a head are `m` times smaller than those of a horse's flank.
 */
import { V } from './sdf.js';

/** The radial map of a lens: lattice radius -> { r: radius in the world, a: dr/dρ }. */
function radial({ r: r0, m, w = 0.5 }) {
  const p0 = m * r0, q = 1 / m, far = (1 - q) * (p0 + w / 2);
  const at = (p) => {
    if (p <= p0) return [p * q, q];
    const t = (p - p0) / w;
    return t >= 1 ? [p - far, 1] : [p * q + (1 - q) * w * (t * t * t - t * t * t * t / 2), q + (1 - q) * t * t * (3 - 2 * t)];
  };
  return { at, far };
}

/** The field of `field` seen through the lens `{ c, r, m, w? }`. It never grows faster than a true distance, so the band is safe. */
export function lens(field, L) {
  const { at, far } = radial(L), [cx, cy, cz] = L.c;
  const wrap = (f) => {
    const g = (x, y, z, lim) => {
      const dx = x - cx, dy = y - cy, dz = z - cz, p = Math.sqrt(dx * dx + dy * dy + dz * dz), k = p > 1e-9 ? at(p)[0] / p : 1 / L.m;
      return f(cx + dx * k, cy + dy * k, cz + dz * k, lim);
    };
    g.b = field.b.map((v, i) => v + (i < 3 ? -far : far));
    g.slack = f.slack || 0;
    return g;
  };
  const g = wrap(field);
  if (field.local) g.local = (c, r) => { const [p] = unbend([...c], null, L); return wrap(field.local(p, r)); };
  return g;
}

/** Bend positions (and normals) of a mesh cast through `L` back into the world, in place; returns `[pos, nrm]`. */
export function unbend(pos, nrm, L) {
  const { at } = radial(L), c = L.c;
  for (let i = 0; i < pos.length; i += 3) {
    const d = [pos[i] - c[0], pos[i + 1] - c[1], pos[i + 2] - c[2]], p = Math.hypot(...d);
    if (p < 1e-9) continue;
    const [r, a] = at(p), k = r / p;
    if (nrm) { // gradients go through the inverse of the map
      const s = (nrm[i] * d[0] + nrm[i + 1] * d[1] + nrm[i + 2] * d[2]) / (p * p), n = V.norm([0, 1, 2].map((j) => (nrm[i + j] - s * d[j]) / k + s * d[j] / a));
      for (let j = 0; j < 3; j++) nrm[i + j] = n[j];
    }
    for (let j = 0; j < 3; j++) pos[i + j] = c[j] + d[j] * k;
  }
  return [pos, nrm];
}
