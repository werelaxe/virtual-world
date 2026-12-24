/**
 * Elements of the buildings after 1917 and of the utility and industrial kinds (docs/style/architecture.md
 * 3.9-3.15, 4, 5.5): steel doors and garage doors, louvres, canopy slabs, panel joints, pilaster strips and
 * bands, round stair towers, fins, Soviet and contemporary balconies and loggias, the mouth of a parking ramp.
 * Everything is drawn in the frame of the current wall (see writer.js); colours are linear bytes.
 */
import { SURF_PLAIN, SURF_WINDOW, SURF_METAL, SURF_IRON, SURF_DOOR, SURF_STONE, SURF_CUT } from '../writer.js';
import { MAT_PLASTER, MAT_SHEET, MAT_SILICATE, MAT_BRICK, GLZ_PLASTIC, GLZ_GRID, GLZ_SHOP, GLZ_T } from '../styles.js';
import { srgbToLinearByte, hexToRgb } from '../../palette.js';
import { hashFloat } from '../../../core/rng.js';
import {
  SURF_SHEET, SHEET_DOOR, SHEET_RIBS, SHEET_PANEL, SHEET_GARAGE, SHEET_SHUTTER, SHEET_SECTIONAL, MARK_INTERCOM,
  LEAF_STEEL, LEAF_STEEL_PLAIN, LEAF_GARAGE, LEAF_SHUTTER, LEAF_SECTIONAL, LEAF_GLASS, LEAF_OPEN, LIT_HOME, LIT_NEVER, LIT_SHOP,
  MAT_PANEL_PAINT,
} from '../modern/consts.js';

/** Linear bytes of `#rrggbb` or sRGB bytes. */
export const lin = (c) => {
  const v = typeof c === 'string' ? hexToRgb(c) : c;
  return [srgbToLinearByte(v[0]), srgbToLinearByte(v[1]), srgbToLinearByte(v[2])];
};
const segHash = (seg) => (seg.key * 37 + 11) & 255;
const winBits = (head, lit, treat, office = false) => (head & 3) | ((lit & 3) << 2) | ((treat & 7) << 4) | (office && (lit & 3) === 0 ? 128 : 0);

const SLAB = lin('#a9a7a0');
const STEEL = lin('#5d6164');
const TUBE = lin('#3a3d3f');
const STEP = lin('#8e8b84');
/** Soviet balcony screens (5.5): pale blue, pale green, pale yellow, grey, brick red. */
export const SCREENS = ['#9fb7c6', '#a9c0a6', '#d9cf9a', '#c9c7bf', '#b86f55'].map(lin);
/** Loggia parapets of the 1970s blocks (3.12): white, pale blue, ochre, brick red. */
export const PARAPETS = ['#e3e1d9', '#a9c3d3', '#cfa25a', '#a85a45'].map(lin);
/** Steel doors (5.5 and 7): modern grey, brown, dark green, maroon, black. */
export const STEEL_DOORS = ['#6f7275', '#5b4a40', '#3d4a3f', '#5a2f2b', '#2d2e2f', '#6f7275'].map(lin);

/**
 * A quad of `SURF_SHEET` in the wall plane at depth `w`.
 * @param {number} pattern `SHEET_*` @param {number} marks `MARK_*` bits @param {number[]} col linear colour
 */
export function sheet(E, x0, y0, x1, y1, w, pattern, marks, col, hash = 0) {
  const { W } = E;
  if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
  W.surf(SURF_SHEET).col(col);
  W.cell(pattern, marks, Math.min(255, (x1 - x0) / 0.02), Math.min(255, (y1 - y0) / 0.04)).win(hash & 255, 0, 0, 0);
  W.face(x0, y0, x1, y1, w, 0, 0, 1, 1);
}

