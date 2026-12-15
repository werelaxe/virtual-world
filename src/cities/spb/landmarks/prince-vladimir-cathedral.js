/**
 * Князь-Владимирский собор (A. Rinaldi and I. Starov, 1765–1789), Petrograd Side: seen across the Malaya Neva from
 * the Strelka. Dossier docs/style/landmarks.md §4.2 "The rest of the ring": five domes, a three-tier bell tower
 * 57 m; yellow walls `#ECD484`, white pilasters, five dark grey domes with gilt crosses.
 *
 * Fitted to the OSM parts (`prince-vladimir-cathedral.osm.json`, local frame below): the body 59.6 × 28.2 m with the
 * apse at the east end (x −29.8) and the west porch (x 27..29.8); four corner drums 7 m across at (−17.7, ±9.0)
 * and (0.2, ±9.0); the central drum 12.7 m across at (−8.7, 0); the bell tower over the west bay at (19.5, 0.2),
 * 10.2 × 9.7 m below and 7 m square above. Heights [E] except the 57 m of the tower: walls with their cornice to
 * 13 m, corner domes with crosses to ≈ 28 m, the central dome with its cross to ≈ 36 m.
 *
 * Local frame: origin = the middle of the OSM outline; +z = 9° (the north side faces it), +x = 279° (west, towards
 * the bell tower); −x is the altar end.
 */
const ID = 109067002;
const CORNICE = 13;
const ROOF_H = 2.4;
const CORNERS = [[-17.7, -9.0], [0.2, -9.0], [0.2, 9.0], [-17.7, 9.0]];
const CENTRE = [-8.7, 0];
const TOWER = [19.5, 0.2];

export const meta = {
  id: 'prince-vladimir-cathedral',
  name: 'Князь-Владимирский собор',
  replaces: [ID],
  at: { e: -1133.6, n: 1409.3 },
  facing: 9,
  ground: 'curb',
  radius: 34,
  height: 57,
  flood: { color: '#FFE6C0', strength: 1.1 },
  studio: { detail: [-8.7, 22, 0, 45, 160, 12] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    wall: k.mat(KIND.plaster, '#ECD484'),
    white: k.mat(KIND.plaster, '#F1ECE0'),
    plinth: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 30 }),
    roof: k.mat(KIND.roof, '#5B6062'),
    dome: k.mat(KIND.roof, '#474C50', { pattern: PATTERN.ribs, param: 16 }),
    dark: k.mat(KIND.glass, '#1B2430'),
    gold: k.M.gold,
  };
}

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length >= 8) return o.ring;
  return [[-22.8, 14.3], [27.2, 14.1], [27.2, 7.5], [29.8, 7.5], [29.8, -7.2], [27.1, -7.2], [27.1, -14.1], [-22.9, -14.0], [-22.9, -6.6], [-27.1, -5.2], [-29.8, 0], [-27.7, 5.4], [-22.8, 7.3]];
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);

  /* ------------------------------------------------------------------ the body */
  const ring = g.far ? [[-22.8, 14.2], [27.2, 14.2], [27.2, 7.5], [29.8, 7.5], [29.8, -7.2], [27.2, -7.2], [27.2, -14.1], [-22.8, -14.1], [-22.8, -6.6], [-29.8, 0], [-22.8, 7.3]] : ringOf(env);
  const W = { w: 1.5, h: 3.2, head: 'round', surround: { type: 'architrave', w: 0.18 }, lit: 0.25 };
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.2,
    margin: 1.2,
    plinth: { h: 1.0, proj: 0.15, mat: Q.plinth },
    storeys: [
      { h: 6.2, mat: Q.wall, window: { ...W, h: 3.6, sill: 1.3 }, belt: { h: 0.35, proj: 0.15 } },
      { h: 4.6, mat: Q.wall, window: { ...W, w: 1.3, h: 2.2, sill: 1.1 } },
    ],
    trimMat: Q.white,
    orders: g.near ? [{ order: 'tuscan', type: 'pilaster', d: 0.6, from: 0, to: 1, pair: false }] : [],
    cornice: { h: CORNICE - 11.8, proj: 0.6 },
  });
  // pediments over the middle of the north and south fronts, on the axis of the central dome
  for (const s of [1, -1]) {
    g.push().at(CENTRE[0], CORNICE, s * 14.15).rotY(s > 0 ? 0 : 180);
    g.mat(Q.white);
    g.pediment({ w: 14, rise: 3.0, type: 'triangle', y: 0, z: 0.25, depth: 1.0, tympanumMat: Q.wall });
    g.pop();
  }
  // the roofs: a low hipped roof over the nave, a half cone over the apse
  g.mat(Q.roof).flood(0.4);
  g.prism({ pts: ring, y0: CORNICE - 0.1, y1: CORNICE, sides: false, bottom: false });
  g.roof({ path: [[-22.8, 14.0], [27.0, 14.0], [27.0, -13.9], [-22.8, -13.9]], y: CORNICE, h: ROOF_H, run: 6 });
  g.push().at(-22.8, CORNICE, 0);
  g.lathe({ profile: [[7.2, 0], [5.0, 1.0], [0.2, ROOF_H]], segments: g.seg(16, 8, 6), sweep: 180, start: 180 });
  g.pop();
  g.flood(1);

  /* ------------------------------------------------------------------ the five domes */
  for (const [x, z] of CORNERS) cupola(g, Q, { x, z, r: 3.1, y0: CORNICE + 1.0, drum: 6.0, domeH: 3.8, cross: 2.2 });
  cupola(g, Q, { x: CENTRE[0], z: CENTRE[1], r: 5.8, y0: CORNICE + ROOF_H - 0.6, drum: 9.0, domeH: 6.6, cross: 2.8, windows: 8 });

  /* ------------------------------------------------------------------ the bell tower */
  belfry(g, k, Q);
  return g;
}

