/**
 * Смольный собор, Bartolomeo Francesco Rastrelli, 1748–1764, Elizabethan Baroque. Dossier:
 * docs/style/landmarks.md §3.18; night: life.md §10.2. The convent ranges round it are the generic buildings.
 *
 * Local frame: origin = the centre of the mapped outline of relation 2864743; +z = azimuth 272°, the west front
 * (towards Rastrelli Square), −z = the altar end towards the Neva. The central dome stands at (0, CZ), seven
 * metres east of the outline's centre [M: the dome part].
 *
 * The plan [M, squared and made symmetric]: a block 57 m across with a projecting middle on every side, a wide
 * western projection with the porch in front of it, a chamfered altar end. Heights [E] from the dossier's
 * table: lower tier 0–15, upper tier to 28 (the same order repeated, smaller), curved pediments over the arms;
 * the drum in two stages to 62, ≈ 18 m across, with volute buttresses at its foot; the helmet dome to ≈ 79 with
 * oval dormers; lantern, onion and cross to 93.7 [S:W]. Four open bell towers in two storeys, pressed against
 * the drum on its diagonals, each with its own onion, to 70 m. Walls sky blue, all orders and ornament white,
 * the domes grey with gilded garlands, gilded onions and crosses.
 */

const CZ = -7.0; // the axis of the drum
const PL = 1.4, T1 = 15, T2 = 25.6, ENT = 2.4, TOP = T2 + ENT; // 28
const DR = { r: 9.0, y0: TOP + 1.2, h1: 16.5, r2: 8.5, h2: 11.5 };
const TW = { d: 9.0, r: 3.1 }; // the bell towers: offset of their axes from the drum's on both axes, radius
const H = 93.7;

/**
 * The outer ring in kit order (the west front first, left to right) with the kind of every run.
 * `arm`: the middle of the side of an arm, which carries a curved pediment.
 */
function ring() {
  const S = 26.6, R = 28.4, W = 12.0, FZ = CZ + 25.0, NZ = 27.6, PZ = 38.0, PW = 11.6, BZ = CZ - 25.0;
  return [
    [-S, FZ, 'side'], [-19.0, FZ, 'return'], [-19.0, NZ, 'front'], [-PW, NZ, 'return'], [-PW, PZ, 'porch'], [PW, PZ, 'return'],
    [PW, NZ, 'front'], [19.0, NZ, 'return'], [19.0, FZ, 'side'], [S, FZ, 'side'], [S, CZ + W, 'return'], [R, CZ + W, 'arm'],
    [R, CZ - W, 'return'], [S, CZ - W, 'side'], [S, BZ, 'side'], [13.0, BZ, 'return'], [13.0, BZ - 3.0, 'chamfer'],
    [9.5, BZ - 6.3, 'apse'], [-9.5, BZ - 6.3, 'chamfer'], [-13.0, BZ - 3.0, 'return'], [-13.0, BZ, 'side'], [-S, BZ, 'side'],
    [-S, CZ - W, 'return'], [-R, CZ - W, 'arm'], [-R, CZ + W, 'return'], [-S, CZ + W, 'side'],
  ];
}

export const meta = {
  id: 'smolny',
  name: 'Смольный собор',
  replaces: [-2864743],
  at: { lat: 59.9489, lon: 30.39539 },
  facing: 272,
  ground: 'curb',
  radius: 50,
  height: H,
  clear: [{ x: 0, z: 42, r: 8, props: true, barriers: false }],
  // life.md §10.2: the blue and white floodlit, the gilding brightest
  flood: { color: '#F4F0FF', strength: 1.1 },
  studio: { detail: [0, 60, CZ, 60, 30, 12] },
};

