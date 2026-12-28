/**
 * Post system (`post`): the final image, drawn through `engine.setRenderOverride`.
 *
 * Chain (library `postprocessing`, half-float frame so the scene stays HDR until the very end):
 *
 *   RenderPass (optionally multisampled)
 *   -> sanitize: NaN and infinities out, values capped at 16 (exposed), so no pixel can flood the bloom
 *   -> N8AO ambient occlusion (optional, `post.ao`: one pass at half the frame size, `post.aoSamples` depth samples
 *      and half as many for the denoise; on «высокое» and «ультра»; faded out and skipped where the sky gives the
 *      street no light, so a dark evening pays nothing) -> sanitize again (what the AO pass made or let through)
 *   -> EffectPass [ bloom (its mip chain only), final (bloom added in HDR, exposure, tone mapping, grade,
 *      vignette: post/final.js) ]
 *   -> EffectPass [ SMAA ] (optional, `post.aa`), dithered to hide banding in the sky and in soft shadows
 *
 * NaN: one bad pixel in what the bloom reads becomes a black rectangle over a quarter of the screen (its lowest
 * mip level). So the bloom's input is always the output of a sanitize pass, whatever the settings; the sanitize
 * tests the bits of every channel (fast-math GPU compilers, Metal and D3D, may compile isnan() away) and replaces
 * its input (blend SRC); and the final effect adds the bloom map cleaned per pixel, so even a NaN made inside the
 * bloom chain only takes the glow away. `scripts/nan-scan.mjs` checks a pose.
 *
 * The chain owns tone mapping (`ownsToneMapping`): the renderer stays at NoToneMapping and the final effect
 * applies `render.toneMapping` and `render.exposure` x `env.exposure`. With `post.enabled` off (the low preset)
 * the override is removed and the engine renders straight to the canvas with the renderer's tone mapping;
 * the lighting system then puts the automatic exposure into `renderer.toneMappingExposure`.
 *
 * Bloom: the threshold is in exposed units (it follows the exposure), so only what is really bright glows: the
 * sun and its glare, lamps, lit windows at night, the sun's glitter on water, gilding in the sun.
 *
 * Settings («Графика»): `post.enabled`, `post.bloom`, `post.aa`, `post.ao`, `post.aoSamples`, `post.grading`,
 * `post.autoExposure`. Read-only for others: `ctx.post` = `{ exposure, composer, enabled, ao }` (or null); `ao` is the
 * strength of the occlusion pass in this frame, 0..1 (0 = not drawn).
 */
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, EdgeDetectionMode, BlendFunction } from 'postprocessing';
import { HalfFloatType, Vector2 } from 'three';
import { FinalEffect, SanitizeEffect, TONE_MODES } from './post/final.js';
import { clamp, smoothstep } from '../core/geo.js';
import { NEUTRAL_TOE } from './sky/patches.js';
import { setCoverage } from './coverage.js';

/** Bloom threshold in exposed scene units (a white wall in the noon sun is about 1.1). */
const BLOOM_THRESHOLD = 1.25;
const BLOOM_SMOOTHING = 0.45;
/** Brightest value let into the chain, in exposed units (white after tone mapping long before this). */
const MAX_EXPOSED = 16;
/** Bloom strength at the setting 1. */
const BLOOM_BASE = 0.42;

/**
 * Ambient occlusion (N8AO), one pass over the frame at half its size: `aoSamples` depth reads a pixel for the occlusion
 * and half as many for its denoise. 8 + 4 on «высокое», 12 + 6 on «ультра»; off on «низкое» and «среднее».
 */
const AO_OPTIONS = [
  { value: 8, label: '8 (быстрее)' },
  { value: 12, label: '12' },
  { value: 16, label: '16 (ровнее)' },
];
/**
 * Its strength (exponent of the occlusion) and reach [E]: on photographs of the city a window reveal, the soffit of a
 * cornice and the gap between two columns read 0.45-0.6 of the wall beside them (life.md §9.3).
 */
const AO_INTENSITY = 2.4;
const AO_RADIUS = 1.6;
/**
 * The pass works where the sky lights the street: by day, under cloud, at dusk and through a White Night. Under the
 * lamps of a dark evening the light has a place and a direction and the shade of the sky is not what one sees, so the
 * pass is switched off whole and costs nothing: ambient light of the sky times exposure under `AO_DARK[0]` (a winter
 * evening has 0.07-0.09, a White Night 0.19, an overcast noon 0.77).
 */
const AO_DARK = [0.1, 0.15];

const AA_OPTIONS = [
  { value: 'none', label: 'Выключено' },
  { value: 'smaa', label: 'SMAA (быстрое)' },
  { value: 'msaa', label: 'MSAA ×4 (тонкие провода)' },
  { value: 'msaa+smaa', label: 'MSAA ×4 + SMAA' },
];

