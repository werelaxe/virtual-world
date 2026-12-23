/**
 * All railings and pedestals of the city in a handful of draw calls (`ctx.world.railings`).
 *
 * The embankment and bridge builders hand over lists of bays and pedestals per tile ("sources"). A few times a
 * second the lists around the camera are sorted into instance buffers, one InstancedMesh per kind:
 * - iron bays near the camera: the real geometry of the pattern (patterns.js), with cast figures in a finer version
 *   within CLOSE metres;
 * - iron bays farther away: one textured card each, the same pattern painted into a texture;
 * - pedestals, obelisks, lanterns, mooring rings: their real geometry.
 * So the cost follows what is near the player, not what is loaded.
 *
 * ```js
 * const railings = await getRailings(ctx);
 * railings.setSource('e:3_4:17', { ox, oz, bays, posts, group: 'embankment' });   // tile-local lists
 * railings.removeSource('e:3_4:17');
 * ```
 * Bay: `x0, y0, z0, x1, y1, z1, RAIL type, colour 0xRRGGBB`; pedestal: `x, y, z, dirX, dirZ, POST type, colour,
 * scale` (BAY_STRIDE / POST_STRIDE of build.js).
 */
import { InstancedMesh, BufferGeometry, BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute } from 'three';
import { createStoneMaterial, createIronMaterial, createCardTexture, createCardMaterial } from './materials.js';
import { BAY_STRIDE, POST_STRIDE } from './build.js';
import { nearShadowsOnly, castsFarShadow } from '../../render/sky/cascades.js';

const _c = new Color();

function geometryOf(data, withEmb) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.position, 3));
  g.setAttribute('normal', new BufferAttribute(data.normal, 3));
  if (data.color) g.setAttribute('color', new BufferAttribute(data.color, 3));
  if (withEmb && data.aEmb) g.setAttribute('aEmb', new BufferAttribute(data.aEmb, 3));
  g.setIndex(new BufferAttribute(data.index, 1));
  return g;
}

function cardGeometry(clear, height) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, clear, 0, 0, clear, height, 0, 0, height, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Metres from the camera within which a bay with cast figures shows their finest version. */
const CLOSE = 11;

/** A growable InstancedMesh. */
class Pool {
  constructor(scene, geometry, material, name, opts = {}) {
    this.scene = scene;
    this.geometry = geometry;
    this.material = material;
    this.name = name;
    this.opts = opts;
    this.capacity = 0;
    this.count = 0;
    this.mesh = null;
    this.triangles = geometry.index ? geometry.index.count / 3 : 0;
  }

  begin() {
    this.count = 0;
  }

  _grow(need) {
    let cap = Math.max(256, this.capacity);
    while (cap < need) cap *= 2;
    const old = this.mesh;
    const mesh = new InstancedMesh(this.geometry, this.material, cap);
    mesh.name = this.name;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = !!this.opts.castShadow;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    if (this.opts.renderOrder) mesh.renderOrder = this.opts.renderOrder;
    if (this.opts.noReflection) mesh.userData.noWaterReflection = true;
    if (this.opts.nearShadow) nearShadowsOnly(mesh);
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0, this.count * 16));
      mesh.instanceColor.array.set(old.instanceColor.array.subarray(0, this.count * 3));
      this.scene.remove(old);
      old.dispose();
    }
    this.scene.add(mesh);
    this.mesh = mesh;
    this.capacity = cap;
  }

  /** Reserve the next instance and return its index. */
  next() {
    if (this.count >= this.capacity) this._grow(this.count + 1);
    return this.count++;
  }

  end() {
    const mesh = this.mesh;
    if (!mesh) return;
    mesh.count = this.count;
    mesh.visible = this.count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.dispose();
    }
    this.geometry.dispose();
  }
}

