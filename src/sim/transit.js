/**
 * System `transit`: buses, trolleybuses and trams on their real routes (nav.vwz `transit`), life.md §4.
 *
 * - Models: procedural bodies of 17 real models (transit/catalog.js, transit/build.js, built in a worker),
 *   drawn by two instanced batches (transit/render.js): sections at three levels, small parts at two, about
 *   5 draw calls plus the shadow pass. Liveries, LED route boards with the real number and terminus, tram route
 *   lamps, lit interiors with people (interior mapping), doors that open, poles on the wire, pantographs.
 * - Service: transit/sim.js runs every route near the player on a timetable (headways by mode and hour),
 *   along the route's lanes or rails, stopping at the stops, obeying signals and queueing through the
 *   occupancy registry; trams also block the car lane at stops without a platform.
 * - Riding: at a stop with the doors open, E boards; the player stands inside (ctx.player.attachTo) and gets
 *   off with E at any stop.
 *
 * Public API: `ctx.world.transit`
 * ```js
 * const T = ctx.world.transit;
 * T.vehicles                 // live vehicles (sim.js `Service`), see sim.js
 * T.stats()                  // counts, triangles, draw calls, ms of update
 * T.lineup([{ x, z, yaw, model: 'vityaz', route: '3', dest: 'Площадь Репина', door: 1, load: 0.6, bend: 20 }])
 * T.wireLine(de, s, out)     // where the trolleybus contact wires run over directed street edge `de`
 * T.board() / T.alight()     // what E does
 * T.riding                   // the vehicle the player rides, or null
 * ```
 */
import { Vector3 } from 'three';
import { MODELS, MODEL_INDEX, MODE_NAMES, boardText, WIRE } from './transit/catalog.js';
import { buildAll } from './transit/build.js';
import { TransitBatch, PartBatch, BoardAtlas, TLIGHTS } from './transit/render.js';
import { TransitVehicle, drawVehicle, layTrail, updatePoles } from './transit/draw.js';
import { seedFrom, hashFloat } from '../core/rng.js';

const CATEGORY = 'Общественный транспорт';
/** Instances per level: sections near / mid / far, parts near / mid. */
const SECTION_CAP = [48, 120, 200];
const PART_CAP = [160, 260];

