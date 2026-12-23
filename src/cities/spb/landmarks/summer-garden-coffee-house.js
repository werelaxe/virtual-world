/**
 * Кофейный домик в Летнем саду (Carlo Rossi, 1826, on the walls of Peter's grotto; reliefs by Vasily
 * Demut-Malinovsky). Dossier: docs/style/landmarks.md §3.16, "Inside": one storey, yellow with white reliefs.
 *
 * Local frame: origin = the middle of the mapped outline of way 159079287, +z = azimuth 252.3° (the long
 * front to the garden), −z = the Fontanka front, x along the house. The outline [M]: 21.33 m long, 12.2 m deep
 * at the ends, the middle 10 m stepping out 1.05 m on both long fronts.
 *
 * Read off the photograph of the garden front from its right corner [S: Commons, File:5676. Summer Garden. Coffee
 * House.jpg; heights measured in it against the cafe chairs and the outline]: plain walls of a pale creamy yellow that
 * come down to a low step of stone, no pilasters at the corners; eaves on a flat white soffit with blocks, far out, their
 * edge dark; the soffit at 5.2 m. In the middle three glazed doors under white archivolts on white square piers, brown,
 * boarded at the foot. In each end bay a brown window in a white aedicule: two pilasters, a block with rosettes, a small
 * pediment, balusters under the sill. Under the eaves white friezes of scrolls and rosettes, trophies at the corners.
 * Above the eaves a parapet with relief strips between low corner blocks and the high attic of the middle, on it a
 * long relief of griffins, behind it a flat ribbed dome. Brown downpipes in pairs, a dark memorial plate at the right
 * corner, white cafe chairs on the gravel, clipped trees in white tubs. The short ends: three blind arches with
 * reliefs in the lunettes, a white impost band [S: the edge of the same picture]; what fills them below is not to be
 * seen there and is an estimate [E], as is the Fontanka front, drawn like the garden front.
 */

const L = 10.665, DE = 6.1, RW = 5.0, RD = 7.15;
const STEP = 0.16, WALL = 5.2, EAVE = 0.95, SKIRT = 5.86;
const PAR = 6.55, BLOCK = 7.05, ATTIC = 7.75, INSET = 0.3;
const FR0 = 4.18, FR1 = 4.96; // the friezes
const IMPOST = 2.92, ARCH = 3.66, AW = 1.5, PITCH = 2.13;
const ID = 159079287;

export const meta = {
  id: 'summer-garden-coffee-house',
  name: 'Кофейный домик',
  replaces: [ID],
  at: { e: 1180.2, n: 764.87 },
  facing: 252.3,
  ground: 'curb',
  radius: 14,
  height: 9,
  // the cafe puts its tables out for the summer
  seasons: [121, 274],
  flood: { color: '#FFE2B8', strength: 0.8 },
  studio: { detail: [0, 3.0, RD, 9, 20, 6] },
};

const PATH = [
  [-L, DE], [-RW, DE], [-RW, RD], [RW, RD], [RW, DE], [L, DE],
  [L, -DE], [RW, -DE], [RW, -RD], [-RW, -RD], [-RW, -DE], [-L, -DE],
];
/** What each run of the outline is: the middle with the doors, an end bay (`w`: its window from the left end), a short end. */
const RUNS = [
  { k: 'bay', w: 3.27 }, null, { k: 'mid' }, null, { k: 'bay', w: 2.4, plate: 4.72 }, { k: 'end' },
  { k: 'bay', w: 3.27 }, null, { k: 'mid' }, null, { k: 'bay', w: 2.4 }, { k: 'end' },
];
/** Tables of the cafe on the gravel before the garden front, and the clipped trees. */
const TABLES = [[-9.6, 8.6, 20], [-7.4, 9.4, 75], [6.6, 8.9, 10], [9.4, 8.3, 50], [12.6, 5.0, 100]];
const TREES = [[12.9, 6.9], [-12.7, 6.9], [12.9, -2.2]];

const inSummer = (env) => {
  const d = env && env.dayOfYear;
  return d === undefined || (d >= 121 && d < 274);
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#E4C88E'),
    white: k.mat(K.plaster, '#F0ECE2'),
    cream: k.mat(K.plaster, '#D9CDB4'),
    shade: k.mat(K.plaster, '#DCD6C8'),
    stone: k.mat(K.stone, '#8D8780'),
    joinery: k.mat(K.wood, '#7A3A22'),
    pipe: k.mat(K.flat, '#43261F'),
    edge: k.mat(K.flat, '#3B3532'),
    roof: k.M.roof('#6F7D74'),
    dome: k.mat(K.roof, '#B4BCBA', { pattern: k.PATTERN.ribs, param: 36 }),
  };
}

