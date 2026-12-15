import { describe, it, expect } from 'vitest';
import { buildRoof, ROOF_STRIDE, PARTY } from '../src/world/geom/roofs.js';
import { straightSkeleton, skeletonArea } from '../src/world/geom/skeleton.js';
import { clipTrianglesByLevels } from '../src/world/geom/clip.js';
import { polygonArea, signedArea, triangulate, pointInRings, cleanRing, ringSides } from '../src/world/geom/poly.js';

const S = ROOF_STRIDE;
const SHAPES = ['flat', 'gabled', 'hipped', 'half-hipped', 'pyramidal', 'dome', 'onion', 'cone', 'round', 'skillion', 'mansard', 'gambrel', 'saltbox'];

/* Awkward footprints, metres, outer ring counter-clockwise, holes clockwise. */
const rect = [[0, 0, 12, 0, 12, 8, 0, 8]];
const square = [[0, 0, 9, 0, 9, 9, 0, 9]];
const lShape = [[0, 0, 20, 0, 20, 8, 8, 8, 8, 18, 0, 18]];
const uShape = [[0, 0, 24, 0, 24, 16, 17, 16, 17, 7, 7, 7, 7, 16, 0, 16]];
const tShape = [[0, 0, 30, 0, 30, 7, 19, 7, 19, 20, 11, 20, 11, 7, 0, 7]];
const courtyard = [
  [0, 0, 30, 0, 30, 24, 0, 24],
  [8, 8, 8, 16, 22, 16, 22, 8],
];
const twoYards = [
  [0, 0, 40, 0, 40, 20, 0, 20],
  [5, 5, 5, 15, 15, 15, 15, 5],
  [24, 6, 24, 14, 34, 14, 34, 6],
];
const skew = [[0, 0, 14, 2, 17, 11, 9, 16, -2, 9]];
const sliver = [[0, 0, 30, 0, 30.4, 1.2, 0.2, 1.1]];
const octagon = [circle(8, 6, 0)];
const round24 = [circle(24, 5, 0.1)];
const notched = [[0, 0, 10, 0, 10, 4, 10.3, 4, 10.3, 4.4, 10, 4.4, 10, 9, 0, 9]];
const collinear = [[0, 0, 6, 0, 12, 0, 12, 7, 6, 7, 0, 7]];

function circle(n, r, phase) {
  const out = [];
  for (let k = 0; k < n; k++) out.push(20 + r * Math.cos((2 * Math.PI * k) / n + phase), 20 + r * Math.sin((2 * Math.PI * k) / n + phase));
  return out;
}

const FOOTPRINTS = { rect, square, lShape, uShape, tShape, courtyard, twoYards, skew, sliver, octagon, round24, notched, collinear };

