/**
 * The propylaea of Smolny, 1923–1924 (V. Shchuko and V. Gelfreich): two open colonnaded pavilions that frame the
 * start of the avenue from Proletarian Dictatorship Square to the institute (docs/style/landmarks.md §4.6, the
 * row of `smolny-institute`). Inscribed «ПЕРВЫЙ СОВЕТ ПРОЛЕТАРСКОЙ ДИКТАТУРЫ» and «ПРОЛЕТАРИИ ВСЕХ СТРАН,
 * СОЕДИНЯЙТЕСЬ!» [K].
 *
 * Real data: the OSM outlines `30121247` and `30121249` (each 19.6 × 8.2 m along the avenue, 10.7 m apart). The
 * bake reads them as a roof slab between 3.1 and 3.5 m; the pavilions are drawn here at the height their order
 * needs. Estimates [E]: a Roman Doric order 6.6 m high, five columns down each long side, a plain entablature of
 * 1.7 m with the inscription in bronze letters on the frieze towards the avenue; which inscription is on which
 * pavilion is not verified (the first on the north one, the left one walking towards the institute). Stone in the
 * grey-yellow of the institute's trim.
 *
 * Local frame: facing 272 (down the avenue towards the square), +x = south; the avenue axis is at x ≈ −0.5.
 */
import { column } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'smolny-propylaea',
  name: 'Пропилеи Смольного',
  replaces: [30121247, 30121249],
  at: { e: 4224.2, n: 817.0 },
  facing: 272,
  ground: 'curb',
  radius: 22,
  height: 9.3,
  flood: { color: '#FFF0D8', strength: 0.9 },
  studio: { detail: [0, 5, 20, 16, 0, 8] },
};

/** The two pavilions: OSM id, inner face side (−1 = the inner face looks to −x), inscription. */
const PAVILIONS = [
  { id: 30121247, side: -1, text: 'ПРОЛЕТАРИИ ВСЕХ СТРАН, СОЕДИНЯЙТЕСЬ!' },
  { id: 30121249, side: 1, text: 'ПЕРВЫЙ СОВЕТ ПРОЛЕТАРСКОЙ ДИКТАТУРЫ' },
];
/** Levels: stylobate, column height and diameter, entablature, the low parapet on top. */
const LV = { step: 0.16, steps: 3, colH: 6.6, colD: 0.82, ent: 1.7, parapet: 0.5 };
/** Columns per long side. */
const N = 5;

