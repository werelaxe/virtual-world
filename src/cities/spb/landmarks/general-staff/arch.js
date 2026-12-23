/**
 * The triumphal arch of the General Staff (docs/style/landmarks.md §3.3), in the frame of `general-staff.js`
 * (+z towards the Winter Palace, the arch axis at x ≈ 1.5).
 *
 * The first arch on the square: a frontispiece 28 m wide and 28 m high with a round opening 17 m wide and
 * 19 m to the crown; the piers are smooth masses on granite (brown on the left, grey on the right) with a great trophy
 * of arms on a pedestal of red granite and copper before each, a Greek key across their tops; over them two white Corinthian columns with a warrior on a pedestal between them and a hanging trophy under
 * the capitals; flying Glories in the spandrels; a full entablature, an attic with a copper frieze of eleven wreaths
 * between fluted uprights, a stepped parapet and on it the chariot of Glory. The soffit of the vault has three rows of
 * ochre coffers with copper rosettes between two bands of arms. In the passage a trophy stands in a niche on each side.
 *
 * The sculpture (hammered copper with a dark green-brown patina, `STAFF_COPPER`) is baked and stands in models of its own:
 * `general-staff-chariot.js` and `general-staff-arms.js`; here are the pedestals, to the numbers of `chariots/layout.js`.
 *
 * The second arch, 30 m behind it on Bolshaya Morskaya, is the bridge `102048766` between the wings, turned with
 * the street: over the court two bands of arms with a row of coffers between them, over the street one, between the two faces
 * a plain ochre vault that bends with the street; a black street clock on its console by the street face. Both arches carry
 * the same white entablature over the court, with shields on crossed spears in the ochre frieze.
 */
import { entProfile, notchedPanel, DEG } from '../../../../world/landmark/ext/palace-square/classic.js';
import { PIER, PASSAGE_NICHE, STAFF, STAFF_BASE, TROPHY_PED, WARRIOR_PED } from '../chariots/layout.js';
import { greekKey } from '../chariots/ornament.js';

/**
 * Plan and levels of the first arch, metres in the model frame. Height and span are sourced [S:W]; the levels between are measured
 * on a photograph taken square to the front from 95 m (columns 10.4 m high give its scale) [E, ±0.2 m].
 */
export const ARCH = {
  cx: 1.5, // axis of the opening (the Alexander Column is at x 2.8, 136 m ahead)
  x0: -11.35, // the frontispiece: 25.7 m, 28 m over the cornice
  x1: 14.35,
  zf: 6.7, // front wall plane (the wings reach the arch at z ≈ 6)
  zb: -4.25, // back wall plane, on the court between the two arches
  span: 17,
  crown: 18.95, // half a metre of wall is left between the archivolt and the architrave
  ped: 10.05, // top of the pedestals = foot of the columns
  colH: 10.4,
  colD: 0.92,
  colZ: 0.95, // columns stand forward of the wall
  ent: 20.45, // entablature 20.45–23.5, straight across over the columns
  entH: 3.05,
  attic: STAFF.attic, // top of its cornice; the stepped pedestal of the chariot goes on to 29
  wingL: -9.07, // the wing ends beside the passage
  wingR: 12.0,
};

/** The granite base of the piers and the white course on it. */
const GRANITE = 2.85, COURSE = 0.52;

/** The piers of the second arch stand this far out of the wings into the street. */
const JAMB = 1.2;
/** Architrave, frieze and cornice as parts of the entablature over the columns. */
const PARTS = [0.21, 0.27, 0.52];

/** Levels of the wings the second arch continues. */
const CORNICE = { ent: 18.5, entH: 2.5, cor: 21.0, par: 22.0 };

/**
 * Draw both arches into `g`.
 * @param {*} k kit
 * @param {*} g geo
 * @param {Object} mat `{ wall, rustic, trim, plinth, copper, roof, coffers }`
 * @param {{ring: number[][]}|null} second outline of the second arch (`102048766`), kit order
 */
export function buildArch(k, g, mat, second) {
  firstArch(k, g, mat);
  if (second) secondArch(k, g, mat, second.ring);
}

/* ------------------------------------------------------------------------------------------ first arch */

