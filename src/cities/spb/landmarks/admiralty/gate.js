/**
 * The gate of the Admiralty tower: the front and the back of the lower cube with the great arch, and its measures, shared with the sculpture before it
 * (`admiralty-nymphs.js`).
 *
 * The measures come from one photograph of the whole front from the fountain (see tower.js): the arch is a wide shallow niche under an archivolt of yellow
 * wedge stones with white joints and a brown metal lip; in the back wall of the niche stands the passage, 6 m wide, and between the two the band of trophies; one
 * white string course runs at the springing of both arches, at the top of the pedestals and on along the wings; below it the wall is laid in yellow blocks with
 * white joints on a foot of granite, above it is smooth and carries two panels of wreaths; the frieze is Doric, white triglyphs and emblems on yellow.
 *
 * The baked trophies, fasces and wreaths keep the metres of their clay (scripts/monuments/gate.js); `GATE.clay` says how large they stand here.
 */
export const GATE = {
  /** The springing of both arches, the top of the string course, the top of the slab under the nymphs. */
  spring: 5.0,
  /** The top of the smooth wall, the foot of the frieze. */
  frieze: 14.6,
  /** The passage, the niche and the archivolt: radii of the half circles. */
  pass: 2.97, niche: 4.59, arch: 6.33,
  /** How deep the niche is. */
  deep: 0.75,
  /** The band of trophies: radii. */
  band: [3.24, 4.385],
  /** The panels of wreaths: middle, foot, width and height. */
  panel: { x: 9.35, y: 12.0, w: 3.67, h: 1.53 },
  /** The fasces on the piers of the niche: middle, foot, height. */
  fasces: { x: 3.82, y: 1.35, h: 2.75 },
  /** The Glories with their banners over the keystone: the foot of the group, half its width. */
  glories: { y: 10.75, x: 4.7 },
  /** The nymphs: distance from the middle of the arch, from the wall; metres for a unit of their clay (a woman of 1.74). */
  nymphs: { x: 9.35, z: 1.95, unit: 2.15 },
  /** Size of the baked band of trophies, of the panels and of the fasces against their clay. */
  clay: { trophies: 1.08, wreaths: 1.08, fasces: 2.75 / 5.128 },
};
/** The top of the granite foot of the cube. */
export const FOOT = 0.95;
const { spring: S, pass: RP, niche: RN, arch: RA, deep: DN } = GATE, EDGE = 0.13;