/** Number of unmatched directed edges of roof + walls above the eaves + the footprint as a bottom face. */
function openEdges(res, rings) {
  const key = (x, y, h) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(h * 1e4)}`;
  const edges = new Map();
  const add = (a, b) => {
    if (a === b) return;
    const k = `${a}|${b}`;
    const r = `${b}|${a}`;
    const have = edges.get(r) || 0;
    if (have > 0) {
      if (have === 1) edges.delete(r);
      else edges.set(r, have - 1);
    } else edges.set(k, (edges.get(k) || 0) + 1);
  };
  for (const soup of [res.roof, res.wall]) {
    for (let i = 0; i < soup.length; i += 3 * S) {
      const a = key(soup[i], soup[i + 1], soup[i + 2]);
      const b = key(soup[i + S], soup[i + S + 1], soup[i + S + 2]);
      const c = key(soup[i + 2 * S], soup[i + 2 * S + 1], soup[i + 2 * S + 2]);
      if (a === b || b === c || a === c) continue;
      add(a, b);
      add(b, c);
      add(c, a);
    }
  }
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      add(key(ring[2 * k1], ring[2 * k1 + 1], 0), key(ring[2 * k], ring[2 * k + 1], 0));
    }
  }
  return edges.size;
}

/** Signed volume of the closed surface roof + walls + bottom (divergence theorem): positive when outward. */
function volume(res, rings) {
  let v = 0;
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    v += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  };
  for (const soup of [res.roof, res.wall]) {
    for (let i = 0; i < soup.length; i += 3 * S) {
      tri(soup[i], soup[i + 1], soup[i + 2], soup[i + S], soup[i + S + 1], soup[i + S + 2], soup[i + 2 * S], soup[i + 2 * S + 1], soup[i + 2 * S + 2]);
    }
  }
  const { verts, tris } = triangulate(rings);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 2;
    const b = tris[i + 2] * 2; // reversed: the bottom faces down
    const c = tris[i + 1] * 2;
    tri(verts[a], verts[a + 1], 0, verts[b], verts[b + 1], 0, verts[c], verts[c + 1], 0);
  }
  return v;
}

function stats(res) {
  let degenerate = 0;
  let down = 0;
  let minH = Infinity;
  let maxH = -Infinity;
  let planArea = 0;
  const soup = res.roof;
  for (let i = 0; i < soup.length; i += 3 * S) {
    const ux = soup[i + S] - soup[i];
    const uy = soup[i + S + 1] - soup[i + 1];
    const uz = soup[i + S + 2] - soup[i + 2];
    const vx = soup[i + 2 * S] - soup[i];
    const vy = soup[i + 2 * S + 1] - soup[i + 1];
    const vz = soup[i + 2 * S + 2] - soup[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const a = Math.hypot(nx, ny, nz) / 2;
    if (a < 1e-7) degenerate++;
    else if (nz < -1e-6 * a) down++;
    planArea += nz / 2;
    for (let k = 0; k < 3; k++) {
      const h = soup[i + k * S + 2];
      minH = Math.min(minH, h);
      maxH = Math.max(maxH, h);
    }
  }
  return { degenerate, down, minH, maxH, planArea, triangles: soup.length / (3 * S) };
}

describe('buildRoof', () => {
  for (const shape of SHAPES) {
    for (const name of Object.keys(FOOTPRINTS)) {
      it(`${shape} on ${name}: closed, outward, inside the height range`, () => {
        const rings = FOOTPRINTS[name];
        const rh = 3;
        const res = buildRoof(rings, { shape, rh });
        const st = stats(res);
        expect(st.triangles).toBeGreaterThan(0);
        expect(Number.isFinite(st.minH) && Number.isFinite(st.maxH)).toBe(true);
        expect(st.minH).toBeGreaterThanOrEqual(-1e-6);
        expect(st.maxH).toBeLessThanOrEqual(rh + 1e-6);
        expect(st.degenerate).toBe(0);
        // closed: every edge of the roof, the walls above the eaves and the footprint is shared by two faces
        expect(openEdges(res, rings)).toBe(0);
        // outward: the enclosed volume is positive (zero for a flat roof) and no more than the full prism
        const area = polygonArea(rings);
        const vol = volume(res, rings);
        if (res.built === 'flat') expect(Math.abs(vol)).toBeLessThan(1e-6);
        else {
          expect(vol).toBeGreaterThan(0);
          expect(vol).toBeLessThanOrEqual(area * rh * (shape === 'onion' ? 1.8 : 1.0001));
        }
        // roofs without overhang cover the footprint exactly once, seen from above
        if (shape !== 'onion') {
          expect(st.down).toBe(0);
          expect(st.planArea).toBeCloseTo(area, 3);
        }
      });
    }
  }

  it('reaches the full roof height on a simple hipped and gabled roof', () => {
    for (const shape of ['hipped', 'gabled', 'pyramidal', 'dome', 'mansard']) {
      const res = buildRoof(rect, { shape, rh: 2.5 });
      expect(stats(res).maxH).toBeCloseTo(2.5, 6);
      expect(res.top).toBe(2.5);
    }
  });

  it('a gabled rectangle has two gable ends on the short sides', () => {
    const res = buildRoof(rect, { shape: 'gabled', rh: 3 });
    expect(res.built).toBe('skeleton');
    const edges = new Set();
    for (let i = 0; i < res.wall.length; i += S) edges.add(res.wall[i + 3]);
    expect([...edges].sort()).toEqual([1, 3]); // edges 1 and 3 are the 8 m sides
    // the ridge runs along the long axis at mid depth
    let ridge = 0;
    for (let i = 0; i < res.roof.length; i += S) if (Math.abs(res.roof[i + 2] - 3) < 1e-9) ridge = Math.max(ridge, Math.abs(res.roof[i + 1] - 4));
    expect(ridge).toBeLessThan(1e-9);
  });

  it('a hipped roof has no walls above the eaves', () => {
    expect(buildRoof(lShape, { shape: 'hipped', rh: 3 }).wall.length).toBe(0);
    expect(buildRoof(courtyard, { shape: 'hipped', rh: 3 }).wall.length).toBe(0);
  });

  it('does not hip the roof towards a party wall', () => {
    // a row house between two neighbours: the short sides are party walls
    const flags = [[0, PARTY, 0, PARTY]];
    const res = buildRoof(rect, { shape: 'hipped', rh: 3, flags });
    expect(res.built).toBe('skeleton');
    const edges = new Set();
    for (let i = 0; i < res.wall.length; i += S) edges.add(res.wall[i + 3]);
    expect([...edges].sort()).toEqual([1, 3]);
    expect(openEdges(res, rect)).toBe(0);
    // without the rule it is an ordinary hipped roof
    expect(buildRoof(rect, { shape: 'hipped', rh: 3, flags, partyGables: false }).wall.length).toBe(0);
  });

  it('a skillion falls in the given direction', () => {
    const res = buildRoof(rect, { shape: 'skillion', rh: 2, rd: 90 }); // slope faces east: high in the west
    for (let i = 0; i < res.roof.length; i += S) {
      const x = res.roof[i];
      expect(res.roof[i + 2]).toBeCloseTo((2 * (12 - x)) / 12, 6);
    }
    expect(res.built).toBe('plane');
  });

  it('falls back to something closed on a degenerate footprint', () => {
    const bowtieish = [[0, 0, 10, 0, 10, 0.02, 0, 0.02]];
    const res = buildRoof(bowtieish, { shape: 'hipped', rh: 3 });
    expect(openEdges(res, bowtieish)).toBe(0);
    const flat = buildRoof(rect, { shape: 'hipped', rh: 0 });
    expect(flat.built).toBe('flat');
    expect(flat.top).toBe(0);
  });

  it('coarse detail makes fewer triangles on curved roofs and stays closed', () => {
    for (const shape of ['dome', 'onion', 'round']) {
      const fine = buildRoof(octagon, { shape, rh: 4, detail: 1 });
      const coarse = buildRoof(octagon, { shape, rh: 4, detail: 0 });
      expect(coarse.roof.length).toBeLessThan(fine.roof.length);
      expect(openEdges(coarse, octagon)).toBe(0);
    }
  });
});

describe('straightSkeleton', () => {
  it('covers the polygon with one face per edge', () => {
    for (const name of Object.keys(FOOTPRINTS)) {
      const rings = FOOTPRINTS[name];
      const sk = straightSkeleton(rings);
      expect(sk, name).not.toBeNull();
      expect(sk.caps.length, name).toBe(0);
      expect(skeletonArea(sk)).toBeCloseTo(polygonArea(rings), 4);
    }
  });

  it('puts the ridge of a rectangle at half its depth', () => {
    const sk = straightSkeleton(rect);
    expect(sk.tmax).toBeCloseTo(4, 9);
    const sq = straightSkeleton(square);
    expect(sq.tmax).toBeCloseTo(4.5, 9);
  });

  it('supports edges that do not move (gables)', () => {
    const sk = straightSkeleton(rect, [[1, 0, 1, 0]]);
    expect(sk).not.toBeNull();
    expect(sk.tmax).toBeCloseTo(4, 9);
    expect(skeletonArea(sk)).toBeCloseTo(96, 6);
  });
});

describe('clipTrianglesByLevels', () => {
  it('keeps area and winding and puts every vertex on one side of each level', () => {
    const soup = [0, 0, 0, 10, 0, 10, 0, 10, 5];
    const out = clipTrianglesByLevels(soup, 3, 2, [2, 4, 6, 8]);
    let area = 0;
    for (let i = 0; i < out.length; i += 9) {
      const a = ((out[i + 3] - out[i]) * (out[i + 7] - out[i + 1]) - (out[i + 6] - out[i]) * (out[i + 4] - out[i + 1])) / 2;
      expect(a).toBeGreaterThan(0);
      area += a;
      const vs = [out[i + 2], out[i + 5], out[i + 8]];
      for (const level of [2, 4, 6, 8]) {
        expect(vs.every((v) => v <= level + 1e-9) || vs.every((v) => v >= level - 1e-9)).toBe(true);
      }
    }
    expect(area).toBeCloseTo(50, 9);
    expect(clipTrianglesByLevels(soup, 3, 2, [])).toBe(soup);
  });
});

describe('poly helpers', () => {
  it('signedArea, polygonArea, pointInRings', () => {
    expect(signedArea(rect[0])).toBe(96);
    expect(polygonArea(courtyard)).toBe(30 * 24 - 14 * 8);
    expect(pointInRings(4, 4, courtyard)).toBe(true);
    expect(pointInRings(15, 12, courtyard)).toBe(false); // in the courtyard
    expect(pointInRings(31, 12, courtyard)).toBe(false);
  });

  it('triangulate keeps the area and makes counter-clockwise triangles', () => {
    const { verts, tris } = triangulate(twoYards);
    let area = 0;
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i] * 2;
      const b = tris[i + 1] * 2;
      const c = tris[i + 2] * 2;
      const t = ((verts[b] - verts[a]) * (verts[c + 1] - verts[a + 1]) - (verts[b + 1] - verts[a + 1]) * (verts[c] - verts[a])) / 2;
      expect(t).toBeGreaterThanOrEqual(0);
      area += t;
    }
    expect(area).toBeCloseTo(polygonArea(twoYards), 9);
  });

  it('cleanRing drops duplicate vertices and keeps per-edge data in step', () => {
    const r = cleanRing([0, 0, 5, 0, 5, 0, 5, 5, 0, 5, 0, 0], [1, 2, 3, 4, 5, 6], 1e-6);
    expect(r.ring).toEqual([0, 0, 5, 0, 5, 5, 0, 5]);
    expect(r.perEdge).toEqual([1, 3, 4, 5]);
    expect(cleanRing([0, 0, 1, 0, 1, 0], null, 1e-6)).toBeNull();
  });

  it('ringSides merges edges that turn gently', () => {
    expect(ringSides(collinear[0], 15).length).toBe(4);
    expect(ringSides(round24[0], 20).length).toBe(1);
    expect(ringSides(round24[0], 10).length).toBe(24);
  });
});
