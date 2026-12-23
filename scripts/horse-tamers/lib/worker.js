/** Worker thread of the sculpt pool: builds the field of the sculpt module, then samples and refines on request. */
import { parentPort, workerData } from 'node:worker_threads';
import { sampleBand, refineVertices } from './mesh.js';
import { lens } from './lens.js';

const mod = await import(workerData.module);
const built = await mod[workerData.entry](workerData.params), field = workerData.params?.lens ? lens(built, workerData.params.lens) : built;
parentPort.on('message', (msg) => {
  if (msg.op === 'sample') {
    const blocks = sampleBand(field, msg.grid, msg.roots, msg.opts);
    const keys = [...blocks.keys()], arrays = keys.map((k) => blocks.get(k));
    parentPort.postMessage({ id: msg.id, keys, arrays, evals: blocks.evals }, arrays.map((a) => a.buffer));
  } else if (msg.op === 'refine') {
    const nrm = new Float32Array(msg.pos.length), nv = msg.pos.length / 3;
    const ao = msg.opts.aoRadii ? new Float32Array(nv * msg.opts.aoRadii.length) : null;
    refineVertices(field, msg.pos, msg.grad, nrm, 0, nv, { ...msg.opts, ao });
    parentPort.postMessage({ id: msg.id, pos: msg.pos, nrm, ao }, ao ? [msg.pos.buffer, nrm.buffer, ao.buffer] : [msg.pos.buffer, nrm.buffer]);
  }
});
parentPort.postMessage({ ready: true });

