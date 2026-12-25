/**
 * Fences and walls of one tile (DOM-free, pure; runs in a worker): what each mapped barrier is and how its bays
 * and posts stand along it. docs/style/street.md 10.6 (garden railings, lawn fences, city guard rails),
 * architecture.md (Soviet yards), the tags of the map (`fence_type`, `wall`, `material` in `t`).
 *
 * - Skipped: embankment parapets (`wt`, the embankments system builds them) and hedges (vegetation).
 * - A barrier becomes one family of `BARRIER_MODELS` (models.js): cast-iron railing on a granite plinth around
 *   the gardens of the old city, welded bars in yards, PO-2 concrete panels in Soviet and industrial districts,
 *   chain-link mesh, profiled-sheet hoardings at building sites, plank fences, lawn hoops, chains, brick and
 *   rendered walls, granite retaining walls, road guard rails, handrails.
 * - Bays are laid along each straight run (n = round(run / nominal) bays, so a bay is within ±25 % of its
 *   model); posts or piers at the ends, at the vertices and between bays.
 * - Gates: a `gate` prop within 1 m of the line cuts it; in a garden, and on a footpath, the gate stands open (posts
 *   only), across a drive closed leaves fill it. A `liftgate` (drawn by the furniture) cuts an open gap.
 * - A way of the map that goes through the line where no gate is mapped finds an open wicket there (`wayCuts`).
 * - Bridges (decks.js): a line along a railing of the bridge kit is that railing and is left out; the joints of the
 *   leaves of a drawbridge cut a line, so that a bay belongs either to the leaf or to the fixed deck.
 * - The low wall round the stairs of an underpass (roads/wells.js) becomes its whole stair well (`layWell`).
 * - Solid barriers become one-sided segment pairs for the collision (`segs`, y relative to the ground).
 *
 * Output records use the furniture's layout (props/kinds.js): instances and faces (the cards) in tile-local
 * three.js metres, heights above the local ground.
 */
import { hashFloat } from '../../core/rng.js';
import { BMODEL, BARRIER_MODELS } from './models.js';
import { CARD } from './cards.js';
import { deckContext, railCuts, leafCuts } from './decks.js';
import { Context, Out, tintOf, yawAlong, yawFacing } from '../props/place.js';
import { AREA } from '../props/mask.js';
import { tileWells, WELL_DEPTH, WELL_DOOR, WELL_RISER, WELL_STEPS, WELL_WALL } from '../roads/wells.js';
import { STRIDE, FACE_FLAG } from '../props/kinds.js';

/**
 * Families: bay and post models, post rhythm (a post after every `every` bays), card, collision thickness.
 * @type {Object<string, {bay: string, plinth?: string, post: string|null, every: number, card: number, far?: boolean, thick: number, solid: boolean, cardY?: number[]}>}
 */
export const FAMILY = {
  g3: { bay: 'g3', plinth: 'g3_plinth', post: 'g3_post', every: 3, card: CARD.G3, far: true, thick: 0.5, solid: true, cardY: [0.45, 1.8] },
  bars: { bay: 'bars', post: 'bars_post', every: 1, card: CARD.BARS, far: true, thick: 0.06, solid: true, cardY: [0, 1.6] },
  mesh: { bay: 'mesh', post: 'mesh_post', every: 1, card: CARD.MESH, far: false, thick: 0.06, solid: true, cardY: [0.06, 1.8] },
  po2: { bay: 'po2', post: 'po2_post', every: 1, card: -1, thick: 0.2, solid: true },
  sheet: { bay: 'sheet', post: 'sheet_post', every: 1, card: -1, thick: 0.08, solid: true },
  wood: { bay: 'wood', post: 'wood_post', every: 1, card: -1, thick: 0.1, solid: true },
  lawn: { bay: 'lawn', post: 'lawn_post', every: 1, card: CARD.LAWN, far: true, thick: 0.04, solid: false, cardY: [0, 0.45] },
  chain: { bay: 'chain', post: 'chain_post', every: 1, card: -1, thick: 0.05, solid: true },
  brick: { bay: 'brick', post: 'brick_post', every: 2, card: -1, thick: 0.4, solid: true },
  stucco: { bay: 'stucco', post: 'stucco_post', every: 3, card: -1, thick: 0.42, solid: true },
  retain: { bay: 'retain', post: null, every: 0, card: -1, thick: 0.5, solid: true },
  guard: { bay: 'guard', post: 'guard_post', every: 1, card: -1, thick: 0.12, solid: true },
  well: { bay: 'well_side', post: null, every: 0, card: -1, thick: 0.5, solid: true },
  wellrail: { bay: 'well_rail', post: null, every: 0, card: -1, thick: 0.05, solid: false },
  hand: { bay: 'hand', post: 'hand_post', every: 1, card: -1, thick: 0.05, solid: true },
};

