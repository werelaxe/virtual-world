/**
 * Александровская колонна (1830–1834, Auguste Montferrand; angel by Boris Orlovsky) — the reference model of the
 * landmark kit. Dossier: docs/style/landmarks.md §3.2; candelabra: docs/style/street.md §6.2 (`L14`), the fence:
 * street.md (Palace Square, "column"); night: docs/style/life.md §10.2.
 *
 * Local frame: origin = centre of the OSM footprint of relation 2000648 on the ground of the square, +z = the
 * palace face (323.5°, the azimuth of the mapped square; the dossier gives 324°), +x = towards 53.5°.
 *
 * Heights bottom to top (the dossier's, the OSM parts agree within 0.4 m): three pink granite steps to 1.6 m;
 * red granite pedestal 6.3 m square to 8.6 m with bronze base moulding, four bronze reliefs 5.24 x 3.1 m, a
 * cornice with bronze eagles on the corners holding oak garlands, and two attic steps; bronze base ring with a
 * laurel torus to 10 m; the polished shaft 25.6 m, 3.66 → 3.17 m; bronze Doric capital to 38.2 m (abacus 5.2 m);
 * bronze cylinder with a hemispherical top to 41.2 m; the angel 4.26 m with a cross of 6.4 m (top 47.6 m).
 */

const R2 = Math.SQRT2;

export const meta = {
  id: 'alexander-column',
  name: 'Александровская колонна',
  replaces: [-2000648],
  // the centre of the mapped footprint (the city origin, the dossier's point, is 3 m to the south-west of it)
  at: { e: 2.585, n: 1.475 },
  facing: 323.5,
  ground: 'curb',
  radius: 24,
  height: 47.6,
  clear: [
    // the fence of 2004 is drawn here; the outer square of the mapped barriers (about 24 m) is left alone
    { r: 14, props: false, barriers: true },
    // the four L14 candelabra outside the corners are drawn here
    { r: 17, props: ['lamp'], barriers: false },
  ],
  // life.md §10.2: four narrow beams, the angel the brightest thing on the square, 4000 K
  flood: { color: '#FFF1DC', strength: 1.15 },
  studio: { detail: [0, 42.6, 0, 9, 28, 4] },
};

/** A square moulding drawn as a 4-sided lathe: `prof` = `[[half width, y], ...]` bottom to top. */
function squareMould(g, prof, y = 0) {
  g.lathe({ profile: prof.map(([a, h]) => [a * R2, h]), sides: 4, y, crease: 20 });
}

