/**
 * Industrial buildings (docs/style/architecture.md 3.14, 9.1), in three generations (types.js
 * `industrialGeneration`):
 * - `mill`, the red-brick works before 1917: pilaster strips 0.6-0.9 wide every bay of 4-6 m standing 0.13
 *   out, tall segmental windows of small iron panes (some broken or painted over: glsl.js), some windows
 *   bricked up, tie-plates at the floors, loading doors 3 x 3.5 on the ground floor, a corbelled brick cornice;
 * - `frame`, the Soviet concrete frame: columns every 6 m, strip glazing between them, roller shutters;
 * - `shed`, the 1990s and later: sandwich panels with a coloured fascia, sectional doors, a clerestory band.
 * The saw-tooth and monitor roofs are the roof system's.
 */
import { GLZ_INDUSTRIAL, GLZ_SHOP, MAT_BRICK, MAT_SILICATE, HEAD_SEG, HEAD_FLAT } from '../styles.js';
import { SURF_PLAIN, SURF_METAL } from '../writer.js';
import { industrialGeneration } from '../types.js';
import {
  COL_WIN, COL_DOOR, LIT_NEVER, LIT_STAIR, LEAF_GARAGE, LEAF_SHUTTER, LEAF_SECTIONAL, LEAF_STEEL_PLAIN,
  MAT_PANEL_PAINT, MAT_SANDWICH,
} from './consts.js';
import { ownStyle, seeded, rgb, lin, axisX, addOpen, longest, pick, KIND_STREET } from './util.js';
import { strips, band, canopy } from '../elements/modern.js';
import { hashFloat } from '../../../core/rng.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const BRICKS = ['#9b4b3a', '#8a4434', '#7e3f33', '#a65a44'];
const FASCIA = ['#b8322c', '#2f5d9a', '#2f7a4a', '#5a6066'];
const SANDWICH = ['#dcdcd6', '#c9ccce', '#b7c3cc', '#d8d2c2'];
const CONCRETE = ['#a9a7a0', '#9e9a91', '#b3b0a7'];
const GATES = ['#3f5a48', '#5f4a3c', '#4d4f52', '#6b3a2e'].map(lin);

export function prepare(vp) {
  const gen = industrialGeneration(vp.v, vp.house);
  vp.gen = gen;
  const st = vp.st;
  if (gen === 'mill') ownStyle(vp, { f: [4.2, 5.4], pitch: [4.2, 5.6], winW: [1.9, 2.5], winH: [2.4, 3.2], cornice: [['brick', 1]], plinth: [0.5, 0.9] });
  else if (gen === 'frame') ownStyle(vp, { f: [4.2, 6.0], pitch: [6.0, 6.0], winW: [4.6, 5.0], winH: [1.8, 2.4], cornice: [['slab', 1]], plinth: [0.3, 0.6], corH: 0.3 });
  else ownStyle(vp, { f: [5.0, 7.0], pitch: [6.0, 6.0], winW: [4.6, 5.0], winH: [1.0, 1.2], cornice: [['parapet', 1]], plinth: [0.15, 0.3], corH: 0.2, corP: 0.05 });
  const B = vp.B;
  if (B._mod !== 'industrial') {
    B._mod = 'industrial';
    const u = (n) => seeded(vp, 'ind', n);
    B.pitch = st.pitch[0] + (vp.st.pitch[1] - vp.st.pitch[0]) * u('pitch');
    if (gen !== 'mill') B.pitch = 6.0;
    B.winW = vp.st.winW[0] + (vp.st.winW[1] - vp.st.winW[0]) * u('ww');
    B.winH = vp.st.winH[0] + (vp.st.winH[1] - vp.st.winH[0]) * u('wh');
    B.headSeg = gen === 'mill' && u('seg') < 0.85;
    B.em = gen === 'mill' ? 0.8 : 0.3;
    B.corId = vp.st.cornice[0][0];
    B.wide = false;
  }
}

export function dress(vp) {
  const c = vp.colors;
  const u = (n) => seeded(vp, 'ind', n);
  let wall;
  if (vp.gen === 'mill') {
    vp.wallMat = MAT_BRICK;
    wall = /brick/.test(c.key || '') ? c.wall : rgb(BRICKS[Math.floor(u('brick') * BRICKS.length)]);
    c.trim = wall.map((v) => Math.round(v * 0.9));
  } else if (vp.gen === 'frame') {
    const sil = u('infill') < 0.4;
    vp.wallMat = sil ? MAT_SILICATE : MAT_PANEL_PAINT;
    wall = rgb(sil ? '#c6c3b9' : CONCRETE[Math.floor(u('conc') * CONCRETE.length)]);
    c.trim = rgb('#a3a097');
  } else {
    vp.wallMat = MAT_SANDWICH;
    wall = rgb(SANDWICH[Math.floor(u('sand') * SANDWICH.length)]);
    vp.fascia = lin(FASCIA[Math.floor(u('fascia') * FASCIA.length)]);
    c.trim = wall;
  }
  c.wall = wall;
  c.court = wall;
  c.ground = wall;
  c.party = wall;
  c.plinth = wall.map((v) => Math.round(v * 0.7));
  vp.courtMat = vp.wallMat;
  vp.blindP = vp.gen === 'mill' ? 0.06 : vp.gen === 'frame' ? 0.08 : 0.3;
  vp.noShops = true;
}

