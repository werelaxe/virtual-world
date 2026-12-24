/**
 * One window as geometry (relief level): the glass set back in its reveals, the sill, and the dressing the
 * style gives it: band, moulded architrave, sandrik, pediment, round head, keystone, apron panel.
 * Sizes follow docs/style/architecture.md 2.3.
 */
import { SURF_WINDOW, SURF_PLAIN, SURF_TRIM, SURF_CUT, SURF_METAL, TRIM_PLAIN, TRIM_MOULD, TRIM_PANEL, TRIM_BALUSTERS } from '../writer.js';
import { MAT_PLASTER, HEAD_ROUND, HEAD_SEG, HEAD_FLAT, T_BAND, T_ARCH, T_SANDRIK, T_PED, T_ROUND, GLZ_STAIR } from '../styles.js';
import { ZINC } from '../colors.js';

const segHash = (seg) => (seg.key * 37 + 11) & 255;
const winBits = (head, lit, treat, office = false) => (head & 3) | ((lit & 3) << 2) | ((treat & 7) << 4) | (office && (lit & 3) === 0 ? 128 : 0);

/** Rise of the arched part of a window head. */
export function headRise(head, width, height) {
  if (head === HEAD_ROUND) return Math.min(width / 2, height - 0.5);
  if (head === HEAD_SEG) return Math.min(width * 0.13, height * 0.25);
  return 0;
}

/**
 * @param {Object} E emission context
 * @param {Object} seg segment (frame already set on the writer)
 * @param {Object} w window from `windowAt`, plus `k`
 * @param {number} fi floor index
 * @param {number} ya bottom of the wall band the window sits in @param {number} yb its top
 */
export function windowRelief(E, seg, w, fi, ya, yb) {
  const { W, vp, lin } = E;
  const B = vp.B;
  const front = seg.front;
  const { x0, x1, y0, y1 } = w;
  const wd = x1 - x0;
  const ht = y1 - y0;
  const d = front ? 0.17 : 0.11;
  const rise = headRise(w.head, wd, ht);
  const spring = y1 - rise;
  const mat = vp.wallMat === MAT_PLASTER ? MAT_PLASTER : vp.wallMat;
  const dressed = front && w.treat >= T_BAND;
  const beltSill = front && B.beltSill && fi > 0;
  const glz = w.glz !== undefined ? w.glz : w.stair ? GLZ_STAIR : vp.st.glz;
  const flags = (w.door ? 2 : 0) | (front ? 0 : 4);

  // Glass and frame.
  W.target(E.shell);
  W.surf(SURF_WINDOW, 0, vp.colors.frame).col(lin.wall);
  W.cell(wd / 0.02, ht / 0.04, w.k, segHash(seg)).win(fi, winBits(w.head, w.lit, w.treat, vp.office), glz | (flags << 3), rise / 0.02);
  W.face(x0, y0, x1, y1, -d, 0, 0, 1, 1);
  if (rise > 0) {
    W.surf(SURF_CUT, mat).col(front ? (fi === 0 && vp.wallMat === MAT_PLASTER ? lin.ground : lin.wall) : lin.court);
    W.cell(w.head, dressed ? 1 : 0, wd / 0.02, rise / 0.02).win();
    W.face(x0, spring, x1, y1, 0, 0, 0, 1, 1);
  }

  // Reveals.
  W.target(E.detail);
  W.cell().win();
  W.surf(SURF_PLAIN, MAT_PLASTER).col(dressed ? lin.trim : front ? lin.wall : lin.court, 0.74);
  W.side(x0, y0, y1, -d, 0, 1);
  W.side(x1, y0, y1, -d, 0, -1);
  W.flat(x0, x1, y1, -d, 0, -1);

  // Sill.
  if (w.door) {
    W.flat(x0, x1, y0, -d, 0, 1);
  } else if (!front) {
    W.surf(SURF_METAL).col(ZINC_LIN);
    W.box(x0 - 0.03, x1 + 0.03, y0 - 0.035, y0, -d, 0.05, 1 | 8 | 16);
  } else {
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
    if (beltSill) W.flat(x0, x1, y0, -d, 0, 1);
    else W.box(x0 - 0.07, x1 + 0.07, y0 - 0.08, y0, -d, 0.1, 1 | 8 | 16);
  }
  if (!front || w.stair) {
    if (!front && w.treat === T_BAND) band(W, lin.trim, x0, x1, y0, rise > 0 ? spring : y1, 0.1, 0.025, rise > 0, TRIM_PLAIN, 0);
    return;
  }

  // Dressing.
  const t = w.treat;
  const bw = t >= T_ARCH ? 0.17 : 0.13;
  const bp = t >= T_ARCH ? 0.05 : 0.035;
  let topY = y1;
  if (t >= T_BAND) {
    band(W, lin.trim, x0, x1, y0, rise > 0 ? spring : y1, bw, bp, rise > 0, t >= T_ARCH ? TRIM_MOULD : TRIM_PLAIN, B.eared && t >= T_ARCH ? 0.09 : 0);
    topY = y1 + (rise > 0 ? 0.02 : bw);
  }
  if (t === T_ROUND && rise > 0) {
    // Impost blocks at the springing.
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
    W.box(x0 - bw - 0.03, x0 + 0.02, spring - 0.07, spring + 0.07, 0, bp + 0.03, 1 | 8 | 16);
    W.box(x1 - 0.02, x1 + bw + 0.03, spring - 0.07, spring + 0.07, 0, bp + 0.03, 1 | 8 | 16);
  }
  const room = yb - topY;
  if ((t === T_SANDRIK || t === T_PED) && room > 0.3) {
    const gap = Math.min(0.16, room * 0.25) * (B.orn % 3 === 0 ? 0.4 : 1);
    const sy = topY + gap;
    const ext = 0.1 + 0.03 * (B.orn % 4);
    const sx0 = x0 - bw - ext;
    const sx1 = x1 + bw + ext;
    const sh = Math.min(0.2, room - gap - 0.08);
    const sp = 0.16 + 0.02 * (B.orn % 3);
    if (sh > 0.08) {
      W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
      if (gap > 0.1) W.face(x0 - bw, topY, x1 + bw, sy, 0.02); // the little frieze under the shelf
      W.extrude([0.03, sy, sp * 0.55, sy + sh * 0.45, sp, sy + sh * 0.55, sp, sy + sh, 0, sy + sh + 0.02], sx0, sx1, NaN, NaN);
      if (B.orn >= 5) {
        // on consoles
        const ch = Math.min(0.3, topY - y1 + gap + 0.14);
        W.box(sx0 + 0.02, sx0 + 0.14, sy - ch, sy, 0, sp * 0.6, 1 | 2 | 4 | 16);
        W.box(sx1 - 0.14, sx1 - 0.02, sy - ch, sy, 0, sp * 0.6, 1 | 2 | 4 | 16);
      }
      if (t === T_PED) {
        const py = sy + sh + 0.02;
        const pr = Math.min((sx1 - sx0) * (B.pedSeg ? 0.18 : 0.25), yb - py - 0.06);
        if (pr > 0.12) pediment(W, sx0, sx1, py, pr, sp, B.pedSeg ? 4 : 2);
      }
    }
  }
  if (w.key) {
    const xm = (x0 + x1) / 2;
    const ky = y1 - 0.04;
    const kh = Math.min(0.34, Math.max(0.2, yb - ky - 0.1));
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
    const p = bp + 0.05;
    W.quad([xm - 0.09, ky, p, xm + 0.09, ky, p, xm + 0.14, ky + kh, p, xm - 0.14, ky + kh, p], [0, 0, 1]);
    W.col(lin.trim, 0.8);
    W.quad([xm - 0.09, ky, 0, xm - 0.09, ky, p, xm - 0.14, ky + kh, p, xm - 0.14, ky + kh, 0], [-1, 0.1, 0]);
    W.quad([xm + 0.09, ky, p, xm + 0.09, ky, 0, xm + 0.14, ky + kh, 0, xm + 0.14, ky + kh, p], [1, 0.1, 0]);
  }
  if (B.apron && fi > 0 && !w.door && y0 - ya > 0.55) {
    W.surf(SURF_TRIM).cell(B.orn % 2 ? TRIM_BALUSTERS : TRIM_PANEL).col(lin.trim);
    W.face(x0 - bw * 0.5, ya + 0.1, x1 + bw * 0.5, y0 - 0.1, 0.025);
  }
}

