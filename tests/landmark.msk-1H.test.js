/**
 * The Kremlin wall and its towers (src/cities/msk/landmarks, kit src/world/landmark/ext/msk-1H): heights and stars against the
 * documents (docs/style-msk/landmarks-kremlin.md §2), foot of every tower inside the outline of the map, budgets, gates one can
 * walk through, a wall without holes between the towers, the vanes.
 */
import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { bakeStart } from '../src/world/landmark/bakeStart.js';
import { decodeStart, encodeStart } from '../src/world/landmark/startFormat.js';
import { loadModule, loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, toLocal, outlineOf } from '../src/world/landmark/frame.js';
import { STAR_SPAN, starTriangles } from '../src/world/landmark/ext/msk-1H/star.js';
import { CURTAINS } from '../src/cities/msk/landmarks/kremlin-walls/line.js';
import { DECK, deckAt } from '../src/cities/msk/landmarks/troitsky-bridge.js';
import { vaneTarget, listVanes } from '../src/world/vanes.js';

const CONST = { origin: { lat: 55.7539, lon: 37.6208 }, curbHeight: 0.15, waterLevel: -2.6 };

/** Height with the star or the vane, metres: dossier §2.2 (S sourced, the rest as mapped). */
const TOWERS = {
  spasskaya: 71, troitskaya: 80.1, nikolskaya: 70.4, borovitskaya: 54.05, vodovzvodnaya: 61.25, beklemishevskaya: 46.2,
  'uglovaya-arsenalnaya': 60.2, 'srednyaya-arsenalnaya': 38.9, komendantskaya: 41.25, oruzheynaya: 32.65, blagoveshchenskaya: 32.45,
  taynitskaya: 38.4, 'pervaya-bezymyannaya': 34.15, 'vtoraya-bezymyannaya': 30.2, petrovskaya: 27.15, 'konstantino-eleninskaya': 36.8,
  nabatnaya: 38, senatskaya: 34.3, tsarskaya: 12 + 16.7, kutafya: 13.5,
};
const WALLS = ['kremlin-walls', 'kremlin-walls-river', 'kremlin-walls-garden'];
const ALL = [...Object.keys(TOWERS), ...WALLS, 'troitsky-bridge'];

const cache = new Map();
async function built(id, lod = 'near') {
  const key = `${id}/${lod}`;
  if (!cache.has(key)) {
    const mod = await loadModule('msk', id), osm = mod.meta.replaces.length ? await loadSidecar('msk', id) : null;
    const r = await buildLandmark({ city: 'msk', id, lod, constants: CONST, collision: lod === 'far', module: mod, sidecar: osm });
    cache.set(key, { mod, osm, col: r.collision, pos: r.main.attributes.position, tris: r.main.triangles, foot: r.bounds[1], top: r.bounds[4] });
  }
  return cache.get(key);
}

