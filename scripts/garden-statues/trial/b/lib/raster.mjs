/**
 * A small software renderer for looking at a sculpt off the browser: z-buffer, smooth normals, vertex colours
 * (sRGB, with the baked ambient shading in them), one key light with a shadow map, a fill light and a sky/ground
 * ambient. It is the "render, look, compare with the photograph" tool of the sculpting rounds; the final pictures
 * are also taken in the real studio (npm run lm).
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * A camera. Perspective with a vertical `fov` in degrees, or orthographic with `ortho` = the height of the view
 * in metres.
 * @param {{eye: number[], target: number[], up?: number[], fov?: number, ortho?: number}} o
 */
export function camera(o) {
  const f = norm(sub(o.target, o.eye));
  const r = norm(cross(f, o.up || [0, 1, 0]));
  const u = cross(r, f);
  return { eye: o.eye, f, r, u, fov: o.fov || 0, ortho: o.ortho || 0 };
}

/** Project the vertices of a mesh: screen x, y (pixels) and view depth. */
function project(pos, cam, w, h) {
  const n = pos.length / 3;
  const out = new Float32Array(n * 3);
  const { eye, f, r, u } = cam;
  const k = cam.ortho ? h / cam.ortho : h / 2 / Math.tan((cam.fov * Math.PI) / 360);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3] - eye[0], y = pos[i * 3 + 1] - eye[1], z = pos[i * 3 + 2] - eye[2];
    const vx = x * r[0] + y * r[1] + z * r[2];
    const vy = x * u[0] + y * u[1] + z * u[2];
    const vz = x * f[0] + y * f[1] + z * f[2];
    const s = cam.ortho ? k : k / Math.max(1e-4, vz);
    out[i * 3] = w / 2 + vx * s;
    out[i * 3 + 1] = h / 2 - vy * s;
    out[i * 3 + 2] = vz;
  }
  return out;
}

/**
 * Rasterise meshes into a depth buffer and, when `ids` is given, a buffer of (mesh, triangle) ids plus
 * barycentric weights.
 */
function rasterise(meshes, cam, w, h, wantAttr) {
  const depth = new Float32Array(w * h).fill(Infinity);
  const tri = wantAttr ? new Int32Array(w * h).fill(-1) : null;
  const which = wantAttr ? new Uint8Array(w * h) : null;
  const bary = wantAttr ? new Float32Array(w * h * 2) : null;
  const persp = !cam.ortho;
  for (let m = 0; m < meshes.length; m++) {
    const mesh = meshes[m];
    const sp = project(mesh.pos, cam, w, h);
    const idx = mesh.idx;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const za = sp[a + 2], zb = sp[b + 2], zc = sp[c + 2];
      if (persp && (za < 0.01 || zb < 0.01 || zc < 0.01)) continue;
      const ax = sp[a], ay = sp[a + 1], bx = sp[b], by = sp[b + 1], cx = sp[c], cy = sp[c + 1];
      let x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
      if (x1 < 0 || y1 < 0 || x0 >= w || y0 >= h) continue;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area === 0) continue;
      const inv = 1 / area;
      x0 = Math.max(0, Math.ceil(x0 - 0.5));
      x1 = Math.min(w - 1, Math.floor(x1 - 0.5));
      y0 = Math.max(0, Math.ceil(y0 - 0.5));
      y1 = Math.min(h - 1, Math.floor(y1 - 0.5));
      const ia = persp ? 1 / za : za, ib = persp ? 1 / zb : zb, ic = persp ? 1 / zc : zc;
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv;
          const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          let z, u, v;
          if (persp) {
            const q = w0 * ia + w1 * ib + w2 * ic;
            z = 1 / q;
            u = (w1 * ib) * z;
            v = (w2 * ic) * z;
          } else {
            z = w0 * ia + w1 * ib + w2 * ic;
            u = w1;
            v = w2;
          }
          const p = y * w + x;
          if (z < depth[p]) {
            depth[p] = z;
            if (wantAttr) {
              tri[p] = t;
              which[p] = m;
              bary[p * 2] = u;
              bary[p * 2 + 1] = v;
            }
          }
        }
      }
    }
  }
  return { depth, tri, which, bary };
}

const SRGB = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const x = i / 255;
  SRGB[i] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}
const toSrgb = (x) => {
  x = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
};

