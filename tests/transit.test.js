/**
 * Transit: catalog, geometry, timetables, trail placement (pure), and the service on the baked city
 * (skipped without public/data/spb/nav.vwz).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MODELS, SECTION_TYPES, PART_COUNT, COLOURS, MAT, modelInfo, boardText, routeLamps, pickModel, pickLivery, WIRE } from '../src/sim/transit/catalog.js';
import { buildSections, buildAllParts, packLod, sectionParams, PARAM_TEXELS } from '../src/sim/transit/build.js';
import { serviceAt, headwayAt, departuresIn, peakHeadway } from '../src/sim/transit/schedule.js';
import { Trail, VehiclePose, placeVehicle, sectionToWorld, poleTips } from '../src/sim/transit/trail.js';
import { layTrail, TransitVehicle } from '../src/sim/transit/draw.js';
import { buildInteriors } from '../src/sim/transit/interior.js';
import { Service } from '../src/sim/transit/service.js';
import { mulberry32 } from '../src/core/rng.js';

describe('transit catalog', () => {
  it('has the three modes, each section with sane numbers', () => {
    const modes = new Set(MODELS.map((m) => m.mode));
    expect([...modes].sort()).toEqual(['bus', 'tram', 'trolleybus']);
    for (const m of MODELS) {
      const info = modelInfo(m);
      expect(info.length).toBeGreaterThan(8);
      expect(info.length).toBeLessThan(30);
      for (const s of info.sections) {
        expect(s.chord).toBeGreaterThan(2);
        expect(s.refA).toBeLessThan(s.refB);
      }
      for (const s of m.sections) {
        for (const [a, b] of s.doors || []) {
          expect(a).toBeGreaterThan(0);
          expect(b).toBeLessThan(s.L);
          // no door over a wheel
          for (const ax of s.axles || []) expect(ax < a - 0.4 || ax > b + 0.4).toBe(true);
        }
      }
      if (m.mode === 'tram') expect(info.bogies.length).toBe(m.sections.length + 1);
    }
    expect(SECTION_TYPES.length).toBe(MODELS.reduce((n, m) => n + m.sections.length, 0));
  });

  it('uses the colours of the style bible', () => {
    expect(COLOURS.bus).toBe(0x1f9aa6);
    expect(COLOURS.trolley).toBe(0x1c6db5);
    expect(COLOURS.tramRed).toBe(0xc8102e);
    const rnd = mulberry32(3);
    for (const m of MODELS) {
      const l = pickLivery(m, rnd);
      if (m.mode === 'bus' && !m.electric) expect(l.c1).toBe(COLOURS.bus);
      if (m.mode === 'trolleybus') expect(l.c1).toBe(COLOURS.trolley);
    }
  });

  it('writes board texts and route lamps', () => {
    expect(boardText('Площадь Восстания')).toBe('ПЛ. ВОССТАНИЯ');
    expect(boardText('станция метро «Площадь Ленина»').length).toBeLessThanOrEqual(26);
    expect(routeLamps('3')).toEqual([3, 0]);
    expect(routeLamps('16')).toEqual([1, 3]);
  });

  it('picks retro trams only on the retro lines', () => {
    for (let k = 0; k < 200; k++) {
      const m = MODELS[pickModel('tram', '12', k / 200)];
      expect(m.retro).toBeFalsy();
      expect(MODELS[pickModel('bus', '22', k / 200)].mode).toBe('bus');
    }
    let retro = 0;
    for (let k = 0; k < 200; k++) if (MODELS[pickModel('tram', 'Т1', k / 200)].retro) retro++;
    expect(retro).toBeGreaterThan(120);
  });
});

describe('transit geometry', () => {
  const S = buildSections();
  const P = buildAllParts();

  it('is finite and wound to face its normals', () => {
    let bad = 0;
    let flipped = 0;
    for (const l of [...S, ...P]) {
      for (const t of l.perType) {
        for (let i = 0; i < t.mat.length; i += 3) {
          const p = (k) => [t.pos[k * 3], t.pos[k * 3 + 1], t.pos[k * 3 + 2]];
          const a = p(i);
          const b = p(i + 1);
          const c = p(i + 2);
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
          const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          const n = [0, 1, 2].map((j) => t.nrm[i * 3 + j] + t.nrm[i * 3 + 3 + j] + t.nrm[i * 3 + 6 + j]);
          if (![...a, ...b, ...c, ...n].every(Number.isFinite)) bad++;
          if (Math.hypot(...g) > 2e-3 && g[0] * n[0] + g[1] * n[1] + g[2] * n[2] < 0) flipped++;
        }
      }
    }
    expect(bad).toBe(0);
    expect(flipped).toBe(0);
  });

  it('keeps to the triangle budget per level', () => {
    expect(S.length).toBe(3);
    expect(P.length).toBe(2);
    // near: the moulded chin and the two-glass mirror heads on curved arms brought the buses to about 2630
    for (const t of S[0].perType) expect(t.tris).toBeLessThan(2700);
    for (const t of S[1].perType) expect(t.tris).toBeLessThan(800);
    for (const t of S[2].perType) expect(t.tris).toBeLessThan(60);
    expect(P[0].perType.length).toBe(PART_COUNT);
    const pk = packLod(S[0]);
    expect(pk.types).toBe(SECTION_TYPES.length);
    expect(pk.pos.length).toBe(pk.width * pk.rows * pk.types * 4);
  });

  it('hangs mirrors with glass on the cab sections at the near level only', () => {
    const glass = (t) => Array.from(t.mat).some((m) => m === MAT.MIRROR);
    SECTION_TYPES.forEach((st, i) => {
      const cab = MODELS[st.model].sections[st.section].front === 'cab';
      expect(glass(S[0].perType[i])).toBe(cab);
      expect(glass(S[1].perType[i])).toBe(false);
    });
  });

  it('gives every section type its shader parameters', () => {
    for (const t of SECTION_TYPES) {
      const p = sectionParams(MODELS[t.model], t.section);
      expect(p.length).toBe(PARAM_TEXELS * 4);
      expect([...p].every(Number.isFinite)).toBe(true);
    }
  });

  it('builds interiors for the rider', () => {
    for (let mi = 0; mi < MODELS.length; mi++) {
      const secs = buildInteriors(mi);
      expect(secs.length).toBe(MODELS[mi].sections.length);
      for (const s of secs) {
        expect(s.body.pos.length / 9).toBeGreaterThan(20);
        // built for the one vehicle being ridden only (shaped seat shells with curved backs, straps, poles,
        // validators, ad cards): up to about 13 000 triangles a section, once, not per instance
        expect(s.body.pos.length / 9).toBeLessThan(15000);
        expect([...s.body.pos].every(Number.isFinite)).toBe(true);
      }
    }
  }, 30000);
});

describe('transit timetables', () => {
  const route = { index: 3, id: 42, type: 'bus', ref: '22', graph: 'streets' };
  it('runs no service in the small hours', () => {
    expect(serviceAt(3)).toBe(0);
    expect(headwayAt(route, 3, 1)).toBe(Infinity);
    expect(serviceAt(8)).toBe(1);
  });

  it('keeps the headways of life.md 4.5', () => {
    const peak = headwayAt(route, 8, 1) / 60;
    expect(peak).toBeGreaterThanOrEqual(6);
    expect(peak).toBeLessThanOrEqual(10);
    const day = headwayAt(route, 13, 1) / 60;
    expect(day).toBeGreaterThan(peak);
    expect(day).toBeLessThanOrEqual(15);
    const tram = { ...route, type: 'tram', graph: 'tram' };
    expect(peakHeadway(tram) / 60).toBeGreaterThanOrEqual(6);
    // a crowded corridor stays at about 50 an hour at the peak
    const crowd = 20;
    const flow = (crowd * 3600) / headwayAt(route, 8, crowd);
    expect(flow).toBeLessThanOrEqual(50.01);
    expect(flow).toBeGreaterThan(40);
  });

  it('lists the departures inside a stretch of route', () => {
    const got = [];
    departuresIn(10000, 600, 100, 4, 8000, 1000, 3000, (n, u) => got.push([n, u]));
    expect(got.length).toBeGreaterThan(0);
    for (const [n, u] of got) {
      expect(u).toBeGreaterThanOrEqual(1000);
      expect(u).toBeLessThanOrEqual(3000);
      expect(u).toBeCloseTo(4 * (10000 - 100 - n * 600), 6);
    }
    // consecutive vehicles are a headway apart in space
    for (let i = 1; i < got.length; i++) expect(Math.abs(got[i][1] - got[i - 1][1])).toBeCloseTo(2400, 6);
  });
});

describe('transit trail and articulation', () => {
  it('places a straight bus exactly on the line', () => {
    const v = new TransitVehicle(MODELS.findIndex((m) => m.id === 'liaz5292'), 1);
    layTrail(v.trail, 0, 0, 0, 90, 0, 30);
    v.place();
    expect(v.pose.sz[0]).toBeCloseTo(0, 6);
    expect(v.pose.yaw[0]).toBeCloseTo(-Math.PI / 2, 6);
    // the front axle is at the trail head: the centre lies behind it by -refA
    expect(v.pose.sx[0]).toBeCloseTo(v.info.sections[0].refA, 6);
  });

  for (const id of ['vityaz', 'liaz6213', 'vmz6215', 'dostoevsky']) {
    it(`bends ${id} on a curve without gaps, bogies on the rails`, () => {
      const mi = MODELS.findIndex((m) => m.id === id);
      const v = new TransitVehicle(mi, 2);
      const R = 25;
      layTrail(v.trail, 0, 0, 0, 0, 1 / R, 45);
      v.place();
      const p = v.pose;
      const info = v.info;
      const a = new Float64Array(3);
      const b = new Float64Array(3);
      for (let i = 0; i < info.joints.length; i++) {
        sectionToWorld(p, i, 0, 0, info.sections[i].refB, a);
        sectionToWorld(p, i + 1, 0, 0, info.sections[i + 1].refA, b);
        expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(1e-6);
        expect(Math.abs(p.jbend[i])).toBeGreaterThan(0.05);
      }
      // the arc: the trail turns left going forwards, so the centre lies to the left of the front point
      const cx = -R;
      const cz = 0;
      for (let k = 0; k < info.bogies.length; k++) {
        expect(Math.abs(Math.hypot(p.bx[k] - cx, p.bz[k] - cz) - R)).toBeLessThan(0.01);
      }
      // section ends stay on the arc too (reference points)
      for (let i = 0; i < info.sections.length; i++) {
        sectionToWorld(p, i, 0, 0, info.sections[i].refA, a);
        expect(Math.abs(Math.hypot(a[0] - cx, a[2] - cz) - R)).toBeLessThan(0.01);
      }
    });
  }

  it('reaches the wire with the trolley poles', () => {
    const mi = MODELS.findIndex((m) => m.id === 'vmz5298');
    const v = new TransitVehicle(mi, 3);
    layTrail(v.trail, 0, 0, 0, 0, 0, 40, 1.0);
    v.place();
    const m = v.def;
    const s = m.sections[0];
    const base = new Float64Array(3);
    sectionToWorld(v.pose, 0, 0, m.H + 0.5, s.pole - s.L / 2, base);
    const out = new Float64Array(4);
    const baseBack = v.pose.backA[0] + (s.pole - s.L / 2 - v.info.sections[0].refA);
    poleTips(v.trail, baseBack, base[0], base[1], base[2], WIRE.height, WIRE.poleLength, WIRE.maxSide, out);
    expect(out[3]).toBe(1);
    expect(Math.hypot(out[0] - base[0], out[1] - base[1], out[2] - base[2])).toBeCloseTo(WIRE.poleLength, 1);
    // the tip trails behind the base, on the wire line one metre to the right
    expect(out[2]).toBeGreaterThan(base[2]);
    expect(out[0]).toBeCloseTo(1.0, 1);
    // out of reach: folded
    layTrail(v.trail, 0, 0, 0, 0, 0, 40, 6.0);
    v.place();
    poleTips(v.trail, baseBack, base[0], base[1], base[2], WIRE.height, WIRE.poleLength, WIRE.maxSide, out);
    expect(out[3]).toBe(0);
  });

  it('keeps the trail head exact while moving', () => {
    const t = new Trail(64, 0.4);
    t.reset(0, 0, 0, 0, -1, 10);
    for (let k = 1; k <= 100; k++) t.push(0, 0, -k * 0.13);
    expect(t.z[t.head]).toBeCloseTo(-13, 6);
    const o = new Float64Array(8);
    t.at(5, o);
    expect(o[2]).toBeCloseTo(-8, 6);
    expect(t.chordBack(0, 6, 0, -13)).toBeCloseTo(6, 6);
  });
});

/* ------------------------------------------------------------------------------- on the real city */

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const have = existsSync(FILE);

