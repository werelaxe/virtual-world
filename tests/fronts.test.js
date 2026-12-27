// Building fronts at night, across levels of detail and within budget: the pure parts (floodlit streets, the
// floodlight clock, the index permutation that keeps far shadows whole, the close-only signage split).
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { normName, isTierA, isFloodlit, floodKind } from '../src/world/facade/streets.js';
import { VOSSTANIYA_E, TIER_A_NAMES } from '../src/cities/spb/streets.js';
import { floodLevel, compactIndex } from '../src/world/layers/buildings.js';
import { BodyWriter, GlyphWriter, Frame, MAT, VIS, SPILL_STRIDE } from '../src/world/signage/writer.js';
import { defaultMetrics } from '../src/world/signage/glyphs.js';
import { layout } from '../src/world/signage/text.js';
import { placeTile, wayTier } from '../src/world/signage/place.js';
import { midStairBits, midStairStrips, MID_STAIR_STRIP } from '../src/world/facade/emit.js';
import { COL_WIN, COL_STAIR, COL_DOOR } from '../src/world/facade/plan.js';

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
    for (const n of TIER_A_NAMES) expect(wayTier({ k: 'residential', n }, 0), n).toBe('A');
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
  it('keeps the Neva fronts lit to sunrise in the navigation season only (life.md 10.1)', () => {
    const neva = (sunDeg, time, dayOfYear) => floodLevel({ sunAltitude: sunDeg * DEG, time, dayOfYear }, true);
    expect(neva(-6, 2, 250)).toBe(1); // a September night, the bridges open
    expect(neva(-6, 2, 345)).toBe(0); // December: off at 01:00 like the rest
    expect(neva(-6, 2, 90)).toBe(0); // March, before the bridges open
    expect(neva(-6, 23.5, 175)).toBe(1); // a White Night
    expect(neva(-1, 3.5, 175)).toBe(0); // dawn
    expect(neva(-30, 21, 345)).toBe(1);
    expect(floodLevel({ sunAltitude: -6 * DEG, time: 2, dayOfYear: 250 })).toBe(0); // other fronts
    expect(floodKind('Дворцовая набережная', 0)).toBe(2);
    expect(floodKind('набережная Кутузова', 1500)).toBe(2);
    expect(floodKind('Невский проспект', 1200)).toBe(1);
    expect(floodKind('улица Рубинштейна', 2000)).toBe(0);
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
    expect(decode(midStairBits({ raised: false }, seg(14), 20)).s0).toBe(-1); // past the 4 bits (15 marks a strip)
    expect(decode(midStairBits({ raised: false }, seg(6), 5)).s0).toBe(-1); // not among the axes drawn
    for (let a = 0; a < 14; a++) for (let d = 1; d < 5 && a + d < 20; d++) {
      const b = midStairBits({ raised: false }, seg(a, a + d), 20);
      expect(b).toBeLessThan(256);
      expect(decode(b)).toEqual({ raised: 0, s0: a, sd: d });
    }
  });
  it('counts the column over a front door as a stair (lit all night), on street fronts only', () => {
    const cols = new Uint8Array(12).fill(COL_WIN);
    cols[5] = COL_DOOR;
    expect(decode(midStairBits({ raised: false }, { cols, front: true }, 12))).toEqual({ raised: 0, s0: 5, sd: 0 });
    expect(midStairBits({ raised: false }, { cols, front: false }, 12)).toBe(0);
  });
  it('cuts the stair axes the bits cannot hold out of the wall as strips', () => {
    const strips = (vp, s, N) => midStairStrips(vp, s, N, midStairBits(vp, s, N));
    expect(strips({ raised: false }, seg(), 20)).toEqual([]);
    expect(strips({ raised: false }, seg(3, 6), 20)).toEqual([]);
    expect(strips({ raised: false }, seg(3, 6, 11, 15), 20)).toEqual([11, 15]);
    expect(strips({ raised: false }, seg(0, 9), 20)).toEqual([9]); // too far apart for the bits
    expect(strips({ raised: false }, seg(16), 20)).toEqual([16]); // past the 4 bits
    expect(strips({ raised: false }, seg(3, 16), 12)).toEqual([]); // 16 is not drawn
    expect(strips({ raised: true }, seg(3, 6, 11), 20)).toEqual([]); // no stairs at the foot of a raised house
    expect(MID_STAIR_STRIP).toBe(15);
  });
  const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
  // the stair axes (building seed, wall hash, axis) lit all night at the flat level and at the mid level
  async function stairAxes() {
    const { buildBuildings } = await import('../src/world/geom/buildings.js');
    const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
    const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
    const build = (lod) => buildBuildings(JSON.parse(JSON.stringify(chunk.tiles['2_-2'])), { lod, style: manifest.style, tileSize: 250 }).mesh;
    const flat = new Set();
    const mid = new Set();
    const lit = (bits) => ((bits >> 2) & 3) === 1;
    for (const [m, out, code] of [[build('near'), flat, 16], [build('mid'), mid, 0]]) {
      const A = m.attributes;
      for (let q = 0; q < m.index.length; q += 3) {
        const a = m.index[q];
        if (A.aSurf[a * 4] !== code) continue;
        const key = (k) => `${A.aSeed[a]}:${A.aCell[a * 4 + 3]}:${k}`;
        const u = (A.uv[a * 2] + A.uv[m.index[q + 1] * 2] + A.uv[m.index[q + 2] * 2]) / 3;
        if (code === 16) {
          if (lit(A.aWin[a * 4 + 1]) && A.aWin[a * 4] >= 1) out.add(key(Math.floor(u)));
          continue;
        }
        const sx = A.aWin[a * 4];
        const s0 = ((sx >> 1) & 15) - 1;
        const sd = sx >> 5;
        if (s0 === MID_STAIR_STRIP - 1) out.add(key(Math.floor(u)));
        else if (s0 >= 0) {
          out.add(key(s0));
          if (sd > 0) out.add(key(s0 + sd));
        }
      }
    }
    return { flat, mid };
  }
  it.skipIf(!existsSync(CHUNK))('lights every stair axis of a real tile at the mid level as the flat level does', async () => {
    const { flat, mid } = await stairAxes();
    expect(flat.size).toBeGreaterThan(20);
    let missing = 0;
    for (const key of flat) if (!mid.has(key)) missing++;
    expect(missing / flat.size).toBeLessThan(0.02);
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
  it.skipIf(!existsSync(CHUNK))('puts the stair plates and intercoms of a real tile after the far things, by quarter', async () => {
    const { facadeZones } = await import('../src/world/facade/zones.js');
    const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
    const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
    const tile = chunk.tiles['2_-2'];
    const zones = facadeZones(tile, manifest.style);
    const out = placeTile(tile, zones, { metrics: defaultMetrics(), tileSize: 250, density: 1 });
    expect(out.stats.stair + out.stats.intercoms).toBeGreaterThan(20);
    expect(out.stats.closeTriangles).toBeGreaterThan(0);
    const be = out.body.ends;
    const ge = out.glyphs.ends;
    expect(be.length).toBe(5);
    expect(ge.length).toBe(5);
    expect(be[0]).toBe(out.stats.triangles * 3);
    expect(be[4]).toBe(out.body.index.length);
    expect(be[4] - be[0]).toBe(out.stats.closeTriangles * 3);
    expect(ge[0]).toBe(out.stats.glyphs);
    expect(ge[4]).toBe(out.glyphs.count);
    for (let q = 0; q < 4; q++) {
      expect(be[q + 1]).toBeGreaterThanOrEqual(be[q]);
      expect(ge[q + 1]).toBeGreaterThanOrEqual(ge[q]);
    }
    const P = out.body.attributes.position;
    const vis = out.body.attributes.aInfo;
    const I = out.body.index;
    // the far part reads from afar; the close part of quarter q lies in that quarter (tile-local, world z = -north;
    // a wall of a house of this tile may run some metres past the tile edge)
    // (the fade class is the eight of the visibility byte; the sixteens carry the hours of a shop, writer.js `hours`)
    const close = (v) => (v >> 3) & 1;
    for (let k = 0; k < be[0]; k++) expect(close(vis[I[k] * 4 + 3])).toBe(0);
    for (let q = 0; q < 4; q++) {
      const xr = q & 1 ? [125 - 2, 250 + 30] : [-30, 125 + 2];
      const nr = q & 2 ? [125 - 2, 250 + 30] : [-30, 125 + 2];
      for (let k = be[q]; k < be[q + 1]; k++) {
        const v = I[k];
        expect(close(vis[v * 4 + 3])).toBe(1);
        expect(P[v * 3]).toBeGreaterThan(xr[0]);
        expect(P[v * 3]).toBeLessThan(xr[1]);
        expect(-P[v * 3 + 2]).toBeGreaterThan(nr[0]);
        expect(-P[v * 3 + 2]).toBeLessThan(nr[1]);
      }
    }
    for (let k = ge[0]; k < ge[4]; k++) expect(close(out.glyphs.iInfo[k * 4 + 3])).toBe(1);
    for (let k = 0; k < ge[0]; k++) expect(close(out.glyphs.iInfo[k * 4 + 3])).toBe(0);

    // shop spill lights (life.md 10.3): one per shop window and shop door of a street front, low, just in front of the glass
    const S = out.spill;
    expect(S).toBeInstanceOf(Float32Array);
    expect(S.length % SPILL_STRIDE).toBe(0);
    let shops = 0;
    for (const w of zones.walls) if (w.kind === 'street' && !w.blank) for (const o of w.ground) if (o.type === 'shop' || o.type === 'shopdoor') shops++;
    expect(S.length / SPILL_STRIDE).toBe(Math.min(shops, 480));
    expect(out.stats.spill).toBe(S.length / SPILL_STRIDE);
    expect(S.length / SPILL_STRIDE).toBeGreaterThan(20);
    for (let k = 0; k < S.length; k += SPILL_STRIDE) {
      expect(S[k]).toBeGreaterThan(-30);
      expect(S[k]).toBeLessThan(280);
      expect(-S[k + 2]).toBeGreaterThan(-30);
      expect(-S[k + 2]).toBeLessThan(280);
      expect(S[k + 1]).toBeGreaterThan(0.2);
      expect(S[k + 1]).toBeLessThan(2.5);
      expect(S[k + 3]).toBeGreaterThan(0.3);
      // in front of its wall: the nearest street wall is about SPILL_OUT (0.9 m) away, never behind it
      let best = Infinity;
      let side = 0;
      for (const w of zones.walls) {
        if (w.kind !== 'street' || w.blank) continue;
        const px = S[k] - w.a[0];
        const pn = -S[k + 2] - w.a[1];
        const u = px * w.dir[0] + pn * w.dir[1];
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
        if (u < -0.5 || u > L + 0.5) continue;
        const d = px * w.normal[0] + pn * w.normal[1];
        if (Math.abs(d) < Math.abs(best)) {
          best = d;
          side = Math.sign(d);
        }
      }
      expect(side).toBe(1);
      expect(best).toBeGreaterThan(0.5);
      expect(best).toBeLessThan(2.5);
    }
  }, 30000);
});

