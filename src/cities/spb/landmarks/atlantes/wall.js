/**
 * The walls of the New Hermitage that the city sees: Millionnaya, the Winter Canal, the passage to the Small Hermitage (Leo von Klenze, 1842–1851).
 *
 * After photographs from the street (Wikimedia Commons, category New Hermitage). Two square pavilions of three storeys stand forward at the corners, a lower
 * wing between them. Everything is laid in large smooth blocks of pale stone with fine joints on a foot of red granite. Below: windows and niches in frames with
 * a cornice and three acroteria of zinc, in the niches artists of dark zinc; a broad string course. Above: tall windows with a herm on the middle post
 * between pilasters, an ornament of dark zinc over each, a dark ornamental frieze under the cornice; on the pavilions groups of three windows, an artist on a
 * bracket on either side, and over the cornice a third storey of small windows with arabesques between them and a crest of palmettes along the eave.
 *
 * Heights [E], read against the balcony of the porch (9.3 m, plan.js) and people: string course 8.3–9.3, eave of the wing 15.7, main cornice of the
 * pavilions 16.4, their eave 22.3.
 */
export const H = { plinth: 1.35, foot: 2.05, string: 8.3, sill: 9.4, win: 3.3, order: 14.35, wing: 15.7, main: 16.4, attic: 21.3, pavilion: 22.3 };
/** A bay of the wing; how far a pavilion runs back from the street. */
export const BAY = 7.0, DEEP = 21.4;

const ZINC = '#50575E', STONE = '#DCCFAC', WALL = '#D9C9A0';

