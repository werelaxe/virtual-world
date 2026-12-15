/**
 * Parts of the Winter Palace drawn once and stamped along the facades: the three windows of a bay with their
 * Rastrelli dressings (white surrounds, golden-ochre masks, cartouches and shells), the wrought-iron gates of
 * the main arches, the church dome, chimneys. Pure (runs in the landmark worker). Dossier: landmarks.md §3.1.
 */

/** Golden-ochre lion mask on a keystone, facing +z, centred on x, y (about 0.5 m high). */
export function mask(k, g, x, y, z, s = 1) {
  g.push().at(x, y, z).scale(s, s, s);
  k.ball(g, { rx: 0.2, ry: 0.24, rz: 0.1, y: 0, segments: 7, rings: 4 });
  // mane round the face, the muzzle
  g.push().rotX(90);
  k.torus(g, { R: 0.2, r: 0.06, y: 0, segments: 8, tube: 3, lobes: 8, lobeDepth: 0.3 });
  g.pop();
  k.ball(g, { rx: 0.08, ry: 0.07, rz: 0.06, y: -0.07, z: 0.08, segments: 5, rings: 3 });
  g.pop();
}

/** A cartouche (a scrolled shield) `w` wide and `h` high on the wall plane z, centred on x, its foot on y. */
export function cartouche(k, g, x, y, z, w, h, depth = 0.12) {
  const pts = [
    [0, 0], [w * 0.22, h * 0.08], [w * 0.5, h * 0.05], [w * 0.42, h * 0.35], [w * 0.5, h * 0.62], [w * 0.36, h * 0.8],
    [w * 0.18, h * 0.86], [0, h], [-w * 0.18, h * 0.86], [-w * 0.36, h * 0.8], [-w * 0.5, h * 0.62], [-w * 0.42, h * 0.35],
    [-w * 0.5, h * 0.05], [-w * 0.22, h * 0.08],
  ];
  g.push().at(x, y, z);
  k.extrude(g, { pts, z0: 0, z1: depth, back: false });
  // the swelling field
  k.ball(g, { rx: w * 0.28, ry: h * 0.3, rz: depth * 0.6, y: h * 0.45, z: depth, segments: 6, rings: 3 });
  g.pop();
}

/** A scallop shell fanning upwards (radius r) on the wall plane z, centred on x, its hinge on y. */
export function shell(k, g, x, y, z, r) {
  g.push().at(x, y, z).rotX(-90);
  k.lathe(g, { profile: [[r, 0], [r * 0.8, r * 0.18], [0, r * 0.26]], sweep: 180, start: -90, segments: 7, lobes: 7, lobeDepth: 0.12 });
  g.pop();
}

/**
 * The windows of one bay, each as a part to stamp at (x, sill): ground floor (segmental head, keystone mask),
 * first floor (round head, heavy surround, cartouche, cherub head, apron), second floor (segmental head,
 * surround with a shell). `wall` = wall material (reveals), `trim` white, `orn` golden ochre.
 */
export function windowParts(k, g, W, mats) {
  const { wall, trim, orn } = mats;
  const mk = (fn) => {
    g.push().mat(wall);
    const p = g.part(fn);
    g.pop();
    return p;
  };
  const ground = mk((p) => {
    p.window({ w: W.g.w, h: W.g.h, head: 'segment', rise: 0.32, surround: { type: 'band', w: 0.16, proj: 0.07 }, trimMat: trim, bars: [2, 3], lit: 0.25, sill: { h: 0.1, proj: 0.12 } });
    if (p.near) {
      p.push().mat(orn);
      mask(k, p, 0, W.g.h + 0.1, 0.1, 0.9);
      p.pop();
    }
  });
  const first = mk((p) => {
    p.window({ w: W.f.w, h: W.f.h, head: 'round', surround: { type: 'architrave', w: 0.26, proj: 0.11 }, trimMat: trim, bars: [2, 4], lit: 0.4, sill: { h: 0.12, proj: 0.16 } });
    if (p.near) {
      p.push().mat(orn);
      cartouche(k, p, 0, W.f.h + 0.05, 0.08, 0.7, 0.85);
      // a cherub head and two hanging garlands under it
      k.ball(p, { r: 0.13, x: 0, y: W.f.h + 0.42, z: 0.24, segments: 6, rings: 4 });
      p.pop();
      p.push().mat(trim);
      // apron panel under the sill with a moulded edge
      k.box(p, { w: W.f.w + 0.3, h: 0.55, d: 0.06, y: -0.75, z: 0.03, open: 'k' });
      k.box(p, { w: W.f.w - 0.1, h: 0.35, d: 0.05, y: -0.65, z: 0.08, open: 'k' });
      // scrolled ears at the springing
      for (const s of [-1, 1]) k.box(p, { w: 0.16, h: 0.42, d: 0.14, x: s * (W.f.w / 2 + 0.3), y: W.f.h - W.f.w / 2 - 0.3, z: 0.07, open: 'k' });
      p.pop();
    }
  });
  const second = mk((p) => {
    p.window({ w: W.s.w, h: W.s.h, head: 'segment', rise: 0.45, surround: { type: 'band', w: 0.18, proj: 0.08 }, trimMat: trim, bars: [2, 3], lit: 0.3, sill: { h: 0.09, proj: 0.12 } });
    if (p.near) {
      p.push().mat(orn);
      shell(k, p, 0, W.s.h + 0.12, 0.08, 0.34);
      p.pop();
    }
  });
  return { ground, first, second };
}

