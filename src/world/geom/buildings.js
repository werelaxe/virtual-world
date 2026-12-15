/**
 * Mesh builder for the buildings of one tile (DOM-free: runs in a worker, and in node for the unit tests).
 *
 * Draws every Building without `hp` and every Part: walls from the ground (or `mh`) to the eaves, a bottom
 * face under volumes that start above the ground, and the roof from roofs.js.
 *
 * Vertex attributes (tile-local metres: x east, y up, z south; the tile's south-west corner is the origin):
 * - `position` Float32 x3;
 * - `normal` Int8 x3, normalised; smooth along curved facades and curved roofs, flat elsewhere;
 * - `color` Uint8 x3, normalised, linear: wall or roof base colour;
 * - `uv` Float32 x2. Walls: `x` = bay coordinate (integer values are the boundaries between window bays, -1
 *   on walls without windows), `y` = floor coordinate (0 = top of the plinth, integer values are the floor
 *   boundaries, `levels` = bottom of the cornice band). Roofs: metres along the eaves, metres up the slope;
 * - `aSurf` Uint8 x4 (not normalised): `x` surface type (0 wall, 1 roof, 2 underside, 3 wall above the
 *   eaves: gable or firewall), `y` levels, `z` wall flags (1 PARTY, 2 STREET, 4 PASSAGE, 8 no windows),
 *   `w` style class index 1..14 (0 unknown) + era index (0 historic, 1 soviet, 2 modern) * 16;
 * - `aSeed` Float32: per-building random number in [0, 1), the same on every part of one building. It is a
 *   multiple of 1/1024: hash `floor(aSeed * 1024.0 + 0.5)` in a fragment shader, never the interpolated value
 *   itself (it differs in the last bits from pixel to pixel, and a hash turns that into speckles);
 * - `aWall` Float32 x4 (near LOD only): distance along the facade run in metres, length of the run, height
 *   above the wall base in metres, wall height in metres. A facade run is a stretch of wall without a corner
 *   sharper than 30 degrees and with the same wall flags. On roofs: metres along the eaves, 0, height above
 *   the eaves, roof height.
 */
import { MeshBuf } from './meshbuf.js';
import { buildRoof, PARTY, STREET, PASSAGE, ROOF_STRIDE } from './roofs.js';
import { addRoofscape, roofscapeTile } from './roofscape.js';
import { cleanRing, signedArea, triangulate } from './poly.js';
import { buildItemGrid } from './grid.js';
import { buildingColors, srgbToLinearByte, styleIndex, ERAS } from '../palette.js';
import { hashFloat } from '../../core/rng.js';

/** Surface types in `aSurf.x`. */
export const SURF_WALL = 0;
export const SURF_ROOF = 1;
export const SURF_UNDERSIDE = 2;
export const SURF_GABLE = 3;
/** Extra bit in `aSurf.z`: the volume has no storeys (no windows). */
export const FLAG_NO_WINDOWS = 8;

const RUN_COS = Math.cos((30 * Math.PI) / 180);
const CURVED = new Set(['dome', 'onion', 'cone', 'round']);
const WINDOWLESS_KINDS = new Set([
  'garage', 'garages', 'shed', 'roof', 'carport', 'transformer_tower', 'service', 'container', 'ruins', 'bunker',
  'storage_tank', 'silo', 'chimney', 'gasometer', 'cooling_tower', 'hut', 'toilets', 'kiosk', 'greenhouse',
]);

const NEAR_LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  uv: [Float32Array, 2],
  aSurf: [Uint8Array, 4],
  aSeed: [Float32Array, 1],
  aWall: [Float32Array, 4],
};
const MID_LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  uv: [Float32Array, 2],
  aSurf: [Uint8Array, 4],
  aSeed: [Float32Array, 1],
};

function reverseRing(ring, flags) {
  const n = ring.length >> 1;
  const out = new Array(ring.length);
  for (let k = 0; k < n; k++) {
    out[2 * k] = ring[2 * (n - 1 - k)];
    out[2 * k + 1] = ring[2 * (n - 1 - k) + 1];
  }
  let f = null;
  if (flags) {
    f = new Array(n);
    for (let k = 0; k < n; k++) f[k] = flags[(2 * n - 2 - k) % n];
  }
  return { ring: out, perEdge: f };
}

