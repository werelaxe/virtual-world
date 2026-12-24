/**
 * The start table of the landmarks: what the city needs of every model before the first frame, in one file, so that
 * the start does not load the code of all models (186 modules and their parts, several hundred requests). Per model:
 * its `meta`, its outline file and the finished far level with the collision, as the worker would have built them.
 *
 * Made by `vite build` from the models themselves (scripts/landmark-start.mjs, bakeStart.js), never by hand and never
 * committed: the table of a site is always the one of its models. The development server and the tests have none: there
 * the system loads the models as it did before (registry.js `loadAll`). Read by the worker task `landmarkStart.read`.
 *
 * Pure (no DOM, no three.js). The file is a gzip stream (or its plain bytes, or a JSON string of them in base64, see
 * scripts/host-build.mjs) of: magic `VWLT`, u32 version, u32 length of the JSON, the JSON (UTF-8), then the numbers.
 * In the JSON a typed array is `{"$": [type, length, stride, offset]}`; its bytes stand in planes, byte 0 of every
 * element of `stride` bytes first, each plane as the difference to the byte before: that packs to a quarter.
 */
import { gunzip, isGzip } from '../../core/vwz.js';
import { fromBase64 } from './sculptFormat.js';

export const START_VERSION = 1;
const MAGIC = 0x544c5756; // 'VWLT'
const TYPES = { i8: Int8Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array };
/** Bytes of one vertex (wall, triangle) of the arrays that hold several numbers each; the others count by element. */
const STRIDE = { position: 12, normal: 3, uv: 8, aCol: 4, aMat: 4, segs: 24, tris: 36 };

const typeOf = (v) => Object.keys(TYPES).find((k) => v instanceof TYPES[k]);

/**
 * @param {Object} table plain JSON values and typed arrays (`i8 u8 u16 u32 f32`)
 * @returns {Uint8Array} the plain bytes (gzip them for the file)
 */
export function encodeStart(table) {
  const parts = [];
  let size = 0;
  const pack = (key, v) => {
    if (!ArrayBuffer.isView(v)) {
      if (Array.isArray(v)) return v.map((x) => pack('', x));
      if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(k, x)]));
      return v;
    }
    const type = typeOf(v);
    if (!type) throw new Error(`start table: "${key}" is a ${v.constructor.name}`);
    const src = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    const stride = STRIDE[key] && src.length % STRIDE[key] === 0 ? STRIDE[key] : v.BYTES_PER_ELEMENT;
    const out = new Uint8Array(src.length), n = src.length / stride;
    for (let k = 0, o = 0; k < stride; k++) {
      for (let i = 0, p = 0; i < n; i++) {
        const b = src[i * stride + k];
        out[o++] = b - p;
        p = b;
      }
    }
    parts.push(out);
    size += out.length;
    return { $: [type, v.length, stride, size - out.length] };
  };
  const json = new TextEncoder().encode(JSON.stringify(pack('', table)));
  const bytes = new Uint8Array(12 + json.length + size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, START_VERSION, true);
  view.setUint32(8, json.length, true);
  bytes.set(json, 12);
  let at = 12 + json.length;
  for (const p of parts) {
    bytes.set(p, at);
    at += p.length;
  }
  return bytes;
}

/**
 * @param {Uint8Array} bytes the plain bytes
 * @returns {Object} what `encodeStart` was given
 * @throws {Error} when the bytes are not a whole table of this version
 */
export function decodeStart(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || view.getUint32(0, true) !== MAGIC) throw new Error(`not a start table (${bytes.length} bytes)`);
  if (view.getUint32(4, true) !== START_VERSION) throw new Error(`start table of version ${view.getUint32(4, true)}, this build reads version ${START_VERSION}`);
  const base = 12 + view.getUint32(8, true);
  if (base > bytes.length) throw new Error('start table: cut short');
  const unpack = (v) => {
    if (Array.isArray(v)) return v.map(unpack);
    if (!v || typeof v !== 'object') return v;
    if (!Array.isArray(v.$)) {
      for (const k in v) v[k] = unpack(v[k]);
      return v;
    }
    const [type, length, stride, offset] = v.$;
    const arr = new TYPES[type](length), out = new Uint8Array(arr.buffer), n = out.length / stride;
    let o = base + offset;
    if (o + out.length > bytes.length) throw new Error('start table: cut short');
    for (let k = 0; k < stride; k++) {
      for (let i = 0, p = 0, to = k; i < n; i++, to += stride) out[to] = p = (p + bytes[o++]) & 255;
    }
    return arr;
  };
  return unpack(JSON.parse(new TextDecoder().decode(bytes.subarray(12, base))));
}

/** Read the file as it comes from the host. @param {Uint8Array|ArrayBuffer} data @returns {Promise<Object>} */
export async function openStart(data) {
  let bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes[0] === 0x22) bytes = fromBase64(JSON.parse(new TextDecoder().decode(bytes)));
  if (isGzip(bytes)) bytes = await gunzip(bytes);
  return decodeStart(bytes);
}
