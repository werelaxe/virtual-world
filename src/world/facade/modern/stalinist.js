/**
 * Stalinist houses (docs/style/architecture.md 3.10, 4): what the generic programme of the style row does not
 * draw by itself.
 * - generations: pre-war (1933-1941: flat planes, plain square piers, rustication on the ground floor only),
 *   post-war (1945-1955 and houses without a year: the full dress), "stripped" (from 1955 and the 1-405/1-505
 *   blocks: the same volumes without stucco, bare light brick or plain plaster, a simple cornice), and the low
 *   "German cottages" of 1945-1952 (2-3 floors, yellow or pink stucco, a small hood over the door);
 * - a rusticated two-storey base on seven post-war houses in ten (the core's `rust2`);
 * - a giant order of pilasters over the upper two floors of the main front (p = 0.4);
 * - balconies on 30-50 % of the axes from the third floor, with concrete balusters (60 %) or iron bars (40 %),
 *   French balconies on the second floor;
 * - the passages as two-storey portals: an archivolt of rusticated stone round a glazed fanlight over the
 *   passage mouth, with no windows over it.
 */
import { MAT_PLASTER, MAT_SILICATE, T_NONE, T_BAND, T_ARCH } from '../styles.js';
import { SURF_TRIM, SURF_WINDOW, SURF_CUT, TRIM_PLAIN, TRIM_FLUTES, TRIM_MOULD, TRIM_RUST } from '../writer.js';
import { COL_WIN, COL_ARCH, LIT_NEVER } from './consts.js';
import { ownStyle, seeded, rgb, axisX, KIND_STREET, longest } from './util.js';
import { hashFloat } from '../../../core/rng.js';

const STUCCO = ['#d9c48f', '#d8b9a0', '#e0cf9e', '#cfb6a2'];
const GLZ_GRID = 1;
const winBits = (head, lit, treat) => (head & 3) | ((lit & 3) << 2) | ((treat & 7) << 4);
const segHash = (seg) => (seg.key * 37 + 11) & 255;

/** Generation of a stalinist house. */
export function generationOf(v, house, box) {
  const yr = Number(v.yr || (house && house.yr)) || 0;
  const lv = Math.max(1, Math.round(v.lv) || 1);
  if (lv <= 3 && box && box.L <= 40 && box.D >= 10 && (!yr || (yr >= 1944 && yr <= 1955))) return 'cottage';
  if (yr >= 1955) return 'stripped';
  if (yr && yr < 1942) return 'prewar';
  return 'postwar';
}

export function prepare(vp) {
  const gen = generationOf(vp.v, vp.house, vp.box);
  vp.gen = gen;
  if (gen === 'cottage') ownStyle(vp, { shops: false, plinth: [0.5, 0.7], g: 1.0, corH: 0.45, corP: 0.5, frieze: 0.3 });
  else if (gen === 'stripped') ownStyle(vp, { corH: 0.45, corP: 0.55 });
  const B = vp.B;
  if (B._mod !== 'stalinist') {
    B._mod = 'stalinist';
    const u = (n) => seeded(vp, 'st', n);
    B.archHead = 0; // the passage mouth is flat: the portal over it carries the arch
    if (gen === 'cottage') {
      B.sym = true;
      B.corId = 'simple';
      B.rust = MAT_PLASTER;
      B.rust2 = false;
      B.balc = false;
      B.bay = false;
      B.risalit = false;
      B.pitch = 3.0;
      B.winW = 1.2;
      B.winH = 1.5;
      B.treat = { g: T_BAND, b: T_BAND, m: T_BAND, t: T_BAND };
      B.key = { g: false, b: false, m: false, t: false };
      B.cottageHood = u('hood') < 0.6;
    } else if (gen === 'stripped') {
      B.corId = 'simple';
      B.rust = MAT_PLASTER;
      B.rust2 = false;
      B.pil = false;
      B.quoins = false;
      B.treat = { g: T_NONE, b: T_BAND, m: T_NONE, t: T_NONE };
      B.key = { g: false, b: false, m: false, t: false };
      B.brick = u('brick') < 0.45;
    } else if (gen === 'prewar') {
      B.rust2 = false;
      B.treat = { g: T_NONE, b: T_BAND, m: T_BAND, t: T_NONE };
      B.giant = u('giant') < 0.3;
      B.giantFlutes = false;
    } else {
      B.rust2 = u('rust2') < 0.7;
      B.giant = u('giant') < 0.4;
      B.giantFlutes = u('flutes') < 0.5;
      if (B.treat.b < T_ARCH) B.treat.b = T_ARCH;
    }
    B.ironBalc = u('iron') < 0.4;
    B.balcShare = 0.3 + 0.2 * u('share');
  }
}

