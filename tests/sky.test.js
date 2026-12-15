import { describe, it, expect } from 'vitest';
import { ShaderChunk } from 'three';
import { computeAtmosphere, whiteNight, windowLightAt } from '../src/render/sky/atmosphere.js';
import { applyShaderPatches, patchState } from '../src/render/sky/patches.js';
import { Env } from '../src/core/env.js';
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
    for (const cover of [0, 0.5, 1]) {
      for (const day of [1, 98, 172, 260, 355]) {
        let prev = null;
        for (let e = -30; e <= 60; e += 0.25) {
          const a = computeAtmosphere({ sunAltDeg: e, dayOfYear: day, hours: 12, cloudCover: cover, lampsOn: 1 });
          for (const k of ['effZenith', 'effHorizon', 'ambientSky', 'ambientGround', 'sunColor', 'fog', 'cloudLit']) {
            for (const v of a[k]) {
              expect(Number.isFinite(v)).toBe(true);
              expect(v).toBeGreaterThanOrEqual(0);
            }
          }
          const amb = luma(a.ambientSky) * a.exposure;
          if (prev !== null) expect(Math.abs(amb - prev)).toBeLessThan(0.03);
          prev = amb;
          expect(a.sunIntensity).toBeGreaterThanOrEqual(0);
        }
      }
    }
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

  it('does not tint the shade navy at noon', () => {
    const { a } = atmo(172, 13, 0.1);
    expect(a.ambientSky[2] / a.ambientSky[0]).toBeLessThan(1.45);
    expect(a.sunIntensity).toBeGreaterThan(3);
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
});
