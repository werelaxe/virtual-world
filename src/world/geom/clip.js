/**
 * Splitting triangles along iso-lines of one of their vertex attributes.
 *
 * Roofs with a curved or broken section (mansard, barrel, dome fallback) and arched bridge decks are built
 * flat first, with a per-vertex parameter (skeleton time, distance along the bridge axis); the triangles are
 * then cut at chosen values of that parameter so that the real height function can be applied to vertices that
 * are close enough together. Cuts on an edge shared by two triangles land on bit-identical points, so the mesh
 * stays watertight.
 *
 * Every triangle is cut on its own into the bands between the levels, and each band is one convex polygon made into a
 * fan: the triangles go with the number of bands crossed. (Cutting the triangles of one level again at the next doubles
 * their slivers: a deck of 600 m under a grid of 2.4 m came to 447 000 triangles, now some 10 000.)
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
  const S = stride;
  const tri = S * 3;
  const n = levels.length;
  const eps = 1e-9;
  let out = null;
  // What is left above the last cut (a convex polygon), and the piece below it: S numbers a corner.
  let rest = [];
  let above = [];
  const below = [];
  for (let i = 0; i < verts.length; i += tri) {
    let li = firstCut(verts, i, S, ci, levels, eps);
    if (li === n) {
      if (out) for (let k = 0; k < tri; k++) out.push(verts[i + k]);
      continue;
    }
    if (!out) out = verts.slice(0, i);
    const hi = Math.max(verts[i + ci], verts[i + S + ci], verts[i + 2 * S + ci]);
    rest.length = 0;
    for (let k = 0; k < tri; k++) rest.push(verts[i + k]);
    for (; li < n && hi > levels[li] + eps; li++) {
      const L = levels[li];
      below.length = 0;
      above.length = 0;
      for (let ia = 0; ia < rest.length; ia += S) {
        const ib = ia + S < rest.length ? ia + S : 0;
        const va = rest[ia + ci];
        const vb = rest[ib + ci];
        const sa = va < L - eps ? -1 : va > L + eps ? 1 : 0;
        const sb = vb < L - eps ? -1 : vb > L + eps ? 1 : 0;
        if (sa <= 0) for (let c = 0; c < S; c++) below.push(rest[ia + c]);
        if (sa >= 0) for (let c = 0; c < S; c++) above.push(rest[ia + c]);
        if (sa * sb < 0) {
          // Interpolate from the lower end, so that both triangles sharing this edge compute the same point.
          const p = va < vb ? ia : ib;
          const q = va < vb ? ib : ia;
          const f = (L - rest[p + ci]) / (rest[q + ci] - rest[p + ci]);
          for (let c = 0; c < S; c++) {
            const v = c === ci ? L : rest[p + c] + (rest[q + c] - rest[p + c]) * f;
            below.push(v);
            above.push(v);
          }
        }
      }
      // a level within eps of the one before cuts nothing off
      if (below.length < tri || above.length < tri) continue;
      fan(out, below, S);
      const t = rest;
      rest = above;
      above = t;
    }
    fan(out, rest, S);
  }
  return out || verts;
}

/** A convex polygon (S numbers a corner) as triangles around its first corner. */
function fan(out, poly, S) {
  for (let k = S; k + S < poly.length; k += S) {
    for (let c = 0; c < S; c++) out.push(poly[c]);
    for (let c = 0; c < 2 * S; c++) out.push(poly[k + c]);
  }
}

/** Index of the first level that runs through the triangle at `i`, or the number of levels when none does. */
function firstCut(v, i, S, ci, levels, eps) {
  const v0 = v[i + ci];
  const v1 = v[i + S + ci];
  const v2 = v[i + 2 * S + ci];
  const lo = Math.min(v0, v1, v2);
  const hi = Math.max(v0, v1, v2);
  let a = 0;
  let b = levels.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (lo >= levels[m] - eps) a = m + 1;
    else b = m;
  }
  return a < levels.length && hi > levels[a] + eps ? a : levels.length;
}
