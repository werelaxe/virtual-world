/**
 * Instanced renderer of the transit vehicles: `TransitBatch` draws every section of every bus, trolleybus and
 * tram with one draw call per level of detail, and `PartBatch` the small parts (bellows, bogies, poles,
 * pantographs, people at the doors) with one per level. `BoardAtlas` is the canvas of route boards.
 *
 * As in the traffic renderer (vehicles/batch.js), the geometry is only a vertex count: the vertex shader fetches
 * the position, normal, material and `aux` of vertex `gl_VertexID` of the instance's type from float textures
 * (build.js `packLod`). It also slides the door leaves, spins the wheels, bends the bellows and swings limbs.
 * The fragment shader paints the window band, pillars, liveries, lamps, the LED route boards (from the atlas)
 * and the tram route lamps from the section coordinates and the type parameters (`uTParam`, build.js
 * `sectionParams`), and shows the interior through the glass and the open doors by *interior mapping*: the
 * view ray is cast into the passenger box (floor, ceiling, far windows, end walls) through vertical layers of
 * seated and standing people, handrails and seats. At night the interior is lit.
 *
 * Instance attributes of a section (`setSection`):
 * - aI0: type (SECTION_TYPES index), livery (catalog LIVERY), seed 0..1, load 0..1 (people aboard)
 * - aI1: colour 1 (linear rgb), door opening 0..1
 * - aI2: colour 2 (linear rgb), light bits (`TLIGHTS`)
 * - aI3: board cell (-1 none), route lamps (0 none, else 1 + left + 5 * right), wheel spin (rad), unused
 * A part (`setPart`): aI0: part (catalog PART), livery, seed, 0; aI1: colour 1, walk phase; aI2: colour 2,
 * light bits; aI3: 0, 0, wheel spin, bend (bellows, radians) or stride (people, 0..1).
 *
 * Materials are MeshStandardMaterial extended through core/shader.js, so sun, shadows, fog, the sky
 * reflection and tone mapping apply. Only the nearest level of the sections casts shadows.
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
  CanvasTexture,
  LinearFilter,
  SRGBColorSpace,
  DynamicDrawUsage,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { theCity } from '../../cities/index.js';
import { PARAM_TEXELS } from './build.js';
import { MAT, PART } from './catalog.js';
import { PLACE_GLSL, SEAT_PITCH, STAND_PITCH } from './crew.js';

/** Light bits of an instance. */
export const TLIGHTS = Object.freeze({
  /** Dipped headlights and tail lamps (night, dusk, rain). Daytime running lights are always on. */
  LOW: 1,
  /** Brake lamps. */
  BRAKE: 2,
  /** Left indicator. */
  LEFT: 4,
  /** Right indicator. */
  RIGHT: 8,
  /** Interior lights on. */
  INTERIOR: 16,
  /** White LED boards (vehicles built after 2020); amber otherwise. */
  WHITE_LED: 32,
  /** Out of service: boards dark, no people. */
  DEPOT: 64,
});

const ATLAS_COLS = 4;
const ATLAS_ROWS = 16;
const CELL_W = 512;
const CELL_H = 64;

/**
 * The route boards: a canvas of `ATLAS_COLS x ATLAS_ROWS` cells of 512 x 64 px, each the number (left quarter)
 * and the destination (the rest) as a white mask on black. Cells are reference-counted by key.
 */
export class BoardAtlas {
  constructor() {
    this.cells = ATLAS_COLS * ATLAS_ROWS;
    /** @type {Map<string, {cell: number, refs: number, used: number}>} */
    this.byKey = new Map();
    /** @type {(string|null)[]} */
    this.owner = new Array(this.cells).fill(null);
    this.texture = null;
    this.dirty = false;
    this._tick = 0;
    if (typeof document === 'undefined') return;
    const cv = document.createElement('canvas');
    cv.width = CELL_W * ATLAS_COLS;
    cv.height = CELL_H * ATLAS_ROWS;
    const g = cv.getContext('2d');
    if (!g) return;
    g.fillStyle = '#000';
    g.fillRect(0, 0, cv.width, cv.height);
    this.canvas = cv;
    this.g = g;
    const tex = new CanvasTexture(cv);
    tex.minFilter = LinearFilter;
    tex.magFilter = LinearFilter;
    tex.generateMipmaps = false;
    this.texture = tex;
  }

  /**
   * A cell showing `number` and `text`; the same key returns the same cell. -1 when the atlas is full.
   * @param {string} key @param {string} number @param {string} text
   */
  acquire(key, number, text) {
    const e = this.byKey.get(key);
    this._tick++;
    if (e) {
      e.refs++;
      e.used = this._tick;
      return e.cell;
    }
    let cell = this.owner.indexOf(null);
    if (cell < 0) {
      // reuse the least recently used cell nobody holds
      let best = -1;
      let bestUsed = Infinity;
      for (const [k, v] of this.byKey) {
        if (v.refs <= 0 && v.used < bestUsed) {
          best = v.cell;
          bestUsed = v.used;
          cell = v.cell;
          this._evict = k;
        }
      }
      if (best < 0) return -1;
      this.byKey.delete(this._evict);
    }
    this.owner[cell] = key;
    this.byKey.set(key, { cell, refs: 1, used: this._tick });
    this._draw(cell, number, text);
    return cell;
  }

  /** Give a cell back (it stays drawn and is reused when the key comes again). */
  release(key) {
    const e = this.byKey.get(key);
    if (e) e.refs = Math.max(0, e.refs - 1);
  }

  _draw(cell, number, text) {
    const g = this.g;
    if (!g) return;
    const x = (cell % ATLAS_COLS) * CELL_W;
    const y = Math.floor(cell / ATLAS_COLS) * CELL_H;
    g.save();
    g.fillStyle = '#000';
    g.fillRect(x, y, CELL_W, CELL_H);
    g.beginPath();
    g.rect(x, y, CELL_W, CELL_H);
    g.clip();
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    const fit = (s, font, maxW, cx, cy, align) => {
      g.font = font;
      const w = g.measureText(s).width;
      const k = w > maxW ? maxW / w : 1;
      g.save();
      g.translate(cx, cy);
      g.scale(k, 1);
      g.textAlign = align;
      g.fillText(s, 0, 0);
      g.restore();
    };
    const num = String(number || '');
    fit(num, `bold ${num.length > 3 ? 46 : 56}px "Arial Narrow", Arial, sans-serif`, CELL_W / 4 - 12, x + CELL_W / 8, y + CELL_H / 2 + 2, 'center');
    const t = String(text || '');
    const room = (CELL_W * 3) / 4 - 14;
    g.font = 'bold 34px "Arial Narrow", Arial, sans-serif';
    if (g.measureText(t).width <= room * 1.05 || t.indexOf(' ') < 0) {
      fit(t, 'bold 34px "Arial Narrow", Arial, sans-serif', room, x + CELL_W / 4 + 6, y + CELL_H / 2 + 2, 'left');
    } else {
      // two lines, split at the space nearest the middle
      let best = -1;
      for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - t.length / 2) < Math.abs(best - t.length / 2))) best = i;
      fit(t.slice(0, best), 'bold 27px "Arial Narrow", Arial, sans-serif', room, x + CELL_W / 4 + 6, y + 17, 'left');
      fit(t.slice(best + 1), 'bold 27px "Arial Narrow", Arial, sans-serif', room, x + CELL_W / 4 + 6, y + 47, 'left');
    }
    g.restore();
    this.dirty = true;
  }

  /** Upload the canvas if a cell changed (call once a frame). */
  flush() {
    if (this.dirty && this.texture) {
      this.texture.needsUpdate = true;
      this.dirty = false;
    }
  }

  dispose() {
    if (this.texture) this.texture.dispose();
  }
}

/* --------------------------------------------------------------------------------------------- GLSL */

const COMMON_VERTEX = /* glsl */ `
uniform highp sampler2D uTPos;
uniform highp sampler2D uTNrm;
uniform int uTWidth;
uniform int uTRows;
attribute vec4 aI0;
attribute vec4 aI1;
attribute vec4 aI2;
attribute vec4 aI3;
vec3 ttRotX(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x, c * v.y + s * v.z, -s * v.y + c * v.z); }
vec3 ttRotY(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
`;

