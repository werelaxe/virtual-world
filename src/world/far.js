/**
 * The far city (system `far`, `ctx.world.far`): everything beyond the tiles the tile system shows, to the
 * horizon. From a roof or in flight the whole city stands there with its true skyline.
 *
 * What it draws:
 * - far buildings: the volumes of `far.vwz` for every tile the tile system is not showing (src/world/far/build.js,
 *   built in workers): walls, roofs of the shape of the data (domes, drums, spires survive), the colours the
 *   tiles will give them, storeys, cornices and windows as a shimmer-free shader hint, gilding that catches the
 *   sun, lit windows at night (src/world/far/material.js). One merged mesh per group of 8 x 8 tiles (2 km), in
 *   two detail levels: `fine` (every footprint as stored) near, `coarse` (simplified footprints, small low
 *   buildings left out; domes, spires and gilding always kept) far. About 30 groups: at most 30 draw calls.
 * - far ground: overview.png over the whole data area, remapped to the colours of the tile ground, with shore
 *   skirts; the water plane (src/world/water.js) draws the water (src/world/far/ground.js).
 * - beyond the data (src/world/far/outer.js, the city's table `outer`): the sea and the rivers, the land rising
 *   gently into the haze, the housing estates of the outer districts, one far skyscraper. The same map cuts the
 *   water plane outside the data (uniforms `uFarOuter*` of the water material).
 *
 * Hand-over with the tile system (exact in both directions): every far mesh keeps its index buffer sorted by
 * tile; the ranges of the tiles to draw are copied to the front of the index (`compactTiles`) synchronously in
 * the handlers of `tile:loaded` / `tile:unloaded`, which fire in the same frame as the tile appears or goes,
 * before it is rendered. The far ground cuts the shown tiles per pixel with a one-texel-per-tile mask updated
 * in the same handlers. So a tile is never drawn twice and never missing, and its colours are those of the
 * tile palette (the same seeds), so nothing changes colour when it switches.
 *
 * Depth: the camera keeps its 0.2 m near plane and 25 km far plane with a standard depth buffer. Far geometry
 * starts where the tiles end (600 m or more on the high preset), where a 24-bit depth step is about 0.1-0.3 m,
 * growing to ~7 m at 5 km and ~30 m at 10 km. Nothing far is coplanar with anything else: the ground is cut
 * where the water plane draws and the water plane where the ground draws (one texture, one threshold), the
 * cracks between them are closed by vertical skirts, walls start 1 m under the ground, and the land beyond the
 * data rises away from the water. Far meshes are in metres relative to their group (float precision ~1 mm),
 * and every shader pattern is box-filtered, so nothing crawls or shimmers.
 *
 * Settings: `far.distance` (draw distance of far buildings), `far.detail` (distance up to which groups use the
 * fine level), `far.outer` (density of the towers beyond the data).
 */
import { Group, Mesh, BufferAttribute, DataTexture, RedFormat, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, ClampToEdgeWrapping, SRGBColorSpace, Color, Vector4, Vector3 } from 'three';
import { geometryFromMeshData, releaseAfterUpload } from './meshdata.js';
import { farGroups, compactTiles, FAR_ITEM_SIZES } from './far/build.js';
import { GROUND_ITEM_SIZES } from './far/ground.js';
import { createFarBuildingMaterial, createFarGroundMaterial, createOuterLandMaterial } from './far/material.js';
import { theCity } from '../cities/index.js';
import { EMBANKMENT_COLOR, LAND_COLOR, hexToRgb } from './palette.js';

/** Tiles per side of a group. */
const GROUP_TILES = 8;
/** A group switches back from fine to coarse this much farther than the switch distance. */
const HYSTERESIS = 1.15;
/** Far tasks waiting in the worker pool at the same time (tiles come first: lower priority). */
const MAX_INFLIGHT = 2;
const PRIORITY = -1000;
const TASK_TIMEOUT = 180000;

const _cam = new Vector3();

