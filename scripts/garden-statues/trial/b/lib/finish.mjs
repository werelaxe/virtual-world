/**
 * The end of the line for any sculpt: the surface of the volume, its ambient shading in the tone of the garden's
 * marble, the baked levels, and pictures for the sculpting rounds.
 */
import { mkdirSync } from 'node:fs';
import { voxeliseSoup } from './volume.mjs';
import { surfaceNets, settle, coarseDistance, ambient, smoothScalar, simplify, largestComponent } from './surface.mjs';
import { writeMaster, writeLevel, boundsOf } from './meshio.mjs';
import { render, blit } from './raster.mjs';
import { writePng } from './png.mjs';
import { mix } from './forms.mjs';

/** The marble of the garden's copies and how dark the shade goes: matched to the Ceres of position 43. */
const TONE = [255, 247, 233];
/** Shade by openness: the curve maps this statue's spread of openness onto Ceres's spread of shade. */
const SHADE_Q = [[0.01, 0.24], [0.1, 0.335], [0.5, 0.645], [0.9, 0.91], [0.99, 0.96]];

/** The surface of the volume as one connected mesh with normals. */
export function skin(vol, log = () => {}) {
  const mesh = largestComponent(settle(vol, surfaceNets(vol), 2));
  for (let i = 0; i < mesh.pos.length; i++) if (!Number.isFinite(mesh.pos[i])) throw new Error('the surface has a vertex that is not a number');
  log(`surface: ${mesh.pos.length / 3} vertices, ${mesh.idx.length / 3} triangles (${mesh.dropped} vertices of closed pockets or loose crumbs dropped); bounds ${boundsOf(mesh.pos).map((v) => v.toFixed(3)).join(' ')}`);
  mesh.col = new Uint8Array(mesh.pos.length).fill(228);
  return mesh;
}

/** Openness per vertex (0 buried .. 1 open): rays through the volume. */
export function openness(vol, m, rays = 28, rounds = 1) {
  const far = coarseDistance(vol, Math.max(2, Math.round(0.0045 / vol.h)));
  const open = ambient(vol, far, m, { rays, reach: 0.3 });
  // the underside lies on the edge of the volume, where the rays see nothing: it must not darken the foot of the slab
  for (let i = 0; i < open.length; i++) if (m.pos[i * 3 + 1] < 0.006) open[i] = 1;
  return smoothScalar(m, open, rounds, 0.6);
}

/**
 * A quick stand-in for `openness`, for the rounds of looking: how full the neighbourhood in front of the surface is,
 * from two blurred copies of the block (12 mm and 40 mm wide). Seconds instead of minutes.
 */
export function quickOpenness(vol, m) {
  const f = Math.max(1, Math.round(0.004 / vol.h)), h = vol.h * f;
  const nx = Math.ceil(vol.nx / f) + 1, ny = Math.ceil(vol.ny / f) + 1, nz = Math.ceil(vol.nz / f) + 1;
  const occ = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = Math.min(vol.nx - 1, i * f), b = Math.min(vol.ny - 1, j * f), c = Math.min(vol.nz - 1, k * f);
    occ[i + nx * (j + ny * k)] = Math.max(0, Math.min(1, 0.5 - vol.d[a + vol.nx * (b + vol.ny * c)] / h));
  }
  const blur = (src, sigma) => {
    const out = Float32Array.from(src), r = Math.max(1, Math.round((sigma / h) * 1.0)), tmp = new Float32Array(Math.max(nx, ny, nz));
    for (let round = 0; round < 3; round++) for (const [n, st, m1, s1, m2, s2] of [[nx, 1, ny, nx, nz, nx * ny], [ny, nx, nx, 1, nz, nx * ny], [nz, nx * ny, nx, 1, ny, nx]]) {
      for (let q = 0; q < m2; q++) for (let p = 0; p < m1; p++) {
        const o = p * s1 + q * s2;
        let sum = 0;
        for (let i = -r; i < n; i++) {
          if (i + r < n) sum += out[o + (i + r) * st];
          if (i - r - 1 >= 0) sum -= tmp[i - r - 1];
          if (i >= 0) { tmp[i] = out[o + i * st]; out[o + i * st] = sum / (2 * r + 1); }
        }
      }
    }
    return out;
  };
  const near = blur(occ, 0.008), wide = blur(near, 0.028);
  const at = (d, x, y, z) => {
    const u = (x - vol.x0) / h, v = (y - vol.y0) / h, w = (z - vol.z0) / h;
    const i = Math.max(0, Math.min(nx - 2, Math.floor(u))), j = Math.max(0, Math.min(ny - 2, Math.floor(v))), k = Math.max(0, Math.min(nz - 2, Math.floor(w)));
    const a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), c = Math.max(0, Math.min(1, w - k)), p = i + nx * (j + ny * k), Y = nx, Z = nx * ny;
    const l = (q) => (d[q] * (1 - a) + d[q + 1] * a) * (1 - b) + (d[q + Y] * (1 - a) + d[q + Y + 1] * a) * b;
    return l(p) * (1 - c) + l(p + Z) * c;
  };
  const ao = new Float32Array(m.pos.length / 3);
  for (let i = 0; i < ao.length; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], a = m.nrm[i * 3], b = m.nrm[i * 3 + 1], c = m.nrm[i * 3 + 2];
    const n = at(near, x + a * 0.006, y + b * 0.006, z + c * 0.006), w = at(wide, x + a * 0.024, y + b * 0.024, z + c * 0.024);
    ao[i] = Math.max(0, 1 - 0.75 * n - 1.05 * w);
  }
  return ao;
}

