/**
 * The griffins of Bank Bridge, the lions of Lion Bridge and the sphinxes of Egyptian Bridge
 * (src/cities/spb/landmarks/{bank,lion,egyptian}-bridge.js) sit on the pedestals that the bridges layer draws at
 * the corners of those bridges. The models cannot read the run-time anchors, so they carry their positions; this
 * test rebuilds the bridge tiles from the bake and fails when a pedestal moves, so that the sculptures never
 * float beside it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildBridges } from '../src/world/bridges/build.js';
import { PEDESTALS as BANK } from '../src/cities/spb/landmarks/bank-bridge.js';
import { PEDESTALS as LION } from '../src/cities/spb/landmarks/lion-bridge.js';
import { PEDESTALS as EGYPT } from '../src/cities/spb/landmarks/egyptian-bridge.js';
import { sidesOf } from '../src/world/landmark/ext/south-west/chain-bridge.js';
import { BRIDGE as LOMONOSOV, PAVILIONS, deckAt } from '../src/cities/spb/landmarks/lomonosov-bridge.js';
import { PAVILION } from '../src/world/landmark/ext/south-west/tower-bridge.js';

const ROOT = fileURLToPath(new URL('../public/data/spb/', import.meta.url));

function loadTile(i, j, cache) {
  const key = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
  if (!(key in cache)) {
    const file = `${ROOT}chunks/${key}.vwz`;
    if (!existsSync(file)) cache[key] = null;
    else {
      let b = readFileSync(file);
      try {
        b = gunzipSync(b);
      } catch {
        // the file is plain JSON already
      }
      cache[key] = JSON.parse(b.toString('utf8'));
    }
  }
  return cache[key] && cache[key].tiles[`${i}_${j}`];
}

/** Bridge infos of `buildBridges` for the tiles around planar (e, n). */
function bridgesAround(e, n) {
  const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
  const T = m.tileSize;
  const cache = {};
  const found = [];
  const i0 = Math.floor(e / T), j0 = Math.floor(n / T);
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const tile = loadTile(i, j, cache);
      if (!tile) continue;
      const out = buildBridges(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' });
      for (const b of out.bridges) found.push(b);
    }
  }
  return found;
}

function anchorsAround(peds, kind) {
  const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
  const T = m.tileSize;
  const cache = {};
  const found = [];
  const e = peds.reduce((s, p) => s + p.e, 0) / peds.length;
  const n = peds.reduce((s, p) => s + p.n, 0) / peds.length;
  const i0 = Math.floor(e / T), j0 = Math.floor(n / T);
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const tile = loadTile(i, j, cache);
      if (!tile) continue;
      const out = buildBridges(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' });
      for (const a of out.anchors) if (a.kind === kind) found.push({ e: a.x + i * T, n: -a.z + j * T, y: a.y, yaw: a.yaw });
    }
  }
  return found;
}

describe('sculpture of the south-west chain bridges', () => {
  for (const [name, peds, kind] of [['Bank Bridge griffins', BANK, 'griffin'], ['Lion Bridge lions', LION, 'lion'], ['Egyptian Bridge sphinxes', EGYPT, 'sphinx']]) {
    it(`${name} stand on the pedestals of the bridges layer`, () => {
      const found = anchorsAround(peds, kind);
      for (const p of peds) {
        const hit = found.find((a) => Math.hypot(a.e - p.e, a.n - p.n) < 0.3);
        expect(hit, `pedestal at ${p.e}, ${p.n}`).toBeTruthy();
        expect(Math.abs(hit.y - p.y)).toBeLessThan(0.1);
        const d = ((((hit.yaw * 180) / Math.PI - p.away) % 360) + 540) % 360 - 180;
        expect(Math.abs(d)).toBeLessThan(2);
      }
    });
  }

  it('pairs the pedestals of each side of a chain bridge across the water', () => {
    for (const peds of [BANK, LION]) {
      const sides = sidesOf(peds);
      expect(sides.length).toBe(2);
      for (const s of sides) {
        // the two of a side stand at opposite ends: their "away" directions are opposed
        const d = ((((peds[s.a].away - peds[s.b].away) % 360) + 540) % 360) - 180;
        expect(Math.abs(Math.abs(d) - 180)).toBeLessThan(5);
        expect(Math.hypot(s.out[0], s.out[1])).toBeCloseTo(1, 5);
      }
      const used = sides.flatMap((s) => [s.a, s.b]).sort();
      expect(used).toEqual([0, 1, 2, 3]);
    }
  });

  it('Lomonosov Bridge pavilions stand on the platforms of the deck outline', () => {
    const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
    const T = m.tileSize;
    const [e0, n0] = LOMONOSOV.a;
    const infos = bridgesAround(e0 + LOMONOSOV.u[0] * 28, n0 + LOMONOSOV.u[1] * 28).filter((b) => b.n === LOMONOSOV.name);
    expect(infos.length).toBeGreaterThan(0);
    const b = infos[0];
    expect(Math.abs(b.L - LOMONOSOV.L)).toBeLessThan(0.05);
    expect(Math.abs(b.ax[0] - e0)).toBeLessThan(0.05);
    expect(Math.abs(b.ax[1] - n0)).toBeLessThan(0.05);
    const len = Math.hypot(b.ax[2] - b.ax[0], b.ax[3] - b.ax[1]);
    expect(Math.abs((b.ax[2] - b.ax[0]) / len - LOMONOSOV.u[0])).toBeLessThan(1e-3);
    expect(Math.abs(b.hw[0] - LOMONOSOV.hw[0])).toBeLessThan(0.05);
    expect(Math.abs(b.hw[1] - LOMONOSOV.hw[1])).toBeLessThan(0.05);
    // every corner of the four platforms is a vertex of the baked outline of the deck
    const cache = {};
    const verts = [];
    const i0 = Math.floor(e0 / T), j0 = Math.floor(n0 / T);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const tile = loadTile(i, j, cache);
        for (const r of (tile && tile.bridges) || []) {
          if (r.n !== LOMONOSOV.name) continue;
          for (const ring of r.p) for (let k = 0; k < ring.length; k += 2) verts.push([i * T + ring[k] / 100, j * T + ring[k + 1] / 100]);
        }
      }
    }
    const nl = [-LOMONOSOV.u[1], LOMONOSOV.u[0]];
    for (const pl of LOMONOSOV.platforms) {
      for (const [s, d] of pl) {
        const e = e0 + LOMONOSOV.u[0] * s + nl[0] * d, n = n0 + LOMONOSOV.u[1] * s + nl[1] * d;
        const best = Math.min(...verts.map((v) => Math.hypot(v[0] - e, v[1] - n)));
        expect(best, `platform corner ${s}, ${d}`).toBeLessThan(0.05);
      }
    }
    // each pavilion fits on the outer edge of its platform, two on each side, deck height under them
    for (const p of PAVILIONS) {
      expect(p.len).toBeGreaterThan(PAVILION.w);
      expect(p.y).toBeCloseTo(deckAt(p.s), 6);
    }
    expect(PAVILIONS.filter((p) => p.side > 0).length).toBe(2);
    expect(PAVILIONS.filter((p) => p.side < 0).length).toBe(2);
  });
});
