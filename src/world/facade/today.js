/**
 * The present-day layer (docs/style/architecture.md 7; README rule 31): what every house got after 1991,
 * historic and Soviet alike, seeded per building and in the document's shares.
 *
 * - steel entrance doors with an intercom on 55 % of the front doors;
 * - air conditioners on 3-8 % of the street windows and 5-10 % of the courtyard ones, satellite dishes on the
 *   walls that face south (more on the Soviet blocks);
 * - cable bundles along the belt over the ground floor on 40 % of the fronts, turning up a corner to the roof;
 * - grilles on 30 % of the ground floor windows of the back streets and courtyards;
 * - glazed and boxed-in balconies on the Soviet blocks (50-70 % of them, each flat on its own: unmatched);
 * - scaffolding with a green net and a timber tunnel over the pavement on 1.5 % of the fronts;
 * - white plastic windows mixed with the old joinery: the shader (modern/glsl.js `facPlasticShare`);
 * - graffiti on the lowest two metres: the shader (modern/glsl.js `modGraffiti`).
 *
 * The metal mansards on the roofs of 15 % of the pre-1917 houses are the roof system's (geom/roofs.js), not
 * repeated here.
 *
 * `planToday(vp)` runs at the end of the plan of a volume; `todayDecorate(E, seg)` adds the geometry at the near
 * levels (most of it at the relief level only).
 */
import { hashFloat } from '../../core/rng.js';
import { windowAt } from './plan.js';
import { SURF_PLAIN, SURF_METAL, SURF_IRON } from './writer.js';
import { MAT_PLASTER } from './styles.js';
import { KIND_STREET, KIND_COURT } from './segments.js';
import { lin, sheet } from './elements/modern.js';
import { COL_DOOR, LEAF_STEEL, SHEET_AC, SHEET_NET, LIT_STAIR, LIT_NEVER } from './modern/consts.js';

/** Classes that get no present-day additions (they are new, or not houses). */
const NONE = new Set(['industrial', 'utility']);
const SOVIET_BLOCKS = new Set(['khrushchev', 'soviet_modernism']);
const OLD = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival', 'stalinist', 'constructivism']);

const CABLE = lin('#1c1d1e');
const BOX = lin('#8e9193');
const AC_BODY = lin('#d6d6d0');
const BRACKET = lin('#4a4c4d');
const DISH = lin('#c9cbc8');
const TUBE = lin('#7d8184');
const PLANK = lin('#8a7356');
const BOARD = lin('#6f5c45');

/**
 * Plan the present-day layer of a volume: shares and per-door and per-balcony choices.
 * @param {Object} vp volume plan
 */
export function planToday(vp) {
  const name = vp.st && vp.st.name;
  const bid = vp.bid;
  const u = (n) => hashFloat('today', n, bid);
  const skip = NONE.has(name) || vp.sacral || vp.palace || vp.blank;
  const soviet = SOVIET_BLOCKS.has(name);
  const fresh = name === 'contemporary';
  vp.today = skip
    ? null
    : {
        cables: !fresh && u('cables') < (soviet ? 0.25 : 0.4),
        scaffold: !fresh && u('scaffold') < 0.015,
        acStreet: 0.03 + 0.05 * u('ac-street'),
        acYard: 0.05 + 0.05 * u('ac-yard'),
        dish: soviet ? 0.015 + 0.03 * u('dish') : fresh ? 0 : 0.004 + 0.01 * u('dish'),
        grilles: !fresh,
        soviet,
        old: OLD.has(name),
      };
  if (skip) return;
  // Steel entrance doors with an intercom (55 % of the doors; the modern classes chose theirs already).
  for (const s of vp.segs) {
    for (const o of s.open) {
      if (o.type !== COL_DOOR || o.leaf !== undefined) continue;
      if (hashFloat('steel-door', bid, s.key, Math.round(o.x0 * 10)) < (fresh ? 0 : 0.55)) o.leaf = LEAF_STEEL;
    }
  }
  // Soviet balconies: each flat glazed its own, or boxed it in, or left it open (3.11: 50-70 % glazed today).
  const glazedShare = 0.5 + 0.2 * u('glazed');
  for (const s of vp.segs) {
    if (!s.balc || !s.balc.length) continue;
    const at = new Set();
    for (const b of s.balc) at.add(b.fi * 4096 + b.k0);
    for (const b of s.balc) {
      b.capped = at.has((b.fi + 1) * 4096 + b.k0);
      if (b.kind !== 2 || b.var) continue;
      const h = hashFloat('balcony-today', bid, s.key, b.fi, b.k0);
      if (h < glazedShare) {
        const g = h / glazedShare;
        b.var = g < 0.6 ? 'plastic' : g < 0.85 ? 'wood' : 'boxed';
      } else b.var = (h - glazedShare) / (1 - glazedShare) < 0.78 ? 'screen' : 'bars';
    }
  }
}

