import { describe, it, expect } from 'vitest';
import { buildRoof, roofDefects, ROOF_STRIDE, PARTY, MIN_PITCH, LINE_HIP, LINE_STRIDE } from '../src/world/geom/roofs.js';
import { rng } from '../src/core/rng.js';
import { straightSkeleton, skeletonArea } from '../src/world/geom/skeleton.js';
import { clipTrianglesByLevels } from '../src/world/geom/clip.js';
import { polygonArea, signedArea, triangulate, pointInRings, cleanRing, ringSides } from '../src/world/geom/poly.js';

const S = ROOF_STRIDE;
const SHAPES = ['flat', 'gabled', 'hipped', 'half-hipped', 'pyramidal', 'dome', 'onion', 'cone', 'round', 'skillion', 'mansard', 'gambrel', 'saltbox'];

/* Awkward footprints, metres, outer ring counter-clockwise, holes clockwise. */
const rect = [[0, 0, 12, 0, 12, 8, 0, 8]];
const square = [[0, 0, 9, 0, 9, 9, 0, 9]];
const lShape = [[0, 0, 20, 0, 20, 8, 8, 8, 8, 18, 0, 18]];
const uShape = [[0, 0, 24, 0, 24, 16, 17, 16, 17, 7, 7, 7, 7, 16, 0, 16]];
const tShape = [[0, 0, 30, 0, 30, 7, 19, 7, 19, 20, 11, 20, 11, 7, 0, 7]];
const courtyard = [
  [0, 0, 30, 0, 30, 24, 0, 24],
  [8, 8, 8, 16, 22, 16, 22, 8],
];
const twoYards = [
  [0, 0, 40, 0, 40, 20, 0, 20],
  [5, 5, 5, 15, 15, 15, 15, 5],
  [24, 6, 24, 14, 34, 14, 34, 6],
];
const skew = [[0, 0, 14, 2, 17, 11, 9, 16, -2, 9]];
const sliver = [[0, 0, 30, 0, 30.4, 1.2, 0.2, 1.1]];
const octagon = [circle(8, 6, 0)];
const round24 = [circle(24, 5, 0.1)];
const notched = [[0, 0, 10, 0, 10, 4, 10.3, 4, 10.3, 4.4, 10, 4.4, 10, 9, 0, 9]];
const collinear = [[0, 0, 6, 0, 12, 0, 12, 7, 6, 7, 0, 7]];

function circle(n, r, phase) {
  const out = [];
  for (let k = 0; k < n; k++) out.push(20 + r * Math.cos((2 * Math.PI * k) / n + phase), 20 + r * Math.sin((2 * Math.PI * k) / n + phase));
  return out;
}

const FOOTPRINTS = { rect, square, lShape, uShape, tShape, courtyard, twoYards, skew, sliver, octagon, round24, notched, collinear };

