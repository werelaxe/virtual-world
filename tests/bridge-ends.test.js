/**
 * Where the bridges meet the banks, over every bridge of the baked city: the way onto each deck is free over its whole
 * width, and nobody steps off a deck or a quay into the water through a hole.
 *
 * The test has its own idea of floors and walls (the outlines of the tiles, the collision segments the builders put out)
 * and does not ask src/world/bridges/edges.js, where both builders take their rules from. Points are planar metres (e, n).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildEmbankments, bankStretches } from '../src/world/embankments/build.js';
import { buildBridges } from '../src/world/bridges/build.js';
import { drawDeck } from '../src/world/bridges/draw.js';
import { closeNotches, deckPlans, guardedEdges, guardSegs, slits, wallLine } from '../src/world/bridges/edges.js';
import { deckHeightAt, deckStation } from '../src/world/bridges.js';
import { buildPolyGrid, classify } from '../src/world/geom/grid.js';
import { buildTerrain, PARAPET_HEIGHT, PARAPET_WIDTH } from '../src/world/geom/terrain.js';
import { KIND } from '../src/world/embankments/patterns.js';
import { OWN_CORNERS, PEDESTALS, POST, RAIL, WALL } from '../src/world/embankments/rules.js';
import { inPolygon, lineLength } from '../src/world/embankments/shore.js';
import { bridgeStyle } from '../src/world/bridges/types.js';

const ROOT = new URL('../public/data/spb/', import.meta.url).pathname;
const has = existsSync(`${ROOT}manifest.json`);
/** The player climbs this much (src/world/collision.js STEP_HEIGHT) and is this wide. */
const STEP = 0.55;
const RADIUS = 0.3;
/** A fall of more than this counts: into the water, or off a viaduct. */
const FALL = 1.2;
const NOWHERE = -4;

/**
 * Places where the map itself leaves a hole. Keyed on the point, not on a bridge id (ids change with every bake).
 */
const MAP_FAULTS = [
  // the edge of the water runs exactly along the border of two tiles for 0.8 m: either tile takes it for the cut
  { e: -945, n: 0, r: 2, why: 'shore along a tile border' },
  // a stone quay of a few metres that ends at a natural bank: whoever walks into the water there may as well walk round
  // the end of the railing
  { e: -1855, n: 3262, r: 2, why: 'end of a quay at a natural bank' },
  { e: 1001, n: 3737, r: 2, why: 'end of a quay at a natural bank' },
  // the same under the low end of the Shaumyan bridge, whose deck lies one metre over the bank: no room for a walker
  { e: 5552.7, n: -571.4, r: 2, why: 'natural bank under a deck' },
];
const isFault = (e, n) => MAP_FAULTS.some((f) => Math.hypot(f.e - e, f.n - n) < f.r);

