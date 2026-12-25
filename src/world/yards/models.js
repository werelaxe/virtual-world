/**
 * The model catalogue of the courtyards (DOM-free, pure; built in a worker): what hangs on yard walls and stands at
 * their feet (docs/style/architecture.md 6.2, 6.3; street.md 5.4). Same builder, same material and same renderer as
 * the street furniture (src/world/props/geom.js, material.js, renderer.js).
 *
 * Metres, y up. A thing of the wall has its origin on the wall plane at the ground (or at the height it is hung at)
 * with +z out of the wall and +x along it; a thing of the yard has its origin on the ground under its middle.
 * `TINT` parts take the colour of the instance. Sizes without a source in the style bible are estimates [E].
 *
 * Definitions: `reach` share of the draw distance `yards.distance`; `shadow`; `wall` hung on a wall; `water` drawn by the
 * stain material (yards/material.js) as a decal on the ground or the wall.
 */
import { Builder, FLAG, PART, shade } from '../props/geom.js';
import { MODELS as FURNITURE, MODEL as FURN } from '../props/models.js';

const TAU = Math.PI * 2;

const C = Object.freeze({
  steel: '#6B6E6E',
  zinc: '#8F9599',
  dark: '#232527',
  rust: '#6A4A36',
  concrete: '#9A978F',
  concreteDark: '#77746C',
  pit: '#1B1A18',
  glass: '#1F262B',
  wood: '#7A5F43',
  woodGrey: '#837A6C',
  rubber: '#1E1F20',
  sand: '#C2AC83',
  soil: '#3A2E24',
  paper: '#E9E7DE',
  leaf: '#4C6B32',
  leafDark: '#3B5529',
  leafPale: '#75894A',
  straw: '#9A8E58',
});

/** A straight bar of square section between two points. */
function bar(b, p, q, s, skipEnds = true) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const dz = q[2] - p[2];
  const L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return;
  b.push().translate(p[0], p[1], p[2]);
  b.rotateY(Math.atan2(dx, dz)).rotateX(Math.acos(Math.max(-1, Math.min(1, dy / L))));
  b.box(-s / 2, 0, -s / 2, s / 2, L, s / 2, skipEnds ? 4 | 8 : 0);
  b.pop();
}

/** A flat thing seen from both sides whose light is that of the given normal (leaves, cloth). */
function leaf(b, pts, n) {
  const ids = pts.map((p) => b.v(p[0], p[1], p[2], n[0], n[1], n[2]));
  for (let k = 1; k + 1 < ids.length; k++) b.I.push(ids[0], ids[k], ids[k + 1], ids[0], ids[k + 1], ids[k]);
}

const frac = (x) => x - Math.floor(x);
/** Fixed scatter for the shapes of the models themselves (every instance is the same mesh). */
const h1 = (k, s = 0) => frac(Math.sin(k * 127.1 + s * 311.7 + 1.3) * 43758.5453);

/* ------------------------------------------------------------------------------------------ over the door */

/** Sheet-metal canopy 1.2 x 0.8 on two rods (architecture.md 6.2), falling to the front; y = 0 its front edge. */
function canopySheet(b) {
  b.mat(C.steel, 0.5, 0.35).flags(FLAG.TINT);
  const back = 0.2;
  b.twoSided((q) => q.quad([-0.6, 0, 0.8], [0.6, 0, 0.8], [0.6, back, 0], [-0.6, back, 0]));
  b.twoSided((q) => {
    q.quad([-0.6, -0.055, 0.805], [0.6, -0.055, 0.805], [0.6, 0, 0.8], [-0.6, 0, 0.8]);
    q.quad([-0.6, -0.055, 0.805], [-0.6, 0, 0.8], [-0.6, back, 0], [-0.6, back - 0.055, 0]);
    q.quad([0.6, 0, 0.8], [0.6, -0.055, 0.805], [0.6, back - 0.055, 0], [0.6, back, 0]);
  });
  // standing seams
  for (const x of [-0.2, 0.2]) bar(b, [x, 0.012, 0.8], [x, back + 0.012, 0.005], 0.022);
  b.mat(C.dark, 0.6, 0.5);
  for (const x of [-0.52, 0.52]) {
    bar(b, [x, 0.02, 0.72], [x, 0.78, 0.0], 0.018);
    bar(b, [x, 0.0, 0.75], [x, back - 0.03, 0.0], 0.03);
  }
}

/** Small gabled canopy of sheet metal on scrolled brackets; y = 0 its eaves. */
function canopyGable(b) {
  const W = 0.72;
  const D = 0.85;
  const H = 0.36;
  b.mat(C.steel, 0.5, 0.35).flags(FLAG.TINT);
  b.twoSided((q) => {
    q.quad([-W, 0, D], [0, H, D], [0, H, 0], [-W, 0, 0]);
    q.quad([0, H, D], [W, 0, D], [W, 0, 0], [0, H, 0]);
  });
  b.box(-0.02, H - 0.02, 0, 0.02, H + 0.02, D + 0.01);
  // the front gable: a frame with an upright
  b.mat(C.dark, 0.55, 0.45);
  bar(b, [-W, 0, D], [W, 0, D], 0.03);
  bar(b, [-W, 0, D], [0, H, D], 0.03);
  bar(b, [0, H, D], [W, 0, D], 0.03);
  bar(b, [0, 0, D], [0, H, D], 0.02);
  for (const x of [-W + 0.03, W - 0.03]) {
    bar(b, [x, 0, 0], [x, 0, D], 0.035);
    // a quarter scroll under the arm
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const a = (k / 5) * (Math.PI / 2);
      pts.push([x, -0.55 * Math.cos(a), 0.02 + 0.55 * Math.sin(a) * 0.95]);
    }
    b.tube(pts, 0.013, 4);
    bar(b, [x, -0.6, 0.015], [x, 0, 0.015], 0.025);
  }
}

/** Concrete slab over the door, its edge broken and stained. */
function canopySlab(b) {
  b.mat(C.concrete, 0.95, 0);
  b.box(-0.8, 0, 0, 0.8, 0.12, 1.0);
  b.color(shade(C.concrete, 0.6));
  b.box(-0.8, -0.002, 0.02, 0.8, 0, 0.98);
  b.color(C.concreteDark);
  b.box(-0.81, 0.12, 0, 0.81, 0.15, 1.02);
}