/** Section vertex fetch: doors, wheels. Outputs the local position, normal, material and wheel coordinates. */
const SECTION_FETCH = /* glsl */ `
uniform highp sampler2D uTParam;
void ttFetch(out vec3 p, out vec3 n, out float mat, out vec2 wq) {
  int type = int(aI0.x + 0.5);
  int vid = gl_VertexID;
  ivec2 tc = ivec2(vid % uTWidth, type * uTRows + vid / uTWidth);
  vec4 A = texelFetch(uTPos, tc, 0);
  vec4 N = texelFetch(uTNrm, tc, 0);
  p = A.xyz;
  n = N.xyz;
  mat = A.w;
  wq = vec2(0.0);
  if (mat < -0.5) { p = vec3(0.0); n = vec3(0.0, 1.0, 0.0); return; }
  float aux = N.w;
  if (abs(mat - 7.0) < 0.5) {
    // door leaf: out of the plane first, then along the side
    float open = aI1.w;
    p.x += 0.075 * smoothstep(0.0, 0.25, open);
    p.z += aux * smoothstep(0.15, 1.0, open);
  } else if (abs(mat - 5.0) < 0.5 || abs(mat - 6.0) < 0.5) {
    float rw = texelFetch(uTParam, ivec2(10, type), 0).x;
    vec3 c = vec3(0.0, rw, aux);
    vec3 q = p - c;
    wq = q.yz;
    q = ttRotX(q, aI3.z);
    n = ttRotX(n, aI3.z);
    p = c + q;
  }
}
`;

/** Part vertex fetch: bellows bend, bogie wheels, limbs. */
const PART_FETCH = /* glsl */ `
void ttFetch(out vec3 p, out vec3 n, out float mat, out vec2 wq) {
  int type = int(aI0.x + 0.5);
  int vid = gl_VertexID;
  ivec2 tc = ivec2(vid % uTWidth, type * uTRows + vid / uTWidth);
  vec4 A = texelFetch(uTPos, tc, 0);
  vec4 N = texelFetch(uTNrm, tc, 0);
  p = A.xyz;
  n = N.xyz;
  mat = A.w;
  wq = vec2(0.0);
  if (mat < -0.5) { p = vec3(0.0); n = vec3(0.0, 1.0, 0.0); return; }
  float aux = N.w;
  if (type <= ${PART.BELLOWS_LOW}) {
    // the half towards the front turns with the front section, the other half with the rear one
    float k = clamp(-p.z / 0.5, -1.0, 1.0);
    float phi = 0.5 * aI3.w * k;
    p = ttRotY(p, phi);
    n = ttRotY(n, phi);
  } else if (type == ${PART.BOGIE} && abs(mat - ${MAT.STEEL}.0) < 0.5) {
    vec3 c = vec3(0.0, 0.33, aux);
    vec3 q = p - c;
    wq = q.yz;
    q = ttRotX(q, aI3.z);
    n = ttRotX(n, aI3.z);
    p = c + q;
  } else if (type == ${PART.FIGURE} && abs(aux) > 0.5) {
    // limbs swing about the hip (legs) or the shoulder (arms), opposite pairs in opposite phase
    float leg = abs(aux) < 1.5 ? 1.0 : 0.0;
    float side = sign(aux);
    float a = sin(aI1.w) * aI3.w * (leg > 0.5 ? 0.45 : -0.35) * side;
    vec3 c = vec3(0.0, leg > 0.5 ? 0.88 : 1.42, 0.0);
    vec3 q = ttRotX(p - c, a);
    n = ttRotX(n, a);
    p = c + q;
  }
}
`;

const VARYINGS = /* glsl */ `
varying vec3 vTLocal;
varying vec3 vTNrmL;
varying vec3 vTCam;
varying vec3 vTAux;
flat varying vec4 vI0;
flat varying vec4 vI1;
flat varying vec4 vI2;
flat varying vec4 vI3;
`;

const VERTEX_MAIN = `vec3 ttP; vec3 objectNormal; float ttMat; vec2 ttW; ttFetch(ttP, objectNormal, ttMat, ttW);
vTLocal = ttP; vTNrmL = objectNormal; vTAux = vec3(ttW, ttMat);
vTCam = (cameraPosition - instanceMatrix[3].xyz) * mat3(instanceMatrix);
vI0 = aI0; vI1 = aI1; vI2 = aI2; vI3 = aI3;`;

const FRAGMENT_COMMON = /* glsl */ `
uniform float uTime;
uniform float uNight;
uniform float uWetness;
uniform vec3 uAmbientSky;
uniform float uAmbientIntensity;
uniform vec3 uSkyHorizon;
uniform float uTPix;
vec3 ttAlbedo;
float ttRough;
float ttMetal;
vec3 ttEmit;
float ttBit(float bits, float b) { return mod(floor(bits / b + 0.001), 2.0); }
float ttHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 ttLin(vec3 s) { return s * s; }
// a palette of winter and summer clothes, linear
vec3 ttCloth(float h) {
  float k = floor(h * 8.0);
  if (k < 1.0) return vec3(0.012, 0.012, 0.014);
  if (k < 2.0) return vec3(0.02, 0.025, 0.05);
  if (k < 3.0) return vec3(0.05, 0.05, 0.05);
  if (k < 4.0) return vec3(0.06, 0.035, 0.02);
  if (k < 5.0) return vec3(0.03, 0.04, 0.025);
  if (k < 6.0) return vec3(0.18, 0.15, 0.12);
  if (k < 7.0) return vec3(0.25, 0.02, 0.03);
  return vec3(0.1, 0.13, 0.2);
}
vec3 ttSkin(float h) { return mix(vec3(0.42, 0.25, 0.17), vec3(0.62, 0.42, 0.32), h); }
// a glyph of seven strokes in a cell q in [0,1]^2 (x right, y up); m: bits a b c d e f g
float ttSeg(vec2 q, int m) {
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  float w = 0.17;
  bool hx = q.x > w * 0.4 && q.x < 1.0 - w * 0.4;
  bool up = q.y > 0.5;
  float on = 0.0;
  if ((m & 1) != 0 && hx && q.y > 1.0 - w) on = 1.0;
  if ((m & 2) != 0 && up && q.x > 1.0 - w * 1.2) on = 1.0;
  if ((m & 4) != 0 && !up && q.x > 1.0 - w * 1.2) on = 1.0;
  if ((m & 8) != 0 && hx && q.y < w) on = 1.0;
  if ((m & 16) != 0 && !up && q.x < w * 1.2) on = 1.0;
  if ((m & 32) != 0 && up && q.x < w * 1.2) on = 1.0;
  if ((m & 64) != 0 && hx && abs(q.y - 0.5) < w * 0.5) on = 1.0;
  return on;
}
const int TT_DIGITS[10] = int[10](0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F);
// the plate letters that look Latin: А В Е Н О Р С Х (seven-stroke approximations)
const int TT_LETTERS[8] = int[8](0x77, 0x7F, 0x79, 0x76, 0x3F, 0x73, 0x39, 0x76);
float ttDigit(vec2 q, float h) { return ttSeg(q, TT_DIGITS[int(floor(fract(h) * 9.99))]); }
float ttLetter(vec2 q, float h) { return ttSeg(q, TT_LETTERS[int(floor(fract(h) * 7.99))]); }
/* A Russian public-transport plate (life.md 3.6: yellow, "АВ 123 78"), uv in [0,1]^2 across the plate.
   Returns 0 for the field, 1 for black print. */
uniform vec3 uTPlate; // first digit of the region, the other first digit, the second digit (the city's)
float ttPlate(vec2 uv, float seed) {
  if (uv.x < 0.012 || uv.x > 0.988 || uv.y < 0.05 || uv.y > 0.95) return 1.0; // frame
  if (abs(uv.x - 0.76) < 0.006) return 1.0; // the region divider
  float ch = 0.0;
  vec2 cell = vec2(0.085, 0.6);
  float y0 = 0.2;
  // two letters, then three digits
  for (int k = 0; k < 5; k++) {
    float x0 = 0.05 + float(k) * 0.098 + (k > 1 ? 0.03 : 0.0);
    vec2 q = (uv - vec2(x0, y0)) / cell;
    float h = fract(seed * (3.1 + float(k) * 1.7));
    ch = max(ch, k < 2 ? ttLetter(q, h) : ttDigit(q, h));
  }
  // region (78 or 98 in Petersburg) in the upper part of the box, the flag strip below
  vec2 cr = vec2(0.075, 0.42);
  float reg = fract(seed * 5.3) < 0.7 ? uTPlate.x : uTPlate.y;
  ch = max(ch, ttSeg((uv - vec2(0.795, 0.44)) / cr, TT_DIGITS[int(reg + 0.5)]));
  ch = max(ch, ttSeg((uv - vec2(0.885, 0.44)) / cr, TT_DIGITS[int(uTPlate.z + 0.5)]));
  if (uv.y > 0.14 && uv.y < 0.3 && uv.x > 0.79 && uv.x < 0.97) ch = max(ch, step(uv.x, 0.9) * 0.6);
  return ch;
}
// a round lamp: chrome bowl, a lens in the middle; returns 0 outside, 1 bowl, 2 lens
float ttLampDisc(vec2 q, float r) {
  float d = length(q);
  return d > r ? 0.0 : d > r * 0.45 ? 1.0 : 2.0;
}
`;

