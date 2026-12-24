/**
 * Stucco ornament in low relief for fronts of the middle of the 19th century: scrolls, leaves, rosettes and the running
 * frieze made of them. Everything lies on the wall plane z = 0 and faces +z, in the current material. Pure, worker-safe.
 */

/** A ribbon with a ridge along the points `[x, y]`: `w` wide in the middle (`w0`, `w1` at the ends), standing `d` out. */
export function stroke(g, pts, w, d, w0 = w, w1 = w) {
  const n = pts.length;
  const row = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    const t = i / (n - 1), h = (t < 0.5 ? w0 + (w - w0) * t * 2 : w + (w1 - w) * (t * 2 - 1)) / 2;
    return [[p[0] + nx * h, p[1] + ny * h, 0], [p[0], p[1], d * Math.min(1, (h * 2.4) / w)], [p[0] - nx * h, p[1] - ny * h, 0]];
  });
  for (let i = 0; i + 1 < n; i++) {
    const a = row[i], b = row[i + 1];
    g.quad(a[1], b[1], b[0], a[0]);
    g.quad(a[2], b[2], b[1], a[1]);
  }
}

/** The points of a scroll: from the angle `a0` (degrees) at the radius `r` inwards through `turns` (signed) round `x, y`. */
export function scroll(x, y, r, a0, turns, n = 14, r1 = 0.18) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = ((a0 + turns * 360 * t) * Math.PI) / 180, q = r * (1 - (1 - r1) * t ** 0.8);
    out.push([x + q * Math.cos(a), y + q * Math.sin(a)]);
  }
  return out;
}

/** A flower of `petals` round leaves, `r` in radius, with a knob. */
export function rosette(g, x, y, r, d, petals = 6) {
  g.push().at(x, y, 0);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * 2 * Math.PI, s = Math.PI / petals;
    const p = (q, t, z) => [q * Math.cos(a + t), q * Math.sin(a + t), z];
    g.face([p(r * 0.2, 0, d * 0.5), p(r * 0.85, -s * 0.95, 0), p(r, 0, d * 0.75)]);
    g.face([p(r * 0.2, 0, d * 0.5), p(r, 0, d * 0.75), p(r * 0.85, s * 0.95, 0)]);
  }
  g.push().rotX(90);
  g.lathe({ profile: [[r * 0.34, 0], [r * 0.26, d * 0.9], [0, d * 1.15]], segments: 6 });
  g.pop();
  g.pop();
}

/** A leaf from `x, y` in the direction `deg`, bending by `bend` degrees on its way. */
export function leaf(g, x, y, len, deg, bend, w, d, n = 4) {
  const pts = [[x, y]];
  let a = (deg * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const p = pts[pts.length - 1];
    pts.push([p[0] + (Math.cos(a) * len) / n, p[1] + (Math.sin(a) * len) / n]);
    a += (bend * Math.PI) / 180 / n;
  }
  stroke(g, pts, w, d, w * 0.35, w * 0.12);
}

/**
 * Half a bay of a running frieze: from the rosette at x = 0 a stem swings to x = `len`, with a scroll above and one below
 * it; `h` is the height of the frieze, the stem runs round y = 0. Mirror it for the other half.
 */
export function rinceau(g, len, h, d) {
  const q = h * 0.5, w = h * 0.1;
  const stem = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    stem.push([len * (0.1 + 0.9 * t), q * 0.62 * Math.sin(t * 2 * Math.PI)]);
  }
  stroke(g, stem, w, d);
  stroke(g, scroll(len * 0.32, -q * 0.1, q * 0.55, 160, 1.35, 13), w * 0.9, d, w * 0.6, w * 0.8);
  stroke(g, scroll(len * 0.77, q * 0.1, q * 0.55, 200, -1.35, 13), w * 0.9, d, w * 0.6, w * 0.8);
  rosette(g, len * 0.32, -q * 0.1, q * 0.24, d, 5);
  rosette(g, len * 0.77, q * 0.1, q * 0.24, d, 5);
  leaf(g, len * 0.13, 0, len * 0.18, -50, 70, w * 1.5, d);
  leaf(g, len * 0.52, q * 0.1, len * 0.2, 60, -90, w * 1.5, d);
  leaf(g, len * 0.56, -q * 0.15, len * 0.17, 200, 80, w * 1.4, d);
  leaf(g, len * 0.95, -q * 0.2, len * 0.17, 235, -70, w * 1.4, d);
}
