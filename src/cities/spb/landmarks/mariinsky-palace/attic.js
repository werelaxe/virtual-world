/**
 * Mariinsky Palace: the attic over the centre. Six scroll brackets stand on the axes of the columns; between them five
 * framed panels: scrollwork in four, the painted arms of Saint Petersburg in the middle. Two flags: of Russia (left)
 * and of the city.
 */
import { AXES, Y } from './plan.js';

const HALF = 10, DEPTH = 32.8, JUT = 0.5, W = 0.86;
/** Heights: top of the socle, top of the panels' zone, top of the cornice. */
const A = { socle: 22.05, field: 24.85, cornice: 25.75 };

/** The front line with the six breaks, from the back of the left side to the back of the right one. */
function broken(jut, w, half = HALF) {
  const out = [[-half, -DEPTH], [-half, jut]];
  AXES.forEach((x, i) => {
    if (i > 0) out.push([x - w / 2, 0], [x - w / 2, jut]);
    if (i < 5) out.push([x + w / 2, jut], [x + w / 2, 0]);
  });
  out.push([half, jut], [half, -DEPTH]);
  return out;
}

export function attic(g, k, M) {
  const b = Y.cornice, full = !g.far;
  const plain = [[-HALF, -DEPTH], [-HALF, 0], [HALF, 0], [HALF, -DEPTH]];
  const line = full ? broken(JUT, W) : plain;
  // socle with its little cornice
  g.mat(M.band).sweep({ path: line, y: b, profile: full ? [[0, 0], [0.05, 0], [0.05, 0.3], [0, 0.34], [0, 1.2]] : [[0, 0], [0, A.field - b]], caps: false });
  if (full) g.mat(M.trim).sweep({ path: line, y: A.socle - 0.24, profile: [[0, 0], [0.07, 0.05], [0.16, 0.12], [0.16, 0.22], [0, 0.24]], caps: false });
  // the ground of the panels, then the entablature and the blocking course over the brackets
  if (full) {
    g.mat(M.band).sweep({ path: plain, y: A.socle, profile: [[0, -0.05], [0, A.field - A.socle]], caps: false });
    g.mat(M.trim); // the tops of the breaks under the brackets
    for (const x of AXES) g.box({ w: W, h: 0.05, d: JUT + 0.02, x, y: A.socle - 0.06, z: JUT / 2, open: 'kb' });
    for (const x of AXES) g.box({ w: W, h: 0.02, d: JUT, x, y: A.field, z: JUT / 2, open: 'kt' });
  }
  g.mat(M.trim).sweep({ path: line, y: A.field, caps: false, profile: g.mid ? [[0, 0], [0.08, 0.42], [0.34, 0.6], [0.42, 0.9], [0, 0.93]] : full ? [[0, 0], [0.04, 0.02], [0.04, 0.2], [0.08, 0.24], [0.08, 0.42], [0.16, 0.52], [0.34, 0.58], [0.34, 0.74], [0.42, 0.84], [0.42, 0.9], [0, 0.93]] : [[0, 0], [0.42, 0.6], [0.42, 0.9], [0, 0.93]] });
  g.mat(M.band).sweep({ path: line, y: A.cornice, caps: false, profile: [[-0.03, 0], [-0.03, 0.28], [-0.09, 0.3], [-0.09, Y.attic - A.cornice - 0.22]] });
  g.mat(M.trim).sweep({ path: line, y: Y.attic - 0.34, caps: false, profile: [[-0.09, 0], [0.03, 0.04], [0.03, 0.22], [-0.09, 0.24]] });
  g.mat(M.green).sweep({ path: line, y: Y.attic - 0.12, caps: false, profile: [[0.02, 0], [0.09, 0], [0.09, 0.07], [-0.5, 0.17]] });
  g.quad([-HALF, Y.attic + 0.02, 0], [HALF, Y.attic + 0.02, 0], [HALF, Y.attic + 0.02, -DEPTH], [-HALF, Y.attic + 0.02, -DEPTH]);
  // the back
  g.mat(M.plain).flood(0).quad([HALF, b, -DEPTH], [-HALF, b, -DEPTH], [-HALF, Y.attic, -DEPTH], [HALF, Y.attic, -DEPTH]);
  sides(g, M);
  if (full) {
    const br = g.part((p) => bracket(p, M)), scrolls = g.part((p) => scrollwork(p, M));
    for (const x of AXES) g.put(br, x, A.socle - 0.02, 0);
    for (let i = 0; i < 5; i++) {
      const x = (AXES[i] + AXES[i + 1]) / 2;
      g.push().at(x, A.socle + 0.22, 0);
      field(g, M, 2.46, 2.3);
      if (i !== 2) g.put(scrolls, 0, 1.15, 0.03);
      g.pop();
      if (g.near) { // the lamps that light the panels from their foot
        g.mat(M.iron).box({ w: 0.3, h: 0.2, d: 0.16, x, y: b + 0.5, z: 0.42 }).box({ w: 0.05, h: 0.5, d: 0.05, x, y: b, z: 0.42, open: 'bt' });
      }
    }
    g.push().at(0, A.socle + 1.37, 0.03); arms(g, k, M); g.pop();
  }
  for (const s of [-1, 1]) flag(g, k, M, s);
  if (full) lantern(g, k, M);
}

