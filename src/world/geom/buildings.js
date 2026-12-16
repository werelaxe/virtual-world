/**
 * Mesh builder for the buildings of one tile (DOM-free: runs in a worker, and in node for the unit tests).
 *
 * Draws every Building without `hp` and every Part. The walls come from the facade system (src/world/facade/):
 * `planTile` lays every wall out once, and this file asks for the geometry of that plan at one of three
 * levels of detail:
 *
 * - `lod: 'mid'`: one quad per wall, windows drawn by the shader;
 * - `lod: 'near'`: the flat level, one mesh for the tile: a panel per floor (windows drawn by the shader at
 *   their exact places), real ground floor openings, belts, cornices, balconies, bay windows. The index buffer
 *   is sorted: first everything that is not a wall (roofs, undersides, gables, the roofscape), then the walls
 *   of the four quarters of the tile (`mesh.cells`), so that a quarter can be hidden while its relief is shown;
 * - `relief: c` (quarter 0..3 of the tile; x east then y north: `(x >= T/2) + 2 * (y >= T/2)`): the walls of
 *   that quarter as real relief, in one mesh `shell` (one draw call; iron is kept out of the shadow by the
 *   depth material of facade/material.js). With `split: true` the small pieces (reveals, sills, surrounds,
 *   brackets, railings) go to a second mesh `detail` instead.
 *
 * A building with a carved passage is drawn whole (the upper half extended to the ground, with an arch cut at
 * every mouth of `ao`), plus the side walls of the passage from its lower halves and the ceiling. The collision
 * data still describes the volumes of the data one by one, exactly as before.
 *
 * The vertex attributes and surface codes are documented in src/world/facade/writer.js. Tile-local metres:
 * x east, y up, z south; the tile's south-west corner is the origin.
 */
import { buildRoof, PARTY, STREET, ROOF_STRIDE } from './roofs.js';
import { addRoofscape, addDrainpipes, roofscapeTile } from './roofscape.js';
import { triangulate } from './poly.js';
import { buildItemGrid } from './grid.js';
import { srgbToLinearByte, styleIndex, ERAS } from '../palette.js';
import { footprint } from '../facade/footprint.js';
import { planTile } from '../facade/plan.js';
import { applyTypeOverrides } from '../facade/types.js';
import { FacadeWriter, SURF_WALL, SURF_ROOF, SURF_UNDERSIDE, SURF_GABLE } from '../facade/writer.js';
import { emitSegment, LEVEL_MID, LEVEL_FLAT, LEVEL_RELIEF } from '../facade/emit.js';
import { MAT_FIREWALL, MAT_BRICK } from '../facade/styles.js';

export { footprint, SURF_WALL, SURF_ROOF, SURF_UNDERSIDE, SURF_GABLE };
/** Extra bit in `aSurf.z`: the volume has no storeys (no windows). */
export const FLAG_NO_WINDOWS = 8;

const CURVED = new Set(['dome', 'onion', 'cone', 'round']);

/** Normals of a triangle soup averaged over coincident vertices, unless the faces meet at a sharp crease. */
function smoothNormals(soup, stride, creaseCos) {
  const n = soup.length / stride;
  const face = new Float32Array(n * 3);
  const sum = new Map();
  const key = (i) => `${Math.round(soup[i] * 500)},${Math.round(soup[i + 1] * 500)},${Math.round(soup[i + 2] * 500)}`;
  for (let t = 0; t < n; t += 3) {
    const a = t * stride;
    const b = a + stride;
    const c = b + stride;
    const ux = soup[b] - soup[a];
    const uy = soup[b + 1] - soup[a + 1];
    const uz = soup[b + 2] - soup[a + 2];
    const vx = soup[c] - soup[a];
    const vy = soup[c + 1] - soup[a + 1];
    const vz = soup[c + 2] - soup[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx; // length = 2 * area: area weighting for free
    for (let k = 0; k < 3; k++) {
      face[(t + k) * 3] = nx;
      face[(t + k) * 3 + 1] = ny;
      face[(t + k) * 3 + 2] = nz;
      const id = key((t + k) * stride);
      let s = sum.get(id);
      if (!s) {
        s = [0, 0, 0];
        sum.set(id, s);
      }
      s[0] += nx;
      s[1] += ny;
      s[2] += nz;
    }
  }
  const out = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const fx = face[v * 3];
    const fy = face[v * 3 + 1];
    const fz = face[v * 3 + 2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    const s = sum.get(key(v * stride));
    const sl = Math.hypot(s[0], s[1], s[2]) || 1;
    const cos = (fx * s[0] + fy * s[1] + fz * s[2]) / (fl * sl);
    if (cos >= creaseCos) {
      out[v * 3] = s[0] / sl;
      out[v * 3 + 1] = s[1] / sl;
      out[v * 3 + 2] = s[2] / sl;
    } else {
      out[v * 3] = fx / fl;
      out[v * 3 + 1] = fy / fl;
      out[v * 3 + 2] = fz / fl;
    }
  }
  return out;
}

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};
const lin3 = (c) => [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];

