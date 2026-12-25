/**
 * The horizontal lines of a facade: crown cornice with its frieze and brackets, courtyard cornice, belt
 * courses, sill belts, the plinth, and the vertical accents that tie into them (pilasters, quoins).
 * Profiles and sizes follow docs/style/architecture.md 2.3 and 3.x.
 */
import { SURF_TRIM, SURF_STONE, SURF_PLAIN, TRIM_PLAIN, TRIM_DENTILS, TRIM_MOULD, TRIM_PANEL, TRIM_FLUTES, TRIM_RUST } from '../writer.js';
import { MAT_BRICK } from '../styles.js';

/**
 * Crown cornice profiles: pieces of `[pattern, w0, v0, w1, v1, ...]` in units of (projection, height), from the
 * bottom of the cornice up. `br` = where the brackets hang: `[w0, w1, v0, v1]`.
 */
const PROFILES = {
  simple: { pieces: [[TRIM_MOULD, 0, 0, 0.35, 0.3, 0.35, 0.45, 1, 0.6], [TRIM_PLAIN, 1, 0.6, 1, 1, 0, 1]] },
  dentil: {
    pieces: [[TRIM_MOULD, 0, 0, 0.14, 0.08], [TRIM_DENTILS, 0.14, 0.08, 0.14, 0.32], [TRIM_MOULD, 0.14, 0.32, 0.34, 0.4, 0.34, 0.5, 1, 0.62], [TRIM_PLAIN, 1, 0.62, 1, 0.88, 1.07, 0.92, 1.07, 1, 0, 1]],
  },
  modillion: {
    pieces: [[TRIM_MOULD, 0, 0, 0.1, 0.06], [TRIM_DENTILS, 0.1, 0.06, 0.1, 0.22], [TRIM_MOULD, 0.1, 0.22, 0.16, 0.26, 0.16, 0.5, 1, 0.56], [TRIM_PLAIN, 1, 0.56, 1, 0.86, 1.07, 0.9, 1.07, 1, 0, 1]],
    br: [0.16, 0.86, 0.26, 0.54], every: 0.62, bw: 0.16,
  },
  bracket: {
    pieces: [[TRIM_MOULD, 0, 0, 0.08, 0.05, 0.08, 0.5, 1, 0.56], [TRIM_PLAIN, 1, 0.56, 1, 0.86, 1.08, 0.9, 1.08, 1, 0, 1]],
    br: [0.08, 0.84, 0.04, 0.54], every: 0.8, bw: 0.2, pair: true,
  },
  eaves: {
    pieces: [[TRIM_PLAIN, 0, 0.5, 1, 0.66, 1, 0.9, 1.03, 1, 0, 1]],
    br: [0, 0.8, -1.2, 0.56], every: 1.5, bw: 0.14,
  },
  brick: {
    pieces: [[TRIM_PLAIN, 0, 0, 0.3, 0.1, 0.3, 0.3], [TRIM_DENTILS, 0.3, 0.3, 0.3, 0.52], [TRIM_PLAIN, 0.3, 0.52, 0.65, 0.58, 0.65, 0.74, 1, 0.8, 1, 1, 0, 1]],
  },
  slab: { pieces: [[TRIM_PLAIN, 0, 0.25, 1, 0.25, 1, 1, 0, 1]] },
  parapet: { pieces: [[TRIM_PLAIN, 0, 0.72, 1, 0.72, 1, 1, 0, 1]] },
};
/** What every profile reduces to at the flat level: bed, fascia, top. */
const FLAT_PIECES = [[TRIM_PLAIN, 0, 0, 1, 0.55, 1, 1, 0, 1]];

function scaled(piece, p, h, y) {
  const out = [];
  for (let i = 1; i < piece.length; i += 2) out.push(piece[i] * p, y + piece[i + 1] * h);
  return out;
}

