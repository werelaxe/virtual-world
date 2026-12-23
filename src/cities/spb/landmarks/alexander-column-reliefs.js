/**
 * Александровская колонна: the bronze of the pedestal seen from close by. Four high reliefs (drawn by O. Montferrand and
 * J.-B. Scotti, modelled by P. Svintsov and I. Leppe): on the side of the palace two winged women with the tablet over the
 * armour of old Russian warriors, the Vistula and the Neman below; Mercy and Justice (233.5°), Victory and Peace under the years
 * 1812, 1813, 1814 (the arch), Wisdom and Abundance (53.5°); over the arch side the All-Seeing Eye in oak leaves; the leaves,
 * eggs and beads of the base moulding and the cornice. Dossier: docs/style/landmarks.md §3.2.
 *
 * The reliefs are worked by scripts/palace-column/ after photographs of the three sides (the palace side after the
 * description) and baked by scripts/pack-statue.mjs. The pedestal itself is `alexander-column.js`; its frame is this one's.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { BRONZE, CORNICE, DIE, GROUND, PLACE, SIDES, Y } from './alexander-column/layout.js';
import arch from './alexander-column/column-arch.far.js';
import east from './alexander-column/column-east.far.js';
import west from './alexander-column/column-west.far.js';
import palace from './alexander-column/column-palace.far.js';
import eye from './alexander-column/column-eye.far.js';

const FAR = { arch, east, west, palace, eye };

export const meta = {
  id: 'alexander-column-reliefs',
  name: 'Александровская колонна: рельефы пьедестала',
  replaces: [],
  at: PLACE.at,
  facing: PLACE.facing,
  ground: 'curb',
  radius: 5,
  height: 9.6,
  nearTo: 44, // four panels of 57 000 triangles: beside the palace and the staff they are over the budget from further out
  midTo: 320,
  flood: { color: '#FFF1DC', strength: 1.15 },
  studio: { detail: [0, 6, 2.7, 8, 24, 3] },
};

export const sculpts = (q) => sculptFiles(Object.keys(FAR).map((n) => `column-${n}`), q, (name) => new URL(`./alexander-column/${name}.vws`, import.meta.url));

/** A row of `part` along one side: `n` of them between -w and w. */
function row(g, part, n, w, y, z, tilt = 0) {
  for (let i = 0; i < n; i++) g.push().at(-w + ((i + 0.5) * 2 * w) / n, y, z).rotX(tilt).put(part).pop();
}

/** The ornament of the mouldings on one side. */
function ornament(g, parts) {
  // the base: beads on the fillet, standing leaves on the slope, beads under the die
  row(g, parts.bead, 96, 3.24, Y.base + 0.028, 3.245);
  row(g, parts.leaf, 40, 3.06, Y.base + 0.075, 3.2, -42);
  row(g, parts.bead, 88, 2.94, Y.base + 0.375, 2.945);
  // the cornice: beads, hanging leaves in the cavetto, eggs, the small ogee on top
  row(g, parts.bead, 84, DIE + 0.02, Y.cornice + 0.02, DIE + 0.045);
  row(g, parts.leaf, 40, DIE + 0.06, Y.cornice + 0.06, DIE + 0.035, 22);
  row(g, parts.egg, 62, DIE + 0.17, Y.cornice + 0.315, DIE + 0.185);
  row(g, parts.egg, 84, CORNICE - 0.02, Y.cornice + 0.53, CORNICE - 0.02);
}

/** A small swelling, the front half of an ellipsoid. */
function drop(p, rx, ry, rz) {
  const at = [], N = 4, M = 3;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = ((i / N) - 0.5) * Math.PI, b = ((j / M) - 0.5) * Math.PI, n = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], m = [n[0] / rx, n[1] / ry, n[2] / rz], l = Math.hypot(...m);
    at.push(p.vert(n[0] * rx, n[1] * ry, n[2] * rz, m[0] / l, m[1] / l, m[2] / l));
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; p.quadi(at[q], at[q + 1], at[q + N + 2], at[q + N + 1]); }
}

