/**
 * System `nav`: the navigation runtime every moving thing on the ground uses. It loads `nav.vwz` in a worker,
 * wraps the typed arrays into the services of `src/sim/nav/` and publishes them as `ctx.world.nav`.
 * Nothing is drawn (except the debug overlay) and nothing moves here: traffic, transit, pedestrians, carriages
 * and boats are separate systems that declare `deps: ['nav']`.
 *
 * ```js
 * const nav = ctx.world.nav;          // complete when a system with deps: ['nav'] is initialised
 * if (nav.empty) return;              // a city without nav.vwz: every graph has no edges
 * nav.streets   nav.tram   nav.rail   nav.water       // NavGraph (nav/graph.js): geometry, lanes, junctions
 * nav.router                          // Router (nav/route.js): A* and random-walk choice for vehicles
 * nav.walk                            // WalkNet (nav/walk.js): pavements, crossings, squares, routes on foot
 * nav.signals                         // Signals (nav/signals.js): lights as a function of nav.signals.time
 * nav.occupancy  nav.tramOccupancy  nav.waterOccupancy   // Occupancy (nav/occupancy.js): who is where
 * nav.transit                         // Transit (nav/transit.js): routes, runs, stops
 * nav.draw                             // DrawGates (nav/draw.js): the barriers of the drawbridges, which are closed
 * nav.heights                         // NavHeights: ground and bridge decks
 * new nav.LaneCursor(nav.streets)     // LaneCursor (nav/cursor.js): follow lanes and junction curves
 * new nav.WalkCursor(nav.walk)        // WalkCursor (nav/cursor.js): follow walk lanes, corners and crossings
 * nav.debug.showRoute(path)           // debug overlay (setting nav.debug)
 * ```
 * The header of each module in `src/sim/nav/` is the reference for its part.
 *
 * ## Rules every mover follows
 *
 * - Edges with `EDGE.TUNNEL` run underground or under buildings: the chunks have no roadway there and the
 *   heights are those of the surface above. Keep simulating, but draw nothing on them.
 * - `DE.BUS_LANE` (`graph.busLane(de)`): the kerb lane is for buses and trolleybuses; cars cruise in
 *   `0 .. graph.carLanes(de) - 1` and enter the kerb lane only to turn right.
 * - Living streets and service lanes across squares (Palace Square) have no roadway polygon either: their lanes
 *   lie on the paving at kerb height, which the heights already give.
 * - Lights: stop at `graph.stopS(de)` while `signals.vehicle(de)` is RED, AMBER (when you can stop) or RED_AMBER.
 *   Unsignalled junctions: `occupancy.junctionBlocked` applies the priority rules.
 *
 * ## Traffic-light heads
 *
 * The lights are a pure function of time, so whoever draws the heads can simply ask:
 * `de = nav.signals.approachAt(x, z, bearingDeg)` once per head, then `nav.signals.vehicle(de)` when drawing
 * (`nav.signals.crossingAt` / `pedestrian` for pedestrian heads). When instead a system publishes
 * `ctx.world.signals` with a `setState` function, the driver below pushes the states of the heads near the
 * player ten times a second: see `driveHeads` for the shapes it accepts.
 */
import { NavGraph, createSample, createConnection, createHit, createLaneHit } from './nav/graph.js';
import { buildNav } from './nav/build.js';
import { CLOSED_WAYS as SPB_CLOSED } from '../cities/spb/closedWays.js';
import { Router, createPath, reservePath } from './nav/route.js';
import { DrawGates } from './nav/draw.js';
import { WalkNet, createWalkStep, createWalkHit, walkLane, wdEdge, wdSide, wdDe } from './nav/walk.js';
import { Occupancy, createLeaderInfo, createBlockInfo } from './nav/occupancy.js';
import { Signals } from './nav/signals.js';
import { Transit } from './nav/transit.js';
import { NavHeights } from './nav/heights.js';
import { NavDebug } from './nav/debug.js';
import { LaneCursor, WalkCursor, EV_NONE, EV_JUNCTION, EV_JOINED, EV_HELD } from './nav/cursor.js';
import * as K from './nav/const.js';

const CATEGORY = 'Движение';
const DEBUG_CATEGORY = 'Отладка';

