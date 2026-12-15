/**
 * System `boats`: water traffic (life.md 8): excursion boats on the rivers and canals, Neva ships, small craft
 * and water taxis, the hydrofoils leaving the Palace pier, landing pontoons and moored ships, the night
 * flotilla at Palace Bridge, and a boat trip the player can take from a landing.
 *
 * Parts (src/sim/boats/): `network.js` water graph, bridges and lanes; `routes.js` routes and landings;
 * `types.js` the vessels; `models.js` their procedural models (built in a worker); `batch.js` the renderer
 * (one draw call for every vessel, one for the night glow); `sim.js` the traffic; `schedule.js` hours,
 * months, season and weather; `places.js` where things are in each city.
 *
 * API: `ctx.world.boats`:
 * ```js
 * const B = ctx.world.boats;
 * B.ready;                       // routes and bridges known, traffic running
 * B.stats();                     // { boats, moored, visible, triangles, landings, routes, riding, updateMs, ... }
 * B.sim.boats;                   // the boats (see sim.js Boat)
 * B.landings;                    // pontoons (routes.js Landing)
 * B.board(boat?);                // board the nearest waiting boat (or a given one); false when none
 * B.leave();                     // get off (at once when moored, else at the next landing)
 * B.riding;                      // the boat the player is on, or null
 * ```
 * Settings: `boats.density`, `boats.distance`, `boats.sound`.
 * Events: `boats:board` `{ boat }`, `boats:leave` `{ boat }`.
 */
import { Object3D, Matrix4, Vector3, Quaternion, Euler } from 'three';
import { WaterNet } from './boats/network.js';
import { buildRoutes, buildLandings, laneFor } from './boats/routes.js';
import { PLACES } from './boats/places.js';
import { TYPES, BOAT_NAMES } from './boats/types.js';
import { BoatSim, MODE } from './boats/sim.js';
import { BoatBatch, BITS } from './boats/batch.js';
import { weatherFactor, occupancy, inSeason } from './boats/schedule.js';

const S = {
  ctx: null,
  net: null,
  routes: [],
  landings: [],
  sim: null,
  batch: null,
  ready: false,
  offs: [],
  statics: [],
  warm: true,
  riding: null,
  rideObj: null,
  rideT: 0,
  rideFrom: null,
  leaveAtStop: false,
  boardedAt: null,
  hintKey: '',
  loops: new Map(),
  updateMs: 0,
  moored: [],
  lastService: 0,
  failed: [],
};

const _m = new Matrix4();
const _mi = new Matrix4();
const _v = new Vector3();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, 'YXZ');
const _dir = new Vector3();

function defineSettings(settings) {
  settings.define({
    key: 'boats.density',
    label: 'Лодки: сколько их',
    description: 'Доля настоящего числа экскурсионных теплоходов, катеров и лодок на реках и каналах',
    category: 'Жизнь города',
    type: 'range',
    min: 0,
    max: 2,
    step: 0.05,
    default: 1,
    presets: { low: 0.35, medium: 0.6, high: 1, ultra: 1.3 },
  });
  settings.define({
    key: 'boats.distance',
    label: 'Лодки: дальность',
    description: 'До этого расстояния видны и плавают лодки и теплоходы',
    category: 'Жизнь города',
    type: 'range',
    min: 300,
    max: 2500,
    step: 50,
    unit: 'м',
    default: 1200,
    presets: { low: 500, medium: 800, high: 1200, ultra: 1800 },
  });
  settings.define({
    key: 'boats.detail',
    label: 'Лодки: подробные модели ближе',
    description: 'Расстояние, на котором лодки показаны со всеми пассажирами, скамейками и леерами',
    category: 'Жизнь города',
    type: 'range',
    min: 60,
    max: 400,
    step: 10,
    unit: 'м',
    default: 180,
    presets: { low: 90, medium: 140, high: 180, ultra: 260 },
  });
}

function setting(ctx, key, def) {
  const v = ctx.settings && ctx.settings.get ? ctx.settings.get(key) : undefined;
  return v === undefined || v === null ? def : v;
}

