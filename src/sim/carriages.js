/**
 * System `carriages`: the horse-drawn carriages of the centre (life.md §5): open carriages, "Cinderella" coaches
 * and, when snow lies, sleighs, behind one horse or a matched pair, waiting at their stands (Palace Square
 * first) and taking visitors round the centre along real streets, never on Nevsky; the player can ride one.
 *
 * - Models: carriages/horse.js (the horse with its harness, two levels) and carriages/vehicles.js (landau,
 *   coach, sleigh with the driver, passengers, lamps, hood, reins and traces), built in a worker
 *   (`carriages.build`), drawn by four instanced draws (carriages/render.js): horses and vehicles near (with
 *   shadows, 2 more draws in the shadow pass) and far. Horses walk and trot with planted hooves (gait.js), the
 *   wheels roll by the distance, the body sways on its springs (turnout.js).
 * - Service: carriages/sim.js (stands from city.json `sim.carriages.stops`, rides, hours, season, weather,
 *   signals, occupancy `MOVER.CARRIAGE`), routes in carriages/route.js.
 * - Ride: at a stand, E boards the nearest waiting carriage (a loop of 10-15 minutes); E again asks the driver to
 *   pull up and lets you off; at the end of the ride you step off at the stand.
 * - Sound: every hoof strike as it lands (`horse.hoof`, louder on setts), harness bells (`harness.bells`), iron
 *   tyres (`carriage.wheels`), a snort now and then (`horse.snort`).
 *
 * Public API: `ctx.world.carriages`
 * ```js
 * const C = ctx.world.carriages;
 * C.stats()          // counts, triangles, draw calls, ms of update (ms, msAvg, msMax)
 * C.list()           // [{ id, state: 'wait'|'drive'|'off', x, z, v, street, type, horses, live, red }]
 * C.stands           // [{ name, label, x, z, places: [{x, z, yaw}] }]
 * C.lineup([{ type: 'landau'|'coach'|'sleigh', horses: 1|2, x, z, yaw: compass degrees, gait: 'stand'|'walk'|'trot',
 *            speed, t: seconds of motion before the picture, seed, coat: 0..3, hood, passengers, lamps, rug,
 *            animate }])  // posed turnouts instead of the service; lineup(null) restores it
 * C.board() / C.alight() // what E does; C.riding: the carriage ridden, or null
 * C.sim              // the CarriageSim (carriages/sim.js)
 * ```
 * Settings (category «Движение»): `carriages.enabled`, `carriages.count`, `carriages.drawDistance`,
 * `carriages.detailDistance`, `carriages.sound`.
 *
 * Uses (without editing) the parked cars of the traffic system: the places of the stands are added to
 * `ctx.world.traffic.parked.stops` (the grid of points kept free of parked cars) and the rows are regenerated.
 */
import { Object3D } from 'three';
import { buildHorse } from './carriages/horse.js';
import { buildVehicle, VTYPE } from './carriages/vehicles.js';
import { packVehiclesData } from './carriages/pack.js';
import { HorseBatch, VehicleBatch, VP, VPOSE } from './carriages/render.js';
import { POSE } from './carriages/gait.js';
import { Turnout } from './carriages/turnout.js';
import { pickTurnout } from './carriages/catalog.js';
import { drawCrew, horseBreath } from './carriages/crew.js';
import { ABOARD_MID, aboardReady, airTemperature, crewsOf } from './people/aboard.js';
import { currentRelief } from '../world/relief.js';
import { CarriageSim, STATE, RIDE, NOSE, isWinter } from './carriages/sim.js';
import { theCity } from '../cities/index.js';

const CATEGORY = 'Движение';
/** Instances per batch: horses near / far, vehicles near / far. */
const CAP = { hn: 6, hf: 32, vn: 3, vf: 16 };
const TYPE_NAMES = ['landau', 'coach', 'sleigh'];
/** Seconds between two "E — сесть" hints. */
const HINT_EVERY = 0.6;
/** Metres from the middle of a waiting carriage within which E boards it. */
const BOARD_RADIUS = 4.2;
/** Turnouts with sound of every hoof; the wheels loops. */
const SOUND_TURNOUTS = 3;
const SOUND_RANGE = 70;
/** Triangles of all the turnouts drawn; beyond `BUDGET_FROM` metres the farthest are left out to keep it. */
const TRI_BUDGET = 90000;
const BUDGET_FROM = 120;

