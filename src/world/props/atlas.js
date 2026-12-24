/**
 * The face atlas of the street furniture (main thread, canvas): road signs of size II (street.md 10.9), the
 * clock dial, the mark of the Russian Post, the network map of a stop, posters for the columns, light boxes and
 * billboards, and the dynamic slots for the names and route numbers of the stops near the player.
 *
 * Layout of the 2048 × 2048 canvas: the upper half is 8 × 4 static cells of 256 px, cell `id` holds face `id`
 * of kinds.js FACE; the lower half holds the text slots (`TextSlots`).
 */
import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter } from 'three';
import { FACE, POSTERS } from './kinds.js';
import { rng } from '../../core/rng.js';

export const ATLAS = 2048;
const CELL = 256;
const PAD = 8;

const C = {
  red: '#C8201E',
  blue: '#0B4EA2',
  yellow: '#F5C400',
  white: '#F4F4F0',
  black: '#141414',
  frame: '#C8E000',
  stopBlue: '#1E3A6E',
  post: '#0055A6',
};

const FONT = '"DejaVu Sans", "Arial", "Helvetica", sans-serif';
const FONT_COND = '"DejaVu Sans Condensed", "Arial Narrow", "DejaVu Sans", "Arial", sans-serif';

/** UV rectangle (u0, v0, u1, v1) of a static cell, flipY = false (v grows downwards in the canvas). */
export function cellUv(id) {
  const cx = id % 8;
  const cy = Math.floor(id / 8);
  const x0 = cx * CELL + PAD;
  const y0 = cy * CELL + PAD;
  const x1 = (cx + 1) * CELL - PAD;
  const y1 = (cy + 1) * CELL - PAD;
  return [x0 / ATLAS, y1 / ATLAS, x1 / ATLAS, y0 / ATLAS];
}

/* ------------------------------------------------------------------------------------------ helpers */

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function square(g, fill, frame) {
  const s = CELL - 2 * PAD;
  if (frame) {
    g.fillStyle = frame;
    roundRect(g, 0, 0, s, s, 14);
    g.fill();
    g.fillStyle = C.white;
    roundRect(g, 22, 22, s - 44, s - 44, 10);
    g.fill();
    g.fillStyle = fill;
    roundRect(g, 30, 30, s - 60, s - 60, 8);
    g.fill();
    return [30, 30, s - 60];
  }
  g.fillStyle = C.white;
  roundRect(g, 0, 0, s, s, 14);
  g.fill();
  g.fillStyle = fill;
  roundRect(g, 8, 8, s - 16, s - 16, 10);
  g.fill();
  return [8, 8, s - 16];
}

