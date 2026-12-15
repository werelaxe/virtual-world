/**
 * Колокольня Никольского морского собора (Savva Chevakinsky, 1756–1758): the slim detached bell tower on the
 * Kryukov Canal, 105 m west of the cathedral (model `nikolsky`), "the most painted view in Kolomna". Dossier:
 * docs/style/landmarks.md §3.20; bells: life.md §11.5. The Tsushima obelisk in the garden is `tsushima-obelisk`.
 *
 * Local frame: origin = the centre of the mapped outline of relation 3290835 (a square of 11.4 m with chamfered
 * corners [M]); +z = azimuth 245.6°, the face towards the canal; the cathedral lies along −z.
 *
 * Four tiers diminishing upwards (dossier; levels [E], fitted to the OSM parts 15 / 25 / 35 / 41 m): (1) to 12.6 m
 * rusticated, the door on the cathedral side, Tuscan pilasters at the chamfers; (2) to 23.4 m, an arch on every
 * face, paired Ionic columns at the chamfered corners; (3) to 33.4 m, the open belfry with its bells, Corinthian
 * columns; (4) a round drum with four clock faces to 39.8 m; then the small gilded dome, a lantern and the thin
 * gilded spire with its cross at 54 m (the dossier's height; OSM says 60). Light blue, white orders, gilding.
 */
const H = 54;
/** The tiers: half side of the chamfered square, chamfer, foot, height to the entablature, entablature. */
const TIERS = [
  { s: 5.6, c: 2.5, y: 0, h: 11.6, e: 1.0, order: 'tuscan', open: false },
  { s: 4.85, c: 2.1, y: 12.6, h: 9.8, e: 1.0, order: 'ionic', open: true },
  { s: 4.2, c: 1.8, y: 23.4, h: 9.1, e: 0.9, order: 'corinthian', open: true },
];
const DRUM = { r: 3.1, y: 33.4, h: 5.6 };

export const meta = {
  id: 'nikolsky-bell-tower',
  name: 'Колокольня Никольского собора',
  replaces: [-3290835],
  at: { e: -970.51, n: -1881.59 },
  facing: 245.6,
  ground: 'curb',
  radius: 30,
  height: H,
  clear: [{ r: 9, props: true, barriers: false }],
  flood: { color: '#FFF2E0', strength: 1.15 },
  studio: { detail: [0, 30, 0, 14, 25, 6] },
};

function palette(k) {
  const K = k.KIND;
  return {
    wall: k.M.plaster('#86BFE0'),
    rustic: k.mat(K.plaster, '#86BFE0', { pattern: k.PATTERN.rustic, param: 45 }),
    white: k.mat(K.plaster, '#F4F1E8'),
    dark: k.mat(K.plaster, '#4C5A64', { ao: 0.45 }),
    plinth: k.mat(K.stone, '#8E8B86', { pattern: k.PATTERN.ashlar, param: 36 }),
    roof: k.M.roof('#5B7560'),
    gold: k.M.gold,
    goldRibs: k.M.goldRibs(12),
    bronze: k.M.bronze,
    clock: k.M.flat('#F2EEE2'),
    ink: k.M.flat('#1E2226'),
  };
}

/** A square of half side `s` with chamfered corners `c`, in kit order: the front (+z) first. */
function octo(s, c) {
  return [[-s + c, s], [s - c, s], [s, s - c], [s, -s + c], [s - c, -s], [-s + c, -s], [-s, -s + c], [-s, s - c]];
}

