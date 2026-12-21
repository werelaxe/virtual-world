/**
 * The triumphal arch of the General Staff (docs/style/landmarks.md §3.3), in the frame of `general-staff.js`
 * (+z towards the Winter Palace, the arch axis at x ≈ 1.5).
 *
 * The first arch on the square: a frontispiece 28 m wide and 28 m high with a round opening 17 m wide and
 * 21.4 m to the crown, coffered vault; on each pier two white Corinthian columns on tall pedestals, between them a
 * warrior in a niche over a trophy of arms; flying Glories with wreaths in the spandrels; a full entablature, an
 * attic with a band of trophies and on top the chariot of Glory with six horses abreast, led by two warriors,
 * hammered copper with a dark green-brown patina `#555843` (a dull patina material, not black metal), facing the
 * palace.
 *
 * The second arch, 30 m behind it on Bolshaya Morskaya, is the bridge `102048766` between the wings, turned with
 * the street: a plain round opening on both faces under a flat coffered ceiling, the wings' cornice and parapet
 * running over it.
 */
import { column, entProfile, ressaut, notchedPanel, win, DEG } from '../../../../world/landmark/ext/palace-square/classic.js';

/** Plan and levels of the first arch, metres in the model frame. */
export const ARCH = {
  cx: 1.5, // axis of the opening (the Alexander Column is at x 2.8, 136 m ahead)
  x0: -12.5, // the frontispiece, 28 m
  x1: 15.5,
  zf: 6.7, // front wall plane (the wings reach the arch at z ≈ 6)
  zb: -4.25, // back wall plane, on the court between the two arches
  span: 17,
  crown: 21.4,
  ped: 11.6, // top of the pedestals = foot of the columns
  colH: 10.0,
  colD: 1.05,
  colZ: 0.95, // columns stand forward of the wall
  ent: 21.6, // entablature 21.6–24.2
  entH: 2.6,
  attic: 28.0,
  wingL: -9.07, // the wing ends beside the passage
  wingR: 12.0,
};

/** Levels of the wings the second arch continues. */
const CORNICE = { ent: 18.5, entH: 2.5, cor: 21.0, par: 22.0 };

/**
 * Draw both arches into `g`.
 * @param {*} k kit
 * @param {*} g geo
 * @param {Object} mat `{ wall, rustic, trim, plinth, copper, roof, coffers }`
 * @param {{ring: number[][]}|null} second outline of the second arch (`102048766`), kit order
 */
/**
 * Night (life.md §10.2): the chariot on top is lit from below by its own spots, so that the dark copper group
 * reads against the night sky instead of a black cut-out; the vault of the arch is lit brighter than the walls
 * (its coffers carry their own weight, general-staff.js). [E]
 */
const CHARIOT_FLOOD = 1.45;

export function buildArch(k, g, mat, second) {
  firstArch(k, g, mat);
  if (second) secondArch(k, g, mat, second.ring);
}

/* ------------------------------------------------------------------------------------------ first arch */

