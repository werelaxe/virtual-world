/**
 * The Summer Garden after its review (wave 4, garden-fit-fix): the walled pond of the Menagerie, gravel from wall to
 * wall, the sculpted Nereid, the gates of the Neva fence that stand open, the houses of the garden, the yard of the
 * Dovecote.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildLandmark } from '../src/world/landmark/build.js';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { GARDEN_FRAME, POND, FENCES, FOUNTAINS, STATUES, gardenPlan, gravelZones } from '../src/cities/spb/landmarks/summer-garden/plan.js';
import { gravelAreas } from '../src/world/geom/gravel.js';
import { pondLeaves } from '../src/world/vegetation/pond.js';
import { statueZones, TRELLIS_WIDTH } from '../src/world/vegetation/classify.js';
import { keepOutOf } from '../src/world/vegetation/gardens.js';
import { buildWorks } from '../src/world/vegetation/treillage.js';
import { classifyBank, WALL, RAIL } from '../src/world/embankments/rules.js';
import { buildEmbankments } from '../src/world/embankments/build.js';
import { decodeVwz } from '../src/core/vwz.js';
import * as menagerie from '../src/cities/spb/landmarks/summer-garden-menagerie.js';
import * as nereid from '../src/cities/spb/landmarks/summer-garden-nereid.js';
import * as garden from '../src/cities/spb/landmarks/summer-garden.js';
import * as coffee from '../src/cities/spb/landmarks/summer-garden-coffee-house.js';
import * as tea from '../src/cities/spb/landmarks/summer-garden-tea-house.js';
import * as dovecote from '../src/cities/spb/landmarks/summer-garden-dovecote.js';
import * as aviary from '../src/cities/spb/landmarks/summer-garden-aviary.js';

const T = 250;
const build = (mod, lod, o = {}) => buildLandmark({ city: 'spb', id: mod.meta.id, module: mod, sidecar: null, lod, dayOfYear: 200, ...o });
function bad(res) {
  let n = 0;
  for (const a of Object.values(res.main)) if (ArrayBuffer.isView(a)) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) n++;
  return n;
}
/** Does the way from a to b (world, relative to the anchor) cross a wall that blocks at height y? */
function blocked(col, a, b, y) {
  const s = col.segs;
  for (let k = 0; k < s.length; k += 6) {
    if (y < s[k + 4] || y > s[k + 5]) continue;
    const [x1, z1, x2, z2] = [s[k], s[k + 1], s[k + 2], s[k + 3]];
    const d = (b[0] - a[0]) * (z2 - z1) - (b[1] - a[1]) * (x2 - x1);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((x1 - a[0]) * (z2 - z1) - (z1 - a[1]) * (x2 - x1)) / d;
    const u = ((x1 - a[0]) * (b[1] - a[1]) - (z1 - a[1]) * (b[0] - a[0])) / d;
    if (t > 0 && t < 1 && u > 0 && u < 1) return true;
  }
  return false;
}
const inPoly = (r, x, y) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) c = !c;
  return c;
};

describe('the houses, the pond and the Nereid of the garden', () => {
  for (const mod of [menagerie, coffee, tea, dovecote, aviary, nereid, garden]) {
    it(`${mod.meta.id} keeps the budget of a landmark at every level, without a bad number`, async () => {
      const near = await build(mod, 'near'), mid = await build(mod, 'mid'), far = await build(mod, 'far');
      for (const m of [near, mid, far]) expect(bad(m)).toBe(0);
      expect(near.missing).toEqual([]);
      expect(near.tris).toBeLessThan(300000);
      expect(mid.tris).toBeLessThan(near.tris * 0.2);
      expect(far.tris).toBeLessThan(2500);
      expect(far.tris).toBeGreaterThan(50);
      // a level never sticks out of the one before it
      for (let k = 0; k < 3; k++) {
        expect(far.bounds[k]).toBeGreaterThan(near.bounds[k] - 0.6);
        expect(far.bounds[k + 3]).toBeLessThan(near.bounds[k + 3] + 0.6);
      }
    }, 120000);
  }
});

describe('the Nereid', () => {
  it('is sculpted: three levels of marble and a silhouette, each within its number of triangles', async () => {
    const dir = new URL('../src/cities/spb/landmarks/summer-garden/sculpts/', import.meta.url);
    for (const [level, most, least] of [['near', 60000, 50000], ['lite', 26000, 20000], ['mid', 9000, 7000]]) {
      const m = await openSculpt(new Uint8Array(readFileSync(new URL(`nereid.${level}.vws`, dir))));
      expect(m.triangles).toBeLessThanOrEqual(most);
      expect(m.triangles).toBeGreaterThan(least);
    }
    const r = JSON.parse(readFileSync(new URL('nereid.sculpt.json', dir), 'utf8'));
    // the smooth body gets more than any one detail
    const of = (n) => r.regions.find((q) => q.name === n).tris.near;
    expect(r.levels.near - r.regions.reduce((a, q) => a + q.tris.near, 0)).toBeGreaterThan(of('face'));
  });
});

