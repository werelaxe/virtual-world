/**
 * What the ground is made of (DOM-free: used by the mesh workers, the ground query and the unit tests).
 *
 * Every ground vertex carries a material code in `aGround.z` (`MAT`): it selects the procedural surface in the
 * ground shader (src/world/roads/groundShader.js). The code is chosen here from the data: the surface of a
 * road, the kind and surface of an area, the tier of the street a pavement belongs to (docs/style/street.md
 * 2.1, 9.1, 9.5), the nearness of water.
 *
 * For the rest of the game the many shader materials collapse into nine names, `GROUND_MATERIALS`: what
 * `ctx.world.ground.surfaceAt(...).material` reports, for footsteps and tyre noise.
 */
import { hexToRgb, ROAD_COLORS, PAVING_COLORS, KERB_COLOR, areaColor } from '../palette.js';

/**
 * Material codes of `aGround.z`. Add at the end, never renumber: the shader and saved meshes use the numbers.
 * @enum {number}
 */
export const MAT = Object.freeze({
  /** Roadway asphalt: worn, mottled, cracked. */
  ASPHALT: 0,
  /** Cast asphalt of pavements and yards: finer and blacker, patched in strips. */
  PAVEMENT: 1,
  /** Squared setts in rows, joints of sand. */
  SETT: 2,
  /** Sawn granite slabs in courses (parade pavements, pedestrian streets and squares). */
  SLABS: 3,
  /** Concrete pavers 0.10 x 0.20 with coloured bands. */
  PAVERS: 4,
  /** Old stone flags with earth in the joints (canal footways). */
  FLAGS: 5,
  /** Concrete slabs 3 x 1.75 with tarred joints. */
  CONCRETE: 6,
  /** Granite screenings of garden paths. */
  GRAVEL: 7,
  /** Bare trodden earth. */
  EARTH: 8,
  /** Lawn. */
  GRASS: 9,
  SAND: 10,
  /** Plank deck. */
  WOOD: 11,
  /** Steel chequer plate. */
  METAL: 12,
  /** Dark setts carrying the city's plaza pattern (Palace Square). */
  PLAZA: 13,
  /** Rubber crumb and tartan of sports grounds. */
  RUBBER: 14,
  /** Forest floor and scrub. */
  FOREST: 15,
  FLOWERBED: 16,
  /** Crushed stone under rails. */
  BALLAST: 17,
  /** Kerb stones: granite. */
  KERB: 18,
  /** Granite steps. */
  STEPS: 19,
  /** Courtyard ground away from the streets: old broken asphalt, bare earth, remnants of cobbles. */
  YARD: 20,
  /** Lawn trodden along the edge of a path (near tiles only): grass thinning to bare earth. */
  WORN: 21,
});

/** Number of material codes. */
export const MAT_COUNT = 22;

/** The names `ctx.world.ground` reports. */
export const GROUND_MATERIALS = Object.freeze(['asphalt', 'setts', 'slabs', 'gravel', 'grass', 'earth', 'metal', 'wood', 'water']);

const FOOT = { asphalt: 0, setts: 1, slabs: 2, gravel: 3, grass: 4, earth: 5, metal: 6, wood: 7, water: 8 };
const MAT_FOOT = new Uint8Array(MAT_COUNT);
MAT_FOOT[MAT.ASPHALT] = FOOT.asphalt;
MAT_FOOT[MAT.PAVEMENT] = FOOT.asphalt;
MAT_FOOT[MAT.SETT] = FOOT.setts;
MAT_FOOT[MAT.SLABS] = FOOT.slabs;
MAT_FOOT[MAT.PAVERS] = FOOT.slabs;
MAT_FOOT[MAT.FLAGS] = FOOT.slabs;
MAT_FOOT[MAT.CONCRETE] = FOOT.slabs;
MAT_FOOT[MAT.GRAVEL] = FOOT.gravel;
MAT_FOOT[MAT.EARTH] = FOOT.earth;
MAT_FOOT[MAT.GRASS] = FOOT.grass;
MAT_FOOT[MAT.SAND] = FOOT.earth;
MAT_FOOT[MAT.WOOD] = FOOT.wood;
MAT_FOOT[MAT.METAL] = FOOT.metal;
MAT_FOOT[MAT.PLAZA] = FOOT.setts;
MAT_FOOT[MAT.RUBBER] = FOOT.asphalt;
MAT_FOOT[MAT.FOREST] = FOOT.earth;
MAT_FOOT[MAT.FLOWERBED] = FOOT.earth;
MAT_FOOT[MAT.BALLAST] = FOOT.gravel;
MAT_FOOT[MAT.KERB] = FOOT.slabs;
MAT_FOOT[MAT.STEPS] = FOOT.slabs;
MAT_FOOT[MAT.YARD] = FOOT.asphalt;
MAT_FOOT[MAT.WORN] = FOOT.earth;