describe('fronts: mid tiles in batches (facade/midBatch.js)', async () => {
  const { SlotPool, MidBatches } = await import('../src/world/facade/midBatch.js');
  const { BufferGeometry, BufferAttribute, Group, Sphere, Vector3 } = await import('three');
  const geo = (v, i) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(v * 3), 3));
    g.setAttribute('aSurf', new BufferAttribute(new Uint8Array(v * 4), 4));
    g.setIndex(new BufferAttribute(new Uint16Array(i), 1));
    g.boundingSphere = new Sphere(new Vector3(), 10);
    return g;
  };

  it('reuses the smallest free slot that a geometry fills well enough', () => {
    const p = new SlotPool(1000, 1500);
    const a = p.append(0, 100, 150);
    const b = p.append(1, 300, 450);
    p.append(2, 200, 300);
    p.release(a);
    p.release(b);
    expect(p.freeV).toBe(400);
    expect(p.bestFree(90, 120)).toBe(p.free.indexOf(a)); // fits a (fills 90 %)
    expect(p.bestFree(250, 300)).toBe(p.free.indexOf(b));
    expect(p.bestFree(50, 60)).toBe(-1); // would waste more than 40 % of either
    expect(p.bestFree(310, 300)).toBe(-1);
    expect(p.bestFree(250, 460)).toBe(-1); // indices do not fit
    const s = p.take(p.bestFree(250, 300));
    expect(s.id).toBe(1);
    expect(p.freeV).toBe(100);
    expect(p.fitsTail(400, 600)).toBe(true);
    expect(p.fitsTail(401, 600)).toBe(false);
  });

  it('draws tiles in one batch, reuses slots, packs, and lets go of everything when the tiles are gone', () => {
    const root = new Group();
    const B = new MidBatches(root, null, { vertices: 4000 });
    const h1 = B.add(geo(900, 1200), 0, 0);
    const h2 = B.add(geo(800, 1000), 250, -250);
    expect(h1 && h2).toBeTruthy();
    expect(B.batches.length).toBe(1);
    expect(root.children.length).toBe(1);
    const mesh = B.batches[0].mesh;
    expect(mesh.instanceCount).toBe(2);
    // the instance matrix puts the tile at its corner
    const m = new (mesh.matrixWorld.constructor)();
    mesh.getMatrixAt(h2.instance, m);
    expect([m.elements[12], m.elements[13], m.elements[14]]).toEqual([250, 0, -250]);
    // a geometry of another layout or too big is not batched
    const odd = new BufferGeometry();
    odd.setAttribute('position', new BufferAttribute(new Float32Array(30), 3));
    odd.setIndex(new BufferAttribute(new Uint16Array(30), 1));
    expect(B.add(odd, 0, 0)).toBe(null);
    expect(B.add(geo(1500, 1500), 0, 0)).toBe(null);
    // a freed slot takes the next tile that fits it
    B.remove(h1);
    const h3 = B.add(geo(850, 1100), 500, 0);
    expect(h3.slot.id).toBe(h1.slot.id);
    expect(B.batches.length).toBe(1);
    // no room at the tail and no slot that fits: the free room is packed first
    const h4 = B.add(geo(700, 900), 0, 250);
    B.remove(h2); // 800 free
    const h5 = B.add(geo(900, 1300), 0, 500); // tail: 4000 - 2450 = 1550 vertices but only 6000 - 3200 indices... fits
    expect(h5.batch).toBe(h4.batch);
    const before = B.stats.packed;
    B.remove(h3);
    B.remove(h5);
    const h6 = B.add(geo(1000, 1400), 0, 750);
    expect(h6).toBeTruthy();
    expect(B.stats.packed + B.stats.made).toBeGreaterThanOrEqual(before + 1);
    // everything gone: no batch is left
    B.remove(h4);
    B.remove(h6);
    B.remove(h6); // twice is harmless
    expect(B.stats.tiles).toBe(0);
    expect(B.batches.length).toBe(0);
    expect(root.children.length).toBe(0);
  });
});

