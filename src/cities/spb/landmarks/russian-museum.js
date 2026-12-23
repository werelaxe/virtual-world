/**
 * Михайловский дворец (Русский музей), Carlo Rossi, 1819–1825, high Empire. Dossier: docs/style/landmarks.md
 * §3.15; night: life.md §10.2. Pushkin on Arts Square in front of it is its own model (`pushkin-monument`).
 *
 * Local frame: origin = the centre of the mapped outline of relation 1502547, +z = azimuth 193° (the main
 * front on Arts Square), −z = the garden front on the Mikhailovsky Garden. Seen from the square, the Benois
 * wing is on the left (−x) and the Ethnographic Museum on the right (+x).
 *
 * The plan follows the mapped outline [M], squared: a block 112 x 52 m; on the square side the portico block
 * (30 m) and the two end pavilions (20 m) come forward of the wings between; on the garden side the middle
 * (49 m) comes forward with the loggia.
 *
 * From the ground up [E] (the dossier's table): granite plinth to 0.8; rusticated ground floor to 6.5; the main
 * floor to 17.5 with tall round-headed windows and relief panels above them; the white entablature to 20; a
 * solid parapet to 21; the low roof to 23.5. On the square: the eight-column Corinthian portico (H 11, D 1.1)
 * on an arcade of seven arches, its pediment to ≈ 24 m; a broad stair with a ramp each side and the two Medici
 * lions; three-quarter columns along the wings; the arched three-part windows of the end pavilions. On the
 * garden: a loggia of twelve Corinthian columns on an arcade with a wide stair down to the lawn [K for 12].
 * In front, 60 m out on the mapped line: the cast-iron fence with gilded spears, pillars with trophies and
 * three gates.
 */
import { ringRoof, deck, pedestal, flight, statues } from '../../../world/landmark/ext/east-gardens/common.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import lionFar from './beasts/mikhailovsky-lion.far.js';

const PL = 0.8, G1 = 6.5, M1 = 17.5, ENT = 2.5, CT = M1 + ENT, PAR = 1.0, ROOF = 2.5;
// the square front: the portico block, the wall behind its columns, the wings, the pavilions
const PX0 = -15.15, PX1 = 14.95, PXC = (PX0 + PX1) / 2, PW = PX1 - PX0, PZ = 29.6, PWALL = 24.95;
const WZ = 22.8, VZ = 30.5;
// the garden front: the loggia block and the wall behind it
const LX0 = -23.65, LX1 = 25.2, LXC = (LX0 + LX1) / 2, LW = LX1 - LX0, LZ = -29.7, LWALL = -26.0, BZ = -21.6;
const XL = -55.8, XR = 55.8;
// the fence on Arts Square (the mapped line) and its gates
const FZ = 90.1, FX0 = -55.9, FX1 = 54.0, GATE = -0.7;
const GATES = [{ x: GATE, w: 6.2, main: true }, { x: GATE - 30.5, w: 4.2 }, { x: GATE + 30.5, w: 4.2 }];
// the stairs: a low one up to the arcade on the square, a long one from the loggia to the lawn
const STAIR = { w: 21, n: 6, rise: 0.15, run: 0.42 };
const GSTAIR = { w: 21, n: 40, rise: G1 / 40, run: 0.36 };
const LION_X = 11.35, LION_Z = PZ + 1.9;

/** The outer ring in kit order (the square front first, left to right) and the kind of every run. */
const RING = [
  [XL, VZ, 'pavilion'], [-36.0, VZ, 'return'], [-36.0, WZ, 'wing'], [PX0, WZ, 'return'], [PX0, PWALL, 'portico'],
  [PX1, PWALL, 'return'], [PX1, WZ, 'wing'], [36.8, WZ, 'return'], [36.8, VZ, 'pavilion'], [XR, VZ, 'side'],
  [XR, BZ, 'back'], [LX1, BZ, 'return'], [LX1, LWALL, 'loggia'], [LX0, LWALL, 'return'], [LX0, BZ, 'back'], [XL, BZ, 'side'],
];
// the two light wells (mapped), kit order seen from inside
const WELLS = [
  [[-41.53, 7.26], [-41.38, -0.16], [-29.04, 0.08], [-29.19, 7.49]],
  [[24.28, 9.87], [24.37, 2.46], [36.72, 2.62], [36.62, 10.03]],
];

