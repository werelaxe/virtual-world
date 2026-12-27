// Pure geometry of the far level: far buildings, far ground, the world beyond the data (no DOM, no GPU).
import { describe, it, expect } from 'vitest';
import {
  simplifyRing, compactTiles, buildFarGroup, farGroups, isGold, isMast, DETAIL,
  KIND_WALL, KIND_BLIND, KIND_ROOF, KIND_GOLD, KIND_MAST,
} from '../src/world/far/build.js';
import { isoLines, simplifyLine, simplifyIso } from '../src/world/far/contour.js';
import {
  overviewMapper, OVERVIEW_PAIRS, remapOverview, packOverview, buildGroundMesh, bilinear, GROUND_Y, SKIRT_BOTTOM,
  GROUND_TOP, GROUND_SKIRT, GROUND_EDGE,
} from '../src/world/far/ground.js';
import { outerWater, waterRaster, outerHeight, outerAxis, buildOuterLand, outerMap, edgeRuns } from '../src/world/far/outer.js';
import { LAKHTA } from '../src/cities/spb/outer.js';
import { useCity } from '../src/cities/index.js';

const finite = (arr) => Array.prototype.every.call(arr, (v) => Number.isFinite(v));

/** Every triangle's winding agrees with its stored normal (counter-clockwise seen from where it faces). */
function windingAgrees(mesh, minLen = 1e-6) {
  const P = mesh.attributes.position;
  const N = mesh.attributes.normal;
  const I = mesh.index;
  let bad = 0;
  let checked = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3;
    const b = I[t + 1] * 3;
    const c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz);
    if (L < minLen) continue;
    // the mean stored normal of the three corners
    const sx = N[a] + N[b] + N[c];
    const sy = N[a + 1] + N[b + 1] + N[c + 1];
    const sz = N[a + 2] + N[b + 2] + N[c + 2];
    checked++;
    if (nx * sx + ny * sy + nz * sz <= 0) bad++;
  }
  return { bad, checked };
}

/** A box building in tile centimetres. */
const box = (id, x0, y0, x1, y1, extra = {}) => ({
  id, h: 18, lv: 5, rs: 'flat', rh: 0, era: 'historic', ar: 'classicism',
  p: [[x0, y0, x1, y0, x1, y1, x0, y1]],
  ...extra,
});

describe('far: footprints', () => {
  it('simplifyRing keeps a rectangle and drops collinear points', () => {
    const rect = [0, 0, 10, 0, 20, 0, 20, 10, 10, 10.01, 0, 10];
    const s = simplifyRing(rect, 0.5);
    expect(s.length / 2).toBe(4);
    expect(simplifyRing([0, 0, 1, 0, 1, 1, 0, 1], 0.5).length).toBe(8); // nothing to drop: the same ring
  });

  it('compactTiles copies the visible ranges to the front and merges neighbours', () => {
    const src = Uint32Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const dst = new Uint32Array(src.length);
    const tiles = [{ start: 0, count: 3 }, { start: 3, count: 3 }, { start: 6, count: 3 }, { start: 9, count: 3 }];
    const n = compactTiles(src, dst, tiles, (k) => k !== 1);
    expect(n).toBe(9);
    expect(Array.from(dst.subarray(0, n))).toEqual([0, 1, 2, 6, 7, 8, 9, 10, 11]);
    expect(compactTiles(src, dst, tiles, () => false)).toBe(0);
    expect(compactTiles(src, dst, tiles, () => true)).toBe(12);
  });

  it('farGroups covers the tile range exactly once', () => {
    const range = { iMin: -20, iMax: 24, jMin: -18, jMax: 18 };
    const seen = new Map();
    for (const g of farGroups(range, 8)) {
      expect(g.i1 - g.i0).toBeLessThan(8);
      for (let i = g.i0; i <= g.i1; i++) for (let j = g.j0; j <= g.j1; j++) seen.set(`${i}_${j}`, (seen.get(`${i}_${j}`) || 0) + 1);
    }
    expect(seen.size).toBe(45 * 37);
    for (const v of seen.values()) expect(v).toBe(1);
  });

  it('isGold tells gilding from ochre and grey', () => {
    expect(isGold([212, 175, 55])).toBe(true);
    expect(isGold([201, 166, 72])).toBe(true);
    expect(isGold([232, 208, 138])).toBe(false); // ochre facade
    expect(isGold([139, 145, 149])).toBe(false);
  });
});

