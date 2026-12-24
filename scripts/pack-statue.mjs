#!/usr/bin/env node
/**
 * Bake a sculpted statue: from one dense mesh to the levels the city draws (`.vws`, src/world/landmark/sculptFormat.js).
 *
 *   node scripts/pack-statue.mjs <dir>/<name>.sculpt.json --source=<mesh> [--out=<dir>] [--only=near,mid] [--dry]
 *   node scripts/pack-statue.mjs --check <dir>/<name>.sculpt.json      read the levels back and print their numbers
 *   --cache=<file> keeps the rays (the slow part) between runs while the levels are being tuned
 *
 * `<mesh>` is a GLB (all its triangles with the transforms of the nodes; colours and textures are not read; Draco and
 * meshopt compression are not understood), a baked `.vws` level, or a level of the first Ceres format (`git show
 * 1b57764:src/cities/spb/landmarks/summer-garden/ceres/near.bin > near.bin`). The frame of a statue is metres, +y up,
 * +z the way it looks, y = 0 the bottom of its slab, x = z = 0 the axis of the pedestal; `fit` brings a mesh there.
 *
 * The recipe `<name>.sculpt.json` stands beside the levels and holds what is particular to the statue:
 *   name      file name of the levels
 *   title     whose statue it is (for people)
 *   height    metres with the slab, checked against the mesh
 *   fit       { yaw, x, z }: for a mesh in a frame of its own: turned by `yaw` degrees (counter-clockwise from above),
 *             scaled to `height`, put down on y = 0 with the middle of its slab at x, z ({} is enough when it looks +z)
 *   sha256    of the source (a warning when it differs), source: where the source is kept
 *   floor     half the width of the pedestal top the statue stands on, metres (nothing is seen through it)
 *   regions   parts to keep dense: [{ name, box: [x0, y0, z0, x1, y1, z1], tris: { near, lite, mid, far } }]
 *             (a box may lie round smaller ones that stand before it in the list: it gets what they leave)
 *   fine      names of regions that go into their own thinning as they were cast, for example the rows of a face. A cast of over
 *             600 000 triangles is first thinned as a whole (step 2 below), and that pass, which only sees fractions of a millimetre,
 *             tears eyelids and the line between the lips before a region is ever reached
 *   levels    { near, lite, mid, far }: triangles of each level (defaults below)
 *   folds     draped figures: normals and shade of near and lite are fitted to the dense surface, and the folds made darker by this
 *             much, for the depth that thinning takes out of them (0, none; draped marble 1; see `deepen`)
 *   crisp     weight of the normals in the thinning of near and lite (0.003 when it is left out). At 0.05 the triangles go where the
 *             surface turns and lie along an edge, not across it: with the same number of them an eyelid stays a line and a lap of
 *             cloth keeps its lip, while a plane gets few. Regions and blocks are then thinned each in a frame of its own (`cutLocal`). For a clean, dense source; the noise of a rough one would be kept too
 *   bounce    share of the light the stone throws back into its folds (0.75, white marble; bronze 0.3)
 *   even      true: a corner of mid that looks away from the triangles it holds (the bottom of a cut beside a strap, the edge of a thin sheet) is turned towards them: without it one such
 *             corner paints a black triangle over a bright breast (the busts of the Summer Garden)
 *   smooth    true: near and lite with even triangles and with normals fitted to the dense surface: for a group so large that
 *             its triangles are wider than its folds (a horse and rider), whose flanks would look like crumpled paper otherwise
 *
 * Levels: `near` within arm's reach on the high preset, `lite` the same on low and medium, `mid` across the alley
 * (all three as `<name>.<level>.vws`), `far` a silhouette written as text into `<name>.far.js`, so that it is part of
 * the code and nothing has to be downloaded at start.
 *
 * What it does:
 * 1. welds and cleans the mesh, turns round the normals that look into the stone;
 * 2. from every vertex casts rays out of the statue: what no ray leaves is never seen and is dropped, with a margin,
 *    and what hardly any leaves is thinned hard; the share of the sky a vertex sees gives its shade;
 * 3. thins each level in passes: first every region down to its own number, with the rest locked, then the rest with
 *    the regions locked (one pass over the whole would ruin an eyelid to save a fold);
 * 4. for `mid` and `far` averages the normals and the shade of the dense surface over the area each vertex stands for,
 *    so that a fold smaller than a pixel turns into its mean tone and does not sparkle;
 * 5. orders the triangles and vertices for a small file and writes the levels.
 * The same source and recipe give the same bytes.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { decodeSculpt, encodeSculpt, openSculpt } from '../src/world/landmark/sculptFormat.js';

/** Triangles of the working mesh at most. */
const DENSE = 600000;
const DEFAULT_LEVELS = { near: 60000, lite: 26000, mid: 9000, far: 900 };
/** Weight of the normals in the thinning (they hold the small changes of curvature in a face). */
const NORMAL_WEIGHT = { near: 0.003, lite: 0.0035, mid: 0.005, far: 0.006 };

const args = {};
const files = [];
for (const a of process.argv.slice(2)) {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  if (m) args[m[1]] = m[2] ?? true;
  else files.push(a);
}
if (!files.length) {
  console.error('usage: node scripts/pack-statue.mjs <dir>/<name>.sculpt.json --source=<mesh> [--out=<dir>] [--only=near,mid] [--dry]');
  process.exit(2);
}
const recipePath = resolve(files[0]);
const recipe = JSON.parse(readFileSync(recipePath, 'utf8'));
if (!/^[a-z0-9-]+$/.test(recipe.name || '')) fail('the recipe needs a "name" of small letters, digits and hyphens');
const out = resolve(typeof args.out === 'string' ? args.out : dirname(recipePath));
const levels = { ...DEFAULT_LEVELS, ...recipe.levels };
if (args.check) {
  await check();
  process.exit(0);
}
if (typeof args.source !== 'string') fail('--source=<mesh> is missing');

function fail(text) {
  console.error(`pack-statue: ${text}`);
  process.exit(1);
}

/* ------------------------------------------------------------------------------------------------ source */

const bytes = readFileSync(resolve(args.source));
const sha = createHash('sha256').update(bytes).digest('hex');
if (recipe.sha256 && sha !== recipe.sha256) console.warn(`pack-statue: the source is not the one the recipe names (sha256 ${sha})`);
/** @type {{pos: Float32Array, nrm: Float32Array, idx: Uint32Array}} */
let mesh;
if (bytes.toString('latin1', 0, 4) === 'glTF') mesh = readGlb(bytes);
else if (args.source.endsWith('.bin')) mesh = await readOldLevel(bytes);
else {
  const { pos, nrm, idx } = await openSculpt(bytes);
  mesh = { pos, nrm, idx };
}

