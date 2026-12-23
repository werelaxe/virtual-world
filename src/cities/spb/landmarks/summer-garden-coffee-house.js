/**
 * Кофейный домик в Летнем саду (Carlo Rossi, 1826, on the walls of Peter's grotto; reliefs by Vasily
 * Demut-Malinovsky). Dossier: docs/style/landmarks.md §3.16, "Inside": one storey, yellow with white reliefs.
 *
 * Local frame: origin = the middle of the mapped outline of way 159079287, +z = azimuth 252.3° (the long
 * front to the garden), −z = the Fontanka front, x along the house. The outline [M]: 21.33 m long, 12.2 m deep
 * at the ends, the middle 10 m stepping out 1.05 m on both long fronts.
 *
 * What the photographs show [S: Commons, Category:Coffee House in Summer Garden]: yellow walls, white trim; in
 * the projecting middle three tall round-headed glazed doors with white archivolts; in each end bay one window
 * in a white aedicule (two pilasters and a little pediment, a balustraded apron under the sill); under the
 * cornice a frieze of white wreaths and garlands; over the middle a low attic with a relief panel, the roof a
 * flat dome of grey-green iron. Heights [E]: plinth 0.5, cornice at 6.2, attic to 7.9, roof to 8.9 ([M] total
 * 8.3 without the crown of the roof). The arrangement of the short ends (one aediculed window between two
 * round medallions) is an estimate: no photograph of them was found.
 */

const L = 10.665, DE = 6.1, RW = 5.0, RD = 7.15;
const PL = 0.5, WALL = 6.2, CORN = 0.55, ATTIC = 1.7;
const ID = 159079287;

export const meta = {
  id: 'summer-garden-coffee-house',
  name: 'Кофейный домик',
  replaces: [ID],
  at: { e: 1180.2, n: 764.87 },
  facing: 252.3,
  ground: 'curb',
  radius: 14,
  height: 9,
  flood: { color: '#FFE2B8', strength: 0.8 },
  studio: { detail: [0, 3.4, RD, 9, 20, 6] },
};

