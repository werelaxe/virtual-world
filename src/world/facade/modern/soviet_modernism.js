/**
 * Soviet modernism (docs/style/architecture.md 3.12, 4): the 9-16 floor housing of 1965-1991 and the public
 * buildings of the same years.
 * - housing by series (types.js `seriesOf`): the long light-grey 1LG-606 slabs, 1LG-504 with stacked loggias
 *   behind coloured parapets (white, pale blue, ochre, brick red), the 1LG-600 "ships" with continuous ribbon
 *   windows and white and yellow striped spandrels, the grey-pink brick towers 1-528KP-80, series 137;
 *   exposed-aggregate or small-tile panels with their joint grid (geometry at relief, shader at flat);
 *   entrances on the yard side under slab canopies; blank ends; on the avenues a glazed public ground floor;
 * - public buildings: a glazed ground floor under a long projecting slab, ribbon windows or a grid of wide
 *   windows on pale limestone or grey aggregate facing, aluminium fins, blank end walls.
 */
import { GLZ_THREE, GLZ_SHOP, MAT_BRICK, HEAD_FLAT } from '../styles.js';
import { SURF_PLAIN, wallAround } from '../writer.js';
import { PUBLIC_KINDS } from '../types.js';
import {
  COL_WIN, COL_BLIND, COL_DOOR, COL_SHOP, LEAF_GLASS, MAT_PANEL_PAINT, MAT_PANEL_TILE, MAT_AGGREGATE,
  MAT_STONE_SLAB,
} from './consts.js';
import { classifySides, clearDoors, addOpen, ownStyle, seeded, rgb, lin, axisX, KIND_STREET } from './util.js';
import { canopy, landing, panelJoints, band, fins, PARAPETS } from '../elements/modern.js';
import { planEntrances } from './khrushchev.js';
import { windowAt } from '../plan.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const AGGREGATE = ['#b9b7b0', '#aaa9a3', '#c2bfb6', '#b3ada3'];
const TILE = ['#d4d2ca', '#c9cdd0', '#d6d0c2'];
const PINK_BRICK = ['#b8a097', '#ad958c', '#c3ada2'];
const LIMESTONE = ['#d8d1bf', '#cfc7b3', '#dcd6c8', '#c9c3b6'];
const JOINT = lin('#6a6965');
const SHIP_STRIPE = lin('#d6bf6c');
const PIER_DARK = lin('#3e4346');
const SLAB = lin('#b5b3ac');
const FIN = lin('#a7adb0');
const RESIDENTIAL = new Set(['apartments', 'residential', 'house', 'dormitory', 'detached', 'terrace']);

export function prepare(vp) {
  const k = vp.kind;
  const box = vp.box;
  const lv = vp.lvData;
  vp.public = PUBLIC_KINDS.has(k) || vp.palace || (!RESIDENTIAL.has(k) && (box.D >= 18 || lv <= 3));
  const s = vp.series;
  const B = vp.B;
  if (vp.public) {
    ownStyle(vp, { g: 1.4, plinth: [0.15, 0.35], shops: false });
    vp.ribbon = seeded(vp, 'ribbon') < 0.65;
    vp.fins = seeded(vp, 'fins') < 0.45;
  } else {
    ownStyle(vp, { plinth: [0.6, 1.0], shops: false, g: 1.0 });
    vp.ribbon = !!s.ship;
  }
  if (B._mod !== 'soviet_modernism') {
    B._mod = 'soviet_modernism';
    B.wide = false;
    B.headSeg = false;
    B.balc = false; // the module plans its own balconies and loggias
    if (vp.public) {
      B.pitch = 3.0 + 0.6 * seeded(vp, 'pitch');
      B.winW = 2.0;
      B.winH = 1.7;
      B.em = 0.4;
    } else {
      B.pitch = s.pitch.reduce((a, b) => a + b, 0) / s.pitch.length;
      B.winW = s.family === 'tower' ? 1.5 : 1.6 + 0.2 * seeded(vp, 'ww');
      B.winH = 1.5;
      B.em = 0.5;
    }
  }
}

