/**
 * Sculpture that stands on buildings and is seen from 60 to 300 m: the figures and vases of the Winter Palace, the bronze of St Isaac's, the
 * Admiralty tower, the two groups of the Exchange. Sculpted by scripts/monuments/roof/ and baked into `.vws`: the files, the models with
 * and without them, their budgets, and that every figure stands on what the building makes for it.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { ROOF } from '../src/cities/spb/landmarks/winter-palace/roof.js';
import * as places from '../src/cities/spb/landmarks/isaac/roof.js';
import * as tower from '../src/cities/spb/landmarks/admiralty/tower.js';
import * as square from '../src/cities/spb/landmarks/winter-palace-roof-square.js';
import * as neva from '../src/cities/spb/landmarks/winter-palace-roof-neva.js';
import * as admiraltySide from '../src/cities/spb/landmarks/winter-palace-roof-admiralty.js';
import * as hermitage from '../src/cities/spb/landmarks/winter-palace-roof-hermitage.js';
import * as isaac from '../src/cities/spb/landmarks/isaac.js';
import * as isaacBronze from '../src/cities/spb/landmarks/isaac-sculpture.js';
import * as admiralty from '../src/cities/spb/landmarks/admiralty.js';
import * as towerStone from '../src/cities/spb/landmarks/admiralty-sculpture.js';
import * as exchange from '../src/cities/spb/landmarks/exchange.js';
import { PARTS } from '../scripts/monuments/roof/parts.mjs';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const ROOT = fileURLToPath(new URL('../src/cities/spb/landmarks/', import.meta.url));
const dirOf = (name) => `${ROOT}${PARTS[name].out || PARTS[name].work}/sculpts/`;
const open = (name, level) => openSculpt(new Uint8Array(readFileSync(`${dirOf(name)}${name}.${level}.vws`)));
const SCULPTED = [square, neva, admiraltySide, hermitage, isaacBronze, towerStone];

async function filesOf(mod, lod) {
  const got = new Map();
  for (const f of mod.sculpts ? mod.sculpts({ lod, quality: 1 }) : []) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
/** A model at a level; `bare`: as if no file had come yet. */
async function make(mod, lod, bare = false) {
  const files = bare ? null : await filesOf(mod, lod), side = (mod.meta.replaces || []).length ? await loadSidecar('spb', mod.meta.id) : null, frame = frameOf(mod.meta, CONST);
  const env = { lod, quality: 1, seed: 1, season: 'summer', meta: mod.meta, frame, curbHeight: 0.15, waterLevel: -2.6, sculpt: (n) => (files && files.get(n)) || null, outline: (id) => outlineOf(frame, side, id === undefined ? mod.meta.replaces[0] : id) };
  return mod.build(k, env);
}
function check(g) {
  let bad = 0;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < g.nv; i++) {
    const n = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
    for (let a = 0; a < 3; a++) { const v = g.pos[i * 3 + a]; if (!Number.isFinite(v)) bad++; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
    if (!(Math.abs(n - 1) < 0.03)) bad++;
  }
  return { bad, tris: g.ni / 3, lo, hi };
}

describe('the baked files', () => {
  for (const name of Object.keys(PARTS)) {
    it(`${name}: four levels of one figure`, async () => {
      const want = PARTS[name].levels, near = await open(name, 'near');
      const recipe = JSON.parse(readFileSync(`${dirOf(name)}${name}.sculpt.json`, 'utf8'));
      expect(recipe.source).toContain('scripts/monuments/roof/');
      const size = (m) => [0, 1, 2].map((a) => m.bounds[a + 3] - m.bounds[a]);
      for (const level of ['near', 'lite', 'mid']) {
        const m = await open(name, level), n = m.idx.length / 3;
        expect(n, level).toBeGreaterThan(want[level] * 0.7);
        expect(n, level).toBeLessThanOrEqual(want[level] * 1.05);
        // thinned, not shrunk: it still fills the box of the near level (a spear or a wing tip may lose its point)
        size(m).forEach((v, a) => expect(v, `${level} ${'xyz'[a]}`).toBeGreaterThan(size(near)[a] * (level === 'mid' ? 0.65 : 0.82)));
      }
      const far = (await import(`${dirOf(name)}${name}.far.js`)).default;
      expect(far.length).toBeGreaterThan(100);
    });
  }
});

