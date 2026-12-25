/**
 * System `phototex`: the grain of real materials, from photographs (docs/textures.md, scripts/pack-textures.py).
 *
 * ONE array texture holds all materials and is shared by every material of the city that wants it, so it costs each of
 * them one sampler. A photo never brings its own colour: it holds the ratio to its mean (mean 1), slopes and the
 * difference of the roughness. The surface keeps its colour from the data; near and far agree in the mean.
 *
 * Use in a shader extension (src/core/shader.js), nothing to wait for and nothing to switch:
 *
 * ```js
 * import { PHOTO, PHOTO_UNIFORMS } from '../render/phototex.js';
 * extendMaterial(m, {
 *   id: 'my-wall',
 *   uniforms: { ...PHOTO_UNIFORMS },
 *   fragmentHeader: '#include <vw_photo>',
 *   fragment: { color_fragment: `
 *     float k = vwPhotoNear(vVwWorldPos);                     // 0..1: 0 when off, not loaded yet or too far
 *     vec2 p = vec2(alongMetres, heightMetres);               // continuous over the surface, in metres
 *     VwPhoto ph = vwPhoto(${PHOTO.plaster}, p, dFdx(p), dFdy(p), vec2(1.0, 0.0), houseShift, k);
 *     diffuseColor.rgb *= ph.col;                             // mean 1, already faded
 *     // roughness += ph.rough;  tilt of the normal: ph.tilt.x along p.x, ph.tilt.y along p.y
 *   ` },
 * });
 * ```
 *
 * GLSL (chunk `vw_photo`):
 * - `float vwPhotoNear(vec3 worldPos)` strength at a place;
 * - `VwPhoto vwPhoto(int layer, vec2 p, vec2 dx, vec2 dy, vec2 dir, vec2 shift, float k)`: one sample. `dx`, `dy` =
 *   `dFdx(p)`, `dFdy(p)` taken before any jump of `shift` or `dir` (so a shift per stone leaves no seam); `dir` a unit
 *   vector: the direction in `p` along which the photo lies; `shift` any numbers, a hash per stone or house;
 * - `VwPhoto vwPhotoSpread(int layer, vec2 p, vec2 dx, vec2 dy, float k)`: for wide surfaces without joints: patches of
 *   two samples of other scale and turn, no repeat to be seen;
 * - `struct VwPhoto { vec3 col; float lum; vec2 tilt; float rough; }`, neutral (1, 1, 0, 0) when `k` is 0.
 * With `k == 0` nothing is sampled: leave out the procedural grain by `1.0 - k`, not by a define.
 *
 * Loading starts when the first surroundings stand (`tiles:ready`), one material at a time in a worker, each uploaded
 * by itself; then the strength grows over a second or two. A file that fails leaves everything as it was without.
 */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2 } from 'three';
import { defineChunk } from '../core/shader.js';

/** The materials in layer order: name -> metres a side. The same as in public/data/textures/index.json. */
export const PHOTO_METRES = Object.freeze({
  asphalt: 1.25,
  asphaltFine: 1.85,
  graniteGrey: 0.7,
  graniteRed: 0.54,
  limestone: 0.7,
  plaster: 1.2,
  plasterRough: 1.0,
  brick: 2.2,
});

/** Layer number by name, to be written into GLSL. @type {Readonly<Record<keyof typeof PHOTO_METRES, number>>} */
export const PHOTO = Object.freeze(Object.fromEntries(Object.keys(PHOTO_METRES).map((n, i) => [n, i])));

const NAMES = Object.keys(PHOTO_METRES);
const N = NAMES.length;
/** Layers of the array: a colour layer each, a relief layer for every two. */
export const PHOTO_DEPTH = N + Math.ceil(N / 2);

/** What the settings mean: pixels a side, metres to where it has faded out, anisotropy. */
export const LEVELS = Object.freeze({
  off: null,
  normal: { size: 512, reach: 16, aniso: 4 },
  detailed: { size: 1024, reach: 26, aniso: 8 },
});
const FADE_SECONDS = 1.5;

function neutral() {
  const t = new DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}
const NEUTRAL = neutral();

/** The uniforms of the chunk `vw_photo`, shared by reference by all materials. `uPhotoK`: x strength 0..1, y reach in m. */
export const PHOTO_UNIFORMS = Object.freeze({
  uPhotoMap: { value: NEUTRAL },
  uPhotoK: { value: new Vector2(0, 26) },
});

