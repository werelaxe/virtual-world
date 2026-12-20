/**
 * Летний сад: the Neva fence (Yuri Felten with Pyotr Yegorov, 1770–1784) and the white marble statues along the
 * alleys. Dossier: docs/style/landmarks.md §3.16. The Summer Palace, the Krylov monument and the porphyry vase
 * are their own models; the trees, hedges, trellises and fountains belong to the vegetation and props layers.
 *
 * Local frame: origin = the middle of the mapped fence line, +z = azimuth 335.7° (the fence's outer face,
 * towards the Neva; the dossier rounds it to 340°), so the fence lies on z = 0 from the Fontanka end (−x) to the
 * Swan Canal end (+x), and the garden is at −z.
 *
 * The fence [M for its line and gates, S:W for the counts]: 236 m, 36 columns of pink-grey granite (5 m to the
 * cap) on a pink granite plinth, topped alternately by a tall vase and a squat urn; 32 sections of square iron
 * pickets 0.14 m apart with gilded spearheads, a band two-thirds up, a gilded rosette in a square frame in the
 * middle of each section and a gilded running ornament under the top rail; three gates (the middle one on the
 * main alley), denser and gilded. Black and gold, nothing else.
 *
 * The statues [M]: the 91 mapped artworks inside the garden, white copies on grey pedestals: statues, busts on
 * herms and four groups; each faces its alley (the partner across the alley, else the nearest long alley).
 */
import { pedestal } from '../../../world/landmark/ext/east-gardens/common.js';

const L = 117.99; // half the length of the fence
const GATES = [{ x: -28.95, w: 4.5 }, { x: 17.7, w: 6.2, main: true }, { x: 64.24, w: 4.5 }];
const PLINTH = 0.8, COL_H = 5.0, PICKET_TOP = 4.45;
/** The statues: [x, z, kind ('s' statue, 'b' bust, 'g' group), female, yaw]. */
const STATUES = [[34.4,-234.3,'s',0,90],[40.6,-233.8,'s',1,-90],[33.1,-212.7,'b',0,90],[38.8,-212.1,'b',1,-90],[-68.3,-196.0,'s',0,90],[-54.7,-194.7,'b',1,90],[31.4,-193.5,'s',1,90],[36.8,-193.1,'s',1,-90],[-32.5,-192.5,'b',1,90],[-9.4,-190.9,'b',1,-90],[26.0,-189.8,'b',1,-90],[-69.2,-187.9,'s',0,90],[-55.8,-187.5,'b',0,90],[43.7,-186.8,'b',1,-90],[-33.1,-186.2,'b',0,90],[59.2,-185.1,'b',1,90],[-10.1,-184.6,'b',1,-90],[76.2,-184.2,'s',1,-90],[86.2,-183.2,'s',1,-90],[43.2,-181.3,'b',0,-90],[25.5,-180.9,'b',0,-90],[58.8,-180.3,'b',1,90],[75.4,-178.7,'s',1,-90],[85.5,-178.1,'s',1,-90],[30.4,-176.7,'s',1,90],[35.5,-176.3,'s',1,-90],[29.1,-162.4,'b',0,90],[34.4,-162.0,'b',1,-90],[74.2,-161.1,'b',1,90],[83.8,-160.5,'b',1,-90],[101.3,-154.5,'g',0,-90],[27.6,-147.4,'s',1,90],[33.1,-146.9,'s',1,-90],[72.0,-137.8,'s',1,-90],[71.6,-132.7,'s',1,-90],[26.1,-131.3,'s',1,90],[31.3,-130.8,'s',1,-90],[24.9,-118.4,'b',1,90],[30.3,-117.8,'b',1,-90],[97.8,-112.2,'g',0,-90],[69.3,-109.1,'b',1,90],[23.8,-104.8,'s',0,90],[29.1,-104.2,'s',1,-90],[14.2,-96.6,'s',1,90],[96.2,-96.5,'b',0,-90],[37.0,-94.1,'b',1,-90],[87.8,-93.5,'b',0,-90],[103.6,-92.3,'b',0,-90],[67.7,-92.0,'s',1,90],[13.6,-91.5,'s',1,90],[36.8,-89.7,'b',1,-90],[67.7,-86.6,'s',0,90],[87.0,-83.4,'b',0,-90],[102.7,-82.4,'b',0,-90],[21.8,-82.1,'s',1,90],[27.0,-81.8,'s',1,-90],[94.7,-79.3,'b',0,-90],[20.5,-68.3,'b',0,90],[65.5,-67.9,'b',1,90],[26.1,-67.8,'b',0,-90],[93.6,-64.1,'g',0,-90],[18.9,-51.5,'s',1,90],[25.0,-51.0,'s',0,-90],[63.5,-45.9,'s',1,90],[30.1,-45.8,'b',1,-90],[12.2,-45.3,'b',1,90],[-23.3,-45.0,'b',1,90],[-18.0,-45.0,'b',1,-90],[-47.4,-44.9,'b',0,90],[-68.7,-44.5,'b',1,90],[62.9,-40.7,'s',1,90],[30.3,-40.5,'b',0,-90],[12.3,-40.0,'b',0,90],[-47.4,-39.7,'b',0,90],[-18.7,-39.7,'b',0,-90],[-69.0,-39.6,'b',0,90],[-23.6,-39.6,'b',0,90],[17.6,-34.0,'s',1,90],[23.4,-33.8,'s',0,-90],[90.8,-30.3,'b',0,-90],[71.9,-19.9,'s',0,0],[-28.1,-19.7,'s',1,90],[-20.4,-19.7,'s',1,-90],[-69.8,-19.5,'s',1,0],[-47.7,-19.4,'b',1,0],[42.4,-19.4,'b',0,0],[61.3,-19.4,'s',0,0],[-3.5,-19.2,'b',0,0],[14.8,-19.2,'s',1,90],[24.2,-19.2,'s',1,-90],[-96.3,-19.0,'g',0,0]];

