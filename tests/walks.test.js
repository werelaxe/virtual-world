/**
 * The guided walks of Saint Petersburg against the baked data (every stop on a pavement, in the open, with the place
 * before it; every leg walkable; the lengths as written), and the memory of streets and places.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { planRoute } from '../src/world/guide/path.js';
import underpasses from '../src/cities/spb/underpasses.js';
import { createProjection, pointInRing } from '../src/core/geo.js';
import { WALKS } from '../src/cities/spb/walks.js';
import { WalkMemory, packPoint, unpackPoint } from '../src/ui/memory.js';
import { fmtMinutes, nearestOnRing, readProgress, walkMinutes } from '../src/ui/walks.js';

const at = (f) => fileURLToPath(new URL(`../public/data/spb/${f}`, import.meta.url));
const read = (f) => {
  const b = readFileSync(at(f));
  return JSON.parse(b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b).toString('utf8') : b.toString('utf8'));
};
const have = existsSync(at('nav.vwz'));

/** A `storage` that lives in an object, through JSON as the real one. */
function box(data = {}) {
  return { data, get: (k, d) => (k in data ? JSON.parse(data[k]) : d), set: (k, v) => void (data[k] = JSON.stringify(v)) };
}

let nav;
beforeAll(() => {
  if (have) nav = createNav(buildNav(read('nav.vwz')));
}, 240000);

