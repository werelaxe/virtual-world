import { parkingRows } from '../src/sim/traffic/parked.js';
import { laneLayout } from '../src/world/roads/lanes.js';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildNav } from '../src/sim/nav/build.js';
import { NavGraph, createSample, createConnection, createHit, createLaneHit } from '../src/sim/nav/graph.js';
import { Router, createPath, MinHeap } from '../src/sim/nav/route.js';
import { WalkNet, createWalkStep, createWalkHit, walkLane, wdEdge, wdSide, wdDe } from '../src/sim/nav/walk.js';
import { Occupancy, createLeaderInfo, createBlockInfo } from '../src/sim/nav/occupancy.js';
import { Signals } from '../src/sim/nav/signals.js';
import { Transit } from '../src/sim/nav/transit.js';
import { NavHeights } from '../src/sim/nav/heights.js';
import { NODE, EDGE, DE, LIGHT, WALK, CROSS, MOVER } from '../src/sim/nav/const.js';
import { createNav } from '../src/sim/nav.js';
import { LaneCursor, WalkCursor, EV_JUNCTION, EV_JOINED, EV_HELD } from '../src/sim/nav/cursor.js';
import { Rng } from '../src/core/rng.js';

/* ------------------------------------------------------------------------------------------------ fixture */

const CLASSES = ['primary', 'residential', 'service', 'footway'];

/** Graph of the data format from named nodes `[name, east, north, flags]` and edges `{ a, b, via, ...columns }`. */
function makeGraph(nodes, edges, classes) {
  const g = { nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [] };
  if (classes) g.classes = classes;
  const index = new Map();
  nodes.forEach(([name, e, n, f], i) => {
    index.set(name, i);
    g.nodes.x.push(Math.round(e * 10));
    g.nodes.y.push(Math.round(n * 10));
    g.nodes.f.push(f || 0);
  });
  const cols = new Set();
  for (const ed of edges) for (const k of Object.keys(ed)) if (!['a', 'b', 'via'].includes(k)) cols.add(k);
  for (const c of cols) g.edges[c] = [];
  for (const ed of edges) {
    const a = index.get(ed.a);
    const b = index.get(ed.b);
    g.edges.a.push(a);
    g.edges.b.push(b);
    const via = ed.via || [];
    g.edges.pn.push(via.length);
    let px = g.nodes.x[a];
    let py = g.nodes.y[a];
    for (const [e, n] of via) {
      const x = Math.round(e * 10);
      const y = Math.round(n * 10);
      g.pl.push(x - px, y - py);
      px = x;
      py = y;
    }
    for (const c of cols) {
      let v = ed[c] || 0;
      if (c === 'k') v = classes.indexOf(ed.k);
      else if (c === 'w' || c === 'sl' || c === 'sr' || c === 'wn') v = Math.round(v * 10);
      g.edges[c].push(v);
    }
  }
  return { graph: g, index };
}

const prim = { k: 'primary', n: 1, lf: 2, lb: 2, w: 15, sp: 60, sl: 9.5, sr: 9.5 };
const res = { k: 'residential', n: 2, lf: 1, lb: 1, w: 7, sp: 40, sl: 5.5, sr: 5.5 };
const lane = { k: 'residential', n: 0, lf: 1, lb: 1, w: 6, sp: 40 };
const foot = { k: 'footway', n: 0, lf: 0, lb: 0, w: 3, sp: 0, f: EDGE.WALK };

/*
 *            N ------8------ P          R --12-- R2 (north of R)       B1 ----17 (bridge 7)---- B2
 *            |               |        (P and R lie in a square)        |
 *            2               9                                         18 (wide, parked cars)
 *            |               |                                         |
 *  W ---0--- C --1-- M --11- E ---4--- F                               QN
 *   \        |               |                                         16
 *    10      3               6 (one-way north)                  QW -13- Q -14- QE
 *      \     |               |                                         15
 *        --- S ------5------ T                                         QS (give way)
 *                            7 (private dead end)
 *                            D
 * C has lights, M is a zebra, W and F are BORDER nodes. Edge 10 is a bus lane (PSV).
 */
function makeCity() {
  const streets = makeGraph(
    [
      ['C', 0, 0, NODE.SIGNAL],
      ['W', -200, 0, NODE.BORDER],
      ['M', 100, 0, NODE.CROSSING],
      ['E', 200, 0, 0],
      ['F', 400, 0, NODE.BORDER],
      ['N', 0, 200, 0],
      ['S', 0, -200, 0],
      ['T', 200, -200, 0],
      ['D', 200, -300, 0],
      ['P', 200, 200, 0],
      ['R', 300, 300, 0],
      ['R2', 300, 400, 0],
      ['Q', 1000, 0, 0],
      ['QW', 900, 0, 0],
      ['QE', 1100, 0, 0],
      ['QS', 1000, -100, NODE.GIVE_WAY],
      ['QN', 1000, 100, 0],
      ['B1', 1000, 300, 0],
      ['B2', 1200, 300, 0],
    ],
    [
      { a: 'W', b: 'C', ...prim }, // 0
      { a: 'C', b: 'M', ...prim }, // 1
      { a: 'C', b: 'N', ...res }, // 2
      { a: 'S', b: 'C', ...res }, // 3
      { a: 'E', b: 'F', ...prim }, // 4
      { a: 'S', b: 'T', ...res, via: [[100, -230]] }, // 5: a bend
      { a: 'T', b: 'E', ...res, lb: 0, w: 4 }, // 6: one-way north
      { a: 'T', b: 'D', k: 'service', n: 0, lf: 1, lb: 1, w: 4, sp: 20, f: EDGE.PRIVATE | EDGE.WALK }, // 7
      { a: 'N', b: 'P', ...foot }, // 8
      { a: 'P', b: 'E', ...foot }, // 9
      { a: 'W', b: 'S', k: 'residential', n: 0, lf: 1, lb: 0, w: 5, sp: 40, f: EDGE.PSV | EDGE.PRIVATE }, // 10
      { a: 'M', b: 'E', ...prim }, // 11
      { a: 'R', b: 'R2', ...foot }, // 12
      { a: 'QW', b: 'Q', ...lane }, // 13
      { a: 'Q', b: 'QE', ...lane }, // 14
      { a: 'QS', b: 'Q', ...lane }, // 15
      { a: 'Q', b: 'QN', ...lane }, // 16
      { a: 'B1', b: 'B2', ...lane, br: 7, w: 8 }, // 17
      { a: 'QN', b: 'B1', ...lane, w: 10 }, // 18
    ],
    CLASSES,
  );
  const tram = makeGraph(
    [
      ['a', 0, 0, 0],
      ['b', 100, 0, 0],
      ['c', 200, 50, 0],
    ],
    [
      { a: 'a', b: 'b', f: 1 },
      { a: 'b', b: 'c', f: 0 },
    ],
  );
  const water = makeGraph(
    [
      ['a', 0, -500, NODE.BORDER],
      ['b', 300, -500, 0],
    ],
    [{ a: 'a', b: 'b', k: 'river', n: 0, w: 60, wn: 40 }],
    ['river', 'canal'],
  );
  return {
    format: 1,
    scale: 10,
    bounds: [-200, -300, 1200, 400],
    names: ['', 'Невский проспект', 'Садовая улица', 'Площадь', 'Остановка'],
    streets: streets.graph,
    tram: tram.graph,
    rail: { nodes: { x: [], y: [], f: [] }, edges: { a: [], b: [], pn: [] }, pl: [], stations: [{ n: 3, x: 500, y: 600 }] },
    water: water.graph,
    squares: [{ n: 3, p: [[1500, 1500, 3500, 1500, 3500, 3500, 1500, 3500]] }],
    routes: [
      { id: 11, t: 'bus', ref: '7', n: 'Bus 7', from: 'W', to: 'F', c: '#ff0000', m: 5, runs: [[1, 2, 12, 5]], stops: [[0, 1, 500, 4, 600, -90], [0, 3, 1000, 4, 3000, -90]] },
      { id: 12, t: 'tram', ref: '3', n: 'Tram 3', from: 'a', to: 'c', c: '', m: 0, runs: [[1, 2]], stops: [[0, 1, 300, 4, 1300, 100]] },
      { id: 13, t: 'bus', ref: '7', n: 'Bus 7 back', from: 'F', to: 'W', c: '', m: 5, runs: [[-5, -12, -2, -1]], stops: [] },
    ],
    node: streets.index,
  };
}

// directed edges used below: fwd(e) travels a -> b, back(e) b -> a
const fwd = (e) => e * 2;
const back = (e) => e * 2 + 1;

let json;
let data;
let g;
let node;

beforeAll(() => {
  json = makeCity();
  node = json.node;
  data = buildNav(json);
  g = new NavGraph(data.streets, { names: data.names });
});

/* ------------------------------------------------------------------------------------------------- build */

