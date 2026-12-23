/**
 * The skin of the Narva Gate: brick sheathed in copper sheet and painted green, that has stood by the port since 1834. One flat
 * colour over the whole of it read as moulded plastic. On the photographs (docs/style/landmarks.md §4.6) the tone lives: the wall
 * behind the columns is almost black-green, the fluted shafts before it a clear mid green, what lies open to the sky is chalky and
 * pale with brown where the paint has gone, dark runs hang under every ledge, and the joints of the sheets show.
 *
 * `plated` lays a wall out of sheets, `weathered` colours the vertices of everything drawn in `KIND.patina`.
 */
import { KIND } from '../../../../world/landmark/mats.js';
import { noise3, smooth } from '../../../../world/landmark/kit/figure/mesh.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a + (b - a) * t;
/** The colours of the skin; `dry` is the paint as it is on a wall that stands free. */
export const SKIN = Object.freeze({ dry: '#53836B', pale: '#93B89D', deep: '#1E372C', run: '#2C4D3D', rust: '#8F6B4B' });
const DRY = rgb(SKIN.dry), PALE = rgb(SKIN.pale), DEEP = rgb(SKIN.deep), RUN = rgb(SKIN.run), RUST = rgb(SKIN.rust);

/** A steady number 0..1 of two whole numbers. */
const dice = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/**
 * A wall of copper sheets in the plane z = 0 of the current frame: courses `course` high, sheets about `width` wide, the joints of one
 * course over the middles of the next; the sheet bulges a little between its edges and dirt lies in the joints.
 * @param {import('../../../../world/landmark/kit/geo.js').Geo} g
 * @param {Object} o
 * @param {number} o.x0 @param {number} o.x1 @param {number} o.y0 @param {number} o.y1
 * @param {number} [o.course] @param {number} [o.width]
 * @param {(y: number) => number} [o.cut] half width of an opening on the axis x = 0 at the height y (0: none)
 * @param {number} [o.seed]
 */
export function plated(g, { x0, x1, y0, y1, course = 0.95, width = 1.9, cut = null, seed = 1 }) {
  if (g.far) { g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]); return; }
  const rows = Math.max(1, Math.round((y1 - y0) / course)), h = (y1 - y0) / rows, e = 0.028, rgb0 = [g.cur[4], g.cur[5], g.cur[6]];
  const sheet = (xa, xb, ya, yb, side, id) => {
    const w = xb - xa, near = g.near, T = 0.97 + 0.06 * dice(id, seed), ew = Math.min(0.2, e / w), eh = e / (yb - ya), hit = side && cut;
    const nx = near ? Math.max(1, Math.round(w / 0.45)) : 1, U = near ? [0, ew] : [0], V = near ? [0, eh] : [0], ny = near ? (hit ? 4 : 2) : hit ? 2 : 1;
    for (let i = 1; i < nx; i++) U.push(i / nx);
    for (let i = 1; i < ny; i++) V.push(i / ny);
    if (near) { U.push(1 - ew); V.push(1 - eh); }
    U.push(1); V.push(1);
    const tx = (dice(id, seed, 1) - 0.5) * 0.05, ty = (dice(id, seed, 2) - 0.5) * 0.05;
    g.mat({ rgb: rgb0.map((v) => Math.min(255, Math.round(v * T))) });
    const at = V.map((v) => U.map((u) => {
      const y = ya + (yb - ya) * v, c = hit ? cut(y) : 0, x = side > 0 ? Math.max(c, xa + w * u) : side < 0 ? Math.min(-c, xa + w * u) : xa + w * u;
      const edge = near && (u === 0 || u === 1 || v === 0 || v === 1);
      g.ao(edge ? 0.74 : 1);
      return [g.vert(x, y, 0, tx + 0.09 * (2 * u - 1) ** 3, ty + 0.09 * (2 * v - 1) ** 3, 1, x, y), x];
    }));
    for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      const a = at[j][i], b = at[j][i + 1], c = at[j + 1][i + 1], d = at[j + 1][i];
      if (b[1] - a[1] > 1e-4) g.tri(a[0], b[0], c[0]);
      if (c[1] - d[1] > 1e-4) g.tri(a[0], c[0], d[0]);
    }
  };
  for (let r = 0; r < rows; r++) {
    const ya = y0 + r * h, yb = ya + h, open = cut ? Math.min(cut(ya), cut(yb)) : 0;
    const run = (a, b, side) => { // the sheets of one course between a and b
      if (b - a < 0.02) return;
      const n = Math.max(1, Math.round((b - a) / width)), w = (b - a) / n, k = r % 2 && n > 1 ? 0.5 : 0, X = [a];
      for (let i = 0; i < n; i++) if (i + 1 - k > 0.01 && i + 1 - k < n) X.push(a + (i + 1 - k) * w);
      X.push(b);
      for (let i = 0; i + 1 < X.length; i++) if (X[i + 1] - X[i] > 1e-3) sheet(X[i], X[i + 1], ya, yb, side, r * 97 + i + (side < 0 ? 53 : 0));
    };
    if (open > 0.01) { run(x0, -open, -1); run(open, x1, 1); } else if (cut && Math.max(cut(ya), cut(yb)) > 0) { run(x0, 0, -1); run(0, x1, 1); } else run(x0, x1, 0);
  }
  g.mat({ rgb: rgb0 }).ao(1);
}

