/**
 * Worker side of the boats system: collect the bridges over the water from the chunk files, so the routes know
 * every span they pass under (life.md 8.4) before any tile near them is streamed. DOM-free; runs inside a Web
 * Worker through `src/workers/tasks/boats.js` (`ctx.workers.call('boats.bridges', { urls })`).
 */
import { fetchVwz } from '../../core/vwz.js';

/**
 * Signed area of a flat ring `[x0, y0, x1, y1, ...]`.
 * @param {ArrayLike<number>} r
 */
export function ringArea(r) {
  let a = 0;
  const n = r.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    a += r[i] * r[j + 1] - r[j] * r[i + 1];
  }
  return a * 0.5;
}

/**
 * Add the bridge pieces of decoded chunks to an accumulator (one entry per bridge id, its deck area summed
 * over every piece). Side ramps (`of`) and dry bridges (`wt` 0) are skipped.
 * @param {Object[]} chunks decoded chunk files `{ tiles: { key: Tile } }`
 * @param {Map<number, Object>} [acc]
 * @returns {Map<number, Object>}
 */
export function addChunkBridges(chunks, acc = new Map()) {
  for (const c of chunks) {
    if (!c || !c.tiles) continue;
    for (const key in c.tiles) {
      const t = c.tiles[key];
      for (const b of (t && t.bridges) || []) {
        if (!b || !(b.id > 0) || b.of || b.wt === 0 || !b.ax) continue;
        let r = acc.get(b.id);
        if (!r) {
          r = { id: b.id, n: b.n || '', k: b.k || 'road', ax: b.ax, L: b.L, rise: b.rise || 0, ramp: b.ramp || 0.5, th: b.th || 1, area: 0 };
          acc.set(b.id, r);
        }
        for (const ring of b.p || []) r.area += ringArea(ring) * 1e-4;
      }
    }
  }
  return acc;
}

/**
 * Bridge records from an accumulator: `hw` (half the deck width) is the deck area over the axis length.
 * @param {Map<number, Object>} acc
 * @returns {import('./network.js').BridgeRecord[]}
 */
export function bridgeRecords(acc) {
  const list = [];
  for (const r of acc.values()) {
    const hw = r.L > 0 ? Math.abs(r.area) / r.L / 2 : 8;
    list.push({ id: r.id, n: r.n, k: r.k, ax: r.ax, L: r.L, rise: r.rise, ramp: r.ramp, th: r.th, hw: Math.max(1.5, Math.min(40, hw)) });
  }
  return list;
}

/** Decoded chunks to bridge records. @param {Object[]} chunks */
export function collectBridges(chunks) {
  return bridgeRecords(addChunkBridges(chunks));
}

/**
 * Worker task: fetch chunk files and return the bridges over water in them.
 * @param {{urls: string[]}} args absolute URLs of chunk files
 * @returns {Promise<{bridges: Object[], failed: number}>}
 */
export async function bridges(args) {
  const acc = new Map();
  let failed = 0;
  // a few at a time: the files are 100-300 kB gzipped; each decoded chunk is dropped as soon as it is read
  const urls = (args && args.urls) || [];
  for (let i = 0; i < urls.length; i += 4) {
    const got = await Promise.all(urls.slice(i, i + 4).map((u) => fetchVwz(u).catch(() => null)));
    for (const c of got) {
      if (c) addChunkBridges([c], acc);
      else failed++;
    }
  }
  return { bridges: bridgeRecords(acc), failed };
}

/**
 * Worker task: build the models of every vessel type (models.js) at both levels of detail.
 * @returns {Object<string, import('./models.js').VesselModel[]>}
 */
export async function models() {
  const { buildModel } = await import('./models.js');
  const { TYPE_LIST } = await import('./types.js');
  const out = {};
  for (const t of TYPE_LIST) out[t.id] = [buildModel(t, 0), buildModel(t, 1)];
  return out;
}