export const meta = {
  id: 'russian-museum',
  name: 'Русский музей',
  replaces: [-1502547],
  at: { lat: 59.93875, lon: 30.33233 },
  facing: 193,
  ground: 'curb',
  radius: 100,
  height: 24.3,
  clear: [
    // the fence and its gates are drawn here
    { x: GATE, z: FZ, r: 6, props: true, barriers: true },
    { x: -28, z: FZ, r: 28, props: false, barriers: true },
    { x: 27, z: FZ, r: 28, props: false, barriers: true },
    // the stair and the lions in front of the arcade, the stair in the garden
    { x: PXC, z: PZ + 3, r: 13, props: true, barriers: true },
    { x: LXC, z: LZ - 8, r: 12, props: true, barriers: true },
  ],
  flood: { color: '#FFE6C4', strength: 1.05 },
  studio: { detail: [PXC, 12, 30, 36, 20, 6] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#E8CC78'),
    rustic: k.mat(K.plaster, '#E8CC78', { pattern: 'rustic', param: 50 }),
    trim: k.mat(K.plaster, '#F1EDE2'),
    white: k.mat(K.marble, '#F1EDE2'),
    granite: k.mat(K.stone, '#8E8782', { pattern: 'ashlar', param: 45 }),
    steps: k.mat(K.stone, '#9A928C'),
    roof: k.M.roof('#6E7478'),
    metal: k.M.metal('#6E7478'),
    lion: k.M.marbleOf('#E6E2D8'),
    iron: k.mat(K.iron, '#1C1E1F'),
    gold: k.M.gold,
  };
}

// the lions of the stair are carved offline (scripts/beasts/recipes.js `mikhailovsky-lion`)
export const sculpts = (q) => sculptFiles('mikhailovsky-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const ring = RING.map((p) => [p[0], p[1]]);
  const kinds = RING.map((p) => p[2]);

  /* ------------------------------------------------------------------ the fronts, one ring */
  const segments = {};
  kinds.forEach((kind, i) => {
    if (kind === 'pavilion') segments[i] = { bays: 3, margin: 2.0 };
    else if (kind === 'wing') segments[i] = { bays: 4, margin: 1.0 };
    else if (kind === 'portico') segments[i] = { bays: 5, margin: 1.4 };
    else if (kind === 'loggia') segments[i] = { bays: 9, margin: 2.2 };
    else if (kind === 'return') segments[i] = { blank: true };
  });
  const win0 = { w: 1.5, h: 2.4, sill: 1.5, head: 'segment', keystone: true, surround: false, bars: [2, 3], lit: 0.3 };
  const win1 = { w: 2.0, h: 4.9, sill: 1.1, head: 'round', surround: { type: 'architrave', w: 0.22, proj: 0.08 }, keystone: true, bars: [2, 5], lit: 0.4 };
  const door = (w, h) => ({ door: { w, h, head: 'round', transom: 1.1, panels: [2, 4] } });
  g.flood(1);
  const f = g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.4,
    margin: 1.6,
    segments,
    plinth: { h: PL, proj: 0.15, mat: m.granite },
    storeys: [
      { h: G1 - PL, mat: m.rustic, window: win0, belt: { h: 0.45, proj: 0.2, mat: m.trim } },
      { h: M1 - G1, mat: m.wall, window: win1 },
    ],
    trimMat: m.trim,
    // three-quarter Corinthian columns along the wings, pilasters on the end pavilions
    orders: g.far
      ? []
      : [
          { order: 'corinthian', from: 1, to: 1, type: 'half', d: 1.0, mat: m.trim, where: (j, n, si) => kinds[si] === 'wing' },
          { order: 'corinthian', from: 1, to: 1, type: 'pilaster', d: 0.95, mat: m.trim, where: (j, n, si) => kinds[si] === 'pavilion' },
        ],
    cornice: { h: ENT, proj: 1.0, entablature: true, modillions: true, dentils: true, order: 'corinthian', mat: m.trim },
    parapet: { type: 'solid', h: PAR, mat: m.wall },
    each: ({ seg, bay, storey }) => {
      const kind = kinds[seg];
      if (kind === 'pavilion' && storey === 1 && bay === 1) return { ...win1, w: 3.8, h: 5.6, sill: 0.8, bars: [5, 5], lit: 0.5 };
      if (kind === 'portico' && storey === 0) return bay === 2 ? door(2.6, 4.4) : { ...win0, head: 'round', keystone: false };
      if (kind === 'portico' && storey === 1) return bay === 2 ? door(2.2, 5.2) : undefined;
      if (kind === 'loggia' && storey === 1) return bay % 2 ? undefined : door(1.9, 4.8);
      return undefined;
    },
  });

  /* the frieze: a relief panel over every main-floor window of the wings, pavilions, sides and back */
  if (!g.far) {
    const panel = g.part((p) => {
      p.mat(m.trim);
      p.relief({ w: 2.6, h: 1.45, figures: 3, frame: 0.12, depth: 0.1, seed: 11 });
    });
    for (const s of f.segments) {
      const kind = kinds[s.index];
      if (!(kind === 'wing' || kind === 'pavilion' || kind === 'side' || kind === 'back')) continue;
      s.frame(() => {
        for (let b = 0; b < s.bays; b++) if (!(kind === 'pavilion' && b === 1)) g.put(panel, s.centres[b], 14.0, 0.01);
      });
    }
  }

  /* the light wells inside, the roof */
  g.mat(m.wall).flood(0.2);
  for (const w of WELLS) g.wall({ path: w, closed: true, h: CT });
  g.mat(m.roof).flood(0.25);
  deck(g, ring, WELLS, CT + 0.05);
  ringRoof(k, g, { outer: k.offsetPath(ring, true, -0.6), courts: WELLS, y: CT + 0.05, h: ROOF, run: 5.5, mat: m.roof });
  g.flood(1);

  portico(k, g, m, env);
  gardenLoggia(k, g, m);
  fence(k, g, m);
  return g;
}

