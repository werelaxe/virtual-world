/**
 * Shader extension helper for three.js lit materials.
 *
 * Lit surfaces keep using MeshStandardMaterial / MeshLambertMaterial so that lights, shadows, fog and tone
 * mapping keep working; custom shading is *injected* around the `#include <chunk>` lines of the built-in
 * shaders. Several independent extensions can stack on one material (facade detail + wetness + snow), and
 * program caching stays correct: materials with the same stack share one program, different stacks never
 * collide.
 *
 * ```js
 * extendMaterial(material, {
 *   id: 'wet',                                       // unique name of this extension
 *   uniforms: { uWetness: ctx.env.uniforms.uWetness }, // shared by reference
 *   defines: { USE_WET: 1 },
 *   vertexHeader: 'varying vec3 vWetPos;',           // declarations, inserted before main()
 *   vertex: { worldpos_vertex: 'vWetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;' },
 *   fragmentHeader: 'uniform float uWetness; varying vec3 vWetPos;\n#include <vw_noise>',
 *   fragment: {
 *     color_fragment: 'diffuseColor.rgb *= mix(1.0, 0.6, uWetness);',      // string = insert AFTER the chunk
 *     roughnessmap_fragment: { after: 'roughnessFactor *= 1.0 - 0.7 * uWetness;' },
 *     // { before: '...' } inserts before the chunk, { replace: '...' } replaces it
 *   },
 * });
 * ```
 *
 * Useful injection points (see node_modules/three/src/renderers/shaders/ShaderLib/*.glsl.js):
 * vertex: `beginnormal_vertex` (objectNormal), `begin_vertex` (transformed), `project_vertex` (mvPosition),
 * `worldpos_vertex` (worldPosition; only declared when shadows/env maps need it), `fog_vertex` (last);
 * fragment: `map_fragment`, `color_fragment` (diffuseColor), `roughnessmap_fragment` (roughnessFactor),
 * `metalnessmap_fragment`, `normal_fragment_maps` (normal), `emissivemap_fragment` (totalEmissiveRadiance),
 * `lights_fragment_begin`, `aomap_fragment`, `opaque_fragment` (outgoingLight -> gl_FragColor),
 * `fog_fragment`, `dithering_fragment` (last).
 *
 * Rules: prefix your GLSL names (`uFacade...`, `vFacade...`) because extensions share one shader. Identical
 * `uniform` / `varying` / `attribute` declaration lines repeated by several extensions are merged. Put shared
 * functions in a chunk (`defineChunk`) and `#include` it; chunks are include-guarded.
 * A vertex extension that moves vertices must also be applied to the mesh's `customDepthMaterial`
 * (a MeshDepthMaterial with `depthPacking: RGBADepthPacking`), otherwise its shadow does not move.
 * `material.clone()` does not carry extensions: use `cloneExtended`.
 */
import { ShaderChunk } from 'three';
import { hashString } from './rng.js';

/**
 * @typedef {string | {before?: string, after?: string, replace?: string}} Injection
 */

/**
 * @typedef {Object} MaterialExtension
 * @property {string} id unique name; extending a material again with the same id replaces that extension
 * @property {Object<string, {value: any}>} [uniforms] uniform objects, kept by reference
 * @property {Object<string, string|number|boolean>} [defines] merged into `material.defines`
 * @property {string} [vertexHeader] GLSL declarations inserted before `void main()` of the vertex shader
 * @property {string} [fragmentHeader] same for the fragment shader
 * @property {Object<string, Injection>} [vertex] chunk name -> code around `#include <chunk>`
 * @property {Object<string, Injection>} [fragment]
 */

/** @type {WeakMap<object, {exts: MaterialExtension[], hashes: string[], key: string, base: Function|null, baseKey: Function|null}>} */
const STATE = new WeakMap();
const warned = new Set();
/** What a hilly city does to every compiled shader (src/world/relief/shader.js), or null. */
let shared = null;

/**
 * A last word on every shader, called with it after its extensions: the uniforms that patched three.js chunks read. Built-in
 * materials without extensions have their own way to them; a material with extensions hides the prototype's `onBeforeCompile`.
 * @param {((shader: {uniforms: Object, vertexShader: string, fragmentShader: string}) => void)|null} fn
 */
export function setSharedPatch(fn) {
  shared = fn;
}

function warnOnce(msg) {
  if (warned.has(msg)) return;
  warned.add(msg);
  console.warn(msg);
}

function extHash(ext) {
  const parts = [ext.vertexHeader || '', ext.fragmentHeader || '', JSON.stringify(ext.vertex || {}), JSON.stringify(ext.fragment || {})];
  parts.push(JSON.stringify(ext.defines || {}), Object.keys(ext.uniforms || {}).join(','));
  return hashString(parts.join('\n;;\n')).toString(36);
}

