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
 * 5. **Soft shadow edges without noise.** Stock three turns its five shadow taps by a per-pixel noise and leaves
 *    the averaging to a temporal pass; without one every half shade (under a tree, along a cornice) carries a fine
 *    dotted pattern that reads as knitted cloth on pale stone. Here the taps stand in a fixed pattern whose weights
 *    follow the place inside the texel (nine taps, a smooth 5 x 5 texel filter, for the map round the player; four
 *    taps, 3 x 3, for the wider maps), so the edge is as soft and perfectly smooth.
 *
 * 6. **The sky a point sees.** The light of the two hemisphere lights is multiplied by what the houses leave of the
 *    sky (`skyUniforms`, filled by skylight.js; one texture, one read). Lights of their own (sun, lamps, windows) are
 *    not touched. With the strength at 0 the shader does what it did before.
 *
 * Every patch checks that the stock text it replaces is really there (the three.js version is pinned, but if
 * it ever changes the patch reports `false` and the lighting system falls back to stock behaviour).
 */
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, ShaderChunk, ShaderLib, UniformsLib, UnsignedByteType } from 'three';
import { SIDE, SLICES } from './skyfield.js';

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

function skyTexture() {
  const t = new DataTexture(new Uint8Array(SIDE * SIDE * 4).fill(255), SIDE, SIDE, RGBAFormat, UnsignedByteType);
  t.name = 'sky-visibility';
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  // three clones the textures of a built-in material's uniforms: all of them must share this one
  t.clone = () => t;
  return t;
}

/**
 * The sky seen past the houses, shared by every lit material (typed arrays for the reason given above).
 * uVwSkyMap: share of the sky, a channel per height of `SLICES` (skyfield.js).
 * uVwSkyBox: xy world x, z of the texture's corner, z 1 / its size in metres, w strength 0..1 (0 = off).
 * uVwSkyFade: xy world x, z of the middle, z the distance at which it starts to fade out, w 1 / width of the fade.
 * uVwSkyFloor: rgb what is left of the ambient light where no sky is seen: light thrown back by the walls.
 * uVwSkyYard: rgb what the windows of a yard add to it after dark, in shares of the ambient light (skylight.js), 0 by day.
 */
export const skyUniforms = {
  uVwSkyMap: { value: skyTexture() },
  uVwSkyBox: { value: new Float32Array([0, 0, 1, 0]) },
  uVwSkyFade: { value: new Float32Array([0, 0, 1, 1]) },
  uVwSkyFloor: { value: new Float32Array([0.4, 0.4, 0.4, 0]) },
  uVwSkyYard: { value: new Float32Array([0, 0, 0, 0]) },
  /** rgb: the sky low over the roofs times `SHEEN` (lighting.js writes it), a: 1 when on. */
  uVwSheen: { value: new Float32Array([0, 0, 0, 0]) },
};

/**
 * The sky lying on the ground [E]. Asphalt and paving are not chalk: seen at a glancing angle they throw the bright
 * low sky back, and a street runs lighter and bluer into the distance. It is what keeps the roadway of a dusk or a
 * White Night from being a black floor under a light sky: on a photograph of such an hour the roadway 10-30 m ahead
 * reads half as light as the sky overhead (life.md §9.2), where its paint alone would give a tenth. Share of the
 * horizon's radiance returned at a full glance by a dry rough surface that faces up, and how much more by a wet one;
 * it falls with the fifth power of the cosine as a Fresnel term does (four tenths of it 10 m ahead of a walker's eye,
 * a tenth 5 m ahead). 0.34 made the dry paving of an overcast day glare white in the distance.
 */
export const SHEEN = 0.24;
export const SHEEN_WET = 2.2;

/** What was applied; filled by `applyShaderPatches`. */
export const patchState = { applied: false, cascades: false, fog: false, noIblDiffuse: false, neutralToe: false, safeNormal: false, shadowFilter: false, skyVisibility: false };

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

/**
 * The air of a clear day [E]. The fog of three.js goes with the square of the distance: nothing for the first two
 * kilometres, then a wall. Real haze takes contrast away from the first hundred metres on (the meteorological law is
 * exp(-3.9 d / V)): the far end of an avenue is paler and bluer than its near end on every photograph. This much of
 * the linear law is added to the squared one: at visibility V the fog is as closed as before (99 % against 98 %), at
 * a tenth of V it takes 16 % instead of 4 %, at 500 m of a clear day 3 % instead of 0.2 % (life.md §9.3).
 */
