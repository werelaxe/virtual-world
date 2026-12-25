import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MAT, MAT_COUNT, GROUND_MATERIALS, materialName, roadMat, areaMat, wayTier, dominantAngle, angleByte } from '../src/world/roads/surfaces.js';
import { difference, intersection, union, bufferLines, bufferPolygons } from '../src/world/roads/clipping.js';
import { buildTerrain, groundTriangles, kerbLines, GROUND_KIND } from '../src/world/geom/terrain.js';
import { buildStreet, DECAL, GAUGE, WALL_DIRT, cumulative, slicePolyline, pointAt, offsetPolyline, trackNeighbours } from '../src/world/roads/street.js';
import { classify } from '../src/world/geom/grid.js';
import { QueryStore } from '../src/world/query.js';
import { Ground } from '../src/world/ground.js';
import { hashFloat } from '../src/core/rng.js';
import { laneLayout, parkRows, PARK } from '../src/world/roads/lanes.js';
import { tileCrossings, crossingRamps, tileRamps, drivewayMouths, rampHeight, rampPolygons, segmentSteps, densifyNearRamps, rampBoxes, RAMP_LOW, RAMP_DEPTH, RAMP_FLARE, RAMP_STRIDE } from '../src/world/roads/ramps.js';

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

describe('the triangles of a piece of the ground', () => {
  const cover = (list) => list.reduce((s, { verts: v, tris: t }) => {
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [2 * t[k], 2 * t[k + 1], 2 * t[k + 2]];
      s += Math.abs((v[b] - v[a]) * (v[c + 1] - v[a + 1]) - (v[c] - v[a]) * (v[b + 1] - v[a + 1])) / 2;
    }
    return s;
  }, 0);

  it('gives every hole to the ring round it, also where the two touch', () => {
    // a frame of land round an area that touches its outline in two corners, with an island in the area
    const land = [[0, 0, 4000, 0, 4000, 4000, 0, 4000]];
    const areas = [[[2000, 0, 4000, 2000, 2000, 4000, 0, 2000], [1500, 1500, 1500, 2500, 2500, 2500, 2500, 1500]]];
    const rest = difference([land], areas);
    expect(total(rest)).toBeCloseTo(16e6 - 8e6 + 1e6, 0);
    for (const p of rest) expect(cover(groundTriangles(p))).toBeCloseTo(total([p]), -4);
    // ... and one whose hole runs along the outline
    const ring = difference([land], [[[1000, 1, 3000, 1, 3000, 3000, 1000, 3000]]]);
    expect(ring).toHaveLength(1);
    expect(ring[0]).toHaveLength(2);
    expect(total(ring)).toBeCloseTo(16e6 - 2000 * 2999, 0);
  });

  it('covers nothing but the piece where two blocks hang together by a strip of no width that crosses itself', () => {
    const p = [[0, 0, 2000, 0, 2000, 1000, 9000, 1333, 9000, 0, 11000, 0, 11000, 3000, 9000, 3000, 9000, 1334, 5000, 1141, 3000, 1049, 2000, 1001, 2000, 2000, 0, 2000]];
    expect(Math.abs(cover(groundTriangles(p)) - 10e6)).toBeLessThan(2e4);
  });

  const FILE = fileURLToPath(new URL('../public/data/spb/chunks/0_-1.vwz', import.meta.url));
  it.runIf(existsSync(FILE))('covers the land of a baked tile once (Садовая улица at Гостиный двор: asphalt lay over the slabs)', () => {
    const tiles = JSON.parse(gunzipSync(readFileSync(FILE)).toString('utf8')).tiles;
    const t = Object.values(tiles).find((q) => q && q.i === 3 && q.j === -3);
    const { land } = buildTerrain(t, { lod: 'near', i: 3, j: -3, ...CITY });
    const A = land.attributes;
    let up = 0;
    for (let k = 0; k < land.index.length; k += 3) {
      const [a, b, c] = [land.index[k], land.index[k + 1], land.index[k + 2]];
      if (![GROUND_KIND.LAND, GROUND_KIND.AREA, GROUND_KIND.RAMP].includes(A.aGround[4 * a])) continue;
      const P = A.position;
      up += Math.abs((P[3 * b] - P[3 * a]) * (P[3 * c + 2] - P[3 * a + 2]) - (P[3 * c] - P[3 * a]) * (P[3 * b + 2] - P[3 * a + 2])) / 2;
    }
    expect(Math.abs(up - total(t.land) / 1e4)).toBeLessThan(5);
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
      // the land at the dropped kerbs of the crossing slopes down (kind RAMP), the rest lies at kerb height
      const drawn = flatArea(t, (kind, mat, y) => ((kind === GROUND_KIND.LAND || kind === GROUND_KIND.AREA) && Math.abs(y - 0.15) < 1e-6) || kind === GROUND_KIND.RAMP);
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
      const e = A.position[v * 3];
      const n = -A.position[v * 3 + 2];
      // full height, except where the kerb comes down at the crossing (e = 90, zebra 6 m wide)
      // and beside the mouth of the yard lane (e = 62)
      if (Math.abs(e - 90) > 3 + RAMP_FLARE + 0.01 && Math.abs(e - 62) > 5) expect(A.position[v * 3 + 1]).toBeCloseTo(0.15, 6);
      else expect(A.position[v * 3 + 1]).toBeGreaterThanOrEqual(Math.abs(e - 62) > 5 ? RAMP_LOW - 1e-6 : 0);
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

describe('double tram lines', () => {
  it('finds the other track beside a track, only when it runs alongside', () => {
    const pts = [0, 0, 10, 0, 20, 0];
    const nb = trackNeighbours(pts, [[0, 3.6, 25, 3.6], [0, -12, 25, -12], [5, -1, 5, -4]], 2.4, 5.2);
    expect(Array.from(nb.left)).toEqual([3.6, 3.6, 3.6].map((v) => Math.fround(v)));
    // the far track is beyond reach, the one that crosses at a right angle is a junction
    expect(Array.from(nb.right)).toEqual([0, 0, 0]);
  });

  it('paves the strip between the two tracks of a double line, without a gap down the middle', () => {
    const tile = streetTile();
    // a second track 3.6 m north of the first (axes at n = 105.5 and 109.1)
    tile.rails = [...tile.rails, { id: 10, k: 'tram', s0: 0, pl: [0, 10910, 25000, 10910] }];
    const { mesh } = buildStreet(tile, { i: 0, j: 0, ...CITY });
    const A = mesh.attributes;
    let fill = 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.TRACKBED || A.aGround[v * 4 + 1] !== 1) continue;
      fill++;
      const n = -A.position[v * 3 + 2];
      lo = Math.min(lo, n);
      hi = Math.max(hi, n);
    }
    expect(fill).toBeGreaterThan(0);
    // the beds reach 1.1 m from each axis; the fills cover from there to just past the middle (107.3)
    expect(lo).toBeCloseTo(105.5 + 1.1, 3);
    expect(hi).toBeCloseTo(109.1 - 1.1, 3);
    // a single track gets no fill
    const single = buildStreet(streetTile(), { i: 0, j: 0, ...CITY }).mesh;
    for (let v = 0; v < single.count; v++) {
      if (single.attributes.aGround[v * 4] === DECAL.TRACKBED) expect(single.attributes.aGround[v * 4 + 1]).toBe(0);
    }
  });
});

describe('dropped kerbs at the crossings', () => {
  const tile = streetTile();
  const kerbs = kerbLines(tile, CITY);
  const crossings = tileCrossings(tile, { ...CITY, i: 0, j: 0 });
  const ramps = crossingRamps(crossings, kerbs, CITY.tileSize);

  it('finds both ends of a zebra on the kerbs, as wide as the zebra of the street tier', () => {
    expect(crossings).toHaveLength(1);
    expect(crossings[0].tier).toBe('B');
    expect(crossings[0].zl).toBe(6);
    expect(ramps.length).toBe(2 * RAMP_STRIDE);
    const ends = [];
    for (let o = 0; o < ramps.length; o += RAMP_STRIDE) {
      ends.push([ramps[o], ramps[o + 1]]);
      expect(ramps[o + 4]).toBe(3);
      // the kerb runs with the land on its left: the land side (-uy, ux) points away from the road axis n = 107
      const v = [-ramps[o + 3], ramps[o + 2]];
      expect(Math.sign(v[1])).toBe(ramps[o + 1] < 107 ? -1 : 1);
    }
    ends.sort((a, b) => a[1] - b[1]);
    expect(ends[0][0]).toBeCloseTo(90, 4);
    expect(ends[0][1]).toBeCloseTo(100, 4);
    expect(ends[1][1]).toBeCloseTo(114, 4);
    expect(crossings[0].ends).toEqual([0, 1]);
  });

  it('lowers the land to the kerb at the zebra and rises back over the flares and the depth', () => {
    const h = (x, y) => rampHeight(ramps, x, y, 0.15);
    expect(h(90, 100)).toBeCloseTo(RAMP_LOW, 6);
    expect(h(92.9, 100)).toBeCloseTo(RAMP_LOW, 6);
    expect(h(90, 100 - RAMP_DEPTH / 2)).toBeCloseTo((RAMP_LOW + 0.15) / 2, 6);
    expect(h(90, 100 - RAMP_DEPTH)).toBeCloseTo(0.15, 6);
    expect(h(93 + RAMP_FLARE / 2, 100)).toBeCloseTo((RAMP_LOW + 0.15) / 2, 6);
    expect(h(93 + RAMP_FLARE + 0.01, 100)).toBe(0.15);
    expect(h(90, 114.3)).toBeCloseTo(RAMP_LOW + (0.15 - RAMP_LOW) * 0.25, 6);
    expect(h(30, 50)).toBe(0.15);
    // three pieces per ramp: the flares and the dropped middle
    expect(rampPolygons(ramps)).toHaveLength(6);
  });

  it('cuts the ramps out of the ground mesh, brings the kerb face down and tells the ground query', () => {
    const t = buildTerrain(tile, { lod: 'near', i: 0, j: 0, ...CITY });
    const p = t.land.attributes.position;
    const g = t.land.attributes.aGround;
    const { ramps: all, crossingCount } = tileRamps(tile, crossings, kerbs, CITY.tileSize);
    expect(crossingCount).toBe(2);
    let low = 0;
    let ramp = 0;
    for (let v = 0; v < t.land.count; v++) {
      const kind = g[v * 4];
      const e = p[v * 3];
      const n = -p[v * 3 + 2];
      if (kind === GROUND_KIND.RAMP) {
        ramp++;
        expect(p[v * 3 + 1]).toBeCloseTo(rampHeight(all, e, n, 0.15), 5);
      } else if (kind === GROUND_KIND.KERB && p[v * 3 + 1] > 0.001) {
        // the top edge of a kerb face
        if (Math.abs(e - 90) < 2.9 && (Math.abs(n - 100) < 0.01 || Math.abs(n - 114) < 0.01)) {
          expect(p[v * 3 + 1]).toBeCloseTo(RAMP_LOW, 5);
          low++;
        }
      }
    }
    expect(ramp).toBeGreaterThan(8);
    expect(low).toBeGreaterThan(4);
    expect(t.query.ramps.length).toBe(4 * RAMP_STRIDE); // two at the zebra, two beside the yard entrance
    expect(buildTerrain(tile, { lod: 'mid', i: 0, j: 0, ...CITY }).query.ramps.length).toBe(0);
    const store = new QueryStore(CITY.tileSize);
    store.setGround(0, 0, t.query, true);
    const ground = new Ground(store, CITY);
    expect(ground.heightAt(90, -(100 - 0.3))).toBeCloseTo(RAMP_LOW + (0.15 - RAMP_LOW) * 0.25, 5);
    expect(ground.heightAt(30, -50)).toBe(0.15);
    expect(ground.heightAt(90, -107)).toBe(0);
  });

  it('places vertices densely only where a segment passes a ramp', () => {
    const boxes = rampBoxes(ramps);
    expect(segmentSteps(0, 50, 250, 50, boxes)).toEqual([0, 1]);
    const ts = segmentSteps(0, 100, 250, 100, boxes, 0.25);
    expect(ts[0]).toBe(0);
    expect(ts.at(-1)).toBe(1);
    for (let k = 1; k < ts.length; k++) expect(ts[k]).toBeGreaterThan(ts[k - 1]);
    // a box is about 12 m long: about 50 steps of 0.25 m, plus the ends
    expect(ts.length).toBeGreaterThan(40);
    expect(ts.length).toBeLessThan(70);
    const pts = [0, 100, 250, 100];
    expect(densifyNearRamps(pts, boxes).length / 2).toBe(ts.length);
    expect(densifyNearRamps([0, 50, 250, 50], boxes)).toEqual([0, 50, 250, 50]);
  });

  it('lays the tactile bands on the slope behind the dropped kerb', () => {
    const { mesh } = buildStreet(tile, { i: 0, j: 0, ...CITY });
    const A = mesh.attributes;
    let n = 0;
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.TACTILE) continue;
      n++;
      const e = A.position[v * 3];
      const y = -A.position[v * 3 + 2];
      expect(Math.abs(e - 90)).toBeLessThanOrEqual(3 + 1e-4);
      expect(A.position[v * 3 + 1]).toBeCloseTo(rampHeight(ramps, e, y, 0.15), 5);
      expect(A.position[v * 3 + 1]).toBeLessThan(0.15);
    }
    expect(n).toBe(8);
  });
});

