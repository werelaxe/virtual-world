/**
 * The city as a body feels it, without a picture: the ground and the collision of the baked tiles, built in node by
 * the same worker tasks and put together the way the systems do it (tiles.js, landmarks.js, barriers.js, props.js,
 * vegetation.js, embankments/index.js, bridgesLayer.js).
 *
 * Left out, because a system decides about them while the game runs: rubbish containers of the yards (animals), the
 * pontoons of the boats, raised leaves of the drawbridges (they are down here, as by day).
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { QueryStore } from '../../src/world/query.js';
import { Ground } from '../../src/world/ground.js';
import { Collision } from '../../src/world/collision.js';
import { buildItemGrid } from '../../src/world/geom/grid.js';
import { buildTerrain } from '../../src/world/geom/terrain.js';
import { buildBuildings } from '../../src/world/geom/buildings.js';
import { setReplaced, stripTile } from '../../src/world/landmark/replace.js';
import { setBasins, basinsOf, carveTile } from '../../src/world/landmark/basin.js';
import { loadAll, loadModule } from '../../src/world/landmark/registry.js';
import { frameOf, toWorld } from '../../src/world/landmark/frame.js';
import { buildLandmark } from '../../src/world/landmark/build.js';
import { cityGround } from '../../src/world/roads/cityGround.js';
import { cityGardens, keepOutOf } from '../../src/world/vegetation/gardens.js';
import { trellisSolids } from '../../src/world/vegetation/gardenworks.js';
import * as barrierTask from '../../src/workers/tasks/barriers.js';
import * as propTask from '../../src/workers/tasks/props.js';
import * as vegetationTask from '../../src/workers/tasks/vegetation.js';
import * as waterfront from '../../src/workers/tasks/waterfront.js';
import { buildNav } from '../../src/sim/nav/build.js';
import { createNav, DRIVE_MOVES, CLOSED_WAYS } from '../../src/sim/nav.js';
import { useCity } from '../../src/cities/index.js';

const unzip = (file) => {
  const b = readFileSync(file);
  return JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8'));
};

/** What a model draws is of no interest here, only its `collision`. */
const EMPTY_GEO = { stack: [], finish: () => null, texts: null, items: [], tris: 0 };

export class RobotWorld {
  /** @param {{root: string, id?: string}} o `root` the checkout */
  constructor({ root, id = 'spb' }) {
    this.id = id;
    this.data = join(root, 'public/data', id);
    const m = JSON.parse(readFileSync(join(this.data, 'manifest.json'), 'utf8'));
    this.manifest = m;
    this.T = m.tileSize;
    this.chunkTiles = m.chunkTiles || 4;
    this.curb = m.curbHeight ?? 0.15;
    this.waterLevel = m.waterLevel ?? -2.6;
    this.chunkSet = new Set(m.chunks);
    this.store = new QueryStore(this.T);
    this.ground = new Ground(this.store, { tileSize: this.T, curbHeight: this.curb, waterLevel: this.waterLevel });
    this.collision = new Collision(this.store);
    /** Raw tiles of the chunks in memory. @type {Map<string, Object>} */
    this.chunks = new Map();
    /** Loaded tiles, key -> last use. @type {Map<string, number>} */
    this.loaded = new Map();
    this.clock = 0;
    this.ms = {};
    this.models = [];
  }

