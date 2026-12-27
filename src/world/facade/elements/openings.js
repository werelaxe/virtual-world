/**
 * Ground floor openings: front doors in their recesses, carriage arches with gates, shop windows and shop
 * doors (docs/style/architecture.md 2.4). `flatOpening` is the cheap version for the flat level: the same
 * holes, filled in the wall plane.
 */
import { SURF_WINDOW, SURF_PLAIN, SURF_TRIM, SURF_STONE, SURF_DOOR, SURF_CUT, SURF_IRON, SURF_METAL, TRIM_PLAIN, TRIM_MOULD } from '../writer.js';
import { MAT_PLASTER, MAT_PASSAGE, GLZ_SHOP, HEAD_FLAT } from '../styles.js';
import { COL_DOOR, COL_ARCH, COL_SHOP, COL_SHOPDOOR, LIT_SHOP } from '../plan.js';
import { SHOP_DOOR_RECESS, SHOP_GLASS_RECESS } from '../trades.js';
import { IRON } from '../colors.js';
import { sheetLeaf } from './modern.js';
import { jambs } from './window.js';
import { LEAF_STEEL } from '../modern/consts.js';

const segHash = (seg) => (seg.key * 37 + 11) & 255;
const IRON_LIN = IRON.map((v) => Math.round(Math.pow(v / 255, 2.2) * 255));
const STEP = [96, 94, 88];

/** Door variants of `SURF_DOOR` (`aCell.x`): 0..5 panelled double doors, 6 glazed shop door, 7 plain back door, 8 plank gate, 9 iron gate. */
export const DOOR_SHOP = 6;
export const DOOR_BACK = 7;
export const DOOR_GATE = 8;

function reveals(E, x0, x1, y0, y1, depth, col, shade) {
  const { W } = E;
  W.target(E.detail);
  W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(col, shade);
  W.side(x0, y0, y1, -depth, 0, 1);
  W.side(x1, y0, y1, -depth, 0, -1);
  W.flat(x0, x1, y1, -depth, 0, -1);
}

function doorLeaf(E, seg, op, w, variant) {
  // Steel, garage, shutter and glazed doors of the modern kinds and the present day (elements/modern.js).
  if (op.o && op.o.leaf >= 10 && sheetLeaf(E, seg, op, w, op.o.leaf)) return;
  const { W, vp, lin } = E;
  const { x0, x1, y0, y1 } = op;
  W.target(E.shell);
  W.surf(SURF_DOOR, 0, vp.colors.frame).col(variant === DOOR_BACK ? [40, 36, 33] : lin.door);
  W.cell(variant, (x1 - x0) / 0.02, (y1 - y0) / 0.04, (segHash(seg) + Math.round(x0 * 7)) & 255).win(tenantOf(op.o), variant === DOOR_SHOP ? LIT_SHOP << 2 : 0, 0, tradeByte(op.o));
  W.face(x0, y0, x1, y1, w, 0, 0, 1, 1);
}

/** `aWin.x` of a shop window or door: the tenant (0 unknown). `aWin.w`: the trade + the window's place in its row * 16. */
const tenantOf = (o) => (o && o.tenant) || 0;
const tradeByte = (o) => (o && o.tenant ? (o.trade & 15) | ((o.nth & 15) << 4) : 0);

/**
 * A door to a back stair in a side wall of a carriage passage (architecture.md 2.4, "passage inside": doors to
 * the stairs p = 0.3): a steel door with an intercom in a shallow reveal of the passage plaster. The caller
 * leaves the hole in the wall.
 */
export function passageDoor(E, seg, x0, x1, y1) {
  const { W, lin } = E;
  W.target(E.detail);
  W.surf(SURF_PLAIN, MAT_PASSAGE).cell().win().col(lin.court, 0.7);
  W.side(x0, 0, y1, -0.14, 0, 1);
  W.side(x1, 0, y1, -0.14, 0, -1);
  W.flat(x0, x1, y1, -0.14, 0, -1);
  doorLeaf(E, seg, { x0, x1, y0: 0, y1, o: { leaf: LEAF_STEEL } }, -0.14, DOOR_BACK);
}

