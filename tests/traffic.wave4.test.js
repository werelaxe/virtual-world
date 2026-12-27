/**
 * Road traffic, wave 4: the street census against life.md §3.4 (a few cells; the whole table is
 * `node tests/traffic.census.mjs all all`), the columns of the density table, carriageways drawn closer than
 * their widths, cars and people on crossings (register and positions), arriving by teleport, vehicles on a
 * call, taxi ranks and vans with their hazard lights on.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav, medianLimits } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { NODE, MOVER } from '../src/sim/nav/const.js';
import { createProjection } from '../src/core/geo.js';
import { BODY, BODY_INDEX, LIVERY, pickUrgentVehicle, pickRankTaxi } from '../src/sim/vehicles/catalog.js';
import { rng as makeRng } from '../src/core/rng.js';
import { theCity } from '../src/cities/index.js';
import { CITY_KIND, densityShare, laneDensityAt, laneDensity, laneFlow, carFactor } from '../src/sim/traffic/clock.js';
import { parkedOnEdge, taxiRanks, policePosts, stopGrid, REC, P } from '../src/sim/traffic/parked.js';
import { STREETS } from '../src/cities/spb/census.js';
import { HOURS, measureStreet, streetStretch, stretchTarget, walkerSpot, formatCensus } from '../src/sim/traffic/census.js';
import { TrafficSim, WHY, carsOverlap } from '../src/sim/traffic/sim.js';
import { TransitSim, WHY as TRANSIT_WHY } from '../src/sim/transit/sim.js';

// the machine these run on is shared: a test that takes 1 s alone can take ten times that
vi.setConfig({ testTimeout: 60000 });

/* ------------------------------------------------------------------------------------------------ fixture */

const fwd = (e) => e * 2;
const back = (e) => e * 2 + 1;

/** A graph of the data format from `[name, east, north, flags]` nodes and `[a, b, columns]` edges. */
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
  return { format: 1, scale: 10, bounds: [-500, -500, 500, 500], names: ['', 'Улица'], streets: g, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [] };
}

const street = { k: 1, n: 1, lf: 1, lb: 1, w: 70, sp: 40 };
const foot = { k: 2, n: 0, lf: 0, lb: 0, w: 30, sp: 0, f: 2 };
const LOOK = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };

/*
 *              N
 *              | (footway)
 *  W ----0---- M ----1---- E ----2---- F      a street; M is a zebra with a footway across
 *              |
 *              S
 */
function zebraCity() {
  return city(
    [['W', -200, 0, NODE.BORDER], ['M', 0, 0, NODE.CROSSING], ['E', 200, 0, 0], ['F', 400, 0, NODE.BORDER], ['N', 0, 40, 0], ['S', 0, -40, 0]],
    [['W', 'M', street], ['M', 'E', street], ['E', 'F', street], ['N', 'M', foot], ['M', 'S', foot]],
  );
}

/* --------------------------------------------------------------------------------------- the density table */

describe('the columns of life.md 3.4', () => {
  it('joins peak, 13:00 and 03:00 by straight lines', () => {
    // main and ordinary streets, then the rows of the city
    for (let kind = 0; kind < CITY_KIND + theCity().streets.flows.length; kind++) {
      expect(densityShare(kind, 1)).toBeCloseTo(1, 6);
      expect(densityShare(kind, 0)).toBeCloseTo(0, 6);
      // monotone
      let last = -1;
      for (let f = 0; f <= 1.2001; f += 0.05) {
        const v = densityShare(kind, f);
        expect(v).toBeGreaterThanOrEqual(last - 1e-9);
        last = v;
      }
    }
    // Nevsky: 3.7 / 2.3 / 0.1 per 100 m of lane; an embankment: 2.8 / 1.4 / 0.2
    expect(densityShare(CITY_KIND, 0.85)).toBeCloseTo(2.3 / 3.7, 2);
    expect(densityShare(CITY_KIND, 0.05)).toBeCloseTo(0.1 / 3.7, 2);
  });

  it('gives every drivable edge a density and a flow that follow the car factor', () => {
    const nav = createNav(buildNav(zebraCity()));
    const g = nav.streets;
    const peak = laneDensity(g, 0);
    expect(peak).toBeGreaterThan(0);
    expect(laneDensityAt(g, 0, 1)).toBeCloseTo(peak, 6);
    expect(laneDensityAt(g, 0, 0.85)).toBeLessThan(peak);
    expect(laneDensityAt(g, 0, 0.05)).toBeLessThan(laneDensityAt(g, 0, 0.85));
    expect(laneFlow(g, 0)).toBeGreaterThan(0);
    // a footway carries nobody
    expect(laneDensity(g, 3)).toBe(0);
    // 03:00 is a twentieth of the peak, a weekday (day 70 of 2026 is a Wednesday)
    expect(carFactor(3, 70, {})).toBeLessThan(0.1);
    expect(carFactor(18.5, 70, {})).toBeGreaterThanOrEqual(0.95);
  });
});

