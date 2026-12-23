/**
 * Road traffic, what the second review of wave 4 found: lanes shared by those who turn where a street ends, the way
 * known well before the corner, vehicles that lock back up instead of driving through each other, pavements that ran
 * into the lanes or under a tram, people who walk round a vehicle that stands, rows of parked cars clear of the
 * turns, lights that follow one another timed together. Parts skipped without the baked data (public/data/spb).
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { inLanes, clearOfLanes } from '../src/sim/nav/pavement.js';
import { NODE, EDGE, DE, LIGHT } from '../src/sim/nav/const.js';
import { createProjection } from '../src/core/geo.js';
import { Standing } from '../src/sim/traffic/standing.js';
import { swept } from '../src/sim/traffic/sweep.js';
import { TrafficSim, carsOverlap, WHY } from '../src/sim/traffic/sim.js';
import { TransitSim } from '../src/sim/transit/sim.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { roadwayOf } from '../src/world/bridges/roadway.js';
import { TRAIL_N, TRAIL_STEP, noteHeading, resetTrail } from '../src/sim/traffic/back.js';
import { placeVehicle, Trail, VehiclePose } from '../src/sim/transit/trail.js';
import { modelInfo, MODELS } from '../src/sim/transit/catalog.js';
import { LaneCursor } from '../src/sim/nav/cursor.js';

// the machine these run on is shared: a test that takes 5 s alone can take fifty
vi.setConfig({ testTimeout: 240000, hookTimeout: 240000 });

const fwd = (e) => e * 2;
const LOOK = { type: 0, colour: 0xb4b7ba, accent: 0, livery: 0, metallic: true, dirt: 0, beacon: false };

/** A graph of the data format from `[name, east, north, flags]` nodes and `[a, b, columns]` edges. */
function city(nodes, edges, { tram = null, cols = ['k', 'n', 'lf', 'lb', 'w', 'sp', 'f', 'sl', 'sr'] } = {}) {
  const index = new Map(nodes.map((q, i) => [q[0], i]));
  const g = { classes: ['primary', 'residential', 'footway', 'service', 'secondary'], nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] };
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
  return { format: 1, scale: 10, bounds: [-900, -900, 900, 900], names: ['', 'Улица', 'Проспект'], streets: g, tram: tram || empty(), rail: empty(), water: empty(), squares: [], routes: [] };
}
const navOf = (...args) => createNav(buildNav(city(...args)));

describe('the lanes at the end of a street', () => {
  /** Three lanes from the west that end across a street N-S; `on`: the street goes on east with `on` lanes. */
  const tee = (north, south, on = 0) =>
    navOf(
      [['W', -200, 0, NODE.BORDER], ['M', 0, 0, 0], ['N', 0, 200, NODE.BORDER], ['S', 0, -200, NODE.BORDER], ['E', 200, 0, NODE.BORDER]],
      [
        ['W', 'M', { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 50 }],
        ['M', 'N', { k: 0, n: 2, lf: north, lb: 0, w: 80, sp: 50 }],
        ['M', 'S', { k: 0, n: 2, lf: south, lb: 0, w: 80, sp: 50 }],
        ...(on ? [['M', 'E', { k: 0, n: 1, lf: on, lb: 0, w: 80, sp: 50 }]] : []),
      ],
    ).streets;

  it('are shared by those who turn where nothing leads straight on', () => {
    const g = tee(2, 2);
    // to the left (north) from the two on the left, to the right from the two on the right: the middle one serves both
    expect(g.lanesToward(fwd(0), fwd(1))).toBe(0b011);
    expect(g.lanesToward(fwd(0), fwd(2))).toBe(0b110);
    // no more of them than the street has lanes to turn into
    expect(tee(1, 2).lanesToward(fwd(0), fwd(1))).toBe(0b001);
  });

  it('leave the surplus lanes to those who turn off where the street goes on with fewer', () => {
    const g = tee(2, 2, 2);
    expect(g.lanesToward(fwd(0), fwd(1))).toBe(0b001);
    expect(g.lanesToward(fwd(0), fwd(2))).toBe(0b100);
    // two lanes lead on of three, each into its own: nobody has to merge on the junction
    const mask = g.lanesToward(fwd(0), fwd(3));
    const lanes = [0, 1, 2].filter((l) => mask & (1 << l));
    expect(lanes.length).toBe(2);
    expect(lanes.map((l) => g.laneInto(fwd(0), l, fwd(3)))).toEqual([0, 1]);
  });
});

