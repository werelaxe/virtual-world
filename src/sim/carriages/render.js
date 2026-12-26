/**
 * Drawing the carriages: instanced horses (one draw, one shadow draw) and instanced vehicles (one draw, one shadow
 * draw). Every instance reads its pose from a float texture (one row per instance, `gl_InstanceID`), so the
 * vertex shader re-poses the shared rest geometry: the horse's legs, neck, head, ears and tail (gait.js `POSE`),
 * the vehicle's wheels, front axle, hood, reins and traces (vehicles.js `VPOSE`).
 *
 * Lit with MeshStandardMaterial extended through core/shader.js, so shadows, fog, tone mapping and wetness keep
 * working; the depth materials carry the same vertex code so the shadows move with the legs.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  InstancedBufferGeometry,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  RGBADepthPacking,
  RGBAFormat,
  Sphere,
  Vector3,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { RIG, PART, REGION } from './horse.js';
import { POSE } from './gait.js';
import { VSTRIDE } from './mesh.js';
import { GEO_W } from './pack.js';
import { VPART, VREG, TYPES, VP, VPOSE } from './vehicles.js';

const f = (v) => {
  const s = v.toFixed(5);
  return s.includes('.') ? s : s + '.0';
};
const v2 = (a) => `vec2(${f(a[0])}, ${f(a[1])})`;

/* ------------------------------------------------------------------------------------------ horses */

const HORSE_TEXELS = POSE / 4;

const HORSE_VERTEX = /* glsl */ `
uniform highp sampler2D uHPose;
attribute vec4 aRig;
attribute vec4 aPaint;
vec4 hpT(int k) { return texelFetch(uHPose, ivec2(k, gl_InstanceID), 0); }
// rigid motion of the sagittal plane (gait.js segmentMotions): z' = oz + c z + s y, y' = oy - s z + c y
vec3 hpSeg(vec3 p, vec4 S) { return vec3(p.x, S.w - S.y * p.z + S.x * p.y, S.z + S.x * p.z + S.y * p.y); }
vec3 hpSegN(vec3 n, vec4 S) { return vec3(n.x, -S.y * n.z + S.x * n.y, S.x * n.z + S.y * n.y); }
// pitch about the x axis through a pivot (z, y): front up when a > 0
vec3 hpPitch(vec3 p, vec2 piv, float a) {
  float c = cos(a); float s = sin(a);
  vec2 r = vec2(p.z - piv.x, p.y - piv.y);
  return vec3(p.x, piv.y + r.x * s + r.y * c, piv.x + r.x * c - r.y * s);
}
vec3 hpPitchN(vec3 n, float a) { float c = cos(a); float s = sin(a); return vec3(n.x, n.z * s + n.y * c, n.z * c - n.y * s); }
// yaw about the vertical through (0, z0): towards +x (left) when b > 0
vec3 hpYaw(vec3 p, float z0, float b) {
  float c = cos(b); float s = sin(b);
  float z = p.z - z0;
  return vec3(p.x * c + z * s, p.y, z0 - p.x * s + z * c);
}
vec3 hpYawN(vec3 n, float b) { float c = cos(b); float s = sin(b); return vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); }
vec3 hpTorso(vec3 p, vec4 T2) {
  vec3 q = hpPitch(p, ${v2(RIG.torso)}, T2.y);
  q.y += T2.x + p.x * T2.z;
  return q;
}
void hpPose(out vec3 P, out vec3 N, out vec4 T1) {
  vec4 T0 = hpT(0);
  T1 = hpT(1);
  vec4 T2 = hpT(2);
  int part = int(aRig.x + 0.5);
  vec3 p = position;
  vec3 n = normal;
  if (part == ${PART.LEG}) {
    int leg = int(aRig.y + 0.5);
    int seg = int(aRig.z + 0.5);
    vec4 S = hpT(8 + leg * 4 + seg);
    vec3 q = hpSeg(p, S);
    vec3 m = hpSegN(n, S);
    float w = aRig.w;
    if (w > 0.001) {
      vec3 q2; vec3 m2;
      if (seg == 0) {
        q2 = hpTorso(p, T2);
        m2 = hpPitchN(n, T2.y);
      } else {
        vec4 S2 = hpT(8 + leg * 4 + seg - 1);
        q2 = hpSeg(p, S2);
        m2 = hpSegN(n, S2);
      }
      q = mix(q, q2, w);
      m = mix(m, m2, w);
    }
    p = q;
    n = m;
  } else {
    if (part != ${PART.BODY}) {
      vec4 T3 = hpT(3);
      vec4 T4 = hpT(4);
      if (part == ${PART.TAIL}) {
        float u = aRig.y;
        float lift = T4.w * (0.4 + 0.6 * u);
        p = hpPitch(p, ${v2(RIG.tail)}, -lift);
        n = hpPitchN(n, -lift);
        float sw = T4.z * (0.25 + 0.75 * u);
        p = hpYaw(p, ${f(RIG.tail[0])}, sw);
        n = hpYawN(n, sw);
      } else {
        float wn = 1.0;
        float wh = 1.0;
        if (part == ${PART.NECK}) { wn = aRig.y; wh = aRig.z; }
        if (part == ${PART.EAR}) {
          float e = aRig.y > 0.0 ? T4.x : T4.y;
          float k = smoothstep(0.0, 0.25, aRig.z);
          vec2 base = vec2(${f(RIG.ear[2])}, ${f(RIG.ear[1])});
          p = mix(p, hpPitch(p, base, -e), k);
          n = hpPitchN(n, -e * k);
        }
        if (part == ${PART.PLUME}) {
          vec4 T5 = hpT(5);
          p.z += T5.x * aRig.y * 0.12;
          p.x += T5.x * aRig.y * 0.05;
        }
        p = hpPitch(p, ${v2(RIG.poll)}, T3.z * wh);
        n = hpPitchN(n, T3.z * wh);
        p = hpYaw(p, ${f(RIG.poll[0])}, T3.w * wh);
        n = hpYawN(n, T3.w * wh);
        p = hpPitch(p, ${v2(RIG.neck)}, T3.x * wn);
        n = hpPitchN(n, T3.x * wn);
        p = hpYaw(p, ${f(RIG.neck[0])}, T3.y * wn);
        n = hpYawN(n, T3.y * wn);
      }
    }
    p = hpTorso(p, T2);
    n = hpPitchN(n, T2.y);
  }
  // harness this horse does not wear: collapse to a point
  int grp = int(aPaint.z + 0.5);
  if (grp > 0 && ((int(T1.w + 0.5) >> grp) & 1) == 0) p = vec3(0.0, -30.0, 0.0);
  p *= T1.x;
  float c = cos(T0.w); float s = sin(T0.w);
  P = vec3(T0.x + p.x * c + p.z * s, T0.y + p.y, T0.z - p.x * s + p.z * c);
  N = normalize(vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c) + vec3(0.0, 1e-5, 0.0));
}
`;

