/**
 * `VehicleBatch`: every road vehicle of one system drawn with one instanced draw call per level of detail.
 *
 * All body types of a level share one `InstancedMesh`. Its geometry is only a vertex count: the vertex shader
 * fetches the real position, normal and material code of vertex `gl_VertexID` of the instance's body type from
 * two float textures made by `build.js` (`packLod`). So any number of body types costs one draw call, and an
 * instance chooses its body with one attribute. The vertex shader also turns and steers the wheels; the
 * fragment shader paints lamps, number plates, grille, door gaps, liveries and dirt from the body coordinates,
 * and lights the lamps from the instance's light bits (`LIGHTS`).
 *
 * ```js
 * const batch = new VehicleBatch(ctx, packedLods, { capacity: [400, 900, 2500] });
 * // static instances (parked cars) are kept until replaced:
 * batch.beginStatic(); batch.add(lod, x, y, z, yaw, pitch, roll, look, 0, 0, LIGHTS.PARKED); batch.endStatic();
 * // every frame, the moving ones:
 * batch.beginDynamic(); batch.add(...); batch.endDynamic();
 * ```
 * The material is a `MeshStandardMaterial` extended through core/shader.js, so the sun, its cascaded shadows,
 * the sky reflection (`scene.environment`), fog and tone mapping apply as to everything else. Only the
 * nearest level casts shadows.
 */
import {
  BufferGeometry,
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshStandardMaterial,
  MeshDepthMaterial,
  RGBADepthPacking,
  DataTexture,
  RGBAFormat,
  FloatType,
  NearestFilter,
  Sphere,
  Vector3,
  Vector4,
  Color,
  Matrix4,
  CanvasTexture,
  LinearFilter,
  SRGBColorSpace,
  DynamicDrawUsage,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { BODY, MAT, LIVERY, TANDEM, frontAxleZ, rearAxleZ, wheelX } from './catalog.js';
import { bodyInfo } from './build.js';
import { hashFloat } from '../../core/rng.js';
import { theCity } from '../../cities/index.js';

/** Light bits of an instance (`add(..., lights)`). */
export const LIGHTS = Object.freeze({
  /** Dipped headlights and tail lamps (night, rain, fog); otherwise only the daytime running lights. */
  LOW: 1,
  /** Brake lamps. */
  BRAKE: 2,
  /** Left indicator. */
  LEFT: 4,
  /** Right indicator. */
  RIGHT: 8,
  /** Flashing beacons (police, ambulance). */
  BEACON: 16,
  /** Parked: everything off (except indicators: hazards). */
  PARKED: 32,
  /** Taxi roof lamp lit (free). */
  TAXI_FREE: 64,
  /** The washing truck throws water (`MAT.SPRAY` is drawn). */
  SPRAY: 128,
});

const _m = new Matrix4();
const _c = new Color();
const MAX_TYPES = 32;

/** sRGB hex to linear components into `out` at `o`. */
function linear(hex, out, o) {
  _c.setHex(hex, SRGBColorSpace);
  out[o] = _c.r;
  out[o + 1] = _c.g;
  out[o + 2] = _c.b;
}

/** Texels (vec4) of shader parameters per body type in the type texture (`TYPE_GLSL` names them). */
export const TYPE_TEXELS = 11;

/** Unrolled horizontal coordinate (front or rear face, then round the plan corner of radius r) of |x| = ax. */
function unrollAt(ax, hw, r) {
  const cx = hw - r;
  if (ax <= cx || r <= 1e-3) return ax;
  return cx + r * Math.asin(Math.min(1, (ax - cx) / r));
}

/**
 * Per-type shader parameters: the wheels (a vertex uniform array) and a float texture of `TYPE_TEXELS` texels
 * per type for the fragment shader (lamps, plates, grille, doors, glass, cabin), so that the fragment stage
 * needs no large uniform arrays.
 * @param {import('./catalog.js').BodyDef[]} bodies
 */
export function typeParams(bodies) {
  const wheels = [];
  for (let i = 0; i < MAX_TYPES; i++) {
    const b = bodies[Math.min(i, bodies.length - 1)];
    wheels.push(new Vector4(wheelX(b), b.rw, frontAxleZ(b), rearAxleZ(b)));
  }
  const data = new Float32Array(TYPE_TEXELS * 4 * bodies.length);
  bodies.forEach((b, i) => {
    const info = bodyInfo(b);
    const L2 = b.L / 2;
    const l = b.lamps;
    const d = b.doors || [];
    const cls = b.cls === 'car' || b.cls === 'moto' ? 0 : b.cls === 'van' || b.cls === 'bus' ? 1 : 2;
    const hwF = b.width ? b.width[0][1] : b.hw;
    const bp = b.bp || [];
    const o = i * TYPE_TEXELS * 4;
    const put = (k, x, y, z, w) => data.set([x, y, z, w], o + k * 4);
    put(0, b.L, b.hw, b.H, b.belt[0]);
    // lamps in unrolled coordinates: s0 .. s1 round the corner, the outer end wrapping onto the side
    put(1, l.head[0], l.head[1], unrollAt(l.head[2], hwF, b.nose), unrollAt(l.head[3], hwF, b.nose) + (cls === 2 ? 0.02 : 0.09));
    put(2, l.tail[0], l.tail[1], unrollAt(l.tail[2], b.hw, b.tail), unrollAt(l.tail[3], b.hw, b.tail) + (cls === 0 ? 0.13 : 0.03));
    put(3, l.plateF, l.plateR, l.grille[0], l.grille[1]);
    put(4, l.grille[2], d.length > 0 ? d[0] - L2 : -99, d.length > 1 ? d[1] - L2 : -99, d.length > 2 ? d[2] - L2 : -99);
    put(5, info.cabEnd - L2, b.belt[1], info.roofY, cls + (info.rgStart > 0 ? 4 : 0));
    put(6, b.nose, b.tail, info.cowl - L2, info.wsEnd - L2);
    put(7, b.side[0] - L2, b.side[1] - L2, bp.length > 0 ? bp[0][0] - L2 : -99, bp.length > 1 ? bp[1][0] - L2 : -99);
    put(8, info.rgStart > 0 ? info.rgStart - L2 : 99, info.rgEnd > 0 ? info.rgEnd - L2 : 99, hwF, b.gc);
    // wheel arches: axle z (front, rear), arch radius, cladding (1: black plastic flares and sills)
    put(9, frontAxleZ(b), rearAxleZ(b), info.archR, b.cladding ? 1 : 0);
    // the cargo box of a truck: its floor and its top
    put(10, b.bottom ? b.bottom[b.bottom.length - 1][1] : 0, b.H, 0, 0);
  });
  return { wheels, data, types: bodies.length };
}

/**
 * Number-plate and livery-text atlas drawn on a canvas (life.md §3.2 plates, §3.3 texts).
 * @param {number} [seed] @param {string[]} [regions] region codes, each as often as it stands in the list (`plates.regions` of the city)
 */
export function makePlateAtlas(seed = 1, regions = theCity().plates.regions) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 512);
  const letters = 'АВЕКМНОРСТУХ';
  for (let k = 0; k < 56; k++) {
    const x = (k % 4) * 128;
    const y = Math.floor(k / 4) * 28;
    const h = (n) => Math.floor(hashFloat('plate', seed, k, n) * 1e6);
    g.fillStyle = '#f4f4f2';
    g.fillRect(x + 1, y + 1, 126, 26);
    g.strokeStyle = '#111';
    g.lineWidth = 1.5;
    g.strokeRect(x + 2, y + 2, 124, 24);
    g.beginPath();
    g.moveTo(x + 97, y + 2);
    g.lineTo(x + 97, y + 26);
    g.stroke();
    g.fillStyle = '#111';
    g.textBaseline = 'middle';
    g.font = 'bold 15px sans-serif';
    const L = (n) => letters[h(n) % letters.length];
    const num = String(h(9) % 999 + 1).padStart(3, '0');
    g.font = 'bold 13px sans-serif';
    g.fillText(L(1), x + 7, y + 16);
    g.font = 'bold 18px sans-serif';
    g.fillText(num, x + 20, y + 15);
    g.font = 'bold 13px sans-serif';
    g.fillText(L(2) + L(3), x + 60, y + 16);
    g.font = 'bold 11px sans-serif';
    g.fillText(regions[h(4) % regions.length], x + 101, y + 11);
    g.font = 'bold 6px sans-serif';
    g.fillText('RUS', x + 101, y + 22);
    g.fillStyle = '#fff';
    g.fillRect(x + 117, y + 19, 6, 2);
    g.fillStyle = '#1c3f9a';
    g.fillRect(x + 117, y + 21, 6, 2);
    g.fillStyle = '#c0161a';
    g.fillRect(x + 117, y + 23, 6, 2);
  }
  // livery texts as white masks on black
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = 'bold 26px sans-serif';
  g.fillText('ПОЛИЦИЯ', 256, 416);
  g.font = 'bold 22px sans-serif';
  g.fillText('СКОРАЯ МЕДИЦИНСКАЯ ПОМОЩЬ', 256, 452);
  g.font = 'bold 26px sans-serif';
  g.fillText('ТАКСИ', 128, 488);
  g.fillText('103', 384, 488);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