function defineSettings(settings) {
  const def = (d) => settings.define({ category: CATEGORY, ...d });
  def({
    key: 'carriages.enabled',
    label: 'Конные экипажи',
    description: 'Кареты, коляски и сани с лошадьми на стоянках и на прогулке по центру',
    type: 'bool',
    default: true,
  });
  def({
    key: 'carriages.count',
    label: 'Экипажи: сколько в городе',
    description: 'Сколько экипажей работает в центре (на стоянках и в пути)',
    type: 'range',
    min: 0,
    max: 12,
    step: 1,
    default: 8,
    presets: { low: 4, medium: 6, high: 8, ultra: 10 },
  });
  def({
    key: 'carriages.drawDistance',
    label: 'Экипажи: дальность прорисовки',
    description: 'Дальше этого расстояния экипажи не рисуются',
    type: 'range',
    min: 100,
    max: 600,
    step: 25,
    unit: 'м',
    default: 400,
    presets: { low: 200, medium: 300, high: 400, ultra: 500 },
  });
  def({
    key: 'carriages.detailDistance',
    label: 'Экипажи: подробная модель',
    description: 'Ближе этого расстояния экипажи рисуются подробно и с тенью',
    type: 'range',
    min: 10,
    max: 80,
    step: 5,
    unit: 'м',
    default: 40,
    presets: { low: 20, medium: 30, high: 40, ultra: 60 },
  });
  def({
    key: 'carriages.sound',
    label: 'Экипажи: звук',
    description: 'Цокот копыт, бубенцы, стук колёс, фырканье лошадей',
    type: 'bool',
    default: true,
  });
}

/* ------------------------------------------------------------------------------------- frustum test */

const _pv = new Float32Array(16);
const _planes = new Float32Array(24);
function framePlanes(cam, out) {
  cam.updateMatrixWorld();
  const e = cam.projectionMatrix.elements;
  const v = cam.matrixWorldInverse.elements;
  const m = _pv;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) m[c * 4 + r] = e[r] * v[c * 4] + e[4 + r] * v[c * 4 + 1] + e[8 + r] * v[c * 4 + 2] + e[12 + r] * v[c * 4 + 3];
  }
  const p = (i, x, y, z, w) => {
    const l = Math.hypot(x, y, z) || 1;
    out[i * 4] = x / l;
    out[i * 4 + 1] = y / l;
    out[i * 4 + 2] = z / l;
    out[i * 4 + 3] = w / l;
  };
  p(0, m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
  p(1, m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]);
  p(2, m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]);
  p(3, m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
  p(4, m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
  p(5, m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]);
}
function inPlanes(pl, x, y, z, r) {
  y += currentRelief().lift(x, z); // where a hill puts it (0 in a flat city)
  for (let i = 0; i < 24; i += 4) {
    if (i === 16) continue;
    if (pl[i] * x + pl[i + 1] * y + pl[i + 2] * z + pl[i + 3] < -r) return false;
  }
  return true;
}

/* -------------------------------------------------------------------------------------------- build */

async function buildGeometry(ctx) {
  try {
    const r = await ctx.workers.call('carriages.build', {}, { timeout: 120000, priority: 2 });
    if (r && r.horse && r.horse.length === 2 && r.vehicles && r.vehicles.length === 2) return { ...r, where: 'worker' };
  } catch (err) {
    console.warn('[carriages] worker build failed, building on the main thread:', err && err.message);
  }
  const horse = [buildHorse({ detail: true }), buildHorse({ detail: false })];
  const vehicles = [true, false].map((detail) => packVehiclesData([0, 1, 2].map((t) => buildVehicle(t, { detail }))));
  return { horse, vehicles, where: 'main' };
}

/* -------------------------------------------------------------------------------------------- state */

let state = null;
const _c = [0, 0];

function copy(from, i, to, j, n) {
  for (let k = 0; k < n; k++) to[j + k] = from[i + k];
}

/** Compass degrees (0 north, 90 east) to the turnout's heading (forward = (sin, cos)). */
const compassToYaw = (deg) => Math.PI - (deg * Math.PI) / 180;