describe('far: group mesh', () => {
  const T = 250;
  const tiles = [
    {
      i: 0, j: 0, list: [
        box(1, 1000, 1000, 3000, 2000),
        box(2, 3000, 1000, 5000, 2000), // shares the wall x = 30 m with building 1, same height
        box(3, 5000, 1000, 6000, 2000, { h: 9, lv: 2 }), // lower neighbour of 2
        box(4, 10000, 10000, 11000, 11000, { rs: 'dome', rh: 6, h: 30, rc: '#d4af37' }),
        box(5, 15000, 15000, 16000, 16000),
      ],
    },
    { i: 1, j: 0, list: [box(6, 1000, 1000, 2000, 2000, { rs: 'hipped', rh: 3 })] },
  ];

  it('winding, normals and finite values', () => {
    const r = buildFarGroup({ tiles, tileSize: T, originE: 0, originN: 0, style: {}, detail: 'fine' });
    expect(r.mesh).not.toBeNull();
    expect(finite(r.mesh.attributes.position)).toBe(true);
    const w = windingAgrees(r.mesh);
    expect(w.checked).toBeGreaterThan(20);
    expect(w.bad).toBe(0);
  });

  it('index ranges are sorted by tile and cover the whole index', () => {
    const r = buildFarGroup({ tiles, tileSize: T, originE: 0, originN: 0, style: {}, detail: 'fine' });
    let at = 0;
    for (const t of r.tiles) {
      expect(t.start).toBe(at);
      at += t.count;
    }
    expect(at).toBe(r.mesh.index.length);
    expect(r.tiles.map((t) => t.key)).toEqual(['0_0', '1_0']);
    // the second tile's triangles are its own building: x from 260 to 270 m
    const t1 = r.tiles[1];
    const P = r.mesh.attributes.position;
    for (let k = t1.start; k < t1.start + t1.count; k++) {
      const x = P[r.mesh.index[k] * 3];
      expect(x).toBeGreaterThan(259.9);
      expect(x).toBeLessThan(270.1);
    }
  });

  it('leaves out a wall against an equal neighbour and makes a firewall above a lower one', () => {
    const r = buildFarGroup({ tiles, tileSize: T, originE: 0, originN: 0, style: {}, detail: 'fine' });
    expect(r.stats.hiddenWalls).toBeGreaterThanOrEqual(2); // 1|2 both sides
    expect(r.stats.partyWalls).toBeGreaterThanOrEqual(1); // 2 over 3
    // no wall quad stands on x = 30 m (between 1 and 2)
    const P = r.mesh.attributes.position;
    const N = r.mesh.attributes.normal;
    const K = r.mesh.attributes.aFar;
    for (let v = 0; v < P.length / 3; v++) {
      const onLine = Math.abs(P[v * 3] - 30) < 0.01 && P[v * 3 + 2] < -10 && P[v * 3 + 2] > -20;
      const vertical = Math.abs(N[v * 3 + 1]) < 10;
      if (onLine && vertical && K[v * 4] !== KIND_ROOF) throw new Error(`wall vertex on the shared line at ${v}`);
    }
  });

  it('skips replaced buildings and keeps the gilded dome', () => {
    const r = buildFarGroup({ tiles, tileSize: T, originE: 0, originN: 0, style: {}, detail: 'coarse', replaced: [5] });
    const K = r.mesh.attributes.aFar;
    const P = r.mesh.attributes.position;
    let gold = 0;
    let top = 0;
    for (let v = 0; v < K.length / 4; v++) {
      if (K[v * 4] === KIND_GOLD) gold++;
      top = Math.max(top, P[v * 3 + 1]);
      // building 5 stood at 150..160 m
      expect(P[v * 3] < 149 || P[v * 3] > 161 || P[v * 3 + 2] > -149 || P[v * 3 + 2] < -161).toBe(true);
    }
    expect(gold).toBeGreaterThan(0);
    expect(top).toBeCloseTo(30, 0);
  });

  it('walls carry storeys in uv.y and start under the ground', () => {
    const r = buildFarGroup({ tiles: [{ i: 0, j: 0, list: [box(1, 0, 0, 2000, 1000, { h: 18, lv: 5 })] }], tileSize: T, style: {}, detail: 'fine' });
    const P = r.mesh.attributes.position;
    const K = r.mesh.attributes.aFar;
    const UV = r.mesh.attributes.uv;
    let minY = Infinity;
    for (let v = 0; v < P.length / 3; v++) {
      if (K[v * 4] !== KIND_WALL && K[v * 4] !== 1) continue;
      minY = Math.min(minY, P[v * 3 + 1]);
      if (Math.abs(P[v * 3 + 1] - 18) < 1e-3) expect(UV[v * 2 + 1]).toBeCloseTo(5, 3);
    }
    expect(minY).toBeLessThan(0);
  });

  it('the TV tower is a tapering mast', () => {
    expect(isMast({ h: 310 }, 80, 0)).toBe(true);
    expect(isMast({ h: 326 }, 60, 310)).toBe(true); // the platform on top
    expect(isMast({ h: 101, rs: 'dome' }, 900, 0)).toBe(false); // St Isaac's
    expect(isMast({ h: 160 }, 5000, 0)).toBe(false); // a broad tall building
    const mast = box(9, 0, 0, 1000, 1000, { h: 310, lv: 112, era: 'soviet', ar: 'soviet_modernism' });
    const r = buildFarGroup({ tiles: [{ i: 0, j: 0, list: [mast] }], tileSize: T, style: {}, detail: 'coarse' });
    const P = r.mesh.attributes.position;
    const K = r.mesh.attributes.aFar;
    let topW = Infinity, topE = -Infinity;
    for (let v = 0; v < P.length / 3; v++) {
      expect(K[v * 4]).toBe(KIND_MAST);
      if (P[v * 3 + 1] > 309) {
        topW = Math.min(topW, P[v * 3]);
        topE = Math.max(topE, P[v * 3]);
      }
    }
    expect(topE - topW).toBeLessThan(5); // 10 m at the foot, a third of it at the top
    expect(windingAgrees(r.mesh).bad).toBe(0);
  });

  it('coarse level drops small low buildings but not tall ones', () => {
    expect(DETAIL.coarse.minArea).toBeGreaterThan(0);
    const small = box(1, 0, 0, 500, 500, { h: 6, lv: 2 }); // 25 m2, 6 m
    const tall = box(2, 2000, 0, 2500, 500, { h: 40, lv: 1, nw: 1 });
    const r = buildFarGroup({ tiles: [{ i: 0, j: 0, list: [small, tall] }], tileSize: T, style: {}, detail: 'coarse' });
    let maxX = -Infinity;
    let minX = Infinity;
    const P = r.mesh.attributes.position;
    for (let v = 0; v < P.length / 3; v++) {
      maxX = Math.max(maxX, P[v * 3]);
      minX = Math.min(minX, P[v * 3]);
    }
    expect(minX).toBeGreaterThan(19.9);
    expect(maxX).toBeLessThan(25.1);
    const K = r.mesh.attributes.aFar;
    let blind = 0;
    for (let v = 0; v < K.length / 4; v++) if (K[v * 4] === KIND_BLIND) blind++;
    expect(blind).toBeGreaterThan(0); // nw: no windows
  });
});

