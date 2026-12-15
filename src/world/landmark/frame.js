/**
 * The local frame of a landmark and the helpers that bring a real OSM outline into it (pure, DOM-free).
 *
 * A model is authored in local metres: **+x to the right, +y up, +z towards a viewer standing in front of the
 * main facade**. `meta.at` puts the origin on the map, `meta.facing` is the compass azimuth (degrees, 0 = north,
 * 90 = east) of the outward normal of that facade, i.e. of local +z.
 *
 * World (x east, z south) from local: `X = X0 + x cos θ + z sin θ`, `Z = Z0 − x sin θ + z cos θ`, θ = π − facing.
 */

const DEG = Math.PI / 180;

/**
 * @typedef {Object} Frame
 * @property {number} e @property {number} n planar metres of the origin
 * @property {number} x @property {number} z world position of the origin
 * @property {number} y world height of local y = 0
 * @property {number} facing @property {number} theta rotation.y of the model object
 * @property {number} cos @property {number} sin
 */

/**
 * @param {{at: {e?: number, n?: number, lat?: number, lon?: number}, facing?: number, ground?: string|number}} meta
 * @param {{origin?: {lat: number, lon: number}, curbHeight?: number}} [city] needed for `lat`/`lon` anchors
 * @returns {Frame}
 */
export function frameOf(meta, city = {}) {
  const at = meta.at || {};
  let e = at.e, n = at.n;
  if (!Number.isFinite(e) || !Number.isFinite(n)) {
    const o = city.origin || { lat: 0, lon: 0 };
    const R = 6378137;
    e = ((at.lon - o.lon) * DEG) * R * Math.cos(o.lat * DEG);
    n = ((at.lat - o.lat) * DEG) * R;
  }
  const facing = meta.facing || 0;
  const theta = Math.PI - facing * DEG;
  const g = meta.ground;
  const curb = Number.isFinite(city.curbHeight) ? city.curbHeight : 0.15;
  const y = typeof g === 'number' ? g : g === 'road' ? 0 : curb;
  return { e, n, x: e, z: -n, y, facing, theta, cos: Math.cos(theta), sin: Math.sin(theta) };
}

/** Planar (e, n) to local `[x, z]`. */
export function toLocal(f, e, n) {
  const dx = e - f.e, dz = -n - f.z;
  return [dx * f.cos - dz * f.sin, dx * f.sin + dz * f.cos];
}

/** Local (x, z) to world `[X, Z]`. */
export function toWorld(f, x, z) {
  return [f.x + x * f.cos + z * f.sin, f.z - x * f.sin + z * f.cos];
}

/** World (X, Z) to local `[x, z]`. */
export function worldToLocal(f, X, Z) {
  const dx = X - f.x, dz = Z - f.z;
  return [dx * f.cos - dz * f.sin, dx * f.sin + dz * f.cos];
}

/** Compass azimuth (degrees) of a local direction (dx, dz). */
export function azimuthOf(f, dx, dz) {
  const wx = dx * f.cos + dz * f.sin, wz = -dx * f.sin + dz * f.cos;
  return ((Math.atan2(wx, -wz) / DEG) % 360 + 360) % 360;
}