describe.skipIf(!have)('transit service on the real city', () => {
  let nav;
  let TransitSim;
  let STATE;
  let createProjection;

  beforeAll(async () => {
    const { buildNav } = await import('../src/sim/nav/build.js');
    const { createNav } = await import('../src/sim/nav.js');
    ({ TransitSim, STATE } = await import('../src/sim/transit/sim.js'));
    ({ createProjection } = await import('../src/core/geo.js'));
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
  }, 240000);

  /** Oriented boxes of two sections overlap by more than `tol` (separating axis test in plan). */
  function overlap(a, ia, b, ib, tol) {
    const box = (v, i) => {
      const L = v.info.sections[i].L / 2;
      const w = v.def.hw;
      const yaw = v.pose.yaw[i];
      // local -Z forward: axis f = (-sin yaw, -cos yaw), right r = (cos yaw, -sin yaw)
      return { x: v.pose.sx[i], z: v.pose.sz[i], f: [-Math.sin(yaw), -Math.cos(yaw)], r: [Math.cos(yaw), -Math.sin(yaw)], L, w };
    };
    const A = box(a, ia);
    const B = box(b, ib);
    const d = [B.x - A.x, B.z - A.z];
    for (const ax of [A.f, A.r, B.f, B.r]) {
      const ra = A.L * Math.abs(A.f[0] * ax[0] + A.f[1] * ax[1]) + A.w * Math.abs(A.r[0] * ax[0] + A.r[1] * ax[1]);
      const rb = B.L * Math.abs(B.f[0] * ax[0] + B.f[1] * ax[1]) + B.w * Math.abs(B.r[0] * ax[0] + B.r[1] * ax[1]);
      if (Math.abs(d[0] * ax[0] + d[1] * ax[1]) > ra + rb - tol) return false;
    }
    return true;
  }

  function run(lat, lon, seconds, hours = 13) {
    const proj = createProjection(59.93903, 30.31577);
    const p = proj.project(lat, lon);
    const x = p.e;
    const z = -p.n;
    const sim = new TransitSim(nav, { seed: 11 });
    sim.setArea(x, z, 900);
    sim.setPlayer(x, 0, z, false);
    sim.setClock(hours, 1, 40);
    const dt = 1 / 20;
    const out = { sim, maxBogie: 0, overlaps: 0, missed: 0, checked: 0, maxHeadErr: 0, modes: new Set(), ms: 0, doors: 0 };
    const hit = { de: -1, lane: 0, s: 0, dist: 0 };
    const S = nav.createSample();
    const t0 = performance.now();
    for (let i = 0; i < seconds / dt; i++) {
      sim.step(dt);
      for (const v of sim.vehicles) if (v.events & 3) out.doors++;
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      nav.tramOccupancy.time += dt;
      if (i % 10) continue;
      const vs = sim.vehicles;
      for (const v of vs) {
        out.modes.add(v.def.mode);
        // the trail head is the cursor on its lane line
        v.cur.sample(S);
        out.maxHeadErr = Math.max(out.maxHeadErr, Math.hypot(S.x - v.trail.x[v.trail.head], S.z - v.trail.z[v.trail.head]));
        // tram bogies on the track centre line
        if (v.def.mode === 'tram' && v.age > 20) {
          for (let k = 0; k < v.info.bogies.length; k++) {
            const de = nav.tram.locate(v.pose.bx[k], v.pose.bz[k], 0, 0, 3, hit);
            if (de >= 0) out.maxBogie = Math.max(out.maxBogie, hit.dist);
          }
        }
      }
      for (let a = 0; a < vs.length; a++) {
        for (let b = a + 1; b < vs.length; b++) {
          if (Math.hypot(vs[a].cx - vs[b].cx, vs[a].cz - vs[b].cz) > 40) continue;
          for (let ia = 0; ia < vs[a].pose.n; ia++) for (let ib = 0; ib < vs[b].pose.n; ib++) if (overlap(vs[a], ia, vs[b], ib, 0.3)) out.overlaps++;
        }
      }
    }
    out.ms = (performance.now() - t0) / (seconds / dt);
    // every stop a vehicle drove past after it appeared was served
    const tr = nav.transit;
    for (const v of sim.vehicles) {
      const r = v.route;
      for (let k = r.stop0; k < r.stop0 + r.stopCount; k++) {
        if (tr.stopRun[k] !== v.run) continue;
        const at = sim._stopAt(v, k);
        if (at > v.runS0 + 3 && at < v.runS - 3) {
          out.checked++;
          if (!v.served.includes(k)) out.missed++;
        }
      }
    }
    return out;
  }

  it('runs buses and trolleybuses on Nevsky, stopping at every stop, never overlapping', () => {
    const r = run(59.9356, 30.3255, 240);
    const st = r.sim.stats;
    expect(st.spawned).toBeGreaterThan(8);
    expect(r.modes.has('trolleybus')).toBe(true);
    expect(r.modes.has('bus')).toBe(true);
    expect(st.stopsServed).toBeGreaterThan(5);
    // the doors open once and close once at a stop (each is a sound)
    expect(r.doors).toBeLessThanOrEqual(2 * (st.stopsServed + r.sim.vehicles.length));
    expect(r.checked).toBeGreaterThan(3);
    expect(r.missed).toBe(0);
    expect(r.overlaps).toBe(0);
    expect(r.maxHeadErr).toBeLessThan(1e-6);
    expect(r.ms).toBeLessThan(5);
  }, 120000);

  it('runs trams on Sadovaya with the bogies on the track', () => {
    const r = run(59.9335, 30.333, 240);
    expect(r.modes.has('tram')).toBe(true);
    expect(r.maxBogie).toBeLessThan(0.05);
    expect(r.overlaps).toBe(0);
    expect(r.missed).toBe(0);
  }, 120000);

  it('keeps the vehicles of a route apart and runs nothing at 3 a.m.', () => {
    const r = run(59.9356, 30.3255, 60);
    const byRoute = new Map();
    for (const v of r.sim.vehicles) {
      const k = `${v.ri}:${v.run}`;
      if (!byRoute.has(k)) byRoute.set(k, []);
      byRoute.get(k).push(v.runS);
    }
    for (const list of byRoute.values()) {
      list.sort((a, b) => a - b);
      for (let i = 1; i < list.length; i++) expect(list[i] - list[i - 1]).toBeGreaterThan(30);
    }
    const night = run(59.9356, 30.3255, 20, 3);
    expect(night.sim.vehicles.length).toBe(0);
    expect(STATE.DWELL).toBe(1);
  }, 120000);

  it('drives on through the loop after the last stop instead of ending on the rails before the player', () => {
    const sim = new TransitSim(nav, { seed: 3 });
    let inner = 0;
    let on = 0;
    for (const r of nav.transit.routes) {
      const g = nav.transit.graphOf(r);
      r.runs.forEach((run, k) => {
        const last = run.des[run.des.length - 1];
        if (g.isBorder(g.endNode(last))) return;
        inner++;
        const q = sim._onward(r, k);
        if (!q) return;
        on++;
        const long = q.runs[k];
        expect(long.length).toBeGreaterThan(run.length + 100);
        for (let i = 0; i + 1 < long.des.length; i++) expect(g.endNode(long.des[i])).toBe(g.startNode(long.des[i + 1]));
      });
    }
    expect(inner).toBeGreaterThan(20);
    expect(on).toBeGreaterThan(inner * 0.95);
  }, 120000);
});

describe('transit: the sound of the vehicles', () => {
  it('keeps nothing of a trolleybus that has gone by', () => {
    const loop = () => ({ set() {}, setGain() {}, setRate() {}, stop() {} });
    const ctx = { settings: { get: () => true }, camera: { position: { x: 0, y: 1.7, z: 0 } }, audio: { loopOn: loop, playAt() {} }, world: {} };
    const sim = { vehicles: [] };
    const service = new Service(ctx, {}, sim);
    const bus = (x) => ({ def: { mode: 'trolleybus' }, cx: x, cy: 2, cz: 0, v: 8, tip: [x, 5, 0, 1], events: 0 });
    for (let k = 0; k < 200; k++) {
      // two are always near, a new one takes the place of the one that left
      sim.vehicles = [bus(10 + (k % 40)), bus(-20)];
      for (let i = 0; i < 5; i++) service._sound(0.1);
      expect(service._ticks.size).toBe(2);
      expect(service._snd.size).toBe(2);
    }
    // one drives out of earshot, one is taken away by the simulation
    sim.vehicles[0].cx = 500;
    sim.onRemove(sim.vehicles.pop());
    service._sound(0.1);
    expect(service._ticks.size).toBe(0);
    expect(service._snd.size).toBe(0);
  });
});
