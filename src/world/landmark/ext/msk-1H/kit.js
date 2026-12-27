/**
 * Shared pieces of the Moscow Kremlin towers: plan shapes, battered walls, machicolations, parapets, white-stone lace,
 * ogee gables, tiled tents with ribs and dormers, obelisks, belfry bays. Dossier: docs/style-msk/landmarks-kremlin.md
 * §0.1, §2. Everything is drawn in the frame of the caller; pure, worker-safe.
 *
 * A **shape** is a plan at one height: `rect(w, d, x, z)` or `ngon(r, n, x, z)` (`r` to the corners, one side to the front).
 * Most functions take a shape and work along its faces: `faces(g, s, (w, i) => ...)` puts the origin on the middle of
 * face `i` with +z out of the wall.
 */

const DEG = Math.PI / 180;

/* -------------------------------------------------------------------------------------------- materials */

/**
 * The palette (dossier §0.1, estimates read off photographs). `o.brick`, `o.tent`, `o.rib`, `o.light`, `o.eaves`, `o.trim` override.
 * @param {import('../../kit/index.js').Kit} k
 */
export function palette(k, o = {}) {
  const { mat, mix } = k;
  const brick = o.brick || '#B66A56';
  const tent = o.tent || '#294C3F';
  return {
    brick: mat('brick', brick, { pattern: 'brick', param: 45 }),
    /** The same brick on pieces too small for a bond. */
    piece: mat('brick', mix(brick, '#C98A70', 0.12)),
    /** Brick in its own shade: sunk fields, inner walls, passages. */
    // the back of a deep niche in its own shadow
    shade: mat('brick', mix(brick, '#120A08', 0.62), { flood: 0.35 }),
    sunk: mat('brick', mix(brick, '#3A1712', 0.3), { pattern: 'brick', param: 45, flood: 0.6 }),
    white: mat('plaster', '#EDE6D6', { flood: 1.05 }),
    grey: mat('stone', '#D2CCBE', { flood: 0.9 }),
    // painted-iron gloss: the enamel kind throws the whole sky back and turns a tent white at a low angle
    tent: mat('roof', tent, { pattern: 'scales', param: 30, flood: 0.4 }),
    tentPlain: mat('roof', tent, { flood: 0.4 }),
    tentHex: tent,
    rib: mat('roof', o.rib || '#1F3D33', { flood: 0.4 }),
    stud: mat('roof', o.light || '#E9E2C8', { flood: 0.6 }),
    fleck: mat('roof', mix(tent, '#D8D9B8', 0.45), { flood: 0.45 }),
    red: mat('roof', '#9C3A26', { flood: 0.5 }),
    eaves: mat('roof', o.eaves || '#5FA070', { flood: 0.5 }),
    /** The edge of a tent: on some towers a yellow painted lambrequin instead of green sheet. */
    trim: mat('roof', o.trim || o.eaves || '#5FA070', { flood: 0.5 }),
    dark: mat('flat', '#17120F', { flood: 0 }),
    glass: k.M.glass,
    gold: mat('gold', '#E0B24E', { flood: 1.6 }),
    iron: k.M.iron,
    cloth: mat('plaster', '#191B1C', { flood: 0.1 }),
    wood: mat('wood', '#5A3520', { pattern: 'planks', param: 22 }),
    floor: mat('stone', '#8E8A83', { flood: 0.3 }),
    bronze: k.M.bronze,
  };
}

/* ----------------------------------------------------------------------------------------------- shapes */

export const rect = (w, d, x = 0, z = 0) => ({ w, d, x, z });
export const ngon = (r, n, x = 0, z = 0) => ({ r, n, x, z });
/** Any plan: `pts` left to right seen from outside. */
export const poly = (pts) => ({ pts, x: 0, z: 0 });
/** A shape `o` metres larger on every side. */
export const grow = (s, o) => (s.pts ? poly(spread(s.pts, o)) : s.n ? { ...s, r: s.r + o / Math.cos(Math.PI / s.n) } : { ...s, w: s.w + 2 * o, d: s.d + 2 * o });

/** The corners of a plan moved outwards by `o`, mitred. */
function spread(pts, o) {
  const n = pts.length, normal = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; };
  return pts.map((p, i) => {
    const a = normal(pts[(i + n - 1) % n], p), b = normal(p, pts[(i + 1) % n]), x = a[0] + b[0], z = a[1] + b[1], k = Math.max(0.4, (x * x + z * z) / 2);
    return [p[0] + (x * o) / k, p[1] + (z * o) / k];
  });
}

/** Plan points of a shape, left to right seen from outside, the front face first. */
export function ringOf(s) {
  if (s.pts) return s.pts;
  if (!s.n) {
    const a = s.w / 2, b = s.d / 2;
    return [[s.x - a, s.z + b], [s.x + a, s.z + b], [s.x + a, s.z - b], [s.x - a, s.z - b]];
  }
  const out = [];
  for (let i = 0; i < s.n; i++) {
    const a = ((i - 0.5) / s.n) * 2 * Math.PI;
    out.push([s.x + s.r * Math.sin(a), s.z + s.r * Math.cos(a)]);
  }
  return out;
}

/** Distance of the face `i` from the middle. */
export const reach = (s, i = 0) => (s.n ? s.r * Math.cos(Math.PI / s.n) : (i & 1 ? s.w : s.d) / 2);
const edge = (s, i) => [s.pts[i], s.pts[(i + 1) % s.pts.length]];
export const faceWidth = (s, i = 0) => (s.pts ? Math.hypot(edge(s, i)[1][0] - edge(s, i)[0][0], edge(s, i)[1][1] - edge(s, i)[0][1]) : s.n ? 2 * s.r * Math.sin(Math.PI / s.n) : i & 1 ? s.d : s.w);
export const faceCount = (s) => (s.pts ? s.pts.length : s.n || 4);

