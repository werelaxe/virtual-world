/**
 * Hipped roof bands for palace blocks round a courtyard (Nevsky ensemble). Pure, worker-safe.
 *
 * `hipBand(g, eave, ridge, yE, yR)` skins the slope between an eave ring (the top of a wall, any number of
 * points, any winding) and a ridge ring (usually an inward offset of a simpler plan) by joining every eave
 * point to its closest point on the ridge and filling round the ridge corners, so rounded or faceted eaves
 * meet a sharp ridge like hips. Every triangle is turned to face up. Use it twice for a courtyard block: the
 * street eaves to the ridge, then the courtyard eaves to the same ridge.
 */

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Closest point of a closed polygon: `{ p, j, t, s }` (edge j, fraction t, arc length s from point 0). */
export function closestOnRing(poly, q) {
  let best = null, acc = 0;
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j], b = poly[(j + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const len = Math.sqrt(l2);
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2)) : 0;
    const p = [a[0] + dx * t, a[1] + dz * t];
    const d = dist(p, q);
    if (!best || d < best.d) best = { p, j, t, d, s: acc + len * t };
    acc += len;
  }
  best.perimeter = acc;
  return best;
}

/** A triangle `[x, y, z]` x3 drawn so that its normal points up. */
export function upTri(g, a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) < 1e-6) return;
  if (ny >= 0) g.face([a, b, c]);
  else g.face([a, c, b]);
}

/**
 * The roof slope between `eave` (at height `yE`) and `ridge` (at `yR`), both `[[x, z], ...]` closed rings.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {number[][]} eave @param {number[][]} ridge @param {number} yE @param {number} yR
 */
export function hipBand(g, eave, ridge, yE, yR) {
  const nq = ridge.length;
  const P3 = (p, y) => [p[0], y, p[1]];
  const proj = eave.map((p) => closestOnRing(ridge, p));
  for (let i = 0; i < eave.length; i++) {
    const a = eave[i], b = eave[(i + 1) % eave.length];
    const pa = proj[i], pb = proj[(i + 1) % eave.length];
    const per = pa.perimeter;
    const fwd = (((pb.s - pa.s) % per) + per) % per;
    const back = per - fwd;
    // the ridge corners passed between the two projections, the short way round
    const mids = [];
    if (pa.j !== pb.j || (fwd > 1e-6 && fwd > per / 2)) {
      if (fwd <= back) {
        for (let j = (pa.j + 1) % nq, guard = 0; guard < nq; j = (j + 1) % nq, guard++) {
          mids.push(ridge[j]);
          if (j === pb.j) break;
        }
      } else {
        for (let j = pa.j, guard = 0; guard < nq; j = (j + nq - 1) % nq, guard++) {
          if (j === pb.j) break;
          mids.push(ridge[j]);
        }
      }
    }
    const top = [pa.p, ...mids, pb.p];
    const poly = [P3(a, yE), P3(b, yE), ...top.reverse().map((p) => P3(p, yR))];
    for (let t = 1; t < poly.length - 1; t++) upTri(g, poly[0], poly[t], poly[t + 1]);
  }
}
