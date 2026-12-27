// Ground, street paint, banks and the far ground on a hill (docs/design/relief.md §4.6 a, tests §9.3 and §9.5): everything
// is cut along the lattice of the relief, so that what lies on the ground lies in its planes.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { cutPolygon, latticeCrossings, latticePieces } from '../src/world/geom/clip.js';
import { triangulate } from '../src/world/geom/poly.js';
import { buildTerrain } from '../src/world/geom/terrain.js';
import { buildStreet } from '../src/world/roads/street.js';
import { buildEmbankments } from '../src/world/embankments/build.js';
import { simplifyLine } from '../src/world/embankments/shore.js';
import { buildGroundMesh, GROUND_EDGE, GROUND_SKIRT, GROUND_TOP, GROUND_Y, HILL_TOLERANCE } from '../src/world/far/ground.js';
import { UNIT, cutPatch, fieldOf, fieldOfPatch, tilePosts } from '../src/world/relief/field.js';
import { QueryStore } from '../src/world/query.js';
import { Ground } from '../src/world/ground.js';

const CITY = { tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 };
const CELL = 2500; // the lattice in tile centimetres

/** Small repeatable random numbers. */
function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Hills over 5 x 5 km round the origin, steep and rough enough to show any mistake; the river lies 3 to 9 m under the land. */
const HILLS = (() => {
  const r = rng(11);
  const w = 201;
  const data = new Uint16Array(2 * w * w);
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) {
      const k = 2 * (j * w + i);
      data[k] = Math.round((150 + 18 * Math.sin(i / 6) + 14 * Math.cos(j / 5 + i / 9) + 2 * r()) / UNIT);
      data[k + 1] = Math.round((6 + 3 * Math.sin((i + j) / 4)) / UNIT);
    }
  }
  return { e0: -2500, n0: -2500, w, h: w, data };
})();
/** The same, gentle as most of a city is. */
const GENTLE = { ...HILLS, data: HILLS.data.map((v, k) => (k & 1 ? v : 7500 + Math.round((v - 7500) / 12))) };
const onHill = (tile, i, j) => ({ ...tile, h: tilePosts(cutPatch(HILLS, i * 250, j * 250, 250, 250), i * 250, j * 250) });

/** Triangles that cross a line of the lattice (from post 0, 0 of the local frame). */
function crossers(mesh) {
  if (!mesh) return 0;
  const P = mesh.attributes.position;
  const X = mesh.index;
  let bad = 0;
  for (let k = 0; k < X.length; k += 3) {
    const v = [0, 1, 2].map((q) => [P[3 * X[k + q]] / 25, P[3 * X[k + q] + 2] / 25]);
    for (const f of [(p) => p[0], (p) => p[1], (p) => p[0] + p[1]]) {
      const w = v.map(f);
      if (Math.ceil(Math.min(...w) + 1e-5) < Math.max(...w) - 1e-5) {
        bad++;
        break;
      }
    }
  }
  return bad;
}

/** Plan area of the triangles that face up, by a key of their first vertex. */
function areas(mesh, keyOf) {
  const out = {};
  const P = mesh.attributes.position;
  const X = mesh.index;
  for (let k = 0; k < X.length; k += 3) {
    const [a, b, c] = [3 * X[k], 3 * X[k + 1], 3 * X[k + 2]];
    const A = ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2])) / 2;
    if (Math.abs(A) < 1e-9) continue;
    const key = keyOf(X[k]);
    out[key] = (out[key] || 0) + A;
  }
  return out;
}

