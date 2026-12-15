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
    /** distance of each instance from the camera (sorted, see TreeRenderer._fillNear) */
    this.dist = new Float32Array(256);
    /** which instances a shadow cascade of half-size r draws: (r, count) => instances, or null for all */
    this.shadowCount = null;
    this.counter = null;
    const self = this;
    this.mesh.onAfterRender = function () {
      if (self.counter) {
        self.counter.calls++;
        self.counter.triangles += this.geometry.instanceCount * self.trianglesPer;
      }
    };
    this.mesh.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry) {
      if (self.shadowCount) geometry.instanceCount = self.shadowCount(shadowCamera.right, self.count, self.dist);
      if (self.counter && geometry.instanceCount > 0) {
        self.counter.shadowCalls++;
        self.counter.triangles += geometry.instanceCount * self.trianglesPer;
      }
    };
    this.mesh.onAfterShadow = function (renderer, object, camera, shadowCamera, geometry) {
      geometry.instanceCount = self.count;
    };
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

    // Shadow cascades (src/render/sky/cascades.js) are boxes of half-size r around the camera, 40 m for the
    // nearest on the street, four times more for each next one. A cascade draws only the trees whose shadows can
    // fall in it and not in a nearer cascade already: LOD 0 (far to near) beyond a fifth of its size in the far
    // cascades, LOD 1 (near to far) within reach of the near one.
    const upTo = (dist, n, d) => {
      let lo = 0;
      let hi = n;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (dist[mid] <= d) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    const lod0Shadow = (r, n, dist) => {
      if (r < 70) return n;
      // dist is sorted far to near: draw while dist > r / 5
      let lo = 0;
      let hi = n;
      const d = r * 0.2;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (dist[mid] > d) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    // LOD 1 stops at the 160 m cascade; beyond it the impostors cast (quads that face the light in the shadow
    // pass), so the far cascades cost one cheap call
    const lod1Shadow = (r, n, dist) => (r < 70 ? upTo(dist, n, r * 1.25) : r < 400 ? n : 0);
    const impShadow = (r, n) => (r < 70 ? 0 : n);
    this.counter = { calls: 0, shadowCalls: 0, triangles: 0 };
    for (const b of this.lod0) {
      b.shadowCount = lod0Shadow;
      b.counter = this.counter;
    }
    for (const b of this.lod1) {
      b.shadowCount = lod1Shadow;
      b.counter = this.counter;
    }
    this.imp.counter = this.counter;
    this.imp.shadowCount = impShadow;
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
    this.imp.mesh.castShadow = on;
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
    const c = this.counter;
    this.lastFrame = { calls: c.calls, shadowCalls: c.shadowCalls, triangles: c.triangles };
    c.calls = 0;
    c.shadowCalls = 0;
    c.triangles = 0;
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
    const cx = cam.x;
    const cy = cam.y;
    const cz = cam.z;
    // candidates: key = metres * 2^20 + source slot; the source slots point into the tiles' arrays
    const cand0 = this._cand0 || (this._cand0 = Array.from({ length: FAMILY_COUNT }, () => ({ keys: new Float64Array(256), n: 0 })));
    const cand1 = this._cand1 || (this._cand1 = Array.from({ length: 2 }, () => ({ keys: new Float64Array(1024), n: 0 })));
    const src = this._src || (this._src = []);
    let ns = 0;
    for (const c of cand0) c.n = 0;
    for (const c of cand1) c.n = 0;
    const push = (c, key) => {
      if (c.n >= c.keys.length) {
        const k = new Float64Array(c.keys.length * 2);
        k.set(c.keys);
        c.keys = k;
      }
      c.keys[c.n++] = key;
    };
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
          const slot = ns++;
          src[slot * 2] = arr;
          src[slot * 2 + 1] = o;
          const key = Math.floor(Math.sqrt(d2) * 4) * 1048576 + slot;
          if (d2 < r0 * r0) push(cand0[fam], key);
          if (d2 > r1lo * r1lo) push(cand1[LOD1_OF[fam]], key);
        }
      }
    }
    // LOD 0 far to near (a far cascade draws a prefix: the trees the near cascade does not cover),
    // LOD 1 near to far (the near cascade draws a prefix)
    const fill = (b, c, reverse) => {
      const keys = c.keys.subarray(0, c.n).sort();
      b.reserve(c.n);
      const out = b.data;
      const dist = b.dist.length >= c.n ? b.dist : (b.dist = new Float32Array(Math.max(c.n, b.dist.length * 2)));
      for (let q = 0; q < c.n; q++) {
        const key = keys[reverse ? c.n - 1 - q : q];
        const slot = key % 1048576;
        const arr = src[slot * 2];
        const o = src[slot * 2 + 1];
        const p = q * S;
        for (let k = 0; k < S; k++) out[p + k] = arr[o + k];
        dist[q] = Math.floor(key / 1048576) / 4;
      }
      b.sphere.center.set(cx, cy, cz);
      b.commit(c.n);
      return c.n;
    };
    let n0 = 0;
    let n1 = 0;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      this.lod0[f].sphere.radius = r0 + 30;
      n0 += fill(this.lod0[f], cand0[f], true);
    }
    for (let k = 0; k < 2; k++) {
      this.lod1[k].sphere.radius = r1hi + 30;
      n1 += fill(this.lod1[k], cand1[k], false);
    }
    for (let i = 0; i < src.length; i += 2) src[i] = null;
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
