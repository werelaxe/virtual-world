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