function chunkTiles(name) {
  const file = fileURLToPath(new URL(`../public/data/spb/chunks/${name}.vwz`, import.meta.url));
  return existsSync(file) ? Object.values(JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')).tiles) : null;
}
const NEVSKY = chunkTiles('0_-1');

describe('a polygon cut along the lattice', () => {
  const area = (v, t) => {
    let s = 0;
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [2 * t[k], 2 * t[k + 1], 2 * t[k + 2]];
      const A = ((v[b] - v[a]) * (v[c + 1] - v[a + 1]) - (v[c] - v[a]) * (v[b + 1] - v[a + 1])) / 2;
      expect(A).toBeGreaterThan(-1e-3);
      s += A;
    }
    return s;
  };
  const length = (rings) => rings.reduce((s, r) => {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]);
    return s;
  }, 0);
  /** Length of the edges with a triangle on one side only: the outline, if nothing gapes and no vertex stands on a bare edge. */
  const open = ({ verts, tris }) => {
    const seen = new Set();
    for (let k = 0; k < tris.length; k += 3) for (let q = 0; q < 3; q++) seen.add(tris[k + q] * 1e6 + tris[k + ((q + 1) % 3)]);
    let s = 0;
    for (const e of seen) {
      const a = Math.floor(e / 1e6);
      const b = e % 1e6;
      if (!seen.has(b * 1e6 + a)) s += Math.hypot(verts[2 * a] - verts[2 * b], verts[2 * a + 1] - verts[2 * b + 1]);
    }
    return s;
  };
  const crosses = ({ verts, tris }) => {
    let bad = 0;
    for (let k = 0; k < tris.length; k += 3) {
      for (const f of [(q) => verts[2 * q], (q) => verts[2 * q + 1], (q) => verts[2 * q] - verts[2 * q + 1]]) {
        const w = [f(tris[k]), f(tris[k + 1]), f(tris[k + 2])];
        if ((Math.floor((Math.min(...w) + 1e-4) / CELL) + 1) * CELL < Math.max(...w) - 1e-4) bad++;
      }
    }
    return bad;
  };
  const whole = [[0, 0, 25000, 0, 25000, 25000, 0, 25000]];

  it('a whole tile is its 200 lattice triangles', () => {
    const c = cutPolygon(whole, CELL);
    expect(c.tris.length / 3).toBe(200);
    expect(c.verts.length / 2).toBe(121);
    expect(area(c.verts, c.tris)).toBeCloseTo(625e6, 0);
  });

  it('keeps area and outline, holes too, and lets no triangle cross a line', () => {
    const r = rng(3);
    for (let t = 0; t < 60; t++) {
      // a star with a hole, somewhere
      const [cx, cy] = [12000 + 6000 * r(), 12000 + 6000 * r()];
      const n = 5 + Math.floor(12 * r());
      const star = (lo, hi, back) => {
        const ring = [];
        for (let k = 0; k < n; k++) {
          const a = ((back ? n - k : k) / n) * 2 * Math.PI;
          const d = lo + (hi - lo) * r();
          ring.push(Math.round(cx + d * Math.cos(a)), Math.round(cy + d * Math.sin(a)));
        }
        return ring;
      };
      const rings = [star(5000, 11000, false), star(500, 3000, true)];
      const plain = triangulate(rings);
      const c = cutPolygon(rings, CELL);
      expect(c).not.toBeNull();
      expect(area(c.verts, c.tris)).toBeCloseTo(area(plain.verts, plain.tris), 0);
      expect(open(c)).toBeCloseTo(length(rings), 0);
      expect(crosses(c)).toBe(0);
    }
  });

  it('two polygons with a common edge get the same points on it', () => {
    const one = cutPolygon([[0, 0, 14000, 0, 9170, 25000, 0, 25000]], CELL);
    const two = cutPolygon([[14000, 0, 25000, 0, 25000, 25000, 9170, 25000]], CELL);
    const edge = [14000, 0, ...latticeCrossings(14000, 0, 9170, 25000, CELL), 9170, 25000];
    expect(edge.length / 2).toBeGreaterThan(10);
    const has = ({ verts }, x, y) => {
      for (let k = 0; k < verts.length; k += 2) if (verts[k] === x && verts[k + 1] === y) return true;
      return false;
    };
    for (let k = 0; k < edge.length; k += 2) {
      expect(has(one, edge[k], edge[k + 1])).toBe(true);
      expect(has(two, edge[k], edge[k + 1])).toBe(true);
    }
    // whichever way it runs
    const back = latticeCrossings(9170, 25000, 14000, 0, CELL);
    const pairs = (a) => Array.from({ length: a.length / 2 }, (_, k) => [a[2 * k], a[2 * k + 1]]);
    expect(pairs(back).reverse()).toEqual(pairs(edge).slice(1, -1));
  });

  it('gives up on an outline that crosses itself (the caller has a second way)', () => {
    expect(latticePieces([[100, 0, 9000, 8000, 9000, 0, 0, 9100]], CELL)).toBeNull();
    // and the ground of such a polygon is still cut
    const t = onHill({ land: [[[100, 0, 9000, 8000, 9000, 0, 0, 9100]]], roads: [], water: [] }, 0, 0);
    expect(crossers(buildTerrain(t, { lod: 'near', i: 0, j: 0, ...CITY }).land)).toBe(0);
  });

  it.runIf(NEVSKY)('the ground of the centre: area, outline, lines', () => {
    let n = 0;
    for (const t of NEVSKY) {
      for (const p of [...(t.land || []), ...[...(t.roads || []), ...(t.water || [])].map((q) => q.p)]) {
        const plain = triangulate(p);
        const c = cutPolygon(p, CELL);
        if (!c) continue;
        n++;
        expect(Math.abs(area(c.verts, c.tris) - area(plain.verts, plain.tris))).toBeLessThan(1500); // 0.15 m2
        expect(crosses(c)).toBe(0);
        // (an outline that touches itself has a seam of its own)
        expect(Math.abs(open(c) - length(p))).toBeLessThan(20);
      }
    }
    expect(n).toBeGreaterThan(100);
  });
});