/** The plan box of an outline in the model frame: x0, x1, z0, z1. */
function planBox(o) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of o.ring) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const m = {
    stone: k.mat(K.stone, '#D9CCAE', { pattern: k.PATTERN.ashlar, param: 40 }),
    col: k.mat(K.plaster, '#E2D8BF'),
    granite: k.mat(K.stone, '#8D8A85', { pattern: k.PATTERN.ashlar, param: 40 }),
    letters: k.mat(K.bronze, '#5A4A32'),
  };
  g.flood(0.9);
  const sty = LV.step * LV.steps;
  const yE = sty + LV.colH;
  for (const p of PAVILIONS) {
    const o = env.outline(p.id);
    if (!o) continue;
    const b = planBox(o);
    // the granite steps all round
    g.mat(m.granite);
    if (g.far) g.box({ w: b.w + 0.6, d: b.d + 0.6, h: sty, x: b.cx, z: b.cz, open: 'b' });
    else g.stylobate({ w: b.w + 0.6, d: b.d + 0.6, n: LV.steps, rise: LV.step, run: 0.1, x: b.cx, z: b.cz });
    // the columns: five down each long side, set in 0.55 m from the edges
    g.mat(m.col);
    const xs = [b.x0 + 0.55 + LV.colD / 2, b.x1 - 0.55 - LV.colD / 2];
    const zs = [];
    for (let i = 0; i < N; i++) zs.push(b.z0 + 0.55 + LV.colD / 2 + (i * (b.d - 1.1 - LV.colD)) / (N - 1));
    for (const x of xs) {
      for (const z of zs) {
        g.push().at(x, sty, z);
        column(k, g, { order: 'doric', h: LV.colH, d: LV.colD, stand: 0, capMat: m.col, segments: g.near ? 16 : undefined });
        g.pop();
      }
    }
    // the entablature: architrave, frieze and a plain projecting cornice; the coffered soffit under it
    g.mat(m.stone);
    g.box({ w: b.w - 0.4, d: b.d - 0.4, h: 0.7, x: b.cx, z: b.cz, y: yE });
    g.box({ w: b.w - 0.3, d: b.d - 0.3, h: 0.65, x: b.cx, z: b.cz, y: yE + 0.7, open: 'b' });
    g.box({ w: b.w + 0.3, d: b.d + 0.3, h: LV.ent - 1.35, x: b.cx, z: b.cz, y: yE + 1.35 });
    g.box({ w: b.w - 0.2, d: b.d - 0.2, h: LV.parapet, x: b.cx, z: b.cz, y: yE + LV.ent, open: 'b' });
    if (g.near) {
      // a fillet under the cornice and one over the architrave
      g.box({ w: b.w - 0.15, d: b.d - 0.15, h: 0.12, x: b.cx, z: b.cz, y: yE + 1.23, open: 'b' });
      g.box({ w: b.w - 0.32, d: b.d - 0.32, h: 0.1, x: b.cx, z: b.cz, y: yE + 0.6, open: 'b' });
      // triglyphs on the frieze of the outer face and the ends (the face to the avenue carries the inscription)
      const runs = [
        [p.side < 0 ? b.x1 - 0.15 : b.x0 + 0.15, b.d - 0.3, p.side < 0 ? 90 : -90],
        [b.z1 - 0.15, b.w - 0.3, 0],
        [b.z0 + 0.15, b.w - 0.3, 180],
      ];
      for (const [off, len, ry] of runs) {
        const n = Math.max(2, Math.round(len / 1.05));
        g.push().at(ry === 90 || ry === -90 ? off : b.cx, 0, ry === 90 || ry === -90 ? b.cz : off).rotY(ry);
        for (let i = 0; i <= n; i++) {
          const x = -len / 2 + 0.22 + (i * (len - 0.44)) / n;
          g.box({ w: 0.42, h: 0.6, d: 0.06, x, y: yE + 0.72, z: 0.02, open: 'kb' });
          // the two glyphs: dark grooves
          for (const gx of [-0.07, 0.07]) g.box({ w: 0.05, h: 0.5, d: 0.02, x: x + gx, y: yE + 0.76, z: 0.085, open: 'k' });
        }
        g.pop();
      }
    }
    // the inscription on the frieze of the face towards the avenue
    if (!g.far) {
      const xf = p.side < 0 ? b.x0 + 0.15 - 0.02 : b.x1 - 0.15 + 0.02;
      g.push().at(xf, 0, b.cz).rotY(p.side < 0 ? -90 : 90);
      g.text({ text: p.text, x: 0, y: yE + 0.79, z: 0, h: 0.42, w: b.d - 1.2, mat: m.letters });
      g.pop();
    }
  }
  return g;
}

export function collision(c, env) {
  for (const p of PAVILIONS) {
    const o = env.outline(p.id);
    if (!o) continue;
    const b = planBox(o);
    const xs = [b.x0 + 0.55 + LV.colD / 2, b.x1 - 0.55 - LV.colD / 2];
    for (const x of xs) {
      for (let i = 0; i < N; i++) {
        const z = b.z0 + 0.55 + LV.colD / 2 + (i * (b.d - 1.1 - LV.colD)) / (N - 1);
        c.cylinder({ x, z, r: LV.colD / 2, n: 8, y0: 0, y1: LV.step * LV.steps + LV.colH });
      }
    }
    c.box({ x: b.cx, z: b.cz, w: b.w, d: b.d, y0: LV.step * LV.steps + LV.colH, y1: LV.step * LV.steps + LV.colH + LV.ent + LV.parapet });
  }
}
