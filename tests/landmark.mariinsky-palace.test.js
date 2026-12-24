/**
 * Мариинский дворец (src/cities/spb/landmarks/mariinsky-palace.js): what the photographs fix must stay: the bays and the
 * supports of the front, the measured heights, the mapped footprint, the same outline at every level, and a porch that
 * can be walked and driven through.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta } from '../src/cities/spb/landmarks/mariinsky-palace.js';
import { AXES, ARCHES, PAVILIONS, REAR, RECESS, RIS, RUN, STREET, Y } from '../src/cities/spb/landmarks/mariinsky-palace/plan.js';
import { supports } from '../src/cities/spb/landmarks/mariinsky-palace/front.js';
import { RAMP } from '../src/cities/spb/landmarks/mariinsky-palace/porch.js';
import { CHIMNEYS } from '../src/cities/spb/landmarks/mariinsky-palace/roof.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'mariinsky-palace', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** Height of the walkable surfaces of the collision mesh under a local point, bottom to top. */
function floorsAt(x, z) {
  const f = frameOf(meta, CONST), t = out.near.collision.tris, found = [];
  const a = (meta.facing * Math.PI) / 180, c = Math.cos(Math.PI - a), s = Math.sin(Math.PI - a);
  const X = x * c + z * s, Z = -x * s + z * c;
  for (let i = 0; i < t.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(i, i + 9), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (X - cx) + (cx - bx) * (Z - cz)) / d, v = ((cz - az) * (X - cx) + (ax - cx) * (Z - cz)) / d;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) found.push(u * ay + v * by + (1 - u - v) * cy - f.y);
  }
  return found.sort((p, q) => p - q);
}

describe('mariinsky-palace', () => {
  it('keeps the rhythm of the front: five arched bays, six supports, seven bays on each side, pavilions of three', () => {
    expect(ARCHES.length).toBe(5);
    expect(AXES.length).toBe(6);
    const len = (i) => Math.hypot(STREET[i + 1][0] - STREET[i][0], STREET[i + 1][1] - STREET[i][1]);
    const seg = (index, bays, margin) => ({ index, len: len(index), bays, margin, bw: (len(index) - 2 * margin) / bays });
    const list = supports([seg(RUN.eMid, 3, 0.7), seg(RUN.eRecess, RECESS.bays, RECESS.margin), seg(RUN.centre, 5, RIS - 9.75), seg(RUN.wRecess, RECESS.bays, RECESS.margin), seg(RUN.wMid, 3, 0.7)]);
    const of = (i) => list.filter((q) => q.seg === i).map((q) => q.t).sort().join('');
    expect(of(RUN.eMid)).toBe('ccmm');
    expect(of(RUN.wMid)).toBe('ccmm');
    expect(of(RUN.eRecess)).toBe('pppppp');
    expect(of(RUN.wRecess)).toBe('pppppp');
    expect(of(RUN.centre)).toBe('kkrrrr');
    // the columns of the centre stand under the brackets of the attic
    const c = list.filter((q) => q.seg === RUN.centre && q.t === 'r').map((q) => STREET[RUN.centre][0] + q.x).sort((a, b) => a - b);
    c.forEach((x, i) => expect(x).toBeCloseTo(AXES[i + 1], 1));
  });

  it('covers the mapped building and only it', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'mariinsky-palace'), -2001070);
    const mine = area([...STREET.slice(0, -1), ...REAR.slice(0, -1)]);
    // the map counts the porch (110 m2) to the building
    expect(Math.abs(mine + 110 - area(o.ring)) / area(o.ring)).toBeLessThan(0.01);
    for (const lod of ['near', 'mid', 'far']) {
      const b = out[lod].bounds;
      for (const d of [o.bounds.minX - b[0], b[3] - o.bounds.maxX, o.bounds.minZ - b[2]]) {
        expect(d).toBeGreaterThan(0);
        expect(d).toBeLessThan(1.4); // the main cornice
      }
    }
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of ['near', 'mid', 'far']) {
      const r = out[lod];
      expect(Math.abs(topOver(r, 9, 10.4, -3, 0.6) - Y.attic)).toBeLessThan(0.4);
      expect(Math.abs(topOver(r, -37, -34, -7.6, -5) - Y.rail)).toBeLessThan(0.15); // the balustrade
      for (const x of PAVILIONS) expect(Math.abs(topOver(r, x - 0.3, x + 0.3, 0, 1) - Y.gable)).toBeLessThan(0.25);
      expect(topOver(r, -3, 6, -49, -41)).toBeGreaterThan(37); // the glass pyramid
      expect(r.bounds[4]).toBeLessThan(meta.height + 0.5);
      expect(r.bounds[1]).toBeLessThan(-0.15); // the granite goes below the pavement
    }
  });

  it('lets the walker through the porch: steps, floor, ramps, the balcony above', () => {
    expect(floorsAt(0, 3)[0]).toBeCloseTo(Y.floor, 2);
    expect(floorsAt(0, 3).some((y) => Math.abs(y - Y.balcony) < 0.01)).toBe(true);
    // up the steps, no riser above half a metre
    let last = 0;
    for (let z = 7.9; z > 3; z -= 0.1) { const y = Math.max(0, ...floorsAt(1, z).filter((v) => v < 3)); expect(Math.abs(y - last)).toBeLessThan(0.55); last = y; }
    // up the ramps to the side arches
    for (const s of [-1, 1]) {
      let y0 = 0;
      for (const r of RAMP.slice().reverse()) { const y = Math.max(-0.2, ...floorsAt((s * (r[0] + r[2])) / 2, (r[1] + r[3]) / 2).filter((v) => v < 3)); expect(Math.abs(y - y0)).toBeLessThan(0.55); y0 = y; }
      expect(y0).toBeCloseTo(Y.floor, 2);
    }
  });

  it('puts every chimney on a roof, never into the yards', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'mariinsky-palace'), -2001070);
    const inside = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    for (const [x, z] of CHIMNEYS) {
      expect(inside([x, z], o.ring)).toBe(true);
      for (const h of o.holes) expect(inside([x, z], h)).toBe(false);
    }
  });

  it('stays in the budget', () => {
    expect(out.near.tris).toBeLessThan(200000);
    expect(out.mid.tris).toBeLessThan(out.near.tris / 5);
    expect(out.far.tris).toBeLessThan(2500);
  });
});