describe('the Tea House', () => {
  it('has two fronts, two columns to the main alley and four to the Fontanka, and steps up to its doors', async () => {
    const { collision } = await build(tea, 'near', { collision: true });
    const f = frameOf({ at: { e: 0, n: 0 }, facing: tea.meta.facing }, {});
    const way = (x0, z0, x1, z1, y) => blocked(collision, toWorld(f, x0, z0), toWorld(f, x1, z1), y);
    for (const s of [1, -1]) {
      expect(way(0, s * 10, 0, s * 5.7, 0.7)).toBe(false); // up the steps to the screen
      expect(way(0, s * 10, 0, 0, 0.7)).toBe(true); // which is shut
      expect(way(7, s * 10, 7, s * 5, 1.5)).toBe(true); // the wing beside it
    }
    expect(way(0.82, 6.9, 0.82, 5.75, 1.5)).toBe(false);
    expect(way(0.82, -6.9, 0.82, -5.75, 1.5)).toBe(true);
    // the entrance looks to the main alley (x grows to it from the house), the plate hangs there
    const g = frameOf({ at: GARDEN_FRAME.at, facing: GARDEN_FRAME.facing }, {}), alley = toWorld(g, 21, -120);
    const h = frameOf({ at: tea.meta.at, facing: tea.meta.facing }, {}), door = toWorld(h, 0, 7), back = toWorld(h, 0, -7);
    const far = (p) => Math.hypot(p[0] - alley[0], p[1] - alley[1]);
    expect(far(door)).toBeLessThan(far(back) - 10);
  });
});

describe('the pond of the Menagerie', () => {
  it('is water in a brick kerb, not a bank of grass', () => {
    const [x, z] = toWorld(frameOf({ at: GARDEN_FRAME.at, facing: GARDEN_FRAME.facing }, {}), POND.x, POND.z);
    expect(classifyBank('Менажерийный пруд', 'pond', x, -z, false)).toEqual({ wall: WALL.NONE, rail: RAIL.NONE, parapet: false });
    expect(gardenPlan().ponds.length).toBe(1);
  });
  it('stops a walker at its fence and at the pavilion', async () => {
    const { collision } = await build(menagerie, 'near', { collision: true });
    for (const a of [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10]]) expect(blocked(collision, [a[0] * 1.6, a[1] * 1.6], [0, 0], 0.7)).toBe(true);
  });
  it('gathers leaves in autumn and none under the ice', () => {
    expect(pondLeaves(200)).toBeLessThan(0.1);
    expect(pondLeaves(290)).toBe(1);
    expect(pondLeaves(20)).toBeLessThan(0.1);
    expect(pondLeaves(340)).toBe(0);
  });
});