/** One face of the cube, `w` wide and `h` high from the ground, in the plane z = 0 facing +z, the middle of the arch at x = 0. */
export function gateWall(g, k, Q, { w, h }) {
  const half = w / 2;
  if (g.far) {
    g.mat(Q.wall);
    g.quad([-half, FOOT, 0], [half, FOOT, 0], [half, h, 0], [-half, h, 0]);
    g.mat(Q.dark);
    g.face(k.openingOutline({ x: 0, y: FOOT, w: RP * 2, h: S - FOOT + RP, head: 'round' }, 4).map((p) => [p[0], p[1], 0.05]));
    return;
  }
  const lip = k.mat(k.KIND.flat, '#7E4230'), n = g.seg(36, 14, 6), ring = (r, z) => k.archPoints(r * 2, r, n).map((p) => [p[0], S + p[1], z, p[2], p[3]]);
  const pass = { x: 0, y: FOOT, w: RP * 2, h: S - FOOT + RP, head: 'round' };
  g.mat(Q.wall);
  g.wallOpenings({ x0: -half, y0: FOOT, w, h: h - FOOT, z: 0, holes: [{ x: 0, y: FOOT, w: RN * 2, h: S - FOOT + RN, head: 'round' }], depth: 0, segments: n });
  // the niche: jambs, soffit (it stands out before the wall with the wedge stones) and its back wall
  g.ao(0.86);
  for (const s of [-1, 1]) { const q = [[s * RN, FOOT, 0], [s * RN, FOOT, -DN], [s * RN, S, -DN], [s * RN, S, 0]]; g.quad(...(s < 0 ? q : q.reverse())); }
  g.vault({ w: RN * 2, rise: RN, z0: EDGE, z1: -DN, y: S, segments: n });
  g.ao(0.93);
  g.wallOpenings({ x0: -RN, y0: FOOT, w: RN * 2, h: S - FOOT + RN, z: -DN, holes: [pass], depth: 0, segments: n });
  g.ao(1);
  // the archivolt: yellow wedge stones between white joints, a sheet of brown metal over its back
  g.arch({ w: RN * 2, rise: RN, thick: RA - RN, depth: EDGE, y: S, z: EDGE, faces: 'f', segments: n });
  g.mat(lip).flood(0.5);
  g.arch({ w: RA * 2, rise: RA, thick: 0.07, depth: EDGE + 0.05, y: S, z: EDGE + 0.05, faces: 'fe', segments: n });
  { const a = ring(RA, EDGE + 0.05), b = ring(RA, 0); for (let i = 0; i < n; i++) g.quad(a[i + 1], a[i], b[i], b[i + 1]); }
  g.mat(Q.trim).flood(1.1);
  const J = 15, jw = 0.028;
  for (const s of [-1, 1]) for (let i = 0; i < J; i++) {
    const t = (0.14 + (i * (Math.PI / 2 - 0.3)) / (J - 1)), a = s < 0 ? Math.PI - t : t, c = Math.cos(a), q = Math.sin(a), at = (r, o, z) => [c * r - q * o, S + q * r + c * o, z];
    g.quad(at(RN, jw, EDGE + 0.012), at(RN, -jw, EDGE + 0.012), at(RA, -jw, EDGE + 0.012), at(RA, jw, EDGE + 0.012));
    if (g.near) g.quad(at(RN - 0.012, jw, -DN), at(RN - 0.012, -jw, -DN), at(RN - 0.012, -jw, EDGE), at(RN - 0.012, jw, EDGE));
  }
  // the keystone, white: a tall wedge in three faces that hangs a little below the soffit
  const key = (z, x0, x1, y0, y1) => [[-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]];
  for (const [z, z0, x0, x1, dy] of [[0.36, 0, 0.6, 0.78, 0], [0.46, 0.36, 0.34, 0.42, 0.04]]) {
    const y0 = S + RN - 0.12 - dy, y1 = S + RA + 0.2 + dy, f = key(z, x0, x1, y0, y1), b = key(z0 - (z0 ? 0 : DN * 0.6), x0, x1, y0, y1);
    g.quad(...f);
    g.quad(f[1], b[1], b[2], f[2]); g.quad(b[0], f[0], f[3], b[3]); g.quad(b[0], b[1], f[1], f[0]); g.quad(f[3], f[2], b[2], b[3]);
  }
  // the string course: along the wall, into the niche, round its piers into the passage
  const P = g.near ? [[0, 0], [0.05, 0.03], [0.05, 0.16], [0.13, 0.24], [0.13, 0.36], [0.2, 0.41], [0.2, 0.48], [0, 0.5]] : [[0, 0], [0.13, 0.2], [0.2, 0.48], [0, 0.5]];
  for (const s of [-1, 1]) {
    const path = [[-half, 0], [-RN, 0], [-RN, -DN], [-RP, -DN], [-RP, -DN - 0.9]], line = s < 0 ? path : path.map(([x, z]) => [-x, z]).reverse();
    g.sweep({ path: line, y: S - 0.5, profile: P, caps: false });
  }
  // the blocks of the lower wall: white joints on yellow
  const C = 0.4, B = 1.24, y0 = FOOT + 0.03, y1 = S - 0.5, rows = Math.round((y1 - y0) / C), ch = (y1 - y0) / rows;
  const strip = (x0, ya, x1, yb) => g.quad([x0, ya, 0.012], [x1, ya, 0.012], [x1, yb, 0.012], [x0, yb, 0.012]);
  for (const s of [-1, 1]) {
    const L = half - RN - 0.02, a = s < 0 ? -half : RN + 0.02;
    for (let r = 0; r <= rows; r++) {
      const y = y0 + r * ch;
      strip(a, y - 0.022, a + L, y + 0.022);
      if (r < rows) for (let x = B * (r % 2 ? 0.5 : 1); x < L - 0.2; x += B) { const X = s < 0 ? -RN - x : RN + x; strip(X - 0.022, y, X + 0.022, y + ch); }
    }
  }
  g.mat(Q.wall);
}