/** A round lamp in a wire guard over the door (the bare bulb of the yard), y = 0 its middle. */
function lampRound(b) {
  b.mat(C.dark, 0.6, 0.3);
  b.box(-0.05, -0.05, 0, 0.05, 0.05, 0.05);
  b.push().translate(0, 0, 0.05).rotateX(Math.PI / 2);
  b.cyl(0.095, 0, 0.03, 10, { cap0: false });
  b.color('#FFE2B0').rough(0.35).metal(0).flags(FLAG.NOSNOW).part(PART.LIT);
  b.sphere(0.078, 0.03, 8, 3, 0, Math.PI / 2);
  b.pop();
  b.mat(C.dark, 0.6, 0.3);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const c = Math.cos(a) * 0.09;
    const s = Math.sin(a) * 0.09;
    bar(b, [-c, -s, 0.08], [-c * 0.5, -s * 0.5, 0.135], 0.006);
    bar(b, [-c * 0.5, -s * 0.5, 0.135], [c * 0.5, s * 0.5, 0.135], 0.006);
    bar(b, [c * 0.5, s * 0.5, 0.135], [c, s, 0.08], 0.006);
  }
}

/** Rows of print on a sheet: dark bars. */
function print(b, x0, x1, y1, y0, z, rows, seed) {
  b.color('#5B5B5B');
  const step = (y1 - y0) / rows;
  for (let k = 0; k < rows; k++) {
    const y = y1 - (k + 0.5) * step;
    const w = (x1 - x0) * (0.55 + 0.4 * h1(k, seed));
    b.quad([x0, y - step * 0.2, z], [x0 + w, y - step * 0.2, z], [x0 + w, y + step * 0.2, z], [x0, y + step * 0.2, z]);
  }
}

/** The notice board by the entrance: a steel sheet in a frame with a small roof, papers of several ages. y = 0 its foot. */
function noticeBoard(b) {
  const W = 0.36;
  const H = 0.78;
  b.mat(C.steel, 0.6, 0.3).flags(FLAG.TINT);
  b.box(-W, 0, 0.005, W, H, 0.03);
  for (const [x0, y0, x1, y1] of [
    [-W, 0, W, 0.03],
    [-W, H - 0.03, W, H],
    [-W, 0, -W + 0.03, H],
    [W - 0.03, 0, W, H],
  ]) b.box(x0, y0, 0.03, x1, y1, 0.045);
  b.quad([-W - 0.02, H, 0.1], [W + 0.02, H, 0.1], [W + 0.02, H + 0.05, 0], [-W - 0.02, H + 0.05, 0]);
  const sheets = [
    [-0.31, 0.4, 0.21, 0.3, '#F1EFE6'],
    [-0.07, 0.42, 0.21, 0.29, '#E8E2C4'],
    [0.16, 0.47, 0.15, 0.22, '#F4F3EE'],
    [-0.3, 0.07, 0.2, 0.28, '#D9CFA8'],
    [-0.07, 0.16, 0.15, 0.21, '#E7B9B4'],
    [0.1, 0.06, 0.21, 0.3, '#EFEDE5'],
  ];
  sheets.forEach(([x, y, w, h, c], k) => {
    const t = (h1(k, 3) - 0.5) * 0.03;
    b.mat(c, 0.9, 0);
    b.quad([x, y, 0.034], [x + w, y + t, 0.034], [x + w - t, y + h, 0.034], [x - t, y + h - t, 0.034]);
    if (k !== 4) print(b, x + 0.02, x + w - 0.02, y + h - 0.03, y + 0.04, 0.036, 5, k);
  });
}

/** Papers glued to the wall by the door, two with a fringe of telephone numbers. y = 0 the middle of the lowest. */
function wallPapers(b) {
  const papers = [
    [-0.16, 0.0, 0.2, 0.28, '#E9E7DE', 1],
    [0.08, 0.06, 0.15, 0.21, '#E5D27A', 1],
    [-0.1, 0.33, 0.21, 0.15, '#DCD8CB', 0],
    [0.15, 0.32, 0.1, 0.14, '#C9D7D9', 0],
  ];
  papers.forEach(([x, y, w, h, c, fringe], k) => {
    const t = (h1(k, 9) - 0.5) * 0.05;
    b.mat(c, 0.92, 0);
    b.quad([x, y, 0.006], [x + w, y + t, 0.006], [x + w - t, y + h, 0.007], [x - t, y + h - t, 0.007]);
    print(b, x + 0.02, x + w - 0.02, y + h - 0.025, y + 0.03, 0.009, 4, k + 7);
    if (fringe) {
      b.mat(c, 0.92, 0);
      for (let q = 0; q < 6; q++) {
        if (h1(q, k) < 0.35) continue;
        const u = x + (w * (q + 0.12)) / 6;
        const v = u + (w * 0.76) / 6;
        b.quad([u, y - 0.06, 0.012], [v, y - 0.06, 0.012], [v, y + (t * q) / 6, 0.007], [u, y + (t * q) / 6, 0.007]);
      }
    }
  });
}

/* --------------------------------------------------------------------------------------- the foot of the wall */

/** Barred cellar window in the foot of the wall, 0.9 x 0.42; y = 0 its sill. */
function cellarWindow(b) {
  const W = 0.45;
  const H = 0.42;
  b.mat(C.concreteDark, 0.95, 0);
  b.box(-W - 0.07, -0.06, 0, W + 0.07, 0, 0.07);
  b.box(-W - 0.07, H, 0, W + 0.07, H + 0.07, 0.035);
  b.box(-W - 0.07, 0, 0, -W, H, 0.035);
  b.box(W, 0, 0, W + 0.07, H, 0.035);
  b.mat(C.glass, 0.25, 0);
  b.quad([-W, 0, 0.004], [W, 0, 0.004], [W, H, 0.004], [-W, H, 0.004]);
  b.mat(C.woodGrey, 0.8, 0);
  b.box(-0.02, 0, 0.004, 0.02, H, 0.014, 8 | 4);
  b.mat(C.rust, 0.8, 0.3);
  for (let k = 0; k < 6; k++) b.box(-W + 0.09 + k * 0.144, 0, 0.022, -W + 0.106 + k * 0.144, H, 0.036, 4 | 8);
  b.box(-W, H * 0.5 - 0.008, 0.018, W, H * 0.5 + 0.008, 0.04);
}

