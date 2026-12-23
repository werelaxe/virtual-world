/**
 * A small software renderer for looking at sculpt meshes without the browser: z-buffer, smooth normals,
 * vertex colours (albedo x baked ambient), one key light with a shadow map, a fill and a sky term.
 * It is a study tool (fast, deterministic), not the look of the game.
 */
import { writePNG } from './png.js';

const srgbToLin = new Float32Array(256);
for (let i = 0; i < 256; i++) { const x = i / 255; srgbToLin[i] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }
const linToSrgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

/** Rasterise triangles into (tri id, barycentric u v, depth). `P` holds projected x, y (pixels) and depth per vertex. */
function rasterise(P, idx, W, H, zbuf, tri, bu, bv) {
  const nt = idx.length / 3;
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ax = P[a], ay = P[a + 1], az = P[a + 2];
    const bx = P[b], by = P[b + 1], bz = P[b + 2];
    const cx = P[c], cy = P[c + 1], cz = P[c + 2];
    if (!(az > 0 && bz > 0 && cz > 0)) continue;
    let x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
    if (x1 < 0 || y1 < 0 || x0 >= W || y0 >= H) continue;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0) continue;
    const inv = 1 / area;
    x0 = Math.max(0, Math.ceil(x0 - 0.5)); x1 = Math.min(W - 1, Math.floor(x1 - 0.5));
    y0 = Math.max(0, Math.ceil(y0 - 0.5)); y1 = Math.min(H - 1, Math.floor(y1 - 0.5));
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const u = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) * inv;   // weight of b
        const v = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * inv;   // weight of c
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = az + u * (bz - az) + v * (cz - az);
        const k = y * W + x;
        if (z < zbuf[k]) {
          zbuf[k] = z;
          if (tri) { tri[k] = t; bu[k] = u; bv[k] = v; }
        }
      }
    }
  }
}

/**
 * Render one view.
 * @param {{pos: Float32Array, nrm: Float32Array, col: Uint8Array, idx: Uint32Array}} mesh colours as sRGB bytes
 * @param {object} o
 * @param {number} o.width @param {number} o.height
 * @param {number[]} o.target point looked at
 * @param {number} [o.yaw] degrees: 0 looks at the front (camera on +z), positive moves the camera towards +x
 * @param {number} [o.pitch] degrees of camera elevation @param {number} [o.roll] degrees the camera leans
 * @param {number} [o.dist] metres from the target
 * @param {number} o.span world height covered by the frame at the target
 * @param {number[]} [o.centre] where the axis of the lens meets the picture, as shares of its width and height ([0.5, 0.5]; else a crop of a larger one)
 * @param {number[]} [o.light] direction to the key light relative to the camera: [right, up, towards camera]
 * @param {number} [o.ss] supersampling factor
 * @returns {Uint8Array} RGB bytes
 */
