/**
 * Roof construction for every roof shape of the data format on arbitrary footprints (with courtyards).
 *
 * `buildRoof(rings, opts)` works in a local frame: plan coordinates in metres (x east, y north) and heights
 * above the top of the walls (the eaves line), 0 .. `rh`. It returns two triangle soups:
 * - `roof`: the roof surface, 5 numbers per vertex: `x, y, h, u, v` (`u` runs along the eaves, `v` up the
 *   slope, both in metres, for seams and tiles);
 * - `wall`: vertical faces that continue a wall above the eaves line (gable ends, firewalls, the tall side of
 *   a single-pitch roof), 5 numbers per vertex: `x, y, h, edge, along` (`edge` = index of the footprint edge
 *   counted over all rings, `along` = metres from the start vertex of that edge).
 * Triangles are counter-clockwise seen from outside. Together with the walls below and the footprint they
 * form a closed volume.
 *
 * Besides the two soups the result describes the roof for whatever stands on it (roofscape.js):
 * - `lines`: the creases, `LINE_STRIDE` numbers each: `kind, ax, ay, ah, bx, by, bh, edge`. Kinds: `LINE_RIDGE`
 *   (level, the roof falls away on both sides), `LINE_HIP` (same, sloping), `LINE_VALLEY`, `LINE_VERGE` (the
 *   roof ends against a wall that rises above the eaves: a firewall or a gable; `edge` is that wall's footprint
 *   edge and the roof lies on the left of a -> b);
 * - `eaves`: one entry per footprint edge that carries a slope (or a flat roof), `EAVE_STRIDE` numbers:
 *   `edge, ax, ay, bx, by, rise, run, 0`: `rise` = metres of height per metre inwards at the eave, `run` = how
 *   far the slope reaches inwards in plan;
 * - `apex`: `[x, y, h]` of the tip of a pyramid, cone, dome or onion, else null;
 * - `shape`: the shape that was built (it differs from the data where the city rules change it, see below),
 *   `pitch`: rise over run of the main slopes (0 when there is none), `tmax`: depth of the skeleton.
 *
 * How the shapes are made:
 * - flat: the footprint itself;
 * - skillion: one plane, tilted along `rd`;
 * - hipped, gabled, half-hipped, saltbox, mansard, gambrel, round: a weighted straight skeleton
 *   (skeleton.js). Gable ends and party walls are edges that do not move, a mansard or a barrel is a hipped
 *   or gabled roof with a different section;
 * - pyramidal, cone, dome, onion: meridians from the outline to an apex above the centroid when the outline
 *   is star-shaped around it, otherwise the skeleton with a matching section. An onion is the only roof that
 *   reaches outside its footprint (by 30 % of the radius); it is built only on a small, roughly round outline
 *   and becomes a dome elsewhere (`shape` of the result says which);
 * Fallbacks, in this order, when a construction fails its checks: the skeleton without party walls, without
 * gables, an inset frustum made with polygon offsetting, and finally a box. `built` tells which one was used.
 * The checks (`roofDefects`): every triangle faces up, none leaves the bounding box of the footprint, and
 * together they cover the footprint once. Whatever is returned lies over the footprint.
 *
 * City rules (docs/style/architecture.md 2.5, 6.4, 7), applied when the building record is passed as `opts.b`:
 * - a roof never slopes towards a PARTY edge: the party wall is a firewall and the roof ends against it. A row
 *   house therefore gets two slopes parallel to the street, and a wing built along a plot boundary a single
 *   slope that falls into its own yard;
 * - a share of the old houses carries a present-day metal mansard (the roof height of the data is kept);
 * - Petrine houses have the roof "with a break";
 * - a house roof never pitches under 15 degrees: where `rh` is too low for its depth the slopes rise at 18 to 24
 *   degrees and end in a flat top at `rh` (`flatTop`).
 * The roof always stays between the eaves line and `rh`: walls and the heights used for landing do not change.
 */
import ClipperLib from 'clipper-lib';
import { straightSkeleton, skeletonArea } from './skeleton.js';
import { triangulate, polygonArea, centroid, ringSides } from './poly.js';
import { clipTrianglesByLevels } from './clip.js';
import { hashFloat } from '../../core/rng.js';

/** Wall flag bits of the data format. */
export const PARTY = 1;
export const STREET = 2;
export const PASSAGE = 4;

/** Numbers per vertex in both soups. */
export const ROOF_STRIDE = 5;

/** Kinds of `RoofResult.lines`. */
export const LINE_RIDGE = 1;
export const LINE_HIP = 2;
export const LINE_VALLEY = 3;
export const LINE_VERGE = 4;
/** Numbers per entry of `RoofResult.lines`: `kind, ax, ay, ah, bx, by, bh, edge`. */
export const LINE_STRIDE = 8;
/** Numbers per entry of `RoofResult.eaves`: `edge, ax, ay, bx, by, rise, run, 0`. */
export const EAVE_STRIDE = 8;

/** Style classes built before 1917 (the houses the roof rules of the old city apply to). */
const PRE_1917 = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival']);
/** Buildings that are not ordinary houses: their roofs are used as mapped. */
const SPECIAL_KINDS = new Set([
  'church', 'cathedral', 'chapel', 'temple', 'mosque', 'synagogue', 'monastery', 'bell_tower', 'campanile', 'palace', 'castle',
  'triumphal_arch', 'theatre', 'train_station', 'museum', 'greenhouse', 'hangar', 'stadium', 'roof', 'garage', 'garages', 'shed',
  'service', 'kiosk', 'industrial', 'warehouse', 'chimney', 'tower',
]);
/** A single slope against a firewall is accepted up to this depth, metres (courtyard wings are 6 to 9 m deep). */
const WING_DEPTH = 10.5;
/**
 * Pitched roofs of houses are 15 to 30 degrees (architecture.md 2.5, README rule 11). The pipeline estimates
 * `rh` from the body depth with a cap of 4.5 m, so a deep body or a single slope against a firewall would come
 * out flatter: such a roof rises at `FLAT_PITCH` (seeded per building) and ends in a flat top at `rh`, which
 * keeps the height of the data (walls and landing do not change).
 */