/** The pedestal relief of one face, on the plane z = 0 of the current frame (facing +z), bottom at y = 0. */
function reliefPanel(g, k, side, M, env) {
  const w = 5.24, h = 3.1;
  const bronze = M.bronze;
  g.push().mat(bronze).flood(1);
  // the slab and its moulded frame
  g.box({ w, h, d: 0.06, y: 0, z: 0.03, open: 'k' });
  if (!g.far) {
    const f = 0.14;
    for (const [bw, bh, bx, by] of [[w, f, 0, 0], [w, f, 0, h - f], [f, h - 2 * f, -w / 2 + f / 2, f], [f, h - 2 * f, w / 2 - f / 2, f]]) {
      g.box({ w: bw, h: bh, d: 0.12, x: bx, y: by, z: 0.06, open: 'k' });
    }
  }
  if (g.near) {
    // flattened figures: the depth of a high relief. Their raised surfaces are worn lighter than the dark
    // ground of the panel, which is what makes a dark bronze relief readable from the square
    g.mat(k.mat(k.KIND.bronze, '#5E5544'));
    const fig = (x, y, o, rot = 0, lean = 0) => {
      g.push().at(x, y, 0.07).scale(1, 1, 0.32).rotY(rot).rotZ(lean);
      const r = g.figure(o);
      g.pop();
      return r;
    };
    if (side === 'palace') {
      // two winged women holding a tablet with the inscription, armour below, two reclining river gods
      fig(-1.15, 0.95, { h: 1.95, female: true, robe: 'long', wings: { span: 0.45, raise: 30, sweep: 10 }, pose: { base: 'stand', armR: [70, 40, 60], armL: [100, 25, 30] } }, 18);
      fig(1.15, 0.95, { h: 1.95, female: true, robe: 'long', wings: { span: 0.45, raise: 30, sweep: 10 }, pose: { base: 'stand', armL: [70, 40, 60], armR: [100, 25, 30] } }, -18);
      g.push().mat(M.bronze);
      g.box({ w: 1.9, h: 0.95, d: 0.08, y: 1.75, z: 0.12 });
      g.box({ w: 2.0, h: 0.06, d: 0.1, y: 1.72, z: 0.13 });
      g.box({ w: 2.0, h: 0.06, d: 0.1, y: 2.7, z: 0.13 });
      g.pop();
      g.text({ text: 'АЛЕКСАНДРУ I-му\nБЛАГОДАРНАЯ\nРОССIЯ', h: 0.17, w: 1.75, x: 0, y: 2.42, z: 0.16, mat: k.mat(k.KIND.bronze, '#9C8A5C'), font: 'serif', spacing: 0.06 });
      // armour: a helmet, a shield and a cuirass on the ground line
      g.push().at(0, 0.16, 0.08).scale(1, 1, 0.35);
      g.trophy({ h: 1.45 });
      g.pop();
      // river gods, reclining
      fig(-1.95, 0.2, { h: 1.45, robe: 'none', pose: 'sit' }, 70, -70);
      fig(1.95, 0.2, { h: 1.45, robe: 'none', pose: 'sit' }, -70, 70);
    } else {
      const pairs = {
        arch: [{ pose: 'victory', wings: { span: 0.45, raise: 30, sweep: 10 }, holdR: 'wreath' }, { pose: 'contrapposto', holdL: 'branch' }],
        left: [{ pose: 'blessing', holdL: 'staff' }, { pose: 'contrapposto', holdR: 'branch' }],
        right: [{ pose: 'blessing', holdR: 'sword' }, { pose: 'orant' }],
      }[side];
      fig(-1.2, 0.16, { h: 2.6, female: true, robe: 'long', ...pairs[0] }, 15);
      fig(1.2, 0.16, { h: 2.6, female: true, robe: 'long', ...pairs[1] }, -15);
      if (side === 'arch') {
        // the shield with the years of the war
        g.push().at(0, 1.25, 0.1).rotX(90);
        g.lathe({ profile: [[0.62, 0], [0.6, 0.06], [0.5, 0.09], [0, 0.11]], segments: g.seg(28, 12), capBottom: true });
        g.pop();
        g.text({ text: '1812\n1813\n1814', h: 0.15, w: 0.7, x: 0, y: 1.43, z: 0.22, mat: k.mat(k.KIND.bronze, '#9C8A5C'), font: 'serif', spacing: 0.04 });
      } else {
        g.push().at(0, 0.16, 0.08).scale(1, 1, 0.35);
        g.vase({ h: 1.0, type: side === 'left' ? 'amphora' : 'urn' });
        g.pop();
      }
    }
  }
  g.pop();
}

/** One of the twelve cannon barrels standing upright as fence posts, crowned with a three-headed eagle. */
function cannon(g, M) {
  g.push().mat(M.iron).flood(0.6);
  g.box({ w: 0.62, h: 0.32, d: 0.62 });
  g.lathe({
    profile: [[0.27, 0.32], [0.29, 0.36], [0.27, 0.42], [0.26, 0.9], [0.28, 0.95], [0.25, 1.0], [0.21, 1.72], [0.24, 1.76], [0.245, 1.86], [0.2, 1.9], [0.12, 1.92]],
    segments: g.seg(14, 7, 5),
    capTop: true,
  });
  g.mat(M.gold).flood(0.8); // the beams aim at the column: the gilding of the fence only catches the spill
  g.push().at(0, 1.92, 0);
  if (g.near) g.eagle({ h: 0.55, heads: 3, crown: true, detail: 'medium' }); // at arm's length of a walker
  else g.box({ w: 0.4, h: 0.4, d: 0.1 });
  g.pop();
  g.pop();
}

