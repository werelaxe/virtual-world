/**
 * New Year lights (src/world/festive*): the calendar, the geometry, and where things stand: nothing on a roadway, in a
 * house, on a crossing or in the way of people, every cable from wall to wall.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import city, { FOOD, GOODS } from '../src/cities/spb/festive.js';
import { buildPlan, postTemplate, wrapTrees, ITEM, SOLID, LAMP } from '../src/world/festive/plan.js';
import { buildFestiveModels, FESTIVE_MODELS, M } from '../src/world/festive/models.js';
import { StringSet, CURVE, CLUSTER, LIGHT, HUE, placeCurves } from '../src/world/festive/strings.js';
import { season, inDays } from '../src/world/festive.js';
import { planFronts } from '../src/world/festive/fronts.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const T = 250;
const read = (f) => {
  const b = readFileSync(f);
  return JSON.parse(b[0] === 0x1f ? gunzipSync(b).toString('utf8') : b.toString('utf8'));
};
const chunks = new Map();
const tile = (i, j) => {
  const k = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
  if (!chunks.has(k)) chunks.set(k, existsSync(`${DATA}chunks/${k}.vwz`) ? read(`${DATA}chunks/${k}.vwz`) : null);
  const c = chunks.get(k);
  return c && c.tiles[`${i}_${j}`];
};
const plan = buildPlan(city, { food: FOOD, goods: GOODS });

describe('the calendar', () => {
  it('is up from 1 December to 15 January and never otherwise', () => {
    let days = 0;
    for (let d = 1; d <= 365; d++) if (season(city, 'calendar', d, 18).active) days++;
    expect(days).toBe(31 + 15);
    expect(season(city, 'calendar', 334, 18).active).toBe(false);
    expect(season(city, 'calendar', 335, 18).active).toBe(true);
    expect(season(city, 'calendar', 15, 18).active).toBe(true);
    expect(season(city, 'calendar', 16, 18).active).toBe(false);
    expect(season(city, 'calendar', 172, 18)).toEqual({ active: false, fair: false, treeLit: false, fairOpen: false });
  });

  it('opens the fair on 12 December, lights the great tree on the 20th, and obeys the setting', () => {
    expect(season(city, 'calendar', 340, 18)).toEqual({ active: true, fair: false, treeLit: false, fairOpen: false });
    expect(season(city, 'calendar', 346, 18).fair).toBe(true);
    expect(season(city, 'calendar', 354, 18).treeLit).toBe(true);
    expect(season(city, 'calendar', 5, 11).fairOpen).toBe(false);
    expect(season(city, 'calendar', 5, 12).fairOpen).toBe(true);
    expect(season(city, 'calendar', 5, 21).fairOpen).toBe(false);
    expect(season(city, 'calendar', 12, 18).fair).toBe(false);
    expect(season(city, 'always', 172, 18).active).toBe(true);
    expect(season(city, 'off', 360, 18).active).toBe(false);
    expect(inDays(3, 100, 200)).toBe(false);
  });
});

describe('geometry', () => {
  const models = buildFestiveModels();

  it('builds every model with finite, bounded meshes', () => {
    expect(models.length).toBe(FESTIVE_MODELS.length);
    models.forEach((m, k) => {
      const id = FESTIVE_MODELS[k].id;
      expect((m.triangles || m.count / 3) > 0, id).toBe(true);
      for (const name of ['position', 'normal']) {
        const a = m.attributes[name].array || m.attributes[name];
        for (let q = 0; q < a.length; q++) if (!Number.isFinite(a[q])) throw new Error(`${id} ${name}`);
      }
    });
    const tris = (id) => models[M[id]].triangles || models[M[id]].count / 3;
    expect(tris('great')).toBeLessThan(60000);
    expect(tris('chaletFar')).toBeLessThan(tris('chaletFood') / 4);
  });

  it('lays out finite numbers, the same each time', () => {
    for (const k of ['items', 'solids', 'lights', 'curves', 'clusters', 'steam']) for (const v of plan[k]) if (!Number.isFinite(v)) throw new Error(k);
    const again = buildPlan(city, { food: FOOD, goods: GOODS });
    expect(again.items).toEqual(plan.items);
    expect(again.curves).toEqual(plan.curves);
    expect(plan.items.length / ITEM).toBe(plan.itemSite.length);
    expect(plan.lights.length / LAMP).toBe(plan.lightSite.length);
  });

  it('gives every curve to one cluster, whose sphere holds it', () => {
    const n = plan.curves.length / CURVE;
    const seen = new Uint8Array(n);
    for (let o = 0; o < plan.clusters.length; o += CLUSTER) {
      const [x, y, z, r, start, main, all] = plan.clusters.subarray(o, o + CLUSTER);
      expect(main).toBeLessThanOrEqual(all);
      for (let k = start; k < start + all; k++) {
        seen[k]++;
        const c = k * CURVE;
        expect(Math.hypot(plan.curves[c] - x, plan.curves[c + 1] - y, plan.curves[c + 2] - z)).toBeLessThanOrEqual(r + 0.05);
      }
    }
    expect(seen.every((v) => v === 1)).toBe(true);
  });

  it('hangs a string with the sag asked for', () => {
    const S = new StringSet();
    S.begin().pen(LIGHT.BULB, HUE.warm).sag([0, 10, 0], [20, 10, 0], 0.9).end();
    const { curves } = S.finish();
    // the middle of a quadratic: a quarter of each end and half of the control point
    expect((curves[1] + 2 * curves[5] + curves[9]) / 4).toBeCloseTo(9.1, 5);
    expect(curves[11]).toBeGreaterThan(20);
    expect(curves[11]).toBeLessThan(20.3);
    const out = new Float32Array(CURVE);
    placeCurves({ curves }, out, 0, 100, 1, 50, Math.PI / 2);
    expect(out[0]).toBeCloseTo(100, 4);
    expect(out[8]).toBeCloseTo(100, 4);
    expect(out[10]).toBeCloseTo(30, 4);
  });

  it('makes the figure of a post and the strings of a tree', () => {
    const post = postTemplate();
    expect(post.curves.length / CURVE).toBeLessThan(110);
    expect(post.balls.length).toBeGreaterThan(5);
    // nothing of it hangs lower than a head or higher than the lamps
    for (let o = 0; o < post.curves.length; o += CURVE) expect(post.curves[o + 1]).toBeLessThan(9.8);
    const t = wrapTrees(Float32Array.from([10, 0.15, 20, 12, 0.2, 3, 0.4, 1]));
    expect(t.curves.length).toBeGreaterThan(0);
    expect(t.curves.every(Number.isFinite)).toBe(true);
  });
});

describe.skipIf(!have)('where things stand', () => {
  let places;
  let walk;
  let crossings;
  beforeAll(() => {
    places = new Places({ city: { id: 'spb', landmarks: [] } });
    const load = (x, z, r) => {
      for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) {
        for (let j = Math.floor((-z - r) / T); j <= Math.floor((-z + r) / T); j++) {
          if (places.hasTile((i + 0.5) * T, -(j + 0.5) * T)) continue;
          const t = tile(i, j);
          if (t) places.addTile(`${i}_${j}`, i, j, t);
        }
      }
    };
    for (const s of plan.sites) load(s.x, s.z, s.r + 15);
    for (const [e, n] of city.tubs) load(e, -n, 5);
    const nav = createNav(buildNav(read(DATA + 'nav.vwz')));
    walk = [];
    const g = nav.streets;
    const p = nav.createSample();
    const near = (x, z) => plan.sites.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 20) || city.tubs.some(([e, n]) => Math.hypot(e - x, -n - z) < 12);
    for (let e = 0; e < g.edgeCount; e++) {
      for (let s = 0; s < 3; s++) {
        if (!nav.walk.walkable(e, s)) continue;
        const wd = (e * 3 + s) * 2;
        for (let d = 0; d <= g.edgeLen[e]; d += 1) {
          nav.walk.sample(wd, d, 0, p, 0);
          if (near(p.x, p.z)) walk.push(p.x, p.z);
        }
      }
    }
    crossings = [];
    for (const s of plan.sites) {
      for (let i = Math.floor((s.x - s.r) / T); i <= Math.floor((s.x + s.r) / T); i++) {
        for (let j = Math.floor((-s.z - s.r) / T); j <= Math.floor((-s.z + s.r) / T); j++) {
          const t = tile(i, j);
          for (const q of (t && t.props) || []) if (q.k === 'crossing') crossings.push(i * T + q.x / 100, -(j * T + q.y / 100));
        }
      }
    }
  }, 60000);

  it('stands on free ground, off the roadway, clear of houses and water', () => {
    const bad = [];
    for (let k = 0; k < plan.solids.length / SOLID; k++) {
      const [x, z, ux, uz, hx, hz] = plan.solids.subarray(k * SOLID, k * SOLID + 6);
      for (const a of [-1, -0.5, 0, 0.5, 1]) {
        for (const b of [-1, 0, 1]) {
          const w = places.blockedAt(x + ux * hx * a - uz * hz * b, z + uz * hx * a + ux * hz * b);
          if (w !== BLOCK.FREE && w !== BLOCK.LAWN) bad.push([x.toFixed(1), (-z).toFixed(1), w]);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('leaves the middle of every way free', () => {
    const bad = [];
    for (let k = 0; k < plan.solids.length / SOLID; k++) {
      const [x, z, ux, uz, hx, hz] = plan.solids.subarray(k * SOLID, k * SOLID + 6);
      for (let q = 0; q < walk.length; q += 2) {
        const dx = walk[q] - x;
        const dz = walk[q + 1] - z;
        if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
        if (Math.abs(dx * ux + dz * uz) < hx + 0.35 && Math.abs(dz * ux - dx * uz) < hz + 0.35) {
          bad.push([x.toFixed(1), (-z).toFixed(1)]);
          break;
        }
      }
      for (let q = 0; q < crossings.length; q += 2) if (Math.hypot(crossings[q] - x, crossings[q + 1] - z) < 3 + Math.min(hx, hz)) bad.push(['crossing', x.toFixed(1), (-z).toFixed(1)]);
    }
    expect(bad).toEqual([]);
  });

  it('blocks the stalls for the crowd, and frees them again', () => {
    const s = plan.sites.findIndex((q) => q.id === 'manezh');
    const k = plan.solidSite.indexOf(s);
    const [x, z, ux, uz, hx, hz] = plan.solids.subarray(k * SOLID, k * SOLID + 6);
    expect(places.blockedAt(x, z)).toBe(BLOCK.FREE);
    const v = places.version;
    places.setBlocks('festive', Float32Array.from([x, z, ux, uz, hx, hz]));
    expect(places.blockedAt(x, z)).toBe(BLOCK.BUILDING);
    expect(places.blockedAt(x + ux * (hx + 0.2), z + uz * (hx + 0.2))).toBe(BLOCK.FREE);
    expect(places.version).toBeGreaterThan(v);
    places.setBlocks('festive', null);
    expect(places.blockedAt(x, z)).toBe(BLOCK.FREE);
  });

  it('hangs the cables from wall to wall, over the wires', () => {
    for (const { y, sag, list } of [city.spans, city.stars]) {
      expect(y - sag).toBeGreaterThan(8);
      for (const [e0, n0, e1, n1] of list) {
        const L = Math.hypot(e1 - e0, n1 - n0);
        expect(L).toBeGreaterThan(20);
        expect(L).toBeLessThan(60);
        const u = [(e1 - e0) / L, (n1 - n0) / L];
        for (const [e, n, s] of [[e0, n0, -1], [e1, n1, 1]]) {
          for (const [i, j] of [[Math.floor(e / T), Math.floor(n / T)]]) {
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
              const t = tile(i + a, j + b);
              if (t && !places.hasTile((i + a + 0.5) * T, -(j + b + 0.5) * T)) places.addTile(`${i + a}_${j + b}`, i + a, j + b, t);
            }
          }
          const w = places.blockedAt(e + u[0] * s * 1.2, -(n + u[1] * s * 1.2));
          expect(w === BLOCK.BUILDING || w === BLOCK.PASSAGE, `${e},${n}`).toBe(true);
        }
      }
    }
  });

  it('dresses the shop fronts on their belts and doors', () => {
    const man = JSON.parse(readFileSync(DATA + 'manifest.json', 'utf8'));
    const t = tile(4, -2);
    const z = facadeZones(t, man.style);
    const r = planFronts(t, z, { i: 4, j: -2, tileSize: T, ...city.fronts });
    expect(r.count).toBeGreaterThan(3);
    expect(r.curves.length).toBeGreaterThan(0);
    for (let k = 0; k < r.count; k++) {
      expect(r.items[k * ITEM + 5]).toBeLessThan(2);
      expect(r.items[k * ITEM + 6] * 2.7).toBeLessThan(4.2);
    }
    const none = planFronts(t, z, { i: 4, j: -2, tileSize: T, ...city.fronts, skip: t.buildings.map((b) => b.id) });
    expect(none.count).toBe(0);
  });
});
