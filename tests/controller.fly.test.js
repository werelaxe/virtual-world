import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera } from 'three';
import controller from '../src/player/controller.js';
import { Player } from '../src/core/player.js';
import { Events } from '../src/core/events.js';
import { City } from '../src/core/city.js';

/**
 * Flight against the ground of `ctx.world.ground`: a street at y = 0, a house whose pitched roof rises from
 * its eaves at 20 m, and a bridge deck at 5 m. `heightAt(x, z, y)` follows the contract of the core: the
 * highest surface at or below `y`, the topmost one without `y`.
 */
const manifest = JSON.parse(readFileSync(new URL('../public/data/_test/manifest.json', import.meta.url), 'utf8'));
const DT = 1 / 60;
const EAVES = 20;

function world(slopeDeg) {
  const k = Math.tan((slopeDeg * Math.PI) / 180);
  // a gabled house from x 10 to 30, ridge along z at x = 20; z from -10 to 10
  const roof = (x, z) => (x >= 10 && x <= 30 && Math.abs(z) <= 10 ? EAVES + k * (10 - Math.abs(x - 20)) : null);
  // a bridge deck from x 40 to 60
  const deck = (x, z) => (x >= 40 && x <= 60 && Math.abs(z) <= 6 ? 5 : null);
  return {
    roof,
    ground: {
      heightAt(x, z, y) {
        const s = [0, roof(x, z), deck(x, z)].filter((v) => v !== null);
        if (y === undefined) return Math.max(...s);
        const below = s.filter((v) => v <= y);
        return below.length ? Math.max(...below) : Math.min(...s);
      },
    },
  };
}

function setup(slopeDeg) {
  const w = world(slopeDeg);
  const events = new Events();
  const camera = new PerspectiveCamera(70, 1, 0.2, 25000);
  const city = new City(structuredClone(manifest), { baseUrl: 'https://h/data/', id: '_test' });
  const ctxWorld = { ground: w.ground, collision: null, tiles: null, nav: null };
  const player = new Player({ camera, events, city, world: ctxWorld });
  const keys = new Set();
  const input = {
    mouse: { dx: 0, dy: 0, wheel: 0 },
    blocked: false,
    axis: (neg, pos) => (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0),
    isDown: (a) => keys.has(a),
    onAction: () => () => {},
  };
  const values = { 'player.sensitivity': 1, 'player.invertY': false, 'player.walkSpeed': 1.9, 'player.runSpeed': 6.5 };
  const settings = { define() {}, get: (key) => values[key] };
  const ctx = { input, player, settings, events, camera, world: ctxWorld };
  controller.init(ctx);
  player.setMode('fly');
  return { ctx, player, keys, roof: w.roof };
}

afterEach(() => controller.dispose());

describe('player controller: flight', () => {
  for (const slope of [30, 45, 65]) {
    for (const speed of [8, 30, 90, 200]) {
      it(`level flight into a ${slope} degree roof at ${speed} m/s rises over it, never into it`, () => {
        const { ctx, player, keys, roof } = setup(slope);
        // mid-roof height, a little south of the ridge line, heading east at full speed
        const feet = EAVES + 0.6 * Math.tan((slope * Math.PI) / 180) * 10;
        player.position.set(-5, feet, 2);
        player.setLook(Math.PI / 2, 0);
        player.flySpeed = speed / 3;
        player.velocity.set(speed, 0, 0);
        keys.add('forward');
        keys.add('run');
        let inside = 0;
        let deepest = 0;
        for (let f = 0; f < 400 && player.position.x < 32; f++) {
          controller.update(DT, ctx);
          const r = roof(player.position.x, player.position.z);
          if (r !== null && player.position.y < r - 1e-6) {
            inside++;
            deepest = Math.max(deepest, r - player.position.y);
          }
        }
        expect(player.position.x).toBeGreaterThan(30);
        expect(inside, `deepest ${deepest.toFixed(2)} m`).toBe(0);
      });
    }
  }

  it('a fast descent lands on the roof, not inside it', () => {
    const { ctx, player, roof } = setup(45);
    player.position.set(17, 60, 0);
    player.setLook(0, -Math.PI / 2 + 0.01);
    player.velocity.set(0, -400, 0);
    for (let f = 0; f < 10; f++) controller.update(DT, ctx);
    expect(player.position.y).toBeCloseTo(roof(17, 0), 6);
    expect(player.velocity.y).toBeGreaterThanOrEqual(0);
  });

  it('flying under a bridge deck stays under it', () => {
    const { ctx, player, keys } = setup(45);
    player.position.set(30.5, 1, 0);
    player.setLook(Math.PI / 2, 0);
    player.flySpeed = 30;
    player.velocity.set(90, 0, 0);
    keys.add('forward');
    keys.add('run');
    const ys = [];
    for (let f = 0; f < 30 && player.position.x < 70; f++) {
      controller.update(DT, ctx);
      ys.push(player.position.y);
    }
    expect(player.position.x).toBeGreaterThan(60);
    expect(Math.max(...ys)).toBeLessThan(1.01);
  });
});
