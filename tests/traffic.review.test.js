/**
 * Road traffic, the review of wave 4: drivers see queues and turns beyond the next piece of a street cut into
 * short pieces, walkers who cross a carriageway where the walk graph has no crossing, nobody parks on tram rails,
 * and cars in a yard drive past the row of parked cars instead of through it.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { NODE, MOVER } from '../src/sim/nav/const.js';
import { createProjection } from '../src/core/geo.js';
import { BODY } from '../src/sim/vehicles/catalog.js';
import { parkedOnEdge, parkingRows, yardShift, stopGrid, REC, P } from '../src/sim/traffic/parked.js';
import { OnRoad } from '../src/sim/traffic/onroad.js';
import { TrafficSim } from '../src/sim/traffic/sim.js';
import { TransitSim } from '../src/sim/transit/sim.js';

// the machine these run on is shared: a test that takes 1 s alone can take ten times that
vi.setConfig({ testTimeout: 90000, hookTimeout: 90000 });

/** A street W-E of pieces of `len` metres each (both ends at the border), `n` of them. */
function pieces(n, len) {
  const g = { classes: ['primary', 'residential', 'footway'], nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [], k: [], n: [], lf: [], lb: [], w: [], sp: [], f: [] }, pl: [] };
  let e = -300;
  const at = (x, f) => {
    g.nodes.x.push(Math.round(x * 10));
    g.nodes.y.push(0);
    g.nodes.f.push(f);
  };
  at(e, NODE.BORDER);
  const add = (L, last) => {
    e += L;
    at(e, last ? NODE.BORDER : 0);
    const k = g.nodes.x.length;
    const row = { a: k - 2, b: k - 1, pn: 0, k: 1, n: 1, lf: 1, lb: 1, w: 70, sp: 50, f: 0 };
    for (const c in row) g.edges[c].push(row[c]);
  };
  add(150, false);
  for (let i = 0; i < n; i++) add(len, false);
  add(150, true);
  const empty = () => ({ nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] });
  return { format: 1, scale: 10, bounds: [-900, -500, 900, 500], names: ['', 'Улица'], streets: g, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [] };
}

const LOOK = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };

describe('a queue several short pieces ahead', () => {
  it('is met with the brakes a driver uses, not with an emergency stop', () => {
    const nav = createNav(buildNav(pieces(14, 12)));
    const g = nav.streets;
    const sim = new TrafficSim(nav, { seed: 3, capacity: 4 });
    sim.isVisible = () => true; // nothing else comes
    const dt = 1 / 30;
    const step = (density) => {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.setClock(13, 180, {}, density, {});
      sim.setArea(-150, 0, 400);
      sim.setPlayer(300, 0, 300, false);
      sim.step(dt);
    };
    step(0);
    step(0);
    // something that stands on the ninth piece, a car that comes up at 50 km/h
    const id = nav.occupancy.add(MOVER.OTHER, 5, 1.8);
    nav.occupancy.update(id, 2 * 9, 0, 8, 0);
    const c = sim._addCar(0, 0, 100, LOOK);
    c.v = 13.5;
    let hardest = 0;
    for (let s = 0; s < 30 * 40; s++) {
      step(1);
      hardest = Math.min(hardest, c.acc);
    }
    expect(c.v).toBeLessThan(0.3);
    // it stands behind it, on one of the pieces before
    const x = g.nodeX[g.edgeA[9]] + 8 - 5;
    expect(x - c.fx).toBeGreaterThan(0.5);
    expect(x - c.fx).toBeLessThan(20);
    // (looking one piece ahead it was the -9 of the emergency stop)
    expect(hardest).toBeGreaterThan(-5.5);
  });
});

