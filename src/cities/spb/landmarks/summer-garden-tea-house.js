/**
 * Чайный домик в Летнем саду (Ludwig Charlemagne, 1827). Dossier: docs/style/landmarks.md §3.16, "Inside": a low wooden
 * house under a hipped roof, in each long front a loggia of Doric columns before a glazed oak screen.
 *
 * Local frame: origin = the middle of the mapped outline of way 159079293 (15.97 x 13.17 m [M]), +z = azimuth
 * 250.8° (the front of the entrance, to the main alley), x along the house; -z the garden front, to the Fontanka.
 *
 * Read off three photographs [S: Commons, "230. St. Petersburg. Pavilion Tea house in the Summer Garden.jpg", the garden
 * front from its left corner, "231. ...", the entrance front from its right corner, "Tea house. Summer garden.jpg", the
 * ornament]. In both the same short end stands in the low sun of an autumn afternoon with the entrance front, and the
 * garden front in the shade: so the end is the one to the south-south-east and the entrance looks west. The sizes come
 * from the pictures by their vanishing points and the mapped length of the fronts.
 *
 * All round: a footing of limestone 0.55 m high under a dark slab, a strip of cobbles before it; walls of level boards
 * 8.6 cm wide, ochre, white strips at the corners; over them from 3.9 to 4.54 m a frieze of white boards; eaves 0.75 m
 * out on a soffit with flat blocks 0.68 m apart; zinc downpipes. Columns 3.35 m high, smooth, without a base, under
 * square abaci, half pillars at the ends of the row; before the loggia steps between two blocks of stone.
 * Garden front: a loggia of 8.2 m in five equal bays, three glazed doors of one leaf and a window with balusters under
 * it in each outer bay, transoms over all; on each blank wing the carved ornament `thyrsus`. Entrance front: a loggia
 * of 6.5 m with two columns 3.54 m apart, between them a pair of doors with a side light each way, windows with
 * balusters in the outer bays; a double door in each wing, a dark memorial plate by the corner (the lines on it that
 * cannot be read are left out), a half-round dormer. Short end: double doors, 1.38 x 2.78 m, panes over panels, white
 * casings, a step. White curtains stand behind the panes. The hue of the boards is measured against the white beside it
 * (`#E0C998`). Height of the ridge 7.7 m [M]; from the ground the roof is hidden by its eaves, here as in the pictures.
 * Not seen and so an estimate [E]: the other short end (built as the one in the pictures).
 */

const W = 15.97, D = 13.17;
const FOOT = 0.55, ARCH = 3.9, WALL = 4.54, EAVE = 0.75, TOP = 4.86, RIDGE = 7.7;
const BAY = 1.64;
const DEEP = 0.95; // from the front to the oak screen
const COL = D / 2 - 0.24; // the axis of the columns
/**
 * The two long fronts. `half` the loggia's half width, `cols` the axes of its columns, `bays` its screen: [middle, width,
 * kind], `door` the axes of the doors in the wings, `posts` of the screen; all from the middle of the front.
 */
const GARDEN = {
  half: 2.5 * BAY, cols: [-1.5, -0.5, 0.5, 1.5].map((i) => i * BAY), door: [], posts: [-1.5, -0.5, 0.5, 1.5].map((i) => i * BAY),
  bays: [-2, -1, 0, 1, 2].map((i) => [i * BAY, BAY - 0.26, Math.abs(i) > 1 ? 'window' : 'leaf']),
};
const ENTRANCE = {
  half: 3.28, cols: [-1.77, 1.77], door: [-4.75, 4.75], posts: [-1.77, -0.87, 0.87, 1.77],
  bays: [[-2.46, 1.14, 'window'], [-1.32, 0.72, 'light'], [0, 1.56, 'pair'], [1.32, 0.72, 'light'], [2.46, 1.14, 'window']],
};
const DOOR = { w: 1.38, h: 2.78, y: 0.28, pitch: 3.27 };
const ID = 159079293;

export const meta = {
  id: 'summer-garden-tea-house',
  name: 'Чайный домик',
  replaces: [ID],
  at: { e: 1110.17, n: 813.68 },
  facing: 250.8,
  ground: 'curb',
  radius: 11.5,
  height: 7.7,
  flood: { color: '#FFE2B8', strength: 0.7 },
  studio: { detail: [0, 2.6, D / 2, 9, 25, 6] },
};

/**
 * The carved ornament of the wings [S: photograph]: a thyrsus lying level, a cone on each end, a ribbon wound about it;
 * a wreath with a rosette in the middle; two shoots of vine to each side, crossing on the rod in two loops, one longer
 * than the other, hung with leaves. 3.2 m long over boards of a hand's breadth; in the frame of the wall, its middle at
 * the origin.
 */