const T_MESH = new Set(['chain_link', 'wire', 'barbed_wire', 'mesh', 'net', 'electric', 'wire_mesh', 'netting']);
const T_PO2 = new Set(['concrete', 'panel', 'concrete_panel', 'reinforced_concrete', 'concrete_slab']);
const T_SHEET = new Set(['corrugated_metal', 'metal_sheet', 'sheet', 'hoarding', 'construction', 'profiled_sheet', 'temporary', 'metal_profile', 'plastic']);
const T_WOOD = new Set(['wood', 'wooden', 'planks', 'split_rail', 'palisade', 'picket', 'pole', 'board', 'timber']);
const T_BARS = new Set(['bars', 'railing', 'metal_bars', 'krest', 'metal', 'iron', 'steel', 'wrought_iron', 'cast_iron', 'grate', 'lattice', 'decorative']);
const T_BRICK = new Set(['brick', 'bricks']);
const T_STONE = new Set(['stone', 'granite', 'dry_stone', 'gabion', 'jersey_barrier', 'flood_wall', 'seawall']);

const TINT = {
  granite: tintOf('#9C9A94'),
  granitePink: tintOf('#B0948A'),
  granite2: tintOf('#8E8C87'),
  concrete: tintOf('#A29E95'),
  concreteLight: tintOf('#B4B0A6'),
  concreteDark: tintOf('#8B877E'),
  ironBlack: tintOf('#1C1E1F'),
  ironGreen: tintOf('#1F2A22'),
  ironGrey: tintOf('#4A4E50'),
  sheetGreen: tintOf('#3E6B4C'),
  sheetBlue: tintOf('#2D5A8A'),
  sheetGrey: tintOf('#8A8D8F'),
  sheetBrown: tintOf('#6A4A3A'),
  brick: tintOf('#8E4B3A'),
  brickDark: tintOf('#77402F'),
  brickLight: tintOf('#A0604A'),
  stuccoOchre: tintOf('#D8C9A3'),
  stuccoGrey: tintOf('#BDB8AE'),
  stuccoPink: tintOf('#D7B7A2'),
  stuccoYellow: tintOf('#E2C98A'),
  woodGrey: tintOf('#6E6558'),
  woodBrown: tintOf('#6E5A44'),
  woodGreen: tintOf('#4E5E44'),
};

const pick = (u, list) => list[Math.min(list.length - 1, Math.floor(u * list.length))];

/**
 * What a barrier is.
 * @param {Object} b Barrier of the data format
 * @param {{garden: boolean, era: string, work: boolean, build: boolean, parade: boolean, street?: boolean}} ctx its surroundings (`street`: a street within 25 m)
 * @param {number} u a stable random number in [0, 1)
 * @returns {{family: string, h: number, tint: number, postTint: number, gilt: boolean}|null}
 */