/**
 * @typedef {Object} BuildingsOptions
 * @property {'near'|'mid'} [lod] `mid`: one quad per wall, coarse curved roofs, no solids
 * @property {number} [relief] quarter of the tile (0..3) to build as relief instead of the tile mesh
 * @property {boolean} [split] with `relief`: put the small pieces in a second mesh `detail`
 * @property {Object} [style] `manifest.style` of the city (palettes)
 * @property {boolean} [solids] also return the collision data (default: only at near)
 * @property {number} [tileSize] metres (default 250): where the quarters meet
 * @property {boolean} [roofscape] false leaves the volumes plain: no chimneys, crests, pipes, and the roof keeps
 *   surface code 1 (geom/roofscape.js)
 */

/**
 * @typedef {Object} BuildingSolids
 * @property {Float32Array} segs wall segments, 6 numbers each: `x1, z1, x2, z2, y0, y1` (tile-local metres; the
 *   outside of the building is on the side of the normal `(-(z2 - z1), x2 - x1)`)
 * @property {import('./grid.js').ItemGrid|null} segGrid
 * @property {Float32Array} tris walkable roof triangles, 9 numbers each (x, y, z of three corners)
 * @property {import('./grid.js').ItemGrid|null} triGrid
 */

/**
 * The relief of a quarter is written in SUB x SUB parts (31 m at 250 m tiles), in the order of a Hilbert curve,
 * with an index range and bounds per part (`shell.parts`, `shell.partBounds`): a shadow cascade draws the one
 * range from the first to the last part it touches (layers/buildings.js), and neighbouring parts stay together.
 */
const SUB = 4;
/** Part (x east, y north, 0..3) -> place on the curve. */
const HILBERT4 = [0, 3, 4, 5, 1, 2, 7, 6, 14, 13, 8, 9, 15, 12, 11, 10];

/**
 * Surface codes of roof detail that a coarse shadow cascade (16 cm texels or more) does not resolve: ridge and hip
 * caps, hoods, hatches and dormer roofs (73), dormer fronts (75), edge rails, snow guards and aerials (76), ladders
 * and walkway boards (77). See `shadowSplit`.
 */
const SHADOW_SMALL = new Set([73, 75, 76, 77]);

/**
 * Move the triangles of `SHADOW_SMALL` codes in the index range `[0, n)` to its front, keeping the order otherwise.
 * The coarse shadow cascades draw the near mesh from the returned offset on (layers/buildings.js), so they skip the
 * small roof detail while the main pass and the fine cascade draw everything.
 * @param {Uint16Array|Uint32Array} index
 * @param {number} n indices of the range (a multiple of 3), starting at 0
 * @param {Uint8Array} surf `aSurf` (4 per vertex)
 * @returns {number} indices of small triangles now at the front
 */
export function shadowSplit(index, n, surf) {
  const small = [];
  const rest = [];
  for (let k = 0; k < n; k += 3) {
    const t = SHADOW_SMALL.has(surf[index[k] * 4]) ? small : rest;
    t.push(index[k], index[k + 1], index[k + 2]);
  }
  index.set(small, 0);
  index.set(rest, small.length);
  return small.length;
}

