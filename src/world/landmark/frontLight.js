/**
 * The light a floodlit front throws back on the ground before it.
 *
 * The floodlights of the models are a glow of their walls (landmark/material.js), so a palace burned over black
 * paving. In photographs of Palace Square at night the lit walls are 10-25 times as light as the setts, not hundreds
 * of times: a wall 20 m high and 200 m long is itself a lamp. Here every front of a floodlit building (the outlines in
 * its `<id>.osm.json`) gets a row of point sources of the lamp light map, open only to the outside (`rays`). They hang
 * at `LIFT` times the height of the wall: with the profile of a street lamp that gives the paving about what a
 * uniformly lit wall would (view factor `(1 - d / hypot(d, h)) / 2`), and a little more far out, where the lamps on
 * the cornices and roofs spill too.
 *
 * The outlines know nothing of the neighbours, so every ray is cut at the first house it meets (the walls of the tile
 * query store, a few sources a frame, again when tiles come and go), and a source that would stand inside a house,
 * behind a party wall, stays dark. Without this the back of one palace lit the street behind the next house.
 *
 * Deterministic, no per-frame allocation; the sources exist while the floodlights are on and the player is near.
 */
import { RAYS } from '../lamps/catalog.js';
import { lineBlocked } from './screenSize.js';

/** Metres between the camera and the bounding sphere of a model beyond which its fronts light nothing. */
export const FRONT_RANGE = 190;
/** Metres between two sources of a front of height `h`: closer than their reach, so that the row reads as one wall. */
export const frontStep = (h) => Math.max(14, 0.8 * h);
/** Fronts lower than this (metres) are kiosks and garden walls. */
const MIN_HEIGHT = 6;
/** Most sources of one model (the longest: the Admiralty with its courts, Gostiny Dvor). */
const MAX_SOURCES = 160;
/** Intensity per metre of height and per metre between sources, at strength 1. [E], tuned on Palace Square. */
const SPILL = 0.85;
/** Height of the sources over the height of the wall. */
const LIFT = 1.8;
/** A ray looks for houses from this far out (metres): what stands nearer is a column or a porch of the front itself. */
const RAY_FROM = 3;
/** Height of the rays (metres): over kiosks, fences and statues, under the eaves of every house. */
const RAY_Y = 5;
/** Milliseconds a frame for cutting rays (at least one source). */
const CAST_MS = 2;
/** Steps of the light while the floodlights come on: a source is touched only when the step changes. */
const STEPS = 16;

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/**
 * The sources of the fronts of a building (pure).
 * @param {{h: number, mh?: number, ring: number[][]}[]} volumes outlines, planar metres (e, n)
 * @returns {{x: number, y: number, z: number, h: number, radius: number, intensity: number, rays: Uint8Array}[]}
 *   world metres; `intensity` at strength 1
 */
export function frontSources(volumes) {
  const vols = (volumes || []).filter((v) => v && Array.isArray(v.ring) && v.ring.length > 2 && v.h >= MIN_HEIGHT && !(v.mh > 3));
  const out = [];
  for (const v of vols) {
    const ring = v.ring;
    const n = ring.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const turn = area >= 0 ? 1 : -1;
    const h = Math.min(v.h, 32);
    const step = frontStep(h);
    let carry = step / 2; // a curved front is many short edges: the row runs on across them
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.05) continue;
      const nx = (dy / len) * turn;
      const ny = (-dx / len) * turn;
      let s = carry;
      for (; s < len; s += step) {
        const e = a[0] + (dx * s) / len;
        const nn = a[1] + (dy * s) / len;
        // a wall against another volume of the same building is no front
        if (vols.some((w) => w !== v && inRing(w.ring, e + nx * 2.5, nn + ny * 2.5))) continue;
        const rays = new Uint8Array(RAYS);
        for (let k = 0; k < RAYS; k++) {
          const t = (k / RAYS) * Math.PI * 2;
          const c = Math.sin(t) * nx + Math.cos(t) * ny;
          rays[k] = c > 0.02 ? Math.round(255 * Math.min(1, 0.25 + 1.2 * c)) : 0;
        }
        out.push({ x: e + nx * 1.3, y: LIFT * h, z: -(nn + ny * 1.3), h, radius: Math.min(200, 8 * h), intensity: SPILL * h * step, rays });
      }
      carry = s - len;
    }
  }
  if (out.length <= MAX_SOURCES) return out;
  // too many: every k-th, each stronger
  const k = Math.ceil(out.length / MAX_SOURCES);
  return out.filter((_, i) => i % k === 0).map((o) => ({ ...o, intensity: o.intensity * k }));
}

/**
 * The rays of a source cut at the first house in their way (pure).
 * @param {{x: number, z: number, radius: number, rays: Uint8Array}} o a source of `frontSources`
 * @param {(ax: number, az: number, bx: number, bz: number) => boolean} blocked does a wall cross this line
 * @param {Uint8Array} out receives the `RAYS` shares of the radius
 * @returns {boolean} false when nothing changed in `out`
 */
