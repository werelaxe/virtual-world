// The sculpted statues: the .vws format and its limits, the reader of the files, drawing into the kit's Geo, the kit
// figure that stands in, and the landmark system with files that are missing, slow, damaged or already inflated.
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Scene, PerspectiveCamera } from 'three';
import { decodeSculpt, encodeSculpt, openSculpt, SCULPT_VERSION } from '../src/world/landmark/sculptFormat.js';
import { SculptStore } from '../src/world/landmark/sculptFiles.js';
import { drawSculpt, sculptFiles, sculptLevel } from '../src/world/landmark/sculpt.js';
import { createKit } from '../src/world/landmark/kit/index.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import * as ceres from '../src/cities/spb/landmarks/summer-garden-statues-ceres.js';
import { SPECS } from '../src/cities/spb/landmarks/summer-garden/specs.js';
import { STATUE_INFO } from '../src/cities/spb/landmarks/summer-garden/statues.js';
import { GROUPS, statueModel } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { LandmarkMaterials } from '../src/world/landmark/material.js';
import { Settings } from '../src/core/settings.js';
import { Env } from '../src/core/env.js';
import { Events } from '../src/core/events.js';
import { WorkerPool } from '../src/core/workers.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';

/** What `readFile` does for a sculpt in these tests: null = the real file, else a function of the path. */
let disk = null;
const asked = [];
vi.mock('node:fs/promises', async (original) => {
  const real = await original();
  return {
    ...real,
    readFile: (path, ...rest) => {
      if (!String(path).endsWith('.vws')) return real.readFile(path, ...rest);
      asked.push(String(path).split('/').pop());
      return disk ? disk(String(path), () => real.readFile(path, ...rest)) : real.readFile(path, ...rest);
    },
  };
});

const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/summer-garden/sculpts/', import.meta.url));
const near = readFileSync(`${DIR}ceres.near.vws`);
const mid = readFileSync(`${DIR}ceres.mid.vws`);

/** A small closed mesh, `size` metres tall: a sphere of rings, in the order the format wants. */
function ball(size, rings = 12, sides = 16) {
  const pos = [], nrm = [], cav = [], idx = [], map = new Map();
  const at = (r, s) => {
    const key = r === 0 ? 'top' : r === rings ? 'end' : `${r}/${s % sides}`;
    if (!map.has(key)) {
      const a = (r / rings) * Math.PI, b = ((s % sides) / sides) * 2 * Math.PI;
      const n = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)];
      map.set(key, cav.length);
      pos.push((n[0] * size) / 2, (n[1] * size) / 2 + size / 2, (n[2] * size) / 2);
      nrm.push(...n);
      cav.push(r / rings);
    }
    return map.get(key);
  };
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sides; s++) {
      if (r < rings - 1) idx.push(at(r, s), at(r + 1, s), at(r + 1, s + 1));
      if (r > 0) idx.push(at(r, s), at(r + 1, s + 1), at(r, s + 1));
    }
  }
  return { pos, nrm, cav, idx };
}

