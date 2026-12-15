/**
 * The glyph atlas of the signage system: every letter of six system typefaces and a few small pictograms as
 * signed distance fields in one single-channel texture (street.md 3.2: plates must stay legible from the opposite
 * pavement; an SDF stays sharp at any magnification and costs 1 byte per texel).
 *
 * No downloaded fonts: the faces are CSS stacks of system fonts, closest first (street.md 3.2 asks for a
 * Helvetica / Pragmatica bold grotesque on the plates; 3.3 for a Soviet roman on the lanterns):
 *
 * | face | used for | stack (first one present wins) |
 * |---|---|---|
 * | 0 `sansBold` | plate names and numbers, shop letters | Helvetica Neue, Helvetica, Arial, Liberation Sans, Inter, DejaVu Sans |
 * | 1 `sans` | plate type words, Latin lines, small print | the same, regular |
 * | 2 `serif` | lanterns (type B), plaques, old shop boards | Times New Roman, Times, Liberation Serif, DejaVu Serif |
 * | 3 `serifBold` | plaque headings, numbers on lanterns | the same, bold |
 * | 4 `script` | Soviet neon, script logotypes, «Граждане!» | italic Palatino Linotype, Book Antiqua, Georgia, Times New Roman, Liberation Serif |
 * | 5 `condBold` | Soviet plates (types C, D), painted panel numbers | Arial Narrow, Liberation Sans Narrow, Roboto Condensed, DejaVu Sans Condensed, Arial, Liberation Sans |
 *
 * In the test container (Linux) these resolve to Liberation Sans, Liberation Serif and their bold and italic
 * styles; on Windows to Arial and Times New Roman; on macOS to Helvetica Neue and Times.
 *
 * Cell geometry: every glyph sits in a square cell of `CELL` texels that spans `CELL_EM` em; the pen origin
 * (baseline, left side bearing) is `ORIGIN_X` em from the left and `ORIGIN_Y` em from the bottom of the cell.
 * A glyph quad therefore covers `[x − ORIGIN_X·em, x + (CELL_EM − ORIGIN_X)·em] × [base − ORIGIN_Y·em, ...]`.
 *
 * `buildAtlas` needs a 2D canvas (OffscreenCanvas in a worker, or a DOM canvas); everything else is pure.
 */
import { sdfFromAlpha } from './sdf.js';

/** Texels per cell side. */
export const CELL = 64;
/** Font size in texels when a glyph is drawn into its cell. */
export const EM_PX = 40;
/** Cell side in em. */
export const CELL_EM = CELL / EM_PX;
/** Pen origin inside the cell, em from the left and from the bottom. */
export const ORIGIN_X = 0.25;
export const ORIGIN_Y = 0.36;
/** Distance in texels that spans the byte range of the field. */
export const SDF_RADIUS = 6;
/** Cells per atlas row. */
export const ATLAS_COLS = 32;

const STACK_SANS = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", Inter, "DejaVu Sans", sans-serif';
const STACK_SERIF = '"Times New Roman", Times, "Liberation Serif", "DejaVu Serif", "PT Serif", serif';
const STACK_SCRIPT = '"Palatino Linotype", "Book Antiqua", Georgia, "Times New Roman", "Liberation Serif", serif';

/** Faces of the atlas, in cell order. `css(px)` is the canvas font. */
export const FACES = Object.freeze([
  { name: 'sansBold', css: (px) => `700 ${px}px ${STACK_SANS}` },
  { name: 'sans', css: (px) => `400 ${px}px ${STACK_SANS}` },
  { name: 'serif', css: (px) => `400 ${px}px ${STACK_SERIF}` },
  { name: 'serifBold', css: (px) => `700 ${px}px ${STACK_SERIF}` },
  { name: 'script', css: (px) => `italic 400 ${px}px ${STACK_SCRIPT}` },
  // condensed capitals: the bold grotesque drawn 80 % wide (a narrow system face is rarely installed)
  { name: 'condBold', css: (px) => `700 ${px}px ${STACK_SANS}`, sx: 0.8 },
]);
export const FACE = Object.freeze({ sansBold: 0, sans: 1, serif: 2, serifBold: 3, script: 4, condBold: 5 });

