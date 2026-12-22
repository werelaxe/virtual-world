/**
 * The `.vws` file: one level of a sculpted statue, baked offline by `scripts/pack-statue.mjs` and drawn by
 * `drawSculpt` (sculpt.js). Pure (no DOM, no three.js): the packer writes with `encodeSculpt`, the landmark
 * worker, the tests and the tools read with `decodeSculpt`.
 *
 * The file is a gzip stream of the bytes below (a reader must also take the plain bytes: some hosts inflate files
 * on the way). Little-endian.
 *
 * | at | type | what |
 * |---|---|---|
 * | 0 | 4 x u8 | magic `VWSC` |
 * | 4 | u16 | version (1) |
 * | 6 | u16 | 0, reserved |
 * | 8 | u32 | vertices `n` (3 .. 1 048 576) |
 * | 12 | u32 | triangles `t` (1 .. 2 097 152) |
 * | 16 | 3 x f32 | origin: the corner of the bounding box with the smallest x, y, z (metres) |
 * | 28 | f32 | step: metres per position unit; the largest side of the box is at most 65 535 steps |
 * | 32 | u32 | bytes of the index stream `m` |
 * | 36 | u32 | Adler-32 of everything from byte 40 on |
 * | 40 | n x u8 each | 11 planes, vertex after vertex, every byte stored as the difference from the one before it: position x, y, z low bytes, then x, y, z high bytes; the normal on the octahedron, 10 bits per axis: u, v low bytes, u, v high bytes; the cavity |
 * | 40 + 11n | m x u8 | index stream |
 *
 * - Space: metres in the statue's own frame, +y up, +z the way it looks, y = 0 the bottom of its slab.
 * - Positions are unsigned, so the 2 bytes are differenced together (the low bytes carry a zigzag of the 16-bit
 *   difference, see `encodeSculpt`).
 * - The cavity is the `cav` of the kit's statue finish (kit/figure/mesh.js) times 127.5: 0 an open surface, 1 a deep
 *   fold (less ambient light), up to 2 a crevice that stays in shade in direct light as well. It is not a colour: the
 *   stone or the bronze comes from the model that draws the statue.
 * - The index stream holds three LEB128 numbers a triangle, `highest + 1 - index`, with `highest` the largest index
 *   seen so far: 0 is a new vertex. Vertices are therefore stored in the order the triangles first use them.
 *
 * Every length, count and index is checked before use, positions cannot leave the box and normals are unit vectors
 * whatever the bytes are, so a damaged file gives an error, never a broken mesh.
 */
import { gunzip, isGzip } from '../../core/vwz.js';

export const SCULPT_VERSION = 1;
const MAGIC = 0x43535756; // 'VWSC'
const HEADER = 40;
const PLANES = 11;
const MAX_VERTICES = 1 << 20;
const MAX_TRIANGLES = 1 << 21;
const OCT = 1023;

/** @param {Uint8Array} b @param {number} from */
function adler32(b, from) {
  let s = 1, t = 0;
  for (let i = from; i < b.length; ) {
    const end = Math.min(b.length, i + 3800);
    for (; i < end; i++) {
      s += b[i];
      t += s;
    }
    s %= 65521;
    t %= 65521;
  }
  return ((t << 16) | s) >>> 0;
}

/**
 * @param {{pos: Float32Array|number[], nrm: Float32Array|number[], cav: Float32Array|number[], idx: Uint32Array|number[], step?: number}} mesh
 *   metres, normals of any length, cavity 0..2; every vertex must be used, in the order of first use
 * @returns {Uint8Array} the plain bytes (gzip them for the file)
 */
