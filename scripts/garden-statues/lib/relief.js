/**
 * Heavy cloth as it is cut in marble: a relief drawn on the photograph. Crests, valleys and edges are lines of marked pixels with heights in mm over a plain base (the body with
 * what lies under the cloth, filled smooth); between them the cloth is stretched like a skin, so that it falls in flat planes from a keen crest into the valley. For wide bands thrown over each other
 * (ЛС-55), where `mantle` with laps over heaped rolls gives sausages. The front only: behind `back` the relief dies away into a plain thickness, there `backCloth` takes over.
 *
 *   const f = relief(base, CAM, { region: [[px, py], ...], lines: [...] })          a field, union it with what lies under the cloth
 *
 * `region`  closed outline of the cloth in pixels: the drawn skin runs on beyond it and is cut there square, `rim` metres rounded, so that the edge is as thick as the lines beside it say. Beside the bust draw it wide, the outline of the bust cuts it
 * `lines`   `{ on: [[px, py, h], ...], w = 0 }` a crest or a valley, h mm over the base; `w` px of half width: a round back instead of a keen one (it falls `w` px beside the line by `drop` = 0.3 * w mm; a valley, `up: true`, rises)
 *           `{ lap: [[px, py, high, low], ...], side: 1 | -1 }` an edge of cloth that lies on other cloth: `high` on the one side of the line, `low` on the other; walking along the line on the picture the high side is on the right (1) or on the left (-1)
 * `soft`    how much the whole is rounded, px (2.8); `cell` px of the lattice (2); `back` [z where it begins to die, z where it ends], `rest` mm of thickness there (cover the step with `backCloth`)
 */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Signed distance to a closed outline in pixels, inside negative. */
const outline = (P, x, y) => { let c = false, d = 1e18; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [u, v] = P[j], ex = u - a, ey = v - b, t = Math.min(1, Math.max(0, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1))), q = (x - a - ex * t) ** 2 + (y - b - ey * t) ** 2; if (q < d) d = q; if ((b > y) !== (v > y) && x < ex * (y - b) / ey + a) c = !c; } return (c ? -1 : 1) * Math.sqrt(d); };
/** Catmull-Rom through marks, all their numbers, a point each `step` pixels. */
function along(P, step = 0.7) {
  const out = []; for (let i = 0; i + 1 < P.length; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, a = -0.5 * t + t * t - 0.5 * t ** 3, b = 1 - 2.5 * t * t + 1.5 * t ** 3, c = 0.5 * t + 2 * t * t - 1.5 * t ** 3, d = -0.5 * t * t + 0.5 * t ** 3; out.push(p1.map((_, q) => (q < 2 ? a * p0[q] + b * p1[q] + c * p2[q] + d * p3[q] : p1[q] + (p2[q] - p1[q]) * t))); }
  }
  out.push([...P[P.length - 1]]); return out;
}

