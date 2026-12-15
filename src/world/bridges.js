/**
 * The bridge deck profile, shared by everything that stands, drives or is drawn on a bridge
 * (docs/data-format.md, BridgePiece). DOM-free: safe to import in workers.
 *
 * ```js
 * import { deckHeightAt, deckProfile } from '../world/bridges.js';
 * const y = deckHeightAt(piece, e, n, ctx.city.curbHeight);   // planar metres -> world y of the deck surface
 * ```
 * To find out whether a world point is on a deck at all (and get its height in one go), ask
 * `ctx.world.ground.surfaceAt(x, z, y)`.
 */
import { bridgeDeckHeight, clamp, smoothstep, closestOnPolyline, polylineLength } from '../core/geo.js';

/**
 * Height of the deck surface at a distance along the bridge axis.
 * @param {{L: number, rise: number, ramp: number}} bridge shared bridge parameters (any BridgePiece)
 * @param {number} s metres along the axis from its first point
 * @param {number} curbHeight `ctx.city.curbHeight`
 * @returns {number} world y
 */
export function deckProfile(bridge, s, curbHeight) {
  if (!(bridge.L > 0)) return curbHeight;
  const t = clamp(s / bridge.L, 0, 1);
  return curbHeight + bridge.rise * smoothstep(0, bridge.ramp, Math.min(t, 1 - t));
}

/**
 * Height of the deck surface at a planar point: the point is projected onto the axis, then `deckProfile`.
 * @param {{ax: ArrayLike<number>, L?: number, rise: number, ramp: number}} bridge BridgePiece; `ax` in absolute
 *   planar metres
 * @param {number} e planar east (world x)
 * @param {number} n planar north (world -z)
 * @param {number} curbHeight
 * @returns {number} world y
 */
export function deckHeightAt(bridge, e, n, curbHeight) {
  return bridgeDeckHeight(bridge, e, n, curbHeight);
}

const _hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };

/**
 * Distance along the axis of the point of the axis nearest to a planar point, and the distance to it.
 * @param {{ax: ArrayLike<number>}} bridge
 * @param {number} e @param {number} n
 * @param {{s: number, d: number}} [out]
 * @returns {{s: number, d: number}}
 */
export function deckStation(bridge, e, n, out = { s: 0, d: 0 }) {
  closestOnPolyline(e, n, bridge.ax, _hit);
  out.s = _hit.s;
  out.d = _hit.d;
  return out;
}

/**
 * Slope of the deck along the axis (dy / ds) at a distance along the axis: positive while climbing from the
 * first end. Vehicles use it to pitch.
 * @param {{L: number, rise: number, ramp: number}} bridge
 * @param {number} s
 * @returns {number}
 */
export function deckSlope(bridge, s) {
  const L = bridge.L;
  if (!(L > 0) || !(bridge.ramp > 0)) return 0;
  const t = clamp(s / L, 0, 1);
  const m = Math.min(t, 1 - t);
  if (m >= bridge.ramp) return 0;
  const x = m / bridge.ramp;
  const d = (6 * x * (1 - x) * bridge.rise) / (bridge.ramp * L);
  return t <= 0.5 ? d : -d;
}

/** Axis length of a bridge (its `L`, or measured from `ax` when missing). */
export function deckLength(bridge) {
  return bridge.L > 0 ? bridge.L : polylineLength(bridge.ax);
}
