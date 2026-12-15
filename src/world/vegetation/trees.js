/**
 * Drawing the trees and shrubs: a fixed handful of instanced draw calls however many trees are loaded.
 *
 * - LOD 0: the full model of each geometry family (five meshes), for the trees nearest the camera;
 * - LOD 1: a cheap broad-leaved model (it takes every broad-leaved species, shaped by the shader) and a cheap
 *   conifer, for the middle distance;
 * - impostors: one quad per tree for everything else in the loaded tiles, up to the tree draw distance.
 *
 * The three levels overlap in distance bands and cross-fade with complementary dither patterns (material.js).
 * The LOD 0 and LOD 1 lists are rebuilt from the loaded tiles a few times a second (only the trees around the
 * camera are copied); the impostor list only when the set of tiles or a setting changes.
 */
import {
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  Sphere,
  Vector3,
} from 'three';
import { INSTANCE_STRIDE, INST } from './classify.js';
import { FAMILY, FAMILY_COUNT, SPECIES } from './species.js';
import { treeGeometry, impostorQuad } from './impostor.js';
import { createTreeMaterial, createImpostorMaterial } from './material.js';
import { FAMILY_SHAPE } from './treegeom.js';

const S = INSTANCE_STRIDE;
/** Family of each species index. */
const SPECIES_FAMILY = Int8Array.from(SPECIES.map((s) => s.family));
/** LOD 1 mesh of each family: 0 broad-leaved, 1 conifer. */
const LOD1_OF = Int8Array.from([0, 0, 0, 1, 0]);

/** One instanced mesh with a growable instance buffer. */
class Batch {
  /**
   * @param {import('three').BufferGeometry} base geometry to instance (attributes are shared)
   * @param {{material: import('three').Material, depth: import('three').Material, band: {value: import('three').Vector4}}} mats
   * @param {number} capacity
   * @param {string} name
   */
  constructor(base, mats, capacity, name) {
    this.base = base;
    this.mats = mats;
    this.name = name;
    this.count = 0;
    this.trianglesPer = base.index ? base.index.count / 3 : 2;
    this.mesh = new Mesh(base, mats.material);
    this.mesh.name = name;
    this.mesh.customDepthMaterial = mats.depth;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.mesh.userData.vegetation = true;
    this.sphere = new Sphere(new Vector3(), 1);
    this._alloc(capacity);
  }

  _alloc(capacity) {
    const old = this.data;
    this.capacity = capacity;
    this.data = new Float32Array(capacity * S);
    if (old) this.data.set(old.subarray(0, Math.min(old.length, this.data.length)));
    // the base attributes are shared, not copied
    const g = new InstancedBufferGeometry();
    for (const k in this.base.attributes) g.setAttribute(k, this.base.attributes[k]);
    g.setIndex(this.base.index);
    g.instanceCount = 0;
    this.buffer = new InstancedInterleavedBuffer(this.data, S, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    g.setAttribute('iPos', new InterleavedBufferAttribute(this.buffer, 4, INST.X));
    g.setAttribute('iShp', new InterleavedBufferAttribute(this.buffer, 4, INST.CR));
    g.setAttribute('iExt', new InterleavedBufferAttribute(this.buffer, 4, INST.FLAGS));
    g.boundingSphere = this.sphere;
    g.userData.shared = true;
    const prev = this.mesh.geometry;
    this.mesh.geometry = g;
    if (prev && prev !== this.base) prev.dispose();
  }

  /** Make room for n instances (keeps the content). */
  reserve(n) {
    if (n <= this.capacity) return;
    let c = this.capacity;
    while (c < n) c *= 2;
    this._alloc(c);
  }

  /** Upload the first `count` instances. */
  commit(count) {
    this.count = count;
    const g = this.mesh.geometry;
    g.instanceCount = count;
    this.mesh.visible = count > 0;
    if (count > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, count * S);
      this.buffer.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh.geometry !== this.base) this.mesh.geometry.dispose();
    this.mats.material.dispose();
    this.mats.depth.dispose();
  }
}

/**
 * @typedef {Object} TreeTile
 * @property {Float32Array} trees
 * @property {Float32Array} shrubs
 * @property {number} cx tile centre, world x
 * @property {number} cz tile centre, world z
 */

