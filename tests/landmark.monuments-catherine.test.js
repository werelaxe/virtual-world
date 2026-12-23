/**
 * The monument to Catherine II on Ostrovsky Square: the empress and the nine persons of her reign, sculpted by scripts/monuments/ and
 * baked, the bronze ornaments, the stone and the garden round it. The files and their recipes, ten heads of ten persons, the levels
 * with and without the files, budgets, and that a walker can climb the platform.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import * as model from '../src/cities/spb/landmarks/catherine-monument.js';
import { H, NAMES, STEPS, R } from '../src/cities/spb/landmarks/catherine-monument/stone.js';
import { LAMPS, CHAIN } from '../src/cities/spb/landmarks/catherine-monument/garden.js';
import { POSES, SCALE } from '../scripts/monuments/catherine/poses.js';
import { PARTS } from '../scripts/monuments/catherine.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/catherine-monument/sculpts/', import.meta.url));
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.sculpt.json')).map((f) => f.replace('.sculpt.json', '')).sort();
const PEOPLE = [...model.NINE.map((q) => q.name), 'catherine'];
const recipeOf = (n) => JSON.parse(readFileSync(`${DIR}${n}.sculpt.json`, 'utf8'));
const read = (n, level) => openSculpt(new Uint8Array(readFileSync(`${DIR}${n}.${level}.vws`)));
async function filesOf(lod) {
  const got = new Map();
  for (const f of model.sculpts({ lod, quality: 1 })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files) => ({ lod, quality: 1, seed: 1, season: 'summer', sculpt: (n) => (files && files.get(n)) || null });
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

describe('the sculpts', () => {
  it('are the empress, the nine and three ornaments, each from a part of its own', () => {
    expect(FILES).toEqual([...PEOPLE, 'bracket', 'cartouche', 'swag'].sort());
    expect(FILES).toEqual(Object.keys(PARTS).sort());
    expect(new Set(FILES.map((n) => recipeOf(n).source)).size).toBe(FILES.length);
  });

  for (const name of FILES) {
    it(`${name}: every level is there, sound and as large as its recipe says`, async () => {
      const r = recipeOf(name);
      for (const level of ['near', 'lite', 'mid', 'far']) {
        const m = level === 'far' ? decodeSculpt(fromBase64((await import(`${DIR}${name}.far.js`)).default)) : await read(name, level);
        expect(m.triangles, level).toBeLessThanOrEqual(r.levels[level] * 1.03);
        expect(m.triangles, level).toBeGreaterThan(r.levels[level] * 0.85);
        const f = faults(m, m.count, m.idx.length);
        expect(f.bad, level).toBe(0);
        expect(f.back, level).toBeLessThan({ near: 0.04, lite: 0.06, mid: 0.17, far: 0.35 }[level]);
      }
      expect(existsSync(`${DIR}${name}.near.vws`)).toBe(true);
    });
  }

  it('gives every person a head region, and no two heads are alike', async () => {
    const shape = {};
    for (const n of PEOPLE) {
      const box = recipeOf(n).regions.find((q) => q.name === 'head').box, m = await read(n, 'near'), c = [0, 1, 2].map((i) => (box[i] + box[i + 3]) / 2), k0 = (box[3] - box[0]) / 2, hist = new Array(24).fill(0); let sum = 0;
      for (let i = 0; i < m.count; i++) { const p = [0, 1, 2].map((j) => (m.pos[i * 3 + j] - c[j]) / k0); if (p.some((v) => Math.abs(v) > 1)) continue; hist[Math.min(23, Math.floor(Math.hypot(...p) * 14))]++; sum++; }
      expect(sum, n).toBeGreaterThan(900);
      shape[n] = hist.map((v) => v / sum);
    }
    for (const a of PEOPLE) for (const b of PEOPLE) if (a < b) expect(shape[a].reduce((s, v, i) => s + Math.abs(v - shape[b][i]), 0), `${a} and ${b}`).toBeGreaterThan(0.08);
  });

  it('weighs little enough for one monument', () => {
    const size = (level) => FILES.reduce((s, n) => s + readFileSync(`${DIR}${n}.${level}.vws`).length, 0);
    expect(size('near')).toBeLessThan(1.7e6);
    expect(size('mid')).toBeLessThan(1.2e5);
  });
});

describe('the model', () => {
  it('keeps the budget of every level, with clean normals', async () => {
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const g = model.build(k, env(lod, await filesOf(lod)));
      tris[lod] = g.tris;
      const f = faults(g, g.nv, g.ni);
      expect(f.bad, lod).toBe(0);
      expect(f.back, lod).toBeLessThan({ near: 0.02, mid: 0.06, far: 0.12 }[lod]);
      const b = g.bounds();
      expect(b[4], lod).toBeGreaterThan(13.2);
      expect(b[4], lod).toBeLessThan(14.2);
      expect(Math.max(-b[0], b[3], -b[2], b[5]), lod).toBeLessThan(model.meta.radius);
    }
    expect(tris.near).toBeLessThan(300000);
    expect(tris.near).toBeGreaterThan(230000);
    expect(tris.mid).toBeLessThan(tris.near * 0.1);
    expect(tris.far).toBeLessThan(2500);
  });

  it('stands with kit figures while the files are missing', () => {
    for (const lod of ['near', 'mid']) {
      const g = model.build(k, env(lod, null));
      expect(faults(g, g.nv, g.ni).bad).toBe(0);
      expect(g.bounds()[4]).toBeGreaterThan(12.8);
    }
  });

  it('puts the nine where the photographs have them, each over his name', () => {
    expect(model.NINE.length).toBe(9);
    model.NINE.forEach((q, i) => {
      expect(POSES[q.name].az, q.name).toBe(q.az);
      expect(NAMES[i][0], q.name).toBe(q.az);
    });
    expect(H.bench - H.plate).toBeCloseTo(0.535 * SCALE, 2);
    expect(R.plate / SCALE).toBeCloseTo(1.246, 2);
  });

  it('lights four candelabra of four lanterns where the map has its lamps', () => {
    expect(model.meta.lamps.length).toBe(16);
    expect(model.meta.clear.length).toBe(1 + LAMPS.length);
    for (const l of model.meta.lamps) expect(Math.min(...LAMPS.map(([x, z]) => Math.hypot(l.x - x, l.z - z)))).toBeLessThan(0.8);
    expect(CHAIN.r).toBeLessThan(model.meta.clear[0].r);
  });

  it('can be climbed to the foot of the drum', async () => {
    let y = 0;
    for (const [, top] of STEPS) { expect(top - y).toBeLessThanOrEqual(0.55); y = top; }
    expect(y).toBe(H.foot);
    const floors = [], c = new Proxy({}, { get: (_, n) => (...a) => { if (n === 'floor') floors.push(a[1]); return c; } });
    model.collision(c);
    for (const [, top] of STEPS) expect(floors).toContain(top);
  });
});
