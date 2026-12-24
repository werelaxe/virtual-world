/**
 * The landmarks of the Lieutenant Schmidt Embankment (src/cities/spb/landmarks/optina-church.js,
 * mining-institute.js): what the photographs fix must stay — the five domes and their heights, the low apses, the porch
 * across the corner; the twelve columns of the portico, its gable and the two groups — one outline at every level, the
 * mapped footprint, the budgets.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as optina from '../src/cities/spb/landmarks/optina-church.js';
import * as mining from '../src/cities/spb/landmarks/mining-institute.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'optina-church': optina, 'mining-institute': mining };
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 60000);

/** Every vertex of a level as `fn(x, y, z)`. */
function each(res, fn) {
  const p = res.main.attributes.position;
  for (let i = 0; i < p.length; i += 3) fn(p[i], p[i + 1], p[i + 2]);
}

/** Highest vertex within `r` metres of an axis. */
function topAt(res, x, z, r) {
  let y = -Infinity;
  each(res, (a, b, c) => { if (Math.hypot(a - x, c - z) < r) y = Math.max(y, b); });
  return y;
}

/** The widest radius round an axis between two heights, nothing farther out than `max` counted. */
function widest(res, x, z, y0, y1, max) {
  let w = 0;
  each(res, (a, b, c) => { const d = Math.hypot(a - x, c - z); if (b > y0 && b < y1 && d < max) w = Math.max(w, d); });
  return w;
}

describe('budgets', () => {
  for (const id of Object.keys(MODELS)) it(`${id} keeps to its triangles and has a middle distance of its own`, () => {
    const tris = (lod) => out[id][lod].main.index.length / 3;
    expect(tris('near')).toBeLessThan(200000);
    expect(tris('mid')).toBeLessThan(tris('near') / 5);
    expect(tris('far')).toBeLessThan(2500);
    expect(MODELS[id].meta.midTo).toBeGreaterThanOrEqual(500);
    expect(MODELS[id].meta.midTo).toBeLessThanOrEqual(900);
  });
});

describe('optina-church', () => {
  const at = (lod, x, z, r = 1) => topAt(out['optina-church'][lod], x, z, r);
  const { Y, SMALL, APSES } = optina;

  it('has one great dome on a tall drum among four small ones', () => {
    expect(SMALL.length).toBe(4);
    for (const lod of LODS) {
      expect(Math.abs(at(lod, 0, 0) - Y.cross)).toBeLessThan(0.4);
      for (const [x, z] of SMALL) expect(Math.abs(at(lod, x, z) - Y.smallCross)).toBeLessThan(0.4);
      // the bulb is hardly wider than its drum, and twice as wide as a small one
      const bulb = widest(out['optina-church'][lod], 0, 0, 33, 34.2, 7);
      expect(Math.abs(bulb - 5.35)).toBeLessThan(0.3);
      for (const [x, z] of SMALL) expect(Math.abs(widest(out['optina-church'][lod], x, z, 24.8, 26.2, 2.9) - 2.4)).toBeLessThan(0.25);
    }
    // two of the small domes, those away from the river, are gilded
    expect(SMALL.filter((d) => d[2] === 'gold').every((d) => d[1] < 0)).toBe(true);
  });

  it('raises a keel gable on each side between the small domes', () => {
    for (const lod of LODS) for (const [x, z] of [[0, 12.1], [12.1, 0], [0, -12.1], [-12.1, 0]]) expect(Math.abs(at(lod, x, z, 0.9) - Y.gable)).toBeLessThan(0.6);
  });

  it('has a tall middle apse and two low ones, each with its little dome', () => {
    for (const lod of LODS) {
      const [m, s, n] = APSES.map(([x, z]) => at(lod, x, z, 0.8));
      expect(Math.abs(m - 26)).toBeLessThan(0.4);
      expect(Math.abs(s - 20.7)).toBeLessThan(0.4);
      expect(n).toBeCloseTo(s, 3);
    }
  });

  it('sets the porch with its onion across the corner between the wing and the church', () => {
    for (const lod of LODS) expect(Math.abs(at(lod, -12.8, 16.06, 0.8) - 14.9)).toBeLessThan(0.4);
  });

  it('writes the psalm on the gable to the river', () => {
    const said = out['optina-church'].near.items.filter((i) => i.type === 'text').map((i) => i.text).join(' ');
    expect(said).toContain('НАШЕГО И ПОКЛАНЯЙТЕСЯ ПОДНОЖIЮ НОГУ ЕГО');
    expect(said).toContain('ДОМУ ТВОЕМУ ПОДОБАЕТЪ СВЯТЫНЯ');
  });

  it('fills the mapped outline and leaves it only with the porch, the cornices and the steps', async () => {
    const o = outlineOf(frameOf(optina.meta, CONST), await loadSidecar('spb', 'optina-church'), -4164970);
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    each(out['optina-church'].near, (x, y, z) => { if (y > 1.8 && y < 4.5) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } });
    for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[1], b[2] - o.bounds.maxX, b[3] - o.bounds.maxZ]) {
      expect(d).toBeGreaterThan(-0.4);
      expect(d).toBeLessThan(1.2);
    }
  });
});

