/**
 * Соборная мечеть (1909–1920, N. Vasilyev with S. Krichinsky and A. von Hohen): northern Art Nouveau in rough grey
 * granite wearing a Samarkand dome. Dossier docs/style/landmarks.md §3.27.
 *
 * Local frame: origin on the axis of the portal and the dome, +z = azimuth 163° (towards Mecca and Kronverksky
 * Prospekt), +x = 73° (Konny Lane). Fitted to the OSM outline of way 28712430 and its parts (mosque.osm.json),
 * shifted 2 m so the axis is x = 0: the body x = ±16, z −23.3..23.5 with a low annex on the north-west; the dome
 * (⌀ 16.6 m, 22 → 39 m) centred at z = 6.7 over the southern half; the two minarets (22 → 48 m) at x = ±12.6,
 * z = −18.5 flanking the north front, where the main portal faces 343°.
 *
 * Parts: the body to 21 m with a crenellated parapet to 22 m, tall pointed-arch window recesses (dark glass with
 * mullions) in groups, a tiled frieze under the parapet; the drum banded with blue tile and a white script band;
 * the ribbed turquoise bulb (60 ribs) with a gilded crescent; the minarets of grey granite with stalactite corbels
 * under the balconies, blue-tiled lanterns and ribbed blue caps; the blue mosaic portal (16 × 11 m) round a deep
 * pointed niche with a honeycomb vault.
 */
const ID = 28712430;
const HX = 16, ZN = -23.3, ZS = 23.5;
const WALL = 21, PARAPET = 22;
const DZ = 6.7, DR = 8.3; // dome centre and drum radius
const MIN = [[-12.6, -18.5], [12.6, -18.5]];

export const meta = {
  id: 'mosque',
  name: 'Соборная мечеть',
  replaces: [ID],
  at: { e: 455.2, n: 1799.5 },
  facing: 163,
  ground: 'curb',
  radius: 40,
  height: 48.5,
  flood: { color: '#E6F0FF', strength: 1.0 },
  studio: { detail: [0, 14, -24, 40, 180, 8] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#8F8D89', { pattern: PATTERN.ashlar, param: 55 }),
    graniteRough: k.mat(KIND.stone, '#87857F', { pattern: PATTERN.rustic, param: 60 }),
    carved: k.mat(KIND.stone, '#9A9893'),
    joints: k.mat(KIND.stone, '#5C6064'),
    glass: k.mat(KIND.glass, '#1B2430'),
    frame: k.mat(KIND.iron, '#2A2C2E'),
    tileBlue: k.mat(KIND.glazed, '#1F5F8F'),
    tileTurq: k.mat(KIND.glazed, '#2C8FB0'),
    tileWhite: k.mat(KIND.glazed, '#E8ECEE'),
    dome: k.mat(KIND.glazed, '#2C8FB0', { pattern: PATTERN.ribs, param: 60 }),
    cap: k.mat(KIND.glazed, '#1F6F9F', { pattern: PATTERN.ribs, param: 16 }),
    roof: k.M.roof('#5A5E62'),
    gold: k.M.gold,
    door: k.M.wood('#4A3426'),
  };
}

/** Outline of a pointed (two-centred) arch opening `w` wide, `h` high to the apex, foot at y = 0; CCW. */
export function pointedOutline(w, h, n = 6) {
  const R = w * 0.82, hw = w / 2;
  const rise = Math.sqrt(R * R - (R - hw) * (R - hw));
  const hs = Math.max(0, h - rise);
  const pts = [[-hw, 0], [hw, 0], [hw, hs]];
  // right arc: centre (hw − R, hs), from angle 0 to the apex
  const top = Math.acos((R - hw) / R);
  for (let i = 1; i <= n; i++) {
    const t = (top * i) / n;
    pts.push([hw - R + R * Math.cos(t), hs + R * Math.sin(t)]);
  }
  for (let i = n - 1; i >= 0; i--) {
    const t = (top * i) / n;
    pts.push([-(hw - R + R * Math.cos(t)), hs + R * Math.sin(t)]);
  }
  return pts;
}

