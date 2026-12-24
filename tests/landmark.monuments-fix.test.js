/**
 * What the review of the monuments asked for, held fast: four different bronze saints in the niches of the Kazan Cathedral within the
 * budget of its middle level, Kutuzov's cloak that leaves the left leg free, the shoes of the seated Peter, triangles for the heads of
 * Krylov's beasts, the bed round Catherine through the year, the gilding of Suvorov at night, and no crumbs of clay in the air.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import * as kazan from '../src/cities/spb/landmarks/kazan.js';
import * as catherine from '../src/cities/spb/landmarks/catherine-monument.js';
import * as suvorov from '../src/cities/spb/landmarks/suvorov-monument.js';
import * as peter from '../src/cities/spb/landmarks/peter-shemyakin.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const SPB = fileURLToPath(new URL('../src/cities/spb/landmarks/', import.meta.url));
const recipe = (of, n) => JSON.parse(readFileSync(`${SPB}${of}/sculpts/${n}.sculpt.json`, 'utf8'));
const read = (of, n, level = 'near') => openSculpt(new Uint8Array(readFileSync(`${SPB}${of}/sculpts/${n}.${level}.vws`)));
async function filesOf(model, lod) {
  const got = new Map();
  for (const f of model.sculpts({ lod, quality: 1 })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files, day = 180) => ({ lod, quality: 1, seed: 1, season: 'summer', dayOfYear: day, outline: () => null, sculpt: (n) => (files && files.get(n)) || null });
/** The vertices of a mesh inside a box, each [x, y, z]. */
function within(m, [x0, y0, z0, x1, y1, z1]) {
  const out = [];
  for (let i = 0; i < m.count; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) out.push([x, y, z]); }
  return out;
}
const span = (list, axis) => Math.max(...list.map((p) => p[axis])) - Math.min(...list.map((p) => p[axis]));
/** Triangles of every connected piece of a mesh, the largest first. */
function pieces(m) {
  const key = new Map(), id = [];
  for (let i = 0; i < m.count; i++) { const s = `${Math.round(m.pos[i * 3] * 1e4)},${Math.round(m.pos[i * 3 + 1] * 1e4)},${Math.round(m.pos[i * 3 + 2] * 1e4)}`; if (!key.has(s)) key.set(s, key.size); id.push(key.get(s)); }
  const p = Array.from({ length: key.size }, (_, i) => i), find = (a) => { while (p[a] !== a) a = p[a] = p[p[a]]; return a; };
  for (let t = 0; t < m.idx.length; t += 3) { p[find(id[m.idx[t]])] = find(id[m.idx[t + 1]]); p[find(id[m.idx[t + 2]])] = find(id[m.idx[t + 1]]); }
  const n = new Map();
  for (let t = 0; t < m.idx.length; t += 3) { const r = find(id[m.idx[t]]); n.set(r, (n.get(r) || 0) + 1); }
  return [...n.values()].sort((a, b) => b - a);
}
/** The outline of a figure from the front: which of 12 x 24 cells of its height hold anything. */
function outline(m) {
  const on = new Set();
  for (let i = 0; i < m.count; i++) { const x = Math.floor((m.pos[i * 3] + 0.8) / 1.6 * 12), y = Math.floor(m.pos[i * 3 + 1] / 2.4 * 24); on.add(y * 12 + x); }
  return on;
}

describe('the saints of the Kazan Cathedral', () => {
  const SAINTS = ['kazan-vladimir', 'kazan-alexander', 'kazan-andrew', 'kazan-john'];

  it('are four files of four clays, each with a face of its own size and place', () => {
    expect(kazan.sculpts({ lod: 'near', quality: 1 }).map((f) => f.name).sort()).toEqual([...SAINTS].sort());
    expect(new Set(SAINTS.map((n) => recipe('kazan', n).source.match(/saint-\w+\.js/)[0])).size).toBe(4);
    for (const n of SAINTS) expect(recipe('kazan', n).regions.some((r) => r.name === 'head'), n).toBe(true);
  });

  it('stand in four different ways', async () => {
    const shape = {};
    for (const n of SAINTS) shape[n] = outline(await read('kazan', n));
    for (const a of SAINTS) for (const b of SAINTS) if (a < b) {
      const both = [...shape[a]].filter((c) => shape[b].has(c)).length, all = new Set([...shape[a], ...shape[b]]).size;
      expect(both / all, `${a} and ${b}`).toBeLessThan(0.8);
    }
  });

  it('leave the levels of the cathedral as light as they were', async () => {
    const near = kazan.build(k, env('near', await filesOf(kazan, 'near'))), mid = kazan.build(k, env('mid', await filesOf(kazan, 'mid')));
    expect(near.tris).toBeLessThan(240000);
    expect(mid.tris).toBeLessThanOrEqual(13930);
  });

  it('have kit figures for stand-ins until the files come', () => {
    const g = kazan.build(k, env('near', null));
    expect(g.tris).toBeGreaterThan(60000);
    for (let i = 0; i < g.nv * 3; i++) if (!Number.isFinite(g.pos[i])) throw new Error(`broken vertex ${i / 3 | 0}`);
  });
});

