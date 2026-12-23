/**
 * Колесница Славы on the arch of the General Staff (S. Pimenov and V. Demut-Malinovsky, 1828; sheet copper on an iron
 * frame, 10 m high and 15 m wide [S]). Dossier: docs/style/landmarks.md §3.3.
 *
 * Six horses walk abreast, heavy, with cropped manes, broad breast straps and a foreleg lifted; the heads of the inner
 * pair turn away from the pole, of the middle pair straight on, the outer two are held by the bridle by two warriors in
 * Roman armour who stride out with their spears behind them. Glory stands high on a drum-shaped car over them, her wings
 * folded down to its rim, a laurel wreath in the right hand, in the left the standard: wreath, tablet, double eagle.
 *
 * Sculpted in clay by scripts/chariots/ after photographs from the square, baked by scripts/pack-statue.mjs. A model of its
 * own, apart from the building, so that the near level has its own distances (landmark/README.md §11). The stepped pedestal
 * under it belongs to the attic (`general-staff/arch.js`), the places are in `chariots/layout.js`.
 *
 * Local frame: origin on the pavement under the middle of the team, on the axis of the arch; +z = towards the Winter Palace.
 */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import { STAFF, STAFF_GROUP, STAFF_TEAM, STAFF_CAR, STAFF_LEADERS, STAFF_COPPER, onMap } from './chariots/layout.js';
import { drawFigures, placed, rings, hang } from './chariots/draw.js';
import { archRelief } from './general-staff/arch.js';
import inner from './chariots/sculpts/staff-inner.far.js';
import middle from './chariots/sculpts/staff-middle.far.js';
import outer from './chariots/sculpts/staff-outer.far.js';
import car from './chariots/sculpts/staff-car.far.js';
import glory from './chariots/sculpts/staff-glory.far.js';
import left from './chariots/sculpts/staff-leader-left.far.js';
import right from './chariots/sculpts/staff-leader-right.far.js';

const FAR = { 'staff-inner': inner, 'staff-middle': middle, 'staff-outer': outer, 'staff-car': car, 'staff-glory': glory, 'staff-leader-left': left, 'staff-leader-right': right };
const FIGURES = [...STAFF_TEAM, ...STAFF_CAR, ...STAFF_LEADERS];

/** Night (life.md §10.2): lit from below by spots of its own, so that it stands out of the night sky [E]. */
const NIGHT = 1.45;

export const meta = {
  id: 'general-staff-chariot',
  name: 'Колесница Славы',
  replaces: [],
  at: onMap(STAFF, STAFF.axis, STAFF_GROUP.z),
  facing: STAFF.facing,
  ground: 'curb',
  radius: 11,
  height: STAFF_GROUP.y + 11.1,
  nearTo: 95,
  midTo: 460,
  flood: { color: '#FFF1DC', strength: 0.6 },
  studio: { detail: [0, STAFF_GROUP.y + 4, 0, 20, 14, -8] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./chariots/sculpts/${name}.vws`, import.meta.url));

/** The pole from the car, the yoke across it on the withers of the inner pair, the reins laid along the necks. */
function harness(g) {
  const r = g.near ? 1 : 1.5, wide = { segments: g.near ? 8 : 4 };
  const foot = [0, 1.05, -1.75], tip = [0, 2.6, 1.35], yoke = [0, 2.53, 0.75];
  g.tube({ path: [foot, [0, 1.75, -0.4], yoke, tip], radii: [0.1, 0.09, 0.075, 0.06], ...wide });
  g.ball({ r: 0.11, x: 0, y: 2.61, z: 1.4, segments: g.near ? 8 : 4 });
  const inner2 = STAFF_TEAM.filter((q) => q.name === 'staff-inner').map(rings);
  if (inner2.some((q) => !q)) return;
  const [a, b] = [inner2[0].in, inner2[1].in];
  g.tube({ path: [a, [a[0] * 0.5, yoke[1] + 0.12, (a[2] + yoke[2]) / 2], [0, yoke[1], yoke[2]], [b[0] * 0.5, yoke[1] + 0.12, (b[2] + yoke[2]) / 2], b], r: 0.055 * r, ...wide });
  // the bits to the rings on the withers; no traces run between the horses on the monument, nor any reins to the car
  if (g.near) for (const p of STAFF_TEAM.map(rings)) {
    hang(g, p.bitIn, p.in, 0.16, 0.02);
    hang(g, p.bitOut, p.out, 0.16, 0.02);
  }
}

/** The colours of the building (`general-staff.js`) for the relief of its arch. */
const WALL = '#E8D08C', TRIM = '#F1EDE2';

export function build(k, env) {
  const g = k.geo(env);
  if (g.near) {
    // the small relief of the arch under the group, seen from as near as the group itself; the vault is lit at night
    const trim = k.mat(k.KIND.plaster, TRIM);
    g.push().at(-STAFF.axis, 0, -STAFF_GROUP.z);
    archRelief(k, g, { wall: k.M.plaster(WALL), trim, copper: k.mat(k.KIND.patina, STAFF_COPPER), coffers: { aux: Math.round(1.35 * 127.5) } });
    g.pop();
  }
  g.mat(k.mat(k.KIND.patina, STAFF_COPPER)).flood(NIGHT).ao(1);
  g.push().at(0, STAFF_GROUP.y, 0);
  drawFigures(g, env, FIGURES, FAR);
  if (g.far) {
    // the pole of the standard: too thin for the far level of the sculpt, but the eagle must not float
    const q = STAFF_CAR[1], a = placed(q, [0.6, 2.6, 0.2]), b = placed(q, [1.12, 6.2, 0.28]);
    g.capsule(a, b, 0.07, 0.07, { segments: 3 });
  } else harness(g);
  g.pop();
  return g;
}

/** A flier meets the horses and Glory. */
export function collision(c) {
  const y = STAFF_GROUP.y;
  c.box({ x: 0, z: 0.1, w: 12.4, d: 4.2, y0: y, y1: y + 4.8 });
  c.box({ x: 0, z: -3.1, w: 3, d: 2.9, y0: y, y1: y + 8.2 });
  for (const q of STAFF_LEADERS) c.box({ x: q.at[0], z: q.at[2], w: 1.2, d: 1.4, y0: y, y1: y + 3.3 });
}