describe.skipIf(!have)('the walks of Saint Petersburg on the baked data', () => {
  const info = read('landmarks-info.json');
  const cards = info.landmarks || info;
  const manifest = read('manifest.json');
  const { tileSize: T, chunkTiles: N } = manifest;
  const all = WALKS.flatMap((w) => w.stops.map((s) => ({ ...s, walk: w.id })));

  /** Where the point of a place is, world x and z. */
  const proj = createProjection(manifest.origin.lat, manifest.origin.lon);
  const spot = (id) => {
    const m = manifest.landmarks.find((l) => l.id === id);
    const p = proj.project(m ? m.lat : cards[id].lat, m ? m.lon : cards[id].lon);
    return { x: p.e, z: -p.n };
  };

  const tiles = new Map();
  /** Polygons of the tiles within `r` metres of a point: `{buildings, water, roads}`, each a list of `{o, rings}`. */
  function around(x, z, r) {
    const out = { buildings: [], water: [], roads: [] };
    for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) {
      for (let j = Math.floor((-z - r) / T); j <= Math.floor((-z + r) / T); j++) {
        const f = `chunks/${Math.floor(i / N)}_${Math.floor(j / N)}.vwz`;
        if (!tiles.has(f)) tiles.set(f, existsSync(at(f)) ? read(f).tiles : {});
        const t = tiles.get(f)[`${i}_${j}`];
        if (!t) continue;
        for (const kind of Object.keys(out)) for (const o of t[kind] || []) out[kind].push({ o, rings: o.p.map((ring) => ring.map((v, k) => (k & 1 ? -j * T - v / 100 : i * T + v / 100))) });
      }
    }
    return out;
  }
  const inside = (p, x, z) => pointInRing(x, z, p.rings[0]) && !p.rings.slice(1).some((hole) => pointInRing(x, z, hole));

  it('has five walks of 1.5 to 4 km with 7 to 12 stops, each place once in a walk and named by a card', () => {
    expect(WALKS.length).toBe(5);
    expect(new Set(WALKS.map((w) => w.id)).size).toBe(5);
    for (const w of WALKS) {
      expect(w.stops.length).toBeGreaterThanOrEqual(7);
      expect(w.stops.length).toBeLessThanOrEqual(12);
      expect(w.length).toBeGreaterThanOrEqual(1500);
      expect(w.length).toBeLessThanOrEqual(4000);
      expect(new Set(w.stops.map((s) => s.place)).size).toBe(w.stops.length);
      if (w.when) expect(w.when.hour >= 0 && w.when.hour < 24).toBe(true);
      for (const s of w.stops) {
        expect(cards[s.place], s.place).toBeTruthy();
        expect(s.text.length, s.place).toBeGreaterThan(40);
        // one or two sentences of its own (a third short one at most), not those of the card
        expect(s.text.split(/[.!?…](?:\s|$)/).filter(Boolean).length, s.place).toBeLessThanOrEqual(3);
        expect(cards[s.place].text.includes(s.text)).toBe(false);
      }
    }
  });

  it('stands at every stop on a pavement, a path or a square, not in a building, the water or the road', () => {
    const hit = nav.createWalkHit();
    const wrong = [];
    for (const s of all) {
      const wd = nav.walk.nearest(s.x, s.z, 30, hit);
      const paved = wd >= 0 && hit.dist <= nav.walk.halfWidth(wd) + 0.5;
      if (!paved && nav.walk.squareAt(s.x, s.z) < 0) wrong.push(`${s.walk}/${s.place}: no pavement`);
      const near = around(s.x, s.z, 60);
      for (const kind of ['buildings', 'water', 'roads']) {
        if (kind === 'water' && nav.walk.graph.edgeBridge[Math.floor((wd >> 1) / 3)] >= 0) continue; // a bridge is over the water
        for (const p of near[kind]) if (inside(p, s.x, s.z)) wrong.push(`${s.walk}/${s.place}: in ${kind} ${p.o.n || p.o.id || ''}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('has a free view of the place from every stop', () => {
    const wrong = [];
    for (const s of all) {
      const p = s.look || spot(s.place);
      const blocks = around(s.x, s.z, 260).buildings;
      // the buildings of the place itself: over its point, of its name or listed on its card
      const osm = [].concat(cards[s.place].osm || []).map(Number);
      const names = [cards[s.place].name, (manifest.landmarks.find((l) => l.id === s.place) || {}).name];
      const own = new Set(blocks.filter((b) => osm.includes(b.o.id) || names.includes(b.o.n) || inside(b, p.x, p.z)).map((b) => b.o.id));
      const goals = [p];
      for (const b of blocks) if (own.has(b.o.id)) for (let k = 0; k < b.rings[0].length; k += 2) goals.push({ x: b.rings[0][k], z: b.rings[0][k + 1] });
      const free = goals.some((q) => {
        const dx = q.x - s.x;
        const dz = q.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d > 330) return false;
        for (const b of blocks) {
          if (own.has(b.o.id) || (b.o.mh || 0) > 3) continue;
          const ring = b.rings[0];
          for (let k = 0, j = ring.length - 2; k < ring.length; j = k, k += 2) {
            const sx = ring[k] - ring[j];
            const sz = ring[k + 1] - ring[j + 1];
            const den = dx * sz - dz * sx;
            if (Math.abs(den) < 1e-9) continue;
            const t = ((ring[j] - s.x) * sz - (ring[j + 1] - s.z) * sx) / den;
            const u = ((ring[j] - s.x) * dz - (ring[j + 1] - s.z) * dx) / den;
            if (t > 0 && t < 0.97 && u >= 0 && u <= 1) return false;
          }
        }
        return true;
      });
      if (!free) wrong.push(`${s.walk}/${s.place}`);
    }
    expect(wrong).toEqual([]);
  });

  it('leads from stop to stop on foot, as far as the card says', () => {
    for (const w of WALKS) {
      let sum = 0;
      for (let k = 1; k < w.stops.length; k++) {
        const r = planRoute(nav, w.stops[k - 1], w.stops[k], [], underpasses);
        expect(r, `${w.id}: ${w.stops[k - 1].place} -> ${w.stops[k].place}`).toBeTruthy();
        const direct = Math.hypot(w.stops[k].x - w.stops[k - 1].x, w.stops[k].z - w.stops[k - 1].z);
        expect(r.length, `${w.id}: a detour to ${w.stops[k].place}`).toBeLessThan(direct * 3 + 60); // the bird Chizhik sits across a bridge
        sum += r.length;
      }
      expect(Math.abs(sum - w.length), `${w.id}: ${Math.round(sum)} m on foot, ${w.length} on the card`).toBeLessThan(100);
    }
  });
});

describe('walks: progress and time', () => {
  const walks = [{ id: 'a', length: 3500, stops: Array(10).fill({}) }, { id: 'b', length: 1500, stops: Array(7).fill({}) }];

  it('keeps of the storage only what makes sense', () => {
    expect(readProgress(null, walks)).toEqual({ on: null, at: {}, done: [] });
    expect(readProgress('junk', walks)).toEqual({ on: null, at: {}, done: [] });
    expect(readProgress({ on: 'gone', at: { a: 3, b: 7, c: 1 }, done: ['b', 'x'] }, walks)).toEqual({ on: null, at: { a: 3 }, done: ['b'] });
    expect(readProgress({ on: 'a', at: { a: 9 } }, walks)).toEqual({ on: 'a', at: { a: 9 }, done: [] });
  });

  it('says how long a walk takes', () => {
    expect(walkMinutes(walks[0])).toBe(65);
    expect(fmtMinutes(65)).toBe('1\u00a0ч 5\u00a0мин');
    expect(fmtMinutes(120)).toBe('2\u00a0ч');
    expect(fmtMinutes(35)).toBe('35\u00a0мин');
  });

  it('finds the nearest point of an outline', () => {
    const p = nearestOnRing(Float32Array.from([0, 0, 10, 0, 10, 10, 0, 10]), 5, -7, { x: 0, z: 0, d: 0 });
    expect([p.x, p.z, p.d]).toEqual([5, 0, 7]);
  });
});

describe('the memory of streets and places', () => {
  it('packs a point into five characters', () => {
    for (const [x, z] of [[0, 0], [-4783, 4345], [6090.4, -4560.6], [-16384, 16383]]) {
      const s = packPoint(x, z);
      expect(s).toMatch(/^[\w-]{5}$/);
      expect(unpackPoint(s)).toEqual({ x: Math.round(x), z: Math.round(z) });
    }
    expect(unpackPoint('ab d!')).toBe(null);
    expect(unpackPoint('')).toBe(null);
  });

  it('counts a place once, keeps it, forgets it', () => {
    const store = box();
    const m = new WalkMemory({ store });
    expect(m.visit('isaac')).toBe(true);
    expect(m.visit('isaac')).toBe(false);
    m.save();
    expect([...new WalkMemory({ store }).places]).toEqual(['isaac']);
    m.clear();
    expect(new WalkMemory({ store }).places.size).toBe(0);
  });

  it('lives through a storage that holds nonsense or refuses', () => {
    for (const bad of ['7', '{"v":2}', '{"v":1,"places":7,"ways":"a!","metres":"x"}']) expect(new WalkMemory({ store: box({ 'vw.memory': bad }) }).metres).toBe(0);
    const m = new WalkMemory(); // node has no localStorage
    m.visit('kazan');
    expect(() => m.save()).not.toThrow();
  });

  it.skipIf(!have)('remembers the pavements of a walk, once each, and finds them after a reload', () => {
    const store = box();
    const m = new WalkMemory({ store });
    const r = planRoute(nav, WALKS[1].stops[1], WALKS[1].stops[5]);
    const go = () => {
      for (let k = 2; k < r.points.length; k += 2) {
        const [ax, az, bx, bz] = r.points.slice(k - 2, k + 2);
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
        for (let q = 0; q < n; q++) m.walk(nav, ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n);
      }
    };
    go();
    expect(m.metres).toBeGreaterThan(r.length * 0.75);
    expect(m.metres).toBeLessThan(r.length * 1.25);
    const once = m.metres;
    go();
    expect(m.metres).toBeLessThan(once * 1.05);
    m.save();
    expect(store.data['vw.memory'].length).toBeLessThan(m.pieces.size * 5 + 60);

    const again = new WalkMemory({ store });
    let lines = 0;
    const path = { moveTo: () => lines++, lineTo() {} };
    expect(again.traceAll(nav, path)).toBe(m.pieces.size);
    expect(lines).toBe(m.pieces.size);
    expect(again.metres).toBe(Math.round(m.metres));
    // the middle of a roadway or of a river is no pavement
    expect(again.walk(nav, -300, -400)).toBe(null);
  });
});
