/**
 * Drawbridges for everything on wheels and rails (src/sim/nav/draw.js, life.md 10.4): the barriers on the lanes,
 * routing round a raised bridge, the queue at the stop line, nothing on the lifting part when it rises, the surge
 * when it comes down, and no openings in winter. A small city with two bridges and a stub timetable of the shape
 * of src/world/bridges/schedule.js, then Palace and Trinity bridges of the real city by their real timetable.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { DrawGates, GATE_AHEAD, GATE_STOP } from '../src/sim/nav/draw.js';
import { NODE } from '../src/sim/nav/const.js';
import { TrafficSim, WHY } from '../src/sim/traffic/sim.js';
import { TransitSim, WHY as TWHY } from '../src/sim/transit/sim.js';
import * as schedule from '../src/world/bridges/schedule.js';

// the machine these run on is shared: a test that takes 1 s alone can take ten times that
vi.setConfig({ testTimeout: 60000 });

/* ------------------------------------------------------------------------------------------------ fixture */

/*
 *  NW ----- NA ------------- NB ----- NE        north bank (n = 150)
 *           |                |
 *        bridge A         bridge B              the river: each bridge lifts between n = -30 and n = 30
 *           |                |
 *  SW ----- SA ------------- SB ----- SE        south bank (n = -150)
 */
function twoBridges() {
  const nodes = [
    ['SW', -200, -150, NODE.BORDER],
    ['SA', 0, -150, 0],
    ['SB', 400, -150, 0],
    ['SE', 600, -150, NODE.BORDER],
    ['NW', -200, 150, NODE.BORDER],
    ['NA', 0, 150, 0],
    ['NB', 400, 150, 0],
    ['NE', 600, 150, NODE.BORDER],
  ];
  const road = { k: 0, n: 0, lf: 1, lb: 1, w: 80, sp: 40 };
  const edges = [
    ['SW', 'SA'], // 0
    ['SA', 'SB'], // 1
    ['SB', 'SE'], // 2
    ['NW', 'NA'], // 3
    ['NA', 'NB'], // 4
    ['NB', 'NE'], // 5
    ['SA', 'NA'], // 6: bridge A
    ['SB', 'NB'], // 7: bridge B
  ];
  const index = new Map(nodes.map((q, i) => [q[0], i]));
  const g = { classes: ['residential'], nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [], k: [], n: [], lf: [], lb: [], w: [], sp: [] }, pl: [] };
  for (const [, e, n, f] of nodes) {
    g.nodes.x.push(e * 10);
    g.nodes.y.push(n * 10);
    g.nodes.f.push(f);
  }
  for (const [a, b] of edges) {
    g.edges.a.push(index.get(a));
    g.edges.b.push(index.get(b));
    g.edges.pn.push(0);
    for (const c of ['k', 'n', 'lf', 'lb', 'w', 'sp']) g.edges[c].push(road[c]);
  }
  const empty = () => ({ nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] });
  return { format: 1, scale: 10, bounds: [-200, -150, 600, 150], names: [''], streets: g, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [] };
}

// world metres: z = -north. Bridge A lifts on x = 0, bridge B on x = 400, one leaf pair each
const SPANS = [
  { name: 'A', x0: 0, z0: 30, x1: 0, z1: -30, hw: 6, leaves: 2, y0: 6, y1: 6, piers: [] },
  { name: 'B', x0: 400, z0: 30, x1: 400, z1: -30, hw: 6, leaves: 2, y0: 6, y1: 6, piers: [] },
];
const fwd = (e) => e * 2;
const back = (e) => e * 2 + 1;

