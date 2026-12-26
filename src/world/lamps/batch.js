/**
 * The lamp renderer: every lamp of the catalogue drawn with a handful of instanced draw calls.
 *
 * - `LampLevel`: one level of detail. The models of all types live in two float textures (geometry.js
 *   `packModels`); an instance names its type in `aLamp.x` and the vertex shader fetches vertex `gl_VertexID` of
 *   that type (as the vehicle batch does). Types are grouped in size classes (`sizeClasses`), one `InstancedMesh`
 *   per class, so a wall flood never pays for the vertices of the Nevsky post. The instance matrix places and
 *   turns the lamp (`makeRotationY(PI - yaw)`).
 * - The material is a `MeshStandardMaterial` extended through core/shader.js: black cast iron with fluted
 *   shafts, galvanised steel, grey pole paint, concrete; opal globes, lantern glass, LED lenses and sodium bowls
 *   glow at night (`uLampsOn`, each street at its own threshold, sodium warming up from a dull pink, one lamp in
 *   40 dead and one flickering: street.md 6.4).
 * - `HaloBatch`: one camera-facing soft sprite per lit head (additive), at least a couple of pixels wide, so that
 *   the lamps read as rows of points from the air and beyond the posts' draw distance (a particle material).
 */
import {
  BufferGeometry,
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  MeshDepthMaterial,
  RGBADepthPacking,
  DataTexture,
  RGBAFormat,
  FloatType,
  NearestFilter,
  Sphere,
  Vector3,
  DynamicDrawUsage,
  ShaderMaterial,
  CustomBlending,
  AddEquation,
  OneFactor,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { LIGHT_RGB, TYPES, FLAG } from './catalog.js';
import { sizeClasses } from './geometry.js';
import { LEAF_POINT_GLSL, leafPointUniforms } from '../bridges/leafShader.js';

/** GLSL: brightness and colour of a lamp from its instance record `(type, light, on, flags)`. */
const GLOW_GLSL = /* glsl */ `
uniform float uLampsOn;
uniform float uTime;
uniform vec3 uLmColor[3];
float lmHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// x: brightness 0..1, yzw: linear colour
vec4 lmGlow(vec4 inst) {
  float thr = inst.z;
  float bits = floor(inst.w + 0.001);
  float seed = fract(inst.w);
  float on = smoothstep(thr, thr + 0.05, uLampsOn);
  if (mod(bits, 2.0) > 0.5) on = 0.0;
  if (mod(floor(bits * 0.5 + 0.01), 2.0) > 0.5) {
    float t = uTime * 9.0 + seed * 97.0;
    float burst = step(0.55, lmHash(vec2(floor(t * 0.08), seed * 53.0)));
    float f = lmHash(vec2(floor(t), seed * 17.0));
    on *= mix(1.0, step(0.4, f) * (0.55 + 0.45 * f), burst);
  }
  int li = int(inst.y + 0.5);
  vec3 col = li == 1 ? uLmColor[1] : li == 2 ? uLmColor[2] : uLmColor[0];
  if (li == 1) {
    // high-pressure sodium warms up over a few minutes from a dull pink
    float w = smoothstep(thr, thr + 0.45, uLampsOn);
    col = mix(vec3(0.40, 0.09, 0.13), col, w);
    on *= mix(0.3, 1.0, w);
  }
  return vec4(on, col);
}
`;

const VERTEX_FETCH = /* glsl */ `
uniform highp sampler2D uLmPos;
uniform highp sampler2D uLmNrm;
uniform int uLmWidth;
uniform int uLmRows;
attribute vec4 aLamp;
void lmFetch(out vec3 p, out vec3 n, out float code) {
  int t = int(aLamp.x + 0.5);
  int vid = gl_VertexID;
  ivec2 tc = ivec2(vid % uLmWidth, t * uLmRows + vid / uLmWidth);
  vec4 A = texelFetch(uLmPos, tc, 0);
  vec4 N = texelFetch(uLmNrm, tc, 0);
  p = A.xyz;
  n = N.xyz;
  code = A.w;
}
`;

const VARYINGS = /* glsl */ `
flat varying vec4 vLmInst;
flat varying float vLmCode;
varying vec3 vLmLocal;
`;

const FRAGMENT = /* glsl */ `
uniform float uLmGlowGain;
vec3 lmAlbedo;
float lmRough;
float lmMetal;
vec3 lmEmit;
void lmSurface() {
  int c = int(vLmCode + 0.5);
  vec4 g = lmGlow(vLmInst);
  vec3 glow = g.yzw * g.x * uLmGlowGain;
  vec3 iron = vec3(0.0085, 0.0092, 0.0102);
  lmEmit = vec3(0.0);
  lmRough = 0.45;
  lmMetal = 0.0;
  lmAlbedo = iron;
  if (c == 0) {
    lmRough = 0.42;
  } else if (c == 1) {
    // flutes of the cast shafts and bells
    float a = atan(vLmLocal.z, vLmLocal.x);
    float f = abs(sin(a * 8.0));
    lmAlbedo = iron * (0.55 + 0.6 * f);
    lmRough = 0.36 + 0.22 * (1.0 - f);
  } else if (c == 2) {
    lmAlbedo = vec3(0.86, 0.83, 0.72);
    lmRough = 0.3;
    lmEmit = glow;
  } else if (c == 3) {
    lmAlbedo = vec3(0.035, 0.04, 0.045);
    lmRough = 0.06;
    lmEmit = glow * 0.85;
  } else if (c == 4) {
    lmAlbedo = vec3(0.156, 0.168, 0.181);
    lmRough = 0.42;
    lmMetal = 0.55;
  } else if (c == 5) {
    lmAlbedo = vec3(0.112, 0.122, 0.133);
    lmRough = 0.62;
  } else if (c == 6) {
    lmAlbedo = vec3(0.32, 0.32, 0.30);
    lmRough = 0.93;
  } else if (c == 7) {
    lmAlbedo = vec3(0.33, 0.34, 0.35);
    lmRough = 0.18;
    lmEmit = glow * 1.5;
  } else if (c == 8) {
    lmAlbedo = vec3(0.28, 0.2, 0.18);
    lmRough = 0.7;
  } else if (c == 9) {
    lmAlbedo = vec3(0.022, 0.024, 0.027);
    lmRough = 0.5;
    lmMetal = 0.2;
  } else if (c == 10) {
    lmAlbedo = vec3(0.6, 0.57, 0.5);
    lmRough = 0.4;
    lmEmit = glow * 1.2;
  }
}
`;

/** Instance matrix of a lamp: translation and `makeRotationY(PI - yaw)`. */
export function writeLampMatrix(out, o, x, y, z, yaw) {
  const c = -Math.cos(yaw);
  const s = Math.sin(yaw);
  out[o] = c;
  out[o + 1] = 0;
  out[o + 2] = -s;
  out[o + 3] = 0;
  out[o + 4] = 0;
  out[o + 5] = 1;
  out[o + 6] = 0;
  out[o + 7] = 0;
  out[o + 8] = s;
  out[o + 9] = 0;
  out[o + 10] = c;
  out[o + 11] = 0;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
}

/** Uniforms shared by every lamp material (the glow). */
export function lampUniforms(env) {
  return {
    uLampsOn: env.uniforms.uLampsOn,
    uTime: env.uniforms.uTime,
    uLmColor: { value: LIGHT_RGB.map((c) => new Vector3(c[0], c[1], c[2])) },
    uLmGlowGain: { value: 6 },
    /** Where the raised leaves of the drawbridges are (bridges/leafShader.js), for the glow sprites. */
    leaf: leafPointUniforms(env),
  };
}

class ClassMesh {
  constructor(level, cls, verts, capacity, castShadow) {
    this.capacity = capacity;
    this.verts = verts;
    this.count = 0;
    const geom = new BufferGeometry();
    geom.setAttribute('position', new BufferAttribute(new Float32Array(Math.max(3, verts) * 3), 3));
    geom.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.geom = geom;
    this.matrices = new Float32Array(capacity * 16);
    this.inst = new Float32Array(capacity * 4);
    this.aLamp = new InstancedBufferAttribute(this.inst, 4);
    this.aLamp.setUsage(DynamicDrawUsage);
    geom.setAttribute('aLamp', this.aLamp);
    const mesh = new InstancedMesh(geom, level.material, capacity);
    mesh.instanceMatrix = new InstancedBufferAttribute(this.matrices, 16);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.name = `lamps-${level.name}-${cls}`;
    mesh.userData.lampLight = true;
    if (castShadow) mesh.customDepthMaterial = level.depth;
    this.mesh = mesh;
  }

  grow(n) {
    if (n <= this.capacity) return;
    let cap = this.capacity;
    while (cap < n) cap *= 2;
    const m = new Float32Array(cap * 16);
    m.set(this.matrices);
    const i = new Float32Array(cap * 4);
    i.set(this.inst);
    this.matrices = m;
    this.inst = i;
    this.capacity = cap;
    this.mesh.instanceMatrix = new InstancedBufferAttribute(this.matrices, 16);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.aLamp = new InstancedBufferAttribute(this.inst, 4);
    this.aLamp.setUsage(DynamicDrawUsage);
    this.geom.setAttribute('aLamp', this.aLamp);
    // InstancedMesh keeps its own count limit only through the attribute sizes
  }

  dispose() {
    this.geom.dispose();
  }
}

/** One level of detail of the lamp catalogue (one instanced mesh per size class). */
export class LampLevel {
  /**
   * @param {Object} packed `packModels` result
   * @param {Object} shared `lampUniforms(env)`
   * @param {{name: string, limits: number[], capacity?: number, shadows?: boolean}} o
   */
  constructor(packed, shared, o) {
    this.name = o.name;
    const pos = new DataTexture(packed.pos, packed.width, packed.rows * packed.types, RGBAFormat, FloatType);
    const nrm = new DataTexture(packed.nrm, packed.width, packed.rows * packed.types, RGBAFormat, FloatType);
    for (const t of [pos, nrm]) {
      t.minFilter = NearestFilter;
      t.magFilter = NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
    }
    this.textures = [pos, nrm];
    const vu = { uLmPos: { value: pos }, uLmNrm: { value: nrm }, uLmWidth: { value: packed.width }, uLmRows: { value: packed.rows } };
    this.material = lampMaterial(vu, shared);
    this.depth = o.shadows ? lampDepth(vu) : null;
    const { classOf, verts } = sizeClasses(packed.tris, o.limits);
    this.classOf = classOf;
    this.tris = packed.tris;
    this.classes = verts.map((v, c) => new ClassMesh(this, c, v, o.capacity || 256, !!o.shadows));
    this.meshes = this.classes.map((c) => c.mesh);
  }

  /** Start filling. */
  begin() {
    for (const c of this.classes) c.count = 0;
  }

  /** Add one lamp record (catalog.js LAMP_STRIDE layout) from `src` at offset `o`. */
  add(src, o) {
    const type = src[o + 4] | 0;
    const cm = this.classes[this.classOf[type]];
    if (!cm || cm.verts <= 0) return;
    if (cm.count >= cm.capacity) cm.grow(cm.count + 1);
    const k = cm.count++;
    writeLampMatrix(cm.matrices, k * 16, src[o], src[o + 1], src[o + 2], src[o + 3]);
    cm.inst[k * 4] = type;
    cm.inst[k * 4 + 1] = src[o + 5];
    cm.inst[k * 4 + 2] = src[o + 6];
    cm.inst[k * 4 + 3] = src[o + 7];
  }

  /** Upload what was added. */
  end() {
    for (const c of this.classes) {
      c.mesh.count = c.count;
      c.mesh.instanceMatrix.clearUpdateRanges();
      c.mesh.instanceMatrix.addUpdateRange(0, c.count * 16);
      c.mesh.instanceMatrix.needsUpdate = true;
      c.aLamp.clearUpdateRanges();
      c.aLamp.addUpdateRange(0, c.count * 4);
      c.aLamp.needsUpdate = true;
      c.mesh.visible = c.count > 0;
    }
  }

  /** Triangles drawn (padding included), draw calls. */
  stats() {
    let tris = 0;
    let calls = 0;
    for (const c of this.classes) {
      if (!c.count) continue;
      tris += (c.count * c.verts) / 3;
      calls++;
    }
    return { tris, calls, count: this.classes.reduce((s, c) => s + c.count, 0) };
  }

  dispose() {
    for (const c of this.classes) {
      c.mesh.removeFromParent();
      c.dispose();
    }
    this.material.dispose();
    if (this.depth) this.depth.dispose();
    for (const t of this.textures) t.dispose();
  }
}

function lampMaterial(vu, { leaf, ...shared }) {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
  m.userData.lampBody = true;
  m.name = 'lamps';
  extendMaterial(m, {
    id: 'lamps',
    uniforms: { ...vu, ...shared },
    vertexHeader: VERTEX_FETCH + VARYINGS,
    fragmentHeader: VARYINGS + GLOW_GLSL + FRAGMENT,
    vertex: {
      beginnormal_vertex: {
        replace: 'vec3 lmP; vec3 objectNormal; float lmC; lmFetch(lmP, objectNormal, lmC); vLmInst = aLamp; vLmCode = lmC; vLmLocal = lmP;',
      },
      begin_vertex: { replace: 'vec3 transformed = lmP;' },
    },
    fragment: {
      color_fragment: 'lmSurface(); diffuseColor.rgb = lmAlbedo;',
      roughnessmap_fragment: 'roughnessFactor = lmRough;',
      metalnessmap_fragment: 'metalnessFactor = lmMetal;',
      emissivemap_fragment: 'totalEmissiveRadiance += lmEmit;',
    },
  });
  return m;
}

function lampDepth(vu) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  extendMaterial(m, {
    id: 'lamps-depth',
    uniforms: { ...vu },
    vertexHeader: VERTEX_FETCH,
    vertex: { begin_vertex: { replace: 'vec3 lmP; vec3 lmN; float lmC; lmFetch(lmP, lmN, lmC); vec3 transformed = lmP;' } },
  });
  return m;
}

