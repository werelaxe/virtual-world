/**
 * The Lidval House and the Stieglitz Museum. What the map and the photographs fix must stay: the mapped footprint at every
 * level, the measured heights, the open court of honour with its gates and passages, the budgets, equal card texts.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as lidval from '../src/cities/spb/landmarks/lidval-house.js';
import * as museum from '../src/cities/spb/landmarks/stieglitz-museum.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'lidval-house': lidval, 'stieglitz-museum': museum };
const out = {}, plans = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
    plans[id] = outlineOf(frameOf(MODELS[id].meta, CONST), await loadSidecar('spb', id), MODELS[id].meta.replaces[0]);
  }
}, 120000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** Does a walk from `p` to `q` (plan points) at the height of the knees meet a wall? */
function blocked(id, p, q, y = 0.7) {
  const a = Math.PI - (MODELS[id].meta.facing * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), turned = ([x, z]) => [x * c + z * s, -x * s + z * c];
  const f = frameOf(MODELS[id].meta, CONST), t = out[id].near.collision.segs, [ax, az] = turned(p), [bx, bz] = turned(q);
  const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  for (let i = 0; i < t.length; i += 6) {
    const [cx, cz, dx, dz, y0, y1] = t.slice(i, i + 6);
    if (y0 - f.y > y || y1 - f.y < y) continue;
    if (side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0) return true;
  }
  return false;
}

/** How far each model reaches past the outline: left, right, back, front (gateway; fence, candelabra). */
const REACH = { 'lidval-house': [1.2, 1.2, 1.2, 4], 'stieglitz-museum': [1.2, 1.2, 1.2, 4.6] };

describe('the Lidval House and the Stieglitz Museum', () => {
  it('cover the mapped buildings and stay near them, at every level', () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const o = plans[id].bounds;
      for (const lod of LODS) {
        const b = out[id][lod].bounds;
        [o.minX - b[0], b[3] - o.maxX, o.minZ - b[2], b[5] - o.maxZ].forEach((d, i) => {
          expect(d, `${id} ${lod} side ${i}`).toBeGreaterThan(-0.3);
          expect(d, `${id} ${lod} side ${i}`).toBeLessThan(REACH[id][i]);
        });
        expect(b[4], `${id} ${lod}`).toBeLessThan(m.meta.height + 2.5);
        expect(b[1], `${id} ${lod}`).toBeLessThan(-0.15);
      }
    }
  });

  it('keep the measured heights at every level', () => {
    const E = lidval.EAVE, Y = museum.Y;
    for (const lod of LODS) {
      const L = out['lidval-house'][lod], S = out['stieglitz-museum'][lod];
      // the great gable of the court, the small ones, the wings
      expect(topOver(L, -2, 2, -24.7, -23)).toBeCloseTo(E.b + 5.5, 0);
      expect(topOver(L, 11.5, 13.7, -24.7, -23)).toBeCloseTo(E.b + 3.6, 0);
      expect(Math.abs(topOver(L, -34, -30, 8, 24) - E.n - 1.6)).toBeLessThan(0.8);
      expect(topOver(L, 18, 52, 10, 26.5)).toBeLessThan(E.s + 5);
      expect(topOver(L, 18, 52, 10, 26.5)).toBeGreaterThan(E.s);
      // pediment, dome, great hall, balustrade
      expect(topOver(S, -7, 7, -10, -7)).toBeGreaterThan(Y.ridge - 0.1);
      expect(Math.abs(topOver(S, -14, 11, -56, -35) - 30.7)).toBeLessThan(0.8);
      if (lod !== 'far') expect(Math.abs(topOver(S, -24, -14, -3.6, -1.5) - Y.attic)).toBeLessThan(0.5);
      expect(topOver(S, -1, 1, -0.5, 1)).toBeGreaterThan(Y.apex);
    }
  });

  it('let people into the court of honour, through the passages and past no wall', () => {
    const id = 'lidval-house', [n, s] = lidval.FENCE.gates;
    for (const q of [n, s]) expect(blocked(id, [q.x, 31], [q.x, 24])).toBe(false);
    expect(blocked(id, [s.x, 24], [s.x, -20])).toBe(false); // up the court
    expect(blocked(id, [0, 31], [0, 24])).toBe(true); // the fence
    expect(blocked(id, [0, -10], [0, -30])).toBe(true); // the back front
    expect(blocked(id, [-8, 0], [-18, 0])).toBe(true);
    expect(blocked(id, [8, 0], [18, 0])).toBe(true);
    expect(blocked(id, [-12, -20.95], [-30, -21.3])).toBe(false);
    expect(blocked(id, [-32.75, -21], [-32.7, -39])).toBe(false);
    expect(blocked(id, [-37, -71.3], [-21.2, -58.0])).toBe(false);
  });

  it('close the front of the museum and leave the gateway beside it open', () => {
    const id = 'stieglitz-museum';
    for (const x of [-30, -20, -9, 0, 9, 20, 29]) expect(blocked(id, [x, 5], [x, -6]), `x ${x}`).toBe(true);
    expect(blocked(id, [-34.6, 4], [-34.6, -9])).toBe(false);
    expect(blocked(id, [-36.4, 4], [-36.4, -5])).toBe(true);
  });

  it('stay inside the budgets', () => {
    for (const id of Object.keys(MODELS)) {
      const t = LODS.map((l) => out[id][l].tris);
      expect(t[0], id).toBeLessThan(300000);
      expect(t[1] / t[0], id).toBeLessThan(0.2);
      expect(t[2], id).toBeLessThan(2500);
    }
  });

  it('have the same card in the sources and in the baked data', () => {
    const a = JSON.parse(fs.readFileSync('cities/spb/landmarks-info.json', 'utf8')), b = JSON.parse(fs.readFileSync('public/data/spb/landmarks-info.json', 'utf8'));
    for (const [id, m] of Object.entries(MODELS)) {
      const find = (j) => j[id];
      expect(find(a), id).toBeTruthy();
      expect(find(b)).toEqual(find(a));
      expect(find(a).osm).toEqual(m.meta.replaces);
      expect(find(a).text.length).toBeGreaterThan(80);
    }
  });
});
