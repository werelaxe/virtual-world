/**
 * Draws the things people bring into the street (gear.js): one instanced mesh per kind, made the first time the
 * kind is needed, all sharing one vertex program. A kind with no instance this frame is not drawn at all.
 *
 * The simulation asks for a slot with `add(kind)` every frame and fills `GSTRIDE` floats (`G`), then `commit()`.
 *
 * ```js
 * const o = gear.add(GEAR.BIKE);          // offset into gear.data(GEAR.BIKE)
 * const d = gear.batch(GEAR.BIKE).data;
 * d[o + G.X] = x; d[o + G.Y] = y; d[o + G.Z] = z; d[o + G.YAW] = yaw;   // the figures' yaw
 * d[o + G.SCALE] = 1; d[o + G.TINT] = 0xB3262B; d[o + G.SPIN] = wheelAngle; d[o + G.PHASE] = crankCycles;
 * d[o + G.FADE] = 1; ...
 * ```
 * or in one call `gear.put(kind, x, y, z, yaw, { scale, tint, tint2, spin, phase, fade, roll, pitch, aux, stretch,
 * pose, drop })`.
 *
 * Lit material (Lambert through core/shader.js): fog, shadows received, tone mapping. The larger kinds cast
 * shadows into the nearest cascade when `setCastShadows(true)`.
 */
import { DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, Mesh, MeshLambertMaterial, MeshDepthMaterial, RGBADepthPacking } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { nearShadowsOnly } from '../../render/sky/cascades.js';
import { buildGear, GEAR, MOVE } from './gear.js';
import { GOODS_GLSL } from './goods.js';

/** Floats per gear instance. */
export const GSTRIDE = 16;

/** Offsets in the instance record. */
export const G = Object.freeze({
  X: 0,
  Y: 1,
  Z: 2,
  YAW: 3, // as the figures: faces (-sin yaw, -cos yaw)
  SCALE: 4,
  TINT: 5, // packed sRGB 0xRRGGBB
  SPIN: 6, // wheels: radians rolled; a dog: the swing of its legs, radians
  PHASE: 7, // cranks: cycles; instruments: the player's seed; a dog: its gait, cycles; a stall, a board: its goods
  FADE: 8, // 0..1 scale (draw-distance fade)
  TINT2: 9,
  ROLL: 10, // lean to the side, radians (a parked scooter on its stand)
  PITCH: 11, // the -z end raised, radians (a rod, a lead)
  AUX: 12, // variant (gear.js VARIANT)
  STRETCH: 13, // length along z (a lead); 1 otherwise
  POSE: 14, // a dog: its head lowered, radians
  DROP: 15, // a rod: how far the line hangs, metres; a dog: the wag of its tail, radians
});

/** Kinds whose shadow is worth a real one (tall or wide things standing still or ridden). */
const CASTERS = new Set([GEAR.PARASOL, GEAR.STALL, GEAR.EASEL, GEAR.BIKE, GEAR.TABLE]);

const GEAR_VERT_HEADER = GOODS_GLSL + /* glsl */ `
attribute vec3 aCol;
attribute vec4 aCtl;
attribute vec4 gA;
attribute vec4 gB;
attribute vec4 gC;
attribute vec4 gD;
uniform float uTime;
varying vec3 vGearCol;
varying vec3 vGearGlow;
vec3 gearUnpack(float f) {
  float v = round(f);
  float r = floor(v / 65536.0);
  float g = floor((v - r * 65536.0) / 256.0);
  float b = v - r * 65536.0 - g * 256.0;
  vec3 c = vec3(r, g, b) / 255.0;
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
// turns (y, z) about the x axis: a point above the pivot goes forward (-z) for a positive angle
vec2 gearTurn(vec2 d, float th) {
  float c = cos(th);
  float s = sin(th);
  return vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
}
`;

