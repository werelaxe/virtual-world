/**
 * Fountain House: the cast-iron fence on the Fontanka and its gate with the gilded arms (I. Corsini, 1838): a granite
 * plinth, piers with cast panels and gilded finials, panels of bell flowers, ovals and scrolls with a wreath in the
 * middle; over the gate two lions with the shield under a crown. Measured on PastVu 599243 and 306427. Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { FENCE, GATE, len } from './plan.js';
import { rampant } from './ornament.js';

const DEG = Math.PI / 180;
/** A cast bar of three sides along points of the plane z = 0: seen from the street and from the court alike. */
function bar(g, pts, w = 0.026) {
  const n = pts.length, R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * w * 0.5, ny = ((b[0] - a[0]) / l) * w * 0.5, p = pts[i];
    R.push([[p[0] + nx, p[1] + ny, 0], [p[0], p[1], w * 0.6], [p[0] - nx, p[1] - ny, 0], [p[0], p[1], -w * 0.6]]);
  }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 4; j++) {
    const a = R[i], b = R[i + 1], q = (j + 1) % 4;
    g.quad(a[q], b[q], b[j], a[j]);
  }
}
/** The same as a flat piece with a front and a back, half as dear: the small castings of the panels. */
function flat(g, pts, w = 0.026) {
  const n = pts.length, R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * w * 0.5, ny = ((b[0] - a[0]) / l) * w * 0.5, p = pts[i];
    R.push([[p[0] + nx, p[1] + ny, 0], [p[0] - nx, p[1] - ny, 0]]);
  }
  for (let i = 0; i + 1 < n; i++) {
    const a = R[i], b = R[i + 1];
    g.quad(a[1], b[1], b[0], a[0]);
    g.quad(b[1], a[1], a[0], b[0]);
  }
}
const curl = (x, y, r, a0, turns, n = 7, r1 = 0.25) => Array.from({ length: n + 1 }, (_, i, t = i / n, a = (a0 + turns * 360 * t) * DEG, q = r * (1 - (1 - r1) * t)) => [x + q * Math.cos(a), y + q * Math.sin(a)]);

/**
 * One period of the panel (`p` = 0.35 m wide), the origin on the bottom rail, `h` to the top rail: a frieze of scrolls, spears,
 * the row of touching circles with a flower where they meet, thin uprights with bells hanging between them, the leaf band.
 */
function cell(g, M, h, p) {
  g.mat(M.iron);
  const cy = h * 0.5, r = p * 0.475, w = 0.042;
  for (const s of [-1, 1]) {
    flat(g, curl(s * p * 0.25, 0.09, 0.075, s < 0 ? 20 : 160, s * -1.0, 6), 0.046);
    flat(g, curl(s * p * 0.16, cy - 0.33, 0.06, s < 0 ? 90 : 90, s * 0.7, 4), 0.046);
    g.box({ w, h: h * 0.42, d: w, x: s * p * 0.25, y: cy + 0.12, open: 'tb' });
    flat(g, curl(s * p * 0.25, h - 0.08, 0.075, s < 0 ? -20 : 200, s * 0.9, 5), 0.05);
  }
  flat(g, Array.from({ length: 13 }, (_, i, a = (i / 12) * 2 * Math.PI) => [r * Math.sin(a), cy + r * Math.cos(a)]), 0.052);
  // the spears of the foot, a tall one and a short one
  for (const [x, t] of [[0, 0.76], [p / 2, 0.64]]) {
    g.box({ w: 0.046, h: t - 0.26, d: 0.04, x, y: 0.16, open: 'tb' });
    flat(g, [[x, t - 0.12], [x, t - 0.06]], 0.085);
    g.lathe({ profile: [[0.026, t - 0.1], [0.036, t - 0.06], [0, t + 0.05]], segments: 4, capBottom: false, x });
  }
  // bells: hanging between the uprights, and where two circles meet
  g.push().at(0, h * 0.77, 0).lathe({ profile: [[0.08, 0], [0.05, 0.06], [0.042, 0.18], [0.014, 0.24]], segments: 5, capTop: false }).pop();
  flat(g, [[0, h * 0.77], [0.025, h * 0.75], [-0.015, h * 0.725], [0, h * 0.7]], 0.022);
  g.push().at(p / 2, cy, 0).lathe({ profile: [[0.014, -0.13], [0.066, -0.055], [0.026, 0], [0.066, 0.055], [0.014, 0.13]], segments: 4, capTop: false, capBottom: false }).pop();
  flat(g, curl(p / 2, h * 0.66, 0.07, 60, 0.75, 5), 0.05);
  g.mat(M.gold).push().at(0, h + 0.04, 0);
  g.lathe({ profile: [[0.012, 0], [0.034, 0.08], [0.012, 0.15], [0, 0.29]], segments: 4, capBottom: false });
  g.pop();
}