/* ------------------------------------------------------------------------------- close carriageways (ml) */

describe('carriageways drawn closer than their widths', () => {
  // two one-way carriageways 9 m apart, each 12.6 m wide (Ligovsky), and a pair far enough apart
  const pair = (gap, extra) =>
    city(
      [['a', -200, 0, NODE.BORDER], ['b', 200, 0, NODE.BORDER], ['c', 200, gap, NODE.BORDER], ['d', -200, gap, NODE.BORDER]],
      [['a', 'b', { k: 0, n: 1, lf: 3, lb: 0, w: 126, sp: 60, ...(extra ? { ml: extra[0] } : {}) }], ['c', 'd', { k: 0, n: 1, lf: 3, lb: 0, w: 126, sp: 60, ...(extra ? { ml: extra[1] } : {}) }]],
      extra ? { cols: ['ml'] } : {},
    );

  it('shares the gap between the centre lines in proportion to the widths', () => {
    const d = buildNav(pair(9)).streets;
    expect(d.edgeMedian[0]).toBeCloseTo(4.5, 2);
    expect(d.edgeMedian[1]).toBeCloseTo(4.5, 2);
    const far = buildNav(pair(13)).streets;
    expect(far.edgeMedian[0]).toBe(0);
    // the function itself, on the built arrays
    const again = medianLimits(d);
    expect(again[0]).toBeCloseTo(4.5, 2);
  });

  it('lays the lanes out to the right of the shared line, so that the two carriageways never overlap', () => {
    const nav = createNav(buildNav(pair(9)));
    const g = nav.streets;
    const S = nav.createSample();
    let inner = -Infinity;
    for (let lane = 0; lane < g.deLanes[0]; lane++) {
      g.sample(0, 200, g.laneOffset(0, lane), S, 0);
      // eastbound along north = 0: the other carriageway lies to the north (world z = -9), the shared line at -4.5
      inner = Math.max(inner, -S.z + g.laneWidth(0) / 2);
      expect(-S.z + g.laneWidth(0) / 2).toBeLessThanOrEqual(4.5 + 0.01);
    }
    for (let lane = 0; lane < g.deLanes[2]; lane++) {
      g.sample(2, 200, g.laneOffset(2, lane), S, 0);
      expect(-S.z - g.laneWidth(2) / 2).toBeGreaterThanOrEqual(4.5 - 0.01);
    }
    expect(inner).toBeGreaterThan(3); // the inner lane runs along the shared line, not a lane away from it
  });

  it('reads the column `ml` of a bake that has it (decimetres) instead of working it out', () => {
    const d = buildNav(pair(9, [40, 0])).streets;
    expect(d.edgeMedian[0]).toBeCloseTo(4.0, 5);
    expect(d.edgeMedian[1]).toBe(0);
  });
});

/* ------------------------------------------------------------------------------------ cars and crossings */

