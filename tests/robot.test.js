/**
 * The robot walker (scripts/robot.mjs) over a few fixed streets of the baked city, and the two helps of a body that
 * stands still (src/player/unstuck.js).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { fileURLToPath } from 'node:url';
import { PerspectiveCamera } from 'three';
import { RobotWorld } from '../scripts/robot/world.mjs';
import { Robot, lanesByBlock, runBlock } from '../scripts/robot/walker.mjs';
import { cluster } from '../scripts/robot/report.mjs';
import { wayCuts } from '../src/world/barriers/place.js';
import { Motion, emptyIntent, DEFAULT_PARAMS } from '../src/player/motion.js';
import { Rescue, RESCUE_S, reachFrom } from '../src/player/unstuck.js';
import { Player } from '../src/core/player.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';
import { buildItemGrid } from '../src/world/geom/grid.js';
import { Out } from '../src/world/props/place.js';

const root = fileURLToPath(new URL('..', import.meta.url));

/** A flat yard with boxes in it. */
function yard(put) {
  const store = new QueryStore(250);
  const o = new Out();
  put(o);
  const segs = Float32Array.from(o.segs);
  store.addSolids('t', 0, 0, segs, buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8), null, null);
  const ground = { heightAt: () => 0, surfaceAt: () => ({ type: 'land', y: 0, material: 'asphalt', water: false }), isLoaded: () => true };
  const world = { ground, collision: new Collision(store), tiles: null, nav: null };
  const city = { waterLevel: -2.6, curbHeight: 0.15, tileSize: 250, hasTile: () => true };
  const player = new Player({ camera: new PerspectiveCamera(70, 1, 0.2, 100), events: { emit() {}, on() {} }, city, world });
  const motion = new Motion({ player, world, city });
  motion.reset(false);
  player.grounded = true;
  const go = (x, z, yaw, seconds, each = () => {}, params = DEFAULT_PARAMS) => {
    if (x !== null) player.position.set(x, 0, z);
    player.yaw = yaw;
    const intent = { ...emptyIntent(), moveY: 1 };
    for (let t = 0; t < seconds; t += 1 / 60) {
      motion.walk(1 / 60, intent, params);
      each(1 / 60);
    }
    return player.position;
  };
  return { player, motion, go };
}

describe('a body that stands still', () => {
  it('walks round a post straight ahead, whichever its speed', () => {
    const y = yard((o) => o.box(100, -100, 0, 0.05, 0.05, 0, 3));
    expect(y.go(100, 103, 0, 6).z).toBeLessThan(97);
    expect(y.go(100, 103, 0, 4, undefined, { ...DEFAULT_PARAMS, sidestep: false }).z).toBeGreaterThan(100);
    const p = y.go(100, 103, 0, 6);
    expect(Math.abs(p.x - 100)).toBeLessThan(0.7);
  });

  it('stays in front of a wide wall', () => {
    const y = yard((o) => o.box(100, -100, 0, 4, 0.2, 0, 3));
    const p = y.go(100, 103, 0, 6);
    expect(p.z).toBeGreaterThan(100.4);
    expect(Math.abs(p.x - 100)).toBeLessThan(0.05);
  });

  it('is set back from a place it cannot leave, and only from there', () => {
    // a pen of 2 m, and a long wall
    const y = yard((o) => {
      for (const [x, z, w, d] of [[100, 101, 1.2, 0.1], [100, 99, 1.2, 0.1], [101, 100, 0.1, 1.2], [99, 100, 0.1, 1.2]]) o.box(x, -z, 0, w, d, 0, 3);
      o.box(120, -100, 0, 8, 0.2, 0, 3);
    });
    const r = new Rescue();
    let back = 0;
    const each = (dt) => {
      if (r.update(dt, y.motion, true)) back++;
    };
    y.go(120, 110, 0, 4 + RESCUE_S * 3, each);
    expect(back).toBe(0);
    expect(reachFrom(y.motion, 100, 0, 100)).toBeLessThan(2);
    const p = y.go(100, 100, 0, RESCUE_S + 2, each);
    expect(back).toBe(1);
    expect(Math.hypot(p.x - 100, p.z - 100)).toBeGreaterThan(3);
    // nobody pushes: nobody is moved
    r.reset();
    y.player.position.set(100, 0, 100);
    for (let t = 0; t < 20; t += 0.1) expect(r.update(0.1, y.motion, false)).toBe(false);
  });
});

describe('fences and ways', () => {
  const line = [0, 0, 20, 0];
  const S = [0, 20];
  const way = (pl, w = {}) => ({ w: { k: 'footway', ...w }, pts: pl, width: 2 });
  it('opens a line where a way goes through it, once', () => {
    const c = wayCuts(line, S, [way([10, -5, 10, 5])], []);
    expect(c).toEqual([[8.8, 11.2]]);
    expect(wayCuts(line, S, [way([10, -5, 10, 5])], [[8, 9]])).toEqual([]);
    expect(wayCuts(line, S, [way([10, -5, 10, 5], { br: 1 }), way([10, 1, 10, 5])], [])).toEqual([]);
  });
});

describe('the robot on real streets', () => {
  let world;
  let nav;
  beforeAll(async () => {
    world = await new RobotWorld({ root }).init();
    nav = world.nav();
  }, 120000);

  const run = (x, z, r, seed = 'test') => {
    const p = nav.createSample();
    const lanes = [];
    for (const list of lanesByBlock(nav, 500).values()) {
      for (const l of list) {
        nav.walk.sample(l << 1, nav.walk.length(l << 1) / 2, 0, p, 0);
        if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) lanes.push(l);
      }
    }
    const robot = new Robot(world, nav, { seed });
    runBlock(robot, `${x}_${z}`, lanes, { wanders: 60 });
    return { robot, clusters: cluster(robot.found) };
  };

  it('Nevsky by Gostiny Dvor: nobody is shut in, falls or meets a wall across the way', () => {
    const { robot, clusters } = run(690, 640, 130);
    expect(robot.stats.metres).toBeGreaterThan(3000);
    expect(clusters.filter((c) => !['snag', 'door', 'dip'].includes(c.kind))).toEqual([]);
    expect(clusters.filter((c) => c.kind === 'snag').length).toBeLessThanOrEqual(4);
  }, 120000);

  it('gives the same notes for the same seed', () => {
    const a = run(690, 640, 60).robot;
    const b = run(690, 640, 60).robot;
    expect(b.found).toEqual(a.found);
    expect(b.stats.steps).toBe(a.stats.steps);
  }, 120000);
});
