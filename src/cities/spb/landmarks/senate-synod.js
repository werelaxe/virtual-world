/**
 * Сенат и Синод, the Senate and the Synod (Carlo Rossi [S:O], 1829–1834 [K]). Dossier: docs/style/landmarks.md
 * §4.2 ("The rest of the ring").
 *
 * Local frame: origin = the middle of the arch over Galernaya Street on the line of the front, +z = out of the
 * front towards Senate Square and the Bronze Horseman (≈ 54°), +x = 324° (the Senate, towards the Neva),
 * −x = the Synod.
 *
 * Two blocks joined by a triumphal arch over Galernaya Street. Each block: a rusticated ground storey, two
 * upper storeys bound by a giant Corinthian order, a full entablature and a parapet over a low roof; in the
 * middle of each front an eight-column Corinthian loggia standing on the ground storey, with an attic over
 * it; pairs of engaged columns on the four shallow projections OSM maps beside the arch and at the far ends;
 * the Senate's corner to the Neva rounded, with a colonnade [dossier]. The arch: paired columns either side
 * (the projections), the passage under a coffered vault (springing 5 m, crown 9 m as the OSM bridge building
 * maps it), a two-stepped attic and a sculpture group on top (Justice and Piety with genii [K]). Wall
 * `#ECD484`, columns and sculpture white.
 * Estimates: storey heights (fitted to the mapped 20.9 m with a 4.5 m roof), the attic heights, the number of
 * columns round the corner, the figures (generic, not the real groups).
 */
import { portico, statue } from '../../../world/landmark/ext/isaac-admiralty/index.js';

export const meta = {
  id: 'senate-synod',
  name: 'Сенат и Синод',
  replaces: [-1374229, -1604296, 357241749],
  at: { lat: 59.935548, lon: 30.301758 },
  facing: 54.3,
  ground: 'curb',
  radius: 112,
  height: 29.5,
  // life.md §10.2 (facade washed, warm). The yellow wall (#ECD484, more saturated than the General Staff's) under
  // the full warm wash reached the soft cap as a neon yellow (sRGB 0.87 0.75 0.49). Like the General Staff: a
  // neutral 4000 K light and a lower wash keep it a warm yellow beside the cream Manege. [E], tuned on the night
  // pictures.
  flood: { color: '#FFF1DC', strength: 0.65 },
  studio: { detail: [0, 14, 0, 40, 10, 8] },
};

const SENATE = -1374229, SYNOD = -1604296;
const PLINTH = 0.6, S1 = 5.0, S2 = 5.4, S3 = 3.8; // storeys (S1 above the plinth)
const FLOOR2 = PLINTH + S1; // the floor of the giant order
const WALL_TOP = FLOOR2 + S2 + S3; // 14.8
const ENT = 2.0, PARAPET = 1.3;
const CORNICE = WALL_TOP + ENT; // 16.8
const COL_H = WALL_TOP - FLOOR2, COL_D = 0.92;
/** The shallow projections that carry the paired columns (x ranges on the front, OSM). */
const PAIRS = [[4.5, 9.7], [15.4, 20.7], [74.0, 79.2], [85.4, 90.3], [-10.0, -4.6], [-21.1, -16.2], [-79.6, -74.7], [-90.6, -85.6]];
/** The loggias: middle of the plain run of each front. */
const LOGGIAS = [{ x: 47.45, z: 0.0 }, { x: -47.85, z: -0.6 }];
const LOGGIA_W = 7 * 3.05;
/** The rounded corner of the Senate to the Neva: centre and radius of the arc of the outline. */
const CORNER = { x: 90.6, z: -20.5, r: 20.9 };
/** The arch over Galernaya Street. */
const ARCH = { x0: -4.6, x1: 4.5, z0: -10.9, z1: 0.1, cx: -0.05, w: 8.0, spring: 5.0, crown: 9.0 };

function mats(k) {
  const M = k.M;
  const wall = '#ECD484';
  return {
    wall: k.mat(k.KIND.plaster, wall),
    rustic: M.rustic(wall, 0.5),
    trim: k.mat(k.KIND.plaster, '#F4F0E6'),
    col: k.mat(k.KIND.plaster, '#F4F0E6'),
    sculpt: k.mat(k.KIND.marble, '#ECE8DE'),
    plinth: M.granitePinkBlocks,
    roof: M.roofGrey,
    dark: k.mat(k.KIND.flat, '#2A2724'),
  };
}