/** The Doric entablature of the cube: a thin band, white triglyphs and emblems on a yellow frieze, brackets under a deep cornice. */
export function gateFrieze(g, k, Q, { path, y, h, front }) {
  g.mat(Q.trim).flood(1.1);
  const pitch = 1.3, e = g.entablature({ path, closed: true, y, h, order: 'doric', parts: [0.08, 0.48, 0.44], proj: 0.95, friezeMat: Q.wall, });
  const tw = e.friezeH * 0.62;
  const tri = g.part((p) => {
    if (!g.near) { p.box({ w: tw, h: e.friezeH, d: 0.05, y: e.friezeY, z: 0.025, open: 'kb' }); return; }
    p.ao(0.72); p.box({ w: tw * 0.96, h: e.friezeH, d: 0.02, y: e.friezeY, z: 0.01, open: 'kb' }); p.ao(1);
    for (const i of [-1, 0, 1]) p.box({ w: tw * 0.24, h: e.friezeH * 0.86, d: 0.06, x: i * tw * 0.36, y: e.friezeY, z: 0.03, open: 'kb' });
    p.box({ w: tw * 1.04, h: e.friezeH * 0.12, d: 0.08, y: e.friezeY + e.friezeH * 0.88, z: 0.04, open: 'k' });
  });
  const row = (part) => k.eachSegment(path, true, (a, len, deg) => { g.push().at(a[0], 0, a[1]).rotY(deg); const n = Math.max(1, Math.round(len / pitch)); for (let i = 0; i < n; i++) g.put(part, ((i + 0.5) * len) / n, 0, 0); g.pop(); });
  row(tri);
  if (!g.near) return e;
  // the great flat blocks under the slab of the cornice, one over every triglyph, and the drops under it
  const hc = h - e.architraveH - e.friezeH, yc = e.friezeY + e.friezeH;
  const mutule = g.part((p) => { p.box({ w: tw, h: hc * 0.17, d: 0.62, y: yc + hc * 0.27, z: 0.36, open: 'k' }); p.box({ w: tw, h: 0.05, d: 0.08, y: y - 0.07, z: 0.03, open: 'kt' }); p.ao(0.8); for (let i = -2; i <= 2; i++) p.box({ w: tw * 0.12, h: 0.07, d: 0.05, x: (i * tw) / 5, y: y - 0.14, z: 0.028, open: 'kt' }); });
  row(mutule);
  // the emblems of the front: shields, crossed swords, anchors, turned by the place in the row
  g.mat(Q.trim).flood(1.1);
  const n = Math.round(front.w / pitch), r = e.friezeH * 0.34;
  const shield = g.part((p) => { p.push().rotX(90); p.lathe({ profile: [[r, 0], [r, 0.03], [r * 0.82, 0.05], [r * 0.3, 0.07], [0, 0.1]], segments: 10 }); p.pop(); });
  const cross = g.part((p) => { for (const a of [40, -40]) { p.push().rotZ(a); p.box({ w: 0.07, h: r * 2.5, d: 0.05, y: -r * 1.25, z: 0.025, open: 'k' }); p.box({ w: 0.26, h: 0.06, d: 0.06, y: -r * 0.8, z: 0.03, open: 'k' }); p.pop(); } });
  const anchor = g.part((p) => { p.push().rotZ(28); p.box({ w: 0.07, h: r * 2.2, d: 0.06, y: -r * 1.1, z: 0.03, open: 'k' }); p.box({ w: r * 1.1, h: 0.06, d: 0.06, y: r * 0.7, z: 0.03, open: 'k' }); p.tube({ path: [[-r * 0.8, -r * 0.45, 0.04], [-r * 0.5, -r * 0.95, 0.04], [0, -r * 1.12, 0.04], [r * 0.5, -r * 0.95, 0.04], [r * 0.8, -r * 0.45, 0.04]], r: 0.04, segments: 4 }); p.pop(); });
  for (const f of front.faces) {
    g.push().at(front.x, 0, f.z).rotY(f.rot);
    for (let i = 0; i + 1 < n; i++) { const x = ((i + 1) * front.w) / n - front.w / 2, c = e.friezeY + e.friezeH / 2; for (const q of [[cross, shield], [anchor], [shield, cross], [anchor, shield], [cross]][i % 5]) g.put(q, x, c, 0); }
    g.pop();
  }
  return e;
}

/**
 * The vault of the passage: rows of octagonal coffers, each with a rosette, pale plaster darkened in the hollows. `z0` front, `z1` back. At mid the shader's coffers.
 */