/* ------------------------------------------------------------------------------------------------ halos */

const HALO_VERT = /* glsl */ `
attribute vec4 aHalo;   // x, y, z, radius
attribute vec4 aLamp;   // type, light, on, flags
${LEAF_POINT_GLSL}
uniform float uHaloMinPx;
uniform float uHaloPxPerUnit; // viewport height / (2 tan(fov / 2))
varying vec2 vHaloUv;
varying vec3 vHaloCol;
varying float vHaloCore;
#include <fog_pars_vertex>
${GLOW_GLSL}
void main() {
  vec4 g = lmGlow(aLamp);
  // (a lantern on a raised leaf of a drawbridge is where the leaf has taken it)
  vec4 mv = modelViewMatrix * vec4(drawLeafPoint(aHalo.xyz), 1.0);
  float dist = max(-mv.z, 0.1);
  float px = aHalo.w * uHaloPxPerUnit / dist;
  float r = aHalo.w;
  float core = 1.0;
  if (px < uHaloMinPx) {
    r = uHaloMinPx * dist / uHaloPxPerUnit;
    core = px / uHaloMinPx;
  }
  vHaloUv = position.xy;
  vHaloCore = core;
  vHaloCol = g.yzw * g.x;
  // pulled a little towards the camera so that the globe does not cut its own glow
  vec3 toCam = normalize(-mv.xyz);
  mv.xyz += toCam * min(0.6, r * 0.7);
  mv.xy += position.xy * r;
  if (g.x < 0.002) mv = vec4(0.0, 0.0, 2.0, 1.0);
  gl_Position = projectionMatrix * mv;
  vec4 mvPosition = mv;
  #include <fog_vertex>
}
`;

