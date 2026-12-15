/**
 * Троицкий мост: the two granite obelisks at its left-bank (Suvorov Square) end, the one thing of the bridge that
 * the bridges layer (src/world/bridges/build.js, `Троицкий мост` in src/world/bridges/types.js) does not draw.
 * Dossier docs/style/landmarks.md §4.2: "at the left-bank end two granite obelisks with bronze ship prows and
 * gilt double-headed eagles". The deck, the steel spans, the granite arcade, the swirling railing and the
 * candelabra belong to the bridges layer; the raised leaf is runtime state.
 *
 * Local frame: origin = the south end of the bridge axis (baked bridge 100, bake of 2026-12: planar 755.43, 825.72,
 * on the Palace Embankment line); +z = 157° (off the bridge onto Suvorov Square), +x = 67° (upstream side). The
 * deck reaches 17.2 m to the upstream side of the mapped way and 7.3 m downstream (the baked outline); the
 * obelisks stand on the corners where the bridge railing meets the embankment parapet, 1.5 m short of the end.
 *
 * Form and size are estimates [E] (the dossier gives no numbers): a granite plinth and pedestal with a bronze
 * plaque, a polished grey-pink shaft 7.6 m tapering 1.45 to 0.95 m, a ring of four bronze ship prows a third of the
 * way up with a bronze wreath above, a pyramidion, and a gilt double-headed eagle with spread wings on a gilt ball:
 * about 13.5 m in all, which keeps them below the three-lamp candelabra's ≈ 14 m column only slightly, as in
 * photographs.
 */
const OBELISKS = [
  { x: 17.45, z: 1.5 },
  { x: -7.55, z: 1.5 },
];
const PLINTH = 0.45;
const PED0 = PLINTH;
const PED1 = PED0 + 2.7;
const SH0 = PED1 + 0.3;
const SH1 = SH0 + 7.6;
const TIP = SH1 + 0.85;
const TOP = TIP + 0.25 + 1.45;

export const meta = {
  id: 'trinity-bridge',
  name: 'Троицкий мост',
  replaces: [],
  at: { e: 755.43, n: 825.72 },
  facing: 157,
  ground: 'curb',
  radius: 22,
  height: TOP,
  flood: { color: '#FFE2BC', strength: 1.1 },
  studio: { detail: [17.45, 8, 1.5, 6, 160, 18] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 30 }),
    dark: k.mat(KIND.polished, '#8A7A74'),
    shaft: k.mat(KIND.polished, '#A39089'),
    bronze: k.M.bronze,
    gilt: k.mat(KIND.bronze, '#F0C454', { flood: 1.6 }),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const o of OBELISKS) {
    g.push().at(o.x, 0, o.z);
    obelisk(g, k, Q);
    g.pop();
  }
  return g;
}