describe('gravel from wall to wall', () => {
  const area = (rings) => rings.reduce((s, r) => {
    let a = 0;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
    return s + a / 2;
  }, 0);
  it('takes its part out of a lawn and leaves the rest, to the square metre', () => {
    const lawn = { k: 'park', p: [[0, 0, 10000, 0, 10000, 10000, 0, 10000]] };
    const road = { k: 'footway', s: 'asphalt', p: [[0, 0, 500, 0, 500, 500, 0, 500]] };
    const zone = [[1020, 520, 1040, 520, 1040, 540, 1020, 540]]; // 20 x 20 m in tile 4_2
    const out = gravelAreas([lawn, road], [zone], { i: 4, j: 2, tileSize: T });
    const g = out.filter((a) => a.was), l = out.filter((a) => a.k === 'park');
    expect(out).toContain(road);
    expect(g.every((a) => a.k === 'footway' && a.s === 'gravel' && a.was === 'park')).toBe(true);
    const ga = g.reduce((s, a) => s + Math.abs(area(a.p)), 0) / 1e4, la = l.reduce((s, a) => s + Math.abs(area(a.p)), 0) / 1e4;
    expect(ga).toBeCloseTo(400, 0);
    expect(ga + la).toBeCloseTo(10000, 0);
  });
  it('leaves a tile it does not reach, and a city without zones, alone', () => {
    const areas = [{ k: 'park', p: [[0, 0, 100, 0, 100, 100]] }];
    expect(gravelAreas(areas, [[[0, 0, 10, 0, 10, 10]]], { i: 4, j: 2, tileSize: T })).toBe(areas);
    expect(gravelAreas(areas, undefined, { i: 4, j: 2 })).toBe(areas);
  });
  it('covers the four squares and the main alley, and not the insides of the bosquets nor the Red garden', () => {
    const zones = gravelZones().map((z) => z.rings || z);
    const f = frameOf({ at: GARDEN_FRAME.at, facing: GARDEN_FRAME.facing }, {});
    const on = (x, z) => {
      const [e, wz] = toWorld(f, x, z);
      return zones.some((p) => inPoly(p[0], e, -wz) && !p.slice(1).some((h) => inPoly(h, e, -wz)));
    };
    const plan = gardenPlan();
    expect(plan.works.length).toBeGreaterThan(0);
    // the four squares, beside their basins, and the lawn strips of the main alley between them
    for (const id of ['tsaritsyn', 'gerbovy', 'pyramid']) {
      const q = FOUNTAINS.find((o) => o.id === id);
      for (const s of [-1, 1]) expect(on(q.x + s * (q.r + 1.5), q.z)).toBe(true);
    }
    for (const z of [-17, -70, -125, -175]) for (const x of [18, 25]) expect(on(x, z)).toBe(true);
    const crown = FOUNTAINS.find((o) => o.id === 'crown');
    expect(on(crown.x, crown.z)).toBe(false); // lawn and flowers round the Crown fountain
    expect(on(46, -65)).toBe(false); // the bosquet of the Cross promenade
    expect(on(60, -103)).toBe(false); // the bed in the yard of the Dovecote
    expect(on(0, 40)).toBe(false); // the Neva
    expect(on(-24.5, -119.5)).toBe(true); // up to the cobbles of the Tea House
    expect(on(-17, -119)).toBe(false); // the lawn beyond its path
  });
  it('follows the wall that steps back round a statue, over the mapped wood of the bosquet', async () => {
    const zones = gravelZones(), niches = zones.filter((z) => z.wood);
    expect(niches.length).toBeGreaterThan(60);
    expect(niches.length).toBeLessThan(STATUES.length);
    // the zone the walls keep free (vegetation/classify.js) and the gravel have one back and one splay
    const f = frameOf({ at: GARDEN_FRAME.at, facing: GARDEN_FRAME.facing }, {});
    const keep = keepOutOf(STATUES.map((s) => {
      const [x, z] = toWorld(f, s[0], s[1]), [x1, z1] = toWorld(f, s[0] + Math.sin((s[4] * Math.PI) / 180), s[1] + Math.cos((s[4] * Math.PI) / 180));
      const size = s[2] === 'b' ? 0.66 : s[2] === 'g' ? 1.3 : 1.1;
      return { x, z, yaw: Math.atan2(x1 - x, -(z1 - z)), w: size, d: size };
    }));
    let near = 0;
    for (const Z of statueZones(keep, 0, 0, 5000, TRELLIS_WIDTH / 2)) {
      const q = niches.find((n) => inPoly(n.rings[0], Z.c[0], Z.c[1]) && Math.abs(Math.hypot(n.rings[0][2] - n.rings[0][0], n.rings[0][3] - n.rings[0][1]) - 2 * Z.a) < 0.05);
      if (!q) continue;
      near++;
      for (const v of [-Z.b + 0.1, -0.4, 0.1, 0.7]) for (const u of [-1, 0, 1]) {
        const w = u * (Z.a + Z.s * (v + Z.b) - 0.1);
        expect(inPoly(q.rings[0], Z.c[0] + Z.r[0] * w + Z.f[0] * v, Z.c[1] + Z.r[1] * w + Z.f[1] * v)).toBe(true);
      }
    }
    expect(near).toBe(niches.length);
    // and the mapped wood gives way there only
    const wood = [{ k: 'forest', p: [[0, 0, 10000, 0, 10000, 10000, 0, 10000]] }], box = [[1010, 510, 1020, 510, 1020, 520, 1010, 520]];
    expect(gravelAreas(wood, [box], { i: 4, j: 2, tileSize: T }).map((a) => a.k)).toEqual(['forest']);
    expect(gravelAreas(wood, [{ wood: true, rings: box }], { i: 4, j: 2, tileSize: T }).map((a) => a.k).sort()).toEqual(['footway', 'forest']);
  });
});

