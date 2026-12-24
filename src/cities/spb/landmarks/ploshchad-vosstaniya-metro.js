/**
 * Наземный павильон станции метро «Площадь Восстания» (V. V. Gankevich, B. N. Zhuravlev, I. I. Fomin, engineer
 * E. A. Erganov, 1955): the round hall on the north-west corner of Vosstaniya Square. Dossier: docs/style/landmarks.md
 * §4.3 (row `ploshchad-vosstaniya-metro`).
 *
 * Local frame: origin = the axis of the rotunda on the pavement, facing 104.2: +z = the front of five doors that looks
 * on the obelisk, +x = the wing towards the Oktyabrskaya hotel (north), −x = the wing towards Nevsky (south).
 *
 * The plan is the mapped footprint (OSM way 28962850). Heights and radii are read off a frontal photograph of 1996 with a
 * camera fitted to the plan (rms 4 cm); what that picture does not show is marked [E]. From the ground up:
 *   0.00–0.13   granite step under the columns
 *   0.13–6.47   thick fluted columns without bases in pairs, engaged in a wall 0.65 behind the frieze; five arched doors
 *               between them to the square and five to the west; plain stone wall between the porticoes and the wings
 *   6.47–8.00   frieze with the name in dark letters, cornice on flat mutules
 *   8.00–9.55   parapet (the wings 9.25), then a low metal roof in two steps
 *  10.80–13.05  round pedestal with twelve lunettes, a band of leaves, cornice
 *  13.05–18.66  gallery of 24 smooth columns round an ashlar cella: twelve blind niches, a frieze of star medallions
 *  18.66–20.30  entablature with dentils; 20.3–24.0 dome in three shallow metal tiers with stone risers
 *  24.00–34.50  eight scrolls, neck and faceted spire. Since the 2000s it ends in a ball and a spike; the star in a
 *               wreath and the later letter are gone, the letter М stands on the parapet over the middle door.
 */

export const meta = {
  id: 'ploshchad-vosstaniya-metro',
  name: 'Станция метро «Площадь Восстания»',
  replaces: [28962850],
  at: { e: 2493.9, n: -827.35 },
  facing: 104.2,
  ground: 'curb',
  radius: 29,
  height: 34.5,
  clear: [{ r: 20.5, props: ['metro'], barriers: false }], // the doors are here: no stairs, no letter on a pole
  flood: { color: '#FFDFA8', strength: 1.0 },
  studio: { detail: [0, 4.2, 18, 13, 14, 6] },
};

const D = Math.PI / 180;
/** Radii of the lower ring: frieze face, column axes, wall behind the columns. */
const RF = 19.15, RC = 18.8, BACK = 0.25;
const STEP = 0.13, SOFFIT = 6.47;
/** Azimuths of the doors of a portico (from its middle) and of its columns. */
export const DOORS = [-32.54, -16.27, 0, 16.27, 32.54];
export const PORTICO_COLUMNS = DOORS.flatMap((a) => [a - 5.88, a + 5.88]);
const PORTICO_END = 45;
/** Half the depth of the wings, and where the round wall meets them. */
const HZ = 8.84;
const JOIN = Math.acos(HZ / RF) / D;
const XJ = RF * Math.sin(JOIN * D);
/**
 * A wing seen from outside along its axis: `end` the frieze face of the outer front, distances from the rotunda's axis:
 * the corner column and its pair, the middle of the arch, the single column, the half pilaster, the end of the pier.
 */
const WINGS = {
  south: { s: -1, end: 26.1, corner: 25.75, pair: 24.27, arch: 22.48, single: 20.7, half: 19.62, pier: 19.17 },
  north: { s: 1, end: 24.9, corner: 24.55, pair: 23.07, arch: 21.14, single: 19.2, half: 0, pier: 18.6 },
};
/** Columns of the outer front of a wing, from its middle. */
const OUTER = [-8.49, -7.01, -3.32, -1.84, 1.84, 3.32, 7.01, 8.49];
/** The gallery. */
export const GALLERY = { n: 24, r: 10.2, d: 0.88, y0: 13.15, y1: 18.66 };
const CELLA = 8.15, PEDESTAL = 11.1;
/** One lit hall behind all the glass: the same low seed on every pane, so none goes dark before the others. */
const HALL_LIT = 12;

/** Materials. */
function mats(k) {
  const { mat, KIND } = k;
  const stone = mat(KIND.porous, '#D8CBA9', { flood: 0.54 });
  const plaster = mat(KIND.plaster, '#D9CA9F', { flood: 0.72 });
  return {
    stone,
    blocks: k.withPattern(stone, 'ashlar', 62),
    shaft: mat(KIND.porous, '#DCD0AF', { flood: 0.54 }),
    carved: mat(KIND.porous, '#CDBE9B', { flood: 0.54 }),
    plaster,
    cella: k.withPattern({ ...plaster, rgb: k.hex('#CDBD92'), aux: Math.round(1.25 * 127) }, 'ashlar', 41),
    relief: mat(KIND.plaster, '#C2B188', { flood: 1.25 }),
    reliefTop: mat(KIND.plaster, '#D2C299', { flood: 1.35 }),
    column: mat(KIND.plaster, '#E2D4AB', { flood: 0.55 }),
    granite: mat(KIND.stone, '#7C6C62', { flood: 0.1 }),
    roof: mat(KIND.roof, '#8B9189', { pattern: 'seams', param: 62, flood: 0 }),
    sheet: mat(KIND.roof, '#848A84', { flood: 0 }),
    spire: mat(KIND.roof, '#A7A494', { flood: 0.5 }),
    iron: mat(KIND.iron, '#26272A', { flood: 0 }),
    oak: mat(KIND.wood, '#AC7040', { flood: 0.25 }),
    oakDark: mat(KIND.wood, '#8E5932', { flood: 0.25 }),
    kick: mat(KIND.glazed, '#5E1F1C', { flood: 0.1 }),
    void: mat(KIND.flat, '#1A1613', { flood: 0 }),
    letters: mat(KIND.bronze, '#2A231C', { flood: 0.2 }),
    brass: mat(KIND.bronze, '#B79A55', { flood: 0.3 }),
    board: mat(KIND.lamp, '#F2F3F1', { flood: 0.35 }),
    blue: mat(KIND.flat, '#1D4FA3', { flood: 0.6 }),
  };
}

/** A point of the plan at azimuth `a` (degrees from +z towards +x) and radius `r`. */
const pol = (a, r) => [r * Math.sin(a * D), r * Math.cos(a * D)];

/** The frieze face as a closed ring, left to right seen from outside; `step` is the step of the arcs in degrees. */
function friezeRing(step) {
  const n = Math.max(2, Math.round((2 * JOIN) / step)), pts = [];
  const arc = (mid) => {
    for (let i = 0; i <= n; i++) pts.push(pol(mid - JOIN + (2 * JOIN * i) / n, RF));
  };
  arc(0);
  pts.push([WINGS.north.end, HZ], [WINGS.north.end, -HZ]);
  arc(180);
  pts.push([-WINGS.south.end, -HZ], [-WINGS.south.end, HZ]);
  return pts;
}

/* -------------------------------------------------------------------------------------------------- pieces */

/**
 * The shaft of a Greek column cut with real hollows: `n` flutes round the whole, drawn from azimuth `a0` to `a1`.
 * Every hollow has its own smooth normals, so the arrises between them stay sharp.
 */
function flutedShaft(g, { r0, r1, y0, y1, n = 16, a0 = -135, a1 = 135, rows = [0, 0.55, 1] }) {
  const w = 360 / n, m = Math.round((a1 - a0) / w), sub = 3;
  const hw = Math.sin((w / 2) * D);
  for (let i = 0; i < m; i++) {
    const v0 = g.nv;
    for (const t of rows) {
      const r = r0 + (r1 - r0) * (0.55 * t + 0.45 * t * t), y = y0 + (y1 - y0) * t, dep = 0.2 * hw * 2 * r;
      for (let j = 0; j <= sub; j++) {
        const u = -1 + (2 * j) / sub, a = (a0 + w * (i + (u + 1) / 2)) * D;
        const s = Math.sin(a), c = Math.cos(a), rr = r - dep * (1 - u * u), slope = (2 * dep * u) / (hw * r);
        const l = Math.hypot(1, slope);
        g.vert(rr * s, y, rr * c, (s - slope * c) / l, 0.01, (c + slope * s) / l, a * r, y);
      }
    }
    for (let k = 0; k + 1 < rows.length; k++) {
      for (let j = 0; j < sub; j++) {
        const a = v0 + k * (sub + 1) + j, d = a + sub + 1;
        g.quadi(a, a + 1, d + 1, d);
      }
    }
  }
}

