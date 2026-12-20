/**
 * Крейсер «Аврора» (protected cruiser of the Diana class, launched 1900; museum ship since 1956), moored at the
 * Petrogradskaya Embankment. Dossier docs/style/landmarks.md §3.22.
 *
 * Local frame: origin on the waterline amidships (ground = the water level, world y −2.6); +z = the bow, azimuth
 * 156° (upstream towards the Neva); +x = 66° (port, the river side); the quay is on the starboard side (−x).
 *
 * Fitted to the OSM outline of relation 3272566 and its parts (aurora.osm.json): the hull from z = −60.6 (stern)
 * to 61.4 (stem), 15.2 m across the deck (the tumblehome brings it to 16.8 m at the waterline, dossier); the
 * forecastle from z = 36 to the bow; the three funnels at z = 23.9, 12.2, 0.6; the foremast at z = 29.2 and the
 * mainmast at −27.5; the bridge at z ≈ 32. Heights follow the dossier (freeboard 5.4 m, forecastle +2.4 m,
 * funnels ≈ 23 m, masts ≈ 39 m) rather than the OSM heights, which are rounded.
 *
 * Detail: ram bow, two rows of portholes, 12 broadside guns behind shields plus the bow gun of 1917 (with its
 * brass plate) and the stern gun, the conning tower and the open bridge with wings, cowl ventilators, ten boats on
 * the skid beams, the aft bridge with a searchlight, the jack and the St Andrew's ensign, two gangways to the quay.
 */
const L_BOW = 61.4, L_STERN = -60.6;
const D = 5.6; // main deck above the waterline
const FD = 8.0; // forecastle deck
const FC = 36; // aft end of the forecastle
const FUNNELS = [23.9, 12.2, 0.6];
const MASTS = [{ z: 29.2, top: 39, plat: 21.5, yards: [[24.5, 16], [33.5, 11]] }, { z: -27.5, top: 37, plat: 20.5, yards: [[23, 15], [32, 10]] }];
const GUNS = [36.5, 26.5, 14, 3, -13, -30.5];
const QUAY_X = -28.8; // starboard: the edge of the Petrovskaya Embankment (shore field of the baked water, probed)
const QUAY_Y = 2.75; // the quay top above the water

export const meta = {
  id: 'aurora',
  name: 'Крейсер «Аврора»',
  replaces: [-3272566],
  at: { e: 1229.0, n: 1824.5 },
  facing: 156,
  ground: -2.6,
  radius: 66,
  height: 41,
  flood: { color: '#FFF4E0', strength: 0.55 },
  studio: { detail: [0, 10, 40, 34, 60, 14] },
};

function palette(k) {
  const { KIND } = k;
  return {
    hull: k.mat(KIND.iron, '#8E9496'),
    band: k.mat(KIND.flat, '#1E1F20'),
    red: k.mat(KIND.flat, '#7A2E26'),
    deck: k.mat(KIND.wood, '#A98B62', { pattern: k.PATTERN.planks, param: 0 }),
    buff: k.mat(KIND.iron, '#D8B45A'),
    black: k.mat(KIND.iron, '#1E1F20'),
    cowl: k.mat(KIND.flat, '#B0302A'),
    grey: k.mat(KIND.iron, '#7E8486'),
    port: k.mat(KIND.flat, '#1A1C1E'),
    white: k.mat(KIND.flat, '#E9E8E2'),
    wood: k.M.wood('#7A5532'),
    brass: k.M.gold,
    flagW: k.mat(KIND.flat, '#F2F2EE'),
    flagB: k.mat(KIND.flat, '#1C3F94'),
    flagR: k.mat(KIND.flat, '#C8242C'),
  };
}

