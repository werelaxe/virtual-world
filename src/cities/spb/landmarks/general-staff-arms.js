/**
 * The hammered copper of the front of the General Staff arch (S. Pimenov and V. Demut-Malinovsky, 1828): on every pier a
 * warrior in Roman armour between the columns, a great trophy of arms before the pier and a hanging one under the capitals;
 * in the spandrels two Glories flying to the keystone with wreaths, their feet on globes.
 * Two more of the great trophies stand in niches in the passage; over the court between the two arches lean four of a third
 * kind, draped cuirasses among shields, spears and an eagle, two in the spandrels of the back and two over the second arch.
 * Dossier: docs/style/landmarks.md §3.3.
 *
 * The warriors are two men: a young one on the left pier, his hand on the rim of the shield, and an old bearded one on the
 * right, a wreath in the lowered hand. The trophies and the Glories are pairs in a mirror, as cast.
 *
 * Sculpted in clay by scripts/chariots/ after photographs, baked by scripts/pack-statue.mjs. The pedestals and the walls
 * are in `general-staff/arch.js`, the places in `chariots/layout.js`. The near level also draws the small relief of the arch
 * (white arms in the frieze, the coffers of the vault with their rosettes, the bands of arms under both arches): it is seen from
 * the same places as the trophies, and the building is large.
 *
 * Local frame: origin on the pavement on the axis of the arch, in the plane of its front; +z = towards the Winter Palace.
 */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import { STAFF, STAFF_ARMS, STAFF_COPPER, onMap } from './chariots/layout.js';
import { drawFigures } from './chariots/draw.js';
import { archRelief } from './general-staff/arch.js';
import young from './chariots/sculpts/staff-young.far.js';
import old from './chariots/sculpts/staff-old.far.js';
import trophy from './chariots/sculpts/staff-trophy.far.js';
import spray from './chariots/sculpts/staff-spray.far.js';
import leaning from './chariots/sculpts/staff-leaning.far.js';
import spandrel from './chariots/sculpts/staff-spandrel.far.js';

const FAR = { 'staff-young': young, 'staff-old': old, 'staff-trophy': trophy, 'staff-spray': spray, 'staff-leaning': leaning, 'staff-spandrel': spandrel };

export const meta = {
  id: 'general-staff-arms',
  name: 'Арка Главного штаба: воины и арматуры',
  replaces: [],
  at: onMap(STAFF, STAFF.axis, STAFF.front),
  facing: STAFF.facing,
  ground: 'curb',
  radius: 15,
  height: 20.5,
  nearTo: 62,
  midTo: 330,
  flood: { color: '#FFF1DC', strength: 0.6 },
  studio: { detail: [-11.2, 10.5, 1, 26, -14, 0] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./chariots/sculpts/${name}.vws`, import.meta.url));

/** The colours of the building (`general-staff.js`) for the relief of its arch; its vault is lit at night. */
const WALL = '#E8D08C', TRIM = '#F1EDE2', LIT = Math.round(1.35 * 127.5);

export function build(k, env) {
  const g = k.geo(env), copper = k.mat(k.KIND.patina, STAFF_COPPER);
  if (g.near) {
    g.push().at(-STAFF.axis, 0, -STAFF.front);
    archRelief(k, g, { wall: k.M.plaster(WALL), trim: k.mat(k.KIND.plaster, TRIM), copper, coffers: { aux: LIT } });
    g.pop();
  }
  g.mat(copper).ao(1);
  drawFigures(g, env, STAFF_ARMS, FAR);
  return g;
}

/** The piers and the pedestals are walls of the building; a flier meets the warriors on theirs. */
export function collision(c) {
  for (const q of STAFF_ARMS) if (/young|old/.test(q.name)) c.box({ x: q.at[0], z: q.at[2], w: 1.5, d: 1.2, y0: q.at[1], y1: q.at[1] + 3.6 });
}