/**
 * Footprint of a volume in metres, cleaned: outer ring counter-clockwise, holes clockwise, flags in step.
 * @returns {{rings: number[][], flags: number[][]}|null}
 */
export function footprint(b) {
  const p = b.p;
  if (!Array.isArray(p) || p.length === 0) return null;
  const rings = [];
  const flags = [];
  for (let r = 0; r < p.length; r++) {
    const src = p[r];
    if (!src || src.length < 6) {
      if (r === 0) return null;
      continue;
    }
    const m = new Array(src.length);
    for (let k = 0; k < src.length; k++) m[k] = src[k] / 100;
    const n = src.length >> 1;
    let wf = b.wf && Array.isArray(b.wf[r]) && b.wf[r].length === n ? b.wf[r] : null;
    if (!wf) wf = new Array(n).fill(0);
    let c = cleanRing(m, wf, 0.004);
    if (!c) {
      if (r === 0) return null;
      continue;
    }
    const a = signedArea(c.ring);
    if (Math.abs(a) < 0.01) {
      if (r === 0) return null;
      continue;
    }
    if (a > 0 !== (r === 0)) c = reverseRing(c.ring, c.perEdge);
    rings.push(c.ring);
    flags.push(c.perEdge);
  }
  return rings.length ? { rings, flags } : null;
}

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

/**
 * @typedef {Object} BuildingsOptions
 * @property {'near'|'mid'} [lod] `mid` drops `aWall`, tessellates curved roofs coarsely and returns no solids
 * @property {Object} [style] `manifest.style` of the city (palettes)
 * @property {boolean} [solids] also return the collision data (default: only at near)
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
 * Build the building mesh of a tile.
 * @param {Object} tile decoded Tile of the data format
 * @param {BuildingsOptions} [opts]
 * @returns {{mesh: import('./meshbuf.js').MeshData|null, solids: BuildingSolids|null, stats: Object}}
 */