export function compose(vp) {
  const main = longest(vp, KIND_STREET) || longest(vp);
  const lv = vp.stack.lv;
  for (const seg of vp.segs) {
    if (!seg.cols || !seg.N) continue;
    seg.balc = [];
    seg.bays = [];
    const g0 = vp.stack.floors[0];
    const gTop = g0.y1 - 0.2;
    // loading doors and gates on the ground floor: every third bay of the main wall, one on the others
    const every = vp.gen === 'mill' ? 3 : 2;
    for (let k = 1; k < seg.N; k += every) {
      if (seg.cols[k] !== COL_WIN) continue;
      if (seg !== main && k > 1) break;
      if (hashFloat('ind-gate', vp.bid, seg.key, k) < (seg === main ? 0.25 : 0.5)) continue;
      const xc = axisX(seg, k);
      const w = clamp(seg.a - (vp.gen === 'mill' ? 1.2 : 1.0), 2.4, 4.2);
      const h = Math.min(gTop - 0.1, vp.gen === 'mill' ? 3.4 : 4.4);
      if (h < 2.4) continue;
      const leaf = vp.gen === 'mill' ? LEAF_GARAGE : vp.gen === 'frame' ? LEAF_SHUTTER : LEAF_SECTIONAL;
      seg.cols[k] = COL_DOOR;
      addOpen(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.05, y1: h, head: HEAD_FLAT, rise: 0, back: true, leaf, leafCol: vp.gen === 'mill' ? GATES[k % GATES.length] : undefined, gate: true });
    }
    // the remaining generic doors become plain steel doors
    for (const o of seg.open) if (o.type === COL_DOOR && o.leaf === undefined) {
      o.leaf = LEAF_STEEL_PLAIN;
      o.back = true;
      o.canopy = vp.gen === 'shed';
    }
  }
  if (lv) vp.lit = 0;
}

/** Lit only here and there at night; mills with some windows bricked up; strips between the frame columns. */
export function window(vp, seg, k, fi, w) {
  if (!w) return w;
  const h = hashFloat('ind-win', vp.bid, seg.key, k, fi);
  if (vp.gen === 'mill' && fi > 0 && h < 0.1) {
    (seg._bricked || (seg._bricked = new Map())).set(k * 64 + fi, { x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, head: w.head });
    return null;
  }
  if (vp.gen !== 'mill') {
    const x0 = seg.m0 + k * seg.a + 0.45;
    const x1 = seg.m0 + (k + 1) * seg.a - 0.45;
    if (x1 - x0 > 1) {
      w.x0 = x0;
      w.x1 = Math.min(x1, x0 + 5.0);
    }
    if (vp.gen === 'shed') {
      if (fi !== vp.stack.lv - 1) return null;
      w.y0 = Math.max(w.y0, w.y1 - 1.0);
      w.glz = GLZ_SHOP;
    }
    w.head = HEAD_FLAT;
  }
  w.lit = h > 0.9 ? LIT_STAIR : LIT_NEVER;
  if (w.glz === undefined) w.glz = GLZ_INDUSTRIAL;
  return w;
}

export function decorate(E, seg) {
  const { vp, level } = E;
  if (level === 0 || !seg.cols || !seg.N) return;
  const st = vp.stack;
  const xs = [];
  for (let k = 0; k <= seg.N; k++) xs.push(seg.m0 + k * seg.a);
  if (vp.gen === 'mill') {
    // pilaster strips (lesenes) between the bays, tie-plates on them at the floors
    strips(E, xs, 0.72, st.plinth, st.friezeY, 0.13, E.lin.wall.map((v) => Math.round(v * 0.93)), MAT_BRICK);
    if (level === 2) {
      E.W.target(E.detail);
      E.W.surf(SURF_METAL).cell().win().col(lin('#2a2624'));
      for (let i = 1; i < st.lv; i++) for (const x of xs) E.W.box(x - 0.12, x + 0.12, st.floors[i].y0 - 0.12, st.floors[i].y0 + 0.12, 0.13, 0.16, 1 | 2 | 4 | 8);
      // bricked-up windows: a recessed panel of newer brick under the old arch
      if (seg._bricked) {
        for (const r of seg._bricked.values()) {
          E.W.target(E.shell);
          E.W.surf(SURF_PLAIN, MAT_BRICK).cell().win().col(E.lin.wall, 0.82);
          E.W.face(r.x0, r.y0, r.x1, r.y1, 0.012);
          E.W.col(E.lin.wall, 1.05);
          E.W.box(r.x0 - 0.12, r.x1 + 0.12, r.y1, r.y1 + 0.24, 0, 0.05, 1 | 8 | 16);
          E.W.box(r.x0 - 0.1, r.x1 + 0.1, r.y0 - 0.1, r.y0, 0, 0.08, 1 | 8 | 16);
        }
      }
      E.W.target(E.shell);
    }
  } else if (vp.gen === 'frame') {
    strips(E, xs, 0.5, 0, st.friezeY, 0.1, lin('#a9a7a0'), MAT_PANEL_PAINT);
    // floor slabs show as bands between the columns
    for (let i = 1; i < st.lv; i++) band(E, 0, seg.L, st.floors[i].y0 - 0.25, st.floors[i].y0 + 0.1, 0.06, lin('#b3b0a7'), MAT_PANEL_PAINT, 1 | 8 | 16);
  } else if (vp.fascia) {
    band(E, -0.02, seg.L + 0.02, vp.H - 0.9, vp.H, 0.06, vp.fascia, MAT_SANDWICH);
    for (const o of seg.open) if (o.canopy) canopy(E, o.x0 - 0.4, o.x1 + 0.4, o.y1 + 0.15, 1.1, 0.1, false, lin('#5d6164'));
  }
}

export { MAT_SILICATE, HEAD_SEG, GLZ_INDUSTRIAL, pick };