const VERTEX_HEADER = /* glsl */ `
uniform highp sampler2D uVPos;
uniform highp sampler2D uVNrm;
uniform int uVWidth;
uniform int uVRows;
uniform vec4 uVWheels[${MAX_TYPES}];
#define TANDEM_M ${TANDEM.toFixed(3)}
attribute vec4 aVBody;
attribute vec4 aVPaint;
attribute vec4 aVAccent;
attribute vec4 aVMove;
void vvFetch(out vec3 p, out vec3 n, out float mat, out vec2 wuv) {
  int vtype = int(aVBody.x + 0.5);
  int vid = gl_VertexID;
  ivec2 tc = ivec2(vid % uVWidth, vtype * uVRows + vid / uVWidth);
  vec4 A = texelFetch(uVPos, tc, 0);
  vec4 N = texelFetch(uVNrm, tc, 0);
  p = A.xyz;
  n = N.xyz;
  float wheel = floor(A.w / 16.0 + 0.01);
  mat = A.w - wheel * 16.0;
  wuv = vec2(0.0);
  // thrown water is there only while the truck washes, and throws no shadow
#ifdef VV_DEPTH
  if (abs(mat - 14.0) < 0.1) p = vec3(0.0);
#else
  if (abs(mat - 14.0) < 0.1 && mod(floor(aVAccent.w / 128.0 + 0.001), 2.0) < 0.5) p = vec3(0.0);
#endif
  if (wheel > 0.5) {
    vec4 W = uVWheels[vtype];
    bool right = mod(wheel, 2.0) < 0.5;
    bool front = wheel < 2.5;
    vec3 c = vec3(right ? W.x : -W.x, W.y, front ? W.z : wheel > 4.5 ? W.w + TANDEM_M : W.w);
    vec3 q = p - c;
    wuv = q.yz / W.y;
    float a = -aVMove.x;
    float ca = cos(a);
    float sa = sin(a);
    q = vec3(q.x, ca * q.y - sa * q.z, sa * q.y + ca * q.z);
    n = vec3(n.x, ca * n.y - sa * n.z, sa * n.y + ca * n.z);
    if (front) {
      float s = -aVMove.y;
      float cs = cos(s);
      float ss = sin(s);
      q = vec3(cs * q.x + ss * q.z, q.y, -ss * q.x + cs * q.z);
      n = vec3(cs * n.x + ss * n.z, n.y, -ss * n.x + cs * n.z);
    }
    p = c + q;
  }
}
`;

const MAIN_VERTEX_HEADER = /* glsl */ `
varying vec3 vVCam;
varying vec3 vVLocal;
varying vec3 vVNrmL;
varying vec3 vVWheel;
flat varying vec4 vVInst0;
flat varying vec4 vVInst1;
flat varying vec4 vVInst2;
`;

