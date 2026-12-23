/**
 * The reflection environment: a small cube map of the current sky (and of the lit ground below the horizon)
 * that three.js uses as `scene.environment` for the specular reflections of every Standard material: gilded
 * domes and spires, glass, wet granite.
 *
 * three.js would prefilter an environment with its PMREM generator, which is far too slow to repeat as the
 * light changes. The sky is smooth and known in closed form, so each roughness level is drawn directly: the
 * same gradient with a wider and wider horizon, into the mip levels of a cube render target laid out exactly
 * as three's own prefiltered maps (`isPMREMTexture`, one mip per roughness step). Thirty tiny draw calls,
 * and only when the sky has visibly changed.
 *
 * Diffuse light is *not* taken from this map (see patches.js): the hemisphere lights do that.
 *
 * At night the sky has nothing to show, but the street has: a band of lamp-lit fronts, lamps and windows stands round
 * the horizon (`STREET_GLOW`). Without it a black car under the lamps was a hole in the picture.
 */
import {
  BackSide,
  BoxGeometry,
  CubeCamera,
  HalfFloatType,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoToneMapping,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLCubeRenderTarget,
} from 'three';
import { defineSkyChunks } from './dome.js';

const SIZE = 32;
const LEVELS = 5; // 32, 16, 8, 4, 2
/** What the lit street sends back at eye level at night, linear, scene units [E]. */
const STREET_GLOW = [0.13, 0.098, 0.062];

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`;

const FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uHorizonSun;
uniform vec3 uGlow;
uniform vec4 uShape;
uniform vec3 uSunDir;
uniform vec3 uGround;
uniform vec3 uStreet;
uniform float uBlur; // 0 sharp .. 1 the whole sphere averaged
uniform float uDesat; // how grey the ambient light is (atmosphere.js), applied to the rough levels
#include <vw_sky>
void main() {
	vec3 d = normalize( vDir );
	// A rough surface sees a wide cone: lift the sample a little towards the zenith and soften the horizon.
	float w = mix( 0.03, 1.4, uBlur * uBlur );
	vec3 up = normalize( vec3( d.x, max( d.y, 0.0 ) + 0.25 * w, d.z ) );
	vec3 sky = vwSkyGradient( up, uZenith, uHorizon, uHorizonSun, uGlow, uShape, uSunDir );
	// A rough surface in a street mostly mirrors the walls and the pale low sky, not the blue zenith: the rough
	// levels take the same grey as the ambient light, or asphalt and roofs turn navy in the shade.
	float g = uDesat * smoothstep( 0.15, 0.6, uBlur );
	sky = mix( sky, vec3( dot( sky, vec3( 0.2126, 0.7152, 0.0722 ) ) ), g );
	float t = smoothstep( -w, w, d.y );
	vec3 c = mix( uGround, sky, t );
	if ( uStreet.r > 0.0 ) {
		// fronts up to some 25 degrees, brighter and darker houses along them where the mirror is sharp enough
		float band = smoothstep( - 0.12 - 0.5 * w, 0.02 + 0.2 * w, d.y ) * ( 1.0 - smoothstep( 0.22 - 0.1 * w, 0.5 + 0.4 * w, d.y ) );
		float az = dot( normalize( d.xz + vec2( 1e-5 ) ), vec2( 0.8, 0.6 ) );
		float houses = 0.55 + 0.45 * sin( az * 9.0 + 1.3 ) * sin( az * 23.0 + d.x * 4.0 );
		c += uStreet * band * mix( houses, 0.5, clamp( uBlur * 2.0, 0.0, 1.0 ) ) * ( 1.0 - 0.35 * uBlur );
	}
	gl_FragColor = vec4( c, 1.0 );
}
`;

/**
 * @param {import('three').WebGLRenderer} renderer
 * @returns {{texture: import('three').Texture, update: (a: import('./atmosphere.js').Atmosphere, env: object) => boolean, dispose: () => void}}
 */
