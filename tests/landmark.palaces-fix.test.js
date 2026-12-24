/**
 * What a review of the palaces against photographs settled must stay: the front of the Beloselsky Palace, the words on
 * the frieze of the Vladimir Cathedral, Dostoevsky by the metro, the posters of the Passage, the bars of the Benois Wing.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { glazingOf } from '../src/world/landmark/glazing.js';
import { cityGardens } from '../src/world/vegetation/gardens.js';
import { rowTrees } from '../src/world/vegetation/classify.js';
import * as school from '../src/cities/spb/landmarks/nakhimov-school.js';
import * as quay from '../src/cities/spb/landmarks/nakhimov-embankment.js';
import * as palace from '../src/cities/spb/landmarks/beloselsky-palace.js';
import * as cathedral from '../src/cities/spb/landmarks/vladimir-cathedral.js';
import * as writer from '../src/cities/spb/landmarks/dostoevsky-monument.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = ['beloselsky-palace', 'vladimir-cathedral', 'dostoevsky-monument', 'nakhimov-embankment'];
const out = {};

beforeAll(async () => {
  for (const id of MODELS) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 60000);

const tris = (r) => r.tris;
const topOf = (r) => { let y = -Infinity; const p = r.main.attributes.position; for (let i = 1; i < p.length; i += 3) y = Math.max(y, p[i]); return y; };

describe('beloselsky-palace', () => {
  it('stays in its budgets, without NaN, at one height on every level', () => {
    const r = out['beloselsky-palace'];
    expect(tris(r.near)).toBeLessThan(240000);
    expect(tris(r.mid)).toBeLessThan(tris(r.near) / 5);
    expect(tris(r.far)).toBeLessThan(2500);
    for (const lod of LODS) {
      expect(r[lod].main.attributes.position.every(Number.isFinite)).toBe(true);
      expect(Math.abs(topOf(r[lod]) - topOf(r.near))).toBeLessThan(1);
    }
    expect(palace.meta.height).toBeGreaterThan(18);
  });
});

describe('vladimir-cathedral', () => {
  it('has the words of its frieze in letters, near and in the middle distance', () => {
    expect(cathedral.FRIEZE).toBe('ВЛАДЫЧИЦА ПРИИМИ МОЛИТВЫ РАБОВ ТВОИХ');
    for (const lod of ['near', 'mid']) expect(out['vladimir-cathedral'][lod].items.some((i) => i.text === cathedral.FRIEZE)).toBe(true);
  });
});

describe('dostoevsky-monument', () => {
  it('sits on its block by the kerb of Bolshaya Moskovskaya, the same height on every level', () => {
    const r = out['dostoevsky-monument'];
    for (const lod of LODS) expect(Math.abs(topOf(r[lod]) - writer.Y.top)).toBeLessThan(0.3);
    expect(tris(r.near)).toBeLessThan(25000);
    expect(tris(r.mid)).toBeLessThan(1200);
    expect(tris(r.far)).toBeLessThan(150);
    expect(writer.meta.clear.length).toBe(1); // the figure of the props system gives way to it
  });

  it('has its card, the same in the source and in the baked copy', () => {
    const a = JSON.parse(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url)));
    const b = JSON.parse(readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url)));
    expect(a['dostoevsky-monument'].name).toBe(writer.meta.name);
    expect(b['dostoevsky-monument']).toEqual(a['dostoevsky-monument']);
  });
});

describe('the embankment before the Nakhimov School', () => {
  it('has granite bollards with chains, within a small budget', () => {
    const r = out['nakhimov-embankment'];
    expect(quay.QUAY.count).toBeGreaterThan(20);
    expect(topOf(r.near)).toBeCloseTo(0.86, 1);
    expect(tris(r.near)).toBeLessThan(12000);
    expect(tris(r.mid)).toBeLessThan(2500);
  });

  it('has its young lindens in one row, clear of the bollards and of the mapped row at the Aurora', () => {
    const rules = cityGardens('spb');
    const all = [];
    for (const [i, j] of [[4, 7], [4, 6], [5, 7]]) for (const t of rowTrees(rules, i, j, 250)) all.push([i * 250 + t.x / 100, j * 250 + t.y / 100, t.h]);
    expect(all.length).toBeGreaterThan(12);
    const f = (school.meta.facing * Math.PI) / 180, { e, n } = school.meta.at;
    const chain = (quay.meta.at.e - e) * Math.sin(f) + (quay.meta.at.n - n) * Math.cos(f);
    expect(chain).toBeCloseTo(23.3, 1);
    for (const [x, y, h] of all) {
      const z = (x - e) * Math.sin(f) + (y - n) * Math.cos(f);
      expect(z).toBeGreaterThan(chain + 1.5);
      expect(z).toBeLessThan(28);
      expect(h).toBeLessThan(9);
      expect(Math.hypot(x - 1192.38, y - 1813.97)).toBeGreaterThan(6);
    }
    expect(rowTrees(rules, 0, 0, 250)).toEqual([]);
  });
});

describe('the glass', () => {
  it('has bars in the Benois Wing and none in a palace', () => {
    expect(glazingOf('benois-wing', {}).grille).toBeGreaterThan(0);
    expect(glazingOf('beloselsky-palace', palace.meta).grille || 0).toBe(0);
  });
});
