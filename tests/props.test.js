import { describe, it, expect } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { Builder } from '../src/world/props/geom.js';
import { MODELS, MODEL, buildModels } from '../src/world/props/models.js';
import { composeMatrix } from '../src/world/props/renderer.js';
import { yawFacing, yawAlong, localToPlan, tintOf, placeTile } from '../src/world/props/place.js';
import { TileMask, fillRings, GROUND, AREA } from '../src/world/props/mask.js';
import propsSystem from '../src/world/props.js';
import { STRIDE, I, HEAD_STRIDE, HEAD, SEAT_STRIDE, FACE } from '../src/world/props/kinds.js';

const T = 250;

/** A square ring of tile centimetres from metres. */
const square = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];

/** Instances of one model in a placement result. */
function instancesOf(res, id) {
  const out = [];
  for (let k = 0; k < res.models.length; k++) {
    if (res.models[k] !== MODEL[id]) continue;
    const r = k * STRIDE;
    out.push({ k, x: res.inst[r + I.X], y: res.inst[r + I.Y], z: res.inst[r + I.Z], yaw: res.inst[r + I.YAW], sx: res.inst[r + I.SX], sy: res.inst[r + I.SY] });
  }
  return out;
}

describe('props: geometry builder', () => {
  it('builds a closed box of 12 triangles with unit outward normals', () => {
    const b = new Builder();
    b.box(-1, 0, -1, 1, 2, 1);
    const m = b.finish();
    expect(m.triangles).toBe(12);
    expect(m.bounds).toEqual([-1, 0, -1, 1, 2, 1]);
    const P = m.attributes.position;
    const N = m.attributes.normal;
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, bb, c] = [m.index[t], m.index[t + 1], m.index[t + 2]].map((i) => new Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
      const face = new Vector3().subVectors(bb, a).cross(new Vector3().subVectors(c, a)).normalize();
      const i = m.index[t];
      const n = new Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).divideScalar(127);
      expect(n.length()).toBeCloseTo(1, 1);
      // the winding agrees with the normal, and the normal points away from the centre
      expect(face.dot(n)).toBeGreaterThan(0.9);
      const centre = new Vector3().add(a).add(bb).add(c).divideScalar(3).sub(new Vector3(0, 1, 0));
      expect(centre.dot(n)).toBeGreaterThan(0);
    }
  });

  it('builds every furniture model finite, within its triangle budget', () => {
    const models = buildModels();
    expect(models.length).toBe(MODELS.length);
    let total = 0;
    models.forEach((m, k) => {
      const id = MODELS[k].id;
      expect(m.triangles, id).toBeGreaterThan(0);
      expect(m.triangles, id).toBeLessThan(1600);
      for (const v of m.attributes.position) expect(Number.isFinite(v), id).toBe(true);
      for (const v of m.attributes.aAux) expect(Number.isFinite(v), id).toBe(true);
      // models stand on their origin: nothing deep below the ground (the arm hangs from its mounting height)
      if (id !== 'sig_arm') expect(m.bounds[1], id).toBeGreaterThan(-0.6);
      total += m.triangles;
    });
    expect(total).toBeLessThan(15000);
  });
});