describe('far: contours', () => {
  it('a square blob gives one closed line half way between the texels', () => {
    const w = 8;
    const h = 8;
    const v = new Uint8Array(w * h);
    for (let y = 2; y <= 4; y++) for (let x = 2; x <= 5; x++) v[y * w + x] = 255;
    const lines = isoLines(v, w, h, 127.5);
    expect(lines.length).toBe(1);
    expect(lines[0].closed).toBe(true);
    const p = lines[0].pts;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < p.length; k += 2) {
      minX = Math.min(minX, p[k]);
      maxX = Math.max(maxX, p[k]);
      minY = Math.min(minY, p[k + 1]);
      maxY = Math.max(maxY, p[k + 1]);
    }
    expect([minX, maxX, minY, maxY]).toEqual([1.5, 5.5, 1.5, 4.5]);
    const s = simplifyIso(lines[0], 0.6);
    expect(s.closed).toBe(true);
    expect(s.pts.length / 2).toBeLessThanOrEqual(8);
    expect(s.pts.length / 2).toBeGreaterThanOrEqual(4);
  });

  it('a band across the picture gives two open lines; saddles do not cross', () => {
    const w = 10;
    const h = 10;
    const v = new Uint8Array(w * h);
    for (let y = 4; y <= 5; y++) for (let x = 0; x < w; x++) v[y * w + x] = 255;
    const lines = isoLines(v, w, h, 127.5);
    expect(lines.length).toBe(2);
    for (const l of lines) {
      expect(l.closed).toBe(false);
      expect(simplifyLine(l.pts, 0.1).length).toBe(4); // straight: two points
    }
    const s = Uint8Array.from([255, 0, 0, 255]); // a 2 x 2 saddle
    const ls = isoLines(s, 2, 2, 127.5);
    expect(ls.length).toBe(2);
  });
});

