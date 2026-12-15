// The Kazan Cathedral is three landmark models (the cathedral and the two wings of the colonnade) drawn by
// src/cities/spb/landmarks/kazan/parts.js in one frame: each wing is anchored at its own middle, shifted from
// the cathedral's anchor. Checks that the shifted frames put every point where the cathedral frame does, and
// that the generals' clear zones land on their pedestals.
import { describe, it, expect } from 'vitest';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import { meta as body } from '../src/cities/spb/landmarks/kazan.js';
import { meta as west } from '../src/cities/spb/landmarks/kazan-colonnade-west.js';
import { meta as east } from '../src/cities/spb/landmarks/kazan-colonnade-east.js';
import { GENERALS } from '../src/cities/spb/landmarks/kazan/parts.js';

const CITY = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };

describe('Kazan Cathedral models', () => {
  const fb = frameOf(body, CITY);
  const wings = [
    { side: 1, meta: west },
    { side: -1, meta: east },
  ];

  it('anchors each wing in the cathedral frame, shifted to the middle of the wing', () => {
    for (const { side, meta } of wings) {
      const fw = frameOf(meta, CITY);
      expect(meta.facing).toBe(body.facing);
      expect(fw.y).toBe(fb.y);
      // the wing's origin is the cathedral-frame point (35·side, 63)
      const [ox, oz] = [35 * side, 63];
      for (const p of [[0, 0], [50 * side, 100], [12 * side, 20], [-40, 70]]) {
        const a = toWorld(fb, p[0], p[1]);
        const b = toWorld(fw, p[0] - ox, p[1] - oz);
        expect(b[0]).toBeCloseTo(a[0], 6);
        expect(b[1]).toBeCloseTo(a[1], 6);
      }
    }
  });

  it('clears the furniture round each general in his own wing model', () => {
    for (const { side, meta } of wings) {
      const fw = frameOf(meta, CITY);
      const g = GENERALS.find((o) => o.side === side);
      const want = toWorld(fb, g.x, g.z);
      const hit = meta.clear.some((z) => {
        const at = toWorld(fw, z.x, z.z);
        return Math.hypot(at[0] - want[0], at[1] - want[1]) < 0.01 && z.props === true;
      });
      expect(hit).toBe(true);
    }
  });

  it('only the cathedral replaces the OSM relation', () => {
    expect(body.replaces).toEqual([-11763697]);
    expect(west.replaces).toEqual([]);
    expect(east.replaces).toEqual([]);
  });
});