/** On the lid of the attic, behind the flags: the little cupola of the palace chapel with its gilded cross, a hipped skylight. */
function lantern(g, k, M) {
  const y = Y.attic + 0.1, box = (x0, x1, z0, z1, y0) => [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]];
  g.mat(M.green).box({ w: 2.4, d: 2.4, h: 0.5, x: 0, y, z: -9, open: 'b' }).lathe({ profile: [[1.5, 0.5], [1.3, 0.75], [0.5, 1.15], [0.2, 1.5], [0, 1.7]], sides: 8, y, z: -9 });
  if (!g.near) g.mat(M.gold).box({ w: 0.12, h: 1.2, d: 0.12, y: y + 1.6, z: -9 });
  else g.mat(M.gold).ball({ r: 0.14, y: y + 1.62, z: -9 }).box({ w: 0.07, h: 1.1, d: 0.07, y: y + 1.8, z: -9 }).box({ w: 0.5, h: 0.07, d: 0.07, y: y + 2.4, z: -9 });
  const a = box(-9.6, -4.4, -10.5, -4, y), b = box(-9.6, -4.4, -10.5, -4, y + 0.35), c = box(-8, -6, -8.9, -5.6, y + 2.1);
  const band = (p, q) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(p[i], p[j], q[j], q[i]); } };
  g.mat(M.green); band(a, b);
  g.mat(M.glass); band(b, c); g.quad(...c);
  g.mat(M.metal);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.tube({ path: [b[i], c[i], c[j]], r: 0.06, segments: 4 }); if (g.near) for (const t of [0.25, 0.5, 0.75]) g.tube({ path: [b[i].map((v, m) => v + (b[j][m] - v) * t), c[i].map((v, m) => v + (c[j][m] - v) * t)], r: 0.03, segments: 4 }); }
}

/** A frame in two steps round a sunk field, foot at 0. */
function field(g, M, w, h) {
  const F = (e, prof) => g.sweepV({ path: [[-w / 2 + e, e], [-w / 2 + e, h - e], [w / 2 - e, h - e], [w / 2 - e, e]], closed: true, profile: prof, z: 0 });
  g.mat(M.trim);
  F(0.1, [[0, 0], [0.12, 0], [0.12, 0.05], [0.07, 0.1], [0, 0.1]]);
  if (g.near) F(0.34, [[0, 0], [0.04, 0], [0.09, 0.05], [0.09, 0.1], [0, 0.12]]);
}

