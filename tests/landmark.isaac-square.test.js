/**
 * The frame of St Isaac's Square: the hotels Astoria and Angleterre, the former German Embassy, the Main Post Office with its
 * gallery over Pochtamtskaya. What the photographs fix must stay: the number of axes and columns, the measured heights, the
 * mapped footprint, one outline at every level; and people and cars must pass under the gallery.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as astoria from '../src/cities/spb/landmarks/hotel-astoria.js';
import * as A from '../src/cities/spb/landmarks/hotel-astoria/plan.js';
import * as angleterre from '../src/cities/spb/landmarks/angleterre.js';
import * as embassy from '../src/cities/spb/landmarks/german-embassy.js';
import * as post from '../src/cities/spb/landmarks/main-post-office.js';
import * as P from '../src/cities/spb/landmarks/main-post-office/plan.js';
import { G } from '../src/cities/spb/landmarks/main-post-office/gallery.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'hotel-astoria': astoria, angleterre, 'german-embassy': embassy, 'main-post-office': post };
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 120000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** Heights of the collision faces over a local point, bottom to top. */
function facesAt(id, x, z) {
  const { meta } = MODELS[id], f = frameOf(meta, CONST), t = out[id].near.collision.tris, found = [];
  const a = (meta.facing * Math.PI) / 180, c = Math.cos(Math.PI - a), s = Math.sin(Math.PI - a), X = x * c + z * s, Z = -x * s + z * c;
  for (let i = 0; i < t.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(i, i + 9), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (X - cx) + (cx - bx) * (Z - cz)) / d, v = ((cz - az) * (X - cx) + (ax - cx) * (Z - cz)) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) found.push(u * ay + v * by + (1 - u - v) * cy - f.y);
  }
  return found.sort((p, q) => p - q);
}

const steps = (a) => a.slice(1).map((x, i) => x - a[i]);

