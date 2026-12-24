/**
 * The Mertens House on Nevsky and the House with Towers on Leo Tolstoy Square. What the photographs and the map fix must
 * stay: the number and the pace of the bays, the mapped footprint without a gap at the neighbours, the measured heights, one
 * outline at every level; people walk through the gateway to the yard and nobody walks through a wall.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as mertens from '../src/cities/spb/landmarks/mertens-house.js';
import * as towers from '../src/cities/spb/landmarks/house-with-towers.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'mertens-house': mertens, 'house-with-towers': towers };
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

describe('the Mertens House and the House with Towers', () => {
  it('cover the mapped buildings and only them, at every level', () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const o = plans[id].bounds;
      for (const lod of LODS) {
        const b = out[id][lod].bounds;
        for (const d of [o.minX - b[0], b[3] - o.maxX, o.minZ - b[2], b[5] - o.maxZ]) {
          expect(d, `${id} ${lod}`).toBeGreaterThan(-0.3);
          expect(d, `${id} ${lod}`).toBeLessThan(1.8); // cornices and the bases of the columns
        }
        expect(b[4], `${id} ${lod}`).toBeLessThan(m.meta.height + 2.5);
        expect(b[1], `${id} ${lod}`).toBeLessThan(-0.15); // the walls go below the pavement
      }
    }
  });

  it('the front of Mertens: three arches on a module of 4.78 m, the measured heights at every level', () => {
    const r = out['mertens-house'];
    for (const lod of LODS) {
      expect(Math.abs(topOver(r[lod], -16, 16, -0.5, 0.4) - 26.02), lod).toBeLessThan(0.1);
      // the capitals' cornices stand over the columns at one and three modules
      for (const x of [-4.78, 4.78]) expect(topOver(r[lod], x - 1.3, x + 1.3, 0.75, 1.4), lod).toBeGreaterThan(14.1);
      // between them, in front of the glass, nothing stands out but the consoles over the arches
      for (const x of [-9.56, 0, 9.56]) expect(topOver(r[lod], x - 0.55, x + 0.55, 0.4, 1.2), lod).toBeGreaterThan(20.4);
    }
  });

  it('Mertens: people walk in through the western gateway to the yard; the shops and the columns stop them', () => {
    const id = 'mertens-house';
    expect(blocked(id, [7.3, 3], [7.3, -8])).toBe(false);
    for (const x of [-9.56, 0, 9.56, 4.78]) expect(blocked(id, [x, 3], [x, -4]), `x = ${x}`).toBe(true);
    expect(blocked(id, [13, 3], [13, -4])).toBe(true);
  });

  it('the House with Towers: two equal hexagons 39 m high beside a lower front, eleven axes on Leo Tolstoy Street', () => {
    const r = out['house-with-towers'], { T, Y, AXIS, SOUTH, NORTH } = towers;
    for (const lod of LODS) {
      for (const s of [-1, 1]) {
        const y = topOver(r[lod], s * T.x - 4.4, s * T.x + 4.4, -4.6, 3.4);
        expect(y, lod).toBeGreaterThan(Y.tower - 0.05);
        expect(y, lod).toBeLessThan(39.1);
      }
      // the balustrade between them, eight metres lower
      expect(Math.abs(topOver(r[lod], ...(lod === 'far' ? [-5.3, 5.3] : [-4.3, 4.3]), -0.3, 0.7) - Y.parapet), lod).toBeLessThan(0.6);
      // the steep roof behind it
      expect(Math.abs(topOver(r[lod], -5.7, 5.7, -4.41, -4.39) - Y.ridge), lod).toBeLessThan(2.1);
    }
    // the corners of the towers stand within 0.9 m of the mapped ones
    const ring = plans['house-with-towers'].ring;
    for (const s of [-1, 1]) for (const p of towers.hexagon(s * T.x, T.s).slice(0, 2)) expect(Math.min(...ring.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(1);
    expect(AXIS.south.length).toBe(11);
    expect(AXIS.south.at(-1)).toBeLessThan(Math.hypot(SOUTH[1][0] - SOUTH[0][0], SOUTH[1][1] - SOUTH[0][1]) - 1);
    expect(AXIS.north.at(-1)).toBeLessThan(Math.hypot(NORTH[1][0] - NORTH[0][0], NORTH[1][1] - NORTH[0][1]) - 1);
  });

  it('the House with Towers: the second arch on Leo Tolstoy Street leads to the yard; portal, feet of the towers and walls stop people', () => {
    const id = 'house-with-towers', { SOUTH: [a, b], AXIS, T } = towers, p = towers.plan({ outline: () => plans[id] });
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (s, o) => [a[0] + u[0] * s - u[1] * o, a[1] + u[1] * s + u[0] * o];
    const mid = (q) => [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], m = mid(p.mouth), g = mid(p.gate);
    expect(blocked(id, at(AXIS.south[2], 3), g)).toBe(false);
    expect(blocked(id, g, m)).toBe(false);
    for (const i of [0, 3, 7]) expect(blocked(id, at(AXIS.south[i], 3), at(AXIS.south[i], -3)), `axis ${i + 1}`).toBe(true);
    expect(blocked(id, [0, 4], [0, -3])).toBe(true);
    for (const s of [-1, 1]) expect(blocked(id, [s * T.x, 5], [s * T.x, T.z])).toBe(true);
    // under the corbels there is room to walk
    expect(blocked(id, [T.x - 2, 2.5], [T.x + 2, 2.5])).toBe(false);
  });

  it('stays in the budget', () => {
    for (const id of Object.keys(MODELS)) {
      const { near, mid, far } = out[id];
      expect(near.tris, id).toBeLessThan(150000);
      expect(mid.tris, id).toBeLessThan(near.tris / 5);
      expect(far.tris, id).toBeLessThan(2500);
      expect(MODELS[id].meta.midTo).toBeLessThanOrEqual(900);
    }
  });

  it('has a card for each, the same in the source and in the baked data', () => {
    const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}/landmarks-info.json`, import.meta.url), 'utf8'));
    const a = read('cities/spb'), b = read('public/data/spb');
    for (const [id, m] of Object.entries(MODELS)) {
      expect(a[id].text.length).toBeGreaterThan(80);
      expect(a[id].osm).toEqual(m.meta.replaces);
      expect(b[id]).toEqual(a[id]);
    }
  });
});
