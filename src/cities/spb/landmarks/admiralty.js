/**
 * Адмиралтейство (1806–1823, Andreyan Zakharov). Dossier: docs/style/landmarks.md §3.5; night: life.md §10.2.
 *
 * Local frame: origin = the axis of the tower on the ground of the Alexander Garden; +z = the main front (142.5°,
 * the garden and the end of Nevsky), +x = towards Palace Square (52.5°), −z = the Neva.
 *
 * The walls follow the real OSM outline of relation 2612859 (105 vertices: the outer range 407 m long, the side
 * ranges, the two pavilions on the Neva and the inner ranges round the old canal yard). Every portico stands on
 * a risalit of that outline: the columns rise from the rusticated ground storey through the two upper storeys,
 * the wall behind them is set back. Heights [E] from the dossier: ground storey to 5 m, wall to 15 m, entablature
 * to 17.5 m, roof to 19.8 m. The tower (total 72 m and the 23 m spire sourced): cube with the arch 0–18, attic
 * 18–23, Ionic colonnade of 28 columns 23–34.6, statues to 37.4, clock storey to 43, gilded dome to 47, lantern
 * to 49, spire with crown, ball and ship to 72.
 */
import { portico, statue, rng } from '../../../world/landmark/ext/isaac-admiralty/index.js';

export const meta = {
  id: 'admiralty',
  name: 'Адмиралтейство',
  replaces: [-2612859],
  at: { e: -400.42, n: -171.35 },
  facing: 142.53,
  ground: 'curb',
  radius: 235,
  height: 72,
  // life.md §10.2: the spire and the tower colonnade brilliantly lit down the three avenues, the wings dim
  flood: { color: '#FFDDAA', strength: 0.95 },
  studio: { detail: [0, 30, 12, 34, 18, 8] },
};

const GROUND = 5.0; // top of the rusticated ground storey (with the 0.5 m granite plinth)
const WALL = 15.0; // top of the wall
const ENT = 2.5; // entablature of the wings and of the porticos (Doric, 0.25 of the column)
const CORNICE = WALL + ENT; // 17.5
const ROOF_H = 2.3;
const COL_H = WALL - GROUND; // 10 m, two storeys
const COL_D = 1.25;

/**
 * The porticos: the middle of the risalit run they stand on (local x, z), the number of columns. The runs are
 * found in the outline by their middles.
 */
const PORTICOS = [
  { at: [-194.8, 10.8], n: 6 }, { at: [-148.6, 16.0], n: 12 }, { at: [-101.5, 11.0], n: 6 },
  { at: [102.0, 9.5], n: 6 }, { at: [148.8, 14.4], n: 12 }, { at: [194.2, 8.9], n: 6 },
  { at: [-204.0, 0.4], n: 6 }, { at: [-207.3, -71.2], n: 12 }, { at: [-205.0, -144.3], n: 6 },
  { at: [207.9, -74.7], n: 12 }, { at: [205.0, -143.2], n: 6 },
];

function materials(k) {
  const M = k.M;
  const wall = '#E6C25E';
  return {
    wall: M.plaster(wall),
    rustic: M.rustic(wall, 0.5),
    trim: M.trim, // columns, cornices, all sculpture: lime white
    sculpt: k.mat(k.KIND.porous, '#ECE6D6'), // Pudost stone and plaster kept white
    plinth: M.granitePinkBlocks,
    roof: M.roof('#6B7570'),
    gold: M.gold,
    goldRibs: M.goldRibs(16),
    // the spire: a near-vertical needle never catches the sun's highlight and mirrors only the pale sky at
    // the horizon, so pure gilding (metal 1) reads olive; a burnished gold with a little diffuse and a broader
    // highlight keeps it the bright gold needle seen down Nevsky (must get right 1)
    spire: k.mat(k.KIND.bronze, '#F0C454', { flood: 1.6 }),
    granite: M.graniteGreyRough,
    dark: k.mat(k.KIND.flat, '#262422'),
  };
}

/**
 * The materials of the wings and their porticos at night: life.md §10.2 wants the spire and the tower colonnade
 * brilliantly lit and the wings dim. At the full weight the yellow wings rose to the soft cap of the floodlight
 * and read a neon orange (sRGB 0.89 0.69 0.34) as bright as the tower. The cap and the night exposure flatten the
 * wash (a third of it still left them at 0.61 luma against 0.70), so the wings take an eighth: a dim warm ochre
 * (luma 0.44) under the tower (0.69). Night only: the weight is the floodlight's. [E], tuned on the night pictures.
 */
const WING_FLOOD = 0.12;

function wingMats(Q) {
  const dim = (m, w) => ({ ...m, aux: Math.round(w * 127.5) });
  return { ...Q, wall: dim(Q.wall, WING_FLOOD), rustic: dim(Q.rustic, WING_FLOOD), trim: dim(Q.trim, WING_FLOOD * 1.3), sculpt: dim(Q.sculpt, WING_FLOOD * 1.5), plinth: dim(Q.plinth, WING_FLOOD) };
}

