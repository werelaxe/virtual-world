/**
 * Where the birds of a tile live: read from the tile's data, not scattered at random.
 *
 * Pure and DOM-free (runs in a worker through `birds.sites`, and in unit tests). Places are chosen with the
 * seeded generator from the tile key, so the same tile always has the same flocks in the same spots.
 *
 * - pigeons: pedestrian squares, monuments, fountains, benches, litter bins; rows on street cornices;
 * - hooded crows and jackdaws: lawns, with the nearest tall trees as their refuge; single crows on tree tops;
 * - sparrows: bushes and hedges, and the pavement in front of cafes;
 * - tits: clumps of park trees;
 * - gulls: the air over every water body, and the granite parapets of the embankments;
 * - mallards: close to the bank of canals, smaller rivers and ponds, by preference at steps and landings.
 *
 * Numbers per 250 m tile follow docs/style/life.md 7.1 (60-90 pigeons in 2-4 groups where the tile has such
 * places, 5-10 crows, 20-40 sparrows at 1-3 bushes, 5-15 gulls when there is water, 10-30 ducks per 250 m of
 * canal); the density setting and the hour scale them at run time.
 */
import { rng } from '../../core/rng.js';

/** Site kinds. */
export const KIND = Object.freeze({
  PIGEON: 0,
  LEDGE: 1,
  CROW: 2,
  CROW_PERCH: 3,
  SPARROW: 4,
  TIT: 5,
  GULL_AIR: 6,
  GULL_PERCH: 7,
  DUCK: 8,
  JACKDAW: 9,
});

/** The roof-height grid of a tile has ROOF_N x ROOF_N cells. */
export const ROOF_N = 16;

/**
 * @typedef {Object} Site
 * @property {number} kind `KIND`
 * @property {number} x @property {number} z world position of the anchor
 * @property {number} r radius the group keeps to, metres
 * @property {number} n birds at density 1 with everybody out
 * @property {number} seed
 * @property {number[]} pts flat list, meaning by kind:
 *   LEDGE, GULL_PERCH: perches `x, z, height above the ground, yaw`;
 *   CROW, JACKDAW, CROW_PERCH, TIT: refuge trees `x, z, height, crown radius`;
 *   SPARROW: cover `x, z, height, 0` (empty: no bush, the flock moves along the pavement);
 *   GULL_AIR, DUCK: water points `x, z`
 * @property {number} [wide] GULL_AIR: share of the water that is open (30 m of water all round)
 * @property {number} [big] 1 = the Neva (herring gulls, no ducks)
 * @property {string} [name] DUCK: name of the water (the mandarin of the Лебяжья канавка, life.md 7.1)
 */

const CAFE = /^(amenity:(cafe|fast_food|restaurant|ice_cream|food_court)|shop:bakery)$/;
const LAWN = new Set(['grass', 'park', 'garden', 'meadow', 'village_green', 'recreation_ground']);
const BUSH = new Set(['scrub', 'flowerbed']);
const NEVA = /Нева|Невка/;

function prep(list) {
  const out = [];
  for (const o of list || []) {
    const src = Array.isArray(o) ? o : o && o.p;
    if (!src || !src.length || !src[0] || src[0].length < 6) continue;
    const rings = src.map((r) => Float32Array.from(r, (v) => v / 100));
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const r0 = rings[0];
    for (let k = 0; k < r0.length; k += 2) {
      x0 = Math.min(x0, r0[k]);
      x1 = Math.max(x1, r0[k]);
      y0 = Math.min(y0, r0[k + 1]);
      y1 = Math.max(y1, r0[k + 1]);
    }
    out.push({ o, rings, x0, y0, x1, y1 });
  }
  return out;
}

function inPoly(P, x, y) {
  if (x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) return false;
  let inside = false;
  for (const r of P.rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const yi = r[i + 1];
      const yj = r[j + 1];
      if (yi > y !== yj > y && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) inside = !inside;
    }
  }
  return inside;
}

function inAny(list, x, y) {
  for (let k = 0; k < list.length; k++) if (inPoly(list[k], x, y)) return k;
  return -1;
}

