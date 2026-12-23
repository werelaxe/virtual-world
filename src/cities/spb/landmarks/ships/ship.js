/**
 * Parts of the ships that lie in the city for good and that OSM maps as buildings: the icebreaker, the submarines, the
 * sailing ships of the restaurants (life.md 8.5). Used by the models krasin, submarine-s189, submarine-d2, blagodat and
 * magadan. Pure functions over the landmark kit: no DOM, no three.js.
 *
 * Local frame of a ship: y = 0 at the still waterline, +z the bow, +x to port. `u` runs 0..1 from the stern to the stem.
 */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * The shape of a hull.
 *
 * @param {Object} o
 * @param {number} o.stern @param {number} o.bow z of the ends at the deck @param {number} o.beam greatest beam at the deck
 * @param {(u: number) => number} o.top height of the deck edge over the water
 * @param {number} [o.bowLen] part of the length the bow takes (0.3) @param {number} [o.bp] @param {number} [o.bq] its fullness:
 *   half beam = (1 - t^bp)^(1/bq)
 * @param {number} [o.sternLen] (0.2) @param {number} [o.sp] @param {number} [o.transom] half beam left at the stern, 0..1
 * @param {number} [o.rake] of the stem, m: its head is that far ahead of its foot at the water @param {number} [o.trake] the
 *   same of the stern @param {number} [o.tumble] how much wider the hull is at the water than at the deck, 0..1
 * @param {number} [o.flare] how much the bow draws in towards the water, 0..1 @param {number} [o.under] how much the
 *   section draws in per metre below the water
 */
