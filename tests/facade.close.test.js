// The fronts at arm's length: tenants behind the shop glass, glazed bay windows, ground floors under an overhang,
// what hangs in a carriage passage, the marks the rain leaves.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { planTile, COL_SHOP, COL_SHOPDOOR } from '../src/world/facade/plan.js';
import { tradeOf, assignTrades, TRADE_CAFE, TRADE_FLOWERS, TRADE_VACANT, TRADE_PHARMACY, TRADE_BOOKS, TRADE_CLOTHES, TRADE_FOOD, TRADE_GOODS, TRADE_BANK } from '../src/world/facade/trades.js';
import { bayAxes } from '../src/world/facade/elements/balcony.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { SURF_WINDOW, SURF_PLAIN } from '../src/world/facade/writer.js';
import { KIND_STREET } from '../src/world/facade/segments.js';
import { INTERIOR_GLSL } from '../src/world/facade/interior.js';
import { WEAR_GLSL } from '../src/world/facade/wear.js';
import { buildBuildings } from '../src/world/geom/buildings.js';
import { placeTile } from '../src/world/signage/place.js';
import { defaultMetrics } from '../src/world/signage/glyphs.js';
import { INVENTED_TRADES } from '../src/world/signage/text.js';

const ROOT = new URL('..', import.meta.url).pathname;
const STYLE = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8')).style;
const chunk = (f, key) => {
  const p = `${ROOT}public/data/spb/chunks/${f}`;
  return existsSync(p) ? JSON.parse(gunzipSync(readFileSync(p)).toString('utf8')).tiles[key] : null;
};
const KAZAN = chunk('0_-1.vwz', '2_-2');
const shopsOf = (plan) => plan.volumes.flatMap((vp) => vp.segs.filter((s) => s.front && s.open.length).map((s) => ({ vp, s, open: s.open.filter((o) => o.type === COL_SHOP || o.type === COL_SHOPDOOR) }))).filter((q) => q.open.length);

describe('tenants (street.md 4.3, 4.5)', () => {
  it('knows the trades of the data and of the invented signs', () => {
    expect(tradeOf('amenity:cafe')).toBe(TRADE_CAFE);
    expect(tradeOf('shop:florist')).toBe(TRADE_FLOWERS);
    expect(tradeOf('amenity:pharmacy')).toBe(TRADE_PHARMACY);
    expect(tradeOf('shop:books')).toBe(TRADE_BOOKS);
    expect(tradeOf('shop:clothes')).toBe(TRADE_CLOTHES);
    expect(tradeOf('shop:supermarket')).toBe(TRADE_FOOD);
    expect(tradeOf('amenity:bank')).toBe(TRADE_BANK);
    expect(tradeOf('vacant')).toBe(TRADE_VACANT);
    expect(tradeOf('shop:mobile_phone')).toBe(TRADE_GOODS);
    expect(tradeOf(undefined)).toBe(TRADE_GOODS);
    for (const [k] of INVENTED_TRADES) expect(tradeOf(k)).toBeLessThan(16);
  });

  const seg = (open, tenants) => ({ key: 7, tierA: false, tenants, open });
  const shop = (x0, x1, type = COL_SHOP) => ({ type, x0, x1, y0: 0.6, y1: 3 });
  it('gives one tenant the whole run and splits a shared one between two', () => {
    const one = seg([shop(1, 3), shop(4, 6), shop(7, 8, COL_SHOPDOOR)], [{ u: 2, k: 'shop:books' }]);
    assignTrades(11, one);
    expect(one.open.map((o) => o.trade)).toEqual([TRADE_BOOKS, TRADE_BOOKS, TRADE_BOOKS]);
    expect(new Set(one.open.map((o) => o.tenant)).size).toBe(1);
    expect(one.open.map((o) => o.nth)).toEqual([0, 1, 2]);
    const two = seg([shop(1, 3), shop(4, 6), shop(7, 9), shop(10, 12)], [{ u: 11, k: 'amenity:cafe' }, { u: 2, k: 'shop:florist' }]);
    assignTrades(11, two);
    expect(two.open.map((o) => o.trade)).toEqual([TRADE_FLOWERS, TRADE_FLOWERS, TRADE_CAFE, TRADE_CAFE]);
    expect(two.open[0].tenant).not.toBe(two.open[3].tenant);
  });

  it.skipIf(!KAZAN)('gives every shop of a real street an interior, the same every time, and neighbours that differ', () => {
    const a = shopsOf(planTile(KAZAN, STYLE));
    const b = shopsOf(planTile(KAZAN, STYLE));
    expect(a.length).toBeGreaterThan(10);
    const kinds = new Set();
    a.forEach((q, i) => q.open.forEach((o, k) => {
      expect(o.trade).toBeGreaterThanOrEqual(0);
      expect(o.trade).toBeLessThan(13);
      expect(o.tenant).toBeGreaterThan(0);
      expect(o.tenant).toBeLessThan(256);
      expect([o.trade, o.tenant, o.nth]).toEqual([b[i].open[k].trade, b[i].open[k].tenant, b[i].open[k].nth]);
      kinds.add(o.trade);
    }));
    expect(kinds.size).toBeGreaterThan(6);
  });

  it.skipIf(!KAZAN)('draws its invented tenants from the stream of the sign over them', () => {
    const plan = planTile(KAZAN, STYLE);
    const starts = new Set();
    for (const { vp, open } of shopsOf(plan)) {
      let end = -99;
      for (const o of open) {
        if (o.x0 - end >= 1.8) starts.add(`inv:${vp.bid}:${Math.round(o.x0 * 10)}`);
        end = Math.max(end, o.x1);
      }
    }
    const out = placeTile(KAZAN, facadeZones(KAZAN, STYLE), { metrics: defaultMetrics(), tileSize: 250, density: 1 });
    const ids = JSON.stringify(out.items || out.labels || out.info || out).match(/inv:\d+:-?\d+/g) || [];
    expect(ids.length).toBeGreaterThan(3);
    const hit = ids.filter((id) => starts.has(id)).length;
    expect(hit / ids.length).toBeGreaterThan(0.9);
  });
});