/** The pit of a cellar window: a concrete kerb round a dark shaft under a steel grate, 1.4 x 0.7. */
function cellarPit(b) {
  const W = 0.7;
  const D = 0.7;
  const H = 0.17;
  const t = 0.12;
  b.mat(C.concrete, 0.95, 0);
  b.box(-W, 0, D - t, W, H, D);
  b.box(-W, 0, 0, -W + t, H, D - t);
  b.box(W - t, 0, 0, W, H, D - t);
  b.mat(C.pit, 1, 0).flags(FLAG.NOSNOW);
  b.quad([-W + t, 0.012, D - t], [W - t, 0.012, D - t], [W - t, 0.012, 0], [-W + t, 0.012, 0]);
  b.mat(C.rust, 0.75, 0.4).flags(FLAG.NOSNOW);
  for (let k = 0; k < 11; k++) {
    const x = -W + t + 0.05 + k * 0.106;
    b.box(x - 0.007, H - 0.045, 0, x + 0.007, H - 0.015, D - t, 32);
  }
  b.box(-W + t, H - 0.05, 0.27, W - t, H - 0.02, 0.285);
}

/** The covered way down to the cellar: a lean-to of plastered brick with a steel door (its walls take the wall's colour). */
function cellarHood(b) {
  const W = 0.72;
  const D = 1.75;
  const hb = 2.0;
  const hf = 1.55;
  b.mat('#B9A77F', 0.93, 0).flags(FLAG.TINT);
  for (const s of [-1, 1]) {
    const x = s * W;
    const q = [[x, 0, 0], [x, 0, D], [x, hf, D], [x, hb, 0]];
    b.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q));
  }
  b.quad([-W, 0, D], [-0.46, 0, D], [-0.46, hf, D], [-W, hf, D]);
  b.quad([0.46, 0, D], [W, 0, D], [W, hf, D], [0.46, hf, D]);
  b.quad([-0.46, 1.42, D], [0.46, 1.42, D], [0.46, hf, D], [-0.46, hf, D]);
  // the door, a step back, with its hasp and hinges
  b.mat('#4B5150', 0.55, 0.4);
  b.quad([-0.46, 0.04, D - 0.07], [0.46, 0.04, D - 0.07], [0.46, 1.42, D - 0.07], [-0.46, 1.42, D - 0.07]);
  for (const x of [-0.46, 0.46]) b.twoSided((q) => q.quad([x, 0.04, D], [x, 0.04, D - 0.07], [x, 1.42, D - 0.07], [x, 1.42, D]));
  b.twoSided((q) => q.quad([-0.46, 1.42, D - 0.07], [0.46, 1.42, D - 0.07], [0.46, 1.42, D], [-0.46, 1.42, D]));
  b.color(shade('#4B5150', 0.7));
  b.box(-0.46, 0.7, D - 0.07, 0.46, 0.76, D - 0.055);
  b.box(0.33, 0.78, D - 0.07, 0.42, 0.9, D - 0.04);
  for (const y of [0.25, 1.15]) b.box(-0.46, y, D - 0.07, -0.36, y + 0.05, D - 0.05);
  // the foot dark with splashes
  b.mat(C.concreteDark, 0.95, 0);
  b.box(-W - 0.02, 0, 0, -W, 0.28, D + 0.02);
  b.box(W, 0, 0, W + 0.02, 0.28, D + 0.02);
  b.box(-W - 0.02, 0, D, -0.46, 0.28, D + 0.02);
  b.box(0.46, 0, D, W + 0.02, 0.28, D + 0.02);
  b.box(-0.46, 0, D - 0.06, 0.46, 0.04, D + 0.08);
  // sheet-metal roof with seams
  b.mat(C.zinc, 0.5, 0.5);
  const e = 0.1;
  const y0 = hf + 0.02 - ((hb - hf) / D) * e;
  b.twoSided((q) => q.quad([-W - e, y0, D + e], [W + e, y0, D + e], [W + e, hb + 0.03, 0], [-W - e, hb + 0.03, 0]));
  b.quad([-W - e, y0 - 0.07, D + e], [W + e, y0 - 0.07, D + e], [W + e, y0, D + e], [-W - e, y0, D + e]);
  for (const x of [-0.41, 0, 0.41]) bar(b, [x, y0 + 0.012, D + e], [x, hb + 0.042, 0], 0.022);
}

/** Sloping double hatch over the cellar steps, 1.3 wide. */
function cellarHatch(b) {
  const W = 0.65;
  const D = 1.15;
  const hb = 0.78;
  const hf = 0.28;
  b.mat(C.concrete, 0.95, 0);
  for (const s of [-1, 1]) {
    const x = s * W;
    const q = [[x, 0, 0], [x, 0, D], [x, hf, D], [x, hb, 0]];
    b.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q));
  }
  b.quad([-W, 0, D], [W, 0, D], [W, hf, D], [-W, hf, D]);
  b.mat('#5D6260', 0.55, 0.4).flags(FLAG.TINT);
  const k = (hb - hf) / D;
  const y = (z) => hb - k * z;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W - 0.03 : 0.008;
    const x1 = s < 0 ? -0.008 : W + 0.03;
    b.quad([x0, y(D + 0.05) + 0.03, D + 0.05], [x1, y(D + 0.05) + 0.03, D + 0.05], [x1, y(0) + 0.03, 0], [x0, y(0) + 0.03, 0]);
    b.quad([x0, y(D + 0.05) - 0.02, D + 0.05], [x1, y(D + 0.05) - 0.02, D + 0.05], [x1, y(D + 0.05) + 0.03, D + 0.05], [x0, y(D + 0.05) + 0.03, D + 0.05]);
    for (const z of [0.2, 0.85]) bar(b, [x0, y(z) + 0.036, z], [x1, y(z) + 0.036, z], 0.02);
  }
  b.mat(C.dark, 0.5, 0.6);
  b.box(-0.09, y(0.95) + 0.03, 0.93, 0.09, y(0.95) + 0.06, 0.97);
  b.box(-0.03, y(0.99) + 0.03, 0.97, 0.03, y(0.99) + 0.06, 1.03);
}

/** Stone gutter under the outlet of a drainpipe: 0.34 x 0.7 with a hollow. */
function troughStone(b) {
  b.mat('#8B8983', 0.85, 0);
  const pts = [[-0.17, 0], [0.17, 0], [0.17, 0.055], [0.09, 0.055], [0, 0.018], [-0.09, 0.055], [-0.17, 0.055]];
  b.push().translate(0, 0, 0.12);
  b.prism(pts, 0, 0.7, { back: false });
  b.pop();
}

/* ------------------------------------------------------------------------------------------ pipes and wires */

/** One metre of pipe along x (scaled to its length), 57 mm. */
function pipeX(b) {
  b.mat('#C9A227', 0.55, 0.15).flags(FLAG.TINT);
  b.push().rotateZ(-Math.PI / 2);
  b.cyl(0.0285, 0, 1, 6, { caps: false });
  b.pop();
}

