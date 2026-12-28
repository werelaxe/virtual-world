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
import { DE } from '../src/sim/nav/const.js';
import { Crowd, MODE, paveMost } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { ZONE } from '../src/sim/people/demand.js';
import { KIND, STRIDE, LAYOUT, ARM } from '../src/sim/people/look.js';
import { FEAT, REGION } from '../src/sim/people/model.js';
import { ACT } from '../src/sim/people/rig.js';
import { ROLE } from '../src/sim/people/roles.js';
import { Riders, RIDER, KERB_STRIP, WHEEL_MONTH, SCOOTER_FLEETS, riderDensity, riderShare } from '../src/sim/people/riders.js';
import { dogShare, dogScale, WHY_DOG } from '../src/sim/people/dogs.js';
import { DOG } from '../src/sim/people/gear.js';
import { FarDots, FAR_CELL, FAR_CAP, farExpect, farColor } from '../src/sim/people/fardots.js';
import { drawClosed } from '../src/world/bridges/schedule.js';
import { DRAW_SPANS } from '../src/cities/spb/bridges.js';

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
          // (the deck of Anichkov Bridge is over water)
          if (blk === BLOCK.BUILDING || blk === BLOCK.LAWN) offRoad++;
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
    // where there is room beside the cars they keep to the kerb strip; past parked cars and on narrow lanes
    // they take the lane (17.5 % of the samples before the embankments got their parked rows and those who read a phone slowed
    // down, 14.3 % since)
    expect(strip / samples).toBeGreaterThan(0.12);
    expect(strip / samples).toBeLessThan(1);
    expect(offRoad / samples).toBeLessThan(0.02);
    expect(st.redStops).toBeGreaterThan(0);
    // the figures and their machines go to the renderers as records, not as objects
    const R = {
      lods: [0, 1, 2, 3].map(() => ({ count: 0, capacity: 64, data: new Float32Array(64 * STRIDE) })),
      shadows: { count: 0, capacity: 64, data: new Float32Array(256) },
    };
    const things = {};
    riders.distance = 400;
    crowd.drawDist = 400;
    riders.draw(R, { put: (kind) => (things[kind] = (things[kind] || 0) + 1) });
    let people = 0;
    let onFoot = 0;
    for (const l of R.lods) {
      for (let k = 0; k < l.count; k++) {
        // the pose of a rider: the sitting channel carries the bicycle or the scooter act, or that of one who has
        // got off and walks his bicycle over Nevsky
        const act = Math.floor(l.data[k * STRIDE + LAYOUT.SIT]);
        expect(act === ACT.BIKE || act === ACT.SCOOTER || act === ACT.PUSH).toBe(true);
        if (act === ACT.PUSH) onFoot++;
        people++;
      }
    }
    expect(people).toBeGreaterThan(0);
    expect(onFoot).toBeLessThanOrEqual(riders.pool.filter((r) => r.live && r.walk > 0.5).length);
    expect(people).toBe(riders.drawn);
    // (two on one scooter have one machine)
    expect((things.bike || 0) + (things.scooter || 0)).toBe(people - st.pairs);
    riders.dispose();
    expect(riders.count).toBe(0);
  }, 240000);

  it('sometimes carries two on one scooter: the passenger a step behind, on the deck', () => {
    const { crowd, ctx } = make(592, -408, 18, 172, { density: 0.3, max: 300, tiles: 400 });
    const riders = new Riders(ctx, crowd);
    // (four times the scooters of life.md, to see enough of them in four minutes)
    riders.density = 4;
    crowd.update(1 / 30);
    const dt = 1 / 30;
    let scooters = 0;
    let pairs = 0;
    let drawnPairs = 0;
    const seen = new Set();
    // a renderer that takes every record at the nearest level
    const R = { lods: [0, 1, 2, 3].map(() => ({ count: 0, capacity: 256, data: new Float32Array(256 * STRIDE) })), shadows: { count: 0, capacity: 0, data: new Float32Array(4) } };
    const G = { put: () => {} };
    crowd._hasCam = false;
    crowd.camX = crowd.px;
    crowd.camY = 1.7;
    crowd.camZ = crowd.pz;
    for (let f = 0; f < 240 * 30; f++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      riders.update(dt);
      if (f % 30) continue;
      for (const l of R.lods) l.count = 0;
      riders.draw(R, G);
      let records = 0;
      for (const l of R.lods) records += l.count;
      let want = 0;
      for (const r of riders.pool) {
        if (!r.live) continue;
        const key = `${r.slot}:${r.tint}:${r.v0.toFixed(4)}`;
        if (r.kind === RIDER.SCOOTER && !seen.has(key)) {
          seen.add(key);
          scooters++;
          if (r.pair) pairs++;
        }
        // only a scooter carries two
        if (r.kind !== RIDER.SCOOTER) expect(r.pair).toBe(false);
        const d = Math.hypot(r.x - crowd.camX, r.z - crowd.camZ);
        if (d < Math.min(riders.distance, crowd.drawDist || 220) - 1) want += r.pair ? 2 : 1;
      }
      // every rider in range is drawn once, a pair as two figures
      expect(records).toBeGreaterThanOrEqual(want);
      // the two of a pair: 0.3-0.4 m apart along the scooter, the same way round, both in the scooter stance
      const l0 = R.lods[0];
      for (const l of R.lods) {
        for (let a = 0; a + 1 < l.count; a++) {
          const p = a * STRIDE;
          const q = p + STRIDE;
          const gap = Math.hypot(l.data[q + LAYOUT.X] - l.data[p + LAYOUT.X], l.data[q + LAYOUT.Z] - l.data[p + LAYOUT.Z]);
          if (gap > 0.6) continue;
          drawnPairs++;
          expect(gap).toBeGreaterThan(0.3);
          expect(gap).toBeLessThan(0.4);
          expect(l.data[q + LAYOUT.YAW]).toBe(l.data[p + LAYOUT.YAW]);
          expect(Math.floor(l.data[p + LAYOUT.SIT])).toBe(ACT.SCOOTER);
          expect(Math.floor(l.data[q + LAYOUT.SIT])).toBe(ACT.SCOOTER);
          expect(l.data[q + LAYOUT.Y]).toBe(l.data[p + LAYOUT.Y]);
        }
      }
      expect(l0.count).toBeGreaterThanOrEqual(0);
    }
    // life.md 6.5 "sometimes two on one": about one scooter in eight on Nevsky, where most of them ride
    expect(scooters).toBeGreaterThan(25);
    expect(pairs).toBeGreaterThan(0);
    expect(pairs / scooters).toBeLessThan(0.3);
    expect(drawnPairs).toBeGreaterThan(0);
  }, 240000);

  it('rides round the player who stands in the way, waits while a car is beside, and comes back to the line', () => {
    const { crowd, ctx } = make(1566, -640, 18, 172, { density: 0.3, max: 400, tiles: 400 });
    const riders = new Riders(ctx, crowd);
    const occ = nav.occupancy;
    const sig = nav.signals;
    const dt = 1 / 30;
    let f = 0;
    const tick = () => {
      sig.time += dt;
      occ.time += dt;
      if (f++ % 3 === 0) crowd.update(dt * 3);
      riders.update(dt);
    };
    // somebody riding along a street with 40 m ahead of him
    const free = () => riders.pool.find((r) => r.live && !r.gone && !r.cur.onConn && r.v > 2.5 && r.cur.toStop() > 45 && Math.abs(r.dodge) < 0.01 && Math.hypot(r.x - crowd.px, r.z - crowd.pz) < 200);
    const pass = (car) => {
      let r;
      for (let k = 0; k < 90 * 30 && !(r = free()); k++) tick();
      expect(r).toBeTruthy();
      const p = ctx.player.position;
      p.x = r.x + r.hx * 13;
      p.z = r.z + r.hz * 13;
      let id = -1;
      if (car) {
        id = occ.add(0, 4.5, 1.8);
        occ.update(id, r.cur.de, r.cur.lane, r.cur.s + 1, 0.5);
      }
      const slot = r.slot;
      let least = 99;
      let shift = 0;
      let t = 0;
      let stood = 0;
      for (; t < 25; t += dt) {
        tick();
        if (!r.live || r.slot !== slot) break;
        if (car && t < 4) occ.update(id, r.cur.de, r.cur.lane, r.cur.s + 1, 0.5);
        else if (id >= 0) {
          // the car has gone by
          occ.remove(id);
          id = -1;
        }
        if (car && t < 4) expect(r.dodge).toBeLessThan(0.01);
        const dx = p.x - r.x;
        const dz = p.z - r.z;
        least = Math.min(least, Math.hypot(dx, dz));
        shift = Math.max(shift, Math.abs(r.dodge));
        if (r.v < 0.3) stood += dt;
        if (dx * r.hx + dz * r.hz < -6) break;
      }
      // past him, at arm's length, and back on the line
      for (let k = 0; k < 150 && r.live && Math.abs(r.dodge) > 0.01; k++) tick();
      expect(Math.abs(r.dodge)).toBeLessThan(0.01);
      return { t, least, shift, stood };
    };
    const open = pass(false);
    expect(open.t).toBeLessThan(12);
    expect(open.least).toBeGreaterThan(0.9);
    expect(open.shift).toBeGreaterThan(0.9);
    expect(open.shift).toBeLessThan(2.1);
    expect(open.stood).toBeLessThan(2);
    const beside = pass(true);
    expect(beside.t).toBeLessThan(20);
    expect(beside.least).toBeGreaterThan(0.85);
    riders.dispose();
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
        // (a mapped path that runs through the outline of a house, an archway, takes the walker and the dog
        // through it: the dog is in a wall only where its walker is not)
        if (places.blockedAt(D.x[k], D.z[k]) === BLOCK.BUILDING && places.blockedAt(crowd.x[i], crowd.z[i]) !== BLOCK.BUILDING) wall++;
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
    expect(wall / samples).toBeLessThan(0.01);
    // they stop to sniff now and then
    expect(halts).toBeGreaterThan(0);
    // the dog and the lead are drawn with the walker: two things per dog
    const things = {};
    D.draw({ put: (kind) => (things[kind] = (things[kind] || 0) + 1) }, 1e6);
    const drawn = (things.dog || 0) + (things.dogSmall || 0) + (things.dogSit || 0);
    // every dog within the draw distance whose walker is on the street, and no other (the crowd lives 20 m further out)
    let near = 0;
    for (let k = 0; k < D.n; k++) {
      const i = D.owner[k];
      if (crowd.mode[i] !== MODE.WALK && crowd.mode[i] !== MODE.STAND) continue;
      if (Math.hypot(D.x[k] - crowd.camX, D.z[k] - crowd.camZ, crowd.y[i] - crowd.camY) <= crowd.drawDist) near++;
    }
    expect(near).toBeGreaterThanOrEqual(5);
    expect(drawn).toBe(near);
    // the lead is a thin line: drawn within 70 m
    expect(things.lead).toBeGreaterThan(0);
    expect(things.lead).toBeLessThanOrEqual(drawn);
    // fewer in the afternoon (one crowd has some 9 to 20 dogs, too few to compare: the sum of six places each)
    const share = (hour) => {
      let dogs = 0;
      let people = 0;
      for (const [e, n] of [[1900, -900], [1860, -860], [1940, -940], [1860, -940], [1940, -860], [1900, -820]]) {
        const c = make(e, n, hour, 172).crowd;
        for (let f = 0; f < 60; f++) c.update(1 / 30);
        dogs += c.dogs.n;
        for (let i = 0; i < c.cap; i++) if (c.mode[i] === MODE.WALK || c.mode[i] === MODE.STAND) people++;
      }
      return dogs / people;
    };
    expect(share(14)).toBeLessThan(share(20) * 0.7);
  }, 240000);

  it('lets two dogs meet nose to nose between their walkers, who stop for them', () => {
    // (a place where it happens some eight times in seven minutes, so that the test does not hang on one chance meeting)
    const { crowd } = make(2300, -1100, 20, 172);
    const D = crowd.dogs;
    let pairs = 0;
    let apart = 0;
    let turned = 0;
    let underFoot = 0;
    for (let f = 0; f < 420 * 30 && D.meetings < 6; f++) {
      crowd.update(1 / 30);
      for (let a = 0; a < D.n; a++) {
        // four seconds into a greeting: both have come to the place
        if (!D.greet[a] || D.t[a] < 4 || D.t[a] >= 4 + 1 / 30) continue;
        const i = D.owner[a];
        const j = D.mate[a];
        let b = -1;
        for (let q = 0; q < D.n; q++) if (D.owner[q] === j) b = q;
        if (b < 0 || !D.greet[b] || a > b) continue;
        pairs++;
        // the walkers have stopped for them
        expect(crowd.mode[i]).toBe(MODE.STAND);
        expect(crowd.mode[j]).toBe(MODE.STAND);
        // nose to nose: the bodies (0.95 m long at scale 1) end to end, a hand apart
        const gap = Math.hypot(D.x[a] - D.x[b], D.z[a] - D.z[b]);
        const noses = 0.5 * 0.95 * (D.scale[a] + D.scale[b]);
        if (gap < noses - 0.05 || gap > noses + 0.3) apart++;
        // facing each other
        for (const [p, q] of [[a, b], [b, a]]) {
          const dot = (Math.sin(D.yaw[p]) * (D.x[q] - D.x[p]) - Math.cos(D.yaw[p]) * (D.z[q] - D.z[p])) / gap;
          if (dot < 0.8) turned++;
        }
        // on its lead, and not under its walker's feet
        for (const [p, w] of [[a, i], [b, j]]) {
          const d = Math.hypot(D.x[p] - crowd.x[w], D.z[p] - crowd.z[w]);
          expect(d).toBeLessThan(D.len[p] + 0.05);
          if (d < 0.5 * 0.95 * D.scale[p] + 0.1) underFoot++;
        }
      }
    }
    // it happens now and then on an evening street with thirty dogs about, and never lasts
    expect(D.meetings).toBeGreaterThan(0);
    expect(pairs).toBeGreaterThan(0);
    expect(apart).toBe(0);
    expect(turned).toBe(0);
    expect(underFoot).toBe(0);
    let stuck = 0;
    for (let f = 0; f < 20 * 30; f++) crowd.update(1 / 30);
    for (let a = 0; a < D.n; a++) if (D.greet[a] && D.t[a] > 18) stuck++;
    expect(stuck).toBe(0);
  }, 300000);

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
    let checked = 0;
    // (a day has one or two guides here, and one who has just turned a corner shows no shape: three days)
    for (const day of [172, 174, 176]) {
      const { crowd } = make(30, -44, 13, day);
      crowd.update(1 / 30);
      const guides = [];
      for (let i = 0; i < crowd.cap; i++) if (crowd.mode[i] === MODE.WALK && crowd.kind[i] === KIND.GUIDE) guides.push(i);
      expect(guides.length).toBeGreaterThan(0);
      const shape = (g) => {
        const backs = [];
        const sides = [];
        let slot = 0;
        for (let j = 0; j < crowd.cap; j++) {
          if (crowd.mode[j] === MODE.FREE || crowd.leader[j] !== g) continue;
          const dx = crowd.x[j] - crowd.x[g];
          const dz = crowd.z[j] - crowd.z[g];
          backs.push(-(dx * crowd.hx[g] + dz * crowd.hz[g]));
          sides.push(dx * -crowd.hz[g] + dz * crowd.hx[g]);
          // the place of the last row behind the guide (0.9 m a row; one, two or three abreast by the pavement)
          slot = Math.max(slot, crowd.back[j]);
        }
        return { backs, sides, slot };
      };
      const gen = guides.map((g) => crowd.gen[g]);
      // (a guide who turns a corner has the group round the corner behind: the shape is measured on a straight)
      const head0 = guides.map((g) => [crowd.hx[g], crowd.hz[g]]);
      const turned = guides.map(() => false);
      let t = 0;
      for (const until of [3, 8]) {
        while (t < until) {
          crowd.update(1 / 30);
          t += 1 / 30;
          guides.forEach((g, q) => {
            if (crowd.hx[g] * head0[q][0] + crowd.hz[g] * head0[q][1] < 0.97) turned[q] = true;
          });
        }
        guides.forEach((g, q) => {
          if (crowd.gen[g] !== gen[q] || crowd.mode[g] !== MODE.WALK || crowd.cursors[g].onStep || turned[q]) return;
          const { backs, sides, slot } = shape(g);
          if (backs.length < 6) return;
          checked++;
          const n = backs.length;
          // behind the guide, not strung out: the last row no further than a single file of them all would reach
          // (on a narrow pavement they do walk in file), and nobody more than a few steps behind that row (one
          // may hang back to go round somebody who stands in the way)
          const far = Math.max(...backs);
          expect(slot).toBeLessThan(2 + n * 0.9);
          expect(far).toBeLessThan(slot + 3);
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
          // (three abreast and three deep is a block: its slope says nothing)
          if (Math.max(...backs) - Math.min(...backs) > 2.5) expect(Math.abs(sbs / Math.max(1e-6, sbb))).toBeLessThan(0.35);
          expect(Math.max(...sides) - Math.min(...sides)).toBeLessThan(3.2);
        });
      }
    }
    expect(checked).toBeGreaterThan(0);
  }, 120000);

  it('walks a school class in pairs between two adults on a school day, and keeps it whole', () => {
    // a weekday in October, about noon (life.md 6.5: September-May, weekdays 10:00-15:00); not every hour has
    // a class on the square: the first of a few that does
    let crowd = null;
    for (const [hour, day] of [[12, 286], [11, 287], [13, 288], [12, 289], [11, 293], [13, 294], [12, 295], [14, 296]]) {
      crowd = make(30, -44, hour, day, { temp: 8 }).crowd;
      crowd.update(1 / 30);
      if (crowd.statsN.classes > 0) break;
    }
    expect(crowd.statsN.classes).toBeGreaterThan(0);
    const classes = [];
    for (let g = 0; g < crowd.cap; g++) {
      if (crowd.mode[g] === MODE.FREE || crowd.kind[g] !== KIND.GUIDE) continue;
      const kids = [];
      const adults = [];
      for (let j = 0; j < crowd.cap; j++) {
        if (crowd.mode[j] === MODE.FREE || crowd.leader[j] !== g || crowd.leaderGen[j] !== crowd.gen[g]) continue;
        (crowd.kind[j] === KIND.CHILD ? kids : adults).push(j);
      }
      if (kids.length >= 6) classes.push({ g, kids, adults, gen: crowd.gen[g] });
    }
    expect(classes.length).toBeGreaterThan(0);
    const L = LAYOUT;
    for (const { g, kids, adults } of classes) {
      // an even number of children, one adult in front (no guide's flag) and one behind the last pair
      expect(kids.length % 2).toBe(0);
      expect(kids.length).toBeLessThanOrEqual(30);
      expect(adults).toHaveLength(1);
      expect(crowd.rec[g * STRIDE + L.FLAGS] & FEAT.FLAG).toBe(0);
      const tail = Math.max(...kids.map((j) => crowd.back[j]));
      expect(crowd.back[adults[0]]).toBeGreaterThan(tail + 0.3);
      // one age: heights within 15 cm of each other, a child's proportions
      const hs = kids.map((j) => crowd.rec[j * STRIDE + L.H]);
      expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(0.16);
      expect(Math.max(...hs)).toBeLessThan(1.52);
      expect(Math.min(...hs)).toBeGreaterThan(1.1);
      // one colour of vests or of hats for the whole class
      const tops = new Set(kids.map((j) => crowd.rec[j * STRIDE + L.COL + REGION.TOP]));
      const hats = new Set(kids.map((j) => crowd.rec[j * STRIDE + L.COL + REGION.HAT]));
      expect(Math.min(tops.size, hats.size)).toBe(1);
      // pairs 0.6 m apart, hand in hand: the hand towards the partner
      let pairs = 0;
      for (const j of kids) {
        expect(Math.abs(Math.abs(crowd.side[j]) - 0.3)).toBeLessThan(0.06);
        const a = crowd.arms[j];
        const right = (a & 15) === ARM.HOLD;
        const left = a >> 4 === ARM.HOLD;
        if (right || left) {
          pairs++;
          expect(right).toBe(crowd.side[j] < 0);
        }
      }
      expect(pairs).toBe(kids.length);
    }
    // 20 s later the classes still walk whole: nobody has lost the teacher, nobody was taken away alone
    // (a column that has turned a corner in the last seconds is bent round it: its shape is measured on a straight)
    const heads = classes.map(() => []);
    for (let k = 0; k < 600; k++) {
      crowd.update(1 / 30);
      if (k % 15 === 0) classes.forEach(({ g }, q) => heads[q].push([crowd.hx[g], crowd.hz[g]]));
    }
    const straight = (q, g) => heads[q].slice(-28).every(([hx, hz]) => hx * crowd.hx[g] + hz * crowd.hz[g] > 0.97);
    let whole = 0;
    for (const [q, { g, kids, adults, gen }] of classes.entries()) {
      if (crowd.mode[g] === MODE.FREE || crowd.gen[g] !== gen) {
        // gone out of sight: then with everybody
        for (const j of [...kids, ...adults]) expect(crowd.leader[j] === g && crowd.mode[j] !== MODE.FREE && crowd.leaderGen[j] === gen).toBe(false);
        continue;
      }
      whole++;
      for (const j of [...kids, ...adults]) {
        expect(crowd.mode[j]).not.toBe(MODE.FREE);
        expect(crowd.leader[j]).toBe(g);
      }
      // in a column behind the teacher: two abreast, not strung out
      const backs = [];
      const sides = [];
      for (const j of kids) {
        const dx = crowd.x[j] - crowd.x[g];
        const dz = crowd.z[j] - crowd.z[g];
        backs.push(-(dx * crowd.hx[g] + dz * crowd.hz[g]));
        sides.push(dx * -crowd.hz[g] + dz * crowd.hx[g]);
      }
      if (crowd.mode[g] === MODE.WALK && !crowd.cursors[g].onStep && straight(q, g)) {
        expect(Math.max(...backs)).toBeLessThan(1.5 + (kids.length / 2) * 0.85 + 4);
        expect(Math.max(...sides) - Math.min(...sides)).toBeLessThan(2.6);
      }
    }
    expect(whole).toBeGreaterThan(0);
    // no classes out of school hours: a Saturday, the late afternoon, July
    for (const [hour, day, temp] of [[12, 290, 8], [16, 286, 8], [12, 174, 20]]) {
      const other = make(30, -44, hour, day, { temp }).crowd;
      other.update(1 / 30);
      expect(other.statsN.classes).toBe(0);
    }
  }, 240000);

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

  it('keeps people off the tram bed in the middle of a divided avenue (Liteyny)', () => {
    const { crowd } = make(1850, 800, 18, 172);
    const g = nav.streets;
    crowd.update(1 / 30);
    let medians = 0;
    let kerbs = 0;
    let outer = 0;
    let served = 0;
    const at = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    const spot = { edge: -1, side: 0, s: 0, dist: 0, x: 0, y: 0, z: 0 };
    const middle = new Set();
    for (let e = 0; e < g.edgeCount; e++) {
      if (g.nameOf(e) !== 'Литейный проспект') continue;
      if (((g.deFlags[e * 2] ^ g.deFlags[e * 2 + 1]) & DE.DRIVE) === 0) continue;
      let both = 0;
      for (let side = 1; side < 3; side++) {
        // (the navigation takes the walk lanes in the body of a tram away itself: `clearTramBeds`, nav/build.js)
        const inner = side === (g.deFlags[e * 2] & DE.DRIVE ? 1 : 2);
        if (!inner) {
          // (behind the kerb of the houses there is always somewhere to walk: this pavement or a footway of its own)
          outer++;
          g.sample(2 * e, g.edgeLen[e] / 2, (side === 1 ? -1 : 1) * (g.edgeWidth[e] / 2 + 1.5), at, 0);
          if (crowd.walk.nearest(at.x, at.z, 6, spot) >= 0) served++;
        }
        if (!crowd.walk.walkable(e, side) && !inner) continue;
        // (a short piece of the pavement that is mapped as a footway of its own as well: people walk on that one)
        if (!inner && crowd._twin(e * 3 + side)) {
          kerbs++;
          continue;
        }
        if (!crowd.walk.walkable(e, side) || crowd.median(e * 3 + side)) {
          medians++;
          both++;
          middle.add(e * 3 + side);
        } else kerbs++;
      }
      expect(both).toBeLessThan(2);
    }
    // the inner side of each half is the tram bed; the pavements at the houses are kerb sides or footways of
    // their own in the data and stay open (100 of the 102 have one or the other; only a few are walked as the side of
    // the carriageway since that is as wide as its pavements leave it)
    expect(medians).toBeGreaterThan(40);
    expect(kerbs).toBeGreaterThan(3);
    expect(outer).toBeGreaterThan(60);
    expect(served / outer).toBeGreaterThan(0.95);
    let seen = 0;
    let inMiddle = 0;
    let along = 0;
    for (let k = 0; k < 1500; k++) {
      crowd.update(1 / 30);
      if (k % 15) continue;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] !== MODE.WALK || crowd.cursors[i].onStep) continue;
        seen++;
        if (Math.abs(crowd.x[i] - 1845) < 22 && Math.abs(-crowd.z[i] - 800) < 150) along++;
        if (middle.has(crowd.cursors[i].wd >> 1)) inMiddle++;
      }
    }
    expect(seen).toBeGreaterThan(5000);
    expect(inMiddle).toBe(0);
    // and the avenue itself is not deserted for it (its pavements hold the people)
    expect(along / 100).toBeGreaterThan(20);
  }, 240000);

  it('keeps the evening crowd of Nevsky moving: few stand in the flow for long, few stop beside the player', () => {
    const { crowd } = make(400, -344, 18, 172);
    const still = new Float32Array(crowd.cap);
    const gen = new Int32Array(crowd.cap);
    let walk = 0;
    let stuck = 0;
    let beside = 0;
    let looks = 0;
    for (let k = 0; k < 2700; k++) {
      crowd.update(1 / 30);
      if (k < 300 || k % 6) continue;
      looks++;
      for (let i = 0; i < crowd.cap; i++) {
        const slow = crowd.v[i] < 0.15;
        if (crowd.mode[i] !== MODE.FREE && slow && Math.hypot(crowd.x[i] - 400, crowd.z[i] - 344) < 1.6) beside++;
        // (who waits at a kerb for the green man, or behind one who does, stands with good reason)
        if (crowd.mode[i] !== MODE.WALK || crowd.cursors[i].onStep || crowd.waitKey[i] >= 0) {
          still[i] = 0;
          continue;
        }
        if (gen[i] !== crowd.gen[i]) {
          gen[i] = crowd.gen[i];
          still[i] = 0;
        }
        walk++;
        still[i] = slow ? still[i] + 0.2 : 0;
        if (still[i] > 3) stuck++;
      }
    }
    expect(walk / looks).toBeGreaterThan(600);
    // (it was 22 % before walkers learned to edge past one another and passages to hold what they can)
    expect(stuck / walk).toBeLessThan(0.08);
    // (one place and one evening: a party of three met the flow at the player for ten seconds once walkers got their own paces, 0.64 to 0.77
    // here against 0.16 before; over 31 places along this pavement the mean is 0.09 against 0.08, so the bound is for a standing knot)
    expect(beside / looks).toBeLessThan(1);
    // a passage a metre wide does not get the crowd of the avenue
    let narrow = 0;
    for (let q = 0; q < crowd.nLanes; q++) {
      const id = crowd.laneId[q];
      if (crowd.laneRoomOk[id] !== 1) continue;
      const width = crowd.laneBandHi[id] - crowd.laneBandLo[id] + 1;
      const len = Math.max(1, nav.streets.edgeLen[Math.floor(id / 3)]);
      expect(crowd.laneExp[q] / len).toBeLessThanOrEqual(Math.max(0.2, paveMost(width - 1)) + 1e-3);
      if (width < 2.2) narrow++;
    }
    expect(narrow).toBeGreaterThan(3);
  }, 240000);

  it('dresses everybody anew when the season is changed in the menu, not when a day goes by', () => {
    const { crowd, ctx, env } = make(400, -344, 18, 172, { temp: 21 });
    const run = (n) => {
      for (let k = 0; k < n; k++) crowd.update(1 / 30);
    };
    const dressed = () => {
      let n = 0;
      let warm = 0;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] === MODE.FREE) continue;
        n++;
        if (crowd.rec[i * STRIDE + LAYOUT.BULK] >= 0.4) warm++;
      }
      return { n, warm: warm / n };
    };
    run(60);
    const jul = dressed();
    expect(jul.n).toBeGreaterThan(700);
    expect(jul.warm).toBeLessThan(0.1);
    // the evening cools by six degrees: nobody vanishes
    for (let k = 0; k < 300; k++) {
      ctx.world.weather.temperature = 21 - (6 * k) / 300;
      crowd.update(1 / 30);
    }
    expect(crowd.seasonLeaps).toBe(0);
    // January, picked in the menu: the weather eases over in some seconds
    env.dayOfYear = 15;
    for (let k = 0; k < 600; k++) {
      ctx.world.weather.temperature = -7 + 22 * Math.exp(-k / 90);
      crowd.update(1 / 30);
    }
    expect(crowd.seasonLeaps).toBe(1);
    const jan = dressed();
    expect(jan.n).toBeGreaterThan(300);
    expect(jan.warm).toBeGreaterThan(0.95);
    // and nobody sits at the terraces of July
    expect(crowd.stats().scenes.terrace).toBe(0);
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
    const sorted = [...per.values()].sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    expect(at(1125, -625)).toBeGreaterThan(3 * median);
    expect(at(375, -375)).toBeGreaterThan(2 * median);
    expect(at(1125, -625)).toBeGreaterThanOrEqual(sorted[Math.floor(sorted.length * 0.95)]);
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