/** The materials and the pieces that repeat. */
function kitOf(k, g, artist) {
  const K = k.KIND, m = {
    wall: k.mat(K.stone, WALL, { pattern: k.PATTERN.ashlar, param: 62, flood: 0.9 }), stone: k.mat(K.stone, STONE, { flood: 0.95 }), zinc: k.mat(K.flat, ZINC, { flood: 0.6 }), granite: k.mat(K.stone, '#8C5F56', { pattern: k.PATTERN.ashlar, param: 68, flood: 0.6 }),
    frame: k.mat(K.flat, '#59665E'), band: k.mat(K.stone, k.mix(STONE, ZINC, 0.42), { flood: 0.8 }), gutter: k.mat(K.flat, '#4F6B5C'), glass: k.mat(K.glass, '#1C242B'),
  };
  if (g.far) return { m };
  // a leaf of cast zinc: two slopes along a rib, from the origin at `a` degrees from upright
  const leaf = (q, x, y, a, l, w, z = 0.06) => { const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180), P = (u, v, d) => [x + c * u + s * v, y - s * u + c * v, d], t = P(0, l, 0.03), o = P(0, 0, z), e = P(0, l * 0.62, z), L = P(-w / 2, l * 0.6, 0.02), R = P(w / 2, l * 0.6, 0.02); q.face([o, e, L]); q.face([L, e, t]); q.face([o, R, e]); q.face([e, R, t]); };
  const curl = (q, x, y, r, s, turns = 1.25, n = 9, t = 0.035) => q.tube({ path: Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = u * turns * 2 * Math.PI, d = r * (1 - 0.72 * u); return [x + s * (r - Math.cos(a) * d), y + Math.sin(a) * d, 0.05]; }), r: t, segments: 3 });
  const p = {
    // the great palmette with its scrolls, 2 m wide and 1.2 high, y = 0 at its foot
    palmette: g.part((q) => {
      q.mat(m.zinc);
      if (!q.near) { q.face([[-0.95, 0.1, 0.05], [0.95, 0.1, 0.05], [0.8, 0.55, 0.05], [0.35, 0.75, 0.05], [0, 1.15, 0.05], [-0.35, 0.75, 0.05], [-0.8, 0.55, 0.05]]); return; }
      for (let i = -3; i <= 3; i++) leaf(q, 0, 0.32, i * 27, 0.8 - 0.1 * Math.abs(i), 0.2);
      for (const s of [-1, 1]) { curl(q, s * 0.12, 0.2, 0.2, s); curl(q, s * 0.95, 0.42, 0.24, -s); leaf(q, s * 0.62, 0.6, s * 26, 0.42, 0.16); leaf(q, s * 0.8, 0.22, s * 112, 0.34, 0.14); leaf(q, s * 0.42, 0.2, s * 150, 0.24, 0.12); }
      q.ball({ r: 0.09, x: 0, y: 0.3, z: 0.06, segments: 7, rings: 4 });
    }),
    // the candelabrum over the windows of the wing: a vase on a foot between two winged beasts, scrolls to the sides, 2.4 x 1.4
    candelabrum: g.part((q) => {
      q.mat(m.zinc);
      if (!q.near) { q.face([[-1.2, 0, 0.05], [1.2, 0, 0.05], [0.75, 0.45, 0.05], [0.42, 0.85, 0.05], [0.16, 1.4, 0.05], [-0.16, 1.4, 0.05], [-0.42, 0.85, 0.05], [-0.75, 0.45, 0.05]]); return; }
      q.lathe({ profile: [[0.24, 0], [0.24, 0.08], [0.08, 0.16], [0.07, 0.4], [0.2, 0.62], [0.22, 0.78], [0.1, 0.9], [0.13, 1.0], [0.06, 1.12], [0, 1.42]], segments: 7, start: -90, sweep: 180, z: 0.0 });
      for (const s of [-1, 1]) {
        q.tube({ path: [[s * 0.18, 0.05, 0.07], [s * 0.34, 0.2, 0.1], [s * 0.36, 0.48, 0.1], [s * 0.3, 0.7, 0.1], [s * 0.4, 0.82, 0.12]], radii: [0.05, 0.09, 0.09, 0.06, 0.05], segments: 5 });
        for (let i = 0; i < 4; i++) leaf(q, s * 0.42, 0.42, s * (12 + i * 24), 0.5 - 0.05 * i, 0.13, 0.08);
        curl(q, s * 0.58, 0.18, 0.17, s); leaf(q, s * 1.0, 0.1, s * 82, 0.26, 0.14); leaf(q, s * 0.92, 0.28, s * 40, 0.26, 0.12);
      }
      q.box({ w: 2.3, h: 0.07, d: 0.08, z: 0.04, open: 'kb' });
    }),
    // a standing palmette on a cornice
    acroterion: g.part((q) => { q.mat(m.zinc); if (!q.near) { q.face([[-0.2, 0, 0], [0.2, 0, 0], [0.24, 0.3, 0], [0, 0.55, 0], [-0.24, 0.3, 0]]); return; } for (const [z, t] of [[0.05, 0], [-0.05, 180]]) { q.push().at(0, 0, z).rotY(t); for (let i = -2; i <= 2; i++) leaf(q, 0, 0.1, i * 32, 0.44 - 0.06 * Math.abs(i), 0.15, 0.05); q.pop(); } q.box({ w: 0.32, h: 0.12, d: 0.16, open: 'b' }); }),
    // the arabesque between the windows of the third storey, 0.9 x 2.5
    arabesque: g.part((q) => { q.mat(q.near ? m.zinc : m.band); if (!q.near) { q.quad([-0.45, 0, 0.03], [0.45, 0, 0.03], [0.45, 2.5, 0.03], [-0.45, 2.5, 0.03]); return; } q.box({ w: 0.05, h: 2.4, d: 0.05, y: 0.05, z: 0.025, open: 'kb' }); for (let j = 0; j < 4; j++) for (const s of [-1, 1]) { leaf(q, 0, 0.1 + j * 0.6, s * 42, 0.5, 0.18, 0.05); leaf(q, s * 0.36, 0.34 + j * 0.6, s * -30, 0.34, 0.15, 0.05); leaf(q, 0, 0.3 + j * 0.6, s * 88, 0.4, 0.12, 0.05); } leaf(q, 0, 2.2, 0, 0.34, 0.24); }),
    // one unit of the ornamental frieze: 0.6 m
    unit: g.part((q) => { q.mat(m.zinc); for (const a of [-34, 0, 34]) leaf(q, 0, 0.08, a, a ? 0.36 : 0.46, 0.15, 0.05); q.quad([-0.3, 0.02, 0.03], [0.3, 0.02, 0.03], [0.3, 0.08, 0.03], [-0.3, 0.08, 0.03]); }),
    // the woman of dark zinc on the middle post of a window: a herm, her feet a tapering pillar
    herm: g.part((q) => {
      q.mat(m.zinc);
      if (!q.near) { q.quad([-0.16, 0, 0.02], [0.16, 0, 0.02], [0.2, 3.1, 0.02], [-0.2, 3.1, 0.02]); return; }
      q.box({ w: 0.36, h: 0.14, d: 0.24, z: -0.02, open: 'kb' });
      q.lathe({ profile: [[0.1, 0.14], [0.17, 1.6], [0.19, 1.72], [0.15, 1.95], [0.2, 2.25], [0.17, 2.42], [0.07, 2.5], [0.07, 2.56]], segments: 8, start: -100, sweep: 200, z: -0.04 });
      q.ball({ r: 0.13, x: 0, y: 2.7, z: 0.0, segments: 8, rings: 6 });
      q.lathe({ profile: [[0.12, 2.8], [0.2, 3.0], [0.24, 3.04], [0.24, 3.16]], segments: 8, start: -100, sweep: 200, z: -0.04 });
    }),
    artists: ['painter', 'master', 'sculptor'].map((n) => g.part((q) => { q.mat(m.zinc); if (!artist(q, n)) q.figure({ h: 2.3, robe: 'long', cloak: true, pose: 'contrapposto' }); })),
  };
  return { m, p, leaf };
}