/* ---------------------------------------------------------------------------------------------------------- */

/** The portico on the square: arcade, stair with ramps and lions, eight Corinthian columns, pediment. */
function portico(k, g, m, env) {
  const D = 1.1, cz = PZ - 0.8, H = STAIR.n * STAIR.rise;
  // the arcade of seven arches carrying the portico, its ends, the porch floor inside and the floor above
  g.mat(m.rustic);
  g.arcade({ w: PW, h: G1, n: 7, x: PXC, y: 0, z: PZ, depth: 0.9, through: true, pier: 1.45, openH: 5.2, archivolt: { w: 0.3, proj: 0.06, mat: m.trim }, imposts: true, keystones: true });
  g.mat(m.rustic);
  for (const s of [-1, 1]) g.box({ w: 0.75, h: G1, d: PZ - 0.9 - PWALL, x: PXC + s * (PW / 2 - 0.375), z: (PZ - 0.9 + PWALL) / 2, open: 'fk' });
  g.mat(m.steps);
  g.box({ w: PW - 1.5, h: H, d: PZ - PWALL, x: PXC, z: (PZ + PWALL) / 2, open: 'kb' });
  g.mat(m.trim);
  g.box({ w: PW + 0.3, h: 0.55, d: PZ - PWALL + 0.25, x: PXC, y: G1 - 0.55, z: (PZ + PWALL) / 2 + 0.12, open: 'k' });
  // eight white Corinthian columns over the piers, the entablature and the pediment
  g.colonnade({ w: PW - 1.4, inset: 0, x: PXC, z: cz, y: G1, n: 8, order: 'corinthian', h: M1 - G1, d: D, mat: m.white, capMat: m.white, baseMat: m.white, entablature: false });
  const ez = cz + 0.5;
  g.mat(m.trim);
  g.entablature({ w: PW + 0.3, x: PXC, z: ez, y: M1, h: ENT, order: 'corinthian', depth: ez - PWALL + 0.3, modillions: true, dentils: true, proj: 1.0, mat: m.trim });
  g.pediment({ w: PW + 0.3, x: PXC, y: CT, z: ez, rise: 3.7, recess: 0.2, depth: ez - PWALL + 1.5, roofMat: m.metal, mat: m.trim, tympanumMat: m.wall });
  // the tympanum: the double-headed eagle between Glories and trophies, in high relief
  if (!g.far) {
    g.push().mat(m.white).at(PXC, CT + 0.15, ez - 0.25).scale(1, 1, 0.35);
    g.push().at(0, 0.1, 0);
    g.eagle({ h: 2.4, heads: 2, crown: true, spread: 1 });
    g.pop();
    statues(g, () => {
      for (const s of [-1, 1]) {
        g.push().at(s * 3.7, 0, 0).rotY(-s * 15);
        g.figure({ h: 2.3, female: true, robe: 'long', wings: { span: 0.4, raise: 25, sweep: 10 }, pose: 'victory', holdR: 'wreath' });
        g.pop();
        g.push().at(s * 7.6, 0, 0);
        g.trophy({ h: 1.4 });
        g.pop();
        g.push().at(s * 10.6, 0.05, 0).rotZ(s * 72);
        g.figure({ h: 1.5, robe: 'long' });
        g.pop();
      }
    });
    g.pop();
  }
  // the stair up to the arcade, with a ramp each side, and the Medici lions on their pedestals
  g.mat(m.steps).flood(0.8);
  flight(g, { x: PXC, z0: PZ + STAIR.n * STAIR.run, y: 0, w: STAIR.w, n: STAIR.n, rise: STAIR.rise, run: STAIR.run, mat: m.steps });
  for (const s of [-1, 1]) {
    // the carriage ramps: a gentle slope from the outer arches forward to the street
    const xa = PXC + s * (LION_X + 0.9), xb = PXC + s * (PW / 2);
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), L = 6.5;
    g.mat(m.steps);
    g.push().at(x0, 0, PZ).rotY(90);
    g.extrude({ pts: [[0, 0], [-L, 0], [0, H]], z0: 0, z1: x1 - x0 });
    g.pop();
    g.push().at(PXC + s * LION_X, 0, LION_Z);
    pedestal(g, { w: 1.5, d: 2.6, h: 1.9, mat: m.granite });
    g.mat(m.lion).flood(0.68);
    g.push().at(0, 1.9, 0);
    // a mirrored pair after the Medici lions: the inner forepaw on the ball, the heads turned to the stair
    g.push().scale(s, 1, 1);
    const carved = drawSculpt(g, env, 'mikhailovsky-lion', { far: lionFar, height: 1.5 });
    g.pop();
    if (!carved) g.lion({ h: 1.15, pose: 'stand', ball: -s, turn: -s * 30, bow: 10, open: 10, girth: 1.22, brawn: 1.35, headSize: 1.12, tail: s, detail: 'medium' });
    g.pop();
    g.flood(0.8);
    g.pop();
  }
  g.flood(1);
}

