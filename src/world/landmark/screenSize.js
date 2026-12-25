/**
 * Size of a model on screen from its bounding box (pure math, no three.js objects: tested in node).
 *
 * The landmark system ranks the models by how big they look (src/world/landmarks.js `measure`). The radius of the
 * bounding sphere over the distance is right for a compact model but far too big for a long one (the General Staff
 * arc, the Peter and Paul Fortress, the Smolny Institute: spheres of 290-430 m): seen end-on, from far away or with
 * most of it outside the view, such a sphere still ranks as a big model and keeps its near level. Here the box is
 * projected instead: its silhouette (the convex hull of the corners, cut at the near plane) is clipped to the
 * viewport and its area is turned into the radius of a disc of the same area, in pixels, so a sphere would measure
 * about what its own radius measures.
 */

/**
 * Metres from a world point to a box that stands in the frame of its model, 0 inside it. The level of detail goes by it:
 * the bounding sphere of a long building reaches a hundred metres and more past its walls, so that by the sphere the
 * middle of a square counted as "in" the building at its side.
 * @param {{min: {x: number, y: number, z: number}, max: {x: number, y: number, z: number}}} box in model space
 * @param {ArrayLike<number>} m column-major 4x4 of the model: a rotation and a translation
 * @param {number} x @param {number} y @param {number} z the point
 * @returns {number}
 */
export function boxDistance(box, m, x, y, z) {
  const dx = x - m[12], dy = y - m[13], dz = z - m[14];
  const lx = m[0] * dx + m[1] * dy + m[2] * dz;
  const ly = m[4] * dx + m[5] * dy + m[6] * dz;
  const lz = m[8] * dx + m[9] * dy + m[10] * dz;
  const ex = Math.max(box.min.x - lx, 0, lx - box.max.x);
  const ey = Math.max(box.min.y - ly, 0, ly - box.max.y);
  const ez = Math.max(box.min.z - lz, 0, lz - box.max.z);
  return Math.sqrt(ex * ex + ey * ey + ez * ez);
}

/** Corner pairs of the 12 edges of a box; corner `c` has x = bit 0, y = bit 1, z = bit 2 (0 = min, 1 = max). */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

const _cx = new Float64Array(8);
const _cy = new Float64Array(8);
const _cw = new Float64Array(8);
const _px = new Float64Array(32);
const _py = new Float64Array(32);
const _ord = new Int32Array(32);
const _hx = new Float64Array(64);
const _hy = new Float64Array(64);
const _ax = new Float64Array(64);
const _ay = new Float64Array(64);
const _bx = new Float64Array(64);
const _by = new Float64Array(64);

/** Turn of the hull's last two points towards point k (> 0: counter-clockwise); module level: no closure per call. */
function hullCross(h, k) {
  return (_hx[h - 1] - _hx[h - 2]) * (_py[k] - _hy[h - 2]) - (_hy[h - 1] - _hy[h - 2]) * (_px[k] - _hx[h - 2]);
}

/**
 * Radius in pixels of the disc with the area that the box covers on screen (0 when nothing of it is in view).
 * @param {{min: {x: number, y: number, z: number}, max: {x: number, y: number, z: number}}} box in model space
 * @param {ArrayLike<number>} m column-major 4x4: projection * view * model
 * @param {number} halfW half the viewport width, pixels
 * @param {number} halfH half the viewport height, pixels
 * @param {number} [near] clip-space w below which a point is behind the near plane (the camera's near distance)
 * @returns {number}
 */