/** One panel of the friezes, `w` wide, in the wall frame: rings of acanthus with a rosette in each, leaves between them. */
function scrolls(g, m, w, x, h0 = FR0, h1 = FR1) {
  const h = h1 - h0, y = (h0 + h1) / 2;
  g.mat(m.cream);
  g.box({ w, h, d: 0.04, x, y: h0, z: 0.02, open: 'k' });
  g.mat(m.white);
  if (!g.near) {
    if (g.mid) {
      // the rings as low discs: from across the square the frieze reads as a string of rounds
      const n = Math.round(w / (h * 1.22));
      for (let i = 0; i < n; i++) {
        g.push().at(x - w / 2 + ((i + 0.5) * w) / n, y, 0.03).rotX(90);
        g.cyl({ r: h * 0.38, h: 0.03, segments: 8 });
        g.pop();
      }
    }
    return;
  }
  for (const s of [-1, 1]) g.box({ w, h: 0.05, d: 0.08, x, y: y + s * (h / 2 - 0.025) - 0.025, z: 0.04, open: 'k' });
  const n = Math.round(w / (h * 1.22)), p = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (i + 0.5) * p, R = h * 0.36, dir = i % 2 ? 1 : -1;
    // the stem comes in from one side and winds one and a half times into the rosette
    const path = [], radii = [];
    for (let j = 0; j <= 26; j++) {
      const t = j / 26, a = dir * (Math.PI + t * Math.PI * 3), r = R * (1 - 0.52 * t * t);
      path.push([cx + Math.cos(a) * r, y + Math.sin(a) * r, 0.05 + 0.02 * t]);
      radii.push(0.034 * (1 - 0.45 * t) * (1 + 0.28 * (j % 2)));
    }
    g.tube({ path, radii, segments: 5 });
    g.push().at(cx, y, 0.05).rotX(90);
    g.lathe({ profile: [[0.001, -0.03], [0.115, -0.015], [0.1, 0.01], [0.05, 0.015], [0.045, 0.035], [0.001, 0.045]], segments: 24, lobes: 6, lobeDepth: 0.3 });
    g.pop();
    // leaves that spring from the ring into the corners
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      g.push().at(cx + sx * p * 0.41, y + sy * h * 0.33, 0.04).rotZ(sx * sy * -42);
      g.ball({ rx: 0.12, ry: 0.045, rz: 0.035, segments: 7, rings: 4 });
      g.pop();
    }
    if (i + 1 < n) g.ball({ x: cx + p / 2, y, z: 0.045, rx: 0.05, ry: 0.13, rz: 0.04, segments: 7, rings: 4 });
  }
}

/** A trophy of arms laid on the wall as a relief. */
function arms(g, m, x, y, h) {
  g.mat(m.white);
  if (g.near) {
    g.push().at(x, y, 0.05).scale(1, 1, 0.34);
    g.trophy({ h });
    g.pop();
  } else if (g.mid) g.box({ w: h * 0.7, h: h * 0.8, d: 0.06, x, y: y + h * 0.1, z: 0.03, open: 'k' });
}

/** Half an annulus standing on the impost: an archivolt of three faces. */
function archivolt(g, x, r, w, y) {
  const n = g.seg(20, 8), path = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    path.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  g.sweepV({ path, profile: g.near ? [[0, 0], [0.05, 0], [0.05, w * 0.4], [0.075, w * 0.45], [0.075, w * 0.8], [0.1, w * 0.86], [0.1, w], [0, w]] : [[0, 0], [0.08, 0], [0.08, w], [0, w]] });
}

/** A capital or an impost: three steps of moulding round a pier `w` wide. */
function impost(g, x, w, y, d = 0.1) {
  g.box({ w: w + 0.05, h: 0.05, d: d + 0.03, x, y: y - 0.2, z: (d + 0.03) / 2, open: 'k' });
  g.box({ w: w + 0.09, h: 0.07, d: d + 0.06, x, y: y - 0.12, z: (d + 0.06) / 2, open: 'k' });
  g.box({ w: w + 0.17, h: 0.06, d: d + 0.1, x, y: y - 0.05, z: (d + 0.1) / 2, open: 'k' });
}

