/**
 * The facade plan of a tile (DOM-free, pure): for every drawn volume the height stack, and for every wall
 * segment the axes, the ground floor openings, risalits, balconies and bay windows.
 *
 * The plan is the single source of truth for every level of detail and for `zones.js`: the mesh builders only
 * read it, so the same building has the same windows at mid, near and relief, on every visit.
 *
 * Follows docs/style/architecture.md: 2.1 heights (stack.js), 2.2 axes, 2.4 arch, door and shop fronts,
 * 3.x style programmes (styles.js), 6.2 courtyards, 6.4 firewalls.
 */
import { hashFloat } from '../../core/rng.js';
import { footprint } from './footprint.js';
import { ringSegments, projectOnSegment, KIND_COURT, KIND_STREET, KIND_PARTY, KIND_PASSAGE } from './segments.js';
import { solveStack, windowBand } from './stack.js';
import { facadeColors, tileColorRanks } from './colors.js';
import {
  styleOf, COURT_STYLE, WINDOWLESS_KINDS, NOT_HOUSES, SACRAL_KINDS, PALACE_KINDS, CURVED_ROOFS,
  T_NONE, T_BAND, T_ARCH, T_SANDRIK, T_PED, T_ROUND, HEAD_FLAT, HEAD_SEG, HEAD_ROUND,
  GLZ_SHOP, GLZ_STAIR, GLZ_PLASTIC, MAT_PLASTER, MAT_RUST_BANDED, MAT_RUST_BLOCK, MAT_RUST_ROCK, MAT_COURT,
  MAT_BRICK, MAT_SILICATE, MAT_PANEL, MAT_CONCRETE, MAT_GLASS,
} from './styles.js';
import { pointInRings, polygonArea } from '../geom/poly.js';
import { FREE_STANDING } from '../palette.js';
import { applyTypeOverrides } from './types.js';
import { modernPrepare, modernDress, modernFinish } from './modern/index.js';
import { floodKind, isTierA } from './streets.js';
import { assignTrades } from './trades.js';
import { SIGN_POI } from '../signage/text.js';

/** Column types of a segment: what stands on the ground floor of an axis. */
export const COL_WIN = 0;
export const COL_BLIND = 1;
export const COL_DOOR = 2;
export const COL_ARCH = 3;
export const COL_SHOP = 4;
export const COL_SHOPDOOR = 5;
export const COL_STAIR = 6;

/** Lit classes of a window (2 bits of `aWin.x`). */
export const LIT_HOME = 0;
export const LIT_STAIR = 1;
export const LIT_SHOP = 2;
export const LIT_NEVER = 3;
/**
 * Kinds whose windows keep office hours (life.md 10.5): lit 08:00-19:00 in the dark season, then dark but for a
 * guard's window and a cleaner going up floor by floor until 21:00. Their home windows carry bit 128 of `aWin.y`.
 */
export const OFFICE_KINDS = new Set([
  'office', 'commercial', 'government', 'civic', 'public', 'school', 'kindergarten', 'college', 'university',
  'museum', 'library', 'research',
]);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (range, t) => range[0] + (range[1] - range[0]) * t;
const RUST_MAT = { none: MAT_PLASTER, banded: MAT_RUST_BANDED, block: MAT_RUST_BLOCK, rock: MAT_RUST_ROCK };
/** Kinds that are a roof on open sides. */
const OPEN_KINDS = new Set(['roof', 'carport', 'canopy']);
const FASCIA = 0.4;
const NO_DOOR_TYPES = new Set(['garage', 'emergency', 'exit', 'basement', 'parking']);
/** Mapped entrance types that are the front door of a staircase (arch.md 2.2). */
const FRONT_DOOR_TYPES = new Set(['main', 'staircase', 'home']);
const SHOP_POI = /^(shop|craft|amenity:(cafe|restaurant|bar|pub|fast_food|bank|pharmacy|ice_cream|food_court|bureau_de_change|post_office|cinema|theatre|nightclub)|tourism:(hotel|hostel|museum|gallery)|office)/;

function weighted(pairs, t) {
  let total = 0;
  for (const p of pairs) total += p[1];
  let x = t * total;
  for (const p of pairs) {
    x -= p[1];
    if (x < 0) return p[0];
  }
  return pairs[pairs.length - 1][0];
}
function weightedIndex(w, t) {
  let total = 0;
  for (const x of w) total += x;
  let x = t * total;
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x < 0) return i;
  }
  return w.length - 1;
}

/**
 * Everything a building decides once, from its id: the same on all its parts, segments and levels of detail.
 */
function houseParams(bid, st, v) {
  const u = (name) => hashFloat('facade', name, bid);
  const tr = (role) => weightedIndex(st.treat[role], u('treat-' + role));
  const B = {
    t: u('t'),
    pitch: lerp(st.pitch, u('pitch')),
    winW: lerp(st.winW, u('winw')),
    winH: lerp(st.winH, u('winh')),
    em: 0.6 + 0.4 * u('em'),
    sym: u('sym') < st.symP,
    corId: weighted(st.cornice, u('cornice')),
    rust: RUST_MAT[weighted(Object.entries(st.rust), u('rust'))] || MAT_PLASTER,
    rust2: u('rust2') < st.rust2P,
    beltSill: u('beltsill') < st.beltSillP,
    beltTop: !!st.beltsAbove && u('belttop') < 0.5,
    treat: { g: tr('g'), b: tr('b'), m: tr('m'), t: tr('t') },
    key: { g: u('key-g') < st.key.g, b: u('key-b') < st.key.b, m: u('key-m') < st.key.m, t: u('key-t') < st.key.t },
    pedSeg: u('pedseg') < (st.pedSeg || 0.2),
    eared: !!st.eared && u('eared') < 0.6,
    orn: Math.floor(u('orn') * 8),
    apron: u('apron') < st.apronP,
    risalit: u('risalit') < st.risalitP,
    risEnds: u('risends') < 0.5,
    risDepth: lerp(st.risalitDepth || [0.12, 0.2], u('risdepth')),
    pil: u('pil') < st.pilP,
    quoins: u('quoins') < st.quoinsP,
    balc: u('balc') < st.balcony.p,
    balcVar: Math.floor(u('balcvar') * 4),
    bay: u('bay') < (st.bay.p || 0) && !(st.bay.after && v.yr && v.yr < st.bay.after),
    bayVar: Math.floor(u('bayvar') * 4),
    attic: u('attic') < st.atticP,
    closedArch: u('carch') < st.closedArchP,
    archCentre: u('archcentre') < st.archCentreP,
    archHead: weightedIndex([0.15, 0.4, 0.35, 0.1], u('archhead')), // flat, segmental, round, basket
    gate: weightedIndex([0.5, 0.3, 0.2], u('gate')), // open, shut, removed
    doorVar: Math.floor(u('door') * 6),
    canopy: u('canopy') < 0.3,
    shopT: u('shop'),
    headSeg: u('headseg') < (st.headSegP || 0),
    wide: u('wide') < (st.wideWinP || 0),
    curtain: u('curtainwall') < (st.curtainWallP || 0),
    cpitch: lerp(COURT_STYLE.pitch, u('cpitch')),
    cwinW: lerp(COURT_STYLE.winW, u('cwinw')),
    cwinH: lerp(COURT_STYLE.winH, u('cwinh')),
    cBand: u('cband') < COURT_STYLE.frameP,
    cSeg: u('cseg') < COURT_STYLE.headSegP,
    stairEvery: lerp(COURT_STYLE.stairEvery, u('stair')),
  };
  if (B.wide) {
    B.winW *= 1.25;
    B.pitch = Math.max(B.pitch, B.winW + 1.2);
  }
  return B;
}

