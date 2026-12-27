/**
 * Geometry of the draw spans (pure: no three.js; used by the tile builder and the leaf builder in workers, by the
 * runtime and by the tests).
 *
 * `cityDraw().spans` of schedule.js says where the lifting part of each bridge is in the world. This module adds what
 * the builders need to cut that part out of the fixed deck and to rebuild it as leaves that agree with the fixed
 * deck to the centimetre when they are down:
 *
 * - `cityDraw().decks`: per bridge, the baked deck the span lies on: its profile (`L`, `rise`, `ramp` of the BridgePiece
 *   and its thickness `th`), the stations of the two ends of the span along the baked axis (`at`, in the order of
 *   the spans: x0/z0 first), the half-widths of the deck left and right of the baked axis (`side`), the stretch
 *   of the axis over water (`wet`) and the piers standing in it (`piers`, station ranges). With these every tile of
 *   a long bridge lays out the same spans and piers (the shore field alone gave different answers per tile).
 *   Like the spans they belong to the bake: tests/drawbridges.test.js checks them against the tiles.
 * - `drawLeaves(name)`: the leaves of a bridge as frames: pivot point, direction, length, the deck surface along
 *   the leaf. A leaf turns about a horizontal axis across the bridge through its pivot point, which lies ON THE
 *   DECK SURFACE at the river face of the pier [E: real trunnions sit lower and further back, with a curved joint;
 *   an axis at the surface needs no joint flap and nothing passes through the fixed deck]. Behind the axis the
 *   leaf has a short tail of roadway (`tail`) that swings down into the pit of the pier.
 * - `leafPoint`, `leafHeightAt`, `leafOf`: where a point of a leaf is at an angle, the height of the raised deck
 *   over a plan point, and which leaf a plan point belongs to. The drawn leaf, the ground, the collision and the
 *   shader that carries foreign things (markings, wires, railings) all use this one description.
 *
 * Leaf coordinates: `a` metres from the pivot towards the free end (negative on the tail), `h` metres above the
 * pivot axis, `c` metres to the right of the direction of the leaf as seen on the map. World = P + u a + Y h + k c with
 * u = (dx, 0, dz) and k = (-dz, 0, dx); raising by `t` radians maps (a, h) to (a cos t - h sin t, a sin t + h cos t).
 */
import { cityDraw, drawSpan, raisedAngle } from './schedule.js';
import { deckProfile } from '../bridges.js';

/** Roadway behind the pivot axis that belongs to the leaf and goes down into the pit, metres [E]. */
export const TAIL = 3.2;
/** Depth of the pit under the tail below the deck, metres [E]. */
export const PIT_DEPTH = 4.2;
/** Depth of the steel of a leaf at its root and at its free end, metres [E]: a haunched girder. */
export const ROOT_DEPTH = 3.4;
export const TOE_DEPTH = 1.05;
/** How far before the pivot the barrier stands, metres [E]. */
export const BARRIER_AHEAD = 14;

/**
 * The entry of `cityDraw().decks` a BridgePiece is, or null: the piece must carry the name and be the main deck (the
 * side ramps of Liteyny and Bolsheokhtinsky bridges share the name but not the length).
 * @param {{n?: string, L?: number, of?: number}} piece
 */
export function drawDeck(piece) {
  if (!piece || !piece.n) return null;
  const d = cityDraw().decks[piece.n];
  if (!d || piece.of !== undefined) return null;
  if (piece.L > 0 && Math.abs(piece.L - d.L) > 3) return null;
  return d;
}

/**
 * @typedef {Object} Leaf
 * @property {string} name bridge @property {number} k index of the leaf on its bridge (0 or 1)
 * @property {number} px @property {number} py @property {number} pz pivot point, world metres (py: deck surface)
 * @property {number} dx @property {number} dz unit direction from the pivot to the free end, world x/z
 * @property {number} len length from the pivot to the free end @property {number} hw half-width
 * @property {number} tail roadway behind the pivot that goes down into the pit
 * @property {number} s0 station of the pivot on the baked axis @property {number} sd +1 or -1: stations per metre of `a`
 * @property {number} off the leaf's axis lies this far left of the baked axis (metres, signed in baked terms)
 * @property {number} flip signed distance left of the baked axis of a leaf point = `off + flip * c`
 * @property {{L: number, rise: number, ramp: number}} deck profile of the baked deck @property {number} th
 * @property {number} pier thickness of the pier behind the pivot
 * @property {number} root depth of the steel at the root (less where the deck is low over the water)
 */

const cache = new Map();
let cached = null; // the tables the cache was filled from

/**
 * The leaves of a bridge (frozen, cached).
 * @param {string} name `BridgePiece.n`
 * @param {number} [curb] kerb height of the city
 * @returns {Leaf[]} empty for a bridge that does not open
 */