const HORSE_VARYINGS = /* glsl */ `
varying vec3 vHRest;
varying vec4 vHPaint;
varying vec4 vHCoat;
varying vec4 vHLook0;
varying vec4 vHLook1;
`;

const HORSE_VERTEX_MAIN = /* glsl */ `
vec3 hpP; vec3 hpN; vec4 hpT1;
hpPose(hpP, hpN, hpT1);
vHRest = position;
vHPaint = aPaint;
vHCoat = vec4(hpT1.y, hpT1.z, hpT1.w, hpT1.x);
vHLook0 = hpT(6);
vHLook1 = hpT(7);
vec3 objectNormal = hpN;
#ifdef USE_TANGENT
vec3 objectTangent = vec3(1.0, 0.0, 0.0);
#endif
`;

const HORSE_FRAGMENT = /* glsl */ `
uniform float uWetness;
#include <vw_noise>
vec3 hpAlbedo; float hpRough; float hpMetal;
vec3 hpLin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 hpHex(float r, float g, float b) { return hpLin(vec3(r, g, b) / 255.0); }
// distance to the nearest of scattered points, a point a cell (looks at the eight cells round the place)
float hpCells(vec3 p) {
  vec3 b = floor(p - 0.5);
  float d = 1.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = b + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1);
    vec3 h = fract(sin(vec3(dot(c, vec3(12.7, 31.1, 74.7)), dot(c, vec3(26.9, 18.3, 24.6)), dot(c, vec3(11.3, 27.1, 12.4)))) * 4375.85);
    vec3 r = c + 0.5 + 0.55 * (h - 0.5) - p;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}
void hpSurface() {
  int region = int(vHPaint.x + 0.5);
  float pat = vHPaint.y;
  float ao = vHPaint.w;
  int coat = int(vHCoat.x + 0.5);
  float seed = vHCoat.y;
  vec3 q = vHRest;
  // (which part of the skin: horse.js b1)
  bool onHead = pat > 2.5 && pat < 5.0;
  bool onEar = pat > 5.0;
  bool onLeg = pat > -0.001 && pat < 1.5;
  bool onBody = pat < -0.001;
  int leg = (q.z > 0.0 ? 0 : 2) + (q.x > 0.0 ? 0 : 1);
  hpRough = 0.55;
  hpMetal = 0.0;
  // coat colour of this spot
  vec3 base;
  vec3 hair;
  int socks = int(vHLook0.z + 0.5); // (rounded first: an interpolated 4.0 may arrive as 3.9999 and speckle the legs)
  float n1 = vwNoise3(q * 7.0 + seed * 31.0);
  float n2 = vwNoise3(q * 30.0);
  // (a white sock ends in a ragged line at half the cannon or above the fetlock)
  float sockTop = 0.8 + 0.06 * fract(seed * 5.1 + float(leg) * 0.37) - 0.03 * n2;
  float sock = onLeg && ((socks >> leg) & 1) == 1 ? smoothstep(sockTop - 0.008, sockTop + 0.008, pat) : 0.0;
  // the head in its own frame: along from the poll, towards the face
  vec2 hr = vec2(q.z - ${f(RIG.poll[0])}, q.y - ${f(RIG.poll[1])});
  float along = dot(hr, ${v2(RIG.headDir)});
  float faceOff = dot(hr, vec2(0.866, 0.5));
  float ax = abs(q.x);
  float muzzle = onHead ? smoothstep(0.5, 0.585, along + 0.03 * (n2 - 0.5)) : 0.0;
  float blaze = 0.0;
  if (onHead && vHLook0.w > 0.5) blaze = (1.0 - smoothstep(0.0, 0.006, ax - 0.012 - 0.016 * smoothstep(0.24, 0.1, along) - 0.008 * vwNoise3(q * 26.0))) * step(0.03, faceOff) * smoothstep(0.05, 0.09, along) * (1.0 - smoothstep(0.42, 0.5, along));
  if (coat == 0) {
    // grey: light dapples in a darker net over the ribs and the haunch, dark legs, muzzle and knees; old greys nearly white
    float d = vHLook1.y;
    vec3 light = hpHex(226.0, 223.0, 216.0);
    vec3 dark = mix(hpHex(176.0, 173.0, 168.0), hpHex(104.0, 101.0, 98.0), d);
    float cell = hpCells(q * 14.0 + seed * 17.0 + 0.9 * vec3(n1, vwNoise3(q * 6.0 + 3.0), vwNoise3(q * 6.0 + 9.0)));
    float where = onBody || onLeg ? smoothstep(0.75, 1.0, q.y) * (0.65 + 0.7 * vwNoise3(q * 3.0 + 7.0)) : 0.25;
    where *= 0.45 + 0.55 * smoothstep(0.5, -0.1, q.z);
    float dap = smoothstep(0.66, 0.22, cell + 0.16 * (n2 - 0.5)) * (0.45 + 0.55 * n1);
    base = mix(light, mix(dark, light, dap * 0.68), clamp(where, 0.0, 1.0) * (0.25 + 0.75 * d));
    base = mix(base, light, smoothstep(1.0, 0.82, q.y) * (onLeg ? 0.0 : 0.7));
    if (onLeg) base = mix(base, dark * 0.62, smoothstep(0.3, 0.6, pat) * (0.2 + 0.75 * d));
    if (onHead) base = mix(base, dark, (0.15 + 0.45 * d) * smoothstep(0.02, 0.35, along) * (0.7 + 0.6 * n1));
    base = mix(base, hpHex(66.0, 60.0, 58.0), muzzle);
    hair = mix(hpHex(208.0, 203.0, 194.0), hpHex(92.0, 87.0, 84.0), clamp(fract(seed * 7.3) * 1.3 * d, 0.0, 1.0));
  } else if (coat == 1) {
    // bay: red-brown, darker along the back, lighter in the flank, black points; the muzzle mealy round the dark lips
    base = mix(hpHex(107.0, 58.0, 34.0), hpHex(84.0, 46.0, 28.0), n1);
    base = mix(base, hpHex(66.0, 36.0, 22.0), smoothstep(1.42, 1.66, q.y) * (onBody ? 0.8 : 0.35));
    base = mix(base, hpHex(128.0, 80.0, 50.0), smoothstep(1.02, 0.84, q.y) * (onLeg || onHead ? 0.0 : 0.6));
    float dapB = smoothstep(0.6, 0.3, hpCells(q * 15.0 + seed * 17.0));
    base *= 1.0 + 0.16 * dapB * smoothstep(0.9, 1.1, q.y) * (onBody || onLeg ? 1.0 : 0.0);
    if (onLeg) base = mix(base, hpHex(26.0, 21.0, 18.0), smoothstep(0.36, 0.52, pat + 0.05 * n1));
    base = mix(base, hpHex(52.0, 36.0, 29.0), muzzle);
    if (onEar) base = mix(base, hpHex(26.0, 21.0, 18.0), smoothstep(2.16, 2.24, q.y));
    hair = hpHex(22.0, 18.0, 16.0);
  } else if (coat == 2) {
    // black, rusty where the sun has been at it
    base = mix(hpHex(25.0, 22.0, 21.0), hpHex(42.0, 33.0, 28.0), n1 * 0.6 + muzzle * 0.5);
    hair = hpHex(20.0, 17.0, 16.0);
  } else {
    // piebald: great black and white patches with a clean edge, the head dark, the legs white
    float pn = vwNoise3(q * 2.3 + seed * 13.0) * 0.76 + vwNoise3(q * 6.0 + seed * 5.0) * 0.2 + n2 * 0.04;
    float blackPatch = smoothstep(0.488, 0.512, pn);
    if (onHead || onEar) blackPatch = 1.0;
    if (onLeg) blackPatch *= 1.0 - smoothstep(0.3, 0.4, pat);
    base = mix(hpHex(230.0, 226.0, 218.0), hpHex(28.0, 25.0, 23.0), blackPatch);
    hair = mix(hpHex(222.0, 217.0, 208.0), hpHex(24.0, 21.0, 19.0), step(0.5, fract(seed * 3.7)));
  }
  base = mix(base, hpHex(234.0, 230.0, 222.0), max(sock, blaze));
  if (region == ${REGION.COAT}) {
    // the short hair: fine strokes that run down and back, a satin gloss
    float strokes = vwNoise3(vec3(q.x * 160.0, (q.y + q.z * 0.5) * 34.0, (q.z - q.y * 0.5) * 160.0));
    hpAlbedo = base * (0.86 + 0.28 * strokes);
    hpRough = 0.6 + 0.16 * (strokes - 0.5);
    if (onHead) {
      // nostril, lips and the skin round the eye are bare and dark
      float nost = 1.0 - smoothstep(0.6, 1.05, length((vec3(ax, along, faceOff) - vec3(0.05, 0.561, 0.026)) / vec3(0.012, 0.018, 0.0095)));
      float lips = (1.0 - smoothstep(0.0, 0.005, abs(faceOff + 0.029))) * smoothstep(0.525, 0.54, along);
      float eye = 1.0 - smoothstep(0.7, 1.35, length((vec2(along, faceOff) - vec2(0.2, 0.026)) / vec2(0.032, 0.021)));
      hpAlbedo = mix(hpAlbedo, hpHex(30.0, 25.0, 24.0), clamp(max(eye * 0.8, lips * 0.7), 0.0, 1.0));
      hpAlbedo *= 1.0 - 0.9 * nost;
      hpRough = mix(hpRough, 0.62, muzzle);
    }
  } else if (region == ${REGION.HAIR} || region == ${REGION.FEATHER}) {
    hpAlbedo = region == ${REGION.FEATHER} ? mix(base, hair, 0.5) : hair;
    hpAlbedo = mix(hpAlbedo, hpHex(226.0, 221.0, 210.0), region == ${REGION.FEATHER} ? sock : 0.0);
    hpAlbedo *= (0.78 + 0.4 * pat) * (0.8 + 0.4 * vwNoise3(vec3(q.x * 210.0, q.y * 12.0, q.z * 210.0)));
    hpRough = 0.5;
  } else if (region == ${REGION.HOOF}) {
    // horn: rings of growth down the wall, darker under the coronet
    vec3 horn = coat == 0 || sock > 0.5 || coat == 3 ? hpHex(112.0, 101.0, 86.0) : hpHex(58.0, 52.0, 46.0);
    hpAlbedo = horn * (0.72 + 0.28 * smoothstep(0.0, 0.25, pat)) * (0.95 + 0.05 * sin(pat * 42.0 + 3.0 * n2)) * (0.85 + 0.3 * vwNoise3(vec3(q.x * 90.0, q.y * 8.0, q.z * 90.0)));
    hpRough = 0.7;
  } else if (region == ${REGION.SOLE}) {
    hpAlbedo = pat < 0.5 ? hpHex(74.0, 66.0, 57.0) : pat < 1.5 ? hpHex(34.0, 28.0, 26.0) : mix(base, hpHex(92.0, 74.0, 66.0), 0.6);
    hpRough = pat < 0.5 ? 0.95 : 0.7;
  } else if (region == ${REGION.EYE}) {
    hpAlbedo = hpHex(22.0, 12.0, 8.0);
    hpRough = 0.06;
  } else if (region == ${REGION.LEATHER}) {
    hpAlbedo = hpHex(20.0, 18.0, 17.0);
    hpRough = 0.52;
  } else if (region == ${REGION.BRASS}) {
    hpAlbedo = hpHex(214.0, 170.0, 84.0);
    hpRough = 0.3;
    hpMetal = 1.0;
  } else if (region == ${REGION.STEEL}) {
    hpAlbedo = hpHex(170.0, 170.0, 168.0);
    hpRough = 0.35;
    hpMetal = 1.0;
  } else if (region == ${REGION.PLUME}) {
    int pc = int(vHLook0.x + 0.5);
    vec3 red = hpHex(179.0, 21.0, 42.0);
    vec3 white = hpHex(237.0, 235.0, 228.0);
    hpAlbedo = pc == 0 ? red : pc == 1 ? white : mix(red, white, step(0.5, fract(q.y * 9.0)));
    hpRough = 0.8;
  } else if (region == ${REGION.RUG} || region == ${REGION.RUG_TRIM}) {
    int rc = int(vHLook0.y + 0.5);
    vec3 rug = rc == 0 ? hpHex(94.0, 20.0, 24.0) : rc == 1 ? hpHex(30.0, 58.0, 42.0) : rc == 2 ? hpHex(28.0, 37.0, 64.0) : hpHex(70.0, 60.0, 52.0);
    // (a woollen cloth with a double stripe along the hems and a check in the plain one)
    float hem = min(min(abs(q.z - 0.3), abs(q.z + 0.84)), abs(q.y - 0.96));
    vec2 ck = abs(fract(vec2(q.z, q.y) * 5.0) - 0.5);
    if (rc == 3) rug = mix(rug, hpHex(38.0, 34.0, 32.0), 0.45 * (step(ck.x, 0.13) + step(ck.y, 0.13)));
    else rug = mix(rug, hpHex(196.0, 168.0, 104.0), 1.0 - smoothstep(0.012, 0.016, hem));
    hpAlbedo = region == ${REGION.RUG} ? rug * (0.8 + 0.4 * vwNoise3(q * vec3(90.0, 90.0, 260.0))) : hpHex(172.0, 134.0, 60.0);
    hpRough = region == ${REGION.RUG} ? 0.9 : 0.5;
  } else if (region == ${REGION.CLOTH}) {
    int cc = int(vHLook1.x + 0.5);
    hpAlbedo = cc == 0 ? hpHex(125.0, 28.0, 34.0) : cc == 1 ? hpHex(28.0, 37.0, 70.0) : cc == 2 ? hpHex(31.0, 59.0, 45.0) : hpHex(122.0, 31.0, 43.0);
    hpRough = 0.85;
  } else {
    hpAlbedo = vec3(0.5);
  }
  // wet coat: darker and glossier
  if (region <= ${REGION.HOOF} || region == ${REGION.FEATHER} || region == ${REGION.RUG}) {
    hpAlbedo *= 1.0 - 0.3 * uWetness;
    hpRough *= 1.0 - 0.45 * uWetness;
  }
  hpAlbedo *= ao;
}
`;

