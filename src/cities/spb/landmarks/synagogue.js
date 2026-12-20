/**
 * Большая хоральная синагога (Lermontovsky Prospekt 2): the Grand Choral Synagogue, 1880–1893, in the Moorish
 * style. Dossier: docs/style/landmarks.md §4.6 (P3).
 *
 * A blocked-out model on the OSM outline `80424628` (55.3 × 45.5 m): the walls striped buff and terracotta, with
 * horseshoe-arched windows (drawn round-headed); on the front towards Lermontovsky Prospekt a raised centre with a
 * great arched portal between two slender turrets; over the hall a ribbed dome on an eight-sided drum, ≈ 47 m to
 * the top [K].
 *
 * Estimated [E]: every height but the dome's top (walls 20 m, raised front centre 29 m, drum 22–31 m), the dome's
 * place (over the front half of the hall, 18 m behind the front), the colours (buff `#D9B98A`, terracotta
 * `#B5653F`, dome dark grey-green `#56625C` with gilt ribs and finial).
 *
 * Local frame: facing 67 (the front on Lermontovsky Prospekt), +z = out of the front; the front run is at
 * z ≈ 27.6 and 33 m wide; the wider back part runs from z −4.5 to −27.9. Ground 'curb'.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

export const meta = {
  id: 'synagogue',
  name: 'Большая хоральная синагога',
  replaces: [80424628],
  at: { lat: 59.92473, lon: 30.29173 },
  facing: 67,
  ground: 'curb',
  radius: 40,
  height: 47.3,
  flood: { color: '#FFE9C8', strength: 1.0 },
  studio: { detail: [0, 14, 28, 24, 0, 10] },
};

const LV = { plinth: 1.2, base: 0, cornice: 19.0, entH: 1.0, top: 20.6 };
const COLORS = { wall: '#D9B98A', trim: '#E8DCC4', plinth: '#8D918C', roof: '#6E7478' };
const TERRA = '#B5653F';
/** The raised centre of the front: half width, top, front plane, the portal. */
const FC = { half: 8.5, top: 29.0, z: 28.6, arch: { w: 8.4, y: 1.2, h: 17.5 } };
/** The front run's plane (from the outline). */
const FRONT_Z = 27.6;
/** Drum and dome. */
const DOME = { z: 9.5, r: 7.2, y0: 21.5, y1: 30.5, h: 11.5, lantern: 2.4 };

const spec = () => ({
  ids: [80424628],
  colors: COLORS,
  levels: LV,
  storeys: [
    { sill: 2.2, w: 1.6, h: 3.6, head: 'round', sw: 0.2 },
    { sill: 8.0, w: 2.0, h: 7.2, head: 'round', sw: 0.24 },
    { sill: 16.2, w: 1.2, h: 1.8, head: 'round', sw: 0.16 },
  ],
  bay: 4.6,
  courtMin: 10,
  // the middle of the front is drawn by hand
  classOf: (e) => (e.mid[1] > FRONT_Z - 1 && Math.abs(e.mid[0]) < 2 ? 'skip' : null),
});

/** The front run with its middle cut out (the raised centre covers it): two side runs. */
function frontEnv(env) {
  const e = Object.create(env);
  e.outline = (id) => {
    const o = env.outline(id);
    if (!o || id !== 80424628) return o;
    const ring = [];
    for (let i = 0; i < o.ring.length; i++) {
      const a = o.ring[i], b = o.ring[(i + 1) % o.ring.length];
      ring.push(a);
      // split the front run at the raised centre's edges
      if (a[1] > FRONT_Z - 1 && b[1] > FRONT_Z - 1 && Math.abs(b[0] - a[0]) > 2 * FC.half) {
        const s = Math.sign(b[0] - a[0]);
        const zAt = (x) => a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
        ring.push([-s * FC.half, zAt(-s * FC.half)], [0, zAt(0)], [s * FC.half, zAt(s * FC.half)]);
      }
    }
    return { ...o, ring };
  };
  return e;
}

function stripes(k, g, env, mat) {
  if (g.far) return;
  const o = env.outline(80424628);
  if (!o) return;
  g.mat(mat);
  const step = g.near ? 1.1 : 3.3;
  for (let y = LV.plinth + 0.9; y < LV.cornice - 0.3; y += step) {
    k.sweep(g, { path: o.ring, closed: true, y, profile: [[0, 0], [0.04, 0.02], [0.04, 0.34], [0, 0.36]] });
  }
}