/** Chunk keys whose tiles the routes pass (for the bridges over them). */
function chunkKeys(ctx, routes) {
  const keys = new Set();
  const c = ctx.city;
  const T = c.tileSize || 250;
  for (const e of routes) {
    const R = e.route;
    for (let i = 0; i < R.n; i += 10) {
      for (const dx of [-T / 2, 0, T / 2]) {
        for (const dz of [-T / 2, 0, T / 2]) {
          const t = c.tileAt(R.x[i] + dx, R.z[i] + dz);
          const k = c.chunkKeyOf(t.i, t.j);
          if (c.hasChunk(k)) keys.add(k);
        }
      }
    }
  }
  return [...keys];
}

/** Flotilla stations: two ranks either side of the bridge, 40-100 m from it, bows to the bridge (life.md 10.4). */
function flotillaStations(net, water, place) {
  if (!place) return [];
  let br = null;
  for (const b of net.bridges.values()) if (b.n === place.bridge) br = b;
  if (!br) return [];
  const ax = br.axw;
  const n = ax.length / 2;
  const x0 = ax[0], z0 = ax[1], x1 = ax[(n - 1) * 2], z1 = ax[(n - 1) * 2 + 1];
  const L = Math.hypot(x1 - x0, z1 - z0) || 1;
  const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
  const nx = -uz, nz = ux;
  const out = [];
  for (const side of [1, -1]) {
    for (const [rank, dist] of [[0, 48], [1, 84]]) {
      for (let a = 40; a <= L - 40; a += 14) {
        const jitter = ((a * 7 + rank * 13 + (side > 0 ? 5 : 0)) % 9) - 4;
        const x = x0 + ux * (a + jitter * 0.5) + nx * side * (dist + jitter);
        const z = z0 + uz * (a + jitter * 0.5) + nz * side * (dist + jitter);
        if (water && water.shoreDistanceAt) {
          const sd = water.shoreDistanceAt(x, z);
          if (!(sd > 14)) continue;
        }
        out.push({ x, z, hx: -nx * side, hz: -nz * side, rank });
      }
    }
  }
  // the inner rank first: a small flotilla is close to the bridge
  out.sort((p, q) => p.rank - q.rank);
  return out;
}

/** Moored ships of life.md 8.5 at the bank of the water nearest to their point. */
function mooredShips(ctx, net, routes, places) {
  const out = [];
  for (const m of places.moored || []) {
    const t = TYPES[m.type];
    if (!t) continue;
    const w = ctx.city.toWorld(m.lat, m.lon);
    const hit = net.nearest(w.x, w.z, 300, (e) => net.navigable(e));
    if (!hit) continue;
    const E = net.edges[hit.e];
    const c = net.pointAt(hit.e, hit.s);
    const a = net.pointAt(hit.e, Math.max(0, hit.s - 10)), b = net.pointAt(hit.e, Math.min(E.len, hit.s + 10));
    let hx = b.x - a.x, hz = b.z - a.z;
    const hl = Math.hypot(hx, hz) || 1;
    hx /= hl;
    hz /= hl;
    const side = (w.x - c.x) * -hz + (w.z - c.z) * hx >= 0 ? 1 : -1;
    const rx = -hz * side, rz = hx * side;
    const half = net.width(hit.e) / 2;
    let off = half - t.beam / 2 - 2;
    const water = ctx.world.water;
    if (water && water.shoreDistanceAt) {
      let last = t.beam;
      for (let o = 4; o < half * 1.5 + 20; o += 1) {
        const sd = water.shoreDistanceAt(c.x + rx * o, c.z + rz * o);
        if (!(sd > t.beam / 2 + 1)) break;
        last = o;
      }
      off = Math.min(off + 10, last);
    }
    const x = c.x + rx * off, z = c.z + rz * off;
    // keep off the lanes of the routes
    let clash = false;
    for (const e of routes) {
      const R = e.route;
      for (let i = 0; i < R.n; i += 3) if (Math.hypot(R.x[i] - x, R.z[i] - z) < t.beam / 2 + 5 && Math.abs(((R.x[i] - x) * hx + (R.z[i] - z) * hz)) < t.length / 2) clash = true;
    }
    if (clash) continue;
    out.push({ t, x, z, hx, hz, months: m.months || null, label: m.label, inst: -1 });
  }
  return out;
}