/** Every triangle of the scene of a GLB, with the transforms of its nodes. */
function readGlb(file) {
  let doc = null, bin = null;
  for (let at = 12; at + 8 <= file.length; ) {
    const size = file.readUInt32LE(at), type = file.readUInt32LE(at + 4), chunk = file.subarray(at + 8, at + 8 + size);
    if (type === 0x4e4f534a) doc = JSON.parse(chunk.toString('utf8'));
    else if (type === 0x004e4942) bin = chunk;
    at += 8 + size;
  }
  if (!doc || !bin) fail('the GLB has no geometry of its own (a separate .bin?)');
  for (const e of doc.extensionsRequired || []) if (e !== 'KHR_mesh_quantization') fail(`export the GLB without ${e}`);
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const TYPE = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] };
  const read = (id) => {
    const a = doc.accessors[id], v = doc.bufferViews[a.bufferView], [get, bytes, one] = TYPE[a.componentType], k = SIZE[a.type];
    if (!v || a.sparse || !k) fail('unexpected accessor in the GLB');
    const src = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0));
    const step = v.byteStride || k * bytes, o = new Float64Array(a.count * k);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) o[i * k + c] = src[get](i * step + c * bytes, true) / (a.normalized ? one : 1);
    return o;
  };
  const pos = [], nrm = [], idx = [];
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0,
      2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
      2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1,
    ];
  };
  const times = (p, q) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + p[k * 4 + (i % 4)] * q[(i >> 2) * 4 + k], 0));
  const add = (m, t) => {
    // the inverse transpose turns the normals (up to a scale); a mirrored node turns the triangles round
    const c = [t[5] * t[10] - t[6] * t[9], t[6] * t[8] - t[4] * t[10], t[4] * t[9] - t[5] * t[8], t[2] * t[9] - t[1] * t[10], t[0] * t[10] - t[2] * t[8], t[1] * t[8] - t[0] * t[9], t[1] * t[6] - t[2] * t[5], t[2] * t[4] - t[0] * t[6], t[0] * t[5] - t[1] * t[4]];
    const det = t[0] * c[0] + t[1] * c[1] + t[2] * c[2], turn = det < 0 ? -1 : 1;
    for (const q of m.primitives) {
      if ((q.mode ?? 4) !== 4) fail('the GLB must hold triangles, not strips or lines');
      const p = read(q.attributes.POSITION), n = q.attributes.NORMAL === undefined ? null : read(q.attributes.NORMAL), from = pos.length / 3;
      for (let i = 0; i < p.length; i += 3) {
        for (let k = 0; k < 3; k++) pos.push(t[k] * p[i] + t[4 + k] * p[i + 1] + t[8 + k] * p[i + 2] + t[12 + k]);
        for (let k = 0; k < 3; k++) nrm.push(n ? turn * (c[k] * n[i] + c[3 + k] * n[i + 1] + c[6 + k] * n[i + 2]) : 0);
      }
      const id = q.indices === undefined ? Uint32Array.from({ length: p.length / 3 }, (_, i) => i) : read(q.indices);
      for (let i = 0; i < id.length; i += 3) idx.push(from + id[i], from + id[i + (det < 0 ? 2 : 1)], from + id[i + (det < 0 ? 1 : 2)]);
    }
  };
  const walk = (id, parent) => {
    const n = doc.nodes[id], t = times(parent, local(n));
    if (n.mesh !== undefined) add(doc.meshes[n.mesh], t);
    for (const c of n.children || []) walk(c, t);
  };
  for (const id of doc.scenes[doc.scene || 0].nodes) walk(id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  if (!idx.length) fail('the GLB holds no triangles');
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}

/** A level of the first format: u32 count | i16 xyz / 16384 m | i8 normal | u8 sRGB | i32 index deltas, gzipped. */
async function readOldLevel(file) {
  const { gunzipSync } = await import('node:zlib');
  const raw = gunzipSync(file);
  const n = raw.readUInt32LE(0), t = (raw.length - 4 - n * 12) / 4;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), idx = new Uint32Array(t);
  for (let i = 0; i < n * 3; i++) {
    pos[i] = raw.readInt16LE(4 + i * 2) / 16384;
    nrm[i] = raw.readInt8(4 + n * 6 + i) / 127;
  }
  let a = 0;
  for (let i = 0; i < t; i++) idx[i] = a += raw.readInt32LE(4 + n * 12 + i * 4);
  return { pos, nrm, idx };
}

/* ------------------------------------------------------------------------------------------------- clean */

/** Turn, scale and shift a sculpt that is not in the frame of the statue yet (`fit` of the recipe). */
function fit({ pos, nrm, idx }, { yaw = 0, x = 0, z = 0 }) {
  const c = Math.cos((yaw * Math.PI) / 180), s = Math.sin((yaw * Math.PI) / 180);
  for (const a of [pos, nrm]) {
    for (let i = 0; i < a.length; i += 3) [a[i], a[i + 2]] = [a[i] * c + a[i + 2] * s, a[i + 2] * c - a[i] * s];
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) {
    lo = Math.min(lo, pos[i]);
    hi = Math.max(hi, pos[i]);
  }
  const k = recipe.height / (hi - lo), foot = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] > lo + (hi - lo) * 0.02) continue;
    foot[0] = Math.min(foot[0], pos[i]);
    foot[1] = Math.min(foot[1], pos[i + 2]);
    foot[2] = Math.max(foot[2], pos[i]);
    foot[3] = Math.max(foot[3], pos[i + 2]);
  }
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (pos[i] - (foot[0] + foot[2]) / 2) * k + x;
    pos[i + 1] = (pos[i + 1] - lo) * k;
    pos[i + 2] = (pos[i + 2] - (foot[1] + foot[3]) / 2) * k + z;
  }
  console.log(`fitted: scale ${k.toFixed(4)}, slab ${((foot[2] - foot[0]) * k).toFixed(2)} x ${((foot[3] - foot[1]) * k).toFixed(2)} m`);
  return { pos, nrm, idx };
}

