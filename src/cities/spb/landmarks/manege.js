/**
 * Конногвардейский манеж, the Horse Guards Riding Hall (G. Quarenghi, 1804–1807 [K]). Dossier:
 * docs/style/landmarks.md §4.4.
 *
 * Local frame: origin = the middle of the hall's box, +z = the long axis towards the show front (≈ 59°, the
 * end facing the Admiralty and the Alexander Garden), +x = 329° (Konnogvardeisky Boulevard side), −x = the
 * St Isaac's Square side with the side risalit.
 *
 * A long plain hall 139 × 35 m [M], eaves 13.1 m, a low gabled roof 4.5 m high [M]. The show is the end towards
 * +z: a deep portico of eight Tuscan-Doric columns [K] under a pediment that is the gable of the hall itself;
 * in front of it, on tall pedestals, the two marble Dioscuri, each a naked youth holding a rearing horse
 * (P. Triscorni, 1810) [K] (OSM maps both groups: ≈ 2.5 m in front of the outline). Wall `#ECE3C0`, columns and
 * trim white. The long walls (high round-headed windows over a blind lower storey, a Doric frieze of triglyphs)
 * and the side risalit's pilasters are an estimate in Quarenghi's manner, not a survey.
 */
import { portico } from '../../../world/landmark/ext/isaac-admiralty/index.js';

export const meta = {
  id: 'manege',
  name: 'Конногвардейский манеж',
  replaces: [-11284410],
  at: { e: -741.97, n: -562.87 },
  facing: 59.04,
  ground: 'curb',
  radius: 80,
  height: 19.2,
  clear: [{ x: 1.3, z: 72, r: 17, props: true }],
  flood: { color: '#FFF1DC', strength: 1.05 },
  studio: { detail: [1.5, 9, 66, 30, 25, 6] },
};

const XL = -14.4, XR = 17.47; // the long walls (the St Isaac's side wall steps 1 m in OSM: taken as one line)
const CX = (XL + XR) / 2, HW = (XR - XL) / 2;
const ZS = -69.5, ZE = 69.5; // the ends of the outline
const ZW = 62.4; // the end wall behind the portico
const RX = -17.5, RZ0 = -7.0, RZ1 = 10.4; // the side risalit (St Isaac's side)
const EAVE = 13.1, ENT = 2.7, PLINTH = 0.8, RISE = 4.5;
const WALL_TOP = EAVE - ENT;
const DIOSCURI = [[-11.3, 72.1, 1], [13.9, 71.9, -1]]; // [x, z, side]: the mapped groups, horse turned outwards

/** The hall's ring, left to right seen from outside, starting at the portico end. */
function ring() {
  return [[XL, ZW], [XR, ZW], [XR, ZS], [XL, ZS], [XL, RZ0], [RX, RZ0], [RX, RZ1], [XL, RZ1]];
}

/** The two slopes of the roof over the hall, from the far end to the back of the portico's pediment. */
function gableRoof(g, z0, z1, over) {
  const xl = XL - over, xr = XR + over, y = EAVE - 0.02, top = EAVE + RISE;
  g.quad([xl, y, z1], [CX, top, z1], [CX, top, z0], [xl, y, z0]);
  g.quad([CX, top, z1], [xr, y, z1], [xr, y, z0], [CX, top, z0]);
}

/** A Dioscurus: a naked youth holding a rearing horse by the bridle, on a tall granite pedestal. */
function dioscurus(g, k, Q, side) {
  g.mat(Q.granite).flood(0.8);
  g.box({ w: 3.2, h: 0.4, d: 4.2 });
  g.box({ w: 2.8, h: 3.0, d: 3.8, y: 0.4 });
  g.box({ w: 3.1, h: 0.35, d: 4.1, y: 3.4 });
  g.mat(Q.marble).flood(1.5);
  g.box({ w: 2.5, h: 0.2, d: 3.6, y: 3.75 });
  g.push().at(0, 3.95, 0);
  if (g.far) {
    g.box({ w: 1.0, h: 2.6, d: 3.2, z: 0.2 });
  } else {
    g.push().at(-side * 0.35, 0, -0.4).rotY(side * 18);
    const horse = () => g.horse({ h: 2.1, pose: { base: 'rear', pitch: 34, neck: 20 } });
    if (g.mid) g.withLod('far', horse);
    else horse();
    g.pop();
    g.push().at(side * 1.0, 0, 0.6).rotY(-side * 30);
    // the Quirinal Dioscuri (marble copies by Triscorni): nude athletic youths with short curls, one arm up at the
    // bridle; walk-up figures, so the high detail at near
    const youth = () => g.figure({ h: 2.5, robe: 'none', build: 'heroic', hair: 'curls', detail: g.near ? 'high' : 'low', seed: side > 0 ? 7 : 8, pose: { base: 'stride', armR: side > 0 ? [130, 40, 15] : [30, 40, 30], armL: side > 0 ? [30, 40, 30] : [130, 40, 15], lean: -8 } });
    if (g.mid) g.withLod('far', youth);
    else youth();
    g.pop();
  }
  g.pop();
}

