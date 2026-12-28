/**
 * The landmark system (`landmarks`): hand-built models of the famous buildings and monuments, in place of the
 * generic OSM volumes. Publishes `ctx.world.landmarks` (see `LandmarksApi` below). Authoring guide:
 * src/world/landmark/README.md.
 *
 * - At start it reads the `meta` of every model (`src/cities/<city>/landmarks/<id>.js`) and its outline file,
 *   tells every worker which OSM buildings and parts are replaced and which street furniture the models clear
 *   (`landmark.setup`, before any tile is fetched: the tile worker strips them in `tiles.loadChunk`), and builds
 *   the far level and the collision of every model. The far level is kept for good: it is the skyline.
 *   In the built site all this comes in one file, the start table (landmark/startFormat.js), and the code of a model is
 *   loaded when its near or mid level is first wanted.
 * - Every frame it picks a level per model by the distance from the camera to the model's bounding box as it stands in
 *   the city (landmark/screenSize.js `boxDistance`; not to its sphere, which reaches far past the walls of a long building):
 *   near within `landmarks.detail`, mid within `landmarks.mid`, far within `landmarks.far`. Near and mid are
 *   built in a worker on demand and freed when the camera is far again. A model always shows the best level it
 *   has; a change of level is a short screen-door cross-fade (complementary pixel sets), so nothing pops and
 *   there is never a frame with both or neither.
 * - Near only where it shows (`measure`, `choose`): a model within the near distance is near only if
 *   1. it is in view: its bounding sphere touches the camera frustum, grown by 10° (25° to stay near). A model
 *      out of view keeps the level it has (three culls it, so it costs nothing, and it is ready when the view
 *      turns back), but nothing new is built for it and it does not count in the budget;
 *   2. it is big enough on screen: the radius of its sphere in pixels (radius / distance to the centre, against
 *      the vertical field of view and the viewport height), times the share of the sphere ahead of the camera,
 *      but no more than 1.5 times the radius of a disc with the area its bounding box covers in the viewport
 *      (landmark/screenSize.js: a long model far away, end-on or mostly out of view is small), is at least
 *      `landmarks.minSize` (high: 38 px; a near model stays near down to 0.8 of it);
 *   3. it fits the budget: the near models in view are ranked by that size (a near one ×1.2, one only in the
 *      margin of the view ×0.5) and take their near triangles from `landmarks.budget` (high: 850 thousand)
 *      biggest first; from the first that does not fit on, the rest show their mid level, so the demoted are
 *      always the smallest on screen (a model not yet near needs 5% headroom; one that misses only that is
 *      skipped). The biggest in view is always near, and so is any model whose sphere spans half the screen
 *      height or more, budget or not (what fills the view is never simplified; the budget can then be exceeded
 *      by those alone); so is a statue (`meta.nearTo`) whose sphere the camera stands in, while it shows at that size.
 *      Unknown near triangles are guessed as 5× the mid ones. A model just demoted waits 1.5 s
 *      before it may be near again (the view swinging back and forth).
 *   4. it is not hidden behind houses (setting `landmarks.occlusion`): lines from the eye to 50 points of its box
 *      are tested against the walls of the near tiles (landmark/screenSize.js `boxHidden`, the collision solids),
 *      one model a frame and each at most every 0.25 s; a model all of whose lines are cut twice running shows its
 *      mid level, and the first free line brings it back (no hold). A model that fills the view is not tested.
 *   A small piece modelled as densely as a building (one sculpted statue) names its own distances in `meta.nearTo` and
 *   `meta.midTo`: near and mid end there, metres to its centre on a screen of 1080 lines with a field of view of 70°
 *   (further on a finer screen: what counts is the size of its triangles in pixels; past a few to the pixel a marble
 *   sparkles). `nearTo` is for the high preset and goes with `landmarks.minSize`. A model that names no `midTo` ends
 *   its mid level at 50 of its heights from its box: a garden statue a kilometre away is not worth thousands of triangles.
 *   A low, long thing (a railing) may name `meta.farTo` beside its `midTo`: beyond it nothing of it is drawn.
 *   Ties go by the sorted ids, so the choice is deterministic. `stats()` counts what is in view
 *   (`viewTriangles`, `nearViewTriangles`, `demoted`, `occluded`) beside the totals.
 * - While the near level is on screen the mid level stands in for it in the shadow maps (setting
 *   `landmarks.shadowProxy`) and in every view other than the player's camera (the water reflection), so the
 *   near triangles are drawn once a frame.
 * - Collision: the model's `collision(c, env)` (or the walls and roofs of the outlines it replaces), registered
 *   with the tile query store under `lm:<id>`, from the start.
 * - Seasons: every build gets the day of the world (`env.dayOfYear`, src/world/landmark/build.js). A model whose
 *   look changes with it lists the days of the change in `meta.seasons` (the Summer Garden statues: the plank
 *   cases go on and come off); when `ctx.env.dayOfYear` crosses one of them, only those models are built again,
 *   each level beside the one on screen, which it replaces when ready (no gap). The check costs one comparison a
 *   frame.
 * - Sculpted statues (landmark/sculpt.js): a model that draws baked meshes says with its `sculpts` export which files
 *   its near and mid levels need; the far level never needs any, so the start does not wait for them. The files are
 *   fetched here, on the main thread (landmark/sculptFiles.js), and go to the worker with the call. One that is not
 *   there after PATIENCE_S, or cannot be had, holds nothing up: the level is built without it (a coarser level of the
 *   same statue if there is one, else the kit figure of the model), marked `missing`, and while the player stays near
 *   it is built again when the file arrives or its next try is due (`askAgain`), beside the one on screen.
 * - A near or mid level whose build fails is asked for again after a pause that grows from RETRY_S[0] to RETRY_S[1], and
 *   not at all once a new version of the site is out (core/release.js): its code is gone from the host.
 * - Anchors: `meta.anchors` (`{kind, x, z, yaw, w, d}`, local metres, yaw in degrees from local +z) say where
 *   the pieces of a model stand on the ground, for other systems: `ctx.world.landmarks.anchors(kind)` in world
 *   metres, event `landmarks:anchors` once they are known (the trellis walls of the Summer Garden make a niche
 *   round every 'statue').
 * - Pools: with `meta.flood.pool` the floodlights of the pieces at `meta.anchors` light the ground round them too
 *   (landmark/pools.js: one point source of the lamp light each, while the model is on screen after dark).
 * - Shops: the lit shop windows and doors of the ground floor light the pavement like those of the houses
 *   (landmark/shopLight.js: found in the geometry by the worker, sources within `signage.distance`).
 * - Photo surfaces (landmark/photos.js, kit/photo.js, docs/photos.md): a model with `meta.photos` gets its entry of the
 *   city's photo index with every build of its near and mid levels, unless `landmarks.photos` is off or the start of
 *   the city is not over (then the model draws its own stand-ins and the level is built again later; nothing of
 *   photographs is fetched at the start). The atlas of a landmark is fetched while the player is within
 *   `landmarks.photoDistance` of it, and given back when he is away. It is one sampler of the landmark shader and no
 *   draw call; without it the panels show the coarse colours in their vertices.
 * - Studio (`?lmstudio=<id>[&lmlod=near|mid|far]`, used by `npm run lm`): one model alone at the world origin
 *   on a neutral ground under the real sky; `ctx.world.landmarks.studio` takes the pictures.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Box3,
  CircleGeometry,
  CylinderGeometry,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import startFiles from 'virtual:landmark-start';
import { loadAll, loadModule } from './landmark/registry.js';
import { frameOf, toLocal, toWorld } from './landmark/frame.js';
import { basinsOf } from './landmark/basin.js';
import { LandmarkMaterials } from './landmark/material.js';
import { glazingOf } from './landmark/glazing.js';
import { TextAtlas } from './landmark/atlas.js';
import { boxDistance, projectedBoxRadius, boxHidden } from './landmark/screenSize.js';
import { SculptStore } from './landmark/sculptFiles.js';
import { FrontLight } from './landmark/frontLight.js';
import { FloodPools } from './landmark/pools.js';
import { ShopLights } from './landmark/shopLight.js';
import { PhotoIndex, PhotoAtlases, loadPhotoAtlas, PHOTO_KEEP, START_HOLD_S, START_MAX_S } from './landmark/photos.js';

const LODS = ['near', 'mid', 'far'];
/** The levels that show photo panels (the far level shows their mean colour). */
const PHOTO_LODS = ['near', 'mid'];

/** The key of a model in the photo index: its own id, or the one its `meta.photos` names. */
const photoKey = (model) => (typeof model.meta.photos === 'string' ? model.meta.photos : model.id);

/** What a landmark material samples for its photo panels (`uLmPhotoMap`, `uLmPhotoMix`, landmark/material.js). */
function setPhoto(material, map, mix) {
  const u = material && material.lm;
  if (!u || !u.uLmPhotoMap) return;
  u.uLmPhotoMap.value = map;
  u.uLmPhotoMix.value = mix;
}
const PREFER = { near: ['near', 'mid', 'far'], mid: ['mid', 'near', 'far'], far: ['far', 'mid', 'near'] };
const FADE_S = 0.45;
const QUALITY = { low: 0.5, medium: 0.75, high: 1, ultra: 1.4 };
/**
 * Layer of the shadow proxies: the mid level standing in for the near one in the shadow maps only. The camera
 * does not see this layer; the shadow cameras of the sun and its cascades are given it (three.js draws a shadow
 * map with the shadow camera's layers when it has any besides 0).
 */
const SHADOW_LAYER = 11;

const _cam = new Vector3();
const _pv = new Matrix4();
const _frustum = new Frustum();
const _sphere = new Sphere();
const _size = new Vector2();
const _fwd = new Vector3();
const _shopsNow = { time: 0, on: false, win: 0, range: 0 };
const _mvp = new Matrix4();

/*
 * Near only where it shows (see the file header): the knobs of the choice.
 * - VIEW_MARGIN_IN / _KEEP: a model counts as in view while its sphere, grown by its distance times the sine of
 *   this angle, touches the frustum: a model about to come into view is near already when it does, and one that
 *   was near stays so while the view swings a little (hysteresis).
 * - MIN_SIZE_KEEP: a near model stays near down to this share of the size threshold.
 * - RANK_KEEP: a near model's rank in the budget is raised by this factor, a model only in the margin of the view
 *   ranks at RANK_MARGIN of its size, so two models of about the same size do not take turns.
 * - FIT_PROMOTE: a model that is not near yet is let in only if the sum stays under this share of the budget.
 * - PROMOTE_HOLD_S: when the view swings, models trade places in the budget; a model just demoted waits a little
 *   before it is near again, so looking back and forth does not fade it in and out.
 * - NEAR_PER_MID: the near triangles of a model are guessed as this many times its mid ones until its near level
 *   has been built once (the models measure 5..25, most 6..9). The guess is kept low on purpose: a guess too high
 *   would keep a model from ever being built and measured, one too low corrects itself once the level is built
 *   (it then keeps its place by its size on screen and a smaller model makes room).
 */
