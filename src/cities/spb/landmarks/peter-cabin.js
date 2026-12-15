/**
 * Домик Петра I: the log house of 1703, the first dwelling of the city, as it is seen today: inside its brick case
 * of 1844 (docs/style/landmarks.md §4.5, P3). What the player sees is the case: a one-storey pavilion of exposed
 * red brick with large round-headed windows on every side, a white stone cornice and a hipped iron roof, standing
 * in a railed garden on Petrovskaya Embankment; in the garden towards the river the bronze bust of Peter
 * (1875) on a granite pedestal.
 *
 * Real data: the OSM outline `28712275` (23.2 × 17.8 m, 8.7 m with a 3.6 m hipped roof, one level): a main block
 * 17.9 × 13.9 m with a projection 12 m wide on the front (towards the Neva) and a shallower one at the back; the
 * OSM `memorial` node «Петру I» of the bust, 41 m in front of the case inside its own little fence (the fence is
 * drawn by the barriers layer). Wall height, window sizes and spacing, the cornice and the colours are estimates
 * [E]: brick red `#9A4E3B`, white trim, an iron roof `#5C6A62`. The log house itself is inside and not seen.
 *
 * Local frame: facing 159 (the front projection looks at the river), +x = azimuth 69 (east-north-east).
 */
import { onRun } from '../../../world/landmark/ext/south-west/common.js';
import { win } from '../../../world/landmark/ext/palace-square/classic.js';

export const meta = {
  id: 'peter-cabin',
  name: 'Домик Петра I',
  replaces: [28712275],
  at: { lat: 59.95329, lon: 30.33085 },
  facing: 159,
  ground: 'curb',
  radius: 44,
  height: 9,
  clear: [{ x: -0.36, z: 41.03, r: 1.0, props: true }],
  flood: { color: '#FFE6C8', strength: 0.8 },
  studio: { detail: [0, 3, 6, 14, 200, 6] },
};