/** Half-width of the deck edge at `z` (fitted to the OSM outline). */
function halfDeck(z) {
  if (z >= 30) {
    // the bow: from 7.6 at z = 30 to a sharp stem (a fine cruiser entrance, ≈ 20° each side at the stem; the
    // elliptical plan of the first build read as a blunt barge nose from the quay)
    const t = Math.min(1, (z - 30) / (L_BOW - 30));
    return 7.6 * Math.max(0, 1 - t ** 1.7);
  }
  if (z <= -36) {
    const t = Math.min(1, (-36 - z) / (-36 - L_STERN));
    return 7.4 * Math.sqrt(Math.max(0, 1 - t ** 2.6)) + (t > 0.99 ? 0 : 0);
  }
  if (z < -26) return 7.6 - ((-26 - z) / 10) * 0.2;
  return 7.6;
}
/** Half-width of the hull at height `y` above the waterline (tumblehome: wider at the water). */
function halfAt(z, y, top) {
  const b = halfDeck(z);
  const t = Math.max(0, Math.min(1, (top - y) / top));
  return b * (1 + 0.1 * t);
}
/** Deck height at `z` (the forecastle with a slight sheer to the stem). */
function deckAt(z) {
  if (z >= FC) return FD + Math.max(0, (z - 50) / 11.4) * 0.5;
  return D + Math.max(0, (-40 - z) / 20) * 0.25;
}

/** Stations of the hull between z0 and z1. */
function stations(z0, z1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // denser towards the ends
    out.push(z0 + (z1 - z0) * t);
  }
  return out;
}

/**
 * One loft of the hull skin between heights `ya` and `yb` (or the deck when `yb` is null) over the stations: a
 * U-section, port side down and up the starboard side. At the bow the stem rakes forward below the water (ram).
 */
function hullSkin(g, zs, ya, yb, closeEnd) {
  const rings = [];
  for (const z of zs) {
    const top = yb === null ? deckAt(z) : Math.min(yb, deckAt(z));
    const ys = [top, (top + ya) / 2, ya];
    const ring = [];
    const ramShift = (y) => (z > L_BOW - 6 ? Math.max(0, -y) * 0.7 * ((z - (L_BOW - 6)) / 6) : 0);
    for (const y of ys) ring.push([halfAt(z, y, deckAt(z)), y, z + ramShift(y)]);
    for (const y of ys.slice().reverse()) ring.push([-halfAt(z, y, deckAt(z)), y, z + ramShift(y)]);
    rings.push(ring);
  }
  g.loft({ rings, closed: false, smooth: true, capEnd: closeEnd, capStart: false });
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  // the floodlights from the quay graze the grey hull; at 0.9 it burned to white at night (c-aurora-night)
  g.flood(0.5);
  hull(g, Q);
  superstructure(g, Q);
  funnels(g, Q);
  masts(g, Q);
  guns(g, Q);
  if (g.near) boats(g, Q);
  flags(g, Q);
  if (!g.far) gangways(g, Q);
  return g;
}

