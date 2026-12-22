/**
 * The green architecture of the formal gardens on the main thread: one mesh per tile for the timber, lattice and
 * stone work that treillage.js built in the worker, one for the water of its fountains, one for the gravel round
 * their basins (a ground decal, core/decal.js), and the collision of both.
 *
 * The material is a lit standard material extended through core/shader.js: the lattice (a square mesh for gates
 * and screens, a diamond one with trained linden for the berceaux and domes) is cut out of plain quads in the
 * fragment shader from the surface's metres (`aGw`), filtered with distance (a mesh finer than a pixel becomes a
 * dithered veil instead of noise); planks, tufa, the chequered floor of a basin are drawn the same way.
 *
 * Seasons (the fountains of the Summer Garden run from May to mid-October, landmarks.md §3.16): the water shows
 * on days `WATER_DAYS`; from late October to late April the basins are boarded over with planks (`aGw.w` = 1
 * geometry), like the statues in their cases; between the two they stand dry. The linden on the berceaux follows
 * the hedges' calendar.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector4 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { DecalLevel, makeDecalMaterial, setupDecalMesh } from '../../core/decal.js';
import { buildItemGrid } from '../geom/grid.js';
import { foliage, SP } from './species.js';
import { HEDGE_STRIDE, HEDGE_STYLE } from './classify.js';

/** First and last day of the year the fountains run (1 May .. 15 October). */
export const WATER_DAYS = [121, 288];
/** The basins are boarded from this day of the year to that one of the next (24 October .. 21 April). */
export const BOARDED_DAYS = [297, 111];

/** What the fountains do on a day of the year. */
export function fountainSeason(day) {
  const d = ((Math.floor(day) - 1) % 365 + 365) % 365 + 1;
  return { water: d >= WATER_DAYS[0] && d <= WATER_DAYS[1], boarded: d >= BOARDED_DAYS[0] || d <= BOARDED_DAYS[1] };
}

const VERT = /* glsl */ `
attribute vec3 aGwCol;
attribute vec4 aGw; // u, v (m), kind, season
uniform vec4 uGwSeason; // boarded, leaves 0..1, turned 0..1, snow
varying vec4 vGw;
varying vec3 vGwCol;
varying vec3 vGwW;
varying vec3 vGwN;
`;

const VERT_BODY = /* glsl */ `
vGw = aGw;
vGwCol = aGwCol;
vGwW = position;
vGwN = normal;
// the winter boarding is not there the rest of the year
if (aGw.w > 0.5 && uGwSeason.x < 0.5) transformed = vec3(0.0, -200.0, 0.0);
`;

