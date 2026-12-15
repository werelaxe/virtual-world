import { describe, it, expect } from 'vitest';
import { MAT, MAT_COUNT, GROUND_MATERIALS, materialName, roadMat, areaMat, wayTier, dominantAngle, angleByte } from '../src/world/roads/surfaces.js';
import { difference, intersection, union, bufferLines, bufferPolygons } from '../src/world/roads/clipping.js';
import { buildTerrain, kerbLines, GROUND_KIND } from '../src/world/geom/terrain.js';
import { buildStreet, DECAL, GAUGE, cumulative, slicePolyline, pointAt, offsetPolyline } from '../src/world/roads/street.js';
import { classify } from '../src/world/geom/grid.js';
import { QueryStore } from '../src/world/query.js';
import { Ground } from '../src/world/ground.js';

/** Rectangle ring in tile centimetres from metres, counter-clockwise. */
const rc = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
const area = (rings) => {
  let a = 0;
  for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return a / 2;
};
const total = (polys) => polys.reduce((s, p) => s + area(p), 0);
const CITY = { tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 };

/**
 * A street 14 m wide running east-west at n = 100..114 with a tram track in it, a side street going north at
 * e = 120..128, a yard lane going south at e = 60..64, a lawn, a footway and a parking area on the north land.
 */
function streetTile() {
  const land = [[rc(0, 0, 60, 100)], [rc(64, 0, 250, 100)], [rc(0, 114, 120, 250)], [rc(128, 114, 250, 250)]];
  const roads = [{ s: 'asphalt', p: [[0, 10000, 6000, 10000, 6000, 0, 6400, 0, 6400, 10000, 25000, 10000, 25000, 11400, 12800, 11400, 12800, 25000, 12000, 25000, 12000, 11400, 0, 11400]] }];
  const areas = [
    { k: 'grass', p: [rc(20, 130, 60, 170)] },
    { k: 'footway', s: 'paving_stones', p: [rc(0, 114, 120, 118)] },
    { k: 'parking', s: 'asphalt', p: [rc(150, 130, 200, 160)] },
  ];
  const ways = [
    { id: 1, k: 'primary', n: 'Main', ln: 4, w: 14, s: 'asphalt', s0: 0, pl: [0, 10700, 12400, 10700, 25000, 10700] },
    { id: 2, k: 'residential', ln: 2, w: 8, s: 'asphalt', s0: 0, pl: [12400, 10700, 12400, 25000] },
    { id: 3, k: 'service', ln: 1, w: 4, s: 'asphalt', s0: 0, pl: [6200, 10700, 6200, 0] },
  ];
  const rails = [{ id: 9, k: 'tram', s0: 0, pl: [0, 10550, 25000, 10550] }];
  const props = [
    { k: 'crossing', x: 9000, y: 10700, d: 90, w: 14, sg: 1 },
    { k: 'signal', x: 8500, y: 9950, d: 90 },
    { k: 'manhole', x: 3000, y: 10300 },
    { k: 'stop', x: 20000, y: 9950, d: 90, t: 'bus', n: 'Stop' },
  ];
  return { i: 0, j: 0, land, roads, water: [], areas, bridges: [], ways, rails, props };
}

