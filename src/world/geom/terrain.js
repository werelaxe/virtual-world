/**
 * Mesh builder for the ground of one tile (DOM-free: runs in a worker, and in node for the unit tests):
 * raised land with kerb faces, roadway, area overlays, the water surface with embankment walls, bridge decks,
 * and the lookup data behind `ctx.world.ground`.
 *
 * All meshes are in tile-local metres (x east, y up, z south, origin at the tile's south-west corner) and
 * share one vertex layout: `position` Float32 x3, `normal` Int8 x3 normalised, `color` Uint8 x3 normalised
 * (linear), `aGround` Uint8 x4 (not normalised): `x` = GROUND_KIND, `y` = index of the road surface
 * (SURFACES) or of the area kind (AREA_KINDS), `z`, `w` unused.
 */
import { MeshBuf } from './meshbuf.js';
import { triangulate } from './poly.js';
import { buildPolyGrid, classify, buildItemGrid } from './grid.js';
import { clipTrianglesByLevels } from './clip.js';
import { closestOnPolyline, polylineLength } from '../../core/geo.js';
import { deckProfile } from '../bridges.js';
import {
  hexToRgb,
  srgbToLinearByte,
  ROAD_COLORS,
  LAND_COLOR,
  KERB_COLOR,
  EMBANKMENT_COLOR,
  WATER_COLOR,
  DECK_COLOR,
  DECK_SIDE_COLOR,
  areaColor,
} from '../palette.js';

/** Depth of the river bed below the water surface, metres: embankment walls go down to it. */
export const WATER_BED_DEPTH = 1.4;
/** Height and thickness of the simple bridge parapet, metres. */
export const PARAPET_HEIGHT = 1.0;
export const PARAPET_WIDTH = 0.3;

/** Values of `aGround.x`. */
export const GROUND_KIND = Object.freeze({
  LAND: 0,
  ROAD: 1,
  KERB: 2,
  EMBANKMENT: 3,
  AREA: 4,
  WATER: 5,
  DECK: 6,
  DECK_SIDE: 7,
  PARAPET: 8,
  BED: 9,
});
/** Road surfaces of the data format, indexed by `aGround.y` on roads and by `polyAttr` in the query data. */
export const SURFACES = Object.freeze(['asphalt', 'sett', 'paving_stones', 'concrete', 'gravel', 'ground', 'wood', 'metal']);
/** Area kinds of the data format, indexed by `aGround.y` on areas. */
export const AREA_KINDS = Object.freeze([
  'steps', 'footway', 'platform', 'pier', 'flowerbed', 'playground', 'pitch', 'sand', 'scrub', 'grass', 'parking',
  'pedestrian', 'forest', 'garden', 'cemetery', 'railway', 'construction', 'industrial', 'park',
]);
/** Water kinds, indexed by `polyAttr` of water polygons in the query data. */
export const WATER_KINDS = Object.freeze(['water', 'river', 'canal', 'pond', 'lake', 'sea']);

const LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  aGround: [Uint8Array, 4],
};

const linear = (hex) => {
  const c = hexToRgb(hex) || [128, 128, 128];
  return [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
};
const linearRgb = (c) => [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));

function put(mb, v, x, y, z, nx, ny, nz, c, kind, sub) {
  const a = mb.a;
  a.position[v * 3] = x;
  a.position[v * 3 + 1] = y;
  a.position[v * 3 + 2] = z;
  a.normal[v * 3] = q8(nx);
  a.normal[v * 3 + 1] = q8(ny);
  a.normal[v * 3 + 2] = q8(nz);
  a.color[v * 3] = c[0];
  a.color[v * 3 + 1] = c[1];
  a.color[v * 3 + 2] = c[2];
  a.aGround[v * 4] = kind;
  a.aGround[v * 4 + 1] = sub;
}

