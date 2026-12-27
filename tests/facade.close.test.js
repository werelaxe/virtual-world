// The fronts at arm's length: tenants behind the shop glass, glazed bay windows, ground floors under an overhang,
// what hangs in a carriage passage, the marks the rain leaves.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { planTile, COL_SHOP, COL_SHOPDOOR } from '../src/world/facade/plan.js';
import { tradeOf, assignTrades, TRADE_CAFE, TRADE_FLOWERS, TRADE_VACANT, TRADE_PHARMACY, TRADE_BOOKS, TRADE_CLOTHES, TRADE_FOOD, TRADE_GOODS, TRADE_BANK, TRADE_GIFTS, TRADE_PHONES } from '../src/world/facade/trades.js';
import { bayAxes } from '../src/world/facade/elements/balcony.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { SURF_WINDOW, SURF_PLAIN, SURF_STONE, TRIM_MOULD } from '../src/world/facade/writer.js';
import { jambs } from '../src/world/facade/elements/window.js';
import { KIND_STREET } from '../src/world/facade/segments.js';
import { INTERIOR_GLSL } from '../src/world/facade/interior.js';
import { WEAR_GLSL } from '../src/world/facade/wear.js';
import { applyFacadeMaterial, setFacadeDetail, FACADE_DETAIL } from '../src/world/facade/material.js';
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
    expect(tradeOf('shop:mobile_phone')).toBe(TRADE_PHONES);
    expect(tradeOf('craft:electronics_repair')).toBe(TRADE_PHONES);
    expect(tradeOf('shop:gift')).toBe(TRADE_GIFTS);
    expect(tradeOf('shop:outpost')).toBe(TRADE_BANK);
    expect(tradeOf('shop:hardware')).toBe(TRADE_GOODS);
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
      expect(o.trade).toBeLessThan(15);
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
  it('hangs cable boxes on the piers of yards only and tells the plinth its height', () => {
    let piers = 0;
    let plinths = 0;
    for (let q = 0; q < 4; q++) {
      const m = buildBuildings(KAZAN, { lod: 'near', relief: q, style: STYLE }).shell;
      if (!m) continue;
      const { position, aSurf, aCell } = m.attributes;
      for (let i = 0; i < aSurf.length; i += 4) {
        if (aSurf[i] === SURF_PLAIN && (aCell[i + 3] & 16)) {
          piers++;
          expect(aSurf[i + 2] & 2, 'a street front').toBe(0);
          expect(position[(i / 4) * 3 + 1]).toBeLessThan(9); // the ground floor
        }
        // the piers where notices are pasted (wear.js facNotices): street fronts only, never together with the yard mark
        if (aSurf[i] === SURF_PLAIN && (aCell[i + 3] & 32)) {
          expect(aSurf[i + 2] & 2, 'a street front').toBe(2);
          expect(aCell[i + 3] & 16).toBe(0);
          expect(position[(i / 4) * 3 + 1]).toBeLessThan(9);
        }
        if (aSurf[i] === SURF_STONE && aCell[i + 1] > 0) {
          plinths++;
          expect(aCell[i + 1] * 0.02).toBeLessThan(2.6);
        }
      }
    }
    expect(piers).toBeGreaterThan(50);
    expect(plinths).toBeGreaterThan(100);
  });
});

describe('the band round an opening', () => {
  it('its mouldings go up the jambs: uv runs across the band from the edge of the opening', () => {
    const faces = [];
    let cell = [];
    const W = { cell: (...a) => (cell = a), box() {}, face: (u0, v0, u1, v1, w, s0, t0, s1) => faces.push({ cell, u0, u1, s0, s1 }) };
    jambs(W, 1, 2, 0, 2, 0.17, 0.05, TRIM_MOULD);
    expect(faces.map((f) => f.cell)).toEqual([[TRIM_MOULD, 1], [TRIM_MOULD, 1]]);
    // 0 at the opening, the width of the band at its outer edge, on both sides
    expect([faces[0].u1, faces[0].s1, faces[0].s0]).toEqual([1, 0, 0.17]);
    expect([faces[1].u0, faces[1].s0, faces[1].s1]).toEqual([2, 0, 0.17]);
    expect(cell).toEqual([TRIM_MOULD]);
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

describe('setting `facade.detail` (the define FAC_DETAIL)', () => {
  /** What is left of a shader for one value of FAC_DETAIL (the other directives stay). */
  const strip = (src, v) => {
    const out = [], on = [];
    for (const l of src.split('\n')) {
      const m = /^\s*#(if|ifdef|ifndef|else|endif)\b(.*)/.exec(l);
      const live = on.every((x) => x.live);
      if (!m) {
        if (live) out.push(l);
        continue;
      }
      if (m[1] === 'else') {
        if (on[on.length - 1].own) on[on.length - 1].live = !on[on.length - 1].live;
      } else if (m[1] === 'endif') on.pop();
      else {
        const q = /^\s*FAC_DETAIL > (\d)/.exec(m[2]);
        on.push({ own: !!q, live: q ? v > Number(q[1]) : true });
      }
    }
    expect(on.length).toBe(0);
    return out.join('\n');
  };
  const mat = new MeshStandardMaterial();
  applyFacadeMaterial(mat, {});
  const shader = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
  mat.onBeforeCompile(shader, null);
  const calls = (src, fn) => (src.match(new RegExp(`\\b${fn}\\(`, 'g')) || []).length - (src.match(new RegExp(`(vec3|vec4|float|int|void) ${fn}\\(`, 'g')) || []).length;

  it('leaves the rooms, the shops and the wear out of the program', () => {
    const at = [0, 1, 2].map((v) => strip(shader.fragmentShader, v));
    for (const src of at) expect((src.match(/\{/g) || []).length).toBe((src.match(/\}/g) || []).length);
    for (const fn of ['facRoom', 'facShop', 'facSill']) {
      expect(calls(at[0], fn)).toBe(0);
      expect(calls(at[2], fn)).toBeGreaterThan(0);
    }
    expect(calls(at[1], 'facShop')).toBeGreaterThan(0);
    // the long function of the shelves is inlined at every call: once for the room, once for the display at the glass
    expect(calls(at[2], 'facShelf')).toBe(2);
    expect(calls(at[1], 'facShelf')).toBe(1);
    const size = at.map((src) => src.length);
    expect(size[0]).toBeLessThan(size[1]);
    expect(size[1]).toBeLessThan(size[2]);
  });

  it('is part of the program key and asks for a new program only when it changes', () => {
    const v0 = mat.version;
    expect(setFacadeDetail(mat, 'simple')).toBe(true);
    expect(mat.defines.FAC_DETAIL).toBe(FACADE_DETAIL.simple);
    expect(mat.version).toBeGreaterThan(v0);
    expect(setFacadeDetail(mat, 'simple')).toBe(false);
    expect(setFacadeDetail(mat, 'no such level')).toBe(true);
    expect(mat.defines.FAC_DETAIL).toBe(FACADE_DETAIL.full);
    expect(mat.defines.STANDARD).toBe('');
  });
});