/** The window of an end bay in its aedicule, x = its middle. */
function aedicule(g, m, x) {
  const near = g.near;
  g.window({ x, y: 0.86, w: 1.06, h: 2.14, reveal: 0.26, frame: 0.07, frameMat: m.joinery, bars: [2, 3], lit: 0.5, surround: false, sill: false });
  g.mat(m.white);
  // the white field round the window
  for (const s of [-1, 1]) g.box({ w: 0.2, h: 3.05 - 0.16, d: 0.05, x: x + s * 0.63, y: 0.16, z: 0.025, open: 'k' });
  g.box({ w: 1.06, h: 0.09, d: 0.05, x, y: 3.0, z: 0.025, open: 'k' });
  // two pilasters that taper upwards
  for (const s of [-1, 1]) {
    const px = x + s * 0.95;
    if (near) {
      const a = 0.225, b = 0.185, y0 = STEP, y1 = 2.86, z = 0.13;
      g.quad([px - a, y0, z], [px + a, y0, z], [px + b, y1, z], [px - b, y1, z]);
      g.quad([px - a, y0, 0], [px - a, y0, z], [px - b, y1, z], [px - b, y1, 0]);
      g.quad([px + a, y0, z], [px + a, y0, 0], [px + b, y1, 0], [px + b, y1, z]);
      impost(g, px, 0.38, 3.05, 0.13);
    } else g.box({ w: 0.42, h: 3.05 - STEP, d: 0.13, x: px, y: STEP, z: 0.065, open: 'k' });
  }
  // the block over them, the pediment
  g.box({ w: 2.34, h: 0.42, d: 0.15, x, y: 3.05, z: 0.075, open: 'k' });
  if (near) {
    for (const s of [-1, 1]) {
      g.push().at(x + s * 0.95, 3.26, 0.15).rotX(90);
      g.lathe({ profile: [[0.001, -0.02], [0.1, 0], [0.085, 0.025], [0.03, 0.02], [0.001, 0.045]], segments: 18, lobes: 6, lobeDepth: 0.25 });
      g.pop();
    }
    g.sweep({ path: [[x - 1.17, 0], [x - 1.17, 0.15], [x + 1.17, 0.15], [x + 1.17, 0]], y: 3.47, profile: [[0, 0], [0.04, 0.02], [0.05, 0.05], [0.16, 0.07], [0.16, 0.12], [0.2, 0.15], [0, 0.15]] });
    g.pediment({ w: 2.5, x, y: 3.62, z: 0.15, rise: 0.5, cornice: { h: 0.12, proj: 0.17 }, recess: 0.02, depth: 0.0, mat: m.white, tympanumMat: m.wall });
    // the raking roof back to the wall
    g.mat(m.edge);
    g.extrude({ pts: [[x - 1.42, 3.62], [x + 1.42, 3.62], [x + 1.42, 3.66], [x, 4.17], [x - 1.42, 3.66]], z0: 0, z1: 0.09, back: false });
    // balusters under the sill
    g.mat(m.shade);
    g.box({ w: 1.06, h: 0.62, d: 0.02, x, y: 0.16, z: 0.01, open: 'k' });
    g.mat(m.white);
    g.box({ w: 1.2, h: 0.09, d: 0.2, x, y: 0.77, z: 0.1, open: 'k' });
    g.box({ w: 1.06, h: 0.08, d: 0.14, x, y: 0.16, z: 0.07, open: 'k' });
    for (let i = 0; i < 6; i++) g.lathe({ profile: [[0.045, 0], [0.045, 0.05], [0.026, 0.08], [0.06, 0.2], [0.05, 0.28], [0.024, 0.42], [0.042, 0.48], [0.042, 0.53]], segments: 8, x: x - 0.44 + i * 0.176, y: 0.24, z: 0.075 });
  } else {
    g.extrude({ pts: [[x - 1.36, 3.48], [x + 1.36, 3.48], [x + 1.36, 3.58], [x, 4.12], [x - 1.36, 3.58]], z0: 0, z1: 0.26, back: false });
    g.box({ w: 1.06, h: 0.7, d: 0.1, x, y: 0.16, z: 0.05, open: 'k' });
  }
}

