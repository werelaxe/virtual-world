/**
 * Flesh without joints: the limbs, the neck and the trunk of a figure are meshes of their own that pass into one another,
 * and where they meet the shading breaks (a shoulder reads as a ball in a socket, the neck as a collar). `fuse` lays the
 * soft fillet of a modeller over every such seam: the vertices of both meshes within `k` of the other surface move out to
 * the smooth union of the two and take the normal of it, so the seam disappears in the light. No triangle is added.
 *
 * The other surface is taken from its vertices (a moving average of the tangent planes near a point), which is exact
 * enough for meshes sampled finer than `k`.
 */

/** Read vertices `from`..`to` of a Geo within a box grown by `m`. */
function take(g, [from, to], box, m) {
  const list = [];
  for (let i = from; i < to; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
    if (box && (x < box[0] - m || x > box[3] + m || y < box[1] - m || y > box[4] + m || z < box[2] - m || z > box[5] + m)) continue;
    list.push(i, x, y, z, g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
  }
  return list;
}

function boxOf(g, [from, to]) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = from; i < to; i++) {
    for (let c = 0; c < 3; c++) {
      const v = g.pos[i * 3 + c];
      if (v < b[c]) b[c] = v;
      if (v > b[c + 3]) b[c + 3] = v;
    }
  }
  return b;
}

/**
 * Join meshes already written into `g`.
 * @param {import('../geo.js').Geo} g
 * @param {Array<{a: number[], b: number[], k: number, at?: number[], r?: number}>} pairs ranges of vertices `[from, to)` of
 *   the two meshes, and the width of the join in the units of `g` (metres); `at`, `r` keep it to a ball round the joint (a
 *   forearm lying on the belly is not joined to it)
 */
export function fuse(g, pairs) {
  /** @type {Map<number, number[]>} vertex -> displacement and the sum of the gradients */
  const moved = new Map();
  for (const { a, b, k, at, r } of pairs) {
    if (!(k > 0) || a[1] <= a[0] || b[1] <= b[0]) continue;
    const A = take(g, a, boxOf(g, b), k), B = take(g, b, boxOf(g, a), k * 1.6), e2 = (k * 0.14) ** 2, reach = (k * 1.5) ** 2;
    for (const [P, Q] of [[A, B], [B, A]]) {
      for (let i = 0; i < P.length; i += 7) {
        const x = P[i + 1], y = P[i + 2], z = P[i + 3];
        let hold = 1;
        if (at) {
          hold = (r - Math.hypot(x - at[0], y - at[1], z - at[2])) / (0.3 * r);
          if (hold <= 0) continue;
          if (hold > 1) hold = 1;
        }
        let w = 0, d = 0, nx = 0, ny = 0, nz = 0, near = Infinity;
        for (let j = 0; j < Q.length; j += 7) {
          const dx = x - Q[j + 1], dy = y - Q[j + 2], dz = z - Q[j + 3], q = dx * dx + dy * dy + dz * dz;
          if (q > reach) continue;
          if (q < near) near = q;
          const v = 1 / ((q + e2) * (q + e2));
          w += v;
          d += v * (dx * Q[j + 4] + dy * Q[j + 5] + dz * Q[j + 6]);
          nx += v * Q[j + 4];
          ny += v * Q[j + 5];
          nz += v * Q[j + 6];
        }
        if (!w || near > reach) continue;
        d /= w;
        if (d >= k || d <= -k) continue;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;
        // two skins that face each other across a gap (an arm hanging beside the flank) are left alone
        const face = P[i + 4] * nx + P[i + 5] * ny + P[i + 6] * nz;
        let on = (face + 0.6) / 0.6;
        on = (on < 0 ? 0 : on > 1 ? 1 : on * on * (3 - 2 * on)) * hold;
        if (!on) continue;
        const h = k - Math.abs(d), own = 0.5 + (0.5 * d) / k;
        const gx = own * P[i + 4] + (1 - own) * nx, gy = own * P[i + 5] + (1 - own) * ny, gz = own * P[i + 6] + (1 - own) * nz;
        const t = (on * h * h) / (4 * k) / Math.max(0.3, gx * gx + gy * gy + gz * gz);
        let m = moved.get(P[i]);
        if (!m) moved.set(P[i], (m = [0, 0, 0, P[i + 4], P[i + 5], P[i + 6]]));
        m[0] += gx * t;
        m[1] += gy * t;
        m[2] += gz * t;
        m[3] += on * (gx - P[i + 4]);
        m[4] += on * (gy - P[i + 5]);
        m[5] += on * (gz - P[i + 6]);
      }
    }
  }
  for (const [i, m] of moved) {
    const l = Math.hypot(m[3], m[4], m[5]);
    for (let c = 0; c < 3; c++) {
      g.pos[i * 3 + c] += m[c];
      if (l > 1e-4) g.nrm[i * 3 + c] = m[3 + c] / l;
    }
  }
  return moved.size;
}
