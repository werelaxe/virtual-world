// Photo surfaces (src/world/landmark/kit/photo.js, photos.js, photoIndex.js; docs/photos.md): the panel a model draws,
// what it falls back to without a picture, and the loading of the atlases by distance.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createKit } from '../src/world/landmark/kit/index.js';
import { KIND, PATTERN } from '../src/world/landmark/mats.js';
import { photo, setModelPhotos, modelPhotosDrawn, panelOf, clipAxis, cellsOf, gridColour, PHOTO_KIND } from '../src/world/landmark/kit/photo.js';
import { PhotoIndex, PhotoAtlases, PHOTO_FADE_S, LINGER_S, RETRY_S } from '../src/world/landmark/photos.js';
import { validPhotoIndex, readPhotoIndex } from '../src/world/landmark/photoIndex.js';
import { buildLandmark } from '../src/world/landmark/build.js';

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

const hex = (list) => list.map((c) => c.map((v) => v.toString(16).padStart(2, '0')).join('')).join('');
/** A panel 2 x 1 m: left half red, right half blue (grid 2 x 1, three columns of corner colours). */
const PANEL = {
  m: [2, 1],
  mean: '#804080',
  grid: [2, 1, hex([[255, 0, 0], [128, 0, 128], [0, 0, 255], [255, 0, 0], [128, 0, 128], [0, 0, 255]])],
  outline: [[0, 0], [1, 0], [1, 1], [0, 1]],
  surface: 'mosaic',
  glint: 0.5,
  uv: [0.25, 0.5, 0.75, 1.0],
};
const ENTRY = { file: 'x.webp', size: [64, 64], panels: { p: PANEL, arch: { ...PANEL, outline: [[0, 0], [1, 0], [1, 0.5], [0.5, 1], [0, 0.5]] } } };

function geo(lod = 'near') {
  return createKit().geo({ lod, quality: 1, id: 'test' });
}

/** Vertices of a finished Geo as `{x, y, z, u, v, rgb, kind, pattern, param}`. */
function vertsOf(g) {
  const f = g.finish();
  const a = f.attributes;
  const out = [];
  for (let i = 0; i < f.count; i++) {
    out.push({
      x: a.position[i * 3], y: a.position[i * 3 + 1], z: a.position[i * 3 + 2],
      nz: a.normal[i * 3 + 2] / 127, // (packed)
      u: a.uv[i * 2], v: a.uv[i * 2 + 1],
      rgb: [a.aCol[i * 4], a.aCol[i * 4 + 1], a.aCol[i * 4 + 2]],
      kind: a.aMat[i * 4], pattern: a.aMat[i * 4 + 1], param: a.aMat[i * 4 + 2],
    });
  }
  return { verts: out, f };
}

function areaOf(f) {
  const p = f.attributes.position, ix = f.index;
  let area = 0, front = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const z = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]);
    area += Math.abs(z) / 2;
    if (z > 0) front++;
  }
  return { area, front, tris: ix.length / 3 };
}