function defineSettings(settings) {
  settings.define({
    key: 'far.distance',
    label: 'Дальность дальнего города',
    description: 'До этого расстояния за пределами подробной прорисовки видны силуэты зданий; на максимуме — весь город',
    category: 'Графика',
    type: 'range',
    min: 2000,
    max: 25000,
    step: 500,
    unit: 'м',
    default: 25000,
    presets: { low: 6000, medium: 12000, high: 25000, ultra: 25000 },
  });
  settings.define({
    key: 'far.detail',
    label: 'Детализация дальнего города',
    description: 'Ближе этого расстояния дальние здания строятся с точными контурами и всеми мелкими домами, дальше — упрощённо',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 25000,
    step: 500,
    unit: 'м',
    default: 2500,
    presets: { low: 0, medium: 2000, high: 2500, ultra: 25000 },
  });
  settings.define({
    key: 'far.outer',
    label: 'Окрестности за городом',
    description: `Плотность жилых кварталов за границей карты (0 — только ${theCity().outer.label})`,
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 1,
    step: 0.1,
    default: 0.8,
    presets: { low: 0.3, medium: 0.5, high: 0.8, ultra: 1 },
  });
}

const linear = (hex) => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};

/** One group of tiles: up to two meshes (fine, coarse), one of them shown. */
class FarGroup {
  constructor(g, T) {
    Object.assign(this, g);
    this.T = T;
    this.minX = g.i0 * T;
    this.maxX = (g.i1 + 1) * T;
    this.minZ = -(g.j1 + 1) * T;
    this.maxZ = -g.j0 * T;
    /** detail -> { mesh, src, tiles, tileIndex: Map key -> k } */
    this.levels = { fine: null, coarse: null };
    this.loading = { fine: null, coarse: null };
    this.failed = { fine: 0, coarse: 0 };
    /** Detail of the mesh in the scene. */
    this.shown = null;
    this.want = 'coarse';
    this.dist = Infinity;
    this.empty = false;
  }

  distanceTo(x, y, z) {
    const dx = Math.max(this.minX - x, 0, x - this.maxX);
    const dz = Math.max(this.minZ - z, 0, z - this.maxZ);
    return Math.hypot(dx, dz, Math.max(0, y - 30) * 0.5);
  }
}

class Far {
  constructor(ctx) {
    this.ctx = ctx;
    const city = ctx.city;
    this.T = city.tileSize;
    this.range = city.tileRange;
    this.ov = (city.manifest && city.manifest.overview) || null;
    this.root = new Group();
    this.root.name = 'far';
    this.root.userData.noWaterReflection = true;
    this.root.matrixAutoUpdate = false;
    ctx.scene.add(this.root);
    this.material = createFarBuildingMaterial(ctx);
    this._off = [];
    this._disposed = false;
    this._inflight = 0;
    this._evalAt = -1e9;
    this._evalPos = new Vector3(1e9, 1e9, 1e9);
    this._dirtyAll = true;
    this.stats = { groups: 0, built: 0, shown: 0, triangles: 0, drawCalls: 0, buildMs: 0, failed: 0 };

    // ---- per tile: shown by the tile system, drawn here
    const r = this.range;
    this.nx = Math.max(1, r.iMax - r.iMin + 1);
    this.ny = Math.max(1, r.jMax - r.jMin + 1);
    this.tileShown = new Uint8Array(this.nx * this.ny);
    this.tileNear = new Uint8Array(this.nx * this.ny); // within the far draw distance
    const maskData = new Uint8Array(this.nx * this.ny);
    const mask = new DataTexture(maskData, this.nx, this.ny, RedFormat, UnsignedByteType);
    mask.name = 'far-tile-mask';
    mask.unpackAlignment = 1;
    mask.minFilter = mask.magFilter = NearestFilter;
    mask.wrapS = mask.wrapT = ClampToEdgeWrapping;
    mask.needsUpdate = true;
    this.mask = mask;

    // ---- groups
    this.groups = farGroups(r, GROUP_TILES).map((g) => new FarGroup(g, this.T));
    this.groupOf = new Map();
    for (const g of this.groups) {
      for (let i = g.i0; i <= g.i1; i++) for (let j = g.j0; j <= g.j1; j++) this.groupOf.set(`${i}_${j}`, g);
    }
    this.stats.groups = this.groups.length;

    // ---- tile events: switch exactly when the tile appears or goes
    const ev = ctx.events;
    this._off.push(ev.on('tile:loaded', (e) => this._setShown(e.i, e.j, 1)));
    this._off.push(ev.on('tile:unloaded', (e) => {
      if (!e.nextLod) this._setShown(e.i, e.j, 0);
    }));
    const tiles = ctx.world.tiles;
    if (tiles && tiles.forEach) tiles.forEach((t) => this._setShown(t.i, t.j, 1));

    this._readSettings();
    this._initGround();
    this._initOuter();
  }