/** The garden front: a loggia of twelve Corinthian columns on an arcade, a wide stair down to the lawn. */
function gardenLoggia(k, g, m) {
  // a frame facing the garden: +z towards the lawn, the loggia front at z = -LZ
  g.push().at(LXC, 0, 0).rotY(180);
  const z = -LZ, zw = -LWALL;
  g.mat(m.rustic);
  g.arcade({ w: LW, h: G1, n: 11, x: 0, y: 0, z, depth: 0.9, through: true, pier: 1.35, openH: 5.0, archivolt: { w: 0.28, proj: 0.06, mat: m.trim }, imposts: true });
  g.mat(m.rustic);
  for (const s of [-1, 1]) g.box({ w: 0.7, h: G1, d: z - 0.9 - zw, x: s * (LW / 2 - 0.35), z: (z - 0.9 + zw) / 2, open: 'fk' });
  g.mat(m.trim);
  g.box({ w: LW + 0.3, h: 0.55, d: z - zw + 0.25, y: G1 - 0.55, z: (z + zw) / 2 + 0.12, open: 'k' });
  g.colonnade({ w: LW - 1.4, inset: 0, x: 0, z: z - 0.75, y: G1, n: 12, order: 'corinthian', h: M1 - G1, d: 1.0, mat: m.white, capMat: m.white, baseMat: m.white, entablature: false });
  const ez = z - 0.3;
  g.mat(m.trim);
  g.entablature({ w: LW + 0.3, x: 0, z: ez, y: M1, h: ENT, order: 'corinthian', depth: ez - zw + 0.3, modillions: true, dentils: true, proj: 1.0, mat: m.trim });
  // the attic over the loggia
  g.mat(m.wall);
  g.box({ w: LW + 0.3, h: 1.6, d: 1.2, y: CT, z: ez - 0.6, open: 'b' });
  g.mat(m.trim);
  g.box({ w: LW + 0.6, h: 0.25, d: 1.5, y: CT + 1.6, z: ez - 0.6 });
  // a balustrade between the columns of the loggia, open over the stair
  const bw = (LW - 1.4 - GSTAIR.w) / 2;
  for (const s of [-1, 1]) g.balustrade({ w: bw, x: s * (GSTAIR.w / 2 + bw / 2), z: z - 0.1, y: G1, h: 1.0, pedestals: 4.3, mat: m.trim });
  // the stair from the loggia down to the lawn, between granite cheek walls
  g.mat(m.steps).flood(0.8);
  flight(g, { x: 0, z0: z + GSTAIR.n * GSTAIR.run, w: GSTAIR.w, n: GSTAIR.n, rise: GSTAIR.rise, run: GSTAIR.run, cheek: 0.9, cheekH: 0.95, cheekMat: m.granite, mat: m.steps });
  g.flood(1);
  g.pop();
}

