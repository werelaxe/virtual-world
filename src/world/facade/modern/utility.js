/**
 * Utility buildings (docs/style/architecture.md 3.15, 9.1): rows of garage boxes each with its own door colour,
 * single brick garages and metal shells, transformer substations with louvres and grey steel double doors
 * with stencils and warning triangles, block substations, kiosks glazed over a counter under a fascia, guard
 * booths, sheds and boiler houses. Windowless volumes are drawn here at every level of detail; a utility
 * building with windows (more than one storey, or large) keeps the generic plan.
 */
import { SURF_PLAIN, SURF_WINDOW, SURF_DOOR, wallAround } from '../writer.js';
import { MAT_SILICATE, MAT_BRICK, MAT_SHEET, MAT_PLASTER, GLZ_SHOP, GLZ_PLASTIC } from '../styles.js';
import { utilityKind } from '../types.js';
import {
  SHEET_DOOR, SHEET_RIBS, SHEET_GARAGE, SHEET_SECTIONAL, SHEET_FASCIA, MARK_DANGER, MARK_STENCIL, MARK_RUST,
  MARK_GRAFFITI, MAT_PANEL_PAINT, MAT_STONE_SLAB, LIT_SHOP, LIT_STAIR,
} from './consts.js';
import { seeded, rgb, lin, pick } from './util.js';
import { sheet, louvre, band, GARAGE_COLORS } from '../elements/modern.js';
import { hashFloat } from '../../../core/rng.js';

const OPEN_KINDS = new Set(['roof', 'carport', 'canopy']);
const SUB_DOOR = lin('#7a7e80');
const SLAB = lin('#a29f97');
const FASCIA = ['#b8322c', '#2f5d9a', '#2f7a4a', '#d6a823', '#e2e0da'].map(lin);
const SHELL = ['#5d6b5a', '#6b5a48', '#7c8084', '#4f6170', '#8a8a7e'].map(rgb);
const segHash = (seg) => (seg.key * 37 + 11) & 255;

export function prepare(vp) {
  vp.ukind = utilityKind(vp.v, vp.box);
}

export function dress(vp) {
  const c = vp.colors;
  const u = (n) => seeded(vp, 'ut', n);
  const k = vp.ukind;
  const key = c.key || '';
  if (/brick/i.test(key)) vp.wallMat = MAT_BRICK;
  else if (key === 'cement') vp.wallMat = MAT_PANEL_PAINT;
  else vp.wallMat = MAT_SILICATE;
  // stands of a square whose stone the map names: a dressed wall without the doors and grilles of a switch house
  const stands = vp.kind === 'grandstand' && !!vp.v.m;
  if (stands) vp.wallMat = MAT_STONE_SLAB;
  else if (k === 'shell' || k === 'kiosk') {
    vp.wallMat = MAT_SHEET;
    c.wall = k === 'kiosk' ? rgb(pick([['#e4e2dc', 0.5], ['#c9ccce', 0.3], ['#9fb3a2', 0.2]], u('kc'))) : SHELL[Math.floor(u('sc') * SHELL.length)];
  } else if (k === 'shed') {
    vp.wallMat = u('shedm') < 0.5 ? MAT_SHEET : MAT_PLASTER;
    if (vp.wallMat === MAT_PLASTER) c.wall = rgb(pick([['#7a6a55', 0.5], ['#8a7a62', 0.3], ['#6b6b5e', 0.2]], u('wood')));
  } else if (k === 'block') {
    if (u('blk') < 0.4) {
      vp.wallMat = MAT_SHEET;
      c.wall = rgb('#c4c6c4');
    }
  } else if (k === 'substation' && u('subplaster') < 0.3) {
    vp.wallMat = MAT_PLASTER;
    c.wall = rgb(pick([['#d8cf9e', 0.4], ['#cfc6b2', 0.4], ['#c9c7bf', 0.2]], u('subc')));
  }
  c.court = c.wall;
  c.ground = c.wall;
  vp.courtMat = vp.wallMat;
  if (stands || !vp.blank || OPEN_KINDS.has(vp.kind) || vp.bridge || vp.passageOnly) {
    vp.util = null;
    return;
  }
  vp.util = planUtility(vp);
}

