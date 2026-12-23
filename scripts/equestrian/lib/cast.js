/**
 * Casting: the clay of a group becomes one mesh. The whole is cut into cells of `cell` metres, the places where the eye
 * rests (a face, a hand, a bridle: balls `{ c, r }`) into cells half as wide, and the two lattices are joined without a gap
 * (dual contouring over a two-level octree: every crossed edge of the finer lattice on the border joins its fine cells with
 * the coarse ones round it; the plane of scripts/garden-statues/lib/cast.js, for a border of any shape).
 */
import { makeGrid, rootsOf, mergeBlocks, surfaceNets } from '../../horse-tamers/lib/mesh.js';

const BS = 16, ROOT = 64;

/** `pool`: scripts/horse-tamers/lib/pool.js. `say` hears how far it is. Returns `{ pos, nrm, ao, idx, dropped, seam }`. */
export async function castFine(pool, { bounds, cell, fine = [], safety = 2, aoRadii = null, say = () => {} }) {
  const A = makeGrid(bounds, cell), B = { o: A.o, h: cell / 2, n: A.n.map((v) => v * 2), nb: A.n.map((v) => v / 8 + 1) };
  // a coarse cell belongs to the fine part when its middle lies in one of the balls
  const inside = (i, j, k) => {
    const x = A.o[0] + (i + 0.5) * cell, y = A.o[1] + (j + 0.5) * cell, z = A.o[2] + (k + 0.5) * cell;
    for (const q of fine) if ((x - q.c[0]) ** 2 + (y - q.c[1]) ** 2 + (z - q.c[2]) ** 2 < q.r * q.r) return true;
    return false;
  };
  const sample = async (grid, keep) => {
    const all = rootsOf(grid), roots = [];
    for (let i = 0; i < all.length; i += 3) if (keep(all[i], all[i + 1], all[i + 2])) roots.push([all[i], all[i + 1], all[i + 2]]);
    const jobs = [];
    for (let i = 0; i < roots.length; i += 8) jobs.push(() => ({ op: 'sample', grid, roots: roots.slice(i, i + 8).flat(), opts: { safety, slack: cell } }));
    const maps = [];
    await pool.run(jobs, (r, i) => { const m = new Map(); r.keys.forEach((k, n) => m.set(k, r.arrays[n])); m.evals = r.evals; maps[i] = m; });
    return mergeBlocks(maps);
  };
  // the four cells round the lattice edge (i, j, k) along the axis a
  const round = (i, j, k, a, f) => {
    const b = (a + 1) % 3, c = (a + 2) % 3, q = [i, j, k], out = [];
    for (const [u, v] of [[-1, -1], [0, -1], [0, 0], [-1, 0]]) { const e = q.slice(); e[b] += u; e[c] += v; out.push(f(e[0], e[1], e[2])); }
    return out;
  };
  const low = surfaceNets(A, await sample(A, () => true), fine.length ? (i, j, k, a) => !round(i, j, k, a, inside).some(Boolean) : null);
  say(`${low.pos.length / 3} vertices of ${cell} m`);
  let pos = low.pos, grad = low.grad, idx = low.idx, dropped = low.dropped, seams = 0;
  const parts = [[0, low.pos.length / 3, cell]];
  if (fine.length) {
    const fineCell = (i, j, k) => inside(i >> 1, j >> 1, k >> 1);
    const blocks = await sample(B, (i, j, k) => {
      const half = (ROOT * B.h) / 2, x = B.o[0] + i * B.h + half, y = B.o[1] + j * B.h + half, z = B.o[2] + k * B.h + half;
      return fine.some((q) => Math.hypot(Math.max(0, Math.abs(x - q.c[0]) - half), Math.max(0, Math.abs(y - q.c[1]) - half), Math.max(0, Math.abs(z - q.c[2]) - half)) < q.r + 3 * cell);
    });
    const high = surfaceNets(B, blocks, (i, j, k, a) => round(i, j, k, a, fineCell).every(Boolean));
    const nl = low.pos.length / 3, nh = high.pos.length / 3, more = [], moreGrad = [], extra = new Map(), seam = [];
    dropped += high.dropped;
    say(`${nh} vertices of ${cell / 2} m`);
    const nbx = B.nb[0], nby = B.nb[1];
    for (const [key, src] of blocks) {
      const bx = key % nbx, by = Math.floor(key / nbx) % nby, bz = Math.floor(key / (nbx * nby));
      for (let k = 0; k < BS; k++) for (let j = 0; j < BS; j++) for (let i = 0; i < BS; i++) {
        const v0 = src[i + BS * (j + BS * k)];
        if (v0 !== v0) continue;
        const gi = bx * BS + i, gj = by * BS + j, gk = bz * BS + k;
        for (let a = 0; a < 3; a++) {
          const v1 = high.value(gi + (a === 0), gj + (a === 1), gk + (a === 2));
          if (v1 !== v1 || (v0 < 0) === (v1 < 0)) continue;
          const f = round(gi, gj, gk, a, fineCell), some = f.filter(Boolean).length;
          if (!some || some === 4) continue;
          const t = v0 / (v0 - v1), p = [B.o[0] + (gi + (a === 0 ? t : 0)) * B.h, B.o[1] + (gj + (a === 1 ? t : 0)) * B.h, B.o[2] + (gk + (a === 2 ? t : 0)) * B.h], up = [0, 0, 0];
          up[a] = Math.sign(v1 - v0);
          const cells = round(gi, gj, gk, a, (x, y, z) => [x, y, z]);
          const ring = cells.map((q, n) => {
            if (f[n]) { const h = high.at(q[0], q[1], q[2]); return h < 0 ? -1 : h + nl; }
            const c = q.map((e) => e >> 1), have = low.at(c[0], c[1], c[2]);
            if (have >= 0) return have;
            // the coarse cell saw nothing at its corners, only this edge crosses its side
            const id = c.join();
            if (!extra.has(id)) {
              extra.set(id, nl + nh + more.length / 3);
              const mid = c.map((e, m) => A.o[m] + (e + 0.5) * cell);
              more.push(...p.map((e, m) => e + (mid[m] - e) * 0.15));
              moreGrad.push(...up);
            }
            return extra.get(id);
          });
          if (ring.includes(-1)) { dropped++; continue; }
          const poly = ring.filter((e, n) => e !== ring[(n + 3) % 4]);
          if (v0 >= 0) poly.reverse();
          for (let n = 1; n + 1 < poly.length; n++) if (poly[0] !== poly[n] && poly[0] !== poly[n + 1]) seam.push(poly[0], poly[n], poly[n + 1]);
        }
      }
    }
    const nv = nl + nh + more.length / 3;
    pos = new Float32Array(nv * 3); grad = new Float32Array(nv * 3);
    pos.set(low.pos); pos.set(high.pos, nl * 3); pos.set(more, (nl + nh) * 3);
    grad.set(low.grad); grad.set(high.grad, nl * 3); grad.set(moreGrad, (nl + nh) * 3);
    idx = new Uint32Array(low.idx.length + high.idx.length + seam.length);
    idx.set(low.idx);
    for (let i = 0; i < high.idx.length; i++) idx[low.idx.length + i] = high.idx[i] + nl;
    idx.set(seam, low.idx.length + high.idx.length);
    seams = seam.length / 3;
    parts.push([nl, nl + nh, cell / 2], [nl + nh, nv, cell]);
  }
  const nv = pos.length / 3, nrm = new Float32Array(nv * 3), ao = aoRadii ? new Float32Array(nv * aoRadii.length) : null, runs = [];
  for (const [from, to, h] of parts) for (let a = from; a < to; a += 20000) runs.push([a, Math.min(to, a + 20000), h]);
  await pool.run(runs.map(([a, b, h]) => () => ({ op: 'refine', pos: pos.slice(a * 3, b * 3), grad: grad.slice(a * 3, b * 3), opts: { maxMove: h * 0.7, eps: h * 0.45, aoRadii, block: h * 17 } })), (r, i) => {
    const a = runs[i][0];
    pos.set(r.pos, a * 3);
    nrm.set(r.nrm, a * 3);
    if (ao) ao.set(r.ao, a * aoRadii.length);
  }, (m) => [m.pos.buffer, m.grad.buffer]);
  return { pos, nrm, ao, idx, dropped, seam: seams };
}

