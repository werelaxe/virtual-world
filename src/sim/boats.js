/**
 * System `boats`: the water traffic (life.md 8) and the boat trip. Excursion boats on the rivers and canals, Neva ships,
 * small craft and water taxis, the hydrofoils of the Palace pier, landing pontoons and ships that never move, the night
 * flotilla before Palace Bridge and the convoy of cargo ships through the open bridges, paddle boards on summer
 * mornings; and from every landing a trip round the rivers and canals the player can take.
 *
 * Parts (src/sim/boats/):
 * - where things are in each city: `boats` of the city module (src/cities/spb/boats.js); `types.js` the vessels; `schedule.js` hours, months, weather;
 * - `network.js` the water graph; `fairway.js` the survey (a worker reads the water, the bridges and the banks of the
 *   baked tiles and lays lanes no wall, pier or vault touches), `lanes.js` those lanes, `links.js` the ways off them;
 * - `sim.js` the traffic on the lanes (DOM-free);
 * - `kit.js`, `figures.js`, `models.js` the vessels (built in a worker), `batch.js` the renderer, `spray.js`;
 * - `deck.js` what of a pontoon the player walks on, `guide.js` what the guide says.
 *
 * The survey and the models take some seconds in the workers; the start of the city does not wait for them.
 *
 * API: `ctx.world.boats`:
 * ```js
 * const B = ctx.world.boats;
 * B.ready;                       // the lanes are laid, traffic is running
 * await B.loaded;                // resolves when that is so
 * B.near(x, z, r, out);          // boats within r: fills out[k] = { x, z, hx, hz, speed, length }, returns how many
 * B.sim.boats; B.landings;       // Boat[] (sim.js), pontoons
 * B.board(boat?); B.leave();     // board the boat lying at the player's landing; get off (at the next landing)
 * B.riding;                      // the boat the player is on, or null
 * B.stats();
 * ```
 * Settings: `boats.density`, `boats.distance`, `boats.detail`. Events: `boats:ready`, `boats:board` `{ boat }`,
 * `boats:leave` `{ boat }`.
 */
import { Object3D, Matrix4, Vector3, Quaternion, Euler } from 'three';
import { WaterNet } from './boats/network.js';
import { fairwayInput, makeLanes } from './boats/lanes.js';
import { theCity } from '../cities/index.js';
import { TYPES, BOAT_NAMES } from './boats/types.js';
import { BoatSim, MODE, waterwayPoints } from './boats/sim.js';
import { BoatBatch, BITS } from './boats/batch.js';
import { Spray } from './boats/spray.js';
import { Guide, News } from './boats/guide.js';
import { pontoonSolids, onPontoon } from './boats/deck.js';
import { steadyWind, weatherFactor, inSeason, hourFactor } from './boats/schedule.js';

const LEVEL = -2.6;
const ONE = new Vector3(1, 1, 1);
/** Bands of the pontoons: the companies of the canals. */
const HUES = [0x1d3f8a, 0xb3262a, 0x1d6a4a, 0x1f5fa8, 0x22314d];
/** Types that carry strings of lamps. */
const FESTIVE = new Set(['fontanka', 'moika', 'neva', 'banquet', 'restaurant', 'frigate', 'cruise', 'pontoon', 'pontoonS', 'stage', 'cargo', 'barque', 'corvette', 'sweeper', 'submarine', 'catamaran']);

const fresh = () => ({
  ctx: null,
  net: null,
  plan: null,
  landings: [],
  sim: null,
  batch: null,
  spray: null,
  models: null,
  guide: null,
  ready: false,
  dead: false,
  offs: [],
  statics: [],
  solids: new Set(),
  storeVersion: -1,
  warm: true,
  riding: null,
  rideObj: null,
  rideT: 0,
  rideFrom: null,
  /** the trip: metres at the start, landing it began at, landing asked for */
  trip: null,
  /** Hints given already: key -> the time until which they count as read; and the clock of it. */
  told: new News(),
  simT: 0,
  loops: new Map(),
  updateMs: 0,
  serviceT: 0,
  hours: -1,
  rate: 1,
  last: { x: 0, z: 0, set: false },
  survey: null,
  q: { hours: 12, doy: 180, weather: 1, wind: 0, px: 0, pz: 0, eye: 5, fx: 0, fz: -1, radius: 1200, density: 1, rate: 1, warm: false },
});
let S = fresh();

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
    description: 'Расстояние, на котором у лодок прозрачные окна, скамейки и пассажиры как на улице; вчетверо дальше они проще',
    category: 'Жизнь города',
    type: 'range',
    min: 15,
    max: 150,
    step: 5,
    unit: 'м',
    default: 42,
    presets: { low: 18, medium: 30, high: 42, ultra: 80 },
  });
}

function setting(ctx, key, def) {
  const v = ctx.settings && ctx.settings.get ? ctx.settings.get(key) : undefined;
  return v === undefined || v === null ? def : v;
}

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