function defineSettings(settings) {
  settings.define({
    key: 'post.enabled',
    label: 'Постобработка',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Тональная компрессия, свечение ярких мест, сглаживание и цветокоррекция. Выключено — прямой рендер, быстрее всего.',
  });
  settings.define({
    key: 'post.bloom',
    label: 'Свечение (bloom)',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 2,
    step: 0.05,
    default: 1,
    presets: { low: 0, medium: 0.8, high: 1, ultra: 1 },
    description: 'Ореол вокруг солнца, фонарей, окон и бликов на воде и позолоте. 0 — выключено.',
  });
  settings.define({
    key: 'post.aa',
    label: 'Сглаживание кадра',
    category: 'Графика',
    type: 'select',
    options: AA_OPTIONS,
    default: 'msaa',
    presets: { low: 'none', medium: 'smaa', high: 'msaa', ultra: 'msaa+smaa' },
    description: 'MSAA лучше всего держит тонкие перила и провода; SMAA дешевле и сглаживает края.',
  });
  settings.define({
    key: 'post.ao',
    label: 'Затенение в углах (AO)',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
    description: 'Мягкая тень в углах, под карнизами, между колоннами, у основания стен и под ногами. Один проход на весь кадр в половину его размера; ночью при фонарях не работает.',
  });
  settings.define({
    key: 'post.aoSamples',
    label: 'Затенение в углах: число проб',
    category: 'Графика',
    type: 'select',
    options: AO_OPTIONS,
    default: 8,
    presets: { low: 8, medium: 8, high: 8, ultra: 12 },
    description: 'Сколько раз на каждую точку кадра проверяется, что её заслоняет. Больше — ровнее тень и дороже.',
  });
  settings.define({
    key: 'post.grading',
    label: 'Цветокоррекция',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Мягкий контраст, лёгкая виньетка, ночное зрение: в темноте цвета гаснут.',
  });
  settings.define({
    key: 'post.autoExposure',
    label: 'Автоэкспозиция',
    category: 'Графика',
    type: 'bool',
    default: true,
    description: 'Глаз привыкает к сумеркам и ночи: картинка светлеет, когда темнеет небо.',
  });
}

const state = {
  ctx: null,
  /** @type {EffectComposer|null} */ composer: null,
  /** @type {BloomEffect|null} */ bloom: null,
  /** @type {FinalEffect|null} */ final: null,
  /** Sanitize effects of the chain (before the AO, and after it when AO is on). @type {SanitizeEffect[]} */
  sanitizers: [],
  ao: null,
  /** The sanitize pass behind the AO pass: on and off with it. */
  aoClean: null,
  /** Structure the composer was built for, to know when to rebuild. */
  built: '',
  /** Smoothed exposure. */
  exposure: 1,
  exposureInit: false,
  off: [],
  aoModule: null,
  aoLoading: false,
  /** True until the first frame of the game is out: the AO module is not fetched before it. */
  aoHold: false,
  failed: false,
  /** Public view, `ctx.post`. */
  api: null,
};

function structureKey(settings) {
  const bloom = settings.get('post.bloom') > 0.001 ? 'bloom' : '';
  return `${settings.get('post.aa')}|${settings.get('post.ao') && state.aoModule ? 'ao' + settings.get('post.aoSamples') : ''}|${bloom}`;
}

function disposeChain() {
  if (state.composer) {
    try {
      state.composer.dispose();
    } catch (err) {
      /* ignore */
    }
  }
  state.composer = null;
  state.bloom = null;
  state.final = null;
  state.sanitizers = [];
  state.ao = null;
  state.aoClean = null;
  state.built = '';
}

