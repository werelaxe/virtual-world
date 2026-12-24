/**
 * Павильон метро «Площадь Восстания» (src/cities/spb/landmarks/ploshchad-vosstaniya-metro.js): what the photographs and
 * the map fix must stay: the count of doors and columns, the heights, the footprint, the same outline at every level,
 * walls that stop the player and roofs that carry him.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { inZone, setReplaced } from '../src/world/landmark/replace.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { placeTile } from '../src/world/signage/place.js';
import { defaultMetrics } from '../src/world/signage/glyphs.js';
import { meta, DOORS, PORTICO_COLUMNS, GALLERY } from '../src/cities/spb/landmarks/ploshchad-vosstaniya-metro.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const ID = 'ploshchad-vosstaniya-metro';
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: ID, lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex in a ring of the plan. */
function topBetween(r, r0, r1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const d = Math.hypot(p[i], p[i + 2]);
    if (d >= r0 && d <= r1) y = Math.max(y, p[i + 1]);
  }
  return y;
}

describe(ID, () => {
  it('has five doors in a portico between pairs of columns, and a gallery of twenty-four', () => {
    expect(DOORS.length).toBe(5);
    expect(PORTICO_COLUMNS.length).toBe(10);
    for (let i = 0; i < 5; i++) {
      expect(DOORS[i]).toBeCloseTo(-DOORS[4 - i], 6);
      expect((PORTICO_COLUMNS[2 * i] + PORTICO_COLUMNS[2 * i + 1]) / 2).toBeCloseTo(DOORS[i], 6);
    }
    // a pair stands closer than a door is wide
    expect(PORTICO_COLUMNS[2] - PORTICO_COLUMNS[1]).toBeLessThan((PORTICO_COLUMNS[1] - PORTICO_COLUMNS[0]) / 2);
    expect(GALLERY.n).toBe(24);
  });

  it('stands on the mapped outline', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', ID), 28962850);
    const b = out.near.bounds;
    // cornice and step reach past the walls by about a metre
    for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[2], b[3] - o.bounds.maxX, b[5] - o.bounds.maxZ]) {
      expect(d).toBeGreaterThan(-0.3);
      expect(d).toBeLessThan(1.6);
    }
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of ['near', 'mid', 'far']) {
      const r = out[lod];
      expect(r.bounds[4]).toBeCloseTo(34.5, 1);
      expect(topBetween(r, 11.45, 11.7)).toBeCloseTo(20.34, 0); // edge of the dome
      expect(topBetween(r, 18.7, 18.8)).toBeCloseTo(9.55, 1); // parapet of the round hall
      expect(topBetween(r, 25.5, 26.8)).toBeCloseTo(9.25, 1); // parapet of the wings
    }
  });

  it('writes the name of the station letter by letter', () => {
    const words = out.near.items.filter((i) => i.type === 'text' && i.text.length === 1 && i.text !== 'М' && i.cap > 0.4).map((i) => i.text).join('');
    expect(words).toBe('ПЛОЩАДЬВОССТАНИЯ');
  });

  it('stays in its budgets, two draw calls, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(80000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['near', 'mid', 'far']) for (const a of ['position', 'normal']) expect(out[l].main.attributes[a].every(Number.isFinite)).toBe(true);
    for (const l of ['mid', 'far']) for (const i of [0, 1, 2, 3, 4, 5]) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.4);
  });

  it('stops the player at the walls and carries him on the roofs', () => {
    const c = out.near.collision;
    expect(c.segs.length).toBeGreaterThan(0);
    const heights = new Set();
    for (let i = 1; i < c.tris.length; i += 3) heights.add(Math.round((c.tris[i] - 0.15) * 100) / 100);
    for (const y of [9.3, 13.15, 20.8]) expect(heights.has(y)).toBe(true);
  });

  it('keeps the entrances of the map for the crowd, but no letter М on a pole in its own doors', () => {
    const chunk = readFileSync(new URL('../public/data/spb/chunks/2_-1.vwz', import.meta.url));
    const [i, j] = [9, -4];
    const load = () => ({ ...JSON.parse(gunzipSync(chunk).toString('utf8')).tiles[`${i}_${j}`], i, j });
    const place = (ownMetro) => {
      const t = load();
      return placeTile(t, facadeZones(t, {}), { metrics: defaultMetrics(), tileSize: 250, isReplaced: (id) => id === 28962850, ownMetro }).stats.metro;
    };
    const f = frameOf(meta, { origin: CONST.origin, curbHeight: CONST.curbHeight, waterLevel: CONST.waterLevel });
    setReplaced({ zones: meta.clear.map((z) => ({ e: f.e ?? meta.at.e, n: f.n ?? meta.at.n, r: z.r, props: z.props })) });
    try {
      const doors = (load().props || []).filter((q) => q.k === 'subway' && inZone(i * 250 + q.x / 100, j * 250 + q.y / 100, 'props', 'metro'));
      expect(doors.length).toBeGreaterThan(0);
      expect(doors.some((q) => inZone(i * 250 + q.x / 100, j * 250 + q.y / 100, 'props', 'subway'))).toBe(false);
      expect(place((e, n) => inZone(e, n, 'props', 'metro'))).toBeLessThan(place(undefined));
    } finally {
      setReplaced({});
    }
  }, 30000);

  it('has its card, the same in both copies', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)[ID];
    expect(card.year).toBe('1955');
    expect(card.osm).toContain(28962850);
  });
});
