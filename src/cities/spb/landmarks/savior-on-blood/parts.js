/**
 * Pieces of the walls and roofs of the Savior on Blood (docs/style/landmarks.md 3.8), drawn after photographs:
 * glazed tile roofs, gilded lace, piers of sunk square panels with a majolica tile each, the big keel pediments
 * and the icons in round kokoshniks. Pure, DOM-free.
 */

const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

/**
 * A flat field of glazed tiles between the bottom edge `a → b` and the top edge `d → c` (counter-clockwise seen
 * from outside): `cols` x `rows` cells coloured by `fn(i, j)` near, every second one mid, one quad in `far` far.
 */
export function tileQuad(g, a, b, c, d, cols, rows, fn, far) {
  const keep = g.cur.slice();
  if (g.far) {
    g.mat(far);
    g.quad(a, b, c, d);
    g.cur = keep;
    return;
  }
  const st = g.mid ? 2 : 1;
  const C = Math.max(1, Math.round(cols / st)), R = Math.max(1, Math.round(rows / st));
  const P = (u, v) => lerp(lerp(a, b, u), lerp(d, c, u), v);
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      g.mat(fn(i * st, j * st));
      g.quad(P(i / C, j / R), P((i + 1) / C, j / R), P((i + 1) / C, (j + 1) / R), P(i / C, (j + 1) / R));
    }
  }
  g.cur = keep;
}

/** Tiles laid as diamonds of four colours `m` in diagonal runs (the porch roofs). */
export const diamonds = (m) => (i, j) => m[(((i + (j >> 1) * 2 + (j % 2)) % m.length) + m.length) % m.length];

/**
 * Gilded lace hanging under the line `[x0, y0] → [x1, y1]` on the plane `z` (verges and eaves): near a band and a
 * row of lily points, mid a band, far nothing. `h` = its depth, `side` -1 hangs to the other side.
 */
export function lace(g, x0, y0, x1, y1, z, h = 0.32, side = 1) {
  if (g.far) return;
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 0.2) return;
  const tx = (x1 - x0) / len, ty = (y1 - y0) / len;
  // "down" = the normal of the line that points downwards
  let nx = ty, ny = -tx;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  nx *= side;
  ny *= side;
  const P = (s, d) => [x0 + tx * s + nx * d, y0 + ty * s + ny * d, z];
  const two = (a, b, c, d) => {
    g.quad(a, b, c, d);
    g.quad(d, c, b, a);
  };
  two(P(0, 0), P(len, 0), P(len, h * 0.35), P(0, h * 0.35));
  if (!g.near) {
    two(P(0, h * 0.35), P(len, h * 0.35), P(len, h * 0.8), P(0, h * 0.8));
    return;
  }
  const n = Math.max(2, Math.round(len / (h * 0.9)));
  const w = len / n;
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * w;
    // a lily: a lozenge on a short neck
    const a = P(s, h * 0.3), b = P(s + w * 0.42, h * 0.62), c = P(s, h), d = P(s - w * 0.42, h * 0.62);
    g.face([a, b, c, d]);
    g.face([d, c, b, a]);
  }
}

/**
 * A pier faced with sunk square panels (shirinki), each with a glazed tile in a red frame: on the plane `z`
 * between `x0..x1` and `y0..y1`, `cols` x `rows`. `Q`: `{ trim, brickDark, tiles: [..], tileFrame }`.
 * Near ~30 triangles a panel, mid 4, far nothing.
 */