function buildChain(ctx) {
  const { renderer, scene, camera, settings } = ctx;
  disposeChain();
  const aa = settings.get('post.aa');
  const msaa = aa === 'msaa' || aa === 'msaa+smaa';
  const smaa = aa === 'smaa' || aa === 'msaa+smaa';
  const composer = new EffectComposer(renderer, {
    frameBufferType: HalfFloatType,
    multisampling: msaa ? 4 : 0,
    stencilBuffer: false,
  });
  composer.addPass(new RenderPass(scene, camera));
  const sanitizers = [new SanitizeEffect()];
  composer.addPass(new EffectPass(camera, sanitizers[0]));

  if (settings.get('post.ao') && state.aoModule) {
    try {
      const size = renderer.getDrawingBufferSize(new Vector2());
      const ao = new state.aoModule.N8AOPostPass(scene, camera, size.x || 1, size.y || 1);
      const c = ao.configuration;
      // street scale: contact shade in window reveals, under cornices and along the foot of the walls
      const samples = Math.min(16, Math.max(8, Number(settings.get('post.aoSamples')) || 8));
      c.aoRadius = AO_RADIUS;
      c.distanceFalloff = 1.0;
      c.intensity = AO_INTENSITY;
      c.aoSamples = samples;
      c.denoiseSamples = samples >> 1;
      c.denoiseRadius = 10;
      c.halfRes = true;
      c.gammaCorrection = false;
      c.screenSpaceRadius = false;
      // Left alone, the pass draws every transparent thing of the scene once more to keep its shade off them (some
      // 50 draw calls in a street). Glass, wires and foliage cards take the shade of what is behind them instead.
      c.transparencyAware = false;
      ao.autoDetectTransparency = false;
      composer.addPass(ao);
      state.ao = ao;
      // the bloom reads this pass's output directly: clean it again (a NaN made by N8AO, or let through by it)
      const again = new SanitizeEffect();
      state.aoClean = new EffectPass(camera, again);
      composer.addPass(state.aoClean);
      sanitizers.push(again);
    } catch (err) {
      console.warn('[post] ambient occlusion unavailable:', err && err.message);
      state.ao = null;
      state.aoClean = null;
    }
  }

  // Without bloom its mip chain is not built at all. With it, the bloom effect only runs its mip chain (blend
  // DST: not in the shader); the final effect adds the result, cleaned per pixel.
  const bloom =
    settings.get('post.bloom') > 0.001
      ? new BloomEffect({
          blendFunction: BlendFunction.DST,
          luminanceThreshold: BLOOM_THRESHOLD,
          luminanceSmoothing: BLOOM_SMOOTHING,
          mipmapBlur: true,
          intensity: BLOOM_BASE,
          radius: 0.72,
          levels: 7,
        })
      : null;
  const final = new FinalEffect({ bloom });
  const main = bloom ? new EffectPass(camera, bloom, final) : new EffectPass(camera, final);
  composer.addPass(main);
  let last = main;
  if (smaa) {
    const pass = new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH, edgeDetectionMode: EdgeDetectionMode.COLOR }));
    composer.addPass(pass);
    last = pass;
  }
  last.dithering = true;
  composer.setSize();

  state.composer = composer;
  state.sanitizers = sanitizers;
  state.bloom = bloom;
  state.final = final;
  state.built = structureKey(settings);
}

/** Load the AO module on first use; a failure only disables AO. */
function ensureAo(ctx) {
  if (state.aoHold || state.aoModule || state.aoLoading || !ctx.settings.get('post.ao')) return;
  state.aoLoading = true;
  const token = ctx.engine && ctx.engine.busy ? ctx.engine.busy.begin('post ao') : 0;
  import('n8ao')
    .then((mod) => {
      state.aoModule = mod;
    })
    .catch((err) => {
      console.warn('[post] n8ao failed to load:', err && err.message);
    })
    .finally(() => {
      state.aoLoading = false;
      if (token) ctx.engine.busy.end(token);
    });
}

function render(dt) {
  if (state.composer) state.composer.render(dt);
}

/** Thin things (twigs, leaves, far cut-outs) are drawn by samples when the frame has any (coverage.js). */
function coverageMode(ctx) {
  if (state.composer) setCoverage(state.composer.multisampling > 0);
  else {
    const gl = ctx.renderer.getContext();
    const a = gl && gl.getContextAttributes && gl.getContextAttributes();
    setCoverage(!!(a && a.antialias));
  }
}

function apply(ctx) {
  const { engine, settings } = ctx;
  const on = !!settings.get('post.enabled') && !state.failed;
  if (!on) {
    if (engine.renderOverride === render) engine.setRenderOverride(null);
    disposeChain();
    coverageMode(ctx);
    return;
  }
  ensureAo(ctx);
  if (!state.composer || state.built !== structureKey(settings)) {
    try {
      buildChain(ctx);
    } catch (err) {
      console.error('[post] could not build the post chain, rendering straight:', err);
      state.failed = true;
      disposeChain();
      if (engine.renderOverride === render) engine.setRenderOverride(null);
      coverageMode(ctx);
      return;
    }
  }
  coverageMode(ctx);
  if (engine.renderOverride !== render) engine.setRenderOverride(render, { ownsToneMapping: true });
}