describe.skipIf(!has)('the ends of every bridge', () => {
  let T;
  let curb;
  let m;
  const chunks = {};
  const tiles = []; // those with bridges
  const waters = []; // and the other ones with water
  const grounds = new Map();
  const walls = new Map(); // 4 m cells of collision segments
  const steps = new Map(); // 4 m cells of the triangles of the descents
  const wild = new Map(); // 4 m cells of natural banks, open by design
  const sills = new Map(); // 4 m cells of the sills over the slits between decks and banks
  const chains = []; // the runs of the walls of the ground: a deck, the run along its edge, its wall and the decks round it
  const CELL = 4;
  const keyOf = (x, y) => Math.floor(x / CELL) * 1e6 + Math.floor(y / CELL);

  const loadTile = (i, j) => {
    const key = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
    if (!(key in chunks)) {
      const f = `${ROOT}chunks/${key}.vwz`;
      chunks[key] = existsSync(f) ? JSON.parse(gunzipSync(readFileSync(f)).toString('utf8')) : null;
    }
    return chunks[key] && chunks[key].tiles[`${i}_${j}`];
  };
  const optsOf = (i, j, lod = 'near') => ({ i, j, tileSize: T, curbHeight: curb, waterLevel: m.waterLevel, lod });

  /** Put an item into all cells its box touches. */
  const put = (map, x0, y0, x1, y1, item) => {
    for (let x = Math.floor(Math.min(x0, x1) / CELL); x <= Math.floor(Math.max(x0, x1) / CELL); x++) {
      for (let y = Math.floor(Math.min(y0, y1) / CELL); y <= Math.floor(Math.max(y0, y1) / CELL); y++) {
        const k = x * 1e6 + y;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(item);
      }
    }
  };
  const addSegs = (segs, i, j, src) => {
    for (let k = 0; k < segs.length; k += 6) {
      const s = [segs[k] + i * T, j * T - segs[k + 1], segs[k + 2] + i * T, j * T - segs[k + 3], segs[k + 4], segs[k + 5], src];
      put(walls, s[0], s[1], s[2], s[3], s);
    }
  };

  const groundOf = (i, j) => {
    const k = i * 1e5 + j;
    if (grounds.has(k)) return grounds.get(k);
    const t = loadTile(i, j);
    let g = null;
    if (t) {
      const ok = (p) => Array.isArray(p) && p.length && p[0].length >= 6;
      const polys = [];
      const kinds = [];
      for (const [list, kind] of [[t.roads, 1], [t.water, 2]]) {
        for (const q of list || []) if (q && ok(q.p)) polys.push(q.p), kinds.push(kind);
      }
      const decks = (t.bridges || [])
        .filter((b) => b && ok(b.p) && b.ax && b.ax.length >= 4)
        .map((b) => {
          const xs = b.p[0].filter((_, q) => q % 2 === 0);
          const ys = b.p[0].filter((_, q) => q % 2 === 1);
          return { b, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
        });
      g = { grid: buildPolyGrid(T * 100, 64, polys), kinds, decks };
    }
    grounds.set(k, g);
    return g;
  };

  /** Height of the floor that feet at height `y` find at a point: decks up to a step above count. */
  const floorAt = (e, n, y) => {
    const i = Math.floor(e / T);
    const j = Math.floor(n / T);
    const g = groundOf(i, j);
    if (!g) return curb; // (outside the bake)
    const x = (e - i * T) * 100;
    const z = (n - j * T) * 100;
    const p = classify(g.grid, x, z);
    let best = p < 0 ? curb : g.kinds[p] === 2 ? NOWHERE : 0;
    for (const d of g.decks) {
      if (x < d.x0 || x > d.x1 || z < d.y0 || z > d.y1 || !inPolygon(d.b.p, x, z)) continue;
      const h = deckHeightAt(d.b, e, n, curb);
      if (h <= y + STEP && h > best) best = h;
    }
    return best;
  };

  /** Whether a point is a level continuation of the floor at height `y`, with room to stand up under other decks. */
  const goesOn = (e, n, y) => {
    if (Math.abs(floorAt(e, n, y) - y) > 0.5) return false;
    const i = Math.floor(e / T);
    const j = Math.floor(n / T);
    const g = groundOf(i, j);
    const x = (e - i * T) * 100;
    const z = (n - j * T) * 100;
    for (const d of g ? g.decks : []) {
      if (x < d.x0 || x > d.x1 || z < d.y0 || z > d.y1 || !inPolygon(d.b.p, x, z)) continue;
      const h = deckHeightAt(d.b, e, n, curb);
      if (h > y + STEP && h - (d.b.th || 0.6) < y + 1.8) return false;
    }
    return true;
  };

  /** The wall that stops feet at height `y` on the way from a to b, or null (walls are one-sided). */
  const wallBetween = (ax, ay, bx, by, y) => {
    for (let x = Math.floor(Math.min(ax, bx) / CELL); x <= Math.floor(Math.max(ax, bx) / CELL); x++) {
      for (let z = Math.floor(Math.min(ay, by) / CELL); z <= Math.floor(Math.max(ay, by) / CELL); z++) {
        for (const s of walls.get(x * 1e6 + z) || []) {
          if (s[5] <= y + STEP || s[4] >= y + 1.8) continue;
          const dx = s[2] - s[0];
          const dy = s[3] - s[1];
          const l = Math.hypot(dx, dy) || 1;
          const sa = (dy * (ax - s[0]) - dx * (ay - s[1])) / l;
          const sb = (dy * (bx - s[0]) - dx * (by - s[1])) / l;
          if (sa < -1e-6 || sb >= 0) continue;
          const t = sa / (sa - sb);
          const u = ((ax + (bx - ax) * t - s[0]) * dx + (ay + (by - ay) * t - s[1]) * dy) / (l * l);
          if (u >= -0.1 / l && u <= 1 + 0.1 / l) return s;
        }
      }
    }
    return null;
  };

  /** The same, but only a wall with a level floor on both of its sides: one along the water bars no way. */
  const barrier = (ax, ay, bx, by, y) => {
    const s = wallBetween(ax, ay, bx, by, y);
    if (!s) return null;
    const dx = s[2] - s[0];
    const dy = s[3] - s[1];
    const l = Math.hypot(dx, dy) || 1;
    const t = (dy * (ax - s[0]) - dx * (ay - s[1])) / (dy * (ax - bx) - dx * (ay - by));
    const x = ax + (bx - ax) * t;
    const z = ay + (by - ay) * t;
    // (nor does the corner of a railing right beside the water)
    for (let a = 0; a < 8; a++) if (floorAt(x + 0.35 * Math.cos((a * Math.PI) / 4), z + 0.35 * Math.sin((a * Math.PI) / 4), y) === NOWHERE) return null;
    for (const d of [-1.2, -0.8, -0.4, 0.4, 0.8, 1.2]) if (!goesOn(x + (dy / l) * d, z - (dx / l) * d, y)) return null;
    return s;
  };

  const onSteps = (x, y) =>
    (steps.get(keyOf(x, y)) || []).some((t) => {
      const c = (a, b) => (t[b] - t[a]) * (y - t[a + 1]) - (t[b + 1] - t[a + 1]) * (x - t[a]);
      const p = c(0, 2);
      const q = c(2, 4);
      const r = c(4, 0);
      return (p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0);
    });
  const toSegment = (x, y, s) => {
    const dx = s[2] - s[0];
    const dy = s[3] - s[1];
    const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t);
  };
  const near = (map, x, y, r) => {
    const out = new Set();
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) {
      for (let b = Math.floor((y - r) / CELL); b <= Math.floor((y + r) / CELL); b++) for (const s of map.get(a * 1e6 + b) || []) out.add(s);
    }
    return [...out];
  };

  /**
   * Whether somebody who stands safely (1.4 m from any fall, or 1 m where there is no such place) within 3 m of a point
   * gets into the water there: a flood fill in steps of 0.2 m with the walls and the width of a person. A slit in which a
   * body does not fit does not count, nor do the entries of descents and natural banks. `dry`: a fall onto land or a road
   * counts as well.
   */
  const fallsIn = (x, y, h, dry = false) => {
    const N = 20;
    const W = 2 * N + 1;
    const q = 0.2;
    const at = (k) => [x + ((k % W) - N) * q, y + (Math.floor(k / W) - N) * q];
    const segs = near(walls, x, y, 5);
    const shore = near(wild, x, y, 5);
    const height = Float32Array.from({ length: W * W }, (_, k) => floorAt(...at(k), h));
    const feet = new Float32Array(W * W);
    const seen = new Uint8Array(W * W);
    const queue = [];
    for (const R of [7, 5]) {
      if (queue.length) break;
      for (let r = R; r < W - R; r++) {
        for (let c = R; c < W - R; c++) {
          const k = r * W + c;
          if (height[k] < h - 0.7) continue;
          let safe = true;
          for (let a = -R; a <= R && safe; a++) for (let b = -R; b <= R && safe; b++) if (a * a + b * b <= R * R && height[k + a * W + b] < h - FALL) safe = false;
          if (!safe) continue;
          queue.push(k);
          seen[k] = 1;
          feet[k] = height[k];
        }
      }
    }
    const tight = (a, b, f) =>
      segs.some((s) => s[5] > f + STEP && s[4] < f + 1.8 && (s[3] - s[1]) * (a - s[0]) - (s[2] - s[0]) * (b - s[1]) >= 0 && toSegment(a, b, s) < RADIUS - 0.02);
    for (let z = 0; z < queue.length; z++) {
      const k = queue[z];
      const [a, b] = at(k);
      const f = feet[k];
      const c = k % W;
      for (const [d, ok] of [[1, c < W - 1], [-1, c > 0], [W, k < W * W - W], [-W, k >= W]]) {
        const n = k + d;
        if (!ok || seen[n]) continue;
        const [p, o] = at(n);
        if (onSteps(p, o) || wallBetween(a, b, p, o, f) || tight(p, o, f)) continue;
        seen[n] = 1;
        let y1 = floorAt(p, o, f);
        if (y1 < f - FALL) {
          if (shore.some((s) => toSegment(p, o, s) < 1)) continue;
          let fits = true;
          for (let w = 0; w < 8 && fits; w++) fits = floorAt(p + 0.25 * Math.cos((w * Math.PI) / 4), o + 0.25 * Math.sin((w * Math.PI) / 4), f) < f - FALL;
          if (fits && (dry || y1 === NOWHERE)) return [p, o];
          y1 = f;
        }
        feet[n] = y1;
        queue.push(n);
      }
    }
    return null;
  };

  beforeAll(() => {
    if (!has) return;
    m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
    T = m.tileSize;
    curb = m.curbHeight;
    const r = m.tileRange;
    for (let i = r.iMin; i <= r.iMax; i++) {
      for (let j = r.jMin; j <= r.jMax; j++) {
        const tile = loadTile(i, j);
        // (the quays of all tiles: a stretch of bank goes on beyond the border)
        if (!tile || (!(tile.bridges || []).length && !(tile.water || []).length)) continue;
        const o = optsOf(i, j);
        const { stretches, grid, polyKind, S } = bankStretches(tile, o);
        const emb = buildEmbankments(tile, o);
        addSegs(emb.segs, i, j, 'quay');
        for (let k = 0; k < emb.tris.length; k += 9) {
          const t = [0, 3, 6].flatMap((q) => [emb.tris[k + q] + i * T, j * T - emb.tris[k + q + 2]]);
          put(steps, Math.min(t[0], t[2], t[4]), Math.min(t[1], t[3], t[5]), Math.max(t[0], t[2], t[4]), Math.max(t[1], t[3], t[5]), t);
        }
        const bridges = (tile.bridges || []).length > 0;
        const br = bridges ? buildBridges(tile, { ...o, railsOnly: true }) : null;
        if (br) addSegs(br.segs, i, j, 'bridge');
        // the ground's own walls along the decks, as geom/terrain.js lays them (the whole ground takes ten times as long)
        const decks = deckPlans(tile, o);
        const segs = [];
        for (const d of decks) {
          if (!d.b.ax || d.b.ax.length < 4) continue;
          const ground = { grid, polyKind, S, curb, decks };
          for (const c of guardedEdges(d, ground, d.top)) {
            const line = wallLine(c, PARAPET_WIDTH);
            guardSegs(segs, line, d.top, d.th, PARAPET_HEIGHT);
            chains.push({ i, j, d, c, line, decks });
          }
          for (const q of slits(d, ground)) {
            const v = q.map((c, k) => c + (k % 2 ? j : i) * T);
            put(sills, Math.min(v[0], v[2], v[4], v[6]), Math.min(v[1], v[3], v[5], v[7]), Math.max(v[0], v[2], v[4], v[6]), Math.max(v[1], v[3], v[5], v[7]), v);
          }
        }
        addSegs(segs, i, j, 'ground');
        for (const s of stretches) {
          if (s.rail !== RAIL.NONE || s.parapet || s.covered || s.low) continue;
          for (let q = 0; q + 3 < s.pts.length; q += 2) {
            const v = [s.pts[q] + i * T, s.pts[q + 1] + j * T, s.pts[q + 2] + i * T, s.pts[q + 3] + j * T];
            put(wild, v[0], v[1], v[2], v[3], v);
          }
        }
        (bridges ? tiles : waters).push({ i, j, tile, stretches, posts: br && [['quay', emb.posts], ['bridge', br.posts]], bays: br && [emb.bays, br.bays] });
      }
    }
  }, 180000);

  /** Every point of the outline of every deck, half a metre apart: `f(e, n, outward e, outward n, height, piece, tile)`. */
  const alongDecks = (f) => {
    const S = T * 100;
    for (const t of tiles) {
      for (const { b } of groundOf(t.i, t.j).decks) {
        for (const ring of b.p) {
          for (let q = 0, p = ring.length - 2; q < ring.length; p = q, q += 2) {
            const [ax, ay, bx, by] = [ring[p], ring[p + 1], ring[q], ring[q + 1]];
            if ((ax <= 2 && bx <= 2) || (ay <= 2 && by <= 2) || (ax >= S - 2 && bx >= S - 2) || (ay >= S - 2 && by >= S - 2)) continue;
            const l = Math.hypot(bx - ax, by - ay) / 100;
            if (l < 0.01) continue;
            const ux = (bx - ax) / 100 / l;
            const uy = (by - ay) / 100 / l;
            const k = Math.max(1, Math.round(l / 0.5));
            for (let c = 0; c < k; c++) {
              const e = t.i * T + ax / 100 + (ux * l * (c + 0.5)) / k;
              const n = t.j * T + ay / 100 + (uy * l * (c + 0.5)) / k;
              f(e, n, uy, -ux, deckHeightAt(b, e, n, curb), b, t);
            }
          }
        }
      }
    }
  };

  it('sees the bridges of the whole city', () => {
    expect(tiles.length).toBeGreaterThan(300);
    const names = new Set(tiles.flatMap((t) => t.tile.bridges.map((b) => b.n)));
    for (const n of ['Аничков мост', 'Биржевой мост', 'Старо-Калинкин мост', 'Демидов мост', 'мост Белинского']) expect([...names]).toContain(n);
  });

  it('leaves the way onto every bridge free over its whole width', () => {
    let ways = 0;
    const barred = [];
    alongDecks((e, n, ox, oy, h, b) => {
      // a way: the floor goes on level over the edge of the deck, a stride to either side and to left and right of it
      const level = (d, s) => goesOn(e + ox * d - oy * s, n + oy * d + ox * s, h);
      for (const d of [-1, -0.5, 0.15, 0.3, 0.6, 1]) for (const s of [-0.9, 0, 0.9]) if (!level(d, s)) return;
      ways++;
      const wall = barrier(e + ox, n + oy, e - ox, n - oy, h) || barrier(e - ox, n - oy, e + ox, n + oy, h);
      // (the iron that runs on over the bank to the horses, griffins and lions stands at the side of the way, by design)
      if (wall && !(wall[6] === 'bridge' && PEDESTALS[bridgeStyle(b).corner])) barred.push([b.n || `(${b.k})`, wall[6], +e.toFixed(1), +n.toFixed(1)]);
    });
    expect(ways).toBeGreaterThan(5000);
    // a quay railing across a way onto a bridge: none in the city
    expect(barred.filter((v) => v[1] === 'quay').map((v) => v.join(' '))).toEqual([]);
    // the bridges' own iron and the ground's walls: single corners, where a railing ends at a slit of water of a few
    // decimetres that the map leaves between two outlines, or where two decks of a viaduct drift apart in height
    const list = barred.map((v) => v.join(' '));
    expect(list.length, list.join('\n')).toBeLessThan(60);
  });

  it('has a railing, a parapet or a landmark model along every edge of a deck over the water', () => {
    let edge = 0;
    const holes = [];
    const tried = [];
    alongDecks((e, n, ox, oy, h, b) => {
      // another deck lies over this one, or adjoins: nothing to fall from
      if (Math.abs(floorAt(e - ox * 0.1, n - oy * 0.1, h) - h) > 0.4 || floorAt(e + ox * 0.45, n + oy * 0.45, h) !== NOWHERE) return;
      edge++;
      if (wallBetween(e - ox * 1.1, n - oy * 1.1, e + ox * 0.8, n + oy * 0.8, h)) return;
      // the leaf of a draw span brings its own railing, the wings of the Egyptian Bridge are its landmark model's
      const dd = drawDeck(b);
      const s = dd && deckStation(b, e, n).s;
      if (dd && s > Math.min(...dd.at) - 0.4 && s < Math.max(...dd.at) + 0.4) return;
      if (OWN_CORNERS.has(b.n) || tried.some((t) => Math.hypot(t[0] - e, t[1] - n) < 1)) return;
      tried.push([e, n]);
      const p = fallsIn(e, n, h);
      if (p && !isFault(...p)) holes.push(`${b.n || `(${b.k})`} ${p.map((v) => v.toFixed(1))}`);
    });
    expect(edge).toBeGreaterThan(40000); // half metres
    expect(holes).toEqual([]);
  });

  it('has no hole in the railing of a stone quay', () => {
    let bank = 0;
    let landings = 0;
    const holes = [];
    const tried = [];
    for (const { i, j, stretches } of [...tiles, ...waters]) {
      for (const s of stretches) {
        if ((s.wall !== WALL.CANAL && s.wall !== WALL.NEVA) || (s.under && !s.rail && !s.parapet && !s.low)) continue;
        // (the front of a landing, a mapped pier or a short break in the wall, is open to the water: boats lie there)
        if (s.landing && !s.rail && !s.parapet && !s.low) {
          landings += lineLength(s.pts);
          continue;
        }
        for (let q = 0; q + 3 < s.pts.length; q += 2) {
          const ax = s.pts[q] + i * T;
          const ay = s.pts[q + 1] + j * T;
          const dx = s.pts[q + 2] - s.pts[q];
          const dy = s.pts[q + 3] - s.pts[q + 1];
          const l = Math.hypot(dx, dy);
          if (l < 0.01) continue;
          const ox = dy / l;
          const oy = -dx / l;
          const k = Math.max(1, Math.round(l / 0.5));
          for (let c = 0; c < k; c++) {
            const e = ax + (dx * (c + 0.5)) / k;
            const n = ay + (dy * (c + 0.5)) / k;
            // (the bank of a covered piece is an abutment: the deck goes on over it)
            if (floorAt(e + ox * 0.45, n + oy * 0.45, 0.6) > -0.6) continue;
            bank++;
            const f = floorAt(e - ox * 0.15, n - oy * 0.15, 0.6);
            if (wallBetween(e - ox * 1.1, n - oy * 1.1, e + ox * 0.8, n + oy * 0.8, f) || onSteps(e + ox * 0.45, n + oy * 0.45)) continue;
            if (tried.some((t) => Math.hypot(t[0] - e, t[1] - n) < 1)) continue;
            tried.push([e, n]);
            const p = fallsIn(e, n, s.top);
            if (p && !isFault(...p)) holes.push(p.map((v) => v.toFixed(1)).join());
          }
        }
      }
    }
    expect(bank).toBeGreaterThan(50000);
    // (the wharves of the port, 22 km: more would be quays that lost their railings)
    expect(landings).toBeLessThan(25000);
    expect(holes).toEqual([]);
  });

  it('stops whoever would fall from a viaduct onto the road below', () => {
    let edge = 0;
    const holes = [];
    const tried = [];
    alongDecks((e, n, ox, oy, h, b) => {
      const y = floorAt(e + ox * 0.6, n + oy * 0.6, h);
      if (Math.abs(floorAt(e - ox * 0.1, n - oy * 0.1, h) - h) > 0.4 || y === NOWHERE || y > h - 1.3) return;
      // (the bake ends here: the deck goes on where there is no tile)
      for (const [a, c] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (!groundOf(Math.floor((e + a) / T), Math.floor((n + c) / T))) return;
      edge++;
      if (wallBetween(e - ox * 1.1, n - oy * 1.1, e + ox * 0.8, n + oy * 0.8, h) || OWN_CORNERS.has(b.n) || tried.some((t) => Math.hypot(t[0] - e, t[1] - n) < 1)) return;
      tried.push([e, n]);
      const p = fallsIn(e, n, h, true);
      if (p && !isFault(...p)) holes.push(`${b.n || `(${b.k})`} ${p.map((v) => v.toFixed(1))}`);
    });
    expect(edge).toBeGreaterThan(20000);
    expect(holes).toEqual([]);
  });

  it('has a sill over every slit between a deck and what it leads to', () => {
    let seen = 0;
    const open = [];
    alongDecks((e, n, ox, oy, h, b) => {
      const floor = (w) => floorAt(e + ox * w, n + oy * w, h);
      if (Math.abs(floorAt(e - ox * 0.1, n - oy * 0.1, h) - h) > 0.4 || floor(0.04) > h - 0.65 || ![0.12, 0.2, 0.28, 0.36, 0.44].some((w) => floor(w) > h - 0.55)) return;
      seen++;
      const x = e + ox * 0.04;
      const y = n + oy * 0.04;
      if (!(sills.get(keyOf(x, y)) || []).some((q) => inPolygon([q], x, y))) open.push(`${b.n || b.k} ${e.toFixed(1)},${n.toFixed(1)}`);
    });
    expect(seen).toBeGreaterThan(500);
    // (hardly any: the very ends of some, where the slit is as wide as a step again)
    expect(open.length / seen, open.join('\n')).toBeLessThan(0.03);
    // and the ground of the game has them: feet find a floor in the slit
    const at = tiles.find(({ i, j }) => i === Math.floor(1819 / T) && j === Math.floor(1216 / T));
    const { decks } = buildTerrain(at.tile, optsOf(at.i, at.j, 'mid')).query;
    const own = deckPlans(at.tile, optsOf(at.i, at.j)).length;
    expect(decks.length).toBeGreaterThan(own + 5);
  });

  it('shuts the strip between the railing of a bank and the water at the end of a deck', () => {
    let seen = 0;
    const open = [];
    for (const { i, j, d, c, line, decks } of chains) {
      if (c.closed || c.nub) continue;
      for (const q of [0, 1]) {
        const at = q ? c.pts.length - 2 : 0;
        const from = q ? at - 2 : 2;
        const [x, y] = [c.pts[at], c.pts[at + 1]];
        const l = Math.hypot(x - c.pts[from], y - c.pts[from + 1]);
        if (!c.joins[q] || l < 0.5) continue;
        // along the edge beyond the end of the chain, and out of the deck
        const [ux, uy] = [(x - c.pts[from]) / l, (y - c.pts[from + 1]) / l];
        const [ox, oy] = q ? [uy, -ux] : [-uy, ux];
        if (decks.some((o) => o !== d && [0.1, 0.25, 0.4].some((w) => inPolygon(o.rings, x + ox * w + ux * 0.05, y + oy * w + uy * 0.05)))) continue;
        seen++;
        const end = q ? line.length - 2 : 0;
        if ((line[end] - x) * ox + (line[end + 1] - y) * oy < 0.4) open.push(`${d.b.n || d.b.k} ${(i * T + x).toFixed(1)},${(j * T + y).toFixed(1)}`);
      }
    }
    expect(seen).toBeGreaterThan(500);
    expect(open).toEqual([]);
  });

  it('closes the well that the outline of a deck leaves in a street', () => {
    // Kazansky Bridge: 1.2 x 2.3 m of open water in the carriageway of Nevsky, with a railing round it
    expect(floorAt(583.9, -409.9, 0.6)).toBeGreaterThan(-0.1);
    for (const { i, j, bays } of tiles) for (const set of bays) for (let k = 0; k < set.length; k += 8) expect(Math.hypot(i * T + set[k] - 583.9, j * T - set[k + 2] + 409.9)).toBeGreaterThan(4);
    const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
    const tile = (x) => ({ water: [{ p: [box(x, 1000, x + 2000, 3000)] }], bridges: [{ p: [[x - 200, 1500, x + 2200, 1500, x + 2200, 2500, x - 200, 2500, x - 200, 2150, x + 120, 2150, x + 120, 1950, x - 200, 1950]] }] });
    const closed = tile(1000);
    closeNotches(closed);
    expect(closed.bridges[0].p[0]).toEqual([800, 1500, 3200, 1500, 3200, 2500, 800, 2500, 800, 1950]);
    // at the border of a tile the notch goes on in the next one
    const cut = tile(200);
    cut.bridges[0].p[0] = cut.bridges[0].p[0].map((v) => v);
    const before = [...cut.bridges[0].p[0]];
    closeNotches(cut);
    expect(cut.bridges[0].p[0]).toEqual(before);
  });

  it('puts one railing where a deck and a bank end on one line, and none under another deck', () => {
    let twice = 0;
    let buried = 0;
    const where = [];
    for (const { i, j, bays: [quay, bridge] } of tiles) {
      for (let k = 0; k < bridge.length; k += 8) {
        const [ax, ay, az, bx, by, bz] = bridge.slice(k, k + 6);
        const y = (ay + by) / 2;
        const l = Math.hypot(bx - ax, bz - az);
        const x = (ax + bx) / 2;
        const z = (az + bz) / 2;
        let hit = false;
        for (let q = 0; q < quay.length && !hit; q += 8) {
          if (Math.abs(quay[q] - x) > 6 || Math.abs(quay[q + 2] - z) > 6 || Math.abs(quay[q + 1] - y) > 0.6) continue;
          const dx = quay[q + 3] - quay[q];
          const dz = quay[q + 5] - quay[q + 2];
          hit = toSegment(x, z, [quay[q], quay[q + 2], quay[q + 3], quay[q + 5]]) < 0.5 && Math.abs(dx * (bx - ax) + dz * (bz - az)) > 0.95 * l * Math.hypot(dx, dz);
        }
        if (hit) twice += l;
        const e = i * T + x;
        const n = j * T - z;
        for (const d of groundOf(i, j).decks) {
          if (!inPolygon(d.b.p, x * 100, -z * 100)) continue;
          const top = deckHeightAt(d.b, e, n, curb);
          if (top > y + 0.6 && top - (d.b.th || 0.6) < y + 1.5) {
            buried += l;
            where.push(`${d.b.n || d.b.k} ${e.toFixed(1)},${n.toFixed(1)}`);
            break;
          }
        }
      }
    }
    expect(twice).toBeLessThan(5);
    expect(buried, where.join('\n')).toBeLessThan(5);
  });

  it('draws one line of iron along a bank, and one from a deck to a corner of it', () => {
    let along = 0;
    let forks = 0;
    const where = [];
    for (const { i, j, bays: [quay, bridge] } of tiles) {
      // the map lays a roadway and the land beside it along one line of the shore
      for (let k = 0; k < quay.length; k += 8) {
        const [ax, , az, bx, , bz] = quay.slice(k, k + 6);
        const l = Math.hypot(bx - ax, bz - az);
        for (let q = 0; q < quay.length; q += 8) {
          if (q === k || Math.abs(quay[q] - ax) > 4 || Math.abs(quay[q + 2] - az) > 4) continue;
          const dx = quay[q + 3] - quay[q];
          const dz = quay[q + 5] - quay[q + 2];
          if (Math.abs(dx * (bx - ax) + dz * (bz - az)) < 0.97 * l * Math.hypot(dx, dz)) continue;
          if (toSegment((ax + bx) / 2, (az + bz) / 2, [quay[q], quay[q + 2], quay[q + 3], quay[q + 5]]) > 0.25) continue;
          along += l;
          break;
        }
      }
      // two runs that leave one point of the railing of a bridge side by side
      const ends = [];
      for (let k = 0; k < bridge.length; k += 8) {
        const [ax, ay, az, bx, by, bz] = bridge.slice(k, k + 6);
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 0.4) continue;
        ends.push([ax, az, (bx - ax) / l, (bz - az) / l, ay], [bx, bz, (ax - bx) / l, (az - bz) / l, by]);
      }
      for (let k = 0; k < ends.length; k++) {
        for (let q = 0; q < k; q++) {
          const [a, b] = [ends[k], ends[q]];
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.25 || Math.abs(a[4] - b[4]) > 0.4 || a[2] * b[2] + a[3] * b[3] < Math.cos(0.2)) continue;
          forks++;
          where.push(`${(i * T + a[0]).toFixed(1)},${(j * T - a[1]).toFixed(1)}`);
        }
      }
    }
    expect(along).toBeLessThan(5);
    expect(forks, where.join('\n')).toBeLessThan(3);
  });

  it('is as high over the crown of a hump as at its foot', () => {
    const top = (x) => 1 - 0.3 * Math.abs(x - 2.4);
    const segs = [];
    guardSegs(segs, [0, 0, 4.8, 0], top, 0.6, 1);
    for (let x = 0.05; x < 4.8; x += 0.1) {
      const over = [];
      for (let k = 0; k < segs.length; k += 6) if (x >= Math.min(segs[k], segs[k + 2]) && x <= Math.max(segs[k], segs[k + 2])) over.push(segs[k + 5]);
      expect(Math.max(...over)).toBeGreaterThan(top(x) + STEP + 0.05);
    }
  });

  it('runs the asphalt down to the street at the end of a deck, where no painted side shows', () => {
    // Green Bridge: its girders are dark green, and their cornice went across Nevsky like a kerb
    const { i, j, tile } = tiles.find((t) => t.i === 0 && t.j === -2);
    const { attributes, index } = buildBridges(tile, optsOf(i, j)).mesh;
    const pos = attributes.position.array || attributes.position;
    const emb = attributes.aEmb.array || attributes.aEmb;
    const painted = [];
    for (let k = 0; k < index.length; k += 3) {
      if (emb[3 * index[k] + 1] !== KIND.STEEL) continue;
      const v = [0, 1, 2].map((q) => [pos[3 * index[k + q]] + i * T, pos[3 * index[k + q] + 1], j * T - pos[3 * index[k + q] + 2]]);
      painted.push(...[0, 1, 2].map((q) => [v[q], v[(q + 1) % 3]]));
    }
    let ways = 0;
    const seen = [];
    alongDecks((e, n, ox, oy, h, b, t) => {
      if (t.i !== i || t.j !== j || b.n !== 'Зелёный мост') return;
      if (![0.3, 0.5, 0.7].every((w) => [-0.8, 0, 0.8].every((q) => Math.abs(h - floorAt(e + ox * w - oy * q, n + oy * w + ox * q, h)) < 0.25))) return;
      ways++;
      if (painted.some(([p, q]) => Math.max(p[1], q[1]) > h - 0.1 && toSegment(e, n, [p[0], p[2], q[0], q[2]]) < 0.3)) seen.push(`${e.toFixed(1)},${n.toFixed(1)}`);
    });
    expect(ways).toBeGreaterThan(40);
    expect(seen).toEqual([]);

    // two ramps meet round the outer corner of Demidov Bridge: a wedge was open between them, one ended in the air
    const d = tiles.find((t) => t.i === -1 && t.j === -5);
    const mesh = buildBridges(d.tile, optsOf(d.i, d.j)).mesh;
    const at = mesh.attributes.position.array || mesh.attributes.position;
    const [x, y] = [-26.3 + T, -1139.65 + 5 * T];
    let covered = false;
    for (let k = 0; k < mesh.index.length && !covered; k += 3) {
      const v = [0, 1, 2].map((q) => mesh.index[k + q] * 3);
      if (v.some((q) => at[q + 1] < -0.05 || at[q + 1] > 0.3)) continue;
      const ring = v.flatMap((q) => [at[q], -at[q + 2]]);
      const side = [0, 1, 2].map((q) => (ring[(2 * q + 2) % 6] - ring[2 * q]) * (y - ring[2 * q + 1]) - (ring[(2 * q + 3) % 6] - ring[2 * q + 1]) * (x - ring[2 * q]));
      covered = side.every((w) => w > 1e-6) || side.every((w) => w < -1e-6);
    }
    expect(covered).toBe(true);
  });

  it('stands the horses of Anichkov Bridge on the corners, where its railing meets that of the bank', () => {
    const far = [];
    let n = 0;
    for (const { posts: sets, bays: [quay] } of tiles) {
      const posts = sets[1][1];
      for (let k = 0; k < posts.length; k += 8) {
        if (posts[k + 5] !== POST.PED_HORSE) continue;
        n++;
        let d = Infinity;
        for (let q = 0; q < quay.length; q += 8) d = Math.min(d, toSegment(posts[k], posts[k + 2], [quay[q], quay[q + 2], quay[q + 3], quay[q + 5]]));
        far.push(+d.toFixed(1));
      }
    }
    expect(n).toBe(4);
    expect(Math.max(...far), far.join()).toBeLessThan(4);
  });

  it('sets no pedestal or post in the middle of a pavement or a carriageway', () => {
    const bad = [];
    for (const { i, j, posts: sets } of tiles) {
      for (const [src, posts] of sets) {
        for (let k = 0; k < posts.length; k += 8) {
          const type = posts[k + 5];
          // mooring rings hang in the wall, a sphinx pedestal draws nothing, the sculptures stand where they stand
          if (type === POST.RING || type === POST.PED_SPHINX || PEDESTALS[type]) continue;
          const e = i * T + posts[k];
          const n = j * T - posts[k + 2];
          const y = posts[k + 1];
          let level = true;
          for (let r = 0.2; r < 1.4 && level; r += 0.2) for (let a = 0; a < 16 && level; a++) level = Math.abs(floorAt(e + r * Math.cos((a * Math.PI) / 8), n + r * Math.sin((a * Math.PI) / 8), y) - y) < 0.3;
          if (!level) continue;
          const deck = groundOf(i, j).decks.find((d) => e * 100 - i * T * 100 >= d.x0 - 400 && e * 100 - i * T * 100 <= d.x1 + 400 && n * 100 - j * T * 100 >= d.y0 - 400 && n * 100 - j * T * 100 <= d.y1 + 400);
          if (!deck || PEDESTALS[bridgeStyle(deck.b).corner]) continue; // (iron that leads to a sculpture)
          bad.push(`${src} ${type} ${deck.b.n || deck.b.k} ${e.toFixed(1)},${n.toFixed(1)}`);
        }
      }
    }
    // lamp columns of two Neva bridges that stand where their ramps join
    expect(bad.filter((b) => !b.startsWith(`bridge ${POST.NEVALAMP} `))).toEqual([]);
  });

  it('draws the iron from afar where it stands near by', () => {
    for (const name of ['Аничков мост', 'мост Белинского', 'Биржевой мост', 'Старо-Калинкин мост', 'Измайловский мост', 'Обуховский мост', 'Литейный мост']) {
      let metres = 0;
      for (const { i, j, tile } of tiles) {
        if (!tile.bridges.some((b) => b.n === name)) continue;
        const only = { ...tile, bridges: tile.bridges.filter((b) => b.n === name) };
        const { bays } = buildBridges(only, { ...optsOf(i, j), railsOnly: true });
        const { mesh } = buildBridges(only, { ...optsOf(i, j, 'mid'), railsOnly: true });
        if (!mesh) continue;
        // a small deck, or a small piece of one, is left out whole from afar, with its railings
        const gone = only.bridges.filter((b) => !buildBridges({ ...tile, bridges: [b] }, { ...optsOf(i, j, 'mid'), railsOnly: true }).mesh);
        const left = (x, z) => gone.some((b) => b.p.some((r) => r.some((_, q) => q % 2 === 0 && toSegment(x * 100, -z * 100, [r[q], r[q + 1], r[(q + 2) % r.length], r[(q + 3) % r.length]]) < 60)));
        const { position, aEmb } = mesh.attributes;
        // the feet and the tops of the dark band stand over one line: take its edges in plan from the index
        const band = [];
        for (let k = 0; k < mesh.index.length; k += 3) {
          const v = [mesh.index[k], mesh.index[k + 1], mesh.index[k + 2]];
          if (v.some((q) => Math.round(aEmb[3 * q + 1]) !== KIND.IRON)) continue;
          for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) band.push([position[3 * v[a]], position[3 * v[a] + 2], position[3 * v[b]], position[3 * v[b] + 2]]);
        }
        const length = (l) => l.reduce((s, q) => s + Math.hypot(q[2] - q[0], q[3] - q[1]), 0);
        const iron = [];
        for (let k = 0; k < bays.length; k += 8) {
          iron.push([bays[k], bays[k + 2], bays[k + 3], bays[k + 5]]);
          const x = (bays[k] + bays[k + 3]) / 2;
          const z = (bays[k + 2] + bays[k + 5]) / 2;
          if (left(x, z)) continue;
          expect(Math.min(...band.map((s) => toSegment(x, z, s))), `${name} ${x},${z}`).toBeLessThan(0.25);
        }
        // and no band without iron (the posts between the bays take a part of its length)
        for (const s of band) {
          const x = (s[0] + s[2]) / 2;
          const z = (s[1] + s[3]) / 2;
          if (Math.hypot(s[2] - s[0], s[3] - s[1]) > 1) expect(Math.min(...iron.map((q) => toSegment(x, z, q))), `${name} band ${x},${z}`).toBeLessThan(0.6);
        }
        metres += length(iron);
      }
      expect(metres, name).toBeGreaterThan(30);
    }
  });
});