/** Characters of every face. Anything else is drawn as the nearest substitute (`substitute`). */
export const CHARSET =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~' +
  'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя' +
  '«»—–№°…“”’ÉéÈèÀàÖöÜüÇçÑñ';

/**
 * Pictograms drawn as paths, after the faces. Coordinates of `draw` are em with y up and the pen origin at 0;
 * each occupies about [0, adv] × [0, 1] em.
 */
const ICON_DEFS = {
  // The ship of the Admiralty spire, the emblem in the arch of the city's address plates (street.md 3.2).
  ship: {
    adv: 1.1,
    draw(p) {
      p.poly([[0.02, 0.3], [1.08, 0.3], [0.92, 0.08], [0.18, 0.08]]); // hull
      p.poly([[0.0, 0.34], [0.2, 0.34], [0.2, 0.46], [0.06, 0.46]]); // stern castle
      p.rect(0.5, 0.3, 0.06, 0.68); // main mast
      p.rect(0.24, 0.3, 0.05, 0.5); // mizzen
      p.rect(0.8, 0.3, 0.05, 0.5);
      p.poly([[0.34, 0.42], [0.72, 0.42], [0.68, 0.62], [0.38, 0.62]]); // sails
      p.poly([[0.36, 0.68], [0.7, 0.68], [0.66, 0.86], [0.4, 0.86]]);
      p.poly([[0.14, 0.44], [0.4, 0.44], [0.37, 0.7], [0.17, 0.7]]);
      p.poly([[0.68, 0.44], [0.96, 0.44], [0.93, 0.68], [0.71, 0.68]]);
      p.poly([[0.56, 0.98], [0.86, 0.94], [0.56, 0.9]]); // pennant
    },
  },
  // The metro letter: a wide M with a pointed middle (street.md 10.5).
  metro: {
    adv: 1.12,
    draw(p) {
      p.poly([[0, 0], [0.24, 0], [0.24, 0.58], [0.56, 0.12], [0.88, 0.58], [0.88, 0], [1.12, 0], [1.12, 1], [0.9, 1], [0.56, 0.48], [0.22, 1], [0, 1]]);
    },
  },
  arrowL: { adv: 0.8, draw: (p) => p.poly([[0.05, 0.36], [0.75, 0.0], [0.75, 0.72]]) },
  arrowR: { adv: 0.8, draw: (p) => p.poly([[0.75, 0.36], [0.05, 0.72], [0.05, 0.0]]) },
  cross: {
    adv: 1.0,
    draw(p) {
      p.rect(0.33, 0, 0.34, 1);
      p.rect(0, 0.33, 1, 0.34);
    },
  },
  // A low-relief profile portrait for memorial plaques (street.md 5.1): head, neck and shoulders facing left.
  profile: {
    adv: 1.0,
    draw(p) {
      p.ellipse(0.52, 0.66, 0.24, 0.3);
      p.poly([[0.3, 0.62], [0.22, 0.56], [0.3, 0.52], [0.28, 0.46], [0.36, 0.4], [0.42, 0.4]]);
      p.poly([[0.42, 0.42], [0.62, 0.42], [0.64, 0.28], [0.44, 0.28]]);
      p.poly([[0.12, 0], [0.92, 0], [0.86, 0.18], [0.66, 0.3], [0.42, 0.3], [0.22, 0.18]]);
    },
  },
  pretzel: {
    adv: 1.1,
    draw(p) {
      p.ring(0.33, 0.45, 0.3, 0.09);
      p.ring(0.77, 0.45, 0.3, 0.09);
      p.ring(0.55, 0.62, 0.16, 0.08);
    },
  },
  cup: {
    adv: 1.1,
    draw(p) {
      p.poly([[0.12, 0.72], [0.8, 0.72], [0.72, 0.18], [0.2, 0.18]]);
      p.ring(0.84, 0.48, 0.17, 0.06);
      p.rect(0.0, 0.06, 1.05, 0.08);
      p.poly([[0.3, 0.8], [0.36, 0.98], [0.42, 0.8]]);
      p.poly([[0.5, 0.8], [0.56, 0.98], [0.62, 0.8]]);
    },
  },
  key: {
    adv: 1.1,
    draw(p) {
      p.ring(0.24, 0.5, 0.2, 0.08);
      p.rect(0.42, 0.45, 0.66, 0.1);
      p.rect(0.86, 0.25, 0.08, 0.2);
      p.rect(0.98, 0.25, 0.08, 0.2);
    },
  },
  glasses: {
    adv: 1.2,
    draw(p) {
      p.ring(0.28, 0.45, 0.22, 0.07);
      p.ring(0.92, 0.45, 0.22, 0.07);
      p.rect(0.48, 0.5, 0.24, 0.07);
    },
  },
  boot: {
    adv: 1.0,
    draw(p) {
      p.poly([[0.2, 1], [0.55, 1], [0.55, 0.38], [0.98, 0.2], [0.98, 0], [0.12, 0], [0.12, 0.14], [0.2, 0.2]]);
    },
  },
  scissors: {
    adv: 1.0,
    draw(p) {
      p.ring(0.22, 0.24, 0.17, 0.06);
      p.ring(0.22, 0.76, 0.17, 0.06);
      p.poly([[0.34, 0.32], [0.98, 0.62], [0.94, 0.68], [0.3, 0.4]]);
      p.poly([[0.34, 0.68], [0.98, 0.38], [0.94, 0.32], [0.3, 0.6]]);
    },
  },
  tooth: {
    adv: 0.9,
    draw(p) {
      p.poly([[0.1, 0.78], [0.24, 0.98], [0.45, 0.9], [0.66, 0.98], [0.8, 0.78], [0.72, 0.4], [0.64, 0.0], [0.52, 0.0], [0.45, 0.4], [0.38, 0.0], [0.26, 0.0], [0.18, 0.4]]);
    },
  },
  star: {
    adv: 1.0,
    draw(p) {
      const pts = [];
      for (let k = 0; k < 10; k++) {
        const a = Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 0.2 : 0.5;
        pts.push([0.5 + r * Math.cos(a), 0.48 + r * Math.sin(a)]);
      }
      p.poly(pts);
    },
  },
  disc: { adv: 1.0, draw: (p) => p.ellipse(0.5, 0.5, 0.5, 0.5) },
  wreath: {
    adv: 1.0,
    draw(p) {
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (1.15 + (k / 8) * 0.7);
        p.ellipse(0.5 + 0.42 * Math.cos(a) - 0.0, 0.62 + 0.42 * Math.sin(a), 0.07, 0.11);
      }
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (-0.15 - (k / 8) * 0.7);
        p.ellipse(0.5 + 0.42 * Math.cos(a), 0.62 + 0.42 * Math.sin(a), 0.07, 0.11);
      }
    },
  },
};
export const ICONS = Object.freeze(Object.keys(ICON_DEFS));

