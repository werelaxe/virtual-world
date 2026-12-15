/**
 * Contemporary buildings (docs/style/architecture.md 3.13), in the three types of the document:
 * - `infill`, the contextual house in the old core: plaster or ventilated stone-look slabs in the colour of its
 *   nearest historic neighbour (a shade off), a regular grid of windows a little too wide and too square, thin
 *   stuck-on surrounds, a polished granite ground floor with shop glazing and a garage gate, half of them the
 *   open mouth of an underground parking ramp;
 * - `business`, the office centre: a glass curtain wall (the core's `curtain`) or stone-clad piers with dark
 *   glass between them, a fully glazed ground floor 4.5-5 m high with glazed doors;
 * - `complex`, the residential complex: a concrete frame whose slab edges show as bands at every floor, brick,
 *   cassette or panel infill in beige, terracotta, grey or white, continuous glazed loggias in columns, a
 *   stone-faced stylobate with shops.
 */
import { MAT_PLASTER, MAT_BRICK, MAT_GLASS, GLZ_SHOP, GLZ_PLASTIC, HEAD_FLAT, T_BAND, T_NONE, STYLES } from '../styles.js';
import { facadeColors } from '../colors.js';
import {
  COL_WIN, COL_DOOR, COL_SHOP, COL_SHOPDOOR, LEAF_GLASS, LEAF_OPEN, LEAF_SECTIONAL, MAT_PANEL_PAINT, MAT_CASSETTE,
  MAT_STONE_SLAB, MAT_GRANITE,
} from './consts.js';
import { ownStyle, seeded, rgb, lin, axisX, addOpen, clearDoors, longest, pick, historicShare, KIND_STREET } from './util.js';
import { rampMouth, band, strips } from '../elements/modern.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const STONE = ['#d9d0bd', '#cdbfa6', '#c9c5bc', '#b9b2a6'];
const COMPLEX = ['#d8c8ad', '#b86f52', '#c9c6be', '#e4e1da', '#a85d44', '#d2b48f'];
const GRANITE = ['#5a4c48', '#4a4a4c', '#6b5d57', '#3f3d3d'];
const PIERS = ['#d6d0c4', '#8d8984', '#b9b1a3', '#5e5b58'];
const SLAB_EDGE = ['#e8e6e0', '#bdbbb5', '#d8d6d0'];
const RESIDENTIAL = new Set(['apartments', 'residential', 'house', 'dormitory', 'detached', 'terrace']);
const OFFICE = new Set(['office', 'commercial', 'retail', 'hotel', 'bank', 'government', 'public']);

/** The type of a contemporary building. */
export function contemporaryType(vp, ctx) {
  const k = vp.kind;
  const lv = vp.lvData;
  if (OFFICE.has(k)) return 'business';
  const core = historicShare(ctx) > 0.45;
  if (lv >= 10) return 'complex';
  if (core) return seeded(vp, 'ctype') < 0.85 ? 'infill' : RESIDENTIAL.has(k) ? 'complex' : 'business';
  return pick([['infill', 0.15], ['business', 0.25], ['complex', 0.6]], seeded(vp, 'ctype'));
}

export function prepare(vp, ctx) {
  const type = contemporaryType(vp, ctx);
  vp.ctype = type;
  const B = vp.B;
  if (type === 'infill') ownStyle(vp, { g: 1.3, plinth: [0.2, 0.4] });
  else if (type === 'business') ownStyle(vp, { g: 1.5, plinth: [0.1, 0.25], shops: false });
  else ownStyle(vp, { g: 1.35, plinth: [0.2, 0.5] });
  if (B._mod !== 'contemporary') {
    B._mod = 'contemporary';
    const u = (n) => seeded(vp, 'ct', n);
    B.wide = false;
    B.headSeg = false;
    B.risalit = false;
    // half of the office centres are glass curtain walls, nothing else is (the core's own share is undone)
    B.curtain = type === 'business' && u('curtain') < 0.5;
    if (type === 'infill') {
      B.pitch = 2.9 + 0.5 * u('pitch');
      B.winW = 1.5 + 0.3 * u('ww');
      B.winH = 1.65 + 0.25 * u('wh');
      const t = u('surround') < 0.55 ? T_BAND : T_NONE;
      B.treat = { g: T_NONE, b: t, m: t, t };
      B.gate = u('gate') < 0.55;
      B.ramp = u('ramp') < 0.5;
    } else if (type === 'business') {
      B.pitch = 3.0 + 0.6 * u('pitch');
      B.winW = 2.0;
      B.winH = 2.0;
      B.em = 0.5;
      B.treat = { g: T_NONE, b: T_NONE, m: T_NONE, t: T_NONE };
      B.balc = false;
      B.bay = false;
    } else {
      B.pitch = 3.0 + 0.6 * u('pitch');
      B.winW = u('wwide') < 0.3 ? 2.1 : 1.6;
      B.winH = 1.8;
      B.treat = { g: T_NONE, b: T_NONE, m: T_NONE, t: T_NONE };
      B.balc = false; // loggias are planned by the module
      B.bay = false;
    }
  }
}