function firstArch(k, g, mat) {
  const A = ARCH;
  const spring = A.crown - A.span / 2;
  const L = A.cx - A.span / 2, R = A.cx + A.span / 2;
  const piers = [A.cx - PIER.x, A.cx + PIER.x];
  const colOff = PIER.col;
  const attic0 = A.ent + A.entH;

  if (g.far) {
    // the frontispiece as a block with the opening, the attic and the chariot's mass
    g.push().mat(mat.wall);
    g.push().at(0, 0, A.zf);
    notchedPanel(k, g, A.x0, A.x1, 0, A.attic, [{ x: A.cx, w: A.span, top: A.crown }]);
    g.pop();
    k.box(g, { w: A.x1 - A.x0, h: A.attic - A.ent, d: A.zf - A.zb, x: (A.x0 + A.x1) / 2, y: A.ent, z: (A.zf + A.zb) / 2, open: 'b' });
    g.mat(mat.trim);
    k.box(g, { w: A.x1 - A.x0 + 0.6, h: A.entH, d: 1.9, x: (A.x0 + A.x1) / 2, y: A.ent, z: A.zf + 0.95, open: 'k' });
    for (const pc of piers) for (const s of [-1, 1]) k.box(g, { w: A.colD, h: A.colH, d: A.colD, x: pc + s * colOff, y: A.ped, z: A.zf + A.colZ, open: 'b' });
    g.mat(mat.wall);
    for (const pc of piers) k.box(g, { w: PIER.w, h: A.ped, d: PIER.front, x: pc, z: A.zf + PIER.front / 2, open: 'kb' });
    chariotBase(k, g, mat);
    g.pop();
    return;
  }

  /* --- the front, on the wall plane z = zf */
  g.push().at(0, 0, A.zf);
  g.push().mat(mat.plinth);
  g.quad([A.x0, 0, 0], [L, 0, 0], [L, 0.8, 0], [A.x0, 0.8, 0]);
  g.quad([R, 0, 0], [A.x1, 0, 0], [A.x1, 0.8, 0], [R, 0.8, 0]);
  g.mat(mat.rustic);
  g.quad([A.x0, 0.8, 0], [L, 0.8, 0], [L, A.ped, 0], [A.x0, A.ped, 0]);
  g.quad([R, 0.8, 0], [A.x1, 0.8, 0], [A.x1, A.ped, 0], [R, A.ped, 0]);
  // the upper wall: the opening rises through it
  g.mat(mat.wall);
  notchedPanel(k, g, A.x0, A.x1, A.ped, A.ent + 0.2, [{ x: A.cx, w: A.span, top: A.crown }]);

  /* the piers: one smooth mass under each pair of columns on a granite base (brown on the left, grey on the right), a white
     course over the base and a white socle with a Greek key across the top */
  const pedD = PIER.front, pw = PIER.w, gran = [k.mat(k.KIND.stone, '#735449', { pattern: k.PATTERN.ashlar, param: 105 }), k.mat(k.KIND.stone, '#8A8782', { pattern: k.PATTERN.ashlar, param: 80 })];
  piers.forEach((pc, side) => {
    const G = GRANITE, B0 = A.ped - 1.5;
    g.mat(mat.wall);
    k.box(g, { w: pw, h: B0 - G, d: pedD, x: pc, y: G, z: pedD / 2, open: 'kbt' });
    g.push().mat(gran[side]);
    k.box(g, { w: pw + 0.12, h: G, d: pedD + 0.06, x: pc, y: 0, z: (pedD + 0.06) / 2, open: 'kb' });
    g.mat(mat.trim);
    k.box(g, { w: pw + 0.08, h: COURSE, d: pedD + 0.04, x: pc, y: G, z: (pedD + 0.04) / 2, open: 'kb' });
    const ring = [[pc - pw / 2, 0], [pc - pw / 2, pedD], [pc + pw / 2, pedD], [pc + pw / 2, 0]];
    k.sweep(g, { path: ring, y: B0, caps: true, profile: g.near ? [[0, 0], [0.1, 0.03], [0.1, 0.13], [0.03, 0.16], [0.03, 1.0], [0.1, 1.04], [0.14, 1.16], [0.24, 1.24], [0.24, 1.44], [0.2, 1.5], [0, 1.5]] : [[0, 0], [0.05, 0], [0.05, 1.02], [0.24, 1.24], [0.24, 1.5], [0, 1.5]] });
    g.face([[pc - pw / 2, A.ped - 0.01, pedD + 0.2], [pc + pw / 2, A.ped - 0.01, pedD + 0.2], [pc + pw / 2, A.ped - 0.01, 0], [pc - pw / 2, A.ped - 0.01, 0]]);
    if (g.near) {
      g.push().at(pc, B0 + 0.24, pedD + 0.03);
      greekKey(g, pw - 0.1, 0.68, 5);
      g.pop();
      for (const s of [-1, 1]) { g.push().at(pc + (s * pw) / 2, B0 + 0.24, pedD / 2).rotY(s * 90).at(0, 0, 0.03); greekKey(g, pedD - 0.1, 0.68, 2); g.pop(); }
    }
    g.pop();
    /* the pedestal of the trophy: a block of red granite, two steps of copper with a hollow between them */
    const T = TROPHY_PED, y1 = G + 0.02, y2 = y1 + 0.62, z0 = pedD - 0.04;
    g.push().mat(k.mat(k.KIND.stone, '#6B4438'));
    k.box(g, { w: T.w + 0.6, h: y1, d: T.d + 0.34, x: pc, y: 0, z: z0 + (T.d + 0.34) / 2, open: 'kb' });
    g.mat(mat.copper);
    k.box(g, { w: T.w + 0.42, h: y2 - y1, d: T.d + 0.24, x: pc, y: y1, z: z0 + (T.d + 0.24) / 2, open: 'kb' });
    if (g.near) k.sweep(g, { path: [[pc - T.w / 2, z0], [pc - T.w / 2, z0 + T.d], [pc + T.w / 2, z0 + T.d], [pc + T.w / 2, z0]], y: y2, profile: [[0.21, 0], [0.12, 0.03], [0.05, 0.09], [0.01, 0.2], [0, 0.2]] });
    k.box(g, { w: T.w, h: T.h - y2, d: T.d, x: pc, y: y2, z: z0 + T.d / 2, open: 'kb' });
    if (g.near) {
      // a rod with two snakes coiled round it and a lion's mask in the middle; the ends of a rod at the upper corners
      g.push().at(pc, y2 + (T.h - y2) * 0.52, z0 + T.d + 0.04);
      k.capsule(g, [-0.86, 0, 0.02], [0.86, 0, 0.02], 0.045, 0.045, { segments: 6 });
      for (const s of [-1, 1]) {
        k.torus(g.push().at(s * 0.56, 0, 0.03).rotX(90), { R: 0.17, r: 0.045, segments: 12, tube: 5 });
        g.pop();
        k.tube(g, { path: [[s * 0.2, 0.05, 0.05], [s * 0.36, -0.1, 0.08], [s * 0.5, 0.12, 0.09], [s * 0.62, -0.12, 0.08], [s * 0.74, 0.08, 0.05], [s * 0.82, 0.02, 0.05]], radii: [0.03, 0.05, 0.055, 0.05, 0.04, 0.015], segments: 5 });
        k.ball(g, { r: 0.06, x: s * 0.88, z: 0.02, segments: 6, rings: 4 });
        k.capsule(g, [s * (T.w / 2 - 0.1), (T.h - y2) * 0.42, -0.3], [s * (T.w / 2 + 0.16), (T.h - y2) * 0.42, -0.3], 0.05, 0.05, { segments: 6 });
        k.ball(g, { r: 0.1, x: s * (T.w / 2 + 0.18), y: (T.h - y2) * 0.42, z: -0.3, segments: 7, rings: 5 });
      }
      k.lathe(g.push().at(0, 0, 0.02).rotX(90), { profile: [[0.24, 0], [0.22, 0.07], [0.13, 0.1]], segments: 24, lobes: 12, lobeDepth: 0.08 });
      g.pop();
      k.ball(g, { rx: 0.13, ry: 0.15, rz: 0.12, z: 0.1, segments: 8, rings: 6 });
      k.ball(g, { rx: 0.075, ry: 0.06, rz: 0.08, y: -0.05, z: 0.19, segments: 7, rings: 5 });
      g.pop();
    }
    g.pop();
  });
  /* the pedestals of the warriors between the columns */
  g.push().mat(mat.copper);
  for (const pc of piers) {
    const W = WARRIOR_PED, wz = 0.8;
    k.box(g, { w: W.w, h: W.h - 0.14, d: W.d, x: pc, y: A.ped, z: wz, open: 'b' });
    k.box(g, { w: W.w + 0.22, h: 0.14, d: W.d + 0.2, x: pc, y: A.ped + W.h - 0.14, z: wz, open: '' });
    k.box(g, { w: W.w + 0.16, h: 0.14, d: W.d + 0.14, x: pc, y: A.ped, z: wz, open: 'b' });
  }
  g.pop();

  /* the columns, white Corinthian on the pedestals */
  g.push().mat(mat.trim);
  const colPart = g.part((p) => {
    p.column({ order: 'corinthian', h: A.colH, d: A.colD, z: A.colZ, fluted: false, ...(g.near ? {} : { segments: 6, base: false }) });
    // the bases are of brown granite under the paint
    if (g.near) p.push().at(0, 0, A.colZ).mat(k.mat(k.KIND.stone, '#7A5549')).lathe({ profile: [[0.7, 0], [0.7, 0.16], [0.68, 0.2], [0.69, 0.27], [0.62, 0.33], [0.63, 0.4], [0.56, 0.46]].map(([r, y]) => [r * A.colD, y * A.colD]), segments: 14 }).pop();
  });
  for (const pc of piers) for (const s of [-1, 1]) g.put(colPart, pc + s * colOff, A.ped, 0);
  // archivolt round the opening, imposts, keystone
  const arc = k.archPoints(A.span, A.span / 2, g.seg(30, 10)).map((p) => [A.cx + p[0], spring + p[1]]);
  k.sweepV(g, { path: arc, profile: g.near ? [[-0.05, -0.09], [0.28, -0.09], [0.28, 0.6], [0.2, 0.64], [0.2, 0.8], [0, 0.8]] : [[0, 0], [0.28, 0], [0.28, 0.6], [0.2, 0.64], [0.2, 0.8], [0, 0.8]], z: 0, caps: true });
  for (const x of [L, R]) k.box(g, { w: 1.4, h: 0.55, d: 0.4, x: x + (x < A.cx ? -0.55 : 0.55), y: spring - 0.55, z: 0.2, open: 'k' });
  k.box(g, { w: 0.8, h: A.ent - A.crown + 0.1, d: 0.6, x: A.cx, y: A.crown - 0.1, z: 0.3, open: 'kt' });
  g.pop();

  /* the entablature lies straight across on the columns, a metre before the wall: architrave, a frieze of arms, dentils, cornice */
  g.push().mat(mat.trim);
  const over = A.colZ + 0.5, across = [[A.x0, -1.2], [A.x0, over], [A.x1, over], [A.x1, -1.2]];
  if (g.near) {
    g.entablature({ path: across, y: A.ent, h: A.entH, proj: 0.95, parts: PARTS, order: 'corinthian', dentils: 'flat', modillions: true, mat: mat.trim });
  } else k.sweep(g, { path: across, profile: entProfile(A.entH, 0.95, g.mid), y: A.ent, caps: true, crease: 40 });
  g.quad([A.x0, A.ent, 0], [A.x1, A.ent, 0], [A.x1, A.ent, over], [A.x0, A.ent, over]);
  g.pop();
  g.pop(); // materials of the front
  g.pop(); // front frame

  /* --- the passage: pier faces, vault */
  g.push();
  for (const s of [-1, 1]) {
    // a wall of the passage in its own frame (x along it, z into the passage) with the niche of its trophy
    const N = PASSAGE_NICHE, half = (A.zf - A.zb) / 2;
    g.push().at(s < 0 ? L : R, 0, (A.zf + A.zb) / 2).rotY(-s * 90);
    pierFace(k, g, mat, -half, half, { side: s < 0 ? 0 : 1, turns: 7, top: spring, niche: N });
    if (g.near) {
      g.mat(mat.wall);
      g.quad([-N.w / 2, N.y, -N.d], [N.w / 2, N.y, -N.d], [N.w / 2, N.y + N.h, -N.d], [-N.w / 2, N.y + N.h, -N.d]);
      g.mat(mat.trim);
      g.extrude({ pts: [[-0.24, N.y + N.h - 0.35], [0.24, N.y + N.h - 0.35], [0.34, N.y + N.h + 0.75], [-0.34, N.y + N.h + 0.75]], z0: -0.3, z1: 0.06 });
      // the copper pedestal of the trophy in two steps
      g.mat(mat.copper);
      k.box(g, { w: N.w - 0.2, h: 0.46, d: N.d - 0.05, y: N.y, z: -N.d / 2, open: 'kb' });
      k.box(g, { w: N.w - 0.42, h: 0.64, d: N.d - 0.15, y: N.y + 0.46, z: -N.d / 2 - 0.05, open: 'kb' });
    }
    g.pop();
  }
  g.mat(mat.coffers);
  k.vault(g, { w: A.span, rise: A.span / 2, z0: A.zf, z1: A.zb, x: A.cx, y: spring, segments: g.near ? 30 : 12 });
  soffitBands(k, g, mat, spring);
  g.pop();

  /* --- the back, on the court between the arches (z = zb, facing −z): plain, between the wing ends */
  g.push().at(0, 0, A.zb).rotY(180);
  const bx0 = -A.wingR, bx1 = -A.wingL, bc = -A.cx; // mirrored x
  g.push();
  for (const [x0, x1, side] of [[bx0, bc - A.span / 2, 1], [bc + A.span / 2, bx1, 0]]) pierFace(k, g, mat, x0, x1, { side, turns: 2, top: 0 });
  g.mat(mat.wall);
  notchedPanel(k, g, bx0, bx1, A.ped, A.ent + 0.3, [{ x: bc, w: A.span, top: A.crown }]);
  g.mat(mat.trim);
  const arcB = [[bc - A.span / 2, spring]];
  for (const p of k.archPoints(A.span, A.span / 2, g.seg(30, 10))) arcB.push([bc + p[0], spring + p[1]]);
  arcB.push([bc + A.span / 2, spring]);
  arcB[0][1] = arcB[arcB.length - 1][1] = A.ped;
  k.sweepV(g, { path: arcB, profile: g.near ? [[-0.05, -0.09], [0.12, -0.09], [0.12, 0.3], [0.16, 0.34], [0.16, 0.66], [0.24, 0.74], [0.24, 0.92], [0, 0.96]] : [[0, 0], [0.2, 0], [0.2, 0.9], [0, 0.9]], z: 0, caps: true });
  k.box(g, { w: 1.1, h: 1.4, d: 0.4, x: bc, y: A.crown - 0.4, z: 0.2, open: 'k' });
  courtEntablature(k, g, mat, bx0, bx1, bc, { arch: A.ent - 0.08, frieze: A.ent + 0.7, cor: A.ent + 1.56, top: attic0 });
  g.pop();
  g.pop();

  /* --- the attic: a block over the whole arch, trophies in relief, the cornice; the chariot on top */
  g.push().mat(mat.wall);
  // closed below too: the shadow map takes the faces turned from the sun, and through an open bottom the sun fell on the vault
  k.box(g, { w: A.x1 - A.x0, h: A.attic - A.ent, d: A.zf - A.zb, x: (A.x0 + A.x1) / 2, y: A.ent, z: (A.zf + A.zb) / 2 });
  g.mat(mat.trim);
  const ring = [[A.x0, A.zf], [A.x1, A.zf], [A.x1, A.zb], [A.x0, A.zb]];
  k.sweep(g, { path: ring, closed: true, y: A.attic - 0.8, profile: [[0, 0], [0.12, 0.08], [0.12, 0.3], [0.5, 0.62], [0.5, 0.8], [0, 0.8]] });
  k.sweep(g, { path: ring, closed: true, y: attic0, profile: [[0, 0], [0.18, 0], [0.18, 0.3], [0, 0.35]] });
  g.pop();
  wreathFrieze(k, g, mat);
  // the stepped parapet that carries the chariot: a low step nearly as wide as the attic, the block on it
  chariotBase(k, g, mat);
}