/** The laurel wreath in the middle of a panel, open at the top, with a shell in it. */
function wreath(g, M) {
  g.mat(M.ironLight);
  if (g.mid) return void flat(g, Array.from({ length: 9 }, (_, i, a = (35 + (i * 290) / 8) * DEG) => [0.36 * Math.sin(a), 0.36 * Math.cos(a)]), 0.13);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = (178 - i * 16.5) * DEG, r = 0.36, b = a - 0.32, w = 0.09 - i * 0.004;
    for (const t of [-1, 0, 1]) {
      const q = r + t * 0.1;
      flat(g, [[s * r * Math.sin(a), r * Math.cos(a)], [s * (r + t * 0.06) * Math.sin(a - 0.16), (r + t * 0.06) * Math.cos(a - 0.16)], [s * q * Math.sin(b), q * Math.cos(b)]], w);
    }
  }
  for (const a of [30, 60, 90, 120, 150]) flat(g, [[0, 0.02], [0.13 * Math.cos(a * DEG), 0.02 + 0.13 * Math.sin(a * DEG)], [0.24 * Math.cos(a * DEG), 0.02 + 0.24 * Math.sin(a * DEG)]], 0.06);
  flat(g, [[0, -0.34], [0, 0.44]], 0.045);
  for (const s of [-1, 1]) flat(g, curl(s * 0.1, -0.1, 0.1, s < 0 ? 0 : 180, s * 1.0, 6), 0.04);
}

/** A pier: foot and head mouldings, a sunk panel with scrolls on both faces, a gilded vase on top. */
function pier(g, M, w, y0, y1, vase = true) {
  g.mat(M.ironLight);
  const h = y1 - y0;
  if (g.far) return void g.box({ w, h, d: w, y: y0, open: 'b' });
  g.box({ w: w + 0.12, h: 0.16, d: w + 0.12, y: y0, open: 'b' });
  g.box({ w, h: h - 0.16, d: w, y: y0 + 0.14, open: 'b' });
  g.box({ w: w + 0.1, h: 0.08, d: w + 0.1, y: y1 - 0.32 });
  g.box({ w: w + 0.16, h: 0.14, d: w + 0.16, y: y1 - 0.14 });
  if (g.near) {
    g.mat(M.iron);
    for (const a of [0, 180]) {
      g.push().rotY(a).at(0, 0, w / 2 + 0.012);
      const q = w * 0.38, b = y0 + 0.36, t = y1 - 0.48;
      bar(g, [[-q, b], [-q, t], [q, t], [q, b], [-q, b]], 0.03);
      for (const s of [-1, 1]) {
        bar(g, curl(s * q * 0.45, t - q * 0.6, q * 0.42, s < 0 ? 0 : 180, s * 1.1, 7), 0.035);
        bar(g, curl(s * q * 0.45, b + q * 0.6, q * 0.42, s < 0 ? 0 : 180, s * -1.1, 7), 0.035);
        bar(g, [[s * q * 0.1, b + q * 1.1], [s * q * 0.62, (b + t) / 2], [s * q * 0.1, t - q * 1.1]], 0.045);
      }
      bar(g, [[0, b + 0.1], [0, t - 0.1]], 0.05);
      g.pop();
    }
  }
  if (!vase) return;
  g.mat(M.gold).push().at(0, y1, 0);
  g.lathe({ profile: g.near ? [[0.13, 0], [0.13, 0.04], [0.05, 0.08], [0.045, 0.16], [0.11, 0.24], [0.13, 0.33], [0.14, 0.35], [0.05, 0.38], [0.055, 0.45], [0.075, 0.48], [0.02, 0.54], [0, 0.66]] : [[0.12, 0], [0.05, 0.12], [0.14, 0.34], [0, 0.62]], segments: g.seg(9, 5, 3) });
  g.pop();
}

/** The crown line of the arch over the opening at `x`. */
const archY = (x) => 3.42 + 0.66 * (1 - (x / GATE.half) ** 2);

