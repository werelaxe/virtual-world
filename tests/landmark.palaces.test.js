/**
 * Two palaces: the Fountain House of the Sheremetevs (src/cities/spb/landmarks/sheremetev-palace.js) and, at the end, the mansion of
 * Matilda Kshesinskaya (kshesinskaya-mansion.js). What the photographs fix must stay: the
 * nineteen axes, the pediments and the attic, the fence with its gate in place of the mapped one, the mapped footprint, the budgets.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as palace from '../src/cities/spb/landmarks/sheremetev-palace.js';
import { FRONTS, PITCH, RING, Y, GATE, FENCE, RANGE, len } from '../src/cities/spb/landmarks/sheremetev-palace/plan.js';
import * as mansion from '../src/cities/spb/landmarks/kshesinskaya-mansion.js';
import * as plan from '../src/cities/spb/landmarks/kshesinskaya-mansion/plan.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const out = {}, house = {};

beforeAll(async () => {
  for (const lod of LODS) out[lod] = await buildLandmark({ city: 'spb', id: 'sheremetev-palace', lod, constants: CONST, collision: lod === 'near' });
  for (const lod of LODS) house[lod] = await buildLandmark({ city: 'spb', id: 'kshesinskaya-mansion', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex inside a box of the plan. */
function topIn(res, x0, x1, z0, z1) {
  const p = res.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] > x0 && p[i] < x1 && p[i + 2] > z0 && p[i + 2] < z1) y = Math.max(y, p[i + 1]);
  return y;
}

