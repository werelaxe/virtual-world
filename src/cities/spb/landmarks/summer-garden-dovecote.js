/**
 * Голубятня боскета «Птичий двор» в Летнем саду (rebuilt in the restoration of 2009–2012 after the drawings of
 * the 18th century). Dossier: docs/style/landmarks.md §3.16, "Green architecture as built".
 *
 * Local frame: origin = the middle of the long body of the mapped outline of way 311015868, +z = azimuth 340.9°
 * (the front, to the fountain of the bosquet), x along the house. The outline [M]: the body 25.76 x 4.15 m, the
 * middle 5.2 m stepping out 0.81 m to the front and 0.55 m to the back.
 *
 * What the photograph shows [S: Commons, Category:Chicken Coop with Dovecote pavilion in Summer Garden]: a low
 * wooden house, boards painted yellow ochre with cream-white trim; each wing four wide glazed bays between slim
 * pilasters over a panelled dado; a white cornice and a balustrade with a pedestal over every pilaster; in the
 * middle an arched door of brown wood under a curved gable with a gilded garland; over it the dovecote itself:
 * an octagonal turret with tiers of little round-headed pigeon holes under a dark bell-shaped roof.
 * Heights [E], measured off the photograph against the door: footing 0.3, cornice at 3.55–3.9, balustrade to
 * 4.7, gable to 5.5, turret to 7.0, roof and finial to 8.6 ([M] says 5.8). The back front is not in any picture
 * that was found: it repeats the front without the door and the gable.
 */

const L = 12.88, DE = 2.075, CW = 2.6, PF = 0.81, PB = 0.55;
const FOOT = 0.3, WALL = 3.55, CORN = 0.35, BAL = 0.8;
const TOP = WALL + CORN;
const TR = 1.56, TY = 7.0; // the turret: radius to its corners, the height of its eaves
const ID = 311015868;

export const meta = {
  id: 'summer-garden-dovecote',
  name: 'Голубятня',
  replaces: [ID],
  at: { e: 1035.07, n: 770.31 },
  facing: 340.9,
  ground: 'curb',
  radius: 14.5,
  height: 8.6,
  flood: { color: '#FFE2B8', strength: 0.6 },
  studio: { detail: [0, 4.2, DE + PF, 8, 20, 8] },
};

const PATH = [
  [-L, DE], [-CW, DE], [-CW, DE + PF], [CW, DE + PF], [CW, DE], [L, DE],
  [L, -DE], [CW, -DE], [CW, -DE - PB], [-CW, -DE - PB], [-CW, -DE], [-L, -DE],
];
const WING = new Set([0, 4, 6, 10]), END = new Set([5, 11]);

