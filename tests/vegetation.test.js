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
import { classifyTile, INSTANCE_STRIDE, INST, TREE_FLAG, HEDGE_STRIDE, LAWN, KEEP_STRIDE, routeRoundNiches, setBackLine } from '../src/world/vegetation/classify.js';
import { cityGardens, keepOutOf } from '../src/world/vegetation/gardens.js';
import { tuftGeometry, ringInstances } from '../src/world/vegetation/grass.js';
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
    expect(lawnColor(172)).toEqual([0x4c, 0x7a, 0x34]);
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
    // the park is a lawn for the grass field
    expect(r.lawns.some((l) => l.k === LAWN.ROUGH)).toBe(true);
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

  it('trellis walls make a niche behind every statue, open to the alley, keeping the alley width', () => {
    // a wall along y = 150 (tile 4_2, in the Summer Garden), the alley north of it (y > 150); statues stand on
    // the alley side 0.3 m, 0.9 m and 3 m from the wall's centre line, looking north at the alley
    const wall = { k: 'hedge', pl: cm([10, 150, 90, 150]) };
    const at = (x, d, w = 1.1) => [4 * 250 + x, 2 * 250 + 150 + d, 0, 1, w, w];
    const keepOut = [...at(25, 0.3), ...at(50, 0.9, 0.66), ...at(75, 3)];
    expect(keepOut.length).toBe(3 * KEEP_STRIDE);
    const opts = { ...base, i: 4, j: 2, rules: { ...rules, keepOut } };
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
    // nothing moved towards the alley, and the niches are about 2 m wide and set back behind the statues
    let maxN = -Infinity;
    for (const p of pieces) maxN = Math.max(maxN, -p[1] - 500, -p[3] - 500);
    expect(maxN).toBeLessThanOrEqual(150 + 1e-6);
    const back = pieces.filter((p) => Math.abs(p[1] - p[3]) < 1e-4 && -p[1] - 500 < 149.95);
    expect(back.length).toBe(2); // two niches; the statue 3 m away needs none
    for (const p of back) expect(Math.abs(p[2] - p[0])).toBeGreaterThan(2.6); // centre lines: 1.8-2.2 m clear + the wall
    // the far statue and the rest of the wall are untouched: the wall still spans the tile stretch
    let minX = Infinity, maxX = -Infinity;
    for (const p of pieces) {
      minX = Math.min(minX, p[0], p[2]);
      maxX = Math.max(maxX, p[0], p[2]);
    }
    expect(minX).toBeCloseTo(1010);
    expect(maxX).toBeCloseTo(1090);
    // a clipped hedge elsewhere keeps its line: niches are for the trellis only
    const plain = classifyTile({ barriers: [wall] }, { ...base, rules: { ...rules, keepOut: [...at(25, 0.3)].map((v, k) => (k < 2 ? v - 1000 : v)) } });
    expect(plain.hedges.length / HEDGE_STRIDE).toBe(7);
  });

  it('routes a line round a niche: cut where it starts or ends inside, untouched where it does not reach', () => {
    const N = { c: [0, 0], f: [0, 1], r: [1, 0], a: 1.4, b: 1.2, front: 1.2 };
    // a wall through the statue's back
    const [l] = routeRoundNiches([[-5, -0.5], [5, -0.5]], [N]);
    expect(l[0]).toEqual([-5, -0.5]);
    expect(l[l.length - 1]).toEqual([5, -0.5]);
    expect(Math.min(...l.map((p) => p[1]))).toBeCloseTo(-1.2);
    expect(Math.max(...l.map((p) => p[1]))).toBeCloseTo(-0.5);
    for (const p of l) expect(Math.abs(p[0]) >= 1.37 || p[1] <= -1.17).toBe(true);
    // a wall that ends behind the statue stops at the niche
    const [e] = routeRoundNiches([[-5, -0.5], [0, -0.5]], [N]);
    expect(e.length).toBe(2);
    expect(e[1][0]).toBeCloseTo(-1.38, 1);
    // a wall that starts there begins at the niche's edge
    const [s] = routeRoundNiches([[0, -0.5], [5, -0.5]], [N]);
    expect(s[0][0]).toBeCloseTo(1.38, 1);
    // all inside: gone; far away: as it was
    expect(routeRoundNiches([[-0.5, -0.5], [0.5, -0.5]], [N]).length).toBe(0);
    expect(routeRoundNiches([[-5, -3], [5, -3]], [N])).toEqual([[[-5, -3], [5, -3]]]);
  });

  it('sets the trellis back behind the statues: one run behind a row, splayed returns, seen from the lane', () => {
    // a wall along y = 150 (tile 4_2, Summer Garden), the alley to the north; the mapped line wraps a box round
    // each statue (as the OSM lines do), leaving the busts recessed behind the face; a pair 10 m apart and a
    // single bust 30 m further, all looking north at the alley
    const box = (x) => [x - 0.8, 150, x - 0.8, 149, x + 0.8, 149, x + 0.8, 150];
    const wall = { k: 'hedge', pl: cm([10, 150, ...box(30), ...box(40), ...box(70), 90, 150]) };
    const at = (x) => [4 * 250 + x, 2 * 250 + 149.6, 0, 1, 0.66, 0.66];
    const opts = { ...base, i: 4, j: 2, rules: { ...rules, keepOut: [...at(30), ...at(40), ...at(70)] } };
    const r = classifyTile({ barriers: [wall] }, opts);
    const pieces = [];
    for (let o = 0; o < r.hedges.length; o += HEDGE_STRIDE) pieces.push(Array.from(r.hedges.subarray(o, o + HEDGE_STRIDE)));
    // tile coordinates (x east, y north) of the pieces' ends
    const segs = pieces.map((p) => [p[0] - 1000, -p[1] - 500, p[2] - 1000, -p[3] - 500, p[5] / 2]);
    const face = (x, y) => {
      let best = Infinity;
      for (const [x0, y0, x1, y1, hw] of segs) {
        const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L));
        best = Math.min(best, Math.hypot(x - x0 - t * dx, y - y0 - t * dy) - hw);
      }
      return best;
    };
    // the pedestals stand clear of the lattice with air behind
    for (const x of [30, 40, 70]) for (const sx of [-0.33, 0.33]) for (const sy of [-0.33, 0.33]) expect(face(x + sx, 149.6 + sy)).toBeGreaterThan(0.25);
    // nothing moved towards the alley, and the wall still spans its stretch
    expect(Math.max(...segs.flatMap((s) => [s[1], s[3]]))).toBeLessThanOrEqual(150 + 1e-4);
    expect(Math.min(...segs.flatMap((s) => [s[0], s[2]]))).toBeCloseTo(10, 3);
    expect(Math.max(...segs.flatMap((s) => [s[0], s[2]]))).toBeCloseTo(90, 3);
    // the pair shares one straight set-back: between them the wall's face is behind the pedestals' backs
    const across = (x) => segs.filter(([x0, , x1]) => Math.min(x0, x1) <= x && Math.max(x0, x1) >= x);
    for (const x of [31.5, 35, 38.5]) {
      const c = across(x);
      expect(c.length).toBe(1);
      const [x0, y0, x1, y1, hw] = c[0];
      const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1e-9);
      expect(y + hw).toBeLessThanOrEqual(149.6 - 0.33 - 0.29);
    }
    // the single bust: splayed returns at about 45 degrees, no wall across x = 70 in front of the bust
    const splay = segs.filter(([x0, y0, x1, y1]) => Math.abs(x0 - 70) < 4 && Math.abs(Math.abs(x1 - x0) - Math.abs(y1 - y0)) < 0.05 * Math.hypot(x1 - x0, y1 - y0));
    expect(splay.length).toBeGreaterThanOrEqual(2);
    // every bust reads from along the lane: no lattice between its front and points 3 and 6 m along, 1.5 m out
    const blocked = (ax, ay, bx, by) => {
      for (let k = 0; k <= 60; k++) {
        const t = k / 60;
        if (face(ax + (bx - ax) * t, ay + (by - ay) * t) < 0) return true;
      }
      return false;
    };
    for (const x of [30, 40, 70]) for (const s of [-6, -3, 3, 6]) expect(blocked(x + s, 151.5, x, 149.6 + 0.23)).toBe(false);
    // the mapped boxes alone (no statues) hid them from the lane
    const bare = classifyTile({ barriers: [wall] }, { ...base, i: 4, j: 2, rules });
    segs.length = 0;
    for (let o = 0; o < bare.hedges.length; o += HEDGE_STRIDE) {
      const p = bare.hedges.subarray(o, o + HEDGE_STRIDE);
      segs.push([p[0] - 1000, -p[1] - 500, p[2] - 1000, -p[3] - 500, p[5] / 2]);
    }
    expect(blocked(70 + 3, 151.5, 70, 149.6 + 0.23)).toBe(true);
  });

  it('a set-back moves only the wall band, straight back onto the profile', () => {
    const R = { o: [0, 0], t: [1, 0], n: [0, 1], u0: -1, u1: 1, vb: -1, vlim: 1.2 };
    const l = setBackLine([[-5, 0], [5, 0]], R);
    expect(l).toEqual([[-5, 0], [-2, 0], [-1, -1], [1, -1], [2, 0], [5, 0]].map(([x, y]) => [expect.closeTo(x, 9), expect.closeTo(y, 9)]));
    // a wall across the alley, beyond the band, and one behind the profile stay where they are
    for (const y of [3, -2]) {
      const k = setBackLine([[-5, y], [5, y]], R);
      expect(k[0]).toEqual([-5, y]);
      expect(k[k.length - 1]).toEqual([5, y]);
      for (const p of k) expect(p[1]).toBeCloseTo(y, 9);
    }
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