const HALO_FRAG = /* glsl */ `
uniform float uHaloGain;
varying vec2 vHaloUv;
varying vec3 vHaloCol;
varying float vHaloCore;
#include <fog_pars_fragment>
void main() {
  float d2 = dot(vHaloUv, vHaloUv);
  if (d2 > 1.0) discard;
  float soft = exp(-d2 * 5.5) - exp(-5.5);
  float core = exp(-d2 * 28.0);
  // a sprite kept at its least size on the screen is a light drawn too large: far down an avenue they overlap, and at
  // full strength they would run together into two burning lines over a road that is only lit
  vec3 c = vHaloCol * uHaloGain * (soft * 0.55 + core * 1.2) * mix(0.09, 1.0, vHaloCore * vHaloCore);
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}
`;

/** Camera-facing glow sprites at the heads of the lamps. */
export class HaloBatch {
  constructor(shared, capacity = 2048) {
    this.capacity = capacity;
    this.count = 0;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.geom = g;
    this._alloc(capacity);
    this.uniforms = UniformsUtils.merge([UniformsLib.fog, { uHaloMinPx: { value: 2.2 }, uHaloPxPerUnit: { value: 800 }, uHaloGain: { value: 1.6 } }]);
    Object.assign(this.uniforms, { uLampsOn: shared.uLampsOn, uTime: shared.uTime, uLmColor: shared.uLmColor }, shared.leaf);
    this.material = new ShaderMaterial({
      name: 'lamp-halos',
      uniforms: this.uniforms,
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    });
    this.mesh = new Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'lamp-halos';
    this.mesh.userData.lampLight = false;
  }