describe('a tram across the street, on its own rails', () => {
  /** A car from the west, a tram of one section (15 m) on the line x = 0: `z(t)`, t from when the car passes x = -40. */
  const run = (z, speed) => {
    const nav = createNav(buildNav(pieces(14, 12)));
    const sim = new TrafficSim(nav, { seed: 3, capacity: 4 });
    sim.isVisible = () => true;
    const pose = { sx: [0], sz: [z(0)], yaw: [0] };
    const cur = { peek: (d, out) => ((out.x = 0), (out.y = 0), (out.z = pose.sz[0] - 5.5 - d), (out.hx = 0), (out.hz = -1), true) };
    sim.transit = { vehicles: [{ pose, cur, def: { hw: 1.25, frontRef: 2, sections: [{ L: 15 }] }, v: speed, cy: 1.6 }] };
    const dt = 1 / 30;
    let t = 0;
    let c = null;
    const step = (density) => {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      if (c && c.x > -40) t += dt;
      pose.sz[0] = z(t);
      sim.setClock(13, 180, {}, density, {});
      sim.setArea(-100, 0, 400);
      sim.setPlayer(300, 0, 300, false);
      sim.step(dt);
    };
    step(0);
    step(0);
    c = sim._addCar(0, 0, 60, LOOK);
    c.v = 11;
    let through = 0;
    for (let s = 0; s < 30 * 45; s++) {
      step(1);
      if (Math.abs(c.x) < c.L / 2 + 1.2 && Math.abs(c.z - pose.sz[0]) < 7.5 + c.W / 2 - 0.1) through++;
    }
    return { c, through };
  };

  it('holds the car that comes up to it while it stands there', () => {
    const { c, through } = run(() => 0, 0);
    expect(through).toBe(0);
    expect(c.v).toBeLessThan(0.3);
    expect(-1.25 - (c.x + c.L / 2)).toBeLessThan(4);
  });

  it('is let past when it crosses, and the car goes on behind it', () => {
    // its front reaches the lane as the car would be there, some four seconds on
    const { c, through } = run((t) => 7.5 + 8 * (3.5 - t), 8);
    expect(through).toBe(0);
    expect(c.x).toBeGreaterThan(20);
  });
});

describe('a car across the rails of a tram', () => {
  // a tram that drives north at 8 m/s, its front at (0, 0)
  const cur = { peek: (d, out) => ((out.x = 0), (out.z = 2 - d), (out.hx = 0), (out.hz = -1), true) }; // the rails: straight on
  const trail = { x: [0], z: [2], head: 0, at: (back, o) => ((o[0] = 0), (o[2] = 2 + back), o) };
  const tram = { v: 8, cy: 1.6, cur, headingX: 0, headingZ: -1, pose: { yaw: [0] }, info: { sections: [{ L: 14, chord: 7 }] }, def: { hw: 1.25, frontRef: 2 }, trail };
  const car = (x, z, bx, bz, v = 0, y = 0) => ({ x, y, z, bx, bz, v, L: 4.6, W: 1.8 });
  const gap = (...cars) => {
    const sim = new TransitSim(createNav(buildNav(pieces(2, 60))), { seed: 1 });
    sim.traffic = { cars };
    return sim._carGap(tram);
  };

  it('is seen when it stands or creeps there, whatever street it is on', () => {
    // (it looks along its way metre by metre: up to one short of the side of the car)
    const at = (got, want) => {
      expect(got).toBeLessThanOrEqual(want);
      expect(got).toBeGreaterThan(want - 1.01);
    };
    at(gap(car(0, -20, 1, 0)), 20 - 0.9);
    at(gap(car(3, -20, 1, 0, 0.3)), 19.1); // its nose over the rail
    at(gap(car(0, -30, 1, 0), car(0, -14, 1, 0)), 13.1); // the nearest
  });

  it('is no reason to brake when it is off the rails, drives on, stands beside them or passes underneath', () => {
    for (const c of [car(4.5, -20, 1, 0), car(0, -20, 1, 0, 6), car(2, -20, 0, -1), car(0, 5, 1, 0), car(0, -90, 1, 0), car(0, -20, 1, 0, 0, -6)]) expect(gap(c)).toBe(Infinity);
  });
});

