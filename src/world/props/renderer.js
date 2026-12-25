/**
 * Instanced drawing of the street furniture (main thread): one InstancedMesh per model of the catalogue
 * (models.js) and one for the faces of the atlas; pools grow on demand, a mesh with nothing in range is hidden.
 *
 * Tiles hand in resolved records (`TileEntry`: world matrices and states per instance); `fill()` copies the
 * instances within the draw distance into the pools, model by model, at a few hertz (whenever the camera has
 * moved a few metres). Signal heads keep a link to their slot, so a state change shows at once.
 */
import { InstancedMesh, InstancedBufferAttribute, PlaneGeometry, DynamicDrawUsage, Group } from 'three';
import { geometryFromMeshData } from '../meshdata.js';
import { ITEM_SIZES } from './geom.js';
import { MODELS } from './models.js';
import { STRIDE, I, FACE, TEXT_BASE, FACE_FLAG } from './kinds.js';
import { cloneExtended } from '../../core/shader.js';
import { nearShadowsOnly, castsFarShadow } from '../../render/sky/cascades.js';

/** Face reach (share of the draw distance) by face id. */
function propFaceReach(id) {
  if (id >= TEXT_BASE) return 0.7;
  if (id >= FACE.POSTER) return 1.5;
  if (id === FACE.DIAL) return 1.2;
  return 1.0;
}

/**
 * @typedef {Object} TileEntry
 * @property {string} key
 * @property {number} cx @property {number} cz world centre
 * @property {Uint16Array} models model index per instance
 * @property {Float32Array} inst records (kinds.js STRIDE), tile-local
 * @property {Float32Array|null} mats world matrices, 16 per instance (null until the heights are resolved)
 * @property {Int32Array[]} byModel instance indices per model
 * @property {Float32Array} faces records @property {Float32Array|null} fmats world matrices of the faces
 * @property {Float32Array} fuv uv rectangles of the faces (4 per face; text faces are set by the system)
 * @property {Map<number, Object>} heads head objects by instance index
 */

export class PropRenderer {
  /**
   * @param {{parent: import('three').Object3D, models: Object[], material: import('three').Material,
   *   water: import('three').Material, faces: import('three').Material, uniforms: Object,
   *   defs?: Object[], faceReach?: (id: number) => number, name?: string}} o `defs`: the model catalogue
   *   (default: the furniture's MODELS); a def may carry `near` (metres: drawn only beyond it), `until` (metres: not
   *   beyond it) and `of` (the id of the model whose instances it draws: a far level)
   */
  constructor(o) {
    this.root = new Group();
    this.root.name = o.name || 'props';
    o.parent.add(this.root);
    this.U = o.uniforms;
    this.defs = o.defs || MODELS;
    this.faceReach = o.faceReach || propFaceReach;
    /** Faces flagged FAR are drawn only beyond this distance, metres. */
    this.faceNear = 0;
    this.distance = 180;
    this.shadows = true;
    this.gen = 0;
    /** @type {Array<{mesh: InstancedMesh, cap: number, reach: number, tris: number, def: Object}>} */
    this.pools = [];
    this.defs.forEach((def, k) => {
      const geo = geometryFromMeshData(o.models[k], ITEM_SIZES);
      const pool = { mesh: null, geo, cap: 0, reach: def.reach || 1, tris: o.models[k].triangles || (o.models[k].count || 0) / 3, def, count: 0 };
      pool.src = def.of !== undefined ? this.defs.findIndex((d) => d.id === def.of) : k;
      pool.farShadow = def.farShadow !== undefined ? !!def.farShadow : castsFarShadow(o.models[k].bounds);
      // each pool its own copy of the material (one shared program): three uploads a material's uniforms only
      // when the material changes between draws, and the fade distance (uPropFade) differs per pool
      if (def.water) pool.material = o.water;
      else {
        pool.material = cloneExtended(o.material);
        pool.ownMaterial = true;
      }
      this.pools.push(pool);
    });
    this.facePool = { mesh: null, geo: new PlaneGeometry(1, 1), cap: 0, reach: 1.5, tris: 2, count: 0, material: o.faces };
    this.counter = { calls: 0, triangles: 0 };
  }

