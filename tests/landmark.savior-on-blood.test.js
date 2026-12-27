/**
 * Спас на Крови (src/cities/spb/landmarks/savior-on-blood.js): what the photographs settled and must not slip back.
 * The five enamel domes differ, the heights are the measured ones, the photo panels are the seven of the index, the
 * railing of the Mikhailovsky Garden stands on the mapped fence and takes that fence away.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildLandmark } from '../src/world/landmark/build.js';
import { frameOf } from '../src/world/landmark/frame.js';
import { setReplaced, stripTile } from '../src/world/landmark/replace.js';
import { meta } from '../src/cities/spb/landmarks/savior-on-blood.js';
import { PATTERNS } from '../src/cities/spb/landmarks/savior-on-blood/domes.js';
import { FENCE, fenceClear } from '../src/cities/spb/landmarks/savior-on-blood/fence.js';

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

/** Bounds of a built level in the model's own metres. */
function bounds(r) {
  const p = r.main.attributes.position;
  const b = { x0: Infinity, x1: -Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i += 3) {
    b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]);
    b.y1 = Math.max(b.y1, p[i + 1]);
    b.z0 = Math.min(b.z0, p[i + 2]); b.z1 = Math.max(b.z1, p[i + 2]);
  }
  return b;
}

describe('savior-on-blood', () => {
  it('the four studded domes carry four different patterns', () => {
    const names = Object.keys(PATTERNS);
    expect(names.sort()).toEqual(['crosses', 'diagonal', 'goldChequer', 'lobes']);
    const grid = (f) => {
      const out = [];
      for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) { const c = f(i, j, 24, 8); out.push(c.m + (c.flat ? '-' : '^')); }
      return out;
    };
    const grids = names.map((n) => grid(PATTERNS[n]));
    for (let a = 0; a < grids.length; a++) {
      for (let b = a + 1; b < grids.length; b++) {
        let diff = 0;
        for (let i = 0; i < grids[a].length; i++) if (grids[a][i] !== grids[b][i]) diff++;
        expect(diff / grids[a].length, `${names[a]} against ${names[b]}`).toBeGreaterThan(0.3);
      }
    }
    // gold only where the photographs show it: on the south-east dome and in the crosses of the north-east one
    const has = (n, m) => grid(PATTERNS[n]).some((c) => c.startsWith(m));
    expect(has('goldChequer', 'gold')).toBe(true);
    expect(has('crosses', 'gold')).toBe(true);
    expect(has('diagonal', 'gold')).toBe(false);
    expect(has('lobes', 'gold')).toBe(false);
  });

  it('stands 81 m high at every level and within its budgets', async () => {
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const r = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod, constants: CONST, photos: null });
      const b = bounds(r);
      expect(b.y1, lod).toBeGreaterThan(80.2);
      expect(b.y1, lod).toBeLessThan(81.6);
      // the bell tower stands out to the west (the canal), the apse to the east
      expect(b.z1, lod).toBeGreaterThan(29);
      tris[lod] = r.main.triangles + (r.text ? r.text.triangles : 0);
    }
    expect(tris.near).toBeLessThan(140000);
    expect(tris.mid).toBeLessThan(26000);
    expect(tris.far).toBeLessThan(2500);
  }, 120000);

  it('asks for the seven panels of the index', () => {
    const index = JSON.parse(readFileSync(new URL('../public/data/spb/photos/index.json', import.meta.url), 'utf8'));
    const lm = index.landmarks['savior-on-blood'];
    expect(Object.keys(lm.panels).sort()).toEqual(['porch-n-carrying', 'porch-nw-crucifixion', 'porch-s-descent', 'porch-sw-deposition', 'south-glory', 'tower-n-deesis', 'west-crucifixion']);
    expect(lm.bytes).toBeLessThan(410000); // the weight allowed to this landmark: about 400 kB
    const src = readFileSync(new URL('../src/cities/spb/landmarks/savior-on-blood.js', import.meta.url), 'utf8');
    for (const id of Object.keys(lm.panels)) expect(src.includes(`'${id}'`), id).toBe(true);
  });

  it('draws the railing of the garden near and at mid distance on the mapped fence, and takes that fence away', async () => {
    expect(FENCE.length).toBe(19);
    for (const [x, z] of FENCE) {
      const d = Math.hypot(x, z);
      expect(d).toBeGreaterThan(43);
      expect(d).toBeLessThan(meta.radius - 2);
      expect(z).toBeLessThan(0); // behind the church, towards the garden
    }
    const near = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod: 'near', constants: CONST, photos: null, collision: true });
    const mid = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod: 'mid', constants: CONST, photos: null });
    const far = await buildLandmark({ city: 'spb', id: 'savior-on-blood', lod: 'far', constants: CONST, photos: null });
    expect(bounds(near).z0).toBeLessThan(-50);
    expect(bounds(mid).z0).toBeLessThan(-50);
    expect(bounds(far).z0).toBeGreaterThan(-31); // far away: the church alone
    // walls for the player on both sides of every span (6 numbers a wall)
    expect(near.collision.segs.length / 6).toBeGreaterThan(2 * 30);

    // the mapped fence goes point by point; a fence that only passes near, and other barriers, stay
    const zones = fenceClear();
    expect(zones.filter((z) => Array.isArray(z.barriers)).length).toBe(FENCE.length);
    for (const z of zones) expect(z.props === true).toBe(false);
    const f = frameOf(meta, CONST);
    const planar = ([x, z]) => [f.e + x * f.cos + z * f.sin, f.n - (-x * f.sin + z * f.cos)];
    setReplaced({ replaced: [], tileSize: 250, zones: zones.map((z) => { const [e, n] = planar([z.x, z.z]); return { e, n, r: z.r, props: z.props, barriers: z.barriers }; }) });
    // tile 3_0 begins at e = 750 m, n = 0; its points are centimetres from there
    const cm = (p) => [Math.round((p[0] - 750) * 100), Math.round(p[1] * 100)];
    const line = FENCE.slice(4, 9).map((p) => cm(planar(p)));
    for (const p of line) expect(p[0] >= 0 && p[0] < 25000 && p[1] >= 0 && p[1] < 25000).toBe(true);
    const tile = {
      barriers: [
        { k: 'fence', h: 1.6, pl: line },
        { k: 'retaining_wall', h: 1, pl: line },
        { k: 'fence', h: 1.6, pl: line.concat([[line[4][0] + 800, line[4][1]]]) },
      ],
      props: [{ k: 'bench', x: line[0][0], y: line[0][1] }],
    };
    stripTile(tile, '3_0');
    expect(tile.barriers.map((b) => b.k + b.pl.length)).toEqual(['retaining_wall5', 'fence6']);
    expect(tile.props.length).toBe(1);
    setReplaced({ replaced: [], zones: [] });
  }, 120000);
});
