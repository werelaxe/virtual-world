/**
 * Worker threads for the sculpt generator. Every worker builds the same field from the sculpt module and then
 * samples bands or refines vertices on request. Results do not depend on the number of workers.
 */
import { Worker } from 'node:worker_threads';
import { makeGrid, rootsOf, mergeBlocks, surfaceNets, closeBand } from './mesh.js';

/** Start `threads` workers that build `module[entry](params)`. */
export async function startPool(module, entry, params, threads = 2) {
  const workers = Array.from({ length: threads }, () => new Worker(new URL('./worker.js', import.meta.url), { workerData: { module, entry, params } }));
  await Promise.all(workers.map((w) => new Promise((res, rej) => { w.once('message', res); w.once('error', rej); })));   // they build the field side by side
  let next = 0;
  const call = (w, msg, transfer = []) => new Promise((res, rej) => {
    const id = ++next;
    const on = (m) => { if (m.id === id) { w.off('message', on); res(m); } };
    w.on('message', on);
    w.once('error', rej);
    w.postMessage({ ...msg, id }, transfer);
  });
  return {
    threads,
    /** Deal `jobs` (messages for worker.js) out to the workers; `done(reply, i)` takes the answers. */
    async run(jobs, done, transfer = () => []) {
      let at = 0;
      await Promise.all(workers.map(async (w) => { while (at < jobs.length) { const i = at++, m = jobs[i](); done(await call(w, m, transfer(m)), i); } }));
    },
    /** Polygonise the field of the workers inside `bounds` with cells of `cell` metres. `field`: the same field, built here, to close gaps of the band (`closeBand`). */
    async polygonise({ bounds, cell, safety = 1.25, slack = 0, aoRadii = null, field = null }) {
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
      if (field) closeBand(field, grid, blocks);
      const mesh = surfaceNets(grid, blocks);
      const nv = mesh.pos.length / 3, nrm = new Float32Array(nv * 3);
      const ao = aoRadii ? new Float32Array(nv * aoRadii.length) : null;
      const chunk = 40000, parts = [];
      for (let a = 0; a < nv; a += chunk) parts.push([a, Math.min(nv, a + chunk)]);
      let pc = 0;
      await Promise.all(workers.map(async (w) => {
        while (pc < parts.length) {
          const [a, b] = parts[pc++];
          const p = mesh.pos.slice(a * 3, b * 3), g = mesh.grad.slice(a * 3, b * 3);
          const r = await call(w, { op: 'refine', pos: p, grad: g, opts: { maxMove: cell * 0.7, eps: cell * 0.45, aoRadii, block: cell * 17 } }, [p.buffer, g.buffer]);
          mesh.pos.set(r.pos, a * 3);
          nrm.set(r.nrm, a * 3);
          if (ao) ao.set(r.ao, a * aoRadii.length);
        }
      }));
      return { pos: mesh.pos, nrm, ao, idx: mesh.idx, dropped: mesh.dropped, evals: blocks.evals, blocks: blocks.size };
    },
    async close() { await Promise.all(workers.map((w) => w.terminate())); },
  };
}
