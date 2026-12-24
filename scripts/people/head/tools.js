/** Small things: a ball, a camera that turns round the head, pictures side by side. */
export function ball(c, r, n = 40, s = [1, 1, 1]) {
  const pos = [], nrm = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i < 2 * n; i++) { const a = i / n * Math.PI, b = j / n * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; pos.push(c[0] + d[0] * r * s[0], c[1] + d[1] * r * s[1], c[2] + d[2] * r * s[2]); nrm.push(...d); }
  for (let j = 0; j < n; j++) for (let i = 0; i < 2 * n; i++) { const a = j * 2 * n + i, b = j * 2 * n + (i + 1) % (2 * n), c0 = a + 2 * n, d = b + 2 * n; idx.push(a, b, d, a, d, c0); }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}

const RAD = Math.PI / 180;
/** Rows right, up, back of a camera: yaw 0 in front, + at the left hand of the figure; pitch + looks down; roll. */
export function axes(yaw, pitch, roll = 0) {
  const a = yaw * RAD, p = pitch * RAD, r = roll * RAD, back = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], R = [Math.cos(a), 0, -Math.sin(a)], U = [back[1] * R[2] - back[2] * R[1], back[2] * R[0] - back[0] * R[2], back[0] * R[1] - back[1] * R[0]], c = Math.cos(r), s = Math.sin(r);
  return [R.map((v, i) => v * c + U[i] * s), U.map((v, i) => v * c - R[i] * s), back];
}

/** A camera `dist` mm away that looks at `at`, `span` mm high. */
export function view({ yaw = 0, pitch = 0, roll = 0, span = 300, at = [0, 0, 0], dist = 2600, W, H }) {
  const R = axes(yaw, pitch, roll), s = H / span;
  return { R, W, H, project(x, y, z, q) { x -= at[0]; y -= at[1]; z -= at[2]; const d = R[2][0] * x + R[2][1] * y + R[2][2] * z, f = s / (1 - d / dist); q[0] = W / 2 + f * (R[0][0] * x + R[0][1] * y + R[0][2] * z); q[1] = H / 2 - f * (R[1][0] * x + R[1][1] * y + R[1][2] * z); q[2] = dist - d; return q; } };
}

/** @returns [width, height, rgb] of pictures of one height side by side */
export function strip(list, gap = 4) {
  const H = Math.max(...list.map((p) => p.H)), W = list.reduce((s, p) => s + p.W + gap, -gap), out = new Uint8Array(W * H * 3).fill(16); let x = 0;
  for (const p of list) { for (let y = 0; y < p.H; y++) out.set(p.rgb.subarray(y * p.W * 3, (y + 1) * p.W * 3), (y * W + x) * 3); x += p.W + gap; }
  return [W, H, out];
}
export function stack(rows, gap = 4) { const W = Math.max(...rows.map((r) => r[0])), H = rows.reduce((s, r) => s + r[1] + gap, -gap), out = new Uint8Array(W * H * 3).fill(16); let y = 0; for (const [w, h, d] of rows) { for (let j = 0; j < h; j++) out.set(d.subarray(j * w * 3, (j + 1) * w * 3), ((y + j) * W) * 3); y += h + gap; } return [W, H, out]; }
