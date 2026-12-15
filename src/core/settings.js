/**
 * Settings registry (`ctx.settings`).
 *
 * Every system declares its own settings with `define`; the menu is generated from the definitions, so a
 * setting needs a Russian label and category. A value is resolved as
 * `user override -> value of the active quality preset -> default`.
 *
 * ```js
 * ctx.settings.define({
 *   key: 'trees.distance', label: 'Дальность деревьев', category: 'Графика',
 *   type: 'range', min: 100, max: 2000, step: 50, unit: 'м',
 *   default: 600, presets: { low: 250, medium: 400, high: 600, ultra: 1200 },
 * });
 * const d = ctx.settings.get('trees.distance');
 * ctx.settings.onChange('trees.distance', (value) => rebuild(value));
 * ```
 */

/** Names of the quality presets, weakest first. */
export const PRESETS = Object.freeze(['low', 'medium', 'high', 'ultra']);

/** Russian labels of the presets (for the menu). */
export const PRESET_LABELS = Object.freeze({ low: 'Низкое', medium: 'Среднее', high: 'Высокое', ultra: 'Ультра' });

/**
 * @typedef {Object} SettingDef
 * @property {string} key unique id, `"<system>.<name>"`
 * @property {string} label Russian label shown in the menu
 * @property {string} [category] Russian category title (default `'Прочее'`)
 * @property {'bool'|'range'|'select'} type
 * @property {number} [min] range only
 * @property {number} [max] range only
 * @property {number} [step] range only; values are snapped to it
 * @property {{value: any, label: string}[]} [options] select only
 * @property {any} default
 * @property {{low?: any, medium?: any, high?: any, ultra?: any}} [presets] value per quality preset
 * @property {string} [description] Russian hint
 * @property {string} [unit] Russian unit suffix, for example `'м'`
 * @property {boolean} [restart] true when the value only takes effect after a page reload
 * @property {boolean} [hidden] true to keep it out of the menu
 * @property {(value: any, previous: any) => void} [onChange] shortcut for `settings.onChange(key, fn)`
 */

export class Settings {
  /**
   * @param {Object} [opts]
   * @param {import('./events.js').Events} [opts.events] bus for `settings:changed` / `settings:preset`
   * @param {Storage|null} [opts.storage] defaults to `localStorage` when it is usable
   * @param {string} [opts.storageKey]
   * @param {boolean} [opts.persist] false: never read or write storage (used by `?shot=1`)
   * @param {string} [opts.preset] initial preset when nothing is stored (default `'high'`)
   */
  constructor(opts = {}) {
    this._events = opts.events || null;
    this._storageKey = opts.storageKey || 'vw.settings.v1';
    this._persist = opts.persist !== false;
    this._storage = null;
    if (this._persist) {
      try {
        this._storage = opts.storage !== undefined ? opts.storage : globalThis.localStorage || null;
      } catch {
        this._storage = null; // storage can throw in private mode or sandboxed frames
      }
    }
    /** @type {Map<string, SettingDef>} */
    this._defs = new Map();
    /** @type {Map<string, any>} user overrides, including ones for settings that are not defined yet */
    this._overrides = new Map();
    /** @type {Map<string, Function[]>} */
    this._listeners = new Map();
    /** Overrides stored before a preset switch for keys that were not defined at that moment. */
    this._stale = new Set();
    this._preset = PRESETS.includes(opts.preset) ? opts.preset : 'high';
    this._load();
  }

  /** Active quality preset: `'low' | 'medium' | 'high' | 'ultra'`. */
  get preset() {
    return this._preset;
  }

  /** True when the user changed at least one preset-controlled setting by hand. */
  get custom() {
    for (const [key, def] of this._defs) {
      if (def.presets && this._overrides.has(key)) return true;
    }
    return false;
  }

  /**
   * Declare a setting. Defining the same key twice replaces the definition (hot reload friendly).
   * A stored user override is validated against the definition and kept when valid.
   * @param {SettingDef} def
   * @returns {any} the current value
   */
  define(def) {
    if (!def || typeof def.key !== 'string') throw new Error('settings.define: key is required');
    if (def.type !== 'bool' && def.type !== 'range' && def.type !== 'select') {
      throw new Error(`settings.define(${def.key}): unknown type "${def.type}"`);
    }
    if (def.type === 'select' && !(Array.isArray(def.options) && def.options.length)) {
      throw new Error(`settings.define(${def.key}): select needs options`);
    }
    const d = { category: 'Прочее', ...def };
    this._defs.set(d.key, d);
    if (this._stale.delete(d.key) && d.presets) this._overrides.delete(d.key);
    if (this._overrides.has(d.key)) {
      const v = this._coerce(d, this._overrides.get(d.key));
      if (v === undefined) this._overrides.delete(d.key);
      else this._overrides.set(d.key, v);
    }
    if (typeof d.onChange === 'function') this.onChange(d.key, d.onChange);
    return this.get(d.key);
  }

  /** @param {string} key @returns {boolean} */
  has(key) {
    return this._defs.has(key);
  }

  /**
   * Current value. Returns `undefined` for a key that is not defined (yet).
   * @param {string} key
   */
  get(key) {
    const def = this._defs.get(key);
    if (!def) return undefined;
    if (this._overrides.has(key)) return this._overrides.get(key);
    return this._base(def);
  }