/** The outline in kit order, the portico runs found, the wall moved back behind each portico. */
function plan(env) {
  const o = env.outline();
  const ring = o.ring.map((p) => [p[0], p[1]]);
  const n = ring.length;
  const runs = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    runs.push({ i, a, b, len, nx: -dz / len, nz: dx / len, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });
  }
  const porticos = [];
  for (const P of PORTICOS) {
    let best = null, bd = 6;
    for (const r of runs) {
      const d = Math.hypot(r.mid[0] - P.at[0], r.mid[1] - P.at[1]);
      if (d < bd && r.len > 12) {
        bd = d;
        best = r;
      }
    }
    if (!best) continue;
    // how deep the risalit is: the shorter of its two returns
    const prev = runs[(best.i + n - 1) % n], next = runs[(best.i + 1) % n];
    const ret = Math.min(prev.len, next.len);
    const set = Math.max(1.6, Math.min(3.0, ret - 0.3));
    porticos.push({ run: best, n: P.n, set, a: best.a.slice(), b: best.b.slice() });
  }
  // the wall ring with the portico runs moved back
  const wall = ring.map((p) => p.slice());
  for (const p of porticos) {
    const r = p.run;
    for (const j of [r.i, (r.i + 1) % n]) {
      wall[j][0] -= r.nx * p.set;
      wall[j][1] -= r.nz * p.set;
    }
  }
  // which runs face the city (garden, squares, river): the rest look into the yards
  const outer = runs.map((r) => (r.nz > 0.9 && r.mid[1] > 4) || (r.nx < -0.9 && r.mid[0] < -200) || (r.nx > 0.9 && r.mid[0] > 199) || (r.nz < -0.9 && r.mid[1] < -150));
  return { ring, wall, runs, porticos, outer, n };
}

/** The storeys of the wings: rusticated ground floor with arched windows, two upper floors. */
function storeys(Q, cheap) {
  if (cheap) {
    return [
      { h: GROUND - 0.5, mat: Q.rustic, window: { w: 1.4, h: 2.4, sill: 1.0, head: 'round', bars: [2, 3], surround: false, reveal: 0.15, lit: 0.3 } },
      { h: 5.4, mat: Q.wall, window: { w: 1.5, h: 2.8, sill: 1.1, bars: [2, 3], surround: false, reveal: 0.15, lit: 0.35 } },
      { h: 4.6, mat: Q.wall, window: { w: 1.4, h: 2.1, sill: 1.0, bars: [2, 2], surround: false, reveal: 0.15, lit: 0.3 } },
    ];
  }
  return [
    { h: GROUND - 0.5, mat: Q.rustic, window: { w: 1.5, h: 2.6, sill: 0.9, head: 'round', keystone: true, bars: [2, 3], reveal: 0.3, lit: 0.3 }, belt: { h: 0.35, proj: 0.14 } },
    { h: 5.4, mat: Q.wall, window: { w: 1.6, h: 3.0, sill: 1.0, bars: [2, 3], surround: { type: 'band', w: 0.2 }, pediment: { type: 'cornice', h: 0.3, proj: 0.18 }, lit: 0.35 } },
    { h: 4.6, mat: Q.wall, window: { w: 1.5, h: 2.2, sill: 0.9, bars: [2, 2], surround: { type: 'band', w: 0.18 }, lit: 0.3 } },
  ];
}

/** The wings along the outline: facades, the entablature with its white frieze, the roof. */
function groupsOf(P) {
  const { wall, n, outer } = P;
  const groups = [];
  let cur = null;
  for (let i = 0; i < n; i++) {
    const o = outer[i];
    if (!cur || cur.o !== o) {
      cur = { o, pts: [wall[i]], idx: [i] };
      groups.push(cur);
    }
    cur.pts.push(wall[(i + 1) % n]);
    cur.idx.push(i + 1);
  }
  // join the last group to the first if they are the same kind
  if (groups.length > 1 && groups[0].o === groups[groups.length - 1].o) {
    const last = groups.pop();
    groups[0].pts = last.pts.concat(groups[0].pts.slice(1));
  }
  return groups;
}

function wings(g, k, Q, P) {
  // outer and yard runs as separate open paths, so the yards get cheap windows
  const groups = groupsOf(P);
  g.mat(Q.wall).ao(1);
  for (const grp of groups) {
    const draw = () =>
      g.facade({
        path: grp.pts,
        closed: false,
        y: 0,
        bay: 3.6,
        margin: 1.0,
        plinth: { h: 0.5, proj: 0.12, mat: Q.plinth },
        storeys: storeys(Q, !grp.o),
        trimMat: Q.trim,
        cornice: { h: ENT, proj: 1.0, entablature: true, order: 'doric', dentils: grp.o ? true : false, friezeMat: Q.trim },
      });
    // the yards: one level coarser (flat windows near, shader windows at mid)
    if (!grp.o && !g.far) g.withLod(g.near ? 'mid' : 'far', draw);
    else draw();
  }
}

