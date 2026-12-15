/**
 * Благовещенский мост: what the bridges layer does not draw. Dossier docs/style/landmarks.md §4.2: "Low and flat,
 * so ships and the far bank dominate … Two small control pavilions on the middle piers".
 *
 * The baked outline of the bridge (piece 69, bake of 2026-12) has four round platforms at deck level, one on each
 * side of the two piers that carry the opening span: they are the heads of those piers. This model gives each
 * platform its granite pier head (a half-round granite body from the river bed up under the deck, with a moulded
 * band), and puts the two operators' pavilions on the downstream pair: small octagonal kiosks [E] with tall glazed
 * sides, a cornice and a low ribbed metal dome with a finial. The deck, railings, lamps and the steel spans are
 * the bridges layer's.
 *
 * Local frame: origin = the south (Admiralty side) end of the bridge axis, planar (−1379.83, −619.33); +x = 334.4°
 * along the bridge to Vasilievsky Island, +z = 64.4° (upstream). The platforms (baked outline, metres along the axis
 * and to the side): at 126.2 and 177.1 m along; downstream (−z) the deck edge is 26.8 m from the axis and the
 * platforms reach 29.7 m, upstream (+z) the edge is 10.7 m and they reach 18.5 m. The deck follows the shared
 * profile (L 332.26, rise 6.09, ramp 0.5), absolute world heights.
 */
import { deckProfile } from '../../../world/bridges.js';

const PROF = { L: 332.26, rise: 6.09, ramp: 0.5, th: 2.2 };
const WATER = -2.6;
const HEADS = [
  { x: 126.2, z: -26.8, side: -1, pavilion: true },
  { x: 177.1, z: -26.8, side: -1, pavilion: true },
  { x: 126.3, z: 10.7, side: 1 },
  { x: 177.0, z: 10.7, side: 1 },
];
const HEAD_R = 4.8; // half-round head, along the bridge
const HEAD_OUT = 3.0; // how far the platform stands out of the deck edge
const PAV_R = 1.55; // octagonal pavilion, circumradius
const PAV_H = 2.75;

function deckAt(x) {
  return deckProfile(PROF, x, 0.15);
}

export const meta = {
  id: 'blagoveshchensky-bridge',
  name: 'Благовещенский мост',
  replaces: [],
  at: { e: -1379.83, n: -619.33 },
  facing: 64.4,
  ground: 'road',
  radius: 120,
  height: 13,
  flood: { color: '#FFE2BC', strength: 0.8 },
  studio: { detail: [126.2, 6, -28, 10, 240, 12] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 50 }),
    granitePlain: k.mat(KIND.stone, '#9E8A82'),
    iron: k.mat(KIND.iron, '#2B302E'),
    trim: k.mat(KIND.iron, '#3A4440'),
    roof: k.mat(KIND.roof, '#4A5652', { pattern: PATTERN.ribs, param: 12 }),
    gold: k.mat(KIND.bronze, '#F0C454', { flood: 1.4 }),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const h of HEADS) {
    const y = deckAt(h.x);
    g.push().at(h.x, 0, h.z);
    if (h.side < 0) g.rotY(180); // local +z of the head points out of the deck
    pierHead(g, Q, y);
    if (h.pavilion) {
      g.push().at(0, 0, HEAD_OUT * 0.45);
      pavilion(g, k, Q, y);
      g.pop();
    }
    g.pop();
  }
  return g;
}

/** Plan of the half-round head: from the deck edge (z = 0) out to HEAD_OUT, `grow` metres larger. */
function headRing(g, grow = 0) {
  const r = HEAD_R + grow, n = g.near ? 14 : 4;
  const pts = [[-r, -0.4]];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    pts.push([Math.cos(a) * r, Math.max(-0.4, Math.sin(a) * (HEAD_OUT + grow))]);
  }
  return pts;
}