const FRAG = /* glsl */ `
#include <vw_noise>
uniform vec4 uGwSeason;
uniform vec4 uGwFade; // fade start, fade end
uniform vec3 uVegCam;
varying vec4 vGw;
varying vec3 vGwCol;
varying vec3 vGwW;
varying vec3 vGwN;
float gwRough;
float gwDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// share of a mesh of laths (centre lines 'cell' apart, 'lath' wide) at p, filtered over fw metres
float gwMesh(vec2 p, float cell, float lath, float fw) {
  vec2 d = (0.5 - abs(fract(p / cell) - 0.5)) * cell;
  vec2 m = 1.0 - smoothstep(vec2(lath * 0.5 - fw), vec2(lath * 0.5 + fw), d);
  return max(m.x, m.y);
}
bool gwSurface(out vec3 col) {
  float dist = distance(vGwW, uVegCam);
  float dith = gwDither(gl_FragCoord.xy);
  if (dith < smoothstep(uGwFade.x, uGwFade.y, dist)) return false;
  float kind = vGw.z;
  vec2 uv = vGw.xy;
  col = vGwCol;
  gwRough = 0.85;
  float n1 = vwNoise3(vGwW * 5.5);
  float n2 = mix(vwNoise3(vGwW * 21.0 + 4.0), 0.5, smoothstep(15.0, 50.0, dist));
  // both faces are drawn: the side that is seen decides what looks up (snow lies on it)
  bool up = (gl_FrontFacing ? vGwN.y : -vGwN.y) > 0.5;
  if (kind < 0.5) {
    // painted timber
    col *= 0.82 + 0.36 * n2;
  } else if (kind > 8.5) {
    // rolled gravel: fine grain, a little coarser far away
    col *= (0.86 + 0.22 * n2) * (0.92 + 0.16 * vwNoise3(vGwW * 1.3));
    gwRough = 0.95;
  } else if (kind < 2.5 || kind > 7.5) {
    // lattice: the square mesh of a screen, the diamond mesh of a berceau or of a low fence
    bool berceau = kind > 1.5 && kind < 2.5;
    bool low = kind > 7.5;
    float fw = clamp(max(fwidth(uv.x), fwidth(uv.y)), 1e-4, 1.0);
    float cell = berceau ? 0.26 : (low ? 0.16 : 0.19);
    vec2 p = (berceau || low) ? vec2(uv.x + uv.y, uv.x - uv.y) * 0.70710678 : uv;
    float cov = gwMesh(p, cell, low ? 0.028 : 0.036, fw * 0.7);
    // posts and ribs, a foot rail and a cap rail on the upright screens
    float rib = berceau ? 1.6 : 1.25;
    float du = (0.5 - abs(fract(uv.x / rib) - 0.5)) * rib;
    cov = max(cov, 1.0 - smoothstep(0.04 - fw, 0.04 + fw, du));
    if (low) col *= 1.0 - 0.3 * step(du, 0.05);
    if (!berceau) cov = max(cov, 1.0 - smoothstep(0.07 - fw, 0.07 + fw, uv.y - 0.05));
    float far = smoothstep(0.25, 0.8, fw / cell);
    cov = mix(cov, 0.34, far);
    col *= 0.82 + 0.36 * n2;
    if (berceau) {
      // the linden trained over the gallery: thick from the dado up, thinner at the foot; twigs in winter
      float leaves = uGwSeason.y;
      float grow = 0.26 + 0.42 * vwNoise3(vGwW * 0.8 + 7.0) + 0.1 * smoothstep(0.4, 2.2, uv.y);
      float leafy = n1 * 0.7 + n2 * 0.3;
      if (leafy < grow * leaves) {
        float turned = smoothstep(0.15, 0.85, uGwSeason.z * 1.25 - 0.25 * vwNoise3(vGwW * 0.35 + 2.0));
        col = mix(vec3(0.085, 0.2, 0.035), vec3(0.36, 0.23, 0.04), turned) * (0.55 + 0.8 * leafy) * (0.75 + 0.5 * n2);
        cov = 1.0;
      } else if (leaves < 0.6 && n2 > 0.68 && grow > 0.5) {
        col = vec3(0.085, 0.07, 0.058) * (0.6 + 0.8 * n1);
        cov = max(cov, 1.0 - far);
      }
    }
    if (cov < mix(0.5, dith, far)) return false;
  } else if (kind < 3.5) {
    // dressed stone
    col *= (0.84 + 0.2 * n2) * (0.9 + 0.2 * vwNoise3(vGwW * 1.7));
    gwRough = 0.55;
  } else if (kind < 4.5) {
    // planks: upright boards on a wall, radial ones on a lid
    float bw = 0.15;
    float b = fract(uv.x / bw);
    float gap = smoothstep(0.42, 0.5, abs(b - 0.5));
    float tone = 0.8 + 0.35 * vwHash12(vec2(floor(uv.x / bw), 3.0));
    col *= tone * (1.0 - 0.55 * gap * (1.0 - smoothstep(20.0, 45.0, dist))) * (0.85 + 0.3 * n2);
  } else if (kind < 5.5) {
    // gilding
    col *= 0.9 + 0.25 * n1;
    gwRough = 0.38;
  } else if (kind < 6.5) {
    // the chequered floor of a basin
    vec2 q = floor(vGwW.xz / 0.44);
    float c = mod(q.x + q.y, 2.0);
    col = mix(vec3(0.03, 0.03, 0.035), vec3(0.55, 0.55, 0.52), c) * (0.85 + 0.3 * n2);
    gwRough = 0.4;
  } else {
    // tufa: rough, pitted
    float pit = vwNoise3(vGwW * 11.0);
    col *= (0.55 + 0.75 * n1) * (0.6 + 0.8 * pit);
    gwRough = 1.0;
  }
  if (up) col = mix(col, vec3(0.86, 0.88, 0.92), uGwSeason.w * 0.9);
  return true;
}
`;

const WATER_VERT = /* glsl */ `
attribute vec4 aGwWater; // kind, along 0..1, phase, radius
uniform float uTime;
varying vec4 vGwWater;
varying vec3 vGwWaterW;
`;

const WATER_FRAG = /* glsl */ `
#include <vw_noise>
uniform float uTime;
uniform vec4 uGwFade;
uniform vec3 uVegCam;
varying vec4 vGwWater;
varying vec3 vGwWaterW;
`;

