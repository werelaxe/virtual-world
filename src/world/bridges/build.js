/**
 * Bridge builder for one tile (DOM-free: runs in a worker and in the unit tests).
 *
 * For every BridgePiece of the tile (docs/data-format.md) it builds, in tile-local metres:
 * - the deck top following the shared profile (src/world/bridges.js `deckProfile`): granite-slab footways, a
 *   raised granite kerb, asphalt roadway (planks on the chain bridges);
 * - the sides along the real deck edges, from the underside up to the deck, with a cornice: coursed granite
 *   over stone arches, painted steel or iron sheets over metal ones, and a band along the arch ring;
 *   where a street goes on from the end of the deck there is no side: a short ramp of asphalt, or the kerb of the pavement;
 * - the underside: a vault over each span (segmental, or elliptic when the deck is high), flat elsewhere;
 * - granite piers with pointed cutwaters between the spans, and abutment faces at the banks;
 * - instance lists for the railing kit (src/world/embankments/railings.js): the iron bays of the bridge's
 *   pattern, its posts, lamp columns, corner obelisks, torchères and sculpture pedestals;
 * - collision segments along the railings and around the pedestals, and the anchors where sculptures stand.
 *
 * Railings run along every edge of a deck beside which the floor is lower than a step, over water and over land, wings
 * and slanting ends included, and nowhere else (edges.js, shared with the embankments and the ground, so that all three
 * agree). At the bank they go on to the line of the quay railing and close the corner with its pedestal. Three exceptions:
 * the leaf of a draw span brings its own railing, the iron of the bridges with horses, griffins and lions runs on over the
 * bank to the sculptures, and a landmark model of `ownCorners` builds its wings itself.
 *
 * Which parts of a bridge are over water comes from the shore field (src/world/water/field.js) sampled beside
 * the deck, in absolute coordinates, so every tile of a long bridge computes the same spans and piers; each
 * tile builds only what lies inside it. How the bridge is dressed comes from types.js.
 *
 * The draw spans (schedule.js `cityDraw().decks`) are laid out from that table instead, so that every tile agrees on the
 * piers, and the lifting part of their deck is left out here: roadway, sides, underside, railings, lamp columns
 * and the collision along them between the two ends of the span, plus the tail of roadway behind each pivot. The
 * leaves are built by leaf.js and turned by the runtime (leaves.js). What stays fixed is built here: the two piers
 * of the span up to the deck, the pit under each tail, the posts of the barriers.
 *
 * Mesh layout: that of embankments/build.js (`Stone`): `aEmb` x = metres along the axis, y = KIND, z = metres
 * from the axis (footway slabs) or a random number.
 */
import { triangulate } from '../geom/poly.js';
import { clipTrianglesByLevels } from '../geom/clip.js';
import { buildItemGrid } from '../geom/grid.js';
import { closestOnPolyline, pointAtPolyline, polylineLength } from '../../core/geo.js';
import { deckProfile } from '../bridges.js';
import { Stone, lin, bankStretches, guardInset } from '../embankments/build.js';
import { KIND } from '../embankments/patterns.js';
import { RAIL, POST, RAILINGS, PEDESTALS, ownCorners } from '../embankments/rules.js';
import { inPolygon, simplifyLine, offsetLine, splitAtCorners, divideLine, bayCount, lineLength } from '../embankments/shore.js';
import { EASE, roadwayOf, ROADWAY_STEP } from './roadway.js';
import { closeNotches, floorAt, guardedEdges, guardSegs, onDeck, CLIMB, DROP } from './edges.js';
import { SHORE_ZERO } from '../water/field.js';
import { theCity } from '../../cities/index.js';
import { bridgeStyle, spanLayout, wholeDeck, straightDeck, BRIDGE, STRUCT, ASPHALT, SLABS, PLANKS } from './types.js';
import { drawDeck, drawLeaves, leafRest, PIT_DEPTH } from './draw.js';
import { cityDraw } from './schedule.js';
import { lampStations, barrierLines, PIT_WALL } from './leaf.js';

/** Depth of the river bed below the water (terrain.js WATER_BED_DEPTH). */
const BED_DEPTH = 1.4;
/** Height of the raised granite kerb between footway and roadway, and its width. */
const KERB_H = 0.12;
const KERB_W = 0.3;
/** How far from the water the sculptures at the ends of a bridge stand, metres: its railing runs on to them. */
const RAIL_EXT = 4;
/** The railing of a bank stands this far from its edge (embankments/build.js): there the corner posts go. */
const BANK_INSET = 0.26;

const C_ASPHALT = lin(ASPHALT);
const C_SLABS = lin(SLABS);
const C_PLANKS = lin(PLANKS);
const C_KERB = lin(0x8f8780);
let C_GRANITE = null; // the city's (`banks.stone.bridge`), set when a tile is begun
/** The concrete of the pits under the tails of the leaves, dark with damp. */
const C_PIT = lin(0x4b4b48);
const C_RAILBAND = lin(0x1c1e1f);

/** Posts whose geometry is painted white and take the iron colour per instance. */
const IRON_POSTS = new Set([POST.BRG]);

/**
 * Stretches of the axis that are over water, by sampling the shore field beside the deck.
 * @param {ArrayLike<number>} ax axis, absolute planar metres @param {number} L its length
 * @param {number} hwL half-width of the deck left of the axis @param {number} hwR right of it
 * @param {(e: number, n: number) => boolean} isWater
 * @param {number} [step]
 * @returns {Array<[number, number]>} station ranges, ascending; gaps under 8 m closed, runs under 3 m dropped
 */
export function wetRuns(ax, L, hwL, hwR, isWater, step = 2) {
  const raw = [];
  const pt = { x: 0, y: 0, dx: 1, dy: 0 };
  let start = -1;
  for (let s = step / 2; s < L; s += step) {
    pointAtPolyline(ax, s, pt);
    const nx = -pt.dy;
    const ny = pt.dx;
    let wet = false;
    for (const o of [4, 9]) {
      if (isWater(pt.x + nx * (hwL + o), pt.y + ny * (hwL + o)) || isWater(pt.x - nx * (hwR + o), pt.y - ny * (hwR + o))) {
        wet = true;
        break;
      }
    }
    if (wet && start < 0) start = Math.max(0, s - step / 2);
    if (!wet && start >= 0) {
      raw.push([start, s - step / 2]);
      start = -1;
    }
  }
  if (start >= 0) raw.push([start, L]);
  const runs = [];
  for (const r of raw) {
    const last = runs[runs.length - 1];
    if (last && r[0] - last[1] < 8) last[1] = r[1];
    else runs.push([r[0], r[1]]);
  }
  return runs.filter((r) => r[1] - r[0] >= 3);
}

/**
 * Whether a bridge axis (flat absolute [e, n, ...]) starts on the left bank: the south end of a bridge that runs
 * mostly north-south, the east end of one that runs mostly east-west (the order of the named span schemes).
 * @param {ArrayLike<number>} ax
 */
export function startsOnLeftBank(ax) {
  const m = ax.length;
  const de = ax[m - 2] - ax[0];
  const dn = ax[m - 1] - ax[1];
  return Math.abs(dn) >= Math.abs(de) ? dn > 0 : de < 0;
}

/**
 * Spans and piers of a bridge along its axis.
 * @param {import('./types.js').BridgeStyle} st @param {Array<[number, number]>} runs
 * @returns {{spans: Array<{a: number, b: number}>, piers: Array<{a: number, b: number}>}}
 */
export function layoutSpans(st, runs) {
  const spans = [];
  const piers = [];
  // only the longest run carries the scheme of the bridge; the others get one span each
  let main = -1;
  for (let k = 0; k < runs.length; k++) if (main < 0 || runs[k][1] - runs[k][0] > runs[main][1] - runs[main][0]) main = k;
  for (let k = 0; k < runs.length; k++) {
    const [a, b] = runs[k];
    const lay = k === main ? spanLayout(st, b - a) : { spans: [b - a], piers: [] };
    let s = a;
    for (let q = 0; q < lay.spans.length; q++) {
      spans.push({ a: s, b: s + lay.spans[q] });
      s += lay.spans[q];
      if (q < lay.piers.length) {
        piers.push({ a: s, b: s + lay.piers[q] });
        s += lay.piers[q];
      }
    }
  }
  return { spans, piers };
}

/**
 * Height of the underside of the deck at station `s`: the intrados of the arch in a span, the bottom of the
 * deck elsewhere.
 * @param {{L: number, rise: number, ramp: number, th: number}} prof
 * @param {import('./types.js').BridgeStyle} st
 * @param {Array<{a: number, b: number}>} spans
 * @param {number} curb @param {number} waterLevel
 * @param {Array<{a: number, b: number}>} [piers] between the spans: their caps stand a little above the springing
 * @returns {(s: number) => number}
 */
export function undersideFn(prof, st, spans, curb, waterLevel, piers = []) {
  const th = prof.th;
  const deck = (s) => deckProfile(prof, s, curb);
  const arches = [];
  if (st.struct !== STRUCT.BEAM) {
    for (const sp of spans) {
      const mid = (sp.a + sp.b) / 2;
      const c2 = (sp.b - sp.a) / 2;
      const crownT = st.struct === STRUCT.STONE ? 0.8 : st.struct === STRUCT.IRON ? 0.5 : Math.max(0.8, th * 0.55);
      const yc = deck(mid) - crownT;
      let ys = waterLevel + (st.struct === STRUCT.STONE ? 0.5 : st.struct === STRUCT.IRON ? 1.0 : 1.2);
      if (st.archRise > 0) ys = Math.max(ys, yc - st.archRise);
      const f = yc - ys;
      if (f < 0.4 || c2 < 2) continue;
      const R = f <= c2 ? (c2 * c2 + f * f) / (2 * f) : 0;
      arches.push({ a: sp.a, b: sp.b, mid, c2, ys, f, R });
    }
  }
  // the caps of the piers: just above the springing of the arches next to them
  const caps = [];
  for (const p of piers) {
    let ys = -Infinity;
    for (const ar of arches) if (Math.abs(ar.b - p.a) < 0.01 || Math.abs(ar.a - p.b) < 0.01) ys = Math.max(ys, ar.ys);
    if (ys > -Infinity) caps.push({ a: p.a, b: p.b, y: ys + 0.6 });
  }
  return (s) => {
    for (const c of caps) if (s >= c.a && s <= c.b) return Math.min(c.y, deck(s) - th);
    for (const ar of arches) {
      if (s < ar.a || s > ar.b) continue;
      const x = s - ar.mid;
      let y;
      if (ar.R > 0) y = ar.ys + Math.sqrt(Math.max(0, ar.R * ar.R - x * x)) - (ar.R - ar.f);
      else y = ar.ys + ar.f * Math.sqrt(Math.max(0, 1 - (x / ar.c2) ** 2));
      return Math.min(y, deck(s) - 0.35);
    }
    return deck(s) - th;
  };
}

