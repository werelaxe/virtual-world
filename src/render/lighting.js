/**
 * Lighting system: the sun (or the moon) with cascaded shadows, the ambient light of the sky and of the
 * ground, the fog, and the clock settings.
 *
 * Every standard lit material gets all of it without any call of its own:
 * - `env.sunLight` is the one directional light with shadows. Its shadow is a set of cascades (see
 *   sky/cascades.js and sky/patches.js). Receiving is automatic: every mesh with a lit material (Standard,
 *   Physical, Lambert, Phong, Toon, or a ShaderMaterial with `lights: true`) gets `receiveShadow = true` from a
 *   sweep of the scene (on tile arrival and every 90 frames); opt out with `mesh.userData.noShadow = true`.
 *   Casting is opt-in: set `castShadow = true` on what should throw a shadow (it costs shadow draw calls).
 *   **No other system may add a shadow-casting DirectionalLight.**
 * - `env.hemiLight` is the sky above and the bounce from the ground below; a second hemisphere light lies on
 *   its side along the sun's azimuth: the brighter half of the sky on one side, the light thrown back by
 *   sunlit walls on the other. Together they keep the shaded side of a street readable and neutral.
 * - What the houses leave of the sky at a point multiplies the light of both (sky/skylight.js, setting «Мягкие тени от
 *   домов»): yards, passages and the foot of walls are deeper than squares. The eye (adapt.js) does not know of it.
 * - `scene.fog` is a FogExp2 whose density is `env.fogDensity` times the «Дымка» setting. The fog colour
 *   comes from the sky and depends on the direction (patches.js). The weather system drives `env.fogDensity`;
 *   when it does not (absent, or in the mode «как задано небом») this system does: 16 km visibility in clear
 *   air, about 10 km under a closed deck, less in rain.
 * - `env.exposure` of the atmosphere (hour and weather) is opened a little further here when most of what is in view
 *   lies in the shade of the houses (adapt.js; `env.shadeShare` is that share).
 * - Without a post chain the automatic exposure (`env.exposure`) goes into `renderer.toneMappingExposure`.
 *
 * Settings: `sky.time`, `sky.day`, `sky.timeSpeed`, `sky.cloudCover`, `sky.haze` (world); `sky.shadows`,
 * `sky.shadowMapSize`, `sky.shadowCascades`, `sky.shadowDistance`, `sky.softShade` (graphics).
 */
import { DirectionalLight, HemisphereLight, FogExp2, PCFShadowMap, NoToneMapping } from 'three';
import { updateAtmosphere } from './sky/atmosphere.js';
import { EyeAdaptation } from './adapt.js';
import { applyShaderPatches, fogUniforms, NEUTRAL_TOE, skyUniforms, SHEEN, SHEEN_WET } from './sky/patches.js';
import { Cascades } from './sky/cascades.js';
import { SkyLight } from './sky/skylight.js';

/** Clear-weather fog density (life.md §9.4: 1.98 / visibility, 16 km). */
const BASE_FOG = 0.00012;

const CLOUD_OPTIONS = [
  { value: 'auto', label: 'По погоде' },
  { value: 'clear', label: 'Ясно' },
  { value: 'few', label: 'Малооблачно' },
  { value: 'broken', label: 'Облачно с прояснениями' },
  { value: 'mostly', label: 'Облачно' },
  { value: 'overcast', label: 'Пасмурно' },
];
const CLOUD_VALUES = { clear: 0.04, few: 0.28, broken: 0.52, mostly: 0.76, overcast: 1 };

