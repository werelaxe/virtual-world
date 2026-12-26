import { describe, it, expect } from 'vitest';
import { PerspectiveCamera, ShaderChunk } from 'three';
import { applyShaderPatches, skyUniforms } from '../src/render/sky/patches.js';
import { SkyLight, yardLight, FLOOR, FLOOR_NIGHT } from '../src/render/sky/skylight.js';
import { defineSettings } from '../src/render/lighting.js';
import { Settings } from '../src/core/settings.js';
import { QueryStore } from '../src/world/query.js';
import { buildItemGrid } from '../src/world/geom/grid.js';
import { rasterSolids, skyField, SLICES, CELL } from '../src/render/sky/skyfield.js';

/** Ring (clockwise or not, always the same way) as walls and a flat roof. */
function box(x0, z0, x1, z1, y0, y1, segs = [], tris = []) {
  const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let i = 0; i < 4; i++) segs.push(...r[i], ...r[(i + 1) % 4], y0, y1);
  tris.push(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z0, x1, y1, z1, x0, y1, z1);
  return { segs, tris };
}
const set = (o) => rasterSolids({ ox: 0, oz: 0, segs: Float32Array.from(o.segs), tris: Float32Array.from(o.tris) });
const SIDE = 60; // 120 m
const run = (rasters, x = -60, z = -60) => {
  const d = skyField({ rasters, x, z, side: SIDE });
  return (px, pz, l) => d[(Math.floor((pz - z) / CELL) * SIDE + Math.floor((px - x) / CELL)) * 4 + l] / 255;
};
/** Four wings 12 m deep and 22 m high round a yard of 10 x 10 m; `gate`: a passage 4 x 4 m through the southern one. */
function yard(gate = false) {
  const o = { segs: [], tris: [] };
  box(-17, -17, 17, -5, 0, 22, o.segs, o.tris);
  box(-17, -5, -5, 5, 0, 22, o.segs, o.tris);
  box(5, -5, 17, 5, 0, 22, o.segs, o.tris);
  if (!gate) box(-17, 5, 17, 17, 0, 22, o.segs, o.tris);
  else {
    box(-17, 5, -2, 17, 0, 4, o.segs, o.tris);
    box(2, 5, 17, 17, 0, 4, o.segs, o.tris);
    box(-17, 5, 17, 17, 4, 22, o.segs, o.tris);
  }
  return set(o);
}

describe('the share of the sky', () => {
  it('is whole on open ground', () => {
    const at = run([]);
    for (let l = 0; l < SLICES.length; l++) expect(at(0, 0, l)).toBe(1);
  });

  it('is half at the foot of a long high wall, whole far from it', () => {
    const at = run([set(box(-200, -40, 200, -20, 0, 40))]);
    expect(at(0, -19, 0)).toBeGreaterThan(0.42);
    expect(at(0, -19, 0)).toBeLessThan(0.62);
    expect(at(0, 55, 0)).toBeGreaterThan(0.93);
  });

  it('is small at the bottom of a deep yard and grows with height', () => {
    const at = run([yard()]);
    expect(at(0, 0, 0)).toBeLessThan(0.12);
    expect(at(0, 0, 0)).toBeGreaterThan(0.01);
    for (let l = 1; l < SLICES.length; l++) expect(at(0, 0, l)).toBeGreaterThan(at(0, 0, l - 1));
    expect(at(0, 0, 3)).toBeGreaterThan(0.95);
  });

  it('falls softly from the mouth of a passage inwards', () => {
    const at = run([yard(true)]);
    const outside = at(0, 27, 0);
    const mouth = at(0, 17, 0);
    const middle = at(0, 11, 0);
    expect(outside).toBeGreaterThan(mouth);
    expect(mouth).toBeGreaterThan(middle);
    expect(middle).toBeLessThan(0.1);
    // the masonry over it does not shine down into it, and the wall over the mouth is not dark
    expect(at(0, 11, 1)).toBeCloseTo(middle, 1);
    expect(at(0, 21, 1)).toBeGreaterThan(0.45);
  });

  it('inside a house: the street behind the wall, the roof further in', () => {
    const at = run([set(box(-20, -20, 20, 20, 0, 18))]);
    expect(at(19, 0, 0)).toBeLessThan(0.75);
    expect(at(19, 0, 0)).toBeGreaterThan(0.35);
    expect(at(0, 0, 0)).toBe(1); // what a roof sees
  });

  it('two windows agree on what they share', () => {
    const r = [yard(true)];
    const a = run(r, -60, -60);
    const b = run(r, -40, -28);
    for (let q = 0; q < 200; q++) {
      const x = -34 + (q % 20) * 4;
      const z = -20 + Math.floor(q / 20) * 6;
      for (let l = 0; l < 4; l++) expect(a(x, z, l)).toBe(b(x, z, l));
    }
  });
});