/** One leaf of the gate from its hinge at x = 0 to the middle of the opening; its head follows the arch. */
function leafOf(g, M) {
  const w = GATE.half - 0.02, top = (x) => archY(GATE.half - x) - 0.09;
  g.mat(M.iron);
  g.box({ w: 0.07, h: top(0) - 0.05, d: 0.07, x: 0.035, y: 0.05 }).box({ w: 0.06, h: top(w) - 0.05, d: 0.06, x: w - 0.03, y: 0.05 });
  bar(g, Array.from({ length: 7 }, (_, i) => [(w * i) / 6, top((w * i) / 6)]), 0.06);
  for (const y of [0.08, 0.92, 1.12]) g.box({ w, h: 0.05, d: 0.05, x: w / 2, y });
  if (!g.near) {
    for (let i = 1; i < 6; i++) g.box({ w: 0.05, h: top((w * i) / 6) - 0.1, d: 0.02, x: (w * i) / 6, y: 0.1, open: 'tblr' });
    return;
  }
  // the lower field: a flower of scrolls; the upper one: two stems that swing up with scrolls and leaves on both sides
  const c = w / 2;
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    bar(g, curl(c + s * 0.42, 0.52 + t * 0.19, 0.19, s < 0 ? 0 : 180, s * t * -1.3, 11), 0.032);
    bar(g, [[c, 0.52], [c + s * 0.2, 0.52 + t * 0.12], [c + s * 0.26, 0.52 + t * 0.34]], 0.04);
    bar(g, curl(c + s * 0.76, 0.52 + t * 0.22, 0.12, s < 0 ? 180 : 0, s * t * 1.1, 8), 0.028);
  }
  const rows = [1.42, 1.86, 2.3, 2.74, 3.16];
  rows.forEach((y, i) => {
    const r = 0.2, f = i % 2 ? -1 : 1;
    for (const s of [-1, 1]) {
      bar(g, curl(c + s * 0.22, y, r, s < 0 ? 0 : 180, s * f * 1.35, 12), 0.032);
      bar(g, curl(c + s * 0.64, y + 0.1 * f, r * 0.95, s < 0 ? 180 : 0, s * f * 1.35, 12), 0.032);
      bar(g, [[c + s * 0.43, y - 0.2], [c + s * 0.47, y], [c + s * 0.4, y + 0.22]], 0.045);
      bar(g, [[c + s * 0.8, y - 0.22], [c + s * 0.7, y - 0.12], [c + s * 0.56, y - 0.16]], 0.04);
      bar(g, [[c, y - 0.2], [c + s * 0.09, y - 0.08], [c + s * 0.05, y + 0.06]], 0.035);
    }
    bar(g, [[c, y - 0.24], [c, y + 0.2]], 0.03);
  });
  bar(g, curl(w - 0.3, 3.55, 0.16, 0, 1.2, 10), 0.03);
  g.mat(M.gold);
  for (const y of [0.52, 2.08, 2.96]) g.push().at(c, y, 0).scale(1, 1.3, 0.5).ball({ r: 0.06, segments: 6, rings: 4 }).pop();
}

