import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  FLAT_WATER, STEP, UNIT, buildingBase, crossings, cut, cutPatch, cutSoup, decodeRelief, fieldOf, fieldOfPatch, lattice, tilePosts,
} from '../src/world/relief/field.js';
import { decodeVwz } from '../src/core/vwz.js';

/** Small repeatable random numbers. */
function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A grid of 81 x 61 posts with hills, and water in one corner. */
function grid(seed = 5) {
  const r = rng(seed);
  const w = 81;
  const h = 61;
  const data = new Uint16Array(2 * w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = 2 * (j * w + i);
      data[k] = Math.round((150 + 20 * Math.sin(i / 7) + 15 * Math.cos(j / 5) + 3 * r()) / UNIT);
      data[k + 1] = i < 20 && j < 20 ? Math.round((2 + 6 * r()) / UNIT) : 0;
    }
  }
  return { e0: -1000, n0: -750, w, h, data };
}
const G = grid();
const H = (x, z, c = 0) => UNIT * lattice(G.data, G.w, G.h, (x - G.e0) / STEP, (-z - G.n0) / STEP, 2, c);

/** The file format, written the way tools/relief.py does. */
function encode(g) {
  const n = g.w * g.h;
  const channel = (c) => {
    const bytes = Buffer.alloc(2 * n);
    for (let k = 0; k < n; k++) {
      const q = (j, i) => g.data[2 * (j * g.w + i) + c];
      const i = k % g.w;
      const j = (k - i) / g.w;
      const p = j ? (i ? q(j, i - 1) + q(j - 1, i) - q(j - 1, i - 1) : q(j - 1, 0)) : i ? q(0, i - 1) : 0;
      const r = q(j, i) - p;
      const z = r >= 0 ? 2 * r : -2 * r - 1;
      bytes[k] = z & 255;
      bytes[n + k] = z >> 8;
    }
    return bytes.toString('base64');
  };
  return { v: 1, e0: g.e0, n0: g.n0, step: 25, w: g.w, h: g.h, unit: 0.02, land: channel(0), drop: channel(1) };
}

describe('the lattice', () => {
  it('meets the posts, is one plane in each triangle and has no step on any line', () => {
    const a = [0, 10, 20, 50];
    expect(lattice(a, 2, 2, 0, 0)).toBe(0);
    expect(lattice(a, 2, 2, 1, 0)).toBe(10);
    expect(lattice(a, 2, 2, 0, 1)).toBe(20);
    expect(lattice(a, 2, 2, 1, 1)).toBe(50);
    expect(lattice(a, 2, 2, 0.5, 0.5)).toBe(25); // on the diagonal south-west to north-east
    expect(lattice(a, 2, 2, 0.75, 0.25)).toBeCloseTo(0 + 10 * 0.75 + 40 * 0.25, 12);
    expect(lattice(a, 2, 2, 0.25, 0.75)).toBeCloseTo(0 + 20 * 0.75 + 30 * 0.25, 12);
    const r = rng(3);
    for (let k = 0; k < 2000; k++) {
      const x = -900 + 1800 * r();
      const line = Math.round(x / STEP) * STEP;
      const z = -650 + 1300 * r();
      expect(Math.abs(H(line - 1e-7, z) - H(line + 1e-7, z))).toBeLessThan(1e-6);
      expect(Math.abs(H(x, line - 1e-7) - H(x, line + 1e-7))).toBeLessThan(1e-6);
      const d = line - x; // x + d = 25 k
      expect(Math.abs(H(x, d - 1e-7) - H(x, d + 1e-7))).toBeLessThan(1e-6);
    }
  });

  it('goes on level outside, and never gives NaN', () => {
    expect(H(-5000, 0)).toBe(H(-1000, 0));
    expect(H(0, 9000)).toBe(H(0, 750));
    expect(Number.isFinite(H(NaN, NaN))).toBe(true);
  });

  it('reads back the file format', () => {
    const g = decodeRelief(JSON.parse(JSON.stringify(encode(G))));
    expect([g.e0, g.n0, g.w, g.h]).toEqual([G.e0, G.n0, G.w, G.h]);
    expect(g.data).toEqual(G.data);
    expect(() => decodeRelief({ v: 2 })).toThrow(/version/);
    expect(() => decodeRelief({ ...encode(G), step: 10 })).toThrow(/step/);
  });
});

