import { describe, it, expect } from 'vitest';
import { Matrix4, ShaderChunk } from 'three';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadModule } from '../src/world/landmark/registry.js';
import { frameOf, toLocal } from '../src/world/landmark/frame.js';
import { boxDistance } from '../src/world/landmark/screenSize.js';
import { ShopLights, SHOP_STRIDE, SPILL_OUT } from '../src/world/landmark/shopLight.js';
import { spillLight, shopOn, SPILL_R } from '../src/world/facade/hours.js';

const C = { curbHeight: 0.15, waterLevel: -2.6, origin: { lon: 30.31577, lat: 59.93903 } };

async function panes(id, lod) {
  const r = await buildLandmark({ city: 'spb', id, lod, constants: C });
  const f = frameOf((await loadModule('spb', id)).meta, C);
  const out = [];
  for (let i = 0; i < (r.panes ? r.panes.length : 0); i += SHOP_STRIDE) {
    const [x, y, z, w, trade, ten, lit] = r.panes.slice(i, i + SHOP_STRIDE);
    const l = toLocal(f, x, -z);
    out.push({ x: l[0], z: l[1], y, w, trade, ten, lit });
  }
  return { list: out, data: r.panes };
}

/** A stand-in for `ctx.world.lampLight`. */
function lamp() {
  const live = new Set();
  return {
    live,
    addSource(p) {
      const h = { p: { ...p }, update: (q) => Object.assign(h.p, q), remove: () => live.delete(h) };
      live.add(h);
      return h;
    },
  };
}

describe('landmark shop light: the windows of the model', () => {
  it('finds the shop windows of the Eliseev shop at both levels, before the glass and near the ground', async () => {
    for (const lod of ['near', 'mid']) {
      const { list, data } = await panes('eliseev', lod);
      expect(data.every(Number.isFinite)).toBe(true);
      const shops = list.filter((p) => p.trade !== 11);
      expect(shops.length).toBe(17);
      // the two on Nevsky beside the entrance
      const front = shops.filter((p) => Math.abs(p.x) < 8 && p.z > 0);
      expect(front.length).toBe(2);
      for (const p of front) expect(p.z).toBeLessThan(SPILL_OUT + 0.1);
      for (const p of list) {
        expect(p.y).toBeLessThan(3.5);
        expect(p.w).toBeGreaterThan(0.6);
        expect(p.trade).toBeGreaterThanOrEqual(0);
        expect(p.trade).toBeLessThan(13);
      }
    }
  });

  it('takes the glazed doors of the Astoria for lobbies, and finds nothing in a cathedral or a column', async () => {
    const { list } = await panes('hotel-astoria', 'near');
    expect(list.length).toBeGreaterThan(5);
    for (const p of list) {
      expect(p.trade).toBe(11);
      expect(p.lit).toBeGreaterThan(0);
    }
    expect((await panes('alexander-column', 'near')).list.length).toBe(0);
  });
});

describe('landmark shop light: the sources', () => {
  // a shop that keeps ordinary hours, 2.5 m wide, and a lit door of the same width behind it
  const data = new Float32Array([0, 0.9, 0, 2.5, 2, 0.4, 0, 0, 0.9, 10, 2.5, 11, 0.4, 0.5]);
  const eye = { x: 0, z: 20 };
  const o = (time, on = true, win = 1) => ({ time, on, win, range: 160 });

  it('burns with the window: in the evening, not by day, not at night, not from afar', () => {
    const L = lamp(), S = new ShopLights(), m = { panes: data, distance: 20 };
    S.update(1, L, [m], eye, o(20, false));
    expect(L.live.size).toBe(0);
    S.update(1, L, [m], eye, o(19));
    expect(S.count).toBe(2);
    for (const h of L.live) {
      expect(h.p.radius).toBe(SPILL_R);
      expect(h.p.raw).toBeUndefined(); // the same path as the shops of the houses
      expect(h.p.intensity).toBeCloseTo(spillLight(2.5, shopOn(h.p.z ? 11 : 2, 0.4, 13, 1)), 4); // 19:00 is 13 h after six
    }
    // deep in the night only what the window itself still shows
    S.update(1, L, [m], eye, o(4));
    const night = shopOn(2, Math.fround(0.4), 22, 1);
    expect([...L.live].filter((h) => h.p.z === 0).length).toBe(spillLight(2.5, night) > 0 ? 1 : 0);
    // the lamps go out
    S.update(1, L, [m], eye, o(7, false));
    expect(L.live.size).toBe(0);
    expect(S.count).toBe(0);
    // far away
    S.update(1, L, [m], eye, o(19));
    expect(S.count).toBe(2);
    m.distance = 400;
    S.update(1, L, [m], eye, o(19));
    expect(L.live.size).toBe(0);
  });

  it('lights a door only once its own window has come on, and follows a level that is built again', () => {
    const L = lamp(), S = new ShopLights(), m = { panes: data, distance: 20 };
    S.update(1, L, [m], eye, o(19, true, 0.2)); // a fifth of the windows: seed 0.5 is not among them yet
    expect(S.count).toBe(1);
    S.update(1, L, [m], eye, o(19, true, 0.6));
    expect(S.count).toBe(2);
    m.panes = data.slice(0, SHOP_STRIDE);
    S.update(1, L, [m], eye, o(19));
    expect(L.live.size).toBe(1);
    // the lamp system was made again: new sources, none asked of the old one
    const M = lamp();
    S.update(1, M, [m], eye, o(19));
    expect(M.live.size).toBe(1);
    expect(S.count).toBe(1);
    S.dispose();
    expect(M.live.size).toBe(0);
  });
});

describe('landmark level of detail: distance to the box', () => {
  it('measures to the walls of a turned long building, not to its sphere', () => {
    const box = { min: { x: -150, y: 0, z: -20 }, max: { x: 150, y: 25, z: 20 } };
    const m = new Matrix4().makeRotationY(Math.PI / 2).setPosition(100, 0, 50).elements; // its length runs north to south now
    expect(boxDistance(box, m, 100, 10, 50)).toBe(0);
    expect(boxDistance(box, m, 220, 2, 50)).toBeCloseTo(100, 6); // the sphere (r 152) would say 0
    expect(boxDistance(box, m, 100, 2, 210)).toBeCloseTo(10, 6);
    expect(boxDistance(box, m, 100, 65, 50)).toBeCloseTo(40, 6);
    expect(boxDistance(box, m, 150, 65, 50)).toBeCloseTo(50, 6);
  });
});

describe('landmark snow', () => {
  it('is the snow of the houses: one chunk for both materials', async () => {
    await import('../src/world/landmark/material.js');
    const { readFileSync } = await import('node:fs');
    expect(ShaderChunk.vw_snow).toContain('vwSnowOn');
    for (const f of ['../src/world/landmark/material.js', '../src/render/weather/surface.js']) {
      const s = readFileSync(new URL(f, import.meta.url), 'utf8');
      expect(s).toContain('#include <vw_snow>');
      expect(s).toMatch(/vwSnowOn\(/);
      expect(s).toMatch(/vwSnowColor\(/);
    }
  });
});