export const MIN_PITCH = Math.tan((15 * Math.PI) / 180);
const FLAT_PITCH = [Math.tan((18 * Math.PI) / 180), Math.tan((24 * Math.PI) / 180)];
/** Kinds whose roofs get the flat top when they are too flat (the houses of the city rules, and sheds of them). */
const LINEAR = new Set(['hipped', 'gabled', 'half-hipped', 'saltbox']);

const SKELETON_SHAPES = new Set(['hipped', 'gabled', 'half-hipped', 'saltbox', 'mansard', 'gambrel', 'round']);
const GABLE_SHAPES = new Set(['gabled', 'half-hipped', 'saltbox', 'gambrel', 'round']);
const RADIAL_SHAPES = new Set(['pyramidal', 'cone', 'dome', 'onion']);

/** Widest radius factor of the onion section below. */
const ONION_BULGE = 1.3;
/**
 * An onion dome stands on a drum: a small, roughly round outline. The largest one in the city is about 9 m
 * across (docs/style/landmarks.md, Savior on Blood); the limits are estimates with some room above that.
 * Anything else tagged `onion` (a whole palace, an oblong chapel, a strip of roof) gets a dome, which has the
 * same height and does not hang over the walls.
 */
const ONION_MAX_RADIUS = 6.5;
/** Largest ratio of the farthest corner to the nearest wall, seen from the centroid (a square has 1.41). */
const ONION_MAX_OBLONG = 1.5;
/** Section of an onion dome: radius factor and height factor from the base to the tip. */
const ONION = [
  [1.0, 0.0],
  [1.16, 0.08],
  [1.28, 0.18],
  [1.3, 0.28],
  [1.2, 0.4],
  [1.0, 0.5],
  [0.74, 0.59],
  [0.5, 0.67],
  [0.3, 0.75],
  [0.16, 0.83],
  [0.07, 0.91],
  [0.0, 1.0],
];

/**
 * @typedef {Object} RoofOptions
 * @property {string} shape roof shape of the data format
 * @property {number} rh roof height, metres
 * @property {ArrayLike<number>[]} [flags] wall flags per ring, per edge
 * @property {number} [rd] roof:direction, compass degrees (the way the main slope faces)
 * @property {string} [ro] roof:orientation: `along` | `across`
 * @property {number} [detail] 1 = full tessellation of curved roofs (default), 0 = coarse
 * @property {boolean} [partyGables] treat PARTY edges as firewalls: no slope towards a neighbour (default true)
 * @property {Object} [b] the Building or Part of the data format: switches the city rules on (see `roofPlan`)
 * @property {boolean} [asMapped] with `b`: keep the shape of the data (no added mansard, no break)
 */

/**
 * @typedef {Object} RoofResult
 * @property {number[]} roof
 * @property {number[]} wall
 * @property {string} built `flat | plane | skeleton | skeleton-plain | skeleton-hipped | radial | inset | box`
 * @property {number} top highest point, metres above the eaves line
 * @property {string} shape the shape that was built
 * @property {number[]} lines creases, `LINE_STRIDE` numbers each (see the file header)
 * @property {number[]} eaves sloped footprint edges, `EAVE_STRIDE` numbers each
 * @property {number[]|null} apex tip of a radial roof
 * @property {number} pitch rise over run of the main slopes, 0 for a flat or curved roof
 * @property {number} tmax depth of the skeleton in metres (0 when none was used)
 * @property {boolean} mansard the roof has a steep lower slope (a mansard or a roof with a break)
 * @property {number} breakH height of the break of a mansard above the eaves, 0 otherwise
 * @property {boolean} flatTop the slopes end in a flat top at `rh` (a roof that would be too flat, see `MIN_PITCH`)
 */

/**
 * The city rules for the roof of one building or part (docs/style/architecture.md 2.5, 3.2, 7).
 * The shape of the data is kept unless a rule says otherwise; the roof height never changes.
 * @param {Object} b Building or Part of the data format
 * @param {string} shape resolved shape of the data
 * @param {number} rh roof height in metres
 * @returns {{shape: string, added: boolean}} `added`: a present-day mansard was put on an old house
 */
export function roofPlan(b, shape, rh) {
  const out = { shape, added: false };
  if (!b || b.nw || SPECIAL_KINDS.has(b.k) || !PRE_1917.has(b.ar)) return out;
  if (shape !== 'hipped' && shape !== 'gabled') return out;
  if (b.ar === 'petrine_baroque') {
    // "A steep hipped roof with a break" (3.2): the mansard section on the hipped plan.
    if (rh >= 1.8) out.shape = 'mansard';
    return out;
  }
  // Metal mansards on about 15 % of the old houses (7): only where the roof is tall enough to hold a storey,
  // which is a little more than half of them, hence the higher share among those.
  const lv = Number(b.lv) || 0;
  if (rh < 2.4 || lv < 3) return out;
  const p = b.ar === 'art_nouveau' ? 0.4 : b.ar === 'neoclassical_revival' ? 0.3 : b.ar === 'baroque' ? 0.1 : 0.24;
  if (hashFloat('mansard', b.b !== undefined ? b.b : b.id) < p) {
    out.shape = 'mansard';
    out.added = true;
  }
  return out;
}

/**
 * @param {ArrayLike<number>[]} rings footprint in metres: outer ring counter-clockwise, then holes clockwise,
 *   no duplicate vertices
 * @param {RoofOptions} opts
 * @returns {RoofResult}
 */