/** Run `fn(width, i)` in the frame of every face (or of those in `only`). */
export function faces(g, s, fn, only) {
  const n = faceCount(s);
  for (let i = 0; i < n; i++) {
    if (only && !only.includes(i)) continue;
    if (s.pts) {
      const [a, b] = edge(s, i);
      g.push().at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).rotY((Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI);
    } else g.push().at(s.x, 0, s.z).rotY((i * 360) / n).at(0, 0, reach(s, i));
    fn(faceWidth(s, i), i);
    g.pop();
  }
}

/** Run `fn(g)` on a round wall: `deg` round the axis from the front, `r` metres out. */
export function polar(g, deg, r, fn) {
  g.push().rotY(deg).at(0, 0, r);
  fn(g);
  g.pop();
}

/** Walls between two plans of the same kind (a battered foot, a tent, a plain shaft when `b` is left out). */
export function shaft(g, a, y0, y1, o = {}) {
  const b = o.to || a;
  if (a.n >= 14) {
    g.lathe({ profile: [[a.r, y0], [b.r, y1]], x: a.x, z: a.z, segments: a.n, start: -180 / a.n, capTop: false });
  } else {
    const p = ringOf(a), q = ringOf(b), n = p.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (o.skip && o.skip.includes(i)) continue;
      g.quad([p[i][0], y0, p[i][1]], [p[j][0], y0, p[j][1]], [q[j][0], y1, q[j][1]], [q[i][0], y1, q[i][1]]);
    }
  }
  if (o.top) lid(g, b, y1);
}

/** A flat horizontal plan seen from above. */
export function lid(g, s, y) {
  g.face(ringOf(s).map((p) => [p[0], y, p[1]]), { concave: s.n > 4 || !!s.pts });
}

/** A moulding round the whole shape: `prof` = `[[out, up], ...]`. */
export function band(g, s, y, prof) {
  g.sweep({ path: ringOf(s), closed: true, y, profile: prof });
}

/** A string course `h` high, `p` out; with `soft` a sloping underside. */
export function course(g, s, y, h, p, soft = true) {
  band(g, s, y, g.near && soft ? [[0, 0], [p * 0.45, 0], [p * 0.45, h * 0.35], [p, h * 0.55], [p, h], [0, h]] : [[0, 0], [p, 0], [p, h], [0, h]]);
}

/** Copies of a part along the faces, `pitch` apart (fitted), `inset` from the corners. */
export function along(g, s, pitch, part, o = {}) {
  faces(g, s, (w) => {
    const l = w - 2 * (o.inset || 0), n = Math.max(1, Math.round(l / pitch));
    for (let i = 0; i < n; i++) g.put(part, -l / 2 + ((i + 0.5) * l) / n, o.y || 0, o.z || 0);
  }, o.only);
}

/* --------------------------------------------------------------------------------------- walls and tops */

/**
 * The flared top of a tower (machicolation): over the shaft `s` the wall leans out by `out` on a string of half-round brick and is cut by
 * a row of arched slits that go back to the plane of the shaft (photographs of the Сенатская, Петровская, Беклемишевская).
 * `h` = height of the flare, `top` = height of the plain wall over it, `pitch`, `gap` = share of a slit.
 * Returns the wider shape.
 */
export function skirt(g, P, s, y, o) {
  const { h, out, top = 0.4, pitch = 1.1, gap = 0.5, mat = P.brick } = o;
  const S = grow(s, out), H = y + h;
  g.mat(g.mid ? { ...P.piece, pattern: 10, param: pitch * 100 } : mat);
  if (!g.near) {
    shaft(g, s, y, H, { to: S });
    g.mat(mat);
    shaft(g, S, H, H + top);
    return S;
  }
  const W = o.bays ? ngon(S.r, o.bays, S.x, S.z) : S, tan = Math.tan(Math.PI / faceCount(W));
  const cache = new Map();
  faces(g, W, (w) => {
    const n = o.bays ? 1 : Math.max(1, Math.round(w / pitch)), p = w / n;
    for (let i = 0; i < n; i++) {
      const ends = [i ? 0 : tan, i < n - 1 ? 0 : tan], key = `${p.toFixed(3)} ${ends}`;
      if (!cache.has(key)) cache.set(key, g.part((q) => flareBay(q, P, { p, h, top, out, gap, mat, ends, e: o.bays ? 0.08 : 0.02 })));
      g.put(cache.get(key), -w / 2 + (i + 0.5) * p, y, 0);
    }
  });
  return S;
}

/** One slit of the flare with half a pier on either side; `ends`: at a corner the pier leans in with the neighbour face (tangent of half its angle). */
function flareBay(g, P, o) {
  const { p, h, top, out, gap, mat, ends, e } = o, lip = Math.min(0.1, out * 0.3);
  const a = p * gap, r = a / 2, hj = Math.max(0.05, h - r - Math.min(0.25, h * 0.12)), n = g.seg(6, 3);
  const zf = (y) => (lip - out) * (1 - y / h), at = (x, y) => [x, y, zf(y)];
  const x0 = -p / 2 - ends[0] * zf(0), x1 = p / 2 + ends[1] * zf(0), cur = [];
  for (let i = 0; i <= n; i++) {
    const t = Math.PI - (Math.PI * i) / n;
    cur.push([r * Math.cos(t), hj + r * Math.sin(t)]);
  }
  g.mat(mat);
  g.face([at(x0, 0), at(-r, 0), ...cur.map((c) => at(...c)), at(r, 0), at(x1, 0), at(p / 2, h), at(-p / 2, h)], { concave: true });
  g.quad([-p / 2, h, 0], [p / 2, h, 0], [p / 2, h + top, 0], [-p / 2, h + top, 0]);
  // the sides and the arch of the slit, its back in its own shadow, down to the shaft
  g.quad(at(-r, 0), [-r, 0, -out], [-r, hj, -out], at(-r, hj));
  g.quad([r, 0, -out], at(r, 0), at(r, hj), [r, hj, -out]);
  for (let i = 0; i < n; i++) {
    const [b, c] = [cur[i], cur[i + 1]];
    g.quad(at(...b), [b[0], b[1], -out], [c[0], c[1], -out], at(...c));
  }
  g.mat(P.shade).quad([-r, -0.02, -out + e], [r, -0.02, -out + e], [r, h, -out + e], [-r, h, -out + e]);
  // the string under each pier
  g.mat(P.piece);
  for (const [u, v] of [[x0, -r], [r, x1]]) if (v - u > 0.05) g.box({ w: v - u, h: 0.16, d: lip + 0.07, x: (u + v) / 2, y: -0.06, z: -out + (lip + 0.07) / 2, open: 'k' });
}