function mats(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#86B6DC'),
    white: k.mat(K.plaster, '#F4F1E8'),
    marble: k.mat(K.marble, '#F4F1E8'),
    plinth: k.mat(K.plaster, '#86B6DC', { pattern: 'rustic', param: 45 }),
    dome: k.mat(K.roof, '#8C9298'),
    roof: k.M.roof('#8C9298'),
    gold: k.M.gold,
    steps: k.mat(K.stone, '#8E8782'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const m = mats(k);
  const R = ring();
  const path = R.map((p) => [p[0], p[1]]);
  const kinds = R.map((p) => p[2]);

  /* ------------------------------------------------------------------ the body: two tiers of the order */
  const segments = {};
  kinds.forEach((kind, i) => {
    const a = path[i], b = path[(i + 1) % path.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (kind === 'return') segments[i] = len > 8 ? { bays: 1, margin: 1.6 } : { bays: 0, blank: true };
    else if (kind === 'arm') segments[i] = { bays: 3, margin: 0.9 };
    else if (kind === 'porch') segments[i] = { bays: 3, margin: 0.9 };
    else if (kind === 'apse' || kind === 'chamfer') segments[i] = { bays: 1, margin: 0.6 };
    else segments[i] = { bay: 6.0, margin: 0.9 };
  });
  const win0 = { w: 2.0, h: 6.2, sill: 2.6, head: 'segment', surround: { type: 'eared', w: 0.3, proj: 0.1 }, pediment: 'segment', keystone: true, bars: [2, 6], lit: 0.5 };
  const win1 = { w: 1.8, h: 4.4, sill: 1.6, head: 'round', surround: { type: 'architrave', w: 0.26, proj: 0.08 }, keystone: true, bars: [2, 4], lit: 0.5 };
  // half-columns near; from 600 m on (mid) the same rhythm as pilasters, which read alike at that distance
  const tier = (from, d, ped) => ({ order: 'corinthian', from, to: from, type: g.near ? 'column' : 'pilaster', stand: d * 0.42, d, pair: true, pedestal: ped, mat: m.white, capMat: m.white, baseMat: m.white });
  g.flood(1);
  const fr = g.facade({
    path,
    closed: true,
    y: 0,
    bay: 6.0,
    margin: 0.9,
    segments,
    plinth: { h: PL, proj: 0.2, mat: m.plinth },
    storeys: [
      { h: T1 - PL, mat: m.wall, window: win0, belt: { h: 1.6, proj: 0.6, entablature: true, order: 'corinthian', mat: m.white } },
      { h: T2 - T1, mat: m.wall, window: win1 },
    ],
    trimMat: m.white,
    orders: g.far ? [] : [tier(0, 0.95, 2.4), tier(1, 0.8, 1.2)],
    cornice: { h: ENT, proj: 1.1, entablature: true, modillions: true, order: 'corinthian', mat: m.white },
    each: ({ seg, bay, bays, storey }) => {
      const kind = kinds[seg];
      // the west door in the porch, the side doors in the middle of the arms
      if (storey === 0 && bay === (bays - 1) / 2 && kind === 'porch') return { door: { w: 3.2, h: 7.0, head: 'segment', y: 0.6, transom: 1.6, panels: [2, 5] } };
      if (storey === 0 && bay === (bays - 1) / 2 && kind === 'arm') return { door: { w: 2.8, h: 6.0, head: 'segment', y: 0.6, transom: 1.4, panels: [2, 5] } };
      return undefined;
    },
  });

  /* ------------------------------------------------------------------ ressauts over every pair of columns */
  // Rastrelli breaks the entablatures forward over every pair of columns: the light and shadow of these breaks,
  // tier above tier, is what makes the walls ripple from the square. The kit's facade runs its entablatures
  // straight, so the breaks are added over the pairs it placed (same boundaries: margin + j * bay).
  if (g.far) {
    // far: the white of the column pairs as flat strips, so the walls stay half white from across the river
    g.mat(m.white);
    fr.segments.forEach((sg) => {
      if (!sg || !(sg.bays > 0) || !sg.centres || !sg.centres.length) return;
      const m0 = sg.centres[0] - sg.bw / 2;
      sg.frame(() => {
        for (let j = 0; j <= sg.bays; j++) {
          const px = Math.min(Math.max(m0 + j * sg.bw, 1.2), sg.len - 1.2);
          g.quad([px - 1.15, PL, 0.12], [px + 1.15, PL, 0.12], [px + 1.15, TOP - ENT, 0.12], [px - 1.15, TOP - ENT, 0.12]);
        }
      });
    });
  }
  if (!g.far) {
    const tiers = [
      { y: T1 - 1.6, h: 1.6, d: 0.95, top: false },
      { y: TOP - ENT, h: ENT, d: 0.8, top: true },
    ];
    fr.segments.forEach((sg, i) => {
      if (!sg || !(sg.bays > 0) || !sg.centres || !sg.centres.length) return;
      const m0 = sg.centres[0] - sg.bw / 2;
      sg.frame(() => {
        for (const t of tiers) {
          const gap = t.d * 0.85, half = t.d * 0.75;
          const front = t.d * 0.92 + 0.06;
          for (let j = 0; j <= sg.bays; j++) {
            let px = m0 + j * sg.bw;
            px = Math.min(Math.max(px, half), sg.len - half);
            const w = 2 * gap + t.d * 1.35;
            g.mat(m.white);
            g.entablature({ w, x: px, y: t.y, z: front, h: t.h, order: 'corinthian', depth: front, proj: t.top ? 0.75 : 0.45, modillions: t.top && g.near });
          }
        }
      });
    });
  }

  /* ------------------------------------------------------------------ roofs, curved pediments over the arms */
  g.mat(m.roof).flood(0.3);
  g.roof({ path, y: TOP, h: 3.2, run: 8.0 });
  g.flood(1);
  for (let i = 0; i < path.length; i++) {
    const kind = kinds[i];
    if (kind !== 'arm' && kind !== 'porch') continue;
    const a = path[i], b = path[(i + 1) % path.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const deg = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) / (Math.PI / 180);
    g.push().at(a[0], 0, a[1]).rotY(deg);
    g.mat(m.white);
    g.pediment({ type: 'segment', w: len + 0.6, x: len / 2, y: TOP, z: 0.5, rise: 3.6, recess: 0.3, depth: 7, roofMat: m.roof, tympanumMat: m.wall });
    // a gilded cartouche in the tympanum
    if (!g.far) {
      g.mat(m.gold).flood(1.3);
      g.push().at(len / 2, TOP + 1.3, 0.25).scale(1, 1.25, 0.25);
      g.ball({ r: 0.9, segments: g.seg(12, 6) });
      g.pop();
      g.flood(1);
    }
    g.pop();
  }

  centre(k, g, m);
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) belfry(k, g, m, sx * TW.d, CZ + sz * TW.d);
  porchSteps(k, g, m);
  return g;
}

/** The central drum in two stages with volute buttresses, the helmet dome with dormers, lantern, onion, cross. */
function centre(k, g, m) {
  g.push().at(0, 0, CZ);
  // a square base on the roof the drum stands on
  g.mat(m.wall);
  g.prism({ pts: k.arcPath({ r: DR.r + 1.2, n: 8, from: 22.5, to: 382.5 }).slice(0, 8), y0: TOP - 0.5, y1: DR.y0, bottom: false });
  g.mat(m.white);
  if (!g.far) g.lathe({ profile: [[DR.r + 1.35, DR.y0 - 0.35], [DR.r + 1.45, DR.y0 - 0.2], [DR.r + 1.35, DR.y0], [DR.r, DR.y0]], sides: 8, start: 22.5, crease: 30 });
  // stage one: long windows between paired columns
  const d1 = g.drum({
    r: DR.r, h: DR.h1, n: 8, y: DR.y0, mat: m.wall, trimMat: m.white,
    window: { w: 1.9, h: 8.4, sill: 3.4, head: 'round', surround: { type: 'architrave', w: 0.25 }, keystone: true, bars: [2, 7], lit: 0.5 },
    cornice: { h: 1.6, proj: 1.7, entablature: true },
    base: { h: 0.6, proj: 0.25 },
  });
  // paired columns flanking the four windows that face the arms (the diagonals belong to the bell towers)
  if (!g.far) {
    const col = g.part((p) => p.column({ order: 'corinthian', h: DR.h1 - 1.6 - 0.6, d: 0.85, mat: m.white, capMat: m.white, baseMat: m.white }));
    for (let c = 0; c < 360; c += 90) {
      for (const da of [-17, -10.5, 10.5, 17]) {
        const a = (c + da) * (Math.PI / 180), rr = DR.r + 0.95;
        g.put(col, rr * Math.sin(a), DR.y0 + 0.6, rr * Math.cos(a), c + da);
      }
    }
  }
  // the volute buttresses at its foot, between the bell towers
  if (!g.far) {
    g.mat(m.white);
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5);
      g.push().at(0.4, DR.y0, DR.r - 0.1).rotY(-90);
      const pts = [];
      for (let j = 0; j <= 8; j++) {
        const t = (j / 8) * Math.PI / 2;
        pts.push([3.0 - 3.0 * Math.sin(t) * 0.92, 6.0 - 6.0 * Math.cos(t)]);
      }
      pts.push([0, 6.2], [0, 0]);
      g.extrude({ pts: pts.map(([u, v]) => [u, v]), z0: 0, z1: 0.8 });
      g.pop();
      g.pop();
    }
  }
  // stage two: a narrower drum with round-headed windows and pilasters
  g.mat(m.wall);
  const d2 = g.drum({
    r: DR.r2, h: DR.h2, n: 8, y: d1.top, mat: m.wall, trimMat: m.white,
    window: { w: 1.6, h: 5.0, sill: 2.4, head: 'round', surround: { type: 'band', w: 0.22 }, bars: [2, 4], lit: 0.4 },
    pilasters: { order: 'corinthian', w: 0.8 },
    cornice: { h: 1.3, proj: 0.9 },
  });
  // the helmet dome, grey with gilded garlands (ribs), and the oval dormers
  g.mat(m.dome).flood(0.6);
  const dm = g.dome({ type: 'baroque', r: DR.r2 + 0.4, h: 17.2, y: d2.top, top: 1.9, ribs: 8, ribMat: m.gold, ribW: 0.22 });
  if (!g.far) {
    for (let i = 0; i < 8; i++) {
      g.push().rotY(i * 45 + 22.5).at(0, d2.top + 3.2, DR.r2 - 0.2).rotX(-20);
      g.mat(m.white).flood(0.8);
      g.box({ w: 1.6, h: 2.6, d: 1.4, z: -0.4 });
      g.mat(m.dome).flood(0.5);
      g.wedge({ w: 1.9, h: 0.8, d: 1.6, y: 2.6, z: -0.4 });
      g.mat({ kind: 9, rgb: [27, 36, 48], pattern: 0, aux: 0 });
      if (g.near) g.quad([-0.45, 0.6, 0.31], [0.45, 0.6, 0.31], [0.45, 2.0, 0.31], [-0.45, 2.0, 0.31]);
      g.pop();
    }
    // the gilded garlands hanging between the ribs at the foot of the dome
    if (g.near) {
      g.mat(m.gold).flood(1.2);
      for (let i = 0; i < 8; i++) {
        const a0 = (i * 45 + 4) * (Math.PI / 180), a1 = (i * 45 + 41) * (Math.PI / 180), rr = DR.r2 + 0.5, y = d2.top + 1.2;
        g.garland([rr * Math.sin(a0), y, rr * Math.cos(a0)], [rr * Math.sin(a1), y, rr * Math.cos(a1)], 1.4, 0.12);
      }
    }
  }
  g.flood(1);
  // lantern, the gilded onion and the cross
  g.mat(m.wall);
  const ln = g.lantern({ r: 1.9, h: 4.4, n: 8, y: dm.top - 0.2, mat: m.wall, domeMat: m.dome, dome: { type: 'hemisphere', h: 1.2 }, finial: false });
  g.mat(m.white);
  g.cyl({ r: 0.9, r2: 0.6, h: 1.0, y: ln.top - 0.1, segments: g.seg(12, 8, 6) });
  g.mat(m.gold).flood(1.8);
  const on = g.dome({ type: 'onion', r: 0.6, h: 3.2, y: ln.top + 0.9, bulge: 1.8 });
  g.push().at(0, on.top, 0);
  g.cross({ h: H - on.top, type: 'latin', ball: 0.3 });
  g.pop();
  g.flood(1);
  g.pop();
}