describe('fronts: shadow casters are culled by their box in light space', async () => {
  const { outsideShadowBox } = await import('../src/world/layers/buildings.js');
  const { OrthographicCamera, Vector3 } = await import('three');
  const cam = (r, sunAz, sunAlt, at) => {
    const c = new OrthographicCamera(-r, r, r, -r, 1, 600);
    const d = new Vector3(Math.sin(sunAz) * Math.cos(sunAlt), Math.sin(sunAlt), -Math.cos(sunAz) * Math.cos(sunAlt));
    c.position.copy(at).addScaledVector(d, 300);
    c.lookAt(at);
    c.updateMatrixWorld(true);
    return c;
  };
  it('keeps what is in the box and drops what is beside it', () => {
    const c = cam(40, 180 * DEG, 30 * DEG, new Vector3(0, 0, 0));
    expect(outsideShadowBox([-10, 0, -10, 10, 20, 10], c)).toBe(false);
    expect(outsideShadowBox([100, 0, -10, 150, 20, 10], c)).toBe(true); // 100 m east, across the light
    expect(outsideShadowBox([45, 0, -10, 60, 20, 10], c)).toBe(true);
    expect(outsideShadowBox([35, 0, -10, 60, 20, 10], c)).toBe(false); // reaches into the box
    // along the light a tall house farther away still casts into the box
    expect(outsideShadowBox([-10, 0, 60, 10, 25, 80], c)).toBe(false);
    expect(outsideShadowBox([-10, 0, 300, 10, 25, 320], c)).toBe(true);
    expect(outsideShadowBox(null, c)).toBe(false);
  });
});