describe('surfaces', () => {
  it('maps every material code to a footstep name', () => {
    expect(Object.keys(MAT).length).toBe(MAT_COUNT);
    for (const m of Object.values(MAT)) expect(GROUND_MATERIALS).toContain(materialName(m));
    expect(materialName(MAT.SETT)).toBe('setts');
    expect(materialName(MAT.PLAZA)).toBe('setts');
    expect(materialName(MAT.SLABS)).toBe('slabs');
    expect(materialName(MAT.GRASS)).toBe('grass');
    expect(materialName(MAT.YARD)).toBe('asphalt');
    expect(materialName(MAT.WOOD)).toBe('wood');
    expect(materialName(MAT.GRAVEL)).toBe('gravel');
  });

  it('chooses the material from the data', () => {
    expect(roadMat('asphalt')).toBe(MAT.ASPHALT);
    expect(roadMat('sett')).toBe(MAT.SETT);
    expect(roadMat(undefined)).toBe(MAT.ASPHALT);
    expect(areaMat('grass')).toBe(MAT.GRASS);
    expect(areaMat('footway', 'asphalt')).toBe(MAT.PAVEMENT);
    expect(areaMat('footway', 'paving_stones')).toBe(MAT.PAVERS);
    expect(areaMat('footway', 'paving_stones', true)).toBe(MAT.SLABS);
    expect(areaMat('pedestrian', 'paving_stones')).toBe(MAT.SLABS);
    expect(areaMat('footway', 'gravel')).toBe(MAT.GRAVEL);
    expect(areaMat('parking', 'asphalt')).toBe(MAT.ASPHALT);
    expect(areaMat('steps')).toBe(MAT.STEPS);
  });

  it('tiers the streets as the style bible does', () => {
    expect(wayTier({ k: 'primary', ln: 4 })).toBe('B');
    expect(wayTier({ k: 'primary', ln: 4 }, true)).toBe('A');
    expect(wayTier({ k: 'residential', ln: 2 })).toBe('C');
    expect(wayTier({ k: 'residential', ln: 4 })).toBe('B');
    expect(wayTier({ k: 'service' })).toBe('D');
    expect(wayTier({ k: 'residential', tn: 1 })).toBe('D');
    expect(wayTier({ k: 'footway' })).toBe('P');
  });

  it('finds the lay direction of a polygon', () => {
    expect(dominantAngle([rc(0, 0, 40, 4)])).toBeCloseTo(0, 6);
    expect(dominantAngle([rc(0, 0, 4, 40)])).toBeCloseTo(Math.PI / 2, 6);
    // a strip at 30 degrees
    const c = Math.cos(Math.PI / 6);
    const s = Math.sin(Math.PI / 6);
    const strip = [0, 0, 50 * c, 50 * s, 50 * c - 3 * s, 50 * s + 3 * c, -3 * s, 3 * c];
    expect(dominantAngle([strip])).toBeCloseTo(Math.PI / 6, 6);
    // edges along the tile border are cuts and say nothing
    const sliver = dominantAngle([[0, 0, 25000, 0, 25000, 300, 0, 400]], 25000);
    expect(Math.min(sliver, Math.PI - sliver)).toBeLessThan(0.01);
    expect(angleByte(0)).toBe(0);
    expect(angleByte(Math.PI / 2)).toBe(128);
    expect(angleByte(Math.PI)).toBe(0);
  });
});

describe('clipping', () => {
  const a = [rc(0, 0, 10, 10)];
  const b = [rc(5, 5, 15, 15)];

  it('conserves area: A = (A - B) + (A and B)', () => {
    const d = difference([a], [b]);
    const i = intersection([a], [b]);
    expect(total(i)).toBeCloseTo(25e4, 0);
    expect(total(d) + total(i)).toBeCloseTo(area(a), 0);
    expect(total(union([a, b]))).toBeCloseTo(175e4, 0);
  });

  it('returns outer rings counter-clockwise with their holes clockwise', () => {
    const d = difference([[rc(0, 0, 20, 20)]], [[rc(5, 5, 10, 10)]]);
    expect(d.length).toBe(1);
    expect(d[0].length).toBe(2);
    expect(area([d[0][0]])).toBeGreaterThan(0);
    expect(area([d[0][1]])).toBeLessThan(0);
    expect(total(d)).toBeCloseTo(400e4 - 25e4, 0);
  });

  it('keeps the vertices of a shared boundary, so the pieces of a partition meet without T-junctions', () => {
    // the clip ends in the middle of the subject's edge: both pieces must have a vertex there
    const whole = [[0, 0, 2000, 0, 2000, 1000, 0, 1000]];
    const cut = [[1000, -500, 3000, -500, 3000, 1500, 1000, 1500]];
    const inside = intersection([whole], [cut]);
    const outside = difference([whole], [cut]);
    const has = (polys, x, y) => polys.some((p) => p.some((r) => r.some((v, k) => k % 2 === 0 && v === x && r[k + 1] === y)));
    for (const [x, y] of [[1000, 0], [1000, 1000]]) {
      expect(has(inside, x, y)).toBe(true);
      expect(has(outside, x, y)).toBe(true);
    }
  });

  it('grows lines and polygons', () => {
    const band = bufferLines([[0, 0, 10000, 0]], 500);
    expect(band.length).toBe(1);
    // a 100 m line with 5 m each side and round ends
    expect(total(band) / 1e4).toBeGreaterThan(1000 + 0.95 * Math.PI * 25);
    expect(total(band) / 1e4).toBeLessThan(1000 + 1.01 * Math.PI * 25);
    expect(total(bufferPolygons([a], 100)) / 1e4).toBeCloseTo(144, 1);
    expect(total(bufferPolygons([a], -100)) / 1e4).toBeCloseTo(64, 1);
  });
});