/** A hipped roof over a quadrilateral in plan (corners in any order round it), eaves at `y`. */
function hipRoof(g, q, y, h, run) {
  // the corners, sorted round their centre so that the faces turn outwards
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cz = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  const pts = q.slice().sort((p, r) => Math.atan2(r[1] - cz, r[0] - cx) - Math.atan2(p[1] - cz, p[0] - cx));
  const top = pts.map((p) => {
    const dx = cx - p[0], dz = cz - p[1], l = Math.hypot(dx, dz) || 1;
    // pull each corner in along the diagonal so the slopes keep `run`
    return [p[0] + (dx / l) * run * 1.41, p[1] + (dz / l) * run * 1.41];
  });
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.quad([pts[i][0], y, pts[i][1]], [pts[j][0], y, pts[j][1]], [top[j][0], y + h, top[j][1]], [top[i][0], y + h, top[i][1]]);
  }
  g.face(top.map((p) => [p[0], y + h, p[1]]));
}

/** The roofs: one hipped roof per range of the U. */
function roofs(g, Q) {
  g.mat(Q.roof).flood(0);
  const y = CORNICE - 0.05;
  const ranges = [
    // the outer range along the garden (west and east of the tower)
    [[-201.2, 9.0], [-15.0, 7.9], [-15.2, -9.7], [-201.0, -9.3]],
    [[15.1, 7.9], [201.8, 8.8], [201.8, -10.4], [14.9, -9.3]],
    // the side ranges
    [[-201.6, -9.3], [-186.0, -9.3], [-186.0, -133.1], [-201.6, -133.3]],
    [[183.8, -10.4], [201.8, -10.4], [201.3, -133.4], [183.4, -133.0]],
    // the pavilions on the Neva
    [[-205.0, -133.2], [-148.5, -133.5], [-148.8, -155.2], [-205.0, -155.4]],
    [[145.7, -134.1], [205.0, -133.4], [204.9, -152.9], [145.8, -153.3]],
    // the inner ranges round the old canal yard
    [[-170.1, -23.2], [-4.7, -24.8], [-4.8, -48.7], [-170.5, -48.4]],
    [[-170.9, -48.4], [-151.3, -48.4], [-151.9, -133.5], [-170.9, -133.2]],
    [[4.4, -25.1], [168.1, -26.3], [167.9, -49.0], [4.2, -48.7]],
    [[149.0, -49.2], [167.9, -49.2], [167.8, -132.9], [148.4, -134.2]],
    [[-132.9, -48.5], [-59.7, -47.9], [-59.7, -57.8], [-132.9, -60.3]],
    [[56.3, -49.1], [93.9, -48.8], [93.9, -57.2], [56.3, -57.0]],
  ];
  for (const q of ranges) hipRoof(g, q, y, ROOF_H, 5.5);
  // a flat top over the whole outline so that no gap between the ranges shows from the air
  return ranges;
}

/** The porticos on their risalits: rusticated podium, columns through two storeys, entablature, pediment. */
function porticos(g, k, Q, P) {
  for (const p of P.porticos) {
    const r = p.run;
    const deg = (Math.atan2(-(r.b[1] - r.a[1]), r.b[0] - r.a[0]) * 180) / Math.PI;
    const len = r.len;
    g.push().at((r.a[0] + r.b[0]) / 2, 0, (r.a[1] + r.b[1]) / 2).rotY(deg);
    // the frame: x along the run, +z out of the risalit front (the OSM line), the wall at z = -set
    const set = p.set;
    // podium: the ground storey brought forward under the columns
    g.mat(Q.rustic);
    g.facade({
      path: [[-len / 2, 0], [len / 2, 0]],
      y: 0,
      bay: 3.6,
      margin: 1.0,
      plinth: { h: 0.5, proj: 0.12, mat: Q.plinth },
      storeys: [{ h: GROUND - 0.5, mat: Q.rustic, window: { w: 1.5, h: 2.6, sill: 0.9, head: 'round', keystone: true, bars: [2, 3], reveal: 0.3, lit: 0.3 } }],
      trimMat: Q.trim,
      cornice: { h: 0.4, proj: 0.25 },
    });
    g.mat(Q.rustic);
    g.box({ w: len, h: GROUND, d: set, z: -set / 2, open: 'fkb' });
    g.mat(Q.plinth);
    g.box({ w: len - 0.1, h: 0.05, d: set, y: GROUND + 0.4 - 0.05, z: -set / 2, open: 'b' });
    // the columns and the pediment
    g.mat(Q.trim);
    const w = len - 2.4;
    const pr = portico(g, k, {
      x: 0, z: -set, w, n: p.n, depth: set - 0.95, order: 'doric', h: COL_H, d: COL_D, floor: GROUND + 0.4,
      colMat: Q.trim, capMat: Q.trim, baseMat: Q.trim, pilasters: true,
      entablature: { h: ENT - 0.4, proj: 0.95, dentils: true, triglyphs: false },
      pediment: { rise: Math.max(2.2, len * 0.12), tympanumMat: Q.wall },
      roofMat: Q.roof,
    });
    // a relief in the tympanum of the big porticos
    if (p.n === 12 && g.near) {
      g.mat(Q.sculpt);
      g.push().at(0, pr.entTop + 0.05, pr.zf - 0.08);
      g.withLod('mid', () => {
        const R = rng(Math.round(Math.abs(r.mid[0] * 7 + r.mid[1] * 3)));
        for (let i = -3; i <= 3; i++) {
          const room = pr.rise * (1 - Math.abs(i) / 3.6) - 0.2;
          g.push().at(i * (w / 8), 0, 0).scale(1, 1, 0.3).rotY(-i * 10);
          g.figure({ h: room * 0.9, robe: R() > 0.4 ? 'long' : 'short', pose: i === 0 ? 'victory' : R() > 0.5 ? 'contrapposto' : 'stride', female: R() > 0.5, holdR: i === 0 ? 'wreath' : undefined });
          g.pop();
        }
      });
      g.pop();
    }
    g.pop();
  }
}

