/**
 * The mid-level building tiles drawn together: a pool of three.js `BatchedMesh`es, one multi-draw call each,
 * instead of one mesh (one draw call) per tile. About 70 mid tiles are in view at street level and up to 220 from
 * the air; they fit in 4 to 6 batches.
 *
 * A tile's geometry (tile-local, as the worker made it) is copied into a slot of a batch and drawn as one instance
 * whose matrix puts it at the tile's corner; three.js culls and sorts the instances per camera (main pass and every
 * shadow cascade). A slot freed by a tile that leaves is reused by the next tile that fits in it (best fit); a new
 * batch is made only when no batch has room, and a batch that empties is thrown away. Only the ranges written are
 * uploaded (`addUpdateRange`), except once, when a batch is made (its whole buffer, `capacity` vertices).
 *
 * The materials that draw a batch need the `USE_BATCHING` path of three.js; the facade and roof extensions add the
 * batch matrix to the world position they compute themselves (src/world/facade/material.js, roofMaterial.js).
 *
 * Passes other than the main view and the shadow maps (the water reflection) do not draw the batches: the
 * reflection leaves out every tile beyond 400 m anyway, and the mid ring begins at 300 m or more.
 *
 * Pure bookkeeping (`SlotPool`) is separate from three.js so that it can be tested in node.
 */
import { BatchedMesh, Matrix4 } from 'three';
import { hideNeedless, restoreInstances } from './shadowCull.js';

/** Vertices of one batch (about 13 MB with the building vertex layout). */
export const BATCH_VERTICES = 262144;
/** Indices per vertex reserved in a batch (the building meshes use 1.1-1.5). */
const INDEX_RATIO = 1.5;
/** Slots of a batch (instances). */
const BATCH_SLOTS = 256;
/** A free slot is reused for a geometry that needs at least this share of it. */
const MIN_FILL = 0.6;

/**
 * Slot bookkeeping of one batch: a growing tail and free slots of known size. Pure (no three.js).
 */
export class SlotPool {
  /**
   * @param {number} vertices capacity in vertices
   * @param {number} indices capacity in indices
   */
  constructor(vertices, indices) {
    this.vertices = vertices;
    this.indices = indices;
    this.tailV = 0;
    this.tailI = 0;
    /** Free slots: `{ id, v, i }` (reserved vertices and indices). */
    this.free = [];
    /** Vertices in free slots. */
    this.freeV = 0;
    this.used = 0;
  }

  /**
   * Best free slot for a geometry of `v` vertices and `i` indices: the smallest that holds it and that it fills to
   * at least MIN_FILL (of the vertices); -1 when none.
   */
  bestFree(v, i) {
    let best = -1;
    let bestV = Infinity;
    for (let k = 0; k < this.free.length; k++) {
      const s = this.free[k];
      if (s.v < v || s.i < i || v < s.v * MIN_FILL) continue;
      if (s.v < bestV) {
        best = k;
        bestV = s.v;
      }
    }
    return best;
  }

  /** True when the tail still holds `v` vertices and `i` indices. */
  fitsTail(v, i) {
    return this.tailV + v <= this.vertices && this.tailI + i <= this.indices;
  }

  /** Take free slot number `k` (from `bestFree`). @returns {{id: number, v: number, i: number}} */
  take(k) {
    const s = this.free[k];
    this.free[k] = this.free[this.free.length - 1];
    this.free.pop();
    this.freeV -= s.v;
    this.used++;
    return s;
  }

  /** Reserve `v` vertices and `i` indices at the tail (after `fitsTail`). */
  append(id, v, i) {
    this.tailV += v;
    this.tailI += i;
    this.used++;
    return { id, v, i };
  }

  /** Give a slot back. */
  release(slot) {
    this.free.push(slot);
    this.freeV += slot.v;
    this.used--;
  }

  /** Forget the free slots and move the tail to `v`, `i` (after the batch was packed). */
  packed(v, i) {
    this.free.length = 0;
    this.freeV = 0;
    this.tailV = v;
    this.tailI = i;
  }
}

const _m = new Matrix4();

/**
 * The pool of batches of one material.
 */
export class MidBatches {
  /**
   * @param {import('three').Object3D} parent where the batches hang (the tile root: identity matrix)
   * @param {import('three').Material} material
   * @param {Object} [opts]
   * @param {import('three').Camera} [opts.camera] the main camera: other cameras (reflections) skip the batches
   * @param {number} [opts.vertices] vertices per batch (BATCH_VERTICES)
   * @param {string} [opts.name]
   */
  constructor(parent, material, opts = {}) {
    this.parent = parent;
    this.material = material;
    this.camera = opts.camera || null;
    this.capacity = opts.vertices || BATCH_VERTICES;
    this.name = opts.name || 'buildings mid';
    /** @type {{mesh: BatchedMesh, pool: SlotPool}[]} */
    this.batches = [];
    /** Attribute layout (name -> itemSize, normalized, array type) of the first geometry; others must match. */
    this._layout = null;
    this.stats = { batches: 0, tiles: 0, vertices: 0, made: 0, packed: 0 };
  }

  /** True when `geometry` has the layout of the batches (the first geometry sets it). */
  compatible(geometry) {
    if (!geometry.index || !geometry.attributes.position) return false;
    const names = Object.keys(geometry.attributes);
    if (!this._layout) return true;
    if (names.length !== this._layout.length) return false;
    for (const [name, size, norm, type] of this._layout) {
      const a = geometry.attributes[name];
      if (!a || a.itemSize !== size || a.normalized !== norm || a.array.constructor !== type) return false;
    }
    return true;
  }

