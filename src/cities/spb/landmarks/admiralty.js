/**
 * Адмиралтейство (1806–1823, Andreyan Zakharov). Dossier: docs/style/landmarks.md §3.5; night: life.md §10.2.
 *
 * Local frame: origin = the axis of the tower on the ground of the Alexander Garden; +z = the main front (142.5°,
 * the garden and the end of Nevsky), +x = towards Palace Square (52.5°), −z = the Neva.
 *
 * The walls follow the real OSM outline of relation 2612859 (105 vertices: the outer range 407 m long, the side
 * ranges, the two pavilions on the Neva and the inner ranges round the old canal yard). Every portico stands on
 * a risalit of that outline: the columns rise from the rusticated ground storey through the two upper storeys,
 * the wall behind them is set back. Heights read off a photograph of the whole front (dossier, "The tower, from the
 * ground up"): ground storey to 5 m, wall to 14 m, entablature to 16.3 m. The tower (total 72 m sourced): cube with the
 * arch 0–16.8, attic with the relief and the heroes 16.8–20.7, block and Ionic colonnade of 28 columns 20.7–31.7,
 * parapet with the statues to 35.2, drum to 36.8, gilded dome with the clocks to 40.3, lantern to 44.7, spire with
 * crown, ball and ship to 72. The part from the attic up is `admiralty/crown.js`, the measures `admiralty/tower.js`.
 */
import { portico, rng } from '../../../world/landmark/ext/isaac-admiralty/index.js';
import { ATTIC, CUBE, HEROES, RING } from './admiralty/tower.js';
import { colonnade, crown } from './admiralty/crown.js';
import { FOOT, GATE, gateFrieze, gateLeaves, gateVault, gateWall } from './admiralty/gate.js';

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
const WALL = 14.0; // top of the wall
const ENT = 2.3; // entablature of the wings and of the porticos (Doric, 0.25 of the column)
const CORNICE = WALL + ENT; // 16.3, a little under the cornice of the tower's cube
const ROOF_H = 2.3;
const COL_H = WALL - GROUND; // 9 m, two storeys
const COL_D = 1.15;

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
    roof: M.roof('#8A4A3B'), // sheet iron painted red-brown, all of the Admiralty (photographs from the air)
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
      { h: 4.9, mat: Q.wall, window: { w: 1.5, h: 2.6, sill: 0.9, bars: [2, 3], surround: false, reveal: 0.15, lit: 0.35 } },
      { h: 4.1, mat: Q.wall, window: { w: 1.4, h: 1.9, sill: 0.8, bars: [2, 2], surround: false, reveal: 0.15, lit: 0.3 } },
    ];
  }
  return [
    { h: GROUND - 0.5, mat: Q.rustic, window: { w: 1.5, h: 2.6, sill: 0.9, head: 'round', keystone: true, bars: [2, 3], reveal: 0.3, lit: 0.3 }, belt: { h: 0.35, proj: 0.14 } },
    { h: 4.9, mat: Q.wall, window: { w: 1.6, h: 2.8, sill: 0.9, bars: [2, 3], surround: { type: 'band', w: 0.2 }, pediment: { type: 'cornice', h: 0.3, proj: 0.18 }, lit: 0.35 } },
    { h: 4.1, mat: Q.wall, window: { w: 1.5, h: 2.0, sill: 0.75, bars: [2, 2], surround: { type: 'band', w: 0.18 }, lit: 0.3 } },
  ];
}

