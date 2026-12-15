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
});
