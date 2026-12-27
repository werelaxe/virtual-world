/**
 * Faults found in the check of the street figures (src/sim/people/crowd.js, riders.js, scenes.js): nobody hangs in
 * the air on a raised draw span after the clock was set to the night in the menu, the figures of a scene go to the
 * doors nearest the player first, no two of them get the same place on a descent, nobody waits for a bridge on the
 * nights without raising, the queues move up, the far specks walk. Skipped without the baked data (public/data/spb).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK, PLACE } from '../src/sim/people/places.js';
import { FEAT } from '../src/sim/people/model.js';
import { KIND, LAYOUT, STRIDE, makeLook } from '../src/sim/people/look.js';
import { rng } from '../src/core/rng.js';
import { ZONE, streetZone } from '../src/sim/people/demand.js';
import { ROLE } from '../src/sim/people/roles.js';
import { Riders } from '../src/sim/people/riders.js';
import { FarDots } from '../src/sim/people/fardots.js';
import { drawOpening } from '../src/world/bridges/schedule.js';
import { DRAW_SPANS } from '../src/cities/spb/bridges.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const text = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('who walks in the street', () => {
  it('has no bald boys and no bald students', () => {
    const w = { temp: 18, rain: 0, snow: 0, sun: 0.5, school: true };
    const out = new Float32Array(STRIDE);
    const HAIR = FEAT.HAIR_SHORT | FEAT.HAIR_LONG | FEAT.PONYTAIL | FEAT.HAIR_BUN;
    let men = 0;
    let bald = 0;
    for (let k = 0; k < 600; k++) {
      for (const kind of [KIND.CHILD, KIND.STUDENT, KIND.CADET, KIND.RESIDENT]) {
        makeLook(rng('review-hair', kind, k), kind, w, out, 0, {});
        const none = !(out[LAYOUT.FLAGS] & HAIR);
        if (kind !== KIND.RESIDENT) expect(none).toBe(false);
        else if (out[LAYOUT.FEM] < 0.5) {
          men++;
          if (none) bald++;
        }
      }
    }
    expect(bald).toBeGreaterThan(0);
    expect(bald / men).toBeLessThan(0.2);
  });
});

describe.skipIf(!have)('the street figures on the real city', () => {
  let nav;
  let places;
  const chunks = new Map();
  const read = new Set();
  const need = (x, z, r) => {
    for (let j = Math.floor((-z - r) / 250); j <= Math.floor((-z + r) / 250); j++) {
      for (let i = Math.floor((x - r) / 250); i <= Math.floor((x + r) / 250); i++) {
        const k = `${i}_${j}`;
        if (read.has(k)) continue;
        read.add(k);
        const c = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
        if (!chunks.has(c)) {
          const f = `${DATA}chunks/${c}.vwz`;
          chunks.set(c, existsSync(f) ? JSON.parse(text(readFileSync(f))) : null);
        }
        const d = chunks.get(c) && chunks.get(c).tiles[k];
        if (d) places.addTile(k, i, j, d);
      }
    }
  };
  const make = (e, n, time, dayOfYear, { density = 0.6, riders = 0 } = {}) => {
    need(e, -n, 400);
    const S = { 'pedestrians.density': density, 'pedestrians.distance': 220, 'pedestrians.max': 1200 };
    const env = { time, dayOfYear, night: 0 };
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: {
        nav,
        ground: { waterLevel: -2.6, isLoaded: () => true, heightAt: (x, z) => (places.blockedAt(x, z) === BLOCK.WATER ? -2.6 : 0.15) },
        weather: { temperature: 18, rain: 0, snow: 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } },
        lampLight: { addSource: () => ({ remove() {} }) },
      },
      env,
      settings: { get: (k) => S[k] },
      player: { position: { x: e, y: 0.15, z: -n } },
    };
    const crowd = new Crowd(ctx, places);
    const rid = riders ? new Riders(ctx, crowd) : null;
    if (rid) rid.density = riders;
    const run = (seconds) => {
      for (let f = 0; f < seconds * 30; f++) {
        nav.signals.time += 1 / 30;
        nav.occupancy.time += 1 / 30;
        if (nav.draw) nav.draw.setClock(env.time, env.dayOfYear, null);
        crowd.update(1 / 30);
        if (rid) rid.update(1 / 30);
      }
    };
    return { crowd, riders: rid, env, run };
  };
  const onLeaf = (sp, x, z) => {
    const len = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0);
    const t = ((x - sp.x0) * (sp.x1 - sp.x0) + (z - sp.z0) * (sp.z1 - sp.z0)) / len;
    const d = ((z - sp.z0) * (sp.x1 - sp.x0) - (x - sp.x0) * (sp.z1 - sp.z0)) / len;
    return t > 0 && t < len && Math.abs(d) < sp.hw;
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(text(readFileSync(DATA + 'nav.vwz')))));
    places = new Places({ city: { id: 'spb', landmarks: [] } });
  }, 60000);

  it('clears a draw span at once when the clock is set to its opening, and puts no rider on a raised one', () => {
    const sp = DRAW_SPANS.find((s) => s.name === 'Дворцовый мост');
    const mx = (sp.x0 + sp.x1) / 2;
    const mz = (sp.z0 + sp.z1) / 2;
    const w = make(mx, -mz, 20, 172, { density: 1.2, riders: 3 });
    const count = () => {
      let n = 0;
      for (let i = 0; i < w.crowd.cap; i++) if (w.crowd.mode[i] !== MODE.FREE && onLeaf(sp, w.crowd.x[i], w.crowd.z[i])) n++;
      for (const r of w.riders.pool) if (r.live && onLeaf(sp, r.x, r.z)) n++;
      return n;
    };
    let by = 0;
    for (let k = 0; k < 6; k++) {
      w.run(5);
      by += count();
    }
    expect(by).toBeGreaterThan(0);
    // the menu: 01:40, the leaves are up
    w.env.time = 1 + 40 / 60;
    expect(drawOpening(sp.name, w.env.time, 172)).toBeGreaterThan(0.9);
    w.run(6);
    expect(count()).toBe(0);
    w.run(10);
    expect(count()).toBe(0);
    // arriving there by a jump in the city while it stands open
    for (let k = 0; k < 3; k++) {
      const a = make(mx + k, -mz, 1 + 40 / 60, 172, { density: 1.2, riders: 3 });
      a.run(3);
      expect(a.riders.pool.filter((r) => r.live && onLeaf(sp, r.x, r.z)).length).toBe(0);
    }
  }, 240000);

  it('fills the walk from Nevsky to the Saviour: 70 people per 100 m of the Griboyedov Canal in a July afternoon (life.md 6.2)', () => {
    const at = (cls, x, z) => streetZone(cls, 'набережная канала Грибоедова', 1, x, z);
    // the bank by the House of Books, by the Italian Bridge, before the church; not beyond Nevsky, not by Theatre Square
    expect(at('residential', 612, 371)).toBe(ZONE.GRIB);
    expect(at('residential', 654, 157)).toBe(ZONE.GRIB);
    expect(at('pedestrian', 696, -47)).toBe(ZONE.GRIB);
    expect(at('residential', 579, 458)).toBe(ZONE.EMB);
    expect(at('residential', -600, 1400)).toBe(ZONE.EMB);
    const w = make(655, -160, 15, 200);
    w.run(3);
    const c = w.crowd;
    let n = 0;
    for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && Math.hypot(c.x[i] - 655, c.z[i] - 160) < 50) n++;
    expect(n).toBeGreaterThan(50);
  }, 120000);

  it('stands Peter and Catherine on Palace Square, at the Kazan Cathedral, at St Isaac\'s and by the Horseman (life.md 6.5)', () => {
    for (const [e, n, pairs] of [[10, -40, 3], [560, -410, 1], [-530, -640, 1], [-770, -260, 1]]) {
      const w = make(e, n, 14, 226);
      w.run(12);
      const c = w.crowd;
      const at = [];
      for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && (c.kind[i] === KIND.PETER || c.kind[i] === KIND.CATHERINE)) at.push(i);
      expect(at.length, `at ${e}, ${n}`).toBe(pairs * 2);
      for (const i of at) expect(places.blockedAt(c.x[i], c.z[i]), `at ${e}, ${n}`).toBe(BLOCK.FREE);
    }
  }, 120000);

  it('stands the smokers at the bars nearest the player first (Rubinshteina, a Friday night)', () => {
    const w = make(1299, -556, 23.5, 170);
    w.run(1);
    const c = w.crowd;
    const at = (x, z) => {
      let n = 0;
      for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && c.role[i] === ROLE.SMOKER && Math.hypot(c.x[i] - x, c.z[i] - z) < 22) n++;
      return n;
    };
    let near = 0;
    let served = 0;
    places.forEach(PLACE.BAR, c.cx, c.cz, 100, (x, z) => {
      near++;
      if (at(x, z) > 0) served++;
    });
    expect(near).toBeGreaterThan(3);
    expect(served).toBeGreaterThanOrEqual(near - 1);
  }, 120000);

  it('gives nobody of a scene the place of another (the Fontanka at Anichkov Bridge, a summer evening)', () => {
    const w = make(1540, -640, 21, 215);
    w.run(2);
    const c = w.crowd;
    const at = [];
    for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && c.role[i] === ROLE.STEP_SITTER) at.push([c.x[i], c.z[i]]);
    expect(at.length).toBeGreaterThan(10);
    let close = 0;
    for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) if (Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]) < 0.4) close++;
    expect(close).toBe(0);
  }, 120000);

  it('walks the far specks along their lanes and across the squares, off the buildings and the water', () => {
    const w = make(0, 0, 18, 172);
    w.run(0.2);
    const ctx = w.crowd.ctx || { env: w.env };
    const far = new FarDots(ctx, w.crowd, { headless: true });
    far.distance = 300;
    far.flush();
    let walk = 0;
    let off = 0;
    for (let k = 0; k < far.shown; k++) {
      const x = far.pos[3 * k];
      const z = far.pos[3 * k + 2];
      const dx = far.walk[4 * k];
      const dz = far.walk[4 * k + 2];
      const ph = far.walk[4 * k + 3];
      expect(Number.isFinite(dx + far.walk[4 * k + 1] + dz)).toBe(true);
      expect(ph).toBeGreaterThanOrEqual(0);
      expect(ph).toBeLessThan(1);
      const half = Math.hypot(dx, dz);
      expect(half).toBeLessThan(35);
      if (half < 1) continue;
      walk++;
      const start = places.blockedAt(x, z);
      if (start !== BLOCK.FREE) continue;
      for (const q of [-1, 1]) if ([BLOCK.BUILDING, BLOCK.WATER].includes(places.blockedAt(x + dx * q, z + dz * q))) off++;
    }
    expect(far.shown).toBeGreaterThan(300);
    expect(walk).toBeGreaterThan(far.shown * 0.45);
    expect(off).toBeLessThan(walk * 0.03);
  }, 120000);

  it('moves the queue of the Hermitage up every 20-40 s, three in at the gate, nobody jumping', () => {
    const w = make(20, 140, 12, 211);
    w.run(2);
    const c = w.crowd;
    const line = () => {
      const out = new Map();
      for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && c.role[i] === ROLE.QUEUER) out.set(`${i}:${c.gen[i]}`, [c.x[i], c.z[i], c._fixedList[c.fixedId[i]].x, c._fixedList[c.fixedId[i]].z]);
      return out;
    };
    const first = line();
    expect(first.size).toBeGreaterThan(40);
    let before = first;
    let jump = 0;
    for (let k = 0; k < 80; k++) {
      w.run(1);
      const now = line();
      for (const [id, p] of now) if (before.has(id)) jump = Math.max(jump, Math.hypot(p[0] - before.get(id)[0], p[1] - before.get(id)[1]));
      before = now;
    }
    // at a walking pace, not in jumps
    expect(jump).toBeGreaterThan(0.5);
    expect(jump).toBeLessThan(1.4);
    let moved = 0;
    let kept = 0;
    for (const [id, p] of first) {
      if (!before.has(id)) continue;
      kept++;
      if (Math.hypot(before.get(id)[0] - p[0], before.get(id)[1] - p[1]) > 1) moved++;
    }
    expect(kept).toBeGreaterThan(first.size * 0.75);
    expect(kept).toBeLessThan(first.size);
    expect(moved).toBeGreaterThan(kept * 0.8);
    expect(before.size).toBeGreaterThan(first.size * 0.7);
    // every one in its own place
    const taken = new Set([...before.values()].map((p) => `${p[2]},${p[3]}`));
    expect(taken.size).toBe(before.size);
  }, 120000);

  it('has nobody waiting for the bridge on the nights without raising (the May holidays)', () => {
    const watchers = (day, time = 1.2) => {
      const w = make(-330, 246, time, day);
      w.run(1);
      return w.crowd.scenes.stats().watch;
    };
    expect(watchers(122)).toBe(0);
    expect(watchers(130)).toBe(0);
    expect(watchers(124)).toBeGreaterThan(30);
    expect(watchers(172)).toBeGreaterThan(100);
  }, 120000);
});