/** A transform for the batch and the ride object. */
function compose(b, out) {
  _e.set(b.pitch, b.yaw, -b.roll, 'YXZ');
  _q.setFromEuler(_e);
  _v.set(b.x, b.y, b.z);
  return out.compose(_v, _q, new Vector3(1, 1, 1));
}

function lookOf(b, env, hours, doy, weather) {
  const L = b.look;
  const night = env.night || 0;
  let bits = BITS.NAV;
  if (night > 0.1 || (env.rain || 0) > 0.5) bits |= BITS.SALOON;
  if (night > 0.1 && (b.t.id === 'moika' || b.t.id === 'banquet' || b.t.id === 'restaurant' || b.t.id === 'stage' || b.t.id === 'pontoon' || b.t.id === 'frigate' || b.t.id === 'cruise' || b.t.id === 'fontanka')) bits |= BITS.BULBS;
  L.bits = bits;
  if (!b._occ) b._occ = occupancy(hours, doy, weather) * (0.75 + 0.5 * ((b.id * 0.6180339) % 1));
  L.occupancy = b.mode === MODE.STATION ? 0.9 : b._occ;
  L.hiddenSeat = b.ridden ? b.rideSeat || 0 : 0;
  return L;
}

const system = {
  id: 'boats',
  deps: ['tiles', 'nav', 'water'],

  async init(ctx) {
    S.ctx = ctx;
    defineSettings(ctx.settings);
    const nav = ctx.world.nav;
    const water = ctx.world.water;
    if (!nav || !nav.water || !nav.water.nodeCount && !nav.water.nodeX) throw new Error('no water graph in nav');
    const places = PLACES[ctx.city.id] || PLACES.spb;
    S.net = new WaterNet(nav.water, { names: nav.names, waterLevel: (water && water.level) ?? -2.6, curb: 0.15 });
    const toWorld = (lat, lon) => ctx.city.toWorld(lat, lon);
    const set = buildRoutes(S.net, places, toWorld);
    S.failed = set.failed;
    if (set.failed.length) console.warn('[boats] routes not built:', set.failed.join(', '));
    // the hydrofoils' way out to the west
    let meteor = null;
    if (places.meteor) {
      const a = toWorld(places.meteor.pier[0], places.meteor.pier[1]);
      const b = toWorld(places.meteor.west[0], places.meteor.west[1]);
      const ok = (e) => S.net.navigable(e) && S.net.width(e) >= 90;
      const ha = S.net.nearest(a.x, a.z, 400, ok), hb = S.net.nearest(b.x, b.z, 600, ok);
      if (ha && hb) {
        const pa = S.net.pointAt(ha.e, ha.s), pb = S.net.pointAt(hb.e, hb.s);
        const r = S.net.buildRoute([pa, pb], { closed: false, ok, lane: (e, w) => laneFor(w), id: 'meteor', step: 2 });
        if (r) meteor = { id: 'meteor', label: 'Метеор', route: r, types: ['meteor'], weights: [1], weight: 0, night: false, def: { types: ['meteor'] } };
      }
    }
    S.meteor = meteor;

    // vessel models and bridges, both in workers
    const urls = chunkKeys(ctx, set.routes.concat(meteor ? [meteor] : [])).map((k) => ctx.city.chunkUrl(k));
    const pBridges = ctx.workers.call('boats.bridges', { urls });
    const pModels = ctx.workers.call('boats.models', {});
    const track = (p, label) => (ctx.engine && ctx.engine.busy ? ctx.engine.busy.track(p, label) : p);
    const [br, models] = await Promise.all([track(pBridges, 'boats: bridges'), track(pModels, 'boats: models')]);
    S.net.addBridges(br.bridges || []);
    if (br.failed) console.warn(`[boats] ${br.failed} chunk files with bridges failed to load`);
    for (const e of set.routes) {
      // refreshTypes is in routes.js: types that fit under every bridge
      const { refreshTypes } = await import('./boats/routes.js');
      refreshTypes(e);
    }
    if (meteor) meteor.route.updateCrossings();
    S.routes = set.routes;
    const shore = water && water.shoreDistanceAt ? (x, z) => water.shoreDistanceAt(x, z) : null;
    const { landings, calls } = buildLandings(S.net, S.routes, places, toWorld, shore);
    S.landings = landings;
    const stations = flotillaStations(S.net, water, places.flotilla);
    let foilAt = 600;
    if (meteor) {
      for (const c of meteor.route.crossings) if (/Благовещенский/.test(c.name)) foilAt = c.s + 180;
    }
    S.moored = mooredShips(ctx, S.net, S.routes, places);
    const obstacles = landings.map((L) => ({ x: L.x, z: L.z, hx: L.hx, hz: L.hz, length: L.length, beam: L.beam, landing: L }));
    for (const m of S.moored) obstacles.push({ x: m.x, z: m.z, hx: m.hx, hz: m.hz, length: m.t.length, beam: m.t.beam, landing: null });
    S.sim = new BoatSim({
      routes: S.routes,
      stops: calls,
      seed: 7,
      obstacles,
      stations,
      meteor,
      meteorFoilAt: foilAt,
      water: {
        heightAt: water && water.heightAt ? (x, z) => water.heightAt(x, z) : null,
        addWake: water && water.addWake ? (x, z, o) => water.addWake(x, z, o) : null,
      },
    });
    const capacity = 260 + landings.length + S.moored.length + stations.length;
    S.batch = new BoatBatch(ctx, models, { capacity, names: BOAT_NAMES });
    S.models = models;
    S.sim.onAdd = (b) => {
      b.inst = S.batch.add(b.t.id, 1);
      b.lod = 1;
      b.rideSeat = models[b.t.id][0].rideSeat || 0;
    };
    S.sim.onRemove = (b) => {
      if (b.inst >= 0) S.batch.remove(b.inst);
      b.inst = -1;
      const h = S.loops.get(b);
      if (h) {
        h.stop(0.5);
        S.loops.delete(b);
      }
    };
    // static: pontoons and moored ships
    for (const L of landings) {
      const t = TYPES[L.type];
      const id = S.batch.add(t.id, 0);
      const yaw = Math.atan2(-L.hx, -L.hz);
      // the pontoon model has its water side at +X: turn it so +X points to the water
      const sx = -L.hz, sz = L.hx; // right of the long axis
      const flip = sx * L.nx + sz * L.nz < 0;
      const hue = [0x1d3f8a, 0xb3262a, 0x1d6a4a, 0xf2f1ec, 0x22314d][Math.abs(hashKey(L.key)) % 5];
      S.statics.push({ id, t, x: L.x, z: L.z, yaw: flip ? yaw + Math.PI : yaw, look: { hull: 0x2a2e33, band: hue, name: 0, seed: hashKey(L.key) & 1023, bits: BITS.NAV | BITS.BULBS, occupancy: 0 }, L });
    }
    for (const m of S.moored) {
      m.inst = S.batch.add(m.t.id, 0);
      S.statics.push({ id: m.inst, t: m.t, x: m.x, z: m.z, yaw: Math.atan2(-m.hx, -m.hz), look: { hull: 0xf4f4f0, band: 0x1d3f8a, name: 0, seed: hashKey(m.label) & 1023, bits: BITS.NAV | BITS.SALOON | BITS.BULBS, occupancy: 0 }, m });
    }
    S.rideObj = new Object3D();
    S.rideObj.matrixAutoUpdate = false;
    S.rideObj.name = 'boat-ride';
    S.offs.push(ctx.events.on('player:teleport', (e) => {
      // a jump to another place fills the water around at once; a step ashore from a boat does not
      if (!e || !S.lastP || Math.hypot(e.x - S.lastP.x, e.z - S.lastP.z) > 300) S.warm = true;
    }));
    S.offs.push(ctx.events.on('player:detach', (e) => {
      if (e && e.object === S.rideObj) endRide(ctx, false);
    }));
    S.offs.push(ctx.events.on('settings:changed', () => {}));
    // the interact key: board or leave a boat (ui.js claimInteract, else our own key handler)
    const onInteract = () => interact(ctx);
    if (ctx.ui && ctx.ui.claimInteract) S.offs.push(ctx.ui.claimInteract(onInteract));
    else if (ctx.input && ctx.input.onAction) S.offs.push(ctx.input.onAction('interact', onInteract));
    if (ctx.ui && ctx.ui.describeAction) ctx.ui.describeAction('interact', 'Сесть на теплоход у причала и сойти с него', 'Город');
    S.ready = true;
    ctx.world.boats = api;
  },

  update(dt, ctx) {
    if (!S.ready) return;
    const t0 = performance.now();
    const env = ctx.env;
    const hours = env.time ?? 12;
    const doy = env.dayOfYear ?? 180;
    const wind = env.windSpeed ?? (env.wind ? Math.hypot(env.wind.x, env.wind.z) : 0);
    const weather = weatherFactor({ rain: env.rain || 0, wind, fog: env.fogAmount || 0, sun: env.night < 0.2 && (env.cloudCover ?? 0.5) < 0.3 ? 1 : 0 });
    const p = ctx.player.position;
    ctx.camera.getWorldDirection(_dir);
    const radius = setting(ctx, 'boats.distance', 1200);
    const density = setting(ctx, 'boats.density', 1);
    const detail = setting(ctx, 'boats.detail', 180);
    const water = ctx.world.water;
    // the landings near the player get a boat calling
    S.lastService -= dt;
    if (S.lastService <= 0) {
      S.lastService = 1;
      serviceLandings(ctx, p);
    }
    const frozen = water && water.frozenAt ? water.frozenAt(p.x, p.z) : false;
    S.sim.update(Math.min(dt, 0.25), {
      hours,
      doy,
      weather,
      wind,
      px: p.x,
      pz: p.z,
      fx: _dir.x,
      fz: _dir.z,
      radius,
      density: frozen ? 0 : density,
      warm: S.warm,
    });
    S.warm = false;
    S.lastP = S.lastP || { x: 0, z: 0 };
    S.lastP.x = p.x;
    S.lastP.z = p.z;
    // draw
    const B = S.batch;
    const r2 = radius * radius;
    B.glowBegin();
    const night = env.night || 0;
    for (const b of S.sim.boats) {
      if (b.inst < 0) continue;
      const dx = b.x - p.x, dz = b.z - p.z;
      const d2 = dx * dx + dz * dz;
      const vis = d2 < r2 * 1.1;
      B.setVisible(b.inst, vis);
      if (!vis) continue;
      const big = b.t.length > 25 ? 1.8 : 1;
      B.setLod(b.inst, d2 < detail * detail * big * big || b.ridden ? 0 : 1);
      B.set(b.inst, b.x, b.y, b.z, b.yaw, b.pitch, b.roll, lookOf(b, env, hours, doy, weather));
      if (night > 0.08) {
        compose(b, _m);
        B.glowAdd(b.t.id, _m, 3, b.t.id === 'moika' ? 4 : 3, 1);
      }
    }
    // pontoons and moored ships: float on the waves
    const month = monthOfDoy(doy);
    for (const s of S.statics) {
      const dx = s.x - p.x, dz = s.z - p.z;
      const d2 = dx * dx + dz * dz;
      const present = !s.m || !s.m.months || s.m.months.includes(month);
      const season = s.L ? inSeason(s.L.kind === 'neva' ? 'river' : 'canal', doy) || s.L.kind === 'neva' : true;
      const vis = present && season && d2 < r2 * 1.5;
      B.setVisible(s.id, vis);
      if (!vis) continue;
      const y = (water && water.heightAt ? water.heightAt(s.x, s.z) : -2.6) - (s.t.id === 'pontoon' || s.t.id === 'stage' ? 0.1 : 0);
      const roll = water && water.heightAt ? Math.sin(env.uniforms.uTime.value * 0.9 + s.x * 0.1) * 0.006 * s.t.roll * 5 : 0;
      B.set(s.id, s.x, y, s.z, s.yaw, 0, roll, (s.look.bits = night > 0.1 ? BITS.NAV | BITS.SALOON | BITS.BULBS : BITS.NAV, s.look));
      B.setLod(s.id, d2 < detail * detail * 2.5 ? 0 : 1);
      if (night > 0.08) {
        _e.set(0, s.yaw, 0, 'YXZ');
        _q.setFromEuler(_e);
        _m.compose(_v.set(s.x, y, s.z), _q, new Vector3(1, 1, 1));
        B.glowAdd(s.t.id, _m, 3, 4, 0.8);
      }
    }
    B.glowEnd(night, ctx.renderer && ctx.renderer.domElement ? ctx.renderer.domElement.height : 720);
    updateRide(ctx, dt);
    updateHint(ctx, p);
    updateSound(ctx, p);
    S.updateMs = S.updateMs * 0.9 + (performance.now() - t0) * 0.1;
  },

  dispose() {
    const ctx = S.ctx;
    if (S.riding && ctx && ctx.player) ctx.player.detach();
    for (const off of S.offs) if (typeof off === 'function') off();
    S.offs = [];
    for (const h of S.loops.values()) h.stop(0.1);
    S.loops.clear();
    if (S.batch) S.batch.dispose();
    S.batch = null;
    S.sim = null;
    S.ready = false;
    if (ctx && ctx.world.boats === api) ctx.world.boats = null;
  },
};