/** One engaged column of the lower order, axis at the origin, the wall behind it at z = −BACK. */
function lowerColumn(g, m) {
  const R = 0.475, top = 0.415, yc = 5.94;
  if (g.far) {
    g.mat(m.shaft).box({ w: 0.9, d: 0.72, h: SOFFIT - STEP, y: STEP, z: 0.08, open: 'kbt' });
    return;
  }
  g.mat(m.shaft);
  if (g.near) flutedShaft(g, { r0: R, r1: top, y0: STEP, y1: yc });
  else g.withLod('mid', () => g.mat(k0.withPattern(m.shaft, 'flutes', 16)).lathe({ profile: [[R, STEP], [top, yc]], segments: 8, start: -135, sweep: 270 }));
  g.mat(m.stone);
  const n = g.seg(14, 6);
  // three fine rings and the swelling cushion under the slab
  const cush = g.near
    ? [[top, yc - 0.02], [top + 0.028, yc], [top + 0.028, yc + 0.03], [top + 0.045, yc + 0.045], [0.55, yc + 0.13], [0.645, yc + 0.22], [0.68, yc + 0.29], [0.665, yc + 0.33]]
    : [[top, yc], [0.66, yc + 0.33]];
  g.lathe({ profile: cush, segments: n, start: -110, sweep: 220, crease: 40 });
  g.box({ w: 1.44, d: 1.1, h: 0.2, y: SOFFIT - 0.2, z: 0.17, open: 'kt' });
}

/** The flat fluted pilaster that closes a portico: `w` wide, on the wall plane z = 0. */
function flatPilaster(g, m, w = 0.94, d = 0.5) {
  const yc = 5.94, n = Math.round(w / 0.185);
  g.mat(m.shaft);
  if (g.near) {
    const fw = w / n, dep = 0.035;
    for (let i = 0; i < n; i++) {
      const v0 = g.nv;
      for (const y of [STEP, yc]) {
        for (let j = 0; j <= 3; j++) {
          const u = -1 + (2 * j) / 3, slope = (2 * dep * u) / (fw / 2), l = Math.hypot(1, slope);
          g.vert(-w / 2 + fw * (i + (u + 1) / 2), y, d - dep * (1 - u * u), -slope / l, 0, 1 / l, fw * i, y);
        }
      }
      for (let j = 0; j < 3; j++) g.quadi(v0 + j, v0 + j + 1, v0 + j + 5, v0 + j + 4);
    }
  }
  g.box({ w, d, h: yc - STEP, y: STEP, z: d / 2, open: g.near ? 'fkbt' : 'kbt' });
  if (g.far) return;
  g.mat(m.stone).sweep({ path: [[-w / 2, 0], [-w / 2, d], [w / 2, d], [w / 2, 0]], profile: [[0, yc], [0.03, yc + 0.02], [0.05, yc + 0.06], [0.17, yc + 0.24], [0.17, yc + 0.33]], caps: false });
  g.box({ w: w + 0.44, d: d + 0.22, h: 0.2, y: SOFFIT - 0.2, z: (d + 0.22) / 2, open: 'kt' });
}

/** Laurel leaves in the corner between an arch and the frieze (one side; mirror for the other). */
function laurel(g, m, r, xMax) {
  const yc = 4.6;
  g.mat(m.carved);
  for (let i = 0; i < 13; i++) {
    const a = (17 + i * 5.6) * D, row = i % 3;
    const px = r * Math.cos(a), py = yc + r * Math.sin(a);
    const lean = a + (row - 1) * 0.42;
    const dx = Math.cos(lean), dy = Math.sin(lean);
    let len = 0.24 + 0.09 * ((i * 7) % 4);
    len = Math.min(len, dx > 0.05 ? (xMax - px) / dx : 9, dy > 0.05 ? (SOFFIT - 0.05 - py) / dy : 9);
    if (len < 0.09) continue;
    const w = Math.min(0.075, len * 0.3), nx = -dy, ny = dx, z = 0.012 + 0.012 * row;
    const P = (t, s, zz) => [px + dx * len * t + nx * w * s, py + dy * len * t + ny * w * s, zz];
    const A = P(0, 0, z), B = P(0.5, -1, z), C = P(1, 0, z + 0.03), E = P(0.5, 1, z), M = P(0.55, 0, z + 0.07);
    g.face([A, B, M]);
    g.face([B, C, M]);
    g.face([C, E, M]);
    g.face([E, A, M]);
  }
}

/** Half round fan of glass behind a bronze grille of scales; springing line at `y`. */
function lunette(g, m, r, y, z, k) {
  const n = g.seg(12, 6);
  const arc = [];
  for (let i = 0; i <= n; i++) arc.push([r * Math.cos((i / n) * Math.PI), y + r * Math.sin((i / n) * Math.PI), z]);
  g.mat({ ...k.M.glass, aux: HALL_LIT }).face(arc);
  if (!g.near) return;
  g.mat(m.iron);
  const px = 0.185, py = 0.135, t = 0.017;
  for (let j = 0; j * py < r - 0.05; j++) {
    const cy = j * py, off = j % 2 ? px / 2 : 0;
    for (let i = -6; i <= 6; i++) {
      const cx = i * px + off;
      if (Math.hypot(Math.abs(cx) + px * 0.3, cy + py * 0.7) > r) continue;
      let p = null;
      for (const [u, v] of [[-0.5, 0], [-0.3, 0.86], [0.3, 0.86], [0.5, 0]]) {
        const q = [cx + u * px, cy + v * py, u, v];
        if (p) {
          const mu = (p[2] + q[2]) / 2, mv = (p[3] + q[3]) / 2 + 0.15, l = Math.hypot(mu, mv) || 1;
          const ox = (mu / l) * t, oy = (mv / l) * t;
          g.quad([p[0] - ox, y + p[1] - oy, z + 0.03], [q[0] - ox, y + q[1] - oy, z + 0.03], [q[0] + ox, y + q[1] + oy, z + 0.03], [p[0] + ox, y + p[1] + oy, z + 0.03]);
        }
        p = q;
      }
    }
  }
}

/** A square panel with a porthole (`glass`) or a small grille, `s` across, its middle at x, y on the door face z. */
function porthole(g, m, k, x, y, z, s, glass) {
  const h = s / 2, i = h * 0.74;
  g.mat(m.oakDark);
  // the bevel of the panel
  const o = [[-h, -h], [h, -h], [h, h], [-h, h]], q = [[-i, -i], [i, -i], [i, i], [-i, i]];
  for (let a = 0; a < 4; a++) {
    const b = (a + 1) % 4;
    g.quad([x + o[a][0], y + o[a][1], z + 0.028], [x + o[b][0], y + o[b][1], z + 0.028], [x + q[b][0], y + q[b][1], z + 0.004], [x + q[a][0], y + q[a][1], z + 0.004]);
  }
  if (!glass) {
    g.mat(m.void).quad([x - i, y - i, z + 0.005], [x + i, y - i, z + 0.005], [x + i, y + i, z + 0.005], [x - i, y + i, z + 0.005]);
    g.mat(m.brass);
    for (let a = -1; a <= 1; a++) {
      g.quad([x + a * i * 0.5 - 0.009, y - i, z + 0.012], [x + a * i * 0.5 + 0.009, y - i, z + 0.012], [x + a * i * 0.5 + 0.009, y + i, z + 0.012], [x + a * i * 0.5 - 0.009, y + i, z + 0.012]);
      g.quad([x - i, y + a * i * 0.5 - 0.009, z + 0.013], [x + i, y + a * i * 0.5 - 0.009, z + 0.013], [x + i, y + a * i * 0.5 + 0.009, z + 0.013], [x - i, y + a * i * 0.5 + 0.009, z + 0.013]);
    }
    return;
  }
  const n = 12, r = i * 0.66, disc = [];
  g.push().at(x, y, z + 0.004).rotX(90);
  g.mat(m.brass).lathe({ profile: [[i * 0.92, 0], [i * 0.84, 0.03], [r, 0.02], [r, 0.004]], segments: n });
  g.pop();
  for (let a = 0; a < n; a++) disc.push([x + r * Math.cos((a / n) * 2 * Math.PI), y + r * Math.sin((a / n) * 2 * Math.PI), z + 0.008]);
  g.mat({ ...k.M.glass, aux: HALL_LIT }).face(disc);
}

