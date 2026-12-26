/**
 * The light of the street lamps on the ground and the facades, for every lamp near the player, without real
 * three.js lights (`ctx.world.lampLight`).
 *
 * ## How
 *
 * Two top-down "light maps" follow the camera: a fine one round the camera (about 300 m across at street level,
 * more from the air) and a coarse one 3.6 km across. Into each, every lamp is drawn once as a fan of 32 triangles
 * whose rim stops at the first wall in that direction (the rays come from the worker, place.js `castRays`), so a
 * pool lights the street and the facade in front of it but never the courtyard behind the house. Additive
 * blending into two half-float targets accumulates, per texel, `Σ c I w` and `Σ I w` (colour and weight, with
 * `w = (1 - r²/R²)² / (r² + h0²)`) and the weighted mean offset to the lamps, mean lamp height and mean squared
 * distance.
 *
 * One shader extension (`apply(material)`) adds that light to a lit material: from the world position of the
 * fragment it reads the map (two texture reads), turns the stored ground-level irradiance into the irradiance at
 * the fragment's height (`(r² + h0²) / (r² + v² + d0²)`) through the light distribution of the luminaires
 * (`LAMP_PROFILE`: most at 40-55 degrees along the street, little sideways, almost nothing above the lamp) and a soft cap
 * (`LAMP_CAP`), builds the vector sum of the directions to the lamps and hands it to three.js' own `RE_Direct`, so
 * every material keeps its BRDF, its roughness, its wet look. The length of that sum counts: paving halfway between
 * two posts is grazed by both from opposite sides and gets half of what the same light would give from overhead, and
 * a wall between them gets only what comes across the street. A post makes a warm pool with darker gaps to the next one;
 * a facade gets its ground and first floor and fades above the lamp to a few per cent at the top floor
 * (`lampIrradiance` is the same formula on the CPU).
 *
 * What stands upright in the light, people above all (`apply(material, { body: true })`, or `userData.lampBody` on the
 * material), needs more than that one direction: with lamps on both sides of the street the sum points straight up, and a
 * coat, which has no face that looks up, stayed black on a bright pavement. For a body the map says how much of the light
 * comes from one side (`|m|² / r²`): that share is a lamp with a lit and a shaded side, the rest a ring of lamps all round.
 * A floodlit front, which hangs in the map as a lamp high over its wall, lights a body from where the wall is, and the lit
 * pavement throws a part of its light back up, under chins, hats and bumpers (`bodyLight` is the same formula on the CPU).
 *
 * Moving sources (car headlights) are evaluated analytically as up to `MAX_SPOTS` dipped beams in the same extension
 * (`beamLight` is the same formula on the CPU): cut off at the height of the lamps, weaker towards the bumper, brightest
 * on the road some 4-6 m ahead, thinning out along the road and to both sides without an edge.
 *
 * ## API
 *
 * ```js
 * const LL = ctx.world.lampLight;
 * LL.apply(material);                                   // extend a lit material (done for the tile materials and,
 *                                                       // with the setting lamps.lightAll, every lit material)
 * const h = LL.addSource({ x, y, z, color: 0xffd9a0, intensity: 200, radius: 18 });  // a point source (splatted)
 * const s = LL.addSource({ x, y, z, dx, dy, dz, color, intensity: 1, range: 28, angle: 0.55, kind: 'headlight' });
 * h.set({ x, y, z }); h.update({...}); h.remove();      // or LL.updateSource(h, p) / LL.removeSource(h)
 * ```
 * A point source's `intensity` is `I` of catalog.js (irradiance `I / d²`); a headlight's is a multiplier of a
 * low beam, `range` its reach and `angle` how far it spreads to the sides (the direction's height is not used). With `raw: true` a point source is drawn exactly as given (no `POINT_LIFT`, no `POINT_GAIN`), and `rays`
 * (`RAYS` bytes, share of the radius that is free in each direction, 0 = north, clockwise) keep it to one side of a
 * wall. Uniforms live in `ctx.env.uniforms` (`uLampLight*`, `uLampSpot*`). A material opts out with
 * `material.userData.lampLight = false`; what stands upright (people, animals, vehicles, street furniture) says
 * `material.userData.lampBody = true` before the sweep finds it.
 */
import {
  WebGLRenderTarget,
  HalfFloatType,
  RGBAFormat,
  LinearFilter,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  BufferAttribute,
  DynamicDrawUsage,
  ShaderMaterial,
  GLSL3,
  CustomBlending,
  AddEquation,
  OneFactor,
  Mesh,
  Scene,
  OrthographicCamera,
  DataTexture,
  RedFormat,
  UnsignedByteType,
  NearestFilter,
  Vector4,
  Color,
  Sphere,
  Vector3,
  DoubleSide,
} from 'three';
import { extendMaterial, getExtensions } from '../../core/shader.js';
import { LIGHT_SURFACE_RGB, LIGHT_STRIDE, RAYS, FLAG } from './catalog.js';

/** Analytic moving sources at most (headlights). */
export const MAX_SPOTS = 6;
/** Lights per row of the ray texture. */
const RAY_PER_ROW = 8;
/** Scale of everything written into the maps (keeps half floats far from overflow). */
const SPLAT_SCALE = 1 / 16;
/** `h0²`: the softening of the ground-level weight. */
const H0SQ = 9;
/**
 * `d0²`: the softening of the distance falloff (`I / (d² + d0²)`), metres². Large enough that nothing next to a
 * head is blown out (the wall behind a mast 3 m from the facade, a wall bracket's own wall, a tree crown under a
 * post): the pool keeps a soft top, the light falls off like a source of about 6 m across.
 */
const D0SQ = 36;