/** A parapet with a walkway behind it: wall `h` high and `t` thick on the shape, short brick brackets under a white coping. */
export function parapet(g, P, s, y, h, o = {}) {
  const t = o.t || 0.45, deck = o.deck === undefined ? Math.min(1, h * 0.8) : o.deck;
  g.mat(o.mat || P.brick);
  if (g.far) {
    shaft(g, s, y, y + h);
    g.mat(P.floor);
    lid(g, s, y + h);
    return;
  }
  band(g, s, y, [[0, 0], [0, h], [-t, h], [-t, h - deck]]);
  g.push().mat(P.floor);
  lid(g, grow(s, -t), y + h - deck);
  g.pop();
  g.mat(o.cap || P.white);
  band(g, s, y + h - 0.02, [[0, 0], [0.09, 0], [0.09, 0.12], [-t - 0.04, 0.14], [-t - 0.04, 0]]);
  if (g.near && o.brackets !== 0) {
    const bh = h * (o.bh || 0.42);
    const b = g.part((p) => {
      p.mat(P.piece).box({ w: 0.26, h: bh, d: 0.16, z: 0.08, y: -bh, open: 'kt' });
      p.box({ w: 0.62, h: bh * 0.32, d: 0.16, z: 0.081, y: -bh * 0.32, open: 'kt' });
    });
    along(g, s, o.brackets || 0.95, b, { y: y + h - 0.02 });
  }
}

/** A row of blind arched niches (or small windows) along the faces: only panes and frames laid on the wall. */
export function windowRow(g, P, s, y, o) {
  if (g.far) return;
  const part = g.part((p) => opening(p, P, o));
  faces(g, s, (w, i) => {
    const l = w - 2 * (o.inset || 0.8), n = o.count ? (Array.isArray(o.count) ? o.count[i & 1] : o.count) : Math.max(1, Math.round(l / (o.pitch || 2)));
    for (let j = 0; j < n; j++) g.put(part, n === 1 ? 0 : -l / 2 + (j * l) / (n - 1), y, 0);
  }, o.only);
}

/**
 * An arched opening on the plane z = 0, sill at `y`: a dark or glazed pane with a raised frame. `blind` = a niche of sunk brick.
 * `frame`: material of the frame (null = none), `fw` its width.
 */
export function opening(g, P, o) {
  if (g.far && !o.keep) return;
  const { w = 0.8, h = 1.6, x = 0, y = 0, z = 0, head = 'round' } = o;
  const n = g.seg(8, 4, 2);
  const pts = g.near || head === 'flat' ? outline(w, h, head, n) : outline(w, h, head, 3);
  g.push().at(x, y, z);
  g.mat(o.blind ? P.sunk : o.glass ? P.glass : P.dark);
  g.face(pts.map((p) => [p[0], p[1], 0.02]), { concave: false });
  if (g.near && o.frame !== null) {
    const fw = o.fw || 0.14, fp = o.fp || 0.1;
    g.mat(o.frame || P.piece);
    const path = [];
    if (head === 'flat') path.push([-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]);
    else {
      path.push([-w / 2, 0]);
      for (let i = 0; i <= n; i++) path.push([-(w / 2) * Math.cos((Math.PI * i) / n), h - w / 2 + (w / 2) * Math.sin((Math.PI * i) / n)]);
      path.push([w / 2, 0]);
    }
    g.sweepV({ path, profile: [[0, 0], [fp, 0], [fp, fw], [0, fw]], z: 0, caps: true });
    if (o.sill) g.mat(o.sill).box({ w: w + 0.4, h: 0.1, d: 0.2, y: -0.1, z: 0.1, open: 'k' });
    if (o.bars) {
      g.mat(P.white).box({ w: 0.05, h: h - 0.05, d: 0.03, z: 0.035, open: 'kb' });
      g.box({ w, h: 0.05, d: 0.03, y: h * 0.5, z: 0.035, open: 'k' });
    }
  } else if (g.mid && o.frame && o.frame !== P.piece) {
    g.mat(o.frame).box({ w: w + 0.24, h: 0.14, d: 0.1, y: -0.14, z: 0.05, open: 'k' });
  }
  g.pop();
}

function outline(w, h, head, n) {
  if (head === 'flat') return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
  const r = w / 2, out = [[-r, 0], [r, 0]];
  for (let i = 0; i <= n; i++) out.push([r * Math.cos((Math.PI * i) / n), h - r + r * Math.sin((Math.PI * i) / n)]);
  return out;
}