/** One obelisk on its own base, faces square to the bridge axis. */
function obelisk(g, k, Q) {
  g.flood(1.1);
  // plinth and pedestal
  g.mat(Q.granite);
  g.box({ w: 3.1, h: PLINTH, d: 3.1, y: 0, open: 'b' });
  g.mat(Q.dark);
  g.box({ w: 2.7, h: 0.35, d: 2.7, y: PED0 });
  if (g.near) g.sweep({ path: k.rectPath(2.35, 2.35), closed: true, y: PED0 + 0.35, profile: [[0, 0], [0.14, 0], [0.14, 0.08], [0.05, 0.2], [0, 0.24]] });
  g.mat(Q.granite);
  g.box({ w: 2.35, h: PED1 - PED0 - 0.8, d: 2.35, y: PED0 + 0.35 });
  g.mat(Q.dark);
  if (g.near) g.sweep({ path: k.rectPath(2.35, 2.35), closed: true, y: PED1 - 0.45, profile: [[0, 0], [0.05, 0.07], [0.18, 0.2], [0.26, 0.33], [0.26, 0.45], [0, 0.45]] });
  else g.box({ w: 2.85, h: 0.45, d: 2.85, y: PED1 - 0.45 });
  g.box({ w: 1.9, h: 0.3, d: 1.9, y: PED1 });
  // a bronze plaque on each face of the pedestal (an anchor and a wreath in low relief near)
  if (g.near) {
    g.mat(Q.bronze);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      g.box({ w: 1.3, h: 1.05, d: 0.06, y: PED0 + 0.75, z: 1.175 });
      {
        g.push().at(0, PED0 + 1.27, 1.24);
        g.box({ w: 0.08, h: 0.7, d: 0.06, y: -0.35 });
        g.box({ w: 0.42, h: 0.07, d: 0.06, y: 0.17 });
        g.push().at(0, -0.02, 0).rotX(90);
        g.torus({ R: 0.3, r: 0.035, segments: 10, tube: 4 });
        g.pop();
        g.pop();
      }
      g.pop();
    }
  }

  // the shaft
  g.mat(Q.shaft);
  g.loft({
    rings: [
      k.rectPath(1.45, 1.45).map(([x, z]) => [x, SH0, z]),
      k.rectPath(0.95, 0.95).map(([x, z]) => [x, SH1, z]),
    ],
    closed: true,
  });
  g.loft({
    rings: [
      k.rectPath(0.95, 0.95).map(([x, z]) => [x, SH1, z]),
      k.rectPath(0.02, 0.02).map(([x, z]) => [x, TIP, z]),
    ],
    closed: true,
  });

  // the ring of bronze prows a third of the way up, and a bronze band and wreath above them
  const yr = SH0 + 2.5;
  const half = 0.725 - (0.25 * 2.5) / 7.6; // half-width of the shaft there
  g.mat(Q.bronze);
  if (g.far) {
    g.box({ w: half * 2 + 1.4, h: 0.5, d: half * 2 + 1.4, y: yr - 0.3 });
  } else {
    g.box({ w: half * 2 + 0.12, h: 0.18, d: half * 2 + 0.12, y: yr - 0.85 });
    g.box({ w: half * 2 + 0.1, h: 0.14, d: half * 2 + 0.1, y: yr + 0.62 });
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90).at(0, yr, half);
      prow(g);
      g.pop();
    }
  }
  if (g.near) {
    const yw = SH0 + 4.6;
    const hw = 0.725 - (0.25 * 4.6) / 7.6;
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90).at(0, yw, hw + 0.05).rotX(90);
      g.torus({ R: 0.28, r: g.near ? 0.07 : 0.09, segments: g.seg(12, 8, 6), tube: g.near ? 5 : 3 });
      g.pop();
    }
  }

  // the gilt ball and the double-headed eagle
  g.mat(Q.gilt).flood(1.8);
  g.ball({ r: 0.2, y: TIP + 0.12, segments: g.seg(10, 8, 6), rings: g.seg(6, 5, 4) });
  g.push().at(0, TIP + 0.25, 0);
  if (g.near) g.eagle({ h: 1.45, heads: 2, crown: true, spread: 1.0 });
  else eagleFlat(g);
  g.pop();
}

/** The eagle from afar: a flat gilt silhouette of the spread wings, the body and the two heads, both ways. */
function eagleFlat(g) {
  const pts = [[-0.72, 0.95], [-0.55, 0.6], [-0.2, 0.42], [-0.16, 0.1], [0, 0], [0.16, 0.1], [0.2, 0.42], [0.55, 0.6], [0.72, 0.95], [0.3, 0.78], [0.14, 1.05], [0.2, 1.3], [0, 1.18], [-0.2, 1.3], [-0.14, 1.05], [-0.3, 0.78]];
  for (const deg of [0, 90]) {
    g.push().rotY(deg);
    g.extrude({ pts, z0: -0.06, z1: 0.06 });
    g.pop();
  }
}

/** A bronze ship's prow sticking out of the shaft face towards +z: a short hull that narrows to a curled stem. */
function prow(g) {
  const L = 1.05, W = 0.72, H = 0.62;
  if (!g.near) {
    g.wedge({ w: W * 0.8, h: H * 0.8, d: L, y: -H * 0.4, z: L / 2, apex: 0, hip: 0 });
    return;
  }
  const n = 6;
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = -0.05 + L * t;
    const w = (W * (1 - 0.8 * Math.pow(t, 1.3))) / 2;
    const top = H * 0.5 - 0.05 * t;
    const keel = -H * 0.5 + H * 0.6 * t * t;
    const mid = (top + keel) / 2 + 0.02;
    rings.push([[w, top, z], [w * 0.98, mid, z], [w * 0.55, keel + (mid - keel) * 0.35, z], [0, keel, z], [-w * 0.55, keel + (mid - keel) * 0.35, z], [-w * 0.98, mid, z], [-w, top, z]]);
  }
  g.loft({ rings, closed: true, smooth: true, capEnd: true });
  g.push().at(0, H * 0.5 - 0.05, L - 0.08);
  g.tube({ path: [[0, -0.04, -0.04], [0, 0.1, 0.03], [0, 0.23, 0.0], [0, 0.27, -0.08], [0, 0.22, -0.14]], r: 0.045, segments: 5 });
  g.pop();
}

export function collision(c) {
  for (const o of OBELISKS) {
    c.box({ x: o.x, z: o.z, w: 3.1, d: 3.1, y0: 0, y1: PLINTH });
    c.box({ x: o.x, z: o.z, w: 2.7, d: 2.7, y0: PLINTH, y1: SH0 });
    c.box({ x: o.x, z: o.z, w: 1.45, d: 1.45, y0: SH0, y1: SH1 });
  }
}