/** The oak door of the entrances: `w` x 3.9 above the pavement, at z. `words` in brass on the top strip. */
function oakDoor(g, m, k, w, z, words) {
  const h = 3.9, top = h - 0.24;
  if (!g.near) {
    g.mat(m.oak).quad([-w / 2, STEP, z], [w / 2, STEP, z], [w / 2, h, z], [-w / 2, h, z]);
    if (g.mid) {
      g.mat(m.void);
      for (const s of [-1, 1]) for (const y of [3.28, 2.45, 1.66, 0.88]) g.quad([(s * w) / 4 - 0.2, y - 0.2, z + 0.02], [(s * w) / 4 + 0.2, y - 0.2, z + 0.02], [(s * w) / 4 + 0.2, y + 0.2, z + 0.02], [(s * w) / 4 - 0.2, y + 0.2, z + 0.02]);
    }
    return;
  }
  // frame, head strip and the fixed panel over the leaves stand proud of the leaves
  g.mat(m.oakDark);
  for (const s of [-1, 1]) g.box({ w: 0.07, h: h - STEP, d: 0.12, x: s * (w / 2 - 0.035), y: STEP, z: z + 0.06, open: 'kb' });
  g.box({ w: w - 0.14, h: 0.24, d: 0.1, y: top, z: z + 0.05, open: 'klr' });
  if (words) g.text({ text: words, h: 0.115, w: w * 0.8, x: 0, y: top + 0.07, z: z + 0.102, mat: m.brass, spacing: 0.5, bold: true });
  g.mat(m.oak).box({ w: w - 0.14, h: 0.74, d: 0.06, y: top - 0.74, z: z + 0.03, open: 'klrt' });
  const cell = Math.min(0.72, w / 2 - 0.2);
  for (const s of [-1, 1]) porthole(g, m, k, (s * (w - 0.1)) / 4, 3.28, z + 0.06, cell * 0.92, true);
  const lw = (w - 0.14) / 2 - 0.006, lh = top - 0.74 - STEP;
  for (const s of [-1, 1]) {
    const x = s * (lw / 2 + 0.006);
    g.mat(m.oak).box({ w: lw, h: lh, d: 0.05, x, y: STEP, z: z + 0.025, open: 'kbt' });
    for (const [y, glass] of [[2.45, true], [1.68, true], [0.86, false]]) porthole(g, m, k, x, y, z + 0.05, cell, glass);
    g.mat(m.kick).box({ w: lw - 0.04, h: 0.24, d: 0.015, x, y: STEP + 0.02, z: z + 0.057, open: 'kb' });
    // the pull
    g.mat(m.brass).box({ w: 0.035, h: 0.42, d: 0.04, x: s * 0.075, y: 1.07, z: z + 0.09, open: 'k' });
  }
  g.mat(m.void).quad([-0.006, STEP, z + 0.02], [0.006, STEP, z + 0.02], [0.006, top - 0.74, z + 0.02], [-0.006, top - 0.74, z + 0.02]);
}

/**
 * A bay between two columns: a flat wall `w` wide in the plane z = 0, facing +z, from the step to the soffit, with an
 * arch `aw` wide on pilaster strips and in it a door, a tall window or a blind panel.
 */
function archBay(g, m, k, { w, aw = 2.06, kind = 'door', words, sign, leaves = true }) {
  const r = aw / 2, yc = 4.6;
  if (!g.near) {
    g.mat(m.stone).ao(0.86).quad([-w / 2, STEP, 0], [w / 2, STEP, 0], [w / 2, SOFFIT, 0], [-w / 2, SOFFIT, 0]).ao(1);
    if (kind === 'blind') return;
    const dw = kind === 'door' ? aw : 1.48;
    if (kind === 'door') oakDoor(g, m, k, dw, 0.03);
    else g.mat({ ...k.M.glass, aux: g.litAux(0.6) }).quad([-dw / 2, STEP, 0.03], [dw / 2, STEP, 0.03], [dw / 2, 3.89, 0.03], [-dw / 2, 3.89, 0.03]);
    if (g.mid) lunette(g, m, r, yc, 0.03, k);
    else g.mat({ ...k.M.glass, aux: HALL_LIT }).quad([-r * 0.8, yc, 0.03], [r * 0.8, yc, 0.03], [r * 0.6, yc + r * 0.85, 0.03], [-r * 0.6, yc + r * 0.85, 0.03]);
    return;
  }
  const deep = kind === 'blind' ? 0.16 : 0.34;
  g.mat(m.stone).ao(0.88);
  g.wallOpenings({ w, h: SOFFIT - STEP, x0: -w / 2, y0: STEP, z: 0, holes: [{ x: 0, y: STEP, w: aw, h: yc + r - STEP, head: 'round' }], depth: deep, segments: 16 });
  g.ao(1);
  // strips, imposts, archivolt
  for (const s of [-1, 1]) {
    g.box({ w: 0.35, h: 4.42 - STEP, d: 0.07, x: s * (r + 0.175), y: STEP, z: 0.035, open: 'kbt' });
    g.push().at(s * (r + 0.175), 0, 0).sweep({ path: [[-0.175, 0], [-0.175, 0.07], [0.175, 0.07], [0.175, 0]], profile: [[0, 4.2], [0.015, 4.21], [0.015, 4.24], [0, 4.25], [0, 4.42], [0.03, 4.44], [0.055, 4.52], [0.07, 4.53], [0.07, 4.6]], caps: false }).pop();
    g.quad([s * (r + 0.175) - 0.245, 4.6, 0], [s * (r + 0.175) - 0.245, 4.6, 0.14], [s * (r + 0.175) + 0.245, 4.6, 0.14], [s * (r + 0.175) + 0.245, 4.6, 0]);
  }
  g.arch({ w: aw, rise: r, thick: 0.29, depth: 0.07, y: yc, z: 0.07, segments: 16, faces: 'fe' });
  g.arch({ w: aw + 0.58, rise: r + 0.29, thick: 0.045, depth: 0.095, y: yc, z: 0.095, segments: 16, faces: 'fes' });
  if (leaves) {
    laurel(g, m, r + 0.36, w / 2 - 0.42);
    g.push().mirrorX();
    laurel(g, m, r + 0.36, w / 2 - 0.42);
    g.pop();
  }
  g.mat(m.stone);
  if (kind === 'blind') {
    const pts = [[-r, STEP, -deep], [r, STEP, -deep]];
    for (let i = 0; i <= 14; i++) pts.push([r * Math.cos((i / 14) * Math.PI), yc + r * Math.sin((i / 14) * Math.PI), -deep]);
    g.mat(m.blocks).face(pts);
    return;
  }
  const dw = kind === 'door' ? aw : 1.48;
  // the stone lintel between the door and the fan of glass, and the stone jambs of the narrow openings
  g.box({ w: aw, h: yc - 3.9, d: deep - 0.1, y: 3.9, z: -(deep + 0.1) / 2, open: 'klr' });
  if (dw < aw) for (const s of [-1, 1]) g.box({ w: (aw - dw) / 2, h: 3.9 - STEP, d: deep - 0.1, x: (s * (aw + dw)) / 4, y: STEP, z: -(deep + 0.1) / 2, open: 'kbt' });
  lunette(g, m, r, yc, -deep + 0.04, k);
  if (kind === 'door') oakDoor(g, m, k, dw, -deep, words);
  else {
    g.mat({ ...k.M.glass, aux: g.litAux(0.6) }).quad([-dw / 2, STEP, -deep], [dw / 2, STEP, -deep], [dw / 2, 3.9, -deep], [-dw / 2, 3.9, -deep]);
    g.mat(m.oakDark);
    for (const s of [-1, 0, 1]) g.box({ w: s ? 0.09 : 0.07, h: 3.9 - STEP, d: 0.07, x: s * (dw / 2 - 0.045), y: STEP, z: -deep + 0.035, open: 'kb' });
    for (const y of [STEP, 1.05, 1.95, 2.87, 3.82]) g.box({ w: dw, h: y === STEP ? 0.35 : 0.07, d: 0.06, y, z: -deep + 0.03, open: 'klr' });
  }
  if (sign) {
    // the white box of today with the name of the station
    g.mat(m.board).box({ w: 1.42, h: 0.27, d: 0.09, y: 4.03, z: -0.055 });
    g.mat(m.blue).quad([-0.67, 4.07, -0.008], [-0.48, 4.07, -0.008], [-0.48, 4.26, -0.008], [-0.67, 4.26, -0.008]);
    g.text({ text: 'М', h: 0.11, w: 0.17, x: -0.575, y: 4.11, z: -0.018, mat: k.M.flat('#F4F5F4'), font: 'sans', bold: true });
    g.text({ text: 'ПЛОЩАДЬ ВОССТАНИЯ', h: 0.07, w: 1.0, x: 0.1, y: 4.18, z: -0.01, mat: k.M.flat('#1E1E20'), font: 'sans', bold: true });
    g.text({ text: sign, h: 0.055, w: 0.9, x: 0.1, y: 4.08, z: -0.01, mat: k.M.flat('#1E1E20'), font: 'sans' });
  }
}