/**
 * The two faces of every trellis wall of a tile as collision segments (`[x1, z1, x2, z2, y0, y1]`, tile-local,
 * each blocking from its own side): the walls are opaque the year round, so they also hide what stands behind
 * them from the landmark system's visibility test.
 * @param {Float32Array} hedges classify.js `hedges` (world) @param {number} ox @param {number} oz world origin
 * @returns {number[]}
 */
export function trellisSolids(hedges, ox, oz) {
  const out = [];
  if (!hedges) return out;
  for (let o = 0; o + HEDGE_STRIDE <= hedges.length; o += HEDGE_STRIDE) {
    if (hedges[o + 6] !== HEDGE_STYLE.TRELLIS) continue;
    const x0 = hedges[o] - ox, z0 = hedges[o + 1] - oz, x1 = hedges[o + 2] - ox, z1 = hedges[o + 3] - oz;
    const l = Math.hypot(x1 - x0, z1 - z0);
    if (l < 0.05) continue;
    const tx = (x1 - x0) / l, tz = (z1 - z0) / l;
    const hw = hedges[o + 5] / 2 - 0.08, h = hedges[o + 4];
    // a segment blocks from the side of (-dz, dx)
    for (const sd of [1, -1]) {
      const nx = -tz * sd, nz = tx * sd;
      const ax = x0 + nx * hw - tx * 0.15, az = z0 + nz * hw - tz * 0.15, bx = x1 + nx * hw + tx * 0.15, bz = z1 + nz * hw + tz * 0.15;
      if (sd > 0) out.push(ax, az, bx, bz, 0, h);
      else out.push(bx, bz, ax, az, 0, h);
    }
  }
  return out;
}

