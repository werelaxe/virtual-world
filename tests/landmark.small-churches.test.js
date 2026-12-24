/**
 * The small Baroque churches (src/cities/spb/landmarks/andrew-cathedral.js, panteleimon-church.js,
 * simeon-anna-church.js): what the photographs fix must stay — the number and the place of the domes, the bell towers, the
 * mapped footprints, one outline at every level, the budgets.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as andrew from '../src/cities/spb/landmarks/andrew-cathedral.js';
import * as threeSaints from '../src/cities/spb/landmarks/andrew-cathedral/three-saints.js';
import * as panteleimon from '../src/cities/spb/landmarks/panteleimon-church.js';
import * as simeon from '../src/cities/spb/landmarks/simeon-anna-church.js';
import * as chapel from '../src/cities/spb/landmarks/simeon-anna-church/chapel.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'andrew-cathedral': andrew, 'panteleimon-church': panteleimon, 'simeon-anna-church': simeon };
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 60000);

/** Highest vertex within `r` metres of an axis. */
function topAt(res, x, z, r) {
  const p = res.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, p[i + 2] - z) < r) y = Math.max(y, p[i + 1]);
  return y;
}

/** The walls keep to the mapped outline: nothing but cornices and steps outside it, and it is filled on every side. */
async function onFootprint(id, osmId, more = 1.8, low = 0.8) {
  const m = MODELS[id];
  const o = outlineOf(frameOf(m.meta, CONST), await loadSidecar('spb', id), osmId);
  const p = out[id].near.main.attributes.position;
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const inside = (x, z) => x > o.bounds.minX - 3 && x < o.bounds.maxX + 3 && z > o.bounds.minZ - 3 && z < o.bounds.maxZ + 3;
  // between the plinth and the eaves of the lowest part (a blank wall has its lowest corners at y = 0)
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] > low && p[i + 1] < 4 && inside(p[i], p[i + 2])) {
    b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 2]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 2]);
  }
  for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[1], b[2] - o.bounds.maxX, b[3] - o.bounds.maxZ]) {
    expect(d).toBeGreaterThan(-0.6);
    expect(d).toBeLessThan(more);
  }
}

describe('andrew-cathedral', () => {
  const at = (lod, [x, z]) => topAt(out['andrew-cathedral'][lod], x, z, 1);

  it('has a dome with four turrets round it and the bell tower before the western front', () => {
    expect(andrew.TURRETS.length).toBe(4);
    for (const lod of LODS) {
      expect(at(lod, andrew.DOME)).toBeCloseTo(andrew.Y.cross, 0);
      expect(at(lod, andrew.TOWER)).toBeCloseTo(andrew.Y.tower, 0);
      for (const t of andrew.TURRETS) expect(at(lod, t)).toBeCloseTo(andrew.Y.turret, 0);
    }
    expect(andrew.TOWER[1]).toBeGreaterThan(Math.max(...andrew.TURRETS.map((t) => t[1])) + 20);
  });

  it('carries the Church of the Three Saints beside it, half as high', () => {
    for (const lod of LODS) expect(topAt(out['andrew-cathedral'][lod], -37.35, 10.9, 2)).toBeCloseTo(threeSaints.CROSS, 0);
  });

  it('stands on the two mapped outlines', async () => {
    for (const id of andrew.meta.replaces) await onFootprint('andrew-cathedral', id);
  });
});

