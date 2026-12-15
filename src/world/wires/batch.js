/**
 * Instanced renderer of overhead wires (`WireBatch`): one instance per wire span, a ribbon of `segments` pieces
 * along the span and three columns across it, bent into a parabola (`sag` metres at the middle) in the vertex
 * shader and turned to face the camera like a thin cylinder.
 *
 * A wire is a few millimetres thick: closer than a few metres it has its real radius; further away the ribbon is
 * kept `minPx` pixels wide and its opacity scaled to the share of that width the wire really covers (alpha
 * coverage), so that a far wire becomes a faint line instead of flickering pixels. It fades out before the draw
 * distance. The material is a lit `MeshStandardMaterial` (shadows, fog, lamp light keep working), transparent,
 * without depth writes.
 *
 * Instance layout (`add`): `x0, y0, z0, x1, y1, z1` world metres of the two ends, `sag` metres, `kind`
 * (wires/kinds.js `WIRE`, which picks colour and radius). The festive light strings (`WIRE.GARLAND`) glow in
 * warm bulbs every 0.45 m at night while `uniforms.uWireFestive.value` is 1.
 */
import {
  InstancedBufferGeometry,
  BufferAttribute,
  InstancedBufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector3,
  Vector4,
  Vector2,
  DynamicDrawUsage,
  Color,
} from 'three';
import { extendMaterial } from '../../core/shader.js';
import { WIRE, WIRE_STYLE, WIRE_KIND_COUNT } from './kinds.js';

const VERTEX = /* glsl */ `
attribute vec2 aWire;   // along the span 0..1, across -1..1
attribute vec4 iWA;     // x0, y0, z0, sag
attribute vec4 iWB;     // x1, y1, z1, kind
uniform vec4 uWireStyle[${WIRE_KIND_COUNT}];
uniform float uWirePx;
uniform float uWireMinPx;
uniform vec2 uWireFade;
varying vec3 vWireColor;
varying float vWireAlpha;
varying float vWireGlow;
varying float vWireBulb;
void wirePlace(out vec3 P, out vec3 N) {
  float t = aWire.x;
  vec3 a = iWA.xyz;
  vec3 b = iWB.xyz;
  float sag = iWA.w;
  vec3 c = mix(a, b, t);
  c.y -= 4.0 * sag * t * (1.0 - t);
  vec3 tg = b - a;
  tg.y -= 4.0 * sag * (1.0 - 2.0 * t);
  float tl = length(tg);
  tg = tl > 1e-6 ? tg / tl : vec3(1.0, 0.0, 0.0);
  int k = int(iWB.w + 0.5);
  vec4 st = uWireStyle[0];
  for (int q = 1; q < ${WIRE_KIND_COUNT}; q++) if (q == k) st = uWireStyle[q];
  vec3 toCam = cameraPosition - c;
  float dist = length(toCam) + 1e-3;
  vec3 view = toCam / dist;
  vec3 side = cross(tg, view);
  float sl = length(side);
  side = sl > 1e-5 ? side / sl : vec3(0.0, 1.0, 0.0);
  float px = st.w * uWirePx / dist;
  float minR = 0.5 * uWireMinPx;
  float r = st.w;
  float cover = 1.0;
  if (px < minR) {
    r = minR * dist / uWirePx;
    cover = px / minR;
  }
  float s = aWire.y;
  P = c + side * (r * s);
  // the cross-section of a cylinder: towards the camera in the middle, sideways at the edges
  vec3 n0 = view - tg * dot(view, tg);
  float nl = length(n0);
  n0 = nl > 1e-5 ? n0 / nl : vec3(0.0, 1.0, 0.0);
  N = normalize(n0 * sqrt(max(0.0, 1.0 - s * s)) + side * s * 0.9);
  vWireColor = st.rgb;
  // a light string keeps more of its line far away: it glows
  vWireGlow = k == ${WIRE.GARLAND} ? 1.0 : 0.0;
  if (k == ${WIRE.GARLAND}) cover = max(cover, 0.55);
  vWireBulb = t * length(b - a) / 0.45;
  vWireAlpha = cover * (1.0 - smoothstep(uWireFade.x, uWireFade.y, dist));
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vWireColor;
varying float vWireAlpha;
varying float vWireGlow;
varying float vWireBulb;
uniform float uWireFestive;
uniform float uLampsOn;
uniform float uTime;
vec3 wireGlow() {
  if (vWireGlow < 0.5 || uWireFestive < 0.5) return vec3(0.0);
  float on = smoothstep(0.05, 0.3, uLampsOn);
  float i = floor(vWireBulb);
  float bulb = smoothstep(0.42, 0.1, abs(fract(vWireBulb) - 0.5));
  float tw = 0.65 + 0.35 * sin(uTime * 1.7 + i * 2.39);
  return vec3(1.0, 0.82, 0.55) * (on * (0.35 + 3.2 * bulb) * tw);
}
`;