/** One vertex where a texture seam or a border between parts made several: same place, and normals not over an edge. */
function weld({ pos, nrm, idx }) {
  const n = pos.length / 3, map = new Uint32Array(n), at = new Map(), next = new Int32Array(n).fill(-1);
  const out = { pos: [], nrm: [] };
  for (let v = 0; v < n; v++) {
    const [a, b, c] = [nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]], l = Math.hypot(a, b, c);
    const key = `${Math.round(pos[v * 3] * 1e5)},${Math.round(pos[v * 3 + 1] * 1e5)},${Math.round(pos[v * 3 + 2] * 1e5)}`;
    let q = at.get(key) ?? -1;
    for (; q >= 0; q = next[q]) {
      const [x, y, z] = [out.nrm[q * 3], out.nrm[q * 3 + 1], out.nrm[q * 3 + 2]];
      if (!l || a * x + b * y + c * z > 0.8 * l * Math.hypot(x, y, z)) break;
    }
    if (q < 0) {
      q = out.pos.length / 3;
      out.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      out.nrm.push(0, 0, 0);
      next[q] = at.get(key) ?? -1;
      at.set(key, q);
    }
    if (l) for (let k = 0; k < 3; k++) out.nrm[q * 3 + k] += nrm[v * 3 + k] / l;
    map[v] = q;
  }
  return { pos: Float32Array.from(out.pos), nrm: Float32Array.from(out.nrm), idx: idx.map((v) => map[v]) };
}

/** Drop triangles without area and turn round normals that look into the stone. */
function clean({ pos, nrm, idx }) {
  const n = pos.length / 3, keep = [], face = new Float64Array(n * 3);
  let flat = 0, turned = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    const f = cross(pos, a, b, c);
    if (a === b || b === c || a === c || Math.hypot(...f) < 1e-12) {
      flat++;
      continue;
    }
    keep.push(a, b, c);
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) face[v * 3 + k] += f[k];
  }
  const out = new Float32Array(nrm.length);
  for (let i = 0; i < n; i++) {
    let [x, y, z] = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
    const [fx, fy, fz] = [face[i * 3], face[i * 3 + 1], face[i * 3 + 2]];
    const l = Math.hypot(x, y, z), fl = Math.hypot(fx, fy, fz);
    if (fl > 0 && (!(l > 1e-6) || (x * fx + y * fy + z * fz) / (l * fl) < -0.05)) {
      [x, y, z] = [fx, fy, fz];
      turned++;
    }
    const m = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / m;
    out[i * 3 + 1] = y / m;
    out[i * 3 + 2] = z / m;
  }
  console.log(`source: ${n} vertices, ${keep.length / 3} triangles (${flat} without area dropped), ${turned} normals turned round`);
  return { pos, nrm: out, idx: Uint32Array.from(keep) };
}

function cross(p, a, b, c) {
  const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
  const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/* -------------------------------------------------------------------------------------------------- rays */

/** A bounding volume hierarchy over the triangles; `free(origin, direction)` says whether a ray leaves the statue. */
function rayTester({ pos, idx }, floor) {
  const t = idx.length / 3, order = new Uint32Array(t), mid = new Float32Array(t * 3), box = new Float32Array(t * 6);
  for (let i = 0; i < t; i++) {
    order[i] = i;
    for (let k = 0; k < 3; k++) {
      const a = pos[idx[i * 3] * 3 + k], b = pos[idx[i * 3 + 1] * 3 + k], c = pos[idx[i * 3 + 2] * 3 + k];
      box[i * 6 + k] = Math.min(a, b, c);
      box[i * 6 + 3 + k] = Math.max(a, b, c);
      mid[i * 3 + k] = (box[i * 6 + k] + box[i * 6 + 3 + k]) / 2;
    }
  }
  const nodes = []; // x0 y0 z0 x1 y1 z1 left/first count(0 = inner)
  const build = (from, to) => {
    const at = nodes.length;
    nodes.push(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0, 0);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      for (let k = 0; k < 3; k++) {
        nodes[at + k] = Math.min(nodes[at + k], box[order[i] * 6 + k]);
        nodes[at + 3 + k] = Math.max(nodes[at + 3 + k], box[order[i] * 6 + 3 + k]);
        lo[k] = Math.min(lo[k], mid[order[i] * 3 + k]);
        hi[k] = Math.max(hi[k], mid[order[i] * 3 + k]);
      }
    }
    const axis = [0, 1, 2].reduce((b, k) => (hi[k] - lo[k] > hi[b] - lo[b] ? k : b), 0);
    let cut = from;
    if (to - from > 4) {
      const half = (lo[axis] + hi[axis]) / 2;
      for (let i = from; i < to; i++) {
        if (mid[order[i] * 3 + axis] < half) {
          const s = order[i];
          order[i] = order[cut];
          order[cut++] = s;
        }
      }
      if (cut === from || cut === to) cut = (from + to) >> 1;
    }
    if (to - from <= 4) {
      nodes[at + 6] = from;
      nodes[at + 7] = to - from;
    } else {
      build(from, cut);
      nodes[at + 6] = build(cut, to);
    }
    return at;
  };
  build(0, t);
  const N = Float64Array.from(nodes), stack = new Uint32Array(128);
  return (ox, oy, oz, dx, dy, dz) => {
    if (dy < 0 && floor > 0) {
      // through the pedestal
      const s = -oy / dy;
      if (Math.abs(ox + dx * s) < floor && Math.abs(oz + dz * s) < floor) return false;
    }
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let top = 0;
    stack[top++] = 0;
    while (top) {
      const at = stack[--top];
      const x0 = (N[at] - ox) * ix, x1 = (N[at + 3] - ox) * ix;
      const y0 = (N[at + 1] - oy) * iy, y1 = (N[at + 4] - oy) * iy;
      const z0 = (N[at + 2] - oz) * iz, z1 = (N[at + 5] - oz) * iz;
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0);
      if (near > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))) continue;
      const count = N[at + 7];
      if (!count) {
        stack[top++] = at + 8;
        stack[top++] = N[at + 6];
        continue;
      }
      for (let i = N[at + 6], e = i + count; i < e; i++) {
        const a = idx[order[i] * 3] * 3, b = idx[order[i] * 3 + 1] * 3, c = idx[order[i] * 3 + 2] * 3;
        const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
        const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-14) continue;
        const tx = ox - pos[a], ty = oy - pos[a + 1], tz = oz - pos[a + 2];
        const u = (tx * px + ty * py + tz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < 0 || u + v > 1) continue;
        if ((e2x * qx + e2y * qy + e2z * qz) / det > 1e-5) return false;
      }
    }
    return true;
  };
}

/**
 * For every vertex: the share of the open sky it sees (cosine-weighted, 0..1), and how much it can be seen (0: never).
 * Deterministic: the directions are a fixed spiral, turned by the number of the vertex.
 */
