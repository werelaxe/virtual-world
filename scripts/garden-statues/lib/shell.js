/**
 * A sheet of triangles as clay: the field of a skin of even thickness round a mesh, with rounded edges. It is what turns
 * a mantle laid by mantle.js (or any open mesh) into something that can be joined to a body and polygonised.
 */

const LEAF = 4;

/** Boxes round boxes over the triangles: `node` holds six numbers a node, `kid` the first child or the first triangle. */
function tree(pos, idx) {
  const n = idx.length / 3, mid = new Float32Array(n * 3), order = new Uint32Array(n), box = [], kid = [], count = [];
  for (let t = 0; t < n; t++) { order[t] = t; for (let k = 0; k < 3; k++) { const a = pos[idx[t * 3] * 3 + k], b = pos[idx[t * 3 + 1] * 3 + k], c = pos[idx[t * 3 + 2] * 3 + k]; mid[t * 3 + k] = (Math.min(a, b, c) + Math.max(a, b, c)) / 2; } }
  const fresh = () => { box.push(0, 0, 0, 0, 0, 0); kid.push(0); count.push(0); return kid.length - 1; };
  const build = (me, from, to) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = from; i < to; i++) for (let c = 0; c < 3; c++) {
      const v = idx[order[i] * 3 + c] * 3, x = pos[v], y = pos[v + 1], z = pos[v + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    box[me * 6] = x0; box[me * 6 + 1] = y0; box[me * 6 + 2] = z0; box[me * 6 + 3] = x1; box[me * 6 + 4] = y1; box[me * 6 + 5] = z1;
    if (to - from <= LEAF) { kid[me] = from; count[me] = to - from; return; }
    const k = x1 - x0 > y1 - y0 && x1 - x0 > z1 - z0 ? 0 : y1 - y0 > z1 - z0 ? 1 : 2, half = (from + to) >> 1;
    // the median along the longest side (quickselect, no randomness)
    let lo = from, hi = to - 1;
    while (lo < hi) {
      const p = mid[order[(lo + hi) >> 1] * 3 + k];
      let i = lo, j = hi;
      while (i <= j) { while (mid[order[i] * 3 + k] < p) i++; while (mid[order[j] * 3 + k] > p) j--; if (i <= j) { const q = order[i]; order[i] = order[j]; order[j] = q; i++; j--; } }
      if (half <= j) hi = j; else if (half >= i) lo = i; else break;
    }
    const c = fresh(); fresh();
    kid[me] = c;
    build(c, from, half); build(c + 1, half, to);
  };
  build(fresh(), 0, n);
  return { order, box: Float32Array.from(box), kid: Int32Array.from(kid), count: Uint8Array.from(count) };
}

/**
 * @param {{pos: Float32Array, idx: Uint32Array, r?: Float32Array}} mesh `r` is the half thickness at every vertex
 * @param {number} [half] half the thickness in metres where the mesh gives none
 * @param {{close?: number}} [o] `close`: where two parts of the sheet face each other with less than half of this between them, the gap is filled and its
 *   floor rounded (a smooth union of the wall on this side with the wall on the other). A knife slit under a lap is narrower than a cell of the cast and comes out as a row of teeth
 */