describe('the way of a car', () => {
  it('is known well before the corner on a street cut into short pieces with a side street at each', () => {
    const nodes = [['P0', -300, 0, NODE.BORDER]];
    const edges = [];
    const st = { k: 1, n: 1, lf: 1, lb: 1, w: 70, sp: 50 };
    const X = (i) => -150 + (i - 1) * 14;
    for (let i = 1; i <= 20; i++) {
      nodes.push([`P${i}`, X(i), 0, 0], [`Q${i}`, X(i), i % 2 ? 160 : -160, NODE.BORDER]);
      edges.push([`P${i - 1}`, `P${i}`, st], [`P${i}`, `Q${i}`, st]);
    }
    nodes.push(['P21', 400, 0, NODE.BORDER]);
    edges.push(['P20', 'P21', st]);
    const nav = navOf(nodes, edges);
    const g = nav.streets;
    const sim = new TrafficSim(nav, { seed: 4, capacity: 12 });
    sim.isVisible = () => true;
    const dt = 1 / 30;
    const step = (density) => {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.setClock(13, 180, {}, density, {});
      sim.setArea(-20, 0, 400);
      sim.setPlayer(300, 0, 300, false);
      sim.step(dt);
    };
    step(0);
    let looked = 0;
    let hardest = 0;
    for (let n = 0; n < 6; n++) {
      const c = sim._addCar(0, 0, 40, LOOK);
      c.v = 12;
      for (let s = 0; s < 30 * 40 && sim.cars.includes(c) && !c.leaving; s++) {
        step(0.0001);
        hardest = Math.min(hardest, c.acc);
        if (c.cur.onConn || c.cur.next < 0) continue;
        let d = c.cur.toEnd() + g.edgeLen[c.cur.next >> 1];
        let e = c.cur.next;
        for (let i = 0; i < c.thruN; i++) d += g.edgeLen[(e = c.thru[i]) >> 1];
        if (!(g.nodeFlags[g.endNode(e)] & NODE.BORDER)) expect(d).toBeGreaterThan(40); // (48 less the corners)
        looked++;
      }
    }
    sim.dispose();
    expect(looked).toBeGreaterThan(300);
    expect(hardest).toBeGreaterThan(-3); // (for a turn picked at the last piece it was the -9 of an emergency stop)
  });
});

describe('a bus on the inside of a street of short pieces', () => {
  it('asks for the lane of its turn several pieces before it', () => {
    const st = { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 50 };
    const nav = navOf(
      [['A', -300, 0, NODE.BORDER], ['B', -120, 0, 0], ['C', -80, 0, 0], ['D', -40, 0, 0], ['M', 0, 0, 0], ['N', 0, 200, NODE.BORDER], ['E', 200, 0, NODE.BORDER], ['Y', -80, -80, 0], ['Z', -40, -80, 0]],
      [['A', 'B', st], ['B', 'C', st], ['C', 'D', st], ['D', 'M', st], ['M', 'N', { ...st, n: 2, lf: 2 }], ['M', 'E', st], ['C', 'Y', { k: 1, n: 2, lf: 1, lb: 1, w: 70, sp: 40 }], ['D', 'Z', { k: 1, n: 2, lf: 1, lb: 1, w: 70, sp: 40 }]],
    );
    const sim = new TransitSim(nav, { seed: 1 });
    const run = { des: [fwd(0), fwd(1), fwd(2), fwd(3), fwd(4)] };
    const at = (idx, toEnd) => sim._wantLane({ idx, cur: { graph: nav.streets, toEnd: () => toEnd } }, run);
    expect(at(1, 30)).toBe(0); // the left turn at M, 110 m on
    expect(at(3, 30)).toBe(0);
    const straight = { des: [fwd(0), fwd(1), fwd(2), fwd(3), fwd(5)] };
    expect(sim._wantLane({ idx: 1, cur: { graph: nav.streets, toEnd: () => 30 } }, straight)).toBe(2); // the kerb
  });
});

describe('vehicles that stand, as people see them', () => {
  it('are found with their pad, on their level, up to the speed asked for', () => {
    const st = new Standing();
    const car = (x, z, v, y = 0) => ({ x, y, z, bx: 1, bz: 0, L: 4.6, W: 1.8, v });
    st.update(1, [car(0, 0, 0), car(30, 0, 2), car(60, 0, 9), car(0, 40, 0, 6)], null);
    const out = {};
    expect(st.at(1, 1.2, 0.4, out, 0)).toBe(true);
    expect(out.live).toBe(true);
    // the shortest way out of it is over its side
    expect(Math.abs(out.pz)).toBeGreaterThan(0);
    expect(st.at(1, 1.2, 0.2, null, 0)).toBe(false);
    expect(st.at(30, 0, 0.2, null, 0)).toBe(false); // it rolls
    expect(st.at(30, 0, 0.2, null, 0, 3)).toBe(true); // ... and somebody on the lane asks for those too
    expect(st.at(60, 0, 0.2, null, 0, 20)).toBe(false);
    expect(st.at(0, 40, 0.2, null, 0)).toBe(false); // on the bridge above
    expect(st.at(0, 40, 0.2, null, 6)).toBe(true);
    st.update(2, [], [{ v: 0, cy: 1.6, def: { hw: 1.25, sections: [{ L: 15 }] }, pose: { sx: [100], sz: [0], yaw: [0] } }]);
    expect(st.at(101, 7, 0.1, null, 1.6)).toBe(true); // the tram stands north-south
    expect(st.at(0, 0, 0.4, null, 0)).toBe(false);
  });
});