/** Is a front segment one of the column projections? */
function pairAt(a, b) {
  const xm = (a[0] + b[0]) / 2;
  return PAIRS.some(([x0, x1]) => xm > x0 + 0.5 && xm < x1 - 0.5 && Math.abs(a[1] - b[1]) < 0.4 && a[1] > -1 && b[1] > -1);
}

/** Douglas–Peucker on a closed ring: drops the shallow jogs (for the far level). */
function simplify(ring, tol) {
  const keep = new Array(ring.length).fill(false);
  const dist = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / l;
  };
  const dp = (i0, i1) => {
    let best = -1, bd = tol;
    for (let i = i0 + 1; i < i1; i++) {
      const d = dist(ring[i], ring[i0], ring[i1 % ring.length]);
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0) return;
    keep[best] = true;
    dp(i0, best);
    dp(best, i1);
  };
  // split at the vertex farthest from the first
  let far = 0, fd = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > fd) {
      fd = d;
      far = i;
    }
  }
  keep[0] = keep[far] = true;
  dp(0, far);
  dp(far, ring.length);
  return ring.filter((_, i) => keep[i]);
}

/** One block at the far level: the simplified ring, one band of shader windows, a plain cornice. */
function blockFar(g, k, Q, ring) {
  const r = simplify(ring, 1.0);
  g.mat(Q.wall).flood(1);
  g.facade({ path: r, closed: true, y: 0, bay: 3.8, margin: 1.2, storeys: [{ h: WALL_TOP, mat: Q.wall, window: { w: 1.5, h: 10.5, sill: 2.0 } }], trimMat: Q.trim, cornice: { h: ENT + PARAPET, proj: 0.9 } });
  g.mat(Q.roof).flood(0);
  g.roof({ path: r, y: CORNICE + PARAPET - 0.3, h: 2.6, run: 6, inset: 0.5 });
}

/** One block: the facade on its OSM ring, half-columns on the projections, the roof behind a parapet. */
function block(g, k, Q, ring) {
  if (g.far) return blockFar(g, k, Q, ring);
  const n = ring.length;
  const pairSeg = new Set();
  for (let i = 0; i < n; i++) if (pairAt(ring[i], ring[(i + 1) % n])) pairSeg.add(i);
  const segments = {};
  for (const i of pairSeg) segments[i] = { bays: 1, margin: 0.2 };
  g.mat(Q.wall).flood(1).ao(1);
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 3.8,
    margin: 1.2,
    plinth: { h: PLINTH, proj: 0.12, mat: Q.plinth },
    storeys: [
      { h: S1, mat: Q.rustic, window: { w: 1.5, h: 2.7, sill: 1.0, head: 'round', keystone: true, bars: [2, 3], reveal: 0.3, lit: 0.3 }, belt: { h: 0.4, proj: 0.16 } },
      { h: S2, mat: Q.wall, window: { w: 1.6, h: 3.1, sill: 0.9, bars: [2, 3], surround: { type: 'architrave', w: 0.2 }, pediment: { type: 'triangle', h: 0.3, proj: 0.18 }, lit: 0.35 } },
      { h: S3, mat: Q.wall, window: { w: 1.5, h: 1.9, sill: 0.8, bars: [2, 2], surround: { type: 'band', w: 0.18 }, lit: 0.3 } },
    ],
    segments,
    each: ({ seg, storey }) => (pairSeg.has(seg) && storey > 0 ? { w: 1.2, h: storey === 1 ? 2.6 : 1.5, sill: 0.9, bars: [2, 2], surround: { type: 'band', w: 0.15 }, lit: 0.25 } : undefined),
    trimMat: Q.trim,
    order: { order: 'corinthian', type: 'half', from: 1, to: 2, d: COL_D, mat: Q.col, where: (j, bays, seg) => pairSeg.has(seg) },
    cornice: { h: ENT, proj: 1.05, entablature: true, order: 'corinthian', dentils: true, friezeMat: Q.wall },
    parapet: { type: 'solid', h: PARAPET },
  });
  g.mat(Q.roof).flood(0);
  g.roof({ path: ring, y: CORNICE + PARAPET - 0.3, h: 2.6, run: 6, inset: 0.5 });
}