/** What carries the chariot: a low step as wide as the attic, on it the block with the shallow pitch of its sheet-iron top. */
function chariotBase(k, g, mat) {
  const B = STAFF_BASE, z = B.front - B.d / 2, w = B.top.w / 2, y = B.low.h, h = y + B.top.h, r = B.rise;
  g.push().mat(mat.wall).at(ARCH.cx, ARCH.attic, z);
  // the step stays behind the edge of the cornice under it (0.5 m out of the wall): over it one would see under the group
  const low = { d: B.d + 0.8, z: -0.25 };
  k.box(g, { w: B.low.w, h: B.low.h, ...low, open: g.far ? 'b' : 'bt' });
  const front = [[-w, y], [w, y], [w, h], [0, h + r], [-w, h]];
  for (const s of [1, -1]) g.face((s > 0 ? front : front.slice().reverse()).map(([a, b]) => [a, b, (s * B.d) / 2]));
  for (const s of [1, -1]) g.quad([s * w, y, (s * B.d) / 2], [s * w, y, (-s * B.d) / 2], [s * w, h, (-s * B.d) / 2], [s * w, h, (s * B.d) / 2]);
  g.mat(mat.roof);
  const e = g.far ? 0 : 0.1, d = B.d / 2 + e, drop = (r / w) * e;
  for (const s of [1, -1]) {
    const a = [s * (w + e), h - drop + 0.03], b = [0, h + r + 0.03], q = [[a[0], a[1], d], [a[0], a[1], -d], [b[0], b[1], -d], [b[0], b[1], d]];
    g.face(s > 0 ? q : q.slice().reverse());
    if (g.near) { g.face(s > 0 ? [[b[0], b[1] - 0.07, d], [a[0], a[1] - 0.07, d], [a[0], a[1], d], [b[0], b[1], d]] : [[a[0], a[1] - 0.07, d], [b[0], b[1] - 0.07, d], [b[0], b[1], d], [a[0], a[1], d]]); }
  }
  if (!g.far) k.box(g, { w: B.low.w + 0.16, h: 0.05, ...low, d: low.d + 0.16, y: B.low.h - 0.035, open: 'b' });
  g.pop();
}

