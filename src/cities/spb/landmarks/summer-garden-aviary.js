/**
 * Птичник боскета «Птичий двор» в Летнем саду: the long narrow house of bird cages that faces the Dovecote across
 * the fountain (rebuilt in the restoration of 2009–2012). Dossier: docs/style/landmarks.md §3.16, "Green
 * architecture as built".
 *
 * Local frame: origin = the middle of the long body of the mapped outline of way 1089906891, +z = azimuth 160.9°
 * (the front, to the fountain), x along the house. The outline [M]: the body 23.97 x 2.25 m with a half-round
 * bay 2.55 m wide stepping out 1.0 m in the front, 0.83 m off the middle.
 *
 * **No photograph of it was reachable: everything but the outline is an estimate [E]**, made to go with the
 * Dovecote opposite (same yellow boards and cream-white joinery): a boarded back wall and ends, the front a row
 * of nine cages between slim posts over a boarded dado, barred with thin rods, a plain cornice and a low
 * gabled roof of iron; the round bay in the middle is a cage of its own under a little tent roof with a ball.
 * Height 3.2 m to the roof ([M] says 5.7, which does not fit a house 2.25 m deep). Check it against a photograph.
 */

const W = 23.97, D = 2.25;
const BX = 0.83, BR = 1.27; // the round bay: its middle along the front, its radius
const FOOT = 0.25, DADO = 0.85, HEAD = 2.75, TOP = 3.0;
const BAYS = 9;
const ID = 1089906891;