function hashKey(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function monthOfDoy(doy) {
  const starts = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let m = 1;
  for (let i = 0; i < 12; i++) if (doy > starts[i]) m = i + 1;
  return m;
}

/* ------------------------------------------------------------------------------------------------ trip */

/** Boats call at the landings the player is near (so a trip can start there). */
function serviceLandings(ctx, p) {
  const sim = S.sim;
  sim.service.clear();
  for (const L of S.landings) {
    if (Math.hypot(L.x - p.x, L.z - p.z) < 140) sim.service.add(L.key);
  }
  if (!sim.service.size) return;
  for (const b of sim.boats) {
    if (b.mode !== MODE.RUN || !b.r || b.ridden) continue;
    if (!['fontanka', 'moika', 'neva', 'banquet', 'taxi', 'launch'].includes(b.t.id)) continue;
    const list = sim.stops[b.r.id];
    if (!list) continue;
    for (const c of list) {
      if (!sim.service.has(c.landing.key)) continue;
      const ahead = b.r.route.wrap(c.s - b.s);
      if (ahead > 60 + b.t.length && ahead < 1500 && (!b.stop || b.r.route.wrap(b.stop.s - b.s) > ahead)) b.stop = c;
    }
  }
}

/** The boat waiting at a landing nearest to the player, within reach of its gangway. */
function boardable(p) {
  let best = null, bd = 30;
  for (const b of S.sim.boats) {
    if (b.mode !== MODE.MOORED || !S.models[b.t.id][0].ride) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z) - b.t.length * 0.3;
    if (d < bd) (bd = d), (best = b);
  }
  return best;
}