/** The body plan in kit order: the main block and the low north-west annex. */
function bodyRing() {
  return [[-HX, ZS], [HX, ZS], [HX, -21.5], [14.6, -21.5], [14.6, ZN], [-14.6, ZN], [-14.6, -21.7], [-15.8, -21.7], [-15.8, -18.6], [-18.5, -18.6], [-18.5, -8.5], [-HX, -8.5]];
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  g.flood(1);
  body(g, k, Q);
  portal(g, k, Q);
  dome(g, k, Q);
  for (const [x, z] of MIN) minaret(g, k, Q, x, z);
  return g;
}

/** A group of tall pointed-arch windows in a recess, on a wall facing +z at z = 0 of the current frame. */
function recess(g, k, Q, o) {
  const { x, y, w, h, n = 3 } = o;
  const out = pointedOutline(w, h, g.near ? 6 : 3).map(([px, py]) => [px + x, py + y]);
  const inner = pointedOutline(w - 0.6, h - 0.35, g.near ? 6 : 3).map(([px, py]) => [px + x, py + y + 0.05]);
  if (!g.near) {
    g.mat(Q.glass);
    g.extrude({ pts: inner, z0: 0, z1: 0.04, back: false, sides: false });
    return;
  }
  // the carved frame proud of the wall (its hole sides make the reveal), the glass set back in it
  g.mat(Q.carved);
  g.extrude({ pts: out, holes: [inner], z0: 0, z1: 0.35, back: false });
  g.mat(Q.glass);
  g.extrude({ pts: inner, z0: 0.02, z1: 0.04, back: false, sides: false });
  // mullions and transoms of the group
  g.mat(Q.frame);
  const iw = w - 0.6;
  for (let i = 1; i < n; i++) g.box({ w: 0.14, h: h - 1.2, d: 0.08, x: x - iw / 2 + (iw * i) / n, y: y + 0.1, z: 0.12 });
  for (const yy of [0.32, 0.62]) g.box({ w: iw, h: 0.12, d: 0.08, x, y: y + (h - 1.2) * yy, z: 0.12 });
}

function body(g, k, Q) {
  const ring = bodyRing();
  g.mat(Q.graniteRough);
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    plinth: { h: 1.0, proj: 0.15, mat: Q.joints },
    storeys: [{ h: 6.0, mat: Q.graniteRough }, { h: WALL - 7.0, mat: Q.granite }],
    bay: 100,
    trimMat: Q.carved,
    cornice: { h: 0.6, proj: 0.4 },
  });
  // the tiled frieze under the cornice and the crenellated parapet
  g.mat(Q.tileBlue);
  g.sweep({ path: ring, closed: true, y: WALL - 1.6, profile: [[0, 0], [0.05, 0], [0.05, 0.9], [0, 0.9]] });
  if (g.near) {
    g.mat(Q.tileWhite);
    g.sweep({ path: ring, closed: true, y: WALL - 1.25, profile: [[0.05, 0], [0.08, 0], [0.08, 0.2], [0.05, 0.2]] });
  }
  g.mat(Q.granite);
  g.sweep({ path: ring, closed: true, y: WALL + 0.6, profile: [[0, 0], [0, 0.5], [-0.5, 0.5], [-0.5, 0]] });
  if (g.near) {
    // merlons on the parapet
    const edges = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 3) continue;
      edges.push([a, b, len]);
    }
    for (const [a, b, len] of edges) {
      const deg = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI;
      g.push().at(a[0], 0, a[1]).rotY(deg);
      const n = Math.floor(len / 1.6);
      for (let i = 0; i < n; i++) g.box({ w: 0.8, h: 0.6, d: 0.5, x: (len / n) * (i + 0.5), y: WALL + 1.1, z: -0.25 });
      g.pop();
    }
  }
  g.mat(Q.roof).flood(0.3);
  g.prism({ pts: ring, y0: WALL + 0.5, y1: WALL + 0.6, sides: false, bottom: false });
  g.flood(1);
  // window recesses: on the long sides, on the south front, on the north front beside the portal
  const sides = [
    // [frame origin x, z, deg, centres]
    { a: [HX, ZS], deg: 90, len: ZS + 21.5, xs: [6.5, 15.5, 24.5, 33.5, 41] },
    { a: [-HX, -8.5], deg: -90, len: ZS + 8.5, xs: [5.5, 16, 26.5] },
    { a: [-HX, ZS], deg: 0, len: 2 * HX, xs: [6.5, 16, 25.5] },
  ];
  for (const s of sides) {
    g.push().at(s.a[0], 0, s.a[1]).rotY(s.deg);
    for (const x of s.xs) {
      recess(g, k, Q, { x, y: 2.2, w: 3.0, h: 5.0, n: 2 });
      recess(g, k, Q, { x, y: 8.5, w: 4.6, h: 9.0, n: 3 });
    }
    g.pop();
  }
  // north front: one tall recess each side of the portal
  g.push().at(14.6, 0, ZN).rotY(180);
  for (const x of [4.6, 24.6]) {
    recess(g, k, Q, { x: x, y: 2.2, w: 3.0, h: 5.0, n: 2 });
    recess(g, k, Q, { x: x, y: 8.5, w: 3.6, h: 8.0, n: 2 });
  }
  g.pop();
}