/** The works of the loaded tiles. */
export class GardenWorks {
  /**
   * @param {Object} o
   * @param {import('three').Object3D} o.parent
   * @param {Object} o.shared createSharedUniforms (material.js): uVegCam, uTime
   * @param {Object} [o.query] the tiles' collision query (`addSolids`, `removeSolids`)
   */
  constructor(o) {
    this.parent = o.parent;
    this.query = o.query || null;
    this.season = { value: new Vector4(0, 1, 0, 0) };
    this.fade = { value: new Vector4(280, 350, 0, 0) };
    const uniforms = { uGwSeason: this.season, uGwFade: this.fade, uVegCam: o.shared.uVegCam };
    this.material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: DoubleSide });
    this.material.name = 'vegetation-gardenworks';
    extendMaterial(this.material, {
      id: 'vegetation-gardenworks',
      uniforms,
      vertexHeader: VERT,
      vertex: { begin_vertex: { after: VERT_BODY } },
      fragmentHeader: FRAG,
      fragment: {
        map_fragment: { after: '{ vec3 gc; if (!gwSurface(gc)) discard; diffuseColor.rgb = gc; }' },
        roughnessmap_fragment: { after: 'roughnessFactor = gwRough;' },
      },
    });
    // the gravel round the basins lies in the plane of the ground: a decal over the area overlays of the land
    this.apron = makeDecalMaterial(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: DoubleSide }), DecalLevel.AREA);
    this.apron.name = 'vegetation-gardenworks-apron';
    extendMaterial(this.apron, {
      id: 'vegetation-gardenworks-apron',
      uniforms,
      vertexHeader: VERT,
      vertex: { begin_vertex: { after: VERT_BODY } },
      fragmentHeader: FRAG,
      fragment: {
        map_fragment: { after: '{ vec3 gc; if (!gwSurface(gc)) discard; diffuseColor.rgb = gc; }' },
        roughnessmap_fragment: { after: 'roughnessFactor = gwRough;' },
      },
    });
    this.depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
    extendMaterial(this.depth, {
      id: 'vegetation-gardenworks-depth',
      uniforms,
      vertexHeader: VERT,
      vertex: { begin_vertex: { after: VERT_BODY } },
      fragmentHeader: FRAG,
      fragment: { clipping_planes_fragment: { after: '{ vec3 gc; if (!gwSurface(gc)) discard; }' } },
    });
    this.water = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, side: DoubleSide });
    this.water.name = 'vegetation-gardenworks-water';
    extendMaterial(this.water, {
      id: 'vegetation-gardenworks-water',
      uniforms: { uTime: o.shared.uTime, uGwFade: this.fade, uVegCam: o.shared.uVegCam },
      vertexHeader: WATER_VERT,
      vertex: {
        begin_vertex: {
          after: /* glsl */ `
vGwWater = aGwWater;
if (aGwWater.x > 0.5) {
  // the jets breathe and sway a little
  float ph = aGwWater.z * 6.2831853;
  float k = aGwWater.x > 1.5 ? 1.0 : aGwWater.y;
  transformed.xz += vec2(sin(uTime * 2.3 + ph), cos(uTime * 1.9 + ph)) * 0.035 * k;
  transformed.y += 0.05 * k * sin(uTime * 3.1 + ph);
}
vGwWaterW = transformed;`,
        },
      },
      fragmentHeader: WATER_FRAG,
      fragment: {
        color_fragment: {
          after: /* glsl */ `
{
  float gwD = distance(vGwWaterW, uVegCam);
  if (gwD > uGwFade.y) discard;
  float gwK = vGwWater.x;
  float gwT = vGwWater.y;
  if (gwK < 0.5) {
    // the surface: dark water, rings running out from the middle where the jets fall
    float rr = gwT * vGwWater.w;
    float ring = 0.5 + 0.5 * sin(rr * 9.0 - uTime * 3.0);
    float rip = vwNoise2(vGwWaterW.xz * 6.0 + vec2(uTime * 0.7, -uTime * 0.5));
    diffuseColor.rgb = vec3(0.05, 0.085, 0.08) + 0.05 * rip + 0.035 * ring * (1.0 - gwT);
    diffuseColor.a = 0.8;
  } else if (gwK < 1.5) {
    float n = vwNoise2(vec2(vGwWaterW.x * 37.0 + vGwWaterW.z * 29.0, vGwWaterW.y * 7.0 - uTime * 9.0));
    diffuseColor.rgb = vec3(0.8, 0.86, 0.9);
    diffuseColor.a = 0.5 + 0.45 * n;
  } else {
    float n = vwNoise2(vec2((vGwWaterW.x - vGwWaterW.z) * 17.0, vGwWaterW.y * 5.0 + uTime * 6.0));
    diffuseColor.rgb = vec3(0.84, 0.89, 0.93);
    diffuseColor.a = (0.06 + 0.5 * n * n) * (1.0 - 0.6 * gwT);
  }
}`,
        },
        normal_fragment_maps: {
          after: /* glsl */ `
if (vGwWater.x < 0.5) {
  vec2 gwQ = vGwWaterW.xz * 3.1;
  float gwA = vwNoise2(gwQ + vec2(uTime * 0.6, uTime * 0.4));
  float gwB = vwNoise2(gwQ * 1.7 - vec2(uTime * 0.5, -uTime * 0.7));
  normal = normalize(normal + vec3(gwA - 0.5, 0.0, gwB - 0.5) * 0.4);
}`,
        },
      },
    });
    /** @type {Map<Object, {mesh: Mesh, water: Mesh|null, apron: Mesh|null, key: string, triangles: number, waterTriangles: number}>} */
    this.tiles = new Map();
    this.distance = 350;
    this.waterOn = true;
    this.shadows = true;
  }

  /** Draw distance, metres. */
  setDistance(d) {
    this.distance = d;
    this.fade.value.set(d * 0.8, d, 0, 0);
  }

  setShadows(on) {
    this.shadows = !!on;
    for (const t of this.tiles.values()) if (t.mesh) t.mesh.castShadow = this.shadows;
  }

  /**
   * The works of a tile: `entry.works` is the worker's result (treillage.js `buildWorks`), `entry.key` "i_j",
   * `entry.ox`, `entry.oz` the world origin of the tile.
   */
  add(entry) {
    const w = entry.works;
    this.remove(entry);
    // what stops a walker on this tile: the faces of the trellis walls (opaque the year round) and the works
    const solids = trellisSolids(entry.hedges, entry.ox, entry.oz);
    if (w && w.solids) {
      for (let k = 0; k < w.solids.length; k += 6) solids.push(w.solids[k] - entry.ox, w.solids[k + 1] - entry.oz, w.solids[k + 2] - entry.ox, w.solids[k + 3] - entry.oz, w.solids[k + 4], w.solids[k + 5]);
    }
    let solid = false;
    if (this.query && solids.length) {
      const segs = Float32Array.from(solids);
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) {
        this.query.addSolids(`gardenworks:${entry.key}`, entry.ox, entry.oz, segs, grid, null, null);
        solid = true;
      }
    }
    if (!w || !w.geometry || !w.geometry.index.length) {
      if (solid) this.tiles.set(entry, { mesh: null, water: null, key: entry.key, triangles: 0, waterTriangles: 0, solid });
      return;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(w.geometry.position, 3));
    g.setAttribute('normal', new BufferAttribute(w.geometry.normal, 3));
    g.setAttribute('aGwCol', new BufferAttribute(w.geometry.color, 3));
    g.setAttribute('aGw', new BufferAttribute(w.geometry.aux, 4));
    g.setIndex(new BufferAttribute(w.geometry.index, 1));
    g.computeBoundingSphere();
    const mesh = new Mesh(g, this.material);
    mesh.name = 'gardenworks';
    mesh.customDepthMaterial = this.depth;
    mesh.castShadow = this.shadows;
    mesh.receiveShadow = true;
    mesh.userData.vegetation = true;
    // the far shadow cascades do not need it (render/sky/cascades.js)
    const n = w.geometry.index.length;
    mesh.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry) => {
      if (shadowCamera.right >= 400) geometry.setDrawRange(0, 0);
    };
    mesh.onAfterShadow = (renderer, object, camera, shadowCamera, geometry) => {
      geometry.setDrawRange(0, n);
    };
    this.parent.add(mesh);
    let water = null;
    if (w.water && w.water.index.length) {
      const wg = new BufferGeometry();
      wg.setAttribute('position', new BufferAttribute(w.water.position, 3));
      wg.setAttribute('aGwWater', new BufferAttribute(w.water.aux, 4));
      wg.setIndex(new BufferAttribute(w.water.index, 1));
      wg.computeVertexNormals();
      wg.computeBoundingSphere();
      water = new Mesh(wg, this.water);
      water.name = 'gardenworks-water';
      water.renderOrder = 2;
      water.visible = this.waterOn;
      water.userData.vegetation = true;
      this.parent.add(water);
    }
    let apron = null;
    if (w.apron && w.apron.index.length) {
      const ag = new BufferGeometry();
      ag.setAttribute('position', new BufferAttribute(w.apron.position, 3));
      ag.setAttribute('normal', new BufferAttribute(w.apron.normal, 3));
      ag.setAttribute('aGwCol', new BufferAttribute(w.apron.color, 3));
      ag.setAttribute('aGw', new BufferAttribute(w.apron.aux, 4));
      ag.setIndex(new BufferAttribute(w.apron.index, 1));
      ag.computeBoundingSphere();
      apron = setupDecalMesh(new Mesh(ag, this.apron), DecalLevel.AREA, 6);
      apron.name = 'gardenworks-apron';
      apron.userData.vegetation = true;
      this.parent.add(apron);
    }
    this.tiles.set(entry, { mesh, water, apron, key: entry.key, triangles: n / 3 + (apron ? w.apron.index.length / 3 : 0), waterTriangles: water ? w.water.index.length / 3 : 0, solid });
  }

  remove(entry) {
    const t = this.tiles.get(entry);
    if (!t) return;
    this.tiles.delete(entry);
    if (this.query && t.solid) this.query.removeSolids(`gardenworks:${t.key}`);
    if (!t.mesh) return;
    t.mesh.removeFromParent();
    t.mesh.geometry.dispose();
    if (t.water) {
      t.water.removeFromParent();
      t.water.geometry.dispose();
    }
    if (t.apron) {
      t.apron.removeFromParent();
      t.apron.geometry.dispose();
    }
  }

  /**
   * @param {import('three').Vector3} cam @param {number} day day of the year (fractional) @param {number} snow 0..1
   */
  update(cam, day, snow) {
    const s = fountainSeason(day);
    const f = foliage(SP.shrub, day);
    this.season.value.set(s.boarded ? 1 : 0, (1 - f.fallen) * (0.55 + 0.45 * f.grow), f.turned, snow);
    this.waterOn = s.water;
    for (const t of this.tiles.values()) {
      if (!t.mesh) continue;
      const bs = t.mesh.geometry.boundingSphere;
      const near = bs ? cam.distanceTo(bs.center) - bs.radius < this.distance : true;
      t.mesh.visible = near;
      if (t.water) t.water.visible = near && s.water;
      if (t.apron) t.apron.visible = near;
    }
  }

  /** Triangles drawn now. */
  triangles() {
    let n = 0;
    for (const t of this.tiles.values()) {
      if (t.mesh && t.mesh.visible) n += t.triangles;
      if (t.water && t.water.visible) n += t.waterTriangles;
    }
    return n;
  }

  dispose() {
    for (const e of [...this.tiles.keys()]) this.remove(e);
    this.material.dispose();
    this.apron.dispose();
    this.depth.dispose();
    this.water.dispose();
  }
}