export function dress(vp) {
  const c = vp.colors;
  const s = vp.series;
  const u = (n) => seeded(vp, 'sm', n);
  const one = (list, n) => rgb(list[Math.floor(u(n) * list.length) % list.length]);
  let wall;
  if (vp.public) {
    const stone = u('stone') < 0.55;
    vp.wallMat = stone ? MAT_STONE_SLAB : MAT_AGGREGATE;
    wall = stone ? one(LIMESTONE, 'lime') : one(AGGREGATE, 'agg');
  } else if (s.family === 'tower') {
    vp.wallMat = MAT_BRICK;
    wall = one(PINK_BRICK, 'pink');
  } else if (s.ship) {
    vp.wallMat = MAT_PANEL_PAINT;
    wall = rgb('#e2dfd6');
  } else if (s.id === '1LG-606') {
    vp.wallMat = u('606') < 0.5 ? MAT_PANEL_PAINT : MAT_AGGREGATE;
    wall = rgb(u('606c') < 0.5 ? '#cfcfca' : '#c4c4bf');
  } else {
    const tile = u('tile') < 0.4;
    vp.wallMat = tile ? MAT_PANEL_TILE : MAT_AGGREGATE;
    wall = tile ? one(TILE, 'tilec') : one(AGGREGATE, 'agg');
  }
  vp.courtMat = vp.wallMat;
  const j = 0.96 + 0.08 * u('jit');
  wall = wall.map((v) => clamp(Math.round(v * j), 0, 255));
  c.wall = wall;
  c.court = wall;
  c.ground = wall;
  c.party = wall;
  c.trim = wall.map((v) => clamp(Math.round(v * 1.05 + 5), 0, 255));
  c.plinth = rgb('#8a8883');
  c.frame = 0;
  vp.noArch = true;
  vp.parapetCol = PARAPETS[Math.floor(u('parapet') * PARAPETS.length) % PARAPETS.length];
  vp.loggiaGlazed = 0.35 + 0.3 * u('lglazed');
}

export function compose(vp) {
  const { longs, ends } = classifySides(vp);
  if (vp.public) return composePublic(vp);
  const s = vp.series;
  const lv = vp.stack.lv;
  const sectionLen = s.family === 'tower' ? 40 : s.id === '1LG-606' ? 30 : 24;
  let entrances = 0;
  for (const seg of longs) {
    clearDoors(seg, true);
    if (seg.yard) entrances += planEntrances(vp, seg, sectionLen);
  }
  if (!entrances && longs.length) {
    const seg = longs.reduce((a, b) => (b.L > a.L ? b : a));
    seg.yard = true;
    planEntrances(vp, seg, sectionLen);
  }
  // A glazed public ground floor along an avenue (the long slabs).
  for (const seg of longs) {
    if (seg.yard || seg.kind !== KIND_STREET || seg.street < 2 || seeded(vp, 'pubgf', seg.key) > 0.35 || !seg.N) continue;
    glazeGround(vp, seg, 0.4);
  }
  // Loggias and balconies in columns.
  for (const seg of longs) {
    seg.balc = [];
    seg.bays = [];
    if (lv < 3 || !seg.N || s.ship) continue;
    const loggia = s.id === '1LG-504' || s.id === '137' || s.family === 'tower';
    const step = seg.yard ? 3 : 2;
    const off = Math.floor(seeded(vp, 'loff', seg.key) * step);
    for (let k = 0; k < seg.N; k++) {
      if ((k + off) % step || seg.cols[k] !== COL_WIN) continue;
      const xc = axisX(seg, k);
      const half = Math.min(seg.a - 0.1, 3.2) / 2;
      for (let fi = 1; fi < lv; fi++) {
        const b = { fi, k0: k, k1: k, x0: xc - half, x1: xc + half, depth: loggia ? 1.2 : 0.9, kind: 2 };
        if (loggia) {
          b.var = 'loggia';
          b.col = vp.parapetCol;
          b.glazed = seeded(vp, 'lg', seg.key, k, fi) < vp.loggiaGlazed;
          b.sideMat = vp.wallMat;
        }
        seg.balc.push(b);
      }
    }
  }
  for (const seg of ends) {
    clearDoors(seg, true);
    seg.balc = [];
    seg.bays = [];
    const n = seg.N || 0;
    const keep = s.family === 'tower' ? new Set([Math.max(0, (n >> 1) - 1), n >> 1]) : new Set();
    for (let k = 0; k < n; k++) if (!keep.has(k)) seg.cols[k] = COL_BLIND;
  }
}

function composePublic(vp) {
  let main = null;
  for (const seg of vp.segs) {
    if (!seg.cols || !seg.N) continue;
    seg.balc = [];
    seg.bays = [];
    clearDoors(seg, true);
    if (seg.side === 'end' && seg.L < 26) {
      for (let k = 0; k < seg.N; k++) seg.cols[k] = COL_BLIND;
      continue;
    }
    if (!main || (seg.kind === KIND_STREET) > (main.kind === KIND_STREET) || ((seg.kind === KIND_STREET) === (main.kind === KIND_STREET) && seg.L > main.L)) main = seg;
  }
  for (const seg of vp.segs) {
    if (!seg.cols || !seg.N || seg.cols.every((c) => c === COL_BLIND)) continue;
    glazeGround(vp, seg, 0.2, seg === main);
  }
}

