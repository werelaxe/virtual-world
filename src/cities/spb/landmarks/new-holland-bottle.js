/**
 * "The Bottle" of New Holland, the round former naval prison by Alexander Staubert, finished 1829
 * (docs/style/landmarks.md §3.26): a ring of bare red brick 58 m across and three storeys high round a court of
 * ≈ 26 m. Outside: granite plinth, three rows of windows (round-headed below, segmental above), granite band, white
 * cornice, a low ring roof; two arched passages lead through the ring into the court. Inside: a giant Tuscan
 * colonnade round the court [K]. Today shops and cafés.
 *
 * Real data: the OSM ring -1404157 (outer r 29.3, court r 17.4 with the two passages as notches, north and
 * south). Levels [E], sized to its 16.2 m.
 *
 * Local frame: origin = the centre of the ring, +z = south along the axis of the passages (azimuth 174°).
 */

export const meta = {
  id: 'new-holland-bottle',
  name: 'Новая Голландия: «Бутылка»',
  replaces: [-1404157],
  at: { e: -1558.0, n: -1072.9 },
  facing: 174,
  ground: 'curb',
  radius: 31,
  height: 16.6,
  flood: { color: '#FFD9A8', strength: 0.8 },
  studio: { detail: [0, 6, 29, 26, 10, 8] },
};

const R = { out: 29.3, court: 17.4, col: 15.9 };
const H = { plinth: 0.8, s1: 4.6, s2: 9.2, top: 14.2, cornice: 0.8, roof: 2.0 };
const N = { out: 40, court: 24 };
/** Bay indices of the passages (bay 0 faces +z). */
const PASS = (i, n) => i === 0 || i === n / 2;

const DEG = Math.PI / 180;

/**
 * One storey of a round wall: flat facets, one per bay (bay 0 faces +z), each with its opening; `inward` for the
 * court side. `hole(i)` gives the opening cut in bay i (or null), `fill(g, i, hole)` draws what is in it, in the
 * frame of the facet (x along it, +z out of the wall).
 */
function ringStorey(g, o) {
  const { r, n, y, h } = o;
  const bay = 360 / n;
  const half = (bay / 2) * DEG;
  const cw = 2 * r * Math.sin(half), zc = r * Math.cos(half);
  for (let i = 0; i < n; i++) {
    g.push().rotY(i * bay).at(0, 0, zc);
    if (o.inward) g.rotY(180);
    const hole = g.far ? null : o.hole(i);
    if (g.far) g.quad([-cw / 2, y, 0], [cw / 2, y, 0], [cw / 2, y + h, 0], [-cw / 2, y + h, 0]);
    else g.wallOpenings({ x0: -cw / 2, y0: y, w: cw, h, holes: hole ? [hole] : [], depth: hole && hole.depth ? hole.depth : 0, z: 0 });
    if (o.fill && !g.far) o.fill(g, i, hole);
    g.pop();
  }
}

