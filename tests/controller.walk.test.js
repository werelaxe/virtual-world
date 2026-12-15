import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Object3D } from 'three';
import controller from '../src/player/controller.js';
import { Motion, emptyIntent, DEFAULT_PARAMS, STEP_UP } from '../src/player/motion.js';
import { Player } from '../src/core/player.js';
import { Events } from '../src/core/events.js';
import { City } from '../src/core/city.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';
import { buildItemGrid } from '../src/world/geom/grid.js';

/*
 * A small stand-in city (world metres, +x east, +z south):
 * - roadway y = 0 everywhere, a sidewalk (land, 0.15) north of z = -4 up to z = -10;
 * - a raised platform 1 m high at x 20..30, z -30..-20;
 * - stairs: ten steps of 0.17 m from x = 40, then a landing at 1.85 m up to x = 50 (z -30..-20);
 * - a building x 60..80, z -20..0 with a carved passage (z -11.5..-8.5) running through it along x; the part
 *   above the passage starts at 3 m;
 * - a bridge deck x 100..160, z -6..6, rising from 0.15 to 5.15 m; a quay road under it at x 110..120, water
 *   (bed at -4, surface at -2.6) at x 120..140 for every z; land (0.15) beyond.
 */
const WATER = -2.6;
const BED = -4;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function deckY(x, z) {
  if (x < 100 || x > 160 || Math.abs(z) > 6) return null;
  const t = (x - 100) / 60;
  return 0.15 + 5 * smooth(0, 0.25, Math.min(t, 1 - t));
}
function baseSurface(x, z) {
  if (x >= 120 && x <= 140) return { y: BED, type: 'water', material: 'water' };
  if (x > 140 && x < 200) return { y: 0.15, type: 'land', material: 'slabs' };
  if (x >= 20 && x <= 30 && z >= -30 && z <= -20) return { y: 1, type: 'land', material: 'slabs' };
  if (x >= 40 && x <= 50 && z >= -30 && z <= -20) {
    const k = Math.min(10, Math.floor((x - 40) / 0.3) + 1);
    return { y: 0.15 + 0.17 * k, type: 'land', material: 'slabs' };
  }
  if (z <= -4 && z >= -10 && x < 100) return { y: 0.15, type: 'land', material: 'slabs' };
  return { y: 0, type: 'road', material: 'setts' };
}
function surfaces(x, z, extra) {
  const s = [baseSurface(x, z)];
  const d = deckY(x, z);
  if (d !== null) s.push({ y: d, type: 'deck', material: 'asphalt' });
  if (extra) {
    const e = extra(x, z);
    if (e) s.push(e);
  }
  return s;
}
function pick(list, y) {
  if (y === undefined) return list.reduce((a, b) => (b.y > a.y ? b : a));
  let best = null;
  for (const s of list) if (s.y <= y + 1e-3 && (!best || s.y > best.y)) best = s;
  return best || list.reduce((a, b) => (b.y < a.y ? b : a));
}

function makeGround(extra, loaded = () => true) {
  const info = { type: 'none', y: 0, material: 'asphalt', water: false, loaded: true };
  return {
    heightAt: (x, z, y) => pick(surfaces(x, z, extra), y).y,
    surfaceAt(x, z, y) {
      const s = pick(surfaces(x, z, extra), y);
      info.type = s.type;
      info.y = s.y;
      info.material = s.material;
      info.water = baseSurface(x, z).type === 'water';
      return info;
    },
    isLoaded: (x, z) => loaded(x, z),
  };
}

/** Wall segments of a box, outward facing, from y0 to y1. */
function box(segs, x0, x1, z0, z1, y0, y1) {
  segs.push(x0, z1, x1, z1, y0, y1, x1, z1, x1, z0, y0, y1, x1, z0, x0, z0, y0, y1, x0, z0, x0, z1, y0, y1);
}
function makeCollision() {
  const segs = [];
  // the building: lower halves beside the passage, the part above it from 3 m
  box(segs, 60, 80, -20, -11.5, 0, 3);
  box(segs, 60, 80, -8.5, 0, 0, 3);
  box(segs, 60, 80, -20, 0, 3, 20);
  // an L-shaped corner: walls along x = 0 (z 20..40) and z = 40 (x 0..20), seen from the north-east inside
  segs.push(0, 40, 0, 20, 0, 10); // faces +x
  segs.push(20, 40, 0, 40, 0, 10); // faces -z
  const arr = new Float32Array(segs);
  const store = new QueryStore(250);
  const grid = buildItemGrid(arr, arr.length / 6, 6, 0, 1, 2, 2, 8);
  store.addSolids('test', 0, 0, arr, grid, null, null);
  return new Collision(store);
}