export default {
  id: 'post',
  deps: ['lighting'],

  async init(ctx) {
    const { settings, events } = ctx;
    state.ctx = ctx;
    defineSettings(settings);
    state.api = {
      /** Exposure applied to the last frame (render.exposure x env.exposure, smoothed). */
      exposure: 1,
      /** True while the post chain draws the frame. */
      enabled: false,
      /** The postprocessing EffectComposer, or null. Read only. */
      composer: null,
    };
    ctx.post = state.api;

    // The AO module is 0.23 MB of code. A screenshot waits for it; the game asks for it after its first frame, so
    // that it is no part of the first load, and the chain is rebuilt when it arrives (update() sees the new key).
    state.aoHold = !(ctx.engine && ctx.engine.shot);
    if (settings.get('post.ao') && !state.aoHold) {
      try {
        state.aoModule = await import('n8ao');
      } catch (err) {
        console.warn('[post] n8ao failed to load:', err && err.message);
      }
    }
    if (state.aoHold) {
      const go = () => {
        state.aoHold = false;
        ensureAo(ctx);
      };
      if (ctx.engine.isReady) go();
      else state.off.push(events.once('engine:ready', go));
    }
    for (const key of ['post.enabled', 'post.aa', 'post.ao', 'post.aoSamples', 'post.bloom']) {
      state.off.push(settings.onChange(key, () => apply(ctx)));
    }
    const onResize = () => {
      if (state.composer) state.composer.setSize();
    };
    events.on('engine:resize', onResize);
    state.off.push(() => events.off && events.off('engine:resize', onResize));
    apply(ctx);
    this.update(0, ctx);
  },

  update(dt, ctx) {
    const { settings, env } = ctx;
    // a setting that needs the AO module waits for it, then the chain is rebuilt
    if (state.composer && state.built !== structureKey(settings)) apply(ctx);
    else if (!state.composer && settings.get('post.enabled') && !state.failed) apply(ctx);

    // Exposure: the user's value times the automatic one, eased like an eye (a few seconds), but a jump of
    // the clock or a teleport snaps.
    const auto = settings.get('post.autoExposure') ? env.exposure : 1;
    const user = settings.get('render.exposure');
    // a NaN or infinite exposure would reach every shader uniform below: never let one in
    const target = (Number.isFinite(user) && user > 0 ? user : 1) * (Number.isFinite(auto) && auto > 0 ? auto : 1);
    if (!(state.exposure > 0) || !Number.isFinite(state.exposure)) state.exposureInit = false;
    if (!state.exposureInit || ctx.engine.shot || Math.abs(Math.log(target / state.exposure)) > 0.35) {
      state.exposure = target;
      state.exposureInit = true;
    } else {
      state.exposure += (target - state.exposure) * (1 - Math.exp(-dt / 0.8));
    }
    state.api.exposure = state.exposure;
    state.api.enabled = !!state.composer && ctx.engine.renderOverride === render;
    state.api.composer = state.composer;

    if (state.ao) {
      // off under the lamps of a dark evening (see AO_DARK): no pass, no cost
      const sky = env.ambientSky;
      const light = sky ? (0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b) * state.exposure : 1;
      const k = Number.isFinite(light) ? smoothstep(AO_DARK[0], AO_DARK[1], light) : 1;
      const on = k > 0.02;
      state.ao.configuration.intensity = AO_INTENSITY * k;
      state.ao.enabled = on;
      if (state.aoClean) state.aoClean.enabled = on;
      state.api.ao = on ? k : 0;
    } else state.api.ao = 0;

    const final = state.final;
    if (!final) return;
    const maxValue = MAX_EXPOSED / Math.max(state.exposure, 0.05);
    for (const s of state.sanitizers) s.uniforms.get('maxValue').value = maxValue;
    const u = final.uniforms;
    u.get('exposure').value = state.exposure;
    const tm = TONE_MODES[settings.get('render.toneMapping')];
    u.get('mode').value = tm !== undefined ? tm : TONE_MODES.neutral;
    const grading = settings.get('post.grading') ? 1 : 0;
    u.get('grade').value = grading;
    u.get('vignette').value = 0.11 * grading;
    u.get('toe').value = NEUTRAL_TOE;
    const skyDark = Number.isFinite(env.skyDark) ? clamp(env.skyDark, 0, 1) : 0;
    // Night vision only once the sky is truly dark (not in the White Nights).
    u.get('night').value = grading * skyDark * (Number.isFinite(env.night) ? smoothstep(0.2, 0.9, env.night) : 0);

    const bloom = state.bloom;
    if (bloom) {
      bloom.intensity = BLOOM_BASE * settings.get('post.bloom');
      u.get('bloomIntensity').value = bloom.intensity;
      u.get('bloomMap').value = bloom.texture;
      bloom.luminanceMaterial.threshold = BLOOM_THRESHOLD / Math.max(state.exposure, 0.05);
      bloom.luminanceMaterial.smoothing = BLOOM_SMOOTHING / Math.max(state.exposure, 0.05);
    }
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
    const ctx = state.ctx;
    if (ctx && ctx.engine && ctx.engine.renderOverride === render) ctx.engine.setRenderOverride(null);
    disposeChain();
    if (ctx && ctx.post === state.api) ctx.post = null;
    state.ctx = null;
  },
};
