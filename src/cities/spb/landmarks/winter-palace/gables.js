/**
 * What stands on the cornice of the Winter Palace besides the balustrade: the gables of the fronts, the crown and the flag over the gates, the octagonal tower of
 * the optical telegraph over the north-west pavilion. The figures on the slopes and the gilded cartouches are models of the roof (`roof.js`).
 *
 * Frame of a gable: x along the wall, 0 its middle; y = 0 its foot; the wall plane is z = 0, the street +z.
 */

/** The moulded band of a gable: how far in from the outer edge, how far before the wall. The first point is the back edge of the roof on it. */
const BAND = (z, near) => (near
  ? [[0, z], [0.1, z], [0.16, z - 0.05], [0.36, z - 0.09], [0.4, z - 0.32], [0.62, z - 0.36], [0.68, z - 0.58], [0.9, z - 0.62], [0.95, z - 0.78], [1.0, z - 0.9]]
  : [[0, z], [0.38, z - 0.08], [0.42, z - 0.36], [1.0, z - 0.9]]);

/** Outer edge of a gable as points `[x, y]` from the left foot to the right one. */
function edge(q, g) {
  if (q.kind === 'three' || q.kind === 'neva' || q.kind === 'clock') return [[-q.w / 2, 0], [0, q.h], [q.w / 2, 0]];
  const R = (q.w * q.w / 4 + q.h * q.h) / (2 * q.h), a = Math.asin(q.w / 2 / R), n = g.seg(14, 8, 4);
  return Array.from({ length: n + 1 }, (_, i) => { const t = -a + (2 * a * i) / n; return [R * Math.sin(t), q.h - R + R * Math.cos(t)]; });
}

/** Draw one: `mats` { trim, wall, orn, roof }. */
export function gable(k, g, q, mats, BACK = -1.0) {
  const E = edge(q, g), flat = E.length === 3;
  // offset a point of the edge inwards by d
  const at = (i, d) => {
    if (!flat) { const R = (q.w * q.w / 4 + q.h * q.h) / (2 * q.h), c = q.h - R, [x, y] = E[i], s = 1 - d / R; return [x * s, c + (y - c) * s]; }
    const len = Math.hypot(q.w / 2, q.h), co = q.w / 2 / len, si = q.h / len;
    return i === 1 ? [0, q.h - d / co] : [(i === 0 ? -1 : 1) * (q.w / 2 - d / si), 0];
  };
  g.push();
  // the back and the roof on top
  g.mat(mats.trim);
  g.face(E.map(([x, y]) => [x, y, BACK])); // the edge runs over the top from the left: seen from behind
  g.mat(mats.roof).flood(0);
  for (let i = 0; i + 1 < E.length; i++) { const [a, b] = [E[i], E[i + 1]]; g.quad([a[0], a[1] + 0.05, q.z + 0.08], [b[0], b[1] + 0.05, q.z + 0.08], [b[0], b[1] + 0.05, BACK], [a[0], a[1] + 0.05, BACK]); }
  if (!g.far) for (let i = 0; i + 1 < E.length; i++) { const [a, b, c, d] = [E[i], E[i + 1], at(i + 1, 0.06), at(i, 0.06)]; g.quad([d[0], d[1], q.z + 0.08], [c[0], c[1], q.z + 0.08], [b[0], b[1] + 0.05, q.z + 0.08], [a[0], a[1] + 0.05, q.z + 0.08]); }
  g.mat(mats.trim).flood(1);
  if (g.far) { g.face([...E].reverse().map(([x, y]) => [x, y, q.z])); g.pop(); return; }
  const B = BAND(q.z, g.near), deep = B[B.length - 1];
  for (let j = 0; j + 1 < B.length; j++) for (let i = 0; i + 1 < E.length; i++) {
    const [d0, z0] = B[j], [d1, z1] = B[j + 1], a = at(i, d0), b = at(i + 1, d0), c = at(i + 1, d1), d = at(i, d1);
    g.quad([d[0], Math.max(0, d[1]), z1], [c[0], Math.max(0, c[1]), z1], [b[0], b[1], z0], [a[0], a[1], z0]);
  }
  // the field
  g.mat(q.kind === 'clock' || q.kind === 'three' ? mats.wall : mats.trim);
  g.face(E.map((_, i) => { const p = at(i, deep[0]); return [p[0], Math.max(0, p[1]), deep[1]]; }).reverse());
  if (flat) { g.mat(mats.trim); g.box({ w: q.w - 0.1, h: 0.3, d: q.z + 0.1, y: -0.02, z: (q.z - 0.1) / 2, open: 'kb' }); }
  // an arch ends in two feet that stand out over the wall
  else for (const s of [-1, 1]) { const o = (s * q.w) / 2, i = at(s < 0 ? 0 : E.length - 1, deep[0])[0], f = [[o, 0, 0], [i, 0, 0], [i, 0, deep[1]], [o, 0, q.z]]; g.quad(...(s < 0 ? f : f.reverse())); }
  g.pop();
}