describe('a tile carries its ground', () => {
  const tile = (i, j) => ({ i, j, h: tilePosts(cutPatch(G, i * 250, j * 250, 250, 250), i * 250, j * 250) });

  it('fieldOf gives the numbers of the whole grid in tile-local metres, over the border too', () => {
    const r = rng(9);
    for (const [i, j] of [[0, 0], [-2, 1], [-4, -3], [3, 2]]) {
      const f = fieldOf(JSON.parse(JSON.stringify(tile(i, j))));
      for (let k = 0; k < 500; k++) {
        const x = -299 + 848 * r();
        const z = 299 - 848 * r();
        expect(f.h(x, z)).toBeCloseTo(H(x + i * 250, z - j * 250), 9);
        expect(f.drop(x, z)).toBeCloseTo(H(x + i * 250, z - j * 250, 1), 9);
      }
    }
  });

  it('is null in a flat city, and the same object the second time', () => {
    expect(fieldOf({ i: 0, j: 0 })).toBe(null);
    expect(fieldOf(null)).toBe(null);
    expect(buildingBase({ i: 0 }, { p: [[0, 0, 100, 0, 100, 100]] })).toBe(null);
    const t = tile(0, 0);
    expect(fieldOf(t)).toBe(fieldOf(t));
  });

  it('is small', () => {
    expect(JSON.stringify(tile(0, 0).h).length).toBeLessThan(7000);
  });

  it('a chunk patch serves all its tiles', () => {
    const p = cutPatch(G, -500, 0, 500, 500);
    for (const [i, j] of [[-2, 0], [-1, 0], [-2, 1], [-1, 1]]) expect(tilePosts(p, i * 250, j * 250)).toEqual(tile(i, j).h);
  });

  it('water stands at minus the drop, and at the flat level where there is none', () => {
    const f = fieldOfPatch(cutPatch(G, G.e0, G.n0, 2000, 1500, 0));
    expect(f.waterY(-900, 700)).toBeCloseTo(-H(-900, 700, 1), 9);
    expect(f.waterY(-900, 700)).toBeLessThan(-1.9);
    expect(f.waterY(500, 0)).toBe(FLAT_WATER);
  });

  it('range and ringRange bound the ground', () => {
    const f = fieldOf(tile(0, 0));
    const r = rng(17);
    for (let q = 0; q < 60; q++) {
      const x = 200 * r();
      const z = -200 * r();
      const a = 90 * r();
      const b = 90 * r();
      const [lo, hi] = f.range(x, z - b, x + a, z);
      let min = Infinity;
      let max = -Infinity;
      for (let k = 0; k < 400; k++) {
        const v = f.h(x + a * r(), z - b * r());
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
      expect(lo).toBeLessThanOrEqual(min + 1e-9);
      expect(hi).toBeGreaterThanOrEqual(max - 1e-9);
      expect(hi - lo).toBeLessThan(max - min + 6);
      const ring = [x, z, x + a, z, x + a, z - b, x, z - b];
      const [l2, h2] = f.ringRange(ring);
      expect(l2).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(h2).toBeLessThanOrEqual(hi + 1e-9);
    }
  });

  it('the slope is that of the hill', () => {
    const f = fieldOf(tile(0, 0));
    // at a post the smooth slope is the central difference
    const [gx, gz] = f.grad(100, -100);
    expect(gx).toBeCloseTo((f.h(125, -100) - f.h(75, -100)) / 50, 9);
    expect(gz).toBeCloseTo((f.h(100, -75) - f.h(100, -125)) / 50, 9);
  });
});

/** Every edge of an indexed mesh with the number of triangles on it. */
function edges(index) {
  const m = new Map();
  for (let k = 0; k < index.length; k += 3) {
    for (let q = 0; q < 3; q++) {
      const a = index[k + q];
      const b = index[k + ((q + 1) % 3)];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      m.set(key, (m.get(key) || 0) + 1);
    }
  }
  return m;
}
const crosses = (vals, origin = 0) => {
  const lo = (Math.min(...vals) - origin) / STEP;
  const hi = (Math.max(...vals) - origin) / STEP;
  return Math.ceil(lo + 1e-4) < hi - 1e-4;
};
const area = (P, a, b, c) => {
  const u = [P[3 * b] - P[3 * a], P[3 * b + 1] - P[3 * a + 1], P[3 * b + 2] - P[3 * a + 2]];
  const v = [P[3 * c] - P[3 * a], P[3 * c + 1] - P[3 * a + 1], P[3 * c + 2] - P[3 * a + 2]];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};

describe('cut', () => {
  const f = fieldOf({ h: tilePosts(cutPatch(G, 0, 0, 250, 250), 0, 0) });

  /** A bent strip with a face standing on it, like a kerb: `n` cells across the tile at an angle. */
  function strip(seed) {
    const r = rng(seed);
    const position = [];
    const code = [];
    const uv = [];
    const index = [];
    const n = 7;
    for (let k = 0; k <= n; k++) {
      const x = (250 * k) / n;
      const z = -20 - 180 * r();
      const wide = 4 + 30 * r();
      position.push(x, 0, z, x, 0, z - wide, x, 0.15, z - wide);
      for (let q = 0; q < 3; q++) {
        code.push(7, q);
        uv.push(x / 10, q);
      }
      if (k < n) {
        const a = 3 * k;
        index.push(a, a + 3, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 1, a + 5, a + 2);
      }
    }
    return { attributes: { position: new Float32Array(position), aCode: new Uint8Array(code), uv: new Float32Array(uv) }, index: new Uint16Array(index), count: position.length / 3, triangles: index.length / 3, bounds: [0] };
  }

  it('leaves no triangle across a line, keeps the area and stays closed', () => {
    for (let seed = 1; seed < 40; seed++) {
      const m = strip(seed);
      const c = cut(m, f);
      const P = c.attributes.position;
      let was = 0;
      let is = 0;
      for (let k = 0; k < m.index.length; k += 3) was += area(m.attributes.position, m.index[k], m.index[k + 1], m.index[k + 2]);
      for (let k = 0; k < c.index.length; k += 3) {
        const t = [c.index[k], c.index[k + 1], c.index[k + 2]];
        is += area(P, ...t);
        expect(crosses(t.map((v) => P[3 * v]))).toBe(false);
        expect(crosses(t.map((v) => P[3 * v + 2]))).toBe(false);
        expect(crosses(t.map((v) => P[3 * v] + P[3 * v + 2]))).toBe(false);
      }
      expect(is).toBeCloseTo(was, 2);
      // open edges lie only where the strip had them: their length is the outline
      const len = (mesh) => {
        const Q = mesh.attributes.position;
        let s = 0;
        for (const [key, times] of edges(mesh.index)) {
          expect(times).toBeLessThan(3);
          if (times === 1) {
            const [a, b] = key.split('_').map(Number);
            s += Math.hypot(Q[3 * a] - Q[3 * b], Q[3 * a + 1] - Q[3 * b + 1], Q[3 * a + 2] - Q[3 * b + 2]);
          }
        }
        return s;
      };
      expect(len(c)).toBeCloseTo(len(m), 2);
      expect(c.count).toBe(P.length / 3);
      expect(c.attributes.aCode.length).toBe(c.count * 2);
      for (let v = 0; v < c.count; v++) expect(c.attributes.aCode[2 * v]).toBe(7);
      for (let v = 0; v < c.count; v++) expect(c.attributes.uv[2 * v]).toBeCloseTo(P[3 * v] / 10, 3);
      expect(c.bounds).toEqual([0]);
    }
  });

  it('every cut triangle lies in one plane of the ground', () => {
    const c = cut(strip(4), f);
    const P = c.attributes.position;
    const r = rng(2);
    for (let k = 0; k < c.index.length; k += 3) {
      const [a, b, d] = [c.index[k], c.index[k + 1], c.index[k + 2]];
      const u = r();
      const v = r() * (1 - u);
      const at = (o) => P[3 * a + o] * (1 - u - v) + P[3 * b + o] * u + P[3 * d + o] * v;
      const drawn = f.h(P[3 * a], P[3 * a + 2]) * (1 - u - v) + f.h(P[3 * b], P[3 * b + 2]) * u + f.h(P[3 * d], P[3 * d + 2]) * v;
      expect(Math.abs(drawn - f.h(at(0), at(2)))).toBeLessThan(2e-4);
    }
  });

  it('hands back what needs nothing', () => {
    const m = { attributes: { position: new Float32Array([1, 0, -1, 20, 0, -1, 20, 0, -10]) }, index: new Uint16Array([0, 1, 2]) };
    expect(cut(m, f)).toBe(m);
    expect(cut(m, null)).toBe(m);
    expect(cut(null, f)).toBe(null);
  });

  it('a soup is cut the same way', () => {
    const verts = [3, 0, -4, 9, 180, 0, -30, 9, 120, 0, -210, 9];
    const c = cutSoup(verts, 4, 0, 2, f);
    let s = 0;
    for (let k = 0; k < c.length; k += 12) {
      const t = [k, k + 4, k + 8];
      expect(crosses(t.map((o) => c[o]))).toBe(false);
      expect(crosses(t.map((o) => c[o + 2]))).toBe(false);
      expect(crosses(t.map((o) => c[o] + c[o + 2]))).toBe(false);
      for (const o of t) expect(c[o + 3]).toBeCloseTo(9, 9);
      s += Math.abs((c[k + 4] - c[k]) * (c[k + 10] - c[k + 2]) - (c[k + 8] - c[k]) * (c[k + 6] - c[k + 2])) / 2;
    }
    expect(s).toBeCloseTo(Math.abs(177 * -206 - 117 * -26) / 2, 4);
  });

  it('crossings of a line', () => {
    expect(crossings(0, 0, 100, 0, f)).toEqual([0.25, 0.5, 0.75]); // the diagonals run through the posts
    const t = crossings(10, -10, 60, -10, f);
    expect(t.map((v) => 10 + 50 * v)).toEqual([25, 35, 50].map((v) => expect.closeTo(v, 9))); // x = 25, x + z = 25, x = 50
    expect(crossings(3, -3, 4, -4, f)).toEqual([]);
  });
});

describe('rigid things', () => {
  it('stay level once the shader has added the ground', () => {
    const f = fieldOf({ h: tilePosts(cutPatch(G, 0, 0, 250, 250), 0, 0) });
    const r = rng(8);
    const p = new Float32Array(3 * 200);
    for (let k = 0; k < p.length; k += 3) {
      p[k] = 250 * r();
      p[k + 1] = 18;
      p[k + 2] = -250 * r();
    }
    f.rigidify(p, 151.2);
    for (let k = 0; k < p.length; k += 3) expect(p[k + 1] + f.h(p[k], p[k + 2])).toBeCloseTo(169.2, 4);
  });

  it('a house stands 0.6 m into the slope with a plinth below, or takes a small slope up', () => {
    const tile = { h: tilePosts(cutPatch(G, 0, 0, 250, 250), 0, 0) };
    const f = fieldOf(tile);
    const b = { p: [[2000, 2000, 9000, 2000, 9000, 9000, 2000, 9000]] };
    const s = buildingBase(tile, b);
    const [lo, hi] = f.ringRange([20, -20, 90, -20, 90, -90, 20, -90]);
    expect(s.plinth).toBe(true);
    expect(s.base).toBeCloseTo(hi - 0.6, 9);
    expect(s.base + s.foot).toBeCloseTo(lo - 0.3, 9);
    const small = buildingBase(tile, { p: [[2000, 2000, 2010, 2000, 2010, 2010]] });
    expect(small.plinth).toBe(false);
    expect(small.base).toBe(small.lo);
  });
});

const FILE = 'public/data/msk/relief.vwz';
describe.skipIf(!existsSync(FILE))('the relief of Moscow', () => {
  it('holds the heights of docs/design/relief.md §2.3', async () => {
    const g = decodeRelief(await decodeVwz(readFileSync(FILE)));
    const m = JSON.parse(readFileSync('public/data/msk/manifest.json', 'utf8'));
    expect([m.origin.lat, m.origin.lon]).toEqual([55.7539, 37.6208]); // the origin the lattice was made for
    const at = (e, n, c = 0) => UNIT * lattice(g.data, g.w, g.h, (e - g.e0) / STEP, (n - g.n0) / STEP, 2, c);
    expect(at(-60, 30)).toBeCloseTo(144.9, 0); // Red Square
    expect(at(-168, -386)).toBeCloseTo(145, -0.5); // Borovitsky hill, surveyed
    expect(at(-150, -700) - at(-150, -700, 1)).toBeCloseTo(120, 1); // the river below the Kremlin
    expect(at(-7323, -15179) - at(-60, 30)).toBeGreaterThan(100); // Teply Stan above Red Square
  });
});