/** A band of white arms `w` long and `h` high in low relief, centred: shields, cuirasses, helmets, axes one after another. */
function armsFrieze(k, g, w, h) {
  const u = h / 0.78, shield = (q, r, sides, x, y, tilt) => { q.push().at(x, y, 0).rotZ(tilt).scale(0.72, 1, 1).rotX(90); k.lathe(q, { profile: [[r, 0], [r * 0.97, 0.07], [r * 0.78, 0.05], [r * 0.3, 0.09], [0, 0.13]], segments: sides, crease: 40 }); q.pop(); };
  const bar = (q, a, b, r0, r1) => k.capsule(q, [...a, 0.02], [...b, 0.02], r0, r1, { segments: 4 });
  const pieces = [
    (q) => { for (const s of [-1, 1]) bar(q, [-s * 0.5, -0.3], [s * 0.5, 0.3], 0.03, 0.045); shield(q, 0.35, 12, 0, 0, 0); },
    (q) => { k.ball(q, { rx: 0.2, ry: 0.28, rz: 0.12, segments: 8, rings: 5 }); for (const s of [-1, 1]) { k.ball(q, { rx: 0.1, ry: 0.09, rz: 0.1, x: s * 0.24, y: 0.17, segments: 6, rings: 3 }); bar(q, [s * 0.16, -0.32], [s * 0.46, 0.2], 0.05, 0.09); } },
    (q) => { shield(q, 0.34, 6, -0.17, 0.0, 18); shield(q, 0.34, 6, 0.2, -0.02, -22); bar(q, [-0.48, 0.28], [0.5, -0.3], 0.03, 0.03); },
    (q) => { k.ball(q, { rx: 0.19, ry: 0.2, rz: 0.13, y: -0.02, segments: 8, rings: 5 }); k.tube(q, { path: [[-0.24, -0.02, 0.05], [-0.12, 0.26, 0.07], [0.12, 0.3, 0.07], [0.3, 0.06, 0.05]], radii: [0.03, 0.07, 0.07, 0.03], segments: 4 }); for (const s of [-1, 1]) bar(q, [s * 0.2, -0.3], [s * 0.5, 0.26], 0.045, 0.075); },
  ].map((f) => g.part((q) => { q.scale(u, u, 1); f(q); }));
  const n = Math.round(w / (1.12 * u)), rng = [0, 2, 1, 3, 2, 0, 3, 1];
  for (let i = 0; i < n; i++) g.put(pieces[rng[(i < n / 2 ? i : n - 1 - i) % 8]], ((i + 0.5) / n - 0.5) * w, 0, 0);
}

/** The frieze of the attic in copper: eleven wreaths with a helmet hung in each, between twelve fluted uprights. */
function wreathFrieze(k, g, mat) {
  const A = ARCH, w = 18.2, n = 11, p = w / n, y0 = A.ent + A.entH + 0.95, h = 1.36, z = A.zf + 0.02;
  g.push().at(A.cx, y0, z).mat(mat.copper);
  if (!g.near) {
    // the rails and the rings as they read from the square
    for (const y of [0, h - 0.14]) k.box(g, { w: w + 0.4, h: 0.14, d: 0.1, y, z: 0.05, open: 'kb' });
    for (let i = 0; i <= n; i++) k.box(g, { w: 0.34, h, d: 0.12, x: -w / 2 + i * p, z: 0.06, open: 'kbt' });
    for (let i = 0; i < n; i++) { g.push().at(-w / 2 + (i + 0.5) * p, h * 0.47, 0.06).rotX(90); k.lathe(g, { profile: [[0.6, 0.12], [0.29, 0.12]], segments: 8 }); g.pop(); }
    g.pop();
    return;
  }
  for (const y of [-0.04, h - 0.08]) k.box(g, { w: w + 0.5, h: 0.12, d: 0.14, y, z: 0.07, open: 'k' });
  const upright = g.part((q) => {
    k.box(q, { w: 0.36, h: h - 0.12, d: 0.1, y: 0.06, z: 0.05, open: 'kbt' });
    for (const x of [-0.11, 0, 0.11]) k.box(q, { w: 0.055, h: h - 0.5, d: 0.05, x, y: 0.2, z: 0.12, open: 'kbt' });
    for (const y of [0.06, h - 0.26]) k.box(q, { w: 0.46, h: 0.1, d: 0.16, y, z: 0.08, open: 'k' });
  });
  const wreath = g.part((q) => {
    // the ring: laurel in two rows of leaves on a thick torus, bound below
    const ring = [], rad = [];
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; ring.push([Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.13]); rad.push(i % 2 ? 0.155 : 0.125); }
    k.tube(q, { path: ring, radii: rad, closed: true, segments: 4 });
    k.box(q, { w: 0.16, h: 0.34, d: 0.32, y: -0.62, z: 0.14, open: 'k' });
    // a helmet hung in it by its crest, a bow with ends over it
    k.ball(q, { rx: 0.17, ry: 0.16, rz: 0.15, y: 0.06, z: 0.1, segments: 7, rings: 3 });
    k.box(q, { w: 0.38, h: 0.05, d: 0.2, y: -0.06, z: 0.12, open: 'k' });
    k.tube(q, { path: [[0, 0.16, 0.24], [0, 0.34, 0.2], [0, 0.52, 0.12]], radii: [0.05, 0.08, 0.06], segments: 4 });
    for (const s of [-1, 1]) {
      k.tube(q, { path: [[0, 0.5, 0.12], [s * 0.2, 0.62, 0.14], [s * 0.36, 0.5, 0.14], [s * 0.3, 0.3, 0.1]], radii: [0.07, 0.09, 0.07, 0.03], segments: 4 });
      k.ball(q, { rx: 0.07, ry: 0.14, rz: 0.05, x: s * 0.2, y: 0.24, z: 0.1, segments: 4, rings: 2 });
    }
  });
  for (let i = 0; i <= n; i++) g.put(upright, -w / 2 + i * p, 0, 0);
  for (let i = 0; i < n; i++) g.put(wreath, -w / 2 + (i + 0.5) * p, h * 0.5, 0);
  g.pop();
}

/** A point at angle `a` of the vault, `r` from its axis: x runs along the passage, y along the arc, z towards the middle. */
const onVault = (g, spring) => (a, r, fn) => { g.push().at(ARCH.cx, spring, (ARCH.zf + ARCH.zb) / 2).rotZ(a).at(r, 0, 0).rotY(-90); fn(); g.pop(); };

/** The dark copper bands along both edges of the vault. */
function soffitBands(k, g, mat, spring, inset = 0) {
  const A = ARCH, R = A.span / 2 - inset, on = onVault(g, spring), edge = (A.zf - A.zb) / 2 - 1.0;
  g.mat(mat.copper).ao(inset ? 0.5 : 0.75); // the ground of the relief darker than the arms on it: in the shade of the vault nothing else parts them
  const n = g.near ? 30 : 12;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) on(((i + 0.5) * 180) / n, R * Math.cos(Math.PI / (2 * n)) - 0.025, () => { // on the chords of the vault's segments
    const h = ((Math.PI * R) / n) * 0.5 * 1.004, w = 0.78;
    g.quad([s * edge - w, -h, 0], [s * edge + w, -h, 0], [s * edge + w, h, 0], [s * edge - w, h, 0]);
  });
  g.ao(1);
}