/** Row of windows of one floor: what every plain axis of a segment shows there. */
function makeRows(vp, front) {
  const { st, stack, B } = vp;
  const rows = [];
  for (let i = 0; i < stack.lv; i++) {
    const fl = stack.floors[i];
    const band = windowBand(stack, i, front ? B.winH : B.cwinH, st);
    if (!band) {
      rows.push(null);
      continue;
    }
    let treat = T_NONE;
    let key = false;
    let head = HEAD_FLAT;
    if (front) {
      treat = B.treat[fl.role] || T_NONE;
      key = !!B.key[fl.role];
      if (stack.poor && (treat === T_SANDRIK || treat === T_PED)) treat = T_ARCH;
      if (treat === T_ROUND) head = HEAD_ROUND;
      else if (B.headSeg && treat <= T_BAND) head = HEAD_SEG;
      // A window that fills its floor to the ceiling has no room for a sandrik.
      const room = (i === 0 && stack.beltA ? stack.beltA.y0 : fl.y1) - band.y1;
      if ((treat === T_SANDRIK || treat === T_PED) && room < 0.5) treat = T_ARCH;
    } else {
      treat = B.cBand ? T_BAND : T_NONE;
      head = B.cSeg && fl.role !== 't' ? HEAD_SEG : HEAD_FLAT;
    }
    rows.push({ y0: band.y0, y1: band.y1, w: front ? B.winW : B.cwinW, treat, key, head, role: fl.role });
  }
  return rows;
}

/**
 * @typedef {Object} Opening an opening of the ground floor
 * @property {number} type COL_DOOR, COL_ARCH, COL_SHOP or COL_SHOPDOOR
 * @property {number} x0 @property {number} x1 metres along the segment
 * @property {number} y0 @property {number} y1 metres above the wall base
 * @property {number} head HEAD_*
 * @property {number} rise height of the arched part of the head
 * @property {boolean} [real] a carved passage (open to the courtyard); false: a closed arch with shut gates
 * @property {number} [gap] how far behind the drawn front the walls of the passage begin, metres (`wallBend`)
 */

function cellX(seg, k) {
  return seg.m0 + k * seg.a;
}

/** Lay the axes of a segment: `N` cells of pitch `a`, the first starting at `m0`. */
function layAxes(seg, pitch, em) {
  const L = seg.L;
  seg.N = 0;
  seg.a = 0;
  seg.m0 = 0;
  if (L < Math.max(1.5, 0.6 * pitch)) return;
  let usable = L - 2 * em;
  if (usable < 1.3) {
    em = 0.3;
    usable = L - 0.6;
    if (usable < 1.1) return;
  }
  let N = Math.max(1, Math.round(usable / pitch));
  if (usable / N < 0.78 * pitch && N > 1) N--;
  seg.N = N;
  seg.a = usable / N;
  seg.m0 = em;
}

function addOpening(seg, o) {
  seg.open.push(o);
  seg.open.sort((p, q) => p.x0 - q.x0);
}

/** Mark the cells an opening covers. */
function coverCells(seg, x0, x1, type) {
  let first = -1;
  for (let k = 0; k < seg.N; k++) {
    const c0 = cellX(seg, k);
    if (c0 + seg.a > x0 + 0.05 && c0 < x1 - 0.05) {
      seg.cols[k] = type;
      if (first < 0) first = k;
    }
  }
  return first;
}