describe('cars and people on a crossing', () => {
  let nav;
  let g;
  let occ;
  let M;

  beforeAll(() => {
    nav = createNav(buildNav(zebraCity()));
    g = nav.streets;
    occ = nav.occupancy;
    M = g.endNode(fwd(0));
  });

  it('knows the nodes people walk over: a zebra, a footway that joins the street', () => {
    expect(occ.footNode(M)).toBe(true);
    expect(occ.footNode(g.endNode(fwd(1)))).toBe(false);
    expect(occ.pedsAt(M)).toBe(0);
    // somebody crossing the leg W - M at the zebra: the key is the directed edge that arrives at the node
    occ.crossEnter(fwd(0));
    expect(occ.pedsAt(M)).toBe(1);
    expect(occ.pedsCrossing(fwd(0), fwd(1))).toBe(1);
    // ... and the leg M - E on the other side counts for a car leaving over it
    occ.crossEnter(back(1));
    expect(occ.pedsAt(M)).toBe(2);
    occ.crossLeave(fwd(0));
    occ.crossLeave(back(1));
    expect(occ.pedsAt(M)).toBe(0);
  });

  it('calls a crossing clear only when no car is on it or about to be: fronts, bodies and tails', () => {
    const key = fwd(0);
    expect(occ.crossingClear(key, 2.5)).toBe(true);
    const id = occ.add(MOVER.CAR, 4.4);
    // far away and slow: clear
    occ.update(id, fwd(0), 0, 50, 3);
    expect(occ.crossingClear(key, 2.5)).toBe(true);
    // 12 m before the node at 10 m/s: there in 1.2 s
    occ.update(id, fwd(0), 0, g.edgeLen[0] - 12, 10);
    expect(occ.crossingClear(key, 2.5)).toBe(false);
    // standing at the line: the walker may go
    occ.update(id, fwd(0), 0, g.stopS(fwd(0)) - 0.5, 0);
    expect(occ.crossingClear(key, 2.5)).toBe(true);
    // the front has moved on to the next edge, the body is still over the crossing (a tail on the old edge)
    occ.update(id, fwd(1), 0, g.laneStart(fwd(1)) + 1.5, 4);
    expect(occ.crossingClear(key, 2.5)).toBe(false);
    expect(occ.crossingClear(back(1), 2.5)).toBe(false);
    // all of it past the crossing and driving away
    occ.update(id, fwd(1), 0, g.laneStart(fwd(1)) + 12, 8);
    expect(occ.crossingClear(key, 2.5)).toBe(true);
    // a car coming the other way, one edge back, fast: it is seen before it is on the last edge
    const far = occ.add(MOVER.CAR, 4.4);
    occ.update(far, back(1), 0, g.edgeLen[1] - 25, 14);
    expect(occ.crossingClear(back(1), 2.5)).toBe(false);
    occ.remove(id);
    occ.remove(far);
    expect(occ.crossingClear(key, 2.5)).toBe(true);
  });

  /** One car driving east towards the zebra, with whatever `setup` adds; returns it after `seconds`. */
  const drive = (seconds, setup, s0 = 120) => {
    const sim = new TrafficSim(nav, { seed: 2, capacity: 40 });
    sim.isVisible = () => true;
    const step = (n, density) => {
      for (let i = 0; i < n; i++) {
        nav.signals.time += 0.05;
        nav.occupancy.time += 0.05;
        sim.setClock(13, 180, {}, density, {});
        sim.setArea(0, 0, 400);
        sim.setPlayer(300, 0, 300, false);
        sim.step(0.05);
      }
    };
    step(2, 0);
    const c = sim._addCar(fwd(0), 0, s0, LOOK);
    c.v = 9;
    const undo = setup(sim, c);
    let minGap = Infinity;
    for (let i = 0; i < seconds * 20; i++) {
      step(1, 1);
      if (sim.walkers) for (let k = 0; k < sim.walkers.cap; k++) minGap = Math.min(minGap, Math.hypot(sim.walkers.x[k] - c.fx, sim.walkers.z[k] - c.fz));
    }
    const out = { s: c.cur.s, de: c.cur.de, v: c.v, why: c.why, minGap, stop: g.stopS(fwd(0)) };
    if (undo) undo();
    sim.clear();
    return out;
  };

  it('stops a car at the zebra while somebody is on it, and lets it go when they are over', () => {
    const free = drive(12, () => null);
    expect(free.de).not.toBe(fwd(0)); // nobody there: it drove through
    const held = drive(20, () => {
      occ.crossEnter(fwd(0));
      return () => occ.crossLeave(fwd(0));
    });
    expect(held.de).toBe(fwd(0));
    expect(held.v).toBeLessThan(0.3);
    expect(held.why).toBe(WHY.PEDS);
    expect(held.s).toBeLessThanOrEqual(held.stop + 0.05);
    expect(held.s).toBeGreaterThan(held.stop - 6);
  });

  it('stops for somebody of the crowd in its way whatever the register says, and stands while they pass the wing', () => {
    // a walker in the middle of the carriageway 30 m before the zebra, where no crossing is
    const crowd = (x, z, vx = 0, vz = 0) => ({ cap: 1, x: new Float32Array([x]), y: new Float32Array([0]), z: new Float32Array([z]), hx: new Float32Array([Math.sign(vx)]), hz: new Float32Array([Math.sign(vz)]), v: new Float32Array([Math.hypot(vx, vz)]), mode: new Uint8Array([1]), key1: new Int32Array([5]), key2: new Int32Array([-1]) });
    const S = nav.createSample();
    g.sample(fwd(0), 170, g.laneOffset(fwd(0), 0), S, 0);
    const r = drive(10, (sim) => {
      sim.walkers = crowd(S.x, S.z);
    });
    expect(r.v).toBeLessThan(0.05);
    expect(r.why).toBe(WHY.PEDS);
    expect(r.de).toBe(fwd(0));
    expect(r.s).toBeLessThan(170 - 0.5);
    expect(r.s).toBeGreaterThan(170 - 6);
    expect(r.minGap).toBeGreaterThan(0.6);
    // the same walker on a crossing whose line runs 1.5 m before them (they keep to its far edge): the nose
    // stays out of the whole band people cross in, not just a step short of the one in the way
    const band = drive(10, (sim) => {
      const w = crowd(S.x, S.z);
      w.cursors = [{ onStep: true, step: { cross: 2, x0: S.x - 1.5, z0: S.z + 6, x1: S.x - 1.5, z1: S.z - 6 } }];
      sim.walkers = w;
    });
    expect(band.v).toBeLessThan(0.05);
    expect(band.why).toBe(WHY.PEDS);
    expect(band.s).toBeLessThan(170 - 1.5 - 2 - 0.4);
    expect(band.s).toBeGreaterThan(170 - 9);
    expect(band.s).toBeLessThan(r.s - 2);
    // somebody on the pavement 4 m to the side, standing: the car drives on
    const by = drive(10, (sim) => {
      sim.walkers = crowd(S.x, S.z + 6);
    });
    expect(by.de).not.toBe(fwd(0));
    // ... one step from the lane and walking into it at 1.4 m/s: the driver brakes before they are in front
    const into = drive(3, (sim) => {
      sim.walkers = crowd(S.x, S.z + 2.6, 0, -1.4);
    }, 140);
    expect(into.v).toBeLessThan(6);
    const along = drive(3, (sim) => {
      sim.walkers = crowd(S.x, S.z + 2.6, 1.4, 0);
    }, 140);
    expect(along.v).toBeGreaterThan(7);
  });

  it('tells a walker at the kerb about the body of a car on the first steps of the way across', () => {
    expect(occ.bodyNear(0, 0, 0, 5)).toBe(false); // nobody has added a test
    const sim = new TrafficSim(nav, { seed: 2, capacity: 40 });
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 400);
    sim.setPlayer(300, 0, 300, false);
    sim.step(0.05);
    const test = (a, b, c, d) => sim.stepInto(a, b, c, d);
    occ.bodyTests.push(test);
    expect(occ.bodyNear(0, 0, 0, 5)).toBe(false); // no car anywhere
    // a car on the eastbound lane, heading east (+x); its body from the front bumper back
    const c = sim._addCar(fwd(0), 0, 100, LOOK);
    sim.step(0.05);
    const front = { x: c.x + c.bx * (c.L / 2), z: c.z + c.bz * (c.L / 2) };
    const side = { x: -c.bz, z: c.bx }; // across the car
    const across = (along, from = 3, v = 0) => {
      c.v = v;
      const x0 = front.x + c.bx * along + side.x * from;
      const z0 = front.z + c.bz * along + side.z * from;
      return occ.bodyNear(x0, z0, x0 - side.x * 8, z0 - side.z * 8);
    };
    // standing: into its wing, yes; a metre in front of the bumper or behind the tail, no
    expect(across(-2)).toBe(true);
    expect(across(1)).toBe(false);
    expect(across(-c.L - 1)).toBe(false);
    // ... and from far enough that the first three metres do not reach it
    expect(across(-2, 6)).toBe(false);
    // one that stands at the line of their own crossing for them is no obstacle (the two would wait for each
    // other); one that stands for people anywhere else is, for a while
    c.why = WHY.PEDS;
    const own = (key, key2 = -1) => {
      c.v = 0;
      const x0 = front.x - c.bx * 2 + side.x * 3;
      const z0 = front.z - c.bz * 2 + side.z * 3;
      return sim.stepInto(x0, z0, x0 - side.x * 8, z0 - side.z * 8, key, key2);
    };
    expect(across(-2)).toBe(true);
    expect(own(c.cur.de)).toBe(false);
    expect(own(7, c.cur.de)).toBe(false);
    expect(own(c.cur.de ^ 1)).toBe(true);
    c.wait = 25;
    expect(across(-2)).toBe(false);
    c.wait = 0;
    expect(across(6, 3, 8)).toBe(true); // ... and one that still rolls is, whatever it brakes for
    c.why = WHY.FREE;
    // a moving one keeps more room to its sides: nobody sets off along its wing
    const along = (from, v) => {
      c.v = v;
      const x0 = front.x - c.bx * 2 + side.x * (c.W / 2 + from);
      const z0 = front.z - c.bz * 2 + side.z * (c.W / 2 + from);
      return occ.bodyNear(x0, z0, x0 + c.bx * 8, z0 + c.bz * 8);
    };
    expect(along(0.5, 0)).toBe(false);
    expect(along(0.5, 6)).toBe(true);
    expect(along(1, 6)).toBe(false);
    // moving at 8 m/s: nobody steps out six metres in front of it, fourteen metres ahead is fine
    expect(across(6, 3, 8)).toBe(true);
    expect(across(14, 3, 8)).toBe(false);
    expect(across(-c.L - 1, 3, 8)).toBe(false);
    // along the kerb beside it (not across): no
    c.v = 0;
    const x0 = front.x - c.bx * 2 + side.x * 2.5;
    const z0 = front.z - c.bz * 2 + side.z * 2.5;
    expect(occ.bodyNear(x0, z0, x0 + c.bx * 8, z0 + c.bz * 8)).toBe(false);
    occ.bodyTests.splice(occ.bodyTests.indexOf(test), 1);
    sim.clear();
  });

  it('knows the body of a bus the same way', () => {
    const sim = new TransitSim(nav, { seed: 3 });
    // a bus 12 m long with its front bumper at (0, 0), heading east
    const bus = { trail: { x: [-2.6], z: [0], head: 0 }, headingX: 1, headingZ: 0, def: { frontRef: 2.6, hw: 1.25 }, info: { length: 12 }, v: 0 };
    sim.vehicles.push(bus);
    expect(sim.stepInto(-6, 3, -6, -5)).toBe(true); // into its side
    bus.why = TRANSIT_WHY.PEDS; // standing for people: they pass
    expect(sim.stepInto(-6, 3, -6, -5)).toBe(false);
    bus.why = TRANSIT_WHY.NONE;
    expect(sim.stepInto(1.5, 3, 1.5, -5)).toBe(false); // in front of it while it stands
    bus.v = 6;
    expect(sim.stepInto(5, 3, 5, -5)).toBe(true); // in front of it while it comes
    expect(sim.stepInto(14, 3, 14, -5)).toBe(false);
    expect(sim.stepInto(-14, 3, -14, -5)).toBe(false); // behind it
    sim.vehicles.length = 0;
  });

  it('holds buses and trams for people in their way too', () => {
    const sim = new TransitSim(nav, { seed: 3 });
    expect(typeof sim._gatherWalkers).toBe('function');
    sim.walkers = { cap: 1, x: new Float32Array([5]), y: new Float32Array([0]), z: new Float32Array([0]), hx: new Float32Array([0]), hz: new Float32Array([0]), v: new Float32Array([0]), mode: new Uint8Array([1]), key1: new Int32Array([3]), key2: new Int32Array([-1]) };
    sim.setArea(0, 0, 500);
    sim._gatherWalkers();
    expect(sim._wn).toBe(1);
    expect(sim._wx[0]).toBe(5);
    // nobody on a carriageway (no crossing key): not gathered
    sim.walkers.key1[0] = -1;
    sim._gatherWalkers();
    expect(sim._wn).toBe(0);
  });
});

