/**
 * Turning the typed arrays that mesh workers return (`MeshData`, see geom/meshbuf.js) into three.js objects.
 */
import { BufferAttribute, BufferGeometry, Box3, Mesh, Sphere, Vector3 } from 'three';

/** Attributes stored as normalised integers. Everything else is passed as it is. */
const NORMALIZED = { normal: true, color: true };
const ITEM_SIZE = { position: 3, normal: 3, color: 3, uv: 2, aSurf: 4, aSeed: 1, aWall: 4, aGround: 4 };

/**
 * @param {import('./geom/meshbuf.js').MeshData} data
 * @param {Object<string, number>} [itemSizes] item sizes of attributes not known here
 * @returns {BufferGeometry} with bounding box and sphere set; `geometry.userData.bytes` is its buffer size
 */
export function geometryFromMeshData(data, itemSizes) {
  const g = new BufferGeometry();
  let bytes = data.index.byteLength;
  for (const name in data.attributes) {
    const arr = data.attributes[name];
    const size = ITEM_SIZE[name] || (itemSizes && itemSizes[name]) || 1;
    g.setAttribute(name, new BufferAttribute(arr, size, !!NORMALIZED[name]));
    bytes += arr.byteLength;
  }
  g.setIndex(new BufferAttribute(data.index, 1));
  const b = data.bounds;
  const min = new Vector3(b[0], b[1], b[2]);
  const max = new Vector3(b[3], b[4], b[5]);
  g.boundingBox = new Box3(min, max);
  const centre = min.clone().add(max).multiplyScalar(0.5);
  g.boundingSphere = new Sphere(centre, centre.distanceTo(max));
  g.userData.bytes = bytes;
  g.userData.triangles = data.triangles;
  return g;
}

/**
 * A static mesh in tile-local coordinates from worker data.
 * @param {import('./geom/meshbuf.js').MeshData} data
 * @param {import('three').Material} material
 * @param {Object} [opts]
 * @param {string} [opts.name]
 * @param {string} [opts.slot] name of the material in `ctx.world.tiles.materials`; lets `tiles.setMaterial`
 *   swap it later
 * @param {boolean} [opts.castShadow] default false
 * @param {boolean} [opts.receiveShadow] default true
 * @param {boolean} [opts.release] let go of the CPU copy of the arrays once they are on the GPU, in the
 *   geometry and in `data` (see `releaseAfterUpload`); default false
 * @returns {Mesh}
 */
export function meshFromData(data, material, opts = {}) {
  const mesh = new Mesh(geometryFromMeshData(data), material);
  mesh.name = opts.name || '';
  if (opts.slot) mesh.userData.materialSlot = opts.slot;
  mesh.castShadow = !!opts.castShadow;
  mesh.receiveShadow = opts.receiveShadow !== false;
  mesh.matrixAutoUpdate = false;
  if (opts.release) releaseAfterUpload(mesh.geometry, data);
  return mesh;
}

/**
 * Drop the CPU copy of a static geometry's arrays once three.js has uploaded them (each attribute on its own
 * upload), so that only the GPU holds the mesh. Saves the size of the mesh in JS memory (about 55 MB for the
 * tiles in range on the high preset). Bounds stay (set by `geometryFromMeshData`), drawing and shadows work.
 *
 * Only for geometry nothing reads again: afterwards the arrays are null, so a raycast against the mesh, a
 * bounds computation, `needsUpdate` or a lost WebGL context fails. Collision and ground queries do not read
 * meshes (they use `solids` and `query`), so tile meshes qualify unless a layer reads its own arrays later.
 * The arrays are also removed from `data` (the MeshData the geometry was made from, often kept in
 * `tile.results`): as long as anything holds them, nothing is freed.
 * @param {BufferGeometry} geometry
 * @param {import('./geom/meshbuf.js').MeshData} [data]
 * @returns {BufferGeometry} the same geometry
 */
export function releaseAfterUpload(geometry, data) {
  const attrs = data && data.attributes;
  for (const name in geometry.attributes) {
    geometry.attributes[name].onUpload(function () {
      this.array = null;
      if (attrs && name in attrs) attrs[name] = null;
    });
  }
  if (geometry.index) {
    geometry.index.onUpload(function () {
      this.array = null;
      if (data) data.index = null;
    });
  }
  geometry.userData.releasesArrays = true;
  return geometry;
}

/** Sum of `geometry.userData.bytes` (or the attribute sizes) over an object tree: what showing it uploads. */
export function uploadBytes(object) {
  let total = 0;
  object.traverse((o) => {
    const g = o.geometry;
    if (!g) return;
    if (g.userData && g.userData.bytes) total += g.userData.bytes;
    else {
      for (const name in g.attributes) {
        const a = g.attributes[name];
        if (a && a.array) total += a.array.byteLength;
      }
      if (g.index && g.index.array) total += g.index.array.byteLength;
    }
  });
  return total;
}