/**
 * The fence (recreated 2004): 16.5 m square, 1.5 m high; cannon posts at the corners and flanking the double gate
 * in the middle of each side; between them spear pickets and staffs, every staff crowned with a small gilded
 * double-headed eagle (34 a side, 136 in all).
 */
function fence(g, M) {
  const F = 8.25, gate = 1.45, H = 1.5;
  // a staff with its eagle, drawn once and stamped
  const staff = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.cyl({ r: 0.024, h: 1.62, segments: 6, caps: true });
        p.lathe({ profile: [[0.04, 1.6], [0.045, 1.64], [0.02, 1.68]], segments: 6 });
        p.mat(M.gold).flood(0.8);
        p.push().at(0, 1.66, 0);
        p.eagle({ h: 0.26, heads: 2, crown: true });
        p.pop();
      })
    : null;
  const spear = g.near
    ? g.part((p) => {
        p.mat(M.iron).flood(0.5);
        p.box({ w: 0.022, h: 1.42, d: 0.022 });
        p.lathe({ profile: [[0.05, 1.42], [0.012, 1.58]], sides: 4 });
      })
    : null;
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * 90).at(0, 0, F);
    // the granite curb under the fence (pink granite)
    g.mat(M.granitePink).flood(0.6);
    g.box({ w: 2 * F + 0.6, h: 0.3, d: 0.45 });
    // corner cannon (one per side, the side's left end)
    g.push().at(-F, 0.3, 0);
    cannon(g, M);
    g.pop();
    for (const x of [-gate, gate]) {
      g.push().at(x, 0.3, 0);
      cannon(g, M);
      g.pop();
    }
    // rails and pickets of the two panels and the gate
    const runs = [[-F + 0.35, -gate - 0.35, 15], [-gate + 0.35, gate - 0.35, 4], [gate + 0.35, F - 0.35, 15]];
    g.mat(M.iron).flood(0.5);
    for (const [a, b, nStaff] of runs) {
      const L = b - a, mid = (a + b) / 2;
      g.box({ w: L, h: 0.06, d: 0.05, x: mid, y: 0.45 });
      g.box({ w: L, h: 0.06, d: 0.05, x: mid, y: 0.3 + H - 0.22 });
      const slot = L / nStaff;
      for (let i = 0; i < nStaff; i++) {
        const x = a + (i + 0.5) * slot;
        if (g.near) {
          g.put(staff, x, 0.3, 0);
          g.put(spear, x - slot / 3, 0.3, 0);
          g.put(spear, x + slot / 3, 0.3, 0);
        } else if (g.mid) {
          g.box({ w: 0.04, h: 1.62, d: 0.04, x, y: 0.3, open: 'b' });
        }
      }
    }
    g.pop();
  }
}

