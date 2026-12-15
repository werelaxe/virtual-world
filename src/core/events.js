/**
 * Minimal event bus (`ctx.events`).
 *
 * Event names used by the core:
 * - `settings:changed`  `{ key, value, previous }`
 * - `settings:preset`   `{ preset }`
 * - `player:teleport`   `{ x, y, z, yaw, pitch, mode, snap }` after the player was moved discontinuously
 * - `player:mode`       `{ mode, previous }` walk / fly
 * - `engine:resize`     `{ width, height, pixelRatio }` drawing-buffer size changed
 * - `engine:ready`      `{}` systems initialised and first frame rendered
 * - `system:error`      `{ id, phase, error, disabled }` a system threw (phase: import | init | update | dispose)
 * - `system:ready`      `{ id, late }` a system finished its init (`late`: after the init timeout had passed)
 * - `system:late`       `{ id }` the init of a system ran out of time; the others start without it
 * - `input:lock`        `{ locked }` pointer lock gained or lost
 * - `env:time`          `{ time }` the clock was set discontinuously (not emitted for normal flow)
 * Systems add their own (`tile:loaded`, `tile:unloaded`, ...) and document them next to the code that emits.
 */
export class Events {
  constructor() {
    /** @type {Map<string, Function[]>} */
    this._map = new Map();
  }

  /**
   * Subscribe. Use type `'*'` to receive every event as `(payload, type)`.
   * @param {string} type
   * @param {(payload: any, type: string) => void} fn
   * @returns {() => void} unsubscribe
   */
  on(type, fn) {
    let list = this._map.get(type);
    if (!list) {
      list = [];
      this._map.set(type, list);
    }
    list.push(fn);
    return () => this.off(type, fn);
  }

  /**
   * Subscribe for one event only.
   * @param {string} type
   * @param {(payload: any, type: string) => void} fn
   * @returns {() => void} unsubscribe
   */
  once(type, fn) {
    const off = this.on(type, (payload, t) => {
      off();
      fn(payload, t);
    });
    return off;
  }

  /**
   * @param {string} type
   * @param {Function} fn the function that was passed to `on`
   */
  off(type, fn) {
    const list = this._map.get(type);
    if (!list) return;
    const k = list.indexOf(fn);
    if (k >= 0) {
      // Copy on write so that an emit in progress keeps iterating its own snapshot.
      const next = list.slice();
      next.splice(k, 1);
      if (next.length) this._map.set(type, next);
      else this._map.delete(type);
    }
  }

  /**
   * Call every listener of `type`. A listener that throws is reported and does not stop the others.
   * @param {string} type
   * @param {any} [payload]
   * @returns {number} how many listeners were called
   */
  emit(type, payload) {
    let count = 0;
    const list = this._map.get(type);
    if (list) count += this._call(list, type, payload);
    if (type !== '*') {
      const all = this._map.get('*');
      if (all) count += this._call(all, type, payload);
    }
    return count;
  }

  /** @private */
  _call(list, type, payload) {
    // `on` pushes into the live array, so freeze the length; `off` replaces the array (copy on write).
    const n = list.length;
    for (let i = 0; i < n; i++) {
      try {
        list[i](payload, type);
      } catch (err) {
        console.error(`[events] listener of "${type}" threw`, err);
      }
    }
    return n;
  }

  /** Number of listeners of a type. */
  count(type) {
    const list = this._map.get(type);
    return list ? list.length : 0;
  }

  /** Remove every listener (or every listener of one type). */
  clear(type) {
    if (type === undefined) this._map.clear();
    else this._map.delete(type);
  }
}
