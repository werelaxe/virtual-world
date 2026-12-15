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
import { BODY, MAT, LIVERY, frontAxleZ, rearAxleZ, wheelX } from './catalog.js';
import { bodyInfo } from './build.js';
import { hashFloat } from '../../core/rng.js';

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

/** Per-type uniforms for the shaders: wheels and the numbers the lamp masks need. */
function typeUniforms(bodies) {
  const wheels = [];
  const t0 = [];
  const t1 = [];
  const t2 = [];
  const t3 = [];
  const t4 = [];
  const t5 = [];
  for (let i = 0; i < MAX_TYPES; i++) {
    const b = bodies[Math.min(i, bodies.length - 1)];
    const info = bodyInfo(b);
    const L2 = b.L / 2;
    wheels.push(new Vector4(wheelX(b), b.rw, frontAxleZ(b), rearAxleZ(b)));
    t0.push(new Vector4(b.L, b.hw, b.H, b.belt[0]));
    const l = b.lamps;
    t1.push(new Vector4(l.head[0], l.head[1], l.head[2], l.head[3]));
    t2.push(new Vector4(l.tail[0], l.tail[1], l.tail[2], l.tail[3]));
    t3.push(new Vector4(l.plateF, l.plateR, l.grille[0], l.grille[1]));
    const d = b.doors || [];
    t4.push(new Vector4(l.grille[2], d.length > 0 ? d[0] - L2 : -99, d.length > 1 ? d[1] - L2 : -99, d.length > 2 ? d[2] - L2 : -99));
    const cls = b.cls === 'car' ? 0 : b.cls === 'van' ? 1 : 2;
    t5.push(new Vector4(info.cabEnd - L2, b.belt[1], info.roofY, cls + (info.rgStart > 0 ? 4 : 0)));
  }
  return { wheels, t0, t1, t2, t3, t4, t5 };
}

/** Number-plate and livery-text atlas drawn on a canvas (life.md §3.2 plates, §3.3 texts). */
export function makePlateAtlas(seed = 1) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 512);
  const letters = 'АВЕКМНОРСТУХ';
  const regions = ['78', '98', '178', '198', '47', '147', '78', '178'];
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
  if (wheel > 0.5) {
    vec4 W = uVWheels[vtype];
    bool right = mod(wheel, 2.0) < 0.5;
    bool front = wheel < 2.5;
    vec3 c = vec3(right ? W.x : -W.x, W.y, front ? W.z : W.w);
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
flat varying vec4 vVInst0;
flat varying vec4 vVInst1;
flat varying vec4 vVInst2;
uniform vec4 uVT0[${MAX_TYPES}];
uniform vec4 uVT1[${MAX_TYPES}];
uniform vec4 uVT2[${MAX_TYPES}];
uniform vec4 uVT3[${MAX_TYPES}];
uniform vec4 uVT4[${MAX_TYPES}];
uniform vec4 uVT5[${MAX_TYPES}];
uniform float uTime;
uniform float uNight;
uniform float uWetness;
uniform float uVHasAtlas;
uniform sampler2D uVAtlas;
vec3 vvAlbedo;
float vvRough;
float vvMetal;
vec3 vvEmit;

float vvBit(float bits, float b) { return mod(floor(bits / b), 2.0); }
float vvBox(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return step(max(d.x, d.y), 0.0); }
vec3 vvLin(vec3 s) { return pow(s, vec3(2.2)); }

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
  vec2 a = vec2(uv.x, (row + uv.y * 32.0) / 512.0);
  return texture2D(uVAtlas, vec2(a.x, 1.0 - a.y)).r;
}