/**
 * A drum with windows, a cornice, a helmet dome, a small lantern with its cupola and a gilt cross, centred at
 * (x, z): radius `r`, the drum from y0 for `drum` metres.
 */
function cupola(g, Q, { x, z, r, y0, drum, domeH, cross, windows = 4 }) {
  const seg = g.seg(24, 12, 8);
  g.push().at(x, 0, z);
  g.mat(Q.wall);
  g.cyl({ r, h: drum, y: y0, segments: seg, caps: false });
  g.mat(Q.white);
  g.cyl({ r: r + 0.25, h: 0.5, y: y0 + drum - 0.5, segments: seg });
  if (!g.far) {
    // arched windows round the drum and pilaster strips between them
    for (let i = 0; i < windows; i++) {
      g.push().rotY((i * 360) / windows + 45);
      g.mat(Q.dark);
      g.box({ w: r * 0.42, h: drum * 0.5, d: 0.06, y: y0 + drum * 0.22, z: r + 0.01 });
      if (g.near) {
        g.mat(Q.white);
        g.box({ w: r * 0.42 + 0.3, h: 0.18, d: 0.12, y: y0 + drum * 0.72, z: r + 0.02 });
        g.push().rotY(180 / windows);
        g.box({ w: 0.4, h: drum - 0.5, d: 0.16, y: y0, z: r + 0.04 });
        g.pop();
      }
      g.pop();
    }
  }
  // the helmet dome
  g.mat(Q.dome).flood(0.8);
  const yd = y0 + drum;
  g.lathe({ profile: [[r + 0.1, yd], [r * 0.98, yd + domeH * 0.35], [r * 0.8, yd + domeH * 0.7], [r * 0.45, yd + domeH * 0.93], [r * 0.18, yd + domeH]], segments: seg, capTop: true });
  // lantern and its cupola
  const rl = Math.max(0.45, r * 0.2), yl = yd + domeH - 0.1, hl = r * 0.4;
  g.mat(Q.wall).flood(1);
  g.cyl({ r: rl, h: hl, y: yl, segments: g.seg(10, 6, 5), caps: false });
  g.mat(Q.dome);
  g.lathe({ profile: [[rl + 0.1, yl + hl], [rl * 0.8, yl + hl + rl * 0.6], [0.06, yl + hl + rl * 1.3]], segments: g.seg(10, 6, 5) });
  // the gilt cross on a small ball
  g.mat(Q.gold).flood(1.4);
  const yc = yl + hl + rl * 1.3;
  g.ball({ r: 0.2, y: yc + 0.1, segments: 8, rings: 5 });
  g.box({ w: 0.12, h: cross, d: 0.12, y: yc + 0.2 });
  g.box({ w: cross * 0.45, h: 0.12, d: 0.12, y: yc + 0.2 + cross * 0.68 });
  if (g.near) g.box({ w: cross * 0.3, h: 0.1, d: 0.1, y: yc + 0.2 + cross * 0.85 });
  g.pop();
}