/** The three doors of the middle, on their white piers. */
function doors(g, m, xc) {
  for (let i = -1; i <= 1; i++) {
    const x = xc + i * PITCH;
    g.window({ x, y: STEP, w: AW, h: ARCH - STEP, head: 'round', reveal: 0.34, frame: 0.085, frameMat: m.joinery, bars: [2, 4], lit: 0.7, surround: false, sill: false });
    if (g.near) {
      // the boarded foot of each leaf, its panels, the meeting stile
      g.mat(m.joinery);
      g.box({ w: AW - 0.1, h: 0.72, d: 0.06, x, y: STEP, z: -0.3, open: 'k' });
      g.box({ w: 0.11, h: IMPOST - STEP, d: 0.07, x, y: STEP, z: -0.28, open: 'k' });
      g.box({ w: AW - 0.06, h: 0.12, d: 0.09, x, y: IMPOST - 0.06, z: -0.28, open: 'k' });
      for (const s of [-1, 1]) g.box({ w: 0.5, h: 0.48, d: 0.03, x: x + s * 0.35, y: STEP + 0.12, z: -0.262, open: 'k' });
    }
  }
  g.mat(m.white);
  const hw = PITCH - AW;
  for (let i = 0; i <= 3; i++) {
    const x = xc + (i - 1.5) * PITCH, w = i % 3 ? hw : hw - 0.04;
    g.box({ w, h: IMPOST - 0.18 - STEP, d: 0.09, x, y: STEP, z: 0.045, open: 'k' });
    if (g.near) impost(g, x, w - 0.02, IMPOST, 0.09);
    else g.box({ w: w + 0.12, h: 0.2, d: 0.15, x, y: IMPOST - 0.18, z: 0.075, open: 'k' });
  }
  for (let i = -1; i <= 1; i++) archivolt(g, xc + i * PITCH, AW / 2, hw / 2 - 0.02, IMPOST);
}

/** The blind arches of a short end. */
function blind(g, m, xc) {
  const hw = PITCH - AW;
  for (let i = -1; i <= 1; i++) {
    const x = xc + i * PITCH;
    if (!g.near) break;
    g.mat(m.wall);
    g.quad([x - AW / 2, STEP, -0.18], [x + AW / 2, STEP, -0.18], [x + AW / 2, ARCH, -0.18], [x - AW / 2, ARCH, -0.18]);
    g.mat(m.white);
    g.box({ w: AW, h: 0.17, d: 0.12, x, y: IMPOST - 0.17, z: -0.12, open: 'k' });
    if (g.near) {
      // the lunette: a rosette in a wreath, leaves to both sides
      g.push().at(x, IMPOST + 0.32, -0.15);
      g.wreath({ r: 0.24, thick: 0.045 });
      g.push().rotX(90);
      g.lathe({ profile: [[0.001, -0.03], [0.13, -0.01], [0.11, 0.02], [0.04, 0.02], [0.001, 0.05]], segments: 24, lobes: 8, lobeDepth: 0.3 });
      g.pop();
      for (const s of [-1, 1]) {
        g.tube({ path: [[s * 0.27, -0.1, 0.01], [s * 0.38, 0.03, 0.03], [s * 0.5, -0.02, 0.03], [s * 0.52, -0.14, 0.02], [s * 0.43, -0.17, 0.02], [s * 0.41, -0.09, 0.02]], radii: [0.045, 0.04, 0.035, 0.03, 0.025, 0.02], segments: 5 });
        g.ball({ x: s * 0.3, y: -0.23, z: 0.01, rx: 0.14, ry: 0.04, rz: 0.03, segments: 7, rings: 4 });
      }
      g.pop();
    }
  }
  g.mat(m.white);
  for (let i = 0; i <= 3; i++) {
    const x = xc + (i - 1.5) * PITCH;
    g.box({ w: hw - 0.04, h: IMPOST - 0.18 - STEP, d: 0.07, x, y: STEP, z: 0.035, open: 'k' });
    if (g.near) impost(g, x, hw - 0.06, IMPOST, 0.07);
    else g.box({ w: hw + 0.08, h: 0.2, d: 0.12, x, y: IMPOST - 0.18, z: 0.06, open: 'k' });
  }
  for (let i = -1; i <= 1; i++) archivolt(g, xc + i * PITCH, AW / 2, hw / 2 - 0.02, IMPOST);
}

/** A brown downpipe from the soffit to the ground, with its funnel, clips and elbow. */
function downpipe(g, m, x) {
  g.mat(m.pipe);
  if (!g.near) {
    g.box({ w: 0.13, h: WALL - 0.3, d: 0.13, x, y: 0.3, z: 0.12, open: 'tb' });
    return;
  }
  g.tube({ path: [[x, WALL, 0.42], [x, WALL - 0.18, 0.38], [x, WALL - 0.5, 0.15], [x, WALL - 0.7, 0.13], [x, 0.5, 0.13], [x, 0.3, 0.18], [x, 0.16, 0.36]], r: 0.068, segments: 8 });
  for (const y of [1.0, 2.6, 4.2]) g.cyl({ r: 0.082, h: 0.05, x, y, z: 0.13, segments: 8 });
  g.cyl({ r: 0.08, h: 0.12, x, y: WALL - 0.72, z: 0.13, segments: 8 });
}