describe('the models', () => {
  for (const mod of SCULPTED) {
    it(`${mod.meta.id}: budgets, normals, stand-ins`, async () => {
      expect(mod.meta.replaces).toEqual([]);
      const near = check(await make(mod, 'near')), mid = check(await make(mod, 'mid')), far = check(await make(mod, 'far'));
      for (const [lod, r] of Object.entries({ near, mid, far })) expect(r.bad, lod).toBe(0);
      expect(near.tris).toBeLessThan(160000);
      expect(mid.tris).toBeLessThan(near.tris * 0.2);
      expect(far.tris).toBeGreaterThan(100);
      expect(far.tris).toBeLessThan(2500);
      // the system picks the level by the size of the far mesh: it must span the model
      for (let a = 0; a < 3; a++) expect(far.hi[a] - far.lo[a], 'xyz'[a]).toBeGreaterThan((near.hi[a] - near.lo[a]) * (a === 1 ? 0.8 : 0.88));
      // no file yet: something stands there all the same
      const bare = check(await make(mod, 'near', true));
      expect(bare.bad).toBe(0);
      expect(bare.tris).toBeGreaterThan(1500);
    });
  }
  it('is the same on every build', async () => {
    const a = await buildLandmark({ city: 'spb', id: 'winter-palace-roof-square', lod: 'mid', quality: 1, seed: 1, constants: CONST }).catch(() => null);
    const b = await make(square, 'mid'), c = await make(square, 'mid');
    expect(b.ni).toBe(c.ni);
    for (let i = 0; i < b.nv * 3; i += 97) expect(b.pos[i]).toBe(c.pos[i]);
    if (a && a.stats) expect(a.stats.triangles).toBe(b.ni / 3);
  });
});

describe('the Winter Palace', () => {
  it('has about as many statues and vases as the original, and no two neighbours alike', () => {
    const all = Object.values(ROOF).flat();
    expect(all.length).toBeGreaterThan(140);
    expect(all.length).toBeLessThan(180);
    for (const [side, row] of Object.entries(ROOF)) {
      const men = row.filter((q) => q[0] !== 'vase' && q[0] !== 'trophy');
      if (men.length > 3) expect(new Set(men.map((q) => q[0])).size, side).toBeGreaterThanOrEqual(3);
      let same = 0;
      for (let i = 1; i < men.length; i++) if (men[i][0] === men[i - 1][0] && !!men[i][4] === !!men[i - 1][4] && Math.hypot(men[i][1] - men[i - 1][1], men[i][2] - men[i - 1][2]) < 12) same++;
      expect(same, side).toBeLessThanOrEqual(1);
    }
  });
});

describe("St Isaac's", () => {
  it('keeps the reliefs under the sloping cornice and inside the pediment', async () => {
    for (const key of ['south', 'west', 'north', 'east']) {
      const m = await open(`isaac-${key}`, 'near'), f = places.front(key), slope = places.RISE / (f.hw + 1.15);
      let over = 0, wide = 0;
      for (let i = 0; i < m.pos.length; i += 3) { const x = Math.abs(m.pos[i]), y = m.pos[i + 1] - 0.25; if (y > places.RISE - x * slope + 0.05) over++; wide = Math.max(wide, x); }
      expect(over / (m.pos.length / 3), key).toBeLessThan(0.012);
      expect(wide, key).toBeLessThan(f.hw - 0.3);
    }
  });
  it('stands its twelve statues on marble blocks of the building', async () => {
    const g = await make(isaac, 'near');
    for (const key of ['south', 'west', 'north', 'east']) {
      const f = places.front(key), a = (f.rot * Math.PI) / 180;
      for (const B of [places.BLOCKS.apex(f), places.BLOCKS.end(f, -1), places.BLOCKS.end(f, 1)]) {
        const x = B.x * Math.cos(a) + B.z * Math.sin(a), z = -B.x * Math.sin(a) + B.z * Math.cos(a);
        let top = -1;
        for (let i = 0; i < g.nv; i++) if (Math.abs(g.pos[i * 3] - x) < 1.5 && Math.abs(g.pos[i * 3 + 2] - z) < 1.5) top = Math.max(top, g.pos[i * 3 + 1]);
        expect(top, `${key} ${B.x.toFixed(0)}`).toBeCloseTo(B.top, 1);
      }
    }
  });
});

