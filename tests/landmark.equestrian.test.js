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
import { verdigris, alongLine, stained } from '../src/world/landmark/ext/equestrian/verdigris.js';
import { bendOn } from '../src/world/landmark/ext/equestrian/onwall.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { KIND } from '../src/world/landmark/mats.js';

vi.setConfig({ testTimeout: 180000 });

const ROOT = fileURLToPath(new URL('../', import.meta.url)), DIR = `${ROOT}src/cities/spb/landmarks/`;
/** The baked sculptures: the model they stand in, the most triangles of the near and the mid level. */
const FILES = [
  { model: 'bronze-horseman', name: 'thunder-stone', near: 61000, mid: 4100 },
  { model: 'bronze-horseman', name: 'falconet', near: 115000, mid: 5000 },
  { model: 'nicholas-monument', name: 'klodt-nicholas', near: 65000, mid: 2700 },
  ...['strength', 'faith', 'wisdom', 'justice'].map((name) => ({ model: 'nicholas-monument', name, near: 19000, mid: 1100 })),
  // the ornament of his pedestal stands there three, two and four times: cheap copies, no level of its own from afar
  { model: 'nicholas-monument', name: 'trophy', near: 8400, mid: 440, far: false },
  { model: 'nicholas-monument', name: 'garland', near: 4500, mid: 220, far: false },
  { model: 'nicholas-monument', name: 'cartouche', near: 3900, mid: 200, far: false },
  { model: 'peter-castle-monument', name: 'rastrelli-peter', near: 119000, mid: 5700 },
  { model: 'alexander-nevsky-monument', name: 'nevsky', near: 121000, mid: 8600 },
  { model: 'marble-palace', name: 'trubetskoy', near: 121000, mid: 2200 },
];
const MODELS = [...new Set(FILES.map((f) => f.model))];
const load = (id) => import(`../src/cities/spb/landmarks/${id}.js`);
const dirOf = (f) => `${DIR}${f.model}/sculpts/`;
const read = async (f, level) => openSculpt(new Uint8Array(readFileSync(`${dirOf(f)}${f.name}.${level}.vws`)));

/** Build a level the way the city does, with the files it asks for (`files` false: none has arrived). */
async function draw(mod, lod, { files = true, quality = 1, env = {} } = {}) {
  const got = new Map();
  if (files) for (const f of mod.sculpts({ lod, quality })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return mod.build(createKit(), { lod, quality, seed: 1, meta: mod.meta, sculpt: (n) => got.get(n) || null, ...env });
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
      if (f.far !== false) levels.far = decodeSculpt(fromBase64((await import(/* @vite-ignore */ `${dirOf(f)}${f.name}.far.js`)).default));
      const max = { near: f.near, lite: f.near * (f.far === false ? 0.65 : 0.52), mid: f.mid, far: 1000 };
      for (const l in levels) {
        const { pos, nrm, idx, bounds } = levels[l];
        expect(idx.length / 3, l).toBeLessThanOrEqual(max[l]);
        expect(Math.abs(bounds[4] - recipe.height), l).toBeLessThan(l === 'far' ? 0.12 : f.far === false && l === 'mid' ? 0.22 : 0.06); // (the points of lances go first)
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

describe('the skin of the bronze', () => {
  /** A geo with vertices of one dark colour: `[position, normal, ao 0..255]`. */
  const geoOf = (list) => { const g = createKit().geo({ lod: 'near', quality: 1, seed: 1 }); g.mat({ kind: 6, rgb: [50, 50, 46], pattern: 0, param: 0 }); for (const [p, n, ao] of list) { g.ao(ao === undefined ? 1 : ao / 255); g.vert(...p, ...n); } return g; };
  const at = (g, i) => Array.from(g.col.slice(i * 4, i * 4 + 4)), greener = ([r, v]) => v - r;
  const grid = (n) => Array.from({ length: 900 }, (_, i) => [[(i % 30) * 0.1, 3 + (i % 7) * 0.21, Math.floor(i / 30) * 0.1], n]);
  const O = { dark: '#25221E', worn: '#4A443A', green: '#6FA090', edge: 0.6, run: 0 };
  const mean = (list, o) => { const g = geoOf(list); verdigris(g, 0, o); let s = 0; for (let i = 0; i < g.nv; i++) s += greener(at(g, i)); return s / g.nv; };

  it('is green where the rain stands, dark on the steep sides and under them', () => {
    expect(mean(grid([0, 1, 0]), O)).toBeGreaterThan(7);
    expect(mean(grid([1, 0, 0]), O)).toBeLessThan(2);
    expect(mean(grid([0, -1, 0]), O)).toBeLessThan(2);
    // water runs down the sides only when it is told to
    expect(mean(grid([1, 0, 0]), { ...O, run: 0.8 })).toBeGreaterThan(mean(grid([1, 0, 0]), O) + 1);
  });

  it('greens a part of its own, leaves what was drawn before alone and keeps the shade in the folds', () => {
    const where = alongLine([[0, 0, 0], [0, 2, 0]], 0.2, 0.1);
    expect(where(0.1, 1, 0)).toBe(1);
    expect(where(0.25, 1, 0)).toBeGreaterThan(0);
    expect(where(0.25, 1, 0)).toBeLessThan(1);
    expect(where(0.5, 1, 0)).toBe(0);
    const g = geoOf([[[0, 1, 0], [1, 0, 0]], [[0, 1, 0], [1, 0, 0], 90], [[0, 1, 0], [1, 0, 0]], [[2, 1, 0], [1, 0, 0]]]);
    verdigris(g, 1, { ...O, where });
    expect(at(g, 0)).toEqual([50, 50, 46, 255]);
    expect(at(g, 1)[3]).toBe(90);
    expect(greener(at(g, 2))).toBeGreaterThan(greener(at(g, 3)) + 8);
  });

  it('runs down the marble only as far as it is told', () => {
    const g = geoOf([[[0, 1, 0], [0, 0, 1]], [[0.3, 1, 0], [0, 0, 1]], [[0, 5, 0], [0, 0, 1]]]);
    stained(g, 0, '#5F8878', (x, y) => (y < 2 ? 0.7 : 0));
    expect(at(g, 0)).not.toEqual([50, 50, 46, 255]);
    expect(at(g, 2)).toEqual([50, 50, 46, 255]);
  });

  it('bends flat ornament round a wall without stretching its normals', () => {
    const R = 3, g = geoOf([[[-1, 0, 0], [0, 0, 1]], [[0, 1, 0.2], [1, 0, 0]], [[1.2, 0, 0.1], [0.6, 0, 0.8]]]);
    bendOn(g, 0, (u) => ({ p: [Math.sin(u / R) * R, Math.cos(u / R) * R], n: [Math.sin(u / R), Math.cos(u / R)] }));
    expect(Math.hypot(g.pos[0], g.pos[2])).toBeCloseTo(R, 5);
    expect(Math.hypot(g.pos[3], g.pos[5])).toBeCloseTo(R + 0.2, 5);
    for (let i = 0; i < 3; i++) expect(Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2])).toBeCloseTo(1, 5);
    // the first looked straight out of the wall and still does; the second looked along it to the right
    expect(g.nrm[0]).toBeCloseTo(Math.sin(-1 / R), 5);
    expect(g.nrm[3]).toBeCloseTo(1, 5);
  });
});

describe('the bronze of the monuments', () => {
  /** Mean colour of the vertices of a model of the kind patina (what `verdigris` is laid on). */
  const bronzes = (g, keep = () => true) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < g.nv; i++) if (g.mt[i * 4] === KIND.patina && keep(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2])) { for (let q = 0; q < 3; q++) s[q] += g.col[i * 4 + q]; n++; } return { n, rgb: s.map((v) => v / Math.max(1, n)) }; };
  it('is dark: no green horseman', async () => {
    for (const id of ['bronze-horseman', 'peter-castle-monument']) {
      const { n, rgb } = bronzes(await draw(await load(id), 'near'));
      expect(n, id).toBeGreaterThan(20000);
      expect(Math.max(...rgb), id).toBeLessThan(90);
      expect(rgb[1] - rgb[0], id).toBeLessThan(16); // (patina #4F6F62 differs by 32)
    }
  });
});

