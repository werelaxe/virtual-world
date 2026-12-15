/**
 * Sky system: the dome (atmosphere, sun, moon, stars, clouds, horizon haze) and the reflection environment.
 *
 * The lights, the shadows, the fog and the clock live in the `lighting` system, which this one depends on, so
 * `?systems=sky,...` still brings the whole of the light. Both read one model of the atmosphere
 * (sky/atmosphere.js), computed once per frame from `ctx.env` (clock, date, cloud cover).
 *
 * What other systems can rely on:
 * - `ctx.env`: `skyZenith`, `skyHorizon`, `skyHorizonSun`, `skyGlow`, `skyShape`, `fogColor`, `fogSunColor`,
 *   `fogSun`, `sunColor`, `sunIntensity`, `ambientSky`, `ambientGround`, `skyDark`, `lampsOn`, `windowLight`,
 *   `exposure` and the uniforms of the same names in `ctx.env.uniforms`, fresh every frame;
 * - the chunks `vw_sky` / `vw_sky_env` (sky/dome.js) to draw the same sky in a reflection;
 * - `scene.environment`: the sky as a prefiltered cube for specular reflections.
 *
 * Settings: `sky.clouds` (cloud shapes), `sky.reflections` (environment cube).
 */
import { Matrix4, Vector3 } from 'three';
import { updateAtmosphere } from './sky/atmosphere.js';
import { createSkyDome, defineSkyChunks } from './sky/dome.js';
import { createSkyEnvironment } from './sky/envmap.js';
import { patchState } from './sky/patches.js';
import { DEG2RAD, smoothstep } from '../core/geo.js';
import { hashFloat } from '../core/rng.js';

const _axis = new Vector3();
const _m4 = new Matrix4();

const state = {
  /** @type {import('./sky/dome.js').SkyDome|null} */ dome: null,
  environment: null,
  off: [],
  prevBackground: undefined,
  prevEnvironment: undefined,
  envFrame: 0,
};

function defineSettings(settings) {
  settings.define({
    key: 'sky.clouds',
    label: 'Облака',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Объёмные формы облаков. Без них облачность только равномерно сереет.',
  });
  settings.define({
    key: 'sky.reflections',
    label: 'Отражение неба',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Небо отражается в позолоте, стекле и мокром камне.',
  });
}

/** Noctilucent clouds: on about 15 % of clear nights of June and July (life.md §9.2), fixed per date. */
function noctilucent(env, a) {
  const day = env.dayOfYear;
  if (day < 152 || day > 212) return 0;
  if (hashFloat('noctilucent', day) > 0.15) return 0;
  const alt = env.sunAltitude / DEG2RAD;
  return smoothstep(-4.5, -6, alt) * (1 - smoothstep(-13, -16, alt)) * (1 - a.overcast);
}

function applyEnvironment(ctx) {
  const { scene, settings, renderer } = ctx;
  const want = !!settings.get('sky.reflections') && patchState.noIblDiffuse;
  if (want && !state.environment) {
    try {
      state.environment = createSkyEnvironment(renderer);
      state.environment.update(updateAtmosphere(ctx), ctx.env);
      scene.environment = state.environment.texture;
    } catch (err) {
      console.warn('[sky] no reflection environment:', err && err.message);
      state.environment = null;
    }
  } else if (!want && state.environment) {
    if (scene.environment === state.environment.texture) scene.environment = null;
    state.environment.dispose();
    state.environment = null;
  }
}

export default {
  id: 'sky',
  deps: ['lighting'],

  async init(ctx) {
    const { scene, env, settings } = ctx;
    defineSkyChunks();
    defineSettings(settings);

    state.dome = createSkyDome(env, { clouds: !!settings.get('sky.clouds') });
    scene.add(state.dome.mesh);
    state.prevBackground = scene.background;
    scene.background = null;
    state.off.push(settings.onChange('sky.clouds', (v) => state.dome && state.dome.setClouds(!!v)));

    state.prevEnvironment = scene.environment;
    applyEnvironment(ctx);
    state.off.push(settings.onChange('sky.reflections', () => applyEnvironment(ctx)));

    this.update(0, ctx);
  },

  update(dt, ctx) {
    const { env, scene } = ctx;
    const dome = state.dome;
    if (!dome) return;
    const a = updateAtmosphere(ctx);
    const density = scene.fog && scene.fog.isFogExp2 ? scene.fog.density : env.fogDensity;
    dome.update(a, ctx, { density, noctilucent: noctilucent(env, a) });

    // The stars turn about the celestial pole once a sidereal day.
    const lat = env.lat * DEG2RAD;
    _axis.set(0, Math.sin(lat), -Math.cos(lat));
    const turn = (env.time / 24 + env.dayOfYear / 365.25) * Math.PI * 2;
    dome.material.uniforms.uStarRot.value.setFromMatrix4(_m4.makeRotationAxis(_axis, turn));

    // The reflection cube follows, at most a few times a second.
    if (state.environment && ctx.engine.frame - state.envFrame >= 6) {
      if (state.environment.update(a, env)) state.envFrame = ctx.engine.frame;
    }
  },

  dispose() {
    for (const off of state.off) off();
    state.off.length = 0;
    if (state.dome) {
      if (state.dome.mesh.parent) state.dome.mesh.parent.remove(state.dome.mesh);
      state.dome.dispose();
      state.dome = null;
    }
    if (state.environment) {
      state.environment.dispose();
      state.environment = null;
    }
  },
};