function lineupTurnouts(s, list) {
  s.lineup = null;
  if (!list) return 0;
  const ctx = s.ctx;
  const out = [];
  const winter = isWinter(ctx.env.dayOfYear || 172);
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const type = typeof e.type === 'string' ? Math.max(0, TYPE_NAMES.indexOf(e.type)) : e.type || 0;
    const seed = e.seed !== undefined ? e.seed : 101 + i * 17.3;
    const spec = pickTurnout(seed, { snow: type === VTYPE.SLEIGH, winter });
    spec.type = type;
    const n = type === VTYPE.COACH ? 2 : type === VTYPE.SLEIGH ? 1 : e.horses === 2 || e.n === 2 ? 2 : e.horses === 1 || e.n === 1 ? 1 : spec.n;
    while (spec.horses.length < n) spec.horses.push({ ...spec.horses[0], seed: spec.horses[0].seed * 0.7 + 0.13 });
    spec.horses.length = n;
    spec.n = n;
    if (e.coat !== undefined) for (const h of spec.horses) h.coat = e.coat;
    if (e.costume !== undefined) {
      spec.costume = e.costume;
      spec.look[0] = e.costume;
    }
    const t = new Turnout(spec);
    t.state.hood = !!e.hood;
    t.state.passengers = e.passengers || 0;
    t.state.rug = !!e.rug;
    t.state.lamps = e.lamps ? 1 : 0;
    const v = e.gait === 'stand' ? 0 : e.speed || (e.gait === 'trot' ? 3.3 : 1.7);
    const yaw = compassToYaw(e.yaw || 0);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    // the given point is the middle of the turnout
    const L = t.length;
    const noseX = e.x + fx * (L / 2);
    const noseZ = e.z + fz * (L / 2);
    const T = e.t !== undefined ? e.t : 6;
    const dt = 1 / 60;
    const steps = Math.round(T / dt);
    const ground = (x, z) => s.ground(x, z);
    const it = { t, e, v, yaw, fx, fz, d: -v * T, noseX, noseZ, ground };
    for (let k = 0; k <= steps; k++) {
      it.d = -v * (T - k * dt);
      poseLineup(it, k === 0 ? 0 : dt);
    }
    out.push(it);
  }
  s.lineup = out;
  return out.length;
}

/** Move a line-up turnout to distance `it.d` along its line (0: the given pose). */
function poseLineup(it, dt) {
  const t = it.t;
  const nx = it.noseX + it.fx * it.d;
  const nz = it.noseZ + it.fz * it.d;
  const hx = nx - it.fx * NOSE;
  const hz = nz - it.fz * NOSE;
  const ax = hx - it.fx * t.T.hitch;
  const az = hz - it.fz * t.T.hitch;
  if (dt <= 0) t.place(ax, az, it.yaw, it.ground);
  else t.update(dt, ax, az, it.yaw, it.v, it.ground);
}