export function relief(base, cam, { region, lines = [], soft = 2.8, cell = 2, back = [0, -0.07], rest = 9, rim = 0.004, rounds = 900 } = {}) {
  const x0 = Math.min(...region.map((p) => p[0])) - 4 * cell, y0 = Math.min(...region.map((p) => p[1])) - 4 * cell, nx = Math.ceil((Math.max(...region.map((p) => p[0])) - x0) / cell) + 5, ny = Math.ceil((Math.max(...region.map((p) => p[1])) - y0) / cell) + 5, n = nx * ny;
  const H = new Float64Array(n), S = new Float64Array(n), W = new Float64Array(n), IN = new Uint8Array(n), D = new Float64Array(n), at = (x, y) => { const i = Math.round((x - x0) / cell), j = Math.round((y - y0) / cell); return i < 1 || j < 1 || i >= nx - 1 || j >= ny - 1 ? -1 : i + nx * j; };
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) IN[i + nx * j] = 1;
  const mm = cam.focal && cam.eye ? Math.hypot(...cam.eye) / cam.focal : 0.0009; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[i + nx * j] = outline(region, x0 + i * cell, y0 + j * cell) * mm;
  // what a line says of a cell: the mean of its marks there; a round back first, so that a keen line over it wins
  const set = (list) => { const s = new Map(); for (const [k, h] of list) if (k >= 0 && IN[k]) { const q = s.get(k) || [0, 0]; q[0] += h; q[1]++; s.set(k, q); } for (const [k, [a, b]] of s) { S[k] = a / b; W[k] = 1; } };
  for (const l of [...lines].sort((a, b) => (b.w || 0) - (a.w || 0))) {
    const P = along(l.on || l.lap), list = []; if (l.lap && P[0].length < 4) throw new Error('relief: a lap wants [px, py, high, low]');
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = -(b[1] - a[1]) / L, v = (b[0] - a[0]) / L;
      if (l.lap) { const s = (l.side ?? 1) * cell * 0.75; list.push([at(p[0] + u * s, p[1] + v * s), p[2]], [at(p[0] - u * s, p[1] - v * s), p[3]]); return; }
      const w = l.w || 0, d = l.drop ?? 0.3 * w; for (let e = -w; e <= w; e += cell * 0.6) list.push([at(p[0] + u * e, p[1] + v * e), p[2] + (l.up ? 1 : -1) * d * (w ? (e / w) ** 2 : 0)]); if (!w) list.push([at(p[0], p[1]), p[2]]);
    });
    set(list);
  }
  const m = lines.flatMap((l) => (l.on || l.lap).map((p) => p[2])).reduce((a, b, i, q) => a + b / q.length, 0); for (let k = 0; k < n; k++) H[k] = W[k] ? S[k] : m;
  // the skin between the lines: over-relaxed, free at the rim of the cloth
  for (let r = 0; r < rounds; r++) for (let c = 0; c < 2; c++) for (let j = 1; j < ny - 1; j++) for (let i = 1 + ((j + c) & 1); i < nx - 1; i += 2) { const k = i + nx * j; if (!IN[k] || W[k]) continue; let s = 0, q = 0; for (const e of [k - 1, k + 1, k - nx, k + nx]) if (IN[e]) { s += H[e]; q++; } if (q) H[k] += 1.88 * (s / q - H[k]); }
  for (let r = 0, R = Math.round((soft / cell) ** 2 * 4); r < R; r++) { const Q = H.slice(); for (let k = nx; k < n - nx; k++) { if (!IN[k]) continue; let s = 0, q = 0; for (const e of [k - 1, k + 1, k - nx, k + nx]) if (IN[e]) { s += Q[e]; q++; } if (q) H[k] = 0.5 * Q[k] + 0.5 * s / q; } }
  for (let k = 0; k < n; k++) if (IN[k]) H[k] /= 1000;
  for (let i = 0; i < nx; i++) { H[i] = H[i + nx]; H[i + nx * (ny - 1)] = H[i + nx * (ny - 2)]; } for (let j = 0; j < ny; j++) { H[nx * j] = H[nx * j + 1]; H[nx * j + nx - 1] = H[nx * j + nx - 2]; }
  // two hulls of slope 1 over and under it: how far away the cloth is at least, for the caster (a relief is no distance)
  const A = H.slice(), B = H.slice(), g = cell * mm; for (let r = 0; r < 60; r++) { let ch = false; for (let k = nx; k < n - nx; k++) { const a = Math.max(A[k - 1], A[k + 1], A[k - nx], A[k + nx]) - g, b = Math.min(B[k - 1], B[k + 1], B[k - nx], B[k + nx]) + g; if (a > A[k] + 1e-6) { A[k] = a; ch = true; } if (b < B[k] - 1e-6) { B[k] = b; ch = true; } } if (!ch) break; }
  const read = (F, u, v) => { const i = Math.max(1, Math.min(nx - 3, Math.floor(u))), j = Math.max(1, Math.min(ny - 3, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), k = i + nx * j; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b; };
  const cubic = (u, v) => { const i = Math.max(1, Math.min(nx - 3, Math.floor(u))), j = Math.max(1, Math.min(ny - 3, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), w = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], p = w(a), q = w(b); let s = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += p[x] * q[y] * H[i + x - 1 + nx * (j + y - 1)]; return s; };
  const NEAR = 0.0048, top = Math.max(...A), low = Math.min(...B), f = (x, y, z, lim = 1e9) => {
    const b = base(x, y, z, lim + 0.05); if (b > top + 0.02) return (b - top) * 0.5; if (b < low - 0.02) return (b - low) * 0.5;
    const p = cam.project([x, y, z]), u = (p[0] - x0) / cell, v = (p[1] - y0) / cell, t = smooth(back[0], back[1], z), fade = (h) => h + (rest / 1000 - h) * t, d0 = b - fade(cubic(u, v)), d = d0 > 0 ? Math.min(d0, Math.max(NEAR, (b - fade(read(A, u, v))) * 0.5)) : Math.max(d0, Math.min(-NEAR, (b - fade(read(B, u, v))) * 0.5));
    const e = Math.max(read(D, u, v) * 0.95, back[1] - z), w = Math.max(0, rim - Math.abs(d - e)); return Math.max(d, e) + w * w / (4 * rim);
  };
  const pad = Math.max(0, top); f.b = base.b ? base.b.map((q, i) => q + (i < 3 ? -pad : pad)) : [-0.5, -0.5, -0.5, 0.5, 0.9, 0.5]; f.slack = base.slack || 0; f.height = (px, py) => cubic((px - x0) / cell, (py - y0) / cell) * 1000; f.map = { H, nx, ny, x0, y0, cell }; return f;
}