describe('wheel tracks and junction markings', () => {
  const tile = streetTile();
  const { mesh, stats } = buildStreet(tile, { i: 0, j: 0, ...CITY });
  const A = mesh.attributes;

  it('lets the wheel tracks die away towards a junction', () => {
    const wear = new Map();
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.RUT) continue;
      const n = -A.position[v * 3 + 2];
      if (n < 100 || n > 114) continue;
      const e = Math.round(A.position[v * 3]);
      wear.set(e, Math.max(wear.get(e) || 0, A.aGround[v * 4 + 2]));
    }
    // full strength at the edges of the tile, nothing on the two sides of the junction at e = 120..128
    expect(wear.get(0)).toBeGreaterThan(80);
    expect(wear.get(250)).toBe(wear.get(0));
    const none = [...wear].filter((w) => w[1] === 0).map((w) => w[0]);
    expect(none.length).toBe(2);
    expect(Math.min(...none)).toBeLessThanOrEqual(120);
    expect(Math.max(...none)).toBeGreaterThanOrEqual(128);
  });

  it('paints one stop line to a junction, whatever the number of posts', () => {
    const t = streetTile();
    t.props.push({ k: 'signal', x: 8500, y: 11450, d: 90 }, { k: 'signal', x: 10100, y: 9950, d: 90 });
    expect(buildStreet(t, { i: 0, j: 0, ...CITY }).stats.stopLines).toBe(1);
  });

  it('wears two wheel tracks into every lane of the main street', () => {
    const offs = new Set();
    const oil = new Set();
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.RUT) continue;
      const n = -A.position[v * 3 + 2];
      if (n < 100 || n > 114) continue;
      if (A.aGround[v * 4 + 1] === 1) {
        // the oil band down the middle of a lane, 0.84 wide
        oil.add(Math.round((n - 107) * 100) / 100);
        continue;
      }
      offs.add(Math.round((n - 107) * 100) / 100);
    }
    expect([...oil].sort((a, b) => a - b)[0]).toBeCloseTo(-5.25 - 0.42, 2);
    expect(oil.size).toBe(8);
    // 4 lanes of 3.5 m: centres at -5.25, -1.75, 1.75, 5.25; tracks 0.82 to each side, 0.6 wide
    const centres = [...offs].sort((a, b) => a - b);
    expect(centres).toHaveLength(16);
    expect(centres[0]).toBeCloseTo(-5.25 - 0.82 - 0.3, 2);
    expect(stats.ruts).toBeGreaterThan(4 * 2 * 200);
  });

  it('paints give-way triangles where the side street meets the main street without lights', () => {
    expect(stats.giveway).toBe(1);
    let n = 0;
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.PAINT) continue;
      const e = A.position[v * 3];
      const y = -A.position[v * 3 + 2];
      if (y < 114 || y > 117 || e < 119 || e > 129) continue;
      n++;
      // the right half of the traffic coming south: the west half of the side street, 8.2 m from the junction
      expect(e).toBeGreaterThan(120);
      expect(e).toBeLessThan(124);
      // base on the line, apex 0.65 towards the approaching driver
      expect(y).toBeGreaterThan(107 + 8.2 - 0.01);
      expect(y).toBeLessThan(107 + 8.2 + 0.66);
    }
    expect(n).toBeGreaterThanOrEqual(3 * 4);
  });
});

