/**
 * Rain, snow and splashes as GPU particles (docs/style/life.md §9.7, §13).
 *
 * Each kind is one instanced draw call of quads. A particle is nothing but four random numbers: the vertex
 * shader places it in a box around the camera that wraps in world space (so the box follows the camera
 * without anything popping), lets it fall with its own speed, pushes it with the wind and removes it where the
 * cover map says there is a roof, a bridge deck or the ground above it. The CPU only integrates three phase
 * numbers per frame. Amounts follow the intensity through `geometry.instanceCount`.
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
  DynamicDrawUsage,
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

const COMMON = /* glsl */ `
uniform vec3 uWxCenter;   // centre of the box, world
uniform vec3 uWxBox;      // size of the box, metres
uniform vec3 uWxPhase;    // integrated motion in box units: x, z drift with the wind, y the fall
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

// Where the particle is: its own place in the wrapping box around the camera.
vec3 wxPlace(float speed) {
  vec3 q = vec3(aSeed.x + uWxPhase.x, aSeed.y - uWxPhase.y * speed, aSeed.z + uWxPhase.z);
  return uWxCenter + (fract(q - uWxCenter / uWxBox + 0.5) - 0.5) * uWxBox;
}
// 0 at the faces of the box, 1 inside: particles fade in and out instead of popping at the wrap.
float wxEdge(vec3 p) {
  vec3 e = 1.0 - abs(p - uWxCenter) / (0.5 * uWxBox);
  return smoothstep(0.0, 0.18, min(e.x, min(e.y, e.z)));
}
// Light of the street lamps on a particle: a cone under every lamp.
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
uniform vec4 uWxRain;     // x exposure (s): streak length = speed * exposure, y width (m), z alpha, w unused
${COMMON}
void main() {
  // every drop its own speed, in steps of 1/16
  float speed = (13.0 + floor(aSeed.w * 7.0)) / 16.0;
  vec3 p = wxPlace(speed);
  float alive = wxEdge(p);
  if (uWxPixel.y > 0.5 && wxCoverValid(p.xz) > 0.5) {
    vec4 c = wxCoverFetch(p.xz);
    if (c.w > 0.5 && p.y < c.x + 0.02) alive = 0.0;
  }
  vec3 vel = vec3(uWxVel.x, uWxVel.y * speed, uWxVel.z) - uWxCamVel;
  vec4 head = viewMatrix * vec4(p, 1.0);
  vec3 axis = (viewMatrix * vec4(-vel * uWxRain.x, 0.0)).xyz; // the tail trails behind
  float dist = length(head.xyz);
  vec3 side = cross(axis, head.xyz);
  float sl = length(side);
  side = sl > 1e-6 ? side / sl : vec3(1.0, 0.0, 0.0);
  float px = uWxPixel.x * dist;
  float width = max(uWxRain.y, px * 1.15);
  // a streak seen end-on is a dot: never shorter than it is wide
  float len = length(axis);
  axis = len > 1e-5 ? axis * max(1.0, width / len) : vec3(0.0, width, 0.0);
  vec3 pos = head.xyz + axis * position.y + side * (position.x * width);
  vUv = uv;
  // widened streaks keep their light; the nearest ones fade so that none fills the screen
  vAlpha = alive * uWxRain.z * max(uWxRain.y / width, 0.22) * smoothstep(0.35, 1.1, dist);
  vLamp = wxLampLight(p);
  gl_Position = alive > 0.0 ? projectionMatrix * vec4(pos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const RAIN_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float along = smoothstep(0.0, 0.25, vUv.y) * (1.0 - 0.75 * vUv.y); // bright head, fading tail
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
  float alive = edge;
  if (uWxPixel.y > 0.5 && wxCoverValid(p.xz) > 0.5) {
    vec4 c = wxCoverFetch(p.xz);
    if (c.w > 0.5 && p.y < c.x + 0.02) alive = 0.0;
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float dist = length(mv.xyz);
  float size = mix(uWxSnowP.x, uWxSnowP.y, aSeed.w * aSeed.w * aSeed.w);
  float px = uWxPixel.x * dist;
  float shown = max(size, px * 1.5);
  mv.xy += position.xy * shown;
  vUv = uv;
  vAlpha = alive * uWxSnowP.w * max(size * size / (shown * shown), 0.3) * smoothstep(0.25, 0.8, dist);
  vLamp = wxLampLight(p);
  gl_Position = alive > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const SNOW_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  vec2 d = vUv * 2.0 - 1.0;
  float a = vAlpha * (1.0 - smoothstep(0.35, 1.0, dot(d, d)));
  if (a < 0.004) discard;
  gl_FragColor = vec4(uWxColor + vLamp * 1.6, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SPLASH_VERT = /* glsl */ `
