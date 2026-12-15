/**
 * Лахта-центр (2012–2018), on the north shore of the Gulf of Finland at Lakhta: 462 m, 87 floors. Dossier
 * docs/style/landmarks.md §4.2 "The rest of the ring": "a twisted five-sided glass spire, blue-grey, seen low over
 * the water to the west-north-west down the Bolshaya Neva. A far billboard is enough." It stands well outside the
 * baked area (≈ 7.7 km west and 5.4 km north of the origin), so no OSM part is replaced and nothing of the city
 * is drawn round its foot: it is a silhouette on the horizon, seen from the Strelka, Palace Bridge and the
 * University Embankment through the haze.
 *
 * Built as: a skin lofted over five-sided floor rings that taper like a flame and turn through 90° from the foot
 * to the tip (the five wings of the tower twist round the core), the five spiralling corner grooves, the floor
 * bands of the curtain wall (near), the glazed spire above the top floor and the steel needle, and a low podium.
 * Numbers [E] except the height and the floor count: corner radius 33 m at the foot, the floors to ≈ 360 m, the
 * twist, the profile. Colour [E]: blue-grey reflective glass `#8FA3B5`. At night the facade is lit cool white
 * (the real media facade changes colour; one tint here).
 *
 * Local frame: origin = the axis of the tower at the ground; +z = facing (0, north).
 */
const H = 462; // to the tip of the needle [K]
const FLOORS = 87; // [K]
const TOP_FLOOR = 360; // the last occupied floor [E]
const GLASS_TOP = 428; // the glazed spire ends, the needle goes on [E]
const R0 = 33; // centre to a corner at the foot [E]
const TWIST = 90; // degrees from the foot to the tip [E]
const BULGE = 0.07; // the sides between the corners bow outwards by this share of R [E]
const DEG = Math.PI / 180;

export const meta = {
  id: 'lakhta-center',
  name: 'Лахта-центр',
  replaces: [],
  at: { lat: 59.9871, lon: 30.1777 },
  facing: 0,
  ground: 0,
  radius: 40,
  height: H,
  flood: { color: '#CFE0FF', strength: 1.2 },
  studio: { detail: [0, 120, 0, 150, 60, 180] },
};

function palette(k) {
  const { KIND } = k;
  return {
    glass: k.mat(KIND.glazed, '#8FA3B5'),
    band: k.mat(KIND.glazed, '#B8C4CE'),
    groove: k.mat(KIND.glazed, '#4E5E6C'),
    spire: k.mat(KIND.glazed, '#A6B6C4'),
    steel: k.mat(KIND.iron, '#AEB4B8'),
    podium: k.mat(KIND.stone, '#9EA3A6'),
  };
}

/** Corner radius at height y: a flame, full at the foot, curving in towards the tip. */
function rad(y) {
  const t = Math.min(Math.max(y / GLASS_TOP, 0), 1);
  return Math.max(R0 * (1 - t ** 2.2), 0.6);
}
/** Turn of the floor ring at height y, radians. */
const turn = (y) => (TWIST * DEG * y) / H;

/**
 * One floor ring: five corners on radius r, `per` points on each bowed side, turned by `a`; `inset` pulls the
 * corners in (the grooves between the wings).
 */
function ring(r, y, a, per, inset = 0) {
  const out = [];
  for (let c = 0; c < 5; c++) {
    for (let j = 0; j < per; j++) {
      const s = j / per; // 0 at the corner
      const a0 = a + c * 72 * DEG, a1 = a0 + 72 * DEG;
      // the chord between the two corners, pushed out along the side's normal
      const x0 = Math.sin(a0) * r, z0 = Math.cos(a0) * r, x1 = Math.sin(a1) * r, z1 = Math.cos(a1) * r;
      const mx = Math.sin(a0 + 36 * DEG), mz = Math.cos(a0 + 36 * DEG);
      const bow = Math.sin(s * Math.PI) * BULGE * r;
      const cut = j === 0 ? inset : 0;
      const k = 1 - cut / Math.max(r, 1e-3);
      out.push([(x0 + (x1 - x0) * s + mx * bow) * k, y, (z0 + (z1 - z0) * s + mz * bow) * k]);
    }
  }
  return out;
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);

  /* ---------------------------------------------------------------------------- the podium */
  g.flood(1);
  g.mat(Q.podium);
  g.cyl({ r: R0 + 10, h: 7, y: -1, segments: g.seg(30, 10, 10) });

  /* ---------------------------------------------------------------------------- the glass body */
  // rings: every floor (near), every 3rd (mid), a few (far); denser near the tip, where the curve turns fastest
  const per = g.seg(10, 4, 2);
  const ys = [];
  const step = g.near ? TOP_FLOOR / FLOORS : g.mid ? 24 : 60;
  for (let y = 6; y < TOP_FLOOR; y += step) ys.push(y);
  const tipStep = g.near ? 6 : g.mid ? 14 : 30;
  for (let y = TOP_FLOOR; y < GLASS_TOP; y += tipStep) ys.push(y);
  ys.push(GLASS_TOP);
  const rings = ys.map((y) => ring(rad(y), y, turn(y), per, g.far ? 0 : Math.min(1.4, rad(y) * 0.05)));
  g.flood(2);
  g.mat(Q.glass);
  g.loft({ rings, smooth: false, capEnd: true });

  if (!g.far) {
    // the floor bands of the curtain wall: a thin proud ring every fourth floor (near), every twelfth (mid)
    g.mat(Q.band);
    const every = g.near ? 4 : 12;
    const fh = TOP_FLOOR / FLOORS;
    for (let f = every; f < FLOORS; f += every) {
      const y = 6 + f * fh;
      if (y >= TOP_FLOOR) break;
      const r = rad(y) + 0.12;
      const lo = ring(r, y - 0.35, turn(y), per), hi = ring(r, y + 0.35, turn(y), per);
      g.loft({ rings: [lo, hi], smooth: false });
    }
    // the five corner grooves: dark strips following the turn of the corners up to the spire
    g.mat(Q.groove);
    const gs = g.near ? 24 : 10;
    for (let c = 0; c < 5; c++) {
      const path = [];
      for (let i = 0; i <= gs; i++) {
        const y = 6 + ((GLASS_TOP - 20 - 6) * i) / gs;
        const a = turn(y) + c * 72 * DEG;
        const r = rad(y) - Math.min(1.4, rad(y) * 0.05) + 0.25;
        path.push([Math.sin(a) * r, y, Math.cos(a) * r]);
      }
      g.tube({ path, r: g.near ? 0.7 : 0.9, segments: g.near ? 4 : 3 });
    }
  }

  /* ---------------------------------------------------------------------------- the needle */
  g.flood(2);
  g.mat(Q.steel);
  g.cyl({ r: 0.9, r2: 0.12, h: H - GLASS_TOP, y: GLASS_TOP - 2, segments: g.seg(8, 5, 4) });
  if (g.near) {
    // the aviation lamp at the tip
    g.mat(k.mat(k.KIND.lamp, '#FF5040'));
    g.ball({ r: 0.5, y: H, segments: 6, rings: 4 });
  }
  return g;
}

/** The tower and the podium as solids (no one walks here, but a flight should not pass through). */
export function collision(c) {
  c.cylinder({ x: 0, z: 0, r: R0 + 10, n: 10, y0: -1, y1: 6 });
  c.cylinder({ x: 0, z: 0, r: R0, n: 10, y0: 6, y1: 200 });
  c.cylinder({ x: 0, z: 0, r: rad(300), n: 8, y0: 200, y1: 360 });
}