/** The openwork over the arch: stems, scrolls and leaves under a stepped outline, the arms in the middle. */
function crest(g, M) {
  const { half } = GATE;
  const arch = (d, n) => Array.from({ length: n + 1 }, (_, i, t = -half + (2 * half * i) / n) => [t, archY(t) + d]);
  g.mat(M.iron);
  bar(g, arch(0, g.seg(16, 6)), 0.08);
  bar(g, arch(0.12, g.seg(16, 6)), 0.05);
  const edge = [[1.86, 3.62], [1.74, 4.1], [1.46, 4.4], [1.3, 4.8], [1.0, 5.2], [0.8, 5.2]];
  if (!g.near) {
    for (const s of [-1, 1]) {
      bar(g, edge.map(([x, y]) => [s * x, y]), 0.1);
      bar(g, [[s * 1.3, 3.9], [s * 0.95, 4.4], [s * 0.55, 5.2]], 0.12);
      bar(g, [[s * 0.8, 4.0], [s * 0.5, 4.5]], 0.12);
      g.mat(M.gold).box({ w: 0.3, h: 0.95, d: 0.2, x: s * 0.62, y: 4.25 }).mat(M.iron);
    }
  } else {
    // the field is filled with scrolls standing as close as in the photographs (PastVu 721540, 157293): rows that follow
    // the arch, each scroll with leaves, the outer ones breaking the outline
    const outer = (y) => { for (let i = 0; i + 1 < edge.length - 1; i++) if (y <= edge[i + 1][1]) { const [p, q] = [edge[i], edge[i + 1]]; return p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]); } return 0.8; };
    const C = [];
    for (let row = 0; row < 6; row++) {
      const n = 8 - row;
      for (let i = 0; i < n; i++) {
        const x = 0.3 + (row % 2) * 0.13 + i * 0.245, y = archY(Math.min(x, half)) + 0.27 + row * 0.225;
        if (y > 5.24 || x > outer(Math.max(y, edge[0][1])) - 0.02) continue;
        C.push([x, y, 0.125 - 0.006 * row, row, i, x > outer(y) - 0.25]);
      }
    }
    for (const s of [-1, 1]) {
      g.mat(M.iron);
      bar(g, [[s * 1.84, 3.62], [s * 1.66, 4.0], [s * 1.42, 4.28], [s * 1.26, 4.62], [s * 1.04, 4.96], [s * 0.72, 5.2]], 0.075);
      bar(g, [[s * 1.5, 3.74], [s * 1.24, 4.0], [s * 0.98, 4.12], [s * 0.86, 4.42], [s * 0.6, 4.4]], 0.07);
      for (const [x, y, r, row, i, rim] of C) {
        const odd = (row + i) % 2 ? 1 : -1, a = odd > 0 ? 210 : 30;
        bar(g, curl(s * x, y, r, s < 0 ? a : 180 - a, (s < 0 ? 1.15 : -1.15) * odd, 9, 0.3), 0.062);
        const out = Math.atan2(y - 3.3, x) - odd * 0.5;
        for (const d of rim ? [-0.55, 0.1, 0.75] : [0]) {
          const c = Math.cos(out + d), q = Math.sin(out + d), t = rim ? 1.25 : 1;
          bar(g, [[s * (x + r * 0.7 * c), y + r * 0.7 * q], [s * (x + (r + 0.05 * t) * c - 0.03 * q), y + (r + 0.05 * t) * q], [s * (x + (r + 0.13 * t) * Math.cos(out + d + 0.3)), y + (r + 0.13 * t) * Math.sin(out + d + 0.3)]], 0.095);
        }
      }
      g.mat(M.gold).push().at(s * 0.12, 4.2, 0).scale(0.72, 0.78, 0.6);
      rampant(g, s);
      g.pop();
    }
  }
  // the shield, the crown, the helmet with its plumes
  g.mat(M.gold).box({ w: 0.54, h: 0.84, d: 0.1, y: 4.26 });
  g.mat(M.ironLight).box({ w: 0.76, h: 0.09, d: 0.2, y: 5.08 });
  g.mat(M.gold);
  for (const a of g.near ? [0, 180] : [0]) {
    g.push().rotY(a).at(0, 4.68, 0.05).scale(0.19, 0.27, 0.06);
    g.ball({ r: 1, segments: g.seg(12, 6), rings: g.seg(6, 4) });
    g.pop();
  }
  g.lathe({ profile: [[0.17, 5.2], [0.16, 5.28], [0.24, 5.42], [0.17, 5.45], [0, 5.45]], segments: g.seg(12, 5) });
  if (!g.near) return;
  for (let i = 0; i < 9; i++) g.ball({ r: 0.03, x: 0.23 * Math.sin(i * 40 * DEG), y: 5.45, z: 0.23 * Math.cos(i * 40 * DEG), segments: 5, rings: 3 });
  g.push().at(0, 5.58, 0).scale(0.11, 0.15, 0.12).ball({ r: 1, segments: 8, rings: 5 }).pop();
  for (const a of [40, 65, 90, 115, 140]) bar(g, [[0, 5.68], [0.12 * Math.cos(a * DEG), 5.7 + 0.12 * Math.sin(a * DEG)], [0.26 * Math.cos(a * DEG), 5.7 + 0.28 * Math.sin(a * DEG)]], 0.055);
}