/**
 * Stack a shader extension on a lit material (Standard, Physical, Lambert, Phong, Basic, Depth, ...).
 * Can be called before or after the material was first rendered; the program is rebuilt when needed.
 * A hand-written `material.onBeforeCompile` that existed before the first call keeps working (it runs first).
 * @template {import('three').Material} T
 * @param {T} material
 * @param {MaterialExtension} ext
 * @returns {T} the same material
 */
export function extendMaterial(material, ext) {
  if (!ext || typeof ext.id !== 'string' || !ext.id) throw new Error('extendMaterial: extension needs an id');
  let st = STATE.get(material);
  if (!st) {
    const own = Object.prototype.hasOwnProperty;
    st = {
      exts: [],
      hashes: [],
      key: '',
      base: own.call(material, 'onBeforeCompile') ? material.onBeforeCompile : null,
      baseKey: own.call(material, 'customProgramCacheKey') ? material.customProgramCacheKey : null,
    };
    STATE.set(material, st);
    const state = st;
    material.onBeforeCompile = function (shader, renderer) {
      if (state.base) state.base.call(this, shader, renderer);
      applyExtensions(shader, state.exts);
    };
    material.customProgramCacheKey = function () {
      const base = state.baseKey ? state.baseKey.call(this) : state.base ? state.base.toString() : '';
      return base + '|vw:' + state.key;
    };
  }
  const k = st.exts.findIndex((e) => e.id === ext.id);
  if (k >= 0) {
    st.exts[k] = ext;
    st.hashes[k] = extHash(ext);
  } else {
    st.exts.push(ext);
    st.hashes.push(extHash(ext));
  }
  st.key = st.exts.map((e, i) => e.id + ':' + st.hashes[i]).join(',');
  if (ext.defines) {
    if (!material.defines) material.defines = {};
    Object.assign(material.defines, ext.defines);
  }
  material.needsUpdate = true;
  return material;
}

/**
 * Extensions stacked on a material, in application order.
 * @param {import('three').Material} material
 * @returns {MaterialExtension[]}
 */
export function getExtensions(material) {
  const st = STATE.get(material);
  return st ? st.exts.slice() : [];
}

/**
 * Clone a material together with its extensions. Uniform objects of the extensions are shared with the
 * original (same values); to give the clone its own values, call `extendMaterial(clone, { ...ext, uniforms })`
 * with the same id and code afterwards: both materials still share one compiled program.
 * @template {import('three').Material} T
 * @param {T} material
 * @returns {T}
 */
export function cloneExtended(material) {
  const copy = material.clone();
  const st = STATE.get(material);
  if (st) {
    if (st.base) copy.onBeforeCompile = st.base;
    if (st.baseKey) copy.customProgramCacheKey = st.baseKey;
    for (const ext of st.exts) extendMaterial(copy, ext);
  }
  return copy;
}

/**
 * Register a reusable GLSL chunk under `#include <name>`. The code is wrapped in an include guard, so several
 * extensions (or a header and a raw ShaderMaterial) can include it without redefinition errors.
 * Works in every three.js material, including ShaderMaterial.
 * @param {string} name chunk name, use the `vw_` prefix
 * @param {string} glsl
 */
export function defineChunk(name, glsl) {
  const guard = 'VW_CHUNK_' + name.replace(/\W/g, '_').toUpperCase();
  ShaderChunk[name] = `#ifndef ${guard}\n#define ${guard}\n${glsl}\n#endif\n`;
}

/* ------------------------------------------------------------------------------------------- private */

const DECL = /^\s*(uniform|varying|attribute|in|out|flat\s+varying|flat\s+in|flat\s+out)\s+[^;{}()]+;\s*$/;

/** Join the headers of all extensions, dropping repeated identical declaration lines. */
function joinHeaders(exts, field) {
  const seen = new Set();
  const out = [];
  for (const ext of exts) {
    const src = ext[field];
    if (!src) continue;
    out.push(`// --- ${ext.id}`);
    for (const line of src.split('\n')) {
      if (DECL.test(line)) {
        const norm = line.replace(/\s+/g, ' ').trim();
        if (seen.has(norm)) continue;
        seen.add(norm);
      }
      out.push(line);
    }
  }
  return out.join('\n');
}

function inject(source, exts, field, headerField, stage) {
  const header = joinHeaders(exts, headerField);
  if (header) {
    const k = source.indexOf('void main()');
    source = k >= 0 ? source.slice(0, k) + header + '\n' + source.slice(k) : header + '\n' + source;
  }
  /** @type {Map<string, {before: string[], after: string[], replace: string|null, by: string}>} */
  const byChunk = new Map();
  for (const ext of exts) {
    const map = ext[field];
    if (!map) continue;
    for (const chunk of Object.keys(map)) {
      let inj = map[chunk];
      if (typeof inj === 'string') inj = { after: inj };
      if (!byChunk.has(chunk)) byChunk.set(chunk, { before: [], after: [], replace: null, by: '' });
      const slot = byChunk.get(chunk);
      if (inj.before) slot.before.push(`// ${ext.id}\n${inj.before}`);
      if (inj.after) slot.after.push(`// ${ext.id}\n${inj.after}`);
      if (inj.replace !== undefined && inj.replace !== null) {
        if (slot.replace !== null) {
          warnOnce(`[shader] extensions "${slot.by}" and "${ext.id}" both replace <${chunk}>; "${ext.id}" wins`);
        }
        slot.replace = `// ${ext.id}\n${inj.replace}`;
        slot.by = ext.id;
      }
    }
  }
  for (const [chunk, slot] of byChunk) {
    const token = `#include <${chunk}>`;
    if (!source.includes(token)) {
      warnOnce(`[shader] ${stage} shader has no ${token} (extension injection skipped)`);
      continue;
    }
    const mid = slot.replace !== null ? slot.replace : token;
    const text = [...slot.before, mid, ...slot.after].join('\n');
    // A function replacer: GLSL may contain "$", which a replacement string would interpret.
    source = source.replace(token, () => text);
  }
  return source;
}