  _alloc(cap) {
    this.capacity = cap;
    this.halo = new Float32Array(cap * 4);
    this.inst = new Float32Array(cap * 4);
    this.aHalo = new InstancedBufferAttribute(this.halo, 4);
    this.aLamp = new InstancedBufferAttribute(this.inst, 4);
    this.aHalo.setUsage(DynamicDrawUsage);
    this.aLamp.setUsage(DynamicDrawUsage);
    this.geom.setAttribute('aHalo', this.aHalo);
    this.geom.setAttribute('aLamp', this.aLamp);
    // three caches the instance limit of a geometry from its first attributes
    this.geom._maxInstanceCount = undefined;
  }

  begin() {
    this.count = 0;
  }

  /** Add the heads of one lamp record. `scale` multiplies the halo radius. */
  add(src, o, scale = 1) {
    const type = src[o + 4] | 0;
    const T = TYPES[type];
    if (!T || !T.heads.length || !T.halo) return;
    if (Math.floor(src[o + 7]) & FLAG.DEAD) return;
    const n = T.heads.length;
    if (this.count + n > this.capacity) this._grow(this.count + n);
    const x = src[o];
    const y = src[o + 1];
    const z = src[o + 2];
    const c = Math.cos(src[o + 3]);
    const s = Math.sin(src[o + 3]);
    for (let h = 0; h < n; h++) {
      const p = T.heads[h];
      const k = this.count++;
      this.halo[k * 4] = x - p[0] * c + p[2] * s;
      this.halo[k * 4 + 1] = y + p[1];
      this.halo[k * 4 + 2] = z - p[0] * s - p[2] * c;
      this.halo[k * 4 + 3] = T.halo * scale;
      this.inst[k * 4] = type;
      this.inst[k * 4 + 1] = src[o + 5];
      this.inst[k * 4 + 2] = src[o + 6];
      this.inst[k * 4 + 3] = src[o + 7];
    }
  }