export class TreeRenderer {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent where the meshes go
   * @param {Object} o.shared createSharedUniforms (material.js)
   * @param {Object[]} o.lod0 LOD 0 mesh data per family (treegeom.js)
   * @param {Object[]} o.lod1 LOD 1 mesh data: [broad-leaved, conifer]
   * @param {{atlas: import('three').Texture, cols: number, rows: number}} o.impostors impostor.js bake
   * @param {number} o.tileSize
   */
  constructor(o) {
    this.shared = o.shared;
    this.tileSize = o.tileSize;
    /** @type {Batch[]} */
    this.lod0 = [];
    /** @type {Batch[]} */
    this.lod1 = [];
    for (let f = 0; f < FAMILY_COUNT; f++) {
      const geom = treeGeometry(o.lod0[f], true);
      const mats = createTreeMaterial(o.shared, FAMILY_SHAPE[f], 0);
      const b = new Batch(geom, mats, 512, `trees-lod0-${f}`);
      this.lod0.push(b);
      o.parent.add(b.mesh);
    }
    for (let k = 0; k < 2; k++) {
      const geom = treeGeometry(o.lod1[k], true);
      const fam = k === 0 ? FAMILY.EGG : FAMILY.CONIFER;
      const mats = createTreeMaterial(o.shared, FAMILY_SHAPE[fam], 1);
      const b = new Batch(geom, mats, k === 0 ? 4096 : 1024, `trees-lod1-${k}`);
      this.lod1.push(b);
      o.parent.add(b.mesh);
    }
    const impMats = createImpostorMaterial(o.shared, o.impostors);
    this.imp = new Batch(impostorQuad(), impMats, 16384, 'trees-impostors');
    this.imp.mesh.frustumCulled = false;
    o.parent.add(this.imp.mesh);

    this.bands = { d0: 45, d1: 150, dt: 1600 };
    this.density = 1;
    this.shadows = true;
    this._lastCam = new Vector3(1e9, 0, 0);
    this._timer = 0;
    this._impDirty = true;
    this._counts0 = new Int32Array(FAMILY_COUNT);
    this._counts1 = new Int32Array(2);
    this.stats = { lod0: 0, lod1: 0, impostors: 0, loaded: 0 };
    this.setBands(this.bands);
  }

  /**
   * Distances of the levels.
   * @param {{d0: number, d1: number, dt: number}} b end of LOD 0, end of LOD 1, draw distance (metres)
   */
  setBands(b) {
    this.bands = { ...b };
    const d0 = Math.max(8, b.d0);
    const d1 = Math.max(d0 + 20, b.d1);
    const dt = Math.max(d1 + 50, b.dt);
    const f0 = Math.max(5, d0 * 0.18);
    const f1 = Math.max(10, d1 * 0.15);
    const ft = Math.max(40, dt * 0.08);
    this._f = { d0, d1, dt, f0, f1, ft };
    for (const x of this.lod0) x.mats.band.value.set(-2, -1, d0 - f0, d0);
    for (const x of this.lod1) x.mats.band.value.set(d0 - f0, d0, d1 - f1, d1);
    this.imp.mats.band.value.set(d1 - f1, d1, dt - ft, dt);
    this.force();
  }

  /** Share of the trees drawn, 0..1 (a stable choice by each tree's seed). */
  setDensity(d) {
    this.density = d;
    this.force();
    this._impDirty = true;
  }

  setShadows(on) {
    this.shadows = on;
    for (const b of this.lod0) b.mesh.castShadow = on;
    for (const b of this.lod1) b.mesh.castShadow = on;
  }

  /** Rebuild the lists at the next update. */
  force() {
    this._timer = 0;
    this._lastCam.set(1e9, 0, 0);
  }

  /** The set of tiles changed. */
  tilesChanged() {
    this._impDirty = true;
    this.force();
  }

  /**
   * @param {Map<string, TreeTile>} tiles
   * @param {Vector3} cam camera position
   * @param {number} dt seconds
   */
  update(tiles, cam, dt) {
    this.shared.uVegCam.value.copy(cam);
    if (this._impDirty) {
      this._impDirty = false;
      this._fillImpostors(tiles, cam);
    }
    this._timer -= dt;
    const moved = this._lastCam.distanceToSquared(cam);
    if (this._timer > 0 && moved < 9) return;
    this._timer = 0.3;
    this._lastCam.copy(cam);
    this._fillNear(tiles, cam);
  }

  _keep(arr, o) {
    return this.density >= 1 || arr[o + INST.SEED] < this.density;
  }