describe('ground materials of a tile', () => {
  const tile = streetTile();
  const special = { parade: [[7, -100, 107, 600, 107]], paradeReach: 9, yardReach: 14 };
  const plain = buildTerrain(tile, { lod: 'near', i: 0, j: 0, ...CITY });
  const terr = buildTerrain(tile, { lod: 'near', i: 0, j: 0, ...CITY, special });

  const flatArea = (t, pred) => {
    const m = t.land;
    const p = m.attributes.position;
    const g = m.attributes.aGround;
    let a = 0;
    for (let i = 0; i < m.index.length; i += 3) {
      const [v0, v1, v2] = [m.index[i], m.index[i + 1], m.index[i + 2]];
      if (!pred(g[v0 * 4], g[v0 * 4 + 2], p[v0 * 3 + 1])) continue;
      a += Math.abs((p[v1 * 3] - p[v0 * 3]) * (p[v2 * 3 + 2] - p[v0 * 3 + 2]) - (p[v2 * 3] - p[v0 * 3]) * (p[v1 * 3 + 2] - p[v0 * 3 + 2])) / 2;
    }
    return a;
  };

  it('covers the land exactly once: pavement zones and areas do not overlap', () => {
    const landArea = tile.land.reduce((s, p) => s + area(p), 0) / 1e4;
    for (const t of [plain, terr]) {
      const drawn = flatArea(t, (kind, mat, y) => (kind === GROUND_KIND.LAND || kind === GROUND_KIND.AREA) && Math.abs(y - 0.15) < 1e-6);
      expect(drawn).toBeCloseTo(landArea, 0);
    }
    expect(plain.road).toBeNull();
    expect(plain.areas).toBeNull();
  });

  it('paves by rule: slabs along the parade street, courtyard ground away from every street', () => {
    const slabs = (t) => flatArea(t, (kind, mat) => mat === MAT.SLABS && kind !== GROUND_KIND.ROAD);
    expect(slabs(plain)).toBe(0);
    // 9 m of pavement on both sides of the street (less the side streets), the footway of pavers included
    expect(slabs(terr)).toBeGreaterThan(2 * 9 * 250 * 0.9);
    expect(slabs(terr)).toBeLessThan(2 * 9 * 250 * 1.1);
    expect(flatArea(plain, (kind, mat) => mat === MAT.PAVERS)).toBeCloseTo(120 * 4, 0);
    expect(flatArea(terr, (kind, mat) => mat === MAT.PAVERS)).toBe(0);
    expect(flatArea(terr, (kind, mat) => mat === MAT.GRASS)).toBeCloseTo(1600, 0);
    expect(flatArea(terr, (kind, mat) => mat === MAT.YARD)).toBeGreaterThan(1000);
    expect(flatArea(terr, (kind, mat) => mat === MAT.PAVEMENT && kind === GROUND_KIND.LAND)).toBeGreaterThan(1000);
  });

  it('gives streets a granite kerb and yard lanes an asphalt apron', () => {
    const g = terr.land.attributes.aGround;
    const p = terr.land.attributes.position;
    let kerb = 0;
    let apron = 0;
    for (let v = 0; v < terr.land.count; v++) {
      const kind = g[v * 4];
      if (kind === GROUND_KIND.KERB) {
        kerb++;
        expect(g[v * 4 + 2]).toBe(MAT.KERB);
        // not beside the yard lane (e = 60..64, n < 95)
        expect(-p[v * 3 + 2] < 95 && p[v * 3] > 59 && p[v * 3] < 65).toBe(false);
      } else if (kind === GROUND_KIND.APRON) {
        apron++;
        expect(p[v * 3]).toBeGreaterThan(59);
        expect(p[v * 3]).toBeLessThan(65);
      }
    }
    expect(kerb).toBeGreaterThan(0);
    expect(apron).toBeGreaterThan(0);
    const lines = kerbLines(tile, CITY);
    const len = (l) => cumulative(l.pts).at(-1);
    const street = lines.filter((l) => !l.yard).reduce((s, l) => s + len(l), 0);
    const yard = lines.filter((l) => l.yard).reduce((s, l) => s + len(l), 0);
    expect(street).toBeGreaterThan(700);
    expect(yard).toBeGreaterThan(150);
    expect(yard).toBeLessThan(210);
    expect(terr.stats.kerb).toBeCloseTo(street, 3);
  });

  it('tells the player what he stands on', () => {
    const store = new QueryStore(CITY.tileSize);
    store.setGround(0, 0, terr.query, true);
    const ground = new Ground(store, CITY);
    const at = (e, n) => ground.surfaceAt(e, -n).material;
    expect(at(100, 107)).toBe('asphalt'); // roadway
    expect(at(40, 150)).toBe('grass'); // lawn
    expect(at(100, 95)).toBe('slabs'); // parade pavement
    expect(at(30, 40)).toBe('asphalt'); // courtyard
    expect(ground.materialAt(170, 145)).toBe('asphalt'); // parking
    expect(GROUND_MATERIALS).toContain(at(100, 116));
    expect(classify(terr.query.matGrid, 4000, 15000)).toBeGreaterThanOrEqual(0);
  });
});

