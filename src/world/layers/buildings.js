/**
 * The `buildings` tile layer: every building and building part of a tile, built in a worker
 * (`tiles.buildings` -> src/world/geom/buildings.js; the facade system in src/world/facade/ lays the walls out
 * and writes them; its writer.js documents the vertex attributes).
 *
 * Three levels of detail:
 * - `mid` tiles: one mesh, a quad per wall, windows drawn by the shader;
 * - `near` tiles: one mesh, the flat level (a panel per floor with the windows drawn at their exact places,
 *   real ground floor openings, belts, cornices, balconies, bay windows);
 * - around the camera (setting `facade.reliefDistance`) the walls are replaced, a quarter of a tile at a time
 *   (125 m), by real relief: window reveals, surrounds, sandriks, cornice profiles, consoles, railings, doors
 *   in their recesses. One mesh (one draw call) per quarter; it casts shadows when `facade.reliefShadows` is
 *   on (iron is kept out of the shadow by `facadeDepthMaterial`). The flat mesh hides the walls of a quarter
 *   while its relief is shown: its index buffer is sorted by quarter, and the ranges still shown are copied to
 *   the front of the drawn index, so the flat mesh stays one draw call too.
 *
 * `facade.detail` says how much of the rooms and shops behind the glass is compiled into the facade shader.
 *
 * The same plan (src/world/facade/plan.js) feeds all three, so the window grid, the colours and every seeded
 * choice are identical at every distance.
 *
 * The worker result stays on the tile as `tile.results.get('buildings')`: `{ mesh, solids, stats }`; `solids`
 * (near LOD) feeds `ctx.world.collision` and the roofs of `ctx.world.ground`.
 * The material is `ctx.world.tiles.materials.building`.
 *
 * `ctx.world.tiles.getLayer('buildings').stats` counts the relief work: quarters shown, builds, worker
 * milliseconds, triangles and bytes on screen; `stats.tiles.near` / `stats.tiles.mid` count the whole-tile builds
 * since the start (number, worker milliseconds total and max, triangles and bytes built).
 */
import { Group, Mesh } from 'three';
import { geometryFromMeshData } from '../meshdata.js';
import { FACADE_ITEM_SIZES } from '../facade/writer.js';
import { facadeDepthMaterial, setFacadeDetail, FACADE_UNIFORMS } from '../facade/material.js';
import { SHOP_UNIFORMS, shopHour } from '../facade/hours.js';
import { MidBatches } from '../facade/midBatch.js';
import { needlessIn, trackCascades } from '../facade/shadowCull.js';

/** The eyes the relief is kept round: the player's while the camera flies to him (opening.js), else the camera's. */
const eyeOf = (ctx) => (ctx.world && ctx.world.viewFocus ? ctx.world.viewFocus.position : ctx.camera.position);
const NONE = 0;
const LOADING = 1;
const SHOWN = 2;