const PATH = [
  [-L, DE], [-RW, DE], [-RW, RD], [RW, RD], [RW, DE], [L, DE],
  [L, -DE], [RW, -DE], [RW, -RD], [-RW, -RD], [-RW, -DE], [-L, -DE],
];
const RISALIT = new Set([2, 8]), END_BAY = new Set([0, 4, 6, 10]), SHORT = new Set([5, 11]);

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const wall = k.M.plaster('#E9C55C');
  const white = k.mat(K.plaster, '#F3EFE6');
  const roof = k.M.roof('#6F7D74');

  // the joinery is red-brown, as on the building; the three arches are glazed doors down to the plinth
  const joinery = k.mat(K.wood, '#6B3A26');
  const aedicule = { w: 1.35, h: 2.7, sill: 1.25, head: 'flat', frameMat: joinery, surround: { type: 'architrave', w: 0.2, proj: 0.07 }, pediment: { type: 'triangle', h: 0.22, proj: 0.2, brackets: true }, apron: { h: 0.7 }, bars: [2, 4], lit: 0.5 };
  const arch = { w: 1.75, h: 3.62, sill: 0.03, head: 'round', bars: [2, 5], frame: 0.085, frameMat: joinery, lit: 0.6, surround: { type: 'architrave', w: 0.26, proj: 0.09 }, keystone: true };
  g.flood(1);
  const f = g.facade({
    path: PATH,
    closed: true,
    y: 0,
    bay: 3.3,
    margin: 0.5,
    segments: {
      0: { bays: 1 }, 4: { bays: 1 }, 6: { bays: 1 }, 10: { bays: 1 },
      2: { bays: 3, margin: 0.45 }, 8: { bays: 3, margin: 0.45 },
      5: { bays: 3, margin: 0.8 }, 11: { bays: 3, margin: 0.8 },
      1: { blank: true }, 3: { blank: true }, 7: { blank: true }, 9: { blank: true },
    },
    plinth: { h: PL, proj: 0.08, mat: k.mat(K.stone, '#8D8780') },
    storeys: [{ h: WALL - PL, mat: wall, window: aedicule }],
    trimMat: white,
    cornice: { h: CORN, proj: 0.55, dentils: true, mat: white },
    each: ({ seg, bay }) => {
      if (RISALIT.has(seg)) return arch;
      if (END_BAY.has(seg)) return undefined;
      if (SHORT.has(seg)) return bay === 1 ? undefined : null;
      return null;
    },
  });

  /* the white dressings: corner lesenes, the frieze of wreaths and garlands, the medallions of the ends */
  g.mat(white);
  if (!g.far) {
    const FY = WALL - 0.75; // the middle of the frieze
    const wreath = g.part((p) => {
      p.mat(white);
      p.wreath({ r: 0.27, thick: 0.05 });
    });
    for (let i = 0; i < f.segments.length; i++) {
      const s = f.segments[i];
      if (s.len < 2) continue;
      s.frame(() => {
        // a band under the frieze, lesenes at both ends of the run
        g.box({ w: s.len, h: 0.12, d: 0.06, x: s.len / 2, y: FY - 0.52, z: 0.03 });
        for (const x of [0.28, s.len - 0.28]) g.box({ w: 0.5, h: FY - 0.52 - PL, d: 0.07, x, y: PL, z: 0.035 });
        if (!g.near) return;
        const n = Math.max(2, Math.round((s.len - 1.2) / 1.45));
        const step = (s.len - 1.2) / (n - 1);
        for (let j = 0; j < n; j++) {
          const x = 0.6 + j * step;
          g.put(wreath, x, FY, 0.05);
          if (j + 1 < n) g.garland([x + 0.3, FY + 0.05, 0.05], [x + step - 0.3, FY + 0.05, 0.05], 0.26, 0.05);
        }
        // round medallions on the blank bays of the short ends
        if (SHORT.has(i)) {
          for (const b of [0, 2]) {
            g.push().at(s.centres[b], 3.2, 0.02).rotX(90);
            g.cyl({ r: 0.62, h: 0.06, segments: g.seg(20, 12, 8) });
            g.pop();
            g.put(wreath, s.centres[b], 3.2, 0.09, 0, 1.7);
          }
        }
      });
    }
  }

  /* the attic over the middle, its relief panels, the flat dome */
  const AW = 2 * RW + 0.6, AD = 2 * DE - 1.6, AY = WALL + CORN;
  g.mat(wall);
  g.box({ w: AW, h: ATTIC, d: AD, y: AY });
  g.mat(white);
  g.sweep({ path: k.rectPath(AW, AD), closed: true, y: AY + ATTIC, profile: k.profiles.corniceSimple(0.28, 0.28) });
  if (!g.far) {
    for (const sz of [1, -1]) {
      g.push().at(0, AY + 0.32, sz * (AD / 2 + 0.01)).rotY(sz > 0 ? 0 : 180);
      g.relief({ w: 6.4, h: 1.05, figures: 7, frame: 0.07, depth: 0.07, seed: 26 + sz });
      g.pop();
    }
  }
  g.mat(roof).flood(0.3);
  // the low hipped roof of the house (the attic stands through it), the flat dome on top
  g.wedge({ w: 2 * L + 0.9, h: 1.0, d: 2 * DE + 0.9, y: AY, hip: DE });
  // the same slope carried over the projections in the middle of both fronts
  g.wedge({ w: 2 * RW + 0.9, h: (RD + 0.45) / (DE + 0.45), d: 2 * RD + 0.9, y: AY, hip: 0.9 });
  g.box({ w: AW + 0.3, h: 0.06, d: AD + 0.3, y: AY + ATTIC + 0.27 });
  g.lathe({ profile: [[AD / 2 - 0.2, AY + ATTIC + 0.28], [AD / 2 - 1.2, AY + ATTIC + 0.75], [AD / 2 - 2.6, AY + ATTIC + 1.05], [0, AY + ATTIC + 1.2]], segments: g.seg(28, 14, 8) });
  g.flood(1);
  return g;
}

export function collision(c) {
  c.ring(PATH.slice().map((p) => [p[0], p[1]]), 0, WALL + CORN);
}