/**
 * Sampler of a crop of field channel 0 sent with the task: `isWater(e, n)` in planar metres.
 * @param {{data: Uint8Array, width: number, height: number, minE: number, maxN: number, pixel: number}|null} f
 */
function fieldSampler(f) {
  if (!f || !f.data) return null;
  const lim = SHORE_ZERO + 5; // a pixel (2.75 m) into the water
  return (e, n) => {
    const px = Math.floor((e - f.minE) / f.pixel);
    const py = Math.floor((f.maxN - n) / f.pixel);
    if (px < 0 || py < 0 || px >= f.width || py >= f.height) return false;
    return f.data[py * f.width + px] > lim;
  };
}

/**
 * @param {Object} tile parsed tile (`bridges`, `water`)
 * @param {{i: number, j: number, tileSize: number, curbHeight: number, waterLevel: number, lod?: 'near'|'mid',
 *   field?: Object, infoOnly?: boolean, railsOnly?: boolean}} opts `field`: a crop of channel 0 of the shore field around the tile;
 *   `infoOnly`: only `bridges`, each with `under(s)` (height of the underside at station `s` = that of the axis
 *   minus `skew` times the distance to its left) and `prof`; `railsOnly`: without the surface of the decks, which takes
 *   most of the time (a test that walks over every bridge of the city)
 * @returns {{mesh: Object|null, bays: Float32Array, posts: Float32Array, segs: Float32Array, segGrid: Object|null,
 *   anchors: Object[], bridges: Object[], stats: Object}}
 */