export function build(k, env) {
  const g = k.geo(env);
  const m = palette(k);
  g.flood(1);

  // the granite plinth under the whole tower
  const base = octo(TIERS[0].s + 0.15, TIERS[0].c + 0.06);
  g.mat(m.plinth);
  g.prism({ pts: base, y0: 0, y1: 0.8, bottom: false });

  TIERS.forEach((t, i) => tier(k, g, m, t, i));

  /* -------------------------------------------------------------- the clock drum, gilded dome, spire */
  const t3 = TIERS[2];
  // a low octagonal step from the belfry's roof to the drum
  g.mat(m.roof).flood(0.4);
  g.roof({ path: octo(t3.s + 0.4, t3.c + 0.16), y: DRUM.y, h: 0.8, run: 1.4 });
  g.flood(1);
  const d = g.drum({
    r: DRUM.r, h: DRUM.h, n: 4, y: DRUM.y + 0.5, mat: m.wall, trimMat: m.white,
    window: { w: 0.9, h: 2.1, sill: 0.7, head: 'round', surround: { type: 'band', w: 0.14 }, bars: [1, 2], lit: 0.2 },
    pilasters: { order: 'ionic', w: 0.42 },
    cornice: { h: 0.6, proj: 0.45 },
    base: { h: 0.4, proj: 0.15 },
  });
  // four clock faces between the windows, over the diagonals of the tower... on the axes of the faces they
  // would hide the windows; the drum's windows look along the axes, the clocks along the diagonals
  if (!g.far) {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90 + 45).at(0, DRUM.y + 0.5 + DRUM.h * 0.62, DRUM.r + 0.04);
      g.mat(m.white);
      g.push().rotX(90);
      g.cyl({ r: 0.78, h: 0.08, segments: g.seg(20, 10), caps: true });
      g.pop();
      g.clock({ r: 0.66, x: 0, y: 0, z: 0.1, face: m.clock, ink: m.ink, numerals: 'roman', rimMat: m.gold });
      g.pop();
    }
  }
  // the little gilded dome, a lantern, the needle and the cross
  g.flood(1.6);
  g.mat(m.goldRibs);
  const dm = g.dome({ type: 'baroque', r: DRUM.r + 0.25, h: 3.7, y: d.top, top: 0.62, segments: g.seg(28, 14, 8) });
  g.flood(1.1);
  g.mat(m.wall);
  g.lathe({ profile: [[0.62, dm.top], [0.62, dm.top + 1.3]], segments: g.seg(10, 8, 5) });
  if (!g.far) {
    g.mat(m.white);
    g.lathe({ profile: [[0.62, dm.top + 1.28], [0.8, dm.top + 1.4], [0.8, dm.top + 1.5], [0.4, dm.top + 1.52]], segments: g.seg(10, 8) });
    g.mat(k.M.glass);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90 + 45);
      g.quad([-0.18, dm.top + 0.3, 0.635], [0.18, dm.top + 0.3, 0.635], [0.18, dm.top + 1.05, 0.635], [-0.18, dm.top + 1.05, 0.635]);
      g.pop();
    }
  }
  g.flood(1.7);
  g.mat(m.gold);
  const sy = dm.top + 1.5;
  const crossH = 1.6;
  g.spire({ r: 0.52, h: H - crossH - sy - 0.35, y: sy, sides: 8, rTop: 0.03, ball: 0.22, bands: [0.12, 0.3], mat: m.gold });
  g.push().at(0, H - crossH, 0);
  g.cross({ h: crossH, type: 'latin', ball: 0 });
  g.pop();
  g.flood(1);

  return g;
}