function hull(g, Q) {
  const nMain = g.seg(26, 10, 10), nBow = g.seg(14, 5, 5);
  const zsMain = stations(L_STERN + 0.05, FC, nMain);
  const zsBow = stations(FC, L_BOW - 0.02, nBow);
  // the skin: red below the water, the black boot-topping band, grey above
  for (const [zs, last] of [[zsMain, false], [zsBow, true]]) {
    g.mat(Q.red);
    if (g.near) hullSkin(g, zs, -1.6, -0.15, last);
    g.mat(Q.band);
    hullSkin(g, zs, g.near ? -0.15 : -1.0, 0.55, last);
    g.mat(Q.hull);
    hullSkin(g, zs, 0.55, null, last);
  }
  // the stern end and the bulkhead at the aft end of the forecastle
  g.mat(Q.hull);
  {
    const z = FC, top = FD, bot = D;
    const hb = halfAt(z, bot, top), ht = halfDeck(z);
    g.face([[-hb, bot, z], [hb, bot, z], [ht, top, z], [-ht, top, z]].reverse());
  }
  // decks
  g.mat(Q.deck);
  const edge = (zs, side) => zs.map((z) => [side * halfDeck(z) * 0.995, z]);
  const mainDeck = [...edge(zsMain, 1), ...edge(zsMain.slice().reverse(), -1)];
  g.prism({ pts: mainDeck, y0: D - 0.05, y1: D, sides: false, bottom: false });
  const fcDeck = [...edge(zsBow, 1), ...edge(zsBow.slice().reverse(), -1)];
  g.prism({ pts: fcDeck, y0: FD - 0.05, y1: FD + 0.25, sides: false, bottom: false });
  // portholes: two rows on the main hull, one under the forecastle deck
  if (g.near) {
    g.mat(Q.port);
    const s = g.near ? 0.42 : 0.5;
    const rows = [[2.3, -46, FC - 1, 3.0], [3.7, -44, FC - 1, 3.0], [6.6, FC + 1, 52, 2.6]];
    for (const [y, z0, z1, step] of rows) {
      for (let z = z0; z <= z1; z += step) {
        const top = deckAt(z);
        for (const side of [-1, 1]) {
          const x = side * (halfAt(z, y, top) + 0.04);
          if (side > 0) g.quad([x, y - s / 2, z + s / 2], [x, y - s / 2, z - s / 2], [x, y + s / 2, z - s / 2], [x, y + s / 2, z + s / 2]);
          else g.quad([x, y - s / 2, z - s / 2], [x, y - s / 2, z + s / 2], [x, y + s / 2, z + s / 2], [x, y + s / 2, z - s / 2]);
        }
      }
    }
  }
  // the deck rail along the main deck, a solid bulwark round the forecastle
  if (g.near) {
    g.mat(Q.grey);
    for (const side of [-1, 1]) {
      const pts = [];
      for (let z = L_STERN + 2; z <= FC - 0.3; z += g.near ? 3 : 6) pts.push([side * (halfDeck(z) - 0.05), D + 1.05, z]);
      g.tube({ path: pts, r: 0.035, segments: 4 });
      if (g.near) {
        for (const p of pts) g.cyl({ r: 0.03, h: 1.05, x: p[0], y: D, z: p[2], segments: 4, caps: false });
      }
    }
    g.mat(Q.hull);
    const bw = [];
    for (const z of zsBow) bw.push([halfDeck(z), z]);
    const path = [...bw.map(([x, z]) => [x, z]).reverse(), ...bw.map(([x, z]) => [-x, z])];
    g.sweep({ path: path.reverse(), profile: [[0, 0], [0.12, 0], [0.12, 1.0], [0, 1.0]], y: FD, caps: true });
  }
  // the order badge on the stem and the anchors
  if (g.near) {
    g.mat(Q.brass);
    for (const side of [-1, 1]) {
      const z = L_BOW - 3.2, y = 6.0;
      const x = side * (halfAt(z, y, deckAt(z)) + 0.08);
      g.push().at(x, y, z).rotY(side * 90 - side * 22);
      g.cyl({ r: 0.75, h: 0.08, segments: g.seg(14, 8), y: 0 });
      g.pop();
    }
    g.mat(Q.black);
    for (const side of [-1, 1]) {
      const z = L_BOW - 8, y = 4.3;
      const x = side * (halfAt(z, y, deckAt(z)) + 0.15);
      g.push().at(x, y, z).rotY(side * 90 - side * 15);
      g.box({ w: 0.25, h: 2.0, d: 0.2, y: -1.0 });
      g.box({ w: 1.6, h: 0.25, d: 0.2, y: -1.2 });
      g.pop();
    }
  }
}