function raisedCentre(k, g, M) {
  const { half, top, z } = FC;
  const back = FRONT_Z - 3;
  g.push().at(0, 0, 0);
  // the block: front with the portal, sides, back face over the roof
  g.mat(M.plinth);
  g.box({ w: half * 2, h: LV.plinth, d: z - back, z: (z + back) / 2, open: 'b' });
  g.mat(M.wall);
  const A = FC.arch;
  if (g.far) {
    g.box({ w: half * 2, h: top - LV.plinth, d: z - back, y: LV.plinth, z: (z + back) / 2, open: 'b' });
    // the portal as a dark horseshoe-headed face in its terracotta archivolt, and the two corner turrets
    const arch = (w, h, dz) => k.openingOutline({ x: 0, y: A.y, w, h, head: 'round' }, 6).map((p) => [p[0], p[1], z + dz]);
    g.mat(M.terra);
    g.face(arch(A.w + 1.3, A.h + 0.65, 0.02));
    g.mat(M.dark);
    g.face(arch(A.w, A.h, 0.04));
    for (const s of [-1, 1]) {
      g.push().at(s * (half - 0.2), 0, z - 0.3);
      g.mat(M.wall);
      g.lathe({ profile: [[0.95, 0], [0.95, top + 2.2], [0, top + 2.2]], sides: 6 });
      g.mat(M.dome);
      g.lathe({ profile: [[1.05, top + 2.2], [0.7, top + 3.8], [0, top + 4.6]], sides: 6 });
      g.pop();
    }
    g.pop();
    return;
  }
  k.wallOpenings(g, { x0: -half, y0: LV.plinth, w: half * 2, h: top - LV.plinth, z, holes: [{ x: 0, y: A.y, w: A.w, h: A.h, head: 'round' }], depth: 2.2 });
  for (const s of [-1, 1]) g.box({ w: 0.01, h: top, d: z - back, x: s * half, z: (z + back) / 2, open: 'tb' });
  g.box({ w: half * 2, h: top - LV.cornice, d: 0.01, y: LV.cornice, z: back });
  g.mat(M.roof);
  g.box({ w: half * 2, h: 0.2, d: z - back, y: top - 0.2, z: (z + back) / 2, open: 'b' });
  // the back of the portal: doors and a big round window
  g.mat(M.dark);
  g.box({ w: A.w, h: 0.05, d: 0.05, y: A.y, z: z - 2.2 });
  g.mat(M.wood);
  g.box({ w: A.w * 0.62, h: 4.2, d: 0.1, y: A.y, z: z - 2.15 });
  g.mat(M.glass);
  g.cyl({ r: A.w * 0.3, h: 0.08, y: A.y + 10.5, z: z - 2.15, sides: g.seg(24, 12) });
  // the archivolt in terracotta stripes and the stripes across the raised centre
  g.mat(M.terra);
  const arcPath = [];
  const R = A.w / 2, cy = A.y + A.h - R;
  for (let i = 0; i <= 16; i++) {
    const t = Math.PI * (i / 16);
    arcPath.push([Math.cos(t) * (R + 0.35), cy + Math.sin(t) * (R + 0.35), z + 0.05]);
  }
  g.tube({ path: [[R + 0.35, A.y, z + 0.05], ...arcPath, [-R - 0.35, A.y, z + 0.05]], r: 0.3, segments: 4 });
  for (let y = LV.plinth + 0.9; y < top - 1; y += g.near ? 1.1 : 2.2) {
    for (const s of [-1, 1]) g.box({ w: half - R - 0.7, h: 0.34, d: 0.08, x: s * (half + R + 0.7) / 2, y, z: z + 0.04 });
  }
  // cornice and a crest of small merlons
  g.mat(M.trim);
  g.box({ w: half * 2 + 0.8, h: 0.8, d: 1.0, y: top - 2.6, z: z - 0.2, open: 'b' });
  if (g.near) for (let i = 0; i < 9; i++) g.box({ w: 0.8, h: 1.0, d: 0.4, x: (i - 4) * 2.05, y: top - 1.8, z: z - 0.3 });
  // two slender turrets with little cupolas at the corners of the raised centre
  for (const s of [-1, 1]) {
    g.push().at(s * (half - 0.2), 0, z - 0.3);
    g.mat(M.wall);
    g.lathe({ profile: [[0.95, 0], [0.95, top + 1.5], [1.15, top + 1.8], [1.15, top + 2.2], [0, top + 2.2]], sides: 8 });
    g.mat(M.dome);
    g.lathe({ profile: [[1.0, top + 2.2], [1.05, top + 2.8], [0.7, top + 3.8], [0.2, top + 4.4], [0, top + 4.6]], sides: 8 });
    g.mat(M.gold);
    g.lathe({ profile: [[0.08, top + 4.6], [0.08, top + 5.4], [0.15, top + 5.6], [0, top + 5.9]], segments: 6 });
    g.pop();
  }
  g.pop();
}

