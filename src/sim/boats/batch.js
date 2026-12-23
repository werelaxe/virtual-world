/**
 * `BoatBatch`: every vessel, landing pontoon and moored ship of the boats system in ONE draw call (a three.js
 * `BatchedMesh` holding the three levels of detail of every type of models.js), one more for the see-through panes of
 * the boats close by, and one `Points` draw for the navigation lights and bulbs seen from afar at night.
 *
 * The four floats of an instance's batching colour carry its look, decoded in the vertex shader:
 * `x` hull colour (sRGB 0xRRGGBB as a float), `y` band and canvas colour, `z` name index + 64 · seed, `w` = bits + 16 ·
 * hidden seat + 4096 · seat in front of it + occupancy (fraction). Passengers whose hash is above the occupancy are collapsed, so a boat is as full
 * as the simulation says with one model; what they wear is picked by the hash of their number and the boat's seed.
 *
 * ```js
 * const batch = new BoatBatch(ctx, models);           // models: { typeId: [lod0, lod1, lod2] } from models.js
 * const id = batch.add('fontanka');                   // instance id
 * batch.set(id, x, y, z, yaw, pitch, roll, look);     // every frame for moving boats
 * batch.setLod(id, 1); batch.setVisible(id, false); batch.remove(id);
 * ```
 * The material is a MeshStandardMaterial extended through core/shader.js: sun, shadows, fog, tone mapping and the sky
 * reflection apply as to the city. Shadows and the picture in the water are drawn from lighter levels (see the constructor).
 */