const FRAGMENT_HEADER = /* glsl */ `
varying vec3 vVLocal;
varying vec3 vVNrmL;
varying vec3 vVWheel;
varying vec3 vVCam;
flat varying vec4 vVInst0;
flat varying vec4 vVInst1;
flat varying vec4 vVInst2;
uniform highp sampler2D uVType;
uniform float uTime;
uniform float uNight;
uniform float uWetness;
uniform float uSnow; // the snow cover, as in every surface shader (render/weather.js)
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
uniform vec3 uSkyHorizon;
uniform float uVHasAtlas;
uniform sampler2D uVAtlas;
vec3 vvAlbedo;
float vvRough;
float vvMetal;
vec3 vvEmit;
int vvType;

vec4 vvT(int k) { return texelFetch(uVType, ivec2(k, vvType), 0); }
float vvBit(float bits, float b) { return mod(floor(bits / b + 0.001), 2.0); }
vec3 vvLin(vec3 s) { return pow(s, vec3(2.2)); }
float vvHash(float x) { return fract(sin(x * 91.17 + 3.1) * 43758.5453); }
// smooth patches 0..1 over the plane of the car (snow)
float vvPatches(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float k = i.x + i.y * 57.0;
  return mix(mix(vvHash(k), vvHash(k + 1.0), f.x), mix(vvHash(k + 57.0), vvHash(k + 58.0), f.x), f.y);
}
// a dark line of half width w at distance d, antialiased by the pixel footprint
float vvLine(float d, float w) {
  float f = max(fwidth(d), 1e-4);
  return 1.0 - smoothstep(w, w + f * 1.5, abs(d));
}

// number plate: uv 0..1 across the plate; samples the atlas or draws a plain plate
vec3 vvPlate(vec2 uv, float seed) {
  if (uVHasAtlas > 0.5) {
    float k = floor(seed * 56.0);
    vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
    vec2 a = (cell * vec2(128.0, 28.0) + vec2(1.0, 1.0) + uv * vec2(126.0, 26.0)) / 512.0;
    return texture2D(uVAtlas, vec2(a.x, 1.0 - a.y)).rgb;
  }
  float g = step(0.08, uv.y) * step(uv.y, 0.92) * step(0.05, uv.x) * step(uv.x, 0.75) * step(0.5, fract(uv.x * 9.0));
  return mix(vec3(0.9), vec3(0.02), g);
}

float vvText(vec2 uv, float row) {
  if (uVHasAtlas < 0.5) return step(0.5, fract(uv.x * 7.0)) * step(0.2, uv.y) * step(uv.y, 0.8);
  vec2 a = vec2(uv.x, (row + (1.0 - uv.y) * 32.0) / 512.0);
  return texture2D(uVAtlas, vec2(a.x, 1.0 - a.y)).r;
}

// unrolled horizontal coordinate round the plan corner (radius r) at the front (dir -1) or the rear (+1)
float vvUnroll(vec3 P, float L2, float hw, float r, float dir) {
  float ax = abs(P.x);
  float cx = hw - r;
  if (ax <= cx || r < 0.01) return ax;
  float dz = dir * P.z - (L2 - r);
  if (dz <= 0.0) return cx + r * 1.5708 - dz;
  return cx + r * atan(ax - cx, dz);
}

#ifdef VV_NEAR
// entry distance of the ray (P, 1/D) into an axis-aligned box, 1e9 when it misses
float vvBoxT(vec3 P, vec3 iD, vec3 bmin, vec3 bmax) {
  vec3 t1 = (bmin - P) * iD;
  vec3 t2 = (bmax - P) * iD;
  vec3 tn = min(t1, t2);
  vec3 tf = max(t1, t2);
  float a = max(max(tn.x, tn.y), tn.z);
  float b = min(min(tf.x, tf.y), tf.z);
  return (b >= max(a, 0.0)) ? max(a, 0.0) : 1e9;
}
float vvSphereT(vec3 P, vec3 D, vec3 c, float r) {
  vec3 o = P - c;
  float b = dot(o, D);
  float q = dot(o, o) - r * r;
  float h = b * b - q;
  if (h < 0.0) return 1e9;
  float t = -b - sqrt(h);
  return t > 0.0 ? t : 1e9;
}

/* The cabin seen along the ray P + t D (body coordinates): dashboard, steering wheel, seats with headrests, the
   driver (moving cars) and sometimes a passenger, door panels, headliner, and the windows on the far side, which
   show the light outside. Returns the colour; outside = 1 where the ray leaves through a window. */
vec3 vvCabin(vec3 P, vec3 D, float seed, bool occupied, out float outside) {
  vec4 T0 = vvT(0);
  vec4 T5 = vvT(5);
  vec4 T6 = vvT(6);
  vec4 T7 = vvT(7);
  vec4 T8 = vvT(8);
  float L2 = 0.5 * T0.x;
  float cls = mod(T5.w, 4.0);
  bool notch = T5.w > 3.5 && T8.y < L2 - 0.3 && cls < 0.5;
  float hw = (cls > 1.5 ? T8.z : T0.y) - 0.1;
  float belt = T0.w;
  float z0 = T6.z + 0.12;
  float z1 = cls > 1.5 ? T5.x - 0.06 : notch ? T8.y - 0.05 : L2 - 0.3;
  float yb = belt - 0.55;
  float yt = T5.z - 0.07;
  outside = 0.0;
  vec3 iD = 1.0 / vec3(abs(D.x) < 1e-4 ? 1e-4 : D.x, abs(D.y) < 1e-4 ? 1e-4 : D.y, abs(D.z) < 1e-4 ? 1e-4 : D.z);
  vec3 t1 = (vec3(-hw, yb, z0) - P) * iD;
  vec3 t2 = (vec3(hw, yt, z1) - P) * iD;
  vec3 tf = max(t1, t2);
  float tx = min(min(tf.x, tf.y), tf.z);
  // the seats: front pair at the B-pillar (or a metre behind the windscreen), the rear bench further back
  float zs1 = T7.z > -90.0 ? T7.z + 0.02 : min(z0 + 1.05, z1 - 0.15);
  float zs2 = T7.w > -90.0 ? T7.w - 0.05 : notch ? T8.x + 0.12 : zs1 + 0.85;
  bool rearRow = cls < 1.5 && zs2 < z1 - 0.1;
  float tone = fract(seed * 23.7);
  vec3 seatC = tone < 0.12 ? vec3(0.16, 0.12, 0.08) : tone < 0.35 ? vec3(0.045) : vec3(0.018);
  float best = tx;
  vec3 col = vec3(0.0);
  int what = 0;
  float t;
  // dashboard and its top
  t = vvBoxT(P, iD, vec3(-hw, yb, z0 - 0.1), vec3(hw, belt + 0.05, z0 + 0.42));
  if (t < best) { best = t; what = 1; }
  // steering wheel (left-hand drive): a ring in a plane leaning back
  float zw = z0 + 0.6;
  float tw = (zw - P.z) * iD.z;
  if (tw > 0.0 && tw < best) {
    vec3 Q = P + D * tw;
    float r = length(vec2(Q.x + 0.37, (Q.y - (belt + 0.02)) * 1.1));
    if (abs(r - 0.17) < 0.022 || (r < 0.05)) { best = tw; what = 2; }
  }
  for (int k = 0; k < 2; k++) {
    float sx = k == 0 ? -0.37 : 0.37;
    t = vvBoxT(P, iD, vec3(sx - 0.24, yb, zs1 - 0.06), vec3(sx + 0.24, belt + 0.18, zs1 + 0.06));
    if (t < best) { best = t; what = 3; }
    t = vvBoxT(P, iD, vec3(sx - 0.24, yb, zs1 - 0.5), vec3(sx + 0.24, yb + 0.14, zs1));
    if (t < best) { best = t; what = 3; }
    t = vvBoxT(P, iD, vec3(sx - 0.12, belt + 0.23, zs1 - 0.03), vec3(sx + 0.12, belt + 0.4, zs1 + 0.05));
    if (t < best) { best = t; what = 3; }
    bool sit = occupied && (k == 0 || fract(seed * 7.3) > 0.62);
    if (sit) {
      t = vvBoxT(P, iD, vec3(sx - 0.2, yb + 0.12, zs1 - 0.3), vec3(sx + 0.2, belt + 0.22, zs1 - 0.07));
      if (t < best) { best = t; what = 4; }
      t = vvSphereT(P, D, vec3(sx, belt + 0.36, zs1 - 0.17), 0.105);
      if (t < best) { best = t; what = 5; }
    }
  }
  if (rearRow) {
    t = vvBoxT(P, iD, vec3(-hw + 0.08, yb, zs2), vec3(hw - 0.08, belt + 0.12, zs2 + 0.14));
    if (t < best) { best = t; what = 3; }
    for (int k = 0; k < 2; k++) {
      float sx = k == 0 ? -0.42 : 0.42;
      t = vvBoxT(P, iD, vec3(sx - 0.11, belt + 0.17, zs2 + 0.02), vec3(sx + 0.11, belt + 0.32, zs2 + 0.1));
      if (t < best) { best = t; what = 3; }
    }
  }
  vec3 H = P + D * best;
  if (what == 1) return H.y > belt - 0.02 ? vec3(0.02) : vec3(0.012);
  if (what == 2) return vec3(0.008);
  if (what == 3) return seatC * (0.75 + 0.25 * step(0.0, H.y - belt));
  if (what == 4) return mix(vec3(0.015, 0.018, 0.03), vec3(0.08, 0.06, 0.05), step(0.7, fract(seed * 41.0)));
  if (what == 5) {
    vec3 n = normalize(H - vec3(H.x < 0.0 ? -0.37 : 0.37, belt + 0.36, zs1 - 0.17));
    vec3 skin = mix(vec3(0.42, 0.26, 0.18), vec3(0.62, 0.43, 0.33), fract(seed * 3.3));
    // hair at the back and the top of the head
    return n.y > 0.35 || n.z > 0.2 ? vec3(0.03, 0.022, 0.016) : skin * 0.8;
  }
  // the shell: which face does the ray leave through
  if (best == tf.y) return D.y < 0.0 ? vec3(0.012) : vec3(0.3, 0.3, 0.29);
  if (best == tf.x) {
    // the far side: windows above the beltline (pillars dark), door panels below
    bool pil = T7.z > -90.0 && abs(H.z - T7.z) < 0.06;
    if (H.y > belt + 0.02 && H.y < yt - 0.04 && H.z > T7.x + 0.05 && H.z < T7.y - 0.05 && !pil) {
      outside = 1.0;
      return vec3(0.0);
    }
    return H.y > belt ? vec3(0.015) : vec3(0.035);
  }
  if (best == tf.z && D.z > 0.0 && H.y > belt + 0.05 && H.y < yt - 0.05 && abs(H.x) < hw - 0.12 && T5.w > 3.5) {
    outside = 1.0;
    return vec3(0.0);
  }
  return vec3(0.02);
}
#endif

/* The box body of a GAZelle or a truck (body coordinates; z0 the front of the box): aluminium corner profiles
   and rails, the side panels with their joints (or a ribbed sheet), the rear doors with their centre seam,
   hinges, lock rods, keepers and handles, contour marking on some, road grime low down and streaks from the
   roof edge. Works on vvAlbedo, vvRough, vvMetal set by the caller. */
void vvCargo(vec3 P, vec3 N, float seed, float dirt, float L2, float hw, float z0) {
  vec4 T10 = vvT(10);
  float yb = T10.x;
  float yt = T10.y;
  float ax = abs(P.x);
  bool sideF = abs(N.x) > 0.55;
  bool rearF = N.z > 0.55;
  bool topF = N.y > 0.55;
  vvRough = 0.36;
  float alu = 0.0;
  float seam = 0.0;
  float shade = 1.0;
  float hinge = 0.0;
  if (!topF) {
    if (P.y > yt - 0.075 || P.y < yb + 0.1) alu = 1.0;
    if (sideF && (P.z < z0 + 0.065 || P.z > L2 - 0.065)) alu = 1.0;
    if (rearF && ax > hw - 0.065) alu = 1.0;
    if (abs(N.z) > 0.55 && !rearF && ax > hw - 0.065) alu = 1.0;
  }
  if (sideF && alu < 0.5) {
    // panel joints every 1.15 m, or a ribbed sheet with a raised rib every 0.42 m
    bool ribbed = fract(seed * 7.7) > 0.55;
    float pitch = ribbed ? 0.42 : 1.15;
    float f = fract((P.z - z0) / pitch);
    float d = min(f, 1.0 - f) * pitch;
    if (ribbed) {
      if (d < 0.02) shade = 1.07;
      else if (d < 0.03) shade = f < 0.5 ? 0.78 : 0.9;
    } else {
      seam = vvLine(d, 0.0025);
      if (d < 0.03) shade = 0.96;
    }
  }
  if (rearF && alu < 0.5) {
    float h = yt - yb - 0.175;
    float yy = (P.y - yb - 0.1) / h;
    // the two leaves: centre seam, the gaps along the corner profiles
    seam = max(vvLine(P.x, 0.004), vvLine(ax - (hw - 0.08), 0.003));
    // three hinges on the outer edge of each leaf
    for (int k = 0; k < 3; k++) {
      float hy = k == 0 ? 0.1 : k == 1 ? 0.5 : 0.9;
      if (abs(yy - hy) * h < 0.035 && ax > hw - 0.25 && ax < hw - 0.07) hinge = 1.0;
      if (abs(yy - hy) * h < 0.022 && ax > hw - 0.27 && ax < hw - 0.07) hinge = max(hinge, 0.6);
    }
    // the lock rods: two on each leaf, with keepers top and bottom and a handle on the inner one
    for (int k = 0; k < 2; k++) {
      float rx = k == 0 ? 0.17 : hw - 0.36;
      float dr = abs(ax - rx);
      if (dr < 0.013 && yy > 0.01 && yy < 0.99) { alu = 1.0; shade = 1.1; }
      if (dr < 0.032 && (abs(yy - 0.04) * h < 0.03 || abs(yy - 0.96) * h < 0.03)) hinge = 1.0;
      if (k == 0 && abs(yy - 0.45) * h < 0.02 && ax > rx && ax < rx + 0.22) hinge = 1.0;
      if (k == 0 && dr < 0.03 && abs(yy - 0.45) * h < 0.045) hinge = 1.0;
    }
  }
  vec3 c = vvAlbedo * shade;
  if (alu > 0.5) {
    c = vec3(0.56, 0.57, 0.58) * shade;
    vvMetal = 0.75;
    vvRough = 0.32;
  }
  if (hinge > 0.5) {
    c = vec3(0.09, 0.09, 0.095) * hinge + vec3(0.25) * (1.0 - hinge);
    vvMetal = 0.6;
    vvRough = 0.45;
  }
  c *= 1.0 - 0.8 * seam;
  // contour marking (red and white reflective tape) along the bottom rail on half of the boxes
  if (fract(seed * 3.9) > 0.5 && !topF && P.y > yb + 0.11 && P.y < yb + 0.16 && alu < 0.5) {
    float u = sideF ? P.z : P.x;
    c = fract(u * 3.3) < 0.5 ? vvLin(vec3(0.75, 0.08, 0.06)) : vec3(0.8);
    vvRough = 0.3;
  }
  // grime: road spray on the lowest half metre (worst at the rear), streaks down from the roof edge
  if (!topF) {
    float u = sideF ? P.z : P.x;
    float sn = fract(sin(floor(u * 7.0) * 37.1 + seed * 91.0) * 4375.5);
    float low = clamp(1.0 - (P.y - yb) / 0.6, 0.0, 1.0);
    float g = low * low * (0.22 + 0.2 * sn) * (rearF ? 1.4 : 1.0);
    g += 0.07 * sn * smoothstep(yt - 0.7, yt - 0.1, P.y) * step(0.4, fract(u * 2.3 + sn));
    g *= 0.6 + 0.8 * dirt;
    c = mix(c, vec3(0.16, 0.145, 0.12), clamp(g, 0.0, 0.7));
    vvRough = mix(vvRough, 0.85, clamp(g * 1.5, 0.0, 1.0));
  }
  vvAlbedo = c;
}

void vvSurface() {
  vec3 P = vVLocal;
  vec3 N = normalize(vVNrmL);
  float mat = floor(vVWheel.z + 0.5);
  vvType = int(vVInst0.x + 0.5);
  float livery = floor(vVInst0.y + 0.5);
  float seed = vVInst0.z;
  float dirt = vVInst0.w;
  vec3 paint = vVInst1.rgb;
  float metallic = vVInst1.a;
  vec3 accent = vVInst2.rgb;
  float bits = vVInst2.a;
  vec4 T0 = vvT(0);
  vec4 T4 = vvT(4);
  vec4 T5 = vvT(5);
  vec4 T6 = vvT(6);
  float L2 = T0.x * 0.5;
  float hw = T0.y;
  float belt = mix(T0.w, T5.y, clamp((P.z + L2) / T0.x, 0.0, 1.0));
  float ax = abs(P.x);
  float cls = mod(T5.w, 4.0);
  bool parked = vvBit(bits, 32.0) > 0.5;
  float lowBeam = parked ? 0.0 : vvBit(bits, 1.0);
  float brake = vvBit(bits, 2.0);
  float blink = step(0.5, fract(uTime * 1.5 + seed * 7.0));
  float indL = vvBit(bits, 4.0) * blink;
  float indR = vvBit(bits, 8.0) * blink;
  bool side = abs(N.x) > 0.55;
  vvEmit = vec3(0.0);
  vvMetal = 0.0;
  vvRough = 0.6;
  vvAlbedo = vec3(0.05);

  if (mat < 0.5 || abs(mat - 9.0) < 0.5 || abs(mat - 11.0) < 0.5) {
    // paint (or the cargo box of a truck, or a door handle)
    vec3 base = paint;
    if (abs(mat - 9.0) < 0.5) {
      float k = fract(seed * 13.7);
      base = livery > 6.5 && livery < 7.5 ? vec3(0.86) : livery > 7.5 ? paint : k < 0.45 ? vec3(0.82, 0.83, 0.82) : k < 0.7 ? vec3(0.56, 0.58, 0.6) : k < 0.85 ? vvLin(vec3(0.35, 0.42, 0.47)) : vvLin(vec3(0.23, 0.29, 0.24));
    }
    vvAlbedo = base;
    vvMetal = metallic > 0.5 ? 0.55 : 0.0;
    vvRough = metallic > 0.5 ? 0.28 : 0.22;
    if (abs(mat - 11.0) < 0.5 && fract(seed * 17.3) < 0.3) {
      vvAlbedo = vec3(0.6);
      vvMetal = 1.0;
      vvRough = 0.12;
    }
    // liveries
    if (livery > 0.5) {
      if (abs(livery - 1.0) < 0.5 && side && P.y > belt - 0.31 && P.y < belt - 0.13) vvAlbedo = accent;
      if (abs(livery - 3.0) < 0.5 && side && P.z > T4.z + 0.08 && P.z < T4.z + 0.38 && P.y > belt - 0.32 && P.y < belt - 0.1) {
        vec2 q = floor(vec2(P.z, P.y) * 18.0);
        vvAlbedo = mod(q.x + q.y, 2.0) < 0.5 ? accent : vec3(0.01);
      }
      if (abs(livery - 4.0) < 0.5) {
        if (side && P.y > belt - 0.42 && P.y < belt - 0.15) {
          vvAlbedo = accent;
          float z0 = T4.y;
          float z1 = T4.w > -90.0 ? T4.w : T4.z + 0.9;
          if (P.z > z0 && P.z < z1 && P.y > belt - 0.38 && P.y < belt - 0.19) {
            // read from the nose to the tail on the left side, from the tail to the nose on the right one; the
            // 512 x 32 px of the text keep their proportions
            float along = (P.z - (z0 + z1) * 0.5) * (P.x < 0.0 ? 1.0 : -1.0);
            vec2 uv = vec2(0.5 + along / (0.19 * 16.0), (P.y - belt + 0.38) / 0.19);
            vvAlbedo = mix(accent, vec3(0.92), vvText(vec2(clamp(uv.x, 0.0, 1.0), uv.y), 400.0));
          }
        }
        if (N.y > 0.6 && P.z < -L2 + 1.4 && abs(P.x) < 0.14) vvAlbedo = accent;
      }
      if (abs(livery - 5.0) < 0.5 && side) {
        if (P.y > belt - 0.32 && P.y < belt - 0.07) vvAlbedo = accent;
        float z0 = T5.x - 3.0 > -L2 ? -L2 + 2.3 : -L2 + 2.0;
        if (P.y > belt + 0.35 && P.y < belt + 0.62 && P.z > z0 && P.z < L2 - 0.4) {
          vec2 uv = vec2((P.z - z0) / (L2 - 0.4 - z0), (P.y - belt - 0.35) / 0.27);
          if (P.x > 0.0) uv.x = 1.0 - uv.x;
          vvAlbedo = mix(paint, accent, vvText(uv, 436.0));
        }
      }
      if (abs(livery - 6.0) < 0.5 && side) {
        float d = (P.z - T4.z) * 0.45 + (P.y - belt + 0.25);
        if (abs(d) < 0.13 && P.y < belt - 0.02) vvAlbedo = accent;
      }
      if (abs(livery - 7.0) < 0.5 && side && P.z > -L2 + 2.1 && P.y > belt - 0.1 && P.y < T0.z - 0.35) {
        float r = length(vec2(P.z - (L2 - 1.6), P.y - (belt + 0.6)));
        vvAlbedo = r < 0.42 ? vec3(0.9) : accent;
        if (P.y < belt + 0.2) vvAlbedo = accent;
      }
      if (abs(livery - 8.0) < 0.5 && side && P.y > belt - 0.06 && P.y < belt + 0.14) vvAlbedo = accent;
    }
    if (abs(mat - 9.0) < 0.5) vvCargo(P, N, seed, dirt, L2, hw, T5.x);
    if (mat < 0.5 && side) {
      // a crossover's wheel-arch flares: a band of grained black plastic round each arch, with a lip along its
      // outer edge (the rocker below the doors is black trim geometry)
      vec4 T9 = vvT(9);
      if (T9.w > 0.5) {
        float wc = T9.z - 0.07;
        float dA = min(length(vec2(P.z - T9.x, P.y - wc)), length(vec2(P.z - T9.y, P.y - wc)));
        float band = dA - T9.z;
        if (band < 0.075 && P.y > wc - 0.2) {
          float grain = fract(sin(dot(floor(P.zy * 260.0), vec2(12.9898, 78.233))) * 43758.5453);
          vvAlbedo = vec3(0.028 + 0.01 * grain);
          vvMetal = 0.0;
          vvRough = 0.78;
          if (band > 0.06) vvAlbedo = vec3(0.05);
        }
      }
    }
    if (mat < 0.5) {
      // shut lines: door gaps (and the window frames above them), bonnet, boot or tailgate, the fuel flap
      float gap = 0.0;
      if (side && P.y > 0.26) {
        float g = min(abs(P.z - T4.y), min(abs(P.z - T4.z), abs(P.z - T4.w)));
        gap = max(gap, vvLine(g, 0.0035));
        // the fuel flap above the right rear wheel
        if (P.x > 0.0 && cls < 1.5) {
          vec2 q = vec2(P.z - (L2 - 0.95), P.y - (belt - 0.17));
          vec2 dq = abs(q) - vec2(0.085, 0.06);
          float dbox = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.02;
          gap = max(gap, vvLine(dbox, 0.003));
        }
      }
      if (N.y > 0.45 && P.z < T6.z - 0.03) {
        // bonnet: along the wings and across the front
        gap = max(gap, vvLine(ax - (hw - 0.13), 0.003) * step(-L2 + 0.12, P.z));
        gap = max(gap, vvLine(P.z - (-L2 + 0.16), 0.003) * step(ax, hw - 0.13));
      }
      bool hasRear = T5.w > 3.5;
      bool notch = hasRear && vvT(8).y < L2 - 0.3 && cls < 0.5;
      if (notch && N.y > 0.45 && P.z > vvT(8).y + 0.03) {
        gap = max(gap, vvLine(ax - (hw - 0.13), 0.003));
        gap = max(gap, vvLine(P.z - (vvT(8).y + 0.05), 0.003) * step(ax, hw - 0.13));
      }
      if (!notch && cls < 1.5 && N.z > 0.35 && P.z > L2 - 0.6) {
        // tailgate: its sides and its bottom edge above the bumper
        float yb = vvT(3).y + 0.11;
        if (P.y > yb - 0.01) gap = max(gap, vvLine(ax - (hw - 0.16), 0.003));
        gap = max(gap, vvLine(P.y - yb, 0.003) * step(ax, hw - 0.16));
      }
      vvAlbedo *= 1.0 - 0.78 * gap;
      vvRough = mix(vvRough, 0.8, gap);
    }
    // black lacquer with the dust on it still sends back 3 % besides its gloss: a black car in the shade or under the lamps keeps its shape
    vvAlbedo += 0.03 * exp(-max(dot(vvAlbedo, vec3(0.2126, 0.7152, 0.0722)), 0.0) / 0.015);
  } else if (mat < 1.5) {
    // glass: dark and glossy (the sky reflection comes from the environment); the cabin shows through it
    vvAlbedo = vec3(0.012, 0.015, 0.018);
    vvRough = 0.04;
    vvMetal = 0.25;
    vec3 D = normalize(P - vVCam);
    bool rearPart = P.z > vvT(7).z + 0.02 && vvT(7).z > -90.0;
    bool screen = N.z < -0.3;
    float trans = screen ? 0.7 : (rearPart && (cls > 0.5 || T0.z > 1.55)) ? 0.22 : N.z > 0.3 ? 0.4 : 0.55;
    float fres = pow(1.0 - clamp(abs(dot(N, D)), 0.0, 1.0), 4.0);
    trans *= 1.0 - 0.85 * fres;
#ifdef VV_NEAR
    float outside;
    vec3 c = vvCabin(P + D * 0.02, D, seed, !parked, outside);
    vec3 light = uAmbientSky * uAmbientIntensity * 0.35;
    vec3 outC = mix(vec3(0.004, 0.005, 0.008), uSkyHorizon * 0.5, 1.0 - uNight * 0.97);
    vvEmit += (outside > 0.5 ? outC : c * light) * trans;
#else
    vvEmit += uAmbientSky * uAmbientIntensity * 0.012 * trans;
#endif
    // high-mounted stop lamp at the top of a rear window
    if (N.z > 0.2 && T5.w > 3.5 && ax < 0.2 && P.y > T5.z - 0.12 && P.y < T5.z - 0.06) {
      vvAlbedo = vec3(0.08, 0.0, 0.0);
      vvEmit = vec3(1.0, 0.02, 0.02) * 4.0 * brake;
    }
  } else if (mat < 2.5) {
    // black plastic trim, lightly grained so that it does not read as a hole
    float grain = fract(sin(dot(floor(P.zy * 260.0 + P.x * 31.0), vec2(12.9898, 78.233))) * 43758.5453);
    vvAlbedo = vec3(0.024 + 0.008 * grain);
    vvRough = 0.62;
  } else if (mat < 3.5) {
    vvAlbedo = vec3(0.5);
    vvMetal = 1.0;
    vvRough = 0.08;
  } else if (mat < 4.5) {
    // tyre: black rubber, the sidewall a touch lighter with a faint lettering band
    vvAlbedo = vec3(0.021);
    vvRough = 0.82;
    float r = length(vVWheel.xy);
    if (abs(N.x) > 0.8 && r > 0.8 && r < 0.92 && fract(atan(vVWheel.y, vVWheel.x) * 3.0) < 0.35) vvAlbedo = vec3(0.022);
  } else if (mat < 5.5) {
    // rim: alloy with spokes, or black steel with a plastic cap; the brake disc shows between the spokes
    float r = length(vVWheel.xy);
    float a = atan(vVWheel.y, vVWheel.x);
    float k = fract(seed * 31.0);
    float spokes = k < 0.35 ? 5.0 : k < 0.6 ? 6.0 : k < 0.8 ? 10.0 : 0.0;
    vvAlbedo = k < 0.9 ? vec3(0.5, 0.51, 0.52) : vec3(0.03);
    vvMetal = k < 0.9 ? 0.9 : 0.2;
    vvRough = 0.28;
    if (spokes > 0.0 && r > 0.2 && r < 0.6) {
      float sw = spokes > 8.0 ? 0.3 : 0.05 + 0.25 * smoothstep(0.6, 0.2, r);
      if (cos(a * spokes) < sw) {
        vvAlbedo = r > 0.36 ? vec3(0.09, 0.085, 0.08) : vec3(0.02);
        vvMetal = 0.6;
        vvRough = 0.5;
        // the caliper behind the spokes, at the front of the disc
        if (r > 0.38 && r < 0.56 && abs(a + 2.2) < 0.45) vvAlbedo = fract(seed * 5.1) < 0.2 ? vec3(0.4, 0.02, 0.02) : vec3(0.06);
      }
    }
    if (spokes == 0.0 && k < 0.9 && abs(r - 0.42) < 0.06 && fract(a * 1.9099) < 0.3) vvAlbedo = vec3(0.02);
    if (r < 0.12) { vvAlbedo = vec3(0.05); vvMetal = 0.3; }
    if (r > 0.6) { vvAlbedo *= 0.8; }
  } else if (mat < 6.5) {
    vvAlbedo = vec3(0.006);
    vvRough = 1.0;
  } else if (mat < 7.5) {
    // beacons: blue (and red on the right of a traffic police car) flashing in turns
    float on = vvBit(bits, 16.0);
    vvAlbedo = vec3(0.05, 0.07, 0.15);
    vvRough = 0.2;
    float ph = fract(uTime * 2.2 + (P.x > 0.0 ? 0.5 : 0.0));
    float f = on * step(ph, 0.35) * (0.6 + 0.4 * step(fract(uTime * 13.0), 0.5));
    vvEmit += vec3(0.08, 0.2, 1.0) * f * 9.0;
    vvAlbedo += vec3(0.0, 0.0, 0.25) * (1.0 - on);
  } else if (mat < 8.5) {
    // taxi roof lamp
    vvAlbedo = vvLin(vec3(0.95, 0.7, 0.1));
    vvRough = 0.3;
    float lit = parked ? 0.0 : 0.25 + 0.75 * max(uNight, vvBit(bits, 64.0));
    vvEmit += vvLin(vec3(1.0, 0.75, 0.2)) * lit * 1.6;
    if (abs(N.z) > 0.3 && P.y > 0.0) {
      float c = mod(floor(P.x * 30.0) + floor(P.y * 30.0), 2.0);
      if (abs(fract(P.y * 7.7) - 0.5) < 0.25) vvAlbedo = mix(vvAlbedo, vec3(0.01), c * 0.9);
    }
  } else if (mat < 10.5) {
    // number plate standing proud of the bumper: the face shows the plate, the edges a black frame
    vec4 T3 = vvT(3);
    vvAlbedo = vec3(0.02);
    vvRough = 0.5;
    if (abs(N.z) > 0.5) {
      bool fr = P.z < 0.0;
      float py = fr ? T3.x : T3.y;
      // the front plate faces -z, so its left edge (as read) is at +x
      vec2 uv = vec2(fr ? (0.26 - P.x) / 0.52 : (P.x + 0.26) / 0.52, (py + 0.056 - P.y) / 0.112);
      vvAlbedo = vvPlate(clamp(uv, 0.0, 1.0), fr ? seed : fract(seed * 3.1 + 0.37));
      vvRough = 0.4;
      // the rear plate lamp lights the white field, the print stays dark
      if (!fr) vvEmit += vvAlbedo * vec3(1.0, 0.95, 0.85) * 0.35 * lowBeam;
    }
  } else if (mat < 12.5) {
    // the second colour, or a fixed one: skin, white, yellow, a light shirt, red, aluminium, gilt
    int k = int((vVWheel.z - 12.0) * 16.0 + 0.5);
    vvAlbedo = k == 0 ? accent : k == 1 ? vec3(0.5, 0.31, 0.22) : k == 2 ? vec3(0.8) : k == 3 ? vec3(0.86, 0.56, 0.02) : k == 4 ? vec3(0.32, 0.4, 0.5) : k == 5 ? vec3(0.45, 0.02, 0.02) : k == 7 ? vec3(0.86, 0.55, 0.14) : vec3(0.42, 0.43, 0.44);
    vvRough = k == 0 ? 0.42 : k == 6 ? 0.38 : k == 7 ? 0.24 : 0.62;
    if (k == 6) vvMetal = 0.4;
    if (k == 7) vvMetal = 0.7;
  } else if (mat < 13.5) {
    // amber beacon: a lamp turning inside a plastic dome
    float on = vvBit(bits, 16.0);
    vvAlbedo = vec3(0.55, 0.2, 0.01);
    vvRough = 0.18;
    float a = fract(uTime * 1.6 + (P.x > 0.0 ? 0.37 : 0.0) + seed);
    float f = on * (0.12 + 0.88 * smoothstep(0.24, 0.0, abs(a - 0.5)));
    vvEmit += vec3(1.0, 0.42, 0.03) * f * 7.0;
  } else if (mat < 14.5) {
    // thrown water: sheets of drops, thinner the further they fly; the rest of the sheet is cut out
    float L2w = 0.5 * T0.x;
    float t = clamp((-L2w - 0.1 - P.z) / 1.9, 0.0, 1.0);
    // streaks that run outwards, denser in the jets of the nozzles; what is thin is dithered pixel by pixel, so
    // that it reads as a veil of water both from the kerb and from across the street
    vec2 q = vec2(floor(P.x * 44.0), P.z * 5.0 + uTime * 19.0);
    float h0 = fract(sin(dot(vec2(q.x, floor(q.y)), vec2(12.9898, 78.233))) * 43758.5453);
    float h1 = fract(sin(dot(vec2(q.x, floor(q.y) + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
    float run = mix(h0, h1, smoothstep(0.0, 1.0, fract(q.y)));
    float jets = 0.6 + 0.4 * sin(P.x * 21.0);
    float cover = clamp((0.95 - 0.6 * t) * jets * (0.35 + 0.75 * run), 0.04, 0.85);
    if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > cover) discard;
    vvAlbedo = vec3(0.66, 0.7, 0.74);
    vvRough = 0.25;
    vvEmit += uAmbientSky * uAmbientIntensity * 0.05;
  } else {
    // dark cloth: jeans, black trousers; the bristles of a brush
    float k = fract(seed * 57.0);
    vvAlbedo = k < 0.5 ? vec3(0.02, 0.022, 0.028) : k < 0.8 ? vec3(0.03, 0.045, 0.085) : vec3(0.06, 0.055, 0.045);
    vvRough = 0.92;
  }

  // lamps, grille, intakes on the faces looking forwards or backwards (and wrapping round the corners)
  if (mat < 0.5 || (mat > 1.5 && mat < 3.5)) {
    vec4 Hd = vvT(1);
    vec4 R = vvT(2);
    vec4 T3 = vvT(3);
    vec4 T8 = vvT(8);
    float hwF = T8.z;
    if (N.z < 0.25 && N.y < 0.97 && P.z < -L2 + 0.8) {
      // headlamp: a swept lens from s0 (inner) to s1 (outer, round the corner); a projector, an LED daytime
      // running light along its top edge, the indicator at the outer end. The lamps sit where the nose rounds
      // over into the bonnet (normals up to 0.95 upwards), so only the first 0.42 m of the nose carry them,
      // except at the outer end that wraps onto the wing.
      float s = vvUnroll(P, L2, hwF, T6.x, -1.0);
      float t = (s - Hd.z) / max(0.05, Hd.w - Hd.z);
      float yc = Hd.x + Hd.y * 0.5 * t;
      float hh = Hd.y * (1.05 - 0.45 * t);
      float din = max(abs(P.y - yc) - hh, max(-t, t - 1.0) * (Hd.w - Hd.z));
      bool onNose = (N.z < -0.2 || t > 0.6) && (P.z < -L2 + 0.42 || t > 0.6);
      if (din < 0.0 && onNose) {
        float warm = step(0.5, fract(seed * 5.3));
        vec3 beam = mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.88, 0.69), warm);
        // under the clear cover: a dark housing with chrome reflector bowls, each a set of rings that catch the
        // sky by day; the cover itself only adds a glossy sheen (the environment reflection)
        float lx = Hd.z + (Hd.w - Hd.z) * 0.3;
        float ly = Hd.x + Hd.y * 0.15;
        float lr = min(hh * 0.85, 0.05);
        // heights measured along the surface: where the lamp rounds over into the bonnet a few millimetres of
        // height are centimetres of lamp, and a strip or a lens drawn in plain height would spread into a sheet
        float sl = max(0.25, sqrt(max(0.0, 1.0 - N.y * N.y)));
        float d1 = length(vec2(s - lx, (P.y - ly) / sl));
        float lx2 = lx + 2.3 * lr;
        float d2 = length(vec2(s - lx2, (P.y - (Hd.x + Hd.y * 0.3)) / sl));
        vvAlbedo = vec3(0.045, 0.047, 0.05);
        vvMetal = 0.6;
        vvRough = 0.12;
        float bowl = d1 < lr * 1.9 ? d1 / (lr * 1.9) : d2 < lr * 1.5 ? d2 / (lr * 1.5) : 2.0;
        if (bowl < 1.0) {
          // a reflector bowl: chrome, darker towards its rim, with faint facet rings. Seen through the cover
          // and its own facets it mirrors a blur of sky, street and housing, not the clear blue sky: a little
          // rougher, partly diffuse, with a warm grey that offsets the blue of the sky reflection
          vvAlbedo = vec3(0.33, 0.315, 0.29) * (1.0 - 0.45 * bowl) * (0.85 + 0.15 * step(0.5, fract(bowl * 5.0)));
          vvMetal = 0.75;
          vvRough = 0.3;
        }
        // the projector lens: dark glass in a chrome ring; at night a bright core that falls off to its rim
        // (values kept within what the bloom handles: a point of light in the lamp, not a white disc)
        if (d1 < lr) {
          float k = 1.0 - d1 / lr;
          vvAlbedo = vec3(0.025, 0.027, 0.03);
          vvRough = 0.03;
          vvMetal = 0.2;
          vvEmit += beam * lowBeam * (0.35 + 3.2 * k * k * k);
        } else if (d1 < lr + 0.007) {
          vvAlbedo = vec3(0.46, 0.44, 0.41);
          vvMetal = 0.85;
          vvRough = 0.26;
        }
        if (d2 < lr * 0.55) { vvAlbedo = vec3(0.06); vvRough = 0.05; vvEmit += beam * lowBeam * 0.55; }
        // the bowls catch a little of the light at night, the housing stays dark (night exposure is high: more
        // here fills the whole lamp with white again)
        if (bowl < 1.0) {
          vvEmit += beam * lowBeam * 0.05 * (1.0 - bowl);
          // a glowing bowl does not mirror the street as well
          vvMetal = mix(vvMetal, 0.4, lowBeam);
        }
        // the daytime running light: a thin LED strip along the top edge, bent down at the outer end; dimmed to a
        // position light when the dipped beam is on
        float drlOn = parked ? 0.0 : 1.0;
        float top = yc + hh - 0.018;
        bool strip = abs(P.y - top) < 0.011 * sl && t > 0.04 && t < 0.95;
        if (strip || (t > 0.885 && t < 0.925 && P.y > yc - hh * 0.4)) {
          vvAlbedo = vec3(0.55);
          vvMetal = 0.0;
          vvRough = 0.2;
          vvEmit = beam * drlOn * (2.2 - 1.5 * lowBeam);
        }
        // indicators: the outer end of the lamp
        if (t > 0.95) {
          float on = P.x < 0.0 ? indL : indR;
          vvAlbedo = vec3(0.6, 0.35, 0.05);
          vvEmit = vec3(1.0, 0.45, 0.04) * on * 6.0;
        }
      } else if (din < 0.012 && onNose) {
        // the black surround of the lamp
        vvAlbedo = vec3(0.015);
        vvRough = 0.2;
        vvMetal = 0.0;
      }
      if (N.z < -0.25) {
        // grille: a trapezoid, wider at the bottom, with a mesh or bars and a chrome badge
        float gy = (P.y - T3.z) / T3.w;
        float gw = T4.x * (1.0 + 0.12 * (-gy));
        if (ax < gw && abs(gy) < 1.0) {
          vvAlbedo = vec3(0.012);
          vvRough = 0.4;
          vvMetal = 0.0;
          float pat = fract(seed * 11.0);
          if (pat < 0.5) {
            vec2 q = fract(vec2(P.x * 30.0 + 0.5 * floor(P.y * 30.0), P.y * 30.0)) - 0.5;
            if (length(q) > 0.32) { vvAlbedo = vec3(0.06); vvMetal = 0.5; vvRough = 0.3; }
          } else if (fract((P.y - T3.z) * 22.0) < 0.22) {
            vvAlbedo = vec3(0.25);
            vvMetal = 0.8;
            vvRough = 0.2;
          }
          // the chrome surround: brushed a little, else it draws a bright blue frame of mirrored sky by day
          if (abs(ax - gw) < 0.012 || abs(abs(gy) - 1.0) * T3.w < 0.012) { vvAlbedo = vec3(0.44, 0.425, 0.4); vvMetal = 0.85; vvRough = 0.27; }
          vec2 bq = vec2(P.x / 0.055, (P.y - T3.z) / 0.035);
          if (length(bq) < 1.0) { vvAlbedo = vec3(0.6); vvMetal = 1.0; vvRough = 0.1; }
        }
        // the lower intake under the plate and the fog lamps at its corners
        float iy1 = T3.x - 0.075;
        float iy0 = max(T8.w + 0.16, T3.x - 0.2);
        if (cls < 1.5 && iy1 > iy0 + 0.03 && P.y > iy0 && P.y < iy1 && ax < hw * 0.55) {
          vvAlbedo = vec3(0.01);
          vvRough = 0.5;
          vvMetal = 0.0;
          if (fract(P.x * 26.0) < 0.15 || fract(P.y * 26.0) < 0.15) vvAlbedo = vec3(0.04);
        }
        float fd = length(vec2(ax - hw * 0.66, P.y - (T3.x - 0.02)));
        if (cls < 1.5 && fd < 0.04) {
          vvAlbedo = fd < 0.03 ? vec3(0.35) : vec3(0.01);
          vvMetal = 0.6;
          vvRough = 0.08;
          vvEmit += vec3(1.0, 0.9, 0.75) * step(fd, 0.03) * lowBeam * uNight * 1.2;
        }
      }
    }
    if (N.z > -0.25 && N.y < 0.75 && P.z > L2 - 0.8) {
      // tail lamp: an outer block round the corner and a slimmer inner part across the boot, an LED contour
      // lit with the side lights, filled when braking; the indicator and the reversing lamp inside
      float s = vvUnroll(P, L2, hw, T6.y, 1.0);
      float t = (s - R.z) / max(0.05, R.w - R.z);
      float hh = R.y * (t > 0.35 ? 1.0 : 0.6);
      float yc = R.x + (t > 0.35 ? 0.0 : R.y * 0.3);
      float din = max(abs(P.y - yc) - hh, max(-t, t - 1.0) * (R.w - R.z));
      if (din < 0.0 && (N.z > 0.2 || t > 0.6)) {
        float tail = parked ? 0.0 : 0.25 + 0.75 * lowBeam;
        vvAlbedo = vec3(0.14, 0.006, 0.006);
        vvMetal = 0.1;
        vvRough = 0.06;
        vvEmit += vec3(1.0, 0.03, 0.02) * (tail * 0.6 + brake * 5.0);
        // LED contour
        if (din > -0.016) vvEmit += vec3(1.0, 0.03, 0.02) * tail * 3.0;
        if (t > 0.38 && t < 0.62 && abs(P.y - yc) < hh * 0.45) {
          float on = P.x < 0.0 ? indL : indR;
          vvAlbedo = vec3(0.5, 0.25, 0.03);
          vvEmit = vec3(1.0, 0.45, 0.04) * on * 6.0;
        } else if (t < 0.18 && abs(P.y - yc) < hh * 0.6) {
          vvAlbedo = vec3(0.55);
          vvEmit = vec3(0.0);
        }
      } else if (din < 0.01 && (N.z > 0.2 || t > 0.6)) {
        vvAlbedo = vec3(0.02);
        vvRough = 0.2;
        vvMetal = 0.0;
      }
      // red reflectors low on the bumper corners, the exhaust on the left
      if (N.z > 0.3 && cls < 1.5) {
        if (abs(P.y - (T3.y - 0.14)) < 0.012 && ax > hw * 0.62 && ax < hw * 0.85) { vvAlbedo = vec3(0.25, 0.01, 0.01); vvRough = 0.1; }
        float ed = length(vec2((P.x + hw * 0.55) / 1.6, P.y - (T8.w + 0.15)));
        if (ed < 0.035) vvAlbedo = ed < 0.025 ? vec3(0.004) : vec3(0.35);
      }
    }
  }

#ifndef VV_NEAR
  // the mid level has no plate solids: paint the plates on the bumpers, so they do not vanish at the switch
  if ((mat < 0.5 || (mat > 1.5 && mat < 3.5)) && abs(N.z) > 0.5 && ax < 0.26) {
    vec4 T3p = vvT(3);
    bool fr = P.z < 0.0;
    float py = fr ? T3p.x : T3p.y;
    if (abs(P.y - py) < 0.056) {
      vvAlbedo = vvPlate(vec2(fr ? (0.26 - P.x) / 0.52 : (P.x + 0.26) / 0.52, (py + 0.056 - P.y) / 0.112), fr ? seed : fract(seed * 3.1 + 0.37));
      vvRough = 0.4;
      vvMetal = 0.0;
      vvEmit = vec3(0.0);
    }
  }
#endif
  // road dirt: worst low down and at the rear (life.md 3.2)
  if (dirt > 0.02 && (mat < 0.5 || mat > 8.5 || (mat > 1.5 && mat < 2.5) || mat > 4.5 && mat < 5.5)) {
    float low = smoothstep(belt + 0.1, 0.2, P.y);
    float rear = smoothstep(L2 - 1.0, L2, P.z);
    float k = dirt * (0.12 + 0.55 * low + 0.25 * rear);
    vec3 dc = dirt > 0.5 ? vec3(0.147, 0.131, 0.108) : vec3(0.262, 0.24, 0.2);
    vvAlbedo = mix(vvAlbedo, dc, clamp(k, 0.0, 0.85));
    vvRough = mix(vvRough, 0.85, clamp(k * 1.3, 0.0, 1.0));
    vvMetal *= 1.0 - clamp(k, 0.0, 1.0);
  }
  // wet bodywork is glossier
  if (mat < 1.5 || mat > 8.5) vvRough *= 1.0 - 0.45 * uWetness;
  // snow lying on the car (life.md 3.2): parked ones wear a cap on roof, bonnet, boot and screens, some came lately
  // and carry patches, one in twelve has not moved for weeks and is a white mound; a car that drives has been
  // brushed, a quarter of them not on the roof
  if (uSnow > 0.01 && N.y > 0.2 && (mat < 3.5 || abs(mat - 9.0) < 0.5 || abs(mat - 12.0) < 0.5)) {
    float own = fract(seed * 53.0);
    float lay = parked ? (own < 0.083 ? 1.4 : own < 0.3 ? 0.4 : 1.0) : (own > 0.75 && P.y > belt + 0.25 ? 0.6 : 0.0);
    float patches = vvPatches(P.xz * 2.3 + seed * 40.0);
    float edge = lay > 1.1 ? 0.3 : 0.44;
    float cap = smoothstep(edge, edge + 0.3, N.y + 0.16 * (patches - 0.5))
      * smoothstep(patches - 0.12, patches + 0.12, uSnow * lay * 1.15) * step(0.01, lay);
    vvAlbedo = mix(vvAlbedo, vec3(0.86, 0.88, 0.92), cap);
    vvRough = mix(vvRough, 0.85, cap);
    vvMetal *= 1.0 - cap;
    vvEmit *= 1.0 - cap;
  }
}
`;