/**
 * Colour what `g` holds from the vertex `from` on. A vertex drawn in another colour than `paint` keeps its difference from it.
 * @param {import('../../../../world/landmark/kit/geo.js').Geo} g
 * @param {number} from
 * @param {Object} [o]
 * @param {string} [o.paint] the colour it was drawn in (SKIN.dry)
 * @param {(x: number, y: number, z: number, nx: number, ny: number, nz: number) => number} [o.shade] how much sky a place sees, 1 = all, on top of the ao it was drawn with
 * @param {number[]} [o.ledges] heights of the ledges the rain drips from, the runs hang below them
 * @param {number} [o.fold] how dark the hollows are (1)
 * @param {number} [o.rust] how much paint has gone from what lies open to the sky (0.5)
 */
export function weathered(g, from, { paint = SKIN.dry, shade = null, ledges = [], fold = 1, rust = 0.5 } = {}) {
  const P = g.pos, N = g.nrm, c = g.col, ref = rgb(paint), marks = [...ledges].sort((a, b) => a - b);
  for (let i = from; i < g.nv; i++) {
    const k = i * 4;
    if (g.mt[k] !== KIND.patina) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], up = N[i * 3 + 1], nz = N[i * 3 + 2];
    const open = Math.min(1, (c[k + 3] / 255) * (shade ? shade(x, y, z, nx, up, nz) : 1)), side = 1 - Math.min(1, Math.abs(up) * 1.6);
    const patch = noise3(x * 0.55 + 3, y * 0.55, z * 0.55), grain = noise3(x * 4.3, y * 4.3 + 7, z * 4.3);
    // dark runs: long and narrow, strongest right under the ledge they hang from
    let run = 0;
    if (side > 0) {
      let d = 99;
      for (const m of marks) if (m >= y - 0.02) { d = m - y; break; }
      const reach = 0.8 + 3.2 * noise3(x * 0.8 + 11, 0.5, z * 0.8), line = noise3(x * 2.9, y * 0.13 + 2, z * 2.9);
      run = side * smooth(0.42, 0.7, line) * (0.18 + 0.82 * Math.exp(-d / reach));
    }
    const lit = smooth(0.15, 0.8, up) * smooth(0.45, 0.9, open), chalk = Math.max(0.78 * lit, 0.3 * smooth(0.88, 1, open) * grain * (0.4 + 0.6 * side)) * (0.75 + 0.5 * patch);
    const gone = rust * lit * smooth(0.5, 0.74, 0.6 * noise3(x * 1.4 + 20, y * 1.4, z * 1.4) + 0.4 * grain) + 0.35 * rust * side * smooth(0.6, 0.8, noise3(x * 2.1, y * 0.2 + 31, z * 2.1)) * smooth(0.55, 0.75, patch);
    const dark = Math.min(1, fold * 1.15 * (1 - open)), tone = 0.9 + 0.2 * patch;
    for (let q = 0; q < 3; q++) {
      let v = mix(DRY[q], PALE[q], Math.min(1, chalk)) * tone;
      v = mix(mix(v, RUN[q], 0.75 * run), RUST[q], Math.min(0.75, gone));
      v = mix(v, DEEP[q], dark) * (c[k + q] / Math.max(1, ref[q]));
      c[k + q] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
    }
    c[k + 3] = Math.round(255 * open);
  }
}