/** One metre of pipe up. */
function pipeY(b) {
  b.mat('#C9A227', 0.55, 0.15).flags(FLAG.TINT);
  b.cyl(0.0285, 0, 1, 6, { caps: false });
}

/** An elbow or a clamp: a short thick collar. */
function pipeJoint(b) {
  b.mat('#C9A227', 0.55, 0.2).flags(FLAG.TINT);
  b.sphere(0.036, 0, 6, 4);
  b.mat(C.dark, 0.6, 0.4);
  b.box(-0.012, -0.012, -0.09, 0.012, 0.012, 0);
}

/** The gas cabinet: the main comes out of the ground, a yellow sheet box with the tap, y = 0 the ground. */
function gasBox(b) {
  b.mat('#C9A227', 0.55, 0.15).flags(FLAG.TINT);
  b.cyl(0.0285, 0, 1.12, 6, { caps: false });
  b.push().translate(0, 0, 0.01);
  b.box(-0.2, 1.1, -0.08, 0.2, 1.62, 0.15);
  b.color(shade('#C9A227', 0.62)).flags(0);
  b.box(-0.185, 1.12, 0.15, 0.185, 1.13, 0.153);
  b.box(-0.185, 1.595, 0.15, 0.185, 1.605, 0.153);
  b.box(-0.19, 1.12, 0.15, -0.18, 1.6, 0.153);
  b.box(0.18, 1.12, 0.15, 0.19, 1.6, 0.153);
  for (let k = 0; k < 4; k++) b.box(-0.11, 1.18 + k * 0.03, 0.15, 0.11, 1.19 + k * 0.03, 0.156);
  // the red triangle-and-flame plate, a plain mark at this size
  b.mat('#B32A20', 0.6, 0);
  b.prism([[-0.07, 1.36], [0.07, 1.36], [0, 1.48]], 0.15, 0.154, { back: false, sides: false });
  b.pop();
}

/** A black cable hanging between x = 0 and x = 1, its sag 1 at the middle (scaled: length, sag). */
function cableSpan(b) {
  b.mat('#17181A', 0.7, 0);
  const pts = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    pts.push([t, -4 * t * (1 - t), 0]);
  }
  // a flat cross of two ribbons: the scale of the instance would squash a tube
  for (let k = 0; k < 12; k++) {
    const p = pts[k];
    const q = pts[k + 1];
    leaf(b, [[p[0], p[1], -0.013], [q[0], q[1], -0.013], [q[0], q[1], 0.013], [p[0], p[1], 0.013]], [0, 1, 0]);
    leaf(b, [[p[0], p[1] - 0.03, 0], [q[0], q[1] - 0.03, 0], [q[0], q[1] + 0.03, 0], [p[0], p[1] + 0.03, 0]], [0, 0, 1]);
  }
}

/* ----------------------------------------------------------------------------------------------- windows */

/** A box of flowers on the sill, 0.9 long; y = 0 the sill. */
function sillBox(b) {
  b.mat('#6E4F36', 0.85, 0).flags(FLAG.TINT);
  b.box(-0.45, 0, 0.02, 0.45, 0.15, 0.2);
  b.mat(C.soil, 1, 0);
  b.quad([-0.43, 0.152, 0.19], [0.43, 0.152, 0.19], [0.43, 0.152, 0.03], [-0.43, 0.152, 0.03]);
  for (let k = 0; k < 26; k++) {
    const x = -0.42 + 0.84 * h1(k, 1);
    const a = h1(k, 2) * TAU;
    const h = 0.12 + 0.18 * h1(k, 3);
    const s = 0.045 + 0.03 * h1(k, 4);
    const z = 0.11 + Math.cos(a) * 0.1;
    b.mat(k % 3 ? C.leaf : C.leafDark, 0.85, 0).part(PART.FLOWERS).aux(x, 0.15, 0.11);
    const c = Math.cos(a) * s;
    const d = Math.sin(a) * s;
    leaf(b, [[x - c, 0.13 + h * 0.4, z - d], [x + d, 0.13 + h * 0.7, z - c], [x + c, 0.13 + h, z + d], [x - d, 0.13 + h * 0.75, z + c]], [0.2 * Math.cos(a), 0.85, 0.5]);
    if (k % 3 === 0) {
      b.color(k % 2 ? '#C8322B' : '#D8607A');
      leaf(b, [[x - 0.03, 0.15 + h, z], [x, 0.12 + h, z + 0.03], [x + 0.03, 0.15 + h, z], [x, 0.19 + h, z]], [0, 0.6, 0.8]);
    }
  }
}

/** The larder box under a kitchen window (architecture.md 6.2, "old wooden food cupboards"), y = 0 its foot. */
function foodBox(b) {
  b.mat(C.wood, 0.85, 0).flags(FLAG.TINT);
  b.box(-0.45, 0, 0, 0.45, 0.62, 0.3);
  b.color(shade(C.wood, 0.72)).flags(0);
  for (const x of [-0.005, -0.44, 0.43]) b.box(x, 0.02, 0.3, x + 0.012, 0.6, 0.306);
  for (const y of [0.02, 0.59]) b.box(-0.44, y, 0.3, 0.44, y + 0.012, 0.306);
  b.color(C.pit);
  for (let k = 0; k < 6; k++) b.box(-0.34 + (k % 3) * 0.06 + (k > 2 ? 0.44 : 0), 0.44, 0.3, -0.31 + (k % 3) * 0.06 + (k > 2 ? 0.44 : 0), 0.47, 0.307);
  b.mat(C.zinc, 0.5, 0.5);
  b.quad([-0.5, 0.63, 0.36], [0.5, 0.63, 0.36], [0.5, 0.7, 0], [-0.5, 0.7, 0]);
  b.box(-0.5, 0.605, 0.355, 0.5, 0.63, 0.36);
}

