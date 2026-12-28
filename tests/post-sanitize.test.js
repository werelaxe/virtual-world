/**
 * The black-rectangle guard of the post chain (src/render/post.js, src/render/post/final.js).
 *
 * One NaN or infinite pixel in what the bloom reads is spread by its mip chain over a quarter of the screen. The
 * chain must therefore (1) feed the bloom only the output of a sanitize pass, for every combination of settings;
 * (2) sanitize with a test that fast-math GPU compilers cannot fold away (the bits, not isnan/isinf), and with a
 * blend that does not mix the raw input back in (postprocessing's default `mix(input, output, 1)` is NaN for a
 * NaN input); (3) add the bloom map cleaned per pixel. No WebGL here: postprocessing's composer and SMAA (which
 * need a GL context or images) are replaced by stand-ins that record the passes; the effects are the real ones.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ShaderChunk } from 'three';

vi.mock('postprocessing', async (importOriginal) => {
  const real = await importOriginal();
  class EffectComposer {
    constructor(renderer, opts) {
      this.renderer = renderer;
      this.opts = opts;
      this.passes = [];
    }
    addPass(p) {
      this.passes.push(p);
    }
    setSize() {}
    render() {}
    dispose() {}
  }
  class SMAAEffect extends real.Effect {
    constructor() {
      super('SMAAEffect', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = inputColor; }');
    }
  }
  return { ...real, EffectComposer, SMAAEffect };
});

vi.mock('n8ao', () => ({
  N8AOPostPass: class N8AOPostPass {
    constructor() {
      this.name = 'N8AOPostPass';
      this.configuration = {};
    }
  },
}));

const { BlendFunction, BloomEffect, EffectPass, RenderPass } = await import('postprocessing');
const { SanitizeEffect, FinalEffect, CLEAN_GLSL } = await import('../src/render/post/final.js');
const post = (await import('../src/render/post.js')).default;
const { Settings } = await import('../src/core/settings.js');
const { Events } = await import('../src/core/events.js');
const { applyShaderPatches } = await import('../src/render/sky/patches.js');
const { defineSkyChunks } = await import('../src/render/sky/dome.js');

/* ------------------------------------------------------------------------------------- the GLSL itself */

/** JS mirror of `vwClean1` in CLEAN_GLSL, bit for bit (float32 in, float32 out). */
function clean1(x, hi) {
  const f = new Float32Array([x]);
  const b = new Uint32Array(f.buffer)[0];
  if ((b & 0x7f800000) >>> 0 === 0x7f800000) return b === 0x7f800000 ? hi : 0;
  return Math.max(f[0], 0);
}