export function buildBridges(tile, opts) {
  const T = opts.tileSize || 250;
  const curb = opts.curbHeight ?? 0.15;
  const waterLevel = opts.waterLevel ?? -2.6;
  const near = opts.lod !== 'mid';
  const e0 = (opts.i || 0) * T;
  const n0 = (opts.j || 0) * T;
  const S = T * 100;
  closeNotches(tile, T);
  C_GRANITE = lin(theCity().banks.stone.bridge);
  const stone = new Stone();
  const bays = [];
  const posts = [];
  const lanterns = []; // the corner pieces (x, y, z, POST): their light, cornerLight.js
  const segs = [];
  const anchors = [];
  const infos = [];
  const stats = { bridges: 0, piers: 0, bays: 0, posts: 0, triangles: 0 };
  const waters = (tile.water || []).filter((w) => w && Array.isArray(w.p) && w.p.length);
  const fromField = fieldSampler(opts.field);
  const fromTile = (e, n) => {
    const x = (e - e0) * 100;
    const y = (n - n0) * 100;
    if (x < 0 || y < 0 || x > S || y > S) return false;
    for (const w of waters) if (inPolygon(w.p, x, y)) return true;
    return false;
  };
  const isWater = fromField || fromTile;
  const inTile = (x, y) => x >= 0 && y >= 0 && x <= T && y <= T;
  // what lies round the decks, and where the railings of the banks end beside them (edges.js); made when first asked for
  let around = null;
  const near1 = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
  const surroundings = () => {
    if (around) return around;
    const { stretches, grid, polyKind, decks } = bankStretches(tile, { ...opts, i: opts.i || 0, j: opts.j || 0, tileSize: T, curbHeight: curb });
    const ends = [];
    const lines = stretches.filter((s) => s.parapet || s.rail !== RAIL.NONE);
    const railed = (x, y) => lines.some((s) => closestOnPolyline(x, y, s.pts, near1).d < 0.6);
    /** whether the railing of a bank runs along an edge whose outward normal is (ox, oy), right beside it */
    const along = (x, y, ox, oy) => lines.some((s) => {
      if (closestOnPolyline(x, y, s.pts, near1).d > 0.4) return false;
      const k = near1.seg * 2;
      const dx = s.pts[k + 2] - s.pts[k];
      const dy = s.pts[k + 3] - s.pts[k + 1];
      return dy * ox - dx * oy > 0.9 * Math.hypot(dx, dy);
    });
    for (const s of lines) {
      const n = s.pts.length;
      for (const [join, a, b, end] of [
        [s.startJoin, 0, 2, 0],
        [s.endJoin, n - 4, n - 2, n - 2],
      ]) {
        if (join !== 2) continue;
        const l = Math.hypot(s.pts[b] - s.pts[a], s.pts[b + 1] - s.pts[a + 1]) || 1;
        const dx = (s.pts[b] - s.pts[a]) / l;
        const dy = (s.pts[b + 1] - s.pts[a + 1]) / l;
        const at = (d) => [s.pts[end] - dy * d, s.pts[end + 1] + dx * d]; // land is on the left of a bank
        const [x, y] = at(BANK_INSET);
        // `block`: the bank sets a corner pedestal there; `guard`: where its collision ends
        ends.push({ ex: s.pts[end], ey: s.pts[end + 1], x, y, dx, dy, guard: at(guardInset(s)), block: !s.parapet && RAILINGS[s.rail].post !== POST.NONE });
      }
    }
    around = { ends, ground: { grid, polyKind, S, curb, railed, along, decks } };
    return around;
  };
  const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
  const pt = { x: 0, y: 0, dx: 1, dy: 0 };

  for (const piece of tile.bridges || []) {
    const b = straightDeck(piece);
    if (!b || !Array.isArray(b.p) || !b.p.length || b.p[0].length < 6 || !Array.isArray(b.ax) || b.ax.length < 4) continue;
    const L = b.L > 0 ? b.L : polylineLength(b.ax);
    if (!(L > 0)) continue;
    stats.bridges++;
    const prof = { L, rise: Number(b.rise) || 0, ramp: b.ramp > 0 ? Math.min(0.5, b.ramp) : 0.5, th: b.th > 0 ? b.th : 0.6 };
    const deck = (s) => deckProfile(prof, s, curb);
    /** Station and signed distance (left of the axis positive) of a tile-local plan point in metres. */
    const station = (x, y, out) => {
      closestOnPolyline(e0 + x, n0 + y, b.ax, hit);
      const k = hit.seg * 2;
      const dx = b.ax[k + 2] - b.ax[k];
      const dy = b.ax[k + 3] - b.ax[k + 1];
      const cross = dx * (n0 + y - hit.y) - dy * (e0 + x - hit.x);
      out.s = hit.s;
      out.d = cross >= 0 ? hit.d : -hit.d;
      return out;
    };
    const sd = { s: 0, d: 0 };

    // half-widths of the deck to the left and right of the axis, from cross-sections of the piece away from its
    // flared ends (rounded so that every tile of the bridge samples the water at the same places)
    // a draw span: widths, water and piers come from the table, the same in every tile
    const dd = drawDeck(b);
    // (and so do the few decks that a tile border cuts where no tile can measure them)
    const whole = dd || wholeDeck(b);
    const { dl, dr } = whole ? { dl: whole.side[0], dr: whole.side[1] } : crossSection(b, L, e0, n0, station, sd, S);
    const hwL = Math.min(60, Math.max(2, Math.ceil(dl / 2) * 2));
    const hwR = Math.min(60, Math.max(2, Math.ceil(dr / 2) * 2));
    const hw = Math.max(hwL, hwR);

    // water under it, its name, and the style
    const runs = whole ? [[Math.max(0, whole.wet[0]), Math.min(L, whole.wet[1])]] : b.wt ? wetRuns(b.ax, L, hwL, hwR, isWater) : [];
    // the field test asks for a pixel of water: give that pixel back at both ends
    if (fromField && !whole) for (const r of runs) (r[0] = Math.max(0, r[0] - 2)), (r[1] = Math.min(L, r[1] + 2));
    const wetLen = runs.reduce((a, r) => a + r[1] - r[0], 0);
    let waterName;
    if (runs.length) {
      let best = Infinity;
      for (const w of waters) {
        if (!w.n) continue;
        for (const r of runs) {
          pointAtPolyline(b.ax, (r[0] + r[1]) / 2, pt);
          for (const sgn of [1, -1]) {
            const o = (sgn > 0 ? hwL : hwR) + 6;
            const x = (pt.x - pt.dy * sgn * o - e0) * 100;
            const y = (pt.y + pt.dx * sgn * o - n0) * 100;
            if (inPolygon(w.p, x, y)) best = -1;
          }
        }
        if (best < 0) {
          waterName = w.n;
          break;
        }
      }
      if (!waterName) {
        // nearest named water of the tile to the middle of the wet part
        pointAtPolyline(b.ax, (runs[0][0] + runs[runs.length - 1][1]) / 2, pt);
        for (const w of waters) {
          if (!w.n) continue;
          const ring = w.p[0];
          for (let k = 0; k < ring.length; k += 2) {
            const d = Math.hypot(ring[k] / 100 + e0 - pt.x, ring[k + 1] / 100 + n0 - pt.y);
            if (d < best && d < hw + 80) {
              best = d;
              waterName = w.n;
            }
          }
        }
      }
    }
    // from afar small bridges are a few pixels: leave them out (fewer draw calls for the tiles of the mid ring)
    if (!near && L * (dl + dr) < (b.k === 'foot' ? 1500 : 600)) continue;
    let st = bridgeStyle({ n: b.n, k: b.k, L, wt: b.wt }, waterName || (dd ? cityDraw().water : undefined), wetLen, dl + dr);
    // a named scheme runs from the left (south or east) bank: mirror it when the axis starts on the right bank
    // (Trinity Bridge is mapped from the Petrograd end: without this its opening span stood at the wrong bank)
    if (st.spans && !dd && !startsOnLeftBank(b.ax)) {
      st = { ...st, spans: st.spans.slice().reverse(), piers: st.piers && st.piers.slice().reverse(), draw: st.draw >= 0 ? st.spans.length - 1 - st.draw : st.draw };
    }
    // the lifting part: between the two ends of the draw span, and the tail of roadway behind each pivot
    const leaves = dd ? drawLeaves(b.n, curb, waterLevel) : [];
    const cutLo = dd ? Math.min(dd.at[0], dd.at[1]) : Infinity;
    const cutHi = dd ? Math.max(dd.at[0], dd.at[1]) : -Infinity;
    const tails = leaves.filter((l) => l.tail > 0).map((l) => ({ leaf: l, lo: Math.min(l.s0, l.s0 - l.sd * l.tail), hi: Math.max(l.s0, l.s0 - l.sd * l.tail) }));
    const onLeaf = (s) => s > cutLo && s < cutHi;
    const tailAt = (s) => tails.find((t) => s > t.lo && s < t.hi) || null;
    // the piers that carry a pivot: granite up to the deck, in the outline of the deck above them
    const pivotPiers = dd ? dd.piers.filter((p) => leaves.some((l) => Math.abs(l.s0 - p[0]) < 0.01 || Math.abs(l.s0 - p[1]) < 0.01)) : [];
    const onPivotPier = (s) => pivotPiers.some((p) => s > p[0] && s < p[1]);
    // across the deck the leaf is `leafHw` wide about `leafOff`; where the outline of the deck is wider beside it
    // (the platform of a pier reaching past the pivot) the deck is part of the pier
    const leafOff = leaves.length ? leaves[0].off : 0;
    const leafHw = leaves.length ? leaves[0].hw : 0;
    // (by more than the play between the mapped outline and the median width the leaf has)
    const besideLeaf = (d, by = 1.2) => Math.abs(d - leafOff) > leafHw + by;
    let { spans, piers } = runs.length && !dd ? layoutSpans(st, runs) : { spans: [], piers: [] };
    if (dd) {
      ({ spans, piers } = tableSpans(dd, runs[0]));
      st = { ...st, draw: spans.findIndex((sp) => Math.abs(sp.a - cutLo) < 0.01 && Math.abs(sp.b - cutHi) < 0.01), leaves: leaves.length };
    }
    // piers measured on the map instead of a nominal scheme, and turned with the river: a pier crosses the station
    // `s` of the axis at `s + skew * d`, `d` metres to the left of it, and the vaults between them with it
    if (st.piersAt && runs.length === 1) ({ spans, piers } = tableSpans({ piers: st.piersAt }, runs[0]));
    const skew = dd ? 0 : st.skew || 0;
    const under = undersideFn(prof, st, spans, curb, waterLevel, piers);
    /**
     * Underside approached from the side of `toward` where the function jumps (the span ends); elsewhere one height for
     * both sides, or the sky shines as a row of dots through a crack of a millimetre between two strips of the deck.
     */
    const underAt = (s, toward) => {
      const up = under(s + 1e-3);
      const down = under(s - 1e-3);
      return Math.abs(up - down) < 0.02 ? (up + down) / 2 : toward > s ? up : toward < s ? down : under(s);
    };
    const inSpan = (s) => spans.some((sp) => s > sp.a && s < sp.b);
    const isStone = st.struct === STRUCT.STONE;
    const neva = st.type === BRIDGE.NEVA;
    const wallKind = neva ? KIND.NEVA : KIND.CANAL;
    const cFascia = lin(st.fascia);
    const cRib = cFascia.map((v) => Math.round(v * 0.55));
    const rnd = (b.id % 97) / 97;
    infos.push({
      id: b.id,
      n: b.n || null,
      water: waterName || null,
      type: st.type,
      struct: st.struct,
      L,
      hw: [dl, dr],
      runs,
      spans,
      piers,
      draw: st.draw,
      leaves: st.leaves,
      ax: b.ax,
    });
    // the boats (src/sim/boats/worker.js) only ask what is where under the deck: no geometry
    if (opts.infoOnly) {
      Object.assign(infos[infos.length - 1], { under, prof, k: b.k, skew });
      continue;
    }

    // ---- cut levels along the axis: the ramps, the span ends, the vault
    const levels = [];
    const step = near ? Math.max(2, Math.min(6, (L * prof.ramp) / 8)) : Math.max(4, Math.min(12, (L * prof.ramp) / 4));
    if (prof.rise > 0.01) {
      const rampLen = L * prof.ramp;
      for (let s = step; s < rampLen - 0.5; s += step) levels.push(s, L - s);
      if (prof.ramp < 0.499) levels.push(rampLen, L - rampLen);
    }
    for (const sp of spans) {
      levels.push(sp.a, sp.b);
      const n = Math.max(4, Math.min(near ? 24 : 10, Math.round((sp.b - sp.a) / (near ? 1.5 : 4))));
      for (let k = 1; k < n; k++) levels.push(sp.a + ((sp.b - sp.a) * k) / n);
    }
    for (const p of piers) levels.push(p.a, p.b);
    if (dd) levels.push(cutLo, cutHi);
    for (const t of tails) levels.push(t.lo, t.hi);
    levels.sort((p, q) => p - q);
    const lv = levels.filter((v, k) => v > 0.05 && v < L - 0.05 && (k === 0 || v - levels[k - 1] > 0.05));

    // ---- deck top and underside from one triangulation of the piece
    const { verts, tris } = opts.railsOnly ? { verts: [], tris: [] } : triangulate(b.p);
    let soup = [];
    for (let k = 0; k < tris.length; k++) {
      const x = verts[2 * tris[k]] / 100;
      const y = verts[2 * tris[k] + 1] / 100;
      station(x, y, sd);
      soup.push(x, y, sd.s, sd.d);
    }
    // (the underside of a skewed bridge is cut along its piers)
    let below = null;
    if (skew) {
      below = soup.slice();
      for (let k = 0; k < below.length; k += 4) below[k + 2] -= skew * below[k + 3];
      below = clipTrianglesByLevels(below, 4, 2, lv);
    }
    soup = clipTrianglesByLevels(soup, 4, 2, lv);
    if (!below) below = soup;
    const under3 = (o, sc) => underAt(below[o + 2], sc);
    // underside, facing down
    for (let t = 0; t < below.length; t += 12) {
      const sc = (below[t + 2] + below[t + 6] + below[t + 10]) / 3;
      // the leaf has its own steel; under a tail is the open pit
      if (dd && (onLeaf(sc) || onPivotPier(sc))) continue;
      const a = [below[t], under3(t, sc), -below[t + 1]];
      const c = [below[t + 4], under3(t + 4, sc), -below[t + 5]];
      const d = [below[t + 8], under3(t + 8, sc), -below[t + 9]];
      const kind = inSpan(sc) ? (isStone ? wallKind : KIND.STEEL) : isStone ? KIND.PLAIN : KIND.STEEL;
      const col = isStone ? C_GRANITE : cFascia;
      // steel from below: its girders are drawn by the shader, from the station and the offset from the axis
      if (kind === KIND.STEEL) triangle(stone, a, d, c, 0, -1, 0, col, sc, kind, rnd, [below[t + 3], below[t + 11], below[t + 7]], [below[t + 2], below[t + 10], below[t + 6]]);
      else triangle(stone, a, d, c, 0, -1, 0, col, sc, kind, rnd);
    }
    // top: zones across the deck
    const footway = near && st.footway > 0 && b.k === 'road' && Math.min(dl, dr) - st.footway > 2 ? st.footway : 0;
    // kerb lines: d = +kl (left) and d = -kr (right); the kerb stone lies between them and the footway
    const kl = dl - footway - KERB_W;
    const kr = dr - footway - KERB_W;
    // where the carriageways leave the straight strip (ramps, merging roads) the kerb follows them; there, and where
    // the axis bends, the triangles of the top are cut small first, each point with its own offset from the axis
    const road = footway ? roadwayOf(tile.ways, b, (x, y) => (station(x, y, sd), { s: sd.s, d: sd.d, out: sd.d >= 0 ? sd.d - kl : -sd.d - kr })) : null;
    let top = soup;
    if (footway) {
      const box = (road && road.box) || [Infinity, Infinity, -Infinity, -Infinity];
      for (let t = 0; t < soup.length; t += 12) {
        const x = (soup[t] + soup[t + 4] + soup[t + 8]) / 3;
        const y = (soup[t + 1] + soup[t + 5] + soup[t + 9]) / 3;
        if (Math.abs(station(x, y, sd).d - (soup[t + 3] + soup[t + 7] + soup[t + 11]) / 3) < 0.3) continue;
        for (let k = t; k < t + 12; k += 4) {
          box[0] = Math.min(box[0], soup[k]);
          box[1] = Math.min(box[1], soup[k + 1]);
          box[2] = Math.max(box[2], soup[k]);
          box[3] = Math.max(box[3], soup[k + 1]);
        }
      }
      if (box[2] > box[0]) {
        const grid = (a, c) => Array.from({ length: Math.max(1, Math.ceil((c - a) / ROADWAY_STEP)) }, (_, k) => a + k * ROADWAY_STEP);
        top = clipTrianglesByLevels(top, 4, 0, grid(box[0], box[2]));
        top = clipTrianglesByLevels(top, 4, 1, grid(box[1], box[3]));
        for (let k = 0; k < top.length; k += 4) top[k + 3] = station(top[k], top[k + 1], sd).d;
      }
    }
    {
      const across = footway ? [-kr - KERB_W, -kr, kl, kl + KERB_W] : [];
      // beside a tail a strip of fixed deck stays on each wall of the pit
      for (const t of tails) across.push(t.leaf.off - (t.leaf.hw - PIT_WALL), t.leaf.off + (t.leaf.hw - PIT_WALL));
      if (dd) across.push(leafOff - leafHw, leafOff + leafHw);
      across.sort((p, q) => p - q);
      const lvD = across.filter((v, k) => k === 0 || v - across[k - 1] > 0.01);
      if (lvD.length) top = clipTrianglesByLevels(top, 4, 3, lvD);
    }
    // `q`: how far outside the roadway a point lies; cut along both edges of the kerb, q = 0 and q = KERB_W
    let q = null;
    if (road) {
      const soup5 = [];
      for (let k = 0; k < top.length; k += 4) {
        const d = top[k + 3];
        station(top[k], top[k + 1], sd);
        const strip = d >= 0 ? d - kl : -d - kr;
        // a draw leaf has straight kerbs: the ones that follow the lanes come back to them at its joints
        const free = dd ? Math.min(1, Math.max(0, cutLo - top[k + 2], top[k + 2] - cutHi) / EASE) : 1;
        soup5.push(top[k], top[k + 1], top[k + 2], d, strip + (Math.min(strip, road.outside(top[k], top[k + 1], sd.s, d)) - strip) * free);
      }
      const cut = clipTrianglesByLevels(soup5, 5, 4, [0, KERB_W]);
      top = [];
      q = [];
      for (let k = 0; k < cut.length; k += 5) {
        top.push(cut[k], cut[k + 1], cut[k + 2], cut[k + 3]);
        q.push(cut[k + 4]);
      }
    }
    const allFoot = b.k === 'foot' || st.type === BRIDGE.CHAIN;
    const zoneOf = (d) => {
      if (!footway) return allFoot ? 1 : 0;
      const a = d >= 0 ? d - kl : -d - kr;
      if (a < 0) return 0;
      if (a < KERB_W) return 2;
      return 1;
    };
    const kerbLevel = (d) => Math.abs(d - kl) < 1e-3 || Math.abs(d - kl - KERB_W) < 1e-3 || Math.abs(d + kr) < 1e-3 || Math.abs(d + kr + KERB_W) < 1e-3;
    for (let t = 0; t < top.length; t += 12) {
      const sc = (top[t + 2] + top[t + 6] + top[t + 10]) / 3;
      const dc = (top[t + 3] + top[t + 7] + top[t + 11]) / 3;
      if (dd) {
        if (onLeaf(sc)) {
          if (!besideLeaf(dc, 0.02) || !(besideLeaf(top[t + 3]) || besideLeaf(top[t + 7]) || besideLeaf(top[t + 11]))) continue;
          // a piece of pier platform beside the leaf: granite down to the bed along the edge of the leaf
          for (let k = 0; k < 3; k++) {
            const o1 = t + k * 4;
            const o2 = t + ((k + 1) % 3) * 4;
            if (Math.abs(top[o1 + 3] - top[o2 + 3]) > 1e-4 || Math.abs(Math.abs(top[o1 + 3] - leafOff) - leafHw) > 1e-3) continue;
            const bed = waterLevel - BED_DEPTH;
            const A = [top[o1], 0, -top[o1 + 1]];
            const B = [top[o2], 0, -top[o2 + 1]];
            const mid = [(A[0] + B[0]) / 2, (A[2] + B[2]) / 2];
            const cen = [(top[t] + top[t + 4] + top[t + 8]) / 3, -(top[t + 1] + top[t + 5] + top[t + 9]) / 3];
            stone.quad([A[0], bed, A[2]], [B[0], bed, B[2]], [B[0], deck(top[o2 + 2]), B[2]], [A[0], deck(top[o1 + 2]), A[2]], mid[0] - cen[0], 0, mid[1] - cen[1], C_GRANITE, top[o1 + 2], top[o2 + 2], wallKind, rnd);
          }
        }
        const tl = tailAt(sc);
        if (tl && Math.abs(dc - tl.leaf.off) < tl.leaf.hw - PIT_WALL) continue;
      }
      const zone = q ? ((v) => (v < 0 ? 0 : v < KERB_W ? 2 : 1))((q[t / 4] + q[t / 4 + 1] + q[t / 4 + 2]) / 3) : zoneOf(dc);
      const lift = zone === 2 ? KERB_H : 0;
      const P = [];
      for (let k = 0; k < 3; k++) {
        const o = t + k * 4;
        P.push([top[o], deck(top[o + 2]) + lift, -top[o + 1]]);
      }
      let kind;
      let col;
      if (zone === 0) {
        kind = KIND.DECK;
        col = C_ASPHALT;
      } else if (zone === 2) {
        kind = KIND.PLAIN;
        col = C_KERB;
      } else if (st.planks) {
        kind = KIND.PLANK;
        col = C_PLANKS;
      } else {
        kind = KIND.FOOT;
        col = C_SLABS;
      }
      triangle(stone, P[0], P[1], P[2], 0, 1, 0, col, sc, kind, dc, [top[t + 3], top[t + 7], top[t + 11]], [top[t + 2], top[t + 6], top[t + 10]]);
      // the faces of the raised kerb, on the edges of the kerb zone
      if (zone === 2) {
        for (let k = 0; k < 3; k++) {
          const o1 = t + k * 4;
          const o2 = t + ((k + 1) % 3) * 4;
          const d1 = top[o1 + 3];
          const d2 = top[o2 + 3];
          const q1 = q && q[o1 / 4];
          if (q ? Math.abs(q1 - q[o2 / 4]) > 1e-4 || Math.min(Math.abs(q1), Math.abs(q1 - KERB_W)) > 1e-3 : Math.abs(d1 - d2) > 1e-4 || !kerbLevel(d1)) continue;
          const y1 = deck(top[o1 + 2]);
          const y2 = deck(top[o2 + 2]);
          // facing away from the middle of the kerb strip
          const out = Math.sign(d1 - dc);
          station(top[o1], top[o1 + 1], sd);
          pointAtPolyline(b.ax, sd.s, pt);
          const hx = q ? (top[o1] + top[o2]) / 2 - (top[t] + top[t + 4] + top[t + 8]) / 3 : -pt.dy * out;
          const hy = q ? (top[o1 + 1] + top[o2 + 1]) / 2 - (top[t + 1] + top[t + 5] + top[t + 9]) / 3 : pt.dx * out;
          stone.quad(
            [top[o1], y1, -top[o1 + 1]],
            [top[o2], y2, -top[o2 + 1]],
            [top[o2], y2 + KERB_H, -top[o2 + 1]],
            [top[o1], y1 + KERB_H, -top[o1 + 1]],
            hx,
            0,
            -hy,
            C_KERB,
            top[o1 + 2],
            top[o2 + 2],
            KIND.PLAIN,
            rnd,
          );
        }
      }
    }

    // ---- sides along the real edges of the deck, cornice
    const def = RAILINGS[st.rail];
    // the stretch of the axis with lamps and sculptures: over the water and a little beyond, or where the deck is high
    let r0 = Infinity;
    let r1 = -Infinity;
    if (runs.length) {
      r0 = Math.max(0.5, runs[0][0] - RAIL_EXT);
      r1 = Math.min(L - 0.5, runs[runs.length - 1][1] + RAIL_EXT);
    } else {
      for (let s = 0; s <= L; s += 0.5) {
        if (deck(s) - curb > 0.6) {
          r0 = Math.min(r0, s);
          r1 = Math.max(r1, s);
        }
      }
    }
    const lampAt = [];
    if (st.lamp && dd) lampAt.push(...lampStations(dd, st.lampPitch).filter((s) => !(s > cutLo - 0.6 && s < cutHi + 0.6)));
    else if (st.lamp && r1 > r0) for (let s = r0 + st.lampPitch / 2; s < r1 - 2; s += st.lampPitch) lampAt.push(s);
    const railRuns = [];
    const inset = def ? (def.post !== POST.BRG && def.post !== POST.NONE ? def.postW / 2 + 0.03 : 0.12) : 0.25;

    const { ground: about } = surroundings();
    const self = about.decks.find((d) => d.b === piece);
    /** how far below the deck lies what goes on from a point of its edge */
    const belowEdge = (x, y, h, ox, oy) => h - floorAt(about, x + ox * 0.5, y + oy * 0.5, h + CLIMB, self);

    for (const ring of b.p) {
      const n = ring.length;
      /** the ramps from this outline down to the street: top and foot of both ends, station, offset */
      const ramps = [];
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax0 = ring[j];
        const ay0 = ring[j + 1];
        const bx0 = ring[i];
        const by0 = ring[i + 1];
        if (onBorder(ax0, ay0, bx0, by0, S)) continue;
        const Ax = ax0 / 100;
        const Ay = ay0 / 100;
        const Bx = bx0 / 100;
        const By = by0 / 100;
        const len = Math.hypot(Bx - Ax, By - Ay);
        if (len < 0.2) continue;
        const ux = (Bx - Ax) / len;
        const uy = (By - Ay) / len;
        const ox = uy; // outward: right-hand side
        const oy = -ux;
        const sA = station(Ax, Ay, sd).s;
        const kA = sA - skew * sd.d;
        const dA = sd.d;
        const sB = station(Bx, By, sd).s;
        const kB = sB - skew * sd.d;
        const dB = sd.d;
        // points along the edge where it crosses the cut levels
        const cuts = [0];
        if (Math.abs(sB - sA) > 1e-3) {
          const lo = Math.min(sA, sB);
          const hi = Math.max(sA, sB);
          for (const v of lv) if (v > lo && v < hi) cuts.push((v - sA) / (sB - sA));
        }
        // (and, where the piers are skewed, their own levels)
        if (skew && Math.abs(kB - kA) > 1e-3) {
          for (const v of lv) if (v > Math.min(kA, kB) && v < Math.max(kA, kB)) cuts.push((v - kA) / (kB - kA));
        }
        // (across the end of the deck: where the kerbs come down, and often enough to tell the street from the water)
        if (Math.abs(sB - sA) < 0.5 * len) {
          for (const v of [kl, kl + KERB_W, -kr, -kr - KERB_W]) if (footway && v > Math.min(dA, dB) && v < Math.max(dA, dB)) cuts.push((v - dA) / (dB - dA));
          for (let q = 1.5; q < len; q += 1.5) cuts.push(q / len);
        }
        cuts.push(1);
        cuts.sort((p, q) => p - q);
        const sOf = (t) => sA + (sB - sA) * t;
        for (let k = 0; k + 1 < cuts.length; k++) {
          const t0 = cuts[k];
          const t1 = cuts[k + 1];
          if (t1 - t0 < 1e-5) continue;
          const s0 = sOf(t0);
          const s1 = sOf(t1);
          const sm = (s0 + s1) / 2;
          const p0x = Ax + (Bx - Ax) * t0;
          const p0y = Ay + (By - Ay) * t0;
          const p1x = Ax + (Bx - Ax) * t1;
          const p1y = Ay + (By - Ay) * t1;
          // along the leaf its own side girders stand; a pier platform reaching past the pivot is pier
          const platform = dd && onLeaf(sm) && besideLeaf(station((p0x + p1x) / 2, (p0y + p1y) / 2, sd).d);
          if (dd && onLeaf(sm) && !platform) continue;
          const y0 = deck(s0);
          const y1 = deck(s1);
          const k0 = skew ? kA + (kB - kA) * t0 : s0;
          const k1 = skew ? kA + (kB - kA) * t1 : s1;
          const u0 = underAt(k0, (k0 + k1) / 2);
          const u1 = underAt(k1, (k0 + k1) / 2);
          const span = inSpan((k0 + k1) / 2);
          const band = span ? (isStone ? 0.55 : 0.45) : 0;
          const corn = near ? 0.3 : 0;
          const P0 = [p0x, 0, -p0y];
          const P1 = [p1x, 0, -p1y];
          const at = (P, y) => [P[0], y, P[2]];
          const hx = ox;
          const hz = -oy;
          if (platform || (dd && onPivotPier(sm))) {
            // the face of a pivot pier: granite from the bed to a plain band under the deck edge
            const bed = waterLevel - BED_DEPTH;
            const ua = Math.hypot(p0x - Ax, p0y - Ay);
            const ub = Math.hypot(p1x - Ax, p1y - Ay);
            stone.quad(at(P0, bed), at(P1, bed), at(P1, y1 - 0.45), at(P0, y0 - 0.45), hx, 0, hz, C_GRANITE, s0 + ua, s0 + ub, wallKind, rnd);
            const q = near ? 0.1 : 0;
            const Q0 = [p0x + ox * q, 0, -(p0y + oy * q)];
            const Q1 = [p1x + ox * q, 0, -(p1y + oy * q)];
            stone.quad(at(Q0, y0 - 0.45), at(Q1, y1 - 0.45), at(Q1, y1), at(Q0, y0), hx, 0, hz, C_GRANITE, s0, s1, KIND.PLAIN, rnd);
            if (q) {
              stone.quad(at(P0, y0 - 0.45), at(P1, y1 - 0.45), at(Q1, y1 - 0.45), at(Q0, y0 - 0.45), 0, -1, 0, C_GRANITE, s0, s1, KIND.PLAIN, rnd);
              stone.quad(at(P0, y0), at(P1, y1), at(Q1, y1), at(Q0, y0), 0, 1, 0, C_GRANITE, s0, s1, KIND.PLAIN, rnd);
            }
            continue;
          }
          // where a street goes on from the deck there is no side to see: the asphalt runs down to the roadway, a pavement
          // ends with its kerb, and level with the deck there is nothing at all
          const [g0, gm, g1] = [0.05, 0.5, 0.95].map((t) => belowEdge(p0x + (p1x - p0x) * t, p0y + (p1y - p0y) * t, y0 + (y1 - y0) * t, ox, oy));
          if (Math.max(g0, gm, g1) < DROP && Math.min(g0, gm, g1) > -CLIMB) {
            if (gm < 0.03) continue;
            const dm = dA + ((dB - dA) * (t0 + t1)) / 2;
            const street = zoneOf(dm) === 0 || !!(road && road.outside((p0x + p1x) / 2, (p0y + p1y) / 2, sm, dm) < 0);
            const col = street ? C_ASPHALT : C_KERB;
            const foot = Math.max(g0, gm, g1) + 0.1;
            stone.quad(at(P0, y0 - foot), at(P1, y1 - foot), at(P1, y1), at(P0, y0), hx, 0, hz, col, s0, s1, KIND.PLAIN, rnd);
            if (!street) continue;
            const w = Math.max(0.6, Math.min(1.5, 3 * gm));
            const R0 = [p0x + ox * w, y0 - Math.max(0, g0) - 0.005, -(p0y + oy * w)];
            const R1 = [p1x + ox * w, y1 - Math.max(0, g1) - 0.005, -(p1y + oy * w)];
            const [d0, d1] = [dA + (dB - dA) * t0, dA + (dB - dA) * t1];
            const [e0s, e1s] = [station(p0x + ox * w, p0y + oy * w, sd).s, station(p1x + ox * w, p1y + oy * w, sd).s];
            triangle(stone, at(P0, y0), at(P1, y1), R1, 0, 1, 0, col, sm, KIND.DECK, dm, [d0, d1, d1], [s0, s1, e1s]);
            triangle(stone, at(P0, y0), R1, R0, 0, 1, 0, col, sm, KIND.DECK, dm, [d0, d1, d0], [s0, e1s, e0s]);
            ramps.push({ T0: at(P0, y0), T1: at(P1, y1), R0, R1, s: sm, d: dm });
            continue;
          }
          const faceKind = isStone ? (span || runs.length ? wallKind : KIND.CANAL) : KIND.STEEL;
          // a truss with an open lattice: the web is the dark between the bars (from afar: their mean tone)
          const open = st.lattice && !isStone && span;
          const faceCol = isStone ? C_GRANITE : open ? cFascia.map((v) => Math.round(v * (near ? 0.2 : 0.5))) : cFascia;
          if (band > 0 && Math.min(y0 - u0, y1 - u1) > band + corn + 0.1) {
            stone.quad(at(P0, u0), at(P1, u1), at(P1, u1 + band), at(P0, u0 + band), hx, 0, hz, isStone ? C_GRANITE : open ? cFascia : cRib, s0, s1, isStone ? KIND.PLAIN : KIND.STEEL, rnd);
            stone.quad(at(P0, u0 + band), at(P1, u1 + band), at(P1, y1 - corn), at(P0, y0 - corn), hx, 0, hz, faceCol, s0, s1, faceKind, rnd);
          } else if (Math.min(y0 - u0, y1 - u1) > corn + 0.02) {
            stone.quad(at(P0, u0), at(P1, u1), at(P1, y1 - corn), at(P0, y0 - corn), hx, 0, hz, faceCol, s0, s1, faceKind, rnd);
          }
          if (corn) {
            // cornice: a band 0.3 high standing 0.12 out of the face
            const q = 0.12;
            const Q0 = [p0x + ox * q, 0, -(p0y + oy * q)];
            const Q1 = [p1x + ox * q, 0, -(p1y + oy * q)];
            const cc = isStone ? C_GRANITE : cFascia;
            const ck = isStone ? KIND.PLAIN : KIND.STEEL;
            stone.quad(at(Q0, y0 - corn), at(Q1, y1 - corn), at(Q1, y1), at(Q0, y0), hx, 0, hz, cc, s0, s1, ck, rnd);
            stone.quad(at(P0, y0 - corn), at(P1, y1 - corn), at(Q1, y1 - corn), at(Q0, y0 - corn), 0, -1, 0, cc, s0, s1, ck, rnd);
            stone.quad(at(P0, y0), at(P1, y1), at(Q1, y1), at(Q0, y0), 0, 1, 0, cc, s0, s1, ck, rnd);
          }
        }

        const tdir = Math.abs(sB - sA) / len;
        if (st.lattice && near && !isStone && tdir > 0.8) {
          // the bars of the open truss web, bay by bay along each fixed span
          const eLo = Math.min(sA, sB);
          const eHi = Math.max(sA, sB);
          const P = (sv) => {
            const t = (sv - sA) / (sB - sA);
            return [Ax + (Bx - Ax) * t + ox * 0.05, -(Ay + (By - Ay) * t + oy * 0.05)];
          };
          for (const sp of spans) {
            if (sp.b < eLo || sp.a > eHi || (dd && onLeaf((sp.a + sp.b) / 2))) continue;
            const nb = Math.max(2, Math.round((sp.b - sp.a) / 2.7));
            const sm = (sp.a + sp.b) / 2;
            for (let k = 0; k < nb; k++) {
              const a0 = Math.max(eLo, sp.a + ((sp.b - sp.a) * k) / nb);
              const a1 = Math.min(eHi, sp.a + ((sp.b - sp.a) * (k + 1)) / nb);
              if (a1 - a0 < 1.2) continue;
              latticeBars(stone, P(a0), P(a1), underAt(a0, sm) + 0.45, underAt(a1, sm) + 0.45, deck(a0) - 0.3, deck(a1) - 0.3, ox, -oy, cFascia, a0, a1, rnd);
            }
          }
        }
        // the long sides of the deck carry the lamp columns, and the sculptures stand at their ends
        if (!(tdir > 0.8) || !(r1 > r0)) continue;
        const lo0 = Math.max(Math.min(sA, sB), r0);
        const hi0 = Math.min(Math.max(sA, sB), r1);
        // (the leaf of a draw span brings its own)
        const cut = dd && lo0 < cutHi && hi0 > cutLo && !besideLeaf(station((Ax + Bx) / 2, (Ay + By) / 2, sd).d);
        for (const [lo, hi] of cut ? [[lo0, Math.min(hi0, cutLo)], [Math.max(lo0, cutHi), hi0]] : [[lo0, hi0]]) {
          if (hi - lo < 0.3) continue;
          let ta = (lo - sA) / (sB - sA);
          let tb = (hi - sA) / (sB - sA);
          if (ta > tb) [ta, tb] = [tb, ta];
          const Rx0 = Ax + (Bx - Ax) * ta - ox * inset;
          const Ry0 = Ay + (By - Ay) * ta - oy * inset;
          const Rx1 = Ax + (Bx - Ax) * tb - ox * inset;
          const Ry1 = Ay + (By - Ay) * tb - oy * inset;
          const rs0 = sOf(ta);
          const rs1 = sOf(tb);
          const side = station((Rx0 + Rx1) / 2, (Ry0 + Ry1) / 2, sd).d > 0 ? 1 : -1;
          railRuns.push({ side, rs0, rs1, Rx0, Ry0, Rx1, Ry1, dxu: ux, dyu: uy, ox, oy, dirX: ux, dirY: uy });
          // lamp columns standing just inside the iron
          for (const sl of near ? lampAt : []) {
            if (sl < Math.min(rs0, rs1) || sl > Math.max(rs0, rs1)) continue;
            const f = (sl - rs0) / (rs1 - rs0);
            const lx = Rx0 + (Rx1 - Rx0) * f - ox * 0.45;
            const ly = Ry0 + (Ry1 - Ry0) * f - oy * 0.45;
            posts.push(lx, deck(sl), -ly, ux, -uy, st.lamp, 0xffffff, 1);
          }
        }
      }
      // round an outer corner two ramps are joined by a fan, and where the next piece is none the ramp ends in a cheek
      for (let k = 0; k < ramps.length; k++) {
        const a = ramps[k];
        const c = ramps[(k + 1) % ramps.length];
        const meet = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.25;
        const joined = ramps.length > 1 && meet(a.T1, c.T0);
        const before = ramps.length > 1 && meet(a.T0, ramps[(k + ramps.length - 1) % ramps.length].T1);
        const flat = (t, f) => [t[0], Math.min(t[1], f[1]) - 0.05, t[2]];
        const [lx, lz] = [a.T1[0] - a.T0[0], a.T1[2] - a.T0[2]];
        // (at an inner corner they run into each other)
        const outer = joined && lz * (c.T1[0] - c.T0[0]) - lx * (c.T1[2] - c.T0[2]) > 0;
        if (outer && Math.hypot(a.R1[0] - c.R0[0], a.R1[2] - c.R0[2]) > 0.02) triangle(stone, a.T1, a.R1, c.R0, 0, 1, 0, C_ASPHALT, a.s, KIND.DECK, a.d, [a.d, a.d, a.d], [a.s, a.s, a.s]);
        if (!joined) triangle(stone, a.T1, a.R1, flat(a.T1, a.R1), lx, 0, lz, C_ASPHALT, a.s, KIND.PLAIN, a.d, [a.d, a.d, a.d], [a.s, a.s, a.s]);
        if (!before) triangle(stone, a.T0, a.R0, flat(a.T0, a.R0), -lx, 0, -lz, C_ASPHALT, a.s, KIND.PLAIN, a.d, [a.d, a.d, a.d], [a.s, a.s, a.s]);
      }
    }

    // ---- railings: along every edge of the deck beside which there is a drop, wings and slanting ends included, up to
    // the bank, where they meet the railing of the embankment
    const seated = !!PEDESTALS[st.corner];
    const own = ownCorners(b.n);
    /** where the railing of each side meets the bank */
    const corners = [];
    {
      const { ends, ground } = surroundings();
      const topAt = (x, y) => deck(station(x, y, sd).s);
      const inRun = (x, y) => {
        const s = station(x, y, sd).s;
        return s >= r0 && s <= r1;
      };
      const rule = {
        mouths: true,
        long: (ax, ay, bx, by) => {
          const s0 = station(ax, ay, sd).s;
          return Math.abs(station(bx, by, sd).s - s0) > 0.8 * Math.hypot(bx - ax, by - ay);
        },
      };
      // the railing stops at the leaf of a draw span and goes on beyond it
      if (dd) rule.skip = (x, y) => (station(x, y, sd), onLeaf(sd.s) && !besideLeaf(sd.d));
      // a landmark model builds the wings
      if (own) rule.skip = (x, y, long) => !long || !inRun(x, y);
      // the iron runs on over the bank to the sculptures
      if (seated) rule.extra = (x, y, long) => long && inRun(x, y);
      for (const chain of guardedEdges(ground.decks.find((d) => d.b === piece), ground, topAt, rule)) {
        if (chain.nub) continue; // (the ground stops a walker there: terrain.js)
        const edge = simplifyLine(chain.pts, 0.03).pts;
        if (lineLength(edge) < 0.3) continue;
        // at the bank the railing goes on to the line of the railing there
        const meets = [null, null];
        const n = edge.length;
        for (const q of chain.closed ? [] : [0, 1]) {
          const at = q ? n - 2 : 0;
          const from = q ? n - 4 : 2;
          const l = Math.hypot(edge[at] - edge[from], edge[at + 1] - edge[from + 1]) || 1;
          const ux = (edge[at] - edge[from]) / l;
          const uy = (edge[at + 1] - edge[from + 1]) / l;
          if (!chain.joins[q]) continue;
          let c = null;
          let best = 1.5;
          for (const e of ends) {
            const d = Math.hypot(e.ex - edge[at], e.ey - edge[at + 1]);
            if (d < best) (best = d), (c = e);
          }
          let ext = c ? Math.max(0, Math.min(0.7, (c.x - edge[at]) * ux + (c.y - edge[at + 1]) * uy)) : 0;
          if (c && best > 0.55) {
            // (over another deck that one's own railing goes on to the bank)
            const w = q ? inset : -inset;
            const mx = (c.x + edge[at] + ux * ext - uy * w) / 2;
            const my = (c.y + edge[at + 1] + uy * ext + ux * w) / 2;
            if (ground.decks.some((d) => d.b !== piece && onDeck(d, mx, my) && Math.abs(d.top(mx, my) - topAt(edge[at], edge[at + 1])) < DROP)) (c = null), (ext = 0);
          }
          // (and a corner takes one end of a railing, the nearer one)
          if (c && meets[0] && meets[0].c === c) {
            if (meets[0].off < best) (c = null), (ext = 0);
            else meets[0].c = null;
          }
          meets[q] = { c, off: best, ux, uy, x: edge[at], y: edge[at + 1] };
          edge[at] += ux * ext;
          edge[at + 1] += uy * ext;
        }
        const line = offsetLine(edge, -inset, chain.closed);
        // the corner itself: iron to the pedestal of the bank where the two lines end apart (a deck at a slant)
        const shut = [];
        for (const q of [0, 1]) {
          const m = meets[q];
          if (!m || !m.c) continue;
          const at = q ? line.length - 2 : 0;
          let ex = line[at];
          let ey = line[at + 1];
          if (Math.hypot(m.c.x - ex, m.c.y - ey) > 0.55) {
            ex = m.c.x;
            ey = m.c.y;
            if (q) line.push(ex, ey);
            else line.unshift(ex, ey);
          }
          // and nobody squeezes through between the two
          const [gx, gy] = m.c.guard;
          if (Math.hypot(gx - ex, gy - ey) > 0.03) shut.push(q ? [ex, ey, gx, gy] : [gx, gy, ex, ey]);
        }
        const y = (x, yy) => deck(station(x, yy, sd).s);
        if (near) {
          // collision along the railing line, from the deck side, following the camber
          guardSegs(segs, line, y, 0.5, 1.1);
          for (const g of shut) guardSegs(segs, g, y, 0.5, 1.1);
        }
        for (const q of [0, 1]) {
          const m = meets[q];
          if (!m) continue;
          const at = q ? line.length - 2 : 0;
          // (no obelisk for a puddle between two decks)
          if (lineLength(edge) < 3) continue;
          station(m.x, m.y, sd);
          corners.push({ s: sd.s, side: sd.d >= 0 ? 1 : -1, y: deck(sd.s), c: m.c, ux: m.ux, uy: m.uy, x: line[at], y0: line[at + 1] });
        }
        if (!def) {
          if (near) solidParapet(stone, edge, chain.closed, y, rnd);
          continue;
        }
        if (!near) {
          // from afar: a dark band where the iron stands (the painted parapet of the Anichkov Bridge keeps its colour)
          const band = st.rail === RAIL.ANI ? lin(st.railColor) : C_RAILBAND;
          const fine = subdivide(line, 12);
          const foot = heights(fine, y, 0);
          stone.strip(fine, foot, fine, foot.map((v) => v + def.ironH), 1, band, KIND.IRON, rnd);
          continue;
        }
        const railCol = st.railColor;
        const postCol = IRON_POSTS.has(def.post) ? railCol : 0xffffff;
        const h = def.postW / 2;
        const parts = splitAtCorners(line, (12 * Math.PI) / 180);
        // no post of the iron where the corner pedestal of the bank or of the bridge stands
        const block = [0, 1].map((q) => !!(meets[q] && meets[q].c && (meets[q].c.block || st.corner)));
        for (let pi = 0; pi < parts.length; pi++) {
          const [a, z] = parts[pi];
          let len = 0;
          for (let k = a; k < z; k++) len += Math.hypot(line[2 * k + 2] - line[2 * k], line[2 * k + 3] - line[2 * k + 1]);
          if (len < 0.2) continue;
          const count = bayCount(len, def.pitch);
          const div = divideLine(line, a, z, count);
          for (let k = 0; k < count; k++) {
            const xa = div[2 * k];
            const ya = div[2 * k + 1];
            const xb = div[2 * k + 2];
            const yb = div[2 * k + 3];
            const l = Math.hypot(xb - xa, yb - ya) || 1;
            const dxu = (xb - xa) / l;
            const dyu = (yb - ya) / l;
            const ha = y(xa, ya);
            const hb = y(xb, yb);
            // (+z of a post: out of the deck)
            if (def.post && !(pi === 0 && k === 0 && block[0])) posts.push(xa, ha, -ya, dxu, -dyu, def.post, postCol, 1);
            if (l > 2 * h + 0.05) bays.push(xa + dxu * h, ha + def.lift, -(ya + dyu * h), xb - dxu * h, hb + def.lift, -(yb - dyu * h), st.rail, railCol);
            if (def.post && !chain.closed && pi === parts.length - 1 && k === count - 1 && !block[1]) posts.push(xb, hb, -yb, dxu, -dyu, def.post, postCol, 1);
          }
        }
      }
      // ---- the corner pieces of the bridge, where the railing of each side meets the bank
      const mid = (r0 + r1) / 2;
      for (const side of near && st.corner && !seated && !own && runs.length ? [1, -1] : []) {
        const mine = corners.filter((c) => c.side === side);
        const low = mine.filter((c) => c.s < mid).sort((p, q) => p.s - q.s)[0];
        const high = mine.filter((c) => c.s >= mid).sort((p, q) => q.s - p.s)[0];
        for (const c of [low, high]) {
          if (!c) continue;
          // over the pedestal of the bank, and square to the bank: two stones, one corner
          let dx = c.ux;
          let dy = c.uy;
          if (c.c) {
            const along = c.ux * c.c.dx + c.uy * c.c.dy;
            const over = c.uy * c.c.dx - c.ux * c.c.dy;
            if (Math.abs(along) > Math.abs(over)) (dx = c.c.dx), (dy = c.c.dy);
            else (dx = -c.c.dy), (dy = c.c.dx);
          }
          posts.push(c.c ? c.c.x : c.x, c.y + 0.012, -(c.c ? c.c.y : c.y0), dx, -dy, st.corner, 0xffffff, 1);
          lanterns.push(c.c ? c.c.x : c.x, c.y, -(c.c ? c.c.y : c.y0), st.corner);
        }
      }
    }

    // ---- the pedestals of the sculptures, at the ends of the long sides (not at the tile border)
    for (const side of seated || own ? [1, -1] : []) {
      const mine = railRuns.filter((r) => r.side === side);
      if (!mine.length) continue;
      let lo = null;
      let hi = null;
      for (const r of mine) {
        if (!lo || Math.min(r.rs0, r.rs1) < Math.min(lo.rs0, lo.rs1)) lo = r;
        if (!hi || Math.max(r.rs0, r.rs1) > Math.max(hi.rs0, hi.rs1)) hi = r;
      }
      const ends = [];
      for (const [r, wantLow] of [
        [lo, true],
        [hi, false],
      ]) {
        const firstIsLow = r.rs0 <= r.rs1;
        const atStart = firstIsLow === wantLow;
        ends.push(atStart ? [r, r.Rx0, r.Ry0, r.rs0, -1] : [r, r.Rx1, r.Ry1, r.rs1, 1]);
      }
      for (let [r, X, Y, sEnd, sgn] of ends) {
        // (a side that widens into a wing on its way to the bank ends at the bank, not where it starts to widen)
        const c = corners.find((c) => c.side === side && (c.x - X) * r.dxu * sgn + (c.y0 - Y) * r.dyu * sgn > 1);
        if (c && seated) {
          const [ux, uy] = [c.ux * sgn, c.uy * sgn];
          r = { dxu: ux, dyu: uy, ox: uy, oy: -ux, dirX: ux, dirY: uy };
          [X, Y, sEnd] = [c.x, c.y0, c.s];
        }
        if (X < 0.6 || Y < 0.6 || X > T - 0.6 || Y > T - 0.6) continue;
        const { dxu, dyu, ox, oy, dirX, dirY } = r;
          const ped = PEDESTALS[st.corner];
          let cx = X;
          let cy = Y;
          const hgt = deck(sEnd);
          if (ped) {
            // the pedestal stands beyond the end of the iron, along the edge, inside the line of the railing
            cx = X + dxu * sgn * (ped.along / 2) - ox * (ped.across / 2 - 0.3);
            cy = Y + dyu * sgn * (ped.along / 2) - oy * (ped.across / 2 - 0.3);
            const a = ped.along / 2;
            const c = ped.across / 2;
            // collision: the box, counter-clockwise in plan so it blocks from outside
            const corners = [
              [cx - dxu * a + ox * c, cy - dyu * a + oy * c],
              [cx + dxu * a + ox * c, cy + dyu * a + oy * c],
              [cx + dxu * a - ox * c, cy + dyu * a - oy * c],
              [cx - dxu * a - ox * c, cy - dyu * a - oy * c],
            ];
            const ccw = (corners[1][0] - corners[0][0]) * (corners[2][1] - corners[0][1]) - (corners[1][1] - corners[0][1]) * (corners[2][0] - corners[0][0]) > 0;
            if (!ccw) corners.reverse();
            for (let q = 0; near && q < 4; q++) {
              const p = corners[q];
              const r = corners[(q + 1) % 4];
              segs.push(p[0], -p[1], r[0], -r[1], hgt - 0.5, hgt + ped.top);
            }
            if (st.cornerAnchor) {
              anchors.push({
                bridge: b.id,
                name: b.n || null,
                kind: st.cornerAnchor,
                x: cx,
                y: hgt + ped.top,
                z: -cy,
                // the direction along the axis away from the middle of the bridge
                yaw: Math.atan2(dxu * sgn, dyu * sgn),
                along: ped.along,
                across: ped.across,
              });
            }
          }
          if (near) posts.push(cx, hgt, -cy, dirX, -dirY, st.corner, 0xffffff, 1);
      }
    }

    // ---- piers and abutments
    for (const p of piers) {
      const sc = (p.a + p.b) / 2;
      pointAtPolyline(b.ax, sc, pt);
      const cx = pt.x - e0;
      const cy = pt.y - n0;
      if (!inTile(cx, cy)) continue;
      stats.piers++;
      const tx = pt.dx;
      const ty = pt.dy;
      const nx = -ty;
      const ny = tx;
      const hl = (p.b - p.a) / 2;
      const pl = dl + 0.4;
      const pr = dr + 0.4;
      const ce = Math.min(hl * 1.6, 3.5);
      // a pier that carries a pivot is granite up to the deck, with the pit of the tail open in its top
      const pivot = dd ? leaves.find((l) => Math.abs(l.s0 - p.a) < 0.01 || Math.abs(l.s0 - p.b) < 0.01) || null : null;
      const topY = pivot ? Math.min(deck(p.a), deck(p.b)) - 0.35 : under(sc);
      const bed = waterLevel - BED_DEPTH;
      const poly = [
        [cx - tx * hl - nx * pr, cy - ty * hl - ny * pr],
        [cx - nx * (pr + ce), cy - ny * (pr + ce)],
        [cx + tx * hl - nx * pr, cy + ty * hl - ny * pr],
        [cx + tx * hl + nx * pl, cy + ty * hl + ny * pl],
        [cx + nx * (pl + ce), cy + ny * (pl + ce)],
        [cx - tx * hl + nx * pl, cy - ty * hl + ny * pl],
      ];
      if (skew) {
        for (const p of poly) {
          const d = (p[0] - cx) * nx + (p[1] - cy) * ny;
          p[0] += tx * skew * d;
          p[1] += ty * skew * d;
        }
      }
      // the middle of the pier, for the faces and the cap
      const mxc = cx + (nx * (pl - pr)) / 2;
      const myc = cy + (ny * (pl - pr)) / 2;
      let u = 0;
      for (let k = 0; k < poly.length; k++) {
        const A = poly[k];
        const B = poly[(k + 1) % poly.length];
        const mx = (A[0] + B[0]) / 2 - mxc;
        const my = (A[1] + B[1]) / 2 - myc;
        const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
        stone.quad([A[0], bed, -A[1]], [B[0], bed, -B[1]], [B[0], topY, -B[1]], [A[0], topY, -A[1]], mx, 0, -my, C_GRANITE, u, u + l, wallKind, rnd);
        u += l;
        if (pivot) continue;
        // the cap of the cutwaters (the middle is under the deck)
        const base = stone.v(mxc, topY, -myc, 0, 1, 0, C_GRANITE, 0, KIND.PLAIN, rnd);
        const ia = stone.v(A[0], topY, -A[1], 0, 1, 0, C_GRANITE, 0, KIND.PLAIN, rnd);
        const ib = stone.v(B[0], topY, -B[1], 0, 1, 0, C_GRANITE, 0, KIND.PLAIN, rnd);
        // plan CCW is world clockwise seen from above when z = -y: wind so that the face looks up
        if (ccwPlan(poly)) stone.mb.tri(base, ia, ib);
        else stone.mb.tri(base, ib, ia);
      }
      if (pivot) {
        // caps of the cutwaters and of the strip beside the deck only: the middle is the deck, and the pit
        const capTri = (A, B, C) => triangle(stone, [A[0], topY, -A[1]], [B[0], topY, -B[1]], [C[0], topY, -C[1]], 0, 1, 0, C_GRANITE, 0, KIND.PLAIN, rnd);
        capTri(poly[0], poly[1], poly[2]);
        capTri(poly[3], poly[4], poly[5]);
        for (const [e, o] of [
          [pr, -1],
          [pl, 1],
        ]) {
          const w0 = (e - 0.4 - PIT_WALL) * o;
          const w1 = e * o;
          const Q = (t, w) => [cx + tx * t + nx * w, cy + ty * t + ny * w];
          const q = [Q(-hl, w0), Q(hl, w0), Q(hl, w1), Q(-hl, w1)];
          capTri(q[0], q[1], q[2]);
          capTri(q[0], q[2], q[3]);
        }
      }
    }
    // ---- the pits under the tails of the leaves, and the posts of the barriers
    for (const t of tails) {
      const l = t.leaf;
      if (!inTile(l.px - e0, -l.pz - n0)) continue;
      const W = (a, h, c) => [l.px + l.dx * a - l.dz * c - e0, l.py + h, l.pz + l.dz * a + l.dx * c + n0];
      const cw = l.hw - PIT_WALL;
      const a0 = -l.tail;
      const fl = -PIT_DEPTH;
      const cPit = C_PIT;
      const U = [l.dx, 0, l.dz];
      const K = [-l.dz, 0, l.dx];
      const r0 = leafRest(l, a0, curb);
      // back wall (the cut end of the fixed deck), front wall up to the hinge, side walls, floor
      stone.quad(W(a0, fl, -cw), W(a0, fl, cw), W(a0, r0, cw), W(a0, r0, -cw), U[0], 0, U[2], cPit, 0, 2 * cw, KIND.PLAIN, rnd);
      stone.quad(W(0, fl, -cw), W(0, fl, cw), W(0, -0.65, cw), W(0, -0.65, -cw), -U[0], 0, -U[2], cPit, 0, 2 * cw, KIND.PLAIN, rnd);
      for (const o of [-1, 1]) {
        stone.quad(W(a0, fl, cw * o), W(0, fl, cw * o), W(0, 0, cw * o), W(a0, r0, cw * o), -K[0] * o, 0, -K[2] * o, cPit, 0, l.tail, KIND.PLAIN, rnd);
      }
      stone.quad(W(a0, fl, -cw), W(0, fl, -cw), W(0, fl, cw), W(a0, fl, cw), 0, 1, 0, cPit, 0, l.tail, KIND.PLAIN, rnd);
    }
    for (const line of dd && near ? barrierLines(b.n, curb, waterLevel) : []) {
      const l = line.leaf;
      const W = (a, h, c) => [l.px + l.dx * a - l.dz * c - e0, h, l.pz + l.dz * a + l.dx * c + n0];
      const mid = W(line.a, 0, 0);
      if (!inTile(mid[0], -mid[2])) continue;
      const cIron = lin(0x2a2d2e);
      const cHead = lin(0x16181a);
      for (const bm of line.booms) {
        // a square post at the hinge of each boom; the ones at the kerbs carry the signal head
        const hgt = bm.road ? 2.6 : 1.15;
        box(stone, W, line.a, bm.c, 0.11, line.y, line.y + hgt, cIron, rnd);
        if (bm.road) box(stone, W, line.a, bm.c, 0.3, line.y + 2.05, line.y + 2.5, cHead, rnd, 0.14);
      }
    }
    // abutment faces where a vault springs from the bank (a flat deck needs none: the bank wall is under it)
    for (const r of st.struct === STRUCT.BEAM ? [] : runs) {
      for (const [sEnd, into] of [
        [r[0], 1],
        [r[1], -1],
      ]) {
        if (sEnd < 1 || sEnd > L - 1) continue;
        pointAtPolyline(b.ax, sEnd, pt);
        const cx = pt.x - e0;
        const cy = pt.y - n0;
        if (!inTile(cx, cy)) continue;
        const nx = -pt.dy;
        const ny = pt.dx;
        const topY = deck(sEnd) - prof.th;
        const bed = waterLevel - BED_DEPTH;
        const A = [cx - nx * (dr + 0.3), cy - ny * (dr + 0.3)];
        const B = [cx + nx * (dl + 0.3), cy + ny * (dl + 0.3)];
        stone.quad([A[0], bed, -A[1]], [B[0], bed, -B[1]], [B[0], topY, -B[1]], [A[0], topY, -A[1]], pt.dx * into, 0, -pt.dy * into, C_GRANITE, 0, dl + dr, wallKind, rnd);
      }
    }
  }

  const mesh = stone.mb.count ? stone.finish() : null;
  const segArr = new Float32Array(segs);
  stats.triangles = mesh ? mesh.triangles : 0;
  stats.bays = bays.length / 8;
  stats.posts = posts.length / 8;
  return {
    mesh,
    bays: new Float32Array(bays),
    posts: new Float32Array(posts),
    lanterns,
    segs: segArr,
    segGrid: buildItemGrid(segArr, segArr.length / 6, 6, 0, 1, 2, 2, 8),
    anchors,
    bridges: infos,
    stats,
  };
}

