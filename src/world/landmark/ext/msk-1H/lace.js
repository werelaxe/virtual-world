/**
 * The white-stone upper works that the Spasskaya and the Troitskaya share: the big ogee on two columns, the lace belt of
 * ogee arches between piers with obelisks, the pinnacles of the clock storey, the eight-sided belfry with its gables.
 * Dossier: docs/style-msk/landmarks-kremlin.md §2.4.
 */
import { grow, faces, shaft, lid, band, course, along, opening, ogee, post, obelisk, rail, idol, gilt, ngon } from './kit.js';
import { FOOT } from './tower.js';

/**
 * The great white ogee on two columns in the middle of a face, rising from a ledge into the lace belt; call it in the frame of
 * the face. `x` = the columns' distance from the middle, `ledge` = height of the ledge, `y` = foot of the ogee.
 */
export function frontOgee(g, P, o) {
  const { x: cx, ledge, y, w, h, z = 0.62, rim = 0.95 } = o;
  const lw = 2 * cx + 1.2, ch = y - ledge - 0.32;
  g.mat(P.white);
  g.box({ w: lw, h: 0.32, d: 0.5, y: ledge, z: 0.25, open: 'k' });
  if (g.near) g.box({ w: lw - 0.4, h: 0.2, d: 0.34, y: ledge - 0.2, z: 0.17, open: 'k' });
  for (const s of [-1, 1]) {
    g.push().at(s * cx, ledge + 0.32, 0.36);
    if (g.near) {
      g.box({ w: 0.9, h: 0.9, d: 0.7, open: 'k' });
      g.lathe({ profile: [[0.36, 0.9], [0.27, 1.1], [0.27, ch - 0.95], [0.4, ch - 0.65]], segments: 10 });
      g.box({ w: 1.05, h: 0.7, d: 0.8, y: ch - 0.7, open: 'k' });
    } else g.box({ w: 0.6, h: ch, d: 0.5, open: 'kb' });
    g.pop();
  }
  ogee(g, P, { w, h, y, z, t: 0.7, rim, proj: 0.16, knob: 0.32 });
  opening(g, P, { w: 0.85, h: 1.6, y: y + 0.8, z: z + 0.02, glass: true, sill: P.white });
}

/**
 * The lace belt on the plan `S` from the height `y`: `bays` open ogee arches a side between piers, obelisks with vanes on the
 * corners (`corner: { w, h, spire }`), small ones and idols between. `centre`: faces whose middle bays stand behind a big ogee.
 * `core` = the plan of what stands inside, `roof` = `[foot, top, plan]` of the green roof over the arcade.
 */
export function laceBelt(g, P, o) {
  const { S, y, bays = 4, centre = [0], corner = { w: 1.35, h: 2.7, spire: 4.2 }, spring = 2.05, gable = 2.7 } = o;
  faces(g, S, (w, i) => {
    const m = Array.isArray(bays) ? bays[i & 1] : bays, bw = (w - corner.w) / m, front = centre.includes(i);
    if (g.far) {
      for (let j = 0; j < m; j++) g.mat(P.brick).extrude({ pts: [[-bw * 0.42, 0], [bw * 0.42, 0], [bw * 0.42, spring], [0, spring + gable], [-bw * 0.42, spring]].map((p) => [p[0] + (j - (m - 1) / 2) * bw, p[1] + y]), z0: -0.6, z1: -0.1, back: true });
      return;
    }
    for (let j = 0; j < m; j++) {
      const x = (j - (m - 1) / 2) * bw;
      if (front && Math.abs(x) < bw && !g.near) continue;
      ogee(g, P, { w: bw - 0.4, h: gable, x, y: y + spring, z: -0.2, t: 0.5, aw: Math.min(bw - 1.35, 3), rim: 0.32, proj: 0.16, knob: 0.16 });
      if (g.near) {
        rail(g, P, { w: bw - 1.2, h: 0.35, x, y: y - 0.02, z: -0.35, pitch: 0.5 });
        idol(g, P, x, y + spring + gable + 0.05, -0.4, 0.95);
      }
    }
    for (let j = 1; j < m; j++) {
      const x = (j - m / 2) * bw;
      if (front && Math.abs(x) < bw * 0.5) continue;
      pierOf(g, P, x, y, -0.62, 1.05, corner.h - 0.3, 1.9);
      idol(g, P, x, y + corner.h + 1.5, -0.62, 0.7);
    }
  });
  const hw = S.w / 2 - corner.w / 2, hd = S.d / 2 - corner.w / 2;
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const x = S.x + sx * hw, z = S.z + sz * hd;
    const top = pierOf(g, P, x, y, z, corner.w, corner.h, corner.spire);
    if (g.far) continue;
    gilt(g, P, { x, y: top - 0.15, z, r: 0.08, cone: 0.3, ball: 0.1, pole: 0.9 });
    if (g.near) g.mat(P.gold).box({ w: 0.6, h: 0.36, d: 0.03, x: x + 0.33, y: top + 0.72, z });
  }
  if (o.roof) {
    g.mat(P.eaves);
    shaft(g, grow(S, -1.2), o.roof[0], o.roof[1], { to: o.roof[2] });
  }
  if (o.core) {
    g.mat(P.sunk);
    shaft(g, o.core, y, o.roof ? o.roof[0] + 0.9 : y + 3);
  }
}