export function gateVault(g, k, { z0, z1 }) {
  const M = k.mat(k.KIND.plaster, '#D2CEC4', { flood: 0.8 });
  if (!g.near) { g.mat(k.withPattern(M, 'coffers', 11)).ao(0.7); g.vault({ w: RP * 2, rise: RP, z0, z1, y: S }); g.ao(1); return; }
  const N = 9, L = z0 - z1, R = Math.round(L / ((Math.PI * RP) / N)), da = Math.PI / N, dl = L / R, H = 0.17;
  // a point of the vault: across `u` (radians from the right springing, so that the faces look down into the passage), along `v` metres from the front, `h` sunk
  const P = (u, v, h) => { const r = RP + h; return [Math.cos(u) * r, S + Math.sin(u) * r, z0 - v]; };
  g.mat(M);
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) {
    const cu = (i + 0.5) * da, cv = (j + 0.5) * dl, at = (x, y, h) => P(cu + (x * da) / 2, cv + (y * dl) / 2, h);
    const oct = (m, h) => { const q = m * 0.42; return [[-q, -m], [q, -m], [m, -q], [m, q], [q, m], [-q, m], [-m, q], [-m, -q]].map(([x, y]) => at(x, y, h)); };
    const o = oct(0.84, 0), w = oct(0.62, H * 0.75), b = oct(0.54, H), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => at(x, y, 0));
    // the web between the coffers: four sides and four corners
    g.ao(0.82);
    for (let s = 0; s < 4; s++) { g.quad(c[s], c[(s + 1) % 4], o[(s * 2 + 1) % 8], o[s * 2]); g.face([c[(s + 1) % 4], o[(s * 2 + 2) % 8], o[s * 2 + 1]]); }
    g.ao(0.55); for (let s = 0; s < 8; s++) g.quad(o[s], o[(s + 1) % 8], w[(s + 1) % 8], w[s]);
    g.ao(0.4); g.face(b); for (let s = 0; s < 8; s += 1) g.quad(w[s], w[(s + 1) % 8], b[(s + 1) % 8], b[s]);
    // the rosette: eight petals that stand out of the ground, a boss
    g.ao(0.85);
    const top = at(0, 0, H * 0.35), ring = Array.from({ length: 12 }, (_, s) => { const a = (s * Math.PI) / 6, r = s % 2 ? 0.2 : 0.42; return at(Math.cos(a) * r, Math.sin(a) * r, s % 2 ? H * 0.95 : H * 0.6); });
    for (let s = 0; s < 12; s++) g.face([top, ring[s], ring[(s + 1) % 12]]);
  }
  // the vault is a chain of nine flats, the arches at its ends are round: what is left between them
  g.ao(0.8);
  for (const [v, s] of [[0, 1], [L, -1]]) for (let i = 0; i < N; i++) { const f = [0, 1, 2, 3, 4].map((q) => P((i + q / 4) * da, v, 0)); g.face(s > 0 ? f : f.reverse()); }
  g.ao(1);
}

/** The iron gates of the passage, opened: two leaves against its walls and the posts they hang on, `z` = the hinges. */
export function gateLeaves(g, k, { z }) {
  const iron = k.mat(k.KIND.iron, '#24211F', { flood: 0.15 }), len = RP - 0.35, top = (t) => 3.05 + 0.75 * (1 - t) ** 2;
  g.mat(iron);
  for (const s of [-1, 1]) {
    g.push().at(s * (RP - 0.11), 0, z);
    g.box({ w: 0.12, h: 4.0, d: 0.12, open: 'b' });
    g.push().rotY(90);
    // now x runs into the passage: from the post at 0 to the edge of the leaf
    if (!g.near) { g.box({ w: len, h: 1.0, d: 0.03, x: len / 2, y: 0.12 }); g.box({ w: len, h: 0.06, d: 0.03, x: len / 2, y: 3.0 }); }
    const n = g.near ? 19 : 7;
    for (let i = 0; i <= n; i++) { const t = i / n; g.box({ w: 0.028, h: top(t) - 0.1, d: 0.028, x: 0.08 + t * len, y: 0.1, open: 'b' }); if (g.near) g.lathe({ profile: [[0.012, 0], [0.032, 0.05], [0, 0.16]], segments: 4, x: 0.08 + t * len, y: top(t) }); }
    if (g.near) {
      for (const [y, h] of [[0.12, 0.06], [1.05, 0.05], [2.2, 0.05], [2.62, 0.04]]) g.box({ w: len, h, d: 0.036, x: 0.08 + len / 2, y });
      g.tube({ path: Array.from({ length: 9 }, (_, i) => [0.08 + (len * i) / 8, top(i / 8) - 0.14, 0]), r: 0.024, segments: 4 });
      g.box({ w: len - 0.1, h: 0.86, d: 0.014, x: 0.08 + len / 2, y: 0.16, open: 'tb' });
      // rings between the upper rails and scrolls over the plate
      for (let i = 0; i < n; i++) { const x = 0.08 + ((i + 0.5) / n) * len; g.push().at(x, 2.43, 0).rotX(90); g.torus({ R: 0.055, r: 0.011, segments: 8, sides: 3 }); g.pop(); g.push().at(x, 1.24, 0).rotX(90); g.torus({ R: 0.06, r: 0.012, segments: 8, sides: 3 }); g.pop(); }
    }
    g.pop();
    g.pop();
  }
}