describe('far: ground', () => {
  it('maps every overview colour to its tile colour and keeps alpha', () => {
    const map = overviewMapper();
    for (const [src, dst] of OVERVIEW_PAIRS) {
      const m = map(src[0], src[1], src[2]);
      expect(Math.abs(m[0] - dst[0]) + Math.abs(m[1] - dst[1]) + Math.abs(m[2] - dst[2])).toBeLessThan(4);
    }
    const rgba = Uint8Array.from([171, 167, 158, 255, 72, 92, 104, 0, 104, 105, 109, 255, 128, 153, 96, 255]);
    const lamp = remapOverview(rgba, 2, 2);
    expect(rgba[3]).toBe(255);
    expect(rgba[7]).toBe(0);
    expect(rgba[0]).toBeLessThan(100); // the land is dark like the tile pavements
    expect(lamp.lamp.length).toBe(1);
    expect(lamp.lamp[0]).toBeGreaterThan(0);
    // packed: the water cut keeps every pixel, the colour is that of the land pixels alone, the lamps in the alpha
    const p = packOverview(rgba, 2, 2, lamp);
    expect([p.cut[0], p.cut[1]]).toEqual([255, 0]);
    expect(p.color.length).toBe(4);
    expect(p.color[3]).toBe(lamp.lamp[0]);
  });

  it('builds tile quads, a skirt round the edge and shore skirts facing the water', () => {
    const W = 40;
    const H = 40;
    const alpha = new Uint8Array(W * H).fill(255);
    for (let y = 15; y < 25; y++) for (let x = 0; x < W; x++) alpha[y * W + x] = 0; // a river west-east
    const rect = { minE: 0, minN: 0, maxE: 400, maxN: 400 }; // 10 m texels, tiles of 250 m: 2 x 2
    const g = buildGroundMesh({ rect, alpha, width: W, height: H, tileSize: 250, tolerance: 1 });
    const m = g.mesh;
    const P = m.attributes.position;
    const N = m.attributes.normal;
    const K = m.attributes.aFarGround;
    expect(windingAgrees(m).bad).toBe(0);
    let tops = 0;
    let edges = 0;
    let skirts = 0;
    for (let v = 0; v < K.length; v++) {
      if (K[v] === GROUND_TOP) {
        tops++;
        expect(P[v * 3 + 1]).toBeCloseTo(GROUND_Y, 5);
      } else if (K[v] === GROUND_EDGE) edges++;
      else if (K[v] === GROUND_SKIRT) {
        skirts++;
        const y = P[v * 3 + 1];
        expect(y === GROUND_Y || y === SKIRT_BOTTOM || Math.abs(y - GROUND_Y) < 1e-6 || Math.abs(y - SKIRT_BOTTOM) < 1e-6).toBe(true);
        // the river runs between n = 150 and 250 m (rows 15..24): a skirt on its north bank faces south (+z)
        const n = -P[v * 3 + 2];
        if (n > 240) expect(N[v * 3 + 2]).toBeGreaterThan(100);
        if (n < 160) expect(N[v * 3 + 2]).toBeLessThan(-100);
      }
    }
    expect(tops).toBe(4 * 4);
    expect(edges).toBe(4 * 4);
    expect(skirts).toBeGreaterThan(0);
    expect(g.shoreLines).toBe(2);
  });

  it('bilinear sampling interpolates between texel centres', () => {
    const v = Uint8Array.from([0, 100, 200, 255]);
    expect(bilinear(v, 2, 2, 0.5, 0)).toBeCloseTo(50, 6);
    expect(bilinear(v, 2, 2, 0, 0.5)).toBeCloseTo(100, 6);
  });
});

