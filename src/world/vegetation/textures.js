/**
 * Procedural textures of the vegetation, drawn on canvases at start-up (no downloaded art).
 *
 * - `createLeafAtlas()`: a 4 x 4 atlas of leaf clusters, one cell per `LEAF` kind (species.js). Packed channels,
 *   each drawn on its own canvas so that none is lost to premultiplied alpha:
 *   R leaf coverage; G the id of the leaf (0..1, premultiplied by R); B how far the pixel lies from the leaf's
 *   stalk (0 at the stalk, 1 at the tip, premultiplied by R: young leaves are small); A coverage of the bare
 *   twigs that carry the leaves (what a card shows in winter).
 *   A card's attachment point (where its twig meets the branch) is the middle of the v = 0 edge.
 * - `createBarkTexture()`: R furrowed bark, G birch (dark lenticels and patches on white), B scaly plates; tileable.
 */
import { DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { Rng } from '../../core/rng.js';
import { LEAF } from './species.js';

export const ATLAS_GRID = 4;
/** Pixels of one atlas cell. */
export const LEAF_CELL_PX = 256;
const CELL = LEAF_CELL_PX;

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/* ------------------------------------------------------------------------------------------ leaves */

/** Outline of one leaf of a kind, in leaf units: stalk at (0, 0), tip at (0, 1). */
function leafPath(ctx, kind, r) {
  ctx.beginPath();
  switch (kind) {
    case LEAF.HEART: {
      // cordate with a drawn-out tip
      ctx.moveTo(0, 0.05);
      ctx.bezierCurveTo(-0.55, -0.12, -0.62, 0.55, 0, 1);
      ctx.bezierCurveTo(0.62, 0.55, 0.55, -0.12, 0, 0.05);
      break;
    }
    case LEAF.PALMATE: {
      // five pointed lobes
      const lobes = [-1.25, -0.65, 0, 0.65, 1.25];
      ctx.moveTo(0, 0.08);
      for (let k = 0; k < lobes.length; k++) {
        const a = lobes[k];
        const L = k === 2 ? 1 : k === 1 || k === 3 ? 0.85 : 0.55;
        const tx = Math.sin(a) * L;
        const ty = 0.25 + Math.cos(a) * L * 0.85;
        const ia = a + 0.32;
        ctx.lineTo(Math.sin(a - 0.22) * L * 0.55, 0.25 + Math.cos(a - 0.22) * L * 0.5);
        ctx.lineTo(tx, ty);
        ctx.lineTo(Math.sin(ia) * L * 0.5, 0.25 + Math.cos(ia) * L * 0.45);
      }
      ctx.closePath();
      break;
    }
    case LEAF.OVATE: {
      ctx.moveTo(0, 0.04);
      ctx.bezierCurveTo(-0.6, 0.15, -0.45, 0.7, 0, 1);
      ctx.bezierCurveTo(0.45, 0.7, 0.6, 0.15, 0, 0.04);
      break;
    }
    case LEAF.SMALL:
    case LEAF.SHRUB: {
      ctx.moveTo(0, 0.02);
      ctx.bezierCurveTo(-0.42, 0.2, -0.35, 0.75, 0, 1);
      ctx.bezierCurveTo(0.35, 0.75, 0.42, 0.2, 0, 0.02);
      break;
    }
    case LEAF.OAK: {
      // oblong with rounded lobes
      ctx.moveTo(0, 0.02);
      const n = 4;
      for (let side = -1; side <= 1; side += 2) {
        ctx.moveTo(0, 0.02);
        for (let k = 0; k < n; k++) {
          const y0 = 0.05 + (k / n) * 0.9;
          const y1 = 0.05 + ((k + 0.5) / n) * 0.9;
          const y2 = 0.05 + ((k + 1) / n) * 0.9;
          const w = 0.32 * Math.sin(Math.PI * (0.2 + 0.7 * (k / n))) + 0.06;
          ctx.quadraticCurveTo(side * w * 0.45, y0 + 0.04, side * w, y1);
          ctx.quadraticCurveTo(side * w * 0.5, y2 - 0.02, side * 0.08, y2);
        }
        ctx.lineTo(0, 1);
      }
      break;
    }
    case LEAF.NARROW: {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-0.16, 0.25, -0.14, 0.7, 0, 1);
      ctx.bezierCurveTo(0.14, 0.7, 0.16, 0.25, 0, 0);
      break;
    }
    default: {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-0.4, 0.2, -0.4, 0.8, 0, 1);
      ctx.bezierCurveTo(0.4, 0.8, 0.4, 0.2, 0, 0);
    }
  }
}

