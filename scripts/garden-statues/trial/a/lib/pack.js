/**
 * The baked statue level format of the Summer Garden (the same bytes as ceres/*.bin):
 * gzip of [uint32 vertex count][int16 xyz * 16384][int8 normal * 127][uint8 sRGB colour][int32 delta-coded indices].
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';

/** @returns {{pos: Float32Array, nrm: Float32Array, col: Uint8Array, idx: Uint32Array}} colours are sRGB bytes */
export function readLevel(file) {
  const raw = gunzipSync(readFileSync(file));
  const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const count = new Uint32Array(data, 0, 1)[0];
  const xyz = new Int16Array(data, 4, count * 3);
  const n8 = new Int8Array(data, 4 + count * 6, count * 3);
  const col = new Uint8Array(data, 4 + count * 9, count * 3).slice();
  const delta = new Int32Array(data.slice(4 + count * 12));
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) { pos[i] = xyz[i] / 16384; nrm[i] = n8[i] / 127; }
  const idx = new Uint32Array(delta.length);
  let index = 0;
  for (let i = 0; i < delta.length; i += 3) {
    const a = index + delta[i], b = a + delta[i + 1];
    index = b + delta[i + 2];
    idx[i] = a; idx[i + 1] = b; idx[i + 2] = index;
  }
  return { pos, nrm, col, idx };
}

/** Write one level. `col` holds sRGB bytes, `idx` triangle indices. Returns the byte length of the file. */
export function writeLevel(file, { pos, nrm, col, idx }) {
  const count = pos.length / 3;
  const xyz = new Int16Array(count * 3), n8 = new Int8Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    const v = Math.round(pos[i] * 16384);
    if (v > 32767 || v < -32768) throw Error('position outside the int16 range of the level format');
    xyz[i] = v;
    n8[i] = Math.round(nrm[i] * 127);
  }
  const delta = new Int32Array(idx.length);
  for (let i = idx.length - 1; i > 0; i--) delta[i] = idx[i] - idx[i - 1];
  delta[0] = idx[0];
  const packed = gzipSync(Buffer.concat([new Uint32Array([count]), xyz, n8, col, delta]
    .map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))), { level: 9 });
  writeFileSync(file, packed);
  return packed.length;
}

/** The dense master mesh, raw little-endian: 'SCLP', nv, nt, float32 pos, float32 nrm, uint8 col, uint32 idx. */
export function writeMaster(file, { pos, nrm, col, idx }) {
  const head = new Uint32Array([0x504c4353, pos.length / 3, idx.length / 3]);
  writeFileSync(file, Buffer.concat([head, pos, nrm, col, idx].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
}

export function readMaster(file) {
  const raw = readFileSync(file);
  const data = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const [magic, nv, nt] = new Uint32Array(data, 0, 3);
  if (magic !== 0x504c4353) throw Error('not a sculpt master');
  let o = 12;
  const pos = new Float32Array(data.slice(o, o += nv * 12));
  const nrm = new Float32Array(data.slice(o, o += nv * 12));
  const col = new Uint8Array(data.slice(o, o += nv * 3));
  const idx = new Uint32Array(data.slice(o, o + nt * 12));
  return { pos, nrm, col, idx };
}

export function readAny(file) {
  return file.endsWith('.bin') ? readLevel(file) : readMaster(file);
}
