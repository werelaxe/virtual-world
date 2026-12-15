/**
 * Inscriptions, plaques and clock faces. The worker only reserves a quad and describes what belongs on it; the
 * main thread draws the words (and the clock hands, every simulated minute) into a canvas atlas and maps them on
 * (src/world/landmark/atlas.js). Text quads become a second mesh of the landmark: one extra draw call for all
 * the inscriptions and clocks of a model.
 */
import { box, lathe, torus } from './solids.js';
import { KIND } from '../mats.js';

const INK = { kind: KIND.flat, rgb: [30, 28, 26], pattern: 0, param: 0, aux: 127 };

function reserve(g, x0, y0, x1, y1, z, mat, item) {
  const t = g.textGeo();
  const keep = { m: t.m, nm: t.nm, flip: t.flip, rigid: t.rigid, cur: t.cur };
  t.m = g.m;
  t.nm = g.nm;
  t.flip = g.flip;
  t.rigid = g.rigid;
  t.cur = g.cur.slice();
  t.mat(mat);
  const v0 = t.nv;
  t.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  Object.assign(t, keep);
  g.items.push({ ...item, id: g.items.length, v0, w: x1 - x0, h: y1 - y0 });
}

/**
 * An inscription on the wall plane `z` (facing +z): `x` = middle, `y` = baseline of the (first) line.
 *
 * - `text`: the words; `\n` starts a new line. Pre-reform spelling is welcome («РОССIЯ»);
 * - `h`: height of the capital letters in metres; `w`: the width the text may take (it is squeezed to fit, never
 *   stretched; default: as wide as it needs at up to 40 letters);
 * - `align`: `'center' | 'left' | 'right'`; `font`: `'serif'` (default) or `'sans'`; `bold`, `spacing` (0.08 =
 *   letter-spaced capitals, the default for serif);
 * - `mat`: the letters: `M.gold` for gilded bronze letters, `M.bronze`, `M.flat('#222')` for paint (default
 *   dark paint).
 * Drawn near; kept at mid when the letters are at least `0.4` m high; never far.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function text(g, o = {}) {
  const str = String(o.text === undefined ? '' : o.text);
  if (!str || g.far) return g;
  const h = o.h || 0.3;
  if (g.mid && h < 0.4) return g;
  const lines = str.split('\n');
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 1);
  const w = o.w || Math.min(longest, 40) * h * 0.78;
  const lh = h * 1.45;
  const x = o.x || 0, y = o.y || 0, z = (o.z || 0) + 0.012;
  const total = lh * lines.length;
  // the quad runs from a descender's depth under the last baseline to above the capitals of the first line
  const y0 = y - (lines.length - 1) * lh - h * 0.3, y1 = y0 + total;
  const align = o.align || 'center';
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  reserve(g, x0, y0, x0 + w, y1, z, o.mat || INK, {
    type: 'text',
    text: str,
    align,
    font: o.font || 'serif',
    bold: !!o.bold,
    spacing: o.spacing === undefined ? (o.font === 'sans' ? 0 : 0.08) : o.spacing,
    cap: h,
  });
  return g;
}

/**
 * A plaque: a slab `w` x `h` on the wall plane `z` with a raised border and an inscription.
 * `x` = middle, `y` = bottom. `text`, `textH` (letter height; default fits the lines into the slab), `mat` (the
 * slab, e.g. `M.marble`, `M.bronze`), `textMat` (the letters), `border`: width of the rim (0 = none).
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function plaque(g, o = {}) {
  const w = o.w || 1.2, h = o.h || 0.8;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const d = o.depth || 0.04;
  g.push();
  if (o.mat) g.mat(o.mat);
  box(g, { w, h, d, x, y, z: z + d / 2, open: 'k' });
  const b = o.border === undefined ? Math.min(w, h) * 0.05 : o.border;
  if (b > 0 && g.near) {
    for (const [bw, bh, bx, by] of [[w, b, 0, 0], [w, b, 0, h - b], [b, h - 2 * b, -w / 2 + b / 2, b], [b, h - 2 * b, w / 2 - b / 2, b]]) box(g, { w: bw, h: bh, d: d * 0.5, x: x + bx, y: y + by, z: z + d * 1.25, open: 'k' });
  }
  if (o.text) {
    const lines = String(o.text).split('\n');
    const th = o.textH || Math.min((h - 2 * b) / (lines.length * 1.45 + 0.4), (w - 2 * b) / (Math.max(...lines.map((l) => l.length)) * 0.62));
    const lh = th * 1.45;
    const first = y + h / 2 + ((lines.length - 1) * lh) / 2 - th * 0.36;
    text(g, { text: o.text, h: th, w: w - 2 * b - th * 0.6, x, y: first, z: z + d, mat: o.textMat, font: o.font, bold: o.bold, align: o.align, spacing: o.spacing });
  }
  g.pop();
  return g;
}

/**
 * A clock face of radius `r` on the wall plane `z`, centred on `x, y`: a dial in a moulded rim; the numerals and
 * the hands are drawn by the main thread and show the simulated time.
 * `face`: colour of the dial (`'#F2EEDF'`), `ink`: colour of numerals and hands (`'#1C1C1C'`; gilded: `'#D4AF37'`
 * on a dark face), `numerals`: `'roman' | 'arabic' | 'ticks'`, `rimMat`, `offset`: minutes this clock is wrong by.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function clock(g, o = {}) {
  const r = o.r || 1;
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  g.push().at(x, y, z);
  if (o.rimMat) g.mat(o.rimMat);
  if (g.far) {
    box(g, { w: r * 1.7, h: r * 1.7, d: 0.05, y: -r * 0.85, z: 0.025, open: 'k' });
    g.pop();
    return g;
  }
  g.push().rotX(90);
  lathe(g, { profile: [[r * 1.12, 0], [r * 1.12, 0.06 * r], [r * 1.04, 0.1 * r], [r, 0.07 * r]], segments: g.seg(28, 14) });
  g.pop();
  // the dial itself comes from the atlas (so the face colour is part of the drawing)
  reserve(g, -r, -r, r, r, 0.06 * r, { kind: KIND.flat, rgb: [255, 255, 255], pattern: 0, param: 0, aux: 150 }, {
    type: 'clock',
    face: o.face || '#F2EEDF',
    ink: o.ink || '#1C1C1C',
    numerals: o.numerals || 'roman',
    offset: o.offset || 0,
  });
  g.pop();
  return g;
}

export { torus };