/** A loggia: eight Corinthian columns on a rusticated podium in front of the wall, an attic over it. */
function loggia(g, k, Q, L) {
  const depth = 2.4;
  g.push().at(L.x, 0, L.z);
  // the podium: the ground storey brought forward under the columns
  g.mat(Q.rustic).flood(1);
  g.box({ w: LOGGIA_W + 2.4, h: FLOOR2, d: depth + 1.0, z: (depth + 1.0) / 2 - 0.15, open: 'b' });
  g.mat(Q.trim);
  g.box({ w: LOGGIA_W + 2.6, h: 0.4, d: depth + 1.2, y: FLOOR2 - 0.4, z: (depth + 1.2) / 2 - 0.15 });
  const r = portico(g, k, {
    order: 'corinthian',
    x: 0,
    y: 0,
    floor: FLOOR2,
    z: 0.2,
    w: LOGGIA_W,
    n: 8,
    h: COL_H,
    d: COL_D,
    depth,
    colMat: Q.col,
    capMat: Q.col,
    baseMat: Q.col,
    pilasters: true,
    pilasterMat: Q.trim,
    entablature: { h: ENT, proj: 1.0, dentils: true },
    ceilingMat: k.withPattern(Q.trim, 'coffers', 10),
    pediment: false,
  });
  // the attic over the loggia, with a relief, and statues on its ends
  g.mat(Q.wall).flood(1);
  const aw = r.xr - r.xl;
  g.box({ w: aw, h: 3.2, d: r.zf - 0.2, y: CORNICE, z: (r.zf + 0.2) / 2 - 0.2 });
  g.mat(Q.trim);
  g.box({ w: aw + 0.3, h: 0.35, d: r.zf + 0.1, y: CORNICE + 3.2, z: r.zf / 2 });
  g.mat(Q.sculpt).flood(1.3);
  g.relief({ w: aw * 0.62, h: 2.2, x: 0, y: CORNICE + 0.5, z: r.zf - 0.2, seed: Math.round(L.x), frame: 0.12 });
  for (const s of [-1, 1]) {
    g.push().at(s * (aw / 2 - 0.9), CORNICE + 3.55, r.zf - 1.2);
    statue(g, { h: 2.6, pose: s < 0 ? 'blessing' : 'contrapposto', cheap: true, holdL: 'staff' });
    g.pop();
  }
  g.flood(1);
  g.pop();
}

/** The colonnade round the Senate's rounded corner to the Neva, on a curved podium, with an attic and a group. */
function corner(g, k, Q) {
  const R = CORNER.r, Rc = R + 1.6;
  const arc = (r, n = 16) => k.arcPath({ r, from: 0, to: 90, n, x: CORNER.x, z: CORNER.z });
  // the podium: a curved slab of the ground storey
  g.mat(Q.rustic).flood(1);
  const outer = arc(Rc + 0.9), inner = arc(R - 0.3).reverse();
  g.prism({ pts: outer.concat(inner), y0: 0, y1: FLOOR2, bottom: false });
  g.mat(Q.trim);
  g.prism({ pts: arc(Rc + 1.05).concat(arc(R - 0.3).reverse()), y0: FLOOR2 - 0.4, y1: FLOOR2, bottom: false });
  // the columns and their curved entablature
  g.colonnade({
    path: arc(Rc, 24),
    y: FLOOR2,
    n: 10,
    inset: 1.2,
    order: 'corinthian',
    h: COL_H,
    d: COL_D,
    mat: Q.col,
    capMat: Q.col,
    baseMat: Q.col,
    entablature: false,
  });
  g.mat(Q.trim);
  g.entablature({ path: arc(Rc + 0.5, 24), y: WALL_TOP, h: ENT, order: 'corinthian', proj: 0.9, depth: 1.4, dentils: true });
  g.prism({ pts: arc(Rc + 1.0).concat(arc(R - 0.2).reverse()), y0: WALL_TOP + ENT * 0.55, y1: CORNICE - 0.02, bottom: false, sides: false });
  // the attic over the corner and the sculpture group on it
  g.mat(Q.wall);
  const ap = k.arcPath({ r: Rc, from: 22, to: 68, n: 8, x: CORNER.x, z: CORNER.z });
  const ai = k.arcPath({ r: R - 2.5, from: 22, to: 68, n: 8, x: CORNER.x, z: CORNER.z }).reverse();
  g.prism({ pts: ap.concat(ai), y0: CORNICE, y1: CORNICE + 3.6, bottom: false });
  g.mat(Q.sculpt).flood(1.3);
  const a = (45 * Math.PI) / 180;
  for (const [da, h, pose] of [[0, 3.2, 'victory'], [-11, 2.6, 'contrapposto'], [11, 2.6, 'blessing']]) {
    const b = a + (da * Math.PI) / 180;
    const rr = Rc - 1.2;
    g.push().at(CORNER.x + Math.sin(b) * rr, CORNICE + 3.6, CORNER.z + Math.cos(b) * rr).rotY((b * 180) / Math.PI);
    statue(g, { h, pose, cheap: true, female: da !== 0, wings: da === 0 ? { span: 0.5 } : undefined });
    g.pop();
  }
  g.flood(1);
}

