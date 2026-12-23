/**
 * The five equestrian monuments: the Bronze Horseman on the Thunder Stone, Nicholas I with the four virtues, Peter I at the
 * castle, Alexander Nevsky, Alexander III in the court of the Marble Palace. Their sculpture is modelled in clay by
 * scripts/equestrian/ and baked into `.vws` files: the files and their recipes, the models with and without them, what the browser
 * is spared, the letters on the rock.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import { topAt, facets, INSCR, SENATE, ADMIRALTY } from '../src/world/landmark/ext/equestrian/rock.js';

vi.setConfig({ testTimeout: 180000 });

const ROOT = fileURLToPath(new URL('../', import.meta.url)), DIR = `${ROOT}src/cities/spb/landmarks/`;
/** The baked sculptures: the model they stand in, the most triangles of the near and the mid level. */
const FILES = [
  { model: 'bronze-horseman', name: 'thunder-stone', near: 61000, mid: 4100 },
  { model: 'bronze-horseman', name: 'falconet', near: 121000, mid: 8600 },
  { model: 'nicholas-monument', name: 'klodt-nicholas', near: 77000, mid: 7100 },
  ...['strength', 'faith', 'wisdom', 'justice'].map((name) => ({ model: 'nicholas-monument', name, near: 19000, mid: 1100 })),
  { model: 'peter-castle-monument', name: 'rastrelli-peter', near: 121000, mid: 8600 },
  { model: 'alexander-nevsky-monument', name: 'nevsky', near: 121000, mid: 8600 },
  { model: 'marble-palace', name: 'trubetskoy', near: 121000, mid: 2200 },
];
const MODELS = [...new Set(FILES.map((f) => f.model))];
const load = (id) => import(`../src/cities/spb/landmarks/${id}.js`);
const dirOf = (f) => `${DIR}${f.model}/sculpts/`;
const read = async (f, level) => openSculpt(new Uint8Array(readFileSync(`${dirOf(f)}${f.name}.${level}.vws`)));

/** Build a level the way the city does, with the files it asks for (`files` false: none has arrived). */
async function draw(mod, lod, { files = true, quality = 1 } = {}) {
  const got = new Map();
  if (files) for (const f of mod.sculpts({ lod, quality })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return mod.build(createKit(), { lod, quality, seed: 1, meta: mod.meta, sculpt: (n) => got.get(n) || null });
}

/** The first fault in what a Geo holds (a NaN here blacks out the whole frame), and its box. */
function look(g) {
  let fault = '';
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.nv && !fault; i++) {
    for (let a = 0; a < 3; a++) {
      const v = g.pos[i * 3 + a];
      if (!Number.isFinite(v)) fault = `position of vertex ${i}`;
      box[a] = Math.min(box[a], v);
      box[a + 3] = Math.max(box[a + 3], v);
    }
    const l = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
    if (!(Math.abs(l - 1) < 2e-3)) fault = `normal of vertex ${i}: length ${l}`;
  }
  return { fault, box };
}

describe('the baked sculpture', () => {
  for (const f of FILES) {
    it(`${f.name}: every level is there, sound and within its budget`, async () => {
      const recipe = JSON.parse(readFileSync(`${dirOf(f)}${f.name}.sculpt.json`, 'utf8'));
      expect(recipe.name).toBe(f.name);
      // the source is our own
      const src = recipe.source.split(' ')[0];
      expect(src.startsWith('scripts/equestrian/groups/')).toBe(true);
      expect(existsSync(`${ROOT}${src}`)).toBe(true);
      const levels = { near: await read(f, 'near'), lite: await read(f, 'lite'), mid: await read(f, 'mid') };
      levels.far = decodeSculpt(fromBase64((await import(/* @vite-ignore */ `${dirOf(f)}${f.name}.far.js`)).default));
      const max = { near: f.near, lite: f.near * 0.52, mid: f.mid, far: 1000 };
      for (const l in levels) {
        const { pos, nrm, idx, bounds } = levels[l];
        expect(idx.length / 3, l).toBeLessThanOrEqual(max[l]);
        expect(Math.abs(bounds[4] - recipe.height), l).toBeLessThan(l === 'far' ? 0.12 : 0.06);
        let bad = 0;
        for (const v of pos) if (!Number.isFinite(v)) bad++;
        for (let i = 0; i < nrm.length; i += 3) if (Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) > 0.02) bad++;
        expect(bad, l).toBe(0);
      }
    });
  }

  it('weighs no more than a street of houses', () => {
    for (const id of MODELS) {
      const dir = `${DIR}${id}/sculpts/`, bytes = readdirSync(dir).filter((n) => n.endsWith('.vws')).reduce((n, q) => n + readFileSync(dir + q).length, 0);
      expect(bytes, id).toBeLessThan(1.75e6);
    }
  });
});

