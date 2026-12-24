import { describe, it, expect, afterEach } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';
import { setModelGlass } from '../src/world/landmark/kit/geo.js';
import { KIND, PATTERN } from '../src/world/landmark/mats.js';
import { FRAME_COLORS, GLASS_USE, PANE, PANE_H, PANE_W, TRANSOM, TRANSOM_AT, frameIndex, glazingOf, paneBytes } from '../src/world/landmark/glazing.js';
import { listIds, loadModule } from '../src/world/landmark/registry.js';
import { win as classicWin } from '../src/world/landmark/ext/palace-square/classic.js';

const k = createKit();
const geo = (lod) => k.geo({ id: 'test', lod, quality: 1, seed: 7 });

/** The panes of a finished mesh: one entry per vertex. */
function panes(g) {
  const { attributes: a } = g.finish();
  const mat = a.aMat.array || a.aMat, col = a.aCol.array || a.aCol, uv = a.uv.array || a.uv, pos = a.position.array || a.position;
  const out = [];
  for (let i = 0; i < mat.length / 4; i++) {
    if (mat[i * 4] !== KIND.glass || mat[i * 4 + 1] < PANE) continue;
    const code = mat[i * 4 + 1] - PANE;
    out.push({
      use: code % 6, frame: Math.floor((code % 48) / 6), drawn: Math.floor(code / 48), seed: mat[i * 4 + 2] & 63, head: mat[i * 4 + 2] >> 6,
      w: col[i * 4] * PANE_W, h: col[i * 4 + 1] * PANE_H, bars: [col[i * 4 + 2] >> 4, col[i * 4 + 2] & 15],
      u: uv[i * 2], v: uv[i * 2 + 1], x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2],
    });
  }
  return out;
}

afterEach(() => setModelGlass(GLASS_USE.room));

