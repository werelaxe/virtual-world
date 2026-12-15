/**
 * Timetables of the transit routes (life.md §4.5 headways, §2.3 "transit in service" by hour). Pure.
 *
 * Every route (one direction of a line) runs a nominal timetable: departure n leaves the start at
 * `phase + n * headway` and moves at the mode's average speed with stops, so at time t it is
 * `u = vAvg * (t - phase - n * headway)` metres along the route. The service simulation spawns the nominal
 * vehicles that fall near the player and lets them drive for real from there.
 *
 * Headways: a per-route peak value drawn from the life.md range of its mode, divided by the hour factor (so
 * day and evening headways come out as in the table), and stretched where many routes share a street, so that
 * the combined flow of a corridor stays at the observed 40-55 vehicles an hour each way (Nevsky) and a tram
 * every 4-6 minutes (Sadovaya).
 */
import { hashFloat } from '../../core/rng.js';

/** Share of the fleet in service by hour 0..23 (life.md §2.3); no service from 01:30 to 05:00. */
export const SERVICE_BY_HOUR = Object.freeze([0.3, 0.05, 0, 0, 0, 0.15, 0.6, 0.9, 1, 1, 0.85, 0.8, 0.8, 0.8, 0.8, 0.85, 0.95, 1, 1, 0.95, 0.8, 0.65, 0.5, 0.4]);

/** Below this share nothing runs. */
export const SERVICE_MIN = 0.1;

/** Peak headway range of one route, minutes (life.md §4.5). */
export const PEAK_HEADWAY = Object.freeze({ bus: [6, 10], trolleybus: [5, 8], tram: [6, 10] });

/** Average speed with stops, m/s (life.md §4.5: 12-16, 11-15, 10-14 km/h in the centre). */
export const AVG_SPEED = Object.freeze({ bus: 14 / 3.6, trolleybus: 13 / 3.6, tram: 12 / 3.6 });

/** Largest combined flow of a corridor, vehicles an hour each way at the peak. */
export const CORRIDOR_CAP = Object.freeze({ road: 50, tram: 14 });

/** Service share at a time of day (hours, wraps), interpolated between the hours. */
export function serviceAt(hours) {
  const h = ((hours % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  return SERVICE_BY_HOUR[i] * (1 - f) + SERVICE_BY_HOUR[(i + 1) % 24] * f;
}

/** Peak headway of a route, seconds: a stable draw from its mode's range. */
export function peakHeadway(route) {
  const r = PEAK_HEADWAY[route.type] || PEAK_HEADWAY.bus;
  const u = hashFloat('headway', route.id || route.index, route.ref || '');
  return (r[0] + (r[1] - r[0]) * u) * 60;
}

/**
 * How crowded the busiest edge of each route is: the number of routes of the same class (road or tram) that
 * travel it in the same direction, the route itself included. Computed once.
 * @param {import('../nav/transit.js').Transit} transit
 * @returns {Int32Array} per route
 */
export function corridorCrowding(transit) {
  const routes = transit.routes;
  const out = new Int32Array(routes.length).fill(1);
  const buf = new Int32Array(256);
  for (const r of routes) {
    let worst = 1;
    for (const run of r.runs) {
      for (let k = 0; k < run.des.length; k++) {
        const de = run.des[k];
        const n = transit.routesOnEdge(r.graph, de >> 1, buf);
        let same = 0;
        for (let q = 0; q < n; q++) {
          const ri = buf[q] >> 1;
          const dir = buf[q] & 1;
          if (dir === (de & 1) && routes[ri] && routes[ri].graph === r.graph) same++;
        }
        if (same > worst) worst = same;
      }
    }
    out[r.index] = worst;
  }
  return out;
}

/**
 * Headway of a route at a time of day, seconds; Infinity when it does not run.
 * @param {Object} route nav transit route
 * @param {number} hours local time
 * @param {number} crowd `corridorCrowding` of the route
 * @param {number} [frequency] the frequency setting (1 = as in life)
 */
export function headwayAt(route, hours, crowd, frequency = 1) {
  const f = serviceAt(hours);
  if (f < SERVICE_MIN || frequency <= 0) return Infinity;
  const peak = peakHeadway(route);
  const cap = route.graph === 'tram' ? CORRIDOR_CAP.tram : CORRIDOR_CAP.road;
  // the combined peak flow of the busiest corridor of the route may not pass the cap
  const minPeak = (3600 * Math.max(1, crowd)) / cap;
  return Math.max(peak, minPeak) / f / frequency;
}

/** Phase of a route's timetable, seconds (stable). */
export function phaseOf(route, headway) {
  return hashFloat('phase', route.id || route.index) * headway;
}

/**
 * Departures of a route whose nominal position at time `t` (seconds of the day) lies in [u0, u1] metres.
 * Calls `fn(n, u)` for each (n = departure number, u = nominal metres along the route).
 * @param {number} t @param {number} headway s @param {number} phase s @param {number} speed m/s
 * @param {number} length route length @param {number} u0 @param {number} u1
 */
export function departuresIn(t, headway, phase, speed, length, u0, u1, fn) {
  if (!Number.isFinite(headway) || headway <= 0) return;
  const a = Math.max(0, u0);
  const b = Math.min(length, u1);
  if (b < a) return;
  // u = speed * (t - phase - n * headway)  =>  n = (t - phase - u / speed) / headway
  const nLo = Math.ceil((t - phase - b / speed) / headway);
  const nHi = Math.floor((t - phase - a / speed) / headway);
  for (let n = nLo; n <= nHi && n - nLo < 64; n++) fn(n, speed * (t - phase - n * headway));
}