/** A cafe table with three bent-wire chairs, white. */
function cafe(g, m) {
  g.mat(m.white);
  g.cyl({ r: 0.34, h: 0.025, y: 0.71, segments: 20 });
  g.tube({ path: [[0, 0.71, 0], [0, 0.3, 0]], r: 0.02, segments: 5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.tube({ path: [[0, 0.32, 0], [Math.sin(a) * 0.1, 0.16, Math.cos(a) * 0.1], [Math.sin(a) * 0.27, 0.01, Math.cos(a) * 0.27]], r: 0.014, segments: 4 });
  }
  for (const [deg, d] of [[25, 0.62], [150, 0.7], [262, 0.66]]) {
    g.push().rotY(deg).at(0, 0, d);
    g.cyl({ r: 0.2, h: 0.03, y: 0.44, segments: 16 });
    for (const [x, z] of [[-0.15, -0.14], [0.15, -0.14], [-0.15, 0.15], [0.15, 0.15]]) g.tube({ path: [[x * 0.8, 0.44, z * 0.8], [x * 1.25, 0, z * 1.25]], r: 0.011, segments: 4 });
    // the back: a hoop with a heart-shaped scroll in it
    const hoop = [], heart = [];
    for (let i = 0; i <= 12; i++) {
      const t = (i / 12) * Math.PI;
      hoop.push([Math.cos(t) * 0.18, 0.45 + Math.sin(t) ** 0.7 * 0.45, 0.17 + Math.sin(t) * 0.06]);
    }
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * Math.PI * 2, s = Math.sin(t);
      heart.push([s * s * s * 0.105, 0.66 + 0.0075 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), 0.205]);
    }
    g.tube({ path: hoop, r: 0.012, segments: 5 });
    g.tube({ path: heart, r: 0.008, segments: 4 });
    g.pop();
  }
}