function areaOf(P) {
  let a = 0;
  const r = P.rings[0];
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return Math.abs(a) * 0.5;
}

const RING8 = [1, 0, 0.7071, 0.7071, 0, 1, -0.7071, 0.7071, -1, 0, -0.7071, -0.7071, 0, -1, 0.7071, -0.7071];

/**
 * @param {Object} tile decoded tile (docs/data-format.md)
 * @param {{tileSize?: number}} [opts]
 * @returns {{sites: Site[], roof: Uint8Array, roofMax: number}} `roof`: highest building top per cell of a
 *   ROOF_N x ROOF_N grid, metres above the ground rounded up (row 0 is the south edge of the tile)
 */
export function extractSites(tile, opts = {}) {
  const T = opts.tileSize || 250;
  const ti = tile.i | 0;
  const tj = tile.j | 0;
  const R = rng('birds', ti, tj);
  const buildings = prep(tile.buildings);
  const parts = prep(tile.parts);
  const roads = prep(tile.roads);
  const water = prep(tile.water);
  const areas = prep(tile.areas);
  const props = tile.props || [];
  /** @type {Site[]} */
  const sites = [];
  const wx = (x) => ti * T + x;
  const wz = (y) => -(tj * T + y);
  const inTile = (x, y, m = 0) => x >= m && y >= m && x <= T - m && y <= T - m;
  const built = (x, y) => inAny(buildings, x, y) >= 0;
  const wet = (x, y) => inAny(water, x, y) >= 0;
  /** Open ground where a bird may stand: not a building, not water, not a carriageway, with a margin. */
  const open = (x, y, m = 1.2) => {
    if (!inTile(x, y, 1)) return false;
    if (built(x, y) || wet(x, y) || inAny(roads, x, y) >= 0) return false;
    for (let k = 0; k < 16; k += 4) if (built(x + RING8[k] * m, y + RING8[k + 1] * m) || wet(x + RING8[k] * m, y + RING8[k + 1] * m)) return false;
    return true;
  };
  const push = (kind, x, y, r, n, pts, extra) => {
    sites.push({ kind, x: wx(x), z: wz(y), r, n, seed: (R.next() * 4294967296) >>> 0, pts: pts || [], ...(extra || {}) });
  };
  const far = (list, x, y, d) => {
    for (const a of list) if ((a.x - x) * (a.x - x) + (a.y - y) * (a.y - y) < d * d) return false;
    return true;
  };

  /* ------------------------------------------------------------------------------------------ roofs */
  const roof = new Uint8Array(ROOF_N * ROOF_N);
  const cell = T / ROOF_N;
  let roofMax = 0;
  const mark = (x, y, h) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    if (cx < 0 || cy < 0 || cx >= ROOF_N || cy >= ROOF_N) return;
    const k = cy * ROOF_N + cx;
    if (h > roof[k]) roof[k] = h;
  };
  for (const P of buildings.concat(parts)) {
    const h = Math.min(255, Math.ceil(P.o.h || 0));
    if (h <= 0) continue;
    if (h > roofMax) roofMax = h;
    for (const r of P.rings) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const L = Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]);
        const m = Math.max(1, Math.ceil(L / (cell * 0.4)));
        for (let s = 0; s <= m; s++) mark(r[j] + ((r[i] - r[j]) * s) / m, r[j + 1] + ((r[i + 1] - r[j + 1]) * s) / m, h);
      }
    }
    const cx0 = Math.max(0, Math.floor(P.x0 / cell));
    const cx1 = Math.min(ROOF_N - 1, Math.floor(P.x1 / cell));
    const cy0 = Math.max(0, Math.floor(P.y0 / cell));
    const cy1 = Math.min(ROOF_N - 1, Math.floor(P.y1 / cell));
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        if (roof[cy * ROOF_N + cx] >= h) continue;
        if (inPoly(P, (cx + 0.5) * cell, (cy + 0.5) * cell)) roof[cy * ROOF_N + cx] = h;
      }
    }
  }

  /* ------------------------------------------------------------------------------------------ trees */
  const trees = [];
  for (const p of props) if (p.k === 'tree') trees.push({ x: p.x / 100, y: p.y / 100, h: p.h || 9, cr: p.cr || 2.5 });
  const refuge = (x, y, max, minH, reach) => {
    const near = [];
    for (const t of trees) {
      if (t.h < minH) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < reach && d > 4) near.push([d, t]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const pts = [];
    for (let k = 0; k < Math.min(max, near.length); k++) pts.push(wx(near[k][1].x), wz(near[k][1].y), near[k][1].h, near[k][1].cr);
    return pts;
  };

  /* ---------------------------------------------------------------------------------------- pigeons */
  const cand = [];
  for (const P of areas) {
    if (P.o.k !== 'pedestrian') continue;
    const A = areaOf(P);
    if (A < 120) continue;
    const want = A > 6000 ? 3 : A > 1500 ? 2 : 1;
    for (let c = 0, tries = 0; c < want && tries < 40; tries++) {
      const x = R.range(P.x0, P.x1);
      const y = R.range(P.y0, P.y1);
      if (!inPoly(P, x, y) || !open(x, y, 2.5)) continue;
      cand.push({ x, y, w: 3 + R.next(), r: Math.min(9, 3 + Math.sqrt(A) / 6), n: R.int(18, 34) });
      c++;
    }
  }
  const around = (px, py, d0, d1) => {
    for (let t = 0; t < 10; t++) {
      const a = R.range(0, Math.PI * 2);
      const d = R.range(d0, d1);
      const x = px + Math.cos(a) * d;
      const y = py + Math.sin(a) * d;
      if (open(x, y, 1.5)) return { x, y };
    }
    return null;
  };
  for (const p of props) {
    const px = p.x / 100;
    const py = p.y / 100;
    let q = null;
    if (p.k === 'memorial' && p.t !== 'plaque' && p.t !== 'stolperstein') {
      q = around(px, py, 2.5, 5);
      if (q) cand.push({ ...q, w: 2.4 + R.next(), r: 4.5, n: R.int(12, 24) });
    } else if (p.k === 'fountain') {
      q = around(px, py, (p.r || 3) + 2, (p.r || 3) + 5);
      if (q) cand.push({ ...q, w: 2.4 + R.next(), r: 4.5, n: R.int(12, 24) });
    } else if (p.k === 'bench') {
      q = around(px, py, 1.5, 3);
      if (q) cand.push({ ...q, w: 1.2 + R.next(), r: 3.5, n: R.int(6, 14) });
    } else if (p.k === 'bin') {
      q = around(px, py, 1, 2.5);
      if (q) cand.push({ ...q, w: 0.6 + R.next(), r: 3, n: R.int(4, 8) });
    }
  }
  cand.sort((a, b) => b.w - a.w);
  const flocks = [];
  const maxFlocks = R.int(2, 4);
  let pigeons = 0;
  for (const c of cand) {
    if (flocks.length >= maxFlocks || pigeons >= 90) break;
    if (!far(flocks, c.x, c.y, 30)) continue;
    c.n = Math.min(c.n, 90 - pigeons);
    pigeons += c.n;
    flocks.push(c);
    push(KIND.PIGEON, c.x, c.y, c.r, c.n, null);
  }

  // Cornices: a row of pigeons along the eaves of a street front.
  const fronts = [];
  for (const P of buildings) {
    const o = P.o;
    const eave = (o.h || 0) - (o.rh || 0);
    if (eave < 8 || eave > 34 || !o.wf) continue;
    const r = P.rings[0];
    const flags = o.wf[0] || [];
    const n = r.length / 2;
    for (let e = 0; e < n; e++) {
      const a = e * 2;
      const b = ((e + 1) % n) * 2;
      if (!(flags[e] & 2) || flags[e] & 1) continue;
      const L = Math.hypot(r[b] - r[a], r[b + 1] - r[a + 1]);
      if (L < 10 || !inTile(r[a], r[a + 1], 2) || !inTile(r[b], r[b + 1], 2)) continue;
      fronts.push({ P, a, b, L, eave });
    }
  }
  R.shuffle ? R.shuffle(fronts) : fronts.sort(() => R.next() - 0.5);
  const ledges = [];
  for (const f of fronts) {
    if (ledges.length >= 3) break;
    const r = f.P.rings[0];
    const ux = (r[f.b] - r[f.a]) / f.L;
    const uy = (r[f.b + 1] - r[f.a + 1]) / f.L;
    // inward normal: whichever side of the edge is inside the outline
    let nx = -uy;
    let ny = ux;
    const mx = (r[f.a] + r[f.b]) * 0.5;
    const my = (r[f.a + 1] + r[f.b + 1]) * 0.5;
    if (!inPoly(f.P, mx + nx * 0.6, my + ny * 0.6)) {
      nx = -nx;
      ny = -ny;
    }
    if (!far(ledges, mx, my, 40)) continue;
    const count = R.int(5, 12);
    const pts = [];
    let s = R.range(1.5, Math.max(1.6, f.L - 1.5 - count * 0.5));
    // facing out over the street: heading (east, north) = -n; yaw is the compass bearing
    const yaw = Math.atan2(-nx, -ny);
    for (let k = 0; k < count && s < f.L - 1; k++) {
      pts.push(wx(r[f.a] + ux * s + nx * 0.3), wz(r[f.a + 1] + uy * s + ny * 0.3), f.eave, yaw + R.range(-0.5, 0.5));
      s += R.chance(0.25) ? R.range(0.9, 2.2) : R.range(0.28, 0.5);
    }
    if (pts.length < 12) continue;
    ledges.push({ x: mx, y: my });
    push(KIND.LEDGE, mx, my, f.L * 0.5, pts.length / 4, pts);
  }

  /* ------------------------------------------------------------------------------ crows, jackdaws */
  const lawns = [];
  let crows = 0;
  const lawnAreas = areas.filter((P) => LAWN.has(P.o.k)).map((P) => ({ P, A: areaOf(P) }));
  lawnAreas.sort((a, b) => b.A - a.A);
  for (const { P, A } of lawnAreas) {
    if (A < 200 || lawns.length >= 3 || crows >= 9) break;
    for (let tries = 0; tries < 12; tries++) {
      const x = R.range(P.x0, P.x1);
      const y = R.range(P.y0, P.y1);
      if (!inPoly(P, x, y) || !open(x, y, 2) || !far(lawns, x, y, 35)) continue;
      const n = R.int(1, 3);
      crows += n;
      lawns.push({ x, y });
      push(KIND.CROW, x, y, Math.min(8, 3 + Math.sqrt(A) / 8), n, refuge(x, y, 3, 7, 60));
      if (A > 2500 && R.chance(0.6)) {
        const q = around(x, y, 10, 22);
        if (q && inPoly(P, q.x, q.y)) push(KIND.JACKDAW, q.x, q.y, 5, R.int(3, 6), refuge(q.x, q.y, 3, 7, 60));
      }
      break;
    }
  }
  const tall = trees.filter((t) => t.h >= 9 && inTile(t.x, t.y, 3));
  if (tall.length) {
    const picked = [];
    for (let k = 0; k < 12 && picked.length < Math.min(3, Math.ceil(tall.length / 12)); k++) {
      const t = tall[R.int(0, tall.length - 1)];
      if (far(picked, t.x, t.y, 25)) picked.push(t);
    }
    for (const t of picked) push(KIND.CROW_PERCH, t.x, t.y, 3, 1, [wx(t.x), wz(t.y), t.h, t.cr, ...refuge(t.x, t.y, 2, 9, 50)]);
  }

  /* --------------------------------------------------------------------------------------- sparrows */
  const bushes = [];
  for (const p of props) if (p.k === 'shrub' || p.k === 'bush' || p.k === 'hedge') bushes.push({ x: p.x / 100, y: p.y / 100, h: p.h || 1.3, w: 2 });
  for (const b of tile.barriers || []) {
    if (b.k !== 'hedge' || !b.pl || b.pl.length < 4) continue;
    const k = R.int(0, b.pl.length / 2 - 2) * 2;
    const t = R.next();
    bushes.push({ x: (b.pl[k] + (b.pl[k + 2] - b.pl[k]) * t) / 100, y: (b.pl[k + 1] + (b.pl[k + 3] - b.pl[k + 1]) * t) / 100, h: b.h || 1.2, w: 2 });
  }
  for (const P of areas) {
    if (!BUSH.has(P.o.k)) continue;
    for (let tries = 0; tries < 6; tries++) {
      const x = R.range(P.x0, P.x1);
      const y = R.range(P.y0, P.y1);
      if (inPoly(P, x, y)) {
        bushes.push({ x, y, h: P.o.k === 'scrub' ? 1.6 : 0.5, w: 1.5 });
        break;
      }
    }
  }
  for (const p of tile.pois || []) if (CAFE.test(p.k)) bushes.push({ x: p.x / 100, y: p.y / 100, h: 0, w: 1 });
  for (const b of bushes) b.w += R.next();
  bushes.sort((a, b) => b.w - a.w);
  const flocksS = [];
  let sparrows = 0;
  for (const b of bushes) {
    if (flocksS.length >= 3 || sparrows >= 40) break;
    if (!inTile(b.x, b.y, 4) || !far(flocksS, b.x, b.y, 30)) continue;
    const q = around(b.x, b.y, b.h > 0 ? 1.2 : 2.5, b.h > 0 ? 3 : 4.5);
    if (!q) continue;
    const n = Math.min(R.int(8, 16), 40 - sparrows);
    sparrows += n;
    flocksS.push(b);
    push(KIND.SPARROW, q.x, q.y, 3, n, b.h > 0 ? [wx(b.x), wz(b.y), b.h, 0] : []);
  }

  /* ------------------------------------------------------------------------------------------- tits */
  if (trees.length >= 6) {
    const clumps = [];
    for (let k = 0; k < 8 && clumps.length < (trees.length > 60 ? 2 : 1); k++) {
      const t = trees[R.int(0, trees.length - 1)];
      if (!inTile(t.x, t.y, 6) || !far(clumps, t.x, t.y, 50)) continue;
      const pts = [wx(t.x), wz(t.y), t.h, t.cr, ...refuge(t.x, t.y, 4, 5, 14)];
      if (pts.length < 8) continue;
      clumps.push(t);
      push(KIND.TIT, t.x, t.y, 12, R.int(3, 5), pts);
    }
  }

  /* ------------------------------------------------------------------------------------------ water */
  if (water.length) {
    // Outside the tile the clipped polygons say nothing: there the water is taken to go on.
    const wetOut = (x, y) => (inTile(x, y) ? wet(x, y) : true);
    const ringWet = (x, y, d) => {
      for (let k = 0; k < 16; k += 2) if (!wetOut(x + RING8[k] * d, y + RING8[k + 1] * d)) return false;
      return true;
    };
    const step = 10;
    const perBody = water.map(() => ({ mid: [], bank: [], open: 0, count: 0 }));
    for (let y = step * 0.5; y < T; y += step) {
      for (let x = step * 0.5; x < T; x += step) {
        const jx = x + R.range(-2, 2);
        const jy = y + R.range(-2, 2);
        const w = inAny(water, jx, jy);
        if (w < 0) continue;
        const body = perBody[w];
        body.count++;
        const d3 = ringWet(jx, jy, 2.5);
        const d9 = d3 && ringWet(jx, jy, 9);
        if (d9) {
          body.mid.push(jx, jy);
          if (ringWet(jx, jy, 30)) body.open++;
        } else if (d3) body.bank.push(jx, jy);
        else if (ringWet(jx, jy, 1.2)) body.bank.push(jx, jy);
      }
    }
    const landings = areas.filter((P) => P.o.k === 'steps' || P.o.k === 'pier');
    let gulls = 0;
    const order = perBody.map((b, k) => k).sort((a, b) => perBody[b].count - perBody[a].count);
    for (const k of order.slice(0, 2)) {
      const body = perBody[k];
      const name = water[k].o.n || '';
      const big = NEVA.test(name) ? 1 : 0;
      const wp = body.mid.length >= 8 ? body.mid : body.mid.concat(body.bank);
      if (wp.length >= 6 && gulls < 15) {
        // circles over open water and, a third of them, along the banks: herring gulls soar on the updraught of
        // the embankment fronts (life.md 7.1)
        const pts = [];
        const take = (list, want) => {
          const m = Math.min(want, list.length / 2);
          const stride = list.length / 2 / Math.max(1, m);
          for (let q = 0; q < m; q++) {
            const s = Math.floor(q * stride) * 2;
            pts.push(wx(list[s]), wz(list[s + 1]));
          }
        };
        if (wp === body.mid && body.bank.length >= 4) {
          take(body.mid, 16);
          take(body.bank, 8);
        } else take(wp, 24);
        let cx = 0;
        let cy = 0;
        for (let q = 0; q < wp.length; q += 2) {
          cx += wp[q];
          cy += wp[q + 1];
        }
        const n = Math.min(15 - gulls, Math.max(2, Math.min(big ? 10 : 6, Math.round((body.count * step * step) / 2500) + 1)));
        gulls += n;
        push(KIND.GULL_AIR, cx / (wp.length / 2), cy / (wp.length / 2), 125, n, pts, { wide: body.count ? body.open / body.count : 0, big });
      }
      // Ducks keep to the banks of the quiet waters.
      if (!big && body.bank.length >= 6) {
        const anchors = [];
        const scored = [];
        for (let q = 0; q < body.bank.length; q += 2) {
          const x = body.bank[q];
          const y = body.bank[q + 1];
          if (!inTile(x, y, 6)) continue;
          let s = R.next();
          for (const L of landings) if (x > L.x0 - 12 && x < L.x1 + 12 && y > L.y0 - 12 && y < L.y1 + 12) s += 2;
          scored.push({ x, y, s });
        }
        scored.sort((a, b) => b.s - a.s);
        for (const c of scored) {
          if (anchors.length >= 2) break;
          if (!far(anchors, c.x, c.y, 45)) continue;
          const pts = [];
          for (let q = 0; q < body.bank.length && pts.length < 24; q += 2) {
            if (Math.hypot(body.bank[q] - c.x, body.bank[q + 1] - c.y) < 16) pts.push(wx(body.bank[q]), wz(body.bank[q + 1]));
          }
          if (pts.length < 6) continue;
          anchors.push(c);
          push(KIND.DUCK, c.x, c.y, 16, R.int(5, 12), pts, name ? { name } : null);
        }
      }
    }

    // Gulls on the parapet: the embankment walls of the data, on the side that looks at the water.
    const perches = [];
    for (const b of tile.barriers || []) {
      if (!b.wt || !b.pl || b.pl.length < 4 || perches.length >= 4) continue;
      const pl = b.pl;
      for (let k = 0; k + 3 < pl.length && perches.length < 4; k += 2) {
        const ax = pl[k] / 100;
        const ay = pl[k + 1] / 100;
        const bx = pl[k + 2] / 100;
        const by = pl[k + 3] / 100;
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 6) continue;
        const ux = (bx - ax) / L;
        const uy = (by - ay) / L;
        for (let s = R.range(2, 14); s < L - 2 && perches.length < 4; s += R.range(18, 46)) {
          const x = ax + ux * s;
          const y = ay + uy * s;
          if (!inTile(x, y, 3) || !far(perches, x, y, 16)) continue;
          const right = wet(x + uy * 1.5, y - ux * 1.5);
          const left = wet(x - uy * 1.5, y + ux * 1.5);
          if (right === left) continue;
          // unit vector to the water side, in (east, north)
          const ox = right ? uy : -uy;
          const oy = right ? -ux : ux;
          perches.push({ x, y, pts: [wx(x - ox * 0.22), wz(y - oy * 0.22), b.h || 1, Math.atan2(ox, oy) + R.range(-0.9, 0.9), wx(x + ox * 16), wz(y + oy * 16)] });
        }
      }
    }
    for (const p of perches) push(KIND.GULL_PERCH, p.x, p.y, 2, 1, p.pts);
  }

  return { sites, roof, roofMax };
}