describe('nav build', () => {
  it('decodes nodes, polylines and columns into world space', () => {
    expect(g.nodeCount).toBe(19);
    expect(g.edgeCount).toBe(19);
    expect(g.nodeX[node.get('N')]).toBe(0);
    expect(g.nodeZ[node.get('N')]).toBe(-200); // north is -Z
    expect(g.nodeZ[node.get('S')]).toBe(200);
    expect(g.edgeLen[0]).toBeCloseTo(200, 5);
    expect(g.edgeLen[5]).toBeCloseTo(2 * Math.hypot(100, 30), 3);
    expect(g.edgeV0[6] - g.edgeV0[5]).toBe(3);
    expect(g.edgeWidth[0]).toBeCloseTo(15, 5);
    expect(g.edgeSpeed[0]).toBeCloseTo(60 / 3.6, 5);
    expect(g.className(0)).toBe('primary');
    expect(g.nameOf(0)).toBe('Невский проспект');
    expect(g.nameOf(8)).toBe('');
    expect(g.edgeBridge[17]).toBe(7);
    expect(g.startNode(back(0))).toBe(node.get('C'));
    expect(g.endNode(back(0))).toBe(node.get('W'));
  });

  it('accepts an empty file', () => {
    const empty = buildNav({ format: 1 });
    const eg = new NavGraph(empty.streets);
    expect(eg.edgeCount).toBe(0);
    expect(eg.nearest(0, 0, 100, createHit())).toBe(-1);
    expect(eg.locate(0, 0, 0, 0, 100, createLaneHit())).toBe(-1);
    const nav = createNav(empty);
    expect(nav.empty).toBe(true);
    expect(nav.signals.count).toBe(0);
    expect(nav.transit.routes.length).toBe(0);
    expect(nav.walk.nearest(0, 0, 50, createWalkHit())).toBe(-1);
    expect(() => buildNav({ format: 2 })).toThrow();
  });

  it('rejects edges that point at missing nodes', () => {
    expect(() => buildNav({ streets: { nodes: { x: [0], y: [0], f: [0] }, edges: { a: [0], b: [3], pn: [0] }, pl: [] } })).toThrow(/missing node/);
  });

  it('lays lanes out for right-hand traffic inside the carriageway', () => {
    const p = createSample();
    // heading east on edge 0: the right-hand side is the south (+Z)
    g.sampleLane(fwd(0), 0, 100, p);
    expect(p.x).toBeCloseTo(-100, 4);
    expect(p.z).toBeCloseTo(1.75, 4);
    expect(p.hx).toBeCloseTo(1, 5);
    g.sampleLane(fwd(0), 1, 100, p);
    expect(p.z).toBeCloseTo(5.25, 4);
    // heading west: the north side, and s counts from C
    g.sampleLane(back(0), 0, 50, p);
    expect(p.x).toBeCloseTo(-50, 4);
    expect(p.z).toBeCloseTo(-1.75, 4);
    expect(p.hx).toBeCloseTo(-1, 5);
    for (let de = 0; de < g.edgeCount * 2; de++) {
      const n = g.lanes(de);
      if (!n) continue;
      const half = g.edgeWidth[de >> 1] / 2 + 1e-4;
      expect(Math.abs(g.laneOffset(de, 0)) - g.laneWidth(de) / 2).toBeLessThanOrEqual(half);
      expect(Math.abs(g.laneOffset(de, n - 1)) + g.laneWidth(de) / 2).toBeLessThanOrEqual(half);
      expect(g.laneWidth(de)).toBeGreaterThan(1.9);
    }
  });

  it('centres a one-way street and gives the other direction no lane', () => {
    expect(g.lanes(fwd(6))).toBe(1);
    expect(g.lanes(back(6))).toBe(0);
    expect(g.laneOffset(fwd(6), 0)).toBeCloseTo(0, 5);
    expect(g.drivable(back(6))).toBe(false);
    expect(g.drivable(fwd(8))).toBe(false); // footway
  });

  it('keeps kerbside parking strips out of the lanes on wide quiet streets', () => {
    // 10 m, one lane each way: a 2 m strip on both sides, 3 m lanes in the middle
    expect(g.edgeParkL[18]).toBeCloseTo(4, 5);
    expect(g.edgeParkR[18]).toBeCloseTo(4, 5);
    expect(g.laneWidth(fwd(18))).toBeCloseTo(3, 5);
    expect(g.laneOffset(fwd(18), 0)).toBeCloseTo(1.5, 5);
    // no parking on avenues, bridges and narrow streets
    expect(g.edgeParkL[0] + g.edgeParkR[0]).toBe(0);
    expect(g.edgeParkL[17] + g.edgeParkR[17]).toBe(0);
    expect(g.edgeParkL[13] + g.edgeParkR[13]).toBe(0);
  });

  it('lays the lanes beside the rows of parked cars the bake decided on', () => {
    const at = (k) => ['N' + k, k * 100, 0, 0];
    const row = (k, o) => ({ a: 'N' + k, b: 'N' + (k + 1), n: k + 1, sp: 40, ...o });
    const h = makeGraph(
      [0, 1, 2, 3, 4, 5].map(at),
      [
        row(0, { k: 'primary', lf: 2, lb: 0, w: 8, pk: 16 | 1 }), // one-way, a row at its right kerb
        row(1, { k: 'primary', lf: 1, lb: 1, w: 10.4, pk: 16 | 1 | 2 }), // a row at both
        row(2, { k: 'residential', lf: 1, lb: 1, w: 10, pk: 16 }), // room enough, but nobody may park
        row(3, { k: 'residential', lf: 1, lb: 1, w: 6, pk: 16 | 8, sl: 5 }), // half on the pavement at the left
        row(4, { k: 'residential', lf: 1, lb: 1, w: 6.5, pk: 16 | 1 | 2 }), // no room after all
      ],
      CLASSES,
    );
    const names = ['', 'a', 'b', 'c', 'd', 'e'];
    const q = new NavGraph(buildNav({ format: 1, names, streets: h.graph }).streets, { names });
    expect([q.edgeParkL[0], q.edgeParkR[0]]).toEqual([0, 3]);
    expect(q.laneWidth(fwd(0))).toBeCloseTo(3, 5);
    expect(q.laneOffset(fwd(0), 0)).toBeCloseTo(-2.5, 5);
    expect(q.laneOffset(fwd(0), 1)).toBeCloseTo(0.5, 5);
    expect(q.edgeParkL[1]).toBeCloseTo(4.2, 5);
    expect(q.edgeParkR[1]).toBeCloseTo(4.2, 5);
    expect(q.laneWidth(fwd(1))).toBeCloseTo(3.2, 5);
    expect(parkingRows(q, 1).map((r) => [r.side, r.half])).toEqual([[-1, false], [1, false]]);
    expect(q.edgeParkL[2] + q.edgeParkR[2]).toBe(0);
    expect(parkingRows(q, 2)).toEqual([]);
    expect(parkingRows(q, 3)).toEqual([{ side: -1, offset: -3.05, forward: false, half: true }]);
    expect(q.edgeParkL[4] + q.edgeParkR[4]).toBe(0);
    // the painted lines come from the same layout
    const lay = laneLayout({ w: 8, ln: 2, ow: 1, pk: 17 }, 3.4);
    expect([-(lay.top - 0.5 * lay.lw), -(lay.top - 1.5 * lay.lw)].map((v) => +v.toFixed(3))).toEqual([-2.5, 0.5]);
  });

  it('marks public, through and bridge-end edges', () => {
    expect(g.deFlags[fwd(0)] & DE.PUBLIC).toBeTruthy();
    expect(g.deFlags[fwd(10)] & DE.DRIVE).toBeTruthy();
    expect(g.deFlags[fwd(10)] & DE.PUBLIC).toBeFalsy(); // bus lane
    expect(g.deFlags[fwd(7)] & DE.PUBLIC).toBeFalsy(); // private
    expect(g.deFlags[fwd(2)] & DE.THROUGH).toBeFalsy(); // leads to the dead end N
    expect(g.deFlags[back(2)] & DE.THROUGH).toBeTruthy();
    expect(g.deFlags[back(0)] & DE.THROUGH).toBeTruthy(); // leaves the city at the BORDER node W
    expect(g.deFlags[fwd(17)] & DE.BRIDGE_START).toBeTruthy();
    expect(g.deFlags[fwd(17)] & DE.BRIDGE_END).toBeTruthy();
    expect(g.deFlags[fwd(18)] & (DE.BRIDGE_START | DE.BRIDGE_END)).toBeFalsy();
  });

  it('reserves the kerb lane of the named avenues for buses', () => {
    const avenue = makeGraph(
      [
        ['A', 0, 0, 0],
        ['B', 200, 0, 0],
        ['C', 400, 0, 0],
      ],
      [
        { a: 'A', b: 'B', k: 'primary', n: 1, lf: 3, lb: 2, w: 19, sp: 60 }, // 3 lanes east, 2 west
        { a: 'B', b: 'C', k: 'primary', n: 2, lf: 3, lb: 3, w: 22, sp: 60 }, // another street
      ],
      CLASSES,
    );
    const file = { format: 1, names: json.names, streets: avenue.graph };
    const plain = new NavGraph(buildNav(file).streets);
    expect(plain.busLane(fwd(0))).toBe(false);
    const ga = new NavGraph(buildNav(file, { busLanes: ['Невский проспект'] }).streets);
    expect(ga.busLane(fwd(0))).toBe(true);
    expect(ga.lanes(fwd(0))).toBe(3);
    expect(ga.carLanes(fwd(0))).toBe(2);
    expect(ga.busLane(back(0))).toBe(false); // two lanes: no room for a bus lane
    expect(ga.carLanes(back(0))).toBe(2);
    expect(ga.busLane(fwd(1)) || ga.busLane(back(1))).toBe(false); // not named
  });

  it('sets the lanes back from the junction by the crossing carriageway and its pavement', () => {
    // the avenue at C: the pavement line of the side street (5.5 m) plus 2.5 m
    expect(g.deTrim[fwd(0)]).toBeCloseTo(8, 4);
    expect(g.laneEnd(fwd(0))).toBeCloseTo(192, 4);
    expect(g.laneStart(fwd(1))).toBeCloseTo(8, 4);
    // the side street at C: the pavement line of the avenue (9.5 m) plus 2.5 m
    expect(g.deTrim[fwd(3)]).toBeCloseTo(12, 4);
    // lights: stop 2 m earlier
    expect(g.stopS(fwd(0))).toBeCloseTo(190, 4);
    // a node where the street simply goes on (the zebra M)
    expect(g.deTrim[fwd(1)]).toBeCloseTo(2.5, 4);
    // dead end: the lane runs to the node
    expect(g.deTrim[fwd(2)]).toBe(0);
    for (let de = 0; de < g.edgeCount * 2; de++) expect(g.laneEnd(de)).toBeGreaterThanOrEqual(g.laneStart(de));
  });

  it('ranks approaches by class and by signs', () => {
    expect(g.deRank[fwd(0)]).toBeGreaterThan(g.deRank[fwd(3)]);
    expect(g.deRank[fwd(15)]).toBe(1); // behind the give-way sign at QS
    expect(g.deFlags[fwd(15)] & DE.YIELD).toBeTruthy();
    expect(g.deRank[fwd(13)]).toBe(g.deRank[back(16)]);
    expect(g.deRank[back(6)]).toBe(0); // not drivable
  });

  it('sorts the legs of a node clockwise from north', () => {
    const c = node.get('C');
    expect(g.degree(c)).toBe(4);
    expect([g.out(c, 0), g.out(c, 1), g.out(c, 2), g.out(c, 3)]).toEqual([fwd(2), fwd(1), back(3), back(0)]);
    expect(g.legIndex(fwd(1))).toBe(1);
  });
});

/* ---------------------------------------------------------------------------------------------- geometry */

