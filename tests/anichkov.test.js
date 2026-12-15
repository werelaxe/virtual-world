/**
 * The Horse Tamers (src/cities/spb/landmarks/anichkov-bridge.js) stand on the pedestals that the bridges layer
 * draws at the corners of Anichkov Bridge. The model cannot read the run-time anchors, so it carries their
 * positions; this test rebuilds the bridge tiles from the bake and fails when the pedestals move, so that the
 * sculptures never float beside them.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildBridges } from '../src/world/bridges/build.js';
import { PEDESTALS } from '../src/cities/spb/landmarks/anichkov-bridge.js';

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

describe('Anichkov Bridge horse tamers', () => {
  it('stand on the pedestals of the bridges layer', () => {
    const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
    const T = m.tileSize;
    const cache = {};
    const found = [];
    const e = PEDESTALS.reduce((s, p) => s + p.e, 0) / PEDESTALS.length;
    const n = PEDESTALS.reduce((s, p) => s + p.n, 0) / PEDESTALS.length;
    const i0 = Math.floor(e / T), j0 = Math.floor(n / T);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const tile = loadTile(i, j, cache);
        if (!tile) continue;
        const out = buildBridges(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' });
        for (const a of out.anchors) if (a.kind === 'horse-tamer') found.push({ e: a.x + i * T, n: -a.z + j * T, y: a.y, yaw: a.yaw });
      }
    }
    for (const p of PEDESTALS) {
      const hit = found.find((a) => Math.hypot(a.e - p.e, a.n - p.n) < 0.3);
      expect(hit, `pedestal ${p.corner} at ${p.e}, ${p.n}`).toBeTruthy();
      expect(Math.abs(hit.y - p.y)).toBeLessThan(0.1);
      const d = ((((hit.yaw * 180) / Math.PI - p.away) % 360) + 540) % 360 - 180;
      expect(Math.abs(d)).toBeLessThan(2);
    }
  });
});