export function dress(vp, ctx) {
  const c = vp.colors;
  const u = (n) => seeded(vp, 'ct', n);
  const one = (list, n) => rgb(list[Math.floor(u(n) * list.length) % list.length]);
  vp.groundMat = undefined;
  if (vp.ctype === 'infill') {
    const stone = u('stone') < 0.5;
    vp.wallMat = stone ? MAT_STONE_SLAB : MAT_PLASTER;
    // the colour of the nearest historic neighbour, a shade off: it should look slightly wrong next to it
    const nb = neighbour(vp, ctx);
    let wall = stone ? one(STONE, 'stonec') : c.wall;
    if (nb && ctx && ctx.cityStyle) {
      const nc = facadeColors(nb, ctx.cityStyle).wall;
      const g = (nc[0] + nc[1] + nc[2]) / 3;
      wall = nc.map((v) => clamp(Math.round(g + (v - g) * 0.7 + 8), 0, 255));
    }
    c.wall = wall;
    c.trim = wall.map((v) => clamp(Math.round(v * 1.08 + 10), 0, 255));
    vp.groundMat = MAT_GRANITE;
    c.ground = one(GRANITE, 'granite');
    c.plinth = c.ground;
  } else if (vp.ctype === 'business') {
    if (vp.B.curtain) {
      vp.wallMat = MAT_GLASS;
      c.wall = rgb(['#5c7484', '#56706a', '#6e6a5a', '#4f6377'][Math.floor(u('glass') * 4)]);
    } else {
      vp.wallMat = MAT_STONE_SLAB;
      c.wall = one(PIERS, 'piers');
    }
    vp.groundMat = MAT_GRANITE;
    c.ground = one(GRANITE, 'granite');
    c.plinth = c.ground;
    c.trim = c.wall;
  } else {
    const t = u('infillmat');
    vp.wallMat = t < 0.4 ? MAT_BRICK : t < 0.7 ? MAT_CASSETTE : MAT_PANEL_PAINT;
    c.wall = one(COMPLEX, 'complexc');
    c.trim = c.wall;
    vp.groundMat = MAT_STONE_SLAB;
    c.ground = one(STONE, 'stylobate');
    c.plinth = rgb('#6e6862');
    vp.slabCol = lin(SLAB_EDGE[Math.floor(u('slab') * SLAB_EDGE.length)]);
  }
  c.court = c.wall;
  c.party = c.wall;
  c.frame = 0;
  vp.courtMat = vp.wallMat;
  vp.noArch = true;
}