describe('the gates of the Neva fence', () => {
  it('stand open: the way through is free, the leaves stop whoever walks into them from the side', async () => {
    const { collision } = await build(garden, 'near', { collision: true });
    expect(garden.GATES.length).toBe(3);
    const f = frameOf(garden.meta, {});
    const at = (x, z) => {
      const p = toWorld(f, x, z);
      return [p[0] - f.x, p[1] - f.z];
    };
    for (const g of garden.GATES) {
      const two = garden.leaves(g);
      expect(two.length).toBe(2);
      for (const dx of [-1.2, 0, 1.2]) expect(blocked(collision, at(g.x + dx, 3), at(g.x + dx, -4), f.y + 1)).toBe(false);
      for (const s of [-1, 1]) expect(blocked(collision, at(g.x, -two[0].w / 2), at(g.x + s * (g.w / 2 + 1.5), -two[0].w / 2), f.y + 1)).toBe(true);
    }
  });
});

describe('the fence of the yard of the Aviary', () => {
  it('is of open frames in white with green benches, and carries its own collision', () => {
    const w = gardenPlan().works.filter((q) => q.t === 'fence' && q.frames);
    expect(w.length).toBe(FENCES.filter((q) => q.frames).length);
    let tris = 0, green = 0, solids = 0;
    for (let i = 3; i <= 5; i++)
      for (let j = 1; j <= 4; j++) {
        const r = buildWorks(w, { i, j, tileSize: T, y: 0.15 });
        if (!r) continue;
        tris += r.geometry.index.length / 3;
        solids += r.solids.length / 6;
        const c = r.geometry.color;
        for (let k = 0; k < c.length; k += 3) if (c[k + 1] > c[k] * 1.5) green++;
        for (const v of r.geometry.position) expect(Number.isFinite(v)).toBe(true);
      }
    expect(tris).toBeGreaterThan(500);
    expect(tris).toBeLessThan(14000);
    expect(green).toBeGreaterThan(50);
    expect(solids).toBeGreaterThan(4);
  });
});

describe('the Karpiev pond', () => {
  it('has a stone kerb that stands free of the grass bank all the way round, the corners too', async () => {
    const o = { i: 4, j: 1, tileSize: T, curbHeight: 0.15, waterLevel: -2.6, lod: 'near' };
    const chunk = await decodeVwz(readFileSync(new URL('../public/data/spb/chunks/1_0.vwz', import.meta.url)));
    const bank = buildEmbankments(chunk.tiles['4_1'], o).mesh, bp = bank.attributes.position, bi = bank.index;
    const g = buildWorks(gardenPlan().works.filter((w) => w.t === 'kerb'), { ...o, y: 0.15 }).geometry;
    // the bank is in the coordinates of its tile, the works of the garden in those of the world
    const height = (X, Z) => {
      const x = X - o.i * T, z = Z + o.j * T;
      let best = -Infinity;
      for (let t = 0; t < bi.length; t += 3) {
        const [a, b, c] = [bi[t] * 3, bi[t + 1] * 3, bi[t + 2] * 3];
        const D = (bp[b + 2] - bp[c + 2]) * (bp[a] - bp[c]) + (bp[c] - bp[b]) * (bp[a + 2] - bp[c + 2]);
        if (Math.abs(D) < 1e-9) continue;
        const u = ((bp[b + 2] - bp[c + 2]) * (x - bp[c]) + (bp[c] - bp[b]) * (z - bp[c + 2])) / D;
        const v = ((bp[c + 2] - bp[a + 2]) * (x - bp[c]) + (bp[a] - bp[c]) * (z - bp[c + 2])) / D;
        if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) best = Math.max(best, u * bp[a + 1] + v * bp[b + 1] + (1 - u - v) * bp[c + 1]);
      }
      return best;
    };
    let sides = 0;
    for (let q = 0; q < g.position.length / 3; q += 12) {
      // the top of a side: two corners at the bank, two over the water
      const p = (k) => g.position.slice(3 * (q + k), 3 * (q + k) + 3);
      const [b0, b1, f1, f0] = [p(0), p(1), p(2), p(3)];
      expect(g.normal[3 * q + 1]).toBeGreaterThan(0.99);
      for (const t of [0.05, 0.5, 0.95]) {
        const front = height(f0[0] + (f1[0] - f0[0]) * t, f0[2] + (f1[2] - f0[2]) * t);
        const back = height(b0[0] + (b1[0] - b0[0]) * t, b0[2] + (b1[2] - b0[2]) * t);
        expect(front).toBeLessThan(-2.6); // the bank is under water there: the stone meets the pond
        expect(Math.abs(back - b0[1])).toBeLessThan(0.06); // and the grass ends flush with the stone
      }
      sides++;
    }
    expect(sides).toBeGreaterThan(15);
  }, 60000);
});