  _readSettings() {
    const s = this.ctx.settings;
    this.farDistance = s.get('far.distance');
    this.fineDistance = s.get('far.detail');
    this.outerDensity = s.get('far.outer');
  }

  /* --------------------------------------------------------------------------------------- tile state */

  _tileIndex(i, j) {
    const x = i - this.range.iMin;
    const y = j - this.range.jMin;
    if (x < 0 || y < 0 || x >= this.nx || y >= this.ny) return -1;
    return y * this.nx + x;
  }

  _setShown(i, j, v) {
    const k = this._tileIndex(i, j);
    if (k < 0 || this.tileShown[k] === v) return;
    this.tileShown[k] = v;
    this.mask.image.data[k] = v ? 255 : 0;
    this.mask.needsUpdate = true;
    const g = this.groupOf.get(`${i}_${j}`);
    if (g) this._compact(g);
  }

  /** Is the tile drawn by the far level now? */
  tileDrawn(i, j) {
    const k = this._tileIndex(i, j);
    return k >= 0 && !this.tileShown[k] && !!this.tileNear[k];
  }

  /* -------------------------------------------------------------------------------------- buildings */

  /** Copy the index ranges of the tiles to draw to the front of the shown mesh's index. */
  _compact(g) {
    const lvl = g.shown && g.levels[g.shown];
    if (!lvl) return;
    const tiles = lvl.tiles;
    const count = compactTiles(lvl.src, lvl.index.array, tiles, (k) => {
      const t = tiles[k];
      return this.tileDrawn(t.i, t.j);
    });
    lvl.mesh.geometry.setDrawRange(0, count);
    lvl.mesh.visible = count > 0;
    if (count > 0) {
      lvl.index.clearUpdateRanges();
      lvl.index.addUpdateRange(0, count);
      lvl.index.needsUpdate = true;
    }
    lvl.count = count;
  }

  _replaced() {
    const lm = this.ctx.world.landmarks;
    return lm && lm.replaced ? [...lm.replaced] : [];
  }

  _request(g, detail) {
    if (g.loading[detail] || g.levels[detail] || this._inflight >= MAX_INFLIGHT) return;
    if (g.failed[detail] >= 3) return;
    if (!this.hasData) return; // a city without baked tiles (the test city) has no far file to ask for
    const ctx = this.ctx;
    const ov = this.ov;
    const t0 = performance.now();
    this._inflight++;
    const args = {
      url: this._farUrl,
      overview: ov && ov.file ? { url: this._ovUrl, minE: ov.minE, minN: ov.minN, maxE: ov.maxE, maxN: ov.maxN } : undefined,
      i0: g.i0,
      j0: g.j0,
      i1: g.i1,
      j1: g.j1,
      tileSize: this.T,
      style: ctx.city.style,
      replaced: this._replacedIds,
      detail,
    };
    const p = ctx.workers
      .call('far.group', args, { priority: PRIORITY - g.dist / 1000, timeout: TASK_TIMEOUT })
      .then((res) => {
        if (this._disposed) return;
        this.stats.buildMs += performance.now() - t0;
        if (!res.mesh) {
          g.empty = true;
          return;
        }
        // the GPU upload on the scheduler, nearest group first
        return ctx.scheduler.run(() => this._install(g, detail, res), { priority: -g.dist, label: `far ${g.key}` });
      })
      .catch((err) => {
        g.failed[detail]++;
        this.stats.failed++;
        console.warn(`[far] group ${g.key} (${detail}) failed:`, err && err.message ? err.message : err);
      })
      .finally(() => {
        this._inflight--;
        g.loading[detail] = null;
        this._dirtyAll = true;
      });
    g.loading[detail] = p;
    ctx.engine.busy.track(p, 'far');
  }