/** Instanced horses. */
export class HorseBatch {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {{vertices: Float32Array, indices: Uint16Array|Uint32Array}} model horse.js `buildHorse`
   * @param {number} capacity
   * @param {{shadows?: boolean}} [opts]
   */
  constructor(ctx, model, capacity, opts = {}) {
    this.capacity = capacity;
    this.data = new Float32Array(capacity * POSE);
    const tex = new DataTexture(this.data, HORSE_TEXELS, capacity, RGBAFormat, FloatType);
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.texture = tex;
    const geom = new InstancedBufferGeometry();
    const v = model.vertices;
    const n = v.length / VSTRIDE;
    const pos = new Float32Array(n * 3);
    const nrm = new Float32Array(n * 3);
    const rig = new Float32Array(n * 4);
    const paint = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * VSTRIDE;
      pos.set(v.subarray(o, o + 3), i * 3);
      nrm.set(v.subarray(o + 3, o + 6), i * 3);
      rig.set(v.subarray(o + 6, o + 10), i * 4);
      paint.set(v.subarray(o + 10, o + 14), i * 4);
    }
    geom.setAttribute('position', new BufferAttribute(pos, 3));
    geom.setAttribute('normal', new BufferAttribute(nrm, 3));
    geom.setAttribute('aRig', new BufferAttribute(rig, 4));
    geom.setAttribute('aPaint', new BufferAttribute(paint, 4));
    geom.setIndex(new BufferAttribute(model.indices, 1));
    geom.instanceCount = 0;
    geom.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.triangles = model.indices.length / 3;
    const u = ctx.env.uniforms;
    const uniforms = { uHPose: { value: tex }, uWetness: u.uWetness };
    const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
    mat.userData.lampBody = true;
    extendMaterial(mat, {
      id: 'carriage-horse',
      uniforms,
      vertexHeader: HORSE_VERTEX + HORSE_VARYINGS,
      fragmentHeader: HORSE_VARYINGS + HORSE_FRAGMENT,
      vertex: {
        beginnormal_vertex: { replace: HORSE_VERTEX_MAIN },
        begin_vertex: { replace: 'vec3 transformed = hpP;' },
      },
      fragment: {
        color_fragment: 'hpSurface(); diffuseColor.rgb = hpAlbedo;',
        roughnessmap_fragment: 'roughnessFactor = hpRough;',
        metalnessmap_fragment: 'metalnessFactor = hpMetal;',
      },
    });
    const mesh = new Mesh(geom, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = opts.shadows !== false;
    mesh.receiveShadow = true;
    mesh.name = 'carriages-horses';
    if (mesh.castShadow) {
      const dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      extendMaterial(dm, {
        id: 'carriage-horse-depth',
        uniforms: { uHPose: uniforms.uHPose },
        vertexHeader: HORSE_VERTEX,
        vertex: { begin_vertex: { replace: 'vec3 hpP; vec3 hpN; vec4 hpT1; hpPose(hpP, hpN, hpT1); vec3 transformed = hpP;' } },
      });
      mesh.customDepthMaterial = dm;
    }
    this.mesh = mesh;
    this.meshes = [mesh];
    this.count = 0;
  }