const manifest = JSON.parse(readFileSync(new URL('../public/data/_test/manifest.json', import.meta.url), 'utf8'));
const DT = 1 / 60;

function setup(opts = {}) {
  const events = new Events();
  const log = [];
  events.on('*', (payload, type) => log.push([type, payload]));
  const camera = new PerspectiveCamera(70, 1, 0.2, 25000);
  const city = new City(structuredClone(manifest), { baseUrl: 'https://h/data/', id: '_test' });
  city.waterLevel = WATER;
  const world = { ground: makeGround(opts.extra, opts.loaded), collision: opts.noWalls ? null : makeCollision(), tiles: null, nav: null };
  const player = new Player({ camera, events, city, world });
  const motion = new Motion({ player, world, city: { waterLevel: WATER }, emit: (t, p) => events.emit(t, p) });
  const intent = emptyIntent();
  const params = { ...DEFAULT_PARAMS };
  player.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  player.grounded = true;
  player.setLook(((opts.yaw ?? 0) * Math.PI) / 180, 0);
  const run = (seconds, each) => {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      motion.walk(DT, intent, params);
      intent.jump = false;
      if (each) each(i);
    }
  };
  return { events, log, player, motion, intent, params, run, world };
}

describe('walking: speed and feel', () => {
  it('accelerates to about 1.4 m/s walking and 4.5 m/s running, and stops quickly', () => {
    const { player, intent, run } = setup({ x: -50, z: 20, yaw: 270 });
    intent.moveY = 1;
    run(0.4);
    expect(player.speed).toBeGreaterThan(1.3);
    run(2);
    expect(player.speed).toBeCloseTo(1.4, 2);
    expect(player.velocity.x).toBeLessThan(0); // yaw 270: west
    intent.run = true;
    run(0.5);
    expect(player.speed).toBeGreaterThan(4);
    run(1);
    expect(player.speed).toBeCloseTo(4.5, 2);
    intent.moveY = 0;
    intent.run = false;
    run(0.4);
    expect(player.speed).toBeLessThan(0.15);
  });

  it('jumps about 0.6 m high and lands with an event', () => {
    const { player, intent, run, log } = setup({ x: -50, z: 20 });
    intent.jump = true;
    let top = 0;
    run(1.2, () => (top = Math.max(top, player.position.y)));
    expect(top).toBeGreaterThan(0.55);
    expect(top).toBeLessThan(0.65);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBe(0);
    const types = log.map((l) => l[0]);
    expect(types).toContain('player:jump');
    const land = log.find((l) => l[0] === 'player:land');
    expect(land[1].speed).toBeGreaterThan(3.5);
    expect(land[1].surface).toBe('setts');
  });

  it('a jump pressed just before landing still happens (buffer), and just after walking off an edge (coyote)', () => {
    const a = setup({ x: -50, z: 20 });
    a.intent.jump = true;
    a.run(0.55); // in the air, about to land (the jump lasts about 0.59 s)
    expect(a.player.grounded).toBe(false);
    a.intent.jump = true; // pressed a few hundredths of a second too early
    a.run(0.3);
    expect(a.log.filter((l) => l[0] === 'player:jump').length).toBe(2);
    expect(a.player.grounded).toBe(false);

    // walking off the 1 m platform, jump pressed 0.05 s after the feet left the edge
    const b = setup({ x: 28, y: 1, z: -25, yaw: 90 });
    b.intent.moveY = 1;
    let left = -1;
    b.run(3, (i) => {
      if (left < 0 && !b.player.grounded) left = i;
      if (left >= 0 && i === left + 3) b.intent.jump = true;
    });
    expect(left).toBeGreaterThan(0);
    expect(b.log.filter((l) => l[0] === 'player:jump').length).toBe(1);
  });
});