describe('the monuments', () => {
  for (const id of MODELS) {
    it(`${id}: three sound levels within the budget, one silhouette, with the files and without`, async () => {
      const mod = await load(id), g = {}, seen = {};
      for (const lod of ['near', 'mid', 'far']) {
        g[lod] = await draw(mod, lod);
        seen[lod] = look(g[lod]);
        expect(`${lod}: ${seen[lod].fault}`).toBe(`${lod}: `);
      }
      expect(g.near.tris).toBeLessThan(300000);
      expect(g.near.tris).toBeGreaterThan(130000); // carved, not a stand-in
      expect(g.mid.tris).toBeLessThan(id === 'nicholas-monument' ? 19000 : id === 'marble-palace' ? 16000 : 13500);
      expect(g.far.tris).toBeLessThan(2500);
      // the same group from afar: no head, crest or tail lost with the detail
      const n1 = seen.near.box[4];
      for (const s of [seen.mid, seen.far]) {
        // (the bell cote of the palace is a thing of the palace: it has gone from afar)
        if (id !== 'marble-palace') expect(Math.abs(s.box[4] - n1)).toBeLessThan(0.45);
        for (const a of [0, 2, 3, 5]) expect(Math.abs(s.box[a] - seen.near.box[a])).toBeLessThan(1.3);
      }
      if (id !== 'marble-palace') {
        expect(Math.abs(n1 - mod.meta.height)).toBeLessThan(0.7);
        // a file that has not arrived: a horse and a rider of the kit stand there, as tall within a hand's breadth or two
        for (const lod of ['near', 'mid']) {
          const s = look(await draw(mod, lod, { files: false }));
          expect(`${lod}: ${s.fault}`).toBe(`${lod}: `);
          expect(Math.abs(s.box[4] - n1), `the stand-in at ${lod}`).toBeLessThan(1.2);
        }
      }
    });
  }

  it('stays cheap for the worker: the clay never travels to the browser', () => {
    const files = [...MODELS.map((id) => `${DIR}${id}.js`), ...readdirSync(`${ROOT}src/world/landmark/ext/equestrian/`).map((n) => `${ROOT}src/world/landmark/ext/equestrian/${n}`)];
    for (const f of files) {
      const s = readFileSync(f, 'utf8');
      expect(/import [^;]*(scripts\/|clay)/.test(s), f).toBe(false);
    }
  });

  it('gives up the mid level of a rider sooner than that of a palace', async () => {
    for (const id of MODELS) {
      const { meta } = await load(id);
      if (id === 'marble-palace') continue;
      expect(meta.midTo, id).toBeLessThan(330);
      expect(meta.midTo, id).toBeGreaterThan(meta.nearTo * 1.8);
    }
  });
});

describe('the Thunder Stone', () => {
  it('carries the letters on two flat planes', async () => {
    const { pos } = await read(FILES[0], 'near');
    for (const side of [-1, 1]) {
      let n = 0, sum = 0, worst = 0;
      for (let i = 0; i < pos.length; i += 3) {
        const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
        if (x * side < 0.5 || y < 3.55 || y > 4.35 || Math.abs(z - INSCR.z) > 1.3) continue;
        const off = (x * side - INSCR.x(y)) * Math.cos(INSCR.lean);
        n++;
        sum += off;
        worst = Math.max(worst, off);
      }
      // the letters stand 3 cm proud: the granite must neither swallow them nor leave them hanging
      expect(n).toBeGreaterThan(50);
      expect(Math.abs(sum / n)).toBeLessThan(0.015);
      expect(worst).toBeLessThan(0.045);
    }
  });
  it('is a wave: a crest that runs down to the ground, flanks that lean out to the foot', () => {
    for (let z = -8; z < 0; z += 0.5) expect(topAt(z + 0.5)).toBeGreaterThan(topAt(z));
    expect(topAt(0.5)).toBeGreaterThan(5);
    for (const side of [SENATE, ADMIRALTY]) for (let z = -7; z < 3; z += 0.5) expect(facets(side, 0.1, z, topAt(z))).toBeGreaterThan(facets(side, topAt(z), z, topAt(z)));
  });
});
