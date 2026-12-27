/**
 * The hills in the vertex stage (docs/design/relief.md §4.4, §4.5, §4.7). Loaded only for a city with relief, and applied once
 * before the first material is compiled; without it three.js and all programs are untouched.
 *
 * Every program that includes the usual chunks draws `y + H(x, z) - H(camera)`: a shear, so walls stay upright and the plan stays.
 *
 * - `clipping_planes_pars_vertex` (in every built-in vertex shader) gets the declarations: `#include <vw_relief>`;
 * - `project_vertex` lifts `mvPosition`; instances and batches are covered, three has applied their matrix before;
 * - `shadowmap_vertex` looks the shadow up in a frame fixed to the city (`uReliefK.y`), in which the maps are drawn too, so a map
 *   stays right while the player climbs;
 * - `defaultnormal_vertex` lays the normal on the slope where a material asks for it (`VW_RELIEF_NORMAL`);
 * - `varying float vVwReliefLift` tells the fragment stage how much was added: two places rebuild the world point from the view
 *   position and need its height over the ground, the sky seen past the houses (render/sky/patches.js) and the lamps
 *   (world/lamps/light.js). They are rewritten here (`REBUILT`), so their files say what a flat city needs and no more.
 *
 * A hand-written `ShaderMaterial` takes part with `#include <vw_relief>` in its header and, on its world position,
 * `y += vwLift(world.xz)` (or in view space `mv += viewMatrix[1] * vwLift(world.xz)`). In a flat city the same include gives
 * `vwLift` = 0 (core/shader.js). The uniforms come by themselves.
 *
 * | GLSL | |
 * |---|---|
 * | `float vwRelief(vec2 xz)` | H, metres above sea (water mode: H - drop + 2.6) |
 * | `float vwLift(vec2 xz)` | H minus the height the picture is drawn against |
 * | `vec2 vwReliefGrad(vec2 xz)` | smooth slope towards +x and +z |
 * | `VW_ABS_Y(y, xz)` | height in a frame that does not slope along a wall: courses of brick and stone |
 *
 * **Which picture?** Only the scene of the world has relief. Other scenes drawn with the same materials (tree impostors, sky cube,
 * full-screen passes, wakes) are drawn flat: `renderer.render` is wrapped and switches `uReliefK.z` to 0 for them.
 */
import { DataTexture, Frustum, Material, NearestFilter, RGIntegerFormat, ShaderChunk, ShaderLib, Sphere, UnsignedShortType, Vector3 } from 'three';
import { defineChunk, setSharedPatch } from '../../core/shader.js';
import { STEP } from './field.js';
import { RELIEF_FIX } from '../relief.js';

/** The three.js chunks that are changed. */
export const PATCHED = ['clipping_planes_pars_vertex', 'clipping_planes_pars_fragment', 'project_vertex', 'shadowmap_vertex', 'defaultnormal_vertex'];

/**
 * The lattice as a texture: one RG16UI texel a post (land, drop), row 0 in the south. Shares its memory with the grid.
 * @param {{w: number, h: number, data: Uint16Array}} grid
 */
export function reliefTexture(grid) {
  const t = new DataTexture(grid.data, grid.w, grid.h, RGIntegerFormat, UnsignedShortType);
  t.name = 'relief';
  t.internalFormat = 'RG16UI';
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.unpackAlignment = 4;
  t.needsUpdate = true;
  // three clones the textures of a built-in material's uniforms: all of them must share this one
  t.clone = () => t;
  return t;
}

const num = (v) => (Number.isInteger(v) ? `${v}.0` : String(v));

/**
 * The GLSL behind `#include <vw_relief>`. The same reckoning as `lattice` and `latticeSlope` in field.js.
 * @param {{e0: number, n0: number, w: number, h: number}} grid
 */
