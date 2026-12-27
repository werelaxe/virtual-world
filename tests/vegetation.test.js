import { describe, it, expect } from 'vitest';
import {
  SPECIES,
  SP,
  CONTEXT,
  FAMILY,
  speciesWeights,
  pickSpecies,
  foliage,
  summerColor,
  lawnColor,
  leafLitter,
  bedFlowers,
  seasonOf,
} from '../src/world/vegetation/species.js';
import { buildTreeGeometry, FAMILY_SHAPE, envelope } from '../src/world/vegetation/treegeom.js';
import { classifyTile, INSTANCE_STRIDE, INST, TREE_FLAG, HEDGE_STRIDE, LAWN, KEEP_STRIDE, statueZones, clearZone, cutOpening } from '../src/world/vegetation/classify.js';
import { cityGardens, keepOutOf } from '../src/world/vegetation/gardens.js';
import { tuftGeometry, ringInstances } from '../src/world/vegetation/grass.js';
import { paintLitter } from '../src/world/vegetation/litter.js';
import { hedgeBox, basketModel } from '../src/world/vegetation/hedges.js';
import { Rng } from '../src/core/rng.js';

const cm = (pts) => pts.map((v) => Math.round(v * 100));
const rect = (x0, y0, x1, y1) => [cm([x0, y0, x1, y0, x1, y1, x0, y1])];

describe('species', () => {
  it('street rows are mostly limes, Soviet districts mix poplar and birch', () => {
    const count = (ctx) => {
      const w = speciesWeights(ctx, false);
      const r = new Rng(7);
      const n = new Array(SPECIES.length).fill(0);
      for (let i = 0; i < 4000; i++) n[pickSpecies(w, r.next())]++;
      return n.map((v) => v / 4000);
    };
    const street = count(CONTEXT.STREET);
    expect(street[SP.lime]).toBeGreaterThan(0.6);
    const soviet = count(CONTEXT.SOVIET);
    expect(soviet[SP.poplar] + soviet[SP.birch]).toBeGreaterThan(0.3);
    expect(soviet[SP.lime]).toBeLessThan(0.3);
    // needle-leaved trees never become broad-leaved species
    const needle = speciesWeights(CONTEXT.GARDEN, true);
    for (let i = 0; i < SPECIES.length; i++) if (needle[i] > 0) expect(SPECIES[i].family).toBe(FAMILY.CONIFER);
  });

  it('a named garden overrides the mix of broad-leaved trees', () => {
    const w = speciesWeights(CONTEXT.GARDEN, false, { oak: 1 });
    expect(pickSpecies(w, 0.5)).toBe(SP.oak);
    expect(pickSpecies(new Float64Array(SPECIES.length), 0.3)).toBe(SP.lime); // nothing: lime
  });

  it('follows the calendar of street.md §11.6: bare in winter, leaves in May, colour in October', () => {
    const lime = SP.lime;
    expect(foliage(lime, 20).fallen).toBe(1);
    expect(foliage(lime, 172)).toMatchObject({ fallen: 0, grow: 1, turned: 0 });
    const may = foliage(lime, 140);
    expect(may.fallen).toBeLessThan(0.2);
    expect(may.grow).toBeLessThan(0.8); // young leaves are small
    // mid-May (lime leaf-out ~15 May): a light green haze, not bare twigs
    expect(foliage(lime, 135).fallen).toBeLessThan(0.1);
    expect(foliage(lime, 135).grow).toBeGreaterThan(0.45);
    expect(foliage(lime, 118).fallen).toBe(1); // still bare in April
    const oct = foliage(lime, 275);
    expect(oct.turned).toBeGreaterThan(0.6);
    expect(oct.fallen).toBeGreaterThan(0).toBeLessThan(0.5);
    expect(foliage(lime, 310).fallen).toBe(1);
    // maples turn earlier than oaks keep theirs
    expect(foliage(SP.maple, 270).turned).toBeGreaterThan(foliage(SP.oak, 270).turned);
    // evergreens never lose their needles; larch does
    for (const d of [1, 100, 200, 300, 365]) expect(foliage(SP.spruce, d).fallen).toBe(0);
    expect(foliage(SP.larch, 20).fallen).toBe(1);
    // lilac flowers in late May and June
    expect(foliage(SP.lilac, 152).flower).toBeGreaterThan(0.5);
    expect(foliage(SP.lilac, 200).flower).toBe(0);
  });

  it('greens go from fresh yellow-green in May to deep green in July', () => {
    const may = summerColor(SP.lime, 140);
    const july = summerColor(SP.lime, 190);
    const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    expect(lum(may)).toBeGreaterThan(lum(july));
    expect(may[0] / may[1]).toBeGreaterThan(july[0] / july[1]); // yellower
    for (const c of [may, july]) for (const v of c) expect(v).toBeGreaterThanOrEqual(0) && expect(v).toBeLessThanOrEqual(255);
  });

  it('lawns, leaves and beds through the year', () => {
    expect(lawnColor(172)).toEqual([0x6a, 0x84, 0x46]);
    expect(lawnColor(20)).toEqual([0x6b, 0x6a, 0x45]);
    expect(leafLitter(172)).toBe(0);
    expect(leafLitter(290)).toBeGreaterThan(0.9);
    expect(leafLitter(20)).toBe(0);
    expect(bedFlowers(200).annuals).toBe(1);
    expect(bedFlowers(20).annuals).toBe(0);
    expect(bedFlowers(130).tulips).toBe(1);
    expect(seasonOf(20)).toBe('winter');
    expect(seasonOf(135)).toBe('spring');
    expect(seasonOf(172)).toBe('summer');
    expect(seasonOf(280)).toBe('autumn');
  });
});

