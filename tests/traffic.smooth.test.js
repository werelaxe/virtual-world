/**
 * Road traffic, what the wave after the widths of the streets put right: drivers who brake early and without a jerk,
 * people who stay out of the lanes (yard entries that ran on to the middle of the street, waiting places out on the
 * roadway), turns nobody can drive, queues that stand inside a wide junction where there is room, and how much
 * traffic a collector carries whose second lane is parked up. Parts skipped without the baked data.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { inLanes, Turns } from '../src/sim/nav/pavement.js';
import { EDGE, NODE } from '../src/sim/nav/const.js';
import { walkLane, createWalkStep } from '../src/sim/nav/walk.js';
import { LaneCursor } from '../src/sim/nav/cursor.js';
import { createProjection } from '../src/core/geo.js';
import { TrafficSim } from '../src/sim/traffic/sim.js';
import { TransitSim } from '../src/sim/transit/sim.js';
import { depthOf, probeHits, reachOf } from '../src/sim/traffic/probe.js';
import { laneDensity, laneFlow } from '../src/sim/traffic/clock.js';

vi.setConfig({ testTimeout: 240000, hookTimeout: 240000 });

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz');
const text = (b) => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8');

/** A graph of the data format from `[name, east, north, flags]` nodes and `[a, b, columns]` edges. */
function navOf(nodes, edges) {
  const cols = ['k', 'n', 'lf', 'lb', 'w', 'sp', 'f', 'sl', 'sr'];
  const index = new Map(nodes.map((q, i) => [q[0], i]));
  const g = { classes: ['primary', 'residential', 'footway', 'service', 'tertiary'], nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] };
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
  return createNav(buildNav({ format: 1, scale: 10, bounds: [-900, -900, 900, 900], names: ['', 'Улица', 'Проспект'], streets: g, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [], signals: [] }));
}

describe('the way on straight ahead', () => {
  it('ends where the nose meets the other body', () => {
    const c = { x: 0, z: 0, bx: 1, bz: 0, L: 4.6, W: 1.8 };
    const o = { x: 12, z: 0.4, bx: 0, bz: 1, L: 4.4, W: 1.8 };
    expect(probeHits(c, 16, o)).toBe(true);
    expect(reachOf(c, 16, o)).toBeCloseTo(12 - 0.9 - 2.3, 0);
    // (one it touches already)
    expect(reachOf(c, 16, { ...o, x: 2.5 })).toBeLessThan(0.6);
  });
});

describe('a yard entry that ends at the middle of the street', () => {
  // the avenue without pavements of its own (they are mapped beside it), the entry from the north down to its axis
  const nav = navOf(
    [['W', -100, 0, NODE.BORDER], ['M', 0, 0, 0], ['E', 100, 0, NODE.BORDER], ['N', 0, 60, 0], ['N2', 40, 60, 0]],
    [
      ['W', 'M', { k: 0, n: 2, lf: 2, lb: 2, w: 140, sp: 60 }],
      ['M', 'E', { k: 0, n: 2, lf: 2, lb: 2, w: 140, sp: 60 }],
      ['N', 'M', { k: 3, n: 0, lf: 1, lb: 1, w: 40, sp: 20, f: EDGE.WALK }],
      ['N', 'N2', { k: 2, n: 0, w: 30, f: EDGE.WALK }],
    ],
  );

  it('is walked to the edge of the lanes, not on into them', () => {
    const w = nav.walk;
    const g = nav.streets;
    const wd = walkLane(2, 0, 0);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    if (!w.walkable(2, 0)) return; // (taken away altogether: nobody there either)
    expect(w.reach(wd)).toBeLessThan(56);
    expect(w.reach(wd)).toBeGreaterThan(45);
    w.sample(wd, w.reach(wd), 0, p, 0);
    expect(inLanes(g, p.x, p.z, 2, new Int32Array(256))).toBe(false);
    expect(w.offLimits(wd, 58)).toBe(true);
    expect(w.offLimits(wd, 30)).toBe(false);
  });
});