/** Frieze and crown cornice of a street front, over one span. */
export function crownCornice(E, seg, sp, m0, m1) {
  const { W, vp, lin, level } = E;
  const st = vp.stack;
  const B = vp.B;
  const y = st.corniceY;
  const h = vp.H - y;
  const p = st.corP;
  const prof = PROFILES[B.corId] || PROFILES.simple;
  const relief = level === 2;
  const classic = vp.st.pre1917 || vp.st.housePlan;
  const brick = vp.wallMat === MAT_BRICK;
  const colour = brick ? lin.wall : lin.trim;
  let pieces = relief ? prof.pieces : B.corId === 'slab' || B.corId === 'parapet' || B.corId === 'eaves' ? prof.pieces : FLAT_PIECES;
  if (h < 0.05 || p < 0.02) pieces = [];
  // The frieze fills up to where the profile leaves the wall.
  const v0 = pieces.length ? pieces[0][2] : 1;
  W.target(E.shell);
  W.surf(SURF_TRIM).cell(classic && B.orn % 3 === 1 ? TRIM_PANEL : TRIM_PLAIN).win().col(classic && !brick ? lin.trim : lin.wall, classic ? 0.97 : 1);
  if (brick) W.surf(SURF_PLAIN, MAT_BRICK);
  W.face(sp.x0, st.friezeY, sp.x1, y + v0 * h, 0);
  for (const piece of pieces) {
    W.surf(SURF_TRIM).cell(piece[0]).col(colour);
    W.extrude(scaled(piece, p, h, y), sp.x0, sp.x1, m0, m1);
  }
  if (!relief || !prof.br || sp.x1 - sp.x0 < 1) return;
  // Brackets under the soffit.
  W.target(E.detail);
  W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(colour, 0.95);
  const [bw0, bw1, bv0, bv1] = prof.br;
  const len = sp.x1 - sp.x0;
  const n = Math.max(2, Math.round(len / prof.every));
  const stepU = len / n;
  const half = (prof.bw || 0.16) / 2;
  for (let i = 0; i < n; i++) {
    const u = sp.x0 + (i + 0.5) * stepU;
    const lo = y + bv0 * h;
    const hi = y + bv1 * h;
    if (prof.pair) {
      W.box(u - half - 0.08, u - 0.08 + half * 0.2, lo, hi, bw0 * p, bw1 * p, 1 | 2 | 4 | 16);
      W.box(u + 0.08 - half * 0.2, u + 0.08 + half, lo, hi, bw0 * p, bw1 * p, 1 | 2 | 4 | 16);
    } else if (bv0 < 0) {
      // long timber-like consoles of the northern modern: a triangle under the eaves
      const top = hi;
      const bot = y + bv0 * h;
      const out = bw1 * p;
      W.tri([u - half, bot, 0, u - half, top, out, u - half, top, 0], [-1, 0, 0]);
      W.tri([u + half, bot, 0, u + half, top, 0, u + half, top, out], [1, 0, 0]);
      const l = Math.hypot(out, top - bot);
      W.quad([u - half, bot, 0, u + half, bot, 0, u + half, top, out, u - half, top, out], [0, -out / l, (top - bot) / l]);
    } else W.box(u - half, u + half, lo, hi, bw0 * p, bw1 * p, 1 | 2 | 4 | 16);
  }
}

/** The plain cornice of a courtyard wall. */
export function courtCornice(E, seg, sp, wallTop, m0, m1) {
  const { W, vp, lin } = E;
  const h = vp.H - wallTop;
  if (h < 0.03) return;
  const p = Math.min(0.25, h);
  W.target(E.shell);
  W.surf(SURF_TRIM).cell(TRIM_PLAIN).win().col(lin.court, 1.03);
  W.extrude([0, wallTop, p, wallTop + h * 0.45, p, vp.H, 0, vp.H], sp.x0, sp.x1, m0, m1);
}