describe('tree models', () => {
  it('dense conifers are full from the side, within the budget; the plain ones stay as they were', () => {
    for (const lod of [0, 1]) {
      const plain = buildTreeGeometry(3, lod, 3), full = buildTreeGeometry(3, lod, 3, true);
      expect(full.triangles).toBeGreaterThan(plain.triangles);
      expect(full.triangles).toBeLessThan(lod ? 260 : 2200);
      expect(full.bounds[1]).toBeGreaterThan(-0.08);
      for (const k of [0, 2, 3, 5]) expect(Math.abs(full.bounds[k])).toBeLessThan(FAMILY_SHAPE[3].radius * 1.6);
      const p = plain.attributes.position, q = full.attributes.position;
      for (let i = 0; i < p.length - 24; i++) expect(q[i]).toBe(p[i]); // all but the tuft at the top, which comes last
    }
  });

  for (let f = 0; f < 5; f++) {
    for (const lod of [0, 1]) {
      it(`family ${f} LOD ${lod}: sane mesh`, () => {
        const g = buildTreeGeometry(f, lod, 3);
        const a = g.attributes;
        const n = a.position.length / 3;
        expect(n).toBe(g.vertices);
        for (const [k, size] of [['normal', 3], ['uv', 2], ['aBranch', 4], ['aInfo', 4], ['aRadial', 3]]) expect(a[k].length).toBe(n * size);
        for (const k in a) for (const v of a[k]) expect(Number.isFinite(v)).toBe(true);
        for (const i of g.index) expect(i).toBeLessThan(n);
        // budgets: the full model is a real tree, the cheap one is cheap
        if (lod === 0) expect(g.triangles).toBeGreaterThan(500) && expect(g.triangles).toBeLessThan(2200);
        else expect(g.triangles).toBeLessThan(260);
        // the model stands on the origin, one unit high, inside its crown envelope (with the leaf cards' margin)
        const R = FAMILY_SHAPE[f].radius;
        expect(g.bounds[1]).toBeGreaterThan(-0.08);
        expect(g.bounds[4]).toBeLessThan(1.15);
        for (const k of [0, 2]) expect(Math.abs(g.bounds[k])).toBeLessThan(R * 1.6);
        for (const k of [3, 5]) expect(Math.abs(g.bounds[k])).toBeLessThan(R * 1.6);
        // normals are unit vectors
        for (let i = 0; i < a.normal.length; i += 3) expect(Math.hypot(a.normal[i], a.normal[i + 1], a.normal[i + 2])).toBeCloseTo(1, 3);
        // there are leaf cards and there is bark
        let cards = 0;
        for (let i = 0; i < a.aInfo.length; i += 4) if (a.aInfo[i] > 0.5) cards++;
        expect(cards).toBeGreaterThan(0);
        expect(cards).toBeLessThan(n);
      });
    }
  }

  it('is deterministic and varies with the seed', () => {
    const a = buildTreeGeometry(0, 0, 3);
    const b = buildTreeGeometry(0, 0, 3);
    const c = buildTreeGeometry(0, 0, 4);
    expect(Array.from(a.attributes.position)).toEqual(Array.from(b.attributes.position));
    expect(a.attributes.position.length === c.attributes.position.length && a.attributes.position.every((v, i) => v === c.attributes.position[i])).toBe(false);
  });

  it('crown envelopes are zero outside the crown and widest inside it', () => {
    for (let f = 0; f < 5; f++) {
      const s = FAMILY_SHAPE[f];
      expect(envelope(f, s.base - 0.01)).toBe(0);
      expect(envelope(f, 1.01)).toBe(0);
      let max = 0;
      for (let y = 0; y <= 1; y += 0.01) max = Math.max(max, envelope(f, y));
      expect(max).toBeCloseTo(s.radius, 1);
    }
  });
});