export function dress(vp) {
  const c = vp.colors;
  const u = (n) => seeded(vp, 'st', n);
  if (vp.gen === 'cottage') {
    c.wall = rgb(STUCCO[Math.floor(u('stucco') * STUCCO.length)]);
    c.ground = c.wall;
    c.trim = rgb('#efe9dc');
  } else if (vp.gen === 'stripped' && vp.B.brick) {
    vp.wallMat = MAT_SILICATE;
    c.wall = rgb(['#d8d2c4', '#cfc8b8', '#e0dacb'][Math.floor(u('bcol') * 3)]);
    c.ground = c.wall;
    c.trim = rgb('#ebe6da');
    if (vp.allFront) vp.courtMat = MAT_SILICATE;
  }
}

export function compose(vp) {
  const B = vp.B;
  const lv = vp.stack.lv;
  const main = longest(vp, KIND_STREET);
  vp.giantSeg = B.giant && lv >= 5 && main ? main : null;
  for (const seg of vp.segs) {
    if (!seg.cols || !seg.N || !seg.front) continue;
    // Portals over the passages of the street fronts.
    for (const o of seg.open) {
      if (o.type !== COL_ARCH || !o.real || seg.kind !== KIND_STREET || vp.gen === 'cottage' || lv < 3) continue;
      const wd = o.x1 - o.x0;
      const fl1 = vp.stack.floors[1];
      const top = Math.min(fl1.y1 - 0.35, o.y1 + wd / 2 + 2.4);
      const R = wd / 2;
      if (top - R < o.y1 + 0.2 || wd < 2.2) continue;
      o.portal = top;
      o.spring = top - R;
    }
    // Balconies: whole columns from the third floor, French balconies on the second.
    if (seg.kind !== KIND_STREET || lv < 4 || !B.balc) {
      if (vp.gen === 'cottage') seg.balc = [];
      continue;
    }
    seg.balc = [];
    const row = vp.rowsS[2] || vp.rowsS[1];
    if (!row) continue;
    const a = seg.a;
    const step = B.balcShare >= 0.4 ? 2 : 3;
    const off = Math.floor(seeded(vp, 'boff', seg.key) * step);
    const hasBay = (k) => seg.bays.some((b) => b.k === k);
    const portalAt = (k) => seg.open.some((o) => o.portal && o.x0 < axisX(seg, k) + a / 2 && o.x1 > axisX(seg, k) - a / 2);
    const kind = B.ironBalc ? 0 : 1;
    for (let k = 0; k < seg.N; k++) {
      if ((k + off) % step || seg.cols[k] !== COL_WIN || hasBay(k) || portalAt(k)) continue;
      const half = Math.min(a - 0.15, Math.max(row.w + 0.9, 1.8)) / 2;
      const xc = axisX(seg, k);
      const top = vp.giantSeg === seg ? lv - 2 : lv - 1;
      for (let fi = 2; fi <= top; fi++) seg.balc.push({ fi, k0: k, k1: k, x0: xc - half, x1: xc + half, depth: kind ? 1.0 : 0.8, kind });
      // the French balcony under the column
      const fh = Math.min(row.w + 0.3, a - 0.3) / 2;
      seg.balc.push({ fi: 1, k0: k, k1: k, x0: xc - fh, x1: xc + fh, depth: 0.28, kind: 0 });
    }
  }
}

