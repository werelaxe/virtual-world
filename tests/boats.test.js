/**
 * Boats (src/sim/boats/): schedules, clearance under bridges, vessel models, bridges from chunks, and the
 * routes and the traffic on the real water graph of Saint Petersburg (skipped when the baked files are absent).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  hourFactor,
  monthFactor,
  inSeason,
  dayOfYear,
  boatsPerKm,
  flotillaFactor,
  meteorPhase,
  weatherFactor,
} from '../src/sim/boats/schedule.js';
import { passInterval, bestClearance, BRIDGE_MARGIN, WaterNet } from '../src/sim/boats/network.js';
import { TYPE_LIST, TYPES, vesselClass, waterClass, WATER } from '../src/sim/boats/types.js';
import { buildModel, CODE } from '../src/sim/boats/models.js';
import { ringArea, collectBridges, addChunkBridges, bridgeRecords } from '../src/sim/boats/worker.js';
import { laneFor, buildRoutes, buildLandings } from '../src/sim/boats/routes.js';
import { PLACES } from '../src/sim/boats/places.js';
import { BoatSim, MODE } from '../src/sim/boats/sim.js';

describe('boat schedule (life.md 2.2, 2.3, 8.6, 10.4)', () => {
  it('follows the hour column and the season dates', () => {
    expect(hourFactor(15)).toBe(1);
    expect(hourFactor(6)).toBe(0);
    expect(hourFactor(1)).toBeCloseTo(0.5);
    expect(hourFactor(10.5)).toBeCloseTo(0.375);
    expect(inSeason('river', dayOfYear(4, 10))).toBe(true);
    expect(inSeason('river', dayOfYear(4, 9))).toBe(false);
    expect(inSeason('canal', dayOfYear(4, 19))).toBe(false);
    expect(inSeason('canal', dayOfYear(11, 15))).toBe(true);
    expect(inSeason('canal', dayOfYear(11, 16))).toBe(false);
    expect(inSeason('river', dayOfYear(12, 15))).toBe(false);
    expect(monthFactor(dayOfYear(7, 15))).toBeCloseTo(1, 1);
    expect(monthFactor(dayOfYear(1, 15))).toBe(0);
  });

  it('empties the canals after 23:00 and keeps the Neva', () => {
    const july = dayOfYear(7, 10);
    expect(boatsPerKm('Мойка', false, { hours: 15, doy: july })).toBeGreaterThan(5);
    expect(boatsPerKm('Мойка', false, { hours: 23.5, doy: july })).toBe(0);
    expect(boatsPerKm('Нева', true, { hours: 0.5, doy: july })).toBeGreaterThan(1);
    expect(boatsPerKm('Нева', true, { hours: 15, doy: dayOfYear(1, 20) })).toBe(0);
    expect(boatsPerKm('Нева', true, { hours: 15, doy: july, wind: 15 })).toBe(0);
    // rain thins them (2.4)
    const dry = boatsPerKm('Фонтанка', false, { hours: 15, doy: july, weather: weatherFactor({}) });
    const wet = boatsPerKm('Фонтанка', false, { hours: 15, doy: july, weather: weatherFactor({ rain: 0.6 }) });
    expect(wet).toBeCloseTo(dry * 0.6, 5);
  });

  it('gathers the flotilla before Palace Bridge opens, and sends a Meteor every half hour', () => {
    const july = dayOfYear(7, 10);
    expect(flotillaFactor(1.0, july)).toBeGreaterThan(0.9);
    expect(flotillaFactor(22, july)).toBe(0);
    expect(flotillaFactor(1.0, dayOfYear(1, 10))).toBe(0);
    expect(meteorPhase(10.25)).toBeCloseTo(15);
    expect(meteorPhase(9)).toBe(-1);
  });
});

describe('clearance under a bridge (life.md 8.4)', () => {
  // a vault: 3.0 m in the middle, falling to 1.5 m at the sides, lateral offsets -8..8 every 0.25 m
  const crossing = () => {
    const n = 65;
    const clr = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const d = -8 + k * 0.25;
      clr[k] = 3.0 - 1.5 * (d / 8) * (d / 8);
    }
    return { s: 0, bridge: 1, name: 'test', reach: 10, d0: -8, clr, lo: -9, hi: 9, cache: new Map() };
  };

  it('finds the band where a vessel keeps the margin, and none for a tall one', () => {
    const c = crossing();
    const iv = passInterval(c, { key: 'a', height: 2.2, top: 1, beam: 4 });
    expect(iv).not.toBeNull();
    // at the band's edges the top of the vessel still clears with the margin
    for (const d of iv) {
      for (let q = -1; q <= 1; q += 0.25) {
        const k = Math.round((d + q + 8) / 0.25);
        expect(c.clr[k]).toBeGreaterThanOrEqual(2.2 + BRIDGE_MARGIN - 1e-6);
      }
    }
    expect(passInterval(c, { key: 'b', height: 2.8, top: 1, beam: 4 })).toBeNull();
    expect(bestClearance(c).clr).toBeCloseTo(3.0);
    expect(bestClearance(c).delta).toBeCloseTo(0);
  });
});

describe('vessel models (life.md 8.1)', () => {
  it('builds every type with finite geometry, its seats and lamps, within its height', () => {
    for (const t of TYPE_LIST) {
      for (const lod of [0, 1]) {
        const m = buildModel(t, lod);
        expect(m.triangles, t.id).toBeGreaterThan(100);
        expect(m.position.length).toBe(m.triangles * 9);
        let ymax = -Infinity;
        // plain loops, one assertion each: an expect per float takes seconds
        let nonFinite = 0;
        for (let i = 0; i < m.position.length; i++) if (!Number.isFinite(m.position[i])) nonFinite++;
        expect(nonFinite, t.id).toBe(0);
        let worstNormal = 0;
        for (let i = 0; i < m.normal.length; i += 3) {
          const l = Math.hypot(m.normal[i], m.normal[i + 1], m.normal[i + 2]);
          worstNormal = Math.max(worstNormal, Math.abs(l - 1));
        }
        expect(worstNormal, t.id).toBeLessThan(1e-3);
        for (let i = 1; i < m.position.length; i += 3) ymax = Math.max(ymax, m.position[i]);
        // nothing of a moving vessel stands above the height it is checked against under bridges
        if (!t.moored) expect(ymax, t.id).toBeLessThanOrEqual(t.height + 0.02);
        if (lod === 0 && t.seats > 0) expect(m.seats, t.id).toBeGreaterThan(Math.min(4, t.seats - 1));
      }
      const m0 = buildModel(t, 0);
      // navigation lights: red to port (-X), green to starboard (+X)
      for (let i = 0; i < m0.lights.length; i += 4) {
        if (m0.lights[i + 3] === 0) expect(m0.lights[i]).toBeLessThan(0);
        if (m0.lights[i + 3] === 1) expect(m0.lights[i]).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the true dimensions of the canal boats and the Meteor', () => {
    expect(TYPES.fontanka.length).toBeGreaterThanOrEqual(20);
    expect(TYPES.fontanka.height).toBeGreaterThanOrEqual(2.3);
    expect(TYPES.moika.height).toBeGreaterThanOrEqual(2.2);
    expect(TYPES.meteor.length).toBe(34.6);
    expect(TYPES.meteor.beam).toBe(9.5);
    expect(TYPES.meteor.height).toBe(5.63);
    expect(TYPES.meteor.height + TYPES.meteor.foils).toBeCloseTo(6.78, 2);
    const m = buildModel(TYPES.meteor, 0);
    let zmin = 0, zmax = 0;
    for (let i = 2; i < m.position.length; i += 3) (zmin = Math.min(zmin, m.position[i])), (zmax = Math.max(zmax, m.position[i]));
    expect(zmax - zmin).toBeGreaterThan(34);
    expect(zmax - zmin).toBeLessThan(39);
    expect(waterClass(20)).toBe(WATER.CANAL);
    expect(waterClass(60)).toBe(WATER.FONTANKA);
    expect(waterClass(250)).toBe(WATER.RIVER);
    const vc = vesselClass(TYPES.fontanka);
    expect(vc.height).toBe(TYPES.fontanka.height);
  });

  it('marks the passengers by seat', () => {
    const m = buildModel(TYPES.fontanka, 0);
    let persons = 0;
    for (let i = 0; i < m.aux.length; i += 2) if (m.aux[i] === CODE.PERSON) persons++;
    expect(persons).toBeGreaterThan(m.seats * 10);
    // the canal boat's rider stands in the aisle, so no passenger gives up a seat;
    // on the taxi the rider takes a seat and that passenger is hidden
    expect(m.rideSeat).toBe(0);
    expect(buildModel(TYPES.taxi, 0).rideSeat).toBeGreaterThan(0);
  });
});

describe('bridges from chunk tiles', () => {
  it('measures the deck width from its pieces and skips side ramps and dry bridges', () => {
    expect(ringArea([0, 0, 100, 0, 100, 100, 0, 100])).toBe(10000);
    // a 20 m x 10 m deck cut in two tiles (centimetres), axis 20 m long
    const piece = (x0) => ({ id: 5, n: 'Тестовый мост', ax: [0, 0, 20, 0], L: 20, rise: 3, ramp: 0.5, th: 1, wt: 1, p: [[x0 * 100, 0, (x0 + 10) * 100, 0, (x0 + 10) * 100, 1000, x0 * 100, 1000]] });
    const chunk = { tiles: { '0_0': { bridges: [piece(0), { ...piece(0), id: 6, of: 5 }, { ...piece(0), id: 7, wt: 0 }] }, '1_0': { bridges: [piece(10)] } } };
    const list = collectBridges([chunk]);
    expect(list.length).toBe(1);
    expect(list[0].hw).toBeCloseTo(5);
    const acc = addChunkBridges([{ tiles: { a: { bridges: [piece(0)] } } }]);
    addChunkBridges([{ tiles: { b: { bridges: [piece(10)] } } }], acc);
    expect(bridgeRecords(acc)[0].hw).toBeCloseTo(5);
  });

  it('keeps boats in their lane by the width of the water', () => {
    expect(laneFor(10)).toBe(1);
    expect(laneFor(24)).toBeCloseTo(5.28);
    expect(laneFor(60)).toBeCloseTo(12);
    expect(laneFor(400)).toBe(70);
  });
});

const NAV = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const CHUNKS = fileURLToPath(new URL('../public/data/spb/chunks/', import.meta.url));
const have = existsSync(NAV) && existsSync(CHUNKS);

describe.skipIf(!have)('boats on the real water of Saint Petersburg', () => {
  let net;
  let set;
  let landings;
  let calls;
  let toWorld;

  beforeAll(async () => {
    const { buildNav } = await import('../src/sim/nav/build.js');
    const { NavGraph } = await import('../src/sim/nav/graph.js');
    const { createProjection } = await import('../src/core/geo.js');
    const json = JSON.parse(gunzipSync(readFileSync(NAV)).toString('utf8'));
    const data = buildNav(json);
    const g = new NavGraph(data.water, { names: data.names });
    net = new WaterNet(g, { names: data.names });
    const acc = new Map();
    for (const f of readdirSync(CHUNKS)) {
      if (!f.endsWith('.vwz')) continue;
      addChunkBridges([JSON.parse(gunzipSync(readFileSync(CHUNKS + f)).toString('utf8'))], acc);
    }
    net.addBridges(bridgeRecords(acc));
    const city = JSON.parse(readFileSync(fileURLToPath(new URL('../cities/spb/city.json', import.meta.url)), 'utf8'));
    const o = city.origin || {};
    const proj = createProjection(o.lat ?? 59.93903, o.lon ?? 30.31577);
    toWorld = (lat, lon) => {
      const p = proj.project(lat, lon);
      return { x: p.e, z: -p.n };
    };
    set = buildRoutes(net, PLACES.spb, toWorld);
    ({ landings, calls } = buildLandings(net, set.routes, PLACES.spb, toWorld));
  }, 120000);

  it('builds every route, and the canal boats can do the classic loop', () => {
    expect(set.failed).toEqual([]);
    const classic = set.routes.find((e) => e.id === 'classic');
    expect(classic.route.length).toBeGreaterThan(8000);
    expect(classic.route.length).toBeLessThan(12000);
    expect(classic.types).toContain('moika');
    expect(classic.route.crossings.length).toBeGreaterThan(20);
    // Neva ships never enter a canal, and only canal craft go on the canal routes
    for (const e of set.routes) {
      if (e.id !== 'neva') expect(e.types).not.toContain('neva');
    }
    const neva = set.routes.find((e) => e.id === 'neva');
    expect(neva.types).toContain('neva');
  });

  it('lets no vessel type onto a route with a span lower than it plus the margin', () => {
    for (const e of set.routes) {
      for (const id of e.types) {
        const vc = vesselClass(TYPES[id]);
        for (const c of e.route.crossings) expect(passInterval(c, vc), `${id} under ${c.name} on ${e.id}`).not.toBeNull();
      }
    }
    // the Meteor (5.63 m) does not fit under Palace Bridge in the data, which is why it leaves westwards
    const neva = set.routes.find((e) => e.id === 'neva');
    const palace = neva.route.crossings.find((c) => c.name === 'Дворцовый мост');
    expect(palace).toBeTruthy();
    expect(passInterval(palace, vesselClass(TYPES.meteor))).toBeNull();
  });

  it('places the landings on the water beside the lanes', () => {
    expect(landings.length).toBeGreaterThan(8);
    for (const L of landings) {
      for (const e of set.routes) {
        const R = e.route;
        for (let i = 0; i < R.n; i += 2) expect(Math.hypot(R.x[i] - L.x, R.z[i] - L.z)).toBeGreaterThan(L.beam / 2 + 3);
      }
    }
    expect(Object.values(calls).reduce((a, l) => a + l.length, 0)).toBeGreaterThan(10);
    // checks every landing against every route point: ~2.2 s idle, ~4.4 s with all cores busy
  }, 60000);

  it('runs an afternoon of traffic without a boat under a low span, and empties the canals at night', () => {
    const obstacles = landings.map((L) => ({ x: L.x, z: L.z, hx: L.hx, hz: L.hz, length: L.length, beam: L.beam, landing: L }));
    const sim = new BoatSim({ routes: set.routes, stops: calls, seed: 3, obstacles });
    const P = toWorld(59.9395, 30.32);
    const doy = dayOfYear(7, 10);
    let low = 0, maxBoats = 0, moored = 0, pairs = 0, touching = 0, bothWays = 0;
    // two hulls touch: points along each axis closer than their half beams
    const touch = (A, B) => {
      if (Math.hypot(A.x - B.x, A.z - B.z) > (A.t.length + B.t.length) / 2) return false;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const ax = A.x + A.hx * A.t.length * 0.2 * i, az = A.z + A.hz * A.t.length * 0.2 * i;
        const bx = B.x + B.hx * B.t.length * 0.2 * j, bz = B.z + B.hz * B.t.length * 0.2 * j;
        if (Math.hypot(ax - bx, az - bz) < (A.t.beam + B.t.beam) * 0.45) return true;
      }
      return false;
    };
    for (let k = 0; k < 3000; k++) {
      sim.update(0.2, { hours: 15 + k * 0.2 / 3600, doy, px: P.x, pz: P.z, fx: 0, fz: -1, radius: 1000, density: 1, warm: k === 0 });
      maxBoats = Math.max(maxBoats, sim.boats.length);
      if (k % 5) continue;
      for (let a = 0; a < sim.boats.length; a++) for (let c = a + 1; c < sim.boats.length; c++) {
        pairs++;
        if (touch(sim.boats[a], sim.boats[c])) touching++;
      }
      // the Winter Canal is taken one way at a time
      for (const st of sim.oneWay.values()) {
        const dirs = new Set();
        for (const id of st.boats) {
          const b = sim.boats.find((o) => o.id === id);
          const g = b && b.r._oneWay.find((q) => q.st === st);
          if (g) dirs.add(g.dir);
        }
        if (dirs.size > 1) bothWays++;
      }
      for (const b of sim.boats) {
        if (b.mode === MODE.MOORED) moored++;
        const R = b.r.route;
        for (const c of R.crossings) {
          if (Math.abs(R.wrap(c.s - b.s + R.length / 2) - R.length / 2) > c.reach) continue;
          let mn = Infinity;
          for (let q = -b.t.top; q <= b.t.top + 1e-6; q += 0.25) {
            const i = Math.round((b.d + q - c.d0) / 0.25);
            if (i >= 0 && i < c.clr.length) mn = Math.min(mn, c.clr[i]);
          }
          if (mn < b.t.height + BRIDGE_MARGIN - 0.13) low++;
        }
        // on the water: inside the route's bounds
        const i = R.sample(b.s, 0, { x: 0, z: 0, hx: 0, hz: 0, i: 0 }).i;
        const bb = R.bounds(i, [0, 0]);
        expect(b.d).toBeGreaterThanOrEqual(bb[0]);
        expect(b.d).toBeLessThanOrEqual(bb[1]);
      }
    }
    expect(low).toBe(0);
    expect(bothWays).toBe(0);
    // boats keep clear of each other: a touch now and then at a busy junction at most
    expect(touching / Math.max(1, pairs)).toBeLessThan(2e-4);
    expect(maxBoats).toBeGreaterThan(15);
    expect(moored).toBeGreaterThan(0);
    // 23:30: canal boats leave, only Neva ships remain
    for (let k = 0; k < 50; k++) sim.update(0.2, { hours: 23.5, doy, px: P.x, pz: P.z, fx: 0, fz: -1, radius: 1000, density: 1, warm: k === 0 });
    for (const b of sim.boats) expect(['neva', 'banquet']).toContain(b.t.id);
    // winter: nothing
    for (let k = 0; k < 20; k++) sim.update(0.2, { hours: 14, doy: dayOfYear(1, 20), px: P.x, pz: P.z, radius: 1000, density: 1, warm: k === 0 });
    expect(sim.boats.length).toBe(0);
  }, 120000);
});