/**
 * Spans and piers of a draw span's bridge from its table (draw.js): the piers as given, the spans between them.
 * @param {{piers: number[][]}} dd @param {[number, number]} run the stretch over water
 */
export function tableSpans(dd, run) {
  const piers = dd.piers.filter((p) => p[1] > run[0] && p[0] < run[1]).map((p) => ({ a: p[0], b: p[1] }));
  const spans = [];
  let s = run[0];
  for (const p of piers) {
    if (p.a - s > 0.5) spans.push({ a: s, b: p.a });
    s = p.b;
  }
  if (run[1] - s > 0.5) spans.push({ a: s, b: run[1] });
  return { spans, piers };
}

/**
 * The bars of one bay of an open truss web on a fascia: a post at its start and a cross of diagonals, as flat
 * strips just in front of the (dark) web.
 * @param {Stone} stone @param {number[]} A @param {number[]} B world x, z of the two ends of the panel
 * @param {number} b0 @param {number} b1 bottom of the web at the ends @param {number} t0 @param {number} t1 top
 */
function latticeBars(stone, A, B, b0, b1, t0, t1, hx, hz, col, s0, s1, rnd) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const h = (t0 - b0 + t1 - b1) / 2;
  if (!(len > 0.4) || h < 0.5) return;
  const n = 1;
  const ux = (B[0] - A[0]) / len;
  const uz = (B[1] - A[1]) / len;
  const at = (f, y) => [A[0] + (B[0] - A[0]) * f, y, A[1] + (B[1] - A[1]) * f];
  const bot = (f) => b0 + (b1 - b0) * f;
  const top = (f) => t0 + (t1 - t0) * f;
  /** A strip `w` wide from p to q in the plane of the fascia. */
  const bar = (p, q, w) => {
    const dl = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (dl < 0.2) return;
    // across the bar, in the plane: the bar direction turned a quarter in (along, up)
    const da = ((q[0] - p[0]) * ux + (q[2] - p[2]) * uz) / dl;
    const dy = (q[1] - p[1]) / dl;
    const px = -dy * ux * (w / 2);
    const py = da * (w / 2);
    const pz = -dy * uz * (w / 2);
    stone.quad([p[0] - px, p[1] - py, p[2] - pz], [q[0] - px, q[1] - py, q[2] - pz], [q[0] + px, q[1] + py, q[2] + pz], [p[0] + px, p[1] + py, p[2] + pz], hx, 0, hz, col, s0, s1, KIND.STEEL, rnd);
  };
  for (let i = 0; i < n; i++) {
    const f0 = i / n;
    const f1 = (i + 1) / n;
    bar(at(f0, bot(f0)), at(f0, top(f0)), 0.2);
    if (Math.min(top(f0) - bot(f0), top(f1) - bot(f1)) < 0.45) continue;
    bar(at(f0, bot(f0)), at(f1, top(f1)), 0.15);
    bar(at(f0, top(f0)), at(f1, bot(f1)), 0.15);
  }
}