const SECTION_FRAGMENT = /* glsl */ `
uniform highp sampler2D uTParam;
uniform sampler2D uTAtlas;
uniform float uTHasAtlas;
uniform float uTSlogan; // cell of the atlas with the words on the side of an electric bus, -1 none
#ifdef TT_DEPTH
uniform mat4 projectionMatrix;
#endif
int ttType;
float ttBack = 0.02;
${PLACE_GLSL}
vec4 ttPar(int k) { return texelFetch(uTParam, ivec2(k, ttType), 0); }

// LED dot-matrix board: uv 0..1 inside the cell (v down); grid = dots across the part of the cell shown
float ttLed(vec2 uv, float cell, vec2 span, vec2 grid, float pitch, float dist) {
  if (cell < -0.5 || uTHasAtlas < 0.5) return 0.0;
  vec2 g = uv * grid;
  vec2 c = (floor(g) + 0.5) / grid;
  vec2 cu = span.x + c * vec2(span.y - span.x, 1.0);
  float col = mod(cell, ${ATLAS_COLS}.0);
  float row = floor(cell / ${ATLAS_COLS}.0);
  vec2 a = vec2((col + cu.x) / ${ATLAS_COLS}.0, 1.0 - (row + cu.y) / ${ATLAS_ROWS}.0);
  float m = step(0.42, texture2D(uTAtlas, a).r);
  float dotm = smoothstep(0.5, 0.3, length(fract(g) - 0.5));
  float far = clamp(dist * uTPix / pitch - 0.4, 0.0, 1.0);
  return m * mix(dotm, 0.62, far);
}

// words printed on the paint: the text part of an atlas cell (the right three quarters), uv 0..1 (v down)
float ttPrint(vec2 uv, float cell) {
  float col = mod(cell, ${ATLAS_COLS}.0);
  float row = floor(cell / ${ATLAS_COLS}.0);
  return uTHasAtlas < 0.5 ? 0.0 : smoothstep(0.3, 0.65, texture2D(uTAtlas, vec2((col + 0.25 + 0.75 * uv.x) / ${ATLAS_COLS}.0, 1.0 - (row + uv.y) / ${ATLAS_ROWS}.0)).r);
}

vec3 ttLedColour(float bits) {
  return ttBit(bits, 32.0) > 0.5 ? vec3(0.9, 0.93, 1.0) : vec3(1.0, 0.43, 0.0);
}

// a person seen in a vertical plane; q = (z, y). Returns colour and coverage.
vec4 ttPerson(vec2 q, float zc, float base, float h, float seated, float hs) {
  float head = length(q - vec2(zc, base + h - 0.115)) - 0.1;
  float top = base + h - 0.22;
  float bot = seated > 0.5 ? base + 0.4 : base + 0.8;
  vec2 d = abs(q - vec2(zc, 0.5 * (top + bot))) - vec2(0.17, 0.5 * (top - bot));
  float torso = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.05;
  float legs = 1.0;
  if (seated < 0.5) {
    vec2 dl = abs(vec2(abs(q.x - zc) - 0.085, q.y - (base + 0.41))) - vec2(0.06, 0.41);
    legs = max(dl.x, dl.y);
  }
  if (head < 0.0) {
    float hat = step(0.62, fract(hs * 7.3)) * step(base + h - 0.1, q.y);
    return vec4(mix(ttSkin(fract(hs * 3.1)), ttCloth(fract(hs * 11.0)) * 0.6, hat), 1.0);
  }
  if (torso < 0.0) {
    vec3 c = ttCloth(hs);
    // a scarf or collar
    if (q.y > top - 0.07) c = mix(c, ttCloth(fract(hs * 5.7)), 0.7);
    return vec4(c * (0.75 + 0.25 * smoothstep(-0.12, 0.0, -abs(q.x - zc))), 1.0);
  }
  if (legs < 0.0) return vec4(vec3(0.015, 0.016, 0.02) + ttCloth(fract(hs * 2.3)) * 0.3, 1.0);
  return vec4(0.0);
}

/* The interior seen along the ray P + t D (section coordinates). Returns the colour of what is hit; lamp is
   set to 1 where the hit is a ceiling light, outside to 1 where it is a window on the far side. */
vec3 ttInterior(vec3 P, vec3 D, out float lamp, out float outside, out float hit) {
  vec4 T0 = ttPar(0);
  vec4 T1 = ttPar(1);
  vec4 T6 = ttPar(6);
  vec4 T7 = ttPar(7);
  vec4 T9 = ttPar(9);
  vec4 T2 = ttPar(2);
  float T5w = ttPar(5).w;
  vec4 T11 = ttPar(11);
  float hw = T0.y - 0.08;
  float fl = T0.w;
  float ceilY = T0.z - 0.32;
  float zA = T2.x > 0.5 ? -0.5 * T0.x + 0.25 : -0.5 * T0.x + 0.05;
  float zB = 0.5 * T0.x - 0.12;
  lamp = 0.0;
  outside = 0.0;
  vec3 Ds = vec3(abs(D.x) < 1e-4 ? 1e-4 : D.x, abs(D.y) < 1e-4 ? 1e-4 : D.y, abs(D.z) < 1e-4 ? 1e-4 : D.z);
  vec3 bmin = vec3(-hw, fl, zA);
  vec3 bmax = vec3(hw, ceilY, zB);
  vec3 tf = (mix(bmin, bmax, step(0.0, Ds)) - P) / Ds;
  float t = max(0.0, min(tf.x, min(tf.y, tf.z)));
  vec3 H = P + D * t;
  hit = t;
  float real = vI3.w; // within this distance of the eye the people are figures (crew.js)
  float seed = vI0.z;
  float load = vI0.w;
  float pillar = T1.z;
  float phase = T9.x;
  float cabEnd = T9.y;

  // vertical layers: seats by the windows, standing people in the aisle; nearest first
  for (int i = 0; i < 4; i++) {
    int j = D.x < 0.0 ? i : 3 - i;
    float lx = j == 0 ? hw - 0.42 : j == 1 ? 0.22 : j == 2 ? -0.22 : -hw + 0.42;
    float tl = (lx - P.x) / Ds.x;
    if (tl <= 0.0 || tl >= t) continue;
    vec3 Q = P + D * tl;
    hit = tl;
    if (Q.y < fl || Q.y > ceilY || Q.z < zA || Q.z > zB) continue;
    bool seatRow = j == 0 || j == 3;
    // handrails: vertical yellow poles at the seat rows' aisle edge, a horizontal rail under the ceiling
    if (!seatRow) {
      float pz = fract((Q.z - phase) / (2.0 * pillar));
      if (abs(pz - 0.5) * 2.0 * pillar < 0.022) return vec3(0.55, 0.38, 0.02);
      if (abs(Q.y - (ceilY - 0.22)) < 0.016) return vec3(0.4);
    }
    // the cells of the seats and of who stands: crew.js placesOf counts them the same way
    float cell = seatRow ? ${SEAT_PITCH} : ${STAND_PITCH};
    float ci = floor((Q.z - cabEnd) / cell);
    float zc = cabEnd + (ci + 0.5) * cell;
    bool atDoor = false;
    for (int k = 0; k < 4; k++) {
      vec2 dr = k == 0 ? T6.xy : k == 1 ? T6.zw : k == 2 ? T7.xy : T7.zw;
      float pad = seatRow ? 0.39 : 0.25;
      if (dr.x < 90.0 && zc > dr.x - pad && zc < dr.y + pad) atDoor = true;
    }
    if (seatRow && !(j == 0 && atDoor) && Q.z > cabEnd && zc < zB - 0.3) {
      // seats at a pitch of 0.78; a passenger on most of them as the load grows
      float h = ttPlace(ci, j, seed);
      vec4 da = abs(T11 - zc);
      float up = min(min(da.x, da.y), min(da.z, da.w)) < 0.7 ? 0.42 : 0.0; // (the podium over a wheel)
      vec2 q = vec2(Q.z, Q.y - up);
      if (up > 0.0 && q.y < fl) return vec3(0.12, 0.12, 0.13);
      if (h < min(1.0, 0.25 + load * 1.2) && distance(vec3(lx, fl + up + 1.0, zc + 0.06), vTCam) >= real) {
        vec4 p = ttPerson(q, zc + 0.06, fl, 1.18 + 0.12 * fract(h * 13.0), 1.0, h);
        if (p.a > 0.5) return p.rgb;
      }
      // the seat, a moulded shell: the back leans back with a rounded top (fabric in front, grey plastic
      // behind), a crowned cushion on a plastic pan
      float sy = q.y - (fl + 0.42);
      float sv = clamp(sy / 0.6, 0.0, 1.0);
      float bz = zc + 0.2 + 0.11 * sv * sv - 0.012 * sin(sv * 3.1416);
      float bd = q.x - bz;
      float topY = 0.6 - 0.04 * (bd / 0.035) * (bd / 0.035);
      if (abs(bd) < 0.035 && sy > 0.0 && sy < topY) return bd < 0.0 && sy > 0.06 && sy < 0.52 ? vec3(0.025, 0.035, 0.07) : vec3(0.1, 0.105, 0.11);
      float cu = (q.x - zc) / 0.23;
      if (abs(cu) < 1.0) {
        float cy = q.y - (fl + 0.44);
        if (cy > -0.02 && cy < 0.045 + 0.02 * (1.0 - cu * cu)) return vec3(0.025, 0.035, 0.07);
        if (cy > -0.05 && cy <= -0.02) return vec3(0.1, 0.105, 0.11);
      }
    } else if ((!seatRow || (j == 0 && atDoor)) && Q.z > cabEnd) {
      // standing people, closer together by the doors
      ci = floor((Q.z - cabEnd) / ${STAND_PITCH});
      zc = cabEnd + (ci + 0.5) * ${STAND_PITCH};
      atDoor = false;
      for (int k = 0; k < 4; k++) {
        vec2 dr = k == 0 ? T6.xy : k == 1 ? T6.zw : k == 2 ? T7.xy : T7.zw;
        if (dr.x < 90.0 && zc > dr.x - 0.25 && zc < dr.y + 0.25) atDoor = true;
      }
      float h = ttPlace(ci, j + 8, seed);
      float pStand = clamp((load - 0.3) * 1.3, 0.0, 1.0) + (atDoor ? 0.2 * load : 0.0);
      float lp = j == 0 ? lx : j == 1 ? 0.24 : -0.24;
      if (h < pStand && zc < zB - 0.3 && (j > 0 || atDoor) && distance(vec3(lp, fl + 1.0, zc), vTCam) >= real) {
        vec4 p = ttPerson(Q.zy, zc, fl, 1.58 + 0.28 * fract(h * 29.0), 0.0, fract(h * 7.7));
        if (p.a > 0.5) return p.rgb;
      }
    }
  }
  hit = t;
  // the driver (left-hand drive): seated in the cab
  if (T2.x > 0.5) {
    // the desk under the windscreen and, on a bus, the wheel over it
    float front = -0.5 * T0.x;
    float dx = -hw + 0.55;
    float td = (fl + 0.84 - P.y) / Ds.y;
    vec3 K = P + D * td;
    if (td > 0.0 && td < t && K.x > -hw && K.x < 0.35 && K.z > zA && K.z < front + 0.55) {
      hit = td;
      return abs(K.x - dx) < 0.22 && K.z > front + 0.33 && fract(K.x * 14.0) < 0.5 ? vec3(0.09) : vec3(0.03, 0.031, 0.034);
    }
    if (T5w < 1.5) {
      vec3 wn = vec3(0.0, 0.83, 0.558); // (tilted towards the driver)
      vec3 wc = vec3(dx, fl + 0.98, front + 0.66);
      float dn = dot(Ds, wn);
      float tw = dot(wc - P, wn) / (abs(dn) < 1e-3 ? 1e-3 : dn);
      vec3 W = P + D * tw - wc;
      float wr = length(W);
      if (tw > 0.0 && tw < t && (abs(wr - 0.205) < 0.017 || wr < 0.05 || (wr < 0.2 && min(abs(W.x), abs(W.x * 0.5 + W.z * 0.9)) < 0.012))) {
        hit = tw;
        return vec3(0.022);
      }
    }
    float tl = (dx - P.x) / Ds.x;
    if (tl > 0.0 && tl < t && distance(vec3(dx, fl + 1.0, front + 1.05), vTCam) >= real) {
      vec3 Q = P + D * tl;
      hit = tl;
      vec4 p = ttPerson(Q.zy, -0.5 * T0.x + 1.05, fl + 0.1, 1.2, 1.0, fract(seed * 19.0));
      if (p.a > 0.5) return p.rgb;
    }
    hit = t;
  }

  // the box
  if (t == tf.y) {
    if (D.y < 0.0) {
      // floor: grey anti-slip linoleum, a lighter aisle strip
      float aisle = step(abs(H.x), 0.45);
      return mix(vec3(0.05, 0.05, 0.048), vec3(0.09, 0.085, 0.075), aisle);
    }
    // ceiling panels and two light strips
    float strip = step(abs(abs(H.x) - 0.55), 0.07);
    lamp = strip;
    return mix(vec3(0.42, 0.42, 0.4), vec3(0.9, 0.88, 0.8), strip);
  }
  if (t == tf.x) {
    // the far side: windows between the pillars, panels below
    float pz = fract((H.z - phase) / pillar);
    bool pil = abs(pz - 0.5) * pillar > 0.5 * pillar - 0.07;
    if (H.y > T1.x && H.y < T1.y && !pil) {
      outside = 1.0;
      return vec3(0.0);
    }
    if (H.y < T1.x) return vec3(0.12, 0.12, 0.13);
    return vec3(0.3, 0.3, 0.29);
  }
  // end walls: the cab partition at the front, the rear window or the joint at the rear
  if (H.y > T1.x + 0.1 && H.y < T1.y && abs(H.x) < hw - 0.3) {
    outside = 1.0;
    return vec3(0.0);
  }
  return vec3(0.16, 0.16, 0.17);
}

// light falling on the interior: daylight through the windows and the ceiling lamps
vec3 ttInteriorLight(float bits) {
  vec3 day = uAmbientSky * uAmbientIntensity * 0.16;
  return day + ttBit(bits, 16.0) * vec3(1.0, 0.92, 0.78) * 0.55;
}

void ttGlass(vec3 P, float bits, float tint) {
#ifdef TT_FAR
  ttAlbedo = vec3(0.01);
  ttRough = 0.08;
  ttMetal = 0.3;
  ttEmit += (ttInteriorLight(bits) * 0.25 + ttBit(bits, 16.0) * vec3(0.12, 0.11, 0.09)) * tint;
  return;
#endif
  vec3 D = normalize(P - vTCam);
  float lamp;
  float outside;
  float hit;
  vec3 c = ttInterior(P + D * 0.02, D, lamp, outside, hit);
#ifdef TT_DEPTH
  // the depth of what the window shows, so that the people behind it (crew.js) stand among it
  {
    float dc = max(length(P - vTCam), 1e-3);
    float a = projectionMatrix[2][2];
    gl_FragDepth = clamp(0.5 - 0.5 * a + 0.5 * (gl_FragCoord.z * 2.0 - 1.0 + a) * dc / (dc + ttBack + max(hit, 0.0)), 0.0, 1.0);
  }
#endif
  vec3 light = ttInteriorLight(bits);
  vec3 outC = mix(vec3(0.004, 0.005, 0.008), uSkyHorizon * 0.45, 1.0 - uNight * 0.97);
  vec3 seen = outside > 0.5 ? outC : c * light + lamp * ttBit(bits, 16.0) * vec3(1.0, 0.95, 0.85) * 1.6;
  ttAlbedo = vec3(0.01);
  ttRough = 0.05;
  ttMetal = 0.35;
  ttEmit += seen * tint;
}

void ttSurface() {
  vec3 P = vTLocal;
  vec3 N = normalize(vTNrmL);
  float mat = floor(vTAux.z + 0.5);
  ttType = int(vI0.x + 0.5);
  float livery = floor(vI0.y + 0.5);
  float seed = vI0.z;
  vec3 c1 = vI1.rgb;
  vec3 c2 = vI2.rgb;
  float bits = vI2.a;
  float cell = vI3.x;
  vec4 T0 = ttPar(0);
  vec4 T1 = ttPar(1);
  vec4 T2 = ttPar(2);
  vec4 T3 = ttPar(3);
  vec4 T4 = ttPar(4);
  vec4 T5 = ttPar(5);
  vec4 T8 = ttPar(8);
  vec4 T9 = ttPar(9);
  vec4 T10 = ttPar(10);
  float L2 = 0.5 * T0.x;
  float hw = T0.y;
  float H = T0.z;
  float fl = T0.w;
  float winB = T1.x;
  float winT = T1.y;
  float mode = T5.w;
  float ax = abs(P.x);
  float dist = length(P - vTCam);
  bool cab = T2.x > 0.5;
  bool rearEnd = T2.y > 0.5;
  bool side = abs(N.x) > 0.6;
  bool front = cab && N.z < -0.4 && P.z < -L2 + T2.z + T2.w + 0.4;
  bool rear = rearEnd && N.z > 0.4 && P.z > L2 - T5.y - 0.4;
  float lowBeam = ttBit(bits, 1.0);
  float brake = ttBit(bits, 2.0);
  float blink = step(0.5, fract(uTime * 1.5 + seed * 7.0));
  bool depot = ttBit(bits, 64.0) > 0.5;
  ttEmit = vec3(0.0);
  ttAlbedo = vec3(0.05);
  ttRough = 0.6;
  ttMetal = 0.0;

  if (mat < 0.5 || abs(mat - ${MAT.DOOR}.0) < 0.5 || abs(mat - ${MAT.ROOFBOX}.0) < 0.5) {
    // ---- paint and liveries
    vec3 col = c1;
    bool upper = P.y > winB - 0.04;
    bool roof = P.y > H - T8.w * 0.55 || N.y > 0.8;
    if (livery < 1.5) {
      // bus, electric bus: one colour, the roof sometimes white, black skirt and bumpers
      if (roof) col = c2;
      if (P.y < T5.z + 0.12 || ((front || rear) && P.y < T5.z + 0.3)) col = vec3(0.02);
    } else if (livery < 2.5) {
      if (roof) col = c2;
      if (P.y < T5.z + 0.1) col = vec3(0.03);
    } else if (livery < 3.5) {
      if (upper) col = c2;
      if (P.y < T5.z + 0.1) col = vec3(0.03);
    } else if (livery < 4.5) {
      // modern tram: white, red front mask, red skirt
      if (P.y < fl + 0.02) col = c2;
      if (front && P.y < T3.z + 0.12) col = c2;
      if (rear && P.y < winB) col = c2;
    } else if (livery < 5.5) {
      if (!upper) col = c1; else col = c2;
      if (P.y < T5.z + 0.08) col = vec3(0.04);
    } else if (livery < 6.5) {
      if (P.y < fl + 0.25 || abs(P.y - (winB - 0.12)) < 0.06) col = c2;
    } else if (livery > 9.5) {
      // white, blue below the windows on the sides and the rear and along the foot of the front
      if (P.y < (front ? fl + 0.12 : winB - 0.06)) col = c2;
      if (P.y < T5.z + 0.08) col = vec3(0.03);
    } else if (livery > 7.5) {
      // one blue; a white ribbon and a thin line wave along the edge of the roof; the top of the tail is black
      if (P.y < T5.z + 0.07) col = vec3(0.02);
      if (rear && P.y > winT) col = vec3(0.02);
      float z0 = rearEnd ? L2 - 3.6 : 99.0;
      bool words = livery > 8.5 && uTSlogan > -0.5 && side && P.z > z0 && P.z < z0 + 2.76;
      if (words) {
        vec2 uv = vec2((P.z - z0) / 2.76, (winT + 0.49 - P.y) / 0.46);
        if (P.x > 0.0) uv.x = 1.0 - uv.x;
        if (uv.y > 0.0 && uv.y < 1.0) col = mix(col, c2, ttPrint(uv, uTSlogan));
      } else if (side) {
        float e = P.y - (0.5 * (winT + H) + 0.05);
        float ph = P.z * 1.7 + seed * 6.0;
        if (abs(e - 0.07 * sin(ph)) < 0.045 || abs(e - 0.07 * sin(ph + 1.9)) < 0.014) col = c2;
      }
    } else {
      // retro: green below the windows, beige above; a chrome line sweeping down at the front
      col = upper ? c2 : c1;
      float zl = -L2 + 1.6;
      float yl = winB - 0.07 - (front ? 0.32 * (1.0 - ax / hw) : 0.28 * smoothstep(zl, -L2, P.z) * (cab ? 1.0 : 0.0));
      if (abs(P.y - yl) < 0.022 && (side || front)) { col = vec3(0.75); ttMetal = 1.0; }
    }
    if (abs(mat - ${MAT.DOOR}.0) < 0.5) {
      // door leaves: red on modern trams; glass in a frame above the lower panel
      if (livery > 3.5 && livery < 4.5 || livery > 9.5) col = c2;
      float gy0 = fl + 0.78;
      float gy1 = T1.w - 0.12;
      float zf = fract(P.z * 4.0);
      if (P.y > gy0 && P.y < gy1 && side) {
        ttGlass(P, bits, 0.55);
        return;
      }
      if (side && abs(P.y - gy0) < 0.03) col = vec3(0.02);
    }
    if (abs(mat - ${MAT.ROOFBOX}.0) < 0.5) col = mode > 1.5 ? vec3(0.25) : livery > 7.5 ? c1 : c2;
    ttAlbedo = col;
    ttRough = 0.28;
    // old trams: worn paint, rust under the sills
    if (livery > 4.5 && livery < 6.5) {
      float n = ttHash(floor(P.zy * vec2(9.0, 14.0)) + seed);
      float sill = smoothstep(0.1, 0.0, abs(P.y - (winB - 0.1)));
      ttAlbedo = mix(ttAlbedo, vec3(0.08, 0.035, 0.015), sill * step(0.7, n) * 0.8);
      ttRough = 0.5;
    }

    // ---- the window band
    if (side && mat < 0.5 && P.y > winB && P.y < winT) {
      float z0 = cab ? -L2 + T2.z * 0.6 : -L2 + 0.12;
      float z1 = rearEnd ? L2 - T5.y - 0.05 : L2 - 0.12;
      if (P.z > z0 && P.z < z1) {
        float pz = fract((P.z - T9.x) / T1.z);
        float pw = 0.06 / T1.z;
        bool pil = pz < pw || pz > 1.0 - pw;
        bool frame = P.y < winB + 0.035 || P.y > winT - 0.035;
        if (pil || frame) {
          ttAlbedo = mode > 1.5 ? vec3(0.02) : vec3(0.008);
          ttRough = 0.3;
        } else {
          // side route boards: number and destination behind the first door, number by the rear one
          bool board = false;
          if (P.x > 0.0 && P.y > winT - 0.25 && !depot) {
            float bz = T8.x;
            if (P.z > bz && P.z < bz + 0.92) {
              vec2 uv = vec2((bz + 0.92 - P.z) / 0.92, (winT - 0.035 - P.y) / 0.2);
              if (uv.y < 1.0) {
                float m = ttLed(vec2(uv.x, uv.y), cell, vec2(0.0, 1.0), vec2(160.0, 26.0), 0.0058, dist);
                ttAlbedo = vec3(0.004);
                ttRough = 0.2;
                ttEmit = ttLedColour(bits) * m * 2.6;
                board = true;
              }
            }
          }
          if (!board) {
            ttGlass(P, bits, mode > 1.5 ? 0.5 : 0.42);
            return;
          }
        }
      }
    }

    // ---- the front: windscreen, board, lamps, route lamps
    if (front && mat < 0.5) {
      float ws = T3.x;
      // the black rubber and the bonded edge round the windscreen
      if (P.y > ws - 0.045 && P.y < H - 0.085 && ax < hw - 0.025 && !(P.y > ws && P.y < H - 0.12 && ax < hw - 0.06)) {
        ttAlbedo = vec3(0.012);
        ttRough = 0.4;
      }
      if (P.y > ws && P.y < H - 0.12 && ax < hw - 0.06) {
        // the LED board behind the top of the windscreen
        if (P.y > T3.y && P.y < T3.z && ax < T3.w) {
          vec2 uv = vec2((T3.w - P.x) / (2.0 * T3.w), (T3.z - P.y) / (T3.z - T3.y));
          float m = depot ? 0.0 : ttLed(uv, cell, vec2(0.0, 1.0), vec2(256.0, 32.0), 2.0 * T3.w / 256.0, dist);
          ttAlbedo = vec3(0.004);
          ttRough = 0.2;
          ttEmit = ttLedColour(bits) * m * 2.8;
          return;
        }
        // buses and trolleybuses: a number-only LED box behind the lower corner of the windscreen on the door
        // side, as the stop sees the bus come in
        if (mode < 1.5 && !depot && P.x > hw - 0.5 && P.x < hw - 0.14 && P.y > ws + 0.07 && P.y < ws + 0.29) {
          vec2 uv = vec2((hw - 0.14 - P.x) / 0.36, (ws + 0.29 - P.y) / 0.22);
          float m = ttLed(uv, cell, vec2(0.0, 0.25), vec2(48.0, 32.0), 0.0075, dist);
          bool rim = uv.x < 0.04 || uv.x > 0.96 || uv.y < 0.06 || uv.y > 0.94;
          ttAlbedo = rim ? vec3(0.03) : vec3(0.004);
          ttRough = 0.2;
          ttEmit = rim ? vec3(0.0) : ttLedColour(bits) * m * 2.6;
          return;
        }
        if (P.y < T3.y - 0.03) {
          ttGlass(P, bits, 0.7);
          // two wipers parked along the bottom of the glass: the blade, and the arm a little above it
          float wy = P.y - ws;
          bool span = (P.x > -hw + 0.2 && P.x < -0.07) || (P.x > 0.07 && P.x < hw - 0.28);
          if (span && ((wy > 0.018 && wy < 0.032) || (wy > 0.036 && wy < 0.044))) { ttAlbedo = vec3(0.01); ttRough = 0.6; ttMetal = 0.0; ttEmit *= 0.0; }
          return;
        }
        if (P.y > T3.y - 0.03 && P.y < T3.z + 0.03) { ttAlbedo = vec3(0.01); ttRough = 0.4; }
      }
      // tram route lamps at the top corners of the front
      float rl = vI3.y;
      if (mode > 1.5 && rl > 0.5) {
        float yc = 0.5 * (T3.y + T3.z);
        float xc = T3.w + 0.14;
        float d = length(vec2(ax - xc, P.y - yc));
        if (d < 0.065) {
          float k = rl - 1.0;
          float idx = P.x < 0.0 ? mod(k, 5.0) : floor(k / 5.0);
          vec3 pc = idx < 0.5 ? vec3(1.0) : idx < 1.5 ? vec3(0.03, 0.15, 1.0) : idx < 2.5 ? vec3(1.0, 0.03, 0.03) : idx < 3.5 ? vec3(0.02, 0.6, 0.1) : vec3(1.0, 0.38, 0.02);
          ttAlbedo = pc * 0.3;
          ttRough = 0.1;
          ttEmit = pc * (d < 0.05 ? 3.5 : 0.5);
          return;
        }
      }
      // headlamps (round on the retro cars) with the indicators at the outer end; on buses and trolleybuses a
      // cluster that sweeps up towards the corner and wraps round it, its inner end rounded
      float ly = T4.x;
      float lh = T4.y;
      float lx0 = T4.z;
      float lx1 = T4.w;
      if (mode < 1.5) {
        lh *= 1.3;
        lx0 -= 0.04;
        lx1 = hw + 0.05;
      }
      float lu = clamp((ax - lx0) / (lx1 - lx0), 0.0, 1.0);
      if (mode < 1.5) ly += 0.5 * lh * (lu - 0.45);
      float inL = 0.0;
      if (T5.x > 0.5) inL = step(length(vec2(ax - 0.5 * (T4.z + T4.w), P.y - ly)), lh);
      else {
        inL = step(lx0, ax) * step(ax, lx1) * step(abs(P.y - ly), lh);
        float ue = (0.12 - lu) / 0.12;
        float ve = (P.y - ly) / lh;
        if (mode < 1.5 && ue > 0.0 && ue * ue + ve * ve > 1.0) inL = 0.0;
      }
      if (inL > 0.5) {
        // smoked housing under a clear cover
        ttAlbedo = vec3(0.035);
        ttMetal = 0.4;
        ttRough = 0.06;
        vec3 beam = mode > 1.5 && T10.z > 0.5 ? vec3(1.0, 0.89, 0.69) : vec3(0.93, 0.96, 1.0);
        if (T5.x > 0.5) {
          // round lamp: chrome ring, a ribbed lens with the bulb
          float d = length(vec2(ax - 0.5 * (T4.z + T4.w), P.y - ly)) / lh;
          ttAlbedo = vec3(0.8);
          ttMetal = 1.0;
          ttRough = 0.12;
          if (d < 0.82) {
            float rib = 0.85 + 0.15 * step(0.5, fract(d * 7.0));
            ttAlbedo = vec3(0.55) * rib;
            ttMetal = 0.6;
            ttEmit = beam * (lowBeam * 6.0 + 1.2) * rib * (d < 0.3 ? 1.6 : 1.0);
          }
          return;
        }
        float lw = lx1 - lx0;
        float u = lu;
        float v = (P.y - ly) / lh;
        // the DRL strip along the top edge, always on (life.md 3.7)
        if (v > 0.55 && v < 0.85 && u > 0.06 && u < 0.8) {
          ttAlbedo = vec3(0.6);
          ttEmit = beam * (2.4 + 1.5 * lowBeam);
          return;
        }
        // the indicator at the outer end
        if (u > 0.82) {
          float on = (P.x < 0.0 ? ttBit(bits, 4.0) : ttBit(bits, 8.0)) * blink;
          ttAlbedo = vec3(0.55, 0.32, 0.05);
          ttRough = 0.1;
          ttEmit = vec3(1.0, 0.45, 0.04) * on * 6.0;
          return;
        }
        // two lamps in chrome bowls: the dipped beam inside, the main beam outside
        float rr = min(lh * 0.5, lw * 0.2);
        float yc = ly - lh * 0.12;
        float k1 = ttLampDisc(vec2(ax - (lx0 + lw * 0.24), P.y - yc), rr);
        float k2 = ttLampDisc(vec2(ax - (lx0 + lw * 0.58), P.y - yc), rr);
        if (k1 > 0.5 || k2 > 0.5) {
          ttAlbedo = vec3(0.85);
          ttMetal = 1.0;
          ttRough = 0.1;
          if (k1 > 1.5) { ttAlbedo = vec3(0.5); ttEmit = beam * (lowBeam * 8.0 + 0.3); }
          if (k2 > 1.5) { ttAlbedo = vec3(0.6); ttMetal = 0.2; ttRough = 0.05; }
          if (k1 > 0.5 && k1 < 1.5) ttEmit = beam * lowBeam * 2.5;
          if (k2 > 0.5 && k2 < 1.5) ttEmit = beam * lowBeam * 0.6;
          return;
        }
        // light scattered in the cover when the dipped beam is on
        ttEmit = beam * lowBeam * 0.5;
        return;
      }
      // the yellow plate on buses (life.md 3.6), the fleet number on trolleybuses
      float py = T5.z + 0.2;
      if (mode < 0.5 && abs(P.y - py) < 0.056 && ax < 0.26) {
        vec2 uv = vec2((0.26 - P.x) / 0.52, (P.y - py + 0.056) / 0.112);
        float ink = ttPlate(uv, fract(seed * 11.3));
        ttAlbedo = mix(vec3(0.8, 0.5, 0.0), vec3(0.01), ink);
        ttRough = 0.35;
        ttMetal = 0.0;
        return;
      }
      if (mode > 0.5 && mode < 1.5 && abs(P.y - py) < 0.075 && ax < 0.24) {
        vec2 uv = vec2((0.24 - P.x) / 0.48, (P.y - py + 0.075) / 0.15);
        float ink = uv.x < 0.02 || uv.x > 0.98 || uv.y < 0.04 || uv.y > 0.96 ? 1.0 : 0.0;
        for (int k = 0; k < 4; k++) ink = max(ink, ttDigit((uv - vec2(0.1 + float(k) * 0.215, 0.18)) / vec2(0.17, 0.64), k == 0 ? 0.12 + 0.6 * fract(seed * 1.3) : fract(seed * (2.3 + float(k) * 1.9))));
        ttAlbedo = mix(vec3(0.82), vec3(0.015), ink);
        ttRough = 0.35;
        return;
      }
      // buses and trolleybuses: the front is a moulded mask, not a flat wall: a shadow line where the painted
      // panel overhangs the black bumper and the panel darker at its foot, black sockets round the lamps, a
      // badge, a rubbing strip and a slatted grille in the bumper
      if (mode < 1.5) {
        float yk = T5.z + 0.3;
        if (P.y > yk && P.y < yk + 0.016) ttAlbedo *= 0.22;
        else if (P.y >= yk + 0.016) {
          ttAlbedo *= 0.8 + 0.2 * smoothstep(yk, yk + 0.16, P.y);
          // the mask is moulded round to the sides: darker towards the corners, a soft crease of light across it
          float cu = ax / hw;
          ttAlbedo *= 1.0 - 0.3 * cu * cu * cu;
          float cy = (P.y - mix(yk, T3.x, 0.62)) / 0.045;
          ttAlbedo += vec3(0.05) * exp(-cy * cy) * (1.0 - cu * cu);
        }
        else {
          if (abs(P.y - (T5.z + 0.07)) < 0.018) { ttAlbedo = vec3(0.07); ttRough = 0.5; }
          float gy = T5.z + 0.2;
          if (ax > 0.33 && ax < T4.z - 0.05 && abs(P.y - gy) < 0.07) {
            ttAlbedo = mix(vec3(0.004), vec3(0.032), step(0.5, fract((P.y - gy) / 0.022)));
            ttRough = 0.45;
          }
        }
        float by = 0.5 * (yk + T3.x);
        vec2 bq = vec2(P.x / 0.075, (P.y - by) / 0.03);
        float bd = dot(bq, bq);
        if (bd < 1.0) { ttAlbedo = vec3(bd > 0.6 ? 0.45 : 0.7); ttMetal = 1.0; ttRough = 0.15; }
        if (ax > lx0 - 0.03 && ax < lx1 + 0.03 && abs(P.y - ly) < lh + 0.03) { ttAlbedo = vec3(0.012); ttRough = 0.3; ttMetal = 0.0; }
      }
      // trams: the four-digit fleet number painted under the windscreen
      if (mode > 1.5) {
        float ny = T3.x - 0.2;
        if (abs(P.y - ny) < 0.075 && ax < 0.21) {
          vec2 uv = vec2((0.21 - P.x) / 0.42, (P.y - ny + 0.075) / 0.15);
          float ink = 0.0;
          for (int k = 0; k < 4; k++) ink = max(ink, ttDigit((uv - vec2(0.03 + float(k) * 0.25, 0.0)) / vec2(0.19, 1.0), fract(seed * (2.3 + float(k) * 1.9))));
          if (ink > 0.5) {
            ttAlbedo = (livery > 6.5 && livery < 7.5) || (livery > 4.5 && livery < 5.5) ? vec3(0.85, 0.8, 0.6) : vec3(0.02);
            return;
          }
        }
      }
    }

    // ---- the rear: window, number board, tail lamps
    if (rear && mat < 0.5) {
      if (P.y > winB + 0.12 && P.y < winT && ax < hw - 0.3) {
        // number-only board at the top left (as seen from behind)
        if (P.x < 0.0 && P.x > -hw + 0.3 && P.x < -hw + 0.62 && P.y > winT - 0.24 && !depot) {
          vec2 uv = vec2((P.x + hw - 0.3) / 0.32, (winT - P.y) / 0.24);
          float m = ttLed(uv, cell, vec2(0.0, 0.25), vec2(48.0, 32.0), 0.007, dist);
          ttAlbedo = vec3(0.004);
          ttEmit = ttLedColour(bits) * m * 2.6;
          return;
        }
        ttGlass(P, bits, 0.45);
        return;
      }
      float ty0 = mode > 1.5 ? fl + 0.25 : 0.55;
      float ty1 = mode > 1.5 ? fl + 0.62 : 1.25;
      if (ax > hw - 0.3 && ax < hw - 0.05 && P.y > ty0 && P.y < ty1) {
        ttAlbedo = vec3(0.12, 0.005, 0.005);
        ttRough = 0.1;
        float tail = 0.3 + 0.7 * lowBeam;
        ttEmit = vec3(1.0, 0.03, 0.02) * (tail * 2.0 + brake * 6.0);
        if (P.y > ty1 - 0.14) {
          float on = (P.x < 0.0 ? ttBit(bits, 4.0) : ttBit(bits, 8.0)) * blink;
          ttAlbedo = vec3(0.5, 0.25, 0.03);
          ttEmit = vec3(1.0, 0.45, 0.04) * on * 6.0;
        }
        return;
      }
      // route lamps again on older trams
      float rl = vI3.y;
      if (mode > 1.5 && rl > 0.5 && T10.w > 0.5) {
        float d = length(vec2(ax - (hw - 0.35), P.y - (winT + 0.12)));
        if (d < 0.06) {
          float k = rl - 1.0;
          float idx = P.x > 0.0 ? mod(k, 5.0) : floor(k / 5.0);
          vec3 pc = idx < 0.5 ? vec3(1.0) : idx < 1.5 ? vec3(0.03, 0.15, 1.0) : idx < 2.5 ? vec3(1.0, 0.03, 0.03) : idx < 3.5 ? vec3(0.02, 0.6, 0.1) : vec3(1.0, 0.38, 0.02);
          ttEmit = pc * 3.0;
          ttAlbedo = pc * 0.3;
          return;
        }
      }
    }

    // a wheelchair pictogram by the second door (buses and trolleybuses)
    vec4 T6 = ttPar(6);
    if (side && P.x > 0.0 && mode < 1.5 && T6.z < 90.0 && mat < 0.5) {
      vec2 q = vec2(P.z - (T6.z - 0.2), P.y - (fl + 1.05));
      if (abs(q.x) < 0.08 && abs(q.y) < 0.08) {
        ttAlbedo = vec3(0.02, 0.08, 0.45);
        float ring = abs(length(q - vec2(0.0, -0.015)) - 0.04);
        if (ring < 0.008 || length(q - vec2(0.0, 0.055)) < 0.012) ttAlbedo = vec3(0.85);
      }
    }
    // dirt on the skirt only: the fleets are washed nightly
    float low = smoothstep(T5.z + 0.45, T5.z, P.y);
    ttAlbedo = mix(ttAlbedo, vec3(0.16, 0.14, 0.11), low * 0.35);
    ttRough = mix(ttRough, 0.8, low * 0.5) * (1.0 - 0.4 * uWetness);
  } else if (mat < 1.5) {
    // mirror glass: a silvered surface reflecting the sky
    ttAlbedo = vec3(0.75);
    ttMetal = 1.0;
    ttRough = 0.05;
  } else if (mat < 2.5) {
    ttAlbedo = vec3(0.018);
    ttRough = 0.55;
  } else if (mat < 3.5) {
    ttAlbedo = vec3(0.3, 0.31, 0.32);
    ttMetal = 0.6;
    ttRough = 0.4;
  } else if (mat < 4.5) {
    ttAlbedo = vec3(0.015);
    ttRough = 0.9;
  } else if (mat < 5.5) {
    ttAlbedo = vec3(0.01);
    ttRough = 0.95;
  } else if (mat < 6.5) {
    // steel rim with hub and bolts (the wheel coordinates turn with the wheel)
    float r = length(vTAux.xy);
    float a = atan(vTAux.x, vTAux.y);
    ttAlbedo = vec3(0.32);
    ttMetal = 0.7;
    ttRough = 0.4;
    if (r < 0.1) ttAlbedo = vec3(0.05);
    if (r > 0.12 && r < 0.17 && fract(a * 1.5915) < 0.2) ttAlbedo = vec3(0.02);
  } else if (abs(mat - ${MAT.HOUSING}.0) < 0.5) {
    // mirror housing: black moulded plastic with a satin sheen, so that its rounded shape reads
    ttAlbedo = vec3(0.045, 0.047, 0.05);
    ttRough = 0.24;
    // the parting line of the moulding round the rim of the glass
    if (N.z > 0.2 && N.z < 0.55) ttAlbedo = vec3(0.012);
  } else if (mat < 8.5) {
    // the open door: the interior from the step up (while the leaves are shut their glass is the nearer of the two)
    ttBack = 0.12;
    ttGlass(P, bits, 1.0);
    ttAlbedo = vec3(0.0);
    ttRough = 0.9;
    ttMetal = 0.0;
    return;
  } else {
    ttAlbedo = vec3(0.06);
  }
}
`;

