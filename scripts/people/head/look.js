/**
 * Looking at a head in the light of a photographer's studio: soft boxes and a pale room, computed from many directions with a
 * depth map each, so that hollows go dark by themselves. No browser, deterministic. Millimetres; cameras as in fit.js.
 */
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** Even directions over the sphere (Fibonacci). */
function dirs(n) { const out = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y); out.push([Math.cos(g * i) * r, y, Math.sin(g * i) * r]); } return out; }

function raster(P, idx, W, H, zbuf, hit) {
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!(area !== 0)) continue;
    let x0 = ax < bx ? ax : bx, x1 = ax > bx ? ax : bx, y0 = ay < by ? ay : by, y1 = ay > by ? ay : by;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    x0 = Math.ceil(x0 - 0.5); y0 = Math.ceil(y0 - 0.5); x1 = Math.floor(x1 - 0.5); y1 = Math.floor(y1 - 0.5);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= W) x1 = W - 1; if (y1 >= H) y1 = H - 1;
    if (x1 < x0 || y1 < y0) continue;
    const inv = 1 / area, az = P[a + 2], bz = P[b + 2], cz = P[c + 2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) * inv, v = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * inv;
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
      const z = az + u * (bz - az) + v * (cz - az), k = y * W + x;
      if (z < zbuf[k]) { zbuf[k] = z; if (hit) hit[k] = t; }
    }
  }
}

/** Join several meshes for one picture. */
export function join(...list) {
  let nv = 0, ni = 0; for (const m of list) { nv += m.pos.length; ni += m.idx.length; }
  const pos = new Float32Array(nv), nrm = new Float32Array(nv), idx = new Uint32Array(ni); let a = 0, b = 0;
  for (const m of list) { pos.set(m.pos, a); nrm.set(m.nrm, a); for (let i = 0; i < m.idx.length; i++) idx[b + i] = m.idx[i] + a / 3; a += m.pos.length; b += m.idx.length; }
  return { pos, nrm, idx };
}

/**
 * The light that reaches every vertex. `lights` = `[{ dir: [right, up, to the camera], wide: 0..1, power }]` soft boxes in the frame of the
 * camera `R` (rows right, up, back), `sky` the pale room all round.
 */
export function lit(mesh, R, { lights = [{ dir: [-0.35, 0.75, 0.7], wide: 0.55, power: 1.25 }], sky = 0.3, count = 120, size = 520 } = {}) {
  const { pos, nrm, idx } = mesh, nv = pos.length / 3, E = new Float32Array(nv), L = lights.map((l) => ({ ...l, d: norm(l.dir) }));
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { const v = pos[i * 3 + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  const mid = lo.map((v, c) => (v + hi[c]) / 2), rad = Math.hypot(...lo.map((v, c) => hi[c] - v)) / 2 + 2, P = new Float32Array(nv * 3), zb = new Float32Array(size * size), k = (size - 4) / (2 * rad), tex = 1 / k;
  const all = dirs(count), W = all.map((d) => { let w = sky * (0.75 + 0.25 * d[1]); for (const l of L) { const c = d[0] * l.d[0] + d[1] * l.d[1] + d[2] * l.d[2], e = Math.cos(l.wide * Math.PI / 2); if (c > e) w += l.power * ((c - e) / (1 - e)) ** 0.8; } return w; });
  const mean = W.map((w, i) => w); let tot = 0;
  for (const l of L) { let s = 0; all.forEach((d, i) => { const c = d[0] * l.d[0] + d[1] * l.d[1] + d[2] * l.d[2]; if (c > 0) s += (mean[i] - sky * (0.75 + 0.25 * d[1])) * c; }); tot += s; }
  for (let q = 0; q < count; q++) {
    const c = all[q], w = W[q] * 4 / count; if (w < 1e-4) continue;
    const d = [0, 1, 2].map((i) => R[0][i] * c[0] + R[1][i] * c[1] + R[2][i] * c[2]);         // to the light, in the frame of the head
    const u = norm(Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    for (let i = 0; i < nv; i++) { const x = pos[i * 3] - mid[0], y = pos[i * 3 + 1] - mid[1], z = pos[i * 3 + 2] - mid[2]; P[i * 3] = (x * u[0] + y * u[1] + z * u[2] + rad) * k + 2; P[i * 3 + 1] = (x * v[0] + y * v[1] + z * v[2] + rad) * k + 2; P[i * 3 + 2] = -(x * d[0] + y * d[1] + z * d[2]); }
    zb.fill(1e9); raster(P, idx, size, size, zb, null);
    for (let i = 0; i < nv; i++) {
      const c0 = nrm[i * 3] * d[0] + nrm[i * 3 + 1] * d[1] + nrm[i * 3 + 2] * d[2]; if (c0 <= 0) continue;
      const bias = tex * (0.9 + 1.4 * Math.min(4, Math.sqrt(1 - c0 * c0) / c0)), x = P[i * 3] - 0.5, y = P[i * 3 + 1] - 0.5, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, z = P[i * 3 + 2] - bias, o = yi * size + xi;
      const s = (z <= zb[o] ? (1 - fx) * (1 - fy) : 0) + (z <= zb[o + 1] ? fx * (1 - fy) : 0) + (z <= zb[o + size] ? (1 - fx) * fy : 0) + (z <= zb[o + size + 1] ? fx * fy : 0);
      E[i] += w * c0 * s;
    }
  }
  return E;
}

const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
/**
 * A picture: `cam.project([x, y, z])` gives pixel x, y and depth, `cam.R` its axes. `tone(x)` maps light to 0..1.
 * @returns {{ rgb: Uint8Array, hit: Int32Array, zbuf: Float32Array }}
 */
export function picture(mesh, cam, W, H, { ss = 2, exposure = 1, tint = [1, 0.965, 0.92], back = [9, 8, 7], light = {}, E = lit(mesh, cam.R, light) } = {}) {
  const { pos, idx } = mesh, nv = pos.length / 3, P = new Float32Array(nv * 3), w = W * ss, h = H * ss, q = [0, 0, 0];
  for (let i = 0; i < nv; i++) { cam.project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], q); P[i * 3] = q[0] * ss; P[i * 3 + 1] = q[1] * ss; P[i * 3 + 2] = q[2]; }
  const zb = new Float32Array(w * h).fill(1e9), hit = new Int32Array(w * h).fill(-1); raster(P, idx, w, h, zb, hit);
  const rgb = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      const X = x * ss + i, Y = y * ss + j, t = hit[Y * w + X]; if (t < 0) continue; n++;
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = P[a], ay = P[a + 1], ux = P[b] - ax, uy = P[b + 1] - ay, vx = P[c] - ax, vy = P[c + 1] - ay, D = 1 / (ux * vy - uy * vx), px = X + 0.5 - ax, py = Y + 0.5 - ay, u = (px * vy - py * vx) * D, v = (ux * py - uy * px) * D;
      const e = (E[a / 3] * (1 - u - v) + E[b / 3] * u + E[c / 3] * v) * exposure; s += e;
    }
    for (let c = 0; c < 3; c++) { const l = n ? s / n * tint[c] * 0.8 : 0, m = l / (1 + 0.3 * l) * 1.15; rgb[(y * W + x) * 3 + c] = Math.round((n / (ss * ss)) * 255 * Math.min(1, srgb(Math.max(0, m))) + (1 - n / (ss * ss)) * back[c]); }
  }
  return { rgb, hit, zbuf: zb, E };
}