/** A box laid on the wall: x its middle, y its foot. */
const lay = (g, x, y, w, h, d, open = g.near ? 'kb' : 'kbt') => g.box({ w, h, d, x, y, z: d / 2, open });
const flat = (g, x, y, w, h, z) => g.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]);
/** Section of a cornice `h` high that comes forward by `p`. */
const cornice = (h, p) => [[0, 0], [p * 0.1, 0], [p * 0.12, h * 0.22], [p * 0.3, h * 0.4], [p * 0.8, h * 0.46], [p * 0.82, h * 0.74], [p, h * 0.94], [p, h], [0, h]];

/** A window sunk into its hole: reveal, glass with bars. `lights` leaves side by side. */
function light(g, m, x, y, w, h, bars = [2, 4], depth = 0.34) {
  g.mat(m.stone).ao(0.72);
  if (g.near) for (const [a, b] of [[[x - w / 2, y], [x + w / 2, y]], [[x + w / 2, y], [x + w / 2, y + h]], [[x + w / 2, y + h], [x - w / 2, y + h]], [[x - w / 2, y + h], [x - w / 2, y]]]) g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -depth], [a[0], a[1], -depth]);
  g.ao(1); g.mat(m.glass).litAux(0.35);
  const z = g.near ? -depth : 0.02;
  flat(g, x, y, w, h, z);
  g.mat(m.frame);
  if (g.near) {
    for (let i = 0; i <= bars[0]; i++) flat(g, x - w / 2 + (w * i) / bars[0] + (i === 0 ? 0.04 : i === bars[0] ? -0.04 : 0), y, i % bars[0] ? 0.06 : 0.08, h, z + 0.03);
    for (let j = 1; j < bars[1]; j++) flat(g, x, y + (h * j) / bars[1] - 0.025, w, 0.05, z + 0.025);
  }
}

