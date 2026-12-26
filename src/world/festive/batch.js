/**
 * One instanced draw of all light strings near the camera (`StringBatch`): every curve of festive/strings.js is a
 * ribbon of a few pieces, bent along its quadratic in the vertex shader. The lamps on it are drawn by the fragment
 * shader from the metres run along the string, so a garland of 300 lamps is one instance.
 *
 * Near by each lamp is a small disc on its cord. A lamp smaller than a pixel keeps the size of a pixel and loses
 * light by the square of the difference; where even the pitch is under a few pixels the string becomes a line with
 * the mean light of its lamps. So a figure 500 m away is as bright as its lamps and does not flicker. Nets and icicle
 * curtains hang straight down from their curve; the ribbon is as deep as they are.
 *
 * Unlit (by day, or with the setting off) the lamps are grey glass on a dark cord. The material is a lit
 * `MeshStandardMaterial`, transparent, without depth writes, as the wires' (wires/batch.js).
 */
import { InstancedBufferGeometry, BufferAttribute, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshStandardMaterial, Sphere, Vector3, Vector4, Vector2, DynamicDrawUsage } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { CURVE, STYLE, LIGHT } from './strings.js';

const N = STYLE.length;
/** Pieces of the ribbon along a curve. */
const SEG = 6;