describe('fronts: relief quarters in parts for the shadow passes (geom/buildings.js)', () => {
  const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
  it.skipIf(!existsSync(CHUNK))('writes each quarter as 16 contiguous index ranges with bounds that hold them', async () => {
    const { buildBuildings } = await import('../src/world/geom/buildings.js');
    const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
    const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
    let used = 0;
    for (let c = 0; c < 4; c++) {
      const tile = JSON.parse(JSON.stringify(chunk.tiles['2_-2']));
      const out = buildBuildings(tile, { lod: 'near', relief: c, style: manifest.style, tileSize: 250 });
      const sh = out.shell;
      if (!sh) continue;
      expect(out.detail).toBe(null);
      expect(sh.parts.length).toBe(32);
      expect(sh.partBounds.length).toBe(96);
      let at = 0;
      for (let k = 0; k < 16; k++) {
        const start = sh.parts[2 * k];
        const n = sh.parts[2 * k + 1];
        expect(start).toBe(at);
        at += n;
        if (!n) continue;
        used++;
        const b = sh.partBounds.subarray(6 * k, 6 * k + 6);
        const P = sh.attributes.position;
        for (let i = start; i < start + n; i++) {
          const v = sh.index[i] * 3;
          for (let a = 0; a < 3; a++) {
            expect(P[v + a]).toBeGreaterThanOrEqual(b[a] - 1e-3);
            expect(P[v + a]).toBeLessThanOrEqual(b[a + 3] + 1e-3);
          }
        }
        // a part is a 31 m square of the quarter (walls that run on past it a little more)
        expect(b[3] - b[0]).toBeLessThan(125);
      }
      expect(at).toBe(sh.index.length);
      // the same walls as the quarter written in one piece
      const one = buildBuildings(JSON.parse(JSON.stringify(chunk.tiles['2_-2'])), { lod: 'near', relief: c, style: manifest.style, tileSize: 250, split: true });
      expect(sh.triangles).toBe(one.shell.triangles + (one.detail ? one.detail.triangles : 0));
    }
    expect(used).toBeGreaterThan(8);
  }, 180000);
});

