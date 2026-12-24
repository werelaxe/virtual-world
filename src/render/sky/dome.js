/**
 * The sky dome: gradient with the glow under the sun, sun disc and aureole, moon, stars, two cloud layers and
 * the horizon haze. One draw call, shaded only where the sky is visible (it is drawn at the far plane after
 * the opaque world).
 *
 * Shader chunks for other systems (reflections in water and glass, far LOD, particles):
 *
 * - `#include <vw_sky>` gives `vec3 vwSkyGradient(dir, zenith, horizon, horizonSun, glow, shape, sunDir)`:
 *   the sky colour without clouds, sun and haze for explicit colours;
 * - `#include <vw_sky_env>` declares the shared uniforms `uSkyZenith, uSkyHorizon, uSkyHorizonSun, uSkyGlow,
 *   uSkyShape, uSunDir` (take the objects from `ctx.env.uniforms`) and gives `vec3 vwSkyColor(vec3 dir)`: the
 *   sky as it is right now, cloud cover included, in linear scene-referred light (`dir` is a unit vector in
 *   world space; below the horizon it returns the horizon colour).
 */
import { BackSide, BoxGeometry, Matrix3, Mesh, ShaderMaterial, Vector3, Vector4 } from 'three';
import { defineChunk } from '../../core/shader.js';
import { fogUniforms } from './patches.js';

/** Scale height of the haze seen against the sky, metres (estimate: tuned so the skyline melts). */
export const HAZE_HEIGHT = 700;

const SKY_CHUNK = /* glsl */ `
vec3 vwSkyGradient( vec3 d, vec3 zen, vec3 hor, vec3 horSun, vec3 glow, vec4 shape, vec3 sunDir ) {
	float y = clamp( d.y, 0.0, 1.0 );
	// clamped: opposite the sun the rounded dot can be a hair under -1, and pow() of a negative is NaN on Metal/D3D
	float az = clamp( dot( normalize( d.xz + vec2( 1e-5 ) ), normalize( sunDir.xz + vec2( 1e-5 ) ) ) * 0.5 + 0.5, 0.0, 1.0 );
	float azw = pow( az, shape.z );
	vec3 c = mix( zen, mix( hor, horSun, azw ), pow( 1.0 - y, shape.x ) );
	return mix( c, glow, pow( 1.0 - y, shape.y ) * azw * azw * shape.w );
}
`;

const SKY_ENV_CHUNK = /* glsl */ `
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyHorizonSun;
uniform vec3 uSkyGlow;
uniform vec4 uSkyShape;
uniform vec3 uSunDir;
#include <vw_sky>
vec3 vwSkyColor( vec3 d ) {
	return vwSkyGradient( d, uSkyZenith, uSkyHorizon, uSkyHorizonSun, uSkyGlow, uSkyShape, uSunDir );
}
`;