const PART_FRAGMENT = /* glsl */ `
void ttSurface() {
  vec3 P = vTLocal;
  vec3 N = normalize(vTNrmL);
  float mat = floor(vTAux.z + 0.5);
  int type = int(vI0.x + 0.5);
  float seed = vI0.z;
  ttEmit = vec3(0.0);
  ttAlbedo = vec3(0.05);
  ttRough = 0.6;
  ttMetal = 0.0;
  if (abs(mat - ${MAT.BELLOWS}.0) < 0.5) {
    // rubber concertina: dark folds
    float f = abs(fract(P.z * 9.0) - 0.5) * 2.0;
    ttAlbedo = vec3(0.02 + 0.03 * f);
    ttRough = 0.85;
  } else if (abs(mat - ${MAT.FIGURE}.0) < 0.5) {
    ttAlbedo = vI1.rgb;
    if (P.y < 0.86) ttAlbedo = vI2.rgb;
    ttRough = 0.85;
  } else if (abs(mat - ${MAT.SKIN}.0) < 0.5) {
    ttAlbedo = ttSkin(fract(seed * 3.7));
    ttRough = 0.7;
  } else if (abs(mat - ${MAT.TRIM}.0) < 0.5) {
    ttAlbedo = type == ${PART.FIGURE} ? ttCloth(fract(seed * 13.0)) * 0.5 : vec3(0.015);
    ttRough = 0.8;
  } else if (abs(mat - ${MAT.POLE}.0) < 0.5) {
    ttAlbedo = vec3(0.22, 0.23, 0.24);
    ttMetal = 0.5;
    ttRough = 0.45;
  } else if (abs(mat - ${MAT.STEEL}.0) < 0.5) {
    float r = length(vTAux.xy);
    ttAlbedo = vec3(0.3, 0.29, 0.27);
    ttMetal = 0.8;
    ttRough = r > 0.29 ? 0.2 : 0.5;
    if (r < 0.26 && r > 0.1 && fract(atan(vTAux.x, vTAux.y) * 0.9549) < 0.15) ttAlbedo = vec3(0.08);
  } else if (abs(mat - ${MAT.METAL}.0) < 0.5) {
    ttAlbedo = vec3(0.12, 0.12, 0.13);
    ttMetal = 0.4;
    ttRough = 0.5;
  } else {
    ttAlbedo = vec3(0.02);
    ttRough = 0.8;
  }
}
`;

