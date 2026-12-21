/**
 * The stone of the water front at the mid level drawn in batches: the embankment walls (`embankments` layer) and
 * the bridge bodies (`bridges` layer) of the mid ring share the stone material of the railing set, and one tile of
 * them holds only a few hundred triangles, so one mesh per tile cost 40-70 draw calls for 10-20 thousand triangles.
 * Here every mid tile is a slot of a three.js `BatchedMesh` (src/world/facade/midBatch.js, the pool the mid
 * buildings use): one multi-draw call per batch, culled per tile and per camera.
 *
 * - Two pools: the embankment walls do not cast shadows at mid, the bridges do (as their tile meshes did).
 * - A tile is in its batch while its object is in the scene (the `added` / `removed` events of the empty object the
 *   layer returns), so the tile system shows and hides it like any other object.
 * - The batches are drawn only for the main camera and the shadow maps (the water reflection leaves out the mid
 *   ring anyway: it begins at 300 m or more).
 * - A geometry that cannot be batched (another attribute layout, too big) is drawn by a mesh of its own under the
 *   tile's object, as before.
 */
import { Group, Mesh } from 'three';
import { MidBatches } from '../facade/midBatch.js';

/** Vertices per batch: a mid tile of stone has 100-3000 vertices. */
const STONE_BATCH_VERTICES = 65536;

/** A pool of mid batches that keeps its own cast flag and stays out of `tiles.setMaterial('building')`. */
class StoneBatches extends MidBatches {
  constructor(parent, material, opts) {
    super(parent, material, opts);
    this.cast = !!opts.cast;
  }

  _make(maxI) {
    const b = super._make(maxI);
    b.mesh.castShadow = this.cast;
    b.mesh.receiveShadow = true;
    delete b.mesh.userData.materialSlot;
    return b;
  }
}

const pools = new WeakMap();

/**
 * The shared stone pools of a context.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {import('three').Material} material the stone material of the railing set
 * @param {boolean} cast whether the batch casts shadows
 * @returns {StoneBatches}
 */
export function stoneBatches(ctx, material, cast) {
  let p = pools.get(ctx);
  if (!p) pools.set(ctx, (p = {}));
  const key = cast ? 'cast' : 'flat';
  if (!p[key]) {
    const parent = (ctx.world && ctx.world.tiles && ctx.world.tiles.root) || ctx.scene;
    p[key] = new StoneBatches(parent, material, { camera: ctx.camera, vertices: STONE_BATCH_VERTICES, name: cast ? 'stone mid (cast)' : 'stone mid', cast });
  }
  return p[key];
}

/**
 * The object a layer returns for a mid tile of stone: empty, its geometry drawn by the batch while it is in the
 * scene; or, when the geometry cannot be batched, a mesh of its own under it.
 * @param {StoneBatches} batches
 * @param {import('three').BufferGeometry} geometry tile-local; disposed once copied into a batch
 * @param {{x: number, z: number}} origin the tile's corner in world metres
 * @param {{name: string, castShadow: boolean}} o
 * @returns {Group}
 */
export function midStoneObject(batches, geometry, origin, o) {
  const obj = new Group();
  obj.name = o.name;
  obj.matrixAutoUpdate = false;
  const st = { geometry, handle: null, mesh: null, triangles: geometry.userData.triangles || 0 };
  obj.userData.midStone = st;
  obj.addEventListener('added', () => {
    if (st.handle || st.mesh || !st.geometry) return;
    st.handle = batches.add(st.geometry, origin.x, origin.z);
    if (st.handle) {
      // the batch keeps its own copy; a tile shown again after a level change is built again by its layer
      st.geometry.dispose();
      st.geometry = null;
      return;
    }
    st.mesh = new Mesh(st.geometry, batches.material);
    st.mesh.name = o.name;
    st.mesh.castShadow = !!o.castShadow;
    st.mesh.receiveShadow = true;
    st.mesh.matrixAutoUpdate = false;
    obj.add(st.mesh);
    st.mesh.updateMatrixWorld(true);
  });
  obj.addEventListener('removed', () => {
    if (st.handle) batches.remove(st.handle);
    st.handle = null;
  });
  return obj;
}

/**
 * Free what `midStoneObject` holds (from the layer's `dispose`).
 * @param {Group} obj
 * @param {StoneBatches} batches
 */
export function disposeMidStone(obj, batches) {
  const st = obj.userData.midStone;
  if (!st) return;
  if (st.handle) batches.remove(st.handle);
  st.handle = null;
  if (st.geometry) st.geometry.dispose();
  st.geometry = null;
  if (st.mesh) st.mesh.removeFromParent();
  st.mesh = null;
}
