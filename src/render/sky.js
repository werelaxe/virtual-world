/**
 * First sky (system `sky`): gradient dome with a sun disc and light procedural clouds, a sun/moon light with
 * one following shadow map, a hemisphere light and fog, all derived from the sun altitude in `ctx.env`.
 *
 * It exists to make the scene readable from day one. It is meant to be replaced by the real atmosphere;
 * whoever replaces it must keep writing the same `ctx.env` fields, because other systems read them:
 * `sunColor`, `sunIntensity`, `ambientSky`, `ambientGround`, `ambientIntensity`, `skyZenith`, `skyHorizon`,
 * `fogColor`, `fogDensity`, and the lights `env.sunLight` / `env.hemiLight`.
 * (The core already maintains `time`, `sunDir`, `moonDir`, `lightDir`, `sunAltitude`, `night`.)
 */
import {
  BackSide,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { RAD2DEG, clamp } from '../core/geo.js';
import '../core/shader.js'; // registers the vw_noise chunk used by the dome shader

/**
 * Look of the sky by sun elevation (degrees). Colours are linear RGB.
 * z: zenith, h: horizon, s: directional light colour, si: its intensity, a: hemisphere sky colour,
 * g: hemisphere ground colour, ai: hemisphere intensity.
 * The ambient level rises around sunset and stays high through twilight: it stands in for the eye adapting,
 * so that streets stay readable under a bright evening sky and during the white nights.
 */
const KEYS = [
  { e: -18, z: [0.004, 0.007, 0.02], h: [0.016, 0.024, 0.05], s: [0.55, 0.65, 1.0], si: 0.25, a: [0.16, 0.2, 0.36], g: [0.06, 0.06, 0.08], ai: 0.5 },
  { e: -8, z: [0.03, 0.06, 0.16], h: [0.2, 0.22, 0.34], s: [0.55, 0.65, 1.0], si: 0.2, a: [0.3, 0.36, 0.56], g: [0.16, 0.16, 0.19], ai: 1.3 },
  { e: -4, z: [0.06, 0.1, 0.27], h: [0.55, 0.36, 0.33], s: [1.0, 0.45, 0.25], si: 0.0, a: [0.42, 0.44, 0.62], g: [0.24, 0.21, 0.21], ai: 1.8 },
  { e: 0, z: [0.11, 0.18, 0.42], h: [0.92, 0.5, 0.28], s: [1.0, 0.42, 0.16], si: 1.0, a: [0.52, 0.52, 0.7], g: [0.32, 0.26, 0.22], ai: 2.1 },
  { e: 6, z: [0.13, 0.24, 0.52], h: [0.88, 0.66, 0.46], s: [1.0, 0.66, 0.36], si: 2.0, a: [0.62, 0.66, 0.84], g: [0.38, 0.33, 0.28], ai: 1.9 },
  { e: 20, z: [0.12, 0.28, 0.62], h: [0.64, 0.74, 0.88], s: [1.0, 0.9, 0.76], si: 2.7, a: [0.66, 0.74, 0.93], g: [0.4, 0.37, 0.33], ai: 1.6 },
  { e: 60, z: [0.09, 0.25, 0.62], h: [0.56, 0.71, 0.9], s: [1.0, 0.96, 0.9], si: 3.0, a: [0.65, 0.74, 0.94], g: [0.42, 0.4, 0.36], ai: 1.55 },
];

const _a = new Color();
const _b = new Color();

function mixKey(out, field, k0, k1, t) {
  _a.fromArray(k0[field]);
  _b.fromArray(k1[field]);
  out.copy(_a).lerp(_b, t);
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  // Rotation only: the dome is infinitely far away and never clipped by the far plane.
  vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uGlowColor;
uniform float uSunDisc;
uniform float uNight;
uniform float uCloudCover;
uniform float uClouds;
uniform float uTime;
uniform vec3 uWind;
varying vec3 vDir;
#include <common>
#include <vw_noise>

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  // Horizon band: wide by day, the classic steep falloff towards the zenith.
  float t = pow(1.0 - up, 3.2);
  vec3 col = mix(uSkyZenith, uSkyHorizon, t);

  float sd = max(dot(d, uSunDir), 0.0);
  // Glow around the sun, strongest in the horizon band.
  col += uGlowColor * (pow(sd, 6.0) * 0.22 * (0.35 + t) + pow(sd, 90.0) * 0.55);

  // Thin cloud layer: a plane far above, faded towards the horizon.
  if (uClouds > 0.0 && d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.12) * 1.6 + uWind.xz * uTime * 0.0025;
    float n = vwFbm2(p * 1.3) * 0.65 + vwFbm2(p * 3.1 + 7.0) * 0.35;
    float c = smoothstep(1.0 - uCloudCover * 0.75, 1.12 - uCloudCover * 0.45, n + 0.28);
    c *= smoothstep(0.02, 0.22, d.y) * uClouds;
    vec3 lit = mix(uSkyHorizon * 1.15 + uGlowColor * 0.35, uSkyZenith * 0.5 + uSkyHorizon * 0.35, uNight * 0.6);
    col = mix(col, lit, c * 0.82);
  }

  // Sun disc and a faint moon.
  col += uGlowColor * smoothstep(0.99975, 0.99992, sd) * uSunDisc;
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.75, 0.8, 0.9) * smoothstep(0.9998, 0.99995, md) * uNight * 1.5;

  // Below the horizon: haze fading to a darker ground tone, so high flights have a sane lower half.
  float below = smoothstep(0.0, -0.35, d.y);
  col = mix(col, uSkyHorizon * 0.55, below);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SHADOW_BASE = 150; // half size of the shadow box at street level, metres