function thyrsus(g, m, scale = 1) {
  g.push().scale(scale);
  g.mat(m.carved);
  const rod = 0.06;
  if (!g.near) {
    // from across the alley: the rod, the wreath, the clumps of leaves
    g.box({ w: 3.1, h: 0.06, d: 0.05, y: -0.03, z: 0.03, open: 'klr' });
    g.push().rotX(90).lathe({ profile: [[0.26, 0], [0.24, 0.06], [0.16, 0.05], [0.001, 0.03]], segments: 10 }).pop();
    for (const s of [-1, 1]) for (const q of [-1, 1]) for (const [x, y, w] of [[0.5, 0.17, 0.42], [1.04, 0.15, 0.4]]) g.quad([s * x - w / 2, q * y, 0.05], [s * x, q * y - 0.08, 0.05], [s * x + w / 2, q * y, 0.05], [s * x, q * y + 0.08, 0.05]);
    g.pop();
    return;
  }
  for (const s of [-1, 1]) g.tube({ path: s < 0 ? [[-1.42, 0, rod], [-0.24, 0, rod]] : [[0.24, 0, rod], [1.42, 0, rod]], r: 0.024, segments: 8 });
  // the wreath: two strands of laurel wound round each other, inside it a disc with a rosette
  for (const q of [0, 1]) {
    const path = [], n = 32;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, w = a * 9 + q * Math.PI, R = 0.232 + 0.026 * Math.cos(w);
      path.push([R * Math.cos(a), R * Math.sin(a), 0.055 + 0.026 * Math.sin(w)]);
    }
    g.tube({ path, radii: path.map((_, i) => (i % 2 ? 0.036 : 0.026)), closed: true, segments: 5 });
  }
  const face = (z, o) => g.push().at(0, 0, z).rotX(90).lathe(o).pop();
  face(0.02, { profile: [[0.185, 0], [0.185, 0.03], [0.165, 0.045], [0.15, 0.03], [0.14, 0.02], [0.001, 0.02]], segments: 32 });
  face(0.045, { profile: [[0.125, 0], [0.12, 0.014], [0.07, 0.006], [0.001, 0.004]], segments: 40, lobes: 8, lobeDepth: 0.26 });
  face(0.052, { profile: [[0.072, 0], [0.066, 0.02], [0.03, 0.012], [0.001, 0.01]], segments: 32, lobes: 8, lobeDepth: 0.22 });
  face(0.062, { profile: [[0.026, 0], [0.02, 0.018], [0.001, 0.024]], segments: 10 });
  let k = 0;
  const leaf = (x, y, z, r, deg) => {
    // a vine leaf: five lobes, hollow in the middle, tipped off the wall its own way
    const h = [((k * 7919) % 97) / 97 - 0.5, ((k * 10473) % 101) / 101 - 0.5];
    k++;
    g.push().at(x, y, z).rotZ(deg).rotX(90 + h[0] * 44).rotZ(h[1] * 40);
    g.lathe({ profile: [[r, 0], [r * 0.58, 0.017], [0.001, 0.003]], segments: 20, lobes: 5, lobeDepth: 0.2 });
    g.pop();
  };
  for (const s of [-1, 1]) {
    // the cone: a knop, the scales in rings
    g.push().at(s * 1.42, 0, rod).rotZ(-s * 90);
    g.lathe({ profile: [[0.024, -0.03], [0.042, -0.02], [0.042, 0], [0.03, 0.012], [0.062, 0.03], [0.07, 0.07], [0.058, 0.12], [0.034, 0.16], [0.001, 0.185]], segments: 16, lobes: 8, lobeDepth: 0.1 });
    for (let a = 0; a < 4; a++) for (let b = 0; b < 8; b++) {
      const t = ((b + (a % 2) / 2) / 8) * 2 * Math.PI, R = [0.066, 0.068, 0.056, 0.036][a], y = 0.045 + a * 0.034;
      g.push().at(R * Math.sin(t), y, R * Math.cos(t)).ball({ rx: 0.017, ry: 0.024, rz: 0.017, segments: 5, rings: 3 }).pop();
    }
    g.pop();
    // the ribbon: three turns by the wreath, wide and flat
    for (let q = 0; q < 3; q++) {
      const x = s * (0.36 + q * 0.105), w = 0.032, R = 0.052, n = 8, pts = (o) => Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI;
        return [x + s * (o + (i / n - 0.5) * 0.1), -Math.cos(a) * (R + 0.03), rod - 0.03 + Math.sin(a) * R];
      });
      const a = pts(-w), b = pts(w);
      for (let i = 0; i < n; i++) if (s > 0) g.quad(a[i], b[i], b[i + 1], a[i + 1]); else g.quad(b[i], a[i], a[i + 1], b[i + 1]);
    }
    // the two shoots: opposite waves that meet by the wreath, half way and at the cone
    for (const q of [-1, 1]) {
      const at = (t) => {
        const u = t < 0.48 ? t / 0.48 : (t - 0.48) / 0.52, amp = t < 0.48 ? 0.2 : 0.165;
        return [s * (0.24 + 1.08 * t), q * (t < 0.48 ? 1 : -1) * amp * Math.sin(Math.PI * u) ** 0.8, 0.035 + 0.05 * Math.abs(Math.cos(Math.PI * u)) * (q > 0 ? 1 : 0.2)];
      };
      const n = 18;
      g.tube({ path: Array.from({ length: n + 1 }, (_, i) => at(i / n)), radii: Array.from({ length: n + 1 }, (_, i) => 0.017 - 0.007 * (i / n)), segments: 5 });
      for (let i = 0; i < 13; i++) {
        const t = 0.05 + (i / 12.5) * 0.93, [x, y, z] = at(t), side = i % 2 ? 1 : -1, off = 0.052 + 0.014 * ((i * 5) % 3);
        leaf(x + 0.012 * side, y + side * off, z + 0.02 + 0.012 * (i % 3), 0.074 + 0.012 * ((i * 7) % 4) / 3, side * 20 + i * 37);
        // tendrils of little grapes here and there
        if (i % 4 === 2) for (let b = 0; b < 5; b++) g.push().at(x - side * 0.01 + 0.022 * ((b % 3) - 1), y - side * (0.045 + 0.02 * Math.floor(b / 3 + 0.4)), z + 0.02).ball({ r: 0.015, segments: 5, rings: 3 }).pop();
      }
    }
  }
  g.pop();
}

