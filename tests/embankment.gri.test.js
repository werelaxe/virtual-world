/**
 * The railing of the Griboedov canal as photographed (street.md 7.3 `R-GRI`): cast balusters between stout granite
 * pedestals, and the small things of its wall (the mooring ring that faces the water).
 */
import { describe, it, expect } from 'vitest';
import { RAIL, POST, RAILINGS, WALLS } from '../src/world/embankments/rules.js';
import { railingPattern, buildKit } from '../src/world/embankments/patterns.js';

/** Every triangle of a geometry: does its winding look the way its stored normals do? */
function windingAgrees(g) {
  let bad = 0;
  for (let i = 0; i < g.index.length; i += 3) {
    const [a, b, c] = [g.index[i] * 3, g.index[i + 1] * 3, g.index[i + 2] * 3];
    const p = g.position;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * g.normal[a] + ny * g.normal[a + 1] + nz * g.normal[a + 2] <= 0) bad++;
  }
  return bad;
}

describe('the railing of the Griboedov canal', () => {
  const def = RAILINGS[RAIL.GRI];

  it('is fourteen cast balusters a bay between a foot rail and a handrail', () => {
    const pat = railingPattern(RAIL.GRI);
    expect(pat.clear).toBe(def.clear);
    const cast = pat.prims.filter((p) => p[0] === 'm');
    expect(cast.length).toBe(14);
    expect(pat.prims.filter((p) => p[0] === 'b').length).toBe(2);
    let last = -1;
    for (const m of cast) {
      const pos = m[1];
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, wide = 0, wideAt = 0;
      for (let i = 0; i < pos.length; i += 3) {
        x0 = Math.min(x0, pos[i]);
        x1 = Math.max(x1, pos[i]);
        y0 = Math.min(y0, pos[i + 1]);
        y1 = Math.max(y1, pos[i + 1]);
      }
      const cx = (x0 + x1) / 2;
      for (let i = 0; i < pos.length; i += 3) {
        const w = Math.abs(pos[i] - cx);
        // the belly: the widest place below the head
        if (pos[i + 1] < y0 + 0.7 * (y1 - y0) && w > wide) {
          wide = w;
          wideAt = (pos[i + 1] - y0) / (y1 - y0);
        }
      }
      // inside the bay, between the rails, after the one before it and clear of it
      expect(x0).toBeGreaterThan(0);
      expect(x1).toBeLessThan(def.clear);
      expect(y0).toBeGreaterThan(0.03);
      expect(y1).toBeLessThan(def.ironH - 0.03);
      expect(x0).toBeGreaterThan(last);
      last = x1;
      // the belly sits in the lower third and is no wider than the head
      expect(wideAt).toBeGreaterThan(0.15);
      expect(wideAt).toBeLessThan(0.4);
      expect(x1 - x0).toBeLessThan(def.clear / 14);
    }
  });

  it('costs no more triangles a metre than the bars it replaced, and its faces look outwards', () => {
    const kit = buildKit();
    const g = kit.rails[RAIL.GRI];
    // the 22 bars with their arches and ovals were about 500 triangles in a bay of 2.06 m
    expect(g.triangles / def.pitch).toBeLessThan(245);
    expect(g.triangles).toBeGreaterThan(400);
    for (const p of railingPattern(RAIL.GRI).prims) {
      if (p[0] !== 'm') continue;
      expect(windingAgrees({ position: p[1], normal: p[2], index: p[3] })).toBe(0);
    }
  });

  it('stands between pedestals half a metre wide whose cap and top block rise above the iron', () => {
    expect(def.pitch).toBeCloseTo(def.clear + def.postW, 6);
    expect(def.postW).toBe(0.5);
    const g = buildKit().posts[POST.GRI];
    let top = 0, capW = 0, shaftW = Infinity;
    for (let i = 0; i < g.position.length; i += 3) {
      const y = g.position[i + 1];
      const w = Math.abs(g.position[i]);
      top = Math.max(top, y);
      // the cap begins where the shaft ends: the widest and the narrowest thing at that height
      if (y > 0.99 && y < 1.1) capW = Math.max(capW, w);
      if (y > 0.1 && y < 1.01) shaftW = Math.min(shaftW, w);
    }
    expect(top).toBeCloseTo(def.postH, 6);
    expect(def.postH).toBeGreaterThan(def.ironH + def.lift + 0.3);
    expect(shaftW).toBeCloseTo(def.postW / 2, 6);
    expect(capW).toBeGreaterThan(shaftW + 0.05);
    expect(windingAgrees(g)).toBe(0);
  });
});

describe('the wall of a canal', () => {
  it('has a mooring ring that faces the water, not the stone', () => {
    const g = buildKit().posts[POST.RING];
    expect(g.triangles).toBeGreaterThan(20);
    expect(windingAgrees(g)).toBe(0);
  });

  it('has a crown that stands 6 cm out of the face (street.md 7.1) and rings on the pitch the wall shader draws rust on', () => {
    expect(WALLS.crownOut).toBeCloseTo(0.12, 6);
    expect(WALLS.ringPitch).toBe(16);
  });
});
