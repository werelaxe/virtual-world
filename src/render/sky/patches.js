/**
 * Global patches of three.js shader chunks, applied once by the lighting system before any material is
 * compiled. They change how *every* built-in lit material (and every ShaderMaterial that includes the usual
 * chunks) is shaded, so no system has to do anything per material.
 *
 * 1. **Cascaded sun shadows.** The sun is `env.sunLight`, directional light 0. The lighting system adds more
 *    shadow-casting directional lights with the same direction and zero intensity; each carries the shadow map
 *    of a wider box around the camera. The patched light loop reads the first cascade that contains the
 *    fragment (cross-fading to the next near the edge), applies the result to light 0 and skips the carriers.
 *    Rule for everybody else: **do not add shadow-casting DirectionalLights** (they would be taken for
 *    cascades). Directional lights without shadows, point and spot lights are untouched.
 *
 * 2. **Fog before tone mapping, by distance and by direction.** Stock three mixes the fog colour in after
 *    tone mapping and by view depth. Here fog is mixed in linear light just before tone mapping, by the true
 *    distance, and its colour slides from `env.fogColor` to `env.fogSunColor` towards the sun's azimuth, the
 *    same function the sky dome uses for its horizon haze, so the far skyline melts into the sky. A material
 *    needs nothing but `fog: true` and the standard `fog_*` and `tonemapping_fragment` chunks.
 *
 * 3. **No diffuse light from `scene.environment`.** The environment cube only feeds reflections; diffuse
 *    ambient light comes from the hemisphere lights, which follow the clock every frame.
 *
 * 4. **Neutral tone mapping keeps the hue of dark colours** (used only without the post chain, the low preset;
 *    the post chain has the same curve in post/final.js).
 *
 * Every patch checks that the stock text it replaces is really there (the three.js version is pinned, but if
 * it ever changes the patch reports `false` and the lighting system falls back to stock behaviour).
 */
import { ShaderChunk, ShaderLib, UniformsLib } from 'three';

/**
 * Fog uniforms shared by every material. The values are typed arrays on purpose: three clones uniform
 * *objects* per material but copies typed-array values by reference, so writing here reaches every program.
 * uVwFogA: rgb fog colour (linear, scene referred), a 1 when the lighting system drives the fog.
 * uVwFogB: rgb fog colour towards the sun's azimuth, a azimuth exponent.
 * uVwFogC: xy unit horizontal vector towards the sun (world x, z), z amount of the sun-side colour.
 */
export const fogUniforms = {
  uVwFogA: { value: new Float32Array([0.66, 0.78, 0.9, 0]) },
  uVwFogB: { value: new Float32Array([0.66, 0.78, 0.9, 2]) },
  uVwFogC: { value: new Float32Array([0, -1, 0, 0]) },
};

/** What was applied; filled by `applyShaderPatches`. */
export const patchState = { applied: false, cascades: false, fog: false, noIblDiffuse: false, neutralToe: false, safeNormal: false };

/** Where a cascade starts to fade into the next one, as a share of its half-size. */
const FADE_START = '0.84';
const FADE_END = '0.985';

const CASCADE_PRELUDE = /* glsl */ `
	#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )

	// vw: cascaded sun shadow, see src/render/sky/patches.js
	float vwCascadeShadow = 1.0;
	if ( receiveShadow ) {

		float vwRemain = 1.0;
		float vwSum = 0.0;
		float vwW;
		vec3 vwC;

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {

			if ( vwRemain > 0.004 ) {

				vwC = vDirectionalShadowCoord[ i ].xyz;
				vwC.xy = abs( vwC.xy * 2.0 - 1.0 );
				vwW = ( 1.0 - smoothstep( ${FADE_START}, ${FADE_END}, max( vwC.x, vwC.y ) ) ) * step( vwC.z, 1.0 );

				if ( vwW > 0.0 ) {

					directionalLightShadow = directionalLightShadows[ i ];
					vwSum += vwRemain * vwW * getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
					vwRemain *= 1.0 - vwW;

				}

			}

		}
		#pragma unroll_loop_end

		vwCascadeShadow = vwSum + vwRemain;

	}

	#endif
`;

