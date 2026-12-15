/**
 * Turn the route definitions of places.js into `Route`s on a `WaterNet`, and find which vessel types may
 * follow each one (every bridge on the way must clear them, life.md 8.4). DOM-free.
 *
 * ```js
 * const set = buildRoutes(net, PLACES.spb, (lat, lon) => city.toWorld(lat, lon));
 * set.routes[0].route;      // Route
 * set.routes[0].types;      // vessel type ids that fit under every bridge of it
 * ```
 */
import { passInterval } from './network.js';
import { TYPES, vesselClass } from './types.js';

/**
 * Lane offset (metres right of the centre line) on water of a given width: canal boats pass each other with
 * about a metre between them, the Neva ships keep well to their side of the river.
 * @param {number} w width of the water, metres
 */
export function laneFor(w) {
  if (w < 38) return Math.max(0, Math.min(w * 0.22, w * 0.5 - 4));
  if (w < 90) return w * 0.2;
  return Math.min(70, w * 0.18);
}

/**
 * @typedef {Object} RouteEntry
 * @property {string} id @property {string} label
 * @property {import('./network.js').Route} route
 * @property {string[]} types vessel types that fit everywhere on it (of the route's own list)
 * @property {number[]} weights their weights
 * @property {number} weight share of the boats on its waterways
 * @property {boolean} night may run after 23:00
 * @property {Object} def the definition
 */

/**
 * Build the routes of a city.
 * @param {import('./network.js').WaterNet} net
 * @param {{routes: Object[]}} places PLACES[cityId]
 * @param {(lat: number, lon: number) => {x: number, z: number}} toWorld
 * @returns {{routes: RouteEntry[], failed: string[]}}
 */
export function buildRoutes(net, places, toWorld) {
  const routes = [];
  const failed = [];
  for (const def of places.routes || []) {
    const pts = def.points.map(([lat, lon, name, flag]) => {
      const w = toWorld(lat, lon);
      return { x: w.x, z: w.z, name: name || '', turn: flag === 'turn' };
    });
    // snap each waypoint onto an edge of its waterway
    const names = new Set(pts.map((p) => p.name).filter(Boolean));
    const ok = (e) => net.navigable(e);
    const snapped = pts.map((p) => {
      const hit = net.nearest(p.x, p.z, 600, (e) => ok(e) && (!p.name || net.edges[e].name === p.name));
      if (!hit) return null;
      const q = net.pointAt(hit.e, hit.s);
      return { x: q.x, z: q.z, turn: p.turn };
    });
    if (snapped.some((p) => !p)) {
      failed.push(def.id);
      continue;
    }
    void names;
    const route = net.buildRoute(snapped, { closed: def.closed !== false, ok, lane: (e, w) => laneFor(w), id: def.id, step: 2 });
    if (!route) {
      failed.push(def.id);
      continue;
    }
    const entry = { id: def.id, label: def.label, route, types: [], weights: [], weight: def.weight || 1, night: !!def.night, def };
    refreshTypes(entry);
    routes.push(entry);
  }
  return { routes, failed };
}

/**
 * Recompute which vessel types fit under every bridge of a route (after more bridges became known).
 * A type also needs water of its class: Neva ships never enter a canal.
 * @param {RouteEntry} entry
 */
export function refreshTypes(entry) {
  const r = entry.route;
  r.updateCrossings();
  const types = [];
  const weights = [];
  const list = entry.def.types || [];
  for (let k = 0; k < list.length; k++) {
    const t = TYPES[list[k]];
    if (!t) continue;
    if (!fits(r, t)) continue;
    types.push(t.id);
    weights.push((entry.def.typeWeights && entry.def.typeWeights[k]) || 1);
  }
  entry.types = types;
  entry.weights = weights;
}

/**
 * Whether a vessel type can follow a route: water wide enough for its class and room under every bridge.
 * @param {import('./network.js').Route} r @param {import('./types.js').VesselType} t
 */
export function fits(r, t) {
  if (!t.canal) {
    for (let i = 0; i < r.n; i++) if (r.half[i] * 2 < 70) return false;
  }
  for (let i = 0; i < r.n; i++) if (r.half[i] * 2 < t.beam + 2.4) return false;
  const vc = vesselClass(t);
  for (const c of r.crossings) if (!passInterval(c, vc)) return false;
  return true;
}
