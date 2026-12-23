/**
 * Casting with a finer head: below the plane `split` the clay is cut into cells of `cell` metres, above it into cells
 * half as wide, and the two lattices are joined in the plane without a gap (dual contouring over a two-level octree: every
 * crossed edge of the finer lattice in the plane joins its two fine cells above with the one or two coarse cells below).
 * Eyelids and lips are two millimetres wide: at 2.5 mm they break into teeth.
 */
import { makeGrid, rootsOf, mergeBlocks, surfaceNets, closeBand } from '../../horse-tamers/lib/mesh.js';

const ROOT = 64;

/** `pool` from horse-tamers/lib/pool.js. Returns `{ pos, nrm, ao, idx, dropped }` like its `polygonise`. `field`: the same field, built here, to close gaps of the band (`closeBand`). `limit`: the most vertices the file can hold; more throws before the long last pass. */
export async function castSplit(pool, { bounds, cell, split, safety = 2, aoRadii = null, field = null, limit = Infinity }) {
  const A = makeGrid(bounds, cell), J = Math.round((split - A.o[1]) / cell);
  const B = { o: A.o, h: cell / 2, n: A.n.map((v) => v * 2), nb: A.n.map((v) => v / 8 + 1) };
  const sample = async (grid, keep) => {
    const all = rootsOf(grid), roots = [];
    for (let i = 0; i < all.length; i += 3) if (keep(all[i + 1])) roots.push([all[i], all[i + 1], all[i + 2]]);
    const jobs = [];
    for (let i = 0; i < roots.length; i += 12) jobs.push(() => ({ op: 'sample', grid, roots: roots.slice(i, i + 12).flat(), opts: { safety, slack: 0 } }));
    const maps = [];
    await pool.run(jobs, (r, i) => { const m = new Map(); r.keys.forEach((k, n) => m.set(k, r.arrays[n])); m.evals = r.evals; maps[i] = m; });
    return mergeBlocks(maps);
  };
  const coarseBlocks = await sample(A, (j) => j <= J), blocks = await sample(B, (j) => j + ROOT >= 2 * J - 2);
  if (field) {
    // each lattice only on its own side of the plane: `closeBand` follows the surface wherever it goes, so a lid of air ends its way
    const under = A.o[1] + (J + 2.5) * cell, over = B.o[1] + (2 * J - 3.5) * B.h;
    closeBand((x, y, z) => (y < under ? field(x, y, z) : 1), A, coarseBlocks);
    closeBand((x, y, z) => (y > over ? field(x, y, z) : 1), B, blocks);
  }
  const low = surfaceNets(A, coarseBlocks, (i, j) => j < J), high = surfaceNets(B, blocks, (i, j, k, a) => j > 2 * J || (a === 1 && j === 2 * J));

  const many = (low.idx.length + high.idx.length) / 6 * 1.01, least = many / limit;      // half as many vertices as triangles
  if (least > 1) throw new Error(`${Math.round(many)} vertices are too many: cast again with --cell=${(Math.ceil(cell * 1e4 * Math.sqrt(least) + 0.5) / 10).toFixed(1)}`);

  // the seam: the edges along x and z of the fine lattice in the plane
  const nl = low.pos.length / 3, nh = high.pos.length / 3, more = [], moreGrad = [], extra = new Map(), seam = [];
  let dropped = low.dropped + high.dropped;
  const coarse = (i, k, p, up) => {
    const have = low.at(i, J - 1, k);
    if (have >= 0) return have;
    const key = `${i},${k}`;
    if (!extra.has(key)) { extra.set(key, nl + nh + more.length / 3); more.push(p[0], p[1] - cell * 0.2, p[2]); moreGrad.push(...up); }
    return extra.get(key);
  };
  const bs = 16, by = Math.floor((2 * J) / bs), jr = (2 * J) % bs, nbx = B.nb[0], nby = B.nb[1];
  for (const [key, src] of blocks) {
    if (Math.floor(key / nbx) % nby !== by) continue;
    const bx = key % nbx, bz = Math.floor(key / (nbx * nby));
    for (let k = 0; k < bs; k++) for (let i = 0; i < bs; i++) {
      const gi = bx * bs + i, gk = bz * bs + k, v0 = src[i + bs * (jr + bs * k)];
      if (v0 !== v0) continue;
      for (const a of [0, 2]) {
        const v1 = a === 0 ? high.value(gi + 1, 2 * J, gk) : high.value(gi, 2 * J, gk + 1);
        if (v1 !== v1 || (v0 < 0) === (v1 < 0)) continue;
        const t = v0 / (v0 - v1), p = [B.o[0] + (gi + (a === 0 ? t : 0)) * B.h, B.o[1] + 2 * J * B.h, B.o[2] + (gk + (a === 2 ? t : 0)) * B.h];
        const up = a === 0 ? [Math.sign(v1 - v0), 0, 0] : [0, 0, Math.sign(v1 - v0)];
        // the ring of cells round the edge: the fine ones above, the coarse ones below
        const side = (d) => (a === 0 ? [gi, gk + d] : [gi + d, gk]);
        const [i0, k0] = side(-1), [i1, k1] = side(0);
        const h0 = high.at(i0, 2 * J, k0), h1 = high.at(i1, 2 * J, k1);
        if (h0 < 0 || h1 < 0) { dropped++; continue; }
        const c0 = coarse(i0 >> 1, k0 >> 1, p, up), c1 = coarse(i1 >> 1, k1 >> 1, p, up);
        const ring = [h0 + nl, h1 + nl, c1, c0], flip = (v0 < 0) === (a === 0);
        const tri = (x, y, z) => { if (x !== y && y !== z && x !== z) seam.push(...(flip ? [x, y, z] : [x, z, y])); };
        tri(ring[0], ring[1], ring[2]);
        tri(ring[0], ring[2], ring[3]);
      }
    }
  }

  const nv = nl + nh + more.length / 3, pos = new Float32Array(nv * 3), grad = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), ao = aoRadii ? new Float32Array(nv * aoRadii.length) : null;
  pos.set(low.pos); pos.set(high.pos, nl * 3); pos.set(more, (nl + nh) * 3);
  grad.set(low.grad); grad.set(high.grad, nl * 3); grad.set(moreGrad, (nl + nh) * 3);
  const parts = [];
  for (const [from, to, h] of [[0, nl, cell], [nl, nl + nh, cell / 2], [nl + nh, nv, cell]]) for (let a = from; a < to; a += 40000) parts.push([a, Math.min(to, a + 40000), h]);
  await pool.run(parts.map(([a, b, h]) => () => ({ op: 'refine', pos: pos.slice(a * 3, b * 3), grad: grad.slice(a * 3, b * 3), opts: { maxMove: h * 0.7, eps: h * 0.45, aoRadii, block: h * 17 } })), (r, i) => {
    const a = parts[i][0];
    pos.set(r.pos, a * 3); nrm.set(r.nrm, a * 3);
    if (ao) ao.set(r.ao, a * aoRadii.length);
  }, (m) => [m.pos.buffer, m.grad.buffer]);

  const idx = new Uint32Array(low.idx.length + high.idx.length + seam.length);
  idx.set(low.idx);
  for (let i = 0; i < high.idx.length; i++) idx[low.idx.length + i] = high.idx[i] + nl;
  idx.set(seam, low.idx.length + high.idx.length);
  return { pos, nrm, ao, idx, dropped, seam: seam.length / 3 };
}