/** Draw with the pattern of the material lying down: boards along the wall instead of up it. */
function level(g, draw) {
  const i0 = g.nv;
  draw();
  for (let i = i0; i < g.nv; i++) {
    const u = g.uvs[i * 2];
    g.uvs[i * 2] = g.uvs[i * 2 + 1];
    g.uvs[i * 2 + 1] = -u;
  }
}

/** Slender pieces of oak in the plane `z`: [x, y, w, h] each. */
function bars(g, z, d, list) {
  for (const [x, y, w, h] of list) g.box({ w, h, d, x, y, z, open: 'k' });
}

/**
 * A door of oak, of two leaves or of `one`, in an opening `w` x `h` with its sill at `y`: over a panelled foot the panes
 * `rows` ([from, to] over the sill). In the frame of the wall, `x` the middle of the opening. `fixed`: a side light.
 */
function leaves(g, m, x, y, w, h, rows, { reveal = 0.1, one = false, fixed = false, glassMat = m.frost } = {}) {
  g.window({ x, y, w, h, reveal, frame: 0.05, frameMat: m.oak, glassMat, bars: [one ? 1 : 2, 1], lit: 0.7, surround: false, sill: false });
  if (!g.near) return;
  const st = one && w < 1 ? 0.075 : 0.1; // the stiles of a narrow light are slighter
  const z = -reveal + 0.035, lw = (one ? w : w / 2) - 0.02, foot = rows[0][0], lock = one ? x + w / 2 - 0.12 : x + 0.07;
  g.mat(m.oak);
  for (const s of one ? [0] : [-1, 1]) {
    const c = x + s * (w / 4), gx = lw / 2 - st / 2;
    // the stiles, the rails between the panes, the foot with its raised panel
    bars(g, z, 0.06, [[c - gx, y + 0.02, st, h - 0.03], [c + gx, y + 0.02, st, h - 0.03], [c, y + 0.02, lw, foot - 0.02], [c, y + h - 0.1, lw, 0.09]]);
    for (let i = 1; i < rows.length; i++) bars(g, z, 0.06, [[c, y + rows[i - 1][1], lw, rows[i][0] - rows[i - 1][1]]]);
    const pw = lw - 2 * st, p0 = y + 0.16, ph = foot - 0.27;
    bars(g, z + 0.034, 0.02, [[c, p0, pw, 0.03], [c, p0 + ph - 0.03, pw, 0.03], [c - pw / 2 + 0.015, p0, 0.03, ph], [c + pw / 2 - 0.015, p0, 0.03, ph]]);
    g.box({ w: pw - 0.14, h: ph - 0.14, d: 0.022, x: c, y: p0 + 0.07, z: z + 0.034, open: 'k' });
    // a bead round each pane
    for (const [a, b] of rows) bars(g, z + 0.03, 0.02, [[c - gx + st / 2 + 0.01, y + a, 0.022, b - a], [c + gx - st / 2 - 0.01, y + a, 0.022, b - a], [c, y + a, pw, 0.022], [c, y + b - 0.022, pw, 0.022]]);
  }
  if (!one) g.box({ w: 0.05, h: h - 0.04, d: 0.03, x, y: y + 0.02, z: z + 0.04, open: 'k' });
  if (fixed) return;
  g.mat(m.brass);
  const to = lock + (one ? -0.11 : 0.11);
  g.tube({ path: [[lock, y + 1.05, z + 0.03], [lock, y + 1.05, z + 0.09], [to, y + 1.04, z + 0.09]], r: 0.011, segments: 5 });
  g.box({ w: 0.04, h: 0.2, d: 0.01, x: lock, y: y + 0.94, z: z + 0.035, open: 'k' });
}

/** A double door in a wall at `x`, in its white casing; from afar a flat one. */
function door(g, m, x, y, w, h, rows) {
  if (!g.near) {
    g.mat(m.white).box({ w: w + 0.2, h: h + 0.1, d: 0.09, x, y, z: 0.045, open: 'kb' });
    g.mat(m.oak).box({ w, h, d: 0.12, x, y, z: 0.06, open: 'kb' });
    g.mat(m.pane).box({ w: w - 0.3, h: h - rows[0][0] - 0.12, d: 0.02, x, y: y + rows[0][0], z: 0.13, open: 'kb' });
    return;
  }
  leaves(g, m, x, y, w, h, rows);
  g.mat(m.white);
  g.sweepV({ path: [[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]], profile: [[0, 0], [0.04, 0], [0.045, 0.02], [0.045, 0.085], [0.03, 0.1], [0, 0.1]] });
}