/**
 * Light distribution of the street luminaires (street.md 6.4, life.md 10.1; the numbers are [E], tuned on the
 * night pictures): relative intensity by the cosine `c` of the angle from straight down. The "batwing" of a road
 * luminaire: most at 40-55 degrees from the vertical, so that the light reaches half way to the next post, `nadir`
 * of it straight down, half at about 65 degrees, little sideways (`side`: the walls at the height of the heads get no
 * white patch) and, above the lamp, a fifth of that again, gone `upFade` metres above it, so that the top floors stay
 * dark. In photographs of the city at night the ground between two posts reads about half as light as the pool under
 * one (a fourth of the light), and the middle of a crossroad is dim, never black.
 */
export const LAMP_PROFILE = Object.freeze({ side: 0.06, c0: 0.1, c1: 0.75, nadir: 0.85, up: 0.2, upFade: 6 });
/**
 * Soft cap of the lamp irradiance (luminance, sky units): the pool under a post is about 1.8, and nothing near a
 * source burns (`E / sqrt(1 + (E / cap)²)`). It stays well above the pools: at 2.2, with lamps twice as strong, it
 * pressed them down to the level of the ground between the posts, and the street was lit like the floor of a stage.
 */
export const LAMP_CAP = 3;
/**
 * The same cap for the beams of headlights together: whatever stands right before a bumper would be burnt white.
 */
export const SPOT_CAP = 2.2;
/** How much more the street lamps count for an eye high over the roofs. */
const AIR_GAIN = 4;
/** Intensity of a headlight of `intensity` 1. */
const HEADLIGHT_I = 1750;
/**
 * The dipped beam. `down`: how fast it weakens below the axis (per unit of slope, so the road at the bumper, which
 * lies steeply under the lamp, gets little and the light begins softly); `up`: how sharply it is cut off above the
 * lamps; `soft`: softening of the distance falloff, metres²; `lift`: the light is taken as coming from a little
 * higher than the lamp, or a grazed road would stay black.
 */
export const BEAM_SHAPE = Object.freeze({ down: 7.5, up: 35, soft: 60, lift: 2.2 });

/**
 * Irradiance of one headlight of the shader below on the CPU, the cosine of a level road included.
 * @param {number} I intensity @param {number} fwd metres ahead of the lamp @param {number} side metres to the side
 * @param {number} drop height of the lamp above the point @param {number} [range] @param {number} [angle] spread, radians
 */
export function beamLight(I, fwd, side, drop, range = 28, angle = 0.55) {
  if (fwd <= 0) return 0;
  const B = BEAM_SHAPE;
  const f = Math.max(fwd, 0.3);
  const d2 = fwd * fwd + side * side + drop * drop;
  const q = Math.min(1, d2 / (range * range));
  const sl = drop / f;
  const t = side / f / Math.tan(angle);
  const e = (I * HEADLIGHT_I * Math.exp(sl > 0 ? -sl * B.down : sl * B.up) * Math.exp(-2 * t * t) * (1 - q) ** 2) / (d2 + B.soft);
  const h = drop + B.lift;
  return (e * h) / Math.sqrt(fwd * fwd + side * side + h * h);
}
/**
 * Point sources of `addSource` (shop windows, carriage lanterns) are small and low; the luminaire profile above
 * would keep their light off the pavement in front of them. They are drawn into the map as if hung `POINT_LIFT`
 * metres higher and `POINT_GAIN` times stronger, which gives the same pool on the pavement (about 1 at the foot
 * of a lit shop window, a third of that 2 m out) and keeps the wall above them dark.
 */
export const POINT_LIFT = 2.5;
export const POINT_GAIN = 11;

/**
 * The lamp light the material extension computes, on the CPU (the same formula as `llSample`, for one light):
 * irradiance at a point `v` metres below the source and `r` metres from it horizontally, before the cosine of the
 * surface. Tests and tuning use it.
 * @param {number} I intensity @param {number} r horizontal distance @param {number} v height of the source above
 *   the point (negative above it)
 * @returns {number}
 */
export function lampIrradiance(I, r, v) {
  const P = LAMP_PROFILE;
  const d2 = r * r + v * v;
  const c = v / Math.sqrt(d2 + 1e-4);
  const ss = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const prof = v >= 0 ? (P.side + (1 - P.side) * ss(P.c0, P.c1, c)) * (1 - (1 - P.nadir) * ss(P.c1, 1, c)) : P.side * (1 + (P.up - 1) * ss(0, P.upFade, -v));
  const e = (I * prof) / (d2 + D0SQ);
  return e / Math.sqrt(1 + (e / LAMP_CAP) ** 2);
}

/**
 * The map keeps one mean height per place, so a light hung high (the floodlit fronts, landmark/frontLight.js: 1.8 times
 * the height of the wall) and a low one (a shop window) at the same place gave neither the pool of the one nor that of
 * the other, but a bright patch half way up the wall. Closer than `r1` metres a light above `y` metres is therefore
 * drawn as one at `y` that gives the ground exactly the same (`highLight`); beyond `r2`, on the houses across the
 * street, it hangs where it is.
 */
export const HIGH_LIGHT = Object.freeze({ y: 12, r1: 10, r2: 24 });

/**
 * What the splat shader makes of a high light, on the CPU (tests).
 * @param {number} I intensity @param {number} r horizontal distance @param {number} Y height of the light
 * @returns {{I: number, y: number}} the light drawn at this distance
 */
export function highLight(I, r, Y) {
  const H = HIGH_LIGHT;
  if (Y <= H.y) return { I, y: Y };
  const t = Math.max(0, Math.min(1, (r - H.r1) / (H.r2 - H.r1)));
  const y = H.y + (Y - H.y) * t * t * (3 - 2 * t);
  const G = (v) => {
    const c = v / Math.sqrt(r * r + v * v + 1e-4);
    const s = (a, b) => {
      const q = Math.max(0, Math.min(1, (c - a) / (b - a)));
      return q * q * (3 - 2 * q);
    };
    const P = LAMP_PROFILE;
    return ((P.side + (1 - P.side) * s(P.c0, P.c1)) * (1 - (1 - P.nadir) * s(P.c1, 1))) / (r * r + v * v + D0SQ);
  };
  return { I: (I * G(Y)) / G(y), y };
}