describe('fronts: a part of a relief quarter is culled on its own', async () => {
  const { outsideShadowBox } = await import('../src/world/layers/buildings.js');
  const { OrthographicCamera } = await import('three');
  it('reads the box at an offset', () => {
    const c = new OrthographicCamera(-40, 40, 40, -40, 1, 600);
    c.position.set(0, 300, 0);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld(true);
    const boxes = new Float32Array([200, 0, 0, 210, 10, 10, -5, 0, -5, 5, 10, 5]);
    expect(outsideShadowBox(boxes, c, 0)).toBe(true);
    expect(outsideShadowBox(boxes, c, 6)).toBe(false);
  });
});

describe('fronts: the night clock of the lit windows (life.md 10.5)', async () => {
  const { nightClock } = await import('../src/world/layers/buildings.js');
  it('numbers the nights from noon to noon', () => {
    const a = Math.floor(nightClock({ dayOfYear: 340, time: 18 }));
    expect(Math.floor(nightClock({ dayOfYear: 340, time: 23.9 }))).toBe(a);
    expect(Math.floor(nightClock({ dayOfYear: 341, time: 3 }))).toBe(a); // after midnight: the same night
    expect(Math.floor(nightClock({ dayOfYear: 341, time: 11.9 }))).toBe(a);
    expect(Math.floor(nightClock({ dayOfYear: 341, time: 18 }))).toBe(a + 1);
    // a flat changes over within 0.1 day after noon (the shader adds 0.1 x its hash)
    expect(nightClock({ dayOfYear: 341, time: 12 + 2.4 }) - nightClock({ dayOfYear: 341, time: 12 })).toBeCloseTo(0.1, 6);
    expect(Number.isFinite(nightClock({}))).toBe(true);
    expect(Number.isFinite(nightClock(null))).toBe(true);
  });
});