/** The same three pieces as on the first arch for the bands of the second, which nobody sees from nearer than ten metres. */
function lightArms(k, g) {
  const shield = (q, sides, y, tilt) => {
    q.push().at(0, y, 0.02).rotZ(tilt).scale(0.74, 1, 1).rotX(90);
    k.lathe(q, { profile: [[0.56, 0], [0.52, 0.11], [0.42, 0.08], [0, 0.2]], segments: sides });
    q.pop();
  };
  return [
    (q) => {
      for (const s of [-1, 1]) k.tube(q, { path: [[-s * 0.66, -0.74, 0.06], [s * 0.66, 0.74, 0.06]], r: 0.05, segments: 3 });
      shield(q, 6, -0.16, 14);
      shield(q, 10, 0.3, -20);
    },
    (q) => {
      k.ball(q, { rx: 0.34, ry: 0.42, rz: 0.26, y: 0.05, z: 0.04, segments: 8, rings: 4 });
      for (const s of [-1, 1]) {
        k.ball(q, { rx: 0.16, ry: 0.13, rz: 0.15, x: s * 0.33, y: 0.33, z: 0.04, segments: 5, rings: 3 });
        k.tube(q, { path: [[s * 0.2, -0.5, 0.04], [s * 0.52, -0.3, 0.1], [s * 0.7, 0.1, 0.05], [s * 0.6, 0.55, 0.09]], radii: [0.06, 0.15, 0.13, 0.04], segments: 4 });
      }
      for (let i = -1; i <= 1; i++) k.tube(q, { path: [[i * 0.17, -0.3, 0.14], [i * 0.22, -0.66, 0.08]], r: 0.09, segments: 4 });
    },
    (q) => {
      for (const s of [-1, 1]) k.tube(q, { path: [[s * 0.12, -0.7, 0.07], [s * 0.56, 0.5, 0.09]], radii: [0.09, 0.14], segments: 5 });
      k.ball(q, { rx: 0.26, ry: 0.28, rz: 0.24, y: 0.16, z: 0.08, segments: 8, rings: 4 });
      k.tube(q, { path: [[0, -0.02, 0.32], [0, 0.34, 0.34], [0, 0.56, 0.18], [0, 0.6, 0.02]], radii: [0.05, 0.1, 0.12, 0.07], segments: 4 });
      k.box(q, { w: 0.62, h: 0.08, d: 0.3, y: 0.0, z: 0.14, open: 'k' });
    },
  ].map((f) => g.part(f));
}

/**
 * The relief of both arches, for somebody who stands before it or under it: the white arms in the frieze over the columns;
 * the soffit of the vault with three rows of sunk ochre panels with copper rosettes, and arms in copper on the bands along both
 * edges with a double eagle at the crown. In the frame of the building; drawn by `general-staff-arms.js`, whose near level ends
 * sooner than that of the wings: from farther away the pattern of the vault says the same.
 * @param {{wall: Object, trim: Object, copper: Object, coffers: Object}} mat as for `buildArch`
 */
export function archRelief(k, g, mat) {
  const A = ARCH, spring = A.crown - A.span / 2, inset = 0.03, R = A.span / 2 - inset, on = onVault(g, spring), edge = (A.zf - A.zb) / 2 - 1.0;
  g.push().at(A.cx, A.ent + A.entH * (PARTS[0] + PARTS[1] / 2), A.zf + A.colZ + 0.55).mat(mat.trim);
  armsFrieze(k, g, A.x1 - A.x0 - 0.5, A.entH * PARTS[1]);
  g.pop();
  // a plain white vault over the pattern
  g.mat({ ...mat.trim, aux: mat.coffers.aux });
  k.vault(g, { w: A.span - 2 * inset, rise: A.span / 2 - inset, z0: A.zf - 0.02, z1: A.zb + 0.02, x: A.cx, y: spring, segments: 30 });
  soffitBands(k, g, mat, spring, inset);
  const shield = (q, six, y, tilt) => {
    q.push().at(0, y, 0.02).rotZ(tilt).scale(0.74, 1, 1).rotX(90);
    k.lathe(q, { profile: [[0.56, 0], [0.55, 0.09], [0.47, 0.12], [0.43, 0.08], [0.14, 0.17], [0, 0.21]], segments: six ? 6 : 12 });
    q.pop();
  };
  // three pieces that follow one another: shields over crossed spears; a cuirass between flags; a helmet over quivers
  const pieces = [
    (q) => {
      for (const s of [-1, 1]) k.capsule(q, [-s * 0.66, -0.74, 0.06], [s * 0.66, 0.74, 0.06], 0.05, 0.035, { segments: 4 });
      shield(q, true, -0.16, 14);
      shield(q, false, 0.3, -20);
    },
    (q) => {
      k.ball(q, { rx: 0.34, ry: 0.42, rz: 0.24, y: 0.05, z: 0.04, segments: 10, rings: 7 });
      for (const s of [-1, 1]) {
        k.ball(q, { rx: 0.16, ry: 0.14, rz: 0.12, x: s * 0.15, y: 0.2, z: 0.17, segments: 7, rings: 4 });
        k.ball(q, { rx: 0.15, ry: 0.12, rz: 0.14, x: s * 0.36, y: 0.34, z: 0.04, segments: 7, rings: 4 });
        k.tube(q, { path: [[s * 0.2, -0.5, 0.04], [s * 0.52, -0.3, 0.1], [s * 0.7, 0.1, 0.05], [s * 0.6, 0.55, 0.09]], radii: [0.06, 0.15, 0.13, 0.04], segments: 6 });
      }
      for (let i = -2; i <= 2; i++) k.capsule(q, [i * 0.13, -0.34, 0.14], [i * 0.17, -0.66, 0.1], 0.07, 0.05, { segments: 5 });
    },
    (q) => {
      for (const s of [-1, 1]) k.capsule(q, [s * 0.12, -0.66, 0.07], [s * 0.56, 0.42, 0.09], 0.09, 0.13, { segments: 7 });
      k.ball(q, { rx: 0.26, ry: 0.28, rz: 0.24, y: 0.16, z: 0.08, segments: 9, rings: 6 });
      k.tube(q, { path: [[0, -0.02, 0.32], [0, 0.34, 0.34], [0, 0.56, 0.18], [0, 0.6, 0.02]], radii: [0.05, 0.1, 0.12, 0.07], segments: 6 });
      k.box(q, { w: 0.62, h: 0.08, d: 0.3, y: 0.0, z: 0.14, open: 'k' });
      k.ball(q, { rx: 0.5, ry: 0.16, rz: 0.08, y: -0.42, z: 0.04, segments: 9, rings: 4 });
    },
  ].map((f) => g.part(f));
  const eagle = g.part((q) => {
    // the double eagle at the crown with its wings spread along the arc: it stands upright, head to the middle of the vault
    q.push().scale(1, 1, 0.7);
    k.eagle(q, { h: 1.62, heads: 2, spread: 1.05, raise: 8, regalia: false, detail: 'medium' });
    k.ball(q, { rx: 0.24, ry: 0.3, rz: 0.12, y: 0.82, z: 0.26, segments: 10, rings: 5 });
    q.pop();
  });
  // arms on a band of the second arch: smaller, meeting at the crown
  for (const e of secondFaces(SECOND_RING)) {
    const at = onSecond(g, e, CROWN2), n = 2 * Math.round((Math.PI * (e.len / 2 - JAMB)) / 3.0);
    g.mat(mat.copper);
    const few = lightArms(k, g);
    for (const z of e.bands) for (let i = 0; i < n; i++) at(((i + 0.5) * 180) / n, z, 0.06, () => { if (i >= n / 2) g.rotZ(180); g.scale(0.92, 0.98, 0.8).put(few[(i < n / 2 ? i : n - 1 - i) % 3], 0, 0, 0); });
  }
  const m = 20;
  for (const s of [-1, 1]) {
    for (let i = 0; i < m; i++) if (i !== m / 2 && i !== m / 2 - 1) on(((i + 0.5) * 180) / m, R - 0.03, () => { if (i >= m / 2) g.rotZ(180); g.put(pieces[(i < m / 2 ? i : m - 1 - i) % 3], (i >= m / 2 ? -1 : 1) * s * edge, 0, 0); });
    on(90, R - 0.03, () => { g.at(s * edge, 0, 0.2).rotZ(-s * 90).at(0, -0.8, 0); g.put(eagle, 0, 0, 0); });
  }
  // the coffers: three rows of nineteen, each a white frame round an ochre ground with a copper rosette
  const c = 19, w = 0.94;
  const coffer = g.part((q) => {
    q.mat({ ...mat.wall, aux: mat.coffers.aux }).ao(0.5);
    q.quad([-w / 2, -w / 2, 0.015], [w / 2, -w / 2, 0.015], [w / 2, w / 2, 0.015], [-w / 2, w / 2, 0.015]);
    q.ao(1).mat({ ...mat.trim, aux: mat.coffers.aux });
    k.sweepV(q, { path: [[-w / 2, -w / 2], [-w / 2, w / 2], [w / 2, w / 2], [w / 2, -w / 2]], closed: true, z: 0, profile: [[0.12, 0.02], [0.13, 0.1], [0, 0.13]] });
    q.mat({ ...mat.wall, aux: mat.coffers.aux });
    k.sweepV(q, { path: [[-w / 2, -w / 2], [-w / 2, w / 2], [w / 2, w / 2], [w / 2, -w / 2]], closed: true, z: 0, profile: [[0.015, -0.05], [0.12, 0.02]] });
    q.mat(mat.copper);
    q.push().at(0, 0, 0.02).rotX(90);
    k.lathe(q, { profile: [[0.38, 0.01], [0.33, 0.09], [0.17, 0.05], [0.13, 0.13], [0, 0.17]], segments: 16, lobes: 8, lobeDepth: 0.12 });
    q.pop();
  });
  for (let i = 0; i < c; i++) for (const r of [-1, 0, 1]) on(((i + 0.5) * 180) / c, R - 0.03, () => g.put(coffer, r * 1.42, 0, 0));
  const over = secondFaces(SECOND_RING)[0], at = onSecond(g, over, CROWN2);
  const small = g.part((q) => {
    q.mat({ ...mat.trim, aux: mat.coffers.aux });
    k.sweepV(q, { path: [[-w / 2, -w / 2], [-w / 2, w / 2], [w / 2, w / 2], [w / 2, -w / 2]], closed: true, z: 0, profile: [[0.12, 0], [0.12, 0.09], [0, 0.11]] });
    q.mat(mat.copper).push().at(0, 0, 0.02).rotX(90);
    k.lathe(q, { profile: [[0.34, 0.01], [0.28, 0.09], [0.13, 0.05], [0, 0.15]], segments: 8 });
    q.pop();
  });
  for (let i = 0; i < COFFERS; i++) at(((i + 0.5) * 180) / COFFERS, over.row, 0.07, () => g.put(small, 0, 0, 0));
}