describe('classifyTile', () => {
  const rules = cityGardens('spb');
  const base = { i: 0, j: 0, tileSize: 250, curbHeight: 0.15, rules: { gardens: [], boulevards: [], clippedRows: [] }, parade: [] };

  it('turns every tree prop into a tree, garden trees get garden species', () => {
    const props = [];
    for (let k = 0; k < 40; k++) props.push({ k: 'tree', x: (20 + (k % 8) * 10) * 100, y: (20 + Math.floor(k / 8) * 10) * 100, h: 15, cr: 4 });
    const tile = { areas: [{ k: 'park', p: rect(0, 0, 120, 120) }], props };
    const r = classifyTile(tile, base);
    expect(r.trees.length).toBe(40 * INSTANCE_STRIDE);
    expect(r.stats.contexts[CONTEXT.GARDEN]).toBe(40);
    for (let o = 0; o < r.trees.length; o += INSTANCE_STRIDE) {
      expect(r.trees[o + INST.H]).toBe(15);
      expect(r.trees[o + INST.Y]).toBeCloseTo(0.15);
      expect(r.trees[o + INST.CR]).toBeGreaterThan(0.5);
      expect(r.trees[o + INST.TRUNK]).toBeGreaterThan(0.05);
      const sp = r.trees[o + INST.SPECIES];
      expect(SPECIES[sp].family).not.toBe(FAMILY.SHRUB);
    }
    // world coordinates: x east, z = -north
    expect(r.trees[INST.X]).toBeCloseTo(20);
    expect(r.trees[INST.Z]).toBeCloseTo(-20);
    // the park is a lawn for the grass field, a small one mown like every square of the centre
    expect(r.lawns.some((l) => l.k === LAWN.MOWN)).toBe(true);
  });

  it('is deterministic', () => {
    const tile = { props: [{ k: 'tree', x: 5000, y: 5000, h: 12 }, { k: 'tree', x: 9000, y: 5000, h: 12 }] };
    const a = classifyTile(tile, base);
    const b = classifyTile(tile, base);
    expect(Array.from(a.trees)).toEqual(Array.from(b.trees));
  });

  it('plants tier E verges in Soviet districts and nothing on historic streets', () => {
    const blocks = [];
    for (let k = 0; k < 6; k++) {
      const x = 20 + k * 35;
      blocks.push({ p: rect(x, 140, x + 25, 152), ar: 'khrushchev', h: 15 }, { p: rect(x, 98, x + 25, 110), ar: 'khrushchev', h: 15 });
    }
    const way = { k: 'residential', w: 10, pl: cm([0, 125, 249, 125]) };
    const soviet = classifyTile({ buildings: blocks, ways: [way] }, base);
    expect(soviet.stats.verge).toBeGreaterThan(20);
    for (let o = 0; o < soviet.trees.length; o += INSTANCE_STRIDE) {
      expect(soviet.trees[o + INST.FLAGS] & TREE_FLAG.SYNTH).toBeTruthy();
      // on the verge: clear of the carriageway and of the buildings
      const n = -soviet.trees[o + INST.Z];
      expect(Math.abs(n - 125)).toBeGreaterThan(5);
      expect(Math.abs(n - 125)).toBeLessThan(13);
    }
    const historic = blocks.map((b) => ({ ...b, ar: 'eclectic' }));
    expect(classifyTile({ buildings: historic, ways: [way] }, base).stats.verge).toBe(0);
    expect(classifyTile({ buildings: blocks, ways: [way] }, { ...base, synth: 0 }).stats.verge).toBe(0);
  });

  it('hedges become pieces of at most 12 m, garden hedges take the garden style', () => {
    const tile = { barriers: [{ k: 'hedge', pl: cm([10, 10, 40, 10]), h: 1.5 }] };
    const r = classifyTile(tile, base);
    expect(r.hedges.length / HEDGE_STRIDE).toBe(3);
    expect(r.hedges[4]).toBe(1.5);
    // a hedge in the Summer Garden (planar ~1100, 650) is a tall trellis wall
    const sg = classifyTile({ barriers: [{ k: 'hedge', pl: cm([50, 150, 60, 150]) }] }, { ...base, i: 4, j: 2, rules });
    expect(sg.hedges[6]).toBe(1); // HEDGE_STYLE.TRELLIS
    expect(sg.hedges[4]).toBeGreaterThan(2.5);
  });

  it('trellis walls make room for every statue: a shallow splayed niche, the pedestal clear, the alley width kept', () => {
    // a wall along y = 150 (tile 4_2, in the Summer Garden), the alley north of it (y > 150); statues stand on
    // the alley side 0.3 m, 0.9 m and 3 m from the wall's centre line, looking north at the alley
    const wall = { k: 'hedge', pl: cm([10, 150, 90, 150]) };
    const at = (x, d, w = 1.1) => [4 * 250 + x, 2 * 250 + 150 + d, 0, 1, w, w];
    const keepOut = [...at(25, 0.3), ...at(50, 0.9, 0.66), ...at(75, 3)];
    expect(keepOut.length).toBe(3 * KEEP_STRIDE);
    const opts = { ...base, i: 4, j: 2, rules: { ...rules, keepOut, works: null, openings: null } };
    const r = classifyTile({ barriers: [wall] }, opts);
    const pieces = [];
    for (let o = 0; o < r.hedges.length; o += HEDGE_STRIDE) pieces.push(Array.from(r.hedges.subarray(o, o + HEDGE_STRIDE)));
    expect(pieces.every((p) => p[6] === 1)).toBe(true);
    // distance from a point (world x, z) to the nearest wall face
    const face = (x, z) => {
      let best = Infinity;
      for (const p of pieces) {
        const dx = p[2] - p[0], dz = p[3] - p[1];
        const L = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L));
        best = Math.min(best, Math.hypot(x - p[0] - t * dx, z - p[1] - t * dz) - p[5] / 2);
      }
      return best;
    };
    // every pedestal corner clears the lattice
    for (const [x, d, w] of [[25, 0.3, 1.1], [50, 0.9, 0.66], [75, 3, 1.1]]) {
      for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) {
        expect(face(1000 + x + sx * w, -(500 + 150 + d + sy * w))).toBeGreaterThan(0.15);
      }
    }
    // nothing moved towards the alley; two niches (the statue 3 m away needs none), each with a back about 3 m
    // long on the centre line and splayed returns
    let maxN = -Infinity;
    for (const p of pieces) maxN = Math.max(maxN, -p[1] - 500, -p[3] - 500);
    expect(maxN).toBeLessThanOrEqual(150 + 1e-6);
    const back = pieces.filter((p) => Math.abs(p[1] - p[3]) < 1e-4 && -p[1] - 500 < 149.95);
    expect(back.length).toBe(2);
    for (const p of back) expect(Math.abs(p[2] - p[0])).toBeGreaterThan(2.6);
    const splay = pieces.filter((p) => Math.abs(p[1] - p[3]) > 0.05 && Math.abs(p[2] - p[0]) > 0.05);
    expect(splay.length).toBe(4);
    for (const p of splay) expect(Math.abs(p[2] - p[0]) / Math.abs(p[3] - p[1])).toBeCloseTo(1.5, 3);
    // the statues read from along the lane: a free line from 3, 6 and 9 m along it, 1.5 m out from the wall
    const blocked = (ax, az, bx, bz) => {
      for (let k = 0; k <= 80; k++) {
        const t = k / 80;
        if (face(ax + (bx - ax) * t, az + (bz - az) * t) < 0) return true;
      }
      return false;
    };
    for (const [x, d, w] of [[25, 0.3, 1.1], [50, 0.9, 0.66]]) {
      for (const s of [-9, -6, -3, 3, 6, 9]) expect(blocked(1000 + x + s, -(650 + 1.5), 1000 + x + Math.sign(s) * (w / 2 - 0.1), -(650 + d))).toBe(false);
    }
    // the rest of the wall is untouched: it still spans its stretch
    let minX = Infinity, maxX = -Infinity;
    for (const p of pieces) {
      minX = Math.min(minX, p[0], p[2]);
      maxX = Math.max(maxX, p[0], p[2]);
    }
    expect(minX).toBeCloseTo(1010);
    expect(maxX).toBeCloseTo(1090);
    // a clipped hedge elsewhere keeps its line: the niches are for the trellis only
    const plain = classifyTile({ barriers: [wall] }, { ...base, rules: { ...rules, keepOut: [...at(25, 0.3)].map((v, k) => (k < 2 ? v - 1000 : v)) } });
    expect(plain.hedges.length / HEDGE_STRIDE).toBe(7);
  });

  it('clears a statue zone: round the back, a mapped box flattened, side and opposite walls left alone', () => {
    // a statue looking along +y, pedestal 1 x 1, wall half width 0.45; the lines below are given round it
    const [Z0] = statueZones([100, 100, 0, 1, 1, 1], 0, 0, 250, 0.45);
    const Z = { ...Z0, c: [0, 0], T: 0 };
    expect(Z.a).toBeCloseTo(1.4);
    expect(Z.b).toBeCloseTo(1.2);
    const inside = (p) => p[1] > -Z.b + 1e-6 && p[1] < Z.F - 1e-6 && Math.abs(p[0]) < Z.a + Z.s * (p[1] + Z.b) - 1e-6;
    // a wall through the statue's back goes round it
    const [l] = clearZone([[-8, -0.5], [8, -0.5]], Z);
    expect(l[0]).toEqual([-8, -0.5]);
    expect(l[l.length - 1]).toEqual([8, -0.5]);
    expect(l.length).toBe(6);
    expect(Math.min(...l.map((p) => p[1]))).toBeCloseTo(-Z.b);
    for (const p of l) expect(inside(p)).toBe(false);
    // a mapped box round the statue (walls 0.9 either side, the back 1.6 behind): its side walls give way to the
    // splay, its back stays
    const box = [[-8, 0.6], [-0.9, 0.6], [-0.9, -1.6], [0.9, -1.6], [0.9, 0.6], [8, 0.6]];
    const [k] = clearZone(box, Z);
    expect(k[0]).toEqual([-8, 0.6]);
    expect(k[k.length - 1]).toEqual([8, 0.6]);
    for (let i = 0; i + 1 < k.length; i++) for (let t = 0.05; t < 1; t += 0.1) expect(inside([k[i][0] + (k[i + 1][0] - k[i][0]) * t, k[i][1] + (k[i + 1][1] - k[i][1]) * t])).toBe(false);
    expect(k.some((p) => Math.abs(p[1] + 1.6) < 1e-9)).toBe(true);
    // a wall that ends behind the statue stops at the zone; one that starts there begins at its edge
    const [e] = clearZone([[-8, -0.5], [0, -0.5]], Z);
    expect(e.length).toBe(2);
    expect(e[1][0]).toBeCloseTo(-(Z.a + Z.s * (Z.b - 0.5)));
    const [s] = clearZone([[0, -0.5], [8, -0.5]], Z);
    expect(s[0][0]).toBeCloseTo(Z.a + Z.s * (Z.b - 0.5));
    // all inside: gone; behind the zone, across the lane and beside the statue running forwards: as they were
    expect(clearZone([[-0.5, -0.5], [0.5, -0.5]], Z).length).toBe(0);
    for (const ln of [[[-8, -3], [8, -3]], [[-8, 1.9], [8, 1.9]], [[1.5, -3], [1.5, 6]]]) expect(clearZone(ln, Z)).toEqual([ln]);
    // a closed line that starts inside the zone is still one line round the back
    const ring = [[0, -0.5], [8, -0.5], [8, -6], [-8, -6], [-8, -0.5], [0, -0.5]];
    const rr = clearZone(ring, Z);
    expect(rr.length).toBe(1);
    for (const p of rr[0]) expect(inside(p)).toBe(false);
    expect(rr[0].length).toBeGreaterThanOrEqual(8);
  });

  it('a niche on the edge of two tiles is made by both halves of the wall, meeting at one point', () => {
    // the wall runs north along x = 100 of tile 4_2 and on into tile 4_3; the statue stands 0.4 m east of it,
    // 0.3 m south of the edge, looking east
    const keep = [1000 + 100.4, 750 - 0.3, 1, 0, 1, 1];
    const [Za] = statueZones(keep, 1000, 500, 250, 0.45);
    const [Zb] = statueZones(keep, 1000, 750, 250, 0.45);
    const a = clearZone([[100, 200], [100, 250]], Za);
    const b = clearZone([[100, 0], [100, 50]], Zb);
    expect(a.length).toBe(1);
    expect(b.length).toBe(1);
    const endA = a[0][a[0].length - 1], startB = b[0][0];
    expect(endA[0]).toBeCloseTo(startB[0], 6);
    expect(endA[1] - 250).toBeCloseTo(startB[1], 6);
    // the meeting point is on the back of the niche, behind the statue
    expect(endA[0]).toBeLessThan(100.4 - 0.5 - 0.25 - 0.45 + 1e-6);
    expect(a[0].length + b[0].length).toBeGreaterThanOrEqual(6);
  });

  it('the plan cuts its openings out of the trellis', () => {
    const cut = cutOpening([[0, 0], [10, 0], [10, 10]], [4, -3, 4, 3, 1]);
    // the box lies on the axis x = 4 from y = -3 to 3, 1 m either side: the wall loses x 3..5
    expect(cut).toEqual([[[0, 0], [3, 0]], [[5, 0], [10, 0], [10, 10]]]);
    expect(cutOpening([[0, 5], [10, 5]], [4, -3, 4, 3, 1])).toEqual([[[0, 5], [10, 5]]]);
    expect(cutOpening([[3.5, 0], [4.5, 0]], [4, -3, 4, 3, 1])).toEqual([]);
  });

  it('the keep-outs come from the statue anchors of the landmark system', () => {
    const k = keepOutOf([{ x: 10, z: -20, yaw: Math.PI / 2, w: 1.1, d: 0.9 }, { x: NaN, z: 0 }]);
    expect(k.length).toBe(KEEP_STRIDE);
    expect(k[0]).toBe(10);
    expect(k[1]).toBe(20);
    expect(k[2]).toBeCloseTo(1); // looking east
    expect(k[3]).toBeCloseTo(0);
    expect(k.slice(4)).toEqual([1.1, 0.9]);
  });

  it('hangs baskets on the lamps of the parade streets only', () => {
    const lamps = [
      { k: 'lamp', t: 'street', x: 5000, y: 10300, d: 90 },
      { k: 'lamp', t: 'street', x: 5000, y: 20000, d: 90 },
      { k: 'lamp', t: 'park', x: 6000, y: 10300 },
      { k: 'lamp', m: 'wall', x: 7000, y: 10300 },
    ];
    const parade = [[4, 0, 100, 250, 100]];
    const r = classifyTile({ props: lamps }, { ...base, parade });
    expect(r.baskets.length / 6).toBe(1);
    expect(r.baskets[0]).toBeCloseTo(50);
    expect([1, 2]).toContain(r.baskets[3]);
  });

  it('buildings standing on a lawn are holes in it', () => {
    const tile = { areas: [{ k: 'grass', p: rect(0, 0, 100, 100) }], buildings: [{ p: rect(40, 40, 60, 60), h: 8 }, { p: rect(150, 150, 170, 170), h: 8 }] };
    const r = classifyTile(tile, base);
    expect(r.lawns[0].k).toBe(LAWN.MOWN);
    expect(r.holes.length).toBe(1);
  });
});

