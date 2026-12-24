/** Opening hours of the shops after dark (src/world/facade/hours.js): shares of lit windows by the hour and the trade. */
import { describe, it, expect } from 'vitest';
import { DISPLAY, HOURS_GLSL, STANDBY, shopHour, shopLamp, shopOn } from '../src/world/facade/hours.js';
import { INTERIOR_GLSL } from '../src/world/facade/interior.js';
import { GLASS_GLSL } from '../src/world/landmark/glass.js';

const [GOODS, FOOD, CLOTHES, FLOWERS, BOOKS, PHARMACY, CAFE, BANK, VACANT, BEAUTY, BAKERY, LOBBY, SHOES] = Array.from({ length: 13 }, (_, k) => k);
/** Share of the tenants 1..255 of a trade whose window is lit at a clock hour. */
function share(trade, h, first = 0) {
  let n = 0;
  for (let k = 1; k < 256; k++) if (shopOn(trade, k / 255, shopHour(h), first) >= DISPLAY * 0.7) n++;
  return n / 255;
}
/** A shopping street: how many of each trade in twenty. */
const MIX = [[GOODS, 2], [FOOD, 2], [CLOTHES, 3], [FLOWERS, 0.7], [BOOKS, 0.7], [PHARMACY, 1.2], [CAFE, 4], [BANK, 1.5], [VACANT, 0.5], [BEAUTY, 1], [BAKERY, 1], [LOBBY, 0.5], [SHOES, 1.5]];
const street = (h, first) => MIX.reduce((s, [t, w]) => s + share(t, h, first) * w, 0) / MIX.reduce((s, [, w]) => s + w, 0);

describe('shop hours', () => {
  it('lights most windows of a first-class street in the evening and a part of them all night', () => {
    for (const h of [17, 18, 20, 21]) expect(street(h, 1)).toBeGreaterThan(0.85);
    expect(street(23, 1)).toBeGreaterThan(0.6);
    expect(street(3, 1)).toBeGreaterThan(0.2);
    expect(street(3, 1)).toBeLessThan(0.45);
  });
  it('keeps the shares of street.md 4.5 on an ordinary street', () => {
    expect(street(23, 0)).toBeGreaterThan(0.5);
    expect(street(23, 0)).toBeLessThan(0.72);
    expect(street(3, 0)).toBeGreaterThan(0.15);
    expect(street(3, 0)).toBeLessThan(0.3);
    for (const h of [18, 21, 23, 2]) expect(street(h, 1)).toBeGreaterThanOrEqual(street(h, 0));
  });
  it('closes by trade: cafes late, banks early, a lobby never, an empty shop always dark', () => {
    expect(share(CAFE, 22.4)).toBe(1);
    expect(share(CAFE, 1)).toBeGreaterThan(0.25);
    expect(share(CAFE, 5)).toBeLessThan(0.15);
    expect(share(BANK, 17)).toBe(1);
    for (const f of [0, 1]) expect(share(BANK, 21, f)).toBeLessThan(0.15);
    for (const h of [0, 4, 12, 22]) expect(share(LOBBY, h)).toBe(1);
    for (const h of [0, 4, 12, 22]) expect(shopOn(VACANT, 0.4, shopHour(h), 1)).toBe(0);
    expect(share(PHARMACY, 3)).toBeGreaterThan(0.3);
  });
  it('goes dark once in the night and never flickers', () => {
    for (let t = 0; t < 13; t++) {
      for (let k = 1; k < 256; k += 7) {
        let changes = 0;
        let last = shopOn(t, k / 255, 11, 1);
        for (let h = 11; h < 24; h += 0.05) {
          const v = shopOn(t, k / 255, h, 1);
          expect(v).toBeLessThanOrEqual(last);
          if (v !== last) changes++;
          last = v;
        }
        expect(changes).toBeLessThanOrEqual(2);
      }
    }
  });
  it('counts the hours from six in the morning', () => {
    expect(shopHour(6)).toBe(0);
    expect(shopHour(5)).toBe(23);
    expect(shopHour(24.5)).toBe(18.5);
    expect(shopHour(NaN)).toBe(14);
    expect(STANDBY).toBeLessThan(DISPLAY / 5);
  });
  it('has the same table in the shaders of the houses and the landmarks', () => {
    expect(HOURS_GLSL).toContain('vec4 FAC_HOURS[13]');
    expect((HOURS_GLSL.match(/vec4\(-?\d+\.\d{3}/g) || []).length).toBe(26);
    expect(INTERIOR_GLSL).toContain('float facShopOn(int trade, float ten, float first)');
    expect(GLASS_GLSL).toContain('facShopOn(trade, ten, 1.0)');
    for (let t = 0; t < 13; t++) expect(shopLamp(t, 0.5)).toBeGreaterThan(0xe00000);
  });
});