describe('a parked car and the turns beside it', () => {
  it('is in the way at the corner a truck turns round, not further along the street', () => {
    const st = { k: 1, n: 1, lf: 1, lb: 1, w: 84, sp: 40 };
    const g = navOf(
      [['W', -200, 0, NODE.BORDER], ['M', 0, 0, 0], ['E', 200, 0, NODE.BORDER], ['S', 0, -200, NODE.BORDER]],
      [['W', 'M', st], ['M', 'E', st], ['M', 'S', st]],
    ).streets;
    const none = () => 0;
    // in the parking strip of the street to the south
    const strip = -g.edgeParkL[2];
    expect(strip).toBeLessThan(-2);
    const at = (s, lat) => {
      const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
      g.sample(fwd(2), s, lat, p, 1);
      return swept(g, 2, p, s, 4.6, 1.8, none);
    };
    expect(at(60, strip)).toBe(false);
    expect(at(14, strip)).toBe(false);
    expect(at(5, strip)).toBe(true);
    expect(at(60, strip + 1.5)).toBe(true); // in the lane itself
  });
});

describe('pavements beside the lanes and the rails', () => {
  it('end where a slip road runs into the street, people turn back before its lanes', () => {
    // a slip road from the south-west that joins a street W-E, its left pavement in the wedge between the two
    const road = { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 60, sr: 75 };
    const nav = navOf(
      [['W', -300, 0, NODE.BORDER], ['M', 0, 0, 0], ['E', 300, 0, NODE.BORDER], ['R', -250, -70, NODE.BORDER]],
      [['W', 'M', road], ['M', 'E', road], ['R', 'M', { k: 0, n: 2, lf: 1, lb: 0, w: 50, sp: 40, sl: 45, sr: 45 }]],
    );
    const g = nav.streets;
    const w = nav.walk;
    const near = new Int32Array(64);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    const o = new Int32Array(64);
    let ends = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      for (let side = 1; side < 3; side++) {
        if (!w.walkable(e, side)) continue;
        for (let dir = 0; dir < 2; dir++) {
          const wd = ((e * 3 + side) << 1) | dir;
          if (w.options(wd, o, null, 100) > 0) continue;
          ends++;
          w.sample(wd, w.reach(wd), 0, p, 0);
          if (!(g.nodeFlags[dir ? g.edgeA[e] : g.edgeB[e]] & NODE.BORDER)) expect(inLanes(g, p.x, p.z, e, near)).toBe(false);
        }
      }
    }
    expect(ends).toBeGreaterThan(0);
  });

  it('are as wide as the trams beside them leave them, and a crossing over the rails keeps its width', () => {
    const line = { nodes: { x: [-9000, 9000], y: [78, 78], f: [NODE.BORDER, NODE.BORDER] }, edges: { a: [0], b: [1], pn: [0] }, pl: [], classes: ['tram'] };
    const st = { k: 0, n: 1, lf: 1, lb: 1, w: 70, sp: 40, sl: 55, sr: 55 };
    const map = (tram) =>
      navOf([['W', -900, 0, NODE.BORDER], ['M', 0, 0, NODE.CROSSING], ['E', 900, 0, NODE.BORDER], ['N', 0, 40, 0], ['S', 0, -40, 0]],
        [['W', 'M', st], ['M', 'E', st], ['N', 'M', { k: 2, w: 40, f: EDGE.WALK }], ['M', 'S', { k: 2, w: 40, f: EDGE.WALK }]], tram ? { tram: line } : {}).walk;
    const free = map(false);
    const w = map(true);
    const wd = (e, side) => (e * 3 + side) << 1;
    expect(w.walkable(0, 1)).toBe(true); // rails 2.3 m from the walking line: it stays
    expect(w.halfWidth(wd(0, 1))).toBeLessThan(free.halfWidth(wd(0, 1)));
    expect(w.halfWidth(wd(0, 1)) + 1.4).toBeLessThan(2.3);
    expect(w.halfWidth(wd(0, 2))).toBe(free.halfWidth(wd(0, 2)));
    expect(w.halfWidth(wd(2, 0))).toBe(free.halfWidth(wd(2, 0)));
  });

  it('give people only the ground the lanes beside them leave', () => {
    // a footway 5 m north of a street of two lanes; the paving measured round it reaches 4 m to either side
    const nav = navOf(
      [['W', -100, 0, NODE.BORDER], ['E', 100, 0, NODE.BORDER], ['A', -40, 5, 0], ['B', 40, 5, 0]],
      [['W', 'E', { k: 0, n: 1, lf: 1, lb: 1, w: 70, sp: 40 }], ['A', 'B', { k: 2, w: 30, f: EDGE.WALK }]],
    );
    const g = nav.streets;
    const near = new Int32Array(64);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    const wd = (1 * 3) << 1;
    const band = { lo: -4, hi: 4 };
    clearOfLanes(g, nav.walk, wd, band, near);
    expect(band.lo).toBe(-4); // nothing on that side
    expect(band.hi).toBeLessThan(3);
    expect(band.hi).toBeGreaterThan(0.5);
    for (let s = 1; s < g.edgeLen[1]; s += 1) {
      nav.walk.sample(wd, s, band.hi, p, 0);
      expect(inLanes(g, p.x, p.z, 1, near, 1.3, p.hx, p.hz)).toBe(false);
    }
  });
});