export function shipHull(o) {
  const L = o.bow - o.stern, H = o.beam / 2;
  const bl = o.bowLen ?? 0.3, bp = o.bp ?? 2.2, bq = o.bq ?? 1.6, sl = o.sternLen ?? 0.2, sp = o.sp ?? 2, tr = o.transom ?? 0.5;
  const rake = o.rake ?? 2, trake = o.trake ?? 1, tumble = o.tumble ?? 0, flare = o.flare ?? 0.35, under = o.under ?? 0.14;
  const point = (u, y) => {
    const t = clamp((u - 1 + bl) / bl, 0, 1), s = clamp((sl - u) / sl, 0, 1);
    const w = H * Math.pow(Math.max(0, 1 - Math.pow(t, bp)), 1 / bq) * (1 - (1 - tr) * Math.pow(s, sp));
    const f = 1 - y / o.top(u); // 0 at the deck, 1 at the water
    let x = w * (1 + tumble * Math.min(1, f) * (1 - t)) * (1 - flare * t * t * Math.pow(clamp(f, 0, 1.2), 1.2)) * (1 - (o.sternDraw ?? 0.3) * s * s * clamp(f, 0, 1.2));
    if (y < 0) x *= Math.max(0, 1 + under * y);
    return [Math.max(0, x), y, o.stern + u * L - rake * Math.pow(t, 1.3) * f + trake * s * s * f];
  };
  /** the station that passes `z` at a height */
  const uAt = (z, y) => {
    let a = 0, b = 1;
    for (let k = 0; k < 22; k++) {
      const m = (a + b) / 2;
      if (point(m, y)[2] < z) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  return {
    o, L, H, point, uAt, top: o.top,
    /** half beam at a place and a height */
    half: (z, y) => point(uAt(z, y), y)[0],
    /** height of the deck edge at `z` */
    deck: (z) => o.top(uAt(z, o.top(clamp((z - o.stern) / L, 0, 1)))),
  };
}

/** Stations from stern to stem, closer together where the hull bends. */
export function stations(H, nStern, nMid, nBow) {
  const bl = H.o.bowLen ?? 0.3, sl = H.o.sternLen ?? 0.2;
  const out = [];
  for (let i = 0; i < nStern; i++) out.push(sl * (1 - Math.cos((i / nStern) * Math.PI * 0.5)));
  for (let i = 0; i < nMid; i++) out.push(sl + ((1 - bl - sl) * i) / nMid);
  for (let i = 0; i <= nBow; i++) out.push(1 - bl + bl * Math.sin((i / nBow) * Math.PI * 0.5));
  return out;
}

/**
 * The plating on both sides, one smooth surface across the paint.
 * @param {number[]} us stations @param {{y: (u: number) => number, mat?: Object}[]} rows from the top down: `mat` paints the
 *   strake below the row @param {{ends?: boolean, inside?: number}} [opt] `ends` false: no transom; `inside`: seen from
 *   within, that far in from the outside (the inner face of a bulwark)
 */
export function plating(g, H, us, rows, opt = {}) {
  const off = opt.inside || 0;
  const G = us.map((u) => rows.map((r) => {
    const p = H.point(u, r.y(u));
    return [Math.max(0, p[0] - off), p[1], p[2]];
  }));
  const R = rows.length, S = us.length;
  const N = G.map((row, i) => row.map((p, j) => {
    const a = G[Math.min(S - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], c = row[Math.min(R - 1, j + 1)], d = row[Math.max(0, j - 1)];
    const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
    let nx = ay * cz - az * cy, ny = az * cx - ax * cz, nz = ax * cy - ay * cx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return [1, 0, 0];
    const s = (nx < 0 || (Math.abs(nx) < 1e-6 && nz < 0 && i > S / 2) ? -1 : 1) * (off ? -1 : 1);
    return [(nx * s) / l, (ny * s) / l, (nz * s) / l];
  }));
  for (const side of [1, -1]) {
    let run = 0;
    for (let j = 0; j + 1 < R; j++) {
      if (!rows[j].mat) continue;
      g.mat(rows[j].mat);
      const v0 = g.nv;
      run = 0;
      for (let i = 0; i < S; i++) {
        if (i) run += Math.hypot(G[i][j][0] - G[i - 1][j][0], G[i][j][2] - G[i - 1][j][2]);
        for (const q of [j, j + 1]) g.vert(G[i][q][0] * side, G[i][q][1], G[i][q][2], N[i][q][0] * side, N[i][q][1], N[i][q][2], run, G[i][q][1]);
      }
      for (let i = 0; i + 1 < S; i++) {
        const a = v0 + 2 * i, b = a + 1, c = a + 3, d = a + 2; // a top aft, b below, c below ahead, d top ahead
        if ((side > 0) !== !!off) g.quadi(a, d, c, b);
        else g.quadi(a, b, c, d);
      }
    }
  }
  if (opt.ends === false || off) return;
  // the flat of the stern
  for (let j = 0; j + 1 < R; j++) {
    if (!rows[j].mat || G[0][j][0] < 0.05) continue;
    g.mat(rows[j].mat);
    const a = G[0][j], b = G[0][j + 1];
    g.quad([a[0], a[1], a[2]], [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]]);
  }
}

/** A deck between the sides from station to station: `y(u)` its height, `inset` metres in from the plating. */
export function deckOf(g, H, us, y, mat, inset = 0.05) {
  g.mat(mat);
  for (let i = 0; i + 1 < us.length; i++) {
    const a = H.point(us[i], y(us[i])), b = H.point(us[i + 1], y(us[i + 1]));
    const wa = Math.max(0.01, a[0] - inset), wb = Math.max(0.01, b[0] - inset);
    if (wa < 0.02 && wb < 0.02) continue;
    g.quad([-wa, a[1], a[2]], [wa, a[1], a[2]], [wb, b[1], b[2]], [-wb, b[1], b[2]], [[-wa, a[2]], [wa, a[2]], [wb, b[2]], [-wb, b[2]]]);
  }
}

/** A flat panel on a wall: middle of its foot (x, z), outward normal, `out` metres before the wall. */
export function panel(g, x, y, z, nx, nz, w, h, out = 0.03) {
  const px = x + nx * out, pz = z + nz * out, rx = nz * (w / 2), rz = -nx * (w / 2);
  g.quad([px - rx, y, pz - rz], [px + rx, y, pz + rz], [px + rx, y + h, pz + rz], [px - rx, y + h, pz - rz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/** A round scuttle in its ring: middle (x, y, z). */
export function scuttle(g, Q, x, y, z, nx, nz, r = 0.2) {
  const l = Math.hypot(nx, nz) || 1;
  nx /= l;
  nz /= l;
  const n = 8, disc = (rad, out, m) => {
    g.mat(m);
    const P = [];
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI * 2;
      P.push([x + nx * out + nz * Math.cos(a) * rad, y + Math.sin(a) * rad, z + nz * out - nx * Math.cos(a) * rad]);
    }
    g.face(P);
  };
  if (Q.ring) disc(r * 1.32, 0.03, Q.ring);
  disc(r, 0.05, Q.pane);
}

/** A row of scuttles along both sides of the hull at a height. */
export function scuttles(g, Q, H, y, z0, z1, step, r = 0.2) {
  for (let z = z0; z <= z1 + 1e-6; z += step) {
    const a = H.half(z - 0.5, y), b = H.half(z + 0.5, y), w = H.half(z, y);
    for (const s of [1, -1]) scuttle(g, Q, s * w, y, z, s, a - b, r);
  }
}

/**
 * A storey of a deckhouse over a symmetric plan: walls, the deck on top with its overhang, windows.
 * @param {Object} o
 * @param {number[][]} o.plan port half from the front to the back `[x, z]`; the front runs across at the first point
 * @param {number} o.y @param {number} o.h @param {Object} o.wall @param {Object} [o.roof] deck on top @param {number} [o.over]
 *   overhang (0.35) @param {Object} [o.edge] paint of its edge
 * @param {{w: number, h: number, y: number, step: number, round?: boolean, sides?: string, mat?: Object}} [o.win] windows: `sides`
 *   letters f (front), s (sides), b (back)
 */
export function tier(g, Q, o) {
  const half = o.plan, n = half.length;
  const ring = [...half.map(([x, z]) => [x, z]), ...half.map(([x, z]) => [-x, z]).reverse()];
  g.mat(o.wall);
  const M = ring.length;
  for (let i = 0; i < M; i++) {
    const a = ring[i], b = ring[(i + 1) % M];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.02) continue;
    // ring: front port, back port, back starboard, front starboard: seen from above it runs with the outside on the left
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
    const s = nx * (a[0] + b[0]) + nz * (a[1] + b[1] - half[0][1] - half[n - 1][1]) < 0 ? -1 : 1;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ox = nx * s, oz = nz * s;
    g.mat(o.wall);
    panel(g, mx, o.y, mz, ox, oz, len, o.h, 0);
    const w = o.win;
    const kind = i === n - 1 ? 'b' : i === M - 1 ? 'f' : Math.abs(oz) > 0.6 ? 'f' : 's';
    if (!w || g.far || !(w.sides || 'fsb').includes(kind) || len < w.w + 0.3) continue;
    const c = Math.max(1, Math.round((len - 0.3) / w.step));
    for (let k = 0; k < c; k++) {
      const f = (k + 0.5) / c, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      if (w.round) {
        if (g.near) scuttle(g, Q, x, o.y + w.y, z, ox, oz, w.w / 2);
        continue;
      }
      if (g.near && Q.ring) {
        g.mat(Q.ring);
        panel(g, x, o.y + w.y - 0.05, z, ox, oz, w.w + 0.1, w.h + 0.1, 0.02);
      }
      g.mat(w.mat || Q.pane);
      if (w.lit) g.litAux(w.lit);
      panel(g, x, o.y + w.y, z, ox, oz, w.w, w.h, 0.045);
    }
  }
  if (o.roof) {
    const e = o.over ?? 0.35, zc = (half[0][1] + half[n - 1][1]) / 2;
    const grow = ring.map(([x, z]) => [x + Math.sign(x) * e, z + Math.sign(z - zc) * e]);
    g.mat(o.edge || o.wall);
    g.prism({ pts: grow, y0: o.y + o.h - 0.02, y1: o.y + o.h + 0.12, top: false, bottom: !g.far });
    g.mat(o.roof);
    g.prism({ pts: grow, y0: o.y + o.h, y1: o.y + o.h + 0.12, sides: false, bottom: false });
  }
}

/** A guard rail along points `[x, y, z]` of a deck edge: near posts and three wires, mid the top rail only. */
export function rail(g, mat, pts, o = {}) {
  if (g.far) return;
  const h = o.h ?? 1.05, r = o.r ?? 0.028;
  g.mat(mat);
  g.tube({ path: pts.map(([x, y, z]) => [x, y + h, z]), r: g.near ? r : r * 1.6, segments: g.near ? 4 : 3 });
  if (!g.near) return;
  for (const f of o.wires || [0.36, 0.68]) g.tube({ path: pts.map(([x, y, z]) => [x, y + h * f, z]), r: r * 0.55, segments: 3 });
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], c = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (o.step ?? 1.6)));
    for (let k = i ? 1 : 0; k <= c; k++) {
      const t = k / c;
      g.cyl({ r: r * 0.85, h, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, segments: 4, caps: false });
    }
  }
}