/** A tall S bracket: a volute rolled forward at the top, a small one at the foot, an acanthus leaf down its face. */
function bracket(g, M) {
  const H = A.field - A.socle, w = 0.62;
  // [forward, up] along the face
  const face = [[0.36, 0.02], [0.46, 0.14], [0.45, 0.34], [0.33, 0.5], [0.24, 0.8], [0.22, 1.15], [0.29, 1.55], [0.44, 1.9], [0.62, 2.12], [0.7, 2.36], [0.64, 2.6], [0.5, H]];
  const pts = [[0, 0], ...face, [0, H]];
  g.mat(M.scroll);
  if (!g.near) { g.push().rotY(-90); g.extrude({ pts: [0, 1, 4, 6, 9, 11, 12, 13].map((i) => pts[i]), z0: -w / 2, z1: w / 2 }); g.pop(); return; }
  g.push().rotY(-90);
  g.extrude({ pts, z0: -w / 2, z1: w / 2 });
  for (const s of [-1, 1]) for (const [x, y, r] of [[0.42, 2.38, 0.24], [0.3, 0.24, 0.15]]) { // eyes of the volutes on both cheeks
    g.push().at(x, y, (s * w) / 2).rotX(s > 0 ? 90 : -90);
    g.lathe({ profile: [[r, 0], [r, 0.05], [r * 0.72, 0.03], [r * 0.45, 0.03], [r * 0.4, 0.08], [0, 0.09]], segments: 10 });
    g.pop();
  }
  g.pop();
  // flutes and the leaf along the face
  for (const x of [-0.24, 0, 0.24]) g.tube({ path: face.slice(1).map((p) => [x, p[1], p[0]]), r: x ? 0.045 : 0.07, segments: 5 });
  g.box({ w: w + 0.12, h: 0.12, d: 0.62, y: H - 0.12, z: 0.31, open: 'kt' });
}

/** A spiral in the plane of the wall from `(x, y)`: `[x, y]` points, `turn` = +1 anticlockwise. */
function spiral(x, y, r, from, turn, n = 14, rounds = 1.5) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = ((from + turn * t * rounds * 360) * Math.PI) / 180, q = r * (1 - 0.82 * t);
    out.push([x + Math.cos(a) * q, y + Math.sin(a) * q, 0.05 + 0.03 * t]);
  }
  return out;
}

/** The carved panel, middle at 0: a mask between four branches that roll up into rosettes. */
function scrollwork(g, M) {
  g.mat(M.scroll);
  if (!g.near) { g.box({ w: 1.7, h: 1.42, d: 0.05, y: -0.71, z: 0.025, open: 'k' }); return; }
  const T = (path, r) => g.tube({ path, r, segments: 4 });
  for (const s of [-1, 1]) {
    T([[s * 0.1, -0.5, 0.05], [s * 0.2, -0.62, 0.05], ...spiral(s * 0.52, -0.34, 0.32, s > 0 ? 225 : -45, s, 14)], 0.05);
    T([[s * 0.12, 0.45, 0.05], [s * 0.22, 0.6, 0.05], ...spiral(s * 0.52, 0.36, 0.3, s > 0 ? 135 : 45, -s, 14)], 0.05);
    T([[s * 0.1, 0, 0.06], [s * 0.3, 0.05, 0.07], [s * 0.6, 0, 0.06], [s * 0.82, -0.12, 0.05], [s * 0.82, -0.6, 0.04]], 0.045);
    T([[s * 0.6, 0, 0.06], [s * 0.82, 0.14, 0.05], [s * 0.83, 0.6, 0.04]], 0.04);
    for (const y of [-0.34, 0.36]) g.ball({ r: 0.1, x: s * 0.52, y: y - 0.1, z: 0.05 });
    for (const [x, y] of [[0.3, 0.66], [0.78, 0.66], [0.3, -0.66], [0.8, -0.68], [0.86, 0]]) g.push().at(s * x, y, 0.03).scale(1, 0.7, 0.5).ball({ r: 0.09, y: -0.09 }).pop();
  }
  // the mask with its leafy crown
  g.push().at(0, 0.02, 0.04).scale(0.8, 1, 0.55); g.ball({ r: 0.2, y: -0.24 }); g.pop();
  for (const x of [-0.13, 0, 0.13]) T([[x * 0.6, 0.1, 0.08], [x, 0.3, 0.1], [x * 1.8, 0.42, 0.06]], 0.045);
  T([[-0.07, -0.18, 0.12], [0, -0.42, 0.1], [0, -0.6, 0.05]], 0.06);
}

