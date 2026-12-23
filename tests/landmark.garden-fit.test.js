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
import { classifyTile, LAWN, HEDGE_STRIDE, HEDGE_STYLE, TRELLIS_WIDTH, INSTANCE_STRIDE, INST } from '../src/world/vegetation/classify.js';
import { cityGardens, keepOutOf } from '../src/world/vegetation/gardens.js';
import { SPECIES, FAMILY } from '../src/world/vegetation/species.js';
import { gravelEdges } from '../src/world/vegetation/ground.js';
import { buildWorks, KIND, WATER, NEREID_BASE, FOUNTAINS as FOUNTAIN_KINDS } from '../src/world/vegetation/treillage.js';
import { fountainSeason, trellisSolids } from '../src/world/vegetation/gardenworks.js';
import { wallLeaves } from '../src/world/vegetation/leafwall.js';
import { GARDEN_FRAME, FOUNTAINS, BERCEAUX, CABINETS, GATES, PORTALS, BOOTHS, FENCES, POND_KERB, gardenPlan } from '../src/cities/spb/landmarks/summer-garden/plan.js';
import { STATUES, winterOf } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { meta as gardenMeta } from '../src/cities/spb/landmarks/summer-garden.js';
import * as nereid from '../src/cities/spb/landmarks/summer-garden-nereid.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { buildTerrain } from '../src/world/geom/terrain.js';
import { MAT } from '../src/world/roads/surfaces.js';
import { placeTile } from '../src/world/props/place.js';
import { MODEL } from '../src/world/props/models.js';
import { benchByHedge } from '../src/world/vegetation/benches.js';

const ROOT = new URL('../', import.meta.url).pathname;
const T = 250;
const frame = frameOf(GARDEN_FRAME);
const rules = cityGardens('spb');
const ring = rules.gardens.find((g) => g.id === 'summer-garden').ring;
const inRing = (e, n) => inPolygon(ring, e, n);
function inPolygon(ring, e, n) {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > n !== ring[j + 1] > n && e < ring[i] + ((n - ring[i + 1]) / (ring[j + 1] - ring[i + 1])) * (ring[j] - ring[i])) c = !c;
  }
  return c;
}
/** Inside the mapped outline of the Karpiev pond (planar). */
const inPond = (e, n) => {
  let c = false;
  const R = POND_KERB.ring;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    if (R[i][1] > n !== R[j][1] > n && e < R[i][0] + ((n - R[i][1]) / (R[j][1] - R[i][1])) * (R[j][0] - R[i][0])) c = !c;
  }
  return c;
};

/** Triangles, height span and widest reach from the axis of a built landmark level. */
function measure(res) {
  const [x0, lo, z0, x1, hi, z1] = res.bounds;
  let bad = 0;
  for (const a of Object.values(res.main)) if (a instanceof Float32Array) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++;
  return { tris: res.tris, lo, hi, reach: Math.max(-x0, -z0, x1, z1), bad };
}

describe('the Nereid of the Cross promenade', () => {
  const build = async (lod, day) => measure(await buildLandmark({ city: 'spb', id: nereid.meta.id, module: nereid, sidecar: null, lod, quality: 'high', dayOfYear: day }));
  it('stands on the pedestal of its fountain inside the basin, within the budget of a landmark', async () => {
    const f = FOUNTAINS.find((x) => x.id === 'nereid');
    const [x, z] = toWorld(frame, f.x, f.z);
    expect(Math.hypot(nereid.meta.at.e - x, -nereid.meta.at.n - z)).toBeLessThan(0.02);
    const near = await build('near', 200), mid = await build('mid', 200), far = await build('far', 200);
    for (const m of [near, mid, far]) expect(m.bad).toBe(0);
    expect(near.lo).toBeCloseTo(NEREID_BASE, 1); // it rests on the cushion of the pedestal, neither sunk nor afloat
    expect(near.hi).toBeGreaterThan(NEREID_BASE + 1.8);
    expect(near.hi).toBeLessThan(NEREID_BASE + 2.2);
    expect(near.reach).toBeLessThan(FOUNTAIN_KINDS.nereid.r ?? f.r);
    expect(near.tris).toBeLessThan(300000);
    expect(mid.tris).toBeLessThan(near.tris * 0.2);
    expect(far.tris).toBeLessThan(2500);
  });
  it('is shut in its case of planks in winter, on the same days as the statues', async () => {
    expect(nereid.meta.seasons).toEqual([112, 297]);
    const summer = await build('near', 200), winter = await build('near', 20);
    expect(winter.tris).toBeLessThan(summer.tris / 4);
    expect(winter.hi).toBeGreaterThan(summer.hi); // the lid is over her head
  });
});

