// Building fronts at night, across levels of detail and within budget: the pure parts (floodlit streets, the
// floodlight clock, the index permutation that keeps far shadows whole, the close-only signage split).
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { normName, isTierA, isFloodlit, VOSSTANIYA_E, TIER_A_NAMES } from '../src/world/facade/streets.js';
import { floodLevel, compactIndex } from '../src/world/layers/buildings.js';
import { BodyWriter, GlyphWriter, Frame, MAT, VIS } from '../src/world/signage/writer.js';
import { defaultMetrics } from '../src/world/signage/glyphs.js';
import { layout } from '../src/world/signage/text.js';
import { placeTile, TIER_A_NAMES as SIGNAGE_TIER_A } from '../src/world/signage/place.js';
import { midStairBits } from '../src/world/facade/emit.js';
import { COL_WIN, COL_STAIR } from '../src/world/facade/plan.js';

const ROOT = new URL('..', import.meta.url).pathname;
const DEG = Math.PI / 180;

describe('fronts: floodlit streets (life.md 10.2)', () => {
  it('normalises names', () => {
    expect(normName('  Набережная   Кутузова ')).toBe('набережная кутузова');
    expect(normName('Ёлочная улица')).toBe('елочная улица');
    expect(normName(undefined)).toBe('');
  });
  it('lights tier A streets and the Neva embankments, Nevsky only west of Vosstaniya', () => {
    expect(isTierA('Невский проспект', 1200)).toBe(true);
    expect(isTierA('Невский проспект', VOSSTANIYA_E + 50)).toBe(false);
    expect(isFloodlit('Невский проспект', 1200)).toBe(true);
    expect(isFloodlit('Невский проспект', VOSSTANIYA_E + 50)).toBe(false);
    expect(isFloodlit('Дворцовая набережная', 0)).toBe(true);
    expect(isFloodlit('набережная Кутузова', 1500)).toBe(true);
    expect(isTierA('набережная Кутузова', 1500)).toBe(false);
    expect(isFloodlit('улица Рубинштейна', 2000)).toBe(false);
    expect(isFloodlit('', 0)).toBe(false);
  });
  it('is the one list the signage uses too', () => {
    expect(SIGNAGE_TIER_A).toBe(TIER_A_NAMES);
  });
});

describe('fronts: floodlight clock (life.md 10.1)', () => {
  const at = (sunDeg, time) => floodLevel({ sunAltitude: sunDeg * DEG, time });
  it('is off by day and in the light part of dusk', () => {
    expect(at(10, 14)).toBe(0);
    expect(at(-1, 16.0)).toBe(0);
    expect(at(-2.7, 16.1)).toBe(0);
  });
  it('comes on between -3 and -4 degrees and is full in the night', () => {
    const mid = at(-3.5, 16.3);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(at(-4.3, 16.5)).toBe(1);
    expect(at(-30, 21)).toBe(1);
    expect(at(-30, 0.5)).toBe(1);
  });
  it('goes off at about 01:00 and stays off until the next evening', () => {
    expect(at(-30, 1.0)).toBeGreaterThan(0.2);
    expect(at(-30, 1.0)).toBeLessThan(0.8);
    expect(at(-30, 1.2)).toBe(0);
    expect(at(-30, 3)).toBe(0);
    expect(at(-8, 8)).toBe(0); // a dark December morning
  });
  it('never returns NaN', () => {
    expect(floodLevel(null)).toBe(0);
    expect(floodLevel({})).toBe(0);
    expect(floodLevel({ sunAltitude: NaN, time: 20 })).toBe(0);
    expect(Number.isFinite(floodLevel({ sunAltitude: -0.5, time: -3 }))).toBe(true);
  });
});

describe('fronts: near index compaction keeps every wall for the far shadows', () => {
  // [start, count] of the rest, then quarters 0..3
  const cells = [0, 6, 6, 9, 15, 3, 18, 12, 30, 6];
  const src = Uint32Array.from({ length: 36 }, (_, k) => k);
  it('draws the shown ranges first and the hidden walls after them: a permutation of the source', () => {
    for (let mask = 0; mask < 16; mask++) {
      const dst = new Uint32Array(src.length);
      const n = compactIndex(src, dst, cells, mask);
      expect(Array.from(dst).sort((a, b) => a - b)).toEqual(Array.from(src));
      let hidden = 0;
      for (let c = 0; c < 4; c++) if (mask & (1 << c)) hidden += cells[3 + 2 * c];
      expect(n).toBe(src.length - hidden);
      // nothing of a hidden quarter in the drawn part, all of it after
      for (let c = 0; c < 4; c++) {
        if (!(mask & (1 << c))) continue;
        const s = cells[2 + 2 * c];
        const e = s + cells[3 + 2 * c];
        for (let k = 0; k < n; k++) expect(dst[k] >= s && dst[k] < e).toBe(false);
      }
    }
  });
});

