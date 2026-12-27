/**
 * Turns the plan of one wall segment into geometry at one of three levels of detail (DOM-free).
 *
 * - `LEVEL_MID`: one quad per wall, the windows are drawn by the shader from the same axes and floors;
 * - `LEVEL_FLAT`: one panel per floor and run of equal axes (windows still drawn by the shader, at their exact
 *   places), real ground floor openings, belts, a simple cornice, balconies and bay windows as plain bodies;
 * - `LEVEL_RELIEF`: everything as geometry: openings with reveals, glass set back, sills, surrounds, sandriks,
 *   keystones, moulded cornices on brackets, plinth, pilasters, balconies with railings, doors, arches.
 *
 * The element modules in `elements/` each draw one kind of thing; this file only walks the plan.
 */
import { KIND_COURT, KIND_STREET, KIND_PARTY, KIND_PASSAGE } from './segments.js';
import { windowAt, COL_WIN, COL_DOOR, COL_ARCH, COL_SHOP, COL_SHOPDOOR, COL_STAIR, LIT_SHOP, LIT_HOME, LIT_NEVER } from './plan.js';
import {
  SURF_WALL, SURF_PANEL, SURF_PLAIN, SURF_STONE, SURF_TRIM, SURF_WINDOW, SURF_DOOR, TRIM_PLAIN, TRIM_PANEL, wallAround,
} from './writer.js';
import { MAT_PLASTER, MAT_FIREWALL, MAT_PASSAGE, MAT_BRICK, MAT_COURT, GLZ_SHOP, GLZ_STAIR, HEAD_FLAT, T_NONE } from './styles.js';
import { windowRelief } from './elements/window.js';
import { crownCornice, courtCornice, beltCourse, sillBelt, plinthSlab, pilasters } from './elements/cornice.js';
import { doorRelief, archRelief, shopRelief, flatOpening, passageDoor } from './elements/openings.js';
import { hashFloat } from '../../core/rng.js';
import { balcony, bayWindow } from './elements/balcony.js';
import { passageFittings } from './elements/passage.js';
import { todayDecorate } from './today.js';

export const LEVEL_MID = 0;
export const LEVEL_FLAT = 1;
export const LEVEL_RELIEF = 2;

/** One byte that tells the walls of a building apart in the shader's hashes. */
export const segHash = (seg) => (seg.key * 37 + 11) & 255;

/** `aWin.y`: head shape, lit class, treatment, and 128 for a home window that keeps office hours (`vp.office`). */
export const winBits = (head, lit, treat, office = false) => (head & 3) | ((lit & 3) << 2) | ((treat & 7) << 4) | (office && (lit & 3) === LIT_HOME ? 128 : 0);

const mitre = (seg, end, other) => {
  // A cornice turns the corner with the wall when the next wall carries the same cornice, else it stops square.
  if (!other || other.kind === KIND_PARTY || other.kind === KIND_PASSAGE || other.front !== seg.front) return NaN;
  const t = Math.tan((end ? seg.turn1 : seg.turn0) / 2);
  return t > 2 ? 2 : t < -2 ? -2 : t;
};

function wallMatOf(vp, seg, fi) {
  if (!seg.front) return vp.courtMat;
  if (vp.groundMat !== undefined && fi === 0 && !vp.raised) return vp.groundMat; // e.g. a granite ground floor
  if (vp.wallMat !== MAT_PLASTER) return vp.wallMat;
  if (!vp.raised && (fi === 0 || (fi === 1 && vp.B.rust2 && vp.stack.lv > 3))) return vp.B.rust;
  return MAT_PLASTER;
}
function wallColOf(E, seg, fi) {
  const { vp, lin } = E;
  if (!seg.front) return lin.court;
  if (!vp.raised && vp.groundMat !== undefined && fi === 0) return lin.ground;
  if (!vp.raised && vp.wallMat === MAT_PLASTER && (fi === 0 || (fi === 1 && vp.B.rust2 && vp.stack.lv > 3))) return lin.ground;
  return lin.wall;
}

/**
 * @param {Object} E emission context: `W` writer, `vp` volume plan, `level`, `lin` linear colours, `shell` and
 *   `detail` buffers (the same buffer below the relief level)
 * @param {Object} seg planned segment
 */
