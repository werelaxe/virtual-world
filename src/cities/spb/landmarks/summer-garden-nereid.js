/**
 * Летний сад: the Nereid (ЛС-44, Antonio Corradini, 1716-1717), the marble of the fountain in the round room of the
 * Cross promenade. Dossier: `summer-garden/statues.js` `EXTRA`, docs/style/landmarks.md §3.16. The basin, its
 * pedestal of split tufa and the water belong to the vegetation system (src/world/vegetation/treillage.js,
 * kind 'nereid'); this model is the figure on top of the pedestal (`NEREID_BASE`) and its winter case.
 *
 * Read off the museum's photographs [S]: nude, the weight on her left leg, the right knee before the left one; her
 * left hand at her breast, the right one holding a scarf across her lap that comes round her hips from behind and
 * falls down her left side; a cloth-hung support at her right; the head turned to her left, the hair piled up under
 * a scallop shell. She looks down the open gallery at the gate of the Gerbovy square, as in a photograph of the
 * promenade [S].
 */
import { EXTRA } from './summer-garden/statues.js';
import { FOUNTAINS, GARDEN_FRAME, GATES } from './summer-garden/plan.js';
import { carvedFigure, mats, plankCase, winterOf } from './summer-garden/statuary.js';
import { NEREID_BASE } from '../../../world/vegetation/treillage.js';
import { frameOf, toWorld } from '../../../world/landmark/frame.js';

const REC = EXTRA.find((r) => r.ls === 44);
const F = FOUNTAINS.find((f) => f.id === 'nereid');
const [X, Z] = toWorld(frameOf(GARDEN_FRAME), F.x, F.z);
/** Local yaw: down the gallery, to the gate. */
const YAW = (Math.atan2(GATES[0].x - F.x, GATES[0].z - F.z) * 180) / Math.PI;

/** The figure, in the terms of `summer-garden/specs.js`; the shell and the support are its own (`dress`). */
const SPEC = {
  k: 's', f: 1, h: REC.h, robe: 'none', hair: 'curls',
  wrap: { knot: 'R', long: 'L', top: 0.5, lo: 0.3, hi: 0.43, fall: true, longBack: true },
  pose: {
    legL: [0, 0, 0], legR: [16, 26, -5], weight: 'L',
    armL: { to: [0.012, 0.735, 0.1], pole: [0.9, -0.5, -0.1], hand: 'hold' },
    armR: { to: [-0.012, 0.5, 0.105], pole: [-0.9, 0.1, -0.35], hand: 'hold' },
    look: 38, bow: 5,
  },
};

/** What the kit has no name for: the scallop over her hair, the support at her right with a cloth thrown over it. */
function dress(g, H, S) {
  if (g.far) return;
  g.push().at(-0.158 * H, 0, -0.06 * H).rotZ(-3);
  g.lathe({ profile: [[0.1, 0], [0.08, 0.06], [0.07, 0.25], [0.074, 0.42], [0.1, 0.55], [0.118, 0.64], [0.1, 0.72], [0.06, 0.77], [0.001, 0.78]], segments: g.seg(42, 8), lobes: 7, lobeDepth: g.near ? 0.16 : 0, crease: 60 });
  g.pop();
  if (!g.near) return;
  const c = S.headC;
  g.push().at(c[0], c[1] + 0.052 * H, c[2]).rotY(SPEC.pose.look).rotX(72);
  g.lathe({ profile: [[0.001, 0.012], [0.05, 0.004], [0.115, 0.012], [0.12, 0.022], [0.001, 0.032]], sweep: 180, start: 90, segments: 44, lobes: 22, lobeDepth: 0.14 });
  g.pop();
}

export const meta = {
  id: 'summer-garden-nereid',
  name: 'Летний сад: «Нереида»',
  replaces: [],
  at: { e: Math.round(X * 100) / 100, n: Math.round(-Z * 100) / 100 },
  facing: GARDEN_FRAME.facing,
  ground: 'curb',
  radius: 1.4,
  height: NEREID_BASE + REC.h,
  seasons: [112, 297],
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [0, NEREID_BASE + 1.05, 0, 3.2, YAW, 4] },
};

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  g.push().rotY(YAW);
  if (winterOf(env)) plankCase(g, m, { w: 0.95, d: 0.95, h: NEREID_BASE + REC.h - 0.15, top: 0.3 });
  else {
    g.mat(m.marble).flood(0.75);
    g.push().at(0, NEREID_BASE, 0);
    // her own slab of marble reaches under the support
    if (!g.far) g.box({ w: 0.68, d: 0.5, h: 0.11, x: -0.09, z: 0.01 });
    g.push().at(0, g.far ? 0 : 0.11, 0);
    const H = REC.h - 0.11;
    dress(g, H, carvedFigure(g, SPEC, H, 44));
    g.pop();
    g.pop();
  }
  g.pop();
  return g;
}

/** Her slab and legs, or the case (the basin round her is the vegetation system's). */
export function collision(c, env) {
  const w = winterOf(env) ? 0.96 : 0.6;
  c.box({ x: 0, z: 0, w, d: w, deg: YAW, y0: NEREID_BASE, y1: NEREID_BASE + REC.h });
}