/** Join mesh buffers into one mesh; `ranges` receives `[indexStart, indexCount]` per buffer. */
function concat(bufs, layout, ranges) {
  let count = 0;
  let indexCount = 0;
  for (const b of bufs) {
    count += b.count;
    indexCount += b.indexCount;
  }
  if (!indexCount) return null;
  const attributes = {};
  for (const name in layout) {
    const [Type, size] = layout[name];
    const arr = new Type(count * size);
    let o = 0;
    for (const b of bufs) {
      arr.set(b.a[name].subarray(0, b.count * size), o);
      o += b.count * size;
    }
    attributes[name] = arr;
  }
  const index = count < 65536 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
  let io = 0;
  let vo = 0;
  for (const b of bufs) {
    for (let k = 0; k < b.indexCount; k++) index[io + k] = b.index[k] + vo;
    ranges.push(io, b.indexCount);
    io += b.indexCount;
    vo += b.count;
  }
  const p = attributes.position;
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = p[i + k];
      if (v < bounds[k]) bounds[k] = v;
      if (v > bounds[k + 3]) bounds[k + 3] = v;
    }
  }
  return { attributes, index, count, triangles: indexCount / 3, bounds };
}

function boundsOf(mb) {
  const p = mb.a.position;
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mb.count * 3; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = p[i + k];
      if (v < b[k]) b[k] = v;
      if (v > b[k + 3]) b[k + 3] = v;
    }
  }
  return b;
}

/**
 * Build the building mesh of a tile.
 * @param {Object} tile decoded Tile of the data format
 * @param {BuildingsOptions} [opts]
 * @returns {{mesh: import('./meshbuf.js').MeshData|null, solids: BuildingSolids|null, stats: Object,
 *   shell?: import('./meshbuf.js').MeshData|null, detail?: import('./meshbuf.js').MeshData|null}}
 *   At near the mesh also carries `cells` (index ranges `[start, count]` of: everything but walls, then the walls
 *   of quarters 0..3), `cellBounds` (6 numbers per quarter, Infinity when empty) and `shadowFrom` (the first
 *   index after the small roof detail at the front of the first range, see `shadowSplit`). With `relief` the result is
 *   `{ shell, detail, stats }` (`detail` is null unless `opts.split`).
 */