/** The curved gable over the door, as a front-view outline from the cornice (y = 0) up; `k` shrinks it. */
function gable(k = 1) {
  const half = [[CW, 0], [CW, 0.34], [CW - 0.42, 0.4], [CW - 0.75, 0.62], [CW - 1.0, 0.95], [CW - 1.42, 1.22], [CW - 1.95, 1.42], [0, 1.6]];
  const pts = half.map(([x, y]) => [x * k, y * k]);
  for (let i = half.length - 2; i >= 0; i--) pts.push([-half[i][0] * k, half[i][1] * k]);
  return pts;
}

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const boards = k.mat(K.plaster, '#DBAA4A', { pattern: k.PATTERN.planks, param: 14 });
  const panel = k.mat(K.plaster, '#E6BE66');
  const white = k.mat(K.plaster, '#EFE8D6');
  const brown = k.mat(K.wood, '#6E4429', { pattern: k.PATTERN.planks, param: 16 });
  const dark = k.mat(K.flat, '#2A2521');
  const roof = k.M.roof('#6B6D6A');
  const bell = k.M.roof('#4E4640');
  const gold = k.mat(K.gold, '#C9A23F');

  g.flood(1);
  g.mat(k.mat(K.stone, '#8D8780'));
  g.box({ w: 2 * L + 0.3, h: FOOT, d: 2 * DE + 0.3 });
  g.box({ w: 2 * CW + 0.3, h: FOOT, d: 2 * DE + PF + PB + 0.3, z: (PF - PB) / 2 });

  /* the boarded walls: wide glazed bays on the wings, the arched door in the middle */
  const dress = g.near ? { surround: { type: 'band', w: 0.09, proj: 0.04 }, bars: [3, 1] } : { surround: false };
  const win = { w: 2.0, h: 1.62, sill: 1.12, head: 'flat', lit: 0.35, ...dress };
  const f = g.facade({
    path: PATH,
    closed: true,
    y: FOOT,
    bay: 2.57,
    margin: 0.05,
    segments: {
      0: { bays: 4 }, 4: { bays: 4 }, 6: { bays: 4 }, 10: { bays: 4 },
      2: { bays: 1 }, 8: { bays: 1 }, 5: { bays: 1 }, 11: { bays: 1 },
      1: { blank: true }, 3: { blank: true }, 7: { blank: true }, 9: { blank: true },
    },
    storeys: [{ h: WALL - FOOT, mat: boards, window: win }],
    trimMat: white,
    cornice: { h: CORN, proj: 0.4, mat: white },
    each: ({ seg }) => {
      if (seg === 2) return { door: { w: 1.3, h: 2.95, head: 'round', leaves: 2, panels: [1, 2], transom: 0.65, mat: brown, surround: g.near ? { type: 'architrave', w: 0.16, proj: 0.06 } : false, keystone: g.near } };
      return undefined;
    },
  });

  /* the slim pilasters between the bays, the rail under the windows, the panels of the dado */
  if (!g.far) {
    for (let i = 0; i < f.segments.length; i++) {
      const s = f.segments[i];
      if (s.len < 2) continue;
      const n = WING.has(i) ? 4 : 1;
      s.frame(() => {
        g.mat(white);
        for (let j = 0; j <= n; j++) {
          const x = Math.min(s.len - 0.12, Math.max(0.12, (j * s.len) / n));
          g.box({ w: 0.24, h: WALL - FOOT, d: 0.06, x, y: FOOT, z: 0.03, open: 'k' });
        }
        if (i === 2) {
          // the door stands between two more pilasters
          for (const sx of [-1, 1]) g.box({ w: 0.24, h: WALL - FOOT, d: 0.06, x: s.len / 2 + sx * 1.25, y: FOOT, z: 0.03, open: 'k' });
          return;
        }
        g.box({ w: s.len, h: 0.07, d: 0.05, x: s.len / 2, y: FOOT + 1.0, z: 0.025, open: 'k' });
        if (!g.near) return;
        g.mat(panel);
        for (let j = 0; j < n; j++) {
          const w = s.len / n - 0.62;
          g.box({ w, h: 0.66, d: 0.025, x: ((j + 0.5) * s.len) / n, y: FOOT + 0.17, z: 0.0125, open: 'k' });
        }
      });
    }
  }

  /* the flat roof behind the balustrade */
  g.mat(roof).flood(0.3);
  g.box({ w: 2 * L - 0.1, h: 0.1, d: 2 * DE - 0.1, y: TOP, open: 'b' });
  g.box({ w: 2 * CW - 0.1, h: 0.1, d: 2 * DE + PF + PB - 0.1, y: TOP, z: (PF - PB) / 2, open: 'b' });
  g.flood(1);
  const e = 0.14;
  g.balustrade({
    path: [[CW, DE - e], [L - e, DE - e], [L - e, -DE + e], [-L + e, -DE + e], [-L + e, DE - e], [-CW, DE - e]],
    y: TOP,
    h: BAL,
    spacing: 0.36,
    pedestals: 2.57,
    pedestalW: 0.3,
    thick: 0.16,
    mat: white,
  });

  /* the curved gable over the door, its gilded garland */
  const zf = DE + PF;
  g.push().at(0, TOP, 0);
  g.mat(white);
  g.extrude({ pts: gable(1), z0: zf - 0.3, z1: zf - 0.02 });
  g.mat(boards);
  g.extrude({ pts: gable(0.9).map(([x, y]) => [x, y + 0.03]), z0: zf - 0.02, z1: zf + 0.02, back: false });
  if (g.near) {
    g.mat(gold);
    g.garland([-1.25, 0.86, zf + 0.04], [0, 0.98, zf + 0.04], 0.3, 0.06);
    g.garland([0, 0.98, zf + 0.04], [1.25, 0.86, zf + 0.04], 0.3, 0.06);
    g.push().at(0, 1.02, zf + 0.04);
    g.wreath({ r: 0.2, thick: 0.05 });
    g.pop();
  }
  g.pop();

  /* the dovecote: an octagonal turret of pigeon holes under a bell roof */
  const TH = TY - TOP;
  g.push().at(0, TOP, 0).rotY(22.5);
  g.mat(white);
  g.cyl({ r: TR, h: TH, sides: 8, caps: false });
  g.cyl({ r: TR + 0.16, h: 0.14, y: TH - 0.02, sides: 8 });
  g.cyl({ r: TR + 0.07, h: 0.1, y: BAL + 0.15, sides: 8 });
  g.pop();
  if (!g.far) {
    // a face is 2 TR sin(22.5°) wide; the holes begin above the balustrade
    const fw = 2 * TR * Math.sin(Math.PI / 8), ap = TR * Math.cos(Math.PI / 8);
    for (let s = 0; s < 8; s++) {
      g.push().at(0, TOP, 0).rotY(s * 45).at(0, 0, ap);
      g.mat(panel);
      g.box({ w: fw - 0.3, h: TH - BAL - 0.55, d: 0.03, y: BAL + 0.35, z: 0.015, open: 'k' });
      if (g.near) {
        for (let r = 0; r < 3; r++) {
          const y = BAL + 0.55 + r * 0.56;
          g.mat(dark);
          for (const sx of [-1, 1]) {
            g.box({ w: 0.17, h: 0.2, d: 0.02, x: sx * 0.22, y, z: 0.04, open: 'k' });
            g.push().at(sx * 0.22, y + 0.2, 0.03).rotX(90);
            g.cyl({ r: 0.085, h: 0.02, segments: 8 });
            g.pop();
          }
          g.mat(white);
          g.box({ w: fw - 0.42, h: 0.035, d: 0.1, y: y - 0.05, z: 0.08 });
        }
      }
      g.pop();
    }
  }
  g.push().at(0, 0, 0).rotY(22.5);
  g.mat(bell).flood(0.3);
  g.lathe({
    profile: [[TR + 0.3, TY + 0.1], [TR - 0.08, TY + 0.2], [TR - 0.28, TY + 0.32], [TR - 0.27, TY + 0.55], [TR - 0.38, TY + 0.85], [TR - 0.68, TY + 1.12], [0.5, TY + 1.3], [0.16, TY + 1.36]],
    sides: 8,
    capTop: true,
  });
  g.pop();
  g.mat(bell);
  g.cyl({ r: 0.07, h: 0.16, y: TY + 1.36, segments: 6 });
  g.ball({ r: 0.11, y: TY + 1.6, segments: g.seg(10, 6, 4) });
  g.flood(1);
  return g;
}

export function collision(c) {
  c.ring(PATH.slice().map((p) => [p[0], p[1]]), 0, TOP);
}
