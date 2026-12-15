import { describe, it, expect } from 'vitest';
import {
  EARTH_RADIUS,
  DEG2RAD,
  RAD2DEG,
  clamp,
  smoothstep,
  wrapAngle,
  wrapDeg,
  createProjection,
  haversine,
  tileKey,
  parseTileKey,
  gridIndex,
  bearingToVector,
  vectorToBearing,
  planarBearing,
  ringArea,
  ringCentroid,
  ringBounds,
  pointInRing,
  pointInPolygon,
  distSqToSegment,
  polylineLength,
  closestOnPolyline,
  pointAtPolyline,
  bridgeDeckHeight,
  sunPosition,
  skyDirection,
} from '../src/core/geo.js';

const SPB = { lat: 59.93903, lon: 30.31577 };

describe('scalars', () => {
  it('clamp, smoothstep, wraps', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 0, 0)).toBe(0); // degenerate edge is a step
    expect(smoothstep(0, 0, 0.001)).toBe(1);
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-Math.PI / 2 - 2 * Math.PI)).toBeCloseTo(-Math.PI / 2);
    expect(wrapDeg(-90)).toBe(270);
    expect(wrapDeg(720)).toBe(0);
  });
});

describe('projection', () => {
  const p = createProjection(SPB.lat, SPB.lon);

  it('matches the data-format formulas', () => {
    expect(p.kN).toBeCloseTo((EARTH_RADIUS * Math.PI) / 180, 6);
    expect(p.kE).toBeCloseTo((EARTH_RADIUS * Math.cos(SPB.lat * DEG2RAD) * Math.PI) / 180, 6);
    const o = p.project(SPB.lat, SPB.lon);
    expect(o.e).toBe(0);
    expect(o.n).toBe(0);
    // 0.001 degrees of latitude is 111.32 m anywhere
    expect(p.project(SPB.lat + 0.001, SPB.lon).n).toBeCloseTo(111.319, 2);
    // east is positive e, north is positive n
    expect(p.project(SPB.lat, SPB.lon + 0.01).e).toBeGreaterThan(0);
    expect(p.project(SPB.lat, SPB.lon + 0.01).e).toBeCloseTo(557.64, 1);
  });

  it('round trips', () => {
    const q = p.project(59.9341, 30.3061);
    const g = p.unproject(q.e, q.n);
    expect(g.lat).toBeCloseTo(59.9341, 10);
    expect(g.lon).toBeCloseTo(30.3061, 10);
  });

  it('agrees with the great-circle distance over city scale', () => {
    const q = p.project(59.9502, 30.3165); // Peter and Paul cathedral
    const planar = Math.hypot(q.e, q.n);
    const sphere = haversine(SPB.lat, SPB.lon, 59.9502, 30.3165);
    expect(Math.abs(planar - sphere)).toBeLessThan(1.0);
  });

  it('reuses the out object', () => {
    const out = { e: 0, n: 0 };
    expect(p.project(60, 30, out)).toBe(out);
  });
});

describe('tiles', () => {
  it('keys with negative indices', () => {
    expect(tileKey(-5, -4)).toBe('-5_-4');
    expect(parseTileKey('-5_-4')).toEqual({ i: -5, j: -4 });
    expect(parseTileKey('3_-2')).toEqual({ i: 3, j: -2 });
    expect(parseTileKey('12_7')).toEqual({ i: 12, j: 7 });
  });

  it('floor semantics for negative coordinates', () => {
    expect(gridIndex(0, 250)).toBe(0);
    expect(gridIndex(249.99, 250)).toBe(0);
    expect(gridIndex(250, 250)).toBe(1);
    expect(gridIndex(-0.01, 250)).toBe(-1);
    expect(gridIndex(-250, 250)).toBe(-1);
    expect(gridIndex(-250.01, 250)).toBe(-2);
    // chunk of a negative tile
    expect(gridIndex(-1, 4)).toBe(-1);
    expect(gridIndex(-4, 4)).toBe(-1);
    expect(gridIndex(-5, 4)).toBe(-2);
  });
});

