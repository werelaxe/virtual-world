import { describe, it, expect } from 'vitest';
import { buildPolyGrid, classify, buildItemGrid, triHeightAt, pushOutOfSegments } from '../src/world/geom/grid.js';
import { buildTerrain, GROUND_KIND, WATER_BED_DEPTH, PARAPET_HEIGHT } from '../src/world/geom/terrain.js';
import { buildBuildings, footprint, SURF_WALL, SURF_ROOF, SURF_UNDERSIDE } from '../src/world/geom/buildings.js';
import { deckProfile, deckHeightAt, deckSlope, deckStation } from '../src/world/bridges.js';
import { bridgeDeckHeight } from '../src/core/geo.js';
import { QueryStore } from '../src/world/query.js';
import { Ground } from '../src/world/ground.js';
import { Collision } from '../src/world/collision.js';
import { buildingColors, hexToRgb, srgbToLinearByte, areaColor, styleIndex } from '../src/world/palette.js';

const CITY = { tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 };
const S = 25000;

/** Rectangle ring in tile centimetres from metres, counter-clockwise (or clockwise for a hole). */
function rc(x0, y0, x1, y1, hole = false) {
  const r = [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
  if (!hole) return r;
  return [r[0], r[1], r[6], r[7], r[4], r[5], r[2], r[3]];
}

/**
 * A hand-made tile (0, 0): a street along y = 100..114 m (roadway), a canal x = 200..220 m crossing it under a
 * bridge, land everywhere else, a lawn, and three buildings: a 12 m block, a 20 m tower touching it, and a
 * house with a carved passage (lower part with the corridor removed, upper part from 4 m up).
 */
function testTile() {
  const land = [
    [rc(0, 0, 200, 100)],
    [rc(0, 114, 200, 250)],
    [rc(220, 0, 250, 100)],
    [rc(220, 114, 250, 250)],
  ];
  const roads = [
    { s: 'asphalt', p: [rc(0, 100, 200, 114)] },
    { s: 'sett', p: [rc(220, 100, 250, 114)] },
  ];
  const water = [{ k: 'canal', n: 'Test canal', p: [rc(200, 0, 220, 250)] }];
  const areas = [{ k: 'grass', p: [rc(20, 20, 60, 60)] }];
  const bridges = [
    { id: 7, n: 'Test bridge', k: 'road', p: [rc(195, 98, 225, 116)], ax: [195, 107, 225, 107], L: 30, rise: 1.5, ramp: 0.5, th: 0.5, wt: 1 },
  ];
  const buildings = [
    { id: 1, k: 'apartments', h: 12, lv: 4, rs: 'flat', rh: 0, era: 'historic', ar: 'classicism', p: [rc(40, 120, 70, 140)], wf: [[2, 1, 0, 0]] },
    { id: 2, k: 'apartments', h: 20, lv: 6, rs: 'hipped', rh: 3, era: 'historic', p: [rc(70, 120, 90, 140)], wf: [[2, 0, 0, 1]] },
    { id: 3, k: 'apartments', h: 15, lv: 5, rs: 'flat', rh: 0, hp: 1, era: 'historic', p: [rc(110, 120, 150, 135)] },
  ];
  const parts = [
    // lower part of building 3: two blocks left and right of a 4 m wide corridor at x = 128..132
    { id: 31, b: 3, k: 'apartments', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'historic', p: [rc(110, 120, 128, 135)], wf: [[2, 4, 0, 0]] },
    { id: 32, b: 3, k: 'apartments', h: 4, lv: 1, rs: 'flat', rh: 0, era: 'historic', p: [rc(132, 120, 150, 135)], wf: [[2, 0, 0, 4]] },
    { id: 33, b: 3, k: 'apartments', h: 15, mh: 4, lv: 4, rs: 'flat', rh: 0, era: 'historic', p: [rc(110, 120, 150, 135)], wf: [[2, 0, 0, 0]] },
  ];
  return { i: 0, j: 0, land, roads, water, areas, bridges, buildings, parts };
}

function world(lod = 'near') {
  const tile = testTile();
  const terrain = buildTerrain(tile, { lod, i: 0, j: 0, ...CITY });
  const bld = buildBuildings(tile, { lod });
  const store = new QueryStore(CITY.tileSize);
  store.setGround(0, 0, terrain.query, lod === 'near');
  if (bld.solids) store.addSolids('b:0_0', 0, 0, bld.solids.segs, bld.solids.segGrid, bld.solids.tris, bld.solids.triGrid);
  return { tile, terrain, bld, store, ground: new Ground(store, CITY), collision: new Collision(store) };
}

/** World coordinates of a planar point of the test tile. */
const W = (e, n) => [e, -n];

describe('PolyGrid', () => {
  const polys = [
    [rc(0, 100, 200, 114)],
    [rc(200, 0, 220, 250)],
    [[5000, 5000, 9000, 5000, 9000, 9000, 5000, 9000], [6000, 6000, 6000, 8000, 8000, 8000, 8000, 6000]],
    [[12000, 2000, 16000, 2600, 15000, 7000, 11000, 4000]],
  ];
  const grid = buildPolyGrid(S, 64, polys);

  it('agrees with a brute-force point-in-polygon test everywhere', () => {
    const inRing = (x, y, r) => {
      let inside = false;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
      }
      return inside;
    };
    const brute = (x, y) => {
      for (let p = 0; p < polys.length; p++) {
        let inside = false;
        for (const r of polys[p]) if (inRing(x, y, r)) inside = !inside;
        if (inside) return p;
      }
      return -1;
    };
    let checked = 0;
    for (let y = 37; y < S; y += 411) {
      for (let x = 53; x < S; x += 397) {
        expect(classify(grid, x, y), `${x},${y}`).toBe(brute(x, y));
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(3000);
  });

  it('knows holes and the outside', () => {
    expect(classify(grid, 5500, 5500)).toBe(2);
    expect(classify(grid, 7000, 7000)).toBe(-1); // inside the hole
    expect(classify(grid, 24000, 24000)).toBe(-1);
    expect(classify(grid, 21000, 12000)).toBe(1);
    expect(classify(grid, 50, 10700)).toBe(0);
    expect(classify(grid, -50, 10700)).toBe(-1); // outside the square is outside every polygon
  });
});

describe('bridge profile', () => {
  const b = { ax: [0, 0, 100, 0], L: 100, rise: 5, ramp: 0.5 };
  it('rises smoothly from the kerb height to the crown and back', () => {
    expect(deckProfile(b, 0, 0.15)).toBeCloseTo(0.15, 12);
    expect(deckProfile(b, 100, 0.15)).toBeCloseTo(0.15, 12);
    expect(deckProfile(b, 50, 0.15)).toBeCloseTo(5.15, 12);
    expect(deckProfile(b, 25, 0.15)).toBeCloseTo(0.15 + 2.5, 12);
    expect(deckProfile(b, -20, 0.15)).toBeCloseTo(0.15, 12);
    expect(deckProfile(b, 130, 0.15)).toBeCloseTo(0.15, 12);
    for (let s = 0; s < 50; s += 5) expect(deckProfile(b, s + 5, 0.15)).toBeGreaterThan(deckProfile(b, s, 0.15));
    for (let s = 0; s <= 100; s += 10) expect(deckProfile(b, s, 0.15)).toBeCloseTo(deckProfile(b, 100 - s, 0.15), 12);
  });

  it('is level in the middle when the ramps are short', () => {
    const flat = { ax: [0, 0, 400, 0], L: 400, rise: 6, ramp: 0.2 };
    for (const s of [80, 120, 200, 320]) expect(deckProfile(flat, s, 0.15)).toBeCloseTo(6.15, 12);
    expect(deckProfile(flat, 40, 0.15)).toBeCloseTo(0.15 + 3, 12);
    expect(deckSlope(flat, 200)).toBe(0);
  });

  it('is the function of the data format, also off the axis and on a bent axis', () => {
    const bent = { ax: [0, 0, 60, 0, 60, 40], L: 100, rise: 4, ramp: 0.5 };
    for (const [e, n] of [[10, 3], [30, -6], [59, 10], [63, 39], [70, 20]]) {
      expect(deckHeightAt(bent, e, n, 0.15)).toBe(bridgeDeckHeight(bent, e, n, 0.15));
      expect(deckHeightAt(bent, e, n, 0.15)).toBeCloseTo(deckProfile(bent, deckStation(bent, e, n).s, 0.15), 12);
    }
    // at the bend s = 60 of 100: smoothstep(0, 0.5, 0.4) = 0.896
    expect(deckHeightAt(bent, 60, 0, 0.15)).toBeCloseTo(0.15 + 4 * 0.896, 9);
  });

  it('deckSlope is the derivative of the profile', () => {
    for (const s of [3, 20, 49, 51, 77, 99]) {
      const d = (deckProfile(b, s + 1e-4, 0) - deckProfile(b, s - 1e-4, 0)) / 2e-4;
      expect(deckSlope(b, s)).toBeCloseTo(d, 5);
    }
    expect(Math.abs(deckSlope(b, 25))).toBeCloseTo((1.5 * 5) / (0.5 * 100), 9); // steepest gradient
  });
});

describe('buildTerrain', () => {
  const { terrain } = world();

  it('returns the meshes of every ground layer', () => {
    // pavements, areas and the roadway are one mesh without coplanar faces
    expect(terrain.road).toBeNull();
    expect(terrain.areas).toBeNull();
    for (const name of ['land', 'water', 'bridges']) {
      const m = terrain[name];
      expect(m, name).not.toBeNull();
      expect(m.triangles).toBeGreaterThan(0);
      expect(m.attributes.position.length).toBe(m.count * 3);
      expect(m.attributes.normal.length).toBe(m.count * 3);
      expect(m.attributes.color.length).toBe(m.count * 3);
      expect(m.attributes.aGround.length).toBe(m.count * 4);
      for (let i = 0; i < m.index.length; i++) expect(m.index[i]).toBeLessThan(m.count);
    }
  });

  it('puts every surface at its height', () => {
    const heights = (m, kind) => {
      const ys = new Set();
      for (let v = 0; v < m.count; v++) if (m.attributes.aGround[v * 4] === kind) ys.add(Math.round(m.attributes.position[v * 3 + 1] * 1000) / 1000);
      return [...ys].sort((a, b) => a - b);
    };
    expect(heights(terrain.land, GROUND_KIND.LAND)).toEqual([0.15]);
    expect(heights(terrain.land, GROUND_KIND.ROAD)).toEqual([0]);
    expect(heights(terrain.land, GROUND_KIND.AREA)).toEqual([0.15]);
    expect(heights(terrain.water, GROUND_KIND.WATER)).toEqual([-2.6]);
    expect(heights(terrain.land, GROUND_KIND.KERB)).toEqual([0, 0.15]);
    expect(heights(terrain.land, GROUND_KIND.EMBANKMENT)).toEqual([-4, -2.6 - WATER_BED_DEPTH === -4 ? -4 : -4, 0, 0.15].filter((v, i, a) => a.indexOf(v) === i));
  });

  it('builds kerbs along the roadway and walls along the water, but never along the tile border', () => {
    const m = terrain.land;
    const p = m.attributes.position;
    let kerb = 0;
    let wall = 0;
    for (let i = 0; i < m.index.length; i += 3) {
      const v = m.index[i];
      const kind = m.attributes.aGround[v * 4];
      if (kind !== GROUND_KIND.KERB && kind !== GROUND_KIND.EMBANKMENT) continue;
      const xs = [0, 1, 2].map((k) => p[m.index[i + k] * 3]);
      const zs = [0, 1, 2].map((k) => p[m.index[i + k] * 3 + 2]);
      // a vertical face lying in a border plane would be a wall along a tile cut
      for (const border of [0, 250]) {
        expect(xs.every((x) => Math.abs(x - border) < 1e-6)).toBe(false);
        expect(zs.every((z) => Math.abs(-z - border) < 1e-6)).toBe(false);
      }
      if (kind === GROUND_KIND.KERB) kerb++;
      else wall++;
    }
    // kerbs: both sides of the street on both banks; walls: four land edges and two road ends at the canal
    expect(kerb).toBeGreaterThanOrEqual(8);
    expect(wall).toBeGreaterThanOrEqual(12);
    // kerb faces look at the roadway: on the south kerb (n = 100) the normal points north (world -z)
    for (let v = 0; v < m.count; v++) {
      if (m.attributes.aGround[v * 4] !== GROUND_KIND.KERB) continue;
      const n = -p[v * 3 + 2];
      const nz = m.attributes.normal[v * 3 + 2];
      if (Math.abs(n - 100) < 1e-4) expect(nz).toBe(-127);
      if (Math.abs(n - 114) < 1e-4) expect(nz).toBe(127);
    }
  });

  it('the mid level merges land and roadway and drops kerbs and parapets', () => {
    const mid = world('mid').terrain;
    expect(mid.road).toBeNull();
    const kinds = new Set();
    for (let v = 0; v < mid.land.count; v++) kinds.add(mid.land.attributes.aGround[v * 4]);
    expect(kinds.has(GROUND_KIND.ROAD)).toBe(true);
    expect(kinds.has(GROUND_KIND.KERB)).toBe(false);
    expect(kinds.has(GROUND_KIND.EMBANKMENT)).toBe(true);
    const bk = new Set();
    for (let v = 0; v < mid.bridges.count; v++) bk.add(mid.bridges.attributes.aGround[v * 4]);
    expect(bk.has(GROUND_KIND.PARAPET)).toBe(false);
    expect(mid.bridges.triangles).toBeLessThan(terrain.bridges.triangles);
  });

  it('the deck follows the shared profile at every vertex and faces up', () => {
    const m = terrain.bridges;
    const bridge = testTile().bridges[0];
    let tops = 0;
    for (let v = 0; v < m.count; v++) {
      if (m.attributes.aGround[v * 4] !== GROUND_KIND.DECK) continue;
      tops++;
      const x = m.attributes.position[v * 3];
      const y = m.attributes.position[v * 3 + 1];
      const z = m.attributes.position[v * 3 + 2];
      expect(y).toBeCloseTo(bridgeDeckHeight(bridge, x, -z, 0.15), 4);
      expect(m.attributes.normal[v * 3 + 1]).toBeGreaterThan(100);
    }
    expect(tops).toBeGreaterThan(12); // cut along the axis, not one flat quad
    // parapets stand along the two long sides over the water, 1 m above the deck
    let parapetTop = -Infinity;
    for (let v = 0; v < m.count; v++) {
      if (m.attributes.aGround[v * 4] !== GROUND_KIND.PARAPET) continue;
      const x = m.attributes.position[v * 3];
      const z = m.attributes.position[v * 3 + 2];
      const y = m.attributes.position[v * 3 + 1];
      parapetTop = Math.max(parapetTop, y - bridgeDeckHeight(bridge, x, -z, 0.15));
      expect(Math.abs(-z - 98) < 0.31 || Math.abs(-z - 116) < 0.31).toBe(true);
    }
    expect(parapetTop).toBeCloseTo(PARAPET_HEIGHT, 3);
  });
});

describe('ground.heightAt / surfaceAt', () => {
  const { ground } = world();
  const at = (e, n, y) => ground.heightAt(...W(e, n), y);
  const kind = (e, n, y) => ({ ...ground.surfaceAt(...W(e, n), y) });

  it('land, roadway, kerb and water', () => {
    expect(at(100, 50)).toBeCloseTo(0.15, 9);
    expect(at(100, 107)).toBe(0);
    expect(at(100, 99.99)).toBeCloseTo(0.15, 9);
    expect(at(100, 100.01)).toBe(0);
    expect(at(210, 50)).toBeCloseTo(-2.6 - WATER_BED_DEPTH, 9);
    expect(kind(100, 50).type).toBe('land');
    expect(kind(100, 107)).toMatchObject({ type: 'road', surface: 'asphalt', y: 0, loaded: true, water: false });
    expect(kind(240, 107).surface).toBe('sett');
    expect(kind(210, 50)).toMatchObject({ type: 'water', surface: 'canal', water: true });
  });

  it('on the bridge the deck, under it the water', () => {
    const crown = 0.15 + 1.5;
    expect(at(210, 107)).toBeCloseTo(crown, 6);
    expect(kind(210, 107)).toMatchObject({ type: 'deck', bridge: 7, water: true });
    expect(at(210, 107, crown + 0.5)).toBeCloseTo(crown, 6);
    // a reference height below the deck finds the bed (a boat, a swimmer)
    expect(at(210, 107, -1)).toBeCloseTo(-2.6 - WATER_BED_DEPTH, 9);
    expect(kind(210, 107, -1).type).toBe('water');
    // the deck meets the street at its ends, and is the profile in between
    const bridge = testTile().bridges[0];
    for (const e of [196, 200, 204, 217, 224]) expect(at(e, 107)).toBeCloseTo(bridgeDeckHeight(bridge, e, 107, 0.15), 9);
    expect(at(195.5, 107)).toBeLessThan(0.16);
    // beside the deck there is no deck
    expect(at(210, 96)).toBeCloseTo(-2.6 - WATER_BED_DEPTH, 9);
  });

  it('roofs are ground from above, and ignored from the street', () => {
    expect(at(55, 130)).toBeCloseTo(12, 6); // flat roof of the block
    expect(kind(55, 130).type).toBe('roof');
    expect(at(55, 130, 0.7)).toBeCloseTo(0.15, 9); // a walker at street level inside the outline stays on the ground
    expect(at(80, 130)).toBeCloseTo(20, 6); // ridge of the hipped tower: its top
    expect(at(71, 130)).toBeCloseTo(20, 6); // the ridge runs into the party wall: no hip towards a neighbour
    expect(at(88, 130)).toBeCloseTo(17 + 3 * 0.2, 5); // the hip on the free side: 2 m in from the eaves
    expect(at(80, 122)).toBeCloseTo(17 + 3 * 0.2, 5);
    // in the carved passage: ground below, the roof of the upper part above
    expect(at(130, 127, 0.7)).toBeCloseTo(0.15, 9);
    expect(at(130, 127)).toBeCloseTo(15, 6);
    expect(at(120, 127, 5)).toBeCloseTo(4, 6); // top of the lower part, under the upper part
  });

  it('answers everywhere, also where nothing is loaded', () => {
    expect(at(-500, 3000)).toBe(0);
    expect(kind(-500, 3000)).toMatchObject({ type: 'none', loaded: false });
    expect(ground.isLoaded(...W(100, 50))).toBe(true);
    expect(ground.isLoaded(...W(-500, 3000))).toBe(false);
    const mid = world('mid');
    expect(mid.ground.isLoaded(...W(100, 50))).toBe(false);
    expect(mid.ground.hasGround(...W(100, 50))).toBe(true);
    expect(mid.ground.heightAt(...W(100, 107))).toBe(0);
    expect(mid.ground.heightAt(...W(55, 130))).toBeCloseTo(0.15, 9); // no roofs at mid
  });

  it('is fast enough for crowds', () => {
    const t0 = performance.now();
    let sum = 0;
    for (let k = 0; k < 200000; k++) sum += ground.heightAt((k * 37) % 250, -((k * 91) % 250), 1);
    const ms = performance.now() - t0;
    expect(Number.isFinite(sum)).toBe(true);
    expect(ms).toBeLessThan(1500); // 200 000 queries; a frame with 500 agents needs 500
  });
});

describe('collision.resolve', () => {
  const { collision, store } = world();
  const out = { x: 0, y: 0, z: 0 };
  const walk = (from, to, y = 0.15, radius = 0.3, height = 1.8) => {
    const [fx, fz] = W(...from);
    const [tx, tz] = W(...to);
    collision.resolve({ x: fx, y, z: fz }, { x: tx, y, z: tz }, radius, height, out);
    return { e: out.x, n: -out.z };
  };

  it('stops at a wall and slides along it', () => {
    const r = walk([50, 118], [51, 121]); // into the south wall of the block (n = 120)
    expect(r.n).toBeCloseTo(120 - 0.3, 3);
    expect(r.e).toBeCloseTo(51, 3);
    const free = walk([50, 110], [52, 112]);
    expect(free.e).toBeCloseTo(52, 9);
    expect(free.n).toBeCloseTo(112, 9);
  });

  it('does not tunnel in one long step, up to the speed it promises to handle', () => {
    const r = walk([50, 118], [50, 122]); // 4 m in one frame: 240 m/s at 60 fps
    expect(r.n).toBeLessThanOrEqual(120 - 0.3 + 1e-3);
    // beyond that it steps aside instead of pretending (fast flight)
    const fast = walk([50, 100], [50, 160]);
    expect(fast.n).toBeCloseTo(160, 9);
  });

  it('lets a body that is inside walk out', () => {
    const r = walk([50, 121], [50, 119]);
    expect(r.n).toBeLessThan(120);
  });

  it('leaves the carved passage open and the walls beside it closed', () => {
    let p = [130, 118];
    for (let k = 0; k < 40; k++) {
      const r = walk(p, [p[0], p[1] + 0.5]);
      p = [r.e, r.n];
    }
    expect(p[1]).toBeGreaterThan(137); // through the 4 m corridor and out the other side
    expect(Math.abs(p[0] - 130)).toBeLessThan(0.01);
    const blocked = walk([120, 118], [120, 122]);
    expect(blocked.n).toBeLessThanOrEqual(120 - 0.3 + 1e-3);
    // inside the corridor its side walls hold
    const side = walk([130, 127], [127, 127]);
    expect(side.e).toBeCloseTo(128 + 0.3, 3);
  });

  it('respects heights: on a roof only taller neighbours block', () => {
    // standing on the 12 m roof, walking east into the 20 m tower (shared wall at e = 70)
    const r = walk([68, 130], [71, 130], 12);
    expect(r.e).toBeCloseTo(70 - 0.3, 3);
    // walking off the roof to the south: the block's own walls end under the feet
    const off = walk([55, 121], [55, 118], 12);
    expect(off.n).toBeCloseTo(118, 9);
    // flying above everything
    const high = walk([50, 110], [50, 130], 30);
    expect(high.n).toBeCloseTo(130, 9);
  });

  it('keeps a walker on the bridge inside the parapets', () => {
    const y = 0.15 + 1.5;
    const r = walk([210, 107], [210, 99], y);
    expect(r.n).toBeGreaterThan(98 + 0.3 + 0.25);
    const along = walk([205, 107], [215, 107], y);
    expect(along.e).toBeCloseTo(215, 6);
  });

  it('forgets a tile that is unloaded', () => {
    store.removeSolids('b:0_0');
    const r = walk([50, 118], [51, 121]);
    expect(r.n).toBeCloseTo(121, 9);
  });
});

describe('item grids', () => {
  it('triHeightAt finds the highest triangle under a limit', () => {
    const tris = new Float32Array([0, 1, 0, 10, 1, 0, 0, 1, 10, 0, 5, 0, 10, 5, 0, 0, 5, 10, 0, 0, 0, 10, 10, 0, 0, 0, 10]);
    const grid = buildItemGrid(tris, 3, 9, 0, 2, 3, 3, 4);
    expect(triHeightAt(grid, tris, 2, 2, Infinity)).toBeCloseTo(5, 6);
    expect(triHeightAt(grid, tris, 2, 2, 3)).toBeCloseTo(2, 6); // the sloped one: y = x at z = 2
    expect(triHeightAt(grid, tris, 2, 2, 1.5)).toBeCloseTo(1, 6);
    expect(triHeightAt(grid, tris, 2, 2, 0.5)).toBe(-Infinity);
    expect(triHeightAt(grid, tris, 9, 9, Infinity)).toBe(-Infinity);
    expect(triHeightAt(null, tris, 2, 2, Infinity)).toBe(-Infinity);
  });

  it('pushOutOfSegments is one-sided and height-aware', () => {
    // a wall along x from (0,0) to (10,0); blocking side is +z ... the normal (-(z2-z1), x2-x1) = (0, 10)
    const segs = new Float32Array([0, 0, 10, 0, 0, 3]);
    const grid = buildItemGrid(segs, 1, 6, 0, 1, 2, 2, 8);
    const p = { x: 5, z: 0.1 };
    expect(pushOutOfSegments(grid, segs, p, 0.3, 0, 1.8, 0.55)).toBe(true);
    expect(p.z).toBeCloseTo(0.3, 9);
    const behind = { x: 5, z: -0.1 };
    expect(pushOutOfSegments(grid, segs, behind, 0.3, 0, 1.8, 0.55)).toBe(false);
    const above = { x: 5, z: 0.1 };
    expect(pushOutOfSegments(grid, segs, above, 0.3, 2.6, 4.4, 0.55)).toBe(false); // the wall top is a step
    const corner = { x: 10.1, z: 0.1 };
    expect(pushOutOfSegments(grid, segs, corner, 0.3, 0, 1.8, 0.55)).toBe(true);
    expect(Math.hypot(corner.x - 10, corner.z)).toBeCloseTo(0.3, 9);
  });
});

describe('buildBuildings', () => {
  const tile = testTile();
  // the plain volumes; what stands on the roofs is tested in roofscape.test.js
  const near = buildBuildings(tile, { lod: 'near', roofscape: false });
  const mid = buildBuildings(tile, { lod: 'mid', roofscape: false });

  it('skips outlines that parts replace and draws everything else', () => {
    expect(near.stats.volumes).toBe(5);
    expect(near.stats.skipped).toBe(0);
    expect(mid.stats.volumes).toBe(5);
  });

  it('has the documented attributes', () => {
    // the layout of src/world/facade/writer.js, the same at every level of detail
    const a = near.mesh.attributes;
    const keys = ['aCell', 'aSeed', 'aSurf', 'aTrim', 'aWin', 'color', 'normal', 'position', 'uv'];
    expect(Object.keys(a).sort()).toEqual(keys);
    expect(Object.keys(mid.mesh.attributes).sort()).toEqual(keys);
    const n = near.mesh.count;
    expect(a.position.length).toBe(n * 3);
    expect(a.aWin.length).toBe(n * 4);
    expect(a.aSurf.length).toBe(n * 4);
    expect(a.aSeed.length).toBe(n);
    expect(mid.solids).toBeNull();
    expect(near.solids.segs.length / 6).toBe(5 * 4);
  });

  it('walls reach the ground, start at min height when there is one, and face outwards', () => {
    const m = near.mesh;
    const a = m.attributes;
    let minY = Infinity;
    let underside = 0;
    for (let v = 0; v < m.count; v++) {
      const type = a.aSurf[v * 4];
      const y = a.position[v * 3 + 1];
      // at near the walls are the facade surfaces (codes 16..63 of src/world/facade/writer.js)
      if (type === SURF_WALL || (type >= 16 && type < 64)) minY = Math.min(minY, y);
      if (type === SURF_UNDERSIDE) {
        underside++;
        expect(y).toBeCloseTo(4, 6);
        expect(a.normal[v * 3 + 1]).toBe(-127);
      }
      if (type === SURF_ROOF) expect(a.normal[v * 3 + 1]).toBeGreaterThan(0);
    }
    expect(minY).toBe(0);
    expect(underside).toBe(4);
    // every triangle's geometric normal agrees with its stored normal
    const p = a.position;
    for (let i = 0; i < m.index.length; i += 3) {
      const [i0, i1, i2] = [m.index[i], m.index[i + 1], m.index[i + 2]];
      const ux = p[i1 * 3] - p[i0 * 3];
      const uy = p[i1 * 3 + 1] - p[i0 * 3 + 1];
      const uz = p[i1 * 3 + 2] - p[i0 * 3 + 2];
      const vx = p[i2 * 3] - p[i0 * 3];
      const vy = p[i2 * 3 + 1] - p[i0 * 3 + 1];
      const vz = p[i2 * 3 + 2] - p[i0 * 3 + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const dot = nx * a.normal[i0 * 3] + ny * a.normal[i0 * 3 + 1] + nz * a.normal[i0 * 3 + 2];
      expect(dot).toBeGreaterThan(0);
    }
  });

  it('the whole mesh is a closed volume (signed volume equals the sum of the solids)', () => {
    // at mid: the near level adds what stands out of the walls (cornices, belts, plinths)
    const m = mid.mesh;
    const p = m.attributes.position;
    let vol = 0;
    for (let i = 0; i < m.index.length; i += 3) {
      const a = m.index[i] * 3;
      const b = m.index[i + 1] * 3;
      const c = m.index[i + 2] * 3;
      vol += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
    }
    // walls + roofs + undersides; volumes standing on the ground are open below, which the formula sees as a
    // missing face at y = 0 contributing nothing. Expected: block + tower (17 m prism + roof: a ridge from the
    // party wall to the middle, 10 m of triangular prism, then half a pyramid) + two lower parts + upper part.
    const tower = 20 * 20 * 17 + (20 * 3 * 10) / 2 + (20 * 20 * 3) / 3 / 2;
    const expected = 30 * 20 * 12 + tower + 2 * (18 * 15 * 4) + 40 * 15 * 11;
    expect(vol).toBeCloseTo(expected, 0);
  });

  it('window coordinates at mid: cells along the wall, floors up it, none on blind walls', () => {
    // (the facade's own tests are in tests/facade.test.js)
    const m = mid.mesh;
    const a = m.attributes;
    let party = 0;
    for (let v = 0; v < m.count; v++) {
      const code = a.aSurf[v * 4];
      if (code !== SURF_WALL && code !== 20) continue;
      const flags = a.aSurf[v * 4 + 2];
      if (flags & 1 || flags & 4) {
        party++;
        expect(code).toBe(20); // a blind wall: no window grid
        continue;
      }
      if (code !== SURF_WALL) continue;
      const cells = a.aWin[v * 4 + 3];
      const u = a.uv[v * 2];
      const f = a.uv[v * 2 + 1];
      expect(cells).toBeGreaterThan(0);
      // the cells lie inside the wall with less than a cell of margin at either end
      expect(u).toBeGreaterThan(-1);
      expect(u).toBeLessThan(cells + 1);
      // floors count from the top of the plinth: the base is below floor 0, the top above the last floor
      const levels = a.aSurf[v * 4 + 1];
      expect(f <= 1e-4 || f >= levels - 1e-4).toBe(true);
      // window width and head and sill heights are fractions of a cell and of a floor
      expect(a.aCell[v * 4]).toBeGreaterThan(0);
      expect(a.aCell[v * 4 + 1]).toBeLessThan(a.aCell[v * 4 + 2]);
    }
    // two party walls (one quad each) and two passage walls; a passage wall is cut into a few quads where its
    // shade ramps into the tunnel (facade/emit.js passageFace)
    expect(party).toBeGreaterThanOrEqual(4 * 4);
    expect(party % 4).toBe(0);
  });

  it('parts of one building share the seed; buildings differ', () => {
    const a = near.mesh.attributes;
    const seeds = new Set();
    for (let v = 0; v < near.mesh.count; v++) seeds.add(a.aSeed[v]);
    expect(seeds.size).toBe(3);
  });

  it('footprint() cleans rings and keeps flags in step', () => {
    const f = footprint({ p: [[0, 0, 1000, 0, 1000, 0, 1000, 1000, 0, 1000]], wf: [[2, 9, 1, 0, 4]] });
    expect(f.rings[0]).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
    expect(f.flags[0]).toEqual([2, 1, 0, 4]);
    // a clockwise outer ring is turned round, with its flags
    const g = footprint({ p: [[0, 0, 0, 1000, 1000, 1000, 1000, 0]], wf: [[1, 2, 3, 4]] });
    expect(g.rings[0]).toEqual([10, 0, 10, 10, 0, 10, 0, 0]);
    expect(g.flags[0]).toEqual([3, 2, 1, 4]);
    expect(footprint({ p: [[0, 0, 1, 0]] })).toBeNull();
  });

  it('survives broken input', () => {
    const bad = buildBuildings({ buildings: [{ id: 9, h: 10, p: [[0, 0, 100, 0]] }, { id: 10, h: 0, p: [rc(0, 0, 5, 5)] }, null, { id: 11, h: 8, lv: 2, rs: 'nonsense', rh: 2, p: [rc(10, 10, 20, 20)] }] }, {});
    expect(bad.stats.volumes).toBe(1);
    expect(bad.mesh.triangles).toBeGreaterThan(0);
    expect(buildBuildings({}, {}).mesh).toBeNull();
    expect(buildTerrain({}, { i: 0, j: 0 }).land.triangles).toBe(2); // just the bed
  });
});

describe('palette', () => {
  it('is deterministic and prefers tagged colours', () => {
    const b = { id: 12345, ar: 'classicism', era: 'historic', rs: 'hipped', rh: 3 };
    expect(buildingColors(b, {})).toEqual(buildingColors(b, {}));
    // (a tagged wall within the saturation ceiling of architecture.md 5.6 is used as it is)
    const tagged = buildingColors({ ...b, c: '#8e8a84', rc: '#445566' }, {});
    expect(tagged.wall).toEqual([0x8e, 0x8a, 0x84]);
    expect(tagged.court).toEqual([0x8e, 0x8a, 0x84]);
    expect(tagged.roof).toEqual([0x44, 0x55, 0x66]);
    // parts take the wall colour of their building
    expect(buildingColors({ id: 1, b: 12345, ar: 'classicism', era: 'historic' }, {}).wall).toEqual(buildingColors(b, {}).wall);
    const unknown = buildingColors({ id: 5, era: 'historic' }, { facadePalette: ['#aabbcc'] });
    expect(Math.abs(unknown.wall[0] - 0xaa)).toBeLessThan(20);
  });

  it('colour helpers', () => {
    expect(hexToRgb('#ff8000')).toEqual([255, 128, 0]);
    expect(hexToRgb('red')).toBeNull();
    expect(srgbToLinearByte(0)).toBe(0);
    expect(srgbToLinearByte(255)).toBe(255);
    expect(srgbToLinearByte(128)).toBe(55);
    expect(areaColor('grass')).toHaveLength(3);
    expect(areaColor('footway', 'sett')).toEqual(hexToRgb('#847c77'));
    expect(styleIndex('petrine_baroque')).toBe(1);
    expect(styleIndex('nope')).toBe(0);
  });
});
