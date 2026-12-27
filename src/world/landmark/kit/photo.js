/**
 * Photo surfaces of the landmark kit: a panel whose colour is a real photograph (a mosaic, a painted panel, a relief,
 * a door, a plaque), packed by scripts/pack-photos.py into the atlas of its landmark. Rules and sources: docs/photos.md;
 * the guide: README.md section 3.9. DOM-free: runs in workers and in node.
 *
 *   export const meta = { ..., photos: true };            // the model has panels in the index of its city
 *   ...
 *   const p = g.photo('west-crucifixion', { x: 0, y: 1.5, z: 0.05 });
 *   if (!p) drawItByCode(g);                              // no such panel (yet), or the far level: the model's own stand-in
 *
 * The panel is drawn in the current frame of `g`, in the plane z, facing +z, cut to the outline the packer cut the
 * picture to. It is part of the model's one mesh: kind by what it is made of, pattern `PATTERN.photo`, the uv of the
 * atlas, and in its vertex colours a coarse grid of the picture's own colours. The shader
 * shows those colours until the atlas is there, when the setting is off and when the file cannot be had; then the
 * photograph fades in over them. The far level has no photo panels (a panel is a few pixels there, and the far levels
 * of a city, which are part of its start, must not depend on the index): there `photo` returns null. The photograph gives the albedo only: sun, shade, night, floodlight, fog, rain and
 * snow fall on it as on any wall (material.js).
 */
import { KIND, PATTERN } from '../mats.js';
import { triangulate2 } from './geo.js';

/** Shading kind by what the panel is made of (`surface` in scripts/photos/sources.json). */
export const PHOTO_KIND = Object.freeze({
  mosaic: KIND.glazed,
  paint: KIND.plaster,
  relief: KIND.stone,
  stone: KIND.stone,
  wood: KIND.wood,
  metal: KIND.bronze,
});

/** The panels of the model being built (`panels` of its entry in the index), and how many of them were drawn. */
let panels = null;
let drawn = 0;

/**
 * build.js sets this before every build (builds run one at a time).
 * @param {{panels?: Object<string, Object>}|null} entry the landmark's entry of `photos/index.json`, or null
 */
export function setModelPhotos(entry) {
  panels = entry && entry.panels && typeof entry.panels === 'object' ? entry.panels : null;
  drawn = 0;
}