export function buildBuildings(tile, opts = {}) {
  const reliefCell = opts.relief !== undefined && opts.relief !== null ? opts.relief | 0 : -1;
  const near = opts.lod !== 'mid';
  const level = reliefCell >= 0 ? LEVEL_RELIEF : near ? LEVEL_FLAT : LEVEL_MID;
  const wantSolids = reliefCell >= 0 ? false : opts.solids !== undefined ? !!opts.solids : near;
  const half = (opts.tileSize || 250) / 2;
  const stats = { volumes: 0, skipped: 0, built: {} };
  const segs = [];
  const tris = [];

  applyTypeOverrides(tile); // kinds that decide their class (architecture.md 9.1), before roofs and walls read `ar`
  roofscapeTile(tile, opts); // roofs at near and mid, drainpipes with the relief (geom/roofscape.js)
  const plan = planTile(tile, opts.style);
  stats.plan = plan.stats;
  let total = 0;
  for (const b of tile.buildings || []) if (b && !b.hp) total++;
  for (const b of tile.parts || []) if (b) total++;

  const W = new FacadeWriter();
  const base = W.buffer(4096);
  const cells = level === LEVEL_FLAT ? [W.buffer(2048), W.buffer(2048), W.buffer(2048), W.buffer(2048)] : null;
  const shell = level === LEVEL_RELIEF ? W.buffer(8192) : null;
  const detail = level === LEVEL_RELIEF ? (opts.split ? W.buffer(8192) : shell) : null;
  const parts = level === LEVEL_RELIEF && !opts.split ? Array.from({ length: SUB * SUB }, () => W.buffer(1024)) : null;
  const E = { W, vp: null, level, lin: null, shell: base, detail: base };
  const cellOf = (seg) => ((seg.ax + seg.bx) / 2 >= half ? 1 : 0) + ((seg.ay + seg.by) / 2 >= half ? 2 : 0);
  const partOf = (seg) => {
    const x = (seg.ax + seg.bx) / 2;
    const y = (seg.ay + seg.by) / 2;
    const px = Math.min(SUB - 1, Math.max(0, Math.floor(((x >= half ? x - half : x) / half) * SUB)));
    const py = Math.min(SUB - 1, Math.max(0, Math.floor(((y >= half ? y - half : y) / half) * SUB)));
    return HILBERT4[py * SUB + px];
  };

  for (const vp of plan.volumes) {
    let ok = false;
    try {
      const c = vp.colors;
      const lin = {
        wall: lin3(c.wall), trim: lin3(c.trim), ground: lin3(c.ground), plinth: lin3(c.plinth), court: lin3(c.court),
        courtPlinth: lin3(c.courtPlinth), party: lin3(c.party), door: lin3(c.door), roof: lin3(c.roof),
      };
      const seedAttr = Math.floor(vp.seed * 1024) / 1024;
      const era = Math.max(0, ERAS.indexOf(vp.v.era || 'historic'));
      const surfW = styleIndex(vp.v.ar) | (era << 4);
      E.vp = vp;
      E.lin = lin;
      W.volume(seedAttr, surfW, lin.trim, c.cond);
      for (const seg of vp.segs) {
        if (level === LEVEL_RELIEF) {
          if (cellOf(seg) !== reliefCell) continue;
          E.shell = parts ? parts[partOf(seg)] : shell;
          E.detail = parts ? E.shell : detail;
        } else if (level === LEVEL_FLAT) E.shell = E.detail = cells[cellOf(seg)];
        else E.shell = E.detail = base;
        emitSegment(E, seg);
      }
      if (level !== LEVEL_RELIEF) addTop(base, vp, lin, seedAttr, surfW, near, wantSolids ? segs : null, wantSolids ? tris : null, stats);
      else if (!parts) addDrainpipes(shell, vp, { cell: (s) => cellOf(s) === reliefCell, seed: seedAttr, surfW, color: lin.wall, stats });
      else {
        // the pipes of each part with its walls (a pipe belongs to one wall run, whatever else is filtered out)
        const used = new Set();
        for (const seg of vp.segs) if (cellOf(seg) === reliefCell) used.add(partOf(seg));
        for (const k of used) addDrainpipes(parts[k], vp, { cell: (s) => cellOf(s) === reliefCell && partOf(s) === k, seed: seedAttr, surfW, color: lin.wall, stats });
      }
      ok = true;
    } catch (err) {
      // One broken footprint must not cost the whole tile.
      stats.error = String(err && err.message);
    }
    if (ok) stats.volumes++;
  }
  stats.skipped = Math.max(0, total - stats.volumes);

  if (level === LEVEL_RELIEF) {
    if (!parts) return { mesh: null, solids: null, shell: shell.finish(), detail: detail !== shell ? detail.finish() : null, stats };
    const ranges = [];
    const one = concat(parts, W.layout, ranges);
    if (one) {
      one.parts = new Uint32Array(ranges);
      const pb = new Float32Array(SUB * SUB * 6);
      for (let k = 0; k < parts.length; k++) pb.set(boundsOf(parts[k]), k * 6);
      one.partBounds = pb;
    }
    return { mesh: null, solids: null, shell: one, detail: null, stats };
  }
  let solids = null;
  if (wantSolids) {
    const s = new Float32Array(segs);
    const t = new Float32Array(tris);
    solids = {
      segs: s,
      segGrid: buildItemGrid(s, s.length / 6, 6, 0, 1, 2, 2, 8),
      tris: t,
      triGrid: buildItemGrid(t, t.length / 9, 9, 0, 2, 3, 3, 8),
    };
  }
  if (level === LEVEL_MID) return { mesh: base.finish(), solids, stats };
  const ranges = [];
  const mesh = concat([base, ...cells], W.layout, ranges);
  if (mesh) {
    mesh.cells = new Uint32Array(ranges);
    // the walls of the quarters follow the rest (roofs and roof detail): its small detail goes first
    mesh.shadowFrom = shadowSplit(mesh.index, ranges[1], mesh.attributes.aSurf);
    const cb = new Float32Array(24);
    for (let c = 0; c < 4; c++) cb.set(boundsOf(cells[c]), c * 6);
    mesh.cellBounds = cb;
  }
  return { mesh, solids, stats };
}