function openness(m, floor) {
  const n = m.pos.length / 3, free = rayTester(m, floor), sky = new Float32Array(n), seen = new Uint8Array(n);
  const RAYS = 96, MORE = 320, golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const nx = m.nrm[i * 3], ny = m.nrm[i * 3 + 1], nz = m.nrm[i * 3 + 2];
    const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a; // Duff et al.: a frame round the normal
    const tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny;
    const ox = m.pos[i * 3] + nx * 4e-4, oy = m.pos[i * 3 + 1] + ny * 4e-4, oz = m.pos[i * 3 + 2] + nz * 4e-4;
    const turn = (i * 0.754877666) % (2 * Math.PI);
    let open = 0, looks = 0;
    const cast = (r, z, phi) => {
      const x = r * Math.cos(phi), y = r * Math.sin(phi);
      return free(ox, oy, oz, x * tx + y * bx + z * nx, x * ty + y * by + z * ny, x * tz + y * bz + z * nz);
    };
    for (let k = 0; k < RAYS; k++) {
      const u = (k + 0.5) / RAYS;
      if (cast(Math.sqrt(u), Math.sqrt(1 - u), k * golden + turn)) open++;
    }
    sky[i] = open / RAYS;
    // seen: the number of free looks among MORE spread evenly over the half sphere, up to 255
    if (open > 8) looks = 255;
    else {
      for (let k = 0; k < MORE; k++) {
        const z = 1 - (k + 0.5) / MORE;
        if (cast(Math.sqrt(1 - z * z), z, k * golden + turn)) looks++;
      }
    }
    seen[i] = Math.min(255, looks);
  }
  return { sky, seen };
}

/** Drop the triangles nothing can see, but keep `rings` of them round what can be seen. */
function dropHidden(m, seen, rings) {
  const keep = Uint8Array.from(seen, (v) => (v ? 1 : 0));
  for (let r = 0; r < rings; r++) {
    const was = keep.slice();
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]];
      if (was[a] || was[b] || was[c]) keep[a] = keep[b] = keep[c] = 1;
    }
  }
  const idx = m.idx.filter((_, i) => {
    const t = i - (i % 3);
    return keep[m.idx[t]] && keep[m.idx[t + 1]] && keep[m.idx[t + 2]];
  });
  const area = (list) => {
    let s = 0;
    for (let i = 0; i < list.length; i += 3) s += Math.hypot(...cross(m.pos, list[i], list[i + 1], list[i + 2])) / 2;
    return s;
  };
  console.log(`never seen: ${((1 - idx.length / m.idx.length) * 100).toFixed(1)} % of the triangles, ${((1 - area(idx) / area(m.idx)) * 100).toFixed(1)} % of the surface`);
  return { ...m, idx };
}

/* ------------------------------------------------------------------------------------------------ levels */

/** Lock mask of the vertices inside a region's box. */
function inside(m, box) {
  const o = new Uint8Array(m.pos.length / 3);
  for (let i = 0; i < o.length; i++) {
    let ok = 1;
    for (let k = 0; k < 3; k++) if (m.pos[i * 3 + k] < box[k] || m.pos[i * 3 + k] > box[k + 3]) ok = 0;
    o[i] = ok;
  }
  return o;
}

/** The outermost vertex each way: a sickle tip or an ear of wheat must not shrink. */
function extremes(m, idx) {
  const o = new Uint8Array(m.pos.length / 3);
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      let best = idx[0];
      for (const v of idx) if (sign * m.pos[v * 3 + axis] > sign * m.pos[best * 3 + axis]) best = v;
      o[best] = 1;
    }
  }
  return o;
}

const trisIn = (idx, mask) => {
  let n = 0;
  for (let i = 0; i < idx.length; i += 3) if (mask[idx[i]] && mask[idx[i + 1]] && mask[idx[i + 2]]) n++;
  return n;
};

/** Thin the mesh to one level (see the head of the file, step 3). */
function thin(m, level) {
  const crisp = (level === 'near' || level === 'lite') && recipe.crisp > 0;
  const w = crisp ? recipe.crisp : NORMAL_WEIGHT[level], corner = extremes(m, m.idx), n = corner.length;
  const even = recipe.smooth && (level === 'near' || level === 'lite') ? ['RegularizeLight'] : [];
  const cut = (idx, lock, target) =>
    simplifier.simplifyWithAttributes(idx, m.pos, 3, m.nrm, 3, [w, w, w], lock, Math.max(0, Math.min(idx.length, Math.round(target) * 3)), 1, even)[0];
  let idx = m.idx;
  // what is seen from one look in ten or less, deep in the folds: a few big triangles do. Not where the folds are made
  // darker: a big triangle that ends on the lit cloth would carry the dark of the hollow out into it as a wedge
  const shy = Uint8Array.from(m.seen, (v, i) => (v > 32 || corner[i] ? 0 : 1)), hidden = trisIn(idx, shy);
  if (!(recipe.folds > 0 && (level === 'near' || level === 'lite'))) idx = cut(idx, shy.map((v) => 1 - v), idx.length / 3 - hidden * 0.85);
  const regions = (recipe.regions || []).filter((r) => r.tris?.[level] > 0).map((r) => ({ name: r.name, mask: inside(m, r.box), want: r.tris[level] }));
  // a region may lie round smaller ones that stand before it in the recipe: it takes what they leave
  regions.forEach((r, i) => regions.slice(0, i).forEach((q) => q.mask.forEach((v, k) => v && (r.mask[k] = 0))));
  // a level that is thinned a lot goes down in rounds, regions and the rest in turn: the border between them is locked
  // in every pass, and in one step it would be left as a lace of tiny triangles
  const rounds = Math.max(1, Math.round(Math.log2(idx.length / 3 / levels[level] / 2))) + (crisp ? 1 : 0);
  // the rest has a share of its own in every round: measured against the whole, regions that start much too dense would
  // squeeze it to a few hundred triangles before they are thin themselves
  const any = Uint8Array.from({ length: n }, (_, i) => (regions.some((r) => r.mask[i]) ? 1 : 0));
  const rest = Math.max(levels[level] * 0.15, levels[level] - regions.reduce((sum, r) => sum + Math.min(r.want, trisIn(idx, r.mask)), 0));
  for (let k = 1; k <= rounds; k++) {
    const part = (had, want) => (had <= want ? had : had * (want / had) ** (1 / (rounds - k + 1)));
    const kept = corner.slice();
    for (const r of regions) {
      const had = trisIn(idx, r.mask);
      if (crisp) idx = cutLocal(m, idx, (v) => r.mask[v] && !corner[v], had - part(had, r.want), w);
      else idx = cut(idx, Uint8Array.from({ length: n }, (_, i) => (r.mask[i] && !corner[i] ? 0 : 1)), idx.length / 3 - had + part(had, r.want));
      for (let i = 0; i < n; i++) if (r.mask[i]) kept[i] = 1;
    }
    const dense = trisIn(idx, any);
    const next = cut(idx, kept, k === rounds ? levels[level] : dense + part(idx.length / 3 - dense, rest));
    idx = crisp ? cutBlocks(m, idx, next, kept, k, w) : next;
  }
  return { idx, note: regions.map((r) => `${r.name} ${trisIn(idx, r.mask)}`).concat(regions.length ? `the rest ${idx.length / 3 - trisIn(idx, any)}` : []).join(', ') };
}

