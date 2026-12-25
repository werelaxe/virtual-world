/** System `guide`: routes on foot and their contract (src/world/guide.js), on the baked graph of Saint Petersburg. */
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { planRoute, RouteLine, lengthOf } from '../src/world/guide/path.js';
import { createGuide } from '../src/world/guide.js';
import { Ribbon } from '../src/world/guide/ribbon.js';
import underpasses from '../src/cities/spb/underpasses.js';

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const SINGER = { x: 563, z: 389 };
const ELISEEV = { x: 1236, z: 545 };
const MOIKA12 = { x: 299, z: -250 };

describe('RouteLine', () => {
  it('keeps to its stretch where the line passes a place twice', () => {
    const line = new RouteLine(Float32Array.from([0, 0, 100, 0, 100, 40, 0, 40, 0, 5]));
    line.track(10, 0);
    expect(line.along).toBeCloseTo(10);
    line.track(20, 3);
    expect(line.along).toBeCloseTo(20);
    expect(line.off).toBeCloseTo(3);
    line.track(60, 40); // a leap: found elsewhere on the line
    expect(line.along).toBeCloseTo(180);
  });
  it('gives finite points and unit directions', () => {
    const line = new RouteLine(Float32Array.from([0, 0, 10, 0, 10, 10, 9, 10]));
    const p = { x: 0, z: 0, hx: 0, hz: 0 };
    for (let s = -1; s < 24; s += 0.1) {
      line.sample(s, p);
      expect(Number.isFinite(p.x + p.z)).toBe(true);
      expect(Math.hypot(p.hx, p.hz)).toBeCloseTo(1, 3);
    }
  });
});

describe('Ribbon', () => {
  it('follows a kerb with a step, breaks over a drop and stays inside its buffers', () => {
    const ground = { heightAt: (x) => (x > 200 ? -5 : x > 20.3 && x < 30 ? 0 : 0.15) };
    const ribbon = new Ribbon();
    const line = new RouteLine(Float32Array.from([0, 0, 280, 0]));
    ribbon.fill(line, ground, 0, 280, 0.15);
    const rows = ribbon.geometry.drawRange.count / 6 + 1;
    expect(rows).toBeGreaterThan(280);
    let kerb = false;
    for (let r = 0; r < rows; r++) {
      const [x, y] = [ribbon.position[r * 6], ribbon.position[r * 6 + 1]];
      expect(Number.isFinite(x + y)).toBe(true);
      if (x < 200) expect(y).toBeCloseTo(ground.heightAt(x), 2);
      if (Math.abs(x - 20.3) < 0.05) kerb = true;
      if (x > 201) expect(ribbon.uv[r * 6 + 2]).toBe(ribbon.uv[r * 6 + 5]);
    }
    expect(kerb).toBe(true);
    ribbon.dispose();
  });
});