/** Plain wall between two columns (or a column and a corner) with the impost moulding carried across. */
function plainPiece(g, m, x0, x1) {
  g.mat(m.stone).ao(0.84).quad([x0, STEP, 0], [x1, STEP, 0], [x1, SOFFIT, 0], [x0, SOFFIT, 0]).ao(1);
  if (g.near && x1 - x0 > 0.3) g.sweep({ path: [[x0, 0], [x1, 0]], profile: [[0, 4.42], [0.04, 4.44], [0.06, 4.52], [0.08, 4.53], [0.08, 4.6], [0, 4.61]], caps: false });
}

/* ------------------------------------------------------------------------------------------ lower storey */

/** The five doors between pairs of columns, once to the square and once to the west. */
function portico(g, m, k, col, west) {
  const words = ['ВХОДА НЕТ', 'ВХОД', 'ВХОД', 'ВХОД', 'ВХОДА НЕТ'];
  const half = RC * Math.sin(5.88 * D), dist = RC * Math.cos(5.88 * D) - BACK;
  DOORS.forEach((a, i) => {
    g.push().rotY(a).at(0, 0, dist);
    archBay(g, m, k, { w: 2 * half, kind: 'door', words: words[i], sign: i > 0 && i < 4 ? (west && i === 2 ? 'Выход' : 'Вход') : null });
    g.pop();
  });
  const gap = 16.27 - 2 * 5.88, hp = RC * Math.sin((gap / 2) * D);
  for (let i = 0; i < 4; i++) {
    g.push().rotY((DOORS[i] + DOORS[i + 1]) / 2).at(0, 0, RC * Math.cos((gap / 2) * D) - BACK);
    plainPiece(g, m, -hp, hp);
    g.pop();
  }
  for (const a of PORTICO_COLUMNS) {
    const [x, z] = pol(a, RC);
    g.put(col, x, 0, z, a);
  }
  // the ends: the flat pilaster and the return of the thick round wall
  const last = PORTICO_COLUMNS[PORTICO_COLUMNS.length - 1];
  for (const s of [-1, 1]) {
    const mid = (last + PORTICO_END) / 2, w = 2 * RC * Math.sin(((PORTICO_END - last) / 2) * D);
    g.push().rotY(s * mid).at(0, 0, RC - BACK);
    plainPiece(g, m, -w / 2, w / 2);
    g.pop();
    g.push().rotY(s * 42.45).at(0, 0, RC - BACK);
    flatPilaster(g, m);
    g.pop();
    const [ax, az] = pol(s * PORTICO_END, RC - BACK - 0.05), [bx, bz] = pol(s * PORTICO_END, RF);
    const p = [[ax, STEP, az], [bx, STEP, bz], [bx, SOFFIT, bz], [ax, SOFFIT, az]];
    g.mat(m.blocks).face(s > 0 ? p : [p[1], p[0], p[3], p[2]]);
    // the thick wall from the portico to the wing
    const n = g.seg(8, 3, 2), path = [];
    for (let i = 0; i <= n; i++) path.push(pol(s > 0 ? PORTICO_END + ((JOIN - PORTICO_END) * i) / n : -JOIN + ((JOIN - PORTICO_END) * i) / n, RF));
    g.sweep({ path, profile: [[0, 0], [0, SOFFIT]], caps: false });
  }
}

/** One front of a wing in a frame where the rotunda's axis is x = 0 and the wing runs to `s * end`. */
function wingSide(g, m, k, col, W, s, kind) {
  const X = (u) => s * u, z = HZ;
  // pier next to the round wall
  const [p0, p1] = [XJ - 0.2, W.pier];
  g.mat(m.blocks).quad([Math.min(X(p0), X(p1)), 0, z], [Math.max(X(p0), X(p1)), 0, z], [Math.max(X(p0), X(p1)), SOFFIT, z], [Math.min(X(p0), X(p1)), SOFFIT, z]);
  const e = [[X(p1), 0, z], [X(p1), 0, z - 0.7], [X(p1), SOFFIT, z - 0.7], [X(p1), SOFFIT, z]];
  g.face(s > 0 ? e : [e[1], e[0], e[3], e[2]]);
  g.push().at(0, 0, z - 0.35 - BACK);
  const wb = W.pair - W.single;
  const span = (a, b) => (s > 0 ? plainPiece(g, m, a, b) : plainPiece(g, m, -b, -a));
  span(W.pier, W.single);
  span(W.pair, W.end - 0.35 - BACK);
  g.push().at(X(W.arch), 0, 0);
  archBay(g, m, k, { w: wb, aw: 1.85, kind });
  g.pop();
  if (W.half) {
    g.push().at(X(W.half), 0, 0);
    flatPilaster(g, m, 0.5, 0.42);
    g.pop();
  }
  g.pop();
  for (const u of [W.pair, W.single]) g.put(col, X(u), 0, z - 0.35);
}

function wing(g, m, k, col, W) {
  // towards the square, and towards the west (that front is seen in a frame turned by 180, so the wing changes side)
  wingSide(g, m, k, col, W, W.s, W.s < 0 ? 'door' : 'blind');
  g.push().rotY(180);
  wingSide(g, m, k, col, W, -W.s, 'blind');
  g.pop();
  // the outer front: pairs of columns and three tall arched windows
  g.push().rotY(W.s * 90).at(0, 0, W.end - 0.35 - BACK);
  const e = HZ - 0.35 - BACK;
  plainPiece(g, m, -e, OUTER[1]);
  plainPiece(g, m, OUTER[2], OUTER[3]);
  plainPiece(g, m, OUTER[4], OUTER[5]);
  plainPiece(g, m, OUTER[6], e);
  for (const [a, b] of [[OUTER[1], OUTER[2]], [OUTER[3], OUTER[4]], [OUTER[5], OUTER[6]]]) {
    g.push().at((a + b) / 2, 0, 0);
    archBay(g, m, k, { w: b - a, aw: 1.85, kind: 'window' });
    g.pop();
  }
  g.pop();
  g.push().rotY(W.s * 90);
  // the corner columns are drawn whole: they show on two fronts
  for (const x of OUTER) g.put(col, x, 0, W.end - 0.35);
  g.pop();
  g.push().rotY(W.s * 90);
  for (const s of [-1, 1]) {
    if (!g.near) break;
    g.push().at(s * OUTER[7], 0, W.end - 0.35).rotY(s * 90);
    g.mat(m.shaft);
    flutedShaft(g, { r0: 0.475, r1: 0.415, y0: STEP, y1: 5.94, a0: 45, a1: 90 });
    flutedShaft(g, { r0: 0.475, r1: 0.415, y0: STEP, y1: 5.94, a0: -90, a1: -45 });
    g.pop();
  }
  g.pop();
}

