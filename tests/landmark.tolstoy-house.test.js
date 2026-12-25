/**
 * The Tolstoy House between the Fontanka and Rubinshteina Street. What the map and the photographs fix must stay: the outline,
 * the two heights, thirteen axes on the Fontanka, archways in the mapped walls; and one can walk through all three courtyards
 * from the street to the embankment, through the great arch and through the small ones, but not through a wall or a pier.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as house from '../src/cities/spb/landmarks/tolstoy-house.js';
import { ARCH, openings, SIDE, track } from '../src/cities/spb/landmarks/tolstoy-house/passage.js';
import { Y } from '../src/cities/spb/landmarks/tolstoy-house/front.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'], id = 'tolstoy-house';
const out = {};
let outline;

beforeAll(async () => {
  for (const lod of LODS) out[lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  outline = outlineOf(frameOf(house.meta, CONST), await loadSidecar('spb', id), house.meta.replaces[0]);
}, 120000);

function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** How near a walk from `p` to `q` (plan points) at the height of the knees comes to a wall, metres (0: it meets one). */
function clearance(p, q, y = 0.7) {
  const a = Math.PI - (house.meta.facing * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), turned = ([x, z]) => [x * c + z * s, -x * s + z * c];
  const f = frameOf(house.meta, CONST), t = out.near.collision.segs, A = turned(p), B = turned(q);
  const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  const far = (u, v, w) => { const d = [v[0] - u[0], v[1] - u[1]], k = Math.max(0, Math.min(1, ((w[0] - u[0]) * d[0] + (w[1] - u[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))); return Math.hypot(u[0] + d[0] * k - w[0], u[1] + d[1] * k - w[1]); };
  let best = Infinity;
  for (let i = 0; i < t.length; i += 6) {
    if (t[i + 4] - f.y > y || t[i + 5] - f.y < y) continue;
    const C = [t[i], t[i + 1]], D = [t[i + 2], t[i + 3]];
    if (side(A, B, C) * side(A, B, D) < 0 && side(C, D, A) * side(C, D, B) < 0) return 0;
    best = Math.min(best, far(A, B, C), far(A, B, D), far(C, D, A), far(C, D, B));
  }
  return best;
}

if (process.env.LM_LOG) beforeAll(() => { for (const l of LODS) console.log(l, out[l].tris, out[l].bounds.map((v) => +v.toFixed(1)).join(" ")); });
describe('the Tolstoy House', () => {
  it('covers the mapped building and only it, at every level', () => {
    const o = outline.bounds;
    for (const lod of LODS) {
      const b = out[lod].bounds;
      for (const d of [o.minX - b[0], b[3] - o.maxX, o.minZ - b[2], b[5] - o.maxZ]) {
        expect(d, lod).toBeGreaterThan(-0.3);
        expect(d, lod).toBeLessThan(1.8); // balconies, lanterns, cornices
      }
      expect(b[4], lod).toBeLessThan(house.meta.height + 1.5);
      expect(b[1], lod).toBeLessThan(-0.15);
    }
  });

  it('has the archways in the mapped walls', () => {
    const near = (p) => Math.min(...[outline.ring, ...outline.holes].flat().map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
    for (const [n, w] of Object.entries(house.WALLS)) for (const p of [w.a, w.b]) expect(near(p), n).toBeLessThan(0.05);
    // a straight way through every passage: both walls of an archway face each other
    for (const p of house.WAYS) {
      const d = [p.B[0] - p.A[0], p.B[1] - p.A[1]], D = Math.hypot(...d);
      expect(D).toBeGreaterThan(14);
      expect(D).toBeLessThan(17);
      for (const u of [p.ua, p.ub]) expect(Math.abs((d[0] * u[0] + d[1] * u[1]) / D)).toBeLessThan(0.14);
    }
    expect(house.FONTANKA.length).toBe(13);
  });

  it('the street front ends under a mansard, the courtyards are a floor higher', () => {
    for (const lod of LODS) {
      expect(topOver(out[lod], -16, 33, 110.1, 112), lod).toBeLessThan(Y.eave + 1.5);
      expect(topOver(out[lod], -16, 33, 110.1, 112), lod).toBeGreaterThan(Y.eave - 0.4);
      expect(topOver(out[lod], -8, 14, 60, 90), lod).toBeGreaterThan(Y.top - 0.2);
    }
  });

  it('one walks from Rubinshteina Street through the three courtyards to the Fontanka', () => {
    const beyond = (p, q, d) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); return [p[0] + ((p[0] - q[0]) / l) * d, p[1] + ((p[1] - q[1]) / l) * d]; };
    const [w1, w2, w3, w4] = house.WAYS;
    const route = [beyond(w4.A, w4.B, 4), w4.A, w4.B, beyond(w4.B, w4.A, 3), beyond(w3.B, w3.A, 3), w3.B, w3.A, beyond(w3.A, w3.B, 3), beyond(w2.B, w2.A, 3), w2.B, w2.A, beyond(w2.A, w2.B, 3), beyond(w1.B, w1.A, 3), w1.B, w1.A, beyond(w1.A, w1.B, 4)];
    for (let i = 0; i + 1 < route.length; i++) expect(clearance(route[i], route[i + 1]), `leg ${i}`).toBeGreaterThan(1.2);
  });

  it('the small arches are open too, the piers and the walls are not', () => {
    for (const [i, p] of house.WAYS.entries()) {
      const at = track(p), D = Math.hypot(p.B[0] - p.A[0], p.B[1] - p.A[1]);
      for (const s of [-1, 1]) {
        expect(clearance(at(s * SIDE, -2 / D), at(s * SIDE, 1 + 2 / D)), `aisle ${i}`).toBeGreaterThan(0.7);
        expect(clearance(at(s * (ARCH.a + 0.6), -2 / D), at(s * (ARCH.a + 0.6), 2 / D)), `pier ${i}`).toBe(0);
        expect(clearance(at(s * SIDE, 0.5), at(s * (ARCH.half + 1), 0.5)), `wall ${i}`).toBe(0);
        // from the great aisle into the small one between two piers
        const [t0, t1] = openings(p)[1];
        expect(clearance(at(0, (t0 + t1) / 2), at(s * SIDE, (t0 + t1) / 2)), `arcade ${i}`).toBeGreaterThan(0.7);
      }
    }
    for (const x of [-10, 12, 25]) expect(clearance([x, 113], [x, 106])).toBe(0);
  });

  it('the gateway through the light well leads to the yards of Shcherbakov Lane', () => {
    const mid = ([p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [a, b] = house.LANES.map((l) => l.map(mid));
    for (const [p, q] of [[a[0], a[1]], [a[1], b[0]], [b[0], b[1]]]) expect(clearance(p, q)).toBeGreaterThan(0.7);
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
    expect(a[id].osm).toEqual(house.meta.replaces);
    expect(b[id]).toEqual(a[id]);
  });
});