describe('bay windows (architecture.md 2.3 `bay.*`)', () => {
  it('glazes every face wide enough for a pane', () => {
    for (let len = 0.55; len < 4; len += 0.05) for (const front of [true, false]) for (const pick of [0, 0.5, 0.99]) {
      const n = bayAxes(len, front, pick);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
      expect(len / n).toBeGreaterThan(0.54);
    }
  });
  it.skipIf(!KAZAN)('puts windows on every bay of a real tile', () => {
    let bays = 0;
    for (const vp of planTile(KAZAN, STYLE).volumes) for (const s of vp.segs) for (const b of s.bays) {
      bays++;
      expect(bayAxes(b.x1 - b.x0 - 2 * b.cham, true, 0.5)).toBeGreaterThan(0);
      if (b.top) expect(b.f1 + 1).toBeLessThan(vp.stack.lv); // a door opens on to the balcony
    }
    expect(bays).toBeGreaterThan(0);
  });
});

describe('ground floors', () => {
  const tile = chunk('-1_2.vwz', '-4_9');
  it.skipIf(!tile)('opens the wall under an overhang to the street (Bolshoy P.S., corner house)', () => {
    let under = 0;
    for (const vp of planTile(tile, STYLE).volumes) for (const s of vp.segs) if (s.under) {
      under++;
      expect(s.kind).toBe(KIND_STREET);
      if (s.L > 8) expect(s.open.length).toBeGreaterThan(0);
      expect(s.balc.length + s.bays.length).toBe(0);
    }
    expect(under).toBeGreaterThan(0);
  });
});

describe.skipIf(!KAZAN)('relief level', () => {
  it('carries the tenant to the glass, the marks of the rain to the wall, and no bad numbers', () => {
    let glass = 0;
    let marks = 0;
    for (let q = 0; q < 4; q++) {
      const r = buildBuildings(KAZAN, { lod: 'near', relief: q, style: STYLE });
      for (const m of [r.shell, r.detail]) {
        if (!m) continue;
        const { position, aSurf, aCell, aWin } = m.attributes;
        for (let i = 0; i < position.length; i++) if (!Number.isFinite(position[i])) throw new Error('NaN');
        for (let i = 0; i < aSurf.length; i += 4) {
          if (aSurf[i] === SURF_WINDOW && ((aWin[i + 1] >> 2) & 3) === 2 && aWin[i] > 0) glass++;
          if (aSurf[i] === SURF_PLAIN && aCell[i + 3] > 0) marks++;
        }
      }
    }
    expect(glass).toBeGreaterThan(100);
    expect(marks).toBeGreaterThan(1000);
  });
});

describe('shader text', () => {
  it('has no texture reads and no powers of numbers that may be negative', () => {
    for (const g of [INTERIOR_GLSL, WEAR_GLSL]) {
      expect(g).not.toMatch(/texture(2D|Lod)?\s*\(/);
      expect(g).not.toMatch(/\bpow\s*\(/);
      expect((g.match(/\{/g) || []).length).toBe((g.match(/\}/g) || []).length);
    }
  });
});