/** The north portal: a tiled pishtaq round a deep pointed niche with a honeycomb vault. */
function portal(g, k, Q) {
  const W = 11, H = 16.5, P = 2.2; // width, height, projection
  const nw = 6.4, nh = 12.5, nd = 2.0; // niche
  g.push().at(0, 0, ZN).rotY(180);
  // the frame block with the niche cut out
  const outer = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
  const hole = pointedOutline(nw, nh, g.near ? 8 : 4);
  g.mat(Q.tileBlue);
  g.extrude({ pts: outer, holes: g.near ? [hole] : [], z0: -0.2, z1: P });
  if (g.near) {
    // white and turquoise borders of the mosaic
    g.mat(Q.tileWhite);
    const band = (w, h, t) => [[[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], [[-w / 2 + t, 0.01], [w / 2 - t, 0.01], [w / 2 - t, h - t], [-w / 2 + t, h - t]]];
    const [b1o, b1i] = band(W - 0.5, H - 0.25, 0.35);
    g.extrude({ pts: b1o, holes: [b1i], z0: P, z1: P + 0.06, back: false });
    g.mat(Q.tileTurq);
    const [b2o, b2i] = band(W - 1.6, H - 1.2, 0.5);
    g.extrude({ pts: b2o, holes: [b2i, hole], z0: P, z1: P + 0.04, back: false });
    g.mat(Q.tileWhite);
    const arch = pointedOutline(nw + 0.7, nh + 0.45, g.near ? 8 : 4);
    g.extrude({ pts: arch, holes: [hole], z0: P, z1: P + 0.08, back: false });
    // the niche: back wall with the door, sides, the honeycomb vault
    g.mat(Q.tileTurq);
    g.push().at(0, 0, P - nd);
    g.extrude({ pts: hole, z0: -0.1, z1: 0, back: false, sides: false });
    g.mat(Q.door);
    g.extrude({ pts: pointedOutline(2.8, 5.2, 4), z0: 0, z1: 0.06, back: false });
    g.pop();
    g.mat(Q.tileBlue);
    g.extrude({ pts: hole, z0: P - nd, z1: P, front: false, back: false });
    if (g.near) {
      // stalactite cells: rows of small pointed niches stepping out
      g.mat(Q.tileWhite);
      const hs = nh - 3.2;
      for (let r = 0; r < 4; r++) {
        const y = hs + r * 0.75;
        const cnt = 7 - r;
        const span = nw * (1 - r * 0.2) - 0.4;
        for (let i = 0; i < cnt; i++) {
          const x = -span / 2 + (span * (i + 0.5)) / cnt;
          g.box({ w: span / cnt - 0.08, h: 0.65, d: 0.5 + r * 0.6, x, y, z: P - nd + 0.25 + r * 0.3 });
        }
      }
    }
  } else {
    // from afar: the white border, the turquoise pointed niche and the dark door painted on the block, so the
    // portal still reads as a pishtaq and not as a blue slab
    g.mat(Q.tileWhite);
    const t = 0.45;
    g.extrude({
      pts: [[-W / 2 + 0.25, 0], [W / 2 - 0.25, 0], [W / 2 - 0.25, H - 0.25], [-W / 2 + 0.25, H - 0.25]],
      holes: [[[-W / 2 + 0.25 + t, 0.01], [W / 2 - 0.25 - t, 0.01], [W / 2 - 0.25 - t, H - 0.25 - t], [-W / 2 + 0.25 + t, H - 0.25 - t]]],
      z0: P, z1: P + 0.06, back: false,
    });
    g.extrude({ pts: pointedOutline(nw + 0.7, nh + 0.45, 4), z0: P, z1: P + 0.05, back: false, sides: false });
    g.mat(Q.tileTurq);
    g.extrude({ pts: pointedOutline(nw, nh, 4), z0: P, z1: P + 0.09, back: false, sides: false });
    g.mat(Q.door);
    g.extrude({ pts: pointedOutline(2.8, 5.2, 3), z0: P, z1: P + 0.12, back: false, sides: false });
  }
  // the crown: a band of script and small crenels
  g.mat(Q.tileWhite);
  g.box({ w: W, h: 0.6, d: P + 0.4, y: H, z: (P - 0.2) / 2 + 0.1 });
  g.pop();
}

function dome(g, k, Q) {
  g.push().at(0, 0, DZ);
  const seg = g.seg(48, 16, 12);
  // the drum: granite base, blue tile with a white script band
  g.mat(Q.granite);
  g.cyl({ r: DR + 0.2, h: 2.0, y: WALL - 1.0, segments: seg, caps: false });
  g.mat(Q.tileBlue);
  g.cyl({ r: DR, h: 5.0, y: WALL + 1.0, segments: seg, caps: false });
  if (g.near) {
    g.mat(Q.tileWhite);
    g.cyl({ r: DR + 0.05, h: 0.8, y: WALL + 3.9, segments: seg, caps: false });
    g.mat(Q.tileTurq);
    g.cyl({ r: DR + 0.08, h: 0.35, y: WALL + 1.2, segments: seg, caps: false });
    // windows round the drum
    g.mat(Q.glass);
    for (let i = 0; i < 16; i++) {
      g.push().rotY(i * 22.5 + 11.25).at(0, 0, DR + 0.06);
      g.extrude({ pts: pointedOutline(1.0, 2.0, 3).map(([x, y]) => [x, y + WALL + 1.6]), z0: 0, z1: 0.02, back: false, sides: false });
      g.pop();
    }
  }
  g.mat(Q.tileTurq);
  g.cyl({ r: DR + 0.35, r2: DR + 0.1, h: 0.5, y: WALL + 6.0, segments: seg });
  // the ribbed bulb: slightly wider than the drum, drawn up to a point
  const y0 = WALL + 6.5, H = 39 - y0; // a tall bulb (dossier §3.27): 11.5 m over a 5 m drum
  const prof = [];
  const n = g.seg(16, 7, 6);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // a melon: bulges to 1.08 DR low down, then curves in to the tip
    const r = DR * (0.98 + 0.16 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (t < 0.6 ? 1 : 0.5)) * Math.cos(t ** 1.6 * Math.PI * 0.5) ** 0.85;
    prof.push([Math.max(0.15, r), y0 + H * (1 - (1 - t) ** 1.35) * 0.98]);
  }
  prof.push([0, 39]);
  g.mat(Q.dome).flood(0.9);
  g.lathe({ profile: prof, segments: g.seg(60, 20, 12), lobes: g.near ? 60 : 0, lobeDepth: 0.012, crease: 60 });
  // finial and the crescent
  g.mat(Q.gold).flood(1.2);
  g.cyl({ r: 0.12, r2: 0.06, h: 2.2, y: 38.8, segments: 6 });
  g.ball({ r: 0.3, y: 39.6, segments: 8, rings: 5 });
  crescent(g, 41.0, 0.7);
  g.flood(1);
  g.pop();
}

