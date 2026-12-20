/**
 * Нарвские триумфальные ворота: the Narva Triumphal Gate in Stachek Square, V. Stasov, 1827–1834, for the Guards
 * returning from Paris; brick sheathed in copper. Dossier: docs/style/landmarks.md §4.6 (P2).
 *
 * Facts [S:W]: over 30 m high, 28 m wide; one arch, span over 8 m, 15 m high; Victory in a chariot of six horses
 * (horses by P. Klodt) on the top; twelve Corinthian columns [K] in groups at the sides of the arch, between them
 * four Old Russian warriors in mail; winged Glories in the spandrels; eight winged figures with wreaths on the
 * cornice over the columns [K]; the gilt inscription on the attic [K]. Everything is sheathed in dark green metal
 * `#3E5A4E`.
 *
 * Built on the OSM outline `73174258` (22.2 × 10.3 m), taken for the brick core; the columns stand 1.3 m in front
 * of its two faces and the outer pair of each group reaches past its ends, so the gate is 25 m wide over the
 * columns. Estimated [E]: how the twelve columns group (on each face, one by the arch and a coupled pair at each
 * outer corner, the warrior in a niche between), the storey heights (pedestals 3.4, columns 16, entablature 3,
 * attic 5, the chariot group 6, its horses 3.1 m at the withers and fanned across half the attic), and which way the chariot looks (+z, south-south-east, down Stachek Prospekt;
 * not verified). The inscription is drawn on both faces; in life its two faces may differ (not verified).
 *
 * Local frame: facing 155 (the outline's long faces look to 155° and 335°), the arch runs along z; origin = the
 * middle of the outline, ground 'curb'.
 */
import { column } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'narva-gate',
  name: 'Нарвские ворота',
  replaces: [73174258],
  at: { e: -2337.37, n: -4243.23 },
  facing: 155,
  ground: 'curb',
  radius: 22,
  height: 34.5,
  clear: [{ x: 0, z: 0, r: 13, props: true }],
  flood: { color: '#FFE8C8', strength: 1.2 },
  studio: { detail: [0, 16, 20, 20, 10, 10] },
};

/** The core, the arch, the order and the attic. */
const G = { hw: 11.08, hd: 5.14, span: 8.4, spring: 10.8, ped: 3.4, colH: 16.0, colD: 1.6, stand: 1.3, ent: 3.0, attic: 5.0 };
G.colTop = G.ped + G.colH;
G.entTop = G.colTop + G.ent;
G.top = G.entTop + G.attic;
/** Column axes along x on each face (one by the arch, a coupled pair at the outer corner, mirrored). */
const COLS = [5.6, 9.7, 11.9];
const WARRIOR_X = 7.65;
const TEXT = 'ПОБѢДОНОСНОЙ\nРОССІЙСКОЙ ИМПЕРАТОРСКОЙ ГВАРДІИ\nПРИЗНАТЕЛЬНОЕ ОТЕЧЕСТВО\nВЪ 17 ДЕНЬ АВГУСТА 1834 ГОДА';

function materials(k) {
  return {
    copper: k.mat(k.KIND.patina, '#3E5A4E'),
    statue: k.mat(k.KIND.patina, '#35503F'),
    granite: k.mat(k.KIND.stone, '#7B7C7F', { pattern: k.PATTERN.ashlar, param: 45 }),
    vault: k.mat(k.KIND.patina, '#34493F', { pattern: k.PATTERN.coffers, param: 12 }),
    gold: k.M.gold,
  };
}