describe('mining-institute', () => {
  const res = (lod) => out['mining-institute'][lod];
  const { Y, P, COLS } = mining;

  it('stands on twelve columns without bases', () => {
    expect(COLS.length).toBe(12);
    for (const lod of LODS) for (const x of COLS) {
      // thick below, narrower above, a spreading capital; nothing wider at the foot
      const foot = widest(res(lod), x, P.axis, Y.floor - 0.05, Y.floor + 0.4, 0.8), cap = widest(res(lod), x, P.axis, Y.cap - 0.05, Y.cap + 0.05, 1.25);
      expect(Math.abs(foot - 0.735)).toBeLessThan(0.03);
      expect(cap).toBeGreaterThan(1.1);
    }
  });

  it('raises a gable over the whole portico, highest in the middle', () => {
    for (const lod of LODS) {
      const front = (x) => { let y = -Infinity; each(res(lod), (a, b, c) => { if (Math.abs(a - x) < 0.8 && Math.abs(c - P.front - P.out) < 0.3) y = Math.max(y, b); }); return y; };
      expect(Math.abs(front(0) - Y.apex)).toBeLessThan(0.2);
      expect(Math.abs(front(-P.half - P.out) - Y.tip)).toBeLessThan(0.4);
      expect(front(P.half + P.out)).toBeCloseTo(front(-P.half - P.out), 1);
    }
  });

  it('puts a group on each podium, over twice as high as a man', () => {
    for (const lod of LODS) for (const s of [-1, 1]) {
      let top = -Infinity; // the cornice of the portico hangs far above
      each(res(lod), (x, y, z) => { if (y < 9 && Math.hypot(x - s * 18.35, z - 2.95) < 1.6) top = Math.max(top, y); });
      expect(top).toBeGreaterThan(Y.floor + 3.9);
      expect(top).toBeLessThan(Y.floor + 5.2);
    }
  });

  it('follows the mapped outline; only the portico with its steps stands before it', async () => {
    const o = outlineOf(frameOf(mining.meta, CONST), await loadSidecar('spb', 'mining-institute'), -2902646);
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    each(res('near'), (x, y, z) => { if (y > 1.9 && y < 9) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } });
    expect(Math.abs(b[0] - o.bounds.minX)).toBeLessThan(0.9);
    expect(Math.abs(b[1] - o.bounds.minZ)).toBeLessThan(0.9);
    expect(Math.abs(b[2] - o.bounds.maxX)).toBeLessThan(0.9);
    expect(b[3] - o.bounds.maxZ).toBeLessThan(P.stand);
  });
});
