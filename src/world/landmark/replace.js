/**
 * Which generic buildings the hand-built landmarks replace, and the tiny filter that takes them (and the street
 * furniture a model draws itself) out of a tile before anyone sees it. Dependency-free: the tile worker task
 * imports it (`stripTile` in `loadChunk`), the landmark worker task sets the state (broadcast `landmark.setup`).
 * Until that broadcast nothing is filtered, so a page without the landmarks system keeps its generic buildings.
 */

/** @type {Set<number>} */
let replaced = new Set();
/** Clear zones: `{ e, n, r, props: boolean|string[], barriers: boolean, walls: boolean }` in planar metres (east, north). */
let zones = [];
let tileSize = 250;

/**
 * @param {{replaced?: number[], zones?: {e: number, n: number, r: number, props?: boolean|string[], barriers?: boolean, walls?: boolean}[], tileSize?: number}} state
 */
export function setReplaced(state) {
  replaced = new Set((state && state.replaced) || []);
  zones = ((state && state.zones) || []).map((z) => ({ e: z.e, n: z.n, r: z.r, props: z.props, barriers: z.barriers, walls: z.walls }));
  if (state && state.tileSize > 0) tileSize = state.tileSize;
}

/** True when a building or part id is drawn by a landmark model. */
export function isReplaced(id) {
  return replaced.has(id);
}

/** True when a clear zone of a landmark has the rule `what` (for this `kind`) at a point in planar metres. */
export function inZone(e, n, what, kind) {
  for (const z of zones) {
    const rule = z[what];
    if (!rule) continue;
    if (Array.isArray(rule) && !rule.includes(kind)) continue;
    const dx = e - z.e, dn = n - z.n;
    if (dx * dx + dn * dn <= z.r * z.r) return true;
  }
  return false;
}

/**
 * A blind party wall behind a model that is lower than the house of the map it replaces (the terrace of Yelagin Palace is mapped as a
 * building of 10 m) is a front in truth: in a zone with `walls` the edges flagged PARTY (1) become STREET (2).
 */
function openWalls(list, ox, on) {
  for (const b of list) {
    if (!Array.isArray(b.wf) || !Array.isArray(b.p)) continue;
    b.p.forEach((ring, r) => {
      const wf = b.wf[r], n = ring.length >> 1;
      if (wf && wf.some((f) => f & 1)) {
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n, e = ox + (ring[2 * k] + ring[2 * j]) / 200, m = on + (ring[2 * k + 1] + ring[2 * j + 1]) / 200;
          if (wf[k] & 1 && inZone(e, m, 'walls')) wf[k] = (wf[k] & ~1) | 2;
        }
      }
    });
  }
}

/**
 * Remove from a decoded tile (docs/data-format.md) the buildings and parts a landmark replaces and the props
 * and barriers inside the clear zones. Mutates and returns the tile. `key` is `"i_j"`.
 * @param {Object} tile @param {string} key
 */
export function stripTile(tile, key) {
  if (!tile || (replaced.size === 0 && zones.length === 0)) return tile;
  if (replaced.size) {
    if (Array.isArray(tile.buildings)) {
      const out = tile.buildings.filter((b) => !replaced.has(b.id));
      if (out.length !== tile.buildings.length) tile.buildings = out;
    }
    if (Array.isArray(tile.parts)) {
      const out = tile.parts.filter((p) => !replaced.has(p.b) && !replaced.has(p.id));
      if (out.length !== tile.parts.length) tile.parts = out;
    }
  }
  if (zones.length) {
    const sep = key.indexOf('_');
    const ox = Number(key.slice(0, sep)) * tileSize, on = Number(key.slice(sep + 1)) * tileSize;
    // skip tiles no zone reaches
    let near = false;
    for (const z of zones) {
      if (z.e + z.r >= ox - 60 && z.e - z.r <= ox + tileSize + 60 && z.n + z.r >= on - 60 && z.n - z.r <= on + tileSize + 60) near = true;
    }
    if (near) {
      if (zones.some((z) => z.walls)) for (const list of [tile.buildings, tile.parts]) if (Array.isArray(list)) openWalls(list, ox, on);
      if (Array.isArray(tile.props)) {
        tile.props = tile.props.filter((p) => !(Number.isFinite(p.x) && inZone(ox + p.x / 100, on + p.y / 100, 'props', p.k)));
      }
      if (Array.isArray(tile.barriers)) {
        tile.barriers = tile.barriers.filter((b) => {
          const pl = b.pl;
          if (!Array.isArray(pl) || pl.length < 2) return true;
          // a barrier goes when all of it is inside a zone
          for (let i = 0; i < pl.length; i++) {
            const p = pl[i];
            const e = ox + (Array.isArray(p) ? p[0] : pl[i]) / 100, n = on + (Array.isArray(p) ? p[1] : pl[i + 1]) / 100;
            if (!Array.isArray(p)) i++;
            if (!inZone(e, n, 'barriers', b.k)) return true;
          }
          return false;
        });
      }
    }
  }
  return tile;
}
