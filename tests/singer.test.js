/**
 * The Singer House (src/cities/spb/landmarks/singer.js): the plan of the corner, the heights of the dossier (§3.9), the
 * budget of every level and the photo panels of the name on the parapets.
 */
import { describe, it, expect, vi } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { KIND, PATTERN } from '../src/world/landmark/mats.js';
import { meta, PLAN } from '../src/cities/spb/landmarks/singer.js';

vi.setConfig({ testTimeout: 120000 });

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const model = (lod, o = {}) => buildLandmark({ city: 'spb', id: 'singer', lod, constants: CONST, collision: false, ...o });
const top = (r) => { const p = r.main.attributes.position; let y = -Infinity; for (let i = 1; i < p.length; i += 3) y = Math.max(y, p[i]); return y; };

describe('the Singer House', () => {
  it('stands on its outline: a round bow of 3.6 m joins the two fronts, the tower over it', () => {
    const { A, D, P1, P2, O, T, BOW_R, THETA, RING } = PLAN;
    expect(Math.hypot(P1[0] - O[0], P1[1] - O[1])).toBeCloseTo(BOW_R, 6);
    expect(Math.hypot(P2[0] - O[0], P2[1] - O[1])).toBeCloseTo(BOW_R, 6);
    expect((THETA * 180) / Math.PI).toBeGreaterThan(88);
    expect((THETA * 180) / Math.PI).toBeLessThan(96);
    // the fronts keep the lengths of the map: about 26 m on the avenue and 50 m on the canal without the bow
    expect(Math.hypot(P1[0] - A[0], P1[1] - A[1])).toBeGreaterThan(25);
    expect(Math.hypot(D[0] - P2[0], D[1] - P2[1])).toBeGreaterThan(49.5);
    // the chord of the bow is the chamfer of the map, within half a metre
    const mid = RING[3], osm = [16.6, 24.4];
    expect(Math.hypot((mid[0] + RING[4][0]) / 2 - osm[0], (mid[1] + RING[4][1]) / 2 - osm[1])).toBeLessThan(0.6);
    expect(Math.hypot(T[0] - O[0], T[1] - O[1])).toBeLessThan(1);
  });

  it('keeps the heights of the dossier: cornice 23.5 m, globe of 2.8 m, its top at about 40.5 m', async () => {
    expect(PLAN.CORN).toBe(23.5);
    expect(PLAN.DOME.globe * 2).toBeCloseTo(2.8, 6);
    expect(PLAN.TOP).toBeGreaterThan(40);
    expect(PLAN.TOP).toBeLessThan(41);
    expect(meta.height).toBeCloseTo(PLAN.TOP, 1);
    for (const lod of ['near', 'mid', 'far']) {
      const y = top(await model(lod));
      expect(y, lod).toBeGreaterThan(PLAN.TOP - 0.35);
      expect(y, lod).toBeLessThan(PLAN.TOP + 0.6);
    }
  });

  it('stays in its budget at every level and has no broken vertex', async () => {
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const r = await model(lod);
      expect(r.missing, lod).toEqual([]);
      for (const v of r.main.attributes.position) if (!Number.isFinite(v)) throw new Error(`${lod}: broken vertex`);
      for (const v of r.main.attributes.normal) if (!Number.isFinite(v)) throw new Error(`${lod}: broken normal`);
      tris[lod] = r.tris;
    }
    expect(tris.near).toBeLessThan(140000);
    expect(tris.mid).toBeLessThan(tris.near / 6);
    expect(tris.far).toBeLessThan(2000);
    expect(tris.far).toBeGreaterThan(300);
    // a lower quality costs no more
    const low = await model('near', { quality: 0.5 });
    expect(low.tris).toBeLessThanOrEqual(tris.near);
  });

  it('shows the name on three parapets out of the photograph, and draws it itself without the index', async () => {
    const photoVerts = (r) => { const m = r.main.attributes.aMat; let n = 0; for (let i = 0; i < r.main.count; i++) if (m[i * 4 + 1] === PATTERN.photo && m[i * 4] !== KIND.glass) n++; return n; };
    for (const lod of ['near', 'mid']) {
      const r = await model(lod);
      expect(r.photos, lod).toMatchObject({ file: 'singer.webp', panels: 9 });
      expect(photoVerts(r)).toBeGreaterThan(0);
      const bare = await model(lod, { photos: null });
      expect(photoVerts(bare)).toBe(0);
      expect(bare.photos).toBeUndefined();
    }
    const bare = await model('near', { photos: null });
    expect(bare.items.some((t) => /ЗИНГЕРЪ/.test(t.text || ''))).toBe(true);
    expect(photoVerts(await model('far'))).toBe(0);
  });
});