export const meta = {
  id: 'summer-garden-aviary',
  name: 'Птичник',
  replaces: [ID],
  at: { e: 1024.21, n: 798.17 },
  facing: 160.9,
  ground: 'curb',
  radius: 13.5,
  height: 4.2,
  flood: { color: '#FFE2B8', strength: 0.5 },
  studio: { detail: [BX, 1.8, D / 2 + 1, 7, 20, 6] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const boards = k.mat(K.plaster, '#DBAA4A', { pattern: k.PATTERN.planks, param: 14 });
  const white = k.mat(K.plaster, '#EFE8D6');
  const bars = k.mat(K.plaster, '#D8D2C2', { pattern: k.PATTERN.dentils, param: 9 });
  const rod = k.mat(K.flat, '#C9C4B6');
  const inside = k.mat(K.flat, '#5E5444');
  const roof = k.M.roof('#6B6D6A');
  const zf = D / 2, bay = W / BAYS;

  g.flood(1);
  g.mat(k.mat(K.stone, '#8D8780'));
  g.box({ w: W + 0.3, h: FOOT, d: D + 0.3 });

  /* the boarded back and ends, the dado of the front */
  g.mat(boards);
  g.box({ w: W, h: TOP - FOOT, d: 0.16, y: FOOT, z: -zf + 0.08 });
  for (const sx of [-1, 1]) g.box({ w: 0.16, h: TOP - FOOT, d: D, x: sx * (W / 2 - 0.08), y: FOOT });
  g.box({ w: W, h: DADO - FOOT, d: 0.12, y: FOOT, z: zf - 0.06 });

  /* the cages: thin rods near, a barred panel from afar */
  if (g.near) {
    g.mat(inside);
    g.box({ w: W - 0.3, h: 0.04, d: D - 0.3, y: DADO - 0.02, open: 'b' });
    // the partitions between the cages, a perch in each
    for (let i = 1; i < BAYS; i++) g.box({ w: 0.05, h: HEAD - DADO, d: D - 0.3, x: -W / 2 + i * bay, y: DADO });
    g.mat(k.mat(K.wood, '#6E4429'));
    for (let i = 0; i < BAYS; i++) g.box({ w: bay - 0.5, h: 0.04, d: 0.04, x: -W / 2 + (i + 0.5) * bay, y: DADO + 0.75, z: -0.3 });
    g.mat(rod);
    const n = Math.round((bay - 0.2) / 0.09);
    for (let i = 0; i < BAYS; i++) {
      const x0 = -W / 2 + i * bay + 0.1;
      // the round bay stands in front of these rods
      for (let j = 1; j < n; j++) {
        const x = x0 + (j * (bay - 0.2)) / n;
        if (Math.abs(x - BX) < BR - 0.08) continue;
        g.box({ w: 0.018, h: HEAD - DADO, d: 0.018, x, y: DADO, z: zf - 0.06, open: 'tb' });
      }
    }
    g.mat(white);
    g.box({ w: W, h: 0.05, d: 0.05, y: DADO + (HEAD - DADO) * 0.5, z: zf - 0.06 });
  } else {
    g.mat(bars);
    g.box({ w: W - 0.2, h: HEAD - DADO, d: 0.04, y: DADO, z: zf - 0.06, open: 'ktblr' });
  }

  /* posts, the rail on the dado, the cornice, the low roof */
  g.mat(white);
  if (!g.far) {
    for (let i = 0; i <= BAYS; i++) {
      const x = Math.min(W / 2 - 0.09, Math.max(-W / 2 + 0.09, -W / 2 + i * bay));
      if (Math.abs(x - BX) < BR - 0.2) continue;
      g.box({ w: 0.18, h: HEAD - FOOT, d: 0.18, x, y: FOOT, z: zf - 0.05, open: 'tb' });
    }
    g.box({ w: W + 0.04, h: 0.08, d: 0.2, y: DADO - 0.04, z: zf - 0.04 });
  }
  g.box({ w: W + 0.3, h: TOP - HEAD, d: D + 0.3, y: HEAD });
  g.mat(roof).flood(0.3);
  g.wedge({ w: W + 0.6, h: 0.32, d: D + 0.7, y: TOP });
  g.flood(1);

  /* the round bay: a cage of its own, a tent roof and a ball */
  const bz = zf + 1.0 - BR;
  g.push().at(BX, 0, bz);
  g.mat(k.mat(K.stone, '#8D8780'));
  g.cyl({ r: BR + 0.12, h: FOOT, segments: g.seg(20, 12, 8) });
  g.mat(boards);
  g.cyl({ r: BR, h: DADO - FOOT, y: FOOT, segments: g.seg(20, 12, 8), caps: false });
  if (g.near) {
    g.mat(inside);
    g.cyl({ r: BR - 0.05, h: 0.04, y: DADO - 0.02, segments: 16 });
    g.mat(rod);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      // only the part in front of the house is barred
      if (bz + Math.cos(a) * BR < zf - 0.02) continue;
      g.box({ w: 0.018, h: HEAD - DADO, d: 0.018, x: Math.sin(a) * BR, y: DADO, z: Math.cos(a) * BR, open: 'tb' });
    }
    g.mat(white);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      if (bz + Math.cos(a) * BR < zf - 0.02) continue;
      g.box({ w: 0.12, h: HEAD - FOOT, d: 0.12, x: Math.sin(a) * BR, y: FOOT, z: Math.cos(a) * BR, open: 'tb' });
    }
  } else {
    g.mat(bars);
    g.cyl({ r: BR, h: HEAD - DADO, y: DADO, segments: g.seg(20, 12, 8), caps: false });
  }
  g.mat(white);
  g.cyl({ r: BR + 0.14, h: TOP - HEAD, y: HEAD, segments: g.seg(20, 12, 8) });
  g.mat(roof).flood(0.3);
  g.cyl({ r: BR + 0.3, r2: 0.08, h: 0.95, y: TOP, segments: g.seg(20, 12, 8), caps: false });
  g.ball({ r: 0.12, y: TOP + 1.05, segments: g.seg(10, 6, 4) });
  g.flood(1);
  g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: W, d: D, y0: 0, y1: TOP });
  c.cylinder({ x: BX, z: D / 2 + 1.0 - BR, r: BR, n: 8, y0: 0, y1: TOP });
}