void vvSurface() {
  vec3 P = vVLocal;
  vec3 N = normalize(vVNrmL);
  float mat = floor(vVWheel.z + 0.5);
  int t = int(vVInst0.x + 0.5);
  float livery = floor(vVInst0.y + 0.5);
  float seed = vVInst0.z;
  float dirt = vVInst0.w;
  vec3 paint = vVInst1.rgb;
  float metallic = vVInst1.a;
  vec3 accent = vVInst2.rgb;
  float bits = vVInst2.a;
  vec4 T0 = uVT0[t];
  vec4 T5 = uVT5[t];
  float L2 = T0.x * 0.5;
  float hw = T0.y;
  float belt = mix(T0.w, T5.y, clamp((P.z + L2) / T0.x, 0.0, 1.0));
  float ax = abs(P.x);
  bool parked = vvBit(bits, 32.0) > 0.5;
  float lowBeam = parked ? 0.0 : max(vvBit(bits, 1.0), 0.0);
  float brake = vvBit(bits, 2.0);
  float blink = step(0.5, fract(uTime * 1.5 + seed * 7.0));
  float indL = vvBit(bits, 4.0) * blink;
  float indR = vvBit(bits, 8.0) * blink;
  vvEmit = vec3(0.0);
  vvMetal = 0.0;
  vvRough = 0.6;
  vvAlbedo = vec3(0.05);

  if (mat < 0.5 || abs(mat - 9.0) < 0.5) {
    // paint (or the cargo box of a truck)
    vec3 base = paint;
    if (mat > 8.5) {
      float k = fract(seed * 13.7);
      base = livery > 6.5 && livery < 7.5 ? vec3(0.86) : livery > 7.5 ? paint : k < 0.45 ? vec3(0.82, 0.83, 0.82) : k < 0.7 ? vec3(0.56, 0.58, 0.6) : k < 0.85 ? vvLin(vec3(0.35, 0.42, 0.47)) : vvLin(vec3(0.23, 0.29, 0.24));
    }
    vvAlbedo = base;
    vvMetal = metallic > 0.5 ? 0.55 : 0.0;
    vvRough = metallic > 0.5 ? 0.3 : 0.26;
    bool side = abs(N.x) > 0.55;
    // liveries
    if (livery > 0.5) {
      if (abs(livery - 1.0) < 0.5 && side && P.y > belt - 0.31 && P.y < belt - 0.13) vvAlbedo = accent;
      if (abs(livery - 3.0) < 0.5 && side && P.z > uVT4[t].z + 0.08 && P.z < uVT4[t].z + 0.38 && P.y > belt - 0.32 && P.y < belt - 0.1) {
        vec2 q = floor(vec2(P.z, P.y) * 18.0);
        vvAlbedo = mod(q.x + q.y, 2.0) < 0.5 ? accent : vec3(0.01);
      }
      if (abs(livery - 4.0) < 0.5) {
        if (side && P.y > belt - 0.42 && P.y < belt - 0.15) {
          vvAlbedo = accent;
          float z0 = uVT4[t].y;
          float z1 = uVT4[t].w > -90.0 ? uVT4[t].w : uVT4[t].z + 0.9;
          if (P.z > z0 && P.z < z1 && P.y > belt - 0.38 && P.y < belt - 0.19) {
            vec2 uv = vec2((P.z - z0) / (z1 - z0), (P.y - belt + 0.38) / 0.19);
            if (P.x > 0.0) uv.x = 1.0 - uv.x;
            uv.x = 0.5 + (1.0 - uv.x - 0.5) * 1.05;
            vvAlbedo = mix(accent, vec3(0.92), vvText(vec2(clamp(uv.x, 0.0, 1.0), uv.y), 400.0));
          }
        }
        if (N.y > 0.6 && P.z < -L2 + 1.4 && abs(P.x) < 0.14) vvAlbedo = accent;
      }
      if (abs(livery - 5.0) < 0.5 && side) {
        if (P.y > belt - 0.32 && P.y < belt - 0.07) vvAlbedo = accent;
        float z0 = uVT5[t].x - 3.0 > -L2 ? -L2 + 2.3 : -L2 + 2.0;
        if (P.y > belt + 0.35 && P.y < belt + 0.62 && P.z > z0 && P.z < L2 - 0.4) {
          vec2 uv = vec2((P.z - z0) / (L2 - 0.4 - z0), (P.y - belt - 0.35) / 0.27);
          if (P.x < 0.0) uv.x = 1.0 - uv.x;
          vvAlbedo = mix(paint, accent, vvText(uv, 436.0));
        }
      }
      if (abs(livery - 6.0) < 0.5 && side) {
        float d = (P.z - uVT4[t].z) * 0.45 + (P.y - belt + 0.25);
        if (abs(d) < 0.13 && P.y < belt - 0.02) vvAlbedo = accent;
      }
      if (abs(livery - 7.0) < 0.5 && side && P.z > -L2 + 2.1 && P.y > belt - 0.1 && P.y < T0.z - 0.35) {
        float r = length(vec2(P.z - (L2 - 1.6), P.y - (belt + 0.6)));
        vvAlbedo = r < 0.42 ? vec3(0.9) : accent;
        if (P.y < belt + 0.2) vvAlbedo = accent;
      }
      if (abs(livery - 8.0) < 0.5 && side && P.y > belt - 0.06 && P.y < belt + 0.14) vvAlbedo = accent;
    }
    // panel gaps and handles on the doors
    if (side && P.y < belt - 0.02 && P.y > 0.3 && mat < 0.5) {
      vec4 D = uVT4[t];
      float g = min(abs(P.z - D.y), min(abs(P.z - D.z), abs(P.z - D.w)));
      vvAlbedo *= mix(0.25, 1.0, smoothstep(0.004, 0.011, g));
      float hy = belt - 0.11;
      if (abs(P.y - hy) < 0.018 && ((P.z > D.z - 0.3 && P.z < D.z - 0.13) || (P.z > D.w - 0.3 && P.z < D.w - 0.13))) {
        vvAlbedo = mix(vvAlbedo, vec3(0.3), 0.6);
        vvRough = 0.25;
      }
    }
  } else if (mat < 1.5) {
    // glass: dark, glossy; the sky reflection comes from the environment
    vvAlbedo = vec3(0.012, 0.015, 0.018);
    vvRough = 0.04;
    vvMetal = 0.25;
    // high-mounted stop lamp at the top of a rear window
    if (N.z > 0.2 && T5.w > 3.5 && ax < 0.2 && P.y > T5.z - 0.12 && P.y < T5.z - 0.06) {
      vvAlbedo = vec3(0.08, 0.0, 0.0);
      vvEmit += vec3(1.0, 0.02, 0.02) * 4.0 * brake;
    }
  } else if (mat < 2.5) {
    vvAlbedo = vec3(0.02);
    vvRough = 0.55;
  } else if (mat < 3.5) {
    vvAlbedo = vec3(0.5);
    vvMetal = 1.0;
    vvRough = 0.12;
  } else if (mat < 4.5) {
    vvAlbedo = vec3(0.014);
    vvRough = 0.82;
  } else if (mat < 5.5) {
    // rim: alloy with spokes, or black steel with a plastic cap
    float r = length(vVWheel.xy);
    float a = atan(vVWheel.y, vVWheel.x);
    float k = fract(seed * 31.0);
    float spokes = k < 0.35 ? 5.0 : k < 0.6 ? 6.0 : k < 0.8 ? 10.0 : 0.0;
    vvAlbedo = k < 0.9 ? vec3(0.45, 0.46, 0.47) : vec3(0.03);
    vvMetal = k < 0.9 ? 0.85 : 0.2;
    vvRough = 0.35;
    if (spokes > 0.0 && r > 0.18 && r < 0.6 && cos(a * spokes) < (spokes > 8.0 ? 0.35 : 0.1)) vvAlbedo = vec3(0.015);
    if (r < 0.1) vvAlbedo = vec3(0.04);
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
      float hh = P.y;
      vec2 uv = vec2((P.x + 0.22) / 0.44, 0.5);
      float c = mod(floor(P.x * 30.0) + floor(P.y * 30.0), 2.0);
      if (abs(fract(P.y * 7.7) - 0.5) < 0.25) vvAlbedo = mix(vvAlbedo, vec3(0.01), c * 0.9);
    }
  }

  // lamps, grille and plates on the faces looking forwards or backwards
  if (mat < 0.5 || (mat > 1.5 && mat < 3.5)) {
    vec4 H = uVT1[t];
    vec4 R = uVT2[t];
    vec4 T3 = uVT3[t];
    vec4 T4 = uVT4[t];
    if (N.z < -0.25 && P.z < -L2 + 0.75) {
      // headlamps: a lens with a rounded outer end, the DRL along its top
      float inL = step(H.z, ax) * step(ax, H.w) * step(abs(P.y - H.x), H.y * (1.0 - 0.5 * smoothstep(H.w - 0.08, H.w, ax)));
      if (inL > 0.5) {
        vvAlbedo = vec3(0.55, 0.57, 0.6);
        vvMetal = 0.6;
        vvRough = 0.08;
        float warm = step(0.5, fract(seed * 5.3));
        vec3 beam = mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.88, 0.69), warm);
        float drl = parked ? 0.0 : step(H.x + H.y * 0.45, P.y);
        vvEmit += beam * (lowBeam * 6.0 + drl * 2.2 * (1.0 - lowBeam));
        // indicators: the outer end of the lamp
        if (ax > H.w - 0.09) {
          float on = P.x < 0.0 ? indL : indR;
          vvAlbedo = vec3(0.6, 0.35, 0.05);
          vvEmit = vec3(1.0, 0.45, 0.04) * on * 6.0;
        }
      }
      // grille
      if (ax < T4.x && abs(P.y - T3.z) < T3.w) {
        vvAlbedo = vec3(0.012);
        vvRough = 0.4;
        if (fract((P.y - T3.z) * 22.0) < 0.22) { vvAlbedo = vec3(0.25); vvMetal = 0.8; vvRough = 0.2; }
      }
      // number plate
      if (ax < 0.26 && abs(P.y - T3.x) < 0.056) {
        vvAlbedo = vvPlate(vec2((P.x + 0.26) / 0.52, (T3.x + 0.056 - P.y) / 0.112), seed);
        vvMetal = 0.0;
        vvRough = 0.45;
      }
    }
    if (N.z > 0.25 && P.z > L2 - 0.75) {
      float inT = step(R.z, ax) * step(ax, R.w) * step(abs(P.y - R.x), R.y);
      if (inT > 0.5) {
        vvAlbedo = vec3(0.12, 0.004, 0.004);
        vvMetal = 0.1;
        vvRough = 0.1;
        float tail = parked ? 0.0 : 0.25 + 0.75 * lowBeam;
        vvEmit += vec3(1.0, 0.03, 0.02) * (tail * 2.2 + brake * 6.0);
        if (ax > R.w - 0.08) {
          float on = P.x < 0.0 ? indL : indR;
          vvAlbedo = vec3(0.5, 0.25, 0.03);
          vvEmit = vec3(1.0, 0.45, 0.04) * on * 6.0 + vec3(1.0, 0.03, 0.02) * tail * 1.2;
        } else if (ax < R.z + 0.06 && abs(P.y - R.x) < R.y * 0.6) {
          vvAlbedo = vec3(0.55);
        }
      }
      if (ax < 0.26 && abs(P.y - T3.y) < 0.056) {
        vvAlbedo = vvPlate(vec2((0.26 - P.x) / 0.52, (T3.y + 0.056 - P.y) / 0.112), fract(seed * 3.1 + 0.37));
        vvMetal = 0.0;
        vvRough = 0.45;
        vvEmit += vec3(1.0, 0.95, 0.85) * 0.25 * lowBeam;
      }
    }
  }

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
}
`;

/**
 * @typedef {Object} PackedLod see build.js `packLod`
 * @property {string} name @property {number} vertices @property {number} width @property {number} rows
 * @property {number} types @property {Float32Array} pos @property {Float32Array} nrm @property {number[]} tris
 */

class LodMesh {
  constructor(batch, packed, capacity, castShadow) {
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
    // per-level uniforms: the texture set differs, so each level has its own material (one shared program)
    const mesh = new InstancedMesh(geom, batch.materialFor(vu), capacity);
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
    this.typeU = typeUniforms(bodies);
    this.atlas = opts.atlas !== undefined ? opts.atlas : makePlateAtlas();
    const env = ctx.env;
    this._shared = {
      uVT0: { value: this.typeU.t0 },
      uVT1: { value: this.typeU.t1 },
      uVT2: { value: this.typeU.t2 },
      uVT3: { value: this.typeU.t3 },
      uVT4: { value: this.typeU.t4 },
      uVT5: { value: this.typeU.t5 },
      uTime: env.uniforms.uTime,
      uNight: env.uniforms.uNight,
      uWetness: env.uniforms.uWetness,
      uVHasAtlas: { value: this.atlas ? 1 : 0 },
      uVAtlas: { value: this.atlas },
    };
    const capacity = opts.capacity || [300, 800, 2000];
    this.lods = packed.map((p, i) => new LodMesh(this, p, capacity[i] || 500, opts.shadows !== false && i === 0));
    /** Objects to add to the scene. */
    this.meshes = this.lods.map((l) => l.mesh);
    this._dyn = false;
  }

  /** A standard material with the vehicle extension, for one level's texture set. */
  materialFor(vu) {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
    m.envMapIntensity = 1.0;
    extendMaterial(m, {
      id: 'vehicles',
      uniforms: { ...vu, ...this._shared },
      vertexHeader: VERTEX_HEADER + MAIN_VERTEX_HEADER,
      fragmentHeader: FRAGMENT_HEADER,
      vertex: {
        beginnormal_vertex: {
          replace: `vec3 vvP; vec3 objectNormal; float vvMat; vec2 vvW; vvFetch(vvP, objectNormal, vvMat, vvW);
vVLocal = vvP; vVNrmL = objectNormal; vVWheel = vec3(vvW, vvMat);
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
    for (const a of attrs) {
      a.clearUpdateRanges();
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
