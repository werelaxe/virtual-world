/**
 * Надвратная церковь Александро-Невской лавры (Ivan Starov, 1784–1786). Dossier: docs/style/landmarks.md §3.25:
 * "the entrance from the square: an arch through a small classical church with a dome and paired columns,
 * yellow and white"; it closes the view down Nevsky Prospekt.
 *
 * Local frame: origin = the centre of the mapped outline of relation 5677834 (24.9 × 9.8 m [M]); +z = azimuth
 * 303.3°, the front towards Alexander Nevsky Square; −z the lane to the monastery; +x = the south-south-west end.
 *
 * Two storeys under a gabled roof (eaves 11.2, ridge 14.3 [M]); the mapped passage runs through the middle of
 * both long fronts, 2.8 m wide and 4 m high [M] (drawn 4.2 m wide, as the arch reads). On each front a central
 * frontispiece projects 1.2 m [E]: the arch with a lunette over it between two pairs of Doric columns that carry
 * an entablature and a pediment; over the middle of the roof a low drum with a dome and a gilded cross [E].
 * Wall `#E4C778` [E, "yellow"], columns and trim white, roof and dome `#5F6468` as on the cathedral.
 */

const W = 24.9, D = 9.8;
const PL = 0.6, F1 = 5.4, F2 = 10.0, TOP = 11.2, RIDGE = 14.3;
const P = 4.5; // half width of the frontispiece
const PR = 1.2; // its projection
const AW = 4.2, AH = 6.2; // the arch through the building
const FZ = D / 2 + PR; // the face of the frontispiece