/** Washing on a line between two brackets under a window, 1.7 long; y = 0 the line. */
function washing(b) {
  b.mat(C.dark, 0.6, 0.5);
  for (const x of [-0.85, 0.85]) {
    bar(b, [x, 0, 0], [x, 0, 0.55], 0.022);
    bar(b, [x, -0.3, 0], [x, 0, 0.4], 0.014);
  }
  b.mat('#C9C9C2', 0.8, 0);
  for (const z of [0.25, 0.5]) b.box(-0.85, -0.004, z - 0.004, 0.85, 0.004, z + 0.004, 1 | 2);
  const cloth = (x, w, h, z, c, shape) => {
    b.mat(c, 0.95, 0);
    const p = shape === 'shirt'
      ? [[x - w / 2, -h, z + 0.02], [x + w / 2, -h, z + 0.03], [x + w / 2, -0.17, z], [x + w * 0.8, -0.3, z + 0.02], [x + w * 0.92, -0.2, z], [x + w * 0.5, 0, z], [x - w * 0.5, 0, z], [x - w * 0.92, -0.2, z], [x - w * 0.8, -0.3, z + 0.02], [x - w / 2, -0.17, z]]
      : [[x - w / 2, -h, z + 0.03], [x + w / 2, -h * 0.97, z + 0.02], [x + w / 2, 0, z], [x - w / 2, 0, z]];
    // a fan from the first point holds for these outlines seen as a sheet: split the shirt into body and sleeves
    if (shape === 'shirt') {
      leaf(b, [p[0], p[1], p[2], p[5], p[6], p[9]], [0, 0.25, 0.97]);
      leaf(b, [p[2], p[3], p[4], p[5]], [0, 0.25, 0.97]);
      leaf(b, [p[9], p[6], p[7], p[8]], [0, 0.25, 0.97]);
    } else leaf(b, p, [0, 0.25, 0.97]);
  };
  cloth(-0.55, 0.42, 0.62, 0.5, '#DAD8D0', 'towel');
  cloth(-0.05, 0.36, 0.6, 0.5, '#6D86A3', 'shirt');
  cloth(0.5, 0.36, 0.55, 0.5, '#B55A4C', 'shirt');
  cloth(-0.3, 0.7, 0.75, 0.25, '#E6E2D4', 'towel');
  cloth(0.42, 0.5, 0.7, 0.25, '#8FA58A', 'towel');
}

/* -------------------------------------------------------------------------------------------- what is left standing */

/** A town bicycle 1.75 long, wheels 0.66, along x, standing upright. */
function bicycle(b) {
  const R = 0.33;
  const xf = 0.54;
  const xr = -0.52;
  const ring = (x, r, w, c) => {
    b.mat(c, 0.8, 0.1);
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * TAU;
      pts.push([x + Math.cos(a) * r, R + Math.sin(a) * r, 0]);
    }
    b.tube(pts, w, 4);
  };
  for (const x of [xf, xr]) {
    ring(x, R - 0.017, 0.017, C.rubber);
    b.mat('#A8ABAD', 0.4, 0.7);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU;
      const s = [x + Math.cos(a) * (R - 0.03), R + Math.sin(a) * (R - 0.03)];
      leaf(b, [[x, R, -0.012], [s[0], s[1], 0], [x, R, 0.012]], [0, 0, 1]);
      leaf(b, [[x - 0.004 * Math.sin(a), R + 0.004 * Math.cos(a), 0], [s[0], s[1], 0], [x + 0.004 * Math.sin(a), R - 0.004 * Math.cos(a), 0]], [0, 0, 1]);
    }
    b.push().translate(x, R, 0).rotateX(Math.PI / 2);
    b.cyl(0.022, -0.05, 0.05, 6);
    b.pop();
  }
  b.mat('#3F6A8C', 0.35, 0.25).flags(FLAG.TINT);
  const bb = [-0.08, 0.28, 0];
  const seat = [-0.22, 0.78, 0];
  const head = [0.38, 0.86, 0];
  const headLow = [0.42, 0.7, 0];
  b.tube([bb, seat], 0.017, 5);
  b.tube([bb, headLow], 0.019, 5);
  b.tube([[-0.2, 0.72, 0], head], 0.016, 5);
  b.tube([head, headLow], 0.021, 5);
  for (const s of [-1, 1]) {
    b.tube([[headLow[0], headLow[1], s * 0.02], [xf, R, s * 0.05]], 0.011, 4);
    b.tube([[bb[0], bb[1], s * 0.03], [xr, R, s * 0.055]], 0.01, 4);
    b.tube([[seat[0] + 0.01, 0.74, s * 0.015], [xr, R, s * 0.055]], 0.009, 4);
  }
  b.mat('#2A2B2C', 0.6, 0.3);
  // mudguard, chain guard, saddle, bars
  for (const [x, a0, a1] of [[xf, 0.9, 2.6], [xr, 0.4, 2.7]]) {
    const n = 6;
    for (let k = 0; k < n; k++) {
      const p = a0 + ((a1 - a0) * k) / n;
      const q = a0 + ((a1 - a0) * (k + 1)) / n;
      const rr = R + 0.02;
      leaf(b, [[x + Math.cos(p) * rr, R + Math.sin(p) * rr, -0.028], [x + Math.cos(q) * rr, R + Math.sin(q) * rr, -0.028], [x + Math.cos(q) * rr, R + Math.sin(q) * rr, 0.028], [x + Math.cos(p) * rr, R + Math.sin(p) * rr, 0.028]], [Math.cos(p) * 0.6, 0.8, 0]);
    }
  }
  b.box(-0.5, 0.25, 0.035, -0.02, 0.35, 0.045);
  b.tube([seat, [-0.25, 0.9, 0]], 0.012, 5);
  b.prism([[-0.4, 0.9], [-0.1, 0.915], [-0.1, 0.945], [-0.4, 0.96]], -0.06, 0.06);
  b.tube([head, [0.35, 1.0, 0]], 0.012, 5);
  b.tube([[0.2, 1.0, -0.28], [0.33, 1.02, -0.2], [0.36, 1.0, 0], [0.33, 1.02, 0.2], [0.2, 1.0, 0.28]], 0.012, 5);
  for (const s of [-1, 1]) {
    b.push().translate(-0.08 + s * 0.09, 0.28 - s * 0.13, s * 0.09);
    b.box(-0.045, -0.012, -0.04, 0.045, 0.012, 0.04);
    b.pop();
    bar(b, [-0.08, 0.28, s * 0.05], [-0.08 + s * 0.09, 0.28 - s * 0.13, s * 0.055], 0.014);
  }
}