describe('the light at the end of a bridge', () => {
  /** A bridge of three lanes that ends at a light across an embankment; `k`: class of its last 37 m. */
  const greenOf = (k) => {
    const nav = navOf(
      [['S', 0, -400, NODE.BORDER], ['P', 0, -37, 0], ['M', 0, 0, NODE.SIGNAL], ['N', 0, 200, NODE.BORDER], ['W', -300, 0, NODE.BORDER], ['E', 300, 0, NODE.BORDER]],
      [
        ['S', 'P', { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 60 }],
        ['P', 'M', { k, n: 2, lf: 3, lb: 0, w: 110, sp: 60 }],
        ['M', 'N', { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 60 }],
        ['W', 'M', { k: 0, n: 0, lf: 2, lb: 2, w: 140, sp: 60 }],
        ['M', 'E', { k: 0, n: 0, lf: 2, lb: 2, w: 140, sp: 60 }],
      ],
    );
    const s = nav.streets.signals;
    const de = fwd(1);
    return s.phGreen[s.phase0[s.deCtl[de]] + s.deGroup[de]];
  };

  it('gives its last metres, mapped a class below it, the green of the bridge', () => {
    const own = greenOf(0);
    expect(own).toBeGreaterThan(30);
    expect(greenOf(4)).toBeGreaterThan(own - 6);
  });
});

describe('the deck of a bridge that several roads join', () => {
  const strip = (x, y) => ({ s: x, d: y, out: Math.abs(y) - 4 }); // the axis along x, its kerbs at 4 m
  const b = { id: 7 };
  it('has its slabs outside the lanes of a ramp that leaves the strip', () => {
    const main = { br: 7, k: 'primary', w: 7, pl: [0, 0, 10000, 0] };
    expect(roadwayOf([main], b, strip)).toBe(null);
    const ramp = { br: 7, k: 'primary_link', w: 4, pl: [5000, 0, 9000, 900] };
    const r = roadwayOf([main, ramp], b, strip);
    expect(r).not.toBe(null);
    expect(r.outside(85, 7.8, 85, 7.8)).toBeLessThan(0); // in the lane of the ramp
    expect(r.outside(85, 11.5, 85, 11.5)).toBeGreaterThan(1); // beside it
    expect(r.outside(85, -4.5, 85, -4.5)).toBeGreaterThan(0); // the other side keeps its footway
    expect(roadwayOf([{ ...ramp, br: 8 }, main], b, strip)).toBe(null);
  });
});

/* ------------------------------------------------------------------------------------------- the real city */

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz');
const text = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('a tram and the cars that turn across its rails', () => {
  /** A street W-E with lights at its middle, tram rails along it 4 m north of its line, and a street to the north. */
  const cross = () => {
    const rails = { nodes: { x: [-8000, 8000], y: [40, 40], f: [NODE.BORDER, NODE.BORDER] }, edges: { a: [0], b: [1], pn: [0] }, pl: [] };
    return navOf(
      [['W', -300, 0, NODE.BORDER], ['M', 0, 0, 0], ['E', 300, 0, NODE.BORDER], ['N', 0, 300, NODE.BORDER]],
      [
        ['W', 'M', { k: 1, n: 1, lf: 1, lb: 1, w: 70, sp: 50 }],
        ['M', 'E', { k: 1, n: 1, lf: 1, lb: 1, w: 70, sp: 50 }],
        ['M', 'N', { k: 1, n: 2, lf: 1, lb: 1, w: 70, sp: 50 }],
      ],
      { tram: rails },
    );
  };
  /** A tram that comes from the east at `v` m/s, its front at x: the rails lie at z = -4. */
  const tram = (x, v, why = 0) => ({ id: 900, v, why, stall: 0, cy: 1.6, pose: { sx: [x + 7], sz: [-4], yaw: [Math.PI / 2] }, def: { mode: 'tram', hw: 1.25, frontRef: 2, sections: [{ L: 14 }] } });
  const run = (t) => {
    const sim = new TrafficSim(cross(), { seed: 2, capacity: 3 });
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 300);
    sim.setPlayer(0, 0, 250, false);
    sim.step(1 / 30);
    const at = (d, L, b) => {
      Object.assign(b, { bx: -1, bz: 0, L, W: 2.28, x: t.pose.sx[0] - 7 - d + L / 2, z: -4 });
      return true;
    };
    sim.transit = { vehicles: [t], wayAt: () => true, bodyAt: (v, d, L, b) => at(d, L, b) };
    const c = sim._addCar(fwd(0), 0, sim.g.laneEnd(fwd(0)) - 6, LOOK);
    c.cur.setNext(fwd(2)); // to the left, over the rails
    return { sim, c };
  };

  it('waits beside the rails for one that comes, not for one that stands at its stop, waits for its light or is far', () => {
    const near = run(tram(26, 8)); // (there in some three seconds, the car needs four)
    const gap = near.sim._tramGap(near.c, 6);
    expect(gap).toBeLessThan(20);
    // its nose there: past the line, short of the side of the tram
    near.sim._ownWay(near.c);
    const z = near.sim._own[Math.round(gap) * 5 + 1];
    expect(z).toBeGreaterThan(-4 + 1.25 + 0.2);
    expect(z).toBeLessThan(-4 + 1.25 + 3);
    for (const t of [tram(26, 0, 1), tram(26, 8, 2), tram(26, 8, 1), tram(180, 8)]) {
      const o = run(t);
      expect(o.sim._tramGap(o.c, 6)).toBe(Infinity);
    }
  });

  it('gets the room for its way out from the tram when it stands on the rails already', () => {
    const { sim, c } = run(tram(40, 8));
    // the car on its way round: 30 m to its flank, less than that to the place where the bodies would meet
    const room = sim.leavesWay(c, sim.transit.vehicles[0], 60);
    expect(room).toBeLessThan(40);
    expect(room).toBeGreaterThan(30);
  });
});