  _install(g, detail, res) {
    if (this._disposed) return;
    const geo = geometryFromMeshData(res.mesh, FAR_ITEM_SIZES);
    // the source index stays on the CPU for the compaction, the geometry draws a copy
    const src = res.mesh.index;
    const dst = src.slice();
    const index = new BufferAttribute(dst, 1);
    geo.setIndex(index);
    releaseVertexArrays(geo);
    const mesh = new Mesh(geo, this.material);
    mesh.name = `far ${g.key} ${detail}`;
    mesh.position.set(g.i0 * this.T, 0, -g.j0 * this.T);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.noShadow = true;
    mesh.userData.noWaterReflection = true;
    mesh.visible = false;
    g.levels[detail] = { mesh, src, index, tiles: res.tiles, triangles: res.mesh.triangles, count: 0 };
    this.root.add(mesh);
    this.stats.built++;
    this._dirtyAll = true;
    this._evaluate(true);
  }

  /** Pick the detail of every group, request what is missing, show what is ready. */
  _evaluate(force) {
    const cam = this.ctx.camera.getWorldPosition(_cam);
    const now = performance.now();
    if (!force && !this._dirtyAll && now - this._evalAt < 500 && cam.distanceToSquared(this._evalPos) < 400) return;
    this._evalAt = now;
    this._evalPos.copy(cam);
    this._dirtyAll = false;
    // tiles within the far distance
    const T = this.T;
    const D = this.farDistance >= 25000 ? Infinity : this.farDistance;
    const changed = new Set();
    const r = this.range;
    for (let j = r.jMin; j <= r.jMax; j++) {
      const z0 = -(j + 1) * T;
      const z1 = -j * T;
      const dz = Math.max(z0 - cam.z, 0, cam.z - z1);
      for (let i = r.iMin; i <= r.iMax; i++) {
        const x0 = i * T;
        const dx = Math.max(x0 - cam.x, 0, cam.x - x0 - T);
        const near = Math.hypot(dx, dz) <= D ? 1 : 0;
        const k = (j - r.jMin) * this.nx + (i - r.iMin);
        if (this.tileNear[k] !== near) {
          this.tileNear[k] = near;
          const g = this.groupOf.get(`${i}_${j}`);
          if (g) changed.add(g);
        }
      }
    }
    // detail per group, nearest first
    for (const g of this.groups) g.dist = g.distanceTo(cam.x, cam.y, cam.z);
    const order = this.groups.slice().sort((a, b) => a.dist - b.dist);
    const fineD = this.fineDistance;
    for (const g of order) {
      if (g.empty) continue;
      const useful = g.dist <= D;
      if (!useful) {
        if (g.shown) this._show(g, null);
        continue;
      }
      if (g.dist < fineD) g.want = 'fine';
      else if (g.dist > fineD * HYSTERESIS || g.want !== 'fine') g.want = 'coarse';
      const want = g.want;
      if (g.levels[want]) {
        if (g.shown !== want) {
          this._show(g, want);
          changed.delete(g);
        }
      } else {
        this._request(g, want);
        // until it arrives, any level is better than none
        if (!g.shown) {
          const other = want === 'fine' ? 'coarse' : 'fine';
          if (g.levels[other]) {
            this._show(g, other);
            changed.delete(g);
          } else if (!g.loading[other] && want === 'fine' && g.dist > fineD * 0.5) {
            this._request(g, other);
          }
        }
      }
    }
    for (const g of changed) this._compact(g);
    this._count();
    // busy (screenshots wait) while a group that should be on screen is not there yet
    let missing = 0;
    for (const g of this.groups) {
      if (g.empty || g.dist > D || !this.hasData) continue; // (nothing will come in a city without a far file)
      const w = g.want;
      if (!g.levels[w] && g.failed[w] < 3) missing++;
    }
    if (missing > 0 && !this._busy) this._busy = this.ctx.engine.busy.begin('far');
    else if (missing === 0 && this._busy) {
      this.ctx.engine.busy.end(this._busy);
      this._busy = 0;
    }
    this.stats.missing = missing;
  }

  _show(g, detail) {
    if (g.shown && g.levels[g.shown]) g.levels[g.shown].mesh.visible = false;
    g.shown = detail;
    if (detail) this._compact(g);
  }

