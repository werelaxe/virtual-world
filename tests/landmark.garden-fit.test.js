/**
 * The Summer Garden as a place (wave 4, garden-fit): the plan of its green architecture, the geometry the
 * vegetation worker builds from it, the seasons of the fountains, the collision of the trellis walls, and, on the
 * baked tiles of the garden, that every one of the 91 statues stands clear of the trellis and is seen from its
 * alley.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { decodeVwz } from '../src/core/vwz.js';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import { classifyTile, HEDGE_STRIDE, HEDGE_STYLE, TRELLIS_WIDTH } from '../src/world/vegetation/classify.js';
import { cityGardens, keepOutOf } from '../src/world/vegetation/gardens.js';
import { buildWorks, KIND, WATER, FOUNTAINS as FOUNTAIN_KINDS } from '../src/world/vegetation/treillage.js';
import { fountainSeason, trellisSolids } from '../src/world/vegetation/gardenworks.js';
import { GARDEN_FRAME, FOUNTAINS, BERCEAUX, CABINETS, GATES, BOOTHS, FENCES, gardenPlan } from '../src/cities/spb/landmarks/summer-garden/plan.js';
import { STATUES, winterOf } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { meta as gardenMeta } from '../src/cities/spb/landmarks/summer-garden.js';

const ROOT = new URL('../', import.meta.url).pathname;
const T = 250;
const frame = frameOf(GARDEN_FRAME);
const rules = cityGardens('spb');
const ring = rules.gardens.find((g) => g.id === 'summer-garden').ring;
const inRing = (e, n) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > n !== ring[j + 1] > n && e < ring[i] + ((n - ring[i + 1]) / (ring[j + 1] - ring[i + 1])) * (ring[j] - ring[i])) c = !c;
  }
  return c;
};

describe('the plan of the Summer Garden', () => {
  it('holds the eight mapped fountains, four berceaux, four cabinets, four gates and the booths, all inside the garden', () => {
    expect(FOUNTAINS.length).toBe(8);
    expect(BERCEAUX.length).toBe(4);
    expect(BERCEAUX.filter((b) => b.closed).length).toBe(3);
    expect(CABINETS.length).toBe(4);
    expect(GATES.length).toBe(4);
    const plan = gardenPlan();
    expect(plan.works.length).toBe(FOUNTAINS.length + BERCEAUX.length + CABINETS.length + GATES.length + BOOTHS.length + FENCES.length);
    expect(plan.openings.length).toBe(BERCEAUX.length * 6);
    for (const w of plan.works) {
      if (w.t === 'booth') continue; // the booths stand at the fences, on the edge of the garden
      if (w.t === 'fence') continue; // the Karpiev pond lies south of the ring of the trellis rules
      const p = w.c || w.a;
      expect(inRing(p[0], p[1])).toBe(true);
    }
    for (const f of FOUNTAINS) expect(FOUNTAIN_KINDS[f.kind]).toBeTruthy();
    // the galleries are long enough to walk and meet at the round room of the Nereid
    for (const b of BERCEAUX) {
      const l = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
      expect(l).toBeGreaterThan(11);
      expect(l).toBeLessThan(18);
      expect(Math.hypot(b.a[0] - 46.7, b.a[1] + 68.2)).toBeCloseTo(4.45, 2);
    }
  });

  it('the garden model clears the generic fountains and the fences of the lattice gates, and replaces the booths', () => {
    const fountains = gardenMeta.clear.filter((z) => Array.isArray(z.props) && z.props.includes('fountain'));
    expect(fountains.length).toBe(FOUNTAINS.length);
    for (const z of fountains) expect(z.barriers).toBe(false);
    expect(gardenMeta.clear.filter((z) => Array.isArray(z.props) && z.props.includes('gate')).length).toBe(GATES.length);
    expect(gardenMeta.replaces).toEqual(BOOTHS.map((b) => b.id));
    // the generic iron fences go from the lines of the lattice fences: a zone on every vertex, and only there
    const posts = gardenMeta.clear.filter((z) => z.props === false && z.barriers === true && z.r < 1);
    expect(posts.length).toBe(FENCES.reduce((n, f) => n + f.pts.length, 0));
  });
});

describe('the works a tile gets', () => {
  const plan = gardenPlan();
  const built = [];
  for (let i = 3; i <= 4; i++) for (let j = 1; j <= 3; j++) {
    const w = buildWorks(plan.works, { i, j, tileSize: T, y: 0.15 });
    if (w) built.push({ i, j, w });
  }

  it('every piece of the plan is built once, on the tile it stands on, within a small budget', () => {
    // a fence is built by every tile it crosses, the rest once
    const single = plan.works.filter((w) => w.t !== 'fence');
    let n = 0;
    for (const { i, j } of built) n += buildWorks(single, { i, j, tileSize: T, y: 0.15 })?.count || 0;
    expect(n).toBe(single.length);
    let tris = 0, water = 0;
    for (const { i, j, w } of built) {
      const g = w.geometry;
      const n = g.position.length / 3;
      expect(g.normal.length).toBe(n * 3);
      expect(g.color.length).toBe(n * 3);
      expect(g.aux.length).toBe(n * 4);
      // counted, not asserted one by one: thousands of vertices
      let bad = 0;
      for (const v of g.position) if (!Number.isFinite(v)) bad++;
      for (const k of g.index) if (!(k < n)) bad++;
      for (let k = 0; k < n; k++) {
        if (Math.abs(Math.hypot(g.normal[k * 3], g.normal[k * 3 + 1], g.normal[k * 3 + 2]) - 1) > 1e-4) bad++;
        // on its tile (a gallery may reach a little over the edge), above the ground, not higher than a dome
        const x = g.position[k * 3], y = g.position[k * 3 + 1], nn = -g.position[k * 3 + 2];
        if (!(x > i * T - 30 && x < (i + 1) * T + 30 && nn > j * T - 30 && nn < (j + 1) * T + 30)) bad++;
        if (!(y >= 0.15 - 1e-6 && y < 6)) bad++;
        const kind = g.aux[k * 4 + 2];
        if (!(kind >= KIND.TIMBER && kind <= KIND.FENCE)) bad++;
      }
      expect(bad).toBe(0);
      expect(w.solids.length % 6).toBe(0);
      tris += w.triangles;
      water += w.water.index.length / 3;
    }
    expect(tris).toBeLessThan(9000);
    expect(water).toBeLessThan(6000);
  }, 60000);

  it('a fountain is a basin with water and jets, and has its winter boarding', () => {
    const w = buildWorks([{ t: 'fountain', kind: 'gerbovy', c: [1100, 700], r: 5.7 }], { i: 4, j: 2, tileSize: T, y: 0.15 });
    const aux = w.geometry.aux;
    let winter = 0, stone = 0;
    for (let k = 0; k < aux.length; k += 4) {
      if (aux[k + 3] === 1) {
        winter++;
        expect(aux[k + 2]).toBe(KIND.PLANKS);
      } else if (aux[k + 2] === KIND.STONE) stone++;
    }
    expect(winter).toBeGreaterThan(20);
    expect(stone).toBeGreaterThan(200);
    const kinds = new Set();
    for (let k = 0; k < w.water.aux.length; k += 4) kinds.add(w.water.aux[k]);
    expect([...kinds].sort()).toEqual([WATER.SURFACE, WATER.JET, WATER.VEIL]);
    // the water lies inside the rim, below its top
    const F = FOUNTAIN_KINDS.gerbovy;
    for (let k = 0; k < w.water.aux.length / 4; k++) {
      if (w.water.aux[k * 4] !== WATER.SURFACE) continue;
      expect(Math.hypot(w.water.position[k * 3] - 1100, w.water.position[k * 3 + 2] + 700)).toBeLessThan(5.7 - F.rim + 0.01);
      expect(w.water.position[k * 3 + 1]).toBeLessThan(0.15 + F.h);
    }
    // the rim stops a walker, and the lawn has a hole under the basin
    expect(w.solids.length).toBe(24 * 6);
    expect(w.holes.length).toBe(1);
    // without a mapped patch there is no gravel to lay
    expect(w.apron).toBe(null);
  }, 60000);

  it('a basin fills its mapped outline, turns with the garden, and lays gravel on the rest of the patch', () => {
    const plan = gardenPlan();
    const withPatch = FOUNTAINS.filter((q) => q.patch);
    expect(withPatch.map((q) => q.id)).toEqual(['tsaritsyn', 'gerbovy', 'third', 'pyramid', 'crown']);
    for (const q of withPatch) {
      // the basin is as wide as the outline lets it be: within 0.4 m of its nearest edge, never far outside
      let near = Infinity;
      for (let k = 0; k < q.patch.length; k++) {
        const A = q.patch[k], B = q.patch[(k + 1) % q.patch.length];
        const dx = B[0] - A[0], dz = B[1] - A[1];
        const t = Math.max(0, Math.min(1, -(A[0] * dx + A[1] * dz) / (dx * dx + dz * dz)));
        near = Math.min(near, Math.hypot(A[0] + dx * t, A[1] + dz * t));
      }
      const F = FOUNTAIN_KINDS[q.kind];
      const flat = F.sides ? q.r * Math.cos(Math.PI / F.sides) : q.r;
      expect(Math.abs(flat - near)).toBeLessThan(1.0);
      const w = plan.works.find((x) => x.t === 'fountain' && x.id === q.id);
      expect(w.patch.length).toBe(q.patch.length);
      const i = Math.floor(w.c[0] / T), j = Math.floor(w.c[1] / T);
      const built = buildWorks([w], { i, j, tileSize: T, y: 0.15 });
      // the gravel: flat on the ground, a ring from under the basin to the edge of the patch
      const ap = built.apron;
      expect(ap.index.length / 3).toBe(q.patch.length * 2);
      let far = 0, close = Infinity;
      for (let k = 0; k < ap.position.length; k += 3) {
        expect(ap.position[k + 1]).toBeCloseTo(0.15, 5);
        expect(ap.aux[(k / 3) * 4 + 2]).toBe(KIND.GRAVEL);
        const d = Math.hypot(ap.position[k] - w.c[0], ap.position[k + 2] + w.c[1]);
        far = Math.max(far, d);
        close = Math.min(close, d);
      }
      expect(close).toBeLessThan(q.r - F.rim);
      expect(far).toBeCloseTo(Math.max(...q.patch.map((p) => Math.hypot(p[0], p[1]))) * 1.04, 1);
      // no grass on the patch
      expect(built.holes.length).toBe(2);
    }
    // the octagon shows a flat side down the main alley, the lobes of the Gerbovy basin lie on the axes
    const along = toWorld(frame, 0, 1), o = toWorld(frame, 0, 0);
    const ax = Math.atan2(along[1] - o[1], along[0] - o[0]);
    const outline = (id) => {
      const w = plan.works.find((x) => x.t === 'fountain' && x.id === id);
      const b = buildWorks([w], { i: Math.floor(w.c[0] / T), j: Math.floor(w.c[1] / T), tileSize: T, y: 0.15 });
      const g = b.geometry, out = [];
      // the outer foot of the rim: stone at ground level
      for (let k = 0; k < g.position.length; k += 3) {
        if (g.aux[(k / 3) * 4 + 2] !== KIND.STONE || Math.abs(g.position[k + 1] - 0.15) > 1e-4) continue;
        const dx = g.position[k] - w.c[0], dz = g.position[k + 2] + w.c[1];
        out.push([Math.atan2(dz, dx), Math.hypot(dx, dz)]);
      }
      return out;
    };
    const rel = (a) => Math.abs(((a - ax + Math.PI * 9) % (Math.PI / 2)) - Math.PI / 4);
    const gerb = outline('gerbovy');
    const rmax = Math.max(...gerb.map((p) => p[1]));
    for (const [a, r] of gerb) if (r > rmax - 0.02) expect(rel(a)).toBeGreaterThan(Math.PI / 4 - 0.1);
    const oct = outline('third');
    const corner = Math.max(...oct.map((p) => p[1]));
    for (const [a, r] of oct) if (r > corner - 0.02) expect(Math.abs(((a - ax + Math.PI * 9) % (Math.PI / 4)) - Math.PI / 8)).toBeLessThan(0.02);
  });

  it('a berceau is a vault over its path: walls to the spring, a round top, a portal with finials', () => {
    const w = buildWorks([{ t: 'berceau', a: [1100, 700], b: [1100, 716], w: 2.4, spring: 2.15, closed: true }], { i: 4, j: 2, tileSize: T, y: 0 });
    const p = w.geometry.position, aux = w.geometry.aux;
    let top = 0, gilt = 0;
    for (let k = 0; k < p.length / 3; k++) {
      if (aux[k * 4 + 2] === KIND.BERCEAU) {
        top = Math.max(top, p[k * 3 + 1]);
        expect(Math.abs(p[k * 3] - 1100)).toBeLessThanOrEqual(1.2 + 1e-4);
      }
      if (aux[k * 4 + 2] === KIND.GILT) gilt++;
    }
    expect(top).toBeCloseTo(2.15 + 1.2, 3);
    expect(gilt).toBeGreaterThan(0);
    expect(w.triangles).toBeLessThan(400);
  });
});

describe('the lattice fences', () => {
  it('follow their mapped line whole, each tile its own stretch, and stop the walker', () => {
    // 100 m along a line that crosses from tile 4_2 into tile 5_2 and back
    const w = { t: 'fence', h: 1, pts: [[1200, 600], [1260, 600], [1260, 620], [1230, 620]] };
    let len = 0, solids = 0;
    for (const i of [4, 5]) {
      const r = buildWorks([w], { i, j: 2, tileSize: T, y: 0.15 });
      expect(r.count).toBe(1);
      for (let k = 0; k < r.solids.length; k += 6) {
        const [x1, z1, x2, z2, y0, y1] = r.solids.slice(k, k + 6);
        expect(Math.min(x1, x2)).toBeGreaterThanOrEqual(i * T - 1e-3);
        expect(Math.max(x1, x2)).toBeLessThanOrEqual((i + 1) * T + 1e-3);
        expect(y1 - y0).toBeCloseTo(1);
        len += Math.hypot(x2 - x1, z2 - z1) / 2;
        solids++;
      }
      const g = r.geometry;
      let top = 0;
      for (let k = 0; k < g.position.length; k += 3) top = Math.max(top, g.position[k + 1]);
      expect(top).toBeCloseTo(0.15 + 1.05, 4);
    }
    expect(len).toBeCloseTo(110, 3);
    expect(solids).toBe(2 * 5);
    expect(buildWorks([w], { i: 3, j: 2, tileSize: T, y: 0.15 })).toBe(null);
  });

  it('are green at the ponds and low and cream white either side of the Aviary', () => {
    const aviary = FENCES.filter((f) => f.col);
    expect(aviary.length).toBe(2);
    for (const f of aviary) {
      expect(f.h).toBeLessThan(1.0);
      // either side of the fountain of the bosquet
      expect(Math.min(...f.pts.map((p) => Math.abs(p[0] - 52.6)))).toBeGreaterThan(10);
    }
    expect(FENCES.filter((f) => !f.col).every((f) => f.h === 1.0)).toBe(true);
    // the colour of the plan is the colour of the lattice
    const paint = (col) => {
      const r = buildWorks([{ t: 'fence', h: 1, pts: [[1200, 600], [1210, 600]], ...(col ? { col } : {}) }], { i: 4, j: 2, tileSize: T, y: 0.15 });
      return Array.from(r.geometry.color.slice(0, 3));
    };
    const green = paint(null), cream = paint([0.74, 0.69, 0.56]);
    expect(green[1]).toBeGreaterThan(green[0] * 2);
    expect(cream[0]).toBeCloseTo(0.74, 5);
    expect(cream[2]).toBeCloseTo(0.56, 5);
    expect(gardenPlan().works.filter((w) => w.t === 'fence' && w.col).length).toBe(2);
  });
});

describe('the seasons of the fountains', () => {
  it('run from May to mid-October, stand dry for a few days either side, boarded through the winter with the statues', () => {
    expect(fountainSeason(196)).toEqual({ water: true, boarded: false });
    expect(fountainSeason(121).water).toBe(true);
    expect(fountainSeason(288.9).water).toBe(true);
    expect(fountainSeason(292)).toEqual({ water: false, boarded: false });
    expect(fountainSeason(115)).toEqual({ water: false, boarded: false });
    expect(fountainSeason(20)).toEqual({ water: false, boarded: true });
    expect(fountainSeason(350)).toEqual({ water: false, boarded: true });
    for (let d = 1; d <= 365; d++) {
      const s = fountainSeason(d);
      expect(s.boarded).toBe(winterOf({ dayOfYear: d }));
      expect(s.water && s.boarded).toBe(false);
    }
  });
});

describe('the trellis walls of the baked garden', () => {
  it('stop a walker on both faces', () => {
    const hedges = Float32Array.from([1000, -500, 1010, -500, 2.65, 0.9, HEDGE_STYLE.TRELLIS, 0.3, 1000, -520, 1010, -520, 1.2, 0.8, HEDGE_STYLE.CLIPPED, 0.1]);
    const s = trellisSolids(hedges, 1000, -750);
    expect(s.length).toBe(12);
    for (let k = 0; k < 12; k += 6) {
      const [x1, z1, x2, z2, y0, y1] = s.slice(k, k + 6);
      expect(y0).toBe(0);
      expect(y1).toBeCloseTo(2.65);
      // a segment blocks from the side of (-dz, dx): that side is away from the wall's middle (z = 250)
      const nz = x2 - x1;
      expect(Math.sign(nz)).toBe(Math.sign((z1 + z2) / 2 - 250));
      expect(Math.abs((z1 + z2) / 2 - 250)).toBeCloseTo(0.37);
    }
  });

  it('all 91 statues stand clear of the lattice, a free lane in front, and are seen from along their alley', async () => {
    const chunks = {};
    for (const ck of ['0_0', '1_0']) chunks[ck] = await decodeVwz(readFileSync(`${ROOT}public/data/spb/chunks/${ck}.vwz`));
    // the anchors as the statue models publish them
    const anchors = STATUES.map((s) => {
      const [X, Z] = toWorld(frame, s[0], s[1]);
      const yl = (s[4] * Math.PI) / 180, fx = Math.sin(yl), fz = Math.cos(yl);
      const wx = fx * frame.cos + fz * frame.sin, wz = -fx * frame.sin + fz * frame.cos;
      const size = s[2] === 'b' ? 0.66 : s[2] === 'g' ? 1.3 : 1.1;
      return { x: X, z: Z, yaw: Math.atan2(wx, -wz), w: size, d: size, f: [wx, wz] };
    });
    expect(anchors.length).toBe(91);
    const keepOut = keepOutOf(anchors);
    const walls = [];
    for (let i = 3; i <= 4; i++) for (let j = 1; j <= 3; j++) {
      const tile = chunks[`${Math.floor(i / 4)}_${Math.floor(j / 4)}`].tiles[`${i}_${j}`];
      const r = classifyTile(tile, { i, j, tileSize: T, curbHeight: 0.15, rules: { ...rules, keepOut }, synth: 0 });
      for (let o = 0; o < r.hedges.length; o += HEDGE_STRIDE) {
        if (r.hedges[o + 6] === HEDGE_STYLE.TRELLIS) walls.push([r.hedges[o], r.hedges[o + 1], r.hedges[o + 2], r.hedges[o + 3]]);
      }
    }
    expect(walls.length).toBeGreaterThan(700);
    expect(walls.length).toBeLessThan(1300); // the wave before cut the walls into 1823 pieces
    const hw = TRELLIS_WIDTH / 2;
    let local = walls;
    const dist = (x, z) => {
      let best = Infinity;
      for (const p of local) {
        const dx = p[2] - p[0], dz = p[3] - p[1];
        const L = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L));
        best = Math.min(best, Math.hypot(x - p[0] - t * dx, z - p[1] - t * dz));
      }
      return best;
    };
    const free = (ax, az, bx, bz) => {
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
      for (let k = 0; k <= n; k++) if (dist(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) < hw - 0.05) return false;
      return true;
    };
    let alongSeen = 0, alongAll = 0;
    anchors.forEach((a, num) => {
      // only the walls round this statue matter
      local = walls.filter((p) => Math.min(Math.hypot(p[0] - a.x, p[1] - a.z), Math.hypot(p[2] - a.x, p[3] - a.z)) < 30);
      // the pedestal does not touch a wall
      expect(dist(a.x, a.z), `statue ${num} touches the trellis`).toBeGreaterThan(hw + a.w / 2);
      // nothing stands in front of it for 2 m
      const fx = a.f[0], fz = a.f[1];
      expect(free(a.x + fx * (a.d / 2), a.z + fz * (a.d / 2), a.x + fx * 2, a.z + fz * 2), `a wall in front of statue ${num}`).toBe(true);
      // from along the lane: 3 and 6 m either way, in the middle of a 3 m lane in front
      const rx = -fz, rz = fx;
      for (const s of [-6, -3, 3, 6]) {
        const px = a.x + fx * 1.5 + rx * s, pz = a.z + fz * 1.5 + rz * s;
        if (dist(px, pz) < hw || !free(px, pz, a.x + fx * 1.5, a.z + fz * 1.5)) continue; // not a point of its lane
        alongAll++;
        if (free(px, pz, a.x + fx * (a.d / 2 - 0.05), a.z + fz * (a.d / 2 - 0.05))) alongSeen++;
      }
    });
    expect(alongAll).toBeGreaterThan(250);
    expect(alongSeen / alongAll).toBeGreaterThan(0.97);
  }, 120000);
});