describe('drawbridge barriers on a small city', () => {
  let nav;
  let g;
  let draw;
  const state = { A: false, B: false };

  beforeAll(() => {
    nav = createNav(buildNav(twoBridges()), { draw: { spans: SPANS, closedAt: (name) => state[name], times: {} } });
    g = nav.streets;
    draw = nav.draw;
  });

  it('finds a barrier on each way onto each bridge, the stop line before it and the lifting part behind', () => {
    expect(draw).toBeInstanceOf(DrawGates);
    const t = draw.streets;
    expect(draw.tram).toBe(null);
    expect(t.gates[0].slice().sort((a, b) => a - b)).toEqual([fwd(6), back(6)]);
    expect(t.gates[1].slice().sort((a, b) => a - b)).toEqual([fwd(7), back(7)]);
    for (const de of [fwd(6), back(6), fwd(7), back(7)]) {
      // the bridge is 300 m long, its lifting part lies between 120 and 180 m along it either way
      expect(t.spanS0[de]).toBeGreaterThanOrEqual(119);
      expect(t.spanS0[de]).toBeLessThanOrEqual(121);
      expect(t.spanS1[de]).toBeGreaterThanOrEqual(179);
      expect(t.spanS1[de]).toBeLessThanOrEqual(181);
      // the barrier stands 14 m before the pivot, the front bumper stops 2.5 m short of it
      expect(Math.abs(t.gateS[de] - (120 - GATE_AHEAD - GATE_STOP))).toBeLessThanOrEqual(1);
      expect(t.leadGate[de]).toBe(de);
    }
    // no barrier anywhere else
    for (let e = 0; e < 6; e++) for (const de of [fwd(e), back(e)]) expect(t.gateB[de]).toBe(-1);
    expect(draw.indexOf('A')).toBe(0);
    expect(draw.indexOf('Дворцовый мост')).toBe(-1);
    expect(draw.spanAt(0, 0, true)).toBe(0);
    expect(draw.spanAt(400, 20, true)).toBe(1);
    expect(draw.spanAt(200, 0, true)).toBe(-1);
  });

  it('closes and opens by the clock of the bridges, and by a bridge service of the same shape when offered', () => {
    state.A = state.B = false;
    draw.setClock(1, 180);
    expect(draw.any).toBe(false);
    const v = draw.version;
    state.A = true;
    draw.setClock(1.1, 180);
    expect(draw.any).toBe(true);
    expect([...draw.closed]).toEqual([1, 0]);
    expect(draw.version).toBe(v + 1);
    expect(draw.streets.blocked[fwd(6)]).toBe(1);
    expect(draw.streets.blocked[back(6)]).toBe(1);
    expect(draw.streets.blocked[fwd(7)]).toBe(0);
    // off the timetable: minutes since the barriers were seen to come down
    draw.setClock(1.2, 180);
    expect(draw.since[0]).toBeCloseTo(6, 3);
    expect(draw.version).toBe(v + 1);
    // ctx.world.bridges.closed(name) wins over the timetable; anything else of that object is not needed
    draw.setClock(1.2, 180, { closed: (name) => name === 'B' });
    expect([...draw.closed]).toEqual([0, 1]);
    // an object without `closed` (the bridge system of an older build), a throwing one: the timetable, then open
    draw.setClock(1.2, 180, { opening: () => 1 });
    expect([...draw.closed]).toEqual([1, 0]);
    draw.setClock(1.2, 180, { closed: () => { throw new Error('x'); } });
    expect([...draw.closed]).toEqual([0, 0]);
    state.A = false;
    draw.setClock(1.3, 180);
    expect(draw.any).toBe(false);
    expect(draw.streets.blocked[fwd(6)]).toBe(0);
  });

  it('routes round a raised bridge by the one that is down', () => {
    const path = nav.createPath ? nav.createPath() : { des: new Int32Array(64), count: 0, length: 0, cost: 0 };
    state.A = state.B = false;
    draw.setClock(1, 180);
    expect(nav.router.route(fwd(0), back(3), path)).toBe(true);
    expect([...path.des.slice(0, path.count)]).toEqual([fwd(0), fwd(6), back(3)]);
    state.A = true;
    draw.setClock(1.1, 180);
    expect(nav.router.route(fwd(0), back(3), path)).toBe(true);
    expect([...path.des.slice(0, path.count)]).toEqual([fwd(0), fwd(1), fwd(7), back(4), back(3)]);
    // both up: no way across (a route TO the bridge itself is still answered: the queue stands on it)
    state.B = true;
    draw.setClock(1.2, 180);
    expect(nav.router.route(fwd(0), back(3), path)).toBe(false);
    expect(nav.router.route(fwd(0), fwd(6), path)).toBe(true);
    // the random walk of the traffic all but never turns onto the raised bridge
    state.B = false;
    draw.setClock(1.3, 180);
    let raised = 0;
    for (let i = 0; i < 400; i++) if (nav.router.nextRandom(fwd(0), (i + 0.5) / 400, {}) === fwd(6)) raised++;
    state.A = false;
    draw.setClock(1.4, 180);
    let down = 0;
    for (let i = 0; i < 400; i++) if (nav.router.nextRandom(fwd(0), (i + 0.5) / 400, {}) === fwd(6)) down++;
    expect(down).toBeGreaterThan(50);
    expect(raised).toBeLessThan(down / 8);
  });

  it('stops the cars at the line, lets the one too close drive on, and lets the queue go when the bridge is down', () => {
    state.A = state.B = false;
    draw.setClock(1, 180);
    const sim = new TrafficSim(nav, { seed: 3, capacity: 60 });
    // everything in sight: nobody is put down or taken away behind the player's back
    sim.isVisible = () => true;
    const t = draw.streets;
    const de = fwd(6);
    const line = t.gateS[de];
    const step = (seconds, hour) => {
      for (let i = 0; i < seconds * 20; i++) {
        nav.signals.time += 0.05;
        nav.occupancy.time += 0.05;
        draw.setClock(hour + i / 72000, 180);
        sim.setClock(13, 180, {}, hour === 13 ? 0 : 1, {});
        sim.setArea(0, 0, 400);
        sim.setPlayer(-150, 0, 100, false);
        sim.step(0.05);
      }
    };
    // (the first step fills the area: with nobody, at density 0)
    step(1, 13);
    expect(sim.cars.length).toBe(0);
    const look = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };
    // one car 60 m before the line, one 4 m before it (it cannot stop), one behind the first
    const far = sim._addCar(de, 0, line - 60, look);
    const close = sim._addCar(de, 0, line - 4, look);
    const behind = sim._addCar(de, 0, line - 75, look);
    for (const c of [far, close, behind]) c.v = 11;
    state.A = true;
    step(10, 13.01);
    expect(close.cur.de).toBe(de);
    expect(close.cur.s).toBeGreaterThan(t.spanS1[de]); // it drove on over the bridge
    expect(close.gatePass).toBe(de);
    step(10, 13.013);
    expect(far.v).toBeLessThan(0.05);
    expect(far.why).toBe(WHY.BRIDGE);
    expect(far.cur.s).toBeLessThanOrEqual(line + 0.05);
    expect(far.cur.s).toBeGreaterThan(line - 4);
    expect(behind.v).toBeLessThan(0.05);
    expect(behind.cur.s).toBeLessThan(far.cur.s - far.L);
    expect(far.gateQ).toBe(de);
    expect(behind.gateQ).toBe(de);
    // five minutes later (the leaves start to rise) they stand where they stood, counted as nobody's jam
    step(120, 13.02);
    expect(far.cur.s).toBeLessThanOrEqual(line + 0.05);
    expect(far.wait).toBe(0);
    expect(sim.cars.includes(far)).toBe(true);
    expect(sim.cars.includes(behind)).toBe(true);
    // the barriers lift: both are over the lifting part within the half minute
    state.A = false;
    step(25, 13.2);
    expect(far.cur.de !== de || far.cur.s > t.spanS1[de]).toBe(true);
    expect(behind.cur.de !== de || behind.cur.s > t.spanS0[de]).toBe(true);
    sim.clear();
  });
});