export function reliefGLSL(grid) {
  return /* glsl */ `
#define VW_RELIEF 1
uniform highp usampler2D uRelief;
uniform highp vec4 uReliefK;
float vwReliefPost(ivec2 p) {
  uvec2 q = texelFetch(uRelief, clamp(p, ivec2(0), ivec2(${grid.w - 1}, ${grid.h - 1})), 0).rg;
#ifdef VW_RELIEF_WATER
  return (float(q.r) - float(q.g)) * uReliefK.z + uReliefK.w;
#else
  return float(q.r) * uReliefK.z;
#endif
}
float vwRelief(vec2 xz) {
  vec2 p = vec2(xz.x - (${num(grid.e0)}), -xz.y - (${num(grid.n0)})) / ${num(STEP)};
  p = clamp(p, vec2(0.0), vec2(${num(grid.w - 1)}, ${num(grid.h - 1)}));
  vec2 f = floor(p);
  ivec2 i = ivec2(f);
  f = p - f;
  float a = vwReliefPost(i);
  float d = vwReliefPost(i + ivec2(1));
  if (f.x >= f.y) {
    float b = vwReliefPost(i + ivec2(1, 0));
    return a + (b - a) * f.x + (d - b) * f.y;
  }
  float c = vwReliefPost(i + ivec2(0, 1));
  return a + (c - a) * f.y + (d - c) * f.x;
}
float vwLift(vec2 xz) { return vwRelief(xz) - uReliefK.x; }
vec2 vwReliefPostGrad(ivec2 i) {
  return vec2(vwReliefPost(i + ivec2(1, 0)) - vwReliefPost(i - ivec2(1, 0)),
              vwReliefPost(i - ivec2(0, 1)) - vwReliefPost(i + ivec2(0, 1))) / ${num(2 * STEP)};
}
vec2 vwReliefGrad(vec2 xz) {
  vec2 p = vec2(xz.x - (${num(grid.e0)}), -xz.y - (${num(grid.n0)})) / ${num(STEP)};
  p = clamp(p, vec2(0.0), vec2(${num(grid.w - 1)}, ${num(grid.h - 1)}));
  vec2 f = floor(p);
  ivec2 i = ivec2(f);
  f = p - f;
  return mix(mix(vwReliefPostGrad(i), vwReliefPostGrad(i + ivec2(1, 0)), f.x),
             mix(vwReliefPostGrad(i + ivec2(0, 1)), vwReliefPostGrad(i + ivec2(1)), f.x), f.y);
}
#define VW_ABS_Y(y, xz) ((y) + vwRelief(xz) - uReliefK.y)
`;
}

const PROJECT_STOCK = 'mvPosition = modelViewMatrix * mvPosition;';
const PROJECT = /* glsl */ `
#if defined(VW_RELIEF) && !defined(VW_RELIEF_OFF)
	// vw: the hill under this point, see src/world/relief/shader.js
	#ifdef VW_RELIEF_ANCHOR
		vec4 vwReliefAt = vec4(0.0, 0.0, 0.0, 1.0);
		#ifdef USE_BATCHING
			vwReliefAt = batchingMatrix * vwReliefAt;
		#endif
		#ifdef USE_INSTANCING
			vwReliefAt = instanceMatrix * vwReliefAt;
		#endif
		float vwReliefY = vwRelief((modelMatrix * vwReliefAt).xz);
	#else
		float vwReliefY = vwRelief((modelMatrix * mvPosition).xz);
	#endif
	vVwReliefLift = vwReliefY - uReliefK.x;
	mvPosition = modelViewMatrix * mvPosition + viewMatrix[1] * vVwReliefLift;
#else
	#ifdef VW_RELIEF
		vVwReliefLift = 0.0;
	#endif
	mvPosition = modelViewMatrix * mvPosition;
#endif`;

const SHADOW_IF = '#if defined(VW_RELIEF) && !defined(VW_RELIEF_OFF) && defined(USE_SHADOWMAP)';
const SHADOW_BEFORE = `\n${SHADOW_IF}\n	worldPosition.y += vwReliefY - uReliefK.y;\n#endif\n`;
const SHADOW_AFTER = `\n${SHADOW_IF}\n	worldPosition.y -= vwReliefY - uReliefK.y;\n#endif\n`;

const NORMAL = /* glsl */ `
#if defined(VW_RELIEF) && defined(VW_RELIEF_NORMAL)
{
	vec2 vwG = vwReliefGrad((modelMatrix * vec4(position, 1.0)).xz);
	objectNormal = normalize(vec3(objectNormal.x - vwG.x * objectNormal.y, objectNormal.y, objectNormal.z - vwG.y * objectNormal.y));
}
#endif
`;

/** Fragment code that rebuilds a world point from the view position, and what a hilly city makes of it: its height over the ground. */
export const REBUILT = [
  ['( geometryPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix )', '( geometryPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix ) - vec3( 0.0, vVwReliefLift, 0.0 )'],
  ['vec3 llW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;', 'vec3 llW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz - vec3(0.0, vVwReliefLift, 0.0);'],
];
const LIGHTS = '#include <lights_fragment_begin>';

/** Rewrite the fragment shader of a material for the hills (its chunks are still `#include` lines). */
export function rebuildFlat(fragment) {
  if (!fragment.includes(LIGHTS)) return fragment;
  let out = fragment.replace(LIGHTS, () => ShaderChunk.lights_fragment_begin);
  for (const [from, to] of REBUILT) out = out.replace(from, () => to);
  return out;
}

const _s = { x: 0, y: 0, z: 0, r: 0 };
const _sphere = new Sphere();
const _center = new Vector3();
const _span = [0, 0];

/**
 * Patch three.js for the hills.
 * @param {import('../relief.js').Relief} relief already filled (`use`)
 * @param {import('three').WebGLRenderer} renderer @param {import('three').Scene} scene the world: the only scene drawn with relief
 * @param {DataTexture} texture
 * @returns {() => void} puts everything back (tests)
 */
