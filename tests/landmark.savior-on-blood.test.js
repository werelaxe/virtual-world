/**
 * Спас на Крови (src/cities/spb/landmarks/savior-on-blood.js): what the photographs settled and must not slip back.
 * The five enamel domes differ, the heights are the measured ones, the photo panels are the seven of the index; the
 * railing of the Mikhailovsky Garden is no part of it (tests/landmark.garden-railing.test.js).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildLandmark } from '../src/world/landmark/build.js';
import { meta } from '../src/cities/spb/landmarks/savior-on-blood.js';
import { PATTERNS } from '../src/cities/spb/landmarks/savior-on-blood/domes.js';

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

/** Bounds of a built level in the model's own metres. */
function bounds(r) {
  const p = r.main.attributes.position;
  const b = { x0: Infinity, x1: -Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i += 3) {
    b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]);
    b.y1 = Math.max(b.y1, p[i + 1]);
    b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]);
  }
  return b;
}

describe('savior-on-blood', () => {
  it('the four studded domes carry four different patterns', () => {
    const names = Object.keys(PATTERNS);
    expect(names.sort()).toEqual(['crosses', 'diagonal', 'goldChequer', 'lobes']);
    const grid = (f) => {
      const out = [];
      for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) { const c = f(i, j, 24, 8); out.push(c.m + (c.flat ? '-' : '^')); }
      return out;
    };
    const grids = names.map((n) => grid(PATTERNS[n]));
    for (let a = 0; a < grids.length; a++) {
      for (let b = a + 1; b < grids.length; b++) {
        let diff = 0;
        for (let i = 0; i < grids[a].length; i++) if (grids[a][i] !== grids[b][i]) diff++;
        expect(diff / grids[a].length, `${names[a]} against ${names[b]}`).toBeGreaterThan(0.3);
      }
    }
    // gold only where the photographs show it: on the south-east dome and in the crosses of the north-east one
    const has = (n, m) => grid(PATTERNS[n]).some((c) => c.startsWith(m));
    expect(has('goldChequer', 'gold')).toBe(true);
    expect(has('crosses', 'gold')).toBe(true);
    expect(has('diagonal', 'gold')).toBe(false);
    expect(has('lobes', 'gold')).toBe(false);
  });

  it('stands 81 m high at every level and within its budgets', async () => {
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const r = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod, constants: CONST, photos: null });
      const b = bounds(r);
      expect(b.y1, lod).toBeGreaterThan(80.2);
      expect(b.y1, lod).toBeLessThan(81.6);
      // the bell tower stands out to the west (the canal), the apse to the east
      expect(b.z1, lod).toBeGreaterThan(29);
      tris[lod] = r.main.triangles + (r.text ? r.text.triangles : 0);
    }
    expect(tris.near).toBeLessThan(140000);
    expect(tris.mid).toBeLessThan(26000);
    expect(tris.far).toBeLessThan(2500);
  }, 120000);

  it('asks for the seven panels of the index', () => {
    const index = JSON.parse(readFileSync(new URL('../public/data/spb/photos/index.json', import.meta.url), 'utf8'));
    const lm = index.landmarks['savior-on-blood'];
    expect(Object.keys(lm.panels).sort()).toEqual(['porch-n-carrying', 'porch-nw-crucifixion', 'porch-s-descent', 'porch-sw-deposition', 'south-glory', 'tower-n-deesis', 'west-crucifixion']);
    expect(lm.bytes).toBeLessThan(410000); // the weight allowed to this landmark: about 400 kB
    const src = readFileSync(new URL('../src/cities/spb/landmarks/savior-on-blood.js', import.meta.url), 'utf8');
    for (const id of Object.keys(lm.panels)) expect(src.includes(`'${id}'`), id).toBe(true);
  });

  it('is the church alone: the railing of the garden is a landmark of its own', async () => {
    const mid = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod: 'mid', constants: CONST, photos: null });
    expect(bounds(mid).z0).toBeGreaterThan(-31);
    expect(meta.radius).toBeLessThan(50);
    expect(meta.clear.length).toBe(3);
  }, 120000);
});