describe('a footway mapped inside the carriageway', () => {
  /** A one-way street W-E, 11.4 m wide with three lanes, and a path 5.5 m to its right (south), or across it. */
  const street = (cls, path, br = 0) => {
    const nodes = { x: [-1000, 1000], y: [0, 0], f: [NODE.BORDER, NODE.BORDER] };
    for (const [x, y] of path) {
      nodes.x.push(x);
      nodes.y.push(y);
      nodes.f.push(NODE.BORDER);
    }
    const edges = { a: [0, 2], b: [1, 3], pn: [0, 0], k: [0, 1], n: [1, 0], lf: [3, 0], lb: [0, 0], w: [114, 30], sp: [50, 5], f: [0, 0], br: [br, 0] };
    const empty = () => ({ nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] });
    const map = { format: 1, scale: 10, bounds: [-900, -500, 900, 500], names: ['', 'Улица'], streets: { classes: [cls, 'footway'], nodes, edges, pl: [] }, tram: empty(), rail: empty(), water: empty(), squares: [], routes: [] };
    return createNav(buildNav(map)).streets;
  };
  const beside = [[-1000, -55], [1000, -55]];

  it('keeps the lanes off those who walk there, all of them', () => {
    const g = street('primary', beside);
    expect(g.deLanes[0]).toBe(3);
    // half a car right of the middle of the outside lane, half a metre and more from the line of the path
    expect(g.laneOffset(0, 2) + 0.95).toBeLessThan(5.5 - 0.9);
    expect(g.laneOffset(0, 0)).toBeGreaterThan(-5.7 + 0.95);
  });

  it('means nothing when the path crosses, runs on another level, or cars park between the two', () => {
    const free = street('primary', [[-1000, -300], [1000, -300]]);
    for (const g of [street('primary', [[0, -300], [10, 300]]), street('primary', beside, 7), street('residential', beside)]) {
      const want = g.className(0) === 'residential' ? street('residential', [[-1000, -300], [1000, -300]]) : free;
      expect(g.laneOffset(0, 2)).toBeCloseTo(want.laneOffset(0, 2), 5);
    }
  });
});

describe('the tram bed in the middle of an avenue', () => {
  /** A one-way street W-E, 8 m wide, a pavement 6 m from its middle on either side; tram rails at `n` metres north. */
  const street = (n, lanesBack = 0) => {
    const empty = () => ({ nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] });
    const line = (y) => ({ x: [-1000, 1000], y: [y, y], f: [NODE.BORDER, NODE.BORDER] });
    const edges = { a: [0], b: [1], pn: [0], k: [0], n: [0], lf: [2], lb: [lanesBack], w: [80], sp: [50], f: [0], br: [0], sl: [60], sr: [60] };
    const tram = { classes: ['tram'], nodes: line(n * 10), edges: { a: [0], b: [1], pn: [0] }, pl: [] };
    const map = { format: 1, scale: 10, bounds: [-900, -500, 900, 500], names: [''], streets: { classes: ['primary'], nodes: line(0), edges, pl: [] }, tram, rail: empty(), water: empty(), squares: [], routes: [] };
    return createNav(buildNav(map)).walk;
  };

  it('is no pavement: nobody walks between the rails, the houses keep theirs', () => {
    const w = street(6.5);
    expect(w.walkable(0, 1)).toBe(false);
    expect(w.walkable(0, 2)).toBe(true);
  });

  it('leaves the pavement clear of the body of a tram, that of the other side and that of a two-way street', () => {
    expect(street(9).walkable(0, 1)).toBe(true);
    expect(street(-7.8).walkable(0, 2)).toBe(true);
    expect(street(7.8, 1).walkable(0, 1)).toBe(true);
  });

  it('takes any pavement whose line runs in the body of the tram itself (Камчатская улица)', () => {
    expect(street(-6.5).walkable(0, 2)).toBe(false);
    expect(street(6.5, 1).walkable(0, 1)).toBe(false);
    expect(street(6.5, 1).walkable(0, 2)).toBe(true);
  });
});