/** An L14 candelabrum: granite pedestal, a dark bronze standard, a lantern on top and four on arms. */
function candelabrum(g, M) {
  g.push();
  g.mat(M.granitePink).flood(0.4);
  g.box({ w: 1.1, h: 0.25, d: 1.1 });
  g.box({ w: 0.85, h: 0.75, d: 0.85, y: 0.25 });
  g.box({ w: 1.0, h: 0.12, d: 1.0, y: 1.0 });
  g.mat(M.bronze).flood(0.6);
  g.lathe({
    profile: [[0.32, 1.12], [0.3, 1.3], [0.2, 1.42], [0.22, 1.6], [0.16, 1.75], [0.15, 3.6], [0.2, 3.7], [0.14, 3.8], [0.13, 4.3], [0.2, 4.4], [0.1, 4.5]],
    segments: g.seg(14, 7, 4),
    capTop: true,
  });
  const lantern = (x, y, z, s) => {
    g.mat(M.bronze);
    g.box({ w: 0.3 * s, h: 0.06, d: 0.3 * s, x, y, z });
    g.mat(M.lamp);
    g.lathe({ profile: [[0.12 * s, y + 0.06], [0.2 * s, y + 0.42 * s], [0.18 * s, y + 0.5 * s]], x, z, sides: 6, capTop: true });
    g.mat(M.bronze);
    g.lathe({ profile: [[0.24 * s, y + 0.5 * s], [0.08 * s, y + 0.68 * s], [0.02 * s, y + 0.8 * s]], x, z, sides: 6 });
  };
  for (let i = 0; i < 4; i++) {
    const a = (i * 90 + 45) * (Math.PI / 180);
    const ex = Math.sin(a) * 0.75, ez = Math.cos(a) * 0.75;
    g.mat(M.bronze);
    if (!g.far) g.tube({ path: [[0, 3.75, 0], [ex * 0.5, 3.95, ez * 0.5], [ex, 3.9, ez]], r: 0.035, segments: g.seg(5, 4) });
    lantern(ex, 3.9, ez, 0.85);
  }
  lantern(0, 4.5, 0, 1.1);
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const stepMat = M.granitePink;

  /* -------------------------------------------------------------------- steps and pedestal (granite) */
  g.mat(stepMat).flood(0.8).ao(0.95);
  const steps = [[10.1, 0], [9.1, 0.533], [8.1, 1.066]];
  for (const [w, y] of steps) g.box({ w, h: 0.534, d: w, y, open: 'b' });
  // the four granite blocks at the corners of the second step (mapped as parts)
  if (!g.far) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.box({ w: 0.95, h: 0.75, d: 0.95, x: sx * 4.58, y: 1.066, z: sz * 4.58 });

  // the pedestal is the same red granite, unpolished: under the full wash it read a pale salmon pink brighter
  // than the shaft; a little less light keeps it the warm red of the stone (night only) [E]
  const graniteRed = { ...M.graniteRed, aux: Math.round(0.75 * 127.5) };
  g.mat(graniteRed);
  // plinth 6.3 m square
  g.box({ w: 6.3, h: 1.0, d: 6.3, y: 1.6, open: 'b' });
  // bronze base moulding: torus and cavetto, from 3.0 to 2.75 m half width
  g.mat(M.bronze);
  if (g.far) g.box({ w: 6.0, h: 0.6, d: 6.0, y: 2.6, open: 'b' });
  else squareMould(g, [[3.0, 2.6], [3.0, 2.68], [3.06, 2.78], [3.04, 2.88], [2.92, 2.95], [2.82, 3.02], [2.78, 3.12], [2.75, 3.2]]);
  // the die
  g.mat(graniteRed);
  g.box({ w: 5.5, h: 3.8, d: 5.5, y: 3.2, open: 'tb' });
  // the reliefs on the four faces (palace, right = 53.5°, arch, left = 233.5°)
  const sides = ['palace', 'right', 'arch', 'left'];
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90).at(0, 3.55, 2.75);
    reliefPanel(g, k, sides[i], M, env);
    g.pop();
  }
  // cornice 7.0 to 7.7 m, projecting to 6.3 m
  g.mat(graniteRed);
  if (g.far) g.box({ w: 6.3, h: 0.7, d: 6.3, y: 7.0 });
  else squareMould(g, [[2.75, 7.0], [2.82, 7.06], [2.86, 7.16], [2.98, 7.3], [3.1, 7.44], [3.15, 7.52], [3.15, 7.7], [2.86, 7.7]]);
  // attic: two steps to 8.6 m
  g.box({ w: 5.7, h: 0.45, d: 5.7, y: 7.7, open: 'b' });
  g.box({ w: 5.2, h: 0.45, d: 5.2, y: 8.15, open: 'b' });
  // bronze double-headed eagles on the four corners, oak garlands swagging between them along the attic
  g.mat(M.bronze).flood(1.1);
  for (let i = 0; i < 4; i++) {
    g.push().rotY(i * 90 + 45).at(0, 7.7, 4.05);
    g.eagle({ h: 1.25, heads: 2, crown: true, spread: 0.62, detail: 'medium' });
    g.pop();
    if (!g.far) {
      g.push().rotY(i * 90);
      g.garland([-2.35, 8.3, 2.88], [2.35, 8.3, 2.88], 0.42, g.near ? 0.11 : 0.08);
      g.pop();
    }
  }

  /* ------------------------------------------------------------------------------ base ring and shaft */
  g.mat(M.bronze).flood(1);
  g.box({ w: 4.7, h: 0.2, d: 4.7, y: 8.6, open: 'b' });
  g.lathe({ profile: [[2.25, 8.8], [2.32, 8.9], [2.38, 9.1], [2.36, 9.35], [2.28, 9.55], [2.1, 9.68], [1.98, 9.72], [1.94, 9.8], [1.98, 9.88], [1.9, 9.95], [1.83, 10.0]], segments: g.seg(48, 24, 8) });
  // the laurel wreath wrapped round the torus
  if (g.near) {
    g.torus({ R: 2.27, r: 0.3, y: 9.25, segments: 64, tube: 8, lobes: 56, lobeDepth: 0.02 });
    for (let i = 0; i < 4; i++) {
      // crossing ribbons
      const a0 = i * 90 + 20;
      const path = [];
      for (let t = 0; t <= 8; t++) {
        const a = ((a0 + t * 5) * Math.PI) / 180, y = 8.95 + t * 0.075;
        path.push([Math.sin(a) * 2.58, y, Math.cos(a) * 2.58]);
      }
      g.tube({ path, r: 0.05, segments: 5 });
    }
  }

  // the polished monolith: smooth, tapering with entasis, no flutes
  // life.md §10.2: four narrow beams, the angel (weight 2, below) the brightest thing on the square. The beams
  // rise from the corners of the square round the column (where the candelabra stand, 45° + 90° i): each paints
  // a soft vertical band of warm light up the red granite, strongest at the foot; between the bands the stone
  // stays a deep polished red. One even weight made the shaft a flat painted red. Weights [E], tuned on the
  // night pictures.
  g.mat(M.granitePolished).flood(0.45);
  const shaft = [];
  const R0 = 1.83, R1 = 1.585, y0 = 10.0, H = 25.6;
  const nProf = g.far ? 3 : 12;
  for (let i = 0; i <= nProf; i++) {
    const t = i / nProf;
    shaft.push([k.entasis(R0, R1, t), y0 + t * H]);
  }
  const beamW = (a01, t) => {
    const m = (((a01 * 360 - 45) % 90) + 90) % 90;
    const d = Math.min(m, 90 - m); // degrees from the nearest beam axis
    const beam = Math.exp(-((d / 17) ** 2));
    return { aux: Math.round((0.22 + 0.6 * beam) * (1.12 - 0.42 * t) * 127.5) };
  };
  g.lathe({ profile: shaft, segments: g.seg(96, 32, 8), crease: 60, paint: g.far ? undefined : beamW });
  // astragal
  g.mat(M.bronze).flood(1.1);
  g.torus({ R: R1 + 0.02, r: 0.1, y: 35.5, segments: g.seg(48, 24, 8), tube: g.seg(6, 4, 3) });

  /* ------------------------------------------------------------------------------- capital and above */
  // necking with annulets, echinus, square abacus (5.2 m)
  g.lathe({
    profile: [[1.6, 35.6], [1.6, 36.35], [1.66, 36.38], [1.64, 36.44], [1.7, 36.47], [1.68, 36.55], [1.9, 36.78], [2.15, 37.02], [2.36, 37.22], [2.48, 37.35]],
    segments: g.seg(48, 24, 8),
    crease: 50,
  });
  if (g.near) g.torus({ R: 2.0, r: 0.12, y: 36.9, segments: 48, tube: 6, lobes: 36, lobeDepth: 0.08 }); // egg and dart
  g.box({ w: 5.2, h: 0.55, d: 5.2, y: 37.35 });
  if (!g.far) squareMould(g, [[2.6, 37.9], [2.66, 37.96], [2.66, 38.02], [1.7, 38.02]]);
  g.box({ w: 3.0, h: 0.18, d: 3.0, y: 38.02, open: 'b' });

  // the bronze cylinder with its hemispherical top (≈ 3 m, ⌀ 2.5 m)
  const rc = 1.25;
  g.lathe({
    profile: [[1.42, 38.2], [1.42, 38.3], [1.32, 38.4], [rc, 38.48], [rc, 39.72], [1.32, 39.78], [1.42, 39.86], [1.42, 39.95], [rc, 39.95]],
    segments: g.seg(40, 20, 8),
    crease: 40,
  });
  g.push().at(0, 39.95, 0);
  g.dome({ type: 'hemisphere', r: rc, h: 1.25, mat: M.bronze });
  g.pop();

  /* ------------------------------------------------------------------------------------------ angel */
  // head bowed, right hand to the sky, the left holds a Latin cross 6.4 m high planted like a staff on a
  // serpent; two folded wings; faces the palace (+z). The brightest thing on the square at night.
  g.mat(M.bronze).flood(2);
  g.push().at(0, 41.2, 0);
  const angel = g.figure({
    h: 4.26,
    pose: 'pointUp',
    robe: 'long',
    wings: { span: 0.56, raise: -62, sweep: 76 },
    holdL: { type: 'cross', h: 6.4 / 4.26, w: 0.44 },
  });
  if (g.far) {
    // the silhouette figure carries nothing: the cross, taller than the angel, is what reads from afar
    g.box({ w: 0.16, h: 6.4, d: 0.16, x: 0.55, z: 0.1 });
    g.box({ w: 1.9, h: 0.16, d: 0.16, x: 0.55, y: 5.55, z: 0.1 });
  }
  if (g.near) {
    // the serpent crushed under the foot of the cross
    const hx = angel.handL[0] - 0.09, hz = angel.handL[2] + 0.09;
    const path = [];
    for (let t = 0; t <= 14; t++) {
      const a = t * 0.75;
      path.push([hx + Math.cos(a) * (0.42 - t * 0.012), 0.05 + Math.sin(t * 1.3) * 0.03, hz + Math.sin(a) * (0.42 - t * 0.012)]);
    }
    g.tube({ path, radii: path.map((_, t) => 0.07 - t * 0.003), segments: 6 });
  }
  g.pop();

  /* --------------------------------------------------------------------------- fence and candelabra */
  if (!g.far) {
    fence(g, M);
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90 + 45).at(0, 0, 15.0);
      candelabrum(g, M);
      g.pop();
    }
  }
  return g;
}

/**
 * Walls and walkable tops: the steps (each 0.53 m, climbable), the pedestal and the column as solids, the fence
 * as a wall from both sides (the gates are closed), the four candelabra.
 */
export function collision(c) {
  c.steps({ x: 0, z: 0, w: 10.1, d: 10.1, n: 3, rise: 0.533, run: 0.5 });
  c.box({ w: 6.3, d: 6.3, y0: 1.6, y1: 8.6 });
  c.cylinder({ r: 1.9, n: 16, y0: 8.6, y1: 38.2 });
  c.box({ w: 5.2, d: 5.2, y0: 37.35, y1: 38.2 });
  const F = 8.25 + 0.22;
  const sq = [[-F, F], [F, F], [F, -F], [-F, -F]];
  c.ring(sq, 0, 1.8);
  c.ring(sq, 0, 1.8, { inside: true });
  for (let i = 0; i < 4; i++) {
    const a = ((i * 90 + 45) * Math.PI) / 180;
    c.cylinder({ x: Math.sin(a) * 15, z: Math.cos(a) * 15, r: 0.6, n: 8, y0: 0, y1: 5 });
  }
}
