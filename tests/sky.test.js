import { describe, it, expect } from 'vitest';
import { ShaderChunk, Scene, DirectionalLight, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { computeAtmosphere, whiteNight, windowLightAt, TUNE } from '../src/render/sky/atmosphere.js';
import { applyShaderPatches, patchState, FOG_AIR, SHEEN } from '../src/render/sky/patches.js';
import { Env } from '../src/core/env.js';
import { Cascades } from '../src/render/sky/cascades.js';
import { sunPosition, RAD2DEG } from '../src/core/geo.js';

const LAT = 59.94;
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

function atmo(day, hours, cover = 0.1) {
  const e = sunPosition(LAT, 30.32, day, hours, 3, {}).altitude * RAD2DEG;
  return { e, a: computeAtmosphere({ sunAltDeg: e, dayOfYear: day, hours, cloudCover: cover }) };
}

/** Brightness of a white surface facing up, after exposure: what the eye judges a scene by. */
function sceneUp({ e, a }) {
  const sun = a.sunIntensity * Math.max(0, Math.sin((e * Math.PI) / 180)) * luma(a.sunColor);
  return (luma(a.ambientSky) + sun / Math.PI) * a.exposure;
}

describe('atmosphere model', () => {
  it('White Nights: full around the solstice, none in winter, fading at the published edges', () => {
    expect(whiteNight(172, LAT)).toBeGreaterThan(0.99);
    expect(whiteNight(355, LAT)).toBe(0);
    expect(whiteNight(100, LAT)).toBe(0);
    // 25 May .. 17 July are the common dates (life.md §9.2)
    expect(whiteNight(145, LAT)).toBeGreaterThan(0.6);
    expect(whiteNight(198, LAT)).toBeGreaterThan(0.6);
    expect(whiteNight(225, LAT)).toBe(0);
  });

  it('lit windows follow the table of life.md §10.5', () => {
    expect(windowLightAt(20, -30, 330, 0)).toBeCloseTo(0.68, 2);
    expect(windowLightAt(13, 30, 172, 0)).toBe(0);
    // White Nights halve the share
    expect(windowLightAt(0, -5.7, 172, 0)).toBeCloseTo(0.14, 2);
    // a heavy winter overcast lights half the table all day
    expect(windowLightAt(13, 6, 355, 1)).toBeCloseTo(0.1, 2);
  });

  it('is finite and non-negative everywhere, and continuous in the sun altitude', () => {
    // plain checks in the loop (thousands of expect() calls are slow on a busy machine), one expect per finding
    const bad = [];
    let maxStep = 0;
    for (const cover of [0, 0.5, 1]) {
      for (const day of [1, 98, 172, 260, 355]) {
        let prev = null;
        for (let e = -30; e <= 60; e += 0.25) {
          const a = computeAtmosphere({ sunAltDeg: e, dayOfYear: day, hours: 12, cloudCover: cover, lampsOn: 1 });
          for (const k of ['effZenith', 'effHorizon', 'ambientSky', 'ambientGround', 'sunColor', 'fog', 'cloudLit']) {
            for (const v of a[k]) if (!Number.isFinite(v) || v < 0) bad.push(`${k}=${v} at ${e}°, day ${day}, cover ${cover}`);
          }
          if (!(a.sunIntensity >= 0)) bad.push(`sunIntensity=${a.sunIntensity} at ${e}°`);
          const amb = luma(a.ambientSky) * a.exposure;
          if (prev !== null) maxStep = Math.max(maxStep, Math.abs(amb - prev));
          prev = amb;
        }
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(maxStep).toBeLessThan(0.03);
  });

  it('opens up on a grey day until the sky is light, longer under the dark deck of winter, never at night', () => {
    const june = atmo(172, 13, 1).a;
    const december = atmo(355, 13, 1).a;
    expect(atmo(172, 13, 0.05).a.exposure).toBeCloseTo(1, 1);
    expect(june.exposure).toBeGreaterThan(1.2);
    expect(december.exposure).toBeGreaterThan(june.exposure);
    expect(december.exposure).toBeLessThan(2);
    // the sky overhead stays darker in winter, but by less than the light does
    const sky = (x) => luma(x.effZenith);
    expect(sky(december) * december.exposure).toBeLessThanOrEqual(1.02 * sky(june) * june.exposure);
    expect((sky(december) * december.exposure) / (sky(june) * june.exposure)).toBeGreaterThan(sky(december) / sky(june));
    // the cloud changes nothing about how a night is exposed
    expect(atmo(355, 23, 1).a.exposure).toBeCloseTo(atmo(355, 23, 0.05).a.exposure, 2);
  });

  it('keeps the night darker than the day in the proportions of life.md §9.2', () => {
    const overcastNoon = sceneUp(atmo(172, 13, 1));
    const whiteNight01 = sceneUp(atmo(172, 1, 0.05));
    const december23 = sceneUp(atmo(355, 23, 0.05));
    const clearNoon = sceneUp(atmo(172, 13, 0.05));
    expect(clearNoon).toBeGreaterThan(overcastNoon);
    // published estimate 0.18 at the solstice midnight
    expect(whiteNight01 / overcastNoon).toBeGreaterThan(0.1);
    expect(whiteNight01 / overcastNoon).toBeLessThan(0.35);
    // the dark night without lamps is well under the lamp-lit mean of 0.05
    expect(december23 / overcastNoon).toBeLessThan(0.06);
  });

  it('lights the shade of a clear noon from the blue sky, and not navy', () => {
    // photographs: a wall in the shade reads red : blue 0.9 where the street in the sun reads 1.4 (life.md 9.3);
    // the light of the sky alone is bluer than what a wall gets, the ground under it throws warm light back
    const { a } = atmo(172, 13, 0.1);
    const blue = a.ambientSky[2] / a.ambientSky[0];
    expect(blue).toBeGreaterThan(1.6);
    expect(blue).toBeLessThan(2.6);
    const wall = (a.ambientSky[2] + a.ambientGround[2]) / (a.ambientSky[0] + a.ambientGround[0]);
    expect(wall).toBeGreaterThan(1.15);
    expect(wall).toBeLessThan(1.8);
    expect(a.sunIntensity).toBeGreaterThan(3);
    // under a closed deck the light has no colour
    const o = atmo(172, 13, 1).a;
    expect(o.ambientSky[2] / o.ambientSky[0]).toBeLessThan(1.1);
  });

  it('keeps the blue of a clear sky down to the roofs', () => {
    // photographs of a high sun: 8-12 degrees up the sky is still saturated 0.52-0.57 and 1.4-1.6 times the zenith
    const { a } = atmo(172, 13, 0.05);
    const sat = (c) => 1 - Math.min(c[0], c[1], c[2]) / Math.max(c[0], c[1], c[2]);
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const y = Math.sin((10 * Math.PI) / 180);
    const w = Math.pow(1 - y, a.shape[0]);
    const at10 = [0, 1, 2].map((c) => a.zenith[c] + (a.horizon[c] - a.zenith[c]) * w);
    expect(sat(at10)).toBeGreaterThan(0.7); // linear light: display saturation about 0.5
    expect(lum(at10) / lum(a.zenith)).toBeGreaterThan(1.3);
    expect(lum(at10) / lum(a.zenith)).toBeLessThan(2.1);
    expect(sat(a.zenith)).toBeGreaterThan(0.85);
  });

  it('gives a dusk street more of its sky than a night street', () => {
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(TUNE.ambientGainDusk).toBeGreaterThan(TUNE.ambientGainNight);
    // the White Night at 01:00: the light on the roadway against the sky overhead
    const wn = computeAtmosphere({ sunAltDeg: -6.6, dayOfYear: 172, hours: 1, cloudCover: 0.1 });
    expect(lum(wn.ambientSky) / lum(wn.zenith)).toBeGreaterThan(0.6); // 0.45 with the gain of the night
    // deep night keeps the old gain: the floor of starlight and city glow, not a lit street
    const night = computeAtmosphere({ sunAltDeg: -27, dayOfYear: 35, hours: 21, cloudCover: 0.1 });
    expect(lum(night.ambientSky)).toBeLessThan(0.03);
  });

  it('has no sun under a full overcast and no sun below the horizon', () => {
    expect(atmo(172, 13, 1).a.sunIntensity).toBe(0);
    const night = atmo(355, 23, 0.1);
    expect(night.a.sunColor[2]).toBeGreaterThan(night.a.sunColor[0]); // the moon is cool
    expect(night.a.sunIntensity).toBeLessThan(0.25);
  });
});

describe('env thresholds', () => {
  it('lamps switch at -2°, skyDark follows smoothstep(-5°, -14°)', () => {
    const env = new Env({ lat: LAT, lon: 30.32, timezoneOffsetHours: 3 });
    env.dayOfYear = 355;
    env.setTime(16.0); // 21 Dec: lamps on at 16:08 (life.md §9.1)
    expect(env.lampsOn).toBe(0);
    env.setTime(16.3);
    expect(env.lampsOn).toBe(1);
    env.dayOfYear = 172;
    env.setTime(1);
    expect(env.skyDark).toBeGreaterThan(0.04);
    expect(env.skyDark).toBeLessThan(0.15);
  });
});

describe('shader patches', () => {
  it('apply cleanly to the pinned three.js', () => {
    const s = applyShaderPatches();
    expect(s.cascades).toBe(true);
    expect(s.fog).toBe(true);
    expect(s.noIblDiffuse).toBe(true);
    expect(s.neutralToe).toBe(true);
    expect(patchState.applied).toBe(true);
    expect(ShaderChunk.lights_fragment_begin).toContain('vwCascadeShadow');
    expect(ShaderChunk.tonemapping_fragment).toContain('vwFogColor');
    expect(ShaderChunk.lights_fragment_maps).not.toContain('iblIrradiance += getIBLIrradiance');
    // idempotent
    const before = ShaderChunk.lights_fragment_begin;
    applyShaderPatches();
    expect(ShaderChunk.lights_fragment_begin).toBe(before);
  });

  it('give the fog its air and the ground its glance of the sky', () => {
    applyShaderPatches();
    expect(patchState.skyVisibility).toBe(true);
    // the linear share of the fog: both the patched path and the stock fallback carry it
    const air = FOG_AIR.toFixed(2);
    expect(ShaderChunk.tonemapping_fragment).toContain(`vwFogX * ( vwFogX + ${air} )`);
    expect(ShaderChunk.fog_fragment).toContain(`vwFogX * ( vwFogX + ${air} )`);
    // at the visibility V (density 1.98 / V) the fog is as closed as the squared law alone left it
    const f = (x) => 1 - Math.exp(-x * (x + FOG_AIR));
    expect(f(1.98)).toBeGreaterThan(0.98);
    // a tenth of V takes a tenth to a sixth of the contrast, 500 m of a clear day (V 24.5 km) a few per cent
    expect(f(0.198)).toBeGreaterThan(0.1);
    expect(f(0.198)).toBeLessThan(0.18);
    expect(f((1.98 * 500) / 24500)).toBeLessThan(0.04);
    // the sheen: only Standard materials, only behind the uniform switch, clamped cosine (no pow of a negative)
    const end = ShaderChunk.lights_fragment_end;
    expect(end).toContain('uVwSheen.a > 0.0');
    expect(end).toContain('clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 )');
    expect(end).not.toContain('pow(');
    expect(SHEEN).toBeGreaterThan(0.1);
    expect(SHEEN).toBeLessThan(0.6);
  });
});

describe('shadow cascades', () => {
  it('move by whole texels only, so shadow edges do not crawl while the player walks or turns', () => {
    const scene = new Scene();
    const sun = new DirectionalLight(0xffffff, 1);
    const cascades = new Cascades(scene, sun);
    cascades.configure({ enabled: true, count: 4, mapSize: 2048, farMapSize: 2048 });
    const cam = new PerspectiveCamera(60, 16 / 9, 0.2, 25000);
    const dir = new Vector3(-0.458, 0.743, 0.488).normalize();
    const point = new Vector4(13.7, 0.15, -21.3, 1);
    const fractions = [[], []];
    for (let k = 0; k < 24; k++) {
      cam.position.set(10 + k * 0.013, 1.7, 20 - k * 0.021);
      cam.rotation.set(0, 0.4 + k * 0.01, 0);
      cam.updateMatrixWorld();
      cascades.update(dir, cam, 0, 1 / 60);
      for (let i = 0; i < 2; i++) {
        const light = cascades.lights[i];
        light.shadow.updateMatrices(light);
        const q = point.clone().applyMatrix4(light.shadow.matrix);
        const u = q.x * 2048;
        const v = q.y * 2048;
        fractions[i].push([u - Math.floor(u), v - Math.floor(v)]);
      }
    }
    for (const list of fractions) {
      for (const f of list) {
        expect(Math.abs(f[0] - list[0][0])).toBeLessThan(2e-3);
        expect(Math.abs(f[1] - list[0][1])).toBeLessThan(2e-3);
      }
    }
    // the near cascade is 40 m wide around a walker and widens with height
    expect(cascades.lights[0].shadow.camera.right).toBe(40);
    cam.position.y = 400;
    cam.updateMatrixWorld();
    for (let k = 0; k < 4; k++) cascades.update(dir, cam, 0, 1 / 60);
    expect(cascades.lights[0].shadow.camera.right).toBeGreaterThan(40);
    cascades.dispose();
  });
});