/**
 * A wrought-iron gate in an arched opening `w` wide, `h` high to the crown (round head), in the plane z = 0 of
 * the current frame, facing +z. `open`: the two leaves stand folded back against the reveals.
 * Bars, rails and scrolls in black iron; the double-headed eagle and the monogram in the head gilded.
 */
export function gate(k, g, M, w, h, open = false) {
  const spring = h - w / 2;
  const leaf = (sx) => {
    // one leaf, hinged at x = 0, extending towards sx * lw
    const lw = w / 2;
    g.mat(M.iron).flood(0.7);
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const x = (sx * (i + 0.5) * lw) / (n + 1);
      const top = Math.min(spring - 0.1, spring - 0.1);
      k.box(g, { w: 0.035, h: top, d: 0.035, x, y: 0, z: 0 });
      if (g.near) k.lathe(g, { profile: [[0.05, top], [0.012, top + 0.22]], x, sides: 4 });
    }
    for (const yy of [0.12, 1.1, spring * 0.62, spring - 0.25]) k.box(g, { w: lw, h: 0.07, d: 0.05, x: (sx * lw) / 2, y: yy, z: 0 });
    if (g.near) {
      // C-scrolls in the band between the middle rails
      for (let i = 0; i < 3; i++) {
        const cx = (sx * (i + 0.5) * lw) / 3;
        g.push().at(cx, spring * 0.62 + 0.55, 0).rotX(90);
        k.torus(g, { R: 0.24, r: 0.024, y: 0, segments: 10, tube: 3 });
        g.pop();
      }
    }
  };
  g.push();
  const lw = w / 2;
  if (open) {
    g.push().at(-lw + 0.08, 0, -0.1).rotY(-90);
    g.at(0, 0, 0);
    leaf(1);
    g.pop();
    g.push().at(lw - 0.08, 0, -0.1).rotY(90);
    leaf(-1);
    g.pop();
  } else {
    g.push().at(-lw, 0, 0);
    leaf(1);
    g.pop();
    g.push().at(lw, 0, 0);
    leaf(-1);
    g.pop();
  }
  // the fixed lunette in the arch: radiating bars, a ring, the gilded eagle
  g.mat(M.iron).flood(0.7);
  k.box(g, { w, h: 0.12, d: 0.06, y: spring - 0.1, z: 0 });
  const nR = g.near ? 9 : 5;
  for (let i = 1; i < nR; i++) {
    const a = (Math.PI * i) / nR;
    const r = w / 2 - 0.05;
    g.push().at(0, spring, 0).rotZ(90 - (a * 180) / Math.PI);
    k.box(g, { w: 0.035, h: r, d: 0.035, y: 0, z: 0 });
    g.pop();
  }
  g.push().at(0, spring, 0).rotX(90);
  k.torus(g, { R: w * 0.2, r: 0.04, y: 0, segments: g.seg(14, 8), tube: 3, half: false });
  g.pop();
  g.mat(M.gold).flood(1.2);
  g.push().at(0, spring + w * 0.08, 0.05);
  if (g.near) k.eagle(g, { h: w * 0.28, heads: 2, crown: true });
  else k.box(g, { w: w * 0.22, h: w * 0.22, d: 0.06 });
  g.pop();
  if (g.near) {
    // gilded rosettes on the rails
    for (const sx of [-1, 1]) for (const yy of [1.1, spring * 0.62]) k.ball(g, { r: 0.07, x: sx * lw * 0.5, y: yy + 0.035, z: 0.05, segments: 5, rings: 3 });
  }
  g.pop();
}

/** A white rendered chimney stack on the roof, with a cornice cap and a dark top. */
export function chimney(k, g, M, x, y, z, rotY) {
  g.push().at(x, y, z).rotY(rotY);
  g.mat(M.trim).flood(0);
  k.box(g, { w: 1.1, h: 2.0, d: 0.75, open: 'b' });
  k.box(g, { w: 1.3, h: 0.18, d: 0.95, y: 2.0 });
  g.mat(M.iron);
  k.box(g, { w: 0.9, h: 0.06, d: 0.55, y: 2.18 });
  g.pop();
}
