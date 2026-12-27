/**
 * Троицкая башня (1495–1499, Aloisio da Milano; white-stone top 1686): the highest, 80.1 m with the star of 3.5 m. Dossier:
 * docs/style-msk/landmarks-kremlin.md §2.2–2.4. Measured on a photograph from the Troitsky bridge; plan and tiers from the OSM
 * parts of r1360627 (whose 84 m is too much).
 *
 * Local frame: +z over the bridge to the Kutafya (azimuth 286). The world is flat for now, so the gate stands at the foot of the
 * tower; in life the bridge meets it some 7 m over the Alexander Garden: the wall between the gate and the clock is
 * drawn that much taller, which is where the relief will put it.
 */
import { palette, rect, ngon, grow, faces, shaft, lid, course, band, opening, windowRow, ogee, rail, tent, gilt, gateBlock, hoodWindow, post } from '../../../world/landmark/ext/msk-1H/kit.js';
import { frontOgee, laceBelt, pinnacles, belfry, gateWalls } from '../../../world/landmark/ext/msk-1H/lace.js';
import { towerMeta, starVane, FOOT, FLOOD_GATE } from '../../../world/landmark/ext/msk-1H/tower.js';
import { drawVanes, STAR_SPAN } from '../../../world/landmark/ext/msk-1H/star.js';

const CX = 0.35, CZ = -5.4;
const CUBE = rect(19.4, 20, CX, -5.2), OUT = rect(16.4, 11.2, 0.3, 9.7);
/** The gate, passable. */
export const GATE = { w: 4.7, h: 6, x: 0 };
const BELT = 33.2;

export const meta = towerMeta({
  flood: FLOOD_GATE,
  id: 'troitskaya',
  name: 'Троицкая башня',
  at: [-393.14, -179.80],
  facing: 286,
  // the mapped gates are the model's own
  clear: [{ r: 16, props: ['gate'] }],
  height: 80.1,
  radius: 24,
  ids: [-1360627],
  vanes: [starVane(STAR_SPAN.troitskaya, 80.1, CX, CZ)],
  studio: { detail: [0, 40, 0, 32, 20, 4] },
});

export function build(k, env) {
  const g = k.geo(env);
  const P = palette(k, { brick: '#B85238', tent: '#5C9069', rib: '#3F7352', eaves: '#5C9A72' });
  P.obelisk = P.grey;
  lower(g, P);
  cube(g, P);
  laceBelt(g, P, {
    S: grow(CUBE, 0.1), y: BELT + 1.3, corner: { w: 1.7, h: 3, spire: 4.2 }, spring: 2.3, gable: 3.1,
    core: rect(12.4, 12.4, CX, CZ), roof: [BELT + 4.4, BELT + 6.4, rect(12.4, 12.4, CX, CZ)],
  });
  upper(g, P);
  // the tent: middle green tiles, darker thin ribs, no lattice of studs
  tent(g, P, {
    a: ngon(3.9, 8, CX, CZ), b: ngon(0.3, 8, CX, CZ), y: 56.8, h: 18.4, flecks: 0,
    ribs: [P.rib], midMat: P.rib, ribW: 0.17, ribLen: 20,
  });
  gilt(g, P, { x: CX, y: 75, z: CZ, r: 0.36, cone: 0.95, ball: 0.26, pole: 0.7 });
  drawVanes(g, k, env);
  return g;
}