describe('bearings', () => {
  it('compass convention: 0 north (-Z), 90 east (+X)', () => {
    const n = bearingToVector(0);
    expect(n.x).toBeCloseTo(0);
    expect(n.z).toBeCloseTo(-1);
    const e = bearingToVector(90);
    expect(e.x).toBeCloseTo(1);
    expect(e.z).toBeCloseTo(0);
    const s = bearingToVector(180);
    expect(s.z).toBeCloseTo(1);
    expect(vectorToBearing(0, -1)).toBeCloseTo(0);
    expect(vectorToBearing(1, 0)).toBeCloseTo(90);
    expect(vectorToBearing(0, 1)).toBeCloseTo(180);
    expect(vectorToBearing(-1, 0)).toBeCloseTo(270);
    expect(planarBearing(0, 1)).toBeCloseTo(0); // north in planar coordinates
    expect(planarBearing(1, 0)).toBeCloseTo(90);
  });

  it('round trips', () => {
    for (const d of [0, 33, 123.4, 271, 359]) {
      const v = bearingToVector(d);
      expect(vectorToBearing(v.x, v.z)).toBeCloseTo(d, 8);
    }
  });
});

describe('rings', () => {
  const ccw = [0, 0, 10, 0, 10, 10, 0, 10];
  const cw = [0, 0, 0, 10, 10, 10, 10, 0];
  const hole = [4, 4, 4, 6, 6, 6, 6, 4];

  it('signed area: counter-clockwise is positive', () => {
    expect(ringArea(ccw)).toBe(100);
    expect(ringArea(cw)).toBe(-100);
    expect(ringArea(hole)).toBe(-4);
  });

  it('centroid and bounds', () => {
    expect(ringCentroid(ccw)).toEqual({ x: 5, y: 5 });
    expect(ringCentroid([0, 0, 4, 0, 4, 0])).toEqual({ x: 8 / 3, y: 0 }); // degenerate: vertex average
    expect(ringBounds(hole)).toEqual({ minX: 4, minY: 4, maxX: 6, maxY: 6 });
  });

  it('point in ring / polygon with a hole', () => {
    expect(pointInRing(5, 5, ccw)).toBe(true);
    expect(pointInRing(15, 5, ccw)).toBe(false);
    expect(pointInRing(5, 5, cw)).toBe(true);
    expect(pointInPolygon(1, 1, [ccw, hole])).toBe(true);
    expect(pointInPolygon(5, 5, [ccw, hole])).toBe(false);
    expect(pointInPolygon(-1, 5, [ccw, hole])).toBe(false);
  });
});

describe('polylines', () => {
  const pl = [0, 0, 10, 0, 10, 10];

  it('length and segment distance', () => {
    expect(polylineLength(pl)).toBe(20);
    expect(distSqToSegment(5, 3, 0, 0, 10, 0)).toBe(9);
    expect(distSqToSegment(-3, 4, 0, 0, 10, 0)).toBe(25);
    expect(distSqToSegment(1, 1, 2, 2, 2, 2)).toBe(2); // zero-length segment
  });

  it('closest point reports arc length, distance and segment', () => {
    const a = closestOnPolyline(4, 3, pl);
    expect(a.s).toBeCloseTo(4);
    expect(a.d).toBeCloseTo(3);
    expect(a.seg).toBe(0);
    const b = closestOnPolyline(12, 7, pl);
    expect(b.s).toBeCloseTo(17);
    expect(b.d).toBeCloseTo(2);
    expect(b.seg).toBe(1);
    expect(b.x).toBeCloseTo(10);
    expect(b.y).toBeCloseTo(7);
    const c = closestOnPolyline(-5, -5, pl);
    expect(c.s).toBe(0);
    const d = closestOnPolyline(10, 50, pl);
    expect(d.s).toBe(20);
  });

  it('point at distance with tangent, clamped at the ends', () => {
    const a = pointAtPolyline(pl, 5);
    expect(a).toEqual({ x: 5, y: 0, dx: 1, dy: 0 });
    const b = pointAtPolyline(pl, 15);
    expect(b).toEqual({ x: 10, y: 5, dx: 0, dy: 1 });
    expect(pointAtPolyline(pl, 999)).toEqual({ x: 10, y: 10, dx: 0, dy: 1 });
    expect(pointAtPolyline(pl, -3)).toEqual({ x: 0, y: 0, dx: 1, dy: 0 });
  });
});