defineChunk('vw_photo', /* glsl */ `
#include <vw_noise>
uniform highp sampler2DArray uPhotoMap;
uniform vec2 uPhotoK;
const float VW_PHOTO_PER_METRE[${N}] = float[${N}](${NAMES.map((n) => (1 / PHOTO_METRES[n]).toFixed(5)).join(', ')});
struct VwPhoto { vec3 col; float lum; vec2 tilt; float rough; };
float vwPhotoNear(vec3 p) {
  return uPhotoK.x > 0.0 ? uPhotoK.x * (1.0 - smoothstep(0.55 * uPhotoK.y, uPhotoK.y, distance(cameraPosition, p))) : 0.0;
}
VwPhoto vwPhoto(int layer, vec2 p, vec2 dx, vec2 dy, vec2 dir, vec2 shift, float k) {
  if (!(k > 0.0)) return VwPhoto(vec3(1.0), 1.0, vec2(0.0), 0.0);
  float s = VW_PHOTO_PER_METRE[layer];
  vec2 acr = vec2(-dir.y, dir.x);
  vec2 q = vec2(dot(p, dir), dot(p, acr)) * s + shift;
  vec2 gx = vec2(dot(dx, dir), dot(dx, acr)) * s;
  vec2 gy = vec2(dot(dy, dir), dot(dy, acr)) * s;
  vec4 c = textureGrad(uPhotoMap, vec3(q, float(layer)), gx, gy);
  vec4 r = textureGrad(uPhotoMap, vec3(q, float(${N} + layer / 2)), gx, gy);
  vec2 t = ((layer & 1) == 0 ? r.xy : r.zw) * 2.0 - 1.0039;
  vec3 col = mix(vec3(1.0), c.rgb * 1.9922, k);
  return VwPhoto(col, dot(col, vec3(0.2126, 0.7152, 0.0722)), (dir * t.x + acr * t.y) * k, (c.a - 0.502) * k);
}
VwPhoto vwPhotoSpread(int layer, vec2 p, vec2 dx, vec2 dy, float k) {
  if (!(k > 0.0)) return VwPhoto(vec3(1.0), 1.0, vec2(0.0), 0.0);
  float w = smoothstep(0.44, 0.56, vwNoise2(p * 0.55 + 3.0) * 0.7 + vwNoise2(p * 1.9) * 0.3);
  if (w <= 0.0) return vwPhoto(layer, p, dx, dy, vec2(1.0, 0.0), vec2(0.0), k);
  VwPhoto b = vwPhoto(layer, p * 0.87, dx * 0.87, dy * 0.87, vec2(0.7986, 0.6018), vec2(0.37, 0.61), k);
  if (w >= 1.0) return b;
  VwPhoto a = vwPhoto(layer, p, dx, dy, vec2(1.0, 0.0), vec2(0.0), k);
  return VwPhoto(mix(a.col, b.col, w), mix(a.lum, b.lum, w), mix(a.tilt, b.tilt, w), mix(a.rough, b.rough, w));
}
`);

/** Write a decoded material into the bytes of the array. @returns {number[]} the layers that changed */
export function putMaterial(data, size, i, m) {
  const px = size * size;
  data.set(m.color, i * px * 4);
  const layer = N + (i >> 1);
  const first = layer * px * 4 + (i & 1) * 2;
  for (let k = 0; k < px; k++) {
    data[first + 4 * k] = m.relief[2 * k];
    data[first + 4 * k + 1] = m.relief[2 * k + 1];
  }
  return [i, layer];
}

