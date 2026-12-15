/**
 * Летний дворец Петра I (Domenico Trezzini, Andreas Schlüter, 1710–1714). Dossier: docs/style/landmarks.md
 * §3.16, "Inside": a plain two-storey Dutch house in the north-east corner of the Summer Garden, right on the
 * Fontanka.
 *
 * Local frame: origin = the centre of the mapped outline of way 41230751 (25.7 x 16.2 m [M]), +z = azimuth
 * 166° (the long garden front), −z = the Neva side, +x = the Fontanka end.
 *
 * Seven window axes on the long fronts and four on the ends [K]; between the floors a band of 29 small
 * terracotta reliefs (the Northern War told in allegories) [K]; a tall hipped roof with dormers; on its ridge
 * the gilded weathervane of St George slaying the dragon [K]. Heights [E]: plinth 0.9, ground floor to 5.0,
 * upper floor to 9.2, cornice to 9.8, roof to ≈ 15. Wall `#E6C66A`, trim white, reliefs `#9C5A44`, roof
 * `#6E7478`.
 */

const W = 25.72, D = 16.17, CX = 0.05, CZ = -0.22;
const PL = 0.9, F1 = 5.0, F2 = 9.2, CORN = 0.6, TOP = F2 + CORN;

export const meta = {
  id: 'summer-palace',
  name: 'Летний дворец Петра I',
  replaces: [41230751],
  at: { lat: 59.94723, lon: 30.33609 },
  facing: 166.2,
  ground: 'curb',
  radius: 17,
  height: 17.5,
  flood: { color: '#FFE2B8', strength: 0.9 },
  studio: { detail: [CX, 6, CZ + D / 2, 14, 25, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const wall = k.M.plaster('#E6C66A');
  const white = k.mat(K.plaster, '#F2EEE4');
  const terracotta = k.mat(K.plaster, '#9C5A44');
  const roof = k.M.roof('#6E7478');
  const path = k.rectPath(W, D, CX, CZ);

  /* the walls: seven axes on the long fronts, four on the ends; a door in the middle of each long front */
  const win = (h) => ({ w: 1.25, h, sill: 0.9, head: 'flat', surround: { type: 'architrave', w: 0.18, proj: 0.06 }, bars: [3, Math.round(h / 0.45)], lit: 0.35 });
  g.flood(1);
  const f = g.facade({
    path,
    closed: true,
    y: 0,
    bay: 3.3,
    margin: 1.4,
    segments: { 0: { bays: 7, margin: 1.5 }, 1: { bays: 4, margin: 1.5 }, 2: { bays: 7, margin: 1.5 }, 3: { bays: 4, margin: 1.5 } },
    plinth: { h: PL, proj: 0.1, mat: k.mat(K.stone, '#8E8782') },
    storeys: [
      { h: F1 - PL, mat: wall, window: win(2.6), belt: { h: 0.25, proj: 0.08, mat: white } },
      { h: F2 - F1, mat: wall, window: win(2.6) },
    ],
    trimMat: white,
    cornice: { h: CORN, proj: 0.5, mat: white },
    each: ({ seg, bay, storey }) => {
      if (storey === 0 && (seg === 0 || seg === 2) && bay === 3) return { door: { w: 1.5, h: 2.9, head: 'flat', transom: 0.6, panels: [2, 3] } };
      return undefined;
    },
  });

  /* white lesenes at the corners; the terracotta reliefs between the floors */
  g.mat(white);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.box({ w: 0.75, h: TOP - PL - 0.05, d: 0.75, x: CX + sx * (W / 2 - 0.3), y: PL, z: CZ + sz * (D / 2 - 0.3) });
  }
  if (!g.far) {
    const panel = g.part((p) => {
      p.mat(terracotta);
      p.relief({ w: 1.5, h: 0.9, figures: 2, frame: 0.08, depth: 0.06, seed: 5 });
    });
    for (const s of f.segments) {
      s.frame(() => {
        for (let b = 0; b < s.bays; b++) g.put(panel, s.centres[b], F1 + 0.3, 0.01);
      });
    }
  }

  /* the tall hipped roof with dormers, the chimneys and St George */
  g.mat(roof).flood(0.3);
  const RH = 5.2;
  g.wedge({ w: W + 0.8, h: RH, d: D + 0.8, x: CX, y: TOP, z: CZ, hip: 5.6 });
  if (!g.far) {
    for (const sz of [-1, 1]) {
      for (const dx of [-7.0, 0, 7.0]) {
        g.push().at(CX + dx, TOP + 1.2, CZ + sz * (D / 2 - 1.5)).rotY(sz > 0 ? 0 : 180);
        g.mat(white).flood(0.7);
        g.box({ w: 1.4, h: 1.5, d: 1.6, z: -0.8 });
        g.mat({ kind: 9, rgb: [30, 36, 44], pattern: 0, aux: 0 });
        g.quad([-0.4, 0.25, 0.01], [0.4, 0.25, 0.01], [0.4, 1.25, 0.01], [-0.4, 1.25, 0.01]);
        g.mat(roof).flood(0.3);
        g.wedge({ w: 1.7, h: 0.8, d: 1.9, y: 1.5, z: -0.8 });
        g.pop();
      }
    }
    g.mat(k.M.brickOf('#9C5A44'));
    for (const dx of [-6.5, 6.5]) g.box({ w: 1.0, h: 2.0, d: 0.7, x: CX + dx, y: TOP + 3.6, z: CZ });
  }
  // the gilded weathervane: a rod, a ball and St George on horseback spearing the dragon
  g.mat(k.M.gold).flood(1.3);
  const ry = TOP + RH;
  g.cyl({ r: 0.06, h: 1.6, x: CX, y: ry - 0.1, z: CZ, segments: 6 });
  g.ball({ r: 0.16, x: CX, y: ry + 0.6, z: CZ, segments: 8, rings: 5 });
  if (!g.far) {
    g.push().at(CX, ry + 1.5, CZ).rotY(90).scale(1, 1, 0.25);
    g.rider({ h: 0.75, pose: 'prance', rider: { robe: 'short', cloak: true, pose: { base: 'ride', armR: [60, 20, 30] }, holdR: { type: 'spear', h: 0.5 } } });
    g.pop();
  }
  g.flood(1);
  return g;
}

export function collision(c) {
  c.ring([[CX - W / 2, CZ + D / 2], [CX + W / 2, CZ + D / 2], [CX + W / 2, CZ - D / 2], [CX - W / 2, CZ - D / 2]], 0, TOP);
}
