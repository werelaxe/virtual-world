/**
 * Run a landmark model: `buildLandmark` loads the module, gives it the kit and the environment and packs what it
 * returns. Pure (no DOM): used by the worker task, by the unit tests and by tools.
 */
import { createKit } from './kit/index.js';
import { loadModule, loadSidecar } from './registry.js';
import { frameOf, outlineOf, toWorld, kitRing, toLocal } from './frame.js';
import { triangulate2, setModelGlass } from './kit/geo.js';
import { glazingOf } from './glazing.js';
import { shopPanes } from './shopLight.js';
import { buildItemGrid } from '../geom/grid.js';
import { openSculpt } from './sculptFormat.js';
import { readSculpt } from './sculptFiles.js';
import { setModelPhotos, modelPhotosDrawn } from './kit/photo.js';
import { readPhotoIndex } from './photoIndex.js';

let kit = null;

/**
 * What `build(k, env)` and `collision(c, env)` get as `env`.
 * @typedef {Object} BuildEnv
 * @property {'near'|'mid'|'far'} lod @property {number} quality tessellation factor (1 = the "high" preset)
 * @property {number} seed @property {Object} meta the model's own meta
 * @property {import('./frame.js').Frame} frame
 * @property {(osmId?: number) => import('./frame.js').Outline|null} outline the footprint of an OSM building
 *   (default: the first id of `meta.replaces`) in local metres; null when the id is not in the outline file
 * @property {number} curbHeight @property {number} waterLevel
 * @property {boolean} studio true when built for a studio picture
 * @property {number} [dayOfYear] the day of the world (1..365) the build is for, when the caller knows it. A model
 *   that draws something by the season lists the days its look changes on in `meta.seasons`, so that the
 *   landmark system builds it again when the day crosses one (src/world/landmarks.js `setDay`)
 * @property {(name: string) => {level: string, mesh: Object}|null} [sculpt] the baked mesh of a sculpted statue the
 *   model asked for with its `sculpts` export; null when its file cannot be had (use `drawSculpt`, sculpt.js)
 * @property {Object|null} [photos] the model's entry of `photos/index.json` when its `meta.photos` is set and the index
 *   could be had (`g.photo(id)` reads it by itself, kit/photo.js)
 */

/** The collision recorder handed to `collision(c, env)`. Local metres; `y` relative to the model's ground. */
export class Solids {
  /** @param {import('./frame.js').Frame} frame */
  constructor(frame) {
    this.frame = frame;
    this.segs = [];
    this.tris = [];
  }

  /** A wall from `a` to `b` (`[x, z]`) that blocks from the side of the normal `(-dz, dx)`: list it left to right as seen from outside. */
  wall(a, b, y0, y1) {
    const f = this.frame;
    const p = toWorld(f, a[0], a[1]), q = toWorld(f, b[0], b[1]);
    this.segs.push(p[0] - f.x, p[1] - f.z, q[0] - f.x, q[1] - f.z, f.y + y0, f.y + y1);
    return this;
  }

  /** Walls round a ring (`[[x, z], ...]`, any winding): blocks from outside. `inside: true` blocks from inside instead. */
  ring(pts, y0, y1, opts) {
    let r = kitRing(pts);
    if (opts && opts.inside) r = r.slice().reverse();
    for (let i = 0; i < r.length; i++) this.wall(r[i], r[(i + 1) % r.length], y0, y1);
    return this;
  }