const ZINC_LIN = ZINC.map((v) => Math.round(Math.pow(v / 255, 2.2) * 255));

/** A flat or moulded band round an opening: two jambs and, over a straight head, the lintel. */
function band(W, col, x0, x1, y0, y1, bw, bp, arched, pattern, ear) {
  W.surf(SURF_TRIM).cell(pattern).col(col);
  jambs(W, x0, x1, y0, y1, bw, bp, pattern);
  if (arched) return;
  W.box(x0 - bw - ear, x1 + bw + ear, y1, y1 + bw, 0, bp, 8 | (ear ? 16 : 0));
  W.face(x0 - bw - ear, y1, x1 + bw + ear, y1 + bw, bp, 0, 0, x1 - x0 + 2 * (bw + ear), bw);
}

/**
 * The two uprights of a band round the opening `[x0, x1]`. Their uv runs across the band from the edge of the opening, and
 * the cell says so: the mouldings of a jamb go up it and turn the corner into the lintel, they do not cross it like rungs.
 */
export function jambs(W, x0, x1, y0, y1, bw, bp, pattern) {
  W.cell(pattern, 1);
  // (the returns too: their uv runs from the wall outwards)
  W.box(x0 - bw, x0, y0, y1, 0, bp, 2);
  W.box(x1, x1 + bw, y0, y1, 0, bp, 4);
  W.face(x0 - bw, y0, x0, y1, bp, bw, y0, 0, y1);
  W.face(x1, y0, x1 + bw, y1, bp, 0, y0, bw, y1);
  W.cell(pattern);
}

/** A pediment over `[x0, x1]` rising `rise` from `y`: triangular (`n` = 2) or segmental (`n` = 4). */
function pediment(W, x0, x1, y, rise, proj, n) {
  const xm = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const h = n === 2 ? rise * (1 - Math.abs(2 * t - 1)) : rise * Math.sqrt(Math.max(0, 1 - ((x - xm) / half) ** 2)) * 0.98;
    pts.push(x, y + h);
  }
  const p = proj * 0.75;
  for (let i = 0; i < n; i++) {
    const ax = pts[2 * i];
    const ay = pts[2 * i + 1];
    const bx = pts[2 * i + 2];
    const by = pts[2 * i + 3];
    // tympanum
    if (by - y > 1e-3) W.tri([ax, y, p, bx, y, p, bx, by, p], [0, 0, 1]);
    if (ay - y > 1e-3) W.tri([ax, y, p, bx, by, p, ax, ay, p], [0, 0, 1]);
    // raking top
    const l = Math.hypot(bx - ax, by - ay) || 1;
    W.quad([ax, ay, p + 0.04, bx, by, p + 0.04, bx, by, 0, ax, ay, 0], [-(by - ay) / l, (bx - ax) / l, 0]);
  }
}

export { HEAD_FLAT };