describe('a slip road into the kerb lane of a wide street', () => {
  /** Three lanes W-E, and a slip road of one lane that joins them from the south-west (their right side). */
  const run = () => {
    const nav = navOf(
      [['W', -300, 0, NODE.BORDER], ['M', 0, 0, 0], ['E', 300, 0, NODE.BORDER], ['S', -180, -90, NODE.BORDER]],
      [
        ['W', 'M', { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 50 }],
        ['M', 'E', { k: 0, n: 1, lf: 3, lb: 0, w: 110, sp: 50 }],
        ['S', 'M', { k: 3, n: 2, lf: 1, lb: 0, w: 40, sp: 40 }],
      ],
    );
    const sim = new TrafficSim(nav, { seed: 2, capacity: 6 });
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 300);
    sim.setPlayer(0, 0, 250, false);
    sim.step(1 / 30);
    const car = (de, lane, back, to, v) => {
      const c = sim._addCar(de, lane, sim.g.laneEnd(de) - back, LOOK);
      c.cur.setNext(to);
      c.v = v;
      c.cur.report(sim.occ, c.id, v);
      return c;
    };
    return { sim, car, slip: car(fwd(2), 0, 1, fwd(1), 0) };
  };
  const waits = ({ sim, slip }) => sim._junctionBlocked(slip, fwd(2), fwd(1), 1.5);

  it('leads into the lane at the kerb', () => {
    const o = run();
    expect(o.slip.cur.nextLane).toBe(2);
    expect(waits(o)).toBe(-1);
  });

  it('is left without a wait for those who drive by further in, with one for who comes in that lane', () => {
    const inner = run();
    inner.car(fwd(0), 0, 14, fwd(1), 12);
    inner.car(fwd(0), 1, 22, fwd(1), 12);
    expect(waits(inner)).toBe(-1);
    const outer = run();
    const c = outer.car(fwd(0), 2, 14, fwd(1), 12);
    expect(waits(outer)).toBe(c.id);
    // one that is on its way over into it counts as in it
    const over = run();
    const m = over.car(fwd(0), 1, 14, fwd(1), 12);
    m.wantLane = 2;
    expect(waits(over)).toBe(m.id);
  });

  it('is left by the car a bus stands waiting for', () => {
    const { sim, slip } = run();
    const bus = { id: 900, v: 0, carBy: slip.id };
    sim.transit = { vehicles: [bus] };
    expect(sim._stuckBehind(900, slip)).toBe(true);
    // before one that queues behind it, too
    const next = sim._addCar(fwd(2), 0, sim.g.laneEnd(fwd(2)) - 8, LOOK);
    Object.assign(next, { v: 0, why: WHY.LEADER, blockedBy: slip.id });
    bus.carBy = next.id;
    expect(sim._stuckBehind(900, slip)).toBe(true);
    // not for a bus that rolls, or stands for a reason of its own
    expect(sim._stuckBehind(900, next)).toBe(true);
    bus.carBy = -1;
    expect(sim._stuckBehind(900, slip)).toBe(false);
    Object.assign(bus, { carBy: slip.id, v: 3 });
    expect(sim._stuckBehind(900, slip)).toBe(false);
  });

  it('is no place to stand for a car whose flank the nose of a bus touches: on, out of its way', () => {
    const { sim, slip } = run();
    const { bx, bz } = slip;
    // a bus square to the car, its nose 0.3 m in the flank: behind the middle of the car, then before its bumper
    const at = (along, aside) => ({ x: slip.x + bx * along - bz * aside, y: slip.y, z: slip.z + bz * along + bx * aside, bx: bz, bz: -bx, L: 12, W: 2.5, v: 0, reach: false, who: { id: 900 } });
    sim._big[0] = at(-1.2, 6 + slip.W / 2 - 0.3);
    sim._bigN = 1;
    expect(sim._bigLeader(slip, 0)).toBe(Infinity);
    sim._big[0] = at(slip.L / 2 + 1.4, 0);
    expect(sim._bigLeader(slip, 0)).toBeLessThan(0.5);
    sim._bigN = 0;
  });
});

