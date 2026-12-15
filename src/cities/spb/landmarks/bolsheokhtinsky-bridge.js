/**
 * Большеохтинский мост (1909–1911): the parts above the deck that the bridges layer does not draw. Dossier
 * docs/style/landmarks.md §4.2: "Looks like a railway bridge: two big riveted steel through-arches (the roadway
 * runs between the trusses, arch crown ≈ 22 m above the deck [E]) and between them … granite towers 36 m above
 * the water like lighthouses, with lanterns. Steel #8C9296 [E]. It frames the view of Smolny Cathedral."
 *
 * The bridges layer builds the deck (flat underside: `struct: BEAM` in src/world/bridges/types.js, so no arch
 * under it), the footways, the railings, the NEVALAMP posts and the granite piers; this model adds:
 * - the two through-arch spans, each two riveted trusses along the kerb lines: a parabolic top chord springing
 *   from the pier and the bank, a bottom chord along the deck, verticals and diagonals in 16 panels, and the
 *   lateral bracing between the trusses wherever it clears the roadway by 7 m;
 * - the towers on the two piers of the opening span. The dossier counts "two towers"; the baked outline of the
 *   bridge has a tower platform on both sides of the deck at each pier (four), and photographs show the roadway
 *   passing between a pair of towers at each end of the opening span, so a pair stands on each pier: granite
 *   from the water to a corbelled gallery, an octagonal lantern stage with glazed openings that light up at
 *   night, a dark metal cap and a spike. Their form is an estimate [E].
 *
 * Local frame: origin = the middle of the opening span on the line of the mapped way (bridge 166, bake of
 * 2026-12: piers centred at planar (4794.41, 406.76) and (4737.70, 410.04), 56.8 m apart); +z = 183.3°
 * (downstream side of the deck), +x = 93.3° (along the bridge towards the Okhta bank). Station `s` along the way
 * (from its east end) is `318 − x`. The deck follows the shared profile of src/world/bridges.js (L 488.69, rise
 * 5.3, ramp 0.232), absolute world heights (`ground: 'road'`); its edges lie 17.0 m to +z and 7.2 m to −z of the
 * way. Spans of the bridges layer: banks to piers s 152–284.6 and 351.4–484, opening span 294.6–341.4.
 */
import { deckProfile } from '../../../world/bridges.js';

const PROF = { L: 488.69, rise: 5.3, ramp: 0.232, th: 2.2 };
const CURB = 0.15;
const WATER = -2.6;
const S_MID = 318;
const PIER_X = 28.4;
/** The two through-arch spans: pier end and bank end, local x. */
const SPANS = [
  { xa: 33.4, xb: 166 },
  { xa: -33.4, xb: -166 },
];
const EDGE_P = 17.0; // deck edge to +z
const EDGE_N = -7.2; // deck edge to −z
const TRUSS_Z = [EDGE_P - 3.0, EDGE_N + 3.0];
const CROWN = 22; // top chord above the deck at mid-span [E]
const PANELS = 16;
const TOWER = { w: 6.2, shaftW: 5.2, gallery: 24.6, lantern: 29.6, cap: 32.4, top: 33.6 };
const TOWERS = [
  { x: PIER_X, z: EDGE_P + 3.3 },
  { x: PIER_X, z: EDGE_N - 3.3 },
  { x: -PIER_X, z: EDGE_P + 3.3 },
  { x: -PIER_X, z: EDGE_N - 3.3 },
];

/** Deck height (world y) at local x. */
function deckAt(x) {
  return deckProfile(PROF, S_MID - x, CURB);
}

export const meta = {
  id: 'bolsheokhtinsky-bridge',
  name: 'Большеохтинский мост',
  replaces: [],
  at: { e: 4766.06, n: 408.4 },
  facing: 183.31,
  ground: 'road',
  radius: 175,
  height: TOWER.top + 1,
  flood: { color: '#E8EEF2', strength: 0.8 },
  studio: { detail: [PIER_X, 18, EDGE_P + 3.3, 26, 200, 20] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    steel: k.mat(KIND.iron, '#8C9296'),
    steelDark: k.mat(KIND.iron, '#6E7478'),
    granite: k.mat(KIND.stone, '#9C928C', { pattern: PATTERN.ashlar, param: 45 }),
    rustic: k.mat(KIND.stone, '#8E847E', { pattern: PATTERN.rustic, param: 30 }),
    trim: k.mat(KIND.stone, '#B0A69F'),
    cap: k.mat(KIND.roof, '#3C4644'),
    door: k.mat(KIND.wood, '#3A3630'),
    dark: k.mat(KIND.flat, '#24282A'),
    lamp: k.mat(KIND.lamp, '#FFE6B0'),
    iron: k.mat(KIND.iron, '#25292A'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const sp of SPANS) span(g, Q, sp);
  for (const t of TOWERS) {
    g.push().at(t.x, 0, t.z);
    if (t.z < 0) g.rotY(180); // the door faces the roadway (local −z of the tower)
    tower(g, k, Q);
    g.pop();
  }
  return g;
}

/** A straight member of the truss between two points, `w` in the plane of the truss, `d` across it. */
function bar(g, a, b, w, d) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz);
  if (l < 0.05) return;
  g.push().at(a[0], a[1], a[2]).aim(dx, dy, dz);
  g.box({ w, h: l, d, open: 'tb' });
  g.pop();
}