function superstructure(g, Q) {
  const zb = 32;
  // the conning tower and the chart house under the bridge
  g.mat(Q.hull);
  g.cyl({ r: 1.7, h: 2.6, y: D, z: zb + 1.8, segments: g.seg(14, 8, 6) });
  g.box({ w: 4.4, h: 4.4, d: 5.2, y: D, z: zb - 1.5 });
  // the open bridge on stilts, wings out to the sides
  g.mat(Q.deck);
  g.box({ w: 15.3, h: 0.25, d: 3.0, y: 10.1, z: zb + 0.3 });
  g.mat(Q.grey);
  if (g.near) {
    for (const x of [-7.0, -3.5, 3.5, 7.0]) g.cyl({ r: 0.1, h: 10.1 - (Math.abs(x) > 5 ? D : D), x, y: D, z: zb + 0.3, segments: 4, caps: false });
    for (const x of [-7.6, 7.6]) g.box({ w: 0.05, h: 1.0, d: 3.0, x, y: 10.35, z: zb + 0.3 });
    g.box({ w: 15.3, h: 1.0, d: 0.05, y: 10.35, z: zb + 1.8 });
  }
  // the wheelhouse on the bridge
  g.mat(Q.hull);
  g.box({ w: 3.6, h: 2.2, d: 3.0, y: 10.35, z: zb - 0.2 });
  g.mat(Q.port);
  if (g.near) g.withLod('mid', () => {
    for (const x of [-1.1, 0, 1.1]) g.quad([x - 0.4, 11.2, zb + 1.32], [x + 0.4, 11.2, zb + 1.32], [x + 0.4, 12.1, zb + 1.32], [x - 0.4, 12.1, zb + 1.32]);
  });
  // casing between the funnels and the aft deckhouse
  g.mat(Q.hull);
  g.box({ w: 6.0, h: 2.4, d: 26, y: D, z: 12.3 });
  g.box({ w: 5.0, h: 2.4, d: 8, y: D, z: -36 });
  // the aft bridge with the searchlight
  g.mat(Q.deck);
  g.box({ w: 9, h: 0.25, d: 2.6, y: 9.0, z: -36.2 });
  g.mat(Q.grey);
  if (g.near) {
    for (const x of [-4, 4]) g.cyl({ r: 0.1, h: 9.0 - D, x, y: D, z: -36.2, segments: 4, caps: false });
    g.mat(Q.black);
    g.push().at(0, 9.6, -36.2).rotX(90);
    g.cyl({ r: 0.45, h: 0.9, y: -0.45, segments: 10 });
    g.pop();
  }
  // cowl ventilators between the funnels
  if (g.near) {
    for (const z of [18, 6.4, -5.5]) {
      for (const side of [-1, 1]) {
        const x = side * 4.0, r = 0.42;
        g.mat(Q.buff);
        g.tube({ path: [[x, D, z], [x, D + 3.2, z], [x, D + 3.9, z + 0.25], [x, D + 4.25, z + 0.85]], r, segments: g.seg(8, 6) });
        g.push().at(x, D + 4.25, z + 0.85).rotX(90);
        g.lathe({ profile: [[r, 0], [r * 1.6, 0.6]], segments: g.seg(10, 6) });
        g.pop();
        g.mat(Q.cowl);
        g.push().at(x, D + 4.25, z + 1.43).rotX(90);
        g.cyl({ r: r * 1.5, h: 0.02, segments: g.seg(10, 6) });
        g.pop();
      }
    }
  }
}

function funnels(g, Q) {
  const top = 23.2, seg = g.seg(16, 8, 7);
  for (const z of FUNNELS) {
    g.push().at(0, D + 2.4, z).rotX(-3).scale(1, 1, 1.22);
    g.mat(Q.buff);
    g.cyl({ r: 1.35, h: top - D - 2.4 - 1.8, segments: seg, caps: false });
    g.mat(Q.black);
    g.cyl({ r: 1.35, h: 1.8, y: top - D - 2.4 - 1.8, segments: seg, caps: false });
    g.cyl({ r: 1.25, r2: 1.25, h: 0.02, y: top - D - 2.4 - 0.6, segments: seg });
    g.pop();
    // stays
    if (g.near) {
      g.mat(Q.black);
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        g.tube({ path: [[0, top - 3.0, z + sz * 0.4], [sx * 6.8, D + 0.4, z + sz * 3.5]], r: 0.025, segments: 3 });
      }
    }
  }
}

function masts(g, Q) {
  for (const m of MASTS) {
    const h = m.top - D;
    g.push().at(0, D, m.z).rotX(-3);
    g.mat(Q.buff);
    g.cyl({ r: 0.38, r2: 0.22, h: m.plat - D, segments: g.seg(10, 6, 4), caps: false });
    g.cyl({ r: 0.18, r2: 0.08, h: m.top - m.plat, y: m.plat - D, segments: g.seg(8, 5, 4) });
    // the round top platform
    g.mat(Q.grey);
    g.cyl({ r: 1.3, h: 0.35, y: m.plat - D - 0.35, segments: g.seg(14, 8, 6) });
    // yards
    g.mat(Q.black);
    for (const [y, w] of m.yards) {
      g.push().at(0, y - D, 0).rotZ(90);
      g.cyl({ r: 0.09, r2: 0.09, h: w, y: -w / 2, segments: g.seg(6, 4, 3), caps: false });
      g.pop();
    }
    g.pop();
    // shrouds
    if (g.near) {
      g.mat(Q.black);
      for (const side of [-1, 1]) {
        for (const dz of [-1.5, 0, 1.5]) g.tube({ path: [[0, m.plat - 0.4, m.z - 0.8], [side * 7.0, D + 1.0, m.z + dz]], r: 0.02, segments: 3 });
      }
    }
  }
}

