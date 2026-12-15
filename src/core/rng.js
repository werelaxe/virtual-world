/**
 * Deterministic randomness: integer hashes and seeded generators.
 *
 * Anything that affects what the city looks like must be seeded from stable ids (OSM id, tile key, index)
 * through `seedFrom(...)` / `rng(...)`, never from `Math.random()`. No dependencies; safe in workers.
 *
 * ```js
 * const r = rng('facade', building.id);      // same building -> same stream, on every machine
 * const colour = r.pick(palette);
 * const jitter = hashFloat(tileKey, index);  // one-shot value in [0, 1)
 * ```
 */

/**
 * Well-mixed 32-bit integer hash (lowbias32).
 * @param {number} x any number; only its low 32 bits are used
 * @returns {number} uint32
 */
export function hash32(x) {
  x = (x + 0x9e3779b9) | 0; // so that 0 does not hash to 0
  x ^= x >>> 16;
  x = Math.imul(x, 0x21f0aaad);
  x ^= x >>> 15;
  x = Math.imul(x, 0x735a2d97);
  x ^= x >>> 15;
  return x >>> 0;
}

/**
 * Mix a new value into a running hash.
 * @param {number} h running hash (uint32)
 * @param {number} x uint32 value
 * @returns {number} uint32
 */
export function hashCombine(h, x) {
  return hash32((h ^ (x + 0x9e3779b9 + (h << 6) + (h >>> 2))) >>> 0);
}

/**
 * FNV-1a hash of a string.
 * @param {string} str
 * @param {number} [seed]
 * @returns {number} uint32
 */
export function hashString(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const _f64 = new Float64Array(1);
const _u32 = new Uint32Array(_f64.buffer);

/**
 * Build a 32-bit seed from any mix of stable ids. Accepts integers of any size (OSM ids above 2^32 and
 * negative relation ids included), floats, strings, booleans; `null`/`undefined` count as 0.
 * The order of the arguments matters: `seedFrom(1, 2) !== seedFrom(2, 1)`.
 * @param {...(number|string|boolean|null|undefined)} ids
 * @returns {number} uint32
 */
export function seedFrom(...ids) {
  let h = 0x9e3779b9;
  for (let k = 0; k < ids.length; k++) {
    const v = ids[k];
    if (typeof v === 'string') {
      h = hashCombine(h, hashString(v));
    } else if (typeof v === 'number') {
      if (Number.isInteger(v) && v >= -2147483648 && v <= 4294967295) {
        h = hashCombine(h, v >>> 0);
      } else {
        _f64[0] = v;
        h = hashCombine(hashCombine(h, _u32[0]), _u32[1]);
      }
    } else if (typeof v === 'bigint') {
      h = hashCombine(h, hashString(v.toString()));
    } else {
      h = hashCombine(h, v ? 1 : 0);
    }
  }
  return h >>> 0;
}

/**
 * One-shot deterministic float in [0, 1) from stable ids.
 * @param {...(number|string|boolean|null|undefined)} ids
 */
export function hashFloat(...ids) {
  return seedFrom(...ids) / 4294967296;
}

/**
 * The mulberry32 generator as a bare function.
 * @param {number} seed uint32
 * @returns {() => number} floats in [0, 1)
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded random stream with convenience methods. */
export class Rng {
  /** @param {number} seed uint32 (use `seedFrom`) */
  constructor(seed) {
    this.seed = seed >>> 0;
    this._a = this.seed;
    this._spare = null;
  }

  /** Next float in [0, 1). */
  next() {
    this._a = (this._a + 0x6d2b79f5) | 0;
    let t = Math.imul(this._a ^ (this._a >>> 15), 1 | this._a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Float in [lo, hi). */
  range(lo, hi) {
    return lo + (hi - lo) * this.next();
  }

  /** Integer in [lo, hi], both inclusive. */
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** True with probability p. */
  chance(p) {
    return this.next() < p;
  }

  /** -1 or 1. */
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }

  /**
   * Random element of an array (undefined for an empty one).
   * @template T @param {ArrayLike<T>} arr @returns {T}
   */
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /**
   * Index chosen with the given non-negative weights.
   * @param {ArrayLike<number>} weights
   * @returns {number} index, or -1 when all weights are zero
   */
  weighted(weights) {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i];
    if (!(total > 0)) return -1;
    let x = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x < 0) return i;
    }
    return weights.length - 1;
  }

  /** Normally distributed value (Box-Muller). */
  gauss(mean = 0, sd = 1) {
    if (this._spare !== null) {
      const s = this._spare;
      this._spare = null;
      return mean + sd * s;
    }
    let u = 0;
    while (u === 0) u = this.next();
    const v = this.next();
    const m = Math.sqrt(-2 * Math.log(u));
    this._spare = m * Math.sin(2 * Math.PI * v);
    return mean + sd * m * Math.cos(2 * Math.PI * v);
  }

  /**
   * Fisher-Yates shuffle in place.
   * @template T @param {T[]} arr @returns {T[]}
   */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  /**
   * Independent child stream that does not disturb this one: the same ids always give the same child.
   * @param {...(number|string)} ids
   * @returns {Rng}
   */
  fork(...ids) {
    return new Rng(seedFrom(this.seed, ...ids));
  }
}

/**
 * Seeded stream from stable ids: `rng('trees', tileKey)`.
 * @param {...(number|string|boolean|null|undefined)} ids
 * @returns {Rng}
 */
export function rng(...ids) {
  return new Rng(seedFrom(...ids));
}