function interact(ctx) {
  if (!S.ready) return false;
  if (S.riding) {
    leave(ctx);
    return true;
  }
  const b = boardable(ctx.player.position);
  if (!b) return false;
  return board(ctx, b);
}

function board(ctx, b) {
  b = b || boardable(ctx.player.position);
  if (!b || !ctx.player || !ctx.player.attachTo) return false;
  const model = S.models[b.t.id][0];
  if (!model.ride) return false;
  S.riding = b;
  b.ridden = true;
  b.hold = false;
  S.boardedAt = b.stop;
  S.leaveAtStop = true;
  // start the seat where the player stands (in the boat's frame) and slide onto it
  compose(b, _m);
  S.rideObj.matrix.copy(_m);
  S.rideObj.matrixWorld.copy(_m);
  _mi.copy(_m).invert();
  const p = ctx.player.position;
  _v.set(p.x, p.y, p.z).applyMatrix4(_mi);
  S.rideFrom = { x: _v.x, y: _v.y, z: _v.z };
  S.rideT = 0;
  ctx.player.attachTo(S.rideObj, { x: _v.x, y: _v.y, z: _v.z }, { turn: true });
  // a boat with the player waits a little longer at the landing
  b.wait = Math.max(b.wait, 12);
  if (ctx.ui && ctx.ui.toast) ctx.ui.toast(`Вы на борту «${BOAT_NAMES[b.look.name] || ''}». E — сойти на ближайшем причале`, { id: 'boat', ms: 5000 });
  ctx.events.emit('boats:board', { boat: b });
  return true;
}