export function installRelief(relief, renderer, scene, texture) {
  const K = relief.K;
  relief.scenes.add(scene);
  const uniforms = { uRelief: { value: texture }, uReliefK: { value: K } };
  const undo = [];
  const keep = (o, k) => {
    const own = Object.prototype.hasOwnProperty.call(o, k);
    const v = o[k];
    undo.push(() => {
      if (own) o[k] = v;
      else delete o[k];
    });
    return v;
  };

  // --- shaders
  const C = ShaderChunk;
  if (!C.project_vertex.includes(PROJECT_STOCK)) throw new Error('three.js has another project_vertex than the relief expects');
  for (const name of ['vw_relief', ...PATCHED]) keep(C, name);
  defineChunk('vw_relief', reliefGLSL(relief.grid));
  C.clipping_planes_pars_vertex += '\n#include <vw_relief>\nvarying highp float vVwReliefLift;\n';
  C.clipping_planes_pars_fragment += '\nvarying highp float vVwReliefLift;\n';
  C.project_vertex = C.project_vertex.replace(PROJECT_STOCK, PROJECT);
  C.shadowmap_vertex = SHADOW_BEFORE + C.shadowmap_vertex + SHADOW_AFTER;
  C.defaultnormal_vertex = NORMAL + C.defaultnormal_vertex;

  // --- uniforms: built-in materials take them from ShaderLib (by reference: a typed array and the texture's own clone),
  // hand-written ones through the hook of the prototype, extended ones through core/shader.js
  for (const id of Object.keys(ShaderLib)) {
    const lib = ShaderLib[id];
    if (!lib.uniforms || !lib.vertexShader.includes('<clipping_planes_pars_vertex>')) continue;
    for (const name of Object.keys(uniforms)) {
      keep(lib.uniforms, name);
      lib.uniforms[name] = uniforms[name];
    }
  }
  const patch = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = rebuildFlat(shader.fragmentShader);
  };
  keep(Material.prototype, 'onBeforeCompile');
  Material.prototype.onBeforeCompile = function reliefPatch(shader) {
    patch(shader);
  };
  setSharedPatch(patch);
  undo.push(() => setSharedPatch(null));

  // --- texture units: the relief is read in the vertex stage and does not count towards the 16 of the fragment stage
  const gl = renderer.getContext();
  keep(renderer.capabilities, 'maxTextures');
  renderer.capabilities.maxTextures = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);

  // --- which height a picture is drawn against
  const render = keep(renderer, 'render');
  renderer.render = function (what, camera) {
    const x = K[0];
    const y = K[1];
    const unit = K[2];
    const water = K[3];
    if (relief.scenes.has(what)) {
      const main = camera.parent === what || camera.parent === null;
      const m = camera.matrixWorld.elements;
      K[0] = main && camera.matrixWorldAutoUpdate ? relief.h(camera.position.x, camera.position.z) : relief.h(m[12], m[14]);
    } else {
      K[0] = K[1] = K[2] = K[3] = 0;
    }
    try {
      return render.call(this, what, camera);
    } finally {
      K[0] = x;
      K[1] = y;
      K[2] = unit;
      K[3] = water;
    }
  };
  const shadows = keep(renderer.shadowMap, 'render');
  renderer.shadowMap.render = function (lights, what, camera) {
    if (K[2] === 0) return shadows.call(this, lights, what, camera);
    const x = K[0];
    K[0] = RELIEF_FIX;
    try {
      return shadows.call(this, lights, what, camera);
    } finally {
      K[0] = x;
    }
  };

  // --- culling: bounds are in the flat frame, frusta in the drawn one
  const proto = Frustum.prototype;
  const sphere = keep(proto, 'intersectsSphere');
  proto.intersectsSphere = function (s) {
    if (K[2] === 0) return sphere.call(this, s);
    relief.sphere(s.center.x, s.center.y, s.center.z, s.radius, _s);
    _sphere.center = _center.set(_s.x, _s.y, _s.z);
    _sphere.radius = _s.r;
    return sphere.call(this, _sphere);
  };
  const box = keep(proto, 'intersectsBox');
  proto.intersectsBox = function (b) {
    if (K[2] === 0) return box.call(this, b);
    relief.boxRange(b.min.x, b.min.z, b.max.x, b.max.z, _span);
    const lo = b.min.y;
    const hi = b.max.y;
    b.min.y = lo + _span[0] - K[0] - 12; // things in water mode hang lower
    b.max.y = hi + _span[1] - K[0];
    const seen = box.call(this, b);
    b.min.y = lo;
    b.max.y = hi;
    return seen;
  };

  return () => {
    relief.scenes.delete(scene);
    while (undo.length) undo.pop()();
  };
}