function defineSettings(settings) {
  settings.define({
    key: 'facade.reliefDistance',
    label: 'Дальность рельефа фасадов',
    description:
      'В этом радиусе окна, наличники, карнизы, балконы и двери строятся настоящей геометрией; дальше они нарисованы на плоскости стены',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 400,
    step: 10,
    unit: 'м',
    default: 160,
    presets: { low: 0, medium: 100, high: 160, ultra: 260 },
  });
  settings.define({
    key: 'facade.reliefShadows',
    label: 'Тени от рельефа фасадов',
    description: 'Карнизы, балконы и эркеры вблизи отбрасывают собственные тени',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({
    key: 'facade.detail',
    label: 'Витрины и комнаты за окнами',
    description:
      'Что видно за стёклами домов: «подробно» — товар, мебель, люди и лампы в магазинах и квартирах, «просто» — комнаты и полки без мелочей, «выключено» — ровный свет за стеклом. Меньше подробностей — легче видеокарте',
    category: 'Графика',
    type: 'select',
    options: [
      { value: 'off', label: 'Выключено' },
      { value: 'simple', label: 'Просто' },
      { value: 'full', label: 'Подробно' },
    ],
    default: 'full',
    presets: { low: 'off', medium: 'simple', high: 'full', ultra: 'full' },
  });
}

function geometryOf(data) {
  const g = geometryFromMeshData(data, FACADE_ITEM_SIZES);
  if (g.attributes.aTrim) g.attributes.aTrim.normalized = true;
  return g;
}

/**
 * Let go of the CPU copy of a building geometry once three.js has uploaded it (each array on its own upload), in
 * the geometry and in the worker result `data` it was made from (the tile keeps that in `tile.results`). Nothing
 * reads these arrays again: collision and roofs use `solids`, the info cards the tile data, the shadow passes and
 * the relief swap only draw ranges. With `keepIndex` the index stays (the flat mesh rewrites it when relief
 * quarters come and go; `st.index0` is its copy). When every array of `data` is gone it is marked `released`, so
 * that a later build of the same tile and level asks the worker again instead of using it.
 * @param {import('three').BufferGeometry} geometry
 * @param {Object} [data] the MeshData of the worker
 * @param {boolean} [keepIndex]
 * @returns {import('three').BufferGeometry} the same geometry
 */
export function releaseArrays(geometry, data, keepIndex = false) {
  const attrs = data && data.attributes;
  let left = 0;
  const done = () => {
    if (--left === 0 && data) data.released = true;
  };
  for (const name in geometry.attributes) {
    left++;
    geometry.attributes[name].onUpload(function () {
      this.array = null;
      if (attrs && name in attrs) attrs[name] = null;
      done();
    });
  }
  if (geometry.index && !keepIndex) {
    left++;
    geometry.index.onUpload(function () {
      this.array = null;
      if (data) data.index = null;
      done();
    });
  }
  geometry.userData.releasesArrays = true;
  return geometry;
}

let depthMaterial = null;

const DEG = Math.PI / 180;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Architectural lighting of the parade fronts, 0..1 (life.md 10.1): it comes on as the sun passes −3° to −4° in the
 * evening and goes off at about 01:00; it does not come back before sunrise. On the Neva fronts (`neva`) it stays on
 * to sunrise while the bridges open, in the navigation season (10 April to 30 November, life.md 10.4, §4.10).
 * @param {{sunAltitude?: number, time?: number, dayOfYear?: number}} env
 * @param {boolean} [neva]
 * @returns {number}
 */
export function floodLevel(env, neva = false) {
  if (!env || !Number.isFinite(env.sunAltitude)) return 0;
  const dark = smooth(-2.8 * DEG, -4.2 * DEG, env.sunAltitude);
  if (dark <= 0) return 0;
  if (neva && env.dayOfYear >= 100 && env.dayOfYear <= 334) return dark;
  const h = (((env.time || 0) % 24) + 24) % 24;
  // evening and night until 01:00: on; from 01:00 to noon: off (a short fade at 01:00)
  const gate = h >= 12 ? 1 : 1 - smooth(0.92, 1.08, h);
  return dark * gate;
}

/**
 * Copy the index ranges of a near building mesh that stay drawn to the front of `dst`; the walls of the quarters
 * shown as relief follow them, so that `dst` stays a permutation of `src` and drawing all of it draws every wall
 * (the far shadow cascades do that, where the relief is left out).
 * @param {Uint16Array|Uint32Array} src the original sorted index
 * @param {Uint16Array|Uint32Array} dst the index that is drawn (same length)
 * @param {number[]} cells `mesh.cells`: `[start, count]` of everything but walls, then of quarters 0..3
 * @param {number} mask bit `c` set: quarter `c` is shown as relief, its walls are left out
 * @returns {number} number of indices to draw
 */
export function compactIndex(src, dst, cells, mask) {
  let n = 0;
  const put = (s, count) => {
    if (count <= 0) return;
    dst.set(src.subarray(s, s + count), n);
    n += count;
  };
  put(cells[0], cells[1]);
  for (let c = 0; c < 4; c++) if (!(mask & (1 << c))) put(cells[2 + 2 * c], cells[3 + 2 * c]);
  const shown = n;
  for (let c = 0; c < 4; c++) if (mask & (1 << c)) put(cells[2 + 2 * c], cells[3 + 2 * c]);
  return shown;
}

/**
 * Half-size of a shadow camera (metres) above which a cascade is too coarse for the relief: there the relief
 * quarters cast nothing and the flat mesh casts all its walls instead (its cornices, belts, balconies and bays are
 * real; window reveals and surrounds are not). At 100 only the 40 m cascade (4 cm texels) gets the relief: in the
 * 160 m one (16 cm texels) a 30 cm reveal or a 15 cm surround is one or two texels, and the relief cost as many
 * shadow triangles as the whole main pass. `layer.coarseCascade` changes it at run time (200: both near ones).
 */
let COARSE_CASCADE = 100;

/**
 * True when a world box `[minX, minY, minZ, maxX, maxY, maxZ]` (at offset `o`) lies wholly outside the box of an orthographic
 * shadow camera: its eight corners in the light's view, against the four sides and the depth range. Tighter than
 * three.js' sphere test, which lets every quarter within ~130 m into the 40 m cascade.
 * @param {ArrayLike<number>} box
 * @param {import('three').OrthographicCamera} cam with its matrices up to date
 */
export function outsideShadowBox(box, cam, o = 0) {
  if (!box) return false;
  const e = cam.matrixWorldInverse.elements;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let k = 0; k < 8; k++) {
    const x = k & 1 ? box[o + 3] : box[o];
    const y = k & 2 ? box[o + 4] : box[o + 1];
    const z = k & 4 ? box[o + 5] : box[o + 2];
    const vx = e[0] * x + e[4] * y + e[8] * z + e[12];
    const vy = e[1] * x + e[5] * y + e[9] * z + e[13];
    const vz = e[2] * x + e[6] * y + e[10] * z + e[14];
    if (vx < x0) x0 = vx;
    if (vx > x1) x1 = vx;
    if (vy < y0) y0 = vy;
    if (vy > y1) y1 = vy;
    if (vz < z0) z0 = vz;
    if (vz > z1) z1 = vz;
  }
  const zoom = cam.zoom || 1;
  return x1 < cam.left / zoom || x0 > cam.right / zoom || y1 < cam.bottom / zoom || y0 > cam.top / zoom || z1 < -cam.far || z0 > -cam.near;
}

/** World box of a tile-local geometry of a tile. */
function worldBox(geometry, tile) {
  const b = geometry.boundingBox;
  if (!b) return null;
  const ox = tile.origin.x;
  const oz = tile.origin.z;
  return [b.min.x + ox, b.min.y, b.min.z + oz, b.max.x + ox, b.max.y, b.max.z + oz];
}

/**
 * The night clock of the lit windows, in days: the day of the year plus the hours from noon (life.md 10.5: the state
 * of a window is seeded with the day of the year). Its whole part numbers the night from noon to noon, so the
 * windows of one night keep their order from dusk to dawn; the facade shader lets each flat take up the next
 * night's habits at its own moment within 2.4 hours after noon, so that no window changes with all the others.
 * @param {{dayOfYear?: number, time?: number}} env
 * @returns {number}
 */
export function nightClock(env) {
  const day = Number.isFinite(env && env.dayOfYear) ? env.dayOfYear : 172;
  const h = Number.isFinite(env && env.time) ? env.time : 12;
  return day + (h - 12) / 24;
}

/**
 * Share of lit windows in the buildings that keep office hours (offices, schools, museums: plan.js `OFFICE_KINDS`),
 * life.md 10.5: lit 08:00-19:00 in the dark season, then dark but for a guard's window or two (2 %). Shown, like the
 * windows of the flats, only with the sun under +3° or, from November to January, under a heavy overcast all day.
 * The share moves over half an hour at 08:00 and 19:00, so the windows go out one by one.
 * @param {{sunAltitude?: number, time?: number, dayOfYear?: number, cloudCover?: number}} env
 * @returns {number} 0..0.85
 */
export function officeLight(env) {
  if (!env || !Number.isFinite(env.sunAltitude)) return 0;
  let gate = 1 - smooth(1.5 * DEG, 3 * DEG, env.sunAltitude);
  const day = env.dayOfYear;
  if (day >= 305 || day <= 31) gate = Math.max(gate, smooth(0.8, 0.95, env.cloudCover || 0));
  if (gate <= 0) return 0;
  const h = (((env.time || 0) % 24) + 24) % 24;
  const work = smooth(7.75, 8.25, h) * (1 - smooth(18.75, 19.25, h));
  return gate * Math.max(0.02, 0.85 * work);
}

/**
 * Where the cleaner of an office is: -1 outside 19:00-21:00 and in daylight, else 0..1 along those two hours (the
 * shader turns it into a floor that changes every 20 minutes, a different one in each building).
 * @param {{sunAltitude?: number, time?: number}} env
 * @returns {number}
 */
export function cleanerAt(env) {
  if (!env || !Number.isFinite(env.sunAltitude) || env.sunAltitude > 3 * DEG) return -1;
  const h = (((env.time || 0) % 24) + 24) % 24;
  return h >= 19 && h < 21 ? (h - 19) / 2 : -1;
}

/**
 * Make the coming draw of an indexed geometry no draw at all: three.js skips a range that starts past the end of the
 * index without issuing anything, while a range of count 0 is still issued (and costs a draw call with its state
 * changes). The caller restores the range afterwards.
 * @param {import('three').BufferGeometry} geometry
 */
export function skipDraw(geometry) {
  const n = geometry.index ? geometry.index.count : geometry.attributes.position ? geometry.attributes.position.count : 0;
  geometry.drawRange.start = n + 1;
  geometry.drawRange.count = 0;
}

/**
 * Flat mesh in a shadow pass: nothing when the tile is outside the cascade or inside the part of the cascade before
 * that decides alone (facade/shadowCull.js); in a coarse cascade the whole index
 * (the walls hidden behind relief come last) but for the small roof detail at its front (`shadowFrom`: caps,
 * hatches, dormers, rails, ladders, a texel or less there).
 */
function flatBeforeShadow(renderer, object, camera, shadowCamera, geometry) {
  const st = object.userData.facade;
  if (!st) return;
  let s = 0;
  let n = -1;
  if (outsideShadowBox(st.box, shadowCamera) || needlessIn(st.box, shadowCamera)) n = 0;
  else if (shadowCamera.right > COARSE_CASCADE && (st.mask || st.shadowFrom)) {
    s = st.shadowFrom;
    n = st.index0.length - s;
  }
  if (n < 0) return;
  st.shadowStart = geometry.drawRange.start;
  st.shadowCount = geometry.drawRange.count;
  if (n === 0) skipDraw(geometry);
  else {
    geometry.drawRange.start = s;
    geometry.drawRange.count = n;
  }
}
function flatAfterShadow(renderer, object, camera, shadowCamera, geometry) {
  const st = object.userData.facade;
  if (!st || st.shadowCount < 0) return;
  geometry.drawRange.start = st.shadowStart;
  geometry.drawRange.count = st.shadowCount;
  st.shadowCount = -1;
}
/**
 * Relief in a shadow pass: nothing in a coarse cascade or outside the cascade; otherwise the one index range from
 * the first to the last of its parts (geom/buildings.js, 31 m each along a Hilbert curve) that the cascade touches.
 */
function reliefBeforeShadow(renderer, object, camera, shadowCamera, geometry) {
  const u = object.userData;
  let start = -1;
  let end = -1;
  if (!(shadowCamera.right > COARSE_CASCADE) && !outsideShadowBox(u.box, shadowCamera)) {
    const parts = u.parts;
    if (!parts) return;
    for (let k = 0; k < parts.length; k += 2) {
      const n = parts[k + 1];
      if (!n || outsideShadowBox(u.partBox, shadowCamera, k * 3)) continue;
      if (start < 0) start = parts[k];
      end = parts[k] + n;
    }
    if (start === geometry.drawRange.start && end - start === geometry.drawRange.count) return;
  }
  u.shadowStart = geometry.drawRange.start;
  u.shadowCount = geometry.drawRange.count;
  if (start < 0) skipDraw(geometry);
  else {
    geometry.drawRange.start = start;
    geometry.drawRange.count = end - start;
  }
}
function reliefAfterShadow(renderer, object, camera, shadowCamera, geometry) {
  const u = object.userData;
  if (u.shadowCount === undefined) return;
  geometry.drawRange.start = u.shadowStart;
  geometry.drawRange.count = u.shadowCount;
  u.shadowCount = undefined;
}

/*
 * The water reflection (src/world/water/reflection.js: its camera has `userData.waterReflection`) mirrors the near
 * tiles at their flat level: the relief quarters draw nothing there and the flat mesh draws all its walls (the walls
 * hidden behind relief follow the shown ones in its index) but not the small roof detail at its front, as in a coarse
 * shadow cascade. At half resolution and through the ripples reveals and surrounds do not read, and at a canal they
 * cost 200-300 thousand triangles in the mirror.
 */
function flatBeforeMirror(renderer, scene, camera, geometry) {
  const st = this.userData.facade;
  if (!st || !camera.userData.waterReflection) return;
  st.mirrorStart = geometry.drawRange.start;
  st.mirrorCount = geometry.drawRange.count;
  geometry.drawRange.start = st.shadowFrom;
  geometry.drawRange.count = st.index0.length - st.shadowFrom;
}
function flatAfterMirror(renderer, scene, camera, geometry) {
  const st = this.userData.facade;
  if (!st || !(st.mirrorCount >= 0)) return;
  geometry.drawRange.start = st.mirrorStart;
  geometry.drawRange.count = st.mirrorCount;
  st.mirrorCount = -1;
}
function reliefBeforeMirror(renderer, scene, camera, geometry) {
  if (!camera.userData.waterReflection) return;
  const u = this.userData;
  u.mirrorStart = geometry.drawRange.start;
  u.mirrorCount = geometry.drawRange.count;
  skipDraw(geometry);
}
function reliefAfterMirror(renderer, scene, camera, geometry) {
  const u = this.userData;
  if (!(u.mirrorCount >= 0)) return;
  geometry.drawRange.start = u.mirrorStart;
  geometry.drawRange.count = u.mirrorCount;
  u.mirrorCount = -1;
}

function staticMesh(geometry, material, name, castShadow) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  if (castShadow && name !== 'buildings') mesh.customDepthMaterial = depthMaterial || (depthMaterial = facadeDepthMaterial());
  mesh.userData.materialSlot = 'building';
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {Object} tiles the tile system (`ctx.world.tiles`)
 */
export function buildingsLayer(ctx, tiles) {
  defineSettings(ctx.settings);
  // `facade.detail` is a define: the shader is compiled without the parts that are switched off
  setFacadeDetail(tiles.materials.building, ctx.settings.get('facade.detail'));
  ctx.events.on('settings:changed', (e) => {
    if (e && e.key && e.key !== 'facade.detail') return;
    setFacadeDetail(tiles.materials.building, ctx.settings.get('facade.detail'));
  });
  /** Near objects that are alive (built and not disposed). @type {Set<Object>} */
  const live = new Set();
  const stats = {
    quarters: 0, builds: 0, workerMs: 0, maxMs: 0, triangles: 0, bytes: 0,
    // whole-tile builds (worker milliseconds per level, triangles and bytes of the meshes built)
    tiles: { near: { n: 0, ms: 0, maxMs: 0, triangles: 0, bytes: 0 }, mid: { n: 0, ms: 0, maxMs: 0, triangles: 0, bytes: 0 } },
    mid: null,
  };
  /** The mid tiles, drawn in a few batches (src/world/facade/midBatch.js). */
  const batches = new MidBatches(tiles.root, tiles.materials.building, { camera: ctx.camera });
  stats.mid = batches.stats;
  let warned = false;

  /**
   * A mid tile: an empty object that the tile system shows and hides like any other; while it is in the scene its
   * geometry is drawn by a batch (or, when it cannot be batched, by a mesh of its own under it). The CPU copy of the
   * arrays is let go once they are in the batch.
   */
  function midObject(tile, res) {
    const obj = new Group();
    obj.name = 'buildings';
    obj.matrixAutoUpdate = false;
    const m = { tile, res, geometry: geometryOf(res.mesh), handle: null, mesh: null };
    obj.userData.mid = m;
    obj.addEventListener('added', () => showMid(m, obj));
    obj.addEventListener('removed', () => hideMid(m));
    return obj;
  }
  function showMid(m, obj) {
    if (m.handle || m.mesh) return;
    if (!m.geometry) {
      if (!warned) console.warn('[buildings] a mid tile was shown again after its arrays were released');
      warned = true;
      return;
    }
    batches.material = tiles.materials.building;
    m.handle = batches.add(m.geometry, m.tile.origin.x, m.tile.origin.z);
    if (m.handle) {
      m.geometry.dispose();
      m.geometry = null;
      // the memoised worker result of the tile holds the same arrays
      const data = m.res.mesh;
      data.attributes = {};
      data.index = null;
      data.released = true;
      return;
    }
    m.mesh = staticMesh(releaseArrays(m.geometry, m.res.mesh), tiles.materials.building, 'buildings', true);
    obj.add(m.mesh);
    m.mesh.updateMatrixWorld(true);
  }
  function hideMid(m) {
    if (m.handle) batches.remove(m.handle);
    m.handle = null;
  }

  /** Distance from the camera to the walls of a quarter, metres (Infinity for a quarter without walls). */
  function distanceTo(st, c, cam) {
    const b = st.bounds;
    const o = c * 6;
    if (!(b[o] <= b[o + 3])) return Infinity;
    const ox = st.tile.origin.x;
    const oz = st.tile.origin.z;
    const dx = Math.max(ox + b[o] - cam.x, 0, cam.x - (ox + b[o + 3]));
    const dy = Math.max(b[o + 1] - cam.y, 0, cam.y - b[o + 4]);
    const dz = Math.max(oz + b[o + 2] - cam.z, 0, cam.z - (oz + b[o + 5]));
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Draw the flat mesh without the walls of the quarters that are shown as relief: the index ranges still
   * shown are copied, in order, to the front of the index buffer and the draw range ends after them.
   */
  function applyGroups(st) {
    const g = st.flat.geometry;
    const cells = st.cells;
    let mask = 0;
    for (let c = 0; c < 4; c++) if (st.q[c].state === SHOWN) mask |= 1 << c;
    if (mask === st.mask) return;
    st.mask = mask;
    const attr = g.index;
    const n = compactIndex(st.index0, attr.array, cells, mask);
    g.setDrawRange(0, n);
    // the whole buffer changes order (the hidden walls follow the shown ones)
    if (attr.clearUpdateRanges) attr.clearUpdateRanges();
    attr.needsUpdate = true;
  }

  function request(st, c, env) {
    const bytes = st.tile.bytes.slice();
    return ctx.workers.call(
      'tiles.buildings',
      { bytes, lod: 'near', relief: c },
      { transfer: [bytes.buffer], priority: env.priority, signal: env.signal },
    );
  }

  function attach(st, c, res) {
    const q = st.q[c];
    q.state = SHOWN;
    const mat = tiles.materials.building;
    const shadows = !!ctx.settings.get('facade.reliefShadows');
    if (res.shell) {
      q.shell = staticMesh(releaseArrays(geometryOf(res.shell), res.shell), mat, `relief ${c}`, shadows);
      q.shell.onBeforeShadow = reliefBeforeShadow;
      q.shell.onAfterShadow = reliefAfterShadow;
      q.shell.onBeforeRender = reliefBeforeMirror;
      q.shell.onAfterRender = reliefAfterMirror;
      q.shell.userData.box = worldBox(q.shell.geometry, st.tile);
      if (res.shell.parts && res.shell.partBounds) {
        // parts of the quarter for the shadow passes (world boxes; an empty part has an infinite box)
        const pb = Float32Array.from(res.shell.partBounds);
        for (let k = 0; k < pb.length; k += 6) {
          pb[k] += st.tile.origin.x;
          pb[k + 3] += st.tile.origin.x;
          pb[k + 2] += st.tile.origin.z;
          pb[k + 5] += st.tile.origin.z;
        }
        q.shell.userData.parts = res.shell.parts;
        q.shell.userData.partBox = pb;
      }
      st.group.add(q.shell);
      q.shell.updateMatrixWorld(true);
    }
    if (res.detail) {
      q.detail = staticMesh(releaseArrays(geometryOf(res.detail), res.detail), mat, `relief ${c} detail`, false);
      q.detail.onBeforeRender = reliefBeforeMirror;
      q.detail.onAfterRender = reliefAfterMirror;
      st.group.add(q.detail);
      q.detail.updateMatrixWorld(true);
    }
    q.triangles = ((res.shell && res.shell.triangles) || 0) + ((res.detail && res.detail.triangles) || 0);
    q.bytes = ((q.shell && q.shell.geometry.userData.bytes) || 0) + ((q.detail && q.detail.geometry.userData.bytes) || 0);
    stats.quarters++;
    stats.triangles += q.triangles;
    stats.bytes += q.bytes;
    stats.builds++;
    const ms = (res.stats && res.stats.ms) || 0;
    stats.workerMs += ms;
    if (ms > stats.maxMs) stats.maxMs = ms;
    applyGroups(st);
  }

  function release(q) {
    if (q.token) {
      ctx.engine.busy.end(q.token);
      q.token = 0;
    }
  }

  function drop(st, c) {
    const q = st.q[c];
    if (q.state === LOADING) {
      if (q.ac) q.ac.abort();
      if (q.job) q.job.cancel();
    } else if (q.state === SHOWN) {
      for (const m of [q.shell, q.detail]) {
        if (!m) continue;
        st.group.remove(m);
        m.geometry.dispose();
      }
      stats.quarters--;
      stats.triangles -= q.triangles;
      stats.bytes -= q.bytes;
    }
    release(q);
    q.state = NONE;
    q.shell = q.detail = q.ac = q.job = null;
    q.triangles = q.bytes = 0;
    if (!st.disposed) applyGroups(st);
  }

  /**
   * Relief quarters back from the workers, waiting for their upload: `{st, c, ac, res, bytes}`. Each frame the
   * nearest are swapped in by scheduler jobs while the frame's upload allowance lasts; the allowance is the one the
   * tile system admits whole tiles against (`tiles._bytesThisFrame`, scheduler budget x 768 KB), so that a tile and
   * a few quarters never land on the GPU in the same frame.
   */
  const arrived = [];
  function admit() {
    const budget = Math.max(1, ctx.scheduler.budgetMs) * 768 * 1024;
    const shared = Number.isFinite(tiles._bytesThisFrame);
    let used = shared ? tiles._bytesThisFrame : 0;
    if (arrived.length > 1) arrived.sort((a, b) => a.st.tile.distance - b.st.tile.distance);
    let k = 0;
    for (; k < arrived.length; k++) {
      const a = arrived[k];
      const { st, c, ac, res } = a;
      const q = st.q[c];
      if (st.disposed || q.ac !== ac || ac.signal.aborted) continue; // dropped meanwhile
      if (used > 0 && used + a.bytes > budget) break;
      used += a.bytes;
      q.job = ctx.scheduler.add(
        () => {
          q.job = null;
          if (st.disposed || q.ac !== ac) return;
          release(q);
          attach(st, c, res);
        },
        { priority: -st.tile.distance, label: `relief ${st.tile.key}/${c}` },
      );
    }
    arrived.splice(0, k);
    if (shared) tiles._bytesThisFrame = used;
  }

  /** Start the relief of a quarter of a tile that is on screen; it is swapped in by a scheduler job. */
  function start(st, c) {
    const q = st.q[c];
    q.state = LOADING;
    q.ac = new AbortController();
    q.token = ctx.engine.busy.begin('facade relief');
    const ac = q.ac;
    request(st, c, { priority: -st.tile.distance, signal: ac.signal }).then(
      (res) => {
        if (st.disposed || q.ac !== ac || ac.signal.aborted) return;
        // swapped in by `update`, against the upload allowance of the frame
        let bytes = 0;
        for (const m of [res.shell, res.detail]) {
          if (!m) continue;
          bytes += m.index ? m.index.byteLength : 0;
          for (const k in m.attributes) bytes += m.attributes[k].byteLength || 0;
        }
        arrived.push({ st, c, ac, res, bytes });
      },
      (err) => {
        if (q.ac !== ac) return;
        release(q);
        // Keep the flat walls; LOADING stays set so that a broken quarter is not requested every frame.
        if (!err || err.name !== 'AbortError') console.error(`[buildings] relief of ${st.tile.key}/${c} failed:`, err);
        else q.state = NONE;
      },
    );
  }

  return {
    id: 'buildings',
    lods: ['near', 'mid'],
    stats,
    get coarseCascade() {
      return COARSE_CASCADE;
    },
    set coarseCascade(v) {
      COARSE_CASCADE = Number(v) || 0;
    },

    async build(tile, lod, env) {
      if (!tile.bytes) return null;
      const make = () => {
        const bytes = tile.bytes.slice();
        return ctx.workers.call('tiles.buildings', { bytes, lod }, { transfer: [bytes.buffer], priority: env.priority, signal: env.signal });
      };
      let res = await tile.share(lod, 'buildings', make);
      if (res && res.mesh && res.mesh.released) res = await make(); // built again for a level whose batch let go of it
      if (!res || !res.mesh) return null;
      const ts = stats.tiles[lod];
      if (ts && !res.counted) {
        // a result shared by two layers of one tile is counted once
        res.counted = true;
        const ms = (res.stats && res.stats.ms) || 0;
        ts.n++;
        ts.ms += ms;
        if (ms > ts.maxMs) ts.maxMs = ms;
        ts.triangles += res.mesh.triangles || 0;
        let bytes = res.mesh.index ? res.mesh.index.byteLength : 0;
        for (const k in res.mesh.attributes) bytes += res.mesh.attributes[k].byteLength || 0;
        ts.bytes += bytes;
      }
      const mat = tiles.materials.building;
      if (lod === 'mid') return midObject(tile, res);
      if (!res.mesh.cells) return staticMesh(releaseArrays(geometryOf(res.mesh), res.mesh), mat, 'buildings', true);

      const group = new Group();
      group.name = 'buildings';
      group.matrixAutoUpdate = false;
      // the index stays: it is rewritten when relief quarters come and go (applyGroups)
      const flat = staticMesh(releaseArrays(geometryOf(res.mesh), res.mesh, true), mat, 'buildings flat', true);
      flat.onBeforeShadow = flatBeforeShadow;
      flat.onAfterShadow = flatAfterShadow;
      flat.onBeforeRender = flatBeforeMirror;
      flat.onAfterRender = flatAfterMirror;
      group.add(flat);
      const st = {
        tile,
        group,
        flat,
        index0: flat.geometry.index.array.slice(),
        shadowFrom: res.mesh.shadowFrom || 0,
        box: worldBox(flat.geometry, tile),
        mask: 0,
        shadowCount: -1,
        mirrorCount: -1,
        cells: res.mesh.cells,
        bounds: res.mesh.cellBounds,
        disposed: false,
        q: [0, 1, 2, 3].map(() => ({ state: NONE, shell: null, detail: null, ac: null, job: null, token: 0, triangles: 0, bytes: 0 })),
      };
      group.userData.facade = st;
      flat.userData.facade = st;
      applyGroups(st);
      // A tile that appears next to the camera comes with its relief: no swap in front of the player.
      const dist = ctx.settings.get('facade.reliefDistance');
      const cam = eyeOf(ctx);
      const wanted = [];
      for (let c = 0; c < 4; c++) if (distanceTo(st, c, cam) < dist) wanted.push(c);
      if (wanted.length) {
        const results = await Promise.all(wanted.map((c) => request(st, c, env)));
        for (let k = 0; k < wanted.length; k++) attach(st, wanted[k], results[k]);
      }
      live.add(st);
      return group;
    },

    /** Called by the tile system every frame: keep the relief ring around the camera. */
    update() {
      FACADE_UNIFORMS.uFacFlood.value = floodLevel(ctx.env);
      FACADE_UNIFORMS.uFacFloodNeva.value = floodLevel(ctx.env, true);
      FACADE_UNIFORMS.uFacNights.value = nightClock(ctx.env);
      FACADE_UNIFORMS.uFacOffice.value = officeLight(ctx.env);
      FACADE_UNIFORMS.uFacCleaner.value = cleanerAt(ctx.env);
      SHOP_UNIFORMS.uShopHour.value = shopHour(ctx.env.time);
      trackCascades(ctx.scene);
      if (arrived.length) admit();
      if (!live.size) return;
      const dist = ctx.settings.get('facade.reliefDistance');
      const keep = dist > 0 ? dist * 1.15 + 15 : 0;
      const cam = eyeOf(ctx);
      const shadows = !!ctx.settings.get('facade.reliefShadows');
      for (const st of live) {
        if (!st.group.parent) continue; // built, not on screen yet
        for (let c = 0; c < 4; c++) {
          const q = st.q[c];
          const d = distanceTo(st, c, cam);
          if (q.state === NONE) {
            if (d < dist) start(st, c);
          } else if (d >= keep) drop(st, c);
          else if (q.shell) q.shell.castShadow = shadows;
        }
      }
    },

    dispose(object) {
      const m = object.userData && object.userData.mid;
      if (m) {
        hideMid(m);
        if (m.geometry) m.geometry.dispose();
        m.geometry = null;
      }
      const st = object.userData && object.userData.facade;
      if (st) {
        st.disposed = true;
        live.delete(st);
        for (let c = 0; c < 4; c++) drop(st, c);
      }
      object.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}