/** A nalichnik: a window between two beaded half-columns under a brick gable (Borovitskaya, Senatskaya, the river towers). */
export function hoodWindow(g, P, o) {
  const { w = 0.8, h = 1.5, x = 0, y = 0, mat = P.piece } = o;
  opening(g, P, o);
  if (g.far) return;
  g.push().at(x, y, 0).mat(mat);
  const q = w / 2 + 0.3, top = h + 0.12;
  if (g.near) {
    const c = g.part((p) => {
      p.lathe({ profile: [[0.13, 0], [0.13, 0.12], [0.08, 0.2], [0.08, top * 0.42], [0.14, top * 0.5], [0.08, top * 0.58], [0.08, top - 0.2], [0.13, top - 0.1], [0.13, top]], segments: 6 });
    });
    g.put(c, -q, 0, 0.08).put(c, q, 0, 0.08);
    g.box({ w: 2 * q + 0.5, h: 0.14, d: 0.24, y: top, z: 0.12, open: 'k' });
    g.sweepV({ path: [[-q - 0.25, top + 0.14], [0, top + 0.14 + q * 0.75], [q + 0.25, top + 0.14]], profile: [[0, 0], [0.2, 0], [0.2, 0.16], [0, 0.16]], z: 0, caps: true });
  } else {
    g.extrude({ pts: [[-q - 0.2, top], [q + 0.2, top], [0, top + q * 0.8]], z0: 0, z1: 0.16, back: false });
  }
  g.pop();
}

/* -------------------------------------------------------------------------------------------- white lace */

/** Points of an ogee (keel) outline `w` wide and `h` high from the left foot over the tip to the right. */
export function keel(w, h, n = 5) {
  const L = [];
  const hb = h * 0.56, r = w / 2;
  for (let i = 0; i <= n; i++) {
    const a = ((i / n) * 62) * DEG;
    L.push([-r * Math.cos(a), (hb * Math.sin(a)) / Math.sin(62 * DEG)]);
  }
  const xa = r * Math.cos(62 * DEG);
  const m = Math.max(2, n - 1);
  for (let i = 1; i <= m; i++) {
    const u = i / m;
    L.push([-xa * Math.pow(1 - u, 1.55), hb + (h - hb) * u]);
  }
  return L.concat(L.slice(0, -1).reverse().map((p) => [-p[0], p[1]]));
}

/**
 * An ogee gable on the wall plane: brick field, white rim `rim` wide, a knob on the tip. With `aw` an arched opening of that
 * width is cut in its foot (a bay of a belfry or of the lace belt) and the gable is a slab `t` thick, seen from behind too.
 */
export function ogee(g, P, o) {
  const { w, h, x = 0, y = 0, z = 0, t = 0.35, aw = 0, rim = 0.22, proj = 0.14, field = P.brick, trim = P.white } = o;
  const n = g.seg(5, 3, 2), pts = g.far ? [[-w / 2, 0], [-w * 0.3, h * 0.5], [0, h], [w * 0.3, h * 0.5], [w / 2, 0]] : keel(w, h, n);
  g.push().at(x, y, z);
  const r = aw / 2, na = g.seg(8, 4, 2);
  const cut = [];
  if (aw) for (let i = 0; i <= na; i++) cut.push([r * Math.cos((Math.PI * i) / na), r * Math.sin((Math.PI * i) / na)]);
  // counter-clockwise: along the foot to the right, back over the tip
  const foot = aw ? [[-w / 2, 0], ...cut.slice().reverse(), [w / 2, 0]] : [[-w / 2, 0], [w / 2, 0]];
  const poly = foot.concat(pts.slice(1, -1).reverse());
  g.mat(g.far && !aw ? trim : field);
  g.face(poly.map((p) => [p[0], p[1], 0]), { concave: true });
  if (aw || o.back) g.face(poly.slice().reverse().map((p) => [p[0], p[1], -t]), { concave: true });
  if (aw && !g.far) g.arch({ w: aw, depth: t, faces: 's', segments: na });
  g.mat(trim);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -t], [a[0], a[1], -t]);
  }
  if (!g.far) {
    // the rim lies inside the outline
    const s = 1 - (2 * rim) / w, cy = h * 0.2;
    const q = pts.map((p) => [p[0] * s, p[1] <= 0 ? p[1] : cy + (p[1] - cy) * (1 - rim / h)]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], c = q[i + 1], d = q[i];
      g.quad([b[0], b[1], proj], [a[0], a[1], proj], [d[0], d[1], proj], [c[0], c[1], proj]);
      g.quad([a[0], a[1], proj], [b[0], b[1], proj], [b[0], b[1], 0], [a[0], a[1], 0]);
      g.quad([c[0], c[1], proj], [d[0], d[1], proj], [d[0], d[1], 0], [c[0], c[1], 0]);
    }
    if (o.knob) {
      const k = o.knob;
      if (g.near) g.lathe({ profile: [[k * 0.5, 0], [k * 0.4, k * 0.5], [k, k * 1.1], [k * 0.9, k * 1.7], [k * 0.3, k * 2.2], [0.02, k * 3.4]], y: h - 0.05, z: -t / 2 + 0.05, segments: 7 });
      else g.lathe({ profile: [[k * 0.6, 0], [k, k * 1.2], [0.02, k * 3.2]], y: h - 0.05, z: -t / 2 + 0.05, sides: 4 });
    }
  }
  g.pop();
}

/** A white column on a base with a block capital; a plain post at mid. `r` radius, `h` height. */
export function post(g, P, o) {
  const { x = 0, y = 0, z = 0, r = 0.16, h = 3, mat = P.white } = o;
  if (g.far) return;
  g.push().at(x, y, z).mat(mat);
  if (g.near) {
    g.box({ w: r * 3, d: r * 3, h: h * 0.12, open: 'b' });
    g.lathe({ profile: [[r * 1.25, h * 0.12], [r, h * 0.17], [r, h * 0.42], [r * 1.35, h * 0.46], [r, h * 0.5], [r, h * 0.84], [r * 1.4, h * 0.9]], segments: g.seg(8, 4) });
    g.box({ w: r * 3.2, d: r * 3.2, h: h * 0.1, y: h * 0.9 });
  } else {
    g.box({ w: r * 2.1, d: r * 2.1, h, open: 'tb' });
  }
  g.pop();
}

