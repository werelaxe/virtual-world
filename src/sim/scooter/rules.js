/**
 * The rules of the scooter rental: the season, the days without service, the speed that is allowed where one is.
 * The numbers of a city are in `src/cities/<id>/scooterZones.js`; without them only the city limit holds.
 *
 * ```js
 * const Z = new ScooterRules({ cityId, nav, ground });
 * Z.update(dt, x, z);        // about 4 looks a second; a new zone holds once it has lasted SETTLE seconds
 * Z.limit                    // km/h, 0: closed (the motor is off)
 * Z.name                     // of the slow or closed place, '' in the open city
 * ```
 */
import { SCOOTER_ZONES } from '../../cities/spb/scooterZones.js';

const CITY_ZONES = { spb: SCOOTER_ZONES };

/** Days of the year on which scooters stand in the streets: May to October (street.md §10.12). */
export const SCOOTER_SEASON = Object.freeze([121, 304]);
/** The limit where nothing else is known, km/h. */
export const CITY_LIMIT = 20;
/** Seconds a new zone must last before it counts (one crosses a corner without a change). */
const SETTLE = 0.7;
const LOOK = 0.25;
/** A street's rule holds this far from its middle line, metres. */
const STREET_REACH = 24;

export const inSeason = (day) => day >= SCOOTER_SEASON[0] && day <= SCOOTER_SEASON[1];

/** Even-odd test; `ring` is a flat list of planar (e, n). */
export function inRing(ring, e, n) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > n !== ring[j + 1] > n && e < ((ring[j] - ring[i]) * (n - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside;
  }
  return inside;
}

export class ScooterRules {
  /** @param {{cityId?: string, zones?: Object, nav?: Object|null, ground?: Object|null}} o */
  constructor(o = {}) {
    this.zones = o.zones || CITY_ZONES[o.cityId] || null;
    this.streets = o.nav && !o.nav.empty && o.nav.streets && typeof o.nav.streets.nearest === 'function' ? o.nav.streets : null;
    this.ground = o.ground || null;
    this.base = this.zones ? this.zones.city : CITY_LIMIT;
    this.limit = this.base;
    this.name = '';
    this._hit = { edge: -1, dist: Infinity, x: 0, z: 0, s: 0, hx: 0, hz: 1, side: 0 };
    this._now = { limit: this.base, name: '' };
    this._wait = 0;
    this._look = 0;
  }

  /** The rule at a point, at once. @returns {{limit: number, name: string}} (reused) */
  at(x, z) {
    const out = this._now;
    out.limit = this.base;
    out.name = '';
    const Z = this.zones;
    if (!Z) return out;
    for (const a of Z.areas) {
      if (inRing(a.ring, x, -z)) {
        out.limit = a.limit;
        out.name = a.name;
        return out;
      }
    }
    const g = this.streets;
    if (!g) return out;
    // (3: open to ordinary traffic; a square or a pedestrian street has no such edge, so any edge comes next)
    let e = g.nearest(x, z, STREET_REACH, this._hit, 3);
    let name = e >= 0 ? g.nameOf(e) : '';
    if (!name || Z.streets[name] === undefined) {
      const far = e >= 0 ? this._hit.dist : Infinity;
      const e2 = g.nearest(x, z, Math.min(STREET_REACH, 10), this._hit, 0);
      const n2 = e2 >= 0 ? g.nameOf(e2) : '';
      if (n2 && Z.streets[n2] !== undefined && this._hit.dist <= far) {
        e = e2;
        name = n2;
      }
    }
    if (name && Z.streets[name] !== undefined) {
      out.limit = Z.streets[name];
      out.name = name;
    } else if (e < 0 && Z.park && this.ground && typeof this.ground.materialAt === 'function') {
      const m = this.ground.materialAt(x, z);
      if (m === 'gravel' || m === 'earth' || m === 'grass') {
        out.limit = Z.park;
        out.name = 'парк';
      }
    }
    return out;
  }

  /** Take over the rule of a point without waiting (boarding). */
  reset(x, z) {
    const r = this.at(x, z);
    this.limit = r.limit;
    this.name = r.name;
    this._wait = this._look = 0;
  }

  /** @returns {boolean} true when the rule has just changed */
  update(dt, x, z) {
    this._look -= dt;
    if (this._look > 0) return false;
    this._look = LOOK;
    const r = this.at(x, z);
    if (r.limit === this.limit && r.name === this.name) {
      this._wait = 0;
      return false;
    }
    this._wait += LOOK;
    if (this._wait < SETTLE) return false;
    this._wait = 0;
    this.limit = r.limit;
    this.name = r.name;
    return true;
  }

  /** Are the services switched off here today? */
  closed(day, x, z) {
    const list = (this.zones && this.zones.closed) || [];
    return list.some((c) => c.days.includes(day) && inRing(c.ring, x, -z));
  }
}