/** Points of the top chord of one span: `[x, y]` at the panel points. */
function topChord(sp, n) {
  const ya = deckAt(sp.xa) - 1.2;
  const yb = deckAt(sp.xb) - 1.2;
  const rise = deckAt((sp.xa + sp.xb) / 2) + CROWN - (ya + yb) / 2;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = sp.xa + (sp.xb - sp.xa) * u;
    pts.push([x, ya + (yb - ya) * u + rise * 4 * u * (1 - u)]);
  }
  return pts;
}

/** One through-arch span: two trusses and the bracing between them. */
function span(g, Q, sp) {
  const n = g.far ? 8 : g.near ? PANELS : PANELS / 2;
  const top = topChord(sp, n);
  const bot = top.map(([x]) => [x, deckAt(x) + 0.75]);
  g.mat(Q.steel);
  for (const z of TRUSS_Z) {
    // top chord: a deep box girder, and from afar only that and the end posts
    for (let i = 0; i < n; i++) {
      bar(g, [top[i][0], top[i][1], z], [top[i + 1][0], top[i + 1][1], z], g.far ? 1.8 : 1.4, g.far ? 1.2 : 0.9);
    }
    if (g.far) continue;
    if (g.near) {
      // bottom chord along the kerb: a low steel wall between roadway and footway
      for (let i = 0; i < n; i++) {
        const x0 = bot[i][0], x1 = bot[i + 1][0];
        bar(g, [x0, bot[i][1] - 0.45, z], [x1, bot[i + 1][1] - 0.45, z], 0.9, 0.6);
      }
    }
    // verticals (hangers) and diagonals
    for (let i = 1; i < n; i++) {
      bar(g, [bot[i][0], bot[i][1], z], [top[i][0], top[i][1] - 0.6, z], g.near ? 0.5 : 0.7, 0.4);
    }
    if (g.near) {
      for (let i = 0; i < n; i++) {
        // diagonals fall towards mid-span (Pratt); the end panels are solid posts
        const mid = i < n / 2;
        const a = mid ? [bot[i + 1][0], bot[i + 1][1], z] : [bot[i][0], bot[i][1], z];
        const b = mid ? [top[i][0], top[i][1] - 0.6, z] : [top[i + 1][0], top[i + 1][1] - 0.6, z];
        if (i === 0 || i === n - 1) continue;
        bar(g, a, b, 0.35, 0.3);
      }
      // the end posts from the chord down to the bearing on the pier and the bank
      for (const i of [0, n]) bar(g, [top[i][0], top[i][1], z], [top[i][0], deckAt(top[i][0]) - 2.4, z], 1.4, 0.9);
    }
  }
  if (g.far) return;
  // lateral bracing between the trusses where it clears the roadway by 7 m
  g.mat(Q.steelDark);
  const z0 = TRUSS_Z[1], z1 = TRUSS_Z[0];
  let prev = -1;
  for (let i = 1; i < n; i++) {
    const y = top[i][1] - 0.5;
    if (y - deckAt(top[i][0]) < 7) {
      prev = -1;
      continue;
    }
    bar(g, [top[i][0], y, z0], [top[i][0], y, z1], 0.5, 0.5);
    if (g.near && prev > 0) {
      const yp = top[prev][1] - 0.5;
      bar(g, [top[prev][0], yp, z0], [top[i][0], y, z1], 0.3, 0.25);
      bar(g, [top[prev][0], yp, z1], [top[i][0], y, z0], 0.3, 0.25);
    }
    prev = i;
  }
}