export const meta = {
  id: 'lavra-gate-church',
  name: 'Надвратная церковь Александро-Невской лавры',
  replaces: [-5677834],
  at: { e: 3942.46, n: -1763.79 },
  facing: 303.3,
  ground: 'curb',
  radius: 15,
  height: 21.5,
  flood: { color: '#FFE6C4', strength: 1.0 },
  studio: { detail: [0, 6, FZ, 12, 25, 8] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#E4C778'),
    white: k.mat(K.plaster, '#F4F1E8'),
    column: k.mat(K.plaster, '#F2EEE6'),
    stone: k.mat(K.stone, '#8E8782'),
    roof: k.M.roof('#5F6468'),
    dome: k.M.roof('#5F6468'),
    gold: k.M.gold,
    dark: { kind: 9, rgb: [40, 38, 36], pattern: 0, aux: 0 },
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const win1 = { w: 1.3, h: 2.5, sill: 1.0, head: 'round', surround: { type: 'architrave', w: 0.16, proj: 0.05 }, keystone: true, bars: [2, 5], lit: 0.35 };
  const win2 = { w: 1.3, h: 2.6, sill: 0.8, head: 'flat', surround: { type: 'architrave', w: 0.16, proj: 0.05 }, pediment: 'triangle', bars: [2, 5], lit: 0.4 };
  const storeys = [
    { h: F1 - PL, mat: m.wall, window: win1, belt: { h: 0.3, proj: 0.1, mat: m.white } },
    { h: F2 - F1, mat: m.wall, window: win2 },
  ];
  const common = { y: 0, bay: 2.7, plinth: { h: PL, proj: 0.08, mat: m.stone }, storeys, trimMat: m.white, cornice: { h: TOP - F2, proj: 0.6, entablature: true, dentils: true, mat: m.white } };

  /* the two wings: open runs round each end, leaving the middle of both fronts to the frontispieces */
  g.flood(1);
  g.facade({ ...common, path: [[P, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [P, -D / 2]], segments: { 0: { bays: 3, margin: 0.8 }, 1: { bays: 3, margin: 0.9 }, 2: { bays: 3, margin: 0.8 } } });
  g.facade({ ...common, path: [[-P, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2], [-P, D / 2]], segments: { 0: { bays: 3, margin: 0.8 }, 1: { bays: 3, margin: 0.9 }, 2: { bays: 3, margin: 0.8 } } });
  // white quoins at the four corners
  g.mat(m.white);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box({ w: 0.7, h: F2 - PL, d: 0.7, x: sx * (W / 2 - 0.28), y: PL, z: sz * (D / 2 - 0.28) });

  /* the roof: a gable along the building, hipped nowhere (the mapped roof is gabled) */
  g.mat(m.roof).flood(0.3);
  g.wedge({ w: W + 0.4, h: RIDGE - TOP, d: D + 0.6, y: TOP });
  g.flood(1);

  frontispiece(k, g, m, 1);
  frontispiece(k, g, m, -1);
  passage(k, g, m);
  cupola(k, g, m);
  return g;
}

/** One frontispiece (`s` = 1 the square side, −1 the monastery side), drawn in a frame turned to face out. */
function frontispiece(k, g, m, s) {
  g.push().rotY(s > 0 ? 0 : 180);
  // the face with the arch and the lunette over it
  g.mat(m.wall);
  const holes = [{ x: 0, y: 0, w: AW, h: AH, head: 'round' }];
  const lun = { w: 2.6, y: AH + 0.9 }; // a blind lunette over the arch
  if (g.far) {
    g.box({ w: 2 * P, h: TOP, d: PR + 0.2, z: D / 2 + PR / 2 - 0.1, open: 'b' });
    g.mat(m.dark);
    g.quad([-AW / 2, 0, FZ + 0.02], [AW / 2, 0, FZ + 0.02], [AW / 2, AH, FZ + 0.02], [-AW / 2, AH, FZ + 0.02]);
  } else {
    g.wallOpenings({ x0: -P, y0: 0, w: 2 * P, h: TOP, holes, depth: 0, z: FZ });
    // the returns of the frontispiece
    for (const sx of [-1, 1]) {
      g.push().at(sx * P, 0, D / 2 + PR / 2).rotY(sx * 90);
      g.quad([-PR / 2, 0, 0], [PR / 2, 0, 0], [PR / 2, TOP, 0], [-PR / 2, TOP, 0]);
      g.pop();
    }
    // the lunette: a dark glazed half-disc on the wall, in a white frame
    g.mat({ kind: 9, rgb: [30, 34, 40], pattern: 0, aux: 0 });
    const n = g.seg(12, 6);
    const disc = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI;
      disc.push([Math.cos(t) * lun.w / 2, lun.y + Math.sin(t) * lun.w / 2, FZ + 0.015]);
    }
    g.face(disc);
    g.mat(m.white);
    g.arch({ w: lun.w, rise: lun.w / 2, thick: 0.18, depth: 0.12, x: 0, y: lun.y, z: FZ + 0.06, faces: 'fs' });
    g.box({ w: lun.w + 0.5, h: 0.14, d: 0.2, y: lun.y - 0.14, z: FZ });
    // the archivolt of the passage with its keystone, and the imposts
    g.arch({ w: AW, rise: AW / 2, thick: 0.35, depth: 0.2, x: 0, y: AH - AW / 2, z: FZ + 0.1, faces: 'fs' });
    g.box({ w: 0.5, h: 0.8, d: 0.3, y: AH - 0.55, z: FZ + 0.05 });
    for (const sx of [-1, 1]) g.box({ w: 0.45, h: 0.25, d: 0.25, x: sx * (AW / 2 + 0.1), y: AH - AW / 2 - 0.25, z: FZ + 0.02 });
    // rusticated plinth of the frontispiece
    g.mat(m.stone);
    for (const sx of [-1, 1]) g.box({ w: P - AW / 2, h: PL, d: 0.12, x: sx * (P + AW / 2) / 2, z: FZ + 0.06 });
  }
  // two pairs of Doric columns carrying an entablature and a pediment
  const colH = F2 - PL, cz = FZ + 0.55, d = 0.62;
  g.mat(m.column);
  for (const sx of [-1, 1]) {
    for (const cx of [AW / 2 + 0.75, AW / 2 + 1.75]) {
      if (g.far) g.box({ w: d, h: colH, d, x: sx * cx, y: PL, z: cz });
      else {
        g.box({ w: d + 0.2, h: PL, d: d + 0.2, x: sx * cx, z: cz });
        g.column({ order: 'doric', h: colH, d, x: sx * cx, y: PL, z: cz, mat: m.column, capMat: m.column, baseMat: m.column });
      }
    }
  }
  g.mat(m.white);
  g.entablature({ w: 2 * P + 0.3, x: 0, z: cz + d * 0.55, y: F2, h: TOP - F2, order: 'doric', triglyphs: true, depth: cz + d * 0.55 - D / 2 + 0.3, proj: 0.6, mat: m.white });
  g.pediment({ w: 2 * P + 0.3, x: 0, y: TOP, z: cz + d * 0.55, rise: 2.4, recess: 0.2, depth: cz + d * 0.55 - D / 2 + 1.2, roofMat: m.roof, tympanumMat: m.wall });
  if (!g.far) {
    // a gilded cross-and-glory in the tympanum
    g.mat(m.gold).flood(1.3);
    g.push().at(0, TOP + 0.95, cz + d * 0.55 - 0.15);
    g.wreath({ r: 0.45, thick: 0.06 });
    g.pop();
    g.flood(1);
  }
  g.pop();
}

/** The vaulted passage through the building: side walls, a barrel vault, the paving. */
function passage(k, g, m) {
  const spring = AH - AW / 2;
  g.mat(m.wall).flood(0.6);
  // side walls facing into the passage (left wall faces +x, right wall faces −x)
  g.quad([-AW / 2, 0, FZ], [-AW / 2, 0, -FZ], [-AW / 2, spring, -FZ], [-AW / 2, spring, FZ]);
  g.quad([AW / 2, 0, -FZ], [AW / 2, 0, FZ], [AW / 2, spring, FZ], [AW / 2, spring, -FZ]);
  if (!g.far) g.vault({ w: AW, rise: AW / 2, z0: FZ, z1: -FZ, x: 0, y: spring });
  else g.quad([-AW / 2, spring, FZ], [AW / 2, spring, FZ], [AW / 2, spring, -FZ], [-AW / 2, spring, -FZ]);
  g.flood(1);
  // granite slabs under the arch
  g.mat(m.stone);
  g.box({ w: AW, h: 0.04, d: 2 * FZ, y: 0 });
}

/** A low drum over the middle of the ridge with a dome, lantern and gilded cross. */
function cupola(k, g, m) {
  const y0 = RIDGE - 1.6;
  g.mat(m.wall);
  if (g.far) {
    g.cyl({ r: 2.5, h: 3.2, y: y0, segments: 8 });
    g.mat(m.dome);
    g.dome({ type: 'hemisphere', r: 2.7, h: 2.2, y: y0 + 3.2, sides: 8 });
    g.mat(m.gold);
    g.box({ w: 0.2, h: 2.2, d: 0.2, y: y0 + 5.4 });
    return;
  }
  const d = g.drum({
    r: 2.5, h: 3.2, n: 8, y: y0, mat: m.wall, trimMat: m.white,
    window: { w: 0.8, h: 1.6, sill: 0.8, head: 'round', surround: { type: 'architrave', w: 0.12 }, lit: 0.3 },
    pilasters: { order: 'doric', w: 0.35 },
    cornice: { h: 0.45, proj: 0.3 },
    base: { h: 0.4, proj: 0.15 },
  });
  g.mat(m.dome).flood(0.5);
  const dm = g.dome({ type: 'hemisphere', r: 2.75, h: 2.3, y: d.top, top: 0.45, ribs: 8, ribMat: m.dome });
  g.flood(1);
  const ln = g.lantern({ r: 0.5, h: 1.0, n: 6, y: dm.top - 0.1, mat: m.wall, domeMat: m.dome, finial: false });
  g.mat(m.gold).flood(1.8);
  g.ball({ r: 0.2, y: ln.top + 0.15, segments: g.seg(10, 6, 4), rings: g.seg(6, 4, 3) });
  g.push().at(0, ln.top + 0.3, 0);
  g.cross({ h: 1.9, type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);
}

export function collision(c) {
  const wing = W / 2 - AW / 2;
  for (const s of [-1, 1]) c.box({ x: s * (AW / 2 + wing / 2), z: 0, w: wing, d: D, y0: 0, y1: TOP });
  // the frontispieces beside the arch, and the mass over the passage
  for (const z of [D / 2 + PR / 2, -D / 2 - PR / 2]) for (const s of [-1, 1]) c.box({ x: s * (AW / 2 + (P - AW / 2) / 2), z, w: P - AW / 2, d: PR, y0: 0, y1: TOP });
  c.box({ x: 0, z: 0, w: AW, d: 2 * FZ, y0: AH - 0.6, y1: TOP });
  // the column pairs
  for (const z of [FZ + 0.55, -FZ - 0.55]) for (const s of [-1, 1]) for (const cx of [AW / 2 + 0.75, AW / 2 + 1.75]) c.cylinder({ x: s * cx, z, r: 0.35, n: 8, y0: 0, y1: F2 });
  c.box({ x: 0, z: 0, w: W, d: D, y0: TOP, y1: TOP + 0.5 });
}