export function drawLeaves(name, curb = 0.15, waterLevel = -2.6) {
  const city = cityDraw();
  if (cached !== city) {
    cache.clear();
    cached = city;
  }
  const key = `${name}|${curb}|${waterLevel}`;
  let out = cache.get(key);
  if (out) return out;
  out = [];
  const sp = drawSpan(name);
  const d = cityDraw().decks[name];
  if (sp && d) {
    const len = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0);
    const ux = (sp.x1 - sp.x0) / len;
    const uz = (sp.z1 - sp.z0) / len;
    const sd = Math.sign(d.at[1] - d.at[0]) || 1;
    const deck = { L: d.L, rise: d.rise, ramp: d.ramp };
    const off = (d.side[0] - d.side[1]) / 2;
    const make = (k, x, z, dx, dz, l, s0, dir, pier) => {
      const py = deckProfile(deck, s0, curb);
      return Object.freeze({
        name,
        k,
        px: x,
        py,
        pz: z,
        dx,
        dz,
        len: l,
        hw: sp.hw,
        tail: Math.max(0, Math.min(TAIL, pier - 2.6)),
        s0,
        sd: dir,
        off,
        flip: -dir,
        deck,
        th: d.th,
        pier,
        root: Math.max(TOE_DEPTH + 0.4, Math.min(ROOT_DEPTH, d.th + 1.4, py - waterLevel - 1)),
      });
    };
    if (sp.leaves === 2) {
      out.push(make(0, sp.x0, sp.z0, ux, uz, len / 2, d.at[0], sd, sp.piers[0]));
      out.push(make(1, sp.x1, sp.z1, -ux, -uz, len / 2, d.at[1], -sd, sp.piers[1]));
    } else {
      out.push(make(0, sp.x0, sp.z0, ux, uz, len, d.at[0], sd, sp.piers[0]));
    }
  }
  Object.freeze(out);
  cache.set(key, out);
  return out;
}

/** Every leaf of the city, in the order of `cityDraw().spans`. @returns {Leaf[]} */
export function allLeaves(curb = 0.15, waterLevel = -2.6) {
  const out = [];
  for (const sp of cityDraw().spans) for (const l of drawLeaves(sp.name, curb, waterLevel)) out.push(l);
  return out;
}

/**
 * Height of the deck surface of a leaf above its pivot axis when it is down, at `a` metres from the pivot.
 * @param {Leaf} leaf @param {number} a @param {number} [curb]
 */
export function leafRest(leaf, a, curb = 0.15) {
  return deckProfile(leaf.deck, leaf.s0 + leaf.sd * a, curb) - leaf.py;
}

/**
 * Depth of the steel under the deck surface at `a` metres from the pivot: deep at the root, shallow at the free
 * end, along a quarter-ellipse like the arches of the fixed spans (0.6 under the tail).
 * @param {Leaf} leaf @param {number} a
 */
export function leafDepth(leaf, a) {
  if (a < 0) return 0.6;
  const t = Math.min(1, a / leaf.len);
  return TOE_DEPTH + (leaf.root - TOE_DEPTH) * (1 - Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))));
}

/**
 * World position of a leaf point at an angle.
 * @param {Leaf} leaf @param {number} a @param {number} h @param {number} c @param {number} angle radians
 * @param {{x: number, y: number, z: number}} out
 */
export function leafPoint(leaf, a, h, c, angle, out) {
  const cs = Math.cos(angle);
  const sn = Math.sin(angle);
  const a2 = a * cs - h * sn;
  const h2 = a * sn + h * cs;
  out.x = leaf.px + leaf.dx * a2 - leaf.dz * c;
  out.y = leaf.py + h2;
  out.z = leaf.pz + leaf.dz * a2 + leaf.dx * c;
  return out;
}

/**
 * Leaf coordinates of a world plan point: `a` along the leaf from the pivot, `c` to its right.
 * @param {Leaf} leaf @param {number} x @param {number} z @param {{a: number, c: number}} out
 */
export function leafPlan(leaf, x, z, out) {
  const rx = x - leaf.px;
  const rz = z - leaf.pz;
  out.a = rx * leaf.dx + rz * leaf.dz;
  out.c = -rx * leaf.dz + rz * leaf.dx;
  return out;
}

const _pl = { a: 0, c: 0 };

/**
 * World y of the deck surface of a raised leaf over a world plan point, or -Infinity when the leaf is not over
 * it. The surface is taken as the chord from the pivot at the slope of the rest profile (the hump of the deck is
 * under 0.7 m over a leaf), which is what the drawn leaf and the walkable triangles follow too.
 * @param {Leaf} leaf @param {number} x @param {number} z @param {number} angle radians (0..)
 * @param {number} [curb]
 */
export function leafHeightAt(leaf, x, z, angle, curb = 0.15) {
  leafPlan(leaf, x, z, _pl);
  if (Math.abs(_pl.c) > leaf.hw) return -Infinity;
  const cs = Math.cos(angle);
  const sn = Math.sin(angle);
  // a point of the surface at leaf distance q is at plan distance q cos - r(q) sin: solve for q by iteration
  let q = _pl.a / Math.max(0.05, cs);
  for (let it = 0; it < 4; it++) {
    const r = leafRest(leaf, q, curb);
    q = (_pl.a + r * sn) / Math.max(0.05, cs);
  }
  if (q < -leaf.tail || q > leaf.len) return -Infinity;
  return leaf.py + q * sn + leafRest(leaf, q, curb) * cs;
}

/**
 * The plan rectangle a leaf covers when it is down, as four world corners (x, z pairs): from the end of the tail
 * to the free end, the full width. `grow` widens it on every side.
 * @param {Leaf} leaf @param {number} [grow]
 * @returns {number[]} `[x0, z0, x1, z1, x2, z2, x3, z3]`
 */
export function leafRect(leaf, grow = 0) {
  const a0 = -leaf.tail - grow;
  const a1 = leaf.len + grow;
  const w = leaf.hw + grow;
  const P = (a, c) => [leaf.px + leaf.dx * a - leaf.dz * c, leaf.pz + leaf.dz * a + leaf.dx * c];
  return [...P(a0, -w), ...P(a1, -w), ...P(a1, w), ...P(a0, w)];
}

/** Angle of a leaf (radians) for an opening 0..1. @param {number} opening @param {string} [name] bridge */
export function leafAngle(opening, name) {
  return raisedAngle(name) * Math.max(0, Math.min(1, opening));
}
