/**
 * The last step of the image: exposure, tone mapping, a restrained grade and a faint vignette, as one
 * `postprocessing` Effect (merged into the same shader as the bloom that comes before it).
 *
 * Input: linear, scene-referred colour (the half-float frame of the composer, bloom already added).
 * Output: linear display-referred colour in 0..1; the composer's last pass encodes it to sRGB and dithers.
 *
 * - exposure: `uExposure` = the user's `render.exposure` x the automatic `env.exposure` (post.js smooths it);
 * - tone mapping: the same curves three.js offers (`render.toneMapping`: neutral, aces, agx, none), written
 *   out here so the chain does not depend on renderer uniforms; the black offset of the neutral curve (`uToe`)
 *   eases off under a dark sky so that the night keeps its shadows instead of crushing them;
 * - grade (`uGrade` 0..1): a gentle S-curve around middle grey, slightly cooler shadows and warmer highlights,
 *   and the night vision of the eye: under a dark sky the dim parts of the picture lose colour and drift
 *   towards blue (Purkinje shift) while lamps and lit windows keep theirs;
 * - vignette (`uVignette`): darkens the corners by a few per cent, like a lens.
 */
import { Effect } from 'postprocessing';
import { Uniform, Vector3 } from 'three';

/** Tone mapping curves by name; the values are the `uMode` of the shader. */
export const TONE_MODES = Object.freeze({ none: 0, neutral: 1, aces: 2, agx: 3 });

const FRAG = /* glsl */ `
uniform float exposure;
uniform float mode;
uniform float grade;
uniform float night;
uniform float vignette;
uniform float toe;
uniform vec3 shadowTint;
uniform vec3 highlightTint;

const mat3 VW_REC2020_TO_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 VW_SRGB_TO_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);

// Khronos PBR Neutral with an adjustable black offset ('toe'; 0.04 is the published curve). The stock toe
// crushes everything under 0.08 quadratically, which turns a lamp-lit street into black: the night uses less.
// The published curve subtracts the offset from every channel, which multiplies the hue of dark colours
// (slightly cool asphalt in the shade turns navy): in the dark range the offset is taken in proportion to each
// channel instead. Greys and bright colours follow the published curve exactly.
vec3 tmNeutral( vec3 color, float toe ) {
	const float startCompression = 0.8 - 0.04;
	const float desaturation = 0.15;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 2.0 * toe ? x - x * x / ( 4.0 * toe ) : toe;
	float top = max( color.r, max( color.g, color.b ) );
	float keepHue = 1.0 - smoothstep( toe, 4.0 * toe, top );
	color -= offset * mix( vec3( 1.0 ), color / max( top, 1e-6 ), keepHue );
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < startCompression ) return color;
	float d = 1.0 - startCompression;
	float newPeak = 1.0 - d * d / ( peak + d - startCompression );
	color *= newPeak / peak;
	float g = 1.0 - 1.0 / ( desaturation * ( peak - newPeak ) + 1.0 );
	return mix( color, vec3( newPeak ), g );
}

vec3 tmAcesFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}

vec3 tmAces( vec3 color ) {
	const mat3 inputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),
		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 outputMat = mat3(
		vec3( 1.60475, - 0.10208, - 0.00327 ),
		vec3( - 0.53108, 1.10813, - 0.07276 ),
		vec3( - 0.07367, - 0.00605, 1.07602 )
	);
	color = inputMat * ( color / 0.6 );
	color = tmAcesFit( color );
	return clamp( outputMat * color, 0.0, 1.0 );
}

vec3 tmAgxContrast( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}

vec3 tmAgx( vec3 color ) {
	const mat3 insetMat = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 outsetMat = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float minEv = - 12.47393;
	const float maxEv = 4.026069;
	color = insetMat * ( VW_SRGB_TO_REC2020 * color );
	color = clamp( ( log2( max( color, 1e-10 ) ) - minEv ) / ( maxEv - minEv ), 0.0, 1.0 );
	color = outsetMat * tmAgxContrast( color );
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	return clamp( VW_REC2020_TO_SRGB * color, 0.0, 1.0 );
}

float gradeLuma( vec3 c ) {
	return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
}

void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {

	vec3 c = max( inputColor.rgb, vec3( 0.0 ) ) * exposure;

	// Night vision, before the curve: dim light loses its colour and turns bluish; lit things keep theirs.
	if ( night > 0.001 ) {
		float l = gradeLuma( c );
		float scot = night * ( 1.0 - smoothstep( 0.015, 0.22, l ) );
		c = mix( c, vec3( l ) * vec3( 0.86, 0.96, 1.16 ), scot * 0.55 );
	}

	if ( mode > 2.5 ) c = tmAgx( c );
	else if ( mode > 1.5 ) c = tmAces( c );
	else if ( mode > 0.5 ) c = tmNeutral( c, toe );
	else c = clamp( c, 0.0, 1.0 );

	if ( grade > 0.001 ) {
		// Work in a perceptual space (gamma 2.2 is close enough here) so the curve pivots on middle grey.
		vec3 p = pow( max( c, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
		float l = gradeLuma( p );
		// Gentle S-curve: deeper darks, the same middle, slightly firmer highlights.
		vec3 s = p * p * ( 3.0 - 2.0 * p );
		p = mix( p, s, 0.16 * grade );
		// Split toning: cool shade, warm light, both very faint.
		float wShadow = 1.0 - smoothstep( 0.05, 0.45, l );
		float wLight = smoothstep( 0.5, 0.95, l );
		p += ( shadowTint * wShadow + highlightTint * wLight ) * grade;
		// A little more colour in the mid tones (the city is pastel; keep it, do not shout).
		float l2 = gradeLuma( p );
		p = mix( vec3( l2 ), p, 1.0 + 0.06 * grade );
		c = pow( clamp( p, 0.0, 1.0 ), vec3( 2.2 ) );
	}

	if ( vignette > 0.001 ) {
		vec2 q = uv - 0.5;
		float v = 1.0 - vignette * smoothstep( 0.18, 0.75, dot( q, q ) * 2.2 );
		c *= v;
	}

	outputColor = vec4( c, 1.0 );

}
`;

