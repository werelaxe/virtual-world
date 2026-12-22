// The drawbridges: timetable, closing, where the lifting parts are (src/world/bridges/schedule.js).
import { describe, it, expect } from 'vitest';
import { drawOpening, drawClosed, drawSpan, DRAW_SPANS, DRAW_TIMES, CLOSE_AHEAD, LEAF_TIME } from '../src/world/bridges/schedule.js';

const JULY = 200;
const hm = (h, m) => h + m / 60;

describe('drawbridge contract', () => {
  it('lists the lifting part of every bridge of the timetable', () => {
    expect(DRAW_SPANS.map((s) => s.name).sort()).toEqual(Object.keys(DRAW_TIMES).sort());
    for (const s of DRAW_SPANS) {
      for (const k of ['x0', 'z0', 'x1', 'z1', 'hw']) expect(Number.isFinite(s[k]), `${s.name}.${k}`).toBe(true);
      expect([1, 2]).toContain(s.leaves);
      const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
      expect(len).toBeGreaterThan(38);
      expect(len).toBeLessThan(60);
      expect(s.hw).toBeGreaterThan(10);
      expect(s.hw).toBeLessThan(20);
      expect(drawSpan(s.name)).toBe(s);
    }
    expect(drawSpan('Аничков мост')).toBe(null);
    expect(drawSpan(undefined)).toBe(null);
  });

  it('gives the sourced sizes: Palace 56.6 m between the pivots, Trinity 43 m and Liteyny 55.4 m single leaves', () => {
    const len = (n) => {
      const s = drawSpan(n);
      return Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
    };
    expect(len('Дворцовый мост')).toBeCloseTo(56.6, 1);
    expect(len('Троицкий мост')).toBeCloseTo(43, 1);
    expect(len('Литейный мост')).toBeCloseTo(55.4, 1);
    expect(drawSpan('Троицкий мост').leaves).toBe(1);
    expect(drawSpan('Литейный мост').leaves).toBe(1);
    for (const n of ['Дворцовый мост', 'Благовещенский мост', 'Большеохтинский мост', 'мост Александра Невского', 'Биржевой мост', 'Тучков мост']) {
      expect(drawSpan(n).leaves, n).toBe(2);
    }
    // the single leaves turn about their end at the left (south) bank: the pivot lies south of the free end
    for (const n of ['Троицкий мост', 'Литейный мост']) expect(drawSpan(n).z0, n).toBeGreaterThan(drawSpan(n).z1);
  });

  it('closes the span 5 minutes before the leaves rise and until they are down', () => {
    const n = 'Дворцовый мост';
    expect(CLOSE_AHEAD).toBeCloseTo(5 / 60, 6);
    expect(drawClosed(n, hm(1, 4), JULY)).toBe(false);
    expect(drawClosed(n, hm(1, 5) + 1e-6, JULY)).toBe(true);
    expect(drawOpening(n, hm(1, 9), JULY)).toBe(0);
    expect(drawClosed(n, hm(1, 9), JULY)).toBe(true);
    expect(drawClosed(n, hm(2, 0), JULY)).toBe(true);
    expect(drawClosed(n, hm(2, 49), JULY)).toBe(true);
    expect(drawOpening(n, hm(2, 49), JULY)).toBeGreaterThan(0);
    // down at 02:50: traffic until 5 minutes before the second raising at 03:10
    expect(drawClosed(n, hm(2, 50) + 1e-6, JULY)).toBe(false);
    expect(drawClosed(n, hm(3, 4), JULY)).toBe(false);
    expect(drawClosed(n, hm(3, 6), JULY)).toBe(true);
    expect(drawClosed(n, hm(4, 54), JULY)).toBe(true);
    expect(drawClosed(n, hm(4, 56), JULY)).toBe(false);
    expect(drawClosed(n, 13, JULY)).toBe(false);
  });

  it('never reports a raised leaf over an open span', () => {
    for (const s of DRAW_SPANS) {
      for (let h = 0; h < 24; h += 1 / 120) {
        if (drawOpening(s.name, h, JULY) > 0) expect(drawClosed(s.name, h, JULY), `${s.name} at ${h}`).toBe(true);
      }
    }
  });

  it('keeps every bridge down in winter, on the holiday nights and for bridges that do not open', () => {
    for (const s of DRAW_SPANS) {
      for (const day of [20, 99, 336, 360, 122, 130]) {
        // day 100 is 10 April: its small hours still belong to the night of 9 April
        expect(drawClosed(s.name, 2.5, day), `${s.name} day ${day}`).toBe(false);
        expect(drawOpening(s.name, 2.5, day)).toBe(0);
      }
      expect(drawClosed(s.name, 2.5, 101)).toBe(true);
      expect(drawClosed(s.name, 2.5, 335)).toBe(true); // the night of 30 November
    }
    expect(drawClosed('Сампсониевский мост', 2.5, JULY)).toBe(false);
    expect(drawClosed(null, 2.5, JULY)).toBe(false);
  });

  it('eases the leaves in and out over about 4 minutes', () => {
    const n = 'Троицкий мост';
    const a = hm(1, 20);
    expect(drawOpening(n, a, JULY)).toBe(0);
    const q = drawOpening(n, a + LEAF_TIME * 0.25, JULY);
    const h = drawOpening(n, a + LEAF_TIME * 0.5, JULY);
    expect(q).toBeGreaterThan(0);
    expect(q).toBeLessThan(0.25); // slower than linear at the start
    expect(h).toBeCloseTo(0.5, 6);
    expect(drawOpening(n, a + LEAF_TIME, JULY)).toBeCloseTo(1, 6);
    expect(drawOpening(n, hm(4, 50) - LEAF_TIME * 0.5, JULY)).toBeCloseTo(0.5, 6);
  });
});