/** The same on a side face at `u` (facing -u when `dir` < 0), from depth `w0` to `w1`. */
export function sheetSide(E, u, y0, y1, w0, w1, dir, pattern, marks, col) {
  const { W } = E;
  const lo = Math.min(w0, w1);
  const hi = Math.max(w0, w1);
  if (hi - lo < 0.02 || y1 - y0 < 0.02) return;
  W.surf(SURF_SHEET).col(col).cell(pattern, marks, Math.min(255, (hi - lo) / 0.02), Math.min(255, (y1 - y0) / 0.04)).win();
  if (dir < 0) W.quad([u, y0, lo, u, y0, hi, u, y1, hi, u, y1, lo], [-1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  else W.quad([u, y0, hi, u, y0, lo, u, y1, lo, u, y1, hi], [1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
}

/**
 * A door leaf of the modern kinds (`o.leaf` >= 10), in place of the panelled leaf of `openings.js`.
 * @returns {boolean} true when drawn
 */
export function sheetLeaf(E, seg, op, w, leaf) {
  const { W } = E;
  const o = op.o || op;
  const { x0, x1, y0, y1 } = op;
  const h = (segHash(seg) + Math.round(x0 * 7)) & 255;
  const col = o.leafCol || STEEL_DOORS[h % STEEL_DOORS.length];
  W.target(E.shell);
  if (leaf === LEAF_STEEL || leaf === LEAF_STEEL_PLAIN) {
    sheet(E, x0, y0, x1, y1, w, SHEET_DOOR, (leaf === LEAF_STEEL ? MARK_INTERCOM : 0) | (o.marks || 0), col, h);
  } else if (leaf === LEAF_GARAGE) sheet(E, x0, y0, x1, y1, w, SHEET_GARAGE, o.marks || 0, col, h);
  else if (leaf === LEAF_SHUTTER) sheet(E, x0, y0, x1, y1, w, SHEET_SHUTTER, o.marks || 0, o.leafCol || lin('#a3a5a4'), h);
  else if (leaf === LEAF_SECTIONAL) sheet(E, x0, y0, x1, y1, w, SHEET_SECTIONAL, o.marks || 0, o.leafCol || lin('#d9d8d2'), h);
  else if (leaf === LEAF_GLASS) {
    W.surf(SURF_DOOR, 0, 2).col(lin('#2b2d2f'));
    W.cell(6, (x1 - x0) / 0.02, (y1 - y0) / 0.04, h).win((op.o && op.o.tenant) || 0, LIT_SHOP << 2, 0, op.o && op.o.tenant ? (op.o.trade & 15) | ((op.o.nth & 15) << 4) : 0);
    W.face(x0, y0, x1, y1, w, 0, 0, 1, 1);
  } else if (leaf !== LEAF_OPEN) return false;
  return true;
}

/**
 * A concrete canopy slab over a door: `depth` out of the wall at height `y`, with two thin steel posts at relief.
 */
export function canopy(E, x0, x1, y, depth, thick = 0.12, posts = true, col = SLAB) {
  const { W, level } = E;
  W.target(E.shell);
  W.surf(SURF_PLAIN, MAT_PANEL_PAINT).cell().win().col(col);
  W.box(x0, x1, y, y + thick, 0, depth, 1 | 2 | 4 | 8 | 16);
  if (posts && level === 2 && y > 1.6) {
    W.target(E.detail);
    W.surf(SURF_METAL).cell().win().col(TUBE);
    const p = 0.045;
    for (const u of [x0 + 0.12, x1 - 0.12]) W.box(u - p, u + p, 0, y, depth - 0.16, depth - 0.07, 1 | 2 | 4);
    W.target(E.shell);
  }
}

/** Steps and a landing in front of an entrance door whose sill is `y0` above the pavement. */
export function landing(E, x0, x1, y0, depth = 1.2) {
  const { W } = E;
  if (y0 < 0.08) return;
  W.target(E.shell);
  W.surf(SURF_STONE, 1).cell().win().col(STEP);
  W.box(x0, x1, 0, y0, 0, depth, 1 | 2 | 4 | 8);
}

/**
 * Joints of a large-panel wall: vertical lines at `xs`, horizontal lines at `ys` (dark, with the lighter sealant
 * at their edges), standing 1.5 cm proud. Relief level only.
 */
export function panelJoints(E, x0, x1, y0, y1, xs, ys, col) {
  const { W } = E;
  W.target(E.detail);
  W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(col);
  const hw = 0.016;
  for (const x of xs) if (x > x0 + 0.05 && x < x1 - 0.05) W.face(x - hw, y0, x + hw, y1, 0.012);
  for (const y of ys) if (y > y0 + 0.05 && y < y1 - 0.05) W.face(x0, y - hw, x1, y + hw, 0.013);
  W.target(E.shell);
}

/** Vertical strips standing out of the wall (lesenes, frame columns, giant pilasters). */
export function strips(E, xs, width, y0, y1, proj, col, mat = MAT_PLASTER, code = SURF_PLAIN) {
  const { W } = E;
  if (y1 - y0 < 0.2) return;
  W.target(E.shell);
  W.surf(code, mat).cell().win().col(col);
  const hw = width / 2;
  for (const x of xs) W.box(x - hw, x + hw, y0, y1, 0, proj, 1 | 2 | 4 | 8);
}

/** A horizontal band standing out of the wall (slab edges, spandrels, fascias). */
export function band(E, x0, x1, y0, y1, proj, col, mat = MAT_PLASTER, mask = 1 | 2 | 4 | 8 | 16, code = SURF_PLAIN) {
  const { W } = E;
  if (x1 - x0 < 0.05 || y1 - y0 < 0.01) return;
  W.target(E.shell);
  W.surf(code, mat).cell().win().col(col);
  W.box(x0, x1, y0, y1, 0, proj, mask);
}

/** Thin vertical fins (aluminium or concrete) between windows. */
export function fins(E, xs, y0, y1, depth, col) {
  const { W } = E;
  W.target(E.detail);
  W.surf(SURF_METAL).cell().win().col(col);
  for (const x of xs) W.box(x - 0.04, x + 0.04, y0, y1, 0, depth, 1 | 2 | 4 | 8 | 16);
  W.target(E.shell);
}

/**
 * Half a cylinder standing out of the wall: the round stair tower of a constructivist house (3.9), centred at
 * `xc`, radius `r`, from `y0` to `y1`, with a glazed strip on its face from `g0` to `g1` (null: none).
 */
export function roundTower(E, seg, xc, r, y0, y1, col, mat, glass) {
  const { W, vp } = E;
  const n = E.level === 2 ? 10 : 6;
  W.target(E.shell);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (i / n);
    pts.push(xc - r * Math.cos(a), r * Math.sin(a));
  }
  for (let i = 0; i < n; i++) {
    const ua = pts[2 * i];
    const wa = pts[2 * i + 1];
    const ub = pts[2 * i + 2];
    const wb = pts[2 * i + 3];
    const mid = (i + 0.5) / n;
    const nu = -Math.cos(Math.PI * mid);
    const nw = Math.sin(Math.PI * mid);
    const len = Math.hypot(ub - ua, wb - wa);
    const isGlass = glass && Math.abs(mid - 0.5) < 0.5 / n + 0.12;
    if (isGlass) {
      // the stair window strip: one glazed facet per floor
      for (const g of glass.rows) {
        W.surf(SURF_PLAIN, mat).cell().win().col(col);
        W.quad([ua, g.y0, wa, ub, g.y0, wb, ub, g.y1, wb, ua, g.y1, wa], [nu, 0, nw]);
      }
      for (const g of glass.wins) {
        W.surf(SURF_WINDOW, 0, vp.colors.frame).col(col);
        W.cell(len / 0.02, (g.y1 - g.y0) / 0.04, i, segHash(seg)).win(g.fi, winBits(0, g.lit, 0, vp.office), glass.glz, 0);
        W.quad([ua, g.y0, wa - 0.03, ub, g.y0, wb - 0.03, ub, g.y1, wb - 0.03, ua, g.y1, wa - 0.03], [nu, 0, nw], [0, 0, 1, 0, 1, 1, 0, 1]);
      }
    } else {
      W.surf(SURF_PLAIN, mat).cell().win().col(col);
      W.quad([ua, y0, wa, ub, y0, wb, ub, y1, wb, ua, y1, wa], [nu, 0, nw], [ua * 0 + i * len, y0, (i + 1) * len, y0, (i + 1) * len, y1, i * len, y1]);
    }
  }
  // the flat roof of the tower and its parapet edge
  W.surf(SURF_PLAIN, mat).cell().win().col(col, 0.9);
  for (let i = 0; i < n; i++) {
    W.tri([xc, y1, 0, pts[2 * i + 2], y1, pts[2 * i + 3], pts[2 * i], y1, pts[2 * i + 1]], [0, 1, 0]);
  }
}

/**
 * The mouth of an underground parking ramp: an opening `x0..x1`, `h` high, with the ramp falling into the dark
 * behind the front (3.13), a striped kerb and a roller shutter rolled up under the lintel.
 */
export function rampMouth(E, x0, x1, h) {
  const { W } = E;
  const dep = 7;
  const drop = 1.6;
  W.target(E.shell);
  W.surf(SURF_PLAIN, MAT_PANEL_PAINT).cell().win().col(lin('#3a3a38'));
  // ramp floor
  W.quad([x0, 0.02, 0, x1, 0.02, 0, x1, -drop, -dep, x0, -drop, -dep], [0, dep, drop]);
  // side walls and ceiling
  W.col(lin('#4b4a47'));
  W.quad([x0, -drop, -dep, x0, h, -dep, x0, h, 0, x0, 0.02, 0], [1, 0, 0]);
  W.quad([x1, 0.02, 0, x1, h, 0, x1, h, -dep, x1, -drop, -dep], [-1, 0, 0]);
  W.col(lin('#2a2a29'));
  W.quad([x0, h, 0, x1, h, 0, x1, h, -dep, x0, h, -dep], [0, -1, 0]);
  W.col(lin('#121212'));
  W.face(x0, -drop, x1, h, -dep);
  // yellow and black kerb stripes on the jambs, and the shutter box under the lintel
  sheet(E, x0 - 0.12, 0, x0, 1.0, 0.01, SHEET_PANEL, 0, lin('#d8b326'));
  sheet(E, x1, 0, x1 + 0.12, 1.0, 0.01, SHEET_PANEL, 0, lin('#d8b326'));
  W.target(E.shell);
  sheet(E, x0, h - 0.35, x1, h, -0.05, SHEET_SHUTTER, 0, lin('#9c9e9d'));
}

/** Small vents in the plinth of a raised ground floor (the basement), at `xs`. */
export function vents(E, xs, y, w = 0.42, h = 0.24, proj = 0.1) {
  const { W } = E;
  W.target(E.detail);
  for (const x of xs) {
    W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(lin('#4a4946'));
    W.box(x - w / 2 - 0.04, x + w / 2 + 0.04, y - 0.04, y + h + 0.04, 0, proj - 0.01, 2 | 4 | 8 | 16);
    W.col(lin('#141413'));
    W.face(x - w / 2, y, x + w / 2, y + h, proj);
  }
  W.target(E.shell);
}

/**
 * A Soviet or contemporary balcony (kinds 2 and 3 of the plan, `b.var` from the module or the present-day layer):
 * `screen` slab with a painted steel screen, `bars` steel railing, `plastic` glazed in white plastic over a
 * parapet, `wood` old wooden glazing, `boxed` clad in ribbed sheet, `loggia` between side walls with a coloured
 * parapet, `glass` glass balustrade, `alu` glazed in aluminium, `solid` plastered parapet, `tube` tube railing.
 * @returns {boolean} true (drawn)
 */
export function modernBalcony(E, seg, b) {
  const { W, vp, level } = E;
  const fl = vp.stack.floors[b.fi];
  if (!fl) return true;
  const relief = level === 2;
  const thin = b.var === 'solid' || b.var === 'tube';
  const t = thin ? 0.1 : 0.16;
  const y = fl.y0 + 0.06;
  const d = b.depth;
  const { x0, x1 } = b;
  const v = b.var || (b.kind === 3 ? 'glass' : 'screen');
  const above = vp.stack.floors[b.fi + 1];
  const capY = b.capped && above ? above.y0 + 0.06 - t : Math.min(y + 2.5, fl.y1 + 0.02);
  const h = hashFloat('balc', vp.bid, seg.key, b.fi, b.k0);
  const hb = Math.floor(h * 256);
  W.wOff = 0;
  W.target(E.shell);
  W.cell().win();
  // The slab (a loggia's floor is the slab between its side walls).
  W.surf(SURF_PLAIN, MAT_PANEL_PAINT).col(b.slabCol || SLAB);
  W.box(x0, x1, y - t, y, 0, d, 31);
  const screenCol = b.col || SCREENS[hb % SCREENS.length];
  const rh = 1.0;
  const glazing = (glz, frame, keep, lit) => {
    const gy0 = y + rh;
    const gy1 = capY - 0.02;
    if (gy1 - gy0 < 0.4) return;
    const wd = x1 - x0;
    const flags = keep ? 8 : 0; // bit 6 of aWin.z: the shader keeps this joinery as it is
    W.target(E.shell);
    W.surf(SURF_WINDOW, 0, frame).col(screenCol);
    W.cell(wd / 0.02, (gy1 - gy0) / 0.04, b.k0 * 2 + 1, segHash(seg)).win(b.fi, winBits(0, lit, 0, vp.office), glz | (flags << 3), 0);
    W.face(x0, gy0, x1, gy1, d, 0, 0, 1, 1);
    if (relief || d > 0.7) {
      W.cell(d / 0.02, (gy1 - gy0) / 0.04, b.k0 * 2, segHash(seg));
      W.quad([x0, gy0, 0, x0, gy0, d, x0, gy1, d, x0, gy1, 0], [-1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
      W.quad([x1, gy0, d, x1, gy0, 0, x1, gy1, 0, x1, gy1, d], [1, 0, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    // a sheet roof when no balcony stands above
    if (!b.capped) {
      W.surf(SURF_METAL).cell().win().col(lin('#8a8f92'));
      W.quad([x0 - 0.04, gy1 + 0.12, d + 0.08, x1 + 0.04, gy1 + 0.12, d + 0.08, x1 + 0.04, gy1 + 0.3, 0, x0 - 0.04, gy1 + 0.3, 0], [0, d + 0.08, 0.18]);
      W.box(x0, x1, gy1, gy1 + 0.12, 0, d, 1 | 2 | 4);
    }
  };
  if (v === 'screen' || v === 'plastic' || v === 'wood' || v === 'boxed') {
    // parapet: the painted screen (ribbed or flat), siding, or bricks laid up later
    const pat = v === 'boxed' ? SHEET_RIBS : (hb >> 3) % 3 === 0 ? SHEET_RIBS : SHEET_PANEL;
    const pc = v === 'boxed' ? lin(['#c9c7bf', '#9fb7c6', '#b9b3a6', '#d9d6cc'][hb % 4]) : screenCol;
    const top = v === 'boxed' ? capY - 0.02 : y + rh;
    const y0p = relief && v === 'screen' ? y + 0.12 : y;
    sheet(E, x0, y0p, x1, top, d, pat, 0, pc, hb);
    sheetSide(E, x0, y0p, top, 0, d, -1, pat, 0, pc);
    sheetSide(E, x1, y0p, top, 0, d, 1, pat, 0, pc);
    if (v === 'boxed') {
      // a small window in the cladding
      const wx0 = x0 + (x1 - x0) * 0.3;
      const wx1 = x1 - (x1 - x0) * 0.3;
      const wy0 = y + 1.05;
      const wy1 = Math.min(capY - 0.25, wy0 + 0.9);
      if (wy1 - wy0 > 0.4) {
        W.surf(SURF_WINDOW, 0, 0).col(pc);
        W.cell((wx1 - wx0) / 0.02, (wy1 - wy0) / 0.04, b.k0 * 2 + 1, segHash(seg)).win(b.fi, winBits(0, LIT_HOME, 0, vp.office), GLZ_PLASTIC, 0);
        W.face(wx0, wy0, wx1, wy1, d + 0.005, 0, 0, 1, 1);
      }
      if (!b.capped) {
        W.surf(SURF_METAL).cell().win().col(lin('#8a8f92'));
        W.box(x0 - 0.04, x1 + 0.04, capY - 0.02, capY + 0.1, 0, d + 0.06, 1 | 2 | 4 | 8);
      }
    } else if (v === 'plastic') glazing(GLZ_PLASTIC, 0, false, (hb & 7) < 3 ? LIT_HOME : LIT_NEVER);
    else if (v === 'wood') glazing(GLZ_GRID, (hb & 1) + 1, true, LIT_NEVER);
    if (v === 'screen') {
      // the steel handrail, and at relief the bars of the railing under the screen
      W.target(E.detail);
      W.surf(SURF_METAL).cell().win().col(TUBE);
      W.box(x0 - 0.02, x1 + 0.02, y + rh, y + rh + 0.05, d - 0.03, d + 0.03, 1 | 2 | 4 | 8);
      if (relief) {
        W.surf(SURF_IRON).cell(0).col(TUBE);
        W.face(x0, y, x1, y + 0.13, d - 0.01, 0, 0, x1 - x0, 0.13);
      }
      W.target(E.shell);
    }
  } else if (v === 'bars') {
    W.target(relief ? E.detail : E.shell);
    W.surf(SURF_IRON).cell(0, relief ? 0 : 1).col(TUBE);
    W.face(x0, y, x1, y + rh, d - 0.02, 0, 0, x1 - x0, rh);
    W.quad([x0 + 0.02, y, 0, x0 + 0.02, y, d, x0 + 0.02, y + rh, d, x0 + 0.02, y + rh, 0], [-1, 0, 0], [0, 0, d, 0, d, rh, 0, rh]);
    W.quad([x1 - 0.02, y, d, x1 - 0.02, y, 0, x1 - 0.02, y + rh, 0, x1 - 0.02, y + rh, d], [1, 0, 0], [d, 0, 0, 0, 0, rh, d, rh]);
    W.target(E.shell);
  } else if (v === 'loggia') {
    // side walls up to the slab above, and the coloured parapet between them
    const wallCol = b.sideCol || E.lin.wall;
    W.surf(SURF_PLAIN, b.sideMat !== undefined ? b.sideMat : vp.wallMat).cell().win().col(wallCol);
    W.box(x0, x0 + 0.12, y, capY, 0, d, 1 | 2 | 4);
    W.box(x1 - 0.12, x1, y, capY, 0, d, 1 | 2 | 4);
    const pc = b.col || PARAPETS[hb % PARAPETS.length];
    W.surf(SURF_PLAIN, MAT_PANEL_PAINT).col(pc);
    W.box(x0 + 0.12, x1 - 0.12, y, y + 1.05, d - 0.1, d, 1 | 8);
    if (b.glazed) glazing(GLZ_PLASTIC, 0, false, LIT_NEVER);
    if (!b.capped) {
      W.surf(SURF_PLAIN, MAT_PANEL_PAINT).col(SLAB);
      W.box(x0, x1, capY, capY + 0.16, 0, d, 1 | 2 | 4 | 8 | 16);
    }
  } else if (v === 'glass' || v === 'alu') {
    if (v === 'alu') glazing(GLZ_SHOP, 2, true, (hb & 3) === 0 ? LIT_HOME : LIT_NEVER);
    W.surf(SURF_METAL, 1).cell().win().col(lin('#7d939c'), 0.6);
    W.face(x0 + 0.03, y, x1 - 0.03, y + rh, d - 0.04);
    W.quad([x0 + 0.03, y, 0, x0 + 0.03, y, d - 0.04, x0 + 0.03, y + rh, d - 0.04, x0 + 0.03, y + rh, 0], [-1, 0, 0]);
    W.quad([x1 - 0.03, y, d - 0.04, x1 - 0.03, y, 0, x1 - 0.03, y + rh, 0, x1 - 0.03, y + rh, d - 0.04], [1, 0, 0]);
    W.surf(SURF_METAL).cell().win().col(lin('#b9bcbd'));
    W.box(x0, x1, y + rh, y + rh + 0.05, d - 0.07, d, 1 | 2 | 4 | 8);
  } else if (v === 'solid') {
    W.surf(SURF_PLAIN, vp.wallMat < 16 && vp.wallMat !== 10 ? vp.wallMat : MAT_PLASTER).cell().win().col(E.lin.wall, 0.97);
    W.box(x0, x1, y, y + rh, d - 0.1, d, 1 | 2 | 4 | 8);
    W.box(x0, x0 + 0.1, y, y + rh, 0, d - 0.1, 1 | 2 | 8);
    W.box(x1 - 0.1, x1, y, y + rh, 0, d - 0.1, 1 | 4 | 8);
  } else if (v === 'tube') {
    W.target(E.detail);
    W.surf(SURF_METAL).cell().win().col(TUBE);
    for (const ty of [y + 0.5, y + rh]) {
      W.box(x0, x1, ty - 0.025, ty + 0.025, d - 0.05, d, 1 | 2 | 4 | 8 | 16);
      W.box(x0, x0 + 0.05, ty - 0.025, ty + 0.025, 0, d, 1 | 2 | 8 | 16);
      W.box(x1 - 0.05, x1, ty - 0.025, ty + 0.025, 0, d, 1 | 4 | 8 | 16);
    }
    for (const u of [x0 + 0.03, x1 - 0.03, (x0 + x1) / 2]) W.box(u - 0.02, u + 0.02, y, y + rh, d - 0.05, d - 0.01, 1 | 2 | 4);
    W.target(E.shell);
  }
  W.target(E.shell);
  return true;
}

/** Garage boxes of a row: doors `w` wide every `pitch` metres, each in its own colour (3.15). */
export const GARAGE_COLORS = ['#5f4a3c', '#3f5a48', '#43596b', '#7a7b78', '#8b3f2f', '#a08442', '#4d4f52', '#6d6155', '#55684f'].map(lin);

/** A louvre grille in a wall (substations, boiler houses): a framed box standing 3 cm out. */
export function louvre(E, x0, y0, x1, y1, col) {
  const { W } = E;
  W.target(E.shell);
  W.surf(SURF_METAL).cell().win().col(col, 0.85);
  W.box(x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, 0, 0.03, 2 | 4 | 8 | 16);
  sheet(E, x0, y0, x1, y1, 0.03, 3, 0, col);
}

export { MAT_SHEET, MAT_SILICATE, MAT_BRICK, GLZ_T, SURF_CUT, STEEL, SLAB, TUBE };