/** A clipped cone of box or thuja in a white panelled tub, 3.1 m in all [S: photograph]. */
function topiary(g, k, m) {
  g.mat(m.white);
  g.box({ w: 0.72, h: 0.62, d: 0.72, y: 0.06 });
  if (g.near) {
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * 90);
      for (const x of [-0.33, 0.33]) g.box({ w: 0.08, h: 0.7, d: 0.05, x, y: 0, z: 0.37 });
      for (const y of [0.08, 0.6]) g.box({ w: 0.6, h: 0.07, d: 0.04, y, z: 0.37, open: 'lr' });
      g.box({ w: 0.42, h: 0.34, d: 0.03, y: 0.2, z: 0.365, open: 'k' });
      g.ball({ r: 0.045, x: 0.36, y: 0.75, z: 0.36, segments: 6, rings: 4 });
      g.pop();
    }
  }
  const greens = ['#2C4426', '#38552F', '#456638', '#223A20'];
  g.mat(k.mat(k.KIND.flat, g.near ? '#1D3019' : greens[1])).flood(0.5);
  const body = [[0.28, 0.66], [0.45, 0.9], [0.43, 1.4], [0.3, 2.15], [0.13, 2.85], [0.001, 3.12]];
  g.lathe({ profile: body, segments: g.seg(18, 10, 6) });
  if (g.near) {
    // leaves all over it, pointed ovals that stand off the body each its own way
    let q = 40503;
    const rnd = () => {
      q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff;
      return q / 0x7fffffff;
    };
    for (let i = 0; i < 1700; i++) {
      const t = (i + rnd()) / 1700, y = 0.68 + 2.42 * (1 - Math.sqrt(1 - t * 0.998)), a = rnd() * 2 * Math.PI, si = Math.sin(a), co = Math.cos(a);
      const e = Math.max(1, body.findIndex((p) => p[1] >= y)), [r0, y0] = body[e - 1], [r1, y1] = body[e], r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + 0.03 * rnd();
      // along the skin of the cone, any way up, the tip lifted off it
      const l = 0.085 + 0.05 * rnd(), w = l * (0.24 + 0.08 * rnd()), f = (rnd() - 0.5) * 4.4, u = Math.sin(f), v = Math.cos(f), lift = 0.15 + 0.7 * rnd();
      const at = (p, q, o) => [(r + o) * si + (p * u + q * v) * co, y + p * v - q * u, (r + o) * co - (p * u + q * v) * si];
      const P = at(0, 0, 0), T = at(l, 0, l * lift), A = at(l * 0.42, w, l * lift * 0.42 - 0.008), B = at(l * 0.42, -w, l * lift * 0.42 - 0.008);
      g.mat(k.mat(k.KIND.flat, greens[i & 3]));
      g.face([P, A, T, B]).face([P, B, T, A]);
    }
  }
  g.flood(1);
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  g.flood(1);

  /* the walls, run by run */
  g.mat(m.stone);
  g.sweep({ path: PATH, closed: true, y: 0, profile: [[0, 0], [0.1, 0], [0.1, STEP - 0.03], [0.07, STEP], [0, STEP]] });
  for (let i = 0; i < PATH.length; i++) {
    const a = PATH[i], b = PATH[(i + 1) % PATH.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), run = RUNS[i];
    g.push().at(a[0], 0, a[1]).rotY((Math.atan2(-dz, dx) * 180) / Math.PI);
    g.mat(m.wall);
    const xc = len / 2, holes = [];
    // (beyond the near level the glass lies on an uncut wall)
    if (run && g.near) {
      if (run.k === 'bay') holes.push({ x: run.w, y: 0.86, w: 1.06, h: 2.14 });
      else for (let j = -1; j <= 1; j++) holes.push({ x: xc + j * PITCH, y: STEP, w: AW, h: ARCH - STEP, head: 'round' });
    }
    g.wallOpenings({ w: len, h: WALL - STEP, y0: STEP, holes, depth: g.near && run && run.k === 'end' ? 0.18 : 0, segments: g.seg(20, 8) });
    if (run && !g.far) {
      if (run.k === 'bay') {
        aedicule(g, m, run.w);
        scrolls(g, m, 2.6, run.w);
        const out = run.w > len / 2 ? 1 : len - 1;
        arms(g, m, out, FR0 - 0.05, 0.98);
        downpipe(g, m, run.w - 1.62);
        downpipe(g, m, run.w + 1.55);
        if (run.plate && g.near) {
          g.mat(m.stone);
          g.box({ w: 0.62, h: 0.92, d: 0.05, x: run.plate, y: 2.42, z: 0.025, open: 'k' });
          g.mat(k.mat(k.KIND.polished, '#2B2A2C'));
          g.box({ w: 0.54, h: 0.84, d: 0.03, x: run.plate, y: 2.46, z: 0.06, open: 'k' });
        }
      } else if (run.k === 'mid') {
        doors(g, m, xc);
        scrolls(g, m, 3 * PITCH + 0.6, xc);
        for (const s of [-1, 1]) arms(g, m, xc + s * (len / 2 - 0.62), FR0 + 0.02, 0.78);
      } else {
        blind(g, m, xc);
        scrolls(g, m, 3 * PITCH + 0.5, xc);
        for (const s of [-1, 1]) {
          arms(g, m, xc + s * (len / 2 - 1.05), FR0 - 0.05, 0.98);
          downpipe(g, m, xc + s * (len / 2 - 2.2));
        }
      }
    }
    g.pop();
  }

  /* the eaves: a flat soffit with blocks, a thin edge, the iron skirt up to the parapet */
  g.mat(m.white);
  g.sweep({ path: PATH, closed: true, y: WALL, profile: g.near ? [[0, -0.2], [0.05, -0.19], [0.08, -0.12], [0.15, -0.06], [0.15, 0.02], [EAVE - 0.14, 0.04], [EAVE - 0.14, 0.17], [EAVE - 0.1, 0.19], [EAVE - 0.04, 0.27], [EAVE, 0.3]] : [[0, -0.12], [0.15, 0.02], [EAVE - 0.12, 0.04], [EAVE, 0.3]] });
  if (g.near) {
    // the blocks under it
    k.eachSegment(PATH, true, (a, len, deg) => {
      const n = Math.max(1, Math.round((len + 1.1) / 0.62));
      g.push().at(a[0], WALL, a[1]).rotY(deg);
      if (len > 2) for (let i = 0; i < n; i++) g.box({ w: 0.24, h: 0.085, d: 0.52, x: -0.55 + ((i + 0.5) * (len + 1.1)) / n, y: -0.05, z: 0.47, open: 't' });
      g.pop();
    });
  }
  g.mat(m.edge).flood(0.5);
  g.sweep({ path: PATH, closed: true, y: WALL + 0.3, profile: [[EAVE, 0], [EAVE + 0.04, 0.0], [EAVE + 0.05, 0.05]] });
  g.mat(m.roof).flood(0.3);
  g.sweep({ path: PATH, closed: true, y: WALL + 0.35, profile: [[EAVE + 0.05, 0], [-INSET, SKIRT - WALL - 0.35]] });
  g.flood(1);
  if (g.near) {
    // slim floodlights along the eaves of the garden front [S]
    g.mat(m.white);
    for (const [x, w] of [[-7.6, 2.6], [-2.6, 2.8], [2.6, 2.8], [7.4, 2.6]]) {
      const z = (Math.abs(x) < RW ? RD : DE) + 0.42;
      g.box({ w, h: 0.05, d: 0.06, x, y: WALL + 0.68, z });
      for (const s of [-0.4, 0, 0.4]) g.box({ w: 0.03, h: 0.2, d: 0.03, x: x + s * w, y: WALL + 0.5, z, open: 'tb' });
    }
  }

  /* the parapet between the corner blocks and the attic of the middle */
  const PX = L - INSET, PZ = DE - INSET, AX = RW - 0.05, AZ = RD - INSET, BW = 2.15;
  g.mat(m.wall);
  g.box({ w: 2 * PX, h: PAR - SKIRT + 0.1, d: 2 * PZ, y: SKIRT - 0.1, open: 'b' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: BW, h: BLOCK - SKIRT + 0.1, d: BW, x: sx * (PX - BW / 2 + 0.02), y: SKIRT - 0.1, z: sz * (PZ - BW / 2 + 0.02), open: 'b' });
  g.box({ w: 2 * AX, h: ATTIC - SKIRT + 0.1, d: 2 * AZ, y: SKIRT - 0.1, open: 'b' });
  g.mat(m.white);
  const cap = (w, d, x, z, y, h, p) => g.sweep({ path: k.rectPath(w, d, x, z), closed: true, y, profile: g.near ? [[0, 0], [p * 0.25, h * 0.1], [p * 0.35, h * 0.4], [p * 0.8, h * 0.5], [p * 0.8, h * 0.8], [p, h]] : [[0, 0], [p, h * 0.5], [p, h]] });
  if (!g.far) for (const sx of [-1, 1]) for (const sz of [-1, 1]) cap(BW, BW, sx * (PX - BW / 2 + 0.02), sz * (PZ - BW / 2 + 0.02), BLOCK - 0.16, 0.16, 0.14);
  cap(2 * AX, 2 * AZ, 0, 0, ATTIC - 0.3, 0.3, 0.3);
  if (!g.far) {
    for (const sz of [1, -1]) {
      g.push().at(0, 0, sz * AZ).rotY(sz > 0 ? 0 : 180);
      griffins(g, m);
      g.pop();
      for (const sx of [-1, 1]) {
        g.push().at(sx * ((AX + PX - BW) / 2 + 0.05), 0, sz * PZ).rotY(sz > 0 ? 0 : 180);
        scrolls(g, m, 2.7, 0, SKIRT + 0.1, PAR - 0.08);
        g.pop();
      }
    }
    for (const sx of [-1, 1]) {
      g.push().at(sx * PX, 0, 0).rotY(sx * 90);
      scrolls(g, m, 4.2, 0, SKIRT + 0.1, PAR - 0.08);
      g.pop();
    }
  }
  // iron over the tops, dark edges to the sky
  g.mat(m.edge).flood(0.5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: BW + 0.34, h: 0.05, d: BW + 0.34, x: sx * (PX - BW / 2 + 0.02), y: BLOCK, z: sz * (PZ - BW / 2 + 0.02) });
  g.box({ w: 2 * PX + 0.12, h: 0.05, d: 2 * PZ + 0.12, y: PAR });
  g.box({ w: 2 * AX + 0.68, h: 0.06, d: 2 * AZ + 0.68, y: ATTIC });
  g.mat(m.roof).flood(0.3);
  for (const sx of [-1, 1]) g.wedge({ w: L - RW, h: 0.35, d: 2 * PZ - 0.3, x: sx * (RW + (L - RW) / 2 - INSET / 2), y: PAR + 0.05 });
  g.wedge({ w: 2 * AX - 0.2, h: 0.35, d: 2 * AZ - 0.2, y: ATTIC + 0.06, hip: 2.5 });
  // the flat dome, light, its ribs close together
  g.mat(m.edge);
  g.cyl({ r: 3.55, h: 0.3, y: ATTIC + 0.1, segments: g.seg(36, 16, 8) });
  g.mat(m.dome);
  g.lathe({ profile: [[3.5, ATTIC + 0.4], [3.1, ATTIC + 0.66], [2.4, ATTIC + 0.92], [1.5, ATTIC + 1.12], [0.7, ATTIC + 1.2], [0, ATTIC + 1.22]], segments: g.seg(36, 16, 8) });
  if (g.near) {
    g.mat(m.white);
    for (let i = 0; i < 18; i++) {
      g.push().rotY(i * 20);
      g.tube({ path: [[0, ATTIC + 0.41, 3.5], [0, ATTIC + 0.67, 3.1], [0, ATTIC + 0.93, 2.4], [0, ATTIC + 1.13, 1.5], [0, ATTIC + 1.21, 0.7]], r: 0.022, segments: 4 });
      g.pop();
    }
  }
  g.flood(1);

  if (inSummer(env) && g.near) {
    const one = g.part((p) => cafe(p, m));
    for (const [x, z, deg] of TABLES) g.put(one, x, 0, z, deg);
  }
  if (inSummer(env) && !g.far) for (const [x, z] of TREES) {
    g.push().at(x, 0, z);
    topiary(g, k, m);
    g.pop();
  }
  return g;
}

