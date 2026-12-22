/**
 * Offline bake of the original procedural Ceres study (ЛС-24, Summer Garden).
 * Run node scripts/pack-ceres.mjs /path/to/Ceres.glb to replace the three meshes.
 * The 37 MB sculpt is an authoring input only. No GLB loader or simplifier ships with the city.
 * Source SHA-256: 1836a9563c00959191dfe051f598fa02a0f3943f51f40013d8b9b15c4d0f00f4
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js';

const file = readFileSync(process.argv[2]);
const length = file.readUInt32LE(12);
const doc = JSON.parse(file.toString('utf8', 20, 20 + length));
const primitive = doc.meshes[0].primitives[0];
const dir = new URL('../src/cities/spb/landmarks/summer-garden/ceres/', import.meta.url);

// The sculpt is one indexed primitive, in metres with no node transform or interleaving.
function read(id, ArrayType, component, type) {
  const a = doc.accessors[id], view = doc.bufferViews[a.bufferView];
  if (a.componentType !== component || a.type !== type || view.byteStride) throw Error('Unexpected sculpt layout');
  return new ArrayType(file.buffer, file.byteOffset + 28 + length + view.byteOffset + (a.byteOffset || 0),
    a.count * ({ VEC3: 3, VEC4: 4, SCALAR: 1 })[type]);
}

const pos = read(primitive.attributes.POSITION, Float32Array, 5126, 'VEC3');
const normal = read(primitive.attributes.NORMAL, Float32Array, 5126, 'VEC3');
const color = read(primitive.attributes.COLOR_0, Uint8Array, 5121, 'VEC4');
const triangles = read(primitive.indices, Uint32Array, 5125, 'SCALAR');
const srgb = Uint8Array.from({ length: 256 }, (_, i) => {
  const x = i / 255;
  return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
});

// Keep the six silhouette extrema fixed, including the sickle tip, wheat and integral slab.
const lock = new Uint8Array(pos.length / 3);
for (let axis = 0; axis < 3; axis++) {
  for (const sign of [-1, 1]) {
    let best = axis;
    for (let i = axis; i < pos.length; i += 3) if (sign * pos[i] > sign * pos[best]) best = i;
    lock[Math.floor(best / 3)] = 1;
  }
}

// Preserve the original eyelids, lips and cheeks at walking distance.
const portrait = lock.slice();
for (let i = 0; i < pos.length; i += 3) {
  const x = pos[i], y = pos[i + 1], z = pos[i + 2];
  if (y > 1.54 && y < 1.704 && x > -0.06 && x < 0.14 && z > 0.045) portrait[i / 3] = 1;
}

await simplify.ready;
for (const [lod, target, weight] of [['near', 284000, 0.003], ['mid', 16500, 0.004], ['far', 1850, 0.006]]) {
  // Attribute-aware collapses retain small changes of curvature in the face and folds.
  const [indices] = simplify.simplifyWithAttributes(triangles, pos, 3, normal, 3,
    [weight, weight, weight], lod === 'near' ? portrait : lock, target * 3, 1);
  const [remap, count] = simplify.compactMesh(indices);
  const xyz = new Int16Array(3 * count), nrm = new Int8Array(3 * count), rgb = new Uint8Array(3 * count);
  for (let i = 0; i < remap.length; i++) {
    if (remap[i] >= count) continue;
    for (let k = 0; k < 3; k++) {
      const j = 3 * remap[i] + k;
      xyz[j] = Math.round(pos[i * 3 + k] * 16384);
      nrm[j] = Math.round(normal[i * 3 + k] * 127);
      rgb[j] = srgb[color[i * 4 + k]];
    }
  }
  // Delta coding keeps neighbouring indices small even for the 32-bit close-up mesh.
  for (let i = indices.length - 1; i > 0; i--) indices[i] -= indices[i - 1];
  const packed = gzipSync(Buffer.concat([new Uint32Array([count]), xyz, nrm, rgb, indices]
    .map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))), { level: 9 });
  writeFileSync(new URL(lod + '.bin', dir), packed);
  console.log(lod, count, 'vertices', indices.length / 3, 'triangles', packed.length, 'bytes');
}