/**
 * A white obelisk: a pier `h` high and `w` wide, brick with white bands (`body`), and a four-sided spire `spire` high with
 * little gables at its foot. Returns the height of the tip.
 */
export function obelisk(g, P, o) {
  const { x = 0, y = 0, z = 0, w = 0.8, h = 2, spire = 2, body = P.white, trim = P.white } = o;
  g.push().at(x, y, z).mat(body);
  g.box({ w, d: w, h, open: 'tb' });
  g.mat(trim);
  if (!g.far) {
    g.box({ w: w * 1.22, d: w * 1.22, h: h * 0.1, y: h * 0.9, open: '' });
    if (g.near) {
      g.box({ w: w * 1.16, d: w * 1.16, h: h * 0.07 });
      if (body !== trim) g.box({ w: w * 1.1, d: w * 1.1, h: h * 0.06, y: h * 0.62 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lathe({ profile: [[w * 0.12, 0], [w * 0.05, w * 0.3], [w * 0.1, w * 0.42], [0.01, w * 0.75]], x: sx * w * 0.5, z: sz * w * 0.5, y: h, sides: 4 });
    }
  }
  g.lathe({ profile: [[w * 0.62, h], [w * 0.05, h + spire]], sides: 4, capTop: false });
  g.pop();
  return y + h + spire;
}

/** A small white baluster rail between posts: `w` long, centred. */
export function rail(g, P, o) {
  const { w, h = 0.9, x = 0, y = 0, z = 0, t = 0.16, mat = P.white, pitch = 0.32 } = o;
  if (g.far) return;
  g.push().at(x, y, z).mat(mat);
  if (g.near) {
    g.box({ w, h: h * 0.16, d: t });
    g.box({ w, h: h * 0.16, d: t, y: h * 0.84 });
    const n = Math.max(2, Math.round(w / pitch));
    const b = g.part((p) => p.box({ w: pitch * 0.42, h: h * 0.68, d: t * 0.6, open: 'tb' }));
    for (let i = 0; i < n; i++) g.put(b, -w / 2 + ((i + 0.5) * w) / n, h * 0.16, 0);
  } else {
    g.mat({ ...mat, pattern: 10, param: 32 }).box({ w, h, d: t, open: 'b' });
  }
  g.pop();
}

/** A little stone figure on a block (the white idols of the lace belt). */
export function idol(g, P, x, y, z, h = 1) {
  if (!g.near) return;
  g.mat(P.white).box({ w: h * 0.32, d: h * 0.32, h: h * 0.2, x, y, z, open: 'b' });
  g.lathe({ profile: [[h * 0.15, 0.2 * h], [h * 0.13, 0.45 * h], [h * 0.17, 0.62 * h], [h * 0.07, 0.72 * h], [h * 0.1, 0.84 * h], [0.01, h]], x, y, z, segments: 6 });
}

/* ------------------------------------------------------------------------------------------------- tents */

const lerp = (a, b, t) => a + (b - a) * t;

/** A rib from `p` to `q` (points `[x, y, z]`): a roof-shaped strip in pieces `len` long that alternate the materials `mats`. */
export function rib(g, p, q, out, w, mats, len = 0.5) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d);
  const u = d.map((v) => v / L);
  // right hand of a viewer outside with `u` up: (-out) x u
  const o = [-out[0], -out[1], -out[2]];
  let r = [o[1] * u[2] - o[2] * u[1], o[2] * u[0] - o[0] * u[2], o[0] * u[1] - o[1] * u[0]];
  const rl = Math.hypot(...r) || 1;
  r = r.map((v) => v / rl);
  const n = g.near ? Math.max(1, Math.round(L / len)) : 1;
  const P3 = (t, a, b) => [p[0] + d[0] * t + r[0] * a + out[0] * b, p[1] + d[1] * t + r[1] * a + out[1] * b, p[2] + d[2] * t + r[2] * a + out[2] * b];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const w0 = (w / 2) * lerp(1, 0.6, t0), w1 = (w / 2) * lerp(1, 0.6, t1), k = 0.5;
    g.mat(mats[i % mats.length]);
    g.quad(P3(t0, -w0, 0), P3(t0, 0, w0 * k * 2), P3(t1, 0, w1 * k * 2), P3(t1, -w1, 0));
    g.quad(P3(t0, 0, w0 * k * 2), P3(t0, w0, 0), P3(t1, w1, 0), P3(t1, 0, w1 * k * 2));
  }
}

/**
 * A tiled tent from the shape `a` (foot) to `b` (top).
 *
 * - `skin`: `'scales'` (plain tiles, near with lighter flecks), `'mosaic'` (tiles set on their corners, `colors`, `tile` metres,
 *   `key(u, v, face)` = index of the colour, `u` and `v` counted along the two diagonals);
 * - `ribs`: `[matA, matB]` alternating pieces of the corner ribs (false = none), `ribW`, `ribLen`, `midRib` a rib up the
 *   middle of every face, `midMat` the mean colour of a rib at the middle level;
 * - `rows`: dormers `[{ v, n, w, h, spread, only, mat, roof }]`, `v` = height 0..1 of the sill;
 * - `eaves`: `{ out, h, mat }` a drip round the foot.
 */