/** The ribbon: `segments + 1` rows of three vertices (`aWire = (t, across)`). */
function ribbon(segments) {
  const rows = segments + 1;
  const aWire = new Float32Array(rows * 3 * 2);
  const pos = new Float32Array(rows * 3 * 3);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 3; c++) {
      const v = r * 3 + c;
      aWire[v * 2] = r / segments;
      aWire[v * 2 + 1] = c - 1;
    }
  }
  const index = [];
  for (let r = 0; r < segments; r++) {
    for (let c = 0; c < 2; c++) {
      const a = r * 3 + c;
      const b = a + 1;
      const d = a + 3;
      const e = d + 1;
      // counter-clockwise seen from the camera (the ribbon always turns the same face to it)
      index.push(a, b, d, b, e, d);
    }
  }
  return { aWire, pos, index };
}

/** One instanced draw of wire spans. */
export class WireBatch {
  /**
   * @param {Object} env `ctx.env` (fog and shadows come through the standard material)
   * @param {{segments?: number, capacity?: number, name?: string, minPx?: number}} [o]
   */
  constructor(env, o = {}) {
    this.segments = o.segments || 12;
    this.capacity = o.capacity || 1024;
    this.count = 0;
    const rb = ribbon(this.segments);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(rb.pos, 3));
    g.setAttribute('aWire', new BufferAttribute(rb.aWire, 2));
    g.setIndex(rb.index);
    g.boundingSphere = new Sphere(new Vector3(), 1e7);
    this.geom = g;
    this.trianglesPer = this.segments * 4;
    this._alloc(this.capacity);
    const style = WIRE_STYLE.map((s) => {
      const c = new Color().setHex(s.color);
      return new Vector4(c.r, c.g, c.b, s.radius);
    });
    this.uniforms = {
      uWireStyle: { value: style },
      uWirePx: { value: 800 },
      uWireMinPx: { value: o.minPx || 1.15 },
      uWireFade: { value: new Vector2(150, 200) },
      uWireFestive: { value: 0 },
      uLampsOn: (env && env.uniforms && env.uniforms.uLampsOn) || { value: 0 },
      uTime: (env && env.uniforms && env.uniforms.uTime) || { value: 0 },
    };
    const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35, transparent: true, depthWrite: false });
    m.name = `wires-${o.name || 'spans'}`;
    extendMaterial(m, {
      id: 'wires',
      uniforms: this.uniforms,
      vertexHeader: VERTEX,
      fragmentHeader: FRAGMENT,
      vertex: {
        beginnormal_vertex: { replace: 'vec3 wireP; vec3 objectNormal; wirePlace(wireP, objectNormal);' },
        begin_vertex: { replace: 'vec3 transformed = wireP;' },
      },
      fragment: {
        color_fragment: 'diffuseColor.rgb = vWireColor; diffuseColor.a *= vWireAlpha;',
        emissivemap_fragment: 'totalEmissiveRadiance += wireGlow();',
      },
    });
    this.material = m;
    this.mesh = new Mesh(g, m);
    this.mesh.name = m.name;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  _alloc(cap) {
    const oldA = this.a;
    const oldB = this.b;
    this.capacity = cap;
    this.a = new Float32Array(cap * 4);
    this.b = new Float32Array(cap * 4);
    if (oldA) {
      this.a.set(oldA.subarray(0, Math.min(oldA.length, this.a.length)));
      this.b.set(oldB.subarray(0, Math.min(oldB.length, this.b.length)));
    }
    this.iA = new InstancedBufferAttribute(this.a, 4);
    this.iB = new InstancedBufferAttribute(this.b, 4);
    this.iA.setUsage(DynamicDrawUsage);
    this.iB.setUsage(DynamicDrawUsage);
    this.geom.setAttribute('iWA', this.iA);
    this.geom.setAttribute('iWB', this.iB);
    // three caches the instance limit of a geometry from its first attributes
    this.geom._maxInstanceCount = undefined;
  }

  begin() {
    this.count = 0;
  }

  /** Add one span. */
  add(x0, y0, z0, x1, y1, z1, sag, kind) {
    if (this.count >= this.capacity) this._alloc(this.capacity * 2);
    const o = this.count++ * 4;
    const a = this.a;
    const b = this.b;
    a[o] = x0;
    a[o + 1] = y0;
    a[o + 2] = z0;
    a[o + 3] = sag;
    b[o] = x1;
    b[o + 1] = y1;
    b[o + 2] = z1;
    b[o + 3] = kind;
  }

  end() {
    this.geom.instanceCount = this.count;
    for (const at of [this.iA, this.iB]) {
      at.clearUpdateRanges();
      at.addUpdateRange(0, this.count * 4);
      at.needsUpdate = true;
    }
    this.mesh.visible = this.count > 0;
  }

  /** Pixels per metre at one metre (`viewport height / (2 tan(fov / 2))`) and the fade distances. */
  setView(pxPerUnit, fadeStart, fadeEnd) {
    this.uniforms.uWirePx.value = pxPerUnit;
    this.uniforms.uWireFade.value.set(fadeStart, fadeEnd);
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