/* ----------------------------------------------------------------------------------------- batches */

class Level {
  constructor(owner, packed, capacity, castShadow, defines) {
    this.capacity = capacity;
    this.packed = packed;
    const geom = new BufferGeometry();
    geom.setAttribute('position', new BufferAttribute(new Float32Array(packed.vertices * 3), 3));
    geom.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.matrices = new Float32Array(capacity * 16);
    this.a = [0, 1, 2, 3].map(() => new Float32Array(capacity * 4));
    this.attrs = this.a.map((arr, k) => {
      const at = new InstancedBufferAttribute(arr, 4);
      at.setUsage(DynamicDrawUsage);
      geom.setAttribute(`aI${k}`, at);
      return at;
    });
    const tex = (arr) => {
      const t = new DataTexture(arr, packed.width, packed.rows * packed.types, RGBAFormat, FloatType);
      t.minFilter = NearestFilter;
      t.magFilter = NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      return t;
    };
    this.textures = [tex(packed.pos), tex(packed.nrm)];
    const vu = {
      uTPos: { value: this.textures[0] },
      uTNrm: { value: this.textures[1] },
      uTWidth: { value: packed.width },
      uTRows: { value: packed.rows },
    };
    const mesh = new InstancedMesh(geom, owner._material(vu, defines), capacity);
    mesh.instanceMatrix = new InstancedBufferAttribute(this.matrices, 16);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.name = `transit-${owner.kind}-${packed.name}`;
    if (castShadow) mesh.customDepthMaterial = owner._depth(vu);
    this.mesh = mesh;
    this.count = 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.mesh.customDepthMaterial) this.mesh.customDepthMaterial.dispose();
    for (const t of this.textures) t.dispose();
  }
}