export class Railings {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{rails: Object, posts: Object}} kit result of the worker task `waterfront.kit`
   */
  constructor(ctx, kit) {
    this.ctx = ctx;
    /** The shared granite material (walls, pedestals, bridge stone). */
    this.stone = createStoneMaterial(ctx);
    this.iron = createIronMaterial();
    /** Distances in metres by source group: `{ detail, cards, posts }`. Set by the systems from their settings. */
    this.distances = {
      embankment: { detail: 45, cards: 300, posts: 300 },
      bridge: { detail: 45, cards: 300, posts: 400 },
    };
    this.detail = new Map();
    this.close = new Map();
    this.cards = new Map();
    this.posts = new Map();
    this._textures = [];
    this._materials = [];
    for (const key of Object.keys(kit.rails)) {
      const type = Number(key);
      const r = kit.rails[key];
      // the ironwork is real geometry only within the detail distance: cascade 0 covers it
      this.detail.set(type, new Pool(ctx.scene, geometryOf(r, false), this.iron, `railing-${type}`, { castShadow: true, noReflection: true, nearShadow: true }));
      const tex = createCardTexture(r);
      const mat = createCardMaterial(tex);
      this._textures.push(tex);
      this._materials.push(mat);
      this.cards.set(type, new Pool(ctx.scene, cardGeometry(r.clear, r.height), mat, `railing-card-${type}`, { renderOrder: 60 }));
      this.detail.get(type).clear = r.clear;
      if (r.close) {
        const fine = new Pool(ctx.scene, geometryOf(r.close, false), this.iron, `railing-close-${type}`, { castShadow: true, noReflection: true, nearShadow: true });
        fine.clear = r.clear;
        this.close.set(type, fine);
      }
      this.cards.get(type).clear = r.clear;
    }
    for (const key of Object.keys(kit.posts)) {
      const type = Number(key);
      const g = geometryOf(kit.posts[key], true);
      g.computeBoundingBox();
      const bb = g.boundingBox;
      // parapet pedestals and mooring rings cast into cascade 0 only, obelisks and lanterns into all
      const nearShadow = !castsFarShadow([bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z]);
      this.posts.set(type, new Pool(ctx.scene, g, this.stone, `pedestal-${type}`, { castShadow: true, nearShadow }));
    }
    /** @type {Map<string, {ox: number, oz: number, bays: Float32Array, posts: Float32Array, group: string, cx: number, cz: number, r: number}>} */
    this.sources = new Map();
    this._dirty = true;
    this._at = { x: Infinity, y: 0, z: 0 };
    this._colors = new Map();
    /** Counters of the last sort. */
    this.stats = { detail: 0, cards: 0, posts: 0, triangles: 0, drawCalls: 0, sources: 0 };
  }

  /**
   * Add or replace the lists of a tile.
   * @param {string} id
   * @param {{ox: number, oz: number, bays: Float32Array, posts: Float32Array, group?: 'embankment'|'bridge'}} src
   *   `ox`, `oz`: world position of the local origin
   */
  setSource(id, src) {
    const bays = src.bays || new Float32Array(0);
    const posts = src.posts || new Float32Array(0);
    if (!bays.length && !posts.length) {
      this.removeSource(id);
      return;
    }
    // bounding circle in plan, for a quick reject
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    const grow = (x, z) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    };
    for (let k = 0; k < bays.length; k += BAY_STRIDE) {
      grow(bays[k], bays[k + 2]);
      grow(bays[k + 3], bays[k + 5]);
    }
    for (let k = 0; k < posts.length; k += POST_STRIDE) grow(posts[k], posts[k + 2]);
    this.sources.set(id, {
      ox: src.ox,
      oz: src.oz,
      bays,
      posts,
      group: src.group === 'bridge' ? 'bridge' : 'embankment',
      cx: src.ox + (minX + maxX) / 2,
      cz: src.oz + (minZ + maxZ) / 2,
      r: Math.hypot(maxX - minX, maxZ - minZ) / 2,
    });
    this._dirty = true;
  }

  removeSource(id) {
    if (this.sources.delete(id)) this._dirty = true;
  }

  /** Ask for a new sort on the next update (after a change of the distances). */
  refresh() {
    this._dirty = true;
  }

  _color(hex, out, o) {
    let c = this._colors.get(hex);
    if (!c) {
      _c.setHex(hex);
      c = [_c.r, _c.g, _c.b];
      this._colors.set(hex, c);
    }
    out[o] = c[0];
    out[o + 1] = c[1];
    out[o + 2] = c[2];
  }

  /** Call once per frame (several callers in one frame are fine: it only works when something changed). */
  update() {
    const cam = this.ctx.camera.position;
    const at = this._at;
    const moved = Math.abs(cam.x - at.x) + Math.abs(cam.y - at.y) + Math.abs(cam.z - at.z);
    if (!this._dirty && moved < 2.5) return;
    this._dirty = false;
    at.x = cam.x;
    at.y = cam.y;
    at.z = cam.z;
    for (const p of this.detail.values()) p.begin();
    for (const p of this.close.values()) p.begin();
    for (const p of this.cards.values()) p.begin();
    for (const p of this.posts.values()) p.begin();
    const stats = this.stats;
    stats.detail = stats.cards = stats.posts = stats.sources = 0;

    for (const src of this.sources.values()) {
      const dist = this.distances[src.group];
      const reach = Math.max(dist.cards, dist.posts) + src.r;
      const sx = src.cx - cam.x;
      const sz = src.cz - cam.z;
      if (sx * sx + sz * sz > reach * reach) continue;
      stats.sources++;
      const dd = dist.detail * dist.detail;
      const cc = dist.cards * dist.cards;
      const pp = dist.posts * dist.posts;
      const b = src.bays;
      for (let k = 0; k < b.length; k += BAY_STRIDE) {
        const x0 = b[k] + src.ox;
        const y0 = b[k + 1];
        const z0 = b[k + 2] + src.oz;
        const x1 = b[k + 3] + src.ox;
        const y1 = b[k + 4];
        const z1 = b[k + 5] + src.oz;
        const mx = (x0 + x1) / 2 - cam.x;
        const my = (y0 + y1) / 2 - cam.y;
        const mz = (z0 + z1) / 2 - cam.z;
        const d2 = mx * mx + my * my + mz * mz;
        if (d2 > cc) continue;
        const type = b[k + 6];
        const pool = d2 < dd ? (d2 < CLOSE * CLOSE && this.close.get(type)) || this.detail.get(type) : this.cards.get(type);
        if (!pool) continue;
        const i = pool.next();
        const hx = x1 - x0;
        const hz = z1 - z0;
        const hl = Math.hypot(hx, hz) || 1;
        const s = 1 / pool.clear;
        const e = pool.mesh.instanceMatrix.array;
        const o = i * 16;
        e[o] = hx * s;
        e[o + 1] = (y1 - y0) * s;
        e[o + 2] = hz * s;
        e[o + 3] = 0;
        e[o + 4] = 0;
        e[o + 5] = 1;
        e[o + 6] = 0;
        e[o + 7] = 0;
        e[o + 8] = -hz / hl;
        e[o + 9] = 0;
        e[o + 10] = hx / hl;
        e[o + 11] = 0;
        e[o + 12] = x0;
        e[o + 13] = y0;
        e[o + 14] = z0;
        e[o + 15] = 1;
        this._color(b[k + 7], pool.mesh.instanceColor.array, i * 3);
        if (d2 < dd) stats.detail++;
        else stats.cards++;
      }
      const p = src.posts;
      for (let k = 0; k < p.length; k += POST_STRIDE) {
        const x = p[k] + src.ox;
        const y = p[k + 1];
        const z = p[k + 2] + src.oz;
        const mx = x - cam.x;
        const my = y - cam.y;
        const mz = z - cam.z;
        if (mx * mx + my * my + mz * mz > pp) continue;
        const pool = this.posts.get(p[k + 5]);
        if (!pool) continue;
        const i = pool.next();
        const dx = p[k + 3];
        const dz = p[k + 4];
        const sc = p[k + 7] || 1;
        const e = pool.mesh.instanceMatrix.array;
        const o = i * 16;
        e[o] = dx * sc;
        e[o + 1] = 0;
        e[o + 2] = dz * sc;
        e[o + 3] = 0;
        e[o + 4] = 0;
        e[o + 5] = sc;
        e[o + 6] = 0;
        e[o + 7] = 0;
        e[o + 8] = -dz * sc;
        e[o + 9] = 0;
        e[o + 10] = dx * sc;
        e[o + 11] = 0;
        e[o + 12] = x;
        e[o + 13] = y;
        e[o + 14] = z;
        e[o + 15] = 1;
        this._color(p[k + 6], pool.mesh.instanceColor.array, i * 3);
        stats.posts++;
      }
    }
    let tris = 0;
    let calls = 0;
    for (const group of [this.detail, this.close, this.cards, this.posts]) {
      for (const pool of group.values()) {
        pool.end();
        if (pool.count > 0) {
          calls++;
          tris += pool.count * pool.triangles;
        }
      }
    }
    stats.triangles = tris;
    stats.drawCalls = calls;
  }

  dispose() {
    for (const group of [this.detail, this.close, this.cards, this.posts]) for (const pool of group.values()) pool.dispose();
    for (const t of this._textures) t.dispose();
    for (const m of this._materials) m.dispose();
    this.stone.dispose();
    this.iron.dispose();
    this.sources.clear();
  }
}

/**
 * The shared railing set, created on first use (the water and the bridges systems both draw through it).
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {Promise<Railings>}
 */
export function getRailings(ctx) {
  if (ctx.world.railings) return Promise.resolve(ctx.world.railings);
  if (!ctx.world._railingsPromise) {
    ctx.world._railingsPromise = ctx.engine.busy
      .track(ctx.workers.call('waterfront.kit', {}), 'railing kit')
      .then((kit) => {
        ctx.world.railings = new Railings(ctx, kit);
        return ctx.world.railings;
      });
  }
  return ctx.world._railingsPromise;
}