export function classify(b, ctx, u) {
  if (!b || b.wt || b.k === 'hedge') return null;
  const t = typeof b.t === 'string' ? b.t.toLowerCase() : '';
  let h = b.h > 0 ? b.h : 1.6;
  const k = b.k;
  let family = null;
  if (k === 'guard_rail') family = 'guard';
  else if (k === 'handrail') family = 'hand';
  else if (k === 'chain' || t === 'chain') family = 'chain';
  else if (k === 'retaining_wall') family = 'retain';
  else if (k === 'city_wall') family = 'brick';
  else if (k === 'wall') {
    if (T_PO2.has(t)) family = 'po2';
    else if (T_BRICK.has(t)) family = 'brick';
    else if (T_STONE.has(t)) family = 'retain';
    else if (T_BARS.has(t)) family = ctx.garden && ctx.era === 'historic' ? 'g3' : 'bars';
    else if (T_SHEET.has(t)) family = 'sheet';
    else if (ctx.era === 'historic') family = h >= 1.8 && u < 0.5 ? 'brick' : 'stucco';
    else if (ctx.era === 'soviet') family = h >= 1.8 && u < 0.5 ? 'po2' : 'stucco';
    else family = 'stucco';
  } else {
    // fence (and anything else)
    if (h <= 0.7 && !T_MESH.has(t) && !T_PO2.has(t)) family = 'lawn';
    else if (T_MESH.has(t)) family = 'mesh';
    else if (T_PO2.has(t)) family = 'po2';
    else if (T_SHEET.has(t)) family = 'sheet';
    else if (T_WOOD.has(t)) family = 'wood';
    else if (T_BRICK.has(t)) family = 'brick';
    else if (T_BARS.has(t)) family = ctx.garden && ctx.era === 'historic' ? 'g3' : 'bars';
    else if (ctx.build) family = 'sheet';
    else if (ctx.work) family = u < 0.6 ? 'po2' : 'mesh';
    else if (ctx.garden) family = ctx.era === 'historic' ? 'g3' : u < 0.6 ? 'bars' : 'mesh';
    else if (ctx.era === 'soviet') family = u < 0.35 ? 'po2' : u < 0.7 ? 'mesh' : 'bars';
    else if (ctx.era === 'modern') family = u < 0.5 ? 'bars' : 'mesh';
    else family = ctx.street || u < 0.7 ? 'bars' : 'mesh'; // no chain-link on the streets of the old town
  }
  if (family === 'retain' && k !== 'retaining_wall' && h > 2.5) family = 'stucco';
  if (family === 'brick' && k === 'city_wall') h = b.h > 0 ? b.h : 6;
  const v = (u * 7.31) % 1;
  let tint = 0;
  let postTint = 0;
  let gilt = false;
  switch (family) {
    case 'g3':
      tint = ctx.era === 'historic' && v < 0.35 ? TINT.granitePink : pick(v, [TINT.granite, TINT.granite2]);
      gilt = ctx.parade && v < 0.5;
      postTint = tint;
      break;
    case 'bars':
      tint = pick(v, [TINT.ironBlack, TINT.ironGreen, TINT.ironGreen, TINT.ironGrey]);
      postTint = tint;
      break;
    case 'po2':
      tint = pick(v, [TINT.concrete, TINT.concreteLight, TINT.concreteDark]);
      postTint = tint;
      break;
    case 'sheet':
      tint = pick(v, [TINT.sheetGreen, TINT.sheetBlue, TINT.sheetGrey, TINT.sheetBrown]);
      break;
    case 'wood':
      tint = pick(v, [TINT.woodGrey, TINT.woodBrown, TINT.woodGreen]);
      postTint = tint;
      break;
    case 'lawn':
    case 'hand':
      tint = pick(v, [TINT.ironBlack, TINT.ironGreen]);
      postTint = tint;
      break;
    case 'chain':
      postTint = pick(v, [TINT.granite, TINT.granite2]);
      break;
    case 'brick':
      tint = pick(v, [TINT.brick, TINT.brickDark, TINT.brickLight]);
      postTint = tint;
      break;
    case 'stucco':
      tint = pick(v, [TINT.stuccoOchre, TINT.stuccoGrey, TINT.stuccoPink, TINT.stuccoYellow]);
      postTint = tint;
      break;
    case 'retain':
      tint = ctx.era === 'historic' ? pick(v, [TINT.granite, TINT.granitePink, TINT.granite2]) : pick(v, [TINT.concrete, TINT.concreteDark]);
      break;
    default:
      break;
  }
  return { family, h, tint, postTint, gilt };
}

/** Cumulative arc lengths of a polyline (metres). */
function arcLengths(pts) {
  const n = pts.length >> 1;
  const s = new Float64Array(n);
  for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(pts[2 * k] - pts[2 * k - 2], pts[2 * k + 1] - pts[2 * k - 1]);
  return s;
}