  /**
   * Draw a tile geometry (tile-local) at `(x, 0, z)`.
   * @param {import('three').BufferGeometry} geometry with bounding sphere; its arrays are copied, not kept
   * @param {number} x
   * @param {number} z
   * @returns {{batch: Object, slot: Object, instance: number}|null} null when it cannot be batched (layout,
   *   size): draw it on its own then
   */
  add(geometry, x, z) {
    if (!this.compatible(geometry)) return null;
    const v = geometry.attributes.position.count;
    const i = geometry.index.count;
    const maxI = Math.ceil(this.capacity * INDEX_RATIO);
    if (v === 0 || i === 0 || v > this.capacity / 4 || i > maxI / 4) return null;
    if (!this._layout) {
      this._layout = Object.keys(geometry.attributes).map((n) => {
        const a = geometry.attributes[n];
        return [n, a.itemSize, a.normalized, a.array.constructor];
      });
    }
    // a free slot of the right size in any batch, then the tail of any batch, then a new batch
    let target = null;
    let slot = null;
    let bestV = Infinity;
    for (const b of this.batches) {
      if (b.mesh.instanceCount >= b.mesh.maxInstanceCount) continue;
      const k = b.pool.bestFree(v, i);
      if (k >= 0 && b.pool.free[k].v < bestV) {
        bestV = b.pool.free[k].v;
        target = b;
        slot = k;
      }
    }
    if (target) {
      slot = target.pool.take(slot);
      target.mesh.setGeometryAt(slot.id, geometry);
    } else {
      target = this.batches.find((b) => b.pool.fitsTail(v, i) && b.mesh.instanceCount < b.mesh.maxInstanceCount) || this._pack(v, i) || this._make(maxI);
      const id = target.mesh.addGeometry(geometry, v, i);
      slot = target.pool.append(id, v, i);
    }
    const instance = target.mesh.addInstance(slot.id);
    target.mesh.setMatrixAt(instance, _m.makeTranslation(x, 0, z));
    this.stats.tiles++;
    this.stats.vertices += v;
    return { batch: target, slot, instance, v };
  }

  /** Stop drawing a tile added by `add`. */
  remove(handle) {
    if (!handle || handle.removed) return;
    handle.removed = true;
    const b = handle.batch;
    b.mesh.deleteInstance(handle.instance);
    b.pool.release(handle.slot);
    this.stats.tiles--;
    this.stats.vertices -= handle.v;
    if (this.stats.tiles === 0) this.dispose(); // nothing left (the tiles were all unloaded)
    else if (b.pool.used === 0 && this.batches.some((o) => o !== b && o.pool.used === 0)) {
      // a second empty batch gives its memory back (one is kept for the next tiles)
      this.batches.splice(this.batches.indexOf(b), 1);
      b.mesh.removeFromParent();
      b.mesh.dispose();
      this.stats.batches = this.batches.length;
    }
  }

  /**
   * A batch whose free slots are too small for what comes, packed (the free slots dropped, the rest moved to the
   * front, the moved part uploaded again): the one with the most free room, when packing makes room for `v`, `i`
   * and frees at least a quarter of it. Rare: about once per few hundred tiles on a long flight.
   * @returns {Object|null} the batch, its tail now holding `v`, `i`
   */
  _pack(v, i) {
    let best = null;
    for (const b of this.batches) {
      if (b.mesh.instanceCount >= b.mesh.maxInstanceCount) continue;
      if (b.pool.freeV < b.pool.vertices / 4) continue;
      if (!best || b.pool.freeV > best.pool.freeV) best = b;
    }
    if (!best) return null;
    const m = best.mesh;
    for (const s of best.pool.free) m.deleteGeometry(s.id);
    m.optimize();
    best.pool.packed(m._nextVertexStart, m._nextIndexStart);
    this.stats.packed++;
    return best.pool.fitsTail(v, i) ? best : null;
  }

  _make(maxI) {
    const mesh = new BatchedMesh(BATCH_SLOTS, this.capacity, maxI, this.material);
    mesh.name = this.name;
    mesh.userData.materialSlot = 'building';
    // the instances are culled one by one; the bounds of the whole batch would go stale as tiles come and go
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    const main = this.camera;
    if (main) {
      const draw = mesh.onBeforeRender;
      mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
        draw.call(this, renderer, scene, camera, geometry, material, group);
        if (camera !== main) this._multiDrawCount = 0;
      };
    }
    // the far shadow cascade leaves out the tiles that the cascade before it covers alone (shadowCull.js)
    const shadow = mesh.onBeforeShadow;
    const hidden = [];
    mesh.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, depthMaterial, group) {
      hideNeedless(this, shadowCamera, hidden);
      shadow.call(this, renderer, object, camera, shadowCamera, geometry, depthMaterial, group);
      if (hidden.length) restoreInstances(this, hidden);
    };
    const b = { mesh, pool: new SlotPool(this.capacity, maxI) };
    this.batches.push(b);
    this.parent.add(mesh);
    mesh.updateMatrixWorld(true);
    this.stats.batches = this.batches.length;
    this.stats.made++;
    return b;
  }

  /** Use another material (tiles.setMaterial). */
  setMaterial(material) {
    this.material = material;
    for (const b of this.batches) b.mesh.material = material;
  }

  dispose() {
    for (const b of this.batches) {
      b.mesh.removeFromParent();
      b.mesh.dispose();
    }
    this.batches = [];
    this.stats.batches = 0;
  }
}