describe.skipIf(!existsSync(FILE))('guide on the real city', () => {
  let nav;
  let ctx;
  let guide;
  let log;
  const said = (type) => log.filter((e) => e[0] === type);

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(gunzipSync(readFileSync(FILE)).toString('utf8'))));
  }, 240000);
  const fresh = (at) => {
    log = [];
    ctx = { world: { nav }, player: { position: { x: at.x, y: 0, z: at.z }, mode: 'walk' }, events: { emit: (type, e) => log.push([type, e]) } };
    guide = createGuide(ctx, underpasses);
  };

  it('plans from the feet to the door, over an underpass where the city has one', () => {
    const r = planRoute(nav, SINGER, ELISEEV, [], underpasses);
    const p = r.points;
    expect(Math.hypot(p[0] - SINGER.x, p[1] - SINGER.z)).toBeLessThan(0.1);
    expect(Math.hypot(p[p.length - 2] - ELISEEV.x, p[p.length - 1] - ELISEEV.z)).toBeLessThan(15);
    expect(r.length).toBeCloseTo(lengthOf(p), 1);
    expect(r.length).toBeLessThan(760); // straight along Nevsky; without the underpass at Sadovaya over 1000 m
    expect(planRoute(nav, SINGER, ELISEEV).length).toBeGreaterThan(900);
  });

  it('sets off straight over an open square, not back to the nearest lane', () => {
    const from = { x: 20, z: 56 }; // where the game begins on Palace Square
    const p = planRoute(nav, from, { x: 640, z: 390 }, [], underpasses).points;
    let k = 2;
    while (Math.hypot(p[k] - from.x, p[k + 1] - from.z) < 20) k += 2;
    expect(Math.atan2(p[k] - from.x, -(p[k + 1] - from.z))).toBeGreaterThan(1.2); // to the arch, east by south
    expect(Math.atan2(p[k] - from.x, -(p[k + 1] - from.z))).toBeLessThan(2.8);
  });

  it('keeps the contract: answer, route, events, arrival', () => {
    fresh(SINGER);
    expect(guide.route).toBe(null);
    const r = guide.setRoute({ to: MOIKA12, label: 'набережная реки Мойки, 12', kind: 'address' });
    expect(r.ok).toBe(true);
    expect(r.points).toBeInstanceOf(Float32Array);
    expect(guide.route).toMatchObject({ label: 'набережная реки Мойки, 12', kind: 'address', to: MOIKA12, length: r.length, left: r.length });
    expect(guide.route.points).toBe(r.points);
    expect(guide.route.seconds).toBeCloseTo(r.length / (5 / 3.6), 1);
    expect(said('guide:route')).toEqual([['guide:route', { label: 'набережная реки Мойки, 12', kind: 'address', length: r.length }]]);

    // walk the line at 5 m/s, ten frames a second
    const line = new RouteLine(r.points);
    const p = { x: 0, z: 0, hx: 0, hz: 0 };
    const v0 = guide.version;
    let t = 0;
    for (; guide.route && t < 600; t += 0.1) {
      line.sample(t * 5, p);
      ctx.player.position.x = p.x;
      ctx.player.position.z = p.z;
      guide.follow(t);
    }
    expect(guide.route).toBe(null);
    expect(guide.version).toBe(v0 + 1); // never planned anew on its own line; the end is one more
    expect(said('guide:arrived')).toEqual([['guide:arrived', { label: 'набережная реки Мойки, 12', kind: 'address', ...MOIKA12 }]]);
    expect(said('guide:cleared')).toEqual([]);
    const progress = said('guide:progress').map((e) => e[1].left);
    expect(progress.length).toBeGreaterThan(20);
    expect(progress.length).toBeLessThanOrEqual(t * 2 + 2);
    expect(progress[progress.length - 1]).toBeLessThan(progress[0]);
  });

  it('plans anew when the player strays, not while flying high, and can be given up', () => {
    fresh(SINGER);
    guide.setRoute({ to: ELISEEV, label: 'Елисеевский магазин' });
    const v = guide.version;
    ctx.player.position.x = 560;
    ctx.player.position.z = 250;
    guide.follow(1, true);
    expect(guide.version).toBe(v);
    guide.follow(2);
    expect(guide.version).toBe(v + 1);
    expect(guide.route.points[0]).toBeCloseTo(560, 0);
    expect(said('guide:route')).toHaveLength(1);
    guide.clear();
    guide.clear();
    expect(guide.route).toBe(null);
    expect(said('guide:cleared')).toHaveLength(1);
  });

  it('goes past the points of via and leaves out those behind when it plans anew', () => {
    fresh(SINGER);
    const via = [{ x: 520, z: 480 }, { x: 299, z: -250 }];
    const r = guide.setRoute({ to: SINGER, via, label: 'Круг', kind: 'walk' });
    expect(r.ok).toBe(true);
    const line = new RouteLine(r.points);
    for (const s of via) {
      line._find(s.x, s.z, 0, line.length);
      expect(line.off).toBeLessThan(40);
    }
    // it ends where it begins: standing there is not an arrival
    guide.follow(0);
    expect(guide.route).not.toBe(null);
  });

  it('answers ok false for no way and keeps the old route', () => {
    fresh(SINGER);
    guide.setRoute({ to: MOIKA12, label: 'a' });
    const route = guide.route;
    expect(guide.setRoute({ to: { x: NaN, z: 0 } }).ok).toBe(false);
    expect(guide.setRoute({ to: { x: 50000, z: 0 } })).toMatchObject({ ok: false, length: 0 });
    expect(guide.route).toBe(route);
    ctx.world.nav = null;
    expect(guide.setRoute({ to: MOIKA12 }).ok).toBe(false);
  });
});