/** One tier: the chamfered square with its openings, the order at the chamfers, the entablature. */
function tier(k, g, m, t, i) {
  const ring = octo(t.s, t.c);
  const y0 = t.y + (i === 0 ? 0.8 : 0), h = t.h - (i === 0 ? 0.8 : 0);
  const thick = i === 0 ? 1.1 : 0.7;
  // the main faces carry an arch (the door on the cathedral side of the lowest tier), the chamfers are blank
  for (let f = 0; f < 8; f++) {
    const a = ring[f], b = ring[(f + 1) % 8];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const deg = Math.atan2(-dz, dx) / (Math.PI / 180);
    const main = f % 2 === 0;
    g.push().at(a[0], 0, a[1]).rotY(deg);
    g.mat(i === 0 ? m.rustic : m.wall);
    const ow = main ? (i === 0 ? 2.4 : len * 0.5) : 0;
    const oh = i === 0 ? 5.2 : h * 0.66;
    const oy = y0 + (i === 0 ? 0 : h * 0.12);
    const isDoor = i === 0 && f === 4;
    const hole = main && (t.open || isDoor) ? [{ x: len / 2, y: oy, w: ow, h: oh, head: 'round' }] : [];
    if (g.far) g.quad([0, y0, 0], [len, y0, 0], [len, y0 + h, 0], [0, y0 + h, 0]);
    else g.wallOpenings({ x0: 0, y0, w: len, h, holes: hole, depth: hole.length ? thick : 0, z: 0 });
    if (!g.far && main) {
      g.mat(m.white);
      if (hole.length || i === 0) {
        // the archivolt and the imposts; a blind arch on the closed faces of the lowest tier
        const w2 = ow / 2, sy = oy + oh - w2;
        const pts = [[len / 2 - w2 - 0.22, oy], [len / 2 - w2 - 0.22, sy]];
        const na = g.near ? 12 : 5;
        for (let s = 1; s < na; s++) {
          const a2 = Math.PI - (s / na) * Math.PI;
          pts.push([len / 2 + Math.cos(a2) * (w2 + 0.22), sy + Math.sin(a2) * (w2 + 0.22)]);
        }
        pts.push([len / 2 + w2 + 0.22, sy], [len / 2 + w2 + 0.22, oy]);
        g.sweepV({ path: pts, profile: g.near ? [[0, 0], [0.1, 0], [0.12, 0.08], [0.12, 0.22], [0, 0.22]] : [[0, 0], [0.12, 0], [0.12, 0.22], [0, 0.22]], z: 0 });
        g.box({ w: 0.42, h: 0.5, d: 0.28, x: len / 2, y: oy + oh - 0.38, z: 0.14 });
        if (i === 0 && !isDoor) {
          // a blind arch: a niche-like window in it
          g.window({ w: 1.3, h: 2.6, x: len / 2, y: oy + 1.6, head: 'round', surround: false, bars: [2, 3], lit: 0.2 });
        }
      }
      if (hole.length && t.open) {
        // the bell-loft railing in the opening
        g.mat(m.white);
        g.box({ w: ow, h: 0.9, d: 0.22, x: len / 2, y: oy, z: -thick * 0.5 });
      }
    }
    if (isDoor && !g.far) {
      g.door({ w: 2.0, h: 3.6, head: 'round', x: len / 2, y: y0, z: -thick + 0.05, transom: 0.9, panels: [2, 4] });
    }
    g.pop();
  }
  // inside an open tier: the dark loft, its floor and ceiling, the bells
  if (t.open && !g.far) {
    // (the bells only near: from beyond 600 m the lofts are dark openings)
    const inner = octo(t.s - thick, Math.max(0.3, t.c - thick * 0.4));
    g.mat(m.dark);
    for (let f = 0; f < 8; f++) {
      const a = inner[f], b = inner[(f + 1) % 8];
      g.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]]);
    }
    g.face(inner.map((p) => [p[0], y0 + h, p[1]]));
    g.face(inner.slice().reverse().map((p) => [p[0], y0 + 0.02, p[1]]));
    g.mat(m.bronze).flood(0.4);
    const bells = i === 1 ? [[0, 1.6], [-1.3, 0.9], [1.3, 0.9]] : [[0, 1.1], [-1.1, 0.7], [1.1, 0.7], [0, 0.6]];
    if (g.near) bells.forEach(([bx, r], j) => {
      const bz = i === 1 ? 0 : (j - 1.5) * 0.4;
      const top = y0 + h - 0.6;
      g.lathe({ profile: [[r, top - r * 1.25], [r * 0.95, top - r * 1.15], [r * 0.62, top - r * 0.7], [r * 0.55, top - r * 0.15], [r * 0.3, top], [0, top + 0.02]], x: bx, z: bz, segments: g.seg(14, 8) });
      g.box({ w: 0.12, h: 0.6, d: 0.12, x: bx, y: top, z: bz });
    });
    g.flood(1);
    if (g.near) {
      g.mat(m.wall);
      g.box({ w: (t.s - thick) * 2, h: 0.3, d: 0.3, y: y0 + h - 0.6, z: 0 });
    }
  }
  // the order at the four chamfers
  if (!g.far) {
    g.mat(m.white);
    const colH = h - (i === 0 ? 0 : 0.7);
    const cd = colH / (i === 0 ? 8.5 : 9.5);
    // mid: the columns at the far level's detail (a plain shaft and block capital read the same from 600 m)
    const part = g.part((p) => p.withLod(g.near ? 'near' : 'far', () => {
      if (i > 0) p.box({ w: cd * 1.5, d: cd * 1.5, h: 0.7, open: 'b' });
      if (i === 0) p.pilaster({ order: 'tuscan', h: colH, w: cd, y: 0, z: 0 });
      else p.column({ order: t.order, h: colH, d: cd, y: 0.7 });
    }));
    for (let f = 1; f < 8; f += 2) {
      const a = ring[f], b = ring[(f + 1) % 8];
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const deg = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) / (Math.PI / 180);
      g.push().at(mx, y0, mz).rotY(deg);
      if (i === 0) g.put(part, 0, 0, 0);
      else {
        const gap = i === 1 ? cd * 0.78 : 0;
        const st = cd * 0.62;
        if (gap) {
          g.put(part, -gap, 0, st);
          g.put(part, gap, 0, st);
        } else g.put(part, 0, 0, st);
      }
      g.pop();
    }
  }
  // the entablature round the tier, breaking forward over the chamfers
  g.mat(m.white);
  g.entablature({ path: ring, closed: true, y: t.y + t.h, h: t.e, order: t.order, proj: t.e * 0.55, dentils: g.near && i > 0 });
  if (!g.far && i > 0) {
    for (let f = 1; f < 8; f += 2) {
      const a = ring[f], b = ring[(f + 1) % 8];
      const out = [((a[0] + b[0]) / 2), ((a[1] + b[1]) / 2)];
      const l = Math.hypot(out[0], out[1]);
      const nx = out[0] / l, nz = out[1] / l;
      const deg = Math.atan2(nx, nz) / (Math.PI / 180);
      g.push().at(out[0], 0, out[1]).rotY(deg);
      g.box({ w: i === 1 ? 2.4 : 1.4, h: t.e * 0.98, d: 1.0, y: t.y + t.h + 0.01, z: 0.35 });
      g.box({ w: (i === 1 ? 2.4 : 1.4) + 0.3, h: t.e * 0.25, d: 1.3, y: t.y + t.h + t.e * 0.76, z: 0.5 });
      g.pop();
    }
  }
  // the floor of the next tier: a step back with a low roof
  if (i < 2) {
    const nx = TIERS[i + 1];
    g.mat(m.roof).flood(0.4);
    g.roof({ path: octo(t.s + 0.2, t.c + 0.08), y: t.y + t.h + t.e, h: 0.35, run: Math.max(0.3, t.s - nx.s + 0.1) });
    g.flood(1);
  }
}