/** The 36 column axes along the fence: the ends, both sides of every gate, the rest spread evenly. */
function columns() {
  const fixed = [-L + 0.6, L - 0.6];
  for (const g of GATES) fixed.push(g.x - g.w / 2 - 0.55, g.x + g.w / 2 + 0.55);
  fixed.sort((a, b) => a - b);
  const runs = [];
  for (let i = 0; i + 1 < fixed.length; i += 2) runs.push([fixed[i], fixed[i + 1]]);
  const total = runs.reduce((s, r) => s + r[1] - r[0], 0);
  const n = runs.map((r) => Math.round(((r[1] - r[0]) / total) * 32));
  let diff = 32 - n.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0; i = (i + 1) % n.length) {
    n[i] += Math.sign(diff);
    diff -= Math.sign(diff);
  }
  const xs = [];
  runs.forEach((r, i) => {
    for (let j = 0; j <= n[i]; j++) xs.push(r[0] + ((r[1] - r[0]) * j) / n[i]);
  });
  return xs;
}

const clear = [];
for (let x = -L; x <= L + 0.1; x += 9.8) clear.push({ x, z: 0, r: 5.5, props: false, barriers: true });
for (const s of STATUES) clear.push({ x: s[0], z: s[1], r: 1.2, props: true, barriers: false });

export const meta = {
  id: 'summer-garden',
  name: 'Летний сад',
  replaces: [],
  at: { e: 1031.27, n: 909.42 },
  facing: 335.71,
  ground: 'curb',
  radius: 260,
  height: 6.3,
  clear,
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [17.7, 3, 0, 14, 20, 8] },
};