/** A transform for the batch, the lamps and the ride object. */
function compose(b, out) {
  _e.set(b.pitch, b.yaw, -b.roll, 'YXZ');
  _q.setFromEuler(_e);
  _v.set(b.x, b.y, b.z);
  return out.compose(_v, _q, ONE);
}

/* -------------------------------------------------------------------------------------------- loading */

/** The shore field of the water, one channel, for the part of the city the routes run through. */
async function shoreField(ctx, tiles) {
  const water = ctx.world.water;
  const f = water && water.fieldReady ? await water.fieldReady : null;
  if (!f || !tiles.length) return null;
  const T = ctx.city.tileSize;
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const [i, j] of tiles) {
    i0 = Math.min(i0, i);
    i1 = Math.max(i1, i);
    j0 = Math.min(j0, j);
    j1 = Math.max(j1, j);
  }
  const x0 = Math.max(0, Math.floor((i0 * T - f.minE) / f.pixel));
  const x1 = Math.min(f.width, Math.ceil(((i1 + 1) * T - f.minE) / f.pixel));
  const y0 = Math.max(0, Math.floor((f.maxN - (j1 + 1) * T) / f.pixel));
  const y1 = Math.min(f.height, Math.ceil((f.maxN - j0 * T) / f.pixel));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return null;
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, a = y * w, b = ((y + y0) * f.width + x0) * 2; x < w; x++, a++, b += 2) data[a] = f.data[b];
  return { data, width: w, height: h, minE: f.minE + x0 * f.pixel, maxN: f.maxN - y0 * f.pixel, pixel: f.pixel };
}

