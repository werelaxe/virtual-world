/**
 * The drawbridges at run time (main thread, part of the `bridges` system): the leaves as objects that turn about
 * their pivot axes as the timetable says, and everything that has to agree with them.
 *
 * - **Leaves.** One mesh per leaf (leaf.js, built once in a worker at start: 14 leaves, about 22 thousand
 *   triangles in all), under a group at the pivot point that is turned about the axis across the bridge by
 *   `opening(name) * raisedAngle(name)`. Down, a leaf is drawn with the bridge stone material and lit like the fixed deck
 *   beside it; raised, with the leaf material (leafShader.js: its own lamps and the floodlight from below). A leaf
 *   is drawn while its tile is shown at near or mid level, and, raised, out to `bridges.leafDistance` over the far
 *   level, whose painted deck is cut open under it. One draw call per leaf in view.
 * - **What is bolted to a leaf.** Railing bays, posts and lamp columns of the leaf are a source of the shared
 *   railing kit, laid out with the leaf down; the kit's materials, the street decals of the roads system and the
 *   overhead wires carry `leafCarryExt`, which turns every piece inside the volume of a raised leaf with it. No
 *   draw call is added and nothing is rebuilt while a leaf moves.
 * - **Ground and collision.** While a leaf is not down, the baked deck under it is holed (a ring added to the
 *   deck polygons of the ground lookup, taken out again when the leaf is down), the parapet walls of the ground
 *   along it are switched off, and the leaf itself is walkable triangles and wall segments that are moved in place
 *   every frame: the ground under the feet is the raised roadway at every angle, a flight into the leaf stops at
 *   it, and under and between the leaves the way is free. Down, the leaf has the collision of its railings.
 * - **Player.** A barrier wall across the deck 14 m before each pivot from five minutes before the leaves start to
 *   rise (bodies inside can still leave). Whoever stands on a leaf when it starts is carried up while the slope is
 *   gentle and from `SLIDE_FROM` on slides down the roadway to the pivot and is set down on the fixed deck behind
 *   the pit: nobody is left standing on a rising leaf, and the timetable never waits (`moveWalker`). The tail and
 *   the open pit behind the pivot put him back onto the deck in the same way.
 * - **Barriers and lights.** Booms over each half of the roadway and gates over the footways (one instanced
 *   mesh for the city), flashing red signals on their posts, red lights on the free ends of raised leaves, pier
 *   lights for the ships (red, green while the span is fully open): one instanced mesh of small glowing spheres.
 * - **Events and sound.** `bridges:draw` `{ name, phase }` with phase `warning` | `rising` | `open` | `lowering`
 *   | `down`. Sound goes through guarded lookups of existing names only (see `SOUNDS`).
 */
import { Group, Mesh, InstancedMesh, BoxGeometry, OctahedronGeometry, MeshBasicMaterial, MeshLambertMaterial, Matrix4, Vector3, Color, BufferAttribute, DynamicDrawUsage } from 'three';
import { geometryFromMeshData } from '../meshdata.js';
import { buildItemGrid } from '../geom/grid.js';
import { tileNum } from '../query.js';
import { closestOnPolyline } from '../../core/geo.js';
import { extendMaterial } from '../../core/shader.js';
import { cityDraw, drawOpening, drawClosed } from './schedule.js';
import { drawLeaves, leafRest, leafDepth, leafPlan, leafHeightAt, PIT_DEPTH } from './draw.js';
import { barrierLines } from './leaf.js';
import { drawUniforms, leafCarryExt, gapCutExt, createLeafMaterial, MAX_CARRIED, MAX_GAPS } from './leafShader.js';

/** Slope from which a walker slides off a rising leaf, radians (about 12 degrees) [E]. */
export const SLIDE_FROM = 0.21;
/** A walker whose roadway rises by more than this in one frame (a jump of the clock) is set down on firm ground, metres. */
const JUMP_RISE = 0.3;
/** Foreign things on a leaf are carried by the shader within this distance of the camera, metres. */
const CARRY_RANGE = 3000;
/** Ground, collision, booms and lights are kept up to date within this distance of the camera, metres. */
const NEAR_RANGE = 1500;
/** Strength of the baked lamp light and of the floodlight in the leaf material (estimates, tuned on pictures). */
const LAMP_GAIN = 1.0;
const LAMP_UP = 1.6;
const FLOOD_GAIN = 1.0;
/** How far the lamps of a leaf are out of the ground light map, by its opening: gone at `MASK_AT`, in steps. */
const MASK_AT = 0.3;
const MASK_STEPS = 6;
/** The warning signal sounds for this long when the barriers close and again before the leaves rise, hours. */
const BELL_TIME = 30 / 3600;
/** Seconds a boom takes to come down or go up. */
const BOOM_TIME = 6;
/** Radians a raised boom stands from the horizontal. */
const BOOM_UP = 1.4;

/**
 * Sounds asked from `ctx.audio` when it knows one of the names (first hit wins). Nothing is defined here.
 * `bridge.*` are the names wanted from the audio lane; the others exist today and stand in.
 */
const SOUNDS = {
  bell: ['bridge.bell', 'tram.bell'],
  motor: ['bridge.machinery'],
  lock: ['bridge.lock'],
};

const _v = new Vector3();
const _pl = { a: 0, c: 0 };
const _m = new Matrix4();
const _c = new Color();
const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };

function defineSettings(settings) {
  settings.define({
    key: 'bridges.leafDistance',
    label: 'Дальность разведённых мостов',
    description: 'До этого расстояния видны поднятые крылья разводных мостов (ночью, в навигацию)',
    category: 'Вода',
    type: 'range',
    min: 1000,
    max: 12000,
    step: 500,
    unit: 'м',
    default: 6000,
    presets: { low: 2500, medium: 4000, high: 6000, ultra: 10000 },
  });
}

