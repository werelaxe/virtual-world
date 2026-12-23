/**
 * The light the floodlights of a statue throw on the ground round it: a warm pool on the grass, the gravel and the foot
 * of the hedge, so that a lit marble stands in its light and does not glow by itself.
 *
 * A model asks for it with `meta.flood.pool = { radius, intensity }` (metres; the scale of `lampLight.addSource`): every
 * place of `meta.anchors` gets one point source of the colour of the floodlight. An anchor of another make (a lamp on
 * a wall over a court) has its own `pool: { y, radius, intensity }`, `y` its height. The sources follow the floodlights
 * (`level`, LandmarkMaterials.flood), exist only while the model is on screen within `RANGE` and it is dark, and go with
 * the lamp system when that is made again (`ctx.world.lampLight` changes).
 */
import { toWorld } from './frame.js';

/** Metres from the camera beyond which a pool is not lit: a few pixels of the ground. */
export const POOL_RANGE = 140;
/** Steps of the light while the lamps come on: a source is touched only when the step changes. */
const STEPS = 16;
/** Height of the lamps over the ground, metres. */
const LAMP_Y = 0.35;

export class FloodPools {
  constructor() {
    /** @type {Map<object, {handles: object[], own: object[], step: number}>} model -> its sources */
    this.lit = new Map();
    this.light = null;
  }

  /** World points of the pools of a model, `[x, y, z]`. */
  static points(model) {
    const f = model.frame;
    return (model.meta.anchors || []).map((a) => {
      const [x, z] = toWorld(f, a.x || 0, a.z || 0);
      return [x, (f.y || 0) + ((a.pool && a.pool.y) || LAMP_Y), z];
    });
  }

  /**
   * Once a frame.
   * @param {object|null} light `ctx.world.lampLight`
   * @param {object[]} models the models of the system
   * @param {number} level how far the floodlights are on, 0..1
   */
  update(light, models, level) {
    light = light || null;
    if (light !== this.light) {
      this.lit.clear(); // the sources went with the lamp system
      this.light = light;
    }
    const step = light ? Math.round(Math.max(0, Math.min(1, level || 0)) * STEPS) : 0;
    if (!step && !this.lit.size) return;
    for (const m of models) {
      const pool = m.meta.flood && m.meta.flood.pool;
      if (!pool) continue;
      let set = this.lit.get(m);
      if (!step || !m.shown || m.distance - (m.radius || 0) > POOL_RANGE) {
        if (set) this.drop(m);
        continue;
      }
      if (!set) {
        const color = parseInt((m.meta.flood.color || '#FFE2B8').slice(1), 16);
        const own = (m.meta.anchors || []).map((a) => ({ ...pool, ...a.pool }));
        set = { step: -1, own, handles: FloodPools.points(m).map(([x, y, z], i) => light.addSource({ x, y, z, color, radius: own[i].radius, intensity: 0 })) };
        this.lit.set(m, set);
      }
      if (set.step !== step) {
        for (let i = 0; i < set.handles.length; i++) set.handles[i].update({ intensity: (set.own[i].intensity * step) / STEPS });
        set.step = step;
      }
    }
  }

  /** Take the pools of a model away. */
  drop(m) {
    const set = this.lit.get(m);
    if (!set) return;
    for (const h of set.handles) h.remove();
    this.lit.delete(m);
  }

  dispose() {
    for (const m of [...this.lit.keys()]) this.drop(m);
    this.light = null;
  }

  /** Number of sources now. */
  get count() {
    let n = 0;
    for (const s of this.lit.values()) n += s.handles.length;
    return n;
  }
}