function firstArch(k, g, mat) {
  const A = ARCH;
  const spring = A.crown - A.span / 2;
  const L = A.cx - A.span / 2, R = A.cx + A.span / 2;
  const piers = [(A.x0 + L) / 2, (R + A.x1) / 2];
  const colOff = 1.85;
  const attic0 = A.ent + A.entH;

  if (g.far) {
    // the frontispiece as a block with the opening, the attic and the chariot's mass
    g.push().mat(mat.wall);
    g.push().at(0, 0, A.zf);
    notchedPanel(k, g, A.x0, A.x1, 0, A.attic, [{ x: A.cx, w: A.span, top: A.crown }]);
    g.pop();
    k.box(g, { w: A.x1 - A.x0, h: A.attic - 22, d: A.zf - A.zb, x: (A.x0 + A.x1) / 2, y: 22, z: (A.zf + A.zb) / 2, open: 'b' });
    g.mat(mat.trim);
    k.box(g, { w: A.x1 - A.x0 + 0.6, h: A.entH, d: 0.8, x: (A.x0 + A.x1) / 2, y: A.ent, z: A.zf + 0.3, open: 'kb' });
    for (const pc of piers) for (const s of [-1, 1]) k.box(g, { w: A.colD, h: A.colH, d: A.colD, x: pc + s * colOff, y: A.ped, z: A.zf + A.colZ, open: 'b' });
    g.mat(mat.copper).flood(CHARIOT_FLOOD);
    g.push().at(A.cx, A.attic, 0.4);
    k.quadriga(g, { h: 3.1, horses: 6, spread: 9, attendants: true });
    g.pop();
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
  // the upper wall: the opening rises through it, the niches of the warriors are sunk into it
  const nicheY = A.ped + 0.95, nicheW = 1.7, nicheH = 4.7;
  g.mat(mat.wall);
  notchedPanel(k, g, A.x0, A.x1, A.ped, A.ent + 0.2, [{ x: A.cx, w: A.span, top: A.crown }],
    g.near ? piers.map((x) => ({ x, y: nicheY, w: nicheW, h: nicheH, head: 'round' })) : []);
  if (g.near) for (const x of piers) k.niche(g, { w: nicheW, h: nicheH, x, y: nicheY, z: 0, floor: true });
  else for (const x of piers) {
    g.push().mat({ kind: k.KIND.flat, rgb: [150, 132, 90], pattern: 0, param: 0 });
    g.face(k.openingOutline({ x, y: nicheY, w: nicheW, h: nicheH, head: 'round' }, 4).map((p) => [p[0], p[1], 0.02]));
    g.pop();
  }

  /* pedestals: one tall block under each column, the trophy of arms between them */
  g.mat(mat.rustic);
  const pedD = A.colZ + A.colD / 2 + 0.25;
  for (const pc of piers) {
    for (const s of [-1, 1]) {
      const x = pc + s * colOff;
      k.box(g, { w: 1.5, h: A.ped - 0.8 - 0.4, d: pedD, x, y: 0.8, z: pedD / 2, open: 'kb' });
    }
    g.push().mat(mat.trim);
    // the pedestal base and cap run across the pier
    k.box(g, { w: 2 * colOff + 1.9, h: 0.55, d: pedD + 0.2, x: pc, y: 0.8, z: (pedD + 0.2) / 2, open: 'kb' });
    k.box(g, { w: 2 * colOff + 1.9, h: 0.45, d: pedD + 0.2, x: pc, y: A.ped - 0.45, z: (pedD + 0.2) / 2, open: 'kb' });
    g.pop();
  }
  g.push().mat(mat.copper);
  for (const pc of piers) {
    g.push().at(pc, 4.8, 0.05);
    k.trophy(g, { h: 4.2 });
    g.pop();
  }
  g.pop();

  /* the columns, white Corinthian on the pedestals */
  g.push().mat(mat.trim);
  const colPart = g.part((p) => {
    column(k, p, { order: 'corinthian', h: A.colH, d: A.colD, stand: A.colZ, capMat: mat.trim });
  });
  for (const pc of piers) for (const s of [-1, 1]) g.put(colPart, pc + s * colOff, A.ped, 0);
  // archivolt round the opening, imposts, keystone
  const arc = [[L, spring]];
  for (const p of k.archPoints(A.span, A.span / 2, g.seg(16, 8))) arc.push([A.cx + p[0], spring + p[1]]);
  arc.push([R, spring]);
  k.sweepV(g, { path: arc, profile: [[0, 0], [0.28, 0], [0.28, 0.75], [0.18, 0.8], [0.18, 0.95], [0, 0.95]], z: 0, caps: true });
  for (const x of [L, R]) k.box(g, { w: 1.4, h: 0.55, d: 0.4, x: x + (x < A.cx ? -0.55 : 0.55), y: spring - 0.55, z: 0.2, open: 'k' });
  k.box(g, { w: 1.25, h: 1.6, d: 0.55, x: A.cx, y: A.crown - 0.5, z: 0.27, open: 'k' });
  g.pop();

  /* Glories in the spandrels, flying towards the keystone with wreaths */
  g.push().mat(mat.copper);
  for (const s of [-1, 1]) {
    g.push().at(A.cx + s * 8.75, 16.9, 0.45).rotZ(s * 56);
    k.figure(g, {
      h: 4.6,
      pose: { base: 'stand', lean: 10, armR: s < 0 ? [165, 15, 10] : [40, 30, 30], armL: s < 0 ? [40, 30, 30] : [165, 15, 10], legR: [-25, 30, 0], legL: [-5, 10, 0] },
      robe: 'long',
      female: true,
      wings: { span: 0.62, raise: 30, sweep: 30 },
      [s < 0 ? 'holdR' : 'holdL']: 'wreath',
    });
    g.pop();
  }
  // the warriors in the niches
  for (let i = 0; i < 2; i++) {
    g.push().at(piers[i], nicheY + 0.05, -0.32);
    k.figure(g, {
      h: 3.3,
      pose: { base: 'stand', armR: i ? [20, 15, 20] : [80, 25, 60], armL: i ? [80, 25, 60] : [20, 15, 20] },
      robe: 'short',
      cloak: true,
      helmet: true,
      holdR: i ? 'shield' : 'spear',
      holdL: i ? 'spear' : 'shield',
    });
    g.pop();
  }
  g.pop();

  /* entablature across the front, breaking forward over the column pairs */
  g.push().mat(mat.trim);
  const prof = entProfile(A.entH, 0.85, g.mid);
  k.sweep(g, { path: [[A.x0, -1.2], [A.x0, 0], [A.x1, 0], [A.x1, -1.2]], profile: prof, y: A.ent, caps: true, crease: 40 });
  if (g.near) for (const pc of piers) ressaut(k, g, { x: pc, w: 2 * colOff + 1.6, dz: A.colZ + 0.1, y: A.ent, prof: entProfile(A.entH, 0.85, true) });
  g.pop();
  g.pop(); // materials of the front
  g.pop(); // front frame

  /* --- the passage: pier faces, vault */
  g.push().mat(mat.rustic);
  g.quad([L, 0, A.zf], [L, 0, A.zb], [L, spring, A.zb], [L, spring, A.zf]);
  g.quad([R, 0, A.zb], [R, 0, A.zf], [R, spring, A.zf], [R, spring, A.zb]);
  g.mat(mat.trim);
  for (const x of [L, R]) k.box(g, { w: 0.3, h: 0.5, d: A.zf - A.zb, x: x + (x < A.cx ? 0.15 : -0.15), y: spring - 0.5, z: (A.zf + A.zb) / 2, open: 'k' });
  g.mat(mat.coffers);
  k.vault(g, { w: A.span, rise: A.span / 2, z0: A.zf, z1: A.zb, x: A.cx, y: spring });
  g.pop();

  /* --- the back, on the court between the arches (z = zb, facing −z): plain, between the wing ends */
  g.push().at(0, 0, A.zb).rotY(180);
  const bx0 = -A.wingR, bx1 = -A.wingL, bc = -A.cx; // mirrored x
  g.push().mat(mat.plinth);
  g.quad([bx0, 0, 0], [bc - A.span / 2, 0, 0], [bc - A.span / 2, 0.8, 0], [bx0, 0.8, 0]);
  g.quad([bc + A.span / 2, 0, 0], [bx1, 0, 0], [bx1, 0.8, 0], [bc + A.span / 2, 0.8, 0]);
  g.mat(mat.wall);
  notchedPanel(k, g, bx0, bx1, 0.8, 22, [{ x: bc, w: A.span, top: A.crown }]);
  g.mat(mat.trim);
  const arcB = [[bc - A.span / 2, spring]];
  for (const p of k.archPoints(A.span, A.span / 2, g.seg(16, 8))) arcB.push([bc + p[0], spring + p[1]]);
  arcB.push([bc + A.span / 2, spring]);
  k.sweepV(g, { path: arcB, profile: [[0, 0], [0.2, 0], [0.2, 0.8], [0, 0.8]], z: 0, caps: true });
  k.box(g, { w: 1.1, h: 1.4, d: 0.4, x: bc, y: A.crown - 0.4, z: 0.2, open: 'k' });
  k.sweep(g, { path: [[-A.x1, -0.6], [-A.x1, 0], [-A.x0, 0], [-A.x0, -0.6]], profile: entProfile(A.entH, 0.7, true), y: A.ent, caps: true });
  g.pop();
  g.pop();

  /* --- the attic: a block over the whole arch, trophies in relief, the cornice; the chariot on top */
  g.push().mat(mat.wall);
  k.box(g, { w: A.x1 - A.x0, h: A.attic - 22, d: A.zf - A.zb, x: (A.x0 + A.x1) / 2, y: 22, z: (A.zf + A.zb) / 2, open: 'b' });
  g.mat(mat.trim);
  const ring = [[A.x0, A.zf], [A.x1, A.zf], [A.x1, A.zb], [A.x0, A.zb]];
  k.sweep(g, { path: ring, closed: true, y: A.attic - 0.75, profile: [[0, 0], [0.12, 0.1], [0.12, 0.3], [0.45, 0.6], [0.45, 0.75], [0, 0.75]] });
  k.sweep(g, { path: ring, closed: true, y: attic0, profile: [[0, 0], [0.18, 0], [0.18, 0.3], [0, 0.35]] });
  g.pop();
  if (g.near) {
    // the band of trophies: panels on the attic front with a trophy of arms in each
    g.push().mat(mat.trim);
    const nT = 6, wT = (A.x1 - A.x0 - 1.6) / nT;
    for (let i = 0; i < nT; i++) {
      const x = A.x0 + 0.8 + (i + 0.5) * wT;
      k.box(g, { w: wT - 0.5, h: A.attic - attic0 - 1.6, d: 0.08, x, y: attic0 + 0.65, z: A.zf + 0.04, open: 'kb' });
    }
    g.mat(mat.copper);
    for (let i = 0; i < nT; i++) {
      const x = A.x0 + 0.8 + (i + 0.5) * wT;
      g.push().at(x, attic0 + 0.75, A.zf + 0.1).scale(1, 1, 0.35);
      k.trophy(g, { h: 2.3 });
      g.pop();
    }
    g.pop();
  }
  // the chariot of Glory facing the palace
  g.push().mat(mat.copper).flood(CHARIOT_FLOOD).at(A.cx, A.attic, 0.4);
  k.box(g, { w: 12.5, h: 0.5, d: 7.5, y: 0, z: 1.2, open: 'b' });
  g.push().at(0, 0.5, 0);
  k.quadriga(g, {
    h: 3.1,
    horses: 6,
    spread: 9,
    attendants: true,
    figure: { pose: 'victory', wings: { raise: 55, sweep: 50, span: 0.8 }, holdR: 'wreath', holdL: 'banner' },
  });
  g.pop();
  g.pop();
}

/* ----------------------------------------------------------------------------------------- second arch */

function secondArch(k, g, mat, ring) {
  // the two faces: the edge facing the court between the arches (+z) and the turned one on the street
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
  const C = CORNICE;
  const crown = 14.5;
  for (const e of [front, back].filter(Boolean)) {
    const deg = Math.atan2(e.b[0] - e.a[0], e.b[1] - e.a[1]) / DEG - 90;
    const span = e.len - 0.8, mid = e.len / 2;
    g.push().at(e.a[0], 0, e.a[1]).rotY(deg);
    if (g.far) {
      g.mat(mat.wall);
      notchedPanel(k, g, 0, e.len, 0, C.par, [{ x: mid, w: span, top: crown }]);
      g.pop();
      continue;
    }
    const spring = crown - span / 2;
    g.mat(mat.wall);
    notchedPanel(k, g, 0, e.len, 0, C.ent + 0.1, [{ x: mid, w: span, top: crown }]);
    // the same faces seen from under the bridge
    g.push().rotY(180).at(-e.len, 0, 0);
    g.mat(mat.wall);
    notchedPanel(k, g, 0, e.len, 0, crown + 0.2, [{ x: e.len - mid, w: span, top: crown }]);
    g.pop();
    g.mat(mat.trim);
    const arc = [[mid - span / 2, spring]];
    for (const p of k.archPoints(span, span / 2, g.seg(14, 8))) arc.push([mid + p[0], spring + p[1]]);
    arc.push([mid + span / 2, spring]);
    k.sweepV(g, { path: arc, profile: [[0, 0], [0.2, 0], [0.2, 0.7], [0, 0.7]], z: 0, caps: true });
    k.box(g, { w: 0.9, h: 1.2, d: 0.35, x: mid, y: crown - 0.35, z: 0.17, open: 'k' });
    // three windows of the top floor over the arch
    for (const dx of [-4, 0, 4]) win(k, g, { w: 1.5, h: 1.7, x: mid + dx, y: 16.0, head: 'flat', sw: 0.12, sp: 0.06, trimMat: mat.trim, bars: [2, 2] });
    g.pop();
  }
  if (g.far) return;
  // the coffered ceiling under the bridge and the roof over it
  g.push().mat(mat.coffers);
  g.face(ring.slice().reverse().map((p) => [p[0], crown, p[1]]), { concave: true });
  g.mat(mat.roof);
  g.face(ring.map((p) => [p[0], C.par - 0.6, p[1]]), { concave: true });
  g.pop();
}

/* ------------------------------------------------------------------------------------------- collision */

/** Piers, the walkable tops and the chariot's mass of both arches. */
export function archCollision(c, second) {
  const A = ARCH;
  const L = A.cx - A.span / 2, R = A.cx + A.span / 2;
  const zFront = A.zf + A.colZ + A.colD / 2 + 0.25;
  c.box({ x: (A.x0 + L) / 2, z: (zFront + A.zb) / 2, w: L - A.x0, d: zFront - A.zb, y0: 0, y1: A.attic });
  c.box({ x: (R + A.x1) / 2, z: (zFront + A.zb) / 2, w: A.x1 - R, d: zFront - A.zb, y0: 0, y1: A.attic });
  c.floor([[A.x0, A.zf], [A.x1, A.zf], [A.x1, A.zb], [A.x0, A.zb]], A.attic);
  c.box({ x: A.cx, z: 1.6, w: 13, d: 7.5, y0: A.attic, y1: A.attic + 6 });
  if (second) c.floor(second.ring, CORNICE.par - 0.6);
}