describe('the persons', () => {
  it('Kutuzov: the cloak ends beside the left shin, the boot steps out of it', async () => {
    const m = await read('kazan', 'kazan-kutuzov');
    expect(within(m, [0.15, 0.16, 0.12, 0.25, 0.28, 0.3]).length, 'the boot in front').toBeGreaterThan(30);
    expect(within(m, [-0.06, 0.16, 0.12, 0.09, 0.28, 0.3]).length, 'the cloth over the right leg').toBeGreaterThan(20);
    expect(within(m, [0.105, 0.16, 0.12, 0.135, 0.28, 0.4]).length, 'the gap between them').toBeLessThan(4);
  });

  it('Peter: closed shoes with a square toe and a heel under a waist', async () => {
    const m = await read('peter-shemyakin', 'peter-seated');
    for (const [x0, x1] of [[-0.27, 0.0], [0.05, 0.32]]) {
      const shoe = within(m, [x0, -0.02, 0.26, x1, 0.16, 0.86]), z = Math.max(...shoe.map((p) => p[2]));
      expect(shoe.length).toBeGreaterThan(700);
      expect(span(shoe.filter((p) => p[2] > z - 0.02), 0), 'width of the toe two centimetres from its end').toBeGreaterThan(0.045);
      expect(span(shoe, 2), 'length').toBeGreaterThan(0.24);
    }
  });

  it("Krylov's beasts have triangles where a visitor looks, on their heads", () => {
    let heads = 0;
    for (const side of ['front', 'right', 'back', 'left']) {
      const r = recipe('krylov-monument', `krylov-${side}`), on = r.regions.filter((q) => q.name.startsWith('head-'));
      expect(on.length, side).toBeGreaterThanOrEqual(5);
      expect(on.reduce((s, q) => s + q.tris.near, 0) / r.levels.near, side).toBeGreaterThan(0.15);
      heads += on.length;
    }
    expect(heads).toBeGreaterThan(20);
  });
});

describe('the settings of the monuments', () => {
  it('the bed round Catherine changes with the year and never breaks the budget', async () => {
    const files = await filesOf(catherine, 'near'), look = {};
    for (const [name, day] of Object.entries({ spring: 150, summer: 230, bare: 320 })) {
      const g = catherine.build(k, env('near', files, day));
      expect(g.tris, name).toBeLessThan(300000);
      let sum = 0;
      for (let i = 0; i < g.nv * 4; i++) sum = (sum * 31 + g.col[i]) % 1000003;
      look[name] = `${g.nv}:${sum}`;
    }
    expect(new Set(Object.values(look)).size).toBe(3);
  });

  it("Suvorov's gilding outshines the granite behind it under the floodlights", async () => {
    const g = suvorov.build(k, env('near', await filesOf(suvorov, 'near'))), max = { gold: 0, stone: 0 };
    for (let i = 0; i < g.nv; i++) { const kind = g.mt[i * 4], v = g.mt[i * 4 + 3] / 127.5; if (kind === k.KIND.gold) max.gold = Math.max(max.gold, v); if (kind === k.KIND.stone) max.stone = Math.max(max.stone, v); }
    expect(max.gold).toBeGreaterThan(0.6);
    expect(max.stone).toBeLessThan(max.gold * 0.6);
  });

  it('the plate before Peter is lettered, not drawn as bars', () => {
    const src = readFileSync(`${SPB}peter-shemyakin.js`, 'utf8');
    expect(src).toMatch(/ПАМЯТНИК ПЕТРУ/);
    expect(src).toMatch(/MONUMENT TO PETER/);
    expect(peter.build(k, env('near', null)).tris).toBeGreaterThan(0);
  });
});

describe('the clay', () => {
  it('leaves no crumbs in the air round the free-standing figures', async () => {
    for (const [of, not] of [['kazan', /^$/], ['suvorov-monument', /genii/], ['peter-shemyakin', /^$/], ['catherine-monument', /^$/]]) for (const f of readdirSync(`${SPB}${of}/sculpts`).filter((q) => q.endsWith('.near.vws') && !not.test(q))) {
      // the two bare hands of Peter are two pieces by right; a crumb is what is far smaller than the work and still large enough to be seen
      const all = pieces(await read(of, f.replace('.near.vws', '')));
      expect(all.filter((n) => n >= 40 && n < all[0] * 0.1), f).toEqual([]);
    }
  });
});
