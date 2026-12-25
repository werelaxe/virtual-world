/**
 * What the player has seen and walked: the places visited on foot and the pavements passed, kept in `localStorage`.
 * No DOM and no three.js: `src/ui/walks.js` feeds it, the map draws it, `tests/walks.test.js` runs it on the baked graph.
 *
 * A pavement is remembered in pieces of about 25 m of a walk lane of `nav.walk`. The number of an edge changes with every
 * bake, so a piece is known by its middle, rounded to a metre: five characters each, 100 km of pavements take 20 kB.
 * After a bake that moved a pavement a little, `pieceNear` still finds it.
 */
import { storage } from './dom.js';

/** Length of a piece, metres (the lane is cut into equal parts close to it). */
const PIECE = 25;
/** How far from the walking line one may be, over its half width, and still walk on that pavement, metres. */
const BESIDE = 1;
/** A piece found again after a bake: its line is at most this far from the remembered middle, metres. */
const MOVED = 3;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const HALF = 16384; // coordinates of -16 .. +16 km fit 15 bits

/** Middle of a piece -> five characters. */
export function packPoint(x, z) {
  let v = (Math.round(x) + HALF) * 32768 + (Math.round(z) + HALF);
  let s = '';
  for (let k = 0; k < 5; k++) {
    s = ABC[v % 64] + s;
    v = Math.floor(v / 64);
  }
  return s;
}

/** Five characters -> `{x, z}`, or null when they are not a point. */
export function unpackPoint(s) {
  if (typeof s !== 'string' || s.length !== 5) return null;
  let v = 0;
  for (const c of s) {
    const d = ABC.indexOf(c);
    if (d < 0) return null;
    v = v * 64 + d;
  }
  return { x: Math.floor(v / 32768) - HALF, z: (v % 32768) - HALF };
}

export class WalkMemory {
  /** @param {{store?: {get: Function, set: Function}, key?: string}} [opts] */
  constructor(opts = {}) {
    this.store = opts.store || storage;
    this.key = opts.key || 'vw.memory';
    /** Ids of the places visited. @type {Set<string>} */
    this.places = new Set();
    /** Pieces of pavement walked (`packPoint` of their middles). @type {Set<string>} */
    this.pieces = new Set();
    /** Length of those pieces, metres: a pavement walked twice counts once. */
    this.metres = 0;
    /** Bumped by every change; `cleared` counts how often everything was forgotten. */
    this.version = 0;
    this.cleared = 0;
    this.dirty = false;
    this._hit = null;
    this._at = null;
    this._lane = -1;
    this._part = -1;
    this.load();
  }

  load() {
    const d = this.store.get(this.key, null);
    if (!d || typeof d !== 'object' || d.v !== 1) return;
    if (Array.isArray(d.places)) for (const id of d.places) if (typeof id === 'string') this.places.add(id);
    if (typeof d.ways === 'string') {
      for (let k = 0; k + 5 <= d.ways.length; k += 5) {
        const s = d.ways.slice(k, k + 5);
        if (unpackPoint(s)) this.pieces.add(s);
      }
    }
    if (this.pieces.size > 0 && Number.isFinite(d.metres) && d.metres > 0) this.metres = d.metres;
    this.version++;
  }

  /** Write it down, when something is new. */
  save() {
    if (!this.dirty) return;
    this.dirty = false;
    this.store.set(this.key, { v: 1, places: [...this.places], metres: Math.round(this.metres), ways: [...this.pieces].join('') });
  }

  /** Forget everything, in the storage too. */
  clear() {
    this.places.clear();
    this.pieces.clear();
    this.metres = 0;
    this._lane = -1;
    this.cleared++;
    this.version++;
    this.dirty = true;
    this.save();
  }

  /** @param {string} id place @returns {boolean} true when it is a new one */
  visit(id) {
    if (!id || this.places.has(id)) return false;
    this.places.add(id);
    this.version++;
    this.dirty = true;
    return true;
  }

  /**
   * The piece of pavement at a point.
   * @param {Object} nav `ctx.world.nav`
   * @param {number} x @param {number} z @param {number} [reach] metres from the walking line; by default the pavement's width
   * @returns {{wd: number, part: number, from: number, to: number, key: string}|null} the lane walked a -> b and the
   *   metres along it; the object is reused by the next call
   */
  pieceNear(nav, x, z, reach = 0) {
    const walk = nav && !nav.empty && nav.walk;
    if (!walk) return null;
    if (!this._hit) {
      this._hit = nav.createWalkHit();
      this._at = nav.createSample();
      this._piece = { wd: -1, part: -1, from: 0, to: 0, key: '' };
    }
    const hit = this._hit;
    const wd = walk.nearest(x, z, reach || 5, hit);
    if (wd < 0 || (!reach && hit.dist > walk.halfWidth(wd) + BESIDE)) return null;
    const len = walk.length(wd);
    const n = Math.max(1, Math.round(len / PIECE));
    const part = Math.max(0, Math.min(n - 1, Math.floor((hit.s / len) * n)));
    const p = this._piece;
    if (p.wd !== wd || p.part !== part || !p.key) {
      p.wd = wd;
      p.part = part;
      p.from = (len * part) / n;
      p.to = (len * (part + 1)) / n;
      walk.sample(wd, (p.from + p.to) / 2, 0, this._at, 0);
      p.key = packPoint(this._at.x, this._at.z);
    }
    return p;
  }

  /**
   * The player walks here. A piece counts from the second look on, so that crossing a pavement does not.
   * @returns {Object|null} the piece (as `pieceNear`) when it is new
   */
  walk(nav, x, z) {
    const p = this.pieceNear(nav, x, z);
    if (!p) {
      this._lane = -1;
      return null;
    }
    const again = this._lane === p.wd;
    this._lane = p.wd;
    if (!again || this.pieces.has(p.key)) return null;
    this.pieces.add(p.key);
    this.metres += p.to - p.from;
    this.version++;
    this.dirty = true;
    return p;
  }

  /** Line of a piece into a path (`moveTo`/`lineTo`: a Path2D or a canvas context), world x and z. */
  tracePiece(nav, p, path) {
    const n = Math.max(1, Math.ceil((p.to - p.from) / 5));
    for (let k = 0; k <= n; k++) {
      nav.walk.sample(p.wd, p.from + ((p.to - p.from) * k) / n, 0, this._at, 0);
      if (k === 0) path.moveTo(this._at.x, this._at.z);
      else path.lineTo(this._at.x, this._at.z);
    }
  }

  /** Every remembered piece into a path. @returns {number} how many were found on the graph */
  traceAll(nav, path) {
    let found = 0;
    for (const key of this.pieces) {
      const c = unpackPoint(key);
      const p = c && this.pieceNear(nav, c.x, c.z, MOVED);
      if (!p) continue;
      this.tracePiece(nav, p, path);
      found++;
    }
    return found;
  }
}