/**
 * Generate the twigs and the leaves of one cell.
 * @returns {{twigs: Array<{x0:number,y0:number,x1:number,y1:number,w:number}>, leaves: Array<Object>}}
 */
function cellLayout(kind, seed) {
  const r = new Rng(seed);
  const twigs = [];
  const leaves = [];
  const S = CELL;
  // main twig from the attachment point (middle of the top edge in canvas = v 0) into the cell
  const grow = (x, y, a, length, width, depth) => {
    const segs = 3;
    let px = x;
    let py = y;
    let ang = a;
    const pts = [];
    for (let k = 0; k < segs; k++) {
      ang += (r.next() - 0.5) * 0.35;
      const nx = px + Math.sin(ang) * (length / segs);
      const ny = py + Math.cos(ang) * (length / segs);
      twigs.push({ x0: px, y0: py, x1: nx, y1: ny, w: width * (1 - 0.25 * k) });
      pts.push([nx, ny, ang]);
      px = nx;
      py = ny;
    }
    if (depth > 0) {
      const kids = depth === 2 ? 4 + Math.floor(r.next() * 3) : 2 + Math.floor(r.next() * 2);
      for (let q = 0; q < kids; q++) {
        const p = pts[Math.min(pts.length - 1, Math.floor(r.next() * pts.length))];
        const side = q % 2 ? 1 : -1;
        grow(p[0], p[1], p[2] + side * (0.5 + r.next() * 0.5), length * (0.45 + r.next() * 0.25), width * 0.6, depth - 1);
      }
    }
    return pts;
  };
  const needle = kind === LEAF.SPRUCE || kind === LEAF.PINE || kind === LEAF.LARCH;
  grow(S / 2, 2, (r.next() - 0.5) * 0.3, S * (needle ? 0.92 : 0.8), needle ? 3.2 : 2.6, 2);

  if (needle) {
    // needles or tufts along every twig
    for (const t of twigs) {
      const L = Math.hypot(t.x1 - t.x0, t.y1 - t.y0);
      const n = Math.ceil(L / (kind === LEAF.SPRUCE ? 2.2 : kind === LEAF.PINE ? 9 : 7));
      for (let k = 0; k < n; k++) {
        const f = (k + r.next()) / n;
        leaves.push({ x: t.x0 + (t.x1 - t.x0) * f, y: t.y0 + (t.y1 - t.y0) * f, a: Math.atan2(t.x1 - t.x0, t.y1 - t.y0), id: r.next(), kind });
      }
    }
    return { twigs, leaves };
  }
  // Leaves on the shoots round every twig. A cell is about 2.1 m of a tree twenty metres high, 8 mm to the pixel:
  // the leaf of a lime is 9 cm, of a birch 5, of a maple 14, the whole leaf of an ash or a chestnut 25. `[size,
  // number]`: together they cover well over half of the cell, in clumps
  // (an old lime of the Summer Garden shows little sky through its crown).
  const [L0, count, reach] = {
    [LEAF.HEART]: [12, 480, 16],
    [LEAF.PALMATE]: [17, 340, 17],
    [LEAF.OVATE]: [12, 480, 16],
    [LEAF.SMALL]: [8, 880, 14],
    [LEAF.PINNATE]: [31, 210, 8],
    [LEAF.CHESTNUT]: [32, 84, 9],
    [LEAF.OAK]: [15, 450, 15],
    [LEAF.NARROW]: [14, 460, 15],
    [LEAF.SHRUB]: [13, 150, 0],
  }[kind] || [14, 300, 12];
  for (let k = 0; k < count; k++) {
    const t = twigs[Math.floor(r.next() * twigs.length)];
    const f = 0.25 + 0.75 * r.next();
    const along = Math.atan2(t.x1 - t.x0, t.y1 - t.y0);
    const side = r.next() < 0.5 ? -1 : 1, a = along + side * (0.5 + r.next() * 0.8);
    // the leaf stands off its twig by a shoot too fine to draw
    const off = reach * r.next() ** 0.7, b = along + side * (0.7 + 0.9 * r.next());
    const x = t.x0 + (t.x1 - t.x0) * f + Math.sin(b) * off;
    const y = t.y0 + (t.y1 - t.y0) * f + Math.cos(b) * off;
    leaves.push({ x, y, a, L: L0 * (0.7 + 0.5 * r.next()), id: r.next(), kind });
  }
  return { twigs, leaves };
}