describe('the ground of the garden', () => {
  // the map draws the lawns of the School alley a hand apart from their paths: that crack is no strip of asphalt
  const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1].map((v) => Math.round(v * 100));
  const build = (gap, lod) => {
    const tile = {
      i: 0, j: 0, land: [[rc(0, 0, 250, 250)]], roads: [], water: [], bridges: [], ways: [], rails: [], props: [],
      areas: [{ k: 'grass', p: [rc(0, 0, 100, 250)] }, { k: 'footway', s: 'gravel', p: [rc(100 + gap, 0, 250, 250)] }],
    };
    const { land } = buildTerrain(tile, { lod, i: 0, j: 0, tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 });
    const g = land.attributes || land, at = {};
    const p = g.position.array || g.position, m = g.aGround.array || g.aGround, ix = land.index.array || land.index;
    for (let k = 0; k < ix.length; k += 3) {
      const [A, B, C] = [ix[k] * 3, ix[k + 1] * 3, ix[k + 2] * 3];
      const s = Math.abs((p[B] - p[A]) * (p[C + 2] - p[A + 2]) - (p[C] - p[A]) * (p[B + 2] - p[A + 2])) / 2;
      const mat = m[ix[k] * 4 + 2];
      at[mat] = (at[mat] || 0) + s;
    }
    return at;
  };
  it('is reddish gravel inside the fences and nowhere else', () => {
    const { gravel } = rules;
    expect(gravel.ring.length).toBe(4);
    const edges = gravelEdges(gravel.ring);
    const inside = (e, n) => edges.every((v) => v.x * e + v.y * n + v.z >= 0);
    for (const f of [...FOUNTAINS, ...STATUES.map((s) => ({ x: s[0], z: s[1] })), { x: 111, z: -508 }]) {
      const [x, z] = toWorld(frame, f.x, f.z);
      expect(inside(x, -z)).toBe(true);
    }
    // the Field of Mars, the Mikhailovsky garden, the other bank of the Fontanka
    for (const [e, n] of [[894, 520], [965, 60], [1300, 600]]) expect(inside(e, n)).toBe(false);
    expect(gravelEdges(null).some((v) => v.x * 1000 + v.y * 600 + v.z >= 0)).toBe(false);
  });

  it('has trodden lawn, not asphalt, in the crack between a lawn and its path', () => {
    for (const lod of ['near', 'mid']) {
      const paved = (o) => (o[MAT.YARD] || 0) + (o[MAT.PAVEMENT] || 0);
      const crack = build(0.15, lod);
      expect(paved(crack)).toBe(0);
      expect((crack[MAT.GRASS] || 0) + (crack[MAT.WORN] || 0)).toBeCloseTo(100.15 * 250, 0);
      // a strip one can walk on stays what it was
      expect(paved(build(1.2, lod))).toBeCloseTo(300, 0);
    }
  });
});