/** The wall of a short end between the plinth and the frieze: three double doors in white casings. */
function end(g, m, fl) {
  const at = [-DOOR.pitch, 0, DOOR.pitch].map((x) => D / 2 + x), { w, h, y } = DOOR;
  g.mat(m.boards);
  level(g, () => g.wallOpenings({ w: D, h: ARCH - y, y0: y, holes: g.near ? at.map((x) => ({ x, y, w, h })) : [], depth: 0, segments: 4 }));
  // the plinth stops at the doors
  const cuts = [-0.1, ...at.flatMap((x) => [x - w / 2 - 0.1, x + w / 2 + 0.1]), D + 0.1];
  if (!g.near) plinth(g, m, -0.1, D + 0.1);
  else for (let i = 0; i < cuts.length; i += 2) plinth(g, m, cuts[i], cuts[i + 1]);
  if (g.far) {
    g.mat(fl);
    for (const x of at) g.quad([x - w / 2, y, 0.12], [x + w / 2, y, 0.12], [x + w / 2, y + h, 0.12], [x - w / 2, y + h, 0.12]);
    return;
  }
  at.forEach((x, i) => {
    door(g, m, x, y, w, h, [[0.78, 1.9], [2.05, 2.68]]);
    if (!g.near) return;
    // under the sill the wall goes down to the ground; a step with a mat before the outer doors
    g.mat(m.lime).box({ w: w + 0.2, h: y, d: 0.12, x, y: 0, z: 0.02, open: 'kb' });
    if (i !== 1) {
      g.mat(m.lime).box({ w: w + 0.42, h: 0.15, d: 0.55, x, y: 0, z: 0.35, open: 'b' });
      g.mat(m.mat).box({ w: 0.95, h: 0.018, d: 0.4, x: x - 0.05, y: 0.15, z: 0.38, open: 'b' });
    }
  });
}

/** A stretch of the limestone footing along a wall from `a` to `b`, under its dark slab. */
function plinth(g, m, a, b) {
  const w = b - a, x = (a + b) / 2;
  g.mat(m.lime).box({ w, h: FOOT - 0.05, d: 0.2, x, y: 0, z: 0, open: 'kb' });
  if (!g.far) g.mat(m.slab).box({ w: w + 0.02, h: 0.05, d: 0.28, x, y: FOOT - 0.05, z: 0, open: 'kb' });
}

