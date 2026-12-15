/**
 * Splitting triangles along iso-lines of one of their vertex attributes.
 *
 * Roofs with a curved or broken section (mansard, barrel, dome fallback) and arched bridge decks are built
 * flat first, with a per-vertex parameter (skeleton time, distance along the bridge axis); the triangles are
 * then cut at chosen values of that parameter so that the real height function can be applied to vertices that
 * are close enough together. Cuts on an edge shared by two triangles land on bit-identical points, so the mesh
 * stays watertight.
 */

/**
 * @param {number[]} verts triangle soup: `stride` numbers per vertex, three vertices per triangle
 * @param {number} stride
 * @param {number} ci index of the component to cut along
 * @param {ArrayLike<number>} levels ascending cut values
 * @returns {number[]} new triangle soup (same layout, same winding); the input when nothing was cut
 */
export function clipTrianglesByLevels(verts, stride, ci, levels) {
  if (!levels || levels.length === 0) return verts;
  let cur = verts;
  const S = stride;
  const tri = S * 3;
  const eps = 1e-9;
  const below = [];
  const above = [];
  const scratch = [];
  for (let li = 0; li < levels.length; li++) {
    const L = levels[li];
    let out = null;
    for (let i = 0; i < cur.length; i += tri) {
      const v0 = cur[i + ci];
      const v1 = cur[i + S + ci];
      const v2 = cur[i + 2 * S + ci];
      const lo = Math.min(v0, v1, v2);
      const hi = Math.max(v0, v1, v2);
      if (hi <= L + eps || lo >= L - eps) {
        if (out) for (let k = 0; k < tri; k++) out.push(cur[i + k]);
        continue;
      }
      if (!out) out = cur.slice(0, i);
      // Walk the triangle and emit the polygon below the level and the polygon above it. Entries of the
      // polygons are offsets into `cur` (>= 0) or into the scratch list of new points (< 0).
      below.length = 0;
      above.length = 0;
      scratch.length = 0;
      for (let a = 0; a < 3; a++) {
        const b = (a + 1) % 3;
        const ia = i + a * S;
        const ib = i + b * S;
        const va = cur[ia + ci];
        const vb = cur[ib + ci];
        const sa = va < L - eps ? -1 : va > L + eps ? 1 : 0;
        const sb = vb < L - eps ? -1 : vb > L + eps ? 1 : 0;
        if (sa <= 0) below.push(ia);
        if (sa >= 0) above.push(ia);
        if (sa * sb < 0) {
          // Interpolate from the lower end, so that both triangles sharing this edge compute the same point.
          const p = va < vb ? ia : ib;
          const q = va < vb ? ib : ia;
          const f = (L - cur[p + ci]) / (cur[q + ci] - cur[p + ci]);
          const base = scratch.length;
          for (let k = 0; k < S; k++) scratch.push(cur[p + k] + (cur[q + k] - cur[p + k]) * f);
          scratch[base + ci] = L;
          below.push(-base - 1);
          above.push(-base - 1);
        }
      }
      for (let side = 0; side < 2; side++) {
        const poly = side === 0 ? below : above;
        for (let k = 1; k + 1 < poly.length; k++) {
          for (let c3 = 0; c3 < 3; c3++) {
            const src = c3 === 0 ? poly[0] : poly[k + c3 - 1];
            if (src >= 0) for (let c = 0; c < S; c++) out.push(cur[src + c]);
            else for (let c = 0; c < S; c++) out.push(scratch[-src - 1 + c]);
          }
        }
      }
    }
    if (out) cur = out;
  }
  return cur;
}