/** A polyline with vertices at most `max` metres apart. */
function subdivide(pts, max) {
  const out = [pts[0], pts[1]];
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const m = Math.max(1, Math.ceil(Math.hypot(pts[k + 2] - pts[k], pts[k + 3] - pts[k + 1]) / max));
    for (let q = 1; q <= m; q++) out.push(pts[k] + ((pts[k + 2] - pts[k]) * q) / m, pts[k + 1] + ((pts[k + 3] - pts[k + 1]) * q) / m);
  }
  return out;
}

/** Deck heights under the vertices of a polyline, plus `up`. */
function heights(pts, deckY, up) {
  const out = [];
  for (let k = 0; k < pts.length; k += 2) out.push(deckY(pts[k], pts[k + 1]) + up);
  return out;
}

/** The solid granite parapet of the old bridges along the edge of a deck: 1.0 high, 0.45 wide. */
function solidParapet(stone, edge, closed, deckY, rnd) {
  const H = 1;
  const outer = subdivide(edge, 3);
  const inner = offsetLine(outer, -0.45, closed);
  const lo = heights(outer, deckY, 0);
  const hi = lo.map((v) => v + H);
  stone.strip(outer, lo, outer, hi, 1, C_GRANITE, KIND.ASHLAR, rnd);
  stone.strip(inner, lo, inner, hi, -1, C_GRANITE, KIND.ASHLAR, rnd);
  stone.strip(outer, hi, inner, hi, 2, C_GRANITE, KIND.PLAIN, rnd);
  if (closed) return;
  const n = lo.length;
  for (const [k, q] of [
    [0, 1],
    [n - 1, n - 2],
  ]) {
    const O = [outer[2 * k], 0, -outer[2 * k + 1]];
    const I = [inner[2 * k], 0, -inner[2 * k + 1]];
    const at = (P, y) => [P[0], y, P[2]];
    stone.quad(at(O, lo[k]), at(I, lo[k]), at(I, hi[k]), at(O, hi[k]), outer[2 * k] - outer[2 * q], 0, -(outer[2 * k + 1] - outer[2 * q + 1]), C_GRANITE, 0, 0.45, KIND.PLAIN, rnd);
  }
}