function disc(g, fill, rim) {
  const s = CELL - 2 * PAD;
  const r = s / 2;
  g.fillStyle = C.white;
  g.beginPath();
  g.arc(r, r, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = rim;
  g.beginPath();
  g.arc(r, r, r - 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fill;
  g.beginPath();
  g.arc(r, r, r - 32, 0, Math.PI * 2);
  g.fill();
}

function walker(g, cx, cy, h, col) {
  // a striding figure of the crossing sign
  const s = h / 100;
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx + 4 * s, cy - 40 * s, 9 * s, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 11 * s;
  g.beginPath();
  g.moveTo(cx + 2 * s, cy - 28 * s);
  g.lineTo(cx - 3 * s, cy + 6 * s);
  g.stroke();
  g.lineWidth = 8 * s;
  g.beginPath();
  g.moveTo(cx - 3 * s, cy + 6 * s);
  g.lineTo(cx - 18 * s, cy + 46 * s);
  g.moveTo(cx - 3 * s, cy + 6 * s);
  g.lineTo(cx + 10 * s, cy + 24 * s);
  g.lineTo(cx + 20 * s, cy + 46 * s);
  g.moveTo(cx + 1 * s, cy - 22 * s);
  g.lineTo(cx - 16 * s, cy - 2 * s);
  g.moveTo(cx + 1 * s, cy - 22 * s);
  g.lineTo(cx + 20 * s, cy - 8 * s);
  g.stroke();
}

function busIcon(g, x, y, w, col, tram) {
  const h = w * 0.62;
  g.fillStyle = col;
  roundRect(g, x, y, w, h, w * 0.08);
  g.fill();
  // windows
  g.fillStyle = C.white;
  const n = 4;
  for (let k = 0; k < n; k++) {
    const wx = x + w * 0.08 + k * w * 0.22;
    roundRect(g, wx, y + h * 0.14, w * 0.17, h * 0.36, 4);
    g.fill();
  }
  // wheels
  g.fillStyle = col;
  for (const fx of [0.22, 0.78]) {
    g.beginPath();
    g.arc(x + w * fx, y + h, w * 0.1, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = C.white;
  for (const fx of [0.22, 0.78]) {
    g.beginPath();
    g.arc(x + w * fx, y + h, w * 0.04, 0, Math.PI * 2);
    g.fill();
  }
  if (tram) {
    g.strokeStyle = col;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + w * 0.5, y);
    g.lineTo(x + w * 0.35, y - h * 0.32);
    g.lineTo(x + w * 0.62, y - h * 0.32);
    g.stroke();
  }
}

/* ------------------------------------------------------------------------------------------ designs */

const DESIGNS = {
  [FACE.CROSS](g) {
    const [x, y, s] = square(g, C.blue, C.frame);
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(x + s * 0.5, y + s * 0.1);
    g.lineTo(x + s * 0.93, y + s * 0.88);
    g.lineTo(x + s * 0.07, y + s * 0.88);
    g.closePath();
    g.fill();
    // zebra under the walker
    g.fillStyle = C.black;
    for (let k = 0; k < 4; k++) g.fillRect(x + s * (0.26 + k * 0.13), y + s * 0.8, s * 0.07, s * 0.05);
    walker(g, x + s * 0.5, y + s * 0.56, s * 0.42, C.black);
  },
  [FACE.BUS](g) {
    const [x, y, s] = square(g, C.blue);
    g.fillStyle = C.white;
    roundRect(g, x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76, 8);
    g.fill();
    busIcon(g, x + s * 0.2, y + s * 0.34, s * 0.6, C.black, false);
  },
  [FACE.TRAM](g) {
    const [x, y, s] = square(g, C.blue);
    g.fillStyle = C.white;
    roundRect(g, x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76, 8);
    g.fill();
    busIcon(g, x + s * 0.2, y + s * 0.4, s * 0.6, C.black, true);
  },
  [FACE.NOSTOP](g) {
    disc(g, C.blue, C.red);
    const s = CELL - 2 * PAD;
    g.strokeStyle = C.red;
    g.lineWidth = 26;
    g.beginPath();
    const a = s * 0.24;
    const b = s * 0.76;
    g.moveTo(a, a);
    g.lineTo(b, b);
    g.moveTo(b, a);
    g.lineTo(a, b);
    g.stroke();
  },
  [FACE.NOENTRY](g) {
    disc(g, C.red, C.red);
    const s = CELL - 2 * PAD;
    g.fillStyle = C.white;
    g.fillRect(s * 0.18, s * 0.42, s * 0.64, s * 0.16);
  },
  [FACE.ONEWAY](g) {
    const [x, y, s] = square(g, C.blue);
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(x + s * 0.5, y + s * 0.12);
    g.lineTo(x + s * 0.78, y + s * 0.42);
    g.lineTo(x + s * 0.6, y + s * 0.42);
    g.lineTo(x + s * 0.6, y + s * 0.88);
    g.lineTo(x + s * 0.4, y + s * 0.88);
    g.lineTo(x + s * 0.4, y + s * 0.42);
    g.lineTo(x + s * 0.22, y + s * 0.42);
    g.closePath();
    g.fill();
  },
  [FACE.GIVEWAY](g) {
    const s = CELL - 2 * PAD;
    const tri = (m, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(m * 1.15, m * 0.8 + s * 0.06);
      g.lineTo(s - m * 1.15, m * 0.8 + s * 0.06);
      g.lineTo(s / 2, s * 0.92 - m * 1.3);
      g.closePath();
      g.fill();
    };
    tri(0, C.white);
    tri(8, C.red);
    tri(36, C.white);
  },
  [FACE.MAIN](g) {
    const s = CELL - 2 * PAD;
    const dia = (m, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(s / 2, m);
      g.lineTo(s - m, s / 2);
      g.lineTo(s / 2, s - m);
      g.lineTo(m, s / 2);
      g.closePath();
      g.fill();
    };
    dia(0, C.black);
    dia(5, C.white);
    dia(40, C.yellow);
  },
  [FACE.PARKING](g) {
    const [x, y, s] = square(g, C.blue);
    g.fillStyle = C.white;
    g.font = `bold ${Math.round(s * 0.78)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('P', x + s / 2, y + s * 0.54);
  },
  [FACE.TOW](g) {
    const s = CELL - 2 * PAD;
    const h = s / 2;
    g.fillStyle = C.black;
    roundRect(g, 0, h / 2 - 2, s, h + 4, 8);
    g.fill();
    g.fillStyle = C.white;
    roundRect(g, 4, h / 2 + 2, s - 8, h - 4, 6);
    g.fill();
    // a tow truck lifting a car
    g.fillStyle = C.black;
    const y0 = h / 2 + h * 0.62;
    g.fillRect(s * 0.1, y0 - h * 0.22, s * 0.36, h * 0.2);
    g.fillRect(s * 0.3, y0 - h * 0.36, s * 0.14, h * 0.16);
    g.beginPath();
    g.moveTo(s * 0.46, y0 - h * 0.12);
    g.lineTo(s * 0.62, y0 - h * 0.3);
    g.lineTo(s * 0.9, y0 - h * 0.22);
    g.lineTo(s * 0.9, y0 - h * 0.06);
    g.lineTo(s * 0.6, y0 - h * 0.12);
    g.closePath();
    g.fill();
    for (const fx of [0.17, 0.38, 0.82]) {
      g.beginPath();
      g.arc(s * fx, y0, h * 0.08, 0, Math.PI * 2);
      g.fill();
    }
  },
  [FACE.PAID](g) {
    const s = CELL - 2 * PAD;
    const h = s / 2;
    g.fillStyle = C.black;
    roundRect(g, 0, h / 2 - 2, s, h + 4, 8);
    g.fill();
    g.fillStyle = C.white;
    roundRect(g, 4, h / 2 + 2, s - 8, h - 4, 6);
    g.fill();
    g.fillStyle = C.black;
    for (const [fx, r] of [
      [0.36, 0.28],
      [0.56, 0.24],
    ]) {
      g.beginPath();
      g.arc(s * fx, h, h * r, 0, Math.PI * 2);
      g.lineWidth = 7;
      g.strokeStyle = C.black;
      g.stroke();
    }
    g.font = `bold ${Math.round(h * 0.42)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('₽', s * 0.36, h + 2);
  },
  [FACE.DIAL](g) {
    const s = CELL - 2 * PAD;
    const r = s / 2;
    g.fillStyle = '#F2F0E8';
    g.beginPath();
    g.arc(r, r, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1A1A1A';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(r, r, r - 6, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const big = k % 5 === 0;
      const r0 = r - (big ? 34 : 18);
      g.lineWidth = big ? 9 : 3;
      g.beginPath();
      g.moveTo(r + Math.sin(a) * r0, r - Math.cos(a) * r0);
      g.lineTo(r + Math.sin(a) * (r - 10), r - Math.cos(a) * (r - 10));
      g.stroke();
    }
    g.fillStyle = '#1A1A1A';
    g.font = `bold 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [n, a] of [
      ['12', 0],
      ['3', 90],
      ['6', 180],
      ['9', 270],
    ]) {
      const rr = r - 62;
      g.fillText(n, r + Math.sin((a * Math.PI) / 180) * rr, r - Math.cos((a * Math.PI) / 180) * rr + 2);
    }
  },
  [FACE.POST](g) {
    const s = CELL - 2 * PAD;
    g.fillStyle = C.post;
    g.fillRect(0, s * 0.3, s, s * 0.4);
    g.fillStyle = C.white;
    g.font = `bold ${Math.round(s * 0.12)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ПОЧТА', s * 0.6, s * 0.42);
    g.fillText('РОССИИ', s * 0.6, s * 0.58);
    // the emblem: a stylised envelope-eagle
    g.beginPath();
    g.moveTo(s * 0.06, s * 0.38);
    g.lineTo(s * 0.26, s * 0.38);
    g.lineTo(s * 0.16, s * 0.5);
    g.closePath();
    g.fill();
    g.fillRect(s * 0.06, s * 0.52, s * 0.2, s * 0.1);
  },
  [FACE.MAP](g) {
    const s = CELL - 2 * PAD;
    g.fillStyle = '#F3F1EA';
    g.fillRect(0, 0, s, s);
    g.fillStyle = C.stopBlue;
    g.fillRect(0, 0, s, s * 0.12);
    g.fillStyle = C.white;
    g.font = `bold ${Math.round(s * 0.07)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('СХЕМА МАРШРУТОВ', s / 2, s * 0.06);
    const R = rng('props-map');
    // the river and the routes
    g.strokeStyle = '#9CC3D9';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(0, s * 0.45);
    g.bezierCurveTo(s * 0.3, s * 0.3, s * 0.6, s * 0.6, s, s * 0.4);
    g.stroke();
    const cols = ['#D6262B', '#2A7BC0', '#3BA54A', '#F2A31B', '#7A3E9D', '#1B9AAA'];
    for (const col of cols) {
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.beginPath();
      let x = R.range(0, s * 0.2);
      let y = R.range(s * 0.2, s * 0.95);
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        if (k % 2) x += R.range(s * 0.12, s * 0.28);
        else y += R.range(-s * 0.25, s * 0.25);
        y = Math.max(s * 0.16, Math.min(s * 0.96, y));
        g.lineTo(x, y);
      }
      g.stroke();
    }
  },
};

const POSTER_WORDS = ['ТЕАТР', 'КОНЦЕРТ', 'ВЫСТАВКА', 'БАЛЕТ', 'ФИЛАРМОНИЯ', 'ЦИРК', 'ОПЕРА', 'КИНО', 'ДЖАЗ', 'ЛЕБЕДИНОЕ ОЗЕРО', 'МУЗЕЙ', 'ФЕСТИВАЛЬ'];

/**
 * The posters are printed bills in two inks on a paper ground, not screens: `[ground top, ground foot, shape, ink]`. Quiet
 * on purpose, or a lit pillar is the first thing one sees on a square of ochre and grey palaces.
 */
const POSTER_INKS = [
  ['#E9E1CF', '#DDD2BA', '#8C2B25', '#1E1B19'], // cream, oxblood
  ['#22303F', '#34475A', '#566F80', '#F3EEE2'], // night blue
  ['#D9D4C8', '#CFC8B8', '#5E6B5A', '#22211F'], // stone grey, sage
  ['#3A3F4A', '#565C68', '#C7C9CC', '#F5F2EA'], // slate, silver
  ['#5A1F22', '#74302E', '#8F5F35', '#F6EEDC'], // wine, bronze
  ['#DCD0B4', '#D0C2A2', '#A8573C', '#231A14'], // straw, brick red
  ['#1C1D20', '#2A2B30', '#A9793C', '#EFE7D4'], // black, old gold
  ['#C9CDD0', '#BAC0C4', '#8FA3B0', '#17191C'], // pale steel
];

function drawPoster(g, k) {
  const s = CELL - 2 * PAD;
  const R = rng('props-poster', k);
  const w = s * (1.4 / 3.0);
  const x0 = (s - w) / 2;
  const inks = POSTER_INKS[k % POSTER_INKS.length];
  const bg = g.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, inks[0]);
  bg.addColorStop(1, inks[1]);
  // posters fill the whole cell; the face is 1.4 × 3.0, so the art is drawn squeezed and the quad stretches it
  g.save();
  g.scale(s / w, 1);
  g.translate(-x0, 0);
  g.fillStyle = bg;
  g.fillRect(x0, 0, w, s);
  // a big shape
  g.fillStyle = inks[2];
  g.beginPath();
  if (k % 3 === 0) g.arc(x0 + w * R.range(0.3, 0.7), s * R.range(0.3, 0.5), w * R.range(0.25, 0.42), 0, Math.PI * 2);
  else if (k % 3 === 1) {
    g.moveTo(x0, s * 0.62);
    g.lineTo(x0 + w, s * 0.2);
    g.lineTo(x0 + w, s * 0.45);
    g.lineTo(x0, s * 0.85);
  } else g.rect(x0 + w * 0.12, s * 0.12, w * 0.76, s * 0.42);
  g.fill();
  // a figure silhouette on some
  if (k % 2 === 0) {
    g.fillStyle = 'rgba(10,10,14,0.75)';
    g.beginPath();
    g.ellipse(x0 + w * 0.5, s * 0.3, w * 0.07, w * 0.09, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(x0 + w * 0.36, s * 0.62);
    g.quadraticCurveTo(x0 + w * 0.5, s * 0.28, x0 + w * 0.64, s * 0.62);
    g.fill();
  }
  // the title
  const word = POSTER_WORDS[k % POSTER_WORDS.length];
  g.fillStyle = inks[3];
  let fs = Math.round(w * 0.2);
  g.font = `bold ${fs}px ${FONT_COND}`;
  while (g.measureText(word).width > w * 0.86 && fs > 8) {
    fs -= 2;
    g.font = `bold ${fs}px ${FONT_COND}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, x0 + w / 2, s * 0.72);
  g.font = `${Math.round(w * 0.075)}px ${FONT}`;
  g.fillText(['12+', 'СБ ВС', '19:00', 'ДО 30.09', '0+', 'ПРЕМЬЕРА'][k % 6], x0 + w / 2, s * 0.82);
  g.fillRect(x0 + w * 0.2, s * 0.88, w * 0.6, 3);
  g.restore();
}

/* -------------------------------------------------------------------------------------- text slots */

/**
 * Dynamic text cells in the lower half of the atlas: `band` 1000 × 52 px (stop name along a shelter roof),
 * `plate` 248 × 176 (route numbers), `small` 248 × 60 (stop name plate on a post).
 */
const SLOT_KINDS = {
  band: { w: 1016, h: 52, cols: 2, rows: 10, y0: 1024 },
  plate: { w: 248, h: 176, cols: 8, rows: 2, y0: 1024 + 10 * 56 },
  small: { w: 248, h: 60, cols: 8, rows: 1, y0: 1024 + 10 * 56 + 2 * 184 },
};

export class TextSlots {
  constructor() {
    /** @type {Map<string, {kind: string, k: number, key: string, used: number}>} */
    this.byKey = new Map();
    this.free = {};
    for (const [kind, S] of Object.entries(SLOT_KINDS)) {
      this.free[kind] = [];
      for (let k = S.cols * S.rows - 1; k >= 0; k--) this.free[kind].push(k);
    }
    this.frame = 0;
  }

  /** Pixel rectangle of a slot. */
  rect(kind, k) {
    const S = SLOT_KINDS[kind];
    const cw = ATLAS / S.cols;
    const x = (k % S.cols) * cw + (cw - S.w) / 2;
    const y = S.y0 + Math.floor(k / S.cols) * (S.h + 8) + 4;
    return [Math.round(x), Math.round(y), S.w, S.h];
  }

  uv(kind, k) {
    const [x, y, w, h] = this.rect(kind, k);
    return [(x + 2) / ATLAS, (y + h - 2) / ATLAS, (x + w - 2) / ATLAS, (y + 2) / ATLAS];
  }

  /**
   * Get (or make) the slot for a text. `draw(g, x, y, w, h)` paints it when it is new.
   * @returns {{kind: string, k: number}|null} null when the kind is full
   */
  get(kind, key, draw, g) {
    const full = kind + '|' + key;
    let s = this.byKey.get(full);
    if (s) {
      s.used = this.frame;
      return s;
    }
    let k = this.free[kind].pop();
    if (k === undefined) {
      // evict the least recently used slot of this kind not used this round
      let old = null;
      for (const v of this.byKey.values()) if (v.kind === kind && v.used < this.frame && (!old || v.used < old.used)) old = v;
      if (!old) return null;
      this.byKey.delete(old.kind + '|' + old.key);
      k = old.k;
    }
    s = { kind, k, key, used: this.frame };
    this.byKey.set(full, s);
    const [x, y, w, h] = this.rect(kind, k);
    g.clearRect(x - 2, y - 2, w + 4, h + 4);
    draw(g, x, y, w, h);
    this.dirty = true;
    return s;
  }
}

/** Paint the name of a stop: white capitals on the dark blue band. */
export function drawName(g, x, y, w, h, text) {
  g.fillStyle = C.stopBlue;
  g.fillRect(x, y, w, h);
  g.fillStyle = C.white;
  const t = (text || 'ОСТАНОВКА').toUpperCase();
  let fs = Math.round(h * 0.7);
  g.font = `bold ${fs}px ${FONT_COND}`;
  while (g.measureText(t).width > w * 0.94 && fs > 10) {
    fs -= 1;
    g.font = `bold ${fs}px ${FONT_COND}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x + w / 2, y + h / 2 + 1);
}

/** Paint the route plate: black numbers on white, the kind of transport over them. */
export function drawRoutes(g, x, y, w, h, routes, type) {
  g.fillStyle = '#F6F6F2';
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#1A1A1A';
  g.lineWidth = 4;
  g.strokeRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle = type === 'tram' ? '#C8201E' : type === 'trolleybus' ? '#0B4EA2' : '#1A7F3C';
  g.fillRect(x + 4, y + 4, w - 8, 30);
  g.fillStyle = C.white;
  g.font = `bold 22px ${FONT_COND}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(type === 'tram' ? 'ТРАМВАЙ' : type === 'trolleybus' ? 'ТРОЛЛЕЙБУС' : 'АВТОБУС', x + w / 2, y + 20);
  const list = routes.length ? routes.slice(0, 12) : ['—'];
  const cols = list.length <= 2 ? list.length : list.length <= 6 ? 3 : 4;
  const rows = Math.ceil(list.length / cols);
  const cw = (w - 16) / cols;
  const rh = Math.min(64, (h - 44) / rows);
  g.fillStyle = '#111';
  let fs = Math.round(rh * 0.8);
  g.font = `bold ${fs}px ${FONT_COND}`;
  for (const r of list) {
    while (g.measureText(String(r)).width > cw * 0.92 && fs > 10) {
      fs -= 1;
      g.font = `bold ${fs}px ${FONT_COND}`;
    }
  }
  list.forEach((r, k) => {
    const cx = x + 8 + cw * ((k % cols) + 0.5);
    const cy = y + 40 + rh * (Math.floor(k / cols) + 0.5);
    g.fillText(String(r), cx, cy);
  });
}

/**
 * Build the atlas.
 * @returns {{canvas: HTMLCanvasElement|OffscreenCanvas, g: CanvasRenderingContext2D, texture: CanvasTexture, slots: TextSlots}}
 */
export function createAtlas() {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(ATLAS, ATLAS);
  canvas.width = ATLAS;
  canvas.height = ATLAS;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, ATLAS, ATLAS);
  const paint = (id, fn) => {
    const cx = id % 8;
    const cy = Math.floor(id / 8);
    g.save();
    g.translate(cx * CELL + PAD, cy * CELL + PAD);
    fn(g);
    g.restore();
  };
  for (const [id, fn] of Object.entries(DESIGNS)) paint(Number(id), fn);
  for (let k = 0; k < POSTERS; k++) paint(FACE.POSTER + k, (gg) => drawPoster(gg, k));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return { canvas, g, texture, slots: new TextSlots() };
}
