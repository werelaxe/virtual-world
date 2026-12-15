// Pure geometry of the water, the embankments and the bridges (no DOM, no GPU).
import { describe, it, expect } from 'vitest';
import { shoreField, fieldShoreDistance, SHORE_ZERO } from '../src/world/water/field.js';
import { iceForDay } from '../src/world/water/ice.js';
import { makeWaveData } from '../src/world/water/waves.js';
import { bayCount, offsetLine, inPolygon, lineLength } from '../src/world/embankments/shore.js';
import { classifyBank, RAIL, POST, RAILINGS, WALL } from '../src/world/embankments/rules.js';
import { railingPattern, buildKit } from '../src/world/embankments/patterns.js';
import { buildEmbankments, BAY_STRIDE, POST_STRIDE } from '../src/world/embankments/build.js';
import { bridgeStyle, spanLayout, BRIDGE, STRUCT } from '../src/world/bridges/types.js';
import { wetRuns, layoutSpans, undersideFn, buildBridges } from '../src/world/bridges/build.js';
import { deckProfile } from '../src/world/bridges.js';
import { drawOpening } from '../src/world/bridges/schedule.js';

const finite = (arr) => Array.prototype.every.call(arr, (v) => Number.isFinite(v));

describe('shore field', () => {
  it('is positive in the water and negative on land', () => {
    const w = 64;
    const h = 64;
    const alpha = new Uint8Array(w * h).fill(255);
    for (let y = 20; y < 44; y++) for (let x = 0; x < w; x++) alpha[y * w + x] = 0; // a river across
    const data = shoreField(alpha, w, h);
    expect(data.length).toBe(w * h * 2);
    const field = { data, width: w, height: h, minE: 0, maxN: 64, pixel: 1 };
    expect(fieldShoreDistance(field, 32, -32)).toBeGreaterThan(5); // middle of the river (z = -n)
    expect(fieldShoreDistance(field, 32, -2)).toBeLessThan(0); // far bank
    expect(data[(32 * w + 32) * 2]).toBeGreaterThan(SHORE_ZERO);
  });
});

describe('ice and waves', () => {
  it('follows the ice calendar', () => {
    expect(iceForDay(172)).toBe(0);
    expect(iceForDay(15)).toBe(1);
    expect(iceForDay(330)).toBeGreaterThan(0);
    expect(iceForDay(330)).toBeLessThan(1);
    expect(iceForDay(100)).toBeGreaterThan(0);
    expect(iceForDay(100)).toBeLessThan(1);
  });
  it('makes a finite wave texture', () => {
    const d = makeWaveData(32);
    expect(d.length).toBe(32 * 32 * 4);
    expect(finite(d)).toBe(true);
  });
});

describe('embankment rules and shore lines', () => {
  it('gives each river its railing', () => {
    expect(classifyBank('Фонтанка', 'river', 1500, -700, true).rail).toBe(RAIL.FON);
    expect(classifyBank('Мойка', 'river', 0, 0, true).rail).toBe(RAIL.MOI);
    expect(classifyBank('канал Грибоедова', 'canal', 0, 0, true).rail).toBe(RAIL.GRI);
    const neva = classifyBank('Большая Нева', 'river', 0, 300, false);
    expect(neva.parapet).toBe(true);
    expect(neva.wall).toBe(WALL.NEVA);
  });
  it('divides and offsets lines', () => {
    expect(bayCount(10, 3)).toBe(3);
    expect(bayCount(0.5, 3)).toBe(1);
    const line = [0, 0, 10, 0, 10, 10];
    const off = offsetLine(line, 1);
    expect(off.length).toBe(line.length);
    expect(Math.abs(lineLength(off) - lineLength(line))).toBeLessThan(2.5);
    expect(inPolygon([[0, 0, 10, 0, 10, 10, 0, 10]], 5, 5)).toBe(true);
    expect(inPolygon([[0, 0, 10, 0, 10, 10, 0, 10]], 15, 5)).toBe(false);
  });
});