uniform vec4 uWxSplash;   // x height (m), y width (m), z alpha, w rate (cycles per second)
uniform vec3 uWxLevels;   // x kerb height, y water level
${COMMON}
vec2 wxHash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
void main() {
  // a site lives for one cycle, then jumps somewhere else
  float cycle = uTime * uWxSplash.w * (0.7 + 0.6 * aSeed.w) + aSeed.y * 31.0;
  float age = fract(cycle);
  vec2 jump = wxHash2(aSeed.xz * 91.7 + floor(cycle) * 0.731);
  vec2 q = aSeed.xz + jump;
  vec2 xz = uWxCenter.xz + (fract(q - uWxCenter.xz / uWxBox.xz + 0.5) - 0.5) * uWxBox.xz;
  float alive = 1.0 - step(0.42, age);
  float y = 0.0;
  if (wxCoverValid(xz) > 0.5) {
    vec4 c = wxCoverFetch(xz);
    y = c.x;
    if (c.w < 0.5) alive = 0.0;
  } else {
    alive = 0.0;
  }
  vec3 e = 1.0 - abs(vec3(xz.x, uWxCenter.y, xz.y) - uWxCenter) / (0.5 * uWxBox);
  alive *= smoothstep(0.0, 0.2, min(e.x, e.z));
  float t = age / 0.42;
  vec4 mv = viewMatrix * vec4(xz.x, y, xz.y, 1.0);
  float dist = length(mv.xyz);
  float px = uWxPixel.x * dist;
  float w = max(uWxSplash.y * (0.5 + t), px * 2.0);
  float h = max(uWxSplash.x * (0.35 + 0.65 * sin(t * 3.1416)) * (0.6 + 0.8 * aSeed.w), px * 2.0);
  // upright, turned to the camera
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  vec3 right = normalize(cross(up, mv.xyz));
  vec3 pos = mv.xyz + right * (position.x * w) + up * (position.y * h);
  vUv = uv;
  vAlpha = alive * uWxSplash.z * (1.0 - t) * smoothstep(0.5, 1.5, dist) * (1.0 - smoothstep(0.6, 1.0, dist / (0.5 * uWxBox.x)));
  vLamp = wxLampLight(vec3(xz.x, y + 0.1, xz.y));
  gl_Position = alive > 0.0 ? projectionMatrix * vec4(pos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const SPLASH_FRAG = /* glsl */ `
${FRAG_COMMON}
void main() {
  // a crown seen from the side: two jets leaning apart, and the drop of the middle
  float x = abs(vUv.x - 0.5);
  float jets = 1.0 - smoothstep(0.0, 0.11, abs(x - vUv.y * 0.36));
  float mid = (1.0 - smoothstep(0.0, 0.09, x)) * (1.0 - smoothstep(0.2, 0.75, vUv.y));
  float a = vAlpha * max(jets * (1.0 - vUv.y * vUv.y), mid);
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
  const attr = new InstancedBufferAttribute(seeds, 4);
  attr.setUsage(DynamicDrawUsage);
  g.setAttribute('aSeed', attr);
  g.instanceCount = 0;
  return g;
}

/**
 * @typedef {Object} ParticleFrame what `WeatherParticles.update` needs every frame
 * @property {number} dt seconds
 * @property {number} rain 0..1 @property {number} snow 0..1
 * @property {number} wetSnow 0..1 how wet the falling snow is
 * @property {number} windX m/s @property {number} windZ m/s (with gusts)
 * @property {number} amount setting: multiplier on the particle counts
 * @property {number} distance setting: half size of the box, metres
 * @property {boolean} splashes
 * @property {import('three').Color} light what a rain streak shows: the sky it refracts (linear)
 * @property {import('three').Color} [snowLight] the light on a white flake (linear)
 * @property {number} lampsOn 0..1
 */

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
        uWxCenter: { value: new Vector3() },
        uWxBox: { value: new Vector3(40, 24, 40) },
        uWxPhase: { value: new Vector3() },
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
      return { mesh, uniforms, phase: [0, 0, 0] };
    };
    this.rain = make('rain', this.max.rain, RAIN_VERT, RAIN_FRAG, { uWxRain: { value: new Vector4(0.04, 0.003, 0.4, 0) } }, true, 902);
    this.snow = make('snow', this.max.snow, SNOW_VERT, SNOW_FRAG, { uWxSnowP: { value: new Vector4(0.008, 0.02, 0.2, 0.9) } }, false, 901);
    this.splash = make(
      'splash',
      this.max.splash,
      SPLASH_VERT,
      SPLASH_FRAG,
      { uWxSplash: { value: new Vector4(0.06, 0.05, 0.5, 2) }, uWxLevels: { value: new Vector3(ctx.city.curbHeight, ctx.city.waterLevel, 0) } },
      true,
      900,
    );

    /** Particles drawn in the last frame, by kind. */
    this.counts = { rain: 0, snow: 0, splash: 0 };
    this._prevCam = new Vector3();
    this._hasPrev = false;
    this._camVel = shared.uWxCamVel.value;
    this._fwd = new Vector3();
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

    const rainOn = f.rain > 0.004;
    const snowOn = f.snow > 0.004;
    this.rain.mesh.visible = rainOn;
    this.snow.mesh.visible = snowOn;
    this.splash.mesh.visible = rainOn && f.splashes && f.rain > 0.2;
    this.counts.rain = this.counts.snow = this.counts.splash = 0;
    if (!rainOn && !snowOn) return;

    const height = renderer.domElement.height || 720;
    this.shared.uWxPixel.value.x = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
    this.shared.uWxPixel.value.y = this.cover.info.w > 4 ? 1 : 0;
    this.shared.uWxLampColor.value.copy(this.lampColor).multiplyScalar(f.lampsOn);

    // The box sits ahead of the camera, where the particles are seen, and mostly above the eye.
    camera.getWorldDirection(this._fwd);
    const R = f.distance;
    const fl = Math.hypot(this._fwd.x, this._fwd.z) || 1;
    const ahead = R * 0.55 * Math.min(1, fl * 1.5);
    const cx = cam.x + (this._fwd.x / fl) * ahead;
    const cz = cam.z + (this._fwd.z / fl) * ahead;

    if (rainOn) {
      const p = this.rain;
      const u = p.uniforms;
      // §9.7: drizzle falls at 1-2 m/s, rain at 5-7, a shower at 8-9
      const r = f.rain;
      const fall = r < 0.15 ? 1 + (r / 0.15) * 0.8 : r < 0.5 ? 1.8 + ((r - 0.15) / 0.35) * 4.2 : 6 + ((r - 0.5) / 0.5) * 2.6;
      const boxY = Math.min(26, R * 1.2);
      u.uWxBox.value.set(2 * R, boxY, 2 * R);
      u.uWxCenter.value.set(cx, cam.y + boxY * 0.22 + this._fwd.y * boxY * 0.25, cz);
      u.uWxVel.value.set(f.windX, -fall, f.windZ);
      this._advance(p, f.windX, fall, f.windZ, dt);
      // drizzle: a grain in the air; rain: streaks 0.2-0.4 m; shower: long and thick
      const heavy = Math.max(0, (r - 0.5) / 0.5);
      const exposure = r < 0.15 ? 0.022 : 0.036 + 0.01 * heavy;
      const width = r < 0.15 ? 0.0016 : 0.0024 + 0.0016 * heavy;
      const alpha = r < 0.15 ? 0.3 + r : 0.34 + 0.26 * heavy;
      u.uWxRain.value.set(exposure, width, alpha * (1 - 0.5 * f.wetSnow), 0);
      u.uWxColor.value.copy(f.light).multiplyScalar(0.92);
      // amount: drizzle is many small drops, then the count grows with the intensity
      const share = r < 0.15 ? 0.25 + (r / 0.15) * 0.3 : 0.4 + 0.6 * Math.min(1, (r - 0.15) / 0.85);
      const n = Math.min(this.max.rain, Math.round(this.max.rain * share * f.amount));
      p.mesh.geometry.instanceCount = n;
      this.counts.rain = n;

      if (this.splash.mesh.visible) {
        const s = this.splash;
        const su = s.uniforms;
        const sr = Math.min(R, 22);
        su.uWxBox.value.set(2 * sr, 1, 2 * sr);
        su.uWxCenter.value.set(cam.x + (this._fwd.x / fl) * sr * 0.6, cam.y, cam.z + (this._fwd.z / fl) * sr * 0.6);
        su.uWxSplash.value.set(0.035 + 0.075 * heavy, 0.035 + 0.04 * heavy, 0.3 + 0.3 * heavy, 2.2);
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
      const boxY = Math.min(24, R * 1.2);
      u.uWxBox.value.set(2 * R, boxY, 2 * R);
      u.uWxCenter.value.set(cx, cam.y + boxY * 0.2 + this._fwd.y * boxY * 0.25, cz);
      u.uWxVel.value.set(f.windX, -fall, f.windZ);
      this._advance(p, f.windX, fall, f.windZ, dt);
      const windSpeed = Math.hypot(f.windX, f.windZ);
      const swirl = (0.16 + 0.05 * Math.min(8, windSpeed)) * (1 - 0.5 * wet);
      // flakes of 3-8 mm read as nothing on a screen: drawn two to three times their size; wet clumps 10-20 mm
      u.uWxSnowP.value.set(0.009 + 0.012 * wet, 0.024 + 0.022 * wet, swirl, 0.92);
      u.uWxColor.value.copy(f.snowLight || f.light);
      const share = Math.min(1, 0.25 + 0.95 * s);
      const n = Math.min(this.max.snow, Math.round(this.max.snow * share * f.amount));
      p.mesh.geometry.instanceCount = n;
      this.counts.snow = n;
    }
  }

  /** Integrate the motion of a particle kind in box units (kept small, in double precision). */
  _advance(p, wx, fall, wz, dt) {
    const box = p.uniforms.uWxBox.value;
    const ph = p.phase;
    ph[0] = (ph[0] + (wx * dt) / box.x) % 1;
    ph[1] = (ph[1] + (fall * dt) / box.y) % PHASE_WRAP;
    ph[2] = (ph[2] + (wz * dt) / box.z) % 1;
    p.uniforms.uWxPhase.value.set(ph[0], ph[1], ph[2]);
  }

  /**
   * Change the particle budgets (quality preset): new seed buffers.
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