export function projectedBoxRadius(box, m, halfW, halfH, near = 0.2) {
  const eps = Math.max(near, 1e-3);
  for (let c = 0; c < 8; c++) {
    const x = c & 1 ? box.max.x : box.min.x;
    const y = c & 2 ? box.max.y : box.min.y;
    const z = c & 4 ? box.max.z : box.min.z;
    _cx[c] = m[0] * x + m[4] * y + m[8] * z + m[12];
    _cy[c] = m[1] * x + m[5] * y + m[9] * z + m[13];
    _cw[c] = m[3] * x + m[7] * y + m[11] * z + m[15];
  }
  // the corners in front of the near plane, and where the edges cross it
  let n = 0;
  for (let c = 0; c < 8; c++) {
    if (_cw[c] < eps) continue;
    _px[n] = _cx[c] / _cw[c];
    _py[n] = _cy[c] / _cw[c];
    n++;
  }
  if (n < 8) {
    for (let k = 0; k < 24; k += 2) {
      const a = EDGES[k];
      const b = EDGES[k + 1];
      if (_cw[a] >= eps === _cw[b] >= eps) continue;
      const t = (eps - _cw[a]) / (_cw[b] - _cw[a]);
      _px[n] = (_cx[a] + t * (_cx[b] - _cx[a])) / eps;
      _py[n] = (_cy[a] + t * (_cy[b] - _cy[a])) / eps;
      n++;
    }
  }
  if (n < 3) return 0;
  // convex hull (monotone chain) of the points, counter-clockwise
  for (let i = 0; i < n; i++) _ord[i] = i;
  for (let i = 1; i < n; i++) {
    const v = _ord[i];
    let j = i - 1;
    while (j >= 0 && (_px[_ord[j]] > _px[v] || (_px[_ord[j]] === _px[v] && _py[_ord[j]] > _py[v]))) {
      _ord[j + 1] = _ord[j];
      j--;
    }
    _ord[j + 1] = v;
  }
  let h = 0;
  for (let i = 0; i < n; i++) {
    const k = _ord[i];
    while (h >= 2 && hullCross(h, k) <= 0) h--;
    _hx[h] = _px[k];
    _hy[h] = _py[k];
    h++;
  }
  const lower = h + 1;
  for (let i = n - 2; i >= 0; i--) {
    const k = _ord[i];
    while (h >= lower && hullCross(h, k) <= 0) h--;
    _hx[h] = _px[k];
    _hy[h] = _py[k];
    h++;
  }
  h--; // the last point is the first one again
  if (h < 3) return 0;
  // clip to the viewport [-1, 1]^2 (Sutherland-Hodgman, one side at a time)
  let cnt = h;
  let sx = _hx;
  let sy = _hy;
  let dx = _ax;
  let dy = _ay;
  for (let side = 0; side < 4 && cnt > 0; side++) {
    const axisX = side < 2;
    const sign = side & 1 ? -1 : 1;
    let out = 0;
    for (let i = 0; i < cnt; i++) {
      const j = (i + 1) % cnt;
      const ia = sign * (axisX ? sx[i] : sy[i]) <= 1;
      const ja = sign * (axisX ? sx[j] : sy[j]) <= 1;
      if (ia) {
        dx[out] = sx[i];
        dy[out] = sy[i];
        out++;
      }
      if (ia !== ja) {
        const vi = sign * (axisX ? sx[i] : sy[i]);
        const vj = sign * (axisX ? sx[j] : sy[j]);
        const t = (1 - vi) / (vj - vi);
        dx[out] = sx[i] + t * (sx[j] - sx[i]);
        dy[out] = sy[i] + t * (sy[j] - sy[i]);
        out++;
      }
    }
    cnt = out;
    sx = dx;
    sy = dy;
    dx = sx === _ax ? _bx : _ax;
    dy = sy === _ay ? _by : _ay;
  }
  if (cnt < 3) return 0;
  let area = 0;
  for (let i = 0; i < cnt; i++) {
    const j = (i + 1) % cnt;
    area += sx[i] * sy[j] - sx[j] * sy[i];
  }
  area = Math.abs(area) * 0.5 * halfW * halfH;
  return Math.sqrt(area / Math.PI);
}

/* --------------------------------------------------------------------------------------------- occlusion */

/** Solid sets met by one ray (deduplicated: a set is listed under every tile it touches). */
const _sets = [];

/**
 * Does the straight line from a to b (world metres) pass through a wall of the solid sets of a query store
 * (src/world/query.js: the walls of the buildings of the near tiles, bridge parapets, the landmarks)? A wall is a
 * vertical quad: a segment `x1, z1, x2, z2` of its set (local metres) from height `y0` to `y1`; it blocks from both
 * sides. Roofs above the eaves are not solid, so a line over the eaves of a pitched roof passes.
 * @param {{T: number, reach: Map<number, Object[]>}} store
 * @param {number} ax @param {number} ay @param {number} az
 * @param {number} bx @param {number} by @param {number} bz
 * @param {ArrayLike<number>|null} [skipSegs] the `segs` of a set to leave out (the landmark's own walls)
 * @returns {boolean}
 */
export function lineBlocked(store, ax, ay, az, bx, by, bz, skipSegs = null) {
  const T = store.T;
  const i0 = Math.floor(Math.min(ax, bx) / T);
  const i1 = Math.floor(Math.max(ax, bx) / T);
  const j0 = Math.floor(-Math.max(az, bz) / T);
  const j1 = Math.floor(-Math.min(az, bz) / T);
  _sets.length = 0;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const list = store.reach.get((i + 32768) * 65536 + (j + 32768));
      if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const s = list[k];
        if (s.segGrid && s.segs !== skipSegs && _sets.indexOf(s) < 0) _sets.push(s);
      }
    }
  }
  for (let k = 0; k < _sets.length; k++) {
    const s = _sets[k];
    if (gridBlocked(s.segGrid, s.segs, ax - s.ox, ay, az - s.oz, bx - s.ox, by, bz - s.oz)) {
      _sets.length = 0;
      return true;
    }
  }
  _sets.length = 0;
  return false;
}

/** Liang-Barsky: the part `[_clip[0], _clip[1]]` of a line inside one side `p t <= q`; false when none is left. */
const _clip = new Float64Array(2);
function clipSide(p, q) {
  if (p === 0) return q >= 0;
  const r = q / p;
  if (p < 0) {
    if (r > _clip[1]) return false;
    if (r > _clip[0]) _clip[0] = r;
  } else {
    if (r < _clip[0]) return false;
    if (r < _clip[1]) _clip[1] = r;
  }
  return true;
}

