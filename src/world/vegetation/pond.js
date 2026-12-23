/**
 * Garden pools with a level of their own. The city's water is one plane at `city.waterLevel`, 2.75 m under the
 * lawns; a walled pool in a garden stands full, a step below its kerb. Such a pool (the plan of its garden lists
 * them: `ponds`, src/cities/spb/landmarks/summer-garden/plan.js) gets a surface of its own here: the same water
 * shader, still and sheltered, brown-green, with its own mirror of what stands round it (water/reflection.js),
 * drawn only while the pool is near and shows on the screen. Yellow leaves lie on it in autumn.
 *
 * One mesh of some 140 triangles per pool, made at once and kept: the ground of the tiles, or of the far city,
 * lies open or closed over it. The walls and the bed are the landmark model's.
 */
import { BufferAttribute, BufferGeometry, Color, DataTexture, Mesh, RGFormat, Shape, ShapeGeometry, Sphere, UnsignedByteType, Vector2, Vector3 } from 'three';
import { createWaterMaterial, setWaterFeatures } from '../water/material.js';
import { WaterReflection, WaterVisibility } from '../water/reflection.js';

/** The mirror is drawn within this many metres of the middle of a pool, and shows what stands within `MIRROR_REACH`. */
export const MIRROR_NEAR = 70;
export const MIRROR_REACH = 130;
/** Fading of the mirror over the last metres. */
const FADE = 15;
/** The surface shows within this distance. */
const FAR = 1500;
/** Seconds the mirror stays on after the water was last seen (water.js holds its own the same way). */
const HOLD = 1.5;
/** Body colour of the pool, linear: standing water over a dark bed, brown-green [S: photographs of the pond]. */
const BODY = [0.052, 0.045, 0.022];
/** What it mirrors where the mirror pass does not reach: the hedges and trees round it, linear. */
const BANK = [0.05, 0.06, 0.03];
/** Days of the year between which leaves lie on the water: they come from mid-September, the ice takes them. */
const LEAF_DAYS = [258, 285, 325];

/** How many leaves lie on the water on a day of the year, 0..1. */
export function pondLeaves(day) {
  const d = Number.isFinite(day) ? day : 180;
  if (d <= LEAF_DAYS[0]) return 0.06; // a few all summer
  if (d < LEAF_DAYS[1]) return 0.06 + (0.94 * (d - LEAF_DAYS[0])) / (LEAF_DAYS[1] - LEAF_DAYS[0]);
  return d < LEAF_DAYS[2] ? 1 : 0;
}

/** Fallen leaves on the surface: each cell of a hand's width holds one or none, turned at random. */
const LEAVES = /* glsl */ `
  if (uLeaves > 0.0 && dist < 60.0 && iceCover < 0.5) {
    vec3 leafLit = irr * RECIPROCAL_PI;
    for (int k = 0; k < 2; k++) {
      float size = k == 0 ? 0.31 : 0.47;
      vec2 q = P.xz / size + (k == 0 ? vec2(3.7, 1.3) : vec2(17.1, 9.2)) + 0.02 * vec2(sin(uTime * 0.21), cos(uTime * 0.17));
      vec2 cell = floor(q);
      vec3 h = vec3(vwHash12(cell + 0.5), vwHash22(cell));
      // the wind drives them together
      float drift = smoothstep(0.35, 0.75, vwNoise2(P.xz / 3.1 + 4.0));
      if (h.x > uLeaves * mix(0.06, 0.62, drift)) continue;
      vec2 o = (fract(q) - 0.5 - (h.yz - 0.5) * 0.55) * size;
      float a = h.y * 6.2832;
      o = vec2(o.x * cos(a) + o.y * sin(a), o.y * cos(a) - o.x * sin(a));
      // an oval with a pointed tip and a little stalk
      float l = o.x / 0.052, w = o.y / (0.031 * (1.0 - 0.55 * smoothstep(0.0, 1.0, l)));
      float edge = l * l + w * w;
      float px = max(fwidth(edge), 1e-3);
      float on = 1.0 - smoothstep(1.0 - px, 1.0 + px, edge);
      float vein = 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.12, abs(w)));
      vec3 tone = mix(vec3(0.42, 0.27, 0.035), vec3(0.2, 0.085, 0.025), h.z);
      col = mix(col, tone * vein * leafLit, on * 0.92);
    }
  }
`;

function geometryOf(p) {
  // the ring in plane metres (east, north) relative to the middle, the shape lies in x, -y -> world x, z
  let cx = 0, cn = 0;
  for (const q of p.ring) {
    cx += q[0] / p.ring.length;
    cn += q[1] / p.ring.length;
  }
  const path = (r) => r.map((q) => new Vector2(q[0] - cx, q[1] - cn));
  const shape = new Shape(path(p.ring));
  if (p.hole) shape.holes.push(new Shape(path(p.hole)));
  const flat = new ShapeGeometry(shape);
  const src = flat.attributes.position;
  const pos = new Float32Array(src.count * 3);
  const nor = new Float32Array(src.count * 3);
  let r = 0;
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), n = src.getY(i);
    pos.set([x, 0, -n], i * 3);
    nor[i * 3 + 1] = 1;
    r = Math.max(r, Math.hypot(x, n));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setIndex(flat.index);
  g.boundingSphere = new Sphere(new Vector3(0, 0, 0), r);
  flat.dispose();
  return { g, x: cx, z: -cn, r };
}

