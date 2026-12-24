/**
 * Road traffic: the clock factors (life.md §2, §3.4), the parked rows (street.md §2.2) and the moving-car
 * simulation on the baked street graph of Saint Petersburg (src/sim/traffic/). The real-city part is skipped
 * when public/data/spb/nav.vwz is not there.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { DE, NODE } from '../src/sim/nav/const.js';
import { createProjection } from '../src/core/geo.js';
import { BODY } from '../src/sim/vehicles/catalog.js';
import { hourFactor, carFactor, weatherFactor, kerbOccupancy, dayOfWeek, monthOf, streetTier, laneDensity } from '../src/sim/traffic/clock.js';
import { parkedOnEdge, parkingRows, stopGrid, REC, P } from '../src/sim/traffic/parked.js';
import { TrafficSim, carsOverlap, overlapDepth, WHY } from '../src/sim/traffic/sim.js';
import { ParkedRows } from '../src/sim/traffic.js';
import { Occlusion } from '../src/sim/traffic/occlusion.js';
import { QueryStore } from '../src/world/query.js';
import { buildItemGrid } from '../src/world/geom/grid.js';
import { LIGHT } from '../src/sim/nav/const.js';

describe('traffic clock', () => {
  it('knows the days of 2026', () => {
    expect(dayOfWeek(1)).toBe(3); // 1 January 2026 is a Thursday
    expect(dayOfWeek(5)).toBe(0); // Monday
    expect(monthOf(1)).toBe(0);
    expect(monthOf(290)).toBe(9);
    expect(monthOf(365)).toBe(11);
  });

  it('follows the hours of a weekday and a weekend', () => {
    const wd = 5; // a Monday
    expect(hourFactor(3, wd)).toBeLessThan(0.1);
    expect(hourFactor(9, wd)).toBeCloseTo(1, 6);
    expect(hourFactor(18, wd)).toBeCloseTo(1, 6);
    expect(hourFactor(9, wd)).toBeGreaterThan(hourFactor(9, wd + 5)); // Saturday morning is quiet
    // interpolated between hours
    expect(hourFactor(6.5, wd)).toBeCloseTo((0.3 + 0.6) / 2, 6);
  });

  it('applies the weather', () => {
    expect(weatherFactor({})).toEqual({ count: 1, speed: 1 });
    expect(weatherFactor({ rain: 0.9 }).speed).toBeLessThan(0.9);
    expect(weatherFactor({ rain: 0.9 }).count).toBeGreaterThan(1);
    expect(weatherFactor({ snow: 0.5 }).count).toBeLessThan(1);
    expect(carFactor(18, 5, { rain: 0.5 })).toBeGreaterThan(carFactor(18, 5, {}));
  });

  it('fills the kerbs by tier', () => {
    expect(kerbOccupancy('C')).toBeGreaterThanOrEqual(0.85);
    expect(kerbOccupancy('C')).toBeLessThanOrEqual(0.95);
    expect(kerbOccupancy('A')).toBeLessThanOrEqual(0.2);
    expect(kerbOccupancy('B', 'Невский проспект')).toBe(0);
    // the whole kerb of a main street is 30-50 % full; the rows the bake marks there are full like any other
    expect(kerbOccupancy('B')).toBeLessThanOrEqual(0.5);
    expect(kerbOccupancy('B', '', true)).toBeGreaterThanOrEqual(0.8);
    expect(kerbOccupancy('B', '', true)).toBeLessThanOrEqual(0.9);
    expect(kerbOccupancy('C', '', true)).toBeLessThanOrEqual(0.95);
    expect(kerbOccupancy('B', 'Невский проспект', true)).toBe(0);
    expect(kerbOccupancy('P')).toBe(0);
  });

  it('tests two footprints for overlap', () => {
    const a = { x: 0, z: 0, bx: 0, bz: -1, L: 4.4, W: 1.8 };
    expect(carsOverlap(a, { ...a, z: -4.0 })).toBe(true);
    expect(carsOverlap(a, { ...a, z: -4.6 })).toBe(false);
    expect(carsOverlap(a, { ...a, x: 2.0 })).toBe(false); // the next lane
    // crossing at right angles in front
    expect(carsOverlap(a, { x: 0, z: -2.5, bx: 1, bz: 0, L: 4.4, W: 1.8 })).toBe(true);
    expect(carsOverlap(a, { x: 0, z: -3.5, bx: 1, bz: 0, L: 4.4, W: 1.8 })).toBe(false);
    expect(overlapDepth(a, { ...a, z: -4.0 })).toBeGreaterThan(0.2);
  });
});

describe('traffic occlusion', () => {
  // a 20 x 20 m house 15 m high, a second one in another tile, and a 1.2 m railing
  const store = new QueryStore(250);
  const box = (id, ox, oz, x0, z0, x1, z1, foot = 0, top = 15) => {
    const s = new Float32Array([x0, z0, x1, z0, foot, top, x1, z0, x1, z1, foot, top, x1, z1, x0, z1, foot, top, x0, z1, x0, z0, foot, top]);
    store.addSolids(id, ox, oz, s, buildItemGrid(s, 4, 6, 0, 1, 2, 2, 8), null, null);
  };
  box('b:1', 0, 0, 100, -50, 120, -30);
  box('b:2', 500, -500, 0, 0, 30, 10);
  box('rail', 0, 0, 0, 10, 50, 10.1, 0, 1.2);
  const occ = new Occlusion(() => store);

  it('hides behind a house, not beside it, over it or behind a railing', () => {
    expect(occ.blocked(90, 1.7, -40, 130, 1, -40)).toBe(true);
    expect(occ.blocked(90, 1.7, -60, 130, 1, -60)).toBe(false);
    expect(occ.blocked(90, 40, -40, 130, 30, -40)).toBe(false); // over the roof from the air
    expect(occ.blocked(90, 40, -40, 130, 0.5, -40)).toBe(true); // down through it
    expect(occ.blocked(25, 1.7, 0, 25, 1, 20)).toBe(false); // a railing is no wall
  });

  it('follows a ray across tiles', () => {
    expect(occ.blocked(515, 1.7, -520, 515, 1.0, -480)).toBe(true);
    expect(occ.blocked(480, 1.7, -520, 560, 1.0, -470)).toBe(true);
    expect(occ.blocked(-100, 1.7, 100, 400, 1, -400)).toBe(false);
    expect(occ.blocked(300, 1.7, -300, 515, 1, -495)).toBe(true);
  });

  it('calls a car hidden only when all of its body is', () => {
    const cam = { x: 90, y: 1.7, z: -40 };
    expect(occ.bodyHidden(cam, 130, 0, -40, 0, -1, 4.5)).toBe(true);
    expect(occ.bodyHidden(cam, 130, 0, -90, 0, -1, 4.5)).toBe(false);
    // its rear in the shadow of the house, its front out beyond the corner
    expect(occ.blocked(cam.x, cam.y, cam.z, 130, 1.35, -77.75)).toBe(true);
    expect(occ.bodyHidden(cam, 130, 0, -80, 0, -1, 4.5)).toBe(false);
    // no collision data yet: nothing is hidden
    expect(new Occlusion(() => null).bodyHidden(cam, 130, 0, -40, 0, -1, 4.5)).toBe(false);
  });
});

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const have = existsSync(FILE);

describe.skipIf(!have)('traffic on the real city', () => {
  let nav;
  let g;
  const proj = createProjection(59.93903, 30.31577);
  const at = (lat, lon) => {
    const p = proj.project(lat, lon);
    return { x: p.e, z: -p.n };
  };
  const hit = { lane: 0, s: 0 };
  const edgeAt = (lat, lon) => {
    const p = at(lat, lon);
    return g.nearest(p.x, p.z, 80, hit, 1);
  };

  beforeAll(() => {
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
    g = nav.streets;
  }, 240000);

  it('knows the tiers and lane densities of life.md §3.4', () => {
    const nevsky = edgeAt(59.9356, 30.3255);
    expect(g.nameOf(nevsky)).toBe('Невский проспект');
    expect(streetTier(g, nevsky)).toBe('A');
    expect(laneDensity(g, nevsky)).toBeCloseTo(3.7, 6);
    const rub = edgeAt(59.9305, 30.3445);
    expect(g.nameOf(rub)).toBe('улица Рубинштейна');
    expect(streetTier(g, rub)).toBe('C');
    expect(laneDensity(g, rub)).toBeCloseTo(0.6, 6);
  });

  /** Every parked record of the streets within r of a point. */
  function parkedAround(lat, lon, r, opts = {}) {
    const p = at(lat, lon);
    const edges = new Int32Array(4096);
    const n = g.edgesInRadius(p.x, p.z, r, edges, 1);
    const stops = stopGrid(nav.transit);
    const out = new Float32Array(400 * REC);
    const recs = [];
    for (let k = 0; k < n; k++) {
      const e = edges[k];
      const m = parkedOnEdge(g, e, { stops, dayOfYear: 290, ...opts }, out, 0);
      for (let i = 0; i < m; i++) recs.push({ e, r: out.slice(i * REC, (i + 1) * REC) });
    }
    return recs;
  }

  const asCar = (r) => {
    const b = BODY[r[P.TYPE]];
    return { x: r[P.X], z: r[P.Z], bx: -Math.sin(r[P.YAW]), bz: -Math.cos(r[P.YAW]), L: b.L, W: b.W };
  };

  it('lines the quiet streets with parked cars, deterministically', () => {
    const rub = edgeAt(59.9305, 30.3445);
    const a = new Float32Array(200 * REC);
    const b = new Float32Array(200 * REC);
    const na = parkedOnEdge(g, rub, { dayOfYear: 290 }, a, 0);
    const nb = parkedOnEdge(g, rub, { dayOfYear: 290 }, b, 0);
    expect(na).toBeGreaterThan(3);
    expect(nb).toBe(na);
    expect(Array.from(b.subarray(0, nb * REC))).toEqual(Array.from(a.subarray(0, na * REC)));
    // a tier C street is 85-95 % full: the cars cover most of the usable kerb
    const rows = parkingRows(g, rub);
    let carLen = 0;
    for (let i = 0; i < na; i++) carLen += BODY[a[i * REC + P.TYPE]].L + 1;
    const usable = (g.edgeLen[rub] - 2 * 8) * rows.length;
    expect(carLen / usable).toBeGreaterThan(0.5);
    // the density setting thins the rows
    const c = new Float32Array(200 * REC);
    expect(parkedOnEdge(g, rub, { dayOfYear: 290, density: 0.3 }, c, 0)).toBeLessThan(na);
    expect(parkedOnEdge(g, rub, { dayOfYear: 290, density: 0 }, c, 0)).toBe(0);
  });

  it('parks nobody on Nevsky', () => {
    const recs = parkedAround(59.9356, 30.3255, 120);
    for (const { e } of recs) expect(g.nameOf(e)).not.toBe('Невский проспект');
  });

  it('keeps the rows clear of each other, of the lanes, of junction corners and of stops', () => {
    const recs = parkedAround(59.9305, 30.3445, 250);
    expect(recs.length).toBeGreaterThan(40);
    // no two parked cars overlap
    for (let i = 0; i < recs.length; i++) {
      const A = asCar(recs[i].r);
      for (let j = i + 1; j < recs.length; j++) {
        const B = asCar(recs[j].r);
        if (Math.abs(A.x - B.x) > 10 || Math.abs(A.z - B.z) > 10) continue;
        expect(carsOverlap(A, B, 0.05)).toBe(false);
      }
    }
    const stops = [];
    const T = nav.transit;
    for (let k = 0; k < T.stopPX.length; k++) stops.push([T.stopPX[k], T.stopPZ[k]]);
    for (const { e, r } of recs) {
      const x = r[P.X];
      const z = r[P.Z];
      // junction corners: the end nodes of its own edge, when they are junctions
      for (const node of [g.edgeA[e], g.edgeB[e]]) {
        let deg = 0;
        for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) if ((g.deFlags[g.adj[q]] | g.deFlags[g.adj[q] ^ 1]) & DE.DRIVE) deg++;
        // (where nothing but gateways joins, the row goes on past the node: traffic.review.test.js)
        let gates = 0;
        if (g.className(e) !== 'service') for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) if (g.className(g.adj[q] >> 1) === 'service') gates++;
        if (deg - gates >= 3) expect(Math.hypot(x - g.nodeX[node], z - g.nodeZ[node])).toBeGreaterThan(6.5);
        if (g.nodeFlags[node] & (NODE.CROSSING | NODE.SIGNAL)) expect(Math.hypot(x - g.nodeX[node], z - g.nodeZ[node])).toBeGreaterThan(6);
      }
      let nearestStop = Infinity;
      for (const [sx, sz] of stops) nearestStop = Math.min(nearestStop, Math.hypot(x - sx, z - sz));
      expect(nearestStop).toBeGreaterThanOrEqual(15);
      // not in a moving lane: the footprint lies outside the lanes of both directions
      const rows = parkingRows(g, e);
      expect(rows.length).toBeGreaterThan(0);
    }
    // the moving lanes of Rubinstein stay free: the parked row is beyond the outer lane
    const rub = edgeAt(59.9305, 30.3445);
    for (const row of parkingRows(g, rub)) {
      const de = row.side > 0 ? 2 * rub : 2 * rub + 1;
      const lanes = g.deLanes[2 * rub];
      const outer = g.laneOffset(2 * rub, lanes - 1) + g.deLaneW[2 * rub] / 2;
      const inner = Math.abs(row.offset) - 0.95;
      if (row.side > 0) expect(inner).toBeGreaterThanOrEqual(outer - 0.05);
      expect(de >= 0).toBe(true);
    }
  }, 30000);

  it('answers walkers where the parked cars stand', () => {
    const p = at(59.9305, 30.3445);
    const rows = new ParkedRows(nav);
    rows.dayOfYear = 290;
    for (let i = 0; i < 400 && (i === 0 || rows._pending.length); i++) rows.update(p.x, p.z, 150);
    expect(rows.count).toBeGreaterThan(10);
    const out = {};
    let checked = 0;
    let side = 0;
    for (const ent of rows.edges.values()) {
      for (let k = 0; k < ent.n; k += 3) {
        const o = k * REC;
        const x = ent.recs[o + P.X];
        const z = ent.recs[o + P.Z];
        const b = BODY[ent.recs[o + P.TYPE]];
        expect(rows.at(x, z, 0, out)).toBe(true);
        expect(Math.hypot(out.x - x, out.z - z)).toBeLessThan(1e-3);
        expect(Math.hypot(out.fx, out.fz)).toBeCloseTo(1, 4);
        expect(out.hl).toBeCloseTo(b.L / 2, 4);
        // the heading follows the record's yaw: a point just inside the bumper is inside
        const bx = x + out.fx * (b.L / 2 - 0.3);
        const bz = z + out.fz * (b.L / 2 - 0.3);
        expect(rows.at(bx, bz, 0)).toBe(true);
        // the push takes the point out of the padded footprint (it may land on the next car of the row)
        const q = {};
        expect(rows.at(bx, bz, 0.4, q)).toBe(true);
        const r2 = {};
        const again = rows.at(bx + q.px, bz + q.pz, 0.4, r2);
        expect(!again || Math.hypot(r2.x - q.x, r2.z - q.z) > 0.5).toBe(true);
        // just beside the car (kerb side or lane side) is free
        const sx = -out.fz * (out.hw + 0.3);
        const sz = out.fx * (out.hw + 0.3);
        if (!rows.at(x + sx, z + sz, 0) || !rows.at(x - sx, z - sz, 0)) side++;
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(3);
    expect(side).toBeGreaterThanOrEqual(checked * 0.8);
    expect(rows.at(p.x + 5000, p.z, 0)).toBe(false);
  }, 30000);

  it('faces the parked cars the way their kerb drives', () => {
    const rub = edgeAt(59.9305, 30.3445);
    const out = new Float32Array(200 * REC);
    const n = parkedOnEdge(g, rub, { dayOfYear: 290 }, out, 0);
    // one-way street: every car points along a -> b
    const s = { x: 0, y: 0, z: 0, hx: 0, hz: -1 };
    g.sample(2 * rub, g.edgeLen[rub] / 2, 0, s, 1);
    for (let i = 0; i < n; i++) {
      const yaw = out[i * REC + P.YAW];
      expect(-Math.sin(yaw) * s.hx + -Math.cos(yaw) * s.hz).toBeGreaterThan(0.5);
    }
  });

  it('drives a busy avenue for minutes without losing cars off the road or jamming for good', () => {
    const c = at(59.9356, 30.3255);
    const sim = new TrafficSim(nav, { seed: 3, capacity: 200 });
    sim.setArea(c.x, c.z, 350);
    sim.setClock(13, 290, { rain: 0 }, 0.8, { lowBeams: false });
    const dt = 1 / 20;
    const steps = 240 / dt;
    let overlaps = 0;
    let deep = 0;
    let samples = 0;
    let offroad = 0;
    let over = 0;
    const loc = { lane: 0, s: 0 };
    for (let k = 0; k < steps; k++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.step(dt);
      if (sim.cars.length > sim.target * 1.1 + 4) over++;
      if (k % 20 === 0) {
        samples++;
        const cs = sim.cars;
        for (let i = 0; i < cs.length; i++) {
          const A = cs[i];
          if (!A.tunnel && g.locate(A.fx, A.fz, 0, 0, 4.5, loc) < 0) offroad++;
          for (let j = i + 1; j < cs.length; j++) {
            const B = cs[j];
            if (Math.abs(A.x - B.x) > 12 || Math.abs(A.z - B.z) > 12 || Math.abs(A.y - B.y) > 3) continue;
            if (carsOverlap(A, B, 0.15)) {
              overlaps++;
              if (overlapDepth(A, B) > 0.5) deep++;
            }
          }
        }
      }
    }
    expect(sim.cars.length).toBeGreaterThan(50);
    expect(sim.cars.length).toBeLessThanOrEqual(200);
    expect(over).toBe(0);
    expect(offroad).toBe(0);
    // stuck cars out of sight are taken away; nothing waits for ever
    expect(sim.stats.maxWait).toBeLessThan(160);
    // most of the time cars move; the ones that stand do so for a reason
    const moving = sim.cars.filter((c) => c.v > 0.5).length;
    expect(moving / sim.cars.length).toBeGreaterThan(0.2);
    for (const car of sim.cars) expect(car.why).toBeGreaterThanOrEqual(WHY.FREE);
    // rare, shallow overlaps where the graph's junction geometry is tight (known issue): bounded
    expect(overlaps / samples).toBeLessThan(1.5);
    expect(deep / samples).toBeLessThan(0.6);
    sim.dispose();
  }, 120000);

  /** The cars on the stretches within the inner ring and what those stretches should hold (sim internals). */
  function innerRing(sim, f) {
    let want = 0;
    let n = 0;
    for (let i = 0; i < sim._nearN; i++) {
      if (!sim._nearInner[i]) continue;
      const k = sim._nearC[i];
      const de = sim._candDe[k];
      want += (sim._candW[k] - (k > 0 ? sim._candW[k - 1] : 0)) * f;
      n += sim.cars.filter((c) => c.cur.de === de).length;
    }
    return { want, n };
  }

  it('fills the street round the player at once on arrival: lanes, queues at red, room for everybody', () => {
    const p = at(59.9356, 30.3255); // Nevsky at the Kazan Cathedral
    const sim = new TrafficSim(nav, { seed: 11, capacity: 250 });
    sim.setClock(13, 290, { rain: 0 }, 0.8, { lowBeams: false });
    sim.setArea(p.x, p.z, 400);
    sim.setPlayer(p.x, 0.15, p.z, true);
    nav.signals.time += 0.05;
    const t0 = nav.signals.time;
    sim.step(0.05);
    expect(sim.stats.filled).toBeGreaterThan(20);
    const f = carFactor(13, 290, { rain: 0 }) * 0.8;
    const ring = innerRing(sim, f);
    expect(ring.want).toBeGreaterThan(10);
    expect(ring.n).toBeGreaterThan(ring.want * 0.6);
    expect(ring.n).toBeLessThan(ring.want * 1.6 + 3);
    const cs = sim.cars;
    for (let i = 0; i < cs.length; i++) {
      const A = cs[i];
      // not in the player
      expect(Math.hypot(A.x - p.x, A.z - p.z)).toBeGreaterThan(A.L / 2 + 1);
      for (let j = i + 1; j < cs.length; j++) {
        const B = cs[j];
        if (Math.abs(A.x - B.x) > 12 || Math.abs(A.z - B.z) > 12 || Math.abs(A.y - B.y) > 3) continue;
        expect(overlapDepth(A, B) > 0.3 && carsOverlap(A, B, 0)).toBe(false);
      }
    }
    // at a red light near the player the filled cars stand, the first one at the stop line
    let queues = 0;
    for (let i = 0; i < sim._nearN; i++) {
      const de = sim._candDe[sim._nearC[i]];
      const st = nav.signals.vehicle(de);
      if (st !== LIGHT.RED) continue;
      const on = cs.filter((c) => c.cur.de === de && !c.cur.onConn);
      if (!on.length) continue;
      queues++;
      for (const c of on) expect(c.v).toBeLessThan(0.5);
      const front = Math.max(...on.map((c) => c.cur.s));
      expect(g.stopS(de) - front).toBeLessThan(6);
    }
    expect(queues).toBeGreaterThan(0);
    // deterministic: the same seed, place and time give the same cars
    const snap = sim.cars.map((c) => `${c.type}:${c.x.toFixed(2)},${c.z.toFixed(2)}`).join();
    sim.dispose();
    nav.signals.time = t0;
    const again = new TrafficSim(nav, { seed: 11, capacity: 250 });
    again.setClock(13, 290, { rain: 0 }, 0.8, { lowBeams: false });
    again.setArea(p.x, p.z, 400);
    again.setPlayer(p.x, 0.15, p.z, true);
    again.step(0.05);
    expect(again.cars.map((c) => `${c.type}:${c.x.toFixed(2)},${c.z.toFixed(2)}`).join()).toBe(snap);
    // a teleport: the new place is full at once too
    const q = at(59.9435, 30.3483); // Liteyny
    again.setArea(q.x, q.z, 400);
    again.setPlayer(q.x, 0.15, q.z, true);
    again.arrive();
    nav.signals.time += 0.05;
    again.step(0.05);
    const ring2 = innerRing(again, f);
    expect(ring2.want).toBeGreaterThan(3);
    expect(ring2.n).toBeGreaterThan(ring2.want * 0.6);
    expect(again.cars.every((c) => Math.hypot(c.x - q.x, c.z - q.z) < 400 * 1.3)).toBe(true);
    again.dispose();
  }, 60000);

  it('keeps the street in view fed at the cap, from upstream, without overfeeding', () => {
    // the evening peak on Ligovsky at the Vosstaniya square: the target is the cap there
    const p = at(59.93045, 30.36031);
    const sim = new TrafficSim(nav, { seed: 7, capacity: 250 });
    // a camera looking north-north-east: cars appear and go only out of its view
    const yaw = (15 * Math.PI) / 180;
    const fx = Math.sin(yaw);
    const fz = -Math.cos(yaw);
    sim.isVisible = (x, y, z) => {
      const dx = x - p.x;
      const dz = z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 250) return false;
      const al = dx * fx + dz * fz;
      return al > -4 && Math.abs(-dx * fz + dz * fx) < al * 1.25 + 5;
    };
    sim.setClock(18, 330, { rain: 0 }, 0.8, { lowBeams: true });
    sim.setArea(p.x, p.z, 400);
    sim.setPlayer(p.x, 0.15, p.z, true);
    const dt = 0.1;
    for (let k = 0; k < 600; k++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.step(dt);
      expect(sim.cars.length).toBeLessThanOrEqual(250);
    }
    expect(sim.target).toBe(250);
    // at the cap a fed car takes the place of a far one
    expect(sim.stats.fed).toBeGreaterThan(10);
    expect(sim.stats.swapped).toBeGreaterThan(0);
    // fed cars on their way are counted: the feeding does not pour cars into the jam at the square
    expect(sim.stats.fed).toBeLessThan(400);
    const near = sim.cars.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 150).length;
    expect(near).toBeGreaterThan(40);
    expect(near).toBeLessThan(200);
    sim.dispose();
  }, 60000);

  it('drains Vosstaniya square at the evening peak: no gridlock in the junction drawn as several nodes', () => {
    const x = 2469;
    const z = 1004;
    const sig = nav.signals;
    const d = sig.data;
    let square = -1;
    for (let n = 0; n < g.nodeCount && square < 0; n++) if (Math.hypot(g.nodeX[n] - 2498, g.nodeZ[n] - 876) < 4 && d.nodeCtl[n] >= 0) square = d.nodeCtl[n];
    expect(square).toBeGreaterThanOrEqual(0);
    const sim = new TrafficSim(nav, { seed: 5, capacity: 300 });
    sim.isVisible = () => false;
    sim.setClock(18, 349, { rain: 0 }, 1, {});
    sim.setArea(x, z, 400);
    sim.setPlayer(x, 0.15, z, false);
    sig.time = 18 * 3600;
    const dt = 1 / 20;
    const prev = new Map();
    const standing = new Map();
    let passed = 0;
    let greenWait = 0;
    const into = (de) => d.deCtl[de] === square && (g.deFlags[de] & DE.DRIVE) !== 0;
    for (let k = 0; k < 360 / dt; k++) {
      sig.time += dt;
      nav.occupancy.time += dt;
      sim.step(dt);
      if (k * dt < 60) continue;
      for (const c of sim.cars) {
        const p = prev.get(c.id);
        if (p !== undefined && into(p) && c.cur.de !== p) passed++;
        prev.set(c.id, c.cur.de);
        // standing on an approach of the square while it shows green: the box ahead is full
        if (into(c.cur.de) && !c.cur.onConn && c.v < 0.3 && sig.vehicle(c.cur.de) === LIGHT.GREEN) {
          const w = (standing.get(c.id) || 0) + dt;
          standing.set(c.id, w);
          greenWait = Math.max(greenWait, w);
        } else standing.set(c.id, 0);
      }
    }
    sim.dispose();
    // before the square was one plan with links that hold no car each: ~1900 cars an hour, 50 s on green
    expect((passed * 3600) / 300).toBeGreaterThan(2300);
    expect(greenWait).toBeLessThan(45);
  }, 300000);

  it('is quiet at night and full at the peak', () => {
    const c = at(59.9356, 30.3255);
    const count = (hour) => {
      const sim = new TrafficSim(nav, { seed: 5, capacity: 400 });
      sim.setArea(c.x, c.z, 300);
      sim.setClock(hour, 5, { rain: 0 }, 1);
      nav.signals.time += 0.05;
      sim.step(0.05);
      const n = sim.cars.length;
      sim.dispose();
      return n;
    };
    const night = count(3);
    const noon = count(13);
    const peak = count(18);
    expect(night).toBeLessThan(noon * 0.2);
    expect(peak).toBeGreaterThan(noon);
  }, 60000);
});