/**
 * The fence on Arts Square: square iron pillars topped with trophies of armour, sections of iron spears with
 * gilded tips, three gates; the middle one taller and hung with gilded wreaths and a garland. Not drawn far.
 */
function fence(k, g, m) {
  if (g.far) return;
  const H = 3.4, PIL = 0.8, PH = 3.9;
  // pillar positions: the ends, both sides of every gate, and evenly between
  const fixed = [FX0, FX1];
  for (const gt of GATES) fixed.push(gt.x - gt.w / 2 - PIL / 2, gt.x + gt.w / 2 + PIL / 2);
  fixed.sort((a, b) => a - b);
  const isGate = (a, b) => GATES.find((gt) => Math.abs((a + b) / 2 - gt.x) < 0.6);
  const xs = [];
  for (let i = 0; i + 1 < fixed.length; i++) {
    const a = fixed[i], b = fixed[i + 1];
    xs.push(a);
    if (isGate(a, b)) continue;
    const n = Math.max(1, Math.round((b - a) / 5.2));
    for (let j = 1; j < n; j++) xs.push(a + ((b - a) * j) / n);
  }
  xs.push(fixed[fixed.length - 1]);
  const pillar = g.part((p) => {
    p.mat(m.iron).flood(0.7);
    p.box({ w: PIL + 0.2, h: 0.45, d: PIL + 0.2 });
    p.box({ w: PIL, h: PH - 0.75, d: PIL, y: 0.45 });
    p.box({ w: PIL + 0.16, h: 0.3, d: PIL + 0.16, y: PH - 0.3 });
    if (p.near) {
      p.mat(m.gold).flood(0.9);
      for (const s of [-1, 1]) {
        p.push().at(0, 2.1, s * (PIL / 2 + 0.01)).rotY(s > 0 ? 0 : 180);
        p.wreath({ r: 0.2, thick: 0.03 });
        p.pop();
      }
      p.mat(m.iron).flood(0.7);
    }
    // the trophy of armour on top: helmet, cuirass, shields and spears
    p.push().at(0, PH, 0);
    if (p.near) p.trophy({ h: 1.6 });
    else p.lathe({ profile: [[0.32, 0], [0.42, 0.55], [0.26, 1.1], [0.12, 1.6], [0, 1.6]], sides: 4, crease: 20 }); // its outline from 600 m on
    p.pop();
  });
  for (const x of xs) g.put(pillar, x, 0, FZ);
  // the spear sections
  const section = (a, b, h, gilt) => {
    const L = b - a;
    if (L < 0.2) return;
    g.mat(m.iron).flood(0.6);
    g.box({ w: L, h: 0.35, d: 0.3, x: (a + b) / 2, y: 0, z: FZ });
    for (const y of [0.6, h - 0.45]) g.box({ w: L, h: 0.06, d: 0.05, x: (a + b) / 2, y, z: FZ, open: 'lr' });
    if (g.near) {
      const n = Math.round(L / 0.16);
      for (let i = 0; i < n; i++) g.box({ w: 0.026, h: h - 0.35, d: 0.026, x: a + ((i + 0.5) * L) / n, y: 0.35, z: FZ, open: 'tb' });
      g.mat(m.gold).flood(0.9);
      for (let i = 0; i < n; i++) g.lathe({ profile: [[0.03, h - 0.02], [0.045, h + 0.05], [0, h + 0.22]], sides: 4, x: a + ((i + 0.5) * L) / n, z: FZ });
      if (gilt) {
        for (const t of [0.28, 0.72]) {
          for (const s of [-1, 1]) {
            g.push().at(a + L * t, h * 0.5, FZ + s * 0.04).rotY(s > 0 ? 0 : 180);
            g.wreath({ r: 0.38, thick: 0.05 });
            g.pop();
          }
        }
        g.garland([a + 0.2, h - 0.5, FZ + 0.05], [b - 0.2, h - 0.5, FZ + 0.05], 0.45, 0.05);
      }
    } else {
      g.mat({ pattern: 10, param: 16 });
      g.quad([a, 0.35, FZ + 0.01], [b, 0.35, FZ + 0.01], [b, h, FZ + 0.01], [a, h, FZ + 0.01]);
      g.quad([b, 0.35, FZ - 0.01], [a, 0.35, FZ - 0.01], [a, h, FZ - 0.01], [b, h, FZ - 0.01]);
    }
  };
  for (let i = 0; i + 1 < xs.length; i++) {
    const gt = isGate(xs[i], xs[i + 1]);
    section(xs[i] + PIL / 2, xs[i + 1] - PIL / 2, gt ? (gt.main ? H + 0.9 : H + 0.4) : H, !!gt);
  }
}