/** The framed opening of the lower storey: `n` openings side by side under one cornice; `what` a window or an artist in a niche. */
function lower(g, T, x, n, what, who) {
  const { m, p } = T, w = 1.4, gap = 0.62, W = n * w + (n - 1) * gap, y0 = 2.5, h = 3.4, top = y0 + h;
  for (let i = 0; i < n; i++) {
    const c = x - W / 2 + w / 2 + i * (w + gap);
    if (what === 'niche') {
      const d = 0.62;
      g.mat(m.stone).ao(0.62);
      if (g.near) {
        const [l, r] = [c - w / 2, c + w / 2];
        g.quad([l, y0, 0], [l, y0, -d], [l, top, -d], [l, top, 0]); g.quad([r, y0, -d], [r, y0, 0], [r, top, 0], [r, top, -d]);
        g.quad([l, top, -d], [r, top, -d], [r, top, 0], [l, top, 0]); g.quad([l, y0, 0], [r, y0, 0], [r, y0, -d], [l, y0, -d]);
      }
      g.ao(0.55); flat(g, c, y0, w, h, g.near ? -d : 0.02); g.ao(1);
      if (g.near) { g.mat(m.stone); g.box({ w: 1.1, h: 0.16, d: 0.6, x: c, y: y0, z: -0.24, open: 'kb' }); }
      g.put(p.artists[who % 3], c, y0 + 0.16, g.near ? -0.22 : 0.2, 0, 1.08);
    } else light(g, m, c, y0, w, h, [2, 4]);
  }
  g.mat(m.stone);
  for (let i = 0; i <= n; i++) { const c = x - W / 2 - gap / 2 + i * (w + gap), e = i === 0 || i === n ? 0.5 : 0.44; lay(g, c, y0, e, h, 0.12); if (g.near) { lay(g, c, y0, e + 0.1, 0.16, 0.17); lay(g, c, top - 0.2, e + 0.1, 0.2, 0.18); } }
  const O = W + 2 * gap + 0.1;
  lay(g, x, y0 - 0.3, O + 0.3, 0.3, 0.26);
  lay(g, x, top, O, 0.34, 0.16);
  if (!g.near) { lay(g, x, top + 0.34, O + 0.5, 0.3, 0.4); return; }
  g.push().at(0, top + 0.34, 0); g.sweep({ path: [[x - O / 2, 0], [x - O / 2, 0.16], [x + O / 2, 0.16], [x + O / 2, 0]], profile: cornice(0.36, 0.34) }); g.quad([x - O / 2 - 0.34, 0.36, 0.5], [x + O / 2 + 0.34, 0.36, 0.5], [x + O / 2 + 0.34, 0.36, 0], [x - O / 2 - 0.34, 0.36, 0]); g.pop();
  for (const s of [-1, 0, 1]) g.put(p.acroterion, x + s * (O / 2 + 0.1), top + 0.7, 0.3, 0, s ? 0.85 : 1.1);
}

const pilaster = (g, m, x, y, w, h, d = 0.17, zinc = false) => {
  g.mat(m.stone); lay(g, x, y, w, h, d);
  if (!g.near) return;
  lay(g, x, y, w + 0.12, 0.24, d + 0.05);
  if (zinc) g.mat(m.zinc); lay(g, x, y + h - 0.36, w + 0.05, 0.26, d + 0.04); g.mat(m.stone); lay(g, x, y + h - 0.1, w + 0.18, 0.1, d + 0.09);
};

/** Holes of the wall for `wallOpenings`: only the near level has them. */
const holes = (g, list) => (g.near ? list : []);

/** What runs along a wall from `x0` to `x1`: the granite, the foot, the string course. */
function courses(g, m, L) {
  g.mat(m.granite); g.quad([0, 0, 0.12], [L, 0, 0.12], [L, H.plinth, 0.12], [0, H.plinth, 0.12]); g.quad([0, H.plinth, 0.12], [L, H.plinth, 0.12], [L, H.plinth, 0], [0, H.plinth, 0]);
}