/**
 * The light on what stands upright. `y0`, `y1`: a light of the map between these heights begins to count as a floodlit
 * front (all street lamps hang lower), whose middle lies at `front` of its height in the map, never under `low` metres;
 * its light is that of the ground, spread as a wall spreads it (at most `gain` times as strong on the side that faces it).
 * `bounce`: albedo of the pavement that throws the light back up, bare and under snow [E].
 */
export const BODY_LIGHT = Object.freeze({ y0: 10.4, y1: 12, front: 0.3, low: 4.8, gain: 4, bounce: 0.2, bounceSnow: 0.5 });

/**
 * The light on a surface of a body, on the CPU (the same formula as the shader under `VW_LAMP_BODY`), as irradiance.
 * @param {number} E irradiance of the lamps before the cosine (`lampIrradiance`)
 * @param {{mx: number, mz: number, r2: number, y: number}} at the mean of the map: offset to the lights (metres, weighted
 *   mean), mean squared distance, mean height
 * @param {number} y height of the point
 * @param {number[]} n unit normal, world
 * @param {number} [bounce] albedo of the ground
 */
export function bodyLight(E, at, y, n, bounce = BODY_LIGHT.bounce) {
  const B = BODY_LIGHT;
  const t = Math.max(0, Math.min(1, (at.y - B.y0) / (B.y1 - B.y0)));
  const yc = at.y + (Math.max(B.front * at.y, B.low) - at.y) * t * t * (3 - 2 * t);
  const v0 = at.y - y;
  const v = yc - y;
  const i0 = 1 / Math.sqrt(at.r2 + v0 * v0 + 1e-4);
  const i = 1 / Math.sqrt(at.r2 + v * v + 1e-4);
  if (v0 > 0 && v > 0) E *= Math.max(1, Math.min(B.gain, (v0 * i0) / Math.max(v * i, 0.05)));
  const side = Math.hypot(at.mx, at.mz);
  const r = Math.sqrt(at.r2 + 1e-4);
  const one = Math.min(1, side / r); // the share that comes from one side
  const h = r * i;
  const s = v * i;
  const k = side > 1e-3 ? h / side : 0;
  const direct = one * Math.max(0, (n[0] * at.mx + n[2] * at.mz) * k + n[1] * s);
  const a = n[1] * s;
  const b = Math.hypot(n[0], n[2]) * h;
  let ring = Math.max(a, 0);
  if (Math.abs(a) < b) {
    const q = Math.acos(-a / b);
    ring = (a * q + b * Math.sin(q)) / Math.PI;
  }
  return E * (direct + (1 - one) * ring + Math.max(s, 0) * bounce * (0.5 - 0.5 * n[1]));
}

const SPLAT_VERT = /* glsl */ `
in vec4 aL0;   // world x, y, z of the light, pool radius R
in vec4 aL1;   // linear colour x on, intensity I
uniform vec4 uBox;          // cx, cz, half, -
uniform highp sampler2D uRays;
uniform int uStep;          // ray step (1: 32 triangles, 4: 8)
out vec2 vOff;
out vec4 vL;
out float vY;
out float vR;
void main() {
  int vid = gl_VertexID;
  int tri = vid / 3;
  int corner = vid - tri * 3;
  vec2 off = vec2(0.0);
  if (corner > 0) {
    int k = (tri + corner - 1) * uStep;
    if (k >= ${RAYS}) k -= ${RAYS};
    float a = float(k) / ${RAYS}.0 * 6.28318531;
    int id = gl_InstanceID;
    int row = id / ${RAY_PER_ROW};
    int col = (id - row * ${RAY_PER_ROW}) * ${RAYS} + k;
    float free = texelFetch(uRays, ivec2(col, row), 0).r;
    float R = aL0.w;
    float len = min(R, free * R + 0.8);
    // the rim chord must still enclose the circle between two rays
    len /= cos(3.14159265 * float(uStep) / ${RAYS}.0);
    off = vec2(sin(a), -cos(a)) * len;
  }
  vec2 p = aL0.xz + off;
  vOff = off;
  vL = aL1;
  vY = aL0.y;
  vR = aL0.w;
  gl_Position = vec4((p.x - uBox.x) / uBox.z, (uBox.y - p.y) / uBox.z, 0.0, 1.0);
}
`;

const SPLAT_FRAG = /* glsl */ `
precision highp float;
in vec2 vOff;
in vec4 vL;
in float vY;
in float vR;
uniform float uScale;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
// what a light v metres up gives the ground at the horizontal distance sqrt(r2) (the formula of llSample)
float ground(float r2, float v) {
  float c = v * inversesqrt(r2 + v * v + 1e-4);
  return mix(${LAMP_PROFILE.side.toFixed(3)}, 1.0, smoothstep(${LAMP_PROFILE.c0.toFixed(3)}, ${LAMP_PROFILE.c1.toFixed(3)}, c)) * (1.0 - ${(1 - LAMP_PROFILE.nadir).toFixed(3)} * smoothstep(${LAMP_PROFILE.c1.toFixed(3)}, 1.0, c)) / (r2 + v * v + ${D0SQ.toFixed(1)});
}
void main() {
  float r2 = dot(vOff, vOff);
  float q = r2 / (vR * vR);
  if (q >= 1.0) discard;
  float win = 1.0 - q;
  win *= win;
  float w = vL.w * win / (r2 + ${H0SQ.toFixed(1)}) * uScale;
  float y = vY;
  if (y > ${HIGH_LIGHT.y.toFixed(1)}) { // highLight
    y = mix(${HIGH_LIGHT.y.toFixed(1)}, y, smoothstep(${HIGH_LIGHT.r1.toFixed(1)}, ${HIGH_LIGHT.r2.toFixed(1)}, sqrt(r2)));
    w *= ground(r2, vY) / ground(r2, y);
  }
  o0 = vec4(vL.rgb * w, w);
  o1 = vec4(-vOff * w, y * w, r2 * w);
}
`;

