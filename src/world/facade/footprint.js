/**
 * Footprint of a building volume in metres, cleaned (DOM-free, pure).
 */
import { cleanRing, signedArea } from '../geom/poly.js';

function reverseRing(ring, flags) {
  const n = ring.length >> 1;
  const out = new Array(ring.length);
  for (let k = 0; k < n; k++) {
    out[2 * k] = ring[2 * (n - 1 - k)];
    out[2 * k + 1] = ring[2 * (n - 1 - k) + 1];
  }
  let f = null;
  if (flags) {
    f = new Array(n);
    for (let k = 0; k < n; k++) f[k] = flags[(2 * n - 2 - k) % n];
  }
  return { ring: out, perEdge: f };
}

/**
 * Footprint of a volume in metres, cleaned: outer ring counter-clockwise, holes clockwise, flags in step.
 * @param {Object} b Building or Part of the data format (`p` in centimetres, `wf` per-edge flags)
 * @returns {{rings: number[][], flags: number[][]}|null}
 */
export function footprint(b) {
  const p = b.p;
  if (!Array.isArray(p) || p.length === 0) return null;
  const rings = [];
  const flags = [];
  for (let r = 0; r < p.length; r++) {
    const src = p[r];
    if (!src || src.length < 6) {
      if (r === 0) return null;
      continue;
    }
    const m = new Array(src.length);
    for (let k = 0; k < src.length; k++) m[k] = src[k] / 100;
    const n = src.length >> 1;
    let wf = b.wf && Array.isArray(b.wf[r]) && b.wf[r].length === n ? b.wf[r] : null;
    if (!wf) wf = new Array(n).fill(0);
    let c = cleanRing(m, wf, 0.004);
    if (!c) {
      if (r === 0) return null;
      continue;
    }
    const a = signedArea(c.ring);
    if (Math.abs(a) < 0.01) {
      if (r === 0) return null;
      continue;
    }
    if (a > 0 !== (r === 0)) c = reverseRing(c.ring, c.perEdge);
    rings.push(c.ring);
    flags.push(c.perEdge);
  }
  return rings.length ? { rings, flags } : null;
}