/** Number of unmatched directed edges of roof + walls above the eaves + the footprint as a bottom face. */
function openEdges(res, rings) {
  const key = (x, y, h) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(h * 1e4)}`;
  const edges = new Map();
  const add = (a, b) => {
    if (a === b) return;
    const k = `${a}|${b}`;
    const r = `${b}|${a}`;
    const have = edges.get(r) || 0;
    if (have > 0) {
      if (have === 1) edges.delete(r);
      else edges.set(r, have - 1);
    } else edges.set(k, (edges.get(k) || 0) + 1);
  };
  for (const soup of [res.roof, res.wall]) {
    for (let i = 0; i < soup.length; i += 3 * S) {
      const a = key(soup[i], soup[i + 1], soup[i + 2]);
      const b = key(soup[i + S], soup[i + S + 1], soup[i + S + 2]);
      const c = key(soup[i + 2 * S], soup[i + 2 * S + 1], soup[i + 2 * S + 2]);
      if (a === b || b === c || a === c) continue;
      add(a, b);
      add(b, c);
      add(c, a);
    }
  }
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      add(key(ring[2 * k1], ring[2 * k1 + 1], 0), key(ring[2 * k], ring[2 * k + 1], 0));
    }
  }
  return edges.size;
}

/** Signed volume of the closed surface roof + walls + bottom (divergence theorem): positive when outward. */
function volume(res, rings) {
  let v = 0;
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    v += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  };
  for (const soup of [res.roof, res.wall]) {
    for (let i = 0; i < soup.length; i += 3 * S) {
      tri(soup[i], soup[i + 1], soup[i + 2], soup[i + S], soup[i + S + 1], soup[i + S + 2], soup[i + 2 * S], soup[i + 2 * S + 1], soup[i + 2 * S + 2]);
    }
  }
  const { verts, tris } = triangulate(rings);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 2;
    const b = tris[i + 2] * 2; // reversed: the bottom faces down
    const c = tris[i + 1] * 2;
    tri(verts[a], verts[a + 1], 0, verts[b], verts[b + 1], 0, verts[c], verts[c + 1], 0);
  }
  return v;
}

/** Within a millimetre of an edge of the rings (the nodes of standing edges lie on the outline). */
function nearBoundary(x, y, rings) {
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ax = ring[2 * k];
      const ay = ring[2 * k + 1];
      const ex = ring[2 * k1] - ax;
      const ey = ring[2 * k1 + 1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
      if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < 1e-3) return true;
    }
  }
  return false;
}

function stats(res) {
  let degenerate = 0;
  let down = 0;
  let minH = Infinity;
  let maxH = -Infinity;
  let planArea = 0;
  const soup = res.roof;
  for (let i = 0; i < soup.length; i += 3 * S) {
    const ux = soup[i + S] - soup[i];
    const uy = soup[i + S + 1] - soup[i + 1];
    const uz = soup[i + S + 2] - soup[i + 2];
    const vx = soup[i + 2 * S] - soup[i];
    const vy = soup[i + 2 * S + 1] - soup[i + 1];
    const vz = soup[i + 2 * S + 2] - soup[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const a = Math.hypot(nx, ny, nz) / 2;
    if (a < 1e-7) degenerate++;
    else if (nz < -1e-6 * a) down++;
    planArea += nz / 2;
    for (let k = 0; k < 3; k++) {
      const h = soup[i + k * S + 2];
      minH = Math.min(minH, h);
      maxH = Math.max(maxH, h);
    }
  }
  return { degenerate, down, minH, maxH, planArea, triangles: soup.length / (3 * S) };
}

describe('buildRoof', () => {
  for (const shape of SHAPES) {
    for (const name of Object.keys(FOOTPRINTS)) {
      it(`${shape} on ${name}: closed, outward, inside the height range`, () => {
        const rings = FOOTPRINTS[name];
        const rh = 3;
        const res = buildRoof(rings, { shape, rh });
        const st = stats(res);
        expect(st.triangles).toBeGreaterThan(0);
        expect(Number.isFinite(st.minH) && Number.isFinite(st.maxH)).toBe(true);
        expect(st.minH).toBeGreaterThanOrEqual(-1e-6);
        expect(st.maxH).toBeLessThanOrEqual(rh + 1e-6);
        expect(st.degenerate).toBe(0);
        // closed: every edge of the roof, the walls above the eaves and the footprint is shared by two faces
        expect(openEdges(res, rings)).toBe(0);
        // outward: the enclosed volume is positive (zero for a flat roof) and no more than the full prism
        const area = polygonArea(rings);
        const vol = volume(res, rings);
        if (res.built === 'flat') expect(Math.abs(vol)).toBeLessThan(1e-6);
        else {
          expect(vol).toBeGreaterThan(0);
          expect(vol).toBeLessThanOrEqual(area * rh * (shape === 'onion' ? 1.8 : 1.0001));
        }
        // roofs without overhang cover the footprint exactly once, seen from above
        if (shape !== 'onion') {
          expect(st.down).toBe(0);
          expect(st.planArea).toBeCloseTo(area, 3);
        }
      });
    }
  }

  it('reaches the full roof height on a simple hipped and gabled roof', () => {
    for (const shape of ['hipped', 'gabled', 'pyramidal', 'dome', 'mansard']) {
      const res = buildRoof(rect, { shape, rh: 2.5 });
      expect(stats(res).maxH).toBeCloseTo(2.5, 6);
      expect(res.top).toBe(2.5);
    }
  });

  it('a gabled rectangle has two gable ends on the short sides', () => {
    const res = buildRoof(rect, { shape: 'gabled', rh: 3 });
    expect(res.built).toBe('skeleton');
    const edges = new Set();
    for (let i = 0; i < res.wall.length; i += S) edges.add(res.wall[i + 3]);
    expect([...edges].sort()).toEqual([1, 3]); // edges 1 and 3 are the 8 m sides
    // the ridge runs along the long axis at mid depth
    let ridge = 0;
    for (let i = 0; i < res.roof.length; i += S) if (Math.abs(res.roof[i + 2] - 3) < 1e-9) ridge = Math.max(ridge, Math.abs(res.roof[i + 1] - 4));
    expect(ridge).toBeLessThan(1e-9);
  });

  it('a hipped roof has no walls above the eaves', () => {
    expect(buildRoof(lShape, { shape: 'hipped', rh: 3 }).wall.length).toBe(0);
    expect(buildRoof(courtyard, { shape: 'hipped', rh: 3 }).wall.length).toBe(0);
  });

  it('does not hip the roof towards a party wall', () => {
    // a row house between two neighbours: the short sides are party walls
    const flags = [[0, PARTY, 0, PARTY]];
    const res = buildRoof(rect, { shape: 'hipped', rh: 3, flags });
    expect(res.built).toBe('skeleton');
    const edges = new Set();
    for (let i = 0; i < res.wall.length; i += S) edges.add(res.wall[i + 3]);
    expect([...edges].sort()).toEqual([1, 3]);
    expect(openEdges(res, rect)).toBe(0);
    // without the rule it is an ordinary hipped roof
    expect(buildRoof(rect, { shape: 'hipped', rh: 3, flags, partyGables: false }).wall.length).toBe(0);
  });

  it('a house roof never pitches under 15 degrees: too deep a body gets a flat top at the height of the data', () => {
    // 30 x 24 m, rh 3: the plain hip would rise at 14 degrees
    const deep = [[0, 0, 30, 0, 30, 24, 0, 24]];
    const b = { id: 4242, k: 'apartments', h: 20, rs: 'hipped', rh: 3, era: 'historic', ar: 'eclectic' };
    for (let id = 4242; id < 4262; id++) {
      const res = buildRoof(deep, { shape: 'hipped', rh: 3, b: { ...b, id } });
      expect(res.flatTop).toBe(true);
      expect(res.pitch).toBeGreaterThanOrEqual(MIN_PITCH);
      expect(res.pitch).toBeLessThanOrEqual(Math.tan((24.01 * Math.PI) / 180));
      const st = stats(res);
      expect(st.maxH).toBeCloseTo(3, 6);
      expect(st.down).toBe(0);
      expect(st.planArea).toBeCloseTo(polygonArea(deep), 3);
      expect(openEdges(res, deep)).toBe(0);
      expect(roofDefects(deep, res).outside).toBeLessThan(1e-3);
      // the slopes end at the flat: no hip line runs across it
      for (let i = 0; i < res.lines.length; i += LINE_STRIDE) {
        if (res.lines[i] !== LINE_HIP) continue;
        expect(Math.min(res.lines[i + 3], res.lines[i + 6])).toBeLessThan(3 - 1e-6);
      }
    }
    // a steep enough roof keeps its ridge; without the city rules the data is built as given
    const narrow = buildRoof(rect, { shape: 'hipped', rh: 3, b });
    expect(narrow.flatTop).toBe(false);
    expect(narrow.pitch).toBeGreaterThan(MIN_PITCH);
    expect(buildRoof(deep, { shape: 'hipped', rh: 3 }).flatTop).toBe(false);
    // and a church keeps the roof it was mapped with
    expect(buildRoof(deep, { shape: 'hipped', rh: 3, b: { ...b, k: 'church' } }).flatTop).toBe(false);
  });

  it('a skillion falls in the given direction', () => {
    const res = buildRoof(rect, { shape: 'skillion', rh: 2, rd: 90 }); // slope faces east: high in the west
    for (let i = 0; i < res.roof.length; i += S) {
      const x = res.roof[i];
      expect(res.roof[i + 2]).toBeCloseTo((2 * (12 - x)) / 12, 6);
    }
    expect(res.built).toBe('plane');
  });

  it('falls back to something closed on a degenerate footprint', () => {
    const bowtieish = [[0, 0, 10, 0, 10, 0.02, 0, 0.02]];
    const res = buildRoof(bowtieish, { shape: 'hipped', rh: 3 });
    expect(openEdges(res, bowtieish)).toBe(0);
    const flat = buildRoof(rect, { shape: 'hipped', rh: 0 });
    expect(flat.built).toBe('flat');
    expect(flat.top).toBe(0);
  });

  // "Улица Декабристов 62-64" (OSM way 116518655, tile -8_-8): two firewalls with a 2.5 m jog between them
  // next to an eave. When the eave's slope reaches the line of the inner firewall, a firewall and an eave lie
  // on one line. The skeleton used to drag the firewall along and ended with a node 21 km away.
  const dekabristov = [[158.8, 219.21, 164.38, 206.77, 198.54, 222.64, 193.98, 232.8, 187.15, 229.63, 186.12, 231.89]];
  const dekabristovFlags = [[0, 0, PARTY, PARTY, PARTY, 0]];

  it('stays over the footprint when an eave reaches the line of a firewall', () => {
    for (const detail of [1, 0]) {
      for (const shape of ['hipped', 'gabled', 'mansard', 'round']) {
        const res = buildRoof(dekabristov, { shape, rh: 2.8, flags: dekabristovFlags, detail });
        const d = roofDefects(dekabristov, res);
        const area = polygonArea(dekabristov);
        expect(d.outside, shape).toBeLessThan(1e-6);
        expect(d.down, shape).toBeLessThan(1e-6);
        expect(d.up, shape).toBeCloseTo(area, 3);
        expect(openEdges(res, dekabristov), shape).toBe(0);
        expect(stats(res).maxH, shape).toBeLessThanOrEqual(2.8 + 1e-9);
      }
    }
    // the firewalls are kept: it is still the roof with party walls, not a fallback
    const res = buildRoof(dekabristov, { shape: 'hipped', rh: 2.8, flags: dekabristovFlags });
    expect(res.built).toBe('skeleton');
    const edges = new Set();
    for (let i = 0; i < res.wall.length; i += S) edges.add(res.wall[i + 3]);
    expect([...edges].sort()).toEqual([2, 3, 4]);
    // the ridge lies half way between the two long sides, which are 13.6 m apart
    expect(res.tmax).toBeCloseTo(6.815, 2);
  });

  it('roofDefects measures what leaves the footprint and what faces down', () => {
    const good = buildRoof(rect, { shape: 'hipped', rh: 3 });
    const d = roofDefects(rect, good);
    expect(d.outside).toBe(0);
    expect(d.down).toBe(0);
    expect(d.up).toBeCloseTo(96, 9);
    // one triangle with a corner far away, wound clockwise in plan
    const bad = { roof: [0, 0, 0, 0, 0, -500, 4, 1, 0, 0, 8, 1, 0, 0, 0], wall: [] };
    const b = roofDefects(rect, bad);
    expect(b.outside).toBe(500);
    expect(b.down).toBeCloseTo(266, 9);
    expect(b.up).toBe(0);
    expect(roofDefects(rect, { roof: [0, 0, NaN, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0], wall: [] }).outside).toBe(Infinity);
  });

  it('never leaves the footprint, whatever the outline and the firewalls', () => {
    // Houses with jogs in their walls and firewalls on any side: the case above, a few thousand times.
    const r = rng('roof-jogs');
    let party = 0;
    for (let n = 0; n < 400; n++) {
      const w = r.range(8, 40);
      const d = r.range(6, 22);
      const ang = r.range(0, Math.PI);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      // a rectangle whose sides step in or out once or twice
      const local = [];
      const side = (ax, ay, bx, by, nx, ny) => {
        local.push(ax, ay);
        const steps = r.int(0, 2);
        let t = 0;
        let off = 0;
        for (let k = 0; k < steps; k++) {
          t += r.range(0.15, 0.4);
          if (t > 0.9) break;
          const px = ax + (bx - ax) * t;
          const py = ay + (by - ay) * t;
          const next = r.range(-2.5, 2.5);
          local.push(px + nx * off, py + ny * off, px + nx * next, py + ny * next);
          off = next;
        }
        if (off !== 0) {
          // come back to the line before the corner
          const px = ax + (bx - ax) * 0.95;
          const py = ay + (by - ay) * 0.95;
          local.push(px + nx * off, py + ny * off, px, py);
        }
      };
      side(0, 0, w, 0, 0, 1);
      side(w, 0, w, d, -1, 0);
      side(w, d, 0, d, 0, -1);
      side(0, d, 0, 0, 1, 0);
      const ring = [];
      for (let i = 0; i < local.length; i += 2) {
        // centimetres, as in the data
        ring.push(Math.round((100 + local[i] * c - local[i + 1] * s) * 100) / 100, Math.round((100 + local[i] * s + local[i + 1] * c) * 100) / 100);
      }
      const clean = cleanRing(ring, null, 0.004);
      if (!clean || signedArea(clean.ring) < 20) continue;
      const rings = [clean.ring];
      const m = clean.ring.length / 2;
      const flags = [new Array(m).fill(0)];
      // firewalls on runs of consecutive edges
      for (let k = 0; k < m; k++) if (r.chance(0.35)) flags[0][k] = PARTY;
      for (let k = 1; k < m; k++) if (r.chance(0.5)) flags[0][k] = flags[0][k - 1];
      const area = polygonArea(rings);
      for (const shape of ['hipped', 'gabled', 'mansard', 'half-hipped']) {
        const res = buildRoof(rings, { shape, rh: 3, flags });
        const dft = roofDefects(rings, res);
        const tag = `${n} ${shape} ${res.built} ${JSON.stringify(rings)} ${JSON.stringify(flags)}`;
        expect(dft.outside, tag).toBeLessThanOrEqual(0.05);
        expect(dft.down, tag).toBeLessThanOrEqual(0.002 * area + 0.05);
        expect(Math.abs(dft.up - area), tag).toBeLessThanOrEqual(0.02 * area + 0.3);
        expect(stats(res).maxH, tag).toBeLessThanOrEqual(3 + 1e-6);
        if (res.built === 'skeleton' && res.wall.length > 0) party++;
      }
    }
    expect(party).toBeGreaterThan(200); // the firewall plans are really exercised
  });

  it('never leaves the footprint with a firewall set back behind an eave', () => {
    // The outline of the Dekabristov house at every angle: an eave that stands `off` metres proud of a
    // firewall on the same side. Rounding to centimetres makes the long sides almost, not exactly, parallel.
    const r = rng('roof-firewall-jog');
    for (let n = 0; n < 300; n++) {
      const w = r.range(12, 40);
      const d = r.range(7, 16);
      const off = r.range(0.6, 3);
      const xj = w * r.range(0.55, 0.9);
      const ang = r.range(0, 2 * Math.PI);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const local = [0, 0, w, 0, w, d, xj, d, xj, d + off, 0, d + off];
      const ring = [];
      for (let i = 0; i < local.length; i += 2) {
        ring.push(Math.round((100 + local[i] * c - local[i + 1] * s) * 100) / 100, Math.round((100 + local[i] * s + local[i + 1] * c) * 100) / 100);
      }
      const rings = [ring];
      const flags = [[0, r.chance(0.5) ? PARTY : 0, PARTY, PARTY, 0, 0]];
      const area = polygonArea(rings);
      for (const shape of ['hipped', 'gabled', 'mansard']) {
        const res = buildRoof(rings, { shape, rh: 3, flags });
        const dft = roofDefects(rings, res);
        const tag = `${n} ${shape} ${res.built} ${JSON.stringify(rings)} ${JSON.stringify(flags)}`;
        expect(dft.outside, tag).toBeLessThanOrEqual(1e-6);
        expect(dft.down, tag).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(dft.up - area), tag).toBeLessThanOrEqual(1e-3);
        expect(openEdges(res, rings), tag).toBe(0);
      }
    }
  });

  it('builds an onion only on a small round outline, a dome elsewhere', () => {
    const drum = buildRoof(octagon, { shape: 'onion', rh: 6 });
    expect(drum.shape).toBe('onion');
    expect(roofDefects(octagon, drum).outside).toBeGreaterThan(1); // the bulge: 30 % of 6 m, less the corners
    expect(roofDefects(octagon, drum).outside).toBeLessThan(0.3 * 6 + 1e-9);
    // a whole palace, an oblong chapel, a strip: no bulge over the walls
    const palace = [circle(27, 24, 0)];
    const chapel = [[0, 0, 9, 0, 9, 3.5, 0, 3.5]];
    for (const rings of [palace, chapel, lShape, courtyard]) {
      const res = buildRoof(rings, { shape: 'onion', rh: 5 });
      expect(res.shape).toBe('dome');
      expect(roofDefects(rings, res).outside).toBeLessThan(1e-9);
      expect(stats(res).maxH).toBeCloseTo(5, 6);
      expect(openEdges(res, rings)).toBe(0);
    }
    // a square turret keeps its onion
    expect(buildRoof([[0, 0, 3, 0, 3, 3, 0, 3]], { shape: 'onion', rh: 3 }).shape).toBe('onion');
  });

  it('coarse detail makes fewer triangles on curved roofs and stays closed', () => {
    for (const shape of ['dome', 'onion', 'round']) {
      const fine = buildRoof(octagon, { shape, rh: 4, detail: 1 });
      const coarse = buildRoof(octagon, { shape, rh: 4, detail: 0 });
      expect(coarse.roof.length).toBeLessThan(fine.roof.length);
      expect(openEdges(coarse, octagon)).toBe(0);
    }
  });
});

describe('straightSkeleton', () => {
  it('covers the polygon with one face per edge', () => {
    for (const name of Object.keys(FOOTPRINTS)) {
      const rings = FOOTPRINTS[name];
      const sk = straightSkeleton(rings);
      expect(sk, name).not.toBeNull();
      expect(sk.caps.length, name).toBe(0);
      expect(skeletonArea(sk)).toBeCloseTo(polygonArea(rings), 4);
    }
  });

  it('puts the ridge of a rectangle at half its depth', () => {
    const sk = straightSkeleton(rect);
    expect(sk.tmax).toBeCloseTo(4, 9);
    const sq = straightSkeleton(square);
    expect(sq.tmax).toBeCloseTo(4.5, 9);
  });

  it('supports edges that do not move (gables)', () => {
    const sk = straightSkeleton(rect, [[1, 0, 1, 0]]);
    expect(sk).not.toBeNull();
    expect(sk.tmax).toBeCloseTo(4, 9);
    expect(skeletonArea(sk)).toBeCloseTo(96, 6);
  });

  it('keeps every node inside the polygon', () => {
    const r = rng('skeleton-weights');
    for (const name of Object.keys(FOOTPRINTS)) {
      const rings = FOOTPRINTS[name];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 2) {
          minX = Math.min(minX, ring[i]);
          maxX = Math.max(maxX, ring[i]);
          minY = Math.min(minY, ring[i + 1]);
          maxY = Math.max(maxY, ring[i + 1]);
        }
      }
      for (let trial = 0; trial < 40; trial++) {
        // trial 0: every edge moves; then random mixtures of slopes, slow edges and standing ones
        const weights = rings.map((ring) => Array.from({ length: ring.length / 2 }, () => (trial === 0 ? 1 : r.pick([1, 1, 1, 0.5, 0.35, 0]))));
        const sk = straightSkeleton(rings, weights);
        if (!sk) continue; // "cannot make sense of it" is allowed, a wrong answer is not
        for (let i = 0; i < sk.x.length; i++) {
          const tag = `${name} ${JSON.stringify(weights)} node ${i}`;
          expect(sk.x[i], tag).toBeGreaterThanOrEqual(minX - 1e-3);
          expect(sk.x[i], tag).toBeLessThanOrEqual(maxX + 1e-3);
          expect(sk.y[i], tag).toBeGreaterThanOrEqual(minY - 1e-3);
          expect(sk.y[i], tag).toBeLessThanOrEqual(maxY + 1e-3);
          expect(pointInRings(sk.x[i], sk.y[i], rings) || nearBoundary(sk.x[i], sk.y[i], rings), tag).toBe(true);
          expect(sk.t[i], tag).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('lets a moving edge overtake a standing one on the same line', () => {
    // A house 10 x 6 whose north wall steps in by 1 m at x = 6. The step and the lower stretch stand still
    // (firewalls), the upper stretch is an eave: after 1 m its slope reaches the line of the lower firewall.
    const jog = [[0, 0, 10, 0, 10, 6, 6, 6, 6, 5, 0, 5]];
    const sk = straightSkeleton(jog, [[1, 0, 1, 0, 0, 0]]);
    expect(sk).not.toBeNull();
    expect(sk.caps.length).toBe(0);
    expect(skeletonArea(sk)).toBeCloseTo(54, 6);
    // the two eaves are 6 m apart: they meet 3 m in, all along the house
    expect(sk.tmax).toBeCloseTo(3, 9);
    for (let i = 0; i < sk.x.length; i++) {
      expect(sk.x[i]).toBeGreaterThanOrEqual(-1e-9);
      expect(sk.x[i]).toBeLessThanOrEqual(10 + 1e-9);
      expect(sk.y[i]).toBeGreaterThanOrEqual(-1e-9);
      expect(sk.y[i]).toBeLessThanOrEqual(6 + 1e-9);
    }
    // the face of the lower firewall ends where the slope passes over it: a wall 1 m high over its whole length
    const wall = sk.faces[4].map((n) => [sk.x[n], sk.y[n], sk.t[n]]);
    expect(Math.max(...wall.map((p) => p[2]))).toBeCloseTo(1, 9);
    expect(wall.every((p) => Math.abs(p[1] - 5) < 1e-9)).toBe(true);
    const res = buildRoof(jog, { shape: 'hipped', rh: 3, flags: [[0, PARTY, 0, PARTY, PARTY, PARTY]] });
    expect(openEdges(res, jog)).toBe(0);
    expect(roofDefects(jog, res).outside).toBe(0);
  });

  it('refuses one straight wall whose halves move at different speeds', () => {
    expect(straightSkeleton(collinear, [[1, 0, 1, 1, 1, 1]])).toBeNull();
    expect(straightSkeleton(collinear, [[0, 0, 1, 1, 1, 1]])).not.toBeNull();
  });
});

describe('clipTrianglesByLevels', () => {
  it('keeps area and winding and puts every vertex on one side of each level', () => {
    const soup = [0, 0, 0, 10, 0, 10, 0, 10, 5];
    const out = clipTrianglesByLevels(soup, 3, 2, [2, 4, 6, 8]);
    let area = 0;
    for (let i = 0; i < out.length; i += 9) {
      const a = ((out[i + 3] - out[i]) * (out[i + 7] - out[i + 1]) - (out[i + 6] - out[i]) * (out[i + 4] - out[i + 1])) / 2;
      expect(a).toBeGreaterThan(0);
      area += a;
      const vs = [out[i + 2], out[i + 5], out[i + 8]];
      for (const level of [2, 4, 6, 8]) {
        expect(vs.every((v) => v <= level + 1e-9) || vs.every((v) => v >= level - 1e-9)).toBe(true);
      }
    }
    expect(area).toBeCloseTo(50, 9);
    expect(clipTrianglesByLevels(soup, 3, 2, [])).toBe(soup);
  });
});

describe('poly helpers', () => {
  it('signedArea, polygonArea, pointInRings', () => {
    expect(signedArea(rect[0])).toBe(96);
    expect(polygonArea(courtyard)).toBe(30 * 24 - 14 * 8);
    expect(pointInRings(4, 4, courtyard)).toBe(true);
    expect(pointInRings(15, 12, courtyard)).toBe(false); // in the courtyard
    expect(pointInRings(31, 12, courtyard)).toBe(false);
  });

  it('triangulate keeps the area and makes counter-clockwise triangles', () => {
    const { verts, tris } = triangulate(twoYards);
    let area = 0;
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i] * 2;
      const b = tris[i + 1] * 2;
      const c = tris[i + 2] * 2;
      const t = ((verts[b] - verts[a]) * (verts[c + 1] - verts[a + 1]) - (verts[b + 1] - verts[a + 1]) * (verts[c] - verts[a])) / 2;
      expect(t).toBeGreaterThanOrEqual(0);
      area += t;
    }
    expect(area).toBeCloseTo(polygonArea(twoYards), 9);
  });

  it('cleanRing drops duplicate vertices and keeps per-edge data in step', () => {
    const r = cleanRing([0, 0, 5, 0, 5, 0, 5, 5, 0, 5, 0, 0], [1, 2, 3, 4, 5, 6], 1e-6);
    expect(r.ring).toEqual([0, 0, 5, 0, 5, 5, 0, 5]);
    expect(r.perEdge).toEqual([1, 3, 4, 5]);
    expect(cleanRing([0, 0, 1, 0, 1, 0], null, 1e-6)).toBeNull();
  });

  it('ringSides merges edges that turn gently', () => {
    expect(ringSides(collinear[0], 15).length).toBe(4);
    expect(ringSides(round24[0], 20).length).toBe(1);
    expect(ringSides(round24[0], 10).length).toBe(24);
  });
});