describe('nav geometry', () => {
  it('keeps offset lines and headings continuous round a bend', () => {
    const a = createSample();
    const b = createSample();
    const bend = g.edgeLen[5] / 2;
    for (const off of [-3, 0, 2.5]) {
      g.sample(fwd(5), bend - 0.01, off, a, 0);
      g.sample(fwd(5), bend + 0.01, off, b, 0);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.05);
      expect(a.hx * b.hx + a.hz * b.hz).toBeGreaterThan(0.999);
    }
    // the line stays exactly `offset` to the right of the centre line
    g.sample(fwd(5), 30, 2.5, a, 0);
    g.sample(fwd(5), 30, 0, b, 0);
    expect((a.x - b.x) * -b.hz + (a.z - b.z) * b.hx).toBeCloseTo(2.5, 3);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(2.6);
    expect(Math.hypot(a.hx, a.hz)).toBeCloseTo(1, 5);
    // the two directions describe the same line
    g.sample(fwd(5), 40, 1, a, 0);
    g.sample(back(5), g.edgeLen[5] - 40, -1, b, 0);
    expect(a.x).toBeCloseTo(b.x, 3);
    expect(a.z).toBeCloseTo(b.z, 3);
    expect(a.hx).toBeCloseTo(-b.hx, 4);
  });

  it('writes polylines in the direction of travel', () => {
    const out = new Float32Array(3 * 64);
    expect(g.polyline(fwd(5), 0, out, 0)).toBe(3);
    expect(out[0]).toBeCloseTo(0, 4);
    expect(out[3]).toBeCloseTo(100, 4);
    expect(out[5]).toBeCloseTo(230, 4);
    expect(g.polyline(back(5), 0, out, 0)).toBe(3);
    expect(out[0]).toBeCloseTo(200, 4);
    const n = g.polyline(fwd(0), 1.75, out, 0, 25);
    expect(n).toBe(g.polylineSize(fwd(0), 25));
    expect(n).toBe(9);
    expect(out[2]).toBeCloseTo(1.75, 4);
    // never writes more than fits
    expect(g.polyline(fwd(0), 0, new Float32Array(6), 0, 10)).toBe(2);
  });

  it('takes heights from the provider: roadway, pavement, bridge deck', () => {
    const heights = new NavHeights({ curb: 0.15 });
    heights.ground = { heightAt: (x, z, y) => (Math.abs(z) > 7.5 ? 0.15 : 0) };
    heights.addBridges([{ id: 7, ax: [1000, 300, 1200, 300], L: 200, rise: 3, ramp: 0.25 }]);
    expect(heights.hasBridge(7)).toBe(true);
    expect(heights.version).toBe(1);
    const h = new NavGraph(data.streets, { heights });
    const p = createSample();
    expect(h.sampleLane(fwd(0), 1, 100, p).y).toBe(0);
    expect(h.sample(fwd(0), 100, 9.5, p, 2).y).toBeCloseTo(0.15, 5);
    // the bridge: kerb height plus the rise in the middle, the 15 cm step blended out at the abutments
    expect(h.sample(fwd(17), 100, 0, p).y).toBeCloseTo(3.15, 4);
    expect(p.slope).toBeCloseTo(0, 4);
    expect(h.sample(fwd(17), 0, 0, p).y).toBeCloseTo(0, 4);
    expect(h.sample(fwd(17), 200, 0, p).y).toBeCloseTo(0, 4);
    expect(h.sample(fwd(17), 25, 0, p).slope).toBeGreaterThan(0.02);
    expect(h.sample(back(17), 25, 0, p).slope).toBeGreaterThan(0.02);
    expect(h.sample(fwd(17), 175, 0, p).slope).toBeLessThan(-0.02);
    expect(h.sample(fwd(17), 100, 0, p, 2).y).toBeCloseTo(3.15, 4);
    // a bridge that is not known yet is flat at kerb height
    const flat = new NavHeights({ curb: 0.15 });
    expect(flat.road(1100, -300, 7)).toBeCloseTo(0.15, 6);
    // beside the low end of a bridge ramp (a deck 0.4 m up) the road and the pavement stay on the ground;
    // a walking line over the water stays at kerb height
    const odd = new NavHeights({ curb: 0.15 });
    odd.ground = { heightAt: (x, z, y) => (x > 0 ? (y >= 0.4 ? 0.4 : x > 50 ? 0.15 : 0) : -3.6) };
    expect(odd.road(10, 0, 0)).toBe(0);
    expect(odd.walk(60, 0, 0)).toBeCloseTo(0.15, 6);
    expect(odd.road(-10, 0, 0)).toBe(0);
    expect(odd.walk(-10, 0, 0)).toBeCloseTo(0.15, 6);
    // heights rise monotonically up the ramp
    let prev = -1;
    for (let s = 0; s <= 50; s += 2) {
      const y = h.sample(fwd(17), s, 0, p).y;
      expect(y).toBeGreaterThanOrEqual(prev - 1e-6);
      prev = y;
    }
  });

  it('connects lanes across a junction with a smooth curve', () => {
    const conn = createConnection();
    const p = createSample();
    const q = createSample();
    // S -> C heading north, then right into the avenue heading east
    const deIn = fwd(3);
    const deOut = fwd(1);
    expect(g.turn(deIn, deOut)).toBeCloseTo(Math.PI / 2, 3);
    expect(g.turn(deIn, back(0))).toBeCloseTo(-Math.PI / 2, 3);
    expect(Math.abs(g.turn(deIn, back(3)))).toBeCloseTo(Math.PI, 3);
    expect(g.laneInto(deIn, 0, deOut)).toBe(1); // right turn: the kerb lane
    expect(g.laneInto(deIn, 0, back(0))).toBe(0); // left turn: the inside lane
    expect(g.lanesToward(fwd(0), back(3))).toBe(0b10); // right from the kerb lane
    expect(g.lanesToward(fwd(0), fwd(2))).toBe(0b01); // left from the inside lane
    expect(g.lanesToward(fwd(0), fwd(1))).toBe(0b11);
    g.connectLanes(deIn, 0, deOut, 1, conn);
    expect(conn.node).toBe(node.get('C'));
    expect(conn.sIn).toBeCloseTo(g.laneEnd(deIn), 5);
    expect(conn.sOut).toBeCloseTo(g.laneStart(deOut), 5);
    expect(conn.turn).toBeCloseTo(Math.PI / 2, 2);
    // it starts and ends exactly on the two lanes, heading along them
    g.sampleLane(deIn, 0, conn.sIn, p);
    g.sampleConnection(conn, 0, q);
    expect(q.x).toBeCloseTo(p.x, 4);
    expect(q.z).toBeCloseTo(p.z, 4);
    expect(q.hx * p.hx + q.hz * p.hz).toBeGreaterThan(0.9999);
    g.sampleLane(deOut, 1, conn.sOut, p);
    g.sampleConnection(conn, conn.length, q);
    expect(q.x).toBeCloseTo(p.x, 4);
    expect(q.z).toBeCloseTo(p.z, 4);
    expect(q.hx * p.hx + q.hz * p.hz).toBeGreaterThan(0.9999);
    // an arc: longer than the chord, shorter than the two legs of the corner, with a drivable radius
    const chord = Math.hypot(conn.p[6] - conn.p[0], conn.p[7] - conn.p[1]);
    expect(conn.length).toBeGreaterThan(chord);
    expect(conn.length).toBeLessThan(chord * Math.SQRT2);
    expect(conn.radius).toBeGreaterThan(4);
    // equal steps along it are equal steps in space, and the heading turns steadily to the right
    let last = null;
    let lastHeading = 0;
    for (let i = 0; i <= 10; i++) {
      g.sampleConnection(conn, (conn.length * i) / 10, q);
      if (last) {
        const d = Math.hypot(q.x - last.x, q.z - last.z);
        expect(d).toBeGreaterThan((conn.length / 10) * 0.9);
        expect(d).toBeLessThan((conn.length / 10) * 1.05);
        const cross = last.hx * q.hz - last.hz * q.hx;
        expect(cross).toBeGreaterThan(-1e-6);
        lastHeading += Math.asin(Math.max(-1, Math.min(1, cross)));
      }
      last = { x: q.x, z: q.z, hx: q.hx, hz: q.hz };
    }
    expect(lastHeading).toBeCloseTo(Math.PI / 2, 1);
    // straight on: a straight line
    g.connectLanes(fwd(0), 1, fwd(1), 1, conn);
    expect(conn.length).toBeCloseTo(g.deTrim[fwd(0)] + g.laneStart(fwd(1)), 3);
    expect(conn.radius).toBe(Infinity);
    expect(Math.abs(conn.turn)).toBeLessThan(1e-3);
  });

  it('finds edges and lanes near a point', () => {
    const hit = createHit();
    expect(g.nearest(-100, 3, 20, hit)).toBe(0);
    expect(hit.s).toBeCloseTo(100, 4);
    expect(hit.dist).toBeCloseTo(3, 4);
    expect(hit.side).toBeCloseTo(3, 4); // south of an eastbound line = right
    expect(g.nearest(-100, 60, 20, hit)).toBe(-1);
    expect(g.nearest(100, -199, 5, hit, 1)).toBe(-1); // only the footway 8 is near, and it is not drivable
    expect(g.nearest(100, -199, 5, hit, 2)).toBe(8);
    const out = new Int32Array(16);
    const n = g.edgesInRadius(0, 0, 10, out);
    expect(Array.from(out.subarray(0, n)).sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    expect(g.edgesInRadius(0, 0, 10, new Int32Array(2))).toBe(2);
    expect(g.edgesInRadius(100, -200, 30, out, 1)).toBe(0);
    const lh = createLaneHit();
    // 5 m south of the centre line, heading east: the kerb lane of the eastbound carriageway
    expect(g.locate(-100, 5, 1, 0, 3, lh)).toBe(fwd(0));
    expect(lh.lane).toBe(1);
    expect(lh.s).toBeCloseTo(100, 4);
    expect(lh.dist).toBeCloseTo(0.25, 4);
    // heading west at the same place: nothing within 3 m, the westbound lanes are across the road
    expect(g.locate(-100, 5, -1, 0, 3, lh)).toBe(-1);
    expect(g.locate(-100, -2, -1, 0, 3, lh)).toBe(back(0));
    expect(lh.s).toBeCloseTo(100, 4);
    expect(lh.lane).toBe(0);
    // without a heading: whatever lane is nearest
    expect(g.locate(-100, -5, 0, 0, 3, lh)).toBe(back(0));
    expect(lh.lane).toBe(1);
    // the bus lane is not for ordinary traffic
    const mid = { x: -100, z: 100 };
    expect(g.locate(mid.x, mid.z, 0, 0, 3, lh)).toBe(fwd(10));
    expect(g.locate(mid.x, mid.z, 0, 0, 3, lh, true)).toBe(-1);
  });

  it('lists where traffic enters from beyond the border', () => {
    expect(Array.from(g.borderNodes).sort((a, b) => a - b)).toEqual([node.get('W'), node.get('F')].sort((a, b) => a - b));
    const out = new Int32Array(8);
    // W: the avenue westwards, and the bus lane (not for ordinary traffic)
    let n = g.borderEntries(-200, 0, 10, out);
    expect(Array.from(out.subarray(0, n))).toEqual([fwd(0)]);
    n = g.borderEntries(-200, 0, 10, out, DE.DRIVE);
    expect(Array.from(out.subarray(0, n)).sort((a, b) => a - b)).toEqual([fwd(0), fwd(10)]);
    // both border nodes; F enters on edge 4 against its direction
    n = g.borderEntries(100, 0, 400, out);
    expect(Array.from(out.subarray(0, n)).sort((a, b) => a - b)).toEqual([fwd(0), back(4)]);
    expect(g.borderEntries(100, 0, 50, out)).toBe(0);
    expect(g.borderEntries(100, 0, 400, new Int32Array(1))).toBe(1);
  });
});