export function createSkyEnvironment(renderer) {
  defineSkyChunks();
  const target = new WebGLCubeRenderTarget(SIZE, {
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: false,
    type: HalfFloatType,
    colorSpace: LinearSRGBColorSpace,
    depthBuffer: false,
  });
  for (let lod = 0; lod < LEVELS; lod++) target.texture.mipmaps.push({ width: SIZE >> lod, height: SIZE >> lod });
  target.texture.name = 'sky-environment';
  target.texture.isPMREMTexture = true;

  const v3 = () => ({ value: new Vector3() });
  const uniforms = {
    uZenith: v3(),
    uHorizon: v3(),
    uHorizonSun: v3(),
    uGlow: v3(),
    uShape: { value: new Vector4(3, 5, 1.5, 0) },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uGround: v3(),
    uStreet: v3(),
    uBlur: { value: 0 },
    uDesat: { value: 0.8 },
  };
  const material = new ShaderMaterial({
    name: 'sky-environment',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const box = new Mesh(new BoxGeometry(2, 2, 2), material);
  box.frustumCulled = false;
  const camera = new CubeCamera(0.1, 10, target);

  const last = new Float32Array(22).fill(-1);
  const now = new Float32Array(22);
  let drawn = false;

  function pack(a, env) {
    now.set(a.effZenith, 0);
    now.set(a.effHorizon, 3);
    now.set(a.effHorizonSun, 6);
    now.set(a.effGlow, 9);
    now.set(a.ambientGround, 12);
    now[15] = a.effGlowAmount;
    now[16] = a.shape[0];
    now[17] = env.sunDir.x;
    now[18] = env.sunDir.z;
    now[19] = a.shape[2];
    now[20] = a.ambientDesat;
    now[21] = (env.lampsOn || 0) * (Number.isFinite(env.lampAdapt) ? env.lampAdapt : 1);
  }

  return {
    texture: target.texture,
    /**
     * Redraw the cube when the sky moved away from what it shows. Returns true when it drew.
     */
    update(a, env) {
      pack(a, env);
      let diff = 0;
      for (let i = 0; i < 17; i++) diff = Math.max(diff, Math.abs(now[i] - last[i]) / (0.02 + Math.abs(now[i]) * 0.04));
      diff = Math.max(diff, Math.abs(now[17] - last[17]) * 20, Math.abs(now[18] - last[18]) * 20, Math.abs(now[20] - last[20]) * 20, Math.abs(now[21] - last[21]) * 20);
      if (drawn && diff < 1) return false;
      last.set(now);
      drawn = true;

      uniforms.uZenith.value.fromArray(a.effZenith);
      uniforms.uHorizon.value.fromArray(a.effHorizon);
      uniforms.uHorizonSun.value.fromArray(a.effHorizonSun);
      uniforms.uGlow.value.fromArray(a.effGlow);
      uniforms.uShape.value.set(a.shape[0], a.shape[1], a.shape[2], a.effGlowAmount);
      uniforms.uSunDir.value.copy(env.sunDir);
      uniforms.uDesat.value = a.ambientDesat;
      // What a mirror facing down would show: the street, lit by the sun and the sky.
      uniforms.uGround.value.fromArray(a.ambientGround);
      uniforms.uStreet.value.fromArray(STREET_GLOW).multiplyScalar(now[21]);

      const prevTarget = renderer.getRenderTarget();
      const prevTone = renderer.toneMapping;
      const prevXr = renderer.xr.enabled;
      renderer.toneMapping = NoToneMapping;
      renderer.xr.enabled = false;
      const maxLod = LEVELS - 1;
      for (let lod = 0; lod < LEVELS; lod++) {
        // three maps roughness r to mip maxLod * r * (2 - r); invert it for the roughness of this level.
        uniforms.uBlur.value = 1 - Math.sqrt(1 - lod / maxLod);
        camera.activeMipmapLevel = lod;
        const size = SIZE >> lod;
        target.viewport.set(0, 0, size, size);
        target.scissor.set(0, 0, size, size);
        camera.update(renderer, box);
      }
      target.viewport.set(0, 0, SIZE, SIZE);
      target.scissor.set(0, 0, SIZE, SIZE);
      camera.activeMipmapLevel = 0;
      renderer.toneMapping = prevTone;
      renderer.xr.enabled = prevXr;
      renderer.setRenderTarget(prevTarget);
      return true;
    },
    dispose() {
      target.dispose();
      material.dispose();
      box.geometry.dispose();
    },
  };
}