/** How many photo panels the build drew (with a picture to show: not the stand-ins). */
export function modelPhotosDrawn() {
  return drawn;
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * A panel of the index, if it is whole; null otherwise (a damaged index must not break a model).
 * @returns {{m: number[], uv: number[], outline: number[][], mean: number[], grid: {cols: number, rows: number, rgb: number[]}|null,
 *   surface: string, glint: number}|null}
 */
export function panelOf(table, id) {
  const p = table && table[id];
  if (!p || !Array.isArray(p.m) || !(p.m[0] > 0) || !(p.m[1] > 0)) return null;
  if (!Array.isArray(p.uv) || p.uv.length !== 4 || !p.uv.every(num)) return null;
  if (!Array.isArray(p.outline) || p.outline.length < 3 || !p.outline.every((q) => Array.isArray(q) && num(q[0]) && num(q[1]))) return null;
  const mean = rgbOf(typeof p.mean === 'string' ? p.mean.replace('#', '') : '', 0) || [128, 128, 128];
  let grid = null;
  if (Array.isArray(p.grid) && p.grid[0] >= 1 && p.grid[1] >= 1 && typeof p.grid[2] === 'string') {
    const cols = p.grid[0] | 0, rows = p.grid[1] | 0, n = (cols + 1) * (rows + 1);
    if (cols <= 16 && rows <= 16 && p.grid[2].length === n * 6) {
      const rgb = [];
      for (let i = 0; i < n; i++) {
        const c = rgbOf(p.grid[2], i * 6);
        if (!c) break;
        rgb.push(c[0], c[1], c[2]);
      }
      if (rgb.length === n * 3) grid = { cols, rows, rgb };
    }
  }
  return { m: p.m, uv: p.uv, outline: p.outline, mean, grid, surface: p.surface in PHOTO_KIND ? p.surface : 'paint', glint: num(p.glint) ? Math.min(1, Math.max(0, p.glint)) : 0 };
}

function rgbOf(text, at) {
  const v = parseInt(text.slice(at, at + 6), 16);
  return text.length >= at + 6 && Number.isFinite(v) && /^[0-9a-fA-F]{6}$/.test(text.slice(at, at + 6)) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : null;
}

/**
 * The part of a polygon on one side of a line parallel to an axis (Sutherland-Hodgman).
 * @param {number[][]} poly `[[u, v], ...]` @param {0|1} axis @param {number} k @param {boolean} above keep `p[axis] >= k`
 * @returns {number[][]}
 */
export function clipAxis(poly, axis, k, above) {
  const out = [];
  const inside = (p) => (above ? p[axis] >= k - 1e-9 : p[axis] <= k + 1e-9);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (k - a[axis]) / (b[axis] - a[axis]);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      p[axis] = k;
      out.push(p);
    }
  }
  // points that fell together
  const clean = [];
  for (const p of out) {
    const q = clean[clean.length - 1];
    if (!q || Math.abs(p[0] - q[0]) > 1e-7 || Math.abs(p[1] - q[1]) > 1e-7) clean.push(p);
  }
  if (clean.length > 1 && Math.abs(clean[0][0] - clean[clean.length - 1][0]) <= 1e-7 && Math.abs(clean[0][1] - clean[clean.length - 1][1]) <= 1e-7) clean.pop();
  return clean.length >= 3 ? clean : [];
}

/**
 * Cut an outline into the cells of a grid of `cols` x `rows` over the unit square.
 * @returns {number[][][]} the pieces, each `[[u, v], ...]` inside one cell
 */
export function cellsOf(outline, cols, rows) {
  const out = [];
  for (let i = 0; i < cols; i++) {
    let strip = outline;
    if (i > 0) strip = clipAxis(strip, 0, i / cols, true);
    if (i < cols - 1 && strip.length) strip = clipAxis(strip, 0, (i + 1) / cols, false);
    if (!strip.length) continue;
    for (let j = 0; j < rows; j++) {
      let cell = strip;
      if (j > 0) cell = clipAxis(cell, 1, j / rows, true);
      if (j < rows - 1 && cell.length) cell = clipAxis(cell, 1, (j + 1) / rows, false);
      if (cell.length) out.push(cell);
    }
  }
  return out;
}

/** The colour of the coarse grid at (u, v up), sRGB bytes; the mean without a grid. */
export function gridColour(panel, u, v) {
  const g = panel.grid;
  if (!g) return panel.mean;
  const x = Math.min(1, Math.max(0, u)) * g.cols, y = (1 - Math.min(1, Math.max(0, v))) * g.rows;
  const i = Math.min(g.cols - 1, Math.floor(x)), j = Math.min(g.rows - 1, Math.floor(y));
  const fx = x - i, fy = y - j, w = g.cols + 1;
  const at = (a, b) => (b * w + a) * 3;
  const c = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const top = g.rgb[at(i, j) + k] * (1 - fx) + g.rgb[at(i + 1, j) + k] * fx;
    const low = g.rgb[at(i, j + 1) + k] * (1 - fx) + g.rgb[at(i + 1, j + 1) + k] * fx;
    c[k] = Math.round(top * (1 - fy) + low * fy);
  }
  return c;
}