/** Points along the edge of the hull's deck on one side, for a rail. */
export function edge(H, side, z0, z1, step, inset = 0.15, up = 0) {
  const out = [];
  const n = Math.max(1, Math.round((z1 - z0) / step));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n, y = H.deck(z);
    out.push([side * Math.max(0.02, H.half(z, y) - inset), y + up, z]);
  }
  return out;
}

/** A ship's boat under its cover, keel at y, hung on a pair of davits on the side `s` (0: none). */
export function boat(g, Q, x, y, z, len, s = 0, reach = 1.6) {
  const w = len * 0.155, h = len * 0.13;
  const n = g.near ? 9 : 5, rings = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, f = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6))) + 0.04, sheer = 0.25 * t * t * h;
    const ring = [];
    const m = g.near ? 8 : 6;
    for (let k = 0; k < m; k++) {
      const a = (k / m) * Math.PI * 2;
      const sx = Math.cos(a), sy = Math.sin(a);
      ring.push([x + sx * w * f, y + h * (1 + sheer / h) + (sy < 0 ? sy * h * (0.35 + 0.65 * f) : sy * h * 0.35 * f), z + (t * len) / 2]);
    }
    rings.push(ring);
  }
  g.mat(Q.boat);
  g.loft({ rings, smooth: true, capStart: true, capEnd: true });
  if (g.near) {
    g.mat(Q.cover);
    g.box({ w: w * 2.06, h: 0.08, d: len * 0.72, x, y: y + h - 0.02, z });
  }
  if (!s || g.far) return;
  g.mat(Q.davit);
  for (const dz of [-len * 0.34, len * 0.34]) {
    const foot = x + s * reach;
    g.tube({ path: [[foot, y - 0.9, z + dz], [foot, y + h * 2.1, z + dz], [foot - s * reach * 0.35, y + h * 3.0, z + dz], [x, y + h * 3.1, z + dz]], r: 0.09, segments: g.near ? 6 : 4 });
    if (g.near) g.tube({ path: [[x, y + h * 3.05, z + dz], [x, y + h * 1.2, z + dz]], r: 0.03, segments: 3 });
  }
}