/** Widest gate of a footpath, metres: it stands open. */
const FOOT_GATE = 3;
/** Foot ways of the map; the others are roads and drives. */
const FOOT = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);

/**
 * The openings the ways of the tile need in a line: a way drawn through a fence is one people go through.
 * @param {Float64Array|number[]} pts metres @param {ArrayLike<number>} S arc lengths
 * @param {Array<{w: Object, pts: number[], width: number}>} ways of the tile (Context.ways)
 * @param {number[][]} cuts intervals already cut (gates); a way near one of them goes through that
 * @returns {number[][]} intervals along the line
 */
export function wayCuts(pts, S, ways, cuts) {
  const out = [];
  const L = S[S.length - 1];
  for (const { w, pts: q, width } of ways) {
    // on a bridge the way runs over the line
    if (w.br !== undefined) continue;
    const want = FOOT.has(w.k) ? Math.max(1.6, Math.min(3, width + 0.4)) : Math.max(3, Math.min(5, width + 0.5));
    for (let k = 0; k + 3 < pts.length; k += 2) {
      const ax = pts[k];
      const ay = pts[k + 1];
      const dx = pts[k + 2] - ax;
      const dy = pts[k + 3] - ay;
      for (let m = 0; m + 3 < q.length; m += 2) {
        const ex = q[m + 2] - q[m];
        const ey = q[m + 3] - q[m + 1];
        const det = dx * ey - dy * ex;
        if (det === 0) continue;
        const t = ((q[m] - ax) * ey - (q[m + 1] - ay) * ex) / det;
        const u = ((q[m] - ax) * dy - (q[m + 1] - ay) * dx) / det;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const s = S[k >> 1] + (S[(k >> 1) + 1] - S[k >> 1]) * t;
        if (cuts.some((c) => s > c[0] - 2 && s < c[1] + 2)) continue;
        const sin = Math.abs(det) / (Math.hypot(dx, dy) * Math.hypot(ex, ey) || 1);
        const half = Math.min(3, want / 2 / Math.max(0.3, sin));
        // no stump of a bay is left at the end of the line
        out.push([s - half < 0.8 ? -1 : s - half, s + half > L - 0.8 ? L + 1 : s + half]);
      }
    }
  }
  return out;
}

/** Subtract intervals [a, b] from [0, L]. */
export function freeIntervals(L, cuts) {
  const c = cuts.filter((x) => x[1] > 0 && x[0] < L).sort((p, q) => p[0] - q[0]);
  const out = [];
  let x = 0;
  for (const [a, b] of c) {
    if (a > x + 0.05) out.push([x, a]);
    if (b > x) x = b;
  }
  if (L > x + 0.05) out.push([x, L]);
  return out;
}

/**
 * Lay the bays of one family along a stretch [s0, s1] of a polyline: one record per bay and post.
 * @returns {number} bays laid
 */
