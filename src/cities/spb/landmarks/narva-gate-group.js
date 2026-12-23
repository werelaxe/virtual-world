/**
 * Победа в колеснице шестёркой on the Narva Triumphal Gate (the horses by Peter Klodt, his first great work, 1833; Victory
 * and the car by S. Pimenov and V. Demut-Malinovsky; copper sheet). Dossier: docs/style/landmarks.md §4.6.
 *
 * Six light horses rear off the ground in a fan: the pair at the pole looks ahead, the next turns out, the outer two are
 * swung wide, heads to the side; broad pointed collars with a boss, brush manes, one heavy chain from horse to horse, a pole
 * between the inner two that ends in a ram's head. Victory
 * leans forward on a two-wheeled car with a garland rim and lions, her wings thrown up, a laurel wreath in the right hand and
 * a palm in the left. No reins: the photographs show only the chains.
 *
 * Sculpted in clay by scripts/chariots/ after photographs, baked by scripts/pack-statue.mjs (landmark/README.md §11). The
 * plinth and the roof under it are in `narva-gate.js`, the places in `chariots/layout.js`.
 *
 * Local frame: origin on the pavement under the middle of the team; +z = the way it drives, 155°.
 */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import { NARVA, NARVA_GROUP, NARVA_TEAM, NARVA_CAR, onMap } from './chariots/layout.js';
import { SKIN, weathered } from './chariots/weather.js';
import { drawFigures, rings, hang } from './chariots/draw.js';
import inner from './chariots/sculpts/narva-inner.far.js';
import middle from './chariots/sculpts/narva-middle.far.js';
import outer from './chariots/sculpts/narva-outer.far.js';
import car from './chariots/sculpts/narva-car.far.js';
import victory from './chariots/sculpts/narva-victory.far.js';

const FAR = { 'narva-inner': inner, 'narva-middle': middle, 'narva-outer': outer, 'narva-car': car, 'narva-victory': victory };

export const meta = {
  id: 'narva-gate-group',
  name: 'Нарвские ворота: колесница Победы',
  replaces: [],
  at: onMap(NARVA, 0, NARVA_GROUP.z),
  facing: NARVA.facing,
  ground: 'curb',
  radius: 10,
  height: NARVA_GROUP.y + 9,
  nearTo: 90,
  midTo: 420,
  flood: { color: '#FFE8C8', strength: 0.7 },
  studio: { detail: [0, NARVA_GROUP.y + 3.6, 0, 16, 14, -6] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR), q, (name) => new URL(`./chariots/sculpts/${name}.vws`, import.meta.url));

/** The heavy chain from horse to horse at the withers and the pole between the inner two with a ram's head. */
function chains(g) {
  const T = NARVA_TEAM.map((q) => ({ q, p: rings(q) })), r = g.near ? 0.055 : 0.06, seg = g.near ? 10 : 5;
  const foot = [0, 1.1, NARVA_CAR[0].at[2] + 0.6], tip = [0, 3.0, 0.85];
  g.tube({ path: [foot, [0, 1.75, -1.2], tip], radii: [0.11, 0.1, 0.085], segments: seg });
  // the ram: poll and muzzle bent down over the end of the pole, a curled horn on each side
  g.capsule([0, 3.05, 0.86], [0, 2.8, 1.2], 0.15, 0.085, { segments: seg });
  if (g.near) for (const s of [1, -1]) {
    const horn = [];
    for (let i = 0; i <= 10; i++) { const a = (-60 + i * 36) * Math.PI / 180, q = 0.15 - i * 0.008; horn.push([s * (0.1 + i * 0.012), 3.0 + Math.cos(a) * q, 0.86 - Math.sin(a) * q]); }
    g.tube({ path: horn, radii: horn.map((_, i) => 0.055 - i * 0.004), segments: 6 });
    g.ball({ r: 0.02, x: s * 0.085, y: 2.99, z: 1.03, segments: 6 });
  }
  if (T.some((t) => !t.p)) return;
  for (const s of [1, -1]) {
    const [a, b, c] = T.filter((t) => Math.sign(t.q.at[0]) === s).sort((u, v) => Math.abs(u.q.at[0]) - Math.abs(v.q.at[0]));
    hang(g, a.p.out, b.p.in, 0.24, r);
    hang(g, b.p.out, c.p.in, 0.22, r);
  }
  const [a, b] = T.filter((t) => t.q.name === 'narva-inner');
  hang(g, a.p.in, b.p.in, 0.34, r);
}

export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.mat(k.KIND.patina, SKIN.dry)).ao(1);
  g.push().at(0, NARVA_GROUP.y, 0);
  drawFigures(g, env, [...NARVA_TEAM, ...NARVA_CAR], FAR);
  if (!g.far) chains(g);
  g.pop();
  weathered(g, 0, { fold: 1.25, rust: 0.35, ledges: [NARVA_GROUP.y + 2.3, NARVA_GROUP.y + 6.2] });
  return g;
}

/** A flier meets the horses and Victory. */
export function collision(c) {
  const y = NARVA_GROUP.y;
  c.box({ x: 0, z: 0.1, w: 12.2, d: 4.0, y0: y, y1: y + 4.9 });
  c.box({ x: 0, z: -2.6, w: 3.2, d: 2.8, y0: y, y1: y + 6.8 });
}