/** A long front `F`: two wings of boards, the loggia between them with its columns, screen and steps. */
function front(g, k, m, fl, F) {
  const mid = W / 2, wing = mid - F.half, span = 2 * F.half, rows = [[0.95, 2.28]], dh = 2.38, dy = FOOT + 0.01;
  g.mat(m.boards);
  for (const s of [-1, 1]) {
    g.push().at(s < 0 ? 0 : W - wing, 0, 0);
    const holes = g.near ? F.door.filter((x) => x * s > 0).map((x) => ({ x: x + mid - (s < 0 ? 0 : W - wing), y: dy, w: DOOR.w, h: dh })) : [];
    level(g, () => g.wallOpenings({ w: wing, h: ARCH - FOOT, y0: FOOT, holes, depth: 0, segments: 1 }));
    g.pop();
  }
  plinth(g, m, -0.1, W + 0.1);
  g.push().at(mid, 0, 0);
  if (g.far) {
    g.mat(fl).quad([-F.half, FOOT, 0], [F.half, FOOT, 0], [F.half, ARCH, 0], [-F.half, ARCH, 0]);
    for (const x of F.door) g.quad([x - DOOR.w / 2, dy, 0.02], [x + DOOR.w / 2, dy, 0.02], [x + DOOR.w / 2, dy + dh, 0.02], [x - DOOR.w / 2, dy + dh, 0.02]);
    g.mat(m.white);
    for (const x of F.cols) g.box({ w: 0.34, h: ARCH - FOOT, d: 0.02, x, y: FOOT, z: 0.02, open: 'kbt' });
    g.pop();
    return;
  }
  for (const x of F.door) door(g, m, x, dy, DOOR.w, dh, rows);
  /* the loggia: its cheeks, floor and ceiling, the screen */
  g.flood(0.6);
  for (const s of [-1, 1]) {
    g.mat(m.boards);
    const x = s * F.half, z0 = s > 0 ? -DEEP : 0, z1 = s > 0 ? 0 : -DEEP;
    level(g, () => g.quad([x, FOOT, z0], [x, FOOT, z1], [x, ARCH, z1], [x, ARCH, z0]));
  }
  g.mat(m.ceiling).quad([-F.half, ARCH, -DEEP], [F.half, ARCH, -DEEP], [F.half, ARCH, 0], [-F.half, ARCH, 0]);
  g.mat(m.slab).quad([-F.half, FOOT + 0.005, 0], [F.half, FOOT + 0.005, 0], [F.half, FOOT + 0.005, -DEEP], [-F.half, FOOT + 0.005, -DEEP]);
  g.push().at(0, 0, -DEEP);
  // under a transom each: doors, windows over a boarded parapet; over the whole a band of boards to the ceiling
  const y0 = FOOT + 0.02, sill = 0.98, head = 2.42, tr = [2.5, 2.95], top = 3.06;
  const lights = F.bays.map(([x, w, kind]) => ({ x, w, y: y0 + (kind === 'window' ? sill : 0), h: head - (kind === 'window' ? sill : 0) }));
  const over = F.bays.map(([x, w]) => ({ x, w, y: y0 + tr[0], h: tr[1] - tr[0] }));
  g.mat(m.boards);
  level(g, () => g.box({ w: span, h: ARCH - y0 - top, d: 0.02, y: y0 + top, z: 0.01, open: 'ktlr' }));
  g.push().at(-F.half, 0, 0);
  g.mat(m.oak).wallOpenings({ w: span, h: top, y0, holes: g.near ? [...lights, ...over].map((o) => ({ ...o, x: o.x + F.half })) : [], depth: 0, segments: 1 });
  g.pop();
  if (g.near) {
    const pane = { reveal: 0.06, frameMat: m.oak, glassMat: m.curtain, bars: [1, 1], lit: 0.7, surround: false, sill: false };
    F.bays.forEach(([x, w, kind], i) => {
      g.window({ ...over[i], ...pane, frame: 0.06 });
      const o = lights[i];
      if (kind === 'window') g.window({ ...o, ...pane, frame: 0.085 });
      else leaves(g, m, x, o.y, w, o.h, [[0.95, o.h - 0.1]], { reveal: 0.07, one: kind !== 'pair', fixed: kind === 'light', glassMat: m.curtain });
    });
    // the posts of the screen, the rail under the transoms and the head
    g.mat(m.oak);
    for (const x of [-F.half + 0.05, ...F.posts, F.half - 0.05]) g.box({ w: 0.11, h: top, d: 0.06, x, y: y0, z: 0.03, open: 'k' });
    const rail = (y, a) => g.sweep({ path: [[-F.half, 0], [F.half, 0]], y: y0 + y, profile: [[0, 0], [a, 0.01], [a + 0.02, 0.04], [a, 0.07], [0, 0.08]], caps: false });
    rail(head, 0.05);
    rail(top - 0.06, 0.07);
    // the outer bays are boarded under their windows, behind the balusters
    g.mat(m.boards);
    for (const [x, w, kind] of F.bays) if (kind === 'window') level(g, () => g.box({ w: w + 0.12, h: sill - 0.05, d: 0.03, x, y: FOOT, z: 0.02, open: 'kb' }));
  } else {
    g.mat(m.pane);
    for (const h of [...lights, ...over]) {
      const a = h.h > 2 ? 0.95 : 0;
      g.quad([h.x - h.w / 2, h.y + a, 0.02], [h.x + h.w / 2, h.y + a, 0.02], [h.x + h.w / 2, h.y + h.h, 0.02], [h.x - h.w / 2, h.y + h.h, 0.02]);
    }
  }
  g.pop();
  g.flood(1);
  /* columns, the half pillars at the ends, balusters in the outer bays */
  const zc = COL - D / 2, H = ARCH - FOOT, last = F.cols[F.cols.length - 1];
  g.mat(m.paint);
  for (const x of F.cols) {
    g.push().at(x, FOOT, zc);
    if (g.near) {
      g.lathe({ profile: [[0.19, 0], [0.19, 0.5], [0.187, 1.2], [0.176, 2.0], [0.16, 2.95], [0.176, 2.965], [0.176, 2.99], [0.16, 3.0], [0.16, 3.07], [0.18, 3.08], [0.182, 3.1], [0.215, 3.15], [0.235, 3.2], [0.235, 3.22]], segments: 28 });
      g.box({ w: 0.52, h: H - 3.22, d: 0.52, y: 3.22, open: 't' });
    } else {
      g.cyl({ r: 0.19, r2: 0.165, h: 3.2, segments: 7, caps: false });
      g.box({ w: 0.5, h: 0.14, d: 0.5, y: 3.2, open: 't' });
    }
    g.pop();
  }
  for (const s of [-1, 1]) {
    const x = s * (F.half - 0.1);
    g.box({ w: 0.2, h: H, d: 0.38, x, y: FOOT, z: zc + 0.06, open: 'b' });
    if (!g.near) continue;
    // its capital: a fillet, an echinus with four sides, the abacus of the columns
    g.push().at(x, ARCH, zc + 0.06);
    g.sweep({ path: k.rectPath(0.2, 0.38), closed: true, y: -0.36, profile: [[0, 0], [0.015, 0], [0.015, 0.03], [0, 0.035]] });
    g.sweep({ path: k.rectPath(0.2, 0.38), closed: true, y: -0.28, profile: [[0, 0], [0.012, 0.01], [0.05, 0.08], [0.07, 0.13], [0.07, 0.15]] });
    g.box({ w: 0.36, h: 0.13, d: 0.54, y: -0.13, open: 't' });
    g.pop();
    const a = s * (F.half - 0.2), b = s * (last + 0.18), x0 = Math.min(a, b), x1 = Math.max(a, b);
    g.balustrade({ path: [[x0, zc], [x1, zc]], y: FOOT + 0.12, h: 0.86, spacing: 0.21, pedestals: 0, pedestalW: 0.05, thick: 0.13, mat: m.paint });
    g.mat(m.paint).box({ w: x1 - x0, h: 0.13, d: 0.2, x: (x0 + x1) / 2, y: FOOT, z: zc, open: 'b' });
  }
  /* the steps before the middle bays, between two blocks of the footing's stone */
  const half = last + 0.12;
  for (const s of [-1, 1]) {
    g.mat(m.lime).box({ w: 0.72, h: FOOT - 0.09, d: 1.35, x: s * (half - 0.36), y: 0, z: 0.75, open: 'kb' });
    g.mat(m.slab).box({ w: 0.78, h: 0.09, d: 1.4, x: s * (half - 0.36), y: FOOT - 0.09, z: 0.77, open: 'kb' });
  }
  for (let i = 0; i < 3; i++) {
    const d = 0.38 + i * 0.36, h = FOOT - (i * FOOT) / 3;
    g.mat(i ? m.lime : m.slab).box({ w: 2 * (half - 0.72), h: i ? h : 0.09, d: i ? 0.36 : 0.38, y: i ? 0 : h - 0.09, z: 0.07 + d - (i ? 0.18 : 0.19), open: i ? 'kblr' : 'klr' });
    if (!i) g.mat(m.lime).box({ w: 2 * (half - 0.72), h: h - 0.09, d: 0.36, y: 0, z: 0.25, open: 'kblr' });
  }
  /* on the wings: the ornament on the garden front, the plate by the right corner of the entrance front */
  if (F === GARDEN) for (const s of [-1, 1]) {
    g.push().at(s * (mid - wing / 2), ARCH - 0.54, 0);
    thyrsus(g, m, 0.9);
    g.pop();
  } else if (g.near) {
    const x = mid - 1.36, y = 2.24;
    g.mat(m.plate).box({ w: 0.6, h: 0.84, d: 0.03, x, y, z: 0.025, open: 'k' });
    for (const a of [-0.25, 0.25]) for (const b of [0.06, 0.78]) g.push().at(x + a, y + b, 0.04).ball({ r: 0.012, segments: 6, rings: 4 }).pop();
    const line = (text, h, w, b) => g.text({ text, h, w, x, y: y + b, z: 0.0425, mat: m.letters, align: 'center', font: 'sans' });
    line('ПАМЯТНИК\nАРХИТЕКТУРЫ', 0.03, 0.4, 0.7);
    line('ЧАЙНЫЙ ДОМИК\nПОСТРОЕН В 1827 ГОДУ\nАРХИТЕКТОР\nЛ. И. ШАРЛЕМАНЬ', 0.034, 0.5, 0.54);
    line('ОХРАНЯЕТСЯ\nГОСУДАРСТВОМ', 0.03, 0.4, 0.2);
  }
  g.pop();
}