describe('the body of a bus on the metres ahead of it', () => {
  it('is where its axles on the lane put it: the same as when it gets there', () => {
    const nav = navOf(
      [['W', -200, 0, NODE.BORDER], ['M', 0, 0, 0], ['S', 0, -200, NODE.BORDER]],
      [
        ['W', 'M', { k: 0, n: 1, lf: 1, lb: 1, w: 80, sp: 40 }],
        ['M', 'S', { k: 0, n: 2, lf: 1, lb: 1, w: 80, sp: 40 }],
      ],
    );
    const sim = new TransitSim(nav, { seed: 1 });
    const g = nav.streets;
    const run = { des: [fwd(0), fwd(1)], cum: [0, g.edgeLen[0]] };
    const def = MODELS.find((m) => m.mode === 'bus' && m.sections.length === 1);
    const info = modelInfo(def);
    const v = { def, info, idx: 0, run: 0, route: { runs: [run] }, cur: new LaneCursor(g), trail: new Trail(), pose: new VehiclePose(info), cy: 0 };
    v.cur.place(fwd(0), 0, g.laneEnd(fwd(0)) - 10);
    v.cur.setNext(fwd(1));
    const S = { x: 0, y: 0, z: 0, hx: 0, hz: 0, slope: 0 };
    v.cur.sample(S);
    v.trail.reset(S.x, 0, S.z, S.hx, S.hz, 20);
    placeVehicle(v.trail, info, v.pose);
    const b = { x: 0, z: 0, bx: 0, bz: 0, L: 0, W: 0 };
    const L = info.sections[0].L;
    const ahead = [];
    for (let d = 0; d <= 24; d += 4) {
      expect(sim.bodyAt(v, d, L, b)).toBe(true);
      ahead.push({ d, x: b.x, z: b.z, bx: b.bx, bz: b.bz });
    }
    let turned = 0;
    for (let i = 0, d = 0; i <= 240; i++, d += 0.1) {
      const want = ahead.find((q) => Math.abs(q.d - d) < 0.05);
      if (want) {
        expect(Math.hypot(want.x - v.pose.sx[0], want.z - v.pose.sz[0])).toBeLessThan(0.35);
        expect(want.bx * -Math.sin(v.pose.yaw[0]) + want.bz * -Math.cos(v.pose.yaw[0])).toBeGreaterThan(0.998);
        turned = Math.max(turned, Math.abs(want.bz));
      }
      v.cur.advance(0.1);
      v.cur.sample(S);
      v.trail.push(S.x, 0, S.z);
      placeVehicle(v.trail, info, v.pose);
    }
    expect(turned).toBeGreaterThan(0.9); // (round the corner)
  });
});

describe('a car that backs up', () => {
  it('begins in the heading it stands in, however long ago the last one was noted', () => {
    const c = { bx: 1, bz: 0, odo: 0, trail: new Float32Array(TRAIL_N * 2) };
    resetTrail(c);
    // round a bend, slower and slower
    for (let i = 1; i <= 120; i++) {
      c.bx = Math.cos(i / 80);
      c.bz = Math.sin(i / 80);
      noteHeading(c, 0.13);
    }
    const nav = navOf([['W', -200, 0, NODE.BORDER], ['E', 200, 0, NODE.BORDER]], [['W', 'E', { k: 0, n: 1, lf: 1, lb: 1, w: 80, sp: 40 }]]);
    const sim = new TrafficSim(nav, { seed: 1, capacity: 2 });
    Object.assign(c, { backN: 0, id: 1, geoWait: 5 });
    sim.backUp._begin(c, { id: 2 }, 2);
    // every heading on the way back over the next metres is one of the way it came
    for (let d = 0; d < 6; d += TRAIL_STEP / 2) {
      for (const k of [Math.floor((c.odo - d) / TRAIL_STEP), Math.floor((c.odo - d) / TRAIL_STEP) + 1]) {
        const i = (k % TRAIL_N) * 2;
        expect(c.trail[i] * c.bx + c.trail[i + 1] * c.bz).toBeGreaterThan(0.75);
      }
    }
  });
});