  _count() {
    let shown = 0;
    let tris = 0;
    for (const g of this.groups) {
      const l = g.shown && g.levels[g.shown];
      if (l && l.mesh.visible) {
        shown++;
        tris += l.count / 3;
      }
    }
    this.stats.shown = shown;
    this.stats.triangles = Math.round(tris);
    // everything this system may draw this frame (before frustum culling)
    let calls = shown;
    let all = tris;
    if (this.ground) {
      calls++;
      all += this.ground.triangles;
    }
    if (this.outer) {
      calls += this.outer.towers ? 2 : 1;
      all += this.outer.triangles;
    }
    this.stats.drawCalls = calls;
    this.stats.allTriangles = Math.round(all);
  }

  /* ------------------------------------------------------------------------------------------ ground */

  _initGround() {
    const ctx = this.ctx;
    const ov = this.ov;
    this._farUrl = absolute(ctx.city.dataUrl('far.vwz'));
    this.hasData = !!(ctx.city.manifest.chunks && ctx.city.manifest.chunks.length);
    this._ovUrl = ov && ov.file ? absolute(ctx.city.dataUrl(ov.file)) : null;
    this._replacedIds = this._replaced();
    this.groundMaterial = createFarGroundMaterial(ctx, {
      embankment: linear(EMBANKMENT_COLOR),
      land: linear(LAND_COLOR),
      tileSize: this.T,
    });
    const u = this.groundMaterial.userData.farUniforms;
    u.uFarMask.value = this.mask;
    u.uFarMaskRect.value.set(this.range.iMin, this.range.jMin, this.nx, this.ny);
    this.groundReady = Promise.resolve(null);
    if (!ov || !ov.file) return;
    u.uFarMapRect.value.set(ov.minE, -ov.maxN, 1 / (ov.maxE - ov.minE), 1 / (ov.maxN - ov.minN));
    const hills = ctx.world.relief ? ctx.world.relief.patch(ov.minE, ov.minN, ov.maxE - ov.minE, ov.maxN - ov.minN, 1) : null;
    const p = ctx.workers
      .call('far.ground', { url: this._ovUrl, rect: { minE: ov.minE, minN: ov.minN, maxE: ov.maxE, maxN: ov.maxN }, tileSize: this.T, tolerance: 2, relief: hills }, { priority: PRIORITY + 10, timeout: TASK_TIMEOUT })
      .then((res) => ctx.scheduler.run(() => this._installGround(res), { priority: 100, label: 'far ground' }));
    this.groundReady = ctx.engine.busy.track(p, 'far ground').catch((err) => {
      console.warn('[far] far ground failed:', err);
      return null;
    });
  }

  _installGround(res) {
    if (this._disposed) return null;
    const ctx = this.ctx;
    const map = new DataTexture(res.color, res.lampWidth, res.lampHeight, RGBAFormat, UnsignedByteType);
    map.name = 'far-overview';
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = ClampToEdgeWrapping;
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
    map.flipY = false;
    map.needsUpdate = true;
    // the picture's row 0 is the north edge: v = (z - (-maxN)) / height runs south, as the rows do
    // where the ground ends at the water, at the full resolution of the picture and without mipmaps
    const cut = new DataTexture(res.cut, res.width, res.height, RedFormat, UnsignedByteType);
    cut.name = 'far-cut';
    cut.unpackAlignment = 1;
    cut.wrapS = cut.wrapT = ClampToEdgeWrapping;
    cut.minFilter = cut.magFilter = LinearFilter;
    cut.generateMipmaps = false;
    cut.needsUpdate = true;
    const u = this.groundMaterial.userData.farUniforms;
    u.uFarMap.value = map;
    u.uFarCut.value = cut;
    u.uFarMapOn.value = 1;
    // free the CPU copies once the pictures are on the GPU
    for (const t of [map, cut]) {
      t.onUpdate = () => {
        t.image = { data: null, width: t.image.width, height: t.image.height };
        t.onUpdate = null;
      };
    }
    const geo = geometryFromMeshData(res.mesh, GROUND_ITEM_SIZES);
    releaseAfterUpload(geo);
    const mesh = new Mesh(geo, this.groundMaterial);
    mesh.name = 'far ground';
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.receiveShadow = false;
    mesh.userData.noShadow = true;
    mesh.userData.noWaterReflection = true;
    this.root.add(mesh);
    this.ground = { mesh, map, cut, skirts: res.skirts, avgLand: res.avgLand, triangles: res.mesh.triangles };
    if (this.outerLandMaterial && res.avgLand) this._tuneOuterColors(res.avgLand);
    return this.ground;
  }

