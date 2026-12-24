/**
 * Where the autumn leaves lie: under the trees and a little beyond them, not evenly over the city.
 *
 * A square of ground round the player (`SIDE` metres) painted from the crowns of the loaded tiles into a small
 * texture: R how thick the leaves lie, G how brown they are (oaks and elms against lindens and birches). Painted
 * only while leaves lie on the ground, when the player nears the rim of the square or tiles came and went.
 */
import { DataTexture, RGFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, Vector4 } from 'three';
import { INSTANCE_STRIDE, INST, TREE_FLAG } from './classify.js';
import { SPECIES } from './species.js';

/** Texels along a side, metres along a side, and how far the player may walk from the middle before it moves. */
export const LITTER_TEXELS = 512;
export const LITTER_SIDE = 1024;
const SLACK = 160;
/** Seconds between two paintings while tiles stream in. */
const PAUSE = 1.5;

const NONE = /spruce|pine|larch|thuja|fir|juniper/;
const BROWN = /oak|elm|chestnut|rowan/

/**
 * Paint the leaves of trees into a square.
 * @param {Uint8Array} out `n * n * 2` bytes, cleared here
 * @param {number} n texels per side @param {number} x0 west edge, world x @param {number} z0 north edge, world z
 * @param {number} side metres
 * @param {Iterable<{trees: Float32Array}>} tiles
 */
export function paintLitter(out, n, x0, z0, side, tiles) {
  out.fill(0);
  const k = n / side;
  for (const e of tiles) {
    const a = e.trees;
    for (let o = 0; o < a.length; o += INSTANCE_STRIDE) {
      const id = SPECIES[a[o + INST.SPECIES] | 0].id;
      if (NONE.test(id) || (a[o + INST.FLAGS] & TREE_FLAG.DEAD) !== 0) continue;
      const cx = (a[o] - x0) * k;
      const cz = (a[o + 2] - z0) * k;
      const r = Math.max(2.5, a[o + INST.CR] * 1.75 + 1) * k;
      const i0 = Math.max(0, Math.floor(cx - r));
      const i1 = Math.min(n - 1, Math.ceil(cx + r));
      const j0 = Math.max(0, Math.floor(cz - r));
      const j1 = Math.min(n - 1, Math.ceil(cz + r));
      const brown = BROWN.test(id) ? 255 : 0;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r;
          if (d >= 1) continue;
          const v = 200 * (1 - d * d);
          const q = (j * n + i) * 2;
          const was = out[q];
          const sum = Math.min(255, was + v);
          out[q + 1] = (out[q + 1] * was + brown * v) / (was + v + 1e-3);
          out[q] = sum;
        }
      }
    }
  }
}

/** The painted square and its texture. */
export class LitterMask {
  constructor() {
    this.data = new Uint8Array(LITTER_TEXELS * LITTER_TEXELS * 2);
    const t = new DataTexture(this.data, LITTER_TEXELS, LITTER_TEXELS, RGFormat, UnsignedByteType);
    t.name = 'leaf-litter';
    t.minFilter = t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    this.texture = t;
    /** west edge, north edge, 1 / side, painted 0/1 */
    this.rect = new Vector4(0, 0, 1 / LITTER_SIDE, 0);
    this._dirty = true;
    this._wait = 0;
    this._x = Infinity;
    this._z = Infinity;
  }

  tilesChanged() {
    this._dirty = true;
  }

  /** @param {number} dt @param {Map<any, Object>} tiles @param {{x: number, z: number}} at @param {number} litter 0..1 */
  update(dt, tiles, at, litter) {
    this._wait -= dt;
    if (litter < 0.001) return;
    const away = Math.max(Math.abs(at.x - this._x), Math.abs(at.z - this._z)) > SLACK;
    if (!away && !(this._dirty && this._wait <= 0)) return;
    this._x = Math.round(at.x / 4) * 4;
    this._z = Math.round(at.z / 4) * 4;
    this._dirty = false;
    this._wait = PAUSE;
    const x0 = this._x - LITTER_SIDE / 2;
    const z0 = this._z - LITTER_SIDE / 2;
    paintLitter(this.data, LITTER_TEXELS, x0, z0, LITTER_SIDE, tiles.values());
    this.rect.set(x0, z0, 1 / LITTER_SIDE, 1);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