export function buildRoof(rings, opts) {
  let out = construct(rings, opts);
  // Whatever was built, nothing may leave the footprint (an onion bulges by its section, nothing else does):
  // one runaway vertex would stretch the bounds of the whole tile mesh and draw a blade across the city.
  let reach = OUTSIDE_SLACK;
  if (out.built === 'radial' && out.shape === 'onion') {
    const o = rings[0];
    const [cx, cy] = centroid(o);
    let r = 0;
    for (let i = 0; i < o.length; i += 2) r = Math.max(r, Math.hypot(o[i] - cx, o[i + 1] - cy));
    reach += (ONION_BULGE - 1) * r;
  }
  if (!(roofDefects(rings, out).outside <= reach)) {
    const rh = opts.rh > 0 && Number.isFinite(opts.rh) ? opts.rh : 0;
    out = { roof: [], wall: [], built: 'box', top: rh, shape: out.shape, lines: [], eaves: [], apex: null, pitch: 0, tmax: 0, mansard: false, breakH: 0, flatTop: false };
    box(rings, rh, out);
  }
  out.roof = dropCollapsed(out.roof);
  out.wall = dropCollapsed(out.wall);
  return out;
}

/** A roof vertex may lie this far outside the bounding box of the footprint (rounding), metres. */
const OUTSIDE_SLACK = 0.05;

/**
 * How far a roof is from covering its footprint exactly once. Every construction except the onion must give
 * `outside` ~ 0, `down` ~ 0 and `up` ~ the footprint area; `buildRoof` refuses a skeleton that does not.
 * @param {ArrayLike<number>[]} rings footprint, as for `buildRoof`
 * @param {{roof: ArrayLike<number>, wall: ArrayLike<number>}} res roof and wall soups (`ROOF_STRIDE` numbers per vertex)
 * @returns {{outside: number, up: number, down: number}} `outside`: how far the farthest vertex lies outside
 *   the bounding box of the footprint, metres (Infinity for a vertex that is not a number); `up` / `down`: plan
 *   area of the roof triangles that face up / down, square metres
 */
export function roofDefects(rings, res) {
  const S = ROOF_STRIDE;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      if (ring[i] < minX) minX = ring[i];
      if (ring[i] > maxX) maxX = ring[i];
      if (ring[i + 1] < minY) minY = ring[i + 1];
      if (ring[i + 1] > maxY) maxY = ring[i + 1];
    }
  }
  let outside = 0;
  for (const soup of [res.roof, res.wall]) {
    for (let i = 0; i < soup.length; i += S) {
      const x = soup[i];
      const y = soup[i + 1];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(soup[i + 2])) {
        outside = Infinity;
        continue;
      }
      const d = Math.max(minX - x, x - maxX, minY - y, y - maxY);
      if (d > outside) outside = d;
    }
  }
  let up = 0;
  let down = 0;
  const r = res.roof;
  for (let i = 0; i + 3 * S <= r.length; i += 3 * S) {
    const a = ((r[i + S] - r[i]) * (r[i + 2 * S + 1] - r[i + 1]) - (r[i + S + 1] - r[i + 1]) * (r[i + 2 * S] - r[i])) / 2;
    if (a > 0) up += a;
    else if (a < 0) down -= a;
  }
  return { outside, up, down };
}

/** Remove triangles with two coincident corners (left behind where a cut passes through a vertex). */
function dropCollapsed(soup) {
  const S = ROOF_STRIDE;
  const same = (i, j) => Math.abs(soup[i] - soup[j]) < 1e-9 && Math.abs(soup[i + 1] - soup[j + 1]) < 1e-9 && Math.abs(soup[i + 2] - soup[j + 2]) < 1e-9;
  let out = null;
  for (let i = 0; i < soup.length; i += 3 * S) {
    const bad = same(i, i + S) || same(i + S, i + 2 * S) || same(i, i + 2 * S);
    if (bad && !out) out = soup.slice(0, i);
    else if (!bad && out) for (let k = 0; k < 3 * S; k++) out.push(soup[i + k]);
  }
  return out || soup;
}