/** Corners of triangles inside a box. */
const inBox = (g, [x0, y0, z0], [x1, y1, z1]) => { let n = 0; for (let i = 0; i < g.ni; i++) { const p = g.idx[i] * 3, x = g.pos[p], y = g.pos[p + 1], z = g.pos[p + 2]; if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) n++; } return n; };

describe('what stood in the wrong place under the sculpture', () => {
  it("lifts the lantern of St Isaac's onto the dome and the crosses onto the belfries, and hangs doors in marble portals", async () => {
    for (const lod of ['near', 'mid', 'far']) {
      const g = await make(isaac, lod);
      expect(inBox(g, [-4, 87, -4], [4, 96, 4]), lod).toBeGreaterThan(20);
      if (lod === 'far') continue;
      let cross = 0;
      for (let i = 0; i < g.nv; i++) if (g.pos[i * 3 + 1] > 46 && g.pos[i * 3 + 1] < 52 && Math.hypot(g.pos[i * 3], g.pos[i * 3 + 2]) > 25) cross++;
      expect(cross, `${lod}: crosses`).toBeGreaterThan(40);
      expect(inBox(g, [-3.7, 11, places.HZ + 0.9], [3.7, 14, places.HZ + 1.7]), `${lod}: portal`).toBeGreaterThan(8);
    }
  });
  it('leaves the passage under the Admiralty tower open', async () => {
    for (const lod of ['near', 'mid']) expect(inBox(await make(admiralty, lod), [-2.4, 0.7, -11], [2.6, 6.3, 11]), lod).toBe(0); // under the vault, whose crown is at 7.97 m; the coffers and the open leaves lie on its walls
  });
});

describe('the Admiralty tower', () => {
  it('has 28 statues over its columns and four heroes on plinths of the cube', async () => {
    expect(tower.RING.places.length).toBe(28);
    expect(new Set(tower.RING.places.map((p) => p.map((v) => v.toFixed(2)).join())).size).toBe(28);
    const g = await make(admiralty, 'near');
    const topAt = (x, z, y0, y1) => { let t = -1; for (let i = 0; i < g.nv; i++) { const y = g.pos[i * 3 + 1]; if (y > y0 && y < y1 && Math.abs(g.pos[i * 3] - tower.CUBE.cx - x) < 0.7 && Math.abs(g.pos[i * 3 + 2] - z) < 0.7) t = Math.max(t, y); } return t; };
    for (const [x, z] of tower.RING.places) expect(topAt(x, z, tower.RING.y - 0.5, tower.RING.y + 0.5)).toBeCloseTo(tower.RING.y, 1);
    for (const [x, y, z] of tower.HEROES) { let t = -1; for (let i = 0; i < g.nv; i++) if (Math.hypot(g.pos[i * 3] - tower.CUBE.cx - x, g.pos[i * 3 + 2] - z) < 2.6 && g.pos[i * 3 + 1] < 21) t = Math.max(t, g.pos[i * 3 + 1]); expect(t).toBeCloseTo(y, 1); }
  });
});

describe('the Exchange', () => {
  it('sets a group on each attic, before the great window', async () => {
    const near = check(await make(exchange, 'near')), mid = check(await make(exchange, 'mid')), far = check(await make(exchange, 'far')), bare = check(await make(exchange, 'near', true));
    for (const r of [near, mid, far, bare]) expect(r.bad).toBe(0);
    expect(near.tris).toBeLessThan(60000);
    expect(mid.tris).toBeLessThan(near.tris * 0.2);
    expect(far.tris).toBeLessThan(2500);
    expect(near.tris).toBeGreaterThan(bare.tris);
    expect(near.hi[1]).toBeGreaterThan(31.5);
    expect(near.hi[1]).toBeLessThan(33);
  });
});