export default {
  id: 'carriages',
  deps: ['nav'],
  after: ['tiles', 'player', 'traffic', 'lamps'],

  async init(ctx) {
    // (a city without carriages has no settings for them either)
    if (!theCity().carriages) return;
    defineSettings(ctx.settings);
    const set = ctx.settings;
    const geo = await buildGeometry(ctx);
    const horsesNear = new HorseBatch(ctx, geo.horse[0], CAP.hn, { shadows: true });
    const horsesFar = new HorseBatch(ctx, geo.horse[1], CAP.hf, { shadows: false });
    const vehNear = new VehicleBatch(ctx, geo.vehicles[0], CAP.vn, { shadows: true, name: 'carriages-vehicles-near' });
    const vehFar = new VehicleBatch(ctx, geo.vehicles[1], CAP.vf, { shadows: false, name: 'carriages-vehicles-far' });
    horsesNear.mesh.name = 'carriages-horses-near';
    horsesFar.mesh.name = 'carriages-horses-far';
    const batches = [horsesNear, horsesFar, vehNear, vehFar];
    for (const b of batches) ctx.scene.add(b.mesh);
    // the light of the street lamps on the horses and the carriages
    const LL = ctx.world.lampLight;
    if (LL && typeof LL.apply === 'function') {
      for (const b of batches) {
        try {
          LL.apply(b.mesh.material);
        } catch (err) {
          console.warn('[carriages] lamp light not applied:', err && err.message);
        }
      }
    }

    const G = ctx.world.ground;
    const s = {
      ctx,
      geo,
      batches,
      horsesNear,
      horsesFar,
      vehNear,
      vehFar,
      sim: null,
      lineup: null,
      riding: null,
      anchor: new Object3D(),
      off: [],
      ms: 0,
      msAvg: 0,
      msMax: 0,
      drawn: 0,
      near: 0,
      far: 0,
      triangles: 0,
      visible: true,
      hintAt: 0,
      time: 0,
      seasonKey: '',
      seasonCheck: 0,
      unclaim: null,
      wheelLoops: [],
      lampSources: [],
      crews: [],
      ground: (x, z, y) => {
        if (!G) return 0;
        const h = G.heightAt(x, z, y);
        return Number.isFinite(h) ? h : 0;
      },
    };
    state = s;

    // the service (optional: without it the system still shows line-ups)
    const nav = ctx.world.nav;
    if (nav && !nav.empty && nav.streets && nav.streets.edgeCount) {
      try {
        const city = ctx.city;
        const conf = (city.sim && city.sim.carriages) || (city.manifest && city.manifest.sim && city.manifest.sim.carriages) || {};
        const stops = (conf.stops || []).map((st) => {
          if (st.e !== undefined) return { name: st.name, x: st.e, z: -st.n };
          const p = city.toWorld(st.lat, st.lon);
          return { name: st.name, x: p.x, z: p.z };
        });
        const grand = theCity().carriages.grand.map(([lat, lon, name]) => {
          const p = city.toWorld(lat, lon);
          return { x: p.x, z: p.z, name };
        });
        s.sim = new CarriageSim(nav, { stops, grand, seed: 1, ground: (x, z, y) => (G ? G.heightAt(x, z, y) : y) });
        s.sim.setFleet(set.get('carriages.count'));
        keepStandsFree(ctx, s.sim);
      } catch (err) {
        console.warn('[carriages] service unavailable:', err && err.message);
        s.sim = null;
      }
    }
    s.off.push(
      set.onChange('carriages.count', (v) => {
        if (!s.sim) return;
        s.sim.setFleet(v);
        if (!s.riding) s.sim.reset(ctx.env);
      }),
    );
    const ev = ctx.events;
    if (ev && typeof ev.on === 'function') {
      s.off.push(
        ev.on('player:detach', () => {
          if (s.riding && !s.leaving) endRide(s, false);
        }),
      );
    }

    const api = {
      get sim() {
        return s.sim;
      },
      /** The carriage the player rides, or null. */
      get riding() {
        return s.riding;
      },
      get stands() {
        if (!s.sim) return [];
        return s.sim.stands.map((st) => ({
          name: st.name,
          label: st.label,
          x: st.cx,
          z: st.cz,
          street: nav.streets.nameOf(st.de >> 1),
          places: st.x.map((x, i) => ({ x, z: st.z[i], yaw: st.yaw[i] })),
        }));
      },
      stats() {
        const sim = s.sim ? s.sim.counts() : null;
        return {
          carriages: sim ? sim.carriages : 0,
          waiting: sim ? sim.waiting : 0,
          moving: sim ? sim.moving : 0,
          drawn: s.drawn,
          near: s.near,
          far: s.far,
          triangles: Math.round(s.triangles),
          drawCalls: batches.filter((b) => b.mesh.visible).length,
          shadowDrawCalls: [horsesNear, vehNear].filter((b) => b.mesh.visible).length,
          ms: Math.round(s.ms * 1000) / 1000,
          msAvg: Math.round(s.msAvg * 1000) / 1000,
          msMax: Math.round(s.msMax * 1000) / 1000,
          geometryBuiltIn: geo.where,
          trianglesPerModel: {
            horse: [horsesNear.triangles, horsesFar.triangles],
            vehicles: [geo.vehicles[0].counts.map((c) => c / 3), geo.vehicles[1].counts.map((c) => c / 3)],
          },
          sim,
        };
      },
      list() {
        if (!s.sim) return [];
        const g = nav.streets;
        return s.sim.carriages.map((c) => ({
          id: c.id,
          state: c.state === STATE.WAIT ? 'wait' : c.state === STATE.DRIVE ? 'drive' : 'off',
          x: c.x,
          z: c.z,
          v: c.v,
          a: c.a,
          street: c.state === STATE.DRIVE ? g.nameOf(c.cur.de >> 1) : c.state === STATE.WAIT ? s.sim.stands[c.home].label : '',
          de: c.state === STATE.DRIVE ? c.cur.de : -1,
          lane: c.cur.lane,
          offset: c.cur.offset,
          type: TYPE_NAMES[c.spec.type],
          horses: c.spec.n,
          live: c.live,
          red: c.red,
          kind: c.kind,
          rider: c.rider,
        }));
      },
      lineup(list) {
        return lineupTurnouts(s, list);
      },
      board() {
        return board(s);
      },
      alight() {
        return alight(s);
      },
    };
    ctx.world.carriages = api;
    // the coachmen and the passengers, drawn with the crowd (people/aboard.js)
    const crew = {
      get count() {
        return s.crews.length * 3;
      },
      draw(R, eye) {
        const T = airTemperature(ctx);
        for (const t of s.crews) drawCrew(t, R, eye, T);
      },
      breath(B) {
        for (const t of s.crews) horseBreath(t, B);
      },
    };
    crewsOf(ctx).push(crew);
    s.off.push(() => {
      const l = crewsOf(ctx);
      if (l.includes(crew)) l.splice(l.indexOf(crew), 1);
    });
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    const t0 = performance.now();
    const set = ctx.settings;
    const enabled = !!set.get('carriages.enabled');
    if (enabled !== s.visible) {
      s.visible = enabled;
      if (!enabled) {
        for (const b of s.batches) {
          b.begin();
          b.end();
        }
        if (s.riding) endRide(s, true);
        stopSounds(s);
      }
    }
    if (!enabled) {
      s.crews.length = 0;
      return;
    }
    s.time += dt;
    const env = ctx.env;
    const cam = ctx.camera;
    const cp = cam.position;
    framePlanes(cam, _planes);
    const pl = ctx.player;
    const ppos = pl ? pl.position : cp;

    // the season decides the vehicles (sleighs on snow) and the stand sizes: start over when it changes
    if (s.sim && s.time >= s.seasonCheck) {
      s.seasonCheck = s.time + 5;
      const key = `${isWinter(env.dayOfYear || 172) ? 1 : 0}${(env.snowCover || 0) > 0.3 ? 1 : 0}`;
      if (s.seasonKey && key !== s.seasonKey && !s.riding) s.sim.reset(env);
      s.seasonKey = key;
    }

    // the service
    if (s.sim) {
      const walking = pl && pl.mode === 'walk' && !pl.attachment;
      s.view = s.view || { x: 0, z: 0, simRadius: 600, canSpawn: null, walker: null };
      const view = s.view;
      view.x = ppos.x;
      view.z = ppos.z;
      view.simRadius = Math.max(600, set.get('carriages.drawDistance') + 100);
      view.walker = walking ? ppos : null;
      view.canSpawn = view.canSpawn || ((x, z) => Math.hypot(x - cp.x, z - cp.z) > 220 || !inPlanes(_planes, x, 1.5, z, 8));
      s.sim.update(dt, env, view);
    }
    if (s.lineup) {
      for (const it of s.lineup) {
        if (it.e.animate && it.v > 0) {
          it.d += it.v * dt;
          poseLineup(it, dt);
        } else if (it.e.animate) poseLineup(it, dt);
      }
    }

    // the ride
    if (s.riding) followRide(s, dt);
    hints(s, ctx);

    // draw: the nearest few in detail with shadows, the rest simple
    const drawDist = set.get('carriages.drawDistance');
    const detail = set.get('carriages.detailDistance');
    const nearMax = detail >= 50 ? 3 : detail >= 25 ? 2 : 1;
    const lampsOn = env.lampsOn !== undefined ? env.lampsOn : env.night || 0;
    const items = s.items || (s.items = []);
    items.length = 0;
    if (s.lineup) {
      for (const it of s.lineup) items.push(it.t);
    } else if (s.sim) {
      const rain = env.rain || 0;
      const cold = env.temperature !== undefined ? env.temperature < 4 : isWinter(env.dayOfYear || 172);
      for (const c of s.sim.carriages) {
        if (c.state === STATE.OFF || !c.live) continue;
        const st = c.t.state;
        st.hood = rain > 0.03 || (c.state === STATE.WAIT && cold && c.seed % 1 < 0.5);
        st.passengers = c.rider ? Math.min(1, c.passengers) : c.passengers;
        st.rug = c.state === STATE.WAIT && cold;
        st.lamps = lampsOn;
        items.push(c.t);
      }
    }
    // (the people are figures of the crowd where one sees them close: carriages/crew.js)
    const people = aboardReady(ctx);
    s.crews.length = 0;
    // sort by distance (insertion: a handful)
    const dist = s.dist || (s.dist = []);
    dist.length = 0;
    for (const t of items) {
      t.centre(_c);
      dist.push(Math.hypot(_c[0] - cp.x, (t.ay || 0) + 1.2 - cp.y, _c[1] - cp.z));
    }
    const order = s.order || (s.order = []);
    order.length = 0;
    for (let i = 0; i < items.length; i++) order.push(i);
    order.sort((a, b) => dist[a] - dist[b]);
    for (const b of s.batches) b.begin();
    let near = 0;
    let far = 0;
    let tris = 0;
    const riding = s.riding ? s.riding.t : null;
    for (const i of order) {
      const t = items[i];
      const d = dist[i];
      if (d > drawDist) break;
      t.centre(_c);
      if (t !== riding && !inPlanes(_planes, _c[0], (t.ay || 0) + 1.4, _c[1], 6.5)) continue;
      const isNear = (d < detail || t === riding) && near < nearMax;
      const hb = isNear ? s.horsesNear : s.horsesFar;
      const vb = isNear ? s.vehNear : s.vehFar;
      if (hb.count + t.n > hb.capacity || vb.count >= vb.capacity) continue;
      const cost = t.n * hb.triangles + vb.packed.counts[t.type] / 3;
      // a crowd far off (a full stand and more passing) stays within the triangle budget
      if (!isNear && d > BUDGET_FROM && tris + cost > TRI_BUDGET) continue;
      const folk = people && d < ABOARD_MID && isNear;
      t.state.bodies = !folk;
      t.pack({ lamps: t.state.lamps });
      if (folk) s.crews.push(t);
      for (let h = 0; h < t.n; h++) copy(t.hpose, h * POSE, hb.data, hb.slot(), POSE);
      const o = vb.slot(t.type);
      const row = vb.data[o + VP.ROW];
      const cnt = vb.data[o + VP.COUNT];
      copy(t.vpose, 0, vb.data, o, VPOSE);
      vb.data[o + VP.ROW] = row;
      vb.data[o + VP.COUNT] = cnt;
      tris += cost;
      if (isNear) near++;
      else far++;
    }
    for (const b of s.batches) b.end();
    s.near = near;
    s.far = far;
    s.drawn = near + far;
    s.triangles = tris;

    // sound and the light of the carriage lamps
    if (s.sim && !s.lineup) {
      sounds(s, ctx, dt);
      carriageLamps(s, ctx, lampsOn);
    }

    const ms = performance.now() - t0;
    s.ms = ms;
    s.msAvg = s.msAvg * 0.95 + ms * 0.05;
    s.msMax = Math.max(s.msMax * 0.999, ms);
  },

  dispose() {
    const s = state;
    if (!s) return;
    for (const off of s.off) if (typeof off === 'function') off();
    if (s.unclaim) s.unclaim();
    if (s.riding) endRide(s, true);
    stopSounds(s);
    for (const h of s.lampSources) if (h && h.remove) h.remove();
    if (s.sim) s.sim.dispose();
    for (const b of s.batches) {
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
      b.dispose();
    }
    if (s.ctx.world.carriages) delete s.ctx.world.carriages;
    state = null;
  },
};