export function doorRelief(E, seg, op, gTop) {
  const { W, vp, lin } = E;
  const o = op.o;
  const { x0, x1, y0, y1 } = op;
  const shop = o.type === COL_SHOPDOOR;
  const depth = shop ? SHOP_DOOR_RECESS : o.back ? 0.12 : 0.32;
  const wallCol = seg.front ? (vp.wallMat === MAT_PLASTER ? lin.ground : lin.wall) : lin.court;
  reveals(E, x0, x1, y0, y1, depth, wallCol, 0.7);
  W.surf(SURF_STONE, 1).col(STEP);
  W.flat(x0, x1, y0, -depth, 0, 1);
  doorLeaf(E, seg, op, -depth, shop ? DOOR_SHOP : o.back ? DOOR_BACK : vp.B.doorVar);
  if (o.head !== HEAD_FLAT && o.rise > 0.1) {
    W.surf(SURF_CUT, MAT_PLASTER).col(wallCol).cell(o.head, 1, (x1 - x0) / 0.02, o.rise / 0.02).win();
    W.face(x0, y1 - o.rise, x1, y1, 0, 0, 0, 1, 1);
  }
  // The step out on the pavement.
  W.target(E.detail);
  W.surf(SURF_STONE, 1).cell().win().col(STEP);
  W.box(x0 - 0.12, x1 + 0.12, 0, y0, 0, 0.3, 1 | 2 | 4 | 8);
  if (shop || o.back || !seg.front) return;
  // Portal: a moulded band, and over it either a shelf on consoles or an iron canopy.
  const bw = 0.16;
  W.surf(SURF_TRIM).cell(TRIM_MOULD).col(lin.trim);
  jambs(W, x0, x1, y0, y1, bw, 0.05, TRIM_MOULD);
  if (o.head === HEAD_FLAT) {
    W.box(x0 - bw, x1 + bw, y1, y1 + bw, 0, 0.05, 8);
    W.face(x0 - bw, y1, x1 + bw, y1 + bw, 0.05, 0, 0, x1 - x0 + 2 * bw, bw);
  }
  const room = gTop - (y1 + bw);
  if (vp.B.canopy && room > 0.1) {
    const cy = y1 + bw + 0.02;
    const out = 0.9;
    W.surf(SURF_METAL).cell().col([70, 74, 76]);
    W.quad([x0 - 0.25, cy, out, x1 + 0.25, cy, out, x1 + 0.25, cy + 0.18, 0, x0 - 0.25, cy + 0.18, 0], [0, out, 0.18]);
    W.quad([x0 - 0.25, cy + 0.18, 0, x1 + 0.25, cy + 0.18, 0, x1 + 0.25, cy, out, x0 - 0.25, cy, out], [0, -out, -0.18]);
    W.surf(SURF_IRON).cell(4).col(IRON_LIN);
    for (const u of [x0 - 0.2, x1 + 0.2]) {
      W.quad([u, cy - 0.55, 0, u, cy - 0.55, out, u, cy, out, u, cy, 0], [-1, 0, 0], [0, 0, out, 0, out, 0.55, 0, 0.55]);
      W.quad([u, cy - 0.55, out, u, cy - 0.55, 0, u, cy, 0, u, cy, out], [1, 0, 0], [out, 0, 0, 0, 0, 0.55, out, 0.55]);
    }
  } else if (room > 0.3 && vp.B.doorVar % 2 === 0) {
    const sy = y1 + bw + 0.05;
    const sh = Math.min(0.2, room - 0.1);
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
    W.extrude([0.03, sy, 0.14, sy + sh * 0.5, 0.24, sy + sh * 0.6, 0.24, sy + sh, 0, sy + sh + 0.02], x0 - bw - 0.14, x1 + bw + 0.14, NaN, NaN);
    W.box(x0 - bw - 0.1, x0 - bw + 0.04, sy - 0.32, sy, 0, 0.14, 1 | 2 | 4 | 16);
    W.box(x1 + bw - 0.04, x1 + bw + 0.1, sy - 0.32, sy, 0, 0.14, 1 | 2 | 4 | 16);
  }
}