/**
 * A plain face of a pier from `x0` to `x1` in its own frame: granite, a white course, the wall with its white joints, the
 * socle with the Greek key (it runs round the pier at one height), white to `top` over it. `niche`: a hole in the wall.
 */
function pierFace(k, g, mat, x0, x1, { side, turns, top, niche }) {
  const G = GRANITE, C = GRANITE + COURSE, B0 = ARCH.ped - 1.5, w = x1 - x0, x = (x0 + x1) / 2;
  g.mat(k.mat(k.KIND.stone, side ? '#8A8782' : '#735449', { pattern: k.PATTERN.ashlar, param: 80 }));
  k.box(g, { w, h: G, d: 0.06, x, z: 0.03, open: 'kb' });
  g.mat(mat.trim);
  k.box(g, { w, h: C - G, d: 0.05, x, y: G, z: 0.025, open: 'kb' });
  g.mat(mat.rustic);
  k.wallOpenings(g, { x0, y0: C, w, h: B0 - C, holes: niche && g.near ? [{ x: 0, y: niche.y + 0.001, w: niche.w, h: niche.h }] : [], depth: niche ? niche.d : 0 });
  g.mat(mat.trim);
  k.sweep(g, { path: [[x0, 0], [x1, 0]], y: B0, caps: true, profile: g.near ? [[0, 0], [0.08, 0.03], [0.08, 0.13], [0.03, 0.16], [0.03, 1.0], [0.1, 1.04], [0.12, 1.16], [0.2, 1.24], [0.2, 1.44], [0.17, 1.5], [0, 1.5]] : [[0, 0], [0.05, 0], [0.05, 1.02], [0.2, 1.24], [0.2, 1.5], [0, 1.5]] });
  if (g.near) { g.push().at(x, B0 + 0.24, 0.03); greekKey(g, w - 0.1, 0.68, turns); g.pop(); }
  if (top > ARCH.ped) g.mat({ ...mat.trim, aux: mat.coffers.aux }).quad([x0, ARCH.ped, 0], [x1, ARCH.ped, 0], [x1, top, 0], [x0, top, 0]);
}

/* ----------------------------------------------------------------------------------------- second arch */

/** The two faces of the second arch: the edge facing the court between the arches (+z) and the turned one on the street. */
function secondFaces(ring) {
  const edges = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 8) continue;
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    edges.push({ a, b, len, nx, nz });
  }
  const front = edges.filter((e) => e.nz > 0.8).sort((p, q) => q.len - p.len)[0];
  const back = edges.filter((e) => e.nz < -0.4).sort((p, q) => q.len - p.len)[0];
  return [front, back].filter(Boolean).map((e, i) => ({ ...e, depth: i ? 1.6 : 3.2, bands: i ? [0.8] : [0.62, 2.58], row: i ? 0 : 1.6 }));
}

/** The second arch of the outline (OSM 102048766) in the frame of the building, for the relief that `general-staff-arms.js` draws on it. */
export const SECOND_RING = [[9.614, -25.552], [9.447, -36.279], [11.353, -38.8], [-4.039, -50.552], [-6.434, -47.273], [-7.667, -41.816], [-7.419, -25.468]];

/** Whether a pier of the second arch would cut a window 1.5 m wide at `[x, z]` in the walls under its vault. */
export const behindSecond = (ring, [x, z]) => secondFaces(ring).some((e) => { const d = (e.a[0] - x) * e.nx + (e.a[1] - z) * e.nz; return d > -0.7 && d < e.depth + 0.8; });