export function emitSegment(E, seg) {
  const { W, vp, level } = E;
  if (seg.L < 0.02 || vp.H < 0.02) return;
  W.frame(seg.ax, seg.ay, seg.tx, seg.ty, vp.base, seg.L, vp.H);
  // 64: a floodlit front (life.md 10.2), lit by the material after dark; 128 besides: a Neva front, lit after 01:00
  // in the navigation season
  const flood = seg.flood && seg.front && !vp.blank && !vp.v.nw ? 64 | (seg.flood === 2 ? 128 : 0) : 0;
  W.flagBits = seg.flag | (vp.blank ? 8 : 0) | flood;
  W.target(E.shell);
  W.cell().win();
  if (seg.kind === KIND_PASSAGE) {
    W.surf(SURF_PLAIN, MAT_PASSAGE);
    // a door to a back stair in one wall out of three (near levels; architecture.md 2.4 "passage inside")
    if (level !== LEVEL_MID && seg.L > 5 && vp.H > 2.6 && hashFloat('passage-door', vp.bid, seg.key) < 0.3) {
      const xc = seg.L * (0.35 + 0.3 * hashFloat('passage-door-x', vp.bid, seg.key));
      const d = { x0: xc - 0.5, x1: xc + 0.5, y0: 0, y1: Math.min(2.15, vp.H - 0.45) };
      wallAround(0, seg.L, 0, vp.H, [d], (xa, xb, ya, yb) => passageFace(W, E.lin.court, seg.L, xa, xb, ya, yb));
      passageDoor(E, seg, d.x0, d.x1, d.y1);
      if (level === LEVEL_RELIEF) passageFittings(E, seg, d, passageShade(seg.L));
      W.target(E.shell);
    } else {
      passageFace(W, E.lin.court, seg.L, 0, seg.L, 0, vp.H);
      if (level === LEVEL_RELIEF) passageFittings(E, seg, null, passageShade(seg.L));
    }
    return;
  }
  if (vp.passageOnly) return; // the outer walls of a carved building are drawn by the whole outline
  if (seg.kind === KIND_PARTY) return firewall(E, seg);
  // The programme of a modern class (modern/*.js) may draw the wall itself and add to it; then the present day.
  const mod = vp.mod;
  if (!(mod && mod.emit && mod.emit(E, seg))) {
    if (vp.blank || (!seg.N && !seg.open.length && (level === LEVEL_MID || !seg.under))) blankWall(E, seg);
    else if (level === LEVEL_MID) midWall(E, seg);
    else rows(E, seg);
  }
  if (mod && mod.decorate) mod.decorate(E, seg);
  if (level !== LEVEL_MID) todayDecorate(E, seg);
  W.wOff = 0;
  W.target(E.shell);
}

/**
 * A piece of a passage wall that darkens into the tunnel: the mouths take the light of the street and of the yard,
 * a few metres in gets about 0.4 of it (architecture.md 2.4: the arch reads as a dark hole with
 * the bright yard at its end). The shade is a vertex colour ramp, split where the ramp bends.
 */
function passageShade(L) {
  const D = Math.min(4, L / 2);
  return (x) => {
    const t = Math.min(1, Math.max(0, Math.min(x, L - x) / D));
    return 0.75 - 0.45 * t * t * (3 - 2 * t);
  };
}

function passageFace(W, c, L, xa, xb, ya, yb) {
  if (xb - xa < 1e-4 || yb - ya < 1e-4) return;
  const D = Math.min(4, L / 2);
  const k = passageShade(L);
  const cuts = [xa];
  for (const x of [D * 0.5, D, L - D, L - D * 0.5]) if (x > xa + 1e-3 && x < xb - 1e-3 && x > cuts[cuts.length - 1] + 1e-3) cuts.push(x);
  cuts.push(xb);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const u0 = cuts[i];
    const u1 = cuts[i + 1];
    W.col(c, k(u0));
    const a = W.vert(u0, ya, 0, 0, 0, 1, u0, ya);
    const d = W.vert(u0, yb, 0, 0, 0, 1, u0, yb);
    W.col(c, k(u1));
    const b = W.vert(u1, ya, 0, 0, 0, 1, u1, ya);
    const e = W.vert(u1, yb, 0, 0, 0, 1, u1, yb);
    W.mb.quad(a, b, e, d);
  }
}