function leave(ctx) {
  const b = S.riding;
  if (!b) return;
  if (b.mode === MODE.MOORED) {
    endRide(ctx, true);
    return;
  }
  S.leaveAtStop = true;
  S.wantLeave = true;
  if (ctx.ui && ctx.ui.toast) ctx.ui.toast('Сойдём на следующем причале', { id: 'boat', ms: 3000 });
}

/** End the ride; `land`: put the player ashore by the landing. */
function endRide(ctx, land) {
  const b = S.riding;
  S.riding = null;
  S.wantLeave = false;
  if (!b) return;
  b.ridden = false;
  if (land && ctx.player.attachment && ctx.player.attachment.object === S.rideObj) {
    const L = b.stop && b.stop.landing;
    ctx.player.detach();
    if (L) {
      // ashore: up the descent behind the pontoon
      const x = L.x - L.nx * (L.beam / 2 + 4.5), z = L.z - L.nz * (L.beam / 2 + 4.5);
      // facing the water, to see the boat go (teleport takes compass degrees)
      ctx.player.teleport({ x, z, yaw: (Math.atan2(L.nx, -L.nz) * 180) / Math.PI });
    }
  }
  ctx.events.emit('boats:leave', { boat: b });
}

function updateRide(ctx, dt) {
  const b = S.riding;
  if (!b) return;
  if (b.dead || !S.sim.boats.includes(b)) {
    endRide(ctx, false);
    if (ctx.player.attachment && ctx.player.attachment.object === S.rideObj) ctx.player.detach();
    return;
  }
  compose(b, S.rideObj.matrix);
  S.rideObj.matrixWorld.copy(S.rideObj.matrix);
  const a = ctx.player.attachment;
  if (a && a.object === S.rideObj) {
    const model = S.models[b.t.id][0];
    const eye = ctx.player.eyeHeight || 1.6;
    const tx = model.ride[0], ty = model.ride[1] - eye, tz = model.ride[2];
    S.rideT = Math.min(1, S.rideT + dt / 1.6);
    const k = S.rideT * S.rideT * (3 - 2 * S.rideT);
    const f = S.rideFrom;
    a.offset.set(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k + Math.sin(k * Math.PI) * 0.25, f.z + (tz - f.z) * k);
    ctx.player.followAttachment(0);
    if (ctx.player.syncCamera) ctx.player.syncCamera();
  }
  // get off at the next landing
  if (b.mode === MODE.MOORED && b.stop !== S.boardedAt && S.leaveAtStop) {
    S.mooredFor = (S.mooredFor || 0) + dt;
    if (S.mooredFor > 2.5) {
      S.mooredFor = 0;
      endRide(ctx, true);
    }
  } else S.mooredFor = 0;
  if (b.mode === MODE.RUN && S.boardedAt && b.stop === S.boardedAt) S.boardedAt = null;
}