/** The half-round dormer on the slope over the entrance: `z` its face, `r` its radius; slope from (TOP, edge) to the ridge. */
function dormer(g, m, z, r) {
  const at = (q) => TOP + (RIDGE - TOP) * (1 - q / (D / 2 + EAVE + 0.08)), y = at(z) - 0.08, n = g.near ? 12 : 6;
  // the barrel runs back until the slope swallows it
  const back = Math.max(0, (D / 2 + EAVE + 0.08) * (1 - (y + r - TOP) / (RIDGE - TOP)) - 0.1);
  const p = (i, R, q) => [-R * Math.cos((i / n) * Math.PI), y + R * Math.sin((i / n) * Math.PI), q];
  g.mat(m.roof).flood(0.35);
  for (let i = 0; i < n; i++) g.quad(p(i, r, z), p(i + 1, r, z), p(i + 1, r, back), p(i, r, back));
  g.mat(m.edge);
  for (let i = 0; i < n; i++) g.quad(p(i, r - 0.05, z), p(i + 1, r - 0.05, z), p(i + 1, r, z), p(i, r, z));
  g.mat(m.hollow).face(Array.from({ length: n + 1 }, (_, i) => p(n - i, r - 0.05, z - 0.03)));
  if (g.near) {
    g.mat(m.edge);
    for (let i = 1; i < 5; i++) {
      const h = (i / 5) * (r - 0.05);
      g.box({ w: 2 * Math.sqrt((r - 0.05) ** 2 - h * h), h: 0.025, d: 0.05, y: y + h, z: z - 0.02 });
    }
  }
  g.flood(1);
}

