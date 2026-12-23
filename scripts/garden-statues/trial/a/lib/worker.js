/** Worker thread of the sculpt pool: builds the field of the sculpt module, then samples and refines on request. */
import { parentPort, workerData } from 'node:worker_threads';
import { sampleBand, refineVertices, openness } from './mesh.js';

const mod = await import(workerData.module);
const field = await mod[workerData.entry](workerData.params);
parentPort.on('message', (msg) => {
  if (msg.op === 'sample') {
    const blocks = sampleBand(field, msg.grid, msg.roots, msg.opts);
    const keys = [...blocks.keys()], arrays = keys.map((k) => blocks.get(k));
    parentPort.postMessage({ id: msg.id, keys, arrays, evals: blocks.evals }, arrays.map((a) => a.buffer));
  } else if (msg.op === 'values') {
    const { points: p, grid: { o, h } } = msg, values = new Float32Array(p.length / 3);
    for (let i = 0; i < values.length; i++) values[i] = field(o[0] + p[i * 3] * h, o[1] + p[i * 3 + 1] * h, o[2] + p[i * 3 + 2] * h);
    parentPort.postMessage({ id: msg.id, values }, [values.buffer]);
  } else if (msg.op === 'refine') {
    const nrm = new Float32Array(msg.pos.length);
    refineVertices(field, msg.pos, msg.grad, nrm, 0, msg.pos.length / 3, msg.opts);
    parentPort.postMessage({ id: msg.id, pos: msg.pos, nrm }, [msg.pos.buffer, nrm.buffer]);
  } else if (msg.op === 'openness') {
    const ao = new Float32Array(msg.pos.length / 3 * msg.radii.length);
    openness(field, msg.pos, msg.nrm, ao, msg.radii, msg.eps);
    parentPort.postMessage({ id: msg.id, ao }, [ao.buffer]);
  }
});
parentPort.postMessage({ ready: true });

