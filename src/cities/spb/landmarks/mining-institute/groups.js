/**
 * The two groups on the podiums of the portico, Pudost stone: Pluto carrying off Proserpina with Cerberus at his feet
 * (V. Demut-Malinovsky) and Hercules strangling Antaeus (S. Pimenov). Poses, sizes and pedestals from
 * the photographs of 1895 (PastVu 1801783, 1801780) and 1975-1987 (1739969, 1441003). Both face the river (+z).
 */
const nude = { robe: 'none', dress: 'nude' };

/** A figure turned as a whole about its hips: `hip` where they are, `rot` = [about y, forward, sideways], degrees. */
function held(g, h, hip, rot, o) {
  g.push().at(...hip).rotY(rot[0]).rotX(rot[1]).rotZ(rot[2]).at(0, -h * 0.52, 0);
  g.figure({ h, ...o });
  g.pop();
}

/** The two-stepped block. */
function pedestal(g, M, w, d) {
  g.mat(M.slab).box({ w, d, y: 0, h: 0.46, open: 'b' });
  g.box({ w: w - 0.34, d: d - 0.34, y: 0.46, h: 0.24, open: 'b' });
}

/** Hanging cloth: a gathered fall of folds, `flat` deep against its width. */
function cloth(g, x, z, profile, folds, flat) {
  g.push().at(x, 0, z).scale(1, 1, flat).lathe({ profile, segments: g.near ? folds * 8 : 8, lobes: folds, lobeDepth: g.near ? 0.3 : 0.1, twist: 14 }).pop();
}

export function hercules(g, M, detail) {
  pedestal(g, M, 2.0, 1.75);
  g.push().at(0, 0.7, -0.1).mat(M.figure);
  g.figure({
    h: 3.42, detail, ...nude, build: 'heroic', face: 'mature', hair: 'curls', beard: 'full',
    pose: { lean: -5, twist: 10, look: 8, bow: 6, armR: { to: [0.14, 0.655, 0.2], pole: [-0.8, -0.35, 0.3], hand: 'hold' }, armL: { to: [0.05, 0.6, 0.27], pole: [0.8, -0.5, 0.2], hand: 'hold' }, legR: [-6, 4, 7], legL: [20, 22, 9] },
  });
  // Antaeus lifted off the earth, thrown back over the arms of Hercules
  held(g, 3.25, [0.47, 2.02, 0.4], [-74, -33, 0], {
    detail, ...nude, build: 'heroic', face: 'mature', hair: 'short',
    pose: { lean: -14, bow: -28, armR: [165, 38, 120], armL: [150, 44, 105], legR: [84, 122, 4], legL: [38, 62, 8] },
  });
  if (!g.far) {
    // the trunk behind his leg and the lion's skin that hangs over it
    g.push().at(-0.42, 0, -0.18).lathe({ profile: [[0.24, 0], [0.19, 0.3], [0.17, 0.85], [0, 0.88]], segments: 9 }).pop();
    cloth(g, 0.16, 0.05, [[0.3, 0], [0.2, 0.25], [0.17, 0.8], [0.2, 1.35], [0.12, 1.62], [0, 1.66]], 5, 0.62);
  }
  g.pop();
}

export function proserpina(g, M, detail) {
  pedestal(g, M, 2.05, 1.8);
  g.push().at(0, 0.7, -0.1).mat(M.figure);
  g.push().at(0.42, 0, -0.1).rotY(-28);
  g.figure({
    h: 3.42, detail, ...nude, build: 'heroic', face: 'mature', hair: 'curls', beard: 'full', headdress: 'crown',
    pose: { lean: -4, twist: -6, look: -14, bow: 12, armR: { to: [-0.12, 0.62, 0.25], pole: [-0.7, -0.5, 0.2], hand: 'hold' }, armL: { to: [-0.03, 0.56, 0.27], pole: [0.7, -0.6, 0.2], hand: 'hold' }, legR: [24, 26, 8], legL: [-10, 6, 8] },
  });
  g.pop();
  // Proserpina caught up in his arms, one hand over her brow, the other on his shoulder
  held(g, 3.15, [-0.42, 2.12, 0.34], [16, -8, 8], {
    detail, female: true, face: 'classical', hair: 'long', robe: 'none', mantle: { wrap: 'hips', vol: 1, cling: 0.7 },
    pose: { lean: -8, look: 12, bow: -14, armR: [158, 58, 118], armL: [80, 88, 28], legR: [6, 24, 3], legL: [36, 58, 4] },
  });
  if (!g.far) {
    // Cerberus lies across the block behind them: three heads
    g.capsule([-0.5, 0.22, -0.42], [0.62, 0.24, -0.42], 0.22, 0.26);
    for (const [x, y, z, r] of [[-0.72, 0.3, -0.12, 14], [-0.4, 0.26, 0.12, -10], [0.72, 0.42, -0.2, -40]]) {
      g.push().at(x, y, z).rotY(r);
      g.ball({ r: 0.2, x: 0, y: 0, z: 0, segments: g.near ? 14 : 6 });
      if (g.near) {
        g.capsule([0, -0.05, 0.12], [0, -0.08, 0.32], 0.115, 0.085);
        for (const s of [-1, 1]) g.capsule([s * 0.11, 0.13, -0.02], [s * 0.17, 0.27, -0.06], 0.055, 0.02);
      }
      g.pop();
    }
    // the cloth that falls from her knees and stiffens the group
    cloth(g, 0.12, -0.02, [[0.36, 0], [0.24, 0.3], [0.22, 1.0], [0.3, 1.7], [0.2, 2.05], [0, 2.1]], 7, 0.7);
  }
  g.pop();
}