function lower(g, P) {
  gateBlock(g, P, OUT, 0, 23, { gw: GATE.w, gh: GATE.h, x: GATE.x, back: false });
  shaft(g, OUT, FOOT, 0, { skip: [2] });
  // the flat lean-to roof with a dark edge
  g.mat(P.iron);
  band(g, OUT, 22.9, [[0, 0], [0.25, 0], [0.25, 0.16], [0, 0.16]]);
  g.mat(P.eaves);
  shaft(g, grow(OUT, 0.2), 23.05, 25.2, { to: rect(16.4, 0.4, 0.3, 4.6) });
  if (g.far) return;
  faces(g, OUT, (w, i) => {
    if (i === 2) return;
    // corner strips on white blocks
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.75);
      g.mat(P.brick).box({ w: 1.5, h: 23, d: 0.2, x, z: 0.1, open: 'kb' });
      g.mat(P.white).box({ w: 1.75, h: 1.1, d: 0.42, x, y: 4.6, z: 0.21, open: 'k' });
      if (g.near) g.box({ w: 1.95, h: 0.3, d: 0.54, x, y: 5.7, z: 0.27, open: 'k' }).box({ w: 1.85, h: 0.2, d: 0.48, x, y: 4.4, z: 0.24, open: 'k' });
    }
    if (i) {
      for (const [x, y] of [[-2.8, 6], [2.8, 6], [0, 11.5], [-2.8, 17], [2.8, 17]]) opening(g, P, { w: 0.7, h: 1.7, x, y, glass: true, frame: P.white });
      return;
    }
    // the raised panel round the gate and the clock
    g.mat(P.brick);
    for (const s of [-1, 1]) g.box({ w: 0.28, h: 13.6, d: 0.16, x: s * 2.75, y: 7.2, z: 0.08, open: 'kb' });
    g.box({ w: 5.8, h: 0.28, d: 0.16, y: 20.8, z: 0.08, open: 'k' }).box({ w: 5.8, h: 0.24, d: 0.16, y: 7, z: 0.08, open: 'k' });
    // white blocks at the springing, the white foot by the gate
    g.mat(P.white);
    for (const s of [-1, 1]) {
      g.box({ w: 0.7, h: 0.24, d: 0.2, x: s * (GATE.w / 2 + 0.38), y: 3.7, z: 0.1, open: 'k' });
      g.box({ w: 2.4, h: 1.9, d: 0.16, x: s * (GATE.w / 2 + 1.2), z: 0.08, open: 'kb' });
    }
    g.mat(P.piece).arch({ w: GATE.w, thick: 0.4, depth: 0.14, y: GATE.h - GATE.w / 2, z: 0.14, faces: 'fe' });
    // arched windows with white frames, the clock in a sunk square between
    for (const s of [-1, 1]) opening(g, P, { w: 1.15, h: 2.5, x: s * 4.9, y: 12, glass: true, bars: true, frame: P.white, fw: 0.3, sill: P.eaves });
    opening(g, P, { w: 0.85, h: 1.25, y: 17.6, glass: true, bars: true, frame: P.white, fw: 0.2, sill: P.eaves });
    g.mat(P.sunk).quad([-1.42, 13, 0.02], [1.42, 13, 0.02], [1.42, 15.84, 0.02], [-1.42, 15.84, 0.02]);
    if (g.near) {
      g.mat(P.brick).sweepV({ path: [[-1.42, 13], [-1.42, 15.84], [1.42, 15.84], [1.42, 13]], closed: true, profile: [[0, 0], [0.14, 0], [0.14, 0.16], [0, 0.16]], z: 0 });
      // the white rays round the dial
      const ray = g.part((q) => q.mat(P.white).face([[-0.09, 0.93, 0.08], [0.09, 0.93, 0.08], [0, 1.24, 0.08]]));
      for (let j = 0; j < 30; j++) g.push().at(0, 14.42, 0).rotZ(j * 12).stamp(ray).pop();
    }
    g.mat(P.white);
    const ring = [];
    for (let j = 0; j < 20; j++) ring.push([1.02 * Math.sin((-j * Math.PI) / 10), 14.42 + 1.02 * Math.cos((j * Math.PI) / 10), 0.05]);
    g.face(ring);
    g.clock({ r: 0.8, y: 14.42, z: 0.06, face: '#2E3630', ink: '#E2C46A', numerals: 'roman', rimMat: P.gold });
  });
}

