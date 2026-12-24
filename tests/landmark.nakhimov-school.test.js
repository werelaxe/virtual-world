/**
 * Нахимовское училище (src/cities/spb/landmarks/nakhimov-school.js): what the panoramas fix must stay: the axes of the windows between
 * the eight piers of the embankment front, the measured heights, the tower on its triangulated axis, the bust and the clock, the mapped
 * footprint, the same outline at every level.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { KIND } from '../src/world/landmark/mats.js';
import { meta, AXES, PIERS, RING, TOWER } from '../src/cities/spb/landmarks/nakhimov-school.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const out = {};

beforeAll(async () => {
  for (const lod of LODS) out[lod] = await buildLandmark({ city: 'spb', id: 'nakhimov-school', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** Panes of glass on the long front whose lower edge lies between two heights: their middles. */
function panes(r, y0, y1) {
  const { position: p, aMat } = r.main.attributes, idx = r.main.index, seen = new Map();
  const tri = idx ? idx.length / 3 : p.length / 9;
  for (let t = 0; t < tri; t++) {
    const v = [0, 1, 2].map((k) => (idx ? idx[t * 3 + k] : t * 3 + k));
    if (aMat[v[0] * 4] !== KIND.glass || v.some((i) => p[i * 3 + 2] < -0.5 || p[i * 3 + 2] > 0.3 || Math.abs(p[i * 3]) > 35)) continue;
    const y = Math.min(...v.map((i) => p[i * 3 + 1]));
    if (y < y0 || y > y1) continue;
    const xs = v.map((i) => p[i * 3]), x = (Math.min(...xs) + Math.max(...xs)) / 2;
    seen.set(Math.round(x * 5), x);
  }
  return [...seen.values()].sort((a, b) => a - b);
}

describe('nakhimov-school', () => {
  it('has the windows of the fourth storey on the measured axes, between the piers', () => {
    const want = AXES.filter((a) => a.u).map((a) => a.x).sort((a, b) => a - b);
    expect(want.length).toBe(22);
    for (const lod of ['near', 'mid']) {
      const got = panes(out[lod], 14.7, 15.2);
      for (const x of want) expect(Math.min(...got.map((g) => Math.abs(g - x)))).toBeLessThan(0.12);
      for (const [p] of PIERS) for (const x of got) expect(Math.abs(x - p)).toBeGreaterThan(0.75 + 0.45);
    }
  });

  it('stands on the mapped outline; only cornices, piers and steps go beyond it', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'nakhimov-school'), 28712204);
    const b = out.near.bounds;
    expect(Math.min(...RING.map((p) => p[0]))).toBeCloseTo(o.bounds.minX, 0);
    expect(Math.max(...RING.map((p) => p[0]))).toBeCloseTo(o.bounds.maxX, 0);
    expect(Math.min(...RING.map((p) => p[1]))).toBeCloseTo(o.bounds.minZ, 0);
    for (const [d, max] of [[o.bounds.minX - b[0], 1.2], [b[3] - o.bounds.maxX, 1.2], [b[5] - o.bounds.maxZ, 2], [o.bounds.minZ - b[2], 1.2]]) {
      expect(d).toBeGreaterThan(0);
      expect(d).toBeLessThan(max);
    }
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of LODS) {
      const r = out[lod];
      expect(topOver(r, TOWER.x - 0.6, TOWER.x + 0.6, TOWER.z - 0.6, TOWER.z + 0.6)).toBeCloseTo(55.2, 0); // the needle
      expect(topOver(r, 15, 19, 0.05, 1)).toBeCloseTo(27.1, 0); // the big gable
      expect(topOver(r, -31, -26, 0.05, 1)).toBeCloseTo(26.4, 0); // the gable of the left risalit
      expect(Math.abs(topOver(r, -36, -35.2, 0.3, 1.5) - 22.6)).toBeLessThan(0.4); // the attic cornice at the corner of the long part
      expect(topOver(r, -48, -38, -4.2, -3)).toBeLessThan(22.5); // the link is lower
    }
  });

  it('shows the bronze bust of Peter the Great under a clock that goes', () => {
    const { position: p, aMat } = out.near.main.attributes;
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < p.length / 3; i++) if (aMat[i * 4] === KIND.bronze && Math.abs(p[i * 3] - 17.12) < 2) {
      y0 = Math.min(y0, p[i * 3 + 1]);
      y1 = Math.max(y1, p[i * 3 + 1]);
    }
    expect(y0).toBeGreaterThan(10.8);
    expect(y1).toBeLessThan(15);
    expect(y1 - y0).toBeGreaterThan(2);
    expect(JSON.stringify(out.near.items || out.near.text?.items || [])).toContain('clock');
  });

  it('stays in its budgets, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(150000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['mid', 'far']) for (let i = 0; i < 6; i++) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.65);
    expect(out.near.collision.segs.length).toBeGreaterThan(0);
  });

  it('has a card of its own, the same in both files', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)['nakhimov-school'];
    expect(card.year).toBe('1909–1911');
    expect(card.osm).toEqual(meta.replaces);
  });
});
