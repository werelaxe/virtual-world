/**
 * Румянцевский обелиск «Румянцова победамъ» (V. Brenna, 1799; on the Field of Mars until 1818, here since then) in
 * the Rumyantsev Garden on the University Embankment. Dossier docs/style/landmarks.md §4.2: ≈ 21 m; a grey granite
 * obelisk on a pedestal of pink and white stone, topped by a bronze eagle on a ball; the inscription
 * «РУМЯНЦОВА ПОБѢДАМЪ».
 *
 * Origin = the OSM memorial node (planar −1297.0, −64.6) on the garden ground; +z = 150° (towards the Neva, where
 * the inscription faces). Proportions [E]: three granite steps to 7 m square, the pink pedestal 3.6 m square and
 * 4.4 m tall with white base and cornice, the obelisk 12.5 m tapering from 2.2 to 1.2 m with its pyramidion, the
 * ball and the eagle with spread wings, a low iron railing round the steps. The generic memorial prop on the node
 * is cleared.
 */
const STEP = 0.3;
const PED0 = 3 * STEP; // the pedestal stands on the top step
const PED1 = PED0 + 4.4;
const OB0 = PED1 + 0.35;
const OB1 = OB0 + 12.5;
const TIP = OB1 + 1.0;

export const meta = {
  id: 'rumyantsev-obelisk',
  name: 'Румянцевский обелиск',
  replaces: [],
  at: { e: -1297.0, n: -64.6 },
  facing: 150,
  ground: 'curb',
  radius: 6,
  height: 21.5,
  clear: [{ x: 0, z: 0, r: 4.5, props: true }],
  flood: { color: '#FFE4C4', strength: 1.2 },
  studio: { detail: [0, 4, 0, 12, 20, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  const { KIND, PATTERN } = k;
  const granite = k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 30 });
  const pink = k.mat(KIND.polished, '#B48C84');
  const white = k.mat(KIND.marble, '#E6E2DA');
  const grey = k.mat(KIND.polished, '#7E7E7C');
  const bronze = k.M.bronze;
  const iron = k.mat(KIND.iron, '#1F2421');
  g.flood(1.2);

  /* ------------------------------------------------------------------ steps and pedestal */
  g.mat(granite);
  for (let i = 0; i < 3; i++) {
    const w = 7.0 - i * 0.8;
    g.box({ w, h: STEP, d: w, y: i * STEP, open: 'b' });
  }
  g.mat(white);
  g.box({ w: 4.1, h: 0.45, d: 4.1, y: PED0 });
  if (g.near) g.sweep({ path: k.rectPath(3.6, 3.6), closed: true, y: PED0 + 0.45, profile: [[0, 0], [0.18, 0], [0.18, 0.1], [0.06, 0.25], [0, 0.3]] });
  g.mat(pink);
  g.box({ w: 3.6, h: PED1 - PED0 - 0.95, d: 3.6, y: PED0 + 0.45 });
  g.mat(white);
  if (g.near) {
    g.sweep({ path: k.rectPath(3.6, 3.6), closed: true, y: PED1 - 0.5, profile: [[0, 0], [0.06, 0.08], [0.22, 0.25], [0.32, 0.4], [0.32, 0.5], [0, 0.5]] });
  } else {
    g.box({ w: 4.2, h: 0.5, d: 4.2, y: PED1 - 0.5 });
  }
  // the plinth of the obelisk
  g.mat(grey);
  g.box({ w: 2.7, h: 0.35, d: 2.7, y: PED1 });

  /* ------------------------------------------------------------------ the obelisk */
  g.loft({
    rings: [
      k.rectPath(2.2, 2.2).map(([x, z]) => [x, OB0, z]),
      k.rectPath(1.25, 1.25).map(([x, z]) => [x, OB1, z]),
    ],
    closed: true,
  });
  // pyramidion
  g.loft({
    rings: [
      k.rectPath(1.25, 1.25).map(([x, z]) => [x, OB1, z]),
      k.rectPath(0.02, 0.02).map(([x, z]) => [x, TIP, z]),
    ],
    closed: true,
  });

  /* ------------------------------------------------------------------ the ball and the eagle */
  g.mat(bronze).flood(1.4);
  g.ball({ r: 0.55, y: TIP + 0.5, segments: g.seg(14, 8, 6), rings: g.seg(9, 5, 4) });
  g.push().at(0, TIP + 1.0, 0);
  if (g.far) g.box({ w: 2.0, h: 1.0, d: 0.4, y: 0.1 });
  else g.withLod(g.near ? 'near' : 'mid', () => g.eagle({ h: 1.4, heads: 1, crown: false, spread: 1.0, detail: 'medium' }));
  g.pop();

  /* ------------------------------------------------------------------ inscription, plaque and railing */
  if (g.near) {
    g.mat(bronze).flood(1);
    // a bronze plaque with the gilt inscription and a laurel wreath above it, on the river face of the pedestal
    g.box({ w: 2.4, h: 1.0, d: 0.05, y: PED0 + 1.6, z: 1.8 });
    g.push().at(0, PED0 + 3.15, 1.82).rotX(90);
    g.torus({ R: 0.4, r: 0.07, segments: 16, tube: 4 });
    g.pop();
    g.text({ text: 'РУМЯНЦОВА\nПОБѢДАМЪ', x: 0, y: PED0 + 2.22, z: 1.84, h: 0.25, w: 2.1, mat: k.M.gold, font: 'serif' });
    // the railing: iron posts with a top rail round the steps
    g.mat(iron).flood(0.4);
    const hw = 4.2;
    for (const [x, z, w, d] of [[0, hw, 2 * hw, 0.05], [0, -hw, 2 * hw, 0.05], [hw, 0, 0.05, 2 * hw], [-hw, 0, 0.05, 2 * hw]]) {
      g.box({ w: w + 0.05, h: 0.05, d: d + 0.05, x, y: 0.85, z });
      g.box({ w: w + 0.04, h: 0.04, d: d + 0.04, x, y: 0.12, z });
    }
    for (let i = 0; i <= 16; i++) {
      const t = -hw + (i * 2 * hw) / 16;
      for (const [x, z] of [[t, hw], [t, -hw], [hw, t], [-hw, t]]) g.box({ w: 0.03, h: 0.85, d: 0.03, x, y: 0, z });
    }
    for (const [x, z] of [[hw, hw], [hw, -hw], [-hw, hw], [-hw, -hw]]) {
      g.box({ w: 0.16, h: 1.0, d: 0.16, x, y: 0, z });
      g.ball({ r: 0.1, x, y: 1.08, z, segments: 8, rings: 5 });
    }
  }
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 7.0, d: 7.0, y0: 0, y1: STEP });
  c.box({ x: 0, z: 0, w: 6.2, d: 6.2, y0: STEP, y1: 2 * STEP });
  c.box({ x: 0, z: 0, w: 5.4, d: 5.4, y0: 2 * STEP, y1: 3 * STEP });
  c.box({ x: 0, z: 0, w: 4.1, d: 4.1, y0: PED0, y1: OB1 });
}
