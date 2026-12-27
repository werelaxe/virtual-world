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
import { Vector3, BufferGeometry, BufferAttribute, LineSegments, LineBasicMaterial } from 'three';
import { MODELS, MODEL_INDEX, MODE_NAMES, boardText, WIRE } from './transit/catalog.js';
import { buildAll } from './transit/build.js';
import { TransitBatch, PartBatch, BoardAtlas, TLIGHTS } from './transit/render.js';
import { TransitVehicle, drawVehicle, layTrail, updatePoles } from './transit/draw.js';
import { ABOARD_GLASS, crewsCount, drawCrews, glassRadius } from './transit/crew.js';
import { ABOARD_MID, aboardReady, airTemperature, crewsOf } from './people/aboard.js';
import { seedFrom, hashFloat } from '../core/rng.js';
import { currentRelief } from '../world/relief.js';
import { theCity } from '../cities/index.js';

const CATEGORY = 'Общественный транспорт';
/** Instances per level: sections near / mid / far, parts near / mid. */
const SECTION_CAP = [48, 120, 200];
const PART_CAP = [160, 260];

function defineSettings(settings) {
  const def = (d) => settings.define({ category: CATEGORY, ...d });
  // (a city without trolleybuses does not name them)
  const { modes } = theCity().transit;
  const wired = !modes || modes.includes('trolleybus');
  def({
    key: 'transit.enabled',
    label: wired ? 'Автобусы, троллейбусы и трамваи' : 'Автобусы и трамваи',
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
    description: `В этом радиусе вокруг вас ходят ${wired ? 'автобусы, троллейбусы и трамваи' : 'автобусы и трамваи'}`,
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
    description: wired ? 'Гул трамваев, звонок, вой троллейбусов, дизель автобусов, двери' : 'Гул трамваев, звонок, вой электробусов, дизель автобусов, двери',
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
  y += currentRelief().lift(x, z); // where a hill puts it (0 in a flat city)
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

/**
 * Whose people are figures of the crowd's renderer this frame (crew.js), and how far behind the glass; before the
 * vehicles are drawn, since their windows leave those people out.
 */
function chooseCrews(s, list, cp) {
  s.aboard.length = 0;
  s.glassy.length = 0;
  const ready = !!list && aboardReady(s.ctx);
  for (const v of list || []) {
    const d = Math.hypot(v.cx - cp.x, v.cy - cp.y, v.cz - cp.z) - v.radius;
    v.folk = ready && (d < ABOARD_MID || v.inner !== null && v.inner !== undefined);
    v.glassR = 0;
    if (!v.folk) {
      if (v.crewRecs) v.crewRecs = null;
      continue;
    }
    if (!v.inside && !inPlanes(_planes, v.cx, v.cy, v.cz, v.radius + 2)) continue;
    s.aboard.push(v);
    if (!v.inner && d < Math.min(ABOARD_GLASS, s.lodNear)) s.glassy.push(v);
  }
  if (!s.glassy.length) return;
  const r = glassRadius(s.glassy, cp);
  for (const v of s.glassy) v.glassR = r;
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
const _wt = new Float64Array(8);
const _wl = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };

/**
 * Debug overlay: the contact wire pairs the trolleybus poles aim at (two dark lines `WIRE.tipSpacing` apart),
 * over the trolleybus routes within `radius` of the camera and along the line-up trolleybuses. Built once per
 * call on the main thread (a few thousand vertices); `on = false` removes it. Not part of the normal frame:
 * the street furniture owns the real wires (street.md §6.5).
 */
function wireDebug(s, on, radius) {
  const ctx = s.ctx;
  if (s.wires) {
    ctx.scene.remove(s.wires);
    s.wires.geometry.dispose();
    s.wires.material.dispose();
    s.wires = null;
  }
  if (!on) return 0;
  const pts = [];
  const half = WIRE.tipSpacing / 2;
  const pair = (ax, ay, az, bx, by, bz, hx, hz) => {
    for (const side of [-half, half]) {
      const ox = -hz * side;
      const oz = hx * side;
      pts.push(ax + ox, ay, az + oz, bx + ox, by, bz + oz);
    }
  };
  for (const v of s.lineupVehicles || []) {
    if (v.def.mode !== 'trolleybus') continue;
    let prev = null;
    for (let b = -6; b <= v.trail.length; b += 1) {
      v.trail.at(Math.max(0, b), _wt);
      if (!_wt[7]) continue;
      const cur = [_wt[5] + (b < 0 ? -b * _wt[3] : 0), v.wireY, _wt[6] + (b < 0 ? -b * _wt[4] : 0)];
      if (prev) pair(prev[0], prev[1], prev[2], cur[0], cur[1], cur[2], _wt[3], _wt[4]);
      prev = cur;
    }
  }
  const service = s.service;
  const tr = ctx.world.nav && ctx.world.nav.transit;
  if (service && tr) {
    const cp = ctx.camera.position;
    const g = tr.graphs.streets;
    const seen = new Set();
    for (const r of tr.routes) {
      if (r.type !== 'trolleybus') continue;
      for (const run of r.runs) {
        for (let k = 0; k < run.des.length; k++) {
          const de = run.des[k];
          if (seen.has(de)) continue;
          seen.add(de);
          const len = g.length(de);
          let px = NaN;
          let py = 0;
          let pz = 0;
          for (let a = 0; a <= len + 1e-6; a += Math.min(2, len)) {
            const p = service.wireLine(de, Math.min(a, len), _wl);
            if (!p) break;
            const near = Math.hypot(p.x - cp.x, p.z - cp.z) < radius;
            if (near && px === px) pair(px, py, pz, p.x, p.y, p.z, p.hx, p.hz);
            px = near ? p.x : NaN;
            py = p.y;
            pz = p.z;
            if (len < 1e-3) break;
          }
        }
      }
    }
  }
  if (!pts.length) return 0;
  const geom = new BufferGeometry();
  geom.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  s.wires = new LineSegments(geom, new LineBasicMaterial({ color: 0x2b2622 }));
  s.wires.frustumCulled = false;
  s.wires.name = 'transit-debug-wires';
  ctx.scene.add(s.wires);
  return pts.length / 6;
}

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
      // the vehicles whose people the crowd's renderer draws this frame, and those seen into through the glass
      aboard: [],
      glassy: [],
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
    // the people near the eye: figures of the crowd's renderer (crew.js)
    const crews = crewsOf(ctx);
    const folk = {
      get count() {
        return s.visible && s.aboard.length ? crewsCount(s.aboard) : 0;
      },
      draw(R, eye) {
        drawCrews(s.aboard, R, eye, ctx.env.uniforms.uTime.value, airTemperature(ctx));
      },
    };
    crews.push(folk);
    s.off.push(() => crews.splice(crews.indexOf(folk), 1));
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
      /** The body of one of `vehicles` when it has gone `d` metres on (TransitSim.bodyAt): cars look where a tram goes. */
      bodyAt(v, d, L, b) {
        return s.service ? s.service.sim.bodyAt(v, d, L, b) : false;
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
      /**
       * Debug: draw the trolleybus contact wire pairs within `radius` metres (and along line-up
       * trolleybuses) so the pole tips can be checked against them; `false` removes them. Returns segments.
       */
      showWires(on = true, radius = 400) {
        return wireDebug(s, on, radius);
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
    chooseCrews(s, s.lineupVehicles, cp);
    if (s.lineupVehicles) {
      for (const v of s.lineupVehicles) drawn += drawOne(s, v, cp);
    } else if (s.service) {
      s.service.update(dt, ctx);
      chooseCrews(s, s.service.vehicles, cp);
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
    wireDebug(s, false, 0);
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