class BaseBatch {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {'sections'|'parts'} kind
   * @param {Object[]} packed build.js `packLod` per level, nearest first
   * @param {{capacity?: number[], shadows?: boolean, params?: Float32Array, atlas?: BoardAtlas|null}} opts
   */
  constructor(ctx, kind, packed, opts = {}) {
    this.ctx = ctx;
    this.kind = kind;
    const u = ctx.env.uniforms;
    this._shared = {
      uTPlate: { value: new Vector3(...theCity().transit.plate) },
      uTime: u.uTime,
      uNight: u.uNight,
      uWetness: u.uWetness,
      uAmbientSky: u.uAmbientSky,
      uAmbientIntensity: u.uAmbientIntensity,
      uSkyHorizon: u.uSkyHorizon,
      uTPix: { value: 0.0015 },
    };
    if (kind === 'sections') {
      const params = opts.params;
      const types = params.length / (PARAM_TEXELS * 4);
      const pt = new DataTexture(params, PARAM_TEXELS, types, RGBAFormat, FloatType);
      pt.minFilter = NearestFilter;
      pt.magFilter = NearestFilter;
      pt.generateMipmaps = false;
      pt.needsUpdate = true;
      this.paramTex = pt;
      this.atlas = opts.atlas || null;
      this._shared.uTParam = { value: pt };
      this._shared.uTAtlas = { value: this.atlas && this.atlas.texture };
      this._shared.uTHasAtlas = { value: this.atlas && this.atlas.texture ? 1 : 0 };
      const words = theCity().transit.slogan;
      this._shared.uTSlogan = { value: words && this.atlas ? this.atlas.acquire('slogan', '', words) : -1 };
    }
    const cap = opts.capacity || [];
    this.levels = packed.map((p, i) => new Level(this, p, cap[i] || 64, opts.shadows !== false && i === 0 && kind === 'sections', kind !== 'sections' ? null : i === packed.length - 1 ? { TT_FAR: 1 } : i === 0 ? { TT_DEPTH: 1 } : null));
    /** Meshes to add to the scene. */
    this.meshes = this.levels.map((l) => l.mesh);
  }