const SHADOW_DEPTH = 1500; // how far towards the light casters are included

const _right = new Vector3();
const _upv = new Vector3();
const _center = new Vector3();
const UP = new Vector3(0, 1, 0);

/** @type {{dome: Mesh, sun: DirectionalLight, hemi: HemisphereLight, fog: FogExp2, uniforms: Object, off: Function[], prevFog: any, prevBackground: any}|null} */
let state = null;

function defineSettings(settings) {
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
    ],
    default: 1,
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
  });
  settings.define({
    key: 'sky.clouds',
    label: 'Облака',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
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
}

function applyShadowSettings(ctx) {
  const { settings, renderer } = ctx;
  const on = !!settings.get('sky.shadows');
  const size = settings.get('sky.shadowMapSize');
  const sun = state.sun;
  renderer.shadowMap.enabled = on;
  renderer.shadowMap.type = PCFShadowMap;
  sun.castShadow = on;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
}

/** Derive colours and intensities from the sun elevation and write them to env. */
function updateLook(ctx) {
  const { env, settings } = ctx;
  const e = clamp(env.sunAltitude * RAD2DEG, KEYS[0].e, KEYS[KEYS.length - 1].e);
  let i = 0;
  while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
  const k0 = KEYS[i];
  const k1 = KEYS[i + 1];
  const t = (e - k0.e) / (k1.e - k0.e);
  mixKey(env.skyZenith, 'z', k0, k1, t);
  mixKey(env.skyHorizon, 'h', k0, k1, t);
  mixKey(env.sunColor, 's', k0, k1, t);
  mixKey(env.ambientSky, 'a', k0, k1, t);
  mixKey(env.ambientGround, 'g', k0, k1, t);
  env.sunIntensity = k0.si + (k1.si - k0.si) * t;
  env.ambientIntensity = k0.ai + (k1.ai - k0.ai) * t;
  env.fogColor.copy(env.skyHorizon).lerp(env.skyZenith, 0.12);
  env.fogDensity = 0.00013 * settings.get('sky.haze');

  const u = state.uniforms;
  // The glow takes the light colour by day and fades with it; the disc disappears below the horizon.
  u.uGlowColor.value.copy(env.sunColor).multiplyScalar(clamp(env.sunIntensity / 3, 0, 1.2) * (1 - env.night));
  u.uSunDisc.value = 14 * clamp((env.sunAltitude * RAD2DEG + 1.5) / 3, 0, 1);
}

function updateLights(ctx) {
  const { env, camera, player } = ctx;
  const { sun, hemi, fog } = state;
  sun.color.copy(env.sunColor);
  sun.intensity = env.sunIntensity;
  hemi.color.copy(env.ambientSky);
  hemi.groundColor.copy(env.ambientGround);
  hemi.intensity = env.ambientIntensity;
  fog.density = env.fogDensity;

  // One shadow map that follows the camera. Its size grows in steps with the height above the ground, and
  // its centre is snapped to shadow texels so that static shadows do not shimmer while moving.
  const L = env.lightDir;
  const height = Math.max(0, camera.position.y);
  const scale = Math.pow(2, Math.round(Math.log2(clamp(height / 60, 1, 16))));
  const R = SHADOW_BASE * scale;
  const cam = sun.shadow.camera;
  if (cam.right !== R) {
    cam.left = -R;
    cam.right = R;
    cam.top = R;
    cam.bottom = -R;
    cam.near = 1;
    cam.far = SHADOW_DEPTH + R * 2.5;
    cam.updateProjectionMatrix();
    sun.shadow.normalBias = (2 * R) / sun.shadow.mapSize.x;
  }
  // Look a little ahead of the player at street level.
  const ahead = scale === 1 ? R * 0.45 : 0;
  _center.set(camera.position.x + Math.sin(player.yaw) * ahead, 0, camera.position.z - Math.cos(player.yaw) * ahead);
  _right.crossVectors(UP, L).normalize();
  _upv.crossVectors(L, _right);
  const texel = (2 * R) / sun.shadow.mapSize.x;
  const cx = Math.round(_center.dot(_right) / texel) * texel;
  const cy = Math.round(_center.dot(_upv) / texel) * texel;
  const cz = _center.dot(L);
  _center.set(0, 0, 0).addScaledVector(_right, cx).addScaledVector(_upv, cy).addScaledVector(L, cz);
  sun.target.position.copy(_center);
  sun.position.copy(_center).addScaledVector(L, SHADOW_DEPTH);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}

export default {
  id: 'sky',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    const { scene, env, settings } = ctx;
    defineSettings(settings);

    const uniforms = {
      uSkyZenith: env.uniforms.uSkyZenith,
      uSkyHorizon: env.uniforms.uSkyHorizon,
      uSunDir: env.uniforms.uSunDir,
      uMoonDir: env.uniforms.uMoonDir,
      uNight: env.uniforms.uNight,
      uCloudCover: env.uniforms.uCloudCover,
      uTime: env.uniforms.uTime,
      uWind: env.uniforms.uWind,
      uGlowColor: { value: new Color(1, 1, 1) },
      uSunDisc: { value: 1 },
      uClouds: { value: settings.get('sky.clouds') ? 1 : 0 },
    };
    const dome = new Mesh(
      new SphereGeometry(1, 32, 16),
      new ShaderMaterial({
        name: 'sky-dome',
        uniforms,
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
    );
    dome.name = 'sky-dome';
    dome.frustumCulled = false;
    dome.renderOrder = -1000; // first: everything else draws over it
    dome.matrixAutoUpdate = false;

    const sun = new DirectionalLight(0xffffff, 3);
    sun.name = 'sun';
    sun.shadow.bias = -0.0002;
    const hemi = new HemisphereLight(0xffffff, 0x444444, 1);
    hemi.name = 'hemisphere';
    const fog = new FogExp2(0xffffff, 0.00013);
    fog.color = env.fogColor; // shared object: follows env without copying

    state = { dome, sun, hemi, fog, uniforms, off: [], prevFog: scene.fog, prevBackground: scene.background };
    scene.add(dome, sun, sun.target, hemi);
    scene.fog = fog;
    scene.background = null;
    env.sunLight = sun;
    env.hemiLight = hemi;

    const applySpeed = () => {
      env.timeScale = settings.get('sky.timeSpeed');
    };
    applySpeed();
    applyShadowSettings(ctx);
    state.off.push(
      settings.onChange('sky.timeSpeed', applySpeed),
      settings.onChange('sky.shadows', () => applyShadowSettings(ctx)),
      settings.onChange('sky.shadowMapSize', () => applyShadowSettings(ctx)),
      settings.onChange('sky.clouds', (v) => {
        uniforms.uClouds.value = v ? 1 : 0;
      }),
    );
    updateLook(ctx);
    updateLights(ctx);
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt, ctx) {
    updateLook(ctx);
    updateLights(ctx);
  },

  dispose() {
    if (!state) return;
    for (const fn of state.off) fn();
    const { dome, sun, hemi } = state;
    const scene = dome.parent;
    if (scene) {
      scene.remove(dome, sun, sun.target, hemi);
      if (scene.fog === state.fog) scene.fog = state.prevFog;
    }
    dome.geometry.dispose();
    dome.material.dispose();
    sun.dispose();
    state = null;
  },
};