/** A cowl ventilator: its mouth towards +z. */
export function cowl(g, Q, x, y, z, h, r) {
  g.mat(Q.vent);
  g.tube({ path: [[x, y, z], [x, y + h, z], [x, y + h + r * 1.6, z + r * 0.5], [x, y + h + r * 2.3, z + r * 1.6]], r, segments: g.seg(8, 6, 4) });
  if (!g.near) return;
  g.push().at(x, y + h + r * 2.3, z + r * 1.6).rotX(90);
  g.lathe({ profile: [[r, 0], [r * 1.7, r * 1.1]], segments: g.seg(12, 6), capTop: false, capBottom: false });
  g.mat(Q.ventIn);
  g.cyl({ r: r * 1.55, h: 0.02, y: r * 0.9, segments: g.seg(12, 6) });
  g.pop();
}

/** A flag on a staff that stands at (x, y, z), flying towards -z. `bars`: stripes from the top down, or a painter. */
export function flag(g, Q, x, y, z, staff, w, h, bars, lean = 0) {
  if (g.far) return;
  g.push().at(x, y, z).rotX(lean);
  g.mat(Q.staff);
  g.cyl({ r: 0.05, h: staff, segments: g.seg(6, 4) });
  const n = g.near ? 7 : 2;
  const wave = (f, v) => 0.11 * w * f * Math.sin(f * 7 + v * 0.8);
  const at = (f, v) => [wave(f, v), staff - 0.05 - h * (1 - v) - f * f * h * 0.12, -f * w];
  const strip = (v0, v1, m, f0 = 0, f1 = 1) => {
    g.mat(m);
    for (let i = 0; i < n; i++) {
      const a = f0 + ((f1 - f0) * i) / n, b = f0 + ((f1 - f0) * (i + 1)) / n;
      g.quad(at(a, v0), at(b, v0), at(b, v1), at(a, v1));
      g.quad(at(b, v0), at(a, v0), at(a, v1), at(b, v1));
    }
  };
  if (Array.isArray(bars)) bars.forEach((m, k) => strip(1 - (k + 1) / bars.length, 1 - k / bars.length, m));
  else bars(strip, at);
  g.pop();
}