describe('bridge deck height (docs/data-format.md)', () => {
  const curb = 0.15;
  const arch = { ax: [0, 0, 100, 0], L: 100, rise: 5, ramp: 0.5 };
  const flat = { ax: [0, 0, 100, 0], L: 100, rise: 4, ramp: 0.2 };

  it('is the kerb height at both ends and curb + rise at mid span', () => {
    expect(bridgeDeckHeight(arch, 0, 0, curb)).toBeCloseTo(curb);
    expect(bridgeDeckHeight(arch, 100, 0, curb)).toBeCloseTo(curb);
    expect(bridgeDeckHeight(arch, 50, 0, curb)).toBeCloseTo(curb + 5);
  });

  it('follows smoothstep(0, ramp, min(t, 1 - t))', () => {
    expect(bridgeDeckHeight(arch, 25, 0, curb)).toBeCloseTo(curb + 5 * 0.5); // smoothstep(0, .5, .25) = .5
    expect(bridgeDeckHeight(flat, 10, 0, curb)).toBeCloseTo(curb + 4 * 0.5);
    expect(bridgeDeckHeight(flat, 20, 0, curb)).toBeCloseTo(curb + 4);
    expect(bridgeDeckHeight(flat, 50, 0, curb)).toBeCloseTo(curb + 4); // level between the ramps
    expect(bridgeDeckHeight(flat, 90, 0, curb)).toBeCloseTo(curb + 2);
  });

  it('is symmetric, ignores the offset across the axis, clamps beyond the ends', () => {
    expect(bridgeDeckHeight(arch, 30, 7, curb)).toBeCloseTo(bridgeDeckHeight(arch, 70, -3, curb));
    expect(bridgeDeckHeight(arch, -20, 0, curb)).toBeCloseTo(curb);
    expect(bridgeDeckHeight(arch, 500, 0, curb)).toBeCloseTo(curb);
  });

  it('works along a bent axis and without L', () => {
    const bent = { ax: [0, 0, 30, 0, 30, 30], rise: 2, ramp: 0.5 };
    expect(bridgeDeckHeight(bent, 30, 0, curb)).toBeCloseTo(curb + 2); // the corner is mid span
  });
});

describe('sun', () => {
  const pos = (day, hours) => {
    const p = sunPosition(SPB.lat, SPB.lon, day, hours, 3);
    return { alt: p.altitude * RAD2DEG, az: p.azimuth * RAD2DEG };
  };

  it('Saint Petersburg, June 21: high in the south at solar noon (about 13:00 local)', () => {
    const p = pos(172, 13);
    expect(p.alt).toBeGreaterThan(53);
    expect(p.alt).toBeLessThan(54);
    expect(Math.abs(p.az - 180)).toBeLessThan(2);
  });

  it('white nights: only a few degrees below the horizon at solar midnight, due north', () => {
    const p = pos(172, 1);
    expect(p.alt).toBeLessThan(-6);
    expect(p.alt).toBeGreaterThan(-7.5);
    expect(Math.min(p.az, 360 - p.az)).toBeLessThan(2);
  });

  it('rises in the north-east and sets in the north-west in June', () => {
    const rise = pos(172, 4.6);
    expect(rise.alt).toBeGreaterThan(0);
    expect(rise.az).toBeGreaterThan(30);
    expect(rise.az).toBeLessThan(70);
    const set = pos(172, 22.4);
    expect(Math.abs(set.alt)).toBeLessThan(2);
    expect(set.az).toBeGreaterThan(300);
  });

  it('December 21: barely above the horizon at noon', () => {
    const p = pos(355, 13);
    expect(p.alt).toBeGreaterThan(6);
    expect(p.alt).toBeLessThan(7.5);
  });

  it('equinox noon altitude is 90 - latitude', () => {
    expect(pos(80, 13).alt).toBeCloseTo(90 - SPB.lat, 0);
  });

  it('sky directions in world space', () => {
    const north = skyDirection(0, 0);
    expect(north.x).toBeCloseTo(0);
    expect(north.y).toBeCloseTo(0);
    expect(north.z).toBeCloseTo(-1);
    const east = skyDirection(Math.PI / 2, 0);
    expect(east.x).toBeCloseTo(1);
    expect(east.z).toBeCloseTo(0);
    const up = skyDirection(1.234, Math.PI / 2);
    expect(up.y).toBeCloseTo(1);
    const d = skyDirection(2, 0.5);
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
  });
});