/** The long relief on the attic: two griffins turned to a wreath, their tails running out into scrolls. */
function griffins(g, m) {
  const y = 6.72;
  g.mat(m.white);
  if (!g.near) {
    g.box({ w: 5.6, h: 0.62, d: 0.06, y: y - 0.31, z: 0.03, open: 'k' });
    return;
  }
  g.push().at(0, y, 0.05);
  g.wreath({ r: 0.3, thick: 0.055 });
  g.push().rotX(90);
  g.lathe({ profile: [[0.001, -0.03], [0.17, -0.01], [0.15, 0.03], [0.05, 0.03], [0.001, 0.06]], segments: 24, lobes: 8, lobeDepth: 0.3 });
  g.pop();
  for (const s of [-1, 1]) {
    // body, chest, raised head with a beak, a wing of three feathers, forelegs
    const at = (pts, r) => g.tube({ path: pts.map((q) => [s * q[0], q[1], q[2] || 0.03]), radii: r, segments: 7 });
    at([[1.62, -0.12], [1.3, -0.1], [0.98, -0.02], [0.8, 0.12], [0.74, 0.27]], [0.09, 0.115, 0.13, 0.1, 0.065]);
    g.ball({ x: s * 0.71, y: 0.33, z: 0.04, rx: 0.095, ry: 0.075, rz: 0.06, segments: 8, rings: 6 });
    at([[0.66, 0.34, 0.05], [0.57, 0.33, 0.05], [0.55, 0.27, 0.05]], [0.045, 0.028, 0.008]);
    at([[0.86, -0.08], [0.68, -0.1, 0.05], [0.58, 0.0, 0.05]], [0.055, 0.042, 0.03]);
    at([[0.92, -0.12], [0.84, -0.26, 0.05], [0.68, -0.3, 0.05]], [0.055, 0.04, 0.03]);
    at([[1.55, -0.14], [1.45, -0.28, 0.05], [1.28, -0.31, 0.05]], [0.075, 0.045, 0.03]);
    for (let i = 0; i < 4; i++) at([[0.98, 0.05, 0.05], [1.14 + i * 0.07, 0.24 - i * 0.035, 0.07], [1.36 + i * 0.09, 0.36 - i * 0.11, 0.05]], [0.05, 0.05, 0.012]);
    // the tail: a stem that rolls up twice
    const roll = (cx, cy, R, dir, a0) => {
      const p = [], r = [];
      for (let j = 0; j <= 22; j++) {
        const t = j / 22, a = a0 + dir * t * Math.PI * 2.7, q = R * (1 - 0.68 * t);
        p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q, 0.03 + 0.02 * t]);
        r.push(0.05 * (1 - 0.6 * t) * (1 + 0.25 * (j % 2)));
      }
      at(p, r);
    };
    roll(1.95, 0.02, 0.27, -1, Math.PI);
    roll(2.5, 0.0, 0.25, 1, Math.PI);
    for (const [x, yy, d] of [[1.72, 0.2, 40], [2.22, -0.2, -35], [2.24, 0.22, 30], [2.74, -0.18, -40], [2.78, 0.2, 35]]) {
      g.push().at(s * x, yy, 0.03).rotZ(s * d);
      g.ball({ rx: 0.13, ry: 0.045, rz: 0.035, segments: 7, rings: 4 });
      g.pop();
    }
  }
  g.pop();
}

export function collision(c, env) {
  c.ring(PATH.map((p) => [p[0], p[1]]), 0, SKIRT);
  if (!inSummer(env)) return;
  for (const [x, z] of TABLES) c.cylinder({ x, z, r: 0.34, n: 6, y0: 0, y1: 0.74 });
  for (const [x, z] of TREES) c.box({ x, z, w: 0.76, d: 0.76, y0: 0, y1: 3 });
}