/**
 * @typedef {Object} PackedLod see build.js `packLod`
 * @property {string} name @property {number} vertices @property {number} width @property {number} rows
 * @property {number} types @property {Float32Array} pos @property {Float32Array} nrm @property {number[]} tris
 */

class LodMesh {
  constructor(batch, packed, capacity, castShadow, near) {
    this.capacity = capacity;
    this.packed = packed;
    const geom = new BufferGeometry();
    geom.setAttribute('position', new BufferAttribute(new Float32Array(packed.vertices * 3), 3));
    geom.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.matrices = new Float32Array(capacity * 16);
    this.body = new Float32Array(capacity * 4);
    this.paint = new Float32Array(capacity * 4);
    this.accent = new Float32Array(capacity * 4);
    this.move = new Float32Array(capacity * 4);
    const mk = (arr, name) => {
      const a = new InstancedBufferAttribute(arr, 4);
      a.setUsage(DynamicDrawUsage);
      geom.setAttribute(name, a);
      return a;
    };
    this.aBody = mk(this.body, 'aVBody');
    this.aPaint = mk(this.paint, 'aVPaint');
    this.aAccent = mk(this.accent, 'aVAccent');
    this.aMove = mk(this.move, 'aVMove');
    const posTex = new DataTexture(packed.pos, packed.width, packed.rows * packed.types, RGBAFormat, FloatType);
    const nrmTex = new DataTexture(packed.nrm, packed.width, packed.rows * packed.types, RGBAFormat, FloatType);
    for (const t of [posTex, nrmTex]) {
      t.minFilter = NearestFilter;
      t.magFilter = NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
    }
    this.textures = [posTex, nrmTex];
    const vu = {
      uVPos: { value: posTex },
      uVNrm: { value: nrmTex },
      uVWidth: { value: packed.width },
      uVRows: { value: packed.rows },
      uVWheels: { value: batch.typeU.wheels },
    };
    // per-level uniforms: the texture set differs, so each level has its own material; the nearest level also
    // looks into the cabin through the glass (VV_NEAR)
    const mesh = new InstancedMesh(geom, batch.materialFor(vu, near), capacity);
    mesh.instanceMatrix = new InstancedBufferAttribute(this.matrices, 16);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.name = `vehicles-${batch.name}-${packed.name}`;
    if (castShadow) mesh.customDepthMaterial = batch.depthFor(vu);
    this.mesh = mesh;
    this.count = 0;
    this.staticCount = 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.customDepthMaterial) this.mesh.customDepthMaterial.dispose();
    for (const t of this.textures) t.dispose();
  }
}

