/**
 * Constructivism (docs/style/architecture.md 3.9): plain rendered prisms with no relief but thin slab lines.
 * - smooth cement render, the shabbiest in the city (MAT_RENDER: stains and patches, brick showing through);
 * - squarish windows, on half of the houses tied into horizontal ribbons by a darker painted strip with narrow
 *   piers; corner windows on a fifth (relief level); the stair over each entrance glazed in one vertical strip;
 * - a half-cylinder stair tower on three houses in ten, taller than the block, with its own glazed strip;
 * - thin cantilevered balcony slabs stacked in columns, with solid parapets or tube railings;
 * - entrances under a thin concrete slab on round posts; flat-topped passages.
 */
import { GLZ_THREE, GLZ_GRID, HEAD_FLAT } from '../styles.js';
import { SURF_PLAIN, wallAround } from '../writer.js';
import { COL_WIN, COL_DOOR, COL_STAIR, LIT_STAIR, MAT_RENDER, SHEET_DOOR, MARK_INTERCOM } from './consts.js';
import { ownStyle, seeded, axisX, longest, KIND_STREET } from './util.js';
import { canopy, roundTower, sheet, STEEL_DOORS } from '../elements/modern.js';
import { hashFloat } from '../../../core/rng.js';
import { windowAt } from '../plan.js';

export function prepare(vp) {
  ownStyle(vp, { plinth: [0.3, 0.5] });
  const B = vp.B;
  if (B._mod !== 'constructivism') {
    B._mod = 'constructivism';
    B.archHead = 0;
    B.headSeg = false;
    B.wide = false;
    B.winW = 1.45 + 0.35 * seeded(vp, 'cw');
  }
  vp.ribbon = seeded(vp, 'ribbon') < (vp.st.stripP || 0.5);
  vp.cornerWin = !vp.ribbon && seeded(vp, 'corner') < 0.25;
  vp.towerP = seeded(vp, 'tower') < 0.3;
  vp.stairStrip = seeded(vp, 'stairstrip') < 0.6;
  vp.balcVar = seeded(vp, 'balcvar') < 0.6 ? 'solid' : 'tube';
}

export function dress(vp) {
  vp.wallMat = MAT_RENDER;
  if (vp.allFront) vp.courtMat = MAT_RENDER;
}

export function compose(vp) {
  const main = longest(vp, KIND_STREET) || longest(vp);
  const lv = vp.stack.lv;
  vp.tower = null;
  for (const seg of vp.segs) {
    if (!seg.cols || !seg.N || !seg.front) continue;
    // Stairs over the doors: one glazed strip each.
    const doors = [];
    for (const o of seg.open) {
      if (o.type !== COL_DOOR) continue;
      const k = Math.max(0, Math.min(seg.N - 1, Math.floor(((o.x0 + o.x1) / 2 - seg.m0) / seg.a)));
      doors.push(k);
      o.canopy = true;
      o.head = HEAD_FLAT;
      o.rise = 0;
      if (vp.stairStrip && seg.cols[k] === COL_DOOR) seg.cols[k] = COL_STAIR;
    }
    // A round stair tower on the main front, over a door (or the middle axis).
    if (seg === main && vp.towerP && lv >= 3 && seg.N >= 5 && seg.a >= 2.6 && !vp.raised) {
      const k = doors.length ? doors[0] : seg.N >> 1;
      if (k > 0 && k < seg.N - 1) {
        const r = Math.min(2.6, seg.a * 0.8);
        vp.tower = { seg, k, xc: axisX(seg, k), r };
        seg.cols[k] = COL_STAIR;
        for (const o of seg.open) if (o.type === COL_DOOR && o.x0 < axisX(seg, k) + r && o.x1 > axisX(seg, k) - r) o.inTower = true;
      }
    }
    // Balconies: one or two stacked columns of thin slabs on the street fronts.
    seg.balc = [];
    if (!vp.B.balc || lv < 3 || seg.kind !== KIND_STREET || seg.N < 3) continue;
    const ks = seg.N >= 6 ? [1, seg.N - 2] : [seg.N >> 1];
    for (const k of ks) {
      if (seg.cols[k] !== COL_WIN) continue;
      if (vp.tower && vp.tower.seg === seg && Math.abs(k - vp.tower.k) <= 1) continue;
      const half = Math.min(seg.a - 0.15, 3.0) / 2;
      const xc = axisX(seg, k);
      for (let fi = 1; fi < lv; fi++) seg.balc.push({ fi, k0: k, k1: k, x0: xc - half, x1: xc + half, depth: 1.0, kind: 2, var: vp.balcVar });
    }
  }
}