export const FOG_AIR = 0.7;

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
		float vwFogX = fogDensity * vwFogDist;
		float vwFogFactor = 1.0 - exp( - vwFogX * ( vwFogX + ${FOG_AIR.toFixed(2)} ) );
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
			float vwFogX = fogDensity * vFogDepth;
			float fogFactor = 1.0 - exp( - vwFogX * ( vwFogX + ${FOG_AIR.toFixed(2)} ) );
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
 * Black offset of the Khronos Neutral curve, the same in the post chain (post/final.js), in the renderer's own
 * curve (the low preset) and in the CPU copy for the stock fog (lighting.js). The published 0.04 squares
 * everything under 0.08: asphalt in the shade, dark setts, black iron and the whole night fell into one black.
 * Photographs of the city keep them apart (docs/style/street.md 9.1); this much still anchors the black point.
 */
export const NEUTRAL_TOE = 0.01;

/**
 * Without the post chain (the low preset) the renderer's own Neutral curve is used: give it the same black
 * offset and dark-hue fix as post/final.js (the stock offset, subtracted from every channel, turns cool dark
 * asphalt navy).
 */
function patchNeutralToe() {
  const src = ShaderChunk.tonemapping_pars_fragment;
  const re = /float offset = x < 0\.08 \? x - 6\.25 \* x \* x : 0\.04;\s*color -= offset;/;
  if (!re.test(src)) return false;
  ShaderChunk.tonemapping_pars_fragment = src.replace(
    re,
    /* glsl */ `const float vwToe = ${NEUTRAL_TOE.toFixed(4)};
	float offset = x < 2.0 * vwToe ? x - x * x / ( 4.0 * vwToe ) : vwToe;
	float vwTop = max( color.r, max( color.g, color.b ) );
	float vwKeepHue = 1.0 - smoothstep( vwToe, 12.0 * vwToe, vwTop );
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

/**
 * The fixed shadow filter: bilinear comparison taps (the hardware's 2 x 2) placed and weighted so that together they
 * are a tent over 5 x 5 (or 3 x 3) texels at every position between the texels. `uv` in shadow map space, `z` the
 * depth to compare, `radius` the softness of the light in texels: above 1.5 the wide filter, else the narrow one.
 */
const SHADOW_FILTER = /* glsl */ `
		// vw: fixed shadow filter, see src/render/sky/patches.js
		float vwShadowTap( sampler2DShadow shadowMap, vec2 base, float u, float v, vec2 texel, float z ) {

			return texture( shadowMap, vec3( base + vec2( u, v ) * texel, z ) );

		}

		float vwShadowFilter( sampler2DShadow shadowMap, vec2 mapSize, vec3 at, float radius ) {

			vec2 texel = 1.0 / mapSize;
			vec2 q = at.xy * mapSize;
			vec2 cell = floor( q + 0.5 );
			vec2 f = q + 0.5 - cell;
			vec2 base = ( cell - 0.5 ) * texel;
			float z = at.z;

			if ( radius > 1.5 ) {

				vec2 w0 = 4.0 - 3.0 * f, w2 = 1.0 + 3.0 * f;
				vec2 o0 = ( 3.0 - 2.0 * f ) / w0 - 2.0, o1 = ( 3.0 + f ) / 7.0, o2 = f / w2 + 2.0;
				float a = w0.x * vwShadowTap( shadowMap, base, o0.x, o0.y, texel, z ) + 7.0 * vwShadowTap( shadowMap, base, o1.x, o0.y, texel, z ) + w2.x * vwShadowTap( shadowMap, base, o2.x, o0.y, texel, z );
				float b = w0.x * vwShadowTap( shadowMap, base, o0.x, o1.y, texel, z ) + 7.0 * vwShadowTap( shadowMap, base, o1.x, o1.y, texel, z ) + w2.x * vwShadowTap( shadowMap, base, o2.x, o1.y, texel, z );
				float c = w0.x * vwShadowTap( shadowMap, base, o0.x, o2.y, texel, z ) + 7.0 * vwShadowTap( shadowMap, base, o1.x, o2.y, texel, z ) + w2.x * vwShadowTap( shadowMap, base, o2.x, o2.y, texel, z );
				return ( w0.y * a + 7.0 * b + w2.y * c ) / 144.0;

			}

			vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f;
			vec2 o0 = ( 2.0 - f ) / w0 - 1.0, o1 = f / w1 + 1.0;
			return ( w0.y * ( w0.x * vwShadowTap( shadowMap, base, o0.x, o0.y, texel, z ) + w1.x * vwShadowTap( shadowMap, base, o1.x, o0.y, texel, z ) )
				+ w1.y * ( w0.x * vwShadowTap( shadowMap, base, o0.x, o1.y, texel, z ) + w1.x * vwShadowTap( shadowMap, base, o1.x, o1.y, texel, z ) ) ) / 16.0;

		}

`;

function patchShadowFilter() {
  const src = ShaderChunk.shadowmap_pars_fragment;
  const fn = 'float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {';
  const taps = /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?shadow = \(\s*texture\( shadowMap,[\s\S]*?\) \* 0\.2;/;
  const at = src.indexOf(fn);
  const m = taps.exec(src);
  if (at < 0 || !m || m.index < at || m[0].length > 1400) return false;
  ShaderChunk.shadowmap_pars_fragment =
    src.slice(0, at) + SHADOW_FILTER.trim() + '\n\n\t\t' + src.slice(at, m.index) +
    'shadow = vwShadowFilter( shadowMap, shadowMapSize, shadowCoord.xyz, shadowRadius );' + src.slice(m.index + m[0].length);
  return true;
}

function patchIbl() {
  const src = ShaderChunk.lights_fragment_maps;
  const line = 'iblIrradiance += getIBLIrradiance( geometryNormal );';
  if (!src.includes(line)) return false;
  ShaderChunk.lights_fragment_maps = src.replace(line, '// vw: the environment map only feeds reflections');
  return true;
}

const f1 = (v) => v.toFixed(1);
/** The share of the sky that is missing where the light of the windows begins (a street 20 m wide between houses of 18 m) and where all of it counts (a well of 10 x 10 m) [E]. */
const YARD_FROM = 0.35;
const YARD_FULL = 0.8;

/**
 * `p` world point, `n` world normal -> what is left of the ambient light.
 * - A wall takes the value of the air `2.2` m before it: its own cells hold what is inside the house. It sees half a sky
 *   at best, and the hemisphere light has reckoned with that already: its share is taken from its own half (not in full: the
 *   foot of a wall on an open street stays a shade deeper than its cornice).
 * - A roof stands in the middle of the cells of its house: it reads higher up, where the air is free.
 * - Light goes from wall to wall, so shade deepens slowly at first: 1 - (1 - v)^1.25.
 * - The windows of a yard count where the houses stand close all round, 6 m up and higher (`u`): the foot of a monument
 *   or of a palace on a square misses half of the sky near the ground, but no windows look at it.
 */
const SKY_PARS = /* glsl */ `
#define VW_SKY_PARS
uniform sampler2D uVwSkyMap;
uniform vec4 uVwSkyBox;
uniform vec4 uVwSkyFade;
uniform vec4 uVwSkyFloor;
uniform vec4 uVwSkyYard;
uniform vec4 uVwSheen;
vec3 vwSkyLeft( vec3 p, vec3 n ) {
	float w = uVwSkyBox.w * ( 1.0 - smoothstep( 0.0, 1.0, ( length( p.xz - uVwSkyFade.xy ) - uVwSkyFade.z ) * uVwSkyFade.w ) );
	if ( ! ( w > 0.0 ) ) return vec3( 1.0 );
	float side = 1.0 - smoothstep( 0.3, 0.8, n.y );
	float y = p.y + 10.0 * ( 1.0 - side ) * smoothstep( 3.0, 10.0, p.y );
	vec4 s = textureLod( uVwSkyMap, ( p.xz + n.xz * ( 2.2 * side ) - uVwSkyBox.xy ) * uVwSkyBox.z, 0.0 );
	float u = mix( s.g, s.b, clamp( ( y - ${f1(SLICES[1])} ) / ${f1(SLICES[2] - SLICES[1])}, 0.0, 1.0 ) );
	u = mix( u, s.a, clamp( ( y - ${f1(SLICES[2])} ) / ${f1(SLICES[3] - SLICES[2])}, 0.0, 1.0 ) );
	u = mix( u, 1.0, clamp( ( y - ${f1(SLICES[3])} ) / 12.0, 0.0, 1.0 ) );
	float v = mix( s.r, u, clamp( ( y - ${f1(SLICES[0])} ) / ${f1(SLICES[1] - SLICES[0])}, 0.0, 1.0 ) );
	float d = 1.0 - min( v * ( 1.0 + 0.6 * side ), 1.0 );
	vec3 left = mix( vec3( 1.0 ), uVwSkyFloor.rgb, d * sqrt( sqrt( d ) ) );
	return mix( vec3( 1.0 ), left + uVwSkyYard.rgb * smoothstep( ${YARD_FROM.toFixed(2)}, ${YARD_FULL.toFixed(2)}, 1.0 - u * ( 1.0 + 0.6 * side ) ), w );
}
`;

function patchSky() {
  const pars = ShaderChunk.lights_pars_begin;
  const begin = ShaderChunk.lights_fragment_begin;
  const maps = ShaderChunk.lights_fragment_maps;
  const hemi = /irradiance \+= getHemisphereLightIrradiance\( hemisphereLights\[ i \], geometryNormal \);\s*\}\s*#pragma unroll_loop_end\s*#endif/;
  if (!hemi.test(begin) || !begin.includes('vec3 geometryPosition = - vViewPosition;') || !maps.includes('radiance += iblRadiance;')) return false;
  if (!pars.includes('struct HemisphereLight')) return false;
  ShaderChunk.lights_pars_begin = pars + SKY_PARS;
  ShaderChunk.lights_fragment_begin = begin.replace(
    hemi,
    (m) => `${m}

	// vw: what the houses leave of the sky, see src/render/sky/patches.js
	vec3 vwSky = vec3( 1.0 );
	if ( uVwSkyBox.w > 0.0 ) {

		vwSky = vwSkyLeft( ( geometryPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix ), geometryNormal * mat3( viewMatrix ) );
		irradiance *= vwSky;

	}`,
  );
  // rough surfaces take their reflection from all over the sky; glass and water keep theirs, which has a direction
  ShaderChunk.lights_fragment_maps = maps.replace(
    'radiance += iblRadiance;',
    `radiance += iblRadiance;
	#if defined( STANDARD ) && defined( VW_SKY_PARS )
		if ( uVwSkyBox.w > 0.0 ) radiance *= mix( vec3( 1.0 ), min( vwSky, vec3( 1.0 ) ), material.roughness ); // (above 1: the windows of a yard)
	#endif`,
  );
  const end = ShaderChunk.lights_fragment_end;
  if (end.includes('RE_IndirectSpecular( radiance')) {
    ShaderChunk.lights_fragment_end = `${end}
#if defined( STANDARD ) && defined( VW_SKY_PARS ) && defined( RE_IndirectDiffuse ) && defined( RE_IndirectSpecular )
	// vw: the low sky thrown back by the ground at a glancing angle, see SHEEN in src/render/sky/patches.js
	// (a material that knows its surface better names its share as VW_SHEEN_GAIN: grass and earth drink the rain, groundShader.js)
	#ifndef VW_SHEEN_GAIN
		#define VW_SHEEN_GAIN 1.0
	#endif
	if ( uVwSheen.a > 0.0 ) {

		float vwUp = smoothstep( 0.7, 0.95, dot( geometryNormal, viewMatrix[ 1 ].xyz ) );
		float vwGlance = 1.0 - clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 );
		float vwGlance2 = vwGlance * vwGlance;
		reflectedLight.indirectSpecular += uVwSheen.rgb * min( vwSky, vec3( 1.0 ) ) * ( vwUp * vwGlance2 * vwGlance2 * vwGlance * ( 0.35 + 0.65 * material.roughness ) * VW_SHEEN_GAIN );

	}
#endif
`;
  }
  for (const name of Object.keys(skyUniforms)) {
    UniformsLib.lights[name] = skyUniforms[name];
    for (const id of Object.keys(ShaderLib)) {
      const lib = ShaderLib[id];
      if (lib && lib.uniforms && lib.uniforms.ambientLightColor) lib.uniforms[name] = skyUniforms[name];
    }
  }
  return true;
}

/**
 * Apply the patches (idempotent). Call before the first frame.
 * @returns {{applied: boolean, cascades: boolean, fog: boolean, noIblDiffuse: boolean, neutralToe: boolean, safeNormal: boolean, shadowFilter: boolean, skyVisibility: boolean}}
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
  try {
    patchState.shadowFilter = patchShadowFilter();
  } catch (err) {
    patchState.shadowFilter = false;
  }
  try {
    patchState.skyVisibility = patchSky();
  } catch (err) {
    patchState.skyVisibility = false;
  }
  if (!patchState.cascades) console.warn('[lighting] the light loop of this three.js version is not the expected one: single shadow map only');
  if (!patchState.fog) console.warn('[lighting] the fog chunks of this three.js version are not the expected ones: stock fog');
  return patchState;
}
