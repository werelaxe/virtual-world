/**
 * New Year on the shop fronts of one tile (DOM-free, pure): a garland of fir round the shop doors and icicles of small
 * lamps along the belt over the ground floor (docs/style/life.md 10.6). Reads the walls through facade/zones.js, so a
 * string hangs on the belt of the drawn facade and a garland frames a drawn door. World metres.
 */
import { StringSet, LIGHT, FX, HUE } from './strings.js';
import { M } from './models.js';
import { ITEM } from './plan.js';
import { hashFloat } from '../../core/rng.js';

/**
 * @param {Object} data the tile @param {{walls: Object[]}} zones `facadeZones(data, style)`
 * @param {{i: number, j: number, tileSize: number, streets: string[], share: number, skip?: number[]}} o `skip`: houses with a model of their own
 * @returns {{items: Float32Array, curves: Float32Array, clusters: Float32Array}}
 */
export function planFronts(data, zones, o) {
  const S = new StringSet();
  const items = [];
  const ox = o.i * o.tileSize;
  const oz = -o.j * o.tileSize;
  const pick = new Map();
  for (const b of data.buildings || []) {
    if (!b.ad || (o.skip && o.skip.includes(b.id))) continue;
    const ad = String(b.ad);
    if (o.streets.some((s) => ad.startsWith(`${s},`))) pick.set(b.id, hashFloat('festive-front', b.id));
  }
  for (const w of zones.walls) {
    if (w.kind !== 'street' || w.blank || !pick.has(w.bid)) continue;
    const h = pick.get(w.bid);
    if (h > o.share * 2) continue;
    const doors = w.ground.filter((g) => g.type === 'shopdoor');
    const shops = w.ground.filter((g) => g.type === 'shop' || g.type === 'shopdoor');
    if (!shops.length) continue;
    const yaw = Math.atan2(w.normal[0], -w.normal[1]);
    const at = (u, out) => [ox + w.a[0] + w.dir[0] * u + w.normal[0] * out, oz - (w.a[1] + w.dir[1] * u + w.normal[1] * out)];
    for (const d of doors) {
      if (hashFloat('festive-door', w.id, Math.round(d.u0 * 10)) > 0.6) continue;
      const u = (d.u0 + d.u1) / 2;
      const [x, z] = at(u, w.depthAt(u) + 0.02);
      const half = Math.min(1.9, (d.u1 - d.u0) / 2 + 0.16);
      const top = Math.min(4.2, d.y1 + 0.16);
      if (top < 2 || top > w.groundTop) continue;
      items.push(M.doorway, x, 0.15, z, yaw, half, (top - 0.15) / 2.7, 1, hashFloat('festive-door-seed', w.id, Math.round(u * 10)), 0, 0, 0);
    }
    if (h > o.share) continue;
    // icicles from the belt over the shops, in lengths that follow the wall
    const belt = w.beltA;
    const y = belt ? belt.y0 - 0.01 : w.groundTop - 0.05;
    const out = (belt ? belt.proj : 0.04) + 0.03;
    const room = w.signBand ? Math.max(0.24, Math.min(0.55, y - w.signBand.y1 + 0.18)) : 0.4;
    const u0 = Math.max(0.15, shops[0].u0 - 0.4);
    const u1 = Math.min(w.L - 0.15, shops[shops.length - 1].u1 + 0.4);
    if (u1 - u0 < 2.5 || y < 2.6) continue;
    S.begin();
    const n = Math.max(1, Math.round((u1 - u0) / 8));
    const color = h < o.share * 0.7 ? HUE.warm : HUE.white;
    S.pen(LIGHT.CURTAIN, color, FX.TWINKLE, room);
    for (let k = 0; k < n; k++) {
      const a = u0 + ((u1 - u0) * k) / n;
      const b = u0 + ((u1 - u0) * (k + 1)) / n;
      const da = w.depthAt((a + b) / 2);
      const p = at(a, da + out);
      const q = at(b, da + out);
      S.world([p[0], y, p[1]], [(p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2], [q[0], y, q[1]]);
    }
    S.end();
  }
  const { curves, clusters } = S.finish();
  return { items: Float32Array.from(items), curves, clusters, count: items.length / ITEM };
}