  begin() {
    this.count = 0;
  }

  /**
   * Room for one more horse: returns the offset to write a `POSE` into `this.data`, or -1 when full.
   * @returns {number}
   */
  slot() {
    if (this.count >= this.capacity) return -1;
    return this.count++ * POSE;
  }

  end() {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count > 0) this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.customDepthMaterial) this.mesh.customDepthMaterial.dispose();
    this.texture.dispose();
  }
}

/* ---------------------------------------------------------------------------------------- vehicles */

const VEHICLE_TEXELS = VPOSE / 4;

const VEHICLE_VERTEX = /* glsl */ `
uniform highp sampler2D uVPose;
uniform highp sampler2D uVGeo;
vec4 vpT(int k) { return texelFetch(uVPose, ivec2(k, gl_InstanceID), 0); }
vec4 vgT(int i) { return texelFetch(uVGeo, ivec2(i % ${GEO_W}, i / ${GEO_W}), 0); }
vec3 vpYaw(vec3 p, float a) { float c = cos(a); float s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
// rigid motion of the (z, y) plane about a pivot by angle a: z' = z c + y s, y' = -z s + y c
vec3 vpRot(vec3 p, vec2 piv, float a) {
  float c = cos(a); float s = sin(a);
  vec2 r = vec2(p.z - piv.x, p.y - piv.y);
  return vec3(p.x, piv.y - r.x * s + r.y * c, piv.x + r.x * c + r.y * s);
}
vec3 vpRotN(vec3 n, float a) { float c = cos(a); float s = sin(a); return vec3(n.x, -n.z * s + n.y * c, n.z * c + n.y * s); }
vec3 vpLinePoint(int l, float t) {
  if (l < 4) {
    int b = ${VP.LINES / 4} + l * 3;
    vec3 p0 = vpT(b).xyz; vec3 p1 = vpT(b + 1).xyz; vec3 p2 = vpT(b + 2).xyz;
    if (t < 0.25) {
      float u = t / 0.25;
      return mix(p0, p1, u) - vec3(0.0, 0.03 * 4.0 * u * (1.0 - u), 0.0);
    }
    float u = (t - 0.25) / 0.75;
    return mix(p1, p2, u) - vec3(0.0, 0.16 * 4.0 * u * (1.0 - u), 0.0);
  }
  int b = ${VP.LINES / 4} + 12 + (l - 4) * 2;
  vec3 p0 = vpT(b).xyz; vec3 p1 = vpT(b + 1).xyz;
  return mix(p0, p1, t) - vec3(0.0, 0.05 * 4.0 * t * (1.0 - t), 0.0);
}
void vpPose(out vec3 P, out vec3 N, out vec4 G1, out vec4 G2, out vec4 G3) {
  vec4 H = vpT(4);
  int vid = gl_VertexID;
  G1 = vec4(0.0); G2 = vec4(0.0); G3 = vec4(0.0);
  if (float(vid) >= H.y - 0.5) { P = vec3(0.0, -40.0, 0.0); N = vec3(0.0, 1.0, 0.0); return; }
  int base = int(H.x + 0.5) + vid * 4;
  vec4 g0 = vgT(base);
  G1 = vgT(base + 1);
  G2 = vgT(base + 2);
  G3 = vgT(base + 3);
  vec3 p = g0.xyz;
  vec3 n = G1.xyz;
  int part = int(g0.w + 0.5);
  // group mask
  int grp = int(G3.x + 0.5);
  if (grp > 0 && ((int(H.z + 0.5) >> grp) & 1) == 0) { P = vec3(0.0, -40.0, 0.0); N = vec3(0.0, 1.0, 0.0); return; }
  if (part == ${VPART.LINE}) {
    int l = int(G2.x + 0.5);
    float t = G2.y;
    float ang = G2.z;
    vec3 c = vpLinePoint(l, t);
    vec3 d = vpLinePoint(l, min(1.0, t + 0.02)) - vpLinePoint(l, max(0.0, t - 0.02));
    d = normalize(d + vec3(1e-5, 0.0, 0.0));
    vec3 sd = cross(d, vec3(0.0, 1.0, 0.0));
    float sl = length(sd);
    sd = sl > 1e-4 ? sd / sl : vec3(1.0, 0.0, 0.0);
    vec3 up = cross(sd, d);
    float rad = l < 4 ? 0.009 : 0.016;
    vec3 o = cos(ang) * sd + sin(ang) * up;
    P = c + o * rad;
    N = o;
    return;
  }
  vec4 F;
  if (part == ${VPART.FRONT} || (part == ${VPART.WHEEL} && G2.x > 0.5)) F = vpT(1);
  else F = vpT(0);
  if (part == ${VPART.WHEEL}) {
    int k = (G2.x > 0.5 ? 2 : 0) + (G2.y > 0.0 ? 0 : 1);
    vec4 S = vpT(2);
    float a = k == 0 ? S.x : k == 1 ? S.y : k == 2 ? S.z : S.w;
    p = vpRot(p, vec2(0.0, G2.z), a);
    n = vpRotN(n, a);
  } else if (part == ${VPART.BODY} || part == ${VPART.WHIP}) {
    vec4 W = vpT(3);
    if (part == ${VPART.WHIP}) {
      float h = G2.x;
      p.z += W.w * h * h * 0.35;
      p.x += W.w * h * h * 0.12;
    }
    // the body on its springs: pitch and roll about a point over the middle of the body, and bob
    p = vpRot(p, vec2(0.6, 1.0), -W.y);
    n = vpRotN(n, -W.y);
    p.y += W.x + p.x * W.z;
  }
  P = F.xyz + vpYaw(p, F.w);
  N = normalize(vpYaw(n, F.w) + vec3(0.0, 1e-5, 0.0));
}
`;

