/**
 * The Warsaw Station on the Obvodny Canal. What the map and the photographs fix must stay: the mapped outline, one portal under one
 * clock turret between two wings of four arches and two pavilions, their heights, the coloured glass in the great arch; and the building
 * is solid all round, the long hall behind the front too.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, Y, FRONT } from '../src/cities/spb/landmarks/warsaw-station.js';
import { HALL } from '../src/cities/spb/landmarks/warsaw-station/hall.js';
import { pictureColor } from '../src/cities/spb/landmarks/warsaw-station/glass.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'], id = 'warsaw-station';
const out = {};
let shed, head;

beforeAll(async () => {
  for (const lod of LODS) out[lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  shed = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', id), meta.replaces[0]);
  head = shed.parts.find((p) => p.ring.length > 8);
}, 120000);

if (process.env.LM_LOG) beforeAll(() => { for (const l of LODS) console.log(l, out[l].tris, out[l].bounds.map((v) => +v.toFixed(1)).join(' ')); });

/** The highest vertex of the model over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** Does a walk from `p` to `q` (plan points) at the height `y` meet a wall that stops it? */
function blocked(p, q, y = 1) {
  const a = Math.PI - (meta.facing * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), turned = ([x, z]) => [x * c + z * s, -x * s + z * c];
  const f = frameOf(meta, CONST), t = out.near.collision.segs, A = turned(p), B = turned(q);
  const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  for (let i = 0; i < t.length; i += 6) {
    if (t[i + 4] - f.y > y || t[i + 5] - f.y < y) continue;
    const C = [t[i], t[i + 1]], D = [t[i + 2], t[i + 3]];
    if (side(A, B, C) * side(A, B, D) < 0 && side(C, D, A) * side(C, D, B) < 0) return true;
  }
  return false;
}

describe('the Warsaw Station', () => {
  it('covers the mapped head and train shed and only them, at every level', () => {
    const r = [shed.ring, head.ring].flat(), xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    for (const lod of LODS) {
      const b = out[lod].bounds;
      for (const d of [Math.min(...xs) - b[0], b[3] - Math.max(...xs), Math.min(...zs) - b[2], b[5] - Math.max(...zs)]) {
        expect(d, lod).toBeGreaterThan(-0.3);
        expect(d, lod).toBeLessThan(1.3); // cornices, porches
      }
      expect(b[4], lod).toBeLessThan(meta.height + 0.5);
      expect(b[1], lod).toBeLessThan(-0.15);
    }
  });

  it('the front stands on the mapped corners', () => {
    const near = (x, z) => Math.min(...head.ring.map((p) => Math.hypot(p[0] - x, p[1] - z)));
    for (const s of [-1, 1]) {
      expect(near(s * FRONT.gate, FRONT.gateZ)).toBeLessThan(0.15);
      expect(near(s * FRONT.gate, 0)).toBeLessThan(0.2);
      expect(near(s * FRONT.pav[1], FRONT.pavZ)).toBeLessThan(0.4);
    }
    expect(FRONT.wing.length).toBe(4);
  });

  it('one turret in the middle, low pavilions at the ends', () => {
    for (const lod of LODS) {
      const r = out[lod];
      expect(topOver(r, -0.5, 0.5, 1, 2.2), lod).toBeCloseTo(Y.mast, 0);
      for (const s of [-1, 1]) {
        const at = (a, b, z0, z1) => topOver(r, Math.min(s * a, s * b), Math.max(s * a, s * b), z0, z1);
        expect(at(20.7, 27.4, -6.8, 0.9), lod).toBeGreaterThan(Y.parapet - 0.1);
        expect(at(20.7, 27.4, -6.8, 0.9), lod).toBeLessThan(Y.parapet + 0.6);
        expect(at(7, 19, -0.5, 1), lod).toBeLessThan(Y.eave + 0.1); // nothing stands on the eaves of the wings
      }
      expect(topOver(r, -12, 14, -286, -8), lod).toBeCloseTo(HALL.ridge, 0);
    }
  });

  it('the great arch holds a picture of many colours below a green fan', () => {
    const seen = new Set();
    for (let u = 0.05; u < 1; u += 0.1) for (let v = 0.05; v < 1; v += 0.1) seen.add(pictureColor(u, v));
    expect(seen.size).toBeGreaterThan(14);
    for (const v of [0, 0.5, 1]) for (const u of [0, 0.5, 1]) expect(pictureColor(u, v)).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('nobody walks through the front, the long sides or the end', () => {
    for (const x of [-25, -12, -3, 0, 3, 12, 25]) expect(blocked([x, 9], [x, -3]), `front ${x}`).toBe(true);
    for (const z of [-3, -12, -40, -90, -115, -160, -210, -260]) {
      expect(blocked([45, z], [15, z]), `west ${z}`).toBe(true);
      expect(blocked([-45, z], [-15, z]), `east ${z}`).toBe(true);
    }
    expect(blocked([2, -295], [2, -280])).toBe(true);
    // the pavement in front stays free
    expect(blocked([-40, 7], [40, 7])).toBe(false);
  });

  it('stays in the budget', () => {
    const { near, mid, far } = out;
    expect(near.tris).toBeLessThan(300000);
    expect(mid.tris).toBeLessThan(near.tris / 5);
    expect(far.tris).toBeLessThan(2500);
  });

  it('has a card, the same in the source and in the baked data', () => {
    const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}/landmarks-info.json`, import.meta.url), 'utf8'));
    const a = read('cities/spb'), b = read('public/data/spb');
    expect(a[id].text.length).toBeGreaterThan(80);
    expect(a[id].osm).toEqual(meta.replaces);
    expect(b[id]).toEqual(a[id]);
  });
});