  /* ------------------------------------------------------------------------------------------- outer */

  _initOuter() {
    const ctx = this.ctx;
    const ov = this.ov;
    this.outerLandMaterial = createOuterLandMaterial(ctx, {
      urban: linear('#4d4f4f'),
      rural: linear('#56653f'),
      forest: linear('#3a4c2d'),
      field: linear('#6d7148'),
    });
    this.outerReady = Promise.resolve(null);
    if (!ov) return;
    this._outerSeq = (this._outerSeq || 0) + 1;
    const seq = this._outerSeq;
    const args = {
      overview: ov.file ? { url: this._ovUrl, minE: ov.minE, minN: ov.minN, maxE: ov.maxE, maxN: ov.maxN } : undefined,
      rect: { minE: ov.minE, minN: ov.minN, maxE: ov.maxE, maxN: ov.maxN },
      towers: this.outerDensity,
    };
    const p = ctx.workers
      .call('far.outer', args, { priority: PRIORITY + 5, timeout: TASK_TIMEOUT })
      .then((res) => ctx.scheduler.run(() => (seq === this._outerSeq ? this._installOuter(res) : null), { priority: 90, label: 'far outer' }));
    this.outerReady = ctx.engine.busy.track(p, 'far outer').catch((err) => {
      console.warn('[far] outer world failed:', err);
      return null;
    });
  }

  _installOuter(res) {
    if (this._disposed) return null;
    const old = this.outer;
    const map = new DataTexture(res.map, res.size, res.size, RGBAFormat, UnsignedByteType);
    map.name = 'far-outer-map';
    map.wrapS = map.wrapT = ClampToEdgeWrapping;
    map.minFilter = LinearFilter;
    map.magFilter = LinearFilter;
    map.generateMipmaps = false;
    map.flipY = false;
    map.needsUpdate = true;
    const b = res.bounds;
    const rect = new Vector4(b.minE, -b.maxN, 1 / (b.maxE - b.minE), 1 / (b.maxN - b.minN));
    const u = this.outerLandMaterial.userData.farUniforms;
    u.uFarOuterMap.value = map;
    u.uFarOuterMapRect.value.copy(rect);
    const land = geometryFromMeshData(res.land, GROUND_ITEM_SIZES);
    releaseAfterUpload(land);
    const landMesh = new Mesh(land, this.outerLandMaterial);
    landMesh.name = 'far outer land';
    const towers = res.mesh && res.mesh.count ? geometryFromMeshData(res.mesh, FAR_ITEM_SIZES) : null;
    const towerMesh = towers ? new Mesh(releaseAfterUpload(towers), this.material) : null;
    for (const m of [landMesh, towerMesh]) {
      if (!m) continue;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      m.receiveShadow = false;
      m.castShadow = false;
      m.userData.noShadow = true;
      m.userData.noWaterReflection = true;
      this.root.add(m);
    }
    if (towerMesh) towerMesh.name = 'far outer towers';
    this.outer = {
      map, rect, land: landMesh, towers: towerMesh, count: res.towers, skirts: res.skirts,
      triangles: res.land.triangles + (res.mesh ? res.mesh.triangles : 0),
    };
    if (old) {
      for (const m of [old.land, old.towers]) {
        if (!m) continue;
        this.root.remove(m);
        m.geometry.dispose();
      }
      old.map.dispose();
    }
    this._wiredWater = null;
    this._wireWater();
    if (this.ground && this.ground.avgLand) this._tuneOuterColors(this.ground.avgLand);
    return this.outer;
  }

  /** The land beyond the edge starts in the tone of the land at the edge. */
  _tuneOuterColors(avg) {
    const c = new Color().setRGB(avg[0] / 255, avg[1] / 255, avg[2] / 255, SRGBColorSpace);
    const u = this.outerLandMaterial.userData.farUniforms;
    u.uFarUrban.value = [c.r, c.g, c.b];
  }