/** No windows in the wall over a portal. */
export function window(vp, seg, k, fi, w) {
  if (!w || fi === 0 || !seg.archTop) return w;
  for (const o of seg.open) {
    if (o.portal && o.portal > w.y0 - 0.3 && o.x0 - 0.7 < w.x1 && o.x1 + 0.7 > w.x0) return null;
  }
  return w;
}

export function decorate(E, seg) {
  const { vp, level } = E;
  if (level === 0 || !seg.cols || !seg.N) return;
  for (const o of seg.open) if (o.portal) portal(E, seg, o);
  if (vp.giantSeg === seg) giantOrder(E, seg);
  if (vp.gen === 'cottage' && vp.B.cottageHood) {
    for (const o of seg.open) if (o.type === 2 && !o.back && seg.kind === KIND_STREET) hood(E, o);
  }
}

/** A two-storey portal: glazed fanlight over the passage mouth, rusticated jambs and archivolt, a keystone. */
function portal(E, seg, o) {
  const { W, vp, lin, level } = E;
  const { x0, x1 } = o;
  const top = o.portal;
  const spring = o.spring;
  const R = (x1 - x0) / 2;
  const xc = (x0 + x1) / 2;
  const B = vp.B;
  const rustUp = vp.wallMat === MAT_PLASTER && B.rust2 && vp.stack.lv > 3;
  const wallCol = rustUp ? lin.ground : lin.wall;
  const wallMat = vp.wallMat === MAT_PLASTER ? (rustUp ? B.rust : MAT_PLASTER) : vp.wallMat;
  W.target(E.shell);
  // the fanlight, in small panes, dark by day and night
  W.surf(SURF_WINDOW, 0, vp.colors.frame).col(wallCol);
  W.cell((x1 - x0) / 0.02, (top - o.y1) / 0.04, 200, segHash(seg)).win(1, winBits(0, LIT_NEVER, 0), GLZ_GRID, 0);
  W.face(x0, o.y1, x1, top, 0.012, 0, 0, 1, 1);
  // the wall outside the arch head, cut by the shader along the curve
  W.surf(SURF_CUT, wallMat).col(wallCol).cell(2, 0, (x1 - x0) / 0.02, R / 0.02).win();
  W.face(x0, spring, x1, top, 0.02, 0, 0, 1, 1);
  // a transom bar between the passage and the fanlight
  W.surf(SURF_TRIM).cell(TRIM_PLAIN).win().col(lin.trim, 0.9);
  W.box(x0, x1, o.y1, o.y1 + 0.22, 0, 0.08, 1 | 8 | 16);
  // rusticated jambs and the archivolt
  const jw = 0.5;
  const pj = 0.12;
  W.target(level === 2 ? E.detail : E.shell);
  W.surf(SURF_TRIM).cell(TRIM_RUST).col(lin.trim);
  W.box(x0 - jw, x0, vp.stack.plinth, spring, 0, pj, 1 | 2 | 4);
  W.box(x1, x1 + jw, vp.stack.plinth, spring, 0, pj, 1 | 2 | 4);
  const n = level === 2 ? 9 : 5;
  const Ro = R + jw;
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI * (1 - i / n);
    const a1 = Math.PI * (1 - (i + 1) / n);
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    W.cell(i % 2 ? TRIM_RUST : TRIM_PLAIN);
    // front face of the voussoir ring
    W.quad([xc + R * c0, spring + R * s0, pj, xc + R * c1, spring + R * s1, pj, xc + Ro * c1, spring + Ro * s1, pj, xc + Ro * c0, spring + Ro * s0, pj], [0, 0, 1]);
    // its outer and inner faces
    const am = (a0 + a1) / 2;
    W.quad([xc + Ro * c0, spring + Ro * s0, pj, xc + Ro * c1, spring + Ro * s1, pj, xc + Ro * c1, spring + Ro * s1, 0, xc + Ro * c0, spring + Ro * s0, 0], [Math.cos(am), Math.sin(am), 0]);
    if (level === 2) W.quad([xc + R * c1, spring + R * s1, pj, xc + R * c0, spring + R * s0, pj, xc + R * c0, spring + R * s0, 0.02, xc + R * c1, spring + R * s1, 0.02], [-Math.cos(am), -Math.sin(am), 0]);
  }
  // keystone
  W.cell(TRIM_MOULD).col(lin.trim, 1.05);
  W.box(xc - 0.22, xc + 0.22, top - 0.1, top + jw + 0.15, 0, pj + 0.06, 1 | 2 | 4 | 8);
  W.target(E.shell);
}