/**
 * @typedef {Object} FaceMetrics
 * @property {string} name
 * @property {number} base index of the cell of the first character of `CHARSET`
 * @property {number} cap cap height in em (height of `Н`)
 * @property {number} xh x-height in em
 * @property {number[]} adv advance width of every character of `CHARSET`, em
 */

/**
 * @typedef {Object} AtlasMetrics what text layout needs, in the main thread and in every worker
 * @property {number} cell texels per cell side
 * @property {number} cols cells per row
 * @property {number} rows
 * @property {number} width texels @property {number} height texels
 * @property {number} cellEm cell side in em @property {number} ox pen origin x in em @property {number} oy
 * @property {number} radius SDF radius in texels
 * @property {string} chars `CHARSET`
 * @property {FaceMetrics[]} faces
 * @property {Object<string, {cell: number, adv: number}>} icons
 */

/**
 * Metrics of an atlas whose fonts were not measured (tests, and a fallback that keeps layout running):
 * every character 0.6 em wide, cap height 0.72 em.
 * @returns {AtlasMetrics}
 */
export function defaultMetrics() {
  const n = CHARSET.length;
  const faces = FACES.map((f, i) => ({ name: f.name, base: i * n, cap: 0.72, xh: 0.52, adv: Array.from(CHARSET, (c) => (c === ' ' ? 0.28 : 0.6)) }));
  const icons = {};
  let cell = FACES.length * n;
  for (const name of ICONS) icons[name] = { cell: cell++, adv: ICON_DEFS[name].adv };
  const rows = Math.ceil(cell / ATLAS_COLS);
  return { cell: CELL, cols: ATLAS_COLS, rows, width: ATLAS_COLS * CELL, height: rows * CELL, cellEm: CELL_EM, ox: ORIGIN_X, oy: ORIGIN_Y, radius: SDF_RADIUS, chars: CHARSET, faces, icons };
}