/** The frieze of dark palmettes on a band. The wall goes on 0.2 m behind it: from the street one looks up into the gap. */
function frieze(g, T, L, y, h) {
  g.mat(T.m.band); g.quad([0, y, 0.05], [L, y, 0.05], [L, y + h, 0.05], [0, y + h, 0.05]);
  if (!g.near) return;
  const n = Math.max(1, Math.round(L / 0.66)), s = Math.min(1.2, h / 0.62);
  for (let i = 0; i < n; i++) g.put(T.p.unit, ((i + 0.5) * L) / n, y + 0.06, 0.06, 0, s);
}

/** A run of the wing, `L` long. `skip(x)`: nothing in the lower storey there; `what`: niches or windows. */
function wing(k, g, T, L, { skip = () => false, what = 'niche', seed = 0 } = {}) {
  const { m, p } = T, n = Math.max(1, Math.round(L / BAY)), b = L / n, xs = Array.from({ length: n }, (_, i) => (i + 0.5) * b), W = 3.26, top = H.sill + H.win;
  courses(g, m, L);
  const low = xs.filter((x) => !skip(x));
  g.mat(m.wall);
  g.wallOpenings({ x0: 0, y0: H.plinth, w: L, h: H.string - H.plinth, holes: holes(g, low.map((x) => ({ x, y: 2.5, w: 1.4, h: 3.4 }))) });
  g.wallOpenings({ x0: 0, y0: H.string, w: L, h: H.order + 0.2 - H.string, holes: holes(g, xs.map((x) => ({ x, y: H.sill, w: W, h: H.win }))) });
  low.forEach((x, i) => lower(g, T, x, 1, what, i + seed));
  xs.forEach((x) => {
    // two lights and the herm between them
    for (const s of [-1, 1]) light(g, m, x + s * (W / 4 + 0.13), H.sill, W / 2 - 0.26, H.win, [2, 4]);
    g.mat(m.stone); g.box({ w: 0.54, h: H.win, d: 0.24, x, y: H.sill, z: g.near ? -0.2 : 0, open: 'tb' });
    if (g.near) g.quad([x - 0.27, top, -0.1], [x + 0.27, top, -0.1], [x + 0.27, top, 0], [x - 0.27, top, 0]);
    g.put(p.herm, x, H.sill, g.near ? -0.05 : 0.14);
    g.mat(m.stone);
    if (g.near) { for (const s of [-1, 1]) lay(g, x + s * (W / 2 + 0.13), H.sill, 0.26, H.win, 0.08); lay(g, x, top, W + 0.52, 0.14, 0.1); }
    lay(g, x, top + 0.14, W + 0.7, 0.12, 0.26);
    g.put(p.candelabrum, x, top + 0.27, 0.02, 0, 1.0);
    for (const s of [-1, 1]) pilaster(g, m, x + s * (b / 2 - 0.62), H.sill - 0.05, 0.74, H.order - H.sill + 0.05);
  });
  frieze(g, T, L, H.order, 0.6);
}