/** Names of the vehicle light states, indexed by `LIGHT.*`. */
const LIGHT_NAMES = Object.freeze(['off', 'green', 'amber', 'red', 'red-amber']);
/** Names of the pedestrian light states, indexed by `WALK.*`. */
const WALK_NAMES = Object.freeze(['off', 'walk', 'flash', 'stop']);
/** Streets with a kerbside bus lane, per city, when the city config has no `sim.busLanes` (life.md 3.4). */
const BUS_LANES = Object.freeze({ spb: Object.freeze(['Невский проспект']) });
/**
 * Driveways led through the gateway of a hand-built house, per city (`movePoints` in nav/build.js: from, to, gate; 0.1 m).
 * The Mertens House, Nevsky 21: mapped 4 m beside the gateway, through a shop window. The House with Towers: mapped 2 m
 * beside the arch on Leo Tolstoy Street.
 */
export const DRIVE_MOVES = Object.freeze({
  spb: Object.freeze([
    [3499, -3663, 3462, -3654, 1], [3496, -3677, 3459, -3668, 1], [3464, -3818, 3434, -3811, 1],
    [-1602, 29703, -1580, 29699, 0], [-1593, 29791, -1567, 29754, 0], [-1579, 29810, -1562, 29777, 0],
    [-1564, 29815, -1559, 29791, 0], [-1557, 29817, -1543, 29806, 0],
  ]),
});
/** Ways on foot that lead through a wall, per city (`closeWays` in nav/build.js). */
export const CLOSED_WAYS = Object.freeze({ spb: SPB_CLOSED });

let state = null;

function defineSettings(settings) {
  settings.define({
    key: 'nav.signalDistance',
    label: 'Дальность работы светофоров',
    description: 'В этом радиусе вокруг вас светофоры переключаются вместе с движением',
    category: CATEGORY,
    type: 'range',
    min: 100,
    max: 800,
    step: 50,
    unit: 'м',
    default: 350,
    presets: { low: 200, medium: 300, high: 350, ultra: 500 },
  });
  settings.define({
    key: 'nav.playerBlocks',
    label: 'Транспорт замечает вас',
    description: 'Машины тормозят, когда вы стоите на проезжей части',
    category: CATEGORY,
    type: 'bool',
    default: true,
  });
  settings.define({
    key: 'nav.debug',
    label: 'Показать сеть движения',
    description: 'Линии полос, тротуаров, переходов и светофоров поверх города (для разработки)',
    category: DEBUG_CATEGORY,
    type: 'bool',
    default: false,
  });
  settings.define({
    key: 'nav.debugShow',
    label: 'Что показывать в сети движения',
    category: DEBUG_CATEGORY,
    type: 'select',
    options: [
      { value: 'all', label: 'Всё' },
      { value: 'roads', label: 'Полосы и рельсы' },
      { value: 'walk', label: 'Тротуары и переходы' },
    ],
    default: 'all',
  });
  settings.define({
    key: 'nav.debugDistance',
    label: 'Радиус сети движения',
    category: DEBUG_CATEGORY,
    type: 'range',
    min: 50,
    max: 500,
    step: 10,
    unit: 'м',
    default: 160,
  });
}

/**
 * Wrap the result of `buildNav` into the published object.
 * Exported for tests and tools: `createNav(buildNav(json))` gives the same services without the engine.
 * @param {Object} data result of `buildNav`
 * @param {{curb?: number, waterLevel?: number, ground?: Object|null, draw?: Object}} [opts] `draw`: options of
 *   `DrawGates` (tests give their own spans and timetable)
 * @returns {Object} the value of `ctx.world.nav` (without `debug`)
 */