/**
 * Take `less` triangles out of the part of the mesh whose vertices are `free`, in a frame of its own. The simplifier reckons with 32-bit
 * numbers on a mesh scaled to one unit: over a whole statue all it knows of differences below half a millimetre is noise, and an eyelid
 * comes out frayed however many triangles it gets. Cut out and scaled up the same lid stays a line.
 */
function cutLocal(m, idx, free, less, w) {
  const mine = [], others = [], map = new Map(), pos = [], nrm = [], lock = [];
  for (let i = 0; i < idx.length; i += 3) (free(idx[i]) || free(idx[i + 1]) || free(idx[i + 2]) ? mine : others).push(idx[i], idx[i + 1], idx[i + 2]);
  if (!(less >= 1) || !mine.length) return idx;
  const back = [], sub = Uint32Array.from(mine, (v) => {
    if (!map.has(v)) {
      map.set(v, back.length);
      back.push(v);
      for (let k = 0; k < 3; k++) {
        pos.push(m.pos[v * 3 + k]);
        nrm.push(m.nrm[v * 3 + k]);
      }
      lock.push(free(v) ? 0 : 1);
    }
    return map.get(v);
  });
  const P = Float32Array.from(pos), own = w * simplifier.getScale(m.pos, 3) / simplifier.getScale(P, 3); // the weight goes by the size of the mesh
  const target = Math.max(0, Math.round(sub.length / 3 - less)) * 3;
  const small = simplifier.simplifyWithAttributes(sub, P, 3, Float32Array.from(nrm), 3, [own, own, own], Uint8Array.from(lock), target, 1)[0];
  const o = new Uint32Array(others.length + small.length);
  o.set(others);
  small.forEach((v, i) => (o[others.length + i] = back[v]));
  return o;
}

/**
 * The same for all that lies in no region, in blocks of 0.32 m. `next` is the plain result over the whole: it says how many triangles each
 * block gives up. The borders of the blocks stay as they are, so every round has them in another place.
 */
function cutBlocks(m, idx, next, kept, round, w) {
  const SIDE = 0.32, shift = (round * 0.38196601 * SIDE) % SIDE;
  const block = (x, y, z) => ((Math.floor((x + shift) / SIDE) + 512) * 1024 + (Math.floor((y + shift) / SIDE) + 512)) * 1024 + Math.floor((z + shift) / SIDE) + 512;
  const of = Float64Array.from({ length: m.pos.length / 3 }, (_, v) => block(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2])), less = new Map();
  const count = (list, sign) => {
    for (let i = 0; i < list.length; i += 3) {
      const mid = [0, 1, 2].map((k) => (m.pos[list[i] * 3 + k] + m.pos[list[i + 1] * 3 + k] + m.pos[list[i + 2] * 3 + k]) / 3), b = block(...mid);
      less.set(b, (less.get(b) || 0) + sign);
    }
  };
  count(idx, 1);
  count(next, -1);
  for (const [b, number] of [...less].sort((p, q) => p[0] - q[0])) idx = cutLocal(m, idx, (v) => of[v] === b && !kept[v], number, w);
  return idx;
}

/**
 * Attributes of the thinned surface as the mean of the dense one: every dense vertex gives its normal and its shade,
 * weighted by the area round it and by how open it is, to the nearest vertex of the level that looks the same way.
 */
function average(m, idx) {
  const n = m.pos.length / 3, area = new Float64Array(n);
  for (let i = 0; i < m.idx.length; i += 3) {
    const a = Math.hypot(...cross(m.pos, m.idx[i], m.idx[i + 1], m.idx[i + 2])) / 6;
    // by how open it is: the ridge of a fold makes the picture, the bottom of it hardly counts
    for (let k = 0; k < 3; k++) area[m.idx[i + k]] += a * m.sky[m.idx[i + k]];
  }
  const used = new Uint8Array(n);
  for (const v of idx) used[v] = 1;
  const CELL = 0.02, grid = new Map(), key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  const cell = (v, k) => Math.floor(m.pos[v * 3 + k] / CELL);
  for (let v = 0; v < n; v++) {
    if (!used[v]) continue;
    const c = key(cell(v, 0), cell(v, 1), cell(v, 2));
    if (!grid.has(c)) grid.set(c, []);
    grid.get(c).push(v);
  }
  const nrm = new Float64Array(n * 3), cav = new Float64Array(n), sky = new Float64Array(n), sum = new Float64Array(n);
  for (let v = 0; v < n; v++) {
    if (!area[v]) continue;
    let best = -1, far = Infinity;
    for (let r = 1; r <= 5 && best < 0; r++) {
      for (let x = cell(v, 0) - r; x <= cell(v, 0) + r; x++) for (let y = cell(v, 1) - r; y <= cell(v, 1) + r; y++) for (let z = cell(v, 2) - r; z <= cell(v, 2) + r; z++) {
        for (const q of grid.get(key(x, y, z)) || []) {
          const dot = m.nrm[v * 3] * m.nrm[q * 3] + m.nrm[v * 3 + 1] * m.nrm[q * 3 + 1] + m.nrm[v * 3 + 2] * m.nrm[q * 3 + 2];
          if (dot < 0.1) continue;
          const d = Math.hypot(m.pos[v * 3] - m.pos[q * 3], m.pos[v * 3 + 1] - m.pos[q * 3 + 1], m.pos[v * 3 + 2] - m.pos[q * 3 + 2]) * (1.6 - 0.6 * dot);
          if (d < far) {
            far = d;
            best = q;
          }
        }
      }
    }
    if (best < 0) continue;
    for (let k = 0; k < 3; k++) nrm[best * 3 + k] += m.nrm[v * 3 + k] * area[v];
    cav[best] += m.cav[v] * area[v];
    sky[best] += m.sky[v] * area[v];
    sum[best] += area[v];
  }
  const o = { pos: m.pos, nrm: m.nrm.slice(), cav: m.cav.slice(), sky: Float64Array.from(m.sky) };
  for (let v = 0; v < n; v++) {
    if (!used[v] || !sum[v]) continue;
    const l = Math.hypot(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]);
    if (l > 1e-9) for (let k = 0; k < 3; k++) o.nrm[v * 3 + k] = nrm[v * 3 + k] / l;
    o.cav[v] = cav[v] / sum[v];
    o.sky[v] = sky[v] / sum[v];
  }
  // the big triangles stretch the dark of the folds over the light ridges: bring the mean back, or the statue would
  // darken at the distance where the levels change
  const k = tone(m, m.idx) / Math.max(1e-6, tone(o, idx));
  for (let v = 0; v < n; v++) if (used[v]) o.cav[v] *= Math.min(1, k);
  return o;
}