/* -------------------------------------------------------------------------------------------- tower */

/** A group of three sea nymphs carrying a sphere (the gate groups by F. Shchedrin), on a granite pedestal. */
function nymphs(g, Q, x, z, sphere) {
  g.push().at(x, 0, z);
  g.mat(Q.granite).flood(0.8);
  g.box({ w: 3.6, h: 0.5, d: 3.6 });
  g.box({ w: 3.0, h: 3.4, d: 3.0, y: 0.5 });
  g.box({ w: 3.5, h: 0.4, d: 3.5, y: 3.9 });
  g.mat(Q.sculpt).flood(1.2);
  const y0 = 4.3;
  for (let i = 0; i < 3; i++) {
    g.push().at(0, y0, 0).rotY(i * 120 + 30).at(0, 0, 0.75);
    // the nymphs people walk past at the gate: carved at the medium level, each her own hair and turn of the
    // head, the arms raised to the sphere (the near budget of the Admiralty has no room for the high level)
    if (g.near) g.figure({ h: 3.1, female: true, robe: 'long', mantle: i === 1 ? 'L' : false, hair: ['bun', 'parted', 'locks'][i], detail: 'medium', seed: 41 + i * 3 + Math.round(x), pose: { base: 'stand', armR: [165, 35, 15], armL: [160, 35, 18], bow: -8, look: [8, -6, 12][i], legL: [12, 18, 6] } });
    else g.figure({ h: 3.1, female: true });
    g.pop();
  }
  // the sphere they carry on their heads and raised hands (its foot at the crowns of the heads, 0.75 m off the
  // axis): the earth with a band, the sky with the zodiac
  const sy = y0 + 4.35;
  g.ball({ r: 1.45, y: sy, segments: g.seg(20, 10, 6), rings: g.seg(12, 6, 4) });
  if (!g.far) g.torus({ R: 1.47, r: 0.07, y: sy, segments: g.seg(24, 12) });
  if (sphere === 'sky' && !g.far) {
    g.push().at(0, sy, 0).rotX(70);
    g.torus({ R: 1.47, r: 0.06, segments: g.seg(24, 12) });
    g.pop();
  }
  g.pop();
}