/** The arms of Saint Petersburg, middle at 0: the sceptre over two crossed anchors, two more sceptres behind the shield, the blue ribbon, the crown. */
function arms(g, k, M) {
  const F = k.KIND.flat, C = (h) => k.mat(F, h, { flood: 1 }), blue = C('#6E9CC4'), shield = C('#B4637E'), pale = C('#D8D2C4');
  // shield: straight sides, a point below
  const S = (w, h) => [[-w / 2, h / 2], [-w / 2, -h * 0.34], [-w * 0.42, -h * 0.44], [-w * 0.12, -h * 0.47], [0, -h / 2], [w * 0.12, -h * 0.47], [w * 0.42, -h * 0.44], [w / 2, -h * 0.34], [w / 2, h / 2]];
  g.push().at(0, -0.18, 0);
  g.mat(M.gold).extrude({ pts: S(1.06, 1.24), z0: 0, z1: 0.13, back: false });
  g.mat(shield).extrude({ pts: S(0.96, 1.14), z0: 0.12, z1: 0.17, back: false });
  if (!g.near) { g.pop(); g.mat(blue); for (const s of [-1, 1]) g.box({ w: 0.24, h: 1.3, d: 0.08, x: s * 0.68, y: -0.8, z: 0.04, open: 'k' }); g.mat(M.gold).box({ w: 0.6, h: 0.42, d: 0.2, y: 0.5, z: 0.1, open: 'k' }); return; }
  const T = (path, r, m) => g.mat(m).tube({ path, r, segments: 5 });
  T([[0, -0.46, 0.21], [0, 0.42, 0.21]], 0.026, M.gold);
  g.mat(M.gold).ball({ r: 0.06, y: 0.4, z: 0.21 });
  for (const s of [-1, 1]) {
    T([[s * 0.34, -0.36, 0.2], [-s * 0.32, 0.36, 0.2]], 0.024, pale); // shaft
    T([[-s * 0.42, 0.24, 0.2], [-s * 0.2, 0.46, 0.2]], 0.02, pale); // stock
    T([[s * 0.1, -0.42, 0.2], [s * 0.3, -0.42, 0.2], [s * 0.4, -0.28, 0.2], [s * 0.42, -0.1, 0.2]], 0.022, pale); // flukes
  }
  g.pop();
  for (const s of [-1, 1]) {
    T([[s * 0.72, -0.95, 0.06], [-s * 0.05, 0.1, 0.03], [s * -0.66, 0.92, 0.06]], 0.035, M.gold); // sceptres behind the shield
    g.mat(M.gold).ball({ r: 0.1, x: s * 0.68, y: 0.84, z: 0.08 }).ball({ r: 0.08, x: s * 0.72, y: -1.05, z: 0.08 });
    // the ribbon of St Andrew falls in folds
    T([[0, -0.88, 0.1], [s * 0.3, -0.82, 0.14], [s * 0.55, -0.62, 0.08], [s * 0.72, -0.38, 0.14], [s * 0.6, -0.12, 0.08], [s * 0.76, 0.14, 0.14], [s * 0.62, 0.36, 0.08], [s * 0.72, 0.56, 0.12], [s * 0.4, 0.52, 0.08]], 0.085, blue);
  }
  // the crown: a red cap, a gilded band, six arches and a small cross
  g.push().at(0, 0.46, 0.14).scale(1, 1, 0.55);
  g.mat(C('#9C3B40')).lathe({ profile: [[0.24, 0.06], [0.3, 0.22], [0.22, 0.4], [0, 0.46]], segments: 10 });
  g.mat(M.gold).lathe({ profile: [[0.25, 0], [0.27, 0.02], [0.27, 0.1], [0.24, 0.12]], segments: 10 });
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3, [s, c] = [Math.sin(a), Math.cos(a)]; g.tube({ path: [[s * 0.26, 0.1, c * 0.26], [s * 0.33, 0.24, c * 0.33], [s * 0.22, 0.42, c * 0.22], [0, 0.49, 0]], r: 0.028, segments: 4 }); }
  g.ball({ r: 0.06, y: 0.48 }).box({ w: 0.04, h: 0.16, d: 0.04, y: 0.58 }).box({ w: 0.12, h: 0.04, d: 0.04, y: 0.65 });
  g.pop();
}