describe('panteleimon-church', () => {
  const at = (lod, x, z, r = 1) => topAt(out['panteleimon-church'][lod], x, z, r);

  it('has one dome on an octagon longer on its axes and a bell tower over the western part', () => {
    const { DOME, TOWER, Y } = panteleimon;
    for (const lod of LODS) {
      expect(at(lod, ...DOME)).toBeCloseTo(Y.cross, 0);
      expect(at(lod, ...TOWER)).toBeCloseTo(Y.tower, 0);
      // nothing else as high as the cornices of the two
      const p = out['panteleimon-church'][lod].main.attributes.position;
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 14.2) expect(Math.min(Math.hypot(p[i] - DOME[0], p[i + 2] - DOME[1]), Math.hypot(p[i] - TOWER[0], p[i + 2] - TOWER[1]))).toBeLessThan(6.6);
    }
    expect(TOWER[1] - DOME[1]).toBeGreaterThan(20);
  });

  it('lifts a pediment over each arm of the transept and a gable over the apse', () => {
    const { DOME, APSE } = panteleimon;
    for (const lod of LODS) {
      for (const s of [-1, 1]) expect(Math.abs(at(lod, DOME[0] + s * 8.6, DOME[1], 0.7) - 12)).toBeLessThan(0.4);
      expect(Math.abs(at(lod, APSE[0], APSE[1] - 4.9, 0.7) - 11.7)).toBeLessThan(0.4);
    }
  });

  it('stands on the mapped outline', () => onFootprint('panteleimon-church', panteleimon.OSM_ID, 1.8, -0.01));
});

describe('simeon-anna-church', () => {
  const at = (lod, x, z, r = 1) => topAt(out['simeon-anna-church'][lod], x, z, r);

  it('has one dome over the block and a bell tower with a spire at the western end', () => {
    const { DOME, TOWER, Y } = simeon;
    for (const lod of LODS) {
      expect(at(lod, ...DOME)).toBeCloseTo(Y.cross, 0);
      expect(at(lod, ...TOWER)).toBeCloseTo(Y.tower, 0);
      const p = out['simeon-anna-church'][lod].main.attributes.position;
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 15.6) expect(Math.min(Math.hypot(p[i] - DOME[0], p[i + 2] - DOME[1]), Math.hypot(p[i] - TOWER[0], p[i + 2] - TOWER[1]))).toBeLessThan(6.7);
    }
    expect(TOWER[1] - DOME[1]).toBeGreaterThan(25);
  });

  it('lifts its cornice into an arch in the middle of the street side and keeps the refectory under a mansard', () => {
    const { Y } = simeon;
    for (const lod of LODS) {
      expect(Math.abs(at(lod, 12.4, -3.15, 0.8) - Y.arch)).toBeLessThan(0.2);
      expect(at(lod, 12.9, 4.0, 0.7)).toBeCloseTo(Y.block, 0);
      expect(Math.abs(at(lod, 0.3, 13, 0.7) - Y.ridge)).toBeLessThan(0.15);
    }
  });

  it('stands on the mapped outline', () => onFootprint('simeon-anna-church', simeon.OSM_ID, 1.8, -0.01));

  it('has the little domed chapel on the corner before it, lower than the eaves of the block', async () => {
    expect(simeon.meta.replaces).toContain(chapel.OSM_ID);
    for (const lod of LODS) {
      const top = at(lod, ...chapel.CENTRE, 3.4);
      expect(Math.abs(top - chapel.TOP)).toBeLessThan(0.3);
      expect(top).toBeLessThan(simeon.Y.block);
    }
    await onFootprint('simeon-anna-church', chapel.OSM_ID, 1.8, -0.01);
  });
});

describe('all of them', () => {
  it('stay in their budgets, without NaN, at one height on every level', () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const { near, mid, far } = out[id];
      expect(near.tris).toBeLessThan(150000);
      expect(mid.tris).toBeLessThan(near.tris / 5);
      expect(far.tris).toBeLessThan(2500);
      expect(m.meta.midTo).toBeLessThanOrEqual(900);
      for (const r of [near, mid, far]) {
        expect(r.main.attributes.position.every(Number.isFinite)).toBe(true);
        expect(r.main.attributes.normal.every(Number.isFinite)).toBe(true);
        expect(Math.abs(r.bounds[4] - near.bounds[4])).toBeLessThan(0.3);
        expect(r.bounds[4]).toBeLessThan(m.meta.height + 1);
      }
      expect(near.collision).toBeTruthy();
    }
  });

  it('have their cards, the same in the source and in the baked copy', () => {
    const src = readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8')).toBe(src);
    const cards = JSON.parse(src);
    for (const [id, m] of Object.entries(MODELS)) {
      expect(cards[id].style).toMatch(/барокко/);
      expect(cards[id].osm).toEqual(m.meta.replaces);
    }
  });
});