/** The parts of the ornament, drawn once: they look along +z. */
function pieces(g) {
  return {
    bead: g.part((p) => drop(p, 0.026, 0.024, 0.022)),
    // an acanthus leaf 0.14 m wide: two halves that rise to the edges from a sunk rib, the tip bent out
    leaf: g.part((p) => {
      const L = [[0, 0.03, 0.008], [0.05, 0.062, 0.02], [0.11, 0.07, 0.03], [0.17, 0.056, 0.038], [0.215, 0.028, 0.06], [0.235, 0.004, 0.075]];
      for (let i = 0; i < L.length - 1; i++) {
        const [y0, w0, z0] = L[i], [y1, w1, z1] = L[i + 1];
        for (const s of [-1, 1]) {
          const a = [0, y0, z0 - 0.008], b = [s * w0 * 0.55, y0 - 0.006, z0 + 0.018], c = [s * w0, y0 - 0.016, z0 - 0.006], d = [0, y1, z1 - 0.008], e = [s * w1 * 0.55, y1 - 0.006, z1 + 0.018], f = [s * w1, y1 - 0.016, z1 - 0.006];
          if (s > 0) { p.quad(a, b, e, d); p.quad(b, c, f, e); } else { p.quad(b, a, d, e); p.quad(c, b, e, f); }
        }
      }
    }),
    egg: g.part((p) => { drop(p, 0.032, 0.036, 0.03); p.box({ w: 0.01, h: 0.06, d: 0.02, x: 0.046, y: -0.03, open: 'kbt' }); }),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  if (g.far) {
    // the column draws the panels at this distance: only the lowest and the highest line of the ornament, so that the box of
    // this level is that of the model (landmarks.js ranks a model by it: a stub here kept the reliefs at their mid level)
    g.mat(k.mat(k.KIND.bronze, BRONZE.plain));
    g.box({ w: 6.49, h: 0.05, d: 6.49, y: Y.base, open: 'tb' });
    g.box({ w: 2 * CORNICE + 0.03, h: 0.06, d: 2 * CORNICE + 0.03, y: Y.attic - 0.06, open: 'tb' });
    return g;
  }
  const flood = 0.28, bronze = k.mat(k.KIND.bronze, BRONZE.relief, { flood }), plain = k.mat(k.KIND.bronze, BRONZE.plain, { flood }), parts = g.near ? pieces(g.mat(plain)) : null;
  SIDES.forEach((side, i) => {
    g.push().rotY(i * 90).mat(bronze).ao(1);
    g.push().at(0, Y.die, GROUND);
    if (!drawSculpt(g, env, `column-${side}`, { far: FAR[side], height: 3.1, brown: true })) g.box({ w: 5.2, h: 3.06, d: 0.05, y: 0.02, z: 0.03, open: 'k' }); // until it has come
    if (side === 'palace') g.text({ text: 'АЛЕКСАНДРУ I-му\nБЛАГОДАРНАЯ\nРОССIЯ', h: 0.19, w: 1.8, x: 0, y: 2.55, z: 0.155, mat: k.mat(k.KIND.bronze, '#C2AA70'), font: 'serif', spacing: 0.06 });
    g.pop();
    if (side === 'arch') {
      g.push().at(0, Y.attic + 0.22, 2.42);
      drawSculpt(g, env, 'column-eye', { far: FAR.eye, height: 1.1, brown: true });
      g.pop();
    }
    g.mat(plain);
    if (parts) ornament(g, parts);
    g.pop();
  });
  return g;
}

/** The die the reliefs hang on (the column has the same block: a model of its own must hold for itself). */
export function collision(c) {
  c.box({ w: 6.4, d: 6.4, y0: Y.die, y1: Y.attic });
}
