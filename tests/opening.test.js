import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { FlightPath, FlightClock, Pace, defaultKeys, ease, newPose } from '../src/world/opening/path.js';
import opening, { cityReady, plainStart, streetReady } from '../src/world/opening.js';
import way from '../src/cities/spb/opening.js';
import { parseParams } from '../src/core/params.js';
import { Events } from '../src/core/events.js';
import { Settings } from '../src/core/settings.js';
import { Player } from '../src/core/player.js';
import { PerspectiveCamera } from 'three';

const manifest = JSON.parse(readFileSync(new URL('../public/data/spb/manifest.json', import.meta.url), 'utf8'));
const M_LAT = 111400;
const spawn = {
  x: (manifest.spawn.lon - manifest.origin.lon) * 111320 * Math.cos((manifest.origin.lat * Math.PI) / 180),
  z: -(manifest.spawn.lat - manifest.origin.lat) * M_LAT,
};
const END = { x: spawn.x, y: 1.85, z: spawn.z, yaw: ((manifest.spawn.yaw || 0) * Math.PI) / 180, pitch: 0 };

/** Highest baked roof under a point with some room round it. */
function roofs() {
  const far = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/spb/far.vwz', import.meta.url))));
  const T = manifest.tileSize;
  const list = [];
  for (const key in far.tiles) {
    const [i, j] = key.split('_').map(Number);
    if (Math.abs(i) > 6 || Math.abs(j) > 6) continue;
    for (const b of far.tiles[key]) {
      const rings = b.p.map((r) => r.map((v, k) => v / 100 + (k % 2 ? j : i) * T));
      const xs = rings[0].filter((_, k) => !(k % 2)), ys = rings[0].filter((_, k) => k % 2);
      list.push({ rings, h: b.h, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
  }
  // not a building of the map: the Alexander Column with its angel (47.5 m)
  list.push({ rings: [[-4, -4, 4, -4, 4, 4, -4, 4]], h: 47.5, box: [-4, -4, 4, 4] });
  const distance = (rings, x, y) => {
    let inside = false, best = Infinity;
    for (const r of rings) {
      for (let a = 0, p = r.length - 2; a < r.length; p = a, a += 2) {
        if (r[a + 1] > y !== r[p + 1] > y && x < ((r[p] - r[a]) * (y - r[a + 1])) / (r[p + 1] - r[a + 1]) + r[a]) inside = !inside;
        const ex = r[a] - r[p], ey = r[a + 1] - r[p + 1];
        const t = Math.max(0, Math.min(1, ((x - r[p]) * ex + (y - r[p + 1]) * ey) / (ex * ex + ey * ey || 1)));
        best = Math.min(best, Math.hypot(x - r[p] - ex * t, y - r[p + 1] - ey * t));
      }
    }
    return inside ? 0 : best;
  };
  return (x, y, room) => {
    let h = 0;
    for (const b of list) {
      if (b.h <= h || x < b.box[0] - room || x > b.box[2] + room || y < b.box[1] - room || y > b.box[3] + room) continue;
      if (distance(b.rings, x, y) <= room) h = b.h;
    }
    return h;
  };
}

describe('the way down', () => {
  const path = new FlightPath(way.keys, END);
  const p = newPose();

  it('ends exactly in the eyes of the player, level and at rest', () => {
    path.at(1, p);
    expect(p.x).toBeCloseTo(END.x, 6);
    expect(p.y).toBeCloseTo(END.y, 6);
    expect(p.z).toBeCloseTo(END.z, 6);
    expect(Math.atan2(Math.sin(p.yaw - END.yaw), Math.cos(p.yaw - END.yaw))).toBeCloseTo(0, 8);
    expect(p.pitch).toBeCloseTo(END.pitch, 8);
    expect(p.roll).toBeCloseTo(0, 8);
    const q = path.at(1 - 1 / (60 * way.seconds), newPose());
    expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(0.01);
    expect(Math.abs(p.yaw - q.yaw)).toBeLessThan(1e-3);
  });

  it('starts over the Neva and is the way of the place where the walk starts', () => {
    expect(Math.hypot(spawn.x - way.near.e, -spawn.z - way.near.n)).toBeLessThan(way.near.within);
    path.at(0, p);
    expect(p.x).toBeCloseTo(way.keys[0].e, 6);
    expect(p.y).toBeGreaterThan(200);
  });

  it('only goes down, never jumps, and turns gently', () => {
    let a = path.at(0, newPose());
    let worst = 0, turn = 0;
    const N = 60 * way.seconds;
    for (let k = 1; k <= N; k++) {
      const b = path.at(k / N, newPose());
      expect(b.y).toBeLessThanOrEqual(a.y + 1e-9);
      expect(b.y).toBeGreaterThanOrEqual(END.y - 1e-9);
      worst = Math.max(worst, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
      turn = Math.max(turn, Math.abs(b.yaw - a.yaw));
      expect(Math.abs(b.roll)).toBeLessThan(0.08);
      a = b;
    }
    expect(worst * 60).toBeLessThan(420); // m/s at the quickest
    expect((turn * 60 * 180) / Math.PI).toBeLessThan(60); // degrees a second
  });

  it('keeps clear of every roof, the spire of the Admiralty and the Column', () => {
    const roof = roofs();
    let least = Infinity;
    for (let k = 0; k <= 800; k++) {
      path.at(k / 800, p);
      const room = Math.min(25, 4 + p.y * 0.25);
      const h = roof(p.x, -p.z, room);
      if (h > 0) least = Math.min(least, p.y - h);
    }
    expect(least).toBeGreaterThan(20);
  });

  it('has a way down for any other place', () => {
    const end = { x: 100, y: 2, z: -50, yaw: 2, pitch: 0.1 };
    const q = new FlightPath(defaultKeys(end), end);
    let y = Infinity;
    for (let k = 0; k <= 100; k++) {
      q.at(k / 100, p);
      expect(p.y).toBeLessThanOrEqual(y + 1e-9);
      y = p.y;
    }
    expect([p.x, p.y, p.z, p.pitch].map((v) => +v.toFixed(6))).toEqual([100, 2, -50, 0.1]);
  });
});

describe('the time of the flight', () => {
  it('eases from rest to rest, monotone', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    for (let k = 1; k <= 200; k++) expect(ease(k / 200)).toBeGreaterThanOrEqual(ease((k - 1) / 200));
  });

  it('takes its seconds when the street is there', () => {
    const c = new FlightClock({ seconds: 8 });
    let n = 0;
    while (c.step(1 / 60, true) < 1) n++;
    expect(n / 60).toBeCloseTo(8, 0);
    expect(c.waited).toBe(0);
  });

  it('waits high for a late street, goes on when it comes, never back', () => {
    const c = new FlightClock({ seconds: 8, hold: 0.26, patience: 25 });
    let last = 0;
    for (let k = 0; k < 60 * 12; k++) {
      const t = c.step(1 / 60, false);
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
    expect(last).toBeLessThan(0.26);
    expect(last).toBeGreaterThan(0.2);
    let n = 0;
    while (c.step(1 / 60, true) < 1 && n < 6000) n++;
    expect(n / 60).toBeLessThan(8);
  });

  it('waits also when every frame takes seconds', () => {
    for (const dt of [0.4, 1.6, 3]) {
      const c = new FlightClock({ seconds: 8, hold: 0.26, patience: 25 });
      for (let t = 0; t < 20; t += dt) c.step(dt, false);
      expect(c.tau).toBeLessThan(0.26);
    }
  });

  it('has patience as long as the street keeps coming, but not for ever', () => {
    const c = new FlightClock({ seconds: 8, hold: 0.26, patience: 5, longest: 30 });
    let t = 0;
    for (; t < 25; t += 0.1) {
      if (Math.round(t * 10) % 30 === 0) c.progress();
      c.step(0.1, false);
    }
    expect(c.tau).toBeLessThan(0.26);
    for (; t < 50; t += 0.1) {
      c.progress();
      c.step(0.1, false);
    }
    expect(c.tau).toBe(1);
  });

  it('keeps real time on a slow machine, but swallows one long frame', () => {
    const p = new Pace();
    p.start(0);
    let sum = 0;
    for (let k = 1; k <= 30; k++) sum += p.step(0.1, k * 0.4);
    expect(sum).toBeGreaterThan(10.5);
    expect(sum).toBeLessThanOrEqual(12);
    const q = new Pace();
    q.start(0);
    let t = 0;
    for (let k = 0; k < 60; k++) q.step(1 / 60, (t += 1 / 60));
    expect(q.step(0.1, (t += 1.5))).toBeLessThan(0.2);
    expect(q.step(1 / 60, (t += 1 / 60))).toBeCloseTo(1 / 60, 3);
  });

  it('lands at last even if the street never comes', () => {
    const c = new FlightClock({ seconds: 8, hold: 0.26, patience: 5 });
    let n = 0;
    while (c.step(0.05, false) < 1 && n < 2000) n++;
    expect(c.tau).toBe(1);
    expect(n * 0.05).toBeLessThan(18);
  });
});

describe('the system', () => {
  async function world(query = '', o = {}) {
    const events = new Events();
    const settings = new Settings({ events, persist: false });
    const camera = new PerspectiveCamera(70, 1, 0.2, 1000);
    const w = { ground: { heightAt: () => 0.15 }, tiles: { stats: { nearReadyMs: 1, nearPending: 0 } } };
    const city = { id: 'spb', toWorld: () => ({ x: 0, z: 0 }) };
    const player = new Player({ camera, events, city, world: w });
    player.teleport({ x: spawn.x, z: spawn.z, yaw: 0, pitch: 0 });
    const ctx = { events, settings, camera, city, player, world: w, params: parseParams(query), ui: { state: { phase: 'start' } } };
    await opening.init(ctx);
    if (o.off) settings.set('ui.opening', false);
    const frame = (dt = 1 / 60) => {
      player.syncCamera(); // the controller
      opening.update(dt, ctx);
    };
    frame();
    return { ctx, frame, end: () => opening.dispose() };
  }

  it('is over the river behind the start screen and streams the street', async () => {
    const t = await world();
    expect(t.ctx.world.opening.state).toBe('sky');
    expect(t.ctx.camera.position.y).toBeGreaterThan(150);
    expect(t.ctx.world.viewFocus.position.x).toBeCloseTo(spawn.x, 3);
    t.end();
    expect(t.ctx.world.viewFocus).toBe(null);
  });

  it('hands over without a jump', async () => {
    const t = await world();
    const ended = [];
    t.ctx.events.on('opening:end', (e) => ended.push(e));
    expect(t.ctx.world.opening.play()).toBe(true);
    const cam = t.ctx.camera;
    let was = cam.position.clone(), n = 0;
    while (!ended.length && n++ < 1000) {
      was = cam.position.clone();
      t.frame();
    }
    expect(ended[0].skipped).toBe(false);
    expect(cam.position.distanceTo(was)).toBeLessThan(0.01);
    expect(cam.position.distanceTo(t.ctx.player.eye())).toBeLessThan(1e-9);
    expect(cam.rotation.z).toBe(0);
    expect(t.ctx.world.viewFocus).toBe(null);
    expect(t.ctx.world.opening.play()).toBe(false); // once
    t.end();
  });

  it('is skipped to the street at once', async () => {
    const t = await world();
    t.ctx.world.opening.play();
    for (let k = 0; k < 60; k++) t.frame();
    let end = null;
    t.ctx.events.on('opening:end', (e) => (end = e));
    t.ctx.world.opening.skip();
    expect(end.skipped).toBe(true);
    expect(t.ctx.camera.position.distanceTo(t.ctx.player.eye())).toBeLessThan(1e-9);
    t.end();
  });

  it('waits for the street', async () => {
    const t = await world();
    t.ctx.world.tiles.stats.nearPending = 3;
    t.ctx.world.opening.play();
    for (let k = 0; k < 60 * 12; k++) t.frame();
    expect(t.ctx.world.opening.state).toBe('fall');
    expect(t.ctx.camera.position.y).toBeGreaterThan(100);
    t.end();
  });

  it('stays away from a kept place, pictures, the setting and a teleport', async () => {
    for (const q of ['pos=59.93,30.31', 'at=isaac', 'shot=1', '#pos=59.9,30.3']) {
      expect(plainStart(q[0] === '#' ? parseParams('', q) : parseParams(q)), q).toBe(false);
    }
    expect(plainStart(parseParams('time=21&quality=high'))).toBe(true);
    let t = await world('', { off: true });
    expect(t.ctx.world.opening.state).toBe('off');
    expect(t.ctx.camera.position.y).toBeLessThan(3);
    t.end();
    t = await world();
    t.ctx.player.teleport({ x: 500, z: 500 });
    t.frame();
    expect(t.ctx.world.opening.play()).toBe(false);
    expect(t.ctx.camera.position.x).toBe(500);
    t.end();
    expect(streetReady({})).toBe(true);
    expect(cityReady({ far: { stats: { built: 0, missing: 0 } } })).toBe(false);
    expect(cityReady({ far: { stats: { built: 40, missing: 2 } } })).toBe(false);
    expect(cityReady({ far: { stats: { built: 40, missing: 0 } } })).toBe(true);
  });
});