/**
 * The name of a material code for footsteps: one of `GROUND_MATERIALS`.
 * @param {number} mat a `MAT` value
 * @returns {string}
 */
export function materialName(mat) {
  return GROUND_MATERIALS[MAT_FOOT[mat] || 0];
}

const ROAD_MAT = {
  asphalt: MAT.ASPHALT,
  sett: MAT.SETT,
  paving_stones: MAT.PAVERS,
  concrete: MAT.CONCRETE,
  gravel: MAT.GRAVEL,
  ground: MAT.EARTH,
  wood: MAT.WOOD,
  metal: MAT.METAL,
};

/**
 * Material of a roadway polygon.
 * @param {string} surface Way surface of the data format
 * @returns {number} `MAT`
 */
export function roadMat(surface) {
  const m = ROAD_MAT[surface];
  return m === undefined ? MAT.ASPHALT : m;
}

const SURFACE_MAT = {
  asphalt: MAT.PAVEMENT,
  sett: MAT.SETT,
  paving_stones: MAT.PAVERS,
  concrete: MAT.CONCRETE,
  gravel: MAT.GRAVEL,
  ground: MAT.EARTH,
  wood: MAT.WOOD,
  metal: MAT.METAL,
  grass: MAT.GRASS,
  sand: MAT.SAND,
  artificial_turf: MAT.GRASS,
  tartan: MAT.RUBBER,
  clay: MAT.RUBBER,
  rubber: MAT.RUBBER,
  ice: MAT.CONCRETE,
};

const KIND_MAT = {
  steps: MAT.STEPS,
  footway: MAT.PAVEMENT,
  platform: MAT.PAVERS,
  pier: MAT.WOOD,
  flowerbed: MAT.FLOWERBED,
  playground: MAT.SAND,
  pitch: MAT.GRASS,
  sand: MAT.SAND,
  scrub: MAT.FOREST,
  grass: MAT.GRASS,
  parking: MAT.ASPHALT,
  pedestrian: MAT.SLABS,
  forest: MAT.FOREST,
  garden: MAT.GRASS,
  cemetery: MAT.GRASS,
  railway: MAT.BALLAST,
  construction: MAT.EARTH,
  industrial: MAT.CONCRETE,
  park: MAT.GRASS,
};

/**
 * Material of an area.
 * @param {string} kind area kind of the data format
 * @param {string} [surface] its optional surface
 * @param {boolean} [parade] the area lies on a parade (tier A) street: paving stones are granite slabs there
 * @returns {number} `MAT`
 */
export function areaMat(kind, surface, parade = false) {
  if (surface && SURFACE_MAT[surface] !== undefined && (kind === 'footway' || kind === 'pedestrian' || kind === 'steps' || kind === 'parking' || kind === 'pitch')) {
    let m = SURFACE_MAT[surface];
    if (kind === 'parking' && m === MAT.PAVEMENT) m = MAT.ASPHALT;
    // Pedestrian streets and squares of the centre are paved with granite; so are the parade pavements.
    if (m === MAT.PAVERS && (kind === 'pedestrian' || parade)) m = MAT.SLABS;
    if (kind === 'steps' && (m === MAT.PAVERS || m === MAT.CONCRETE || m === MAT.SETT)) m = MAT.STEPS;
    return m;
  }
  const m = KIND_MAT[kind];
  return m === undefined ? MAT.PAVEMENT : m;
}

const MAT_HEX = [];
MAT_HEX[MAT.ASPHALT] = ROAD_COLORS.asphalt;
MAT_HEX[MAT.PAVEMENT] = PAVING_COLORS.pavement;
MAT_HEX[MAT.SETT] = ROAD_COLORS.sett;
MAT_HEX[MAT.SLABS] = PAVING_COLORS.slabs;
MAT_HEX[MAT.PAVERS] = PAVING_COLORS.pavers;
MAT_HEX[MAT.FLAGS] = PAVING_COLORS.flags;
MAT_HEX[MAT.CONCRETE] = ROAD_COLORS.concrete;
MAT_HEX[MAT.GRAVEL] = ROAD_COLORS.gravel;
MAT_HEX[MAT.EARTH] = ROAD_COLORS.ground;
MAT_HEX[MAT.GRASS] = '#4c7a34';
MAT_HEX[MAT.SAND] = '#cdb98a';
MAT_HEX[MAT.WOOD] = ROAD_COLORS.wood;
MAT_HEX[MAT.METAL] = ROAD_COLORS.metal;
MAT_HEX[MAT.PLAZA] = PAVING_COLORS.plaza;
MAT_HEX[MAT.RUBBER] = '#a5503f';
MAT_HEX[MAT.FOREST] = '#40582f';
MAT_HEX[MAT.FLOWERBED] = '#5d6a3a';
MAT_HEX[MAT.BALLAST] = PAVING_COLORS.ballast;
MAT_HEX[MAT.KERB] = KERB_COLOR;
MAT_HEX[MAT.STEPS] = PAVING_COLORS.steps;
MAT_HEX[MAT.YARD] = '#4d4c4a';
MAT_HEX[MAT.WORN] = '#58623a';