describe('walking: steps, ledges, walls', () => {
  it('steps up a kerb smoothly: the feet at once, the eye follows', () => {
    const { player, intent, run } = setup({ x: 0, z: -2, yaw: 0 });
    intent.moveY = 1;
    let maxOffset = 0;
    run(2, () => (maxOffset = Math.min(maxOffset, player.eyeOffset)));
    expect(player.position.y).toBeCloseTo(0.15, 5);
    expect(player.position.z).toBeLessThan(-4);
    expect(maxOffset).toBeLessThan(-0.05); // the eye lagged behind the feet
    run(0.5);
    expect(Math.abs(player.eyeOffset)).toBeLessThan(0.01);
  });

  it('a 1 m ledge is a wall: the body stops at it and slides along it', () => {
    const { player, intent, run } = setup({ x: 15, z: -25, yaw: 90 });
    intent.moveY = 1;
    run(4);
    expect(player.position.x).toBeLessThan(20.01);
    expect(player.position.x).toBeGreaterThan(19.5);
    expect(player.position.y).toBe(0);
    // walking north-east into it slides north along its face
    player.setLook((45 * Math.PI) / 180, 0);
    const z0 = player.position.z;
    run(2);
    expect(player.position.z).toBeLessThan(z0 - 1.5);
    expect(player.position.x).toBeLessThan(20.01);
  });

  it('a running jump gets onto the 1 m platform', () => {
    const { player, intent, run } = setup({ x: 14, z: -25, yaw: 90 });
    intent.moveY = 1;
    intent.run = true;
    run(1.1);
    intent.jump = true;
    run(1.5);
    expect(player.position.x).toBeGreaterThan(21);
    expect(player.position.y).toBeCloseTo(1, 5);
  });

  it('walks up stairs of 0.17 m steps onto the landing', () => {
    const { player, intent, run } = setup({ x: 36, z: -25, yaw: 90 });
    intent.moveY = 1;
    run(8);
    expect(player.position.x).toBeGreaterThan(44);
    expect(player.position.y).toBeCloseTo(1.85, 5);
  });

  it('a building wall stops the body; walking along it diagonally slides', () => {
    const { player, intent, run } = setup({ x: 55, z: -4, yaw: 90 });
    intent.moveY = 1;
    run(6);
    expect(player.position.x).toBeLessThanOrEqual(60 - 0.29);
    expect(player.position.x).toBeGreaterThan(59.5);
    player.setLook((135 * Math.PI) / 180, 0); // south-east: into the wall and along it
    const z0 = player.position.z;
    run(1.5);
    expect(player.position.z).toBeGreaterThan(z0 + 1);
    expect(player.position.x).toBeLessThanOrEqual(60 - 0.29);
  });

  it('walks through a carved passage under the upper part of the building', () => {
    const { player, intent, run } = setup({ x: 55, z: -10, yaw: 90 });
    intent.moveY = 1;
    run(25);
    expect(player.position.x).toBeGreaterThan(85);
    expect(Math.abs(player.position.z + 10)).toBeLessThan(0.5);
  });

  it('does not jitter in a concave corner', () => {
    const { player, intent, run } = setup({ x: 5, z: 35, yaw: 225 }); // south-west into the corner
    intent.moveY = 1;
    intent.run = true;
    run(4);
    const xs = [];
    const zs = [];
    run(1, () => {
      xs.push(player.position.x);
      zs.push(player.position.z);
    });
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.01);
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(0.01);
    expect(player.position.x).toBeGreaterThan(0.29);
    expect(player.position.z).toBeLessThan(40 - 0.29);
  });

  it('fast flight that slides along a wall does not pass through it later in the same frame', () => {
    const { player, motion, intent, params } = setup({ x: 84, y: 5, z: -17, yaw: 260 });
    player.mode = 'fly';
    player.flySpeed = 1400;
    params.flyRate = 1e6;
    intent.moveY = 1;
    for (let f = 0; f < 3; f++) {
      motion.fly(DT, intent, params);
      // the building's walls (x 60..80, z -20..0) stand up to 20 m: the flyer never ends a frame inside
      const p = player.position;
      expect(p.x > 80 || p.x < 60 || p.z > 0 || p.z < -20).toBe(true);
    }
    expect(player.position.x).toBeGreaterThan(80);
  });

  it('two party walls a little apart (one faces each way) are not pushed through (collision.js)', () => {
    // the neighbour's wall at x = 0.2 facing west, listed first; the wall of the house at x = 0 facing east
    const arr = new Float32Array([0.2, -20, 0.2, 20, 0, 30, 0, 20, 0, -20, 0, 30]);
    const store = new QueryStore(250);
    store.addSolids('t', 0, 0, arr, buildItemGrid(arr, arr.length / 6, 6, 0, 1, 2, 2, 8), null, null);
    const c = new Collision(store);
    const out = { x: 0, y: 0, z: 0 };
    let p = { x: 3, y: 0, z: 0 };
    for (let f = 0; f < 60; f++) {
      c.resolve(p, { x: p.x - 0.2, y: 0, z: p.z + 0.01 }, 0.3, 1.8, out);
      p = { x: out.x, y: 0, z: out.z };
    }
    expect(p.x).toBeGreaterThan(0);
  });
});