describe('yard entrances', () => {
  const tile = streetTile();
  const { mesh, stats } = buildStreet(tile, { i: 0, j: 0, ...CITY });
  const terrain = buildTerrain(tile, { lod: 'near', i: 0, j: 0, ...CITY });
  const ramps = terrain.query.ramps;

  it('finds the mouth on the kerb line of the street', () => {
    const [m, ...rest] = drivewayMouths(tile);
    expect(rest).toHaveLength(0);
    expect(m.x).toBeCloseTo(62, 6);
    expect(m.y).toBeCloseTo(100, 6);
    expect([m.dx, m.dy]).toEqual([0, -1]);
    expect(m.half).toBeCloseTo(2, 6);
    expect(m.side).toBe(-1);
    // a lane that only touches a street, or runs along it, has none
    expect(drivewayMouths({ ways: [tile.ways[0], { id: 5, k: 'service', w: 4, pl: [6200, 10700, 12000, 10650] }] })).toHaveLength(0);
  });

  it('slopes the pavement down to the driveway on both sides and keeps it level elsewhere', () => {
    const h = (x, y) => rampHeight(ramps, x, y, 0.15);
    for (const x of [59.99, 64.01]) expect(h(x, 98)).toBeLessThan(0.04);
    expect(h(59.4, 98)).toBeGreaterThan(0.07);
    expect(h(58.5, 98)).toBeCloseTo(0.15, 6);
    expect(h(65.5, 98)).toBeCloseTo(0.15, 6);
    expect(h(59.99, 90)).toBeCloseTo(0.15, 6);
  });

  it('runs the kerb of the street on across the mouth, sunk to the roadway', () => {
    expect(stats.mouths).toBe(1);
    const A = mesh.attributes;
    let flush = 0;
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.KERB) continue;
      const e = A.position[v * 3];
      const n = -A.position[v * 3 + 2];
      if (e > 59.9 && e < 64.1 && n < 101 && A.position[v * 3 + 1] === 0) {
        flush++;
        expect(n).toBeGreaterThan(99.8);
        expect(n).toBeLessThan(100.01);
      }
    }
    expect(flush).toBe(4);
  });

  it('lines a yard lane with one strip: its foot runs on without gaps, and gets flatter with the dropped kerb', () => {
    const p = terrain.land.attributes.position;
    const g = terrain.land.attributes.aGround;
    const nrm = terrain.land.attributes.normal;
    const foot = [];
    for (let v = 0; v < terrain.land.count; v++) {
      if (g[v * 4] !== GROUND_KIND.APRON) continue;
      const e = p[v * 3];
      const y = p[v * 3 + 1];
      expect(Math.hypot(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]) / 127).toBeCloseTo(1, 1);
      // never over the middle of the lane, never above the pavement
      expect(e < 60.33 || e > 63.67).toBe(true);
      expect(y).toBeLessThanOrEqual(0.15 + 1e-6);
      if (y === 0 && e > 60.001 && e < 62) foot.push([-p[v * 3 + 2], e]);
    }
    foot.sort((a, b) => a[0] - b[0]);
    expect(foot[0][0]).toBeLessThan(0.7);
    expect(foot.at(-1)[0]).toBeGreaterThan(99.3);
    expect(foot[0][1]).toBeCloseTo(60.32, 2);
    expect(foot.at(-1)[1]).toBeLessThan(60.12);
  });
});