/** One of the four open bell towers in two storeys hugging the drum, with its onion and cross. */
function belfry(k, g, m, x, z) {
  g.push().at(x, 0, z);
  g.mat(m.wall);
  const y0 = TOP - 0.5;
  if (g.far) {
    // far: a hexagonal shaft, the onion, a gilded spike and the cross
    g.cyl({ r: TW.r, h: 22.1, y: y0, segments: 6, caps: false });
    g.mat(m.dome).flood(0.6);
    const fd = g.dome({ type: 'onion', r: TW.r - 0.6, h: 9.0, y: y0 + 22.1, bulge: 1.3, segments: 6, rings: 3 });
    g.mat(m.gold).flood(1.6);
    g.cyl({ r: 0.5, r2: 0.05, h: 70 - fd.top - 2.2, y: fd.top, segments: 4, caps: false });
    g.box({ w: 1.4, h: 0.25, d: 0.15, y: 70 - 1.6, open: 'b' });
    g.flood(1);
    g.pop();
    return;
  }
  g.cyl({ r: TW.r + 0.35, h: 1.7, y: y0, segments: g.seg(16, 8, 6) });
  const open = { w: 1.5, h: 5.6, sill: 2.0, head: 'round', surround: { type: 'band', w: 0.2 }, keystone: true, bars: false, lit: 0 };
  const s1 = g.drum({ r: TW.r, h: 12.4, n: 4, y: y0 + 1.7, mat: m.wall, trimMat: m.white, window: open, columns: g.far ? undefined : { order: 'corinthian', d: 0.55, n: 8, stand: 0.75 }, cornice: { h: 0.9, proj: 0.7, entablature: true } });
  const s2 = g.drum({ r: TW.r - 0.45, h: 8.0, n: 4, y: s1.top, mat: m.wall, trimMat: m.white, window: { ...open, h: 3.8, sill: 1.4 }, pilasters: g.far ? undefined : { order: 'ionic', w: 0.45 }, cornice: { h: 0.7, proj: 0.5 } });
  g.mat(m.dome).flood(0.6);
  const dm = g.dome({ type: 'onion', r: TW.r - 0.6, h: 9.0, y: s2.top, bulge: 1.3, top: 0.5, ribs: 8, ribMat: m.gold, ribW: 0.1 });
  g.mat(m.wall).flood(1);
  g.cyl({ r: 0.55, h: 1.6, y: dm.top - 0.1, segments: g.seg(10, 6, 4) });
  g.mat(m.gold).flood(1.6);
  const on = g.dome({ type: 'onion', r: 0.4, h: 2.0, y: dm.top + 1.5, bulge: 1.7 });
  g.push().at(0, on.top, 0);
  g.cross({ h: Math.max(2.5, 70 - on.top), type: 'latin', ball: 0.2 });
  g.pop();
  g.flood(1);
  g.pop();
}

/** The granite steps in front of the west door. */
function porchSteps(k, g, m) {
  g.mat(m.steps).flood(0.6);
  g.stairs({ w: 9, n: 4, rise: 0.15, run: 0.4, x: 0, y: 0, z: 38.0 + 1.6 });
  g.flood(1);
}

export function collision(c) {
  const path = ring().map((p) => [p[0], p[1]]);
  c.ring(path, 0, TOP);
  c.floor(path, TOP);
  c.cylinder({ x: 0, z: CZ, r: DR.r + 1.2, n: 12, y0: TOP, y1: DR.y0 + DR.h1 + DR.h2 });
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) c.cylinder({ x: sx * TW.d, z: CZ + sz * TW.d, r: TW.r + 0.3, n: 8, y0: TOP, y1: TOP + 22 });
}