describe("the frame of St Isaac's Square", () => {
  it('Astoria: fourteen axes on both streets, every list of the front as long as the axes', () => {
    for (const s of [A.WEST, A.SOUTH]) {
      expect(s.axes.length).toBe(14);
      expect(s.third.length).toBe(14);
      expect(s.panel.length).toBe(14);
      expect(s.ground.length).toBe(14);
      expect(s.piers.length).toBe(13);
      for (const d of steps(s.axes)) expect(Math.abs(d - (s === A.WEST ? 4.25 : 3.93))).toBeLessThan(0.15);
    }
  });

  it('Angleterre: twenty-five axes to the square and five to Voznesensky, two door bays', () => {
    const { SQUARE, SHORT } = angleterre;
    expect(SQUARE.axes.length).toBe(25);
    expect(SHORT.axes.length).toBe(5);
    expect(SQUARE.shops.length).toBe(11);
    for (const d of SQUARE.doors) expect(SQUARE.axes).toContain(d);
    for (const d of steps(SQUARE.axes)) expect(d).toBeGreaterThan(2);
  });

  it('the embassy: fourteen columns at an even pace, a window or a door in each of the fifteen bays between them and the piers', () => {
    const { COLUMNS, BAYS, PORTICO, SIDE, CORNER } = embassy;
    expect(COLUMNS.length).toBe(14);
    expect(BAYS.length).toBe(15);
    for (const d of steps(COLUMNS)) expect(d).toBeCloseTo(PORTICO.step, 6);
    COLUMNS.forEach((x, i) => { expect(BAYS[i]).toBeLessThan(x); expect(BAYS[i + 1]).toBeGreaterThan(x); });
    expect(CORNER.axes.length).toBe(3);
    expect(SIDE.axes.length + 1).toBe(16);
  });

  it('the post office: four columns with the middle pair wide apart, five axes on each side of them, five arches on the gallery', () => {
    const [a, b, c, d] = P.PORTICO.columns;
    expect(c - b).toBeGreaterThan(1.4 * (b - a));
    expect(d - c).toBeCloseTo(b - a, 1);
    expect(P.SIDES[P.PORTICO.side].kind).toBe('portico');
    expect(P.SIDES[P.PORTICO.side - 2].axes.length).toBe(5);
    expect(P.SIDES[P.PORTICO.side + 2].axes.length).toBe(5);
    expect(G.axes.length).toBe(5);
    expect(G.axes[2]).toBeCloseTo(G.c, 1); // the clock stands over the crown of the arch
  });

  it('covers the mapped buildings and only them, at every level', async () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const side = await loadSidecar('spb', id), f = frameOf(m.meta, CONST);
      const boxes = m.meta.replaces.map((osm) => outlineOf(f, side, osm).bounds);
      const o = { minX: Math.min(...boxes.map((b) => b.minX)), maxX: Math.max(...boxes.map((b) => b.maxX)), minZ: Math.min(...boxes.map((b) => b.minZ)), maxZ: Math.max(...boxes.map((b) => b.maxZ)) };
      for (const lod of LODS) {
        const b = out[id][lod].bounds;
        for (const d of [o.minX - b[0], b[3] - o.maxX, o.minZ - b[2], b[5] - o.maxZ]) {
          expect(d, `${id} ${lod}`).toBeGreaterThan(-0.6);
          expect(d, `${id} ${lod}`).toBeLessThan(2.6); // cornices, canopies, steps
        }
        expect(b[4], `${id} ${lod}`).toBeLessThan(m.meta.height + 4); // masts
        expect(b[1], `${id} ${lod}`).toBeLessThan(-0.15); // the granite goes below the pavement
      }
    }
  });

  it('keeps the measured heights at every level', () => {
    const [, , , o, e] = embassy.STREET, ex = Math.max(o[0], e[0]), ez = (o[1] + e[1]) / 2;
    for (const lod of LODS) {
      // the gable and the eaves of the post office, the roof of the gallery
      const p = P.PORTICO, s = P.SIDES[p.side], x = (s.a[0] + s.b[0]) / 2, r = out['main-post-office'][lod];
      expect(Math.abs(topOver(r, x - 0.6, x + 0.6, s.a[1] - 0.4, s.a[1] + 1.4) - (P.Y.eave + 2.45))).toBeLessThan(0.6);
      expect(Math.abs(topOver(r, 36, 38.5, 20, 45) - P.Y.eave)).toBeLessThan(0.3);
      expect(topOver(r, -29, -21, 54, 72)).toBeGreaterThan(G.roof);
      expect(topOver(r, -29, -21, 54, 72)).toBeLessThan(G.top + G.sign.h + 0.3);
      // the flat cornice of the embassy, the ridge of the Angleterre, the ridge of the Astoria
      expect(Math.abs(topOver(out['german-embassy'][lod], ex - 3, ex + 1.5, ez - 1.5, ez + 1.2) - embassy.Y.attic)).toBeLessThan(0.8);
      expect(out.angleterre[lod].bounds[4]).toBeGreaterThan(angleterre.Y.ridge - 0.05);
      expect(out['hotel-astoria'][lod].bounds[4]).toBeGreaterThan(A.Y.ridge - 0.05);
    }
  });

  it('lets cars and people pass under the gallery and nobody through its piers', () => {
    const x = -22.715 - G.deep / 2, z = (s) => 70.92 - s, over = (s) => facesAt('main-post-office', x, z(s));
    for (const s of [G.c, G.c - 4, G.c + 4]) expect(Math.min(...over(s))).toBeGreaterThan(4.4);
    for (const [a, b] of G.walks) expect(Math.min(...over((a + b) / 2))).toBeGreaterThan(2.8);
    // the piers: a wall line across each of them
    const segs = out['main-post-office'].near.collision.segs;
    expect(segs.length).toBeGreaterThan(0);
    // nothing across the roadway or the two footways between the knees and the hat of a walker, the piers beside them stop him
    const a = Math.PI - (post.meta.facing * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    const hits = (s) => {
      let n = 0;
      for (let i = 0; i < segs.length; i += 6) {
        if (segs[i + 4] > 0.15 + 1.9 || segs[i + 5] < 0.7) continue;
        const L = [0, 2].map((k) => [segs[i + k] * c - segs[i + k + 1] * sn, segs[i + k] * sn + segs[i + k + 1] * c]);
        if (Math.abs(L[0][0] + 22.715) < 0.05 && Math.abs(L[1][0] + 22.715) < 0.05 && Math.min(L[0][1], L[1][1]) < z(s) && Math.max(L[0][1], L[1][1]) > z(s)) n++;
      }
      return n;
    };
    for (const s of [G.c, G.c - 4, G.c + 4, ...G.walks.map(([a, b]) => (a + b) / 2)]) expect(hits(s), `wall across the street at ${s}`).toBe(0);
    for (const s of [0.25, 3, 14.5]) expect(hits(s), `pier at ${s}`).toBeGreaterThan(0);
    expect(G.walks[0][1]).toBeLessThan(G.c - G.arch.r);
    expect(G.c + G.arch.r).toBeLessThan(G.walks[1][0]);
  });

  it('stays in the budget', () => {
    for (const id of Object.keys(MODELS)) {
      const { near, mid, far } = out[id];
      expect(near.tris, id).toBeLessThan(150000);
      expect(mid.tris, id).toBeLessThan(near.tris / 5);
      expect(far.tris, id).toBeLessThan(2500);
    }
  });

  it('has a card for every model, the same in the source and in the baked data', () => {
    const read = (f) => fs.readFileSync(new URL(`../${f}/landmarks-info.json`, import.meta.url), 'utf8');
    const a = JSON.parse(read('cities/spb')), b = JSON.parse(read('public/data/spb'));
    for (const [id, m] of Object.entries(MODELS)) {
      expect(a[id].text.length).toBeGreaterThan(80);
      expect(a[id].osm).toEqual(m.meta.replaces);
      expect(b[id]).toEqual(a[id]);
    }
  });
});