describe('lanes between the rows of parked cars', () => {
  it('puts the lanes beside the row the bake decided on, and none where there is no room', () => {
    const one = laneLayout({ w: 8, ln: 2, ow: 1, pk: PARK.DECIDED | PARK.RIGHT }, 3.25);
    expect(one).toMatchObject({ rowL: 0, rowR: 2, edgeL: 4, edgeR: -2, lanes: 2, back: 0, lw: 3 });
    expect(one.top).toBeCloseTo(4, 6);
    const two = laneLayout({ w: 12, ln: 2, pk: PARK.DECIDED | PARK.RIGHT | PARK.LEFT }, 3.25);
    expect(two).toMatchObject({ rowL: 2, rowR: 2, lanes: 2, back: 1, lw: 3.25 });
    expect(two.top - two.back * two.lw).toBeCloseTo(0, 6);
    // data without the column: the whole carriageway
    expect(laneLayout({ w: 14, ln: 4 }, 3.5)).toMatchObject({ rowL: 0, rowR: 0, lanes: 4, back: 2, lw: 3.5, top: 7 });
    expect(parkRows(PARK.DECIDED | PARK.RIGHT | PARK.LEFT, 3, 3, 2)).toEqual({ left: false, right: false });
    expect(parkRows(PARK.DECIDED | PARK.RIGHT | PARK.LEFT, 2, 4, 1, true)).toEqual({ left: false, right: true });
  });

  it('paints the centre line, the bays and the wheel tracks by the same layout, repairs clear of them', () => {
    const tile = streetTile();
    // the side street: 12 m wide with a row on its right (the east side); it runs north
    tile.roads[0].p[0] = [0, 10000, 6000, 10000, 6000, 0, 6400, 0, 6400, 10000, 25000, 10000, 25000, 11400, 13000, 11400, 13000, 25000, 11800, 25000, 11800, 11400, 0, 11400];
    tile.land = [[rc(0, 0, 60, 100)], [rc(64, 0, 250, 100)], [rc(0, 114, 118, 250)], [rc(130, 114, 250, 250)]];
    tile.ways[1] = { id: 2, k: 'residential', n: 'Side', ln: 2, w: 12, s: 'asphalt', s0: 0, pl: [12400, 10700, 12400, 25000], pk: PARK.DECIDED | PARK.RIGHT };
    let patches = 0;
    for (let id = 2; id < 40; id++) {
      tile.ways[1].id = id;
      const { mesh, stats } = buildStreet(tile, { i: 0, j: 0, ...CITY });
      const A = mesh.attributes;
      patches += stats.patches || 0;
      for (let v = 0; v < mesh.count; v++) {
        const e = A.position[v * 3];
        const n = -A.position[v * 3 + 2];
        if (n < 125) continue;
        const type = A.aGround[v * 4];
        if (type === DECAL.LINE) expect(Math.abs(e - 123)).toBeLessThan(0.06); // the middle of 118..128
        if (type === DECAL.RUT) expect(e < 127.5).toBe(true);
        // a repair lies inside one lane
        if (type === DECAL.PATCH) expect(Math.abs(e - 123) > 0.29 && e > 118 && e < 128).toBe(true);
      }
    }
    expect(patches).toBeGreaterThan(10);
    expect(patches).toBeLessThan(80);
  });

  it('keeps the square hatches to the pavements of the main streets, one by one, square to the kerb', () => {
    // (three side by side on the roadway, turned every way, looked like a crowd of storm gratings)
    const at = [];
    for (const id of [1, 11, 21, 31]) {
      const tile = streetTile();
      tile.ways[0].id = id;
      const A = buildStreet(tile, { i: 0, j: 0, ...CITY, density: 1.5 }).mesh.attributes;
      for (let v = 0; v + 3 < A.position.length / 3; v++) {
        if (A.aGround[v * 4] !== DECAL.COVER || A.aGround[v * 4 + 1] !== 1) continue;
        const p = (k) => [A.position[(v + k) * 3], -A.position[(v + k) * 3 + 2]];
        const [a, b, c] = [p(0), p(1), p(2)];
        expect(Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBeLessThan(0.01);
        const [x, n] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        expect(A.position[v * 3 + 1]).toBeCloseTo(CITY.curbHeight, 5);
        expect(n < 100 || n > 114).toBe(true);
        at.push([id, x, n]);
        v += 3;
      }
    }
    expect(at.length).toBeGreaterThan(4);
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) if (at[i][0] === at[j][0]) expect(Math.hypot(at[i][1] - at[j][1], at[i][2] - at[j][2])).toBeGreaterThan(20);
  });

  it('never lays two manhole covers on each other', () => {
    const tile = streetTile();
    for (let k = 0; k < 8; k++) tile.props.push({ k: 'manhole', x: 3000 + k * 30, y: 10300 });
    const { mesh } = buildStreet(tile, { i: 0, j: 0, ...CITY, density: 1.5 });
    const A = mesh.attributes;
    const at = [];
    for (let v = 0; v < mesh.count; v += 1) {
      if (A.aGround[v * 4] !== DECAL.COVER || A.aGround[v * 4 + 1] > 1) continue;
      at.push([(A.position[v * 3] + A.position[(v + 2) * 3]) / 2, (A.position[v * 3 + 2] + A.position[(v + 2) * 3 + 2]) / 2]);
      v += 3;
    }
    expect(at.length).toBeGreaterThan(10);
    for (let a = 0; a < at.length; a++) for (let b = 0; b < a; b++) expect(Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1])).toBeGreaterThan(1.09);
  });
});