  /** A walkable flat surface: polygon `[[x, z], ...]` at height `y` (with optional holes). */
  floor(pts, y, holes) {
    const f = this.frame;
    const t = triangulate2(pts, holes);
    for (let i = 0; i < t.tris.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const p = t.pts[t.tris[i + k]];
        const w = toWorld(f, p[0], p[1]);
        this.tris.push(w[0] - f.x, f.y + y, w[1] - f.z);
      }
    }
    return this;
  }

  /** A walkable sloping quad through four points `[x, y, z]` (a ramp, a flight of steps taken as a ramp). */
  ramp(a, b, c, d) {
    const f = this.frame;
    for (const p of [a, b, c, a, c, d]) {
      const w = toWorld(f, p[0], p[2]);
      this.tris.push(w[0] - f.x, f.y + p[1], w[1] - f.z);
    }
    return this;
  }

  /** A solid box: walls round it from `y0` (not `y`, as in the drawing kit) to `y1` or `y0 + h` and a walkable top. `deg` turns it about its centre. */
  box(o) {
    const hw = o.w / 2, hd = o.d / 2;
    const c = Math.cos(((o.deg || 0) * Math.PI) / 180), s = Math.sin(((o.deg || 0) * Math.PI) / 180);
    const P = (x, z) => [(o.x || 0) + x * c + z * s, (o.z || 0) - x * s + z * c];
    const pts = [P(-hw, hd), P(hw, hd), P(hw, -hd), P(-hw, -hd)];
    const y0 = o.y0 || 0, y1 = o.y1 === undefined ? y0 + (o.h || 1) : o.y1;
    this.ring(pts, y0, y1);
    if (o.top !== false) this.floor(pts, y1);
    return this;
  }

  /** A solid cylinder (walls as a polygon of `n` sides, walkable top). */
  cylinder(o) {
    const n = o.n || 12, pts = [];
    for (let i = 0; i < n; i++) pts.push([(o.x || 0) + o.r * Math.sin((i / n) * 2 * Math.PI), (o.z || 0) + o.r * Math.cos((i / n) * 2 * Math.PI)]);
    const y0 = o.y0 || 0, y1 = o.y1 === undefined ? y0 + (o.h || 1) : o.y1;
    this.ring(pts, y0, y1);
    if (o.top !== false) this.floor(pts, y1);
    return this;
  }

  /**
   * A stepped platform you can walk up: `n` steps of `rise` x `run` round a rectangle `w` x `d` (the lowest
   * step) centred on `x, z`, turned by `deg`. Each step is a walkable slab, low enough to climb.
   */
  steps(o) {
    const n = o.n || 3, rise = o.rise || 0.16, run = o.run || 0.32;
    for (let k = 0; k < n; k++) {
      this.box({ x: o.x, z: o.z, deg: o.deg, w: o.w - 2 * run * k, d: o.d - 2 * run * k, y0: (o.y || 0) + k * rise, y1: (o.y || 0) + (k + 1) * rise });
    }
    return this;
  }
}

function defaultCollision(c, env) {
  // the generic rule of the city for the volumes the model replaces: walls of the outline, walkable roof
  const ids = env.meta.replaces || [];
  for (const id of ids) {
    const o = env.outline(id);
    if (!o) continue;
    const vols = o.parts.length && env.meta.collideParts !== false ? o.parts : [o];
    for (const v of vols) {
      if (!(v.h > 0.6)) continue;
      c.ring(v.ring, v.mh || 0, v.h);
      for (const h of v.holes) c.ring(h, v.mh || 0, v.h, { inside: true });
      c.floor(v.ring, v.h, v.holes);
    }
  }
}

/**
 * The baked meshes a level needs (`sculpts(q)` of the model module, see sculpt.js), read before the model is built.
 * A file is taken from `given` (key -> bytes, or null when the caller could not get it), else read here. Whatever goes
 * wrong with one is only noted in `missing`; another level of the same statue in `given` then stands in for it.
 * @returns {Promise<{of: (name: string) => Object|null, missing: {key: string, why: string, damaged: boolean}[]}>}
 */
async function loadSculpts(mod, q, given = {}, read = readSculpt) {
  const got = new Map(), missing = [];
  const files = typeof mod.sculpts === 'function' ? mod.sculpts(q) || [] : [];
  await Promise.all(
    files.map(async (f) => {
      let bytes = null;
      try {
        bytes = f.key in given ? given[f.key] : await read(f.url);
        if (!bytes) throw new Error('not here');
        got.set(f.name, { level: f.level, mesh: await openSculpt(bytes) });
      } catch (err) {
        missing.push({ key: f.key, why: err && err.message ? err.message : String(err), damaged: !!bytes });
        for (const key in given) {
          if (got.has(f.name) || key === f.key || !given[key] || key.slice(0, key.lastIndexOf('.')) !== f.name) continue;
          const mesh = await openSculpt(given[key]).catch(() => null);
          if (mesh) got.set(f.name, { level: key.slice(f.name.length + 1), mesh });
        }
      }
    }),
  );
  return { of: (name) => got.get(name) || null, missing };
}