describe('props: frames', () => {
  it('composes the same matrix as three (yaw about y, then lean about x, then scale)', () => {
    const out = new Float32Array(16);
    for (const [yaw, lean, sx, sy, sz] of [
      [0, 0, 1, 1, 1],
      [0.7, 0, 2, 1, 0.5],
      [-2.1, 0.05, 1, 1.3, 1],
      [Math.PI, -0.1, 0.8, 0.9, 1.1],
    ]) {
      composeMatrix(out, 0, 3, 4, 5, yaw, lean, sx, sy, sz);
      const m = new Matrix4().makeTranslation(3, 4, 5).multiply(new Matrix4().makeRotationY(yaw)).multiply(new Matrix4().makeRotationX(lean)).multiply(new Matrix4().makeScale(sx, sy, sz));
      for (let k = 0; k < 16; k++) expect(out[k]).toBeCloseTo(m.elements[k], 5);
    }
  });

  it('turns the model front (+z) to a plan direction and its +x along one', () => {
    const m = new Float32Array(16);
    for (const [fx, fy] of [
      [0, 1],
      [1, 0],
      [-0.6, 0.8],
      [0.28, -0.96],
    ]) {
      composeMatrix(m, 0, 0, 0, 0, yawFacing(fx, fy), 0, 1, 1, 1);
      // model +z → world (m[8], m[10]) → plan (x, -z)
      expect(m[8]).toBeCloseTo(fx, 5);
      expect(-m[10]).toBeCloseTo(fy, 5);
      composeMatrix(m, 0, 0, 0, 0, yawAlong(fx, fy), 0, 1, 1, 1);
      expect(m[0]).toBeCloseTo(fx, 5);
      expect(-m[2]).toBeCloseTo(fy, 5);
    }
  });

  it('maps local offsets to plan offsets like the instance matrix does', () => {
    const m = new Float32Array(16);
    for (const yaw of [0, 0.4, 2.5, -1.2]) {
      composeMatrix(m, 0, 0, 0, 0, yaw, 0, 1, 1, 1);
      const [lx, lz] = [0.7, -1.3];
      const wx = m[0] * lx + m[8] * lz;
      const wz = m[2] * lx + m[10] * lz;
      const [px, py] = localToPlan(yaw, lx, lz);
      expect(px).toBeCloseTo(wx, 5);
      expect(py).toBeCloseTo(-wz, 5);
    }
  });

  it('packs tints as 24-bit integers that are never zero', () => {
    expect(tintOf('#000000')).toBe(1);
    expect(tintOf('#FF0000')).toBe(0xff0000);
    expect(tintOf('#1C1E1F')).toBe(0x1c1e1f);
  });
});

describe('props: tile mask', () => {
  it('fills a ring with about its area', () => {
    const N = 100;
    const grid = new Uint8Array(N * N);
    fillRings(grid, N, 0.5, [square(10, 10, 20, 15)], 3);
    let n = 0;
    for (const v of grid) if (v === 3) n++;
    expect(n * 0.25).toBeGreaterThan(48);
    expect(n * 0.25).toBeLessThan(52);
  });

  it('knows roads, buildings, gardens and free pavement', () => {
    const tile = {
      roads: [{ p: [square(0, 100, 250, 110)] }],
      buildings: [{ p: [square(20, 20, 40, 40)], h: 15 }],
      areas: [{ k: 'park', p: [square(100, 20, 150, 60)] }],
    };
    const m = new TileMask(tile, T);
    expect(m.at(50, 105)).toBe(GROUND.ROAD);
    expect(m.at(30, 30)).toBe(GROUND.BUILDING);
    expect(m.at(60, 60)).toBe(GROUND.LAND);
    expect(m.at(-1, 5)).toBe(GROUND.OUT);
    expect(m.areaAt(120, 40)).toBe(AREA.GARDEN);
    expect(m.free(60, 60, 1)).toBe(true);
    expect(m.free(41, 30, 2)).toBe(false);
  });
});

