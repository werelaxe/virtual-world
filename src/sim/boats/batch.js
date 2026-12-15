/**
 * `BoatBatch`: every vessel, landing pontoon and moored ship of the boats system in ONE draw call (a
 * three.js `BatchedMesh` holding both levels of detail of every type of models.js), plus one `Points` draw
 * for the navigation lights and lit windows seen from afar at night.
 *
 * The four floats of an instance's batching colour carry its look, decoded in the vertex shader:
 * `x` hull colour (sRGB 0xRRGGBB as a float), `y` band and canvas colour, `z` name index + 64 · seed,
 * `w` = light bits + 16 · hidden seat + occupancy (fraction). Light bits: 1 navigation lights on, 2 saloon
 * lit, 4 festoon bulbs on. Passengers whose seat hash is above the occupancy are collapsed (not drawn), so a
 * boat is as full as the simulation says with one model.
 *
 * ```js
 * const batch = new BoatBatch(ctx, models);           // models: { typeId: [lod0, lod1] } from models.js
 * const id = batch.add('fontanka');                   // instance id
 * batch.set(id, x, y, z, yaw, pitch, roll, look);     // every frame for moving boats
 * batch.setLod(id, 1); batch.setVisible(id, false); batch.remove(id);
 * batch.flush();                                      // once per frame, after the updates
 * ```
 * The material is a MeshStandardMaterial extended through core/shader.js: sun, shadows, fog, tone mapping
 * and the sky reflection apply as to the city.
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
  LinearFilter,
  LinearMipmapLinearFilter,
  Points,
  ShaderMaterial,
  AdditiveBlending,
  DynamicDrawUsage,
  Sphere,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { CODE } from './models.js';

/** Light bits of an instance look (`w`). */
export const BITS = Object.freeze({ NAV: 1, SALOON: 2, BULBS: 4 });

const VERTEX_HEADER = /* glsl */ `
attribute vec2 aux;
attribute vec2 buv;
uniform float uTime;
varying float vBCode;
varying vec2 vBUv;
varying vec4 vBData;
varying vec3 vBLocal;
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
  float code = aux.x;
  float seed = floor(bd.z / 64.0);
  if (abs(code - ${CODE.FLAG}.0) < 0.5) {
    float u = buv.x;
    transformed.x += sin(uTime * 6.5 + u * 5.5 + seed) * 0.09 * u + sin(uTime * 11.0 + u * 9.0) * 0.025 * u;
    transformed.y -= u * u * 0.06;
  }
  if (abs(code - ${CODE.PERSON}.0) < 0.5 && aux.y < 998.5) {
    float occ = fract(bd.w);
    float hidden = floor(floor(bd.w) / 16.0);
    if (vbHash(aux.y, seed) > occ || abs(aux.y - hidden) < 0.5) transformed = vec3(0.0, -30.0, 0.0);
  }
}
`;