/** The corners of the facets of a round wall as a kit-order path (outside = away from the centre, or towards it). */
function ringPath(r, n, inward) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * (360 / n) * DEG;
    pts.push([r * Math.sin(a), r * Math.cos(a)]);
  }
  return inward ? pts.reverse() : pts;
}

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const M = k.M;
  const m = {
    brick: M.brick,
    granite: k.mat(K.stone, '#8A8682', { pattern: k.PATTERN.ashlar, param: 40 }),
    white: k.mat(K.plaster, '#EEEAE0'),
    roof: M.roof('#5F5B57'),
    col: k.mat(K.plaster, '#E9E4D8'),
    dark: k.mat(K.flat, '#2A2420'),
  };
  g.flood(1);
  const w1 = { w: 1.5, h: 2.5, head: 'round', frame: 0.07, bars: [2, 3], lit: 0.4, surround: false, sill: false };
  const w2 = { w: 1.5, h: 2.3, head: 'segment', rise: 0.25, frame: 0.07, bars: [2, 3], lit: 0.4, surround: false, sill: false };
  const w3 = { w: 1.4, h: 1.9, head: 'segment', rise: 0.2, frame: 0.07, bars: [2, 3], lit: 0.35, surround: false, sill: false };
  const storeys = [
    { y: H.plinth, h: H.s1 - H.plinth, sill: 1.0, win: w1 },
    { y: H.s1, h: H.s2 - H.s1, sill: 1.5, win: w2 },
    { y: H.s2, h: H.top - H.s2, sill: 1.3, win: w3 },
  ];
  const glassAt = (gg, w, y, h) => {
    gg.mat(M.glass);
    gg.quad([-w / 2, y, 0.04], [w / 2, y, 0.04], [w / 2, y + h, 0.04], [-w / 2, y + h, 0.04]);
  };
  const walls = (r, n, inward) => {
    for (const [j, s] of storeys.entries()) {
      g.mat(m.brick);
      const wy = s.y + s.sill;
      ringStorey(g, {
        r, n, y: s.y, h: s.h, inward,
        hole: (i) => {
          if (PASS(i, n) && j === 0) return { x: 0, y: s.y, w: 3.6, h: s.h + 0.6, head: 'round', pass: true, depth: inward ? 0.05 : R.out - R.court - 0.4 };
          if (PASS(i, n) && j === 1) return null;
          return g.near ? { x: 0, y: wy, w: s.win.w, h: s.win.h, head: s.win.head, rise: s.win.rise } : null;
        },
        fill: (gg, i, hole) => {
          if (hole && hole.pass) return;
          if (PASS(i, n) && j === 1) return;
          if (gg.near) gg.window({ ...s.win, x: 0, y: wy, z: 0 });
          else glassAt(gg, s.win.w, wy, s.win.h);
        },
      });
    }
  };
  walls(R.out, N.out, false);
  walls(R.court, N.court, true);

  /* plinth, band and cornice, outside and in the court */
  for (const path of [ringPath(R.out, N.out, false), ringPath(R.court, N.court, true)]) {
    g.mat(m.granite);
    g.sweep({ path, closed: true, y: 0, profile: g.far ? [[0.15, 0], [0.15, H.plinth], [0, H.plinth]] : [[0.18, 0], [0.18, H.plinth - 0.1], [0.06, H.plinth], [0, H.plinth]] });
    if (!g.far) g.sweep({ path, closed: true, y: H.s1 - 0.15, profile: [[0, 0], [0.1, 0.02], [0.12, 0.25], [0, 0.28]] });
    g.mat(m.white);
    g.sweep({ path, closed: true, y: H.top, profile: g.far ? [[0.4, 0], [0.4, H.cornice], [0, H.cornice]] : [[0, 0], [0.12, 0.05], [0.14, 0.28], [0.35, 0.42], [0.48, 0.6], [0.52, H.cornice], [0, H.cornice]] });
  }
  /* the ring roof */
  g.mat(m.roof).flood(0);
  const yr = H.top + H.cornice;
  const rm = (R.out + R.court) / 2;
  g.lathe({ profile: [[R.out + 0.3, yr], [rm, yr + H.roof], [R.court - 0.3, yr]], segments: g.seg(64, 32, 16) });
  g.flood(1);

  /* the giant Tuscan colonnade round the court */
  const nc = N.court;
  if (g.far) {
    g.mat(k.withPattern(m.col, k.PATTERN.flutes, nc));
    g.lathe({ profile: [[R.col + 0.6, H.plinth], [R.col + 0.6, H.top]], segments: 12 });
  } else {
    const col = g.part((p) => p.withLod(g.near ? 'near' : 'far', () => p.column({ order: 'tuscan', h: H.top - H.plinth - 0.9, d: 1.15, mat: m.col, capMat: m.col, baseMat: m.col })));
    g.mat(m.col);
    for (let i = 0; i < nc; i++) {
      const a = ((i + 0.5) * 360) / nc;
      g.push().rotY(a);
      g.put(col, 0, H.plinth, R.col);
      g.pop();
    }
    // the entablature the columns carry, roofing the gallery between them and the court wall
    const gw = R.court - R.col + 0.75;
    g.sweep({ path: ringPath(R.court, N.court, true), closed: true, y: H.top - 0.9, profile: [[0, 0], [gw, 0], [gw, 0.75], [gw + 0.15, 0.82], [gw + 0.15, 0.9], [0, 0.9]] });
  }
  return g;
}