export class GardenPonds {
  /**
   * @param {{ctx: import('../../core/engine.js').Ctx, parent: import('three').Object3D, ponds: Object[]}} o
   */
  constructor(o) {
    this.ctx = o.ctx;
    this.parent = o.parent;
    /** @type {Object[]} */
    this.list = [];
    this.specs = o.ponds || [];
    this.leaves = { value: 0 };
    this._made = false;
  }

  /** The water system brings the textures and the weather: wait for it. */
  _make(water) {
    this._made = true;
    // where the shore field would stand: 12 m from any bank, no swell
    const field = new DataTexture(new Uint8Array([62, 0]), 1, 1, RGFormat, UnsignedByteType);
    field.needsUpdate = true;
    this._field = field;
    const shared = water.material.uniforms;
    for (const p of this.specs) {
      const { g, x, z, r } = geometryOf(p);
      const material = createWaterMaterial(this.ctx, { waves: shared.uWaves.value, field, level: p.y });
      const u = material.uniforms;
      material.name = 'garden-pond';
      u.uFieldOn.value = 1;
      u.uBodyCanal.value = new Color(...BODY);
      u.uBank.value = new Color(...BANK);
      u.uWindDir = shared.uWindDir;
      u.uWindDir2 = shared.uWindDir2;
      u.uIce = shared.uIce;
      u.uLampsOn = shared.uLampsOn;
      u.uFlow.value.set(0, 0);
      u.uLeaves = this.leaves;
      material.fragmentShader = material.fragmentShader
        .replace('uniform vec3 uFoam;', 'uniform vec3 uFoam;\nuniform float uLeaves;')
        .replace('gl_FragColor = vec4(col, 1.0);', `${LEAVES}\n  gl_FragColor = vec4(col, 1.0);`);
      const mesh = new Mesh(g, material);
      mesh.name = `pond:${p.id}`;
      mesh.position.set(x, p.y, z);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      // over the city's plane, which lies deeper: drawn before it, so that it hides it
      mesh.renderOrder = 49;
      mesh.userData.noWaterReflection = true;
      const reflection = new WaterReflection(this.ctx, p.y);
      reflection.distance = MIRROR_REACH;
      const seen = new WaterVisibility();
      const e = { mesh, material, reflection, seen, x, z, r, y: p.y, wanted: false };
      mesh.onBeforeRender = (renderer, scene, camera) => {
        if (camera !== this.ctx.camera) return;
        if (e.wanted) {
          e.wanted = false;
          reflection.render(renderer, scene, camera, mesh);
        }
        seen.begin(renderer);
      };
      mesh.onAfterRender = (renderer, scene, camera) => {
        if (camera === this.ctx.camera) seen.end();
      };
      this.parent.add(mesh);
      this.list.push(e);
    }
  }

  /** Every frame. */
  update(dt, cam, day) {
    if (!this.specs.length) return;
    const water = this.ctx.world.water;
    if (!this._made) {
      if (!water || !water.material) return;
      this._make(water);
    }
    this.leaves.value = pondLeaves(day);
    const settings = this.ctx.settings;
    const mirror = !!settings.get('water.reflections');
    for (const e of this.list) {
      const d = Math.hypot(cam.x - e.x, cam.z - e.z);
      e.mesh.visible = d < FAR;
      if (!e.mesh.visible) continue;
      const u = e.material.uniforms;
      // sheltered by hedges and trees on every side
      u.uWindAmp.value = 0.3 * water.material.uniforms.uWindAmp.value;
      setWaterFeatures(e.material, { detail: !!settings.get('water.detail'), reflection: mirror, ice: water.ice > 0.001 });
      e.seen.update(dt);
      const h = cam.y - e.y;
      const near = Math.hypot(Math.max(0, d - e.r), h);
      const on = mirror && h > 0.05 && e.seen.hiddenFor < HOLD ? Math.min(1, Math.max(0, (MIRROR_NEAR - near) / FADE)) : 0;
      e.wanted = on > 0;
      u.uReflOn.value = on;
      if (on > 0) {
        e.reflection.scale = settings.get('water.reflectionScale');
        u.uRefl.value = e.reflection.texture;
        u.uReflMatrix.value = e.reflection.matrix;
        const fovY = (this.ctx.camera.fov * Math.PI) / 180;
        u.uReflDistort.value.set(1 / (fovY * this.ctx.camera.aspect), 1 / fovY);
      }
    }
  }

  dispose() {
    for (const e of this.list) {
      this.parent.remove(e.mesh);
      e.mesh.geometry.dispose();
      e.material.dispose();
      e.reflection.dispose();
      e.seen.dispose();
    }
    this.list.length = 0;
    if (this._field) this._field.dispose();
  }
}