/**
 * Draw a photo panel.
 * @param {import('./geo.js').Geo} g
 * @param {string} id the panel's id in `scripts/photos/sources.json`, under the landmark of the model
 * @param {Object} [o]
 * @param {number} [o.x] middle (default 0) @param {number} [o.y] foot (default 0) @param {number} [o.z] its plane (default 0)
 * @param {number} [o.w] width in metres (default: the real width of the index) @param {number} [o.h] height (default: by
 *   the real proportions)
 * @param {number} [o.bend] radius in metres of a wall that curves about an upright axis: positive bulges towards the
 *   viewer (an apse, a drum), negative hollows (a niche); the panel keeps its width along the curve
 * @param {string|number} [o.kind] a `KIND` (name or value) instead of the one of the panel's `surface`
 * @param {number} [o.glint] 0..1 instead of the panel's (how strongly gold smalt flashes)
 * @returns {{id: string, w: number, h: number, outline: number[][]}|null} null when the index has no such panel and at
 *   the far level: draw a stand-in. `outline`: `[[x, y], ...]` of the panel in the current frame, counter-clockwise (for a frame round it)
 */
export function photo(g, id, o = {}) {
  const p = g.far ? null : panelOf(panels, id);
  if (!p) return null;
  const w = o.w > 0 ? o.w : o.h > 0 ? (o.h * p.m[0]) / p.m[1] : p.m[0];
  const h = o.h > 0 ? o.h : (w * p.m[1]) / p.m[0];
  const x0 = (o.x || 0) - w / 2, y0 = o.y || 0, z0 = o.z || 0;
  const R = num(o.bend) && Math.abs(o.bend) > w / 6 ? o.bend : 0;
  const keep = g.cur.slice();
  const kind = o.kind !== undefined ? (typeof o.kind === 'string' ? KIND[o.kind] : o.kind) : PHOTO_KIND[p.surface];
  g.mat({ kind: kind === undefined || kind === KIND.glass ? KIND.plaster : kind, pattern: PATTERN.photo, param: Math.round((num(o.glint) ? Math.min(1, Math.max(0, o.glint)) : p.glint) * 255) });
  const [ua, va, ub, vb] = p.uv;
  // a mirrored frame (`mirrorX`) would show the picture as in a mirror: there it is laid out the other way round
  const shape = g.flip ? p.outline.map((q) => [1 - q[0], q[1]]).reverse() : p.outline;
  const put = (u, v, rgb) => {
    const su = g.flip ? 1 - u : u;
    const c = rgb || gridColour(p, su, v);
    g.cur[4] = c[0];
    g.cur[5] = c[1];
    g.cur[6] = c[2];
    let x = x0 + u * w, z = z0, nx = 0, nz = 1;
    if (R) {
      const a = (x - (x0 + w / 2)) / R;
      x = x0 + w / 2 + R * Math.sin(a);
      z = z0 + R * (Math.cos(a) - 1);
      nx = Math.sin(a);
      nz = Math.cos(a);
    }
    return g.vert(x, y0 + v * h, z, nx, 0, nz, ua + su * (ub - ua), va + (1 - v) * (vb - va));
  };
  const emit = (poly, rgb) => {
    const t = triangulate2(poly);
    const first = t.pts.map((q) => put(q[0], q[1], rgb));
    for (let i = 0; i < t.tris.length; i += 3) {
      const a = t.pts[t.tris[i]], b = t.pts[t.tris[i + 1]], c = t.pts[t.tris[i + 2]];
      // counter-clockwise seen from +z, whichever way the triangulation turns
      const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      g.tri(first[t.tris[i]], first[t.tris[i + (ccw ? 1 : 2)]], first[t.tris[i + (ccw ? 2 : 1)]]);
    }
  };
  let cols = p.grid ? p.grid.cols : 1, rows = p.grid ? p.grid.rows : 1;
  if (g.mid) {
    cols = Math.max(1, Math.ceil(cols / 2));
    rows = Math.max(1, Math.ceil(rows / 2));
  }
  // a curved panel: no column wider than about 8 degrees of the curve
  if (R) cols = Math.max(cols, Math.ceil(Math.abs(w / R) / 0.14));
  for (const cell of cellsOf(shape, cols, rows)) emit(cell, null);
  g.cur = keep;
  drawn++;
  return { id, w, h, outline: shape.map((q) => [x0 + q[0] * w, y0 + q[1] * h]) };
}