/** The cat's corner: a box with a round hole on two bricks, a rag, a bowl of water and one of food. */
function catCorner(b) {
  b.mat(C.woodGrey, 0.9, 0).flags(FLAG.TINT);
  b.box(-0.28, 0.07, 0.04, 0.28, 0.44, 0.44);
  b.mat('#45484A', 0.7, 0);
  b.quad([-0.33, 0.45, 0.5], [0.33, 0.45, 0.5], [0.33, 0.5, 0.0], [-0.33, 0.5, 0.0]);
  b.box(-0.33, 0.43, 0.49, 0.33, 0.45, 0.5);
  b.mat('#7E4A38', 0.9, 0);
  b.box(-0.24, 0, 0.08, -0.12, 0.07, 0.4);
  b.box(0.12, 0, 0.08, 0.24, 0.07, 0.4);
  b.mat('#0D0C0B', 1, 0);
  const hole = [];
  for (let k = 0; k < 12; k++) hole.push([-0.06 + Math.cos((k / 12) * TAU) * 0.095, 0.24 + Math.sin((k / 12) * TAU) * 0.105]);
  b.prism(hole, 0.44, 0.442, { back: false, sides: false });
  b.mat('#8A5B57', 1, 0);
  b.box(-0.17, 0.12, 0.43, 0.05, 0.16, 0.47);
  for (const [x, z, c, inside] of [[0.42, 0.3, '#B9C3C6', '#5E7480'], [0.6, 0.42, '#3F78A8', '#7C5A3C']]) {
    b.push().translate(x, 0, z);
    b.mat(c, 0.4, 0.1);
    b.lathe([[0.075, 0], [0.09, 0.045]], 10);
    b.color(inside).rough(0.25);
    b.disc(0.084, 0.035, 10, 1);
    b.pop();
  }
}

/** A tyre laid flat and painted, a flower bed in it. */
function tyreBed(b) {
  b.mat('#C9CCCB', 0.8, 0).flags(FLAG.TINT);
  b.lathe([[0.31, 0.0], [0.36, 0.03], [0.36, 0.17], [0.31, 0.2], [0.23, 0.19]], 14, { smooth: true });
  b.mat(C.soil, 1, 0);
  b.disc(0.24, 0.16, 12, 1);
  for (let k = 0; k < 30; k++) {
    const a = h1(k, 21) * TAU;
    const r = 0.2 * Math.sqrt(h1(k, 22));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.16 + 0.2 * h1(k, 23);
    b.mat(k % 3 ? C.leaf : C.leafPale, 0.85, 0).part(PART.FLOWERS).aux(x, 0.16, z);
    const s = 0.05;
    const c = Math.cos(a * 3) * s;
    const d = Math.sin(a * 3) * s;
    leaf(b, [[x - c * 0.3, 0.16, z - d * 0.3], [x + c, 0.16 + h * 0.6, z + d], [x + c * 0.4, 0.16 + h, z + d * 0.4], [x - c, 0.16 + h * 0.6, z - d]], [0.3 * Math.cos(a), 0.9, 0.3 * Math.sin(a)]);
    if (k % 2 === 0) {
      b.color(['#E0A21E', '#D9621E', '#E7E2D6'][k % 3]);
      leaf(b, [[x - 0.035, 0.17 + h, z], [x, 0.165 + h, z + 0.035], [x + 0.035, 0.17 + h, z], [x, 0.175 + h, z - 0.035]], [0, 1, 0]);
    }
  }
}

/** The frame for beating carpets and drying washing: two posts, a bar and a low one, 2.4 wide. */
function carpetFrame(b) {
  b.mat('#5C7A62', 0.6, 0.35).flags(FLAG.TINT);
  b.tube([[-1.2, 0, 0], [-1.2, 1.95, 0]], 0.03, 6);
  b.tube([[1.2, 0, 0], [1.2, 1.95, 0]], 0.03, 6);
  b.tube([[-1.24, 1.95, 0], [1.24, 1.95, 0]], 0.03, 6);
  b.tube([[-1.2, 1.2, 0], [1.2, 1.2, 0]], 0.024, 6);
}

/** Two metres of the low welded fence round a yard lawn: posts, two bars, arcs. From x = 0. */
function lawnFence(b) {
  b.mat('#5C7A62', 0.6, 0.3).flags(FLAG.TINT);
  b.box(-0.02, 0, -0.02, 0.02, 0.52, 0.02);
  b.box(0, 0.44, -0.012, 2, 0.465, 0.012, 1 | 2);
  b.box(0, 0.12, -0.012, 2, 0.145, 0.012, 1 | 2);
  for (let k = 0; k < 5; k++) {
    const x = 0.2 + k * 0.4;
    const pts = [];
    for (let q = 0; q <= 4; q++) {
      const a = Math.PI * (1 - q / 4);
      pts.push([x + Math.cos(a) * 0.17, 0.24 + Math.sin(a) * 0.19, 0]);
    }
    for (let q = 0; q < 4; q++) bar(b, pts[q], pts[q + 1], 0.013);
    for (const s of [-0.17, 0.17]) b.box(x + s - 0.0065, 0.145, -0.0065, x + s + 0.0065, 0.24, 0.0065, 4 | 8);
  }
}

/* ------------------------------------------------------------------------------------------- the playground */

function swing(b) {
  b.mat('#C2362B', 0.45, 0.2).flags(FLAG.TINT);
  for (const x of [-1.5, 1.5]) {
    b.tube([[x, 0, -0.75], [x, 2.15, 0]], 0.03, 6);
    b.tube([[x, 0, 0.75], [x, 2.15, 0]], 0.03, 6);
    bar(b, [x, 0.75, -0.49], [x, 0.75, 0.49], 0.04);
  }
  b.tube([[-1.55, 2.15, 0], [1.55, 2.15, 0]], 0.035, 6);
  for (const [cx, a] of [[-0.72, 0.05], [0.72, -0.03]]) {
    b.push().translate(cx, 2.13, 0).rotateX(a);
    b.mat(C.steel, 0.4, 0.6);
    for (const s of [-0.22, 0.22]) b.box(s - 0.007, -1.68, -0.007, s + 0.007, 0, 0.007, 4 | 8);
    b.mat('#2F5FA0', 0.7, 0);
    b.box(-0.24, -1.7, -0.09, 0.24, -1.67, 0.09);
    b.pop();
  }
}