  /** Give the water plane the outer map, so that it is cut where the land beyond the data is. */
  _wireWater() {
    const water = this.ctx.world.water;
    const o = this.outer;
    if (!o || !water || !water.material || this._wiredWater === water.material) return;
    const wu = water.material.uniforms;
    if (!wu || !wu.uFarOuter) return; // a water material without the hook: it keeps its own edge
    wu.uFarOuter.value = o.map;
    wu.uFarOuterRect.value.copy(o.rect);
    const ov = this.ov;
    wu.uFarOuterData.value.set(ov.minE, -ov.maxN, ov.maxE, -ov.minN);
    wu.uFarOuterOn.value = 1;
    this._wiredWater = water.material;
  }

  /* ----------------------------------------------------------------------------------------- per frame */

  update() {
    this._evaluate(false);
    if (this.outer && this._wiredWater !== (this.ctx.world.water && this.ctx.world.water.material)) this._wireWater();
  }

  onSettings(key) {
    if (key === 'far.distance' || key === 'far.detail') {
      this._readSettings();
      this._dirtyAll = true;
    } else if (key === 'far.outer') {
      const prev = this.outerDensity;
      this._readSettings();
      if (prev !== this.outerDensity) this._initOuter();
    }
  }

  dispose() {
    this._disposed = true;
    if (this._busy) this.ctx.engine.busy.end(this._busy);
    this._busy = 0;
    for (const off of this._off) off();
    this._off = [];
    for (const g of this.groups) {
      for (const d of ['fine', 'coarse']) {
        const l = g.levels[d];
        if (l) l.mesh.geometry.dispose();
        g.levels[d] = null;
      }
    }
    if (this.ground) {
      this.ground.mesh.geometry.dispose();
      this.ground.map.dispose();
      this.ground.cut.dispose();
    }
    if (this.outer) {
      this.outer.land.geometry.dispose();
      if (this.outer.towers) this.outer.towers.geometry.dispose();
      this.outer.map.dispose();
      const water = this.ctx.world.water;
      if (water && water.material && water.material.uniforms && water.material.uniforms.uFarOuterOn) {
        water.material.uniforms.uFarOuterOn.value = 0;
      }
    }
    this.mask.dispose();
    this.material.dispose();
    this.groundMaterial.dispose();
    this.outerLandMaterial.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}

/** Let go of the vertex arrays (not the index) once they are on the GPU. */
function releaseVertexArrays(geo) {
  for (const name in geo.attributes) {
    geo.attributes[name].onUpload(function () {
      this.array = null;
    });
  }
}

function absolute(url) {
  return new URL(url, globalThis.location ? globalThis.location.href : undefined).href;
}

/** @type {Far|null} */
let far = null;

/**
 * @typedef {Object} FarApi
 * @property {Object} stats groups, built, shown, triangles (far buildings drawn now), allTriangles and drawCalls
 *   (everything of the far level, before frustum culling), missing (groups still loading), buildMs, failed
 * @property {(i: number, j: number) => boolean} tileDrawn is a tile drawn by the far level now
 * @property {Promise<any>} groundReady resolves when the far ground is on screen (null if it failed)
 * @property {Promise<any>} outerReady resolves when the world beyond the data is on screen
 * @property {import('three').Group} root
 * @property {import('three').Material} material the material of the far buildings
 */

export default {
  id: 'far',
  // landmarks: the far buildings skip what a landmark model replaces (CLAUDE.md)
  deps: ['tiles', 'landmarks'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    far = new Far(ctx);
    for (const key of ['far.distance', 'far.detail', 'far.outer']) {
      far._off.push(ctx.settings.onChange(key, () => far && far.onSettings(key)));
    }
    /** @type {FarApi} */
    const api = {
      get stats() {
        return far ? { ...far.stats, outerTowers: far.outer ? far.outer.count : 0 } : null;
      },
      tileDrawn: (i, j) => !!far && far.tileDrawn(i, j),
      groundReady: far.groundReady,
      outerReady: far.outerReady,
      root: far.root,
      material: far.material,
    };
    ctx.world.far = api;
    far._evaluate(true);
  },

  update() {
    if (far) far.update();
  },

  dispose() {
    if (far) far.dispose();
    far = null;
  },
};