describe.runIf(NEVSKY)('a tile of the centre on a hill', () => {
  const sample = [NEVSKY.find((t) => t.i === 3 && t.j === -3), NEVSKY.find((t) => t.water && t.water.length && t.bridges && t.bridges.length)];
  const code = (m, stride) => (v) => m.attributes.aGround[stride * v];

  for (const src of sample) {
    const { i, j } = src;
    const o = { i, j, ...CITY };
    const flat = () => structuredClone(src);
    const hill = () => onHill(structuredClone(src), i, j);
    const field = fieldOf(onHill({}, i, j));

    it(`${i}_${j}: ground, water and decks stay what they were, cut on the lattice`, () => {
      for (const lod of ['near', 'mid']) {
        const a = buildTerrain(flat(), { ...o, lod });
        const b = buildTerrain(hill(), { ...o, lod });
        expect(crossers(a.land)).toBeGreaterThan(100);
        for (const part of ['land', 'water', 'bridges']) expect(crossers(b[part])).toBe(0);
        const [x, y] = [areas(a.land, code(a.land, 4)), areas(b.land, code(b.land, 4))];
        expect(Object.keys(y).sort()).toEqual(Object.keys(x).sort());
        // (the bed of the river may lie under more or less of its banks)
        for (const k in x) expect(Math.abs(y[k] - x[k])).toBeLessThan(1);
        if (lod === 'near') expect(b.land.triangles / a.land.triangles).toBeLessThan(1.8);
        expect(b.land.triangles).toBe(b.land.index.length / 3);
        expect(b.land.count).toBe(b.land.attributes.position.length / 3);
        expect(b.query.polys ? b.query.polys.length : 0).toEqual(a.query.polys ? a.query.polys.length : 0);
      }
    });

    it(`${i}_${j}: the paint keeps its area and its levels of detail, and lies in the planes of the ground`, () => {
      const a = buildStreet(flat(), { ...o, density: 1 });
      const b = buildStreet(hill(), { ...o, density: 1 });
      expect(crossers(a.mesh)).toBeGreaterThan(100);
      expect(crossers(b.mesh)).toBe(0);
      expect(b.mesh.triangles / a.mesh.triangles).toBeLessThan(1.8);
      expect(b.stats.levels).toHaveLength(a.stats.levels.length);
      expect(b.stats.levels.reduce((s, n) => s + n, 0)).toBe(b.mesh.index.length);
      const [x, y] = [areas(a.mesh, () => 'all'), areas(b.mesh, () => 'all')];
      expect(Math.abs(y.all - x.all)).toBeLessThan(0.5);
      // level by level: the drawn distance of a piece is that of its level
      let from = [0, 0];
      for (let k = 0; k < a.stats.levels.length; k++) {
        const part = (m, at, n) => areas({ attributes: m.attributes, index: m.index.subarray(at, at + n) }, () => 'all').all || 0;
        expect(Math.abs(part(a.mesh, from[0], a.stats.levels[k]) - part(b.mesh, from[1], b.stats.levels[k]))).toBeLessThan(0.3);
        from = [from[0] + a.stats.levels[k], from[1] + b.stats.levels[k]];
      }
      // the shader lifts the vertices by the hill: inside a triangle that is the hill itself, or paint sinks into the ground
      const P = b.mesh.attributes.position;
      let worst = 0;
      for (let k = 0; k < b.mesh.index.length; k += 3) {
        const v = [0, 1, 2].map((q) => 3 * b.mesh.index[k + q]);
        const x0 = (P[v[0]] + P[v[1]] + P[v[2]]) / 3;
        const z0 = (P[v[0] + 2] + P[v[1] + 2] + P[v[2] + 2]) / 3;
        const lifted = (field.h(P[v[0]], P[v[0] + 2]) + field.h(P[v[1]], P[v[1] + 2]) + field.h(P[v[2]], P[v[2] + 2])) / 3;
        worst = Math.max(worst, Math.abs(lifted - field.h(x0, z0)));
      }
      expect(worst).toBeLessThan(0.002);
    });

    it(`${i}_${j}: the feet stand on the drawn ground at 10 000 points`, () => {
      const terrain = buildTerrain(hill(), { ...o, lod: 'near' });
      const store = new QueryStore(CITY.tileSize);
      store.setGround(i, j, terrain.query, true);
      const ground = new Ground(store, CITY);
      // the triangles that face up, in bins of 5 m
      const P = terrain.land.attributes.position;
      const X = terrain.land.index;
      const bins = Array.from({ length: 2500 }, () => []);
      for (let k = 0; k < X.length; k += 3) {
        const [a, b, c] = [3 * X[k], 3 * X[k + 1], 3 * X[k + 2]];
        const A = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]);
        if (A < 1e-7) continue;
        const cell = (v) => Math.max(0, Math.min(49, Math.floor(v / 5)));
        for (let y = cell(-Math.max(P[a + 2], P[b + 2], P[c + 2])); y <= cell(-Math.min(P[a + 2], P[b + 2], P[c + 2])); y++) {
          for (let x = cell(Math.min(P[a], P[b], P[c])); x <= cell(Math.max(P[a], P[b], P[c])); x++) bins[y * 50 + x].push([a, b, c, A]);
        }
      }
      const r = rng(77);
      const off = [];
      let seen = 0;
      while (seen < 10000) {
        const x = 0.2 + 249.6 * r();
        const n = 0.2 + 249.6 * r();
        seen++;
        const s = ground.surfaceAt(i * 250 + x, -(j * 250 + n), 1);
        if (s.type !== 'land' && s.type !== 'road') continue; // (the bed of the river has its own height on a hill)
        const want = s.y + field.h(x, -n);
        let best = Infinity;
        for (const [a, b, c, A] of bins[Math.floor(n / 5) * 50 + Math.floor(x / 5)]) {
          const wb = ((-n - P[a + 2]) * (P[c] - P[a]) - (x - P[a]) * (P[c + 2] - P[a + 2])) / A;
          const wc = ((P[b + 2] - P[a + 2]) * (x - P[a]) - (P[b] - P[a]) * (-n - P[a + 2])) / A;
          if (wb < -1e-6 || wc < -1e-6 || wb + wc > 1 + 1e-6) continue;
          const y = (v) => P[v + 1] + field.h(P[v], P[v + 2]);
          best = Math.min(best, Math.abs(y(a) * (1 - wb - wc) + y(b) * wb + y(c) * wc - want));
        }
        off.push(best);
      }
      expect(off.length).toBeGreaterThan(5000);
      off.sort((a, b) => a - b);
      // exact but on the kerbs, where the foot is put on the one side or the other within a few centimetres
      expect(off[Math.floor(0.99 * off.length)]).toBeLessThan(0.005);
      expect(off.filter((d) => d > 0.16).length).toBe(0);
    });

    it(`${i}_${j}: the bank is cut too`, () => {
      const a = buildEmbankments(flat(), { ...o, lod: 'near' });
      const b = buildEmbankments(hill(), { ...o, lod: 'near' });
      if (!a.mesh) return;
      expect(crossers(b.mesh)).toBe(0);
      expect(b.stats.posts).toBe(a.stats.posts);
      expect(b.stats.bays).toBe(a.stats.bays);
    });
  }

  it('nothing is cut in a flat city', () => {
    const { i, j } = sample[0];
    const a = buildTerrain(structuredClone(sample[0]), { i, j, ...CITY, lod: 'near' }).land;
    const b = buildTerrain({ ...structuredClone(sample[0]), h: null }, { i, j, ...CITY, lod: 'near' }).land;
    expect(b.index).toEqual(a.index);
    expect(b.attributes).toEqual(a.attributes);
  });
});

