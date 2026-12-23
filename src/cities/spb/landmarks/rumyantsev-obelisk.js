/**
 * Румянцевский обелиск «Румянцова победамъ» (V. Brenna, 1799; on the Field of Mars until 1818, here since then) in
 * the Rumyantsev Garden on the University Embankment. Dossier docs/style/landmarks.md §4.2: ≈ 21 m; a grey granite
 * obelisk on a pedestal of pink and white stone, topped by a bronze eagle on a ball.
 *
 * Read off a photograph (Commons, «Румянцевский обелиск..JPG», from the Neva side) with the whole height as the measure:
 * three low steps; a pedestal of pale weathered blocks that steps in towards the top; on its front a black plaque with the
 * gilt inscription «РУМЯНЦОВА ПОБѢДАМЪ», a bronze wreath with two laurel branches over it, and at either side a block with
 * arms in relief that carries a bronze garland; the obelisk, a needle 1.4 m wide at the foot and 0.72 m at the shoulders,
 * stands on four blocks at its corners, and one sees through between them; the ball and the eagle are gilt, the wings half
 * open and hanging. No railing stands round it. Not seen from behind [E]: the back repeats the front without the plaque.
 *
 * Origin = the OSM memorial node (planar −1297.0, −64.6) on the garden ground; +z = 150° (towards the Neva, where
 * the inscription faces). The generic memorial prop on the node is cleared.
 */
import { Finish, plate } from '../../../world/landmark/kit/beast/mesh.js';
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import eagleFar from './eagles/rumyantsev-eagle.far.js';

/** The steps `[width, height]` and the courses of the pedestal `[width, height, bevel of the upper edge]`, from the ground up. */
const STEPS = [[5.9, 0.22], [5.1, 0.22], [4.4, 0.22]];
const COURSES = [[3.2, 0.78, 0], [3.2, 0.74, 0.04], [3.0, 0.43, 0.04], [2.76, 0.3, 0.16], [2.3, 2.34, 0], [2.14, 0.51, 0], [2.0, 0.38, 0], [1.86, 0.34, 0]];
const PED0 = STEPS.reduce((y, [, h]) => y + h, 0);
const DIE = PED0 + 0.78 + 0.74 + 0.43 + 0.3; // the foot of the die with the plaque
const PED1 = PED0 + COURSES.reduce((y, [, h]) => y + h, 0);
const OB0 = PED1 + 0.32;
const OB1 = OB0 + 12.2;
const TIP = OB1 + 0.62;
const W = 1.15; // half the width of the die

export const meta = {
  id: 'rumyantsev-obelisk',
  name: 'Румянцевский обелиск',
  replaces: [],
  at: { e: -1297.0, n: -64.6 },
  facing: 150,
  ground: 'curb',
  radius: 5,
  height: 21.1,
  clear: [{ x: 0, z: 0, r: 4.5, props: true }],
  flood: { color: '#FFE4C4', strength: 1.2 },
  studio: { detail: [0, 4, 0, 12, 20, 8] },
};

/** The eagle, carved offline after photographs (scripts/beasts/eagles.js); the kit's bird stands in without the file. */
export const sculpts = (q) => sculptFiles('rumyantsev-eagle', q, (name) => new URL(`./eagles/${name}.vws`, import.meta.url));

const square = (w, y) => [[w / 2, y, w / 2], [w / 2, y, -w / 2], [-w / 2, y, -w / 2], [-w / 2, y, w / 2]];