function construct(rings, opts) {
  const rh = opts.rh > 0 ? opts.rh : 0;
  let shape = opts.shape || 'flat';
  const detail = opts.detail === 0 ? 0 : 1;
  const city = !!opts.b;
  let added = false;
  if (city && rh >= 0.05 && !opts.asMapped) {
    const plan = roofPlan(opts.b, shape, rh);
    shape = plan.shape;
    added = plan.added;
  }
  /** @type {RoofResult} */
  const out = { roof: [], wall: [], built: 'flat', top: 0, shape, lines: [], eaves: [], apex: null, pitch: 0, tmax: 0, mansard: false, breakH: 0, flatTop: false };
  const area = polygonArea(rings);

  if (rh < 0.05 || shape === 'flat' || !(area > 0.01)) {
    out.shape = 'flat';
    flat(rings, 0, out);
    flatEaves(rings, out);
    return out;
  }
  out.top = rh;

  if (shape === 'skillion') {
    skillion(rings, rh, opts.rd, out);
    out.built = 'plane';
    return out;
  }

  if (shape === 'onion' && !onionFits(rings)) {
    shape = 'dome';
    out.shape = shape;
  }
  let section = 'linear';
  if (RADIAL_SHAPES.has(shape)) {
    if (rings.length === 1 && radial(rings[0], rh, shape, detail, out)) {
      out.built = 'radial';
      return out;
    }
    section = shape === 'dome' || shape === 'onion' ? 'round' : 'linear';
  } else if (shape === 'mansard' || shape === 'gambrel') section = 'mansard';
  else if (shape === 'round') section = 'round';

  if (SKELETON_SHAPES.has(shape) || RADIAL_SHAPES.has(shape)) {
    const plans = weightPlans(rings, opts, shape);
    // Too flat a house roof gets a flat top instead (see MIN_PITCH).
    const b = opts.b;
    const own = b ? (b.b !== undefined ? b.b : b.id) : 0;
    const flatPitch =
      city && section === 'linear' && LINEAR.has(shape) && !b.nw && !SPECIAL_KINDS.has(b.k)
        ? FLAT_PITCH[0] + (FLAT_PITCH[1] - FLAT_PITCH[0]) * hashFloat('pitch', own)
        : 0;
    // Firewalls must not turn a deep building into one huge single pitch: compare with the plain skeleton.
    let plainDepth = 0;
    if (plans.length > 1 && plans[0].party) {
      const plain = straightSkeleton(rings);
      plainDepth = plain ? plain.tmax : 0;
    }
    // A single slope against a firewall is what a wing on a plot boundary has; only a deep one is refused.
    const deepest = city ? WING_DEPTH : 0;
    for (let p = 0; p < plans.length; p++) {
      const sk = straightSkeleton(rings, plans[p].weights);
      if (!sk || sk.caps.length > 0 || !(sk.tmax > 1e-4)) continue;
      if (plans[p].party && plainDepth > 0 && sk.tmax > 1.7 * plainDepth + 0.5 && sk.tmax > deepest) continue;
      const a = skeletonArea(sk);
      if (Math.abs(a - area) > 0.02 * area + 0.3) continue;
      if (fromSkeleton(sk, rh, section, detail, out, flatPitch)) {
        // The signed sum above lets a folded face pass (its two lobes cancel): look at what was really made.
        // Every triangle must face up, stay over the footprint, and together they must cover it once.
        const d = roofDefects(rings, out);
        if (d.outside <= OUTSIDE_SLACK && d.down <= 0.002 * area + 0.05 && Math.abs(d.up - area) <= 0.02 * area + 0.3) {
          out.built = plans[p].name;
          out.mansard = section === 'mansard';
          return out;
        }
      }
      out.roof.length = 0;
      out.wall.length = 0;
      out.lines.length = 0;
      out.eaves.length = 0;
      out.pitch = 0;
      out.tmax = 0;
      out.breakH = 0;
      out.flatTop = false;
    }
  }
  // A present-day mansard that cannot be built is no reason for a fallback shape: try the roof of the data.
  if (added) return construct(rings, { ...opts, asMapped: true });

  out.pitch = 0;
  out.tmax = 0;
  out.breakH = 0;
  if (inset(rings, rh, area, out)) {
    out.built = 'inset';
    return out;
  }
  out.roof.length = 0;
  out.wall.length = 0;
  box(rings, rh, out);
  out.built = 'box';
  return out;
}

/* ------------------------------------------------------------------------------------------ simple shapes */

function flat(rings, h, out) {
  const { verts, tris } = triangulate(rings);
  for (let i = 0; i < tris.length; i++) {
    const k = tris[i] * 2;
    out.roof.push(verts[k], verts[k + 1], h, verts[k], verts[k + 1]);
  }
}

/** Every edge of a flat roof is an eave without a slope. */
function flatEaves(rings, out) {
  let e = 0;
  for (const ring of rings) {
    const n = ring.length >> 1;
    for (let k = 0; k < n; k++, e++) {
      const k1 = (k + 1) % n;
      out.eaves.push(e, ring[2 * k], ring[2 * k + 1], ring[2 * k1], ring[2 * k1 + 1], 0, 1e3, 0);
    }
  }
}

/** Vertical faces from the eaves line up to height `h0` / `h1` above the two ends of every listed edge. */
function wallBand(ring, edgeBase, heights, out) {
  const n = ring.length >> 1;
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    const h0 = heights[k];
    const h1 = heights[k1];
    if (h0 < 0.005 && h1 < 0.005) continue;
    const ax = ring[2 * k];
    const ay = ring[2 * k + 1];
    const bx = ring[2 * k1];
    const by = ring[2 * k1 + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const e = edgeBase + k;
    if (h1 >= 0.005) out.wall.push(ax, ay, 0, e, 0, bx, by, 0, e, len, bx, by, h1, e, len);
    if (h0 >= 0.005) out.wall.push(ax, ay, 0, e, 0, bx, by, h1, e, len, ax, ay, h0, e, 0);
  }
}

function skillion(rings, rh, rd, out) {
  const outer = rings[0];
  let sx;
  let sy;
  if (Number.isFinite(rd)) {
    sx = Math.sin((rd * Math.PI) / 180);
    sy = Math.cos((rd * Math.PI) / 180);
  } else {
    // No direction: fall across the building, away from its longest side.
    let best = -1;
    sx = 1;
    sy = 0;
    for (let i = 0, n = outer.length, j = n - 2; i < n; j = i, i += 2) {
      const ex = outer[i] - outer[j];
      const ey = outer[i + 1] - outer[j + 1];
      const l = Math.hypot(ex, ey);
      if (l > best) {
        best = l;
        sx = -ey / l;
        sy = ex / l;
      }
    }
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < outer.length; i += 2) {
    const p = outer[i] * sx + outer[i + 1] * sy;
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  const span = hi - lo > 1e-6 ? hi - lo : 1;
  const slope = Math.hypot(span, rh) / span;
  const height = (x, y) => {
    const f = (hi - (x * sx + y * sy)) / span;
    const h = rh * (f < 0 ? 0 : f > 1 ? 1 : f);
    return h < 0.01 ? 0 : h; // the low edge sits exactly on the eaves line
  };
  const { verts, tris } = triangulate(rings);
  for (let i = 0; i < tris.length; i++) {
    const k = tris[i] * 2;
    const x = verts[k];
    const y = verts[k + 1];
    out.roof.push(x, y, height(x, y), -x * sy + y * sx, (x * sx + y * sy - lo) * slope);
  }
  out.pitch = rh / span;
  let base = 0;
  for (const ring of rings) {
    const n = ring.length >> 1;
    const hs = new Array(n);
    for (let k = 0; k < n; k++) hs[k] = height(ring[2 * k], ring[2 * k + 1]);
    wallBand(ring, base, hs, out);
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ax = ring[2 * k];
      const ay = ring[2 * k + 1];
      const bx = ring[2 * k1];
      const by = ring[2 * k1 + 1];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      if (hs[k] < 0.005 && hs[k1] < 0.005) {
        // the low edge: an eave. Height rises against the fall direction.
        const rise = (rh / span) * -((-(by - ay) / l) * sx + ((bx - ax) / l) * sy);
        out.eaves.push(base + k, ax, ay, bx, by, rise > 0 ? rise : 0, span, 0);
      } else {
        // a wall carries the roof edge: the roof is on the left of a -> b
        out.lines.push(LINE_VERGE, ax, ay, hs[k], bx, by, hs[k1], base + k);
      }
    }
    base += n;
  }
}