/* ------------------------------------------------------------------------------ on a call at a red light */

describe('an ambulance on a call at a red light', () => {
  /*
   *            N
   *            |
   *  W ------- C ------- E      C has lights; every end is a border
   *            |
   *            S
   */
  const crossroads = () =>
    city(
      [['W', -200, 0, NODE.BORDER], ['C', 0, 0, NODE.SIGNAL], ['E', 200, 0, NODE.BORDER], ['N', 0, 200, NODE.BORDER], ['S', 0, -200, NODE.BORDER]],
      [['W', 'C', street], ['C', 'E', street], ['N', 'C', street], ['C', 'S', street]],
    );

  /**
   * One car from the west at its red light, perhaps one from the north that has green.
   * @returns what happened in `seconds`
   */
  const run = ({ urgent = true, red = true, cross = 0, seconds = 16 } = {}) => {
    const nav = createNav(buildNav(crossroads()));
    const g = nav.streets;
    const sig = nav.signals;
    const west = fwd(0);
    const north = fwd(2);
    // a moment when the west has red for a long while yet and the north green
    let t = 0;
    while (t < 400 && !(sig.vehicle(west, t) === 3 && sig.untilGreen(west, t) > 18 && sig.vehicle(north, t) === 1 && sig.greenLeft(north, t) > 16)) t += 1;
    expect(t).toBeLessThan(400);
    sig.time = t;
    const sim = new TrafficSim(nav, { seed: 4, capacity: 20 });
    sim.urgentRed = red;
    sim.isVisible = () => true;
    const step = (density) => {
      sig.time += 0.05;
      nav.occupancy.time += 0.05;
      sim.setClock(13, 180, {}, density, {});
      sim.setArea(0, 0, 400);
      sim.setPlayer(300, 0, 300, false);
      sim.step(0.05);
    };
    step(0);
    step(0);
    const a = sim._addCar(west, 0, g.stopS(west) - 60, { ...LOOK, type: BODY_INDEX.ambulance, livery: LIVERY.AMBULANCE, beacon: urgent });
    a.v = 12;
    a.urgent = urgent;
    // both straight across, so that their ways cross
    const way = (c, de) => {
      c.route = new Int32Array([de]);
      c.routeN = 1;
      c.routeI = 0;
    };
    way(a, fwd(1));
    let b = null;
    if (cross) {
      b = sim._addCar(north, 0, g.stopS(north) - cross, LOOK);
      b.v = 10;
      way(b, fwd(3));
    }
    let vLine = Infinity;
    let overlap = false;
    let tA = -1;
    let tB = -1;
    let bHeld = false;
    let bSlow = Infinity;
    for (let i = 0; i < seconds * 20; i++) {
      step(0);
      if (a.cur.de === west && !a.cur.onConn && a.cur.toStop() < 14) vLine = Math.min(vLine, a.v);
      if (tA < 0 && a.cur.de !== west) tA = i * 0.05;
      if (b) {
        if (tB < 0 && b.cur.de !== north) tB = i * 0.05;
        if (b.cur.de === north && !b.cur.onConn) bSlow = Math.min(bSlow, b.v);
        if (b.cur.de === north && b.why === WHY.JUNCTION) bHeld = true;
        if (carsOverlap(a, b, 0.1)) overlap = true;
        // never both inside the junction at once
        if (a.cur.onConn && b.cur.onConn) overlap = true;
      }
    }
    const out = { through: a.cur.de !== west, v: a.v, why: a.why, vLine, redRuns: sim.stats.redRuns, tA, tB, overlap, bHeld, bSlow, light: sig.vehicle(west), lightThen: tA >= 0 ? sig.vehicle(west, sig.time - (seconds - tA)) : -1 };
    sim.clear();
    return out;
  };

  it('comes down to a crawl and drives over when nobody crosses its way', () => {
    const r = run();
    expect(r.through).toBe(true);
    expect(r.lightThen).toBe(3); // the light was red when it drove over
    expect(r.redRuns).toBe(1);
    expect(r.vLine).toBeLessThan(5.6);
  });

  it('waits for its green like anybody when it is told to, and so does a car that is not on a call', () => {
    const told = run({ red: false });
    expect(told.through).toBe(false);
    expect(told.v).toBeLessThan(0.1);
    expect(told.why).toBe(WHY.LIGHT);
    expect(told.redRuns).toBe(0);
    const plain = run({ urgent: false });
    expect(plain.through).toBe(false);
    expect(plain.redRuns).toBe(0);
  });

  it('is let through by the car that has green, and the two never touch', () => {
    // the other car starts nearer or farther from its line: it is through first, or it gives way, or it comes
    // when the ambulance has gone
    let gaveWay = 0;
    let first = 0;
    for (const from of [40, 50, 60, 70, 80, 90, 100, 115]) {
      const r = run({ cross: from, seconds: 16 });
      expect(r.overlap, `from ${from} m`).toBe(false);
      expect(r.through, `from ${from} m`).toBe(true);
      expect(r.tB, `from ${from} m`).toBeGreaterThan(0); // the other one gets through as well
      expect(r.redRuns, `from ${from} m`).toBe(1);
      if (r.tB < r.tA) first++;
      else if (r.bHeld && r.bSlow < 4) gaveWay++;
    }
    expect(first).toBeGreaterThan(0);
    expect(gaveWay).toBeGreaterThan(0);
  });
});