function firewall(E, seg) {
  const { W, vp, lin } = E;
  W.surf(SURF_PLAIN, vp.colors.partyBrick ? MAT_BRICK : MAT_FIREWALL).col(lin.party);
  const open = (seg.mouths || []).map((m) => ({ x0: m.x0, x1: m.x1, y0: 0, y1: Math.max(2.4, m.h) }));
  wallAround(0, seg.L, 0, vp.H, open, (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0));
}

function blankWall(E, seg) {
  const { W, vp, lin } = E;
  const front = seg.kind === KIND_STREET || vp.allFront;
  const mat = vp.blank && vp.v.nw ? MAT_PLASTER : front ? vp.wallMat : vp.courtMat;
  W.surf(SURF_PLAIN, mat).col(front ? lin.wall : lin.court);
  const open = (seg.mouths || []).map((m) => ({ x0: m.x0, x1: m.x1, y0: 0, y1: Math.max(2.4, m.h) }));
  wallAround(0, seg.L, 0, vp.H, open, (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0));
}

/**
 * `aWin.x` of a mid-level wall: bit 0 the house has no ground floor of its own (raised); bits 1-4 the first stair
 * axis + 1 (0: none, axes 0..13; 15: the face is a strip of one stair axis, see `midStairStrips`), bits 5-7 the
 * distance to the second stair axis (0: none, 1..7). The material lights these columns all night like the stair
 * windows of the near levels (life.md 10.5), so that they do not appear and vanish at the swap between the levels.
 * @param {Object} vp volume plan @param {Object} seg planned segment @param {number} N axes drawn
 * @returns {number} 0..255
 */
export function midStairBits(vp, seg, N) {
  let bits = vp.raised ? 1 : 0;
  if (!seg.cols || vp.raised) return bits;
  let s0 = -1;
  for (let k = 0; k < N && k < seg.cols.length; k++) {
    if (seg.cols[k] !== COL_STAIR && !(seg.front && seg.cols[k] === COL_DOOR)) continue;
    if (s0 < 0) {
      if (k > 13) break;
      s0 = k;
      bits |= (k + 1) << 1;
    } else {
      if (k - s0 <= 7) bits |= (k - s0) << 5;
      break;
    }
  }
  return bits;
}

/** Value of `aWin.x` bits 1-4 that marks a strip of one stair axis cut out of a mid wall. */
export const MID_STAIR_STRIP = 15;

/**
 * The stair axes of a mid wall that `midStairBits` cannot pack (a third one and on, one past axis 13 or more than 7
 * axes after the first): the wall is cut at their edges and each strip carries `MID_STAIR_STRIP`, so that every
 * landing lit all night at the near levels is lit at the mid level too.
 * @param {Object} vp volume plan @param {Object} seg planned segment @param {number} N axes drawn
 * @param {number} bits the wall's `midStairBits` @returns {number[]} axes, ascending
 */
export function midStairStrips(vp, seg, N, bits) {
  if (!seg.cols || vp.raised) return [];
  const s0 = ((bits >> 1) & 15) - 1;
  const sd = bits >> 5;
  const out = [];
  for (let k = 0; k < N && k < seg.cols.length; k++) {
    if (seg.cols[k] !== COL_STAIR && !(seg.front && seg.cols[k] === COL_DOOR)) continue;
    if (k === s0 || (sd > 0 && k === s0 + sd)) continue;
    out.push(k);
  }
  return out;
}