/** A face of a pavilion, `L` long: three windows below and above, artists on brackets, the third storey. */
function pavilion(k, g, T, L, { seed = 0, small = false } = {}) {
  const { m, p } = T, x = L / 2, w = 1.5, pitch = 2.75, xs = [-1, 0, 1].map((i) => x + i * pitch), top = H.sill + 3.6, up = 5, ub = (L - 1.2) / up, ux = Array.from({ length: up }, (_, i) => 0.6 + (i + 0.5) * ub), y3 = H.main + 1.1;
  courses(g, m, L);
  g.mat(m.wall);
  const W3 = 3 * 1.4 + 2 * 0.62, lx = [0, 1, 2].map((i) => x - W3 / 2 + 0.7 + i * 2.02);
  g.wallOpenings({ x0: 0, y0: H.plinth, w: L, h: H.string - H.plinth, holes: holes(g, lx.map((q) => ({ x: q, y: 2.5, w: 1.4, h: 3.4 }))) });
  g.wallOpenings({ x0: 0, y0: H.string, w: L, h: 14.8 - H.string, holes: holes(g, xs.map((q) => ({ x: q, y: H.sill, w, h: 3.6 }))) });
  g.wallOpenings({ x0: 0, y0: H.main - 0.05, w: L, h: H.attic - H.main + 0.05, holes: holes(g, ux.map((q) => ({ x: q, y: y3, w: 1.15, h: 2.6 }))) });
  lower(g, T, x, 3, 'window', 0);
  for (const q of xs) {
    light(g, m, q, H.sill, w, 3.6, [2, 4]);
    g.mat(m.stone); if (g.near) for (const s of [-1, 1]) lay(g, q + s * (w / 2 + 0.1), H.sill, 0.2, 3.6, 0.08);
    lay(g, q, top, w + 0.5, 0.2, 0.16);
    g.put(p.palmette, q, top + 0.24, 0.02, 0, 0.86);
  }
  for (const i of [-1.5, -0.5, 0.5, 1.5]) pilaster(g, m, x + i * pitch, H.sill - 0.05, 0.62, 14.6 - H.sill + 0.05, 0.2, true);
  for (const s of [-1, 1]) pilaster(g, m, x + s * (L / 2 - 0.45), H.sill - 0.05, 0.7, 14.6 - H.sill + 0.05, 0.14, true);
  // the artists: a bracket of zinc, the figure on it
  if (!small) for (const s of [-1, 1]) {
    const c = x + s * (L / 2 - 3.5), y = 10.15;
    g.mat(m.zinc);
    if (g.near) { g.box({ w: 1.0, h: 0.14, d: 0.84, x: c, y: y - 0.14, z: 0.42, open: 'k' }); const f = [[-0.42, 0.68, y - 0.14], [-0.4, 0.62, y - 0.42], [-0.32, 0.4, y - 0.76], [-0.24, 0.16, y - 0.98]]; for (let i = 0; i + 1 < f.length; i++) { const [a, d, yy] = f[i], [a2, d2, y2] = f[i + 1]; g.quad([c + a2, y2, d2], [c - a2, y2, d2], [c - a, yy, d], [c + a, yy, d]); g.quad([c + a2, y2, 0], [c + a2, y2, d2], [c + a, yy, d], [c + a, yy, 0]); g.quad([c - a2, y2, d2], [c - a2, y2, 0], [c - a, yy, 0], [c - a, yy, d]); } }
    else g.box({ w: 0.9, h: 0.8, d: 0.7, x: c, y: y - 0.8, z: 0.35, open: 'k' });
    g.put(p.artists[(seed + (s > 0 ? 1 : 0)) % 3], c, y, 0.42, s * -8, 1.14);
  }
  frieze(g, T, L, 14.6, 0.8);
  // the third storey
  ux.forEach((q, i) => {
    light(g, m, q, y3, 1.15, 2.6, [2, 3]);
    g.mat(m.stone); lay(g, q, y3 - 0.16, 1.55, 0.16, 0.14); if (g.near) lay(g, q, y3 + 2.6, 1.5, 0.12, 0.1);
    for (const s of [-1, 1]) pilaster(g, m, q + s * 0.86, y3 - 0.2, 0.34, H.attic - y3 + 0.2, 0.13);
    if (i < up - 1) g.put(p.arabesque, q + ub / 2, y3 + 0.1, 0.01, 0, Math.min(1, (ub - 2.1) / 0.95));
  });
}