/** An upright box of painted iron: half-size `r` across the leaf (and `ra` along it), from y0 to y1. */
function box(stone, W, a, c, r, y0, y1, col, rnd, ra = r) {
  const P = (da, dc, y) => W(a + da, y, c + dc);
  const f = [
    [-ra, -r, ra, -r],
    [ra, -r, ra, r],
    [ra, r, -ra, r],
    [-ra, r, -ra, -r],
  ];
  const mid = P(0, 0, y0);
  for (const [a0, c0, a1, c1] of f) {
    const p0 = P(a0, c0, y0);
    const p1 = P(a1, c1, y0);
    stone.quad(p0, p1, P(a1, c1, y1), P(a0, c0, y1), (p0[0] + p1[0]) / 2 - mid[0], 0, (p0[2] + p1[2]) / 2 - mid[2], col, 0, 1, KIND.IRON, rnd);
  }
  stone.quad(P(-ra, -r, y1), P(ra, -r, y1), P(ra, r, y1), P(-ra, r, y1), 0, 1, 0, col, 0, 1, KIND.IRON, rnd);
}

/**
 * Half-widths of a deck piece left and right of the axis: medians of cross-sections taken between 15 % and 85 %
 * of the bridge (or over the whole piece when it lies outside that), so that flared ends do not count. The cuts along
 * the tile border are no edges of the deck: counted, they gave the two pieces of a deck that crosses a border aslant two
 * widths, and their kerbs did not meet.
 * @param {number} S side of the tile, centimetres
 */
