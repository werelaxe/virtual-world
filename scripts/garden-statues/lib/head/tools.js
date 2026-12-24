/** Small things for a head: a ball as a mesh, camera axes, meshes joined, pictures side by side. */
const RAD = Math.PI / 180;

/** A ball `r` mm at `c`; `stretch` = `{ along: unit vector, by }` draws it out along a line (an eyeball from corner to corner of the lids). */
export function ball(c, r, n = 40, stretch = null) {
  const pos = [], nrm = [], idx = [], a = stretch ? stretch.along : [1, 0, 0], k = stretch ? stretch.by : 1;
  const pull = (d, f) => { const t = (d[0] * a[0] + d[1] * a[1] + d[2] * a[2]) * (f - 1); return [d[0] + a[0] * t, d[1] + a[1] * t, d[2] + a[2] * t]; };
  for (let j = 0; j <= n; j++) for (let i = 0; i < 2 * n; i++) { const u = i / n * Math.PI, b = j / n * Math.PI, d = [Math.sin(b) * Math.cos(u), Math.cos(b), Math.sin(b) * Math.sin(u)], p = pull(d, k), m = pull(d, 1 / k), l = Math.hypot(...m); pos.push(c[0] + p[0] * r, c[1] + p[1] * r, c[2] + p[2] * r); nrm.push(m[0] / l, m[1] / l, m[2] / l); }
  for (let j = 0; j < n; j++) for (let i = 0; i < 2 * n; i++) { const p = j * 2 * n + i, b = j * 2 * n + (i + 1) % (2 * n), c0 = p + 2 * n, d = b + 2 * n; idx.push(p, b, d, p, d, c0); }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}

/** Rows right, up, back of a camera: yaw 0 in front, + at the left hand of the figure; pitch + looks down; roll. */
export function axes(yaw, pitch, roll = 0) {
  const a = yaw * RAD, p = pitch * RAD, r = roll * RAD, back = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], R = [Math.cos(a), 0, -Math.sin(a)], U = [back[1] * R[2] - back[2] * R[1], back[2] * R[0] - back[0] * R[2], back[0] * R[1] - back[1] * R[0]], c = Math.cos(r), s = Math.sin(r);
  return [R.map((v, i) => v * c + U[i] * s), U.map((v, i) => v * c - R[i] * s), back];
}

/** Meshes `{ pos, nrm, idx }` in one. */
export function join(...list) {
  const n = list.reduce((s, m) => s + m.pos.length, 0), pos = new Float32Array(n), nrm = new Float32Array(n), idx = new Uint32Array(list.reduce((s, m) => s + m.idx.length, 0)); let a = 0, b = 0;
  for (const m of list) { pos.set(m.pos, a); nrm.set(m.nrm, a); for (let i = 0; i < m.idx.length; i++) idx[b + i] = m.idx[i] + a / 3; a += m.pos.length; b += m.idx.length; }
  return { pos, nrm, idx };
}
/** Pictures `{ W, H, rgb }` beside each other. */
export function strip(list, gap = 4) {
  const H = Math.max(...list.map((p) => p.H)), W = list.reduce((s, p) => s + p.W + gap, -gap), rgb = new Uint8Array(W * H * 3).fill(16); let x = 0;
  for (const p of list) { for (let y = 0; y < p.H; y++) rgb.set(p.rgb.subarray(y * p.W * 3, (y + 1) * p.W * 3), (y * W + x) * 3); x += p.W + gap; }
  return { W, H, rgb };
}
/** Pictures below each other. */
export function stack(list, gap = 4) { const W = Math.max(...list.map((p) => p.W)), H = list.reduce((s, p) => s + p.H + gap, -gap), rgb = new Uint8Array(W * H * 3).fill(16); let y = 0; for (const p of list) { for (let j = 0; j < p.H; j++) rgb.set(p.rgb.subarray(j * p.W * 3, (j + 1) * p.W * 3), (y + j) * W * 3); y += p.H + gap; } return { W, H, rgb }; }