describe('leaf litter', () => {
  it('lies under the crowns, not between them, and none under firs', () => {
    const tree = (x, z, species, r) => {
      const t = new Array(INSTANCE_STRIDE).fill(0);
      t[INST.X] = x;
      t[INST.Z] = z;
      t[INST.H] = 14;
      t[INST.CR] = r;
      t[INST.SPECIES] = SPECIES.findIndex((s) => s.id === species);
      return t;
    };
    const trees = Float32Array.from([...tree(20, 20, 'lime', 4), ...tree(60, 20, 'oak', 5), ...tree(20, 60, 'spruce', 4)]);
    const out = new Uint8Array(100 * 100 * 2).fill(9);
    paintLitter(out, 100, 0, 0, 100, [{ trees }]);
    const at = (x, z) => [out[(z * 100 + x) * 2], out[(z * 100 + x) * 2 + 1]];
    expect(at(20, 20)[0]).toBeGreaterThan(150);
    expect(at(20, 20)[1]).toBe(0); // golden
    expect(at(60, 20)[1]).toBeGreaterThan(200); // brown
    expect(at(40, 20)[0]).toBe(0);
    expect(at(20, 60)[0]).toBe(0);
  });
});

describe('grass, hedges and baskets geometry', () => {
  it('a tuft has blades of three triangles, canonical height at most 1', () => {
    const t = tuftGeometry(7, 0.1, 1);
    expect(t.triangles).toBe(21);
    for (let i = 1; i < t.position.length; i += 3) expect(t.position[i]).toBeLessThanOrEqual(1);
    for (const v of t.position) expect(Number.isFinite(v)).toBe(true);
    for (const i of t.index) expect(i).toBeLessThan(t.position.length / 3);
  });

  it('ring instances cover the wrap square on a jittered grid', () => {
    const r = ringInstances(10, 0.5, 3);
    expect(r.length / 4).toBe(400);
    for (let i = 0; i < r.length; i += 4) {
      expect(r[i]).toBeGreaterThanOrEqual(0);
      expect(r[i]).toBeLessThan(10);
      expect(r[i + 1]).toBeGreaterThanOrEqual(0);
      expect(r[i + 1]).toBeLessThan(10);
      expect(r[i + 2]).toBeGreaterThanOrEqual(0);
      expect(r[i + 2]).toBeLessThan(1);
    }
  });

  it('hedge box and basket model are closed, indexed meshes', () => {
    const b = hedgeBox(10, 4, 2);
    expect(b.triangles).toBe((10 * 4 * 2 + 10 * 2 + 2 * 4 * 2) * 2);
    for (const i of b.index) expect(i).toBeLessThan(b.position.length / 3);
    const m = basketModel();
    expect(m.triangles).toBeGreaterThan(100);
    expect(m.info.length / 4).toBe(m.position.length / 3);
    // every basket hangs from a bracket (part 2) on rods (part 3) that reach from the arm down to the bowl's rim
    const parts = new Set();
    let armY = -Infinity;
    let rodLow = Infinity;
    for (let v = 0; v < m.info.length / 4; v++) {
      const part = m.info[v * 4 + 1];
      parts.add(part);
      if (part === 2) armY = Math.max(armY, m.position[v * 3 + 1]);
      if (part === 3) rodLow = Math.min(rodLow, m.position[v * 3 + 1]);
    }
    expect([...parts].sort()).toEqual([0, 1, 2, 3]);
    expect(armY).toBeGreaterThan(0.4);
    expect(rodLow).toBeLessThan(0.05);
    for (const x of m.position) expect(Number.isFinite(x)).toBe(true);
  });
});