function rawVert(mb, x, y, z, nx, ny, nz, col, u, v, s0, s1, s2, s3, seed, trim) {
  const i = mb.vertex();
  const a = mb.a;
  a.position[i * 3] = x;
  a.position[i * 3 + 1] = y;
  a.position[i * 3 + 2] = z;
  a.normal[i * 3] = q8(nx);
  a.normal[i * 3 + 1] = q8(ny);
  a.normal[i * 3 + 2] = q8(nz);
  a.color[i * 3] = col[0];
  a.color[i * 3 + 1] = col[1];
  a.color[i * 3 + 2] = col[2];
  a.uv[i * 2] = u;
  a.uv[i * 2 + 1] = v;
  a.aSurf[i * 4] = s0;
  a.aSurf[i * 4 + 1] = s1;
  a.aSurf[i * 4 + 2] = s2;
  a.aSurf[i * 4 + 3] = s3;
  a.aSeed[i] = seed;
  a.aTrim[i * 4] = trim[0];
  a.aTrim[i * 4 + 1] = trim[1];
  a.aTrim[i * 4 + 2] = trim[2];
  return i;
}

/** Roof, walls above the eaves, underside, roofscape and collision data of one volume. */
function addTop(mb, vp, lin, seedAttr, surfW, near, segs, tris, stats) {
  const { v, rings, flags, base, top, H, shape, rh } = vp;
  const b = v;
  const lv = Math.max(1, Math.min(255, vp.lvData));
  const noWin = vp.blank ? FLAG_NO_WINDOWS : 0;
  const S = ROOF_STRIDE;
  // A lower half of a carved building: its walls are the passage, its top lies under the upper half.
  const hidden = vp.passageOnly;
  // What the data calls this volume (the upper half of a carved building starts at the passage ceiling).
  const dataBase = vp.vol.carved ? base + vp.ph : base;
  let edgeTotal = 0;
  for (const r of rings) edgeTotal += r.length >> 1;
  const edgeExtra = new Float32Array(edgeTotal);
  const from = mb.count;

  // Roof.
  const roof = buildRoof(rings, { shape, rh, flags, rd: b.rd, ro: b.ro, detail: near ? 1 : 0, b });
  stats.built[roof.built] = (stats.built[roof.built] || 0) + 1;
  const soup = roof.roof;
  const nv = soup.length / S;
  const smooth = CURVED.has(shape) && roof.built !== 'flat' && roof.built !== 'box' ? smoothNormals(soup, S, 0.5) : null;
  for (let t = 0; t < nv; t += 3) {
    let nx = 0;
    let ny = 1;
    let nz = 0;
    if (!smooth) {
      const o = t * S;
      const ux = soup[o + S] - soup[o];
      const uy = soup[o + S + 1] - soup[o + 1];
      const uz = soup[o + S + 2] - soup[o + 2];
      const vx = soup[o + 2 * S] - soup[o];
      const vy = soup[o + 2 * S + 1] - soup[o + 1];
      const vz = soup[o + 2 * S + 2] - soup[o + 2];
      // plan frame (x, y, h) -> world (x, h, -y)
      const px = uy * vz - uz * vy;
      const py = uz * vx - ux * vz;
      const pz = ux * vy - uy * vx;
      const l = Math.hypot(px, py, pz) || 1;
      nx = px / l;
      ny = pz / l;
      nz = -py / l;
    }
    if (!hidden) {
      let i0 = 0;
      for (let k = 0; k < 3; k++) {
        const o = (t + k) * S;
        if (smooth) {
          nx = smooth[(t + k) * 3];
          ny = smooth[(t + k) * 3 + 2];
          nz = -smooth[(t + k) * 3 + 1];
        }
        // z on roofs: 1 = flat roof (no seams)
        const i = rawVert(mb, soup[o], top + soup[o + 2], -soup[o + 1], nx, ny, nz, lin.roof, soup[o + 3], soup[o + 4], SURF_ROOF, lv, rh < 0.05 ? 1 : 0, surfW, seedAttr, lin.trim);
        if (k === 0) i0 = i;
      }
      mb.tri(i0, i0 + 1, i0 + 2);
    }
    if (tris && ny > 0.05) {
      for (let k = 0; k < 3; k++) {
        const o = (t + k) * S;
        tris.push(soup[o], top + soup[o + 2], -soup[o + 1]);
      }
    }
  }

  // Walls above the eaves: gable ends, firewalls, the tall side of a single pitch.
  const ws = roof.wall;
  const nw = ws.length / S;
  if (nw > 0) {
    const edgeFlag = new Uint8Array(edgeTotal);
    const edgeNx = new Float32Array(edgeTotal);
    const edgeNz = new Float32Array(edgeTotal);
    let ge = 0;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const n = ring.length >> 1;
      for (let k = 0; k < n; k++, ge++) {
        const k1 = (k + 1) % n;
        const ex = ring[2 * k1] - ring[2 * k];
        const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
        const l = Math.hypot(ex, ey) || 1;
        edgeFlag[ge] = flags[r][k] & 7;
        edgeNx[ge] = ey / l; // outward normal in the world frame: (dy, 0, dx)
        edgeNz[ge] = ex / l;
      }
    }
    for (let k = 0; k < nw; k += 3) {
      let i0 = 0;
      for (let q = 0; q < 3; q++) {
        const o = (k + q) * S;
        const e = Math.min(edgeTotal - 1, Math.max(0, ws[o + 3] | 0));
        const f = edgeFlag[e];
        if (ws[o + 2] > edgeExtra[e]) edgeExtra[e] = ws[o + 2];
        if (hidden) continue;
        const color = f & PARTY ? lin.party : f & STREET || vp.allFront ? lin.wall : lin.court;
        const mat = f & PARTY ? (vp.colors.partyBrick ? MAT_BRICK : MAT_FIREWALL) : f & STREET || vp.allFront ? vp.wallMat : vp.courtMat;
        const i = rawVert(mb, ws[o], top + ws[o + 2], -ws[o + 1], edgeNx[e], 0, edgeNz[e], color, ws[o + 4], H + ws[o + 2], SURF_GABLE, mat, f | noWin, surfW, seedAttr, lin.trim);
        if (q === 0) i0 = i;
      }
      if (!hidden) mb.tri(i0, i0 + 1, i0 + 2);
    }
  }

  // Underside of a volume that starts above the ground, and the ceiling of a carved passage.
  if ((base > 0 || vp.vol.carved) && !hidden) {
    const y = vp.vol.carved ? base + vp.ph : base;
    const { verts, tris: ti } = triangulate(rings);
    const count = verts.length >> 1;
    const dark = [lin.court[0] >> 1, lin.court[1] >> 1, lin.court[2] >> 1];
    let v0 = 0;
    for (let k = 0; k < count; k++) {
      const i = rawVert(mb, verts[2 * k], y, -verts[2 * k + 1], 0, -1, 0, dark, verts[2 * k], verts[2 * k + 1], SURF_UNDERSIDE, lv, 0, surfW, seedAttr, lin.trim);
      if (k === 0) v0 = i;
    }
    for (let k = 0; k < ti.length; k += 3) mb.tri(v0 + ti[k], v0 + ti[k + 2], v0 + ti[k + 1]);
  }

  // Collision: every wall of the data's volume, up to the top of whatever stands on its edge.
  if (segs) {
    let ge = 0;
    for (const ring of rings) {
      const n = ring.length >> 1;
      for (let k = 0; k < n; k++, ge++) {
        const k1 = (k + 1) % n;
        const y1 = top + edgeExtra[ge];
        if (y1 - dataBase < 0.05) continue;
        segs.push(ring[2 * k], -ring[2 * k + 1], ring[2 * k1], -ring[2 * k1 + 1], dataBase, y1);
      }
    }
  }
  // Chimneys, dormers, crests, rails, drainpipes and the covering of the roof (geom/roofscape.js).
  if (!hidden) {
    addRoofscape(mb, b, rings, flags, roof, {
      lod: near ? 'near' : 'mid', top, base, segs, tris, stats, from, vp,
      colors: { street: lin.wall, court: lin.court, party: lin.party },
    });
  }
}