/** The curve from openness to shade: through the quantiles of `ao`. */
export function shadeCurve(ao) {
  const s = Float32Array.from(ao).sort();
  const pts = SHADE_Q.map(([q, v]) => [s[Math.min(s.length - 1, Math.floor(q * s.length))], v]);
  return (a) => {
    if (a <= pts[0][0]) return pts[0][1] * (0.8 + 0.2 * (a / (pts[0][0] || 1)));
    for (let i = 1; i < pts.length; i++) if (a <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], (a - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1));
    return Math.min(1, pts[pts.length - 1][1] + (a - pts[pts.length - 1][0]) * 0.5);
  };
}

export function paint(m, ao, curve) {
  m.col = new Uint8Array(m.pos.length);
  for (let i = 0; i < ao.length; i++) {
    const s = curve(ao[i]);
    for (let k = 0; k < 3; k++) m.col[i * 3 + k] = Math.round(TONE[k] * s);
  }
  return m;
}

/**
 * The statue with its narrow gaps closed, for the far level: grown by `r` and shrunk by `r`. A sheet two fingers thick
 * or a slit between folds would tear when only 1 900 triangles are left.
 */
export async function closed(work, r) {
  const h = 0.003, band = r + 0.005;
  let m = await simplify(work, 70000, { normalWeight: 0.004 });
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], m.pos[i] - band - r - h);
    hi[i % 3] = Math.max(hi[i % 3], m.pos[i] + band + r + h);
  }
  for (const s of [-r, r]) {
    const V = voxeliseSoup(m.pos, m.idx, m.nrm, lo, hi, h, band);
    for (let i = 0; i < V.d.length; i++) V.d[i] += s;
    m = skin(V);
    if (s < 0) m = await simplify(m, 90000, { normalWeight: 0.004 });
  }
  for (let i = 1; i < m.pos.length; i += 3) if (m.pos[i] < 0) m.pos[i] = 0;
  return m;
}

/**
 * Bake the levels. The master is first brought down to a working mesh of 1.8 million triangles; the shade is found
 * once on it, and every level is simplified from it with the normals and the shade as attributes (so that a flat
 * face keeps vertices where a shadow falls on it) and takes its colours from it, averaged over the size of the
 * triangles it will have.
 * @param {{dir: string, focus: Array, levels?: Array, log?: Function}} o `focus` = `[[x, y, z], radius, gain]`:
 *   regions the simplifier sees enlarged in the near levels (the portrait, the hands); `front` = the inscribed face of
 *   the slab, `{ lo, hi, z, strokes }`: the letters are too fine for the lower levels, there they are laid on it flat
 */
/**
 * The front of the slab without its inscription, for the lower levels: `{ lo, hi, z }`, what lies in the box is moved
 * to the plane `z`. Returns the mesh and, per vertex, 1 where it was moved.
 */
function plainFront(m, f) {
  const pos = new Float32Array(m.pos), nrm = new Float32Array(m.nrm), flat = new Uint8Array(pos.length / 3);
  for (let i = 0; i < flat.length; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    if (p.some((v, k) => v < f.lo[k] || v > f.hi[k])) continue;
    flat[i] = 1;
    pos[i * 3 + 2] = f.z;
    nrm.set([0, 0, 1], i * 3);
  }
  return { mesh: { ...m, pos, nrm }, flat };
}

/** Letters as flat strokes on the plain front: `strokes` = `[x0, y0, x1, y1, half width]`, 1.5 mm before the plane. */
function layStrokes(m, strokes, z, shade) {
  const n0 = m.pos.length / 3, t0 = m.idx.length, n = strokes.length;
  const g = (T, a, len) => { const q = new T(a.length + len); q.set(a); return q; };
  m.pos = g(Float32Array, m.pos, n * 12);
  m.nrm = g(Float32Array, m.nrm, n * 12);
  m.col = g(Uint8Array, m.col, n * 12);
  m.idx = g(Uint32Array, m.idx, n * 6);
  strokes.forEach(([x0, y0, x1, y1, r], i) => {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, e = r * 0.6, ux = ((x1 - x0) / l) * e, uy = ((y1 - y0) / l) * e, vx = (-(y1 - y0) / l) * r, vy = ((x1 - x0) / l) * r;
    [[x0 - ux - vx, y0 - uy - vy], [x1 + ux - vx, y1 + uy - vy], [x1 + ux + vx, y1 + uy + vy], [x0 - ux + vx, y0 - uy + vy]].forEach(([x, y], q) => {
      const v = (n0 + i * 4 + q) * 3;
      m.pos.set([x, y, z + 0.0015], v);
      m.nrm.set([0, 0, 1], v);
      for (let k = 0; k < 3; k++) m.col[v + k] = Math.round(TONE[k] * shade);
    });
    const b = n0 + i * 4;
    m.idx.set([b, b + 1, b + 2, b, b + 2, b + 3], t0 + i * 6);
  });
  return m;
}