describe('railing kit', () => {
  it('keeps every pattern inside its bay', () => {
    for (const type of Object.values(RAIL)) {
      if (!type) continue;
      const pat = railingPattern(type);
      expect(pat.prims.length, `rail ${type}`).toBeGreaterThan(3);
      expect(pat.clear).toBe(RAILINGS[type].clear);
      for (const p of pat.prims) {
        if (p[0] !== 'b') continue;
        for (const x of [p[1], p[3]]) expect(x).toBeGreaterThanOrEqual(-0.05), expect(x).toBeLessThanOrEqual(pat.clear + 0.05);
        for (const y of [p[2], p[4]]) expect(y).toBeGreaterThanOrEqual(-0.05), expect(y).toBeLessThanOrEqual(pat.height + 0.05);
      }
    }
  });
  it('builds every post and rail', () => {
    const kit = buildKit();
    for (const type of Object.values(POST)) {
      if (!type) continue;
      expect(kit.posts[type].triangles, `post ${type}`).toBeGreaterThan(0);
      expect(finite(kit.posts[type].position)).toBe(true);
    }
    for (const type of Object.values(RAIL)) if (type) expect(kit.rails[type].triangles).toBeGreaterThan(0);
  });
});

/** A tile with a canal 30 m wide running north-south through x = 100..130 (tile cm). */
function canalTile(name, bridge) {
  const ring = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1].map((v) => v * 100);
  return {
    land: [[ring(0, 0, 100, 250)], [ring(130, 0, 250, 250)]],
    water: [{ k: 'river', n: name, p: [ring(100, 0, 130, 250)] }],
    roads: [],
    areas: [],
    barriers: [],
    bridges: bridge ? [bridge] : [],
  };
}

describe('embankment builder', () => {
  it('builds walls and Fontanka railings along a canal', () => {
    const res = buildEmbankments(canalTile('Фонтанка'), { i: 6, j: -3, tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 });
    expect(res.mesh).toBeTruthy();
    expect(res.mesh.triangles).toBeGreaterThan(50);
    expect(finite(res.mesh.attributes.position)).toBe(true);
    expect(res.bays.length % BAY_STRIDE).toBe(0);
    expect(res.bays.length / BAY_STRIDE).toBeGreaterThan(50);
    let fon = 0;
    for (let k = 0; k < res.posts.length; k += POST_STRIDE) if (res.posts[k + 5] === POST.FON) fon++;
    expect(fon).toBeGreaterThan(50);
    expect(res.segs.length).toBeGreaterThan(0);
  });
});

describe('bridge styles and spans', () => {
  it('knows the named bridges', () => {
    const pal = bridgeStyle({ n: 'Дворцовый мост', k: 'road', L: 254, wt: 1 }, 'Большая Нева', 170, 28);
    expect(pal.type).toBe(BRIDGE.NEVA);
    expect(pal.rail).toBe(RAIL.PAL);
    expect(pal.lamp).toBe(POST.NEVALAMP);
    const ani = bridgeStyle({ n: 'Аничков мост', k: 'road', L: 55, wt: 1 }, 'Фонтанка', 40, 38);
    expect(ani.corner).toBe(POST.PED_HORSE);
    expect(ani.cornerAnchor).toBe('horse-tamer');
  });
  it('dresses unnamed bridges by the water under them', () => {
    expect(bridgeStyle({ k: 'road', L: 40, wt: 1 }, 'Фонтанка', 38, 20).nSpans).toBe(3);
    expect(bridgeStyle({ k: 'road', L: 30, wt: 1 }, 'Мойка', 22, 16).rail).toBe(RAIL.MOI);
    expect(bridgeStyle({ k: 'road', L: 30, wt: 0 }, undefined, 0, 12).type).toBe(BRIDGE.DRY);
  });
  it('fits the spans and piers into the wet run exactly', () => {
    const st = bridgeStyle({ n: 'Дворцовый мост', k: 'road', L: 254, wt: 1 }, 'Большая Нева', 240, 28);
    const lay = spanLayout(st, 240);
    expect(lay.spans.length).toBe(5);
    const total = lay.spans.reduce((a, b) => a + b, 0) + lay.piers.reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(240, 6);
    const { spans, piers } = layoutSpans(st, [[5, 245]]);
    expect(spans[0].a).toBe(5);
    expect(spans[spans.length - 1].b).toBeCloseTo(245, 6);
    expect(piers.length).toBe(4);
  });
  it('finds the wet part of an axis', () => {
    const ax = [0, 0, 100, 0];
    const runs = wetRuns(ax, 100, 5, 5, (e) => e > 30 && e < 70);
    expect(runs.length).toBe(1);
    expect(runs[0][0]).toBeGreaterThan(27);
    expect(runs[0][0]).toBeLessThan(33);
    expect(runs[0][1]).toBeGreaterThan(67);
    expect(runs[0][1]).toBeLessThan(73);
  });
  it('vaults a stone arch under the deck', () => {
    const prof = { L: 40, rise: 1.5, ramp: 0.5, th: 1.0 };
    const st = bridgeStyle({ k: 'road', L: 40, wt: 1 }, 'Мойка', 30, 16);
    const under = undersideFn(prof, { ...st, struct: STRUCT.STONE }, [{ a: 5, b: 35 }], 0.15, -2.6);
    const mid = under(20);
    expect(mid).toBeLessThan(deckProfile(prof, 20, 0.15));
    expect(under(5.01)).toBeLessThan(mid - 1);
    expect(under(5.01)).toBeGreaterThan(-2.6);
    expect(under(2)).toBeCloseTo(deckProfile(prof, 2, 0.15) - 1.0, 6);
  });
});