export function build(k, env) {
  const g = k.geo(env);
  const { KIND } = k;
  const pale = [k.mat(KIND.stone, '#A79C8F', { param: 1 }), k.mat(KIND.stone, '#9C9185', { param: 1 }), k.mat(KIND.stone, '#B0A599', { param: 1 })];
  const step = k.mat(KIND.stone, '#918880', { param: 1 });
  const grey = k.mat(KIND.stone, '#84847F', { param: 3 });
  const bronze = k.M.bronze;
  g.flood(1.2);

  /* ------------------------------------------------------------------ steps and pedestal */
  let y = 0;
  for (const [w, h] of STEPS) {
    g.mat(step).box({ w, h, d: w, y, open: 'b' });
    y += h;
  }
  COURSES.forEach(([w, h, b], i) => {
    g.mat(pale[i % 3]);
    if (g.far) {
      if (i !== 1 && i !== 3) g.box({ w, h: i === 0 ? h + COURSES[1][1] : i === 2 ? h + COURSES[3][1] : h, d: w, y, open: 'b' });
    } else if (b) {
      g.box({ w, h: h - b, d: w, y, open: 'bt' });
      g.loft({ rings: [square(w, y + h - b), square(w - 2 * b, y + h)], closed: true });
      g.box({ w: w - 2 * b, h: 0.001, d: w - 2 * b, y: y + h - 0.001, open: 'b' });
    } else if (g.near) {
      // two or three blocks to a side, a true joint between them
      const n = i === 1 || i === 4 ? 2 : 3, J = 0.008, bw = w / n;
      const rows = i === 4 ? 3 : 1;
      for (let r = 0; r < rows; r++) for (let q = 0; q < n * n; q++) {
        const c = q % n, d = (q - c) / n;
        if (c > 0 && c < n - 1 && d > 0 && d < n - 1) continue;
        g.mat(pale[(i + r + c * 2 + d) % 3]).box({ w: bw - J, h: h / rows - J, d: bw - J, x: -w / 2 + bw * (c + 0.5), y: y + (h / rows) * r, z: -w / 2 + bw * (d + 0.5) });
      }
      g.mat(step).box({ w: w - 0.05, h, d: w - 0.05, y, open: 'b' });
    } else g.box({ w, h, d: w, y, open: 'b' });
    y += h;
  });
  // the four blocks the obelisk stands on, daylight between them
  g.mat(grey);
  if (g.far) g.box({ w: 1.4, h: OB0 - PED1, d: 1.4, y: PED1, open: 'bt' });
  else for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.box({ w: 0.52, h: OB0 - PED1, d: 0.52, x: sx * 0.5, y: PED1, z: sz * 0.5 });

  /* ------------------------------------------------------------------ the obelisk */
  g.loft({ rings: [square(1.4, OB0), square(0.72, OB1), square(0.05, TIP)], closed: true });
  g.box({ w: 1.4, h: 0.001, d: 1.4, y: OB0 });

  /* ------------------------------------------------------------------ the ball and the eagle */
  g.mat(k.M.gold).flood(1.2);
  g.ball({ r: 0.29, y: TIP + 0.24, segments: g.seg(22, 8, 5), rings: g.seg(12, 6, 3) });
  g.push().at(0, TIP + 0.51, 0);
  if (!drawSculpt(g, env, 'rumyantsev-eagle', { far: eagleFar })) g.eagle({ h: 0.86, heads: 1, spread: 0.8, wings: 'half', detail: 'medium' });
  g.pop();

  /* ------------------------------------------------------------------ plaque, wreath, arms, garlands */
  if (!g.far) {
    for (const s of [1, -1]) {
      g.push().rotY(s > 0 ? 0 : 180);
      // the blocks with arms at the corners of the die, over the edge to the sides too
      for (const e of [-1, 1]) {
        g.mat(pale[2]).flood(1.2).box({ w: 0.68, h: 0.86, d: 0.68, x: e * (W + 0.1 - 0.34), y: DIE + 0.98, z: W + 0.1 - 0.34 });
        if (g.near) arms(g, k, e);
      }
      if (s > 0) {
        g.mat(k.mat(KIND.polished, '#1C1B1A')).flood(0.8).box({ w: 1.18, h: 1.7, d: 0.07, y: DIE + 0.14, z: W + 0.02 });
        if (g.near) g.text({ text: 'РУМЯНЦОВА\n\nПОБѢДАМЪ', x: 0, y: DIE + 1.02, z: W + 0.062, h: 0.2, w: 1.08, mat: k.M.gold, font: 'serif' });
      }
      if (g.near) laurels(g, bronze);
      g.pop();
    }
  }
  return g;
}

