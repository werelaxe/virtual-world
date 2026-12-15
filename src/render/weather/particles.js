/**
 * Rain, snow and splashes as GPU particles (docs/style/life.md §9.7, §13).
 *
 * Each kind is one instanced draw call of quads. A particle is nothing but four random numbers: the vertex
 * shader places it in a box around the camera that wraps in world space (so the box follows the camera
 * without anything popping), lets it fall with its own speed, pushes it with the wind and removes it where the
 * cover map says there is a roof, a bridge deck or the ground above it. The CPU only integrates a few phase
 * numbers per frame. Amounts follow the intensity through `geometry.instanceCount`.
 *
 * Depth: one box around the camera would spread the drops so thin that none is near enough to be seen. The
 * particles of a kind are therefore dealt, by a hash of their seed, into three nested boxes that share the one
 * draw call: a dense one of a few metres around the eye, a middle one and a far one of the setting's size
 * (`distance`). Every box fades out at its faces, so the density falls off smoothly with the distance. Since
 * the deal is a hash of the seed, lowering `instanceCount` thins all three boxes evenly.
 *
 * - rain: thin streaks along the velocity relative to the camera, 0.2-0.4 m long in steady rain, a drifting
 *   grain in drizzle, dense and long in a shower; never thinner than a pixel (they fade instead);
 * - snow: soft flakes of several sizes that sway and swirl; wet snow falls faster in big clumps;
 * - splashes: little crowns where drops hit the topmost surface (road, pavement, roof, deck, water).
 * All three take the colour of the sky light and brighten in the cones of the nearest street lamps.
 */