function area2(r) {
  let a = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const p = r[i], q = r[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** A ring in the order the kit wants its paths: left to right as seen from outside. */
export function kitRing(r) {
  const out = r.slice();
  if (out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) out.pop();
  }
  return area2(out) < 0 ? out : out.reverse();
}

/**
 * The smallest rectangle round a ring: `{ cx, cz, w, d, deg, corners }`. `w` is the long side; `deg` is the
 * `rotY` that turns a box drawn along x onto it (`g.at(cx, 0, cz).rotY(deg)`), `corners` are in ring order.
 */
export function orientedBox(ring) {
  let best = null;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const ux = dx / l, uz = dz / l, vx = -uz, vz = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) {
      const u = p[0] * ux + p[1] * uz, v = p[0] * vx + p[1] * vz;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A - 1e-9) best = { A, ux, uz, vx, vz, u0, u1, v0, v1 };
  }
  if (!best) return { cx: 0, cz: 0, w: 0, d: 0, deg: 0, corners: [] };
  let { ux, uz, vx, vz, u0, u1, v0, v1 } = best;
  let w = u1 - u0, d = v1 - v0;
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const cx = cu * ux + cv * vx, cz = cu * uz + cv * vz;
  if (d > w) {
    // make u the long axis
    [ux, uz, vx, vz] = [vx, vz, -ux, -uz];
    [w, d] = [d, w];
  }
  // keep the long axis pointing to +x where it can
  if (ux < 0 || (Math.abs(ux) < 1e-9 && uz > 0)) {
    ux = -ux;
    uz = -uz;
    vx = -vx;
    vz = -vz;
  }
  const deg = Math.atan2(-uz, ux) / DEG;
  const C = (su, sv) => [cx + (su * ux * w) / 2 + (sv * (-uz) * d) / 2, cz + (su * uz * w) / 2 + (sv * ux * d) / 2];
  return { cx, cz, w, d, deg, corners: [C(-1, 1), C(1, 1), C(1, -1), C(-1, -1)] };
}

/**
 * Everything a model needs to sit on a real footprint.
 * @typedef {Object} Outline
 * @property {number} id @property {number} h @property {number} mh @property {string} [k] @property {string} [name]
 * @property {number[][]} ring outer ring, local `[x, z]`, in kit order (left to right seen from outside)
 * @property {number[][][]} holes courtyards, same order as kit paths for inner walls
 * @property {{cx: number, cz: number, w: number, d: number, deg: number, corners: number[][]}} box
 * @property {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds
 * @property {{a: number[], b: number[], len: number, deg: number, normal: number[], mid: number[], azimuth: number}[]} edges
 *   the walls, longest first is NOT applied: they are in ring order; `deg` is the `rotY` of a frame whose x runs
 *   along the wall and whose z points outwards; `azimuth` is the compass direction the wall faces
 * @property {Outline[]} parts the building:part volumes of this building (empty for a part)
 */

/**
 * @param {Frame} f
 * @param {Object} sidecar the `<id>.osm.json` written by `npm run lm`
 * @param {number} id OSM id
 * @returns {Outline|null}
 */
export function outlineOf(f, sidecar, id) {
  if (!sidecar || !Array.isArray(sidecar.volumes)) return null;
  const vol = sidecar.volumes.find((v) => v.id === id);
  if (!vol) return null;
  const make = (v) => {
    const ring = kitRing(v.ring.map((p) => toLocal(f, p[0], p[1])));
    // holes run the other way: seen from inside the courtyard their walls are again "left to right from outside"
    const holes = (v.holes || []).map((h) => kitRing(h.map((p) => toLocal(f, p[0], p[1]))).reverse());
    const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const p of ring) {
      if (p[0] < b.minX) b.minX = p[0];
      if (p[0] > b.maxX) b.maxX = p[0];
      if (p[1] < b.minZ) b.minZ = p[1];
      if (p[1] > b.maxZ) b.maxZ = p[1];
    }
    const edges = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      const normal = [-dz / len, dx / len];
      edges.push({ a, b: c, len, deg: Math.atan2(-dz, dx) / DEG, normal, mid: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], azimuth: azimuthOf(f, normal[0], normal[1]) });
    }
    return { id: v.id, h: v.h || 0, mh: v.mh || 0, k: v.k, name: v.n, rs: v.rs, rh: v.rh, ring, holes, box: orientedBox(ring), bounds: b, edges, parts: [] };
  };
  const out = make(vol);
  if (vol.b === undefined) out.parts = sidecar.volumes.filter((v) => v.b === id).map(make);
  return out;
}
