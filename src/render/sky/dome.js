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

float skyFbm( vec2 p ) {
	float a = 0.5;
	float s = 0.0;
	for ( int i = 0; i < 5; i ++ ) {
		s += a * vwNoise2( p );
		p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
		a *= 0.5;
	}
	return s / 0.96875;
}

float skyFbm3( vec2 p ) {
	float s = 0.5 * vwNoise2( p );
	p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
	s += 0.25 * vwNoise2( p );
	p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 17.3;
	s += 0.125 * vwNoise2( p );
	return s / 0.875;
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
	if ( y > -0.02 ) {

		float yy = max( y, 0.0 );

		// High layer: thin streaks that keep the light long after the ground has lost it.
		vec2 ph = d.xz / ( yy + 0.22 );
		ph = mat2( 0.8, 0.6, -0.6, 0.8 ) * ph;
		ph = ph * vec2( 0.55, 1.9 ) + uCloudMove.zw;
		float wh = skyFbm3( ph * 0.7 + 3.1 );
		float nh = skyFbm3( ph + vec2( wh * 1.6, 0.0 ) );
		float highAmount = 0.2 + 0.8 * smoothstep( 0.08, 0.5, uCloud.x );
		cloudHigh = smoothstep( 0.5, 0.86, nh ) * 0.62 * highAmount * above;

		// Low layer: heaps with lit sides and grey bases, closing into a deck as the cover grows.
		vec2 pl = d.xz / ( yy + 0.085 ) * 0.62 + uCloudMove.xy;
		vec2 warp = vec2( vwNoise2( pl * 0.5 + 9.7 ), vwNoise2( pl * 0.5 + 31.9 ) ) - 0.5;
		pl += warp * 0.7;
		float n = skyFbm( pl );
		float th = mix( 0.7, 0.22, uCloud.x );
		float edge = mix( 0.16, 0.3, uCloud.y );
		cloudLow = smoothstep( th, th + edge, n ) * above;
		// A full cover is a closed deck: no blue holes, only the swells of its underside (below).
		cloudLow = max( cloudLow, smoothstep( 0.8, 0.97, uCloud.x ) * above );

		if ( cloudLow > 0.002 ) {

			vec2 toSun = normalize( uSunDir.xz + vec2( 1e-4 ) );
			float n2 = skyFbm3( pl + toSun * 0.3 );
			float thick = smoothstep( th, th + 0.42, n );
			// Sides that fall away towards the sun are lit; the thick middle is seen from below, in shade.
			float lit = clamp( 0.5 + ( n - n2 ) * 4.5, 0.0, 1.0 );
			lit = mix( lit, 0.35, thick * 0.55 );
			// A deck has no sides: slow swells and soft rolls (stretched across the wind) of lighter and darker
			// grey instead, and it is darker overhead than towards the horizon (life.md §9.3: #A9AEB4 / #C2C5C8).
			float swell = skyFbm3( pl * 0.8 + 5.0 );
			float rolls = skyFbm3( mat2( 0.8, 0.6, - 0.6, 0.8 ) * pl * vec2( 2.6, 0.8 ) + 11.0 );
			float deck = smoothstep( 0.22, 0.78, swell * 0.62 + rolls * 0.38 );
			lit = mix( lit, 0.12 + 0.88 * deck * ( 0.55 + 0.45 * ( 1.0 - thick ) ), uCloud.y );
			lowCol = mix( uCloudShade, uCloudLit, lit );
			lowCol *= 1.0 - 0.36 * smoothstep( 0.08, 0.85, yy ) * uCloud.y;
			// Thin edges let the sun through: the silver lining, and the bright patch where the sun stands.
			lowCol += uSunAureole * ( 1.6 * sd8 * ( 1.0 - thick ) + 0.5 * sd2 * sd2 * uCloud.y ) * uCloud.w;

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
		float b = smoothstep( 0.9935, 1.0, h );
		b = max( b - ( 1.0 - uHaze.z ) * 0.8, 0.0 );
		float tw = 0.8 + 0.2 * sin( uTime * ( 2.0 + 4.0 * h ) + h * 90.0 );
		float core = 1.0 - smoothstep( 0.0, px, length( f - off ) );
		vec3 tint = mix( vec3( 1.0, 0.86, 0.72 ), vec3( 0.75, 0.86, 1.0 ), vwHash13( id + 3.3 ) );
		col += tint * b * core * tw * 2.4 * ( 0.055 / px ) * ( 0.3 + 0.7 * uHaze.z ) * clearView * smoothstep( 0.0, 0.12, y );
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
      m.x -= env.wind.x * k * 0.62;
      m.y -= env.wind.z * k * 0.62;
      m.z -= (env.wind.x * 0.8 - env.wind.z * 0.6) * k * 0.2;
      m.w -= (env.wind.x * 0.6 + env.wind.z * 0.8) * k * 0.2;
      uniforms.uHaze.value.set(o.density, HAZE_HEIGHT, a.stars * (1 - 0.0), o.noctilucent);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