const VIEW_MARGIN_IN = Math.sin((10 * Math.PI) / 180);
const VIEW_MARGIN_KEEP = Math.sin((25 * Math.PI) / 180);
const MIN_SIZE_KEEP = 0.8;
const RANK_KEEP = 1.2;
const RANK_MARGIN = 0.5;
const FIT_PROMOTE = 0.95;
const NEAR_PER_MID = 5;
const NEAR_GUESS = 60000;
/** A model sent from near to mid by the size or budget rule comes back only after this long (s), unless biggest. */
const PROMOTE_HOLD_S = 1.5;
/**
 * A model whose sphere's radius on screen is at least this share of half the viewport height (it spans half the
 * screen height or more) is near whatever the budget: what fills the view is never shown simplified.
 */
const MUST_NEAR_SHARE = 0.5;
/**
 * Beyond the reflection distance a model is still mirrored in the water when it is at least this tall for its
 * distance (height / distance; 0.05 is about 3 degrees: St Isaac's from 2 km, the Saviour from 1.6 km).
 */
const REFLECT_TALL = 0.05;
/**
 * The size on screen is the smaller of the sphere's radius in pixels and this many times the radius of the disc
 * with the area of the projected bounding box (landmark/screenSize.js). The box measures 0.65-0.75 of the sphere for
 * a compact model, so those keep the sphere's size; a long model seen from afar, end-on or mostly outside the view
 * measures a third of its sphere or less and no longer ranks as big.
 */
const BOX_GAIN = 1.5;
/** Occlusion test of one model at most this often (s); it is hidden after this many hidden answers in a row. */
const OCC_EVERY_S = 0.25;
const OCC_HITS = 2;
/** A level waits this long (s) for the file of a sculpted statue before it is built without it. */
const PATIENCE_S = 2.5;
const NO_FILES = [];
/** Pause before a level whose build failed is asked for again (s): the first, doubled every time up to the second. */
const RETRY_S = [5, 300];
/** The screen `meta.nearTo` and `meta.midTo` are given for: pixels of a metre at one metre (1080 lines, 70°), and its `landmarks.minSize`. */
const REF_K = 540 / Math.tan((35 * Math.PI) / 180);
/** The order of the builds (`urgency`): a model one radius away counts like a tile at so many metres (ten radii: 250 m);
 *  a near level so many times as many. What is in view is so many metres ahead; what is out of view starts behind tiles
 *  at this distance. */
const RADIUS_M = 8, NEAR_WAITS = 2, IN_VIEW_M = 30, OUT_OF_VIEW_M = 200;
const REF_MIN_SIZE = 38;
/** A model that names no `midTo` is a silhouette (far) from this many of its heights on: some 15 pixels tall on that screen. */
const MID_HEIGHTS = 50;
/** A level shown by `nearTo` / `midTo` stays until this much further out. */
const RANGE_KEEP = 1.12;

/*
 * Other views. The scene is drawn by more than the player's camera: the water draws it mirrored every frame
 * (src/world/water/reflection.js). There a model whose near level is on screen shows its mid level instead
 * (a "stand-in": the mid geometry with its own material), so a landmark on the embankment does not cost its near
 * triangles twice. A draw range of -1 makes three skip the draw without counting a call; it is put back after.
 */

/** `onBeforeRender` of a near mesh: nothing in a view other than the main camera's while a stand-in exists. */
function nearBefore(renderer, scene, camera, geometry) {
  const v = this.userData.lmView;
  if (v && v.alt && camera !== v.main) {
    this.userData.lmCount = geometry.drawRange.count;
    geometry.drawRange.count = -1;
  }
}

/** `onBeforeRender` of a stand-in: nothing in the main camera's view. */
function altBefore(renderer, scene, camera, geometry) {
  const v = this.userData.lmView;
  if (v && camera === v.main) {
    this.userData.lmCount = geometry.drawRange.count;
    geometry.drawRange.count = -1;
  }
}

/** `onAfterRender` of both: put the draw range back. */
function viewAfter(renderer, scene, camera, geometry) {
  const u = this.userData;
  if (u.lmCount !== null && u.lmCount !== undefined) {
    geometry.drawRange.count = u.lmCount;
    u.lmCount = null;
  }
}