describe('a turn nobody can drive', () => {
  const hair = (len) =>
    navOf(
      [['A', -100, 0, NODE.BORDER], ['B', 0, 0, 0], ['C', len, 0, 0], ['D', len - 0.6 * len, -0.8 * len, 0], ['E', 120, 0, NODE.BORDER], ['F', len - 60, -80, NODE.BORDER]],
      [
        ['A', 'B', { k: 4, n: 1, lf: 1, lb: 0, w: 40, sp: 40 }],
        ['B', 'C', { k: 4, n: 1, lf: 1, lb: 0, w: 40, sp: 40 }],
        ['C', 'D', { k: 4, n: 2, lf: 1, lb: 0, w: 40, sp: 40 }],
        ['C', 'E', { k: 4, n: 1, lf: 1, lb: 0, w: 40, sp: 40 }],
        ['D', 'F', { k: 4, n: 2, lf: 1, lb: 0, w: 40, sp: 40 }],
      ],
    );
  it('is one back between two short pieces, not the same corner between long ones', () => {
    const nav = hair(6);
    const sim = new TrafficSim(nav, { seed: 1, capacity: 4 });
    expect(sim._hairpin(2, 4)).toBe(true); // B > C > D
    expect(sim._hairpin(2, 6)).toBe(false); // straight on
    // (so a car from A goes on to E, however it is asked)
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 300);
    sim.step(1 / 30);
    const c = sim._addCar(0, 0, 40, { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false });
    for (let i = 0; i < 30; i++) expect(sim._onward(c, 0, 2, sim._areaCb)).toBe(6);
    sim.dispose();
  });
});

describe('a collector whose second lane is parked up', () => {
  const g = (lf, lanes, k = 'tertiary') => ({ nameOf: () => 'улица Некрасова', className: () => k, edgeA: [0], nodeX: [0], nodeZ: [0], edgeLf: [lf], edgeLb: [0], deLanes: [lanes, 0] });
  it('carries more in the lane that is left than a street of one lane, less than both lanes would', () => {
    expect(laneDensity(g(2, 1), 0)).toBeGreaterThan(laneDensity(g(1, 1), 0) * 1.3);
    expect(laneDensity(g(2, 1), 0)).toBeLessThan(laneDensity(g(2, 2), 0) * 2);
    expect(laneFlow(g(2, 1), 0)).toBeGreaterThan(laneFlow(g(1, 1), 0));
    // the yard streets between their rows stay as quiet as life.md 3.4 has them
    expect(laneDensity(g(2, 1, 'residential'), 0)).toBe(laneDensity(g(1, 1, 'residential'), 0));
  });
});

const LOOK = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };

describe('a car that stands with its nose in the tail of the one ahead', () => {
  const nav = navOf([['A', -300, 0, NODE.BORDER], ['B', 300, 0, NODE.BORDER]], [['A', 'B', { k: 4, n: 1, lf: 1, lb: 0, w: 40, sp: 40 }]]);

  it('moves off when the other one does (v = 0 with a gap below nothing gave NaN, and it stood there for good)', () => {
    const sim = new TrafficSim(nav, { seed: 1, capacity: 4 });
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 280);
    sim.step(1 / 30);
    const c = sim._addCar(0, 0, 200, LOOK);
    const o = sim._addCar(0, 0, 200 + c.L - 0.4, LOOK);
    for (const gap of [-0.4, -0.001, 0, 0.5, 8]) for (const vl of [0, 0.4, 6]) expect(Number.isFinite(sim._follow(1.5, c, 0, gap, vl, 0)), `${gap} ${vl}`).toBe(true);
    // (moving, it is off the gas beside somebody who comes into its lane, as before)
    expect(sim._follow(1.5, c, 5, -0.4, 5, 0)).toBeLessThan(-2);
    c.v = 0;
    o.v = 0;
    const s0 = c.cur.s;
    for (let k = 0; k < 30 * 15; k++) {
      nav.signals.time += 1 / 30;
      nav.occupancy.time += 1 / 30;
      sim.step(1 / 30);
      expect(Number.isFinite(c.v) && Number.isFinite(c.x)).toBe(true);
    }
    expect(c.cur.s - s0).toBeGreaterThan(15);
    sim.dispose();
  });
});

