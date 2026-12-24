/**
 * The navigation runtime on the baked file of Saint Petersburg (`public/data/spb/nav.vwz`). Skipped when the
 * file is not there. The synthetic tests are in nav.test.js.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { DE, EDGE, LIGHT, WALK, CROSS } from '../src/sim/nav/const.js';
import { wdEdge, walkLane } from '../src/sim/nav/walk.js';
import { Rng } from '../src/core/rng.js';
import { LaneCursor, WalkCursor, EV_HELD } from '../src/sim/nav/cursor.js';

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const have = existsSync(FILE);

describe.skipIf(!have)('nav on the real city', () => {
  let nav;
  let g;

  beforeAll(() => {
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
    g = nav.streets;
  }, 240000);

  it('decodes every edge of every graph', { timeout: 60000 }, () => {
    expect(nav.empty).toBe(false);
    for (const graph of [nav.streets, nav.tram, nav.rail, nav.water]) {
      expect(graph.edgeCount).toBeGreaterThan(100);
      const p = nav.createSample();
      for (let e = 0; e < graph.edgeCount; e++) {
        const len = graph.edgeLen[e];
        expect(len > 0 && Number.isFinite(len)).toBe(true);
        const v0 = graph.edgeV0[e];
        const v1 = graph.edgeV0[e + 1];
        if (v1 - v0 < 2) throw new Error(`${graph.kind} edge ${e} has fewer than two vertices`);
        if (graph.vx[v0] !== graph.nodeX[graph.edgeA[e]] || graph.vz[v1 - 1] !== graph.nodeZ[graph.edgeB[e]]) {
          throw new Error(`${graph.kind} edge ${e} does not run from node to node`);
        }
        for (let v = v0 + 1; v < v1; v++) if (!(graph.vs[v] > graph.vs[v - 1])) throw new Error(`${graph.kind} edge ${e}: distances not increasing`);
        if (Math.abs(graph.vs[v1 - 1] - len) > 1e-3) throw new Error(`${graph.kind} edge ${e}: length mismatch`);
        if (e % 7 === 0) {
          for (const s of [0, len * 0.5, len]) {
            graph.sample(e * 2 + (e & 1), s, 1.5, p, 0);
            if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(Math.hypot(p.hx, p.hz) - 1) > 1e-3) {
              throw new Error(`${graph.kind} edge ${e}: bad sample at ${s}`);
            }
          }
        }
      }
    }
  });

  it('keeps every lane inside its carriageway and clear of the parking strips', () => {
    let lanes = 0;
    let slips = 0;
    for (let de = 0; de < g.edgeCount * 2; de++) {
      const n = g.deLanes[de];
      if (!n) continue;
      lanes += n;
      const e = de >> 1;
      const half = g.edgeWidth[e] / 2;
      const inner = g.laneOffset(de, 0) - g.deLaneW[de] / 2;
      const outer = g.laneOffset(de, n - 1) + g.deLaneW[de] / 2;
      // offsets are to the right of travel; the kerb on this side is at +half
      if (outer > half + 0.01 || inner < -half - 0.01) {
        // (but for the first metres of a slip road that is drawn from the axis of its avenue: in line with the outer
        // lane, on the asphalt of the avenue; `alignForks`)
        if (g.edgeLen[e] > 14 || ++slips > g.forksAligned) throw new Error(`lanes of ${de} leave the carriageway`);
      }
      const park = de & 1 ? g.edgeParkL[e] : g.edgeParkR[e];
      if (park > 0 && outer > park - 1 + 0.01) throw new Error(`lanes of ${de} overlap the parked cars`);
      if (g.laneEnd(de) < g.laneStart(de) - 1e-3) throw new Error(`junction areas of ${de} overlap`);
      // the two directions never share a lane
      if (g.deLanes[de ^ 1] && inner < -(g.laneOffset(de ^ 1, 0) - g.deLaneW[de] / 2) - 0.01) throw new Error(`directions of edge ${e} overlap`);
    }
    expect(lanes).toBeGreaterThan(150000);
    expect(slips).toBeLessThan(10);
  });

  it('has continuous transit routes with their stops on them', () => {
    const t = nav.transit;
    expect(t.routes.length).toBeGreaterThan(200);
    expect(t.routes.some((r) => r.type === 'tram')).toBe(true);
    let stops = 0;
    for (const r of t.routes) {
      const graph = t.graphOf(r);
      expect(r.runs.length).toBeGreaterThan(0);
      for (const run of r.runs) {
        for (let i = 0; i + 1 < run.des.length; i++) {
          if (graph.endNode(run.des[i]) !== graph.startNode(run.des[i + 1])) throw new Error(`route ${r.ref} (${r.id}) breaks at ${i}`);
        }
        expect(run.cum[run.des.length]).toBeCloseTo(run.length, 1);
      }
      for (let k = r.stop0; k < r.stop0 + r.stopCount; k++) {
        stops++;
        const run = r.runs[t.stopRun[k]];
        expect(t.stopAlong[k]).toBeGreaterThanOrEqual(0);
        expect(t.stopAlong[k]).toBeLessThanOrEqual(run.length + 0.01);
        // the vehicle stands within reach of the place where its passengers wait
        expect(Math.hypot(t.stopX[k] - t.stopPX[k], t.stopZ[k] - t.stopPZ[k])).toBeLessThan(60);
      }
    }
    expect(stops).toBe(t.stopCount);
    expect(stops).toBeGreaterThan(3000);
  });

  it('never gives green to conflicting approaches', () => {
    const sig = nav.signals;
    const d = sig.data;
    expect(sig.count).toBeGreaterThan(500);
    const byCtl = Array.from({ length: d.count }, () => []);
    for (let de = 0; de < g.edgeCount * 2; de++) if (d.deGroup[de] !== 255) byCtl[d.deCtl[de]].push(de);
    const bearing = (de) => Math.atan2(-g.deDirX[de ^ 1], g.deDirZ[de ^ 1]);
    const apart = (a, b) => {
      const x = Math.abs(a - b) % Math.PI;
      return x > Math.PI / 2 ? Math.PI - x : x;
    };
    // the way straight on through the links inside the junction: [in, out, in, out ...]
    const way = (de) => {
      const w = [];
      for (let k = 0, e = de; k < 8; k++) {
        const o = nav.occupancy._straight(e);
        if (o < 0) break;
        w.push(e, o);
        if (!sig.inner(o)) break;
        e = o;
      }
      return w;
    };
    const slip = new Set();
    let slips = 0;
    let driveways = 0;
    for (let c = 0; c < d.count; c++) {
      const list = byCtl[c];
      const cyc = d.cycle[c];
      // the plan: every phase is at least 15 s of green and the phases fill the cycle without overlapping
      let t = 0;
      for (let k = 0; k < d.phases[c]; k++) {
        const i = d.phase0[c] + k;
        expect(d.phStart[i]).toBeCloseTo(t, 3);
        expect(d.phGreen[i]).toBeGreaterThanOrEqual(15 - 1e-3);
        t += d.phGreen[i] + 5;
      }
      expect(t).toBeLessThanOrEqual(cyc + 1e-3);
      if (d.phases[c] > 1) expect(t).toBeCloseTo(cyc, 2);
      else expect(cyc - t).toBeGreaterThanOrEqual(18 + 5 - 1e-3); // the pedestrian phase
      // approaches that share a phase do not cross each other on their way straight on, at no node of the junction,
      // and run parallel (or are a slip road that would cross the parallel street further in)
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (d.deGroup[a] !== d.deGroup[b]) continue;
          if (apart(bearing(a), bearing(b)) > (25.5 * Math.PI) / 180) {
            if (g.className(a >> 1) !== 'service' && g.className(b >> 1) !== 'service' && !slip.has(d.deGroup[a] + ':' + c)) {
              slip.add(d.deGroup[a] + ':' + c);
              slips++;
            }
          }
          const wa = way(a);
          const wb = way(b);
          for (let x = 0; x < wa.length; x += 2) {
            for (let y = 0; y < wb.length; y += 2) {
              if (wa[x] === wb[y] || g.endNode(wa[x]) !== g.endNode(wb[y]) || wa[x + 1] === wb[y + 1]) continue;
              if (!g.conflicts(wa[x], wa[x + 1], wb[y], wb[y + 1])) continue;
              // (a driveway comes out with one of the streets and gives way, by its rank)
              if (g.className(a >> 1) === 'service' || g.className(b >> 1) === 'service') {
                driveways++;
                continue;
              }
              throw new Error(`controller ${c}: approaches ${a} and ${b} cross on green`);
            }
          }
        }
      }
      // in time: whenever one phase is not red, every other phase is red; people walk only against red
      for (let s = 0; s < cyc; s += 1.7) {
        let open = -1;
        for (const de of list) {
          const st = sig.vehicle(de, s);
          if (st === LIGHT.RED) continue;
          if (open >= 0 && open !== d.deGroup[de]) throw new Error(`controller ${c}: two phases open at ${s}`);
          open = d.deGroup[de];
        }
        for (const de of list) {
          const w = sig.pedestrian(de, s);
          if ((w === WALK.GO || w === WALK.FLASH) && sig.vehicle(de, s) !== LIGHT.RED) throw new Error(`controller ${c}: walk against traffic at ${s}`);
        }
      }
    }
    expect(slips).toBeLessThan(10); // phases that hold approaches which are not parallel: a few slip roads
    expect(driveways).toBeLessThan(12);
  });

  it('runs a green wave along Nevsky and one plan for each junction drawn as several nodes', () => {
    const d = nav.signals.data;
    // the lights of Nevsky, east to west: one common cycle, the greens following a car at about 48 km/h
    // toward the Admiralty (two-way avenues: the wave runs toward the centre)
    const seen = new Map();
    for (let de = 0; de < g.edgeCount * 2; de++) {
      if (d.deGroup[de] !== 0 || g.nameOf(de >> 1) !== 'Невский проспект') continue;
      const n = g.endNode(de);
      if (!seen.has(d.deCtl[de])) seen.set(d.deCtl[de], { c: d.deCtl[de], x: g.nodeX[n], z: g.nodeZ[n] });
    }
    const list = [...seen.values()].sort((a, b) => b.x - a.x);
    expect(list.length).toBeGreaterThan(15);
    let onWave = 0;
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i];
      const b = list[i + 1];
      expect(d.cycle[a.c]).toBe(100);
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      const dt = (((d.offset[b.c] - d.offset[a.c]) % 100) + 100) % 100;
      if (dt > 0 && dist / dt > 10 && dist / dt < 16) onWave++;
    }
    expect(onWave / (list.length - 1)).toBeGreaterThan(0.8);
    // Vosstaniya square: Ligovsky northbound crosses Nevsky eastbound between the two carriageways of Nevsky;
    // its light belongs to the plan of the square, and the link between the carriageways has no light of its own
    const ctlNear = (x, z) => {
      for (let n = 0; n < g.nodeCount; n++) if (Math.hypot(g.nodeX[n] - x, g.nodeZ[n] - z) < 4 && d.nodeCtl[n] >= 0) return d.nodeCtl[n];
      return -1;
    };
    const square = ctlNear(2498, 876);
    expect(square).toBeGreaterThanOrEqual(0);
    expect(ctlNear(2525, 914)).toBe(square);
    expect(ctlNear(2464, 852)).toBe(square);
    let inner = 0;
    for (let de = 0; de < g.edgeCount * 2; de++) {
      if (!(g.deFlags[de] & DE.DRIVE) || g.nameOf(de >> 1) !== 'Невский проспект' || d.deCtl[de] !== square) continue;
      const a = g.startNode(de);
      if (d.nodeCtl[a] === square || Math.hypot(g.nodeX[a] - 2517, g.nodeZ[a] - 877) < 4) {
        inner++;
        expect(d.deGroup[de]).toBe(255);
      }
    }
    expect(inner).toBeGreaterThan(0);
  });

  it('finds vehicle routes that obey the rules', () => {
    const rng = new Rng(2024);
    const through = [];
    for (let de = 0; de < g.edgeCount * 2; de++) if (g.deFlags[de] & DE.THROUGH && g.classRank[g.edgeClass[de >> 1]] >= 3) through.push(de);
    expect(through.length).toBeGreaterThan(20000);
    const path = nav.createPath(64);
    let found = 0;
    const t0 = performance.now();
    const N = 150;
    for (let i = 0; i < N; i++) {
      const a = through[Math.floor(rng.next() * through.length)];
      const b = through[Math.floor(rng.next() * through.length)];
      if (!nav.router.route(a, b, path)) continue;
      found++;
      expect(path.des[0]).toBe(a);
      expect(path.des[path.count - 1]).toBe(b);
      let len = 0;
      for (let k = 0; k < path.count; k++) {
        const de = path.des[k];
        len += g.edgeLen[de >> 1];
        if (!(g.deFlags[de] & DE.DRIVE)) throw new Error('route drives against a one-way street');
        if (g.edgeFlags[de >> 1] & EDGE.PSV) throw new Error('route uses a bus lane');
        if (g.edgeFlags[de >> 1] & (EDGE.GATED | EDGE.PRIVATE)) throw new Error('route cuts through a yard');
        if (k + 1 < path.count && g.endNode(de) !== g.startNode(path.des[k + 1])) throw new Error('route is not continuous');
      }
      expect(path.length).toBeCloseTo(len, 0);
    }
    const ms = performance.now() - t0;
    expect(found).toBeGreaterThan(N * 0.9);
    expect(ms / N).toBeLessThan(250); // typically 15 ms for a route across the whole city
  }, 120000);

  it('finds pedestrian routes that stay on walkable ground', () => {
    const rng = new Rng(7);
    const walk = nav.walk;
    const lanes = [];
    for (let e = 0; e < g.edgeCount; e += 3) {
      if (g.edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) continue;
      for (let s = 0; s < 3; s++) if (walk.walkable(e, s)) lanes.push(walkLane(e, s, 0));
    }
    const path = nav.createPath(64);
    const hit = nav.createWalkHit();
    const step = nav.createWalkStep();
    let found = 0;
    let tried = 0;
    const t0 = performance.now();
    const N = 150;
    while (tried < N) {
      const a = lanes[Math.floor(rng.next() * lanes.length)];
      const ea = wdEdge(a);
      const ang = rng.next() * Math.PI * 2;
      const dist = 200 + rng.next() * 1300;
      const b = walk.nearest(g.nodeX[g.edgeA[ea]] + Math.cos(ang) * dist, g.nodeZ[g.edgeA[ea]] + Math.sin(ang) * dist, 60, hit);
      if (b < 0) continue;
      tried++;
      if (!walk.route(a, b, path)) continue;
      found++;
      expect(path.des[0] >> 1).toBe(a >> 1);
      expect(path.des[path.count - 1] >> 1).toBe(b >> 1);
      for (let k = 0; k < path.count; k++) {
        const wd = path.des[k];
        if (!walk.walkable(wdEdge(wd), (wd >> 1) % 3)) throw new Error('route leaves the walkable lanes');
        if (k + 1 >= path.count) break;
        if (path.via[k + 1]) {
          // straight across a square: both ends are gates of the same square
          const m = walk.endNode(wd);
          const n = walk.startNode(path.des[k + 1]);
          const shared = (walk.gateSquares.get(m) || []).some((q) => (walk.gateSquares.get(n) || []).includes(q));
          if (!shared) throw new Error('square hop between nodes that share no square');
          continue;
        }
        if (walk.endNode(wd) !== walk.startNode(path.des[k + 1])) throw new Error('walk route is not continuous');
        walk.step(wd, path.des[k + 1], step);
        if (!step.allowed) throw new Error('walk route takes a forbidden step');
        if (step.cross !== CROSS.NONE && step.key < 0) throw new Error('crossing without a key');
        if (!Number.isFinite(step.x0 + step.z0 + step.x1 + step.z1 + step.sEnd + step.sStart)) throw new Error('bad step geometry');
      }
    }
    const ms = performance.now() - t0;
    expect(found).toBeGreaterThan(N * 0.9);
    expect(ms / N).toBeLessThan(250); // typically 3 ms for a walk of a kilometre
  }, 120000);

  it('lets ambient traffic circulate without dead ends or bus lanes', () => {
    const rng = new Rng(99);
    const hit = nav.createLaneHit();
    const cx = 560;
    const cz = 380; // Nevsky by the Kazan Cathedral
    const radius = 700;
    let inside = 0;
    let total = 0;
    let turnedRound = 0;
    for (let v = 0; v < 40; v++) {
      const a = rng.next() * Math.PI * 2;
      const r = rng.next() * radius * 0.8;
      let de = g.locate(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0, 0, 120, hit, true);
      if (de < 0 || !(g.deFlags[de] & DE.THROUGH) || g.classRank[g.edgeClass[de >> 1]] < 3) continue;
      for (let i = 0; i < 300; i++) {
        const next = nav.router.nextRandom(de, rng.next(), { cx, cz, radius });
        if (next < 0) {
          expect(g.isBorder(g.endNode(de))).toBe(true);
          break;
        }
        expect(g.startNode(next)).toBe(g.endNode(de));
        if (!(g.deFlags[next] & DE.THROUGH)) throw new Error('ambient traffic entered a dead end');
        if (g.edgeFlags[next >> 1] & (EDGE.PSV | EDGE.PRIVATE | EDGE.GATED)) throw new Error('ambient traffic entered a closed edge');
        if (next === (de ^ 1)) turnedRound++;
        de = next;
        const n = g.endNode(de);
        const len = g.edgeLen[de >> 1];
        total += len;
        if (Math.hypot(g.nodeX[n] - cx, g.nodeZ[n] - cz) < radius * 1.2) inside += len;
      }
    }
    expect(total).toBeGreaterThan(100000);
    expect(turnedRound).toBe(0);
    expect(inside / total).toBeGreaterThan(0.75);
  });

  it('drives and walks cursors along whole routes without a jump', () => {
    const rng = new Rng(5);
    const path = nav.createPath(64);
    const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    const q = { ...p };
    /** Follow `path` with `cur` in steps of `step` metres; returns the largest move of one step. */
    const follow = (cur, step, lane) => {
      let k = 0;
      let worst = 0;
      // the next lane of the route is chosen at the end of each lane, also inside one step
      cur.ahead = (c) => {
        if (k + 1 >= path.count) return;
        if (lane ? c.setNext(path.des[k + 1]) : c.setNext(path.des[k + 1], path.via[k + 1])) k++;
      };
      cur.sample(p);
      for (let guard = 0; guard < 100000; guard++) {
        const ev = cur.advance(step);
        cur.sample(q);
        if (!Number.isFinite(q.x + q.y + q.z + q.hx + q.hz)) throw new Error('cursor pose is not a number');
        worst = Math.max(worst, Math.hypot(q.x - p.x, q.z - p.z) / step);
        Object.assign(p, q);
        if (ev === EV_HELD) break;
      }
      return { worst, done: k === path.count - 1 };
    };
    const through = [];
    for (let de = 0; de < g.edgeCount * 2; de++) if (g.deFlags[de] & DE.THROUGH && g.classRank[g.edgeClass[de >> 1]] >= 3) through.push(de);
    let driven = 0;
    for (let i = 0; i < 300 && driven < 12; i++) {
      const a = through[Math.floor(rng.next() * through.length)];
      const b = through[Math.floor(rng.next() * through.length)];
      if (!nav.router.route(a, b, path) || path.length > 3000) continue;
      driven++;
      const r = follow(new LaneCursor(g).place(a, 0, g.laneStart(a)), 0.5, true);
      expect(r.done).toBe(true);
      // a step of travel is a step on the lane line (graph.stretch), on bends and junction curves alike
      expect(r.worst).toBeLessThan(1.12);
    }
    expect(driven).toBe(12);
    const walk = nav.walk;
    const hit = nav.createWalkHit();
    let walked = 0;
    for (let i = 0; i < 400 && walked < 25; i++) {
      const e = Math.floor(rng.next() * g.edgeCount);
      const side = Math.floor(rng.next() * 3);
      if (!walk.walkable(e, side) || g.edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) continue;
      const a = walkLane(e, side, 0);
      const b = walk.nearest(g.nodeX[g.edgeA[e]] + 300 + rng.next() * 300, g.nodeZ[g.edgeA[e]] + 300, 60, hit);
      if (b < 0 || !walk.route(a, b, path)) continue;
      walked++;
      // a walk route may set off the other way along the first lane
      const r = follow(new WalkCursor(walk).place(path.des[0], 0, 0.5), 0.25, false);
      expect(r.done).toBe(true);
      expect(r.worst).toBeLessThan(1.3);
    }
    expect(walked).toBe(25);
  }, 120000);

  it('answers spatial queries without allocating', () => {
    const hit = nav.createHit();
    const lh = nav.createLaneHit();
    const out = new Int32Array(256);
    // Nevsky prospekt by the Kazan Cathedral
    const e = g.nearest(560, 380, 60, hit, 1);
    expect(e).toBeGreaterThanOrEqual(0);
    expect(g.edgesInRadius(560, 380, 150, out)).toBeGreaterThan(10);
    expect(g.locate(560, 380, 0, 0, 60, lh)).toBeGreaterThanOrEqual(0);
    const names = new Set();
    const n = g.edgesInRadius(560, 380, 150, out, 1);
    for (let i = 0; i < n; i++) names.add(g.nameOf(out[i]));
    expect(names.has('Невский проспект')).toBe(true);
    // far outside the city nothing is found
    expect(g.nearest(50000, 50000, 100, hit)).toBe(-1);
    expect(g.edgesInRadius(-50000, 0, 100, out)).toBe(0);
  });
});