/** GLSL of the material extension (fragment only: works on any lit material, whatever its vertex code). */
const EXT_HEADER = /* glsl */ `
uniform highp sampler2D uLampLightA0;
uniform highp sampler2D uLampLightB0;
uniform vec4 uLampLightBox0;
uniform highp sampler2D uLampLightA1;
uniform highp sampler2D uLampLightB1;
uniform vec4 uLampLightBox1;
uniform vec4 uLampLightParams;
uniform vec4 uLampSpotP[${MAX_SPOTS}];
uniform vec4 uLampSpotD[${MAX_SPOTS}];
uniform vec4 uLampSpotC[${MAX_SPOTS}];
uniform int uLampSpotN;
#ifdef VW_LAMP_BODY
uniform float uLampLightBounce;
/** The light a body gets from all round: its strength, the level and the upright share of its rays; the light back from the ground. */
vec3 llRingE = vec3(0.0);
vec2 llRingS = vec2(0.0);
vec3 llUp = vec3(0.0);
/** For the gloss of what stands in the light (people/paint.js): the way to the lamps, view space, and how much comes from there. */
vec3 vwLampDir = vec3(0.0);
float vwLampLum = 0.0;
#endif
vec2 llUv(vec3 wp, vec4 box, out float edge) {
  vec2 d = (wp.xz - box.xy) / box.z;
  edge = max(abs(d.x), abs(d.y));
  return vec2(0.5 + 0.5 * d.x, 0.5 - 0.5 * d.y);
}
// irradiance E and the world direction L towards the lamps at world point wp; false when no lamp reaches it
bool llSample(vec3 wp, out vec3 E, out vec3 L) {
  float e0;
  float e1;
  vec2 uv0 = llUv(wp, uLampLightBox0, e0);
  vec2 uv1 = llUv(wp, uLampLightBox1, e1);
  vec4 A = vec4(0.0);
  vec4 B = vec4(0.0);
  float f = smoothstep(0.82, 0.97, e0);
  if (f < 1.0) {
    A = texture(uLampLightA0, uv0);
    B = texture(uLampLightB0, uv0);
  }
  if (f > 0.0 && e1 < 1.0) {
    float g = 1.0 - smoothstep(0.85, 1.0, e1);
    A = mix(A, texture(uLampLightA1, uv1) * g, f);
    B = mix(B, texture(uLampLightB1, uv1) * g, f);
  }
  float W = A.a;
  if (!(W > 1e-7)) return false;
  vec2 m = B.xy / W;
  float Ym = B.z / W;
  float r2m = max(B.w / W, 0.0);
  float v = Ym - wp.y;
  float d2 = r2m + v * v;
  float k = (r2m + uLampLightParams.y) / (d2 + uLampLightParams.z);
  // the luminaires (LAMP_PROFILE): most of it at 40-55 degrees along the street, little sideways, so that a facade
  // gets its ground and first floor and fades above the lamp instead of washing out round it
  float c = v * inversesqrt(d2 + 1e-4);
  float prof = v >= 0.0
    ? mix(${LAMP_PROFILE.side.toFixed(3)}, 1.0, smoothstep(${LAMP_PROFILE.c0.toFixed(3)}, ${LAMP_PROFILE.c1.toFixed(3)}, c)) * (1.0 - ${(1 - LAMP_PROFILE.nadir).toFixed(3)} * smoothstep(${LAMP_PROFILE.c1.toFixed(3)}, 1.0, c))
    : ${LAMP_PROFILE.side.toFixed(3)} * mix(1.0, ${LAMP_PROFILE.up.toFixed(3)}, smoothstep(0.0, ${LAMP_PROFILE.upFade.toFixed(1)}, -v));
  E = min(A.rgb * (k * prof * uLampLightParams.w), vec3(1e4));
  // intensity cap (LAMP_CAP), soft and on the luminance: nothing near a source outshines its pool
  float lum = dot(E, vec3(0.2126, 0.7152, 0.0722));
  E *= inversesqrt(1.0 + lum * lum * ${(1 / (LAMP_CAP * LAMP_CAP)).toFixed(5)});
#ifdef VW_LAMP_BODY
  // bodyLight: what stands upright takes the lamps of one side as one lamp and the others as a ring round it
  float yc = mix(Ym, max(${BODY_LIGHT.front.toFixed(2)} * Ym, ${BODY_LIGHT.low.toFixed(1)}), smoothstep(${BODY_LIGHT.y0.toFixed(1)}, ${BODY_LIGHT.y1.toFixed(1)}, Ym));
  float vb = yc - wp.y;
  float ib = inversesqrt(r2m + vb * vb + 1e-4);
  if (v > 0.0 && vb > 0.0) E *= clamp(c / max(vb * ib, 0.05), 1.0, ${BODY_LIGHT.gain.toFixed(1)});
  float side = length(m);
  float rm = sqrt(r2m + 1e-4);
  float one = min(side / rm, 1.0);
  llRingE = E * (1.0 - one);
  llRingS = vec2(rm, vb) * ib;
  llUp = E * (max(llRingS.y, 0.0) * uLampLightBounce);
  L = vec3(m.x, 0.0, m.y) * (side > 1e-3 ? llRingS.x / side : 0.0) + vec3(0.0, llRingS.y, 0.0);
  float ll = length(L);
  E *= one * min(ll, 1.0);
  L = ll > 1e-3 ? L / ll : vec3(0.0, 1.0, 0.0);
  return true;
#endif
  // the vector sum of the light: lamps on opposite sides of a point cancel along the ground, and what is left is
  // only their height. Its length (1 for one lamp) is the share of E that a surface facing the sum receives.
  vec3 sum = vec3(m.x, v, m.y) * inversesqrt(d2 + 1e-4);
  float len = length(sum);
  E *= min(len, 1.0);
  L = len > 1e-3 ? sum / len : vec3(0.0, 1.0, 0.0);
  return true;
}
`;