/* ---------------------------------------------------------------------------------------------- priority */

describe('nav priority', () => {
  // the plain crossroads Q: 13 arrives from the west, 14 leaves east, 15 arrives from the south, 16 leaves north
  const fromW = fwd(13);
  const fromE = back(14);
  const fromS = fwd(15);
  const fromN = back(16);
  const toE = fwd(14);
  const toW = back(13);
  const toN = fwd(16);
  const toS = back(15);

  it('knows which moves cross or merge', () => {
    expect(g.conflicts(fromW, toE, fromN, toS)).toBe(true); // crossing straight lines
    expect(g.conflicts(fromW, toE, fromE, toW)).toBe(false); // opposite directions pass each other
    expect(g.conflicts(fromW, toN, fromE, toW)).toBe(true); // a left turn across oncoming traffic
    expect(g.conflicts(fromW, toS, fromE, toW)).toBe(false); // a right turn stays on its side
    expect(g.conflicts(fromW, toS, fromE, toS)).toBe(true); // merging into the same exit
    expect(g.conflicts(fromW, toE, fromW, toN)).toBe(false); // same approach: they follow each other
    expect(g.conflicts(fromW, toS, fromN, toW)).toBe(false); // two right turns
    expect(g.conflicts(fromW, toN, fromE, toS)).toBe(false); // two opposing left turns pass in front of each other
    expect(g.conflicts(fromW, toE, fromS, toW)).toBe(true);
    expect(g.conflicts(fromW, toE, fwd(0), fwd(1))).toBe(false); // another junction
  });

  it('gives way to the right among equals, to oncoming traffic when turning left, and to signs', () => {
    // heading south, the car from the west is on my right
    expect(g.yields(fromN, toS, fromW, toE)).toBe(true);
    expect(g.yields(fromW, toE, fromN, toS)).toBe(false);
    // left turn against oncoming traffic
    expect(g.yields(fromW, toN, fromE, toW)).toBe(true);
    expect(g.yields(fromE, toW, fromW, toN)).toBe(false);
    // the give-way sign on the southern approach beats "the right goes first"
    expect(g.yields(fromS, toN, fromW, toE)).toBe(true);
    expect(g.yields(fromW, toE, fromS, toN)).toBe(false);
    expect(g.yields(fromS, toN, fromE, toW)).toBe(true);
    // the side street gives way to the avenue (at E: 6 arrives from the south, 11 from the west)
    expect(g.yields(fwd(6), fwd(4), fwd(11), fwd(4))).toBe(true);
    expect(g.yields(fwd(11), fwd(4), fwd(6), fwd(4))).toBe(false);
    // never both
    for (const [a, ao, b, bo] of [
      [fromW, toE, fromN, toS],
      [fromW, toN, fromE, toW],
      [fromW, toS, fromE, toS],
      [fromN, toE, fromS, toE],
    ]) {
      expect(g.yields(a, ao, b, bo)).not.toBe(g.yields(b, bo, a, ao));
    }
  });
});

/* ----------------------------------------------------------------------------------------------- routing */

describe('nav routing', () => {
  const continuous = (path) => {
    for (let i = 0; i + 1 < path.count; i++) {
      expect(g.endNode(path.des[i])).toBe(g.startNode(path.des[i + 1]));
      expect(g.drivable(path.des[i + 1])).toBe(true);
    }
  };

  it('keeps a heap in order', () => {
    const h = new MinHeap(2);
    const rng = new Rng(5);
    for (let i = 0; i < 200; i++) h.push(rng.next() * 100, i);
    let last = -1;
    while (h.n > 0) {
      h.pop();
      expect(h.key).toBeGreaterThanOrEqual(last);
      last = h.key;
    }
  });

  it('finds the direct route along the avenue', () => {
    const r = new Router(g, new Signals(g));
    const path = createPath(2);
    expect(r.route(fwd(0), fwd(4), path)).toBe(true);
    expect(Array.from(path.des.subarray(0, path.count))).toEqual([fwd(0), fwd(1), fwd(11), fwd(4)]);
    expect(path.length).toBeCloseTo(600, 3);
    expect(path.cost).toBeGreaterThan(400 / (60 / 3.6));
    continuous(path);
    // the same edge: a path of one
    expect(r.route(fwd(0), fwd(0), path)).toBe(true);
    expect(path.count).toBe(1);
    expect(r.route(-1, fwd(0), path)).toBe(false);
  });

  it('respects one-way streets and drives to a private destination', () => {
    const r = new Router(g, null);
    const path = createPath();
    // from F to the private yard D: not down the one-way street 6, but round by C and S
    expect(r.route(back(4), fwd(7), path)).toBe(true);
    expect(Array.from(path.des.subarray(0, path.count))).toEqual([back(4), back(11), back(1), back(3), fwd(5), fwd(7)]);
    continuous(path);
    // no way into a street against its direction
    expect(r.route(fwd(0), back(6), path)).toBe(false);
    // and back out of the yard: a U-turn at the dead end, then north up the one-way street
    expect(r.route(fwd(7), fwd(4), path)).toBe(true);
    expect(Array.from(path.des.subarray(0, path.count))).toEqual([fwd(7), back(7), fwd(6), fwd(4)]);
  });

  it('turns round at a junction when nothing else leads back, and gives up at once on islands', () => {
    //   X === Y (an island)        D --> A === B --> C (border)
    //                                          \--> E (border)
    const m = makeGraph(
      [
        ['A', 0, 0, 0],
        ['B', 100, 0, 0],
        ['C', 200, 0, NODE.BORDER],
        ['E', 100, -100, NODE.BORDER],
        ['D', -100, 0, NODE.BORDER],
        ['X', 0, 500, 0],
        ['Y', 100, 500, 0],
      ],
      [
        { a: 'A', b: 'B', ...lane }, // 0
        { a: 'B', b: 'C', ...lane, lb: 0 }, // 1 one-way out
        { a: 'B', b: 'E', ...lane, lb: 0 }, // 2 one-way out
        { a: 'D', b: 'A', ...lane, lb: 0 }, // 3 one-way in from the border
        { a: 'X', b: 'Y', ...lane }, // 4 island
      ],
      CLASSES,
    );
    const mg = new NavGraph(buildNav({ format: 1, names: json.names, streets: m.graph }).streets);
    const r = new Router(mg, null);
    const path = createPath();
    // from A eastwards back to A: only a U-turn at the junction B leads back
    expect(r.route(fwd(0), back(0), path)).toBe(true);
    expect(Array.from(path.des.subarray(0, path.count))).toEqual([fwd(0), back(0)]);
    expect(path.cost).toBeGreaterThanOrEqual(45);
    expect(r.route(fwd(0), back(0), path, { uturn: false })).toBe(false);
    // the island and the entry from the border cannot be reached: answered without a search
    expect(r.reachable(fwd(0), fwd(4))).toBe(false);
    expect(r.route(fwd(0), fwd(4), path)).toBe(false);
    expect(r.expanded).toBe(0);
    expect(r.reachable(fwd(0), fwd(3))).toBe(false);
    expect(r.route(fwd(0), fwd(3), path)).toBe(false);
    expect(r.expanded).toBe(0);
    expect(r.reachable(fwd(3), fwd(2))).toBe(true);
    // trams never turn round on their track
    const tr = new Router(new NavGraph(buildNav({ format: 1, names: json.names, tram: m.graph }).tram), null);
    expect(tr.uturnCost).toBe(Infinity);
  });

  it('keeps cars out of bus lanes', () => {
    const r = new Router(g, null);
    const path = createPath();
    expect(r.route(back(0), fwd(5), path)).toBe(false); // from W only the bus lane leads on
    expect(r.route(back(0), fwd(5), path, { psv: true })).toBe(true);
    expect(Array.from(path.des.subarray(0, path.count))).toEqual([back(0), fwd(10), fwd(5)]);
    // through traffic does not take the private yard even when it is a way round
    expect(r.route(fwd(5), fwd(6), path)).toBe(true);
    expect(path.count).toBe(2);
  });

  it('lets ambient traffic go straight on big roads, avoid dead ends and leave at the border', () => {
    const r = new Router(g, null);
    const rng = new Rng(11);
    expect(r.nextRandom(back(0), 0.5)).toBe(-1); // W is a BORDER node
    expect(r.nextRandom(fwd(2), 0.5)).toBe(back(2)); // dead end: turn round
    const count = new Map();
    for (let i = 0; i < 2000; i++) {
      const o = r.nextRandom(fwd(0), rng.next());
      count.set(o, (count.get(o) || 0) + 1);
    }
    expect(count.has(fwd(2))).toBe(false); // the cul-de-sac to N
    expect(count.has(back(0))).toBe(false); // no U-turn
    expect(count.get(fwd(1))).toBeGreaterThan(count.get(back(3)) * 3); // straight on along the avenue
    expect(count.get(back(3))).toBeGreaterThan(0);
    // at T: the private yard is never entered
    for (let i = 0; i < 50; i++) expect(r.nextRandom(fwd(5), rng.next())).toBe(fwd(6));
    // near the rim of the simulated area the turn back in wins
    let inward = 0;
    for (let i = 0; i < 500; i++) if (r.nextRandom(fwd(0), rng.next(), { cx: 0, cz: 400, radius: 300 }) === back(3)) inward++;
    expect(inward).toBeGreaterThan(300);
    // buses may take the bus lane where there is nothing else... and a circulating walk never gets stuck
    let de = fwd(0);
    for (let i = 0; i < 300; i++) {
      const next = r.nextRandom(de, rng.next(), { cx: 100, cz: 100, radius: 250 });
      if (next < 0) {
        expect(g.isBorder(g.endNode(de))).toBe(true);
        de = fwd(0);
        continue;
      }
      expect(g.endNode(de)).toBe(g.startNode(next));
      expect(g.deFlags[next] & DE.PUBLIC).toBeTruthy();
      de = next;
    }
  });
});

/* --------------------------------------------------------------------------------------------- occupancy */