export function shell(mesh, half = 0.0045, { close = 0 } = {}) {
  const { pos, idx, r } = mesh, T = tree(pos, idx), { order, box, kid, count } = T, stack = new Int32Array(128);
  let last = 0, hit = 0, wa = 0, wb = 0;
  // squared distance to a triangle, the weights of the nearest point are left in wa, wb (Ericson, Real-Time Collision Detection)
  const near = (t, x, y, z) => {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az;
    const px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz;
    let s, t2;
    if (d1 <= 0 && d2 <= 0) { s = 0; t2 = 0; } else {
      const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv;
      const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d3 >= 0 && d4 <= d3) { s = 1; t2 = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { s = d1 / (d1 - d3 || 1e-30); t2 = 0; } else if (d6 >= 0 && d5 <= d6) { s = 0; t2 = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { s = 0; t2 = d2 / (d2 - d6 || 1e-30); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t2 = (d4 - d3) / (d4 - d3 + d5 - d6 || 1e-30); s = 1 - t2; } else { const q = 1 / (va + vb + vc || 1e-30); s = vb * q; t2 = vc * q; }
    }
    wa = s; wb = t2;
    const ex = px - s * ux - t2 * vx, ey = py - s * uy - t2 * vy, ez = pz - s * uz - t2 * vz;
    return ex * ex + ey * ey + ez * ez;
  };
  const toBox = (n, x, y, z) => { const q = n * 6, dx = x < box[q] ? box[q] - x : x > box[q + 3] ? x - box[q + 3] : 0, dy = y < box[q + 1] ? box[q + 1] - y : y > box[q + 4] ? y - box[q + 4] : 0, dz = z < box[q + 2] ? box[q + 2] - z : z > box[q + 5] ? z - box[q + 5] : 0; return dx * dx + dy * dy + dz * dz; };
  const seek = (roots, x, y, z) => {
    let best = near(last, x, y, z), sa = wa, sb = wb;
    hit = last;
    for (let q = 0; q < roots.length; q++) {
      if (toBox(roots[q], x, y, z) >= best) continue;
      let top = 0; stack[top++] = roots[q];
      while (top) {
        const n = stack[--top];
        if (toBox(n, x, y, z) >= best) continue;
        if (count[n]) { for (let i = kid[n], e = i + count[n]; i < e; i++) { const t = order[i], d = near(t, x, y, z); if (d < best) { best = d; hit = t; sa = wa; sb = wb; } } continue; }
        const l = kid[n], dl = toBox(l, x, y, z), dr = toBox(l + 1, x, y, z);
        if (dl < dr) { if (dr < best) stack[top++] = l + 1; stack[top++] = l; } else { if (dl < best) stack[top++] = l; stack[top++] = l + 1; }
      }
    }
    last = hit; wa = sa; wb = sb;
    return Math.sqrt(best);
  };
  const thick = () => (r ? r[idx[hit * 3]] * (1 - wa - wb) + r[idx[hit * 3 + 1]] * wa + r[idx[hit * 3 + 2]] * wb : half);
  let rmax = half;
  if (r) { rmax = 0; for (const v of r) if (v > rmax) rmax = v; }
  // the wall across the gap: the nearest triangle that lies the other way from here than the nearest one of all (what lies aside counts as further off)
  const across = (roots, x, y, z, most) => {
    const t0 = hit, a = idx[t0 * 3] * 3, b = idx[t0 * 3 + 1] * 3, c = idx[t0 * 3 + 2] * 3, s = 1 - wa - wb, nx = pos[a] * s + pos[b] * wa + pos[c] * wb - x, ny = pos[a + 1] * s + pos[b + 1] * wa + pos[c + 1] * wb - y, nz = pos[a + 2] * s + pos[b + 2] * wa + pos[c + 2] * wb - z, l = Math.hypot(nx, ny, nz) || 1;
    // a box that lies wholly on the near side can only hold what counts as more than twice as far
    const same = (n) => { const q = n * 6; return (nx > 0 ? nx * (box[q] - x) : nx * (box[q + 3] - x)) + (ny > 0 ? ny * (box[q + 1] - y) : ny * (box[q + 4] - y)) + (nz > 0 ? nz * (box[q + 2] - z) : nz * (box[q + 5] - z)) >= 0; };
    let best = most;
    for (let q = 0; q < roots.length; q++) {
      let top = 0; stack[top++] = roots[q];
      while (top) {
        const n = stack[--top], away2 = toBox(n, x, y, z);
        if (away2 >= best * best || (away2 * 4.88 >= best * best && same(n))) continue;
        if (!count[n]) { stack[top++] = kid[n]; stack[top++] = kid[n] + 1; continue; }
        for (let i = kid[n], e = i + count[n]; i < e; i++) {
          const t = order[i], d = Math.sqrt(near(t, x, y, z)); if (d >= best) continue;
          const p = idx[t * 3] * 3, g = idx[t * 3 + 1] * 3, h = idx[t * 3 + 2] * 3, u = 1 - wa - wb, qx = pos[p] * u + pos[g] * wa + pos[h] * wb - x, qy = pos[p + 1] * u + pos[g + 1] * wa + pos[h + 1] * wb - y, qz = pos[p + 2] * u + pos[g + 2] * wa + pos[h + 2] * wb - z, away = Math.max(0, 0.55 + (qx * nx + qy * ny + qz * nz) / (l * (d || 1e-9))), far = d * (1 + 4 * away * away);
          if (far < best) best = far;
        }
      }
    }
    return best;
  };
  const make = (roots) => {
    const f = !close ? (x, y, z) => { const d = seek(roots, x, y, z); return d - thick(); } : (x, y, z) => {
      const d = seek(roots, x, y, z), w = thick(); const g = d - w; if (g > 0.45 * close || g < -0.4 * w) return g;
      const m = across(roots, x, y, z, d + close), h = (close - (m - d)) * (g < 0.3 * close ? 1 : (0.45 - g / close) / 0.15);
      return h <= 0 ? d - w : d - w - h * h / (4 * close);
    };
    f.b = [0, 1, 2, 3, 4, 5].map((k) => box[k] + (k < 3 ? -rmax : rmax));
    // a lighter field for a ball: the parts of the tree that can hold the nearest triangle of any point in it
    f.local = (c, rad) => {
      const reach = (seek(roots, c[0], c[1], c[2]) + 2 * rad + rmax + close) ** 2, out = [], s = [...roots];
      while (s.length) { const n = s.pop(); if (toBox(n, c[0], c[1], c[2]) > reach) continue; if (count[n]) { out.push(n); continue; } const q = n * 6, big = Math.max(box[q + 3] - box[q], box[q + 4] - box[q + 1], box[q + 5] - box[q + 2]); if (big < rad) out.push(n); else s.push(kid[n], kid[n] + 1); }
      return out.length < 48 ? make(out) : f;
    };
    return f;
  };
  return make([0]);
}