function slide(b) {
  b.mat('#2F5FA0', 0.5, 0.15).flags(FLAG.TINT);
  for (const x of [-0.36, 0.36]) {
    for (const z of [-0.35, 0.35]) b.tube([[x, 0, z], [x, z < 0 ? 2.1 : 2.1, z]], 0.028, 6);
    bar(b, [x, 2.08, -0.35], [x, 2.08, 0.35], 0.04);
    bar(b, [x, 1.62, -0.35], [x, 1.62, 0.35], 0.03);
    // ladder rails
    b.tube([[x * 0.8, 0, -1.15], [x * 0.8, 1.25, -0.38]], 0.022, 5);
  }
  b.mat('#D8A72A', 0.6, 0);
  b.box(-0.38, 1.2, -0.38, 0.38, 1.25, 0.38);
  for (let k = 1; k < 5; k++) b.box(-0.29, (k * 1.25) / 5 - 0.012, -1.15 + (k * 0.77) / 5 - 0.05, 0.29, (k * 1.25) / 5 + 0.012, -1.15 + (k * 0.77) / 5 + 0.05);
  // the chute: a polished sheet between two cheeks
  const run = [[1.25, 0.38], [0.95, 0.75], [0.42, 1.65], [0.28, 2.05], [0.27, 2.35]];
  for (let k = 0; k + 1 < run.length; k++) {
    const [y0, z0] = run[k];
    const [y1, z1] = run[k + 1];
    b.mat('#B4B6B4', 0.42, 0.45);
    b.twoSided((q) => q.quad([-0.25, y1, z1], [0.25, y1, z1], [0.25, y0, z0], [-0.25, y0, z0]));
    b.mat('#C2362B', 0.5, 0.1);
    for (const x of [-0.27, 0.27]) b.twoSided((q) => q.quad([x, y0 - 0.03, z0], [x, y1 - 0.03, z1], [x, y1 + 0.15, z1], [x, y0 + 0.15, z0]));
  }
  b.mat(C.dark, 0.6, 0.4);
  for (const x of [-0.2, 0.2]) b.box(x - 0.018, 0, 2.1, x + 0.018, 0.27, 2.14);
  // a little roof
  b.mat('#C2362B', 0.55, 0.1);
  b.twoSided((q) => {
    q.quad([-0.5, 2.1, 0.45], [0.5, 2.1, 0.45], [0.5, 2.5, 0], [-0.5, 2.5, 0]);
    q.quad([0.5, 2.1, -0.45], [-0.5, 2.1, -0.45], [-0.5, 2.5, 0], [0.5, 2.5, 0]);
  });
}

function sandbox(b) {
  const W = 1.05;
  b.mat('#D8A72A', 0.7, 0).flags(FLAG.TINT);
  for (const s of [-1, 1]) {
    b.box(-W, 0, s * W - 0.03, W, 0.28, s * W + 0.03);
    b.box(s * W - 0.03, 0, -W, s * W + 0.03, 0.28, W);
  }
  b.mat('#3E7A4A', 0.65, 0);
  for (const s of [-1, 1]) b.box(-W - 0.06, 0.28, s * W - 0.13, W + 0.06, 0.315, s * W + 0.13);
  b.mat(C.sand, 1, 0);
  // the sand lies in a heap to one corner
  const y = (x, z) => 0.15 + 0.12 * Math.max(0, 1 - Math.hypot(x - 0.4, z + 0.35) / 0.9);
  const n = 5;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = -W + (2 * W * i) / n;
      const x1 = -W + (2 * W * (i + 1)) / n;
      const z0 = -W + (2 * W * j) / n;
      const z1 = -W + (2 * W * (j + 1)) / n;
      b.quad([x0, y(x0, z1), z1], [x1, y(x1, z1), z1], [x1, y(x1, z0), z0], [x0, y(x0, z0), z0]);
    }
  }
  // the mushroom over it
  b.mat('#E8E4D8', 0.7, 0);
  b.cyl(0.05, 0, 2.0, 8, { caps: false });
  b.mat('#C2362B', 0.6, 0);
  b.twoSided((q) => q.lathe([[0.95, 1.85], [0.62, 2.12], [0, 2.32]], 12));
}

function springHorse(b) {
  b.mat(C.steel, 0.5, 0.5);
  const pts = [];
  for (let k = 0; k <= 24; k++) pts.push([Math.cos(k * 0.9) * 0.085, 0.02 + (0.36 * k) / 24, Math.sin(k * 0.9) * 0.085]);
  b.tube(pts, 0.012, 4);
  b.mat('#3E7A4A', 0.6, 0).flags(FLAG.TINT);
  const body = [[-0.42, 0.42], [0.3, 0.38], [0.42, 0.62], [0.52, 0.9], [0.4, 1.0], [0.24, 0.82], [0.1, 0.62], [-0.22, 0.62], [-0.4, 0.74]];
  b.prism(body, -0.06, 0.06);
  b.mat('#D8A72A', 0.6, 0);
  b.box(-0.2, 0.62, -0.14, 0.08, 0.655, 0.14);
  b.box(0.22, 0.72, -0.2, 0.26, 0.76, 0.2);
  b.box(0.05, 0.42, -0.2, 0.12, 0.445, 0.2);
}

function carousel(b) {
  b.mat('#7F8688', 0.6, 0.3);
  b.cyl(0.85, 0.12, 0.17, 16);
  b.cyl(0.07, 0, 0.75, 8);
  b.mat('#D8A72A', 0.5, 0.15).flags(FLAG.TINT);
  const ring = [];
  for (let k = 0; k <= 16; k++) ring.push([Math.cos((k / 16) * TAU) * 0.62, 0.78, Math.sin((k / 16) * TAU) * 0.62]);
  b.tube(ring, 0.02, 5);
  for (let k = 0; k < 6; k++) {
    const c = Math.cos((k / 6) * TAU);
    const s = Math.sin((k / 6) * TAU);
    b.tube([[c * 0.78, 0.17, s * 0.78], [c * 0.62, 0.78, s * 0.62]], 0.016, 5);
    bar(b, [0, 0.72, 0], [c * 0.62, 0.78, s * 0.62], 0.02);
  }
  b.mat('#2F5FA0', 0.65, 0);
  for (let k = 0; k < 6; k += 2) {
    b.push().rotateY((k / 6) * TAU);
    b.box(-0.2, 0.42, 0.42, 0.2, 0.45, 0.68);
    b.pop();
  }
}

/* --------------------------------------------------------------------------------------- what grows by itself */

/** A tuft of grass out of a crack, some of it dry. */
function weedGrass(b) {
  for (let k = 0; k < 15; k++) {
    const a = h1(k, 31) * TAU;
    const r = 0.09 * Math.sqrt(h1(k, 32));
    const h = 0.1 + 0.2 * h1(k, 33);
    const lean = 0.05 + 0.1 * h1(k, 34);
    const x = Math.cos(a) * r * 1.4;
    const z = Math.sin(a) * r * 0.6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = 0.006;
    b.mat(k % 4 === 0 ? C.straw : k % 2 ? C.leaf : C.leafPale, 0.9, 0).part(PART.FLOWERS).aux(x, 0, z);
    leaf(b, [[x - s * w, 0, z + c * w], [x + s * w, 0, z - c * w], [x + c * lean * 0.5 + s * w * 0.7, h * 0.65, z + s * lean * 0.5 - c * w * 0.7], [x + c * lean, h, z + s * lean], [x + c * lean * 0.5 - s * w * 0.7, h * 0.65, z + s * lean * 0.5 + c * w * 0.7]], [c * 0.3, 0.9, s * 0.3]);
  }
}