export default {
  id: 'phototex',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    ctx.settings.define({
      key: 'phototex.level',
      label: 'Фототекстуры',
      description: 'Зерно настоящего асфальта, гранита, штукатурки и камня вблизи. «Подробные» занимают около 65 МБ видеопамяти, «обычные» — 17 МБ',
      category: 'Графика',
      type: 'select',
      options: [
        { value: 'off', label: 'нет' },
        { value: 'normal', label: 'обычные' },
        { value: 'detailed', label: 'подробные' },
      ],
      default: 'detailed',
      presets: { low: 'off', medium: 'normal', high: 'detailed', ultra: 'detailed' },
    });
    this._ctx = ctx;
    this._started = false;
    // The ground of a batch binds 17 textures: 15 of the fragment shader and 2 of the vertex shader, each within its limit of
    // 16. three.js counts them together against the fragment limit and would print a warning per draw and frame.
    const gl = ctx.renderer && ctx.renderer.getContext && ctx.renderer.getContext();
    const units = gl && gl.getParameter && gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    if (units > 16 && ctx.renderer.capabilities) ctx.renderer.capabilities.maxTextures = units;
    this._run = 0;
    this._texture = null;
    this._target = 0;
    const begin = () => this._load(ctx.settings.get('phototex.level'));
    this._subs = [
      ctx.events.on('settings:changed', (e) => {
        if (e.key === 'phototex.level' && this._started) begin();
      }),
    ];
    const start = () => {
      if (this._started) return;
      this._started = true;
      begin();
    };
    // without the tiles nothing would ever call: the first frame is enough then
    const tiles = ctx.world && ctx.world.tiles;
    this._subs.push(ctx.events.on('tiles:ready', start));
    this._subs.push(ctx.events.on('engine:ready', () => { if (!(tiles || (ctx.world && ctx.world.tiles))) start(); }));
    // a lost context takes the pictures with it, and their bytes are not kept
    this._lost = () => { this._clear(); };
    this._canvas = ctx.renderer && ctx.renderer.domElement;
    if (this._canvas && this._canvas.addEventListener) {
      this._canvas.addEventListener('webglcontextlost', this._lost);
      this._canvas.addEventListener('webglcontextrestored', begin);
      this._begin = begin;
    }
  },

  /** Back to the neutral picture. */
  _clear() {
    this._run++;
    this._target = 0;
    PHOTO_UNIFORMS.uPhotoK.value.x = 0;
    PHOTO_UNIFORMS.uPhotoMap.value = NEUTRAL;
    if (this._texture) this._texture.dispose();
    this._texture = null;
  },

  /** @param {string} name a key of `LEVELS` */
  _load(name) {
    this._clear();
    const level = LEVELS[name];
    if (!level) return;
    const run = this._run;
    const ctx = this._ctx;
    const shot = !!(ctx.engine && ctx.engine.shot);
    const work = this._fill(level, run).then(
      (ok) => {
        if (!ok) return;
        PHOTO_UNIFORMS.uPhotoK.value.y = level.reach;
        this._target = 1;
        if (shot) PHOTO_UNIFORMS.uPhotoK.value.x = 1;
      },
      (err) => {
        if (run !== this._run) return;
        console.warn(`[phototex] photo textures are left out: ${(err && err.message) || err}`);
        this._clear();
      },
    );
    // a screenshot waits for the pictures; a player never does
    if (shot && ctx.engine.busy) ctx.engine.busy.track(work, 'phototex');
  },

  async _fill(level, run) {
    const { size } = level;
    const ctx = this._ctx;
    const base = `${ctx.city.baseUrl}textures/`;
    const data = new Uint8Array(size * size * 4 * PHOTO_DEPTH);
    const t = new DataArrayTexture(data, size, size, PHOTO_DEPTH);
    t.name = 'photo textures';
    t.format = RGBAFormat;
    t.type = UnsignedByteType;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    const caps = ctx.renderer.capabilities;
    t.anisotropy = Math.min(level.aniso, caps ? caps.getMaxAnisotropy() : 1);
    this._texture = t;
    for (let i = 0; i < N; i++) {
      const m = await ctx.workers.call('phototex.load', { base, name: NAMES[i], size }, { priority: -1e6, timeout: 120000 });
      if (run !== this._run) return false;
      for (const layer of putMaterial(data, size, i, m)) t.addLayerUpdate(layer);
      t.needsUpdate = true;
      ctx.renderer.initTexture(t); // goes up now, these two layers only
    }
    t.image.data = null; // on the card now
    PHOTO_UNIFORMS.uPhotoMap.value = t;
    return true;
  },

  update(dt) {
    const k = PHOTO_UNIFORMS.uPhotoK.value;
    if (k.x < this._target) k.x = Math.min(this._target, k.x + dt / FADE_SECONDS);
  },

  dispose() {
    for (const off of this._subs || []) off();
    if (this._canvas && this._begin) {
      this._canvas.removeEventListener('webglcontextlost', this._lost);
      this._canvas.removeEventListener('webglcontextrestored', this._begin);
    }
    this._clear();
  },
};