const GEAR_POSE = /* glsl */ `
  float gTint = mod(aCtl.x, 4.0);
  float gTag = floor(aCtl.x / 4.0 + 0.01);
  int gMove = int(aCtl.y + 0.5);
  bool gHide = false;
  if (gMove != ${MOVE.LEG}) {
    if (gTag > 15.5) gHide = gD.x < gTag - 16.5;
    else if (gTag > 0.5) gHide = abs(gD.x - gTag) > 0.5;
  }
  // (the shawls, the dolls, the portraits: another colour on every stall, some things not there: goods.js)
  vec3 gGood = vec3(1.0);
  if (gTint > 2.5 && !gearGood(aCtl.z, aCtl.w, gB.w, gGood)) gHide = true;
  vec3 gP = position;
  vec3 gN = normal;
  float gT = uTime + gB.w * 61.0;
  if (gMove == ${MOVE.WHEEL} || gMove == ${MOVE.CRANK}) {
    float th = gMove == ${MOVE.WHEEL} ? gB.z : 6.2831853 * gB.w;
    gP.yz = aCtl.zw + gearTurn(gP.yz - aCtl.zw, th);
    gN.yz = gearTurn(gN.yz, th);
  } else if (gMove == ${MOVE.PEDAL}) {
    float th = 6.2831853 * gB.w;
    gP.yz += aCtl.z * vec2(cos(th), -sin(th));
  } else if (gMove == ${MOVE.BOW}) {
    float bw = sin(gT * 3.1);
    gP.x += aCtl.z * bw;
    gP.z += aCtl.w * bw;
  } else if (gMove == ${MOVE.BELLOWS}) {
    gP.x += aCtl.z * 0.07 * (0.5 + 0.5 * sin(gT * 1.7));
  } else if (gMove == ${MOVE.LEG}) {
    float th = gB.z * sin(6.2831853 * (gB.w + 0.5 * gTag));
    gP.yz = aCtl.zw + gearTurn(gP.yz - aCtl.zw, th);
    gN.yz = gearTurn(gN.yz, th);
  } else if (gMove == ${MOVE.TAIL}) {
    float th = gD.w * sin(uTime * 9.0 + gA.x * 3.1 + gA.z * 1.7);
    float c = cos(th);
    float s = sin(th);
    vec2 d = vec2(gP.x, gP.z - aCtl.w);
    gP.x = d.x * c + d.y * s;
    gP.z = aCtl.w - d.x * s + d.y * c;
  } else if (gMove == ${MOVE.HEAD}) {
    gP.yz = aCtl.zw + gearTurn(gP.yz - aCtl.zw, gD.z);
    gN.yz = gearTurn(gN.yz, gD.z);
  } else if (gMove == ${MOVE.POI}) {
    // (the clock of the hands: render.js pedActHand)
    float th = gT * 6.4 + (gP.x > 0.0 ? 3.14159265 : 0.0);
    gP.yz = aCtl.zw + gearTurn(gP.yz - aCtl.zw, th);
    gN.yz = gearTurn(gN.yz, th);
  } else if (gMove == ${MOVE.FLAME}) {
    float h = max(gP.y - aCtl.z, 0.0);
    float ph = uTime * 9.0 + gA.x * 3.1 + gA.z * 1.7 + gP.x * 20.0;
    gP.y = aCtl.z + h * (0.85 + 0.2 * sin(ph) + 0.12 * sin(ph * 2.7));
    gP.x += h * h * 0.8 * sin(uTime * 5.3 + gA.x);
    gP.z += h * h * 0.8 * cos(uTime * 4.1 + gA.z);
  }
  else if (gMove == ${MOVE.SPARK}) {
    // (each spark some twelve times a second, of another length every time, now and then none)
    float beat = uTime * (10.0 + 5.0 * fract(aCtl.z * 3.7)) + aCtl.z * 7.0 + gA.x * 1.3;
    float r1 = fract(sin(floor(beat) * 12.9898 + aCtl.z * 78.233) * 437.585);
    float f = r1 < 0.3 ? 0.0 : (0.35 + 0.95 * r1) * smoothstep(0.0, 0.35, fract(beat));
    gP = vec3(0.0, aCtl.w, 0.0) + (gP - vec3(0.0, aCtl.w, 0.0)) * f;
  }
  else if (gMove == ${MOVE.WING}) {
    // (the hand of the wing bends further than the arm)
    float th = (0.15 + 1.0 * sin(uTime * 37.0 + gB.w * 61.0)) * (0.75 + 1.1 * abs(gP.x));
    float sd = gP.x < 0.0 ? -1.0 : 1.0;
    float c = cos(th);
    float s = sin(th);
    vec2 d = vec2(abs(gP.x) - aCtl.z, gP.y - aCtl.w);
    gP.x = sd * (aCtl.z + d.x * c - d.y * s);
    gP.y = aCtl.w + d.x * s + d.y * c;
    gN.xy = vec2(gN.x * c - sd * gN.y * s, sd * gN.x * s + gN.y * c);
  }
  float gDrop = gMove == ${MOVE.LINE} ? aCtl.z * gD.w : 0.0;
  gP *= gB.x;
  gP.z *= gD.y;
  {
    float c = cos(gC.z);
    float s = sin(gC.z);
    gP.xy = vec2(gP.x * c - gP.y * s, gP.x * s + gP.y * c);
    gN.xy = vec2(gN.x * c - gN.y * s, gN.x * s + gN.y * c);
    c = cos(gC.w);
    s = sin(gC.w);
    gP.yz = vec2(gP.y * c - gP.z * s, gP.y * s + gP.z * c);
    gN.yz = vec2(gN.y * c - gN.z * s, gN.y * s + gN.z * c);
  }
  gP.y -= gDrop;
  float gCy = cos(gA.w);
  float gSy = sin(gA.w);
  vec3 gW = vec3(gCy * gP.x + gSy * gP.z, gP.y, -gSy * gP.x + gCy * gP.z);
  vec3 gearTransformed = gHide ? gA.xyz : gA.xyz + gW * gC.x;
  vec3 objectNormal = normalize(vec3(gCy * gN.x + gSy * gN.z, gN.y, -gSy * gN.x + gCy * gN.z));
  // (a colour above 1 is a light: the part over 1 shines by itself; a flame, which moves, flickers)
  vGearGlow = max(aCol - 1.0, 0.0) * (gMove == ${MOVE.POI} || gMove == ${MOVE.FLAME} || gMove == ${MOVE.SPARK} ? 0.85 + 0.15 * sin(uTime * 23.0 + gA.x * 5.0) : 1.0);
  vGearCol = min(aCol, vec3(1.0)) * (gTint > 2.5 ? gGood : gTint > 1.5 ? gearUnpack(gC.y) : gTint > 0.5 ? gearUnpack(gB.y) : vec3(1.0));
`;