function updateHint(ctx, p) {
  if (!ctx.ui || !ctx.ui.toast) return;
  if (S.riding) return;
  const b = boardable(p);
  const key = b ? `b${b.id}` : '';
  if (key && key !== S.hintKey) {
    const kind = b.t.id === 'taxi' ? 'водное такси' : b.t.length > 25 ? 'теплоход' : 'катер';
    ctx.ui.toast(`E — сесть на ${kind} «${BOAT_NAMES[b.look.name] || ''}»: ${b.r.label}`, { id: 'boat', ms: 4000 });
  }
  S.hintKey = key;
}

/* ----------------------------------------------------------------------------------------------- sound */

/** Engines of the nearest boats, horns on departure, the wash of a passing boat on the wall (ctx.audio). */
function updateSound(ctx, p) {
  const A = ctx.audio;
  // [audio] defensive: the audio system may be absent or still locked
  if (!A || typeof A.loopOn !== 'function') return;
  // the four nearest boats under way get an engine (kept in a fixed array: no garbage per frame)
  const keep = S.keep || (S.keep = [null, null, null, null]);
  const kd = S.keepD || (S.keepD = [0, 0, 0, 0]);
  for (let k = 0; k < 4; k++) (keep[k] = null), (kd[k] = 180);
  for (const b of S.sim.boats) {
    const dx = b.x - p.x, dz = b.z - p.z;
    const d = Math.hypot(dx, dz);
    if (b.horn) {
      b.horn = 0;
      if (d < 1500 && typeof A.playAt === 'function') A.playAt('boat.horn', { x: b.x, y: b.y + 3, z: b.z }, { gain: b.t.length > 25 ? 1 : 0.6, rate: b.t.length > 25 ? 0.8 : 1.1, travel: true });
    }
    // its wake reaches the wall by the player once the boat is past: a few slaps
    if (d < 45 && b.v > 1.2 && !b.washed && b !== S.riding && typeof A.playAt === 'function') {
      if (dx * b.hx + dz * b.hz < -b.t.length * 0.5) {
        b.washed = true;
        const k = Math.min(1, 12 / Math.max(6, d));
        A.playAt('boat.wash', { x: p.x + dx * 0.15, y: p.y - 1, z: p.z + dz * 0.15 }, { gain: (0.5 + Math.min(1, b.v / 5) * 0.5) * k, delay: 1.5 });
      }
    } else if (d > 80) b.washed = false;
    if (d >= 180 || b.v <= 0.05) continue;
    for (let k = 0; k < 4; k++) {
      if (d < kd[k]) {
        for (let j = 3; j > k; j--) (keep[j] = keep[j - 1]), (kd[j] = kd[j - 1]);
        keep[k] = b;
        kd[k] = d;
        break;
      }
    }
  }
  for (const [b, h] of S.loops) {
    if (!keep.includes(b)) {
      h.stop(0.6);
      S.loops.delete(b);
    }
  }
  for (const b of keep) {
    if (!b) continue;
    let h = S.loops.get(b);
    if (!h) {
      const pos = { x: 0, y: 0, z: 0 };
      h = A.loopOn('boat.engine', () => {
        pos.x = b.x - b.hx * b.t.length * 0.4;
        pos.y = b.y + 0.5;
        pos.z = b.z - b.hz * b.t.length * 0.4;
        return pos;
      }, { gain: b.t.length > 25 ? 1 : 0.7 });
      if (!h) continue;
      S.loops.set(b, h);
    }
    if (h.setRate) h.setRate(0.6 + Math.min(1.2, b.v / 4) * (b.t.length > 25 ? 0.7 : 1));
  }
}