export function collision(c) {
  const ring = RING.map((p) => [p[0], p[1]]);
  c.ring(ring, 0, CT + PAR);
  for (const w of WELLS) c.ring(w, 0, CT + PAR, { inside: true });
  c.floor(ring, CT + PAR, WELLS);
  // the arcade blocks on both fronts (the arcades themselves are not walked through)
  c.box({ x: PXC, z: (PZ + PWALL) / 2, w: PW, d: PZ - PWALL, y0: 0, y1: CT + 3 });
  c.box({ x: LXC, z: (LZ + LWALL) / 2, w: LW, d: LWALL - LZ, y0: 0, y1: G1 });
  // the lions' pedestals, the front stair and ramps, the garden stair up to the loggia
  for (const s of [-1, 1]) c.box({ x: PXC + s * LION_X, z: LION_Z, w: 1.7, d: 2.8, y0: 0, y1: 3.1 });
  const H = STAIR.n * STAIR.rise, z0 = PZ + STAIR.n * STAIR.run;
  c.ramp([PXC - STAIR.w / 2, 0, z0], [PXC + STAIR.w / 2, 0, z0], [PXC + STAIR.w / 2, H, PZ], [PXC - STAIR.w / 2, H, PZ]);
  const gz0 = LZ - GSTAIR.n * GSTAIR.run;
  c.ramp([LXC + GSTAIR.w / 2, 0, gz0], [LXC - GSTAIR.w / 2, 0, gz0], [LXC - GSTAIR.w / 2, G1, LZ], [LXC + GSTAIR.w / 2, G1, LZ]);
  for (const s of [-1, 1]) {
    const x = LXC + s * (GSTAIR.w / 2 + 0.45);
    c.wall(s > 0 ? [x + 0.45, LZ] : [x - 0.45, gz0], s > 0 ? [x + 0.45, gz0] : [x - 0.45, LZ], 0, G1 + 1);
  }
  // the fence, open at the three gates (both faces)
  let x = FX0;
  const span = (a, b) => {
    c.wall([a, FZ], [b, FZ], 0, 4);
    c.wall([b, FZ - 0.02], [a, FZ - 0.02], 0, 4);
  };
  for (const gt of [...GATES].sort((a, b) => a.x - b.x)) {
    span(x, gt.x - gt.w / 2);
    x = gt.x + gt.w / 2;
  }
  span(x, FX1);
}