/* ---------------------------------------------------------------------------------------------- real city */

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const have = existsSync(FILE);

describe.skipIf(!have)('traffic of the real city, wave 4', () => {
  let nav;
  let g;
  const proj = createProjection(59.93903, 30.31577);
  const toWorld = (lat, lon) => {
    const p = proj.project(lat, lon);
    return { x: p.e, z: -p.n };
  };

  beforeAll(() => {
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    // as the game builds it: the kerb lanes of Nevsky are bus lanes (cities/spb/city.json)
    nav = createNav(buildNav(JSON.parse(text), { busLanes: ['Невский проспект'] }));
    g = nav.streets;
  }, 240000);

  it('probes twenty and more streets of every class, each found on the graph with a target', () => {
    expect(STREETS.length).toBeGreaterThanOrEqual(20);
    expect(HOURS).toEqual([8.5, 13, 18.5, 22, 3]);
    const ids = new Set();
    for (const st of STREETS) {
      expect(ids.has(st.id)).toBe(false);
      ids.add(st.id);
      const p = toWorld(st.lat, st.lon);
      const s = streetStretch(g, st.name, p.x, p.z, 200);
      expect(s.des.length, st.id).toBeGreaterThan(0);
      expect(s.len, st.id).toBeGreaterThan(150);
      const peak = stretchTarget(g, s.des, 18.5, 70);
      const noon = stretchTarget(g, s.des, 13, 70);
      const night = stretchTarget(g, s.des, 3, 70);
      expect(peak, st.id).toBeGreaterThan(noon);
      expect(noon, st.id).toBeGreaterThan(night);
      // the walker of the gap measure stands off the carriageway
      const w = walkerSpot(g, s);
      expect(Number.isFinite(w.x + w.z)).toBe(true);
    }
  });

  it('holds Sadovaya and the Moika embankment within a third of life.md 3.4 at midday, nobody stuck', () => {
    const rows = [];
    for (const id of ['sadovaya', 'moika']) {
      const st = STREETS.find((x) => x.id === id);
      const r = measureStreet(nav, st, 13, { toWorld, span: 180, warm: 60 });
      rows.push(r);
      // moving cars per km of street against the target of the table, the mean speed of those on it
      expect(r.movingPerKm / r.wantPerKm, id).toBeGreaterThan(0.6);
      expect(r.movingPerKm / r.wantPerKm, id).toBeLessThan(1.45);
      expect(r.speed, id).toBeGreaterThan(12);
      expect(r.stuck, id).toBeLessThan(4);
    }
    expect(typeof formatCensus(rows)).toBe('string');
  }, 240000);

  it('is at its density within five seconds of a teleport, the cars spread along the street', () => {
    const st = STREETS.find((x) => x.id === 'sadovaya');
    const p = toWorld(st.lat, st.lon);
    const s = streetStretch(g, st.name, p.x, p.z, 200);
    // cars the stretch should hold at 13:00 (per 100 m of lane x its lane metres)
    const want = (stretchTarget(g, s.des, 13, 70) * s.laneM) / 100;
    const on = new Uint8Array(g.edgeCount * 2);
    for (const de of s.des) on[de] = 1;
    // the mean of a few drivers' draws: one draw is a car or two more or less than the next
    const seeds = [9, 1, 2, 3];
    const thirds = [0, 0, 0];
    let at0 = 0;
    let at5 = 0;
    for (const seed of seeds) {
      const sim = new TrafficSim(nav, { seed, capacity: 300 });
      nav.signals.time = 70 * 86400 + 13 * 3600;
      const count = () => sim.cars.filter((c) => on[c.cur.de]).length;
      const step = (sec, x, z) => {
        for (let i = 0; i < sec * 20; i++) {
          nav.signals.time += 0.05;
          nav.occupancy.time += 0.05;
          sim.setClock(13, 70, {}, 1, {});
          sim.setArea(x, z, 400);
          sim.setPlayer(x, 0.15, z, true);
          sim.step(0.05);
        }
      };
      // somewhere else first, then the jump
      step(5, p.x + 3000, p.z + 2000);
      step(0.1, p.x, p.z);
      at0 += count() / seeds.length;
      step(5, p.x, p.z);
      const n = count();
      expect(n).toBeGreaterThan(want * 0.55);
      expect(n).toBeLessThan(want * 1.45);
      at5 += n / seeds.length;
      // spread: cars in each third of the stretch, not only at its ends
      for (const c of sim.cars) {
        if (!on[c.cur.de]) continue;
        const along = (c.x - p.x) * s.hx + (c.z - p.z) * s.hz;
        thirds[along < -66 ? 0 : along > 66 ? 2 : 1]++;
      }
      sim.clear();
    }
    expect(at0).toBeGreaterThan(want * 0.7);
    expect(at5).toBeGreaterThan(want * 0.8);
    expect(at5).toBeLessThan(want * 1.3);
    expect(Math.min(...thirds)).toBeGreaterThan(seeds.length);
  }, 120000);

  it('sends an ambulance or a patrol car on a call through the area now and then, and can be told not to', () => {
    const p = toWorld(59.9326, 30.3476);
    const run = (urgent) => {
      const sim = new TrafficSim(nav, { seed: 5, capacity: 300 });
      sim.urgent = urgent;
      sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 150;
      let seen = null;
      let faster = false;
      for (let i = 0; i < 6 * 60 * 20; i++) {
        nav.signals.time += 0.05;
        nav.occupancy.time += 0.05;
        sim.setClock(13, 180, {}, 1, {});
        sim.setArea(p.x, p.z, 400);
        sim.setPlayer(p.x, 0, p.z, true);
        sim.step(0.05);
        for (const c of sim.cars) {
          if (!c.urgent) continue;
          seen = c.look;
          if (c.v > (g.edgeSpeed[c.cur.de >> 1] || 8.3) * 1.05) faster = true;
        }
      }
      const out = { runs: sim.stats.urgentRuns, look: seen, faster, stuck: sim.stats.stuck };
      sim.clear();
      return out;
    };
    const on = run(true);
    expect(on.runs).toBeGreaterThanOrEqual(1);
    expect(on.runs).toBeLessThanOrEqual(3);
    expect(on.look.beacon).toBe(true);
    expect([BODY_INDEX.ambulance, BODY_INDEX.police]).toContain(on.look.type);
    const off = run(false);
    expect(off.runs).toBe(0);
    expect(off.look).toBe(null);
    // the street copes with it: no more cars given up as stuck than without
    expect(on.stuck, `stuck with ${on.stuck}, without ${off.stuck}`).toBeLessThanOrEqual(off.stuck + 10);
  }, 180000);

  it('paints the one on a call as an ambulance or a patrol car with the light bar on', () => {
    const r = makeRng('urgent-test', 1);
    let amb = 0;
    for (let i = 0; i < 200; i++) {
      const look = pickUrgentVehicle(r, {});
      expect(look.beacon).toBe(true);
      expect([LIVERY.AMBULANCE, LIVERY.POLICE]).toContain(look.livery);
      if (look.livery === LIVERY.AMBULANCE) amb++;
    }
    expect(amb).toBeGreaterThan(100);
    expect(amb).toBeLessThan(170);
    const t = pickRankTaxi(r, {});
    expect([BODY_INDEX.taxi, BODY_INDEX.taxix]).toContain(t.type);
    expect(BODY[t.type].L).toBeLessThanOrEqual(4.5);
  });

  it('lines the kerbs by the termini with taxis waiting, lamp lit, and leaves every other row as it was', () => {
    const ranks = taxiRanks(nav);
    // the four termini of the baked area (halts and goods yards have no rank)
    expect(ranks.length).toBeGreaterThanOrEqual(4);
    expect(ranks.length).toBeLessThanOrEqual(8);
    const stops = stopGrid(nav.transit);
    const a = new Float32Array(REC * 300);
    const b = new Float32Array(REC * 300);
    let taxis = 0;
    let rowsNear = 0;
    let hazardVans = 0;
    let vans = 0;
    const q = new Int32Array(4096);
    const edges = new Set();
    for (const k of ranks) {
      const n = g.edgesInRadius(k.x, k.z, k.r + 150, q, 1);
      for (let i = 0; i < n; i++) edges.add(q[i]);
    }
    for (const e of edges) {
      const n1 = parkedOnEdge(g, e, { stops, ranks, dayOfYear: 172, density: 1 }, a, 0, 300);
      const n0 = parkedOnEdge(g, e, { stops, dayOfYear: 172, density: 1 }, b, 0, 300);
      expect(n1).toBe(n0);
      if (n1) rowsNear++;
      for (let i = 0; i < n1; i++) {
        const o = i * REC;
        // the same places either way
        expect(a[o + P.X]).toBe(b[o + P.X]);
        expect(a[o + P.Z]).toBe(b[o + P.Z]);
        if (a[o + P.LIGHTS] === 64) {
          taxis++;
          expect([BODY_INDEX.taxi, BODY_INDEX.taxix]).toContain(a[o + P.TYPE]);
          expect(ranks.some((k) => Math.hypot(a[o + P.X] - k.x, a[o + P.Z] - k.z) < k.r)).toBe(true);
        } else {
          expect(a[o + P.TYPE]).toBe(b[o + P.TYPE]);
          expect(a[o + P.LIGHTS] & 32).toBe(32);
        }
        if (b[o + P.LIVERY] === LIVERY.PARCEL) {
          vans++;
          if (b[o + P.LIGHTS] & 12) hazardVans++;
        }
      }
    }
    expect(rowsNear).toBeGreaterThan(10);
    expect(taxis).toBeGreaterThanOrEqual(20);
    expect(taxis).toBeLessThanOrEqual(150);
    // most delivery vans at the kerb blink (life.md 3.3)
    if (vans >= 5) expect(hazardVans / vans).toBeGreaterThan(0.5);
  });
  it('keeps a patrol car on its post at each end of Palace Square and at площадь Восстания (life.md 3.3)', () => {
    const stops = stopGrid(nav.transit);
    const posts = policePosts(g, stops);
    expect(posts.length).toBe(3);
    const a = new Float32Array(REC * 64);
    const at = [];
    for (const e of posts) {
      const n = parkedOnEdge(g, e, { stops, posts, dayOfYear: 172 }, a, 0, 64);
      const plain = parkedOnEdge(g, e, { stops, dayOfYear: 172 }, new Float32Array(REC * 64), 0, 64);
      expect(n).toBe(plain || 1); // in the place of a parked car, not one more; alone where nobody else may stop
      const cars = [];
      for (let i = 0; i < n; i++) if (a[i * REC + P.LIVERY] === LIVERY.POLICE) cars.push({ x: a[i * REC + P.X], z: a[i * REC + P.Z] });
      expect(cars.length).toBe(1);
      expect(a[P.TYPE]).toBeGreaterThanOrEqual(0);
      at.push(cars[0]);
    }
    const near = (c, lat, lon, r) => {
      const p = toWorld(lat, lon);
      return Math.hypot(c.x - p.x, c.z - p.z) < r;
    };
    expect(near(at[0], 59.9384, 30.312, 120)).toBe(true); // by the Admiralty
    expect(near(at[1], 59.9398, 30.319, 120)).toBe(true); // by the Moika
    expect(near(at[2], 59.9308, 30.3612, 120)).toBe(true);
  });
});