export function layStretch(out, pts, S, s0, s1, fam, cls, base, seed, opts = {}) {
  const F = FAMILY[fam];
  const def = BARRIER_MODELS[BMODEL[F.bay]];
  // walls and sheet fences take any mapped height; the cast and welded ironwork keeps its proportions
  const sy = F.plinth || fam === 'lawn' || fam === 'hand' || fam === 'guard' ? Math.max(0.75, Math.min(1.35, cls.h / def.h)) : Math.max(0.3, Math.min(4, cls.h / def.h));
  const n = pts.length >> 1;
  let bays = 0;
  const posts = [];
  for (let k = 0; k + 1 < n; k++) {
    const a = Math.max(s0, S[k]);
    const b = Math.min(s1, S[k + 1]);
    if (b - a < 0.05) continue;
    const segL = S[k + 1] - S[k];
    const dx = (pts[2 * k + 2] - pts[2 * k]) / segL;
    const dy = (pts[2 * k + 3] - pts[2 * k + 1]) / segL;
    const ax = pts[2 * k] + dx * (a - S[k]);
    const ay = pts[2 * k + 1] + dy * (a - S[k]);
    const L = b - a;
    const nb = Math.max(1, Math.round(L / def.len));
    const l = L / nb;
    const yaw = yawAlong(dx, dy);
    const model = cls.gilt && fam === 'g3' ? BMODEL.g3_gilt : BMODEL[F.bay];
    for (let q = 0; q < nb; q++) {
      const x = ax + dx * l * q;
      const y = ay + dy * l * q;
      if (F.plinth) out.put(BMODEL[F.plinth], x, y, base, yaw, l / def.len, sy, 1, 0, cls.postTint, seed);
      out.put(model, x, y, base, yaw, l / def.len, sy, 1, 0, cls.tint, seed);
      if (F.card >= 0) {
        const [c0, c1] = F.cardY;
        const hc = base + ((c0 + c1) / 2) * sy;
        out.face(F.card, x + (dx * l) / 2, y + (dy * l) / 2, hc, yaw, l, (c1 - c0) * sy, F.far ? FACE_FLAG.FAR | FACE_FLAG.BACKART : FACE_FLAG.BACKART, seed);
      }
      bays++;
      if (F.post && F.every > 0 && q > 0 && q % F.every === 0) posts.push([x, y, yaw]);
    }
    // posts at the stretch's vertices and ends
    if (F.post) {
      posts.push([ax, ay, yaw]);
      if (b >= s1 - 1e-6 || k + 2 >= n) posts.push([ax + dx * L, ay + dy * L, yaw]);
    }
    if (F.solid && def.h * sy > 0.3 && !opts.noSolid) {
      out.wall(ax, ay, ax + dx * L, ay + dy * L, base, base + def.h * sy, F.thick);
    }
  }
  if (F.post) {
    const seen = [];
    for (const [x, y, yaw] of posts) {
      if (seen.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < 0.04)) continue;
      seen.push([x, y]);
      out.put(BMODEL[F.post], x, y, base, yaw, 1, sy, 1, 0, cls.postTint, seed);
    }
  }
  return bays;
}

/** A tint darkened by `k` (0..1). */
const darker = (t, k) => (Math.round(((t >> 16) & 255) * k) << 16) | (Math.round(((t >> 8) & 255) * k) << 8) | Math.round((t & 255) * k);

/**
 * The stair well of an underpass (roads/wells.js): a granite parapet with a steel rail round three sides, granite
 * walls down to the floor, the stairs and the lit doorway at the foot. The hole itself is the terrain's.
 * @param {Object} out @param {import('../roads/wells.js').Well} w @param {number} tint @param {boolean} metro
 */
export function layWell(out, w, tint, metro, seed) {
  const cls = { family: 'retain', h: 1.0, tint, postTint: tint, gilt: false };
  const nx = -w.dy;
  const ny = w.dx;
  const at = (s, t) => [w.x + w.dx * s + nx * t, w.y + w.dy * s + ny * t];
  const t = w.half + WELL_WALL + 0.02;
  const foot = w.L + WELL_WALL + 0.02;
  // (the lines go round so that the hole lies on their left)
  const pts = [...at(0, t), ...at(foot, t), ...at(foot, -t), ...at(0, -t)];
  const S = arcLengths(pts);
  const L = S[3];
  layStretch(out, pts, S, 0, L, 'retain', cls, 0, seed);
  layStretch(out, pts, S, 0, L, 'wellrail', { ...cls, h: 0.15 }, 1.0, seed);
  const deep = WELL_DEPTH + 0.02;
  const m = (S[1] + S[2]) / 2;
  const d0 = m - WELL_DOOR.w / 2;
  const d1 = m + WELL_DOOR.w / 2;
  const low = { ...cls, h: deep, tint: darker(tint, 0.82) };
  const wide = d0 - S[1] > 0.1;
  if (wide) {
    layStretch(out, pts, S, 0, d0, 'well', low, -deep, seed, { noSolid: true });
    layStretch(out, pts, S, d1, L, 'well', low, -deep, seed, { noSolid: true });
    layStretch(out, pts, S, d0, d1, 'well', { ...low, h: deep - WELL_DOOR.h }, WELL_DOOR.h - WELL_DEPTH, seed, { noSolid: true });
  } else {
    layStretch(out, pts, S, 0, S[1], 'well', low, -deep, seed, { noSolid: true });
    layStretch(out, pts, S, S[2], L, 'well', low, -deep, seed, { noSolid: true });
    layStretch(out, pts, S, S[1], S[2], 'well', { ...low, h: deep - WELL_DOOR.h }, WELL_DOOR.h - WELL_DEPTH, seed, { noSolid: true });
  }
  // nobody walks through the walls below the street either, nor through the doors
  for (let k = 0; k < 3; k++) out.wall(pts[2 * k], pts[2 * k + 1], pts[2 * k + 2], pts[2 * k + 3], -deep, 0.05, 0.5);
  const yaw = yawFacing(w.dx, w.dy);
  for (const q of [t, -t]) out.put(BMODEL.well_post, ...at(-0.05, q), 0, yaw, 1, 1, 1, 0, tint, seed);
  // the stairs: every tread is a slab one riser thick, a landing half way, the floor
  // (set out from the wall: heights count from the ground at the origin of a model, and in the hole that is a tread)
  const slab = (s, len, drop) => out.put(BMODEL.well_step, ...at(s, -t), -drop, yaw, 2 * t, WELL_RISER + 0.02, len + 0.03, 0, darker(tint, 1.04 - 0.13 * drop), seed);
  const half = WELL_STEPS / 2;
  for (let k = 0; k < WELL_STEPS - 1; k++) {
    const land = k === half - 1 ? w.land : 0;
    slab(k * w.tread + (k >= half ? w.land : 0), w.tread + land, (k + 1) * WELL_RISER);
  }
  const s0 = (WELL_STEPS - 1) * w.tread + w.land;
  slab(s0, foot - s0, WELL_DEPTH);
  // the doorway stands turned round: its way out is the way up
  out.put(BMODEL.well_door, ...at(foot, 0), -WELL_DEPTH, yawFacing(-w.dx, -w.dy), 1, 1, 1, 0, 0, seed);
  if (metro) out.put(BMODEL.well_sign, ...at(-0.05, 0), 0, yaw, t / 2, 1, 1, 0, 0, seed);
}