/** Draw one leaf (or one needle unit) into a channel context with a fill decided by `fill(leaf)`. */
function drawLeaf(ctx, lf, fillMode) {
  const k = lf.kind;
  ctx.save();
  ctx.translate(lf.x, lf.y);
  ctx.rotate(-lf.a);
  if (k === LEAF.SPRUCE || k === LEAF.PINE || k === LEAF.LARCH) {
    const n = k === LEAF.SPRUCE ? 2 : k === LEAF.PINE ? 5 : 9;
    const nl = k === LEAF.SPRUCE ? 11 : k === LEAF.PINE ? 24 : 9;
    ctx.lineWidth = k === LEAF.SPRUCE ? 1.7 : k === LEAF.PINE ? 1.3 : 1.1;
    ctx.lineCap = 'round';
    for (let q = 0; q < n; q++) {
      const a = k === LEAF.SPRUCE ? (q === 0 ? -1 : 1) * (0.9 + 0.2 * Math.sin(lf.id * 50 + q)) : (q / (n - 1) - 0.5) * (k === LEAF.LARCH ? 3.2 : 1.2);
      const ex = Math.sin(a) * nl;
      const ey = Math.cos(a) * nl;
      if (fillMode === 'grow') {
        const g = ctx.createLinearGradient(0, 0, ex, ey);
        g.addColorStop(0, '#000');
        g.addColorStop(1, '#fff');
        ctx.strokeStyle = g;
      } else ctx.strokeStyle = fillMode === 'id' ? grey(lf.id) : '#fff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const L = lf.L;
  // canvas y grows away from the attachment edge: rotate so that +y of the leaf points along its angle
  const style = (paint) => {
    if (fillMode === 'grow') {
      const g = ctx.createLinearGradient(0, 0, 0, L);
      g.addColorStop(0, '#000');
      g.addColorStop(1, '#fff');
      paint(g);
    } else paint(fillMode === 'id' ? grey(lf.id) : '#fff');
  };
  if (k === LEAF.PINNATE) {
    // a rachis with pairs of leaflets and one at the end
    const pairs = 4;
    for (let q = 0; q <= pairs; q++) {
      const y = (L * (0.18 + 0.78 * (q / pairs)));
      for (const side of q === pairs ? [0] : [-1, 1]) {
        ctx.save();
        ctx.translate(0, y);
        ctx.rotate(side * 1.05);
        ctx.scale(L * 0.23, L * 0.3);
        leafPath(ctx, LEAF.NARROW, null);
        ctx.restore();
        style((s) => {
          ctx.fillStyle = s;
          ctx.fill();
        });
      }
    }
    ctx.restore();
    return;
  }
  if (k === LEAF.CHESTNUT) {
    const n = 7;
    for (let q = 0; q < n; q++) {
      const a = (q / (n - 1) - 0.5) * 2.4;
      ctx.save();
      ctx.translate(0, L * 0.25);
      ctx.rotate(a);
      const s = 1 - Math.abs(a) * 0.28;
      ctx.scale(L * 0.34 * s, L * 0.72 * s);
      leafPath(ctx, LEAF.OVATE, null);
      ctx.restore();
      style((p) => {
        ctx.fillStyle = p;
        ctx.fill();
      });
    }
    ctx.restore();
    return;
  }
  const w = k === LEAF.PALMATE ? 0.75 : 1;
  ctx.save();
  ctx.scale(L * w, L * (k === LEAF.PALMATE ? 0.8 : 1));
  leafPath(ctx, k, null);
  ctx.restore(); // the path stays; the fill (and its gradient) is in leaf space without the scale
  style((p) => {
    ctx.fillStyle = p;
    ctx.fill();
  });
  ctx.restore();
}

function grey(v) {
  const g = Math.max(1, Math.min(255, Math.round(v * 255)));
  return `rgb(${g},${g},${g})`;
}

/**
 * The leaf atlas as a DataTexture (see the file header for the channels).
 * @returns {DataTexture}
 */
export function createLeafAtlas() {
  const N = ATLAS_GRID * CELL;
  const chans = ['cover', 'id', 'grow', 'twig'].map(() => {
    const c = makeCanvas(N, N);
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    return { c, g };
  });
  const kinds = Object.values(LEAF);
  for (const kind of kinds) {
    const cx = (kind % ATLAS_GRID) * CELL;
    const cy = Math.floor(kind / ATLAS_GRID) * CELL;
    const { twigs, leaves } = cellLayout(kind, 9001 + kind * 131);
    for (const ch of chans) {
      ch.g.save();
      ch.g.beginPath();
      ch.g.rect(cx, cy, CELL, CELL);
      ch.g.clip();
      ch.g.translate(cx, cy);
    }
    // twigs: the twig channel, and under the leaves in the others (a leaf hides its twig)
    const tw = chans[3].g;
    tw.strokeStyle = '#fff';
    tw.lineCap = 'round';
    for (const t of twigs) {
      tw.lineWidth = Math.max(0.9, t.w);
      tw.beginPath();
      tw.moveTo(t.x0, t.y0);
      tw.lineTo(t.x1, t.y1);
      tw.stroke();
    }
    for (const lf of leaves) {
      drawLeaf(chans[0].g, lf, 'cover');
      drawLeaf(chans[1].g, lf, 'id');
      drawLeaf(chans[2].g, lf, 'grow');
    }
    for (const ch of chans) ch.g.restore();
  }
  const px = chans.map((ch) => ch.g.getImageData(0, 0, N, N).data);
  const data = new Uint8Array(N * N * 4);
  for (let i = 0, p = 0; i < N * N; i++, p += 4) {
    data[p] = px[0][p];
    data[p + 1] = px[1][p];
    data[p + 2] = px[2][p];
    data[p + 3] = px[3][p];
  }
  const tex = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.flipY = false;
  tex.needsUpdate = true;
  tex.name = 'vegetation-leaves';
  return tex;
}

/* -------------------------------------------------------------------------------------------- bark */

/** Tileable value noise on a grid of `n` cells. */
function tileNoise(n, seed) {
  const r = new Rng(seed);
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = r.next();
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const at = (a, b) => g[(((a % n) + n) % n) + (((b % n) + n) % n) * n];
    return (at(xi, yi) * (1 - ux) + at(xi + 1, yi) * ux) * (1 - uy) + (at(xi, yi + 1) * (1 - ux) + at(xi + 1, yi + 1) * ux) * uy;
  };
}

/** Fissures of furrowed bark round a trunk (even: every other one swings the other way). */
const FISSURES = 58;

/**
 * Bark, 512 x 256, tileable in both directions (u around the trunk, v along it).
 *
 * R is the bark of old lindens and oaks: dark fissures that run up the trunk and swing towards each other, so that
 * they meet and part again round long narrow plates; now and then one closes up. A plate is rounded across and finely
 * ribbed along. The shader repeats it every tenth of the tree's height, some 2 m, lays it once more,
 * finer, over the plates and lights it as a relief.
 * @returns {DataTexture}
 */
export function createBarkTexture() {
  const W = 512;
  const N = 256;
  const data = new Uint8Array(W * N * 4);
  const n1 = tileNoise(8, 11);
  const n2 = tileNoise(32, 12);
  const n3 = tileNoise(16, 13);
  const n4 = tileNoise(64, 14);
  const n5 = tileNoise(16, 15);
  const at = new Float32Array(FISSURES + 4), open = new Float32Array(FISSURES + 4);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    // where each fissure is at this height, and how wide it gapes (in the pitch of the fissures)
    for (let k = 0; k < FISSURES + 4; k++) {
      const c = k % FISSURES;
      const swing = Math.cos(2 * Math.PI * (4 * v + n1((c * 8) / FISSURES, v * 8) * 1.3 + n5(c, 5) * 0.4));
      at[k] = k - 2 + (k & 1 ? 0.36 : -0.36) * swing + (n5(c, v * 16) - 0.5) * 0.5;
      open[k] = 0.24 * n5(c + 0.5, v * 16 + 9) - 0.03;
    }
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const f = u * FISSURES, k0 = Math.floor(f) + 1;
      let gap = 9;
      for (let k = k0 - 1; k <= k0 + 3; k++) if (k >= 0) gap = Math.min(gap, Math.abs(f - at[k]) - open[k]);
      const plate1 = Math.min(1, Math.max(0, gap / 0.3));
      const rib = 0.86 + 0.14 * n4(u * 64 * 4, v * 64 * 0.5) - 0.12 * n4(u * 64 * 2, v * 64) * (1 - plate1);
      const furrow = (0.16 + 0.84 * plate1 * (2 - plate1)) * rib * (0.84 + 0.24 * n2(u * 32, v * 32));
      // birch: white, horizontal dark lenticels, black patches
      const lent = n4(u * 8, v * 64) > 0.78 ? 0.35 : 1;
      const patch = n3(u * 16, v * 8) > 0.72 ? 0.18 : 1;
      const birch = Math.min(lent, patch) * (0.9 + 0.1 * n2(u * 32, v * 32));
      // plates: cells of scales
      const pc = n3(u * 16 + n2(u * 32, v * 32) * 0.6, v * 16) ;
      const plate = 0.55 + 0.45 * Math.abs(Math.sin(pc * 14)) * (0.8 + 0.2 * n4(u * 64, v * 64));
      const p = (y * W + x) * 4;
      data[p] = Math.round(Math.min(1, furrow) * 255);
      data[p + 1] = Math.round(birch * 255);
      data[p + 2] = Math.round(plate * 255);
      data[p + 3] = 255;
    }
  }
  const tex = new DataTexture(data, W, N, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  tex.name = 'vegetation-bark';
  return tex;
}
