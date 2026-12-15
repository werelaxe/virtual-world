/**
 * The brick ranges of New Holland (docs/style/landmarks.md §3.26): very long three-storey timber warehouses of
 * bare red brick, never plastered, on a grey granite plinth, with granite string courses and a plain white cornice.
 * Every run of the outline is an arcade of tall round-headed blind arches, one per bay of ≈ 6 m; each arch holds a
 * door below and two windows above; a row of small square windows runs over the arcade under the cornice.
 * A low metal roof. Convex corners between long runs turn through an arc (`round` = radius), as on the island.
 *
 * Three levels like the hand-built models: near = cut recesses, real windows and doors; mid = the same recesses
 * with flat glass; far = plain walls whose windows are drawn by the shader.
 *
 * ```js
 * import { brickRanges } from '.../ext/south-west/warehouse.js';
 * brickRanges(k, g, env, { ids: [97821643], blank: (mid) => near(mid, arch) });
 * ```
 */
import { M } from '../../mats.js';

const DEG = Math.PI / 180;

/** Levels (metres above the foot): plinth top, arcade crown, string course, small windows, cornice, top. */
export const WH = { plinth: 1.0, recess: 0.42, archTop: 13.6, band: 14.3, top: 19.2, cornice: 0.8, roof: 2.0 };

/**
 * Round the convex corners of a kit-order ring that turn by more than `minTurn` degrees: each becomes an arc of
 * radius `r` (smaller where the runs beside it are short); corners between runs shorter than `minRun` stay sharp
 * (the cheeks of pavilions).
 * @param {number[][]} ring @param {number} r @param {number} [minTurn] @param {number} [n] points per arc
 * @param {number} [minRun]
 */
export function roundCorners(ring, r, minTurn = 30, n = 6, minRun = 6) {
  const N = ring.length;
  const out = [];
  for (let i = 0; i < N; i++) {
    const p = ring[(i + N - 1) % N], c = ring[i], q = ring[(i + 1) % N];
    const ax = c[0] - p[0], az = c[1] - p[1], bx = q[0] - c[0], bz = q[1] - c[1];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 1e-6 || lb < 1e-6) continue;
    // kit order: the outside is on the normal (-dz, dx), the inside on the left of the direction of travel; a
    // convex corner turns towards the inside, which in (x, z) gives a negative cross product
    const cross = ax * bz - az * bx;
    const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)))) / DEG;
    if (cross >= 0 || turn < minTurn || Math.min(la, lb) < minRun) {
      out.push(c);
      continue;
    }
    const t = Math.tan((turn * DEG) / 2);
    const rr = Math.min(r, (0.4 * Math.min(la, lb)) / t);
    const d = rr * t; // distance from the corner to the tangent points
    const s = [c[0] - (ax / la) * d, c[1] - (az / la) * d];
    const e = [c[0] + (bx / lb) * d, c[1] + (bz / lb) * d];
    // centre: inwards from the first tangent point (inside = (dz, -dx), opposite the kit's outside normal)
    const nx = az / la, nz = -ax / la;
    const o = [s[0] + nx * rr, s[1] + nz * rr];
    const a0 = Math.atan2(s[1] - o[1], s[0] - o[0]), a1 = Math.atan2(e[1] - o[1], e[0] - o[0]);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let j = 0; j <= n; j++) {
      const a = a0 + (da * j) / n;
      out.push([o[0] + rr * Math.cos(a), o[1] + rr * Math.sin(a)]);
    }
  }
  return out;
}

/**
 * Draw brick warehouse ranges on the OSM outlines `ids`.
 * @param {*} k kit @param {*} g geo @param {*} env
 * @param {{ids: number[], round?: number, blank?: (mid: number[], len: number) => boolean, height?: number,
 *   roofColor?: string}} o `blank(mid, len)` true leaves a run plain brick (behind the Arch's columns)
 */