const VERTEX = /* glsl */ `
attribute vec2 aFs;     // along 0..1, across -1..1
attribute vec4 iFA;     // a, metres run before
attribute vec4 iFC;     // control, style + 16 fx
attribute vec4 iFB;     // b, length
attribute vec4 iFD;     // colour, w
uniform vec4 uFsStyle[${N}];
uniform float uFsPx;
uniform vec2 uFsFade;
varying vec4 vFsA;      // metres along, metres across, metres per pixel, fade
varying vec4 vFsB;      // colour, w
varying vec4 vFsStyle;  // pitch, lamp radius, cord radius, light
varying vec3 vFsK;      // style code, fx code, seed
void fsPlace(out vec3 P, out vec3 Nn) {
  float t = aFs.x;
  float code = floor(iFC.w + 0.5);
  float fx = floor(code / 16.0);
  float st = code - 16.0 * fx;
  int k = int(st + 0.5);
  vec4 S = uFsStyle[0];
  for (int q = 1; q < ${N}; q++) if (q == k) S = uFsStyle[q];
  vec3 a = iFA.xyz;
  vec3 c = iFC.xyz;
  vec3 b = iFB.xyz;
  float u = 1.0 - t;
  vec3 p = a * (u * u) + c * (2.0 * u * t) + b * (t * t);
  vec3 tg = (c - a) * u + (b - c) * t;
  float tl = length(tg);
  tg = tl > 1e-6 ? tg / tl : vec3(1.0, 0.0, 0.0);
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam) + 1e-3;
  vec3 view = toCam / dist;
  float mpp = dist / uFsPx;
  float across;
  bool hung = k == ${LIGHT.NET} || k == ${LIGHT.CURTAIN};
  float deep = iFD.w;
  if (hung) {
    // a net is gathered where it is tied
    if (k == ${LIGHT.NET}) deep *= 0.42 + 0.58 * sin(3.1416 * t);
    across = (aFs.y * 0.5 + 0.5) * deep;
    P = p - vec3(0.0, across, 0.0);
    vec3 fl = vec3(tg.x, 0.0, tg.z);
    float l = length(fl);
    Nn = l > 1e-5 ? normalize(vec3(-fl.z, 0.0, fl.x)) : vec3(0.0, 0.0, 1.0);
    if (dot(Nn, view) < 0.0) Nn = -Nn;
  } else {
    vec3 side = cross(tg, view);
    float sl = length(side);
    side = sl > 1e-5 ? side / sl : vec3(0.0, 1.0, 0.0);
    // room for a lamp, never less than a pixel to each side
    float hw = max(max(S.y * 1.15, S.z), 1.1 * mpp);
    across = aFs.y * hw;
    P = p + side * across;
    vec3 n0 = view - tg * dot(view, tg);
    float nl = length(n0);
    Nn = nl > 1e-5 ? n0 / nl : vec3(0.0, 1.0, 0.0);
  }
  vFsA = vec4(iFA.w + t * iFB.w, across, mpp, 1.0 - smoothstep(uFsFade.x, uFsFade.y, dist));
  vFsB = vec4(iFD.rgb, deep);
  vFsStyle = S;
  vFsK = vec3(st, fx, fract(dot(a.xz, vec2(0.137, 0.713))));
  if (vFsA.w <= 0.0) P = vec3(0.0, -1e4, 0.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vFsA;
varying vec4 vFsB;
varying vec4 vFsStyle;
varying vec3 vFsK;
uniform float uFsLit;
uniform float uLampsOn;
uniform float uTime;
float fsHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// the light of one lamp now, 0..1
float fsBurn(float id, float s) {
  float h = fsHash(vec2(id, vFsK.z * 61.0));
  if (vFsK.y < 0.5) return 1.0;
  if (vFsK.y < 1.5) return 0.22 + 0.78 * (0.5 + 0.5 * sin(uTime * (0.7 + 1.5 * h) + h * 43.0));
  if (vFsK.y < 2.5) { float f = fract(uTime * (0.23 + 0.2 * h) + h * 7.0); return 0.72 + 1.6 * smoothstep(0.94, 0.97, f) * (1.0 - smoothstep(0.97, 1.0, f)); }
  // a drop running down the string, a tail behind it
  float d = fract(s * 0.42 - uTime * 0.55 + vFsB.w + vFsK.z);
  return 0.07 + 2.2 * d * d * d * d;
}
float fsAlpha;
vec3 fsGlow;
float fsLampShare;
void fsShade() {
  float s = vFsA.x;
  float v = vFsA.y;
  float mpp = max(vFsA.z, 1e-5);
  float pitch = vFsStyle.x;
  float r = vFsStyle.y;
  float w = vFsStyle.z;
  float k = vFsK.x;
  float cord = 0.0;
  float lampA = 0.0;   // cover of the pixel by lamps
  float burn = 1.0;
  bool hung = k > ${LIGHT.NET - 1}.5 && k < ${LIGHT.CURTAIN}.5;
  if (hung) {
    bool net = k < ${LIGHT.NET}.5;
    // a net: lamps at the knots of a slanted mesh; a curtain: icicles of unequal length
    vec2 q;
    float depth = vFsB.w;
    float reach = 1.0;
    float px = net ? pitch : pitch * 0.9;
    float col = floor(s / px);
    if (net) {
      q = vec2((s + v) / (pitch * 1.4142), (s - v) / (pitch * 1.4142));
      // the lower edge sags between its ties
      reach = smoothstep(depth, depth - 0.06 - mpp, v + 0.12 * depth * abs(sin(s * 1.9)));
    } else {
      q = vec2(s / px, v / 0.1);
      float len = depth * (0.35 + 0.65 * fsHash(vec2(col, vFsK.z * 17.0)));
      reach = step(v, len);
    }
    vec2 cell = floor(q);
    vec2 f = fract(q) - 0.5;
    float cellM = net ? pitch * 1.4142 : 0.1;
    float cellX = net ? cellM : px;
    float rr = max(r, 0.62 * mpp);
    float keep = (r / rr) * (r / rr);
    float disc = clamp((rr - length(vec2(f.x * cellX, f.y * cellM))) / mpp + 0.5, 0.0, 1.0) * keep;
    float mean = 3.1416 * r * r / (cellX * cellM);
    float far = smoothstep(cellM * 0.16, cellM * 0.4, mpp);
    lampA = mix(disc, mean, far) * reach;
    // no two lamps of a net are alike in strength; from afar patches of it are
    float uneven = 0.25 + 1.5 * fsHash(mix(cell, floor(q / 2.6), step(0.5, far)) + 0.5);
    burn = mix(fsBurn(cell.x * 7.0 + cell.y * 13.0, s), 0.85, far) * (net ? uneven : 1.0);
    float rw = max(w, 0.5 * mpp);
    float line = net
      ? max(clamp((rw - abs(f.x) * cellX) / mpp + 0.5, 0.0, 1.0), clamp((rw - abs(f.y) * cellM) / mpp + 0.5, 0.0, 1.0))
      : clamp((rw - abs(f.x) * cellX) / mpp + 0.5, 0.0, 1.0);
    cord = mix(line * w / rw, (net ? 4.0 : 2.0) * w / cellX, far) * reach;
  } else {
    float av = abs(v);
    float rw = max(w, 0.5 * mpp);
    cord = clamp((rw - av) / mpp + 0.5, 0.0, 1.0) * w / rw;
    if (r > 0.0) {
      float id = floor(s / pitch);
      float x = (fract(s / pitch) - 0.5) * pitch;
      float rr = max(r, 0.68 * mpp);
      float keep = (r / rr) * (r / rr);
      float disc = clamp((rr - length(vec2(x, v))) / mpp + 0.5, 0.0, 1.0) * keep;
      // the mean of a string: its lamps spread over a line a pixel or more wide
      float hl = max(r, 0.7 * mpp);
      float mean = clamp((hl - av) / mpp + 0.5, 0.0, 1.0) * min(1.0, 3.1416 * r * r / (pitch * 2.0 * hl));
      float far = smoothstep(pitch * 0.14, pitch * 0.34, mpp);
      lampA = mix(disc, mean, far);
      burn = mix(fsBurn(id, s), vFsK.y > 0.5 && vFsK.y < 1.5 ? 0.6 : vFsK.y > 2.5 ? fsBurn(0.0, s) : 1.0, far);
    }
  }
  float on = uFsLit * smoothstep(0.05, 0.4, uLampsOn);
  // the eye and the lens spread a lamp far wider than its glass: light of a small far lamp is kept by its strength
  vec3 e = vFsB.rgb * vFsStyle.w * lampA * burn * on;
  float glass = clamp(lampA, 0.0, 1.0);
  float a = clamp(max(cord, glass), 0.0, 1.0);
  fsLampShare = a > 1e-4 ? glass / a : 0.0;
  fsAlpha = max(a, 0.012 * step(1e-5, lampA) * on) * vFsA.w;
  fsGlow = e / max(max(a, 0.012 * on), 1e-3);
}
`;