/* ---------------------------------------------------------------------------------------------- stands */

/** Keep the places of the stands free of parked cars (the traffic system's grid of kept-free points). */
function keepStandsFree(ctx, sim) {
  const traffic = ctx.world.traffic;
  const parked = traffic && traffic.parked;
  if (!parked) return;
  if (!parked.stops) parked.stops = { cell: 32, map: new Map() };
  const grid = parked.stops;
  for (const st of sim.stands) {
    // the grid keeps 15 m round each point free: points every 12 m along the row cover it
    const n = st.x.length;
    const first = [st.x[0], st.z[0]];
    const last = [st.x[n - 1], st.z[n - 1]];
    const len = Math.hypot(last[0] - first[0], last[1] - first[1]) + 8;
    const steps = Math.max(1, Math.ceil(len / 12));
    const hx = Math.sin(st.yaw[0]);
    const hz = Math.cos(st.yaw[0]);
    for (let k = 0; k <= steps; k++) {
      const x = first[0] - hx * ((k * len) / steps - 1);
      const z = first[1] - hz * ((k * len) / steps - 1);
      const key = Math.floor(x / grid.cell) * 65536 + Math.floor(z / grid.cell);
      let a = grid.map.get(key);
      if (!a) grid.map.set(key, (a = []));
      a.push(x, z);
    }
  }
  if (typeof parked.clear === 'function') parked.clear();
}