const EXT_LIGHTS = /* glsl */ `
#if defined( RE_Direct )
if (uLampLightParams.x > 0.5) {
  vec3 llW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
  IncidentLight llLight;
  llLight.visible = true;
  vec3 llE;
  vec3 llL;
  if (llSample(llW, llE, llL)) {
    llLight.color = llE;
    llLight.direction = normalize((viewMatrix * vec4(llL, 0.0)).xyz);
    RE_Direct(llLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
#ifdef VW_LAMP_BODY
    vwLampDir = llLight.direction;
    vwLampLum = dot(llE, vec3(0.3333));
#if defined( RE_IndirectDiffuse )
    {
      vec3 llN = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
      float ra = llN.y * llRingS.y;
      float rb = length(llN.xz) * llRingS.x;
      float ring = max(ra, 0.0);
      if (abs(ra) < rb) {
        float rq = acos(clamp(-ra / rb, -1.0, 1.0));
        ring = (ra * rq + rb * sin(rq)) * RECIPROCAL_PI;
      }
      irradiance += llRingE * ring + llUp * clamp(0.5 - 0.5 * llN.y, 0.0, 1.0);
    }
#endif
#endif
  }
  if (uLampSpotN > 0) {
    vec3 sE = vec3(0.0);
    vec3 sL = vec3(0.0);
    for (int i = 0; i < ${MAX_SPOTS}; i++) {
      if (i >= uLampSpotN) break;
      vec4 P = uLampSpotP[i];
      vec3 to = P.xyz - llW;
      float d2 = dot(to, to);
      if (d2 >= P.w * P.w) continue;
      vec4 D = uLampSpotD[i];   // xz the unit heading, w 1 / tan(spread)
      float fwd = -dot(to.xz, D.xz);
      if (fwd <= 0.0) continue;
      float f = max(fwd, 0.3);
      float drop = to.y / f;
      float sd = (to.x * D.z - to.z * D.x) / f * D.w;
      float beam = exp((drop > 0.0 ? -${BEAM_SHAPE.down.toFixed(1)} : ${BEAM_SHAPE.up.toFixed(1)}) * drop - 2.0 * sd * sd);
      float q = d2 / (P.w * P.w);
      float win = (1.0 - q) * (1.0 - q);
      vec3 e = uLampSpotC[i].rgb * (beam * win / (d2 + ${BEAM_SHAPE.soft.toFixed(1)}));
      sE += e;
      // seen from a little above the lamp, so that a low beam lights the road it grazes
      sL += normalize(to + vec3(0.0, ${BEAM_SHAPE.lift.toFixed(1)}, 0.0)) * (e.r + e.g + e.b);
    }
    float sl = length(sL);
    if (sl > 1e-6) {
      float sK = dot(sE, vec3(0.2126, 0.7152, 0.0722)) * ${(1 / SPOT_CAP).toFixed(4)};
      llLight.color = sE / sqrt(1.0 + sK * sK);
      llLight.direction = normalize((viewMatrix * vec4(sL / sl, 0.0)).xyz);
      RE_Direct(llLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
}
#endif
`;

const _c = new Color();

/** Linear RGB of an sRGB hex or a Color. */
function linear(color, out) {
  if (color && color.isColor) out.copy(color);
  else out.setHex(Number.isFinite(color) ? color : 0xffd9a0);
  return out;
}

/** Lit material types the sweep extends. */
function isLit(m) {
  return !!(m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial));
}