describe('the way back of a car that backs up', () => {
  it('goes back over the junction it has just come across, along the same curve', () => {
    const nav = navOf(
      [['A', -100, 0, NODE.BORDER], ['B', 0, 0, 0], ['C', 6, 9, 0], ['E', 10, 120, NODE.BORDER], ['F', 100, 0, NODE.BORDER]],
      [
        ['A', 'B', { k: 4, n: 1, lf: 2, lb: 0, w: 70, sp: 40 }],
        ['B', 'C', { k: 4, n: 1, lf: 2, lb: 0, w: 70, sp: 40 }],
        ['C', 'E', { k: 4, n: 1, lf: 2, lb: 0, w: 70, sp: 40 }],
        ['B', 'F', { k: 4, n: 1, lf: 1, lb: 0, w: 40, sp: 40 }],
      ],
    );
    const g = nav.streets;
    const cur = new LaneCursor(g);
    const at = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    cur.place(0, 0, g.laneEnd(0) - 3);
    cur.setNext(2);
    const way = [];
    for (let k = 0; k < 400 && !(cur.de === 2 && !cur.onConn); k++) {
      cur.sample(at);
      way.push([at.x, at.z]);
      cur.advance(0.1);
    }
    expect(cur.de).toBe(2);
    const back = way.length * 0.1 - 0.5;
    expect(cur.retreatable()).toBeGreaterThan(back - 3);
    let far = 0;
    let gone = 0;
    while (gone < back - 3.5) {
      const d = cur.retreat(0.25);
      expect(d).toBeCloseTo(0.25, 5);
      gone += d;
      cur.sample(at);
      far = Math.max(far, Math.min(...way.map(([x, z]) => Math.hypot(x - at.x, z - at.z))));
    }
    expect(cur.next).toBe(2);
    expect(far).toBeLessThan(0.12);
    // and on again
    for (let k = 0; k < 400 && !(cur.de === 2 && !cur.onConn); k++) cur.advance(0.1);
    expect(cur.de).toBe(2);
  });
});

describe('a slip road drawn from the axis of its avenue', () => {
  it('is entered straight on from the kerb lane', () => {
    const nav = navOf(
      [['A', 0, 200, NODE.BORDER], ['M', 0, 0, 0], ['S', 4, -8, 0], ['T', 60, -60, NODE.BORDER], ['Z', 0, -200, NODE.BORDER]],
      [
        ['A', 'M', { k: 0, n: 2, lf: 6, lb: 0, w: 220, sp: 60 }],
        ['M', 'S', { k: 4, n: 1, lf: 2, lb: 0, w: 80, sp: 40 }],
        ['S', 'T', { k: 4, n: 1, lf: 2, lb: 0, w: 80, sp: 40 }],
        ['M', 'Z', { k: 0, n: 2, lf: 5, lb: 0, w: 185, sp: 60 }],
      ],
    );
    const g = nav.streets;
    const a = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    const b = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    // southbound, the slip road leaves to the left of the picture's right: whichever side it is, its outer lane
    const right = !(g.lanesToward(0, 2) & 1);
    const lane = right ? 5 : 0;
    g.sample(0, g.laneEnd(0), g.laneOffset(0, lane), a, 0);
    g.sample(2, g.laneStart(2), g.laneOffset(2, g.laneInto(0, lane, 2)), b, 0);
    const jump = (b.z - a.z) * a.hx - (b.x - a.x) * a.hz;
    expect(Math.abs(jump)).toBeLessThan(1);
  });
});