function midWall(E, seg) {
  const { W, vp, lin } = E;
  const st = vp.stack;
  const rowsOf = seg.front ? vp.rowsS : vp.rowsC;
  const ref = rowsOf[Math.min(st.lv - 1, 1)] || rowsOf[0] || rowsOf.find(Boolean);
  const N = ref ? seg.N : 0;
  const topY = st.floors[st.lv - 1].y1;
  const fAvg = (topY - st.plinth) / st.lv;
  W.surf(SURF_WALL, Math.min(255, st.lv), vp.colors.frame).col(seg.front ? lin.wall : lin.court);
  let strips = [];
  let wb = 0;
  let wc = 0;
  let sBits = 0;
  if (N > 0) {
    const fl = st.floors[Math.min(st.lv - 1, 1)] || st.floors[0];
    const fh = fl.y1 - fl.y0;
    const w = Math.min(ref.w, seg.a - 0.75, seg.a * 0.56);
    W.cell((w / seg.a) * 255, ((ref.y0 - fl.y0) / fh) * 255, ((ref.y1 - fl.y0) / fh) * 255, segHash(seg));
    sBits = midStairBits(vp, seg, N);
    wb = winBits(ref.head, vp.sacral ? LIT_NEVER : LIT_HOME, seg.front ? ref.treat : T_NONE, vp.office);
    wc = vp.st.glz | (seg.shops ? 8 : 0) | (seg.front ? 16 : 0);
    W.win(sBits, wb, wc, Math.min(255, N));
    strips = midStairStrips(vp, seg, N, sBits);
  } else W.cell().win();
  const u0 = N > 0 ? -seg.m0 / seg.a : -1;
  const u1 = N > 0 ? (seg.L - seg.m0) / seg.a : -1;
  const open = seg.open.filter((o) => o.type === COL_ARCH && o.real);
  const sAt = (x) => (N > 0 ? u0 + ((u1 - u0) * x) / seg.L : -1);
  const tAt = (y) => (y - st.plinth) / fAvg;
  const face = (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0, sAt(xa), tAt(y0), sAt(xb), tAt(y1));
  if (!strips.length) {
    wallAround(0, seg.L, 0, vp.H, open, face);
    return;
  }
  // cut the faces at the edges of the extra stair axes; the strips carry their own `aWin.x`
  const stripBits = (MID_STAIR_STRIP << 1) | (sBits & 1);
  const nWin = Math.min(255, N);
  wallAround(0, seg.L, 0, vp.H, open, (xa, xb, y0, y1) => {
    let x = xa;
    for (const k of strips) {
      const sa = Math.max(x, seg.m0 + k * seg.a);
      const sb = Math.min(xb, seg.m0 + (k + 1) * seg.a);
      if (sb - sa < 1e-3) continue;
      if (sa - x > 1e-3) face(x, sa, y0, y1);
      W.win(stripBits, wb, wc, nWin);
      face(sa, sb, y0, y1);
      W.win(sBits, wb, wc, nWin);
      x = sb;
    }
    if (xb - x > 1e-3) face(x, xb, y0, y1);
  });
}

/** Stretches of a wall that stand at one depth: the risalits step forward at both near levels (flat and relief),
 * so that the swap between them does not move the wall and things hung on it (zones.js `depthAt`) stay on it. */
function depthSpans(vp, seg) {
  const N = seg.N;
  const d = vp.B.risDepth;
  if (!N || !seg.ris || !seg.front || !(d > 0)) return [{ x0: 0, x1: seg.L, k0: 0, k1: N - 1, d: 0, first: true, last: true }];
  const spans = [];
  let k0 = 0;
  for (let k = 1; k <= N; k++) {
    if (k < N && seg.ris[k] === seg.ris[k0]) continue;
    spans.push({ x0: k0 === 0 ? 0 : seg.m0 + k0 * seg.a, x1: k === N ? seg.L : seg.m0 + k * seg.a, k0, k1: k - 1, d: seg.ris[k0] ? d : 0 });
    k0 = k;
  }
  spans[0].first = true;
  spans[spans.length - 1].last = true;
  return spans;
}