function cube(g, P) {
  gateBlock(g, P, CUBE, 0, 14, { gw: GATE.w, gh: GATE.h, x: GATE.x - CX });
  shaft(g, CUBE, FOOT, 0);
  g.mat(P.brick);
  shaft(g, CUBE, 14, BELT);
  g.mat(P.white);
  band(g, CUBE, BELT, g.far ? [[0, 0], [0.4, 0.4], [0.4, 1.3], [0, 1.3]] : [[0, 0], [0.16, 0], [0.16, 0.3], [0.3, 0.42], [0.3, 0.8], [0.46, 0.92], [0.46, 1.3], [0, 1.3]]);
  g.mat(P.floor);
  lid(g, grow(CUBE, 0.1), BELT + 1.28);
  if (g.far) return;
  faces(g, CUBE, (w, i) => {
    g.mat(P.brick);
    for (const s of [-1, 1]) g.box({ w: 1.5, h: BELT, d: 0.14, x: s * (w / 2 - 0.75), z: 0.07, open: 'kbt' });
    if (g.near) g.mat(P.piece).box({ w, h: 0.16, d: 0.18, y: 29, z: 0.06, open: 'k' });
    for (const x of [-7.4, -4.6, 4.6, 7.4]) opening(g, P, { w: 0.85, h: 1.9, x, y: 30, glass: true, bars: true, frame: P.white, fw: 0.14 });
    if (i) for (const x of [-1.5, 1.5]) opening(g, P, { w: 0.85, h: 1.9, x, y: 30, glass: true, bars: true, frame: P.white, fw: 0.14 });
    if (i & 1) for (const [x, y] of [[-5, 8], [0, 8], [5, 8], [-5, 15], [0, 15], [5, 15], [-5, 22], [0, 22], [5, 22]]) opening(g, P, { w: 0.5, h: 1.5, x, y, frame: P.piece });
    if (i === 2) for (const x of [-5, 0, 5]) opening(g, P, { w: 1, h: 2.2, x, y: 14, glass: true, bars: true, frame: P.white, fw: 0.2 });
    if (i & 1) return;
    opening(g, P, { w: 0.95, h: 1.7, y: 26, glass: true, frame: P.piece });
    opening(g, P, { w: 0.85, h: 1.7, y: 30, glass: true, bars: true, frame: P.white, fw: 0.14 });
    frontOgee(g, P, { x: 3.5, ledge: 28.5, y: 33.4, w: 8.2, h: 6 });
  });
}

function upper(g, P) {
  // the storey behind the lace: an ogee gable on two white columns on every side
  const B = rect(12, 12, CX, CZ), y0 = BELT + 1.3, y1 = 42.4;
  g.mat(P.brick);
  shaft(g, B, y0, y1);
  g.mat(P.eaves);
  shaft(g, grow(B, 0.15), y1, y1 + 1, { to: ngon(6, 4, CX, CZ) });
  faces(g, B, (w) => {
    ogee(g, P, { w: 6.6, h: 4.8, y: 41.6, z: 0.35, t: 0.9, rim: 0.42, proj: 0.16, knob: 0.32 });
    if (g.far) return;
    g.mat(P.brick).box({ w: 6.2, h: 3, d: 0.35, y: 38.6, z: 0.175, open: 'kb' });
    for (const s of [-1, 1]) post(g, P, { x: s * 3.05, y: 37.4, z: 0.5, r: 0.17, h: 4.4 });
    opening(g, P, { w: 0.95, h: 1.9, y: 41.2, z: 0.36, glass: true, bars: true, frame: P.white, fw: 0.14 });
    for (const s of [-1, 1]) rail(g, P, { w: 2.5, h: 1.1, x: s * 4.6, y: 42.2, z: 0.1, pitch: 0.36 });
    g.mat(P.white).box({ w: w + 0.2, h: 0.2, d: 0.18, y: 42, z: 0.05, open: 'k' });
    if (g.near) hoodWindow(g, P, { w: 0.6, h: 1.3, x: 4.4, y: 38.6, glass: true });
    if (g.near) hoodWindow(g, P, { w: 0.6, h: 1.3, x: -4.4, y: 38.6, glass: true });
  });
  pinnacles(g, P, B, 36.6, 6.8, 2.6);
  const O = ngon(5.25, 8, CX, CZ);
  g.mat(P.brick);
  shaft(g, O, y1, 48.2);
  if (!g.far) {
    if (g.near) windowRow(g, P, O, 44.2, { w: 0.95, h: 3.1, count: 3, inset: 0.75, blind: true, fw: 0.14 });
    faces(g, O, () => opening(g, P, { w: 0.5, h: 1, y: 45, z: 0.03 }));
    g.mat(P.piece);
    course(g, O, 43.7, 0.25, 0.14);
  }
  belfry(g, P, { O, y: 48.2, spring: 54.3, gable: 3.1, tentAt: [57.2, 4], bells: false });
}

export function collision(c) {
  gateWalls(c, { out: [-7.9, 8.5, 15.3], cube: [CX - 9.7, CX + 9.7, 4.8, -15.2], w: GATE.w, h: GATE.h, x: GATE.x });
}