export function archRelief(E, seg, op, gTop) {
  const { W, vp, lin } = E;
  const o = op.o;
  const { x0, x1, y1 } = op;
  const wd = x1 - x0;
  const rise = Math.min(o.rise || 0, y1 - 1.9);
  const front = seg.front && seg.kind === 1;
  const wallCol = front ? (vp.wallMat === MAT_PLASTER ? lin.ground : lin.wall) : lin.court;
  const mat = front && vp.wallMat === MAT_PLASTER ? vp.B.rust : front ? vp.wallMat : vp.courtMat;
  W.target(E.shell);
  if (rise > 0.1) {
    W.surf(SURF_CUT, mat).col(wallCol).cell(o.head, front ? 1 : 0, wd / 0.02, rise / 0.02).win();
    W.face(x0, y1 - rise, x1, y1, 0, 0, 0, 1, 1);
  }
  // where the front is drawn a little before the wall of the plan, the jambs close the slit to the passage behind it
  if (o.real && o.gap > 0.03) {
    reveals(E, x0, x1, 0, y1, o.gap + 0.05, wallCol, 0.62);
    W.target(E.shell);
  }
  if (!o.real) {
    const depth = 0.42;
    reveals(E, x0, x1, 0, y1, depth, wallCol, 0.62);
    doorLeaf(E, seg, { x0, x1, y0: 0, y1 }, -depth, DOOR_GATE + (vp.B.orn & 1));
  } else if (front && vp.B.gate === 0 && wd > 2) {
    // Open gate leaves folded back against the passage walls.
    const leaf = Math.min(wd / 2, 1.7);
    const top = y1 - rise - 0.05;
    W.target(E.detail);
    W.surf(SURF_IRON).cell(5).win().col(IRON_LIN);
    for (const [u, dir] of [[x0 + 0.07, 1], [x1 - 0.07, -1]]) {
      const a = [u, 0.08, -0.35 - leaf, u, 0.08, -0.35, u, top, -0.35, u, top, -0.35 - leaf];
      const b = [u, 0.08, -0.35, u, 0.08, -0.35 - leaf, u, top, -0.35 - leaf, u, top, -0.35];
      W.quad(dir > 0 ? b : a, [dir, 0, 0], dir > 0 ? [leaf, 0, 0, 0, 0, top, leaf, top] : [0, 0, leaf, 0, leaf, top, 0, top]);
      W.quad(dir > 0 ? a : b, [-dir, 0, 0], dir > 0 ? [0, 0, leaf, 0, leaf, top, 0, top] : [leaf, 0, 0, 0, 0, top, leaf, top]);
    }
  }
  if (!front) return;
  // Keystone and the wheel guards at the jambs.
  W.target(E.detail);
  W.cell().win();
  if (rise > 0.1 && gTop - y1 > 0.12) {
    const xm = (x0 + x1) / 2;
    const kh = Math.min(0.45, gTop - y1 + 0.2);
    W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim);
    W.quad([xm - 0.13, y1 - 0.2, 0.1, xm + 0.13, y1 - 0.2, 0.1, xm + 0.2, y1 - 0.2 + kh, 0.1, xm - 0.2, y1 - 0.2 + kh, 0.1], [0, 0, 1]);
    W.col(lin.trim, 0.8);
    W.quad([xm - 0.13, y1 - 0.2, 0, xm - 0.13, y1 - 0.2, 0.1, xm - 0.2, y1 - 0.2 + kh, 0.1, xm - 0.2, y1 - 0.2 + kh, 0], [-1, 0, 0]);
    W.quad([xm + 0.13, y1 - 0.2, 0.1, xm + 0.13, y1 - 0.2, 0, xm + 0.2, y1 - 0.2 + kh, 0, xm + 0.2, y1 - 0.2 + kh, 0.1], [1, 0, 0]);
  }
  W.surf(SURF_STONE, 2).col([88, 86, 82]);
  W.box(x0 - 0.04, x0 + 0.2, 0, 0.55, 0, 0.22, 1 | 2 | 4 | 8);
  W.box(x1 - 0.2, x1 + 0.04, 0, 0.55, 0, 0.22, 1 | 2 | 4 | 8);
}

function shopGlass(E, seg, op, w) {
  const { W, vp, lin } = E;
  const { x0, x1, y0, y1 } = op;
  W.target(E.shell);
  W.surf(SURF_WINDOW, 0, vp.colors.frame).col(lin.wall);
  W.cell((x1 - x0) / 0.02, (y1 - y0) / 0.04, Math.round(x0 * 3) & 255, segHash(seg)).win(tenantOf(op.o), LIT_SHOP << 2, GLZ_SHOP, tradeByte(op.o));
  W.face(x0, y0, x1, y1, w, 0, 0, 1, 1);
}

export function shopRelief(E, seg, op) {
  const { W, vp, lin } = E;
  const { x0, x1, y0, y1 } = op;
  const wallCol = vp.wallMat === MAT_PLASTER ? lin.ground : lin.wall;
  reveals(E, x0, x1, y0, y1, SHOP_GLASS_RECESS, wallCol, 0.68);
  shopGlass(E, seg, op, -SHOP_GLASS_RECESS);
  W.target(E.detail);
  W.surf(SURF_STONE, 1).cell().win().col(lin.plinth, 1.05);
  W.box(x0 - 0.05, x1 + 0.05, y0 - 0.07, y0, -SHOP_GLASS_RECESS, 0.09, 1 | 8 | 16);
}

/** The opening filled in the wall plane (flat level). */
export function flatOpening(E, seg, op) {
  const { W, vp, lin } = E;
  const o = op.o;
  const { x0, x1, y0, y1 } = op;
  const front = seg.front && seg.kind === 1;
  const wallCol = front ? (vp.wallMat === MAT_PLASTER ? lin.ground : lin.wall) : lin.court;
  if (o.type === COL_SHOP) return shopGlass(E, seg, op, 0);
  if (o.type === COL_DOOR || o.type === COL_SHOPDOOR) {
    doorLeaf(E, seg, op, 0, o.type === COL_SHOPDOOR ? DOOR_SHOP : o.back ? DOOR_BACK : vp.B.doorVar);
    return;
  }
  if (o.type === COL_ARCH) {
    const rise = Math.min(o.rise || 0, y1 - 1.9);
    if (!o.real) doorLeaf(E, seg, { x0, x1, y0: 0, y1: y1 - Math.max(0, rise) }, 0, DOOR_GATE + (vp.B.orn & 1));
    if (rise > 0.1) {
      W.target(E.shell);
      // Behind the arched head of a closed arch there is the gate, so paint the hole dark instead of cutting it.
      W.surf(SURF_CUT, front && vp.wallMat === MAT_PLASTER ? vp.B.rust : MAT_PASSAGE).col(wallCol).cell(o.head, front ? 1 : 0, (x1 - x0) / 0.02, rise / 0.02).win(o.real ? 0 : 1);
      W.face(x0, y1 - rise, x1, y1, 0, 0, 0, 1, 1);
    }
  }
}

export { COL_DOOR, COL_ARCH, COL_SHOP };