export function shirinki(g, o) {
  if (g.far) return;
  const keep = g.cur.slice();
  const Q = o.Q, z = o.z || 0;
  const cw = (o.x1 - o.x0) / o.cols, rh = (o.y1 - o.y0) / o.rows;
  for (let j = 0; j < o.rows; j++) {
    for (let i = 0; i < o.cols; i++) {
      const x = o.x0 + (i + 0.5) * cw, y = o.y0 + (j + 0.5) * rh;
      const hw = cw * 0.44, hh = rh * 0.44, iw = hw * 0.72, ih = hh * 0.72, t = Math.min(iw, ih) * 0.62;
      const sq = (a, b, zz) => [[x - a, y - b, zz], [x + a, y - b, zz], [x + a, y + b, zz], [x - a, y + b, zz]];
      if (g.near) {
        g.mat(Q.trim);
        g.extrude({ pts: sq(hw, hh).map((p) => [p[0], p[1]]), holes: [sq(iw, ih).map((p) => [p[0], p[1]])], z0: z, z1: z + 0.14, back: false });
        g.mat(Q.brickDark);
        g.face(sq(iw, ih, z + 0.02));
        g.mat(Q.tileFrame);
        g.face(sq(t * 1.22, t * 1.22, z + 0.05));
      } else {
        g.mat(Q.trim);
        g.face(sq(hw, hh, z + 0.03));
        g.mat(Q.brickDark);
        g.face(sq(iw, ih, z + 0.05));
      }
      g.mat(Q.tiles[(i + j * 2 + (o.seed || 0)) % Q.tiles.length]);
      g.face(sq(t, t, z + 0.07));
    }
  }
  g.cur = keep;
}

/** Outline of a pointed lunette `w` wide and `h` high with its foot at `y` (front view, counter-clockwise). */
export function lunette(x, y, w, h, n = 10) {
  // two arcs meeting in a point: each a quarter of an ellipse leaning inwards
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push([x + (w / 2) * Math.cos(a) ** 0.85, y + h * Math.sin(a) ** 0.9]);
  }
  for (let i = n - 1; i >= 0; i--) pts.push([2 * x - pts[i][0], pts[i][1]]);
  return pts;
}

/**
 * An icon in a round kokoshnik: a half-round stone rim `w` wide with a blue or gold ground and a half figure.
 * `m` = `{ rim, ground, halo, skin, robe }`. In the frame of its wall (plane z = 0, foot at `y`).
 */
export function iconKok(g, k, o) {
  const w = o.w, h = w / 2, x = o.x || 0, y = o.y || 0, z = o.z || 0, m = o.m;
  const keep = g.cur.slice();
  const n = g.seg(10, 5, 3);
  const out = k.kokoshnikOutline(w, h, 'round', n).map((p) => [x + p[0], y + p[1]]);
  g.mat(m.rim);
  if (g.far) {
    g.face(out.map((p) => [p[0], p[1], z]).reverse(), { concave: true });
    g.cur = keep;
    return;
  }
  const s = 0.74;
  const inn = out.map((p) => [x + (p[0] - x) * s, y + 0.05 + (p[1] - y) * s]);
  if (g.near) g.extrude({ pts: out, z0: z - (o.depth || 0.3), z1: z, back: !!o.back, front: false });
  else if (o.back) g.face(out.map((p) => [p[0], p[1], z - (o.depth || 0.3)]), { concave: true });
  for (let i = 0; i + 1 < out.length; i++) g.quad([out[i + 1][0], out[i + 1][1], z], [out[i][0], out[i][1], z], [inn[i][0], inn[i][1], z], [inn[i + 1][0], inn[i + 1][1], z]);
  g.mat(m.ground);
  g.face(inn.map((p) => [p[0], p[1], z - 0.03]).reverse(), { concave: true });
  if (g.near) {
    // a half figure: halo, head, shoulders
    const r = w * 0.085, hy = y + h * 0.5;
    const disc = (cx, cy, rr, zz, nn) => {
      const pts = [];
      for (let i = 0; i < nn; i++) pts.push([cx + rr * Math.cos((i / nn) * 2 * Math.PI), cy + rr * Math.sin((i / nn) * 2 * Math.PI), zz]);
      g.face(pts);
    };
    g.mat(m.halo);
    disc(x, hy, r * 1.7, z - 0.02, 10);
    g.mat(m.robe);
    g.face([[x - w * 0.2, y + 0.06, z - 0.015], [x + w * 0.2, y + 0.06, z - 0.015], [x + w * 0.1, hy - r * 0.6, z - 0.015], [x - w * 0.1, hy - r * 0.6, z - 0.015]]);
    g.mat(m.skin);
    disc(x, hy, r, z - 0.01, 8);
  }
  g.cur = keep;
}