function tower(g, k, Q) {
  // the cube 0–18 m: 30 x 23.7 m, front on the outline line, the arch through it
  const W = 30.2, D = 23.7, ZF = 11.9, ZB = ZF - D;
  const cx = 0.1;
  const H1 = 16.4; // the wall; frieze and cornice to 18
  const AW = 6.0, AH = 11.0; // the arch
  g.mat(Q.wall).flood(1.05);
  g.push().at(cx, 0, 0);
  // granite plinth
  g.mat(Q.plinth);
  g.box({ w: W + 0.3, h: 0.6, d: D + 0.3, z: (ZF + ZB) / 2, open: 'b' });
  // front and back walls with the arch, sides plain
  g.mat(Q.rustic);
  for (const [z, rot] of [[ZF, 0], [ZB, 180]]) {
    g.push().at(0, 0, z).rotY(rot);
    if (g.far) {
      g.quad([-W / 2, 0.6, 0], [W / 2, 0.6, 0], [W / 2, H1, 0], [-W / 2, H1, 0]);
      g.mat(Q.dark);
      g.face(k.openingOutline({ x: 0, y: 0.6, w: AW, h: AH, head: 'round' }).map((p) => [p[0], p[1], 0.05]));
      g.mat(Q.rustic);
    } else {
      // banded rustication round the arch, the whole height of the cube
      g.wallOpenings({ x0: -W / 2, y0: 0.6, w: W, h: H1 - 0.6, z: 0, holes: [{ x: 0, y: 0.6, w: AW, h: AH, head: 'round' }], depth: 0 });
      // the archivolt of rusticated voussoirs and the keystone
      g.mat(Q.trim);
      g.arch({ w: AW, rise: AW / 2, thick: 0.9, depth: 0.25, y: 0.6 + AH - AW / 2, z: 0.25, faces: 'fe' });
      g.box({ w: 1.0, h: 1.4, d: 0.45, y: 0.6 + AH - 0.4 });
      // two flying Glories with banners over the arch, in relief
      g.mat(Q.sculpt).flood(1.2);
      if (g.near) {
        for (const s of [-1, 1]) {
          g.push().at(s * 4.4, 12.6, 0.12).scale(1, 1, 0.3).rotZ(s * 72);
          g.figure({ h: 3.4, female: true, robe: 'long', wings: { span: 0.45, raise: 10, sweep: 0 }, pose: { base: 'victory', armR: [120, 20, 10] }, holdR: 'banner' });
          g.pop();
        }
      } else g.box({ w: 9, h: 1.6, d: 0.2, y: 12.3 });
    }
    g.mat(Q.wall);
    g.pop();
  }
  for (const s of [-1, 1]) {
    g.push().at(s * W / 2, 0, (ZF + ZB) / 2).rotY(s * 90);
    g.quad([-D / 2, 0.6, 0], [D / 2, 0.6, 0], [D / 2, H1, 0], [-D / 2, H1, 0]);
    g.pop();
  }
  // the barrel vault of the passage
  if (!g.far) {
    g.mat(k.withPattern(Q.wall, 'coffers', 12)).ao(0.6);
    g.vault({ w: AW, rise: AW / 2, z0: ZF, z1: ZB, y: 0.6 + AH - AW / 2 });
    g.mat(Q.wall);
    g.push().at(-AW / 2, 0, (ZF + ZB) / 2).rotY(90);
    g.quad([-D / 2, 0.6, 0], [D / 2, 0.6, 0], [D / 2, 0.6 + AH - AW / 2, 0], [-D / 2, 0.6 + AH - AW / 2, 0]);
    g.pop();
    g.push().at(AW / 2, 0, (ZF + ZB) / 2).rotY(-90);
    g.quad([-D / 2, 0.6, 0], [D / 2, 0.6, 0], [D / 2, 0.6 + AH - AW / 2, 0], [-D / 2, 0.6 + AH - AW / 2, 0]);
    g.pop();
    g.ao(1);
  }
  // frieze and cornice of the cube
  g.mat(Q.trim);
  g.entablature({ path: k.rectPath(W, D, 0, (ZF + ZB) / 2), closed: true, y: H1, h: 1.6, order: 'ionic', proj: 0.8, dentils: true });
  g.mat(Q.roof).flood(0);
  g.box({ w: W, h: 0.05, d: D, y: H1 + 1.55, z: (ZF + ZB) / 2, open: 'b' });

  // the attic 18–23 with the relief "Establishment of the fleet" and the seated warriors on its corners
  const AWd = 18.6, ADd = 16.4, cz = 0;
  g.mat(Q.wall).flood(1.1);
  g.box({ w: AWd, h: 4.4, d: ADd, y: 18, z: cz, open: 'b' });
  g.mat(Q.trim);
  g.sweep({ path: k.rectPath(AWd, ADd, 0, cz), closed: true, y: 18, profile: [[0.25, 0], [0.25, 0.5], [0, 0.6]] });
  g.sweep({ path: k.rectPath(AWd, ADd, 0, cz), closed: true, y: 22.4, profile: g.near ? k.profiles.cornice(0.6, 0.45) : [[0, 0], [0.45, 0.3], [0.45, 0.6], [0, 0.6]] });
  for (const rot of [0, 180]) {
    g.push().rotY(rot);
    g.mat(Q.sculpt).flood(1.2);
    g.relief({ w: AWd - 2.4, h: 2.9, x: 0, y: 18.8, z: ADd / 2 + cz * (rot ? -1 : 1), figures: 11, seed: rot ? 5 : 9, frame: 0.15, depth: 0.3 });
    g.pop();
  }
  g.mat(Q.sculpt).flood(1.2);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.push().at(sx * (W / 2 - 2.6), H1 + 1.6, sz * (D / 2 - 2.6) + (ZF + ZB) / 2).rotY(Math.atan2(sx, sz) * (180 / Math.PI));
    g.box({ w: 2.4, h: 1.0, d: 2.4 });
    g.at(0, 1.0 + 0.9, 0);
    statue(g, { h: 3.4, pose: { base: 'sit', armR: [60, 30, 60], armL: [20, 40, 70] }, robe: 'short', helmet: true, holdR: 'spear', holdL: 'shield', cheap: true });
    g.pop();
  }

  // the Ionic colonnade 23–34.6: 28 columns, 8 a side, round a yellow core with windows
  const CY = 23.0, S = 14.0, CH = 9.0, CD = 1.0;
  g.mat(Q.trim);
  g.stylobate({ w: S + 2.4, d: S + 2.4, n: 2, rise: 0.25, run: 0.3, y: CY - 0.6 });
  const core = 10.0;
  g.mat(Q.wall).flood(1.4);
  g.facade({
    path: k.rectPath(core, core),
    closed: true,
    y: CY - 0.1,
    bay: 3.0,
    margin: 0.6,
    storeys: [{ h: CH + 0.1, mat: Q.wall, window: { w: 1.3, h: 4.4, sill: 1.6, head: 'round', bars: [2, 4], lit: 0.5, surround: 'band' } }],
    trimMat: Q.trim,
  });
  g.mat(Q.trim).flood(1.5);
  const col = g.part((p) => {
    p.cur = g.cur.slice();
    k.column(p, { order: 'ionic', h: CH, d: CD });
  });
  const pos = [];
  for (let i = 0; i < 8; i++) {
    const t = -S / 2 + (S * i) / 7;
    pos.push([t, S / 2], [t, -S / 2]);
    if (i > 0 && i < 7) pos.push([S / 2, t], [-S / 2, t]);
  }
  for (const [x, z] of pos) g.put(col, x, CY, z);
  const rT = (CD * 0.85) / 2;
  const ent = g.entablature({ path: k.rectPath(S + 2 * rT, S + 2 * rT), closed: true, y: CY + CH, h: 2.0, order: 'ionic', depth: (S + 2 * rT - core) / 2, proj: 0.7, dentils: true });
  // 28 statues over the columns
  g.mat(Q.sculpt).flood(1.5);
  const st = g.part((p) => {
    p.cur = g.cur.slice();
    p.box({ w: 0.9, h: 0.5, d: 0.9 });
    p.at(0, 0.5, 0);
    p.withLod(p.near ? 'mid' : 'far', () => p.figure({ h: 2.6, robe: 'long', cloak: true, pose: 'contrapposto', holdL: 'staff' }));
  });
  for (const [x, z] of pos) g.put(st, x, ent.top, z, Math.atan2(x, z) * (180 / Math.PI));
  // the roof of the colonnade
  g.mat(Q.roof).flood(0);
  g.box({ w: S + 1.0, h: 0.05, d: S + 1.0, y: ent.top - 0.05, open: 'b' });

  // the clock storey 34.6–43: square, a round clock face on each side
  const K = 9.0, KY = ent.top, KH = 43 - KY - 0.9;
  g.mat(Q.wall).flood(1.6);
  g.box({ w: K, h: KH, d: K, y: KY, open: 'b' });
  g.mat(Q.trim);
  g.sweep({ path: k.rectPath(K, K), closed: true, y: KY + KH, profile: g.far ? [[0, 0], [0.5, 0.5], [0.5, 0.9], [0, 0.9]] : k.profiles.cornice(0.9, 0.55) });
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90);
    g.mat(Q.trim);
    // corner pilasters
    if (!g.far) for (const sx of [-1, 1]) g.box({ w: 0.9, h: KH, d: 0.2, x: sx * (K / 2 - 0.45), y: KY, z: K / 2 });
    g.clock({ r: 1.25, x: 0, y: KY + KH * 0.55, z: K / 2 + 0.03, numerals: 'roman', rimMat: Q.gold, face: '#F2EEDF', ink: '#1C1C1C' });
    g.pop();
  }

  // the gilded dome 43–47 and the octagonal lantern 47–49
  g.mat(Q.goldRibs).flood(2.0);
  g.push().at(0, 43, 0);
  const dm = g.dome({ type: 'hemisphere', r: 4.3, h: 4.0, top: 1.5, ribs: g.near ? 16 : 0, ribW: 0.09, ribMat: Q.gold, segments: g.seg(40, 20, 10) });
  g.pop();
  g.mat(Q.trim).flood(1.6);
  const LY = dm.top;
  g.cyl({ r: 1.55, h: 2.2, y: LY, sides: 8, caps: false });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      const a = ((i * 45 + 22.5) * Math.PI) / 180;
      g.push().at(1.75 * Math.sin(a), LY, 1.75 * Math.cos(a));
      g.cyl({ r: 0.13, h: 2.0, segments: 8 });
      g.pop();
    }
  }
  g.cyl({ r: 2.0, h: 0.3, y: LY + 2.0, sides: 8 });

  // the spire 49–72: a gilded octagonal needle with bands, the crown, the ball and the ship
  const SY = LY + 2.3;
  g.mat(Q.spire).flood(2.2);
  const sp = g.spire({ r: 1.45, h: 72 - SY - 3.2, y: SY, sides: 8, rTop: 0.12, ball: 0, bands: [0.12, 0.3, 0.55], finial: false });
  // the crown and the ball near the top
  g.lathe({ profile: [[0.12, sp.top - 0.05], [0.3, sp.top + 0.1], [0.36, sp.top + 0.35], [0.22, sp.top + 0.5], [0.08, sp.top + 0.6]], segments: g.seg(12, 8, 6) });
  g.ball({ r: 0.38, y: sp.top + 0.95, segments: g.seg(14, 8, 6), rings: g.seg(8, 6, 4) });
  g.cyl({ r: 0.04, h: 0.9, y: sp.top + 1.3, segments: 4 });
  // the ship weathervane, 1.92 m long, broadside to the garden and the avenues
  g.push().at(-0.96, sp.top + 1.45, 0);
  g.ship({ l: 1.92 });
  g.pop();
  g.pop();

  // the nymph groups on tall granite pedestals beside the arch (positions of the mapped artworks)
  nymphs(g, Q, cx - 9.0, ZF + 2.2, 'earth');
  nymphs(g, Q, cx + 9.2, ZF + 2.2, 'sky');
}