describe('the panel of a model', () => {
  it('without an index, or without such a panel, draws nothing and says so', () => {
    setModelPhotos(null);
    const g = geo();
    expect(g.photo('p')).toBe(null);
    setModelPhotos(ENTRY);
    expect(g.photo('nothing-like-it')).toBe(null);
    expect(modelPhotosDrawn()).toBe(0);
    expect(g.finish()).toBe(null); // nothing was drawn
    setModelPhotos(null);
  });

  it('a damaged entry is no panel', () => {
    expect(panelOf({ p: { ...PANEL, uv: [0, 0, 1] } }, 'p')).toBe(null);
    expect(panelOf({ p: { ...PANEL, m: [0, 1] } }, 'p')).toBe(null);
    expect(panelOf({ p: { ...PANEL, outline: [[0, 0], [1, 1]] } }, 'p')).toBe(null);
    expect(panelOf({ p: { ...PANEL, uv: [0, 0, NaN, 1] } }, 'p')).toBe(null);
    // a grid that cannot be read: the mean colour stands in for it
    const p = panelOf({ p: { ...PANEL, grid: [2, 1, 'zz'] } }, 'p');
    expect(p.grid).toBe(null);
    expect(gridColour(p, 0.1, 0.5)).toEqual([128, 64, 128]);
    expect(panelOf({ p: { ...PANEL, surface: 'nonsense' } }, 'p').surface).toBe('paint');
  });

  it('near: its real size, the uv of the atlas, the coarse colours of the picture in its vertices', () => {
    setModelPhotos(ENTRY);
    const g = geo('near');
    const r = g.photo('p', { x: 10, y: 3, z: 0.5 });
    expect(r.w).toBe(2);
    expect(r.h).toBe(1);
    expect(r.outline).toEqual([[9, 3], [11, 3], [11, 4], [9, 4]]);
    expect(modelPhotosDrawn()).toBe(1);
    const { verts, f } = vertsOf(g);
    const a = areaOf(f);
    expect(a.area).toBeCloseTo(2, 5);
    expect(a.front).toBe(a.tris); // all face +z
    for (const v of verts) {
      expect(v.kind).toBe(KIND.glazed);
      expect(v.pattern).toBe(PATTERN.photo);
      expect(v.param).toBe(128);
      expect(v.z).toBeCloseTo(0.5, 6);
      expect(v.nz).toBeCloseTo(1, 2);
      // uv: left to right 0.25..0.75, top of the panel (y = 4) at v = 0.5, its foot at v = 1
      expect(v.u).toBeCloseTo(0.25 + ((v.x - 9) / 2) * 0.5, 5);
      expect(v.v).toBeCloseTo(0.5 + (4 - v.y) * 0.5, 5);
    }
    const left = verts.find((v) => Math.abs(v.x - 9) < 1e-6), right = verts.find((v) => Math.abs(v.x - 11) < 1e-6);
    expect(left.rgb).toEqual([255, 0, 0]);
    expect(right.rgb).toEqual([0, 0, 255]);
    setModelPhotos(null);
  });

  it('far: no panel, the model draws its stand-in (the far levels of a city do not depend on the index)', () => {
    setModelPhotos(ENTRY);
    const g = geo('far');
    expect(g.photo('arch', { w: 4 })).toBeNull();
    expect(g.finish()).toBeNull();
    expect(modelPhotosDrawn()).toBe(0);
    setModelPhotos(null);
  });

  it('a shape is cut out, whatever the grid', () => {
    setModelPhotos(ENTRY);
    for (const lod of ['near', 'mid']) {
      const g = geo(lod);
      g.photo('arch');
      const a = areaOf(g.finish());
      expect(a.area).toBeCloseTo(2 * 0.75, 5);
      expect(a.front).toBe(a.tris);
    }
    setModelPhotos(null);
  });

  it('in a mirrored frame the picture is not mirrored', () => {
    setModelPhotos(ENTRY);
    const g = geo('near');
    g.push().mirrorX();
    g.photo('p');
    g.pop();
    const { verts } = vertsOf(g);
    // the red half of the picture (u towards 0.25) is still on the viewer's left: world x < 0
    const left = verts.filter((v) => v.x < -0.9), right = verts.filter((v) => v.x > 0.9);
    expect(left.length).toBeGreaterThan(0);
    for (const v of left) {
      expect(v.u).toBeCloseTo(0.25, 5);
      expect(v.rgb).toEqual([255, 0, 0]);
    }
    for (const v of right) expect(v.u).toBeCloseTo(0.75, 5);
    setModelPhotos(null);
  });

  it('a bent panel keeps its width along the curve and its normals turn with it', () => {
    setModelPhotos(ENTRY);
    const g = geo('near');
    g.photo('p', { w: 6, h: 3, bend: 4 });
    const { verts } = vertsOf(g);
    const edge = verts.filter((v) => Math.abs(v.u - 0.75) < 1e-6);
    expect(edge.length).toBeGreaterThan(0);
    for (const v of edge) {
      expect(v.x).toBeCloseTo(4 * Math.sin(3 / 4), 5);
      expect(v.z).toBeCloseTo(4 * (Math.cos(3 / 4) - 1), 5);
      expect(Math.abs(v.nz - Math.cos(3 / 4))).toBeLessThan(0.01);
    }
    setModelPhotos(null);
  });

  it('kinds by what the panel is made of; never glass', () => {
    expect(PHOTO_KIND.mosaic).toBe(KIND.glazed);
    setModelPhotos(ENTRY);
    const g = geo('near');
    g.photo('p', { kind: 'glass' });
    expect(vertsOf(g).verts.every((v) => v.kind === KIND.plaster)).toBe(true);
    setModelPhotos(null);
  });

  it('clipping', () => {
    const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
    expect(clipAxis(sq, 0, 0.5, true)).toEqual([[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
    expect(clipAxis(sq, 1, 2, true)).toEqual([]);
    expect(cellsOf(sq, 3, 2).length).toBe(6);
    const tri = [[0, 0], [1, 0], [0, 1]];
    const cells = cellsOf(tri, 4, 4);
    let area = 0;
    for (const c of cells) for (let i = 0; i < c.length; i++) area += (c[i][0] * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * c[i][1]) / 2;
    expect(area).toBeCloseTo(0.5, 9);
  });
});

describe('the index', () => {
  it('only version 1 with a table of landmarks is an index', () => {
    expect(validPhotoIndex(null)).toBe(false);
    expect(validPhotoIndex({ version: 2, landmarks: {} })).toBe(false);
    expect(validPhotoIndex({ version: 1, landmarks: {} })).toBe(true);
  });

  it('no index, a broken one or a failed request: no entry, no error', async () => {
    for (const read of [() => Promise.reject(new Error('404')), () => Promise.resolve('<html>'), () => { throw new Error('offline'); }, () => Promise.resolve({ version: 1 })]) {
      const ix = new PhotoIndex(read);
      expect(await ix.entry('savior-on-blood')).toBe(null);
      expect(await ix.credits()).toBe(null);
      expect(ix.settled).toBe(true);
      expect(ix.peek('savior-on-blood')).toBe(null);
    }
  });

  it('is read once; the credits name each author once', async () => {
    const read = vi.fn(() => Promise.resolve({ version: 1, landmarks: { a: ENTRY }, sources: { s1: { author: 'B', licence: 'CC BY-SA 4.0' }, s2: { author: 'A', licence: 'CC0' }, s3: { author: 'B', licence: 'CC BY-SA 4.0' } } }));
    const ix = new PhotoIndex(read);
    expect(ix.peek('a')).toBe(null);
    expect((await ix.entry('a')).file).toBe('x.webp');
    expect(await ix.entry('b')).toBe(null);
    expect(await ix.credits()).toEqual({ authors: ['A', 'B'], licences: ['CC BY-SA 4.0', 'CC0'] });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('the index of Petersburg: every panel whole, every source free and named, the atlas as it says', async () => {
    const index = await readPhotoIndex('spb');
    expect(validPhotoIndex(index)).toBe(true);
    const FREE = /^(CC0|Public domain|CC BY(-SA)? [1-4]\.0)/;
    for (const s of Object.values(index.sources)) {
      expect(s.author.length).toBeGreaterThan(0);
      expect(s.licence).toMatch(FREE);
      expect(s.page).toMatch(/^https:\/\//);
    }
    for (const [id, e] of Object.entries(index.landmarks)) {
      const bytes = readFileSync(`public/data/spb/photos/${e.file}`);
      expect(bytes.length, id).toBe(e.bytes);
      expect(bytes.length, id).toBeLessThanOrEqual(410 * 1024);
      expect(Math.max(...e.size)).toBeLessThanOrEqual(2048);
      for (const [pid, p] of Object.entries(e.panels)) {
        const q = panelOf(e.panels, pid);
        expect(q, `${id}/${pid}`).not.toBe(null);
        expect(q.grid, `${id}/${pid}`).not.toBe(null);
        expect(index.sources[p.source], `${id}/${pid}`).toBeTruthy();
        expect(p.uv[0]).toBeLessThan(p.uv[2]);
        expect(p.uv[1]).toBeLessThan(p.uv[3]);
        for (const v of p.uv) expect(v >= 0 && v <= 1).toBe(true);
      }
    }
  });
});

describe('the atlases', () => {
  function make(load) {
    let t = 0;
    const busy = [];
    const at = new PhotoAtlases({ load, now: () => t, onBusy: (b) => busy.push(b) });
    return { at, busy, tick: (dt) => ((t += dt), at.update(dt)), time: () => t };
  }
  const flush = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  it('loads when wanted, fades in, lingers, gives the texture back', async () => {
    const release = vi.fn();
    const load = vi.fn(() => Promise.resolve({ texture: { id: 1 }, bytes: 1000, release }));
    const { at, busy, tick } = make(load);
    const e = at.want('a', '/a.webp');
    expect(e.texture).toBe(null);
    expect(tick(0.016)).toBe(true); // on its way
    expect(load).toHaveBeenCalledTimes(1);
    expect(busy).toEqual([true]);
    await flush();
    expect(busy).toEqual([true, false]);
    expect(e.state).toBe('ready');
    expect(e.mix).toBe(0);
    at.want('a', '/a.webp');
    expect(tick(PHOTO_FADE_S / 2)).toBe(true);
    expect(e.mix).toBeCloseTo(0.5, 5);
    at.want('a', '/a.webp');
    tick(PHOTO_FADE_S);
    expect(e.mix).toBe(1);
    at.want('a', '/a.webp');
    expect(tick(0.016)).toBe(false); // at rest
    expect(at.stats()).toMatchObject({ atlases: 1, bytes: 1000, loaded: 1 });
    // not wanted any more: fades out, then is freed
    expect(tick(PHOTO_FADE_S / 2)).toBe(true);
    expect(e.mix).toBeCloseTo(0.5, 5);
    tick(PHOTO_FADE_S);
    expect(e.mix).toBe(0);
    expect(release).not.toHaveBeenCalled();
    tick(LINGER_S + 0.1);
    tick(0.016);
    expect(release).toHaveBeenCalledTimes(1);
    expect(at.peek('a')).toBe(null);
    expect(at.stats()).toMatchObject({ atlases: 0, bytes: 0, freed: 1 });
    // and comes again when wanted again
    at.want('a', '/a.webp');
    tick(0.016);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a file that cannot be had: no texture, no error, another try only after a pause', async () => {
    const load = vi.fn(() => Promise.reject(new Error('HTTP 404')));
    const { at, tick } = make(load);
    const e = at.want('a', '/a.webp');
    tick(0.016);
    await flush();
    expect(e.state).toBe('failed');
    expect(e.texture).toBe(null);
    expect(e.mix).toBe(0);
    for (let i = 0; i < 100; i++) {
      at.want('a', '/a.webp');
      expect(tick(0.1)).toBe(false);
    }
    expect(load).toHaveBeenCalledTimes(1);
    at.want('a', '/a.webp');
    tick(RETRY_S[0]);
    expect(load).toHaveBeenCalledTimes(2);
    await flush();
    expect(at.stats().failed).toBe(2);
    // the second pause is longer
    at.want('a', '/a.webp');
    tick(RETRY_S[0] + 1);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('an answer without a texture counts as a failure', async () => {
    const { at, tick } = make(() => Promise.resolve(null));
    const e = at.want('a', '/a.webp');
    tick(0.016);
    await flush();
    expect(e.state).toBe('failed');
  });

  it('asks for nothing while closed (the start of the city)', async () => {
    const load = vi.fn(() => Promise.resolve({ texture: {} }));
    const { at, tick } = make(load);
    at.open = false;
    at.want('a', '/a.webp');
    expect(tick(1)).toBe(false);
    expect(load).not.toHaveBeenCalled();
    at.open = true;
    at.want('a', '/a.webp');
    tick(0.016);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('left before the file came: the download is dropped and what still arrives is given back', async () => {
    let done;
    const release = vi.fn();
    const signals = [];
    const load = vi.fn((url, o) => (signals.push(o.signal), new Promise((r) => (done = r))));
    const { at, tick } = make(load);
    at.want('a', '/a.webp');
    tick(0.016);
    tick(LINGER_S + 1);
    tick(0.016);
    expect(signals[0].aborted).toBe(true);
    expect(at.peek('a')).toBe(null);
    done({ texture: {}, release });
    await flush();
    expect(release).toHaveBeenCalledTimes(1);
    expect(at.stats().atlases).toBe(0);
  });

  it('dispose gives everything back', async () => {
    const release = vi.fn();
    const { at, tick } = make(() => Promise.resolve({ texture: {}, release }));
    at.want('a', '/a.webp');
    at.want('b', '/b.webp');
    tick(0.016);
    await flush();
    at.dispose();
    expect(release).toHaveBeenCalledTimes(2);
    expect(at.stats().atlases).toBe(0);
  });
});

describe('the Savior on Blood', () => {
  it('draws its photo panels near and at mid distance, never far, and stands without the index', async () => {
    const counts = {};
    for (const lod of ['near', 'mid', 'far']) {
      const r = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod, constants: CONST });
      const m = r.main.attributes.aMat;
      let n = 0;
      for (let i = 0; i < r.main.count; i++) if (m[i * 4 + 1] === PATTERN.photo && m[i * 4] !== KIND.glass) n++;
      if (lod === 'far') {
        expect(n).toBe(0);
        expect(r.photos).toBeUndefined();
      } else {
        expect(n, lod).toBeGreaterThan(0);
        expect(r.photos).toMatchObject({ file: 'savior-on-blood.webp', panels: 7 });
      }
      // without the index: the stand-ins, no panel, nothing to fetch
      const bare = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod, constants: CONST, photos: null });
      const b = bare.main.attributes.aMat;
      for (let i = 0; i < bare.main.count; i++) expect(b[i * 4 + 1] === PATTERN.photo && b[i * 4] !== KIND.glass).toBe(false);
      expect(bare.photos).toBeUndefined();
      counts[lod] = [r.main.triangles + (r.text ? r.text.triangles : 0), bare.main.triangles + (bare.text ? bare.text.triangles : 0)];
    }
    if (process.env.P1_OUT) (await import('node:fs')).writeFileSync(process.env.P1_OUT, JSON.stringify(counts)); // [with the pictures, without]
  }, 120000);
});