/** The settings of the clock, the clouds and the shadows (exported for the tests). */
export function defineSettings(settings) {
  settings.define({
    key: 'sky.time',
    label: 'Время суток',
    category: 'Мир',
    type: 'range',
    min: 0,
    max: 24,
    step: 0.05,
    unit: 'ч',
    default: 13,
    description: 'Местное время. Высота солнца зависит ещё и от дня года.',
  });
  settings.define({
    key: 'sky.day',
    label: 'День года',
    category: 'Мир',
    type: 'range',
    min: 1,
    max: 365,
    step: 1,
    default: 172,
    description: '172 — 21 июня, белые ночи; 355 — 21 декабря, самый короткий день.',
  });
  settings.define({
    key: 'sky.timeSpeed',
    label: 'Течение времени',
    category: 'Мир',
    type: 'select',
    options: [
      { value: 0, label: 'Остановлено' },
      { value: 1, label: 'Как в жизни' },
      { value: 60, label: 'Минута за секунду' },
      { value: 600, label: '10 минут за секунду' },
      { value: 3600, label: 'Час за секунду' },
    ],
    default: 1,
  });
  settings.define({
    key: 'sky.cloudCover',
    label: 'Облачность',
    category: 'Мир',
    type: 'select',
    options: CLOUD_OPTIONS,
    default: 'auto',
    description: '«По погоде» — облачностью управляет погода.',
  });
  settings.define({
    key: 'sky.haze',
    label: 'Дымка',
    category: 'Мир',
    type: 'range',
    min: 0,
    max: 4,
    step: 0.1,
    default: 1,
    description: 'Множитель плотности воздушной дымки: 1 — как задаёт погода.',
  });
  settings.define({
    key: 'sky.shadows',
    label: 'Тени',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({
    key: 'sky.shadowMapSize',
    label: 'Разрешение теней',
    category: 'Графика',
    type: 'select',
    options: [
      { value: 1024, label: '1024' },
      { value: 2048, label: '2048' },
      { value: 4096, label: '4096' },
    ],
    default: 2048,
    presets: { low: 1024, medium: 2048, high: 2048, ultra: 4096 },
  });
  settings.define({
    key: 'sky.shadowCascades',
    label: 'Каскады теней',
    category: 'Графика',
    type: 'select',
    options: [
      { value: 1, label: '1' },
      { value: 2, label: '2' },
      { value: 3, label: '3' },
      { value: 4, label: '4' },
    ],
    default: 4,
    presets: { low: 2, medium: 3, high: 4, ultra: 4 },
    description: 'Больше каскадов — чётче тени вблизи и дальше видны тени вдали.',
  });
  settings.define({
    key: 'sky.shadowDistance',
    label: 'Дальность теней',
    category: 'Графика',
    type: 'range',
    min: 300,
    max: 4000,
    step: 20,
    unit: 'м',
    default: 2560,
    presets: { low: 400, medium: 1280, high: 2560, ultra: 3600 },
  });
  settings.define({
    key: 'sky.softShade',
    label: 'Мягкие тени от домов',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Во дворах, арках и узких улицах видно меньше неба — там темнее.',
  });
}

/** Khronos PBR Neutral, the default tone mapping, for the one colour three mixes in after tone mapping. */
function neutral(c) {
  let r = c[0];
  let g = c[1];
  let b = c[2];
  const x = Math.min(r, g, b);
  const offset = x < 2 * NEUTRAL_TOE ? x - (x * x) / (4 * NEUTRAL_TOE) : NEUTRAL_TOE;
  r -= offset;
  g -= offset;
  b -= offset;
  const peak = Math.max(r, g, b);
  const start = 0.76;
  if (peak >= start) {
    const d = 1 - start;
    const newPeak = 1 - (d * d) / (peak + d - start);
    const k = newPeak / peak;
    const m = 1 - 1 / (0.15 * (peak - newPeak) + 1);
    r = r * k + (newPeak - r * k) * m;
    g = g * k + (newPeak - g * k) * m;
    b = b * k + (newPeak - b * k) * m;
  }
  c[0] = r;
  c[1] = g;
  c[2] = b;
  return c;
}

const _fog = [0, 0, 0];

const state = {
  /** @type {DirectionalLight|null} */ sun: null,
  /** @type {HemisphereLight|null} */ hemi: null,
  /** @type {HemisphereLight|null} */ side: null,
  /** @type {FogExp2|null} */ fog: null,
  /** @type {Cascades|null} */ cascades: null,
  patches: null,
  off: [],
  syncing: false,
  syncAt: 0,
  lastTime: 0,
  pendingInvalidate: false,
  invalidatedAt: 0,
  sweptAt: -1000,
  prevFog: null,
  prevShadowEnabled: false,
  /** @type {EyeAdaptation|null} */ eye: null,
  /** @type {SkyLight|null} */ skyLight: null,
  /** Topmost surface of the city at a world point (made once the ground is there). */
  height: null,
};

function applyShadowSettings(ctx) {
  const { settings } = ctx;
  const c = state.cascades;
  if (!c) return;
  const enabled = !!settings.get('sky.shadows');
  const count = state.patches && state.patches.cascades ? settings.get('sky.shadowCascades') : 1;
  const size = settings.get('sky.shadowMapSize');
  const far = Math.max(settings.get('sky.shadowDistance'), 120);
  // Without the cascade patch one map has to do: a middle-sized box around the player.
  const near = count > 1 ? 40 : 150;
  c.configure({
    enabled,
    count,
    mapSize: size,
    farMapSize: Math.min(size, 2048),
    nearRadius: near,
    maxRadius: far,
    ratio: count > 1 ? Math.pow(far / near, 1 / (count - 1)) : 1,
    softness: size >= 4096 ? 2.2 : 1.6,
  });
}

/** Materials that take the sun's shadow through the patched light loop. */
function isLit(m) {
  return !!(
    m &&
    (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial || (m.isShaderMaterial && m.lights))
  );
}

/**
 * Every mesh with a lit material receives the sun's shadow, whoever made it: three's default
 * `receiveShadow = false` is turned on here. Opt out with `mesh.userData.noShadow = true`. Casting stays opt-in
 * (`castShadow = true`), because every caster costs draw calls in the shadow maps.
 */
function sweepShadows(scene) {
  let n = 0;
  scene.traverse((o) => {
    if (!o.isMesh || o.receiveShadow || (o.userData && o.userData.noShadow)) return;
    const m = o.material;
    if (Array.isArray(m) ? m.some(isLit) : isLit(m)) {
      o.receiveShadow = true;
      n++;
    }
  });
  return n;
}

function groundHeight(ctx, x, z) {
  const g = ctx.world && ctx.world.ground;
  if (g && typeof g.heightAt === 'function') {
    const h = g.heightAt(x, z);
    if (Number.isFinite(h)) return h;
  }
  return 0;
}

export default {
  id: 'lighting',
  deps: [],

  async init(ctx) {
    const { scene, env, settings, renderer, events } = ctx;
    state.patches = applyShaderPatches();
    defineSettings(settings);

    // The clock: a time or a day in the URL wins, then what the user set before, then the default.
    const params = ctx.params || (ctx.engine && ctx.engine.params) || {};
    state.syncing = true;
    if (params.day === undefined && settings.isOverridden('sky.day')) env.dayOfYear = settings.get('sky.day');
    else settings.set('sky.day', env.dayOfYear, { persist: false });
    if (params.time === undefined && settings.isOverridden('sky.time')) env.setTime(settings.get('sky.time'));
    else settings.set('sky.time', env.time, { persist: false });
    state.syncing = false;
    env.updateSun();
    state.lastTime = env.time;
    state.off.push(
      settings.onChange('sky.time', (v) => {
        if (state.syncing) return;
        env.setTime(v);
        state.lastTime = env.time;
        events.emit('env:time', { time: env.time });
      }),
      settings.onChange('sky.day', (v) => {
        if (state.syncing) return;
        env.dayOfYear = v;
        env.updateSun();
        events.emit('env:time', { time: env.time, dayOfYear: v });
      }),
    );

    const sun = new DirectionalLight(0xffffff, 3);
    sun.name = 'sun';
    const hemi = new HemisphereLight(0xffffff, 0x808080, Math.PI);
    hemi.name = 'sky-ambient';
    const side = new HemisphereLight(0x000000, 0x000000, Math.PI);
    side.name = 'sky-side';
    scene.add(sun, hemi, side);
    state.sun = sun;
    state.hemi = hemi;
    state.side = side;
    env.sunLight = sun;
    env.hemiLight = hemi;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    state.cascades = new Cascades(scene, sun);
    state.eye = new EyeAdaptation();
    state.skyLight = state.patches.skyVisibility ? new SkyLight(ctx) : null;
    env.skyLight = state.skyLight; // its `stats`: windows, worker milliseconds, bytes kept
    state.height = null;
    applyShadowSettings(ctx);
    for (const key of ['sky.shadows', 'sky.shadowMapSize', 'sky.shadowCascades', 'sky.shadowDistance']) {
      state.off.push(settings.onChange(key, () => applyShadowSettings(ctx)));
    }
    const invalidate = () => {
      state.pendingInvalidate = true;
    };
    events.on('tile:loaded', invalidate);
    events.on('tile:unloaded', invalidate);
    state.off.push(
      () => events.off && events.off('tile:loaded', invalidate),
      () => events.off && events.off('tile:unloaded', invalidate),
    );

    state.prevFog = scene.fog;
    state.fog = new FogExp2(0xa9c6e6, env.fogDensity);
    scene.fog = state.fog;

    this.update(0, ctx);
  },

  update(dt, ctx) {
    const { env, settings, camera, renderer, engine } = ctx;
    const { sun, hemi, side, fog, cascades } = state;
    if (!sun) return;

    /* ---- clock ---- */
    env.timeScale = settings.get('sky.timeSpeed') || 0;
    if (!env.clockLocked && env.timeScale > 0 && env.time < state.lastTime - 12) {
      // The clock ran past midnight: the calendar follows.
      env.dayOfYear = (env.dayOfYear % 365) + 1;
      env.updateSun();
    }
    state.lastTime = env.time;
    state.syncAt -= dt;
    if (state.syncAt <= 0) {
      state.syncAt = 0.5;
      state.syncing = true;
      const t = settings.get('sky.time');
      const drift = Math.abs(env.time - t);
      if (Math.min(drift, 24 - drift) > 0.04) settings.set('sky.time', env.time, { persist: false });
      if (settings.get('sky.day') !== env.dayOfYear) settings.set('sky.day', env.dayOfYear, { persist: false });
      state.syncing = false;
    }

    /* ---- weather inputs this system stands in for ---- */
    const cover = settings.get('sky.cloudCover');
    if (cover !== 'auto' && CLOUD_VALUES[cover] !== undefined) env.cloudCover = CLOUD_VALUES[cover];
    const weatherRuns = engine && engine.systems && engine.systems.isReady && engine.systems.isReady('weather');
    // Nobody else drives the fog (no weather system, or its mode «как задано небом»): clear air on a clear day,
    // hazier under a closed deck (visibility about 10 km instead of 16) and in rain.
    if (!weatherRuns || (settings.has('weather.mode') && settings.get('weather.mode') === 'sky')) {
      const cc = env.cloudCover;
      const damp = cc <= 0.6 ? 0 : cc >= 1 ? 1 : ((cc - 0.6) / 0.4) ** 2 * (3 - (2 * (cc - 0.6)) / 0.4);
      env.fogDensity = BASE_FOG * (1 + 0.6 * damp + 1.5 * Math.min(Math.max(env.rain || 0, 0), 1));
    }

    /* ---- lights ---- */
    const a = updateAtmosphere(ctx);
    const ground = ctx.world && ctx.world.ground;
    if (!state.height && ground && typeof ground.heightAt === 'function') state.height = (x, z) => ground.heightAt(x, z);
    env.exposure = a.exposure * state.eye.update(dt, camera, env.sunDir, a.sunVisible, state.height, !!engine.shot);
    env.shadeShare = state.eye.shade;
    sun.color.copy(env.sunColor);
    sun.intensity = env.sunIntensity;
    hemi.color.copy(env.ambientSky);
    hemi.groundColor.copy(env.ambientGround);
    hemi.intensity = env.ambientIntensity;
    side.color.fromArray(a.sideSun);
    side.groundColor.fromArray(a.sideAnti);
    side.intensity = env.ambientIntensity;
    side.position.set(env.fogSun.x, 0.35, env.fogSun.y);

    if (state.skyLight) state.skyLight.update(dt, camera, !!settings.get('sky.softShade'), a.sunVisible * Math.min(Math.max(env.sunDir.y * 5, 0), 1));
    // the low sky that the ground throws back at a glancing angle (patches.js SHEEN): more of it when wet
    {
      const sh = skyUniforms.uVwSheen.value;
      const wet = Math.min(Math.max(env.wetness || 0, 0), 1);
      const k = SHEEN * (1 + SHEEN_WET * wet);
      for (let c = 0; c < 3; c++) {
        const v = 0.5 * (a.effHorizon[c] + a.effHorizonSun[c]) * k;
        sh[c] = Number.isFinite(v) && v > 0 ? v : 0;
      }
      sh[3] = 1;
    }

    if (state.pendingInvalidate && engine.frame - state.invalidatedAt >= 8) {
      state.pendingInvalidate = false;
      state.invalidatedAt = engine.frame;
      cascades.invalidate();
      sweepShadows(ctx.scene);
      state.sweptAt = engine.frame;
    } else if (engine.frame - state.sweptAt >= 90) {
      // objects that arrive without a tile (props, people, landmarks) are caught within a second or two
      sweepShadows(ctx.scene);
      state.sweptAt = engine.frame;
    }
    cascades.update(env.lightDir, camera, groundHeight(ctx, camera.position.x, camera.position.z), dt);

    /* ---- fog ---- */
    const density = env.fogDensity * settings.get('sky.haze');
    fog.density = density;
    const A = fogUniforms.uVwFogA.value;
    const B = fogUniforms.uVwFogB.value;
    const C = fogUniforms.uVwFogC.value;
    A[0] = env.fogColor.r;
    A[1] = env.fogColor.g;
    A[2] = env.fogColor.b;
    A[3] = 1;
    B[0] = env.fogSunColor.r;
    B[1] = env.fogSunColor.g;
    B[2] = env.fogSunColor.b;
    B[3] = env.fogSun.z;
    C[0] = env.fogSun.x;
    C[1] = env.fogSun.y;
    C[2] = env.fogSun.w;

    /* ---- exposure when nothing else owns the tone mapping ---- */
    const direct = renderer.toneMapping !== NoToneMapping;
    const exposure = (settings.get('render.exposure') || 1) * env.exposure;
    if (direct) renderer.toneMappingExposure = exposure;
    // Stock fog (materials that skip the tone mapping chunk) is mixed in after tone mapping: give it a
    // display-referred colour then, the scene-referred one when a post chain tone-maps later.
    _fog[0] = env.fogColor.r;
    _fog[1] = env.fogColor.g;
    _fog[2] = env.fogColor.b;
    if (direct) {
      _fog[0] *= exposure;
      _fog[1] *= exposure;
      _fog[2] *= exposure;
      neutral(_fog);
    }
    fog.color.setRGB(_fog[0], _fog[1], _fog[2]);
  },

  dispose() {
    for (const off of state.off) {
      try {
        off();
      } catch (err) {
        /* ignore */
      }
    }
    state.off.length = 0;
    fogUniforms.uVwFogA.value[3] = 0;
    if (state.cascades) state.cascades.dispose();
    if (state.skyLight) state.skyLight.dispose();
    state.skyLight = null;
    for (const l of [state.sun, state.hemi, state.side]) {
      if (l && l.parent) l.parent.remove(l);
      if (l && l.dispose) l.dispose();
    }
    state.sun = state.hemi = state.side = state.cascades = state.eye = state.height = null;
    state.fog = null;
  },
};