/** A brick pier with white bands and white corner columns under a white obelisk; returns the height of the tip. */
export function pierOf(g, P, x, y, z, w, h, spire) {
  const W = P.obelisk || P.white;
  g.push().at(x, y, z);
  g.mat(P.brick).box({ w, d: w, h: h * 0.62, open: 'tb' });
  g.mat(P.white);
  if (g.near) {
    g.box({ w: w + 0.12, d: w + 0.12, h: 0.35, open: 'b' });
    g.box({ w: w + 0.16, d: w + 0.16, h: h * 0.38, y: h * 0.62 });
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) g.lathe({ profile: [[0.13, 0.35], [0.09, 0.45], [0.09, h * 0.55], [0.14, h * 0.62]], x: sx * (w / 2), z: sz * (w / 2), segments: 6 });
    g.box({ w: w + 0.34, d: w + 0.34, h: 0.18, y: h });
    g.mat(W);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lathe({ profile: [[0.14, 0], [0.06, 0.32], [0.12, 0.45], [0.01, 0.8]], x: sx * w * 0.5, z: sz * w * 0.5, y: h + 0.18, sides: 4 });
  } else if (g.mid) {
    g.box({ w: w + 0.2, d: w + 0.2, h: h * 0.44, y: h * 0.62, open: 'b' });
  } else g.box({ w, d: w, h: h * 0.4, y: h * 0.62, open: 'b' });
  g.mat(W).lathe({ profile: [[w * 0.56, h + 0.1], [w * 0.05, h + spire]], sides: 4 });
  g.pop();
  return y + h + spire;
}

/** Slim white pinnacles on the four corners of the plan `S`, from `y` two storeys up; `h` = height of the shaft, `spire` of the point. */
export function pinnacles(g, P, S, y, h, spire) {
  if (g.far) return;
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    const x = S.x + (sx * S.w) / 2, z = S.z + (sz * S.d) / 2;
    g.push().at(x, y, z).mat(P.white);
    if (g.near) {
      g.box({ w: 0.62, d: 0.62, h: h * 0.16, open: 'b' });
      for (const [a, b] of [[0.16, 0.48], [0.533, 0.88]]) g.lathe({ profile: [[0.27, h * a], [0.2, h * a + 0.25], [0.2, h * b - 0.3], [0.3, h * b]], segments: 8 });
      g.box({ w: 0.6, d: 0.6, h: h * 0.053, y: h * 0.48 }).box({ w: 0.66, d: 0.66, h: h * 0.12, y: h * 0.88 });
    } else g.box({ w: 0.44, d: 0.44, h, open: 'b' });
    g.lathe({ profile: [[0.32, h], [0.03, h + spire]], sides: 4 });
    g.pop();
    if (g.near) gilt(g, P, { x, y: y + h + spire - 0.1, z, r: 0.05, cone: 0.15, ball: 0.09, pole: 0.5 });
  }
}

/**
 * The eight-sided belfry on the octagon `O`: a white cornice with a row of holes at `y`, a parapet of brick and white balusters,
 * eight arches with paired white columns (springing at `spring`), ogee gables `gable` high, spirelets, and the green roof up to
 * the tent (`tentAt`: `[height, radius]`). `bells`: hang them.
 */