  _fillImpostors(tiles, cam) {
    let n = 0;
    for (const t of tiles.values()) n += (t.trees.length + t.shrubs.length) / S;
    this.imp.reserve(n);
    const out = this.imp.data;
    let c = 0;
    let loaded = 0;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const t of tiles.values()) {
      for (const arr of [t.trees, t.shrubs]) {
        for (let o = 0; o < arr.length; o += S) {
          loaded++;
          if (!this._keep(arr, o)) continue;
          const p = c * S;
          for (let k = 0; k < S; k++) out[p + k] = arr[o + k];
          c++;
        }
      }
      x0 = Math.min(x0, t.cx);
      x1 = Math.max(x1, t.cx);
      z0 = Math.min(z0, t.cz);
      z1 = Math.max(z1, t.cz);
    }
    if (c > 0) {
      this.imp.sphere.center.set((x0 + x1) / 2, 10, (z0 + z1) / 2);
      this.imp.sphere.radius = Math.hypot(x1 - x0, z1 - z0) / 2 + this.tileSize + 40;
    }
    this.imp.commit(c);
    this.stats.impostors = c;
    this.stats.loaded = loaded;
  }

  _fillNear(tiles, cam) {
    const { d0, d1, f0 } = this._f;
    const m = 10; // the camera moves between two rebuilds
    const r0 = d0 + m;
    const r1lo = Math.max(0, d0 - f0 - m);
    const r1hi = d1 + m;
    const reach = r1hi + this.tileSize * 0.75;
    const c0 = this._counts0;
    const c1 = this._counts1;
    c0.fill(0);
    c1.fill(0);
    // first pass: count, so the buffers can grow once
    const cx = cam.x;
    const cy = cam.y;
    const cz = cam.z;
    for (let pass = 0; pass < 2; pass++) {
      if (pass === 1) {
        for (let f = 0; f < FAMILY_COUNT; f++) this.lod0[f].reserve(c0[f]);
        for (let k = 0; k < 2; k++) this.lod1[k].reserve(c1[k]);
        c0.fill(0);
        c1.fill(0);
      }
      for (const t of tiles.values()) {
        const tx = t.cx - cx;
        const tz = t.cz - cz;
        if (tx * tx + tz * tz > reach * reach) continue;
        for (const arr of [t.trees, t.shrubs]) {
          for (let o = 0; o < arr.length; o += S) {
            if (!this._keep(arr, o)) continue;
            const dx = arr[o] - cx;
            const dy = arr[o + 1] + arr[o + 3] * 0.5 - cy;
            const dz = arr[o + 2] - cz;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > r1hi * r1hi) continue;
            const fam = SPECIES_FAMILY[arr[o + INST.SPECIES] | 0] || 0;
            if (d2 < r0 * r0) {
              if (pass === 1) {
                const out = this.lod0[fam].data;
                const p = c0[fam] * S;
                for (let k = 0; k < S; k++) out[p + k] = arr[o + k];
              }
              c0[fam]++;
            }
            if (d2 > r1lo * r1lo) {
              const l = LOD1_OF[fam];
              if (pass === 1) {
                const out = this.lod1[l].data;
                const p = c1[l] * S;
                for (let k = 0; k < S; k++) out[p + k] = arr[o + k];
              }
              c1[l]++;
            }
          }
        }
      }
    }
    let n0 = 0;
    let n1 = 0;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      const b = this.lod0[f];
      b.sphere.center.set(cx, cy, cz);
      b.sphere.radius = r0 + 30;
      b.commit(c0[f]);
      n0 += c0[f];
    }
    for (let k = 0; k < 2; k++) {
      const b = this.lod1[k];
      b.sphere.center.set(cx, cy, cz);
      b.sphere.radius = r1hi + 30;
      b.commit(c1[k]);
      n1 += c1[k];
    }
    this.stats.lod0 = n0;
    this.stats.lod1 = n1;
  }

  /** Triangles submitted per frame (main pass, before the shader collapses hidden instances). */
  triangles() {
    let t = 0;
    for (const b of this.lod0) t += b.count * b.trianglesPer;
    for (const b of this.lod1) t += b.count * b.trianglesPer;
    t += this.imp.count * 2;
    return t;
  }

  meshes() {
    return [...this.lod0.map((b) => b.mesh), ...this.lod1.map((b) => b.mesh), this.imp.mesh];
  }

  dispose() {
    for (const b of [...this.lod0, ...this.lod1, this.imp]) {
      b.mesh.removeFromParent();
      b.dispose();
      b.base.dispose();
    }
  }
}