/** The low attic, the clock, the pedestal of the crown, the mast with the flag: over the gates. */
export function clockGable(k, g, q, mats) {
  const up = q.up;
  g.mat(mats.trim).flood(1);
  g.box({ w: q.w + 0.3, h: up, d: q.z + 0.7, y: -up, z: (q.z - 0.9) / 2 - 0.05 }); // its foot too: it stands out over the recesses of the cornice
  if (!g.far) {
    g.box({ w: q.w + 0.5, h: 0.2, d: 0.2, y: -0.2, z: q.z - 0.02, open: 'k' });
    g.mat(mats.wall);
    for (const [x, w] of [[-3.6, 2.3], [-1.45, 1.1], [1.45, 1.1], [3.6, 2.3]]) g.quad([x - w / 2, -up + 0.25, q.z - 0.13], [x + w / 2, -up + 0.25, q.z - 0.13], [x + w / 2, -0.32, q.z - 0.13], [x - w / 2, -0.32, q.z - 0.13]);
  }
  gable(k, g, q, mats, -1.2);
  k.clock(g, { r: 0.74, x: 0, y: 1.12, z: q.z - 0.88, face: '#1B1B1D', ink: '#D9B24A', numerals: 'roman', rimMat: g.far ? k.mat(k.KIND.flat, '#1B1B1D') : mats.trim });
  // the pedestal of the crown
  g.mat(mats.roof).flood(0.4);
  g.box({ w: 2.3, h: 0.55, d: 1.7, y: q.h - 0.55, z: 0.2, open: 'b' });
  g.lathe({ profile: [[0.95, q.h], [0.7, q.h + 0.35], [0.62, q.h + 0.85], [0.92, q.h + 1.0], [0.92, q.h + 1.08], [0, q.h + 1.08]], sides: g.far ? 4 : 8, z: 0.2 });
  // the mast behind it and the flag
  g.mat(k.mat(k.KIND.flat, '#D8DAD8', { flood: 0.4 }));
  g.cyl({ r: 0.11, r2: 0.07, h: 10.5, x: -1.9, y: 0.6, z: -1.9, sides: g.near ? 7 : 4, caps: false });
  const n = g.far ? 1 : g.near ? 8 : 3, W = 3.6, S = 0.8, wave = (u) => 0.28 * Math.sin(u * 5.2) * u;
  ['#CC2B25', '#1F47A8', '#F2F2F0'].forEach((c, j) => {
    g.mat(k.mat(k.KIND.flat, c, { flood: 0.4 }));
    for (let i = 0; i < n; i++) {
      const [u, v] = [i / n, (i + 1) / n], y = 8.55 + j * S, d = (t) => -0.35 * t, P = (t, h) => [-1.82 + W * t, y + h + d(t), -1.9 + wave(t)];
      g.quad(P(u, 0), P(v, 0), P(v, S), P(u, S)); g.quad(P(v, 0), P(u, 0), P(u, S), P(v, S));
    }
  });
}

/** The tower of the optical telegraph (1833-39): an octagon of one tall storey, ochre cartouches, a low green dome, the gilded eagle. Origin: its middle on the roof. */
export function telegraph(k, g, mats, M) {
  const R = 4.35, H = 6.6, ap = R * Math.cos(Math.PI / 8), half = R * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    g.push().rotY(i * 45).at(0, 0, ap).mat(mats.wall).flood(0.8);
    g.quad([-half, 0, 0], [half, 0, 0], [half, H, 0], [-half, H, 0]);
    if (!g.far) {
      g.mat(mats.trim);
      for (const s of [-1, 1]) g.box({ w: 0.42, h: H, d: 0.14, x: s * (half - 0.2), z: 0.07, open: 'kbt' });
      if (i % 2) { g.window({ w: 1.1, h: 2.1, head: 'round', x: 0, y: 1.6, lit: 0.1 }); } else if (g.near) { g.mat(mats.trim); g.box({ w: 1.9, h: 0.1, d: 0.1, y: 1.2, z: 0.05, open: 'kb' }); }
      g.mat(mats.orn);
      if (g.near) { g.ball({ rx: 0.62, ry: 0.55, rz: 0.16, y: 5.35, z: 0.08, segments: 8, rings: 5 }); for (const a of [-60, -25, 25, 60]) g.ball({ rx: 0.2, ry: 0.32, rz: 0.12, x: Math.sin(a * Math.PI / 180) * 0.75, y: 5.35 + Math.cos(a * Math.PI / 180) * 0.45, z: 0.06, segments: 5, rings: 3 }); }
    }
    g.pop();
  }
  g.mat(mats.trim).flood(0.8);
  g.lathe({ profile: [[R + 0.05, H - 0.5], [R + 0.25, H - 0.35], [R + 0.3, H - 0.1], [R + 0.7, H + 0.05], [R + 0.75, H + 0.25]], sides: 8 });
  g.mat(mats.roof).flood(0.2);
  g.lathe({ profile: g.far ? [[R + 0.8, H + 0.25], [1.7, H + 0.9], [0, H + 2]] : [[R + 0.8, H + 0.22], [R + 0.8, H + 0.3], [1.75, H + 0.85], [1.72, H + 1.05], [1.35, H + 1.55], [0.7, H + 1.85], [0.22, H + 1.95], [0.2, H + 2.4]], sides: 8 });
  g.mat(M.gold).flood(1.6);
  if (g.near) { g.push().at(0, H + 2.35, 0).rotY(-90); k.eagle(g, { h: 2.2, heads: 2, crown: true }); g.pop(); } else g.box({ w: 1.6, h: 1.8, d: 0.3, y: H + 2.3 });
}