describe('walkers on a carriageway without a crossing', () => {
  const crowd = (x, z, hx, hz, v) => ({ cap: 1, mode: new Uint8Array([1]), key1: new Int32Array([-1]), x: [x], z: [z], hx: [hx], hz: [hz], v: [v] });
  it('are found when they walk across a lane, not along it, beside it or standing', () => {
    const nav = createNav(buildNav(pieces(2, 60)));
    const g = nav.streets;
    const lane = g.laneOffset(0, 0); // metres right of W -> E: south, +z
    const look = (w) => {
      const r = new OnRoad(g);
      for (let i = 0; i < 10; i++) r.scan(w, 0, 0, 1e9);
      return r.on(0);
    };
    expect(look(crowd(-200, lane, 0, 1, 1.3))).toBe(true);
    expect(look(crowd(-200, -lane, 0, 1, 1.3))).toBe(true);
    expect(look(crowd(-200, lane, 1, 0, 1.3))).toBe(false);
    expect(look(crowd(-200, lane, 0, 1, 0))).toBe(false);
    expect(look(crowd(-200, 6, 0, 1, 1.3))).toBe(false);
  });

  it('count in a yard whichever way they walk: a car keeps behind them there', () => {
    const map = pieces(2, 60);
    map.streets.classes[1] = 'service';
    const nav = createNav(buildNav(map));
    const g = nav.streets;
    const lane = g.laneOffset(0, 0);
    const look = (w) => {
      const r = new OnRoad(g);
      for (let i = 0; i < 10; i++) r.scan(w, 0, 0, 1e9);
      return r.on(0);
    };
    expect(look(crowd(-200, lane, 1, 0, 1.3))).toBe(true);
    expect(look(crowd(-200, lane, 0, 1, 1.3))).toBe(true);
    expect(look(crowd(-200, lane, 1, 0, 0))).toBe(false);
    expect(look(crowd(-200, 6, 0, -1, 1.3))).toBe(false);
  });

  it('are seen by the driver of a tram on its bed beside the road, where no car lane is', () => {
    const map = pieces(2, 60);
    // a track 20 m north of the street (z = -20)
    map.tram = { classes: ['tram'], nodes: { x: [-3000, 3000], y: [200, 200], f: [NODE.BORDER, NODE.BORDER] }, edges: { a: [0], b: [1], pn: [0] }, pl: [] };
    const nav = createNav(buildNav(map));
    const look = (w, rails) => {
      const r = new OnRoad(nav.streets, rails);
      for (let i = 0; i < 10; i++) r.scan(w, 0, 0, 1e9);
      return r.on(0);
    };
    expect(look(crowd(-200, -20, 0, 1, 1.3), nav.tram)).toBe(true);
    expect(look(crowd(-200, -20, 0, 1, 1.3), null)).toBe(false); // a car does not mind
    expect(look(crowd(-200, -24, 0, 1, 1.3), nav.tram)).toBe(true); // three steps short of the rails
    expect(look(crowd(-200, -24, 0, -1, 1.3), nav.tram)).toBe(false); // and walking away from them
    expect(look(crowd(-200, -20, 1, 0, 1.3), nav.tram)).toBe(false); // along the track
    expect(look(crowd(-200, -23, 0, 1, 0), nav.tram)).toBe(false); // waiting beside it
  });
});

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const real = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');

