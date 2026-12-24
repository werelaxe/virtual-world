/**
 * The buildings that still stood as plain boxes after the review of wave 19 (src/cities/spb/landmarks/pavlovsky-barracks.js,
 * baltic-station.js, sytny-market.js, imperial-stables.js, resurrection-varshavsky.js): what the
 * photographs fix must stay — the porticoes, the arches, the domes and the towers in their places —, one outline at every
 * level, the budgets, the cards.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as barracks from '../src/cities/spb/landmarks/pavlovsky-barracks.js';
import * as baltic from '../src/cities/spb/landmarks/baltic-station.js';
import * as sytny from '../src/cities/spb/landmarks/sytny-market.js';
import * as stables from '../src/cities/spb/landmarks/imperial-stables.js';
import * as resurrection from '../src/cities/spb/landmarks/resurrection-varshavsky.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = {
  'pavlovsky-barracks': barracks, 'baltic-station': baltic, 'sytny-market': sytny,
  'imperial-stables': stables, 'resurrection-varshavsky': resurrection,
};
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 120000);

/** Highest vertex within `r` metres of an axis. */
function topAt(id, lod, x, z, r) {
  const p = out[id][lod].main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, p[i + 2] - z) < r) y = Math.max(y, p[i + 1]);
  return y;
}

/** Is there a vertex in the box? */
function has(id, lod, [x0, x1], [y0, y1], [z0, z1]) {
  const p = out[id][lod].main.attributes.position;
  for (let i = 0; i < p.length; i += 3) if (p[i] > x0 && p[i] < x1 && p[i + 1] > y0 && p[i + 1] < y1 && p[i + 2] > z0 && p[i + 2] < z1) return true;
  return false;
}

describe('pavlovsky-barracks', () => {
  it('has twelve columns over eleven arches in the middle and six at either end', () => {
    expect(barracks.PORTICOES.map((p) => p.n + 1)).toEqual([12, 6, 6]);
    for (const p of barracks.PORTICOES) for (let i = 0; i <= p.n; i++) {
      const x = p.x + (i - p.n / 2) * p.bw;
      // a shaft half way up, before the wall of the front (z = 60)
      expect(has('pavlovsky-barracks', 'near', [x - 0.75, x + 0.75], [7, 16.5], [60.4, 63.5]), `column at ${x}`).toBe(true);
    }
  });
});

describe('baltic-station', () => {
  it('has the great gable behind the gallery and a tower on either side of it', () => {
    const { Y } = baltic;
    for (const lod of LODS) {
      expect(topAt('baltic-station', lod, 0, 42.6, 1.6)).toBeGreaterThan(Y.apex - 0.5);
      for (const s of [-1, 1]) expect(topAt('baltic-station', lod, s * 9.8, 40, 6)).toBeGreaterThan(Y.top - 0.8);
    }
  });
});

describe('sytny-market', () => {
  it('raises the glazed hall over the low front and the gate tower before it', () => {
    const { Y, GATE } = sytny;
    for (const lod of LODS) {
      expect(topAt('sytny-market', lod, GATE.x, 12, 4)).toBeGreaterThan(Y.tower);
      expect(topAt('sytny-market', lod, 20, 14, 7)).toBeLessThan(Y.clear + 0.3);
      expect(out['sytny-market'][lod].bounds[4]).toBeGreaterThan(Y.ridge - 0.2);
    }
  });
});

describe('imperial-stables', () => {
  it('has four columns before a sunk wall of five bays and a low dome over the church', () => {
    const { COLUMNS, BAYS, Y } = stables;
    expect(COLUMNS.length).toBe(4);
    expect(BAYS.length).toBe(5);
    COLUMNS.forEach((x, i) => {
      expect(x).toBeCloseTo((BAYS[i] + BAYS[i + 1]) / 2, 1);
      expect(has('imperial-stables', 'near', [x - 0.7, x + 0.7], [Y.floor + 1, Y.capital], [28.4, 30.6]), `column at ${x}`).toBe(true);
    });
    for (const lod of LODS) {
      const top = topAt('imperial-stables', lod, 0.74, 19.16, 1.2);
      expect(top).toBeGreaterThan(Y.dome);
      expect(top).toBeLessThan(31);
    }
  });
});

describe('resurrection-varshavsky', () => {
  it('has the great dome over the body and the tent of the bells over the western arm, both above sixty metres', () => {
    const { DOME, TOWER, Y } = resurrection;
    expect(TOWER.x - DOME.x).toBeGreaterThan(24);
    for (const lod of LODS) {
      expect(topAt('resurrection-varshavsky', lod, DOME.x, DOME.z, 1)).toBeCloseTo(Y.top, 0);
      expect(topAt('resurrection-varshavsky', lod, TOWER.x, TOWER.z, 1)).toBeCloseTo(Y.cross, 0);
      // the porch before the tower is low
      expect(topAt('resurrection-varshavsky', lod, 34, 0.7, 2.5)).toBeLessThan(12);
    }
  });
});

describe('all of them', () => {
  it('stay in their budgets, without NaN, at one height on every level', () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const { near, mid, far } = out[id];
      expect(near.tris, id).toBeLessThan(150000);
      expect(mid.tris, id).toBeLessThan(near.tris / 5);
      expect(far.tris, id).toBeLessThan(2500);
      expect(m.meta.midTo).toBeGreaterThanOrEqual(500);
      expect(m.meta.midTo).toBeLessThanOrEqual(900);
      for (const r of [near, mid, far]) {
        expect(r.main.attributes.position.every(Number.isFinite), id).toBe(true);
        expect(r.main.attributes.normal.every(Number.isFinite), id).toBe(true);
        expect(Math.abs(r.bounds[4] - near.bounds[4]), id).toBeLessThan(0.3);
        expect(r.bounds[4], id).toBeLessThan(m.meta.height + 1);
        expect(r.bounds[1], id).toBeGreaterThan(-0.05);
      }
      expect(near.collision, id).toBeTruthy();
    }
  });

  it('stand on the mapped outlines', async () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const o = outlineOf(frameOf(m.meta, CONST), await loadSidecar('spb', id), m.meta.replaces[0]);
      const p = out[id].near.main.attributes.position, b = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 1 && p[i + 1] < 7) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 2]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 2]); }
      for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[1], b[2] - o.bounds.maxX, b[3] - o.bounds.maxZ]) {
        expect(d, id).toBeGreaterThan(-0.8);
        expect(d, id).toBeLessThan(2.3);
      }
    }
  });

  it('have their cards, the same in the source and in the baked copy', () => {
    const src = readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8')).toBe(src);
    const cards = JSON.parse(src);
    for (const [id, m] of Object.entries(MODELS)) {
      expect(cards[id], id).toBeTruthy();
      expect(cards[id].osm).toEqual(m.meta.replaces);
      expect(cards[id].text.length).toBeGreaterThan(120);
    }
  });
});
