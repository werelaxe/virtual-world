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
  it('counts the column over a front door as a stair (lit all night), on street fronts only', () => {
    const cols = new Uint8Array(12).fill(COL_WIN);
    cols[5] = COL_DOOR;
    expect(decode(midStairBits({ raised: false }, { cols, front: true }, 12))).toEqual({ raised: 0, s0: 5, sd: 0 });
    expect(midStairBits({ raised: false }, { cols, front: false }, 12)).toBe(0);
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

    // shop spill lights (life.md 10.3): one per shop window of a street front, low, just in front of the glass
    const S = out.spill;
    expect(S).toBeInstanceOf(Float32Array);
    expect(S.length % 4).toBe(0);
    let shops = 0;
    for (const w of zones.walls) if (w.kind === 'street' && !w.blank) for (const o of w.ground) if (o.type === 'shop') shops++;
    expect(S.length / 4).toBe(Math.min(shops, 240));
    expect(out.stats.spill).toBe(S.length / 4);
    expect(S.length / 4).toBeGreaterThan(20);
    for (let k = 0; k < S.length; k += 4) {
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
  }, 60000);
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
