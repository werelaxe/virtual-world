/**
 * A row of posed birds for looking at the models: `ctx.world.birds.lineup([...])`.
 * Not part of the simulation: the birds stay where they are put and only run their animation.
 */
import { LOOKS, SPECIES } from './species.js';
import { STRIDE } from './render.js';

/**
 * @typedef {Object} LineupItem
 * @property {number} look look id (`LOOK`)
 * @property {number} x @property {number} y @property {number} z feet (standing, afloat: the waterline) or body (flying)
 * @property {number} [yaw] compass heading, radians
 * @property {'stand'|'walk'|'peck'|'fly'|'glide'|'swim'|'sleep'} [pose]
 * @property {'full'|'far'|'sprite'} [lod]
 * @property {number} [pitch] @property {number} [roll] @property {number} [phase] @property {number} [scale]
 */

export class Lineup {
  constructor() {
    /** @type {LineupItem[]} */
    this.items = [];
    this._t = 0;
  }

  /** @param {LineupItem[]} items */
  set(items) {
    this.items = Array.isArray(items) ? items.slice() : [];
  }

  /**
   * Write the birds into the renderer's buckets.
   * @param {import('./render.js').BirdRenderer} r
   * @param {number} dt
   */
  write(r, dt) {
    this._t += dt;
    for (let k = 0; k < this.items.length; k++) {
      const it = this.items[k];
      const look = LOOKS[it.look] || LOOKS[0];
      const sp = SPECIES[look.sp];
      const pose = it.pose || 'stand';
      const flying = pose === 'fly' || pose === 'glide';
      let lod = it.lod || 'full';
      if (lod === 'full' && !look.family) lod = 'far';
      const b = lod === 'full' ? r.full[look.family] : lod === 'far' ? r.far : r.sprite;
      if (b.count >= b.cap) continue;
      const a = b.array;
      const o = b.count++ * STRIDE;
      const phase = it.phase !== undefined ? it.phase : (k * 0.37) % 1;
      const speed = pose === 'walk' ? (sp.walk[0] + sp.walk[1]) * 0.5 : 0;
      const stride = look.family ? r.full[look.family].model.gait.stride * look.scale : 0.1;
      a[o] = it.x;
      a[o + 1] = it.y;
      a[o + 2] = it.z;
      a[o + 3] = lod === 'full' ? look.scale * (it.scale || 1) : it.scale || 1;
      a[o + 4] = it.yaw || 0;
      a[o + 5] = it.pitch || 0;
      a[o + 6] = it.roll || 0;
      a[o + 7] = flying ? 0 : 1;
      a[o + 8] = phase;
      a[o + 9] = pose === 'fly' ? 1 : 0;
      a[o + 10] = speed > 0 ? ((this._t * speed) / stride + phase * 4) % 16 : 0;
      a[o + 11] = pose === 'peck' ? 1 : 0;
      a[o + 12] = lod === 'full' ? look.variant : it.look;
      a[o + 13] = sp.flapHz;
      a[o + 14] = pose === 'swim' ? 1 : 0;
      a[o + 15] = pose === 'sleep' ? 1 : 0;
      if (!flying && pose !== 'swim' && r.shadow.count < r.shadow.cap) {
        const s = r.shadow.array;
        const q = r.shadow.count++ * 8;
        s[q] = it.x;
        s[q + 1] = it.y;
        s[q + 2] = it.z;
        s[q + 3] = look.length * 0.42;
        s[q + 4] = 0.42;
        s[q + 5] = it.yaw || 0;
        s[q + 6] = 1.5;
        s[q + 7] = 0;
      }
    }
  }
}