function planFront(vp, seg, ctx, main) {
  const { st, B, stack } = vp;
  const fl0 = stack.floors[0];
  const raised = vp.raised;
  // The windows of a church stand wide apart, but each facet of an apse, of an octagon or of a small chapel has its own.
  layAxes(seg, vp.sacral ? Math.min(Math.max(3.4, B.pitch * 1.4), Math.max(2, seg.L)) : B.pitch, B.em);
  const N = seg.N;
  seg.cols = new Uint8Array(N);
  seg.ris = new Uint8Array(N);
  if (!N) return;
  const a = seg.a;
  const u = (name) => hashFloat('seg', name, vp.bid, seg.key);
  const groundTop = (stack.beltA ? stack.beltA.y0 : fl0.y1) - 0.25;

  // 1. Real passage mouths decide where the arch axis is; the grid shifts so that an axis sits on the arch.
  const mouths = seg.mouths || [];
  if (mouths.length === 1 && N > 1) {
    const mc = (mouths[0].x0 + mouths[0].x1) / 2;
    const k = clamp(Math.round((mc - seg.m0 - a / 2) / a), 0, N - 1);
    const delta = mc - (seg.m0 + (k + 0.5) * a);
    const m1 = seg.L - seg.m0 - N * a;
    if (seg.m0 + delta >= 0.3 && m1 - delta >= 0.3) seg.m0 += delta;
  }
  for (const m of mouths) {
    const y1 = Math.max(2.4, m.h);
    const head = B.archHead === 3 ? HEAD_SEG : B.archHead; // flat, segmental, round
    const wd = m.x1 - m.x0;
    const rise = head === HEAD_ROUND ? Math.min(wd / 2, y1 - 1.9) : head === HEAD_SEG ? Math.min(wd * 0.16, 0.6) : 0;
    addOpening(seg, { type: COL_ARCH, x0: m.x0, x1: m.x1, y0: 0, y1, head: rise > 0.1 ? head : HEAD_FLAT, rise: rise > 0.1 ? rise : 0, real: true, gap: m.gap });
    coverCells(seg, m.x0 - 0.2, m.x1 + 0.2, COL_ARCH);
  }
  if (raised || vp.sacral) {
    if (vp.sacral && main && !raised && N >= 1) {
      // A church door: on the middle axis.
      const k = N >> 1;
      const xc = cellX(seg, k) + a / 2;
      const w = Math.min(clamp(a * 0.5, 1.4, 2.2), seg.L - 0.5);
      addOpening(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.3, y1: Math.min(0.3 + w * 1.9, stack.H * 0.5), head: HEAD_ROUND, rise: w / 2 });
      seg.cols[k] = COL_DOOR;
    }
    return;
  }

  // 2. Risalits (relief only pushes them forward; every level gives them the richer window treatment).
  if (main && B.risalit && N >= 7 && st.risalitP > 0) {
    const wC = N >= 15 ? (N % 2 ? 5 : 4) : N % 2 ? 3 : 2;
    const c0 = (N - wC) >> 1;
    for (let k = c0; k < c0 + wC; k++) seg.ris[k] = 1;
    if (N >= 11 && B.risEnds) {
      seg.ris[0] = seg.ris[1] = 1;
      seg.ris[N - 1] = seg.ris[N - 2] = 1;
    }
  }

  // 3. A closed carriage arch where the house would have one and the data has no passage.
  const centre = N % 2 ? N >> 1 : -1;
  let archK = -1;
  if (main && !vp.hasMouths && !vp.noArch && st.pre1917 && B.closedArch && seg.L >= 16 && stack.lv >= 2 && vp.hasCourt && groundTop >= 3.1) {
    if (B.sym && B.archCentre && centre >= 0) archK = centre;
    else {
      archK = u('archk') < 0.5 ? (u('archside') < 0.5 ? 1 : N - 2) : 1 + Math.floor(u('archpos') * (N - 2));
      if (archK === centre && N > 3) archK = centre + (u('archside') < 0.5 ? -1 : 1);
      archK = clamp(archK, 0, N - 1);
    }
    const xc = cellX(seg, archK) + a / 2;
    const w = clamp(a - 0.5, 2.3, 3.4);
    const y1 = clamp(groundTop - 0.1, 3.0, 4.5);
    const head = B.archHead === 3 ? HEAD_SEG : B.archHead;
    const rise = head === HEAD_ROUND ? Math.min(w / 2, y1 - 2.0) : head === HEAD_SEG ? w * 0.16 : 0;
    addOpening(seg, { type: COL_ARCH, x0: xc - w / 2, x1: xc + w / 2, y0: 0, y1, head, rise, real: false });
    seg.cols[archK] = COL_ARCH;
    vp.hasMouths = true;
  }

  // 4. Doors: mapped entrances first, then the rule of 2.2.
  const doorAt = (k, mapped) => {
    if (k < 0 || k >= N || seg.cols[k] !== COL_WIN) return false;
    const xc = cellX(seg, k) + a / 2;
    const w = clamp(1.3 + 0.5 * u('doorw' + k), 1.1, Math.max(1.1, a - 0.7));
    const y0 = 0.3;
    const y1 = Math.min(y0 + 2.35 + 0.75, groundTop);
    if (y1 - y0 < 2.0) return false;
    addOpening(seg, { type: COL_DOOR, x0: xc - w / 2, x1: xc + w / 2, y0, y1, head: HEAD_FLAT, rise: 0, mapped });
    seg.cols[k] = COL_DOOR;
    return true;
  };
  // Mapped entrances: `main`, `staircase` and `home` are front doors (at most one per 18 m of front); `shop`, and
  // on a trading front the untyped ones, are shop doors; an untyped one is the front door of a front without one.
  const ents = seg.entrances || [];
  const axisOf = (s) => clamp(Math.floor((s - seg.m0) / a), 0, N - 1);
  // Avenues trade along their whole length; embankments hardly (their ground floors are flats and offices).
  const trading = !vp.noShops && (seg.pois > 0 || (st.shops && seg.street >= 2 && !seg.quay));
  const maxDoors = Math.max(1, Math.round(seg.L / 18));
  seg.shopDoorK = new Set();
  let doors = 0;
  for (const e of ents) if (FRONT_DOOR_TYPES.has(e.type) && doors < maxDoors && doorAt(axisOf(e.s), true)) doors++;
  for (const e of ents) {
    if (FRONT_DOOR_TYPES.has(e.type)) continue;
    if ((e.type === 'shop' && !vp.noShops) || trading) seg.shopDoorK.add(axisOf(e.s));
  }
  if (!doors && !vp.mappedDoors) {
    for (const e of ents) {
      if (FRONT_DOOR_TYPES.has(e.type) || seg.shopDoorK.has(axisOf(e.s))) continue;
      if (doorAt(axisOf(e.s), true)) {
        doors++;
        break;
      }
    }
  }
  if (main && !doors && !vp.mappedDoors && !vp.noDoor) {
    let k;
    if (archK >= 0) k = archK + (archK < N - 1 && u('doorside') < 0.5 ? 1 : -1);
    else if (B.sym && centre >= 0) k = centre;
    else k = clamp(Math.floor(u('doork') * N), 0, N - 1);
    if (!doorAt(k, false)) doorAt(k + 1, false) || doorAt(k - 1, false) || doorAt(k + 2, false);
    if (seg.L > 30) doorAt(N - 1 - k, false);
  }

  // 5. Shop fronts.
  const shopY1 = groundTop - 0.4;
  const thr = vp.noShops ? 0 : seg.pois > 0 || seg.shopDoorK.size ? 1.01 : !st.shops ? 0 : seg.quay ? 0.15 : seg.street >= 2 ? 0.85 : seg.street === 1 ? 0.4 : 0.15;
  if (B.shopT < thr && shopY1 - 0.55 >= 2.1 && seg.kind === KIND_STREET) {
    let run = 0;
    for (let k = 0; k <= N; k++) {
      if (k < N && seg.cols[k] === COL_WIN) {
        run++;
        continue;
      }
      if (run > 0) {
        const k0 = k - run;
        // Mapped shop entrances first; otherwise one door per run and another every four axes.
        let mapped = 0;
        for (let q = k0; q < k; q++) if (seg.shopDoorK.has(q) && mapped < Math.ceil(run / 2)) mapped++;
        const doorK = mapped ? -1 : run >= 2 ? k0 + Math.floor(u('shopdoor' + k0) * run) : -1;
        let placed = 0;
        for (let q = k0; q < k; q++) {
          const xc = cellX(seg, q) + a / 2;
          const isDoor = mapped ? seg.shopDoorK.has(q) && placed < mapped : q === doorK || (run >= 6 && (q - k0) % 4 === 1);
          if (isDoor) {
            placed++;
            const w = Math.min(1.2, a - 0.8);
            addOpening(seg, { type: COL_SHOPDOOR, x0: xc - w / 2, x1: xc + w / 2, y0: 0.3, y1: Math.min(shopY1, 3.0), head: HEAD_FLAT, rise: 0 });
            seg.cols[q] = COL_SHOPDOOR;
          } else {
            const w = st.shopSquare ? clamp(a - 0.6, 1.6, 3.2) : clamp(a - 0.75, 1.5, 2.6);
            addOpening(seg, { type: COL_SHOP, x0: xc - w / 2, x1: xc + w / 2, y0: 0.6, y1: shopY1, head: HEAD_FLAT, rise: 0 });
            seg.cols[q] = COL_SHOP;
          }
        }
      }
      run = 0;
    }
    seg.shops = true;
  }

  // 6. Balconies and bay windows.
  if (stack.lv >= 2 && seg.kind === KIND_STREET && !seg.under) planBalconies(vp, seg, main, archK >= 0 ? archK : centre);
}

function planBalconies(vp, seg, main, focus) {
  const { st, B, stack } = vp;
  const N = seg.N;
  const lv = stack.lv;
  const u = (name) => hashFloat('seg', name, vp.bid, seg.key);
  const a = seg.a;
  const bal = st.balcony;
  // Bay windows first: they take whole axes.
  if (main && B.bay && N >= 5 && lv >= 3 && a >= 2.3) {
    const cols = [];
    if (B.sym || B.bayVar >= 2) {
      const k = N >= 9 ? 2 : 1;
      cols.push(k, N - 1 - k);
    } else cols.push(B.bayVar === 0 ? 1 : N - 2);
    const f1 = lv - 2; // a bay stops under the top floor and carries a little roof (or a balcony) there
    for (const k of cols) {
      if (seg.ris[k] || k < 0 || k >= N) continue;
      const x0 = cellX(seg, k) + 0.12;
      const x1 = x0 + a - 0.24;
      const f1b = Math.max(1, f1);
      // a third to a half of them end in a balcony with a door from the floor above, the rest in a metal roof
      const top = f1b + 1 < lv && vp.rowsS[f1b + 1] && u('baytop') < 0.45 ? 1 : 0;
      seg.bays.push({ k, x0, x1, f0: 1, f1: f1b, proj: clamp(0.6 + 0.5 * u('bayproj'), 0.6, 1.1), cham: B.bayVar >= 1 ? Math.min(0.45, (a - 0.24) * 0.2) : 0, glass: !!st.bay.glass, top });
    }
  }
  if (seg.bays.some((b) => b.top)) seg.bayDoor = (fi, k) => seg.bays.some((b) => b.top && b.k === k && fi === b.f1 + 1);
  if (!B.balc || !bal.p) return;
  const hasBay = (k) => seg.bays.some((b) => b.k === k);
  const want = (fi, k0, k1) => {
    if (fi < 1 || fi >= lv) return;
    for (let k = k0; k <= k1; k++) if (k < 0 || k >= N || hasBay(k) || seg.cols[k] === COL_BLIND || seg.cols[k] === COL_STAIR) return;
    if (seg.balc.some((b) => b.fi === fi && b.k0 <= k1 && b.k1 >= k0)) return;
    if (!vp.rowsS[fi]) return;
    const row = vp.rowsS[fi];
    const half = Math.min(a - 0.15, Math.max(row.w + 0.9, 1.8)) / 2;
    const x0 = cellX(seg, k0) + a / 2 - half;
    const x1 = cellX(seg, k1) + a / 2 + half;
    seg.balc.push({ fi, k0, k1, x0, x1, depth: bal.slab ? 0.9 : bal.stone ? 1.0 : 0.75 + 0.3 * u('balcd'), kind: bal.slab ? (bal.glass ? 3 : 2) : bal.stone ? 1 : 0 });
  };
  if (bal.share) {
    // Soviet and later: whole columns of balconies.
    const step = bal.share >= 0.4 ? 2 : 3;
    const off = Math.floor(u('balcoff') * step);
    for (let k = 0; k < N; k++) {
      if ((k + off) % step) continue;
      for (let fi = 1; fi < lv; fi++) want(fi, k, k);
    }
    return;
  }
  // Pre-revolutionary: a few, placed with the composition.
  if (main && focus >= 0) {
    if (seg.ris[focus] && B.balcVar >= 2 && N >= 7) want(1, focus - 1, focus + 1);
    else want(1, focus, focus);
  }
  const count = clamp(Math.round(bal.min + (bal.max - bal.min) * u('balcn') * Math.min(1, N / 12)), 0, bal.max);
  let placed = seg.balc.length;
  const colA = N >= 6 ? 1 + Math.floor(u('balccol') * 2) : 0;
  const pairs = B.sym ? [colA, N - 1 - colA] : [colA, N - 1 - colA - (N > 7 ? 1 : 0)];
  for (let fi = 1; fi < lv - (B.balcVar % 2) && placed < count; fi += B.balcVar === 3 ? 2 : 1) {
    for (const k of pairs) {
      if (placed >= count) break;
      const before = seg.balc.length;
      want(fi, k, k);
      if (seg.balc.length > before) placed++;
    }
  }
}