describe('sanitize GLSL', () => {
  it('tests the exponent bits, not only isnan()/isinf() (fast math folds those to false)', () => {
    expect(CLEAN_GLSL).toMatch(/floatBitsToUint\(\s*x\s*\)/);
    expect(CLEAN_GLSL).toMatch(/\(\s*b\s*&\s*0x7f800000u\s*\)\s*==\s*0x7f800000u/);
    // +inf is exactly the bit pattern 0x7f800000: it becomes the cap, everything else bad becomes 0
    expect(CLEAN_GLSL).toMatch(/b\s*==\s*0x7f800000u\s*\?\s*hi\s*:\s*0\.0/);
  });

  it('maps NaN (any payload), -inf to 0, +inf to the cap, negatives to 0, keeps finite values', () => {
    const nanBits = [0x7fc00000, 0x7f800001, 0xffc00000, 0x7fffffff];
    for (const bits of nanBits) {
      const v = new Float32Array(new Uint32Array([bits]).buffer)[0];
      expect(Number.isNaN(v)).toBe(true);
      expect(clean1(v, 16)).toBe(0);
    }
    expect(clean1(Infinity, 16)).toBe(16);
    expect(clean1(-Infinity, 16)).toBe(0);
    expect(clean1(-3, 16)).toBe(0);
    expect(clean1(-0, 16)).toBe(0);
    expect(clean1(1e-40, 16)).toBeCloseTo(1e-40); // a denormal is finite
    expect(clean1(65504, 16)).toBe(65504); // the sanitize pass caps it afterwards, keeping the hue
    expect(clean1(0.25, 16)).toBe(0.25);
  });

  it('both effects replace their input instead of mixing it back in', () => {
    const s = new SanitizeEffect();
    expect(s.blendMode.blendFunction).toBe(BlendFunction.SRC);
    expect(s.getFragmentShader()).toContain('vwClean( inputColor.rgb, maxValue )');
    expect(s.getFragmentShader()).not.toMatch(/any\(\s*isnan/);
    for (const f of [new FinalEffect(), new FinalEffect({ bloom: new BloomEffect({ mipmapBlur: true }) })]) {
      expect(f.blendMode.blendFunction).toBe(BlendFunction.SRC);
      expect(f.getFragmentShader()).toContain('vec3 c = vwClean( inputColor.rgb');
    }
  });

  it('the final effect adds the bloom map cleaned per pixel', () => {
    const bloom = new BloomEffect({ mipmapBlur: true });
    const f = new FinalEffect({ bloom });
    expect(f.uniforms.get('bloomMap').value).toBe(bloom.texture);
    expect(f.getFragmentShader()).toMatch(/c \+= vwClean\( texture2D\( bloomMap, uv \)\.rgb, [\d.]+ \) \* bloomIntensity;/);
    expect(new FinalEffect().getFragmentShader()).not.toContain('bloomMap');
  });
});

/* --------------------------------------------------------------------- the chain, for every setting */

function fakeCtx(preset) {
  const events = new Events();
  const settings = new Settings({ events, persist: false, preset });
  const engine = {
    shot: false,
    renderOverride: null,
    setRenderOverride(fn) {
      this.renderOverride = fn;
    },
  };
  const renderer = { getDrawingBufferSize: (v) => v.set(1280, 720) };
  const env = { exposure: 1, skyDark: 0, night: 0 };
  return { events, settings, engine, renderer, env, scene: {}, camera: {} };
}

const isSanitizePass = (p) => p instanceof EffectPass && p.effects.length === 1 && p.effects[0] instanceof SanitizeEffect;

describe('post chain: the bloom always reads a sanitized frame', () => {
  let ctx = null;
  afterEach(() => {
    post.dispose();
    ctx = null;
  });
  beforeEach(() => {
    ctx = null;
  });

  const cases = [];
  for (const preset of ['low', 'medium', 'high', 'ultra']) {
    for (const ao of [false, true]) {
      for (const bloom of [0, 1]) {
        for (const aa of ['none', 'smaa', 'msaa', 'msaa+smaa']) cases.push({ preset, ao, bloom, aa });
      }
    }
  }

  it('keeps the AO module out of the first load: no pass before the first frame, the pass after it', async () => {
    ctx = fakeCtx('high');
    await post.init(ctx);
    expect(ctx.settings.get('post.ao')).toBe(true);
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 0));
      post.update(1 / 60, ctx);
    }
    expect(ctx.post.composer).toBeTruthy();
    expect(ctx.post.composer.passes.some((p) => p.name === 'N8AOPostPass')).toBe(false);
    expect(ctx.post.ao).toBe(0);
    ctx.events.emit('engine:ready', {});
    for (let i = 0; i < 200 && !ctx.post.composer.passes.some((p) => p.name === 'N8AOPostPass'); i++) {
      await new Promise((r) => setTimeout(r, 5));
      post.update(1 / 60, ctx);
    }
    const passes = ctx.post.composer.passes;
    const at = passes.findIndex((p) => p.name === 'N8AOPostPass');
    expect(at).toBeGreaterThan(1);
    expect(isSanitizePass(passes[at + 1])).toBe(true);
    // half the frame size, 8 depth samples and 4 for the denoise on «высокое»; transparent things are not drawn again
    const c = passes[at].configuration;
    expect(c.halfRes).toBe(true);
    expect(c.aoSamples).toBe(8);
    expect(c.denoiseSamples).toBe(4);
    expect(c.transparencyAware).toBe(false);
  });

  it.each(['low', 'medium'])('preset %s has no occlusion pass', async (preset) => {
    ctx = fakeCtx(preset);
    ctx.renderer.getContext = () => null; // the low preset has no post chain and asks the canvas for its samples
    await post.init(ctx);
    expect(ctx.settings.get('post.ao')).toBe(false);
  });

  it.each(cases)('preset $preset, ao $ao, bloom $bloom, aa $aa', async ({ preset, ao, bloom, aa }) => {
    ctx = fakeCtx(preset);
    // post.enabled is off on the low preset: switch it on so that its other values are exercised too
    ctx.settings.set('post.enabled', true, { persist: false });
    await post.init(ctx); // defines the settings with the preset values
    ctx.events.emit('engine:ready', {}); // the AO module is not asked for before the first frame of the game
    ctx.settings.set('post.ao', ao, { persist: false });
    ctx.settings.set('post.bloom', bloom, { persist: false });
    ctx.settings.set('post.aa', aa, { persist: false });
    // the AO module loads asynchronously on first use; let it arrive, then the chain is rebuilt
    for (let i = 0; i < 20 && !(ctx.post.composer && (!ao || ctx.post.composer.passes.some((p) => p.name === 'N8AOPostPass'))); i++) {
      await new Promise((r) => setTimeout(r, 0));
      post.update(1 / 60, ctx);
    }
    post.update(1 / 60, ctx);
    const composer = ctx.post.composer;
    expect(composer).toBeTruthy();
    const passes = composer.passes;
    expect(passes[0]).toBeInstanceOf(RenderPass);
    expect(isSanitizePass(passes[1])).toBe(true);
    const aoAt = passes.findIndex((p) => p.name === 'N8AOPostPass');
    expect(aoAt >= 0).toBe(ao);
    if (aoAt >= 0) expect(isSanitizePass(passes[aoAt + 1])).toBe(true);
    const mainAt = passes.findIndex((p) => p instanceof EffectPass && p.effects.some((e) => e instanceof FinalEffect));
    expect(mainAt).toBeGreaterThan(1);
    // whatever the main pass reads (the bloom reads it directly) comes out of a sanitize pass
    expect(isSanitizePass(passes[mainAt - 1])).toBe(true);
    const main = passes[mainAt];
    const b = main.effects.find((e) => e instanceof BloomEffect);
    expect(!!b).toBe(bloom > 0);
    const final = main.effects.find((e) => e instanceof FinalEffect);
    if (b) {
      // not blended by itself: the final effect adds its map, cleaned
      expect(b.blendMode.blendFunction).toBe(BlendFunction.DST);
      expect(final.uniforms.get('bloomMap').value).toBe(b.texture);
      expect(final.uniforms.get('bloomIntensity').value).toBeGreaterThan(0);
    }
    expect(composer.opts.multisampling).toBe(aa === 'msaa' || aa === 'msaa+smaa' ? 4 : 0);
    // every sanitize pass gets its cap
    for (const p of passes.filter(isSanitizePass)) expect(p.effects[0].uniforms.get('maxValue').value).toBeCloseTo(16);
  });

  it('a NaN exposure never reaches the uniforms', async () => {
    ctx = fakeCtx('high');
    await post.init(ctx);
    ctx.env.exposure = NaN;
    post.update(1 / 60, ctx);
    ctx.env.skyDark = NaN;
    ctx.env.night = Infinity;
    post.update(1 / 60, ctx);
    const main = ctx.post.composer.passes.find((p) => p instanceof EffectPass && p.effects.some((e) => e instanceof FinalEffect));
    const u = main.effects.find((e) => e instanceof FinalEffect).uniforms;
    for (const k of ['exposure', 'toe', 'night', 'bloomIntensity']) expect(Number.isFinite(u.get(k).value)).toBe(true);
    for (const p of ctx.post.composer.passes.filter(isSanitizePass)) expect(Number.isFinite(p.effects[0].uniforms.get('maxValue').value)).toBe(true);
  });
});

