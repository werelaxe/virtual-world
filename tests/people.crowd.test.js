/**
 * The crowd on the real city (public/data/spb nav.vwz and chunk files): counts settle on the expected numbers,
 * Nevsky is far busier than the yards, nobody stands in a wall, on the roadway away from a crossing or in the
 * water, and nobody stays inside anybody else; sitters take the drawn benches; nobody runs the red over an avenue.
 * Skipped when the baked data is not there.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { Crowd, MODE, WHY } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { ZONE } from '../src/sim/people/demand.js';
import { CROSS, WALK } from '../src/sim/nav/const.js';
import { STRIDE, LAYOUT } from '../src/sim/people/look.js';
import { ParkedRows } from '../src/sim/traffic.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');

const R = 6378137;
const LAT0 = 59.93903;
const LON0 = 30.31577;
function world(lat, lon) {
  return { x: (R * Math.cos((LAT0 * Math.PI) / 180) * (lon - LON0) * Math.PI) / 180, z: (-R * (lat - LAT0) * Math.PI) / 180 };
}
const gunzipText = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe.skipIf(!have)('the crowd on the real city', () => {
  let nav;
  let landmarks;
  const chunks = new Map();
  const tileData = (i, j) => {
    const k = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
    if (!chunks.has(k)) {
      const f = `${DATA}chunks/${k}.vwz`;
      chunks.set(k, existsSync(f) ? JSON.parse(gunzipText(readFileSync(f))) : null);
    }
    const c = chunks.get(k);
    return c ? c.tiles[`${i}_${j}`] : null;
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(gunzipText(readFileSync(DATA + 'nav.vwz')))));
    landmarks = JSON.parse(readFileSync(DATA + 'manifest.json', 'utf8')).landmarks.map((l) => ({ ...l, x: l.e, z: -l.n }));
  }, 60000);

  /** A crowd round a place, with the tiles within two tiles read (`extra.noTiles`: none yet). */
  function makeCrowd(lat, lon, hour, day, settings = {}, extra = {}) {
    const p = world(lat, lon);
    const S = { 'pedestrians.density': 0.6, 'pedestrians.distance': 160, 'pedestrians.max': 500, 'pedestrians.lodNear': 18, 'pedestrians.lodMid': 60, ...settings };
    const ctx = {
      world: { nav, props: {} },
      settings: { get: (k) => S[k] },
      env: { time: hour, dayOfYear: day },
      city: { id: 'spb', landmarks },
      player: { position: { x: p.x, y: 0.15, z: p.z } },
      events: null,
      camera: null,
      ...extra,
    };
    const places = new Places(ctx);
    const ti = Math.floor(p.x / 250);
    const tj = Math.floor(-p.z / 250);
    const addTiles = () => {
      for (let j = tj - 2; j <= tj + 2; j++) {
        for (let i = ti - 2; i <= ti + 2; i++) {
          const d = tileData(i, j);
          if (d) places.addTile(`${i}_${j}`, i, j, d);
        }
      }
    };
    if (!extra.noTiles) addTiles();
    return { crowd: new Crowd(ctx, places), places, p, addTiles };
  }

  it('fills Nevsky at rush hour, keeps the count steady, keeps people off walls, roadway and water', () => {
    const { crowd, places } = makeCrowd(59.9356, 30.3255, 18, 172);
    const g = nav.streets;
    const dt = 1 / 30;
    const counts = [];
    const overlap = new Map();
    let lasting = 0;
    let samples = 0;
    let wall = 0;
    let water = 0;
    let roadAway = 0;
    let lanes = 0;
    for (let s = 0; s < 45 * 30; s++) {
      crowd.update(dt);
      if (s % 30 === 0) counts.push(crowd.count);
      if (s < 90 || s % 15 !== 0) continue;
      const seen = new Set();
      for (let i = 0; i < crowd.cap; i++) {
        const m = crowd.mode[i];
        if (m === MODE.FREE) continue;
        for (let j = i + 1; j < crowd.cap; j++) {
          if (crowd.mode[j] === MODE.FREE) continue;
          const dx = crowd.x[i] - crowd.x[j];
          const dz = crowd.z[i] - crowd.z[j];
          if (dx * dx + dz * dz < 0.09) {
            const key = i * 4096 + j;
            seen.add(key);
            overlap.set(key, (overlap.get(key) || 0) + 0.5);
          }
        }
        samples++;
        const x = crowd.x[i];
        const z = crowd.z[i];
        const b = places.blockedAt(x, z);
        if (b === BLOCK.BUILDING) wall++;
        if (b === BLOCK.WATER && crowd.y[i] < -1) water++;
        if (b === BLOCK.ROADWAY && m === MODE.WALK) {
          const c = crowd.cursors[i];
          const e = Math.floor((c.wd >> 1) / 3);
          const side = (c.wd >> 1) % 3;
          const shared = side === 0 && ((g.deFlags[e * 2] | g.deFlags[e * 2 + 1]) & 1) !== 0;
          // on a step (a crossing or a corner) or on a lane shared with cars, the roadway is allowed
          if (!c.onStep && !shared && c.s > 3 && c.s < g.edgeLen[e] - 3) roadAway++;
        }
      }
      for (const [k, v] of overlap) {
        if (!seen.has(k)) {
          if (v >= 3) lasting++;
          overlap.delete(k);
        }
      }
    }
    for (const v of overlap.values()) if (v >= 3) lasting++;
    lanes = crowd.nLanes;
    const st = crowd.stats();
    // settled on the expected number (the cap), steady
    expect(lanes).toBeGreaterThan(100);
    expect(st.expected).toBeGreaterThan(300);
    const tail = counts.slice(10);
    for (const n of tail) {
      expect(n).toBeGreaterThan(st.expected * 0.85);
      expect(n).toBeLessThan(st.expected * 1.12);
    }
    expect(samples).toBeGreaterThan(20000);
    expect(wall / samples).toBeLessThan(0.002);
    expect(roadAway / samples).toBeLessThan(0.002);
    expect(water).toBe(0);
    expect(lasting).toBeLessThanOrEqual(3);
    // Nevsky (N1) far busier per metre than the yards (D)
    const per = {};
    for (let q = 0; q < crowd.nLanes; q++) {
      const e = Math.floor(crowd.laneId[q] / 3);
      const z = crowd.laneZone[q];
      const o = (per[z] = per[z] || { len: 0, cnt: 0 });
      o.len += g.edgeLen[e];
      o.cnt += crowd.laneCnt[q];
    }
    const n1 = per[ZONE.N1].cnt / per[ZONE.N1].len;
    const d = per[ZONE.D].cnt / per[ZONE.D].len;
    expect(n1 / d).toBeGreaterThan(10);
    // people cross streets and some stand or sit
    expect(st.crossed.split('/').reduce((a, b) => a + +b, 0)).toBeGreaterThan(10);
    expect(st.stand + st.sit + st.idle).toBeGreaterThan(10);
    crowd.dispose();
    expect(crowd.count).toBe(0);
  }, 120000);

  it('murmurs and steps through ctx.audio when there is one', () => {
    const calls = { loops: [], steps: 0, gains: [], stopped: 0, names: new Set() };
    const audio = {
      loopOn(name, where, opts) {
        calls.loops.push(name);
        expect(typeof where).toBe('function');
        expect(Number.isFinite(where().x)).toBe(true);
        expect(opts.gain).toBe(0);
        return { setGain: (v) => calls.gains.push(v), stop: () => calls.stopped++ };
      },
      playAt(name, at, opts) {
        calls.names.add(name);
        calls.steps++;
        expect(Number.isFinite(at.x) && Number.isFinite(at.z)).toBe(true);
        expect(opts.gain).toBeGreaterThan(0);
      },
    };
    const { crowd } = makeCrowd(59.9356, 30.3255, 18, 172, {}, { audio });
    for (let s = 0; s < 10 * 30; s++) crowd.update(1 / 30);
    // one murmur loop, loud on Nevsky at rush hour; footsteps of the nearest people, a few a second at most
    expect(calls.loops).toEqual(['people.crowd']);
    expect(Math.max(...calls.gains)).toBeGreaterThan(0.3);
    expect([...calls.names]).toEqual(['people.step']);
    expect(calls.steps).toBeGreaterThan(10);
    expect(calls.steps).toBeLessThan(10 * 8 + 10);
    crowd.dispose();
    expect(calls.stopped).toBe(1);
  }, 60000);

  it('waits for the ground round a jump before the first fill, then fills at once', () => {
    const { crowd, addTiles } = makeCrowd(59.9356, 30.3255, 18, 172, {}, { noTiles: true });
    for (let s = 0; s < 30; s++) crowd.update(1 / 30);
    expect(crowd.count).toBe(0);
    addTiles();
    crowd.update(1 / 30);
    // (full means the street's own number or the setting `pedestrians.max`, 500 here)
    expect(crowd.count).toBeGreaterThan(Math.min(500, crowd.stats().expected) * 0.85);
    // without tiles for long (out of the data, say), it fills after 8 s anyway
    const late = makeCrowd(59.9356, 30.3255, 18, 172, {}, { noTiles: true }).crowd;
    for (let s = 0; s < 9 * 30; s++) late.update(1 / 30);
    expect(late.count).toBeGreaterThan(0);
  }, 60000);

  it('is deterministic and quiet at night', () => {
    const a = makeCrowd(59.9305, 30.3445, 3, 340).crowd;
    const b = makeCrowd(59.9305, 30.3445, 3, 340).crowd;
    for (let s = 0; s < 150; s++) {
      a.update(1 / 30);
      b.update(1 / 30);
    }
    expect(a.count).toBe(b.count);
    for (let i = 0; i < a.cap; i++) {
      expect(a.mode[i]).toBe(b.mode[i]);
      if (a.mode[i] !== MODE.FREE) expect(a.x[i]).toBe(b.x[i]);
    }
    const day = makeCrowd(59.9305, 30.3445, 18, 340).crowd;
    for (let s = 0; s < 60; s++) day.update(1 / 30);
    // the walkers thin out at night; the smokers outside the bars of Rubinsteina (life.md 6.5: 3-8 a bar at
    // night, tests/people.scenes.test.js) are counted apart, with the fixed places
    expect(a.expected).toBeLessThan(day.expected * 0.4);
  }, 60000);

  it('leans on the Fontanka railings facing the water on a warm evening, not on a winter one', () => {
    const run = (day, temperature) => {
      const { crowd, places } = makeCrowd(59.93562, 30.34358, 20, day, {}, { env: { time: 20, dayOfYear: day, temperature } });
      for (let s = 0; s < 120; s++) crowd.update(1 / 30);
      let n = 0;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] === MODE.FREE || crowd.why[i] !== WHY.RAIL) continue;
        n++;
        expect(places.blockedAt(crowd.x[i], crowd.z[i])).toBe(BLOCK.FREE);
        // the water just ahead, over the railing
        expect(places.blockedAt(crowd.x[i] + crowd.hx[i] * 0.6, crowd.z[i] + crowd.hz[i] * 0.6)).toBe(BLOCK.WATER);
      }
      crowd.dispose();
      return n;
    };
    expect(run(175, 22)).toBeGreaterThan(15);
    expect(run(15, -6)).toBe(0);
  }, 60000);

  it('sits people on the benches the props system draws, facing their front, on the slats', () => {
    // six garden benches 2.7 m long in a row round the player, facing east, the slats 0.455 m over the pavement
    const p0 = world(59.9389, 30.3317);
    const seats = [];
    for (let k = 0; k < 6; k++) seats.push({ x: p0.x + 4, y: 0.15 + 0.455, z: p0.z - 15 + k * 6, yaw: Math.PI / 2, length: 2.7, fx: 1, fz: 0 });
    const props = {
      benches(x, z, r, out = []) {
        let n = 0;
        for (const s of seats) if ((s.x - x) ** 2 + (s.z - z) ** 2 <= r * r) out[n++] = s;
        out.length = n;
        return n;
      },
    };
    const { crowd } = makeCrowd(59.9389, 30.3317, 15, 190, {}, { world: { nav, props }, env: { time: 15, dayOfYear: 190, temperature: 22 } });
    for (let s = 0; s < 60; s++) crowd.update(1 / 30);
    let n = 0;
    for (let i = 0; i < crowd.cap; i++) {
      if (crowd.mode[i] !== MODE.SIT) continue;
      // on one of the drawn benches: a little behind its middle line, within its length, facing its front
      const s = seats.find((b) => Math.abs(crowd.z[i] - b.z) < b.length / 2 && Math.abs(crowd.x[i] - b.x) < 0.2);
      if (!s) continue;
      n++;
      expect(crowd.x[i]).toBeLessThan(s.x);
      expect(crowd.hx[i]).toBeCloseTo(1, 3);
      expect(Math.abs(crowd.hz[i])).toBeLessThan(1e-3);
      // the hips (render.js: 0.45 m and a little over the figure's ground) 5-12 cm over the slats
      const kH = crowd.rec[i * STRIDE + LAYOUT.H] / 1.75;
      const hip = crowd.y[i] + 0.45 * (1 - 0.15 * crowd.rec[i * STRIDE + LAYOUT.CHILD]) + 0.06 * kH;
      expect(hip - s.y).toBeGreaterThan(0.05);
      expect(hip - s.y).toBeLessThan(0.12);
    }
    expect(n).toBeGreaterThan(2);
    crowd.dispose();
  }, 60000);

  it('steps round the cars parked on Rubinsteina instead of walking through them', () => {
    const p = world(59.93, 30.3445);
    const rows = new ParkedRows(nav);
    rows.dayOfYear = 290;
    for (let i = 0; i < 400 && (i === 0 || rows._pending.length); i++) rows.update(p.x, p.z, 200);
    expect(rows.count).toBeGreaterThan(50);
    const traffic = { parkedAt: (x, z, pad = 0, out = null) => rows.at(x, z, pad, out) };
    // the same crowd with and without the parked cars to step round (counted against the same rows)
    const run = (withCars) => {
      const { crowd } = makeCrowd(59.93, 30.3445, 13, 290, { 'pedestrians.distance': 120 });
      if (withCars) crowd.ctx.world.traffic = traffic;
      const dt = 1 / 30;
      let samples = 0;
      let inside = 0;
      let touch = 0;
      // (two minutes: since people keep to the paving of the yards few of them come near a parked car)
      for (let s = 0; s < 120 * 30; s++) {
        crowd.update(dt);
        if (s < 150 || s % 10 !== 0) continue;
        for (let i = 0; i < crowd.cap; i++) {
          if (crowd.mode[i] === MODE.FREE || crowd.mode[i] === MODE.SIT) continue;
          samples++;
          if (rows.at(crowd.x[i], crowd.z[i], 0.15)) touch++;
          if (rows.at(crowd.x[i], crowd.z[i], 0)) inside++;
        }
      }
      const st = crowd.stats();
      crowd.dispose();
      return { samples, inside, touch, probes: st.carProbes, steps: st.carSteps };
    };
    const off = run(false);
    const on = run(true);
    expect(off.samples).toBeGreaterThan(5000);
    expect(off.touch).toBeGreaterThan(20); // the rows do overlap the walking lines here
    expect(on.steps).toBeGreaterThan(5);
    // cheap: a few probes per walker per second at most
    expect(on.probes / on.samples).toBeLessThan(10);
    expect(on.touch).toBeLessThan(off.touch * 0.25);
    expect(on.inside).toBeLessThan(Math.max(3, off.inside * 0.25));
  }, 120000);

  it('keeps out of the personal space of a player standing on the Nevsky pavement at rush hour', () => {
    const { crowd } = makeCrowd(59.9356, 30.3255, 18, 172);
    const pl = crowd.ctx.player.position;
    let near = 0;
    let under = 0;
    let minD = 9;
    let stuck = 0;
    for (let s = 0; s < 40 * 30; s++) {
      if (s === 30) {
        // the player steps right up to the nearest walker (0.3 m away): they must part, not walk through
        let best = -1;
        let bd = 1e9;
        for (let i = 0; i < crowd.cap; i++) {
          if (crowd.mode[i] !== MODE.WALK) continue;
          const d = Math.hypot(crowd.x[i] - pl.x, crowd.z[i] - pl.z);
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
        pl.x = crowd.x[best] + 0.3;
        pl.z = crowd.z[best];
      }
      crowd.update(1 / 30);
      if (s < 90) continue;
      for (let i = 0; i < crowd.cap; i++) {
        if (crowd.mode[i] === MODE.FREE) continue;
        const d = Math.hypot(crowd.x[i] - pl.x, crowd.z[i] - pl.z);
        if (d < 3) near++;
        if (d < minD) minD = d;
        if (d < 0.5) under++;
        // nobody freezes at the player's elbow for long
        if (d < 0.7 && crowd.mode[i] === MODE.WALK && crowd.blocked[i] > 6) stuck++;
      }
    }
    crowd.dispose();
    expect(near).toBeGreaterThan(500);
    expect(under).toBe(0);
    expect(minD).toBeGreaterThan(0.5);
    expect(stuck).toBe(0);
  }, 120000);

  it('runs a red light only over a narrow carriageway, never over an avenue', () => {
    const { crowd } = makeCrowd(59.9375, 30.3482, 13, 172);
    for (let s = 0; s < 30; s++) crowd.update(1 / 30);
    let i = -1;
    for (let k = 0; k < crowd.cap; k++) if (crowd.mode[k] === MODE.WALK && crowd.lane[k] >= 0 && crowd.laneZone[crowd.lane[k]] === ZONE.B) i = k;
    expect(i).toBeGreaterThanOrEqual(0);
    crowd.jay[i] = 0.99; // the least patient
    const sig = { pedestrian: () => WALK.STOP };
    const occ = { crossingClear: () => true };
    expect(crowd._mayCross(i, CROSS.SIGNAL, 1, -1, sig, occ, 7)).toBe(true);
    expect(crowd._mayCross(i, CROSS.SIGNAL, 1, -1, sig, occ, 20)).toBe(false);
    crowd.jay[i] = 0.5; // most wait whatever the width
    expect(crowd._mayCross(i, CROSS.SIGNAL, 1, -1, sig, occ, 7)).toBe(false);
    crowd.dispose();
  }, 60000);
});