/** Ribbons, corner windows and the glazed stair strips. */
export function window(vp, seg, k, fi, w) {
  if (!w) return w;
  if (w.stair) {
    if (!vp.stairStrip || !seg.front) return w;
    if (vp.tower && vp.tower.seg === seg && vp.tower.k === k) return null;
    const fl = vp.stack.floors[fi];
    const xc = (w.x0 + w.x1) / 2;
    const half = Math.min(0.75, (seg.a - 0.5) / 2);
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.y0 = fl.y0 + 0.3;
    w.y1 = fl.y1 - 0.12;
    if (fi === vp.stack.lv - 1) w.y1 = Math.min(w.y1, vp.stack.friezeY - 0.15);
    if (w.y1 - w.y0 < 0.6) return null;
    w.glz = GLZ_GRID;
    w.lit = LIT_STAIR;
    return w;
  }
  if (vp.tower && vp.tower.seg === seg && Math.abs(axisX(seg, k) - vp.tower.xc) < vp.tower.r + 0.6) return null;
  if (vp.ribbon && seg.front && !w.door) {
    const xc = axisX(seg, k);
    const half = (seg.a - 0.34) / 2;
    w.x0 = xc - half;
    w.x1 = xc + half;
    w.glz = GLZ_THREE;
  } else if (vp.cornerWin && seg.front && !w.door && fi > 0) {
    const prev = vp.segs[seg.prev];
    const next = vp.segs[seg.next];
    if (k === 0 && seg.turn0 > 1.2 && prev && prev.front) w.x0 = 0.06;
    if (k === seg.N - 1 && seg.turn1 > 1.2 && next && next.front) w.x1 = seg.L - 0.06;
  }
  return w;
}

export function decorate(E, seg) {
  const { W, vp, level } = E;
  if (!seg.cols) return;
  const st = vp.stack;
  const t = vp.tower;
  if (t && t.seg === seg) drawTower(E, seg, t);
  if (level === 0 || !seg.N) return;
  for (const o of seg.open) {
    if (o.canopy && !o.inTower) canopy(E, o.x0 - 0.45, o.x1 + 0.45, o.y1 + 0.12, 1.2, 0.1, true);
  }
  if (vp.ribbon && seg.front) {
    // The ribbons: a darker painted strip from sill to head along each floor, broken only by the stairs.
    W.target(E.shell);
    W.surf(SURF_PLAIN, MAT_RENDER).cell().win().col(E.lin.wall, 0.78);
    for (let fi = 1; fi < st.lv; fi++) {
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const ya = Math.min(...run.map((w) => w.y0)) - 0.12;
          const yb = Math.max(...run.map((w) => w.y1)) + 0.12;
          wallAround(run[0].x0 - 0.12, run[run.length - 1].x1 + 0.12, ya, yb, run, (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0.006));
        }
        run = [];
      };
      for (let k = 0; k < seg.N; k++) {
        const w = windowAt(vp, seg, k, fi);
        if (!w || w.stair || w.door) flush();
        else run.push(w);
      }
      flush();
    }
  }
}

function drawTower(E, seg, t) {
  const { vp } = E;
  const st = vp.stack;
  const top = vp.H + 1.2;
  const rows = [];
  const wins = [];
  let y = 0;
  for (let fi = 1; fi < st.lv; fi++) {
    const fl = st.floors[fi];
    const y0 = fl.y0 + (fl.y1 - fl.y0) * 0.45;
    const y1 = Math.min(y0 + 1.5, fl.y1 + (fl.y1 - fl.y0) * 0.3);
    rows.push({ y0: y, y1: y0 });
    wins.push({ y0, y1, fi, lit: LIT_STAIR });
    y = y1;
  }
  rows.push({ y0: y, y1: top });
  roundTower(E, seg, t.xc, t.r, 0, top, E.lin.wall, MAT_RENDER, { rows, wins, glz: GLZ_GRID });
  // The entrance in the face of the tower.
  const n = E.level === 2 ? 10 : 6;
  const wFace = t.r * Math.cos(Math.PI / n) + 0.02;
  const half = Math.min(0.6, t.r * Math.sin(Math.PI / n) - 0.08);
  const h = hashFloat('constr-door', vp.bid);
  sheet(E, t.xc - half, 0.15, t.xc + half, 2.3, wFace, SHEET_DOOR, MARK_INTERCOM, STEEL_DOORS[Math.floor(h * STEEL_DOORS.length) % STEEL_DOORS.length], 0);
  if (E.level > 0) canopy(E, t.xc - 1.0, t.xc + 1.0, 2.45, wFace + 1.0, 0.1, true);
}