/* ------------------------------------------------------------- the cause: pow() of a hair under zero */

describe('sky and fog azimuth term', () => {
  it('the rounded dot of two unit vectors can go under -1, so az = dot * 0.5 + 0.5 can be negative', () => {
    // float32, as in the shader: the sun due south (13:00 in June), rays round the opposite azimuth
    const f = Math.fround;
    const sx = f(Math.sin(Math.PI)), sz = f(-Math.cos(Math.PI));
    let negative = 0;
    for (let i = -2000; i <= 2000; i++) {
      const a = 2 * Math.PI + i * 1e-7;
      const rx = f(f(Math.sin(a) * 57) + f(1e-4));
      const rz = f(f(-Math.cos(a) * 57) + f(1e-4));
      // a GPU's inversesqrt is allowed an error of a few ulp: one ulp high here
      const inv = f(f(1 / Math.sqrt(f(f(rx * rx) + f(rz * rz)))) * (1 + 2 ** -23));
      const az = f(f(f(f(f(rx * inv) * sx) + f(f(rz * inv) * sz)) * 0.5) + 0.5);
      if (az < 0) negative++;
    }
    expect(negative).toBeGreaterThan(0);
  });

  it('every az fed to pow() in the sky and fog chunks is clamped', () => {
    applyShaderPatches();
    defineSkyChunks();
    const sources = [ShaderChunk.fog_pars_fragment, ShaderChunk.vw_sky];
    for (const src of sources) {
      const lines = src.split('\n').filter((l) => /float az = /.test(l));
      expect(lines.length).toBeGreaterThan(0);
      for (const l of lines) expect(l).toMatch(/float az = clamp\(/);
    }
  });
});