/** Whether an outline can carry an onion dome: one ring, small and roughly round (see `ONION_MAX_RADIUS`). */
function onionFits(rings) {
  if (rings.length !== 1) return false;
  const ring = rings[0];
  const n = ring.length >> 1;
  const [cx, cy] = centroid(ring);
  let far = 0;
  let near = Infinity;
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    const ax = ring[2 * k] - cx;
    const ay = ring[2 * k + 1] - cy;
    const ex = ring[2 * k1] - ring[2 * k];
    const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
    const l2 = ex * ex + ey * ey;
    const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * ex + ay * ey) / l2)) : 0;
    far = Math.max(far, Math.hypot(ax, ay));
    near = Math.min(near, Math.hypot(ax + ex * t, ay + ey * t));
  }
  return far <= ONION_MAX_RADIUS && far <= ONION_MAX_OBLONG * near;
}

/** Meridians from the outline to an apex above the centroid. False when the outline is not star-shaped. */
function radial(ring, rh, shape, detail, out) {
  const n = ring.length >> 1;
  const [cx, cy] = centroid(ring);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    const cross = (ring[2 * k] - cx) * (ring[2 * k1 + 1] - cy) - (ring[2 * k + 1] - cy) * (ring[2 * k1] - cx);
    if (!(cross > 1e-9)) return false;
  }
  /** @type {number[][]} */
  let prof;
  if (shape === 'dome') {
    const J = detail ? 8 : 4;
    prof = [];
    for (let j = 0; j <= J; j++) {
      const a = (j / J) * (Math.PI / 2);
      prof.push([j === J ? 0 : Math.cos(a), Math.sin(a)]);
    }
  } else if (shape === 'onion') {
    prof = detail ? ONION : ONION.filter((_, i) => i % 2 === 0 || i === ONION.length - 1);
  } else {
    prof = [
      [1, 0],
      [0, 1],
    ];
  }
  const J = prof.length - 1;
  // Distance around the outline for u.
  const around = new Float64Array(n + 1);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    around[k + 1] = around[k] + Math.hypot(ring[2 * k1] - ring[2 * k], ring[2 * k1 + 1] - ring[2 * k + 1]);
  }
  let rMean = 0;
  for (let k = 0; k < n; k++) rMean += Math.hypot(ring[2 * k] - cx, ring[2 * k + 1] - cy);
  rMean /= n;
  const vAt = new Float64Array(J + 1);
  for (let j = 1; j <= J; j++) vAt[j] = vAt[j - 1] + Math.hypot((prof[j][0] - prof[j - 1][0]) * rMean, (prof[j][1] - prof[j - 1][1]) * rh);
  const push = (k, j, u) => {
    const kk = k % n;
    const r = prof[j][0];
    // u is the distance around the outline at the base: lines of constant u are meridians (seams, ribs)
    out.roof.push(cx + (ring[2 * kk] - cx) * r, cy + (ring[2 * kk + 1] - cy) * r, rh * prof[j][1], u, vAt[j]);
  };
  for (let k = 0; k < n; k++) {
    const u0 = around[k];
    const u1 = around[k + 1];
    for (let j = 0; j < J; j++) {
      if (j + 1 === J) {
        push(k, j, u0);
        push(k + 1, j, u1);
        push(k, J, (u0 + u1) / 2);
      } else {
        push(k, j, u0);
        push(k + 1, j, u1);
        push(k + 1, j + 1, u1);
        push(k, j, u0);
        push(k + 1, j + 1, u1);
        push(k, j + 1, u0);
      }
    }
  }
  if (shape === 'onion') out.top = rh;
  out.apex = [cx, cy, rh];
  return true;
}

/* -------------------------------------------------------------------------------------------- skeleton */

/**
 * Edge speeds to try, best first.
 * @returns {Array<{name: string, weights: number[][]|undefined, party?: boolean}>}
 */
