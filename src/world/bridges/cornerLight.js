/**
 * The light of the lanterns that stand at the corners of the bridges: the torchères and obelisks at the ends of the railings
 * (street.md 8.2). The railing kit draws them and their glass glows, but the lamp system knows only the columns along a
 * bridge, so the pavement under a burning lantern stayed black. Each corner is one source of `ctx.world.lampLight`, on the
 * scale of the lamp columns (leaf.js `HEADS`), and burns with the street lamps.
 */
import { POST } from '../embankments/rules.js';

/** Corner piece -> height of its lanterns over the deck, intensity (all its lanterns together), reach in metres [E]. */
export const LANTERNS = Object.freeze({
  [POST.TORCHERE]: Object.freeze([3.58, 93, 18]),
  // two lanterns, lower than those of a column and half as strong each
  [POST.OBELISK]: Object.freeze([2.6, 84, 16]),
  [POST.ROUND_OBELISK]: Object.freeze([4.25, 93, 18]),
});
const COLOR = 0xffd9a0;
const STEPS = 16;

export class CornerLight {
  constructor() {
    /** @type {Map<string, {x: number, y: number, z: number, I: number, R: number, h: object|null}[]>} */
    this.sets = new Map();
    this.light = null;
    this.step = 0;
  }

  /** @param {string} id @param {ArrayLike<number>} list `x, y, z` of the foot in the tile and the POST type @param {number} ox @param {number} oz */
  add(id, list, ox, oz) {
    const set = [];
    for (let k = 0; k + 3 < list.length; k += 4) {
      const l = LANTERNS[list[k + 3]];
      if (l) set.push({ x: list[k] + ox, y: list[k + 1] + l[0], z: list[k + 2] + oz, I: l[1], R: l[2], h: null });
    }
    if (!set.length) return;
    this.sets.set(id, set);
    for (const l of set) this._make(l);
  }

  remove(id) {
    for (const l of this.sets.get(id) || []) if (l.h) l.h.remove();
    this.sets.delete(id);
  }

  _make(l) {
    l.h = this.light ? this.light.addSource({ x: l.x, y: l.y, z: l.z, color: COLOR, radius: l.R, intensity: (l.I * this.step) / STEPS, raw: true }) : null;
  }

  /** Once a frame. @param {object|null} light `ctx.world.lampLight` @param {number} level the street lamps, 0..1 */
  update(light, level) {
    const step = Math.round(Math.max(0, Math.min(1, level || 0)) * STEPS);
    light = light || null;
    if (light !== this.light) {
      // the sources went with the lamp system
      this.light = light;
      this.step = step;
      for (const set of this.sets.values()) for (const l of set) this._make(l);
    } else if (step !== this.step) {
      this.step = step;
      for (const set of this.sets.values()) for (const l of set) if (l.h) l.h.update({ intensity: (l.I * step) / STEPS });
    }
  }

  dispose() {
    for (const id of [...this.sets.keys()]) this.remove(id);
  }
}