function planCourt(vp, seg) {
  const { B, stack } = vp;
  layAxes(seg, B.cpitch, 0.55);
  const N = seg.N;
  seg.cols = new Uint8Array(N);
  seg.ris = new Uint8Array(N);
  if (!N) return;
  const a = seg.a;
  const u = (name) => hashFloat('seg', name, vp.bid, seg.key);
  for (const m of seg.mouths || []) {
    addOpening(seg, { type: COL_ARCH, x0: m.x0, x1: m.x1, y0: 0, y1: Math.max(2.4, m.h), head: HEAD_FLAT, rise: 0, real: true });
    coverCells(seg, m.x0 - 0.15, m.x1 + 0.15, COL_ARCH);
  }
  if (vp.raised) return;
  // Back stairs: an axis per 12 to 18 m with its windows half a storey off and a door at the bottom.
  const nStairs = seg.L >= 7 ? Math.max(1, Math.round(seg.L / B.stairEvery)) : 0;
  const fl0 = stack.floors[0];
  for (let s = 0; s < nStairs; s++) {
    let k = Math.floor(((s + 0.2 + 0.6 * u('stair' + s)) * N) / nStairs);
    k = clamp(k, 0, N - 1);
    if (seg.cols[k] !== COL_WIN) continue;
    seg.cols[k] = COL_STAIR;
    const xc = cellX(seg, k) + a / 2;
    const y1 = Math.min(0.3 + 2.1, fl0.y1 - 0.3);
    if (y1 > 2.0) addOpening(seg, { type: COL_DOOR, x0: xc - 0.5, x1: xc + 0.5, y0: 0.3, y1, head: HEAD_FLAT, rise: 0, back: true });
  }
  for (const e of seg.entrances || []) {
    if (e.type === 'shop') continue;
    const k = clamp(Math.floor((e.s - seg.m0) / a), 0, N - 1);
    if (seg.cols[k] !== COL_WIN) continue;
    seg.cols[k] = COL_STAIR;
    const xc = cellX(seg, k) + a / 2;
    const y1 = Math.min(0.3 + 2.1, fl0.y1 - 0.3);
    if (y1 > 2.0) addOpening(seg, { type: COL_DOOR, x0: xc - 0.5, x1: xc + 0.5, y0: 0.3, y1, head: HEAD_FLAT, rise: 0, back: true, mapped: true });
  }
}

/**
 * The window of an axis on a floor, or null (blind cell, ground floor opening, no room).
 * @param {VolumePlan} vp
 * @param {Object} seg planned segment
 * @param {number} k axis index 0..N-1
 * @param {number} fi floor index
 * @returns {{x0: number, x1: number, y0: number, y1: number, head: number, treat: number, key: boolean, lit: number, door: boolean, stair: boolean}|null}
 */
export function windowAt(vp, seg, k, fi) {
  const w = baseWindowAt(vp, seg, k, fi);
  return vp.mod && vp.mod.window ? vp.mod.window(vp, seg, k, fi, w) : w;
}

function baseWindowAt(vp, seg, k, fi) {
  const col = seg.cols[k];
  if (col === COL_BLIND) return null;
  const fl = vp.stack.floors[fi];
  if (!fl) return null;
  const front = seg.front;
  const row = (front ? vp.rowsS : vp.rowsC)[fi];
  if (!row) return null;
  if (fi === 0 && !vp.raised && col !== COL_WIN) return null;
  const a = seg.a;
  const xc = seg.m0 + (k + 0.5) * a;
  if (col === COL_STAIR) {
    const fh = fl.y1 - fl.y0;
    const y0 = fl.y0 + fh * 0.52;
    const y1 = Math.min(fl.y1 - 0.18, y0 + 1.25);
    if (fi === 0 || y1 - y0 < 0.6) return null;
    const w = Math.min(0.9, a - 0.6);
    return { x0: xc - w / 2, x1: xc + w / 2, y0, y1, head: HEAD_FLAT, treat: T_NONE, key: false, lit: LIT_STAIR, door: false, stair: true };
  }
  if (!front) {
    // Courtyard walls have their share of blind cells.
    if (hashFloat('blind', vp.bid, seg.key, k, fi) < COURT_STYLE.blindP) return null;
  } else if (vp.blindP > 0 && hashFloat('blind', vp.bid, seg.key, k, fi) < vp.blindP) return null;
  // Over an arch that reaches into this floor there is wall.
  if (fi > 0 && seg.archTop > fl.y0 + 0.1) {
    for (const o of seg.open) if (o.type === COL_ARCH && o.y1 > row.y0 - 0.3 && o.x0 < xc + row.w / 2 && o.x1 > xc - row.w / 2) return null;
  }
  // the faces of a bay window are nearly all glass between slim posts (architecture.md 2.3 `bay.*`)
  let w = seg.bay ? Math.min(1.7, a - Math.max(0.24, Math.min(0.4, a * 0.2))) : Math.min(row.w, a - 0.75, a * 0.56);
  if (w < (seg.bay ? 0.28 : 0.5)) return null;
  let y0 = row.y0;
  let treat = seg.bay ? Math.min(row.treat, (a - w) / 2 > 0.15 ? T_BAND : T_NONE) : row.treat;
  let door = false;
  if (front && seg.ris[k] && treat > T_NONE && treat < T_PED && !vp.stack.poor) treat++;
  if ((seg.balcAt && seg.balcAt(fi, k)) || (seg.bayDoor && seg.bayDoor(fi, k))) {
    y0 = fl.y0 + 0.14;
    door = true;
  }
  // the windows over a front door light the stair behind it all night (life.md 10.5: one lit column per stair)
  // (nobody lives behind the windows of a church: no curtains, no pot plants, no lamp in the evening)
  const lit = vp.sacral ? LIT_NEVER : front && col === COL_DOOR ? LIT_STAIR : LIT_HOME;
  return { x0: xc - w / 2, x1: xc + w / 2, y0, y1: row.y1, head: seg.bay ? HEAD_FLAT : row.head, treat, key: row.key && !seg.bay, lit, door, stair: false };
}

/**
 * @typedef {Object} VolumePlan
 * @property {Object} v the Building or Part drawn (for a carved passage: the upper half extended to the ground)
 * @property {number} bid id of the building (seed of everything random)
 * @property {Object} st style row
 * @property {Object} B per-building choices
 * @property {import('./colors.js').FacadeColors} colors
 * @property {import('./stack.js').Stack} stack
 * @property {number} base wall base above the roadway @property {number} top eaves @property {number} H
 * @property {number[][]} rings @property {number[][]} flags
 * @property {Object[]} segs planned segments (see `ringSegments`, plus `N`, `a`, `m0`, `cols`, `open`, `balc`, `bays`)
 * @property {boolean} blank no windows at all
 * @property {boolean} office its home windows keep office hours (`OFFICE_KINDS`)
 */