  /** Add one glow at a world point: `src` holds x, y, z, light, on, flags from `o` (place.js `bridgeGlow`). */
  addGlow(src, o, radius) {
    if (this.count + 1 > this.capacity) this._grow(this.count + 1);
    const k = this.count++;
    this.halo[k * 4] = src[o];
    this.halo[k * 4 + 1] = src[o + 1];
    this.halo[k * 4 + 2] = src[o + 2];
    this.halo[k * 4 + 3] = radius;
    this.inst[k * 4] = 0;
    this.inst[k * 4 + 1] = src[o + 3];
    this.inst[k * 4 + 2] = src[o + 4];
    this.inst[k * 4 + 3] = src[o + 5];
  }

  _grow(n) {
    const oldH = this.halo;
    const oldI = this.inst;
    let cap = this.capacity;
    while (cap < n) cap *= 2;
    this._alloc(cap);
    this.halo.set(oldH);
    this.inst.set(oldI);
  }

  end() {
    this.geom.instanceCount = this.count;
    this.aHalo.clearUpdateRanges();
    this.aHalo.addUpdateRange(0, this.count * 4);
    this.aHalo.needsUpdate = true;
    this.aLamp.clearUpdateRanges();
    this.aLamp.addUpdateRange(0, this.count * 4);
    this.aLamp.needsUpdate = true;
    this.mesh.visible = this.count > 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geom.dispose();
    this.material.dispose();
  }
}