export function tent(g, P, o) {
  const { a, b, y, h } = o;
  const p = ringOf(a), q = ringOf(b), n = p.length;
  const skin = o.mat || P.tent;
  const P3 = (i, u, v) => {
    const j = (i + 1) % n;
    return [lerp(lerp(p[i][0], p[j][0], u), lerp(q[i][0], q[j][0], u), v), y + h * v, lerp(lerp(p[i][1], p[j][1], u), lerp(q[i][1], q[j][1], u), v)];
  };
  g.push();
  for (let i = 0; i < n; i++) {
    if (g.near && o.skin === 'mosaic') {
      // tiles set on their corners, in bands of a few rows with the same number of tiles across
      const slant = Math.hypot(h, reach(a, i) - reach(b, i)), D = ((o.tile || 0.3) * Math.SQRT2) / Math.min(1, g.quality), M = 6;
      const K = Math.max(1, Math.round(slant / ((D / 2) * M)));
      for (let k = 0; k < K; k++) {
        const va = k / K, vb = (k + 1) / K, dv = (vb - va) / M, wv = lerp(faceWidth(a, i), faceWidth(b, i), (va + vb) / 2);
        const C = 2 * Math.max(1, Math.round(wv / D / 2));
        for (let r = 0; r <= M; r++) {
          const odd = r & 1, v = va + r * dv, lo = r > 0 ? v - dv : v, hi = r < M ? v + dv : v;
          for (let c = 0; c <= C - odd; c++) {
            const u = (c + odd / 2) / C, l = Math.max(0, u - 0.5 / C), t = Math.min(1, u + 0.5 / C);
            const X = 2 * c + odd - C, Y = k * M + r;
            g.mat(o.colors[o.key((Y + X) / 2, (Y - X) / 2, i)]);
            const q4 = [];
            if (lo < v) q4.push(P3(i, u, lo));
            if (t > u) q4.push(P3(i, t, v));
            if (hi > v) q4.push(P3(i, u, hi));
            if (l < u) q4.push(P3(i, l, v));
            // a tile cut by an edge or by the border of its band keeps the point in the middle of the cut
            if (q4.length === 2) q4.push(P3(i, u, v));
            if (q4.length === 4) g.quad(...q4);
            else if (q4.length === 3) g.face(q4);
          }
        }
      }
    } else {
      g.mat(o.skin === 'mosaic' ? o.mean || skin : skin);
      g.quad(P3(i, 0, 0), P3(i, 1, 0), P3(i, 1, 1), P3(i, 0, 1));
      if (g.near && o.flecks !== 0) {
        // lighter tiles among the dark ones, on a lattice so that no two touch
        const N = normalOf(P3(i, 0, 0), P3(i, 1, 0), P3(i, 0, 1)), e = 0.012, s = 0.07;
        g.mat(o.fleckMat || P.fleck);
        const T = o.flecks || 0.75, R = Math.floor(h / T);
        for (let r = 0; r < R; r++) {
          const v = (r + 0.5) / R, wv = lerp(faceWidth(a, i), faceWidth(b, i), v), C = Math.floor(wv / T);
          for (let c = 0; c < C; c++) {
            const u = (c + 0.5 + (r & 1 ? 0.25 : -0.25)) / C, dx = s / wv, dv = (s * 1.5) / h;
            if (u < 0.03 || u > 0.97) continue;
            const f = (t) => [t[0] + N[0] * e, t[1] + N[1] * e, t[2] + N[2] * e];
            g.quad(f(P3(i, u, v - dv)), f(P3(i, u + dx, v)), f(P3(i, u, v + dv)), f(P3(i, u - dx, v)));
          }
        }
      }
    }
  }
  if (o.ribs !== false && !g.far) {
    const mats = g.near ? o.ribs || [P.stud, P.rib] : [o.midMat || P.rib];
    const w = o.ribW || 0.26;
    for (let i = 0; i < n; i++) {
      const c = [p[i][0] - a.x, p[i][1] - a.z], l = Math.hypot(c[0], c[1]) || 1;
      rib(g, P3(i, 0, 0), P3(i, 0, 1), [c[0] / l, 0.12, c[1] / l], w, mats, o.ribLen || 0.5);
      if (o.midRib) {
        const N = normalOf(P3(i, 0, 0), P3(i, 1, 0), P3(i, 0, 1));
        rib(g, P3(i, 0.5, 0), P3(i, 0.5, 1), N, w * 0.8, mats, o.ribLen || 0.5);
      }
    }
  }
  if (o.eaves) {
    const { out = 0.35, h: eh = 0.22, mat = P.eaves } = o.eaves;
    g.mat(mat);
    if (g.far) band(g, a, y - eh, [[0, 0], [out, 0], [0, eh]]);
    else band(g, a, y - eh, [[0, 0], [out, 0], [out, eh * 0.4], [-0.1, eh * 1.6]]);
  }
  for (const r of o.rows || []) {
    faces(g, a, (w, i) => {
      const slope = (reach(a, i) - reach(b, i)) / h, wv = lerp(faceWidth(a, i), faceWidth(b, i), r.v);
      const m = Array.isArray(r.n) ? r.n[i & 1] : r.n || 1;
      const part = g.part((pp) => dormer(pp, P, { ...r, slope }));
      for (let j = 0; j < m; j++) g.put(part, m === 1 ? 0 : ((j + 0.5) / m - 0.5) * wv * (r.spread || 0.8), y + h * r.v, -slope * h * r.v);
    }, r.only);
  }
  g.pop();
}

/**
 * Options of `tent` for coloured tiles strewn in little crosses over a ground: `list` = sRGB hex, the first the ground (repeat it to
 * make the pattern looser), `tile` metres large, `mean` = the colour of all from afar. `single`: no crosses, every tile a colour of its own.
 */
export function chequer(list, tile, mean, flood = 0.45, single = false) {
  const m = (h) => ({ kind: 7, rgb: [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), pattern: 0, param: 0, aux: Math.round(flood * 127.5) });
  const n = list.length, mod = (a, b) => ((a % b) + b) % b;
  return {
    skin: 'mosaic', colors: list.map(m), mean: m(mean), tile,
    // pairs and crosses on a lattice of five: the arms take the colour of the cross, one arm in three goes back to the ground
    key: (u, v, f) => {
      if (single) {
        // every tile its own, here and there two in a row of one colour
        let q = Math.imul(Math.floor((u + (v & 1)) / (((v * 5 + f) & 3) === 1 ? 2 : 1)), 73856093) ^ Math.imul(v, 19349663) ^ Math.imul(f + 1, 83492791);
        q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d);
        return ((q ^ (q >>> 12)) >>> 0) % n;
      }
      const q = mod(u + 2 * v, 5), c = q === 0 ? [u, v] : q === 1 ? [u - 1, v] : q === 4 ? [u + 1, v] : q === 2 ? [u, v - 1] : [u, v + 1];
      if (q && mod(c[0] * 5 + c[1] * 3 + q + f, 3) === 0) return 0;
      return mod(c[0] * 7 + c[1] * 13 + f * 3 + ((c[0] * c[1]) & 3), 11) % n;
    },
  };
}