function weightPlans(rings, opts, shape) {
  const plans = [];
  const flags = opts.flags;
  const wantGables = GABLE_SHAPES.has(shape);
  const wantParty = opts.partyGables !== false && SKELETON_SHAPES.has(shape) && !!flags;

  const ones = rings.map((r) => new Array(r.length >> 1).fill(1));
  const sides = rings.map((r) => ringSides(r, 15));
  let perimeter = 0;
  for (const ss of sides) for (const s of ss) perimeter += s.len;

  // Gable ends on the outer ring.
  const gable = ones.map((w) => w.slice());
  let anyGable = false;
  if (wantGables) {
    const ring = rings[0];
    const n = ring.length >> 1;
    const S = sides[0];
    const m = S.length;
    const endSpeed = shape === 'half-hipped' ? 0.35 : 0;
    const dirOf = (k) => {
      const k1 = (k + 1) % n;
      const ex = ring[2 * k1] - ring[2 * k];
      const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
      const l = Math.hypot(ex, ey) || 1;
      return [ex / l, ey / l];
    };
    const convexAt = (i) => {
      // the corner where side i starts
      const a = dirOf((S[i].start + n - 1) % n);
      const b = dirOf(S[i].start);
      return a[0] * b[1] - a[1] * b[0] > 1e-6;
    };
    const chosen = new Uint8Array(m);
    const setSide = (i, w) => {
      for (let q = 0; q < S[i].count; q++) gable[0][(S[i].start + q) % n] = w;
    };
    if (m === 4 && convexAt(0) && convexAt(1) && convexAt(2) && convexAt(3)) {
      let pair = S[0].len + S[2].len <= S[1].len + S[3].len ? 0 : 1; // the shorter pair carries the gables
      if (Number.isFinite(opts.rd)) {
        const rx = Math.sin((opts.rd * Math.PI) / 180);
        const ry = Math.cos((opts.rd * Math.PI) / 180);
        const s0 = Math.abs(S[0].dx * rx + S[0].dy * ry) + Math.abs(S[2].dx * rx + S[2].dy * ry);
        const s1 = Math.abs(S[1].dx * rx + S[1].dy * ry) + Math.abs(S[3].dx * rx + S[3].dy * ry);
        pair = s0 >= s1 ? 0 : 1;
      } else if (opts.ro === 'across') {
        pair = 1 - pair;
      }
      chosen[pair] = 1;
      chosen[pair + 2] = 1;
    } else if (m >= 3) {
      const order = [];
      for (let i = 0; i < m; i++) order.push(i);
      order.sort((a, b) => S[a].len - S[b].len);
      for (const i of order) {
        const p = (i + m - 1) % m;
        const q = (i + 1) % m;
        if (chosen[p] || chosen[q]) continue;
        if (!convexAt(i) || !convexAt(q)) continue;
        if (S[p].dx * S[q].dx + S[p].dy * S[q].dy > -0.7) continue;
        if (S[i].len > 1.25 * Math.min(S[p].len, S[q].len)) continue;
        chosen[i] = 1;
      }
    }
    for (let i = 0; i < m; i++) {
      if (chosen[i]) {
        setSide(i, endSpeed);
        anyGable = true;
      }
    }
    if (shape === 'saltbox' && anyGable) {
      let best = -1;
      for (let i = 0; i < m; i++) if (!chosen[i] && (best < 0 || S[i].len > S[best].len)) best = i;
      if (best >= 0) setSide(best, 0.5);
    }
  }

  // Party walls: a side that mostly touches a neighbour gets a firewall instead of a slope.
  if (wantParty) {
    const party = gable.map((w) => w.slice());
    let anyParty = false;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const n = ring.length >> 1;
      const fl = flags[r];
      if (!fl) continue;
      for (const s of sides[r]) {
        let shared = 0;
        for (let q = 0; q < s.count; q++) {
          const k = (s.start + q) % n;
          if (fl[k] & PARTY) {
            const k1 = (k + 1) % n;
            shared += Math.hypot(ring[2 * k1] - ring[2 * k], ring[2 * k1 + 1] - ring[2 * k + 1]);
          }
        }
        if (shared >= 0.6 * s.len) {
          for (let q = 0; q < s.count; q++) party[r][(s.start + q) % n] = 0;
          anyParty = true;
        }
      }
    }
    if (anyParty) {
      let moving = 0;
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        const n = ring.length >> 1;
        for (let k = 0; k < n; k++) {
          if (party[r][k] > 0) {
            const k1 = (k + 1) % n;
            moving += Math.hypot(ring[2 * k1] - ring[2 * k], ring[2 * k1 + 1] - ring[2 * k + 1]);
          }
        }
      }
      if (moving >= 0.3 * perimeter) plans.push({ name: 'skeleton', weights: party, party: true });
    }
  }
  if (anyGable) plans.push({ name: plans.length ? 'skeleton-plain' : 'skeleton', weights: gable });
  plans.push({ name: plans.length ? 'skeleton-hipped' : 'skeleton', weights: undefined });
  return plans;
}

/**
 * Height as a fraction of `rh` for a time fraction, per section.
 * With `flatPitch` > 0 a linear section that would be flatter than `MIN_PITCH` rises at `flatPitch` instead and
 * ends in a flat top at `rh` (`flatAt`: the time fraction where the flat top begins).
 */
function sectionOf(name, tmax, detail, rh = 0, flatPitch = 0) {
  if (name === 'mansard') {
    const t1 = Math.min(0.35, 1.5 / tmax);
    return {
      levels: [t1 * tmax],
      breakAt: t1,
      f: (x) => (x <= t1 ? (x / t1) * 0.65 : 0.65 + ((x - t1) / (1 - t1)) * 0.35),
    };
  }
  if (name === 'round') {
    const cuts = detail ? [0.06, 0.16, 0.3, 0.48, 0.72] : [0.15, 0.45];
    return { levels: cuts.map((c) => c * tmax), f: (x) => Math.sqrt(Math.max(0, 1 - (1 - x) * (1 - x))) };
  }
  if (flatPitch > 0 && rh > 0 && rh / tmax < MIN_PITCH) {
    const t1 = Math.min(tmax, rh / flatPitch);
    const flatAt = t1 / tmax;
    return { levels: [t1], flatAt, f: (x) => (x >= flatAt ? 1 : x / flatAt) };
  }
  return { levels: [], f: (x) => x };
}

/**
 * A face whose outline has a vertex in the middle of a straight stretch (where a neighbouring face ends) can be
 * triangulated with a zero-area triangle A-B-C along that stretch. Replace it and the triangle across its long
 * side A-C (apex D) by A-B-D and B-C-D: same outline, same edges on the outside, no sliver.
 * @param {number[]} pts flat 2D points of the face @param {number[]} tris vertex indices, modified in place
 */