/** The water graph; on a slow machine `nav` is still loading when the systems after it start. */
async function waterGraph(ctx, my) {
  for (let k = 0; k < 600 && !my.dead; k++) {
    const nav = ctx.world.nav;
    if (nav && nav.water && (nav.water.nodeCount || nav.water.nodeX)) return nav;
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error('no water graph in nav');
}

/** How the workers take the two long tasks of the start: after the tiles of the city, and with time to finish. */
const TASK = { priority: -5, timeout: 300000 };

/** Survey the water and build the models in the workers, then put the boats on it. */
async function load(ctx, my) {
  const city = ctx.city;
  const places = await theCity().boats();
  const nav = await waterGraph(ctx, my);
  if (my.dead) return;
  const water = ctx.world.water;
  my.net = new WaterNet(nav.water, { names: nav.names, waterLevel: (water && water.level) ?? LEVEL, curb: 0.15 });
  const input = fairwayInput(my.net, places, (lat, lon) => city.toWorld(lat, lon), { tileSize: city.tileSize });
  if (input.failed.length) console.warn('[boats] routes not laid:', input.failed.join(', '));
  const urls = {};
  for (const [i, j] of input.tiles) {
    const k = city.chunkKeyOf(i, j);
    if (!urls[k] && city.hasChunk(k)) urls[k] = city.chunkUrl(k);
  }
  const field = await shoreField(ctx, input.tiles);
  if (my.dead) return;
  const [res, models] = await Promise.all([
    ctx.workers.call('boats.fairway', { input, places, urls, chunkTiles: city.chunkTiles, tileSize: city.tileSize, curb: 0.15, waterLevel: my.net.waterLevel ?? LEVEL, field }, TASK),
    ctx.workers.call('boats.models', {}, TASK),
  ]);
  if (my.dead) return;
  if (res.failed.length) console.warn(`[boats] ${res.failed.length} chunk files could not be read for the lanes`);
  my.plan = res.plan;
  my.survey = { tiles: res.tiles, ms: res.ms };
  const lanes = makeLanes(res.plan, input, places);
  nameLandings(res.plan, lanes);
  my.landings = res.plan.landings;
  my.sim = new BoatSim({
    lanes,
    landings: res.plan.landings,
    calls: res.plan.calls,
    links: res.links,
    km: waterwayPoints(my.net),
    seed: 7,
    water: {
      isWater: water && water.isWater ? (x, z) => water.isWater(x, z) : null,
      heightAt: water && water.heightAt ? (x, z) => water.heightAt(x, z) : null,
      addWake: water && water.addWake ? (x, z, o) => water.addWake(x, z, o) : null,
      wakeTrail: water && water.wakeTrail ? (id, x, z, dx, dz, o) => water.wakeTrail(id, x, z, dx, dz, o) : null,
      wakeReach: water && water.wakeTrail ? () => water.wakeReach : null,
    },
  });
  my.models = models;
  my.batch = new BoatBatch(ctx, models, { capacity: 420 + my.landings.length, names: BOAT_NAMES });
  my.spray = new Spray(ctx);
  my.sim.onAdd = (b) => {
    b.inst = my.batch.add(b.t.id, 2);
    b.rideSeat = models[b.t.id][0].rideSeat || 0;
    b.rideFront = models[b.t.id][0].rideFront || 0;
  };
  my.sim.onRemove = (b) => {
    if (b.inst >= 0) my.batch.remove(b.inst);
    b.inst = -1;
    const h = my.loops.get(b);
    if (h) {
      h.stop(0.5);
      my.loops.delete(b);
    }
  };
  addStatics(my, res.plan);
  my.warm = true;
  my.ready = true;
  ctx.events.emit('boats:ready', {});
}

/** Where a waterway is said to be («на Фонтанке»). */
const ON = { Фонтанка: 'на Фонтанке', Мойка: 'на Мойке', 'Крюков канал': 'на Крюковом канале', 'канал Грибоедова': 'на канале Грибоедова' };

/** A landing without a name of its own is known by the bridge next to it. */
function nameLandings(plan, lanes) {
  for (const l of plan.landings) {
    const m = /^Причал: (.+)$/.exec(l.label);
    if (!m) continue;
    let best = '';
    let bd = 260;
    for (const r of Object.values(lanes)) {
      const L = r.lane;
      for (const c of L.crossings) {
        if (!c.name) continue;
        const i = L.index(c.s0);
        if (L.names[L.name[i]] !== m[1]) continue;
        const d = Math.hypot(L.x[i] - l.x, L.z[i] - l.z);
        if (d < bd) (bd = d), (best = c.name);
      }
    }
    l.label = `Причал ${ON[m[1]] || m[1]}${best ? `, ${best}` : ''}`;
  }
}

/** Pontoons, the pier of the hydrofoils and the ships that do not move (life.md 8.5). */
function addStatics(my, plan) {
  const put = (t, x, z, hx, hz, look, more) => {
    my.statics.push({ id: my.batch.add(t.id, 2), t, x, z, yaw: Math.atan2(-hx, -hz), phase: (hashKey(`${Math.round(x)},${Math.round(z)}`) % 628) / 100, look: { hull: 0xf4f4f0, band: 0x1d3f8a, name: 0, seed: 0, bits: BITS.NAV, occupancy: 0, ...look }, months: null, landing: null, float: t.pontoon ? 0.2 : 0.35, ...more });
  };
  for (const l of plan.landings) {
    const h = hashKey(l.key);
    put(TYPES[l.type], l.x, l.z, l.hx, l.hz, { band: HUES[h % HUES.length], seed: h & 1023 }, { landing: l, season: l.kind === 'neva' ? 'river' : 'canal' });
  }
  for (const m of plan.moored) {
    if (m.key === 'meteor-pier' || m.key === 'catamaran-pier') {
      // the pontoon between the wall and the foils
      const t = TYPES.pontoon;
      const w = m.quay;
      if (!w) continue;
      const d = w.gap - 0.35 - t.beam / 2;
      // its water side (+x, right of the heading) to the river
      const f = -m.hz * w.nx + m.hx * w.nz > 0 ? 1 : -1;
      put(t, w.x + w.nx * d, w.z + w.nz * d, m.hx * f, m.hz * f, { band: 0x1f5fa8, seed: 77 }, { season: 'meteor', pier: true });
      continue;
    }
    const h = hashKey(m.key);
    put(TYPES[m.type], m.x, m.z, m.hx, m.hz, { band: m.type === 'restaurant' ? 0x1d6a4a : 0x1d3f8a, name: h % 24, seed: h & 1023 }, { months: m.months, days: m.days });
  }
}

/** The guide comes aboard with the first passenger. */
async function hireGuide(ctx, my) {
  const water = ctx.world.water;
  if (!my.guide) {
    const list = await sights(ctx);
    if (!my.guide) my.guide = new Guide(list, water && water.isWater ? (x, z) => water.isWater(x, z) : null);
  }
  my.guide.start();
}

/** The landmarks the guide can name: where they stand by the models, what they are by landmarks-info.json. */
async function sights(ctx) {
  const L = ctx.world.landmarks;
  let info = null;
  try {
    info = await ctx.city.fetchJson('landmarks-info.json');
  } catch {
    return [];
  }
  const at = new Map((ctx.city.landmarks || []).map((l) => [l.id, l]));
  const out = [];
  for (const id in info) {
    const m = L && L.get ? L.get(id) : null;
    const c = at.get(id);
    let x, z;
    if (m) ({ x, z } = m);
    else if (c && c.lat) ({ x, z } = ctx.city.toWorld(c.lat, c.lon));
    else continue;
    out.push({ id, x, z, radius: m ? m.radius || 20 : 30, height: m ? m.height || 15 : 20, name: info[id].name, year: info[id].year, architect: info[id].architect });
  }
  return out;
}

/* --------------------------------------------------------------------------------------------- system */

const system = {
  id: 'boats',
  deps: ['tiles', 'nav', 'water'],

  async init(ctx) {
    S = fresh();
    const my = S;
    my.ctx = ctx;
    // (a city without boats has no settings for them either)
    if (!theCity().boats) return;
    defineSettings(ctx.settings);
    my.rideObj = new Object3D();
    my.rideObj.matrixAutoUpdate = false;
    my.rideObj.name = 'boat-ride';
    my.offs.push(ctx.events.on('player:teleport', (e) => {
      // a jump to another place fills the water around at once; a step ashore from a boat does not
      if (!e || !my.last.set || Math.hypot(e.x - my.last.x, e.z - my.last.z) > 250) my.warm = true;
    }));
    my.offs.push(ctx.events.on('player:detach', (e) => {
      if (e && e.object === my.rideObj && my.riding) endRide(ctx, false);
    }));
    const onInteract = () => interact(ctx);
    if (ctx.ui && ctx.ui.claimInteract) my.offs.push(ctx.ui.claimInteract(onInteract, () => S.ready && !!(S.riding || boardable(ctx.player.position))));
    else if (ctx.input && ctx.input.onAction) my.offs.push(ctx.input.onAction('interact', onInteract));
    if (ctx.ui && ctx.ui.describeAction) ctx.ui.describeAction('interact', 'Сесть на теплоход у причала и сойти с него', 'Город');
    ctx.world.boats = api;
    // the city does not wait for the boats
    const p = load(ctx, my).catch((err) => {
      console.error('[boats] not started:', err);
    });
    my.loaded = p;
    if (ctx.engine && ctx.engine.busy) ctx.engine.busy.track(p, 'boats');
  },

  update(dt, ctx) {
    if (!S.ready) return;
    const t0 = performance.now();
    const env = ctx.env;
    const p = ctx.player.position;
    const q = S.q;
    query(ctx, q, dt, p);
    S.serviceT -= dt;
    if (S.serviceT <= 0) {
      S.serviceT = 1;
      serviceLandings(q, p);
    }
    S.sim.update(Math.min(dt, 0.25), q);
    S.warm = false;
    const t1 = performance.now();
    S.simMs = (S.simMs || 0) * 0.95 + (t1 - t0) * 0.05;
    draw(ctx, dt, env, p, q);
    updateRide(ctx, dt);
    updateHint(ctx, dt, p);
    updateSound(ctx, p);
    S.updateMs = S.updateMs * 0.95 + (performance.now() - t0) * 0.05;
  },

  dispose() {
    const ctx = S.ctx;
    S.dead = true;
    if (S.riding && ctx && ctx.player) ctx.player.detach();
    for (const off of S.offs) if (typeof off === 'function') off();
    for (const h of S.loops.values()) h.stop(0.1);
    if (ctx && ctx.world.tiles && ctx.world.tiles.query) for (const id of S.solids) ctx.world.tiles.query.removeSolids(id);
    if (S.batch) S.batch.dispose();
    if (S.spray) S.spray.dispose();
    if (ctx && ctx.world.boats === api) ctx.world.boats = null;
    S = fresh();
  },
};

/** What the traffic has to know about this moment. */
function query(ctx, q, dt, p) {
  const env = ctx.env;
  const hours = env.time ?? 12;
  // how fast the clock runs, and whether it was set to another hour
  if (S.hours >= 0 && dt > 0) {
    const d = ((hours - S.hours + 36) % 24) - 12;
    if (Math.abs(d) > 0.2 || (S.doy !== undefined && S.doy !== env.dayOfYear)) S.warm = true;
    else S.rate += (Math.max(1, Math.min(600, (d * 3600) / dt)) - S.rate) * Math.min(1, dt * 2);
  }
  S.hours = hours;
  S.doy = env.dayOfYear;
  ctx.camera.getWorldDirection(_dir);
  const water = ctx.world.water;
  const wind = steadyWind(env, ctx.world.weather);
  q.hours = hours;
  q.doy = env.dayOfYear ?? 180;
  q.wind = wind;
  q.weather = weatherFactor({ rain: env.rain || 0, wind, fog: env.fogAmount || 0, sun: env.night < 0.2 && (env.cloudCover ?? 0.5) < 0.3 ? 1 : 0 });
  q.px = p.x;
  q.pz = p.z;
  q.eye = ctx.camera.position.y - LEVEL;
  q.fx = _dir.x;
  q.fz = _dir.z;
  q.radius = setting(ctx, 'boats.distance', 1200);
  q.density = water && water.frozenAt && water.frozenAt(p.x, p.z) ? 0 : setting(ctx, 'boats.density', 1);
  q.rate = S.rate;
  q.warm = S.warm;
  S.last.x = p.x;
  S.last.z = p.z;
  S.last.set = true;
}

/** Light bits of a vessel. */
function lights(t, night, rain) {
  let bits = BITS.NAV;
  if (night > 0.1 || rain > 0.5) bits |= BITS.SALOON;
  if (night > 0.1 && FESTIVE.has(t.id)) bits |= BITS.BULBS;
  return bits;
}

function draw(ctx, dt, env, p, q) {
  const B = S.batch;
  const water = ctx.world.water;
  const night = env.night || 0;
  const rain = env.rain || 0;
  const r2 = q.radius * q.radius * 1.15;
  // the camera, not the feet: from a bridge or the air what counts is the eye
  const c = ctx.camera.position;
  const detail = setting(ctx, 'boats.detail', 42);
  // blankets are given out when it is not warm on the water (life.md 8.1): evenings, spring and autumn, wind
  const warm = q.doy > 165 && q.doy < 235;
  const cold = !warm || q.hours > 20.5 || q.hours < 9 || q.wind > 6 || rain > 0.1 ? BITS.COLD : 0;
  const height = ctx.renderer && ctx.renderer.domElement ? ctx.renderer.domElement.height : 720;
  const level = (t, d2) => {
    // (the tall ships and the warships are looked at from across the river)
    const n = detail * (t.moored && t.length > 60 && t.id !== 'cruise' ? 2.6 : t.length > 25 ? 1.7 : t.length < 12 ? 0.8 : 1);
    // (a Neva ship at the close level is 150 000 triangles, nearly all of it her passengers: from 55 metres on)
    const c = t.length > 25 && B.tris[t.id][0] > 1e5 ? n * 0.77 : n;
    return d2 < c * c ? 0 : d2 < n * n * 16 ? 1 : 2;
  };
  B.glowBegin(c);
  for (const b of S.sim.boats) {
    if (b.inst < 0) continue;
    const dx = b.x - c.x, dz = b.z - c.z;
    const d2 = dx * dx + dz * dz;
    const vis = d2 < r2 * (b.t.length > 60 ? 2 : 1);
    B.setVisible(b.inst, vis);
    if (!vis) continue;
    // (a boat keeps its level until it is a little past the border)
    const was = B.inst.get(b.inst).lod;
    let lod = level(b.t, d2);
    if (lod > was) lod = level(b.t, d2 * 0.85);
    B.setLod(b.inst, b.ridden ? 0 : lod);
    const L = b.look;
    L.bits = lights(b.t, night, rain) | cold;
    L.hiddenSeat = b.ridden ? b.rideSeat || 0 : 0;
    L.frontSeat = b.ridden ? b.rideFront || 0 : 0;
    B.set(b.inst, b.x, b.y, b.z, b.yaw, b.pitch, b.roll, L);
    if (night > 0.08) B.glowAdd(b.t.id, compose(b, _m), 3, lod === 0 ? 1 : lod === 1 ? 2 : 3, 1);
    S.spray.emit(dt, b, c.x, c.z);
  }
  // pontoons and ships that do not move ride on the waves
  const month = monthOfDoy(q.doy);
  const time = env.uniforms && env.uniforms.uTime ? env.uniforms.uTime.value : 0;
  const crowd = Math.min(1, hourFactor(q.hours) * 1.15) * q.weather;
  for (const s of S.statics) {
    const dx = s.x - c.x, dz = s.z - c.z;
    const d2 = dx * dx + dz * dz;
    const there = (!s.months || s.months.includes(month)) && (!s.days || (q.doy >= s.days[0] && q.doy <= s.days[1])) && (!s.season || s.season === 'river' || inSeason(s.season, q.doy));
    if (s.landing) solid(ctx, s, there && d2 < 160 * 160);
    const vis = there && d2 < r2 * 1.5;
    B.setVisible(s.id, vis);
    if (!vis) continue;
    const y = LEVEL + ((water && water.heightAt ? water.heightAt(s.x, s.z) : LEVEL) - LEVEL) * s.float;
    const roll = Math.sin(time * 0.9 + s.phase) * 0.004 * (s.t.roll ?? 0.3);
    const L = s.look;
    L.bits = lights(s.t, night, rain);
    if (s.landing) L.occupancy = (s.landing.people ?? 0.35) * crowd;
    else if (s.pier) L.occupancy = 0.5 * crowd;
    else L.occupancy = q.hours > 11 && q.hours < 23.9 ? 0.55 : 0;
    const was = B.inst.get(s.id).lod;
    let lod = level(s.t, d2);
    if (lod > was) lod = level(s.t, d2 * 0.85);
    B.setLod(s.id, lod);
    B.set(s.id, s.x, y, s.z, s.yaw, 0, roll, L);
    if (night > 0.08) {
      _e.set(0, s.yaw, -roll, 'YXZ');
      _m.compose(_v.set(s.x, y, s.z), _q.setFromEuler(_e), ONE);
      B.glowAdd(s.t.id, _m, 3, lod === 0 ? 1 : 4, 0.8);
    }
  }
  B.glowEnd(night, height);
  S.spray.update(dt, height);
}

/** The deck of a pontoon can be walked on while it is there. */
function solid(ctx, s, on) {
  const store = ctx.world.tiles && ctx.world.tiles.query;
  if (!store || !store.addSolids) return;
  const id = `boats:${s.landing.key}`;
  const has = S.solids.has(id);
  if (on === has) return;
  if (on) {
    const g = s.solids || (s.solids = pontoonSolids(s.landing, LEVEL));
    store.addSolids(id, s.x, s.z, g.segs, g.segGrid, g.tris, g.triGrid);
    S.solids.add(id);
  } else {
    store.removeSolids(id);
    S.solids.delete(id);
  }
}

/* ----------------------------------------------------------------------------------------------- trip */

/** The landing the player stands at (on the pontoon or on the steps to it). */
function landingAt(p, m = 7) {
  for (const l of S.landings) if (Math.abs(l.x - p.x) < 40 && Math.abs(l.z - p.z) < 40 && onPontoon(l, p.x, p.z, m)) return l;
  return null;
}

/** A boat comes to the landing the player is at. */
function serviceLandings(q, p) {
  const sim = S.sim;
  sim.service.clear();
  if (S.riding) return;
  const l = landingAt(p, 14);
  if (!l || q.density <= 0) return;
  if (!inSeason(l.kind === 'neva' ? 'river' : 'canal', q.doy) || q.hours < 9.5 || q.hours > 23) return;
  sim.service.add(l.key);
  sim.serve(l, q);
}

/** The boat lying at the landing where the player stands. */
function boardable(p) {
  if (S.riding) return null;
  const l = landingAt(p);
  if (!l || !l.reserved) return null;
  for (const b of S.sim.boats) if (b.id === l.reserved && b.mode === MODE.MOORED && S.models[b.t.id][0].ride) return b;
  return null;
}

function interact(ctx) {
  if (!S.ready) return false;
  if (S.riding) {
    leave(ctx);
    return true;
  }
  const b = boardable(ctx.player.position);
  return b ? board(ctx, b) : false;
}

const nameOf = (b) => BOAT_NAMES[b.look.name] || '';

function board(ctx, b) {
  b = b || boardable(ctx.player.position);
  if (!b || !ctx.player || !ctx.player.attachTo) return false;
  if (!S.models[b.t.id][0].ride) return false;
  S.riding = b;
  b.ridden = true;
  S.trip = { way: b.way, home: b.call ? b.call.landing : null, away: false, want: null, ending: false, lies: 0 };
  hireGuide(ctx, S);
  // from where the player stands (in the boat's frame) onto the seat
  compose(b, _m);
  S.rideObj.matrix.copy(_m);
  S.rideObj.matrixWorld.copy(_m);
  _mi.copy(_m).invert();
  const p = ctx.player.position;
  _v.set(p.x, p.y, p.z).applyMatrix4(_mi);
  S.rideFrom = { x: _v.x, y: _v.y, z: _v.z };
  S.rideT = 0;
  ctx.player.attachTo(S.rideObj, { x: _v.x, y: _v.y, z: _v.z }, { turn: true });
  // (it casts off soon: nobody likes to wait at the pier)
  if (b.mode === MODE.MOORED) b.timer = Math.min(25, Math.max(b.timer, 8));
  toast(ctx, `Вы на борту «${nameOf(b)}». ${b.r ? b.r.label : ''}`, 'boat', 7000);
  ctx.events.emit('boats:board', { boat: b });
  return true;
}

function toast(ctx, text, id, ms) {
  if (ctx.ui && ctx.ui.toast) ctx.ui.toast(text, { id, ms });
}

/** Ask to be put ashore: now at a landing, else at the next one. */
function leave(ctx) {
  const b = S.riding;
  if (!b) return;
  if (b.mode === MODE.MOORED && b.call) {
    endRide(ctx, true);
    return;
  }
  const n = S.sim.stopNext(b);
  if (!n) {
    toast(ctx, 'Здесь сойти негде: до ближайшего причала далеко', 'boat', 3000);
    return;
  }
  S.trip.want = n.landing;
  toast(ctx, `Сойдём на следующем причале. ${n.landing.label}`, 'boat', 4000);
}

/** End the ride; `land`: put the player ashore on the pontoon. */
function endRide(ctx, land) {
  const b = S.riding;
  S.riding = null;
  S.trip = null;
  if (!b) return;
  b.ridden = false;
  for (const l of S.landings) if (l.kept === b.id) l.kept = 0;
  const a = ctx.player.attachment;
  if (land && a && a.object === S.rideObj) {
    const l = b.call && b.call.landing;
    ctx.player.detach();
    if (l) {
      // on the pontoon by the steps, facing the water, to see the boat go (teleport takes compass degrees)
      const back = Math.min(l.step.sh, l.length / 2 - 2);
      const x = l.x - l.hx * back - l.nx * 0.2, z = l.z - l.hz * back - l.nz * 0.2;
      ctx.player.teleport({ x, y: LEVEL + 0.56, z, mode: 'walk', yaw: (Math.atan2(l.nx, -l.nz) * 180) / Math.PI, pitch: 0 });
    }
    if (b.mode === MODE.MOORED) b.timer = Math.max(b.timer, 6);
  }
  ctx.events.emit('boats:leave', { boat: b });
}

function updateRide(ctx, dt) {
  const b = S.riding;
  if (!b) return;
  const a = ctx.player.attachment;
  if (b.dead || b.inst < 0) {
    endRide(ctx, false);
    if (a && a.object === S.rideObj) ctx.player.detach();
    return;
  }
  compose(b, S.rideObj.matrix);
  S.rideObj.matrixWorld.copy(S.rideObj.matrix);
  if (a && a.object === S.rideObj) {
    const ride = S.models[b.t.id][0].ride;
    const eye = ctx.player.eyeHeight || 1.6;
    S.rideT = Math.min(1, S.rideT + dt / 1.8);
    const k = S.rideT * S.rideT * (3 - 2 * S.rideT);
    const f = S.rideFrom;
    a.offset.set(f.x + (ride[0] - f.x) * k, f.y + (ride[1] - eye - f.y) * k + Math.sin(k * Math.PI) * 0.25, f.z + (ride[2] - f.z) * k);
    ctx.player.followAttachment(0);
    if (ctx.player.syncCamera) ctx.player.syncCamera();
  }
  const T = S.trip;
  if (b.mode === MODE.RUN && b.way - T.way > 120) T.away = true;
  // asked for, or once round: ashore as soon as it lies
  if (T.away && b.mode === MODE.MOORED && b.call && (T.want === b.call.landing || T.ending)) {
    T.lies += dt;
    if (T.lies > 2.5) {
      endRide(ctx, true);
      return;
    }
  }
  if (!T.ending && !T.want && b.r && b.r.lane.closed && !b.call) {
    // once round: back to the landing it began at, or the next one where there is room
    const left = b.r.lane.length - (b.way - T.way);
    if (T.home && left < 900) S.sim.keep(T.home, b);
    const n = left < 700 ? (left > 150 ? T.home && S.sim.stopNext(b, 900, T.home) : S.sim.stopNext(b)) : null;
    if (n) {
      T.ending = true;
      toast(ctx, `Наша прогулка подходит к концу. ${n.landing.label}`, 'boat-guide', 8000);
    }
  }
  if (b.mode === MODE.RUN && S.guide) {
    const line = S.guide.update(dt, b);
    if (line) {
      toast(ctx, line, 'boat-guide', 7500);
      murmur(ctx, b);
    }
  }
}

function updateHint(ctx, dt, p) {
  if (!ctx.ui || !ctx.ui.toast) return;
  S.simT += dt;
  const b = S.riding;
  if (b) {
    // a landing comes near: one can get off there
    if (S.trip.want || S.trip.ending || b.mode !== MODE.RUN) return;
    const n = S.sim.landingAhead(b, 260);
    if (n && S.told.tell(n.landing, S.simT, 30)) {
      toast(ctx, `E — сойти. ${n.landing.label}, ${Math.round(n.ahead / 10) * 10} м`, 'boat', 6000);
    }
    return;
  }
  const at = boardable(p);
  if (at) {
    if (!S.told.tell(at.id, S.simT, 90)) return;
    const kind = at.t.id === 'taxi' ? 'водное такси' : at.t.length > 12 ? 'теплоход' : 'катер';
    toast(ctx, `E — сесть на ${kind} «${nameOf(at)}». ${at.r ? at.r.label : ''}`, 'boat', 5000);
    return;
  }
  const l = landingAt(p, 3);
  if (!l || !S.sim.service.has(l.key)) return;
  let c = null;
  if (l.reserved) for (const o of S.sim.boats) if (o.id === l.reserved) c = o;
  if (!S.told.tell(c ? -c.id : l.key, S.simT, 90)) return;
  toast(ctx, c ? `${l.label}. Подходит «${nameOf(c)}»` : `${l.label}. Ближайший теплоход скоро подойдёт`, 'boat', 5000);
}

/* ----------------------------------------------------------------------------------------------- sound */

/** A sound that may not exist yet in the library (soundsWanted): silent then. */
function has(A, name) {
  return typeof A.has === 'function' ? A.has(name) : true;
}

const _at = { x: 0, y: 0, z: 0 };
const _opt = { gain: 1, rate: 1, travel: true, delay: 0 };

function playAt(A, name, x, y, z, gain, rate = 1, delay = 0) {
  if (typeof A.playAt !== 'function' || !has(A, name)) return;
  _at.x = x;
  _at.y = y;
  _at.z = z;
  _opt.gain = gain;
  _opt.rate = rate;
  _opt.delay = delay;
  A.playAt(name, _at, _opt);
}

/** The loudspeaker of the guide while he speaks. */
function murmur(ctx, b) {
  if (ctx.audio) playAt(ctx.audio, 'boat.guide', b.x + b.hx * b.t.length * 0.3, b.y + 1.6, b.z + b.hz * b.t.length * 0.3, 1);
}

/** Engines of the nearest boats, horns, the wash of a passing boat on the wall (ctx.audio). */
function updateSound(ctx, p) {
  const A = ctx.audio;
  if (!A || typeof A.loopOn !== 'function') return;
  // the four nearest boats under way get an engine (kept in fixed arrays: no garbage per frame)
  const keep = S.keep || (S.keep = [null, null, null, null]);
  const kd = S.keepD || (S.keepD = [0, 0, 0, 0]);
  for (let k = 0; k < 4; k++) (keep[k] = null), (kd[k] = 220);
  for (const b of S.sim.boats) {
    const dx = b.x - p.x, dz = b.z - p.z;
    const d = Math.hypot(dx, dz);
    if (b.horn) {
      b.horn = 0;
      const big = b.t.length > 60;
      const name = big && has(A, 'boat.horn.deep') ? 'boat.horn.deep' : 'boat.horn';
      if (d < (b.t.length > 25 ? 1500 : 260)) playAt(A, name, b.x, b.y + 3, b.z, b.t.length > 25 ? 1 : 0.45, big ? 0.7 : b.t.length > 25 ? 0.85 : 1.15);
    }
    // its wake reaches the wall by the player once the boat is past: a few slaps
    if (d < 45 && b.v > 1.2 && !b.washed && b !== S.riding) {
      if (dx * b.hx + dz * b.hz < -b.t.length * 0.5) {
        b.washed = true;
        const k = Math.min(1, 12 / Math.max(6, d));
        playAt(A, 'boat.wash', p.x + dx * 0.15, p.y - 1, p.z + dz * 0.15, (0.5 + Math.min(1, b.v / 5) * 0.5) * k, 1, 1.5);
      }
    } else if (d > 80) b.washed = false;
    if (b.v <= 0.05 || b.t.sup) continue;
    // a big ship is heard from further off
    const e = b.t.length > 60 ? d * 0.4 : d;
    for (let k = 0; k < 4; k++) {
      if (e >= kd[k]) continue;
      for (let j = 3; j > k; j--) (keep[j] = keep[j - 1]), (kd[j] = kd[j - 1]);
      keep[k] = b;
      kd[k] = e;
      break;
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
    const big = b.t.length > 60;
    let h = S.loops.get(b);
    if (!h) {
      const name = big && has(A, 'boat.cargo') ? 'boat.cargo' : 'boat.engine';
      if (!has(A, name)) continue;
      const pos = { x: 0, y: 0, z: 0 };
      h = A.loopOn(name, () => {
        pos.x = b.x - b.hx * b.t.length * 0.4;
        pos.y = b.y + 0.5;
        pos.z = b.z - b.hz * b.t.length * 0.4;
        return pos;
      }, { gain: big ? 1.4 : b.t.length > 25 ? 1 : 0.7 });
      if (!h) continue;
      S.loops.set(b, h);
    }
    if (h.setRate) h.setRate(big ? 0.5 : 0.6 + Math.min(1.2, b.v / 4) * (b.t.length > 25 ? 0.7 : 1));
  }
}

/* ------------------------------------------------------------------------------------------------- API */

const api = {
  get ready() {
    return S.ready;
  },
  get loaded() {
    return S.loaded || Promise.resolve();
  },
  get sim() {
    return S.sim;
  },
  get net() {
    return S.net;
  },
  get plan() {
    return S.plan;
  },
  get landings() {
    return S.landings;
  },
  get batch() {
    return S.batch;
  },
  get models() {
    return S.models;
  },
  /** Pontoons and the ships that do not move. */
  get statics() {
    return S.statics;
  },
  get riding() {
    return S.riding;
  },
  get guide() {
    return S.guide;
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
  /** One step of the traffic by hand, for tools (the ride at many times the speed of the clock). */
  step(dt) {
    if (!S.ready) return;
    S.q.warm = false;
    S.q.hours = (S.q.hours + dt / 3600) % 24;
    if (S.riding) {
      S.q.px = S.riding.x;
      S.q.pz = S.riding.z;
    }
    S.sim.update(dt, S.q);
    for (const b of S.sim.boats) S.spray.emit(dt, b, S.q.px, S.q.pz);
    S.spray.fly(dt);
  },
  /**
   * The boats within `r` metres of a point.
   * @param {number} x @param {number} z @param {number} r
   * @param {Object[]} out its entries are reused: `{ x, z, hx, hz, speed, length }`
   * @returns {number} how many
   */
  near(x, z, r, out) {
    if (!S.ready) return 0;
    let n = 0;
    for (const b of S.sim.boats) {
      const dx = b.x - x, dz = b.z - z;
      if (dx * dx + dz * dz > r * r) continue;
      const o = out[n] || (out[n] = {});
      o.x = b.x;
      o.z = b.z;
      o.hx = b.hx;
      o.hz = b.hz;
      o.speed = b.v;
      o.length = b.t.length;
      n++;
    }
    return n;
  },
  stats() {
    const sim = S.sim;
    if (!S.ready) return { ready: false };
    const mode = {};
    const names = Object.keys(MODE);
    const byType = {};
    const on = {};
    for (const b of sim.boats) {
      const m = names[b.mode].toLowerCase();
      mode[m] = (mode[m] || 0) + 1;
      byType[b.t.id] = (byType[b.t.id] || 0) + 1;
      if (b.mode === MODE.RUN) on[b.on] = (on[b.on] || 0) + 1;
    }
    let visible = 0;
    const lods = [0, 0, 0];
    for (const r of S.batch.inst.values()) if (r.visible) visible++, lods[r.lod]++;
    return {
      ready: true,
      boats: sim.boats.length,
      mode,
      byType,
      on,
      visible,
      lods,
      triangles: S.batch.triangles(),
      glowPoints: S.batch.glowCount,
      spray: S.spray.alive,
      landings: S.landings.length,
      riding: S.riding ? S.riding.id : null,
      updateMs: Math.round(S.updateMs * 1000) / 1000,
      simMs: Math.round((S.simMs || 0) * 1000) / 1000,
      survey: S.survey,
      sim: { ...sim.stats },
    };
  },
};

export default system;