function normalOf(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return n.map((x) => x / l);
}

/** A brick dormer with a gable and a green roof on a slope that leans back `slope` metres per metre; foot at the origin. */
export function dormer(g, P, o) {
  const { w = 1, h = 1.5, slope = 0.3, mat = P.brick, roof = P.eaves } = o;
  if (g.far && !o.keep) return;
  const f = o.fore === undefined ? 0.12 : o.fore, gh = o.gable || w * 0.62, H = h + gh, b = -(H * slope + 0.05), e = 0.1;
  g.mat(mat);
  g.quad([-w / 2, 0, f], [w / 2, 0, f], [w / 2, h, f], [-w / 2, h, f]);
  g.face([[-w / 2, h, f], [w / 2, h, f], [0, H, f]]);
  g.quad([w / 2, 0, f], [w / 2, 0, b], [w / 2, h, b], [w / 2, h, f]);
  g.quad([-w / 2, 0, b], [-w / 2, 0, f], [-w / 2, h, f], [-w / 2, h, b]);
  g.mat(roof);
  const k = gh / (w / 2), x = w / 2 + e, yl = h - e * k + 0.03, F = f + e;
  g.quad([-x, yl, F], [0, H + 0.03, F], [0, H + 0.03, b], [-x, yl, b]);
  g.quad([0, H + 0.03, F], [x, yl, F], [x, yl, b], [0, H + 0.03, b]);
  if (g.near) {
    const t = 0.1;
    g.quad([-x, yl - t, F], [0, H + 0.03 - t, F], [0, H + 0.03, F], [-x, yl, F]);
    g.quad([0, H + 0.03 - t, F], [x, yl - t, F], [x, yl, F], [0, H + 0.03, F]);
    g.mat(P.eaves).box({ w: w + 0.16, h: 0.08, d: 0.24, z: f, y: -0.02 });
  }
  opening(g, P, { w: w * 0.44, h: h * 0.72, y: h * 0.14, z: f, fw: 0.09, fp: 0.06, frame: o.frame, glass: o.glass });
}

/** A square look-out box with real arched openings on every face: outer and inner walls, so the sky shows through (`glaze`: panes deep in them). */
export function lookout(g, P, s, y, h, o) {
  const { n = 2, aw = 1, ah = 2.2, sill = 0.8, t = 0.45, mat = P.brick } = o;
  if (g.far) {
    g.mat(mat);
    shaft(g, s, y, y + h);
    faces(g, s, (w) => {
      g.mat(P.dark);
      const m = Array.isArray(n) ? n[0] : n;
      for (let j = 0; j < m; j++) g.box({ w: aw, h: ah, d: 0.04, x: ((j + 0.5) / m - 0.5) * w * 0.8, y: y + sill, z: 0.02, open: 'kb' });
    });
    return;
  }
  if (o.blind) {
    // closed storey: windows in sunk panels
    g.mat(mat);
    shaft(g, s, y, y + h);
    faces(g, s, (w) => {
      opening(g, P, { w: aw, h: ah, y: y + sill, head: o.head, glass: true, fw: 0.16 });
      if (!g.near) return;
      g.mat(P.piece);
      for (const q of [-1, 1]) g.box({ w: 0.42, h, d: 0.14, x: q * (w / 2 - 0.3), y, z: 0.07, open: 'kbt' }).box({ w: 0.3, h, d: 0.1, x: q * (w * 0.2), y, z: 0.05, open: 'kbt' });
      g.box({ w, h: 0.3, d: 0.16, y: y + h - 0.3, z: 0.08, open: 'kb' });
    });
    return;
  }
  const holesOf = (w, i) => {
    const m = Array.isArray(n) ? n[i & 1] : n, step = o.step || (w * 0.8) / m, out = [];
    for (let j = 0; j < m; j++) out.push({ x: (j - (m - 1) / 2) * step, y: y + sill, w: aw, h: ah, head: 'round' });
    return out;
  };
  faces(g, s, (w, i) => {
    g.mat(mat).wallOpenings({ x0: -w / 2, y0: y, w, h, holes: holesOf(w, i), depth: t, segments: g.seg(8, 4) });
    g.push().at(0, 0, -t).rotY(180).mat(P.sunk).wallOpenings({ x0: -w / 2 + t, y0: y, w: w - 2 * t, h, holes: holesOf(w, i), depth: 0, segments: g.seg(8, 4) });
    g.pop();
    if (o.glaze) for (const q of holesOf(w, i)) g.mat(P.glass).face(outline(q.w + 0.02, q.h + 0.01, 'round', g.seg(8, 4)).map((p) => [p[0] + q.x, p[1] + q.y, -t * 0.7]));
    if (g.near) {
      const ho = holesOf(w, i);
      for (const q of ho) {
        // an archivolt, a sill and paired half-columns
        g.mat(P.piece).arch({ w: aw, thick: 0.2, depth: 0.12, x: q.x, y: q.y + ah - aw / 2, z: 0.12, faces: 'fse', segments: 8 });
        g.mat(o.sillMat || P.eaves).box({ w: aw + 0.3, h: 0.09, d: 0.2, x: q.x, y: q.y - 0.09, z: 0.08, open: 'k' });
      }
      g.mat(o.trim || P.piece).box({ w: w + 0.12, h: 0.16, d: 0.12, y: y + sill + ah - aw / 2 - 0.08, z: 0.05, open: 'k' });
      const step = ho.length > 1 ? ho[1].x - ho[0].x : 0;
      const at = [-w / 2 + 0.2, w / 2 - 0.2];
      if (step) at.push(0);
      const c = g.part((p) => p.mat(P.piece).lathe({ profile: [[0.13, 0], [0.13, 0.15], [0.09, 0.22], [0.09, ah * 0.35], [0.15, ah * 0.42], [0.09, ah * 0.49], [0.09, ah - aw / 2 - 0.2], [0.14, ah - aw / 2 - 0.1]], segments: 6 }));
      for (const x of at) g.put(c, x, y + sill, 0.07);
    }
  });
  g.mat(P.floor);
  lid(g, grow(s, -0.05), y + sill * 0.4);
}

