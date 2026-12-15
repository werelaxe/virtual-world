import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { Player, EYE_HEIGHT } from '../src/core/player.js';
import { Events } from '../src/core/events.js';
import { City } from '../src/core/city.js';

const manifest = JSON.parse(readFileSync(new URL('../public/data/_test/manifest.json', import.meta.url), 'utf8'));

function setup(ground = null) {
  const events = new Events();
  const log = [];
  events.on('*', (payload, type) => log.push([type, payload]));
  const city = new City(structuredClone(manifest), { baseUrl: 'https://h/data/', id: '_test' });
  const camera = new PerspectiveCamera(70, 1, 0.2, 25000);
  camera.rotation.order = 'YXZ';
  const world = { ground, collision: null, tiles: null, nav: null };
  const player = new Player({ camera, events, city, world });
  return { player, events, log, city, camera, world };
}

const dir = (camera) => camera.getWorldDirection(new Vector3());

describe('Player: view conventions', () => {
  it('yaw is a compass angle: 0 looks north (-Z), 90 degrees looks east (+X)', () => {
    const { player, camera } = setup();
    player.teleport({ x: 0, z: 0, yaw: 0, pitch: 0 });
    expect(dir(camera).z).toBeCloseTo(-1);
    expect(player.forward().z).toBeCloseTo(-1);
    player.teleport({ x: 0, z: 0, yaw: 90 });
    expect(dir(camera).x).toBeCloseTo(1);
    expect(player.heading().x).toBeCloseTo(1);
    expect(player.yawDeg).toBeCloseTo(90);
    player.teleport({ x: 0, z: 0, yaw: 180, pitch: 30 });
    const d = dir(camera);
    expect(d.z).toBeCloseTo(Math.cos((30 * Math.PI) / 180));
    expect(d.y).toBeCloseTo(0.5); // positive pitch looks up
    expect(player.forward().distanceTo(d)).toBeLessThan(1e-6);
    expect(player.pitchDeg).toBeCloseTo(30);
  });

  it('wraps yaw and limits pitch', () => {
    const { player } = setup();
    player.teleport({ x: 0, z: 0, yaw: 450, pitch: 200 });
    expect(player.yawDeg).toBeCloseTo(90);
    expect(player.pitchDeg).toBeCloseTo(89);
    player.setLook(-Math.PI / 2, -3);
    expect(player.yawDeg).toBeCloseTo(270);
    expect(player.pitchDeg).toBeCloseTo(-89);
  });
});

describe('Player: teleport', () => {
  it('without alt stands on the ground in walk mode and asks the controller to snap', () => {
    const ground = { heightAt: (x) => (x > 100 ? 4.5 : 0.15) };
    const { player, camera, log } = setup(ground);
    player.mode = 'fly';
    player.velocity.set(3, 4, 5);
    expect(player.teleport({ x: 10, z: 20, yaw: 45 })).toBe(true);
    expect(player.mode).toBe('walk');
    expect(player.grounded).toBe(true);
    expect(player.position.toArray()).toEqual([10, 0.15, 20]);
    expect(player.velocity.length()).toBe(0);
    expect(camera.position.y).toBeCloseTo(0.15 + EYE_HEIGHT);
    expect(log.map((l) => l[0])).toEqual(['player:mode', 'player:teleport']);
    expect(log[0][1]).toEqual({ mode: 'walk', previous: 'fly' });
    expect(log[1][1]).toMatchObject({ x: 10, y: 0.15, z: 20, mode: 'walk', snap: true });
    expect(log[1][1].yaw).toBeCloseTo(Math.PI / 4);
    player.teleport({ x: 150, z: 0 });
    expect(player.position.y).toBe(4.5);
  });

  it('uses height 0 when there is no ground system (or it has no answer)', () => {
    const a = setup();
    a.player.teleport({ x: 5, z: 5 });
    expect(a.player.position.y).toBe(0);
    const b = setup({ heightAt: () => NaN });
    b.player.teleport({ x: 5, z: 5 });
    expect(b.player.position.y).toBe(0);
  });

  it('alt above 3 m is a flying pose with the camera at world y = alt', () => {
    const { player, camera, log } = setup({ heightAt: () => 2 });
    player.teleport({ x: 0, z: 0, alt: 150, pitch: -20 });
    expect(player.mode).toBe('fly');
    expect(player.grounded).toBe(false);
    expect(camera.position.y).toBeCloseTo(150);
    expect(player.eye().y).toBeCloseTo(150);
    expect(log.at(-1)[1]).toMatchObject({ mode: 'fly', snap: false });
  });

  it('a small alt is an eye height on the ground', () => {
    const { player, camera } = setup({ heightAt: () => 2 });
    player.teleport({ x: 0, z: 0, alt: 1.2 });
    expect(player.mode).toBe('walk');
    expect(player.eyeHeight).toBe(1.2);
    expect(camera.position.y).toBeCloseTo(3.2);
    player.teleport({ x: 0, z: 0, alt: 0 }); // "on the ground", keeps the eye height
    expect(player.eyeHeight).toBe(1.2);
  });

  it('explicit y keeps the mode and does not snap', () => {
    const { player, log } = setup({ heightAt: () => 0 });
    player.teleport({ x: 1, y: 7.5, z: 2 });
    expect(player.position.y).toBe(7.5);
    expect(player.mode).toBe('walk');
    expect(log.at(-1)[1].snap).toBe(false);
    player.teleport({ x: 1, z: 2, alt: 50, mode: 'walk' }); // forced mode wins, no snapping from the air
    expect(player.mode).toBe('walk');
    expect(log.at(-1)[1].snap).toBe(false);
  });

  it('accepts lat/lon, leaves the look alone when it is not given, rejects unusable targets', () => {
    const { player, city, log } = setup();
    player.teleport({ x: 0, z: 0, yaw: 123, pitch: -10 });
    expect(player.teleport({ lat: city.origin.lat + 0.001, lon: city.origin.lon })).toBe(true);
    expect(player.position.z).toBeCloseTo(-111.319, 2);
    expect(player.yawDeg).toBeCloseTo(123);
    expect(player.pitchDeg).toBeCloseTo(-10);
    const n = log.length;
    expect(player.teleport({ x: NaN, z: 0 })).toBe(false);
    expect(player.teleport({})).toBe(false);
    expect(log.length).toBe(n);
  });

  it('teleports to landmarks of the city', () => {
    const { player, city } = setup();
    expect(player.teleportToLandmark('street')).toBe(true);
    expect(player.mode).toBe('walk');
    expect(player.position.z).toBeCloseTo(90, 0);
    expect(player.teleportToLandmark('column')).toBe(true);
    expect(player.mode).toBe('fly');
    const l = city.landmark('column');
    // looking at the landmark
    const to = new Vector3(l.x - player.position.x, 0, l.z - player.position.z).normalize();
    expect(player.heading().dot(to)).toBeGreaterThan(0.999);
    expect(player.teleportToLandmark('atlantis')).toBe(false);
  });

  it('setMode emits player:mode once per change', () => {
    const { player, log } = setup();
    player.setMode('fly');
    player.setMode('fly');
    player.setMode('swim');
    expect(log).toEqual([['player:mode', { mode: 'fly', previous: 'walk' }]]);
  });
});