/** The arch over Galernaya Street: the passage, the vault, the stepped attic and the group on top. */
function arch(g, k, Q) {
  const W = ARCH.x1 - ARCH.x0, D = ARCH.z1 - ARCH.z0, cx = (ARCH.x0 + ARCH.x1) / 2;
  const AH = ARCH.crown - PLINTH; // opening from the plinth to the crown
  g.push().at(cx, 0, 0);
  const hx = ARCH.cx - cx;
  for (const [z, rot] of [[ARCH.z1, 0], [ARCH.z0, 180]]) {
    g.push().at(0, 0, z).rotY(rot);
    const sx = rot ? -hx : hx;
    g.mat(Q.rustic).flood(1);
    if (g.far) {
      g.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, WALL_TOP, 0], [-W / 2, WALL_TOP, 0]);
      g.mat(Q.dark);
      g.face(k.openingOutline({ x: sx, y: PLINTH, w: ARCH.w, h: AH, head: 'round' }).map((p) => [p[0], p[1], 0.05]));
    } else {
      // the arch face rusticated from the ground to the entablature, the opening cut through it
      g.wallOpenings({ x0: -W / 2, y0: 0, w: W, h: WALL_TOP, z: 0, holes: [{ x: sx, y: PLINTH, w: ARCH.w, h: AH, head: 'round' }], depth: 0 });
      g.mat(Q.trim);
      g.arch({ w: ARCH.w, rise: ARCH.w / 2, thick: 0.7, depth: 0.2, x: sx, y: ARCH.spring, z: 0.2, faces: 'fe' });
      g.box({ w: 0.9, h: 1.2, d: 0.4, x: sx, y: ARCH.crown - 0.3 });
      // winged Glories in the spandrels
      if (g.near) {
        g.mat(Q.sculpt).flood(1.2);
        for (const s of [-1, 1]) {
          g.push().at(sx + s * 3.4, ARCH.crown + 1.4, 0.1).scale(1, 1, 0.3).rotZ(s * 70);
          g.figure({ h: 2.6, female: true, robe: 'long', wings: { span: 0.45, raise: 10, sweep: 0 }, pose: { base: 'victory', armR: [120, 20, 10] }, holdR: 'wreath' });
          g.pop();
        }
      }
    }
    g.pop();
  }
  // the vault of the passage
  if (!g.far) {
    g.mat(k.withPattern(Q.wall, 'coffers', 12)).ao(0.6);
    g.vault({ w: ARCH.w, rise: ARCH.w / 2, z0: ARCH.z1, z1: ARCH.z0, y: ARCH.spring, x: hx });
    g.ao(1);
  }
  // the entablature across the arch, at the line of the blocks'
  g.mat(Q.trim);
  g.entablature({ w: W + 0.2, x: 0, z: ARCH.z1, y: WALL_TOP, h: ENT, order: 'corinthian', proj: 1.05, dentils: true });
  g.mat(Q.wall);
  g.box({ w: W, h: ENT, d: D - 0.1, y: WALL_TOP, z: (ARCH.z0 + ARCH.z1) / 2 - 0.05 });
  // the stepped attic: a wide lower stage over the arch and the paired columns, a narrower upper stage
  const A1 = 4.6, A2 = 2.8;
  const w1 = W + 12.4, w2 = W + 4.4;
  g.mat(Q.wall);
  g.box({ w: w1, h: A1, d: D + 0.4, y: CORNICE, z: (ARCH.z0 + ARCH.z1) / 2 + 0.4 });
  g.mat(Q.trim);
  g.box({ w: w1 + 0.4, h: 0.4, d: D + 0.9, y: CORNICE + A1 - 0.4, z: (ARCH.z0 + ARCH.z1) / 2 + 0.45 });
  g.mat(Q.wall);
  g.box({ w: w2, h: A2, d: D - 2, y: CORNICE + A1, z: (ARCH.z0 + ARCH.z1) / 2 + 0.2 });
  g.mat(Q.trim);
  g.box({ w: w2 + 0.4, h: 0.35, d: D - 1.5, y: CORNICE + A1 + A2 - 0.35, z: (ARCH.z0 + ARCH.z1) / 2 + 0.2 });
  // reliefs on the lower stage, either side of the middle
  g.mat(Q.sculpt).flood(1.2);
  if (!g.far) {
    for (const s of [-1, 1]) g.relief({ w: 5.2, h: 2.6, x: s * (W / 2 + 3.2), y: CORNICE + 0.8, z: ARCH.z1 + 0.62, seed: s > 0 ? 31 : 37, frame: 0.12 });
  }
  // the group on top: Justice seated in the middle, Piety and genii round her, reclining figures on the step
  const top = CORNICE + A1 + A2;
  g.push().at(0, top, (ARCH.z0 + ARCH.z1) / 2 + 1.0);
  if (g.far) {
    g.box({ w: 4.5, h: 3.4, d: 2.5 });
  } else {
    g.box({ w: 3.6, h: 0.6, d: 2.6 });
    g.push().at(0, 0.6, 0);
    statue(g, { h: 3.6, pose: { base: 'stand', armR: [95, 30, 20], armL: [60, 30, 60] }, female: true, holdR: 'sword', cheap: false });
    g.pop();
    for (const s of [-1, 1]) {
      g.push().at(s * 2.1, 0, 0.3).rotY(-s * 20);
      statue(g, { h: 3.0, pose: s < 0 ? 'blessing' : 'orant', female: true, cheap: true, holdL: s < 0 ? 'cross' : undefined });
      g.pop();
      g.push().at(s * 3.4, 0, 0.7).rotY(-s * 35);
      statue(g, { h: 2.0, pose: 'victory', robe: 'short', wings: { span: 0.4 }, cheap: true });
      g.pop();
    }
  }
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(s * (w1 / 2 - 1.6), CORNICE + A1, ARCH.z1 + 0.4).rotY(-s * 90);
    if (!g.far) statue(g, { h: 2.6, pose: 'sit', cheap: true });
    g.pop();
  }
  g.flood(1);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = mats(k);
  for (const id of [SENATE, SYNOD]) {
    const o = env.outline(id);
    if (o) block(g, k, Q, o.ring);
  }
  if (!g.far) {
    for (const L of LOGGIAS) loggia(g, k, Q, L);
    corner(g, k, Q);
  } else {
    // far: each loggia as its podium, a white colonnade with dark slots between the columns, the attic
    for (const L of LOGGIAS) {
      g.mat(Q.rustic).flood(1);
      g.box({ w: LOGGIA_W + 2.4, h: FLOOR2, d: 3.4, x: L.x, z: L.z + 1.55 });
      g.mat(Q.trim);
      g.facade({ path: [[L.x - LOGGIA_W / 2 - 0.6, L.z + 3.2], [L.x + LOGGIA_W / 2 + 0.6, L.z + 3.2]], y: FLOOR2, bay: 3.05, margin: 0.4, storeys: [{ h: COL_H, mat: Q.trim, window: { w: 1.9, h: COL_H - 0.6, sill: 0.3 } }], trimMat: Q.trim, cornice: { h: ENT, proj: 0.6 } });
      g.box({ w: LOGGIA_W + 1.2, h: COL_H + ENT, d: 3.0, x: L.x, y: FLOOR2, z: L.z + 1.6, open: 'f' });
      g.mat(Q.wall);
      g.box({ w: LOGGIA_W - 2, h: 3.0, d: 2.4, x: L.x, y: CORNICE, z: L.z + 1.6 });
    }
  }
  arch(g, k, Q);
  return g;
}

/** Walls of both blocks with walkable roofs, the podia, the arch's faces above the passage. */
export function collision(c, env) {
  for (const id of [SENATE, SYNOD]) {
    const o = env.outline(id);
    if (!o) continue;
    c.ring(o.ring, 0, CORNICE + PARAPET);
    c.floor(o.ring, CORNICE + PARAPET);
  }
  for (const L of LOGGIAS) c.box({ x: L.x, z: L.z + 1.6, w: LOGGIA_W + 2.4, d: 3.4, y0: 0, y1: FLOOR2 });
  c.wall([ARCH.x0, ARCH.z1], [ARCH.x1, ARCH.z1], ARCH.crown, CORNICE);
  c.wall([ARCH.x1, ARCH.z0], [ARCH.x0, ARCH.z0], ARCH.crown, CORNICE);
}