describe('nav occupancy', () => {
  it('finds the leader on the lane and through the junction', () => {
    const occ = new Occupancy(g, null, 4);
    const lead = createLeaderInfo();
    const a = occ.add(MOVER.CAR, 4.4);
    const b = occ.add(MOVER.CAR, 4.4);
    const c = occ.add(MOVER.BUS, 12);
    occ.update(a, fwd(0), 0, 100, 10);
    occ.update(b, fwd(0), 0, 50, 12);
    occ.update(c, fwd(0), 1, 70, 8);
    expect(occ.count).toBe(3);
    expect(occ.leader(fwd(0), 0, 50, b, lead)).toBe(true);
    expect(lead.id).toBe(a);
    expect(lead.gap).toBeCloseTo(100 - 4.4 - 50, 4);
    expect(lead.speed).toBe(10);
    expect(lead.kind).toBe(MOVER.CAR);
    expect(occ.leader(fwd(0), 1, 50, b, lead)).toBe(true);
    expect(lead.id).toBe(c);
    expect(occ.leader(fwd(0), -1, 50, b, lead)).toBe(true);
    expect(lead.id).toBe(c); // nearest in any lane
    expect(occ.leader(fwd(0), 0, 100, a, lead)).toBe(false);
    expect(lead.id).toBe(-1);
    // a mover that changes lanes is in both
    occ.update(c, fwd(0), 1, 70, 8, 0);
    expect(occ.leader(fwd(0), 0, 50, b, lead)).toBe(true);
    expect(lead.id).toBe(c);
    occ.update(c, fwd(0), 1, 70, 8);
    // a tram blocks every lane
    const t = occ.add(MOVER.TRAM, 15);
    occ.update(t, fwd(0), -1, 90, 5);
    expect(occ.leader(fwd(0), 0, 50, b, lead)).toBe(true);
    expect(lead.id).toBe(t);
    expect(lead.gap).toBeCloseTo(90 - 15 - 50, 4);
    occ.remove(t);
    expect(occ.count).toBe(3);
    // beyond the end of the edge: the car on the next edge
    const conn = createConnection();
    g.connectLanes(fwd(0), 0, fwd(1), 0, conn);
    occ.update(a, fwd(1), 0, 20, 10);
    occ.update(b, fwd(0), 0, 185, 10);
    expect(occ.leaderAhead(b, fwd(1), 0, conn.length, 100, lead)).toBe(true);
    expect(lead.id).toBe(a);
    const rest = g.laneEnd(fwd(0)) - 185;
    expect(lead.gap).toBeCloseTo(rest + conn.length + (20 - g.laneStart(fwd(1))) - 4.4, 1);
    expect(occ.leaderAhead(b, fwd(1), 0, conn.length, 10, lead)).toBe(false);
    expect(occ.leaderAhead(b, fwd(1), 1, conn.length, 100, lead)).toBe(false);
    // ids are reused, lists stay consistent after many updates
    occ.remove(a);
    occ.remove(b);
    occ.remove(c);
    expect(occ.count).toBe(0);
    const ids = [];
    for (let i = 0; i < 40; i++) ids.push(occ.add(MOVER.CAR, 4));
    expect(new Set(ids).size).toBe(40);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 40; i++) occ.update(ids[i], (i * 7 + k * 3) % (g.edgeCount * 2), 0, i, 1);
    let seen = 0;
    for (let de = 0; de < g.edgeCount * 2; de++) occ.forEachOn(de, () => seen++);
    expect(seen).toBe(40);
    for (const id of ids) occ.remove(id);
    for (let de = 0; de < g.edgeCount * 2; de++) occ.forEachOn(de, () => seen++);
    expect(seen).toBe(40);
  });

  it('keeps the tail of a mover visible on the edge it is leaving', () => {
    const occ = new Occupancy(g, null);
    const lead = createLeaderInfo();
    const conn = createConnection();
    g.connectLanes(fwd(0), 0, fwd(1), 0, conn);
    const a = occ.add(MOVER.BUS, 12);
    const f = occ.add(MOVER.CAR, 4.4);
    const end = g.laneEnd(fwd(0));
    occ.update(a, fwd(0), 0, end, 8);
    occ.update(f, fwd(0), 0, 170, 8);
    // the bus enters the junction: it registers on the outgoing edge, then moves 1 m along the connection
    const s0 = g.laneStart(fwd(1)) - conn.length;
    occ.update(a, fwd(1), 0, s0, 8);
    occ.update(a, fwd(1), 0, s0 + 1, 8);
    expect(occ.from[a]).toBe(fwd(0));
    expect(occ.leader(fwd(0), 0, 170, f, lead)).toBe(true);
    expect(lead.id).toBe(a);
    expect(lead.gap).toBeCloseTo(end + 1 - 12 - 170, 3);
    // the follower also finds it when it looks through the junction
    expect(occ.leaderAhead(f, fwd(1), 0, conn.length, 100, lead)).toBe(true);
    expect(lead.id).toBe(a);
    // once the rear is clear of the old edge the tail is gone
    occ.update(a, fwd(1), 0, s0 + 12 + g.deTrim[fwd(0)] + 2, 8);
    expect(occ.tailDe[a]).toBe(-1);
    expect(occ.leader(fwd(0), 0, 170, f, lead)).toBe(false);
    occ.leave(a);
    expect(occ.de[a]).toBe(-1);
    expect(occ.leader(fwd(1), 0, -50, f, lead)).toBe(false);
  });

  it('puts things that do not follow the graph on the nearest lane', () => {
    const occ = new Occupancy(g, null);
    const lead = createLeaderInfo();
    const tram = occ.add(MOVER.TRAM, 15);
    expect(occ.updateAt(tram, -100, 2, 1, 0, 6, true)).toBe(fwd(0));
    expect(occ.lane[tram]).toBe(-1);
    expect(occ.leader(fwd(0), 1, 50, -1, lead)).toBe(true);
    expect(lead.gap).toBeCloseTo(100 - 15 - 50, 3);
    expect(occ.updateAt(tram, -100, 80, 1, 0, 6, true)).toBe(-1); // off the road
    expect(occ.leader(fwd(0), 1, 50, -1, lead)).toBe(false);
  });

  it('decides who enters an unsignalled junction', () => {
    const occ = new Occupancy(g, null);
    const block = createBlockInfo();
    const fromW = fwd(13);
    const fromN = back(16);
    const toE = fwd(14);
    const toS = back(15);
    const x = occ.add(MOVER.CAR, 4.4); // comes from the north
    const y = occ.add(MOVER.CAR, 4.4); // comes from the west: on x's right
    occ.update(x, fromN, 0, g.laneEnd(fromN) - 10, 8);
    occ.update(y, fromW, 0, g.laneEnd(fromW) - 10, 8);
    occ.setNext(x, toS);
    occ.setNext(y, toE);
    expect(occ.junctionBlocked(x, fromN, toS, 1.2, block)).toBe(true);
    expect(block.id).toBe(y);
    expect(block.reason).toBe(2);
    expect(occ.junctionBlocked(y, fromW, toE, 1.2, block)).toBe(false);
    // y is far away: x goes
    occ.update(y, fromW, 0, 5, 8);
    expect(occ.junctionBlocked(x, fromN, toS, 1.2)).toBe(false);
    // y is inside the junction on a crossing path
    occ.update(y, fromW, 0, g.laneEnd(fromW), 8);
    occ.update(y, toE, 0, g.laneStart(toE) - 4, 8);
    expect(occ.junctionBlocked(x, fromN, toS, 0.5, block)).toBe(true);
    expect(block.reason).toBe(1);
    // ... and has left it
    occ.update(y, toE, 0, g.laneStart(toE) + 4.4 + 0.5, 8);
    expect(occ.junctionBlocked(x, fromN, toS, 0.5, block)).toBe(false);
    // two cars that would wait for each other for ever: the one that stood longer goes
    occ.time = 100;
    const z = occ.add(MOVER.CAR, 4.4);
    occ.update(z, fromW, 0, g.laneEnd(fromW), 0);
    occ.update(x, fromN, 0, g.laneEnd(fromN), 0);
    occ.still[x] = 80; // x has waited 20 s, z only 5 s
    occ.still[z] = 95;
    occ.setNext(z, toE);
    expect(occ.stillFor(x)).toBe(20);
    expect(occ.junctionBlocked(x, fromN, toS, 0.5, block)).toBe(false);
  });

  it('obeys the lights when it looks for traffic with the right of way', () => {
    const sig = new Signals(g);
    const occ = new Occupancy(g, sig);
    const fromW = fwd(0);
    const fromS = fwd(3);
    const a = occ.add(MOVER.CAR, 4.4);
    const b = occ.add(MOVER.CAR, 4.4);
    occ.update(a, fromW, 0, g.laneEnd(fromW) - 8, 10);
    occ.update(b, fromS, 0, g.laneEnd(fromS) - 8, 10);
    occ.setNext(a, fwd(1));
    occ.setNext(b, fwd(2));
    // find a moment when the avenue is green: the side street has red, the avenue is not blocked by it
    let t = 0;
    while (sig.vehicle(fromW, t) !== LIGHT.GREEN) t += 1;
    sig.time = t;
    expect(sig.vehicle(fromS)).toBe(LIGHT.RED);
    expect(occ.junctionBlocked(a, fromW, fwd(1), 1)).toBe(false);
    // a left turn on green waits for oncoming traffic that goes straight
    const c = occ.add(MOVER.CAR, 4.4);
    occ.update(c, back(1), 0, g.laneEnd(back(1)) - 8, 10);
    occ.setNext(c, back(0));
    expect(occ.junctionBlocked(a, fromW, fwd(2), 1)).toBe(true);
    expect(occ.junctionBlocked(c, back(1), back(0), 1)).toBe(false);
  });

  it('counts pedestrians on crossings and tells them when the road is clear', () => {
    const occ = new Occupancy(g, null);
    const key = fwd(1); // the carriageway that arrives at the zebra M from C
    expect(occ.pedsCrossing(key)).toBe(0);
    occ.crossEnter(key);
    occ.crossEnter(key);
    expect(occ.pedsCrossing(key)).toBe(2);
    expect(occ.pedsCrossing(fwd(0), fwd(1))).toBe(0); // other crossings
    expect(occ.pedsCrossing(back(11), back(1))).toBe(2); // a vehicle leaving M towards C drives over it
    occ.crossLeave(key);
    occ.crossLeave(key);
    occ.crossLeave(key);
    expect(occ.pedsCrossing(key)).toBe(0);
    occ.crossWait(key, 1);
    expect(occ.pedsWaiting(key)).toBe(1);
    occ.crossWait(key, -1);
    occ.crossWait(key, -1);
    expect(occ.pedsWaiting(key)).toBe(0);
    occ.crossEnter(-1); // no crossing: ignored
    expect(occ.crossingClear(key, 5)).toBe(true);
    const car = occ.add(MOVER.CAR, 4.4);
    occ.update(car, key, 0, g.laneEnd(key) - 30, 12); // 2.5 s away
    expect(occ.crossingClear(key, 5)).toBe(false);
    expect(occ.crossingClear(key, 1.5)).toBe(true);
    occ.update(car, key, 0, g.laneEnd(key) - 1, 0); // it has stopped at the line
    expect(occ.crossingClear(key, 5)).toBe(true);
    // a car coming the other way crosses the same zebra after the node
    occ.update(car, back(11), 0, g.laneEnd(back(11)) - 20, 10);
    occ.setNext(car, back(1));
    expect(occ.crossingClear(key, 5)).toBe(false);
  });
});