/* --------------------------------------------------------------------------------- Neva pavilions */

/** The two pavilions on the embankment: a big arch (the old canal gate), Glories, a flagpole with dolphins. */
function pavilionMarks(g, k, Q) {
  for (const [x0, x1, zf] of [[-205.0, -148.8, -155.3], [145.7, 205.0, -153.2]]) {
    const cx = (x0 + x1) / 2;
    g.push().at(cx, 0, zf).rotY(180);
    // the arch on the river face (drawn over the wall)
    g.mat(Q.dark).ao(0.5);
    g.face(k.openingOutline({ x: 0, y: 0.5, w: 7.5, h: 11.0, head: 'round' }).map((p) => [p[0], p[1], 0.06]));
    g.ao(1);
    g.mat(Q.trim).flood(1);
    if (!g.far) g.arch({ w: 7.5, rise: 3.75, thick: 0.8, depth: 0.2, y: 0.5 + 11 - 3.75, z: 0.2, faces: 'fe' });
    if (g.near) {
      g.mat(Q.sculpt).flood(1.1);
      for (const s of [-1, 1]) {
        g.push().at(s * 4.8, 11.6, 0.12).scale(1, 1, 0.3).rotZ(s * 70);
        g.figure({ h: 3.0, female: true, robe: 'long', wings: { span: 0.45, raise: 10, sweep: 0 }, pose: 'victory', holdR: 'wreath' });
        g.pop();
      }
    }
    g.pop();
    // the flagpole on the roof with dolphins at its foot
    g.push().at(cx, CORNICE + ROOF_H - 0.1, (zf + -133.5) / 2);
    g.mat(Q.sculpt).flood(0.9);
    g.box({ w: 2.6, h: 1.0, d: 2.6 });
    if (!g.far) {
      for (let i = 0; i < 4; i++) {
        g.push().rotY(i * 90 + 45).at(0, 1.0, 1.0);
        const path = [];
        for (let t = 0; t <= 8; t++) path.push([0, 0.1 + Math.sin(t * 0.45) * 0.9, 0.5 - t * 0.12]);
        g.tube({ path, radii: path.map((_, t) => 0.24 - t * 0.022), segments: g.seg(6, 4) });
        g.pop();
      }
    }
    g.mat(Q.dark);
    g.cyl({ r: 0.12, r2: 0.07, h: 14, y: 1.0, segments: g.seg(8, 5, 4) });
    g.mat(Q.gold).flood(1.2);
    g.ball({ r: 0.22, y: 15.1, segments: 8, rings: 6 });
    g.pop();
  }
}