export class StringBatch {
  /** @param {Object} env `ctx.env` @param {{capacity?: number}} [o] */
  constructor(env, o = {}) {
    this.capacity = o.capacity || 4096;
    this.count = 0;
    const rows = SEG + 1;
    const g = new InstancedBufferGeometry();
    const a = new Float32Array(rows * 4);
    const idx = [];
    for (let r = 0; r < rows; r++) {
      a.set([r / SEG, -1, r / SEG, 1], r * 4);
      if (r < SEG) idx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows * 2 * 3), 3));
    // the vertex shader makes the normals, but without the attribute three shades flat: it takes the normal from the slope
    // of the position on the screen, which is zero (and the light NaN) on a pixel at the edge of a hair-thin ribbon
    g.setAttribute('normal', new BufferAttribute(new Float32Array(rows * 2 * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aFs', new BufferAttribute(a, 2));
    g.setIndex(idx);
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.geom = g;
    this.trianglesPer = SEG * 2;
    this._alloc(this.capacity);
    const U = env.uniforms;
    this.uniforms = {
      uFsStyle: { value: STYLE.map((s) => new Vector4(s[0], s[1], s[2], s[3])) },
      uFsPx: { value: 800 },
      uFsFade: { value: new Vector2(500, 600) },
      uFsLit: { value: 1 },
      uLampsOn: U.uLampsOn,
      uTime: U.uTime,
    };
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1, transparent: true, depthWrite: false });
    m.name = 'festive-strings';
    m.side = 2; // nets and curtains are seen from both sides
    extendMaterial(m, {
      id: 'festive-strings',
      uniforms: this.uniforms,
      vertexHeader: VERTEX,
      fragmentHeader: FRAGMENT,
      vertex: {
        beginnormal_vertex: { replace: 'vec3 fsP; vec3 objectNormal; fsPlace(fsP, objectNormal);' },
        begin_vertex: { replace: 'vec3 transformed = fsP;' },
      },
      fragment: {
        color_fragment: /* glsl */ `
fsShade();
if (fsAlpha < 0.003) discard;
{
  float tube = step(${LIGHT.TUBE - 1}.5, vFsK.x) * step(vFsK.x, ${LIGHT.TUBE}.5);
  float frame = step(${LIGHT.FRAME - 1}.5, vFsK.x);
  vec3 cordC = mix(vec3(0.012, 0.014, 0.012), frame > 0.5 ? vFsB.rgb : vec3(0.72), max(tube, frame));
  // unlit lamps: grey glass
  diffuseColor.rgb = mix(cordC, mix(vec3(0.34, 0.33, 0.31), vec3(0.72), tube), fsLampShare);
  diffuseColor.a = fsAlpha;
}`,
        emissivemap_fragment: 'totalEmissiveRadiance += fsGlow;',
      },
    });
    this.material = m;
    this.mesh = new Mesh(g, m);
    this.mesh.name = m.name;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  _alloc(cap) {
    const old = this.data;
    this.capacity = cap;
    this.data = new Float32Array(cap * CURVE);
    if (old) this.data.set(old);
    this.ib = new InstancedInterleavedBuffer(this.data, CURVE, 1);
    this.ib.setUsage(DynamicDrawUsage);
    ['iFA', 'iFC', 'iFB', 'iFD'].forEach((n, k) => this.geom.setAttribute(n, new InterleavedBufferAttribute(this.ib, 4, k * 4)));
    // three caches the instance limit of a geometry from its first attributes
    this.geom._maxInstanceCount = undefined;
  }

  begin() {
    this.count = 0;
  }

  /** Append `n` curves of `src` from curve `at`. */
  add(src, at, n) {
    if (n <= 0) return;
    if (this.count + n > this.capacity) {
      let cap = this.capacity;
      while (cap < this.count + n) cap *= 2;
      this._alloc(cap);
    }
    this.data.set(src.subarray(at * CURVE, (at + n) * CURVE), this.count * CURVE);
    this.count += n;
  }

  end() {
    this.geom.instanceCount = this.count;
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(0, this.count * CURVE);
    this.ib.needsUpdate = true;
    this.mesh.visible = this.count > 0;
  }

  /** Pixels per metre at one metre, the fade distances, lit 0..1. */
  setView(pxPerUnit, fadeStart, fadeEnd, lit) {
    this.uniforms.uFsPx.value = pxPerUnit;
    this.uniforms.uFsFade.value.set(fadeStart, fadeEnd);
    this.uniforms.uFsLit.value = lit;
  }

  triangles() {
    return this.mesh.visible ? this.count * this.trianglesPer : 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geom.dispose();
    this.material.dispose();
  }
}