  _grow(pool, need) {
    if (pool.cap >= need) return;
    let cap = Math.max(16, pool.cap);
    while (cap < need) cap *= 2;
    const old = pool.mesh;
    const geo = old ? old.geometry : pool.geo;
    const mesh = new InstancedMesh(geo, pool.material, cap);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.name = pool.def ? `${this.root.name}:${pool.def.id}` : `${this.root.name}:faces`;
    if (pool === this.facePool) {
      geo.setAttribute('aUv', new InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(DynamicDrawUsage));
      geo.setAttribute('aFace', new InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(DynamicDrawUsage));
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else {
      geo.setAttribute('aState', new InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(DynamicDrawUsage));
      mesh.castShadow = !!pool.def.shadow && this.shadows;
      mesh.receiveShadow = true;
      if (!pool.farShadow) nearShadowsOnly(mesh);
      if (pool.def.water) mesh.renderOrder = pool.def.order || 2;
    }
    const U = this.U;
    const reach = pool.reach;
    const counter = this.counter;
    mesh.onBeforeRender = () => {
      const d = this.distance * (pool === this.facePool ? reach : pool.reach);
      U.uPropFade.value.set(d * 0.82, d);
      counter.calls++;
      counter.triangles += mesh.count * pool.tris;
    };
    if (old) {
      this.root.remove(old);
      old.dispose();
    }
    pool.mesh = mesh;
    pool.cap = cap;
    this.root.add(mesh);
  }

  /**
   * Hide, through `hide(mesh)`, the pools that the water reflection leaves out: the small models (the ones that
   * cast into shadow cascade 0 only, `castsFarShadow`) and the faces. For `userData.reflectionCull` of the
   * system root (src/world/water/reflection.js).
   * @param {(o: import('three').Object3D) => void} hide
   */
  hideSmall(hide) {
    for (let k = 0; k < this.pools.length; k++) {
      const p = this.pools[k];
      if (p.mesh && !p.farShadow) hide(p.mesh);
    }
    if (this.facePool.mesh) hide(this.facePool.mesh);
  }

  setShadows(on) {
    this.shadows = !!on;
    for (const p of this.pools) if (p.mesh) p.mesh.castShadow = !!p.def.shadow && this.shadows;
  }

  /**
   * Copy the instances in range into the pools.
   * @param {Iterable<TileEntry>} tiles
   * @param {{x: number, z: number}} cam
   */
  fill(tiles, cam) {
    this.gen++;
    const gen = this.gen;
    const D = this.distance;
    const list = [];
    const maxReach = 2.0 * D + 250;
    for (const e of tiles) {
      if (!e.mats) continue;
      if ((e.cx - cam.x) ** 2 + (e.cz - cam.z) ** 2 > maxReach * maxReach) continue;
      list.push(e);
    }
    for (let m = 0; m < this.pools.length; m++) {
      const pool = this.pools[m];
      const R = pool.def.until > 0 ? Math.min(D * pool.reach, pool.def.until) : D * pool.reach;
      const R2 = R * R;
      const src = pool.src;
      const N2 = pool.def.near > 0 ? pool.def.near * pool.def.near : -1;
      let n = 0;
      // count first, so the pool grows once
      for (const e of list) {
        const ids = e.byModel[src];
        if (!ids || !ids.length) continue;
        if ((e.cx - cam.x) ** 2 + (e.cz - cam.z) ** 2 > (R + 180) ** 2) continue;
        for (let q = 0; q < ids.length; q++) {
          const k = ids[q];
          const o = k * 16;
          const dx = e.mats[o + 12] - cam.x;
          const dz = e.mats[o + 14] - cam.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= R2 && d2 >= N2) n++;
        }
      }
      if (n === 0) {
        pool.count = 0;
        if (pool.mesh) {
          pool.mesh.count = 0;
          pool.mesh.visible = false;
        }
        continue;
      }
      this._grow(pool, n);
      const mesh = pool.mesh;
      const M = mesh.instanceMatrix.array;
      const S = mesh.geometry.getAttribute('aState');
      const A = S.array;
      let c = 0;
      for (const e of list) {
        const ids = e.byModel[src];
        if (!ids || !ids.length) continue;
        for (let q = 0; q < ids.length; q++) {
          const k = ids[q];
          const o = k * 16;
          const dx = e.mats[o + 12] - cam.x;
          const dz = e.mats[o + 14] - cam.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > R2 || d2 < N2) continue;
          M.set(e.mats.subarray(o, o + 16), c * 16);
          const r = k * STRIDE;
          A[c * 4] = e.inst[r + I.SEED];
          A[c * 4 + 1] = e.inst[r + I.TINT];
          A[c * 4 + 2] = e.inst[r + I.A];
          A[c * 4 + 3] = e.inst[r + I.B];
          if (e.heads) {
            const h = e.heads.get(k);
            if (h) {
              h.slotMesh = mesh;
              h.slot = c;
              h.gen = gen;
            }
          }
          c++;
        }
      }
      mesh.count = c;
      mesh.visible = c > 0;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.needsUpdate = true;
      S.clearUpdateRanges();
      S.needsUpdate = true;
      pool.count = c;
    }
    this._fillFaces(list, cam);
  }

  _fillFaces(list, cam) {
    const pool = this.facePool;
    const D = this.distance;
    let n = 0;
    for (const e of list) if (e.fmats) n += e.faces.length / STRIDE;
    if (n === 0) {
      if (pool.mesh) {
        pool.mesh.count = 0;
        pool.mesh.visible = false;
      }
      return;
    }
    this._grow(pool, n);
    const mesh = pool.mesh;
    const M = mesh.instanceMatrix.array;
    const UV = mesh.geometry.getAttribute('aUv');
    const FA = mesh.geometry.getAttribute('aFace');
    let c = 0;
    for (const e of list) {
      if (!e.fmats) continue;
      const nf = e.faces.length / STRIDE;
      for (let k = 0; k < nf; k++) {
        const r = k * STRIDE;
        const id = e.faces[r + 8];
        const o = k * 16;
        const dx = e.fmats[o + 12] - cam.x;
        const dz = e.fmats[o + 14] - cam.z;
        const R = D * this.faceReach(id);
        const d2 = dx * dx + dz * dz;
        if (d2 > R * R) continue;
        if (this.faceNear > 0 && d2 < this.faceNear * this.faceNear && (e.faces[r + 9] & FACE_FLAG.FAR)) continue;
        const u = k * 4;
        if (e.fuv[u + 2] <= e.fuv[u]) continue; // no texture (a text slot not assigned)
        M.set(e.fmats.subarray(o, o + 16), c * 16);
        UV.array[c * 4] = e.fuv[u];
        UV.array[c * 4 + 1] = e.fuv[u + 1];
        UV.array[c * 4 + 2] = e.fuv[u + 2];
        UV.array[c * 4 + 3] = e.fuv[u + 3];
        FA.array[c * 2] = e.faces[r + 9];
        FA.array[c * 2 + 1] = e.faces[r + 10];
        c++;
      }
    }
    mesh.count = c;
    mesh.visible = c > 0;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.needsUpdate = true;
    UV.clearUpdateRanges();
    UV.needsUpdate = true;
    FA.clearUpdateRanges();
    FA.needsUpdate = true;
    pool.count = c;
  }

  /** Write the state of one drawn instance (a signal head) straight into its slot. */
  writeState(h, a, b) {
    if (h.gen !== this.gen || !h.slotMesh) return;
    const S = h.slotMesh.geometry.getAttribute('aState');
    if (!S || h.slot >= h.slotMesh.count) return;
    S.array[h.slot * 4 + 2] = a;
    S.array[h.slot * 4 + 3] = b;
    S.addUpdateRange(h.slot * 4 + 2, 2);
    S.needsUpdate = true;
  }

  /** Triangles and draw calls of the pools as filled. */
  stats() {
    let tris = 0;
    let draws = 0;
    let instances = 0;
    const per = {};
    for (const p of this.pools) {
      if (!p.mesh || !p.mesh.visible) continue;
      draws++;
      tris += p.count * p.tris;
      instances += p.count;
      per[p.def.id] = p.count;
    }
    if (this.facePool.mesh && this.facePool.mesh.visible) {
      draws++;
      tris += this.facePool.count * 2;
      per.faces = this.facePool.count;
    }
    return { draws, triangles: Math.round(tris), instances, per };
  }

  dispose() {
    for (const p of [...this.pools, this.facePool]) {
      if (p.mesh) p.mesh.dispose();
      if (p.geo) p.geo.dispose();
      if (p.ownMaterial) p.material.dispose();
    }
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}

/**
 * World matrix of an instance record: translation (wx, wy, wz), yaw about y, lean about the model's x, scale.
 * Column-major into `out` at `o`.
 */
export function composeMatrix(out, o, wx, wy, wz, yaw, lean, sx, sy, sz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  // R = Ry(yaw) · Rx(lean); columns scaled by (sx, sy, sz)
  out[o] = c * sx;
  out[o + 1] = 0;
  out[o + 2] = -s * sx;
  out[o + 3] = 0;
  out[o + 4] = s * sl * sy;
  out[o + 5] = cl * sy;
  out[o + 6] = c * sl * sy;
  out[o + 7] = 0;
  out[o + 8] = s * cl * sz;
  out[o + 9] = -sl * sz;
  out[o + 10] = c * cl * sz;
  out[o + 11] = 0;
  out[o + 12] = wx;
  out[o + 13] = wy;
  out[o + 14] = wz;
  out[o + 15] = 1;
}