/* ----------------------------------------------------------------------------------------------- ride */

/** Where the rider's feet are in the body's frame (x left, z forward): a seat behind the driver, or the box. */
function seatOf(s, c) {
  const T = c.t.T;
  const eye = s.ctx.player && s.ctx.player.eyeHeight ? s.ctx.player.eyeHeight : 1.7;
  if (c.spec.type === VTYPE.COACH) return { x: -0.48, y: T.seat[1] + 0.8 - eye, z: T.seat[2] - 0.05 };
  // the right end of the rear seat, sitting up and leaning forward a little as a visitor does: from there the
  // horse's head and back show past the driver's right shoulder and over the rail of the box (eye 0.96 above the
  // cushion, 0.3 ahead of the seat point; at 0.8 and on the seat point the box rail and the driver hid the horse)
  const p = T.pass[1];
  return { x: p[0] - 0.3, y: p[1] + 0.96 - eye, z: p[2] + 0.3 };
}

function board(s) {
  const ctx = s.ctx;
  const pl = ctx.player;
  if (!s.sim || s.riding || !pl || typeof pl.attachTo !== 'function' || pl.mode !== 'walk' || s.lineup) return false;
  const c = s.sim.nearestWaiting(pl.position.x, pl.position.z, BOARD_RADIUS);
  if (!c) return false;
  if (!s.sim.depart(c, { rider: true, kind: RIDE.LOOP })) {
    toast(s, 'Извозчик пока не может ехать — попробуйте чуть позже', 2500);
    return true;
  }
  s.riding = c;
  placeAnchor(s, c);
  pl.attachTo(s.anchor, seatOf(s, c), { turn: true });
  // sit down facing the way the carriage goes
  if (typeof pl.setLook === 'function') pl.setLook(Math.PI - c.t.byaw, -0.06);
  const what = c.spec.type === VTYPE.COACH ? 'на козлах кареты, рядом с кучером' : c.spec.type === VTYPE.SLEIGH ? 'в санях' : 'в коляске';
  toast(s, `Вы едете ${what}: круг по центру минут на 10–15. E — попросить остановиться`, 5500);
  return true;
}