describe('the .vws format', () => {
  for (const size of [0.3, 1.91, 2.0, 2.24, 7]) {
    it(`keeps a figure ${size} m tall to a tenth of a millimetre, or to its height / 65535`, () => {
      const m = ball(size), s = decodeSculpt(encodeSculpt(m));
      expect(s.count).toBe(m.cav.length);
      expect(s.triangles).toBe(m.idx.length / 3);
      expect(Array.from(s.idx)).toEqual(m.idx);
      const off = Math.max(0.00006, (size / 65535) * 0.55);
      for (let i = 0; i < m.pos.length; i++) expect(Math.abs(s.pos[i] - m.pos[i])).toBeLessThan(off);
      for (let i = 0; i < s.count; i++) {
        const dot = s.nrm[i * 3] * m.nrm[i * 3] + s.nrm[i * 3 + 1] * m.nrm[i * 3 + 1] + s.nrm[i * 3 + 2] * m.nrm[i * 3 + 2];
        expect(dot).toBeGreaterThan(0.9999);
        expect(Math.hypot(s.nrm[i * 3], s.nrm[i * 3 + 1], s.nrm[i * 3 + 2])).toBeCloseTo(1, 5);
        expect(Math.abs(s.cav[i] - m.cav[i])).toBeLessThan(0.005);
      }
      expect(s.bounds[4]).toBeCloseTo(size, 3);
      expect(s.bounds[1]).toBeCloseTo(0, 3);
    });
  }

  it('refuses to write what it could not read back', () => {
    const m = ball(1);
    expect(() => encodeSculpt({ ...m, pos: m.pos.map((v, i) => (i === 7 ? NaN : v)) })).toThrow(/not a number/);
    expect(() => encodeSculpt({ ...m, cav: m.cav.slice(1) })).toThrow(/length/);
    expect(() => encodeSculpt({ ...m, idx: [2, 1, 0] })).toThrow(/first use/);
    expect(() => encodeSculpt({ pos: [0, 0, 0], nrm: [0, 1, 0], cav: [0], idx: [0, 0, 0] })).toThrow(/out of range/);
  });

  it('reads the gzip file, the inflated file and the JSON string of the hosting build alike', async () => {
    const a = await openSculpt(new Uint8Array(mid));
    const b = await openSculpt(new Uint8Array(gunzipSync(mid)));
    const c = await openSculpt(new Uint8Array(Buffer.from(JSON.stringify(mid.toString('base64')))));
    expect(a.triangles).toBeGreaterThan(5000);
    expect(b.pos).toEqual(a.pos);
    expect(c.idx).toEqual(a.idx);
  });

  it('gives a reason, never a mesh, for damaged bytes', async () => {
    const plain = new Uint8Array(gunzipSync(mid));
    const no = (bytes, why) => expect(openSculpt(bytes)).rejects.toThrow(why);
    await no(new Uint8Array(0), /not a sculpt/);
    await no(new Uint8Array(Buffer.from('<!doctype html><html lang="ru"><head><title>Virtual World</title></head></html>')), /starts with "<!doctype html>/);
    await no(new Uint8Array(mid.subarray(0, mid.length >> 1)), /gzip stream is damaged/);
    await no(plain.subarray(0, 30), /30 bytes/);
    await no(plain.subarray(0, plain.length - 1), /expected/);
    const change = (at, f) => {
      const b = plain.slice();
      f(new DataView(b.buffer), b);
      return b;
    };
    await no(change(4, (v) => v.setUint16(4, SCULPT_VERSION + 1, true)), /version 2/);
    await no(change(8, (v) => v.setUint32(8, 0xffffffff, true)), /vertices/);
    await no(change(12, (v) => v.setUint32(12, 0, true)), /triangles/);
    await no(change(28, (v) => v.setFloat32(28, NaN, true)), /scale/);
    await no(change(0, (v, b) => (b[5000] ^= 16)), /checksum/);
  });

  it('survives any single damage, and a wrong index even with a right checksum', () => {
    const good = encodeSculpt(ball(1.5));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 400; k++) {
      const b = good.slice();
      b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256);
      try {
        const s = decodeSculpt(b);
        expect(s.idx.every((i) => i < s.count)).toBe(true);
        expect(s.pos.every(Number.isFinite) && s.nrm.every(Number.isFinite)).toBe(true);
      } catch (err) {
        expect(err).toBeInstanceOf(Error);
      }
    }
    // the checksum made right again over an index stream that points past the end, and before the start
    const adler = (b) => {
      let s = 1, t = 0;
      for (let i = 40; i < b.length; i++) {
        s = (s + b[i]) % 65521;
        t = (t + s) % 65521;
      }
      new DataView(b.buffer).setUint32(36, ((t << 16) | s) >>> 0, true);
      return b;
    };
    const past = good.slice(), before = good.slice(), stream = good.length - new DataView(good.buffer).getUint32(32, true);
    past.fill(0, stream); // every corner a new vertex
    before[stream] = 5; // five before the first
    expect(() => decodeSculpt(adler(past))).toThrow(/index/);
    expect(() => decodeSculpt(adler(before))).toThrow(/index/);
  });
});

describe('the files in the repository', () => {
  const recipes = readdirSync(DIR).filter((f) => f.endsWith('.sculpt.json'));

  it('every recipe has all its levels, within the budget of a statue', async () => {
    expect(recipes.length).toBeGreaterThan(0);
    for (const file of recipes) {
      const recipe = JSON.parse(readFileSync(DIR + file, 'utf8'));
      expect(file).toBe(`${recipe.name}.sculpt.json`);
      const tris = {}, height = {};
      for (const level of ['near', 'lite', 'mid']) {
        const raw = readFileSync(`${DIR}${recipe.name}.${level}.vws`);
        expect(raw[0] === 0x1f && raw[1] === 0x8b, `${recipe.name}.${level} is gzip`).toBe(true);
        const s = await openSculpt(new Uint8Array(raw));
        tris[level] = s.triangles;
        height[level] = s.bounds[4];
        expect(Math.abs(s.bounds[4] - recipe.height)).toBeLessThan(0.02);
        expect(Math.abs(s.bounds[1])).toBeLessThan(0.01);
      }
      const far = (await import(`${DIR}${recipe.name}.far.js`)).default;
      tris.far = (await openSculpt(new Uint8Array(Buffer.from(far, 'base64')))).triangles;
      expect(tris.near).toBeLessThanOrEqual(65000);
      expect(tris.lite).toBeLessThanOrEqual(30000);
      expect(tris.mid).toBeLessThan(tris.near * 0.2);
      expect(tris.far).toBeLessThanOrEqual(1500);
      expect(far.length).toBeLessThan(20000);
    }
  });

  it('there is no file without a recipe, and every spec that names a sculpt has one', () => {
    const names = recipes.map((f) => f.slice(0, -'.sculpt.json'.length));
    for (const f of readdirSync(DIR)) expect(names, f).toContain(f.split('.')[0]);
    for (const i in SPECS) {
      const name = SPECS[i].sculpt;
      if (!name) continue;
      expect(names).toContain(name);
      // and stands alone in its model
      expect(GROUPS.find((g) => g.ids.includes(Number(i))).ids).toHaveLength(1);
    }
  });

  it('the face of Ceres keeps its triangles', async () => {
    const recipe = JSON.parse(readFileSync(`${DIR}ceres.sculpt.json`, 'utf8'));
    const { box } = recipe.regions.find((r) => r.name === 'face');
    const count = async (raw) => {
      const s = await openSculpt(new Uint8Array(raw));
      const inside = (v) => [0, 1, 2].every((k) => s.pos[v * 3 + k] >= box[k] && s.pos[v * 3 + k] <= box[k + 3]);
      let n = 0;
      for (let i = 0; i < s.idx.length; i += 3) if (inside(s.idx[i]) && inside(s.idx[i + 1]) && inside(s.idx[i + 2])) n++;
      return n;
    };
    expect(await count(near)).toBeGreaterThan(13000);
    expect(await count(mid)).toBeGreaterThan(1200);
  });
});