export function cutRays(o, blocked, out) {
  let changed = false;
  for (let k = 0; k < RAYS; k++) {
    let v = o.rays[k];
    const want = (v / 255) * o.radius;
    if (want > RAY_FROM) {
      const t = (k / RAYS) * Math.PI * 2;
      const dx = Math.sin(t);
      const dz = -Math.cos(t);
      const x0 = o.x + dx * RAY_FROM;
      const z0 = o.z + dz * RAY_FROM;
      if (blocked(x0, z0, o.x + dx * want, o.z + dz * want)) {
        let lo = RAY_FROM;
        let hi = want;
        while (hi - lo > 1.5) {
          const mid = (lo + hi) / 2;
          if (blocked(x0, z0, o.x + dx * mid, o.z + dz * mid)) hi = mid;
          else lo = mid;
        }
        v = Math.min(v, Math.round((255 * hi) / o.radius));
      }
    }
    if (out[k] !== v) {
      out[k] = v;
      changed = true;
    }
  }
  return changed;
}

export class FrontLight {
  constructor() {
    /** @type {Map<object, {handles: object[], own: object[], step: number}>} model -> its sources */
    this.lit = new Map();
    this.light = null;
    /** @type {WeakMap<object, object[]>} */
    this.known = new WeakMap();
    /** Rays still to be cut: pictures wait (at most a few seconds, tiles may stream for ever). */
    this.casting = false;
    this.store = null;
    this._blocked = (ax, az, bx, bz) => lineBlocked(this.store, ax, RAY_Y, az, bx, RAY_Y, bz);
  }

  _sources(m) {
    let s = this.known.get(m);
    if (!s) {
      const f = m.meta.flood;
      const strength = f ? (f.strength === undefined ? 1 : f.strength) : 0;
      s = strength > 0 && m.sidecar ? frontSources(m.sidecar.volumes).map((o) => ({ ...o, intensity: o.intensity * strength })) : [];
      this.known.set(m, s);
    }
    return s;
  }

  /**
   * Once a frame.
   * @param {object|null} light `ctx.world.lampLight`
   * @param {object[]} models the models of the system
   * @param {number} level how far the floodlights are on, 0..1
   * @param {object} [world] `ctx.world`: `tiles.query` and `ground` cut the light at the houses around
   */
  update(light, models, level, world) {
    light = light || null;
    this.casting = false;
    this.store = (world && world.tiles && world.tiles.query) || null;
    if (light !== this.light) {
      this.lit.clear(); // the sources went with the lamp system
      this.light = light;
    }
    const step = light ? Math.round(Math.max(0, Math.min(1, level || 0)) * STEPS) : 0;
    if (!step && !this.lit.size) return;
    for (const m of models) {
      let set = this.lit.get(m);
      const far = m.distance; // to the bounding sphere
      if (!step || !(far < (set ? FRONT_RANGE * 1.15 : FRONT_RANGE))) {
        if (set) this.drop(m);
        continue;
      }
      if (!set) {
        const own = this._sources(m);
        const color = parseInt((m.meta.flood && m.meta.flood.color ? m.meta.flood.color : '#FFE2B8').slice(1), 16);
        set = { step: -1, own, handles: own.map((o) => light.addSource({ x: o.x, y: o.y, z: o.z, color, radius: o.radius, intensity: 0, raw: true, rays: o.rays.slice() })) };
        set.open = new Uint8Array(own.length).fill(this.store ? 0 : 1); // dark until its rays are cut
        set.todo = 0;
        set.version = -1;
        set.since = -Infinity;
        this.lit.set(m, set);
      }
      if (set.step !== step) {
        for (let i = 0; i < set.handles.length; i++) set.handles[i].update({ intensity: (set.open[i] * set.own[i].intensity * step) / STEPS });
        set.step = step;
      }
    }
    if (this.store) this._cast(world.ground);
  }

  /** Cut the rays of a few sources, all of them again when the walls around have changed. */
  _cast(ground) {
    const t0 = performance.now();
    let spent = false;
    for (const set of this.lit.values()) {
      const n = set.own.length;
      if (!set.todo && set.version !== this.store.version) {
        set.todo = n;
        set.version = this.store.version;
        if (t0 - set.since > 10000) set.since = t0;
      }
      while (set.todo > 0 && !spent) {
        const i = n - set.todo--;
        const o = set.own[i];
        const h = set.handles[i];
        const open = ground && ground.heightAt(o.x, o.z) > RAY_Y - 1 ? 0 : 1; // a roof over it: a party wall
        if (open && cutRays(o, this._blocked, h.p.rays)) h.update({ rays: h.p.rays });
        if (open !== set.open[i]) {
          set.open[i] = open;
          h.update({ intensity: (open * o.intensity * set.step) / STEPS });
        }
        spent = performance.now() - t0 > CAST_MS;
      }
      if (set.todo > 0 && t0 - set.since < 5000) this.casting = true;
    }
  }

  /** Take the light of a model's fronts away. */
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