describe('bridge builder', () => {
  // a road bridge 20 m wide across the canal of canalTile, axis from x = 90 to 140 at y = 125 (tile metres)
  const i = 6;
  const j = -3;
  const T = 250;
  const deckRing = [90, 115, 140, 115, 140, 135, 90, 135].map((v) => v * 100);
  const bridge = { id: 7, k: 'road', p: [deckRing], ax: [i * T + 90, j * T + 125, i * T + 140, j * T + 125], L: 50, rise: 1.6, ramp: 0.4, th: 0.9, wt: 1 };
  const tile = canalTile('Мойка', bridge);
  const opts = { i, j, tileSize: T, curbHeight: 0.15, waterLevel: -2.6 };

  it('builds deck, vault, railings and corners near the player', () => {
    const res = buildBridges(tile, { ...opts, lod: 'near' });
    expect(res.mesh.triangles).toBeGreaterThan(100);
    expect(finite(res.mesh.attributes.position)).toBe(true);
    expect(res.bridges[0].water).toBe('Мойка');
    expect(res.bridges[0].spans.length).toBe(1);
    const sp = res.bridges[0].spans[0];
    expect(sp.a).toBeGreaterThan(5);
    expect(sp.b).toBeLessThan(45);
    expect(res.bays.length / BAY_STRIDE).toBeGreaterThan(10);
    let moi = 0;
    let obelisks = 0;
    for (let k = 0; k < res.posts.length; k += POST_STRIDE) {
      if (res.posts[k + 5] === POST.MOI) moi++;
      if (res.posts[k + 5] === POST.OBELISK) obelisks++;
    }
    expect(moi).toBeGreaterThan(0);
    expect(obelisks).toBe(4);
    // the deck never rises above the profile plus the kerb, nothing hangs below the river bed
    const pos = res.mesh.attributes.position;
    let maxY = -Infinity;
    let minY = Infinity;
    for (let k = 1; k < pos.length; k += 3) {
      maxY = Math.max(maxY, pos[k]);
      minY = Math.min(minY, pos[k]);
    }
    expect(maxY).toBeLessThanOrEqual(0.15 + 1.6 + 0.13);
    expect(minY).toBeGreaterThanOrEqual(-2.6 - 1.4 - 1e-3);
    expect(res.segs.length / 6).toBeGreaterThan(1);
  });

  it('keeps the far version light', () => {
    const near = buildBridges(tile, { ...opts, lod: 'near' });
    const mid = buildBridges(tile, { ...opts, lod: 'mid' });
    expect(mid.bays.length).toBe(0);
    expect(mid.posts.length).toBe(0);
    expect(mid.mesh.triangles).toBeLessThan(near.mesh.triangles);
  });
});

describe('drawbridge timetable', () => {
  it('raises Palace Bridge in the summer night only', () => {
    expect(drawOpening('Дворцовый мост', 2, 180)).toBe(1);
    expect(drawOpening('Дворцовый мост', 3.0, 180)).toBe(0); // closed between the two openings
    expect(drawOpening('Дворцовый мост', 13, 180)).toBe(0);
    expect(drawOpening('Дворцовый мост', 2, 20)).toBe(0); // winter
    expect(drawOpening('Аничков мост', 2, 180)).toBe(0);
    const rising = drawOpening('Дворцовый мост', 1 + 12 / 60, 180);
    expect(rising).toBeGreaterThan(0);
    expect(rising).toBeLessThan(1);
  });
});