/** A unit boom: 1 m long along +x from the hinge, red and white stripes. */
export function boomGeometry() {
  // no shared vertices: the stripes meet in a hard edge instead of running into each other
  const box = new BoxGeometry(1, 0.1, 0.07, 10, 1, 1);
  const g = box.toNonIndexed();
  box.dispose();
  g.translate(0.5, 0, 0);
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  // a triangle has the colour of the stripe its centre lies in
  const red = [0.55, 0.03, 0.03];
  const white = [0.8, 0.8, 0.78];
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const c = Math.floor(Math.min(0.999, Math.max(0, cx)) * 10) % 2 === 0 ? red : white;
    for (let k = 0; k < 3; k++) col.set(c, (t + k) * 3);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

/**
 * A ring clipped to a convex polygon (Sutherland-Hodgman). A concave ring can come out with coincident edges
 * along the clip boundary, which an even-odd point test does not mind.
 * @param {ArrayLike<number>} ring flat x, y @param {ArrayLike<number>} clip flat x, y, convex, any winding
 * @returns {Float32Array|null}
 */
export function clipRingToConvex(ring, clip) {
  let area = 0;
  const m = clip.length;
  for (let i = 0, j = m - 2; i < m; j = i, i += 2) area += clip[j] * clip[i + 1] - clip[i] * clip[j + 1];
  const sign = area >= 0 ? 1 : -1;
  let cur = Array.from(ring);
  for (let i = 0, j = m - 2; i < m && cur.length >= 6; j = i, i += 2) {
    const ax = clip[j];
    const ay = clip[j + 1];
    const ex = clip[i] - ax;
    const ey = clip[i + 1] - ay;
    const out = [];
    const n = cur.length;
    let px = cur[n - 2];
    let py = cur[n - 1];
    let pd = sign * (ex * (py - ay) - ey * (px - ax));
    for (let k = 0; k < n; k += 2) {
      const qx = cur[k];
      const qy = cur[k + 1];
      const qd = sign * (ex * (qy - ay) - ey * (qx - ax));
      if (pd >= 0 !== qd >= 0) {
        const t = pd / (pd - qd);
        out.push(px + (qx - px) * t, py + (qy - py) * t);
      }
      if (qd >= 0) out.push(qx, qy);
      px = qx;
      py = qy;
      pd = qd;
    }
    cur = out;
  }
  return cur.length >= 6 ? Float32Array.from(cur) : null;
}

/**
 * What a leaf that is not down does to somebody on foot, in place: from `SLIDE_FROM` on he slides down the roadway
 * towards the pivot, faster as it gets steeper, and is set down on the fixed deck behind the pit; whoever stands on
 * the tail behind the pivot as it goes down, or steps into the open pit, is set down there too.
 * @param {import('./draw.js').Leaf} leaf @param {number} angle radians
 * @param {{x: number, y: number, z: number}} pos his feet, world metres (changed)
 * @param {number} dt seconds @param {number} [curb] @param {number} [before] angle of the leaf a frame ago
 * @returns {0|1|2} 0: not on the leaf, or riding it while it is gentle; 1: moved; 2: set down on the fixed deck
 */
export function moveWalker(leaf, angle, pos, dt, curb = 0.15, before = angle) {
  if (!(angle > 0)) return 0;
  leafPlan(leaf, pos.x, pos.z, _pl);
  const c = _pl.c;
  if (Math.abs(c) > leaf.hw || _pl.a < -leaf.tail - 0.05 || _pl.a > leaf.len + 1) return 0;
  const setDown = () => {
    const a = -leaf.tail - 1.4;
    pos.x = leaf.px + leaf.dx * a - leaf.dz * c;
    pos.z = leaf.pz + leaf.dz * a + leaf.dx * c;
    pos.y = leaf.py + leafRest(leaf, a, curb);
    return 2;
  };
  if (angle > before) {
    // the clock was moved, or runs fast: the roadway is gone from under him within one frame
    const y0 = leafHeightAt(leaf, pos.x, pos.z, before, curb);
    if (Number.isFinite(y0) && Math.abs(pos.y - y0) < 0.9) {
      const y1 = leafHeightAt(leaf, pos.x, pos.z, angle, curb);
      if (Number.isFinite(y1) ? y1 - y0 > JUMP_RISE : angle - before > 0.02) return setDown();
    }
  }
  if (_pl.a < 0.4 && leaf.tail > 0) {
    // the tail and the pit: gone from under the feet once it is lower than a step
    const h = pos.y - leaf.py;
    return h < (angle < SLIDE_FROM ? -0.7 : 0.6) && h > -PIT_DEPTH - 1 ? setDown() : 0;
  }
  if (angle < SLIDE_FROM) {
    // he rides; the free end draws in as it rises: it takes along whoever stands on its very edge
    const toe = leaf.len * Math.cos(angle) - 0.5;
    if (_pl.a <= toe) return 0;
    const x = leaf.px + leaf.dx * toe - leaf.dz * c;
    const z = leaf.pz + leaf.dz * toe + leaf.dx * c;
    const h = leafHeightAt(leaf, x, z, angle, curb);
    if (!(Math.abs(pos.y - h) < 0.9)) return 0;
    pos.x = x;
    pos.y = h;
    pos.z = z;
    return 1;
  }
  const y = leafHeightAt(leaf, pos.x, pos.z, angle, curb);
  if (!Number.isFinite(y) || Math.abs(pos.y - y) > 0.8) return 0;
  const v = 2.5 + 16 * (angle - SLIDE_FROM);
  if (_pl.a - v * dt <= 0.4) return setDown();
  pos.x -= leaf.dx * v * dt;
  pos.z -= leaf.dz * v * dt;
  const y2 = leafHeightAt(leaf, pos.x, pos.z, angle, curb);
  if (Number.isFinite(y2)) pos.y = y2;
  return 1;
}

export class DrawBridges {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {Object} railings the shared railing set (embankments/railings.js)
   */
  constructor(ctx, railings) {
    this.ctx = ctx;
    this.railings = railings;
    this.tiles = ctx.world.tiles;
    this.T = ctx.city.tileSize;
    this.curb = ctx.city.curbHeight;
    this.waterLevel = ctx.city.waterLevel;
    defineSettings(ctx.settings);
    this.distance = ctx.settings.get('bridges.leafDistance');
    this._off = [ctx.settings.onChange('bridges.leafDistance', (v) => (this.distance = v))];
    this.u = drawUniforms(ctx.env);
    // the leaf material is a copy of the stone material as it is now; the kit materials are extended after it
    this.leafMaterial = createLeafMaterial(railings.stone, ctx.env);
    this._extended = new WeakSet();
    this._carry(railings.stone, true);
    this._carry(railings.iron, true);
    for (const m of railings._materials || []) this._carry(m, true);
    this._sweep = 0;

    this.root = new Group();
    this.root.name = 'drawbridges';
    this.root.matrixAutoUpdate = false;
    ctx.scene.add(this.root);

    /** @type {Array<Object>} */
    this.bridges = [];
    /** @type {Array<Object>} every leaf state */
    this.leaves = [];
    let nBooms = 0;
    let nLights = 0;
    for (const span of cityDraw().spans) {
      const frames = drawLeaves(span.name, this.curb, this.waterLevel);
      if (!frames.length || !cityDraw().decks[span.name]) continue;
      const b = {
        name: span.name,
        span,
        cx: (span.x0 + span.x1) / 2,
        cz: (span.z0 + span.z1) / 2,
        half: Math.hypot(span.x1 - span.x0, span.z1 - span.z0) / 2,
        leaves: [],
        lines: barrierLines(span.name, this.curb, this.waterLevel),
        opening: 0,
        closed: false,
        boom: 0,
        phase: 'down',
        dist: Infinity,
        barrierOn: false,
        loop: null,
        bellAt: 0,
        dim: 0,
      };
      for (const leaf of frames) {
        const st = {
          leaf,
          bridge: b,
          id: `${span.name}:${leaf.k}`,
          group: new Group(),
          mesh: null,
          data: null,
          angle: -1,
          before: -1,
          axis: new Vector3(-leaf.dz, 0, leaf.dx),
          up: false,
          walk: null,
          tris: null,
          triGrid: null,
          segs: null,
          segGrid: null,
          downSegs: null,
          downGrid: null,
          holes: [],
          muted: [],
          storeVersion: -1,
        };
        st.group.position.set(leaf.px, leaf.py, leaf.pz);
        st.group.matrixAutoUpdate = false;
        st.group.updateMatrix();
        st.group.visible = false;
        this.root.add(st.group);
        b.leaves.push(st);
        this.leaves.push(st);
        nLights += 2 + 2; // tips, pier lights
      }
      for (const line of b.lines) {
        nBooms += line.booms.length;
        nLights += 2 * line.booms.filter((q) => q.road).length;
        this._barrierSolids(b, line);
      }
      this.bridges.push(b);
    }

    // booms and lights: one instanced mesh each for the whole city
    this.boomMaterial = new MeshLambertMaterial({ vertexColors: true });
    this.boomMaterial.name = 'bridge-boom';
    this.booms = new InstancedMesh(boomGeometry(), this.boomMaterial, Math.max(1, nBooms));
    this.booms.name = 'bridge-booms';
    this.booms.instanceMatrix.setUsage(DynamicDrawUsage);
    this.booms.frustumCulled = false;
    this.booms.castShadow = false;
    this.booms.count = 0;
    this.booms.visible = false;
    this.root.add(this.booms);
    this.lightMaterial = new MeshBasicMaterial({ color: 0xffffff });
    this.lightMaterial.name = 'bridge-lights';
    this.lightMaterial.userData.lampLight = false;
    this.lights = new InstancedMesh(new OctahedronGeometry(1, 1), this.lightMaterial, Math.max(1, nLights));
    this.lights.name = 'bridge-lights';
    this.lights.instanceMatrix.setUsage(DynamicDrawUsage);
    this.lights.setColorAt(0, _c.setRGB(0, 0, 0));
    this.lights.instanceColor.setUsage(DynamicDrawUsage);
    this.lights.frustumCulled = false;
    this.lights.castShadow = false;
    this.lights.count = 0;
    this.lights.visible = false;
    this.root.add(this.lights);

    this.stats = { leaves: this.leaves.length, built: 0, shown: 0, raised: 0, carried: 0, triangles: 0, booms: 0, lights: 0, buildMs: 0 };
    this._time = 0;
    this._disposed = false;
    /**
     * For pictures and debugging only: a number 0..1 holds every leaf at that opening whatever the clock says
     * (`ctx.world.bridges.opening()` still answers by the timetable); null follows the timetable.
     * @type {number|null}
     */
    this.debugOpening = null;
    this._maskOn = null;
    /** What is left of the ground light of a lamp at a world point (`LampLight.setMask`). */
    this._maskAt = (x, z) => {
      for (const b of this.bridges) {
        if (!b.dim || Math.abs(x - b.cx) + Math.abs(z - b.cz) > 120) continue;
        for (const st of b.leaves) {
          leafPlan(st.leaf, x, z, _pl);
          if (_pl.a > 0 && _pl.a < st.leaf.len + 0.01 && Math.abs(_pl.c) < st.leaf.hw + 1) return 1 - b.dim / MASK_STEPS;
        }
      }
      return 1;
    };
    this.ready = this._build();
  }

  /** Build every leaf in the workers. */
  async _build() {
    const jobs = this.leaves.map(async (st) => {
      try {
        const res = await this.ctx.workers.call('drawbridge.leaf', { name: st.leaf.name, k: st.leaf.k, curbHeight: this.curb, waterLevel: this.waterLevel });
        if (this._disposed || !res || !res.mesh) return;
        this._adopt(st, res);
      } catch (err) {
        console.warn(`[bridges] leaf ${st.id}:`, err && err.message);
      }
    });
    await Promise.all(jobs);
  }

  _adopt(st, res) {
    const leaf = st.leaf;
    st.data = res;
    const mesh = new Mesh(geometryFromMeshData(res.mesh, { aEmb: 3, aLeaf: 2 }), this.railings.stone);
    mesh.name = `leaf ${st.id}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    st.mesh = mesh;
    st.group.add(mesh);
    this.stats.built++;
    this.stats.triangles += res.mesh.triangles;
    this.stats.buildMs += res.stats.ms || 0;
    this.railings.setSource(`leaf:${st.id}`, { ox: leaf.px, oz: leaf.pz, bays: res.bays, posts: res.posts, group: 'bridge' });

    // collision of the railings while the leaf is down: both edges, blocking from the deck
    const w = leaf.hw - 0.12;
    const y0 = leaf.py - 0.5;
    const y1 = leaf.py + Math.max(leafRest(leaf, leaf.len, this.curb), leafRest(leaf, leaf.len / 2, this.curb), 0) + 1.1;
    const L = (a, c) => [leaf.dx * a - leaf.dz * c, leaf.dz * a + leaf.dx * c];
    const down = [];
    {
      const p0 = L(leaf.len, w);
      const p1 = L(0, w);
      down.push(p0[0], p0[1], p1[0], p1[1], y0, y1);
      const q0 = L(0, -w);
      const q1 = L(leaf.len, -w);
      down.push(q0[0], q0[1], q1[0], q1[1], y0, y1);
    }
    st.downSegs = new Float32Array(down);
    st.downGrid = buildItemGrid(st.downSegs, 2, 6, 0, 1, 2, 2, 8);

    // the raised leaf: walkable triangles (moved in place), the floor of the pit, and wall segments along the leaf
    const nw = res.walk.length / 9;
    const pit = leaf.tail > 0 ? 2 : 0;
    st.walk = res.walk;
    st.tris = new Float32Array((nw + pit) * 9);
    if (pit) {
      const o = nw * 9;
      const y = leaf.py - PIT_DEPTH;
      const A = L(-leaf.tail, -leaf.hw);
      const B = L(0, -leaf.hw);
      const C = L(0, leaf.hw);
      const D = L(-leaf.tail, leaf.hw);
      st.tris.set([A[0], y, A[1], B[0], y, B[1], C[0], y, C[1], A[0], y, A[1], C[0], y, C[1], D[0], y, D[1]], o);
    }
    this._moveTris(st, 0);
    const slices = Math.max(4, Math.ceil(leaf.len / 1.6));
    st.slices = slices;
    st.segs = new Float32Array(slices * 2 * 6);
    this._moveSegs(st, 0);
    // one cell over the footprint of the leaf down: whatever the angle, every item is in it
    const span = (arr, stride, n, ox, oz, points, step) => {
      let lo = Infinity;
      let hi = -Infinity;
      let lz = Infinity;
      let hz = -Infinity;
      for (let k = 0; k < n; k++) {
        for (let q = 0; q < points; q++) {
          const x = arr[k * stride + ox + q * step];
          const z = arr[k * stride + oz + q * step];
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
          lz = Math.min(lz, z);
          hz = Math.max(hz, z);
        }
      }
      return Math.max(hi - lo, hz - lz) + 1;
    };
    st.triGrid = buildItemGrid(st.tris, nw + pit, 9, 0, 2, 3, 3, span(st.tris, 9, nw + pit, 0, 2, 3, 3));
    st.segGrid = buildItemGrid(st.segs, slices * 2, 6, 0, 1, 2, 2, span(st.tris, 9, nw + pit, 0, 2, 3, 3) + 8);
    // the wall grid must cover the whole footprint whatever the angle: anchor it on the triangles' box
    st.segGrid.minX = st.triGrid.minX - 4;
    st.segGrid.minZ = st.triGrid.minZ - 4;
    st.angle = -1; // apply the state on the next update
  }

  /** Walkable triangles of a leaf at an angle, metres from the pivot (x, z) and world y; no allocation. */
  _moveTris(st, angle) {
    const leaf = st.leaf;
    const cs = Math.cos(angle);
    const sn = Math.sin(angle);
    const w = st.walk;
    const t = st.tris;
    for (let i = 0; i < w.length; i += 3) {
      const a = w[i];
      const h = w[i + 1];
      const c = w[i + 2];
      const a2 = a * cs - h * sn;
      t[i] = leaf.dx * a2 - leaf.dz * c;
      t[i + 1] = leaf.py + a * sn + h * cs;
      t[i + 2] = leaf.dz * a2 + leaf.dx * c;
    }
  }

  /**
   * Wall segments of a raised leaf: per slice along the leaf one wall on the deck side (stops what comes from the
   * bank) and one on the underside (stops what comes from the river). A slice is lower than a step while the leaf
   * is nearly down, so the walls only bite once the leaf is steep.
   */
  _moveSegs(st, angle) {
    const leaf = st.leaf;
    const cs = Math.cos(angle);
    const sn = Math.sin(angle);
    const n = st.slices;
    const s = st.segs;
    const w = leaf.hw;
    for (let i = 0; i < n; i++) {
      const q0 = (leaf.len * i) / n;
      const q1 = (leaf.len * (i + 1)) / n;
      const r0 = leafRest(leaf, q0, this.curb);
      const r1 = leafRest(leaf, q1, this.curb);
      // deck side: normal towards the bank (-u): direction +k
      const at = q0 * cs - r0 * sn;
      let o = i * 12;
      s[o] = leaf.dx * at + leaf.dz * w;
      s[o + 1] = leaf.dz * at - leaf.dx * w;
      s[o + 2] = leaf.dx * at - leaf.dz * w;
      s[o + 3] = leaf.dz * at + leaf.dx * w;
      s[o + 4] = leaf.py + q0 * sn + r0 * cs - 0.2;
      s[o + 5] = leaf.py + q1 * sn + r1 * cs;
      // underside: normal towards the river (+u): direction -k
      const d1 = leafDepth(leaf, q1);
      const au = q1 * cs - (r1 - d1) * sn;
      o += 6;
      s[o] = leaf.dx * au - leaf.dz * w;
      s[o + 1] = leaf.dz * au + leaf.dx * w;
      s[o + 2] = leaf.dx * au + leaf.dz * w;
      s[o + 3] = leaf.dz * au - leaf.dx * w;
      s[o + 4] = leaf.py + q0 * sn + (r0 - leafDepth(leaf, q0)) * cs - 0.2;
      s[o + 5] = leaf.py + q1 * sn + (r1 - d1) * cs;
    }
  }

  /** The wall of a barrier line (added to the collision while the span is closed). */
  _barrierSolids(b, line) {
    const l = line.leaf;
    const w = l.hw + 0.4;
    const L = (a, c) => [l.dx * a - l.dz * c, l.dz * a + l.dx * c];
    // normal = out * u: for +u the direction is -k, for -u it is +k
    const p0 = L(line.a, line.out > 0 ? w : -w);
    const p1 = L(line.a, line.out > 0 ? -w : w);
    line.segs = new Float32Array([p0[0], p0[1], p1[0], p1[1], line.y - 0.6, line.y + 2.6]);
    line.grid = buildItemGrid(line.segs, 1, 6, 0, 1, 2, 2, 8);
    line.id = `barrier:${b.name}:${b.lines.indexOf(line)}:${line.a > 0 ? 1 : 0}:${l.k}`;
  }

  /** Extend a foreign material with the carry extension, once. */
  _carry(material, instance) {
    if (!material || this._extended.has(material)) return;
    this._extended.add(material);
    try {
      extendMaterial(material, leafCarryExt(this.ctx.env, instance, !!material.emissive));
    } catch (err) {
      console.warn('[bridges] carry extension:', err && err.message);
    }
  }

  /** Materials of systems that come up later: street decals, wires, the far ground. */
  _adoptForeign() {
    const w = this.ctx.world;
    if (w.roads && w.roads.material) this._carry(w.roads.material, false);
    if (w.wires && w.wires.batches) for (const b of w.wires.batches) if (b && b.material) this._carry(b.material, false);
    // the poles the contact wires are anchored at beside the joints (wires/joints.js)
    if (w.wires && w.wires.poles) this._carry(w.wires.poles.material, true);
    // the mapped guard rails and fences on the decks (Blagoveshchensky: three rows of guard rail along the roadway)
    if (w.barriers && w.barriers.root) w.barriers.root.traverse((o) => o.isInstancedMesh && this._carry(o.material, true));
    if (w.far && w.far.root && !this._farDone) {
      w.far.root.traverse((o) => {
        const m = o.isMesh ? o.material : null;
        if (m && m.name === 'far-ground' && !this._extended.has(m)) {
          this._extended.add(m);
          extendMaterial(m, gapCutExt(this.ctx.env));
          this._farDone = true;
        }
      });
    }
  }

  /**
   * Height of the deck at a point of a leaf as it lies when it is down, or null off the leaves and where the leaf is
   * down anyway (`ctx.world.ground` has the deck then). For things that are set on the deck once, whatever the hour
   * at which their tile happens to load: the ground of a raised leaf is up in the air, or the river bed.
   * @param {number} x @param {number} z world @returns {number|null}
   */
  restAt(x, z) {
    for (const st of this.leaves) {
      if (!st.up) continue;
      const leaf = st.leaf;
      leafPlan(leaf, x, z, _pl);
      if (_pl.a < -leaf.tail || _pl.a > leaf.len || Math.abs(_pl.c) > leaf.hw) continue;
      return leaf.py + leafRest(leaf, _pl.a, this.curb);
    }
    return null;
  }

  /** Angle of a leaf now, radians (0 while down). @param {string} name @param {number} [k] */
  angleOf(name, k = 0) {
    const b = this.bridges.find((q) => q.name === name);
    const st = b && b.leaves[k];
    return st && st.angle > 0 ? st.angle : 0;
  }

  update(dt) {
    const ctx = this.ctx;
    const env = ctx.env;
    const cam = ctx.camera.position;
    this._time += dt;
    this._sweep -= dt;
    if (this._sweep <= 0) {
      this._sweep = 1.2;
      this._adoptForeign();
    }
    const lampsOn = env.uniforms.uLampsOn ? env.uniforms.uLampsOn.value || 0 : 0;

    const store = this.tiles.query;
    let shown = 0;
    let raised = 0;
    let nearAny = false;
    let gaps = 0;
    for (const b of this.bridges) {
      const forced = this.debugOpening !== null && this.debugOpening >= 0;
      const o = forced ? Math.min(1, this.debugOpening) : drawOpening(b.name, env.time, env.dayOfYear);
      const closed = forced ? true : drawClosed(b.name, env.time, env.dayOfYear);
      const angle = b.span.angle * o;
      b.dist = Math.hypot(cam.x - b.cx, cam.z - b.cz);
      const near = b.dist < NEAR_RANGE;
      if (near) nearAny = true;
      this._phase(b, o, closed, dt, near);
      b.opening = o;
      b.closed = closed;
      // the far ground is cut open under a raised span
      if (o > 0.02 && gaps < MAX_GAPS) {
        const l0 = b.leaves[0].leaf;
        this.u.uDrawGapA.value[gaps].set(b.cx, b.cz, l0.dx, l0.dz);
        this.u.uDrawGapB.value[gaps].set(b.half + 0.5, l0.hw + 0.6, 0, 0);
        gaps++;
      }
      for (const st of b.leaves) {
        if (!st.mesh) continue;
        const leaf = st.leaf;
        const tileShown = this.tiles.isShown(Math.floor(leaf.px / this.T), Math.floor(-leaf.pz / this.T));
        const vis = tileShown || (angle > 0 && b.dist < this.distance);
        if (st.group.visible !== vis) st.group.visible = vis;
        if (vis) shown++;
        if (angle > 0) raised++;
        st.before = st.angle < 0 ? angle : st.angle;
        if (angle !== st.angle) {
          const was = st.angle;
          st.angle = angle;
          st.group.quaternion.setFromAxisAngle(st.axis, angle);
          st.group.updateMatrix();
          st.group.matrixWorldNeedsUpdate = true;
          if (angle > 0 !== was > 0 || was < 0) st.mesh.material = angle > 0 ? this.leafMaterial : this.railings.stone;
          if (st.up) {
            this._moveTris(st, angle);
            this._moveSegs(st, angle);
          }
        }
        // ground and collision follow the leaf near the player
        const wantUp = angle > 0 && near;
        if (wantUp !== st.up || (st.up && st.storeVersion !== store.version) || st.downOn === undefined || (!wantUp && st.downOn !== (angle === 0 && near))) {
          this._setGround(st, wantUp, angle === 0 && near);
        }
      }
      // the barrier wall
      const wantBarrier = closed && near;
      if (wantBarrier !== b.barrierOn) {
        b.barrierOn = wantBarrier;
        for (const line of b.lines) {
          if (wantBarrier) store.addSolids(line.id, line.leaf.px, line.leaf.pz, line.segs, line.grid, null, null);
          else store.removeSolids(line.id);
        }
      }
    }
    this.u.uDrawGapN.value = gaps;
    this._lampMask();
    // a standing leaf shows its roadway to the embankments: the light of its lamps counts for more there than on
    // the level deck (an estimate for the picture); the nearest bridge decides, the others are too far to tell
    let nearest = null;
    for (const b of this.bridges) if (!nearest || b.dist < nearest.dist) nearest = b;
    const up = nearest ? Math.min(1, Math.max(0, (nearest.opening - 0.02) / 0.5)) : 0;
    // in the dusk the lamps count for less (atmosphere.js `lampAdapt`)
    const lit = lampsOn * (Number.isFinite(env.lampAdapt) ? env.lampAdapt : 1);
    this.u.uLeafLight.value.set(lit * LAMP_GAIN * (1 + LAMP_UP * up * up * (3 - 2 * up)), lit * FLOOD_GAIN, 0, 0);
    this._carried(cam);
    this._fixtures(cam, nearAny, lampsOn);
    this._player(dt);
    this.stats.shown = shown;
    this.stats.raised = raised;
  }

  /** Phase changes of a bridge: events, sound, the booms. */
  _phase(b, o, closed, dt, near) {
    let phase = 'down';
    if (o >= 1) phase = 'open';
    else if (o > 0) phase = o >= b.opening ? 'rising' : 'lowering';
    else if (closed) phase = 'warning';
    if (o > 0 && o < 1 && o === b.opening) phase = b.phase === 'lowering' ? 'lowering' : 'rising';
    b.boom = this.debugOpening !== null ? (closed ? 1 : 0) : this._boomAt(b.name, closed);
    if (phase !== b.phase) {
      const from = b.phase;
      b.phase = phase;
      this.ctx.events.emit('bridges:draw', { name: b.name, phase, from });
      if (near) this._sound(b, phase, from);
    }
    // the warning bell at the barriers, and the machinery while the leaves move
    const A = this.ctx.audio;
    if (!A || typeof A.has !== 'function') return;
    if (near && phase === 'warning' && b.dist < 400 && this._bellNow(b.name)) {
      b.bellAt -= dt;
      if (b.bellAt <= 0) {
        const name = SOUNDS.bell.find((n) => A.has(n));
        // the buzzer of life.md 11 beats twice a second; the bell that stands in for it needs more air
        b.bellAt = name === SOUNDS.bell[0] ? 0.5 : 1.1;
        const line = b.lines[0];
        if (name && line) A.playAt(name, _v.set(line.leaf.px, line.y + 2.2, line.leaf.pz), { gain: 0.5 });
      }
    }
    const moving = near && (phase === 'rising' || phase === 'lowering') && b.dist < 600;
    if (moving && !b.loop) {
      const name = SOUNDS.motor.find((n) => A.has(n));
      if (name && typeof A.loopOn === 'function') b.loop = A.loopOn(name, { x: b.cx, y: b.leaves[0].leaf.py, z: b.cz }, { gain: 0.7 });
    } else if (!moving && b.loop) {
      if (typeof b.loop.stop === 'function') b.loop.stop();
      b.loop = null;
    }
  }

  /** Whether the warning signal sounds: for `BELL_TIME` as the barriers close, and just before the leaves rise. */
  _bellNow(name) {
    const { time, dayOfYear } = this.ctx.env;
    return !drawClosed(name, time - BELL_TIME, dayOfYear) || drawOpening(name, time + BELL_TIME, dayOfYear) > 0;
  }

  /** The lamps of a leaf leave the ground light map as it rises: they turn with it and no longer light the river. */
  _lampMask() {
    const LL = this.ctx.world.lampLight;
    if (!LL || typeof LL.setMask !== 'function') return;
    let changed = LL !== this._maskOn;
    for (const b of this.bridges) {
      const dim = Math.min(MASK_STEPS, Math.ceil((b.opening / MASK_AT) * MASK_STEPS - 1e-9));
      if (dim !== b.dim) changed = true;
      b.dim = dim;
    }
    if (!changed) return;
    this._maskOn = LL;
    LL.setMask(this._maskAt);
  }

  /**
   * How far the booms are down, 0..1, from the clock alone (a jump of the clock puts them where they belong):
   * they take `BOOM_TIME` seconds from the moment the span closes or opens again.
   */
  _boomAt(name, closed) {
    const env = this.ctx.env;
    const w = BOOM_TIME / 3600;
    if (drawClosed(name, env.time - w, env.dayOfYear) === closed) return closed ? 1 : 0;
    let lo = 0;
    let hi = w;
    for (let k = 0; k < 7; k++) {
      const mid = (lo + hi) / 2;
      if (drawClosed(name, env.time - mid, env.dayOfYear) === closed) lo = mid;
      else hi = mid;
    }
    const f = lo / w;
    return closed ? f : 1 - f;
  }

  _sound(b, phase, from) {
    const A = this.ctx.audio;
    if (!A || typeof A.has !== 'function') return;
    if ((phase === 'open' && from === 'rising') || (phase === 'down' && from === 'lowering') || (phase === 'warning' && from === 'lowering')) {
      const name = SOUNDS.lock.find((n) => A.has(n));
      if (name) A.playAt(name, _v.set(b.cx, b.leaves[0].leaf.py, b.cz), { gain: 0.8 });
    }
  }

  /** The nearest raised leaves go to the shader that carries foreign things. */
  _carried(cam) {
    const P = this.u.uDrawLeafP.value;
    const D = this.u.uDrawLeafD.value;
    const E = this.u.uDrawLeafE.value;
    let n = 0;
    // few leaves: pick the nearest by repeated scan, no sorting, no allocation
    let last = -1;
    while (n < MAX_CARRIED) {
      let best = null;
      let bd = Infinity;
      for (const st of this.leaves) {
        if (!(st.angle > 1e-5)) continue;
        const d = Math.hypot(cam.x - st.leaf.px, cam.z - st.leaf.pz);
        if (d > CARRY_RANGE || d <= last || d >= bd) continue;
        best = st;
        bd = d;
      }
      if (!best) break;
      last = bd;
      const l = best.leaf;
      P[n].set(l.px, l.py, l.pz, best.angle);
      D[n].set(l.dx, l.dz, l.len, l.hw);
      // beyond the free end: the other leaf (never past its pivot), or the fixed deck; behind the tail: the pier
      E[n].set(l.tail, l.k, best.bridge.leaves.length === 2 ? l.len : 30, 30);
      n++;
    }
    this.u.uDrawLeafN.value = n;
    this.stats.carried = n;
  }

  /**
   * Switch the ground and the collision of a leaf between "down" (the baked deck, railing walls) and "up" (a hole
   * in the baked deck, the leaf's own triangles and walls).
   */
  _setGround(st, up, down) {
    const store = this.tiles.query;
    const leaf = st.leaf;
    const T = this.T;
    // the railing walls of the leaf while it is down
    if (down !== !!st.downOn) {
      if (down) store.addSolids(`leafdown:${st.id}`, leaf.px, leaf.pz, st.downSegs, st.downGrid, null, null);
      else store.removeSolids(`leafdown:${st.id}`);
    }
    st.downOn = down;
    if (up !== st.up) {
      if (up) {
        this._moveTris(st, st.angle);
        this._moveSegs(st, st.angle);
        store.addSolids(`leafup:${st.id}`, leaf.px, leaf.pz, st.segs, st.segGrid, st.tris, st.triGrid);
      } else {
        store.removeSolids(`leafup:${st.id}`);
      }
      st.up = up;
    }
    // holes in the baked deck, and the ground's parapet walls along the leaf
    for (const h of st.holes) {
      const at = h.deck.rings.indexOf(h.ring);
      if (at >= 0) h.deck.rings.splice(at, 1);
    }
    st.holes.length = 0;
    for (const m of st.muted) {
      m.segs[m.o + 4] = m.y0;
      m.segs[m.o + 5] = m.y1;
    }
    st.muted.length = 0;
    if (up) {
      const deckL = cityDraw().decks[leaf.name].L;
      const corners = [
        [-leaf.tail, -leaf.hw],
        [leaf.len, -leaf.hw],
        [leaf.len, leaf.hw],
        [-leaf.tail, leaf.hw],
      ].map(([a, c]) => [leaf.px + leaf.dx * a - leaf.dz * c, leaf.pz + leaf.dz * a + leaf.dx * c]);
      let i0 = Infinity;
      let i1 = -Infinity;
      let j0 = Infinity;
      let j1 = -Infinity;
      for (const [x, z] of corners) {
        i0 = Math.min(i0, Math.floor((x - 1) / T));
        i1 = Math.max(i1, Math.floor((x + 1) / T));
        j0 = Math.min(j0, Math.floor((-z - 1) / T));
        j1 = Math.max(j1, Math.floor((-z + 1) / T));
      }
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const e = store.ground.get(tileNum(i, j));
          if (e && e.query && e.query.decks) {
            for (const deck of e.query.decks) {
              if (Math.abs(deck.L - deckL) > 3) continue;
              closestOnPolyline(leaf.px, -leaf.pz, deck.ax, hit);
              if (hit.d > leaf.hw + 12) continue;
              // the part of the deck under the leaf, added as rings of its own: with the even-odd rule of the
              // ground lookup that part is no deck any more, and nothing outside the deck becomes one
              const rect = new Float64Array(8);
              for (let k = 0; k < 4; k++) {
                rect[k * 2] = (corners[k][0] - i * T) * 100;
                rect[k * 2 + 1] = (-corners[k][1] - j * T) * 100;
              }
              const own = deck.rings.length;
              for (let r = 0; r < own; r++) {
                if (deck.rings[r]._leafHole) continue;
                const ring = clipRingToConvex(deck.rings[r], rect);
                if (!ring) continue;
                ring._leafHole = true;
                deck.rings.push(ring);
                st.holes.push({ deck, ring });
              }
            }
          }
          // the parapets of the ground and the mapped guard rails along the leaf (they turn with it in the picture)
          for (const kind of ['g', 'barriers']) {
            const set = store._sets && store._sets.get(`${kind}:${i}_${j}`);
            if (!set || !set.segs) continue;
            const s = set.segs;
            for (let o = 0; o < s.length; o += 6) {
              leafPlan(leaf, set.ox + (s[o] + s[o + 2]) / 2, set.oz + (s[o + 1] + s[o + 3]) / 2, _pl);
              if (_pl.a < 0.3 || _pl.a > leaf.len + 0.3 || Math.abs(_pl.c) > leaf.hw + 1) continue;
              st.muted.push({ segs: s, o, y0: s[o + 4], y1: s[o + 5] });
              s[o + 4] = -1000;
              s[o + 5] = -1001;
            }
          }
        }
      }
    }
    st.storeVersion = store.version;
  }

  /** One small glowing sphere: instance `k` of the lights, bigger with the distance so that it stays a point. */
  _light(k, cam, x, y, z, r, g, b) {
    const s = 0.13 * Math.max(1, Math.min(8, Math.hypot(cam.x - x, cam.y - y, cam.z - z) / 80));
    _m.makeScale(s, s, s);
    _m.setPosition(x, y, z);
    this.lights.setMatrixAt(k, _m);
    this.lights.setColorAt(k, _c.setRGB(r, g, b));
  }

  /** Booms and lights of the bridges near the camera. */
  _fixtures(cam, nearAny, lampsOn) {
    const booms = this.booms;
    const lights = this.lights;
    if (!nearAny) {
      if (booms.visible) booms.visible = false;
      if (lights.visible) lights.visible = false;
      this.stats.booms = this.stats.lights = 0;
      return;
    }
    let nb = 0;
    let nl = 0;
    const blink = Math.floor(this._time * 2) % 2;
    for (const b of this.bridges) {
      if (b.dist >= NEAR_RANGE) continue;
      // angle of the booms from the horizontal
      const cs = Math.cos(BOOM_UP * (1 - b.boom));
      const sn = Math.sin(BOOM_UP * (1 - b.boom));
      for (const line of b.lines) {
        const l = line.leaf;
        for (const bm of line.booms) {
          // hinge at the post, the boom reaching across the deck when down
          const kx = -l.dz * bm.toward;
          const kz = l.dx * bm.toward;
          const hx = l.px + l.dx * line.a - l.dz * bm.c;
          const hz = l.pz + l.dz * line.a + l.dx * bm.c;
          const hy = line.y + 1.0;
          const len = bm.len;
          const e = _m.elements;
          // x axis of the boom: across the deck, lifted by its angle; y axis: perpendicular in that plane
          e[0] = kx * cs * len;
          e[1] = sn * len;
          e[2] = kz * cs * len;
          e[3] = 0;
          e[4] = -kx * sn;
          e[5] = cs;
          e[6] = -kz * sn;
          e[7] = 0;
          // z axis = x cross y, unit: along the bridge
          e[8] = -kz;
          e[9] = 0;
          e[10] = kx;
          e[11] = 0;
          e[12] = hx;
          e[13] = hy;
          e[14] = hz;
          e[15] = 1;
          booms.setMatrixAt(nb++, _m);
          if (bm.road) {
            // two red lamps on the head of the post, flashing in turn while the span is closed
            for (let side = -1; side <= 1; side += 2) {
              const on = b.closed && (side > 0 ? blink === 0 : blink === 1);
              const lx = hx - l.dz * 0.17 * side + l.dx * line.out * 0.16;
              const lz = hz + l.dx * 0.17 * side + l.dz * line.out * 0.16;
              if (on) this._light(nl++, cam, lx, line.y + 2.28, lz, 7, 0.25, 0.12);
              else this._light(nl++, cam, lx, line.y + 2.28, lz, 0.05, 0.004, 0.004);
            }
          }
        }
      }
      for (const st of b.leaves) {
        if (!st.data) continue;
        const l = st.leaf;
        const ang = Math.max(0, st.angle);
        const cs2 = Math.cos(ang);
        const sn2 = Math.sin(ang);
        // red lights on the free end of a leaf that is not down
        if (ang > 0.004) {
          const tp = st.data.tips;
          for (let k = 0; k < tp.length; k += 3) {
            const a2 = tp[k] * cs2 - tp[k + 1] * sn2;
            this._light(nl++, cam, l.px + l.dx * a2 - l.dz * tp[k + 2], l.py + tp[k] * sn2 + tp[k + 1] * cs2, l.pz + l.dz * a2 + l.dx * tp[k + 2], 6, 0.2, 0.1);
          }
        }
        // lights for the ships on the pier, both faces: red, green while the span is fully open
        if (lampsOn > 0.3 || ang > 0) {
          const open = b.opening >= 1;
          for (let side = -1; side <= 1; side += 2) {
            const c = (l.hw + 0.55) * side;
            const x = l.px - l.dx * 0.6 - l.dz * c;
            const z = l.pz - l.dz * 0.6 + l.dx * c;
            if (open) this._light(nl++, cam, x, l.py - 1.3, z, 0.25, 5, 0.9);
            else this._light(nl++, cam, x, l.py - 1.3, z, 5, 0.2, 0.1);
          }
        }
      }
    }
    booms.count = nb;
    booms.visible = nb > 0;
    booms.instanceMatrix.needsUpdate = true;
    lights.count = nl;
    lights.visible = nl > 0;
    lights.instanceMatrix.needsUpdate = true;
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
    this.stats.booms = nb;
    this.stats.lights = nl;
  }

  /** Nobody stays on a steep leaf or in the pit behind it (`moveWalker`). */
  _player(dt) {
    const p = this.ctx.player;
    if (!p || p.mode !== 'walk' || p.attachment || !(dt > 0)) return;
    const pos = p.position;
    for (const st of this.leaves) {
      if (!st.up) continue;
      const did = moveWalker(st.leaf, st.angle, pos, dt, this.curb, st.before);
      if (!did) continue;
      if (did === 2) {
        if (p.velocity) p.velocity.set(0, 0, 0);
        this.ctx.events.emit('bridges:slid', { name: st.leaf.name });
      }
      return;
    }
  }

  dispose() {
    this._disposed = true;
    for (const off of this._off) off();
    if (this._maskOn && this.ctx.world.lampLight === this._maskOn) this._maskOn.setMask(null);
    const store = this.tiles.query;
    for (const st of this.leaves) {
      this._setGround(st, false, false);
      this.railings.removeSource(`leaf:${st.id}`);
      if (st.mesh) st.mesh.geometry.dispose();
    }
    for (const b of this.bridges) {
      for (const line of b.lines) store.removeSolids(line.id);
      if (b.loop && typeof b.loop.stop === 'function') b.loop.stop();
    }
    this.u.uDrawLeafN.value = 0;
    this.u.uDrawGapN.value = 0;
    this.booms.geometry.dispose();
    this.boomMaterial.dispose();
    this.lights.geometry.dispose();
    this.lightMaterial.dispose();
    this.leafMaterial.dispose();
    this.root.removeFromParent();
  }
}