function dome(k, g, M) {
  const D = DOME;
  g.push().at(0, 0, D.z);
  // the eight-sided drum, windows in each face
  g.mat(M.wall);
  g.lathe({ profile: [[D.r + 0.6, D.y0 - 1.5], [D.r, D.y0], [D.r, D.y1], [D.r + 0.4, D.y1 + 0.2], [D.r + 0.4, D.y1 + 0.7], [0, D.y1 + 0.7]], sides: 8 });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45);
      const ap = D.r * Math.cos(Math.PI / 8);
      g.mat(M.glass);
      g.face(k.openingOutline({ x: 0, y: D.y0 + 1.6, w: 1.6, h: 4.8, head: 'round' }, g.seg(8, 4)).map((p) => [p[0], p[1], ap + 0.03]));
      g.mat(M.terra);
      g.box({ w: D.r * 0.76, h: 0.3, d: 0.06, y: D.y0 + 0.7, z: ap + 0.02 });
      g.pop();
    }
  }
  // the ribbed dome, a little lantern and the finial
  g.mat(M.dome);
  const y = D.y1 + 0.7;
  g.lathe({ profile: [[D.r + 0.1, y], [D.r * 0.98, y + D.h * 0.3], [D.r * 0.86, y + D.h * 0.58], [D.r * 0.6, y + D.h * 0.84], [D.r * 0.25, y + D.h * 0.98], [0, y + D.h]], sides: 16, segments: g.seg(16, 16, 8) });
  if (!g.far) {
    g.mat(M.gold);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const pts = [[D.r + 0.15, y], [D.r * 1.0, y + D.h * 0.3], [D.r * 0.88, y + D.h * 0.58], [D.r * 0.62, y + D.h * 0.84], [D.r * 0.27, y + D.h * 0.98]];
      g.tube({ path: pts.map(([r, yy]) => [Math.sin(a) * r, yy, Math.cos(a) * r]), r: 0.09, segments: 3 });
    }
  }
  const ly = y + D.h - 0.2;
  g.mat(M.wall);
  g.lathe({ profile: [[1.3, ly], [1.3, ly + D.lantern], [1.5, ly + D.lantern + 0.2], [0, ly + D.lantern + 0.2]], sides: 8 });
  g.mat(M.dome);
  g.lathe({ profile: [[1.45, ly + D.lantern + 0.2], [1.0, ly + D.lantern + 1.2], [0, ly + D.lantern + 1.6]], sides: 8 });
  g.mat(M.gold);
  g.lathe({ profile: [[0.1, ly + D.lantern + 1.6], [0.1, ly + D.lantern + 2.4], [0.2, ly + D.lantern + 2.6], [0, ly + D.lantern + 2.9]], segments: 6 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = {
    wall: k.M.plaster(COLORS.wall),
    trim: k.mat(k.KIND.plaster, COLORS.trim),
    terra: k.mat(k.KIND.brick, TERRA),
    plinth: k.mat(k.KIND.stone, COLORS.plinth),
    roof: k.M.roof(COLORS.roof),
    dome: k.mat(k.KIND.roof, '#56625C'),
    gold: k.M.gold,
    glass: k.M.glass,
    dark: k.mat(k.KIND.flat, '#2A2522'),
    wood: k.mat(k.KIND.wood, '#5A3A28'),
  };
  const fenv = frontEnv(env);
  buildBlock(k, g, fenv, spec());
  stripes(k, g, env, M.terra);
  raisedCentre(k, g, M);
  dome(k, g, M);
  return g;
}

export function collision(c, env) {
  blockCollision(c, env, spec());
  c.box({ x: 0, z: (FC.z + FRONT_Z - 3) / 2, w: FC.half * 2, d: FC.z - FRONT_Z + 3, y0: 0, y1: FC.top });
  c.cylinder({ x: 0, z: DOME.z, r: DOME.r, n: 8, y0: DOME.y0, y1: DOME.y1 + DOME.h });
}