/** The long sides over the roofs: flat strips and frames, one carved panel next to the front. */
function sides(g, M) {
  if (g.far) return;
  const n = 8, bay = DEPTH / n;
  for (const s of [-1, 1]) {
    g.push().at(s * HALF, 0, 0).rotY(s * 90);
    for (let i = 0; i <= n; i++) {
      const x = -s * -1 * (i === 0 ? 0.3 : i === n ? DEPTH - 0.4 : i * bay);
      g.mat(M.trim).box({ w: 0.62, h: A.field - A.socle, d: 0.14, x, y: A.socle, z: 0.07, open: 'kbt' });
    }
    if (g.near) for (let i = 0; i < n; i++) {
      g.push().at(s * (i + 0.5) * bay, A.socle + 0.22, 0);
      field(g, M, 2.5, 2.3);
      if (i === 0) { g.push().at(0, 1.15, 0.03); scrollwork(g, M); g.pop(); }
      g.pop();
    }
    g.pop();
  }
}

/** A flag mast on its silvery bud, two metres high; the cloth hangs away from the wind, to the left. */
function flag(g, k, M, s) {
  const F = k.KIND.flat, x = s * 1.95, z = -2.6, top = Y.flag, y0 = Y.attic + 0.1;
  if (g.mid) g.mat(M.knob).lathe({ profile: [[0.36, 0], [0.18, 0.35], [0.47, 0.95], [0.1, 1.8]], x, y: y0, z, segments: 5 });
  if (g.near) g.mat(M.knob).lathe({ profile: [[0.36, 0], [0.36, 0.14], [0.2, 0.26], [0.16, 0.4], [0.34, 0.62], [0.47, 0.88], [0.45, 1.12], [0.28, 1.42], [0.12, 1.7], [0.08, 1.95]], x, y: y0, z, segments: g.seg(12), lobes: 8, lobeDepth: 0.06 });
  g.mat(k.mat(F, '#C9CBC8', { flood: 0.4 })).cyl({ r: 0.065, r2: 0.045, h: top - y0, x, y: y0, z, sides: g.near ? 7 : 3, caps: false });
  if (g.near) g.mat(M.gold).ball({ r: 0.11, x, y: top - 0.05, z });
  const n = g.far ? 1 : g.near ? 9 : 3, wide = 2.7, high = 1.8, foot = top - 0.25 - high;
  const P = (u, v) => [x - 0.06 - wide * u * (0.88 - 0.12 * (1 - v)), foot + v * high * (1 - 0.1 * u) - 0.75 * u - 0.25 * u * u, z + 0.24 * Math.sin(u * 6 + s) * u + 0.06 * v * u];
  const rows = s < 0 ? ['#C9302C', '#2A4C9B', '#EFEFEC'] : ['#C22F3A'];
  rows.forEach((c, j) => {
    g.mat(k.mat(F, c, { flood: 0.5 }));
    const [v0, v1] = [j / rows.length, (j + 1) / rows.length];
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [i / n, (i + 1) / n], q = [P(u1, v0), P(u0, v0), P(u0, v1), P(u1, v1)];
      g.quad(...q); g.quad(...q.slice().reverse());
    }
  });
  if (s > 0 && g.near) { // the anchors and the sceptre of the city flag
    for (const [pts, c] of [[[[0.32, 0.22], [0.68, 0.8]], '#E8E4DA'], [[[0.68, 0.22], [0.32, 0.8]], '#E8E4DA'], [[[0.5, 0.15], [0.5, 0.86]], '#D8B24A'], [[[0.6, 0.18], [0.74, 0.3]], '#E8E4DA'], [[[0.4, 0.18], [0.26, 0.3]], '#E8E4DA']]) {
      g.mat(k.mat(F, c, { flood: 0.5 }));
      const path = []; for (let i = 0; i <= 5; i++) path.push(P(pts[0][0] + ((pts[1][0] - pts[0][0]) * i) / 5, pts[0][1] + ((pts[1][1] - pts[0][1]) * i) / 5));
      g.tube({ path, r: 0.035, segments: 4 });
    }
  }
}
export { HALF as ATTIC_HALF, DEPTH as ATTIC_DEPTH };
