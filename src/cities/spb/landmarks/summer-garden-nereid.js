/**
 * Летний сад: the Nereid (ЛС-44, Antonio Corradini, 1716-1717), the marble of the fountain in the round room of the
 * Cross promenade. Dossier: `summer-garden/statues.js` `EXTRA`, docs/style/landmarks.md §3.16. The basin, its
 * pedestal of split tufa and the water belong to the vegetation system (src/world/vegetation/treillage.js,
 * kind 'nereid'); this model is the figure on top of the pedestal (`NEREID_BASE`) and its winter case.
 *
 * She is a sculpt (landmark/sculpt.js, README §11.2): scripts/garden-statues/statues/nereid.js, set on the cameras of the
 * museum's three photographs [S]: nude, the weight on her left leg; a small shell in the left hand before her breast, the
 * right one holding a scarf that comes round from behind and falls behind her left leg to the slab; at her right a broken
 * trunk under a cloth; a scallop over the piled hair; NAREIDS cut in the front of the slab. Until the file has come the
 * figure of the kit stands in (`SPEC`, `dress`). She looks down the open gallery at the gate of the Gerbovy square, as in
 * a photograph of the promenade [S].
 */
import { EXTRA } from './summer-garden/statues.js';
import { FOUNTAINS, GARDEN_FRAME, GATES } from './summer-garden/plan.js';
import { carvedFigure, mats, plankCase, winterOf } from './summer-garden/statuary.js';
import { NEREID_BASE } from '../../../world/vegetation/treillage.js';
import { frameOf, toWorld } from '../../../world/landmark/frame.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import far from './summer-garden/sculpts/nereid.far.js';

const REC = EXTRA.find((r) => r.ls === 44);
const F = FOUNTAINS.find((f) => f.id === 'nereid');
const [X, Z] = toWorld(frameOf(GARDEN_FRAME), F.x, F.z);
/** Local yaw: down the gallery, to the gate. */
const YAW = (Math.atan2(GATES[0].x - F.x, GATES[0].z - F.z) * 180) / Math.PI;

/** The figure that stands in, in the terms of `summer-garden/specs.js`; the shell and the support are its own (`dress`). */
const SPEC = {
  k: 's', f: 1, h: REC.h, robe: 'none', hair: 'bun',
  wrap: { knot: 'R', long: 'L', top: 0.492, slant: 0.04, lo: 0.34, hi: 0.415, fall: true, longBack: true },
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
  // the scallop is no wider than half her head and leans back on the piled hair, its rim softly waved [S]
  const c = S.headC;
  g.push().at(c[0], c[1] + 0.047 * H, c[2]).rotY(SPEC.pose.look);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.ball({ x: Math.sin(a) * 0.038, y: 0.002, z: Math.cos(a) * 0.038 - 0.008, rx: 0.021, ry: 0.017, rz: 0.021, segments: 9, rings: 5 });
  }
  g.push().at(0, 0.006, -0.006).rotX(64);
  g.lathe({ profile: [[0.001, 0.02], [0.03, 0.015], [0.062, 0.011], [0.074, 0.018], [0.07, 0.026], [0.03, 0.034], [0.001, 0.038]], sweep: 180, start: 90, segments: 54, lobes: 18, lobeDepth: 0.07 });
  g.pop();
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
  // as the other sculpted statues of the garden (statuary.js): beyond 11 m the dense mesh only sparkles, at 45 m she is 30 pixels tall
  nearTo: 11, midTo: 45,
  seasons: [112, 297],
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [0, NEREID_BASE + 1.05, 0, 1.45, YAW, 0] },
};

/** The baked files a level needs: none in winter, under the case. */
export const sculpts = (q) => (winterOf(q) ? [] : sculptFiles('nereid', q, (n) => new URL(`./summer-garden/sculpts/${n}.vws`, import.meta.url)));

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  g.push().rotY(YAW);
  if (winterOf(env)) plankCase(g, m, { w: 0.95, d: 0.95, h: NEREID_BASE + REC.h + 0.1, top: 0.05 });
  else {
    g.mat(m.marble).flood(0.75);
    g.push().at(0, NEREID_BASE, 0);
    if (!drawSculpt(g, env, 'nereid', { far, height: REC.h })) {
      if (!g.far) g.box({ w: 0.68, d: 0.5, h: 0.11, x: -0.09, z: 0.01 });
      g.push().at(0, g.far ? 0 : 0.11, 0);
      const H = REC.h - 0.11;
      dress(g, H, carvedFigure(g, SPEC, H, 44));
      g.pop();
    }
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