/**
 * Geometry of the present-day layer on one wall (called by `emitSegment` after the wall, at the near levels).
 */
export function todayDecorate(E, seg) {
  const { vp, level } = E;
  const T = vp.today;
  if (!T || !seg.N || !seg.cols || vp.raised) return;
  if (seg.kind !== KIND_STREET && seg.kind !== KIND_COURT) return;
  if (T.scaffold && seg.kind === KIND_STREET && seg.L >= 8) scaffold(E, seg);
  if (level !== 2) return;
  const street = seg.kind === KIND_STREET;
  if (T.cables && street && seg.L >= 6) cables(E, seg);
  unitsAndGrilles(E, seg, street);
}

/** Air conditioners and dishes beside and under windows; grilles on ground floor windows. */
function unitsAndGrilles(E, seg, street) {
  const { vp, W } = E;
  const T = vp.today;
  const st = vp.stack;
  const acP = street ? T.acStreet : T.acYard;
  // Dishes look south (+z is south: the outward normal of this wall in the world is (ty, 0, tx)).
  const south = seg.tx > 0.35;
  const grilleP = !T.grilles ? 0 : street ? (seg.street <= 1 ? 0.3 : 0.08) : 0.35;
  for (let k = 0; k < seg.N; k++) {
    for (let fi = 0; fi < st.lv; fi++) {
      if (seg.balcAt && seg.balcAt(fi, k)) continue;
      if (seg.bayAt && seg.bayAt(fi, k)) continue;
      const w = windowAt(vp, seg, k, fi);
      if (!w || w.stair || w.lit === LIT_STAIR || w.lit === LIT_NEVER) continue;
      const h = hashFloat('today-win', vp.bid, seg.key, k, fi);
      const fl = st.floors[fi];
      if (fi === 0 && h < grilleP) {
        W.target(E.detail);
        W.surf(SURF_IRON).cell(0).win().col(CABLE);
        W.face(w.x0 - 0.04, w.y0, w.x1 + 0.04, w.y1, 0.05, 0, 0, w.x1 - w.x0 + 0.08, w.y1 - w.y0);
        continue;
      }
      if (fi === 0 && !vp.raised) continue; // nothing hangs over the pavement at head height
      const h2 = hashFloat('today-unit', vp.bid, seg.key, k, fi);
      const pierR = k < seg.N - 1 ? seg.a - (w.x1 - w.x0) : seg.L - w.x1;
      if (h2 < acP) {
        const under = w.y0 - fl.y0 >= 0.8 && (h2 * 97) % 1 < 0.6;
        if (under) acUnit(E, (w.x0 + w.x1) / 2 - 0.39, w.y0 - 0.72, 0.78, 0.54);
        else if (pierR > 1.1) acUnit(E, w.x1 + 0.12, w.y0 + 0.05, 0.78, 0.54);
      } else if (south && h2 > 1 - T.dish && pierR > 0.9) {
        dish(E, w.x1 + 0.45, Math.min(w.y1, fl.y1 - 0.5) - 0.2, 0.3);
      }
    }
  }
  W.target(E.shell);
}