/** `even` recipes, mid: normals that look away from the faces round their corner (weighted by area) are turned until they are within about 45 degrees of them. */
function lean(o, idx) {
  const n = o.pos.length / 3, face = new Float64Array(n * 3);
  for (let i = 0; i < idx.length; i += 3) { const c = cross(o.pos, idx[i], idx[i + 1], idx[i + 2]); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) face[idx[i + k] * 3 + j] += c[j]; }
  const nrm = o.nrm.slice();
  for (let v = 0; v < n; v++) {
    const l = Math.hypot(face[v * 3], face[v * 3 + 1], face[v * 3 + 2]); if (l < 1e-12) continue;
    const f = [0, 1, 2].map((k) => face[v * 3 + k] / l), dot = f[0] * nrm[v * 3] + f[1] * nrm[v * 3 + 1] + f[2] * nrm[v * 3 + 2]; if (dot > 0.7) continue;
    const t = 0.7 - dot, q = f.map((c, k) => nrm[v * 3 + k] + c * t * 1.6), m = Math.hypot(...q); if (m < 1e-6) continue;
    for (let k = 0; k < 3; k++) nrm[v * 3 + k] = q[k] / m;
  }
  return { ...o, nrm };
}

/**
 * Attributes of the thinned surface fitted to the dense one (`smooth` recipes, near and lite): the normals and the shade the
 * triangles interpolate shall come as near as they can to those of the dense vertices that lie on them (least squares). A mean
 * washes out the edge of a fold, the normal of one single dense vertex makes a smooth flank look crumpled; this does neither.
 */
function fitted(m, idx) {
  const n = m.pos.length / 3, o = average(m, idx), CELL = 0.05;
  const grid = new Map(), key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512), at = (v) => Math.floor(v / CELL);
  for (let t = 0; t < idx.length; t += 3) {
    const lo = [0, 0, 0], hi = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const a = m.pos[idx[t] * 3 + k], b = m.pos[idx[t + 1] * 3 + k], c = m.pos[idx[t + 2] * 3 + k];
      lo[k] = at(Math.min(a, b, c) - 0.012);
      hi[k] = at(Math.max(a, b, c) + 0.012);
    }
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const c = key(x, y, z), list = grid.get(c);
      if (list) list.push(t);
      else grid.set(c, [t]);
    }
  }
  const area = new Float64Array(n);
  for (let i = 0; i < m.idx.length; i += 3) {
    const a = Math.hypot(...cross(m.pos, m.idx[i], m.idx[i + 1], m.idx[i + 2])) / 6;
    for (let k = 0; k < 3; k++) area[m.idx[i + k]] += a;
  }
  // every dense vertex on the nearest triangle that looks the same way: its corners and their shares
  const face = new Float64Array(idx.length);
  for (let t = 0; t < idx.length; t += 3) {
    const c = cross(m.pos, idx[t], idx[t + 1], idx[t + 2]), l = Math.hypot(...c) || 1;
    for (let k = 0; k < 3; k++) face[t + k] = c[k] / l;
  }
  const S = [], share = [0, 0, 0];
  for (let v = 0; v < n; v++) {
    if (!area[v]) continue;
    const p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], list = grid.get(key(at(p[0]), at(p[1]), at(p[2])));
    if (!list) continue;
    let best = -1, far = 0.03, bary = null;
    for (const t of list) {
      const dot = face[t] * m.nrm[v * 3] + face[t + 1] * m.nrm[v * 3 + 1] + face[t + 2] * m.nrm[v * 3 + 2];
      if (dot < 0) continue;
      const d = onTriangle(m.pos, idx[t], idx[t + 1], idx[t + 2], p, share) * (1.5 - 0.5 * dot);
      if (d < far) {
        far = d;
        best = t;
        bary = share.slice();
      }
    }
    if (best >= 0) S.push(area[v], v, idx[best], idx[best + 1], idx[best + 2], bary[0], bary[1], bary[2]);
  }
  // normal equations, a little tied to the mean, by conjugate gradients
  const hold = new Float64Array(n);
  for (let i = 0; i < S.length; i += 8) for (let k = 0; k < 3; k++) hold[S[i + 2 + k]] += S[i] * S[i + 5 + k];
  const used = new Uint8Array(n);
  for (const v of idx) used[v] = 1;
  for (let v = 0; v < n; v++) hold[v] = used[v] ? 0.06 * hold[v] + 1e-7 : 0;
  const mul = (x, y) => {
    for (let v = 0; v < n; v++) y[v] = hold[v] * x[v];
    for (let i = 0; i < S.length; i += 8) {
      const a = S[i + 2], b = S[i + 3], c = S[i + 4], s = S[i] * (S[i + 5] * x[a] + S[i + 6] * x[b] + S[i + 7] * x[c]);
      y[a] += s * S[i + 5];
      y[b] += s * S[i + 6];
      y[c] += s * S[i + 7];
    }
  };
  const solve = (want, from) => {
    const x = Float64Array.from(from), r = new Float64Array(n), q = new Float64Array(n);
    mul(x, q);
    for (let v = 0; v < n; v++) r[v] = hold[v] * from[v] - q[v];
    for (let i = 0; i < S.length; i += 8) for (let k = 0; k < 3; k++) r[S[i + 2 + k]] += S[i] * S[i + 5 + k] * want(S[i + 1]);
    const d = r.slice();
    let rr = r.reduce((s, v) => s + v * v, 0);
    const end = rr * 1e-8;
    for (let it = 0; it < 80 && rr > end && rr > 0; it++) {
      mul(d, q);
      let dq = 0;
      for (let v = 0; v < n; v++) dq += d[v] * q[v];
      const a = rr / dq;
      let r2 = 0;
      for (let v = 0; v < n; v++) {
        x[v] += a * d[v];
        r[v] -= a * q[v];
        r2 += r[v] * r[v];
      }
      for (let v = 0; v < n; v++) d[v] = r[v] + (r2 / rr) * d[v];
      rr = r2;
    }
    return x;
  };
  const N = [0, 1, 2].map((k) => solve((v) => m.nrm[v * 3 + k], Float64Array.from({ length: n }, (_, v) => (used[v] ? o.nrm[v * 3 + k] : 0))));
  const cav = solve((v) => m.cav[v], Float64Array.from({ length: n }, (_, v) => (used[v] ? o.cav[v] : 0)));
  for (let v = 0; v < n; v++) {
    if (!used[v]) continue;
    const l = Math.hypot(N[0][v], N[1][v], N[2][v]);
    // (a corner that lies on nothing, or where two sides meet back to back, keeps the mean)
    if (l > 0.2 && N[0][v] * o.nrm[v * 3] + N[1][v] * o.nrm[v * 3 + 1] + N[2][v] * o.nrm[v * 3 + 2] > 0.3 * l) for (let k = 0; k < 3; k++) o.nrm[v * 3 + k] = N[k][v] / l;
    o.cav[v] = Math.max(0, Math.min(2, cav[v]));
  }
  return o;
}