/** A 152 mm gun on its pedestal behind a curved shield; local +z = the muzzle. */
function gun(g, Q, len = 6.8) {
  g.mat(Q.hull);
  g.cyl({ r: 0.5, r2: 0.4, h: 1.0, segments: g.seg(10, 6, 4) });
  if (g.near) {
    g.lathe({ profile: [[1.25, 0.5], [1.25, 2.3]], sweep: 150, start: -75, segments: g.seg(10, 5), capTop: false });
    g.box({ w: 0.9, h: 0.7, d: 1.3, y: 1.0, z: -0.2 });
  }
  g.mat(Q.grey);
  g.push().at(0, 1.4, -2.2);
  g.tube({ path: [[0, 0, 0], [0, 0, len]], radii: [0.21, 0.13], segments: g.seg(8, 5, 4) });
  g.pop();
}

function guns(g, Q) {
  for (const z of GUNS) {
    for (const side of [-1, 1]) {
      const x = side * (halfDeck(z) - 1.6);
      g.push().at(x, deckAt(z), z).rotY(side * 90);
      gun(g, Q);
      g.pop();
    }
  }
  // the bow gun of 1917 on the forecastle, with its brass plate, and the stern gun
  g.push().at(0, deckAt(52.5), 52.5);
  gun(g, Q, 6.8);
  if (g.near) {
    g.mat(Q.brass);
    g.box({ w: 0.6, h: 0.4, d: 0.03, y: 0.4, z: 0.52 });
  }
  g.pop();
  g.push().at(0, deckAt(-50), -50).rotY(180);
  gun(g, Q, 6.8);
  g.pop();
}

function boats(g, Q) {
  // five per side on the skid beams between the funnels, two steam launches on the casing
  const zs = [26.5, 19, 7, -4, -15];
  for (const side of [-1, 1]) {
    for (const z of zs) {
      const x = side * 5.6;
      g.mat(Q.white);
      g.ball({ rx: 0.95, ry: 0.55, rz: 3.6, x, y: D + 2.0, z, segments: g.seg(10, 6), rings: g.seg(6, 4) });
      g.mat(Q.wood);
      g.box({ w: 1.5, h: 0.1, d: 6.4, x, y: D + 2.05, z });
      if (g.near) {
        g.mat(Q.black);
        for (const dz of [-2.8, 2.8]) g.tube({ path: [[side * 6.9, D + 0.3, z + dz], [side * 6.9, D + 3.4, z + dz], [x, D + 3.7, z + dz]], r: 0.06, segments: 4 });
      }
    }
  }
  for (const z of [17.5, -6.2]) {
    g.mat(Q.white);
    g.ball({ rx: 1.1, ry: 0.7, rz: 4.2, y: D + 2.4 + 0.6, z, segments: g.seg(10, 6), rings: g.seg(6, 4) });
    g.mat(Q.wood);
    g.box({ w: 1.3, h: 0.9, d: 2.0, y: D + 3.0, z: z - 0.6 });
  }
}

