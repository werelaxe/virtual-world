/**
 * Inscriptions and clock faces of one landmark mesh, drawn into a canvas on the main thread (the worker only
 * reserved a quad for each, see kit/text.js): the letters in white (their colour and material come from the
 * vertex attributes of the quad: dark paint, bronze, gilding), the clock dials in their own colours, with hands
 * that show the simulated time and move every simulated minute.
 *
 * One small texture per text mesh (one per model and level), freed with it. Fonts are the system's serif and
 * sans faces: nothing is downloaded.
 */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

const SERIF = '"Times New Roman", "Liberation Serif", "DejaVu Serif", "Noto Serif", Georgia, serif';
const SANS = '"Liberation Sans", "DejaVu Sans", "Noto Sans", Arial, sans-serif';
const PAD = 4;
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** Pixels per letter height (text) and per dial (clocks) at each level. */
const DENSITY = { near: { cap: 44, clock: 192 }, mid: { cap: 18, clock: 64 }, far: { cap: 8, clock: 24 } };

/**
 * @typedef {Object} AtlasRect
 * @property {number} x @property {number} y @property {number} w @property {number} h canvas pixels
 */

export class TextAtlas {
  /**
   * @param {Object[]} items the `items` of a build result (`{type: 'text'|'clock', v0, w, h, ...}`)
   * @param {'near'|'mid'|'far'} lod
   */
  constructor(items, lod) {
    this.items = items;
    const dens = DENSITY[lod] || DENSITY.near;
    /** @type {AtlasRect[]} */
    this.rects = [];
    // sizes in pixels
    const sizes = items.map((it) => {
      if (it.type === 'clock') return [dens.clock, dens.clock];
      const ppm = dens.cap / Math.max(0.01, it.cap || 0.3);
      let w = Math.ceil(it.w * ppm), h = Math.ceil(it.h * ppm);
      const s = Math.min(1, 2040 / w, 1020 / h);
      return [Math.max(4, Math.floor(w * s)), Math.max(4, Math.floor(h * s))];
    });
    // shelf packing, tallest first
    const order = sizes.map((_, i) => i).sort((a, b) => sizes[b][1] - sizes[a][1]);
    const W = Math.min(2048, pow2(Math.max(64, ...sizes.map((s) => s[0] + 2 * PAD))));
    let x = 0, y = 0, shelf = 0;
    for (const i of order) {
      const [w, h] = sizes[i];
      if (x + w + 2 * PAD > W) {
        x = 0;
        y += shelf;
        shelf = 0;
      }
      this.rects[i] = { x: x + PAD, y: y + PAD, w, h };
      x += w + 2 * PAD;
      shelf = Math.max(shelf, h + 2 * PAD);
    }
    const H = pow2(Math.max(16, y + shelf));
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = /** @type {CanvasRenderingContext2D} */ (this.canvas.getContext('2d'));
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 4;
    this.clocks = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type === 'clock') this.clocks.push(i);
      else this.drawText(items[i], this.rects[i]);
    }
    this.minute = -1;
  }

  /**
   * Point the uv of every reserved quad at its rectangle (the quads were written with uv 0..1).
   * @param {import('three').BufferGeometry} geometry the text mesh
   */
  mapUvs(geometry) {
    const uv = geometry.getAttribute('uv');
    const W = this.canvas.width, H = this.canvas.height;
    for (let i = 0; i < this.items.length; i++) {
      const r = this.rects[i], v0 = this.items[i].v0;
      const u0 = r.x / W, u1 = (r.x + r.w) / W, vb = 1 - (r.y + r.h) / H, vt = 1 - r.y / H;
      for (let k = 0; k < 4; k++) {
        const a = uv.getX(v0 + k), b = uv.getY(v0 + k);
        uv.setXY(v0 + k, u0 + a * (u1 - u0), vb + b * (vt - vb));
      }
    }
    uv.needsUpdate = true;
  }

  /** @param {Object} it @param {AtlasRect} r */
  drawText(it, r) {
    const g = this.g;
    const lines = String(it.text).split('\n');
    const capPx = r.h / (lines.length * 1.45);
    const family = it.font === 'sans' ? SANS : SERIF;
    const weight = it.bold ? 'bold ' : '';
    // calibrate the font size on the height of a capital
    g.font = `${weight}100px ${family}`;
    const m = g.measureText('НЕ');
    const asc = m.actualBoundingBoxAscent > 1 ? m.actualBoundingBoxAscent : 70;
    const fontPx = (100 * capPx) / asc;
    g.save();
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    g.font = `${weight}${fontPx.toFixed(2)}px ${family}`;
    if ('letterSpacing' in g) g.letterSpacing = `${((it.spacing || 0) * capPx).toFixed(2)}px`;
    g.fillStyle = '#ffffff';
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const w = g.measureText(line).width;
      const sx = w > r.w * 0.98 ? (r.w * 0.98) / w : 1;
      const lw = w * sx;
      const x = it.align === 'left' ? r.x : it.align === 'right' ? r.x + r.w - lw : r.x + (r.w - lw) / 2;
      const y = r.y + capPx * 1.15 + i * capPx * 1.45;
      g.save();
      g.translate(x, y);
      g.scale(sx, 1);
      g.fillText(line, 0, 0);
      g.restore();
    }
    g.restore();
  }

  /** @param {Object} it @param {AtlasRect} r @param {number} hours local time 0..24 */
  drawClock(it, r, hours) {
    const g = this.g;
    const R = r.w / 2, cx = r.x + R, cy = r.y + R;
    g.clearRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fillStyle = it.face;
    g.fill();
    g.strokeStyle = it.ink;
    g.fillStyle = it.ink;
    g.lineWidth = Math.max(1, R * 0.025);
    g.beginPath();
    g.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2, big = k % 5 === 0;
      const r0 = R * (big ? 0.8 : 0.85), r1 = R * 0.9;
      g.lineWidth = Math.max(1, R * (big ? 0.03 : 0.012));
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      g.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      g.stroke();
    }
    if (it.numerals !== 'ticks' && R >= 20) {
      g.font = `${Math.round(R * 0.17)}px ${SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const label = it.numerals === 'arabic' ? String(k === 0 ? 12 : k) : ROMAN[k];
        g.fillText(label, cx + Math.sin(a) * R * 0.66, cy - Math.cos(a) * R * 0.66);
      }
    }
    const t = (((hours + (it.offset || 0) / 60) % 24) + 24) % 24;
    const min = (t * 60) % 60;
    const hand = (angle, len, width) => {
      g.lineWidth = Math.max(1, width);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx - Math.sin(angle) * len * 0.15, cy + Math.cos(angle) * len * 0.15);
      g.lineTo(cx + Math.sin(angle) * len, cy - Math.cos(angle) * len);
      g.stroke();
    };
    hand((((t % 12) + 0) / 12) * Math.PI * 2, R * 0.5, R * 0.07);
    hand((min / 60) * Math.PI * 2, R * 0.76, R * 0.045);
    g.beginPath();
    g.arc(cx, cy, R * 0.06, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /**
   * Redraw the clocks when the simulated minute changed. Cheap to call every frame.
   * @param {number} hours local time 0..24
   * @returns {boolean} true when the texture changed
   */
  update(hours) {
    if (!this.clocks.length && this.minute >= 0) return false;
    const minute = Math.floor(hours * 60);
    if (minute === this.minute) return false;
    this.minute = minute;
    for (const i of this.clocks) this.drawClock(this.items[i], this.rects[i], hours);
    this.texture.needsUpdate = true;
    return true;
  }

  /** Bytes of the canvas (for the memory counters). */
  get bytes() {
    return this.canvas.width * this.canvas.height * 4 * 1.33;
  }

  dispose() {
    this.texture.dispose();
    this.canvas.width = this.canvas.height = 0;
  }
}

function pow2(v) {
  let p = 1;
  while (p < v) p *= 2;
  return p;
}