/** Only pieces of some size stay (a strand thinner than a cell breaks into beads), and only the vertices that are used. */
export function tidy(mesh, least = 150) {
  const nv = mesh.pos.length / 3, root = Int32Array.from({ length: nv }, (_, i) => i), find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  for (let i = 0; i < mesh.idx.length; i += 3) { const a = find(mesh.idx[i]); root[find(mesh.idx[i + 1])] = a; root[find(mesh.idx[i + 2])] = a; }
  const size = new Uint32Array(nv), map = new Int32Array(nv).fill(-1), from = [];
  for (let i = 0; i < nv; i++) size[find(i)]++;
  const idx = new Uint32Array(mesh.idx.length);
  let n = 0, crumbs = 0;
  for (let i = 0; i < mesh.idx.length; i += 3) {
    if (size[find(mesh.idx[i])] < least) { crumbs++; continue; }
    for (let k = 0; k < 3; k++) {
      const v = mesh.idx[i + k];
      if (map[v] < 0) { map[v] = from.length; from.push(v); }
      idx[n++] = map[v];
    }
  }
  const take = (a, w) => { if (!a) return null; const o = new Float32Array(from.length * w); for (let i = 0; i < from.length; i++) for (let k = 0; k < w; k++) o[i * w + k] = a[from[i] * w + k]; return o; };
  return { pos: take(mesh.pos, 3), nrm: take(mesh.nrm, 3), ao: take(mesh.ao, mesh.ao ? mesh.ao.length / nv : 1), idx: idx.slice(0, n), crumbs };
}