function gearExtension(uniforms) {
  return {
    id: 'vw-people-gear',
    uniforms,
    vertexHeader: GEAR_VERT_HEADER,
    vertex: {
      beginnormal_vertex: { replace: GEAR_POSE },
      begin_vertex: { replace: 'vec3 transformed = gearTransformed;' },
    },
    fragmentHeader: 'varying vec3 vGearCol;\nvarying vec3 vGearGlow;',
    fragment: { color_fragment: 'diffuseColor.rgb *= vGearCol;', emissivemap_fragment: 'totalEmissiveRadiance += vGearGlow;' },
  };
}

function gearDepthExtension(uniforms) {
  return {
    id: 'vw-people-gear-depth',
    uniforms,
    vertexHeader: GEAR_VERT_HEADER,
    vertex: { begin_vertex: { replace: GEAR_POSE + '\n  vec3 transformed = gearTransformed;' } },
  };
}

/** One kind: its mesh and the array the simulation fills. */
class GearBatch {
  constructor(kind, model, capacity, renderer) {
    this.kind = kind;
    this.model = model;
    this.triangles = model.triangles;
    this.capacity = capacity;
    this.count = 0;
    this._make(capacity);
    const mesh = new Mesh(this.geometry, renderer.material);
    mesh.name = `people gear ${kind}`;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.visible = false;
    mesh.customDepthMaterial = renderer.depth;
    mesh.userData.noWaterReflection = kind !== GEAR.PARASOL && kind !== GEAR.STALL;
    nearShadowsOnly(mesh);
    this.mesh = mesh;
    this.caster = CASTERS.has(kind);
    renderer.scene.add(mesh);
  }

  _make(cap) {
    const m = this.model;
    const g = new InstancedBufferGeometry();
    g.setIndex(new BufferAttribute(m.index, 1));
    g.setAttribute('position', new BufferAttribute(m.position, 3));
    g.setAttribute('normal', new BufferAttribute(m.normal, 3));
    g.setAttribute('aCol', new BufferAttribute(m.color, 3));
    g.setAttribute('aCtl', new BufferAttribute(m.ctl, 4));
    const data = new Float32Array(cap * GSTRIDE);
    if (this.data) data.set(this.data.subarray(0, Math.min(this.data.length, data.length)));
    this.data = data;
    this.buffer = new InstancedInterleavedBuffer(data, GSTRIDE, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    ['gA', 'gB', 'gC', 'gD'].forEach((n, k) => g.setAttribute(n, new InterleavedBufferAttribute(this.buffer, 4, k * 4)));
    g.instanceCount = 0;
    if (this.geometry) this.geometry.dispose();
    this.geometry = g;
    if (this.mesh) this.mesh.geometry = g;
  }

  /** Offset of a fresh record (grows as needed, keeping what this frame already wrote). */
  add() {
    if (this.count >= this.capacity) {
      this.capacity *= 2;
      this._make(this.capacity);
    }
    return this.count++ * GSTRIDE;
  }

  commit() {
    const n = this.count;
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, n * GSTRIDE);
      this.buffer.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }
}