export function encodeSculpt(mesh) {
  const { pos, nrm, cav, idx } = mesh;
  const n = pos.length / 3, t = idx.length / 3;
  if (n < 3 || n > MAX_VERTICES || t < 1 || t > MAX_TRIANGLES) throw new Error(`sculpt: ${n} vertices, ${t} triangles are out of range`);
  if (nrm.length !== n * 3 || cav.length !== n) throw new Error('sculpt: the attributes differ in length');
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    if (!Number.isFinite(pos[i])) throw new Error('sculpt: a position is not a number');
    lo[i % 3] = Math.min(lo[i % 3], pos[i]);
    hi[i % 3] = Math.max(hi[i % 3], pos[i]);
  }
  // the origin as it will be read back (f32), a hair low so that nothing comes out negative
  const origin = lo.map((v) => Math.fround(v - 1e-6));
  const size = Math.max(...hi.map((v, k) => v - origin[k]));
  const step = Math.fround(Math.max(mesh.step || 0.0001, (size / 65535) * 1.000001));

  const stream = [];
  let highest = -1;
  for (let i = 0; i < idx.length; i++) {
    let d = highest + 1 - idx[i];
    if (d < 0 || idx[i] >= n) throw new Error('sculpt: the vertices are not in the order of first use');
    if (d === 0) highest++;
    while (d > 127) {
      stream.push((d & 127) | 128);
      d >>>= 7;
    }
    stream.push(d);
  }
  if (highest !== n - 1) throw new Error('sculpt: some vertices are not used');

  const out = new Uint8Array(HEADER + n * PLANES + stream.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint16(4, SCULPT_VERSION, true);
  view.setUint32(8, n, true);
  view.setUint32(12, t, true);
  for (let k = 0; k < 3; k++) view.setFloat32(16 + k * 4, origin[k], true);
  view.setFloat32(28, step, true);
  view.setUint32(32, stream.length, true);
  // 16-bit values, differenced and zigzagged so that both signs of a small step have small bytes
  const pair = (loPlane, hiPlane, value) => {
    let p = 0;
    for (let i = 0; i < n; i++) {
      const v = value(i);
      const d = ((v - p) << 16) >> 16;
      const z = ((d << 1) ^ (d >> 31)) & 0xffff;
      p = v;
      out[HEADER + loPlane * n + i] = z & 255;
      out[HEADER + hiPlane * n + i] = z >> 8;
    }
  };
  for (let k = 0; k < 3; k++) pair(k, 3 + k, (i) => Math.max(0, Math.min(65535, Math.round((pos[i * 3 + k] - origin[k]) / step))));
  const uv = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) octEncode(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], uv, i * 2);
  for (let k = 0; k < 2; k++) pair(6 + k, 8 + k, (i) => uv[i * 2 + k]);
  let c = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(255, Math.round((cav[i] || 0) * 127.5)));
    out[HEADER + 10 * n + i] = (v - c) & 255;
    c = v;
  }
  out.set(stream, HEADER + PLANES * n);
  view.setUint32(36, adler32(out, HEADER), true);
  return out;
}

/**
 * Read a level.
 * @param {Uint8Array} bytes the plain (inflated) bytes
 * @returns {{count: number, triangles: number, pos: Float32Array, nrm: Float32Array, cav: Float32Array, idx: Uint32Array, step: number, bounds: number[]}}
 * @throws {Error} with the reason, when the bytes are not a whole, valid file
 */