import {
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { Rng, seedFrom } from '../../core/rng.js';
import './cover.js'; // registers the vw_weather_cover chunk

/** Most lamps that light the particles and streak in the wet ground. */
export const MAX_LAMPS = 8;

/** Speed steps of the particles: a multiple of 1/16, so that the fall phase may wrap at 16 without a jump. */
const PHASE_WRAP = 16;

/**
 * The nested boxes of a kind: half size as a share of the distance setting (with a floor in metres), height as
 * a share of the width, how far ahead of the eye the box sits (share of its half size) and how high its centre
 * is above the eye (share of its height).
 */
export const LAYERS = Object.freeze([
  { share: 0.24, min: 3.5, height: 1.0, ahead: 0.55, lift: 0.18 },
  { share: 0.55, min: 7, height: 0.85, ahead: 0.55, lift: 0.2 },
  { share: 1.0, min: 12, height: 0.6, ahead: 0.5, lift: 0.22 },
]);

/**
 * How the particles of a kind are dealt into the three boxes, as cumulative shares `[near, near + mid]`.
 * Drizzle is only seen close up; snow is seen far.
 * @param {'drizzle'|'rain'|'shower'|'snow'} kind
 * @param {number[]} [out]
 */
export function layerShares(kind, out = [0, 0]) {
  if (kind === 'drizzle') {
    out[0] = 0.62;
    out[1] = 0.9;
  } else if (kind === 'snow') {
    out[0] = 0.3;
    out[1] = 0.66;
  } else if (kind === 'shower') {
    out[0] = 0.4;
    out[1] = 0.74;
  } else {
    out[0] = 0.45;
    out[1] = 0.8;
  }
  return out;
}

/**
 * Size and place of a box. Pure, for the tests.
 * @param {number} layer 0..2 @param {number} distance the setting, metres
 * @param {{x: number, y: number, z: number}} cam @param {{x: number, y: number, z: number}} fwd view direction
 * @param {Vector3|{set: Function}} center out @param {Vector3|{set: Function}} box out
 */
export function layerBox(layer, distance, cam, fwd, center, box) {
  const L = LAYERS[layer];
  const r = Math.max(L.min, distance * L.share);
  const h = Math.max(6, 2 * r * L.height);
  const fl = Math.hypot(fwd.x, fwd.z);
  const k = fl > 1e-4 ? 1 / fl : 0;
  // looking straight down from the air the box stays over the eye
  const ahead = r * L.ahead * Math.min(1, fl * 1.5);
  box.set(2 * r, h, 2 * r);
  center.set(cam.x + fwd.x * k * ahead, cam.y + h * L.lift + fwd.y * h * 0.25, cam.z + fwd.z * k * ahead);
}

const COMMON = /* glsl */ `
uniform vec3 uWxC0; uniform vec3 uWxC1; uniform vec3 uWxC2;   // centres of the boxes, world
uniform vec3 uWxB0; uniform vec3 uWxB1; uniform vec3 uWxB2;   // sizes of the boxes, metres
uniform vec3 uWxP0; uniform vec3 uWxP1; uniform vec3 uWxP2;   // integrated motion in box units: x, z wind, y fall
uniform vec2 uWxLayers;   // cumulative shares of the near and middle boxes
uniform vec3 uWxVel;      // mean velocity of a particle, m/s (wind and fall)
uniform vec3 uWxCamVel;   // velocity of the camera, m/s
uniform vec2 uWxPixel;    // x: world size of one pixel at one metre; y: 1 to use the cover map
uniform vec4 uWxLamps[${MAX_LAMPS}]; // xyz position of a lamp, w its strength
uniform vec3 uWxLampColor;
uniform float uTime;
attribute vec4 aSeed;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vLamp;
#include <vw_weather_cover>

vec3 wxC; vec3 wxB; vec3 wxPh; float wxLayer;
// Deal the particle into one of the three boxes.
void wxPick() {
  float lr = fract(dot(aSeed.xyz, vec3(17.31, 5.73, 3.19)) + aSeed.w * 0.37);
  if (lr < uWxLayers.x) { wxC = uWxC0; wxB = uWxB0; wxPh = uWxP0; wxLayer = 0.0; }
  else if (lr < uWxLayers.y) { wxC = uWxC1; wxB = uWxB1; wxPh = uWxP1; wxLayer = 1.0; }
  else { wxC = uWxC2; wxB = uWxB2; wxPh = uWxP2; wxLayer = 2.0; }
}
// Where the particle is: its own place in its wrapping box.
vec3 wxPlace(float speed) {
  vec3 q = vec3(aSeed.x + wxPh.x, aSeed.y - wxPh.y * speed, aSeed.z + wxPh.z);
  return wxC + (fract(q - wxC / wxB + 0.5) - 0.5) * wxB;
}
// 0 at the faces of the box, 1 inside: particles fade in and out instead of popping at the wrap.
float wxEdge(vec3 p) {
  vec3 e = 1.0 - abs(p - wxC) / (0.5 * wxB);
  return smoothstep(0.0, 0.3, min(e.x, min(e.y, e.z)));
}
// Something overhead (a roof, a bridge deck, an arch) or the ground itself: no particle there.
float wxSheltered(vec3 p) {
  if (uWxPixel.y > 0.5 && wxCoverValid(p.xz) > 0.5) {
    vec4 c = wxCoverFetch(p.xz);
    if (c.w > 0.5 && p.y < c.x + 0.02) return 1.0;
  }
  return 0.0;
}
// Light of the street lamps on a particle: a cone under every lamp (life.md §9.7: a 12 m cone at night).
vec3 wxLampLight(vec3 p) {
  float sum = 0.0;
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    vec4 l = uWxLamps[i];
    float depth = l.y - p.y;
    float r = distance(l.xz, p.xz);
    float cone = (1.0 - smoothstep(depth * 0.45 + 0.3, depth * 0.95 + 0.9, r)) * step(-0.3, depth);
    sum += l.w * cone / (1.0 + 0.045 * (depth * depth + r * r));
  }
  return uWxLampColor * sum;
}
`;

const FRAG_COMMON = /* glsl */ `
uniform vec3 uWxColor;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vLamp;
`;

const RAIN_VERT = /* glsl */ `
uniform vec4 uWxRain;     // x exposure (s): streak length = speed * exposure, y width (m), z alpha, w least alpha share
${COMMON}
void main() {
  wxPick();
  // every drop its own speed, in steps of 1/16
  float speed = (13.0 + floor(aSeed.w * 7.0)) / 16.0;
  vec3 p = wxPlace(speed);
  float alive = wxEdge(p) * (1.0 - wxSheltered(p));
  vec3 vel = vec3(uWxVel.x, uWxVel.y * speed, uWxVel.z) - uWxCamVel;
  vec4 head = viewMatrix * vec4(p, 1.0);
  vec3 axis = (viewMatrix * vec4(-vel * uWxRain.x, 0.0)).xyz; // the tail trails behind
  float dist = length(head.xyz);
  vec3 side = cross(axis, head.xyz);
  float sl = length(side);
  side = sl > 1e-6 ? side / sl : vec3(1.0, 0.0, 0.0);
  float px = uWxPixel.x * dist;
  float width = max(uWxRain.y, px * 1.1);
  // a streak seen end-on is a dot: never shorter than it is wide
  float len = length(axis);
  axis = len > 1e-5 ? axis * max(1.0, width / len) : vec3(0.0, width, 0.0);
  vec3 pos = head.xyz + axis * position.y + side * (position.x * width);
  vUv = uv;
  // widened streaks keep (part of) their light; the nearest ones fade so that none fills the screen
  vAlpha = alive * uWxRain.z * max(uWxRain.y / width, uWxRain.w) * smoothstep(0.3, 0.9, dist);
  vLamp = wxLampLight(p);
  gl_Position = alive > 0.002 ? projectionMatrix * vec4(pos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const RAIN_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float along = smoothstep(0.0, 0.2, vUv.y) * (1.0 - 0.7 * vUv.y); // bright head, fading tail
  float a = vAlpha * across * along;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uWxColor + vLamp, min(1.0, a * (1.0 + 2.5 * dot(vLamp, vec3(0.33)))));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SNOW_VERT = /* glsl */ `
uniform vec4 uWxSnowP;    // x smallest flake (m), y largest, z swirl (m), w alpha
${COMMON}
void main() {
  wxPick();
  float speed = (11.0 + floor(aSeed.w * 10.0)) / 16.0;
  vec3 p = wxPlace(speed);
  float edge = wxEdge(p);
  // a flake wanders around its path: its own sway, and eddies a few metres across that move with the wind
  float ph = aSeed.w * 6.2831;
  float sw = uWxSnowP.z;
  vec2 eddy = vec2(sin(p.z * 0.37 + p.y * 0.61 + uTime * 0.43), cos(p.x * 0.41 - p.y * 0.53 + uTime * 0.37));
  p.x += (sin(uTime * (0.9 + aSeed.x) + ph) * 0.55 + eddy.x) * sw;
  p.z += (cos(uTime * (0.8 + aSeed.z) + ph * 1.7) * 0.55 + eddy.y) * sw;
  p.y += sin(uTime * (0.6 + aSeed.y) + ph * 2.3) * sw * 0.35;
  float alive = edge * (1.0 - wxSheltered(p));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float dist = length(mv.xyz);
  float size = mix(uWxSnowP.x, uWxSnowP.y, aSeed.w * aSeed.w * aSeed.w);
  float px = uWxPixel.x * dist;
  float shown = max(size, px * 1.6);
  mv.xy += position.xy * shown;
  vUv = uv;
  vAlpha = alive * uWxSnowP.w * max(size * size / (shown * shown), 0.5) * smoothstep(0.25, 0.8, dist);
  vLamp = wxLampLight(p);
  gl_Position = alive > 0.002 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const SNOW_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  vec2 d = vUv * 2.0 - 1.0;
  float a = vAlpha * (1.0 - smoothstep(0.3, 1.0, dot(d, d)));
  if (a < 0.004) discard;
  gl_FragColor = vec4(uWxColor + vLamp * 1.6, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SPLASH_VERT = /* glsl */ `
uniform vec4 uWxSplash;   // x height (m), y width (m), z alpha, w rate (cycles per second)
${COMMON}
vec2 wxHash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
void main() {
  wxPick();
  // a site lives for one cycle, then jumps somewhere else
  float cycle = uTime * uWxSplash.w * (0.7 + 0.6 * aSeed.w) + aSeed.y * 31.0;
  float age = fract(cycle);
  vec2 jump = wxHash2(aSeed.xz * 91.7 + floor(cycle) * 0.731);
  vec2 q = aSeed.xz + jump;
  vec2 xz = wxC.xz + (fract(q - wxC.xz / wxB.xz + 0.5) - 0.5) * wxB.xz;
  float alive = 1.0 - step(0.42, age);
  float y = 0.0;
  if (wxCoverValid(xz) > 0.5) {
    vec4 c = wxCoverFetch(xz);
    y = c.x;
    if (c.w < 0.5) alive = 0.0;
  } else {
    alive = 0.0;
  }
  vec2 e = 1.0 - abs(xz - wxC.xz) / (0.5 * wxB.xz);
  alive *= smoothstep(0.0, 0.25, min(e.x, e.y));
  float t = age / 0.42;
  vec4 mv = viewMatrix * vec4(xz.x, y, xz.y, 1.0);
  float dist = length(mv.xyz);
  float px = uWxPixel.x * dist;
  float w = max(uWxSplash.y * (0.5 + t), px * 2.0);
  float h = max(uWxSplash.x * (0.35 + 0.65 * sin(t * 3.1416)) * (0.6 + 0.8 * aSeed.w), px * 2.0);
  // upright, turned to the camera
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  vec3 right = cross(up, mv.xyz);
  float rl = length(right);
  right = rl > 1e-6 ? right / rl : vec3(1.0, 0.0, 0.0); // a splash straight below the eye
  vec3 pos = mv.xyz + right * (position.x * w) + up * (position.y * h);
  vUv = uv;
  vAlpha = alive * uWxSplash.z * (1.0 - t) * smoothstep(0.5, 1.5, dist);
  vLamp = wxLampLight(vec3(xz.x, y + 0.1, xz.y));
  gl_Position = alive > 0.002 ? projectionMatrix * vec4(pos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const SPLASH_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  // a crown seen from the side: a soft cup whose rim is brightest, a film at its foot and the drop that jumps
  // up from its middle; a few pixels at most, so soft shapes rather than lines
  float x = abs(vUv.x - 0.5) * 2.0;
  float y = vUv.y;
  float rim = smoothstep(0.25, 0.75, x) * (1.0 - smoothstep(0.75, 1.0, x));
  float wall = rim * (1.0 - smoothstep(0.1, 0.8, y));
  float foot = (1.0 - smoothstep(0.0, 0.2, y)) * (1.0 - x * x) * 0.6;
  float drop = (1.0 - smoothstep(0.0, 0.3, x)) * smoothstep(0.3, 0.45, y) * (1.0 - smoothstep(0.55, 0.75, y)) * 0.8;
  float a = vAlpha * max(max(wall, foot), drop);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uWxColor + vLamp, min(1.0, a * (1.0 + 2.0 * dot(vLamp, vec3(0.33)))));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** A quad with instanced random seeds. `yFrom0`: the quad spans y 0..1 (streaks) instead of -0.5..0.5. */
function makeGeometry(count, yFrom0, seed) {
  const g = new InstancedBufferGeometry();
  const y0 = yFrom0 ? 0 : -0.5;
  const y1 = yFrom0 ? 1 : 0.5;
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, y0, 0, 0.5, y0, 0, 0.5, y1, 0, -0.5, y1, 0]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(count * 4);
  const r = new Rng(seedFrom('weather-particles', seed));
  for (let i = 0; i < seeds.length; i++) seeds[i] = r.next();
  g.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  g.instanceCount = 0;
  return g;
}

/**
 * How many rain drops and how they look, for an intensity (§9.7: drizzle 0.15, rain 0.5, shower 1). Pure.
 * @param {number} r rain intensity 0..1
 * @returns {{fall: number, exposure: number, width: number, alpha: number, least: number, share: number}}
 *   fall speed m/s, streak exposure s, width m, alpha, least alpha share of a widened streak, share of the
 *   budget drawn
 */
export function rainLook(r, out = {}) {
  // §9.7: drizzle falls at 1-2 m/s, rain at 5-7, a shower at 8-9
  out.fall = r < 0.15 ? 1 + (r / 0.15) * 0.8 : r < 0.5 ? 1.8 + ((r - 0.15) / 0.35) * 4.2 : 6 + ((r - 0.5) / 0.5) * 2.6;
  const heavy = Math.max(0, (r - 0.5) / 0.5);
  const steady = Math.min(1, Math.max(0, (r - 0.12) / 0.2));
  // drizzle: a grain in the air; rain: streaks 0.2-0.4 m; shower: long and thick
  out.exposure = 0.02 + 0.017 * steady + 0.012 * heavy;
  out.width = 0.0016 + 0.0009 * steady + 0.0016 * heavy;
  out.alpha = 0.42 + 0.2 * steady + 0.2 * heavy;
  out.least = 0.34 + 0.1 * steady;
  // amount: drizzle is many small drops, then the count grows with the intensity
  out.share = r < 0.15 ? 0.3 + (r / 0.15) * 0.3 : 0.45 + 0.55 * Math.min(1, (r - 0.15) / 0.85);
  return out;
}

/**
 * @typedef {Object} ParticleFrame what `WeatherParticles.update` needs every frame
 * @property {number} dt seconds
 * @property {number} rain 0..1 @property {number} snow 0..1
 * @property {number} wetSnow 0..1 how wet the falling snow is
 * @property {number} windX m/s @property {number} windZ m/s (with gusts)
 * @property {number} amount setting: multiplier on the particle budgets, 0..1 of the maximum
 * @property {number} distance setting: half size of the far box, metres
 * @property {boolean} splashes
 * @property {import('three').Color} light what a rain streak shows: the sky it refracts (linear)
 * @property {import('three').Color} [snowLight] the light on a white flake (linear)
 * @property {number} lampsOn 0..1
 */

const _rain = {};
const _shares = [0, 0];

export class WeatherParticles {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{cover: import('./cover.js').CoverMap, maxRain: number, maxSnow: number, maxSplash: number}} opts
   */
  constructor(ctx, opts) {
    this.ctx = ctx;
    this.cover = opts.cover;
    this.max = { rain: opts.maxRain, snow: opts.maxSnow, splash: opts.maxSplash };
    const env = ctx.env;

    /** Lamps: shared with the wet-ground shader. */
    this.lamps = [];
    for (let i = 0; i < MAX_LAMPS; i++) this.lamps.push(new Vector4(0, -1000, 0, 0));
    this.lampColor = new Color(1.0, 0.72, 0.42);

    const shared = {
      uTime: env.uniforms.uTime,
      uWxCamVel: { value: new Vector3() },
      uWxPixel: { value: new Vector2(0.002, 1) },
      uWxLamps: { value: this.lamps },
      uWxLampColor: { value: new Color(0, 0, 0) },
      uWxCover: opts.cover.uniforms.uWxCover,
      uWxCoverInfo: opts.cover.uniforms.uWxCoverInfo,
    };
    this.shared = shared;

    const make = (name, count, vert, frag, extra, yFrom0, order) => {
      const uniforms = {
        ...shared,
        uWxC0: { value: new Vector3() },
        uWxC1: { value: new Vector3() },
        uWxC2: { value: new Vector3() },
        uWxB0: { value: new Vector3(10, 10, 10) },
        uWxB1: { value: new Vector3(20, 20, 20) },
        uWxB2: { value: new Vector3(40, 24, 40) },
        uWxP0: { value: new Vector3() },
        uWxP1: { value: new Vector3() },
        uWxP2: { value: new Vector3() },
        uWxLayers: { value: new Vector2(0.4, 0.75) },
        uWxVel: { value: new Vector3(0, -6, 0) },
        uWxColor: { value: new Color(1, 1, 1) },
        ...extra,
      };
      const material = new ShaderMaterial({
        name: `weather-${name}`,
        uniforms,
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: NormalBlending,
        // the quads are spanned by vectors built in the shader: their winding depends on the view
        side: DoubleSide,
        fog: false,
      });
      const mesh = new Mesh(makeGeometry(count, yFrom0, name), material);
      mesh.name = `weather-${name}`;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      mesh.renderOrder = order;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      ctx.scene.add(mesh);
      const centers = [uniforms.uWxC0.value, uniforms.uWxC1.value, uniforms.uWxC2.value];
      const boxes = [uniforms.uWxB0.value, uniforms.uWxB1.value, uniforms.uWxB2.value];
      const phases = [uniforms.uWxP0.value, uniforms.uWxP1.value, uniforms.uWxP2.value];
      return { mesh, uniforms, centers, boxes, phases, phase: new Float64Array(9) };
    };
    this.rain = make('rain', this.max.rain, RAIN_VERT, RAIN_FRAG, { uWxRain: { value: new Vector4(0.04, 0.003, 0.4, 0.3) } }, true, 902);
    this.snow = make('snow', this.max.snow, SNOW_VERT, SNOW_FRAG, { uWxSnowP: { value: new Vector4(0.008, 0.02, 0.2, 0.9) } }, false, 901);
    this.splash = make('splash', this.max.splash, SPLASH_VERT, SPLASH_FRAG, { uWxSplash: { value: new Vector4(0.06, 0.05, 0.5, 2) } }, true, 900);

    /** Particles drawn in the last frame, by kind. */
    this.counts = { rain: 0, snow: 0, splash: 0 };
    this._prevCam = new Vector3();
    this._hasPrev = false;
    this._camVel = shared.uWxCamVel.value;
    this._fwd = new Vector3();
  }

  /** Forget the camera's last position (after a teleport the streaks must not slant with a jump). */
  resetMotion() {
    this._hasPrev = false;
    this._camVel.set(0, 0, 0);
  }

  /**
   * Called every frame.
   * @param {ParticleFrame} f
   */
  update(f) {
    const { camera, renderer } = this.ctx;
    const cam = camera.position;
    const dt = f.dt;
    // camera velocity, for the slant of the streaks (ignored across a teleport)
    if (this._hasPrev && dt > 1e-4) {
      const vx = (cam.x - this._prevCam.x) / dt;
      const vy = (cam.y - this._prevCam.y) / dt;
      const vz = (cam.z - this._prevCam.z) / dt;
      if (vx * vx + vy * vy + vz * vz < 150 * 150) {
        const k = Math.min(1, dt * 8);
        this._camVel.x += (vx - this._camVel.x) * k;
        this._camVel.y += (vy - this._camVel.y) * k;
        this._camVel.z += (vz - this._camVel.z) * k;
      }
    }
    this._prevCam.copy(cam);
    this._hasPrev = true;

    const rainOn = f.rain > 0.004 && f.amount > 0;
    const snowOn = f.snow > 0.004 && f.amount > 0;
    this.rain.mesh.visible = rainOn;
    this.snow.mesh.visible = snowOn;
    this.splash.mesh.visible = false;
    this.counts.rain = this.counts.snow = this.counts.splash = 0;
    if (!rainOn && !snowOn) return;

    const height = renderer.domElement.height || 720;
    this.shared.uWxPixel.value.x = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
    this.shared.uWxPixel.value.y = this.cover.info.w > 4 ? 1 : 0;
    this.shared.uWxLampColor.value.copy(this.lampColor).multiplyScalar(f.lampsOn);
    camera.getWorldDirection(this._fwd);
    const R = f.distance;

    if (rainOn) {
      const p = this.rain;
      const u = p.uniforms;
      const r = f.rain;
      const look = rainLook(r, _rain);
      this._place(p, R, cam, f.windX, look.fall, f.windZ, dt);
      u.uWxVel.value.set(f.windX, -look.fall, f.windZ);
      layerShares(r < 0.22 ? 'drizzle' : r > 0.7 ? 'shower' : 'rain', _shares);
      u.uWxLayers.value.set(_shares[0], _shares[1]);
      u.uWxRain.value.set(look.exposure, look.width, look.alpha * (1 - 0.5 * f.wetSnow), look.least);
      u.uWxColor.value.copy(f.light);
      const n = Math.min(this.max.rain, Math.round(this.max.rain * look.share * f.amount));
      p.mesh.geometry.instanceCount = n;
      this.counts.rain = n;

      if (f.splashes && r > 0.2) {
        const s = this.splash;
        const su = s.uniforms;
        const heavy = Math.max(0, (r - 0.5) / 0.5);
        // splashes are seen near: the two inner boxes only
        this._place(s, Math.min(R, 22), cam, 0, 0, 0, dt);
        su.uWxLayers.value.set(0.55, 1);
        su.uWxSplash.value.set(0.035 + 0.055 * heavy, 0.04 + 0.03 * heavy, 0.3 + 0.22 * heavy, 2.2);
        su.uWxColor.value.copy(f.light).multiplyScalar(1.05);
        const sn = Math.min(this.max.splash, Math.round(this.max.splash * Math.min(1, (r - 0.15) / 0.6) * f.amount));
        s.mesh.geometry.instanceCount = sn;
        s.mesh.visible = sn > 0;
        this.counts.splash = sn;
      }
    }

    if (snowOn) {
      const p = this.snow;
      const u = p.uniforms;
      const s = f.snow;
      const wet = f.wetSnow;
      // §9.7: snow falls at 0.8-1.5 m/s, wet snow at 2-3
      const fall = 1.1 + 0.4 * s + 1.4 * wet;
      this._place(p, R, cam, f.windX, fall, f.windZ, dt);
      u.uWxVel.value.set(f.windX, -fall, f.windZ);
      layerShares('snow', _shares);
      u.uWxLayers.value.set(_shares[0], _shares[1]);
      const windSpeed = Math.hypot(f.windX, f.windZ);
      const swirl = (0.16 + 0.05 * Math.min(8, windSpeed)) * (1 - 0.5 * wet);
      // flakes of 3-8 mm read as nothing on a screen: drawn two to three times their size; wet clumps 10-20 mm
      u.uWxSnowP.value.set(0.012 + 0.01 * wet, 0.03 + 0.018 * wet, swirl, 1);
      u.uWxColor.value.copy(f.snowLight || f.light);
      const share = Math.min(1, 0.25 + 0.95 * s);
      const n = Math.min(this.max.snow, Math.round(this.max.snow * share * f.amount));
      p.mesh.geometry.instanceCount = n;
      this.counts.snow = n;
    }
  }

  /** Place the three boxes of a kind around the camera and integrate their motion in box units. */
  _place(p, R, cam, wx, fall, wz, dt) {
    const ph = p.phase;
    for (let l = 0; l < 3; l++) {
      const box = p.boxes[l];
      layerBox(l, R, cam, this._fwd, p.centers[l], box);
      const o = l * 3;
      ph[o] = (ph[o] + (wx * dt) / box.x) % 1;
      ph[o + 1] = (ph[o + 1] + (fall * dt) / box.y) % PHASE_WRAP;
      ph[o + 2] = (ph[o + 2] + (wz * dt) / box.z) % 1;
      p.phases[l].set(ph[o], ph[o + 1], ph[o + 2]);
    }
  }

  /**
   * Change the particle budgets: new seed buffers.
   * @param {{maxRain: number, maxSnow: number, maxSplash: number}} max
   */
  resize(max) {
    const kinds = [
      ['rain', max.maxRain, true],
      ['snow', max.maxSnow, false],
      ['splash', max.maxSplash, true],
    ];
    for (const [name, count, yFrom0] of kinds) {
      if (this.max[name] === count) continue;
      this.max[name] = count;
      const p = this[name];
      p.mesh.geometry.dispose();
      p.mesh.geometry = makeGeometry(count, yFrom0, name);
    }
  }

  dispose() {
    for (const p of [this.rain, this.snow, this.splash]) {
      this.ctx.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
  }
}