export function createNav(data, opts = {}) {
  const heights = new NavHeights({ curb: opts.curb, ground: opts.ground || null });
  const names = data.names;
  const streets = new NavGraph(data.streets, { heights, names });
  const tram = new NavGraph(data.tram, { heights, names });
  const rail = new NavGraph(data.rail, { heights, names });
  const wl = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
  const water = new NavGraph(data.water, { names, heights: { curb: wl, road: () => wl, walk: () => wl } });
  const signals = new Signals(streets);
  const walk = new WalkNet(streets, data.squares);
  const draw = new DrawGates({ streets, tram }, opts.draw);
  const router = new Router(streets, signals);
  const tramRouter = new Router(tram, null);
  if (draw.streets) router.blocked = draw.streets.blocked;
  if (draw.tram) tramRouter.blocked = draw.tram.blocked;
  return {
    /** True once the graphs are there (always, for a system that depends on nav). */
    ready: true,
    /** True when the city has no navigation data: all graphs are empty. */
    empty: streets.edgeCount === 0 && tram.edgeCount === 0 && water.edgeCount === 0,
    /** String table of the file (street and stop names). */
    names,
    /** `{ minE, minN, maxE, maxN }` of the navigation data, planar metres. */
    bounds: data.bounds,
    streets,
    tram,
    rail,
    water,
    /** Pedestrian squares: `{ name, rings, bbox, area, gates }` (also `walk.squares`). */
    squares: data.squares,
    /** Railway stations: `{ name, x, z }`. */
    stations: data.stations,
    signals,
    router,
    tramRouter,
    /** Drawbridges for what drives: barriers on the lanes, which spans are closed (`DrawGates`, nav/draw.js). */
    draw,
    waterRouter: new Router(water, null),
    walk,
    occupancy: new Occupancy(streets, signals, 512),
    tramOccupancy: new Occupancy(tram, null, 64),
    waterOccupancy: new Occupancy(water, null, 64),
    transit: new Transit(data.transit, { streets, tram }, names),
    heights,
    /** Debug overlay (`NavDebug`), null outside the engine. */
    debug: null,
    /** Mover id of the player in `occupancy` while on foot (kind `MOVER.OTHER`), else -1. */
    playerMover: -1,
    /** Numbers of the build: `{ ms, nodes, edges, vertices, controllers, routes, stops, loadMs }`. */
    stats: { ...data.stats },

    // constants (nav/const.js)
    NODE: K.NODE,
    EDGE: K.EDGE,
    TRACK: K.TRACK,
    DE: K.DE,
    LIGHT: K.LIGHT,
    WALK: K.WALK,
    CROSS: K.CROSS,
    MOVER: K.MOVER,
    LIGHT_NAMES,
    WALK_NAMES,

    /** `new nav.LaneCursor(graph)`: drives along lanes and across junctions (nav/cursor.js). */
    LaneCursor,
    /** `new nav.WalkCursor(nav.walk)`: walks along pavements, round corners and over crossings. */
    WalkCursor,
    /** `LaneCursor.advance` / `WalkCursor.advance` results. */
    EV: Object.freeze({ NONE: EV_NONE, JUNCTION: EV_JUNCTION, JOINED: EV_JOINED, HELD: EV_HELD }),

    // reusable result objects and helpers
    createSample,
    createConnection,
    createHit,
    createLaneHit,
    createPath,
    reservePath,
    createWalkStep,
    createWalkHit,
    createLeaderInfo,
    createBlockInfo,
    walkLane,
    wdEdge,
    wdSide,
    wdDe,
  };
}

/** Bridges of the tiles that are already loaded (the system may start after the first tiles arrived). */
function harvestBridges(ctx, heights) {
  const tiles = ctx.world && ctx.world.tiles;
  const store = tiles && tiles.query;
  if (!store || !store.ground) return;
  for (const entry of store.ground.values()) if (entry && entry.query) heights.addBridges(entry.query.decks);
}

/**
 * Push the light states to the heads of the street-furniture system, when it offers `ctx.world.signals`.
 *
 * Accepted shape (checked at call time, everything optional except `setState`):
 * - `signals.heads`: array of heads `{ x, z, d }` in world metres, `d` = compass bearing in degrees of the
 *   traffic the head controls (the `signal` prop of the data format); a pedestrian head is marked by
 *   `ped: true` or `kind: 'ped' | 'pedestrian' | 'walk'` and carries the bearing of the ROAD it crosses;
 *   or `signals.near(x, z, radius)` returning such an array;
 * - `signals.setState(id, state, secondsLeft, name)`: `id` is `head.id` when the head has one, else its index;
 *   `state` is `LIGHT.*` for a vehicle head and `WALK.*` for a pedestrian head (nav/const.js), `secondsLeft`
 *   the green or walking time that remains (for countdown displays), `name` the state as a word
 *   (`LIGHT_NAMES` / `WALK_NAMES`).
 */
function driveHeads(ctx, s) {
  const S = ctx.world.signals;
  if (!S || typeof S.setState !== 'function') return;
  const nav = s.nav;
  const sig = nav.signals;
  const p = ctx.player.position;
  const radius = ctx.settings.get('nav.signalDistance');
  let heads = null;
  if (typeof S.near === 'function') heads = S.near(p.x, p.z, radius);
  else if (S.heads && typeof S.heads.length === 'number') heads = S.heads;
  if (!heads) return;
  const r2 = radius * radius;
  const bound = s.headBinding;
  for (let i = 0; i < heads.length; i++) {
    const h = heads[i];
    if (!h || typeof h !== 'object') continue;
    const dx = h.x - p.x;
    const dz = h.z - p.z;
    if (!(dx * dx + dz * dz <= r2)) continue;
    let b = bound.get(h);
    if (b === undefined) {
      const ped = h.ped === true || h.kind === 'ped' || h.kind === 'pedestrian' || h.kind === 'walk';
      const d = Number(h.d !== undefined ? h.d : h.bearing) || 0;
      b = { ped, ref: ped ? sig.crossingAt(h.x, h.z, d) : sig.approachAt(h.x, h.z, d) };
      bound.set(h, b);
    }
    const id = h.id !== undefined ? h.id : i;
    if (b.ref < 0) continue;
    if (b.ped) {
      const st = sig.pedestrian(b.ref);
      S.setState(id, st, sig.walkLeft(b.ref), WALK_NAMES[st]); // <- call site for pedestrian heads
    } else {
      const st = sig.vehicle(b.ref);
      const left = st === K.LIGHT.GREEN ? sig.greenLeft(b.ref) : sig.untilGreen(b.ref);
      S.setState(id, st, left, LIGHT_NAMES[st]); // <- call site for vehicle heads
    }
  }
}

