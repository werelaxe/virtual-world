/**
 * Road traffic, wave 4, second part: the working machines, two-wheelers and coaches (vehicles/special.js, the
 * pickers of catalog.js), what some drivers do besides driving on (traffic/roles.js), pulling out round somebody who
 * stands, buses as leaders, and junctions drawn as several nodes (inner links, lanes at a fork, phases, who clears
 * the junction first).
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { NODE, MOVER, LIGHT } from '../src/sim/nav/const.js';
import { createProjection } from '../src/core/geo.js';
import { rng as makeRng } from '../src/core/rng.js';
import { BODY, BODY_INDEX, LIVERY, pickMovingVehicle, pickRoleVehicle, coachSeason } from '../src/sim/vehicles/catalog.js';
import { buildBody, LOD_DEFS } from '../src/sim/vehicles/build.js';
import { TrafficSim, WHY, carsOverlap } from '../src/sim/traffic/sim.js';
import { TransitSim } from '../src/sim/transit/sim.js';
import { ROLE, VISITS } from '../src/sim/traffic/roles.js';
import { parkedOnEdge, coachStand, stopGrid, REC, P } from '../src/sim/traffic/parked.js';

vi.setConfig({ testTimeout: 60000 });

const fwd = (e) => e * 2;

function city(nodes, edges, extra = {}) {
  const index = new Map(nodes.map((q, i) => [q[0], i]));
  const cols = ['k', 'n', 'lf', 'lb', 'w', 'sp', 'f', ...(extra.cols || [])];
  const g = { classes: ['primary', 'residential', 'footway'], nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] };
  for (const c of cols) g.edges[c] = [];
  for (const [, e, n, f] of nodes) {
    g.nodes.x.push(Math.round(e * 10));
    g.nodes.y.push(Math.round(n * 10));
    g.nodes.f.push(f || 0);
  }
  for (const [a, b, col] of edges) {
    g.edges.a.push(index.get(a));
    g.edges.b.push(index.get(b));
    g.edges.pn.push(0);
    for (const c of cols) g.edges[c].push(col[c] || 0);
  }
  const empty = () => ({ nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] });
  return { format: 1, scale: 10, bounds: [-900, -900, 900, 900], names: ['', 'Улица'], streets: g, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [] };
}

const LOOK = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };
/** A one-way avenue of three lanes: 260 m, then 500 m past the player, then 400 m. */
const avenue = { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 60 };

function avenueSim(opts = {}) {
  const nav = createNav(buildNav(city([['W', -460, 0, NODE.BORDER], ['A', -200, 0, 0], ['E', 300, 0, 0], ['F', 700, 0, NODE.BORDER]], [['W', 'A', avenue], ['A', 'E', avenue], ['E', 'F', avenue]])));
  const sim = new TrafficSim(nav, { seed: 3, capacity: 60, ...opts });
  sim.setClock(11, 172, {}, 0);
  sim.setArea(0, 0, 400);
  sim.setPlayer(0, 60, 0, false);
  sim.roles.on = sim.halts = false; // only what a test asks for
  const run = (seconds, each) => {
    for (let k = 0; k < seconds * 30; k++) {
      nav.occupancy.time += 1 / 30;
      nav.signals.time += 1 / 30;
      sim.step(1 / 30);
      if (each && each(k / 30) === false) break;
    }
  };
  run(0.1); // the area is set up
  return { nav, sim, run };
}

/* ------------------------------------------------------------------------------------ bodies and pickers */