describe('walking: bridges and water', () => {
  it('walks over the bridge on the deck', () => {
    const { player, intent, run } = setup({ x: 95, z: 0, yaw: 90 });
    intent.moveY = 1;
    intent.run = true;
    let top = 0;
    let below = 0;
    run(18, () => {
      top = Math.max(top, player.position.y);
      const d = deckY(player.position.x, player.position.z);
      if (d !== null && player.position.y < d - 1e-6) below++;
    });
    expect(player.position.x).toBeGreaterThan(160);
    expect(top).toBeGreaterThan(5.1);
    expect(below).toBe(0);
  });

  it('walks under the bridge on the quay road, and cannot walk into the low end of the ramp', () => {
    const a = setup({ x: 115, z: -20, yaw: 180 });
    a.intent.moveY = 1;
    a.intent.run = true;
    a.run(12);
    expect(a.player.position.z).toBeGreaterThan(20);
    expect(a.player.position.y).toBe(0);
    const b = setup({ x: 104, z: -20, yaw: 180 });
    b.intent.moveY = 1;
    b.run(12);
    expect(b.player.position.z).toBeLessThan(-6);
    expect(b.player.position.y).toBe(0);
  });

  it('falls into the river, swims at the surface, and climbs out at the wall', () => {
    const { player, intent, run, log, motion } = setup({ x: 117, z: 20, yaw: 90 });
    intent.moveY = 1;
    run(3);
    intent.moveY = 0;
    run(4);
    expect(log.some((l) => l[0] === 'player:splash')).toBe(true);
    expect(log.some((l) => l[0] === 'player:swim' && l[1].swimming)).toBe(true);
    expect(motion.swimming).toBe(true);
    // floating: the eye a little above the water
    const eye = player.position.y + player.eyeHeight;
    expect(eye).toBeGreaterThan(WATER + 0.2);
    expect(eye).toBeLessThan(WATER + 0.6);
    // swimming against the bank: it is a wall
    player.setLook((270 * Math.PI) / 180, 0);
    intent.moveY = 1;
    run(6);
    expect(player.position.x).toBeGreaterThanOrEqual(120);
    expect(motion.swimming).toBe(true);
    // jump: climb out onto the quay
    intent.jump = true;
    run(3);
    expect(motion.swimming).toBe(false);
    expect(player.position.x).toBeLessThan(120);
    expect(player.position.y).toBe(0);
    expect(log.some((l) => l[0] === 'player:climb')).toBe(true);
  });

  // A granite descent by the east bank (x = 140): a landing at x 136..141, z 50..51 just above the water, and a
  // flight of stairs rising south to the pavement at z 56. The stairs reach 1 m under the bank's land (x 140..141),
  // as the real data does: the rim of the stairwell must neither lift the walker nor let him into the bank.
  const descent = (x, z) => {
    if (x < 136 || x > 141 || z < 50 || z > 56) return null;
    const y = z <= 51 ? WATER + 0.4 : WATER + 0.4 + ((z - 51) / 5) * (0.15 - WATER - 0.4);
    return { y, type: 'roof', material: 'metal' };
  };
  const maxEyeStep = (player, run, seconds) => {
    let prev = player.position.y + player.eyeOffset;
    let max = 0;
    run(seconds, () => {
      const eye = player.position.y + player.eyeOffset;
      max = Math.max(max, Math.abs(eye - prev));
      prev = eye;
    });
    return max;
  };

  it('a swimmer reaching a landing pulls himself up onto it (a climb, no jump of the eye)', () => {
    const { player, intent, run, log, motion } = setup({ extra: descent, x: 132, y: WATER, z: 50.5, yaw: 90 });
    player.grounded = false;
    run(2);
    expect(motion.swimming).toBe(true);
    intent.moveY = 1;
    const jump = maxEyeStep(player, run, 6);
    expect(motion.swimming).toBe(false);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(WATER + 0.4, 3);
    expect(log.some((l) => l[0] === 'player:climb')).toBe(true);
    expect(jump).toBeLessThan(0.2);
  });

  it('the rim of a stairwell over the stairs is neither a lift onto the bank nor a way into it', () => {
    const { player, intent, run, motion } = setup({ extra: descent, x: 139, y: descent(139, 51.5).y, z: 51.5, yaw: 90 });
    intent.moveY = 1;
    let jump = maxEyeStep(player, run, 4);
    expect(player.position.x).toBeLessThanOrEqual(141.01);
    expect(player.position.y).toBeLessThan(-1.5);
    expect(jump).toBeLessThan(0.2);
    // half way up, the head above the pavement: still against the bank
    player.position.set(139, descent(139, 54.2).y, 54.2);
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    motion.reset(false);
    run(3);
    expect(player.position.x).toBeLessThanOrEqual(141.01);
    expect(player.position.y).toBeLessThan(-0.3);
    // up the stairs, then off their top onto the bank
    player.setLook(Math.PI, 0);
    jump = maxEyeStep(player, run, 0.9);
    expect(player.position.z).toBeGreaterThan(55);
    expect(player.position.y).toBeGreaterThan(-0.3);
    player.setLook(Math.PI / 2, 0);
    jump = Math.max(jump, maxEyeStep(player, run, 2));
    expect(player.position.x).toBeGreaterThan(141);
    expect(player.position.y).toBeCloseTo(0.15, 3);
    expect(jump).toBeLessThan(0.2);
  });

  it('while the ground is still loading an airborne body waits instead of falling', () => {
    let loaded = false;
    const { player, run } = setup({ x: -50, y: 30, z: 20, loaded: () => loaded });
    player.grounded = false;
    run(1);
    expect(player.position.y).toBeCloseTo(30, 3);
    loaded = true;
    run(3);
    expect(player.position.y).toBe(0);
    expect(player.grounded).toBe(true);
  });
});