/** A flat polygon (rings in centimetres) at height `y`, facing up. */
function flatPolygon(mb, rings, y, color, kind, sub) {
  const { verts, tris } = triangulate(rings);
  const n = verts.length >> 1;
  const v0 = mb.vertices(n);
  for (let k = 0; k < n; k++) put(mb, v0 + k, verts[2 * k] / 100, y, -verts[2 * k + 1] / 100, 0, 1, 0, color, kind, sub);
  for (let k = 0; k < tris.length; k += 3) mb.tri(v0 + tris[k], v0 + tris[k + 1], v0 + tris[k + 2]);
}

/**
 * A vertical quad along the plan segment a -> b (metres), facing the right-hand side of that direction
 * (the outside of a counter-clockwise ring).
 */
function wallQuad(mb, ax, ay, bx, by, a0, a1, b0, b1, color, kind) {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  const nx = dy / l;
  const nz = dx / l;
  const v = mb.vertices(4);
  put(mb, v, ax, a0, -ay, nx, 0, nz, color, kind, 0);
  put(mb, v + 1, bx, b0, -by, nx, 0, nz, color, kind, 0);
  put(mb, v + 2, bx, b1, -by, nx, 0, nz, color, kind, 0);
  put(mb, v + 3, ax, a1, -ay, nx, 0, nz, color, kind, 0);
  mb.quad(v, v + 1, v + 2, v + 3);
}

function onBorder(ax, ay, bx, by, S) {
  return (
    (ax <= 1 && bx <= 1) || (ax >= S - 1 && bx >= S - 1) || (ay <= 1 && by <= 1) || (ay >= S - 1 && by >= S - 1)
  );
}

/**
 * Walk the edges of a polygon and report, for every stretch that is not a tile-border cut, what lies on the
 * outside: `emit(ax, ay, bx, by, kind)` in metres with kind 0 nothing known (land, or outside the tile),
 * 1 road, 2 water.
 */
function outsideOfEdges(rings, S, grid, polyKind, emit) {
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = ring[j];
      const ay = ring[j + 1];
      const bx = ring[i];
      const by = ring[i + 1];
      if (onBorder(ax, ay, bx, by, S)) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const L = Math.hypot(dx, dy);
      if (L < 0.5) continue;
      const ox = (dy / L) * 4; // 4 cm to the right: outside
      const oy = (-dx / L) * 4;
      const m = Math.max(1, Math.ceil(L / 300));
      let spanStart = 0;
      let spanKind = -1;
      for (let s = 0; s <= m; s++) {
        let kind = -1;
        if (s < m) {
          const t = (s + 0.5) / m;
          const px = ax + dx * t + ox;
          const py = ay + dy * t + oy;
          if (px < 0 || py < 0 || px > S || py > S) kind = 0;
          else {
            const p = classify(grid, px, py);
            kind = p < 0 ? 0 : polyKind[p];
          }
        }
        if (kind !== spanKind) {
          if (spanKind > 0) {
            const t0 = spanStart / m;
            const t1 = s / m;
            emit((ax + dx * t0) / 100, (ay + dy * t0) / 100, (ax + dx * t1) / 100, (ay + dy * t1) / 100, spanKind);
          }
          spanStart = s;
          spanKind = kind;
        }
      }
    }
  }
}

/**
 * @typedef {Object} TerrainOptions
 * @property {'near'|'mid'} [lod] `mid`: land and roadway in one mesh, no kerb faces, no parapets
 * @property {number} i tile index
 * @property {number} j tile index
 * @property {number} [tileSize] metres (250)
 * @property {number} [curbHeight] (0.15)
 * @property {number} [waterLevel] (-2.6)
 */

/**
 * @typedef {Object} GroundQuery
 * @property {import('./grid.js').PolyGrid} grid road and water polygons, tile centimetres (x east, y north)
 * @property {Uint8Array} polyKind per polygon: 1 road, 2 water
 * @property {Uint8Array} polyAttr per polygon: index into SURFACES (roads) or WATER_KINDS (water)
 * @property {Array<{id: number, k: string, rings: Float32Array[], bbox: number[], ax: Float64Array, L: number, rise: number, ramp: number, th: number}>} decks
 *   bridge deck pieces: rings and bbox `[minX, minY, maxX, maxY]` in tile centimetres, axis in absolute metres
 * @property {Float32Array} segs parapet segments for collision, `x1, z1, x2, z2, y0, y1` (tile-local metres)
 * @property {import('./grid.js').ItemGrid|null} segGrid
 */