/** A helmet over a shield and crossed blades in relief on the front of a corner block, and the garland that hangs from it. */
function arms(g, k, e) {
  const x = e * (W + 0.1 - 0.34), z = W + 0.1, y = DIE + 0.98;
  g.push().at(x, y, z);
  for (const s of [-1, 1]) g.box({ w: 0.05, h: 0.78, d: 0.03, y: 0.04, z: 0.015, x: s * 0.27 });
  g.push().at(0, 0.4, 0.01).rotZ(38).box({ w: 0.05, h: 0.74, d: 0.05, y: -0.37 }).pop();
  g.push().at(0, 0.4, 0.01).rotZ(-38).box({ w: 0.05, h: 0.74, d: 0.05, y: -0.37 }).pop();
  g.push().at(0, 0.33, 0).rotX(90).scale(0.8, 1, 1);
  g.lathe({ profile: [[0.24, 0], [0.24, 0.05], [0.19, 0.07], [0.06, 0.09], [0.05, 0.13], [0, 0.14]], segments: 20 });
  g.pop();
  g.push().at(0, 0.58, 0.02).scale(0.8, 1, 0.7);
  g.lathe({ profile: [[0.17, 0], [0.15, 0.03], [0.14, 0.1], [0.09, 0.18], [0, 0.21]], segments: 16 });
  g.pop();
  g.pop();
  g.mat(k.M.bronze);
  const a = [x - 0.27, y + 0.02, z - 0.04], b = [x + 0.27, y + 0.02, z - 0.04];
  g.tube({ path: Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return [x + 0.27 * t, y + 0.02 - 0.34 * (1 - t * t), z - 0.02]; }), radii: Array.from({ length: 9 }, (_, i) => 0.03 + 0.035 * Math.sin((i / 8) * Math.PI)), segments: 7 });
  for (const p of [a, b]) g.box({ w: 0.07, h: 0.34, d: 0.05, x: p[0], y: p[1] - 0.36, z: p[2] + 0.02 });
}

/** The bronze wreath over the plaque with a laurel branch lying out to either side. */
function laurels(g, bronze) {
  const F = new Finish(g, 1, true), y = DIE + 2.14, z = W + 0.05;
  g.mat(bronze).flood(1);
  g.push().at(0, y, z).rotX(90).torus({ R: 0.33, r: 0.055, segments: 28, tube: 6 }).pop();
  const leaf = (p, a, l) => plate(g, F, p, [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, p[2] + 0.03], { w: l * 0.42, side: [-Math.sin(a), Math.cos(a), 0], out: [0, 0, 1], n: 2, rib: 0.012, bow: 0.02, root: 0.4 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    for (const o of [-0.45, 0.45]) leaf([Math.cos(a) * 0.33, y + Math.sin(a) * 0.33, z + 0.045], a + Math.PI / 2 + o, 0.15);
  }
  for (const s of [-1, 1]) {
    const at = (t) => [s * (0.3 + 0.72 * t), y - 0.2 + 0.16 * Math.sin(t * 2.6), z + 0.02];
    g.tube({ path: [0, 0.25, 0.5, 0.75, 1].map(at), r: 0.018, segments: 5 });
    for (let i = 0; i < 9; i++) for (const o of [-0.7, 0.7]) leaf(at(i / 9), (s > 0 ? 0 : Math.PI) + s * (0.25 - i * 0.06) + o, 0.2);
  }
}

export function collision(c) {
  let y = 0;
  for (const [w, h] of STEPS) {
    c.box({ x: 0, z: 0, w, d: w, y0: y, y1: y + h });
    y += h;
  }
  c.box({ x: 0, z: 0, w: COURSES[0][0], d: COURSES[0][0], y0: PED0, y1: DIE });
  c.box({ x: 0, z: 0, w: 2 * W + 0.2, d: 2 * W + 0.2, y0: DIE, y1: OB1 });
}
