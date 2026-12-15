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

/**
 * @typedef {Object} Landing a pontoon at the bank (street.md 7.4, life.md 8.4)
 * @property {string} key stable id @property {string} label Russian @property {string} kind canal | neva
 * @property {number} x @property {number} z centre of the pontoon @property {number} hx @property {number} hz
 *   its long axis (along the bank) @property {number} nx @property {number} nz towards the water
 * @property {number} length @property {number} beam @property {string} type pontoon | stage
 */

/**
 * @typedef {Object} Call a landing on a route: where a boat stops, and how far right of its lane the
 * pontoon's outer edge is (`edge`): a boat of beam B moors at delta = edge - B / 2.
 * @property {number} s @property {number} edge @property {Landing} landing @property {boolean} small
 */

const _ls = { x: 0, z: 0, hx: 0, hz: 0, i: 0 };

/**
 * Place the landings of a city on the water and find the calls of every route.
 * Synthetic canal landings are added every ~450 m along the canal routes (street.md 7.4), away from bridges.
 * @param {import('./network.js').WaterNet} net
 * @param {RouteEntry[]} routes
 * @param {{landings: Array}} places
 * @param {(lat: number, lon: number) => {x: number, z: number}} toWorld
 * @param {(x: number, z: number) => number} [shore] distance to the bank (water.shoreDistanceAt), optional
 * @returns {{landings: Landing[], calls: Object<string, Call[]>}}
 */
export function buildLandings(net, routes, places, toWorld, shore) {
  /** @type {Landing[]} */
  const landings = [];
  const place = (x, z, name, label, kind, key) => {
    // nearest centre line of the named water
    const hit = net.nearest(x, z, 250, (e) => net.navigable(e) && (!name || net.edges[e].name === name));
    if (!hit) return null;
    const E = net.edges[hit.e];
    const c = net.pointAt(hit.e, hit.s);
    // along the water at that point
    const a = net.pointAt(hit.e, Math.max(0, hit.s - 5)), b = net.pointAt(hit.e, Math.min(E.len, hit.s + 5));
    let hx = b.x - a.x, hz = b.z - a.z;
    const hl = Math.hypot(hx, hz) || 1;
    hx /= hl;
    hz /= hl;
    // the bank side the landing is on
    const side = (x - c.x) * -hz + (z - c.z) * hx >= 0 ? 1 : -1; // + right of the edge direction
    const rx = -hz * side, rz = hx * side; // from the centre towards that bank
    const half = net.width(hit.e) / 2;
    const type = kind === 'neva' ? 'stage' : 'pontoon';
    const beam = type === 'stage' ? 6 : 4.4;
    let off = half - beam / 2 - 0.5;
    if (shore) {
      // walk out from the centre to where the bank really is
      let lastOk = beam / 2 + 1;
      for (let o = 2; o < half * 1.6 + 10; o += 0.5) {
        const sd = shore(c.x + rx * o, c.z + rz * o);
        if (!(sd > beam / 2 + 0.4)) break;
        lastOk = o;
      }
      off = Math.min(off + 6, Math.max(beam / 2 + 1, lastOk));
    }
    // a pontoon needs room for the boats to pass it (and the calling boat beside it)
    if (kind !== 'neva' && half * 2 < 24) return null;
    const px = c.x + rx * off, pz = c.z + rz * off;
    // no route may run its lane through the pontoon (canal boats are up to 5.4 m wide)
    for (const e of routes) {
      const R = e.route;
      for (let i = 0; i < R.n; i += 2) {
        const dx = px - R.x[i], dz = pz - R.z[i];
        if (dx * dx + dz * dz < (beam / 2 + 3.6) ** 2) return null;
      }
    }
    const L = {
      key,
      label,
      kind,
      type,
      x: px,
      z: pz,
      hx,
      hz,
      nx: -rx,
      nz: -rz,
      length: type === 'stage' ? 24 : 16,
      beam,
      water: E.name,
    };
    landings.push(L);
    return L;
  };
  for (const [lat, lon, name, label, kind] of places.landings || []) {
    const w = toWorld(lat, lon);
    place(w.x, w.z, name, label, kind, `L${lat.toFixed(4)},${lon.toFixed(4)}`);
  }
  // synthetic canal landings along the routes that run on canals and small rivers
  for (const e of routes) {
    const R = e.route;
    let since = 200;
    for (let i = 0; i < R.n; i++) {
      since += R.step;
      const w = R.half[i] * 2;
      if (w >= 90 || w < 24 || since < 450) continue;
      const s = i * R.step;
      let nearBridge = false;
      for (const c of R.crossings) if (Math.abs(R.wrap(c.s - s + R.length / 2) - R.length / 2) < 45) nearBridge = true;
      if (nearBridge || Math.abs(R.curv[i]) > 0.01) continue;
      R.sample(s, 0, _ls);
      // not near another landing
      let close = false;
      for (const L of landings) if (Math.hypot(L.x - _ls.x, L.z - _ls.z) < 300) close = true;
      if (close) continue;
      // on the right bank of this route
      const bx = _ls.x - _ls.hz * (R.half[i] - R.lane[i]), bz = _ls.z + _ls.hx * (R.half[i] - R.lane[i]);
      const name = R.net.edges[R.edge[i]].name;
      if (place(bx, bz, name, `Причал: ${name}`, 'canal', `S${Math.round(bx)},${Math.round(bz)}`)) since = 0;
    }
  }
  // the calls of each route: landings on its right within reach
  const calls = {};
  for (const e of routes) {
    const R = e.route;
    const list = [];
    for (const L of landings) {
      let best = -1, bd = Infinity;
      for (let i = 0; i < R.n; i += 2) {
        const d = Math.hypot(R.x[i] - L.x, R.z[i] - L.z);
        if (d < bd) (bd = d), (best = i);
      }
      if (best < 0 || bd > R.half[best] + 10) continue;
      const s = best * R.step;
      R.sample(s, 0, _ls);
      const lat = (L.x - _ls.x) * -_ls.hz + (L.z - _ls.z) * _ls.hx;
      const along = (L.x - _ls.x) * _ls.hx + (L.z - _ls.z) * _ls.hz;
      if (lat <= 0) continue;
      list.push({ s: R.wrap(s + along), edge: lat - L.beam / 2 - 0.3, landing: L, small: L.type === 'pontoon' && R.half[best] * 2 < 30 });
    }
    list.sort((a, b) => a.s - b.s);
    calls[e.id] = list;
  }
  return { landings, calls };
}
