/**
 * The figures that move along the street and the manners of the walkers (src/sim/people/riders.js, dogs.js,
 * fardots.js, crowd.js): cyclists, scooter riders and couriers keep to the kerb, are in the nav occupancy and
 * stop at red; dogs stay on their leads; walkers pass at arm's length, a guided group keeps its formation,
 * nobody stays on a draw span whose barriers are down; the far specks follow the same densities as the crowd.
 * The real-city parts are skipped without the baked data (public/data/spb).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { ZONE } from '../src/sim/people/demand.js';
import { KIND } from '../src/sim/people/look.js';
import { ROLE } from '../src/sim/people/roles.js';
import { Riders, RIDER, KERB_STRIP, WHEEL_MONTH, SCOOTER_FLEETS, riderDensity, riderShare } from '../src/sim/people/riders.js';
import { dogShare, dogScale, WHY_DOG } from '../src/sim/people/dogs.js';
import { DOG } from '../src/sim/people/gear.js';
import { FarDots, FAR_CELL, FAR_CAP, farExpect, farColor } from '../src/sim/people/fardots.js';
import { DRAW_SPANS, drawClosed } from '../src/world/bridges/schedule.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const gunzipText = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('who rides and who walks a dog (life.md 2.2, 6.5)', () => {
  const fair = { temp: 20, rain: 0, snow: 0 };

  it('puts most cyclists on the Fontanka, most scooters on Nevsky, couriers on the side streets', () => {
    expect(riderDensity(RIDER.CYCLIST, ZONE.EMB, true)).toBeGreaterThan(riderDensity(RIDER.CYCLIST, ZONE.B, false));
    expect(riderDensity(RIDER.CYCLIST, ZONE.B, false)).toBeGreaterThan(riderDensity(RIDER.CYCLIST, ZONE.C, false));
    // a cyclist every 2-3 minutes past a point at 5 m/s: one per 600-900 m
    expect(1 / riderDensity(RIDER.CYCLIST, ZONE.EMB, true)).toBeGreaterThan(550);
    expect(1 / riderDensity(RIDER.CYCLIST, ZONE.EMB, true)).toBeLessThan(950);
    expect(riderDensity(RIDER.SCOOTER, ZONE.N1, false)).toBeGreaterThan(riderDensity(RIDER.SCOOTER, ZONE.C, false));
    expect(riderDensity(RIDER.COURIER, ZONE.C, false)).toBeGreaterThan(riderDensity(RIDER.COURIER, ZONE.NEVA, false));
    for (const kind of [RIDER.CYCLIST, RIDER.SCOOTER, RIDER.COURIER]) {
      expect(riderDensity(kind, ZONE.GARDEN, false)).toBe(0);
      expect(riderDensity(kind, ZONE.SQUARE, false)).toBe(0);
    }
  });

  it('takes bicycles and scooters off the streets from November to March and in rain; couriers ride all year', () => {
    expect(WHEEL_MONTH).toHaveLength(12);
    expect(WHEEL_MONTH[0]).toBe(0);
    expect(WHEEL_MONTH[6]).toBe(1);
    for (const kind of [RIDER.CYCLIST, RIDER.SCOOTER]) {
      expect(riderShare(kind, 18, 190, fair)).toBeGreaterThan(0.9);
      expect(riderShare(kind, 18, 15, { temp: -8, rain: 0, snow: 0 })).toBe(0);
      expect(riderShare(kind, 18, 350, { temp: -3, rain: 0, snow: 0 })).toBe(0);
      expect(riderShare(kind, 18, 190, { temp: 14, rain: 0.7, snow: 0 })).toBeLessThan(0.2);
      expect(riderShare(kind, 4, 240, fair)).toBeLessThan(0.1);
      // April and October: some
      expect(riderShare(kind, 18, 105, { temp: 9, rain: 0, snow: 0 })).toBeGreaterThan(0.2);
      expect(riderShare(kind, 18, 105, { temp: 9, rain: 0, snow: 0 })).toBeLessThan(0.8);
    }
    // meal times in full, a third between them, in January too
    expect(riderShare(RIDER.COURIER, 13, 190, fair)).toBe(1);
    expect(riderShare(RIDER.COURIER, 19, 190, fair)).toBe(1);
    expect(riderShare(RIDER.COURIER, 16, 190, fair)).toBeCloseTo(0.34, 2);
    expect(riderShare(RIDER.COURIER, 13, 15, { temp: -8, rain: 0, snow: 0 })).toBeGreaterThan(0.2);
    expect(riderShare(RIDER.COURIER, 13, 190, { temp: 14, rain: 1, snow: 0 })).toBeGreaterThan(0.5);
    expect(SCOOTER_FLEETS).toHaveLength(3);
  });

  it('walks dogs on the ordinary streets morning and evening, never along Nevsky', () => {
    expect(dogShare(ZONE.C, 8)).toBeCloseTo(1 / 12, 5);
    expect(dogShare(ZONE.C, 20)).toBeCloseTo(1 / 12, 5);
    expect(dogShare(ZONE.C, 14)).toBeCloseTo(1 / 40, 5);
    expect(dogShare(ZONE.D, 20)).toBe(dogShare(ZONE.C, 20));
    expect(dogShare(ZONE.GARDEN, 20)).toBe(dogShare(ZONE.C, 20));
    expect(dogShare(ZONE.B, 20)).toBeCloseTo(1 / 24, 5);
    expect(dogShare(ZONE.C, 3)).toBeLessThan(dogShare(ZONE.C, 14));
    for (const z of [ZONE.N1, ZONE.N2, ZONE.N3, ZONE.A, ZONE.PEDESTRIAN]) expect(dogShare(z, 20)).toBe(0);
    // three sizes: small 0.25-0.35 m at the shoulder, medium 0.45-0.55, large 0.55-0.65; small ones the most
    const sizes = [0, 0, 0];
    for (let k = 0; k < 200; k++) {
      const h = dogScale((k + 0.5) / 200) * DOG.back;
      expect(h).toBeGreaterThanOrEqual(0.25);
      expect(h).toBeLessThanOrEqual(0.65);
      expect(h > 0.3501 && h < 0.4499).toBe(false);
      sizes[h < 0.4 ? 0 : h < 0.55 ? 1 : 2]++;
    }
    expect(sizes[0]).toBeGreaterThan(sizes[1]);
    expect(sizes[1]).toBeGreaterThan(sizes[2]);
    expect(sizes[2]).toBeGreaterThan(10);
    expect(WHY_DOG).toBe(14);
  });

  it('counts and colours the far specks', () => {
    expect(farExpect(40, 100, 0.5)).toBe(20);
    expect(farExpect(40, 25, 1)).toBe(10);
    expect(farExpect(0, 100, 1)).toBe(0);
    expect(farExpect(-3, 100, 1)).toBe(0);
    expect(FAR_CELL).toBe(250);
    expect(FAR_CAP).toBeGreaterThanOrEqual(4000);
    const c = [0, 0, 0];
    const lum = (day) => {
      let s = 0;
      const seen = new Set();
      for (let k = 0; k < 400; k++) {
        farColor((k + 0.5) / 400, day, c, 0);
        for (const v of c) {
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(255);
        }
        seen.add(c.join(','));
        s += 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
      }
      return { mean: s / 400, kinds: seen.size };
    };
    const jan = lum(15);
    const jul = lum(190);
    // dark coats in winter, light shirts and dresses among them in summer
    expect(jan.kinds).toBeGreaterThanOrEqual(12);
    expect(jul.kinds).toBeGreaterThan(jan.kinds);
    expect(jul.mean).toBeGreaterThan(jan.mean + 15);
    expect(jan.mean).toBeLessThan(110);
  });
});

describe.skipIf(!have)('riders, dogs and walkers on the real city', () => {
  let nav;
  let places;
  const chunks = new Map();
  const read = new Set();
  const tileData = (i, j) => {
    const k = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
    if (!chunks.has(k)) {
      const f = `${DATA}chunks/${k}.vwz`;
      chunks.set(k, existsSync(f) ? JSON.parse(gunzipText(readFileSync(f))) : null);
    }
    const c = chunks.get(k);
    return c ? c.tiles[`${i}_${j}`] : null;
  };
  const need = (x, z, r) => {
    for (let j = Math.floor((-z - r) / 250); j <= Math.floor((-z + r) / 250); j++) {
      for (let i = Math.floor((x - r) / 250); i <= Math.floor((x + r) / 250); i++) {
        const k = `${i}_${j}`;
        if (read.has(k)) continue;
        read.add(k);
        const d = tileData(i, j);
        if (d) places.addTile(k, i, j, d);
      }
    }
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(gunzipText(readFileSync(DATA + 'nav.vwz')))));
    places = new Places({ city: { id: 'spb', landmarks: [] } });
  }, 60000);

  /** A crowd at planar (e, n); `o`: `{temp, rain, density, max, distance, tiles}`. */
  function make(e, n, hour, day, o = {}) {
    const S = { 'pedestrians.density': o.density === undefined ? 0.6 : o.density, 'pedestrians.distance': o.distance || 220, 'pedestrians.max': o.max || 1200 };
    const env = { time: hour, dayOfYear: day, night: 0 };
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: { nav, weather: { temperature: o.temp === undefined ? 20 : o.temp, rain: o.rain || 0, snow: 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } } },
      env,
      settings: { get: (k) => S[k] },
      player: { position: { x: e, y: 0.15, z: -n } },
    };
    need(e, -n, o.tiles || 330);
    return { crowd: new Crowd(ctx, places), ctx, env };
  }

  it('rides the Fontanka in July: in the occupancy, at the kerb, behind the stop line on red', () => {
    const { crowd, ctx } = make(1566, -640, 18, 172, { density: 0.3, max: 400, tiles: 400 });
    const riders = new Riders(ctx, crowd);
    const g = nav.streets;
    const sig = nav.signals;
    const occ = nav.occupancy;
    const lead = nav.createLeaderInfo();
    const dt = 1 / 30;
    let ranRed = 0;
    let minGap = 99;
    let peak = 0;
    let moving = 0;
    let samples = 0;
    let offRoad = 0;
    let strip = 0;
    const kinds = new Set();
    const before = [];
    for (let f = 0; f < 150 * 30; f++) {
      sig.time += dt;
      occ.time += dt;
      if (f % 3 === 0) crowd.update(dt * 3);
      before.length = 0;
      for (const r of riders.pool) before.push(r.live && !r.cur.onConn ? { de: r.cur.de, toStop: r.cur.toStop(), st: sig.vehicle(r.cur.de) } : null);
      riders.update(dt);
      peak = Math.max(peak, riders.count);
      riders.pool.forEach((r, i) => {
        if (!r.live) return;
        kinds.add(r.kind);
        // every rider is a mover of the nav occupancy, so cars and buses see it
        expect(r.occ).toBeGreaterThanOrEqual(0);
        const b = before[i];
        if (b && b.toStop > 0.05 && (b.st === 3 || b.st === 4) && (r.cur.onConn || r.cur.de !== b.de || r.cur.toStop() < -0.05)) ranRed++;
        if (occ.leader(r.cur.occDe, r.strip ? KERB_STRIP : r.cur.occLane, r.cur.occS, r.occ, lead)) minGap = Math.min(minGap, lead.gap);
        if (f % 15 === 0) {
          samples++;
          if (r.v > 1) moving++;
          if (r.strip) strip++;
          const blk = places.blockedAt(r.x, r.z);
          if (blk === BLOCK.BUILDING || blk === BLOCK.WATER || blk === BLOCK.LAWN) offRoad++;
          expect(r.v).toBeLessThan(9);
        }
      });
    }
    const st = riders.stats();
    expect(peak).toBeGreaterThanOrEqual(4);
    expect(peak).toBeLessThanOrEqual(64);
    expect(kinds.size).toBeGreaterThanOrEqual(2);
    expect(ranRed).toBe(0);
    expect(minGap).toBeGreaterThan(0.6);
    expect(moving / samples).toBeGreaterThan(0.5);
    // most of the time there is room beside the cars: the kerb strip (bridges and narrow lanes take the lane)
    expect(strip / samples).toBeGreaterThan(0.5);
    expect(offRoad / samples).toBeLessThan(0.02);
    expect(st.redStops).toBeGreaterThan(0);
    // the figures and their machines go to the renderers as records, not as objects
    let people = 0;
    const things = {};
    riders.draw({ put: () => people++, putRecord: () => people++, add: () => people++ }, { put: (kind) => (things[kind] = (things[kind] || 0) + 1) });
    expect((things.bike || 0) + (things.scooter || 0)).toBe(riders.count);
    riders.dispose();
    expect(riders.count).toBe(0);
  }, 240000);

  it('leaves the bicycles and scooters at home in January', () => {
    const { crowd, ctx } = make(1566, -640, 18, 15, { density: 0.3, max: 400, temp: -8, tiles: 400 });
    const riders = new Riders(ctx, crowd);
    let wheels = 0;
    for (let f = 0; f < 40 * 30; f++) {
      if (f % 3 === 0) crowd.update(0.1);
      riders.update(1 / 30);
      for (const r of riders.pool) if (r.live && r.kind !== RIDER.COURIER) wheels++;
    }
    expect(wheels).toBe(0);
    riders.dispose();
  }, 120000);

  it('keeps every dog on its lead, off the walls, beside a walker of an ordinary street', () => {
    const { crowd } = make(1900, -900, 20, 172);
    const D = crowd.dogs;
    let far = 0;
    let wall = 0;
    let samples = 0;
    let halts = 0;
    for (let f = 0; f < 45 * 30; f++) {
      crowd.update(1 / 30);
      if (f % 6) continue;
      for (let k = 0; k < D.n; k++) {
        const i = D.owner[k];
        samples++;
        expect(crowd.role[i]).toBe(ROLE.DOG_WALKER);
        const d = Math.hypot(D.x[k] - crowd.x[i], D.z[k] - crowd.z[i]);
        if (d > D.len[k] + 0.35) far++;
        if (places.blockedAt(D.x[k], D.z[k]) === BLOCK.BUILDING) wall++;
        if (D.halt[k]) halts++;
        expect(D.sit[k]).toBeGreaterThanOrEqual(0);
        expect(D.sit[k]).toBeLessThanOrEqual(1);
      }
    }
    expect(D.n).toBeGreaterThanOrEqual(5);
    let walkers = 0;
    for (let i = 0; i < crowd.cap; i++) if (crowd.mode[i] === MODE.WALK || crowd.mode[i] === MODE.STAND) walkers++;
    // 1 in 12 of the lone walkers of the side streets at this hour: between 1 in 40 and 1 in 8 of everybody
    expect(walkers / D.n).toBeGreaterThan(8);
    expect(walkers / D.n).toBeLessThan(40);
    expect(far / samples).toBeLessThan(0.01);
    expect(wall / samples).toBeLessThan(0.03);
    // they stop to sniff now and then
    expect(halts).toBeGreaterThan(0);
    // the dog and the lead are drawn with the walker: two things per dog
    const things = {};
    D.draw({ put: (kind) => (things[kind] = (things[kind] || 0) + 1) }, 1e6);
    expect((things.dog || 0) + (things.dogSit || 0)).toBe(D.n);
    expect(things.lead).toBe(D.n);
    // fewer in the afternoon
    const noon = make(1900, -900, 14, 172).crowd;
    for (let f = 0; f < 60; f++) noon.update(1 / 30);
    let w2 = 0;
    for (let i = 0; i < noon.cap; i++) if (noon.mode[i] === MODE.WALK || noon.mode[i] === MODE.STAND) w2++;
    expect(noon.dogs.n / Math.max(1, w2)).toBeLessThan((D.n / walkers) * 0.7);
  }, 240000);

  it('lets walkers pass one another at arm\'s length on a busy pavement', () => {
    const { crowd } = make(300, -170, 18, 172, { max: 700, distance: 170 });
    const dt = 1 / 30;
    for (let k = 0; k < 300; k++) crowd.update(dt);
    const least = new Map();
    const walking = (i) => crowd.mode[i] === MODE.WALK && crowd.v[i] > 0.3;
    let speed = 0;
    let n = 0;
    for (let f = 0; f < 40 * 30; f++) {
      crowd.update(dt);
      if (f % 3) continue;
      const idx = [];
      for (let i = 0; i < crowd.cap; i++) if (walking(i)) idx.push(i);
      for (const i of idx) {
        speed += crowd.v[i];
        n++;
      }
      for (let a = 0; a < idx.length; a++) {
        const i = idx[a];
        for (let b = a + 1; b < idx.length; b++) {
          const j = idx[b];
          const dx = crowd.x[i] - crowd.x[j];
          const dz = crowd.z[i] - crowd.z[j];
          const d2 = dx * dx + dz * dz;
          if (d2 > 1) continue;
          // people of one company walk shoulder to shoulder
          if (crowd.leader[i] === j || crowd.leader[j] === i || (crowd.leader[i] >= 0 && crowd.leader[i] === crowd.leader[j])) continue;
          if (crowd.hx[i] * crowd.hx[j] + crowd.hz[i] * crowd.hz[j] > -0.3) continue;
          const key = `${i}:${j}:${crowd.gen[i]}:${crowd.gen[j]}`;
          const d = Math.sqrt(d2);
          const m = least.get(key);
          if (m === undefined || d < m) least.set(key, d);
        }
      }
    }
    let close = 0;
    let sum = 0;
    for (const d of least.values()) {
      sum += d;
      if (d < 0.62) close++;
    }
    expect(least.size).toBeGreaterThan(100);
    // two thirds of the oncoming pairs brushed shoulders before; now few do, and the usual distance is 0.8 m
    expect(close / least.size).toBeLessThan(0.15);
    expect(sum / least.size).toBeGreaterThan(0.74);
    // and they keep walking: no shuffling queue
    expect(speed / n).toBeGreaterThan(0.8);
  }, 240000);

  it('walks a guided group in a compact formation behind its guide from the first seconds', () => {
    const { crowd } = make(30, -44, 13, 172);
    crowd.update(1 / 30);
    const guides = [];
    for (let i = 0; i < crowd.cap; i++) if (crowd.mode[i] === MODE.WALK && crowd.kind[i] === KIND.GUIDE) guides.push(i);
    expect(guides.length).toBeGreaterThan(0);
    const shape = (g) => {
      const backs = [];
      const sides = [];
      for (let j = 0; j < crowd.cap; j++) {
        if (crowd.mode[j] === MODE.FREE || crowd.leader[j] !== g) continue;
        const dx = crowd.x[j] - crowd.x[g];
        const dz = crowd.z[j] - crowd.z[g];
        backs.push(-(dx * crowd.hx[g] + dz * crowd.hz[g]));
        sides.push(dx * -crowd.hz[g] + dz * crowd.hx[g]);
      }
      return { backs, sides };
    };
    const gen = guides.map((g) => crowd.gen[g]);
    let t = 0;
    let checked = 0;
    for (const until of [3, 8]) {
      while (t < until) {
        crowd.update(1 / 30);
        t += 1 / 30;
      }
      guides.forEach((g, q) => {
        if (crowd.gen[g] !== gen[q] || crowd.mode[g] !== MODE.WALK || crowd.cursors[g].onStep) return;
        const { backs, sides } = shape(g);
        if (backs.length < 6) return;
        checked++;
        const n = backs.length;
        // behind the guide, not strung out: 2-3 abreast takes about 0.9 m a row
        const far = Math.max(...backs);
        expect(far).toBeLessThan(2.5 + (n / 2) * 1.3);
        expect(Math.min(...backs)).toBeGreaterThan(-1);
        // a group, not a diagonal file: the rows do not drift sideways as they go back
        const mb = backs.reduce((a, b) => a + b, 0) / n;
        const ms = sides.reduce((a, b) => a + b, 0) / n;
        let sbb = 0;
        let sbs = 0;
        for (let k = 0; k < n; k++) {
          sbb += (backs[k] - mb) ** 2;
          sbs += (backs[k] - mb) * (sides[k] - ms);
        }
        expect(Math.abs(sbs / Math.max(1e-6, sbb))).toBeLessThan(0.35);
        expect(Math.max(...sides) - Math.min(...sides)).toBeLessThan(3.2);
      });
    }
    expect(checked).toBeGreaterThan(0);
  }, 120000);

  it('empties the lifting part of Palace Bridge before the leaves rise and lets nobody past the barriers', () => {
    const sp = DRAW_SPANS.find((s) => s.name === 'Дворцовый мост');
    const len = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0);
    const ux = (sp.x1 - sp.x0) / len;
    const uz = (sp.z1 - sp.z0) / len;
    const zone = (x, z, pad) => {
      const t = (x - sp.x0) * ux + (z - sp.z0) * uz;
      const d = (z - sp.z0) * ux - (x - sp.x0) * uz;
      return t > -pad && t < len + pad && Math.abs(d) < sp.hw + 1.5;
    };
    const { crowd, env } = make((sp.x0 + sp.x1) / 2, -(sp.z0 + sp.z1) / 2, 1 + 1 / 60, 173, { density: 1, temp: 18, tiles: 400 });
    const count = () => {
      let on = 0;
      let gate = 0;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] === MODE.FREE) continue;
        if (zone(crowd.x[i], crowd.z[i], 0)) on++;
        else if (zone(crowd.x[i], crowd.z[i], 13)) gate++;
      }
      return { on, gate };
    };
    const run = (seconds) => {
      for (let f = 0; f < seconds * 30; f++) {
        crowd.update(1 / 30);
        env.time += 1 / 30 / 3600;
      }
    };
    // 01:01-01:04: open to walkers, people cross
    expect(drawClosed(sp.name, env.time, 173)).toBe(false);
    let seen = 0;
    for (let k = 0; k < 6; k++) {
      run(30);
      seen += count().on;
    }
    expect(seen).toBeGreaterThan(0);
    // 01:05 the barriers come down (five minutes before the leaves rise at 01:10)
    run(90);
    expect(drawClosed(sp.name, env.time, 173)).toBe(true);
    // within a minute and a half the walkers are off; from then on nobody is on it or between barrier and leaf
    run(60);
    for (let k = 0; k < 8; k++) {
      run(30);
      const c = count();
      expect(c.on).toBe(0);
      expect(c.gate).toBe(0);
    }
    expect(env.time).toBeGreaterThan(1 + 10 / 60);
  }, 240000);

  it('fills the far cells along the avenues and the squares, thins them at night and in winter', () => {
    const fill = (hour, day, temp) => {
      const { crowd, ctx } = make(0, 0, hour, day, { temp });
      for (let k = 0; k < 10; k++) crowd.update(1 / 30);
      const far = new FarDots(ctx, crowd, { headless: true });
      const shown = far.flush();
      return { far, shown, st: far.stats() };
    };
    const jul = fill(18, 172, 20);
    expect(jul.st.pending).toBe(0);
    expect(jul.st.cells).toBeGreaterThan(80);
    expect(jul.shown).toBeGreaterThan(3000);
    expect(jul.shown).toBeLessThanOrEqual(FAR_CAP);
    expect(jul.st.scale).toBeGreaterThan(0.2);
    expect(jul.st.scale).toBeLessThanOrEqual(1);
    // every speck is a finite point at head height above ground one can walk on, within the distance
    const p = jul.far.pos;
    let bad = 0;
    let palace = 0;
    for (let k = 0; k < jul.shown; k++) {
      const x = p[3 * k];
      const y = p[3 * k + 1];
      const z = p[3 * k + 2];
      if (!Number.isFinite(x + y + z) || y < -3 || y > 25 || Math.hypot(x, z) > jul.far.distance + FAR_CELL) bad++;
      if (Math.hypot(x, z) < 110) palace++;
    }
    expect(bad).toBe(0);
    // Palace Square is not empty from the air
    expect(palace).toBeGreaterThan(30);
    // the cells of Nevsky hold more than the cells of the back streets
    const per = new Map();
    for (const c of jul.far.cells.values()) per.set(c.key, c.n);
    const at = (e, n) => per.get(FarDots.key(e, -n)) || 0;
    expect(at(1125, -625)).toBeGreaterThan(3 * at(1125, 875));
    expect(at(375, -375)).toBeGreaterThan(at(-1125, -1125));
    // the same call twice gives the same specks
    const again = fill(18, 172, 20);
    expect(again.shown).toBe(jul.shown);
    for (let k = 0; k < 300; k++) expect(again.far.pos[k]).toBe(jul.far.pos[k]);
    // a January night: a twentieth of the summer evening
    const jan = fill(3, 15, -8);
    expect(jan.st.dots).toBeLessThan(jul.st.dots * 0.12);
    // the setting: none at 0
    const off = make(0, 0, 18, 172);
    const none = new FarDots(off.ctx, off.crowd, { headless: true });
    none.density = 0;
    expect(none.flush()).toBe(0);
    none.update(1 / 30);
    expect(none.stats().shown).toBe(0);
    jul.far.dispose();
  }, 240000);
});