/** Doors, louvres, glazing of a windowless utility building, per wall index. */
function planUtility(vp) {
  const k = vp.ukind;
  const u = (n) => seeded(vp, 'ut', n);
  const segs = vp.segs.filter((s) => s.kind !== 3 && s.kind !== 2 && s.L >= 0.8);
  const out = new Map();
  const add = (s, o) => {
    let l = out.get(s.index);
    if (!l) out.set(s.index, (l = []));
    l.push(o);
  };
  if (!segs.length) return { open: out, slab: false };
  const H = vp.H;
  // the side with the doors: the longest wall on a street or drive, else the longest wall
  const byLen = segs.slice().sort((a, b) => b.L - a.L);
  const street = byLen.filter((s) => s.kind === 1);
  let front = byLen[0];
  if (street.length && (k !== 'garages' || street[0].L > 0.6 * byLen[0].L)) front = street[0];
  else if (byLen.length > 1 && byLen[1].L > 0.85 * byLen[0].L && u('front') < 0.5) front = byLen[1];
  const dh = Math.min(2.15, H - 0.35);
  if (k === 'garages' || k === 'garage') {
    const n = Math.max(1, Math.round(front.L / 3.4));
    const pitch = front.L / n;
    const w = Math.min(2.55, pitch - 0.5);
    for (let i = 0; i < n; i++) {
      const xc = (i + 0.5) * pitch;
      const h = hashFloat('garage-box', vp.bid, i);
      const col = GARAGE_COLORS[Math.floor(h * GARAGE_COLORS.length * 7) % GARAGE_COLORS.length];
      const pat = h < 0.08 ? SHEET_SECTIONAL : SHEET_GARAGE;
      const marks = (h * 13) % 1 < 0.3 ? MARK_RUST : 0;
      if (w > 1.6 && dh > 1.7) add(front, { x0: xc - w / 2, x1: xc + w / 2, y0: 0, y1: dh, pat, marks: marks | ((h * 29) % 1 < 0.35 ? MARK_GRAFFITI : 0), col: pat === SHEET_SECTIONAL ? lin('#d2d1cb') : col });
    }
    return { open: out, slab: true, front };
  }
  if (k === 'shell') {
    const w = Math.min(front.L - 0.3, 2.4);
    add(front, { x0: (front.L - w) / 2, x1: (front.L + w) / 2, y0: 0.05, y1: Math.min(H - 0.15, 2.05), pat: SHEET_GARAGE, marks: MARK_RUST, col: lin(vp.colors.wall) });
    return { open: out, slab: false, front };
  }
  if (k === 'substation' || k === 'block' || k === 'boiler') {
    const n = k === 'boiler' ? 1 : front.L >= 7 ? 3 : front.L >= 4.5 ? 2 : 1;
    const w = k === 'block' ? Math.min(1.4, front.L / n - 0.4) : 1.6;
    const pitch = front.L / n;
    for (let i = 0; i < n; i++) {
      const xc = (i + 0.5) * pitch;
      if (w < 0.8) continue;
      const dy1 = Math.min(H - 0.5, 2.3);
      add(front, { x0: xc - w / 2, x1: xc + w / 2, y0: 0.1, y1: dy1, pat: SHEET_DOOR, marks: k === 'boiler' ? MARK_RUST : MARK_DANGER | MARK_STENCIL, col: k === 'boiler' ? lin('#5a4c40') : SUB_DOOR });
      // a transformer breathes through a louvred grille over each door, so the door wall never reads as a
      // plain box face
      const ly1 = Math.min(dy1 + 0.6, H - 0.3);
      if (k !== 'boiler' && ly1 - (dy1 + 0.12) >= 0.3) add(front, { x0: xc - w / 2 + 0.08, x1: xc + w / 2 - 0.08, y0: dy1 + 0.12, y1: ly1, louvre: true });
    }
    // louvres high on the other walls
    for (const s of segs) {
      if (s === front || s.L < 2) continue;
      const m = s.L >= 6 ? 2 : 1;
      for (let i = 0; i < m; i++) {
        const xc = ((i + 0.5) * s.L) / m;
        const y1 = H - 0.55;
        if (y1 - 0.6 > 1.5) add(s, { x0: xc - 0.5, x1: xc + 0.5, y0: y1 - 0.6, y1, louvre: true });
      }
    }
    return { open: out, slab: k !== 'block', front };
  }
  if (k === 'kiosk') {
    const gy1 = H - 0.55;
    if (gy1 - 0.9 > 0.6) add(front, { x0: 0.12, x1: front.L - 0.12, y0: 0.9, y1: gy1, glass: true, counter: true });
    const side = byLen.find((s) => s !== front && s.L >= 1.2);
    if (side) add(side, { x0: side.L / 2 - 0.4, x1: side.L / 2 + 0.4, y0: 0.05, y1: Math.min(2.0, H - 0.6), pat: SHEET_DOOR, marks: 0, col: lin('#8f9396') });
    return { open: out, slab: false, front, fascia: FASCIA[Math.floor(u('fascia') * FASCIA.length)] };
  }
  if (k === 'booth') {
    for (const s of segs) {
      if (s === front) {
        const w = Math.min(0.9, s.L - 0.3);
        add(s, { x0: 0.15, x1: 0.15 + w, y0: 0.05, y1: Math.min(2.05, H - 0.3), pat: SHEET_DOOR, marks: 0, col: lin('#6f7275') });
        if (s.L - w - 0.45 > 0.7) add(s, { x0: w + 0.35, x1: s.L - 0.15, y0: 1.0, y1: Math.min(2.1, H - 0.3), glass: true });
      } else if (s.L > 1.0 && H > 2.3) add(s, { x0: 0.2, x1: s.L - 0.2, y0: 1.0, y1: Math.min(2.1, H - 0.3), glass: true });
    }
    return { open: out, slab: true, front };
  }
  // shed: a plank or sheet door
  const w = Math.min(1.2, front.L - 0.4);
  if (w > 0.6) add(front, { x0: (front.L - w) / 2, x1: (front.L + w) / 2, y0: 0.03, y1: Math.min(H - 0.2, 2.0), plank: vp.wallMat !== MAT_SHEET, pat: SHEET_RIBS, marks: MARK_RUST, col: lin('#6a5a48') });
  return { open: out, slab: false, front };
}