/** The mouldings along an open path of plan points (left to right seen from outside). */
function mouldings(k, g, m, path, tall, feet = [path]) {
  const sw = (y, profile, mat, on = [path]) => { g.mat(mat); for (const p of on) g.sweep({ path: p, y, profile, caps: true }); };
  sw(H.plinth, g.near ? [[0.13, 0], [0.16, 0.1], [0.16, 0.34], [0.1, 0.42], [0.1, 0.62], [0.03, 0.7], [0, 0.7]] : [[0.12, 0], [0.12, 0.6], [0, 0.7]], m.stone, feet);
  sw(H.string, g.near ? [[0, 0], [0.05, 0], [0.05, 0.28], [0.09, 0.3], [0.09, 0.6], [0.2, 0.7], [0.2, 0.82], [0.12, 0.86], [0.12, 1.0], [0, 1.0]] : [[0, 0], [0.07, 0], [0.07, 0.6], [0.2, 0.7], [0.12, 1.0], [0, 1.0]], m.stone);
  const c = (h, p) => (g.near ? cornice(h, p) : [[0, 0], [p * 0.3, h * 0.35], [p, h * 0.55], [p, h], [0, h]]);
  if (tall) { sw(15.4, c(1.0, 0.9), m.stone); sw(H.attic, c(1.0, 0.85), m.stone); } else { sw(H.order + 0.6, c(H.wing - H.order - 0.6, 0.75), m.stone); }
  sw((tall ? H.pavilion : H.wing) - 0.02, [[tall ? 0.85 : 0.75, 0], [tall ? 0.9 : 0.8, 0.14], [0.2, 0.2]], m.gutter);
  if (g.near) {
    // blocks under the cornice
    for (const [y, d, q] of tall ? [[15.72, 0.56, 0.72], [H.attic + 0.3, 0.52, 0.72]] : [[H.order + 0.86, 0.44, 0.72]]) for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / q), t = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI;
      g.mat(m.stone).ao(0.85); g.push().at(a[0], 0, a[1]).rotY(t); for (let j = 0; j < n; j++) g.box({ w: 0.2, h: 0.15, d, x: ((j + 0.5) * l) / n, y, z: d / 2, open: 'kt' }); g.pop(); g.ao(1);
    }
  }
}

/**
 * Draw the street walls. `runs`: `{ a, b, kind: 'pavilion' | 'wing', skip, what, seed, small }`, in the order of the outline; `towers`: the plan rings of the two
 * pavilions over the roof; `artist(q, name)` draws one of the baked statues, false when it is not there.
 */