describe('the setting', () => {
  it('is off on low and on from medium', () => {
    for (const [preset, on] of [['low', false], ['medium', true], ['high', true], ['ultra', true]]) {
      const s = new Settings({ storage: null, preset });
      defineSettings(s);
      expect(s.get('sky.softShade')).toBe(on);
    }
  });

  it('the shader leaves the ambient light alone while the strength is 0', () => {
    expect(applyShaderPatches().skyVisibility).toBe(true);
    expect(ShaderChunk.lights_fragment_begin).toMatch(/if \( uVwSkyBox\.w > 0\.0 \) \{[^}]*irradiance \*= vwSky;/);
    expect(skyUniforms.uVwSkyMap.value.clone()).toBe(skyUniforms.uVwSkyMap.value);
  });

  it('follows the player, switches off and on, and gives way high over the roofs', async () => {
    const o = { segs: [], tris: [] };
    for (let k = 0; k < 6; k++) box(-90 + k * 30, -40, -72 + k * 30, 40, 0, 20, o.segs, o.tris);
    const segs = Float32Array.from(o.segs);
    const tris = Float32Array.from(o.tris);
    const query = new QueryStore(250);
    query.addSolids('b:0_0', 0, 0, segs, buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8), tris, buildItemGrid(tris, tris.length / 9, 9, 0, 2, 3, 3, 8));
    query.addSolids('props:0_0', 0, 0, segs, buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8), null, null);
    const calls = [];
    const workers = {
      call: async (name, a) => {
        calls.push(name);
        return name === 'skylight.raster' ? rasterSolids(a) : { data: skyField(a), ms: 1 };
      },
    };
    const light = new SkyLight({ world: { tiles: { query } }, workers, engine: {} });
    const cam = new PerspectiveCamera();
    const at = async (x, y, z, on = true, n = 6) => {
      cam.position.set(x, y, z);
      cam.updateMatrixWorld(true);
      for (let i = 0; i < n; i++) {
        light.update(0.3, cam, on, 1);
        await new Promise((r) => setTimeout(r, 0));
      }
      return skyUniforms.uVwSkyBox.value[3];
    };
    const read = (x, z) => {
      const b = skyUniforms.uVwSkyBox.value;
      const d = skyUniforms.uVwSkyMap.value.image.data;
      return d[(Math.floor((z - b[1]) / CELL) * 288 + Math.floor((x - b[0]) / CELL)) * 4];
    };
    expect(await at(-6, 1.7, 0)).toBe(1);
    expect(calls).toEqual(['skylight.raster', 'skylight.field']);
    const lane = read(-6, 0);
    expect(lane).toBeLessThan(130);
    expect(await at(40, 1.7, 0)).toBe(1); // a step further: a new window, the same value on the same ground
    expect(calls).toEqual(['skylight.raster', 'skylight.field', 'skylight.field']);
    expect(read(-6, 0)).toBe(lane);
    expect(await at(40, 200, 0)).toBe(0);
    expect(await at(40, 1.7, 0, false)).toBe(0);
    expect(calls.length).toBe(3);
    expect(await at(40, 1.7, 0)).toBe(1);
    query.removeSolids('b:0_0'); // the house goes: the values slide to the open sky
    await at(40, 1.7, 0, true, 12);
    expect(read(-6, 0)).toBe(255);
    light.dispose();
    expect(skyUniforms.uVwSkyBox.value[3]).toBe(0);
  });

  it('lights a yard from its windows after dark, and leaves the day alone', async () => {
    expect(yardLight(0.3, 0.25)).toBe(0); // `lampAdapt` by day
    expect(yardLight(undefined, undefined)).toBe(0);
    expect(yardLight(0.3, 1)).toBeGreaterThan(2 * yardLight(0.02, 1)); // the evening against the small hours
    expect(yardLight(0, 1)).toBeGreaterThan(0); // the stair windows burn all night
    const o = { segs: [], tris: [] };
    box(-17, -17, 17, -5, 0, 22, o.segs, o.tris);
    const segs = Float32Array.from(o.segs);
    const tris = Float32Array.from(o.tris);
    const query = new QueryStore(250);
    query.addSolids('b:0_0', 0, 0, segs, buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8), tris, buildItemGrid(tris, tris.length / 9, 9, 0, 2, 3, 3, 8));
    const workers = { call: async (name, a) => (name === 'skylight.raster' ? rasterSolids(a) : { data: skyField(a), ms: 1 }) };
    const env = { night: 0, windowLight: 0.3, lampAdapt: 0.25, ambientSky: { r: 0.02, g: 0.02, b: 0.025 } };
    const light = new SkyLight({ env, world: { tiles: { query } }, workers, engine: {} });
    const cam = new PerspectiveCamera();
    cam.position.set(0, 1.7, 0);
    cam.updateMatrixWorld(true);
    const read = async (n = 1) => {
      for (let i = 0; i < n; i++) {
        light.update(0.3, cam, true, 0);
        await new Promise((r) => setTimeout(r, 0));
      }
      return { floor: [...skyUniforms.uVwSkyFloor.value].slice(0, 3), yard: [...skyUniforms.uVwSkyYard.value].slice(0, 3) };
    };
    const day = await read(6);
    for (const v of day.floor) expect(v).toBeCloseTo(FLOOR, 6);
    expect(day.yard).toEqual([0, 0, 0]);
    env.night = 1;
    env.lampAdapt = 1;
    const dark = await read();
    for (const v of dark.floor) expect(v).toBeCloseTo(FLOOR_NIGHT, 6);
    const [r, g, b] = dark.yard;
    expect(r).toBeGreaterThan(1);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b); // warm
    env.ambientSky = { r: 0, g: 0, b: 0 };
    expect((await read()).yard.every((v) => Number.isFinite(v))).toBe(true);
    light.dispose();
  });
});