describe('far: beyond the data', () => {
  const rect = { minE: -5000, minN: -4500, maxE: 6250, maxN: 4750 };
  const runs = [{ side: 'west', a: 2634, b: 3354 }, { side: 'north', a: -2623, b: -1681 }];

  it('the raster agrees with the point test', () => {
    const size = 128;
    const b = { minE: -27000, maxE: 28000, minN: -27500, maxN: 27500 };
    const ras = waterRaster(size, b, runs, rect);
    const px = (b.maxE - b.minE) / size;
    let bad = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const e = b.minE + (x + 0.5) * px;
        const n = b.maxN - (y + 0.5) * px;
        if (outerWater(e, n, runs, rect) !== ras[y * size + x]) bad++;
      }
    }
    expect(bad).toBe(0);
    // the gulf is west, the land east
    expect(outerWater(-20000, 0, runs, rect)).toBe(1);
    expect(outerWater(15000, 0, runs, rect)).toBe(0);
    expect(outerWater(LAKHTA.e, LAKHTA.n, runs, rect)).toBe(0);
  });

  it('the land starts at the height of the far ground and rises inland', () => {
    expect(outerHeight(rect.minE, 0, rect, 0.08)).toBeCloseTo(0.08, 6);
    expect(outerHeight(6250, 0, rect, 0.08)).toBeCloseTo(0.08, 6);
    expect(outerHeight(2000, -14500, rect, 0.08)).toBeGreaterThan(40); // Pulkovo heights
    expect(outerHeight(0, 2000, rect, 0.08)).toBeCloseTo(0.08, 6); // inside the data
  });

  it('grid lines pass through the edges of the data and widen outwards', () => {
    const xs = outerAxis(-5000, 6250, -31000, 32000);
    expect(xs[0]).toBe(-31000);
    expect(xs[xs.length - 1]).toBe(32000);
    expect(xs).toContain(-5000);
    expect(xs).toContain(6250);
    for (let k = 1; k < xs.length; k++) expect(xs[k]).toBeGreaterThan(xs[k - 1]);
    const k0 = xs.indexOf(6250);
    expect(xs[k0 + 1] - xs[k0]).toBeLessThan(xs[xs.length - 1] - xs[xs.length - 2]);
  });

  it('the outer land has a hole over the data, faces up and its skirts face the water', () => {
    const size = 256;
    const half = 32000;
    const ce = (rect.minE + rect.maxE) / 2;
    const cn = (rect.minN + rect.maxN) / 2;
    const bounds = { minE: ce - half, maxE: ce + half, minN: cn - half, maxN: cn + half };
    const ras = waterRaster(size, bounds, runs, rect);
    const map = new Uint8Array(size * size * 4);
    for (let k = 0; k < ras.length; k++) map[k * 4] = ras[k] ? 255 : 0;
    const land = buildOuterLand(rect, bounds, map, size, 0.08);
    const m = land.mesh;
    expect(windingAgrees(m).bad).toBe(0);
    expect(land.skirts).toBeGreaterThan(0);
    const P = m.attributes.position;
    const I = m.index;
    const K = m.attributes.aFarGround;
    for (let t = 0; t < I.length; t += 3) {
      if (K[I[t]] !== 0) continue;
      const ce2 = (P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3;
      const cn2 = -(P[I[t] * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3;
      const inside = ce2 > rect.minE + 1 && ce2 < rect.maxE - 1 && cn2 > rect.minN + 1 && cn2 < rect.maxN - 1;
      expect(inside).toBe(false);
    }
  });

  it('edgeRuns finds the water along the edges of the data', () => {
    const ground = (e, n) => (n > 1000 && n < 1400 ? 2 : 0); // a river crossing west to east
    const r = edgeRuns(ground, rect, 5);
    const sides = r.map((x) => x.side).sort();
    expect(sides).toEqual(['east', 'west']);
    for (const x of r) {
      expect(x.a).toBeGreaterThan(990);
      expect(x.b).toBeLessThan(1410);
    }
  });

  it('outerMap makes a square map and the Lakhta Center', () => {
    const res = outerMap({ rect, size: 128, runs, towers: 0 });
    expect(res.map.length).toBe(128 * 128 * 4);
    expect(res.towers).toBe(0);
    let top = 0;
    const P = res.mesh.attributes.position;
    for (let v = 1; v < P.length; v += 3) top = Math.max(top, P[v]);
    expect(top).toBeGreaterThan(450);
    expect(windingAgrees(res.mesh).bad).toBe(0);
  });

  it('Moscow has a river and a city round it, no gulf and no Lakhta Center', async () => {
    await useCity('msk');
    try {
      const box = { minE: -2750, minN: -3250, maxE: 2750, maxN: 2500 };
      expect(outerWater(-20000, 0, [], box)).toBe(0); // no bay in the west
      expect(outerWater(-3798, -91, [], box)).toBe(1); // the Moskva by the Kievsky station
      expect(outerWater(5710, -8081, [], box)).toBe(1); // and by Kolomenskoye
      const res = outerMap({ rect: box, size: 256, runs: [], towers: 0.8 });
      let water = 0;
      for (let k = 0; k < res.map.length; k += 4) water += res.map[k] > 0;
      expect(water / (256 * 256)).toBeLessThan(0.03);
      expect(res.towers).toBeGreaterThan(2000);
      let top = 0;
      const P = res.mesh.attributes.position;
      for (let v = 1; v < P.length; v += 3) top = Math.max(top, P[v]);
      expect(top).toBeLessThan(90);
      expect(outerMap({ rect: box, size: 64, runs: [], towers: 0 }).mesh).toBe(null);
    } finally {
      await useCity('spb');
    }
  });
});