/** A zinc downpipe on the wall at `x`: a funnel at the eaves, back under them to the wall, a boot over the slab. */
function downpipe(g, m, x) {
  g.mat(m.zinc);
  const r = 0.055;
  g.push().at(x, WALL + 0.02, EAVE - 0.02).lathe({ profile: [[r, -0.16], [r + 0.01, -0.1], [0.15, 0.06], [0.155, 0.16], [0.145, 0.16], [0.001, 0.05]], segments: 12 }).pop();
  g.tube({ path: [[x, WALL - 0.12, EAVE - 0.02], [x, WALL - 0.34, EAVE - 0.05], [x, WALL - 0.78, 0.13], [x, WALL - 0.96, 0.1], [x, FOOT + 0.24, 0.1], [x, FOOT + 0.12, 0.17], [x, FOOT + 0.05, 0.29]], r, segments: 10 });
  for (const y of [1.3, 2.4, 3.4]) g.push().at(x, y, 0.1).lathe({ profile: [[r + 0.012, -0.02], [r + 0.012, 0.02]], segments: 10 }).pop();
}

/** Cobbles round the footing, a strip 0.62 m wide with gaps where the steps are. In the frame of a side `len` long. */
function cobbles(g, m, len, gaps, corner) {
  g.mat(m.earth).box({ w: len + 2 * corner, h: 0.02, d: 0.7, x: len / 2, y: 0, z: 0.42, open: 'kb' });
  g.mat(m.cobble);
  const pitch = 0.135, n = Math.ceil((len + 2 * corner) / pitch);
  let k = 0;
  for (let row = 0; row < 5; row++) for (let i = 0; i < n; i++) {
    k++;
    const a = ((k * 7919) % 211) / 211, b = ((k * 10473) % 197) / 197;
    const x = -corner + (i + (row % 2) / 2 + (a - 0.5) * 0.35) * pitch, z = 0.16 + (row + 0.5 + (b - 0.5) * 0.3) * 0.122;
    if (x > len + corner || gaps.some(([c, h, zt]) => Math.abs(x - c) < h && z < zt)) continue;
    g.push().at(x, 0.008, z).rotY(a * 180).lathe({ profile: [[0.06 + 0.012 * b, 0], [0.05, 0.026 + 0.012 * a], [0.001, 0.04 + 0.012 * a]], segments: 6 }).pop();
  }
}