describe('two-wheelers, working machines and coaches', () => {
  const SPECIAL = ['moto', 'moped', 'washer', 'plough', 'sweeper', 'refuse', 'firetruck', 'coach', 'citytour'];

  it('are built within the vertex budget of the batch at every level and stand on the ground', () => {
    const most = [3590, 710, 82];
    for (const id of SPECIAL) {
      const b = BODY[BODY_INDEX[id]];
      expect(b, id).toBeTruthy();
      expect(b.build, id).toBeTruthy();
      LOD_DEFS.forEach((lod, k) => {
        const m = buildBody(b, lod);
        expect(m.tris, `${id} ${k}`).toBeLessThanOrEqual(most[k]);
        let lo = Infinity;
        let hi = -Infinity;
        let bad = 0;
        for (let i = 0; i < m.pos.length; i += 3) {
          if (!Number.isFinite(m.pos[i] + m.pos[i + 1] + m.pos[i + 2] + m.nrm[i] + m.nrm[i + 1] + m.nrm[i + 2])) bad++;
          lo = Math.min(lo, m.pos[i + 1]);
          hi = Math.max(hi, m.pos[i + 1]);
        }
        expect(bad, id).toBe(0);
        expect(Math.abs(lo), `${id} ${k} stands on the ground`).toBeLessThan(0.12);
        expect(hi, `${id} ${k}`).toBeLessThan(b.H + 0.5);
      });
    }
    // real sizes (life.md §3.3)
    expect(BODY[BODY_INDEX.coach].L).toBeGreaterThanOrEqual(12);
    expect(BODY[BODY_INDEX.coach].L).toBeLessThanOrEqual(12.4);
    expect(BODY[BODY_INDEX.washer].L).toBeCloseTo(8.2, 0);
    expect(BODY[BODY_INDEX.citytour].H).toBeGreaterThan(3.8);
  });

  const share = (opts, id, n = 12000) => {
    const r = makeRng('pick', id, opts.hour, opts.dayOfYear);
    let k = 0;
    for (let i = 0; i < n; i++) if (BODY[pickMovingVehicle(r, opts).type].id === id) k++;
    return k / n;
  };

  it('ride in the summer, in the dry, by day; couriers from nine', () => {
    const july = { hour: 14, dayOfYear: 190, wetness: 0, tier: 'A' };
    expect(share(july, 'moto')).toBeGreaterThan(0.004);
    expect(share(july, 'moto')).toBeLessThan(0.02);
    expect(share(july, 'moped')).toBeGreaterThan(0.004);
    expect(share({ ...july, hour: 8 }, 'moped')).toBe(0);
    expect(share({ ...july, dayOfYear: 20 }, 'moto')).toBe(0);
    expect(share({ ...july, wetness: 1 }, 'moto')).toBe(0);
  });

  it('bring tourist coaches when there are tourists', () => {
    expect(coachSeason(190)).toBe(1);
    expect(coachSeason(20)).toBeLessThan(0.3);
    expect(coachSeason(3)).toBeGreaterThan(coachSeason(20)); // the New Year holidays
    expect(share({ hour: 13, dayOfYear: 190, wetness: 0, tier: 'A' }, 'coach')).toBeGreaterThan(0.002);
    expect(share({ hour: 2, dayOfYear: 190, wetness: 0, tier: 'A' }, 'coach')).toBe(0);
  });

  it('wear their colours: orange machines with a beacon, a red fire engine, a red tour bus', () => {
    const r = makeRng('role', 1);
    const w = pickRoleVehicle(r, 'washer', { dayOfYear: 190 });
    expect(w.type).toBe(BODY_INDEX.washer);
    expect(w.beacon).toBe(true);
    expect((w.colour >> 16) & 255).toBeGreaterThan(200);
    expect(w.colour & 255).toBeLessThan(90);
    const f = pickRoleVehicle(r, 'firetruck', {});
    expect((f.colour >> 16) & 255).toBeGreaterThan(2 * ((f.colour >> 8) & 255));
  });
});

/* ------------------------------------------------------------------------------------------ who comes when */