function flipSlivers(pts, tris) {
  const area2 = (a, b, c) => (pts[2 * b] - pts[2 * a]) * (pts[2 * c + 1] - pts[2 * a + 1]) - (pts[2 * b + 1] - pts[2 * a + 1]) * (pts[2 * c] - pts[2 * a]);
  const d2 = (a, b) => (pts[2 * a] - pts[2 * b]) ** 2 + (pts[2 * a + 1] - pts[2 * b + 1]) ** 2;
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < tris.length; i += 3) {
      const v = [tris[i], tris[i + 1], tris[i + 2]];
      if (Math.abs(area2(v[0], v[1], v[2])) > 1e-9) continue;
      // the longest side is A-C, the remaining vertex B lies on it
      let k = 0;
      let best = -1;
      for (let q = 0; q < 3; q++) {
        const l = d2(v[q], v[(q + 1) % 3]);
        if (l > best) {
          best = l;
          k = q;
        }
      }
      const a = v[k];
      const c = v[(k + 1) % 3];
      const b = v[(k + 2) % 3];
      if (best < 1e-18) continue;
      // the neighbour across A-C has the directed edge C -> A
      for (let j = 0; j < tris.length; j += 3) {
        if (j === i) continue;
        for (let q = 0; q < 3; q++) {
          if (tris[j + q] !== c || tris[j + ((q + 1) % 3)] !== a) continue;
          const d = tris[j + ((q + 2) % 3)];
          if (area2(a, b, d) * area2(b, c, d) <= 0) continue; // would fold over
          // degenerate (a, c, b) + neighbour (c, a, d)  ->  (a, d, b) + (d, c, b), keeping the neighbour's winding
          tris[i] = a;
          tris[i + 1] = d;
          tris[i + 2] = b;
          tris[j] = d;
          tris[j + 1] = c;
          tris[j + 2] = b;
          changed = true;
          q = 3;
          j = tris.length;
        }
      }
    }
    if (!changed) break;
  }
}

/**
 * Triangulate the faces of a skeleton and lift them with the section function.
 * @returns {boolean} false when a face cannot be triangulated
 */
function fromSkeleton(sk, rh, sectionName, detail, out, flatPitch = 0) {
  const tmax = sk.tmax;
  const section = sectionOf(sectionName, tmax, detail, rh, flatPitch);
  let roof = [];
  let wall = [];
  const pts = [];
  const ids = [];
  for (let f = 0; f < sk.faces.length; f++) {
    const face = sk.faces[f];
    if (!face) continue;
    const e = sk.edges[f];
    // The face in its own plane: distance along the edge, time.
    pts.length = 0;
    ids.length = 0;
    for (let i = 0; i < face.length; i++) {
      const node = face[i];
      const a = (sk.x[node] - e.ax) * e.dx + (sk.y[node] - e.ay) * e.dy;
      const t = sk.t[node];
      const m = pts.length;
      if (m >= 2 && Math.abs(pts[m - 2] - a) < 1e-7 && Math.abs(pts[m - 1] - t) < 1e-9) continue;
      pts.push(a, t);
      ids.push(node);
    }
    while (ids.length > 3 && Math.abs(pts[0] - pts[pts.length - 2]) < 1e-7 && Math.abs(pts[1] - pts[pts.length - 1]) < 1e-9) {
      pts.length -= 2;
      ids.length -= 1;
    }
    if (ids.length < 3) continue;
    const { tris } = triangulate([pts]);
    flipSlivers(pts, tris);
    const steep = e.w === 0;
    for (let i = 0; i < tris.length; i++) {
      const q = tris[i];
      const node = ids[q];
      if (steep) wall.push(sk.x[node], sk.y[node], sk.t[node], f, pts[2 * q]);
      else roof.push(sk.x[node], sk.y[node], sk.t[node], pts[2 * q], e.w);
    }
  }
  if (roof.length === 0) return false;
  roof = clipTrianglesByLevels(roof, ROOF_STRIDE, 2, section.levels);
  wall = clipTrianglesByLevels(wall, ROOF_STRIDE, 2, section.levels);
  for (let i = 0; i < roof.length; i += ROOF_STRIDE) {
    const t = roof[i + 2];
    const h = rh * section.f(t / tmax);
    roof[i + 2] = h;
    roof[i + 4] = Math.hypot(t * roof[i + 4], h); // distance up the slope
  }
  for (let i = 0; i < wall.length; i += ROOF_STRIDE) wall[i + 2] = rh * section.f(wall[i + 2] / tmax);
  for (let i = 0; i < roof.length; i++) if (!Number.isFinite(roof[i])) return false;
  for (let i = 0; i < wall.length; i++) if (!Number.isFinite(wall[i])) return false;
  for (let i = 0; i < roof.length; i++) out.roof.push(roof[i]);
  for (let i = 0; i < wall.length; i++) out.wall.push(wall[i]);
  describeSkeleton(sk, rh, section, out);
  return true;
}

/**
 * Creases and eaves of a skeleton roof (`RoofResult.lines`, `RoofResult.eaves`).
 * Every arc of the skeleton separates two faces. Seen from a sloped face (its outline runs counter-clockwise,
 * so the face is on the left of each of its arcs), the roof falls away from the arc when the face's uphill
 * direction points to the right of it: a ridge or a hip. When it points to the left the arc is a valley. An
 * arc between a sloped face and a standing one (a gable end, a firewall) is a verge.
 */