const VEHICLE_VARYINGS = /* glsl */ `
varying vec4 vVPaint;
varying vec4 vVCol;
varying vec4 vVLook;
varying vec3 vVLocal;
varying float vVLamps;
`;

const VEHICLE_VERTEX_MAIN = /* glsl */ `
vec3 vpP; vec3 vpN; vec4 vpG1; vec4 vpG2; vec4 vpG3;
vpPose(vpP, vpN, vpG1, vpG2, vpG3);
vVPaint = vec4(vpG1.w, vpG2.w, vpG3.x, vpG3.y);
vVCol = vpT(5);
vVLook = vpT(6);
vVLamps = vpT(4).w;
vVLocal = vpP;
vec3 objectNormal = vpN;
#ifdef USE_TANGENT
vec3 objectTangent = vec3(1.0, 0.0, 0.0);
#endif
`;

const VEHICLE_FRAGMENT = /* glsl */ `
uniform float uWetness;
#include <vw_noise>
vec3 vpAlbedo; float vpRough; float vpMetal; vec3 vpEmit;
vec3 vpHex(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
vec3 vpBody(int c) {
  return c == 0 ? vpHex(243.0, 240.0, 232.0) : c == 1 ? vpHex(237.0, 227.0, 200.0) : c == 2 ? vpHex(20.0, 20.0, 20.0)
    : c == 3 ? vpHex(31.0, 59.0, 45.0) : vpHex(122.0, 31.0, 43.0);
}
vec3 vpWheel(int c) {
  return c == 0 ? vpHex(238.0, 234.0, 224.0) : c == 1 ? vpHex(163.0, 22.0, 26.0) : c == 2 ? vpHex(22.0, 22.0, 22.0)
    : c == 3 ? vpHex(201.0, 162.0, 39.0) : vpHex(122.0, 31.0, 43.0);
}
vec3 vpVelvet(int c) {
  return c == 0 ? vpHex(122.0, 31.0, 43.0) : c == 1 ? vpHex(150.0, 26.0, 36.0) : c == 2 ? vpHex(34.0, 66.0, 48.0)
    : c == 3 ? vpHex(30.0, 40.0, 78.0) : vpHex(226.0, 214.0, 186.0);
}
vec3 vpPassenger(float h) {
  int k = int(floor(h * 8.0));
  return k == 0 ? vpHex(40.0, 44.0, 60.0) : k == 1 ? vpHex(200.0, 196.0, 186.0) : k == 2 ? vpHex(120.0, 30.0, 40.0)
    : k == 3 ? vpHex(70.0, 90.0, 120.0) : k == 4 ? vpHex(220.0, 210.0, 170.0) : k == 5 ? vpHex(30.0, 30.0, 32.0)
    : k == 6 ? vpHex(150.0, 120.0, 90.0) : vpHex(90.0, 110.0, 80.0);
}
void vpSurface() {
  int region = int(vVPaint.x + 0.5);
  float idx = vVPaint.y;
  float ao = vVPaint.w;
  int costume = int(vVLook.x + 0.5);
  int coat = int(vVLook.y + 0.5);
  float pseed = vVLook.z;
  vpRough = 0.5;
  vpMetal = 0.0;
  vpEmit = vec3(0.0);
  vec3 c = vec3(0.5);
  if (region == ${VREG.PAINT}) {
    c = vpBody(int(vVCol.x + 0.5));
    vpRough = 0.28;
  } else if (region == ${VREG.TRIM}) {
    c = vVCol.y > 0.5 ? vpBody(int(vVCol.x + 0.5)) * 0.8 : vpHex(214.0, 172.0, 58.0);
    vpRough = 0.32;
    vpMetal = vVCol.y > 0.5 ? 0.0 : 1.0;
  } else if (region == ${VREG.WHEEL}) {
    c = vpWheel(int(vVCol.z + 0.5));
    vpRough = 0.35;
  } else if (region == ${VREG.IRON}) {
    c = vpHex(26.0, 26.0, 26.0);
    vpRough = 0.55;
    vpMetal = 0.4;
  } else if (region == ${VREG.LEATHER}) {
    c = vpHex(20.0, 19.0, 18.0);
    vpRough = 0.4;
  } else if (region == ${VREG.VELVET}) {
    c = vpVelvet(int(vVCol.w + 0.5)) * (0.85 + 0.15 * vwNoise3(vVLocal * 40.0));
    vpRough = 0.9;
  } else if (region == ${VREG.BRASS}) {
    c = vpHex(201.0, 160.0, 74.0);
    vpRough = 0.3;
    vpMetal = 1.0;
  } else if (region == ${VREG.GLASS}) {
    c = vpHex(200.0, 200.0, 190.0) * 0.4;
    vpRough = 0.1;
    vpEmit = vpHex(255.0, 214.0, 150.0) * 2.5 * vVLamps;
  } else if (region == ${VREG.WINDOW}) {
    c = vpHex(22.0, 28.0, 34.0);
    vpRough = 0.08;
    vpMetal = 0.3;
  } else if (region == ${VREG.COAT} || (region == ${VREG.BRAID} && costume != 0)) {
    c = costume == 0 ? (coat == 0 ? vpHex(158.0, 27.0, 27.0) : coat == 1 ? vpHex(31.0, 77.0, 46.0) : vpHex(30.0, 58.0, 110.0))
      : costume == 1 ? vpHex(21.0, 21.0, 21.0) : costume == 2 ? vpHex(42.0, 42.0, 48.0) : vpHex(138.0, 106.0, 72.0);
    vpRough = costume == 3 ? 0.95 : 0.75;
  } else if (region == ${VREG.BRAID}) {
    c = vpHex(214.0, 172.0, 58.0);
    vpRough = 0.35;
    vpMetal = 0.8;
  } else if (region == ${VREG.SKIN}) {
    c = mix(vpHex(224.0, 184.0, 154.0), vpHex(196.0, 150.0, 120.0), fract(pseed * 7.0 + idx * 0.37));
    vpRough = 0.6;
  } else if (region == ${VREG.HAIR}) {
    float h = fract(pseed * 13.0 + idx * 0.61);
    c = h < 0.3 ? vpHex(40.0, 28.0, 20.0) : h < 0.55 ? vpHex(90.0, 62.0, 36.0) : h < 0.75 ? vpHex(170.0, 140.0, 90.0) : h < 0.9 ? vpHex(20.0, 18.0, 16.0) : vpHex(150.0, 150.0, 150.0);
    vpRough = 0.7;
  } else if (region == ${VREG.HAT}) {
    c = costume == 2 ? vpHex(52.0, 52.0, 56.0) : vpHex(18.0, 18.0, 18.0);
    vpRough = costume == 1 ? 0.3 : 0.7;
  } else if (region == ${VREG.LEGS}) {
    c = costume == 0 ? vpHex(236.0, 234.0, 228.0) : costume == 3 ? vpHex(70.0, 62.0, 54.0) : vpHex(36.0, 36.0, 40.0);
    vpRough = 0.8;
  } else if (region == ${VREG.BOOT}) {
    c = costume == 3 ? vpHex(122.0, 116.0, 108.0) : vpHex(16.0, 15.0, 14.0);
    vpRough = costume == 3 ? 0.95 : 0.3;
  } else if (region == ${VREG.PASS}) {
    c = vpPassenger(fract(pseed * 5.3 + idx * 0.29));
    vpRough = 0.8;
  } else if (region == ${VREG.FUR}) {
    c = vpHex(96.0, 74.0, 56.0) * (0.8 + 0.4 * vwNoise3(vVLocal * 70.0));
    vpRough = 1.0;
  } else if (region == ${VREG.ROPE}) {
    c = vpHex(48.0, 30.0, 18.0);
    vpRough = 0.55;
  } else if (region == ${VREG.WOOD}) {
    c = vpHex(90.0, 58.0, 34.0);
    vpRough = 0.6;
  } else if (region == ${VREG.SHIRT}) {
    c = costume == 0 ? vpHex(240.0, 238.0, 232.0) : vpHex(24.0, 22.0, 20.0);
    vpRough = 0.7;
  }
  if (region == ${VREG.PAINT} || region == ${VREG.WHEEL} || region == ${VREG.LEATHER}) vpRough *= 1.0 - 0.5 * uWetness;
  vpAlbedo = c * ao;
}
`;