/* ----------------------------------------------------------------------------------------------- signals */

describe('nav signals', () => {
  it('builds one controller with two phases for the crossroads', () => {
    const s = data.streets.signals;
    expect(s.count).toBe(1);
    expect(s.phases[0]).toBe(2);
    expect(s.cycle[0]).toBe(100); // an avenue
    expect(s.deGroup[fwd(0)]).toBe(0);
    expect(s.deGroup[back(1)]).toBe(0);
    expect(s.deGroup[fwd(3)]).toBe(1);
    expect(s.deGroup[back(2)]).toBe(1);
    expect(s.deGroup[fwd(1)]).toBe(255); // leaves the junction
    expect(s.phGreen[0]).toBeGreaterThan(s.phGreen[1]); // the avenue gets the longer green
    expect(s.phGreen[1]).toBeGreaterThanOrEqual(15);
    expect(s.phGreen[0] + s.phGreen[1] + 2 * 5).toBeCloseTo(100, 3);
  });

  it('never shows green to conflicting approaches, and walks people only against red', () => {
    const sig = new Signals(g);
    const ew = [fwd(0), back(1)];
    const ns = [fwd(3), back(2)];
    const seen = new Set();
    let greenEw = 0;
    let greenNs = 0;
    let walkAcrossAvenue = 0;
    for (let t = 0; t < 300; t += 0.25) {
      const a = sig.vehicle(ew[0], t);
      const b = sig.vehicle(ns[0], t);
      expect(sig.vehicle(ew[1], t)).toBe(a);
      expect(sig.vehicle(ns[1], t)).toBe(b);
      seen.add(a);
      // one of the two streets always has plain red
      expect(a === LIGHT.RED || b === LIGHT.RED).toBe(true);
      if (a === LIGHT.GREEN) greenEw++;
      if (b === LIGHT.GREEN) greenNs++;
      // pedestrians cross the avenue (key = an approach along it) only while it has red
      const w = sig.pedestrian(ew[0], t);
      if (w === WALK.GO || w === WALK.FLASH) {
        expect(a).toBe(LIGHT.RED);
        walkAcrossAvenue++;
      }
      const w2 = sig.pedestrian(ns[0], t);
      if (w2 === WALK.GO || w2 === WALK.FLASH) expect(b).toBe(LIGHT.RED);
      // countdowns agree with the states
      expect(sig.greenLeft(ew[0], t) > 0).toBe(a === LIGHT.GREEN);
      expect(sig.untilGreen(ew[0], t) === 0).toBe(a === LIGHT.GREEN);
      expect(sig.walkLeft(ew[0], t) > 0).toBe(w === WALK.GO || w === WALK.FLASH);
    }
    expect(seen).toEqual(new Set([LIGHT.GREEN, LIGHT.AMBER, LIGHT.RED, LIGHT.RED_AMBER]));
    expect(greenEw).toBeGreaterThan(greenNs);
    expect(walkAcrossAvenue).toBeGreaterThan(3 * 4 * 10); // at least 10 s per cycle
    // the plan repeats with its cycle
    for (let t = 0; t < 100; t += 7) expect(sig.vehicle(ew[0], t)).toBe(sig.vehicle(ew[0], t + 100));
    // amber follows green, red-amber precedes it
    let t = 0;
    while (sig.vehicle(ew[0], t) !== LIGHT.GREEN) t += 0.25;
    while (sig.vehicle(ew[0], t) === LIGHT.GREEN) t += 0.25;
    expect(sig.vehicle(ew[0], t)).toBe(LIGHT.AMBER);
    expect(sig.vehicle(ew[0], t + 3.25)).toBe(LIGHT.RED);
    const u = sig.untilGreen(ew[0], t);
    expect(sig.vehicle(ew[0], t + u - 0.5)).toBe(LIGHT.RED_AMBER);
    expect(sig.vehicle(ew[0], t + u + 0.1)).toBe(LIGHT.GREEN);
    // defaults to its own clock
    sig.time = t;
    expect(sig.vehicle(ew[0])).toBe(LIGHT.AMBER);
    // no lights elsewhere
    expect(sig.vehicle(fwd(13))).toBe(LIGHT.NONE);
    expect(sig.pedestrian(fwd(1))).toBe(WALK.NONE);
    expect(sig.pedestrian(-1)).toBe(WALK.NONE);
    expect(sig.greenLeft(fwd(13))).toBe(Infinity);
    expect(sig.controls(fwd(0))).toBe(true);
    expect(sig.controls(fwd(1))).toBe(false);
    expect(sig.controller(fwd(0))).toBe(0);
  });

  it('binds a light head to the approach it controls', () => {
    const sig = new Signals(g);
    // a head at the right-hand kerb of the eastbound approach, traffic heading 90 degrees
    expect(sig.approachAt(-9, 8, 90)).toBe(fwd(0));
    expect(sig.approachAt(9, -8, 270)).toBe(back(1));
    expect(sig.approachAt(4, 13, 0)).toBe(fwd(3));
    expect(sig.approachAt(-4, -13, 180)).toBe(back(2));
    expect(sig.approachAt(1000, 0, 90)).toBe(-1);
    // a pedestrian head on a crossing over the avenue (road bearing 90)
    expect([fwd(0), back(1)]).toContain(sig.crossingAt(6, 8, 90));
    expect([fwd(3), back(2)]).toContain(sig.crossingAt(6, 8, 0));
    expect(sig.crossingAt(1000, 0, 90)).toBe(-1);
  });
});

/* ------------------------------------------------------------------------------------------------- walk */