function gate(g, M) {
  const { half, pier: pw, z } = GATE, px = half + pw / 2;
  g.push().at(0, 0, z);
  for (const s of [-1, 1]) {
    g.push().at(s * px, 0, 0);
    g.mat(M.granite).box({ w: pw + 0.16, h: FENCE.plinth + 0.12, d: pw + 0.3, x: s * 0.08, y: -0.2, open: 'b' });
    pier(g, M, pw, FENCE.plinth - 0.08, 4.12, false);
    // the hood of the cap: four curved sides under a knob, a scroll on each face
    if (!g.far) {
      g.mat(M.ironLight).push().rotY(45);
      g.lathe({ profile: [[0.72, 4.08], [0.66, 4.12], [0.5, 4.16], [0.36, 4.3], [0.3, 4.4], [0, 4.44]], sides: 4 });
      g.pop();
      if (g.near) for (const a of [0, 180]) {
        // a shell on the brow, a curl at each end of it
        g.push().rotY(a).at(0, 4.14, 0.4);
        for (let i = 0; i < 7; i++) {
          const t = (15 + i * 25) * DEG;
          bar(g, [[0.05 * Math.cos(t), 0], [0.16 * Math.cos(t), 0.16 * Math.sin(t)], [0.24 * Math.cos(t), 0.26 * Math.sin(t)]], 0.075);
        }
        for (const q of [-1, 1]) bar(g, curl(q * 0.4, 0.02, 0.1, q < 0 ? 20 : 160, q * -1.1, 8), 0.05);
        g.pop();
      }
    }
    g.pop();
  }
  if (g.far) {
    g.mat(M.iron).quad([-half, 3.5, 0], [half, 3.5, 0], [0.5, 5.6, 0], [-0.5, 5.6, 0]);
    g.quad([half, 3.5, -0.02], [-half, 3.5, -0.02], [-0.5, 5.6, -0.02], [0.5, 5.6, -0.02]);
    g.pop();
    return;
  }
  // the northern leaf is shut, the southern one stands open into the court
  g.push().at(-half, 0, 0);
  leafOf(g, M);
  g.pop();
  g.push().at(half, 0, 0).rotY(180 - 74);
  leafOf(g, M);
  g.pop();
  crest(g, M);
  g.pop();
}

export function fence(g, k, M) {
  const { plinth, rail, pier: top, bay } = FENCE;
  for (const path of [FENCE.north, FENCE.south]) {
    const south = path === FENCE.south;
    for (let i = 0; i + 1 < path.length; i++) {
      const L = len(path[i], path[i + 1]), n = Math.max(1, Math.round(L / bay)), b = L / n;
      onRun(g, path[i], path[i + 1], () => {
        g.mat(M.granite);
        if (g.far) {
          g.box({ w: L, h: plinth, d: 0.5, x: L / 2, open: 'blrk' });
          for (let j = 0; j <= n; j++) g.mat(M.iron).box({ w: 0.4, h: top + 0.3 - plinth, d: 0.3, x: j * b, y: plinth, open: 'bk' });
          return;
        }
        g.box({ w: L + 0.1, h: plinth + 0.2, d: 0.56, x: L / 2, y: -0.3, open: 'bt' });
        g.sweep({ path: [[-0.06, 0.28], [L + 0.06, 0.28]], y: plinth - 0.18, profile: [[0, 0], [0.06, 0.05], [0.06, 0.14], [0, 0.18]], caps: false });
        g.sweep({ path: [[L + 0.06, -0.28], [-0.06, -0.28]], y: plinth - 0.18, profile: [[0, 0], [0.06, 0.05], [0.06, 0.14], [0, 0.18]], caps: false });
        g.box({ w: L + 0.12, h: 0.04, d: 0.58, x: L / 2, y: plinth - 0.04, open: 'blr' });
        const post = g.part((p) => pier(p, M, 0.4, plinth, top)), last = path[i + 2] === undefined;
        for (let j = 0; j <= n; j++) {
          if (south ? (last && j === n) || (i === 0 && j === 0) || (i > 0 && j === 0) : (last && j === n) || (i > 0 && j === 0)) continue;
          g.put(post, j * b, 0, 0);
        }
        const x0 = 0.2, w = b - 0.4, y0 = plinth + 0.08, h = rail - y0;
        const panel = g.part((p) => {
          p.mat(M.iron);
          for (const y of [y0 - 0.02, y0 + 0.16, rail - 0.18, rail - 0.02]) p.box({ w, h: 0.045, d: 0.05, x: x0 + w / 2, y, open: 'lr' });
          const m = p.near ? Math.round(w / 0.35) : Math.round(w / 0.5), pitch = w / m;
          if (p.near) {
            const u = p.part((q) => cell(q, M, h, pitch));
            for (let j = 0; j < m; j++) p.put(u, x0 + (j + 0.5) * pitch, y0, 0);
          } else for (let j = 0; j < m; j++) p.box({ w: 0.07, h: rail - y0 + 0.3, d: 0.03, x: x0 + (j + 0.5) * pitch, y: y0, open: 'tblr' });
          p.push().at(x0 + w / 2, y0 + h * 0.5, 0.03);
          wreath(p, M);
          p.pop();
        });
        for (let j = 0; j < n; j++) g.put(panel, j * b, 0, 0);
      });
    }
  }
  gate(g, M);
}