/**
 * @param {Object} tile decoded Tile of the data format
 * @param {TerrainOptions} opts
 * @returns {{land: Object|null, road: Object|null, areas: Object|null, water: Object|null, bridges: Object|null, query: GroundQuery, stats: Object}}
 *   meshes are `MeshData` (see meshbuf.js); at `mid` the roadway is part of `land` and `road` is null
 */
export function buildTerrain(tile, opts) {
  const near = opts.lod !== 'mid';
  const T = opts.tileSize || 250;
  const S = T * 100;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const waterLevel = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
  const bed = waterLevel - WATER_BED_DEPTH;
  const e0 = opts.i * T;
  const n0 = opts.j * T;

  const roads = (tile.roads || []).filter((r) => r && Array.isArray(r.p) && r.p.length && r.p[0].length >= 6);
  const waters = (tile.water || []).filter((w) => w && Array.isArray(w.p) && w.p.length && w.p[0].length >= 6);
  const lands = (tile.land || []).filter((p) => Array.isArray(p) && p.length && p[0].length >= 6);

  // Point location for roads and water; everything else is land.
  const polys = [];
  const kinds = [];
  const attrs = [];
  for (const r of roads) {
    polys.push(r.p);
    kinds.push(1);
    attrs.push(Math.max(0, SURFACES.indexOf(r.s)));
  }
  for (const w of waters) {
    polys.push(w.p);
    kinds.push(2);
    attrs.push(Math.max(0, WATER_KINDS.indexOf(w.k)));
  }
  const grid = buildPolyGrid(S, 64, polys);
  const polyKind = Uint8Array.from(kinds);
  const polyAttr = Uint8Array.from(attrs);

  const cLand = linear(LAND_COLOR);
  const cKerb = linear(KERB_COLOR);
  const cEmb = linear(EMBANKMENT_COLOR);
  const cWater = linear(WATER_COLOR);

  /* ---- land, kerbs, embankment walls, river bed */
  const land = new MeshBuf(LAYOUT, 2048);
  {
    // One quad under everything at the level of the river bed: the bed itself, and a dark backing behind the
    // hairline gaps that coordinate rounding leaves between ground polygons.
    const c = linear('#3b3a35');
    const v = land.vertices(4);
    put(land, v, 0, bed, 0, 0, 1, 0, c, GROUND_KIND.BED, 0);
    put(land, v + 1, T, bed, 0, 0, 1, 0, c, GROUND_KIND.BED, 0);
    put(land, v + 2, T, bed, -T, 0, 1, 0, c, GROUND_KIND.BED, 0);
    put(land, v + 3, 0, bed, -T, 0, 1, 0, c, GROUND_KIND.BED, 0);
    land.quad(v, v + 1, v + 2, v + 3);
  }
  for (const p of lands) {
    flatPolygon(land, p, curb, cLand, GROUND_KIND.LAND, 0);
    outsideOfEdges(p, S, grid, polyKind, (ax, ay, bx, by, kind) => {
      if (kind === 2) wallQuad(land, ax, ay, bx, by, bed, curb, bed, curb, cEmb, GROUND_KIND.EMBANKMENT);
      else if (near) wallQuad(land, ax, ay, bx, by, 0, curb, 0, curb, cKerb, GROUND_KIND.KERB);
    });
  }

  /* ---- roadway */
  const road = near ? new MeshBuf(LAYOUT, 1024) : land;
  for (const r of roads) {
    const si = Math.max(0, SURFACES.indexOf(r.s));
    flatPolygon(road, r.p, 0, linear(ROAD_COLORS[r.s] || ROAD_COLORS.asphalt), GROUND_KIND.ROAD, si);
    outsideOfEdges(r.p, S, grid, polyKind, (ax, ay, bx, by, kind) => {
      if (kind === 2) wallQuad(land, ax, ay, bx, by, bed, 0, bed, 0, cEmb, GROUND_KIND.EMBANKMENT);
    });
  }

  /* ---- area overlays (decals on the land) */
  const areas = new MeshBuf(LAYOUT, 1024);
  for (const a of tile.areas || []) {
    if (!a || !Array.isArray(a.p) || !a.p.length || a.p[0].length < 6) continue;
    const ki = Math.max(0, AREA_KINDS.indexOf(a.k));
    flatPolygon(areas, a.p, curb, linearRgb(areaColor(a.k, a.s)), GROUND_KIND.AREA, ki);
  }

  /* ---- water surface */
  const water = new MeshBuf(LAYOUT, 256);
  for (const w of waters) flatPolygon(water, w.p, waterLevel, cWater, GROUND_KIND.WATER, Math.max(0, WATER_KINDS.indexOf(w.k)));

  /* ---- bridge decks */
  const bridges = new MeshBuf(LAYOUT, 512);
  const decks = [];
  const segs = [];
  const cDeck = linear(DECK_COLOR);
  const cSide = linear(DECK_SIDE_COLOR);
  const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
  for (const b of tile.bridges || []) {
    if (!b || !Array.isArray(b.p) || !b.p.length || b.p[0].length < 6 || !Array.isArray(b.ax) || b.ax.length < 4) continue;
    const L = b.L > 0 ? b.L : polylineLength(b.ax);
    if (!(L > 0)) continue;
    const rise = Number(b.rise) || 0;
    const ramp = b.ramp > 0 ? Math.min(0.5, b.ramp) : 0.5;
    const th = b.th > 0 ? b.th : 0.6;
    const prof = { L, rise, ramp };
    const sAt = (xc, yc) => closestOnPolyline(e0 + xc / 100, n0 + yc / 100, b.ax, hit).s;
    const hAt = (s) => deckProfile(prof, s, curb);
    const step = Math.max(2, Math.min(6, (L * ramp) / 8));

    // Top: triangulate, then cut along the axis so the arch is followed closely.
    const { verts, tris } = triangulate(b.p);
    let soup = [];
    for (let k = 0; k < tris.length; k++) {
      const x = verts[2 * tris[k]];
      const y = verts[2 * tris[k] + 1];
      soup.push(x, y, sAt(x, y));
    }
    if (rise > 0.01) {
      const levels = [];
      const rampLen = L * ramp;
      for (let s = step; s < rampLen - 0.5; s += step) levels.push(s, L - s);
      if (ramp < 0.499) levels.push(rampLen, L - rampLen);
      levels.sort((p, q) => p - q);
      soup = clipTrianglesByLevels(soup, 3, 2, levels);
    }
    const nv = soup.length / 3;
    const v0 = bridges.vertices(nv * (near ? 2 : 1));
    for (let t = 0; t < nv; t += 3) {
      const px = [];
      for (let k = 0; k < 3; k++) {
        const o = (t + k) * 3;
        px.push(soup[o] / 100, hAt(soup[o + 2]), -soup[o + 1] / 100);
      }
      const ux = px[3] - px[0];
      const uy = px[4] - px[1];
      const uz = px[5] - px[2];
      const vx = px[6] - px[0];
      const vy = px[7] - px[1];
      const vz = px[8] - px[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      for (let k = 0; k < 3; k++) put(bridges, v0 + t + k, px[k * 3], px[k * 3 + 1], px[k * 3 + 2], nx, ny, nz, cDeck, GROUND_KIND.DECK, 0);
      bridges.tri(v0 + t, v0 + t + 1, v0 + t + 2);
      if (near) {
        // underside
        for (let k = 0; k < 3; k++) put(bridges, v0 + nv + t + k, px[k * 3], px[k * 3 + 1] - th, px[k * 3 + 2], 0, -1, 0, cSide, GROUND_KIND.DECK_SIDE, 0);
        bridges.tri(v0 + nv + t, v0 + nv + t + 2, v0 + nv + t + 1);
      }
    }

    // Sides and parapets along the real edges of the deck.
    for (const ring of b.p) {
      const n = ring.length;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax = ring[j];
        const ay = ring[j + 1];
        const bx = ring[i];
        const by = ring[i + 1];
        if (onBorder(ax, ay, bx, by, S)) continue;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const ox = dy / len; // outward (right-hand side), unit
        const oy = -dx / len;
        const m = Math.max(1, Math.ceil(len / (step * 100)));
        let px = ax;
        let py = ay;
        let ph = hAt(sAt(ax, ay));
        for (let s = 1; s <= m; s++) {
          const qx = ax + (dx * s) / m;
          const qy = ay + (dy * s) / m;
          const qh = hAt(sAt(qx, qy));
          wallQuad(bridges, px / 100, py / 100, qx / 100, qy / 100, ph - th, ph, qh - th, qh, cSide, GROUND_KIND.DECK_SIDE);
          // What is beside the deck here? A parapet is needed where there is a drop.
          const mx = (px + qx) / 2 + ox * 80;
          const my = (py + qy) / 2 + oy * 80;
          const mh = (ph + qh) / 2;
          let below = curb;
          if (mx >= 0 && my >= 0 && mx <= S && my <= S) {
            const p = classify(grid, mx, my);
            below = p < 0 ? curb : polyKind[p] === 2 ? waterLevel : 0;
          } else if (b.wt) below = waterLevel;
          if (mh - below > 0.6) {
            const w = PARAPET_WIDTH * 100;
            const ix0 = (px - ox * w) / 100;
            const iy0 = (py - oy * w) / 100;
            const ix1 = (qx - ox * w) / 100;
            const iy1 = (qy - oy * w) / 100;
            if (near) {
              const P = PARAPET_HEIGHT;
              wallQuad(bridges, px / 100, py / 100, qx / 100, qy / 100, ph, ph + P, qh, qh + P, cSide, GROUND_KIND.PARAPET);
              wallQuad(bridges, ix1, iy1, ix0, iy0, qh, qh + P, ph, ph + P, cSide, GROUND_KIND.PARAPET);
              const v = bridges.vertices(4);
              put(bridges, v, px / 100, ph + P, -py / 100, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 1, qx / 100, qh + P, -qy / 100, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 2, ix1, qh + P, -iy1, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              put(bridges, v + 3, ix0, ph + P, -iy0, 0, 1, 0, cSide, GROUND_KIND.PARAPET, 0);
              bridges.quad(v, v + 1, v + 2, v + 3);
            }
            // Collision: blocks from the deck side only (reversed direction).
            segs.push(ix1, -iy1, ix0, -iy0, Math.min(ph, qh) - th, Math.max(ph, qh) + PARAPET_HEIGHT);
          }
          px = qx;
          py = qy;
          ph = qh;
        }
      }
    }

    // Lookup data.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const rings = b.p.map((r) => Float32Array.from(r));
    for (let k = 0; k < b.p[0].length; k += 2) {
      minX = Math.min(minX, b.p[0][k]);
      maxX = Math.max(maxX, b.p[0][k]);
      minY = Math.min(minY, b.p[0][k + 1]);
      maxY = Math.max(maxY, b.p[0][k + 1]);
    }
    decks.push({ id: b.id, k: b.k || 'road', rings, bbox: [minX, minY, maxX, maxY], ax: Float64Array.from(b.ax), L, rise, ramp, th });
  }

  const segArr = new Float32Array(segs);
  const landMesh = land.finish();
  const roadMesh = near ? road.finish() : null;
  const areaMesh = areas.finish();
  const waterMesh = water.finish();
  const bridgeMesh = bridges.finish();
  return {
    land: landMesh,
    road: roadMesh,
    areas: areaMesh,
    water: waterMesh,
    bridges: bridgeMesh,
    query: {
      grid,
      polyKind,
      polyAttr,
      decks,
      segs: segArr,
      segGrid: buildItemGrid(segArr, segArr.length / 6, 6, 0, 1, 2, 2, 8),
    },
    stats: {
      triangles:
        (landMesh ? landMesh.triangles : 0) +
        (roadMesh ? roadMesh.triangles : 0) +
        (areaMesh ? areaMesh.triangles : 0) +
        (waterMesh ? waterMesh.triangles : 0) +
        (bridgeMesh ? bridgeMesh.triangles : 0),
    },
  };
}