/** `fn` in a frame on the soffit of the face `e` of the second arch: x runs along the passage, y along the arc, z towards its middle. */
function onSecond(g, e, crown) {
  const r = e.len / 2 - JAMB;
  return (a, z, inset, fn) => {
    g.push().at(e.a[0], 0, e.a[1]).rotY(Math.atan2(e.b[0] - e.a[0], e.b[1] - e.a[1]) / DEG - 90).at(e.len / 2, crown - r, -z).rotZ(a).at(r - inset, 0, 0).rotY(-90);
    fn();
    g.pop();
  };
}

/** The white shield with a head on it, on crossed spears between leaves, of the ochre friezes over the court; `h` high, its middle at the origin. */
function friezeShield(k, g, h) {
  const s = h / 2;
  return g.part((q) => {
    for (const d of [1, -1]) {
      k.tube(q, { path: [[-d * s * 1.5, -s * 0.8, 0.05], [d * s * 1.5, s * 0.8, 0.05]], r: s * 0.09, segments: 3 });
      for (const e of [1, -1]) k.ball(q, { rx: s * 0.26, ry: s * 0.2, rz: 0.05, x: d * s * 1.42, y: e * s * 0.62, z: 0.06, segments: 5, rings: 2 });
      k.ball(q, { rx: s * 0.4, ry: s * 0.3, rz: 0.06, x: d * s * 1.15, z: 0.05, segments: 5, rings: 2 });
    }
    q.push().rotX(90);
    k.lathe(q, { profile: [[s * 0.92, 0], [s * 0.88, 0.12], [s * 0.7, 0.08], [0, 0.1]], segments: 12 });
    q.pop();
    k.ball(q, { rx: s * 0.42, ry: s * 0.5, rz: 0.12, z: 0.1, segments: 7, rings: 4 });
    k.ball(q, { rx: s * 0.14, ry: s * 0.18, rz: 0.06, y: -s * 0.06, z: 0.21, segments: 4, rings: 2 });
  });
}

/** Coffers in the row over the court of the second arch, and the crown of both its faces as it shows through the first [K]. */
const COFFERS = 17, CROWN2 = 17.4;

/** Levels over the second arch: the foot of its architrave (on the keystone), of the ochre frieze and of the cornice, its top. */
const BRIDGE = { arch: 18.35, frieze: 19.08, cor: 19.85, top: CORNICE.cor };

/**
 * What both arches carry over the court between them: an architrave of three steps, an ochre frieze (the wall behind) with a
 * shield on crossed spears every 4.3 m from the middle `mid`, a cornice on dentils and modillions. From `x0` to `x1` on z = 0.
 */
function courtEntablature(k, g, mat, x0, x1, mid, B) {
  const path = [[x0, 0], [x1, 0]], h = B.top - B.cor, a = B.frieze - B.arch;
  const band = (y, profile) => k.sweep(g, { path, caps: true, y, profile, crease: 40 });
  g.mat(mat.trim);
  if (!g.near) {
    band(B.arch, [[0, 0], [0.12, 0], [0.22, a], [0, a]]);
    band(B.cor, [[0, 0], [0.2, h * 0.4], [0.85, h * 0.5], [0.95, h], [0, h]]);
    return;
  }
  band(B.arch, [[0, 0], [0.06, 0], [0.06, a * 0.3], [0.1, a * 0.31], [0.1, a * 0.62], [0.14, a * 0.63], [0.14, a * 0.84], [0.24, a * 0.93], [0.24, a], [0, a]]);
  band(B.cor, [[0, 0], [0.07, 0.02], [0.12, 0.1], [0.12, 0.34], [0.24, 0.4], [0.24, 0.6], [0.86, 0.63], [0.86, 0.84], [1.0, 1.02], [1.0, h], [0, h]]);
  const row = (pitch, box) => { const n = Math.floor((x1 - x0) / pitch); for (let i = 0; i < n; i++) k.box(g, { ...box, x: (x0 + x1) / 2 + (i - (n - 1) / 2) * pitch, open: 'kt' }); };
  row(0.34, { w: 0.19, h: 0.17, d: 0.1, y: B.cor + 0.15, z: 0.17 });
  row(0.7, { w: 0.34, h: 0.17, d: 0.5, y: B.cor + 0.46, z: 0.49 });
  const piece = friezeShield(k, g, B.cor - B.frieze);
  for (let i = -3; i <= 3; i++) if (Math.abs(i * 4.3) < Math.min(mid - x0, x1 - mid) - 0.8) g.put(piece, mid + i * 4.3, (B.frieze + B.cor) / 2, 0);
}

/**
 * The street bends under the second arch: an ochre vault drawn from the inner edge of one face to that of the other, which is
 * turned against it. The walls under it are those of the wings, with their windows and their band; they stand a little behind.
 */
function secondPassage(k, g, mat, ring, crown) {
  const [F, B] = secondFaces(ring).map((e) => {
    const dx = (e.b[0] - e.a[0]) / e.len, dz = (e.b[1] - e.a[1]) / e.len, r = e.len / 2 - JAMB;
    return { r, spring: crown - r, dx, dz, at: (x) => [e.a[0] + dx * (e.len / 2 + x) - e.nx * e.depth, e.a[1] + dz * (e.len / 2 + x) - e.nz * e.depth] };
  });
  if (!B) return;
  const n = g.seg(24, 12), pts = k.archPoints(2, 1, n), lit = { aux: mat.coffers.aux };
  // the same point of both arcs: the far one runs the other way
  const pair = (p) => [[F, 1], [B, -1]].map(([e, s]) => { const q = e.at(s * p[0] * e.r); return [q[0], e.spring + p[1] * e.r, q[1], -s * p[0] * e.dx, -p[1], -s * p[0] * e.dz]; });
  g.push().mat({ ...mat.wall, ...lit });
  for (let i = 0; i < n; i++) {
    const [a, d] = pair(pts[i]), [b, c] = pair(pts[i + 1]), v = g.vert(...b, 0, 0);
    g.vert(...a, 0, 0);
    g.vert(...d, 0, 0);
    g.vert(...c, 0, 0);
    g.quadi(v, v + 1, v + 2, v + 3);
  }
  g.pop();
}

/**
 * The street clock under the second arch: a black drum with a dial to either side on a tall iron console, on the jamb of the
 * street face `e` that is on the left when one comes from the square; its middle as high as the band with the Greek key [K].
 */
function archClock(k, g, e, crown) {
  if (!e) return;
  const dx = (e.b[0] - e.a[0]) / e.len, r = e.len / 2 - JAMB, s = dx > 0 ? -1 : 1, R = 0.88, T = 0.27;
  const iron = k.mat(k.KIND.metal, '#1D1F1F');
  g.push().at(e.a[0], 0, e.a[1]).rotY(Math.atan2(e.b[0] - e.a[0], e.b[1] - e.a[1]) / DEG - 90).at(e.len / 2 + s * r, crown - r - 0.75, -0.8).mat(iron);
  // the console, its thick end on the wall
  const out = [[0, -0.86], [1.72, -0.86], [1.78, -1.2], [1.58, -1.3], [1.5, -1.72], [1.02, -1.98], [0.82, -2.4], [0.78, -3.0], [0.56, -3.55], [0.3, -3.7], [0, -3.4]].map(([x, y]) => [-s * x, y]);
  k.extrude(g, { pts: g.near ? out : [out[0], out[1], out[5], out[10]], z0: -0.17, z1: 0.17 });
  g.at(-s * 1.12, 0, 0);
  g.push().rotX(90);
  k.lathe(g, { profile: [[R * 1.05, -T], [R * 1.05, T]], segments: g.near ? 20 : 8 });
  g.pop();
  if (g.near) k.lathe(g, { profile: [[0.1, R], [0.05, R + 0.2], [0.1, R + 0.32], [0.03, R + 0.44], [0.08, R + 0.6], [0, R + 0.85]], segments: 6 });
  for (const t of [0, 180]) {
    g.push().rotY(t).at(0, 0, T - 0.03);
    if (g.near) k.clock(g, { r: R, face: '#C9C6B2', ink: '#141311', numerals: 'roman' });
    else g.mat(k.M.flat('#A5A28F')).push().rotX(90).lathe({ profile: [[R * 1.05, 0.03], [0, 0.03]], segments: 8 }).pop();
    g.pop();
  }
  g.pop();
}