describe('a bench by a hedge', () => {
  const wall = [0, 0, 20, 0, 0.45];
  it('turns its back to the leaves and stands clear of them, on its own side', () => {
    for (const [y, fy] of [[0.6, 1], [0.6, -1], [-0.6, 1]]) {
      const b = benchByHedge(wall, 10, y, 0, fy, [2.7]);
      expect(Math.sign(b.y)).toBe(Math.sign(y));
      expect(b.fy).toBe(Math.sign(y));
      expect(Math.abs(b.y)).toBeCloseTo(0.95, 5);
      expect(b.x).toBeCloseTo(10, 5);
    }
    expect(benchByHedge(wall, 10, 1.6, 0, -1, [2.7])).toBe(null);
    expect(benchByHedge([], 10, 0.6, 0, 1, [2.7])).toBe(null);
  });
  it('takes the short one in a narrow pocket and never goes through the wall', () => {
    const pocket = [0, 0, 3.2, 0, 0.45, 0, 0, 0, 3.2, 0.45, 3.2, 0, 3.2, 3.2, 0.45, 0, 3.2, 3.2, 3.2, 0.45];
    const b = benchByHedge(pocket, 1.2, 0.6, 0, 1, [2.7, 2]);
    expect(b.x > 0 && b.x < 3.2 && b.y > 0 && b.y < 3.2).toBe(true);
    expect(b.L).toBe(2);
  });
});