/** Step, frieze, cornice, parapets and the low roof of the lower storey. */
function lowerCrown(g, m, k) {
  const ring = friezeRing(g.near ? 3 : g.mid ? 10 : 22);
  const nArc = g.seg(30, 9, 4);
  // granite step along the porticoes and the wings
  g.mat(m.granite);
  const stepProf = [[0.52, 0], [0.52, STEP - 0.015], [0.505, STEP], [-0.75, STEP]];
  for (const mid of [0, 180]) {
    const path = [];
    for (let i = 0; i <= nArc; i++) path.push(pol(mid - PORTICO_END + (2 * PORTICO_END * i) / nArc, RF));
    g.sweep({ path, profile: stepProf });
  }
  for (const W of [WINGS.north, WINGS.south]) {
    const x0 = W.s * (W.pier + 0.02), x1 = W.s * W.end;
    const path = [[x0, HZ], [x1, HZ], [x1, -HZ], [x0, -HZ]];
    g.sweep({ path: W.s > 0 ? path : path.reverse(), profile: stepProf });
  }
  // soffit, frieze, cornice
  g.mat(m.stone);
  const prof = g.near
    ? [[-0.75, SOFFIT], [0, SOFFIT], [0, 7.52], [0.04, 7.54], [0.1, 7.6], [0.1, 7.66], [0.16, 7.7], [0.86, 7.74], [0.86, 7.9], [0.93, 7.94], [0.99, 7.99], [0.99, 8.03]]
    : [[-0.75, SOFFIT], [0, SOFFIT], [0, 7.6], [0.16, 7.7], [0.86, 7.74], [0.99, 8.03]];
  g.sweep({ path: ring, closed: true, profile: g.far ? [[-0.7, SOFFIT], [0, SOFFIT], [0, 7.7], [0.95, 7.75], [0.95, 8.03]] : prof });
  g.mat(m.sheet).sweep({ path: ring, closed: true, profile: [[0.99, 8.03], [0, 8.12]] });
  if (g.near) {
    // flat mutules under the cornice
    g.mat(m.stone);
    const mut = g.part((p) => p.box({ w: 0.56, h: 0.075, d: 0.6, y: 7.655, z: 0.5, open: 'kt' }));
    const step = 1.0 / RF / D;
    for (const mid of [0, 180]) {
      const n = Math.floor((JOIN - 2) / step);
      for (let i = -n; i <= n; i++) {
        const [x, z] = pol(mid + i * step, RF);
        g.put(mut, x, 0, z, mid + i * step);
      }
    }
    for (const W of [WINGS.north, WINGS.south]) {
      const L = W.end - XJ, n = Math.round(L / 1.0);
      for (let i = 0; i < n; i++) {
        const x = W.s * (W.end - 0.2 - i * 1.0);
        if (Math.abs(x) < XJ + 0.9) break;
        g.put(mut, x, 0, HZ, 0);
        g.put(mut, x, 0, -HZ, 180);
      }
      for (let i = -8; i <= 8; i++) g.put(mut, W.s * W.end, 0, -W.s * i * 1.06, W.s * 90);
    }
  }
  // parapets: the round one stands 0.3 above the wings
  const cope = (y) => [[0, 8.1], [0, y - 0.2], [0.07, y - 0.17], [0.09, y - 0.04], [0.05, y], [-0.42, y], [-0.42, y - 0.5]];
  g.mat(m.stone);
  const flat = (y) => [[0, 8.1], [0, y], [-0.42, y]];
  g.lathe({ profile: (g.near ? cope : flat)(9.55).map(([o, y]) => [RF + o, y]), segments: g.seg(120, 40, 18) });
  for (const W of [WINGS.north, WINGS.south]) {
    const path = [[W.s * (XJ - 1.2), HZ], [W.s * W.end, HZ], [W.s * W.end, -HZ], [W.s * (XJ - 1.2), -HZ]];
    g.sweep({ path: W.s > 0 ? path : path.reverse(), profile: (g.near ? cope : flat)(9.25), caps: false });
    // low hipped roof of the wing
    g.mat(m.roof);
    const xe = W.s * (W.end - 0.4), xr = W.s * (W.end - 5), xi = W.s * 14, y0 = 8.82, y1 = 9.62, zb = HZ - 0.4;
    const A = [xe, y0, zb], B = [xe, y0, -zb], C = [xi, y0, -zb], E = [xi, y0, zb], R1 = [xr, y1, 0], R0 = [xi, y1, 0];
    const F = W.s > 0 ? [[E, A, R1, R0], [A, B, R1], [B, C, R0, R1]] : [[A, E, R0, R1], [B, A, R1], [C, B, R1, R0]];
    for (const f of F) g.face(f);
    g.mat(m.stone);
  }
  // the round roof in two steps up to the pedestal
  const n = g.seg(72, 30, 14);
  g.mat(m.roof).lathe({ profile: [[RF - 0.41, 9.05], [13.6, 9.95]], segments: n });
  g.mat(m.stone).lathe({ profile: [[13.55, 9.9], [13.55, 10.32], [13.63, 10.34], [13.63, 10.42]], segments: n });
  g.mat(m.roof).lathe({ profile: [[13.63, 10.42], [PEDESTAL - 0.02, 10.95]], segments: n });
}

/** The name on the frieze, letter by letter round the curve. */
function lettering(g, m, k) {
  if (g.far) return;
  const row = (word, a0, a1, h, y) => {
    for (let i = 0; i < word.length; i++) {
      const a = a0 + ((a1 - a0) * i) / (word.length - 1);
      g.push().rotY(a).at(0, 0, RF + 0.015);
      if (g.near) g.text({ text: word[i], h, w: h * 1.5, x: 0, y, z: 0.03, mat: m.letters, font: 'serif', spacing: 0 });
      else if (h > 0.3) g.mat(m.letters).quad([-h * 0.28, y, 0.02], [h * 0.28, y, 0.02], [h * 0.28, y + h * 0.85, 0.02], [-h * 0.28, y + h * 0.85, 0.02]);
      g.pop();
    }
  };
  if (g.near) row('МЕТРОПОЛИТЕН', -39.4, -26.1, 0.27, 7.0);
  row('ПЛОЩАДЬ', -24.3, -6.2, 0.53, 6.83);
  row('ВОССТАНИЯ', 0.9, 25.2, 0.53, 6.83);
}

/** The white board with the blue letter of the metro on the parapet over the middle door. */
function letterM(g, m) {
  if (g.far) return;
  g.push().at(0, 9.02, RF + 0.12);
  g.mat(m.board).box({ w: 1.06, h: 0.92, d: 0.14 });
  g.mat(m.iron).box({ w: 1.12, h: 0.98, d: 0.1, y: -0.03, z: -0.03 });
  if (g.near) {
    // the metro letter of the city: two bowed legs that turn over at the shoulders and meet low in the middle
    g.mat(m.blue);
    const half = [[0.24, 0.1], [0.315, 0.22], [0.355, 0.36], [0.355, 0.52], [0.315, 0.66], [0.245, 0.745], [0.17, 0.72], [0.115, 0.6], [0.055, 0.42], [0, 0.27]];
    const line = [...half.map(([x, y]) => [-x, y]), ...half.slice(0, -1).reverse()], t = 0.042;
    const off = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(-(b[1] - a[1]) / l) * t, ((b[0] - a[0]) / l) * t];
    });
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q, u, v] = [line[i], line[i + 1], off[i], off[i + 1]];
      g.quad([p[0] - u[0], p[1] - u[1], 0.075], [q[0] - v[0], q[1] - v[1], 0.075], [q[0] + v[0], q[1] + v[1], 0.075], [p[0] + u[0], p[1] + u[1], 0.075]);
    }
  }
  g.pop();
}

/* ------------------------------------------------------------------------------------------ upper storey */

/**
 * A round wall with openings: vertical strips between the breakpoints of the openings, so a blind arch or a niche
 * follows the curve. `holes`: `{a, w, y, h, round, depth, mat}` (`a` azimuth, `y` foot); all alike and evenly spaced.
 */