export function decodeSculpt(bytes) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (bytes.length < HEADER) throw new Error(`not a sculpt file (${bytes.length} bytes)`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) {
    // a server that answers an unknown path with its index page: make that readable
    const text = String.fromCharCode(...bytes.subarray(0, 24)).replace(/[^\x20-\x7e]+/g, ' ');
    throw new Error(`not a sculpt file (starts with "${text}")`);
  }
  const version = view.getUint16(4, true);
  if (version !== SCULPT_VERSION) throw new Error(`sculpt file of version ${version}, this build reads version ${SCULPT_VERSION}`);
  const n = view.getUint32(8, true), t = view.getUint32(12, true), m = view.getUint32(32, true);
  if (n < 3 || n > MAX_VERTICES || t < 1 || t > MAX_TRIANGLES) throw new Error(`sculpt file with ${n} vertices and ${t} triangles`);
  const want = HEADER + n * PLANES + m;
  if (bytes.length !== want) throw new Error(`sculpt file of ${bytes.length} bytes, ${want} expected`);
  const step = view.getFloat32(28, true);
  const origin = [view.getFloat32(16, true), view.getFloat32(20, true), view.getFloat32(24, true)];
  if (!(step > 0 && step < 0.01) || !origin.every((v) => Math.abs(v) < 1000)) throw new Error('sculpt file with a bad scale or origin');
  if (adler32(bytes, HEADER) !== view.getUint32(36, true)) throw new Error('sculpt file is damaged (checksum)');

  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), cav = new Float32Array(n);
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const plane = (k) => bytes.subarray(HEADER + k * n, HEADER + (k + 1) * n);
  for (let k = 0; k < 3; k++) {
    const a = plane(k), b = plane(3 + k);
    let v = 0;
    for (let i = 0; i < n; i++) {
      const z = a[i] | (b[i] << 8);
      v = (v + ((z >>> 1) ^ -(z & 1))) & 0xffff;
      const p = origin[k] + v * step;
      pos[i * 3 + k] = p;
      if (p < bounds[k]) bounds[k] = p;
      if (p > bounds[k + 3]) bounds[k + 3] = p;
    }
  }
  const ul = plane(6), vl = plane(7), uh = plane(8), vh = plane(9), cv = plane(10);
  let u = 0, v = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const zu = ul[i] | (uh[i] << 8), zv = vl[i] | (vh[i] << 8);
    u = (u + ((zu >>> 1) ^ -(zu & 1))) & 0xffff;
    v = (v + ((zv >>> 1) ^ -(zv & 1))) & 0xffff;
    octDecode(Math.min(u, OCT), Math.min(v, OCT), nrm, i * 3);
    c = (c + cv[i]) & 255;
    cav[i] = c / 127.5;
  }

  const idx = new Uint32Array(t * 3);
  let at = HEADER + PLANES * n;
  const end = at + m;
  let highest = -1;
  for (let i = 0; i < idx.length; i++) {
    let d = 0, shift = 0, b;
    do {
      if (at >= end || shift > 21) throw new Error('sculpt file is damaged (index stream)');
      b = bytes[at++];
      d |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    const j = highest + 1 - d;
    if (d === 0) highest++;
    if (j < 0 || j >= n) throw new Error('sculpt file is damaged (index out of range)');
    idx[i] = j;
  }
  if (at !== end) throw new Error('sculpt file is damaged (index stream too long)');
  return { count: n, triangles: t, pos, nrm, cav, idx, step, bounds };
}

/** A direction on the octahedron, 10 bits per axis. */
function octEncode(x, y, z, out, o) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (!(s > 1e-12)) {
    x = 0;
    y = 1;
    z = 0;
  } else {
    x /= s;
    y /= s;
    z /= s;
  }
  let u = x, v = y;
  if (z < 0) {
    u = (1 - Math.abs(y)) * (x < 0 ? -1 : 1);
    v = (1 - Math.abs(x)) * (y < 0 ? -1 : 1);
  }
  out[o] = Math.round((u * 0.5 + 0.5) * OCT);
  out[o + 1] = Math.round((v * 0.5 + 0.5) * OCT);
}

function octDecode(u, v, out, o) {
  let x = (u / OCT) * 2 - 1, y = (v / OCT) * 2 - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) {
    const ax = Math.abs(x);
    x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1);
    y = (1 - ax) * (y < 0 ? -1 : 1);
  }
  const l = Math.sqrt(x * x + y * y + z * z);
  out[o] = x / l;
  out[o + 1] = y / l;
  out[o + 2] = z / l;
}

/** @param {string} text base64 @returns {Uint8Array} */
export function fromBase64(text) {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/**
 * Read a level as it came from a host: the gzip stream of the file, the same already inflated on the way, or the JSON
 * string with the file in base64 that scripts/host-build.mjs writes for hosts that serve only known file types.
 * @param {Uint8Array} bytes
 */
export async function openSculpt(bytes) {
  if (bytes[0] === 0x22) bytes = fromBase64(JSON.parse(new TextDecoder().decode(bytes))); // a JSON string starts with "
  if (isGzip(bytes)) {
    try {
      bytes = await gunzip(bytes);
    } catch (err) {
      throw new Error(`the gzip stream is damaged or cut short (${(err && (err.message || err.code)) || err})`);
    }
  }
  return decodeSculpt(bytes);
}