describe('fronts: a skipped draw issues no draw call', async () => {
  const { skipDraw } = await import('../src/world/layers/buildings.js');
  const { BufferGeometry, BufferAttribute } = await import('three');
  it('puts the range past the end of the index (three.js returns before drawing a negative count)', () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(30), 3));
    g.setIndex(new BufferAttribute(new Uint16Array(27), 1));
    skipDraw(g);
    // as WebGLRenderer.renderBufferDirect clamps it
    const start = Math.max(g.drawRange.start, 0);
    const end = Math.min(g.drawRange.start + g.drawRange.count, g.index.count);
    expect(end - start).toBeLessThan(0);
  });
});

describe('fronts: small roof detail first in the near mesh, for the coarse shadow cascades', async () => {
  const { shadowSplit } = await import('../src/world/geom/buildings.js');
  it('moves the triangles of small codes to the front of the range and keeps the rest in order', () => {
    // 5 vertices, codes: 64, 73, 1, 76, 72
    const surf = new Uint8Array([64, 0, 0, 0, 73, 0, 0, 0, 1, 0, 0, 0, 76, 0, 0, 0, 72, 0, 0, 0]);
    const index = new Uint16Array([0, 2, 4, 1, 2, 3, 3, 0, 1, 2, 4, 0, 9, 9, 9]);
    const n = shadowSplit(index, 12, surf);
    expect(n).toBe(6);
    expect(Array.from(index)).toEqual([1, 2, 3, 3, 0, 1, 0, 2, 4, 2, 4, 0, 9, 9, 9]);
  });
  const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
  it.skipIf(!existsSync(CHUNK))('marks where the shadow range starts on a real tile', async () => {
    const { buildBuildings } = await import('../src/world/geom/buildings.js');
    const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
    const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
    const out = buildBuildings(chunk.tiles['2_-2'], { lod: 'near', style: manifest.style, tileSize: 250 });
    const m = out.mesh;
    const small = new Set([73, 75, 76, 77]);
    expect(m.shadowFrom % 3).toBe(0);
    expect(m.shadowFrom).toBeGreaterThan(0);
    expect(m.shadowFrom).toBeLessThan(m.cells[1]);
    const S = m.attributes.aSurf;
    for (let k = 0; k < m.cells[1]; k += 3) expect(small.has(S[m.index[k] * 4])).toBe(k < m.shadowFrom);
  }, 180000);
});