describe('sheremetev-palace', () => {
  it('has nineteen axes in the front: 3 + 4 + 5 + 4 + 3, one pitch, pilasters round the parts that step forward', () => {
    const F = FRONTS.find((f) => f.id === 'main'), xs = F.up.map(([x]) => x);
    expect(xs.length).toBe(19);
    for (let i = 1; i < 19; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(PITCH, 6);
    expect(xs[9]).toBeCloseTo(len(F.a, F.b) / 2, 1);
    expect(F.out.map(([a, b]) => xs.filter((x) => x > a && x < b).length)).toEqual([3, 5, 3]);
    expect(F.up.map(([, k]) => k).join('')).toBe('AAABBBBCCCCCBBBBAAA');
    expect(F.pil.length).toBe(14);
  });

  it('lifts a round pediment over the attic, triangles over the sides, lower round ones over the wings', () => {
    for (const lod of LODS) {
      expect(Math.abs(topIn(out[lod], -1, 1, -1, 0.8) - Y.arch)).toBeLessThan(0.25);
      for (const s of [-1, 1]) {
        expect(Math.abs(topIn(out[lod], s * 20 - 0.6, s * 20 + 0.6, 0, 0.8) - 13.9)).toBeLessThan(0.25);
        expect(Math.abs(topIn(out[lod], s * 39.5 - 0.6, s * 39.5 + 0.6, -13.4, -12.6) - 13.4)).toBeLessThan(0.25);
      }
    }
  });

  it('draws the fence and the gate itself, on the mapped line, and leaves a way through', () => {
    const line = [...FENCE.north, ...FENCE.south];
    // every end of the mapped barrier lies in a circle that takes barriers away
    for (const [x, z] of [[-48.01, 49.99], [-28.8, 44.47], [-6.99, 38.19], [0.03, 34.64], [7.24, 34.09], [48.74, 23.25]]) {
      expect(palace.meta.clear.some((c) => c.barriers && Math.hypot(c.x - x, c.z - z) < c.r)).toBe(true);
      expect(Math.min(...line.map((p) => Math.hypot(p[0] - x, p[1] - z)))).toBeLessThan(2.6);
    }
    // the gate rises over the fence; its southern half is open, and so is the passage to Liteyny
    for (const lod of LODS) expect(topIn(out[lod], -0.6, 0.6, GATE.z - 0.5, GATE.z + 0.5)).toBeGreaterThan(5.4);
    const p = out.near.main.attributes.position, ix = out.near.main.index;
    const blocked = (x0, x1, z0, z1) => {
      const at = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [at(ix[i]), at(ix[i + 1]), at(ix[i + 2])], m = [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3);
        if (m[0] > x0 && m[0] < x1 && m[2] > z0 && m[2] < z1 && m[1] > 0.4 && m[1] < 2) return true;
      }
      return false;
    };
    expect(blocked(0.15, 1.2, GATE.z - 0.3, GATE.z + 0.3)).toBe(false);
    expect(blocked(-1.7, 0, GATE.z - 0.3, GATE.z + 0.3)).toBe(true);
    expect(blocked(-55, -49, RANGE.gate.z - 1.4, RANGE.gate.z + 1.4)).toBe(false);
  });

  it('stands on the mapped outline', async () => {
    const o = outlineOf(frameOf(palace.meta, CONST), await loadSidecar('spb', 'sheremetev-palace'), -3801091);
    // the ring of plan.js is the mapped one
    expect(RING.length).toBe(53);
    for (const e of ['minX', 'maxX', 'minZ', 'maxZ']) {
      const v = RING.map((q) => q[e.endsWith('X') ? 0 : 1]);
      expect(Math.abs(o.bounds[e] - (e.startsWith('min') ? Math.min(...v) : Math.max(...v)))).toBeLessThan(0.1);
    }
    // walls between the plinth and the lowest eaves: nowhere more than a pilaster outside it, but the porch, the café, the fence
    const p = out.near.main.attributes.position, b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 1.2 && p[i + 1] < 3.2 && p[i] < 64.5 && p[i + 2] < 32.5) {
      b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 2]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 2]);
    }
    expect(Math.abs(b[0] - o.bounds.minX)).toBeLessThan(0.6);
    expect(Math.abs(b[1] - o.bounds.minZ)).toBeLessThan(0.6);
  });

  it('stays in its budgets, without NaN, at one height on every level', () => {
    const { near, mid, far } = out;
    expect(near.tris).toBeLessThan(300000);
    expect(mid.tris).toBeLessThan(near.tris / 5);
    expect(far.tris).toBeLessThan(2500);
    expect(palace.meta.midTo).toBeLessThanOrEqual(900);
    for (const r of [near, mid, far]) {
      expect(r.main.attributes.position.every(Number.isFinite)).toBe(true);
      expect(r.main.attributes.normal.every(Number.isFinite)).toBe(true);
      expect(Math.abs(r.bounds[4] - near.bounds[4])).toBeLessThan(0.4);
      expect(r.bounds[4]).toBeLessThan(palace.meta.height + 1);
    }
    expect(near.collision).toBeTruthy();
  });

  it('has its card, the same in the source and in the baked copy', () => {
    const src = readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8')).toBe(src);
    const card = JSON.parse(src)['sheremetev-palace'];
    expect(card.style).toMatch(/барокко/);
    expect(palace.meta.replaces).toContain(card.osm[0]);
  });
});