describe('nav walk', () => {
  let walk;
  beforeAll(() => {
    walk = new WalkNet(g, data.squares);
  });

  it('encodes walk lanes', () => {
    const wd = walkLane(7, 2, 1);
    expect(wdEdge(wd)).toBe(7);
    expect(wdSide(wd)).toBe(2);
    expect(wd & 1).toBe(1);
    expect(wdDe(wd)).toBe(back(7));
    expect(wdDe(wd ^ 1)).toBe(fwd(7));
  });

  it('knows where people walk', () => {
    expect(walk.walkable(0, 0)).toBe(false); // nobody walks down the middle of the avenue
    expect(walk.walkable(0, 1)).toBe(true);
    expect(walk.walkable(8, 0)).toBe(true); // footway
    expect(walk.walkable(8, 1)).toBe(false);
    expect(walk.walkable(7, 0)).toBe(true); // a yard lane shared with cars
    expect(walk.walkable(13, 1)).toBe(false);
    // the left pavement of the eastbound avenue is its north side
    expect(walk.offset(walkLane(0, 1, 0))).toBeCloseTo(-9.5, 5);
    expect(walk.offset(walkLane(0, 1, 1))).toBeCloseTo(9.5, 5);
    const p = createSample();
    walk.sample(walkLane(0, 1, 0), 50, 0, p, 0);
    expect(p.x).toBeCloseTo(-150, 4);
    expect(p.z).toBeCloseTo(-9.5, 4);
    walk.sample(walkLane(0, 1, 1), 50, 0.6, p, 0); // walking west, keeping right = further north
    expect(p.x).toBeCloseTo(-50, 4);
    expect(p.z).toBeCloseTo(-10.1, 4);
    expect(p.hx).toBeCloseTo(-1, 5);
    expect(walk.halfWidth(walkLane(0, 1, 0))).toBeCloseTo(2, 5);
    expect(walk.length(walkLane(5, 2, 0))).toBeCloseTo(g.edgeLen[5], 5);
    const hit = createWalkHit();
    expect(walk.nearest(-100, -9, 5, hit)).toBe(walkLane(0, 1, 0));
    expect(hit.s).toBeCloseTo(100, 4);
    expect(hit.dist).toBeCloseTo(0.5, 4);
    expect(hit.lateral).toBeCloseTo(0.5, 4); // towards the road = right of the eastbound line
    expect(walk.nearest(100, -199, 5, hit)).toBe(walkLane(8, 0, 0));
    expect(walk.nearest(-100, 0, 3, hit)).toBe(-1); // the middle of the avenue
  });

  it('walks round a corner without leaving the pavement', () => {
    const step = createWalkStep();
    // north pavement of the avenue, eastwards to C, then north along the west pavement of street 2
    walk.step(walkLane(0, 1, 0), walkLane(2, 1, 0), step);
    expect(step.allowed).toBe(true);
    expect(step.cross).toBe(CROSS.NONE);
    expect(step.key).toBe(-1);
    expect(step.cost).toBe(0);
    expect(step.sEnd).toBeCloseTo(200 - 5.5, 3);
    expect(step.sStart).toBeCloseTo(9.5, 3);
    expect(step.x0).toBeCloseTo(-5.5, 3);
    expect(step.z0).toBeCloseTo(-9.5, 3);
    expect(step.length).toBeLessThan(0.01);
  });

  it('crosses at lights, at zebras, and only in need across an avenue', () => {
    const step = createWalkStep();
    const sig = new Signals(g);
    // straight on along the north pavement of the avenue, across the side street 2 at the lights of C
    walk.step(walkLane(0, 1, 0), walkLane(1, 1, 0), step);
    expect(step.allowed).toBe(true);
    expect(step.cross).toBe(CROSS.SIGNAL);
    expect(step.key).toBe(back(2));
    expect(step.width).toBeCloseTo(7, 4);
    expect(sig.pedestrian(step.key, 0)).not.toBe(WALK.NONE);
    // the segment spans the carriageway: from the west kerb to the east kerb of the side street
    expect(step.x0).toBeLessThanOrEqual(-3.5);
    expect(step.x1).toBeGreaterThanOrEqual(3.5);
    expect(step.z0).toBeCloseTo(-9.5, 3);
    expect(step.z1).toBeCloseTo(-9.5, 3);
    expect(step.length).toBeGreaterThanOrEqual(7);
    expect(step.length).toBeLessThan(12);
    expect(step.sEnd).toBeCloseTo(200 + step.x0, 3);
    expect(step.sStart).toBeCloseTo(step.x1, 3);
    // across the avenue at the zebra M
    walk.step(walkLane(1, 1, 0), walkLane(11, 2, 0), step);
    expect(step.allowed).toBe(true);
    expect(step.cross).toBe(CROSS.ZEBRA);
    expect([fwd(1), back(11)]).toContain(step.key);
    expect(step.width).toBeCloseTo(15, 4);
    expect(step.z0).toBeCloseTo(-9.5, 3);
    expect(step.z1).toBeCloseTo(9.5, 3);
    expect(step.cost).toBeLessThan(20);
    // across the avenue at E, where there is no crossing: possible, but nobody chooses it
    walk.step(walkLane(11, 1, 0), walkLane(4, 2, 0), step);
    expect(step.cross).toBe(CROSS.FREE);
    expect(step.cost).toBeGreaterThanOrEqual(400);
    const out = new Int32Array(16);
    const kinds = new Uint8Array(16);
    const n = walk.options(walkLane(11, 1, 0), out, null, 100, kinds);
    const list = Array.from(out.subarray(0, n));
    expect(list).toContain(walkLane(4, 1, 0)); // straight on along the north pavement
    expect(list).toContain(walkLane(9, 0, 1)); // the footpath to P
    expect(list).not.toContain(walkLane(4, 2, 0));
    expect(list).not.toContain(walkLane(11, 1, 1)); // turning back is not an option
    expect(kinds[list.indexOf(walkLane(4, 1, 0))]).toBe(CROSS.NONE);
  });

  it('routes on foot along pavements, across crossings and straight over squares', () => {
    const path = createPath();
    // from the north pavement of the avenue to the footpath R - R2 beyond the square
    expect(walk.route(walkLane(0, 1, 0), walkLane(12, 0, 0), path)).toBe(true);
    const lanes = Array.from(path.des.subarray(0, path.count));
    expect(lanes[0]).toBe(walkLane(0, 1, 0));
    expect(wdEdge(lanes[lanes.length - 1])).toBe(12);
    expect(lanes.map(wdEdge)).toEqual([0, 2, 8, 12]);
    expect(Array.from(path.via.subarray(0, path.count))).toEqual([0, 0, 0, 1]); // P -> R across the square
    for (let i = 0; i + 1 < path.count; i++) {
      if (path.via[i + 1]) continue;
      expect(walk.endNode(lanes[i])).toBe(walk.startNode(lanes[i + 1]));
    }
    // to the south side of the avenue: the zebra at M beats everything else
    expect(walk.route(walkLane(0, 1, 0), walkLane(11, 2, 0), path)).toBe(true);
    const step = createWalkStep();
    let zebra = 0;
    let free = 0;
    for (let i = 0; i + 1 < path.count; i++) {
      walk.step(path.des[i], path.des[i + 1], step);
      expect(step.allowed).toBe(true);
      if (step.cross === CROSS.ZEBRA) zebra++;
      if (step.cross === CROSS.FREE && step.cost >= 400) free++;
    }
    expect(free).toBe(0);
    expect(zebra + path.count).toBeGreaterThan(2);
    expect(walk.route(walkLane(0, 1, 0), walkLane(0, 1, 1), path)).toBe(true);
    expect(path.count).toBe(1);
    // nothing leads to the island around Q (no pavements there): known without a search
    expect(walk.connected(walkLane(0, 1, 0), walkLane(13, 1, 0))).toBe(false);
    expect(walk.route(walkLane(0, 1, 0), walkLane(13, 1, 0), path)).toBe(false);
    expect(walk.expanded).toBe(0);
    // the footpath beyond the square is joined to the rest through the square
    expect(walk.connected(walkLane(0, 1, 0), walkLane(12, 0, 1))).toBe(true);
  });

  it('wanders: keeps to the street, turns back at dead ends, rarely enters yards', () => {
    const rng = new Rng(3);
    expect(walk.nextRandom(walkLane(12, 0, 0), 0.3)).toBe(walkLane(12, 0, 1)); // R2 is a dead end
    const count = new Map();
    for (let i = 0; i < 1000; i++) {
      const wd = walk.nextRandom(walkLane(0, 1, 0), rng.next());
      count.set(wd, (count.get(wd) || 0) + 1);
    }
    // mostly straight on over the side street (at the lights), often round the corner
    for (const wd of count.keys()) expect([0, 1, 2, 3]).toContain(wdEdge(wd));
    const straight = count.get(walkLane(1, 1, 0));
    const corner = count.get(walkLane(2, 1, 0));
    expect(straight).toBeGreaterThan(400);
    expect(corner).toBeGreaterThan(100);
    expect(straight).toBeGreaterThan(corner);
    for (const [wd, c] of count) if (wd !== walkLane(1, 1, 0)) expect(c).toBeLessThanOrEqual(corner);
    let de = walkLane(3, 2, 0);
    for (let i = 0; i < 300; i++) {
      const next = walk.nextRandom(de, rng.next(), { cx: 0, cz: 0, radius: 300 });
      expect(next).toBeGreaterThanOrEqual(0);
      expect(walk.walkable(wdEdge(next), wdSide(next))).toBe(true);
      if (next !== (de ^ 1)) expect(walk.endNode(de)).toBe(walk.startNode(next));
      de = next;
    }
  });

  it('knows the squares', () => {
    expect(walk.squares.length).toBe(1);
    expect(walk.squares[0].name).toBe('Площадь');
    expect(walk.squares[0].area).toBeCloseTo(200 * 200, 0);
    expect(Array.from(walk.squares[0].gates).sort()).toEqual([node.get('P'), node.get('R')].sort());
    expect(walk.squareAt(250, -250)).toBe(0);
    expect(walk.squareAt(0, 0)).toBe(-1);
    const rng = new Rng(9);
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 20; i++) {
      expect(walk.randomPoint(0, () => rng.next(), p)).toBe(true);
      expect(walk.inSquare(0, p.x, p.z)).toBe(true);
    }
  });
});

/* ---------------------------------------------------------------------------------------------- transit */


/* ------------------------------------------------------------------------------------------------ cursor */