describe('fronts: stair columns at the mid level', () => {
  const seg = (...stairs) => {
    const cols = new Uint8Array(20).fill(COL_WIN);
    for (const k of stairs) cols[k] = COL_STAIR;
    return { cols };
  };
  const decode = (b) => ({ raised: b & 1, s0: ((b >> 1) & 15) - 1, sd: b >> 5 });
  it('packs the first two stair axes beside the raised bit', () => {
    expect(midStairBits({ raised: false }, seg(), 20)).toBe(0);
    expect(midStairBits({ raised: true }, seg(3), 20)).toBe(1); // a raised house has no stairs at the foot
    expect(decode(midStairBits({ raised: false }, seg(3), 20))).toEqual({ raised: 0, s0: 3, sd: 0 });
    expect(decode(midStairBits({ raised: false }, seg(2, 8, 15), 20))).toEqual({ raised: 0, s0: 2, sd: 6 });
    expect(decode(midStairBits({ raised: false }, seg(0, 9), 20))).toEqual({ raised: 0, s0: 0, sd: 0 }); // too far apart
    expect(decode(midStairBits({ raised: false }, seg(15), 20)).s0).toBe(-1); // past the 4 bits
    expect(decode(midStairBits({ raised: false }, seg(6), 5)).s0).toBe(-1); // not among the axes drawn
    for (let a = 0; a < 15; a++) for (let d = 1; d < 5 && a + d < 20; d++) {
      const b = midStairBits({ raised: false }, seg(a, a + d), 20);
      expect(b).toBeLessThan(256);
      expect(decode(b)).toEqual({ raised: 0, s0: a, sd: d });
    }
  });
});

describe('fronts: close-only signage', () => {
  it('writes the fade class into the visibility byte of bodies and glyphs', () => {
    const bw = new BodyWriter();
    bw.fadeClass = 1;
    bw.frame(new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1])).color([10, 20, 30]).info(MAT.ENAMEL, 0, 0, VIS.AWNING_OPEN);
    bw.prism([[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]], 0.01, 0.01, { sides: false });
    const d = bw.data();
    const vis = d.attributes.aInfo;
    for (let k = 3; k < vis.length; k += 4) expect(vis[k]).toBe(VIS.AWNING_OPEN + 8);
    const M = defaultMetrics();
    const gw = new GlyphWriter(M);
    gw.fadeClass = 1;
    gw.line(new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), layout(M, 'КВ', { face: 0, cap: 0.1 }), 0, 1, 0.05, { col: [255, 255, 255] });
    const g = gw.data();
    for (let k = 3; k < g.iInfo.length; k += 4) expect(g.iInfo[k]).toBe(8);
  });

  const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
  it.skipIf(!existsSync(CHUNK))('puts the stair plates and intercoms of a real tile in quarter writers', async () => {
    const { facadeZones } = await import('../src/world/facade/zones.js');
    const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
    const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
    const tile = chunk.tiles['2_-2'];
    const zones = facadeZones(tile, manifest.style);
    const out = placeTile(tile, zones, { metrics: defaultMetrics(), tileSize: 250, density: 1 });
    expect(out.stats.stair + out.stats.intercoms).toBeGreaterThan(20);
    expect(out.close.length).toBeGreaterThan(0);
    expect(out.stats.closeTriangles).toBeGreaterThan(0);
    let tris = 0;
    for (const c of out.close) {
      expect(c.q).toBeGreaterThanOrEqual(0);
      expect(c.q).toBeLessThan(4);
      if (!c.body) continue;
      tris += c.body.triangles;
      // tile-local positions in the quarter (planar x east, world z = -north); a wall of a house of this tile
      // may run some metres past the tile edge
      const P = c.body.attributes.position;
      const xr = c.q & 1 ? [125 - 2, 250 + 30] : [-30, 125 + 2];
      const nr = c.q & 2 ? [125 - 2, 250 + 30] : [-30, 125 + 2];
      for (let k = 0; k < P.length; k += 3) {
        expect(P[k]).toBeGreaterThan(xr[0]);
        expect(P[k]).toBeLessThan(xr[1]);
        expect(-P[k + 2]).toBeGreaterThan(nr[0]);
        expect(-P[k + 2]).toBeLessThan(nr[1]);
      }
      const vis = c.body.attributes.aInfo;
      for (let k = 3; k < vis.length; k += 4) expect(vis[k] >= 8).toBe(true);
    }
    expect(tris).toBe(out.stats.closeTriangles);
    // the main writers keep only the far-reading things
    const vis = out.body.attributes.aInfo;
    for (let k = 3; k < vis.length; k += 4) expect(vis[k]).toBeLessThan(8);
  }, 30000);
});