describe('a way back over a link tighter than the turning circle', () => {
  it('is left out of the way of a car, whoever planned it', () => {
    // two carriageways 9 m apart, a link between them in the middle
    const nav = navOf(
      [['A', -200, -4.5, NODE.BORDER], ['M', 0, -4.5, 0], ['B', 200, -4.5, NODE.BORDER], ['C', 200, 4.5, NODE.BORDER], ['N', 0, 4.5, 0], ['D', -200, 4.5, NODE.BORDER]],
      [
        ['A', 'M', { k: 0, n: 1, lf: 2, lb: 0, w: 70, sp: 50 }],
        ['M', 'B', { k: 0, n: 1, lf: 2, lb: 0, w: 70, sp: 50 }],
        ['C', 'N', { k: 0, n: 1, lf: 2, lb: 0, w: 70, sp: 50 }],
        ['N', 'D', { k: 0, n: 1, lf: 2, lb: 0, w: 70, sp: 50 }],
        ['M', 'N', { k: 3, n: 0, lf: 1, lb: 1, w: 40, sp: 20 }],
      ],
    );
    const sim = new TrafficSim(nav, { seed: 5, capacity: 2 });
    sim.isVisible = () => true;
    sim.setClock(13, 180, {}, 0, {});
    sim.setArea(0, 0, 300);
    sim.step(1 / 30);
    const c = sim._addCar(fwd(0), 0, 40, LOOK);
    const link = fwd(4);
    for (let i = 0; i < 20; i++) {
      c.route = [link, fwd(3)];
      c.routeN = 2;
      c.routeI = 0;
      expect(sim._onward(c, -1, fwd(0), sim._areaCb)).toBe(fwd(1));
    }
  });
});

