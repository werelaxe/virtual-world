/**
 * Worker task of the photo textures (src/render/phototex.js): fetch and decode the two files of one material, packed by
 * scripts/pack-textures.py. Called as `ctx.workers.call('phototex.load', args)`.
 */

/** Mean of every 2 x 2 pixels of one channel: `n` pixels a side (even) become `n / 2`. */
export function halve(src, n) {
  const h = n >> 1;
  const out = new Uint8Array(h * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < h; x++) {
      const i = 2 * y * n + 2 * x;
      out[y * h + x] = (src[i] + src[i + 1] + src[i + n] + src[i + n + 1] + 2) >> 2;
    }
  }
  return out;
}

/**
 * The bytes of a material from its decoded pictures.
 * @param {ArrayLike<number>} color RGBA pixels, `n` x `n`
 * @param {ArrayLike<number>} relief RGBA pixels of a grey picture `n` x `2.5 n`: slope u, slope v, roughness at half size
 * @param {number} n pixels a side in the files @param {number} size pixels a side wanted: `n` or `n / 2`
 * @returns {{color: Uint8Array, relief: Uint8Array}} `color` RGBA (relative colour, roughness), `relief` two channels
 */
export function assemble(color, relief, n, size) {
  const plane = (src, ch, first) => {
    const a = new Uint8Array(n * n);
    for (let i = 0; i < a.length; i++) a[i] = src[(first + i) * 4 + ch];
    return size === n ? a : halve(a, n);
  };
  const r = plane(color, 0, 0);
  const g = plane(color, 1, 0);
  const b = plane(color, 2, 0);
  const u = plane(relief, 0, 0);
  const v = plane(relief, 0, n * n);
  const h = n >> 1;
  const step = size / h;
  const out = { color: new Uint8Array(size * size * 4), relief: new Uint8Array(size * size * 2) };
  for (let y = 0, i = 0; y < size; y++) {
    const row = 2 * n * n + ((y / step) | 0) * n;
    for (let x = 0; x < size; x++, i++) {
      out.color[4 * i] = r[i];
      out.color[4 * i + 1] = g[i];
      out.color[4 * i + 2] = b[i];
      out.color[4 * i + 3] = relief[(row + ((x / step) | 0)) * 4];
      out.relief[2 * i] = u[i];
      out.relief[2 * i + 1] = v[i];
    }
  }
  return out;
}

async function pixels(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bmp.width, bmp.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  bmp.close();
  return g.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * @param {{base: string, name: string, size: number}} args `base` absolute URL of the folder with a trailing slash;
 *   `size` pixels a side wanted: that of the files or half of it
 * @returns {Promise<{color: Uint8Array, relief: Uint8Array}>}
 */
export async function load({ base, name, size }) {
  const [c, r] = await Promise.all([pixels(`${base}${name}.color.webp`), pixels(`${base}${name}.relief.webp`)]);
  const n = c.width;
  if (c.height !== n || r.width !== n || r.height !== n * 2.5 || (size !== n && size * 2 !== n)) throw new Error(`photo texture ${name}: unexpected size ${n}`);
  return assemble(c.data, r.data, n, size);
}