/** The wings along the outline: facades, the entablature with its white frieze, the roof. */
function groupsOf(P) {
  const { wall, n, outer } = P;
  const groups = [];
  let cur = null;
  // the cube of the tower has walls of its own (tower()): the outline runs across its arch, a wing drawn there would wall up the gate
  const inCube = (p) => Math.abs(p[0]) < CUBE.w / 2 + 0.3 && p[1] < CUBE.front + 0.3 && p[1] > -CUBE.back - 0.4;
  for (let i = 0; i < n; i++) {
    const o = outer[i];
    if (inCube(wall[i]) && inCube(wall[(i + 1) % n])) {
      cur = null;
      continue;
    }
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
      colMat: Q.trim, capMat: Q.trim, baseMat: Q.trim, pilasters: true, segments: g.mid ? 6 : undefined,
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

function tower(g, k, Q) {
  // the cube 0–16.8 m: 30 x 23.7 m, front on the outline line, the arch through it
  const { w: W, d: D, front: ZF, cx } = CUBE, ZB = ZF - D, zm = (ZF + ZB) / 2;
  const H1 = GATE.frieze; // the wall; the Doric frieze and the cornice go on to the top of the cube
  const AW = GATE.pass * 2, AS = GATE.spring; // the passage (admiralty/gate.js): width, springing
  g.push().at(cx, 0, 0);
  // granite plinth, open at the passage
  g.mat(Q.plinth).flood(0.75);
  for (const s of [-1, 1]) g.box({ w: (W + 0.3 - AW) / 2, h: FOOT, d: D + 0.3, x: s * (W + 0.3 + AW) / 4, z: zm, open: 'b' });
  // front and back walls: the arch in its niche, the string course, the white joints (admiralty/gate.js)
  for (const [z, rot] of [[ZF, 0], [ZB, 180]]) {
    g.push().at(0, 0, z).rotY(rot);
    gateWall(g, k, Q, { w: W, h: H1 });
    g.pop();
  }
  // the sides: small windows in three rows where they stand out of the wings
  g.mat(Q.wall).flood(0.75);
  const small = (w, h, sill) => ({ w, h, sill, bars: [2, 2], reveal: 0.25, lit: 0.3, surround: false });
  for (const s of [-1, 1]) {
    g.push().at(s * W / 2, 0, zm).rotY(s * 90);
    g.facade({ path: [[-D / 2, 0], [D / 2, 0]], y: FOOT, bay: 3.9, margin: 0.4, storeys: [{ h: AS - FOOT, mat: Q.rustic, window: small(1.1, 1.7, 1.2), belt: { h: 0.4, proj: 0.16 } }, { h: 5.0, mat: Q.wall, window: small(1.2, 2.2, 0.9) }, { h: H1 - AS - 5.0, mat: Q.wall, window: small(1.2, 1.6, 1.2) }], trimMat: Q.trim });
    g.pop();
  }
  // the vault of the passage in its octagonal coffers, the iron gates opened against its walls
  if (!g.far) {
    gateVault(g, k, { z0: ZF - GATE.deep, z1: ZB + GATE.deep });
    g.mat(Q.wall).flood(0.75).ao(0.7);
    for (const s of [-1, 1]) {
      g.push().at(s * AW / 2, 0, zm).rotY(-s * 90);
      g.quad([-D / 2 + GATE.deep, FOOT, 0], [D / 2 - GATE.deep, FOOT, 0], [D / 2 - GATE.deep, AS, 0], [-D / 2 + GATE.deep, AS, 0]);
      g.pop();
    }
    g.ao(1);
    gateLeaves(g, k, { z: ZF - GATE.deep - 2.2 });
  }
  // frieze and cornice of the cube
  gateFrieze(g, k, Q, { path: k.rectPath(W, D, 0, zm), y: H1, h: CUBE.top - H1, front: { w: W, x: 0, faces: [{ z: ZF, rot: 0 }, { z: ZB, rot: 180 }] } });

  // the attic, almost as wide as the cube: the frame of the great relief before and behind, small windows at the sides, a cornice of its own, a yellow course on it
  const A = ATTIC, foot = CUBE.top - 0.12;
  g.mat(Q.wall).flood(0.75);
  for (const rot of [0, 180]) { g.push().at(0, 0, zm).rotY(rot); g.quad([-A.w / 2, foot, A.d / 2], [A.w / 2, foot, A.d / 2], [A.w / 2, A.cornice, A.d / 2], [-A.w / 2, A.cornice, A.d / 2]); g.pop(); }
  for (const s of [-1, 1]) {
    g.push().at(s * A.w / 2, 0, zm).rotY(s * 90);
    g.facade({ path: [[-A.d / 2, 0], [A.d / 2, 0]], y: foot, bay: 3.8, margin: 0.8, storeys: [{ h: A.cornice - foot, mat: Q.wall, window: small(1.15, 1.5, 0.95) }], trimMat: Q.trim });
    g.pop();
  }
  const ring = k.rectPath(A.w, A.d, 0, zm), rust = k.mat(k.KIND.roof, '#6E3A2C', { flood: 0.3 });
  g.mat(Q.trim).flood(1);
  g.sweep({ path: ring, closed: true, y: A.cornice - 0.12, profile: g.near ? [[0, 0], [0.05, 0.02], [0.05, 0.1], [0.14, 0.18], [0.42, 0.24], [0.42, 0.38], [0.5, 0.46], [0.5, 0.52]] : [[0, 0], [0.12, 0.16], [0.46, 0.26], [0.5, 0.52]] });
  g.mat(rust);
  g.sweep({ path: ring, closed: true, y: A.cornice + 0.4, profile: [[0.5, 0], [0.5, 0.06], [0.06, 0.12]] });
  g.mat(Q.wall).flood(0.75);
  g.sweep({ path: ring, closed: true, y: A.cornice + 0.5, profile: [[0.06, 0], [0.06, A.top - A.cornice - 0.58]] });
  g.mat(rust);
  g.sweep({ path: ring, closed: true, y: A.top - 0.09, profile: [[0.06, 0], [0.2, 0.02], [0.2, 0.08], [0.02, 0.1]] });
  g.mat(Q.roof).flood(0);
  g.box({ w: A.w, h: 0.05, d: A.d, y: A.top - 0.05, z: zm, open: 'b' });
  if (!g.far) {
    // the white frame of the relief (the relief itself and the heroes: admiralty-sculpture.js), the slabs of lead the heroes sit on
    g.mat(Q.trim).flood(1);
    const { x: PX, y: PY, h: PH } = A.panel, e = 0.16;
    for (const rot of [0, 180]) {
      g.push().at(0, 0, zm).rotY(rot).at(0, 0, A.d / 2);
      for (const y of [PY - e, PY + PH]) g.box({ w: PX * 2 + e * 2, h: e, d: 0.16, y, z: 0.08, open: 'k' });
      for (const s of [-1, 1]) g.box({ w: e, h: PH, d: 0.16, x: s * (PX + e / 2), y: PY, z: 0.08, open: 'ktb' });
      g.quad([-PX, PY, 0.03], [PX, PY, 0.03], [PX, PY + PH, 0.03], [-PX, PY + PH, 0.03]);
      g.pop();
    }
    g.mat(k.mat(k.KIND.roof, '#565A5E', { flood: 0.4 }));
    for (const [x, y, z, turn] of HEROES) { g.push().at(x, A.top - 0.02, z).rotY(Math.round(turn / 90) * 90); g.box({ w: 2.6, h: y - A.top + 0.02, d: 2.7, open: 'b' }); g.pop(); }
  }

  // the colonnade with its parapet, then the drum, the dome with the clocks, the lantern and the spire (admiralty/crown.js)
  const roof = colonnade(g, k, Q, A.top - 0.03, RING.places, RING.y);
  crown(g, k, Q, roof);
  g.pop();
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
  // the tower as solids: the cube, the attic with its pale relief, the colonnade; the top is the same as near, in few faces
  Q = Q0;
  const { w: W, d: D, front: ZF, cx } = CUBE, zm = ZF - D / 2, A = ATTIC;
  g.push().at(cx, 0, 0);
  g.mat(Q.wall).flood(0.75);
  g.box({ w: W, h: GATE.frieze, d: D, z: zm, open: 'tb' });
  g.mat(Q.dark);
  g.face(k.openingOutline({ x: 0, y: 0, w: GATE.pass * 2, h: GATE.spring + GATE.pass, head: 'round' }, 4).map((p) => [p[0], p[1], ZF + 0.05]));
  g.mat(Q.trim).flood(0.8);
  g.box({ w: W + 0.4, h: 1.2, d: D + 0.4, y: GATE.frieze, z: zm, open: 'tb' });
  g.box({ w: W + 1.9, h: CUBE.top - GATE.frieze - 1.2, d: D + 1.9, y: GATE.frieze + 1.2, z: zm });
  g.mat(Q.wall).flood(0.75);
  g.box({ w: A.w, h: A.top - CUBE.top, d: A.d, y: CUBE.top, z: zm, open: 'b' });
  g.mat(Q.trim).flood(0.8);
  g.quad([-A.panel.x, A.panel.y, A.z + 0.04], [A.panel.x, A.panel.y, A.z + 0.04], [A.panel.x, A.panel.y + A.panel.h, A.z + 0.04], [-A.panel.x, A.panel.y + A.panel.h, A.z + 0.04]);
  g.box({ w: A.w + 0.9, h: 0.4, d: A.d + 0.9, y: A.cornice, z: zm });
  crown(g, k, Q, colonnade(g, k, Q, A.top, RING.places, RING.y));
  g.pop();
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
 * porticos. (The pedestals of the nymphs: admiralty-nymphs.js.)
 */
export function collision(c, env) {
  const P = plan(env);
  const w = P.wall;
  // the tower passage: the two walls of the cube (the outline runs across the arch) stay open under the arch
  const top = CORNICE + ROOF_H;
  const AX = GATE.pass, AY = GATE.spring + GATE.pass; // half the passage and its crown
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
  c.box({ x: CUBE.cx, z: 0, w: ATTIC.w, d: ATTIC.d, y0: CUBE.top, y1: ATTIC.top });
  c.box({ x: CUBE.cx, z: 0, w: 14.8, d: 14.8, y0: ATTIC.top, y1: 23.9 });
  c.box({ x: CUBE.cx, z: 0, w: 10, d: 10, y0: 23.9, y1: 40.3 });
}