function curvedWall(g, { r, y0, y1, holes, step, back }) {
  const cuts = [];
  for (const h of holes) {
    const hw = h.w / 2 / r / D, n = h.round ? g.seg(10, 5) : 2;
    for (let i = 0; i <= n; i++) {
      const u = h.round ? -Math.cos((i / n) * Math.PI) : -1 + (2 * i) / n;
      cuts.push({ a: h.a + u * hw, h, top: h.round ? h.y + h.h * Math.sqrt(Math.max(0, 1 - u * u)) : h.y + h.h, last: i === n });
    }
  }
  const V = (a, y, rr) => {
    const [x, z] = pol(a, rr);
    return g.vert(x, y, z, Math.sin(a * D), 0, Math.cos(a * D), a * D * r, y);
  };
  const Q = (a, b, ya0, yb0, ya1, yb1, rr = r) => {
    const v = V(a, ya0, rr);
    V(b, yb0, rr);
    V(b, yb1, rr);
    V(a, ya1, rr);
    g.quadi(v, v + 1, v + 2, v + 3);
  };
  for (let i = 0; i < cuts.length; i++) {
    const c = cuts[i], d = cuts[(i + 1) % cuts.length], h = c.h;
    if (c.last) {
      const b = d.a + (i + 1 === cuts.length ? 360 : 0), n = Math.max(1, Math.round((b - c.a) / step));
      for (let j = 0; j < n; j++) Q(c.a + ((b - c.a) * j) / n, c.a + ((b - c.a) * (j + 1)) / n, y0, y0, y1, y1);
      continue;
    }
    if (h.y > y0 + 0.01) Q(c.a, d.a, y0, y0, h.y, h.y);
    Q(c.a, d.a, c.top, d.top, y1, y1);
    const keep = g.cur.slice(), ri = r - h.depth;
    if (back) g.mat(back);
    g.ao(0.68);
    Q(c.a, d.a, h.y, h.y, c.top, d.top, ri);
    g.cur = keep.slice();
    g.ao(0.75);
    const P = (a, y, rr) => {
      const [x, z] = pol(a, rr);
      return [x, y, z];
    };
    g.quad(P(d.a, d.top, r), P(c.a, c.top, r), P(c.a, c.top, ri), P(d.a, d.top, ri));
    g.quad(P(c.a, h.y, r), P(d.a, h.y, r), P(d.a, h.y, ri), P(c.a, h.y, ri));
    if (!h.round) {
      if (cuts[(i + cuts.length - 1) % cuts.length].last) g.quad(P(c.a, h.y, r), P(c.a, h.y, ri), P(c.a, c.top, ri), P(c.a, c.top, r));
      if (d.last) g.quad(P(d.a, h.y, ri), P(d.a, h.y, r), P(d.a, d.top, r), P(d.a, d.top, ri));
    }
    g.cur = keep;
  }
}

const every = (n, o) => Array.from({ length: n }, (_, i) => ({ a: (360 / n) * i, ...o }));

/** One bay of the relief frieze: a star in a double wreath, on both sides gathered banners. Local z = out of the wall. */
function reliefBay(g, m) {
  const cy = 0.66, R = 0.56;
  g.mat(m.relief);
  g.push().at(0, cy, 0).rotX(90);
  const n = g.seg(16, 8);
  g.lathe({ profile: [[R, 0], [R, 0.05], [R - 0.06, 0.09], [R - 0.13, 0.06], [R - 0.17, 0.035], [R - 0.22, 0.06], [R - 0.27, 0.02], [0, 0.02]], segments: n, crease: 50 });
  g.pop();
  // the star
  g.mat(m.reliefTop);
  const P = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.095 : 0.235, a = (90 + i * 36) * D;
    P.push([r * Math.cos(a), cy + r * Math.sin(a), 0.03]);
  }
  for (let i = 0; i < 10; i++) g.face([P[i], P[(i + 1) % 10], [0, cy, 0.085]]);
  for (const s of [-1, 1]) {
    g.push();
    if (s < 0) g.mirrorX();
    // a banner that hangs in folds from the staff, wider at the foot
    const cols = 7, rows = 3, at = (i, j) => {
      const u = i / cols, v = j / rows, fold = Math.cos(u * Math.PI * 5 + v * 0.6);
      const x0 = 0.58 - 0.1 * v * (1 - v) * 4, x1 = 0.98 - 0.34 * v * v;
      return [x0 + (x1 - x0) * u + 0.05 * Math.sin(v * 3), 0.17 + 0.86 * v, 0.055 + 0.032 * fold * (1 - 0.35 * v)];
    };
    g.mat(m.relief);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) g.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    g.mat(m.reliefTop);
    // staff, tassels and the bundle at the foot
    g.box({ w: 0.42, h: 0.05, d: 0.06, x: 0.66, y: 1.1, z: 0.04, open: 'k' });
    g.box({ w: 0.3, h: 0.05, d: 0.05, x: 0.62, y: 1.19, z: 0.035, open: 'k' });
    for (let i = 0; i < 4; i++) g.box({ w: 0.12, h: 0.1, d: 0.06, x: 0.52 + i * 0.145, y: 0.03 + 0.02 * (i % 2), z: 0.04, open: 'kb' });
    g.pop();
  }
}