export function renderView(mesh, o) {
  const ss = o.ss || 2, W = o.width * ss, H = o.height * ss;
  const yaw = (o.yaw || 0) * Math.PI / 180, pitch = (o.pitch || 0) * Math.PI / 180, dist = o.dist || 7;
  const T = o.target;
  const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];  // target -> eye
  const eye = [T[0] + dir[0] * dist, T[1] + dir[1] * dist, T[2] + dir[2] * dist];
  let right = norm3(cross([0, 1, 0], dir)), up = cross(dir, right);
  if (o.roll) { const c = Math.cos(o.roll * Math.PI / 180), s = Math.sin(o.roll * Math.PI / 180), r = right, u = up; right = r.map((v, i) => v * c + u[i] * s); up = u.map((v, i) => v * c - r[i] * s); }   // a camera that was not held level
  const focal = H * dist / o.span;                  // pixels per (metre / metre of depth)
  const { pos, nrm, col, idx } = mesh, [cx, cy] = o.centre || [0.5, 0.5];
  const nv = pos.length / 3;
  const P = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3] - eye[0], y = pos[i * 3 + 1] - eye[1], z = pos[i * 3 + 2] - eye[2];
    const depth = -(x * dir[0] + y * dir[1] + z * dir[2]);
    const f = focal / depth;
    P[i * 3] = W * cx + (x * right[0] + y * right[1] + z * right[2]) * f;
    P[i * 3 + 1] = H * cy - (x * up[0] + y * up[1] + z * up[2]) * f;
    P[i * 3 + 2] = depth;
  }
  const zbuf = new Float32Array(W * H).fill(Infinity), tri = new Int32Array(W * H).fill(-1);
  const bu = new Float32Array(W * H), bv = new Float32Array(W * H);
  rasterise(P, idx, W, H, zbuf, tri, bu, bv);

  // key light and its shadow map (orthographic, fitted to the bounds of the mesh)
  const lr = o.light || [-0.55, 0.75, 0.6];
  const L = norm3([right[0] * lr[0] + up[0] * lr[1] + dir[0] * lr[2], right[1] * lr[0] + up[1] * lr[1] + dir[1] * lr[2],
    right[2] * lr[0] + up[2] * lr[1] + dir[2] * lr[2]]);
  const lx = norm3(cross([0, 1, 0], L)), ly = cross(L, lx);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const u = x * lx[0] + y * lx[1] + z * lx[2], v = x * ly[0] + y * ly[1] + z * ly[2];
    if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
  }
  const S = o.shadowSize || 2048;
  const sscale = (S - 4) / Math.max(u1 - u0, v1 - v0);
  const Q = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    Q[i * 3] = 2 + (x * lx[0] + y * lx[1] + z * lx[2] - u0) * sscale;
    Q[i * 3 + 1] = 2 + (x * ly[0] + y * ly[1] + z * ly[2] - v0) * sscale;
    Q[i * 3 + 2] = 100 - (x * L[0] + y * L[1] + z * L[2]);
  }
  const sm = new Float32Array(S * S).fill(Infinity);
  rasterise(Q, idx, S, S, sm, null, null, null);

  const fillDir = norm3([right[0] * 0.8 + up[0] * 0.1 + dir[0] * 0.6, right[1] * 0.8 + up[1] * 0.1 + dir[1] * 0.6, right[2] * 0.8 + up[2] * 0.1 + dir[2] * 0.6]);
  const key = o.key ?? 1.0, fill = o.fill ?? 0.16, sky = o.sky ?? 0.26, exposure = o.exposure ?? 1.0;
  const bg0 = o.bg0 || [0.012, 0.011, 0.010], bg1 = o.bg1 || [0.03, 0.028, 0.026];
  const lin = new Float32Array(W * H * 3);
  const texel = 1 / sscale;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x, t = tri[k];
      if (t < 0) {
        const g = y / H;
        lin[k * 3] = bg0[0] + (bg1[0] - bg0[0]) * g; lin[k * 3 + 1] = bg0[1] + (bg1[1] - bg0[1]) * g; lin[k * 3 + 2] = bg0[2] + (bg1[2] - bg0[2]) * g;
        continue;
      }
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      const u = bu[k], v = bv[k], w = 1 - u - v;
      let nx = nrm[a] * w + nrm[b] * u + nrm[c] * v, ny = nrm[a + 1] * w + nrm[b + 1] * u + nrm[c + 1] * v, nz = nrm[a + 2] * w + nrm[b + 2] * u + nrm[c + 2] * v;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const wx = pos[a] * w + pos[b] * u + pos[c] * v, wy = pos[a + 1] * w + pos[b + 1] * u + pos[c + 1] * v, wz = pos[a + 2] * w + pos[b + 2] * u + pos[c + 2] * v;
      const ndl = nx * L[0] + ny * L[1] + nz * L[2];
      let lit = 0;
      if (ndl > 0) {
        // percentage-closer shadow with a slope-scaled bias
        const bias = texel * (1.5 + 2.5 * Math.sqrt(Math.max(0, 1 - ndl * ndl)) / Math.max(ndl, 0.08));
        const px = wx + nx * texel * 1.5, py = wy + ny * texel * 1.5, pz = wz + nz * texel * 1.5;
        const sx = 2 + (px * lx[0] + py * lx[1] + pz * lx[2] - u0) * sscale, sy = 2 + (px * ly[0] + py * ly[1] + pz * ly[2] - v0) * sscale;
        const sd = 100 - (px * L[0] + py * L[1] + pz * L[2]) - bias;
        let s = 0, n = 0;
        for (let j = -2; j <= 2; j++) {
          for (let i = -2; i <= 2; i++) {
            const qx = Math.floor(sx + i * 0.9), qy = Math.floor(sy + j * 0.9);
            if (qx < 0 || qy < 0 || qx >= S || qy >= S) { s++; n++; continue; }
            if (sd <= sm[qy * S + qx]) s++;
            n++;
          }
        }
        lit = ndl * s / n;
      }
      const f = Math.max(0, nx * fillDir[0] + ny * fillDir[1] + nz * fillDir[2]);
      const shade = (key * lit + fill * f + sky * (0.6 + 0.4 * ny)) * exposure;
      const cr = srgbToLin[col[a]] * w + srgbToLin[col[b]] * u + srgbToLin[col[c]] * v;
      const cg = srgbToLin[col[a + 1]] * w + srgbToLin[col[b + 1]] * u + srgbToLin[col[c + 1]] * v;
      const cb = srgbToLin[col[a + 2]] * w + srgbToLin[col[b + 2]] * u + srgbToLin[col[c + 2]] * v;
      // the sheen of bronze: a broad highlight of the key light and a soft one of the sky
      let sp = 0;
      if (o.spec) {
        const vx = eye[0] - wx, vy = eye[1] - wy, vz = eye[2] - wz, vl = Math.hypot(vx, vy, vz) || 1;
        const hx = L[0] + vx / vl, hy = L[1] + vy / vl, hz = L[2] + vz / vl, hl = Math.hypot(hx, hy, hz) || 1;
        const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
        const ny2 = Math.max(0, 2 * (nx * vx + ny * vy + nz * vz) / vl * ny - vy / vl);
        sp = o.spec * ((lit > 0 ? 1 : 0.15) * Math.pow(nh, 28) * 0.9 + 0.22 * ny2 * ny2) * (cr + 0.02) * 4;
      }
      lin[k * 3] = cr * shade + sp; lin[k * 3 + 1] = cg * shade + sp; lin[k * 3 + 2] = cb * shade + sp;
    }
  }
  const out = new Uint8Array(o.width * o.height * 3);
  const inv = 1 / (ss * ss);
  for (let y = 0; y < o.height; y++) {
    for (let x = 0; x < o.width; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < ss; j++) {
        for (let i = 0; i < ss; i++) {
          const k = ((y * ss + j) * W + x * ss + i) * 3;
          r += lin[k]; g += lin[k + 1]; b += lin[k + 2];
        }
      }
      const k = (y * o.width + x) * 3;
      // a soft shoulder keeps the lit marble from clipping
      const tm = (c) => { const v = c * inv; return Math.round(255 * linToSrgb(Math.min(1, v / (1 + 0.25 * v) * 1.25))); };
      out[k] = tm(r); out[k + 1] = tm(g); out[k + 2] = tm(b);
    }
  }
  return out;
}

/** Render several views side by side into one PNG. `views` are renderView options without width/height. */
export function renderSheet(file, meshes, views, { width = 400, height = 800, cols = views.length, gap = 4 } = {}) {
  const rows = Math.ceil(views.length / cols);
  const W = cols * width + (cols - 1) * gap, H = rows * height + (rows - 1) * gap;
  const sheet = new Uint8Array(W * H * 3).fill(18);
  views.forEach((v, i) => {
    const mesh = Array.isArray(meshes) ? meshes[v.mesh || 0] : meshes;
    const img = renderView(mesh, { width: v.width || width, height, ...v });
    const ox = (i % cols) * (width + gap), oy = Math.floor(i / cols) * (height + gap);
    for (let y = 0; y < height; y++) sheet.set(img.subarray(y * width * 3, (y + 1) * width * 3), ((oy + y) * W + ox) * 3);
  });
  writePNG(file, W, H, sheet);
}