export function streetWalls(k, g, { runs, towers, roof, artist }) {
  const T = kitOf(k, g, artist), { m } = T;
  for (const r of runs) {
    const [dx, dz] = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L = Math.hypot(dx, dz);
    g.push().at(r.a[0], 0, r.a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    if (g.far) {
      const tall = r.kind === 'pavilion', top = tall ? H.main : H.wing, n = Math.max(1, Math.round(L / (tall ? 4.4 : BAY)));
      g.mat(m.granite); g.quad([0, 0, 0.02], [L, 0, 0.02], [L, H.plinth, 0.02], [0, H.plinth, 0.02]);
      const pat = (w, h) => ({ ...m.wall, pattern: k.PATTERN.windows, param: Math.round(w * 15) * 16 + Math.round(h * 15) });
      const rect = (y0, y1, rows, mat) => { g.mat(mat); g.quad([0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0], [[0, 0.02], [n, 0.02], [n, rows + 0.02], [0, rows + 0.02]]); };
      rect(H.plinth, H.string, 1, pat(tall ? 0.4 : 0.24, 0.55)); g.mat(m.stone); g.quad([0, H.string, 0.05], [L, H.string, 0.05], [L, H.sill, 0.05], [0, H.sill, 0.05]);
      rect(H.sill, H.order, 1, pat(tall ? 0.36 : 0.47, 0.72)); g.mat(m.band); g.quad([0, H.order, 0.05], [L, H.order, 0.05], [L, H.order + 0.7, 0.05], [0, H.order + 0.7, 0.05]);
      g.mat(m.stone); g.quad([0, H.order + 0.7, 0], [L, H.order + 0.7, 0], [L, top, 0.75], [0, top, 0.75]);
    } else if (r.kind === 'pavilion') pavilion(k, g, T, L, r); else if (r.kind === 'wing') wing(k, g, T, L, r); else { courses(g, m, L); g.mat(m.wall); g.quad([0, H.plinth, 0], [L, H.plinth, 0], [L, H.wing, 0], [0, H.wing, 0]); }
    g.pop();
  }
  for (const { ring, open, seen } of towers) {
    // `ring`: the whole square; `open`: how many of its sides from the first one stand over a street wall below
    const at = (i) => ring[i % ring.length];
    if (g.far) {
      for (let i = 0; i < 4; i++) { const a = at(i), b = at(i + 1), y0 = i < open ? H.main : H.wing; g.mat({ ...m.wall, pattern: k.PATTERN.windows, param: Math.round(0.3 * 15) * 16 + Math.round(0.5 * 15) }); g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], H.attic, b[1]], [a[0], H.attic, a[1]], [[0, 0.02], [5, 0.02], [5, 1.02], [0, 1.02]]); }
      g.mat(m.stone); const s = k.rectPath ? ring : ring; for (let i = 0; i < 4; i++) { const a = s[i], b = at(i + 1); g.quad([a[0], H.attic, a[1]], [b[0], H.attic, b[1]], [b[0], H.pavilion, b[1]], [a[0], H.pavilion, a[1]]); }
    } else {
      // the two sides over the roofs: plain, with the windows of the third storey
      for (let i = open; i < 4; i++) {
        const a = at(i), b = at(i + 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI);
        g.mat(m.wall); g.quad([0, H.wing - 1, 0], [L, H.wing - 1, 0], [L, H.attic, 0], [0, H.attic, 0]);
        g.withLod('mid', () => { for (let j = 0; j < 5; j++) light(g, m, 0.6 + ((j + 0.5) * (L - 1.2)) / 5, H.main + 1.1, 1.15, 2.6); });
        g.pop();
      }
      mouldings(k, g, m, [...seen], true);
      const rest = [at(open), ...Array.from({ length: 4 - open }, (_, i) => at(open + 1 + i))];
      g.withLod('mid', () => { g.mat(m.stone); g.sweep({ path: rest, y: H.attic, profile: [[0, 0], [0.3, 0.35], [0.85, 0.55], [0.85, 1.0], [0, 1.0]], caps: true }); });
      // the crest of palmettes, a large one at every corner
      for (let i = 0; i < 4; i++) {
        const a = at(i), b = at(i + 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI, n = g.near ? 14 : 0;
        g.push().at(a[0], 0, a[1]).rotY(t);
        g.put(T.p.acroterion, -0.5, H.pavilion + 0.12, 0.5, 45, 2.1);
        for (let j = 1; j < n; j++) g.put(T.p.acroterion, (j * L) / n, H.pavilion + 0.12, 0.7, 0, j === 7 ? 1.7 : 0.8);
        g.pop();
      }
    }
    // a low hipped roof of green iron
    g.mat(roof).flood(0);
    const e = g.far ? 0.4 : 0.7, c = ring.reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[1] / 4], [0, 0]), out = ring.map((p) => [p[0] + Math.sign(p[0] - c[0]) * e, H.pavilion + 0.1, p[1] + Math.sign(p[1] - c[1]) * e]), inn = ring.map((p) => [c[0] + (p[0] - c[0]) * 0.35, H.pavilion + 2.1, c[1] + (p[1] - c[1]) * 0.35]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(out[i], out[j], inn[j], inn[i]); }
    g.face(inn);
  }
}
/** The mouldings of the wings: `path` an open line of plan points, `feet` the pieces of it that have the moulding over the granite (not behind the porch). */
export const wingMouldings = (k, g, path, feet) => { if (!g.far) mouldings(k, g, kitOf(k, { far: true }, null).m, path, false, feet); };
