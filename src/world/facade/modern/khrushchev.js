/**
 * Khrushchev blocks (docs/style/architecture.md 3.11, 4): the panel and brick five-storey series and their taller
 * kin. The series comes from the footprint (types.js `seriesOf`); it decides the finish, the window rhythm, the
 * ends and the entrances:
 * - panels with joints every room (2.6 / 3.2 m) and every storey, painted pastel or faced with 48 mm tiles, the
 *   ends in a stronger colour; brick in silicate (.55), red (.35) or plastered (.10), a red brick band under the
 *   eaves on some;
 * - a raised ground floor over basement vents; the entrances on the yard side only, every section, each a steel
 *   door under a slab canopy with the stair windows stacked over it half a storey off;
 * - two- and three-leaf windows without surrounds; balconies in columns from the second floor (glazed or left
 *   open by the present-day layer); blank ends (OD) or one balcony column (1LG-507);
 * - the "parade" variant on the avenues with shops on the ground floor.
 */
import { GLZ_T, GLZ_THREE, GLZ_STAIR, MAT_PLASTER, MAT_SILICATE, MAT_BRICK } from '../styles.js';
import {
  COL_WIN, COL_BLIND, COL_DOOR, COL_STAIR, LEAF_STEEL, MAT_PANEL_PAINT, MAT_PANEL_TILE,
} from './consts.js';
import { classifySides, clearDoors, addOpen, ownStyle, seeded, rgb, lin, axisX, swapColour, restoreColour, KIND_STREET } from './util.js';
import { canopy, landing, panelJoints, vents, band } from '../elements/modern.js';
import { hashFloat } from '../../../core/rng.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PANEL_PAINT = ['#cfc6b2', '#d8cf9e', '#afc3cf', '#b4c8b5', '#d6bfb3', '#bebdb6'];
const PANEL_TILE = ['#d9d6cc', '#cfc9b8', '#b8c6cf', '#c9c7bf', '#d4cbb5'];
const END_ACCENT = ['#b5694c', '#c9973f', '#7f96a6'];
const SILICATE = ['#cfcdc5', '#b9b6ad', '#c6c3b9'];
const SOVIET_RED = ['#9a5442', '#8f4d3d', '#a35c48'];
const PASTEL = ['#d8cf9e', '#d6bfb3', '#cfc6b2', '#b4c8b5'];
const JOINT = lin('#6e6e6a');
const PLINTH = rgb('#8c8a84');
const RED_BAND = lin('#9a5442');

export function prepare(vp) {
  const s = vp.series;
  const avenue = vp.segs.some((x) => x.kind === KIND_STREET && x.street >= 2);
  vp.parade = (s.family === 'panel' || s.family === 'brick') && vp.box.L >= 70 && avenue && vp.lvData >= 5;
  const cottage = s.family === 'cottage';
  ownStyle(vp, {
    plinth: vp.parade ? [0.3, 0.45] : cottage ? [0.5, 0.8] : [0.9, 1.2],
    g: vp.parade ? 1.35 : 1.0,
    glz: GLZ_T, // white painted wooden casements with a fortochka; the plastic ones come by the share (glsl.js)
    shops: vp.parade,
  });
  const B = vp.B;
  if (B._mod !== 'khrushchev') {
    B._mod = 'khrushchev';
    const p = s.pitch;
    B.pitch = p.reduce((a, b) => a + b, 0) / p.length;
    B.winW = 1.45;
    B.winH = 1.42 + 0.08 * seeded(vp, 'winh');
    B.em = s.family === 'brick' ? 1.1 : 0.75;
    B.wide = false;
    B.balc = true;
    B.headSeg = false;
  }
}