describe('fronts: the far shadow cascade leaves out what the cascade before it covers alone', async () => {
  const THREE = await import('three');
  const { trackCascades, needlessIn, insideCascade, hideNeedless, restoreInstances } = await import('../src/world/facade/shadowCull.js');
  function rig() {
    const scene = new THREE.Scene();
    const dir = new THREE.Vector3(0.3, 0.8, 0.2).normalize();
    const make = (r, every) => {
      const l = new THREE.DirectionalLight(0xffffff, 0);
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      const c = l.shadow.camera;
      c.left = -r;
      c.right = r;
      c.top = r;
      c.bottom = -r;
      c.near = 1;
      c.far = 6000;
      c.updateProjectionMatrix();
      l.shadow.radius = 1.1;
      l.shadow.normalBias = (2 * r) / 2048;
      l.shadow.autoUpdate = every;
      l.target.position.set(0, 0, 0);
      l.position.copy(dir).multiplyScalar(2000);
      scene.add(l, l.target);
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
      l.shadow.updateMatrices(l);
      return l;
    };
    const lights = [make(40, true), make(160, true), make(640, false), make(2560, false)];
    trackCascades(scene);
    return { scene, lights, dir };
  }
  const tile = (x, z) => [x, 0, z, x + 250, 60, z + 250];

  it('drops a near tile from the 2.5 km cascade only', () => {
    const { lights } = rig();
    const near = tile(-125, -125);
    expect(needlessIn(near, lights[3].shadow.camera)).toBe(true);
    expect(needlessIn(near, lights[2].shadow.camera)).toBe(false); // the 160 m cascade is drawn every frame
    expect(needlessIn(near, lights[1].shadow.camera)).toBe(false);
    expect(needlessIn(tile(560, -125), lights[3].shadow.camera)).toBe(false); // reaches the fade of the 640 m one
    expect(needlessIn([0, 0, 0, NaN, 1, 1], lights[3].shadow.camera)).toBe(false);
  });
  it('keeps the margin of the lookups at the edge', () => {
    const { lights } = rig();
    const cam = lights[2].shadow.camera;
    expect(insideCascade([-1, 0, -1, 1, 1, 1], cam, 0)).toBe(true);
    expect(insideCascade([-1, 0, -1, 1, 1, 1], cam, 640 * 0.84)).toBe(false);
  });
  it('asks for the far map again when the cascade before it moved after it left something out', () => {
    const { scene, lights, dir } = rig();
    expect(needlessIn(tile(-125, -125), lights[3].shadow.camera)).toBe(true);
    lights[3].shadow.needsUpdate = false;
    trackCascades(scene);
    expect(lights[3].shadow.needsUpdate).toBe(false); // nothing moved
    lights[2].target.position.set(128, 0, 0);
    lights[2].position.copy(dir).multiplyScalar(2000).add(lights[2].target.position);
    lights[2].target.updateMatrixWorld();
    lights[2].updateMatrixWorld();
    trackCascades(scene);
    expect(lights[3].shadow.needsUpdate).toBe(true);
    // until three moves the inner camera to its light, nothing is left out
    expect(needlessIn(tile(-125, -125), lights[3].shadow.camera)).toBe(false);
    lights[2].shadow.updateMatrices(lights[2]);
    expect(needlessIn(tile(-125, -125), lights[3].shadow.camera)).toBe(true);
  });
  it('hides batch instances for one pass and gives them back', () => {
    const { lights } = rig();
    const mat = new THREE.MeshBasicMaterial();
    const b = new THREE.BatchedMesh(4, 64, 96, mat);
    const g = new THREE.BoxGeometry(250, 60, 250).translate(125, 30, 125);
    const id = b.addGeometry(g);
    const a0 = b.addInstance(id);
    const a1 = b.addInstance(id);
    b.setMatrixAt(a0, new THREE.Matrix4().makeTranslation(-125, 0, -125));
    b.setMatrixAt(a1, new THREE.Matrix4().makeTranslation(1500, 0, 0));
    const out = [];
    hideNeedless(b, lights[3].shadow.camera, out);
    expect(out).toEqual([a0]);
    expect(b.getVisibleAt(a0)).toBe(false);
    expect(b.getVisibleAt(a1)).toBe(true);
    restoreInstances(b, out);
    expect(b.getVisibleAt(a0)).toBe(true);
    hideNeedless(b, lights[1].shadow.camera, out);
    expect(out.length).toBe(0);
  });
});

describe('fronts: the flood flags survive the frame colour in aSurf.z', async () => {
  const { FacadeWriter } = await import('../src/world/facade/writer.js');
  it('keeps flags 64 and 128 beside a frame colour index of 0..3', () => {
    const W = new FacadeWriter();
    for (const fb of [0, 64, 64 | 128]) {
      for (let fr = 0; fr < 4; fr++) {
        W.flagBits = 2 | fb;
        W.surf(16, 0, fr);
        expect(W.s2).toBe(2 | (fr << 4) | fb);
        expect(Math.floor(W.s2 / 16) % 4).toBe(fr); // the shader's frame index
        expect(Math.floor(W.s2 / 64) % 2).toBe(fb ? 1 : 0);
        expect(Math.floor(W.s2 / 128) % 2).toBe(fb & 128 ? 1 : 0);
      }
    }
  });
});

