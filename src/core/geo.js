/**
 * Geometry and geography helpers shared by the main thread and the workers.
 *
 * This module has no dependencies (no three.js), so it is cheap to import anywhere, including worker tasks and
 * node tests. "Planar" means metres east/north of the city origin (e, n); "world" means three.js space
 * (x, y, z) = (e, up, -n). Bearings and yaws are compass angles: 0 = north (-Z), 90 degrees = east (+X).
 */

export const EARTH_RADIUS = 6378137;
export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const TAU = Math.PI * 2;

/* ------------------------------------------------------------------------------------------------ scalars */

/** @param {number} x @param {number} lo @param {number} hi @returns {number} */
export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

/** @param {number} a @param {number} b @param {number} t @returns {number} */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * GLSL smoothstep. When `a === b` it degenerates to a step at `a` (x > a gives 1).
 * @param {number} a @param {number} b @param {number} x @returns {number}
 */
export function smoothstep(a, b, x) {
  if (a === b) return x > a ? 1 : 0;
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential approach factor: `value += (target - value) * damp(rate, dt)`. */
export function damp(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

/** Wrap an angle in radians to (-PI, PI]. */
export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a <= 0) a += TAU;
  return a - Math.PI;
}

/** Wrap degrees to [0, 360). */
export function wrapDeg(d) {
  d %= 360;
  return d < 0 ? d + 360 : d;
}

/* --------------------------------------------------------------------------------------------- projection */

/**
 * @typedef {Object} Projection
 * @property {number} lat0
 * @property {number} lon0
 * @property {number} kE metres per degree of longitude at lat0
 * @property {number} kN metres per degree of latitude
 * @property {(lat: number, lon: number, out?: {e: number, n: number}) => {e: number, n: number}} project
 * @property {(e: number, n: number, out?: {lat: number, lon: number}) => {lat: number, lon: number}} unproject
 */

/**
 * The local projection of docs/data-format.md:
 * `e = R cos(lat0) (lon - lon0) PI/180`, `n = R (lat - lat0) PI/180`.
 * @param {number} lat0 origin latitude, degrees
 * @param {number} lon0 origin longitude, degrees
 * @returns {Projection}
 */
export function createProjection(lat0, lon0) {
  const kN = EARTH_RADIUS * DEG2RAD;
  const kE = EARTH_RADIUS * Math.cos(lat0 * DEG2RAD) * DEG2RAD;
  return {
    lat0,
    lon0,
    kE,
    kN,
    project(lat, lon, out = { e: 0, n: 0 }) {
      out.e = (lon - lon0) * kE;
      out.n = (lat - lat0) * kN;
      return out;
    },
    unproject(e, n, out = { lat: 0, lon: 0 }) {
      out.lat = lat0 + n / kN;
      out.lon = lon0 + e / kE;
      return out;
    },
  };
}

/** Great-circle distance in metres. */
export function haversine(lat1, lon1, lat2, lon2) {
  const p1 = lat1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const dp = p2 - p1;
  const dl = (lon2 - lon1) * DEG2RAD;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ------------------------------------------------------------------------------------------ tiles, chunks */

/** Key of a tile or a chunk: `"<i>_<j>"` (both may be negative). */
export function tileKey(i, j) {
  return i + '_' + j;
}

/**
 * Parse `"<i>_<j>"`.
 * @param {string} key
 * @param {{i: number, j: number}} [out]
 * @returns {{i: number, j: number}}
 */
export function parseTileKey(key, out = { i: 0, j: 0 }) {
  const k = key.indexOf('_');
  out.i = parseInt(key.slice(0, k), 10);
  out.j = parseInt(key.slice(k + 1), 10);
  return out;
}

/** Index of the tile (or any grid cell) that contains coordinate `v` for cell size `size`. */
export function gridIndex(v, size) {
  return Math.floor(v / size);
}

/* ------------------------------------------------------------------------------------------------ bearings */

/**
 * Unit world-space direction of a compass bearing: 0 = north (-Z), 90 = east (+X).
 * @param {number} deg
 * @param {{x: number, z: number}} [out]
 */
export function bearingToVector(deg, out = { x: 0, z: 0 }) {
  const r = deg * DEG2RAD;
  out.x = Math.sin(r);
  out.z = -Math.cos(r);
  return out;
}

/** Compass bearing in degrees [0, 360) of a world-space direction (x east, z south). */
export function vectorToBearing(x, z) {
  return wrapDeg(Math.atan2(x, -z) * RAD2DEG);
}

/** Compass bearing in degrees of a planar direction (de east, dn north). */
export function planarBearing(de, dn) {
  return wrapDeg(Math.atan2(de, dn) * RAD2DEG);
}

/* ---------------------------------------------------------------------------------- rings and polylines */

/**
 * Signed area of a flat ring `[x0, y0, x1, y1, ...]` (not closed). Positive when counter-clockwise in a
 * y-up (east/north) frame.
 * @param {ArrayLike<number>} ring
 */
export function ringArea(ring) {
  const n = ring.length;
  let a = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  }
  return a / 2;
}