describe.skipIf(!real)('parked cars of the real city', () => {
  let nav;
  beforeAll(() => {
    const b = readFileSync(DATA + 'nav.vwz');
    const m = JSON.parse(readFileSync(DATA + 'manifest.json', 'utf8'));
    nav = createNav(buildNav(JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8'))), createProjection(m.origin.lat, m.origin.lon));
  });

  it('nobody parks on the rails of the tram', () => {
    const g = nav.streets;
    const tr = nav.tram;
    const stops = stopGrid(nav.transit);
    const out = new Float32Array(REC * 128);
    const near = new Int32Array(64);
    const s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
    // the edges with rails beside them, by a walk along the tram graph
    const edges = new Set();
    for (let e = 0; e < tr.edgeCount; e++) for (let d = 5; d < tr.edgeLen[e]; d += 30) {
      tr.sample(2 * e, d, 0, s, 0);
      const n = g.edgesInRadius(s.x, s.z, 12, near, 1);
      for (let i = 0; i < n; i++) edges.add(near[i]);
    }
    const rails = [];
    for (let e = 0; e < tr.edgeCount; e++) for (let d = 0; d < tr.edgeLen[e]; d += 2) {
      tr.sample(2 * e, d, 0, s, 0);
      rails.push(s.x, s.z);
    }
    const cell = new Map();
    for (let i = 0; i < rails.length; i += 2) {
      const k = `${Math.floor(rails[i] / 4)}_${Math.floor(rails[i + 1] / 4)}`;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(rails[i], rails[i + 1]);
    }
    const onRail = (x, z, r) => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = cell.get(`${Math.floor(x / 4) + i}_${Math.floor(z / 4) + j}`);
        if (a) for (let q = 0; q < a.length; q += 2) if (Math.hypot(a[q] - x, a[q + 1] - z) < r) return true;
      }
      return false;
    };
    let with0 = 0;
    let with1 = 0;
    let all = 0;
    for (const e of edges) {
      let n = parkedOnEdge(g, e, { stops, dayOfYear: 172 }, out, 0, 128);
      for (let k = 0; k < n; k++) if (onRail(out[k * REC + P.X], out[k * REC + P.Z], 1.25 + BODY[out[k * REC + P.TYPE]].W / 2)) with0++;
      n = parkedOnEdge(g, e, { stops, rails: tr, dayOfYear: 172 }, out, 0, 128);
      all += n;
      for (let k = 0; k < n; k++) if (onRail(out[k * REC + P.X], out[k * REC + P.Z], 1.25 + BODY[out[k * REC + P.TYPE]].W / 2)) with1++;
    }
    expect(all).toBeGreaterThan(1000);
    expect(with0).toBeGreaterThan(100);
    expect(with1).toBe(0);
  });

  it('a row goes on past the gateways of a street, and leaves them open', () => {
    const g = nav.streets;
    const out = new Float32Array(128 * REC);
    const s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
    let len = 0;
    let cars = 0;
    let gates = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      if (g.nameOf(e) !== 'Моховая улица') continue;
      const n = parkedOnEdge(g, e, { dayOfYear: 172 }, out, 0, 128);
      len += g.edgeLen[e];
      cars += n;
      for (const node of [g.edgeA[e], g.edgeB[e]]) for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
        const de = g.adj[p];
        const o = de >> 1;
        if (g.className(o) !== 'service') continue;
        gates++;
        // the middle of the drive, from the middle of the street to the kerb, stays clear of the parked cars
        for (let d = 2; d <= Math.min(5, g.edgeLen[o]); d += 1) {
          g.sample(de, d, 0, s, 0);
          for (let k = 0; k < n; k++) expect(Math.hypot(out[k * REC + P.X] - s.x, out[k * REC + P.Z] - s.z)).toBeGreaterThan(1.6);
        }
      }
    }
    expect(gates).toBeGreaterThan(10);
    // two rows, nine places of ten taken (street.md 2.2, tier C): a car each 6 m a side less the corners and the gates
    expect((cars / len) * 100).toBeGreaterThan(14);
  });

  it('a car in a yard drives past the row, inside the driveway', () => {
    const g = nav.streets;
    let rows = 0;
    for (let e = 0; e < g.edgeCount && rows < 4000; e++) {
      if (g.className(e) !== 'service') continue;
      const row = parkingRows(g, e)[0];
      if (!row || !row.yard || g.edgeWidth[e] < 3.9) continue;
      rows++;
      for (let dir = 0; dir < 2; dir++) {
        const de = 2 * e + dir;
        if (g.deLanes[de] === 0) continue;
        // metres right of a -> b
        const at = (dir ? -1 : 1) * (g.laneOffset(de, 0) + yardShift(g, de));
        expect(Math.abs(at - row.offset)).toBeGreaterThan(1.95);
        expect(Math.abs(at) + 0.9).toBeLessThan(g.edgeWidth[e] / 2 + 0.06);
      }
    }
    expect(rows).toBeGreaterThan(1000);
    // no other street moves its lanes
    for (let e = 0; e < g.edgeCount; e += 50) if (g.className(e) !== 'service') expect(yardShift(g, 2 * e)).toBe(0);
  });
});