function planVolumeShape(vol, ctx) {
  const v = vol.v;
  const fp = footprint(v);
  if (!fp) return null;
  const h = Number(v.h);
  if (!(h > 0)) return null;
  let base = v.mh > 0 ? Number(v.mh) : 0;
  if (h - base < 0.02) return null;
  const shape = v.rs || 'flat';
  let rh = shape === 'flat' ? 0 : Math.max(0, Number(v.rh) || 0);
  if (rh > h - base) rh = h - base;
  const top = h - rh;
  const house = vol.house || v;
  const kind = v.k && v.k !== 'yes' ? v.k : house.k;
  // A roof on open sides (`building=roof`, carports, canopies): only a fascia under the roof, no walls. One that the
  // data lifts off the ground (`mh`) spans a passage between two wings: it stays a mass and wears their paint.
  const bridge = OPEN_KINDS.has(kind) && base > 0.5;
  if (OPEN_KINDS.has(kind) && !bridge && top - base > 0.6) base = top - FASCIA;
  const H = top - base;
  const bid = v.b !== undefined ? v.b : v.id;
  const st = styleOf(v);
  const area = Math.abs(polygonArea(fp.rings));
  const sacral = SACRAL_KINDS.has(kind);
  const palace = PALACE_KINDS.has(kind) || FREE_STANDING.has(kind);
  const drum = CURVED_ROOFS.has(shape) && (area < 260 || base > 3);
  const lvData = Math.max(1, Math.round(v.lv) || 1);
  // The drum of a church dome and the tiers of a bell tower have their arched openings, unless the data says `nw`.
  const light = sacral && drum && base > 3 && H >= 3;
  const blank =
    // (a low sacral volume is a colonnade, a porch or a parapet: no row of windows; a chapel is that low itself)
    !!v.nw || WINDOWLESS_KINDS.has(kind) || NOT_HOUSES.has(v.id) || NOT_HOUSES.has(bid) || H < 2.2 || (!light && (drum || (sacral && H < (kind === 'chapel' && base < 0.5 ? 3.6 : 6.5)))) ||
    (st.windowless && (lvData <= 1 || area < 60)) || !!vol.passageOnly;
  let xmin = Infinity;
  let ymin = Infinity;
  let xmax = -Infinity;
  let ymax = -Infinity;
  const r0 = fp.rings[0];
  for (let k = 0; k < r0.length; k += 2) {
    if (r0[k] < xmin) xmin = r0[k];
    if (r0[k] > xmax) xmax = r0[k];
    if (r0[k + 1] < ymin) ymin = r0[k + 1];
    if (r0[k + 1] > ymax) ymax = r0[k + 1];
  }
  const segs = ringSegments(fp.rings, fp.flags);
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    s.index = i;
    s.key = (s.ring * 1000 + s.e0) | 0;
    s.N = 0;
    s.a = 0;
    s.m0 = 0;
    s.cols = null;
    s.ris = null;
    s.open = [];
    s.balc = [];
    s.bays = [];
    s.pois = 0;
    s.street = 0;
    s.quay = false;
    s.front = false;
    s.archTop = 0;
  }
  const B = ctx.params(bid, st, house);
  return {
    v, vol, bid, st, B, house, kind, area, sacral, palace, blank, drum, office: OFFICE_KINDS.has(kind),
    rings: fp.rings, flags: fp.flags, segs, base, top, H, h, rh, shape, lvData,
    bbox: [xmin, ymin, xmax, ymax],
    raised: base > 0.5, passageOnly: !!vol.passageOnly, ph: vol.ph || 0, bridge,
    colors: null, stack: null, rowsS: null, rowsC: null,
    hasMouths: false, hasCourt: false, mappedDoors: false, noArch: false, noShops: false, noDoor: false, blindP: 0,
    allFront: false, wallMat: MAT_PLASTER, courtMat: MAT_COURT, seed: 0,
  };
}