/* ------------------------------------------------------------------ through the controller (input, modes) */

function setupController(extraWorld) {
  const events = new Events();
  const log = [];
  events.on('*', (payload, type) => log.push([type, payload]));
  const camera = new PerspectiveCamera(70, 1, 0.2, 25000);
  const city = new City(structuredClone(manifest), { baseUrl: 'https://h/data/', id: '_test' });
  const world = { ground: makeGround(extraWorld), collision: makeCollision(), tiles: null, nav: null };
  const player = new Player({ camera, events, city, world });
  const keys = new Set();
  const pressed = new Set();
  const input = {
    mouse: { dx: 0, dy: 0, wheel: 0 },
    blocked: false,
    axis: (neg, pos) => (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0),
    isDown: (a) => keys.has(a),
    pressed: (a) => pressed.has(a),
    bindingOf: () => [],
    onAction: () => () => {},
  };
  const values = {};
  const settings = { define() {}, get: (key) => values[key], has: () => false };
  const ctx = { input, player, settings, events, camera, world, city };
  controller.init(ctx);
  player.position.set(-50, 0, 20);
  player.grounded = true;
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      controller.update(DT, ctx);
      pressed.clear();
      input.mouse.dx = input.mouse.dy = input.mouse.wheel = 0;
    }
  };
  return { ctx, player, keys, pressed, input, step, log, values };
}