function upper(g, m, k) {
  const N = g.seg(96, 36, 16);
  /* pedestal */
  g.mat(m.plaster);
  if (g.far) g.lathe({ profile: [[PEDESTAL, 10.7], [PEDESTAL, 12.6], [11.35, 12.9], [11.35, 13.1]], segments: N });
  else {
    curvedWall(g, { r: PEDESTAL, y0: 10.7, y1: 12.5, step: g.near ? 4 : 10, holes: every(12, { w: 2.05, y: 10.92, h: 0.52, round: true, depth: 0.42 }) });
    if (g.near) {
      g.lathe({ profile: [[PEDESTAL, 12.48], [PEDESTAL + 0.05, 12.5], [PEDESTAL + 0.05, 12.54], [PEDESTAL, 12.56], [PEDESTAL, 12.86], [PEDESTAL + 0.12, 12.9], [PEDESTAL + 0.2, 12.96], [PEDESTAL + 0.25, 12.98], [PEDESTAL + 0.25, 13.08]], segments: N });
      // the band of leaves: one tongue every 1.67 degrees
      const leaf = g.part((p) => {
        p.mat(m.plaster);
        const w = 0.125;
        p.face([[-w, 0, 0.02], [0, 0, 0.075], [0, 0.17, 0.085], [-w, 0.17, 0.03]]);
        p.face([[0, 0, 0.075], [w, 0, 0.02], [w, 0.17, 0.03], [0, 0.17, 0.085]]);
        p.face([[-w, 0.17, 0.03], [0, 0.17, 0.085], [0, 0.3, 0.13], [-w * 0.8, 0.3, 0.11]]);
        p.face([[0, 0.17, 0.085], [w, 0.17, 0.03], [w * 0.8, 0.3, 0.11], [0, 0.3, 0.13]]);
      });
      for (let i = 0; i < 216; i++) {
        const a = (360 / 216) * (i + 0.5), [x, z] = pol(a, PEDESTAL);
        g.put(leaf, x, 12.56, z, a);
      }
    } else g.lathe({ profile: [[PEDESTAL, 12.48], [PEDESTAL + 0.05, 12.86], [PEDESTAL + 0.25, 12.98], [PEDESTAL + 0.25, 13.08]], segments: N });
  }
  /* gallery floor and its metal edge */
  g.mat(m.sheet).lathe({ profile: [[PEDESTAL + 0.25, 13.08], [10.75, 13.14], [CELLA, 13.15]], segments: N });
  /* cella */
  g.mat(m.cella).ao(0.86);
  if (g.far) g.lathe({ profile: [[CELLA, 13.1], [CELLA, 18.7]], segments: N });
  else {
    curvedWall(g, { r: CELLA, y0: 13.1, y1: 16.5, step: g.near ? 5 : 12, back: k.withPattern(m.cella, 0, 0), holes: every(12, { w: 1.09, y: 13.15, h: 2.58, depth: 0.16 }) });
    if (g.near) {
      const frame = g.part((p) => {
        p.mat(m.plaster);
        p.sweepV({ path: [[-0.545, 13.15], [-0.545, 15.73], [0.545, 15.73], [0.545, 13.15]], profile: [[0, 0], [0.03, 0.01], [0.05, 0.1], [0.05, 0.165], [0, 0.17]], caps: false });
      });
      for (let i = 0; i < 12; i++) {
        const [x, z] = pol(i * 30, CELLA - 0.012);
        g.put(frame, x, 0, z, i * 30);
      }
    }
    g.mat({ ...m.plaster, aux: Math.round(1.25 * 127) }).ao(0.86);
    g.lathe({ profile: g.near ? [[CELLA, 16.48], [CELLA + 0.04, 16.5], [CELLA + 0.08, 16.55], [CELLA + 0.08, 16.6], [CELLA, 16.62], [CELLA, 16.82], [CELLA + 0.05, 16.84], [CELLA + 0.05, 16.88], [CELLA, 16.88]] : [[CELLA, 16.48], [CELLA + 0.06, 16.6], [CELLA, 16.88]], segments: N });
    g.mat({ ...m.relief, rgb: k.hex('#B29E6E') }).ao(0.8).lathe({ profile: [[CELLA, 16.88], [CELLA, 18.16]], segments: N });
    g.mat({ ...m.plaster, aux: Math.round(1.1 * 127) }).ao(0.7).lathe({ profile: [[CELLA + 0.05, 18.16], [CELLA + 0.05, 18.24], [CELLA, 18.26], [CELLA, 18.8]], segments: N });
    if (g.near) {
      g.ao(0.92);
      const bay = g.part((p) => p.ao(0.92) && reliefBay(p, m));
      for (let i = 0; i < 24; i++) {
        const [x, z] = pol(i * 15, CELLA - 0.005);
        g.put(bay, x, 16.88, z, i * 15);
      }
    } else {
      // mid: the row of round shields
      for (let i = 0; i < 24; i++) {
        const [x, z] = pol(i * 15, CELLA + 0.04);
        g.push().at(x, 17.52, z).rotY(i * 15).mat(m.reliefTop).ao(0.95);
        g.face(Array.from({ length: 6 }, (_, j) => [0.5 * Math.cos(j * 60 * D), 0.5 * Math.sin(j * 60 * D), 0]));
        g.pop();
      }
    }
  }
  /* the 24 columns */
  const G = GALLERY;
  const col = g.part((p) => {
    p.mat(m.column);
    const R = G.d / 2, rt = 0.385, y = 0;
    if (p.far) p.box({ w: 0.8, d: 0.8, h: G.y1 - G.y0, y, open: 'btk' });
    else if (p.mid) {
      p.lathe({ profile: [[R + 0.12, 0], [R + 0.1, 0.2], [R, 0.22], [rt, 5.2], [rt + 0.2, 5.4]], segments: 8, crease: 50 });
      p.box({ w: 1.22, d: 1.22, h: 0.12, y: 5.39, open: 't' });
    } else {
      const s = Math.max(10, Math.round(16 * p.quality));
      p.lathe({ profile: [[R + 0.13, 0], [R + 0.15, 0.06], [R + 0.13, 0.13], [R + 0.04, 0.15], [R + 0.03, 0.2], [R, 0.23], [R - 0.004, 1.9], [R - 0.028, 3.5], [rt, 4.95], [rt + 0.035, 4.97], [rt + 0.035, 5.01], [rt, 5.03], [rt, 5.27], [rt + 0.03, 5.29], [rt + 0.14, 5.36], [rt + 0.17, 5.41]], segments: s, crease: 42 });
      p.box({ w: 1.18, d: 1.18, h: 0.1, y: 5.41, open: 't' });
    }
  });
  for (let i = 0; i < G.n; i++) {
    const a = (360 / G.n) * (i + 0.5), [x, z] = pol(a, G.r);
    g.put(col, x, G.y0, z, a);
  }
  /* ceiling and entablature */
  g.mat(m.plaster).ao(0.6);
  g.lathe({ profile: [[CELLA, 18.8], [CELLA, 18.93]], segments: N });
  soffit(g, CELLA, 9.78, 18.92, N);
  g.ao(0.8);
  // the back of the architrave looks inwards
  inward(g, 9.78, 18.66, 18.93, N);
  soffit(g, 9.78, 10.62, 18.66, N);
  g.ao(1).lathe({
    profile: g.near
      ? [[10.62, 18.66], [10.62, 18.84], [10.66, 18.85], [10.66, 18.9], [10.62, 18.91], [10.62, 19.42], [10.68, 19.46], [10.68, 19.71], [10.92, 19.74], [11.02, 19.8], [11.3, 19.84], [11.3, 20.05], [11.4, 20.1], [11.5, 20.22], [11.54, 20.24], [11.54, 20.32]]
      : [[10.62, 18.66], [10.64, 19.46], [10.8, 19.72], [11.3, 19.84], [11.54, 20.32]],
    segments: N,
  });
  if (g.near) {
    const dent = g.part((p) => p.mat(m.plaster).box({ w: 0.17, h: 0.19, d: 0.16, y: 0, z: 0.08, open: 'kt' }));
    for (let i = 0; i < 216; i++) {
      const a = (360 / 216) * i, [x, z] = pol(a, 10.68);
      g.put(dent, x, 19.52, z, a);
    }
  }
  /* the dome: three shallow tiers of sheet metal with stone risers between them */
  g.mat(m.roof).lathe({ profile: [[11.56, 20.3], [11.54, 20.34], [8.7, 21.2]], segments: N });
  g.mat(m.plaster).flood(0.45);
  g.lathe({ profile: g.far ? [[8.6, 21.15], [8.8, 22.05]] : [[8.6, 21.15], [8.6, 21.62], [8.65, 21.66], [8.68, 21.8], [8.82, 21.9], [8.86, 21.92], [8.86, 22.04]], segments: N });
  g.mat(m.roof).lathe({ profile: [[8.88, 22.03], [8.84, 22.07], [4.45, 22.95]], segments: N });
  g.mat(m.plaster).flood(0.45);
  if (!g.far) g.lathe({ profile: [[4.42, 22.9], [4.42, 23.22], [4.5, 23.28], [4.56, 23.34], [4.56, 23.42]], segments: g.seg(56, 20) });
  g.mat(m.roof).lathe({ profile: [[4.58, 23.41], [4.55, 23.45], [1.95, 24.02]], segments: g.seg(56, 20, 12) });
}

/** A flat ring that looks down (ceilings). */
function soffit(g, r0, r1, y, n) {
  const v0 = g.nv;
  for (let i = 0; i <= n; i++) {
    const a = (360 * i) / n;
    for (const r of [r0, r1]) {
      const [x, z] = pol(a, r);
      g.vert(x, y, z, 0, -1, 0, x, z);
    }
  }
  for (let i = 0; i < n; i++) g.quadi(v0 + 2 * i, v0 + 2 * i + 2, v0 + 2 * i + 3, v0 + 2 * i + 1);
}

/** A round wall that looks towards the axis. */
function inward(g, r, y0, y1, n) {
  const v0 = g.nv;
  for (let i = 0; i <= n; i++) {
    const a = (360 * i) / n, [x, z] = pol(a, r);
    for (const y of [y0, y1]) g.vert(x, y, z, -Math.sin(a * D), 0, -Math.cos(a * D), a * D * r, y);
  }
  for (let i = 0; i < n; i++) g.quadi(v0 + 2 * i + 2, v0 + 2 * i, v0 + 2 * i + 1, v0 + 2 * i + 3);
}