/**
 * Draw every glyph and pictogram and turn them into distance fields.
 * @param {(w: number, h: number) => any} makeCanvas returns a canvas (OffscreenCanvas or HTMLCanvasElement)
 * @returns {{metrics: AtlasMetrics, data: Uint8Array, ms: number}} `data`: `width × height` bytes, row 0 at the
 *   top of the atlas image (upload with `flipY` false and read cells from the top: see `cellUv`)
 */
export function buildAtlas(makeCanvas) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const metrics = defaultMetrics();
  const { width, height } = metrics;
  const data = new Uint8Array(width * height);
  const canvas = makeCanvas(CELL, CELL);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const sdf = new Uint8Array(CELL * CELL);
  const n = CHARSET.length;
  const blit = (cell) => {
    const cx = (cell % ATLAS_COLS) * CELL;
    const cy = Math.floor(cell / ATLAS_COLS) * CELL;
    const img = g.getImageData(0, 0, CELL, CELL).data;
    sdfFromAlpha(img, CELL, CELL, SDF_RADIUS, sdf, 4, 3);
    for (let y = 0; y < CELL; y++) data.set(sdf.subarray(y * CELL, (y + 1) * CELL), (cy + y) * width + cx);
  };
  const baseY = CELL - ORIGIN_Y * EM_PX;
  const baseX = ORIGIN_X * EM_PX;
  for (let fi = 0; fi < FACES.length; fi++) {
    const face = metrics.faces[fi];
    g.font = FACES[fi].css(EM_PX);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    const capBox = g.measureText('Н');
    const xBox = g.measureText('х');
    if (capBox.actualBoundingBoxAscent > 0) face.cap = capBox.actualBoundingBoxAscent / EM_PX;
    if (xBox.actualBoundingBoxAscent > 0) face.xh = xBox.actualBoundingBoxAscent / EM_PX;
    for (let k = 0; k < n; k++) {
      const ch = CHARSET[k];
      const sx = FACES[fi].sx || 1;
      face.adv[k] = (g.measureText(ch).width * sx) / EM_PX;
      if (ch === ' ') continue;
      g.clearRect(0, 0, CELL, CELL);
      g.fillStyle = '#fff';
      if (sx !== 1) {
        g.save();
        g.translate(baseX, baseY);
        g.scale(sx, 1);
        g.fillText(ch, 0, 0);
        g.restore();
      } else g.fillText(ch, baseX, baseY);
      blit(fi * n + k);
    }
  }
  // Pictograms
  const P = (x, y) => [baseX + x * EM_PX, baseY - y * EM_PX];
  const pen = {
    poly(pts) {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(...P(x, y)) : g.moveTo(...P(x, y))));
      g.closePath();
      g.fill();
    },
    rect(x, y, w, h) {
      pen.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    },
    ellipse(x, y, rx, ry) {
      g.beginPath();
      const [px, py] = P(x, y);
      g.ellipse(px, py, rx * EM_PX, ry * EM_PX, 0, 0, Math.PI * 2);
      g.fill();
    },
    ring(x, y, r, w) {
      g.beginPath();
      const [px, py] = P(x, y);
      g.lineWidth = w * EM_PX;
      g.arc(px, py, r * EM_PX, 0, Math.PI * 2);
      g.stroke();
    },
  };
  for (const name of ICONS) {
    g.clearRect(0, 0, CELL, CELL);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    ICON_DEFS[name].draw(pen);
    blit(metrics.icons[name].cell);
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { metrics, data, ms: t1 - t0 };
}

/**
 * Texture rectangle of a cell, as `[u0, v0, u1, v1]` with v measured from the top row of `data` (a texture
 * uploaded without flipping has its first row at v = 0).
 * @param {AtlasMetrics} m @param {number} cell
 * @returns {number[]}
 */
export function cellUv(m, cell) {
  const cx = cell % m.cols;
  const cy = Math.floor(cell / m.cols);
  return [(cx * m.cell) / m.width, (cy * m.cell) / m.height, ((cx + 1) * m.cell) / m.width, ((cy + 1) * m.cell) / m.height];
}