/** An air conditioner on two brackets, its front `w` x `h` with the lower left corner at (x, y). */
function acUnit(E, x, y, w, h) {
  const { W } = E;
  const d = 0.28;
  const out = 0.06;
  W.target(E.detail);
  W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(AC_BODY);
  W.box(x, x + w, y, y + h, out, out + d, 2 | 4 | 8 | 16);
  sheet(E, x, y, x + w, y + h, out + d, SHEET_AC, 0, AC_BODY, Math.round(x * 13));
  W.surf(SURF_METAL).cell().win().col(BRACKET);
  for (const u of [x + 0.08, x + w - 0.12]) W.box(u, u + 0.04, y - 0.05, y, 0, out + d, 1 | 2 | 4 | 16);
  // the pipes into the wall
  W.box(x - 0.05, x, y + h - 0.12, y + h - 0.05, 0, out + 0.1, 1 | 8 | 16);
}

/** A satellite dish of radius `r` looking out and up, on an arm, centred at (x, y). */
function dish(E, x, y, r) {
  const { W } = E;
  const t = 0.42; // tilt up, radians
  const ny = Math.sin(t);
  const nw = Math.cos(t);
  const c = [x, y, 0.42];
  const n = 8;
  W.target(E.detail);
  W.surf(SURF_METAL).cell().win().col(DISH);
  const rim = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    rim.push(c[0] + r * ca, c[1] + r * sa * nw, c[2] - r * sa * ny);
  }
  for (let i = 0; i < n; i++) {
    const p = [c[0], c[1], c[2] - 0.06, rim[3 * i], rim[3 * i + 1], rim[3 * i + 2], rim[3 * i + 3], rim[3 * i + 4], rim[3 * i + 5]];
    W.tri(p, [0, ny, nw]);
    W.tri([p[0], p[1], p[2], p[6], p[7], p[8], p[3], p[4], p[5]], [0, -ny, -nw]);
  }
  W.col(BRACKET);
  W.box(x - 0.02, x + 0.02, y - 0.03, y + 0.01, 0, 0.36, 1 | 2 | 4 | 8);
  // the feed arm
  W.box(x - 0.015, x + 0.015, y - r * 0.8, y - r * 0.8 + 0.03, 0.42, 0.75, 1 | 2 | 4 | 8);
  W.box(x - 0.05, x + 0.05, y - 0.06, y + 0.04, 0.72, 0.8, 1 | 2 | 4 | 8);
}

/** Three cables along the belt over the ground floor, sagging between their clips, up a corner to the roof. */
function cables(E, seg) {
  const { W, vp } = E;
  const st = vp.stack;
  const yc = st.beltA ? st.beltA.y1 + 0.04 : st.floors[1] ? st.floors[1].y0 + 0.12 : st.plinth + 2.6;
  if (yc > vp.H - 1) return;
  const h = hashFloat('cables', vp.bid, seg.key);
  const x0 = 0.25;
  const x1 = seg.L - 0.25;
  const span = 1.4;
  const n = Math.max(1, Math.round((x1 - x0) / span));
  const step = (x1 - x0) / n;
  W.target(E.detail);
  W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(CABLE);
  const radii = [0.022, 0.014, 0.018];
  for (let c = 0; c < 3; c++) {
    const r = radii[c];
    const y = yc + c * 0.045;
    const w = 0.06 + c * 0.015;
    const sag = 0.025 + 0.02 * ((h * (c + 3) * 7) % 1);
    for (let i = 0; i < n; i++) {
      const a = x0 + i * step;
      const b = a + step;
      const m = (a + b) / 2;
      seg2(W, a, y, m, y - sag, w, r);
      seg2(W, m, y - sag, b, y, w, r);
    }
    // up the corner at the end of the wall
    const ux = (h < 0.5 ? x0 : x1) + (c - 1) * 0.05;
    W.box(ux - r, ux + r, y, vp.H - 0.3, w - r, w + r, 1 | 2 | 4);
  }
  // a junction box on the run
  const bx = x0 + (x1 - x0) * (0.2 + 0.6 * h);
  W.col(BOX);
  W.box(bx - 0.16, bx + 0.16, yc - 0.15, yc + 0.28, 0.02, 0.15, 1 | 2 | 4 | 8 | 16);
  W.target(E.shell);
}