  /** Landmarks and the rules of the city; once, before the first tile. */
  async init() {
    await useCity(this.id);
    const T = this.T;
    const constants = { origin: this.manifest.origin, curbHeight: this.curb, waterLevel: this.waterLevel };
    const replaced = new Set();
    const zones = [];
    const basins = [];
    const statues = [];
    for (const e of await loadAll(this.id)) {
      const frame = frameOf(e.meta, constants);
      this.models.push({ id: e.id, frame });
      for (const id of e.meta.replaces || []) {
        replaced.add(id);
        for (const v of (e.sidecar && e.sidecar.volumes) || []) if (v.b === id) replaced.add(v.id);
      }
      basins.push(...basinsOf(e.meta, frame));
      for (const z of e.meta.clear || []) {
        const [X, Z] = toWorld(frame, z.x || 0, z.z || 0);
        zones.push({ e: X, n: -Z, r: z.r || 0, props: z.props === undefined ? true : z.props, barriers: !!z.barriers, walls: !!z.walls });
      }
      for (const a of e.meta.anchors || []) {
        if (a.kind !== 'statue') continue;
        const [x, z] = toWorld(frame, a.x || 0, a.z || 0);
        statues.push({ model: e.id, kind: a.kind, x, z, w: a.w > 0 ? a.w : 1, d: a.d > 0 ? a.d : 1 });
      }
      const mod = await loadModule(this.id, e.id);
      const res = await buildLandmark({ city: this.id, id: e.id, lod: 'far', constants, collision: true, sidecar: e.sidecar, module: { meta: mod.meta, collision: mod.collision, build: () => EMPTY_GEO } });
      const c = res.collision;
      if (c.segGrid || c.triGrid) this.store.addSolids(`lm:${e.id}`, frame.x, frame.z, c.segs, c.segGrid, c.tris.length ? c.tris : null, c.triGrid);
    }
    setReplaced({ replaced: [...replaced], zones, tileSize: T });
    setBasins({ basins, tileSize: T });
    this.special = cityGround(this.id).ground;
    const special = this.special ? { parade: this.special.parade || [], plazas: this.special.plazas || [] } : null;
    const gardens = cityGardens(this.id);
    const consts = { tileSize: T, curbHeight: this.curb, waterLevel: this.waterLevel };
    barrierTask.setup({ ...consts, special });
    propTask.setup({ tileSize: T, special: special && { ...special, sofas: gardens.gardens.filter((g) => g.sofa).map((g) => g.ring) }, zones: zones.map((z) => ({ e: z.e, n: z.n, r: z.r, props: z.props })), style: this.manifest.style || {}, density: 1 });
    vegetationTask.setup({ tileSize: T, curbHeight: this.curb, rules: { ...gardens, keepOut: keepOutOf(statues) }, parade: (special && special.parade) || [], synth: 1 });
    return this;
  }

  /** The navigation of the city. @param {boolean} [all] with the ways the robot once found to be closed */
  nav(all = false) {
    return createNav(buildNav(unzip(join(this.data, 'nav.vwz')), { moves: DRIVE_MOVES[this.id], closed: all ? undefined : CLOSED_WAYS[this.id] }), { curb: this.curb, waterLevel: this.waterLevel, ground: this.ground });
  }

  _raw(i, j) {
    const ck = `${Math.floor(i / this.chunkTiles)}_${Math.floor(j / this.chunkTiles)}`;
    if (!this.chunkSet.has(ck)) return null;
    let c = this.chunks.get(ck);
    if (!c) {
      c = unzip(join(this.data, 'chunks', `${ck}.vwz`)).tiles || {};
      this.chunks.set(ck, c);
      while (this.chunks.size > 12) this.chunks.delete(this.chunks.keys().next().value);
    }
    return c[`${i}_${j}`] || null;
  }

  _time(name, fn) {
    const t = performance.now();
    const r = fn();
    this.ms[name] = (this.ms[name] || 0) + performance.now() - t;
    return r;
  }

  /** Ground and buildings, then everything that stands on them. */
  _load(i, j) {
    const key = `${i}_${j}`;
    const T = this.T;
    const raw = this._time('read', () => this._raw(i, j));
    const store = this.store;
    const ox = i * T;
    const oz = -j * T;
    if (!raw) {
      store.setGround(i, j, null, true);
      return null;
    }
    const tile = this._time('read', () => carveTile(stripTile(structuredClone(raw), key), key));
    const o = { lod: 'near', i, j, tileSize: T, curbHeight: this.curb, waterLevel: this.waterLevel };
    const g = this._time('ground', () => buildTerrain(tile, { ...o, special: this.special }));
    store.setGround(i, j, g.query, true);
    // the solids do not depend on the level of detail; `mid` spares the facades
    const b = this._time('buildings', () => buildBuildings(tile, { lod: 'mid', solids: true, style: this.manifest.style || {}, tileSize: T }));
    if (b.solids) store.addSolids(`b:${key}`, ox, oz, b.solids.segs, b.solids.segGrid, b.solids.tris, b.solids.triGrid);
    const e = this._time('waterfront', () => waterfront.embankments({ tile, ...o }));
    if (e.segGrid || e.triGrid) store.addSolids(`e:${key}`, ox, oz, e.segs, e.segGrid, e.tris, e.triGrid);
    const br = this._time('waterfront', () => waterfront.bridges({ tile, ...o }));
    if (br.segGrid) store.addSolids(`br:${key}`, ox, oz, br.segs, br.segGrid, null, null);
    return { key, i, j, ox, oz, tile };
  }

