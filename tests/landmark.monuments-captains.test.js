/**
 * The captains and the odd ones: Suvorov as Mars, Kutuzov and Barclay de Tolly before the Kazan Cathedral, Lenin on the armoured car,
 * the seated Peter of Mikhail Shemyakin. All are clay in code (scripts/monuments/), baked beside their models. The files and their
 * recipes, the pose that makes each of them himself, the levels with and without the files, budgets, and what a walker can climb.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import * as suvorov from '../src/cities/spb/landmarks/suvorov-monument.js';
import * as east from '../src/cities/spb/landmarks/kazan-colonnade-east.js';
import * as west from '../src/cities/spb/landmarks/kazan-colonnade-west.js';
import * as lenin from '../src/cities/spb/landmarks/finlyandsky-lenin.js';
import * as peter from '../src/cities/spb/landmarks/peter-shemyakin.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const DIR = (of) => fileURLToPath(new URL(`../src/cities/spb/landmarks/${of}/sculpts/`, import.meta.url));
/** name: [folder, the clay module, the part of a recipe that is a head]. */
const WORKS = {
  'suvorov-mars': ['suvorov-monument', 'suvorov', 'helmet'], 'suvorov-altar': ['suvorov-monument', 'suvorov'], 'suvorov-genii': ['suvorov-monument', 'suvorov-genii'],
  'kazan-kutuzov': ['kazan', 'kutuzov', 'head'], 'kazan-barclay': ['kazan', 'barclay', 'head'], 'lenin-turret': ['finlyandsky-lenin', 'lenin', 'head'], 'peter-seated': ['peter-shemyakin', 'peter-shemyakin', 'head'], 'peter-hands': ['peter-shemyakin', 'peter-hands'],
  'kazan-vladimir': ['kazan', 'saint-vladimir', 'head'],
};
/** model: [module, triangles allowed near and at mid]. */
const MODELS = { suvorov: [suvorov, 240000, 12000], east: [east, 200000, 12500], west: [west, 200000, 12500], lenin: [lenin, 80000, 9000], peter: [peter, 105000, 9000] };
const recipeOf = (n) => JSON.parse(readFileSync(`${DIR(WORKS[n][0])}${n}.sculpt.json`, 'utf8'));
const read = (n, level) => openSculpt(new Uint8Array(readFileSync(`${DIR(WORKS[n][0])}${n}.${level}.vws`)));
async function filesOf(model, lod, quality = 1) {
  const got = new Map();
  for (const f of model.sculpts({ lod, quality })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files) => ({ lod, quality: 1, seed: 1, season: 'summer', dayOfYear: 180, outline: () => null, sculpt: (n) => (files && files.get(n)) || null });
/** Broken vertices and the share of the surface whose normals look the other way. */
function faults({ pos, nrm, idx }, nv, ni) {
  let bad = 0, back = 0, area = 0;
  for (let i = 0; i < nv; i++) if (!Number.isFinite(pos[i * 3] + pos[i * 3 + 1] + pos[i * 3 + 2]) || !(Math.abs(Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) - 1) < 0.03)) bad++;
  for (let t = 0; t < ni; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((i) => pos[b + i] - pos[a + i]), v = [0, 1, 2].map((i) => pos[c + i] - pos[a + i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = Math.hypot(...n);
    if (s < 1e-10) continue;
    area += s;
    if (n[0] * (nrm[a] + nrm[b] + nrm[c]) + n[1] * (nrm[a + 1] + nrm[b + 1] + nrm[c + 1]) + n[2] * (nrm[a + 2] + nrm[b + 2] + nrm[c + 2]) <= 0) back += s;
  }
  return { bad, back: back / area };
}
/** Share of the vertices of a mesh inside a box. */
const inside = (m, [x0, y0, z0, x1, y1, z1]) => { let n = 0; for (let i = 0; i < m.count; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) n++; } return n / m.count; };

describe('the sculpts', () => {
  for (const name of Object.keys(WORKS)) {
    it(`${name}: every level is there, sound and as large as its recipe says`, async () => {
      const r = recipeOf(name);
      expect(r.source).toContain(`scripts/monuments/${WORKS[name][1]}.js`);
      for (const level of ['near', 'lite', 'mid', 'far']) {
        const m = level === 'far' ? decodeSculpt(fromBase64((await import(`${DIR(WORKS[name][0])}${name}.far.js`)).default)) : await read(name, level);
        expect(m.triangles, level).toBeLessThanOrEqual(r.levels[level] * 1.2);
        expect(m.triangles, level).toBeGreaterThan(r.levels[level] * 0.8);
        expect(m.triangles, level).toBeLessThanOrEqual({ near: 60000, lite: 26000, mid: 9000, far: 1000 }[level]);
        const f = faults(m, m.count, m.idx.length);
        expect(f.bad, level).toBe(0);
        // thin mantles and wings of a figure of some 1 500 triangles close up into one skin: a normal then belongs to both its sides
        expect(f.back, level).toBeLessThan(level === 'far' ? 0.27 : m.triangles < 2500 ? 0.2 : 0.06);
      }
    });
  }

  it('gives every person a head of his own', async () => {
    const people = Object.keys(WORKS).filter((n) => WORKS[n][2]), shape = {};
    for (const n of people) {
      const box = recipeOf(n).regions.find((q) => q.name === WORKS[n][2]).box, m = await read(n, 'near'), c = [0, 1, 2].map((i) => (box[i] + box[i + 3]) / 2), k0 = (box[3] - box[0]) / 2, hist = new Array(24).fill(0);
      let sum = 0;
      for (let i = 0; i < m.count; i++) { const p = [0, 1, 2].map((j) => (m.pos[i * 3 + j] - c[j]) / k0); if (p.some((v) => Math.abs(v) > 1)) continue; hist[Math.min(23, Math.floor(Math.hypot(...p) * 14))]++; sum++; }
      expect(sum, n).toBeGreaterThan(1500);
      shape[n] = hist.map((v) => v / sum);
    }
    for (const a of people) for (const b of people) if (a < b) expect(shape[a].reduce((s, v, i) => s + Math.abs(v - shape[b][i]), 0), `${a} and ${b}`).toBeGreaterThan(0.08);
  });

  it('keeps what makes each of them himself', async () => {
    // Kutuzov points with a baton to his left front, Barclay lets his hang, Lenin stretches out his right arm above the shoulder
    expect(inside(await read('kazan-kutuzov', 'near'), [0.36, 1.35, 0.4, 0.7, 1.7, 0.95])).toBeGreaterThan(0.02);
    const barclay = await read('kazan-barclay', 'near');
    expect(inside(barclay, [0.22, 0.75, 0.0, 0.7, 1.05, 0.4])).toBeGreaterThan(0.02);
    expect(inside(barclay, [0.3, 1.2, 0.3, 0.9, 1.8, 1])).toBe(0);
    const l = await read('lenin-turret', 'near');
    expect(inside(l, [-0.75, 1.4, 0.55, -0.35, 1.9, 1.0])).toBeGreaterThan(0.03);
    expect(inside(l, [0.18, 1.15, 0, 0.5, 1.4, 0.25])).toBeGreaterThan(0.03);
    // the seated Peter: a head of life size on a body half as large again, both hands before him on the arms of the chair
    const p = await read('peter-seated', 'near'), wide = (y0, y1) => { let a = 9, b = -9; for (let i = 0; i < p.count; i++) if (p.pos[i * 3 + 1] > y0 && p.pos[i * 3 + 1] < y1) { a = Math.min(a, p.pos[i * 3]); b = Math.max(b, p.pos[i * 3]); } return b - a; };
    expect(wide(1.72, 1.89)).toBeLessThan(0.21);
    expect(wide(0.9, 1.1)).toBeGreaterThan(0.9);
    const h = await read('peter-hands', 'near');
    expect(inside(h, [-0.5, 0.8, 0.1, -0.3, 1.1, 0.55])).toBeGreaterThan(0.4);
    expect(inside(h, [0.3, 0.8, 0.1, 0.6, 1.1, 0.55])).toBeGreaterThan(0.4);
  });
});

describe('the models', () => {
  for (const [name, [model, near, mid]] of Object.entries(MODELS)) {
    it(`${name}: keeps the budget of every level, stands with and without its files`, async () => {
      const top = {};
      for (const lod of ['near', 'mid', 'far']) {
        const files = await filesOf(model, lod), g = model.build(k, env(lod, files)), f = faults(g, g.nv, g.ni);
        expect(f.bad, lod).toBe(0);
        expect(f.back, lod).toBeLessThan(lod === 'far' ? 0.06 : 0.03);
        expect(g.tris, lod).toBeLessThan({ near, mid, far: 2500 }[lod]);
        top[lod] = g.bounds()[4];
        const bare = model.build(k, env(lod, null));
        expect(faults(bare, bare.nv, bare.ni).bad, lod).toBe(0);
        expect(Math.abs(bare.bounds()[4] - top.near), lod).toBeLessThan(0.7);
      }
      // the silhouette stands as high as the thing itself
      expect(Math.abs(top.far - top.near)).toBeLessThan(0.12);
      expect(Math.abs(top.mid - top.near)).toBeLessThan(0.12);
      expect(model.sculpts({ lod: 'far', quality: 1 }).length).toBe(0);
      expect(model.sculpts({ lod: 'near', quality: 0.75 }).every((f) => f.level === 'lite')).toBe(true);
    });
  }

  it('weigh little enough to come while one walks up', () => {
    for (const [folder, names] of [['suvorov-monument', ['suvorov-mars', 'suvorov-altar', 'suvorov-genii']], ['kazan', ['kazan-kutuzov', 'kazan-barclay', 'kazan-vladimir']], ['finlyandsky-lenin', ['lenin-turret']], ['peter-shemyakin', ['peter-seated', 'peter-hands']]]) {
      expect(names.reduce((s, n) => s + readFileSync(`${DIR(folder)}${n}.near.vws`).length, 0), folder).toBeLessThan(8e5);
    }
  });

  it('plant the beds in summer only', () => {
    for (const model of [suvorov, east]) {
      const at = (dayOfYear) => model.build(k, { ...env('near', null), dayOfYear }).tris;
      expect(at(200)).toBeGreaterThan(at(20) + 5000);
    }
  });
});
