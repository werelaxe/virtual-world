/**
 * The people of the city (system `pedestrians`, `ctx.world.pedestrians`). See src/sim/people/ for the parts:
 *
 * - model.js   procedural figures (four levels of detail, the last a tinted capsule), bones, colour regions,
 *              feature bits;
 * - look.js    who a person is and what they wear, by kind, season, temperature and rain (life.md 6.1, 6.4);
 * - render.js  instanced drawing: a vertex-shader skeleton walks, runs, stands and sits every figure;
 * - demand.js  how many people per 100 m of pavement by street tier, hour, month and weather (life.md 2, 6.2);
 * - places.js  benches, stops, metro entrances, doors and arches read from the tiles;
 * - crowd.js   the simulation: spawning out of sight, walking the pavements with the navigation cursors,
 *              keeping right, avoiding each other and the player, crossings, groups, standing and sitting.
 *
 * Settings: `pedestrians.density`, `pedestrians.distance`, `pedestrians.lodNear`, `pedestrians.lodMid`,
 * `pedestrians.lodFar`, `pedestrians.max`, `pedestrians.shadows`.
 *
 * ```js
 * const P = ctx.world.pedestrians;
 * P.stats();                       // { agents, drawn, lod0..lod3, draws, triangles, ms, ... }
 * P.lineup([{ x, z, yaw: 90, kind: P.KIND.TOURIST, pose: 'walk', phase: 0.25, temp: 18 }]);   // inspection
 * P.near(x, z, r, out)             // people around a point (for sounds, cars, the player)
 * ```
 */
import { PeopleRenderer } from './people/render.js';
import { shapeTable } from './people/shapes.js';
import { clothSheet } from './people/cloth.js';
import { STRIDE, LAYOUT, KIND, ARM, makeLook, createLookInfo, strideOf } from './people/look.js';
import { Crowd } from './people/crowd.js';
import { Places } from './people/places.js';
import { Riders } from './people/riders.js';
import { FarDots } from './people/fardots.js';
import { FEAT } from './people/model.js';
import { GearRenderer } from './people/gearRender.js';
import { GEAR, VARIANT } from './people/gear.js';
import { ROLE, applyRole, roleKind } from './people/roles.js';
import { ACT, lowSeat, hipDrop } from './people/rig.js';
import { airTemperature, crewsOf } from './people/aboard.js';
import { Breath } from './people/breath.js';
import { Rng, seedFrom } from '../core/rng.js';