const SANITIZE = /* glsl */ `
uniform float maxValue;

void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {

	vec3 c = inputColor.rgb;
	// One NaN or infinite pixel from any material would be spread over the whole frame by the bloom.
	if ( any( isnan( c ) ) || any( isinf( c ) ) ) c = vec3( 0.0 );
	c = max( c, vec3( 0.0 ) );
	// Nothing needs to be brighter than this to read as white after tone mapping; capping it keeps a
	// single over-bright emitter (a signal, a lamp seen from below) from flooding its surroundings with bloom.
	float m = max( c.r, max( c.g, c.b ) );
	if ( m > maxValue ) c *= maxValue / m;
	outputColor = vec4( c, 1.0 );

}
`;

/**
 * Cleans the HDR frame before bloom and ambient occlusion read it: NaN and infinities become black, and the
 * brightest channel is capped at `maxValue` (in scene units; post.js sets it to 16 / exposure).
 */
export class SanitizeEffect extends Effect {
  constructor() {
    super('VwSanitizeEffect', SANITIZE, { uniforms: new Map([['maxValue', new Uniform(16)]]) });
  }
}

/** Exposure, tone mapping, grade, vignette. */
export class FinalEffect extends Effect {
  constructor() {
    super('VwFinalEffect', FRAG, {
      uniforms: new Map([
        ['exposure', new Uniform(1)],
        ['mode', new Uniform(TONE_MODES.neutral)],
        ['grade', new Uniform(1)],
        ['night', new Uniform(0)],
        ['vignette', new Uniform(0.12)],
        ['toe', new Uniform(0.04)],
        // Offsets in display space, at full grade: cool shade, warm light.
        ['shadowTint', new Uniform(new Vector3(-0.006, 0.0, 0.012))],
        ['highlightTint', new Uniform(new Vector3(0.010, 0.004, -0.008))],
      ]),
    });
  }
}