/* ----------------------------------------------------------------------------------------- far level */

function buildFar(g, k, Q0, P) {
  // the wings and porticos dim (wingMats), the tower below in the full light
  let Q = wingMats(Q0);
  g.mat(Q.wall);
  // the city faces with shader windows, the yard walls plain
  for (const grp of groupsOf(P)) {
    if (grp.o) {
      g.facade({
        path: grp.pts,
        y: 0,
        bay: 3.6,
        margin: 1.0,
        storeys: [{ h: WALL, mat: Q.wall, window: { w: 1.5, h: 9.0, sill: 2.0 } }],
        trimMat: Q.trim,
      });
    } else {
      for (let i = 0; i + 1 < grp.pts.length; i++) {
        const a = grp.pts[i], b = grp.pts[i + 1];
        g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], WALL, b[1]], [a[0], WALL, a[1]]);
      }
    }
  }
  // the white entablature band
  g.mat(Q.trim);
  for (const grp of groupsOf(P)) {
    if (!grp.o) continue;
    for (let i = 0; i + 1 < grp.pts.length; i++) {
      const a = grp.pts[i], b = grp.pts[i + 1];
      g.quad([a[0], WALL, a[1]], [b[0], WALL, b[1]], [b[0], CORNICE, b[1]], [a[0], CORNICE, a[1]]);
    }
  }
  roofs(g, Q);
  // porticos: the front faces of the columns, the pediment
  for (const p of P.porticos) {
    const r = p.run;
    const deg = (Math.atan2(-(r.b[1] - r.a[1]), r.b[0] - r.a[0]) * 180) / Math.PI;
    g.push().at((r.a[0] + r.b[0]) / 2, 0, (r.a[1] + r.b[1]) / 2).rotY(deg);
    g.mat(Q.wall);
    g.quad([-r.len / 2, 0, 0], [r.len / 2, 0, 0], [r.len / 2, GROUND, 0], [-r.len / 2, GROUND, 0]);
    g.mat(Q.trim);
    const w = r.len - 2.4;
    for (let i = 0; i < p.n; i++) {
      const x = -w / 2 + (w * i) / (p.n - 1);
      g.quad([x - COL_D / 2, GROUND, -0.4], [x + COL_D / 2, GROUND, -0.4], [x + COL_D / 2, WALL, -0.4], [x - COL_D / 2, WALL, -0.4]);
    }
    g.quad([-r.len / 2 + 0.5, WALL, -0.2], [r.len / 2 - 0.5, WALL, -0.2], [r.len / 2 - 0.5, CORNICE, -0.2], [-r.len / 2 + 0.5, CORNICE, -0.2]);
    const rise = Math.max(2.2, r.len * 0.12);
    g.face([[-r.len / 2 + 0.5, CORNICE, -0.2], [r.len / 2 - 0.5, CORNICE, -0.2], [0, CORNICE + rise, -0.2]]);
    g.mat(Q.roof);
    g.push().at(0, CORNICE, -p.set / 2 - 0.2);
    g.wedge({ w: r.len - 1, h: rise, d: p.set, open: 'bf' });
    g.pop();
    g.pop();
  }
  // the tower as solids: cube, attic, colonnade, clock storey, gilded dome, lantern, spire with the ship
  Q = Q0;
  const W = 30.2, D = 23.7, ZF = 11.9;
  g.mat(Q.wall);
  g.box({ w: W, h: 18, d: D, x: 0.1, z: ZF - D / 2, open: 'b' });
  g.mat(Q.dark);
  g.face(k.openingOutline({ x: 0.1, y: 0.6, w: 6, h: 11, head: 'round' }, 4).map((p) => [p[0], p[1], ZF + 0.05]));
  g.mat(Q.wall);
  g.box({ w: 18.6, h: 5, d: 16.4, y: 18, open: 'b' });
  g.mat(Q.trim).flood(1.5);
  g.box({ w: 15, h: 11.6, d: 15, y: 23, open: 'b' });
  g.mat(Q.wall).flood(1.6);
  g.box({ w: 9, h: 8.4, d: 9, y: 34.6, open: 'b' });
  g.mat(Q.gold).flood(2.2);
  g.lathe({ profile: [[4.4, 43], [3.8, 45.2], [2.4, 46.6], [1.5, 47]], segments: 8 });
  g.mat(Q.trim);
  g.cyl({ r: 1.7, h: 2.3, y: 47, sides: 8, caps: false });
  g.mat(Q.spire);
  g.lathe({ profile: [[1.45, 49.3], [0.12, 68.8], [0.38, 69.5], [0.05, 70.1]], sides: 8 });
  g.box({ w: 1.9, h: 1.4, d: 0.1, y: 70.4 });
  return g;
}