  _material(vu, defines) {
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
    m.userData.lampBody = true;
    m.envMapIntensity = 1.0;
    const sections = this.kind === 'sections';
    extendMaterial(m, {
      id: `transit-${this.kind}`,
      uniforms: { ...vu, ...this._shared },
      defines: defines || {},
      vertexHeader: COMMON_VERTEX + (sections ? SECTION_FETCH : PART_FETCH) + VARYINGS,
      fragmentHeader: VARYINGS + FRAGMENT_COMMON + (sections ? SECTION_FRAGMENT : PART_FRAGMENT),
      vertex: {
        beginnormal_vertex: { replace: VERTEX_MAIN },
        begin_vertex: { replace: 'vec3 transformed = ttP;' },
      },
      fragment: {
        color_fragment: '#ifdef TT_DEPTH\n  gl_FragDepth = gl_FragCoord.z;\n#endif\n  ttSurface(); diffuseColor.rgb = ttAlbedo;',
        roughnessmap_fragment: 'roughnessFactor = ttRough;',
        metalnessmap_fragment: 'metalnessFactor = ttMetal;',
        emissivemap_fragment: 'totalEmissiveRadiance += ttEmit;',
      },
    });
    return m;
  }

  _depth(vu) {
    const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    const extra = this.kind === 'sections' ? { uTParam: this._shared.uTParam } : {};
    extendMaterial(m, {
      id: `transit-${this.kind}-depth`,
      uniforms: { ...vu, ...extra },
      vertexHeader: COMMON_VERTEX + (this.kind === 'sections' ? SECTION_FETCH : PART_FETCH),
      vertex: {
        begin_vertex: { replace: 'vec3 ttP; vec3 ttN; float ttMat; vec2 ttW; ttFetch(ttP, ttN, ttMat, ttW); vec3 transformed = ttP;' },
      },
    });
    return m;
  }

