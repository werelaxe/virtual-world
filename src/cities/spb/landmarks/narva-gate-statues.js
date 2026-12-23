/**
 * The statues of the Narva Triumphal Gate in copper sheet (S. Pimenov, V. Demut-Malinovsky; the Glories of the spandrels by
 * I. Leppe, 1831–1834). Dossier: docs/style/landmarks.md §4.6.
 *
 * On each face: two Old Russian warriors between the columns, turned to the arch — a beardless one in a round helmet holding
 * out a wreath, a bearded one in a pointed helmet with a sabre and a sash; before the attic four winged geniuses, the outer
 * ones with a spear hung with crowns and a palm, the inner ones with a wreath lifted towards the middle and a horn; two
 * Glories over the archivolt. The statues of the back are the same, cast twice.
 *
 * Sculpted in clay by scripts/chariots/ after photographs, baked by scripts/pack-statue.mjs. Pedestals and walls are in
 * `narva-gate.js`, the places in `chariots/layout.js`.
 *
 * Local frame: that of the gate.
 */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import { NARVA, NARVA_GATE, NARVA_FACE } from './chariots/layout.js';
import { SKIN, weathered } from './chariots/weather.js';
import { drawFigures } from './chariots/draw.js';
import warriorA from './chariots/sculpts/narva-warrior-a.far.js';
import warriorB from './chariots/sculpts/narva-warrior-b.far.js';
import geniusA from './chariots/sculpts/narva-genius-a.far.js';
import geniusB from './chariots/sculpts/narva-genius-b.far.js';
import spandrel from './chariots/sculpts/narva-spandrel.far.js';

const FAR = { 'narva-warrior-a': warriorA, 'narva-warrior-b': warriorB, 'narva-genius-a': geniusA, 'narva-genius-b': geniusB, 'narva-spandrel': spandrel };

export const meta = {
  id: 'narva-gate-statues',
  name: 'Нарвские ворота: витязи и гении',
  replaces: [],
  at: { e: NARVA.e, n: NARVA.n },
  facing: NARVA.facing,
  ground: 'curb',
  radius: 17,
  height: 24,
  nearTo: 60,
  midTo: 330,
  flood: { color: '#FFE8C8', strength: 1.2 },
  studio: { detail: [-8.7, 5.6, 6, 9, 14, 0] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./chariots/sculpts/${name}.vws`, import.meta.url));

export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.mat(k.KIND.patina, SKIN.dry)).ao(1);
  for (const back of [false, true]) {
    g.push().rotY(back ? 180 : 0).at(0, 0, NARVA_GATE.hd);
    drawFigures(g, env, NARVA_FACE, FAR);
    g.pop();
  }
  // the warriors stand under the entablature, the Glories in its shadow, the geniuses in the open
  weathered(g, 0, { fold: 1.25, rust: 0.35, shade: (x, y) => (y > NARVA_GATE.entTop ? 1 : y > 10 ? 0.72 : 0.86), ledges: [NARVA_GATE.base + 5, NARVA_GATE.entTop + 2.4] });
  return g;
}

/** The pedestals are in the collision of the gate; a flier meets the figures on them and on the attic. */
export function collision(c) {
  for (const d of [1, -1]) for (const q of NARVA_FACE) if (/warrior|genius/.test(q.name)) c.box({ x: d * q.at[0], z: d * (NARVA_GATE.hd + q.at[2]), w: 1.6, d: 1.4, y0: q.at[1], y1: q.at[1] + (/warrior/.test(q.name) ? 3.9 : 3.0) });
}