export class VehicleBatch {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {PackedLod[]} packed one per level, nearest first (build.js `packLod`)
   * @param {{name?: string, capacity?: number[], bodies?: import('./catalog.js').BodyDef[], atlas?: import('three').Texture|null, shadows?: boolean}} [opts]
   */
  constructor(ctx, packed, opts = {}) {
    this.ctx = ctx;
    this.name = opts.name || 'cars';
    const bodies = opts.bodies || BODY;
    this.bodies = bodies;
    this.typeU = typeParams(bodies);
    const tt = new DataTexture(this.typeU.data, TYPE_TEXELS, this.typeU.types, RGBAFormat, FloatType);
    tt.minFilter = NearestFilter;
    tt.magFilter = NearestFilter;
    tt.generateMipmaps = false;
    tt.needsUpdate = true;
    this.typeTex = tt;
    this.atlas = opts.atlas !== undefined ? opts.atlas : makePlateAtlas();
    const env = ctx.env;
    const u = env.uniforms;
    this._shared = {
      uVType: { value: tt },
      uTime: u.uTime,
      uNight: u.uNight,
      uWetness: u.uWetness,
      uSnow: u.uSnow || { value: 0 },
      uAmbientSky: u.uAmbientSky || { value: new Color(0.5, 0.6, 0.75) },
      uAmbientIntensity: u.uAmbientIntensity || { value: 1 },
      uSkyHorizon: u.uSkyHorizon || { value: new Color(0.7, 0.75, 0.8) },
      uVHasAtlas: { value: this.atlas ? 1 : 0 },
      uVAtlas: { value: this.atlas },
    };
    const capacity = opts.capacity || [300, 800, 2000];
    this.lods = packed.map((p, i) => new LodMesh(this, p, capacity[i] || 500, opts.shadows !== false && i === 0, i === 0));
    /** Objects to add to the scene. */
    this.meshes = this.lods.map((l) => l.mesh);
    this._dyn = false;
  }