function crescent(g, y, R) {
  const pts = [];
  const n = g.seg(10, 6, 4);
  for (let i = 0; i <= n; i++) {
    const t = (-120 + (240 * i) / n) * (Math.PI / 180);
    pts.push([R * Math.sin(t), y + R * Math.cos(t), 0]);
  }
  g.tube({ path: pts, radii: pts.map((_, i) => 0.05 + 0.1 * Math.sin((i / n) * Math.PI)), segments: 5 });
}

function minaret(g, k, Q, x, z) {
  g.push().at(x, 0, z);
  const seg = g.seg(20, 8, 8);
  // the shaft from the roof, banded courses of grey granite
  g.mat(Q.granite);
  g.cyl({ r: 2.1, r2: 1.95, h: 35.5 - WALL, y: WALL, segments: seg, caps: false });
  if (g.near) {
    g.mat(Q.carved);
    for (const y of [26, 30.5]) g.cyl({ r: 2.12, h: 0.45, y, segments: seg, caps: false });
    g.mat(Q.tileBlue);
    g.cyl({ r: 2.03, h: 0.9, y: 33.2, segments: seg, caps: false });
  }
  // stalactite corbel under the balcony and the balcony with its parapet
  g.mat(Q.carved);
  g.lathe({ profile: [[1.95, 35.5], [2.2, 35.9], [2.35, 36.0], [2.55, 36.4], [2.7, 36.5], [2.95, 36.9]], segments: seg, lobes: g.near ? 16 : 0, lobeDepth: 0.05 });
  g.cyl({ r: 2.95, h: 0.25, y: 36.9, segments: seg });
  g.mat(Q.granite);
  g.cyl({ r: 2.9, h: 1.0, y: 37.15, segments: seg, caps: false });
  if (g.near) g.cyl({ r: 2.75, h: 1.0, y: 37.15, segments: seg, caps: false });
  // the blue-tiled lantern with arched openings
  g.mat(Q.tileBlue);
  g.cyl({ r: 1.45, h: 5.0, y: 37.15, segments: seg, caps: false });
  if (g.near) {
    g.mat(Q.glass);
    for (let i = 0; i < 6; i++) {
      g.push().rotY(i * 60).at(0, 0, 1.47);
      g.extrude({ pts: pointedOutline(0.75, 2.2, 3).map(([px, py]) => [px, py + 38.6]), z0: 0, z1: 0.02, back: false, sides: false });
      g.pop();
    }
    g.mat(Q.tileWhite);
    g.cyl({ r: 1.5, h: 0.35, y: 41.6, segments: seg, caps: false });
  }
  g.mat(Q.tileTurq);
  g.cyl({ r: 1.75, r2: 1.6, h: 0.4, y: 42.15, segments: seg });
  // the ribbed cap
  g.mat(Q.cap);
  g.lathe({ profile: [[1.55, 42.55], [1.62, 43.3], [1.4, 44.3], [0.9, 45.2], [0.3, 46.0], [0.05, 46.4]], segments: g.seg(24, 8, 8), lobes: g.near ? 16 : 0, lobeDepth: 0.04 });
  g.mat(Q.gold);
  g.cyl({ r: 0.06, h: 1.0, y: 46.3, segments: 5 });
  crescent(g, 47.6, 0.38);
  g.pop();
}

export function collision(c) {
  c.ring(bodyRing(), 0, PARAPET);
  c.floor(bodyRing(), WALL + 0.6);
  c.cylinder({ x: 0, z: DZ, r: DR, y0: WALL, y1: 37 });
  for (const [x, z] of MIN) c.cylinder({ x, z, r: 2.1, n: 10, y0: WALL, y1: 42 });
  c.box({ x: 0, z: ZN - 1.1, w: 11, d: 2.2, y0: 0, y1: 16.5 });
}