describe('kerb stones, inlets at the crossings, worn lawn edges', () => {
  const tile = streetTile();
  const { mesh, stats } = buildStreet(tile, { i: 0, j: 0, ...CITY });
  const A = mesh.attributes;

  it('gives each kerb top quad the direction of its edge, so the stone joints follow the kerb face', () => {
    // kerb tops are written as quads: land side, kerb line, kerb line, land side
    const seen = new Set();
    let quads = 0;
    for (let v = 0; v + 3 < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.KERB) continue;
      const ax = A.position[(v + 1) * 3];
      const ay = -A.position[(v + 1) * 3 + 2];
      const bx = A.position[(v + 2) * 3];
      const by = -A.position[(v + 2) * 3 + 2];
      const ang = Math.atan2(by - ay, bx - ax);
      for (let k = 0; k < 4; k++) expect(A.aGround[(v + k) * 4 + 1]).toBe(angleByte(((ang % Math.PI) + Math.PI) % Math.PI));
      seen.add(A.aGround[v * 4 + 1]);
      quads++;
      v += 3;
    }
    expect(quads).toBeGreaterThan(8);
    // streets run east-west and north-south here
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 128]);
  });

  it('puts a storm grating in the gutter beside each dropped kerb', () => {
    const found = new Set();
    for (let v = 0; v < mesh.count; v++) {
      if (A.aGround[v * 4] !== DECAL.COVER || A.aGround[v * 4 + 1] !== 2) continue;
      const x = A.position[v * 3];
      const n = -A.position[v * 3 + 2];
      for (const ny of [100, 114]) {
        const side = ny === 100 ? 1 : -1;
        if (Math.abs(n - (ny + side * 0.25)) < 0.25 && Math.min(Math.abs(x - 85.2), Math.abs(x - 94.8)) < 0.45) found.add(ny);
      }
    }
    expect([...found].sort()).toEqual([100, 114]);
    expect(stats.gratings).toBeGreaterThanOrEqual(2);
  });

  it('lays one storm grating at a time: never a row of them, in the roadway against a raised kerb', () => {
    // three crossings close together, a traffic island in the middle of the street
    const t = streetTile();
    for (const x of [8000, 7600, 10200]) t.props.push({ k: 'crossing', x, y: 10700, d: 90, w: 14, sg: 1 });
    t.roads[0].p.push([18000, 10900, 18800, 10900, 18800, 10500, 18000, 10500].reverse());
    t.land.push([rc(180, 105, 188, 109)]);
    const b = buildStreet(t, { i: 0, j: 0, ...CITY }).mesh.attributes;
    const at = [];
    for (let v = 0; v + 3 < b.position.length / 3; v++) {
      if (b.aGround[v * 4] !== DECAL.COVER || b.aGround[v * 4 + 1] !== 2) continue;
      let x = 0;
      let n = 0;
      for (let k = 0; k < 4; k++) {
        x += b.position[(v + k) * 3] / 4;
        n -= b.position[(v + k) * 3 + 2] / 4;
        // the whole of it on the roadway, none of it on the pavement
        const px = b.position[(v + k) * 3];
        const pn = -b.position[(v + k) * 3 + 2];
        expect((pn > 100 && pn < 114) || (px > 120 && px < 128 && pn > 113)).toBe(true);
        expect(px > 179.5 && px < 188.5 && pn > 104.5 && pn < 109.5).toBe(false);
      }
      // against the kerb, not out in the lane
      expect(Math.min(Math.abs(n - 100), Math.abs(n - 114), Math.abs(x - 120), Math.abs(x - 128))).toBeLessThan(0.3);
      at.push([x, n]);
      v += 3;
    }
    expect(at.length).toBeGreaterThan(6);
    for (let i = 0; i < at.length; i++)
      for (let j = 0; j < i; j++) {
        const d = Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]);
        expect(d).toBeGreaterThan(5);
        if (Math.abs(at[i][1] - at[j][1]) < 0.5) expect(d).toBeGreaterThan(17.9);
      }
  });

  it('wears the lawn along a path to earth: grass and worn strip together keep the lawn', () => {
    const t = streetTile();
    t.areas.push({ k: 'footway', s: 'gravel', p: [rc(20, 126, 60, 130)] });
    const terr = buildTerrain(t, { lod: 'near', i: 0, j: 0, ...CITY });
    const m = terr.land;
    const p = m.attributes.position;
    const g = m.attributes.aGround;
    const byMat = {};
    for (let i = 0; i < m.index.length; i += 3) {
      const [v0, v1, v2] = [m.index[i], m.index[i + 1], m.index[i + 2]];
      const key = `${g[v0 * 4 + 2]}:${g[v0 * 4 + 2] === MAT.WORN ? g[v0 * 4 + 3] : 0}`;
      const a = Math.abs((p[v1 * 3] - p[v0 * 3]) * (p[v2 * 3 + 2] - p[v0 * 3 + 2]) - (p[v2 * 3] - p[v0 * 3]) * (p[v1 * 3 + 2] - p[v0 * 3 + 2])) / 2;
      byMat[key] = (byMat[key] || 0) + a;
    }
    expect(byMat[`${MAT.WORN}:230`]).toBeCloseTo(40 * 0.3, 0);
    expect(byMat[`${MAT.WORN}:100`]).toBeCloseTo(40 * 0.45, 0);
    expect(byMat[`${MAT.GRASS}:0`] + byMat[`${MAT.WORN}:230`] + byMat[`${MAT.WORN}:100`]).toBeCloseTo(1600, 0);
    expect(materialName(MAT.WORN)).toBe('earth');
    // the mid level has no worn edges
    const mid = buildTerrain(t, { lod: 'mid', i: 0, j: 0, ...CITY });
    const gm = mid.land.attributes.aGround;
    for (let v = 0; v < mid.land.count; v++) expect(gm[v * 4 + 2]).not.toBe(MAT.WORN);
  });

  it('paints the warning triangle before an unsignalled crossing of a main street in each approaching lane', () => {
    const t = streetTile();
    const main = t.ways.find((w) => w.id === 1);
    // a way id whose crossing at s = 90 draws the sign (p = 0.2)
    let id = 100;
    while (hashFloat(id, 'sign', 90) >= 0.2) id++;
    main.id = id;
    t.props.find((p) => p.k === 'crossing').sg = 0;
    const r = buildStreet(t, { i: 0, j: 0, ...CITY });
    // two lanes each way on the four-lane street
    expect(r.stats.signs).toBe(4);
    const red = [];
    const P = r.mesh.attributes;
    for (let v = 0; v < r.mesh.count; v++) {
      if (P.aGround[v * 4] !== DECAL.PAINT) continue;
      const c = [P.color[v * 3], P.color[v * 3 + 1], P.color[v * 3 + 2]];
      if (c[0] > 120 && c[1] < 40) red.push([P.position[v * 3], -P.position[v * 3 + 2]]);
    }
    expect(red.length).toBe(4 * 3);
    // 14 m before the zebra (6 m wide crossing at e = 90) on both sides: base towards the driver, apex 4 m on
    const xs = [...new Set(red.map((p) => Math.round(p[0])))].sort((a, b) => a - b);
    expect(xs).toEqual([73, 77, 103, 107]);
  });

  /** The strips of dirt at the foot of the walls: corners of each triangle in plan metres. */
  const grime = (buildings, parts, density = 1) => {
    const t = { ...streetTile(), buildings, parts };
    const { mesh: m } = buildStreet(t, { i: 0, j: 0, ...CITY, density });
    const g = m.attributes;
    const tris = [];
    for (let k = 0; k < m.index.length; k += 3) {
      const v = m.index[k];
      if (g.aGround[v * 4] !== DECAL.DIRT || g.aGround[v * 4 + 1] !== 0) continue;
      tris.push([0, 1, 2].map((q) => [g.position[m.index[k + q] * 3], -g.position[m.index[k + q] * 3 + 2]]));
    }
    return tris;
  };
  const area = (tris) => tris.reduce((sum, [a, b, c]) => sum + ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, 0);
  // 10 x 20 m, clear of the streets
  const HOUSE = [2000, 2000, 3000, 2000, 3000, 4000, 2000, 4000];

  it('lays dirt along the open walls of a house, outside it and face up', () => {
    const tris = grime([{ id: 7, k: 'house', p: [HOUSE] }]);
    for (const t of tris) {
      expect(area([t])).toBeGreaterThan(0);
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const y = (t[0][1] + t[1][1] + t[2][1]) / 3;
      expect(x > 20.01 && x < 29.99 && y > 20.01 && y < 39.99).toBe(false);
    }
    // four walls and four wedges at the corners
    expect(area(tris)).toBeCloseTo(60 * WALL_DIRT + 4 * (WALL_DIRT * WALL_DIRT) / 2, 1);
    // an outline that runs the other way round gives the same
    const back = [];
    for (let k = HOUSE.length - 2; k >= 0; k -= 2) back.push(HOUSE[k], HOUSE[k + 1]);
    expect(area(grime([{ id: 7, k: 'house', p: [back] }]))).toBeCloseTo(area(tris), 1);
  });

  it('leaves the dirt out at party walls, passage mouths, arcades and on the low setting', () => {
    const whole = area(grime([{ id: 7, k: 'house', p: [HOUSE] }]));
    const party = area(grime([{ id: 7, k: 'house', p: [HOUSE], wf: [[0, 1, 0, 0]] }]));
    expect(party).toBeCloseTo(whole - 20 * WALL_DIRT - WALL_DIRT * WALL_DIRT, 1);
    const mouth = area(grime([{ id: 7, k: 'house', p: [HOUSE], ao: [[0, 1, 500, 900, 350]] }]));
    expect(mouth).toBeCloseTo(whole - 4 * WALL_DIRT, 1);
    // the south half of the house hangs over an open arcade
    const north = [2000, 3000, 3000, 3000, 3000, 4000, 2000, 4000];
    const south = [2000, 2000, 3000, 2000, 3000, 3000, 2000, 3000];
    const arcade = area(grime([{ id: 7, k: 'house', hp: 1, p: [HOUSE] }], [{ id: 8, b: 7, p: [north] }, { id: 9, b: 7, mh: 400, p: [south] }]));
    expect(arcade).toBeGreaterThan(28 * WALL_DIRT);
    expect(arcade).toBeLessThan(32 * WALL_DIRT + WALL_DIRT * WALL_DIRT);
    expect(grime([{ id: 7, k: 'roof', p: [HOUSE] }]).length).toBe(0);
    expect(grime([{ id: 7, k: 'house', p: [HOUSE] }], [], 0.4).length).toBe(0);
  });
});