afterEach(() => controller.dispose());

describe('controller: modes, events, attach', () => {
  it('emits a step on every footfall with the surface, about 1.7 per second walking', () => {
    const { player, keys, step, log } = setupController();
    player.setLook(0, 0);
    keys.add('forward');
    step(600);
    const steps = log.filter((l) => l[0] === 'player:step');
    expect(steps.length).toBeGreaterThan(14);
    expect(steps.length).toBeLessThan(22);
    expect(steps[3][1]).toMatchObject({ surface: 'setts', swim: false, run: false });
    expect(steps[3][1].speed).toBeCloseTo(1.4, 1);
    expect(new Set(steps.map((s) => s[1].foot))).toEqual(new Set(['left', 'right']));
  });

  it('F and a double tap of jump toggle flight; walking again falls and lands', () => {
    const { player, pressed, step, log } = setupController();
    pressed.add('fly');
    step();
    expect(player.mode).toBe('fly');
    pressed.add('fly');
    step();
    expect(player.mode).toBe('walk');
    // double tap
    pressed.add('jump');
    step(6);
    pressed.add('jump');
    step();
    expect(player.mode).toBe('fly');
    player.position.y = 40;
    pressed.add('jump');
    step(3);
    pressed.add('jump');
    step();
    expect(player.mode).toBe('walk');
    step(240);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBe(0);
    const land = log.filter((l) => l[0] === 'player:land').at(-1);
    expect(land[1].speed).toBeGreaterThan(15);
  });

  it('the wheel changes the flight speed over a wide range', () => {
    const { player, pressed, input, step } = setupController();
    pressed.add('fly');
    step();
    const s0 = player.flySpeed;
    input.mouse.wheel = -4;
    step();
    expect(player.flySpeed).toBeCloseTo(s0 * Math.pow(1.2, 4), 6);
    for (let i = 0; i < 40; i++) {
      input.mouse.wheel = -4;
      step();
    }
    expect(player.flySpeed).toBe(3000);
    for (let i = 0; i < 60; i++) {
      input.mouse.wheel = 4;
      step();
    }
    expect(player.flySpeed).toBe(0.5);
  });

  it('lands on a roof in flight and walks on it', () => {
    const roof = (x, z) => (x >= -60 && x <= -40 && z >= 10 && z <= 30 ? { y: 18, type: 'roof', material: 'metal' } : null);
    const { player, pressed, keys, step } = setupController(roof);
    pressed.add('fly');
    step();
    player.position.set(-50, 40, 20);
    keys.add('flyDown');
    step(300);
    expect(player.position.y).toBeCloseTo(18, 5);
    keys.delete('flyDown');
    pressed.add('fly');
    step(30);
    expect(player.mode).toBe('walk');
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(18, 5);
    keys.add('forward');
    step(120);
    expect(player.position.y).toBeCloseTo(18, 5);
  });

  it('attachTo rides an object and turns with it; detach falls to the ground', () => {
    const { player, step, log, keys } = setupController();
    const cart = new Object3D();
    cart.position.set(-50, 1.2, 20);
    cart.updateMatrixWorld();
    player.setLook(0, 0);
    player.attachTo(cart, { x: 0, y: 0.5, z: 0 });
    expect(log.some((l) => l[0] === 'player:attach')).toBe(true);
    keys.add('forward'); // ignored while riding
    for (let i = 0; i < 60; i++) {
      cart.position.x += 0.1;
      cart.rotation.y += Math.PI / 2 / 60; // a quarter turn to the left over a second
      step();
    }
    expect(player.position.x).toBeCloseTo(-44, 3);
    expect(player.position.y).toBeCloseTo(1.7, 3);
    expect(player.yawDeg).toBeCloseTo(270, 0); // turned left with the cart
    expect(player.velocity.x).toBeCloseTo(6, 1);
    keys.delete('forward');
    player.detach();
    step(60);
    expect(player.position.y).toBe(0);
    expect(log.some((l) => l[0] === 'player:detach')).toBe(true);
  });
});

void STEP_UP;
