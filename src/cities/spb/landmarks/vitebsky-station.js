/**
 * Витебский вокзал: S. Brzozowski and S. Minash, 1901–1904, Art Nouveau, on the site of Russia's first railway
 * station (1837). Dossier: docs/style/landmarks.md §4.6 (P3).
 *
 * The OSM outline `-13933407` (162 × 96 m, 22–25 m) holds the head building on Zagorodny Prospekt (to the
 * north-west, with its rounded west end) and the platform hall behind it, out of whose south-east end the tracks
 * run. The model cuts it across at local x = 12 and draws:
 * - the head building: walls `#D9CDB4` [E] with tall segmental and round-headed windows; on the front towards
 *   Zagorodny the big segmental glazed gable over the main hall, and over that hall a metal dome; at the north
 *   corner (OSM part `647557722`) the clock tower;
 * - the platform hall: low walls and an iron-and-glass roof.
 *
 * Estimated [E]: every height (head building 18 m, clock tower 33 m with the clock at 27 m and its spire to 41 m,
 * dome to 31 m, the hall's walls 9 m and the glass ridge 19 m), the place of the main hall (the 27.8 m run in the
 * middle of the front) and the colours of the metal (`#5F6B6E`).
 *
 * Local frame: facing 60 (the front on Zagorodny Prospekt), +z = out of that front, +x = north-north-west.
 */
import { buildBlock, blockCollision } from '../../../world/landmark/ext/palace-square/block.js';

const ID = -13933407;
const CUT = 12;
/** The clock tower (OSM part 647557722): centre, size. */
const TOWER = { x: 80.6, z: 25.7, w: 9.8, d: 7.5, shaft: 33, clock: 27 };
/** The main hall behind the front: the glazed gable on the front run and the dome. */
const HALL = { x: 44.5, front: 40.0, w: 17, dome: { z: 25, r: 8.5, y0: 18, y1: 22.5, h: 8 } };

export const meta = {
  id: 'vitebsky-station',
  name: 'Витебский вокзал',
  replaces: [ID],
  at: { lat: 59.91955, lon: 30.32943 },
  facing: 60,
  ground: 'curb',
  radius: 100,
  height: 41,
  flood: { color: '#FFF0DA', strength: 1.0 },
  studio: { detail: [45, 12, 45, 34, 0, 10] },
};

const HEAD = {
  colors: { wall: '#D9CDB4', trim: '#EFE7D6', plinth: '#8D8A84', roof: '#5F6B6E' },
  levels: { plinth: 1.0, base: 0, cornice: 16.2, entH: 1.2, top: 18.0 },
  storeys: [
    { sill: 1.9, w: 2.4, h: 4.6, head: 'segment', rise: 0.5, sw: 0.18 },
    { sill: 9.0, w: 2.2, h: 5.0, head: 'round', sw: 0.18 },
  ],
};
const SHED = { wall: 9.0, ridge: 19.0 };

function clip(ring, sign) {
  const out = [];
  const inside = (p) => sign * (p[0] - CUT) >= 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (CUT - a[0]) / (b[0] - a[0]);
      out.push([CUT, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function halfEnv(env, sign) {
  const e = Object.create(env);
  e.outline = (id) => {
    const o = env.outline(id);
    if (!o || id !== ID) return o;
    return { ...o, ring: clip(o.ring, sign), holes: [] };
  };
  return e;
}

/** The platform hall: walls, a glazed ridge roof along x with iron ribs. */
function shed(k, g, ring, M) {
  g.mat(M.wall);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (Math.abs(a[0] - CUT) < 0.01 && Math.abs(b[0] - CUT) < 0.01) continue; // against the head building
    g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], SHED.wall, b[1]], [a[0], SHED.wall, a[1]]);
  }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of ring) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    z0 = Math.min(z0, p[1]);
    z1 = Math.max(z1, p[1]);
  }
  const w = x1 - x0, d = z1 - z0;
  g.mat(M.glassRoof);
  // the ridge runs along x (the tracks), the gables at the two ends
  g.push().at((x0 + x1) / 2, SHED.wall, (z0 + z1) / 2);
  g.wedge({ w, h: SHED.ridge - SHED.wall, d, apex: 0.5 });
  if (g.near) {
    g.mat(M.iron);
    const n = Math.round(w / 6);
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (i * w) / n;
      g.tube({ path: [[x, 0.05, -d / 2], [x, SHED.ridge - SHED.wall + 0.05, 0], [x, 0.05, d / 2]], r: 0.12, segments: 3 });
    }
  }
  g.pop();
}