/** A cable piece from (a, ya) to (b, yb) at depth `w`: its front and its underside. */
function seg2(W, a, ya, b, yb, w, r) {
  W.quad([a, ya - r, w + r, b, yb - r, w + r, b, yb + r, w + r, a, ya + r, w + r], [0, 0, 1]);
  W.quad([a, ya - r, w - r, b, yb - r, w - r, b, yb - r, w + r, a, ya - r, w + r], [0, -1, 0]);
}

/**
 * Scaffolding over a whole front: standards and ledgers, decks every two metres, the green net over it, and a
 * timber tunnel over the pavement (2.2-2.5 m clear). Flat level: the net and the tunnel roof only.
 */
function scaffold(E, seg) {
  const { W, vp, level } = E;
  const top = vp.H + 1.0;
  const L = seg.L;
  const tunnel = 2.35;
  const wi = 0.35;
  const wo = 1.35;
  W.target(E.shell);
  // the net, in panels of at most 4.5 x 9 m
  const nx = Math.max(1, Math.ceil(L / 4.5));
  const ny = Math.max(1, Math.ceil((top - tunnel - 0.3) / 9));
  const pw = L / nx;
  const ph = (top - tunnel - 0.3) / ny;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const ya = tunnel + 0.3 + j * ph;
      sheet(E, i * pw, ya, (i + 1) * pw, ya + ph, wo + 0.05, SHEET_NET, 0, lin('#2f6b3a'), i * 7 + j);
    }
  }
  // the timber tunnel: a roof of boards on posts, a board parapet at its edge
  const tw = 2.2;
  W.surf(SURF_PLAIN, MAT_PLASTER).cell().win().col(PLANK);
  W.box(0, L, tunnel, tunnel + 0.06, 0, tw, 1 | 8 | 16);
  W.col(BOARD);
  W.box(0, L, tunnel + 0.06, tunnel + 0.36, tw - 0.04, tw, 1 | 8);
  if (level !== 2) return;
  W.target(E.detail);
  W.col(BOARD);
  for (let x = 0.15; x < L - 0.05; x += 2.0) {
    W.box(x, x + 0.1, 0, tunnel, tw - 0.12, tw - 0.02, 1 | 2 | 4);
    W.box(x, x + 0.1, 0, tunnel, 0.3, 0.4, 1 | 2 | 4);
  }
  // standards, ledgers and decks
  W.surf(SURF_METAL).cell().win().col(TUBE);
  for (let x = 0.3; x < L; x += 2.07) {
    for (const w of [wi, wo]) W.box(x - 0.025, x + 0.025, tunnel + 0.06, top, w - 0.025, w + 0.025, 1 | 2 | 4);
  }
  for (let y = tunnel + 2.0; y < top; y += 2.0) {
    for (const w of [wi, wo]) W.box(0, L, y + 1.0 - 0.025, y + 1.0 + 0.025, w - 0.025, w + 0.025, 1 | 8 | 16);
    W.surf(SURF_PLAIN, MAT_PLASTER).col(PLANK);
    W.box(0, L, y - 0.05, y, wi - 0.05, wo + 0.05, 1 | 8 | 16);
    W.surf(SURF_METAL).col(TUBE);
  }
  W.target(E.shell);
}

export { SOVIET_BLOCKS };