/* --------------------------------------------------------------------------------------------- build */

export function build(k, env) {
  const g = k.geo(env);
  const Q = materials(k);
  const P = plan(env);
  if (g.far) return buildFar(g, k, Q, P);
  const Qw = wingMats(Q);
  wings(g, k, Qw, P);
  roofs(g, Q);
  porticos(g, k, Qw, P);
  tower(g, k, Q);
  pavilionMarks(g, k, Q);
  return g;
}

/**
 * The walls of the outline (with the arch of the tower open), walkable roofs, the podiums and columns of the
 * porticos, the nymph pedestals.
 */
export function collision(c, env) {
  const P = plan(env);
  const w = P.wall;
  // the tower passage: the two walls of the cube (the outline runs across the arch) stay open under the arch
  const top = CORNICE + ROOF_H;
  const AX = 3.0, AY = 11.6; // half the arch and its crown (tower(): AW 6, AH 11 over the 0.6 plinth)
  for (let i = 0; i < w.length; i++) {
    const a = w[i], b = w[(i + 1) % w.length];
    const crosses = Math.abs(a[1]) > 9 && Math.abs(b[1]) > 9 && Math.sign(a[0] - AX) !== Math.sign(b[0] - AX) && Math.sign(a[0] + AX) !== Math.sign(b[0] + AX) && Math.abs(b[0] - a[0]) > 20;
    if (!crosses) {
      c.wall(a, b, 0, top);
      continue;
    }
    const at = (x) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
    const s = Math.sign(b[0] - a[0]);
    const p = at(-s * AX), q = at(s * AX);
    c.wall(a, p, 0, top);
    c.wall(p, q, AY, top);
    c.wall(q, b, 0, top);
  }
  c.floor(w, top);
  // the side walls of the passage through the cube
  c.wall([-AX, 11.9], [-AX, -12.0], 0, AY);
  c.wall([AX, -12.0], [AX, 11.9], 0, AY);
  for (const p of P.porticos) {
    const r = p.run;
    const deg = (Math.atan2(-(r.b[1] - r.a[1]), r.b[0] - r.a[0]) * 180) / Math.PI;
    c.box({ x: r.mid[0] - (r.nx * p.set) / 2, z: r.mid[1] - (r.nz * p.set) / 2, w: r.len, d: p.set, deg, y0: 0, y1: GROUND + 0.4, top: true });
  }
  for (const x of [-8.9, 9.3]) c.box({ x, z: 14.1, w: 3.6, d: 3.6, y0: 0, y1: 4.3 });
  c.box({ x: 0.1, z: 0, w: 18.6, d: 16.4, y0: 18, y1: 23 });
  c.box({ x: 0.1, z: 0, w: 10, d: 10, y0: 23, y1: 47 });
}
