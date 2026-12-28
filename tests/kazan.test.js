// The Kazan Cathedral is three landmark models (the cathedral and the two wings of the colonnade) drawn by
// src/cities/spb/landmarks/kazan/parts.js in one frame: each wing is anchored at its own middle, shifted from
// the cathedral's anchor. Checks that the shifted frames put every point where the cathedral frame does, and
// that the generals' clear zones land on their pedestals.
import { describe, it, expect } from 'vitest';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import { meta as body } from '../src/cities/spb/landmarks/kazan.js';
import { meta as west } from '../src/cities/spb/landmarks/kazan-colonnade-west.js';
import { meta as east } from '../src/cities/spb/landmarks/kazan-colonnade-east.js';
import { GENERALS } from '../src/cities/spb/landmarks/kazan/parts.js';
import { END, COL_D } from '../src/cities/spb/landmarks/kazan/parts.js';
import { wingColumnList, wingPiers, wingRing, roadX } from '../src/cities/spb/landmarks/kazan/wing.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { PATTERN, KIND } from '../src/world/landmark/mats.js';

const CITY = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

describe('Kazan Cathedral models', () => {
  const fb = frameOf(body, CITY);
  const wings = [
    { side: 1, meta: west },
    { side: -1, meta: east },
  ];

  it('anchors each wing in the cathedral frame, shifted to the middle of the wing', () => {
    for (const { side, meta } of wings) {
      const fw = frameOf(meta, CITY);
      expect(meta.facing).toBe(body.facing);
      expect(fw.y).toBe(fb.y);
      // the wing's origin is the cathedral-frame point (35·side, 63)
      const [ox, oz] = [35 * side, 63];
      for (const p of [[0, 0], [50 * side, 100], [12 * side, 20], [-40, 70]]) {
        const a = toWorld(fb, p[0], p[1]);
        const b = toWorld(fw, p[0] - ox, p[1] - oz);
        expect(b[0]).toBeCloseTo(a[0], 6);
        expect(b[1]).toBeCloseTo(a[1], 6);
      }
    }
  });

  it('clears the furniture round each general in his own wing model', () => {
    for (const { side, meta } of wings) {
      const fw = frameOf(meta, CITY);
      const g = GENERALS.find((o) => o.side === side);
      const want = toWorld(fb, g.x, g.z);
      const hit = meta.clear.some((z) => {
        const at = toWorld(fw, z.x, z.z);
        return Math.hypot(at[0] - want[0], at[1] - want[1]) < 0.01 && z.props === true;
      });
      expect(hit).toBe(true);
    }
  });

  it('only the cathedral replaces the OSM relation', () => {
    expect(body.replaces).toEqual([-11763697]);
    expect(west.replaces).toEqual([]);
    expect(east.replaces).toEqual([]);
  });
});

describe('the end of a wing with its passage (wing.js)', () => {
  const cols = wingColumnList(), [xw, xe] = roadX();

  it('no column stands in another, in a pier or in the road', () => {
    expect(cols.length).toBe(52);
    for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
      expect(Math.hypot(cols[i][0] - cols[j][0], cols[i][1] - cols[j][1]), `${i} and ${j}`).toBeGreaterThan(COL_D * 1.5);
    }
    for (const [x, z] of cols) {
      // the road: between the inner faces of the piers, from the south end of the straight piece to the square
      const inRoad = z > END.z0 && x + COL_D / 2 > xw && x - COL_D / 2 < xe;
      expect(inRoad, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      for (const [px, pz] of wingPiers()) expect(Math.max(Math.abs(x - px), Math.abs(z - pz))).toBeGreaterThan(END.pier / 2 + COL_D / 2);
    }
  });

  it('the eaves are one ring: the arc, the straight end with the face on the square, the arc back', () => {
    const ring = wingRing(24);
    expect(ring.some(([x, z]) => Math.abs(x - END.x1) < 1e-6 && Math.abs(z - END.z1) < 1e-6)).toBe(true);
    for (const [x, z] of ring) { expect(Number.isFinite(x) && Number.isFinite(z)).toBe(true); expect(x).toBeLessThanOrEqual(END.x1 + 1e-6); expect(z).toBeLessThanOrEqual(END.z1 + 1e-6); }
    expect(xe - xw).toBeCloseTo(6.4, 6);
  });
});

describe('levels and photo panels of the three models', () => {
  const photoVerts = (r) => { const m = r.main.attributes.aMat; let n = 0; for (let i = 0; i < r.main.count; i++) if (m[i * 4 + 1] === PATTERN.photo && m[i * 4] !== KIND.glass) n++; return n; };

  it('stay in the budget of the guide: near under 300 000, far under 2 000, sound vertices', async () => {
    for (const id of ['kazan', 'kazan-colonnade-east', 'kazan-colonnade-west']) {
      const tris = {};
      for (const lod of ['near', 'mid', 'far']) {
        const r = await buildLandmark({ city: 'spb', id, lod, constants: CITY });
        tris[lod] = r.main.triangles + (r.text ? r.text.triangles : 0);
        const pos = r.main.attributes.position;
        for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) throw new Error(`${id} ${lod}: broken vertex ${(i / 3) | 0}`);
      }
      expect(tris.near, id).toBeLessThan(300000);
      expect(tris.mid, id).toBeLessThan(tris.near / 8);
      expect(tris.far, id).toBeLessThan(2000);
      expect(tris.far, id).toBeGreaterThan(300);
    }
  }, 120000);

  it('the cathedral draws four panels, the east wing the attic relief out of the same atlas, the west wing none; all stand without the index', async () => {
    for (const lod of ['near', 'mid']) {
      const b = await buildLandmark({ city: 'spb', id: 'kazan', lod, constants: CITY });
      expect(b.photos, lod).toMatchObject({ file: 'kazan.webp', panels: 4 });
      expect(photoVerts(b)).toBeGreaterThan(0);
      const e = await buildLandmark({ city: 'spb', id: 'kazan-colonnade-east', lod, constants: CITY });
      expect(e.photos, lod).toMatchObject({ file: 'kazan.webp', panels: 1 });
      const w = await buildLandmark({ city: 'spb', id: 'kazan-colonnade-west', lod, constants: CITY });
      expect(w.photos).toBeUndefined();
      for (const id of ['kazan', 'kazan-colonnade-east']) {
        const bare = await buildLandmark({ city: 'spb', id, lod, constants: CITY, photos: null });
        expect(photoVerts(bare), id).toBe(0);
        expect(bare.photos).toBeUndefined();
      }
    }
    const far = await buildLandmark({ city: 'spb', id: 'kazan', lod: 'far', constants: CITY });
    expect(photoVerts(far)).toBe(0);
  }, 120000);
});
