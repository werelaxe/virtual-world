import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { ShaderChunk } from 'three';
import system, { LEVELS, PHOTO, PHOTO_DEPTH, PHOTO_METRES, PHOTO_UNIFORMS, putMaterial } from '../src/render/phototex.js';
import { assemble } from '../src/workers/tasks/phototex.js';
import { groundExtension } from '../src/world/roads/groundShader.js';
import { createStreetMaterial } from '../src/world/roads/streetShader.js';
import { getExtensions } from '../src/core/shader.js';

const DIR = new URL('../public/data/textures/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', DIR), 'utf8'));

describe('the pack', () => {
  it('names the layers and their size as the runtime does', () => {
    expect(Object.fromEntries(index.layers.map((l) => [l.name, l.metres]))).toEqual({ ...PHOTO_METRES });
    expect(index.layers.map((l) => l.name)).toEqual(Object.keys(PHOTO));
    expect(index.size).toBe(LEVELS.detailed.size);
    expect(LEVELS.normal.size * 2).toBe(index.size);
  });
  it('holds both files of every layer and stays small', () => {
    let sum = 0;
    for (const f of readdirSync(DIR)) sum += statSync(new URL(f, DIR)).size;
    expect(sum).toBeLessThan(9 * 1024 * 1024);
    for (const l of index.layers) for (const k of ['color', 'relief']) expect(existsSync(new URL(`${l.name}.${k}.webp`, DIR))).toBe(true);
  });
  it('lists every source with its licence in docs/textures.md', () => {
    const doc = readFileSync(new URL('../docs/textures.md', import.meta.url), 'utf8');
    expect(doc).toContain('CC0');
    for (const l of index.layers) for (const u of [l.source, l.reliefSource]) if (u) {
      expect(u).toMatch(/^https:\/\/(ambientcg\.com|polyhaven\.com)\//);
      expect(doc).toContain(u);
    }
  });
});

describe('the bytes of the array', () => {
  const n = 4;
  const color = new Uint8Array(n * n * 4).map((_, i) => (i % 4 === 0 ? 100 : i % 4 === 1 ? 128 : 160));
  const relief = new Uint8Array(n * n * 2.5 * 4).map((_, i) => { const p = i >> 2; return p < 16 ? 10 : p < 32 ? 20 : (p - 32) % 4 < 2 ? 200 : 0; });
  it('puts colour, roughness and slopes together, at full and at half size', () => {
    for (const size of [4, 2]) {
      const m = assemble(color, relief, n, size);
      expect([...m.color.slice(0, 4)]).toEqual([100, 128, 160, 200]);
      expect([...m.color.slice(-4)]).toEqual([100, 128, 160, 200]);
      expect([...m.relief.slice(-2)]).toEqual([10, 20]);
    }
  });
  it('keeps two materials apart in one relief layer', () => {
    const data = new Uint8Array(2 * 2 * 4 * PHOTO_DEPTH);
    const m = (v) => ({ color: new Uint8Array(16).fill(v), relief: new Uint8Array(8).fill(v + 1) });
    const N = Object.keys(PHOTO).length;
    expect(putMaterial(data, 2, 2, m(10))).toEqual([2, N + 1]);
    expect(putMaterial(data, 2, 3, m(50))).toEqual([3, N + 1]);
    expect([...data.slice((N + 1) * 16, (N + 1) * 16 + 4)]).toEqual([11, 11, 51, 51]);
    expect(data[2 * 16]).toBe(10);
  });
  it('fits the memory it was given', () => {
    expect((LEVELS.detailed.size ** 2 * 4 * PHOTO_DEPTH * 4) / 3 / 1e6).toBeLessThan(70);
    expect((LEVELS.normal.size ** 2 * 4 * PHOTO_DEPTH * 4) / 3 / 1e6).toBeLessThan(20);
  });
});

describe('the system', () => {
  const boot = (level, call) => {
    const on = {};
    const ctx = {
      settings: { define: vi.fn(), get: () => level },
      events: { on: (n, f) => { on[n] = f; return () => {}; } },
      world: { tiles: {} }, city: { baseUrl: 'http://x/data/' }, engine: {},
      renderer: { capabilities: { getMaxAnisotropy: () => 16 }, initTexture: vi.fn() },
      workers: { call: vi.fn(call) },
    };
    system.init(ctx);
    return { ctx, on };
  };
  const bytes = async (_, a) => ({ color: new Uint8Array(a.size ** 2 * 4), relief: new Uint8Array(a.size ** 2 * 2) });

  it('loads nothing on low', () => {
    const { ctx, on } = boot('off', bytes);
    on['tiles:ready']();
    expect(ctx.workers.call).not.toHaveBeenCalled();
    system.dispose();
  });
  it('loads after the first surroundings, then fades in', async () => {
    const { ctx, on } = boot('normal', bytes);
    expect(ctx.workers.call).not.toHaveBeenCalled();
    on['tiles:ready']();
    await vi.waitFor(() => expect(system._target).toBe(1));
    expect(ctx.renderer.initTexture).toHaveBeenCalledTimes(Object.keys(PHOTO).length);
    expect(PHOTO_UNIFORMS.uPhotoK.value.x).toBe(0);
    system.update(0.5);
    expect(PHOTO_UNIFORMS.uPhotoK.value.x).toBeCloseTo(1 / 3);
    for (let i = 0; i < 9; i++) system.update(0.5);
    expect(PHOTO_UNIFORMS.uPhotoK.value.toArray()).toEqual([1, LEVELS.normal.reach]);
    system.dispose();
    expect(PHOTO_UNIFORMS.uPhotoK.value.x).toBe(0);
  });
  it('leaves everything as it was when a file fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { on } = boot('normal', async (t, a) => { if (a.name === 'plaster') throw new Error('404'); return bytes(t, a); });
    on['tiles:ready']();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    system.update(1);
    expect(PHOTO_UNIFORMS.uPhotoK.value.x).toBe(0);
    expect(PHOTO_UNIFORMS.uPhotoMap.value.image.width).toBe(1);
    warn.mockRestore();
    system.dispose();
  });
});

describe('the ground', () => {
  it('shares the one texture', () => {
    const u = { uWetness: {}, uSnow: {}, uSkyZenith: {}, uSkyHorizon: {} };
    expect(ShaderChunk.vw_photo).toContain('sampler2DArray uPhotoMap');
    expect(groundExtension({ uniforms: u }).uniforms.uPhotoMap).toBe(PHOTO_UNIFORMS.uPhotoMap);
    const street = getExtensions(createStreetMaterial({ uniforms: u, fade: { value: 1 } })).find((e) => e.id === 'vw-street');
    expect(street.uniforms.uPhotoK).toBe(PHOTO_UNIFORMS.uPhotoK);
  });
});