describe('the line of a bank', () => {
  it('has a vertex wherever it crosses the lattice, each with the segment it came from', () => {
    const pts = [3, 4, 30, 10, 60, 11, 61, 90];
    const flat = simplifyLine(pts, 0.05);
    const hill = simplifyLine(pts, 0.05, 25);
    expect(flat.pts).toEqual(pts);
    expect(hill.pts.length / 2).toBe(hill.index.length);
    let last = 0;
    for (let k = 0; k < hill.index.length; k++) {
      const [x, y] = [hill.pts[2 * k], hill.pts[2 * k + 1]];
      expect(hill.index[k]).toBeGreaterThanOrEqual(last);
      last = hill.index[k];
      const corner = x === pts[2 * last] && y === pts[2 * last + 1];
      const near = Math.min(...[x, y, x - y].map((v) => Math.abs(v / 25 - Math.round(v / 25))));
      expect(corner || near < 1e-9).toBe(true);
    }
    expect(last).toBe(3);
    expect(hill.index.length).toBe(4 + 2 + 2 + 6);
  });
});

describe('the far ground on hills', () => {
  const rect = { minE: -1750, minN: -1500, maxE: 1750, maxN: 1750 };
  const build = (grid, r = rect, more = {}) => {
    const relief = fieldOfPatch(cutPatch(grid, r.minE, r.minN, r.maxE - r.minE, r.maxN - r.minN, 1));
    return { relief, ...buildGroundMesh({ rect: r, tileSize: 250, relief, ...more }) };
  };
  /** The top: area, edges with one triangle only, farthest from the ground. */
  const top = ({ mesh, relief }) => {
    const P = mesh.attributes.position;
    const K = mesh.attributes.aFarGround;
    const X = mesh.index;
    const seen = new Map();
    let area = 0;
    let n = 0;
    let worst = 0;
    for (let k = 0; k < X.length; k += 3) {
      if (K[X[k]] !== GROUND_TOP) continue;
      n++;
      const v = [0, 1, 2].map((q) => [P[3 * X[k + q]], P[3 * X[k + q] + 2]]);
      const A = ((v[1][1] - v[0][1]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][1] - v[0][1])) / 2;
      expect(A).toBeGreaterThan(0);
      area += A;
      const h = v.map((p) => relief.h(p[0], p[1]));
      for (let a = 0; a <= 4; a++) {
        for (let b = 0; a + b <= 4; b++) {
          const w = [a / 4, b / 4, (4 - a - b) / 4];
          const at = (c) => v[0][c] * w[0] + v[1][c] * w[1] + v[2][c] * w[2];
          worst = Math.max(worst, Math.abs(h[0] * w[0] + h[1] * w[1] + h[2] * w[2] - relief.h(at(0), at(1))));
        }
      }
      for (let q = 0; q < 3; q++) seen.set(`${v[q]}|${v[(q + 1) % 3]}`, Math.hypot(v[q][0] - v[(q + 1) % 3][0], v[q][1] - v[(q + 1) % 3][1]));
    }
    let open = 0;
    for (const [key, l] of seen) if (!seen.has(key.split('|').reverse().join('|'))) open += l;
    return { area, open, n, worst };
  };

  it('covers the data once without gaps, as fine as the hill asks for', () => {
    for (const [grid, lo, hi] of [[HILLS, 50, 200], [GENTLE, 2, 40]]) {
      const g = build(grid);
      const t = top(g);
      expect(t.area).toBeCloseTo(3500 * 3250, 0);
      expect(t.open).toBeCloseTo(2 * (3500 + 3250), 3);
      expect(t.worst).toBeLessThan(HILL_TOLERANCE.inside + 0.6);
      expect(t.n / 182).toBeGreaterThan(lo);
      expect(t.n / 182).toBeLessThanOrEqual(hi);
      expect(g.mesh.attributes.position.filter((v, k) => k % 3 === 1 && v > 0.09)).toHaveLength(0);
    }
  });

  it('a rectangle off the tiles is cut along the whole lattice at its border', () => {
    const r = { minE: -1740, minN: -1500, maxE: 1750, maxN: 1733 };
    const t = top(build(GENTLE, r));
    expect(t.area).toBeCloseTo(3490 * 3233, 0);
    expect(t.open).toBeCloseTo(2 * (3490 + 3233), 3);
  });

  it('the skirts of the shore go down to where the river lies', () => {
    const W = 350;
    const H = 325;
    const alpha = new Uint8Array(W * H).fill(255);
    for (let y = 150; y < 170; y++) for (let x = 0; x < W; x++) alpha[y * W + x] = 0; // a river west-east, 200 m
    const g = build(HILLS, rect, { alpha, width: W, height: H, tolerance: 1 });
    const P = g.mesh.attributes.position;
    const K = g.mesh.attributes.aFarGround;
    let low = 0;
    for (let v = 0; v < K.length; v++) {
      const y = P[3 * v + 1];
      if (K[v] === GROUND_TOP) expect(y).toBeCloseTo(GROUND_Y, 5);
      if (K[v] === GROUND_EDGE) expect(y).toBeLessThan(GROUND_Y + 1e-6);
      if (K[v] !== GROUND_SKIRT || Math.abs(y - GROUND_Y) < 1e-6) continue;
      low++;
      expect(y).toBeCloseTo(-g.relief.drop(P[3 * v], P[3 * v + 2]) - 1, 2);
    }
    expect(low).toBeGreaterThan(200);
    // beside a shore the ground keeps closer to the hill
    expect(top(g).n).toBeGreaterThan(top(build(HILLS)).n);
  });

  it('is what it was without hills', () => {
    const g = buildGroundMesh({ rect, tileSize: 250 });
    const same = buildGroundMesh({ rect, tileSize: 250, relief: null });
    expect(g.mesh.triangles).toBe(14 * 13 * 2 + 8);
    expect(same.mesh).toEqual(g.mesh);
  });
});