function describeSkeleton(sk, rh, section, out) {
  const tmax = sk.tmax;
  const hOf = (t) => rh * section.f(t / tmax);
  const levels = section.levels;
  const flatT = section.flatAt > 0 ? section.flatAt * tmax : Infinity;
  const arcs = new Map();
  for (let f = 0; f < sk.faces.length; f++) {
    const face = sk.faces[f];
    if (!face) continue;
    const e = sk.edges[f];
    if (e.w > 0) {
      let run = 0;
      for (let i = 2; i < face.length; i++) {
        const d = (sk.x[face[i]] - e.ax) * e.nx + (sk.y[face[i]] - e.ay) * e.ny;
        if (d > run) run = d;
      }
      const eps = 0.02 * tmax;
      out.eaves.push(f, e.ax, e.ay, e.ax + e.dx * e.len, e.ay + e.dy * e.len, hOf(eps) / (eps * e.w), run, 0);
    }
    for (let i = 1; i < face.length; i++) {
      const p = face[i];
      const q = face[(i + 1) % face.length];
      if (p === q) continue;
      const key = p < q ? p * 1048576 + q : q * 1048576 + p;
      const have = arcs.get(key);
      if (have) have.g = f;
      else arcs.set(key, { p, q, f, g: -1 });
    }
  }
  for (const arc of arcs.values()) {
    if (arc.g < 0) continue;
    let { p, q } = arc;
    let f = arc.f;
    let g = arc.g;
    const sloped = sk.edges[f].w > 0;
    if (!sloped && !(sk.edges[g].w > 0)) continue; // two standing faces: the corner of two walls
    if (!sloped) {
      // look at the arc from the sloped side: there it runs the other way
      const t = p;
      p = q;
      q = t;
      f = arc.g;
      g = arc.f;
    }
    const dx = sk.x[q] - sk.x[p];
    const dy = sk.y[q] - sk.y[p];
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    let kind;
    let edge = f;
    if (!(sk.edges[g].w > 0)) {
      kind = LINE_VERGE;
      edge = g;
    } else {
      const e = sk.edges[f];
      const s = (e.nx * -dy + e.ny * dx) / len; // uphill direction of f against the left normal of p -> q
      if (s > 0.02) kind = LINE_VALLEY;
      else if (s < -0.02) kind = Math.abs(hOf(sk.t[p]) - hOf(sk.t[q])) < 0.03 ? LINE_RIDGE : LINE_HIP;
      else continue; // the two faces lie in one plane
    }
    // A broken or curved section bends the line where the section bends.
    let t0 = sk.t[p];
    let x0 = sk.x[p];
    let y0 = sk.y[p];
    const t1 = sk.t[q];
    const cuts = [];
    for (let i = 0; i < levels.length; i++) {
      const L = levels[i];
      if ((L > t0 + 1e-7 && L < t1 - 1e-7) || (L < t0 - 1e-7 && L > t1 + 1e-7)) cuts.push(L);
    }
    if (t1 < t0) cuts.reverse();
    cuts.push(t1);
    for (let i = 0; i < cuts.length; i++) {
      const L = cuts[i];
      const k = i === cuts.length - 1 ? 1 : (L - sk.t[p]) / (t1 - sk.t[p]);
      const x1 = sk.x[p] + dx * k;
      const y1 = sk.y[p] + dy * k;
      // on a flat top only the ridge stays (stacks stand along it); hips and valleys are no creases there
      const onFlat = t0 >= flatT - 1e-7 && L >= flatT - 1e-7;
      if (!onFlat || kind === LINE_RIDGE || kind === LINE_VERGE) out.lines.push(kind, x0, y0, hOf(t0), x1, y1, hOf(L), edge);
      t0 = L;
      x0 = x1;
      y0 = y1;
    }
  }
  out.tmax = tmax;
  out.pitch = section.levels.length === 0 ? rh / tmax : 0;
  if (section.flatAt > 0) {
    out.pitch = rh / (section.flatAt * tmax);
    out.flatTop = true;
  }
  if (section.breakAt > 0) {
    out.breakH = hOf(section.breakAt * tmax);
    out.pitch = (rh - out.breakH) / (tmax * (1 - section.breakAt)); // the upper slope
  }
}

/* ------------------------------------------------------------------------------------------- fallbacks */

const SCALE = 1000; // clipper works on integers: millimetres

/** A frustum: the outline at the eaves, an inset copy of it at `rh`, a flat top. */
function inset(rings, rh, area, out) {
  let perimeter = 0;
  const paths = rings.map((ring) => {
    const path = [];
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      perimeter += Math.hypot(ring[i] - ring[j], ring[i + 1] - ring[j + 1]);
      path.push({ X: Math.round(ring[i] * SCALE), Y: Math.round(ring[i + 1] * SCALE) });
    }
    return path;
  });
  let d = (0.8 * area) / perimeter;
  let top = null;
  for (let attempt = 0; attempt < 4 && !top; attempt++, d /= 2) {
    if (d < 0.05) break;
    try {
      const co = new ClipperLib.ClipperOffset(4, 250);
      co.AddPaths(paths, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
      const tree = new ClipperLib.PolyTree();
      co.Execute(tree, -d * SCALE);
      const ex = ClipperLib.JS.PolyTreeToExPolygons(tree);
      if (ex.length > 0) top = ex;
    } catch {
      return false;
    }
  }
  if (!top) return false;
  const high = new Set();
  const topPaths = [];
  for (const ex of top) {
    for (const path of [ex.outer, ...ex.holes]) {
      topPaths.push(path);
      for (const p of path) high.add(p.X + ',' + p.Y);
    }
  }
  let band;
  try {
    const c = new ClipperLib.Clipper();
    c.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
    c.AddPaths(topPaths, ClipperLib.PolyType.ptClip, true);
    const tree = new ClipperLib.PolyTree();
    c.Execute(ClipperLib.ClipType.ctDifference, tree, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftEvenOdd);
    band = ClipperLib.JS.PolyTreeToExPolygons(tree);
  } catch {
    return false;
  }
  const emit = (ex, heightOf) => {
    const rs = [ex.outer, ...ex.holes].map((path) => {
      const r = [];
      for (const p of path) r.push(p.X, p.Y);
      return r;
    });
    const { verts, tris } = triangulate(rs);
    for (let i = 0; i < tris.length; i++) {
      const k = tris[i] * 2;
      const x = verts[k] / SCALE;
      const y = verts[k + 1] / SCALE;
      out.roof.push(x, y, heightOf(verts[k], verts[k + 1]), x, y);
    }
  };
  for (const ex of band) emit(ex, (X, Y) => (high.has(X + ',' + Y) ? rh : 0));
  for (const ex of top) emit(ex, () => rh);
  return out.roof.length > 0;
}

/** Last resort: the walls continue up to `rh` and the top is flat. */
function box(rings, rh, out) {
  flat(rings, rh, out);
  let base = 0;
  for (const ring of rings) {
    const n = ring.length >> 1;
    wallBand(ring, base, new Array(n).fill(rh), out);
    base += n;
  }
}