export function dress(vp) {
  const s = vp.series;
  const c = vp.colors;
  const u = (n) => seeded(vp, 'kh', n);
  let wall;
  vp.endCol = null;
  vp.brickBand = false;
  if (s.family === 'panel') {
    const tiled = u('tile') < 0.45;
    vp.wallMat = tiled ? MAT_PANEL_TILE : MAT_PANEL_PAINT;
    wall = rgb((tiled ? PANEL_TILE : PANEL_PAINT)[Math.floor(u('col') * (tiled ? PANEL_TILE.length : PANEL_PAINT.length))]);
    if (u('end') < 0.4) vp.endCol = lin(END_ACCENT[Math.floor(u('endc') * END_ACCENT.length)]);
  } else if (s.family === 'cottage') {
    vp.wallMat = MAT_PLASTER;
    wall = rgb(PASTEL[Math.floor(u('col') * PASTEL.length)]);
  } else {
    // brick: silicate .55, red .35, plastered .10; towers and point blocks in white brick
    const t = s.family === 'tower' || s.family === 'point' ? 0.2 : u('brick');
    if (t < 0.55) {
      vp.wallMat = MAT_SILICATE;
      wall = rgb(SILICATE[Math.floor(u('col') * SILICATE.length)]);
      vp.brickBand = u('band') < 0.2;
    } else if (t < 0.9) {
      vp.wallMat = MAT_BRICK;
      wall = rgb(SOVIET_RED[Math.floor(u('col') * SOVIET_RED.length)]);
    } else {
      vp.wallMat = MAT_PLASTER;
      wall = rgb(PASTEL[Math.floor(u('col') * PASTEL.length)]);
    }
  }
  vp.courtMat = vp.wallMat;
  const j = 0.96 + 0.08 * u('jit');
  wall = wall.map((v) => clamp(Math.round(v * j), 0, 255));
  c.wall = wall;
  c.court = wall;
  c.ground = wall;
  c.party = wall;
  c.trim = wall.map((v) => clamp(Math.round(v * 1.06 + 6), 0, 255));
  c.plinth = PLINTH;
  c.frame = 0;
  vp.noArch = true;
}

export function compose(vp) {
  const s = vp.series;
  const { longs, ends } = classifySides(vp);
  const lv = vp.stack.lv;
  const N = (x) => x.N || 0;
  const sectionLen = s.family === 'point' ? 40 : s.family === 'tower' ? 30 : s.family === 'cottage' ? 18 : 16;
  let entrances = 0;
  for (const seg of longs) {
    clearDoors(seg, !(vp.parade && seg.kind === KIND_STREET && !seg.yard));
    if (seg.yard) entrances += planEntrances(vp, seg, sectionLen);
  }
  // A block whose yard side could not be found still has entrances: on the longest wall.
  if (!entrances && longs.length) {
    const seg = longs.reduce((a, b) => (b.L > a.L ? b : a));
    seg.yard = true;
    planEntrances(vp, seg, sectionLen);
  }
  // Balconies in columns, from the second floor: more on the side away from the yard.
  for (const seg of longs) {
    seg.balc = [];
    seg.bays = [];
    if (lv < 3 || s.family === 'cottage' || !N(seg)) continue;
    const share = seg.yard ? 0.3 : 0.5;
    const step = share >= 0.45 ? 2 : 3;
    const off = Math.floor(seeded(vp, 'boff', seg.key) * step);
    for (let k = 0; k < seg.N; k++) {
      if ((k + off) % step || seg.cols[k] !== COL_WIN) continue;
      if (seg.cols[k - 1] === COL_STAIR && seg.cols[k + 1] === COL_STAIR) continue;
      const half = Math.min(seg.a - 0.12, 2.9) / 2;
      const xc = axisX(seg, k);
      const tower = s.family === 'tower' || s.family === 'point';
      for (let fi = 1; fi < lv; fi++) {
        seg.balc.push({ fi, k0: k, k1: k, x0: xc - half, x1: xc + half, depth: tower ? 1.1 : 0.85 + 0.15 * seeded(vp, 'bd'), kind: 2, var: tower ? 'loggia' : undefined });
      }
    }
  }
  // The ends: blank (OD), one balcony column (1LG-507), or one or two axes of small windows.
  for (const seg of ends) {
    clearDoors(seg, true);
    seg.balc = [];
    seg.bays = [];
    if (vp.endCol) seg.accent = true;
    const n = N(seg);
    if (!n) continue;
    const keep = new Set();
    if (s.id === 'OD') {
      /* blank */
    } else if (s.id === '1LG-507') keep.add(n >> 1);
    else if (s.family === 'brick' || s.family === 'cottage' || s.family === 'point' || s.family === 'tower') {
      keep.add(Math.max(0, (n >> 1) - 1));
      keep.add(Math.min(n - 1, n >> 1));
    } else if (seeded(vp, 'endwin') < 0.6) keep.add(n >> 1);
    for (let k = 0; k < n; k++) if (!keep.has(k)) seg.cols[k] = COL_BLIND;
    if (s.id === '1LG-507' && lv >= 3) {
      const k = n >> 1;
      const xc = axisX(seg, k);
      for (let fi = 1; fi < lv; fi++) seg.balc.push({ fi, k0: k, k1: k, x0: xc - 1.3, x1: xc + 1.3, depth: 0.9, kind: 2 });
    }
  }
}