describe('nav cursor', () => {
  /** Drive a cursor in small steps and check that it never jumps or snaps round. */
  function drive(cur, metres, step = 0.25) {
    const p = createSample();
    const q = createSample();
    cur.sample(p);
    const events = [];
    let maxJump = 0;
    let maxTurn = 0;
    for (let m = 0; m < metres; m += step) {
      const ev = cur.advance(step);
      if (ev) events.push(ev);
      cur.sample(q);
      maxJump = Math.max(maxJump, Math.hypot(q.x - p.x, q.z - p.z));
      maxTurn = Math.max(maxTurn, Math.acos(Math.max(-1, Math.min(1, p.hx * q.hx + p.hz * q.hz))));
      Object.assign(p, q);
      if (ev === EV_HELD) break;
    }
    return { events, maxJump, maxTurn, p };
  }

  it('drives along a lane and straight through a junction without a jump', () => {
    const cur = new LaneCursor(g).place(fwd(0), 1, 150);
    expect(cur.setNext(fwd(1))).toBe(true);
    const r = drive(cur, 120);
    expect(r.events).toEqual([EV_JUNCTION, EV_JOINED]);
    expect(cur.de).toBe(fwd(1));
    expect(cur.lane).toBe(1);
    expect(r.maxJump).toBeLessThan(0.25 + 1e-3);
    expect(r.maxTurn).toBeLessThan(0.05);
    expect(cur.s).toBeCloseTo(g.laneStart(fwd(1)) + 120 - (g.laneEnd(fwd(0)) - 150) - cur.conn.length, 3);
  });

  it('turns left on an arc and waits at the end of a lane when no way is chosen', () => {
    const cur = new LaneCursor(g).place(fwd(13), 0, 60);
    cur.setNext(fwd(16)); // left turn at Q
    const r = drive(cur, 80);
    expect(r.events).toEqual([EV_JUNCTION, EV_JOINED]);
    expect(cur.de).toBe(fwd(16));
    expect(r.maxJump).toBeLessThan(0.25 * 1.05); // the arc-length table of the curve is good to a few per cent
    expect(r.maxTurn).toBeLessThan(0.12); // about 90 degrees spread over the curve, never a snap
    expect(r.p.hz).toBeLessThan(-0.99); // heading north
    // no next edge: it stops at the end of the lane and says so
    const held = new LaneCursor(g).place(fwd(13), 0, 80);
    const h = drive(held, 50);
    expect(h.events[h.events.length - 1]).toBe(EV_HELD);
    expect(held.toEnd()).toBeCloseTo(0, 6);
    expect(held.s).toBeCloseTo(g.laneEnd(fwd(13)), 6);
    // choosing now lets it go on
    held.setNext(fwd(14));
    expect(drive(held, 30).events).toEqual([EV_JUNCTION, EV_JOINED]);
  });

  it('changes lanes with a lateral shift that runs out', () => {
    const cur = new LaneCursor(g).place(fwd(0), 1, 20);
    const before = cur.sample(createSample());
    cur.changeLane(0, 20);
    const at = cur.sample(createSample());
    expect(Math.hypot(at.x - before.x, at.z - before.z)).toBeLessThan(1e-4); // no sideways jump
    expect(cur.fromLane).toBe(1);
    const r = drive(cur, 30);
    expect(r.maxJump).toBeLessThan(0.3);
    expect(cur.shift).toBe(0);
    expect(cur.fromLane).toBe(-1);
    const p = cur.sample(createSample());
    expect(p.z).toBeCloseTo(g.laneOffset(fwd(0), 0), 4); // eastbound: right of travel is +z
  });

  it('walks round a corner and across a zebra keeping right, without a jump', () => {
    const wn = new WalkNet(g, data.squares);
    const cur = new WalkCursor(wn).place(walkLane(0, 1, 0), 150, 0.6);
    const p0 = cur.sample(createSample());
    expect(p0.z).toBeCloseTo(-9.5 + 0.6, 4); // eastwards, right of the walking line is south (+z)
    expect(cur.setNext(walkLane(2, 1, 0))).toBe(true); // north up the side street
    expect(cur.step.cross).toBe(CROSS.NONE);
    let r = drive(cur, 70);
    expect(r.events).toEqual([EV_JUNCTION, EV_JOINED]);
    expect(cur.wd).toBe(walkLane(2, 1, 0));
    expect(r.maxJump).toBeLessThan(0.25 * 1.05);
    expect(r.maxTurn).toBeLessThan(0.3);
    expect(r.p.x).toBeCloseTo(-5.5 + 0.6, 3); // northwards, right of the line is east
    // along the avenue to the zebra at M and over it to the south side
    cur.place(walkLane(1, 1, 0), 60, 0.6);
    expect(cur.setNext(walkLane(11, 2, 0))).toBe(true);
    expect(cur.step.cross).toBe(CROSS.ZEBRA);
    expect(cur.toEnd()).toBeGreaterThan(30);
    r = drive(cur, 80);
    expect(r.events).toEqual([EV_JUNCTION, EV_JOINED]);
    expect(r.maxJump).toBeLessThan(0.25 * 1.05);
    expect(r.p.z).toBeGreaterThan(9); // on the south pavement
    // a step that is not allowed is refused
    const lone = new WalkCursor(wn).place(walkLane(0, 1, 0), 10, 0.6);
    expect(lone.setNext(walkLane(13, 1, 0))).toBe(false);
    expect(lone.next).toBe(-1);
  });

  it('follows a walk route round corners and straight over a square', () => {
    const wn = new WalkNet(g, data.squares);
    const path = createPath();
    expect(wn.route(walkLane(0, 1, 0), walkLane(12, 0, 0), path)).toBe(true);
    const cur = new WalkCursor(wn).place(path.des[0], 100, 0.5);
    let k = 0;
    let vias = 0;
    cur.ahead = (c) => {
      if (k + 1 < path.count && c.setNext(path.des[k + 1], path.via[k + 1])) {
        k++;
        vias += c.via;
      }
    };
    const r = drive(cur, 2000);
    expect(k).toBe(path.count - 1);
    expect(vias).toBe(1);
    expect(cur.wd).toBe(path.des[path.count - 1]);
    expect(r.events[r.events.length - 1]).toBe(EV_HELD); // at the end of the last lane
    expect(r.maxJump).toBeLessThan(0.25 * 1.02);
    expect(r.p.y).toBeCloseTo(0.15, 2);
  });

  it('keeps its true speed on the inner and outer lanes of a bend', () => {
    // one primary street, 50 m east and then 50 m south: a right-hand bend
    const bent = makeGraph([['A', 0, 0, NODE.BORDER], ['B', 50, -50, NODE.BORDER]], [{ a: 'A', b: 'B', via: [[50, 0]], ...prim, sl: 0, sr: 0 }], CLASSES);
    const bg = new NavGraph(buildNav({ format: 1, scale: 10, streets: bent.graph }).streets);
    expect(bg.edgeLen[0]).toBeCloseTo(100, 3);
    // mitred offset lines: the right (inner) lane is |off| shorter on each leg, the lanes of the other way longer
    const off = bg.laneOffset(0, 1);
    expect(off).toBeGreaterThan(1);
    expect(bg.stretch(0, 20, 0)).toBe(1);
    expect(bg.stretch(0, 20, off)).toBeCloseTo((50 - off) / 50, 4);
    expect(bg.stretch(0, 70, -off)).toBeCloseTo((50 + off) / 50, 4);
    expect(bg.stretch(1, 20, off)).toBeCloseTo((50 + off) / 50, 4); // the other way the right lane is outside
    for (const [de, lane] of [[0, 1], [1, 1]]) {
      const cur = new LaneCursor(bg).place(de, lane, bg.laneStart(de));
      const p = cur.sample(createSample());
      const q = createSample();
      let travelled = 0;
      let steps = 0;
      let maxJump = 0;
      for (let ev = 0; ev !== EV_HELD; steps++) {
        ev = cur.advance(0.1);
        cur.sample(q);
        const j = Math.hypot(q.x - p.x, q.z - p.z);
        travelled += j;
        if (ev !== EV_HELD) maxJump = Math.max(maxJump, j);
        Object.assign(p, q);
      }
      // every step of 0.1 m moved the car 0.1 m (less on the cut corner of the mitre), and the whole
      // way is the length of its own lane line
      expect(maxJump).toBeLessThan(0.1 + 1e-4);
      const o = bg.laneOffset(de, lane) * (de === 0 ? 1 : -1);
      expect(travelled).toBeCloseTo(bg.laneEnd(de) - bg.laneStart(de) - 2 * o, 0);
      expect(steps * 0.1).toBeCloseTo(travelled, 0);
    }
  });

  it('reports itself to the occupancy register through the junction', () => {
    const occ = new Occupancy(g, null);
    const id = occ.add(MOVER.CAR, 4.5);
    const other = occ.add(MOVER.CAR, 4.5);
    const cur = new LaneCursor(g).place(fwd(13), 0, 80);
    cur.setNext(fwd(14));
    cur.report(occ, id, 10);
    expect(occ.de[id]).toBe(fwd(13));
    expect(occ.next[id]).toBe(fwd(14));
    // a car standing just beyond the junction is seen through it
    occ.update(other, fwd(14), 0, g.laneStart(fwd(14)) + 10, 0);
    const lead = createLeaderInfo();
    expect(cur.leader(occ, id, 80, lead)).toBe(true);
    expect(lead.id).toBe(other);
    while (!cur.onConn) cur.advance(0.5);
    cur.report(occ, id, 10);
    expect(occ.de[id]).toBe(fwd(14));
    expect(occ.s[id]).toBeLessThan(g.laneStart(fwd(14)));
    expect(cur.leader(occ, id, 80, lead)).toBe(true);
    expect(lead.id).toBe(other);
    while (cur.onConn) cur.advance(0.5);
    cur.report(occ, id, 10);
    expect(occ.de[id]).toBe(fwd(14));
    expect(occ.s[id]).toBeGreaterThanOrEqual(g.laneStart(fwd(14)));
  });
});

describe('nav transit', () => {
  it('follows routes through their runs and finds stops', () => {
    const tram = new NavGraph(data.tram, { names: data.names });
    const t = new Transit(data.transit, { streets: g, tram }, data.names);
    expect(t.routes.length).toBe(3);
    const bus = t.routes[0];
    expect(bus.type).toBe('bus');
    expect(bus.ref).toBe('7');
    expect(bus.color).toBe('#ff0000');
    expect(bus.master).toBe(5);
    expect(t.graphOf(bus)).toBe(g);
    expect(bus.runs.length).toBe(1);
    expect(Array.from(bus.runs[0].des)).toEqual([fwd(0), fwd(1), fwd(11), fwd(4)]);
    expect(bus.length).toBeCloseTo(600, 3);
    expect(Array.from(bus.runs[0].cum)).toEqual([0, 200, 300, 400, 600]);
    // the run is continuous
    for (const r of t.routes) {
      const graph = t.graphOf(r);
      for (const run of r.runs) for (let i = 0; i + 1 < run.des.length; i++) expect(graph.endNode(run.des[i])).toBe(graph.startNode(run.des[i + 1]));
    }
    const pos = { index: 0, de: -1, s: 0 };
    t.locate(bus, 0, 250, pos);
    expect(pos.index).toBe(1);
    expect(pos.de).toBe(fwd(1));
    expect(pos.s).toBeCloseTo(50, 4);
    expect(t.locate(bus, 0, 1e9, pos).index).toBe(3);
    expect(pos.s).toBeCloseTo(200, 4);
    expect(t.locate(bus, 3, 0, pos).de).toBe(-1);
    const p = createSample();
    t.sample(bus, 0, 250, 1.75, p, 0);
    expect(p.x).toBeCloseTo(50, 4);
    expect(p.z).toBeCloseTo(1.75, 4);
    // stops
    expect(t.stopCount).toBe(3);
    expect(bus.stopCount).toBe(2);
    expect(t.stopAlong[bus.stop0]).toBeCloseTo(250, 4);
    expect(t.stopX[bus.stop0]).toBeCloseTo(50, 4);
    expect(t.stopZ[bus.stop0]).toBeCloseTo(0, 4);
    expect(t.stopPX[bus.stop0]).toBeCloseTo(60, 4);
    expect(t.stopPZ[bus.stop0]).toBeCloseTo(9, 4); // the platform is on the right-hand (south) side
    expect(t.stopNameOf(bus.stop0)).toBe('Остановка');
    expect(t.nextStop(bus, 0, 0)).toBe(bus.stop0);
    expect(t.nextStop(bus, 0, 260)).toBe(bus.stop0 + 1);
    expect(t.nextStop(bus, 0, 550)).toBe(-1);
    const out = new Int32Array(8);
    expect(t.stopsNear(60, 9, 5, out)).toBe(1);
    expect(out[0]).toBe(bus.stop0);
    expect(t.stopsNear(0, 500, 5, out)).toBe(0);
    // which routes pass an edge, and in which direction
    expect(t.routeCountOnEdge('streets', 1)).toBe(2);
    const n = t.routesOnEdge('streets', 1, out);
    expect(Array.from(out.subarray(0, n)).sort()).toEqual([0 * 2 + 0, 2 * 2 + 1]);
    expect(t.routeCountOnEdge('streets', 3)).toBe(0);
    // the tram runs on its own graph
    const tr = t.routes[1];
    expect(tr.graph).toBe('tram');
    expect(t.graphOf(tr)).toBe(tram);
    expect(tr.length).toBeCloseTo(100 + Math.hypot(100, 50), 3);
    expect(t.routeCountOnEdge('tram', 0)).toBe(1);
    expect(t.stopAlong[tr.stop0]).toBeCloseTo(130, 3);
    // tram tracks: a one-way track has no lane back
    expect(tram.lanes(0)).toBe(1);
    expect(tram.lanes(1)).toBe(0);
    expect(tram.lanes(3)).toBe(1);
    expect(tram.laneOffset(0, 0)).toBe(0);
  });

  it('offers the whole runtime through createNav', () => {
    const nav = createNav(data, { curb: 0.15, waterLevel: -2.6 });
    expect(nav.empty).toBe(false);
    expect(nav.streets.edgeCount).toBe(19);
    expect(nav.water.edgeCount).toBe(1);
    expect(nav.stations).toEqual([{ name: 'Площадь', x: 50, z: -60 }]);
    expect(nav.bounds).toEqual({ minE: -200, minN: -300, maxE: 1200, maxN: 400 });
    const p = nav.createSample();
    // boats keep to the right of the fairway, on the water
    nav.water.sampleLane(0, 0, 100, p);
    expect(p.z).toBeCloseTo(500 + 8, 4);
    expect(p.y).toBeCloseTo(-2.6, 5);
    nav.water.sampleLane(1, 0, 100, p);
    expect(p.z).toBeCloseTo(500 - 8, 4);
    expect(nav.waterRouter.nextRandom(1, 0.5)).toBe(-1); // the river leaves the city at a BORDER node
    expect(nav.waterRouter.nextRandom(0, 0.5)).toBe(1); // dead end: turn round
    expect(nav.LIGHT.GREEN).toBe(LIGHT.GREEN);
    expect(nav.LIGHT_NAMES[LIGHT.RED]).toBe('red');
    expect(nav.WALK_NAMES[WALK.GO]).toBe('walk');
    const path = nav.createPath();
    expect(nav.router.route(fwd(0), fwd(4), path)).toBe(true);
    expect(nav.walk.squares).toBe(nav.squares);
    expect(nav.occupancy.graph).toBe(nav.streets);
    expect(nav.tramOccupancy.graph).toBe(nav.tram);
  });
});