describe.skipIf(!have)('traffic of the real city after the second review', () => {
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

  const run = (sim, p, hour, day, seconds, each, dt = 1 / 20) => {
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

  it('leaves next to no pavement that ends among the cars', () => {
    const w = nav.walk;
    const near = new Int32Array(256);
    const o = new Int32Array(64);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    let bad = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      for (let side = 1; side < 3; side++) {
        if (!w.walkable(e, side)) continue;
        for (let dir = 0; dir < 2; dir++) {
          const wd = ((e * 3 + side) << 1) | dir;
          if (w.options(wd, o, null, 100) > 0) continue;
          w.sample(wd, w.reach(wd), 0, p, 0);
          if (inLanes(g, p.x, p.z, e, near)) bad++;
        }
      }
    }
    expect(bad).toBeLessThan(12); // (over 500 before)
  });

  it('passes the queue of Сенатская through the light at the Admiralty embankment', () => {
    const p = ll(59.9361, 30.3023);
    nav.signals.time = 9 * 3600;
    const sim = new TrafficSim(nav, { seed: 13, capacity: 300 });
    sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 150;
    // everybody who drives over a stop line with a light within 120 m of the corner
    const last = new Map();
    let through = 0;
    let far = 0;
    run(sim, p, 9, 40, 180, (t) => {
      if (t < 60) return;
      for (const c of sim.cars) {
        const de = c.cur.de;
        const q = last.get(c.id);
        if (q !== undefined && q !== de && nav.signals.controls(q)) {
          const n = g.endNode(q);
          if (Math.hypot(g.nodeX[n] - p.x, g.nodeZ[n] - p.z) < 120) through++;
        }
        last.set(c.id, de);
      }
      far = Math.max(far, sim.stats.stuck);
    });
    sim.dispose();
    expect(through).toBeGreaterThan(70); // (some 45 in two minutes before the lanes were shared and the lights timed)
    expect(far).toBe(0);
  });

  it('drives nobody through anybody at the turns of 2-я Советская', () => {
    const p = ll(59.93164, 30.36885);
    nav.signals.time = 17 * 3600;
    const sim = new TrafficSim(nav, { seed: 8, capacity: 300 });
    sim.isVisible = (x, y, z) => Math.hypot(x - p.x, z - p.z) < 150;
    const pairs = new Map();
    let worst = 0;
    run(sim, p, 17, 200, 150, (t, k) => {
      if (t < 30 || k % 5) return;
      const near = sim.cars.filter((c) => !c.tunnel && Math.hypot(c.fx - p.x, c.fz - p.z) < 150);
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          if (Math.abs(near[i].y - near[j].y) > 3 || !carsOverlap(near[i], near[j], 0.35)) continue;
          const key = `${near[i].id}:${near[j].id}`;
          const s = (pairs.get(key) || 0) + 0.25;
          pairs.set(key, s);
          worst = Math.max(worst, s);
        }
      }
    });
    sim.dispose();
    expect(worst).toBeLessThan(2.5); // (they drove through each other for four seconds and more)
    expect(pairs.size).toBeLessThan(4);
  });

  it('times the crossing light behind the junction of Сенатская to its green', () => {
    // two lights 40 m apart, one behind the other on streets of different names: a stream that has green at the first
    // must not meet a red that comes with it at the second
    const p = ll(59.9361, 30.3023);
    const sig = nav.signals;
    const near = new Int32Array(512);
    const n = g.edgesInRadius(p.x, p.z, 160, near, 1);
    const pairs = [];
    for (let k = 0; k < n; k++) {
      for (let dir = 0; dir < 2; dir++) {
        const de = 2 * near[k] + dir;
        if (!sig.controls(de) || g.deLanes[de] < 2 || !(g.deFlags[de] & DE.DRIVE)) continue;
        // straight on (or the only way on) to the next light
        let e = de;
        let d = 0;
        for (let i = 0; i < 5 && d < 90; i++) {
          let best = -1;
          for (let q = g.nodeAdj0[g.endNode(e)]; q < g.nodeAdj0[g.endNode(e) + 1]; q++) {
            const o = g.adj[q];
            if (o !== (e ^ 1) && g.deLanes[o] > 0 && (best < 0 || Math.abs(g.turn(e, o)) < Math.abs(g.turn(e, best)))) best = o;
          }
          if (best < 0 || Math.abs(g.turn(e, best)) > 0.9) break;
          d += g.edgeLen[best >> 1];
          e = best;
          if (sig.controls(e) && sig.data.deCtl[e] !== sig.data.deCtl[de]) {
            pairs.push([de, e, d]);
            break;
          }
        }
      }
    }
    expect(pairs.length).toBeGreaterThan(0);
    for (const [a, b, d] of pairs) {
      let green = 0;
      let met = 0;
      const t0 = sig.time;
      for (let t = 0; t < 200; t++) {
        sig.time = t0 + t;
        if (sig.vehicle(a) !== LIGHT.GREEN) continue;
        green++;
        sig.time = t0 + t + d / 9;
        if (sig.vehicle(b) === LIGHT.GREEN) met++;
      }
      sig.time = t0;
      expect(met / green, `${a} -> ${b}, ${d.toFixed(0)} m`).toBeGreaterThan(0.45);
    }
  });

  it('lets people walk round a van that stands on their crossing', () => {
    // a crossing of Nevsky with its people, and a van that stopped across it
    const p = ll(59.93445, 30.33475);
    let e = -1;
    let d0 = Infinity;
    for (let k = 0; k < g.edgeCount; k++) {
      if (!(g.edgeFlags[k] & EDGE.CROSSING) || g.edgeLen[k] < 7) continue;
      const a = g.edgeA[k];
      const d = Math.hypot(g.nodeX[a] - p.x, g.nodeZ[a] - p.z);
      if (d < d0) {
        d0 = d;
        e = k;
      }
    }
    expect(e).toBeGreaterThanOrEqual(0);
    const s = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    g.sample(2 * e, g.edgeLen[e] / 2, 0, s, 1);
    const van = { x: s.x + s.hz * 1.2, y: 0, z: s.z - s.hx * 1.2, bx: s.hz, bz: -s.hx, L: 5, W: 2, v: 0 };
    const st = new Standing();
    st.update(1, [van], null);
    const places = new Places({ city: { id: 'spb', landmarks: [] } });
    const S = { 'pedestrians.density': 1, 'pedestrians.distance': 120, 'pedestrians.max': 800 };
    const crowd = new Crowd(
      {
        city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
        world: {
          nav,
          ground: { waterLevel: -2.6, isLoaded: () => true, heightAt: (x, z) => (places.blockedAt(x, z) === BLOCK.WATER ? -2.6 : 0.15) },
          weather: { temperature: 18, rain: 0, snow: 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } },
          lampLight: { addSource: () => ({ remove() {} }) },
          traffic: { parkedAt: (x, z, pad, out, y, vMax) => st.at(x, z, pad, out, y, vMax) },
        },
        env: { time: 14, dayOfYear: 172, night: 0 },
        settings: { get: (k) => S[k] },
        player: { position: { x: s.x + 30, y: 0.15, z: s.z } },
      },
      places,
    );
    const by = new Set();
    let inside = 0;
    for (let k = 0; k < 30 * 150; k++) {
      nav.signals.time += 1 / 30;
      nav.occupancy.time += 1 / 30;
      crowd.update(1 / 30);
      if (k < 300 || k % 6) continue;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] === MODE.FREE) continue;
        const dx = crowd.x[i] - van.x;
        const dz = crowd.z[i] - van.z;
        const a = Math.abs(dx * van.bx + dz * van.bz);
        const c = Math.abs(dz * van.bx - dx * van.bz);
        if (a < van.L / 2 + 2.5 && c < van.W / 2 + 2.5) by.add(i);
        if (a < van.L / 2 - 0.05 && c < van.W / 2 - 0.05) inside++;
      }
    }
    expect(by.size).toBeGreaterThan(5);
    expect(inside).toBe(0);
  });
});