/** One set: walk the cells of its grid along the line (local metres) and test their walls. */
function gridBlocked(g, segs, ax, ay, az, bx, by, bz) {
  const cell = g.cell;
  const w = g.cols * cell;
  const h = g.rows * cell;
  // clip the line to the grid's rectangle (Liang-Barsky), in grid units
  const x0 = (ax - g.minX) / cell;
  const z0 = (az - g.minZ) / cell;
  const dx = (bx - ax) / cell;
  const dz = (bz - az) / cell;
  _clip[0] = 0;
  _clip[1] = 1;
  if (!(w > 0 && h > 0) || !clipSide(-dx, x0) || !clipSide(dx, g.cols - x0) || !clipSide(-dz, z0) || !clipSide(dz, g.rows - z0)) return false;
  const t0 = _clip[0];
  const t1 = _clip[1];
  // walk the cells from t0 to t1 (Amanatides-Woo)
  const sx = x0 + dx * t0;
  const sz = z0 + dz * t0;
  let cx = Math.min(g.cols - 1, Math.max(0, Math.floor(sx)));
  let cz = Math.min(g.rows - 1, Math.max(0, Math.floor(sz)));
  const ex = Math.min(g.cols - 1, Math.max(0, Math.floor(x0 + dx * t1)));
  const ez = Math.min(g.rows - 1, Math.max(0, Math.floor(z0 + dz * t1)));
  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
  const tdx = stepX ? Math.abs(1 / dx) : Infinity;
  const tdz = stepZ ? Math.abs(1 / dz) : Infinity;
  let tmx = stepX > 0 ? (cx + 1 - x0) / dx : stepX < 0 ? (cx - x0) / dx : Infinity;
  let tmz = stepZ > 0 ? (cz + 1 - z0) / dz : stepZ < 0 ? (cz - z0) / dz : Infinity;
  const lx = bx - ax;
  const lz = bz - az;
  const ly = by - ay;
  for (let n = g.cols + g.rows + 2; n > 0; n--) {
    const ci = cz * g.cols + cx;
    for (let k = g.start[ci], e = g.start[ci + 1]; k < e; k++) {
      const o = g.items[k] * 6;
      const x1 = segs[o];
      const z1 = segs[o + 1];
      const wx = segs[o + 2] - x1;
      const wz = segs[o + 3] - z1;
      const den = lx * wz - lz * wx;
      if (den === 0) continue;
      const rx = x1 - ax;
      const rz = z1 - az;
      const t = (rx * wz - rz * wx) / den; // along the line
      if (t < 0 || t > 1) continue;
      const u = (rx * lz - rz * lx) / den; // along the wall
      if (u < 0 || u > 1) continue;
      const y = ay + ly * t;
      if (y >= segs[o + 4] && y <= segs[o + 5]) return true;
    }
    if (cx === ex && cz === ez) break;
    if (tmx < tmz) {
      if (tmx > t1) break;
      cx += stepX;
      tmx += tdx;
    } else {
      if (tmz > t1) break;
      cz += stepZ;
      tmz += tdz;
    }
    if (cx < 0 || cz < 0 || cx >= g.cols || cz >= g.rows) break;
  }
  return false;
}

/** Points of a box tried by `boxHidden`, as fractions of its size: a 5 x 5 grid on the top and at 60 % height. */
const BOX_SAMPLES = (() => {
  const f = [0.5, 0, 1, 0.25, 0.75];
  const out = [];
  for (const fy of [1, 0.6]) for (const fx of f) for (const fz of f) out.push(fx, fy, fz);
  return Float64Array.from(out);
})();

/**
 * Is a model hidden behind walls from a point of view? Lines from the eye to 50 points of its box (a 5 x 5 grid on
 * its top and another at 60 % of its height, the centre first) are tested with `lineBlocked`; the model is hidden
 * when every one of them is cut. Conservative: a line between the points may still be free (a narrow gap), a line over
 * a pitched roof passes, and only the walls of loaded near tiles count.
 * @param {{T: number, reach: Map<number, Object[]>}} store the query store
 * @param {{min: {x: number, y: number, z: number}, max: {x: number, y: number, z: number}}} box in model space
 * @param {ArrayLike<number>} m column-major 4x4: model -> world
 * @param {number} ex @param {number} ey @param {number} ez the eye, world metres
 * @param {ArrayLike<number>|null} [skipSegs] the model's own walls (`segs` of its collision set)
 * @returns {boolean}
 */
export function boxHidden(store, box, m, ex, ey, ez, skipSegs = null) {
  const sx = box.max.x - box.min.x;
  const sy = box.max.y - box.min.y;
  const sz = box.max.z - box.min.z;
  for (let k = 0; k < BOX_SAMPLES.length; k += 3) {
    const x = box.min.x + sx * BOX_SAMPLES[k];
    const y = box.min.y + sy * BOX_SAMPLES[k + 1];
    const z = box.min.z + sz * BOX_SAMPLES[k + 2];
    const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
    if (!lineBlocked(store, ex, ey, ez, wx, wy, wz, skipSegs)) return false;
  }
  return true;
}