/** Length of (a, b). Math.hypot is not inlined by V8 and boxes its result: an allocation per call in a hot loop. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);

const CATEGORY = 'Жизнь города';

let state = null;

function defineSettings(settings) {
  settings.define({
    key: 'pedestrians.density',
    label: 'Прохожие: сколько их',
    description: 'Доля настоящего числа людей на улицах (1 — как в жизни; вблизи — ближе к жизни)',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 1.5,
    step: 0.05,
    default: 0.8,
    presets: { low: 0.35, medium: 0.55, high: 0.8, ultra: 1 },
  });
  settings.define({
    key: 'pedestrians.distance',
    label: 'Прохожие: дальность',
    description: 'До этого расстояния люди живут и видны',
    category: CATEGORY,
    type: 'range',
    min: 60,
    max: 400,
    step: 10,
    unit: 'м',
    default: 220,
    presets: { low: 120, medium: 170, high: 220, ultra: 300 },
  });
  settings.define({
    key: 'pedestrians.lodNear',
    label: 'Прохожие: полная детализация до',
    description: 'Ближе этого расстояния фигуры рисуются полностью: лица, кисти рук, сумки, очки',
    category: CATEGORY,
    type: 'range',
    min: 5,
    max: 40,
    step: 1,
    unit: 'м',
    // (full detail is for whom one stands beside: some 15 m, where a face is no more than a dozen pixels high; each such figure costs five of the next level)
    default: 15,
    presets: { low: 9, medium: 13, high: 15, ultra: 26 },
  });
  settings.define({
    key: 'pedestrians.lodMid',
    label: 'Прохожие: средняя детализация до',
    description: 'Дальше этого расстояния фигуры упрощаются до силуэтов',
    category: CATEGORY,
    type: 'range',
    min: 20,
    max: 150,
    step: 5,
    unit: 'м',
    default: 60,
    presets: { low: 35, medium: 45, high: 60, ultra: 85 },
  });
  settings.define({
    key: 'pedestrians.lodFar',
    label: 'Прохожие: силуэты до',
    description: 'Дальше этого расстояния вместо фигур — простые цветные капсулы',
    category: CATEGORY,
    type: 'range',
    min: 40,
    max: 400,
    step: 10,
    unit: 'м',
    default: 140,
    presets: { low: 80, medium: 110, high: 140, ultra: 200 },
  });
  settings.define({
    key: 'pedestrians.max',
    label: 'Прохожие: не больше',
    description: 'Предел одновременно живущих людей вокруг вас',
    category: CATEGORY,
    type: 'range',
    min: 50,
    max: 1800,
    step: 50,
    default: 1200,
    presets: { low: 300, medium: 600, high: 1200, ultra: 1600 },
  });
  settings.define({
    key: 'pedestrians.shadows',
    label: 'Прохожие: тени от солнца',
    description: 'Ближние фигуры отбрасывают настоящие тени (дороже)',
    category: CATEGORY,
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  });
  settings.define({
    key: 'pedestrians.scenes',
    label: 'Уличные сцены: сколько людей',
    description: 'Музыканты со слушателями, художники, торговцы, очереди, свадьбы, рыбаки, террасы кафе, зрители разводки мостов (1 — как в жизни)',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 1.5,
    step: 0.05,
    default: 1,
    presets: { low: 0.5, medium: 0.8, high: 1, ultra: 1.2 },
  });
  settings.define({
    key: 'pedestrians.gearDistance',
    label: 'Уличные сцены: дальность вещей',
    description: 'До этого расстояния видны мольберты, лотки, столики, инструменты, удочки, собаки на поводках',
    category: CATEGORY,
    type: 'range',
    min: 40,
    max: 300,
    step: 10,
    unit: 'м',
    default: 160,
    presets: { low: 80, medium: 120, high: 160, ultra: 220 },
  });
  settings.define({
    key: 'pedestrians.dogs',
    label: 'Собаки на поводках: сколько',
    description: 'Прохожие с собаками на тихих улицах, набережных и во дворах (1 — как в жизни: больше всего утром и вечером)',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 3,
    step: 0.1,
    default: 1,
    presets: { low: 0.6, medium: 1, high: 1, ultra: 1.2 },
  });
  settings.define({
    key: 'pedestrians.riders',
    label: 'Велосипедисты и самокаты: сколько',
    description: 'Велосипедисты, прокатные самокаты и курьеры на велосипедах у края проезжей части (1 — как в жизни; зимой их почти нет)',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 3,
    step: 0.1,
    default: 1,
    presets: { low: 0.6, medium: 1, high: 1, ultra: 1.3 },
  });
  settings.define({
    key: 'pedestrians.ridersDistance',
    label: 'Велосипедисты и самокаты: дальность',
    description: 'До этого расстояния ездят и видны велосипедисты и самокаты',
    category: CATEGORY,
    type: 'range',
    min: 60,
    max: 400,
    step: 10,
    unit: 'м',
    default: 220,
    presets: { low: 120, medium: 170, high: 220, ultra: 300 },
  });
  settings.define({
    key: 'pedestrians.far',
    label: 'Люди вдали: сколько',
    description: 'Прохожие точками за дальностью прорисовки фигур: с высоты площади, Невский и набережные не пустые',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 2,
    step: 0.1,
    default: 1,
    presets: { low: 0.5, medium: 0.8, high: 1, ultra: 1.5 },
  });
  settings.define({
    key: 'pedestrians.farDistance',
    label: 'Люди вдали: дальность',
    description: 'До этого расстояния видны точки-прохожие',
    category: CATEGORY,
    type: 'range',
    min: 300,
    max: 3000,
    step: 100,
    unit: 'м',
    default: 1500,
    presets: { low: 800, medium: 1200, high: 1500, ultra: 2200 },
  });
}

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Turn a lineup entry into a figure record. */
function lineupRecord(ctx, e, out, o, info) {
  const rng = new Rng(seedFrom('lineup', e.seed !== undefined ? e.seed : o));
  const w = { temp: e.temp !== undefined ? e.temp : 17, rain: e.rain || 0, snow: 0, sun: 0.5, school: true };
  makeLook(rng, e.kind !== undefined ? e.kind : e.role ? roleKind(e.role, rng.next()) : KIND.RESIDENT, w, out, o, info);
  const L = LAYOUT;
  const g = ctx.world.ground;
  out[o + L.X] = e.x;
  out[o + L.Z] = e.z;
  out[o + L.Y] = e.y !== undefined ? e.y : g ? g.heightAt(e.x, e.z) : 0;
  out[o + L.YAW] = (-(e.yaw || 0) * Math.PI) / 180;
  const pose = e.pose || 'walk';
  out[o + L.PHASE] = e.phase || 0;
  out[o + L.SPEED] = pose === 'walk' ? (e.speed !== undefined ? e.speed : 1.34) : pose === 'run' ? e.speed || 3.2 : 0;
  out[o + L.SIT] = pose === 'sit' ? 1 : 0;
  out[o + L.HEAD] = e.head || 0;
  if (e.arms !== undefined) out[o + L.ARMS] = e.arms;
  // a phone held up or at the ear is in the right hand (as in the crowd)
  const ra = out[o + L.ARMS] & 15;
  if (ra === ARM.PHONE || ra === ARM.EAR || ra === ARM.PHOTO) out[o + L.FLAGS] = out[o + L.FLAGS] | FEAT.PHONE;
  if (e.flags !== undefined) out[o + L.FLAGS] = e.flags;
  if (e.height !== undefined) out[o + L.H] = e.height;
  if (e.role) {
    // a role of the street (roles.js): its clothes, hands and pose; `seat` a low seat's height in metres
    const r = applyRole(out, o, e.role, rng, { temp: w.temp, seat: e.seat !== undefined ? lowSeat(e.seat) : undefined, sitting: e.sitting, variant: e.variant });
    out[o + L.SIT] = r.act ? r.act : r.sit ? 1 : 0;
    if (r.act || r.sit) out[o + L.SPEED] = e.role === ROLE.DOG_WALKER && pose === 'walk' ? out[o + L.SPEED] : 0;
    info.umbrella = -1;
  }
  if (e.sit !== undefined) out[o + L.SIT] = e.sit;
  if (e.lean !== undefined) out[o + L.LEAN] = e.lean;
  if (e.lift) out[o + L.Y] += e.lift;
  return info;
}

