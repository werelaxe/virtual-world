/**
 * The front of Apraksin Dvor on Sadovaya and the Circus on the Fontanka. What the photographs and the map fix must stay: the number
 * and the pace of the bays, the mapped footprint, the measured heights, one outline at every level; people walk behind the arches
 * and under the canopy.
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as apraksin from '../src/cities/spb/landmarks/apraksin-dvor.js';
import * as A from '../src/cities/spb/landmarks/apraksin-dvor/plan.js';
import * as circus from '../src/cities/spb/landmarks/circus.js';
import * as C from '../src/cities/spb/landmarks/circus/plan.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'apraksin-dvor': apraksin, circus };
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 120000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** A plan point of the model in the frame of its collision data (metres round the model's place, axes of the world). */
function turned(id, x, z) {
  const a = Math.PI - (MODELS[id].meta.facing * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** Does a walk from `p` to `q` (plan points) at the height of the knees meet a wall? */
function blocked(id, p, q, y = 0.9) {
  const f = frameOf(MODELS[id].meta, CONST), t = out[id].near.collision.segs, [ax, az] = turned(id, ...p), [bx, bz] = turned(id, ...q);
  const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  for (let i = 0; i < t.length; i += 6) {
    const [cx, cz, dx, dz, y0, y1] = t.slice(i, i + 6);
    if (y0 - f.y > y || y1 - f.y < y) continue;
    if (side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0) return true;
  }
  return false;
}

describe('the fronts on Sadovaya and on Belinsky Square', () => {
  it('Apraksin Dvor: seventeen rough bays, two pavilions and thirty smooth bays on Sadovaya, each part at its own pace', () => {
    const [main, lomonosov, middle, south] = A.FRONTS;
    expect(main.r.length).toBe(17);
    expect(main.p.length).toBe(2);
    expect(main.b.length).toBe(30);
    expect([lomonosov.r.length, middle.b.length, south.b.length]).toEqual([7, 2, 14]);
    for (let i = 1; i < 30; i++) expect(main.b[i] - main.b[i - 1]).toBeCloseTo(4.824, 3);
    expect(main.p[1].s - main.p[0].s).toBeCloseTo(7 * A.R.bay + A.P.w, 6);
    expect(main.b[29] + A.B.bay / 2).toBeLessThan(main.len + 0.05);
    // the fourth arch of the southern part is the mapped way into the yard, at x = 7.5
    expect(Math.abs(main.point(main.pass)[0] - 7.5)).toBeLessThan(0.4);
  });

  it('the Circus: the round wall is one circle under a dome 49.7 m wide, windows in threes', () => {
    const { DOME, ARCS, LINE, RUNS } = C;
    expect(2 * DOME.r).toBeCloseTo(49.7, 6);
    LINE.forEach((p, i) => {
      if (!(RUNS[i] && 'WP'.includes(RUNS[i].kind))) return;
      expect(Math.abs(Math.hypot(p[0] - DOME.x, p[1] - DOME.z) - DOME.wall)).toBeLessThan(0.3);
    });
    for (const a of Object.values(ARCS)) expect(a.kinds.split('P').filter(Boolean).every((s) => s === 'WWW')).toBe(true);
    expect(RUNS.length).toBe(LINE.length - 1);
  });

  it('covers the mapped buildings and only them, at every level', async () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const side = await loadSidecar('spb', id), f = frameOf(m.meta, CONST);
      const boxes = id === 'circus' ? [outlineOf(f, side, 28691685).bounds] : null;
      const ring = id === 'circus' ? null : A.BLOCKS.flat();
      const o = boxes ? boxes[0] : { minX: Math.min(...ring.map((p) => p[0])), maxX: Math.max(...ring.map((p) => p[0])), minZ: Math.min(...ring.map((p) => p[1])), maxZ: Math.max(...ring.map((p) => p[1])) };
      for (const lod of LODS) {
        const b = out[id][lod].bounds;
        for (const d of [o.minX - b[0], b[3] - o.maxX, o.minZ - b[2], b[5] - o.maxZ]) {
          expect(d, `${id} ${lod}`).toBeGreaterThan(-0.6);
          expect(d, `${id} ${lod}`).toBeLessThan(4.8); // cornices; the canopy of the Circus stands 4.5 m out
        }
        expect(b[4], `${id} ${lod}`).toBeLessThan(m.meta.height + 1.5);
        expect(b[1], `${id} ${lod}`).toBeLessThan(-0.15); // the walls go below the pavement
      }
    }
  });

  it('keeps the measured heights at every level', () => {
    const main = A.FRONTS[0], y = main.point(main.p[0].s)[0];
    for (const lod of LODS) {
      const a = out['apraksin-dvor'][lod], c = out.circus[lod];
      expect(Math.abs(topOver(a, 139, 152, -1.45, 0) - A.Y.eave), lod).toBeLessThan(0.8); // the short range behind the lane
      expect(topOver(a, y - 5, y + 5, -9, 1), lod).toBeGreaterThan(A.Y.manse - 0.1);
      // the end of the parapet of the Circus, the lyre, the round wall, the lantern of the dome
      expect(Math.abs(topOver(c, -12.7, -11.7, -13.8, -13) - C.Y.top), lod).toBeLessThan(0.3);
      expect(topOver(c, -0.9, 0.9, -1.4, 0.2), lod).toBeGreaterThan(21.8);
      expect(topOver(c, -0.9, 0.9, -1.4, 0.2), lod).toBeLessThan(22.6);
      expect(topOver(c, -8, 5, -42, -29), lod).toBeGreaterThan(25);
    }
  });

  it('lets people walk behind the arches of Sadovaya, in through any arch and through the house; the piers and the shops stop them', () => {
    const main = A.FRONTS[0], id = 'apraksin-dvor', depth = -(A.WALK.wall + A.WALK.back) / 2, at = (s, z) => main.point(s, z);
    // along the walk, from the first bay of the northern part to the steps of the southern one, and on over them
    expect(blocked(id, at(8, depth), at(main.up - 1.2, depth))).toBe(false);
    expect(blocked(id, at(main.up + 0.2, depth), at(main.len - 2, depth))).toBe(false);
    for (const s of [...main.r, ...main.b.filter((v) => v < main.up)]) expect(blocked(id, at(s, 2), at(s, depth)), `arch at ${s}`).toBe(false);
    // a pier between two arches, the shop front at the back
    expect(blocked(id, at(main.r[1] + A.R.bay / 2, 2), at(main.r[1] + A.R.bay / 2, depth))).toBe(true);
    expect(blocked(id, at(main.r[1], depth), at(main.r[1], -8))).toBe(true);
    // the way into the yard
    expect(blocked(id, at(main.pass, 2), at(main.pass - 1, -21))).toBe(false);
  });

  it('lets people stand under the canopy of the Circus and nobody through its wall', () => {
    expect(blocked('circus', [0, 9], [0, 0.4])).toBe(false);
    expect(blocked('circus', [-11.5, 2], [11.5, 2])).toBe(false);
    expect(blocked('circus', [0, 2], [0, -3])).toBe(true);
    expect(blocked('circus', [C.CANOPY.posts[0] - 0.02, 6], [C.CANOPY.posts[0] - 0.02, 2])).toBe(true); // a post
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
    const read = (f) => fs.readFileSync(new URL(`../${f}/landmarks-info.json`, import.meta.url), 'utf8');
    const a = JSON.parse(read('cities/spb')), b = JSON.parse(read('public/data/spb'));
    for (const [id, m] of Object.entries(MODELS)) {
      expect(a[id].text.length).toBeGreaterThan(80);
      expect(a[id].osm).toEqual(m.meta.replaces);
      expect(b[id]).toEqual(a[id]);
    }
  });
});