export function build(k, env) {
  const g = k.geo(env), K = k.KIND, P = k.PATTERN;
  const m = {
    boards: k.mat(K.plaster, '#E0C998', { pattern: P.planks, param: 8.6 }),
    friezes: k.mat(K.plaster, '#F0ECE1', { pattern: P.planks, param: 9 }),
    white: k.mat(K.plaster, '#F0ECE1'),
    paint: k.mat(K.plaster, '#EEECE6'),
    carved: k.mat(K.flat, '#DAD7CF'),
    ceiling: k.mat(K.plaster, '#D9D4C6', { pattern: P.planks, param: 12 }),
    oak: k.mat(K.wood, '#937049'),
    pane: k.mat(K.glass, '#5A6064'),
    curtain: k.mat(K.glass, '#8C908D'), // a white curtain behind the glass
    frost: k.mat(K.glass, '#63686A'), // the figured panes of the doors
    hollow: k.mat(K.flat, '#17191A'),
    plate: k.mat(K.polished, '#2A2B33'),
    letters: k.mat(K.flat, '#A9A79F'),
    lime: k.mat(K.porous, '#959086', { pattern: P.ashlar, param: 25 }),
    slab: k.mat(K.stone, '#6B6A66'),
    cobble: k.mat(K.stone, '#8A8278'),
    earth: k.mat(K.stone, '#6A5C50'),
    roof: k.mat(K.roof, '#6C7370', { pattern: P.seams, param: 60 }),
    edge: k.mat(K.flat, '#4B5150'),
    zinc: k.mat(K.flat, '#A3A9AA'),
    brass: k.mat(K.gold, '#B48A3A'),
    mat: k.mat(K.flat, '#24231F'),
  };
  const dark = k.mat(K.flat, '#5A4630');
  g.flood(1);
  const sides = k.rectPath(W, D);
  k.eachSegment(sides, true, (a, len, deg) => {
    g.push().at(a[0], 0, a[1]).rotY(deg);
    const long = len > 14;
    const F = long ? (Math.abs(deg % 360) < 1 ? ENTRANCE : GARDEN) : null;
    if (long) front(g, k, m, dark, F);
    else end(g, m, dark);
    // the frieze of white boards on a strip, the corner strips
    g.mat(m.friezes);
    level(g, () => g.wallOpenings({ w: len, h: WALL - ARCH, y0: ARCH, holes: [], depth: 0, segments: 1 }));
    if (!g.far) {
      g.mat(m.white);
      g.box({ w: len + 0.08, h: 0.05, d: 0.04, x: len / 2, y: ARCH - 0.025, z: 0.02, open: 'k' });
      for (const x of [0.04, len - 0.04]) g.box({ w: 0.12, h: ARCH - FOOT, d: 0.03, x, y: FOOT, z: 0.015, open: 'kb' });
      // flat blocks under the soffit
      const n = Math.round(len / 0.68), step = len / n;
      if (g.near) for (let i = 0; i <= n; i++) g.box({ w: 0.27, h: 0.09, d: 0.42, x: i * step, y: WALL - 0.03, z: 0.3, open: 't' });
      else for (let i = 0; i < n; i++) g.quad([(i + 0.3) * step, WALL - 0.02, 0.1], [(i + 0.7) * step, WALL - 0.02, 0.1], [(i + 0.7) * step, WALL - 0.02, 0.5], [(i + 0.3) * step, WALL - 0.02, 0.5]);
      if (g.near) {
        g.box({ w: len, h: 0.07, d: 0.06, x: len / 2, y: WALL - 0.05, z: 0.03, open: 'k' });
        if (long) for (const x of [0.32, len - 0.32]) downpipe(g, m, x);
        const steps = long ? [[len / 2, F.cols[F.cols.length - 1] + 0.18, 9]] : [-1, 0, 1].map((i) => [len / 2 + i * DOOR.pitch, DOOR.w / 2 + 0.24, i ? 0.66 : 0]);
        cobbles(g, m, len, steps, long ? 0.78 : 0);
      }
    }
    g.pop();
  });

  /* the eaves: a soffit of boards, a moulded edge, the turned iron; the hipped roof */
  const X = W / 2 + EAVE, Z = D / 2 + EAVE, ySof = WALL + 0.06;
  g.mat(m.ceiling).flood(0.8);
  for (const [w, d, x, z] of [[2 * X, EAVE, 0, D / 2 + EAVE / 2], [2 * X, EAVE, 0, -D / 2 - EAVE / 2], [EAVE, D, W / 2 + EAVE / 2, 0], [EAVE, D, -W / 2 - EAVE / 2, 0]]) g.quad([x - w / 2, ySof, z - d / 2], [x + w / 2, ySof, z - d / 2], [x + w / 2, ySof, z + d / 2], [x - w / 2, ySof, z + d / 2]);
  g.flood(1).mat(m.white);
  const edge = g.near ? [[-0.05, 0], [0, 0], [0, 0.11], [0.02, 0.12], [0.03, 0.16], [0.07, 0.19], [0.1, 0.24], [0.1, 0.26]] : [[0, 0], [0, 0.12], [0.1, 0.26]];
  g.sweep({ path: k.rectPath(2 * X - 0.1, 2 * Z - 0.1), closed: true, y: ySof, profile: edge });
  const A = X + 0.08, B = Z + 0.08, r = A - B; // equal slopes: the ridge is as long as the house is longer than wide
  g.mat(m.edge).sweep({ path: k.rectPath(2 * A - 0.06, 2 * B - 0.06), closed: true, y: TOP - 0.02, profile: [[0, 0], [0.03, 0], [0.03, 0.035], [0, 0.04]] });
  g.mat(m.roof).flood(0.35);
  const y = TOP + 0.015;
  for (const s of [-1, 1]) {
    g.quad([-s * A, y, s * B], [s * A, y, s * B], [s * r, RIDGE, 0], [-s * r, RIDGE, 0]);
    g.face([[s * A, y, s * B], [s * A, y, -s * B], [s * r, RIDGE, 0]]);
  }
  if (!g.far) {
    g.mat(m.edge).tube({ path: [[-r, RIDGE, 0], [r, RIDGE, 0]], r: 0.04, segments: 5 });
    dormer(g, m, 5.7, 0.5);
    for (const s of [-1, 1]) for (const q of [-1, 1]) g.tube({ path: [[s * (A - 0.12), y + (0.12 / B) * (RIDGE - y), q * (B - 0.12)], [s * r, RIDGE, 0]], r: 0.03, segments: 4 });
  }
  g.flood(1);
  return g;
}

export function collision(c) {
  // the house up to the screens, the wings beside the loggias
  c.box({ x: 0, z: 0, w: W, d: D - 2 * DEEP, y0: 0, y1: TOP });
  for (const [sz, F] of [[1, ENTRANCE], [-1, GARDEN]]) {
    const last = F.cols[F.cols.length - 1], half = last + 0.12, wing = W / 2 - F.half;
    for (const s of [-1, 1]) {
      c.box({ x: s * (W / 2 - wing / 2), z: sz * (D / 2 - DEEP / 2), w: wing, d: DEEP, y0: 0, y1: TOP });
      c.box({ x: s * (half - 0.36), z: sz * (D / 2 + 0.75), w: 0.76, d: 1.4, y0: 0, y1: FOOT });
      // the balusters of the outer bays
      c.box({ x: (s * (last + F.half)) / 2, z: sz * COL, w: F.half - last, d: 0.2, y0: 0, y1: FOOT + 1 });
    }
    c.box({ x: 0, z: sz * (D / 2 - DEEP / 2), w: 2 * F.half, d: DEEP + 0.2, y0: 0, y1: FOOT });
    for (let i = 0; i < 3; i++) c.box({ x: 0, z: sz * (D / 2 + 0.07 + 0.19 + i * 0.36), w: 2 * (half - 0.72), d: 0.38, y0: 0, y1: FOOT - (i * FOOT) / 3 });
    for (const x of F.cols) c.cylinder({ x, z: sz * COL, r: 0.22, n: 6, y0: 0, y1: ARCH });
  }
  for (const s of [-1, 1]) for (const q of [-1, 1]) c.box({ x: s * (W / 2 + 0.35), z: q * DOOR.pitch, w: 0.55, d: DOOR.w + 0.42, y0: 0, y1: 0.15 });
}