/**
 * Mean colour of a material.
 * @param {number} mat `MAT`
 * @returns {number[]} sRGB bytes
 */
export function matColor(mat) {
  return hexToRgb(MAT_HEX[mat] || MAT_HEX[MAT.PAVEMENT]);
}

/**
 * Mean colour of an area once its material is known: the colour of the kind and surface where that says more
 * than the material (the green of a park against a lawn, the red of a tartan pitch), else the material's.
 * @param {string} kind @param {string} [surface] @param {number} mat
 * @returns {number[]} sRGB bytes
 */
export function areaMatColor(kind, surface, mat) {
  if (mat === MAT.SLABS || mat === MAT.STEPS || mat === MAT.PLAZA || mat === MAT.FLAGS) return matColor(mat);
  return areaColor(kind, surface);
}

const FOOT_CLASSES = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
const LANE_CLASSES = new Set(['service', 'living_street', 'track']);
const MAIN_CLASSES = new Set(['primary', 'secondary', 'trunk', 'motorway', 'primary_link', 'secondary_link', 'trunk_link', 'motorway_link']);

/** True for the highway classes that form the roadway. */
export function isDrivable(k) {
  return !FOOT_CLASSES.has(k);
}

/**
 * Tier of a street (docs/style/street.md 2.1; tier E, the Soviet districts, is not told apart from B and C).
 * @param {{k: string, ln?: number, tn?: number}} way Way of the data format
 * @param {boolean} [parade] the way is one of the city's parade streets
 * @returns {'A'|'B'|'C'|'D'|'P'}
 */
export function wayTier(way, parade = false) {
  const k = way.k;
  if (FOOT_CLASSES.has(k)) return parade && k === 'pedestrian' ? 'A' : 'P';
  if (LANE_CLASSES.has(k) || way.tn) return 'D';
  if (parade) return 'A';
  if (MAIN_CLASSES.has(k) || way.ln >= 4) return 'B';
  return 'C';
}

/**
 * Direction that dominates the edges of a polygon, for laying oriented paving: the angle of the longest
 * family of parallel edges, measured in the plan from +x (east) towards +y (north), in `[0, pi)`.
 * Edges that are cuts along the tile border do not count.
 * @param {ArrayLike<number>[]} rings flat rings
 * @param {number} [S] side of the tile square in the units of the rings; omit to count every edge
 * @returns {number} radians
 */
export function dominantAngle(rings, S) {
  // Perpendicular edges belong to one rectangular family: sum the directions with the angle times four.
  let c4 = 0;
  let s4 = 0;
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const ax = ring[j];
      const ay = ring[j + 1];
      const bx = ring[i];
      const by = ring[i + 1];
      if (S !== undefined && ((ax <= 1 && bx <= 1) || (ax >= S - 1 && bx >= S - 1) || (ay <= 1 && by <= 1) || (ay >= S - 1 && by >= S - 1))) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const l = Math.hypot(dx, dy);
      if (l < 1e-9) continue;
      const a = Math.atan2(dy, dx) * 4;
      // Long edges say more about the lay of a pavement than the many short ones of a curve.
      c4 += Math.cos(a) * l * l;
      s4 += Math.sin(a) * l * l;
    }
  }
  if (c4 === 0 && s4 === 0) return 0;
  const base = Math.atan2(s4, c4) / 4; // one of the two axes of the family, in (-pi/4, pi/4]
  // Of the two axes take the one the polygon is longer along.
  let along = 0;
  let across = 0;
  const cx = Math.cos(base);
  const cy = Math.sin(base);
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const dx = ring[i] - ring[j];
      const dy = ring[i + 1] - ring[j + 1];
      along += Math.abs(dx * cx + dy * cy);
      across += Math.abs(-dx * cy + dy * cx);
    }
  }
  let a = across > along ? base + Math.PI / 2 : base;
  a %= Math.PI;
  if (a < 0) a += Math.PI;
  return a >= Math.PI - 1e-9 ? 0 : a;
}

/** An angle in `[0, pi)` as the byte stored in `aGround.w`. */
export function angleByte(a) {
  let v = Math.round((a / Math.PI) * 256) % 256;
  if (v < 0) v += 256;
  return v;
}