export default {
  id: 'pedestrians',
  deps: ['nav'],
  after: ['tiles', 'traffic', 'transit', 'carriages'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const renderer = new PeopleRenderer(ctx.scene, ctx.env.uniforms, 512);
    const gear = new GearRenderer(ctx.scene, ctx.env.uniforms);
    const places = new Places(ctx);
    const crowd = new Crowd(ctx, places);
    const riders = new Riders(ctx, crowd);
    const far = new FarDots(ctx, crowd);
    const s = {
      ctx,
      renderer,
      places,
      crowd,
      riders,
      far,
      gear,
      lineup: null,
      lineupInfo: [],
      lineupGear: null,
      // who sits in carriages, buses and trams (people/aboard.js), and the breath of all in the cold
      crews: crewsOf(ctx),
      breath: new Breath(ctx.scene, ctx.env.uniforms),
      off: [],
      ms: 0,
      prevWorld: ctx.world.pedestrians,
    };
    state = s;
    renderer.setCastShadows(ctx.settings.get('pedestrians.shadows'));
    gear.setCastShadows(ctx.settings.get('pedestrians.shadows'));
    s.off.push(
      ctx.settings.onChange('pedestrians.shadows', (v) => {
        renderer.setCastShadows(v);
        gear.setCastShadows(v);
      }),
    );
    // the heads, the hair and the folds of the people one meets (render.js), made off the main thread
    const tables = () => ({ shapes: shapeTable(), cloth: clothSheet() });
    const setTables = (t) => {
      if (state === s) renderer.setTables(t);
    };
    if (ctx.workers && typeof ctx.workers.call === 'function') ctx.workers.call('people.tables', {}).then((t) => setTables(t || tables()), () => setTables(tables()));
    else setTables(tables());
    // the meshes of the things people bring are built off the main thread; a kind needed before they arrive is
    // built on the spot
    if (ctx.workers && typeof ctx.workers.call === 'function') {
      ctx.workers
        .call('people.gear', {})
        .then((models) => {
          if (state === s && models) gear.setModels(models);
        })
        .catch(() => {});
    }
    s.off.push(places.attach());

    const api = {
      drawsCrews: true,
      KIND,
      ARM,
      FEAT,
      LAYOUT,
      ROLE,
      ACT,
      GEAR,
      VARIANT,
      renderer,
      gear,
      crowd,
      riders,
      far,
      places,
      /** Things put up for a season that people walk round (places.js `setBlocks`); the lanes are measured anew. */
      setBlocks(id, rects) {
        places.setBlocks(id, rects);
        if (crowd.laneRoomOk) crowd.laneRoomOk.fill(0);
        if (crowd.laneRoomVer) crowd.laneRoomVer.fill(-1);
      },
      /** Numbers for the debug overlay and the budget. */
      stats() {
        const r = renderer.stats();
        const g = gear.stats();
        return { ...crowd.stats(), ...r, draws: r.draws + g.draws, triangles: r.triangles + g.triangles, gear: g, riders: riders.stats(), far: far.stats(), ms: Math.round(s.ms * 1000) / 1000 };
      },
      /**
       * Show posed figures instead of the crowd, for looking at the models (null restores the crowd).
       * Entry: `{ x, z, y?, yaw (compass degrees), kind, seed, pose: 'walk'|'run'|'stand'|'sit', phase, speed,
       * temp, rain, arms, flags, head, height }`.
       */
      lineup(list) {
        if (!list) {
          s.lineup = null;
          return 0;
        }
        const n = list.length;
        const data = new Float32Array(n * STRIDE);
        s.lineupInfo = [];
        list.forEach((e, i) => {
          const info = lineupRecord(ctx, e, data, i * STRIDE, createLookInfo());
          s.lineupInfo.push({ ...info, entry: e });
        });
        s.lineup = data;
        return n;
      },
      /**
       * Things shown with the lineup: `[{ kind: GEAR.*, x, z, y?, yaw (compass degrees), ...put() parameters }]`.
       */
      lineupGear(list) {
        s.lineupGear = list || null;
      },
      /** People within `r` of a point: fills `out` with agent indices, returns the count. */
      near(x, z, r, out) {
        return crowd.near(x, z, r, out);
      },
    };
    ctx.world.pedestrians = api;
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    const t0 = performance.now();
    const R = s.renderer;
    s.gear.begin();
    if (s.lineup) {
      writeLineup(s, dt);
      if (s.lineupGear) {
        const g = ctx.world.ground;
        const o = lineupGearOpts;
        for (const e of s.lineupGear) {
          // `of`: the figure of the lineup that holds the thing (its place, facing, size and sitting);
          // `_right`, `_fwd`, `_lift`: where the thing is in that figure's frame (metres at 1.75 m)
          let x = e.x;
          let z = e.z;
          let yaw = (-(e.yaw || 0) * Math.PI) / 180;
          let y = e.y !== undefined ? e.y : g ? g.heightAt(e.x, e.z) : 0;
          let k = 1;
          Object.assign(o, GEAR_DEFAULTS, e);
          if (e.of !== undefined && e.of * STRIDE < s.lineup.length) {
            const r = e.of * STRIDE;
            x = s.lineup[r + LAYOUT.X];
            y = s.lineup[r + LAYOUT.Y];
            z = s.lineup[r + LAYOUT.Z];
            yaw = s.lineup[r + LAYOUT.YAW];
            k = s.lineup[r + LAYOUT.H] / 1.75;
            y -= hipDrop(s.lineup[r + LAYOUT.SIT], k);
            o.scale = k * (e.scale || 1);
          }
          const c = Math.cos(yaw);
          const sn = Math.sin(yaw);
          const bx = (e._right || 0) * k;
          const bz = -(e._fwd || 0) * k;
          s.gear.put(e.kind, x + c * bx + sn * bz, y + (e._lift || 0) * k, z - sn * bx + c * bz, yaw, o);
        }
      }
    } else {
      const sc = s.crowd.scenes;
      if (sc) {
        sc.share = num(ctx.settings.get('pedestrians.scenes'), 1);
        sc.distance = Math.min(num(ctx.settings.get('pedestrians.gearDistance'), 160), s.crowd.drawDist);
      }
      const rd = s.riders;
      rd.density = num(ctx.settings.get('pedestrians.riders'), 1);
      rd.distance = Math.min(num(ctx.settings.get('pedestrians.ridersDistance'), 220), s.crowd.drawDist);
      const dogs = s.crowd.dogs;
      if (dogs) dogs.density = num(ctx.settings.get('pedestrians.dogs'), 1);
      s.crowd.update(dt);
      rd.update(dt);
      let aboard = 0;
      for (const c of s.crews) aboard += c.count;
      s.crowd.extraFigures = rd.count + aboard;
      s.crowd.draw(R);
      if (sc) sc.draw(s.gear);
      if (dogs) dogs.draw(s.gear, num(ctx.settings.get('pedestrians.gearDistance'), 160));
      rd.draw(R, s.gear);
      for (const c of s.crews) if (c.count) c.draw(R, ctx.camera.position);
      // the people beyond the figures' draw distance, as specks
      const fd = s.far;
      fd.density = num(ctx.settings.get('pedestrians.far'), 1) * Math.min(1.5, Math.max(0.3, s.crowd.density / 0.6));
      fd.distance = num(ctx.settings.get('pedestrians.farDistance'), 1500);
      fd.near = s.crowd.drawDist;
      fd.update(dt);
    }
    if (s.lineup) for (const c of s.crews) if (c.count) c.draw(R, ctx.camera.position);
    s.breath.update(R, ctx.camera.position, airTemperature(ctx), s.crews);
    R.commit();
    s.gear.commit();
    const ms = performance.now() - t0;
    s.ms = s.ms * 0.95 + ms * 0.05;
  },

  dispose() {
    const s = state;
    if (!s) return;
    state = null;
    for (const fn of s.off) if (typeof fn === 'function') fn();
    s.riders.dispose();
    s.far.dispose();
    s.crowd.dispose();
    s.places.dispose();
    s.renderer.dispose();
    s.breath.dispose();
    s.gear.dispose();
    if (s.ctx.world.pedestrians && s.ctx.world.pedestrians.renderer === s.renderer) s.ctx.world.pedestrians = s.prevWorld || null;
  },
};