function alight(s) {
  const c = s.riding;
  if (!c) return false;
  if (c.v > 0.3 && c.state === STATE.DRIVE) {
    s.sim.halt(c);
    toast(s, 'Извозчик останавливается…', 2000);
    return true;
  }
  endRide(s, true);
  return true;
}

/** Keep the anchor on the carriage body (the rear axle frame, with the bob of the springs). */
function placeAnchor(s, c) {
  const t = c.t;
  const a = s.anchor;
  a.position.set(t.rx, t.ry + t.sway[0], t.rz);
  a.rotation.set(0, t.byaw, 0);
  a.updateMatrixWorld(true);
}

function followRide(s, dt) {
  const c = s.riding;
  placeAnchor(s, c);
  // stopped at the rider's request, or at the end of the ride: step off
  if (c.state === STATE.WAIT || (c.halting && c.v < 0.05 && c.haltT > 0.4)) {
    const end = c.state === STATE.WAIT;
    endRide(s, true);
    toast(s, end ? 'Приехали. Спасибо за прогулку!' : 'Вы сошли с экипажа', 2500);
  }
  void dt;
}

/** End the ride: off the attachment, onto the kerb side of the carriage. */
function endRide(s, place) {
  const c = s.riding;
  if (!c) return;
  const pl = s.ctx.player;
  s.riding = null;
  c.rider = false;
  c.halting = false;
  c.haltT = 0;
  if (pl && pl.attachment && typeof pl.detach === 'function') {
    s.leaving = true;
    pl.detach();
    s.leaving = false;
  }
  if (place && pl) {
    // beside the body on the right (the kerb), level with the seat
    const t = c.t;
    const cb = Math.cos(t.byaw);
    const sb = Math.sin(t.byaw);
    const px = -1.6;
    const pz = -0.2;
    const x = t.rx + px * cb + pz * sb;
    const z = t.rz - px * sb + pz * cb;
    const y = s.ground(x, z, t.ry + 1);
    pl.position.set(x, y + 0.05, z);
    if (pl.velocity) pl.velocity.set(0, 0, 0);
  }
}

function toast(s, text, ms) {
  const ui = s.ctx.ui;
  if (ui && typeof ui.toast === 'function') ui.toast(text, { id: 'carriages', ms });
}

function hints(s, ctx) {
  const ui = ctx.ui;
  if (ui && typeof ui.claimInteract === 'function' && !s.unclaim) {
    s.unclaim = ui.claimInteract(() => (s.riding ? alight(s) : board(s)));
  }
  if (s.riding || !s.sim || s.lineup || s.time < s.hintAt) return;
  s.hintAt = s.time + HINT_EVERY;
  const pl = ctx.player;
  if (!pl || pl.mode !== 'walk' || pl.attachment) return;
  const c = s.sim.nearestWaiting(pl.position.x, pl.position.z, BOARD_RADIUS);
  if (c) {
    const what = c.spec.type === VTYPE.COACH ? 'карету (на козлы, рядом с кучером)' : c.spec.type === VTYPE.SLEIGH ? 'сани' : 'коляску';
    toast(s, `E — сесть в ${what}: прогулка по центру`, 1400);
  }
}

/* ---------------------------------------------------------------------------------------------- sound */

const _pos = { x: 0, y: 0, z: 0 };

function stopSounds(s) {
  for (const w of s.wheelLoops) if (w.h) w.h.stop(0.3);
  s.wheelLoops.length = 0;
}

