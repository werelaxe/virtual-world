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
import { STRIDE, LAYOUT, KIND, ARM, makeLook, createLookInfo, strideOf } from './people/look.js';
import { Crowd } from './people/crowd.js';
import { Places } from './people/places.js';
import { FEAT } from './people/model.js';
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
    default: 0.6,
    presets: { low: 0.3, medium: 0.45, high: 0.6, ultra: 0.85 },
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
    default: 18,
    presets: { low: 9, medium: 13, high: 18, ultra: 26 },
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
}

/** Turn a lineup entry into a figure record. */
function lineupRecord(ctx, e, out, o, info) {
  const rng = new Rng(seedFrom('lineup', e.seed !== undefined ? e.seed : o));
  const w = { temp: e.temp !== undefined ? e.temp : 17, rain: e.rain || 0, snow: 0, sun: 0.5, school: true };
  makeLook(rng, e.kind !== undefined ? e.kind : KIND.RESIDENT, w, out, o, info);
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
  return info;
}

export default {
  id: 'pedestrians',
  deps: ['nav'],
  after: ['tiles', 'traffic', 'transit'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const renderer = new PeopleRenderer(ctx.scene, ctx.env.uniforms, 512);
    const places = new Places(ctx);
    const crowd = new Crowd(ctx, places);
    const s = {
      ctx,
      renderer,
      places,
      crowd,
      lineup: null,
      lineupInfo: [],
      off: [],
      ms: 0,
      prevWorld: ctx.world.pedestrians,
    };
    state = s;
    renderer.setCastShadows(ctx.settings.get('pedestrians.shadows'));
    s.off.push(ctx.settings.onChange('pedestrians.shadows', (v) => renderer.setCastShadows(v)));
    s.off.push(places.attach());

    const api = {
      KIND,
      ARM,
      FEAT,
      LAYOUT,
      renderer,
      crowd,
      places,
      /** Numbers for the debug overlay and the budget. */
      stats() {
        const r = renderer.stats();
        return { ...crowd.stats(), ...r, ms: Math.round(s.ms * 1000) / 1000 };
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
    if (s.lineup) {
      writeLineup(s, dt);
    } else {
      s.crowd.update(dt);
      s.crowd.draw(R);
    }
    R.commit();
    const ms = performance.now() - t0;
    s.ms = s.ms * 0.95 + ms * 0.05;
  },

  dispose() {
    const s = state;
    if (!s) return;
    state = null;
    for (const fn of s.off) if (typeof fn === 'function') fn();
    s.crowd.dispose();
    s.places.dispose();
    s.renderer.dispose();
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
      const S = strideOf(data[o + L.H], v, data[o + L.SEED]);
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