describe('the court of the Marble Palace', () => {
  const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
  const court = async (lod) => {
    const mod = await load('marble-palace'), osm = JSON.parse(readFileSync(`${DIR}marble-palace.osm.json`, 'utf8')), frame = frameOf(mod.meta, CONST);
    return { mod, g: await draw(mod, lod, { env: { frame, outline: (id) => outlineOf(frame, osm, id === undefined ? mod.meta.replaces[0] : id) } }) };
  };
  it('has its clock tower, its attic and its carving on the mapped outline, within the budget', async () => {
    for (const [lod, max] of [['near', 300000], ['mid', 11000], ['far', 2500]]) {
      const { g } = await court(lod), s = look(g);
      expect(`${lod}: ${s.fault}`).toBe(`${lod}: `);
      expect(g.tris, lod).toBeLessThan(max);
      // the tower with its urn stands 7 to 10 m over the cornice; nothing reaches out of the plot but the cornices
      expect(s.box[4], lod).toBeGreaterThan(27.5);
      expect(s.box[4], lod).toBeLessThan(31.5);
      expect(s.box[0], lod).toBeGreaterThan(-49);
      expect(s.box[3], lod).toBeLessThan(47);
    }
  });
  it('hangs its lamps on the walls of the court and lights the gravel under them', async () => {
    const { mod, g } = await court('near');
    const seen = [];
    for (let i = 0; i < g.nv; i++) if (g.mt[i * 4] === KIND.lamp) seen.push([g.pos[i * 3], g.pos[i * 3 + 2]]);
    const pools = mod.meta.anchors.filter((a) => a.kind === 'court-lamp');
    expect(pools.length).toBe(10);
    // they hang on the wall: each pool is lit from the height of its globe, wide and strong enough for the gravel
    const { FloodPools } = await import('../src/world/landmark/pools.js'), got = [];
    new FloodPools().update({ addSource: (p) => (got.push({ ...p }), { update: (q) => Object.assign(got[got.length - 1], q), remove() {} }) }, [{ meta: mod.meta, frame: frameOf(mod.meta, CONST), shown: 'near', distance: 10, radius: 5 }], 1);
    expect(got.length).toBe(11);
    expect(got.filter((p) => p.y > 5 && p.radius > 15).length).toBe(10);
    for (const a of pools) expect(Math.min(...seen.map((p) => Math.hypot(p[0] - a.x, p[1] - a.z))), `${a.x} ${a.z}`).toBeLessThan(1.6);
  });
});
