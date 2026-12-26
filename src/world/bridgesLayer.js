/**
 * Bridges (system `bridges`): registers the `bridges` tile layer and exposes `ctx.world.bridges`.
 *
 * Per tile a worker (src/world/bridges/build.js, task `waterfront.bridges`) builds the decks with footways,
 * kerbs and roadway, the sides with their cornice, stone vaults or steel arches underneath, granite piers with
 * cutwaters and abutments, and the lists of railing bays, posts, lamp columns, obelisks and sculpture pedestals,
 * which are drawn through the shared railing set (src/world/embankments/railings.js, group `bridge`). How each
 * bridge is dressed comes from src/world/bridges/types.js (named bridges of street.md 8.3, then rules by the
 * water under it). The walking surface stays the deck of the ground (src/world/geom/terrain.js): the drawn deck
 * follows the same profile (src/world/bridges.js).
 *
 * The spans are laid out from the shore field of the water system (sampled beside the deck), so every tile of a
 * long bridge agrees on them; without the water system the tile's own water polygons are used.
 *
 * ```js
 * const b = ctx.world.bridges;
 * b.get(112);                    // {id, n, water, type, struct, L, hw: [left, right], runs, spans, piers, draw, leaves, ax}
 * b.anchors('horse-tamer');      // [{bridge, name, kind, x, y, z, yaw, along, across}] world metres, loaded tiles
 * ctx.events.on('bridges:anchors', () => {...});   // the set of anchors changed
 * b.opening(112);                // 0..1 how far the draw span is up now (life.md 10.4 timetable)
 * b.closed('Дворцовый мост');     // true from 5 min before the leaves start to rise until they are down again
 * b.leafAngle;                   // radians of a fully raised leaf, about (each bridge its own: schedule.js `raisedAngle`)
 * b.draw;                        // the leaves at run time (bridges/leaves.js), or null
 * ctx.events.on('bridges:draw', ({ name, phase }) => {...});   // warning | rising | open | lowering | down
 * ```
 * The drawbridges follow the timetable of life.md 10.4 by `ctx.env.time` / `dayOfYear` (bridges/schedule.js).
 * The lifting part of each deck is not in the tile mesh: it is a leaf of its own (bridges/draw.js for the
 * geometry, bridges/leaf.js for the mesh, bridges/leaves.js for everything at run time: turning, what rides on
 * the leaf, ground and collision, barriers, lights).
 */
import { Mesh, Group } from 'three';
import { geometryFromMeshData } from './meshdata.js';
import { getRailings } from './embankments/railings.js';
import { stoneBatches, midStoneObject, disposeMidStone } from './embankments/midBatch.js';
import { drawOpening, drawClosed, LEAF_ANGLE } from './bridges/schedule.js';
import { DrawBridges } from './bridges/leaves.js';
import { CornerLight } from './bridges/cornerLight.js';

/** Metres of shore field sent around a tile: enough for the far end of the longest bridge. */
const FIELD_MARGIN = 700;

const KEY = Array.from('"bridges":[', (c) => c.charCodeAt(0));

/** Whether the tile JSON has a non-empty `bridges` list (without parsing it). */
function hasBridges(bytes) {
  const n = bytes.length - KEY.length - 1;
  outer: for (let i = 0; i < n; i++) {
    if (bytes[i] !== 34) continue;
    for (let k = 1; k < KEY.length; k++) if (bytes[i + k] !== KEY[k]) continue outer;
    return bytes[i + KEY.length] !== 93; // ']'
  }
  return false;
}

/** Channel 0 of the shore field around a tile. */
function cropField(field, e0, n0, T) {
  if (!field) return null;
  const px = field.pixel;
  const x0 = Math.max(0, Math.floor((e0 - FIELD_MARGIN - field.minE) / px));
  const x1 = Math.min(field.width, Math.ceil((e0 + T + FIELD_MARGIN - field.minE) / px));
  const y0 = Math.max(0, Math.floor((field.maxN - (n0 + T + FIELD_MARGIN)) / px));
  const y1 = Math.min(field.height, Math.ceil((field.maxN - (n0 - FIELD_MARGIN)) / px));
  if (x1 <= x0 || y1 <= y0) return null;
  const w = x1 - x0;
  const h = y1 - y0;
  const data = new Uint8Array(w * h);
  const src = field.data;
  for (let y = 0; y < h; y++) {
    const row = ((y0 + y) * field.width + x0) * 2;
    for (let x = 0; x < w; x++) data[y * w + x] = src[row + x * 2];
  }
  return { data, width: w, height: h, minE: field.minE + x0 * px, maxN: field.maxN - y0 * px, pixel: px };
}