class Cascade {
  constructor(size) {
    this.size = size;
    this.rt = new WebGLRenderTarget(size, size, {
      count: 2,
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    this.cx = 0;
    this.cz = 0;
    this.half = 1;
    this.valid = false;
    this.on = -1;
    this.version = -1;
  }

  resize(size) {
    if (size === this.size) return;
    this.size = size;
    this.rt.setSize(size, size);
    this.valid = false;
  }

  dispose() {
    this.rt.dispose();
  }
}

export class LampLight {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{fine?: number, coarse?: number}} [o] map sizes in texels
   */
  constructor(ctx, o = {}) {
    this.ctx = ctx;
    this.c0 = new Cascade(o.fine || 1024);
    this.c1 = new Cascade(o.coarse || 1024);
    this.enabled = true;
    this.intensity = 1;
    /** Size of the fine map's half side at street level, metres. */
    this.fineHalf = 170;
    this.coarseHalf = 1800;
    const U = ctx.env.uniforms;
    const own = {
      uLampLightA0: { value: this.c0.rt.textures[0] },
      uLampLightB0: { value: this.c0.rt.textures[1] },
      uLampLightBox0: { value: new Vector4(0, 0, 1, 0) },
      uLampLightA1: { value: this.c1.rt.textures[0] },
      uLampLightB1: { value: this.c1.rt.textures[1] },
      uLampLightBox1: { value: new Vector4(0, 0, 1, 0) },
      uLampLightParams: { value: new Vector4(0, H0SQ, D0SQ, 1 / SPLAT_SCALE) },
      uLampSpotP: { value: Array.from({ length: MAX_SPOTS }, () => new Vector4()) },
      uLampSpotD: { value: Array.from({ length: MAX_SPOTS }, () => new Vector4()) },
      uLampSpotC: { value: Array.from({ length: MAX_SPOTS }, () => new Vector4()) },
      uLampSpotN: { value: 0 },
      uLampLightBounce: { value: BODY_LIGHT.bounce },
    };
    // shared through ctx.env.uniforms (an existing object of the same name is reused)
    for (const k of Object.keys(own)) {
      if (!U[k]) U[k] = own[k];
      else U[k].value = own[k].value;
    }
    this.u = {};
    for (const k of Object.keys(own)) this.u[k] = U[k];
    this.ext = {
      id: 'lamp-light',
      uniforms: this.u,
      fragmentHeader: EXT_HEADER,
      fragment: { lights_fragment_end: { before: EXT_LIGHTS } },
    };
    /** The same for what stands upright (`BODY_LIGHT`). */
    this.extBody = { ...this.ext, defines: { VW_LAMP_BODY: 1 } };
    this._applied = new WeakSet();
    this._sources = new Set();
    this._points = [];
    this._spots = [];
    this.version = 0;
    /** `(x, z) => 0..1`: what is left of the light of a lamp standing there, or null (see `setMask`). */
    this._mask = null;
    this._maskStep = 0;
    this._buildSplat();
    this.stats = { splats: 0, lights0: 0, lights1: 0, spots: 0, ms: 0 };
  }

  /* ---------------------------------------------------------------------------------------- materials */

  /**
   * Add the lamp light to a lit material (Standard, Physical, Lambert, Phong, Toon). Idempotent.
   * @param {import('three').Material} material
   * @param {{body?: boolean}} [o] `body`: people, animals, vehicles, street furniture (default `material.userData.lampBody`)
   * @returns {boolean} true when the material is (now) extended
   */
  apply(material, o) {
    if (!isLit(material)) return false;
    if (this._applied.has(material)) return true;
    if (material.userData && material.userData.lampLight === false) return false;
    // a material whose lighting chunks someone replaced keeps its own lighting
    for (const e of getExtensions(material)) {
      const f = e.fragment || {};
      for (const k of ['lights_fragment_begin', 'lights_fragment_end', 'lights_fragment_maps']) {
        const inj = f[k];
        if (inj && typeof inj === 'object' && inj.replace !== undefined) return false;
      }
    }
    const body = o && o.body !== undefined ? o.body : material.userData && material.userData.lampBody;
    extendMaterial(material, body ? this.extBody : this.ext);
    this._applied.add(material);
    return true;
  }

  /** True when `apply` extended this material. */
  applied(material) {
    return this._applied.has(material);
  }

  /** Extend every lit material of an object tree. @returns {number} materials newly extended */
  applyTree(root) {
    let n = 0;
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (o.userData && o.userData.lampLight === false) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (this._applied.has(m) || !isLit(m)) continue;
        if (this.apply(m)) n++;
      }
    });
    return n;
  }

  /* ------------------------------------------------------------------------------------------ sources */

  /**
   * Add a light source. With a direction (`dx, dy, dz`) or `kind: 'headlight'` it is a dipped beam evaluated in the
   * shader (`range`, `angle` half its spread, radians); otherwise a point source drawn into the light map like a lamp
   * (`radius` or `range`, `intensity` as `I`).
   * @param {Object} p
   * @returns {{set: Function, update: Function, remove: Function}}
   */
  addSource(p = {}) {
    const self = this;
    const h = {
      p: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, color: 0xffd9a0, intensity: 1, range: 20, radius: 0, angle: 0.6, kind: '' },
      spot: false,
      alive: true,
      set(q) {
        self.updateSource(h, q);
        return h;
      },
      update(q) {
        self.updateSource(h, q);
        return h;
      },
      remove() {
        self.removeSource(h);
      },
    };
    this._sources.add(h);
    this.updateSource(h, p);
    return h;
  }

  /** Change a source (only the given fields). */
  updateSource(h, q) {
    if (!h || !h.alive || !q) return;
    const p = h.p;
    for (const k of Object.keys(q)) if (q[k] !== undefined) p[k] = q[k];
    h.spot = p.kind === 'headlight' || Math.abs(p.dx) + Math.abs(p.dy) + Math.abs(p.dz) > 1e-6;
    if (!h.spot) this._pointsDirty = true;
  }

  /**
   * Dim lamps by place: `fn(x, z)` gives 0..1 for a lamp at a world point. The drawbridges put the lamps of a
   * raised leaf out of the ground map with it (they light the leaf, not the water it left). Call it again whenever
   * the answer changes: the maps are drawn again.
   * @param {((x: number, z: number) => number)|null} fn
   */
  setMask(fn) {
    this._mask = fn;
    this._maskStep = (this._maskStep + 1) % 1024;
  }

  /** Drop a source. */
  removeSource(h) {
    if (!h || !h.alive) return;
    h.alive = false;
    this._sources.delete(h);
    if (!h.spot) this._pointsDirty = true;
  }

  /* -------------------------------------------------------------------------------------------- splat */

  _buildSplat() {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(RAYS * 3 * 3), 3));
    g.boundingSphere = new Sphere(new Vector3(), 1e9);
    this.splatGeom = g;
    this._allocSplat(4096);
    this.splatMat = new ShaderMaterial({
      name: 'lamp-light-splat',
      glslVersion: GLSL3,
      uniforms: {
        uBox: { value: new Vector4(0, 0, 1, 0) },
        uRays: { value: this.rayTex },
        uStep: { value: 1 },
        uScale: { value: SPLAT_SCALE },
      },
      vertexShader: SPLAT_VERT,
      fragmentShader: SPLAT_FRAG,
      depthTest: false,
      depthWrite: false,
      // the fans turn clockwise on the map: never cull them
      side: DoubleSide,
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendEquationAlpha: AddEquation,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
    });
    this.splatMesh = new Mesh(g, this.splatMat);
    this.splatMesh.frustumCulled = false;
    this.splatScene = new Scene();
    this.splatScene.add(this.splatMesh);
    this.splatScene.matrixWorldAutoUpdate = false;
    this.splatCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  _allocSplat(cap) {
    this.cap = cap;
    this.l0 = new Float32Array(cap * 4);
    this.l1 = new Float32Array(cap * 4);
    this.a0 = new InstancedBufferAttribute(this.l0, 4);
    this.a1 = new InstancedBufferAttribute(this.l1, 4);
    this.a0.setUsage(DynamicDrawUsage);
    this.a1.setUsage(DynamicDrawUsage);
    this.splatGeom.setAttribute('aL0', this.a0);
    this.splatGeom.setAttribute('aL1', this.a1);
    // three caches the instance limit of a geometry from its first attributes
    this.splatGeom._maxInstanceCount = undefined;
    const rows = Math.ceil(cap / RAY_PER_ROW);
    this.rayData = new Uint8Array(RAY_PER_ROW * RAYS * rows);
    if (this.rayTex) this.rayTex.dispose();
    this.rayTex = new DataTexture(this.rayData, RAY_PER_ROW * RAYS, rows, RedFormat, UnsignedByteType);
    this.rayTex.minFilter = NearestFilter;
    this.rayTex.magFilter = NearestFilter;
    this.rayTex.generateMipmaps = false;
    this.rayTex.needsUpdate = true;
    if (this.splatMat) this.splatMat.uniforms.uRays.value = this.rayTex;
  }

  /**
   * Fill the instances with the lights inside a box and draw them into a cascade.
   * @param {Cascade} cas
   * @param {Iterable<{lights: Float32Array, rays: Uint8Array}>} sets
   * @param {number} lampsOn
   * @param {number} step 1 or 4 (rays per triangle)
   */
  _splat(cas, sets, lampsOn, step, withPoints) {
    const r = this.ctx.renderer;
    const x0 = cas.cx - cas.half;
    const x1 = cas.cx + cas.half;
    const z0 = cas.cz - cas.half;
    const z1 = cas.cz + cas.half;
    let n = 0;
    const put = (x, y, z, R, I, rr, gg, bb, rays, ro) => {
      if (n >= this.cap) {
        const old0 = this.l0;
        const old1 = this.l1;
        const oldR = this.rayData;
        this._allocSplat(this.cap * 2);
        this.l0.set(old0);
        this.l1.set(old1);
        this.rayData.set(oldR);
      }
      const o = n * 4;
      this.l0[o] = x;
      this.l0[o + 1] = y;
      this.l0[o + 2] = z;
      this.l0[o + 3] = R;
      this.l1[o] = rr;
      this.l1[o + 1] = gg;
      this.l1[o + 2] = bb;
      this.l1[o + 3] = I * this.intensity;
      const row = Math.floor(n / RAY_PER_ROW);
      const base = row * RAY_PER_ROW * RAYS + (n - row * RAY_PER_ROW) * RAYS;
      if (rays) for (let k = 0; k < RAYS; k++) this.rayData[base + k] = rays[ro + k];
      else this.rayData.fill(255, base, base + RAYS);
      n++;
    };
    for (const s of sets) {
      const L = s.lights;
      if (!L || !L.length) continue;
      const cnt = L.length / LIGHT_STRIDE;
      for (let k = 0; k < cnt; k++) {
        const o = k * LIGHT_STRIDE;
        const x = L[o];
        const z = L[o + 2];
        const R = L[o + 3];
        if (x + R < x0 || x - R > x1 || z + R < z0 || z - R > z1) continue;
        const thr = L[o + 6];
        let on = smooth(thr, thr + 0.05, lampsOn);
        if (this._mask) on *= this._mask(x, z);
        if (on <= 0.001) continue;
        const group = L[o + 5] | 0;
        const c = LIGHT_SURFACE_RGB[group] || LIGHT_SURFACE_RGB[0];
        let cr = c[0];
        let cg = c[1];
        let cb = c[2];
        if (group === 1) {
          const w = smooth(thr, thr + 0.45, lampsOn);
          cr = 0.4 + (cr - 0.4) * w;
          cg = 0.09 + (cg - 0.09) * w;
          cb = 0.13 + (cb - 0.13) * w;
          on *= 0.3 + 0.7 * w;
        }
        put(x, L[o + 1], z, R, L[o + 4], cr * on, cg * on, cb * on, s.rays, k * RAYS);
      }
    }
    if (withPoints) {
      for (const h of this._sources) {
        if (h.spot || !h.alive) continue;
        const p = h.p;
        if (!(p.intensity > 0)) continue; // a shop that is closed now
        const R = p.radius || p.range || 15;
        if (p.x + R < x0 || p.x - R > x1 || p.z + R < z0 || p.z - R > z1) continue;
        linear(p.color, _c);
        put(p.x, p.raw ? p.y : p.y + POINT_LIFT, p.z, R, p.raw ? p.intensity : p.intensity * POINT_GAIN, _c.r, _c.g, _c.b, p.rays || null, 0);
      }
    }
    const g = this.splatGeom;
    g.instanceCount = n;
    g.setDrawRange(0, (RAYS / step) * 3);
    this.a0.clearUpdateRanges();
    this.a0.addUpdateRange(0, n * 4);
    this.a0.needsUpdate = true;
    this.a1.clearUpdateRanges();
    this.a1.addUpdateRange(0, n * 4);
    this.a1.needsUpdate = true;
    this.rayTex.needsUpdate = true;
    const u = this.splatMat.uniforms;
    u.uBox.value.set(cas.cx, cas.cz, cas.half, 0);
    u.uStep.value = step;
    // render
    const prevTarget = r.getRenderTarget();
    const prevAuto = r.autoClear;
    const prevColor = r.getClearColor(_c).getHex();
    const prevAlpha = r.getClearAlpha();
    const prevXr = r.xr ? r.xr.enabled : false;
    if (r.xr) r.xr.enabled = false;
    r.setRenderTarget(cas.rt);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    this.splatMesh.visible = n > 0;
    if (n > 0) {
      r.autoClear = false;
      r.render(this.splatScene, this.splatCam);
    }
    r.setRenderTarget(prevTarget);
    r.autoClear = prevAuto;
    r.setClearColor(prevColor, prevAlpha);
    if (r.xr) r.xr.enabled = prevXr;
    cas.valid = true;
    this.stats.splats++;
    return n;
  }

  /**
   * Per frame: move the maps with the camera and redraw them when needed, feed the headlight cones.
   * @param {import('three').Vector3} cam camera position
   * @param {Iterable<{lights: Float32Array, rays: Uint8Array}>} sets the lights of the loaded tiles
   * @param {number} version changes whenever the set of lights changes
   */
  update(cam, sets, version) {
    version = version * 1024 + this._maskStep;
    const lampsOn = this.ctx.env.uniforms.uLampsOn.value || 0;
    const on = this.enabled && lampsOn > 0.001;
    // the eye gets used to the dark: in the dusk the same lamps count for less (atmosphere.js `lampAdapt`)
    const adapt = Number.isFinite(this.ctx.env.lampAdapt) ? this.ctx.env.lampAdapt : 1;
    this.u.uLampLightParams.value.x = on ? 1 : 0;
    const snow = this.ctx.env.uniforms.uSnowGround; // weather.js: the snow where people walk
    this.u.uLampLightBounce.value = BODY_LIGHT.bounce + (BODY_LIGHT.bounceSnow - BODY_LIGHT.bounce) * Math.max(0, Math.min(1, snow ? snow.value : 0));
    this._spotUniforms(on, cam, adapt);
    if (!on) {
      this.c0.valid = this.c1.valid = false;
      return;
    }
    const t0 = performance.now();
    const ground = this.ctx.world && this.ctx.world.ground ? this.ctx.world.ground.heightAt(cam.x, cam.z) : 0;
    const alt = Math.max(0, cam.y - (Number.isFinite(ground) ? ground : 0));
    // from the air the lit streets are what one sees of the city in the dark: ribbons of light between dark roofs
    // (the eye, no longer among the lamps, opens for them)
    const air = Math.min(1, Math.max(0, (alt - 35) / 90));
    this.u.uLampLightParams.value.w = (adapt * (1 + AIR_GAIN * air * air * (3 - 2 * air))) / SPLAT_SCALE;
    // fine map: bigger from the air, recentred when the camera has moved a fifth of it
    const half = Math.min(700, Math.max(this.fineHalf, alt * 2.6));
    const c0 = this.c0;
    const moved0 = Math.max(Math.abs(cam.x - c0.cx), Math.abs(cam.z - c0.cz)) > c0.half * 0.22 || Math.abs(half - c0.half) > c0.half * 0.25;
    const dirty0 = !c0.valid || moved0 || c0.version !== version || Math.abs(c0.on - lampsOn) > 0.02 || this._pointsDirty;
    if (dirty0) {
      if (moved0 || !c0.valid) {
        c0.half = half;
        // snap the centre to whole texels, so that the map does not shimmer when it moves
        const texel = (2 * half) / c0.size;
        c0.cx = Math.round(cam.x / texel) * texel;
        c0.cz = Math.round(cam.z / texel) * texel;
      }
      c0.version = version;
      c0.on = lampsOn;
      this._pointsDirty = false;
      this.stats.lights0 = this._splat(c0, sets, lampsOn, 1, true);
      this.u.uLampLightBox0.value.set(c0.cx, c0.cz, c0.half, 0);
    }
    const c1 = this.c1;
    const moved1 = Math.max(Math.abs(cam.x - c1.cx), Math.abs(cam.z - c1.cz)) > c1.half * 0.2;
    if (!c1.valid || moved1 || (c1.version !== version && !dirty0) || Math.abs(c1.on - lampsOn) > 0.05) {
      c1.half = this.coarseHalf;
      const texel = (2 * c1.half) / c1.size;
      if (moved1 || !c1.valid) {
        c1.cx = Math.round(cam.x / texel) * texel;
        c1.cz = Math.round(cam.z / texel) * texel;
      }
      c1.version = version;
      c1.on = lampsOn;
      this.stats.lights1 = this._splat(c1, sets, lampsOn, 4, false);
      this.u.uLampLightBox1.value.set(c1.cx, c1.cz, c1.half, 0);
    }
    if (dirty0) this.stats.ms = performance.now() - t0;
  }

  _spotUniforms(on, cam, adapt = 1) {
    const P = this.u.uLampSpotP.value;
    const D = this.u.uLampSpotD.value;
    const C = this.u.uLampSpotC.value;
    let n = 0;
    if (on) {
      const list = this._spots;
      list.length = 0;
      for (const h of this._sources) if (h.spot && h.alive && h.p.intensity > 0) list.push(h);
      if (list.length > MAX_SPOTS) {
        for (const h of list) h._d2 = (h.p.x - cam.x) ** 2 + (h.p.z - cam.z) ** 2;
        list.sort((a, b) => a._d2 - b._d2);
      }
      for (const h of list) {
        if (n >= MAX_SPOTS) break;
        const p = h.p;
        const l = Math.hypot(p.dx, p.dz);
        const dx = l > 1e-6 ? p.dx / l : 0;
        const dz = l > 1e-6 ? p.dz / l : -1;
        const range = p.range || 25;
        const ang = Math.min(1.3, Math.max(0.05, p.angle || 0.6));
        const I = HEADLIGHT_I * (p.intensity ?? 1) * this.intensity * adapt;
        linear(p.color, _c);
        P[n].set(p.x, p.y, p.z, range);
        D[n].set(dx, 0, dz, 1 / Math.tan(ang));
        C[n].set(_c.r * I, _c.g * I, _c.b * I, 0);
        n++;
      }
    }
    this.u.uLampSpotN.value = n;
    this.stats.spots = n;
  }

  /** Map sizes (texels): 0 switches the light off. */
  setQuality(fine, coarse) {
    this.enabled = fine > 0;
    if (fine > 0) this.c0.resize(fine);
    if (coarse > 0) this.c1.resize(coarse);
  }

  dispose() {
    this.c0.dispose();
    this.c1.dispose();
    this.splatGeom.dispose();
    this.splatMat.dispose();
    this.rayTex.dispose();
    this.u.uLampLightParams.value.x = 0;
    this.u.uLampSpotN.value = 0;
  }
}

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export { FLAG };