export function belfry(g, P, o) {
  const { O, y, spring, gable = 3, tentAt, bells = true } = o;
  const T = grow(O, 0.3), y1 = y + 1.3, floor = y + 3.4;
  g.mat(P.white);
  if (g.far) band(g, O, y, [[0, 0], [0.4, 0.4], [0.4, 1.3], [0, 1.3]]);
  else {
    band(g, O, y, [[0, 0], [0.12, 0], [0.12, 0.25], [0.3, 0.42], [0.3, 1.05], [0.45, 1.15], [0.45, 1.32], [0, 1.32]]);
    if (g.near) along(g, T, 0.62, g.part((p) => p.mat(P.dark).box({ w: 0.24, h: 0.3, d: 0.02, y: 0.62, z: 0.02, open: 'kb' })), { y });
  }
  g.mat(P.floor);
  lid(g, T, y1);
  g.mat(P.brick);
  shaft(g, O, y1, floor);
  if (!g.far) {
    faces(g, T, (w) => {
      rail(g, P, { w: w - 0.9, h: 0.95, y: y1 + 0.1, z: -0.05, pitch: 0.34 });
      for (const s of [-1, 1]) g.mat(P.brick).box({ w: 0.5, h: 1.2, d: 0.4, x: s * (w / 2 - 0.25), y: y1, z: -0.08, open: 'b' });
    });
    g.mat(P.white);
    course(g, O, floor - 0.25, 0.25, 0.14);
  }
  g.mat(P.floor);
  lid(g, O, floor);
  faces(g, O, (w) => {
    ogee(g, P, { w: w + 0.12, h: gable, y: spring, z: 0.12, t: 0.6, aw: w - 1.15, rim: 0.3, proj: 0.18, knob: 0.13 });
    if (g.far) return;
    for (const s of [-1, 1]) {
      g.mat(P.brick).box({ w: 0.6, h: spring - floor, d: 0.6, x: s * (w / 2 - 0.28), y: floor, z: -0.28, open: 'tb' });
      post(g, P, { x: s * (w / 2 - 0.34), y: floor - 0.3, z: 0.24, r: 0.15, h: spring - floor + 0.4 });
    }
    g.mat(P.iron).box({ w: w - 1, h: 0.1, d: 0.1, y: spring - 0.1, z: -0.4 });
    if (g.near) {
      if (bells) g.mat(P.bronze).lathe({ profile: [[0.52, 0], [0.5, 0.06], [0.36, 0.3], [0.27, 0.62], [0.2, 0.78], [0.02, 0.84]], y: spring - 1.05, z: -0.55, segments: 10 });
      opening(g, P, { w: 0.45, h: 0.6, y: y1 + 1.15, frame: null });
    }
  });
  g.mat(P.sunk);
  shaft(g, ngon(1.6, 8, O.x, O.z), floor, spring + 2.6);
  if (!g.far) {
    const c = grow(O, 0.32);
    for (let i = 0; i < 8; i++) {
      const a = ((i - 0.5) / 8) * 2 * Math.PI, x = O.x + c.r * Math.sin(a), z = O.z + c.r * Math.cos(a);
      obelisk(g, P, { x, y: spring + 0.35, z, w: 0.34, h: 0.7, spire: 1.7 });
      if (g.near) gilt(g, P, { x, y: spring + 2.7, z, r: 0.03, cone: 0.1, ball: 0.07, pole: 0.45 });
    }
  }
  g.mat(P.eaves);
  shaft(g, grow(O, 0.05), spring + 0.5, tentAt[0], { to: ngon(tentAt[1], 8, O.x, O.z) });
}

/** Collision of a tower with a passage: an outwork before a cube, `out` = [x0, x1, zFront], `cube` = [x0, x1, zFront, zBack]. */
export function gateWalls(c, o) {
  const { out, cube, w, h } = o, H = 27, r = w / 2, x = o.x || 0;
  c.wall([out[0], out[2]], [x - r, out[2]], FOOT, H).wall([x + r, out[2]], [out[1], out[2]], FOOT, H);
  c.wall([out[1], out[2]], [out[1], cube[2]], FOOT, H).wall([out[0], cube[2]], [out[0], out[2]], FOOT, H);
  c.wall([cube[0], cube[2]], [out[0], cube[2]], FOOT, H).wall([out[1], cube[2]], [cube[1], cube[2]], FOOT, H);
  c.wall([cube[1], cube[2]], [cube[1], cube[3]], FOOT, H).wall([cube[0], cube[3]], [cube[0], cube[2]], FOOT, H);
  c.wall([cube[1], cube[3]], [x + r, cube[3]], FOOT, H).wall([x - r, cube[3]], [cube[0], cube[3]], FOOT, H);
  // the sides of the passage, and the wall over it for whoever flies
  c.wall([x - r, out[2]], [x - r, cube[3]], FOOT, H).wall([x + r, cube[3]], [x + r, out[2]], FOOT, H);
  c.wall([x - r, out[2]], [x + r, out[2]], h, H).wall([x + r, cube[3]], [x - r, cube[3]], h, H);
}
