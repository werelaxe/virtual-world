/**
 * Mesh files of the sculpting pipeline.
 *
 * A mesh is `{ pos: Float32Array(3n), nrm: Float32Array(3n), col: Uint8Array(3n) sRGB, idx: Uint32Array(3t) }`.
 *
 * - The baked level (`*.bin`, the format of the Ceres of the Summer Garden, scripts/pack-ceres.mjs): gzip of
 *   uint32 vertex count, int16 positions x 16384, int8 normals x 127, uint8 sRGB colours, int32 delta-coded
 *   indices. Metres, y up, the slab standing on y = 0, the int16 range is +-2 m.
 * - The master (`*.mesh`, authoring only, never shipped): 'SCM1', uint32 vertex count, uint32 triangle count,
 *   float32 positions, float32 normals, uint8 colours, uint32 indices.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';

const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

/** Read a baked level. */
export function readLevel(file) {
  const raw = gunzipSync(readFileSync(file));
  const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const n = new Uint32Array(data, 0, 1)[0];
  const xyz = new Int16Array(data, 4, n * 3);
  const nq = new Int8Array(data, 4 + n * 6, n * 3);
  const col = new Uint8Array(data, 4 + n * 9, n * 3).slice();
  const delta = new Int32Array(data, 4 + n * 12);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) {
    pos[i] = xyz[i] / 16384;
    nrm[i] = nq[i] / 127;
  }
  const idx = new Uint32Array(delta.length);
  let acc = 0;
  for (let i = 0; i < delta.length; i++) {
    acc += delta[i];
    idx[i] = acc;
  }
  return { pos, nrm, col, idx };
}

/** Write a baked level; returns the number of bytes. */
export function writeLevel(file, mesh) {
  const n = mesh.pos.length / 3;
  const xyz = new Int16Array(n * 3), nq = new Int8Array(n * 3);
  for (let i = 0; i < n * 3; i++) {
    const q = Math.round(mesh.pos[i] * 16384);
    if (q < -32768 || q > 32767) throw new Error(`writeLevel: ${mesh.pos[i]} m is outside the int16 range of the format`);
    xyz[i] = q;
    nq[i] = Math.max(-127, Math.min(127, Math.round(mesh.nrm[i] * 127)));
  }
  const delta = new Int32Array(mesh.idx.length);
  for (let i = 0; i < delta.length; i++) delta[i] = mesh.idx[i] - (i ? mesh.idx[i - 1] : 0);
  const packed = gzipSync(Buffer.concat([bytes(new Uint32Array([n])), bytes(xyz), bytes(nq), bytes(mesh.col), bytes(delta)]), { level: 9 });
  writeFileSync(file, packed);
  return packed.length;
}

/** Write the master mesh. */
export function writeMaster(file, mesh) {
  const head = Buffer.alloc(12);
  head.write('SCM1', 0, 'latin1');
  head.writeUInt32LE(mesh.pos.length / 3, 4);
  head.writeUInt32LE(mesh.idx.length / 3, 8);
  writeFileSync(file, Buffer.concat([head, bytes(mesh.pos), bytes(mesh.nrm), bytes(mesh.col), bytes(mesh.idx)]));
}

/** Read the master mesh. */
export function readMaster(file) {
  const raw = readFileSync(file);
  if (raw.toString('latin1', 0, 4) !== 'SCM1') throw new Error(`${file}: not a master mesh`);
  const n = raw.readUInt32LE(4), t = raw.readUInt32LE(8);
  const data = raw.buffer.slice(raw.byteOffset + 12, raw.byteOffset + raw.byteLength);
  let o = 0;
  const pos = new Float32Array(data.slice(o, (o += n * 12)));
  const nrm = new Float32Array(data.slice(o, (o += n * 12)));
  const col = new Uint8Array(data.slice(o, (o += n * 3)));
  const idx = new Uint32Array(data.slice(o, o + t * 12));
  return { pos, nrm, col, idx };
}

/** Read either kind by its extension. */
export function readMesh(file) {
  return file.endsWith('.mesh') ? readMaster(file) : readLevel(file);
}

/** Axis-aligned bounds `[minx, miny, minz, maxx, maxy, maxz]`. */
export function boundsOf(pos) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (pos[i + k] < b[k]) b[k] = pos[i + k];
      if (pos[i + k] > b[k + 3]) b[k + 3] = pos[i + k];
    }
  }
  return b;
}

/** Area-weighted vertex normals of an indexed mesh. */
export function vertexNormals(pos, idx) {
  const nrm = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      nrm[i] += nx;
      nrm[i + 1] += ny;
      nrm[i + 2] += nz;
    }
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
    nrm[i] /= l;
    nrm[i + 1] /= l;
    nrm[i + 2] /= l;
  }
  return nrm;
}