import {
  BatchedMesh,
  BufferGeometry,
  BufferAttribute,
  MeshStandardMaterial,
  MeshDepthMaterial,
  RGBADepthPacking,
  Matrix4,
  Euler,
  Quaternion,
  Vector3,
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Points,
  ShaderMaterial,
  AdditiveBlending,
  DynamicDrawUsage,
  Sphere,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { CODE, CREW, FACE_U, FACE_V, PERSON_FROM } from './kit.js';
import { TYPES } from './types.js';

/**
 * How much of a navigation light is seen from a side: red to port and green to starboard from right ahead to 22.5
 * degrees abaft the beam, the masthead lights of a ship over both of these arcs, its stern light over the rest.
 * @param {number} kind 0 red, 1 green, 2 white @param {'mast'|'stern'|''} post which white light it is, '' all round
 * @param {number} right,ahead the watcher from the lamp, along the boat's own axes @returns {number} 0..1
 */
export function lightSector(kind, post, right, ahead) {
  const d = Math.hypot(right, ahead);
  if (d < 1e-3 || (kind === 2 && !post)) return 1;
  const step = (v) => Math.max(0, Math.min(1, v / 0.05 + 0.5));
  const fore = step(ahead / d + 0.3827);
  if (kind === 2) return post === 'stern' ? 1 - fore : fore;
  return fore * step(((kind === 1 ? right : -right) / d) + 0.02);
}

/** Bits of an instance look (`w`): lights on, lamps of the saloon, festoon bulbs, blankets given out. */
export const BITS = Object.freeze({ NAV: 1, SALOON: 2, BULBS: 4, COLD: 8 });

/** Instances with see-through panes at one time. */
const GLASS_MAX = 64;

const is = (code) => `abs(aux.x - ${code}.0) < 0.5`;

const VERTEX_HEADER = /* glsl */ `
attribute vec2 aux;
attribute vec2 buv;
uniform float uTime;
varying float vBCode;
varying vec2 vBUv;
varying vec4 vBData;
varying vec3 vBLocal;
varying vec2 vBWho;
vec3 vbUnpack(float f) {
  float h = floor(f + 0.5);
  float r = floor(h / 65536.0);
  float g = floor((h - r * 65536.0) / 256.0);
  float b = h - r * 65536.0 - g * 256.0;
  vec3 c = vec3(r, g, b) / 255.0;
  return pow(c, vec3(2.2));
}
float vbHash(float a, float b) {
  return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453);
}
vec4 vbData() {
#ifdef USE_BATCHING_COLOR
  return getBatchingColor(getIndirectIndex(gl_DrawID));
#else
  return vec4(16777215.0, 16777215.0, 0.0, 1.0);
#endif
}
`;

/** Moves the vertices: waving flags, passengers who are not on board. Shared with the depth material. */
const BEGIN_VERTEX = /* glsl */ `
vec3 transformed = vec3(position);
{
  vec4 bd = vbData();
  float seed = floor(bd.z / 64.0);
  if (${is(CODE.FLAG)} || ${is(CODE.SIGNAL)}) {
    float u = buv.x;
    transformed.x += sin(uTime * 6.5 - u * 5.5 + seed) * 0.09 * u + sin(uTime * 11.0 - u * 9.0) * 0.025 * u;
    transformed.y -= u * u * 0.06;
  }
  if (aux.x > ${PERSON_FROM - 0.5} && aux.y < ${CREW - 0.5}) {
    float occ = fract(bd.w);
    float hidden = mod(floor(bd.w / 16.0), 256.0);
    float front = floor(bd.w / 4096.0);
    bool gone = vbHash(aux.y, seed) > occ || hidden > 0.5 && (abs(aux.y - hidden) < 0.5 || abs(aux.y - hidden - 1.0) < 0.5) || front > 0.5 && (abs(aux.y - front) < 0.5 || abs(aux.y - front - 1.0) < 0.5);
    if (${is(CODE.BLANKET)}) gone = gone || mod(floor(bd.w / 8.0), 2.0) < 0.5 || vbHash(aux.y + 7.0, seed) > 0.55;
    if (gone) transformed = vec3(0.0, -30.0, 0.0);
  }
}
`;

const v3 = (hex) => {
  const f = (c) => {
    c /= 255;
    return (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(4);
  };
  return `vec3(${f((hex >> 16) & 255)}, ${f((hex >> 8) & 255)}, ${f(hex & 255)})`;
};
/** What people wear on the water: light summer things, denim, windbreakers (life.md 8.1, 3.4). */
const TOPS = [0xe6e2d8, 0x2b3547, 0x6f7f92, 0xb9a88e, 0x8c2f33, 0x3c4a3a, 0xc9ccd0, 0x1f2124, 0x4f78a8, 0xc48a3a, 0x7d6b86, 0xd9c7b8];
const LEGS = [0x2f3f58, 0x23262b, 0x8b8272, 0x46566e, 0x5c5348, 0xb8ad98];
const HAIRS = [0x2a1d14, 0x4a3323, 0x6e5238, 0xa28a68, 0x17130f, 0x8d8880];

const COLOR_VERTEX = /* glsl */ `
vColor = vec4(color.rgb * color.rgb, 1.0);
{
  vec4 bd = vbData();
  float seed = floor(bd.z / 64.0);
  vBData = bd; vBCode = aux.x; vBUv = buv; vBLocal = position;
  // y: inside a lit saloon
  vBWho = vec2(vbHash(aux.y + 3.0, seed), (buv.x > 0.995 && buv.y > 0.995 && (aux.x < 0.5 || aux.x > 11.5) && !(${is(CODE.BLANKET)})) ? 1.0 : 0.0);
  // a face: the number of the hair colour, for the brows
  if (aux.x > ${CODE.FACE - 0.5}) vBWho = vec2(vbHash(aux.y, seed + 37.0), aux.x > ${CODE.FACE_LIT - 0.5} ? 1.0 : 0.0);
  // the cloth from below: daylight comes through it
  if (${is(CODE.CLOTH)}) vBWho.y = clamp(-normal.y, 0.0, 1.0);
  if (${is(CODE.HULL)} || ${is(CODE.NAME)}) vColor.rgb = vbUnpack(bd.x);
  if (${is(CODE.BAND)} || ${is(CODE.CLOTH)}) vColor.rgb *= vbUnpack(bd.y);
  if (${is(CODE.TOP)}) {
    const vec3 P[${TOPS.length}] = vec3[${TOPS.length}](${TOPS.map(v3).join(', ')});
    vColor.rgb *= P[int(vbHash(aux.y, seed + 11.0) * ${TOPS.length - 0.01})];
  } else if (${is(CODE.LEGS)}) {
    const vec3 P[${LEGS.length}] = vec3[${LEGS.length}](${LEGS.map(v3).join(', ')});
    vColor.rgb *= P[int(vbHash(aux.y, seed + 23.0) * ${LEGS.length - 0.01})];
  } else if (${is(CODE.HAIR)}) {
    const vec3 P[${HAIRS.length}] = vec3[${HAIRS.length}](${HAIRS.map(v3).join(', ')});
    vColor.rgb *= P[int(vbHash(aux.y, seed + 37.0) * ${HAIRS.length - 0.01})];
  }
}
`;

const FRAGMENT_HEADER = /* glsl */ `
uniform float uNight;
uniform float uWetness;
uniform float uTime;
uniform sampler2D uBoatNames;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
varying float vBCode;
varying vec2 vBUv;
varying vec4 vBData;
varying vec3 vBLocal;
varying vec2 vBWho;
float vbBit(float bits, float b) { return mod(floor(bits / b), 2.0); }
float vbHashF(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vbNoiseF(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(vbHashF(i), vbHashF(i + vec2(1.0, 0.0)), f.x), mix(vbHashF(i + vec2(0.0, 1.0)), vbHashF(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

/**
 * The painted face of a passenger, as the walkers of the street have it (people/render.js, FIGURE_FRAG_DETAIL): eyes,
 * brows, lips and nostrils close, soft shadows in their places farther away. `vBUv` is the point of the face.
 */
const FACE = /* glsl */ `
void vbFace(inout vec3 col, float dist, vec2 fw) {
  if (vBUv.y < 0.12 || dist > 50.0) return;
  float x = (vBUv.x - 0.5) / ${FACE_U.toFixed(1)};
  float dy = (vBUv.y - 0.5) / ${FACE_V.toFixed(1)};
  float ax = abs(x);
  float px = length(fw / vec2(${FACE_U.toFixed(1)}, ${FACE_V.toFixed(1)}));
  float nearK = 1.0 - smoothstep(9.0, 16.0, dist);
  float midK = 1.0 - smoothstep(30.0, 50.0, dist);
  const vec3 H[${HAIRS.length}] = vec3[${HAIRS.length}](${HAIRS.map(v3).join(', ')});
  vec3 hair = H[int(clamp(vBWho.x, 0.0, 0.999) * ${HAIRS.length - 0.01})];
  vec3 skin = col;
  // living skin: warmer cheeks, nose, lips and ears
  vec2 ck = vec2((ax - 0.04) / 0.022, (dy + 0.024) / 0.02);
  vec2 nk = vec2(x / 0.011, (dy + 0.014) / 0.02);
  float ear = smoothstep(0.066, 0.076, ax) * (1.0 - smoothstep(0.018, 0.04, abs(dy + 0.006)));
  float warm = clamp(0.75 * exp(-dot(ck, ck)) + 0.55 * exp(-dot(nk, nk)) + 0.45 * ear, 0.0, 1.0);
  col *= mix(vec3(1.0), vec3(1.06, 0.9, 0.86), warm * midK);
  float farF = (1.0 - nearK) * midK;
  if (farF > 0.0) {
    float pw = 0.35 * px;
    vec2 ee = vec2((ax - 0.031) / (0.0125 + pw), (dy - 0.0115) / (0.0055 + pw));
    float eyeF = (1.0 - smoothstep(0.3, 1.0, dot(ee, ee))) * min(1.0, 0.0075 / max(pw, 0.0075));
    vec2 bb = vec2((ax - 0.032) / (0.017 + pw), (dy - 0.029) / (0.0035 + pw));
    float browF = (1.0 - smoothstep(0.3, 1.0, dot(bb, bb))) * min(1.0, 0.005 / max(pw, 0.005));
    vec2 mm = vec2(x / (0.016 + pw), (dy + 0.052) / (0.0035 + pw));
    float mouthF = (1.0 - smoothstep(0.3, 1.0, dot(mm, mm))) * min(1.0, 0.005 / max(pw, 0.005));
    col *= 1.0 - farF * (0.62 * eyeF + 0.32 * mouthF);
    col = mix(col, hair * 0.4, farF * 0.6 * browF);
  }
  if (nearK > 0.0) {
    vec2 e = vec2((ax - 0.031) / 0.0105, (dy - 0.0115) / 0.005);
    float eye = 1.0 - smoothstep(0.7, 1.0, dot(e, e));
    vec2 ir = vec2((ax - 0.0305) / 0.0053, (dy - 0.011) / 0.0055);
    float iris = 1.0 - smoothstep(0.5, 1.0, dot(ir, ir));
    vec3 eyeCol = mix(vec3(0.42, 0.4, 0.38) * (0.4 + dot(skin, vec3(0.3, 0.5, 0.2))), vec3(0.025, 0.018, 0.014), iris);
    float lid = (1.0 - smoothstep(0.0011, 0.0021 + px, abs(dy - 0.0115 - 0.0046 * (1.0 - min(e.x * e.x, 1.0))))) * (1.0 - smoothstep(0.9, 1.15, abs(e.x)));
    vec2 fo = vec2((ax - 0.031) / 0.014, (dy - 0.0185) / 0.004);
    float fold = 1.0 - smoothstep(0.3, 1.0, dot(fo, fo));
    col = mix(col, eyeCol, eye * nearK);
    col *= 1.0 - (0.55 * lid + 0.12 * fold) * nearK;
    float bx = (ax - 0.032) / 0.018;
    float by = dy - 0.0305 - 0.0045 * (1.0 - bx * bx);
    float brow = (1.0 - smoothstep(0.7, 1.0, abs(bx))) * (1.0 - smoothstep(0.0013 + 0.0007 * (1.0 - bx), 0.0032 + px, abs(by)));
    col = mix(col, hair * 0.5, brow * 0.85 * nearK);
    vec2 lp = vec2(x / 0.019, (dy + 0.0525) / 0.0062);
    float lip = 1.0 - smoothstep(0.55, 1.0, dot(lp, lp));
    col *= mix(vec3(1.0), dy > -0.052 ? vec3(0.78, 0.55, 0.52) : vec3(0.88, 0.66, 0.62), lip * nearK);
    col *= 1.0 - 0.45 * nearK * (1.0 - smoothstep(0.0005, 0.0013 + px, abs(dy + 0.052))) * (1.0 - smoothstep(0.014, 0.018, ax));
    vec2 ns = vec2((ax - 0.0075) / 0.0035, (dy + 0.0285) / 0.0022);
    col *= 1.0 - 0.45 * nearK * (1.0 - smoothstep(0.4, 1.0, dot(ns, ns)));
  }
}
`;

const SURFACE = /* glsl */ `
float vbRough = 0.6;
float vbMetal = 0.0;
vec3 vbEmit = vec3(0.0);
{
  float code = floor(vBCode + 0.5);
  float bits = mod(floor(vBData.w), 16.0);
  float nav = vbBit(bits, 1.0);
  float saloon = vbBit(bits, 2.0);
  float bulbs = vbBit(bits, 4.0);
  float night = uNight;
  float dusk = smoothstep(0.12, 0.5, night);
  vec2 faceFw = fwidth(vBUv);
  if (code < 0.5) {
    vbRough = 0.55;
  } else if (code < 1.5) {
    // painted sides: glossy, a little weed and rust where the water laps
    vbRough = 0.3;
    float low = 1.0 - smoothstep(0.1, 0.5, vBLocal.y);
    float n = vbHashF(floor(vBLocal.zy * vec2(3.0, 14.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.7, 0.6), low * (0.3 + 0.35 * n));
  } else if (code < 2.5) {
    vbRough = 0.34;
  } else if (code < 3.5) {
    // glazing: dark and glossy by day; the saloon glows warm when lit
    diffuseColor.rgb = vec3(0.03, 0.045, 0.06);
    vbRough = 0.08;
    vbMetal = 0.1;
    float lit = saloon * dusk;
    vbEmit += vec3(1.0, 0.72, 0.42) * lit * 0.55;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.28, 0.2), lit * 0.5);
  } else if (code < 6.5) {
    // navigation lights
    vec3 lc = code < 4.5 ? vec3(1.0, 0.05, 0.03) : code < 5.5 ? vec3(0.05, 1.0, 0.25) : vec3(1.0, 0.95, 0.85);
    diffuseColor.rgb = lc * 0.35;
    vbRough = 0.2;
    vbEmit += lc * nav * 9.0 * smoothstep(0.05, 0.5, night);
  } else if (code < 7.5) {
    // the name on the bows, Cyrillic capitals from the atlas
    float idx = mod(vBData.z, 64.0);
    vec2 uv = vec2(vBUv.x, (idx + 0.9 - vBUv.y * 0.8) / 32.0);
    float m = texture2D(uBoatNames, vec2(uv.x, 1.0 - uv.y)).r;
    vec3 hullC = diffuseColor.rgb;
    float lum = dot(hullC, vec3(0.3, 0.59, 0.11));
    vec3 ink = lum > 0.25 ? vec3(0.012, 0.025, 0.08) : vec3(0.9, 0.86, 0.72);
    diffuseColor.rgb = mix(hullC, ink, m);
    vbRough = 0.32;
  } else if (code < 8.5) {
    // Russian tricolour
    float v = vBUv.y;
    diffuseColor.rgb = v > 0.6667 ? vec3(0.86) : v > 0.3333 ? vec3(0.0, 0.07, 0.42) : vec3(0.62, 0.02, 0.03);
    vbRough = 0.85;
  } else if (code < 9.5) {
    // windows of big ships and kiosks: some lit in the evening
    diffuseColor.rgb = vec3(0.035, 0.04, 0.05);
    vbRough = 0.1;
    vbMetal = 0.1;
    vec2 cell = floor(vBLocal.xz * vec2(0.45, 0.45)) + floor(vBLocal.y * 0.4) * 7.0;
    float on = step(0.45, vbHashF(cell + floor(vBData.z / 64.0)));
    vbEmit += vec3(1.0, 0.74, 0.45) * on * dusk * 0.7;
  } else if (code < 10.5) {
    vbRough = 0.85;
  } else if (code < 11.5) {
    // festoon bulbs and the lamps of the saloon
    diffuseColor.rgb = vec3(0.6, 0.55, 0.45);
    vbRough = 0.3;
    vbEmit += vec3(1.0, 0.72, 0.38) * max(bulbs, vBWho.y * saloon) * dusk * 5.0;
  } else if (code < 12.5) {
    vbRough = 0.32;
    vbMetal = 0.6;
  } else if (code < 13.5) {
    // varnished wood with its grain
    vbRough = 0.34;
    float gr = vbHashF(vec2(floor(vBLocal.x * 90.0) + floor(vBLocal.y * 70.0), floor(vBLocal.z * 0.9)));
    diffuseColor.rgb *= 0.86 + 0.24 * gr;
  } else if (code < 14.5) {
    // canvas: panels sewn across the boat, a pocket of double cloth round every hoop, folds running out from it to the
    // eaves, and what the rain and the sun leave on it (the hoops of the "Moika" stand at -6.43 + 2.17 k)
    vbRough = 0.88;
    float pz = (vBLocal.z + 6.43) / 1.0858;
    float pw = max(fwidth(pz), 1e-4);
    float pe = abs(fract(pz + 0.5) - 0.5);
    float hoop = 1.0 - step(0.5, mod(floor(pz + 0.5), 2.0));
    float near = 1.0 - smoothstep(0.03, 0.3, pw);
    float half_ = mix(0.012, 0.045, hoop);
    float stitch = 1.0 - smoothstep(0.004, 0.009 + pw, abs(pe - half_));
    float pocket = (1.0 - smoothstep(half_, half_ + 0.004 + pw, pe)) * hoop;
    float fold = vbNoiseF(vec2(vBLocal.x * 7.0 + floor(pz + 0.5) * 17.0, pe * 2.6)) - 0.5;
    float soft = vbNoiseF(vBLocal.xz * vec2(1.7, 0.9) + floor(vBData.z / 64.0));
    float rain = vbNoiseF(vec2(vBLocal.z * 5.5, vBLocal.x * 0.7 + 31.0));
    float k = 1.0 + 0.2 * fold * exp(-pe * 7.0) * near + 0.13 * (soft - 0.5) + 0.12 * (rain - 0.5) * near;
    k *= 1.0 - 0.3 * stitch * near;
    k *= 1.0 - 0.1 * pocket * near;
    // bleached a little on the crown
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) + 0.04, 0.1 * soft) * k;
  } else if (code < 15.5) {
    vbRough = 0.92;
  } else if (code < 16.5) {
    // planks
    vbRough = 0.78;
    float pl = vBLocal.x * 8.0;
    float w = max(fwidth(pl), 0.001);
    float edge = smoothstep(0.0, 0.07 + w, fract(pl)) * smoothstep(0.0, 0.07 + w, 1.0 - fract(pl));
    float tone = vbHashF(vec2(floor(pl), floor(vBLocal.z * 0.45 + floor(pl) * 0.37)));
    float seen = 1.0 - smoothstep(0.25, 0.8, w);
    diffuseColor.rgb *= mix(0.93, (0.72 + 0.28 * edge) * (0.88 + 0.22 * tone), seen);
  } else if (code < 24.5) {
    vbRough = code < 20.5 ? 0.6 : 0.86;
  } else if (code > ${CODE.FACE - 0.5}) {
    vbRough = 0.6;
    vec3 face = diffuseColor.rgb;
    vbFace(face, length(vViewPosition), faceFw);
    diffuseColor.rgb = face;
  } else {
    // blankets: red tartan or plain fleece
    vbRough = 0.95;
    if (vBWho.x < 0.55) {
      vec2 q = vBUv * vec2(9.0, 9.0);
      float a = step(0.55, fract(q.x)), b = step(0.55, fract(q.y));
      vec3 c = mix(vec3(0.42, 0.025, 0.03), vec3(0.03, 0.035, 0.05), (a + b) * 0.36);
      float th = step(0.93, fract(q.x + 0.3)) + step(0.93, fract(q.y + 0.3));
      float far = smoothstep(0.3, 1.2, max(fwidth(q.x), fwidth(q.y)));
      diffuseColor.rgb = mix(mix(c, vec3(0.6, 0.55, 0.35), min(th, 1.0) * 0.6), vec3(0.27, 0.03, 0.035), far);
    } else diffuseColor.rgb = vBWho.x < 0.78 ? vec3(0.27, 0.27, 0.28) : vec3(0.09, 0.14, 0.24);
  }
  // under the lamps: the inside of a lit saloon, the deck under a string of bulbs
  if (code > 13.5 && code < 14.5) {
    vec3 through = mix(diffuseColor.rgb, sqrt(max(diffuseColor.rgb, vec3(0.0))), 0.22);
    vbEmit += through * vBWho.y * (uSunColor * uSunIntensity * max(uSunDir.y, 0.0) * 0.14 + uAmbientSky * uAmbientIntensity * 0.12);
    vbEmit += through * vBWho.y * vec3(1.0, 0.72, 0.42) * bulbs * dusk * 0.2;
  } else if (vBWho.y > 0.5) vbEmit += diffuseColor.rgb * vec3(1.0, 0.74, 0.48) * saloon * dusk * 0.85;
  else if (code > 12.5 && code < 14.5 || code > 15.5) vbEmit += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * bulbs * dusk * 0.16;
  if (code > 0.5 && code < 2.5 || code > 15.5 && code < 16.5) vbRough *= 1.0 - 0.45 * uWetness;
}
`;

/** Sky sheen of a pane: a fresnel term that does not depend on an environment map. */
const SHEEN = /* glsl */ `
  vec3 vv = normalize(vViewPosition);
  float fr = pow(1.0 - clamp(abs(dot(normal, vv)), 0.0, 1.0), 3.0);
  float day = 1.0 - smoothstep(0.2, 0.8, uNight);