export class GearRenderer {
  /**
   * @param {import('three').Scene} scene
   * @param {Object} uniforms shared uniforms (`uTime` from `ctx.env.uniforms`)
   * @param {{[kind: string]: Object}} [models] meshes already built (the worker's `people.gear`); a kind that is
   *   missing is built here the first time it is used
   */
  constructor(scene, uniforms, models) {
    this.scene = scene;
    this.models = models || {};
    const u = { uTime: uniforms.uTime };
    this.material = new MeshLambertMaterial({ color: 0xffffff });
    this.material.userData.lampBody = true;
    extendMaterial(this.material, gearExtension(u));
    this.depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    extendMaterial(this.depth, gearDepthExtension(u));
    /** @type {Map<string, GearBatch>} */
    this.batches = new Map();
    this.cast = false;
  }

  /** Meshes arrived from the worker: used by the kinds not made yet. */
  setModels(models) {
    for (const k of Object.keys(models)) if (!this.batches.has(k)) this.models[k] = models[k];
  }

  /** @param {string} kind GEAR.* @returns {GearBatch} */
  batch(kind) {
    let b = this.batches.get(kind);
    if (!b) {
      b = new GearBatch(kind, this.models[kind] || buildGear(kind), 16, this);
      b.mesh.castShadow = this.cast && b.caster;
      this.batches.set(kind, b);
    }
    return b;
  }

  /** Forget last frame's instances. */
  begin() {
    for (const b of this.batches.values()) b.count = 0;
  }

  /**
   * One instance.
   * @param {string} kind @param {number} x @param {number} y @param {number} z @param {number} yaw the figures' yaw
   * @param {{scale?: number, tint?: number, tint2?: number, spin?: number, phase?: number, fade?: number, roll?: number, pitch?: number, aux?: number, stretch?: number, pose?: number, drop?: number}} [p]
   */
  put(kind, x, y, z, yaw, p) {
    const b = this.batch(kind);
    const o = b.add();
    const d = b.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = yaw;
    d[o + G.SCALE] = p && p.scale !== undefined ? p.scale : 1;
    d[o + G.TINT] = p && p.tint !== undefined ? p.tint : 0xffffff;
    d[o + G.SPIN] = (p && p.spin) || 0;
    d[o + G.PHASE] = (p && p.phase) || 0;
    d[o + G.FADE] = p && p.fade !== undefined ? p.fade : 1;
    d[o + G.TINT2] = p && p.tint2 !== undefined ? p.tint2 : 0xffffff;
    d[o + G.ROLL] = (p && p.roll) || 0;
    d[o + G.PITCH] = (p && p.pitch) || 0;
    d[o + G.AUX] = (p && p.aux) || 0;
    d[o + G.STRETCH] = p && p.stretch !== undefined ? p.stretch : 1;
    d[o + G.POSE] = (p && p.pose) || 0;
    d[o + G.DROP] = (p && p.drop) || 0;
    return o;
  }

  /** Real shadows from the larger kinds (one more draw call each in the nearest cascade). */
  setCastShadows(on) {
    this.cast = !!on;
    for (const b of this.batches.values()) b.mesh.castShadow = this.cast && b.caster;
  }

  commit() {
    for (const b of this.batches.values()) b.commit();
  }

  /** Draw calls and triangles of the last commit, and the instances per kind. */
  stats() {
    let draws = 0;
    let triangles = 0;
    const kinds = {};
    for (const b of this.batches.values()) {
      if (!b.count) continue;
      draws++;
      triangles += b.count * b.triangles;
      kinds[b.kind] = b.count;
    }
    return { draws, triangles, kinds };
  }

  dispose() {
    for (const b of this.batches.values()) b.dispose();
    this.batches.clear();
    this.material.dispose();
    this.depth.dispose();
  }
}
