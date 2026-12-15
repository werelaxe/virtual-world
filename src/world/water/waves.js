/**
 * The wave slope texture of the water shader and its CPU twin for things that float.
 *
 * One tileable RGBA texture built from sums of cosines with whole-number wave vectors:
 * - R, G: slopes (d/du, d/dv) of a wind sea: crests roughly across +u, wavelengths 1/2 … 1/14 of the tile;
 * - B, A: slopes of an isotropic ripple field, wavelengths 1/5 … 1/28 of the tile.
 * Stored as `0.5 + 0.5 * slope / WAVE_SLOPE_RANGE`. The shader lays the tile over the water several times at
 * different sizes, directions and speeds (src/world/water/material.js).
 */
import { mulberry32 } from '../../core/rng.js';

/** Slope that maps to the ends of the byte range. */
export const WAVE_SLOPE_RANGE = 1.0;

function spectrum(rand, count, kMin, kMax, spread, power) {
  const waves = [];
  let guard = 0;
  while (waves.length < count && guard++ < count * 40) {
    const k = kMin + (kMax - kMin) * Math.pow(rand(), 1.6);
    const ang = spread >= Math.PI ? rand() * Math.PI * 2 : (rand() + rand() - 1) * spread;
    const kx = Math.round(k * Math.cos(ang));
    const ky = Math.round(k * Math.sin(ang));
    const kk = Math.hypot(kx, ky);
    if (kk < kMin * 0.8 || (kx === 0 && ky === 0)) continue;
    waves.push({ kx, ky, a: Math.pow(kk, -power), ph: rand() * Math.PI * 2 });
  }
  return waves;
}

/**
 * @param {number} [size] texels per side (a power of two)
 * @param {number} [seed]
 * @returns {Uint8Array} `size * size * 4` bytes
 */
export function makeWaveData(size = 256, seed = 20261215) {
  const rand = mulberry32(seed);
  const sea = spectrum(rand, 26, 2, 14, 0.75, 1.25);
  const rip = spectrum(rand, 30, 5, 28, Math.PI, 1.05);
  const n = size * size;
  const f = new Float32Array(n * 4);
  const TAU = Math.PI * 2;
  // cos/sin tables per wave along each axis keep this to additions and products
  const add = (waves, c0) => {
    const cu = new Float32Array(size);
    const su = new Float32Array(size);
    const cv = new Float32Array(size);
    const sv = new Float32Array(size);
    for (const w of waves) {
      for (let i = 0; i < size; i++) {
        const t = (i / size) * TAU;
        cu[i] = Math.cos(w.kx * t + w.ph);
        su[i] = Math.sin(w.kx * t + w.ph);
        cv[i] = Math.cos(w.ky * t);
        sv[i] = Math.sin(w.ky * t);
      }
      // h = a cos(kx u + ky v + ph): dh/du = -a kx sin(...), dh/dv = -a ky sin(...), per unit of the tile / 2 pi
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const s = su[x] * cv[y] + cu[x] * sv[y];
          const o = (y * size + x) * 4 + c0;
          f[o] -= w.a * w.kx * s;
          f[o + 1] -= w.a * w.ky * s;
        }
      }
    }
  };
  add(sea, 0);
  add(rip, 2);
  // Normalise each pair to a fixed RMS slope so that the shader's weights mean the same for any seed.
  const out = new Uint8Array(n * 4);
  for (let c0 = 0; c0 < 4; c0 += 2) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += f[i * 4 + c0] ** 2 + f[i * 4 + c0 + 1] ** 2;
    const rms = Math.sqrt(sum / n) || 1;
    const k = 0.3 / rms; // RMS slope 0.3 of the range
    for (let i = 0; i < n; i++) {
      for (let c = c0; c < c0 + 2; c++) {
        const v = 0.5 + (0.5 * f[i * 4 + c] * k) / WAVE_SLOPE_RANGE;
        out[i * 4 + c] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
      }
    }
  }
  return out;
}

/**
 * Cheap wave height for floating things (boats, ducks, ice): a few travelling sines scaled by openness and
 * wind. It does not reproduce the shader's texture, only its scale and rhythm.
 * @param {number} x world x @param {number} z world z @param {number} t seconds
 * @param {number} open 0 narrow canal .. 1 open river
 * @param {number} windX wind velocity, m/s @param {number} windZ
 * @returns {number} metres above the still level
 */
export function waveHeight(x, z, t, open, windX, windZ) {
  const ws = Math.hypot(windX, windZ);
  const dx = ws > 0.01 ? windX / ws : 1;
  const dz = ws > 0.01 ? windZ / ws : 0;
  const along = x * dx + z * dz;
  const across = -x * dz + z * dx;
  const gust = Math.min(1.6, 0.25 + ws / 5);
  const big = open * gust;
  return (
    big * 0.09 * Math.sin(along * 0.42 - t * 1.9 + across * 0.07) +
    big * 0.05 * Math.sin(along * 0.9 + across * 0.31 - t * 2.9 + 1.3) +
    (0.012 + 0.02 * big) * Math.sin(along * 2.3 - across * 1.1 - t * 3.7 + 0.4)
  );
}