describe('kshesinskaya-mansion', () => {
  it('keeps the unequal rhythm of the front: three windows and two below, two pairs and a balcony window above', () => {
    const F = plan.FRONT;
    expect(F.low.length).toBe(6); // the sixth stands in the turret
    expect(F.up.length).toBe(4);
    expect(F.brackets.length).toBe(5);
    const gap = F.low.slice(1).map(([x, w], i) => x - w / 2 - F.low[i][0] - F.low[i][1] / 2);
    expect(gap[2]).toBeGreaterThan(1.4 * gap[0]); // a wide pier with a tablet between the two groups
    expect(F.french.x).toBeGreaterThan(F.up[3][0] + 2);
    // no opening cuts another one or the edge of the front
    for (const [x, w] of [...F.low, ...F.up]) expect(x - w / 2 > 1.9 && x + w / 2 < F.len - 0.3).toBe(true);
  });

  it('is asymmetrical: turret with its mast over the corner, the house, the low winter garden, the gate tower', () => {
    for (const lod of LODS) {
      const { x, z } = plan.TURRET, r = house[lod];
      expect(Math.abs(topIn(r, x - 1, x + 1, z - 1, z + 1) - plan.Y.spire)).toBeLessThan(0.3);
      expect(topIn(r, -0.3, 0.3, -0.6, 0.6)).toBeGreaterThan(plan.Y.parapet - 0.1);
      expect(topIn(r, -0.3, 0.3, -0.6, 0.6)).toBeLessThan(plan.Y.parapet + 0.6);
      const garden = topIn(r, 25.4, 27, -4.2, -2.6); // the glass vault of the bay stays under the eave of its pavilion
      expect(garden).toBeGreaterThan(plan.LOW.bay.spring);
      expect(garden).toBeLessThan(plan.LOW.pavEave + 0.6);
      expect(Math.abs(topIn(r, 27.5, 33, -97, -88) - plan.TOWER.top)).toBeLessThan(0.4);
    }
  });

  it('leaves the passage under the gate tower open and shuts the wicket', () => {
    const [a, b] = plan.TOWER.ring, L = plan.len(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
    const p = house.near.main.attributes.position, ix = house.near.main.index;
    let inArch = 0, inDoor = 0;
    for (let i = 0; i < ix.length; i += 3) {
      const m = [0, 1, 2].map((j) => (p[ix[i] * 3 + j] + p[ix[i + 1] * 3 + j] + p[ix[i + 2] * 3 + j]) / 3);
      const dx = m[0] - a[0], dz = m[2] - a[1], s = dx * u[0] + dz * u[1], t = dx * n[0] + dz * n[1];
      if (Math.abs(s - plan.TOWER.arch.x) < 1.1 && t > -3 && t < 0.3 && m[1] > 0.2 && m[1] < 3) inArch++;
      if (m[0] > -1.45 && m[0] < -0.45 && m[2] > -0.8 && m[2] < 0 && m[1] > 0.3 && m[1] < 2) inDoor++;
    }
    expect(inArch).toBe(0);
    expect(inDoor).toBeGreaterThan(5);
  });

  it('draws the fence beside the front itself and stands on the mapped outline', async () => {
    for (const [x, z] of [[-15.74, 0.38], [-8.99, 0.22], [-2.08, 0.05], [0, 0]]) expect(mansion.meta.clear.some((c) => c.barriers && Math.hypot(c.x - x, c.z - z) < c.r)).toBe(true);
    // the garden fence at the other side of the turret stays with the barriers
    expect(mansion.meta.clear.some((c) => Math.hypot(c.x - 13.38, c.z - 0.03) < c.r)).toBe(false);
    const o = outlineOf(frameOf(mansion.meta, CONST), await loadSidecar('spb', 'kshesinskaya-mansion'), 43679385);
    const p = house.near.main.attributes.position, b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 6.8) {
      b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 2]); b[2] = Math.max(b[2], p[i]);
    }
    expect(Math.abs(b[0] - o.bounds.minX)).toBeLessThan(0.6);
    expect(Math.abs(b[1] - o.bounds.minZ)).toBeLessThan(0.6);
    expect(Math.abs(b[2] - o.bounds.maxX)).toBeLessThan(0.6);
    expect(plan.RING.length).toBe(59);
  });

  it('stays in its budgets, without NaN, at one height on every level, and has its card', () => {
    const { near, mid, far } = house;
    expect(near.tris).toBeLessThan(150000);
    expect(mid.tris).toBeLessThan(near.tris / 5);
    expect(far.tris).toBeLessThan(2500);
    expect(mansion.meta.midTo).toBeLessThanOrEqual(900);
    for (const r of [near, mid, far]) {
      expect(r.main.attributes.position.every(Number.isFinite)).toBe(true);
      expect(r.main.attributes.normal.every(Number.isFinite)).toBe(true);
      expect(Math.abs(r.bounds[4] - near.bounds[4])).toBeLessThan(0.4);
      expect(r.bounds[4]).toBeLessThan(mansion.meta.height + 1);
    }
    expect(near.collision).toBeTruthy();
    const card = JSON.parse(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'))['kshesinskaya-mansion'];
    expect(card.style).toMatch(/модерн/);
    expect(mansion.meta.replaces).toContain(card.osm[0]);
  });
});