describe('fronts: offices keep office hours (life.md 10.5)', async () => {
  const { officeLight, cleanerAt } = await import('../src/world/layers/buildings.js');
  const { winBits } = await import('../src/world/facade/emit.js');
  const { LIT_HOME, LIT_STAIR, LIT_SHOP } = await import('../src/world/facade/plan.js');
  const D = Math.PI / 180;
  it('lights the offices in the dark hours of the working day, then leaves a guard', () => {
    expect(officeLight({ sunAltitude: -2 * D, time: 9, dayOfYear: 350, cloudCover: 0 })).toBeCloseTo(0.85, 3);
    expect(officeLight({ sunAltitude: -20 * D, time: 17, dayOfYear: 350, cloudCover: 0 })).toBeCloseTo(0.85, 3);
    expect(officeLight({ sunAltitude: -25 * D, time: 20, dayOfYear: 350, cloudCover: 0 })).toBeCloseTo(0.02, 3);
    expect(officeLight({ sunAltitude: -40 * D, time: 3, dayOfYear: 350, cloudCover: 0 })).toBeCloseTo(0.02, 3);
    // by day nothing shows, unless the winter overcast is heavy
    expect(officeLight({ sunAltitude: 8 * D, time: 12, dayOfYear: 350, cloudCover: 0.2 })).toBe(0);
    expect(officeLight({ sunAltitude: 8 * D, time: 12, dayOfYear: 350, cloudCover: 1 })).toBeCloseTo(0.85, 3);
    expect(officeLight({ sunAltitude: 40 * D, time: 12, dayOfYear: 172, cloudCover: 1 })).toBe(0);
    // the share moves over half an hour, so the windows go out one by one
    const a = officeLight({ sunAltitude: -20 * D, time: 19, dayOfYear: 350 });
    expect(a).toBeGreaterThan(0.02);
    expect(a).toBeLessThan(0.85);
    expect(officeLight({})).toBe(0);
  });
  it('sends the cleaner up the floors from 19:00 to 21:00', () => {
    expect(cleanerAt({ sunAltitude: -25 * D, time: 18.5 })).toBe(-1);
    expect(cleanerAt({ sunAltitude: -25 * D, time: 19 })).toBe(0);
    expect(cleanerAt({ sunAltitude: -25 * D, time: 20 })).toBeCloseTo(0.5, 6);
    expect(cleanerAt({ sunAltitude: -25 * D, time: 21 })).toBe(-1);
    expect(cleanerAt({ sunAltitude: 10 * D, time: 20 })).toBe(-1); // a white night: no window light
  });
  it('marks only the home windows of an office with bit 128', () => {
    expect(winBits(1, LIT_HOME, 2, true)).toBe(1 | (2 << 4) | 128);
    expect(winBits(1, LIT_HOME, 2, false)).toBe(1 | (2 << 4));
    expect(winBits(0, LIT_STAIR, 0, true)).toBe(LIT_STAIR << 2);
    expect(winBits(0, LIT_SHOP, 0, true)).toBe(LIT_SHOP << 2);
  });
  it('writes the bit at every level of an office and at none of a block of flats', async () => {
    const { buildBuildings } = await import('../src/world/geom/buildings.js');
    const STYLE = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8')).style;
    const rc = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
    const tileOf = (k) => ({
      i: 0, j: 0, ways: [{ id: 1, n: 'Тестовая улица', k: 'residential', p: [10000, 11500, 17000, 11500] }],
      buildings: [{ id: 7, k, h: 18, lv: 5, rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic', yr: 1880, p: [rc(110, 120, 160, 135)] }],
      parts: [],
    });
    // codes 0 (mid wall), 16 (a floor panel), 17 (a relief window) carry the window bits in aWin.y
    const count = (mesh) => {
      let office = 0;
      let wins = 0;
      const S = mesh.attributes.aSurf;
      const W = mesh.attributes.aWin;
      for (let v = 0; v < S.length / 4; v++) {
        const c = S[v * 4];
        if (c !== 0 && c !== 16 && c !== 17) continue;
        wins++;
        if (W[v * 4 + 1] >= 128) office++;
      }
      return { office, wins };
    };
    for (const k of ['office', 'apartments']) {
      const levels = [buildBuildings(tileOf(k), { lod: 'mid', style: STYLE }).mesh, buildBuildings(tileOf(k), { lod: 'near', style: STYLE }).mesh];
      const relief = buildBuildings(tileOf(k), { lod: 'near', relief: 1, style: STYLE }).shell;
      expect(relief).toBeTruthy();
      levels.push(relief);
      for (const m of levels) {
        const { office, wins } = count(m);
        expect(wins).toBeGreaterThan(0);
        if (k === 'office') expect(office).toBeGreaterThan(0);
        else expect(office).toBe(0);
      }
    }
  });
});