function tower(k, g, M) {
  const T = TOWER;
  g.push().at(T.x, 0, T.z);
  g.mat(M.wall);
  g.box({ w: T.w, h: T.shaft, d: T.d });
  g.mat(M.trim);
  g.box({ w: T.w + 0.6, h: 0.8, d: T.d + 0.6, y: HEAD.levels.cornice });
  g.box({ w: T.w + 0.8, h: 1.0, d: T.d + 0.8, y: T.shaft - 1.0 });
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      const half = i % 2 ? T.w / 2 : T.d / 2;
      g.clock({ r: 1.9, y: T.clock, z: half + 0.02 });
      g.pop();
    }
  }
  // the cupola and the spire
  g.mat(M.metal);
  const r = Math.min(T.w, T.d) / 2;
  g.lathe({ profile: [[r + 0.3, T.shaft], [r, T.shaft + 1.6], [r * 0.7, T.shaft + 3.4], [r * 0.25, T.shaft + 4.6], [0.25, T.shaft + 5.0], [0.12, T.shaft + 8.0], [0, T.shaft + 8.3]], sides: 8 });
  g.pop();
}

function hall(k, g, M) {
  const H = HALL;
  const Lv = HEAD.levels;
  // the glazed segmental gable rising over the cornice in the middle of the front
  // the run of the front there slants by 7.5° (from (30.7, 41.8) to (58.2, 38.2))
  g.push().at(H.x, 0, H.front).rotY(7.5);
  g.mat(M.wall);
  const top = Lv.top + 7.0;
  g.box({ w: H.w + 2, h: top - Lv.top, d: 1.2, y: Lv.top, z: -0.6 });
  g.mat(M.glass);
  const R = H.w / 2;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = Math.PI * (1 - i / 12);
    pts.push([Math.cos(t) * R, Lv.top + 3.0 + Math.sin(t) * 3.4, 0.03]);
  }
  // bottom right, over the arc from right to left, bottom left: counter-clockwise seen from +z
  g.face([[R, 6.0, 0.03], ...pts.reverse(), [-R, 6.0, 0.03]], { concave: true });
  if (g.near) {
    g.mat(M.iron);
    for (let i = -3; i <= 3; i++) g.box({ w: 0.12, h: Lv.top + 6.2 - 6.0 - Math.abs(i) * 0.4, d: 0.1, x: (i * R) / 3.6, y: 6.0, z: 0.08 });
    g.box({ w: H.w, h: 0.12, d: 0.1, y: 12.0, z: 0.08 });
  }
  g.pop();
  // the dome over the hall
  const D = H.dome;
  g.push().at(H.x, 0, D.z);
  g.mat(M.wall);
  g.lathe({ profile: [[D.r, D.y0], [D.r, D.y1], [D.r + 0.4, D.y1 + 0.3], [0, D.y1 + 0.3]], segments: g.seg(32, 16, 8) });
  g.mat(M.metal);
  const y = D.y1 + 0.3;
  g.lathe({ profile: [[D.r + 0.2, y], [D.r * 0.95, y + D.h * 0.35], [D.r * 0.7, y + D.h * 0.72], [D.r * 0.3, y + D.h * 0.96], [0, y + D.h]], segments: g.seg(32, 16, 8), rings: g.seg(6, 4, 3) });
  g.lathe({ profile: [[0.9, y + D.h - 0.2], [0.9, y + D.h + 1.2], [0.2, y + D.h + 2.2], [0, y + D.h + 2.4]], segments: 8 });
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const head = halfEnv(env, 1), back = halfEnv(env, -1);
  const oh = head.outline(ID), ob = back.outline(ID);
  if (!oh || !ob) return g;
  const M = {
    wall: k.M.plaster(HEAD.colors.wall),
    trim: k.mat(k.KIND.plaster, HEAD.colors.trim),
    metal: k.mat(k.KIND.roof, HEAD.colors.roof, { pattern: k.PATTERN.seams, param: 60 }),
    glass: k.M.glass,
    glassRoof: k.mat(k.KIND.glass, '#56616A'),
    iron: k.M.iron,
  };
  buildBlock(k, g, head, { ids: [ID], ...HEAD, bay: 4.4, courtMin: 10, neighbours: [ob.ring] });
  shed(k, g, ob.ring, M);
  tower(k, g, M);
  hall(k, g, M);
  return g;
}

export function collision(c, env) {
  blockCollision(c, halfEnv(env, 1), { ids: [ID], levels: HEAD.levels });
  const ob = halfEnv(env, -1).outline(ID);
  if (ob) {
    for (let i = 0; i < ob.ring.length; i++) c.wall(ob.ring[i], ob.ring[(i + 1) % ob.ring.length], 0, SHED.wall);
  }
  c.box({ x: TOWER.x, z: TOWER.z, w: TOWER.w, d: TOWER.d, y0: 0, y1: TOWER.shaft });
}
