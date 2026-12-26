/**
 * The people of the New Year (src/sim/people/feast.js) on the real city: who is at the fair, round the tree, on the
 * ice and on the quays at which hour, that they stand on free ground, and that those who move keep to their way.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { ROLE } from '../src/sim/people/roles.js';
import { KIND, STRIDE, LAYOUT } from '../src/sim/people/look.js';
import { feastShare, frostOut, saluteShare, place } from '../src/sim/people/feast.js';
import { newYearCrowd } from '../src/sim/people/demand.js';
import { CAROUSEL_R, SLIDE, slideHeight } from '../src/world/festive/models.js';
import city from '../src/cities/spb/festive.js';
import { buildPlan, SOLID } from '../src/world/festive/plan.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const text = (b) => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b).toString('utf8') : b.toString('utf8'));

describe('when people come out for the New Year', () => {
  it('fills the evenings of the season and the night itself, nothing at other times of the year', () => {
    expect(feastShare(172, 20)).toBe(0);
    expect(feastShare(330, 18)).toBe(0);
    expect(feastShare(20, 18)).toBe(0);
    expect(feastShare(362, 18)).toBeGreaterThan(0.7);
    expect(feastShare(3, 18)).toBeGreaterThan(feastShare(3, 12));
    expect(feastShare(3, 12)).toBeGreaterThan(feastShare(3, 4));
    expect(feastShare(365, 23.9)).toBeGreaterThan(feastShare(365, 18));
    expect(feastShare(1, 0.3)).toBeGreaterThan(feastShare(1, 4));
    expect(newYearCrowd(200, 18)).toBe(1);
    expect(newYearCrowd(364, 18)).toBeGreaterThan(1);
    expect(newYearCrowd(1, 0.5)).toBeGreaterThan(2);
    expect(frostOut(362, 15) && frostOut(365, 23.9) && frostOut(1, 0.5)).toBe(true);
    expect(frostOut(340, 15) || frostOut(362, 23) || frostOut(1, 4) || frostOut(172, 15)).toBe(false);
  });

  it('gathers the crowd before the fireworks and lets it go after them', () => {
    const W = (since) => ({ place: { x: 0, z: 0 }, next: { since, length: 600 } });
    expect(saluteShare(null)).toBe(0);
    expect(saluteShare({ place: { x: 0, z: 0 }, next: null })).toBe(0);
    expect(saluteShare(W(-40 * 60))).toBe(0);
    expect(saluteShare(W(-20 * 60))).toBeGreaterThan(0.1);
    expect(saluteShare(W(-20 * 60))).toBeLessThan(0.7);
    expect(saluteShare(W(0))).toBe(1);
    expect(saluteShare(W(599))).toBe(1);
    expect(saluteShare(W(600 + 300))).toBeLessThan(0.7);
    expect(saluteShare(W(600 + 3000))).toBe(0);
  });
});

describe.skipIf(!have)('the feast on the real city', () => {
  let nav;
  let places;
  let plan;
  const chunks = new Map();
  const read = new Set();
  const need = (x, z, r) => {
    for (let j = Math.floor((-z - r) / 250); j <= Math.floor((-z + r) / 250); j++) {
      for (let i = Math.floor((x - r) / 250); i <= Math.floor((x + r) / 250); i++) {
        const k = `${i}_${j}`;
        if (read.has(k)) continue;
        read.add(k);
        const q = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
        if (!chunks.has(q)) chunks.set(q, existsSync(`${DATA}chunks/${q}.vwz`) ? JSON.parse(text(readFileSync(`${DATA}chunks/${q}.vwz`))) : null);
        const c = chunks.get(q);
        if (c && c.tiles[k]) places.addTile(k, i, j, c.tiles[k]);
      }
    }
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(text(readFileSync(DATA + 'nav.vwz')))));
    places = new Places({ city: { id: 'spb', landmarks: [] } });
    plan = buildPlan(city, {});
    // the stalls, the fences, the slide: what festive.js gives the crowd to walk round
    const blocks = [];
    for (let k = 0; k < plan.solidSite.length; k++) {
      const [x, z, ux, uz, hx, hz, , , round] = plan.solids.subarray(k * SOLID, (k + 1) * SOLID);
      if (round) blocks.push(x, z, ux, uz, hx + 0.1, hz + 0.1);
    }
    places.setBlocks('festive', Float32Array.from(blocks));
  }, 60000);

  const go = (x, z, day, hour, more = {}) => {
    const S = { 'pedestrians.density': 0.8, 'pedestrians.distance': 220, 'pedestrians.max': 1200 };
    const open = hour >= 12 && hour < 21;
    const carousel = { r: CAROUSEL_R, turn: 0.4 };
    const lights = [];
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: {
        nav,
        weather: { temperature: -4, rain: 0, snow: 0.1, sunshine: 0.3, factors: { residents: 1, tourists: 1, sitting: 1 } },
        festive: { active: day >= 335 || day <= 15, fair: true, fairOpen: open, treeLit: true, carousel, places: (k) => plan.places.filter((p) => !k || p.kind === k) },
        lampLight: { addSource: (p) => (lights.push(p), { remove() {} }) },
        fireworks: more.fireworks,
      },
      env: { time: hour, dayOfYear: day, night: hour > 16 || hour < 9 ? 1 : 0 },
      settings: { get: (k) => S[k] },
      player: { position: { x, y: 0.15, z } },
    };
    need(x, z, 330);
    const crowd = new Crowd(ctx, places);
    for (let k = 0; k < 30; k++) crowd.update(1 / 30);
    const who = crowd._fixedList.filter((f) => f.wanted && f.agent >= 0 && /^(feast|salute):/.test(f.key));
    const n = (role) => who.filter((f) => f.role === role).length;
    return { crowd, who, n, ctx, carousel, lights };
  };

  it('stands round the great tree of Palace Square, on free ground, with Father Frost and a sparkler or two', () => {
    const { who, n, crowd, lights } = go(20, 10, 363, 18.5);
    expect(who.length).toBeGreaterThan(60);
    expect(who.length).toBeLessThan(330);
    expect(n(ROLE.FROST)).toBe(2);
    expect(n(ROLE.SPARKLER)).toBeGreaterThan(0);
    expect(lights.length).toBeGreaterThan(0);
    expect(crowd.scenes.feast.frost).toBeTruthy();
    expect(crowd.scenes.feast.cups.length).toBeGreaterThan(3);
    const tree = plan.places.find((p) => p.kind === 'tree' && p.height > 20);
    for (const f of who) {
      if (f.role === ROLE.RIDER || f.role === ROLE.VENDOR) continue; // (on the slide, in the stall)
      expect(places.blockedAt(f.x, f.z), f.key).toBe(BLOCK.FREE);
      // nobody inside the fence
      expect(Math.hypot(f.x - tree.x, f.z - tree.z), f.key).toBeGreaterThan(8.6);
    }
    // a child holds the sparkler
    for (const f of who) if (f.role === ROLE.SPARKLER) expect(crowd.kind[f.agent]).toBe(KIND.CHILD);
    // nobody stands in another
    const st = who.filter((f) => f.role !== ROLE.RIDER);
    for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) expect(Math.hypot(st[a].x - st[b].x, st[a].z - st[b].z), `${st[a].key} ${st[b].key}`).toBeGreaterThan(0.3);
    // by day in the first days of December few, in summer none
    expect(go(20, 10, 340, 11).who.length).toBeLessThan(who.length / 3);
    expect(go(20, 10, 172, 18.5).who.length).toBe(0);
  }, 120000);

  it('sells, queues, drinks and skates on Manezhnaya Square while the fair is open, not at night', () => {
    const { n, who, crowd } = go(1300, 358, 363, 18);
    expect(n(ROLE.VENDOR)).toBeGreaterThan(10);
    expect(n(ROLE.QUEUER)).toBeGreaterThan(6);
    expect(n(ROLE.REVELLER)).toBeGreaterThan(8);
    expect(n(ROLE.SKATER)).toBeGreaterThan(6);
    expect(crowd.scenes._lines.some((l) => l.id.startsWith('feast'))).toBe(true);
    console.log(who.length, crowd.count, crowd.scenes.stats());
    const night = go(1300, 358, 363, 22.5);
    for (const r of [ROLE.VENDOR, ROLE.QUEUER, ROLE.SKATER]) expect(night.n(r)).toBe(0);
    // the skaters move and stay on the ice
    const p = plan.places.find((q) => q.kind === 'rink');
    const sk = who.filter((f) => f.role === ROLE.SKATER);
    const at = sk.map((f) => [crowd.x[f.agent], crowd.z[f.agent]]);
    for (let k = 0; k < 45; k++) crowd.update(1 / 30);
    let moved = 0;
    sk.forEach((f, k) => {
      const i = f.agent;
      expect(crowd.mode[i]).toBe(MODE.IDLE);
      const dx = crowd.x[i] - p.x;
      const dz = crowd.z[i] - p.z;
      const cs = Math.cos(p.yaw);
      const sn = Math.sin(p.yaw);
      expect(Math.abs(dx * cs - dz * sn)).toBeLessThan(p.hx - 0.3);
      expect(Math.abs(dx * sn + dz * cs)).toBeLessThan(p.hz - 0.3);
      expect(crowd.y[i]).toBeCloseTo(p.y, 5);
      moved += Math.hypot(crowd.x[i] - at[k][0], crowd.z[i] - at[k][1]);
    });
    expect(moved / sk.length).toBeGreaterThan(1);
    expect(moved / sk.length).toBeLessThan(6);
  }, 120000);

  it('rides the carousel on the saddles and slides down the hill', () => {
    const { who, crowd, carousel } = go(1378, 186, 363, 18);
    const riders = who.filter((f) => f.role === ROLE.RIDER);
    expect(riders.length).toBeGreaterThan(4);
    const p = plan.places.find((q) => q.kind === 'carousel');
    const before = riders.map((f) => crowd.x[f.agent]);
    carousel.turn += 0.8;
    crowd.update(1 / 30);
    riders.forEach((f, k) => {
      const i = f.agent;
      const r = Math.hypot(crowd.x[i] - p.x, crowd.z[i] - p.z);
      expect(r).toBeGreaterThan(1.6);
      expect(r).toBeLessThan(p.r);
      expect(crowd.sit[i]).toBeGreaterThan(0);
      expect(Math.abs(crowd.x[i] - before[k]) + 1).toBeGreaterThan(1);
      // facing along the ring
      const dx = (crowd.x[i] - p.x) / r;
      const dz = (crowd.z[i] - p.z) / r;
      expect(Math.abs(dx * crowd.hx[i] + dz * crowd.hz[i])).toBeLessThan(0.02);
    });
    const s = go(135, -85, 363, 18);
    const down = s.who.filter((f) => f.role === ROLE.RIDER);
    expect(down.length).toBeGreaterThan(5);
    const o = { x: 0, y: 0, z: 0, yaw: 0, v: 0, step: 1, sit: 0 };
    for (const m of s.crowd.scenes.feast.movers) {
      let px = NaN;
      let pz = NaN;
      let py = NaN;
      let sat = 0;
      for (let t = 0; t < 140; t += 0.05) {
        place(m, t, o);
        for (const k of ['x', 'y', 'z', 'yaw', 'v', 'sit']) expect(Number.isFinite(o[k])).toBe(true);
        // no jumps: at most 12 m/s on the ice
        if (px === px) {
          expect(Math.hypot(o.x - px, o.z - pz)).toBeLessThan(0.75);
          expect(Math.abs(o.y - py)).toBeLessThan(0.5);
        }
        px = o.x;
        pz = o.z;
        py = o.y;
        if (o.sit > 0) sat++;
        expect(o.y).toBeGreaterThan(m.y - 0.01);
        expect(o.y).toBeLessThanOrEqual(m.y + slideHeight(SLIDE.L) + 0.01);
      }
      expect(sat).toBeGreaterThan(100);
    }
  }, 120000);

  it('lines the quays with people when there are fireworks', () => {
    const W = { place: { x: -140, y: 0, z: -640 }, next: { since: 60, length: 600 } };
    const on = go(-60, -190, 27, 21.02, { fireworks: W });
    const watchers = on.who.filter((f) => f.key.startsWith('salute:'));
    expect(watchers.length).toBeGreaterThan(60);
    expect(watchers.length).toBeLessThanOrEqual(360);
    for (const f of watchers) expect(places.blockedAt(f.x, f.z)).toBe(BLOCK.FREE);
    expect(go(-60, -190, 27, 21.02).who.length).toBe(0);
    // all records finite
    const c = on.crowd;
    for (const f of on.who) for (let k = 0; k < LAYOUT.SEED; k++) expect(Number.isFinite(c.rec[f.agent * STRIDE + k])).toBe(true);
  }, 120000);
});