function rows(E, seg) {
  const { W, vp, level, lin } = E;
  const st = vp.stack;
  const front = seg.front;
  const relief = level === LEVEL_RELIEF;
  const lv = st.lv;
  const fl = st.floors;
  const courtCor = Math.min(0.28, vp.H * 0.05);
  const wallTop = front ? (st.attic ? st.attic.y0 : st.friezeY) : vp.H - courtCor;
  const spans = depthSpans(vp, seg);
  const prev = vp.segs[seg.prev];
  const next = vp.segs[seg.next];
  for (let si = 0; si < spans.length; si++) {
    const sp = spans[si];
    W.wOff = sp.d;
    W.target(E.shell);
    const m0 = sp.first ? mitre(seg, 0, prev) : sp.d > 0 ? NaN : 0;
    const m1 = sp.last ? mitre(seg, 1, next) : sp.d > 0 ? NaN : 0;
    sp.m0 = m0;
    sp.m1 = m1;
    let start = 0;
    if (!vp.raised) {
      const gTop = lv === 1 ? wallTop : front && st.beltA ? st.beltA.y0 : fl[0].y1;
      groundBand(E, seg, sp, gTop);
      if (front && st.beltA && lv > 1) beltCourse(E, seg, sp, st.beltA.y0, st.beltA.y1, m0, m1);
      start = 1;
    }
    if (seg.under && !vp.raised) {
      // under an overhang only the ground floor shows; the rest of this wall is inside the house, but for a strip
      // beside a narrow overhang, which is painted like the front
      W.surf(SURF_PLAIN, vp.wallMat).col(lin.wall).cell().win();
      W.face(sp.x0, fl[0].y1, sp.x1, vp.H, 0);
      continue;
    }
    for (let i = start; i < lv; i++) floorRow(E, seg, sp, i, fl[i].y0, i === lv - 1 ? wallTop : fl[i].y1);
    W.target(E.shell);
    W.cell().win();
    if (front) {
      if (st.attic) {
        W.surf(SURF_PLAIN, wallMatOf(vp, seg, lv - 1)).col(lin.wall);
        // (the blind band under the cornice is where its soot and its drips show most)
        if (relief) wear(W, sp.x0, sp.x1, st.friezeY, [], true);
        W.face(sp.x0, st.attic.y0, sp.x1, st.friezeY, 0);
        W.cell().win();
      }
      crownCornice(E, seg, sp, m0, m1);
    } else courtCornice(E, seg, sp, wallTop, m0, m1);
    // The cheeks of a risalit.
    if (sp.d > 0) {
      W.wOff = 0;
      W.surf(SURF_PLAIN, MAT_PLASTER).col(lin.wall, 0.85);
      W.side(sp.x0, 0, wallTop, 0, sp.d, -1);
      W.side(sp.x1, 0, wallTop, 0, sp.d, 1);
      W.wOff = sp.d;
    }
    if (relief && front) pilasters(E, seg, sp, wallTop);
  }
  W.wOff = 0;
  if (front) {
    for (const b of seg.balc) balcony(E, seg, b);
    for (const b of seg.bays) bayWindow(E, seg, b, emitBayFace);
  }
}

/** Emit the floors of one face of a bay window: `face` is a pseudo segment in the bay's own frame. */
function emitBayFace(E, face, f0, f1) {
  const { W, vp } = E;
  const fl = vp.stack.floors;
  const sp = { x0: 0, x1: face.L, k0: 0, k1: face.N - 1, d: 0 };
  for (let i = f0; i <= f1; i++) floorRow(E, face, sp, i, fl[i].y0, fl[i].y1);
  W.target(E.shell);
}

function panelParams(E, seg, win, fi, ya) {
  const { W, vp } = E;
  const glz = win.glz !== undefined ? win.glz : win.stair ? GLZ_STAIR : vp.st.glz;
  const flags = (seg.front && vp.B.beltSill && fi > 0 && !win.door ? 1 : 0) | (win.door ? 2 : 0) | (seg.front ? 0 : 4);
  W.cell(((win.x1 - win.x0) / seg.a) * 255, (win.y0 - ya) / 0.04, (win.y1 - ya) / 0.04, segHash(seg));
  W.win(fi, winBits(win.head, win.lit, win.treat, vp.office), glz | (flags << 3), seg.a / 0.02);
}

/**
 * What stands over and beside a piece of wall, for the dirt the rain leaves there (material.js `facWear`), written
 * into the parameters of `SURF_PLAIN`: `aCell` = start of the piece along the wall modulo 5.12 m in 2 cm, its width
 * in 2 cm, its top modulo 10.24 m in 4 cm, and bits: 1 a window sill is its top edge, 2 a ledge (belt, cornice) is,
 * 4 and 8 a window stands at its left and right side, 16 a pier of the ground floor in a courtyard, where cable
 * boxes hang (wear.js `facFittings`), 32 a pier of the ground floor of a street front off the parade streets, where
 * notices are pasted (wear.js `facNotices`, on the yard piers too); `aWin.x` = the height of the sills of those windows
 * like the top. All zero: nothing is known, no streaks.
 */
function wear(W, xa, xb, y1, wins, ledge, place = 0) {
  let bits = (ledge ? 2 : 0) | place;
  let sill = 0;
  for (const w of wins) {
    if (Math.abs(w.y0 - y1) < 2e-3 && Math.abs(w.x0 - xa) < 0.02) bits |= 1;
    if (xb - xa > 5) continue;
    if (Math.abs(w.x1 - xa) < 0.02) {
      bits |= 4;
      sill = w.y0;
    } else if (Math.abs(w.x0 - xb) < 0.02) {
      bits |= 8;
      sill = w.y0;
    }
  }
  W.cell((xa % 5.12) / 0.02, Math.min(255, (xb - xa) / 0.02), (y1 % 10.24) / 0.04, bits).win((sill % 10.24) / 0.04);
}