/**
 * Place the barriers of one tile.
 * @param {Object} tile decoded Tile
 * @param {{i: number, j: number, tileSize?: number, curbHeight?: number, waterLevel?: number, special?: Object, mask?: Object}} opts
 */
export function placeBarriers(tile, opts) {
  const C = new Context(tile, { ...opts, zones: [] });
  const out = new Out();
  const counts = {};
  let metres = 0;
  const wells = tileWells(tile, opts.tileSize || 250);
  const taken = new Set();
  for (const w of wells) {
    for (const b of w.walls) taken.add(b);
    const u = hashFloat('well', C.key, Math.round(w.x * 10), Math.round(w.y * 10));
    const metro = (tile.props || []).some((p) => p && p.k === 'subway' && (p.x / 100 - w.x) ** 2 + (p.y / 100 - w.y) ** 2 < 30 * 30);
    layWell(out, w, pick(u, [TINT.granite, TINT.granitePink, TINT.granite2]), metro, u);
    counts.well = (counts.well || 0) + 1;
  }
  const decks = deckContext(tile, { ...opts, tileSize: opts.tileSize || 250 });
  const gates = (tile.props || []).filter((p) => p && (p.k === 'gate' || p.k === 'liftgate') && Number.isFinite(p.x));
  let idx = 0;
  for (const b of tile.barriers || []) {
    idx++;
    if (!b || !Array.isArray(b.pl) || b.pl.length < 4 || b.wt || b.k === 'hedge' || taken.has(b)) continue;
    const pts = b.pl.map((v) => v / 100);
    const S = arcLengths(pts);
    const L = S[S.length - 1];
    if (L < 0.3) continue;
    // surroundings, sampled both sides of the line at a few points
    let garden = false;
    let work = false;
    let build = false;
    const mid = Math.floor((pts.length >> 1) / 2);
    const samples = [0, mid, (pts.length >> 1) - 2].filter((k, q, a) => k >= 0 && a.indexOf(k) === q);
    for (const k of samples) {
      const dx = pts[2 * k + 2] - pts[2 * k];
      const dy = pts[2 * k + 3] - pts[2 * k + 1];
      const l = Math.hypot(dx, dy) || 1;
      const mx = (pts[2 * k] + pts[2 * k + 2]) / 2;
      const my = (pts[2 * k + 1] + pts[2 * k + 3]) / 2;
      for (const sd of [2, -2]) {
        const a = C.mask.areaAt(mx + (-dy / l) * sd, my + (dx / l) * sd);
        if (a === AREA.GARDEN || a === AREA.CEMETERY || a === AREA.GRASS || a === AREA.PLAY) garden = true;
        if (a === AREA.WORK) work = true;
        if (a === AREA.BUILD) build = true;
      }
    }
    const mx = pts[2 * mid];
    const my = pts[2 * mid + 1];
    const era = C.eraAt(mx, my, 90);
    const near = C.nearWay(mx, my, 25, (W) => W.drive);
    const parade = !!(near && near.way.tier === 'A');
    const u = hashFloat('barrier', C.key, idx, b.pl[0], b.pl[1]);
    const cls = classify(b, { garden, era, work: work && !build, build, parade, street: !!near }, u);
    if (!cls) continue;
    const base = b.mh > 0 ? b.mh : 0;
    // gates on the line
    const cuts = [];
    const gateSpots = [];
    for (const g of gates) {
      const gx = g.x / 100;
      const gy = g.y / 100;
      let best = 1.0;
      let sAt = -1;
      for (let k = 0; k + 3 < pts.length; k += 2) {
        const ax = pts[k];
        const ay = pts[k + 1];
        const dx = pts[k + 2] - ax;
        const dy = pts[k + 3] - ay;
        const l2 = dx * dx + dy * dy;
        let t = l2 > 0 ? ((gx - ax) * dx + (gy - ay) * dy) / l2 : 0;
        t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(ax + dx * t - gx, ay + dy * t - gy);
        if (d < best) {
          best = d;
          sAt = S[k >> 1] + Math.sqrt(l2) * t;
        }
      }
      if (sAt < 0) continue;
      const w = Math.max(1.0, Math.min(6, g.w > 0 ? g.w : 1.4));
      cuts.push([sAt - w / 2, sAt + w / 2]);
      if (g.k === 'gate' && w > FOOT_GATE) gateSpots.push([sAt, w]);
    }
    if (decks) {
      // (a guard rail stands along the roadway, whatever the railing at the edge of the deck)
      if (b.k !== 'guard_rail') for (const c of railCuts(pts, S, decks.rails, b.k === 'retaining_wall' ? decks.plans : null)) cuts.push(c);
      if (decks.leaves.length) for (const c of leafCuts(pts, S, decks)) cuts.push(c);
    }
    for (const c of wayCuts(pts, S, C.ways, cuts)) {
      cuts.push(c);
      counts.wicket = (counts.wicket || 0) + 1;
    }
    const fam = cls.family;
    const seed = u;
    for (const [s0, s1] of freeIntervals(L, cuts)) metres += s1 - s0;
    for (const [s0, s1] of freeIntervals(L, cuts)) layStretch(out, pts, S, s0, s1, fam, cls, base, seed);
    // gates: open in gardens (posts only), closed leaves elsewhere
    for (const [s, w] of gateSpots) {
      const s0 = Math.max(0, s - w / 2);
      const s1 = Math.min(L, s + w / 2);
      if (s1 - s0 < 0.3) continue;
      if (garden || fam === 'lawn' || fam === 'chain' || fam === 'guard' || fam === 'hand' || fam === 'retain') continue;
      const leafFam = fam === 'brick' || fam === 'stucco' ? (era === 'historic' ? 'bars' : 'sheet') : fam === 'g3' ? 'bars' : fam;
      const leafCls = { ...cls, h: Math.min(cls.h, 2.2), tint: leafFam === fam ? cls.tint : leafFam === 'bars' ? TINT.ironBlack : TINT.sheetGrey };
      layStretch(out, pts, S, s0, s1, leafFam, leafCls, base, seed);
      counts.gate = (counts.gate || 0) + 1;
    }
    counts[fam] = (counts[fam] || 0) + 1;
  }
  return {
    inst: new Float32Array(out.inst),
    models: new Uint16Array(out.models),
    faces: new Float32Array(out.faces),
    segs: new Float32Array(out.segs),
    stats: { instances: out.models.length, faces: out.faces.length / STRIDE, solids: out.segs.length / 6, metres: Math.round(metres), counts },
  };
}