function patchLightLoop() {
  const src = ShaderChunk.lights_fragment_begin;
  const head = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  const loopStart = '#pragma unroll_loop_start';
  const loopEnd = '#pragma unroll_loop_end';
  const a = src.indexOf(head);
  if (a < 0) return false;
  const ls = src.indexOf(loopStart, a);
  const le = src.indexOf(loopEnd, a);
  if (ls < 0 || le < 0 || ls > le) return false;
  const body = src.slice(ls, le);
  const open = body.indexOf('{');
  const close = body.lastIndexOf('}');
  if (open < 0 || close < 0) return false;
  const inner = body.slice(open + 1, close);
  const stock = /#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS \)([\s\S]*?)#endif/;
  const m = stock.exec(inner);
  if (!m || inner.indexOf('getDirectionalLightInfo') < 0 || inner.indexOf('RE_Direct(') < 0) return false;
  const shadowed = inner.replace(
    stock,
    `#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
			#if ( NUM_DIR_LIGHT_SHADOWS > 1 )
		directLight.color *= vwCascadeShadow;
			#else${m[1]}	#endif
		#endif`,
  );
  const newInner = `
		#if ( NUM_DIR_LIGHT_SHADOWS > 1 ) && ( UNROLLED_LOOP_INDEX > 0 ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		// vw: this light only carries a shadow cascade of light 0
		#else
${shadowed}
		#endif
	`;
  ShaderChunk.lights_fragment_begin =
    src.slice(0, ls) + CASCADE_PRELUDE + '\n\t' + body.slice(0, open + 1) + newInner + body.slice(close) + src.slice(le);
  return true;
}

function patchFog() {
  const pv = ShaderChunk.fog_pars_vertex;
  const v = ShaderChunk.fog_vertex;
  const pf = ShaderChunk.fog_pars_fragment;
  const f = ShaderChunk.fog_fragment;
  const tm = ShaderChunk.tonemapping_fragment;
  const ok =
    pv.includes('varying float vFogDepth;') &&
    v.includes('vFogDepth = - mvPosition.z;') &&
    pf.includes('varying float vFogDepth;') &&
    f.includes('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );') &&
    tm.includes('gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );');
  if (!ok) return false;

  ShaderChunk.fog_pars_vertex = pv.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vVwFogRay;');
  // World-space vector from the eye to the vertex: view-space position rotated back by the view matrix.
  ShaderChunk.fog_vertex = v.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvVwFogRay = mvPosition.xyz * mat3( viewMatrix );');
  ShaderChunk.fog_pars_fragment = pf.replace(
    'varying float vFogDepth;',
    /* glsl */ `varying float vFogDepth;
	varying vec3 vVwFogRay;
	uniform vec4 uVwFogA;
	uniform vec4 uVwFogB;
	uniform vec4 uVwFogC;
	#define VW_FOG_PARS
	vec3 vwFogColor( vec3 ray ) {
		// clamped: exactly away from the sun the rounded dot goes a hair under -1, and pow() of a negative is NaN
		// on Metal and D3D (a black rectangle through the bloom); SwiftShader happens to return a number
		float az = clamp( dot( normalize( ray.xz + vec2( 1e-4 ) ), uVwFogC.xy ) * 0.5 + 0.5, 0.0, 1.0 );
		return mix( uVwFogA.rgb, uVwFogB.rgb, pow( az, uVwFogB.a ) * uVwFogC.z );
	}`,
  );
  ShaderChunk.tonemapping_fragment =
    /* glsl */ `
#if defined( USE_FOG ) && defined( VW_FOG_PARS ) && ! defined( VW_FOG_APPLIED )

	#define VW_FOG_APPLIED
	float vwFogDist = max( length( vVwFogRay ), vFogDepth );
	#ifdef FOG_EXP2
		float vwFogFactor = 1.0 - exp( - fogDensity * fogDensity * vwFogDist * vwFogDist );
	#else
		float vwFogFactor = smoothstep( fogNear, fogFar, vwFogDist );
	#endif
	if ( uVwFogA.a > 0.5 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, vwFogColor( vVwFogRay ), vwFogFactor );

#endif
` + tm;
  ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG

	#ifdef VW_FOG_APPLIED

		// fog was mixed in before tone mapping; only when nobody drives it fall back to the stock colour
		if ( uVwFogA.a <= 0.5 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, vwFogFactor );

	#else

		#ifdef FOG_EXP2
			float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		#else
			float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		#endif
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );

	#endif