function crossSection(b, L, e0, n0, station, sd, S) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const ring of b.p) {
    for (let k = 0; k < ring.length; k += 2) {
      const s = station(ring[k] / 100, ring[k + 1] / 100, sd).s;
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
  }
  const a = Math.max(lo, L * 0.15);
  const c = Math.min(hi, L * 0.85);
  if (c > a + 1) {
    lo = a;
    hi = c;
  }
  const pt = { x: 0, y: 0, dx: 1, dy: 0 };
  const ls = [];
  const rs = [];
  for (let q = 0; q < 7; q++) {
    pointAtPolyline(b.ax, lo + ((hi - lo) * (q + 0.5)) / 7, pt);
    const px = pt.x - e0;
    const py = pt.y - n0;
    const nx = -pt.dy;
    const ny = pt.dx;
    let left = 0;
    let right = 0;
    for (const ring of b.p) {
      for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
        if (onBorder(ring[j], ring[j + 1], ring[i], ring[i + 1], S)) continue;
        const ax = ring[j] / 100 - px;
        const ay = ring[j + 1] / 100 - py;
        const ex = ring[i] / 100 - ring[j] / 100;
        const ey = ring[i + 1] / 100 - ring[j + 1] / 100;
        // P + n t = A + e u
        const den = nx * ey - ny * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = (ax * ey - ay * ex) / den;
        const u = (ax * ny - ay * nx) / den;
        if (u < 0 || u > 1) continue;
        if (t > 0) left = Math.max(left, t);
        else right = Math.max(right, -t);
      }
    }
    if (left > 0.5) ls.push(left);
    if (right > 0.5) rs.push(right);
  }
  const med = (v) => (v.length ? v.sort((p, q) => p - q)[v.length >> 1] : 0);
  let dl = med(ls);
  let dr = med(rs);
  if (!dl) dl = dr || 2;
  if (!dr) dr = dl;
  return { dl, dr };
}