/**
 * Build one level of one landmark.
 * @param {{city: string, id: string, lod: 'near'|'mid'|'far', quality?: number, constants?: Object, collision?: boolean, studio?: boolean, dayOfYear?: number, sculpts?: Object<string, Uint8Array|null>, photos?: Object|null, module?: Object, sidecar?: Object, read?: Function}} args
 *   `sculpts`: files of sculpted statues the caller has fetched (`loadSculpts`); `photos`: the model's entry of the
 *   photo index, or null for none (the landmark system passes it; left out, the index is read here, which only Node
 *   can do: tests and the start table); `module` / `sidecar` bypass the registry and `read` the reader of the files (tests)
 * @returns {Promise<Object>} `{ id, lod, main, text, items, bounds, tris, ms, missing, photos?, panes?, collision? }`; `main` and `text`
 *   are MeshData (or null), `missing` lists the files of sculpted statues it had to do without,
 *   `panes` (near and mid) the windows and doors that light the pavement (shopLight.js), `collision` is
 *   `{ segs, tris, segGrid, triGrid }` (Float32Arrays relative to the anchor in world axes, y absolute, and their item
 *   grids) ready for `tiles.query.addSolids`
 */
export async function buildLandmark(args) {
  const t0 = performance.now();
  const mod = args.module || (await loadModule(args.city, args.id));
  if (!mod) throw new Error(`landmark "${args.id}": no such model`);
  const sidecar = args.sidecar !== undefined ? args.sidecar : await loadSidecar(args.city, args.id);
  if (!kit) kit = createKit();
  const meta = mod.meta;
  const constants = args.constants || {};
  const frame = frameOf(meta, constants);
  const env = {
    lod: args.lod || 'near',
    quality: args.quality > 0 ? args.quality : 1,
    seed: hashId(args.id),
    meta,
    frame,
    outline: (osmId) => outlineOf(frame, sidecar, osmId === undefined ? (meta.replaces || [])[0] : osmId),
    curbHeight: Number.isFinite(constants.curbHeight) ? constants.curbHeight : 0.15,
    waterLevel: Number.isFinite(constants.waterLevel) ? constants.waterLevel : -2.6,
    studio: !!args.studio,
  };
  if (Number.isFinite(args.dayOfYear)) env.dayOfYear = args.dayOfYear;
  const sculpts = await loadSculpts(mod, { lod: env.lod, quality: env.quality, dayOfYear: env.dayOfYear }, args.sculpts, args.read);
  env.sculpt = sculpts.of;
  const glazing = glazingOf(args.id, meta);
  setModelGlass(glazing.use);
  env.photos = !meta.photos || args.lod === 'far' ? null : args.photos !== undefined ? args.photos : ((await readPhotoIndex(args.city)) || { landmarks: {} }).landmarks[typeof meta.photos === 'string' ? meta.photos : args.id] || null;
  setModelPhotos(env.photos);
  const g = mod.build(kit, env);
  if (!g || typeof g.finish !== 'function') throw new Error(`landmark "${args.id}": build() must return the Geo it drew into`);
  if (g.stack.length) console.warn(`[landmarks] ${args.id}: ${g.stack.length} push() without pop()`);
  const main = g.finish();
  const text = g.texts ? g.texts.finish() : null;
  const out = {
    id: args.id,
    lod: env.lod,
    main,
    text,
    items: text ? g.items : [],
    bounds: main ? main.bounds : [0, 0, 0, 0, 0, 0],
    tris: g.tris,
    ms: 0,
    missing: sculpts.missing,
  };
  // the atlas the main thread has to fetch for this level (photos.js); the far level has no panels
  if (main && env.photos && modelPhotosDrawn() > 0 && typeof env.photos.file === 'string') out.photos = { file: env.photos.file, size: env.photos.size, panels: modelPhotosDrawn() };
  setModelPhotos(null);
  if (main && env.lod !== 'far') out.panes = shopPanes(main, frame, glazing);
  if (args.collision) {
    const c = new Solids(frame);
    c.osm = () => defaultCollision(c, env);
    if (typeof mod.collision === 'function') mod.collision(c, env);
    else defaultCollision(c, env);
    const segs = new Float32Array(c.segs), tris = new Float32Array(c.tris);
    out.collision = {
      segs,
      tris,
      segGrid: buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8),
      triGrid: buildItemGrid(tris, tris.length / 9, 9, 0, 2, 3, 3, 8),
    };
  }
  out.ms = performance.now() - t0;
  return out;
}

function hashId(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) || 1;
}

export { toLocal };