export function brickRanges(k, g, env, o) {
  const K = k.KIND;
  const H = o.height || WH.top;
  const m = {
    brick: M.brick,
    recess: k.mat(K.brick, '#874232', { pattern: k.PATTERN.brick, param: 38 }),
    granite: k.mat(K.stone, '#8A8682', { pattern: k.PATTERN.ashlar, param: 40 }),
    white: k.mat(K.plaster, '#EEEAE0'),
    roof: M.roof(o.roofColor || '#5F5B57'),
    door: k.mat(K.wood, '#4A3A2E'),
  };
  const rings = [];
  for (const id of o.ids) {
    const ol = env.outline(id);
    if (!ol || !(ol.h > 0)) continue;
    rings.push(o.round ? roundCorners(ol.ring, o.round, 30, g.seg(6, 4, 2)) : ol.ring);
  }
  const win1 = { w: 1.6, h: 2.3, head: 'segment', rise: 0.25, frame: 0.07, bars: [2, 3], lit: 0.35, surround: false, sill: false };
  const win2 = { w: 1.6, h: 2.2, head: 'round', frame: 0.07, bars: [2, 3], lit: 0.35, surround: false, sill: false };
  const win3 = { w: 1.4, h: 1.4, head: 'flat', frame: 0.06, bars: [2, 2], lit: 0.3, surround: { type: 'band', w: 0.14 }, sill: false };
  const yW1 = 5.6, yW2 = 9.4, yW3 = WH.band + 1.1;

  for (const ring of rings) {
    const N = ring.length;
    for (let i = 0; i < N; i++) {
      const a = ring[i], b = ring[(i + 1) % N];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const deg = Math.atan2(-dz, dx) / DEG;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const blank = len < 4.5 || (o.blank && o.blank(mid, len));
      const n = blank ? 0 : Math.max(1, Math.round(len / 6.2));
      const bw = n ? len / n : 0;
      const aw = Math.min(4.2, bw - 1.5);
      const xs = [];
      for (let j = 0; j < n; j++) xs.push((j + 0.5) * bw);
      g.push().at(a[0], 0, a[1]).rotY(deg);
      if (g.far) {
        g.mat(m.brick);
        g.quad([0, WH.plinth, 0], [len, WH.plinth, 0], [len, H, 0], [0, H, 0]);
        if (n) {
          // the arches as darker bands, the windows by the shader
          g.mat({ pattern: k.PATTERN.windows, param: Math.round(Math.min(0.9, aw / bw) * 15) * 16 + 9 });
          g.quad([0, WH.plinth, 0.02], [len, WH.plinth, 0.02], [len, WH.band, 0.02], [0, WH.band, 0.02], [[0, 0.1], [n, 0.1], [n, 3.1], [0, 3.1]]);
        }
        g.pop();
        continue;
      }
      // the wall with the arches (recesses) and the small windows over them
      g.mat(m.brick);
      const holes = [];
      for (const x of xs) {
        holes.push({ x, y: WH.plinth + 0.25, w: aw, h: WH.archTop - WH.plinth - 0.25, head: 'round' });
        if (g.near) holes.push({ x, y: yW3, w: win3.w, h: win3.h, head: 'flat' });
      }
      g.wallOpenings({ x0: 0, y0: WH.plinth, w: len, h: H - WH.plinth, holes, depth: WH.recess, z: 0 });
      // the back of every recess with its door and windows
      for (const x of xs) {
        const y0 = WH.plinth + 0.25, ys = WH.archTop - aw / 2;
        g.mat(m.recess);
        void ys;
        const zz = -WH.recess;
        if (g.near) {
          // the back of the recess with real openings for the door and the two windows
          g.wallOpenings({
            x0: x - aw / 2, y0, w: aw, h: WH.archTop - y0, z: zz, depth: 0,
            holes: [
              { x, y: y0, w: 2.2, h: 3.5, head: 'segment', rise: 0.3 },
              { x, y: yW1, w: win1.w, h: win1.h, head: 'segment', rise: win1.rise },
              { x, y: yW2, w: win2.w, h: win2.h, head: 'round' },
            ],
          });
          g.door({ w: 2.2, h: 3.5, head: 'segment', rise: 0.3, x, y: y0, z: zz, panels: [2, 3], surround: false });
          g.window({ ...win1, x, y: yW1, z: zz });
          g.window({ ...win2, x, y: yW2, z: zz });
        } else {
          g.quad([x - aw / 2, y0, zz], [x + aw / 2, y0, zz], [x + aw / 2, WH.archTop, zz], [x - aw / 2, WH.archTop, zz]);
          g.mat(m.door);
          g.quad([x - 1.1, y0, zz + 0.02], [x + 1.1, y0, zz + 0.02], [x + 1.1, y0 + 3.5, zz + 0.02], [x - 1.1, y0 + 3.5, zz + 0.02]);
          g.mat(M.glass);
          for (const [y, h] of [[yW1, win1.h], [yW2, win2.h]]) g.quad([x - 0.8, y, zz + 0.02], [x + 0.8, y, zz + 0.02], [x + 0.8, y + h, zz + 0.02], [x - 0.8, y + h, zz + 0.02]);
          g.quad([x - 0.7, yW3, 0.02], [x + 0.7, yW3, 0.02], [x + 0.7, yW3 + win3.h, 0.02], [x - 0.7, yW3 + win3.h, 0.02]);
        }
        if (g.near) g.window({ ...win3, x, y: yW3, z: -0.12 });
      }
      g.pop();
    }
    // plinth, string course and cornice round the whole ring
    g.mat(m.granite);
    g.sweep({ path: ring, closed: true, y: 0, profile: g.far ? [[0.15, 0], [0.15, WH.plinth], [0, WH.plinth]] : [[0.18, 0], [0.18, WH.plinth - 0.12], [0.08, WH.plinth], [0, WH.plinth]] });
    g.sweep({ path: ring, closed: true, y: WH.band - 0.1, profile: g.far ? [[0.12, 0], [0.12, 0.35], [0, 0.35]] : [[0, 0], [0.1, 0.02], [0.14, 0.22], [0.14, 0.35], [0, 0.38]] });
    g.mat(m.white);
    g.sweep({ path: ring, closed: true, y: H - WH.cornice, profile: g.far ? [[0.45, WH.cornice * 0.5], [0.45, WH.cornice], [0, WH.cornice]] : [[0, 0], [0.12, 0.05], [0.14, 0.3], [0.35, 0.45], [0.5, 0.62], [0.55, WH.cornice], [0, WH.cornice]] });
    // the roof
    g.mat(m.roof).flood(0);
    k.roof(g, { path: ring, y: H, h: WH.roof, run: 6, inset: 0.3 });
    g.flood(1);
  }
  return rings;
}