/* ---------------------------------------------------------------------------------------------- real city */

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const have = existsSync(FILE);

describe.skipIf(!have)('drawbridges of the real city', () => {
  let nav;
  let draw;
  const fmt = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h * 60) % 60)).padStart(2, '0')}`;

  beforeAll(() => {
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
    draw = nav.draw;
  }, 240000);

  /** Run the cars round the head of bridge `name` from hour `h0` for `minutes`; what happened on the lifting part. */
  const night = (name, h0, minutes, day, gate = 0) => {
    const g = nav.streets;
    const t = draw.streets;
    const b = draw.indexOf(name);
    const gateDe = t.gates[b][gate];
    const P = nav.createSample();
    g.sample(gateDe, Math.max(0, t.gateS[gateDe] - 40), 12, P, 0);
    const sim = new TrafficSim(nav, { seed: 7, capacity: 300 });
    sim.isVisible = (x, y, z) => Math.hypot(x - P.x, z - P.z) < 200;
    const onSpan = (c) => draw.spanAt(c.fx, c.fz, true) === b || draw.spanAt(c.x - (c.bx * c.L) / 2, c.z - (c.bz * c.L) / 2, true) === b;
    const out = { enteredOpen: 0, enteredLate: 0, onSpanAtLift: -1, overLine: 0, queueAtLift: 0, queueAtEnd: 0, standingAtEnd: 0, queueAtStart: -1, crossedAfterOpening: 0, downAt: -1, upAt: -1, cars: 0, maxWait: 0 };
    const was = new Map();
    let wasClosed = false;
    const dt = 0.05;
    const mine = (i) => t.gateB[t.gateList[i]] === b;
    const queue = () => {
      let n = 0;
      for (let i = 0; i < t.gateList.length; i++) if (mine(i)) n += sim._gateHave[i];
      return n;
    };
    for (let s = 0; s < minutes * 60 * 20; s++) {
      const hour = h0 + (s * dt) / 3600;
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      draw.setClock(hour, day);
      sim.setClock(hour, day, {}, 1, { lowBeams: true });
      sim.setArea(P.x, P.z, 400);
      sim.setPlayer(P.x, 0, P.z, true);
      sim.step(dt);
      const closed = draw.closed[b] !== 0;
      if (s === 20) out.queueAtStart = queue();
      if (closed && !wasClosed && s > 0) out.downAt = hour;
      if (!closed && wasClosed) out.upAt = hour;
      wasClosed = closed;
      for (const c of sim.cars) {
        const on = onSpan(c);
        if (on && !was.get(c.serial)) {
          if (!closed) {
            out.enteredOpen++;
            if (out.upAt >= 0 && hour - out.upAt < 2 / 60) out.crossedAfterOpening++;
          } else if (out.downAt < 0 || hour - out.downAt > 20 / 3600) out.enteredLate++;
        }
        was.set(c.serial, on);
        // nobody of the queue stands past the stop line
        if (closed && c.gateQ >= 0 && c.cur.de === c.gateQ && !c.cur.onConn && c.v < 0.1 && c.cur.s > t.gateS[c.gateQ] + 0.3) out.overLine++;
      }
      // the leaves start to rise five minutes after the barriers
      if (closed && out.downAt >= 0 && out.onSpanAtLift < 0 && hour - out.downAt >= schedule.CLOSE_AHEAD) {
        out.onSpanAtLift = sim.cars.filter(onSpan).length;
        out.queueAtLift = queue();
      }
    }
    out.queueAtEnd = queue();
    out.standingAtEnd = sim.cars.filter((c) => c.gateQ >= 0 && c.v < 0.3).length;
    out.cars = sim.cars.length;
    sim.clear();
    return out;
  };

  it('has the barriers of the eight Neva drawbridges on the carriageways and on the tram tracks', () => {
    const t = draw.streets;
    for (const name of ['Дворцовый мост', 'Троицкий мост', 'Литейный мост', 'Благовещенский мост', 'Большеохтинский мост', 'мост Александра Невского', 'Биржевой мост', 'Тучков мост']) {
      const b = draw.indexOf(name);
      expect(b, name).toBeGreaterThanOrEqual(0);
      // two carriageways, each with its barrier before the lifting part, 16 m and more of approach on the edge
      expect(t.gates[b].length, name).toBe(2);
      for (const de of t.gates[b]) {
        expect(nav.streets.nameOf(de >> 1)).toBe(name);
        expect(t.gateS[de]).toBeGreaterThan(10);
        // the stop line is GATE_AHEAD + GATE_STOP before the pivot when the lifting part begins on this edge
        if (t.spanB[de] === b) expect(Math.abs(t.spanS0[de] - t.gateS[de] - GATE_AHEAD - GATE_STOP)).toBeLessThanOrEqual(1.5);
      }
    }
    for (const name of ['Троицкий мост', 'Литейный мост', 'мост Александра Невского', 'Тучков мост']) expect(draw.tram.gates[draw.indexOf(name)].length, name).toBe(2);
  });

  it('follows the timetable of life.md 10.4: barriers five minutes ahead, never in winter', () => {
    const b = draw.indexOf('Дворцовый мост');
    const tr = draw.indexOf('Троицкий мост');
    const at = (h, day) => {
      draw.setClock(h, day);
      return [draw.closed[b], draw.closed[tr]];
    };
    expect(at(1.0, 180)).toEqual([0, 0]);
    expect(at(1 + 6 / 60, 180)).toEqual([1, 0]); // 01:06: Palace opens at 01:10
    expect(at(1 + 16 / 60, 180)).toEqual([1, 1]); // 01:16: Trinity opens at 01:20
    expect(at(3.0, 180)).toEqual([0, 1]); // 02:50-03:10 Palace is down for the cars
    expect(at(3 + 6 / 60, 180)).toEqual([1, 1]);
    expect(at(4 + 52 / 60, 180)).toEqual([1, 0]); // Trinity is down at 04:50
    expect(at(4 + 56 / 60, 180)).toEqual([0, 0]);
    expect(at(13, 180)).toEqual([0, 0]);
    // December to early April the bridges never open, at any hour of the night
    for (const day of [1, 20, 60, 95, 340, 356, 365]) {
      for (let h = 0; h < 6; h += 0.25) {
        draw.setClock(h, day);
        expect(draw.any, `day ${day} ${fmt(h)}`).toBe(false);
      }
    }
    draw.setClock(1.5, 180);
    expect(draw.any).toBe(true);
    draw.setClock(12, 180);
  });

  it('Palace Bridge 01:04-01:21: nobody drives onto the lifting part once the barriers are down, the queue grows', () => {
    const r = night('Дворцовый мост', 1 + 4 / 60, 17, 180);
    expect(fmt(r.downAt + 1e-6)).toBe('01:05');
    expect(r.enteredOpen).toBeGreaterThan(0); // the bridge carried traffic before 01:05
    expect(r.enteredLate).toBe(0);
    expect(r.onSpanAtLift).toBe(0);
    expect(r.overLine).toBe(0);
    expect(r.queueAtLift).toBeGreaterThanOrEqual(8);
    expect(r.queueAtEnd).toBeGreaterThanOrEqual(20); // life.md 3.4: 20-60 cars per approach
    expect(r.queueAtEnd).toBeLessThanOrEqual(120);
    expect(r.standingAtEnd).toBeGreaterThanOrEqual(r.queueAtEnd - 6);
  }, 120000);

  it('Trinity Bridge 01:14-01:22: the same at its own hour', () => {
    const r = night('Троицкий мост', 1 + 14 / 60, 8, 180);
    expect(fmt(r.downAt + 1e-6)).toBe('01:15');
    expect(r.enteredLate).toBe(0);
    expect(r.onSpanAtLift).toBe(0);
    expect(r.overLine).toBe(0);
    expect(r.queueAtEnd).toBeGreaterThanOrEqual(3);
  }, 120000);

  it('arriving at 04:53: the queues already stand at Palace Bridge, and surge across at 04:55', () => {
    const r = night('Дворцовый мост', 4 + 53 / 60, 5, 180);
    expect(r.queueAtStart).toBeGreaterThanOrEqual(40); // both approaches
    expect(r.enteredLate).toBe(0);
    expect(r.overLine).toBe(0);
    expect(fmt(r.upAt + 1e-6)).toBe('04:55');
    expect(r.crossedAfterOpening).toBeGreaterThanOrEqual(30);
    expect(r.queueAtEnd).toBe(0);
  }, 120000);

  it('the queue at Trinity Bridge goes at 04:50', () => {
    const r = night('Троицкий мост', 4 + 48 / 60, 5, 180, 1);
    expect(r.queueAtStart).toBeGreaterThanOrEqual(30);
    expect(r.enteredLate).toBe(0);
    expect(fmt(r.upAt + 1e-6)).toBe('04:50');
    expect(r.crossedAfterOpening).toBeGreaterThanOrEqual(25);
  }, 120000);

  it('a winter night: the bridges stay down and carry their traffic', () => {
    const r = night('Дворцовый мост', 1 + 4 / 60, 4, 20);
    expect(r.downAt).toBe(-1);
    expect(r.queueAtEnd).toBe(0);
    expect(r.enteredOpen).toBeGreaterThan(3);
  }, 120000);

  it('buses and trams wait at the barrier too (a raised bridge by day, off the timetable)', () => {
    const name = 'Троицкий мост';
    const b = draw.indexOf(name);
    const sp = draw.spans[b];
    const mx = (sp.x0 + sp.x1) / 2;
    const mz = (sp.z0 + sp.z1) / 2;
    const closedAt = draw.closedAt;
    const times = draw.times;
    draw.closedAt = (n, h) => n === name && h >= 13.1 && h < 13.2;
    draw.times = {};
    const sim = new TransitSim(nav, { seed: 11 });
    const dt = 0.05;
    let late = 0;
    let held = 0;
    let before = 0;
    let after = 0;
    let downAt = -1;
    const modes = new Set();
    const was = new Map();
    for (let s = 0; s < 16 * 60 * 20; s++) {
      const hour = 13 + (s * dt) / 3600;
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      draw.setClock(hour, 180);
      sim.setArea(mx, mz, 900);
      sim.setPlayer(mx, 0, mz, false);
      sim.setClock(hour, 3, 40);
      sim.step(dt);
      const closed = draw.closed[b] !== 0;
      if (closed && downAt < 0) downAt = hour;
      for (const v of sim.vehicles) {
        const on = draw.spanAt(v.cx, v.cz, true) === b;
        if (on && !was.get(v)) {
          if (!closed) {
            if (downAt < 0) before++;
            else after++;
          } else if (hour - downAt > 25 / 3600) late++;
        }
        was.set(v, on);
        if (closed && v.why === TWHY.BRIDGE && v.v < 0.05) {
          modes.add(v.def.mode);
          held = Math.max(held, sim.vehicles.filter((o) => o.why === TWHY.BRIDGE && o.v < 0.05).length);
        }
      }
    }
    draw.closedAt = closedAt;
    draw.times = times;
    draw.setClock(12, 180);
    sim.clear();
    expect(before).toBeGreaterThan(0);
    expect(late).toBe(0);
    expect(held).toBeGreaterThanOrEqual(2);
    expect(modes.has('tram')).toBe(true);
    expect(modes.has('bus') || modes.has('trolleybus')).toBe(true);
    expect(after).toBeGreaterThan(0); // they drive on when it is down again
  }, 120000);
});