/** Pilasters over the upper two floors of the main front, with bases and capitals, at the axis boundaries. */
function giantOrder(E, seg) {
  const { W, vp, lin } = E;
  const st = vp.stack;
  const lv = st.lv;
  const y0 = st.floors[lv - 2].y0 + 0.05;
  const y1 = st.friezeY;
  if (y1 - y0 < 3) return;
  const row = vp.rowsS[lv - 2] || vp.rowsS[lv - 1];
  const a = seg.a;
  const half = Math.max(0.16, Math.min(0.28, ((a - (row ? row.w : 1.4)) / 2) - 0.32));
  W.target(E.detail);
  W.win();
  for (let k = 0; k <= seg.N; k++) {
    if (seg.ris && ((k > 0 && seg.ris[k - 1]) || (k < seg.N && seg.ris[k]))) continue;
    const u = seg.m0 + k * a;
    if (seg.balc.some((b) => b.fi >= lv - 2 && b.x0 < u + half && b.x1 > u - half)) continue;
    W.surf(SURF_TRIM).cell(vp.B.giantFlutes ? TRIM_FLUTES : TRIM_PLAIN).col(lin.trim);
    W.box(u - half, u + half, y0 + 0.3, y1 - 0.4, 0, 0.1, 1 | 2 | 4);
    W.cell(TRIM_MOULD);
    W.box(u - half - 0.06, u + half + 0.06, y0, y0 + 0.3, 0, 0.14, 1 | 2 | 4 | 8);
    W.box(u - half - 0.09, u + half + 0.09, y1 - 0.4, y1, 0, 0.16, 1 | 2 | 4 | 16);
  }
  W.target(E.shell);
}

/** The little gabled hood over the door of a German cottage. */
function hood(E, o) {
  const { W, lin } = E;
  const x0 = o.x0 - 0.35;
  const x1 = o.x1 + 0.35;
  const y = o.y1 + 0.18;
  const d = 0.7;
  const rise = (x1 - x0) * 0.22;
  const xm = (x0 + x1) / 2;
  W.target(E.shell);
  W.surf(SURF_TRIM).cell(TRIM_MOULD).win().col(lin.trim);
  W.box(x0, x1, y, y + 0.12, 0, d, 1 | 2 | 4 | 16);
  // the pediment face and the two slopes of its roof
  W.cell(TRIM_PLAIN);
  W.tri([x0, y + 0.12, d, x1, y + 0.12, d, xm, y + 0.12 + rise, d], [0, 0, 1]);
  W.surf(SURF_TRIM).cell(TRIM_PLAIN).col(lin.trim, 0.8);
  const l = Math.hypot(xm - x0, rise);
  W.quad([x0 - 0.05, y + 0.1, d + 0.05, xm, y + 0.14 + rise, d + 0.05, xm, y + 0.14 + rise, 0, x0 - 0.05, y + 0.1, 0], [-rise / l, (xm - x0) / l, 0]);
  W.quad([xm, y + 0.14 + rise, d + 0.05, x1 + 0.05, y + 0.1, d + 0.05, x1 + 0.05, y + 0.1, 0, xm, y + 0.14 + rise, 0], [rise / l, (xm - x0) / l, 0]);
}