  /**
   * Set a user override. The value is validated: numbers are clamped and snapped, unknown select values and
   * NaN are ignored. Listeners are called only when the value really changes.
   * @param {string} key
   * @param {any} value
   * @param {{persist?: boolean}} [opts] `persist: false` changes the value for this session only
   * @returns {any} the value now in effect
   */
  set(key, value, opts) {
    const def = this._defs.get(key);
    if (!def) {
      // Not defined yet: remember it, `define` validates it later.
      this._overrides.set(key, value);
      this._stale.delete(key);
      if (!opts || opts.persist !== false) this._save();
      return value;
    }
    const v = this._coerce(def, value);
    if (v === undefined) return this.get(key);
    const previous = this.get(key);
    if (v === this._base(def)) this._overrides.delete(key);
    else this._overrides.set(key, v);
    if (!opts || opts.persist !== false) this._save();
    if (v !== previous) this._notify(key, v, previous);
    return v;
  }

  /**
   * Drop the user override of one key, or of every key.
   * @param {string} [key]
   */
  reset(key) {
    const keys = key === undefined ? [...this._overrides.keys()] : [key];
    for (const k of keys) {
      const previous = this.get(k);
      this._overrides.delete(k);
      const value = this.get(k);
      if (value !== previous) this._notify(k, value, previous);
    }
    this._save();
  }

  /** @param {string} key @returns {boolean} true when the user overrides the preset/default value */
  isOverridden(key) {
    return this._overrides.has(key);
  }

  /**
   * Switch the quality preset. User overrides of preset-controlled settings are dropped, so the preset really
   * applies; settings without preset values (sensitivity, volume, ...) keep their overrides.
   * @param {string} name `'low' | 'medium' | 'high' | 'ultra'`
   * @param {{persist?: boolean}} [opts]
   * @returns {boolean} false when the name is unknown
   */
  applyPreset(name, opts) {
    if (!PRESETS.includes(name)) return false;
    const before = new Map();
    for (const [key, def] of this._defs) {
      if (def.presets) before.set(key, this.get(key));
    }
    this._preset = name;
    for (const key of before.keys()) this._overrides.delete(key);
    // Overrides of settings that are not defined yet may be preset-controlled too: decide in `define`.
    for (const key of this._overrides.keys()) {
      if (!this._defs.has(key)) this._stale.add(key);
    }
    if (!opts || opts.persist !== false) this._save();
    for (const [key, previous] of before) {
      const value = this.get(key);
      if (value !== previous) this._notify(key, value, previous);
    }
    if (this._events) this._events.emit('settings:preset', { preset: name });
    return true;
  }

  /**
   * Subscribe to changes of one key, or of every key with `'*'`.
   * @param {string} key
   * @param {(value: any, previous: any, key: string) => void} fn
   * @returns {() => void} unsubscribe
   */
  onChange(key, fn) {
    let list = this._listeners.get(key);
    if (!list) {
      list = [];
      this._listeners.set(key, list);
    }
    list.push(fn);
    return () => {
      const l = this._listeners.get(key);
      if (!l) return;
      const k = l.indexOf(fn);
      if (k >= 0) l.splice(k, 1);
    };
  }

  /**
   * Definitions in the order they were declared.
   * @returns {SettingDef[]}
   */
  list() {
    return [...this._defs.values()];
  }

  /**
   * Visible definitions grouped by category, in order of first appearance (for the menu).
   * @returns {{category: string, items: SettingDef[]}[]}
   */
  categories() {
    const groups = new Map();
    for (const def of this._defs.values()) {
      if (def.hidden) continue;
      if (!groups.has(def.category)) groups.set(def.category, []);
      groups.get(def.category).push(def);
    }
    return [...groups].map(([category, items]) => ({ category, items }));
  }

  /* ------------------------------------------------------------------------------------------ private */

  /** Preset or default value of a definition. */
  _base(def) {
    if (def.presets && def.presets[this._preset] !== undefined) return def.presets[this._preset];
    return def.default;
  }

  /** Validate a value against a definition; `undefined` means "reject". */
  _coerce(def, value) {
    if (def.type === 'bool') {
      if (typeof value === 'string') return value === 'true' || value === '1';
      return !!value;
    }
    if (def.type === 'range') {
      let v = typeof value === 'number' ? value : parseFloat(value);
      if (!Number.isFinite(v)) return undefined;
      if (def.step > 0) {
        const base = def.min !== undefined ? def.min : 0;
        v = base + Math.round((v - base) / def.step) * def.step;
        v = parseFloat(v.toFixed(6));
      }
      if (def.min !== undefined && v < def.min) v = def.min;
      if (def.max !== undefined && v > def.max) v = def.max;
      return v;
    }
    for (const o of def.options) {
      if (o.value === value || String(o.value) === String(value)) return o.value;
    }
    return undefined;
  }

  _notify(key, value, previous) {
    const call = (list) => {
      if (!list) return;
      for (const fn of list.slice()) {
        try {
          fn(value, previous, key);
        } catch (err) {
          console.error(`[settings] listener of "${key}" threw`, err);
        }
      }
    };
    call(this._listeners.get(key));
    call(this._listeners.get('*'));
    if (this._events) this._events.emit('settings:changed', { key, value, previous });
  }

  _load() {
    if (!this._storage) return;
    try {
      const raw = this._storage.getItem(this._storageKey);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && PRESETS.includes(data.preset)) this._preset = data.preset;
      if (data && data.values && typeof data.values === 'object') {
        for (const key of Object.keys(data.values)) this._overrides.set(key, data.values[key]);
      }
    } catch {
      // Corrupt or unavailable storage: start from defaults.
    }
  }

  _save() {
    if (!this._storage) return;
    try {
      const values = {};
      for (const [key, value] of this._overrides) values[key] = value;
      this._storage.setItem(this._storageKey, JSON.stringify({ preset: this._preset, values }));
    } catch {
      // Quota exceeded or storage disabled: settings simply do not persist.
    }
  }
}