function defineSettings(settings) {
  settings.define({
    key: 'bridges.railingDistance',
    label: 'Дальность ограждений мостов',
    description: 'До этого расстояния видны решётки, фонари, обелиски и постаменты мостов',
    category: 'Вода',
    type: 'range',
    min: 80,
    max: 1000,
    step: 20,
    unit: 'м',
    default: 400,
    presets: { low: 160, medium: 260, high: 400, ultra: 600 },
  });
  settings.define({
    key: 'bridges.detailDistance',
    label: 'Дальность кованых решёток мостов',
    description: 'Ближе этого расстояния решётки мостов рисуются настоящей геометрией, дальше — плоским узором',
    category: 'Вода',
    type: 'range',
    min: 10,
    max: 150,
    step: 5,
    unit: 'м',
    default: 50,
    presets: { low: 20, medium: 35, high: 50, ultra: 80 },
  });
}

/** `ctx.world.bridges`. */
class BridgesApi {
  constructor(events, env) {
    this._events = events;
    this._env = env;
    /** Raised angle of the leaves when fully open, radians (`raisedAngle(name)` of schedule.js for one bridge). */
    this.leafAngle = LEAF_ANGLE;
    /** @type {Map<number, Object>} */
    this._info = new Map();
    /** @type {Map<string, Object[]>} anchors per built tile object */
    this._anchors = new Map();
    /** The leaves at run time, or null when they could not be set up. @type {DrawBridges|null} */
    this.draw = null;
  }

  /** What is known about a bridge (from any loaded tile of it), or null. */
  get(id) {
    return this._info.get(id) || null;
  }

  /**
   * How far the draw span of a bridge is raised now, 0..1 (0 for bridges that do not open).
   * @param {number|string} idOrName bridge id or `BridgePiece.n`
   */
  opening(idOrName) {
    const name = typeof idOrName === 'string' ? idOrName : (this._info.get(idOrName) || {}).n;
    return drawOpening(name, this._env.time, this._env.dayOfYear);
  }

  /**
   * Whether road and foot traffic may not enter the draw span of a bridge now: from 5 min before the leaves start
   * to rise until they are fully down (false for bridges that do not open).
   * @param {number|string} idOrName bridge id or `BridgePiece.n`
   */
  closed(idOrName) {
    const name = typeof idOrName === 'string' ? idOrName : (this._info.get(idOrName) || {}).n;
    return drawClosed(name, this._env.time, this._env.dayOfYear);
  }

  /** All bridges seen in loaded tiles. */
  list() {
    return [...this._info.values()];
  }