describe('polylines', () => {
  const pl = [0, 0, 10, 0, 10, 10];
  const cum = cumulative(pl);

  it('measures, slices and samples', () => {
    expect(Array.from(cum)).toEqual([0, 10, 20]);
    expect(slicePolyline(pl, cum, 5, 15)).toEqual([5, 0, 10, 0, 10, 5]);
    expect(slicePolyline(pl, cum, 2, 4)).toEqual([2, 0, 4, 0]);
    expect(slicePolyline(pl, cum, 0, 10, 2.5).length).toBe(10);
    expect(slicePolyline(pl, cum, 7, 7.001)).toEqual([]);
    expect(pointAt(pl, cum, 15)).toEqual([10, 5, 0, 1]);
  });

  it('offsets to the left with mitred corners', () => {
    const o = offsetPolyline(pl, 1);
    expect(o[0]).toBeCloseTo(0, 9);
    expect(o[1]).toBeCloseTo(1, 9);
    expect(o[2]).toBeCloseTo(9, 9);
    expect(o[3]).toBeCloseTo(1, 9);
    expect(o[4]).toBeCloseTo(9, 9);
    expect(o[5]).toBeCloseTo(10, 9);
  });
});

describe('buildStreet', () => {
  const tile = streetTile();
  const { mesh, stats } = buildStreet(tile, { i: 0, j: 0, ...CITY });
  const A = mesh.attributes;
  const byType = (type) => {
    const out = [];
    for (let v = 0; v < mesh.count; v++) if (A.aGround[v * 4] === type) out.push(v);
    return out;
  };

  it('returns one consistent mesh whose triangles all face up', () => {
    expect(A.position.length).toBe(mesh.count * 3);
    expect(A.uv.length).toBe(mesh.count * 2);
    expect(A.aGround.length).toBe(mesh.count * 4);
    expect(mesh.index.length).toBe(mesh.triangles * 3);
    const p = A.position;
    for (let i = 0; i < mesh.index.length; i += 3) {
      const [a, b, c] = [mesh.index[i], mesh.index[i + 1], mesh.index[i + 2]];
      expect(c).toBeLessThan(mesh.count);
      // y component of the face normal
      const ny = (p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2]);
      expect(ny).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(stats.levels.reduce((s, n) => s + n, 0)).toBe(mesh.index.length);
  });

  it('lays two rails per tram track at the gauge, flush with the roadway', () => {
    const rails = byType(DECAL.RAIL);
    expect(rails.length).toBeGreaterThan(0);
    const offs = new Set();
    for (const v of rails) {
      expect(A.position[v * 3 + 1]).toBe(0);
      offs.add(Math.round((-A.position[v * 3 + 2] - 105.5) * 1000) / 1000);
    }
    // each rail is a strip 0.1 m wide whose inner face is half a gauge from the axis
    const inner = [...offs].map(Math.abs).sort((a, b) => a - b)[0];
    expect(inner).toBeCloseTo(GAUGE / 2 - 0.042, 3);
    expect(Math.max(...offs)).toBeCloseTo(-Math.min(...offs), 6);
    expect(stats.rails).toBeCloseTo(250, 6);
  });

  it('puts kerb stones on the land and the gutter on the roadway, but not along the yard lane', () => {
    const kerb = byType(DECAL.KERB);
    expect(kerb.length).toBeGreaterThan(0);
    for (const v of kerb) {
      expect(A.position[v * 3 + 1]).toBeCloseTo(0.15, 6);
      const e = A.position[v * 3];
      const n = -A.position[v * 3 + 2];
      expect(n >= 114 - 1e-6 || n <= 100 + 1e-6).toBe(true);
      expect(n < 95 && e > 59 && e < 65).toBe(false);
    }
    for (const v of byType(DECAL.GUTTER)) expect(A.position[v * 3 + 1]).toBe(0);
    expect(stats.kerb).toBeGreaterThan(700);
  });

  it('paints the lanes of the main street, the zebra, the stop line and the centre line of the side street', () => {
    expect(stats.zebras).toBe(1);
    expect(stats.stopLines).toBe(1);
    expect(stats.tactile).toBe(2);
    expect(stats.zigzags).toBe(1);
    expect(stats.arrows).toBeGreaterThan(0);
    // 4 lanes: a double centre line and two lane lines; nothing inside the junction or on the zebra
    const lines = byType(DECAL.LINE).filter((v) => A.color[v * 3 + 2] > 100); // white ones
    const offsets = new Set();
    for (const v of lines) {
      const e = A.position[v * 3];
      const n = -A.position[v * 3 + 2];
      if (n > 114.5) continue; // the side street
      offsets.add(Math.round((n - 107) * 100) / 100);
      expect(e < 85.7 || e > 94.3).toBe(true); // zebra 6 m long at e = 90, stop lines 1 m before it
      expect(e < 120 || e > 128).toBe(true); // junction mouth
    }
    expect([...offsets].sort((a, b) => a - b)).toEqual([-3.55, -3.45, -0.21, -0.11, 0.11, 0.21, 3.45, 3.55]);
    expect(lines.some((v) => -A.position[v * 3 + 2] > 130 && Math.abs(A.position[v * 3] - 124) < 0.06)).toBe(true);
    for (const v of byType(DECAL.ZEBRA)) {
      expect(Math.abs(A.position[v * 3] - 90)).toBeCloseTo(3, 6);
      expect(A.position[v * 3 + 1]).toBe(0);
    }
  });

  it('scatters covers by the density setting and keeps the mapped ones', () => {
    const none = buildStreet(tile, { i: 0, j: 0, ...CITY, density: 0 }).stats;
    const more = buildStreet(tile, { i: 0, j: 0, ...CITY, density: 1.5 }).stats;
    expect(none.covers).toBe(1); // the mapped manhole
    expect(stats.covers).toBeGreaterThan(20);
    expect(more.covers).toBeGreaterThan(stats.covers);
    // deterministic
    expect(buildStreet(tile, { i: 0, j: 0, ...CITY }).stats).toEqual(stats);
  });
});