/** Distance from `p` to the triangle, and in `share` the weights of its corners at the nearest point. */
function onTriangle(pos, ia, ib, ic, p, share) {
  const A = ia * 3, B = ib * 3, C = ic * 3;
  const ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2], vx = pos[C] - pos[A], vy = pos[C + 1] - pos[A + 1], vz = pos[C + 2] - pos[A + 2];
  const wx = p[0] - pos[A], wy = p[1] - pos[A + 1], wz = p[2] - pos[A + 2];
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz;
  const det = uu * vv - uv * uv;
  let b = -1, c = -1;
  if (det > 1e-16) {
    b = (vv * wu - uv * wv) / det;
    c = (uu * wv - uv * wu) / det;
  }
  if (b < 0 || c < 0 || b + c > 1) { // outside: the nearest of the three edges
    let far = Infinity, bb = 0, cc = 0;
    const edge = (b0, c0, b1, c1) => {
      const ex = (b1 - b0) * ux + (c1 - c0) * vx, ey = (b1 - b0) * uy + (c1 - c0) * vy, ez = (b1 - b0) * uz + (c1 - c0) * vz, qx = wx - b0 * ux - c0 * vx, qy = wy - b0 * uy - c0 * vy, qz = wz - b0 * uz - c0 * vz;
      const l = ex * ex + ey * ey + ez * ez, s = l > 0 ? Math.max(0, Math.min(1, (qx * ex + qy * ey + qz * ez) / l)) : 0, d = (qx - s * ex) ** 2 + (qy - s * ey) ** 2 + (qz - s * ez) ** 2;
      if (d < far) {
        far = d;
        bb = b0 + s * (b1 - b0);
        cc = c0 + s * (c1 - c0);
      }
    };
    edge(0, 0, 1, 0);
    edge(0, 0, 0, 1);
    edge(1, 0, 0, 1);
    b = bb;
    c = cc;
  }
  share[0] = 1 - b - c;
  share[1] = b;
  share[2] = c;
  return Math.hypot(wx - b * ux - c * vx, wy - b * uy - c * vy, wz - b * uz - c * vz);
}

/**
 * Folds that keep their depth after thinning. Two things go wrong at 60 000 triangles. A corner at the end of a fold carries the black of
 * the crevice far out over a bright plane, in triangles: so normals and shade are fitted to the dense surface (`fitted`), and each corner
 * gets what makes the triangles round it look right. And the grooves get shallower and wider, so the real shadow in them is weaker and
 * the cloth looks paler: so what is shaded is shaded a little more. Open planes stay as they are. The seam under the plinth is no fold: a
 * thinned plinth has no corner between its foot and its upper edge, and a dark foot would run up the whole side; it is held at 0.3.
 * @param {number} amount the recipe's `folds`: 1 (draped marble) makes the folds a third darker, never darker than 1.65, where a crevice turns black
 */
function deepen(m, idx, amount) {
  const f = fitted(m, idx), o = { ...m, nrm: f.nrm, cav: Float32Array.from(f.cav) };
  for (const v of new Set(idx)) {
    const c = f.cav[v], t = Math.max(0, Math.min(1, (c - 0.12) / 0.4));
    o.cav[v] = m.pos[v * 3 + 1] < 0.008 ? Math.min(c, 0.3) : Math.min(Math.max(c, 1.65), c * (1 + 0.35 * amount * t * t * (3 - 2 * t)));
  }
  return o;
}

/** Mean cavity of what is seen of a surface. */
function tone(m, idx) {
  let sum = 0, all = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = Math.hypot(...cross(m.pos, idx[i], idx[i + 1], idx[i + 2]));
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k];
      sum += a * m.sky[v] * m.cav[v];
      all += a * m.sky[v];
    }
  }
  return sum / Math.max(1e-9, all);
}

/**
 * Order the triangles so that each one shares vertices with the last few (small numbers in the index stream, and good
 * use of the vertex cache), then number the vertices in the order they are first used.
 */
function arrange(m, idx) {
  const n = m.pos.length / 3, t = idx.length / 3;
  const first = new Uint32Array(n + 1);
  for (const v of idx) first[v + 1]++;
  for (let i = 0; i < n; i++) first[i + 1] += first[i];
  const at = first.slice(), adj = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) adj[at[idx[i]]++] = Math.floor(i / 3);
  const live = Uint32Array.from({ length: n }, (_, i) => first[i + 1] - first[i]);
  const done = new Uint8Array(t), stamp = new Int32Array(n).fill(-1000), list = [];
  let time = 0, cursor = 0, fan = -1;
  const stack = [];
  while (list.length < idx.length) {
    if (fan < 0) {
      while (stack.length && fan < 0) {
        const v = stack.pop();
        if (live[v]) fan = v;
      }
      while (fan < 0) {
        if (!done[cursor]) fan = idx[cursor * 3];
        else cursor++;
      }
    }
    const ring = [];
    for (let i = first[fan]; i < first[fan + 1]; i++) {
      const f = adj[i];
      if (done[f]) continue;
      done[f] = 1;
      // start each triangle at the fan vertex, keep its winding
      const k = [0, 1, 2].find((q) => idx[f * 3 + q] === fan);
      for (let q = 0; q < 3; q++) {
        const v = idx[f * 3 + ((k + q) % 3)];
        list.push(v);
        live[v]--;
        ring.push(v);
        stack.push(v);
        if (time - stamp[v] > 24) stamp[v] = time++;
      }
    }
    let next = -1, best = -1;
    for (const v of ring) {
      if (!live[v]) continue;
      const p = time - stamp[v] + 2 * live[v] <= 24 ? time - stamp[v] : 0;
      if (p > best) {
        best = p;
        next = v;
      }
    }
    fan = next;
  }
  const map = new Int32Array(n).fill(-1), pos = [], nrm = [], cav = [];
  const order = Uint32Array.from(list, (v) => {
    if (map[v] < 0) {
      map[v] = cav.length;
      pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]);
      nrm.push(m.nrm[v * 3], m.nrm[v * 3 + 1], m.nrm[v * 3 + 2]);
      cav.push(m.cav[v]);
    }
    return map[v];
  });
  return { pos, nrm, cav, idx: order };
}