/** The building whose wings a raised roof spans: the biggest one touching it, a painted (`c`) one first. */
function bridgeHost(vp, buildings) {
  // (the bbox is in metres, the data rings in centimetres)
  const x0 = vp.bbox[0] * 100 - 100, y0 = vp.bbox[1] * 100 - 100, x1 = vp.bbox[2] * 100 + 100, y1 = vp.bbox[3] * 100 + 100;
  let best = null;
  let bestScore = 0;
  for (const b of buildings) {
    if (b.id === vp.v.id || b.id === vp.bid || !Array.isArray(b.p) || !b.p[0]) continue;
    const r = b.p[0];
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) {
      if (r[k] < bx0) bx0 = r[k];
      if (r[k] > bx1) bx1 = r[k];
      if (r[k + 1] < by0) by0 = r[k + 1];
      if (r[k + 1] > by1) by1 = r[k + 1];
    }
    if (bx0 > x1 || bx1 < x0 || by0 > y1 || by1 < y0) continue;
    const score = (bx1 - bx0) * (by1 - by0) * (b.c ? 4 : 1) * (OPEN_KINDS.has(b.k) ? 0 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

// Floor lines never continue across a party line (docs/style/README.md §3 rule 7, architecture.md §10). The seeded
// jitter of solveStack alone lets a quarter of the neighbours of one height keep belt A within 0.15 m of each
// other, which reads as one long house. So when belt A of an old house lands within LINE_GAP of the belt of a
// neighbour composed before it (in this tile, touching through a party segment), its ground storey is made a
// little taller or lower until the belts part. Deterministic: the tile is composed in data order.
const LINE_GAP = 0.35;
const BELT_STEPS = [1.1, 0.9, 1.2, 0.82];

function partyTouch(a, b) {
  const ba = a.bbox, bb = b.bbox;
  if (ba[0] > bb[2] + 0.5 || bb[0] > ba[2] + 0.5 || ba[1] > bb[3] + 0.5 || bb[1] > ba[3] + 0.5) return false;
  for (const s of a.segs) {
    if (s.kind !== KIND_PARTY) continue;
    const mx = s.ax + (s.tx * s.L) / 2, my = s.ay + (s.ty * s.L) / 2;
    for (const t of b.segs) {
      if (t.kind !== KIND_PARTY) continue;
      const dx = mx - t.ax, dy = my - t.ay;
      const along = dx * t.tx + dy * t.ty;
      if (along > -0.2 && along < t.L + 0.2 && Math.abs(dx * t.ty - dy * t.tx) < 0.5) return true;
    }
  }
  return false;
}

function partBelts(vp, ctx, lv) {
  const done = ctx.belts || (ctx.belts = []);
  const st = vp.st;
  if (!vp.stack.beltA || vp.raised || vp.blank || !(st.pre1917 || st.housePlan)) return;
  const near = [];
  for (const o of done) if (partyTouch(vp, o)) near.push(o.y);
  const clash = (s) => !s.beltA || near.some((y) => Math.abs(vp.base + s.beltA.y0 - y) < LINE_GAP);
  if (near.length && clash(vp.stack)) {
    for (const k of BELT_STEPS) {
      const s = solveStack(st, vp.H, lv, { t: vp.B.t, jg: k });
      if (s.lv === vp.stack.lv && !clash(s)) {
        vp.stack = s;
        break;
      }
    }
  }
  done.push({ bbox: vp.bbox, segs: vp.segs, y: vp.base + vp.stack.beltA.y0 });
}

/** Highest head of a window above the foot of its panel that the vertex format holds (writer.js: 4 cm in a byte), metres. */
const WINDOW_TOP = 9.9;
/** A church wall at least this high between plinth and frieze has two rows of windows, metres. */
const TWO_LIGHTS = 10.5;

/**
 * The wall of a church has no storeys, no belt of a ground floor and no blind attic: the plinth, one or two rows of
 * windows, the cornice. The `floors` only cut the wall for the emitter.
 * @param {Stack} s
 */
function sacralStack(s) {
  const { plinth, friezeY } = s;
  const lv = !plinth || friezeY - plinth < TWO_LIGHTS ? 1 : 2;
  const cut = lv === 2 ? plinth + 0.56 * (friezeY - plinth) : friezeY;
  const floors = [{ y0: plinth, y1: cut, role: s.floors[0].role }];
  if (lv === 2) floors.push({ y0: cut, y1: friezeY, role: 'b' });
  return { ...s, lv, f: (friezeY - plinth) / lv, floors, beltA: null, attic: null };
}

/**
 * How well the front of a house is kept, by the best street it stands on (architecture.md 2.8, 5.6 and 8): the parade streets
 * are painted every few years, the lanes and the fronts no way passes are left to themselves.
 * @param {Object[]} segs planned segments of the volume (`street`, `tierA`, `quay` set by `streetClass`)
 * @param {Object} st style record
 * @param {boolean} [kept] a palace, a museum, a theatre, a church: kept like a parade front wherever it stands
 * @returns {{fresh: number, tired: number}} shares of fresh and of tired fronts; the rest are normal
 */
export function wearShares(segs, st, kept = false) {
  let cls = -1;
  let tierA = false;
  let quay = false;
  for (const s of segs) {
    if (s.kind !== KIND_STREET) continue;
    cls = Math.max(cls, s.street || 0);
    tierA = tierA || !!s.tierA;
    quay = quay || !!s.quay;
  }
  if (tierA || kept) return { fresh: 0.6, tired: 0 };
  if (st && st.tiredP) return { fresh: 0.1, tired: 0.4 };
  // (the quiet embankments of the small rivers are the best kept of the ordinary streets; a busy street that is no parade
  // street is repainted as often as they are, and sooted by its traffic much sooner)
  if (quay) return { fresh: 0.35, tired: 0.15 };
  if (cls >= 2) return { fresh: 0.3, tired: 0.25 };
  if (cls === 1) return { fresh: 0.2, tired: 0.3 };
  return { fresh: 0.12, tired: 0.42 };
}

function composeVolume(vp, ctx) {
  modernPrepare(vp, ctx);
  const { v, st, B, segs } = vp;
  const rank = ctx.ranks.get(vp.bid) || 0;
  const host = vp.bridge && !v.c ? bridgeHost(vp, ctx.buildings) : null;
  vp.colors = host
    ? facadeColors(host, ctx.cityStyle, { rank: ctx.ranks.get(host.id) || 0 })
    : facadeColors(v, ctx.cityStyle, { rank, ...wearShares(segs, st, !!(vp.sacral || vp.palace)) });
  vp.seed = hashFloat('bld', vp.bid);
  const lv = vp.sacral ? 1 : vp.lvData;
  vp.stack = solveStack(st, vp.H, lv, { t: B.t, raised: vp.raised, plain: vp.blank });
  if (vp.sacral && !vp.blank) vp.stack = sacralStack(vp.stack);
  partBelts(vp, ctx, lv);
  // Which sides are fronts: plastered houses keep a bare courtyard side, everything else is alike all round.
  vp.allFront = !!st.freeStanding || vp.sacral || vp.palace || st.name === 'contemporary' || st.name === 'industrial' || st.name === 'utility' || st.name === 'soviet_modernism';
  vp.noArch = vp.sacral || vp.palace || !!st.freeStanding;
  vp.noShops = vp.sacral || vp.palace;
  vp.noDoor = !!vp.vol.upperOnly;
  vp.blindP = st.blindP || 0;
  vp.wallMat = B.curtain ? MAT_GLASS : st.wallMat;
  if (st.name === 'khrushchev') vp.wallMat = hashFloat('facade', 'panel', vp.bid) < 0.45 ? MAT_PANEL : MAT_SILICATE;
  if (st.name === 'industrial' && vp.colors.key && !/brick/i.test(vp.colors.key)) vp.wallMat = MAT_CONCRETE;
  if (st.name === 'utility' && vp.colors.key && /brick/i.test(vp.colors.key)) vp.wallMat = MAT_BRICK;
  vp.courtMat = st.wallMat === MAT_BRICK || vp.allFront ? vp.wallMat : MAT_COURT;
  modernDress(vp, ctx);
  if (vp.sacral && vp.wallMat === MAT_PLASTER) {
    // One coat of paint from the plinth to the cornice: the other colour and the rustication of a ground floor are a house's.
    vp.colors = { ...vp.colors, ground: vp.colors.wall };
    vp.groundMat = MAT_PLASTER;
  }
  if (vp.blank) return;

  vp.rowsS = makeRows(vp, true);
  vp.rowsC = vp.allFront ? vp.rowsS : makeRows(vp, false);
  if (vp.sacral) {
    // Tall arched windows instead of storeys; a high body has a second, smaller light over them.
    const s = vp.stack;
    const row = (y0, y1, w) => (y1 - y0 > 1.2 ? { y0, y1, w, treat: T_BAND, key: false, head: HEAD_ROUND, role: 'b' } : null);
    const f0 = s.floors[0];
    const w = clamp(B.winW, 1.0, 1.5);
    if (s.lv === 2) {
      const h0 = f0.y1 - f0.y0;
      const f1 = s.floors[1];
      const h1 = f1.y1 - f1.y0;
      vp.rowsS = vp.rowsC = [
        row(f0.y0 + 0.2 * h0, Math.min(WINDOW_TOP, f0.y1 - 0.12 * h0), clamp(w * 1.15, 1.2, 1.7)),
        row(f1.y0 + 0.16 * h1, f1.y1 - 0.26 * h1, w),
      ];
    } else if (vp.drum) {
      // under the cornice: the foot of a drum stands behind the roof of the church
      const y1 = s.friezeY - 0.35;
      vp.rowsS = vp.rowsC = [row(Math.max(0.4, y1 - clamp(0.5 * vp.H, 1.8, 4.5)), y1, w)];
    } else {
      const y0 = s.plinth + Math.max(vp.H < 6.5 ? 0.8 : 1.4, 0.2 * vp.H);
      vp.rowsS = vp.rowsC = [row(y0, Math.min(s.friezeY - 0.6, y0 + Math.max(2.2, 0.5 * vp.H)), w)];
    }
  }
  let main = null;
  for (const s of segs) {
    if (s.kind === KIND_COURT && s.L >= 6) vp.hasCourt = true;
    if (s.kind === KIND_STREET && !s.under && (!main || s.L > main.L)) main = s;
    if (s.mouths && s.mouths.length) vp.hasMouths = true;
    if (s.kind === KIND_STREET && s.entrances && s.entrances.some((e) => FRONT_DOOR_TYPES.has(e.type))) vp.mappedDoors = true;
  }
  if (!main && vp.allFront) for (const s of segs) if (s.kind === KIND_COURT && (!main || s.L > main.L)) main = s;
  if (vp.vol.sibling) vp.noDoor = vp.noDoor || !vp.vol.mainPart;
  for (const s of segs) {
    if (s.kind === KIND_PARTY || s.kind === KIND_PASSAGE) continue;
    s.front = s.kind === KIND_STREET || vp.allFront;
    if (s.front) planFront(vp, s, ctx, s === main);
    else planCourt(vp, s);
    for (const o of s.open) if (o.type === COL_ARCH && o.y1 > s.archTop) s.archTop = o.y1;
    if (s.bays.length) {
      const bays = s.bays;
      s.bayAt = (fi, k) => bays.some((b) => b.k === k && fi >= b.f0 && fi <= b.f1);
    }
    if (s.balc.length) {
      const set = new Set();
      for (const b of s.balc) for (let k = b.k0; k <= b.k1; k++) set.add(b.fi * 4096 + k);
      s.balcAt = (fi, k) => set.has(fi * 4096 + k);
    }
  }
  modernFinish(vp, ctx);
  for (const s of segs) if (s.front && s.open.length) assignTrades(vp.bid, s);
}

/** Nearest street in front of a segment: 0 none, 1 ordinary street, 2 avenue, embankment drive or pedestrian street. */
function streetClass(seg, ways) {
  const mx = (seg.ax + seg.bx) / 2;
  const my = (seg.ay + seg.by) / 2;
  const nx = seg.ty;
  const ny = -seg.tx;
  let best = 60;
  let cls = 0;
  seg.quay = false;
  seg.flood = 0;
  seg.tierA = false;
  for (const w of ways) {
    const pl = w.pl;
    for (let k = 0; k + 3 < pl.length; k += 2) {
      const ax = pl[k];
      const ay = pl[k + 1];
      const dx = pl[k + 2] - ax;
      const dy = pl[k + 3] - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = clamp(((mx - ax) * dx + (my - ay) * dy) / l2, 0, 1);
      const qx = ax + dx * t - mx;
      const qy = ay + dy * t - my;
      const d = Math.hypot(qx, qy);
      if (d < best && qx * nx + qy * ny > 0.3 * d) {
        best = d;
        cls = w.cls;
        seg.quay = w.quay;
        seg.flood = w.flood;
        seg.tierA = w.tierA;
      }
    }
  }
  return cls;
}

/**
 * A segment is the chord of the nearly straight edges merged into it (`ringSegments`), the wall itself may stand some
 * decimetres off it.
 * @returns {(t: number) => number} metres from the chord to the wall at `t` metres along it, positive into the building
 */
function wallBend(ring, s) {
  if (s.count < 2 || !ring) return () => 0;
  const n = ring.length >> 1;
  const at = [];
  for (let k = 0; k <= s.count; k++) {
    const v = (s.e0 + k) % n;
    const x = ring[2 * v] - s.ax;
    const y = ring[2 * v + 1] - s.ay;
    at.push(x * s.tx + y * s.ty, y * s.tx - x * s.ty);
  }
  return (t) => {
    for (let k = 2; k < at.length; k += 2) {
      if (t > at[k] && k < at.length - 2) continue;
      const l = at[k] - at[k - 2];
      return l > 1e-6 ? at[k - 1] + (at[k + 1] - at[k - 1]) * clamp((t - at[k - 2]) / l, 0, 1) : at[k + 1];
    }
    return 0;
  };
}

/**
 * Mouths of a carved passage on the outline of the whole building: the stretches of wall behind which none of
 * the lower halves stands (docs/data-format.md, "Building passages"). Found from the geometry itself rather than
 * from `ao`, so that a mouth on a part whose outline differs from the building's, or one that turns a corner,
 * is never lost. The ends snap to the corners of the lower halves, where the passage walls start.
 * @returns {number} mouths found
 */
function findMouths(vp, lowerParts) {
  const lowers = [];
  for (const p of lowerParts || []) {
    const fp = footprint(p);
    if (fp) lowers.push(fp);
  }
  if (!lowers.length) return 0;
  const h = Math.min(vp.ph - vp.base, vp.H - 0.8);
  if (!(h > 1.5)) return 0;
  const corners = [];
  for (const fp of lowers) for (const r of fp.rings) for (let k = 0; k < r.length; k += 2) corners.push(r[k], r[k + 1]);
  let found = 0;
  for (const s of vp.segs) {
    if (s.kind === KIND_PASSAGE || s.L < 0.8) continue;
    const bend = wallBend(vp.rings[s.ring], s);
    const n = Math.max(4, Math.ceil(s.L / 0.2));
    const step = s.L / n;
    // 0.15 m inside the wall (the building is on the left of the segment)
    const ix = -s.ty * 0.15;
    const iy = s.tx * 0.15;
    const ends = [];
    for (let k = 0; k < corners.length; k += 2) {
      const pr = projectOnSegment(s, corners[k], corners[k + 1]);
      if (pr.s < -0.05 || pr.s > s.L + 0.05) continue;
      const o = bend(pr.s);
      if (Math.hypot(corners[k] - s.ax - s.tx * pr.s + s.ty * o, corners[k + 1] - s.ay - s.ty * pr.s - s.tx * o) < 0.12) ends.push(clamp(pr.s, 0, s.L));
    }
    const snap = (x) => {
      let best = x;
      let bd = 0.35;
      for (const e of ends) {
        if (Math.abs(e - x) < bd) {
          bd = Math.abs(e - x);
          best = e;
        }
      }
      return best;
    };
    let k0 = -1;
    for (let k = 0; k <= n; k++) {
      let open = false;
      if (k < n) {
        const t = (k + 0.5) * step;
        const o = bend(t);
        const x = s.ax + s.tx * t - s.ty * o + ix;
        const y = s.ay + s.ty * t + s.tx * o + iy;
        open = true;
        for (const fp of lowers) {
          if (pointInRings(x, y, fp.rings)) {
            open = false;
            break;
          }
        }
      }
      if (open && k0 < 0) k0 = k;
      else if (!open && k0 >= 0) {
        const x0 = k0 === 0 ? 0 : snap(k0 * step);
        const x1 = k === n ? s.L : snap(k * step);
        if (x1 - x0 >= 0.8) {
          (s.mouths || (s.mouths = [])).push({ x0, x1, h, gap: Math.max(0, bend(x0), bend(x1)) });
          found++;
        }
        k0 = -1;
      }
    }
  }
  return found;
}

/**
 * Walls under an overhang. Where the upper storeys of a house stand out over the pavement as a raised part, the data
 * flags the whole wall behind them as PARTY: its ground floor, open to the street under the overhang, would be drawn
 * as a bare brick firewall. Such a wall becomes a street front up to the underside (`seg.under`, metres above the
 * wall base); what is above stays a plain wall inside the house.
 */
function openUnderOverhangs(volumes) {
  const raised = new Map();
  for (const vp of volumes) {
    if (vp.passageOnly || vp.vol.carved || vp.base < 2.4 || vp.base > 9) continue;
    if (!raised.has(vp.bid)) raised.set(vp.bid, []);
    raised.get(vp.bid).push(vp);
  }
  if (!raised.size) return;
  for (const vp of volumes) {
    if (vp.passageOnly || vp.blank || vp.base > 0.5 || !raised.has(vp.bid)) continue;
    for (const s of vp.segs) {
      if (s.kind !== KIND_PARTY || s.L < 0.6) continue;
      const mx = (s.ax + s.bx) / 2;
      const my = (s.ay + s.by) / 2;
      for (const o of raised.get(vp.bid)) {
        const under = o.base - vp.base;
        if (o === vp || under < 2.4 || under > vp.H - 1) continue;
        let touch = false;
        let open = false;
        for (const t of o.segs) {
          const dot = t.tx * s.tx + t.ty * s.ty;
          const along = (mx - t.ax) * t.tx + (my - t.ay) * t.ty;
          const off = Math.abs((mx - t.ax) * t.ty - (my - t.ay) * t.tx);
          if (dot < -0.97 && off < 0.4 && along > -0.2 && along < t.L + 0.2) touch = true;
          if (dot > 0.7 && t.kind === KIND_STREET) open = true;
        }
        if (touch && open) {
          s.kind = KIND_STREET;
          s.under = under;
          break;
        }
      }
    }
  }
}

const WAY_CLASS = {
  motorway: 2, trunk: 2, primary: 2, secondary: 2, tertiary: 2, pedestrian: 2,
  residential: 1, unclassified: 1, living_street: 1,
};

/**
 * Plan every volume of a tile.
 * @param {Object} tile decoded Tile of the data format
 * @param {Object} [cityStyle] `manifest.style`
 * @returns {{volumes: VolumePlan[], stats: Object}}
 */
export function planTile(tile, cityStyle) {
  applyTypeOverrides(tile);
  const buildings = (tile.buildings || []).filter(Boolean);
  const parts = (tile.parts || []).filter(Boolean);
  const byId = new Map();
  for (const b of buildings) byId.set(b.id, b);
  const paramCache = new Map();
  const ctx = {
    cityStyle,
    ranks: tileColorRanks(buildings, cityStyle),
    buildings,
    params(bid, st, house) {
      let p = paramCache.get(bid);
      if (!p) paramCache.set(bid, (p = houseParams(bid, st, house)));
      return p;
    },
  };
  const stats = { mouths: 0, aoMouths: 0 };

  // 1. Which volumes are drawn. A carved building is drawn whole, with arches cut at its mouths.
  const vols = [];
  for (const b of buildings) if (!b.hp) vols.push({ v: b, house: b });
  const groups = new Map();
  for (const p of parts) {
    if (!p.tn) {
      vols.push({ v: p, house: byId.get(p.b), sibling: true });
      continue;
    }
    const key = `${p.b}|${p.id}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { upper: null, lowers: [] }));
    if (p.tn === 2 && !g.upper) g.upper = p;
    else g.lowers.push(p);
  }
  for (const g of groups.values()) {
    const first = g.upper || g.lowers[0];
    const house = byId.get(first.b);
    if (g.upper && g.lowers.length) {
      const ph = Number(g.upper.mh) || 0;
      const lowBase = Number(g.lowers[0].mh) || 0;
      const merged = Object.assign({}, g.upper, { mh: lowBase, lv: (Math.round(g.upper.lv) || 1) + 1 });
      vols.push({ v: merged, house, carved: true, ph, upper: g.upper, lowers: g.lowers });
      for (const l of g.lowers) vols.push({ v: l, house, passageOnly: true, ph });
    } else {
      if (g.upper) vols.push({ v: g.upper, house, upperOnly: true });
      for (const l of g.lowers) vols.push({ v: l, house });
    }
  }

  // 2. Shapes and segments.
  const volumes = [];
  for (const vol of vols) {
    let vp = null;
    try {
      vp = planVolumeShape(vol, ctx);
    } catch (err) {
      stats.error = String(err && err.message);
    }
    if (vp) volumes.push(vp);
  }
  // The largest part of a building is the one that gets the front door.
  const mainPart = new Map();
  for (const vp of volumes) {
    if (!vp.vol.sibling || vp.raised) continue;
    const cur = mainPart.get(vp.bid);
    if (!cur || vp.area > cur.area) mainPart.set(vp.bid, vp);
  }
  for (const vp of mainPart.values()) vp.vol.mainPart = true;

  openUnderOverhangs(volumes);

  // 3. What the data says about the ground floor: passage mouths, entrances, shops, the street in front.
  const ways = [];
  for (const w of tile.ways || []) {
    const cls = w && WAY_CLASS[w.k];
    if (!cls || !Array.isArray(w.pl) || w.tn) continue;
    // fronts on the parade streets and the great embankments are floodlit at night (life.md 10.2)
    const e = (tile.i || 0) * (tile.size || 250) + w.pl[0] / 100;
    const n = (tile.j || 0) * (tile.size || 250) + w.pl[1] / 100;
    ways.push({ cls, quay: /набережн/i.test(w.n || ''), flood: floodKind(w.n, e, n, w.k), tierA: isTierA(w.n, e, n, w.k), pl: w.pl.map((c) => c / 100) });
  }
  const onSegment = (vp, x, y, tol, kinds) => {
    let best = null;
    let bd = tol;
    for (const s of vp.segs) {
      if (kinds && !kinds.includes(s.kind)) continue;
      const pr = projectOnSegment(s, x, y);
      if (pr.s < -0.05 || pr.s > s.L + 0.05) continue;
      const d = Math.abs(pr.d);
      if (d < bd) {
        bd = d;
        best = { seg: s, s: pr.s };
      }
    }
    return best;
  };
  for (const vp of volumes) {
    if (vp.passageOnly) continue;
    for (const s of vp.segs) if (s.kind === KIND_STREET) s.street = streetClass(s, ways);
    const house = vp.house;
    if (vp.vol.carved) stats.mouths += findMouths(vp, vp.vol.lowers);
    if (!house) continue;
    if (!vp.raised && !vp.blank && Array.isArray(house.en)) {
      for (const e of house.en) {
        if (NO_DOOR_TYPES.has(e[2])) continue;
        const hit = onSegment(vp, e[0] / 100, e[1] / 100, 0.6, [KIND_STREET, KIND_COURT]);
        if (hit && hit.s > 0.6 && hit.s < hit.seg.L - 0.6) (hit.seg.entrances || (hit.seg.entrances = [])).push({ s: hit.s, type: String(e[2] || 'yes') });
      }
    }
  }
  for (const b of buildings) if (b.hp && Array.isArray(b.ao)) stats.aoMouths += b.ao.length;
  // Adjacent mouths (a passage that breaks through at a vertex) merge into one.
  for (const vp of volumes) {
    for (const s of vp.segs) {
      if (!s.mouths || s.mouths.length < 2) continue;
      s.mouths.sort((p, q) => p.x0 - q.x0);
      const out = [s.mouths[0]];
      for (let i = 1; i < s.mouths.length; i++) {
        const last = out[out.length - 1];
        if (s.mouths[i].x0 < last.x1 + 0.4) Object.assign(last, { x1: Math.max(last.x1, s.mouths[i].x1), gap: Math.max(last.gap, s.mouths[i].gap) });
        else out.push(s.mouths[i]);
      }
      s.mouths = out;
    }
  }
  for (const poi of tile.pois || []) {
    if (!poi) continue;
    const shop = SHOP_POI.test(poi.k || '');
    const sign = SIGN_POI.test(poi.k || '');
    if (!shop && !sign) continue;
    const x = poi.x / 100;
    const y = poi.y / 100;
    let best = null;
    let bu = 0;
    let bd = 14;
    for (const vp of volumes) {
      if (vp.blank || vp.raised || vp.passageOnly) continue;
      const bb = vp.bbox;
      if (x < bb[0] - 4 || x > bb[2] + 4 || y < bb[1] - 4 || y > bb[3] + 4) continue;
      const inside = pointInRings(x, y, vp.rings);
      for (const s of vp.segs) {
        if (s.kind !== KIND_STREET) continue;
        const pr = projectOnSegment(s, x, y);
        if (pr.s < 0 || pr.s > s.L) continue;
        const d = Math.abs(pr.d) + (inside ? 0 : 6);
        if (d < bd) {
          bd = d;
          best = s;
          bu = pr.s;
        }
      }
    }
    if (best && shop) best.pois++;
    if (best && sign) (best.tenants || (best.tenants = [])).push({ u: bu, k: poi.k }); // who trades there (trades.js)
  }

  // 4. Composition.
  for (const vp of volumes) {
    try {
      composeVolume(vp, ctx);
    } catch (err) {
      stats.error = String(err && err.message);
      vp.blank = true;
      if (!vp.colors) vp.colors = facadeColors(vp.v, cityStyle);
      if (!vp.stack) vp.stack = solveStack(vp.st, vp.H, 1, { plain: true });
    }
  }
  return { volumes, stats };
}

export { KIND_COURT, KIND_STREET, KIND_PARTY, KIND_PASSAGE, T_NONE, T_BAND, T_ARCH, T_SANDRIK, T_PED, T_ROUND, GLZ_SHOP, GLZ_STAIR, GLZ_PLASTIC };
/** For the modern style modules (modern/*.js), which re-plan parts of a front with the same rules. */
export { layAxes, makeRows, coverCells, addOpening, planBalconies };