/**
 * Centroid of a flat ring (area weighted). Falls back to the vertex average for degenerate rings.
 * @param {ArrayLike<number>} ring
 * @param {{x: number, y: number}} [out]
 */
export function ringCentroid(ring, out = { x: 0, y: 0 }) {
  const n = ring.length;
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const f = ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    a += f;
    cx += (ring[j] + ring[i]) * f;
    cy += (ring[j + 1] + ring[i + 1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    cx = 0;
    cy = 0;
    for (let i = 0; i < n; i += 2) {
      cx += ring[i];
      cy += ring[i + 1];
    }
    out.x = cx / (n / 2);
    out.y = cy / (n / 2);
    return out;
  }
  out.x = cx / (3 * a);
  out.y = cy / (3 * a);
  return out;
}

/** Bounding box of a flat coordinate array. @returns {{minX: number, minY: number, maxX: number, maxY: number}} */
export function ringBounds(ring, out = { minX: 0, minY: 0, maxX: 0, maxY: 0 }) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i];
    const y = ring[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  out.minX = minX;
  out.minY = minY;
  out.maxX = maxX;
  out.maxY = maxY;
  return out;
}

/** Even-odd point-in-ring test for a flat ring. */
export function pointInRing(x, y, ring) {
  const n = ring.length;
  let inside = false;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = ring[i];
    const yi = ring[i + 1];
    const xj = ring[j];
    const yj = ring[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Point-in-polygon for the data-format Polygon (array of rings: outer first, then holes).
 * @param {number} x @param {number} y @param {ArrayLike<number>[]} polygon
 */
export function pointInPolygon(x, y, polygon) {
  if (!pointInRing(x, y, polygon[0])) return false;
  for (let k = 1; k < polygon.length; k++) {
    if (pointInRing(x, y, polygon[k])) return false;
  }
  return true;
}

/** Squared distance from point (px, py) to segment (ax, ay)-(bx, by). */
export function distSqToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px;
  const qy = ay + dy * t - py;
  return qx * qx + qy * qy;
}

/** Length of a flat polyline `[x0, y0, x1, y1, ...]`. */
export function polylineLength(pl) {
  let len = 0;
  for (let i = 2; i < pl.length; i += 2) {
    len += Math.hypot(pl[i] - pl[i - 2], pl[i + 1] - pl[i - 1]);
  }
  return len;
}

/**
 * @typedef {Object} PolylineHit
 * @property {number} s distance along the polyline to the closest point
 * @property {number} d distance from the query point to the closest point
 * @property {number} x closest point
 * @property {number} y closest point
 * @property {number} seg index of the segment (0 = between vertex 0 and 1)
 * @property {number} t parameter inside the segment, 0..1
 */

/**
 * Closest point of a flat polyline to (px, py).
 * @param {number} px @param {number} py @param {ArrayLike<number>} pl
 * @param {PolylineHit} [out]
 * @returns {PolylineHit}
 */
export function closestOnPolyline(px, py, pl, out = { s: 0, d: Infinity, x: 0, y: 0, seg: 0, t: 0 }) {
  let best = Infinity;
  let acc = 0;
  out.s = 0;
  out.x = pl[0];
  out.y = pl[1];
  out.seg = 0;
  out.t = 0;
  if (pl.length === 2) best = (px - pl[0]) ** 2 + (py - pl[1]) ** 2;
  for (let i = 2; i < pl.length; i += 2) {
    const ax = pl[i - 2];
    const ay = pl[i - 1];
    const dx = pl[i] - ax;
    const dy = pl[i + 1] - ay;
    const l2 = dx * dx + dy * dy;
    const len = Math.sqrt(l2);
    let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d2 = (qx - px) ** 2 + (qy - py) ** 2;
    if (d2 < best) {
      best = d2;
      out.s = acc + len * t;
      out.x = qx;
      out.y = qy;
      out.seg = i / 2 - 1;
      out.t = t;
    }
    acc += len;
  }
  out.d = Math.sqrt(best);
  return out;
}

/**
 * Point and unit tangent at distance `s` along a flat polyline (clamped to its ends).
 * @param {ArrayLike<number>} pl @param {number} s
 * @param {{x: number, y: number, dx: number, dy: number}} [out]
 */
export function pointAtPolyline(pl, s, out = { x: 0, y: 0, dx: 1, dy: 0 }) {
  let acc = 0;
  const last = pl.length - 2;
  for (let i = 2; i <= last; i += 2) {
    const ax = pl[i - 2];
    const ay = pl[i - 1];
    const dx = pl[i] - ax;
    const dy = pl[i + 1] - ay;
    const len = Math.hypot(dx, dy);
    if (len === 0) continue;
    if (s <= acc + len || i === last) {
      const t = clamp((s - acc) / len, 0, 1);
      out.x = ax + dx * t;
      out.y = ay + dy * t;
      out.dx = dx / len;
      out.dy = dy / len;
      return out;
    }
    acc += len;
  }
  out.x = pl[0];
  out.y = pl[1];
  out.dx = 1;
  out.dy = 0;
  return out;
}

/* ----------------------------------------------------------------------------------------------- bridges */

const _hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };

/**
 * Height of a bridge deck surface at a planar point, exactly as defined in docs/data-format.md
 * (BridgePiece): project the point onto the axis, `t = s / L` clamped, and
 * `y = curbHeight + rise * smoothstep(0, ramp, min(t, 1 - t))`.
 * Everything that stands or moves on a bridge must use this one function.
 * @param {{ax: ArrayLike<number>, L?: number, rise: number, ramp: number}} bridge BridgePiece (or any object
 *   with the shared bridge parameters); `ax` is in absolute planar metres
 * @param {number} e planar east, metres
 * @param {number} n planar north, metres
 * @param {number} curbHeight manifest.curbHeight
 * @returns {number} world y of the deck surface
 */
export function bridgeDeckHeight(bridge, e, n, curbHeight) {
  const L = bridge.L > 0 ? bridge.L : polylineLength(bridge.ax);
  if (!(L > 0)) return curbHeight;
  closestOnPolyline(e, n, bridge.ax, _hit);
  const t = clamp(_hit.s / L, 0, 1);
  return curbHeight + bridge.rise * smoothstep(0, bridge.ramp, Math.min(t, 1 - t));
}

/* --------------------------------------------------------------------------------------------------- sun */

/**
 * Approximate solar position (NOAA low-accuracy formulas, good to a fraction of a degree).
 * @param {number} lat degrees
 * @param {number} lon degrees (east positive)
 * @param {number} dayOfYear 1..365
 * @param {number} hours local clock time, 0..24
 * @param {number} tzOffsetHours local clock offset from UTC
 * @param {{azimuth: number, altitude: number}} [out]
 * @returns {{azimuth: number, altitude: number}} radians; azimuth is a compass angle (0 = north, clockwise)
 */
export function sunPosition(lat, lon, dayOfYear, hours, tzOffsetHours, out = { azimuth: 0, altitude: 0 }) {
  const g = (TAU / 365) * (dayOfYear - 1 + (hours - 12) / 24);
  const eot =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const solarMinutes = hours * 60 + eot + 4 * lon - 60 * tzOffsetHours;
  const ha = (solarMinutes / 4 - 180) * DEG2RAD;
  const phi = lat * DEG2RAD;
  const sinAlt = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
  out.altitude = Math.asin(clamp(sinAlt, -1, 1));
  out.azimuth = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) + Math.PI;
  return out;
}

/**
 * World-space unit vector pointing towards a sky direction.
 * @param {number} azimuth compass radians (0 = north, clockwise)
 * @param {number} altitude radians above the horizon
 * @param {{x: number, y: number, z: number}} [out]
 */
export function skyDirection(azimuth, altitude, out = { x: 0, y: 1, z: 0 }) {
  const c = Math.cos(altitude);
  out.x = Math.sin(azimuth) * c;
  out.y = Math.sin(altitude);
  out.z = -Math.cos(azimuth) * c;
  return out;
}
