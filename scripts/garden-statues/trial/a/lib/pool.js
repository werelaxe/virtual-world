/**
 * Worker threads for the sculpt generator. Every worker builds the same field from the sculpt module and then
 * samples bands or refines vertices on request. Results do not depend on the number of workers.
 */
import { Worker } from 'node:worker_threads';
import { makeGrid, rootsOf, mergeBlocks, surfaceNets, pointsRound, putSamples, tidyCreases, relax } from './mesh.js';

/** Start `threads` workers that build `module[entry](params)`. */
export async function startPool(module, entry, params, threads = 2) {
  const workers = [];
  for (let i = 0; i < threads; i++) {
    const w = new Worker(new URL('./worker.js', import.meta.url), { workerData: { module, entry, params } });
    await new Promise((res, rej) => { w.once('message', res); w.once('error', rej); });
    workers.push(w);
  }
  let next = 0;
  const call = (w, msg, transfer = []) => new Promise((res, rej) => {
    const id = ++next;
    const fail = (e) => rej(e);
    const on = (m) => { if (m.id === id) { w.off('message', on); w.off('error', fail); res(m); } };
    w.on('message', on);
    w.on('error', fail);
    w.postMessage({ ...msg, id }, transfer);
  });
  return {
    threads,
    /** Polygonise the field of the workers inside `bounds` with cells of `cell` metres. */
    async polygonise({ bounds, cell, safety = 1.25, slack = 0, aoRadii = null }) {
      const grid = makeGrid(bounds, cell);
      const roots = rootsOf(grid);
      // deal the root blocks out in small runs so every worker gets a fair share of the surface
      const jobs = [];
      const run = 3 * 4;
      for (let i = 0; i < roots.length; i += run) jobs.push(roots.slice(i, i + run));
      const maps = [];
      let cursor = 0;
      await Promise.all(workers.map(async (w) => {
        while (cursor < jobs.length) {
          const batch = [];
          for (let n = 0; n < 8 && cursor < jobs.length; n++) batch.push(...jobs[cursor++]);
          const r = await call(w, { op: 'sample', grid, roots: batch, opts: { safety, slack } });
          const m = new Map();
          r.keys.forEach((k, i) => m.set(k, r.arrays[i]));
          m.evals = r.evals;
          maps.push([cursor, m]);
        }
      }));
      // a fixed merge order keeps the result independent of timing (values agree anyway)
      const blocks = mergeBlocks(maps.map((q) => q[1]));
      let mesh = surfaceNets(grid, blocks);
      // follow the surface where it slipped out of the band (at the faces of `bounds` it really ends)
      for (let round = 0, left = Infinity; round < 12 && mesh.gaps.length && mesh.gaps.length < left * 4; round++) {
        const points = pointsRound(grid, blocks, mesh.gaps);
        if (!points.length) break;
        left = mesh.gaps.length;
        const r = await call(workers[round % workers.length], { op: 'values', grid, points });
        putSamples(grid, blocks, points, r.values);
        blocks.evals += r.values.length;
        mesh = surfaceNets(grid, blocks);
      }
      const nv = mesh.pos.length / 3, nrm = new Float32Array(nv * 3);
      const ao = aoRadii ? new Float32Array(nv * aoRadii.length) : null;
      const chunk = 40000, parts = [];
      for (let a = 0; a < nv; a += chunk) parts.push([a, Math.min(nv, a + chunk)]);
      const deal = async (job) => { let pc = 0; await Promise.all(workers.map(async (w) => { while (pc < parts.length) { const [a, b] = parts[pc++]; await job(w, a, b); } })); };
      await deal(async (w, a, b) => {
        const p = mesh.pos.slice(a * 3, b * 3), g = mesh.grad.slice(a * 3, b * 3);
        const r = await call(w, { op: 'refine', pos: p, grad: g, opts: { maxMove: cell * 0.7, eps: cell * 0.45 } }, [p.buffer, g.buffer]);
        mesh.pos.set(r.pos, a * 3);
        nrm.set(r.nrm, a * 3);
      });
      tidyCreases(mesh.pos, nrm, mesh.idx);
      if (ao) {
        await deal(async (w, a, b) => {
          const p = mesh.pos.slice(a * 3, b * 3), n = nrm.slice(a * 3, b * 3);
          const r = await call(w, { op: 'openness', pos: p, nrm: n, radii: aoRadii, eps: cell * 0.45 }, [p.buffer, n.buffer]);
          ao.set(r.ao, a * aoRadii.length);
        });
        relax(ao, aoRadii.length, mesh.idx);
      }
      return { pos: mesh.pos, nrm, ao, idx: mesh.idx, dropped: mesh.gaps.length / 3, evals: blocks.evals, blocks: blocks.size };
    },
    async close() { await Promise.all(workers.map((w) => w.terminate())); },
  };
}