/** Entrances every section of the yard side: stair column, steel door, canopy (3.11). */
export function planEntrances(vp, seg, sectionLen) {
  const n = seg.N;
  if (!n) return 0;
  const mapped = (seg.entrances || []).filter((e) => e.type !== 'shop').map((e) => e.s);
  const want = mapped.length ? mapped : [];
  if (!want.length) {
    const count = Math.max(1, Math.round(seg.L / sectionLen));
    for (let i = 0; i < count; i++) want.push(((i + 0.5) * seg.L) / count);
  }
  let made = 0;
  for (const s of want) {
    let k = clamp(Math.floor((s - seg.m0) / seg.a), 0, n - 1);
    if (seg.cols[k] !== COL_WIN) k = seg.cols[k + 1] === COL_WIN ? k + 1 : seg.cols[k - 1] === COL_WIN ? k - 1 : -1;
    if (k < 0) continue;
    seg.cols[k] = COL_STAIR;
    const xc = axisX(seg, k);
    const w = 1.0 + 0.2 * hashFloat('kh-door', vp.bid, seg.key, k);
    const y0 = vp.parade ? 0.15 : 0.3 + 0.15 * hashFloat('kh-step', vp.bid);
    addOpen(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0, y1: y0 + 2.1, head: 0, rise: 0, back: true, mapped: true, leaf: LEAF_STEEL, entrance: true });
    made++;
  }
  return made;
}

/** Two- and three-leaf windows in a rhythm that repeats up the wall; stair windows a little larger. */
export function window(vp, seg, k, fi, w) {
  if (!w) return w;
  if (w.stair) {
    const xc = (w.x0 + w.x1) / 2;
    const half = Math.min(0.6, (seg.a - 0.6) / 2);
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.glz = GLZ_STAIR;
    return w;
  }
  if (!seg.wpat) seg.wpat = widths(vp, seg);
  const width = Math.min(seg.wpat[k], seg.a - 0.55);
  const xc = (w.x0 + w.x1) / 2;
  w.x0 = xc - width / 2;
  w.x1 = xc + width / 2;
  w.glz = width > 1.75 ? GLZ_THREE : GLZ_T;
  return w;
}

function widths(vp, seg) {
  const out = new Float32Array(seg.N);
  const end = seg.side === 'end';
  for (let k = 0; k < seg.N; k++) {
    const t = hashFloat('kh-win', vp.bid, seg.key, k);
    out[k] = end ? 1.2 : t < 0.35 ? 2.0 : t < 0.85 ? 1.45 : 1.2;
  }
  return out;
}

export function emit(E, seg) {
  if (seg.accent && E.vp.endCol) swapColour(E, E.vp.endCol);
  return false;
}

export function decorate(E, seg) {
  restoreColour(E);
  const { vp, level } = E;
  const st = vp.stack;
  if (!seg.cols || level === 0) return;
  const relief = level === 2;
  // entrances: canopy slab, steps and landing
  for (const o of seg.open) {
    if (!o.entrance) continue;
    const xc = (o.x0 + o.x1) / 2;
    canopy(E, xc - 1.2, xc + 1.2, o.y1 + 0.22, 1.4, 0.12, true);
    landing(E, o.x0 - 0.45, o.x1 + 0.45, o.y0 - 0.015, 1.25);
  }
  if (vp.brickBand && seg.side === 'long') band(E, 0, seg.L, st.friezeY - 0.55, st.friezeY - 0.05, 0.02, RED_BAND, MAT_BRICK);
  if (!relief) return;
  // basement vents under every other window of a raised ground floor
  if (st.plinth >= 0.6 && seg.N) {
    const xs = [];
    for (let k = 0; k < seg.N; k += 2) if (seg.cols[k] === COL_WIN) xs.push(axisX(seg, k));
    vents(E, xs, 0.22, 0.42, Math.min(0.26, st.plinth - 0.35), 0.1);
  }
  // panel joints: every axis and every storey
  if (vp.series.family === 'panel') {
    const xs = [];
    if (seg.side === 'end' || !seg.N) {
      const n = Math.max(1, Math.round(seg.L / 3.2));
      for (let i = 1; i < n; i++) xs.push((i * seg.L) / n);
    } else for (let k = 0; k <= seg.N; k++) xs.push(seg.m0 + k * seg.a);
    const ys = [];
    for (let i = 1; i < st.lv; i++) ys.push(st.floors[i].y0);
    panelJoints(E, 0, seg.L, st.plinth, st.friezeY, xs, ys, JOINT);
  }
}

export { COL_DOOR, MAT_PLASTER };