/** A tower in its own frame: origin on the pier axis at y = 0 (world), the door faces −z (the roadway). */
function tower(g, k, Q) {
  const T = TOWER;
  const deck = deckAt(PIER_X);
  const base = WATER - 0.6;
  g.flood(1.0);
  // the foot, from the water to the deck: rusticated granite with a battered base course
  g.mat(Q.rustic);
  g.box({ w: T.w + 0.5, h: 1.4, d: T.w + 0.5, y: base, open: 'b' });
  g.box({ w: T.w, h: deck - base - 1.4, d: T.w, y: base + 1.4 });
  g.mat(Q.trim);
  g.box({ w: T.w + 0.35, h: 0.45, d: T.w + 0.35, y: deck });
  // the shaft, tapering a little, of smooth ashlar
  const y0 = deck + 0.45;
  const y1 = T.gallery;
  g.mat(Q.granite);
  if (!g.near) {
    g.box({ w: T.shaftW - 0.25, h: y1 - y0, d: T.shaftW - 0.25, y: y0 });
  } else {
    g.loft({
      rings: [k.rectPath(T.shaftW, T.shaftW).map(([x, z]) => [x, y0, z]), k.rectPath(T.shaftW - 0.5, T.shaftW - 0.5).map(([x, z]) => [x, y1, z])],
      closed: true,
    });
    // corner quoins as slightly proud strips
    if (g.near) {
      g.mat(Q.trim);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (let y = y0 + 0.6; y < y1 - 0.8; y += 1.4) {
            const w = (T.shaftW - 0.5 * ((y - y0) / (y1 - y0))) / 2;
            g.box({ w: 0.7, h: 0.7, d: 0.7, x: sx * (w - 0.3), y, z: sz * (w - 0.3) });
          }
        }
      }
    }
  }
  // the door to the roadway and narrow windows lighting the stair
  if (g.near) {
    g.mat(Q.door);
    g.box({ w: 1.3, h: 2.5, d: 0.1, y: y0, z: -T.shaftW / 2 - 0.01 });
    g.mat(Q.dark);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      for (const y of [y0 + 5.5, y0 + 10.5, y0 + 15]) {
        if (y > y1 - 2.5) continue;
        const w = (T.shaftW - 0.5 * ((y - y0) / (y1 - y0))) / 2;
        g.box({ w: 0.55, h: 1.8, d: 0.08, y, z: w + 0.01 });
      }
      g.pop();
    }
  }
  // the corbelled gallery with an iron railing
  g.mat(Q.trim);
  g.box({ w: T.shaftW - 0.2, h: 0.5, d: T.shaftW - 0.2, y: y1 - 0.5 });
  g.box({ w: T.w + 0.4, h: 0.45, d: T.w + 0.4, y: y1 });
  if (g.near) {
    g.mat(Q.iron);
    const r = (T.w + 0.3) / 2;
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.box({ w: T.w + 0.3, h: 0.06, d: 0.06, y: y1 + 1.4, z: r });
      for (let x = -r; x <= r + 1e-6; x += r / 4) g.box({ w: 0.05, h: 0.95, d: 0.05, x, y: y1 + 0.45, z: r });
      g.pop();
    }
  }
  // the lantern stage: an octagon with tall glazed openings
  const ly0 = y1 + 0.45;
  g.mat(Q.granite);
  g.cyl({ r: 2.1, h: T.lantern - ly0, y: ly0, sides: 8 });
  if (!g.near) {
    // from afar the glazing is a lit band round the octagon
    g.mat(Q.lamp).flood(0);
    g.cyl({ r: 2.13, h: 2.4, y: ly0 + 1.0, sides: 8, caps: false });
    g.flood(1.0);
  } else {
    g.mat(Q.lamp).flood(0);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      g.push().rotY((a * 180) / Math.PI).at(0, 0, 2.1 * Math.cos(Math.PI / 8) + 0.01);
      g.box({ w: 0.8, h: 2.4, d: 0.06, y: ly0 + 1.0 });
      g.pop();
    }
    g.flood(1.0);
  }
  g.mat(Q.trim);
  g.cyl({ r: 2.45, h: 0.35, y: T.lantern, sides: 8 });
  // the cap and the spike
  g.mat(Q.cap);
  g.cyl({ r: 2.3, r2: 0.25, h: T.cap - T.lantern - 0.35, y: T.lantern + 0.35, sides: 8 });
  g.mat(Q.iron);
  g.cyl({ r: 0.08, r2: 0.02, h: T.top - T.cap, y: T.cap, sides: 4 });
  if (!g.far) g.ball({ r: 0.18, y: T.cap + 0.3, segments: 8, rings: 5 });
}

export function collision(c) {
  for (const t of TOWERS) c.box({ x: t.x, z: t.z, w: TOWER.w, d: TOWER.w, y0: WATER - 0.6, y1: TOWER.top });
  // the bottom chords between roadway and footway
  for (const sp of SPANS) {
    const pts = topChord(sp, 8);
    for (let i = 0; i < 8; i++) {
      const xa = pts[i][0], xb = pts[i + 1][0];
      const y = Math.min(deckAt(xa), deckAt(xb));
      for (const z of TRUSS_Z) c.box({ x: (xa + xb) / 2, z, w: Math.abs(xb - xa), d: 0.7, y0: y - 0.3, y1: Math.max(deckAt(xa), deckAt(xb)) + 1.3 });
    }
  }
}