describe('landmark windows by day', () => {
  it('has a shader module that loads and names every kind of window', async () => {
    const { GLASS_GLSL, GLASS_UNIFORMS } = await import('../src/world/landmark/glass.js');
    await import('../src/world/landmark/material.js');
    for (const u of ['uLmLook', 'uLmTrade']) expect(GLASS_UNIFORMS).toContain(u);
    expect(GLASS_GLSL).not.toMatch(/undefined|NaN|\[object/);
  });

  it('packs a pane into the bytes a vertex has', () => {
    for (const drawn of [0, 1, 2]) {
      for (let use = 0; use < 6; use++) {
        for (const frame of FRAME_COLORS) {
          const b = paneBytes({ w: 1.7, h: 4.6, use, head: 'round', bars: [2, 5], frame, drawn });
          expect(b.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)).toBe(true);
          expect(b[0]).toBeGreaterThanOrEqual(PANE);
          const code = b[0] - PANE;
          expect([code % 6, Math.floor((code % 48) / 6), Math.floor(code / 48)]).toEqual([use, FRAME_COLORS.indexOf(frame), drawn]);
          expect(b[2] * PANE_W).toBeCloseTo(1.7, 1);
          expect(b[3] * PANE_H).toBeCloseTo(4.6, 1);
          expect(b[4]).toBe(2 * 16 + 5);
        }
      }
    }
    expect(FRAME_COLORS[frameIndex([25, 28, 30])]).toEqual([27, 29, 31]);
  });

  it('sets two leaves under one transom where the shader looks for them', () => {
    const at = (lod) => {
      const g = geo(lod);
      classicWin(k, g, { w: 1.9, h: 4, head: 'round', bars: [2, TRANSOM] });
      return g;
    };
    expect(panes(at('mid')).every((p) => p.bars[0] === 2 && p.bars[1] === TRANSOM)).toBe(true);
    // the built bar: vertices of the frame inside the opening, away from its edges and the mullion, lie about TRANSOM_AT of the height
    const { attributes: a } = at('near').finish();
    const pos = a.position.array || a.position, mat = a.aMat.array || a.aMat;
    const ys = [];
    for (let i = 0; i < mat.length / 4; i++) {
      const y = pos[i * 3 + 1];
      if (mat[i * 4] !== KIND.glass && pos[i * 3 + 2] < -0.05 && y > 0.3 && y < 3.0) ys.push(y);
    }
    expect(ys.length).toBeGreaterThan(0);
    for (const y of ys) expect(Math.abs(y - 4 * TRANSOM_AT)).toBeLessThan(0.3);
  });

  it('gives every window of the kit its place, and the same number near and at the middle level', () => {
    setModelGlass(GLASS_USE.palace);
    const read = (lod, draw) => {
      const g = geo(lod);
      for (const [x, y, deg] of [[-9, 2, 0], [-3.1, 2, 0], [4.2, 9.5, 0], [2, 9.5, 90], [5, 3, 217]]) {
        g.push().rotY(deg).at(x, y, 12);
        draw(g);
        g.pop();
      }
      return panes(g);
    };
    for (const draw of [(g) => g.window({ w: 1.7, h: 4, head: 'round' }), (g) => classicWin(k, g, { w: 1.6, h: 3, y: 0.4, head: 'segment' })]) {
      const near = read('near', draw), mid = read('mid', draw);
      for (const p of [...near, ...mid]) {
        expect(p.use).toBe(GLASS_USE.palace);
        expect(p.u).toBeGreaterThan(-0.03);
        expect(p.u).toBeLessThan(p.w + 0.03);
        expect(p.v).toBeGreaterThan(-0.03);
        expect(p.v).toBeLessThan(p.h + 0.04);
      }
      const seeds = (list) => [...new Set(list.map((p) => p.seed))];
      expect(seeds(near)).toEqual(seeds(mid));
      expect(seeds(near).length).toBeGreaterThan(2);
      expect(new Set(mid.map((p) => p.drawn))).toEqual(new Set([1]));
      expect(mid.every((p) => p.head > 0)).toBe(true);
    }
  });

  it('keeps the place in mirrored and scaled copies', () => {
    const g = geo('near');
    const part = g.part((p) => p.pane({ x: 0.3, y: 1, w: 1.2, h: 2.4, bars: [2, 3] }));
    g.push().at(10, 0, 0);
    g.put(part, 0, 0, 0);
    g.pop();
    g.push().at(-10, 0, 0).scale(-1, 1, 1);
    g.put(part, 0, 0, 0);
    g.pop();
    g.push().at(30, 0, 0).scale(2, 1.5, 1);
    g.put(part, 0, 0, 0);
    g.pop();
    const all = panes(g);
    expect(all.length % 3).toBe(0);
    for (const p of all) {
      // seen from the front (+z) x grows to the right in every copy
      const left = p.x < 0 ? -10 - 0.3 - 0.6 : p.x < 20 ? 10 + 0.3 - 0.6 : 30 + 2 * (0.3 - 0.6);
      expect(p.u).toBeCloseTo(p.x - left, 2);
      expect(p.w).toBeCloseTo(p.x > 20 ? 2.4 : 1.2, 1);
      expect(p.h).toBeCloseTo(p.x > 20 ? 3.6 : 2.4, 1);
    }
  });

  it('takes any upright sheet of plain glass for a window, and leaves roofs, lanterns and ships alone', () => {
    const quad = (g, w, h) => g.quad([0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]);
    let g = geo('near');
    quad(g.mat(k.M.glass), 1.5, 2.5);
    expect(panes(g).length).toBeGreaterThanOrEqual(4);
    g = geo('near');
    quad(g.mat(k.M.glass), 0.2, 0.3); // a lantern
    quad(g, 30, 4); // a glass wall
    g.quad([0, 5, 0], [0, 5, -4], [4, 5, -4], [4, 5, 0]); // a roof light
    expect(panes(g)).toEqual([]);
    setModelGlass(GLASS_USE.none);
    g = geo('near');
    quad(g.mat(k.M.glass), 1.5, 2.5);
    expect(panes(g)).toEqual([]);
  });

  it('tells the painted windows of the far level what hangs behind them', () => {
    setModelGlass(GLASS_USE.church);
    const g = geo('far');
    g.mat({ ...k.M.wall, pattern: PATTERN.windows, param: 0x77 });
    g.quad([0, 0, 0], [9, 0, 0], [9, 9, 0], [0, 9, 0]);
    const { attributes: a } = g.finish();
    const mat = a.aMat.array || a.aMat;
    expect(mat[1]).toBe(PATTERN.windows + GLASS_USE.church);
    // the arches of an open gallery are no windows
    const f = geo('far');
    f.facade({ path: [[0, 0], [9, 0], [9, -9]], bay: 3, storeys: [{ h: 5, mat: k.M.wall, window: { w: 2, h: 3, sill: 1, open: true } }] });
    const { attributes: b } = f.finish();
    const codes = new Set(Array.from(b.aMat.array || b.aMat).filter((v, i) => i % 4 === 1 && v >= PATTERN.windows));
    expect([...codes]).toEqual([PATTERN.windows + 6]);
  });

  it('knows what is opposite every model', async () => {
    for (const id of listIds('spb')) {
      const mod = await loadModule('spb', id);
      const z = glazingOf(id, mod.meta);
      expect(Object.values(GLASS_USE)).toContain(z.use);
      expect(z.look).toHaveLength(4);
      expect([id, z.look.filter((v) => !(Math.abs(v) >= 1 && Math.abs(v) <= 600))]).toEqual([id, []]);
    }
    expect(glazingOf('x', { glass: { use: 'shop', look: [1, 2, 3, 4], trade: 4 } })).toEqual({ use: GLASS_USE.shop, look: [1, 2, 3, 4], trade: 4 });
  });
});