/** The granite pier head under a platform, from the river bed to the underside of the deck slab. */
function pierHead(g, Q, y) {
  g.flood(0.7);
  g.mat(Q.granite);
  if (!g.near) {
    g.prism({ pts: headRing(g, 0.3), y0: WATER - 0.5, y1: y - 0.55, bottom: false });
    return;
  }
  g.prism({ pts: headRing(g, 0.6), y0: WATER - 1.4, y1: WATER + 0.9, bottom: false });
  g.prism({ pts: headRing(g, 0.25), y0: WATER + 0.9, y1: y - 0.9, bottom: false });
  {
    g.mat(Q.granitePlain);
    g.prism({ pts: headRing(g, 0.45), y0: y - 0.9, y1: y - 0.55, bottom: false });
  }
}

/** An octagonal operators' kiosk standing on the platform at deck height `y`. */
function pavilion(g, k, Q, y) {
  const R = PAV_R;
  g.flood(0.9);
  g.mat(Q.granitePlain);
  g.cyl({ r: R + 0.15, h: 0.4, y, sides: 8 });
  if (!g.near) {
    // from afar: the glazed octagon under its dome
    g.mat({ ...k.M.glass, aux: g.litAux(0.85) });
    g.cyl({ r: R, h: PAV_H + 0.2, y: y + 0.4, sides: 8, caps: false });
    g.mat(Q.roof);
    g.cyl({ r: R + 0.15, r2: 0.15, h: 1.2, y: y + 0.6 + PAV_H, sides: 8 });
    return;
  }
  // eight posts with glass between: the posts as an octagonal iron frame, the glass lit at night
  const y0 = y + 0.4, y1 = y0 + PAV_H;
  g.mat(Q.iron);
  g.cyl({ r: R, h: 0.75, y: y0, sides: 8, caps: false });
  if (g.near) {
    // the door towards the deck and a transom bar round the glazing
    g.box({ w: 0.8, h: PAV_H - 0.5, d: 0.08, y: y0 + 0.05, z: -(R * Math.cos(Math.PI / 8)) - 0.02 });
    g.cyl({ r: R + 0.01, h: 0.08, y: y0 + PAV_H - 0.75, sides: 8, caps: false });
  }
  g.mat({ ...k.M.glass, aux: g.litAux(0.85) });
  g.cyl({ r: R - 0.06, h: PAV_H - 0.95, y: y0 + 0.75, sides: 8, caps: false });
  if (!g.far) {
    g.mat(Q.iron);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      g.box({ w: 0.12, h: PAV_H - 0.95, d: 0.12, x: Math.sin(a) * (R - 0.02), y: y0 + 0.75, z: Math.cos(a) * (R - 0.02) });
    }
  }
  g.mat(Q.trim);
  g.cyl({ r: R, h: 0.2, y: y1 - 0.2, sides: 8 });
  g.cyl({ r: R + 0.22, r2: R + 0.1, h: 0.22, y: y1, sides: 8 });
  // the low ribbed dome and its finial
  g.mat(Q.roof);
  const n = g.near ? 8 : 3;
  const prof = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    prof.push([Math.max(0.06, (R + 0.05) * Math.cos((t * Math.PI) / 2)), y1 + 0.22 + 1.05 * Math.sin((t * Math.PI) / 2)]);
  }
  g.lathe({ profile: prof, segments: g.near ? 16 : 8, capTop: true });
  g.mat(Q.gold);
  g.cyl({ r: 0.05, r2: 0.02, h: 0.6, y: y1 + 1.25, sides: 4 });
  if (!g.far) g.ball({ r: 0.1, y: y1 + 1.35, segments: 6, rings: 4 });
}

export function collision(c) {
  for (const h of HEADS) {
    if (!h.pavilion) continue;
    const y = deckAt(h.x);
    c.cylinder({ x: h.x, z: h.z - HEAD_OUT * 0.45, r: PAV_R + 0.15, n: 8, y0: y, y1: y + 0.4 + PAV_H + 1.3 });
  }
}