/** Hooves as they land, bells, the wheels, a snort now and then: for the few turnouts nearest the listener. */
function sounds(s, ctx, dt) {
  const A = ctx.audio;
  if (!A || typeof A.playAt !== 'function' || !ctx.settings.get('carriages.sound')) {
    stopSounds(s);
    return;
  }
  const lp = ctx.camera.position;
  const G = ctx.world.ground;
  const near = s.soundNear || (s.soundNear = []);
  near.length = 0;
  for (const c of s.sim.carriages) {
    if (c.state === STATE.OFF || !c.live) continue;
    const d = Math.hypot(c.x - lp.x, c.z - lp.z);
    c._sd = d;
    if (d < SOUND_RANGE) near.push(c);
  }
  near.sort((a, b) => a._sd - b._sd);
  if (near.length > SOUND_TURNOUTS) near.length = SOUND_TURNOUTS;
  const bells = typeof A.has === 'function' ? A.has('harness.bells') : false;
  for (const c of near) {
    const t = c.t;
    // the surface under the horses: setts ring, asphalt thuds, snow muffles
    let mat = 'asphalt';
    if (G && typeof G.materialAt === 'function' && (c._matT || 0) <= s.time) {
      c._matT = s.time + 0.7;
      c._mat = G.materialAt(c.x, c.z, c.y + 0.5);
    }
    mat = c._mat || mat;
    const snow = (ctx.env.snowCover || 0) > 0.3;
    const g0 = snow ? 0.3 : mat === 'setts' ? 1 : mat === 'slabs' ? 0.75 : 0.55;
    const rate = snow ? 0.7 : mat === 'setts' ? 1.05 : 0.88;
    for (let h = 0; h < t.n; h++) {
      const gait = t.gaits[h];
      const bits = gait.contacts;
      if (!bits) continue;
      for (let i = 0; i < 4; i++) {
        if (!(bits & (1 << i))) continue;
        const L = gait.legs[i];
        _pos.x = L.wx;
        _pos.y = L.wy + 0.05;
        _pos.z = L.wz;
        A.playAt('horse.hoof', _pos, { gain: g0 * (gait.g > 0.5 ? 1 : 0.8) * (0.85 + 0.3 * ((c.seed * 7 + i) % 1)), rate: rate * (0.95 + 0.1 * (((s.time * 13.7 + i) % 1) - 0.5)) });
        // the bells on the harness ring with the steps of the fore legs
        if (bells && i < 2 && h === 0) {
          _pos.y = L.wy + 1.6;
          A.playAt('harness.bells', _pos, { gain: gait.g > 0.5 ? 0.6 : 0.4 });
        }
      }
    }
    // a snort every 30-90 s
    c._snort = (c._snort === undefined ? 10 + 60 * ((c.seed * 3.1) % 1) : c._snort) - dt;
    if (c._snort <= 0) {
      c._snort = 30 + 60 * ((c.seed * 5.3 + s.time * 0.01) % 1);
      t.horseAt(0, _c);
      _pos.x = _c[0] + Math.sin(t.ayaw) * 1.2;
      _pos.y = (t.ay || 0) + 1.7;
      _pos.z = _c[1] + Math.cos(t.ayaw) * 1.2;
      A.playAt('horse.snort', _pos, { gain: 0.9 });
    }
  }
  // wheels: one loop per turnout of the near ones that rolls on wheels
  if (typeof A.loopOn !== 'function') return;
  const loops = s.wheelLoops;
  while (loops.length < SOUND_TURNOUTS) {
    const w = { pos: { x: 0, y: 0, z: 0 }, h: null };
    w.h = A.loopOn('carriage.wheels', () => w.pos, { gain: 0 });
    loops.push(w);
  }
  for (let k = 0; k < loops.length; k++) {
    const w = loops[k];
    const c = near[k];
    if (!w.h) continue;
    if (!c || c.spec.type === VTYPE.SLEIGH || c.v < 0.2) {
      w.h.setGain(0);
      continue;
    }
    const t = c.t;
    w.pos.x = t.rx;
    w.pos.y = (t.ry || 0) + 0.5;
    w.pos.z = t.rz;
    w.h.setGain(Math.min(1, c.v / 2.5) * 0.9);
    if (w.h.setRate) w.h.setRate(0.6 + 0.45 * Math.min(1.5, c.v / 2.5));
  }
}

/* ------------------------------------------------------------------------------------- carriage lamps */

/** The two lamps beside the box of the nearest carriages light the street a little at dusk. */
function carriageLamps(s, ctx, lampsOn) {
  const LL = ctx.world.lampLight;
  if (!LL || typeof LL.addSource !== 'function') return;
  const srcs = s.lampSources;
  const cp = ctx.camera.position;
  let k = 0;
  if (lampsOn > 0.3) {
    for (const c of s.sim.carriages) {
      if (k >= 4) break;
      if (c.state === STATE.OFF || !c.live || !c.t.T.lamps.length) continue;
      if (Math.hypot(c.x - cp.x, c.z - cp.z) > 120) continue;
      const t = c.t;
      const L = t.T.lamps[0];
      const cb = Math.cos(t.byaw);
      const sb = Math.sin(t.byaw);
      const P = s.lampPos || (s.lampPos = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, color: 0xffd08a, intensity: 18, radius: 7 })));
      const p = P[k];
      p.x = t.rx + L[2] * sb;
      p.y = (t.ry || 0) + L[1];
      p.z = t.rz + L[2] * cb;
      if (!srcs[k]) srcs[k] = LL.addSource(p);
      else if (srcs[k].set) srcs[k].set(p);
      k++;
    }
  }
  for (let i = k; i < srcs.length; i++) if (srcs[i] && srcs[i].remove) srcs[i].remove();
  srcs.length = k;
}

export { TYPE_NAMES, VPOSE };