/** The three-tier bell tower over the west bay, its cupola and spire to 57 m. */
function belfry(g, k, Q) {
  const [tx, tz] = TOWER;
  g.push().at(tx, 0, tz);
  const tiers = [
    { w: 10.2, d: 9.7, y0: CORNICE, h: 9.0 },
    { w: 7.0, d: 7.0, y0: CORNICE + 9.0, h: 9.5 },
    { w: 5.4, d: 5.4, y0: CORNICE + 18.5, h: 7.5 },
  ];
  for (const t of tiers) {
    g.mat(Q.wall);
    g.box({ w: t.w, h: t.h - 0.7, d: t.d, y: t.y0 });
    g.mat(Q.white);
    g.box({ w: t.w + 0.5, h: 0.7, d: t.d + 0.5, y: t.y0 + t.h - 0.7 });
    if (g.far) continue;
    // arched openings of the bells on all four faces, corner pilasters
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * 90);
      const half = s % 2 ? t.w / 2 : t.d / 2, face = s % 2 ? t.d : t.w;
      g.mat(Q.dark);
      g.box({ w: face * 0.3, h: t.h * 0.55, d: 0.06, y: t.y0 + t.h * 0.15, z: half + 0.01 });
      if (g.near) {
        g.mat(Q.white);
        g.box({ w: face * 0.3 + 0.4, h: 0.22, d: 0.12, y: t.y0 + t.h * 0.7, z: half + 0.02 });
        for (const sx of [-1, 1]) g.box({ w: 0.6, h: t.h - 0.7, d: 0.14, x: sx * (face / 2 - 0.3), y: t.y0, z: half + 0.03 });
      }
      g.pop();
    }
  }
  // the cupola and the spire
  const y = CORNICE + 26;
  g.mat(Q.dome).flood(0.8);
  g.lathe({ profile: [[3.0, y], [2.9, y + 1.2], [2.2, y + 2.6], [1.0, y + 3.4], [0.5, y + 3.7]], segments: g.seg(16, 8, 6) });
  g.mat(Q.wall).flood(1);
  g.cyl({ r: 0.7, h: 2.2, y: y + 3.6, segments: g.seg(8, 6, 4), caps: false });
  g.mat(Q.dome).flood(0.8);
  g.lathe({ profile: [[0.85, y + 5.8], [0.5, y + 7.5], [0.06, 54.8]], segments: g.seg(8, 6, 4) });
  g.mat(Q.gold).flood(1.4);
  g.ball({ r: 0.22, y: 54.9, segments: 8, rings: 5 });
  g.box({ w: 0.12, h: 2.0, d: 0.12, y: 55.0 });
  g.box({ w: 0.9, h: 0.12, d: 0.12, y: 56.3 });
  g.pop();
}

export function collision(c, env) {
  const ring = ringOf(env);
  c.ring(ring, 0, CORNICE);
  c.box({ x: TOWER[0], z: TOWER[1], w: 10.2, d: 9.7, y0: 0, y1: CORNICE + 26 });
}