  /**
   * Sculpture anchors on the pedestals of loaded bridges, world metres: `y` is the top of the pedestal, `yaw`
   * the direction along the bridge axis away from its middle (radians, 0 = north, clockwise), `along` /
   * `across` the size of the pedestal top.
   * @param {string} [kind] 'horse-tamer' | 'sphinx' | 'griffin' | 'lion'
   */
  anchors(kind) {
    const seen = new Set();
    const out = [];
    for (const list of this._anchors.values()) {
      for (const a of list) {
        if (kind && a.kind !== kind) continue;
        const k = `${a.bridge}:${Math.round(a.x)}:${Math.round(a.z)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(a);
      }
    }
    return out;
  }

  _add(id, list, infos) {
    for (const b of infos) if (!this._info.has(b.id)) this._info.set(b.id, b);
    if (list.length) {
      this._anchors.set(id, list);
      this._events.emit('bridges:anchors', { added: list.length });
    }
  }

  _remove(id) {
    if (this._anchors.delete(id)) this._events.emit('bridges:anchors', { removed: true });
  }
}

let state = null;

export default {
  id: 'bridges',
  deps: ['tiles'],
  after: ['water'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const tiles = ctx.world.tiles;
    if (!tiles) throw new Error('the bridges system needs the tiles system');
    defineSettings(ctx.settings);
    const railings = await getRailings(ctx);
    const city = ctx.city;
    const T = city.tileSize;
    const api = new BridgesApi(ctx.events, ctx.env);
    ctx.world.bridges = api;
    const offs = [];
    const corners = new CornerLight();
    let serial = 0;

    const applyDistances = () => {
      const d = railings.distances.bridge;
      d.cards = ctx.settings.get('bridges.railingDistance');
      d.posts = d.cards * 1.25;
      d.detail = Math.min(d.cards, ctx.settings.get('bridges.detailDistance'));
      railings.refresh();
    };
    applyDistances();
    offs.push(ctx.settings.onChange('bridges.railingDistance', applyDistances));
    offs.push(ctx.settings.onChange('bridges.detailDistance', applyDistances));

    offs.push(
      tiles.registerLayer({
        id: 'bridges',
        lods: ['near', 'mid'],
        async build(tile, lod, env) {
          if (!tile.bytes || !hasBridges(tile.bytes)) return null;
          const water = ctx.world.water;
          let field = null;
          if (water && water.fieldReady) {
            try {
              field = cropField(await water.fieldReady, tile.i * T, tile.j * T, T);
            } catch {
              field = null;
            }
          }
          if (env.signal && env.signal.aborted) return null;
          const bytes = tile.bytes.slice();
          const transfer = [bytes.buffer];
          if (field) transfer.push(field.data.buffer);
          const res = await ctx.workers.call(
            'waterfront.bridges',
            { bytes, lod, i: tile.i, j: tile.j, tileSize: T, curbHeight: city.curbHeight, waterLevel: city.waterLevel, field },
            { transfer, priority: env.priority, signal: env.signal },
          );
          if (!res || (!res.mesh && !res.bays.length && !res.posts.length)) return null;
          let obj;
          if (res.mesh && lod === 'mid') {
            // the mid ring: drawn in batches, not one call per tile (embankments/midBatch.js)
            obj = midStoneObject(stoneBatches(ctx, railings.stone, true), geometryFromMeshData(res.mesh, { aEmb: 3 }), tile.origin, { name: 'bridges', castShadow: true });
          } else if (res.mesh) {
            obj = new Mesh(geometryFromMeshData(res.mesh, { aEmb: 3 }), railings.stone);
            obj.castShadow = true;
            obj.receiveShadow = true;
          } else obj = new Group();
          obj.name = 'bridges';
          obj.matrixAutoUpdate = false;
          obj.userData.stats = res.stats;
          const id = `b:${tile.key}:${lod}:${++serial}`;
          obj.userData.sourceId = id;
          const ox = tile.origin.x;
          const oz = tile.origin.z;
          const anchors = res.anchors.map((a) => ({ ...a, x: a.x + ox, z: a.z + oz }));
          api._add(id, anchors, res.bridges);
          if (lod === 'near') {
            railings.setSource(id, { ox, oz, bays: res.bays, posts: res.posts, group: 'bridge' });
            corners.add(id, res.lanterns || [], ox, oz);
            if (res.segGrid) tiles.query.addSolids(id, ox, oz, res.segs, res.segGrid, null, null);
          }
          return obj;
        },
        dispose(object) {
          const id = object.userData.sourceId;
          if (id) {
            railings.removeSource(id);
            corners.remove(id);
            tiles.query.removeSolids(id);
            api._remove(id);
          }
          if (object.userData.midStone) disposeMidStone(object, stoneBatches(ctx, railings.stone, true));
          if (object.geometry) object.geometry.dispose();
        },
      }),
    );
    // the leaves of the drawbridges: on their own, a failure here leaves the bridges standing (with a gap)
    let draw = null;
    try {
      draw = new DrawBridges(ctx, railings);
      api.draw = draw;
    } catch (err) {
      console.warn('[bridges] drawbridges disabled:', err);
    }
    state = { railings, offs, ctx, draw, corners };
  },

  update(dt) {
    if (!state) return;
    if (state.draw) state.draw.update(dt);
    state.railings.update();
    state.corners.update(state.ctx.world.lampLight, state.ctx.env.lampsOn);
  },

  dispose() {
    if (!state) return;
    if (state.draw) state.draw.dispose();
    state.corners.dispose();
    for (const off of state.offs) off();
    if (state.ctx.world.bridges) delete state.ctx.world.bridges;
    state = null;
  },
};