describe.skipIf(!have)('traffic of the real city, smoothly', () => {
  let nav;
  let g;
  const proj = createProjection(59.93903, 30.31577);
  const ll = (lat, lon) => {
    const q = proj.project(lat, lon);
    return { x: q.e, z: -q.n };
  };
  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(text(readFileSync(DATA + 'nav.vwz')))));
    g = nav.streets;
  });

  const run = (sim, p, hour, day, seconds, each) => {
    const dt = 1 / 30;
    for (let k = 0; k < seconds / dt; k++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.setClock(hour, day, {}, 1, {});
      sim.setArea(p.x, p.z, 400);
      sim.setPlayer(p.x, 0.15, p.z, false);
      sim.step(dt);
      if (each) each(k * dt, k);
    }
  };

  it('ends next to no yard entry among the cars', () => {
    const w = nav.walk;
    const near = new Int32Array(256);
    const o = new Int32Array(64);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    let bad = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      if (!w.walkable(e, 0) || g.edgeFlags[e] & EDGE.CROSSING) continue;
      for (let dir = 0; dir < 2; dir++) {
        const wd = walkLane(e, 0, dir);
        if (w.options(wd, o, null, 100) > 0) continue;
        w.sample(wd, w.reach(wd), 0, p, 0);
        if (inLanes(g, p.x, p.z, e, near)) bad++;
      }
    }
    expect(bad).toBeLessThan(250); // (168; 6 269 and 476 before; what is left runs along inside a lane)
  });

  it('puts nobody down past the kerb where people wait to cross', () => {
    const w = nav.walk;
    const o = new Int32Array(64);
    const kinds = new Uint8Array(64);
    const st = createWalkStep();
    const near = new Int32Array(256);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    let looked = 0;
    let bad = 0;
    for (let e = 0; e < g.edgeCount; e += 3) {
      for (let side = 1; side < 3; side++) {
        if (!w.walkable(e, side)) continue;
        const wd = walkLane(e, side, 0);
        const n = w.options(wd, o, null, 100, kinds);
        let last = 0;
        for (let k = 0; k < n; k++) last = Math.max(last, w.step(wd, o[k], st).sEnd);
        if (n === 0 || last > g.edgeLen[e] - 2) continue;
        looked++;
        if (!w.offLimits(wd, last + 0.5)) bad++;
      }
    }
    expect(looked).toBeGreaterThan(300);
    expect(bad).toBe(0);
    // every place at the end of a pavement where somebody waits or turns off, over the whole city: how many of them
    // lie in a car lane, or on the curve a car takes across the junction there
    let places = 0;
    let inLane = 0;
    let inTurn = 0;
    const turns = new Turns(g);
    for (let e = 0; e < g.edgeCount; e++) {
      for (let side = 1; side < 3; side++) {
        if (!w.walkable(e, side)) continue;
        for (let dir = 0; dir < 2; dir++) {
          const wd = walkLane(e, side, dir);
          if (w.options(wd, o, null, 100, kinds) === 0) continue;
          places++;
          w.sample(wd, w.last(wd), 0, p, 0);
          if (inLanes(g, p.x, p.z, e, near)) inLane++;
          else if (turns.at(p.x, p.z, e)) inTurn++;
        }
      }
    }
    expect(places).toBeGreaterThan(10000);
    expect(inLane).toBeLessThan(20); // (14)
    expect(inTurn).toBeLessThan(20); // (10)
  });

  it('brakes early: next to no jerk on Литейный and on Большой проспект П.С.', () => {
    let steps = 0;
    let hard = 0;
    let jerk = 0;
    for (const [lat, lon, hour, seed] of [[59.9373, 30.3479, 13.5, 21], [59.95095, 30.29075, 18, 7]]) {
      const p = ll(lat, lon);
      nav.signals.time = 172 * 86400 + hour * 3600;
      const sim = new TrafficSim(nav, { seed, capacity: 300 });
      sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 150;
      const was = new Map();
      run(sim, p, hour, 172, 75, (t) => {
        for (const c of sim.cars) {
          const q = was.get(c.serial);
          if (q && t > 15 && Math.hypot(c.x - p.x, c.z - p.z) < 150) {
            const a = (c.v - q.v) * 30;
            steps++;
            if (a < -6) hard++;
            if (Math.abs(a - q.a) > 2) jerk++; // (60 m/s3)
            q.v = c.v;
            q.a = a;
          } else was.set(c.serial, { v: c.v, a: 0 });
        }
      });
      sim.dispose();
    }
    expect(steps).toBeGreaterThan(20000);
    expect(hard / steps).toBeLessThan(0.0004); // (none; 0.0016 before)
    expect(jerk / steps).toBeLessThan(0.0005); // (0.0001; 0.0013 before)
  });

  it('turns off beside the buses at площадь Восстания, not through them, and nobody stands there for good', () => {
    const p = ll(59.9312, 30.3606);
    let through = 0; // seconds a car is more than 0.4 m deep in a bus or a trolleybus
    let deep = 0;
    let still = 0;
    let cars = 0;
    for (const [hour, seed] of [[13, 59], [10.5, 58]]) {
      nav.signals.time = 200 * 86400 + hour * 3600;
      nav.occupancy.time = 0;
      const sim = new TrafficSim(nav, { seed, capacity: 300 });
      const bus = new TransitSim(nav, { seed });
      sim.transit = bus;
      bus.traffic = sim;
      sim.isVisible = bus.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 180;
      const body = { x: 0, z: 0, bx: 0, bz: 1, L: 0, W: 0 };
      run(sim, p, hour, 200, 100, (t, k) => {
        bus.setArea(p.x, p.z, 500);
        bus.setPlayer(p.x, 0, p.z, false);
        bus.setClock(hour + t / 3600, 1, 40);
        bus.step(1 / 30);
        if (k % 6) return;
        for (const c of sim.cars) {
          expect(Number.isFinite(c.v + c.x + c.z)).toBe(true);
          if (Math.hypot(c.x - p.x, c.z - p.z) > 150) continue;
          cars++;
          still = Math.max(still, c.wait);
          for (const v of bus.vehicles) {
            for (let i = 0; i < v.def.sections.length; i++) {
              const q = v.pose;
              if (Math.hypot(q.sx[i] - c.x, q.sz[i] - c.z) > 12 || Math.abs(v.cy - c.y) > 3) continue;
              body.x = q.sx[i];
              body.z = q.sz[i];
              body.bx = -Math.sin(q.yaw[i]);
              body.bz = -Math.cos(q.yaw[i]);
              body.L = v.def.sections[i].L;
              body.W = v.def.hw * 2;
              const d = depthOf(c, 0, body);
              if (d > 0.4) through += 0.2;
              deep = Math.max(deep, d);
            }
          }
        }
      });
      sim.dispose();
      for (const v of bus.vehicles) bus._remove(v);
    }
    expect(cars).toBeGreaterThan(30000);
    expect(through).toBeLessThan(1); // (0; 4.0 s, 1.7 m deep, before the buses asked to be let in)
    expect(deep).toBeLessThan(0.8);
    expect(still).toBeLessThan(110);
  });

  it('stands its queues where a wide junction has room for them', () => {
    // Большой проспект В.О. at Кадетская: one car a green got over the line, the next light behind it being red
    const p = ll(59.94172, 30.28887);
    let over = 0;
    for (const seed of [7, 8, 9]) {
      nav.signals.time = 200 * 86400 + 14 * 3600;
      const sim = new TrafficSim(nav, { seed, capacity: 300 });
      sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 180;
      const last = new Map();
      run(sim, p, 14, 200, 240, (t, k) => {
        if (k % 3 || t < 40) return;
        for (const c of sim.cars) {
          const q = last.get(c.serial);
          const de = c.cur.de;
          if (q !== undefined && q !== de && nav.signals.controls(q) && g.nameOf(q >> 1) === 'Большой проспект В.О.' && g.edgeLen[q >> 1] < 10) over++;
          last.set(c.serial, de);
        }
      });
      sim.dispose();
    }
    expect(over).toBeGreaterThan(18); // (30; 11 before)
  });
});