describe('the visitors of life.md 3.3', () => {
  const at = (q) => VISITS.filter((v) => v.when({ h: 12, day: 172, snow: 0, cover: 0, rain: 0, ...q })).map((v) => v.id);

  it('come at their hours and seasons', () => {
    expect(at({ h: 2 })).toContain('washers');
    expect(at({ h: 2, day: 20 })).not.toContain('washers');
    expect(at({ h: 2, rain: 0.5 })).not.toContain('washers');
    expect(at({ h: 13 })).not.toContain('washers');
    expect(at({ h: 13 })).toContain('washer');
    expect(at({ h: 13, day: 20 })).not.toContain('ploughs');
    expect(at({ h: 13, day: 20, snow: 0.6 })).toContain('ploughs');
    expect(at({ h: 13, day: 20, cover: 0.6 })).toContain('ploughs');
    expect(at({ h: 7 })).toEqual(expect.arrayContaining(['sweeper', 'refuse']));
    expect(at({ h: 14 })).toContain('tour');
    expect(at({ h: 23 })).not.toContain('tour');
  });

  it('wash the avenue side by side but staggered, slowly, with the beacon and the water on', () => {
    const { sim, run } = avenueSim();
    sim.setClock(2, 172, {}, 0);
    sim.isVisible = (x) => x > -195;
    expect(sim.roles.send('washers')).toBe(true);
    const cars = sim.cars.filter((c) => c.role === ROLE.WASH);
    expect(cars.length).toBeGreaterThanOrEqual(2);
    expect(new Set(cars.map((c) => c.cur.lane)).size).toBe(cars.length);
    run(35);
    const xs = cars.map((c) => c.fx).sort((a, b) => b - a);
    expect(xs[0]).toBeGreaterThan(-140); // they get on
    for (let k = 1; k < xs.length; k++) {
      expect(xs[k - 1] - xs[k]).toBeGreaterThan(6);
      expect(xs[k - 1] - xs[k]).toBeLessThan(26);
    }
    for (const c of cars) {
      expect(c.v).toBeGreaterThan(3);
      expect(c.v).toBeLessThan(7.2);
      expect(c.lights & 128).toBe(128); // the spray
    }
  });
});

/* ------------------------------------------------------------------------------------ halts and pulling out */

describe('somebody who stands in the kerb lane', () => {
  it('halts with the hazard lights on, is passed by those behind, and drives on', () => {
    const { sim, run } = avenueSim();
    sim.isVisible = () => true; // nobody is taken away in sight
    const van = sim._addCar(fwd(1), 2, 60, { ...LOOK, type: BODY_INDEX.van || 0, livery: LIVERY.PARCEL });
    van.v = 9;
    expect(sim.roles.haltOn(van, 40)).toBe(true);
    let stood = 0;
    let kerb = -1;
    let hazard = false;
    let car = null;
    let passed = -1;
    let touch = 0;
    run(110, (t) => {
      if (van.halt > 0) {
        if (stood === 0) kerb = 5.5 - van.z - van.W / 2; // the carriageway is 11 m wide
        stood += 1 / 30;
        hazard = hazard || (van.lights & 12) === 12;
        if (!car && stood > 3) {
          car = sim._addCar(fwd(0), 2, 200, { ...LOOK });
          car.v = 9;
        }
      }
      if (car && passed < 0 && van.halt > 0 && car.fx > van.fx + 8) passed = t;
      if (car && carsOverlap(car, van, 0.05)) touch++;
      return !(passed > 0 && van.halt <= 0 && van.v > 5);
    });
    expect(stood).toBeGreaterThan(30);
    expect(stood).toBeLessThan(45);
    expect(hazard).toBe(true);
    expect(kerb, 'metres between the side of the van and the kerb').toBeGreaterThan(0.1);
    expect(kerb).toBeLessThan(0.6);
    expect(passed).toBeGreaterThan(0);
    expect(touch).toBe(0);
    expect(van.v).toBeGreaterThan(5);
    expect(sim.stats.passes).toBeGreaterThan(0);
  });

  it('is got round by a column that drove close behind it, not only by those who come later', () => {
    const { sim, run } = avenueSim();
    sim.isVisible = () => true;
    const van = sim._addCar(fwd(1), 2, 80, { ...LOOK, type: BODY_INDEX.van || 0, livery: LIVERY.PARCEL });
    const column = [66, 53, 40].map((s) => sim._addCar(fwd(1), 2, s, { ...LOOK }));
    for (const c of [van, ...column]) {
      c.v = 8;
      c.keepLane = false;
    }
    expect(sim.roles.haltOn(van, 100)).toBe(true);
    let left = -1;
    let touch = 0;
    run(110, (t) => {
      for (const c of column) if (carsOverlap(c, van, 0.05)) touch++;
      if (left < 0 && van.halt > 0 && column.every((c) => c.fx > van.fx + 6)) left = van.halt;
      return left < 0;
    });
    expect(left, 'seconds the van still stood when the last one was past').toBeGreaterThan(30);
    expect(touch).toBe(0);
  });

  it('is waited for behind a bus as behind a car: nobody drives through a mover of another system', () => {
    const { nav, sim, run } = avenueSim();
    const occ = nav.occupancy;
    // a bus standing across all the lanes: nowhere to pass
    const ids = [0, 1, 2].map((lane) => {
      const id = occ.add(MOVER.BUS, 12, 2.55);
      occ.update(id, fwd(1), lane, 300, 0);
      return id;
    });
    const car = sim._addCar(fwd(1), 1, 60, { ...LOOK });
    car.v = 12;
    let most = 0;
    run(40, () => {
      most = Math.max(most, car.cur.s);
      ids.forEach((id, lane) => occ.update(id, fwd(1), lane, 300, 0));
    });
    expect(car.v).toBeLessThan(0.1);
    expect(car.why).toBe(WHY.LEADER);
    expect(most).toBeLessThan(288);
    expect(most).toBeGreaterThan(280);
  });

  it('lets a motorcycle lean into the bend', () => {
    const nav = createNav(buildNav(city([['W', -300, 0, NODE.BORDER], ['A', 0, 0, 0], ['B', 60, 25, 0], ['C', 85, 85, 0], ['N', 85, 400, NODE.BORDER]], [['W', 'A', avenue], ['A', 'B', avenue], ['B', 'C', avenue], ['C', 'N', avenue]])));
    const sim = new TrafficSim(nav, { seed: 3, capacity: 60 });
    sim.setClock(11, 172, {}, 0);
    sim.setArea(0, 0, 500);
    sim.setPlayer(0, 60, 0, false);
    sim.roles.on = false;
    sim.step(1 / 30);
    sim.step(1 / 30);
    const m = sim._addCar(fwd(0), 1, 200, { ...LOOK, type: BODY_INDEX.moto });
    m.v = 11;
    let left = 0;
    for (let k = 0; k < 30 * 25; k++) {
      nav.occupancy.time += 1 / 30;
      nav.signals.time += 1 / 30;
      sim.step(1 / 30);
      left = Math.max(left, m.lean);
    }
    expect(left).toBeGreaterThan(0.08); // north is to the left of east: the right side goes up
    expect(left).toBeLessThan(0.6);
    expect(Math.abs(m.lean)).toBeLessThan(0.12); // upright again on the straight
  });
});