function defineSettings(settings) {
  settings.define({
    key: 'landmarks.detail',
    label: 'Детализация памятников',
    description: 'В этом радиусе знаменитые здания и памятники показываются со всеми подробностями',
    category: 'Графика',
    type: 'range',
    min: 150,
    max: 1500,
    step: 50,
    unit: 'м',
    default: 600,
    presets: { low: 250, medium: 400, high: 600, ultra: 900 },
  });
  settings.define({
    key: 'landmarks.minSize',
    label: 'Порог подробных памятников',
    description: 'Памятник показывается со всеми подробностями, только если на экране он не меньше этого размера (радиус в пикселях)',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 200,
    step: 2,
    unit: 'пикс.',
    default: 38,
    presets: { low: 110, medium: 66, high: 38, ultra: 22 },
  });
  settings.define({
    key: 'landmarks.budget',
    label: 'Бюджет подробных памятников',
    description: 'Сколько тысяч треугольников могут занять подробные модели памятников в кадре; сверх этого самые мелкие на экране показываются упрощёнными',
    category: 'Графика',
    type: 'range',
    min: 100,
    max: 3000,
    step: 50,
    unit: 'тыс. треуг.',
    default: 850,
    presets: { low: 450, medium: 650, high: 850, ultra: 1500 },
  });
  settings.define({
    key: 'landmarks.mid',
    label: 'Упрощённые памятники до',
    description: 'До этого расстояния памятники рисуются упрощённой моделью, дальше — силуэтом',
    category: 'Графика',
    type: 'range',
    min: 500,
    max: 6000,
    step: 100,
    unit: 'м',
    default: 2000,
    presets: { low: 1000, medium: 1500, high: 2000, ultra: 3000 },
  });
  settings.define({
    key: 'landmarks.far',
    label: 'Дальность силуэтов памятников',
    description: 'Силуэты знаменитых зданий видны до этого расстояния',
    category: 'Графика',
    type: 'range',
    min: 2000,
    max: 20000,
    step: 500,
    unit: 'м',
    default: 12000,
    presets: { low: 6000, medium: 9000, high: 12000, ultra: 16000 },
  });
  settings.define({
    key: 'landmarks.quality',
    label: 'Качество моделей памятников',
    description: 'Число граней скруглённых деталей: колонн, куполов, скульптур',
    category: 'Графика',
    type: 'select',
    options: [
      { value: 'low', label: 'Низкое' },
      { value: 'medium', label: 'Среднее' },
      { value: 'high', label: 'Высокое' },
      { value: 'ultra', label: 'Ультра' },
    ],
    default: 'high',
    presets: { low: 'low', medium: 'medium', high: 'high', ultra: 'ultra' },
  });
  settings.define({
    key: 'landmarks.shadowProxy',
    label: 'Упрощённые тени памятников',
    description: 'Вблизи тень отбрасывает упрощённая модель: карты теней рисуют в несколько раз меньше треугольников',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: true, medium: true, high: true, ultra: false },
  });
  settings.define({
    key: 'landmarks.photos',
    label: 'Фотоповерхности',
    description: 'Мозаики, панно и рельефы знаменитых зданий показываются по настоящим фотографиям; снимки подгружаются, когда вы рядом',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({
    key: 'landmarks.photoDistance',
    label: 'Дальность фотоповерхностей',
    description: 'Ближе этого расстояния до здания подгружаются его фотоповерхности; дальше они показываются обобщённым цветом',
    category: 'Графика',
    type: 'range',
    min: 50,
    max: 1000,
    step: 25,
    unit: 'м',
    default: 250,
    presets: { low: 150, medium: 200, high: 250, ultra: 400 },
  });
  settings.define({
    key: 'landmarks.occlusion',
    label: 'Скрытые памятники упрощать',
    description: 'Памятник, целиком заслонённый домами, рисуется упрощённой моделью, пока его не видно',
    category: 'Графика',
    type: 'bool',
    default: true,
  });
}

/** BufferGeometry from the MeshData of a build (kit/geo.js `finish`). */
function geometryOf(data) {
  const g = new BufferGeometry();
  const a = data.attributes;
  g.setAttribute('position', new BufferAttribute(a.position, 3));
  g.setAttribute('normal', new BufferAttribute(a.normal, 3, true));
  g.setAttribute('uv', new BufferAttribute(a.uv, 2));
  g.setAttribute('aCol', new BufferAttribute(a.aCol, 4, true));
  g.setAttribute('aMat', new BufferAttribute(a.aMat, 4, false));
  g.setIndex(new BufferAttribute(data.index, 1));
  const b = data.bounds;
  const min = new Vector3(b[0], b[1], b[2]), max = new Vector3(b[3], b[4], b[5]);
  g.boundingBox = new Box3(min, max);
  const c = min.clone().add(max).multiplyScalar(0.5);
  g.boundingSphere = new Sphere(c, c.distanceTo(max));
  let bytes = data.index.byteLength;
  for (const k in a) bytes += a[k].byteLength;
  g.userData.bytes = bytes;
  return g;
}

/**
 * One level of one model: the main mesh, the inscriptions mesh and its atlas.
 */
class Level {
  constructor(lod) {
    this.lod = lod;
    /** 'loading' | 'ready' | 'failed' */
    this.state = 'loading';
    /** @type {Mesh|null} */ this.mesh = null;
    /** @type {Mesh|null} */ this.text = null;
    /** @type {TextAtlas|null} */ this.atlas = null;
    /** The atlas of its photo panels (`{file, size, panels}` of the build), or null: it has none. */
    this.photo = null;
    /** Built while the photo index was not to be asked for (the start of the city): to be built again with it. */
    this.noPhotos = false;
    this.tris = 0;
    this.bytes = 0;
    this.ms = 0;
    this.abort = new AbortController();
    this.quality = 1;
    /** Options of its materials (`LandmarkMaterials.forMesh`), for the stand-in. */
    this.matOpts = null;
    /** The season of the model it was built for (`seasonKey`; -1: none). */
    this.season = -1;
    /** Keys of the files (sculpted statues) it was built without: to be built again (`Landmarks.askAgain`). @type {string[]} */
    this.lacks = NO_FILES;
    /** Not to be asked for (again) before this time (s, `Landmarks.time`): the build failed, or a file is missing. */
    this.retryAt = 0;
  }

  get missing() {
    return this.lacks.length > 0;
  }

  setVisible(v) {
    if (this.mesh) this.mesh.visible = v;
    if (this.text) this.text.visible = v;
  }

  setFade(t, mode) {
    if (this.mesh) LandmarkMaterials.setFade(this.mesh.material, t, mode);
    if (this.text) LandmarkMaterials.setFade(this.text.material, t, mode);
  }

  setShadow(cast) {
    if (this.mesh) this.mesh.castShadow = cast;
    if (this.text) this.text.castShadow = false;
  }

  dispose(mats) {
    this.abort.abort();
    for (const m of [this.mesh, this.text]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      mats.release(m.material);
    }
    if (this.atlas) this.atlas.dispose();
    this.mesh = this.text = null;
    this.atlas = null;
    this.state = 'disposed';
  }
}

class Model {
  constructor(entry, frame, opts) {
    this.id = entry.id;
    this.meta = entry.meta;
    this.sidecar = entry.sidecar;
    /** Which files of sculpted statues a level needs (landmark/sculpt.js). @type {Function|null} */
    this.sculpts = typeof entry.sculpts === 'function' ? entry.sculpts : null;
    /** It has such a function, but its code is not here yet (`Landmarks.learn`). */
    this.unread = entry.sculpts === true;
    /** Its far levels from the start table, one a season (a number: the same as that one), or null. @type {Array|null} */
    this.baked = entry.far && entry.far.length ? entry.far : null;
    /** Failed builds of a level in a row. */
    this.fails = { near: 0, mid: 0, far: 0 };
    this.frame = frame;
    this.radius = entry.meta.radius > 0 ? entry.meta.radius : 30;
    this.height = entry.meta.height > 0 ? entry.meta.height : 30;
    /** Metres up to which it shows its mid level, against `reach`: `meta.midTo`, or by its size (`MID_HEIGHTS`). */
    this.midTo = entry.meta.midTo > 0 ? entry.meta.midTo : this.height * MID_HEIGHTS + this.radius;
    this.object = new Group();
    this.object.name = `landmark:${entry.id}`;
    if (opts.studio) {
      this.object.position.set(0, frame.y, 0);
    } else {
      this.object.position.set(frame.x, frame.y, frame.z);
      this.object.rotation.y = frame.theta;
    }
    this.object.updateMatrixWorld(true);
    this.centre = new Vector3();
    /** @type {{near: Level|null, mid: Level|null, far: Level|null}} */
    this.levels = { near: null, mid: null, far: null };
    /** Levels being built for a new season, each to replace the one in `levels` when ready (`Landmarks.swapIn`). */
    this.pending = { near: null, mid: null, far: null };
    /** Days on which the model's look changes (`meta.seasons`, sorted), or null; the season its levels are for. */
    this.seasons = Array.isArray(entry.meta.seasons) && entry.meta.seasons.length ? entry.meta.seasons.slice().sort((a, b) => a - b) : null;
    this.season = -1;
    /** Level on screen (solid or fading in). @type {string|null} */
    this.shown = null;
    /** Level fading out, @type {string|null} */
    this.leaving = null;
    this.fadeT = 1;
    /** Metres from the camera to the bounding box (to the sphere until the box is known): the level goes by it. */
    this.distance = Infinity;
    /** Metres to the bounding sphere, 0 inside it: "the camera stands beside it". */
    this.sphereDistance = Infinity;
    /** What `midTo` is compared with: metres to the centre for a `meta.midTo`, else to the box, plus the radius. */
    this.reach = Infinity;
    /** Distance to the centre of the sphere. */
    this.centreDistance = Infinity;
    /** Radius of the bounding sphere on screen, pixels, times the share of it ahead of the camera. */
    this.px = 0;
    /** The bounding sphere touches the camera's frustum (strictly), and with the margin. */
    this.inView = false;
    this.nearView = false;
    /** Level asked for this frame (after the size, view and budget rules). @type {string|null} */
    this.want = null;
    /** Near by distance but shown mid because of the size threshold or the budget. */
    this.demoted = false;
    /** Rank among the near candidates in view (see `Landmarks.choose`). */
    this.rank = 0;
    /** Not to be made near again before this time (s, `Landmarks.time`): it was just demoted. */
    this.holdUntil = 0;
    /** Triangles of the near level once built at the current quality (0 = not known yet). */
    this.nearTris = 0;
    /** Its shop windows and lit doors (landmark/shopLight.js `shopPanes`), from the first near or mid level on. */
    this.panes = null;
    this.collision = null;
    /** Bounds in the model's frame once the far level is built (see `updateCentre`). */
    this.box = null;
    /** Size on screen of the projected box (pixels, disc of the same area); 0 until the box is known. */
    this.boxPx = 0;
    /** Hidden behind houses (`Landmarks.occlusion`): answers in a row, time of the last test, own walls. */
    this.occluded = false;
    this.occHits = 0;
    this.occAt = -Infinity;
    this.colSegs = null;
    /** @type {Mesh|null} shadow proxy (see SHADOW_LAYER) */
    this.proxy = null;
    /** @type {Mesh|null} the mid level standing in for the near one in other views (see `nearBefore`) */
    this.alt = null;
    /** Shared with the hooks of the near meshes and the stand-in. */
    this.view = { main: opts.camera || null, alt: false };
    this.updateCentre();
  }

  updateCentre() {
    // the centre of the bounding sphere: the anchor lifted to half height (or the far level's bounds once built)
    const far = this.levels.far;
    if (far && far.mesh) {
      const s = far.mesh.geometry.boundingSphere;
      this.centre.copy(s.center).applyMatrix4(this.object.matrixWorld);
      this.radius = Math.max(this.radius, s.radius);
      /** Bounds in the model's frame (from the far level) for the size on screen. @type {import('three').Box3|null} */
      this.box = far.mesh.geometry.boundingBox || null;
    } else {
      this.centre.set(this.object.position.x, this.object.position.y + this.height / 2, this.object.position.z);
    }
  }
}

/**
 * @typedef {Object} LandmarksApi
 * @property {string[]} ids models of the city
 * @property {Set<number>} replaced OSM building and part ids drawn by a model instead of the generic builder
 * @property {(osmId: number) => boolean} isReplaced
 * @property {{e: number, n: number, r: number, props: boolean|string[], barriers: boolean}[]} zones clear zones
 * @property {(id: string) => Object|null} get `{ id, meta, frame, x, z, radius, height, shown }`
 * @property {(kind?: string) => {model: string, kind: string, x: number, z: number, yaw: number, w: number, d: number}[]} anchors
 *   what the models stand on the ground (`meta.anchors`), world metres: `yaw` the way the piece looks (radians,
 *   0 = north, clockwise), `w` x `d` its footprint across and along that way
 * @property {() => Object} stats counters: models, levels per kind, triangles and draw calls on screen, bytes
 * @property {Object|null} studio the studio controller (only with `?lmstudio=`)
 */

class Landmarks {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new Group();
    this.root.name = 'landmarks';
    /** @type {Model[]} */
    this.models = [];
    // The water reflection (src/world/water/reflection.js) mirrors the models within its distance, and beyond it
    // only the tall ones (a dome or a spire at the end of a canal): low and small models far away cost a draw call
    // each for a few pixels of rippled water.
    this.root.userData.reflectionCull = (x, z, distance, hide) => {
      for (const m of this.models) {
        const o = m.object;
        if (!o.visible) continue;
        const d = Math.hypot(m.centre.x - x, m.centre.z - z) - m.radius;
        if (d > distance && m.height < REFLECT_TALL * (d + m.radius)) hide(o);
      }
    };
    this.mats = new LandmarkMaterials(ctx);
    this.quality = QUALITY[ctx.settings.get('landmarks.quality')] || 1;
    this.builds = 0;
    this.buildMs = 0;
    this.failed = 0;
    this.fadeToken = null;
    this.frame = 0;
    this.studioId = null;
    this.studioLod = null;
    this.useProxy = !!ctx.settings.get('landmarks.shadowProxy');
    /** Near candidates in view, ranked (reused every frame). @type {Model[]} */
    this.cands = [];
    /** Seconds of updates so far (the clock of `PROMOTE_HOLD_S`). */
    this.time = 0;
    /** Size on screen (px) from which a model is near whatever the budget (`MUST_NEAR_SHARE`). */
    this.mustPx = 270;
    /** Near triangles in view taken from `landmarks.budget` in the last frame (estimates for unbuilt levels). */
    this.nearBudgetUsed = 0;
    /** Drawn only into shadow maps (three uses its own depth material there). */
    this.proxyMat = new MeshBasicMaterial();
    /** Unsubscribes the `player:teleport` listener (it resets the occlusion answers). */
    this.offTeleport = null;
    this.offRelease = null;
    /** A new version of the site is out: code that is not here yet will never come (`release:changed`). */
    this.outdated = false;
    this.constants = { origin: ctx.city.origin, curbHeight: ctx.city.curbHeight, waterLevel: ctx.city.waterLevel };
    /** The day of the world the builds are for (`ctx.env.dayOfYear`), and the models whose look depends on it. */
    this.day = ctx.env ? ctx.env.dayOfYear : undefined;
    /** @type {Model[]} */
    this.seasonal = [];
    /** The light of the statues' floodlights on the ground (`meta.flood.pool`). */
    this.pools = new FloodPools();
    /** The light of the shop windows and lit doors on the pavement. */
    this.shops = new ShopLights();
    /** The light the floodlit fronts throw back on the ground before them. */
    this.fronts = new FrontLight();
    /** Pixels of a metre at one metre against the reference screen (`REF_K`). */
    this.density = 1;
    /** Photo surfaces: the index of the city, the atlases of the landmarks near the player, the models that have panels. */
    this.photoIndex = new PhotoIndex(() => ctx.city.fetchJson('photos/index.json'));
    this.photoToken = null;
    this.photoFade = null;
    const caps = ctx.renderer && ctx.renderer.capabilities;
    this.atlases = new PhotoAtlases({
      load: (url, o) => loadPhotoAtlas(url, { ...o, anisotropy: caps && typeof caps.getMaxAnisotropy === 'function' ? caps.getMaxAnisotropy() : 4 }),
      onBusy: (on) => {
        const busy = this.ctx.engine && this.ctx.engine.busy;
        if (!busy) return;
        if (on && this.photoToken === null) this.photoToken = busy.begin('landmark photos');
        else if (!on && this.photoToken !== null) {
          busy.end(this.photoToken);
          this.photoToken = null;
        }
      },
    });
    // (a picture is taken of the finished city: no start to keep light)
    this.atlases.open = !!(ctx.engine && ctx.engine.shot);
    this.calm = 0;
    /** Seconds since the engine was first idle for a whole second (the first load was over then); -1 before that. */
    this.sinceIdle = -1;
    /** @type {Model[]} */
    this.photoModels = [];
    /** The files of the sculpted statues; the engine is busy while one is on its way (screenshots wait). */
    this.sculptToken = null;
    this.store = new SculptStore({
      onBusy: (on) => {
        const busy = this.ctx.engine && this.ctx.engine.busy;
        if (!busy) return;
        if (on && this.sculptToken === null) this.sculptToken = busy.begin('landmark sculpts');
        else if (!on && this.sculptToken !== null) {
          busy.end(this.sculptToken);
          this.sculptToken = null;
        }
      },
    });
  }

  /** The files a level of a model needs. @returns {import('./landmark/sculpt.js').SculptFile[]} */
  filesOf(model, lod, quality = this.quality) {
    if (!model.sculpts) return NO_FILES;
    try {
      return model.sculpts({ lod, quality, dayOfYear: Number.isFinite(this.day) ? this.day : undefined }) || NO_FILES;
    } catch (err) {
      console.warn(`[landmarks] ${model.id}: sculpts():`, err && err.message ? err.message : err);
      model.sculpts = null;
      return NO_FILES;
    }
  }

  /**
   * Build one level: the files it needs first (none for almost every model), then the worker.
   * @param {string[]|null} [again] a try for a level that is on screen without these files: only worth building with
   *   one of them at least
   * @returns {Promise<Object>} the result of `buildLandmark`
   */
  build(model, lod, lv, collision, again) {
    if (lod === 'far') {
      const far = this.fromTable(model, collision);
      if (far) return Promise.resolve(far);
    }
    if (model.unread) return this.learn(model).then(() => this.build(model, lod, lv, collision, again));
    const files = this.filesOf(model, lod);
    if (!files.length) return this.callWorker(model, lod, lv, collision);
    // while the same statue is on screen at its mid level there is no hurry; a figure made without the file is only
    // for the time there is nothing better
    const mid = model.levels.mid;
    const calm = again || this.studioId || (lod === 'near' && mid && mid.state === 'ready' && !mid.missing);
    const signal = lv.abort.signal;
    return Promise.all(files.map((f) => this.store.get(f, { signal, patience: calm ? undefined : PATIENCE_S }))).then(async (bytes) => {
      if (signal.aborted || (again && !files.some((f, i) => bytes[i] && again.includes(f.key)))) throw Object.assign(new Error('not needed any more'), { name: 'AbortError' });
      const given = {};
      files.forEach((f, i) => (given[f.key] = bytes[i]));
      if (lod === 'near' && bytes.includes(null)) {
        // a coarser level of the same statue rather than another figure
        for (const f of [...this.filesOf(model, 'near', 0.5), ...this.filesOf(model, 'mid')]) given[f.key] = given[f.key] || this.store.peek(f.url);
      }
      const res = await this.callWorker(model, lod, lv, collision, given);
      for (const f of files) {
        const bad = (res.missing || []).find((x) => x.key === f.key);
        if (!bad) this.store.accept(f);
        else if (bad.damaged) this.store.reject(f, bad.why);
      }
      lv.lacks = (res.missing || NO_FILES).map((x) => x.key);
      return res;
    });
  }

  /**
   * The far level of a model for its season, from the start table; null when the table has none (then a worker builds
   * it). A model that looks the same all year hands it over once; the others keep theirs for the next season.
   */
  fromTable(model, collision) {
    const { baked, season } = model;
    if (!baked) return null;
    let r = baked[season < 0 ? 0 : season];
    if (typeof r === 'number') r = baked[r];
    if (baked.length < 2) model.baked = null;
    else if (r && r.text) {
      // `TextAtlas.mapUvs` writes into the uv, and the same level is handed out again a year later
      const at = r.text.attributes;
      r = { ...r, text: { ...r.text, attributes: { ...at, uv: at.uv.slice() } } };
    }
    return r ? { ...r, ms: 0, collision: collision ? r.collision : undefined } : null;
  }

  /** Load the code of a model for its `sculpts` export. A failure is a failed build: asked for again after a pause. */
  async learn(model) {
    // counted as work: no other queue holds it, and a picture must not be taken before the level it leads to
    const mod = await this.ctx.engine.busy.track(loadModule(this.ctx.city.id, model.id), 'landmark code');
    if (!mod) throw new Error('its code cannot be loaded');
    model.unread = false;
    model.sculpts = typeof mod.sculpts === 'function' ? mod.sculpts : null;
  }

  /**
   * A level in use lacks the file of a statue: build it again when one it lacks is here, or all may be asked for again
   * (several statues in one model: the ones that can be had do not wait for one that cannot).
   * The one on screen stays until the new one is ready (`swapIn`).
   */
  askAgain(m, lod) {
    const lv = m.levels[lod];
    if (!lv || !lv.missing || lv.state !== 'ready' || m.pending[lod] || this.time < lv.retryAt) return;
    lv.retryAt = this.time + 0.5;
    const files = this.filesOf(m, lod);
    if (files.every((f) => this.store.ready(f.url)) || files.some((f) => lv.lacks.includes(f.key) && this.store.peek(f.url))) this.swapIn(m, lod, lv.lacks);
  }

  /** Ask for a near or mid level that is not there, or whose build failed a while ago. */
  need(m, lod) {
    const lv = m.levels[lod];
    if (!lv || (lv.state === 'failed' && !this.outdated && this.time >= lv.retryAt)) this.request(m, lod);
  }

  /**
   * How urgent a level is, on the scale of the tiles (minus the metres to a tile, src/world/tiles.js): after a jump
   * what is biggest on the screen comes first, houses and landmarks in one order. In view a model counts by its
   * distance in radii of its own as it stands on the screen (`px`): Gostiny Dvor across the street even before the
   * tile the walker stands on, a statue at the end of the park after the houses around. A near level, for which the
   * mid level stands in meanwhile, counts twice as far: that of the building that fills the view still comes before
   * his own tile (one short task against its dozen), the others among the houses around. Out of view it goes by
   * distance, after what is in view. Asked while the task waits, so it follows the walker.
   */
  urgency(model, lod) {
    const d = Number.isFinite(model.distance) ? model.distance : 1e5;
    if (lod === 'far') return 2e5 - d;
    const step = lod === 'mid' ? 1 : NEAR_WAITS;
    if (!model.inView || !(model.px > 0)) return -OUT_OF_VIEW_M - 1.7 * d * step;
    return IN_VIEW_M - RADIUS_M * step * ((REF_K * this.density) / model.px) ** 1.5;
  }

  /** The worker call that builds one level (`collision`: also the solids, with the far level at start). */
  callWorker(model, lod, lv, collision, sculpts) {
    const args = { city: this.ctx.city.id, id: model.id, lod, quality: this.quality, constants: this.constants, collision, studio: !!this.studioId };
    if (Number.isFinite(this.day)) args.dayOfYear = this.day;
    if (sculpts) args.sculpts = sculpts;
    const call = () => this.ctx.workers.call('landmark.build', args, { priority: () => this.urgency(model, lod), signal: lv.abort.signal });
    if (!model.meta.photos || lod === 'far') return call();
    // its panels of the photo index (null: none, or no index; the model draws its stand-ins)
    if (!this.ctx.settings.get('landmarks.photos') || (!this.atlases.open && !this.photoIndex.settled)) {
      // the setting is off: the model as it is drawn by code. Or the start of the city: the index is not asked for
      // yet. Either way the level is built again when its panels may be shown (`updatePhotos`)
      args.photos = null;
      lv.noPhotos = true;
      return call();
    }
    return this.ctx.engine.busy.track(this.photoIndex.entry(photoKey(model)), 'landmark photo index').then((entry) => {
      args.photos = entry;
      return call();
    });
  }

  /**
   * Photo surfaces, once a frame: which landmarks near the player show panels, their atlases, and what their
   * materials sample (landmark/photos.js).
   */
  updatePhotos(dt) {
    const at = this.atlases;
    if (!this.photoModels.length) return;
    const s = this.ctx.settings, engine = this.ctx.engine;
    if (!at.open) {
      // the start of the city is over once nothing has been loading for a while; a player who walks on at once keeps
      // the tiles streaming and may never give that calm, so the wait ends START_MAX_S after the first second of it
      const idle = !!(engine && engine.idle);
      this.calm = this.studioId || idle ? this.calm + dt : 0;
      if (this.sinceIdle >= 0) this.sinceIdle += dt;
      else if (this.calm >= 1) this.sinceIdle = 0;
      if (this.studioId || this.calm >= START_HOLD_S || this.sinceIdle >= START_MAX_S) at.open = true;
    }
    const on = !!s.get('landmarks.photos'), reach = s.get('landmarks.photoDistance');
    if (at.open) {
      for (const m of this.photoModels) {
        for (const lod of PHOTO_LODS) {
          const lv = m.levels[lod];
          if (!lv || lv.state !== 'ready' || m.pending[lod]) continue;
          if (on && lv.noPhotos) {
            // built at the start without the index, or while the setting was off: once more with its panels (a model
            // the index does not know stays as it is)
            if (!this.photoIndex.settled) this.photoIndex.load();
            else if (this.photoIndex.peek(photoKey(m))) this.swapIn(m, lod);
            else lv.noPhotos = false;
          } else if (!on && lv.photo) this.swapIn(m, lod); // the setting was turned off: the model's own drawing again
        }
      }
    }
    for (const m of this.photoModels) {
      let info = null;
      for (const lod of PHOTO_LODS) {
        const lv = m.levels[lod];
        if (lv && lv.state === 'ready' && lv.photo) info = info || lv.photo;
      }
      m.photoEntry = null;
      if (!info || !/^[\w.-]+\.webp$/.test(info.file)) continue;
      const key = info.file; // one texture per atlas file: models that share one (a cathedral and its wing) hold it once
      const had = at.peek(key);
      const near = !!this.studioId || m.distance <= reach * (had && had.state !== 'idle' ? PHOTO_KEEP : 1);
      m.photoEntry = on && near && m.shown && m.shown !== 'far' ? at.want(key, this.ctx.city.dataUrl(`photos/${info.file}`)) : had;
    }
    const active = at.update(dt);
    for (const m of this.photoModels) {
      const e = m.photoEntry;
      const map = e && e.texture ? e.texture : null, mix = map ? e.mix : 0;
      for (const lod of PHOTO_LODS) {
        for (const lv of [m.levels[lod], m.pending[lod]]) if (lv && lv.mesh) setPhoto(lv.mesh.material, map, mix);
      }
      if (m.alt) setPhoto(m.alt.material, map, mix);
    }
    // screenshots wait for the fade
    const busy = engine && engine.busy;
    if (busy && active && this.photoFade === null) this.photoFade = busy.begin('landmark photo fade');
    else if (busy && !active && this.photoFade !== null) {
      busy.end(this.photoFade);
      this.photoFade = null;
    }
  }

  /** Ask a worker for one level. */
  request(model, lod) {
    const lv = new Level(lod);
    lv.quality = this.quality;
    lv.season = model.season;
    model.levels[lod] = lv;
    const p = this.build(model, lod, lv, lod === 'far' && !this.studioId);
    const done = p.then(
      (res) => {
        if (lv.state !== 'loading' || model.levels[lod] !== lv) return;
        this.attach(model, lv, res);
      },
      (err) => {
        if (lv.state !== 'loading') return;
        lv.state = 'failed';
        lv.retryAt = this.time + Math.min(RETRY_S[1], RETRY_S[0] * 2 ** model.fails[lod]++);
        this.failed++;
        if (!(err && err.name === 'AbortError')) {
          console.warn(`[landmarks] ${model.id} ${lod}:`, err && err.message ? err.message : err);
          // perhaps its code is gone from the host with the version of the site this page belongs to (core/release.js)
          if (this.ctx.events) this.ctx.events.emit('code:failed', { what: `landmark ${model.id}` });
        }
      },
    );
    return done;
  }

  /**
   * The day of the world moved: the seasonal models whose season changed are built again (`swapIn`); nothing
   * else is touched.
   * @param {number} day
   */
  setDay(day) {
    this.day = day;
    for (const m of this.seasonal) {
      const k = seasonKey(m.seasons, day);
      if (k === m.season) continue;
      m.season = k;
      if (this.studioId) continue; // the studio builds what it shows itself
      for (const lod of LODS) {
        const lv = m.levels[lod];
        if (!lv) continue;
        if (lv.state === 'ready') this.swapIn(m, lod);
        else if (lv.state === 'loading') {
          // still on its way for the old season: ask again
          lv.dispose(this.mats);
          m.levels[lod] = null;
          if (lod === 'far') this.request(m, 'far');
        }
      }
    }
  }

  /**
   * Build a level of a model again for its new season, or with files it lacked (`again`), beside the one it has; when
   * ready the new level takes the old one's place at once (shown if the old one was, no fade), so the model never
   * disappears.
   */
  swapIn(m, lod, again = null) {
    const lv = new Level(lod);
    lv.quality = this.quality;
    lv.season = m.season;
    if (m.pending[lod]) m.pending[lod].dispose(this.mats);
    m.pending[lod] = lv;
    return this.build(m, lod, lv, false, again).then(
      (res) => {
        if (lv.state !== 'loading' || m.pending[lod] !== lv) return;
        m.pending[lod] = null;
        const old = m.levels[lod];
        // freed meanwhile, or asked for again already for this season: nothing to replace
        if (!old || old.state !== 'ready' || (old.season === lv.season && lv.lacks.length >= old.lacks.length && !(old.noPhotos && !lv.noPhotos) && !(old.photo && lv.noPhotos))) {
          lv.dispose(this.mats);
          return;
        }
        this.attach(m, lv, res);
        // a fade still running ends at once
        if (m.leaving) {
          const b = m.levels[m.leaving];
          if (b) b.setVisible(false);
          m.leaving = null;
          const a = m.shown && m.levels[m.shown];
          if (a) {
            a.setFade(1, 0);
            a.setShadow(this.casts(m.shown));
          }
        }
        // the shadow proxy and the stand-in hold the old mid geometry: the next update makes them again
        if (lod === 'mid') {
          this.setProxy(m, false);
          this.setAlt(m, false);
        }
        m.levels[lod] = lv;
        if (m.shown === lod) {
          lv.setVisible(true);
          lv.setFade(1, 0);
          lv.setShadow(this.casts(lod));
        }
        old.dispose(this.mats);
      },
      (err) => {
        if (m.pending[lod] === lv) m.pending[lod] = null;
        if (lv.state !== 'loading') return;
        lv.dispose(this.mats);
        if (err && err.name === 'AbortError') return;
        this.failed++;
        console.warn(`[landmarks] ${m.id} ${lod} (built again):`, err && err.message ? err.message : err);
      },
    );
  }

  attach(model, lv, res) {
    this.builds++;
    this.buildMs += res.ms || 0;
    lv.ms = res.ms || 0;
    const meta = model.meta;
    const flood = meta.flood || {};
    const y0 = res.bounds ? res.bounds[1] : 0;
    const h = res.bounds ? res.bounds[4] - res.bounds[1] : model.height;
    lv.matOpts = { floodColor: flood.color, floodStrength: flood.strength, floodAxes: !!flood.axes, floodRows: flood.rows, floodFrom: flood.from, floodSides: flood.sides, y0, height: h, glazing: glazingOf(model.id, meta) };
    const near = lv.lod === 'near';
    if (res.main) {
      const geo = geometryOf(res.main);
      const mat = this.mats.forMesh(lv.matOpts);
      const mesh = new Mesh(geo, mat);
      mesh.name = `${model.id}:${lv.lod}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      if (near) {
        mesh.userData.lmView = model.view;
        mesh.onBeforeRender = nearBefore;
        mesh.onAfterRender = viewAfter;
      }
      lv.mesh = mesh;
      lv.tris = res.main.triangles;
      lv.bytes = geo.userData.bytes;
      model.object.add(mesh);
    }
    if (res.text && res.items && res.items.length && typeof document !== 'undefined') {
      const geo = geometryOf(res.text);
      const atlas = new TextAtlas(res.items, lv.lod);
      atlas.mapUvs(geo);
      atlas.update(this.ctx.env.time);
      const mat = this.mats.forMesh({ ...lv.matOpts, text: true, map: atlas.texture });
      const mesh = new Mesh(geo, mat);
      mesh.name = `${model.id}:${lv.lod}:text`;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      if (near) {
        mesh.userData.lmView = model.view;
        mesh.onBeforeRender = nearBefore;
        mesh.onAfterRender = viewAfter;
      }
      lv.text = mesh;
      lv.atlas = atlas;
      lv.tris += res.text.triangles;
      lv.bytes += geo.userData.bytes + atlas.bytes;
      model.object.add(mesh);
    }
    if (near) model.nearTris = lv.tris;
    if (res.photos && typeof res.photos.file === 'string') lv.photo = res.photos;
    // the panes of the ground floor (landmark/shopLight.js); the near level has those over the doors too
    if (res.panes && (near || !model.panes)) model.panes = res.panes;
    model.object.updateMatrixWorld(true);
    lv.state = 'ready';
    model.fails[lv.lod] = 0;
    if (lv.lod === 'far') model.updateCentre();
    if (res.collision && !this.studioId) this.registerCollision(model, res.collision);
  }

  registerCollision(model, col) {
    const tiles = this.ctx.world.tiles;
    if (!tiles || !tiles.query) return;
    if (!col.segGrid && !col.triGrid) return;
    tiles.query.addSolids(`lm:${model.id}`, model.frame.x, model.frame.z, col.segs, col.segGrid, col.tris.length ? col.tris : null, col.triGrid);
    model.colSegs = col.segs; // left out of its own occlusion test
    model.collision = { segs: col.segs.length / 6, tris: col.tris.length / 9 };
  }

  /** The level a model should show at distance `d` (null = none). */
  wanted(d, current) {
    if (this.studioId) return this.studioLod || 'near';
    const s = this.ctx.settings;
    const slack = current ? 1.1 : 1;
    if (d <= s.get('landmarks.detail') * (current === 'near' ? slack : 1)) return 'near';
    if (d <= s.get('landmarks.mid') * (current === 'mid' ? slack : 1)) return 'mid';
    if (d <= s.get('landmarks.far') * (current === 'far' ? slack : 1)) return 'far';
    return null;
  }

  /** Keep a built level at this distance? (wider than `wanted`, so that levels are not thrown away at once) */
  keep(lod, d, meta, midTo) {
    if (this.studioId) return true;
    if (lod === 'far') return true;
    const s = this.ctx.settings;
    // a model with distances of its own: its files stay in memory for a while, the geometry need not
    if (lod === 'near' && meta && meta.nearTo > 0) return d <= meta.nearTo * 4 + 40;
    if (lod === 'mid' && midTo > 0) return d <= Math.min(midTo * 3 + 40, s.get('landmarks.mid') * 1.2);
    if (lod === 'near') return d <= s.get('landmarks.detail') * 1.25 + 40;
    return d <= s.get('landmarks.mid') * 1.2;
  }

  /**
   * Where every model is on screen: distance to its bounding box and sphere, the sphere's radius in pixels (against the
   * camera's vertical field of view and the viewport height, capped by the projected bounding box: BOX_GAIN) and
   * whether it touches the view frustum.
   */
  measure() {
    const ctx = this.ctx;
    const cam = ctx.camera;
    cam.getWorldPosition(_cam); // also brings matrixWorldInverse up to date
    _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pv);
    const r = ctx.renderer;
    const h = r && typeof r.getSize === 'function' ? r.getSize(_size).y : 0;
    const halfH = (h > 0 ? h : 1080) / 2;
    const halfW = h > 0 ? _size.x / 2 : halfH * (cam.aspect || 16 / 9);
    this.mustPx = halfH * MUST_NEAR_SHARE;
    const k = halfH / Math.tan(((cam.fov || 70) * Math.PI) / 360);
    this.density = k / REF_K;
    // the view direction (the camera looks down its local -z)
    const e = cam.matrixWorld.elements;
    _fwd.set(-e[8], -e[9], -e[10]).normalize();
    const focus = ctx.world ? ctx.world.viewFocus : null;
    for (const m of this.models) {
      const dc = _cam.distanceTo(m.centre);
      const box = this.studioId ? null : m.box, M = m.object.matrixWorld.elements;
      m.sphereDistance = Math.max(0, dc - m.radius);
      m.distance = box ? boxDistance(box, M, _cam.x, _cam.y, _cam.z) : m.sphereDistance;
      m.centreDistance = dc;
      m.reach = m.meta.midTo > 0 ? dc : m.distance + m.radius;
      if (focus) {
        // the camera is on its way to a street (opening.js): the models there are wanted as if it had arrived
        const p = focus.position, s = Math.max(0, p.distanceTo(m.centre) - m.radius);
        m.sphereDistance = Math.min(m.sphereDistance, s);
        m.distance = Math.min(m.distance, box ? boxDistance(box, M, p.x, p.y, p.z) : s);
      }
      // the share of the sphere's depth that lies ahead of the camera: 1 in front, 0 behind; a big sphere round
      // the camera (the General Staff arc seen from the square) counts by its part ahead, not as the whole screen
      const depth = (m.centre.x - _cam.x) * _fwd.x + (m.centre.y - _cam.y) * _fwd.y + (m.centre.z - _cam.z) * _fwd.z;
      const ahead = Math.min(1, Math.max(0, (depth + m.radius) / (2 * m.radius)));
      m.px = (m.radius / Math.max(dc, m.radius, 1e-3)) * k * ahead;
      if (m.box && !this.studioId) {
        // a long model (General Staff, the Fortress, Smolny Institute) by what of its box is in view (BOX_GAIN)
        _mvp.multiplyMatrices(_pv, m.object.matrixWorld);
        m.boxPx = projectedBoxRadius(m.box, _mvp.elements, halfW, halfH, cam.near || 0.2);
        m.px = Math.min(m.px, m.boxPx * BOX_GAIN);
      }
      _sphere.center.copy(m.centre);
      _sphere.radius = m.radius;
      m.inView = _frustum.intersectsSphere(_sphere);
      _sphere.radius = m.radius + dc * (m.shown === 'near' ? VIEW_MARGIN_KEEP : VIEW_MARGIN_IN);
      m.nearView = m.inView || _frustum.intersectsSphere(_sphere);
    }
  }

  /**
   * The level every model asks for this frame. By distance first (`wanted`); then a model that would be near
   * has to be at least `landmarks.minSize` pixels on screen, and the near models in view share
   * `landmarks.budget`: ranked by their size on screen, the biggest first, each takes its near triangles from
   * the budget; from the first that does not fit on, they show their mid level. The biggest in view, and any
   * model at least `mustPx` on screen, is always near. A model out of view keeps the level it has (it is not
   * drawn, and it is ready when the view turns back) but is not made near, and does not count. Deterministic:
   * the order of `models` (sorted ids) breaks ties.
   */
  choose() {
    const s = this.ctx.settings;
    const minPx = s.get('landmarks.minSize');
    const budget = s.get('landmarks.budget') * 1000;
    const cands = this.cands;
    cands.length = 0;
    const nearScale = (this.density * REF_MIN_SIZE) / Math.max(minPx, 1);
    for (const m of this.models) {
      let base = this.wanted(m.distance, m.shown);
      // a statue is a silhouette long before a cathedral is
      if ((base === 'near' || base === 'mid') && !this.studioId) {
        const to = m.midTo * this.density * (m.shown === 'far' ? 1 : RANGE_KEEP);
        if (m.reach > to) base = 'far';
      }
      // a low, long thing (a railing) that names `meta.farTo` is not drawn at all beyond it: no call for a few pixels
      if (base === 'far' && m.meta.farTo > 0 && !this.studioId && m.reach > m.meta.farTo * this.density * (m.shown ? RANGE_KEEP : 1)) base = null;
      m.want = base;
      m.demoted = false;
      if (base !== 'near' || this.studioId) continue;
      const isNear = m.shown === 'near';
      if (!m.nearView) {
        // out of view: no change (it is not drawn, and it is ready when the view turns back), nothing new is built
        m.want = isNear ? 'near' : 'mid';
        continue;
      }
      if (m.px < minPx * (isNear ? MIN_SIZE_KEEP : 1) || (m.meta.nearTo > 0 && m.centreDistance > m.meta.nearTo * nearScale * (isNear ? RANGE_KEEP : 1))) {
        this.demote(m);
        continue;
      }
      if (m.occluded && m.px < this.mustPx) {
        // hidden behind houses: mid, without the hold of a demotion (back as soon as a line of sight is free)
        m.want = 'mid';
        m.demoted = true;
        continue;
      }
      m.rank = m.px * (m.inView ? 1 : RANK_MARGIN) * (isNear ? RANK_KEEP : 1);
      // insertion sort by rank, highest first (stable: equal ranks keep the order of the models)
      let i = cands.length;
      cands.push(m);
      while (i > 0 && cands[i - 1].rank < m.rank) {
        cands[i] = cands[i - 1];
        i--;
      }
      cands[i] = m;
    }
    // the biggest first; from the first that does not fit on, all are mid, so every model demoted is smaller on
    // screen than every one kept (one that misses only the headroom of a newcomer is skipped, not a stop)
    let sum = 0;
    let full = false;
    for (let i = 0; i < cands.length; i++) {
      const m = cands[i];
      const mid = m.levels.mid;
      const t = m.nearTris || (mid && mid.state === 'ready' ? mid.tris * NEAR_PER_MID : NEAR_GUESS);
      const isNear = m.shown === 'near';
      const room = isNear ? budget : budget * FIT_PROMOTE;
      // the biggest, and what fills the view, are always near; so is a statue the walker stands beside: of a pair (the lions
      // of a pier) the middle can lie behind him, and by its sphere it ranks under a palace across the square
      if (i === 0 || m.px >= this.mustPx || (m.meta.nearTo > 0 && m.sphereDistance <= 0 && m.boxPx >= minPx)) sum += t;
      else if (!isNear && this.time < m.holdUntil) this.demote(m); // just demoted: wait (takes nothing)
      else if (!full && sum + t <= room) sum += t;
      else {
        this.demote(m);
        if (sum + t > budget) full = true;
      }
    }
    this.nearBudgetUsed = sum;
  }

  /**
   * Which models are hidden behind houses (rule 4 of the header): one model a frame, the one tested longest ago among
   * those that are near by distance and in view, at most every OCC_EVERY_S; `boxHidden` against the collision solids
   * of the tile query store, the model's own walls left out. Hidden after OCC_HITS hidden answers in a row, seen
   * again at the first answer with a free line.
   */
  occlusion() {
    const store = this.ctx.world.tiles && this.ctx.world.tiles.query;
    const on = !!store && !this.studioId && !!this.ctx.settings.get('landmarks.occlusion');
    let pick = null;
    for (const m of this.models) {
      if (!on || !m.box || !m.nearView || m.sphereDistance <= 0 || this.wanted(m.distance, m.shown) !== 'near') {
        m.occluded = false;
        m.occHits = 0;
        continue;
      }
      if (this.time - m.occAt < OCC_EVERY_S) continue;
      if (!pick || m.occAt < pick.occAt) pick = m;
    }
    if (!pick) return;
    pick.occAt = this.time;
    if (boxHidden(store, pick.box, pick.object.matrixWorld.elements, _cam.x, _cam.y, _cam.z, pick.colSegs)) {
      pick.occHits++;
      pick.occluded = pick.occHits >= OCC_HITS;
    } else {
      pick.occHits = 0;
      pick.occluded = false;
    }
  }

  /** Forget what the occlusion tests found (after a teleport: everything counts as seen until tested again). */
  resetOcclusion() {
    for (const m of this.models) {
      m.occluded = false;
      m.occHits = 0;
      m.occAt = -Infinity;
    }
  }

  /** Show the mid level instead of the near one (size or budget); a model leaving near is held at mid a while. */
  demote(m) {
    m.want = 'mid';
    m.demoted = true;
    if (m.shown === 'near') m.holdUntil = this.time + PROMOTE_HOLD_S;
  }

  update(dt) {
    const ctx = this.ctx;
    this.mats.update();
    if (this.useProxy && (this.frame++ % 30 === 0)) this.shadowLayers();
    this.time += dt;
    if (ctx.env.dayOfYear !== this.day) this.setDay(ctx.env.dayOfYear);
    this.measure();
    this.occlusion();
    this.choose();
    const hours = ctx.env.time;
    let fading = false;
    for (const m of this.models) {
      const d = m.distance;
      const want = m.want;
      // ask for what is wanted (mid as a stand-in while near loads)
      if (want === 'near') {
        this.need(m, 'near');
        if (!this.studioId) this.need(m, 'mid');
      } else if (want === 'mid') this.need(m, 'mid');
      else if (want === 'far' && !m.levels.far) this.request(m, 'far');
      if (m.sculpts && want) {
        this.askAgain(m, want);
        if (want === 'near') this.askAgain(m, 'mid'); // its shadow now, and what a step back shows
      }
      // the best level that is ready
      let pick = null;
      if (want) {
        for (const lod of PREFER[want]) {
          const lv = m.levels[lod];
          if (lv && lv.state === 'ready' && lv.mesh) {
            pick = lod;
            break;
          }
        }
      }
      if (pick !== m.shown) this.switchTo(m, pick);
      // cross-fade
      if (m.leaving) {
        m.fadeT = Math.min(1, m.fadeT + dt / FADE_S);
        const a = m.levels[m.shown], b = m.levels[m.leaving];
        if (m.fadeT >= 1) {
          if (a) {
            a.setFade(1, 0);
            a.setShadow(this.casts(m.shown));
          }
          if (b) b.setVisible(false);
          m.leaving = null;
        } else {
          fading = true;
          if (a) a.setFade(m.fadeT, 1);
          if (b) b.setFade(m.fadeT, -1);
        }
      }
      // free what is far
      for (const lod of LODS) {
        const lv = m.levels[lod];
        if (!lv || lod === m.shown || lod === m.leaving) continue;
        // a failed level stays (as a marker, so it is not asked for again at once) until the camera has gone away
        if (!this.keep(lod, d, m.meta, m.midTo)) {
          if (m.pending[lod]) {
            m.pending[lod].dispose(this.mats);
            m.pending[lod] = null;
          }
          if (lod === 'mid') {
            this.setProxy(m, false);
            this.setAlt(m, false);
          }
          lv.dispose(this.mats);
          m.levels[lod] = null;
        }
      }
      // near on screen: the mid level throws its shadow, and stands in for it in the other views
      const midReady = !!(m.levels.mid && m.levels.mid.state === 'ready' && m.levels.mid.mesh);
      this.setProxy(m, this.useProxy && (m.shown === 'near' || m.leaving === 'near') && midReady);
      this.setAlt(m, m.shown === 'near' && midReady);
      // clocks
      const shown = m.shown && m.levels[m.shown];
      if (shown && shown.atlas) shown.atlas.update(hours);
    }
    this.updatePhotos(dt);
    if (!this.studioId) {
      this.pools.update(ctx.world.lampLight, this.models, this.mats.flood);
      this.fronts.update(ctx.world.lampLight, this.models, this.mats.flood, ctx.world);
      if (this.fronts.casting) fading = true;
      const lamps = ctx.env.lampsOn;
      _shopsNow.time = hours;
      _shopsNow.on = (lamps === undefined ? this.mats.flood : lamps) > 0.01;
      _shopsNow.win = this.mats.shared.uLmWin.value;
      _shopsNow.range = ctx.settings.get('signage.distance');
      this.shops.update(dt, ctx.world.lampLight, this.models, _cam, _shopsNow);
    }
    // screenshots wait for fades to end
    if (fading && this.fadeToken === null) this.fadeToken = ctx.engine.busy.begin('landmark fade');
    else if (!fading && this.fadeToken !== null) {
      ctx.engine.busy.end(this.fadeToken);
      this.fadeToken = null;
    }
  }

  /** Does a level on screen cast its own shadow? (not near when the mid level stands in for it) */
  casts(lod) {
    return !(lod === 'near' && this.useProxy);
  }

  /** Show or hide the shadow proxy of a model (the mid geometry on the shadow layer). */
  setProxy(m, on) {
    if (on && !m.proxy) {
      const mid = m.levels.mid;
      if (!mid || !mid.mesh) return;
      const p = new Mesh(mid.mesh.geometry, this.proxyMat);
      p.name = `${m.id}:shadow`;
      p.layers.set(SHADOW_LAYER);
      p.castShadow = true;
      p.receiveShadow = false;
      p.matrixAutoUpdate = false;
      m.object.add(p);
      p.updateMatrixWorld(true);
      m.proxy = p;
    } else if (!on && m.proxy) {
      m.proxy.removeFromParent();
      m.proxy = null; // the geometry belongs to the mid level
    }
  }

  /**
   * Show or hide the stand-in of a model: its mid geometry with a material of its own (the mid level's own one
   * may be faded out), drawn in every view but the main camera's, while the near meshes skip those views.
   */
  setAlt(m, on) {
    if (on && !m.alt) {
      const mid = m.levels.mid;
      if (!mid || !mid.mesh || !mid.matOpts) return;
      const a = new Mesh(mid.mesh.geometry, this.mats.forMesh(mid.matOpts));
      a.name = `${m.id}:other-views`;
      a.castShadow = false;
      a.receiveShadow = true;
      a.matrixAutoUpdate = false;
      a.userData.lmView = m.view;
      a.onBeforeRender = altBefore;
      a.onAfterRender = viewAfter;
      m.object.add(a);
      a.updateMatrixWorld(true);
      m.alt = a;
      m.view.alt = true;
    } else if (!on && m.alt) {
      m.view.alt = false;
      m.alt.removeFromParent();
      this.mats.release(m.alt.material);
      m.alt = null; // the geometry belongs to the mid level
    }
  }

  /** Give the shadow cameras of the sun and its cascades the proxy layer (cheap: a few top-level lights). */
  shadowLayers() {
    const ch = this.ctx.scene.children;
    for (let i = 0; i < ch.length; i++) {
      const l = ch[i];
      if (l.isDirectionalLight && l.castShadow && l.shadow) l.shadow.camera.layers.enable(SHADOW_LAYER);
    }
  }

  switchTo(m, lod) {
    const from = m.shown;
    // a fade still running: finish it at once
    if (m.leaving && m.levels[m.leaving]) m.levels[m.leaving].setVisible(false);
    m.leaving = null;
    const next = lod ? m.levels[lod] : null;
    const prev = from ? m.levels[from] : null;
    if (next) {
      next.setVisible(true);
      next.setShadow(this.casts(lod));
    }
    if (prev && next && !this.studioId) {
      m.leaving = from;
      m.fadeT = 0;
      next.setFade(0, 1);
      prev.setFade(0, -1);
      prev.setShadow(false);
    } else {
      if (prev) prev.setVisible(false);
      if (next) next.setFade(1, 0);
    }
    m.shown = lod;
  }

  /**
   * The quality setting changed: throw away the near and mid levels (they are asked for again at the new
   * quality); the far levels stay as they are. A model that showed near or mid shows its far level until then.
   */
  rebuild() {
    this.quality = QUALITY[this.ctx.settings.get('landmarks.quality')] || 1;
    for (const m of this.models) {
      m.nearTris = 0;
      if (m.leaving && m.levels[m.leaving]) m.levels[m.leaving].setVisible(false);
      m.leaving = null;
      this.setProxy(m, false);
      this.setAlt(m, false);
      for (const lod of ['near', 'mid']) {
        if (m.pending[lod]) {
          m.pending[lod].dispose(this.mats);
          m.pending[lod] = null;
        }
        if (!m.levels[lod]) continue;
        m.levels[lod].dispose(this.mats);
        m.levels[lod] = null;
      }
      if (m.shown !== 'far') {
        m.shown = null;
        if (m.levels.far && m.levels.far.state === 'ready') this.switchTo(m, 'far');
      }
    }
  }

  stats() {
    const out = {
      models: this.models.length,
      near: 0,
      mid: 0,
      far: 0,
      loading: 0,
      shownTriangles: 0,
      drawCalls: 0,
      viewTriangles: 0,
      viewDrawCalls: 0,
      shownNear: 0,
      nearView: 0,
      nearViewTriangles: 0,
      demoted: 0,
      occluded: 0,
      budget: this.ctx.settings.get('landmarks.budget') * 1000,
      mustPx: Math.round(this.mustPx),
      bytes: 0,
      builds: this.builds,
      buildMs: Math.round(this.buildMs),
      failed: this.failed,
      missing: 0,
      materials: this.mats.live,
      shadowProxies: 0,
      standIns: 0,
      photos: this.atlases.stats(),
    };
    for (const m of this.models) {
      if (m.demoted) out.demoted++;
      if (m.occluded) out.occluded++;
      if (m.shown === 'near') out.shownNear++;
      if (m.inView && m.shown === 'near' && m.levels.near && m.levels.near.state === 'ready') {
        out.nearView++;
        out.nearViewTriangles += m.levels.near.tris;
      }
      for (const lod of LODS) {
        const lv = m.levels[lod];
        if (!lv) continue;
        if (lv.state === 'loading') out.loading++;
        if (lv.state !== 'ready') continue;
        if (lv.missing) out.missing++;
        out[lod]++;
        out.bytes += lv.bytes;
        if (lod === m.shown || lod === m.leaving) {
          const calls = (lv.mesh ? 1 : 0) + (lv.text ? 1 : 0);
          out.shownTriangles += lv.tris;
          out.drawCalls += calls;
          if (m.inView) {
            out.viewTriangles += lv.tris;
            out.viewDrawCalls += calls;
          }
        }
        if (lod === 'mid' && m.proxy) out.shadowProxies++;
        if (lod === 'mid' && m.alt) out.standIns++;
      }
    }
    return out;
  }

  dispose() {
    for (const m of this.models) {
      this.setProxy(m, false);
      this.setAlt(m, false);
      for (const lod of LODS) if (m.levels[lod]) m.levels[lod].dispose(this.mats);
      for (const lod of LODS) if (m.pending[lod]) m.pending[lod].dispose(this.mats);
      if (this.ctx.world.tiles && this.ctx.world.tiles.query) this.ctx.world.tiles.query.removeSolids(`lm:${m.id}`);
    }
    this.pools.dispose();
    this.shops.dispose();
    this.fronts.dispose();
    this.store.dispose();
    for (const m of this.photoModels) m.photoEntry = null;
    this.atlases.dispose();
    for (const k of ['photoToken', 'photoFade']) {
      if (this[k] !== null) this.ctx.engine.busy.end(this[k]);
      this[k] = null;
    }
    this.root.removeFromParent();
    this.mats.dispose();
    this.proxyMat.dispose();
    if (typeof this.offTeleport === 'function') this.offTeleport();
    if (typeof this.offRelease === 'function') this.offRelease();
    if (this.fadeToken !== null) this.ctx.engine.busy.end(this.fadeToken);
    if (this.sculptToken !== null) this.ctx.engine.busy.end(this.sculptToken);
    this.sculptToken = null;
  }
}

/* ------------------------------------------------------------------------------------------- studio */

/**
 * The studio: neutral ground, a person for scale, and the picture sheet. Everything in the model's local frame
 * (the model stands at the world origin with local axes = world axes: +z = the front, south).
 */
class Studio {
  constructor(sys, model) {
    this.sys = sys;
    this.model = model;
    const ctx = sys.ctx;
    const y = model.frame.y;
    const ground = new Mesh(new CircleGeometry(600, 64), new MeshStandardMaterial({ color: 0x8c8a84, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = y - 0.002;
    ground.receiveShadow = true;
    const person = new Group();
    const pm = new MeshStandardMaterial({ color: 0x4a5a78, roughness: 0.8 });
    const body = new Mesh(new CylinderGeometry(0.2, 0.18, 1.45, 12), pm);
    body.position.y = 0.725;
    const head = new Mesh(new SphereGeometry(0.12, 12, 8), pm);
    head.position.y = 1.6;
    person.add(body, head);
    for (const o of [body, head]) o.castShadow = true;
    this.person = person;
    this.extra = new Group();
    this.extra.name = 'landmark-studio';
    this.extra.add(ground, person);
    ctx.scene.add(this.extra);
  }

  /** Place the person for scale in front of the model, at its right. */
  placePerson() {
    const b = this.bounds();
    this.person.position.set(b.max.x * 0.55 + 1, this.model.frame.y, b.max.z + 1.5);
  }

  bounds() {
    const lv = this.model.levels[this.model.shown || 'far'];
    const box = new Box3();
    if (lv && lv.mesh) box.copy(lv.mesh.geometry.boundingBox);
    else box.set(new Vector3(-10, 0, -10), new Vector3(10, 20, 10));
    return box.translate(new Vector3(0, this.model.frame.y, 0));
  }

  /** Show one level, solid. */
  async show(lod) {
    const sys = this.sys, m = this.model;
    sys.studioLod = lod;
    if (!m.levels[lod]) await sys.request(m, lod);
    else if (m.levels[lod].state === 'loading') {
      await new Promise((resolve) => {
        const t = setInterval(() => {
          if (!m.levels[lod] || m.levels[lod].state !== 'loading') {
            clearInterval(t);
            resolve();
          }
        }, 20);
      });
    }
    for (const l of LODS) if (m.levels[l] && l !== lod) m.levels[l].setVisible(false);
    const lv = m.levels[lod];
    if (!lv || !lv.mesh) throw new Error(`studio: level ${lod} of ${m.id} did not build`);
    m.shown = lod;
    m.leaving = null;
    lv.setVisible(true);
    lv.setFade(1, 0);
    lv.setShadow(sys.casts(lod));
    // as in the city: near throws the shadow of the mid level
    if (lod === 'near' && sys.useProxy) {
      if (!m.levels.mid) await sys.request(m, 'mid');
      if (m.levels.mid) m.levels.mid.setVisible(false);
      sys.setProxy(m, true);
    } else sys.setProxy(m, false);
    this.placePerson();
    return { lod, triangles: lv.tris, ms: Math.round(lv.ms), bytes: lv.bytes, drawCalls: (lv.mesh ? 1 : 0) + (lv.text ? 1 : 0) };
  }

  /**
   * Camera poses of the standard views, from the bounds of the level on screen.
   * @param {string[]} names front | three | side | back | air | detail | top
   */
  views(names) {
    const b = this.bounds();
    const c = b.getCenter(new Vector3()), size = b.getSize(new Vector3());
    const R = Math.max(2, 0.5 * Math.hypot(size.x, size.y, size.z));
    const fov = (this.sys.ctx.camera.fov * Math.PI) / 180;
    const dist = (R / Math.sin(fov / 2)) * 1.02;
    const at = (azDeg, elDeg, dst, target) => {
      const a = (azDeg * Math.PI) / 180, e = (elDeg * Math.PI) / 180;
      const t = target || c;
      return { pos: [t.x + Math.sin(a) * Math.cos(e) * dst, Math.max(this.model.frame.y + 1.6, t.y + Math.sin(e) * dst), t.z + Math.cos(a) * Math.cos(e) * dst], target: [t.x, t.y, t.z] };
    };
    const st = this.model.meta.studio || {};
    const out = [];
    for (const name of names) {
      let v;
      if (name === 'front') v = at(0, 4, dist);
      else if (name === 'three') v = at(38, 12, dist);
      else if (name === 'side') v = at(90, 4, dist);
      else if (name === 'back') v = at(180, 6, dist);
      else if (name === 'air') v = at(-35, 48, dist * 1.05);
      else if (name === 'top') v = at(0, 89, dist);
      else if (name === 'street') {
        // eye height, 1.5 heights away in front
        const d = Math.max(15, size.y * 1.1);
        v = { pos: [c.x + d * 0.25, this.model.frame.y + 1.7, b.max.z + d], target: [c.x, this.model.frame.y + size.y * 0.45, c.z] };
      } else if (name === 'detail') {
        const d = st.detail;
        if (Array.isArray(d) && d.length >= 4) {
          const az = d[4] || 20, el = d[5] || 8;
          v = at(az, el, d[3], new Vector3(d[0], this.model.frame.y + d[1], d[2]));
        } else v = at(25, 8, Math.max(4, R * 0.35), new Vector3(c.x, b.min.y + size.y * 0.25, c.z + size.z * 0.3));
      } else continue;
      v.name = name;
      out.push(v);
    }
    return out;
  }

  /**
   * Render views into one picture.
   * @param {Object} o
   * @param {string[]} [o.lods] levels, one row each (default ['near'])
   * @param {string[]} [o.views] view names (default front, three, side, air, detail)
   * @param {{name?: string, pos: number[], target: number[]}[]} [o.cams] extra views in local metres
   * @param {number} [o.time] hours
   * @param {number} [o.frames] frames rendered per view (shadows, exposure settle), default 3
   * @returns {Promise<{png: string, info: Object[]}>} a data URL and the numbers per level
   */
  async shoot(o = {}) {
    const ctx = this.sys.ctx;
    const engine = ctx.engine;
    const lods = o.lods && o.lods.length ? o.lods : ['near'];
    const names = o.views && o.views.length ? o.views : ['front', 'three', 'side', 'air', 'detail'];
    if (Number.isFinite(o.time)) ctx.env.setTime(o.time);
    const canvas = ctx.renderer.domElement;
    const W = canvas.width, H = canvas.height;
    const cols = Math.min(o.cols || 3, names.length + (o.cams ? o.cams.length : 0));
    const per = names.length + (o.cams ? o.cams.length : 0);
    const rows = Math.ceil(per / cols) * lods.length;
    const sheet = document.createElement('canvas');
    const LABEL = 22;
    sheet.width = W * cols;
    sheet.height = (H + LABEL) * rows;
    const g = sheet.getContext('2d');
    g.fillStyle = '#202020';
    g.fillRect(0, 0, sheet.width, sheet.height);
    const info = [];
    engine.stop();
    try {
      let row = 0;
      for (const lod of lods) {
        const num = await this.show(lod);
        info.push(num);
        const vs = this.views(names).concat((o.cams || []).map((c, i) => ({ name: c.name || `cam${i + 1}`, pos: c.pos, target: c.target })));
        for (let i = 0; i < vs.length; i++) {
          const v = vs[i];
          const cam = ctx.camera;
          cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
          cam.up.set(0, 1, 0);
          cam.lookAt(v.target[0], v.target[1], v.target[2]);
          cam.updateMatrixWorld();
          for (let f = 0; f < (o.frames || 3); f++) engine.step(1 / 60, true);
          const x = (i % cols) * W, y = (row + Math.floor(i / cols)) * (H + LABEL);
          g.drawImage(canvas, x, y + LABEL);
          g.fillStyle = '#e8e8e8';
          g.font = '15px sans-serif';
          g.fillText(`${this.model.id} · ${lod} · ${v.name} · ${num.triangles.toLocaleString('ru-RU')} тр. · ${num.drawCalls} выз. · ${num.ms} мс`, x + 8, y + 16);
        }
        row += Math.ceil(vs.length / cols);
      }
    } finally {
      engine.start();
    }
    return { png: sheet.toDataURL('image/png'), info };
  }
}

/**
 * Which season of a model a day falls in: the number of `seasons` days (sorted) it has reached, modulo their
 * count (the year wraps: the days before the first are the season after the last). -1 without a day.
 * @param {number[]|null} seasons @param {number} day 1..365
 */
export function seasonKey(seasons, day) {
  if (!seasons || !seasons.length || !Number.isFinite(day)) return -1;
  let k = 0;
  for (const s of seasons) if (day >= s) k++;
  return k % seasons.length;
}

/**
 * The start table of a city (landmark/startFormat.js), read in a worker.
 * @returns {Promise<Object[]|null>} its models; null when there is none (the development server), it cannot be had, or it was
 *   made for another origin or other ground levels: then every model is loaded
 */
async function startTable(ctx, constants) {
  const url = startFiles[ctx.city.id];
  if (!url) return null;
  try {
    const t = await ctx.workers.call('landmarkStart.read', { url: String(url) }, { priority: 3e6, timeout: 120000 });
    const a = t.constants, b = constants;
    if (a.origin.lat !== b.origin.lat || a.origin.lon !== b.origin.lon || a.curbHeight !== b.curbHeight || a.waterLevel !== b.waterLevel) throw new Error('made for another manifest');
    return t.models;
  } catch (err) {
    console.warn('[landmarks] the start table cannot be used, loading every model:', err && err.message ? err.message : err);
    return null;
  }
}

/* ------------------------------------------------------------------------------------------- system */

/** @type {Landmarks|null} */
let sys = null;

export default {
  id: 'landmarks',
  deps: [],
  after: ['tiles', 'sky', 'lighting'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    sys = new Landmarks(ctx);
    const raw = (ctx.params && ctx.params.raw) || {};
    const studioId = raw.lmstudio || null;
    sys.studioId = studioId;
    sys.studioLod = LODS.includes(raw.lmlod) ? raw.lmlod : 'near';
    const city = ctx.city;
    const entries = (!studioId && (await startTable(ctx, sys.constants))) || (await loadAll(city.id, { demo: !!studioId, only: studioId }));

    for (const e of entries) {
      let frame;
      try {
        frame = frameOf(e.meta, sys.constants);
      } catch (err) {
        console.warn(`[landmarks] ${e.id}: bad meta:`, err && err.message ? err.message : err);
        continue;
      }
      const model = new Model(e, frame, { studio: !!studioId, camera: ctx.camera });
      if (model.seasons) {
        model.season = seasonKey(model.seasons, sys.day);
        sys.seasonal.push(model);
      }
      sys.models.push(model);
    }
    // what the models replace and clear
    const replaced = new Set();
    const zones = [];
    const basins = []; // water the models open in the land (landmark/basin.js)
    const announce = async () => {
      replaced.clear();
      zones.length = basins.length = 0;
      if (studioId) return;
      for (const model of sys.models) {
        const meta = model.meta, frame = model.frame, side = model.sidecar;
        for (const id of meta.replaces || []) {
          replaced.add(id);
          if (side && Array.isArray(side.volumes)) for (const v of side.volumes) if (v.b === id) replaced.add(v.id);
        }
        basins.push(...basinsOf(meta, frame));
        for (const z of meta.clear || []) {
          // local centre (x, z) to planar
          const lx = z.x || 0, lz = z.z || 0;
          const X = frame.x + lx * frame.cos + lz * frame.sin, Z = frame.z - lx * frame.sin + lz * frame.cos;
          zones.push({ e: X, n: -Z, r: z.r || model.radius, props: z.props === undefined ? true : z.props, barriers: !!z.barriers, walls: !!z.walls });
        }
      }
      await ctx.workers.broadcast('landmark.setup', { replaced: [...replaced], zones: [...zones], basins: [...basins], tileSize: city.tileSize });
    };
    // Before the levels are built, not after: that takes longer than `initTimeout` on a slow machine, the tiles start
    // without this system then, and the chunks they load by that time would keep the buildings and the ground of the map.
    await announce();
    if (!studioId) {
      // the skyline level and the collision of every model, before the first frame; a model whose far level
      // fails is dropped and replaces nothing, so the generic building stays (no hole)
      await Promise.all(sys.models.map((m) => sys.request(m, 'far')));
      const all = sys.models.length;
      sys.models = sys.models.filter((m) => {
        const ok = m.levels.far && m.levels.far.state === 'ready' && m.levels.far.mesh;
        if (!ok) {
          console.warn(`[landmarks] ${m.id}: no far level, the generic building stays`);
          if (m.levels.far) m.levels.far.dispose(sys.mats);
          ctx.world.tiles && ctx.world.tiles.query && ctx.world.tiles.query.removeSolids(`lm:${m.id}`);
        }
        return ok;
      });
      if (sys.models.length < all) await announce();
    }

    sys.seasonal = sys.seasonal.filter((m) => sys.models.includes(m));
    sys.photoModels = sys.models.filter((m) => m.meta.photos);

    // where the pieces of the models stand (meta.anchors), world metres
    const anchors = [];
    for (const model of sys.models) {
      if (studioId) break;
      const frame = model.frame;
      for (const a of model.meta.anchors || []) {
        const [X, Z] = toWorld(frame, a.x || 0, a.z || 0);
        const yl = ((a.yaw || 0) * Math.PI) / 180;
        const fx = Math.sin(yl), fz = Math.cos(yl);
        const wx = fx * frame.cos + fz * frame.sin, wz = -fx * frame.sin + fz * frame.cos;
        anchors.push({ model: model.id, kind: a.kind || '', x: X, z: Z, yaw: Math.atan2(wx, -wz), w: a.w > 0 ? a.w : 1, d: a.d > 0 ? a.d : 1 });
      }
    }

    /** @type {LandmarksApi} */
    const api = {
      ids: sys.models.map((m) => m.id),
      replaced,
      zones,
      isReplaced: (id) => replaced.has(id),
      anchors: (kind) => (kind ? anchors.filter((a) => a.kind === kind) : anchors.slice()),
      get(id) {
        const m = sys && sys.models.find((x) => x.id === id);
        if (!m) return null;
        return { id: m.id, meta: m.meta, frame: m.frame, x: m.frame.x, z: m.frame.z, radius: m.radius, height: m.height, midTo: m.midTo, shown: m.shown, distance: m.distance, px: m.px, boxPx: m.boxPx, inView: m.inView, demoted: m.demoted, occluded: m.occluded, nearTris: m.nearTris, collision: m.collision };
      },
      /** Local `[x, z]` of a planar point in a model's frame. */
      toLocal(id, e, n) {
        const m = sys && sys.models.find((x) => x.id === id);
        return m ? toLocal(m.frame, e, n) : null;
      },
      stats: () => (sys ? sys.stats() : null),
      /** Whom the photo surfaces of this city are by: `{authors, licences}`, or null when it has none (asks for the index). */
      photoCredits: () => (sys && sys.photoModels.length ? sys.photoIndex.credits() : Promise.resolve(null)),
      studio: null,
      root: sys.root,
    };
    ctx.world.landmarks = api;
    if (anchors.length && ctx.events) ctx.events.emit('landmarks:anchors', { count: anchors.length });
    ctx.scene.add(sys.root);
    for (const m of sys.models) sys.root.add(m.object);

    if (studioId) {
      if (!sys.models.length) throw new Error(`landmarks: no model "${studioId}" (src/cities/${city.id}/landmarks/${studioId}.js or a demo)`);
      const st = new Studio(sys, sys.models[0]);
      api.studio = st;
      ctx.engine.busy.track(st.show(sys.studioLod).catch((err) => console.error('[landmarks] studio:', err)), 'landmark studio');
      return;
    }
    ctx.settings.onChange('landmarks.quality', () => sys && sys.rebuild());
    if (ctx.events) sys.offTeleport = ctx.events.on('player:teleport', () => sys && sys.resetOcclusion());
    if (ctx.events) sys.offRelease = ctx.events.on('release:changed', () => sys && (sys.outdated = true));
    ctx.settings.onChange('landmarks.shadowProxy', (v) => {
      if (!sys) return;
      sys.useProxy = !!v;
      for (const m of sys.models) {
        const lv = m.shown && m.levels[m.shown];
        if (lv && !m.leaving) lv.setShadow(sys.casts(m.shown));
        if (!v) sys.setProxy(m, false);
      }
    });
  },

  update(dt) {
    if (sys) sys.update(dt);
  },

  dispose() {
    if (sys) sys.dispose();
    sys = null;
  },
};