/* ------------------------------------------------------------------------------------------------- API */

const api = {
  get ready() {
    return S.ready;
  },
  get sim() {
    return S.sim;
  },
  get net() {
    return S.net;
  },
  get routes() {
    return S.routes;
  },
  get landings() {
    return S.landings;
  },
  get batch() {
    return S.batch;
  },
  get riding() {
    return S.riding;
  },
  board(b) {
    return board(S.ctx, b);
  },
  leave() {
    return leave(S.ctx);
  },
  /** Put the traffic in its steady state around the player now (after a jump in time or place). */
  warm() {
    S.warm = true;
  },
  stats() {
    const sim = S.sim;
    if (!sim) return { ready: false };
    let moored = 0, station = 0, visible = 0;
    for (const b of sim.boats) {
      if (b.mode === MODE.MOORED) moored++;
      if (b.mode === MODE.STATION) station++;
    }
    for (const r of S.batch.inst.values()) if (r.visible) visible++;
    const byType = {};
    for (const b of sim.boats) byType[b.t.id] = (byType[b.t.id] || 0) + 1;
    return {
      ready: S.ready,
      boats: sim.boats.length,
      moored,
      flotilla: station,
      visibleInstances: visible,
      triangles: S.batch.triangles(),
      glowPoints: S.batch.glowCount,
      landings: S.landings.length,
      routes: S.routes.map((e) => `${e.id}:${e.types.join('/')}`),
      failedRoutes: S.failed,
      riding: S.riding ? S.riding.id : null,
      updateMs: Math.round(S.updateMs * 1000) / 1000,
      byType,
      sim: { ...sim.stats },
    };
  },
};

export default system;