function secondArch(k, g, mat, ring) {
  const C = CORNICE;
  const crown = CROWN2;
  for (const e of secondFaces(ring)) {
    const deg = Math.atan2(e.b[0] - e.a[0], e.b[1] - e.a[1]) / DEG - 90;
    const span = e.len - 2 * JAMB, mid = e.len / 2;
    g.push().at(e.a[0], 0, e.a[1]).rotY(deg);
    if (g.far) {
      g.mat(mat.wall);
      notchedPanel(k, g, 0, e.len, 0, C.ent, [{ x: mid, w: span, top: crown }]);
      g.quad([0, C.cor, 0.7], [e.len, C.cor, 0.7], [e.len, C.par, 0], [0, C.par, 0]);
      g.mat(mat.trim).quad([0, C.ent, 0], [e.len, C.ent, 0], [e.len, C.cor, 0.7], [0, C.cor, 0.7]);
      g.pop();
      continue;
    }
    const spring = crown - span / 2;
    g.mat(mat.wall);
    notchedPanel(k, g, 0, e.len, 0, C.cor, [{ x: mid, w: span, top: crown }]);
    courtEntablature(k, g, mat, 0, e.len, mid, BRIDGE);
    // the parapet of the wings goes on over it
    const over = (y, profile) => k.sweep(g, { path: [[0, 0], [e.len, 0]], caps: true, y, profile });
    g.mat(mat.wall);
    over(C.cor, [[0, 0], [0.02, 0], [0.02, 0.86], [-0.45, 0.86], [-0.45, 0]]);
    g.mat(mat.trim);
    over(C.par - 0.14, [[0.08, 0], [0.08, 0.14], [-0.5, 0.14], [-0.5, 0]]);
    g.mat(mat.trim);
    const arc = k.archPoints(span, span / 2, g.seg(20, 8)).map((p) => [mid + p[0], spring + p[1]]);
    k.sweepV(g, { path: arc, profile: [[0, 0], [0.2, 0], [0.2, 0.7], [0, 0.7]], z: 0, caps: true });
    // the depth of the face: a white soffit with a dark band of copper (two over the court, ochre coffers between), the piers
    // under a socle with the Greek key
    const D = e.depth, steps = g.near ? 20 : 10;
    k.vault(g, { w: span, rise: span / 2, z0: 0, z1: -D, x: mid, y: spring, segments: steps });
    g.push().mat(mat.copper).ao(g.near ? 0.55 : 1);
    for (const z of e.bands) k.vault(g, { w: span - 0.08, rise: span / 2 - 0.04, z0: 0.42 - z, z1: -0.42 - z, x: mid, y: spring, segments: steps });
    g.ao(1).pop();
    for (const s of [-1, 1]) {
      const x = mid + (s * (span + JAMB)) / 2;
      g.mat(mat.rustic);
      k.box(g, { w: JAMB, h: spring - 1.5, d: D, x, z: -D / 2, open: 'bt' });
      g.mat(mat.trim);
      k.box(g, { w: JAMB + 0.1, h: 1.5, d: D + 0.1, x, y: spring - 1.5, z: -D / 2, open: '' });
      k.box(g, { w: JAMB + 0.3, h: 0.28, d: D + 0.3, x, y: spring - 0.28, z: -D / 2, open: '' });
      // the back of the face beside the vault: past its edge one would see through it to the sky
      const j = JAMB / 2, top = C.par - 0.6;
      g.mat(mat.wall).quad([x + j, spring, -D], [x - j, spring, -D], [x - j, top, -D], [x + j, top, -D]);
      if (g.near) { g.push().at(x, spring - 1.26, 0.06); greekKey(g, JAMB, 0.68, 2); g.pop(); }
    }
    k.box(g, { w: 0.8, h: BRIDGE.arch - crown + 0.05, d: 0.4, x: mid, y: crown - 0.05, z: 0.2, open: 'kt' });
    g.pop();
    if (e.row && g.near) {
      const on = onSecond(g, e, crown), c = COFFERS, w = 0.4;
      g.push().mat(mat.wall).ao(0.6);
      for (let i = 0; i < c; i++) on(((i + 0.5) * 180) / c, e.row, (span / 2) * (1 - Math.cos(Math.PI / 40)) + 0.03, () => g.quad([-w, -w, 0], [w, -w, 0], [w, w, 0], [-w, w, 0]));
      g.ao(1).pop();
    }
  }
  if (g.far) return;
  secondPassage(k, g, mat, ring, crown);
  archClock(k, g, secondFaces(ring)[1], crown);
  g.push().mat(mat.roof);
  g.face(ring.map((p) => [p[0], C.par - 0.6, p[1]]), { concave: true });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- collision */

/** Piers, the walkable tops and the chariot's mass of both arches. */
export function archCollision(c, second) {
  const A = ARCH;
  const L = A.cx - A.span / 2, R = A.cx + A.span / 2;
  const zFront = A.zf + PIER.front;
  c.box({ x: (A.x0 + L) / 2, z: (zFront + A.zb) / 2, w: L - A.x0, d: zFront - A.zb, y0: 0, y1: A.attic });
  c.box({ x: (R + A.x1) / 2, z: (zFront + A.zb) / 2, w: A.x1 - R, d: zFront - A.zb, y0: 0, y1: A.attic });
  c.floor([[A.x0, A.zf], [A.x1, A.zf], [A.x1, A.zb], [A.x0, A.zb]], A.attic);
  // the pedestals of the trophies stand before the piers; the step under the chariot (the group itself is in its own model)
  for (const s of [-1, 1]) c.box({ x: A.cx + s * PIER.x, z: A.zf + PIER.front + TROPHY_PED.d / 2, w: TROPHY_PED.w + 0.6, d: TROPHY_PED.d + 0.4, y0: 0, y1: TROPHY_PED.h + 3.9 });
  c.box({ x: A.cx, z: STAFF_BASE.front - STAFF_BASE.d / 2, w: STAFF_BASE.top.w, d: STAFF_BASE.d, y0: A.attic, y1: A.attic + STAFF_BASE.low.h + STAFF_BASE.top.h });
  if (!second) return;
  c.floor(second.ring, CORNICE.par - 0.6);
  // its four piers; the walls between them are those of the wings
  for (const e of secondFaces(second.ring)) {
    const p = (x, d) => [e.a[0] + ((e.b[0] - e.a[0]) / e.len) * x - e.nx * d, e.a[1] + ((e.b[1] - e.a[1]) / e.len) * x - e.nz * d];
    for (const x of [0, e.len - JAMB]) c.ring([p(x, 0), p(x + JAMB, 0), p(x + JAMB, e.depth), p(x, e.depth)], 0, 17);
  }
}