describe('scripts/pack-statue.mjs', () => {
  /** A GLB of two parts, each with its own vertices along the seam: a slab and a turned figure with a head. */
  function glb() {
    const parts = [[], []], put = (part, ring, sides, close) => {
      for (let r = 0; r + 1 < ring.length; r++) {
        for (let s = 0; s < sides; s++) {
          const at = (q, k) => {
            const a = ((k % sides) / sides) * 2 * Math.PI + (close ? Math.PI / 4 : 0);
            return [ring[q][0] * Math.sin(a), ring[q][1], ring[q][0] * Math.cos(a) * 0.8 + (ring[q][2] || 0)];
          };
          part.push(at(r, s), at(r, s + 1), at(r + 1, s + 1), at(r, s), at(r + 1, s + 1), at(r + 1, s));
        }
      }
    };
    put(parts[0], [[0, 0], [0.3, 0], [0.3, 0.06], [0, 0.06]], 4, true);
    const body = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      body.push([i === 0 || i === 90 ? 0 : 0.16 + 0.05 * Math.cos(t * 9) + 0.012 * Math.sin(t * 90) - 0.1 * t, 0.06 + 0.94 * t, 0.05 * Math.sin(t * 4)]);
    }
    put(parts[1], body, 64, false);
    const chunks = [], views = [], accessors = [];
    for (const p of parts) {
      const f = Float32Array.from(p.flat());
      views.push({ buffer: 0, byteOffset: chunks.reduce((n, c) => n + c.length, 0), byteLength: f.byteLength });
      accessors.push({ bufferView: views.length - 1, componentType: 5126, count: p.length, type: 'VEC3' });
      chunks.push(Buffer.from(f.buffer));
    }
    // lying on its back, in centimetres, looking along -x once it stands: what a modelling program may give
    const s = Math.SQRT1_2;
    const doc = {
      asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], buffers: [{ byteLength: Buffer.concat(chunks).length }], bufferViews: views, accessors,
      nodes: [{ children: [1], rotation: [-s, 0, 0, s] }, { mesh: 0, rotation: [s, 0, 0, s], scale: [100, 100, 100], translation: [40, 7, 5] }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }, { attributes: { POSITION: 1 } }] }],
    };
    let json = Buffer.from(JSON.stringify(doc));
    json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
    const bin = Buffer.concat(chunks), head = Buffer.alloc(20), mid2 = Buffer.alloc(8);
    head.write('glTF', 0, 'latin1');
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + json.length + bin.length, 8);
    head.writeUInt32LE(json.length, 12);
    head.write('JSON', 16, 'latin1');
    mid2.writeUInt32LE(bin.length, 0);
    mid2.write('BIN\0', 4, 'latin1');
    return Buffer.concat([head, json, mid2, bin]);
  }

  it('bakes a GLB in a frame of its own into the four levels', async () => {
    const dir = mkdtempSync(`${tmpdir()}/pack-statue-`);
    try {
      writeFileSync(`${dir}/doll.glb`, glb());
      writeFileSync(`${dir}/doll.sculpt.json`, JSON.stringify({
        name: 'doll', height: 1.8, floor: 0.4, fit: { yaw: 0 },
        regions: [{ name: 'head', box: [-1, 1.5, -1, 1, 1.9, 1], tris: { near: 900 } }],
        levels: { near: 4000, lite: 2000, mid: 800, far: 200 },
      }));
      const run = (...a) => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/pack-statue.mjs', import.meta.url)), `${dir}/doll.sculpt.json`, ...a], { encoding: 'utf8' });
      const said = run(`--source=${dir}/doll.glb`);
      expect(said).toMatch(/fitted: scale 0\.018/);
      const levels = {};
      for (const l of ['near', 'lite', 'mid']) levels[l] = await openSculpt(new Uint8Array(readFileSync(`${dir}/doll.${l}.vws`)));
      levels.far = await openSculpt(new Uint8Array(Buffer.from(/'([^']+)'/.exec(readFileSync(`${dir}/doll.far.js`, 'utf8'))[1], 'base64')));
      for (const [l, want] of [['near', 4000], ['lite', 2000], ['mid', 800], ['far', 200]]) {
        const s = levels[l], b = s.bounds;
        expect(s.triangles, l).toBeLessThanOrEqual(want * 1.05);
        expect(s.triangles, l).toBeGreaterThan(want * 0.5);
        expect(b[1], l).toBeCloseTo(0, 2);
        // at 200 triangles a point as thin as a needle may go
        expect(Math.abs(b[4] - 1.8), l).toBeLessThan(l === 'far' ? 0.07 : 0.005);
        // the middle of the slab on the axis
        expect(Math.abs(b[0] + b[3]), l).toBeLessThan(0.02);
        // the normals look out of the stone (the file had none)
        let out = 0;
        for (let i = 0; i < s.count; i++) if (s.pos[i * 3] * s.nrm[i * 3] + (s.pos[i * 3 + 2] - 0.05) * s.nrm[i * 3 + 2] > -0.01) out++;
        expect(out / s.count, l).toBeGreaterThan(0.8);
      }
      // a shelf over the slab: darker than the open side
      expect(Math.max(...levels.near.cav)).toBeGreaterThan(0.1);
      // the same input gives the same bytes, and a baked level is a source too
      const first = readFileSync(`${dir}/doll.near.vws`);
      run(`--source=${dir}/doll.glb`, '--only=near');
      expect(readFileSync(`${dir}/doll.near.vws`).equals(first)).toBe(true);
      expect(run(`--source=${dir}/doll.near.vws`, '--only=mid', '--dry')).toMatch(/doll\.mid\.vws: \d+ triangles/);
      expect(run('--check')).toMatch(/doll\.far\.js: \d+ triangles/);
      writeFileSync(`${dir}/bad.glb`, 'glTF, but nothing else in it');
      expect(() => execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/pack-statue.mjs', import.meta.url)), `${dir}/doll.sculpt.json`, `--source=${dir}/bad.glb`], { stdio: 'pipe' })).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);
});

describe('drawing a sculpt', () => {
  const kit = createKit();
  const url = (f) => new URL(`file:///${f}.vws`);

  it('the quality chooses the file of the near level', () => {
    expect(sculptLevel('near', 1)).toBe('near');
    expect(sculptLevel('near', 1.4)).toBe('near');
    expect(sculptLevel('near', 0.75)).toBe('lite');
    expect(sculptLevel('near', 0.5)).toBe('lite');
    expect(sculptLevel('mid', 0.5)).toBe('mid');
    expect(sculptFiles(['a', 'b'], { lod: 'near', quality: 1 }, url).map((f) => f.key)).toEqual(['a.near', 'b.near']);
    expect(sculptFiles('a', { lod: 'far' }, url)).toEqual([]);
  });

  it('puts the mesh into the frame and the material of the model, the shade into the occlusion', async () => {
    const mesh = await openSculpt(new Uint8Array(mid));
    const g = kit.geo({ lod: 'mid' });
    g.at(3, 0.9, -2).mat(kit.mat(kit.KIND.marble, '#ECE9E1')).flood(0.75);
    const got = drawSculpt(g, { sculpt: (name) => (name === 'ceres' ? { level: 'mid', mesh } : null) }, 'ceres');
    expect(got).toEqual({ level: 'mid', tris: mesh.triangles, bounds: mesh.bounds });
    expect(g.tris).toBe(mesh.triangles);
    const b = g.bounds();
    expect(b[4]).toBeCloseTo(0.9 + 1.91, 2);
    expect(b[0]).toBeGreaterThan(2.5);
    const ao = [], light = [];
    for (let i = 0; i < g.nv; i++) {
      expect(g.mt[i * 4]).toBe(kit.KIND.marble);
      ao.push(g.col[i * 4 + 3]);
      light.push(g.col[i * 4]);
    }
    ao.sort((x, y) => x - y);
    light.sort((x, y) => x - y);
    // open marble is as white as the kit's, the folds are dark by occlusion rather than by paint
    expect(ao[Math.floor(ao.length * 0.9)]).toBeGreaterThan(235);
    expect(ao[Math.floor(ao.length * 0.05)]).toBeLessThan(140);
    expect(light[Math.floor(light.length * 0.5)]).toBeGreaterThan(200);
  });

  it('returns null and draws nothing when there is no mesh', () => {
    const g = kit.geo({ lod: 'near' });
    expect(drawSculpt(g, { sculpt: () => null }, 'ceres')).toBeNull();
    expect(drawSculpt(g, {}, 'ceres')).toBeNull();
    const far = kit.geo({ lod: 'far' });
    expect(drawSculpt(far, {}, 'ceres')).toBeNull();
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
    expect(drawSculpt(far, {}, 'broken', { far: 'AAAA' })).toBeNull();
    expect(g.nv + far.nv).toBe(0);
  });
});

describe('building Ceres', () => {
  const args = { city: 'spb', id: ceres.meta.id, module: ceres, sidecar: null, dayOfYear: 180, quality: 1 };
  const figure = (res) => res.tris; // pedestal and figure

  it('draws the file of the level, and needs none at far', async () => {
    const read = vi.fn((url) => Promise.resolve(new Uint8Array(readFileSync(fileURLToPath(url)))));
    const n = await buildLandmark({ ...args, lod: 'near', read });
    const l = await buildLandmark({ ...args, lod: 'near', quality: 0.5, read });
    const m = await buildLandmark({ ...args, lod: 'mid', read });
    expect(read.mock.calls.map((c) => String(c[0]).split('/').pop())).toEqual(['ceres.near.vws', 'ceres.lite.vws', 'ceres.mid.vws']);
    const f = await buildLandmark({ ...args, lod: 'far', read });
    expect(read).toHaveBeenCalledTimes(3);
    expect([n, l, m, f].map((r) => r.missing)).toEqual([[], [], [], []]);
    expect(figure(n)).toBeLessThan(65000);
    expect(figure(l)).toBeLessThan(30000);
    expect(figure(m)).toBeLessThan(figure(n) * 0.2);
    expect(figure(f)).toBeLessThan(2500);
  });

  it('stands as the kit figure at every level when the reader fails, and says what is missing', async () => {
    for (const lod of ['near', 'mid']) {
      const res = await buildLandmark({ ...args, lod, read: () => Promise.reject(new TypeError('Failed to fetch')) });
      expect(res.missing).toEqual([{ key: `ceres.${lod}`, why: 'Failed to fetch', damaged: false }]);
      expect(res.bounds[4]).toBeGreaterThan(0.9 + 1.7);
      expect(res.bounds[4]).toBeLessThan(0.9 + 2.2);
      expect(res.tris).toBeGreaterThan(lod === 'near' ? 5000 : 500);
      expect(res.tris).toBeLessThan(lod === 'near' ? 30000 : 3000);
    }
    // tools build models without a reader
    expect(ceres.build(createKit(), { lod: 'near', dayOfYear: 180 }).tris).toBeGreaterThan(5000);
  });

  it('takes given bytes before reading, marks damaged ones, and lets a coarser level stand in', async () => {
    const read = vi.fn(() => Promise.reject(new Error('should not be read')));
    const ok = await buildLandmark({ ...args, lod: 'near', read, sculpts: { 'ceres.near': new Uint8Array(gunzipSync(near)) } });
    expect(ok.missing).toEqual([]);
    const late = await buildLandmark({ ...args, lod: 'near', read, sculpts: { 'ceres.near': null, 'ceres.mid': new Uint8Array(mid) } });
    expect(late.missing).toEqual([{ key: 'ceres.near', why: 'not here', damaged: false }]);
    const flat = await buildLandmark({ ...args, lod: 'mid', read, sculpts: { 'ceres.mid': new Uint8Array(mid) } });
    expect(late.tris).toBeGreaterThan(flat.tris * 0.9);
    expect(late.tris).toBeLessThan(flat.tris + 4000); // the mid figure on the near pedestal
    const bad = await buildLandmark({ ...args, lod: 'near', read, sculpts: { 'ceres.near': new Uint8Array([1, 2, 3]) } });
    expect(bad.missing[0]).toMatchObject({ key: 'ceres.near', damaged: true });
    expect(read).not.toHaveBeenCalled();
  });
});

describe('the square of the Gerbovy fountain', () => {
  const kit = createKit();

  it('has one kind of pedestal: type, height, stone', () => {
    const main = [6, 7, 24, 25, 31, 32, 35, 36, 41, 42, 43, 49, 54, 55];
    for (const i of main) {
      expect(SPECS[i].ped, `position ${i}`).toEqual(['carved', 0.9]);
      expect(SPECS[i].carve, `position ${i}`).toBeTruthy();
      expect(STATUE_INFO[i].pedestal, `position ${i}`).toMatchObject({ shape: 'die-carved', h: 0.9 });
    }
    // and nothing else in the garden is called carved
    expect(Object.keys(SPECS).filter((i) => SPECS[i].ped && SPECS[i].ped[0] === 'carved').map(Number)).toEqual(main);
  });

  it('is lit statue by statue: the marble of each carries its offset from its own axis (meta.flood.axes)', () => {
    const { meta, build } = statueModel('b');
    expect(meta.flood.axes).toBe(true);
    const g = build(kit, { lod: 'mid', dayOfYear: 180 });
    let far = 0, marble = 0;
    for (let i = 0; i < g.nv; i++) {
      if (g.mt[i * 4] !== kit.KIND.marble || g.mt[i * 4 + 1]) continue;
      marble++;
      const u = g.uvs[i * 2], v = g.uvs[i * 2 + 1], x = g.pos[i * 3] - u, z = g.pos[i * 3 + 2] - v;
      far = Math.max(far, Math.hypot(u, v));
      expect(Math.min(...meta.anchors.map((a) => Math.hypot(a.x - x, a.z - z)))).toBeLessThan(1e-3);
    }
    expect(marble).toBeGreaterThan(300); // the figures still built by the kit: fewer with every baked statue
    expect(far).toBeLessThan(1.2);
    const mats = new LandmarkMaterials({ env: new Env() });
    expect(mats.forMesh({ floodAxes: true }).lm.uLmFloodAxes.value).toBe(1);
    expect(mats.forMesh({}).lm.uLmFloodAxes.value).toBe(0);
    mats.dispose();
  });
});

describe('SculptStore', () => {
  const F = { key: 'x.near', url: 'https://host/x.near.vws' };
  const bytes = new Uint8Array([1, 2, 3]);
  let t, warn;
  const store = (read, more) => new SculptStore({ read, now: () => t, warn, ...more });
  beforeEach(() => {
    t = 0;
    warn = vi.fn();
  });

  it('downloads a file once for everybody who asks, and keeps it', async () => {
    const read = vi.fn(async () => bytes);
    const busy = [];
    const s = store(read, { onBusy: (b) => busy.push(b) });
    expect(s.peek(F.url)).toBeNull();
    const [a, b] = await Promise.all([s.get(F), s.get(F)]);
    expect(a).toBe(bytes);
    expect(b).toBe(bytes);
    expect(await s.get(F)).toBe(bytes);
    expect(read).toHaveBeenCalledTimes(1);
    expect(busy).toEqual([true, false]);
  });

  it('never rejects; asks again after pauses that grow, past the browser cache, with one warning', async () => {
    const read = vi.fn(async () => {
      throw new Error('HTTP 404');
    });
    const s = store(read);
    const tries = [];
    for (; t < 1000; t++) {
      if (!s.ready(F.url)) continue;
      expect(await s.get(F)).toBeNull();
      tries.push(t);
    }
    expect(tries).toEqual([0, 5, 15, 35, 75, 155, 315, 615, 915]);
    expect(await s.get(F)).toBeNull(); // still in the pause: nothing is asked
    expect(read).toHaveBeenCalledTimes(tries.length);
    expect(read.mock.calls[0][1].fresh).toBe(false);
    expect(read.mock.calls[1][1].fresh).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/x\.near: HTTP 404/);
  });

  it('a damaged file counts as a failure, a good one resets the pause', async () => {
    const s = store(async () => bytes);
    await s.get(F);
    s.reject(F, 'checksum');
    expect(s.peek(F.url)).toBeNull();
    expect(s.ready(F.url)).toBe(false);
    t = 5;
    expect(await s.get(F)).toBe(bytes);
    s.reject(F, 'checksum');
    t = 14;
    expect(s.ready(F.url)).toBe(false);
    t = 15;
    await s.get(F);
    s.accept(F);
    s.reject(F, 'checksum');
    t = 20;
    expect(s.ready(F.url)).toBe(true);
  });

  it('gives up waiting after the patience of the caller, or when the caller stops, and finishes the download', async () => {
    let done;
    const s = store(() => new Promise((r) => (done = r)));
    expect(await s.get(F, { patience: 0.01 })).toBeNull();
    const c = new AbortController();
    const waiting = s.get(F, { signal: c.signal });
    c.abort();
    expect(await waiting).toBeNull();
    expect(s.ready(F.url)).toBe(false); // on its way
    done(bytes);
    await new Promise((r) => setTimeout(r));
    expect(s.ready(F.url)).toBe(true);
    expect(await s.get(F)).toBe(bytes);
  });

  it('gives up a download that brings nothing for twenty seconds, not one that is slow', async () => {
    vi.useFakeTimers();
    try {
      const s = store((url, o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason))));
      const got = s.get(F);
      await vi.advanceTimersByTimeAsync(20001);
      expect(await got).toBeNull();
      expect(warn.mock.calls[0][0]).toMatch(/no data for 20 s/);
      const slow = store(async (url, o) => {
        for (let i = 0; i < 10; i++) {
          await new Promise((r) => setTimeout(r, 15000));
          o.signal.throwIfAborted();
          o.onBytes(i);
        }
        return bytes;
      });
      const late = slow.get(F);
      await vi.advanceTimersByTimeAsync(151000);
      expect(await late).toBe(bytes);
    } finally {
      vi.useRealTimers();
    }
  });

  it('runs two downloads at a time, and lets go of everything when it is disposed', async () => {
    const open = [];
    const s = store((url) => new Promise((r) => open.push([url, r])));
    const all = [1, 2, 3, 4].map((i) => s.get({ key: `${i}`, url: `u${i}` }));
    await Promise.resolve();
    expect(open.map((o) => o[0])).toEqual(['u1', 'u2']);
    open[0][1](bytes);
    expect(await all[0]).toBe(bytes);
    await new Promise((r) => setTimeout(r));
    expect(open.map((o) => o[0])).toEqual(['u1', 'u2', 'u3']);
    s.dispose();
    open[1][1](bytes);
    open[2][1](bytes);
    expect(await Promise.all(all.slice(1))).toEqual([null, null, null]);
    expect(open).toHaveLength(3);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('the landmark system', () => {
  const CITY = { id: 'spb', origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6, tileSize: 250 };
  const ID = ceres.meta.id;
  let ctx, system, only;

  beforeAll(async () => {
    // one model is enough here
    const registry = await import('../src/world/landmark/registry.js');
    only = vi.spyOn(registry, 'loadAll').mockImplementation(async () => [{ id: ID, meta: ceres.meta, sidecar: null, hasCollision: true, sculpts: ceres.sculpts }]);
    system = (await import('../src/world/landmarks.js')).default;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterAll(() => vi.restoreAllMocks());
  afterEach(() => {
    system.dispose();
    ctx.workers.dispose();
    disk = null;
  });

  async function start() {
    asked.length = 0;
    const tokens = new Set();
    let next = 1;
    const busy = { begin: (l) => (tokens.add(next), next++), end: (k) => tokens.delete(k), track: (p) => p, get count() { return tokens.size; } };
    const query = new QueryStore(CITY.tileSize), env = new Env();
    env.dayOfYear = 180;
    ctx = {
      city: CITY, settings: new Settings({ persist: false, preset: 'high' }), env, scene: new Scene(), camera: new PerspectiveCamera(70, 16 / 9, 0.2, 25000),
      workers: new WorkerPool({ inline: true }), world: { tiles: { query }, collision: new Collision(query) }, engine: { busy, systems: { isReady: () => false } }, params: { raw: {} }, events: new Events(),
    };
    await system.init(ctx);
  }
  const lm = () => ctx.world.landmarks.get(ID);
  const stats = () => ctx.world.landmarks.stats();
  /** Stand `d` metres in front of her and look at her. */
  function stand(d) {
    const c = ctx.camera, { x, z } = lm();
    c.position.set(x, 1.7, z + d);
    c.lookAt(x, 1.7, z);
    c.updateMatrixWorld();
  }
  /** Frames of `dt` seconds; real time passes only as much as the promises need. */
  async function run(frames, dt = 0.1) {
    for (let i = 0; i < frames; i++) {
      system.update(dt, ctx);
      await new Promise((r) => setTimeout(r, 2));
    }
  }
  async function until(ok, frames = 1500) {
    for (let i = 0; i < frames && !ok(); i++) await run(1);
    expect(ok()).toBe(true);
  }
  const trisShown = () => stats().shownTriangles;

  it('starts without a single file and draws her levels by her own distances', async () => {
    disk = () => Promise.reject(new Error('no network'));
    await start();
    expect(asked).toEqual([]);
    expect(lm()).toBeTruthy();
    disk = null;
    for (const [d, level] of [[60, 'far'], [30, 'mid'], [14, 'mid'], [9, 'near'], [11.8, 'near'], [14, 'mid'], [48, 'mid'], [60, 'far']]) {
      stand(d);
      await until(() => lm().shown === level && stats().loading === 0);
      await run(8);
    }
    expect(asked.sort()).toEqual(['ceres.mid.vws', 'ceres.near.vws']); // each once
    expect(stats().missing).toBe(0);
    // a finer preset sees her dense level further off, a coarser one takes the light file and only close by
    ctx.settings.set('landmarks.minSize', 110);
    ctx.settings.set('landmarks.quality', 'low');
    stand(6);
    await until(() => lm().shown === 'mid');
    stand(3);
    await until(() => lm().shown === 'near');
    expect(asked).toContain('ceres.lite.vws');
    expect(lm().nearTris).toBeLessThan(30000);
  });

  it('shows the kit figure while nothing can be had, and the sculpture when it comes back', async () => {
    disk = () => Promise.reject(new Error('HTTP 503'));
    await start();
    stand(5);
    await until(() => lm().shown === 'near' && stats().loading === 0);
    expect(stats()).toMatchObject({ missing: 2, failed: 0 });
    const plain = trisShown();
    expect(plain).toBeGreaterThan(5000);
    expect(plain).toBeLessThan(30000);
    const first = asked.length;
    await run(100, 0.5); // the pause of the file is real time: nothing more is asked
    expect(asked.length).toBe(first);
    // five seconds later the server answers
    disk = null;
    const now = performance.now.bind(performance);
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now() + 6000);
    await until(() => lm().nearTris > 55000);
    expect(lm().shown).toBe('near');
    await until(() => trisShown() > 55000);
    // the mid level behind it too, which throws the shadow and shows at the next step back
    await until(() => stats().missing === 0);
    clock.mockRestore();
    expect(ctx.engine.busy.count).toBe(0);
  });

  it('does not wait for a slow file: the figure first, the sculpture in its place when it arrives', async () => {
    const wait = [];
    disk = (path, real) => new Promise((r) => wait.push(() => r(real())));
    await start();
    stand(5);
    await run(5);
    expect(lm().shown).toBe('far'); // still within the patience of 2.5 s
    await until(() => lm().shown === 'near' && stats().missing > 0);
    expect(trisShown()).toBeLessThan(30000);
    await run(10); // the cross-fade is over
    expect(ctx.engine.busy.count).toBe(1); // a screenshot waits for the file
    while (wait.length) wait.shift()();
    await until(() => lm().nearTris > 55000 && stats().loading === 0);
    expect(asked.sort()).toEqual(['ceres.mid.vws', 'ceres.near.vws']);
    await run(10);
    expect(ctx.engine.busy.count).toBe(0);
  }, 20000);

  it('ignores an answer that comes after the player has left, and a damaged file is no answer', async () => {
    const wait = [];
    disk = (path, real) => new Promise((r) => wait.push(() => r(real())));
    await start();
    stand(5);
    await run(3);
    stand(5000);
    await until(() => lm().shown === 'far' && stats().loading === 0);
    while (wait.length) wait.shift()();
    await run(20);
    expect(stats()).toMatchObject({ near: 0, mid: 0, missing: 0, failed: 0 });
    system.dispose();
    ctx.workers.dispose();

    disk = async () => Buffer.from('<!doctype html>');
    await start();
    stand(5);
    await until(() => lm().shown === 'near' && stats().loading === 0);
    expect(stats()).toMatchObject({ missing: 2, failed: 0 });
    expect(trisShown()).toBeGreaterThan(5000);
  }, 20000);

  it('several sculpts in one model: those that arrive late are shown though one cannot be had', async () => {
    const pair = await import('../src/cities/spb/landmarks/shi-tsza.js');
    const names = pair.sculpts({ lod: 'near', quality: 1 }).map((f) => f.name);
    expect(names).toHaveLength(2);
    only.mockImplementationOnce(async () => [{ id: 'shi-tsza', meta: pair.meta, sidecar: null, hasCollision: false, sculpts: pair.sculpts }]);
    const wait = [];
    // the first is not on the server, the second is on a slow line
    disk = (path, real) => (path.includes(names[0]) ? Promise.reject(new Error('HTTP 404')) : new Promise((r) => wait.push(() => r(real()))));
    await start();
    const it = () => ctx.world.landmarks.get('shi-tsza');
    const c = ctx.camera, { x, z } = it();
    c.position.set(x, 1.7, z + 7);
    c.lookAt(x, 1.7, z);
    c.updateMatrixWorld();
    await until(() => it().shown === 'near' && stats().missing > 0);
    const kit = it().nearTris;
    while (wait.length || stats().loading) {
      while (wait.length) wait.shift()();
      await run(1);
    }
    await until(() => it().nearTris !== kit);
    const one = decodeSculpt(gunzipSync(readFileSync(fileURLToPath(pair.sculpts({ lod: 'near', quality: 1 })[1].url)))).triangles;
    expect(it().nearTris).toBeGreaterThan(one);
    expect(stats().missing).toBeGreaterThan(0);
    // and it is not built over and over while the first stays away
    const builds = stats().builds;
    await run(60);
    expect(stats().builds).toBeLessThanOrEqual(builds + 1); // the mid level may still have been on its way
  }, 30000);

  it('takes files that the host has inflated on the way', async () => {
    disk = async (path) => gunzipSync(readFileSync(new URL(path)));
    await start();
    stand(5);
    await until(() => lm().shown === 'near' && stats().loading === 0);
    expect(stats().missing).toBe(0);
    expect(lm().nearTris).toBeGreaterThan(55000);
  });

  it('asks for a level again when its build failed, with a pause', async () => {
    await start();
    const call = ctx.workers.call.bind(ctx.workers);
    let broken = 0;
    ctx.workers.call = (name, args, o) => (name === 'landmark.build' && args.lod === 'mid' ? (broken++, Promise.reject(new Error('worker crashed'))) : call(name, args, o));
    stand(30);
    await until(() => broken === 1); // under load her file takes a few frames more
    await run(20); // 2 s: the pause is not over
    expect(broken).toBe(1);
    expect(lm().shown).toBe('far');
    await run(35); // 5 s and a bit after the failure
    await until(() => broken === 2);
    ctx.workers.call = call;
    await run(100); // 10 s more
    await until(() => lm().shown === 'mid');
  });

  it('asks no more once a new version of the site is out', async () => {
    await start();
    const failed = [];
    ctx.events.on('code:failed', (e) => failed.push(e.what));
    let broken = 0;
    const call = ctx.workers.call.bind(ctx.workers);
    ctx.workers.call = (name, args, o) => (name === 'landmark.build' && args.lod !== 'far' ? (broken++, Promise.reject(new Error('404'))) : call(name, args, o));
    stand(30);
    await until(() => failed.length === 1);
    expect(failed[0]).toMatch(/^landmark /);
    ctx.events.emit('release:changed', {});
    const n = broken;
    await run(120); // 12 s: the pause of 5 s is long over
    expect(broken).toBe(n);
    ctx.workers.call = call;
  });

  it('needs no file in winter', async () => {
    await start();
    ctx.env.dayOfYear = 20;
    stand(5);
    await until(() => lm().shown === 'near' && stats().loading === 0);
    expect(asked).toEqual([]);
    expect(only).toHaveBeenCalled();
    expect(existsSync(`${DIR}ceres.near.vws`) && gzipSync(near).length > 0).toBe(true);
  });
});