/** Instanced vehicles of every type in one draw (and one shadow draw). */
export class VehicleBatch {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {ReturnType<typeof import('./pack.js').packVehiclesData>} packed
   * @param {number} capacity
   * @param {{shadows?: boolean, name?: string}} [opts]
   */
  constructor(ctx, packed, capacity, opts = {}) {
    this.capacity = capacity;
    this.packed = packed;
    this.data = new Float32Array(capacity * VPOSE);
    const mk = (arr, w, h) => {
      const t = new DataTexture(arr, w, h, RGBAFormat, FloatType);
      t.minFilter = NearestFilter;
      t.magFilter = NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      return t;
    };
    this.texture = mk(this.data, VEHICLE_TEXELS, capacity);
    this.geoTexture = mk(packed.data, packed.width, packed.height);
    const geom = new InstancedBufferGeometry();
    geom.setAttribute('position', new BufferAttribute(new Float32Array(packed.max * 3), 3));
    geom.instanceCount = 0;
    geom.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.triangles = packed.max / 3;
    const u = ctx.env.uniforms;
    const uniforms = { uVPose: { value: this.texture }, uVGeo: { value: this.geoTexture }, uWetness: u.uWetness };
    const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
    mat.userData.lampBody = true;
    extendMaterial(mat, {
      id: 'carriage-vehicle',
      uniforms,
      vertexHeader: VEHICLE_VERTEX + VEHICLE_VARYINGS,
      fragmentHeader: VEHICLE_VARYINGS + VEHICLE_FRAGMENT,
      vertex: {
        beginnormal_vertex: { replace: VEHICLE_VERTEX_MAIN },
        begin_vertex: { replace: 'vec3 transformed = vpP;' },
      },
      fragment: {
        color_fragment: 'vpSurface(); diffuseColor.rgb = vpAlbedo;',
        roughnessmap_fragment: 'roughnessFactor = vpRough;',
        metalnessmap_fragment: 'metalnessFactor = vpMetal;',
        emissivemap_fragment: 'totalEmissiveRadiance += vpEmit;',
      },
    });
    const mesh = new Mesh(geom, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = opts.shadows !== false;
    mesh.receiveShadow = true;
    mesh.name = opts.name || 'carriages-vehicles';
    if (mesh.castShadow) {
      const dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      extendMaterial(dm, {
        id: 'carriage-vehicle-depth',
        uniforms: { uVPose: uniforms.uVPose, uVGeo: uniforms.uVGeo },
        vertexHeader: VEHICLE_VERTEX,
        vertex: { begin_vertex: { replace: 'vec3 vpP; vec3 vpN; vec4 vpG1; vec4 vpG2; vec4 vpG3; vpPose(vpP, vpN, vpG1, vpG2, vpG3); vec3 transformed = vpP;' } },
      });
      mesh.customDepthMaterial = dm;
    }
    this.mesh = mesh;
    this.meshes = [mesh];
    this.count = 0;
  }

  begin() {
    this.count = 0;
  }

  /**
   * Room for one more vehicle of `type`: returns the offset of its `VPOSE` in `this.data` (row and vertex
   * count already filled in), or -1 when full.
   */
  slot(type) {
    if (this.count >= this.capacity) return -1;
    const o = this.count++ * VPOSE;
    this.data[o + VP.ROW] = this.packed.rows[type];
    this.data[o + VP.COUNT] = this.packed.counts[type];
    return o;
  }

  end() {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count > 0) this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.customDepthMaterial) this.mesh.customDepthMaterial.dispose();
    this.texture.dispose();
    this.geoTexture.dispose();
  }
}

export { TYPES, VP, VPOSE };