export function emit(E, seg) {
  const vp = E.vp;
  if (!vp.util || seg.kind === 3 || seg.kind === 2) return false;
  const { W, level, lin: L } = E;
  const ops = (vp.util.open.get(seg.index) || []).slice().sort((a, b) => a.x0 - b.x0);
  const relief = level === 2;
  const d = relief ? 0.08 : 0;
  W.target(E.shell);
  W.surf(SURF_PLAIN, vp.wallMat).cell().win().col(L.wall);
  const holes = ops.filter((o) => !o.louvre);
  wallAround(0, seg.L, 0, vp.H, holes, (xa, xb, y0, y1) => W.face(xa, y0, xb, y1, 0));
  for (const o of ops) {
    if (o.louvre) {
      if (level > 0) louvre(E, o.x0, o.y0, o.x1, o.y1, lin('#8c8f90'));
      continue;
    }
    if (relief) {
      W.target(E.detail);
      W.surf(SURF_PLAIN, vp.wallMat).cell().win().col(L.wall, 0.72);
      W.side(o.x0, o.y0, o.y1, -d, 0, 1);
      W.side(o.x1, o.y0, o.y1, -d, 0, -1);
      W.flat(o.x0, o.x1, o.y1, -d, 0, -1);
      if (o.y0 > 0.02) W.flat(o.x0, o.x1, o.y0, -d, 0, 1);
      W.target(E.shell);
    }
    if (o.glass) {
      W.surf(SURF_WINDOW, 0, 0).col(L.wall);
      W.cell((o.x1 - o.x0) / 0.02, (o.y1 - o.y0) / 0.04, Math.round(o.x0 * 5) & 255, segHash(seg)).win(0, (o.counter ? LIT_SHOP : LIT_STAIR) << 2, o.counter ? GLZ_SHOP : GLZ_PLASTIC, 0);
      W.face(o.x0, o.y0, o.x1, o.y1, -d, 0, 0, 1, 1);
      if (o.counter && level > 0) {
        sheet(E, 0, 0, seg.L, o.y0, 0.01, SHEET_RIBS, 0, L.wall);
      }
    } else if (o.plank) {
      W.surf(SURF_DOOR, 0, 0).col(lin('#5f4c38'));
      W.cell(8, (o.x1 - o.x0) / 0.02, (o.y1 - o.y0) / 0.04, segHash(seg)).win();
      W.face(o.x0, o.y0, o.x1, o.y1, -d, 0, 0, 1, 1);
    } else sheet(E, o.x0, o.y0, o.x1, o.y1, -d, o.pat, o.marks || 0, o.col, Math.round(o.x0 * 7) + seg.key);
  }
  if (level === 0) return true;
  // the fascia of a kiosk, the slab of a garage row or a substation
  if (vp.util.fascia && seg === vp.util.front) sheet(E, -0.05, vp.H - 0.55, seg.L + 0.05, vp.H + 0.05, 0.12, SHEET_FASCIA, 0, vp.util.fascia, seg.key);
  if (vp.util.slab) band(E, -0.15, seg.L + 0.15, vp.H - 0.18, vp.H + 0.02, 0.3, SLAB, MAT_PANEL_PAINT, 1 | 8 | 16);
  return true;
}