/** One face of the gate, drawn in a frame whose +z looks out of that face (z = 0 at the core's face). */
function face(k, g, M, colPart, back) {
  const { hw, span, spring, ped } = G;
  // the face of the core: from the ground to the entablature, the arch cut through it
  g.mat(M.copper);
  // the opening (and the face) go 0.3 m under the road so that the bottom reveal of the passage is buried
  const arch = { x: 0, y: -0.3, w: span, h: spring + span / 2 + 0.3, head: 'round' };
  const niches = g.near ? [-1, 1].map((s) => ({ x: s * WARRIOR_X, y: ped + 2.0, w: 2.0, h: 5.6, head: 'round' })) : [];
  k.wallOpenings(g, { x0: -hw, y0: -0.3, w: hw * 2, h: G.colTop + 0.3, holes: [arch, ...niches], depth: back ? 0 : G.hd * 2, z: 0 });
  if (back) {
    // the vault's soffit coffers seen from below belong to the front's reveal; nothing more here
  }
  for (const s of [-1, 1]) {
    // niche backs and the warriors standing in them
    if (g.near) {
      g.push().at(s * WARRIOR_X, ped + 2.0, 0);
      k.niche(g, { w: 2.0, h: 5.6, x: 0, y: 0, z: 0, floor: true });
      g.mat(M.statue);
      g.figure({ h: 4.2, pose: { base: 'stand', armR: [10, 20, 30], armL: [70, 40, 60] }, robe: 'short', helmet: true, holdR: { type: 'spear', h: 1.25 }, holdL: 'shield' });
      g.pop();
      g.mat(M.copper);
    } else if (!g.far) {
      g.mat(M.statue);
      g.box({ w: 1.2, h: 4.2, d: 0.6, x: s * WARRIOR_X, y: ped + 2.0, z: 0.3 });
      g.mat(M.copper);
    }
    // pedestals of the columns: one under the column by the arch, one under the coupled pair
    g.mat(M.granite);
    g.box({ w: 2.3, h: ped, d: 2.5, x: s * COLS[0], z: G.stand, open: 'b' });
    g.box({ w: COLS[2] - COLS[1] + 2.3, h: ped, d: 2.5, x: (s * (COLS[1] + COLS[2])) / 2, z: G.stand, open: 'b' });
    g.mat(M.copper);
    g.box({ w: 2.5, h: 0.4, d: 2.7, x: s * COLS[0], y: ped - 0.4, z: G.stand, open: 'b' });
    g.box({ w: COLS[2] - COLS[1] + 2.5, h: 0.4, d: 2.7, x: (s * (COLS[1] + COLS[2])) / 2, y: ped - 0.4, z: G.stand, open: 'b' });
    // the columns
    for (const x of COLS) if (colPart) g.put(colPart, s * x, ped, 0);
    else g.box({ w: G.colD, h: G.colH, d: G.colD, x: s * x, y: ped, z: G.stand });
    // a winged Glory in the spandrel, flying towards the keystone
    if (!g.far) {
      g.mat(M.statue);
      g.push().at(s * 3.6, spring + 2.6, 0.12).rotZ(s * 62).scale(1, 1, 0.35);
      g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 3.4, pose: 'victory', wings: { raise: 40, sweep: 30, span: 0.7 }, holdR: 'wreath' }));
      g.pop();
      // two winged figures with wreaths on the cornice over each column group
      for (const x of [COLS[0], (COLS[1] + COLS[2]) / 2]) {
        g.push().at(s * x, G.entTop, G.stand);
        g.withLod(g.near ? 'mid' : 'far', () => g.figure({ h: 3.3, pose: { base: 'stand', armR: [150, 20, 10] }, wings: { raise: 70, sweep: 40, span: 0.6 }, holdR: 'wreath', female: true }));
        g.pop();
      }
    }
  }
  // the keystone
  g.mat(M.copper);
  g.box({ w: 1.0, h: 1.8, d: 0.35, y: spring + span / 2 - 0.6 });
  // the attic inscription
  if (!g.far) g.text({ text: TEXT, x: 0, y: G.entTop + G.attic - 1.15, z: 0, h: 0.62, w: hw * 2 - 3, mat: M.gold });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = materials(k);
  const colPart = g.far
    ? null
    : g.part((p) => {
        p.mat(M.copper);
        column(k, p, { order: 'corinthian', h: G.colH, d: G.colD, stand: G.stand, capMat: M.copper });
      });
  // granite footing of the core
  g.mat(M.granite);
  for (const s of [-1, 1]) g.box({ w: G.hw - G.span / 2 + 0.3, h: 0.5, d: G.hd * 2 + 0.3, x: s * (G.hw + G.span / 2 + 0.3) / 2 });
  // the two faces
  for (const back of [false, true]) {
    g.push().at(0, 0, back ? -G.hd : G.hd).rotY(back ? 180 : 0);
    face(k, g, M, colPart, back);
    g.pop();
  }
  // the ends of the core
  g.mat(M.copper);
  for (const s of [-1, 1]) g.box({ w: 0.02, h: G.colTop, d: G.hd * 2, x: s * (G.hw - 0.01), open: s > 0 ? 'lbtfk' : 'rbtfk' });
  // the entablature over the whole, carried forward over the columns
  g.box({ w: (COLS[2] + 1.3) * 2, h: G.ent, d: (G.hd + G.stand + 1.2) * 2, y: G.colTop, open: 'b' });
  g.mat(M.gold);
  if (!g.far) for (const s of [-1, 1]) g.box({ w: (COLS[2] + 1.3) * 2 - 0.4, h: 0.25, d: 0.04, y: G.colTop + 1.1, z: s * (G.hd + G.stand + 1.21) });
  // the attic and the plinth of the group
  g.mat(M.copper);
  g.box({ w: G.hw * 2, h: G.attic, d: G.hd * 2, y: G.entTop });
  g.box({ w: 12.0, h: 1.0, d: 7.0, y: G.top });
  // Victory in the chariot of six horses
  g.mat(M.statue);
  g.push().at(0, G.top + 1.0, -1.0);
  // beyond the near level the team is the kit's far silhouette (the mid level stays under a fifth of the near)
  g.withLod(g.near ? 'near' : 'far', () => g.quadriga({ h: 3.1, horses: 6, spread: 11 }));
  g.pop();
  return g;
}

export function collision(c) {
  const { hw, hd, span, spring } = G;
  const pw = hw - span / 2;
  for (const s of [-1, 1]) c.box({ x: (s * (hw + span / 2)) / 2, z: 0, w: pw, d: hd * 2, y0: 0, y1: G.top });
  c.box({ x: 0, z: 0, w: span, d: hd * 2, y0: spring + span / 2, y1: G.top });
  for (const z of [-1, 1]) for (const s of [-1, 1]) {
    c.box({ x: s * COLS[0], z: z * (hd + G.stand), w: 2.3, d: 2.5, y0: 0, y1: G.colTop });
    c.box({ x: (s * (COLS[1] + COLS[2])) / 2, z: z * (hd + G.stand), w: COLS[2] - COLS[1] + 2.3, d: 2.5, y0: 0, y1: G.colTop });
  }
}