function mats(k) {
  const K = k.KIND;
  return {
    granite: k.mat(K.polished, '#A8938B'),
    plinth: k.mat(K.stone, '#98736B', { pattern: 'ashlar', param: 60 }),
    iron: k.mat(K.iron, '#1C1E1F'),
    gold: k.M.gold,
    marble: k.M.marbleOf('#ECE8DF'),
    pedestal: k.mat(K.stone, '#8E8782'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  fence(k, g, m);
  statues(k, g, m);
  return g;
}

/* ---------------------------------------------------------------------------------------------------------- */

function fence(k, g, m) {
  const xs = columns();
  const isGate = (a, b) => GATES.find((q) => Math.abs((a + b) / 2 - q.x) < 0.8);
  // the granite plinth under the iron sections (not across the gates)
  g.mat(m.plinth).flood(0.7);
  for (let i = 0; i + 1 < xs.length; i++) {
    if (isGate(xs[i], xs[i + 1])) continue;
    g.box({ w: xs[i + 1] - xs[i], h: PLINTH, d: 0.95, x: (xs[i] + xs[i + 1]) / 2, open: 'b' });
  }
  // the columns, with a vase or an urn on top by turns
  const col = (tall) =>
    g.part((p) => {
      p.mat(m.granite).flood(0.8);
      p.box({ w: 1.15, h: 1.25, d: 1.15, open: 'b' });
      if (p.far) p.box({ w: 0.8, h: COL_H - 1.25, d: 0.8, y: 1.25, open: 'b' });
      else {
        if (p.near) p.lathe({ profile: [[0.5, 1.25], [0.5, 1.35], [0.42, 1.45], [0.4, 4.45], [0.46, 4.55]], segments: 16, crease: 40 });
        else p.lathe({ profile: [[0.42, 1.25], [0.4, 4.45], [0.46, 4.55]], sides: 6, crease: 20 });
        p.box({ w: 1.0, h: 0.45, d: 1.0, y: 4.55 });
      }
      p.push().at(0, COL_H, 0);
      if (p.near) {
        if (tall) p.vase({ type: 'amphora', h: 1.25 });
        else p.vase({ type: 'urn', h: 0.85 });
      } else {
        // the same outlines as six-sided lathes: at 600 m and more only the silhouette is left
        const prof = tall
          ? [[0.16, 0], [0.3, 0.12], [0.38, 0.55], [0.26, 0.95], [0.13, 1.05], [0.2, 1.18], [0, 1.25]]
          : [[0.16, 0], [0.3, 0.1], [0.4, 0.42], [0.34, 0.66], [0.2, 0.74], [0, 0.85]];
        if (p.far) p.lathe({ profile: [[0.3, 0], [0.38, 0.5], [0, tall ? 1.25 : 0.85]], sides: 4, crease: 20 });
        else p.lathe({ profile: prof, sides: 6, crease: 20 });
      }
      p.pop();
    });
  const tall = col(true), squat = col(false);
  xs.forEach((x, i) => g.put(i % 2 ? squat : tall, x, 0, 0));
  if (g.far) return;
  // the iron sections and the gates
  for (let i = 0; i + 1 < xs.length; i++) {
    const gate = isGate(xs[i], xs[i + 1]);
    section(g, m, xs[i] + 0.5, xs[i + 1] - 0.5, gate);
  }
}

/** One iron section from x = a to x = b (or a gate): pickets, rails, the band, rosette, ornament. */
function section(g, m, a, b, gate) {
  const y0 = gate ? 0 : PLINTH, top = gate ? (gate.main ? 5.3 : 4.8) : PICKET_TOP;
  const L2 = b - a, xc = (a + b) / 2;
  const band = y0 + (top - y0) * 0.66;
  g.mat(m.iron).flood(0.6);
  for (const y of [y0 + 0.12, band, top - 0.32]) g.box({ w: L2, h: 0.07, d: 0.06, x: xc, y, open: 'lr' });
  if (g.mid) {
    g.mat({ pattern: 10, param: 14 });
    g.quad([a, y0, 0.02], [b, y0, 0.02], [b, top, 0.02], [a, top, 0.02]);
    g.quad([b, y0, -0.02], [a, y0, -0.02], [a, top, -0.02], [b, top, -0.02]);
    return;
  }
  const pitch = gate ? 0.12 : 0.14;
  const n = Math.max(2, Math.round(L2 / pitch));
  const px = (i) => a + ((i + 0.5) * L2) / n;
  for (let i = 0; i < n; i++) g.box({ w: 0.028, h: top - y0, d: 0.028, x: px(i), y: y0, open: 'tb' });
  g.mat(m.gold).flood(0.9);
  for (let i = 0; i < n; i++) g.lathe({ profile: [[0.028, top], [0.048, top + 0.07], [0, top + 0.24]], sides: 4, x: px(i) });
  // the gilded running ornament under the top rail: small swags
  const nsw = Math.max(2, Math.round(L2 / 0.75));
  for (let i = 0; i < nsw; i++) {
    const u0 = a + (i * L2) / nsw, u1 = a + ((i + 1) * L2) / nsw;
    g.garland([u0, top - 0.38, 0.04], [u1, top - 0.38, 0.04], 0.14, 0.02);
  }
  // a rosette in a square frame in the middle of the section, on the band: a gilded flower of eight lobed petals
  // round a boss, held in an open iron square (the pickets run on behind it), with a gilded bead at each corner
  const rose = (x, y, r) => {
    for (const s of [-1, 1]) {
      g.push().at(x, y, s * 0.035).rotX(s * 90);
      g.lathe({ profile: [[0.001, -0.07], [r * 0.95, -0.06], [r, -0.03], [r * 0.55, 0], [0.001, 0]], segments: g.seg(24, 12), lobes: 8, lobeDepth: 0.32 });
      g.lathe({ profile: [[0.001, -0.01], [r * 0.38, 0], [r * 0.3, 0.035], [0.001, 0.05]], segments: g.seg(12, 8), lobes: 12, lobeDepth: 0.12 });
      g.pop();
    }
  };
  g.mat(m.iron).flood(0.6);
  const fr = 0.5, ft = 0.05;
  for (const sy of [-1, 1]) g.box({ w: 2 * fr, h: ft, d: 0.05, x: xc, y: band + sy * fr - ft / 2 });
  for (const sx of [-1, 1]) g.box({ w: ft, h: 2 * fr, d: 0.05, x: xc + sx * fr, y: band - fr });
  g.mat(m.gold).flood(0.9);
  rose(xc, band, 0.34);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.ball({ r: 0.05, x: xc + sx * fr, y: band + sy * fr, z: 0, segments: 6, rings: 4 });
  if (gate) {
    // the gates: rosettes on both leaves, two light garlands per face, and over the middle a crowning medallion
    // between two C-scrolls (gilded); the leaves meet in a heavier middle stile
    for (const t of [0.25, 0.75]) rose(a + L2 * t, y0 + (top - y0) * 0.35, 0.3);
    g.mat(m.iron).flood(0.6);
    g.box({ w: 0.08, h: top - y0, d: 0.08, x: xc, y: y0 });
    g.mat(m.gold).flood(0.9);
    for (const sz of [0.05, -0.05]) {
      g.garland([a + 0.15, top - 0.75, sz], [xc - 0.08, top - 0.75, sz], 0.32, 0.035);
      g.garland([xc + 0.08, top - 0.75, sz], [b - 0.15, top - 0.75, sz], 0.32, 0.035);
    }
    const R = gate.main ? 0.42 : 0.32;
    g.push().at(xc, top + 0.12 + R, 0);
    g.ball({ rx: R * 0.78, ry: R, rz: 0.05, segments: g.seg(16, 8), rings: g.seg(8, 4) });
    g.push().scale(0.86, 1.1, 1);
    g.wreath({ r: R, thick: 0.045 });
    g.pop();
    g.ball({ r: 0.09, y: R * 1.1 + 0.12, segments: 8, rings: 4 });
    // the C-scrolls either side of the medallion, standing on the top rail
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const ang = Math.PI * (0.2 + 1.5 * t);
        const rr = R * (1.0 - 0.55 * t);
        pts.push([sx * (R * 0.9 + R * 0.9 + rr * Math.cos(ang) * -1), -R + 0.05 + R * 0.9 + rr * Math.sin(ang) * -0.9, 0]);
      }
      g.tube({ path: pts, r: 0.028 });
    }
    g.pop();
  }
}