const OSM = 28712275;
/** Levels: top of the granite plinth, foot of the cornice, its height, the ridge (the OSM 8.7 m). */
const LV = { plinth: 0.6, cornice: 4.9, corH: 0.45, ridge: 8.7 };
/** Windows: sill, width, height to the springing (a round head of w/2 on top), spacing along a wall. */
const WIN = { sill: 1.1, w: 1.8, h: 2.3, step: 3.2 };
/** The plan volumes the roofs are drawn on (local x0, x1, z0, z1), read off the outline at facing 159. */
const MAIN = [-8.65, 9.24, -7.97, 5.95];
const FRONT = [-5.43, 6.65, 4.93, 11.26];
const BACK = [-5.15, 6.12, -12.0, -7.9];
/** The bust: local position, pedestal height. */
const BUST = { x: -0.36, z: 41.03, ped: 2.1 };

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const m = {
    brick: k.mat(K.brick, '#9A4E3B', { pattern: k.PATTERN.brick, param: 38 }),
    trim: k.mat(K.stone, '#E6E1D6'),
    plinth: k.mat(K.stone, '#8A8682', { pattern: k.PATTERN.ashlar, param: 40 }),
    roof: k.M.roof('#5C6A62'),
    granite: k.mat(K.polished, '#7E6A62'),
    bronze: k.M.bronze,
  };
  g.flood(0.9);
  const o = env.outline(OSM);
  const ring = o ? o.ring : rectRing(MAIN);
  const yTop = LV.cornice + LV.corH;

  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    onRun(g, a, b, (len) => {
      const n = len < WIN.w + 1.2 ? 0 : Math.max(1, Math.floor((len - 0.8) / WIN.step));
      const sp = n ? Math.min(len / n, WIN.step * 1.2) : 0;
      const xs = [];
      for (let j = 0; j < n; j++) xs.push(len / 2 + (j - (n - 1) / 2) * sp);
      // the brick wall with the window openings
      g.mat(m.brick);
      const holes = xs.map((x) => ({ x, y: WIN.sill, w: WIN.w, h: WIN.h + WIN.w / 2, head: 'round' }));
      // mid and far: the plain wall (mid lays the glass on it)
      if (!g.near || !holes.length) g.quad([0, LV.plinth, 0], [len, LV.plinth, 0], [len, LV.cornice, 0], [0, LV.cornice, 0]);
      else g.wallOpenings({ x0: 0, y0: LV.plinth, w: len, h: LV.cornice - LV.plinth, holes, depth: 0, z: 0 });
      // glass, reveals, frames, white surrounds and keystones
      if (!g.far) {
        for (const x of xs) {
          win(k, g, { x, y: WIN.sill, w: WIN.w, h: WIN.h + WIN.w / 2, head: 'round', sw: 0, lit: 0.25, reveal: 0.3, bars: [3, 4] });
          if (g.near) {
            // the white sill, the brick archivolt of headers round the arch and its white keystone
            g.mat(m.trim);
            g.box({ w: WIN.w + 0.5, h: 0.14, d: 0.12, x, y: WIN.sill - 0.14, z: 0.06, open: 'k' });
            g.box({ w: 0.34, h: 0.42, d: 0.1, x, y: WIN.sill + WIN.h + WIN.w / 2 - 0.18, z: 0.05, open: 'k' });
            g.mat(m.brick);
            const arc = [];
            for (let t = 0; t <= 8; t++) {
              const a = (Math.PI * t) / 8;
              arc.push([x + Math.cos(a) * (WIN.w / 2 + 0.12), WIN.sill + WIN.h + Math.sin(a) * (WIN.w / 2 + 0.12), 0.04]);
            }
            g.tube({ path: arc, r: 0.1, segments: 4 });
          }
        }
      }
      // the granite plinth and the white cornice
      g.mat(m.plinth);
      g.box({ w: len + 0.3, h: LV.plinth, d: 0.3, x: len / 2, z: 0.05, open: 'kb' });
      g.mat(m.trim);
      g.box({ w: len + 0.5, h: LV.corH, d: 0.45, x: len / 2, y: LV.cornice, z: 0.12, open: 'k' });
      if (g.near) {
        g.box({ w: len + 0.2, h: 0.12, d: 0.12, x: len / 2, y: LV.cornice - 0.6, z: 0.04, open: 'k' });
        // the iron gutter along the eaves
        g.push().mat(m.roof);
        g.tube({ path: [[-0.2, LV.cornice + LV.corH + 0.05, 0.45], [len + 0.2, LV.cornice + LV.corH + 0.05, 0.45]], r: 0.08, segments: 6 });
        g.pop();
      }
    });
  }

  /* the hipped iron roofs: the main block, then the two projections running into it */
  g.mat(m.roof);
  const rise = LV.ridge - yTop;
  {
    const [x0, x1, z0, z1] = MAIN;
    const w = x1 - x0 + 0.7, d = z1 - z0 + 0.7;
    g.wedge({ w, d, h: rise, x: (x0 + x1) / 2, y: yTop, z: (z0 + z1) / 2, hip: d / 2, open: 'b' });
  }
  // a projection: a hipped roof of the same pitch with its ridge along z, running from the middle of the main
  // block (where its inner hip is buried in the main roof) out to a hip over the projection's face
  const pitch = rise / ((MAIN[3] - MAIN[2] + 0.7) / 2);
  for (const [x0, x1, z0, z1, front] of [[...FRONT, true], [...BACK, false]]) {
    const w = x1 - x0 + 0.7;
    const zEnd = front ? z1 + 0.35 : z0 - 0.35;
    const zIn = (MAIN[2] + MAIN[3]) / 2;
    const len = Math.abs(zEnd - zIn);
    g.push().at((x0 + x1) / 2, yTop, (zEnd + zIn) / 2).rotY(90);
    g.wedge({ w: len, d: w, h: Math.min(rise, (w / 2) * pitch), hip: w / 2, open: 'b' });
    g.pop();
  }
  // chimneys
  if (!g.far) {
    g.mat(m.brick);
    for (const x of [-4.5, 5.2]) g.box({ w: 0.7, h: 1.4, d: 0.7, x, y: LV.ridge - 0.9, z: -1.0 });
  }

  /* the bust of Peter in the garden */
  g.push().at(BUST.x, 0, BUST.z).rotY(180);
  g.mat(m.granite);
  g.box({ w: 1.3, h: 0.35, d: 1.3, open: 'b' });
  g.box({ w: 0.9, h: BUST.ped - 0.65, d: 0.9, y: 0.35, open: 'b' });
  g.box({ w: 1.1, h: 0.3, d: 1.1, y: BUST.ped - 0.3, open: 'b' });
  g.mat(m.bronze);
  if (g.far) g.box({ w: 0.7, h: 0.9, d: 0.45, y: BUST.ped });
  else {
    // shoulders in armour and a cloak, the head with the curls, turned a little
    g.ball({ rx: 0.4, ry: 0.28, rz: 0.24, y: BUST.ped + 0.3, segments: g.seg(10, 6), rings: g.seg(5, 3) });
    g.box({ w: 0.5, h: 0.22, d: 0.3, y: BUST.ped });
    g.capsule([0, BUST.ped + 0.45, 0], [0, BUST.ped + 0.62, 0.02], 0.09, 0.08, { segments: g.seg(8, 5) });
    g.push().at(0, BUST.ped + 0.78, 0.03).rotY(12);
    g.ball({ rx: 0.15, ry: 0.19, rz: 0.17, segments: g.seg(10, 6), rings: g.seg(6, 4) });
    if (g.near) for (const s of [-1, 1]) g.ball({ rx: 0.07, ry: 0.13, rz: 0.12, x: s * 0.13, y: -0.04, z: -0.03, segments: 6, rings: 4 });
    g.pop();
  }
  g.pop();
  return g;
}

function rectRing([x0, x1, z0, z1]) {
  return [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
}

export function collision(c, env) {
  const o = env.outline(OSM);
  if (o) c.ring(o.ring, 0, LV.ridge - 1.5);
  c.box({ x: BUST.x, z: BUST.z, w: 1.3, d: 1.3, y0: 0, y1: BUST.ped + 1 });
}