/** Broad leaves: plantain and dandelion, a burdock among them. */
function weedLeaf(b) {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + h1(k, 41);
    const L = 0.1 + 0.14 * h1(k, 42);
    const up = 0.04 + 0.13 * h1(k, 43);
    const w = L * 0.24;
    const c = Math.cos(a);
    const s = Math.sin(a);
    b.mat(k % 3 ? C.leaf : C.leafDark, 0.85, 0).part(PART.FLOWERS).aux(0, 0, 0);
    leaf(b, [[0, 0.005, 0], [c * L * 0.55 - s * w, up * 0.85, s * L * 0.55 + c * w], [c * L, up * 0.7, s * L], [c * L * 0.55 + s * w, up * 0.85, s * L * 0.55 - c * w]], [c * 0.25, 0.93, s * 0.25]);
  }
  b.mat(C.leafPale, 0.85, 0).part(PART.FLOWERS).aux(0, 0, 0);
  for (const [x, z, h] of [[0.02, 0.03, 0.2], [-0.04, 0.0, 0.15]]) {
    leaf(b, [[x * 0.3 - 0.003, 0, z * 0.3], [x * 0.3 + 0.003, 0, z * 0.3], [x + 0.003, h, z], [x - 0.003, h, z]], [0, 0.7, 0.7]);
    b.color('#E2B81F');
    leaf(b, [[x - 0.02, h, z], [x, h + 0.004, z + 0.02], [x + 0.02, h, z], [x, h + 0.004, z - 0.02]], [0, 1, 0]);
    b.color(C.leafPale);
  }
}

/* --------------------------------------------------------------------------------------------------- stains */

/** A flat square for a stain on the ground: `aAux` its plan coordinates -1..1, z = 0. */
function stainGround(b) {
  b.mat('#ffffff', 0.5, 0);
  const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => {
    b.aux(x, z, 0);
    return b.v(x * 0.5, 0, z * 0.5, 0, 1, 0);
  });
  b.I.push(P[0], P[1], P[2], P[0], P[2], P[3]);
}

/** An upright square for a stain on the wall, y 0..1: `aAux` its coordinates, z = 1. */
function stainWall(b) {
  b.mat('#ffffff', 0.5, 0);
  const P = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => {
    b.aux(x, y, 1);
    return b.v(x * 0.5, y, 0, 0, 0, 1);
  });
  b.I.push(P[0], P[1], P[2], P[0], P[2], P[3]);
}

const furniture = (id) => FURNITURE[FURN[id]].build;

/**
 * @typedef {Object} YardModelDef
 * @property {string} id
 * @property {(b: Builder) => void} build
 * @property {boolean} [shadow]
 * @property {boolean} [wall] hung on a wall: its height is the wall's, whatever the ground before it does
 * @property {number} reach share of the draw distance
 * @property {boolean} [water] a stain (its own material)
 * @property {number} [order] render order of a stain
 */

/** @type {YardModelDef[]} */
export const YARD_MODELS = [
  { id: 'canopy_sheet', build: canopySheet, wall: true, shadow: true, reach: 1 },
  { id: 'canopy_gable', build: canopyGable, wall: true, shadow: true, reach: 1 },
  { id: 'canopy_slab', build: canopySlab, wall: true, shadow: true, reach: 1 },
  { id: 'lamp_round', build: lampRound, wall: true, reach: 0.7 },
  { id: 'notice', build: noticeBoard, wall: true, reach: 0.6 },
  { id: 'papers', build: wallPapers, wall: true, reach: 0.4 },
  { id: 'cellar_win', build: cellarWindow, wall: true, reach: 0.7 },
  { id: 'cellar_pit', build: cellarPit, reach: 0.7 },
  { id: 'cellar_hood', build: cellarHood, shadow: true, reach: 1 },
  { id: 'cellar_hatch', build: cellarHatch, shadow: true, reach: 0.9 },
  { id: 'trough', build: troughStone, reach: 0.5 },
  { id: 'pipe_x', build: pipeX, wall: true, reach: 1 },
  { id: 'pipe_y', build: pipeY, wall: true, reach: 1 },
  { id: 'pipe_joint', build: pipeJoint, wall: true, reach: 0.5 },
  { id: 'gas_box', build: gasBox, reach: 0.8 },
  { id: 'cable', build: cableSpan, wall: true, reach: 0.8 },
  { id: 'sill_box', build: sillBox, wall: true, reach: 0.6 },
  { id: 'food_box', build: foodBox, wall: true, shadow: true, reach: 1 },
  { id: 'washing', build: washing, wall: true, shadow: true, reach: 1 },
  { id: 'bicycle', build: bicycle, shadow: true, reach: 0.5 },
  { id: 'cat', build: catCorner, reach: 0.5 },
  { id: 'tyre', build: tyreBed, reach: 0.6 },
  { id: 'carpet', build: carpetFrame, shadow: true, reach: 0.9 },
  { id: 'fence', build: lawnFence, reach: 0.8 },
  { id: 'swing', build: swing, shadow: true, reach: 1.1 },
  { id: 'slide', build: slide, shadow: true, reach: 1.1 },
  { id: 'sandbox', build: sandbox, shadow: true, reach: 1.1 },
  { id: 'spring', build: springHorse, reach: 0.7 },
  { id: 'carousel', build: carousel, shadow: true, reach: 0.9 },
  { id: 'bench', build: furniture('bench_bn5'), shadow: true, reach: 0.7 },
  { id: 'urn', build: furniture('bin_u1'), reach: 0.5 },
  { id: 'weed_a', build: weedGrass, reach: 0.4 },
  { id: 'weed_b', build: weedLeaf, reach: 0.4 },
  { id: 'stain', build: stainGround, reach: 0.6, water: true, order: 105.2 },
  { id: 'streak', build: stainWall, reach: 0.6, water: true, order: 105.3 },
];

/** Model index by id. */
export const Y = Object.freeze(Object.fromEntries(YARD_MODELS.map((m, k) => [m.id, k])));

/** @returns {import('../geom/meshbuf.js').MeshData[]} in catalogue order */
export function buildYardModels() {
  return YARD_MODELS.map((def) => {
    const b = new Builder();
    def.build(b);
    return b.finish();
  });
}