const FRAGMENT_HEADER = /* glsl */ `
uniform float uNight;
uniform float uWetness;
uniform float uTime;
uniform sampler2D uBoatNames;
varying float vBCode;
varying vec2 vBUv;
varying vec4 vBData;
varying vec3 vBLocal;
float vbBit(float bits, float b) { return mod(floor(bits / b), 2.0); }
float vbHashF(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

const SURFACE = /* glsl */ `
float vbRough = 0.6;
float vbMetal = 0.0;
vec3 vbEmit = vec3(0.0);
{
  float code = vBCode;
  float bits = mod(floor(vBData.w), 16.0);
  float nav = vbBit(bits, 1.0);
  float saloon = vbBit(bits, 2.0);
  float bulbs = vbBit(bits, 4.0);
  float night = uNight;
  if (code < 0.5) {
    vbRough = 0.6;
  } else if (code < 1.5) {
    vbRough = 0.32;
  } else if (code < 2.5) {
    vbRough = 0.38;
  } else if (code < 3.5) {
    // glazing: dark and glossy by day; the saloon glows warm when lit
    diffuseColor.rgb = vec3(0.03, 0.045, 0.06);
    vbRough = 0.08;
    vbMetal = 0.1;
    float lit = saloon * smoothstep(0.15, 0.6, night);
    vbEmit += vec3(1.0, 0.72, 0.42) * lit * 0.9;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.28, 0.2), lit * 0.5);
  } else if (code < 6.5) {
    // navigation lights
    vec3 lc = code < 4.5 ? vec3(1.0, 0.05, 0.03) : code < 5.5 ? vec3(0.05, 1.0, 0.25) : vec3(1.0, 0.95, 0.85);
    diffuseColor.rgb = lc * 0.35;
    vbRough = 0.2;
    vbEmit += lc * nav * (0.25 + 9.0 * smoothstep(0.05, 0.5, night));
  } else if (code < 7.5) {
    // the name on the bows, Cyrillic capitals from the atlas
    float idx = mod(vBData.z, 64.0);
    vec2 uv = vec2(vBUv.x, (idx + 0.1 + vBUv.y * 0.8) / 32.0);
    float m = texture2D(uBoatNames, vec2(uv.x, 1.0 - uv.y)).r;
    vec3 hullC = diffuseColor.rgb;
    float lum = dot(hullC, vec3(0.3, 0.59, 0.11));
    vec3 ink = lum > 0.35 ? vec3(0.012, 0.025, 0.08) : vec3(0.9, 0.86, 0.72);
    diffuseColor.rgb = mix(hullC, ink, m);
    vbRough = 0.35;
  } else if (code < 8.5) {
    // Russian tricolour
    float v = vBUv.y;
    diffuseColor.rgb = v > 0.6667 ? vec3(0.92) : v > 0.3333 ? vec3(0.0, 0.07, 0.42) : vec3(0.62, 0.02, 0.03);
    vbRough = 0.8;
  } else if (code < 9.5) {
    // windows of moored ships and kiosks: some panes lit in the evening
    diffuseColor.rgb = vec3(0.035, 0.04, 0.05);
    vbRough = 0.1;
    vbMetal = 0.1;
    vec2 cell = floor(vBLocal.xz * vec2(0.9, 0.9)) + floor(vBLocal.y * 0.5) * 7.0;
    float on = step(0.3, vbHashF(cell + vBData.z));
    float lit = on * smoothstep(0.2, 0.6, night);
    vbEmit += vec3(1.0, 0.74, 0.45) * lit * 1.1;
  } else if (code < 10.5) {
    vbRough = 0.85;
  } else if (code < 11.5) {
    // festoon bulbs
    diffuseColor.rgb = vec3(0.6, 0.55, 0.45);
    vbRough = 0.3;
    vbEmit += vec3(1.0, 0.72, 0.38) * bulbs * smoothstep(0.1, 0.5, night) * 5.0;
  } else if (code < 12.5) {
    vbRough = 0.32;
    vbMetal = 0.75;
  } else if (code < 13.5) {
    vbRough = 0.42;
  } else if (code < 14.5) {
    vbRough = 0.88;
  } else if (code < 15.5) {
    vbRough = 0.92;
  } else if (code < 16.5) {
    vbRough = 0.78;
    // planks
    float pl = fract(vBLocal.x * 7.0);
    diffuseColor.rgb *= 0.88 + 0.12 * smoothstep(0.0, 0.08, pl) * smoothstep(1.0, 0.92, pl);
  } else {
    vbRough = 0.7;
  }
  if (code > 0.5 && code < 2.5 || code > 15.5 && code < 16.5) vbRough *= 1.0 - 0.45 * uWetness;
}
`;

/** Linear components of an sRGB hex for the CPU side. */
function packHex(hex) {
  return hex & 0xffffff;
}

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

/**
 * @typedef {Object} BoatLook
 * @property {number} hull sRGB hex @property {number} band sRGB hex @property {number} name index 0..31
 * @property {number} seed 0..1023 @property {number} bits BITS @property {number} occupancy 0..1
 * @property {number} [hiddenSeat] a seat left empty (the player's)
 */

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
    for (const id in models) for (const m of models[id]) verts += m.position.length / 3;
    const u = ctx.env.uniforms;
    this.names = makeNameAtlas(opts.names || []);
    const shared = { uTime: u.uTime, uNight: u.uNight, uWetness: u.uWetness, uBoatNames: { value: this.names } };
    const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true });
    extendMaterial(mat, {
      id: 'boats',
      uniforms: shared,
      vertexHeader: VERTEX_HEADER,
      fragmentHeader: FRAGMENT_HEADER,
      vertex: {
        begin_vertex: { replace: BEGIN_VERTEX },
        color_vertex: {
          replace: `vColor = vec4(color, 1.0);
{
  vec4 bd = vbData();
  vBData = bd; vBCode = aux.x; vBUv = buv; vBLocal = position;
  if (abs(aux.x - ${CODE.HULL}.0) < 0.5 || abs(aux.x - ${CODE.NAME}.0) < 0.5) vColor.rgb = vbUnpack(bd.x);
  if (abs(aux.x - ${CODE.BAND}.0) < 0.5 || abs(aux.x - ${CODE.CLOTH}.0) < 0.5) vColor.rgb = vbUnpack(bd.y) * (aux.x > 13.5 ? 0.92 : 1.0);
}`,
        },
      },
      fragment: {
        color_fragment: SURFACE,
        roughnessmap_fragment: 'roughnessFactor = vbRough;',
        metalnessmap_fragment: 'metalnessFactor = vbMetal;',
        emissivemap_fragment: `totalEmissiveRadiance += vbEmit;
  if ((vBCode > 2.5 && vBCode < 3.5) || (vBCode > 8.5 && vBCode < 9.5)) {
    // glazing reflects the sky: a fresnel sheen that does not depend on an environment map
    vec3 vv = normalize(vViewPosition);
    float fr = pow(1.0 - clamp(abs(dot(normal, vv)), 0.0, 1.0), 3.0);
    float day = 1.0 - smoothstep(0.2, 0.8, uNight);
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

    const mesh = new BatchedMesh(capacity, verts, 0, mat);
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
    /** @type {Object<string, number[]>} triangles per type and level */
    this.tris = {};
    /** lamps per type (lod 0): Float32Array [x, y, z, kind] */
    this.lamps = {};
    for (const id in models) {
      this.geo[id] = [];
      this.tris[id] = [];
      for (const m of models[id]) {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(m.position, 3));
        g.setAttribute('normal', new BufferAttribute(m.normal, 3));
        g.setAttribute('color', new BufferAttribute(m.color, 3));
        g.setAttribute('buv', new BufferAttribute(m.uv, 2));
        g.setAttribute('aux', new BufferAttribute(m.aux, 2));
        g.computeBoundingSphere();
        g.computeBoundingBox();
        this.geo[id].push(mesh.addGeometry(g));
        this.tris[id].push(m.triangles);
        g.dispose();
      }
      this.lamps[id] = models[id][0].lights;
    }
    ctx.scene.add(mesh);
    /** instance id -> { type, lod, visible } */
    this.inst = new Map();
    this._look = new Look();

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
          gl_PointSize = clamp(uScale * color.a * 2.4 / d, 1.5, 22.0);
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
  add(type, lod = 0) {
    const id = this.mesh.addInstance(this.geo[type][lod]);
    this.inst.set(id, { type, lod, visible: true });
    return id;
  }

  /** Remove an instance. */
  remove(id) {
    if (!this.inst.has(id)) return;
    this.mesh.deleteInstance(id);
    this.inst.delete(id);
  }

  /** Switch the level of detail. */
  setLod(id, lod) {
    const r = this.inst.get(id);
    if (!r || r.lod === lod) return;
    r.lod = lod;
    this.mesh.setGeometryIdAt(id, this.geo[r.type][lod]);
  }

  setVisible(id, v) {
    const r = this.inst.get(id);
    if (!r || r.visible === v) return;
    r.visible = v;
    this.mesh.setVisibleAt(id, v);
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
    if (look) {
      const L = this._look;
      L.x = packHex(look.hull);
      L.y = packHex(look.band);
      L.z = (look.name | 0) + 64 * (look.seed | 0);
      L.w = (look.bits | 0) + 16 * (look.hiddenSeat | 0) + Math.min(0.999, Math.max(0, look.occupancy));
      this.mesh.setColorAt(id, L);
    }
  }

  /** Matrix of an instance (for attaching the player). */
  matrixOf(id, out) {
    return this.mesh.getMatrixAt(id, out);
  }

  /** Start filling the night glow. */
  glowBegin() {
    this.glowCount = 0;
  }

  /**
   * Add the lamps of a type at a transform: `m` a Matrix4 (local to world). `kinds` mask: 1 nav, 2 bulbs.
   * `every` thins out the bulbs.
   */
  glowAdd(type, m, mask = 3, every = 3, bright = 1) {
    const L = this.lamps[type];
    if (!L) return;
    const e = m.elements;
    let k = 0;
    for (let i = 0; i < L.length; i += 4) {
      const kind = L[i + 3];
      if (kind < 3 ? !(mask & 1) : !(mask & 2)) continue;
      if (kind === 3 && k++ % every) continue;
      if (this.glowCount >= this.maxLights) return;
      const x = L[i], y = L[i + 1], z = L[i + 2];
      const o = this.glowCount * 3;
      this.glowPos[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      this.glowPos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      this.glowPos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const c = this.glowCount * 4;
      if (kind === 0) this.glowCol.set([1.0, 0.08, 0.05, 1.6 * bright], c);
      else if (kind === 1) this.glowCol.set([0.1, 1.0, 0.35, 1.6 * bright], c);
      else if (kind === 2) this.glowCol.set([1.0, 0.95, 0.85, 1.5 * bright], c);
      else this.glowCol.set([1.0, 0.7, 0.35, 0.9 * bright], c);
      this.glowCount++;
    }
  }

  /** Finish the glow for this frame. @param {number} night 0..1 @param {number} viewHeight pixels */
  glowEnd(night, viewHeight = 720) {
    const g = this.glowGeo;
    g.setDrawRange(0, this.glowCount);
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    if (this.glowCount) {
      g.attributes.position.addUpdateRange(0, this.glowCount * 3);
      g.attributes.color.addUpdateRange(0, this.glowCount * 4);
    }
    this.glowMat.uniforms.uScale.value = viewHeight * 0.9;
    this.glow.visible = night > 0.08 && this.glowCount > 0;
  }

  /** Triangles of the visible instances (approximate: before frustum culling). */
  triangles() {
    let t = 0;
    for (const r of this.inst.values()) if (r.visible) t += this.tris[r.type][r.lod];
    return t;
  }

  dispose() {
    this.ctx.scene.remove(this.mesh);
    this.ctx.scene.remove(this.glow);
    this.mesh.dispose();
    this.material.dispose();
    this.depthMaterial.dispose();
    this.glowGeo.dispose();
    this.glowMat.dispose();
    if (this.names) this.names.dispose();
  }
}