const POSES = ['stand', 'contrapposto', 'blessing', 'victory', 'stride', 'orant'];

/** The statues along the alleys: white marble on grey pedestals; near only (mid as silhouettes). */
function statues(k, g, m) {
  if (g.far) return;
  const draw = () => {
    STATUES.forEach(([x, z, kind, fem, yaw], i) => {
      g.push().at(x, 0, z).rotY(yaw);
      if (kind === 'b') {
        // a herm: a tapering pillar, and the bust on it
        g.mat(m.pedestal).flood(0.5);
        g.lathe({ profile: [[0.36, 0], [0.36, 0.15], [0.27, 0.22], [0.22, 1.3], [0.3, 1.38], [0.3, 1.45], [0, 1.45]], sides: 4, start: 45, crease: 20 });
        g.mat(m.marble).flood(0.7);
        g.push().at(0, 1.45, 0);
        g.lathe({ profile: [[0.14, 0], [0.12, 0.08], [0.26, 0.2], [0.27, 0.36], [0.16, 0.46], [0.07, 0.5], [0, 0.5]], segments: g.seg(10, 6) });
        g.ball({ rx: 0.11, ry: 0.14, rz: 0.12, y: 0.62, segments: g.seg(10, 6), rings: g.seg(6, 4) });
        if (fem) g.ball({ rx: 0.12, ry: 0.07, rz: 0.12, y: 0.71, z: -0.03, segments: 6, rings: 3 });
        g.pop();
      } else {
        pedestal(g, { w: 0.9, h: 1.5, mat: m.pedestal });
        g.mat(m.marble).flood(0.7);
        g.push().at(0, 1.5, 0);
        if (kind === 'g') {
          g.figure({ h: 2.0, robe: 'none', pose: 'stride' });
          g.push().at(0.25, 0.6, 0.1).rotZ(-55);
          g.figure({ h: 1.6, female: true, robe: 'long', pose: 'orant' });
          g.pop();
        } else {
          g.figure({ h: 1.95, female: !!fem, robe: fem ? 'long' : i % 3 ? 'short' : 'none', pose: POSES[(i * 7 + (fem ? 3 : 0)) % POSES.length] });
        }
        g.pop();
      }
      g.pop();
    });
  };
  // from 600 m on (the mid level) the statues under the trees are a pixel or two: only the near level has them
  if (g.near) draw();
}

export function collision(c) {
  const xs = columns();
  for (const x of xs) c.box({ x, z: 0, w: 1.15, d: 1.15, y0: 0, y1: COL_H });
  for (let i = 0; i + 1 < xs.length; i++) {
    const mid = (xs[i] + xs[i + 1]) / 2;
    if (GATES.some((q) => Math.abs(mid - q.x) < 0.8)) continue;
    c.box({ x: mid, z: 0, w: xs[i + 1] - xs[i], d: 0.6, y0: 0, y1: PICKET_TOP });
  }
  for (const [x, z, kind] of STATUES) c.box({ x, z, w: kind === 'b' ? 0.75 : 1.1, d: kind === 'b' ? 0.75 : 1.1, y0: 0, y1: kind === 'b' ? 2.1 : 3.4 });
}
