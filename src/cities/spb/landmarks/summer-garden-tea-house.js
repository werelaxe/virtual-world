/**
 * Чайный домик в Летнем саду (Ludwig Charlemagne, 1827). Dossier: docs/style/landmarks.md §3.16, "Inside":
 * wooden, with a Doric portico. Two closed rooms under one roof, joined by an open gallery of Doric columns one
 * walks through: the timber is boarded and painted to look like stone.
 *
 * Local frame: origin = the middle of the mapped outline of way 159079293 (15.97 x 13.17 m [M]), +z = azimuth
 * 250.8° (the long front to the garden), x along the house.
 *
 * Proportions [E], from the mapped size and the height of 7.7 m [M]: a low stone footing 0.35; the rooms 4.7 m
 * long at both ends, boarded walls to 4.5 with one window to each long front and three to the end; between
 * them the gallery, four columns to each front, 3.9 m high, with antae on the corners of the rooms; a Doric
 * entablature right round; a gabled roof of painted iron with a pediment over each end. Colours [E]: boards
 * pale ochre `#DCCB96`, order and trim white, roof grey-green. No photograph of it was reachable when this was
 * written: check it against one.
 */

const W = 15.97, D = 13.17;
const ROOM = 4.7, GAL = W - 2 * ROOM;
const FOOT = 0.35, WALL = 4.5, ENT = 0.75, RISE = 2.05;
const ID = 159079293;

export const meta = {
  id: 'summer-garden-tea-house',
  name: 'Чайный домик',
  replaces: [ID],
  at: { e: 1110.17, n: 813.68 },
  facing: 250.8,
  ground: 'curb',
  radius: 11.5,
  height: 7.7,
  flood: { color: '#FFE2B8', strength: 0.7 },
  studio: { detail: [0, 2.6, D / 2, 9, 25, 6] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const boards = k.mat(K.plaster, '#DCCB96', { pattern: k.PATTERN.planks, param: 16 });
  const white = k.mat(K.plaster, '#F2EEE4');
  const roof = k.M.roof('#6F7D74');
  const stone = k.mat(K.stone, '#8D8780');

  g.flood(1);
  g.mat(stone);
  g.box({ w: W + 0.5, h: FOOT, d: D + 0.5 });

  /* the two rooms */
  // beyond the near level the windows keep their holes and glass and lose their dressings
  const dress = g.near ? { surround: { type: 'architrave', w: 0.16, proj: 0.05 }, pediment: 'cornice', bars: [2, 4] } : { surround: false, sill: 0.95 };
  const win = { w: 1.2, h: 2.3, sill: 0.95, head: 'flat', lit: 0.4, ...dress };
  for (const sx of [-1, 1]) {
    const cx = sx * (W / 2 - ROOM / 2);
    // the run of the facade that looks at the gallery: 1 on the left room, 3 on the right one
    const inner = sx < 0 ? 1 : 3;
    g.facade({
      path: k.rectPath(ROOM, D, cx, 0),
      closed: true,
      y: FOOT,
      bay: 3.6,
      margin: 0.6,
      segments: { 0: { bays: 1 }, 2: { bays: 1 }, 1: { bays: 3, margin: 1.0 }, 3: { bays: 3, margin: 1.0 } },
      storeys: [{ h: WALL - FOOT, mat: boards, window: win }],
      trimMat: white,
      each: ({ seg, bay }) => {
        if (seg !== inner) return undefined;
        return bay === 1 ? { door: { w: 1.5, h: 2.9, head: 'flat', leaves: 2, panels: [2, 3], transom: 0.5, surround: g.near ? { type: 'architrave', w: 0.16, proj: 0.05 } : false } } : null;
      },
    });
    // antae on the four corners
    g.mat(white);
    if (g.near) for (const ax of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: 0.5, h: WALL - FOOT, d: 0.5, x: cx + ax * (ROOM / 2 - 0.2), y: FOOT, z: sz * (D / 2 - 0.2) });
  }

  /* the gallery: four Doric columns to each front, a boarded ceiling */
  const colH = WALL - FOOT;
  for (const sz of [-1, 1]) {
    if (g.near) {
      g.push().at(0, FOOT, sz * (D / 2 - 0.32));
      g.colonnade({ w: GAL - 1.5, n: 4, order: 'doric', h: colH, d: 0.46, mat: white, entablature: false });
      g.pop();
    } else {
      // from afar: plain shafts on the same axes
      g.mat(white);
      for (let i = 0; i < 4; i++) g.cyl({ r: 0.23, r2: 0.19, h: colH, x: -(GAL - 1.5) / 2 + (i * (GAL - 1.5)) / 3, y: FOOT, z: sz * (D / 2 - 0.32), segments: 6, caps: false });
    }
  }
  g.mat(white);
  g.box({ w: W - 0.1, h: 0.12, d: D - 0.1, y: WALL - 0.12, open: 't' });

  /* the entablature right round, the gabled roof with a pediment over each end */
  g.entablature({ path: k.rectPath(W, D), closed: true, y: WALL, h: ENT, order: 'doric', proj: 0.32, triglyphs: g.near, mat: white });
  for (const sx of [-1, 1]) {
    g.push().at(sx * (W / 2), WALL + ENT, 0).rotY(sx > 0 ? 90 : -90);
    // the raking cornices spring from the tips of the level one (0.32 m out, as `proj` above)
    g.pediment({ w: D + 0.04, rise: RISE, x: 0, y: 0, z: 0, cornice: { h: 0.3, proj: 0.3 }, recess: 0.12, depth: 0, mat: white, tympanumMat: boards });
    g.pop();
  }
  // the roof between the pediments: two planes of seamed iron from the ridge to the eaves
  g.mat(roof).flood(0.3);
  // (it ends behind the tympana: seen from below its dark underside would show between them and the raking cornices)
  g.wedge({ w: W - 0.3, h: RISE * ((D + 0.7) / (D + 0.64)), d: D + 0.7, y: WALL + ENT + 0.02, open: 'blr' });
  g.flood(1);
  return g;
}

export function collision(c) {
  for (const sx of [-1, 1]) {
    const cx = sx * (W / 2 - ROOM / 2);
    c.box({ x: cx, z: 0, w: ROOM, d: D, y0: 0, y1: WALL + ENT });
  }
  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) c.cylinder({ x: -(GAL - 1.5) / 2 + (i * (GAL - 1.5)) / 3, z: sz * (D / 2 - 0.32), r: 0.26, n: 6, y0: 0, y1: WALL });
}