/** Belt course over the ground floor. */
export function beltCourse(E, seg, sp, y0, y1, m0, m1) {
  const { W, lin, level, vp } = E;
  const h = y1 - y0;
  W.target(E.shell);
  W.surf(SURF_TRIM).cell(TRIM_MOULD).win().col(vp.wallMat === MAT_BRICK ? lin.wall : lin.trim);
  if (level < 2) {
    W.face(sp.x0, y0, sp.x1, y1, 0);
    return;
  }
  const p = Math.min(0.14, h * 0.45);
  W.extrude([0, y0, p * 0.4, y0 + h * 0.12, p * 0.4, y0 + h * 0.55, p, y0 + h * 0.7, p, y1 - 0.02, 0, y1], sp.x0, sp.x1, m0, m1);
}

/** A thin continuous sill under a row of windows. */
export function sillBelt(E, seg, sp, y) {
  const { W, lin } = E;
  W.target(E.detail);
  W.surf(SURF_TRIM).cell(TRIM_PLAIN).win().col(lin.trim);
  W.box(sp.x0, sp.x1, y - 0.1, y, 0, 0.07, 1 | 8 | 16);
}

/** The plinth as a stone slab standing proud of the wall, broken by doors, arches and shop windows. */
export function plinthSlab(E, seg, sp, plinth, col, openings) {
  const { W } = E;
  if (plinth < 0.12) return;
  const pw = seg.front ? 0.07 : 0.03;
  W.target(E.shell);
  W.surf(SURF_STONE, seg.front ? 0 : 1).cell(0, plinth / 0.02).win().col(col); // its height: courses and vents, wear.js
  let x = sp.x0;
  const piece = (xa, xb, top, c0, c1) => {
    if (xb - xa < 0.03 || top < 0.1) return;
    W.extrude([pw, 0, pw, top - 0.03, 0, top + 0.03], xa, xb, c0, c1, 1);
  };
  for (const o of openings) {
    if (o.y0 >= plinth - 0.02) continue;
    piece(x, o.x0, plinth, x === sp.x0 ? sp.m0 : NaN, NaN);
    if (o.y0 > 0.2) piece(o.x0, o.x1, o.y0 - 0.02, 0, 0);
    x = o.x1;
  }
  piece(x, sp.x1, plinth, x === sp.x0 ? sp.m0 : NaN, sp.m1);
  W.cell();
}

/** Pilasters on a risalit and rusticated quoins at the corners of the front. */
export function pilasters(E, seg, sp, wallTop) {
  const { W, vp, lin } = E;
  const st = vp.stack;
  const B = vp.B;
  const y0 = st.beltA ? st.beltA.y1 : st.plinth;
  const y1 = st.friezeY;
  if (y1 - y0 < 3) return;
  W.target(E.detail);
  W.win();
  if (B.pil && sp.d > 0 && seg.a > 2.2) {
    const row = vp.rowsS[Math.min(1, st.lv - 1)];
    const half = Math.min(0.3, Math.max(0.16, (seg.a - (row ? row.w : 1.2)) * 0.28));
    for (let k = sp.k0; k <= sp.k1 + 1; k++) {
      const u = seg.m0 + k * seg.a;
      W.surf(SURF_TRIM).cell(vp.st.pilOrder ? TRIM_FLUTES : TRIM_PLAIN).col(lin.trim);
      W.box(u - half, u + half, y0 + 0.25, y1 - 0.35, 0, 0.09, 1 | 2 | 4);
      W.cell(TRIM_MOULD);
      W.box(u - half - 0.06, u + half + 0.06, y0, y0 + 0.25, 0, 0.13, 1 | 2 | 4 | 8);
      W.box(u - half - 0.07, u + half + 0.07, y1 - 0.35, y1, 0, 0.14, 1 | 2 | 4 | 16);
    }
  }
  if (B.quoins && sp.d === 0) {
    const qy0 = st.plinth;
    for (const end of [0, 1]) {
      if (end === 0 ? !sp.first || !(seg.turn0 > 0.6) : !sp.last || !(seg.turn1 > 0.6)) continue;
      const u0 = end === 0 ? 0 : seg.L - 0.55;
      W.surf(SURF_TRIM).cell(TRIM_RUST).col(lin.trim);
      W.box(u0, u0 + 0.55, qy0, wallTop, 0, 0.05, 1 | (end === 0 ? 4 : 2));
    }
  }
}