const inRing = (x, z, r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const toRing = (x, z, r) => {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
    best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return best;
};

/** Metres from a point to the nearest of the outlines, 0 inside one. */
const off = (x, z, rings) => (rings.some((r) => inRing(x, z, r)) ? 0 : Math.min(...rings.map((r) => toRing(x, z, r))));

describe('Kremlin towers', () => {
  it('there are twenty', () => expect(Object.keys(TOWERS).length).toBe(20));

  for (const id of Object.keys(TOWERS)) {
    it(`${id}: height, foot, plan`, async () => {
      const { mod, osm, pos: P, foot: bottom, top: roof } = await built(id);
      const top = Math.max(roof, ...mod.meta.vanes.map((v) => (v.kind === 'star' ? v.y + v.span / (2 * Math.sin((72 * Math.PI) / 180)) : v.y + v.h)));
      expect(Math.abs(top / TOWERS[id] - 1)).toBeLessThan(0.01);
      if (id !== 'tsarskaya') expect(bottom).toBeLessThanOrEqual(-3.5);
      // what stands on the ground lies on the outline of the map
      const f = frameOf(mod.meta, CONST), o = outlineOf(f, osm, mod.meta.replaces[0]);
      const rings = [o, ...o.parts].map((p) => p.ring);
      // the gate of the Боровицкая stands in the piece of the wall beside it
      if (id === 'borovitskaya') for (const v of (await loadSidecar('msk', 'kremlin-walls-garden')).volumes) rings.push(v.ring.map((p) => toLocal(f, p[0], p[1])));
      expect(rings.length).toBeGreaterThan(0);
      let worst = 0;
      const foot = id === 'tsarskaya' ? 13 : 1.2;
      for (let i = 0; i < P.length; i += 3) {
        if (P[i + 1] > foot) continue;
        worst = Math.max(worst, off(P[i], P[i + 2], rings));
      }
      // the walls within half a metre; only the frame of a portal may stand a little prouder
      expect(worst).toBeLessThan(0.85);
      const S = (await built(id, 'far')).col.segs;
      for (let i = 0; i < S.length; i += 2) {
        if (i % 6 === 4) continue; // y0, y1
        const x = S[i] * f.cos - S[i + 1] * f.sin, z = S[i] * f.sin + S[i + 1] * f.cos;
        expect(off(x, z, rings), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.5);
      }
    });
  }

  it('five of them carry a ruby star of the sourced size', async () => {
    const seen = {};
    for (const id of Object.keys(TOWERS)) for (const v of (await built(id)).mod.meta.vanes) if (v.kind === 'star') seen[id] = v.span;
    expect(seen).toEqual({ ...STAR_SPAN });
    const T = starTriangles(3.75);
    let x0 = Infinity, x1 = -Infinity;
    for (let i = 0; i < T.pos.length; i += 3) { x0 = Math.min(x0, T.pos[i]); x1 = Math.max(x1, T.pos[i]); }
    expect(x1 - x0).toBeCloseTo(3.75, 2);
    expect(T.pos.every(Number.isFinite) && T.nor.every(Number.isFinite)).toBe(true);
  });
});

describe('budgets', () => {
  for (const id of ALL) {
    it(id, async () => {
      const near = await built(id), mid = await built(id, 'mid'), far = await built(id, 'far');
      expect(near.tris).toBeLessThan(40000);
      expect(mid.tris).toBeLessThan(near.tris * 0.45);
      expect(mid.tris).toBeLessThan(8000);
      expect(far.tris).toBeLessThan(1600);
      for (const r of [near, mid, far]) {
        expect(r.pos.every(Number.isFinite)).toBe(true);
        // no level stands higher or lower than the others by more than a merlon or a lantern
        expect(Math.abs(r.top - near.top)).toBeLessThan(id === 'troitsky-bridge' ? 2.5 : 1.6);
      }
    });
  }
});

describe('gates', () => {
  /** Whether a walker (0.3..1.8 m) can go from `a` to `b` in the frame of a model without crossing a wall. */
  const free = (col, a, b) => {
    const cross = (p, q, u, v) => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
    const S = col.segs;
    for (let i = 0; i < S.length; i += 6) {
      if (S[i + 4] > 1.8 || S[i + 5] < 0.4) continue; // y0, y1
      const p = [S[i], S[i + 1]], q = [S[i + 2], S[i + 3]];
      if (cross(p, q, a[0], a[1]) * cross(p, q, b[0], b[1]) < 0 && cross(a, b, p[0], p[1]) * cross(a, b, q[0], q[1]) < 0) return false;
    }
    return true;
  };
  const world = (f, x, z) => [x * f.cos + z * f.sin, -x * f.sin + z * f.cos];
  const way = async (id, a, b) => {
    const { mod, col } = await built(id, 'far'), f = frameOf(mod.meta, CONST);
    return free(col, world(f, ...a), world(f, ...b));
  };
  it('Спасская, Троицкая, Боровицкая and Кутафья are open', async () => {
    expect(await way('spasskaya', [0, 25], [0, -25])).toBe(true);
    expect(await way('troitskaya', [0, 25], [0, -25])).toBe(true);
    expect(await way('borovitskaya', [-4.3, -7.07], [5.6, -6.2])).toBe(true);
    expect(await way('kutafya', [0, 25], [0, -20])).toBe(true);
  });
  it('and their walls are walls; Никольская is shut', async () => {
    expect(await way('spasskaya', [6, 25], [6, -25])).toBe(false);
    expect(await way('troitskaya', [6, 25], [6, -25])).toBe(false);
    expect(await way('borovitskaya', [0, 20], [0, -20])).toBe(false);
    expect(await way('kutafya', [6, 25], [6, -20])).toBe(false);
    expect(await way('nikolskaya', [0, 25], [0, -25])).toBe(false);
  });
});

describe('the wall', () => {
  it('meets a tower at both ends of every curtain', async () => {
    const outlines = [];
    for (const id of Object.keys(TOWERS)) {
      const osm = await loadSidecar('msk', id);
      for (const v of osm.volumes) outlines.push(v.ring);
    }
    const ends = [];
    for (const L of Object.values(CURTAINS)) for (const c of L) ends.push([c.pts[0], c.pts.length], [c.pts[c.pts.length - 1], c.pts.length]);
    for (const [p] of ends) {
      const other = ends.filter(([q]) => q !== p && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01).length;
      const d = outlines.some((r) => inRing(p[0], p[1], r)) ? 0 : Math.min(...outlines.map((r) => toRing(p[0], p[1], r)));
      expect(other > 0 || d < 0.9, `${p} is ${d.toFixed(2)} m from a tower`).toBe(true);
    }
  });
  it('is about as long as in life and turns its face outside', async () => {
    let L = 0, area = 0;
    for (const f of Object.values(CURTAINS)) for (const c of f) for (let i = 0; i + 1 < c.pts.length; i++) {
      const [a, b] = [c.pts[i], c.pts[i + 1]];
      L += Math.hypot(b[0] - a[0], b[1] - a[1]);
      area += (a[0] + 170) * (b[1] + 220) - (b[0] + 170) * (a[1] + 220);
    }
    expect(L).toBeGreaterThan(1750); // 2235 m with the towers
    expect(L).toBeLessThan(2235);
    expect(area).toBeGreaterThan(0); // counter-clockwise round the Kremlin
  });
});

describe('Troitsky bridge', () => {
  it('stands on the deck of the bake', () => {
    expect(deckAt(-450, -165.6)).toBeCloseTo(3, 1);
    const dir = new URL('../public/data/msk/chunks', import.meta.url);
    if (!fs.existsSync(dir)) return;
    expect(DECK.L).toBeCloseTo(Math.hypot(DECK.ax[2] - DECK.ax[0], DECK.ax[3] - DECK.ax[1]), 1);
  });
  it('takes the place of the building of the same name, or a house would stand on the deck', async () => {
    const { mod, osm } = await built('troitsky-bridge');
    expect(mod.meta.replaces).toEqual([-3062894]);
    const f = frameOf(mod.meta, CONST), ring = outlineOf(f, osm, -3062894).ring;
    for (const l of DECK.edges) for (const p of l) expect(off(...toLocal(f, p[0], p[1]), [ring])).toBeLessThan(2.5);
  });
  it('carries its parapets along both edges', async () => {
    const { mod, top } = await built('troitsky-bridge'), f = frameOf(mod.meta, CONST);
    const w = DECK.edges.map((l) => l.map((p) => toLocal(f, p[0], p[1])[1]));
    expect(Math.min(...w[0])).toBeGreaterThan(4);
    expect(Math.max(...w[1])).toBeLessThan(-4);
    expect(top).toBeGreaterThan(6);
  });
});

describe('vanes', () => {
  it('a flag streams down the wind, a star keeps to its tower in a light breeze and faces a fresh one', () => {
    expect(vaneTarget('flag', 1, 5, 0)).toBeCloseTo(0, 6);
    expect(vaneTarget('star', 0.4, 2.5, 1)).toBeCloseTo(0.4, 6);
    expect(vaneTarget('star', 0.4, 0, 15)).toBeCloseTo(0, 6);
    expect(vaneTarget('star', 0.4, 0, -15)).toBeCloseTo(0, 6);
    expect(vaneTarget('star', 0.4, 0, 0)).toBe(0.4);
  });
  it('lists them in the world, nothing for a city without', () => {
    expect(listVanes({ ids: ['a'], get: () => ({ meta: {}, frame: {} }) })).toEqual([]);
    const f = frameOf({ at: { e: 10, n: 20 }, facing: 180 }, CONST);
    const [v] = listVanes({ ids: ['a'], get: () => ({ meta: { vanes: [{ kind: 'star', x: 1, y: 5, z: 2, span: 3 }] }, frame: f }) });
    expect([v.x, v.y, v.z]).toEqual([11, 5.15, -18].map((n) => expect.closeTo(n, 6)));
  });
});

describe('the start table of the built site', () => {
  it('takes the wall, the towers, their stars and flags', async () => {
    const t = decodeStart(encodeStart(await bakeStart('msk', CONST)));
    const by = new Map(t.models.map((m) => [m.meta.id, m]));
    for (const id of ALL) expect(by.has(id), id).toBe(true);
    expect(ALL.flatMap((id) => (by.get(id).meta.vanes || []).filter((v) => v.kind === 'star')).length).toBe(5);
  }, 60000);
});