let chunksDefined = false;
/** Register the shared sky chunks (idempotent). */
export function defineSkyChunks() {
  if (chunksDefined) return;
  chunksDefined = true;
  defineChunk('vw_sky', SKY_CHUNK);
  defineChunk('vw_sky_env', SKY_ENV_CHUNK);
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = position;
	vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
	gl_Position = p.xyww;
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
uniform vec3 uMoonDir;
uniform vec3 uSunDisc;
uniform vec3 uSunAureole;
uniform vec3 uMoonDisc;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudHigh;
uniform vec3 uCloudFlat;
uniform vec4 uCloud;     // x cover, y overcast, z direct sun through the cloud, w how much the sun lights it
uniform vec4 uCloudMove; // xy offset of the low layer, zw of the high layer
uniform vec4 uVwFogA;
uniform vec4 uVwFogB;
uniform vec4 uVwFogC;
uniform vec4 uHaze;      // x fog density, y scale height, z stars 0..1, w noctilucent clouds 0..1
uniform mat3 uStarRot;
uniform float uTime;

#include <common>
#include <vw_noise>
#include <vw_sky>

#define CLOUD_STEPS 6

float skyFbm3( vec2 p ) {
	float s = 0.5 * vwNoise2( p );
	p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
	s += 0.25 * vwNoise2( p );
	p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
	s += 0.125 * vwNoise2( p );
	return s / 0.875;
}

// Noise whose octaves fade out where they fall under the pixel (fw: footprint of p), so that nothing crawls
// towards the horizon.
float skyFbmL( vec2 p, float fw, int octaves, float gain ) {
	float a = 0.5;
	float s = 0.0;
	float t = 0.0;
	float f = fw;
	for ( int i = 0; i < octaves; i ++ ) {
		float w = 1.0 - smoothstep( 0.35, 1.0, f );
		s += a * ( w > 0.0 ? mix( 0.5, vwNoise2( p ), w ) : 0.5 );
		t += a;
		p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
		a *= gain;
		f *= 2.0;
	}
	return s / t;
}

// Billows: noise whose valleys are creases and whose tops are round, as the heads of a cumulus are. 0..1, mean about 0.45.
float skyBillow( vec3 p, float fw ) {
	float a = 0.55;
	float s = 0.0;
	float t = 0.0;
	const mat3 turn = mat3( 0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64 );
	p = turn * p;
	for ( int i = 0; i < 4; i ++ ) {
		float w = 1.0 - smoothstep( 0.35, 1.0, fw );
		s += a * ( w > 0.0 ? mix( 0.4, abs( 2.0 * vwNoise3( p ) - 1.0 ) * 1.25, w ) : 0.4 );
		t += a;
		p = turn * p * 2.17 + 11.3;
		a *= 0.55;
		fw *= 2.17;
	}
	return s / t;
}

/*
 * A row of cumulus that stands round the horizon at the distance dist (km), seen from the side: a flat base at 1.2 km,
 * rounded heads over it. The heaps overhead are cut out of a plane in the main code; towards the horizon that plane is
 * seen edge on, and its cuts came out as thin horizontal slices.
 * dir: unit azimuth of the ray, tanEl: tangent of its elevation, foot: size of the pixel there (tangent).
 * Returns x how much it covers, y how much of the sunlight it sends back (0..1).
 */
vec2 skyRow( vec2 dir, float tanEl, float foot, float dist, vec2 off, float cover, vec2 toSun, float azSun ) {
	float v = tanEl * dist - 1.2;      // km over the base
	if ( v < -0.15 || v > 1.9 ) return vec2( 0.0 );
	vec2 q = dir * dist;               // km
	float mass = vwNoise2( q * 0.42 + off + dist ) * 0.65 + vwNoise2( q * 0.95 + off * 2.0 + 31.0 ) * 0.35;
	mass = ( mass - ( 0.74 - 0.5 * cover ) ) * 3.4;
	if ( mass <= 0.0 ) return vec2( 0.0 );
	mass = min( mass, 1.35 );
	float fw = foot * dist * 1.5;
	vec3 p = vec3( q.x, v * 1.15, q.y ) * 1.5 + vec3( off.x, 0.0, off.y ) + dist * 0.7;
	float b = skyBillow( p, fw );
	float over = mass * 0.9 - v * 0.8 + ( b - 0.45 ) * 0.64;
	float al = smoothstep( 0.0, 0.13 + fw * 0.15, over ) * smoothstep( -0.05, 0.05 + foot * dist, v + ( b - 0.45 ) * 0.14 ) * smoothstep( 0.0, 0.25, mass );
	if ( al <= 0.0 ) return vec2( 0.0 );
	// how much less cloud there is towards the light: the side of each head that is turned to it
	vec2 side = vec2( -dir.y, dir.x );
	float sl = dot( side, toSun );
	vec3 l = normalize( vec3( side.x * sl, 0.75, side.y * sl ) ) * 0.24;
	float b2 = skyBillow( p + l * 1.5 * vec3( 1.0, 1.15, 1.0 ), fw );
	float turned = ( b - b2 ) * 0.75 + l.y * 0.8;
	float lit = 0.1 + 0.62 * smoothstep( 0.0, 0.75, v + ( b - 0.45 ) * 0.5 ) + 1.15 * turned;
	// against the sun one looks at the shaded flank, its thin rim glowing
	lit = mix( lit, lit * 0.66 + 0.06 + 0.26 * exp( -max( over, 0.0 ) * 4.5 ), azSun * azSun );
	return vec2( al, clamp( lit, 0.0, 1.0 ) );
}

// Fibres of cirrus: noise stretched along the angle ang, bent by a slow warp.
float skyFibres( vec2 p, float ang, float seed, float fw ) {
	float ca = cos( ang );
	float sa = sin( ang );
	vec2 q = vec2( ( ca * p.x - sa * p.y ) * 1.6, ( sa * p.x + ca * p.y ) * 2.5 ) + seed;
	q += ( vec2( vwNoise2( q * 0.55 + 7.0 ), vwNoise2( q * 0.55 + 29.0 ) ) - 0.5 ) * 2.6;
	return skyFbmL( q, fw * 2.5, 4, 0.55 );
}

vec3 skyFog( vec3 d ) {
	float az = clamp( dot( normalize( d.xz + vec2( 1e-4 ) ), uVwFogC.xy ) * 0.5 + 0.5, 0.0, 1.0 );
	return mix( uVwFogA.rgb, uVwFogB.rgb, pow( az, uVwFogB.a ) * uVwFogC.z );
}

void main() {
	vec3 d = normalize( vDir );
	float y = d.y;
	float above = smoothstep( -0.01, 0.02, y );
	vec3 sunH = vec3( uSunDir.x, 0.0, uSunDir.z );

	vec3 col = vwSkyGradient( d, uZenith, uHorizon, uHorizonSun, uGlow, uShape, uSunDir );

	float sd = max( dot( d, uSunDir ), 0.0 );
	float sd2 = sd * sd;
	float sd8 = sd2 * sd2 * sd2 * sd2;
	float sd64 = pow( sd8, 8.0 );
	vec3 aureole = uSunAureole * ( 0.22 * sd8 + 0.7 * sd64 + 2.2 * pow( sd64, 8.0 ) );

	float cloudLow = 0.0;
	float cloudHigh = 0.0;
	vec3 lowCol = uCloudFlat;

	#ifdef SKY_CLOUDS
	// Footprint of the pixel on the cloud planes, taken outside the branch (inside one it is undefined).
	vec2 footLow = fwidth( d.xz / ( max( y, 0.0 ) + 0.1 ) );
	vec2 footHigh = fwidth( d.xz / ( max( y, 0.0 ) + 0.3 ) );
	float footRow = max( fwidth( y ), length( fwidth( d ) ) );
	if ( y > -0.02 ) {

		float yy = max( y, 0.0 );

		// High layer: patches of fibres that keep the light long after the ground has lost it. Two directions cross
		// at a wide angle, each in its own patches: one direction alone lines up into shafts under its vanishing point.
		vec2 ph = d.xz / ( yy + 0.3 ) * 1.15 + uCloudMove.zw;
		float pt = skyFbm3( ph * 0.45 + 3.1 );
		float highAmount = 0.2 + 0.8 * smoothstep( 0.08, 0.5, uCloud.x );
		float patches = smoothstep( 0.4, 0.66, pt );
		if ( patches > 0.0 ) {
			float fh = max( footHigh.x, footHigh.y ) * 1.15;
			float sel = smoothstep( 0.42, 0.58, vwNoise2( ph * 0.7 + 51.0 ) );
			float nh = 0.0;
			if ( sel < 0.999 ) nh += ( 1.0 - sel ) * skyFibres( ph, 0.35, 0.0, fh );
			if ( sel > 0.001 ) nh += sel * skyFibres( ph, 1.75, 41.0, fh );
			cloudHigh = smoothstep( 0.3, 0.95, nh * 0.6 + pt * 0.4 ) * patches * 0.3 * highAmount * above * ( 0.35 + 0.65 * smoothstep( 0.05, 0.35, yy ) ) * ( 1.0 - 0.35 * smoothstep( 0.5, 1.0, yy ) );
		}

		// Low layer: heaps with a flat grey base and domed, sunlit sides, seen from below. The noise is a height over
		// the base; the ray climbs through it in a few steps, so between two heaps one sees the lit flank of the far
		// one. As the cover grows the heaps flatten and close into a deck.
		vec2 pb = d.xz / ( yy + 0.1 ) * 1.35;
		vec2 off = uCloudMove.xy;
		vec2 warp = ( vec2( vwNoise2( ( pb + off ) * 0.6 + 9.7 ), vwNoise2( ( pb + off ) * 0.6 + 31.9 ) ) - 0.5 ) * 0.55;
		float fl = max( footLow.x, footLow.y ) * 1.35 * 4.0;
		float th = 0.745 - 0.41 * uCloud.x;
		float heap = 1.0 - uCloud.y;
		vec2 toSun = normalize( uSunDir.xz + vec2( 1e-4 ) );
		float azSun = clamp( dot( normalize( d.xz + vec2( 1e-4 ) ), toSun ) * 0.5 + 0.5, 0.0, 1.0 );
		float trans = 1.0;
		float light = 0.0;
		float prev = -1.0;
		float enter = -1.0;
		// the plane carries the heaps overhead, the rows below stand round the lower half of the sky (a deck reaches down to it)
		float plane = mix( smoothstep( 0.36, 0.56, yy ), 1.0, smoothstep( 0.0, 0.5, uCloud.y ) );
		if ( plane > 0.0 ) for ( int i = 0; i < CLOUD_STEPS; i ++ ) {
			float t = ( float( i ) + 0.5 ) / float( CLOUD_STEPS );
			vec2 p = pb * ( 1.0 + 0.27 * t * ( 1.0 - 0.8 * uCloud.y ) ) + off + warp;
			vec2 p2 = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
			float big = 0.62 * vwNoise2( p ) + 0.38 * vwNoise2( p2 );
			float rise = ( 0.17 * t * t + 0.02 * t ) * heap;
			float over = big * 0.72 + 0.28 - th - rise;
			// how deep in the heap the ray is before the fine shape: tells where between two steps it came in, so that
			// the steps leave no contour lines
			float deep = over - 0.14;
			if ( over <= 0.0 ) enter = -1.0;
			if ( over > 0.0 ) {
				float det = skyFbmL( mat2( 1.6, 1.2, -1.2, 1.6 ) * p2 + 17.3, fl, 4, 0.55 );
				over += ( det - 1.0 ) * 0.28;
				float al = smoothstep( 0.0, mix( 0.13 + 0.05 * t, 0.3, uCloud.y ), over );
				if ( al > 0.0 ) {
					// lit by the height at which the ray came into the heap, a little by how high it is now
					if ( enter < 0.0 ) enter = t - ( i > 0 ? ( prev < 0.0 ? clamp( deep / max( deep - prev, 1e-4 ), 0.0, 1.0 ) : 1.0 ) / float( CLOUD_STEPS ) : 0.0 );
					float h = mix( enter, t, 0.35 );
					float lit = smoothstep( 0.0, 0.52, h * ( 0.45 + 1.1 * det ) + ( det - 0.5 ) * 0.4 );
					// towards the sun one looks at the shaded flanks
					lit = mix( lit, lit * 0.6 + 0.08, azSun );
					// The underside is not one grey: light comes through it, the more the thinner it is, fading from
					// the edge into the middle of the heap, and its hollows are lighter than its bulges.
					float thin = exp( -max( over, 0.0 ) * 7.0 );
					lit = max( lit, thin * ( 0.55 + 0.3 * azSun ) + ( 1.0 - t ) * ( 0.12 + 0.8 * ( det - 0.5 ) ) );
					light += trans * al * lit;
					trans *= 1.0 - al;
					if ( trans < 0.02 ) break;
				}
			}
			prev = deep;
		}
		float thick = ( 1.0 - trans ) * plane;
		float lit = light / max( 1.0 - trans, 1e-3 );
		if ( yy < 0.72 && uCloud.y < 0.5 ) {
			float ch = max( sqrt( max( 1.0 - yy * yy, 0.0 ) ), 1e-3 );
			vec2 rd = normalize( d.xz + vec2( 1e-5 ) );
			float rows = ( 1.0 - smoothstep( 0.0, 0.5, uCloud.y ) ) * ( 1.0 - smoothstep( 0.55, 0.72, yy ) );
			float back = 1.0 - thick;
			float sum = lit * thick;
			float cov = thick;
			for ( int i = 0; i < 5; i ++ ) {
				// km: 4.2, 7, 11.6, 19, 32
				vec2 r = skyRow( rd, yy / ch, footRow, 4.2 * pow( 1.66, float( i ) ), off, uCloud.x, toSun, azSun );
				r.x *= rows;
				sum += back * r.x * r.y;
				cov += back * r.x;
				back *= 1.0 - r.x;
				if ( back < 0.02 ) break;
			}
			lit = sum / max( cov, 1e-3 );
			thick = cov;
		}
		// A full cover is a closed deck: no blue holes, only the swells of its underside.
		cloudLow = max( thick, smoothstep( 0.8, 0.97, uCloud.x ) ) * above;

		if ( cloudLow > 0.002 ) {

			if ( uCloud.y > 0.001 ) {
				// A deck has no sides: slow swells and soft rolls of lighter and darker grey instead, and it is darker
				// overhead than towards the horizon (life.md §9.3: #A9AEB4 / #C2C5C8).
				vec2 pd = pb * 0.62 + off;
				float swell = skyFbm3( pd * 0.8 + 5.0 );
				float rolls = skyFbm3( mat2( 0.8, 0.6, - 0.6, 0.8 ) * pd * vec2( 1.8, 1.0 ) + 11.0 );
				float deck = smoothstep( 0.22, 0.78, swell * 0.62 + rolls * 0.38 );
				lit = mix( lit, 0.12 + 0.88 * deck * ( 0.55 + 0.45 * ( 1.0 - thick * 0.6 ) ), uCloud.y );
			}
			lowCol = mix( uCloudShade, uCloudLit, clamp( lit, 0.0, 1.0 ) );
			lowCol *= 1.0 - 0.36 * smoothstep( 0.08, 0.85, yy ) * uCloud.y;
			// Thin edges let the sun through: the silver lining, and the bright patch where the sun stands.
			lowCol += uSunAureole * ( 1.6 * sd8 * ( 1.0 - smoothstep( 0.5, 1.0, thick ) ) + 0.5 * sd2 * sd2 * uCloud.y ) * uCloud.w;

		}

	}
	#else
	// No cloud shapes on this quality level: the cover only greys the sky evenly.
	cloudLow = smoothstep( 0.25, 1.0, uCloud.x ) * above;
	#endif

	// Stars and the moon stand behind every cloud.
	float clearView = ( 1.0 - cloudLow ) * ( 1.0 - cloudHigh );
	if ( uHaze.z > 0.003 && y > 0.0 ) {
		vec3 q = ( uStarRot * d ) * 170.0;
		vec3 id = floor( q );
		vec3 f = fract( q ) - 0.5;
		float h = vwHash13( id );
		vec3 off = ( vec3( vwHash13( id + 7.1 ), vwHash13( id + 13.7 ), vwHash13( id + 23.3 ) ) - 0.5 ) * 0.7;
		float px = max( length( fwidth( q ) ) * 0.75, 0.055 );
		float b = smoothstep( 0.9952, 1.0, h );
		b = max( b - ( 1.0 - uHaze.z ) * 0.8, 0.0 );
		float tw = 0.8 + 0.2 * sin( uTime * ( 2.0 + 4.0 * h ) + h * 90.0 );
		float core = 1.0 - smoothstep( 0.0, px, length( f - off ) );
		vec3 tint = mix( vec3( 1.0, 0.86, 0.72 ), vec3( 0.75, 0.86, 1.0 ), vwHash13( id + 3.3 ) );
		col += tint * b * core * tw * 2.4 * ( 0.055 / px ) * ( 0.3 + 0.7 * uHaze.z ) * clearView * smoothstep( 0.08, 0.5, y ); // the haze of the city hides them low over the roofs
	}
	float md = dot( d, uMoonDir );
	if ( md > 0.99 && uMoonDisc.g > 0.001 ) {
		vec3 mu = normalize( cross( uMoonDir, vec3( 0.0, 1.0, 0.0 ) ) );
		vec3 mv = cross( mu, uMoonDir );
		vec2 mq = vec2( dot( d, mu ), dot( d, mv ) ) / 0.0085;
		float mr = length( mq );
		float disc = 1.0 - smoothstep( 0.93, 1.0, mr );
		float seas = 0.62 + 0.38 * smoothstep( 0.35, 0.6, skyFbm3( mq * 1.3 + 4.0 ) );
		float limb = 0.75 + 0.25 * sqrt( max( 1.0 - mr * mr, 0.0 ) );
		col = mix( col, uMoonDisc * seas * limb, disc * clearView );
		col += uMoonDisc * 0.05 * pow( max( md, 0.0 ), 3000.0 ) * ( 1.0 - disc ) * ( 0.3 + 0.7 * clearView );
	}

	// Noctilucent clouds: electric-blue threads low over the glow on some White Nights.
	if ( uHaze.w > 0.003 ) {
		float az = clamp( dot( normalize( d.xz + vec2( 1e-4 ) ), normalize( sunH.xz + vec2( 1e-4 ) ) ) * 0.5 + 0.5, 0.0, 1.0 );
		float band = smoothstep( 0.04, 0.1, y ) * ( 1.0 - smoothstep( 0.2, 0.36, y ) ) * pow( az, 3.0 );
		vec2 pn = vec2( atan( d.x, -d.z ) * 9.0, y * 46.0 );
		float r1 = 1.0 - abs( 2.0 * skyFbm3( pn + vec2( 0.0, skyFbm3( pn * 0.4 ) * 3.0 ) ) - 1.0 );
		col += vec3( 0.5, 0.72, 1.0 ) * 0.34 * pow( max( r1, 0.0 ), 5.0 ) * band * uHaze.w * clearView;
	}

	// The sun: disc and aureole, dimmed by what is in front of them.
	float disc = smoothstep( 0.999955, 0.999975, dot( d, uSunDir ) ) * above;
	float sunThrough = ( 1.0 - cloudLow ) * ( 1.0 - 0.6 * cloudHigh );
	col += aureole * ( 0.25 + 0.75 * sunThrough ) * smoothstep( -0.06, 0.04, y );
	col += uSunDisc * disc * sunThrough;

	// Clouds over it all.
	vec3 highCol = uCloudHigh + uSunAureole * 0.6 * sd8;
	col = mix( col, highCol, cloudHigh );
	col = mix( col, lowCol, cloudLow );

	// The air between: towards the horizon everything dissolves in the colour the fog gives distant houses.
	float path = uHaze.x * uHaze.y / max( y + 0.012, 0.012 );
	float haze = 1.0 - exp( - path * path );
	col = mix( col, skyFog( d ), haze );

	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragColor.rgb += ( vwHash12( gl_FragCoord.xy ) - 0.5 ) / 255.0;
}
`;

/**
 * @typedef {Object} SkyDome
 * @property {Mesh} mesh
 * @property {ShaderMaterial} material
 * @property {(a: import('./atmosphere.js').Atmosphere, ctx: object, opts: {density: number, noctilucent: number}) => void} update
 * @property {(on: boolean) => void} setClouds
 * @property {() => void} dispose
 */

/**
 * Build the dome.
 * @param {import('../../core/env.js').Env} env
 * @param {{clouds?: boolean}} [opts]
 * @returns {SkyDome}
 */
export function createSkyDome(env, opts = {}) {
  defineSkyChunks();
  const v3 = () => ({ value: new Vector3() });
  const uniforms = {
    uZenith: v3(),
    uHorizon: v3(),
    uHorizonSun: v3(),
    uGlow: v3(),
    uShape: { value: new Vector4(3, 5, 1.5, 0) },
    uSunDir: env.uniforms.uSunDir,
    uMoonDir: env.uniforms.uMoonDir,
    uSunDisc: v3(),
    uSunAureole: v3(),
    uMoonDisc: v3(),
    uCloudLit: v3(),
    uCloudShade: v3(),
    uCloudHigh: v3(),
    uCloudFlat: v3(),
    uCloud: { value: new Vector4(0.3, 0, 1, 1) },
    uCloudMove: { value: new Vector4(0, 0, 0, 0) },
    uVwFogA: fogUniforms.uVwFogA,
    uVwFogB: fogUniforms.uVwFogB,
    uVwFogC: fogUniforms.uVwFogC,
    uHaze: { value: new Vector4(0.00012, HAZE_HEIGHT, 0, 0) },
    uStarRot: { value: new Matrix3() },
    uTime: env.uniforms.uTime,
  };
  const material = new ShaderMaterial({
    name: 'sky-dome',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: opts.clouds === false ? {} : { SKY_CLOUDS: 1 },
    side: BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
  mesh.name = 'sky-dome';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // Last of the opaque objects: the depth test then rejects every pixel the world already covers.
  mesh.renderOrder = 100000;

  let lastElapsed = -1;
  const set = (u, a) => u.value.set(a[0], a[1], a[2]);

  return {
    mesh,
    material,
    setClouds(on) {
      const has = material.defines.SKY_CLOUDS !== undefined;
      if (!!on === has) return;
      if (on) material.defines.SKY_CLOUDS = 1;
      else delete material.defines.SKY_CLOUDS;
      material.needsUpdate = true;
    },
    update(a, ctx, o) {
      set(uniforms.uZenith, a.zenith);
      set(uniforms.uHorizon, a.horizon);
      set(uniforms.uHorizonSun, a.horizonSun);
      set(uniforms.uGlow, a.glow);
      uniforms.uShape.value.set(a.shape[0], a.shape[1], a.shape[2], a.shape[3]);
      set(uniforms.uSunDisc, a.sunDisc);
      set(uniforms.uSunAureole, a.sunAureole);
      set(uniforms.uMoonDisc, a.moonDisc);
      set(uniforms.uCloudLit, a.cloudLit);
      set(uniforms.uCloudShade, a.cloudShade);
      set(uniforms.uCloudHigh, a.cloudHigh);
      uniforms.uCloudFlat.value.set(
        0.5 * (a.cloudLit[0] + a.cloudShade[0]),
        0.5 * (a.cloudLit[1] + a.cloudShade[1]),
        0.5 * (a.cloudLit[2] + a.cloudShade[2]),
      );
      uniforms.uCloud.value.set(env.cloudCover, a.overcast, a.sunVisible, 1);
      // Clouds ride the wind. The low layer sits about 1.5 km up; its drift is sped up a little so that it
      // reads at a glance. Integrated, so a change of wind never makes the sky jump.
      const t = env.elapsed;
      const dts = lastElapsed < 0 ? 0 : Math.min(Math.max(t - lastElapsed, 0), 0.25);
      lastElapsed = t;
      const m = uniforms.uCloudMove.value;
      const k = (dts * 4) / 1500;
      m.x -= env.wind.x * k * 1.35;
      m.y -= env.wind.z * k * 1.35;
      m.z -= env.wind.x * k * 0.3;
      m.w -= env.wind.z * k * 0.3;
      uniforms.uHaze.value.set(o.density, HAZE_HEIGHT, a.stars * (1 - 0.0), o.noctilucent);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