function floorRow(E, seg, sp, fi, ya, yb) {
  const { W, vp, level } = E;
  const mat = wallMatOf(vp, seg, fi);
  const col = wallColOf(E, seg, fi);
  W.target(E.shell);
  if (level === LEVEL_RELIEF) {
    const wins = [];
    for (let k = sp.k0; k <= sp.k1; k++) {
      if (seg.bayAt && seg.bayAt(fi, k)) continue;
      const w = windowAt(vp, seg, k, fi);
      if (w) {
        w.k = k;
        wins.push(w);
      }
    }
    W.surf(SURF_PLAIN, mat).col(col).cell().win();
    const ledge = fi === vp.stack.lv - 1;
    wallAround(sp.x0, sp.x1, ya, yb, wins, (xa, xb, y0, y1) => {
      // the piece over a window carries on the wash of the sill of the window above it, across the line of the floor
      let over = null;
      if (!ledge && !seg.bay && y1 > yb - 1e-3 && y0 > ya + 1e-3) {
        for (const w of wins) {
          if (Math.abs(w.x0 - xa) > 0.02 || (seg.bayAt && seg.bayAt(fi + 1, w.k))) continue;
          const up = windowAt(vp, seg, w.k, fi + 1);
          if (up && !up.door && Math.abs(up.x0 - xa) < 0.25 && up.y0 > y1 && up.y0 - y1 < 1.6) over = up;
        }
      }
      if (over) wear(W, xa, xb, over.y0, [{ x0: xa, x1: xb, y0: over.y0 }], false);
      else wear(W, xa, xb, y1, wins, ledge && y1 > yb - 1e-3);
      W.face(xa, y0, xb, y1, 0);
    });
    W.cell().win();
    for (const w of wins) windowRelief(E, seg, w, fi, ya, yb);
    if (seg.front && vp.B.beltSill && fi > 0 && wins.length) sillBelt(E, seg, sp, wins[0].door ? vp.rowsS[fi].y0 : wins[0].y0);
    W.target(E.shell);
    return;
  }
  // Flat: runs of equal windows become one panel each.
  let x = sp.x0;
  let run = null;
  const flush = (xEnd) => {
    if (run) {
      const xa = seg.m0 + run.k0 * seg.a;
      const xb = seg.m0 + (run.k1 + 1) * seg.a;
      if (xa - x > 1e-3) plain(xa);
      W.surf(SURF_PANEL, mat, vp.colors.frame).col(col);
      panelParams(E, seg, run.w, fi, ya);
      W.face(xa, ya, xb, yb, 0, run.k0, 0, run.k1 + 1, yb - ya);
      x = xb;
      run = null;
    }
    if (xEnd !== undefined && xEnd - x > 1e-3) plain(xEnd);
  };
  const plain = (xb) => {
    W.surf(SURF_PLAIN, mat).col(col).cell().win();
    W.face(x, ya, xb, yb, 0);
    x = xb;
  };
  for (let k = sp.k0; k <= sp.k1; k++) {
    const w = seg.bayAt && seg.bayAt(fi, k) ? null : windowAt(vp, seg, k, fi);
    if (!w) {
      flush();
      continue;
    }
    if (run && run.k1 === k - 1 && Math.abs(run.w.y0 - w.y0) < 1e-3 && Math.abs(run.w.y1 - w.y1) < 1e-3 && run.w.treat === w.treat && run.w.lit === w.lit &&
      Math.abs(run.w.x1 - run.w.x0 - (w.x1 - w.x0)) < 1e-3 && run.w.glz === w.glz) run.k1 = k;
    else {
      flush();
      run = { k0: k, k1: k, w };
    }
  }
  flush(sp.x1);
}