  /** Start a frame: every level empty. */
  begin() {
    for (const l of this.levels) l.count = 0;
  }

  /** Upload what was added. */
  end() {
    for (const l of this.levels) {
      const m = l.mesh;
      m.count = l.count;
      for (const a of [m.instanceMatrix, ...l.attrs]) {
        a.clearUpdateRanges();
        if (l.count > 0) a.addUpdateRange(0, l.count * a.itemSize);
        a.needsUpdate = l.count > 0;
      }
    }
  }

  /** Pixel angle (radians per pixel) for the LED dot fade. */
  setPixelAngle(a) {
    this._shared.uTPix.value = a;
  }

  /**
   * Add an instance turned by yaw (about +Y; 0 faces -Z) and pitch (nose up), optionally stretched in y.
   * @returns {number} instance index, -1 when the level is full
   */
  place(lod, x, y, z, yaw, pitch = 0, sy = 1) {
    const l = this.levels[lod];
    if (!l || l.count >= l.capacity) return -1;
    const i = l.count++;
    const cy = Math.cos(yaw);
    const syw = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // R = Ry(yaw) * Rx(pitch): local -Z rises for pitch > 0
    const M = l.matrices;
    const o = i * 16;
    M[o] = cy;
    M[o + 1] = 0;
    M[o + 2] = -syw;
    M[o + 3] = 0;
    M[o + 4] = syw * sp * sy;
    M[o + 5] = cp * sy;
    M[o + 6] = cy * sp * sy;
    M[o + 7] = 0;
    M[o + 8] = syw * cp;
    M[o + 9] = -sp;
    M[o + 10] = cy * cp;
    M[o + 11] = 0;
    M[o + 12] = x;
    M[o + 13] = y;
    M[o + 14] = z;
    M[o + 15] = 1;
    return i;
  }

  /**
   * Add an instance with an explicit basis: local +Z along (zx, zy, zz) (unit), local +Y as close to world up
   * as possible.
   */
  aim(lod, x, y, z, zx, zy, zz) {
    const l = this.levels[lod];
    if (!l || l.count >= l.capacity) return -1;
    const i = l.count++;
    // x = up × z
    let xx = zz;
    let xz = -zx;
    let xl = Math.hypot(xx, xz);
    if (xl < 1e-6) {
      xx = 1;
      xz = 0;
      xl = 1;
    }
    xx /= xl;
    xz /= xl;
    // y = z × x
    const yx = zy * xz;
    const yy = zz * xx - zx * xz;
    const yz = -zy * xx;
    const M = l.matrices;
    const o = i * 16;
    M[o] = xx;
    M[o + 1] = 0;
    M[o + 2] = xz;
    M[o + 3] = 0;
    M[o + 4] = yx;
    M[o + 5] = yy;
    M[o + 6] = yz;
    M[o + 7] = 0;
    M[o + 8] = zx;
    M[o + 9] = zy;
    M[o + 10] = zz;
    M[o + 11] = 0;
    M[o + 12] = x;
    M[o + 13] = y;
    M[o + 14] = z;
    M[o + 15] = 1;
    return i;
  }

  /** Set attribute vector `k` (0..3) of instance `i` at level `lod`. */
  set(lod, i, k, x, y, z, w) {
    const a = this.levels[lod].a[k];
    const o = i * 4;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = w;
  }

  /** Instances per level. */
  counts() {
    return this.levels.map((l) => l.count);
  }

  /** Triangles drawn (main pass). */
  triangles() {
    let t = 0;
    for (const l of this.levels) t += l.count * (l.packed.vertices / 3);
    return t;
  }

  dispose() {
    for (const l of this.levels) l.dispose();
    if (this.paramTex) this.paramTex.dispose();
  }
}

/** Sections of every vehicle (three levels). */
export class TransitBatch extends BaseBatch {
  constructor(ctx, packed, opts) {
    super(ctx, 'sections', packed, opts);
  }
}

/** Small parts (two levels). */
export class PartBatch extends BaseBatch {
  constructor(ctx, packed, opts) {
    super(ctx, 'parts', packed, opts);
  }
}