/** The hall's walls, cornice and the side risalit. */
function hall(g, k, Q) {
  g.mat(Q.wall).flood(1).ao(1);
  const near = !g.far;
  g.facade({
    path: ring(),
    closed: true,
    y: 0,
    bay: 6.2,
    margin: 1.6,
    plinth: { h: PLINTH, proj: 0.15, mat: Q.plinth },
    storeys: near
      ? [
          { h: 4.4, mat: Q.wall, window: null, belt: { h: 0.4, proj: 0.12 } },
          { h: WALL_TOP - PLINTH - 4.4, mat: Q.wall, window: { w: 2.5, h: 4.0, sill: 0.4, head: 'round', keystone: true, surround: { type: 'band', w: 0.25 }, bars: [3, 4], lit: 0.15 } },
        ]
      : [{ h: WALL_TOP - PLINTH, mat: Q.wall, window: { w: 2.5, h: 4.0, sill: 4.8 } }],
    trimMat: Q.trim,
    segments: { 0: { bays: 7, margin: 1.4 }, 4: { blank: true }, 6: { blank: true }, 5: { bays: 3, margin: 1.2 } },
    each: ({ seg, bay, bays, storey }) => {
      if (seg === 0) {
        // the end wall in the portico: the great door in the middle under a lunette, blank either side
        if (storey === 0 && bay === 3) return { door: { w: 3.4, h: 5.6 } };
        if (storey === 1 && bay === 3) return { w: 3.0, h: 3.2, sill: 0.5, head: 'round', keystone: true, surround: { type: 'band', w: 0.25 }, bars: [4, 3], lit: 0.2 };
        return null;
      }
      if (seg === 5 && storey === 0 && bay === 1) return { door: { w: 2.6, h: 4.0 } };
      return undefined;
    },
    order: near ? { order: 'tuscan', type: 'pilaster', from: 0, to: 1, where: (j, bays, seg) => seg === 5 } : undefined,
    cornice: { h: ENT, proj: 1.0, entablature: true, order: 'doric', dentils: false, triglyphs: g.near },
  });
}

/** The side risalit's pediment, over its front face (the face looks to −x). */
function risalitPediment(g, k, Q) {
  g.push().at(RX, EAVE, (RZ0 + RZ1) / 2).rotY(-90);
  g.mat(Q.wall);
  k.pediment(g, { w: RZ1 - RZ0 + 0.6, x: 0, y: 0, z: 0.05, rise: 2.4, depth: XL - RX + 0.9, roofMat: Q.roof, tympanumMat: Q.wall });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const Q = {
    wall: k.mat(k.KIND.plaster, '#ECE3C0'),
    trim: k.mat(k.KIND.plaster, '#F3EFE4'),
    plinth: M.granitePinkBlocks,
    granite: k.mat(k.KIND.polished, '#A39A92'),
    marble: k.mat(k.KIND.marble, '#E6E2D8'),
    roof: M.roofGrey,
    col: k.mat(k.KIND.plaster, '#F3EFE4'),
    steps: k.mat(k.KIND.stone, '#9C918A'),
  };

  hall(g, k, Q);

  /* the roof: two slopes from the far end to the portico; the far end closed by a plain pediment */
  g.mat(Q.roof).flood(0);
  gableRoof(g, ZS - 0.6, ZW + 0.05, 1.0);
  g.mat(Q.wall).flood(1);
  g.push().at(CX, EAVE, ZS).rotY(180);
  k.pediment(g, { w: 2 * HW + 1.6, x: 0, y: 0, z: 0.05, rise: RISE, depth: 0, tympanumMat: Q.wall });
  g.pop();
  if (!g.far) risalitPediment(g, k, Q);

  /* the portico: eight Tuscan columns, a second pair behind the corners, the hall's gable as its pediment */
  g.mat(Q.trim).flood(1.2);
  const cw = 2 * HW - 2.6;
  const p = portico(g, k, {
    order: 'tuscan',
    x: CX,
    y: 0,
    z: ZW,
    w: cw,
    n: 8,
    h: EAVE - ENT - 0.51,
    d: 1.36,
    depth: ZE - 1.2 - ZW,
    steps: 3,
    stepRise: 0.17,
    stepRun: 0.3,
    stepSides: 'f',
    stepMat: Q.steps,
    colMat: Q.col,
    capMat: Q.col,
    baseMat: Q.col,
    rows: [{ dz: (ZE - 1.2 - ZW) / 2, idx: [0, 7] }],
    pilasters: true,
    pilasterMat: Q.trim,
    entablature: { h: ENT, proj: 1.0, order: 'doric', triglyphs: g.near },
    ceilingMat: k.withPattern(Q.trim, 'coffers', 12),
    pediment: { rise: RISE, tympanumMat: Q.wall },
    roofMat: Q.roof,
  });
  void p;

  /* the Dioscuri */
  for (const [x, z, side] of DIOSCURI) {
    g.push().at(x, 0, z);
    dioscurus(g, k, Q, side);
    g.pop();
  }
  return g;
}

/** Walls of the hall, the portico floor and its columns, the two pedestals; the roof is walkable. */
export function collision(c) {
  c.ring(ring(), 0, EAVE);
  c.floor(ring(), EAVE);
  const front = ZE - 1.2;
  c.steps({ x: CX, z: ZW, w: 2 * HW - 0.6, d: 2 * (front - ZW + 0.9 + 3 * 0.3), n: 3, rise: 0.17, run: 0.3 });
  const cw = 2 * HW - 2.6;
  for (let i = 0; i < 8; i++) c.cylinder({ x: CX - cw / 2 + (cw * i) / 7, z: front, r: 0.7, y0: 0, y1: EAVE, n: 8, top: false });
  for (const [x, z] of DIOSCURI) c.box({ x, z, w: 3.2, d: 4.2, y0: 0, y1: 3.95 });
}