describe('the plan of the Summer Garden', () => {
  it('holds the eight mapped fountains, four berceaux, four cabinets, four gates and the booths, all inside the garden', () => {
    expect(FOUNTAINS.length).toBe(8);
    expect(BERCEAUX.length).toBe(4);
    expect(BERCEAUX.filter((b) => b.closed).length).toBe(3);
    expect(CABINETS.length).toBe(4);
    expect(GATES.length).toBe(4);
    const plan = gardenPlan();
    expect(plan.works.length).toBe(FOUNTAINS.length + BERCEAUX.length + CABINETS.length + GATES.length + PORTALS.length + BOOTHS.length + FENCES.length + 1); // and the kerb of the Karpiev pond
    expect(plan.openings.length).toBe(BERCEAUX.length * 6);
    for (const w of plan.works) {
      if (w.t === 'booth') continue; // the booths stand at the fences, on the edge of the garden
      if (w.t === 'fence' || w.t === 'kerb') continue; // the Karpiev pond lies south of the ring of the trellis rules
      const p = w.c || w.a || w.ends[0];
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
    expect(gardenMeta.replaces).toEqual(BOOTHS.map((b) => b.id)); // the pavilion of the Menagerie pond is a model of its own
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
        // (the kerb of the pond lies at its water, 2.6 m down)
        if (!((y >= 0.15 - 1e-6 && y < 6) || (Math.abs(y - POND_KERB.y) < 0.31 && inPond(x, nn)))) bad++;
        const kind = g.aux[k * 4 + 2];
        // the share of a vault that is grown over travels in the fraction of its kind; gravel is the apron's
        // whole kinds; a vault carries its share of leaves in the fraction
        const whole = kind % 1 === 0 && kind >= KIND.TIMBER && kind <= KIND.SHELL && kind !== KIND.GRAVEL;
        if (!whole && !(kind > KIND.VAULT && kind < KIND.VAULT + 0.5)) bad++;
      }
      expect(bad).toBe(0);
      expect(w.solids.length % 6).toBe(0);
      tris += w.triangles;
      water += w.water.index.length / 3;
    }
    // the whole garden: under a hundredth of a frame's 4M triangles, in one draw call per tile
    expect(tris).toBeLessThan(40000);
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
      expect(Math.hypot(w.water.position[k * 3] - 1100, w.water.position[k * 3 + 2] + 700)).toBeLessThan(5.7 - F.rim + 0.04);
      expect(w.water.position[k * 3 + 1]).toBeLessThan(0.15 + F.h);
    }
    // the rim stops a walker, and the lawn has a hole under the basin
    expect(w.solids.length).toBe(24 * 6);
    // a rock under every side jet and the big one in the middle
    let rock = 0;
    for (let k = 2; k < aux.length; k += 4) if (aux[k] === KIND.TUFA) rock++;
    expect(rock).toBeGreaterThan((F.ring[0] + 1) * 40);
    expect(w.holes.length).toBe(1);
    // without a mapped patch there is no gravel to lay
    expect(w.apron).toBe(null);
  }, 60000);

  it('a basin fills its mapped outline, turns with the garden, and lays gravel on the rest of the patch', () => {
    const plan = gardenPlan();
    const withPatch = FOUNTAINS.filter((q) => q.patch);
    expect(withPatch.map((q) => q.id)).toEqual(['tsaritsyn', 'gerbovy', 'third', 'pyramid', 'crown', 'nereid', 'red']);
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
      expect(close).toBeLessThan(q.r - F.rim / 2);
      expect(far).toBeCloseTo(Math.max(...q.patch.map((p) => Math.hypot(p[0], p[1]))) * 1.04, 1);
      // no grass on the patch
      expect(built.holes.length).toBe(2);
    }
    // the octagon shows a flat side down the main alley, the round bays of the Gerbovy basin lie on the axes, set
    // forward of its corners by a notch; the basin of the Pyramid is square, its sides along the alleys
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
    let bay = 0, corner4 = 0;
    for (const [a, r] of gerb) {
      const off = Math.PI / 4 - rel(a); // angle to the nearest axis
      if (r > rmax - 0.02) {
        expect(off).toBeLessThan((35 * Math.PI) / 180);
        bay++;
      } else {
        expect(r / rmax).toBeCloseTo(FOUNTAIN_KINDS.gerbovy.foil, 2);
        expect(off).toBeGreaterThan((33 * Math.PI) / 180);
        corner4++;
      }
    }
    expect(bay).toBeGreaterThan(corner4);
    const pyr = outline('pyramid');
    const half = FOUNTAINS.find((q) => q.id === 'pyramid').r;
    const far = Math.max(...pyr.map((p) => p[1]));
    expect(far / Math.SQRT2 - half).toBeGreaterThan(0);
    expect(far / Math.SQRT2 - half).toBeLessThan(0.1);
    for (const [a, r] of pyr) if (r > far - 0.02) expect(rel(a)).toBeLessThan(0.02);
    const oct = outline('third');
    const corner = Math.max(...oct.map((p) => p[1]));
    for (const [a, r] of oct) if (r > corner - 0.02) expect(Math.abs(((a - ax + Math.PI * 9) % (Math.PI / 4)) - Math.PI / 8)).toBeLessThan(0.02);
  });

  it('a berceau is a vault over its path: walls to the spring, a round top, a portal with finials', () => {
    const w = buildWorks([{ t: 'berceau', a: [1100, 700], b: [1100, 716], w: 2.4, spring: 2.15, closed: true }], { i: 4, j: 2, tileSize: T, y: 0 });
    const p = w.geometry.position, aux = w.geometry.aux;
    let top = 0, gilt = 0;
    for (let k = 0; k < p.length / 3; k++) {
      if (aux[k * 4 + 2] === KIND.BERCEAU || aux[k * 4 + 2] >= KIND.VAULT) {
        top = Math.max(top, p[k * 3 + 1]);
        expect(Math.abs(p[k * 3] - 1100)).toBeLessThanOrEqual(1.2 + 1e-4);
      }
      if (aux[k * 4 + 2] === KIND.GILT) gilt++;
    }
    expect(top).toBeCloseTo(2.15 + 1.2, 3);
    // a blind gallery has a plain arch to the round room; the open one a portal between two posts with pinnacles
    expect(gilt).toBe(0);
    expect(w.triangles).toBeLessThan(500);
    const o = buildWorks([{ t: 'berceau', a: [1100, 700], b: [1100, 716], w: 2.4, spring: 2.15, closed: false }], { i: 4, j: 2, tileSize: T, y: 0 });
    const sides = new Set();
    for (let k = 0; k < o.geometry.position.length / 3; k++) {
      if (o.geometry.aux[k * 4 + 2] !== KIND.GILT) continue;
      expect(-o.geometry.position[k * 3 + 2]).toBeCloseTo(716, 0);
      expect(o.geometry.position[k * 3 + 1]).toBeGreaterThan(2.9);
      sides.add(Math.sign(o.geometry.position[k * 3] - 1100));
    }
    expect(sides.size).toBe(2);
  });

  it('a portal is an arch over the alley between two bays, clear to walk through', () => {
    for (const p of PORTALS) {
      const [A, E] = p.ends.map((q) => toWorld(frame, q[0], q[1]));
      const L = Math.hypot(E[0] - A[0], E[1] - A[1]);
      expect(L).toBeGreaterThan(5);
      expect(L).toBeLessThan(8.6);
      const t = [(E[0] - A[0]) / L, (E[1] - A[1]) / L], c = [(A[0] + E[0]) / 2, (A[1] + E[1]) / 2];
      const w = gardenPlan().works.find((q) => q.t === 'portal' && Math.hypot(q.ends[0][0] - A[0], q.ends[0][1] + A[1]) < 0.02);
      const tile = { i: Math.floor(c[0] / T), j: Math.floor(-c[1] / T), tileSize: T, y: 0 };
      const g = buildWorks([w], tile);
      expect(g.triangles).toBeLessThan(1400);
      let top = 0, low = 9;
      for (let k = 0; k < g.geometry.position.length / 3; k++) {
        const x = g.geometry.position[k * 3] - c[0], y = g.geometry.position[k * 3 + 1], z = g.geometry.position[k * 3 + 2] - c[1];
        const u = Math.abs(x * t[0] + z * t[1]), d = Math.abs(x * t[1] - z * t[0]);
        top = Math.max(top, y);
        if (u < 1.0) low = Math.min(low, y); // nothing hangs into the arch
        expect(u).toBeLessThan(L / 2 + 0.3);
        expect(d).toBeLessThan(0.35);
      }
      expect(low).toBeGreaterThan(2.6);
      expect(top).toBeGreaterThan(4.2);
      expect(top).toBeLessThan(5.4);
      // the four posts are solid, the arch and the bays are not
      for (let k = 0; k < g.solids.length; k += 6) for (const o of [0, 2]) {
        expect(Math.abs((g.solids[k + o] - c[0]) * t[0] + (g.solids[k + o + 1] - c[1]) * t[1])).toBeGreaterThan(1.15);
      }
      // no statue stands in it
      for (const s of STATUES) {
        const [sx, sz] = toWorld(frame, s[0], s[1]);
        const u = Math.abs((sx - c[0]) * t[0] + (sz - c[1]) * t[1]), d = Math.abs((sx - c[0]) * t[1] - (sz - c[1]) * t[0]);
        if (u < L / 2 + 0.6) expect(d).toBeGreaterThan(0.9);
      }
    }
  }, 60000);

  it('the Pyramid is a square platform with a cascade down each side and a pyramid of jets', () => {
    const w = buildWorks([{ t: 'fountain', kind: 'pyramid', c: [1100, 700], r: 5.2, rot: 0 }], { i: 4, j: 2, tileSize: T, y: 0 });
    const p = w.water.position, aux = w.water.aux;
    const F = FOUNTAIN_KINDS.pyramid;
    // the jets: the tops of the 49 columns, higher towards the middle
    const tops = new Map();
    const falls = [0, 0, 0, 0];
    for (let k = 0; k < aux.length / 4; k++) {
      const x = p[k * 3] - 1100, y = p[k * 3 + 1], z = p[k * 3 + 2] + 700;
      if (aux[k * 4] === WATER.JET) {
        const key = `${Math.round(x / 0.42)}_${Math.round(z / 0.42)}`;
        tops.set(key, Math.max(tops.get(key) || 0, y));
      } else if (aux[k * 4] === WATER.FALL) falls[Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 1) : z > 0 ? 2 : 3]++;
    }
    expect(tops.size).toBe(49);
    const ring = (m) => [...tops].filter(([k]) => Math.max(...k.split('_').map((q) => Math.abs(+q))) === m).map(([, y]) => y);
    for (let m = 1; m <= 3; m++) expect(Math.min(...ring(m - 1))).toBeGreaterThan(Math.max(...ring(m)));
    // the same cascade on all four sides, running down to the water of the basin
    expect(falls[0]).toBeGreaterThan(20);
    for (const n of falls) expect(n).toBe(falls[0]);
    let low = Infinity;
    for (let k = 0; k < aux.length / 4; k++) if (aux[k * 4] === WATER.FALL) low = Math.min(low, p[k * 3 + 1]);
    expect(low).toBeCloseTo(F.h - 0.13, 3);
    // the basin is square: four walls to stop at, each on both faces
    expect(w.solids.length).toBe(8 * 6);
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

  it('are green at the ponds, low and white, of open frames, either side of the yard of the Aviary', () => {
    const aviary = FENCES.filter((f) => f.col);
    expect(aviary.length).toBe(2);
    for (const f of aviary) {
      expect(f.h).toBeLessThan(1.2);
      expect(f.frames).toBe(true);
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

describe('the calendar of the clipped linden walls', () => {
  it('is green in summer, still green in mid-October, yellow when the cases go on, bare in winter', () => {
    for (const day of [150, 196, 258, 274]) expect(wallLeaves(day)).toEqual({ leaves: 1, turned: 0 });
    expect(wallLeaves(288).leaves).toBe(1);
    expect(wallLeaves(288).turned).toBeLessThan(0.35); // the trees over them are golden by then
    expect(wallLeaves(301).leaves).toBeGreaterThan(0.9);
    expect(wallLeaves(301).turned).toBeGreaterThan(0.5);
    for (const day of [1, 20, 80, 115, 330, 365]) expect(wallLeaves(day).leaves).toBe(0);
  });

  it('has no step anywhere in the year', () => {
    let last = wallLeaves(1);
    for (let day = 2; day <= 365; day++) {
      const now = wallLeaves(day);
      expect(now.leaves).toBeGreaterThanOrEqual(0);
      expect(now.leaves).toBeLessThanOrEqual(1);
      expect(Math.abs(now.leaves - last.leaves)).toBeLessThan(0.2);
      if (day > 200) expect(Math.abs(now.turned - last.turned)).toBeLessThan(0.1);
      last = now;
    }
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
      // the statues are cased first (from 24 October), the fountains boarded three weeks later, all open together
      expect(s.boarded).toBe(winterOf({ dayOfYear: d }) && !(d >= 297 && d < 319));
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

  it('the old trees and the mown grass reach the whole garden, to the Fontanka, the Swan Canal and the pond', async () => {
    const land = rules.gardens.filter((g) => g.id === 'summer-garden');
    expect(land.map((g) => g.hedge)).toEqual(['trellis', 'clipped']); // walls round the bosquets, low hedges outside
    const inLand = (e, n) => land.some((g) => inPolygon(g.ring, e, n));
    const chunks = {};
    for (const ck of ['0_0', '1_0']) chunks[ck] = await decodeVwz(readFileSync(`${ROOT}public/data/spb/chunks/${ck}.vwz`));
    const all = [], edge = [];
    let mown = 0, rough = 0, conifers = 0;
    for (let i = 3; i <= 4; i++) for (let j = 1; j <= 3; j++) {
      const tile = chunks[`${Math.floor(i / 4)}_${Math.floor(j / 4)}`].tiles[`${i}_${j}`];
      const veg = classifyTile(tile, { i, j, tileSize: T, curbHeight: 0.15, rules, synth: 0 });
      for (let o = 0; o < veg.trees.length; o += INSTANCE_STRIDE) {
        const e = veg.trees[o + INST.X], n = -veg.trees[o + INST.Z], sp = SPECIES[veg.trees[o + INST.SPECIES]];
        if (!inLand(e, n)) continue;
        if (sp.family === FAMILY.CONIFER) conifers++;
        if (sp.id !== 'lime') continue;
        all.push(veg.trees[o + INST.H]);
        if (!inRing(e, n)) edge.push(veg.trees[o + INST.H]);
      }
      for (const l of veg.lawns) for (const g of l.rings) for (let k = 0; k < g.length; k += 2) {
        if (!inLand(i * T + g[k], j * T + g[k + 1])) continue;
        if (l.k === LAWN.MOWN) mown++;
        else if (l.k !== LAWN.BED) rough++;
      }
    }
    const share = (a, h) => a.filter((v) => v > h).length / a.length;
    // lindens, oaks, maples and elms (landmarks.md §3.16); the map gives no conifer, the data's fillers do
    expect(conifers).toBe(0);
    expect(edge.length).toBeGreaterThan(80);
    expect(share(all, 19)).toBeGreaterThan(0.85);
    expect(share(edge, 19)).toBeGreaterThan(0.8);
    // mown under the trees of the bosquets too (street.md §11.5)
    expect(mown).toBeGreaterThan(900);
    expect(rough).toBe(0);
  }, 60000);

  it('leave every bench in front of them, its back and the feet of its people clear of the leaves', async () => {
    const chunks = {};
    for (const ck of ['0_0', '1_0']) chunks[ck] = await decodeVwz(readFileSync(`${ROOT}public/data/spb/chunks/${ck}.vwz`));
    const walls = [], seats = [], limes = [];
    let sofas = 0;
    for (let i = 3; i <= 4; i++) for (let j = 1; j <= 3; j++) {
      const tile = chunks[`${Math.floor(i / 4)}_${Math.floor(j / 4)}`].tiles[`${i}_${j}`];
      const veg = classifyTile(tile, { i, j, tileSize: T, curbHeight: 0.15, rules, synth: 0 });
      for (let o = 0; o < veg.trees.length; o += INSTANCE_STRIDE) {
        if (SPECIES[veg.trees[o + INST.SPECIES]].id === 'lime' && inRing(veg.trees[o + INST.X], -veg.trees[o + INST.Z])) limes.push(veg.trees[o + INST.H]);
      }
      const H = veg.hedges;
      for (let o = 0; o < H.length; o += HEDGE_STRIDE) if (H[o + 6] === HEDGE_STYLE.TRELLIS) walls.push([H[o], H[o + 1], H[o + 2], H[o + 3]]);
      const placed = placeTile(tile, { i, j, tileSize: T, special: { sofas: rules.gardens.filter((g) => g.sofa).map((g) => g.ring) } });
      const S = placed.seats;
      for (let o = 0; o < S.length; o += 5) if (inRing(i * T + S[o], j * T - S[o + 2])) seats.push([i * T + S[o], -j * T + S[o + 2], S[o + 3], S[o + 4]]);
      for (const m of placed.models) if (m === MODEL.bench_bn6) sofas++;
    }
    // the old lindens over the walls stand 20-26 m tall (street.md §11.4); few are younger
    limes.sort((a, b) => a - b);
    expect(limes.length).toBeGreaterThan(400);
    expect(limes[Math.floor(limes.length * 0.1)]).toBeGreaterThan(19);
    expect(limes[Math.floor(limes.length * 0.9)]).toBeLessThan(27);
    expect(seats.length).toBeGreaterThan(200);
    // those before the green walls are the green sofas of the garden, the rest the white benches of the city
    expect(sofas).toBeGreaterThan(150);
    expect(sofas).toBeLessThan(seats.length);
    const stuck = [];
    for (const [x, z, yaw, L] of seats) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const v of [-0.4, 0.85]) for (const u of [-L / 2, 0, L / 2]) {
        const px = x + c * u + s * v, pz = z - s * u + c * v;
        for (const w of walls) {
          const dx = w[2] - w[0], dz = w[3] - w[1];
          const t = Math.min(1, Math.max(0, ((px - w[0]) * dx + (pz - w[1]) * dz) / (dx * dx + dz * dz || 1e-9)));
          if (Math.hypot(px - w[0] - dx * t, pz - w[1] - dz * t) < TRELLIS_WIDTH / 2 - 0.02) stuck.push([x.toFixed(1), z.toFixed(1), v, u]);
        }
      }
    }
    expect(stuck).toEqual([]);
  }, 60000);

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