  /** A standard material with the vehicle extension, for one level's texture set. */
  materialFor(vu, near = false) {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
    m.userData.lampBody = true;
    m.envMapIntensity = 1.0;
    extendMaterial(m, {
      id: 'vehicles',
      uniforms: { ...vu, ...this._shared },
      defines: near ? { VV_NEAR: 1 } : {},
      vertexHeader: VERTEX_HEADER + MAIN_VERTEX_HEADER,
      fragmentHeader: FRAGMENT_HEADER,
      vertex: {
        beginnormal_vertex: {
          replace: `vec3 vvP; vec3 objectNormal; float vvMat; vec2 vvW; vvFetch(vvP, objectNormal, vvMat, vvW);
vVLocal = vvP; vVNrmL = objectNormal; vVWheel = vec3(vvW, vvMat);
vVCam = (cameraPosition - instanceMatrix[3].xyz) * mat3(instanceMatrix);
vVInst0 = aVBody; vVInst1 = aVPaint; vVInst2 = aVAccent;`,
        },
        begin_vertex: { replace: 'vec3 transformed = vvP;' },
      },
      fragment: {
        color_fragment: 'vvSurface(); diffuseColor.rgb = vvAlbedo;',
        roughnessmap_fragment: 'roughnessFactor = vvRough;',
        metalnessmap_fragment: 'metalnessFactor = vvMetal;',
        emissivemap_fragment: 'totalEmissiveRadiance += vvEmit;',
      },
    });
    return m;
  }