/** The lineup: every figure at its place, all drawn at the level its distance asks for. */
function writeLineup(s, dt) {
  const ctx = s.ctx;
  const R = s.renderer;
  const data = s.lineup;
  const n = data.length / STRIDE;
  const cam = ctx.camera.position;
  const near = ctx.settings.get('pedestrians.lodNear');
  const mid = ctx.settings.get('pedestrians.lodMid');
  const far = ctx.settings.get('pedestrians.lodFar') || 140;
  for (const l of R.lods) {
    l.reserve(n);
    l.count = 0;
  }
  R.umbrellas.reserve(n);
  R.umbrellas.count = 0;
  R.shadows.reserve(n);
  R.shadows.count = 0;
  const L = LAYOUT;
  for (let i = 0; i < n; i++) {
    const o = i * STRIDE;
    const e = s.lineupInfo[i].entry;
    if (e.animate) {
      // walk on the spot (the gait cycle runs, the figure stays)
      const v = data[o + L.SPEED];
      const S = strideOf(data[o + L.H], v, data[o + L.SEED], data[o + L.OLD], data[o + L.CHILD]);
      data[o + L.PHASE] = (data[o + L.PHASE] + (dt * v) / S) % 1;
    }
    const d = hyp(data[o] - cam.x, data[o + 2] - cam.z);
    const lod = e.lod !== undefined ? e.lod : d < near ? 0 : d < mid ? 1 : d < far ? 2 : 3;
    const l = R.lods[lod];
    l.data.set(data.subarray(o, o + STRIDE), l.count * STRIDE);
    l.count++;
    const sh = R.shadows;
    sh.data[sh.count * 4] = data[o];
    sh.data[sh.count * 4 + 1] = data[o + 1];
    sh.data[sh.count * 4 + 2] = data[o + 2];
    sh.data[sh.count * 4 + 3] = 0.32 * (data[o + L.H] / 1.75);
    sh.count++;
    const info = s.lineupInfo[i];
    if (info.umbrella >= 0 && data[o + L.SIT] < 0.5) writeUmbrella(R.umbrellas, data, o, info.umbrella);
  }
}

const GEAR_DEFAULTS = { scale: 1, tint: undefined, tint2: undefined, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, aux: 0, stretch: 1, pose: 0, drop: 0 };
const lineupGearOpts = {};

/** Put the umbrella in the right hand of the figure at record `o`. */
export function writeUmbrella(U, data, o, colour) {
  const L = LAYOUT;
  const k = data[o + L.H] / 1.75;
  const yaw = data[o + L.YAW];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // the grip in the body frame (x right, z back): in front of the right shoulder
  const bx = 0.07 * k;
  const by = 1.2 * k;
  const bz = -0.3 * k;
  const u = U.count * 8;
  U.data[u] = data[o + L.X] + c * bx + s * bz;
  U.data[u + 1] = data[o + L.Y] + by;
  U.data[u + 2] = data[o + L.Z] - s * bx + c * bz;
  U.data[u + 3] = yaw;
  U.data[u + 4] = -0.12; // tilted forward into the walk
  U.data[u + 5] = 0.05;
  U.data[u + 6] = colour;
  U.data[u + 7] = 1;
  U.count++;
}