/** An edge on the tile border is an artificial cut. */
function onBorder(ax, ay, bx, by, S) {
  const e = 2;
  return (
    (Math.abs(ax) < e && Math.abs(bx) < e) ||
    (Math.abs(ay) < e && Math.abs(by) < e) ||
    (Math.abs(ax - S) < e && Math.abs(bx - S) < e) ||
    (Math.abs(ay - S) < e && Math.abs(by - S) < e)
  );
}

function ccwPlan(poly) {
  let a = 0;
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a > 0;
}

/**
 * One triangle of world points with a facing hint; `u` and `z` of `aEmb` per vertex when `zs` / `us` are
 * given (deck tops), else the same for all three.
 */
function triangle(stone, a, b, c, hx, hy, hz, col, u, kind, z, zs, us) {
  const e1x = b[0] - a[0];
  const e1y = b[1] - a[1];
  const e1z = b[2] - a[2];
  const e2x = c[0] - a[0];
  const e2y = c[1] - a[1];
  const e2z = c[2] - a[2];
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-9) return;
  nx /= l;
  ny /= l;
  nz /= l;
  const flip = nx * hx + ny * hy + nz * hz < 0;
  if (flip) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const P = [a, b, c];
  const ids = [];
  for (let k = 0; k < 3; k++) ids.push(stone.v(P[k][0], P[k][1], P[k][2], nx, ny, nz, col, us ? us[k] : u, kind, zs ? zs[k] : z));
  if (flip) stone.mb.tri(ids[0], ids[2], ids[1]);
  else stone.mb.tri(ids[0], ids[1], ids[2]);
}