export function buildBuildings(tile, opts = {}) {
  const near = opts.lod !== 'mid';
  const wantSolids = opts.solids !== undefined ? !!opts.solids : near;
  const mb = new MeshBuf(near ? NEAR_LAYOUT : MID_LAYOUT, 4096);
  const segs = [];
  const tris = [];
  const stats = { volumes: 0, skipped: 0, built: {} };

  const volumes = [];
  for (const b of tile.buildings || []) if (b && !b.hp) volumes.push(b);
  for (const b of tile.parts || []) if (b) volumes.push(b);

  roofscapeTile(tile, opts);
  for (const b of volumes) {
    let ok = false;
    try {
      ok = addVolume(mb, b, opts.style, near, wantSolids ? segs : null, wantSolids ? tris : null, stats);
    } catch (err) {
      // One broken footprint must not cost the whole tile.
      stats.error = String(err && err.message);
    }
    if (ok) stats.volumes++;
    else stats.skipped++;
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
  return { mesh: mb.finish(), solids, stats };
}

function addVolume(mb, b, style, near, segs, tris, stats) {
  const fp = footprint(b);
  if (!fp) return false;
  const { rings, flags } = fp;
  const h = Number(b.h);
  if (!(h > 0)) return false;
  const base = b.mh > 0 ? Number(b.mh) : 0;
  if (h - base < 0.02) return false;
  const shape = b.rs || 'flat';
  let rh = shape === 'flat' ? 0 : Math.max(0, Number(b.rh) || 0);
  if (rh > h - base) rh = h - base;
  const top = h - rh; // eaves
  const H = top - base;

  const colors = buildingColors(b, style);
  const lin = (c) => [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
  const cWall = lin(colors.wall);
  const cCourt = lin(colors.court);
  const cParty = lin(colors.party);
  const cRoof = lin(colors.roof);
  const seed = hashFloat('bld', b.b !== undefined ? b.b : b.id);
  // The attribute holds the seed in steps of 1/1024, so that a shader can round the interpolated value back
  // to an exact integer (floor(aSeed * 1024.0 + 0.5)) before hashing it.
  const seedAttr = Math.floor(seed * 1024) / 1024;
  const era = Math.max(0, ERAS.indexOf(b.era || 'historic'));
  const surfW = styleIndex(b.ar) | (era << 4);
  const lv = Math.max(1, Math.min(255, Math.round(b.lv) || 1));
  const noWin = !!b.nw || WINDOWLESS_KINDS.has(b.k);

  // Vertical layout of the facade: plinth, `lv` equal floors, cornice band.
  let plinth = base > 0 || noWin ? 0 : era === 0 ? 0.9 : era === 1 ? 0.6 : 0.3;
  plinth = Math.min(plinth, H * 0.15);
  const cornice = Math.min(era === 0 ? 0.7 : 0.3, H * 0.08);
  const fh = Math.max(0.5, (H - plinth - cornice) / lv);
  const bayBase = era === 0 ? 2.3 + 0.9 * seed : era === 1 ? 2.9 + 0.5 * seed : 3.0 + 0.8 * seed;
  const bay = Math.min(8, Math.max(bayBase, fh * 0.8));
  const vBottom = -plinth / fh;
  const vTop = (H - plinth) / fh;

  // Per edge (global index over all rings): run offset, run length, bays per metre, colour, flags.
  let edgeTotal = 0;
  for (const r of rings) edgeTotal += r.length >> 1;
  const edgeU0 = new Float32Array(edgeTotal);
  const edgeRun = new Float32Array(edgeTotal);
  const edgeFlags = new Uint8Array(edgeTotal);
  const edgeNx = new Float32Array(edgeTotal);
  const edgeNz = new Float32Array(edgeTotal);
  const edgeExtra = new Float32Array(edgeTotal);

  let edgeBase = 0;
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const fl = flags[r];
    const n = ring.length >> 1;
    const dx = new Float64Array(n);
    const dy = new Float64Array(n);
    const len = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ex = ring[2 * k1] - ring[2 * k];
      const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
      const l = Math.hypot(ex, ey) || 1e-9;
      dx[k] = ex / l;
      dy[k] = ey / l;
      len[k] = l;
      edgeFlags[edgeBase + k] = fl[k] & 7;
      edgeNx[edgeBase + k] = dy[k]; // outward normal in the world frame: (dy, 0, dx)
      edgeNz[edgeBase + k] = dx[k];
    }
    // Corners split the ring into facade runs.
    const corner = new Uint8Array(n);
    let first = -1;
    for (let k = 0; k < n; k++) {
      const p = (k + n - 1) % n;
      if (dx[p] * dx[k] + dy[p] * dy[k] < RUN_COS || (fl[p] & 7) !== (fl[k] & 7)) {
        corner[k] = 1;
        if (first < 0) first = k;
      }
    }
    const closed = first < 0;
    let k = closed ? 0 : first;
    let done = 0;
    while (done < n) {
      const start = k;
      let count = 0;
      let runLen = 0;
      do {
        runLen += len[k];
        count++;
        k = (k + 1) % n;
      } while (!corner[k] && count < n);
      const f = fl[start] & 7;
      const windows = !noWin && !(f & (PARTY | PASSAGE)) && runLen >= 1.8 && H >= 2.2;
      const nb = windows ? Math.max(1, Math.round(runLen / bay)) : 0;
      const color = f & PARTY ? cParty : f & STREET ? cWall : cCourt;
      let u = 0;
      for (let c = 0; c < count; c++) {
        const e = (start + c) % n;
        const e1 = (e + 1) % n;
        const ge = edgeBase + e;
        edgeU0[ge] = u;
        edgeRun[ge] = runLen;
        if (H >= 0.02) {
          // Normals: averaged with the neighbour inside a run, the edge's own at the ends of the run.
          let nax = dy[e];
          let naz = dx[e];
          let nbx = dy[e];
          let nbz = dx[e];
          if (c > 0 || closed) {
            const p = (e + n - 1) % n;
            nax += dy[p];
            naz += dx[p];
          }
          if (c < count - 1 || closed) {
            nbx += dy[e1];
            nbz += dx[e1];
          }
          const la = Math.hypot(nax, naz) || 1;
          const lb = Math.hypot(nbx, nbz) || 1;
          const v0 = mb.vertices(4);
          const a = mb.a;
          const ax = ring[2 * e];
          const az = -ring[2 * e + 1];
          const bx = ring[2 * e1];
          const bz = -ring[2 * e1 + 1];
          const ua = u;
          const ub = u + len[e];
          for (let q = 0; q < 4; q++) {
            const v = v0 + q;
            const atA = q === 0 || q === 3;
            const up = q >= 2;
            a.position[v * 3] = atA ? ax : bx;
            a.position[v * 3 + 1] = up ? top : base;
            a.position[v * 3 + 2] = atA ? az : bz;
            a.normal[v * 3] = q8(atA ? nax / la : nbx / lb);
            a.normal[v * 3 + 1] = 0;
            a.normal[v * 3 + 2] = q8(atA ? naz / la : nbz / lb);
            a.color[v * 3] = color[0];
            a.color[v * 3 + 1] = color[1];
            a.color[v * 3 + 2] = color[2];
            const uu = atA ? ua : ub;
            a.uv[v * 2] = nb > 0 ? (uu * nb) / runLen : -1;
            a.uv[v * 2 + 1] = nb > 0 ? (up ? vTop : vBottom) : -1;
            a.aSurf[v * 4] = SURF_WALL;
            a.aSurf[v * 4 + 1] = lv;
            a.aSurf[v * 4 + 2] = f | (noWin ? FLAG_NO_WINDOWS : 0);
            a.aSurf[v * 4 + 3] = surfW;
            a.aSeed[v] = seedAttr;
            if (near) {
              a.aWall[v * 4] = uu;
              a.aWall[v * 4 + 1] = runLen;
              a.aWall[v * 4 + 2] = up ? H : 0;
              a.aWall[v * 4 + 3] = H;
            }
          }
          mb.quad(v0, v0 + 1, v0 + 2, v0 + 3);
        }
        u += len[e];
      }
      done += count;
      if (closed) break;
    }
    edgeBase += n;
  }

  // Roof.
  const roof = buildRoof(rings, { shape, rh, flags, rd: b.rd, ro: b.ro, detail: near ? 1 : 0, b });
  stats.built[roof.built] = (stats.built[roof.built] || 0) + 1;
  const S = ROOF_STRIDE;
  const soup = roof.roof;
  const nv = soup.length / S;
  const smooth = CURVED.has(shape) && roof.built !== 'flat' && roof.built !== 'box' ? smoothNormals(soup, S, 0.5) : null;
  {
    const v0 = mb.vertices(nv);
    const a = mb.a;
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
      for (let k = 0; k < 3; k++) {
        const o = (t + k) * S;
        const v = v0 + t + k;
        if (smooth) {
          nx = smooth[(t + k) * 3];
          ny = smooth[(t + k) * 3 + 2];
          nz = -smooth[(t + k) * 3 + 1];
        }
        a.position[v * 3] = soup[o];
        a.position[v * 3 + 1] = top + soup[o + 2];
        a.position[v * 3 + 2] = -soup[o + 1];
        a.normal[v * 3] = q8(nx);
        a.normal[v * 3 + 1] = q8(ny);
        a.normal[v * 3 + 2] = q8(nz);
        a.color[v * 3] = cRoof[0];
        a.color[v * 3 + 1] = cRoof[1];
        a.color[v * 3 + 2] = cRoof[2];
        a.uv[v * 2] = soup[o + 3];
        a.uv[v * 2 + 1] = soup[o + 4];
        a.aSurf[v * 4] = SURF_ROOF;
        a.aSurf[v * 4 + 1] = lv;
        a.aSurf[v * 4 + 2] = rh < 0.05 ? 1 : 0; // z on roofs: 1 = flat roof (no seams)
        a.aSurf[v * 4 + 3] = surfW;
        a.aSeed[v] = seedAttr;
        if (near) {
          a.aWall[v * 4] = soup[o + 3];
          a.aWall[v * 4 + 1] = 0;
          a.aWall[v * 4 + 2] = soup[o + 2];
          a.aWall[v * 4 + 3] = rh;
        }
      }
      mb.tri(v0 + t, v0 + t + 1, v0 + t + 2);
      if (tris && ny > 0.05) {
        for (let k = 0; k < 3; k++) {
          const o = (t + k) * S;
          tris.push(soup[o], top + soup[o + 2], -soup[o + 1]);
        }
      }
    }
  }

  // Walls above the eaves: gable ends, firewalls, the tall side of a single pitch.
  const ws = roof.wall;
  const nw = ws.length / S;
  if (nw > 0) {
    const v0 = mb.vertices(nw);
    const a = mb.a;
    for (let k = 0; k < nw; k++) {
      const o = k * S;
      const v = v0 + k;
      const ge = Math.min(edgeTotal - 1, Math.max(0, ws[o + 3] | 0));
      const f = edgeFlags[ge];
      const color = f & PARTY ? cParty : f & STREET ? cWall : cCourt;
      if (ws[o + 2] > edgeExtra[ge]) edgeExtra[ge] = ws[o + 2];
      a.position[v * 3] = ws[o];
      a.position[v * 3 + 1] = top + ws[o + 2];
      a.position[v * 3 + 2] = -ws[o + 1];
      a.normal[v * 3] = q8(edgeNx[ge]);
      a.normal[v * 3 + 1] = 0;
      a.normal[v * 3 + 2] = q8(edgeNz[ge]);
      a.color[v * 3] = color[0];
      a.color[v * 3 + 1] = color[1];
      a.color[v * 3 + 2] = color[2];
      a.uv[v * 2] = -1;
      a.uv[v * 2 + 1] = -1;
      a.aSurf[v * 4] = SURF_GABLE;
      a.aSurf[v * 4 + 1] = lv;
      a.aSurf[v * 4 + 2] = f | (noWin ? FLAG_NO_WINDOWS : 0);
      a.aSurf[v * 4 + 3] = surfW;
      a.aSeed[v] = seedAttr;
      if (near) {
        a.aWall[v * 4] = edgeU0[ge] + ws[o + 4];
        a.aWall[v * 4 + 1] = edgeRun[ge];
        a.aWall[v * 4 + 2] = H + ws[o + 2];
        a.aWall[v * 4 + 3] = H;
      }
      if (k % 3 === 2) mb.tri(v - 2, v - 1, v);
    }
  }

  // Underside of a volume that starts above the ground.
  if (base > 0) {
    const { verts, tris: ti } = triangulate(rings);
    const count = verts.length >> 1;
    const v0 = mb.vertices(count);
    const a = mb.a;
    for (let k = 0; k < count; k++) {
      const v = v0 + k;
      a.position[v * 3] = verts[2 * k];
      a.position[v * 3 + 1] = base;
      a.position[v * 3 + 2] = -verts[2 * k + 1];
      a.normal[v * 3] = 0;
      a.normal[v * 3 + 1] = -127;
      a.normal[v * 3 + 2] = 0;
      a.color[v * 3] = cCourt[0] >> 1;
      a.color[v * 3 + 1] = cCourt[1] >> 1;
      a.color[v * 3 + 2] = cCourt[2] >> 1;
      a.uv[v * 2] = -1;
      a.uv[v * 2 + 1] = -1;
      a.aSurf[v * 4] = SURF_UNDERSIDE;
      a.aSurf[v * 4 + 1] = lv;
      a.aSurf[v * 4 + 2] = 0;
      a.aSurf[v * 4 + 3] = surfW;
      a.aSeed[v] = seedAttr;
      if (near) {
        a.aWall[v * 4] = 0;
        a.aWall[v * 4 + 1] = 0;
        a.aWall[v * 4 + 2] = 0;
        a.aWall[v * 4 + 3] = H;
      }
    }
    for (let k = 0; k < ti.length; k += 3) mb.tri(v0 + ti[k], v0 + ti[k + 2], v0 + ti[k + 1]);
  }

  // Collision: every wall, up to the top of whatever stands on its edge.
  if (segs) {
    let ge = 0;
    for (const ring of rings) {
      const n = ring.length >> 1;
      for (let k = 0; k < n; k++, ge++) {
        const k1 = (k + 1) % n;
        const y1 = top + edgeExtra[ge];
        if (y1 - base < 0.05) continue;
        segs.push(ring[2 * k], -ring[2 * k + 1], ring[2 * k1], -ring[2 * k1 + 1], base, y1);
      }
    }
  }
  // Chimneys, dormers, crests, rails, drainpipes and the covering of the roof (geom/roofscape.js).
  addRoofscape(mb, b, rings, flags, roof, { lod: near ? 'near' : 'mid', top, base, segs, tris, stats });
  return true;
}