#endif
`;

  // Hand the shared values to every built-in material and to everything cloned from UniformsLib.fog.
  for (const name of Object.keys(fogUniforms)) {
    UniformsLib.fog[name] = fogUniforms[name];
    for (const id of Object.keys(ShaderLib)) {
      const lib = ShaderLib[id];
      if (lib && lib.uniforms && lib.uniforms.fogColor) lib.uniforms[name] = fogUniforms[name];
    }
  }
  return true;
}

/**
 * Without the post chain (the low preset) the renderer's own Neutral curve is used: give it the same dark-hue
 * fix as post/final.js (the stock offset, subtracted from every channel, turns cool dark asphalt navy).
 */
function patchNeutralToe() {
  const src = ShaderChunk.tonemapping_pars_fragment;
  const re = /float offset = x < 0\.08 \? x - 6\.25 \* x \* x : 0\.04;\s*color -= offset;/;
  if (!re.test(src)) return false;
  ShaderChunk.tonemapping_pars_fragment = src.replace(
    re,
    /* glsl */ `float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	float vwTop = max( color.r, max( color.g, color.b ) );
	float vwKeepHue = 1.0 - smoothstep( 0.04, 0.16, vwTop );
	color -= offset * mix( vec3( 1.0 ), color / max( vwTop, 1e-6 ), vwKeepHue );`,
  );
  return true;
}

/**
 * A zero vertex normal (a degenerate triangle, a geometry without a `normal` attribute, an instance shader that
 * scales a normal to nothing) makes the stock `normalize( vNormal )` NaN on Metal/D3D fast math: the pixel draws
 * black and the bloom spreads it. Fall back to a normal facing the eye instead.
 */
function patchSafeNormal() {
  const src = ShaderChunk.normal_fragment_begin;
  const line = 'vec3 normal = normalize( vNormal );';
  if (!src.includes(line)) return false;
  ShaderChunk.normal_fragment_begin = src.replace(
    line,
    'float vwNl2 = dot( vNormal, vNormal );\n\tvec3 normal = vwNl2 > 1e-24 ? vNormal * inversesqrt( vwNl2 ) : vec3( 0.0, 0.0, 1.0 );',
  );
  return true;
}

function patchIbl() {
  const src = ShaderChunk.lights_fragment_maps;
  const line = 'iblIrradiance += getIBLIrradiance( geometryNormal );';
  if (!src.includes(line)) return false;
  ShaderChunk.lights_fragment_maps = src.replace(line, '// vw: the environment map only feeds reflections');
  return true;
}

/**
 * Apply the patches (idempotent). Call before the first frame.
 * @returns {{applied: boolean, cascades: boolean, fog: boolean, noIblDiffuse: boolean, neutralToe: boolean, safeNormal: boolean}}
 */
export function applyShaderPatches() {
  if (patchState.applied) return patchState;
  patchState.applied = true;
  try {
    patchState.cascades = patchLightLoop();
  } catch (err) {
    patchState.cascades = false;
  }
  try {
    patchState.fog = patchFog();
  } catch (err) {
    patchState.fog = false;
  }
  try {
    patchState.noIblDiffuse = patchIbl();
  } catch (err) {
    patchState.noIblDiffuse = false;
  }
  try {
    patchState.neutralToe = patchNeutralToe();
  } catch (err) {
    patchState.neutralToe = false;
  }
  try {
    patchState.safeNormal = patchSafeNormal();
  } catch (err) {
    patchState.safeNormal = false;
  }
  if (!patchState.cascades) console.warn('[lighting] the light loop of this three.js version is not the expected one: single shadow map only');
  if (!patchState.fog) console.warn('[lighting] the fog chunks of this three.js version are not the expected ones: stock fog');
  return patchState;
}
