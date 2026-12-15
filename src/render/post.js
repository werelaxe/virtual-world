/**
 * Post system (`post`): the final image, drawn through `engine.setRenderOverride`.
 *
 * Chain (library `postprocessing`, half-float frame so the scene stays HDR until the very end):
 *
 *   RenderPass (optionally multisampled)
 *   -> sanitize: NaN and infinities out, values capped at 16 (exposed), so no pixel can flood the bloom
 *   -> N8AO ambient occlusion (optional, `post.ao`)
 *   -> EffectPass [ bloom (added in HDR), final (exposure, tone mapping, grade, vignette: post/final.js) ]
 *   -> EffectPass [ SMAA ] (optional, `post.aa`), dithered to hide banding in the sky and in soft shadows
 *
 * The chain owns tone mapping (`ownsToneMapping`): the renderer stays at NoToneMapping and the final effect
 * applies `render.toneMapping` and `render.exposure` x `env.exposure`. With `post.enabled` off (the low preset)
 * the override is removed and the engine renders straight to the canvas with the renderer's tone mapping;
 * the lighting system then puts the automatic exposure into `renderer.toneMappingExposure`.
 *
 * Bloom: the threshold is in exposed units (it follows the exposure), so only what is really bright glows: the
 * sun and its glare, lamps, lit windows at night, the sun's glitter on water, gilding in the sun.
 *
 * Settings («Графика»): `post.enabled`, `post.bloom`, `post.aa`, `post.ao`, `post.grading`,
 * `post.autoExposure`. Read-only for others: `ctx.post` = `{ exposure, composer, enabled }` (or null).
 */
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, EdgeDetectionMode, BlendFunction } from 'postprocessing';
import { HalfFloatType, Vector2 } from 'three';
import { FinalEffect, SanitizeEffect, TONE_MODES } from './post/final.js';
import { clamp, smoothstep } from '../core/geo.js';

/** Bloom threshold in exposed scene units (a white wall in the noon sun is about 1.1). */
const BLOOM_THRESHOLD = 1.25;
const BLOOM_SMOOTHING = 0.45;
/** Brightest value let into the chain, in exposed units (white after tone mapping long before this). */
const MAX_EXPOSED = 16;
/** Bloom strength at the setting 1. */
const BLOOM_BASE = 0.42;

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
    default: false,
    presets: { low: false, medium: false, high: false, ultra: true },
    description: 'Мягкая тень в углах, под карнизами и у основания стен. Дорого.',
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
  /** @type {SanitizeEffect|null} */ sanitize: null,
  ao: null,
  /** Structure the composer was built for, to know when to rebuild. */
  built: '',
  /** Smoothed exposure. */
  exposure: 1,
  exposureInit: false,
  off: [],
  aoModule: null,
  aoLoading: false,
  failed: false,
  /** Public view, `ctx.post`. */
  api: null,
};

function structureKey(settings) {
  const bloom = settings.get('post.bloom') > 0.001 ? 'bloom' : '';
  return `${settings.get('post.aa')}|${settings.get('post.ao') && state.aoModule ? 'ao' : ''}|${bloom}`;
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
  state.sanitize = null;
  state.ao = null;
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
  const sanitize = new SanitizeEffect();
  composer.addPass(new EffectPass(camera, sanitize));

  if (settings.get('post.ao') && state.aoModule) {
    try {
      const size = renderer.getDrawingBufferSize(new Vector2());
      const ao = new state.aoModule.N8AOPostPass(scene, camera, size.x || 1, size.y || 1);
      const c = ao.configuration;
      // street scale: contact shade in window reveals, under cornices and along the foot of the walls
      c.aoRadius = 2.0;
      c.distanceFalloff = 1.0;
      c.intensity = 2.0;
      c.aoSamples = 12;
      c.denoiseSamples = 6;
      c.denoiseRadius = 10;
      c.halfRes = true;
      c.gammaCorrection = false;
      c.screenSpaceRadius = false;
      composer.addPass(ao);
      state.ao = ao;
    } catch (err) {
      console.warn('[post] ambient occlusion unavailable:', err && err.message);
      state.ao = null;
    }
  }

  // Without bloom its mip chain is not built at all.
  const bloom =
    settings.get('post.bloom') > 0.001
      ? new BloomEffect({
          blendFunction: BlendFunction.ADD,
          luminanceThreshold: BLOOM_THRESHOLD,
          luminanceSmoothing: BLOOM_SMOOTHING,
          mipmapBlur: true,
          intensity: BLOOM_BASE,
          radius: 0.72,
          levels: 7,
        })
      : null;
  const final = new FinalEffect();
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
  state.sanitize = sanitize;
  state.bloom = bloom;
  state.final = final;
  state.built = structureKey(settings);
}

/** Load the AO module on first use; a failure only disables AO. */
function ensureAo(ctx) {
  if (state.aoModule || state.aoLoading || !ctx.settings.get('post.ao')) return;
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

function apply(ctx) {
  const { engine, settings } = ctx;
  const on = !!settings.get('post.enabled') && !state.failed;
  if (!on) {
    if (engine.renderOverride === render) engine.setRenderOverride(null);
    disposeChain();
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
      return;
    }
  }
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

    if (settings.get('post.ao')) {
      try {
        state.aoModule = await import('n8ao');
      } catch (err) {
        console.warn('[post] n8ao failed to load:', err && err.message);
      }
    }
    for (const key of ['post.enabled', 'post.aa', 'post.ao', 'post.bloom']) {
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
    const target = (settings.get('render.exposure') || 1) * (auto > 0 ? auto : 1);
    if (!state.exposureInit || ctx.engine.shot || Math.abs(Math.log(target / state.exposure)) > 0.35) {
      state.exposure = target;
      state.exposureInit = true;
    } else {
      state.exposure += (target - state.exposure) * (1 - Math.exp(-dt / 0.8));
    }
    state.api.exposure = state.exposure;
    state.api.enabled = !!state.composer && ctx.engine.renderOverride === render;
    state.api.composer = state.composer;

    const final = state.final;
    if (!final) return;
    state.sanitize.uniforms.get('maxValue').value = MAX_EXPOSED / Math.max(state.exposure, 0.05);
    const u = final.uniforms;
    u.get('exposure').value = state.exposure;
    const tm = TONE_MODES[settings.get('render.toneMapping')];
    u.get('mode').value = tm !== undefined ? tm : TONE_MODES.neutral;
    const grading = settings.get('post.grading') ? 1 : 0;
    u.get('grade').value = grading;
    u.get('vignette').value = 0.11 * grading;
    // The black offset of the neutral curve eases off as the sky darkens (the night lives in the low values).
    u.get('toe').value = 0.04 - 0.025 * clamp(env.skyDark, 0, 1);
    // Night vision only once the sky is truly dark (not in the White Nights).
    u.get('night').value = grading * clamp(env.skyDark, 0, 1) * smoothstep(0.2, 0.9, env.night);

    const bloom = state.bloom;
    if (bloom) {
      bloom.intensity = BLOOM_BASE * settings.get('post.bloom');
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