function applyExtensions(shader, exts) {
  for (const ext of exts) {
    if (ext.uniforms) {
      for (const name of Object.keys(ext.uniforms)) shader.uniforms[name] = ext.uniforms[name];
    }
  }
  shader.vertexShader = inject(shader.vertexShader, exts, 'vertex', 'vertexHeader', 'vertex');
  shader.fragmentShader = inject(shader.fragmentShader, exts, 'fragment', 'fragmentHeader', 'fragment');
  if (shared) shared(shader);
}

/* ---------------------------------------------------------------------------------- shared extensions */

/**
 * Ready-made extension that gives the fragment shader the world-space position and normal:
 * `varying vec3 vVwWorldPos;` and `varying vec3 vVwWorldNormal;` (declare them in your own fragmentHeader
 * too; repeated declarations are merged). Handles instancing and batching. Stack it before your own:
 *
 * ```js
 * extendMaterial(material, worldPosExt);
 * extendMaterial(material, { id: 'facade', fragmentHeader: 'varying vec3 vVwWorldPos;', fragment: {...} });
 * ```
 * For lit materials (it hooks `defaultnormal_vertex` and `project_vertex`).
 * @type {MaterialExtension}
 */
export const worldPosExt = Object.freeze({
  id: 'vw-worldpos',
  vertexHeader: 'varying vec3 vVwWorldPos;\nvarying vec3 vVwWorldNormal;',
  vertex: {
    defaultnormal_vertex: 'vVwWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);',
    project_vertex: /* glsl */ `
      vec4 vwWorldPos = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        vwWorldPos = batchingMatrix * vwWorldPos;
      #endif
      #ifdef USE_INSTANCING
        vwWorldPos = instanceMatrix * vwWorldPos;
      #endif
      vVwWorldPos = (modelMatrix * vwWorldPos).xyz;`,
  },
  fragmentHeader: 'varying vec3 vVwWorldPos;\nvarying vec3 vVwWorldNormal;',
});

/* --------------------------------------------------------------------------------------- shared chunks */

/**
 * `#include <vw_relief>`: `float vwLift(vec2 xz)`, what a hilly city adds to y at a world point, for hand-written vertex shaders. This
 * is the flat city's; `src/world/relief/shader.js` puts the real one in its place (and explains the names).
 */
defineChunk('vw_relief', 'float vwRelief(vec2 xz) { return 0.0; }\nfloat vwLift(vec2 xz) { return 0.0; }\nvec2 vwReliefGrad(vec2 xz) { return vec2(0.0); }\n#define VW_ABS_Y(y, xz) (y)');

/**
 * `#include <vw_noise>`: cheap hashes and value noise for procedural detail.
 * float vwHash12(vec2), float vwHash13(vec3), vec2 vwHash22(vec2), float vwNoise2(vec2), float vwNoise3(vec3),
 * float vwFbm2(vec2) (4 octaves), float vwFbm3(vec3) (4 octaves). All return values in [0, 1].
 */
defineChunk(
  'vw_noise',
  /* glsl */ `
float vwHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vwHash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 vwHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vwNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(vwHash12(i), vwHash12(i + vec2(1.0, 0.0)), u.x),
             mix(vwHash12(i + vec2(0.0, 1.0)), vwHash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float vwNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(vwHash13(i), vwHash13(i + vec3(1.0, 0.0, 0.0)), u.x),
                mix(vwHash13(i + vec3(0.0, 1.0, 0.0)), vwHash13(i + vec3(1.0, 1.0, 0.0)), u.x), u.y);
  float b = mix(mix(vwHash13(i + vec3(0.0, 0.0, 1.0)), vwHash13(i + vec3(1.0, 0.0, 1.0)), u.x),
                mix(vwHash13(i + vec3(0.0, 1.0, 1.0)), vwHash13(i + vec3(1.0, 1.0, 1.0)), u.x), u.y);
  return mix(a, b, u.z);
}
float vwFbm2(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vwNoise2(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s / 0.9375;
}
float vwFbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vwNoise3(p);
    p = p * 2.03 + vec3(17.3, 9.1, 4.7);
    a *= 0.5;
  }
  return s / 0.9375;
}
`,
);