/** The Russian tricolour for `flag`. */
export const tricolour = (Q) => [Q.flagW, Q.flagB, Q.flagR];

/** The naval ensign for `flag`: a blue saltire on white. */
export const ensign = (g, Q) => (strip, at) => {
  strip(0, 1, Q.flagW);
  g.mat(Q.flagB);
  const n = g.near ? 8 : 2, b = 0.1;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const f = i / n, e = (i + 1) / n, v = (q) => (s > 0 ? q : 1 - q);
    const P = [[f, v(f) - b], [e, v(e) - b], [e, v(e) + b], [f, v(f) + b]].map(([q, y]) => at(q, clamp(y, 0, 1)));
    for (const [d, order] of [[0.012, [0, 1, 2, 3]], [-0.012, [1, 0, 3, 2]]]) g.quad(...order.map((k) => [P[k][0] - d, P[k][1], P[k][2]]));
  }
};

/** A gangway from (x0, y0) to (x1, y1) across the ship at z. */
export function gangway(g, Q, x0, y0, x1, y1, z, w = 1.3) {
  if (x1 < x0) [x0, y0, x1, y1] = [x1, y1, x0, y0];
  const len = Math.hypot(x1 - x0, y1 - y0), deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  g.push().at(x0, y0, z).rotZ(deg);
  g.mat(Q.plank);
  g.box({ w: len, h: 0.1, d: w, x: len / 2, y: -0.05 });
  if (g.near) for (let x = 0.4; x < len; x += 0.45) g.box({ w: 0.05, h: 0.03, d: w, x, y: 0.05 });
  g.mat(Q.rail);
  for (const s of [-1, 1]) {
    g.box({ w: len, h: 0.16, d: 0.06, x: len / 2, y: -0.1, z: (s * w) / 2 });
    g.box({ w: len, h: 0.05, d: 0.05, x: len / 2, y: 1.0, z: (s * w) / 2 });
    if (g.near) {
      g.box({ w: len, h: 0.03, d: 0.03, x: len / 2, y: 0.5, z: (s * w) / 2 });
      const n = Math.max(1, Math.round(len / 1.4));
      for (let k = 0; k <= n; k++) g.box({ w: 0.05, h: 1.0, d: 0.05, x: clamp((k * len) / n, 0.03, len - 0.03), z: (s * w) / 2 });
    }
  }
  g.pop();
}

/** An anchor against the plating at (z, y), both sides. */
export function anchors(g, Q, H, z, y, k = 1) {
  if (!g.near) return;
  for (const s of [1, -1]) {
    const x = H.half(z, y), d = (Math.atan2(H.half(z - 1, y) - H.half(z + 1, y), 2) * 180) / Math.PI;
    g.push().at(s * (x + 0.1), y, z).rotY(s * (90 - d));
    g.mat(Q.iron);
    g.box({ w: 0.2 * k, h: 1.5 * k, d: 0.2 * k, y: -0.9 * k });
    g.box({ w: 1.5 * k, h: 0.28 * k, d: 0.3 * k, y: -1.1 * k });
    for (const e of [-1, 1]) g.box({ w: 0.24 * k, h: 0.75 * k, d: 0.16 * k, x: e * 0.62 * k, y: -0.95 * k });
    g.cyl({ r: 0.42 * k, h: 0.02, y: 0.5 * k, segments: 10 });
    g.pop();
  }
}

/** A fender of tyres between the ship and the wall. */
export function fender(g, Q, x, y, z, r = 0.5) {
  if (g.far) return;
  g.mat(Q.rubber);
  g.push().at(x, y, z).rotZ(90);
  g.torus({ R: r, r: r * 0.42, y: 0, segments: g.seg(12, 7) });
  g.pop();
}

/** A mooring line hanging between two points. */
export function line(g, Q, a, b, sag = 0.8, r = 0.04) {
  if (!g.near) return;
  g.mat(Q.rope);
  const n = 6, path = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    path.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  g.tube({ path, r, segments: 4 });
}

/** The walkable decks and the hull as an obstacle. @param {Object} c collision builder @param {number} low @param {number} rim */
export function hullRing(H, y, n = 26, out = 0.2) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const p = H.point(i / n, y);
    P.push([p[0] + out, p[2]]);
  }
  for (let i = n; i >= 0; i--) {
    const p = H.point(i / n, y);
    P.push([-p[0] - out, p[2]]);
  }
  return P;
}