function flags(g, Q) {
  // the jack on the jackstaff at the stem, the St Andrew's ensign on the ensign staff at the stern
  const seg = g.seg(6, 4, 3);
  g.mat(Q.grey);
  const jz = L_BOW - 1.2, jy = deckAt(jz);
  g.cyl({ r: 0.06, h: 4.2, y: jy, z: jz, segments: seg });
  const ez = L_STERN + 1.2, ey = deckAt(ez);
  g.cyl({ r: 0.07, h: 6.0, y: ey, z: ez, segments: seg });
  if (!g.near) return;
  // the jack: red with a white-edged blue cross (simplified)
  const jw = 1.8, jh = 1.2;
  g.push().at(0, jy + 4.2 - jh, jz - 0.05).rotY(90);
  g.mat(Q.flagR);
  g.box({ w: jw, h: jh, d: 0.03, x: jw / 2 });
  g.mat(Q.flagB);
  g.box({ w: jw, h: 0.2, d: 0.05, x: jw / 2, y: jh / 2 - 0.1 });
  g.box({ w: 0.2, h: jh, d: 0.05, x: jw / 2 });
  g.pop();
  // the ensign: white with a blue saltire, flying aft (−z)
  const ew = 3.0, eh = 2.0;
  g.push().at(0, ey + 6.0 - eh, ez - 0.05).rotY(-90);
  g.mat(Q.flagW);
  g.box({ w: ew, h: eh, d: 0.03, x: ew / 2, y: 0 });
  g.mat(Q.flagB);
  const ang = (Math.atan2(eh, ew) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    g.push().at(ew / 2, eh / 2, 0).rotZ(s * ang);
    g.box({ w: Math.hypot(ew, eh) - 0.2, h: 0.32, d: 0.06, y: -0.16 });
    g.pop();
  }
  g.pop();
}

function gangways(g, Q) {
  // two gangways from the starboard side down to the quay
  for (const z of [-8, 20]) {
    const x0 = -halfDeck(z) + 0.2, y0 = D, x1 = QUAY_X, y1 = QUAY_Y;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = (Math.atan2(y0 - y1, x0 - x1) * 180) / Math.PI;
    g.push().at(x1, y1, z).rotZ(ang);
    g.mat(Q.wood);
    g.box({ w: len, h: 0.12, d: 1.4, x: len / 2 });
    g.mat(Q.white);
    const posts = Math.round(len / 2);
    for (const s of [-1, 1]) {
      g.box({ w: len, h: 0.06, d: 0.06, x: len / 2, y: 1.0, z: s * 0.7 });
      if (g.near) for (let i = 0; i <= posts; i++) g.box({ w: 0.05, h: 1.0, d: 0.05, x: (i * len) / posts, z: s * 0.7 });
    }
    g.pop();
    // the long gangway rests on two trestles standing in the water between the quay and the hull
    g.mat(Q.black);
    for (const t of [0.35, 0.7]) {
      const x = x1 + (x0 - x1) * t, y = y1 + (y0 - y1) * t;
      for (const s of [-1, 1]) g.box({ w: 0.3, h: y + 3, d: 0.3, x, y: -3, z: z + s * 0.6 });
      g.box({ w: 0.3, h: 0.25, d: 1.6, x, y: y - 0.3, z });
    }
  }
}

/** The decks are walkable; the hull, the casing and the funnels block. */
export function collision(c) {
  const ring = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const z = L_STERN + ((L_BOW - L_STERN) * i) / n;
    ring.push([halfDeck(z) + 0.4, z]);
  }
  for (let i = n; i >= 0; i--) {
    const z = L_STERN + ((L_BOW - L_STERN) * i) / n;
    ring.push([-(halfDeck(z) + 0.4), z]);
  }
  c.ring(ring, -3, D + 1.0);
  const main = ring.filter((p) => p[1] <= FC);
  c.floor(main, D);
  const fc = ring.filter((p) => p[1] >= FC);
  c.floor(fc, FD);
  c.wall([-7.6, FC], [7.6, FC], D, FD);
  c.box({ x: 0, z: 12.3, w: 6.0, d: 26, y0: D, y1: D + 2.4 });
  c.box({ x: 0, z: -36, w: 5.0, d: 8, y0: D, y1: D + 2.4 });
  c.box({ x: 0, z: 30.5, w: 4.4, d: 5.2, y0: D, y1: 10.1 });
  for (const z of FUNNELS) c.cylinder({ x: 0, z, r: 1.6, y0: D + 2.4, y1: 23 });
  for (const z of [-8, 20]) {
    const x0 = -halfDeck(z) + 0.2;
    c.ramp([QUAY_X, QUAY_Y, z - 0.7], [x0, D, z - 0.7], [x0, D, z + 0.7], [QUAY_X, QUAY_Y, z + 0.7]);
  }
}