/* --------------------------------------------------------------------------------------------- the real city */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILE = `${ROOT}public/data/spb/nav.vwz`;

describe.runIf(existsSync(FILE))('on the baked city', () => {
  /** @type {any} */
  let nav;
  let g;
  let ll;

  beforeAll(() => {
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    const cfg = JSON.parse(readFileSync(`${ROOT}cities/spb/city.json`, 'utf8'));
    nav = createNav(buildNav(JSON.parse(text), { busLanes: ['Невский проспект'] }));
    g = nav.streets;
    const proj = createProjection(cfg.origin.lat, cfg.origin.lon);
    ll = (lat, lon) => {
      const p = proj.toWorld ? proj.toWorld(lat, lon) : proj.project(lat, lon);
      return Array.isArray(p) ? { x: p[0], z: -p[1] } : { x: p.x !== undefined ? p.x : p.e, z: p.z !== undefined ? p.z : -p.n };
    };
  }, 120000);

  /** Directed edges whose end lies within `r` of a place. */
  const arriving = (lat, lon, r) => {
    const p = ll(lat, lon);
    const out = [];
    for (let de = 0; de < g.edgeCount * 2; de++) {
      const n = g.endNode(de);
      if (Math.hypot(g.nodeX[n] - p.x, g.nodeZ[n] - p.z) < r && g.deLanes[de] > 0) out.push(de);
    }
    return out;
  };

  it('knows the middle of Nevsky and Sadovaya as the inside of one junction', () => {
    const list = arriving(59.93422, 30.33515, 14).filter((de) => /Невский|Садовая/.test(g.nameOf(de >> 1)));
    const inner = list.filter((de) => nav.signals.inner(de));
    expect(inner.length).toBeGreaterThanOrEqual(3);
    // every one of them is a short link, none the way in from the block before
    for (const de of inner) expect(g.edgeLen[de >> 1]).toBeLessThan(45);
  });

  it('takes a slip road only from the lanes on its side', () => {
    let forks = 0;
    for (let de = 0; de < g.edgeCount * 2 && forks < 400; de++) {
      if (g.deLanes[de] < 3) continue;
      const n = g.endNode(de);
      const outs = [];
      for (let p = g.nodeAdj0[n]; p < g.nodeAdj0[n + 1]; p++) if (g.adj[p] !== (de ^ 1) && g.deLanes[g.adj[p]] > 0) outs.push(g.adj[p]);
      if (outs.length !== 2) continue;
      const [a, b] = outs[0] && g.turn(de, outs[0]) < g.turn(de, outs[1]) ? outs : [outs[1], outs[0]];
      if (Math.abs(g.turn(de, a)) > 0.5 || Math.abs(g.turn(de, b)) > 0.5 || g.turn(de, b) - g.turn(de, a) < 0.12) continue;
      forks++;
      // the leftmost lane never goes to the right branch only to cross the others, nor the other way round
      const la = g.lanesToward(de, a);
      const lb = g.lanesToward(de, b);
      const lo = (m) => 31 - Math.clz32(m & -m);
      const hi = (m) => 31 - Math.clz32(m);
      expect(la | lb).toBeGreaterThan(0);
      expect(lo(la)).toBeLessThanOrEqual(lo(lb));
      expect(hi(la)).toBeLessThanOrEqual(hi(lb));
    }
    expect(forks).toBeGreaterThan(10);
  });

  it('puts coaches by the sights in the season and by day, out of the moving lane', () => {
    const out = new Float32Array(REC * 400);
    const stops = stopGrid(nav.transit);
    let summer = 0;
    let winter = 0;
    let stands = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      if (!coachStand(g, e)) continue;
      stands++;
      const count = (o) => {
        const n = parkedOnEdge(g, e, { stops, ...o }, out, 0);
        let c = 0;
        for (let k = 0; k < n; k++) {
          const q = k * REC;
          const b = BODY[out[q + P.TYPE]];
          if (b.id !== 'coach') continue;
          c++;
          // the side towards the road stays clear of a car in the middle of the outer lane
          const L = g.deLanes[2 * e];
          const inside = g.edgeWidth[e] / 2 - 0.06 - b.W;
          expect(inside).toBeGreaterThan(g.laneOffset(2 * e, L - 1) + 0.95);
        }
        return c;
      };
      summer += count({ dayOfYear: 190, coaches: true });
      winter += count({ dayOfYear: 40, coaches: true });
      expect(count({ dayOfYear: 190 })).toBe(0);
    }
    expect(stands).toBeGreaterThan(4);
    expect(summer).toBeGreaterThan(15);
    expect(winter).toBeLessThan(summer * 0.6);
  });

  it('lets the cars through Nevsky and Sadovaya without driving into each other', () => {
    const p = ll(59.934, 30.3355);
    const sim = new TrafficSim(nav, { seed: 11, capacity: 300 });
    sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 150;
    sim.setClock(13, 172, {}, 1);
    const dt = 1 / 20;
    let seconds = 0;
    let pairs = 0;
    let stuck = 0;
    for (let k = 0; k < 20 * 240; k++) {
      nav.occupancy.time += dt;
      nav.signals.time += dt;
      sim.setArea(p.x, p.z, 400);
      sim.setPlayer(p.x, 60, p.z, true);
      sim.step(dt);
      if (k % 10) continue;
      const near = sim.cars.filter((c) => !c.tunnel && Math.hypot(c.fx - p.x, c.fz - p.z) < 150);
      for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) if (Math.abs(near[i].y - near[j].y) < 3 && carsOverlap(near[i], near[j], 0.15)) {
        seconds += 0.5;
        pairs++;
      }
      stuck = Math.max(stuck, sim.stats.stuck);
    }
    sim.dispose();
    expect(sim.stats.maxWait).toBeLessThan(200);
    expect(stuck).toBe(0);
    expect(pairs, `${seconds} s of contact`).toBeLessThan(30); // (8400 s here before the lights knew the middle)
  });

  it('keeps the middle of площадь Восстания free: nobody drives in who cannot drive out', () => {
    const C = ll(59.9309, 30.361);
    nav.signals.time = 0;
    nav.occupancy.time = 0;
    const sim = new TrafficSim(nav, { seed: 8, capacity: 300 });
    sim.isVisible = (x, y, z) => Math.hypot(x - C.x, z - C.z) < 150;
    // the first node of every way into the square is only a crossing: the streams cross further in
    const ways = [51486, 72982, 112632, 112642].filter((de) => nav.signals.controls(de));
    expect(ways.length).toBe(4);
    for (const de of ways) {
      const c = { thruN: 0, thru: [] };
      const nx = nav.occupancy._straight(de);
      for (let e = nx; nav.signals.inner(e) && c.thruN < 6; ) c.thru[c.thruN++] = e = nav.occupancy._straight(e);
      expect(nav.occupancy.boxNode(g.endNode(de))).toBe(false);
      expect(sim._boxWay(c, g.endNode(de), nx)).toBe(true);
    }
    let inside = 0;
    let n = 0;
    for (let k = 0; k < 7200; k++) {
      nav.signals.time += 0.05;
      nav.occupancy.time += 0.05;
      sim.setClock(13, 180, {}, 1, {});
      sim.setArea(C.x, C.z, 400);
      sim.setPlayer(C.x, 60, C.z, true);
      sim.step(0.05);
      if (k < 1200 || k % 20) continue;
      n++;
      for (const c of sim.cars) if (c.v < 0.3 && nav.signals.inner(c.cur.de) && Math.hypot(c.fx - C.x, c.fz - C.z) < 60) inside++;
    }
    const stuck = sim.stats.stuck;
    sim.dispose();
    expect(stuck).toBe(0);
    expect(inside / n, 'cars standing in the middle').toBeLessThan(1.5); // (about 4, and locks, before the rule)
  }, 240000);

  it('gives a new green to the next stream only when those inside are out', () => {
    const occ = nav.occupancy;
    const sig = nav.signals;
    // any approach with an inner link after it
    let a = -1;
    let inner = -1;
    for (let de = 0; de < g.edgeCount * 2 && a < 0; de++) {
      if (!sig.controls(de) || g.deLanes[de] === 0) continue;
      const nx = occ._straight(de);
      if (nx >= 0 && sig.inner(nx) && g.edgeLen[nx >> 1] > 14) {
        a = de;
        inner = nx;
      }
    }
    expect(a).toBeGreaterThanOrEqual(0);
    const id = occ.add(MOVER.CAR, 4.4, 1.8);
    const wait = (st) => {
      for (let k = 0; k < 400 && sig.vehicle(a) !== st; k++) sig.time += 0.5;
      expect(sig.vehicle(a)).toBe(st);
    };
    wait(LIGHT.GREEN);
    occ.update(id, a, 0, g.stopS(a) - 1, 8);
    occ.update(id, inner, 0, g.laneStart(inner) + 6, 5);
    expect(occ.clearing(id, inner)).toBe(false);
    wait(LIGHT.RED);
    expect(occ.clearing(id, inner)).toBe(true);
    occ.remove(id);
  });

  it('stops at a red light at the end of a piece too short to stand on, before it drives onto the piece', () => {
    // (a quarter of the lights of the city stand like that; before the rule a tenth of all line crossings on
    // Литейный were on a light that had been red for seconds, a fifth on Средний проспект В.О.)
    let short = 0;
    let all = 0;
    for (let de = 0; de < g.edgeCount * 2; de++) {
      if (!g.deLanes[de] || !nav.signals.controls(de)) continue;
      all++;
      if (g.stopS(de) - g.laneStart(de) < 5) short++;
    }
    expect(short / all).toBeGreaterThan(0.2);
    for (const [lat, lon] of [[59.9445, 30.3488], [59.9422, 30.2785]]) {
      const C = ll(lat, lon);
      nav.signals.time = 0;
      nav.occupancy.time = 0;
      const sim = new TrafficSim(nav, { seed: 5, capacity: 260 });
      sim.isVisible = (x, y, z) => Math.hypot(x - C.x, z - C.z) < 150;
      const was = new Map();
      const redAt = new Map();
      let crossed = 0;
      let red = 0;
      for (let k = 0; k < 20 * 150; k++) {
        const t = k * 0.05;
        nav.signals.time += 0.05;
        nav.occupancy.time += 0.05;
        sim.setClock(18.5, 172, {}, 1);
        sim.setArea(C.x, C.z, 400);
        sim.setPlayer(C.x, 60, C.z, true);
        sim.step(0.05);
        for (const c of sim.cars) {
          const de = c.cur.de;
          const p = was.get(c.serial);
          was.set(c.serial, de);
          if (p !== undefined && p !== de && nav.signals.controls(p) && !c.urgent) {
            crossed++;
            if (nav.signals.vehicle(p) === LIGHT.RED && redAt.has(p) && t - redAt.get(p) > 2) red++;
          }
        }
        for (const c of sim.cars) {
          const de = c.cur.de;
          if (!nav.signals.controls(de) || nav.signals.vehicle(de) !== LIGHT.RED) redAt.delete(de);
          else if (!redAt.has(de)) redAt.set(de, t);
        }
        for (const de of redAt.keys()) if (nav.signals.vehicle(de) !== LIGHT.RED) redAt.delete(de);
      }
      const stuck = sim.stats.stuck;
      sim.dispose();
      expect(crossed).toBeGreaterThan(150);
      expect(red / crossed, `${red} of ${crossed} on red`).toBeLessThan(0.02);
      expect(stuck).toBe(0);
    }
  }, 120000);

  it('lets a green light work: nobody waits through it for a car that stands past its own red one', () => {
    // Литейный проспект northwards at улица Пестеля: a car of the cross street over its line, held by the first
    // ones of the avenue, and they by it, stood through whole greens
    const C = ll(59.9433, 30.3486);
    const node = arriving(59.9433, 30.3486, 90).filter((de) => /Литейный/.test(g.nameOf(de >> 1)) && nav.signals.controls(de) && g.edgeLen[de >> 1] > 60);
    expect(node.length).toBeGreaterThan(0);
    nav.signals.time = 0;
    nav.occupancy.time = 0;
    const sim = new TrafficSim(nav, { seed: 5, capacity: 260 });
    sim.isVisible = (x, y, z) => Math.hypot(x - C.x, z - C.z) < 150;
    let green = 0;
    let blocked = 0;
    for (let k = 0; k < 20 * 200; k++) {
      nav.signals.time += 0.05;
      nav.occupancy.time += 0.05;
      sim.setClock(18.5, 172, {}, 1);
      sim.setArea(C.x, C.z, 400);
      sim.setPlayer(C.x, 60, C.z, true);
      sim.step(0.05);
      if (k < 600) continue;
      for (const de of node) {
        if (nav.signals.vehicle(de) !== LIGHT.GREEN) continue;
        green++;
        if (sim.cars.some((c) => c.cur.de === de && !c.cur.onConn && c.wait > 12 && c.cur.toStop() < 4)) blocked++;
      }
    }
    sim.dispose();
    expect(green).toBeGreaterThan(400);
    expect(blocked / green).toBeLessThan(0.12);
  }, 120000);

  it('stops buses at such a light too', () => {
    const C = ll(59.9355, 30.3265); // Невский by Большая Морская and Мойка
    nav.signals.time = 180 * 86400 + 13 * 3600;
    nav.occupancy.time = 0;
    const sim = new TransitSim(nav, { seed: 11 });
    const redAt = new Map();
    const was = new Map();
    let crossed = 0;
    let red = 0;
    for (let k = 0; k < 20 * 240; k++) {
      const t = k * 0.05;
      nav.signals.time += 0.05;
      nav.occupancy.time += 0.05;
      sim.setArea(C.x, C.z, 900);
      sim.setPlayer(C.x, 40, C.z, false);
      sim.setClock(13, 1, 100);
      sim.step(0.05);
      for (const v of sim.vehicles) {
        if (v.def.mode === 'tram') continue;
        const run = v.route.runs[v.run];
        const nose = v.runS + v.def.frontRef;
        const list = was.get(v) || new Map();
        was.set(v, list);
        for (let i = v.idx; i < Math.min(run.des.length, v.idx + 4); i++) {
          const de = run.des[i];
          if (!nav.signals.controls(de)) continue;
          if (nav.signals.vehicle(de) !== LIGHT.RED) redAt.delete(de);
          else if (!redAt.has(de)) redAt.set(de, t);
          const over = nose > run.cum[i] + g.stopS(de) + 0.5;
          if (over && list.get(i) === false) {
            crossed++;
            if (redAt.has(de) && t - redAt.get(de) > 1.5) red++;
          }
          list.set(i, over);
        }
      }
    }
    expect(crossed).toBeGreaterThan(30);
    expect(red / crossed, `${red} of ${crossed} on red`).toBeLessThan(0.05); // (0.18 before)
  }, 120000);
});