/** The nearest pre-1917 house within 45 m of the volume (by the centres of their outlines). */
function neighbour(vp, ctx) {
  if (!ctx || !ctx.buildings) return null;
  const cx = (vp.bbox[0] + vp.bbox[2]) * 50;
  const cy = (vp.bbox[1] + vp.bbox[3]) * 50;
  let best = null;
  let bestD = 4500 * 4500;
  for (const b of ctx.buildings) {
    if (b.id === vp.v.id || b.id === vp.bid || !STYLES[b.ar] || !STYLES[b.ar].pre1917 || !Array.isArray(b.p) || !b.p[0]) continue;
    const r = b.p[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) {
      if (r[k] < x0) x0 = r[k];
      if (r[k] > x1) x1 = r[k];
      if (r[k + 1] < y0) y0 = r[k + 1];
      if (r[k + 1] > y1) y1 = r[k + 1];
    }
    const d = ((x0 + x1) / 2 - cx) ** 2 + ((y0 + y1) / 2 - cy) ** 2;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function compose(vp) {
  const st = vp.stack;
  const lv = st.lv;
  const gTop = st.floors[0].y1 - 0.3;
  const main = longest(vp, KIND_STREET) || longest(vp);
  if (vp.ctype === 'business') {
    for (const seg of vp.segs) {
      if (!seg.cols || !seg.N || vp.raised) continue;
      clearDoors(seg, true);
      const doorK = seg === main ? seg.N >> 1 : -1;
      for (let k = 0; k < seg.N; k++) {
        if (seg.cols[k] !== COL_WIN) continue;
        const xc = axisX(seg, k);
        if (k === doorK) {
          const w = Math.min(2.4, seg.a - 0.4);
          seg.cols[k] = COL_SHOPDOOR;
          addOpen(seg, { type: COL_SHOPDOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.1, y1: Math.min(3.0, gTop - 0.1), head: HEAD_FLAT, rise: 0, leaf: LEAF_GLASS });
        } else {
          const w = seg.a - 0.3;
          seg.cols[k] = COL_SHOP;
          addOpen(seg, { type: COL_SHOP, x0: xc - w / 2, x1: xc + w / 2, y0: 0.25, y1: gTop, head: HEAD_FLAT, rise: 0 });
        }
      }
      seg.shops = true;
    }
    return;
  }
  // The garage gate of an infill house: at one end of the street front, an open ramp or a sectional door.
  if (vp.ctype === 'infill' && vp.B.gate && main && main.kind === KIND_STREET && main.N >= 4 && !vp.raised && gTop > 2.9) {
    const seg = main;
    const k = seeded(vp, 'gatek') < 0.5 ? 0 : seg.N - 1;
    const xc = axisX(seg, k);
    const w = clamp(seg.a - 0.5, 2.8, 3.4);
    seg.open = seg.open.filter((o) => o.x1 < xc - w / 2 - 0.2 || o.x0 > xc + w / 2 + 0.2);
    seg.cols[k] = COL_DOOR;
    const ramp = vp.B.ramp;
    addOpen(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.02, y1: Math.min(2.7, gTop - 0.15), head: HEAD_FLAT, rise: 0, back: true, leaf: ramp ? LEAF_OPEN : LEAF_SECTIONAL, ramp, gate: true });
  }
  // Continuous glazed loggias in columns on the complexes.
  if (vp.ctype === 'complex' && lv >= 3) {
    for (const seg of vp.segs) {
      if (!seg.cols || !seg.N || seg.L < 12) continue;
      seg.balc = [];
      const step = seg.kind === KIND_STREET ? 2 : 3;
      const off = Math.floor(seeded(vp, 'coff', seg.key) * step);
      for (let k = 0; k < seg.N; k++) {
        if ((k + off) % step || seg.cols[k] !== COL_WIN) continue;
        const xc = axisX(seg, k);
        const half = Math.min(seg.a - 0.1, 3.4) / 2;
        for (let fi = 1; fi < lv; fi++) seg.balc.push({ fi, k0: k, k1: k, x0: xc - half, x1: xc + half, depth: 1.3, kind: 3, var: 'alu', capped: fi < lv - 1 });
      }
    }
  }
}

/** Curtain walls have no windows above the ground floor; stone piers frame tall dark glass. */
export function window(vp, seg, k, fi, w) {
  if (!w) return w;
  if (vp.ctype === 'business') {
    if (vp.wallMat === MAT_GLASS && fi > 0) return null;
    if (w.stair) return w;
    const fl = vp.stack.floors[fi];
    const xc = axisX(seg, k);
    const half = (seg.a - 0.75) / 2;
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.y0 = fl.y0 + 0.75;
    w.y1 = Math.min(fl.y1 - 0.3, fi === vp.stack.lv - 1 ? vp.stack.friezeY - 0.15 : fl.y1 - 0.3);
    w.glz = GLZ_SHOP;
    return w.y1 - w.y0 > 0.8 ? w : null;
  }
  if (w.stair) return w;
  const width = Math.min(vp.B.winW, seg.a - 0.6);
  const xc = axisX(seg, k);
  w.x0 = xc - width / 2;
  w.x1 = xc + width / 2;
  w.glz = GLZ_PLASTIC;
  return w;
}

export function decorate(E, seg) {
  const { vp, level } = E;
  if (level === 0 || !seg.cols) return;
  const st = vp.stack;
  for (const o of seg.open) if (o.ramp) rampMouth(E, o.x0, o.x1, o.y1);
  if (!seg.N) return;
  if (vp.ctype === 'business' && vp.wallMat !== MAT_GLASS && seg.front) {
    // stone piers standing a little proud between the glass
    const xs = [];
    for (let k = 0; k <= seg.N; k++) xs.push(seg.m0 + k * seg.a);
    strips(E, xs, 0.6, st.floors[0].y1 - 0.3, st.friezeY, 0.08, E.lin.wall, MAT_STONE_SLAB);
  } else if (vp.ctype === 'complex') {
    // slab edges at every floor
    for (let i = 1; i < st.lv; i++) band(E, 0, seg.L, st.floors[i].y0 - 0.12, st.floors[i].y0 + 0.16, 0.05, vp.slabCol, MAT_PANEL_PAINT, 1 | 8 | 16);
    band(E, 0, seg.L, st.floors[0].y1 - 0.35, st.floors[0].y1 - 0.05, 0.6, vp.slabCol, MAT_PANEL_PAINT);
  }
}
