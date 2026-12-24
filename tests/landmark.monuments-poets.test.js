/**
 * Pushkin on Arts Square and Krylov in the Summer Garden: the bronze sculpted by scripts/monuments/ and baked, the stone, the railing and the bed round it.
 * The files against their recipes, the levels with and without the files, budgets, sizes, seasons, and what a walker runs into.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import * as pushkin from '../src/cities/spb/landmarks/pushkin-monument.js';
import * as krylov from '../src/cities/spb/landmarks/krylov-monument.js';
import * as siskin from '../src/cities/spb/landmarks/chizhik-pyzhik.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const dirOf = (id) => fileURLToPath(new URL(`../src/cities/spb/landmarks/${id}/sculpts/`, import.meta.url));
const WORKS = [
  { model: pushkin, files: ['pushkin'], height: 7.9, near: [70000, 95000], mid: [8000, 12000], bytes: 0.4e6 },
  { model: krylov, files: ['krylov', 'krylov-back', 'krylov-front', 'krylov-left', 'krylov-right'], height: 6.5, near: [220000, 300000], mid: [8000, 16000], bytes: 1.6e6 },
];

async function filesOf(model, lod) {
  const got = new Map();
  for (const f of model.sculpts({ lod, quality: 1 })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files, more = {}) => ({ lod, quality: 1, seed: 1, season: 'summer', dayOfYear: 172, sculpt: (n) => (files && files.get(n)) || null, ...more });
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

for (const { model, files, height, near, mid, bytes } of WORKS) describe(model.meta.id, () => {
  const dir = dirOf(model.meta.id);

  it('has its sculptures, every level sound and as large as the recipe says', async () => {
    expect(readdirSync(dir).filter((f) => f.endsWith('.sculpt.json')).map((f) => f.replace('.sculpt.json', '')).sort()).toEqual(files);
    let size = 0;
    for (const name of files) {
      const r = JSON.parse(readFileSync(`${dir}${name}.sculpt.json`, 'utf8'));
      size += readFileSync(`${dir}${name}.near.vws`).length;
      for (const level of ['near', 'lite', 'mid', 'far']) {
        const m = level === 'far' ? decodeSculpt(fromBase64((await import(`${dir}${name}.far.js`)).default)) : await openSculpt(new Uint8Array(readFileSync(`${dir}${name}.${level}.vws`)));
        expect(m.triangles, `${name} ${level}`).toBeLessThanOrEqual(r.levels[level] * 1.05);
        expect(m.triangles, `${name} ${level}`).toBeGreaterThan(r.levels[level] * 0.8);
        const f = faults(m, m.count, m.idx.length);
        expect(f.bad, `${name} ${level}`).toBe(0);
        // (at a coarse level the fringe of leaves round a relief is a leaf thin and its shared normals lean over)
        expect(f.back, `${name} ${level}`).toBeLessThan({ near: 0.05, lite: 0.08, mid: 0.18, far: 0.25 }[level]);
      }
    }
    expect(size).toBeLessThan(bytes);
  });

  it('keeps the budget and the size of every level, with clean normals', async () => {
    const tris = {}, wide = {};
    for (const lod of ['near', 'mid', 'far']) {
      const g = model.build(k, env(lod, await filesOf(model, lod)));
      tris[lod] = g.tris;
      const f = faults(g, g.nv, g.ni), b = g.bounds();
      expect(f.bad, lod).toBe(0);
      expect(f.back, lod).toBeLessThan(lod === 'far' ? 0.12 : 0.05);
      expect(Math.abs(b[4] - height), lod).toBeLessThan(0.08);
      wide[lod] = Math.max(-b[0], b[3], -b[2], b[5]);
      expect(wide[lod], lod).toBeLessThan(model.meta.radius);
    }
    expect(tris.near).toBeGreaterThan(near[0]);
    expect(tris.near).toBeLessThan(near[1]);
    expect(tris.mid).toBeGreaterThan(mid[0]);
    expect(tris.mid).toBeLessThan(mid[1]);
    expect(tris.mid).toBeLessThan(tris.near * 0.2);
    expect(tris.far).toBeLessThan(2500);
  });

  it('stands, as tall, with kit figures while the files are missing', () => {
    for (const lod of ['near', 'mid']) {
      const g = model.build(k, env(lod, null));
      expect(faults(g, g.nv, g.ni).bad).toBe(0);
      expect(Math.abs(g.bounds()[4] - height)).toBeLessThan(0.5);
    }
  });
});

describe('what stands round them', () => {
  it('plants the bed of Pushkin in summer and leaves bare earth in winter', async () => {
    const files = await filesOf(pushkin, 'near'), at = (day) => pushkin.build(k, env('near', files, { dayOfYear: day })).tris;
    expect(at(180)).toBeGreaterThan(at(20) + 5000);
    expect(pushkin.meta.seasons).toEqual([140, 283]);
  });

  it('stops a walker at the railing of Krylov and at the pedestal of Pushkin', () => {
    const rings = [], boxes = [], c = { box: (b) => boxes.push(b), ring: (...a) => rings.push(a) };
    krylov.collision(c);
    expect(rings.length).toBe(1);
    expect(rings[0][2] - rings[0][1]).toBeGreaterThan(1);
    expect(Math.max(...boxes.map((b) => b.y1))).toBeGreaterThan(4);
    boxes.length = 0;
    pushkin.collision(c);
    expect(boxes.some((b) => b.w > 1.5 && b.w < 1.9 && b.y1 > 3.5)).toBe(true);
  });

  it('keeps the siskin eleven centimetres tall on its ledge in the wall, from the bridge as well', () => {
    for (const lod of ['near', 'mid']) {
      const g = siskin.build(k, env(lod, null)), b = g.bounds();
      expect(b[4], lod).toBeGreaterThan(-1.0 + 0.12 + 0.1); // the bird lies on a turned stand of 12 cm
      expect(b[4], lod).toBeLessThan(-1.0 + 0.12 + 0.12);
      expect(faults(g, g.nv, g.ni).bad, lod).toBe(0);
    }
  });
});