/** Scrolls, neck, faceted spire, ball and spike. */
function spire(g, m) {
  const y = 24.0;
  g.mat(m.plaster).flood(0.7);
  if (g.far) {
    g.lathe({ profile: [[2.0, y], [0.7, 24.9], [0.6, 26.4]], sides: 8 });
    g.mat(m.spire).lathe({ profile: [[0.4, 26.4], [0.06, 34.5]], sides: 5 });
    return;
  }
  g.lathe({ profile: [[2.05, y - 0.05], [2.05, y + 0.1], [1.55, y + 0.16], [1.2, y + 0.3], [0.82, y + 0.62], [0.72, y + 0.9]], segments: g.seg(24, 10), crease: 50 });
  if (g.near) {
    // eight consoles rolled at the foot and at the top, seen from the side
    const c = g.part((p) => {
      p.mat(m.plaster).flood(0.7);
      const out = [];
      const curl = (cx, cy, r, a0, a1, n) => {
        for (let i = 0; i <= n; i++) {
          const a = (a0 + ((a1 - a0) * i) / n) * D;
          out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
      };
      out.push([0.5, 0.06], [1.62, 0.06]);
      curl(1.78, 0.25, 0.23, -70, 130, 7);
      out.push([1.42, 0.42], [1.2, 0.52], [1.1, 0.64]);
      curl(0.98, 0.79, 0.15, -10, 150, 5);
      out.push([0.5, 0.9]);
      p.push().rotY(-90).extrude({ pts: out, z0: -0.19, z1: 0.19 }).pop();
      p.push().rotY(-90);
      for (const s of [-1, 1]) for (const [cx, cy, r] of [[1.78, 0.25, 0.12], [0.98, 0.79, 0.07]]) p.push().at(cx, cy, s * 0.19).rotX(s * 90).lathe({ profile: [[r, 0], [r * 0.8, 0.045], [0, 0.05]], segments: 8 }).pop();
      p.pop();
    });
    for (let i = 0; i < 8; i++) g.put(c, 0, y, 0, i * 45 + 22.5);
  } else g.lathe({ profile: [[1.95, y + 0.06], [1.95, y + 0.4], [1.2, y + 0.55], [1.1, y + 0.9]], sides: 8 });
  g.lathe({ profile: [[0.72, 24.86], [0.69, 24.9], [0.69, 25.3]], sides: 8 });
  g.lathe({ profile: [[0.7, 25.28], [0.95, 25.36], [0.95, 25.54], [0.86, 25.58], [0.62, 25.66], [0.46, 25.84], [0.41, 26.06], [0.44, 26.12], [0.58, 26.18], [0.61, 26.27], [0.56, 26.36], [0.42, 26.42], [0.38, 26.56]], segments: g.seg(18, 8) });
  g.mat(m.spire).lathe({ profile: [[0.37, 26.5], [0.3, 28.4], [0.115, 32.62]], sides: 8 });
  g.lathe({ profile: [[0.115, 32.6], [0.17, 32.66], [0.23, 32.86], [0.19, 33.03], [0.07, 33.12], [0.05, 33.3], [0.012, 34.5]], segments: g.seg(12, 6) });
}

/** Railings of the gallery and of the roof, search lights, drainpipes. */
function ironwork(g, m) {
  if (g.far) return;
  g.mat(m.iron);
  if (g.mid) {
    // a grey veil in place of the bars
    g.mat({ ...m.iron, rgb: [96, 90, 74] });
    for (const y of [14.08, 13.3]) g.lathe({ profile: [[10.32, y], [10.32, y + 0.05]], segments: 48 });
    g.lathe({ profile: [[10.15, 21.36], [10.15, 21.42]], segments: 36 });
    return;
  }
  const bay = g.part((p) => {
    p.mat(m.iron);
    const half = 0.92;
    for (const y of [13.27, 13.98, 14.09]) p.box({ w: 2 * half, h: 0.03, d: 0.03, y, z: 0 });
    for (let i = 0; i < 13; i++) p.box({ w: 0.018, h: 0.7, d: 0.018, x: -half + ((i + 0.5) * 2 * half) / 13, y: 13.28, z: 0, open: 'tb' });
  });
  for (let i = 0; i < 24; i++) {
    const [x, z] = pol(i * 15, 10.16);
    g.put(bay, x, 0, z, i * 15);
  }
  const post = g.part((p) => p.mat(m.iron).box({ w: 0.035, h: 0.9, d: 0.035, open: 'b' }));
  for (let i = 0; i < 48; i++) {
    const [x, z] = pol(i * 7.5, 10.15);
    g.put(post, x, 20.55, z, i * 7.5);
  }
  for (const y of [20.86, 21.14, 21.42]) g.lathe({ profile: [[10.135, y], [10.165, y], [10.165, y + 0.03], [10.135, y + 0.03]], segments: 48 });
  // search lights: on the ledge of the gallery and on the railing of the roof
  const lamp = g.part((p) => {
    p.mat(m.iron).box({ w: 0.3, h: 0.24, d: 0.16, y: 0.12 });
    p.box({ w: 0.05, h: 0.14, d: 0.05, open: 'tb' });
  });
  for (let i = 0; i < 12; i++) {
    const a = i * 30 + 15, [x, z] = pol(a, 11.0);
    g.put(lamp, x, 13.12, z, a + 180);
  }
  for (const a of [-52, 52, 128, 232]) {
    const [x, z] = pol(a, 10.3);
    g.put(lamp, x, 21.35, z, a, 1.7);
  }
  // drainpipes where the round wall meets the wings
  g.mat(m.stone).flood(0.4);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * (XJ + 0.16), z = t * (HZ + 0.1);
      g.lathe({ x, z, profile: [[0.07, 0.35], [0.07, 6.9]], segments: 8 });
      g.lathe({ x, z, profile: [[0.07, 6.9], [0.17, 7.2], [0.17, 7.45]], segments: 8 });
      g.push().at(x, 0.35, z).rotX(t * 50).lathe({ profile: [[0.075, -0.26], [0.07, 0.03]], segments: 8 }).pop();
    }
  }
}

/** The kit, for the pieces that are drawn inside parts. */
let k0 = null;

export function build(k, env) {
  const g = k.geo(env);
  k0 = k;
  const m = mats(k);
  const col = g.part((p) => lowerColumn(p, m));
  portico(g, m, k, col, false);
  g.push().rotY(180);
  portico(g, m, k, col, true);
  g.pop();
  wing(g, m, k, col, WINGS.south);
  wing(g, m, k, col, WINGS.north);
  lowerCrown(g, m, k);
  lettering(g, m, k);
  letterM(g, m);
  upper(g, m, k);
  spire(g, m);
  ironwork(g, m);
  return g;
}

export function collision(c) {
  // the wall behind the columns: the recessed porticoes, the thick wall and the wings
  const ring = [];
  for (const mid of [0, 180]) {
    const W = mid ? WINGS.south : WINGS.north, s = mid ? -1 : 1, V = mid ? WINGS.north : WINGS.south;
    ring.push([s * -(V.pier), s * HZ]);
    for (const a of [-JOIN, -52, -PORTICO_END]) ring.push(pol(mid + a, RF));
    for (const a of [-PORTICO_END, -24.4, -8.1, 8.1, 24.4, PORTICO_END]) ring.push(pol(mid + a, RC - BACK));
    for (const a of [PORTICO_END, 52, JOIN]) ring.push(pol(mid + a, RF));
    ring.push([s * W.pier, s * HZ]);
    const e = W.end - 0.6, z = HZ - 0.6;
    ring.push([s * W.pier, s * z], [s * e, s * z], [s * e, s * -z], [s * W.pier, s * -z]);
  }
  c.ring(ring, 0, 9.3);
  // the columns in pairs
  for (const mid of [0, 180]) {
    for (const a of [-40.8, -24.4, -8.14, 8.14, 24.4, 40.8]) {
      const [x, z] = pol(mid + a, RC);
      c.box({ x, z, w: 2.3, d: 0.9, deg: mid + a, y0: 0, y1: SOFFIT, top: false });
    }
  }
  for (const W of [WINGS.north, WINGS.south]) {
    const x = W.s * (W.end - 0.35);
    for (const z of [-7.75, -2.58, 2.58, 7.75]) c.box({ x, z, w: 0.9, d: 2.4, y0: 0, y1: SOFFIT, top: false });
    for (const z of [-1, 1]) {
      c.box({ x: W.s * W.pair, z: z * (HZ - 0.35), w: 0.95, d: 0.9, y0: 0, y1: SOFFIT, top: false });
      c.box({ x: W.s * W.single, z: z * (HZ - 0.35), w: 0.95, d: 0.9, y0: 0, y1: SOFFIT, top: false });
    }
  }
  // roofs to land on: the parapet terrace, the gallery, the dome
  c.floor(friezeRing(15), 9.3);
  c.cylinder({ r: PEDESTAL, n: 24, y0: 9.3, y1: 13.15 });
  c.cylinder({ r: CELLA, n: 20, y0: 13.15, y1: 18.9, top: false });
  c.cylinder({ r: 11.4, n: 24, y0: 18.7, y1: 20.8 });
  c.cylinder({ r: 8.7, n: 20, y0: 20.8, y1: 22.4 });
  c.cylinder({ r: 1.6, n: 8, y0: 22.4, y1: 25 });
}