function defineSettings(settings) {
  const def = (d) => settings.define({ category: CATEGORY, ...d });
  def({
    key: 'transit.enabled',
    label: 'Автобусы, троллейбусы и трамваи',
    description: 'Общественный транспорт на настоящих маршрутах',
    type: 'bool',
    default: true,
  });
  def({
    key: 'transit.frequency',
    label: 'Транспорт: частота движения',
    description: 'Множитель частоты по расписанию (1 — как в жизни в этот час)',
    type: 'range',
    min: 0.25,
    max: 2,
    step: 0.05,
    default: 1,
    presets: { low: 0.5, medium: 0.75, high: 1, ultra: 1 },
  });
  def({
    key: 'transit.distance',
    label: 'Транспорт: радиус движения',
    description: 'В этом радиусе вокруг вас ходят автобусы, троллейбусы и трамваи',
    type: 'range',
    min: 300,
    max: 2000,
    step: 50,
    unit: 'м',
    default: 1000,
    presets: { low: 500, medium: 750, high: 1000, ultra: 1300 },
  });
  def({
    key: 'transit.drawDistance',
    label: 'Транспорт: дальность прорисовки',
    description: 'Дальше этого расстояния транспорт не рисуется',
    type: 'range',
    min: 150,
    max: 2000,
    step: 50,
    unit: 'м',
    default: 800,
    presets: { low: 400, medium: 600, high: 800, ultra: 1200 },
  });
  def({
    key: 'transit.max',
    label: 'Транспорт: не больше',
    description: 'Предел одновременно идущих машин вокруг вас',
    type: 'range',
    min: 4,
    max: 80,
    step: 1,
    default: 40,
    presets: { low: 14, medium: 24, high: 40, ultra: 60 },
  });
  def({
    key: 'transit.lodNear',
    label: 'Транспорт: полная детализация до',
    description: 'Ближе этого расстояния видны двери, колёса, зеркала и люди у дверей',
    type: 'range',
    min: 20,
    max: 200,
    step: 5,
    unit: 'м',
    default: 80,
    presets: { low: 40, medium: 60, high: 80, ultra: 120 },
  });
  def({
    key: 'transit.lodMid',
    label: 'Транспорт: средняя детализация до',
    description: 'Дальше этого расстояния машина рисуется простым корпусом',
    type: 'range',
    min: 80,
    max: 800,
    step: 10,
    unit: 'м',
    default: 260,
    presets: { low: 150, medium: 200, high: 260, ultra: 400 },
  });
  def({
    key: 'transit.shadows',
    label: 'Транспорт: тени',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  def({
    key: 'transit.sound',
    label: 'Транспорт: звук',
    description: 'Гул трамваев, звонок, вой троллейбусов, дизель автобусов, двери',
    type: 'bool',
    default: true,
  });
}

/* ------------------------------------------------------------------------------------- frustum test */

const _planes = new Float32Array(24);
function framePlanes(cam, out) {
  cam.updateMatrixWorld();
  const e = cam.projectionMatrix.elements;
  const v = cam.matrixWorldInverse.elements;
  // m = P * V
  const m = _pv;
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      m[c * 4 + r] = e[r] * v[c * 4] + e[4 + r] * v[c * 4 + 1] + e[8 + r] * v[c * 4 + 2] + e[12 + r] * v[c * 4 + 3];
    }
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
const _pv = new Float32Array(16);
function inPlanes(pl, x, y, z, r) {
  for (let i = 0; i < 24; i += 4) {
    if (i === 16) continue;
    if (pl[i] * x + pl[i + 1] * y + pl[i + 2] * z + pl[i + 3] < -r) return false;
  }
  return true;
}

/* -------------------------------------------------------------------------------------------- state */

let state = null;

async function buildGeometry(ctx) {
  try {
    const r = await ctx.workers.call('transit.build', { width: 1024 }, { timeout: 120000, priority: 2 });
    if (r && r.sections && r.sections.length === 3 && r.parts && r.params) return { ...r, where: 'worker' };
  } catch (err) {
    console.warn('[transit] worker build failed, building on the main thread:', err && err.message);
  }
  return { ...buildAll({ width: 1024 }), where: 'main' };
}

/** Draw one vehicle with level of detail and culling; returns 1 if drawn. */
function drawOne(s, v, cp) {
  const d = Math.hypot(v.cx - cp.x, v.cy - cp.y, v.cz - cp.z);
  if (d - v.radius > s.drawDist) return 0;
  if (!v.inside && !inPlanes(_planes, v.cx, v.cy, v.cz, v.radius + 2)) return 0;
  const lod = d - v.radius < s.lodNear ? 0 : d - v.radius < s.lodMid ? 1 : 2;
  const plod = lod === 0 ? 0 : lod === 1 && d < s.lodMid * 0.7 ? 1 : -1;
  if (v.def.mode === 'trolleybus' && lod < 2) updatePoles(v);
  drawVehicle(s.sections, s.parts, v, lod, plod);
  return 1;
}

function lineupVehicles(s, list) {
  for (const v of s.lineupVehicles || []) if (v.cellKey) s.atlas.release(v.cellKey);
  s.lineupVehicles = null;
  if (!list) return 0;
  const ctx = s.ctx;
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const mi = typeof e.model === 'string' ? MODEL_INDEX[e.model] : e.model || 0;
    if (mi === undefined) continue;
    const v = new TransitVehicle(mi, e.seed !== undefined ? e.seed : seedFrom('lineup', i, mi));
    if (e.livery !== undefined) v.livery = e.livery;
    const y = e.y !== undefined ? e.y : ctx.world.ground ? ctx.world.ground.heightAt(e.x, e.z, 0) || 0 : 0;
    // the front reference: the given point is the middle of the vehicle; lay the path so the middle lands there
    const L = v.info.length;
    const th = ((e.yaw || 0) * Math.PI) / 180;
    const hx = Math.sin(th);
    const hz = -Math.cos(th);
    const fx = e.x + hx * (L / 2 - v.def.frontRef);
    const fz = e.z + hz * (L / 2 - v.def.frontRef);
    const curv = e.bend ? (e.bend * Math.PI) / 180 / Math.max(4, L) : 0;
    layTrail(v.trail, fx, y, fz, e.yaw || 0, curv, L + 12, e.wire === undefined ? (v.def.mode === 'trolleybus' ? 0 : NaN) : e.wire === null ? NaN : e.wire);
    v.wireY = y + WIRE.height;
    v.load = e.load !== undefined ? e.load : 0.5;
    v.door = e.door || 0;
    v.lights = e.lights !== undefined ? e.lights : 0;
    if (e.whiteLed !== undefined) v.whiteLed = !!e.whiteLed;
    const ref = e.route || '';
    v.setRouteLamps(ref);
    v.cellKey = `lineup:${ref}:${e.dest || ''}`;
    v.cell = s.atlas.acquire(v.cellKey, ref, boardText(e.dest || ''));
    v.place();
    if (e.people) {
      // a few people at the first door, for the close-ups
      for (let k = 0; k < e.people; k++) {
        const p = { x: 0, y, z: 0, yaw: 0, phase: k * 1.7, stride: k % 2 ? 0.8 : 0, seed: hashFloat('lp', i, k), active: true };
        const yaw = v.pose.yaw[0];
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const d0 = v.def.sections[0].doors[0];
        const along = v.def.sections[0].L / 2 - (d0[0] + d0[1]) / 2;
        p.x = v.pose.sx[0] + hx * along + rx * (v.def.hw + 0.7 + 0.55 * k);
        p.z = v.pose.sz[0] + hz * along + rz * (v.def.hw + 0.7 + 0.55 * k);
        p.y = y + 0.15;
        p.yaw = yaw - Math.PI / 2;
        v.people.push(p);
      }
    }
    out.push(v);
  }
  s.lineupVehicles = out;
  return out.length;
}

const _cam = new Vector3();

export default {
  id: 'transit',
  deps: ['nav'],
  after: ['tiles', 'player', 'traffic'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const set = ctx.settings;
    const geo = await buildGeometry(ctx);
    const atlas = new BoardAtlas();
    const sections = new TransitBatch(ctx, geo.sections, { capacity: SECTION_CAP, params: geo.params, atlas, shadows: true });
    const parts = new PartBatch(ctx, geo.parts, { capacity: PART_CAP, shadows: false });
    for (const m of [...sections.meshes, ...parts.meshes]) ctx.scene.add(m);
    sections.levels[0].mesh.castShadow = !!set.get('transit.shadows');

    const s = {
      ctx,
      geo,
      atlas,
      sections,
      parts,
      service: null,
      lineupVehicles: null,
      drawn: 0,
      ms: 0,
      msMax: 0,
      msAvg: 0,
      off: [],
      drawDist: set.get('transit.drawDistance'),
      lodNear: set.get('transit.lodNear'),
      lodMid: set.get('transit.lodMid'),
      visible: true,
    };
    state = s;
    // in sight: inside the view and close enough to notice a vehicle appear or vanish
    s.inView = (x, y, z, r) => {
      const cp = ctx.camera.position;
      if (Math.hypot(x - cp.x, y - cp.y, z - cp.z) - r > Math.min(450, s.drawDist)) return false;
      return inPlanes(_planes, x, y, z, r + 2);
    };
    s.off.push(set.onChange('transit.shadows', (v) => (sections.levels[0].mesh.castShadow = !!v)));

    // the service simulation (optional: without it the system still shows line-ups)
    try {
      const mod = await import('./transit/service.js');
      s.service = await mod.createService(ctx, s);
    } catch (err) {
      console.warn('[transit] service unavailable:', err && err.message);
      s.service = null;
    }

    const api = {
      TLIGHTS,
      MODELS,
      sections,
      parts,
      atlas,
      get service() {
        return s.service;
      },
      /** Live vehicles. */
      get vehicles() {
        return s.service ? s.service.vehicles : [];
      },
      /** The vehicle the player rides, or null. */
      get riding() {
        return s.service ? s.service.riding : null;
      },
      /** Numbers for the overlay, the budget and the tests. */
      stats() {
        const sc = sections.counts();
        const pc = parts.counts();
        return {
          vehicles: s.service ? s.service.vehicles.length : s.lineupVehicles ? s.lineupVehicles.length : 0,
          drawn: s.drawn,
          sections: sc,
          parts: pc,
          triangles: Math.round(sections.triangles() + parts.triangles()),
          drawCalls: sc.filter((n) => n > 0).length + pc.filter((n) => n > 0).length,
          ms: Math.round(s.ms * 1000) / 1000,
          msAvg: Math.round(s.msAvg * 1000) / 1000,
          msMax: Math.round(s.msMax * 1000) / 1000,
          geometryBuiltIn: geo.where,
          service: s.service ? s.service.stats() : null,
        };
      },
      /**
       * Show posed vehicles instead of the service (null restores it). Entry: `{ x, z, y?, yaw (compass
       * degrees), model: id or index, route, dest, door 0..1, load 0..1, lights (TLIGHTS bits), bend (degrees
       * over the length), wire (metres right of the path; null none), people (count at the first door), seed,
       * livery, whiteLed }`.
       */
      lineup(list) {
        return lineupVehicles(s, list);
      },
      /** Where the contact wires of a trolleybus line run over directed street edge `de` at `s`. */
      wireLine(de, sAlong, out) {
        return s.service ? s.service.wireLine(de, sAlong, out) : null;
      },
      board() {
        return s.service ? s.service.board() : false;
      },
      alight() {
        return s.service ? s.service.alight() : false;
      },
    };
    ctx.world.transit = api;
  },

  update(dt, ctx) {
    const s = state;
    if (!s) return;
    const t0 = performance.now();
    const set = ctx.settings;
    const enabled = !!set.get('transit.enabled');
    if (enabled !== s.visible) {
      s.visible = enabled;
      for (const m of [...s.sections.meshes, ...s.parts.meshes]) m.visible = enabled;
      if (!enabled && s.service) s.service.clear();
    }
    if (!enabled) return;
    const cam = ctx.camera;
    const cp = cam.getWorldPosition(_cam);
    framePlanes(cam, _planes);
    s.drawDist = set.get('transit.drawDistance');
    s.lodNear = set.get('transit.lodNear');
    s.lodMid = Math.max(s.lodNear, set.get('transit.lodMid'));
    const h = ctx.renderer && ctx.renderer.domElement ? ctx.renderer.domElement.height || 720 : 720;
    s.sections.setPixelAngle((2 * Math.tan(((cam.fov || 70) * Math.PI) / 360)) / h);

    s.sections.begin();
    s.parts.begin();
    let drawn = 0;
    if (s.lineupVehicles) {
      for (const v of s.lineupVehicles) drawn += drawOne(s, v, cp);
    } else if (s.service) {
      s.service.update(dt, ctx);
      for (const v of s.service.vehicles) drawn += drawOne(s, v, cp);
    }
    s.sections.end();
    s.parts.end();
    s.atlas.flush();
    s.drawn = drawn;
    const ms = performance.now() - t0;
    s.ms = ms;
    s.msAvg = s.msAvg * 0.95 + ms * 0.05;
    s.msMax = Math.max(s.msMax * 0.999, ms);
  },

  dispose() {
    const s = state;
    if (!s) return;
    for (const off of s.off) if (typeof off === 'function') off();
    if (s.service) s.service.dispose();
    for (const m of [...s.sections.meshes, ...s.parts.meshes]) if (m.parent) m.parent.remove(m);
    s.sections.dispose();
    s.parts.dispose();
    s.atlas.dispose();
    if (s.ctx.world.transit) delete s.ctx.world.transit;
    state = null;
  },
};

export { MODE_NAMES };