  /** `_groundAt` of props.js and barriers.js. */
  _groundAt(x, z) {
    const s = this.ground.surfaceAt(x, z, 9);
    if (s.type === 'deck') return s.y;
    return this.ground.heightAt(x, z, 1.2);
  }

  _furnish(t) {
    const { key, i, j, ox, oz, tile } = t;
    const lifted = (name, segs) => {
      if (!segs.length) return;
      const s = new Float32Array(segs);
      for (let o = 0; o < s.length; o += 6) {
        const g = this._groundAt(ox + (s[o] + s[o + 2]) / 2, oz + (s[o + 1] + s[o + 3]) / 2);
        s[o + 4] += g;
        s[o + 5] += g;
      }
      const grid = buildItemGrid(s, s.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) this.store.addSolids(`${name}:${key}`, ox, oz, s, grid, null, null);
    };
    lifted('barriers', this._time('barriers', () => barrierTask.tile({ tile, i, j })).segs);
    lifted('props', this._time('props', () => propTask.tile({ tile, i, j })).segs);
    const v = this._time('vegetation', () => vegetationTask.tile({ tile, i, j }));
    const solids = trellisSolids(v.hedges, ox, oz);
    const w = v.works && v.works.solids;
    if (w) for (let k = 0; k < w.length; k += 6) solids.push(w[k] - ox, w[k + 1] - oz, w[k + 2] - ox, w[k + 3] - oz, w[k + 4], w[k + 5]);
    if (solids.length) {
      const segs = Float32Array.from(solids);
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) this.store.addSolids(`gardenworks:${key}`, ox, oz, segs, grid, null, null);
    }
  }

  /**
   * Have the tiles of a range (inclusive) in memory, and drop those used longest ago.
   * @param {number} i0 @param {number} j0 @param {number} i1 @param {number} j1 @param {number} [keep] tiles kept
   */
  load(i0, j0, i1, j1, keep = 90) {
    this.clock++;
    const fresh = [];
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const key = `${i}_${j}`;
        if (!this.loaded.has(key)) {
          const t = this._load(i, j);
          if (t) fresh.push(t);
        }
        this.loaded.set(key, this.clock);
      }
    }
    for (const t of fresh) this._furnish(t);
    if (this.loaded.size <= keep) return;
    const old = [...this.loaded].filter(([, c]) => c < this.clock).sort((a, b) => a[1] - b[1]);
    for (const [key] of old.slice(0, this.loaded.size - keep)) {
      const [i, j] = key.split('_').map(Number);
      this.store.removeGround(i, j);
      for (const k of ['b', 'e', 'br', 'barriers', 'props', 'gardenworks']) this.store.removeSolids(`${k}:${key}`);
      this.loaded.delete(key);
    }
  }

  /** The walls near a point by the set that owns them: `[{ id, dist, seg: [x1, z1, x2, z2, y0, y1] }]`, nearest first. */
  wallsAt(x, z, r, feet, height = 1.8) {
    const out = [];
    const sets = this.store.solidsAt(x, z) || [];
    for (const [id, s] of this.store._sets) {
      if (!sets.includes(s) || !s.segs) continue;
      let best = null;
      for (let o = 0; o < s.segs.length; o += 6) {
        if (s.segs[o + 5] <= feet + 0.55 || s.segs[o + 4] >= feet + height) continue;
        const x1 = s.segs[o] + s.ox, z1 = s.segs[o + 1] + s.oz, dx = s.segs[o + 2] + s.ox - x1, dz = s.segs[o + 3] + s.oz - z1;
        const u = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - x1 - u * dx, z - z1 - u * dz);
        if (d <= r && (!best || d < best.dist)) best = { id, dist: d, seg: [x1, z1, x1 + dx, z1 + dz, s.segs[o + 4], s.segs[o + 5]] };
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => a.dist - b.dist);
  }
}