export async function bake(vol, master, o) {
  const log = o.log || (() => {});
  mkdirSync(o.dir, { recursive: true });
  const warp = (pos, focus) => {
    const w = new Float32Array(pos);
    for (let i = 0; i < w.length; i += 3) for (const [c, sg, gain] of focus) {
      const dx = pos[i] - c[0], dy = pos[i + 1] - c[1], dz = pos[i + 2] - c[2];
      const g = gain * Math.exp(-(dx * dx + dy * dy + dz * dz) / (sg * sg));
      w[i] += dx * g;
      w[i + 1] += dy * g;
      w[i + 2] += dz * g;
    }
    return w;
  };
  const take = (from, r) => {
    const m = { pos: new Float32Array(r.src.length * 3), nrm: r.nrm, idx: r.idx, src: r.src };
    for (let i = 0; i < r.src.length; i++) for (let k = 0; k < 3; k++) m.pos[i * 3 + k] = from.pos[r.src[i] * 3 + k];
    return m;
  };
  const work = take(master, await simplify({ pos: warp(master.pos, o.focus), nrm: master.nrm, idx: master.idx }, Math.min(1800000, master.idx.length / 3), { normalWeight: 0.003 }));
  log(`working mesh: ${work.idx.length / 3} triangles`);
  const ao = openness(vol, work, 40, 2);
  const curve = shadeCurve(ao);
  log('ambient shading');
  let first = work; // the level made first; the far one starts from it, after its thin sheets and holes are closed
  for (const [name, target, nw, aw, rounds, foc] of o.levels || [['near', 290000, 0.0035, 0.01, 1, 1], ['near-80k', 80000, 0.003, 0.006, 1, 1], ['mid', 17000, 0.004, 0.01, 5, 0.9], ['far', 1900, 0.004, 0, 9, 0]]) {
    let from = name === 'far' ? await closed(first, o.close || 0.014) : work;
    let open = from === work ? ao : openness(vol, from, 40, 2);
    const low = o.front && (name === 'mid' || name === 'far');
    if (low) {
      const { mesh, flat } = plainFront(from, o.front);
      from = mesh;
      // the letters leave no shade behind: the stone between them, at the upper quartile
      const s = Float32Array.from(open.filter((_, i) => flat[i])).sort(), a = s[Math.floor(s.length * 0.75)] || 0;
      open = open.map((v, i) => (flat[i] ? a : v));
    }
    const shade = rounds ? smoothScalar(from, Float32Array.from(open), rounds, 0.7) : open;
    const tone = Float32Array.from(shade, (a) => curve(a));
    const r = await simplify({ pos: warp(from.pos, o.focus.map(([c, s, g]) => [c, s, g * foc])), nrm: from.nrm, idx: from.idx, extra: tone }, target, { normalWeight: nw, extraWeight: aw });
    const m = take(from, r);
    paint(m, Float32Array.from(r.src, (i) => shade[i]), curve);
    if (low && name === 'mid') layStrokes(m, o.front.strokes, o.front.z, 0.5);
    if (first === work) first = m;
    const bytes = writeLevel(`${o.dir}/${name}.bin`, m);
    log(`level ${name}: ${m.pos.length / 3} vertices, ${m.idx.length / 3} triangles, ${bytes} bytes`);
  }
}

/** One row of pictures of a mesh; `cams` from raster.mjs. */
export function picture(file, mesh, cams, w, h, o = {}) {
  const px = new Uint8Array(w * cams.length * h * 3);
  cams.forEach((cam, c) => {
    const k = o.key || [cam.r[0] * -0.55 + cam.u[0] * 0.6 - cam.f[0] * 0.58, cam.r[1] * -0.55 + cam.u[1] * 0.6 - cam.f[1] * 0.58, cam.r[2] * -0.55 + cam.u[2] * 0.6 - cam.f[2] * 0.58];
    const fl = [cam.r[0] * 0.8 - cam.f[0] * 0.5, 0.15, cam.r[2] * 0.8 - cam.f[2] * 0.5];
    blit(px, w * cams.length, h, render([mesh], cam, { w, h, key: k, fill: fl, ss: o.ss || 2 }), w, h, c * w, 0);
  });
  writePng(file, w * cams.length, h, px);
}

export { writeMaster };