`;

/**
 * Name atlas: one row of 512 x 64 per name, white text on black (shader reads red).
 * @param {string[]} names
 */
export function makeNameAtlas(names) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64 * 32;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < Math.min(32, names.length); i++) {
    let size = 46;
    g.font = `bold ${size}px "DejaVu Sans", "Arial", sans-serif`;
    while (g.measureText(names[i]).width > 480 && size > 20) {
      size -= 2;
      g.font = `bold ${size}px "DejaVu Sans", "Arial", sans-serif`;
    }
    g.fillText(names[i], 256, i * 64 + 32);
  }
  const t = new CanvasTexture(c);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  return t;
}

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, 'YXZ');
const _p = new Vector3();
const _s = new Vector3(1, 1, 1);

/** A 4-float look writer for `BatchedMesh.setColorAt` (it calls `toArray`). */
class Look {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.w = 0;
  }
  toArray(a, o) {
    a[o] = this.x;
    a[o + 1] = this.y;
    a[o + 2] = this.z;
    a[o + 3] = this.w;
    return a;
  }
}

function geometryOf(m) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(m.position, 3));
  g.setAttribute('normal', new BufferAttribute(m.normal, 4, true));
  g.setAttribute('color', new BufferAttribute(m.color, 4, true));
  g.setAttribute('buv', new BufferAttribute(m.uv, 2, true));
  g.setAttribute('aux', new BufferAttribute(m.aux, 2));
  g.setIndex(new BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * A level without the people on board, for the shadow of a boat some way off: they are four fifths of its triangles.
 * The boat keeps its own hull, roof and rails in the shadow map, so nothing on it is darkened by a coarser shape.
 * @param {import('./models.js').VesselModel} m @returns {import('./models.js').VesselModel}
 */
export function withoutPeople(m) {
  const map = new Int32Array(m.position.length / 3).fill(-1);
  const kept = [];
  const index = [];
  for (let t = 0; t < m.index.length; t += 3) {
    if (m.aux[m.index[t] * 2] >= PERSON_FROM) continue;
    for (let k = 0; k < 3; k++) {
      const v = m.index[t + k];
      if (map[v] < 0) map[v] = kept.push(v) - 1;
      index.push(map[v]);
    }
  }
  const pick = (src, size) => {
    const out = new src.constructor(kept.length * size);
    for (let i = 0; i < kept.length; i++) for (let k = 0; k < size; k++) out[i * size + k] = src[kept[i] * size + k];
    return out;
  };
  return { ...m, position: pick(m.position, 3), normal: pick(m.normal, 4), color: pick(m.color, 4), uv: pick(m.uv, 2), aux: pick(m.aux, 2), index: Uint32Array.from(index), triangles: index.length / 3, glass: null };
}

/**
 * @typedef {Object} BoatLook
 * @property {number} hull sRGB hex @property {number} band sRGB hex @property {number} name index 0..31
 * @property {number} seed 0..1023 @property {number} bits BITS @property {number} occupancy 0..1
 * @property {number} [hiddenSeat] a seat left empty with the one after it (the player's, and room for his elbows)
 * @property {number} [frontSeat] another one, with the one after it (in front of the player: nobody's head in the view)
 */

/** Bits, seats and occupancy in one float. A 32 bit float keeps sixteenths beside a seat number in the thousands. */
export function packLook(look) {
  const front = look.frontSeat | 0;
  const occ = Math.max(0, look.occupancy);
  return (look.bits | 0) + 16 * (look.hiddenSeat | 0) + 4096 * front + (front ? Math.min(15, Math.round(occ * 16)) / 16 : Math.min(0.999, occ));
}

export class BoatBatch {
  /**
   * @param {Object} ctx system context (scene, env)
   * @param {Object<string, import('./models.js').VesselModel[]>} models
   * @param {{capacity?: number, names?: string[], lights?: number}} [opts]
   */
  constructor(ctx, models, opts = {}) {
    this.ctx = ctx;
    const capacity = opts.capacity || 400;
    let verts = 0;
    let index = 0;
    let gv = 0;
    let gi = 0;
    for (const id in models) for (const m of models[id]) {
      verts += m.position.length / 3;
      index += m.index.length;
      if (m.glass) (gv += m.glass.position.length / 3), (gi += m.glass.index.length);
    }
    const bare = {};
    for (const id in models) {
      if (!models[id][1]) continue;
      const m = (bare[id] = withoutPeople(models[id][1]));
      verts += m.position.length / 3;
      index += m.index.length;
    }
    const u = ctx.env.uniforms;
    this.names = makeNameAtlas(opts.names || []);
    const shared = { uTime: u.uTime, uNight: u.uNight, uWetness: u.uWetness, uBoatNames: { value: this.names }, uSunDir: u.uSunDir, uSunColor: u.uSunColor, uSunIntensity: u.uSunIntensity, uAmbientSky: u.uAmbientSky, uAmbientIntensity: u.uAmbientIntensity };
    const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true });
    extendMaterial(mat, {
      id: 'boats',
      uniforms: shared,
      vertexHeader: VERTEX_HEADER,
      fragmentHeader: FRAGMENT_HEADER + FACE,
      vertex: { begin_vertex: { replace: BEGIN_VERTEX }, color_vertex: { replace: COLOR_VERTEX } },
      fragment: {
        color_fragment: SURFACE,
        roughnessmap_fragment: 'roughnessFactor = vbRough;',
        metalnessmap_fragment: 'metalnessFactor = vbMetal;',
        emissivemap_fragment: `totalEmissiveRadiance += vbEmit;
  if ((vBCode > 2.5 && vBCode < 3.5) || (vBCode > 8.5 && vBCode < 9.5)) {${SHEEN}
    totalEmissiveRadiance += vec3(0.30, 0.36, 0.44) * (0.10 + 0.7 * fr) * day;
  }`,
      },
    });
    mat.envMapIntensity = 1.0;
    this.material = mat;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    extendMaterial(depth, {
      id: 'boats-depth',
      uniforms: { uTime: u.uTime },
      vertexHeader: VERTEX_HEADER,
      vertex: { begin_vertex: { replace: BEGIN_VERTEX } },
    });
    this.depthMaterial = depth;
    // the panes: a dark tint, clearer straight on, the sky at a slant, a warm haze when the lamps are lit
    const pane = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide });
    pane.forceSinglePass = true;
    extendMaterial(pane, {
      id: 'boats-pane',
      uniforms: shared,
      vertexHeader: VERTEX_HEADER,
      fragmentHeader: FRAGMENT_HEADER,
      vertex: { begin_vertex: { replace: BEGIN_VERTEX }, color_vertex: { replace: COLOR_VERTEX } },
      fragment: {
        emissivemap_fragment: `{${SHEEN}
    float lit = vbBit(mod(floor(vBData.w), 16.0), 2.0) * smoothstep(0.12, 0.5, uNight);
    diffuseColor = vec4(0.02, 0.03, 0.035, mix(0.2, 0.86, fr));
    totalEmissiveRadiance += vec3(0.36, 0.43, 0.52) * (0.25 + 0.6 * fr) * day + vec3(1.0, 0.72, 0.42) * lit * 0.05;
  }`,
      },
    });
    this.paneMaterial = pane;

    const mesh = new BatchedMesh(capacity, verts, index, mat);
    mesh.name = 'boats';
    mesh.sortObjects = false;
    mesh.perObjectFrustumCulled = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    this.mesh = mesh;
    /** @type {Object<string, number[]>} geometry ids per type and level */
    this.geo = {};
    /** @type {Object<string, number>} geometry id per type of the middle level without people */
    this.bare = {};
    /** @type {Object<string, number[]>} triangles per type and level */
    this.tris = {};
    /** lamps per type (lod 0): Float32Array [x, y, z, kind] */
    this.lamps = {};
    /** geometry of the panes per type */
    this.pane = {};
    const glass = gv ? new BatchedMesh(GLASS_MAX, gv, gi, pane) : null;
    if (glass) {
      glass.name = 'boats-glass';
      glass.sortObjects = false;
      glass.frustumCulled = false;
      glass.castShadow = false;
      glass.receiveShadow = false;
      glass.renderOrder = 3;
      glass.visible = false;
      ctx.scene.add(glass);
    }
    this.glass = glass;
    for (const id in models) {
      this.geo[id] = [];
      this.tris[id] = [];
      for (const m of models[id]) {
        const g = geometryOf(m);
        this.geo[id].push(mesh.addGeometry(g));
        this.tris[id].push(m.triangles);
        g.dispose();
        if (m.glass && m.glass.index.length) {
          const q = geometryOf(m.glass);
          this.pane[id] = glass.addGeometry(q);
          q.dispose();
        }
      }
      if (bare[id]) {
        const g = geometryOf(bare[id]);
        this.bare[id] = mesh.addGeometry(g);
        g.dispose();
      }
      this.lamps[id] = models[id][0].lights;
    }
    ctx.scene.add(mesh);
    /** instance id -> { type, lod, visible, pane } */
    this.inst = new Map();
    this._look = new Look();
    this._panes = 0;
    // What the other passes draw of a boat. Its shadow: a close boat that of its middle level, a farther one its own
    // without the people. Its picture in the water: one level coarser, the waves break it up. By an open bridge at night
    // the river holds forty boats with a hundred people each, and every one is drawn four times a frame.
    const cast = (r, id) => {
      if (!r.visible || r.lod > 1) return;
      const g = r.lod === 0 ? this.geo[r.type][1] : this.bare[r.type];
      if (g !== undefined) mesh.setGeometryIdAt(id, g);
    };
    const mirrored = (r, id) => {
      const g = this.geo[r.type][r.lod + 1];
      if (r.visible && g !== undefined) mesh.setGeometryIdAt(id, g);
    };
    const back = (r, id) => {
      if (r.visible) mesh.setGeometryIdAt(id, this.geo[r.type][r.lod]);
    };
    mesh.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry, depthMaterial) => {
      this.inst.forEach(cast);
      BatchedMesh.prototype.onBeforeShadow.call(mesh, renderer, object, camera, shadowCamera, geometry, depthMaterial);
      this.inst.forEach(back);
    };
    mesh.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      const mirror = camera.userData.waterReflection === true;
      if (mirror) this.inst.forEach(mirrored);
      BatchedMesh.prototype.onBeforeRender.call(mesh, renderer, scene, camera, geometry, material, group);
      if (mirror) this.inst.forEach(back);
    };

    // far glow of the lamps at night
    const maxLights = opts.lights || 3000;
    this.glowPos = new Float32Array(maxLights * 3);
    this.glowCol = new Float32Array(maxLights * 4);
    const gg = new BufferGeometry();
    const pa = new BufferAttribute(this.glowPos, 3);
    pa.setUsage(DynamicDrawUsage);
    const ca = new BufferAttribute(this.glowCol, 4);
    ca.setUsage(DynamicDrawUsage);
    gg.setAttribute('position', pa);
    gg.setAttribute('color', ca);
    gg.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.glowGeo = gg;
    this.glowMat = new ShaderMaterial({
      uniforms: { uNight: u.uNight, uScale: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 color;
        uniform float uScale;
        varying vec4 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vC = color;
          float d = max(1.0, -mv.z);
          // (a negative size marks a navigation light: it is made to be seen from afar and never fades to nothing)
          float nav = step(color.a, 0.0);
          float s = uScale * abs(color.a) * 2.4 / d;
          gl_PointSize = clamp(s, mix(1.6, 2.4, nav), mix(9.0, 15.0, nav));
          // a bulb smaller than a pixel is dimmer instead: a string far off is a faint thread, not a bar of light
          vC.rgb *= mix(pow(clamp(s / 1.6, 0.001, 1.0), 1.3), 0.35 + 0.65 * clamp(s / 1.4, 0.0, 1.0), nav);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying vec4 vC;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = dot(p, p);
          if (r > 1.0) discard;
          float a = exp(-r * 3.5) * smoothstep(0.08, 0.5, uNight);
          gl_FragColor = vec4(vC.rgb * a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.glow = new Points(gg, this.glowMat);
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 5;
    this.glow.name = 'boats-glow';
    ctx.scene.add(this.glow);
    this.glowCount = 0;
    this.maxLights = maxLights;
  }

  /** Add an instance of a type (hidden until `set`). @returns {number} */
  add(type, lod = 2) {
    const id = this.mesh.addInstance(this.geo[type][lod]);
    const r = { type, lod, visible: true, pane: -1 };
    this.inst.set(id, r);
    if (lod === 0) this._near(id, r, true);
    return id;
  }

  /** The close level begins or ends: the panes come and go. */
  _near(id, r, on) {
    if (!this.glass) return;
    if (on && r.pane < 0 && this.pane[r.type] !== undefined && this._panes < GLASS_MAX) {
      r.pane = this.glass.addInstance(this.pane[r.type]);
      this._panes++;
      this.glass.setMatrixAt(r.pane, this.mesh.getMatrixAt(id, _m));
      this.mesh.getColorAt(id, this._look4 || (this._look4 = new Read4()));
      this.glass.setColorAt(r.pane, this._look4);
      this.glass.setVisibleAt(r.pane, r.visible);
    } else if (!on && r.pane >= 0) {
      this.glass.deleteInstance(r.pane);
      r.pane = -1;
      this._panes--;
    }
    this.glass.visible = this._panes > 0;
  }

  /** Remove an instance. */
  remove(id) {
    const r = this.inst.get(id);
    if (!r) return;
    if (r.lod === 0) this._near(id, r, false);
    this.mesh.deleteInstance(id);
    this.inst.delete(id);
  }

  /** Switch the level of detail. */
  setLod(id, lod) {
    const r = this.inst.get(id);
    if (!r || r.lod === lod) return;
    const was = r.lod;
    r.lod = lod;
    this.mesh.setGeometryIdAt(id, this.geo[r.type][lod]);
    if (was === 0) this._near(id, r, false);
    if (lod === 0) this._near(id, r, true);
  }

  setVisible(id, v) {
    const r = this.inst.get(id);
    if (!r || r.visible === v) return;
    r.visible = v;
    this.mesh.setVisibleAt(id, v);
    if (r.pane >= 0) this.glass.setVisibleAt(r.pane, v);
  }

  /**
   * Place an instance: position of the waterline origin, yaw (radians, 0 = bow north, i.e. towards -Z),
   * pitch (bow up positive), roll (starboard down positive), and its look.
   * @param {BoatLook} [look]
   */
  set(id, x, y, z, yaw, pitch, roll, look) {
    _e.set(pitch, yaw, -roll, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _m.compose(_p, _q, _s);
    this.mesh.setMatrixAt(id, _m);
    const r = this.inst.get(id);
    if (r.pane >= 0) this.glass.setMatrixAt(r.pane, _m);
    if (look) {
      const L = this._look;
      L.x = look.hull & 0xffffff;
      L.y = look.band & 0xffffff;
      L.z = (look.name | 0) + 64 * (look.seed | 0);
      L.w = packLook(look);
      this.mesh.setColorAt(id, L);
      if (r.pane >= 0) this.glass.setColorAt(r.pane, L);
    }
  }

  /** Start filling the night glow. @param {{x: number, z: number}} [eye] who looks: the navigation lights are screened */
  glowBegin(eye = null) {
    this.glowCount = 0;
    this.glowEye = eye;
  }

  /**
   * Add the lamps of a type at a transform: `m` a Matrix4 (local to world). `mask`: 1 navigation lights, 2 bulbs.
   * `every` thins out the bulbs.
   */
  glowAdd(type, m, mask = 3, every = 3, bright = 1) {
    const L = this.lamps[type];
    if (!L) return;
    const e = m.elements;
    const P = this.glowPos;
    const C = this.glowCol;
    let k = 0;
    // a ship's lights are lanterns made to be seen two miles off
    const ship = TYPES[type].length > 60 ? 3 : 1;
    for (let i = 0; i < L.length; i += 4) {
      const kind = L[i + 3];
      if (kind < 3 ? !(mask & 1) : !(mask & 2)) continue;
      if (kind === 3 && k++ % every) continue;
      if (this.glowCount >= this.maxLights) return;
      const x = L[i], y = L[i + 1], z = L[i + 2];
      const o = this.glowCount * 3;
      P[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const c = this.glowCount * 4;
      C[c] = kind === 1 ? 0.1 : 1.0;
      C[c + 1] = kind === 0 ? 0.08 : kind === 1 ? 1.0 : kind === 2 ? 0.95 : 0.7;
      C[c + 2] = kind === 0 ? 0.05 : kind === 1 ? 0.35 : kind === 2 ? 0.85 : 0.35;
      // the halo in units of 2.4 m: that of a bulb is no wider than the space to the next one; navigation
      // lights are marked by the sign
      C[c + 3] = (kind === 3 ? 0.2 : (kind === 2 ? -0.3 : -0.26) * ship) * bright;
      if (kind !== 3 && this.glowEye) {
        const dx = this.glowEye.x - P[o];
        const dz = this.glowEye.z - P[o + 2];
        const s = lightSector(kind, ship === 1 ? '' : z > TYPES[type].length / 2 - 1 ? 'stern' : 'mast', dx * e[0] + dz * e[2], -(dx * e[8] + dz * e[10]));
        if (s <= 0.02) continue;
        C[c] *= s;
        C[c + 1] *= s;
        C[c + 2] *= s;
      }
      this.glowCount++;
    }
  }

  /** Finish the glow for this frame. @param {number} night 0..1 @param {number} viewHeight pixels */
  glowEnd(night, viewHeight = 720) {
    const g = this.glowGeo;
    this.glow.visible = night > 0.08 && this.glowCount > 0;
    if (!this.glow.visible) return;
    g.setDrawRange(0, this.glowCount);
    const p = g.attributes.position;
    const c = g.attributes.color;
    p.clearUpdateRanges();
    c.clearUpdateRanges();
    p.addUpdateRange(0, this.glowCount * 3);
    c.addUpdateRange(0, this.glowCount * 4);
    p.needsUpdate = true;
    c.needsUpdate = true;
    this.glowMat.uniforms.uScale.value = viewHeight * 0.9;
  }

  /** Triangles of the visible instances (approximate: before frustum culling). */
  triangles() {
    let t = 0;
    for (const r of this.inst.values()) if (r.visible) t += this.tris[r.type][r.lod];
    return t;
  }

  dispose() {
    this.ctx.scene.remove(this.mesh);
    if (this.glass) {
      this.ctx.scene.remove(this.glass);
      this.glass.dispose();
    }
    this.ctx.scene.remove(this.glow);
    this.mesh.dispose();
    this.material.dispose();
    this.paneMaterial.dispose();
    this.depthMaterial.dispose();
    this.glowGeo.dispose();
    this.glowMat.dispose();
    if (this.names) this.names.dispose();
  }
}

/** Reads back an instance colour (four floats) through `getColorAt`. */
class Read4 extends Look {
  constructor() {
    super();
    this.isVector4 = true;
  }
  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }
  fromArray(a, o) {
    this.x = a[o];
    this.y = a[o + 1];
    this.z = a[o + 2];
    this.w = a[o + 3];
    return this;
  }
}