export default {
  id: 'nav',
  deps: [],
  after: ['tiles', 'devscene'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const city = ctx.city;
    const stats = (city.manifest && city.manifest.stats) || {};
    const t0 = performance.now();
    let data = null;
    let error = null;
    // Streets whose kerb lane is a bus lane (DE.BUS_LANE): the city config `sim.busLanes`, else the known ones.
    const sim = city.sim || {};
    const busLanes = Array.isArray(sim.busLanes) ? sim.busLanes : BUS_LANES[city.id] || [];
    if (stats.navBytes > 0) {
      try {
        data = await ctx.workers.call('nav.load', { url: city.dataUrl('nav.vwz'), busLanes, moves: DRIVE_MOVES[city.id], closed: CLOSED_WAYS[city.id] });
      } catch (err) {
        error = err;
        console.error('[nav] nav.vwz could not be loaded: the city has no traffic', err);
      }
    }
    if (!data) data = buildNav({ format: 1 });
    const nav = createNav(data, { curb: city.curbHeight, waterLevel: city.waterLevel, ground: ctx.world.ground || null });
    nav.stats.loadMs = performance.now() - t0;
    nav.error = error;

    // the lights start from the clock of the city: the same place and time of day shows the same phase
    const env = ctx.env;
    const t = ((env && env.dayOfYear) || 1) * 86400 + ((env && env.time) || 12) * 3600;
    nav.signals.time = t;
    nav.occupancy.time = nav.tramOccupancy.time = nav.waterOccupancy.time = 0;

    harvestBridges(ctx, nav.heights);
    const off = [
      ctx.events.on('tile:loaded', (e) => {
        const ground = e.tile && e.tile.results && e.tile.results.get('ground');
        if (ground && ground.query) nav.heights.addBridges(ground.query.decks);
      }),
    ];

    nav.debug = new NavDebug(ctx, nav);
    nav.debug.setEnabled(!!ctx.settings.get('nav.debug'));
    off.push(ctx.settings.onChange('nav.debug', (v) => nav.debug.setEnabled(!!v)));

    state = {
      ctx,
      nav,
      off,
      prev: ctx.world.nav,
      playerId: -1,
      headClock: 0,
      headBinding: new WeakMap(),
    };
    ctx.world.nav = nav;
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    const nav = s.nav;
    nav.signals.time += dt;
    nav.occupancy.time += dt;
    nav.tramOccupancy.time += dt;
    nav.waterOccupancy.time += dt;
    nav.heights.ground = ctx.world.ground || null;
    if (nav.empty) return;
    // which drawbridges are closed to traffic right now
    const env = ctx.env;
    if (env) nav.draw.setClock(typeof env.time === 'number' ? env.time : 12, env.dayOfYear || 1, ctx.world.bridges || null);

    // the player on a carriageway is an obstacle like any other
    const player = ctx.player;
    const occ = nav.occupancy;
    if (player && player.mode === 'walk' && ctx.settings.get('nav.playerBlocks')) {
      if (s.playerId < 0) nav.playerMover = s.playerId = occ.add(K.MOVER.OTHER, 0.8, 0.8);
      const p = player.position;
      occ.updateAt(s.playerId, p.x, p.z, 0, 0, 0, false, 1.6);
    } else if (s.playerId >= 0) {
      occ.remove(s.playerId);
      nav.playerMover = s.playerId = -1;
    }

    s.headClock -= dt;
    if (s.headClock <= 0) {
      s.headClock = 0.1;
      if (ctx.world.signals) driveHeads(ctx, s);
    }
    nav.debug.update();
  },

  dispose() {
    const s = state;
    if (!s) return;
    state = null;
    for (const fn of s.off) if (typeof fn === 'function') fn();
    if (s.nav.debug) s.nav.debug.dispose();
    if (s.ctx.world.nav === s.nav) s.ctx.world.nav = s.prev || null;
  },
};