/** Glaze the ground floor of a wall: plate glass on every axis, glazed doors at the entrances. */
function glazeGround(vp, seg, y0, withDoor = false) {
  const st = vp.stack;
  const gTop = st.floors[0].y1 - 0.45;
  if (gTop - y0 < 2.2 || vp.raised) return;
  seg.glazedBase = true;
  const doorK = withDoor ? seg.N >> 1 : -1;
  for (let k = 0; k < seg.N; k++) {
    if (seg.cols[k] !== COL_WIN) continue;
    const xc = axisX(seg, k);
    if (k === doorK) {
      const w = Math.min(2.2, seg.a - 0.4);
      seg.cols[k] = COL_DOOR;
      addOpen(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.12, y1: Math.min(gTop, 2.9), head: HEAD_FLAT, rise: 0, back: true, leaf: LEAF_GLASS, glassDoor: true });
      continue;
    }
    const w = seg.a - 0.3;
    seg.cols[k] = COL_SHOP;
    addOpen(seg, { type: COL_SHOP, x0: xc - w / 2, x1: xc + w / 2, y0: y0 + 0.15, y1: gTop, head: HEAD_FLAT, rise: 0 });
  }
  seg.shops = true;
}

/** Ribbons on the ships and the public buildings; wide windows elsewhere. */
export function window(vp, seg, k, fi, w) {
  if (!w || w.stair) return w;
  const xc = axisX(seg, k);
  if (vp.ribbon && fi > 0) {
    const half = (seg.a - (vp.public ? 0.2 : 0.28)) / 2;
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.glz = vp.public ? GLZ_SHOP : GLZ_THREE;
    if (vp.public) {
      const fl = vp.stack.floors[fi];
      w.y0 = Math.max(w.y0 - 0.2, fl.y0 + 0.8);
    }
    return w;
  }
  if (vp.public) {
    const half = Math.min(1.1, (seg.a - 0.8) / 2);
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.glz = GLZ_THREE;
    return w;
  }
  const width = Math.min(vp.B.winW, seg.a - 0.7);
  w.x0 = xc - width / 2;
  w.x1 = xc + width / 2;
  w.glz = width > 1.75 ? GLZ_THREE : w.glz;
  return w;
}

export function decorate(E, seg) {
  const { W, vp, level } = E;
  if (level === 0 || !seg.cols || !seg.N) return;
  const st = vp.stack;
  const relief = level === 2;
  for (const o of seg.open) {
    if (!o.entrance) continue;
    const xc = (o.x0 + o.x1) / 2;
    canopy(E, xc - 1.3, xc + 1.3, o.y1 + 0.25, 1.5, 0.14, true);
    landing(E, o.x0 - 0.5, o.x1 + 0.5, o.y0 - 0.015, 1.3);
  }
  // The slab over a glazed ground floor.
  if (seg.glazedBase) {
    const y = st.floors[0].y1 - 0.38;
    band(E, -0.05, seg.L + 0.05, y, y + 0.22, vp.public ? 2.0 : 1.2, SLAB, MAT_PANEL_PAINT);
  }
  const ribbonRows = vp.ribbon && seg.side !== 'end';
  if (ribbonRows) {
    // The ribbons: dark piers between the panes (public), or white and yellow spandrels (the ships).
    W.target(E.shell);
    for (let fi = 1; fi < st.lv; fi++) {
      const row = [];
      for (let k = 0; k < seg.N; k++) {
        const w = windowAt(vp, seg, k, fi);
        if (w && !w.stair && !w.door) row.push(w);
      }
      if (row.length < 2) continue;
      const ya = row[0].y0;
      const yb = row[0].y1;
      if (vp.public) {
        W.surf(SURF_PLAIN, MAT_PANEL_PAINT).cell().win().col(PIER_DARK);
        wallAround(row[0].x0, row[row.length - 1].x1, ya, yb, row, (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0.006));
      } else if (fi % 2 === 0) {
        W.surf(SURF_PLAIN, MAT_PANEL_PAINT).cell().win().col(SHIP_STRIPE);
        const prev = st.floors[fi - 1];
        W.face(0.05, Math.max(prev.y0 + 0.1, yb - (st.floors[fi].y1 - st.floors[fi].y0)), seg.L - 0.05, ya - 0.06, 0.006);
      }
    }
  }
  if (vp.public && vp.fins && relief && seg.side !== 'end') {
    const xs = [];
    for (let k = 0; k <= seg.N; k++) xs.push(seg.m0 + k * seg.a);
    fins(E, xs, st.floors[Math.min(1, st.lv - 1)].y0, st.friezeY, 0.4, FIN);
  }
  if (!relief || vp.public || vp.wallMat === MAT_BRICK) return;
  // Panel joints: every axis and every storey (ends: every 3.2 m).
  const xs = [];
  if (seg.side === 'end') {
    const n = Math.max(1, Math.round(seg.L / 3.2));
    for (let i = 1; i < n; i++) xs.push((i * seg.L) / n);
  } else for (let k = 0; k <= seg.N; k++) xs.push(seg.m0 + k * seg.a);
  const ys = [];
  for (let i = 1; i < st.lv; i++) ys.push(st.floors[i].y0);
  panelJoints(E, 0, seg.L, st.plinth, st.friezeY, xs, ys, JOINT);
}