/* -------------------------------------------------------------------------------------------------- main */

await simplifier.ready;
const t0 = performance.now();
if (recipe.fit) mesh = fit(mesh, recipe.fit);
mesh = clean(weld(mesh));
let top = -Infinity;
for (let i = 1; i < mesh.pos.length; i += 3) top = Math.max(top, mesh.pos[i]);
if (recipe.height && Math.abs(top - recipe.height) > 0.02) fail(`the mesh is ${top.toFixed(3)} m tall, the recipe says ${recipe.height}`);

const fine = (recipe.fine || []).map((name) => (recipe.regions || []).find((r) => r.name === name) || fail(`"fine" names no region: ${name}`));
if (mesh.idx.length / 3 > DENSE) {
  // more than anybody sees at arm's length: down to what the rays can go through in minutes
  const as = fine.length ? Uint8Array.from({ length: mesh.pos.length / 3 }) : null; // what stays as it was cast
  for (const r of fine) inside(mesh, r.box).forEach((v, i) => v && (as[i] = 1));
  const less = simplifier.simplifyWithAttributes(mesh.idx, mesh.pos, 3, mesh.nrm, 3, [0.001, 0.001, 0.001], as, DENSE * 3, 1)[0];
  mesh.idx = recipe.crisp > 0 ? cutBlocks(mesh, mesh.idx, less, as || new Uint8Array(mesh.pos.length / 3), 0, recipe.crisp) : less;
  const { pos, nrm, idx } = arrange({ ...mesh, cav: new Float32Array(mesh.pos.length / 3) }, mesh.idx);
  mesh = { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx };
  console.log(`thinned to ${idx.length / 3} triangles`);
}

const stamp = Buffer.from(createHash('sha256').update(`${sha} ${recipe.floor ?? 0.32} ${JSON.stringify(recipe.fit || 0)} 3${fine.length ? JSON.stringify(fine.map((r) => r.box)) : ''}${recipe.crisp > 0 ? ` crisp ${recipe.crisp}` : ''}`).digest('hex'));
let sky, seen;
if (typeof args.cache === 'string' && existsSync(args.cache) && readFileSync(args.cache).subarray(0, 64).equals(stamp)) {
  const kept = readFileSync(args.cache).subarray(64), n = kept.length / 2;
  sky = Float32Array.from(kept.subarray(0, n), (v) => v / 96);
  seen = Uint8Array.from(kept.subarray(n));
} else {
  ({ sky, seen } = openness(mesh, recipe.floor ?? 0.32));
  if (typeof args.cache === 'string') writeFileSync(args.cache, Buffer.concat([stamp, Buffer.from(Uint8Array.from(sky, (v) => Math.round(v * 96))), Buffer.from(seen)]));
}
mesh.cav = Float32Array.from(sky, cavityOf);
mesh.seen = seen;
mesh.sky = sky;
const whole = mesh; // for `far`: so few triangles close over a gap only when the surface under them is whole
mesh = dropHidden(mesh, seen, 2);

/**
 * The cavity of the kit's finish (0 open .. 1 deep fold .. 2 a crevice dark in the sun as well) from the open share of
 * the sky. White marble lights its own folds: with three quarters of the light reflected at every bounce a point that
 * sees half of the sky still gets four fifths of its light.
 */
function cavityOf(s) {
  const light = s / (1 - (recipe.bounce ?? 0.75) * (1 - s));
  return Math.max(0, Math.min(2, (1 - light) / 0.62));
}

const only = typeof args.only === 'string' ? args.only.split(',') : Object.keys(levels);
for (const level of only) {
  if (!(levels[level] > 0)) fail(`no such level: ${level}`);
  const from = level === 'far' ? whole : mesh;
  const { idx, note } = thin(from, level);
  const src = level === 'mid' && recipe.even ? lean(average(from, idx), idx) : level === 'mid' || level === 'far' ? average(from, idx) : recipe.smooth ? fitted(from, idx) : recipe.folds > 0 ? deepen(from, idx, recipe.folds) : from;
  const small = arrange(src, idx);
  const plain = encodeSculpt({ ...small, step: level === 'far' ? 0.0005 : level === 'mid' ? 0.0002 : 0.0001 });
  const back = decodeSculpt(plain);
  let size, file;
  if (level === 'far') {
    file = `${recipe.name}.far.js`;
    const text = `/** The far level of ${recipe.name}.sculpt.json (${back.triangles} triangles), written by scripts/pack-statue.mjs. */\nexport default '${Buffer.from(plain).toString('base64')}';\n`;
    size = text.length;
    if (!args.dry) writeFileSync(join(out, file), text);
  } else {
    file = `${recipe.name}.${level}.vws`;
    const packed = gzipSync(plain, { level: 9 });
    size = packed.length;
    if (!args.dry) writeFileSync(join(out, file), packed);
  }
  console.log(`${file}: ${back.triangles} triangles, ${back.count} vertices, ${size} bytes${note ? ` (${note})` : ''}`);
}
console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`);

async function check() {
  for (const level of Object.keys(levels)) {
    const file = join(out, level === 'far' ? `${recipe.name}.far.js` : `${recipe.name}.${level}.vws`);
    if (!existsSync(file)) {
      console.log(`${level}: ${file} is missing`);
      process.exitCode = 1;
      continue;
    }
    const raw = level === 'far' ? Buffer.from((await import(file)).default, 'base64') : readFileSync(file);
    const s = await openSculpt(raw);
    const b = s.bounds.map((v) => v.toFixed(3));
    console.log(`${basename(file)}: ${s.triangles} triangles, ${s.count} vertices, ${raw.length} bytes, step ${s.step.toFixed(6)} m, x ${b[0]}..${b[3]} y ${b[1]}..${b[4]} z ${b[2]}..${b[5]}`);
  }
}