  /** Depth material for the shadow maps with the same vertex fetch. */
  depthFor(vu) {
    const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    extendMaterial(m, {
      id: 'vehicles-depth',
      uniforms: { ...vu },
      defines: { VV_DEPTH: 1 },
      vertexHeader: VERTEX_HEADER,
      vertex: {
        begin_vertex: { replace: 'vec3 vvP; vec3 vvN; float vvMat; vec2 vvW; vvFetch(vvP, vvN, vvMat, vvW); vec3 transformed = vvP;' },
      },
    });
    return m;
  }

  /** Start replacing the static instances of every level (the dynamic ones are dropped too). */
  beginStatic() {
    for (const l of this.lods) {
      l.count = 0;
      l.staticCount = 0;
    }
    this._dyn = false;
  }

  /** Close the static range. */
  endStatic() {
    for (const l of this.lods) {
      l.staticCount = l.count;
      l.staticDue = l.count > 0;
      this._flush(l, 0, l.count);
    }
  }

  /** Start the dynamic instances of this frame (after the static ones). */
  beginDynamic() {
    for (const l of this.lods) l.count = l.staticCount;
    this._dyn = true;
  }

  /** Upload the dynamic range. */
  endDynamic() {
    for (const l of this.lods) this._flush(l, l.staticCount, l.count - l.staticCount);
    this._dyn = false;
  }