/** The gilt end of a tent: a cone, a ball and a pole. Returns the height of the pole's end. */
export function gilt(g, P, o) {
  const { x = 0, y, z = 0, r = 0.3, cone = 1.2, ball = 0.22, pole = 1.4 } = o;
  g.push().at(x, y, z).mat(P.gold);
  if (g.far) {
    g.lathe({ profile: [[r, 0], [0.05, cone + ball * 2]], sides: 4 });
  } else {
    g.lathe({ profile: [[r, 0], [r * 0.4, cone]], sides: 8, capTop: true });
    g.ball({ r: ball, y: cone + ball * 0.8, segments: g.seg(8, 5), rings: g.seg(5, 3) });
  }
  if (pole) g.cyl({ r: 0.045, h: pole, y: cone + ball * 1.5, segments: 4, caps: false });
  g.pop();
  return y + cone + ball * 1.5 + pole;
}

/**
 * A wall block with a passage through it (gate): shape `s`, from `y0` to `y1`, the passage `gw` wide and `gh` high (round head)
 * from the ground `floor` through the faces 0 and 2. `leaf`: draw a closed gate at this share of the depth (0 front .. 1 back),
 * with `open` its two leaves folded back against the walls of the passage.
 */
export function gateBlock(g, P, s, y0, y1, o) {
  const { gw, gh, floor = 0, x = 0, mat = P.brick } = o;
  g.mat(mat);
  if (g.far) {
    shaft(g, s, y0, y1);
    faces(g, s, () => g.mat(P.dark).box({ w: gw, h: gh, d: 0.05, x, y: floor, z: 0.025, open: 'kb' }), o.back === false ? [0] : [0, 2]);
    return;
  }
  const depth = s.d;
  const hole = (sx) => [{ x: sx * x, y: floor, w: gw, h: gh, head: 'round' }];
  faces(g, s, (w, i) => {
    g.mat(mat);
    if (i & 1 || (i === 2 && o.back === false)) {
      if (!(i === 2)) g.quad([-w / 2, y0, 0], [w / 2, y0, 0], [w / 2, y1, 0], [-w / 2, y1, 0]);
      return;
    }
    g.wallOpenings({ x0: -w / 2, y0, w, h: y1 - y0, holes: hole(i ? -1 : 1), depth: 0, segments: g.seg(12, 6) });
  });
  g.push().at(s.x, 0, s.z + depth / 2).mat(P.sunk);
  const r = gw / 2, hs = floor + gh - r;
  g.quad([x - r, floor - 0.6, 0], [x - r, floor - 0.6, -depth], [x - r, hs, -depth], [x - r, hs, 0]);
  g.quad([x + r, floor - 0.6, -depth], [x + r, floor - 0.6, 0], [x + r, hs, 0], [x + r, hs, -depth]);
  g.vault({ w: gw, x, y: hs, z0: 0, z1: -depth, segments: g.seg(12, 6) });
  if (o.leaf !== undefined) {
    g.at(x, floor, -depth * o.leaf);
    if (o.open) openLeaves(g, P, gw, hs - floor);
    else gateLeaves(g, P, gw, gh, o.leafMat);
  }
  g.pop();
}

/** Two closed leaves in an arched gate `w` x `h`, facing +z, with a grid of bosses. */
export function gateLeaves(g, P, w, h, mat = P.wood) {
  const n = g.seg(10, 5, 3);
  g.mat(mat).face(outline(w, h, 'round', n).map((p) => [p[0], p[1], 0]));
  g.face(outline(w, h, 'round', n).reverse().map((p) => [p[0], p[1], -0.12]));
  if (!g.near) return;
  g.mat(P.iron).box({ w: 0.08, h: h - 0.1, d: 0.08, z: 0.03, open: 'b' });
  const b = g.part((p) => p.mat(P.iron).box({ w: 0.12, h: 0.12, d: 0.08, z: 0.04, open: 'k' }));
  for (let y = 0.5; y < h - 0.5; y += 0.62) {
    for (let x = 0.35; x < w / 2 - 0.15; x += 0.6) {
      if (y > h - w / 2 && Math.hypot(x, y - h + w / 2) > w / 2 - 0.3) continue;
      g.put(b, x, y, 0).put(b, -x, y, 0);
    }
  }
}

/** The leaves of an open gate `w` wide, `h` high: each lies along its wall behind the plane z = 0, bosses to the passage. */
export function openLeaves(g, P, w, h) {
  for (const s of [-1, 1]) {
    const l = w / 2 - 0.08;
    g.mat(P.wood).box({ w: 0.12, h, d: l, x: s * (w / 2 - 0.12), z: -l / 2, open: 'b' });
    if (!g.near) continue;
    const b = g.part((p) => p.mat(P.iron).box({ w: 0.06, h: 0.12, d: 0.12 }));
    for (let y = 0.5; y < h - 0.3; y += 0.62) for (let z = 0.3; z < l; z += 0.5) g.put(b, s * (w / 2 - 0.2), y, -z);
  }
}