function groundBand(E, seg, sp, gTop) {
  const { W, vp, level, lin } = E;
  const st = vp.stack;
  const front = seg.front;
  const relief = level === LEVEL_RELIEF;
  const mat = wallMatOf(vp, seg, 0);
  const col = wallColOf(E, seg, 0);
  const plinth = Math.min(front ? st.plinth : Math.min(st.plinth, 0.5), gTop);
  const plinthCol = front ? lin.plinth : lin.courtPlinth;
  const opens = [];
  for (const o of seg.open) {
    if (o.x1 <= sp.x0 + 1e-3 || o.x0 >= sp.x1 - 1e-3) continue;
    opens.push({ x0: Math.max(o.x0, sp.x0), x1: Math.min(o.x1, sp.x1), y0: o.y0, y1: Math.min(o.y1, gTop - 0.05), o });
  }
  const wins = [];
  for (let k = sp.k0; k <= sp.k1; k++) {
    if (seg.cols[k] !== COL_WIN) continue;
    const w = windowAt(vp, seg, k, 0);
    if (w) {
      w.k = k;
      w.y1 = Math.min(w.y1, gTop - 0.1);
      wins.push(w);
    }
  }
  // Wall pieces: stone up to the top of the plinth, the ground floor finish above.
  const paint = (xa, xb, y0, y1) => {
    if (!relief && y0 < plinth - 1e-3) {
      W.surf(SURF_STONE, front ? 0 : 1).col(plinthCol);
      W.face(xa, y0, xb, Math.min(y1, plinth), 0);
      if (y1 <= plinth + 1e-3) return;
      y0 = plinth;
    }
    W.surf(SURF_PLAIN, mat).col(col);
    // (a belt runs over the ground floor of a street front only: a yard wall goes on without a ledge)
    // (a pier that stands from the pavement to the top of the ground floor: cable boxes in a yard, pasted notices on both sides)
    const pier = y0 < 0.05 && y1 > gTop - 1e-3;
    if (relief) wear(W, xa, xb, y1, sills, ((front && st.beltA) || st.lv === 1) && y1 > gTop - 1e-3, !pier ? 0 : !front ? 16 : seg.kind === KIND_STREET && !seg.tierA && !vp.sacral && !vp.palace ? 32 : 0);
    W.face(xa, y0, xb, y1, 0);
    if (relief) W.cell().win();
  };
  // openings with a sill that drips on the wall
  const sills = wins.concat(opens.filter((o) => o.o.type === COL_SHOP));
  W.target(E.shell);
  W.cell().win();
  if (relief) {
    const all = opens.concat(wins).sort((a, b) => a.x0 - b.x0);
    wallAround(sp.x0, sp.x1, 0, gTop, all, paint);
    plinthSlab(E, seg, sp, plinth, plinthCol, all);
    for (const w of wins) windowRelief(E, seg, w, 0, st.plinth, gTop);
    for (const op of opens) {
      const o = op.o;
      if (o.type === COL_DOOR || o.type === COL_SHOPDOOR) doorRelief(E, seg, op, gTop);
      else if (o.type === COL_ARCH) archRelief(E, seg, op, gTop);
      else if (o.type === COL_SHOP) shopRelief(E, seg, op, gTop);
    }
    W.target(E.shell);
    return;
  }
  // Flat: panels over runs of windows, real holes for the rest.
  let x = sp.x0;
  let run = null;
  let oi = 0;
  const upTo = (xb) => {
    // wall from x to xb, around the openings that lie there
    const here = [];
    while (oi < opens.length && opens[oi].x0 < xb - 1e-3) here.push(opens[oi++]);
    W.cell().win();
    wallAround(x, xb, 0, gTop, here, paint);
    for (const op of here) flatOpening(E, seg, op);
    W.target(E.shell);
    x = xb;
  };
  const flush = () => {
    if (!run) return;
    const xa = seg.m0 + run.k0 * seg.a;
    const xb = seg.m0 + (run.k1 + 1) * seg.a;
    if (xa - x > 1e-3) upTo(xa);
    W.surf(SURF_STONE, front ? 0 : 1).col(plinthCol).cell().win();
    W.face(xa, 0, xb, plinth, 0);
    W.surf(SURF_PANEL, mat, vp.colors.frame).col(col);
    panelParams(E, seg, run.w, 0, plinth);
    W.face(xa, plinth, xb, gTop, 0, run.k0, 0, run.k1 + 1, gTop - plinth);
    x = xb;
    run = null;
  };
  for (const w of wins) {
    if (run && run.k1 === w.k - 1) run.k1 = w.k;
    else {
      flush();
      run = { k0: w.k, k1: w.k, w };
    }
  }
  flush();
  if (sp.x1 - x > 1e-3) upTo(sp.x1);
}

export { KIND_COURT, SURF_WINDOW, SURF_DOOR, SURF_TRIM, TRIM_PLAIN, TRIM_PANEL, GLZ_SHOP, LIT_SHOP, HEAD_FLAT, MAT_COURT };