  _flush(l, start, n) {
    const m = l.mesh;
    m.count = l.count;
    const attrs = [m.instanceMatrix, l.aBody, l.aPaint, l.aAccent, l.aMove];
    // the renderer empties the ranges when it has sent them: a static range laid out in this very frame (or in one
    // that was not drawn) still waits there and goes together with the dynamic one
    if (l.staticDue && start > 0 && m.instanceMatrix.updateRanges.length === 0) l.staticDue = false;
    const due = l.staticDue && start > 0;
    for (const a of attrs) {
      a.clearUpdateRanges();
      if (due) a.addUpdateRange(0, start * a.itemSize);
      if (n > 0) a.addUpdateRange(start * a.itemSize, n * a.itemSize);
      a.needsUpdate = n > 0;
    }
  }

  /** Free slots left at a level. */
  room(lod) {
    const l = this.lods[lod];
    return l.capacity - l.count;
  }

  /**
   * Add an instance.
   * @param {number} lod level index
   * @param {number} x @param {number} y @param {number} z world position of the middle of the footprint on the ground
   * @param {number} yaw rotation about +Y (radians; 0 faces -Z, `Math.atan2(-hx, -hz)` for heading hx, hz)
   * @param {number} pitch nose-up angle @param {number} roll right-side-up angle
   * @param {{type: number, colour: number, accent: number, livery: number, metallic: boolean, dirt: number}} look
   * @param {number} seed 0..1 per vehicle (plate, rims, lamp colour, blink phase)
   * @param {number} spin wheel rotation, radians @param {number} steer front wheel angle, radians, right positive
   * @param {number} lights `LIGHTS.*` bits
   * @param {Float32Array} [paintLin] optional cached linear paint (3) and accent (3)
   * @returns {boolean} false when the level is full
   */
  add(lod, x, y, z, yaw, pitch, roll, look, seed, spin, steer, lights, paintLin) {
    const l = this.lods[lod];
    if (l.count >= l.capacity) return false;
    const i = l.count++;
    // rotation: yaw about Y, then pitch about X (nose up is a rotation that lifts -Z), then roll about Z
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    // R = Ry * Rx(-pitch... ) * Rz(roll): columns
    // Rx(a): nose (-Z) up for a > 0 means rotating about +X by +a: y' = y c - z s, z' = y s + z c; (0,0,-1) -> (0, s, -c)
    const m00 = cy * cr + sy * sp * sr;
    const m01 = -cy * sr + sy * sp * cr;
    const m02 = sy * cp;
    const m10 = cp * sr;
    const m11 = cp * cr;
    const m12 = -sp;
    const m20 = -sy * cr + cy * sp * sr;
    const m21 = sy * sr + cy * sp * cr;
    const m22 = cy * cp;
    const o = i * 16;
    const M = l.matrices;
    // column-major
    M[o] = m00;
    M[o + 1] = m10;
    M[o + 2] = m20;
    M[o + 3] = 0;
    M[o + 4] = m01;
    M[o + 5] = m11;
    M[o + 6] = m21;
    M[o + 7] = 0;
    M[o + 8] = m02;
    M[o + 9] = m12;
    M[o + 10] = m22;
    M[o + 11] = 0;
    M[o + 12] = x;
    M[o + 13] = y;
    M[o + 14] = z;
    M[o + 15] = 1;
    const q = i * 4;
    l.body[q] = look.type;
    l.body[q + 1] = look.livery;
    l.body[q + 2] = seed;
    l.body[q + 3] = look.dirt;
    if (paintLin) {
      l.paint[q] = paintLin[0];
      l.paint[q + 1] = paintLin[1];
      l.paint[q + 2] = paintLin[2];
      l.accent[q] = paintLin[3];
      l.accent[q + 1] = paintLin[4];
      l.accent[q + 2] = paintLin[5];
    } else {
      linear(look.colour, l.paint, q);
      linear(look.accent || 0, l.accent, q);
    }
    l.paint[q + 3] = look.metallic ? 1 : 0;
    l.accent[q + 3] = lights;
    l.move[q] = spin;
    l.move[q + 1] = steer;
    l.move[q + 2] = 0;
    l.move[q + 3] = 0;
    return true;
  }

  /** Instances drawn per level right now. */
  counts() {
    return this.lods.map((l) => l.count);
  }

  /** Triangles drawn per level right now (main pass). */
  triangles() {
    let t = 0;
    for (const l of this.lods) t += l.count * (l.packed.vertices / 3);
    return t;
  }

  dispose() {
    for (const l of this.lods) l.dispose();
    if (this.atlas) this.atlas.dispose();
    this.typeTex.dispose();
  }
}

/**
 * Cache the linear colours of a look into 6 floats (paint rgb, accent rgb) so that `add` does no colour maths.
 * @param {{colour: number, accent: number}} look @param {Float32Array} [out]
 */
export function linearColours(look, out = new Float32Array(6)) {
  linear(look.colour, out, 0);
  linear(look.accent || 0, out, 3);
  return out;
}

export { MAT, LIVERY };