describe('props: placement', () => {
  // a primary road along y = 105 (14 m wide), a signal for the eastbound traffic on its south kerb, a
  // signalised crossing, a park with a bench, an unsignalised crossing on a side street
  const tile = {
    ways: [
      { k: 'primary', w: 14, pl: [0, 10500, 25000, 10500] },
      { k: 'residential', w: 7, pl: [20000, 0, 20000, 10500] },
    ],
    roads: [{ p: [square(0, 98, 250, 112)] }, { p: [square(196.5, 0, 203.5, 98)] }],
    areas: [{ k: 'park', p: [square(20, 20, 80, 80)] }],
    buildings: [{ p: [square(100, 20, 150, 60)], h: 18, era: 'historic' }],
    props: [
      { k: 'signal', x: 6000, y: 9750, d: 90 },
      { k: 'crossing', x: 6500, y: 10500, d: 90, w: 14, sg: 1 },
      { k: 'crossing', x: 20000, y: 5000, d: 0, w: 7 },
      { k: 'bench', x: 5000, y: 5000, d: 0 },
    ],
  };
  const res = placeTile(tile, { i: 0, j: 0, tileSize: T, density: 1 });

  it('produces finite records', () => {
    for (const a of [res.inst, res.faces, res.heads, res.seats, res.segs]) for (const v of a) expect(Number.isFinite(v)).toBe(true);
    expect(res.inst.length).toBe(res.models.length * STRIDE);
    expect(res.faces.length % STRIDE).toBe(0);
  });

  it('turns the vehicle heads to the oncoming traffic and lists them for nav', () => {
    const heads = [];
    for (let o = 0; o < res.heads.length; o += HEAD_STRIDE) heads.push({ k: res.heads[o], x: res.heads[o + 1], z: res.heads[o + 2], d: res.heads[o + 3], kind: res.heads[o + 4] });
    const veh = heads.filter((h) => h.kind === HEAD.VEHICLE);
    expect(veh.length).toBeGreaterThan(0);
    for (const h of veh) {
      expect(h.d).toBe(90);
      expect(h.x).toBeCloseTo(60, 3);
      expect(h.z).toBeCloseTo(-97.5, 3);
      const yaw = res.inst[h.k * STRIDE + I.YAW];
      // the lights look west, against the eastbound traffic
      expect(Math.sin(yaw)).toBeCloseTo(-1, 5);
      const id = Object.keys(MODEL).find((n) => MODEL[n] === res.models[h.k]);
      expect(['sig_head', 'sig_head_s']).toContain(id);
    }
    // the signalised crossing has a pedestrian head at both ends, across the road
    const ped = heads.filter((h) => h.kind === HEAD.PED);
    expect(ped.length).toBe(2);
    const zs = ped.map((h) => -h.z).sort((a, b) => a - b);
    expect(zs[0]).toBeLessThan(98);
    expect(zs[1]).toBeGreaterThan(112);
    for (const h of ped) expect(Math.abs(h.x - 65)).toBeLessThan(1.5);
  });

  it('puts a 5.19 crossing sign on each side of the unsignalised crossing, facing the traffic', () => {
    const faces = [];
    for (let o = 0; o < res.faces.length; o += STRIDE) if (res.faces[o + 8] === FACE.CROSS) faces.push({ x: res.faces[o], z: res.faces[o + 2], yaw: res.faces[o + 3] });
    const side = faces.filter((f) => Math.abs(-f.z - 50) < 5);
    expect(side.length).toBe(2);
    const xs = side.map((f) => f.x).sort((a, b) => a - b);
    expect(xs[0]).toBeLessThan(196.5);
    expect(xs[1]).toBeGreaterThan(203.5);
    for (const f of side) {
      // the sign east of the road serves the northbound traffic (it keeps the sign on its right): faces south
      const fy = -Math.cos(f.yaw);
      if (f.x > 200) expect(fy).toBeCloseTo(-1, 3);
      else expect(fy).toBeCloseTo(1, 3);
    }
  });

  it('gives the garden bench a seat facing its mapped bearing, and a box that stops the player', () => {
    expect(res.seats.length).toBe(SEAT_STRIDE);
    const [x, h, z, yaw, len] = res.seats;
    expect(x).toBeCloseTo(50, 3);
    expect(z).toBeCloseTo(-50, 3);
    expect(h).toBeGreaterThan(0.35);
    expect(h).toBeLessThan(0.55);
    expect(len).toBeGreaterThan(1.2);
    // bearing 0: faces north (world -z)
    expect(Math.sin(yaw)).toBeCloseTo(0, 5);
    expect(Math.cos(yaw)).toBeCloseTo(-1, 5);
    const bench = res.models.findIndex((m) => [MODEL.bench_bn1, MODEL.bench_bn2].includes(m));
    expect(bench).toBeGreaterThanOrEqual(0);
  });

  it('stands wheel guards at both jambs of a carriage arch, just off the wall', () => {
    const facade = {
      walls: [{ kind: 'court', a: [120, 20], b: [150, 20], dir: [1, 0], normal: [0, -1], ground: [{ type: 'arch', u0: 4, u1: 7, real: true }], base: 0, bid: 77, depthAt: () => 0 }],
    };
    let guards = [];
    // the probability is per arch: try a few building ids until one is chosen
    for (let bid = 1; bid < 40 && !guards.length; bid++) {
      facade.walls[0].bid = bid;
      const r = placeTile({ buildings: tile.buildings }, { i: 0, j: 0, tileSize: T, facade });
      guards = [...instancesOf(r, 'guard_iron'), ...instancesOf(r, 'guard_granite')];
    }
    expect(guards.length).toBe(2);
    const xs = guards.map((g) => g.x).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(124.1, 3);
    expect(xs[1]).toBeCloseTo(126.9, 3);
    for (const g of guards) {
      expect(-g.z).toBeCloseTo(20 - 0.16, 3);
      // they face out of the wall (south)
      expect(-Math.cos(g.yaw)).toBeCloseTo(-1, 3);
    }
  });
  it('lays the underpass stairs of a free-standing metro entrance along the street, none at a vestibule', () => {
    const t = {
      ways: [{ k: 'primary', w: 14, pl: [0, 10500, 25000, 10500] }],
      roads: [{ p: [square(0, 98, 250, 112)] }],
      buildings: [{ p: [square(150, 60, 200, 90)], h: 18 }],
      props: [
        { k: 'subway', x: 4000, y: 9200, n: 'Сенная площадь' },
        { k: 'subway', x: 17500, y: 9200, n: 'Садовая' },
      ],
    };
    const r = placeTile(t, { i: 0, j: 0, tileSize: T });
    const wells = instancesOf(r, 'subway_stair');
    expect(wells.length).toBe(1);
    const w = wells[0];
    expect(w.x).toBeCloseTo(40, 5);
    // the well runs along the street (east or west), not into the roadway
    expect(Math.abs(Math.sin(w.yaw))).toBeCloseTo(1, 5);
    // and stops the walker: a closed box of four segments around it
    expect(r.segs.length).toBeGreaterThanOrEqual(24);
  });
});