/**
 * Render meshes to an RGB picture.
 * @param {Array<{pos: Float32Array, nrm: Float32Array, col?: Uint8Array, idx: Uint32Array}>} meshes
 * @param {ReturnType<typeof camera>} cam
 * @param {{w: number, h: number, ss?: number, key?: number[], keyPower?: number, fill?: number[], fillPower?: number,
 *   ambient?: number, bg?: number[], bg2?: number[], shadows?: boolean, exposure?: number, flat?: boolean,
 *   albedo?: number[]}} o `key` and `fill` are directions towards the lights (world); `bg` the backdrop (sRGB
 *   0..255) at the top, `bg2` at the bottom; `flat` shades with face normals (to see the facets); `albedo`
 *   replaces the vertex colours (linear 0..1).
 * @returns {Uint8Array} rgb, `w * h * 3`
 */
export function render(meshes, cam, o) {
  const ss = o.ss || 2;
  const W = o.w * ss, H = o.h * ss;
  const g = rasterise(meshes, cam, W, H, true);
  const key = norm(o.key || [-0.45, 0.65, 0.6]);
  const fill = norm(o.fill || [0.7, 0.2, 0.5]);
  const keyP = o.keyPower ?? 2.3, fillP = o.fillPower ?? 0.35, amb = o.ambient ?? 0.42;
  const exposure = o.exposure ?? 1;
  // the shadow map of the key light: orthographic, fitted to the bounds of the meshes
  let sm = null, smCam = null;
  const SM = 2048;
  if (o.shadows !== false) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const m of meshes) {
      for (let i = 0; i < m.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        if (m.pos[i + k] < lo[k]) lo[k] = m.pos[i + k];
        if (m.pos[i + k] > hi[k]) hi[k] = m.pos[i + k];
      }
    }
    const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const rad = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
    smCam = camera({ eye: [c[0] + key[0] * rad * 2, c[1] + key[1] * rad * 2, c[2] + key[2] * rad * 2], target: c, ortho: rad * 2.02, up: Math.abs(key[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0] });
    sm = rasterise(meshes, smCam, SM, SM, false).depth;
    smCam.k = SM / (rad * 2.02);
    smCam.bias = rad * 0.004;
  }
  const lin = new Float32Array(W * H * 3);
  const bgTop = (o.bg || [30, 28, 25]).map((v) => SRGB[v]);
  const bgBot = (o.bg2 || o.bg || [58, 55, 52]).map((v) => SRGB[v]);
  const { eye, f, r, u } = cam;
  const kpx = cam.ortho ? cam.ortho / H : (2 * Math.tan((cam.fov * Math.PI) / 360)) / H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const t = g.tri[p];
      if (t < 0) {
        const s = y / H;
        const k = s > 0.86 ? 1 : 0;
        for (let c = 0; c < 3; c++) lin[p * 3 + c] = k ? bgBot[c] : bgTop[c];
        continue;
      }
      const m = meshes[g.which[p]];
      const ia = m.idx[t] * 3, ib = m.idx[t + 1] * 3, ic = m.idx[t + 2] * 3;
      const wb = g.bary[p * 2], wc = g.bary[p * 2 + 1], wa = 1 - wb - wc;
      let nx, ny, nz;
      if (o.flat) {
        const e1 = [m.pos[ib] - m.pos[ia], m.pos[ib + 1] - m.pos[ia + 1], m.pos[ib + 2] - m.pos[ia + 2]];
        const e2 = [m.pos[ic] - m.pos[ia], m.pos[ic + 1] - m.pos[ia + 1], m.pos[ic + 2] - m.pos[ia + 2]];
        [nx, ny, nz] = cross(e1, e2);
      } else {
        nx = m.nrm[ia] * wa + m.nrm[ib] * wb + m.nrm[ic] * wc;
        ny = m.nrm[ia + 1] * wa + m.nrm[ib + 1] * wb + m.nrm[ic + 1] * wc;
        nz = m.nrm[ia + 2] * wa + m.nrm[ib + 2] * wb + m.nrm[ic + 2] * wc;
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // world position of the pixel
      const z = g.depth[p];
      const sx = (x + 0.5 - W / 2) * kpx, sy = (H / 2 - y - 0.5) * kpx;
      const d = cam.ortho ? 1 : z;
      const wx = eye[0] + f[0] * z + (r[0] * sx + u[0] * sy) * d;
      const wy = eye[1] + f[1] * z + (r[1] * sx + u[1] * sy) * d;
      const wz = eye[2] + f[2] * z + (r[2] * sx + u[2] * sy) * d;
      // face the viewer (two-sided)
      const vx = cam.ortho ? -f[0] : eye[0] - wx, vy = cam.ortho ? -f[1] : eye[1] - wy, vz = cam.ortho ? -f[2] : eye[2] - wz;
      if (o.flat && nx * vx + ny * vy + nz * vz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      let lit = 1;
      const ndl = nx * key[0] + ny * key[1] + nz * key[2];
      if (sm && ndl > -0.12) {
        // looked up a little off the surface, farther where the light grazes it (or it would shade itself in bands)
        const off = smCam.bias * (0.35 + 1.1 * Math.sqrt(Math.max(0, 1 - ndl * ndl)));
        const qx = wx + nx * off - smCam.eye[0], qy = wy + ny * off - smCam.eye[1], qz = wz + nz * off - smCam.eye[2];
        const ux = (qx * smCam.r[0] + qy * smCam.r[1] + qz * smCam.r[2]) * smCam.k + SM / 2;
        const uy = SM / 2 - (qx * smCam.u[0] + qy * smCam.u[1] + qz * smCam.u[2]) * smCam.k;
        const uz = qx * smCam.f[0] + qy * smCam.f[1] + qz * smCam.f[2];
        // 3x3 percentage-closer filter
        let s = 0;
        const bias = smCam.bias * 0.5;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const X = Math.min(SM - 1, Math.max(0, Math.floor(ux + dx * 1.3))), Y = Math.min(SM - 1, Math.max(0, Math.floor(uy + dy * 1.3)));
            s += uz - bias <= sm[Y * SM + X] ? 1 : 0;
          }
        }
        lit = s / 9;
      }
      // a little wrap on the key: marble scatters
      const wrap = 0.12;
      const kd = Math.max(0, (ndl + wrap) / (1 + wrap)) * (0.15 + 0.85 * lit);
      const fd = Math.max(0, nx * fill[0] + ny * fill[1] + nz * fill[2]);
      const sky = 0.62 + 0.38 * ny;
      let cr = 0.8, cg = 0.78, cb = 0.74;
      if (o.albedo) [cr, cg, cb] = o.albedo;
      else if (m.col) {
        cr = SRGB[m.col[ia]] * wa + SRGB[m.col[ib]] * wb + SRGB[m.col[ic]] * wc;
        cg = SRGB[m.col[ia + 1]] * wa + SRGB[m.col[ib + 1]] * wb + SRGB[m.col[ic + 1]] * wc;
        cb = SRGB[m.col[ia + 2]] * wa + SRGB[m.col[ib + 2]] * wb + SRGB[m.col[ic + 2]] * wc;
      }
      const e = (keyP * kd + fillP * fd + amb * sky) * exposure * 0.36;
      lin[p * 3] = cr * e * 1.02;
      lin[p * 3 + 1] = cg * e;
      lin[p * 3 + 2] = cb * e * 0.97;
    }
  }
  // tone (a soft shoulder), box filter down, sRGB
  const out = new Uint8Array(o.w * o.h * 3);
  const tone = (x) => (x < 0.6 ? x : 0.6 + (1 - Math.exp(-(x - 0.6) * 2.2)) * 0.4);
  for (let y = 0; y < o.h; y++) {
    for (let x = 0; x < o.w; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let dy = 0; dy < ss; dy++) for (let dx = 0; dx < ss; dx++) s += tone(lin[((y * ss + dy) * W + x * ss + dx) * 3 + c]);
        out[(y * o.w + x) * 3 + c] = toSrgb(s / (ss * ss));
      }
    }
  }
  return out;
}

/** Paste `src` (w x h) into `dst` (W x H) at (x0, y0). */
export function blit(dst, W, H, src, w, h, x0, y0) {
  for (let y = 0; y < h; y++) {
    if (y + y0 < 0 || y + y0 >= H) continue;
    for (let x = 0; x < w; x++) {
      if (x + x0 < 0 || x + x0 >= W) continue;
      const d = ((y + y0) * W + x + x0) * 3, s = (y * w + x) * 3;
      dst[d] = src[s];
      dst[d + 1] = src[s + 1];
      dst[d + 2] = src[s + 2];
    }
  }
}