describe('props: containers of the yards', () => {
  it('are kept while the walker is near and forgotten behind him, with their look and their solids', () => {
    // a yard with containers every 60 m of a long street
    const solids = [];
    const sys = Object.create(propsSystem);
    Object.assign(sys, {
      renderer: { distance: 150 },
      _binSpots: new Map(),
      _binCount: 0,
      _bins: null,
      _groundAt: () => 0.15,
      _ctx: {
        world: {
          animals: { bins: (x, z, r) => Array.from({ length: 200 }, (_, k) => ({ x: k * 60, z: 0, yaw: 0 })).filter((s) => Math.hypot(s.x - x, s.z - z) < r) },
          tiles: { query: { removeSolids: () => (solids.length = 0), addSolids: (id, i, j, arr) => solids.push(arr) } },
        },
      },
    });
    const look = () => {
      const m = new Map();
      for (let k = 0; k < sys._bins.models.length; k++) m.set(`${sys._bins.mats[k * 16 + 12].toFixed(2)}`, sys._bins.inst[k * STRIDE + I.SEED]);
      return m;
    };
    sys._updateBins({ x: 0, z: 0 });
    const first = sys._bins.models.length;
    expect(first).toBeGreaterThan(0);
    let most = 0, before = look();
    for (let x = 0; x <= 11000; x += 20) {
      sys._updateBins({ x, z: 0 });
      most = Math.max(most, sys._bins.models.length, sys._binSpots.size);
      const now = look();
      for (const [key, seed] of now) if (before.has(key)) expect(before.get(key)).toBe(seed); // the ones in sight never change
      before = now;
      expect(solids[0].length).toBe(sys._bins.models.length * 4 * 6);
    }
    expect(sys._binCount).toBeGreaterThan(180); // the whole street was laid out
    expect(most).toBeLessThan(first * 8); // but only the part around the walker is there
  });
});
