/**
 * White-stone Gothic of the Никольская башня (Rossi and Bove, after 1806 and 1816; dossier docs/style-msk/landmarks-kremlin.md §2.4):
 * pointed arches, crocketed gablets, quatrefoils, arcaded cornices, the big ogee with its rosette. Drawn in the frame of a wall.
 */

/** Points of a pointed arch `w` wide springing at `y`, from the left foot over the tip to the right, `n` steps a side. */
export function pointed(w, y, n = 5) {
  const L = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * (Math.PI / 3);
    L.push([w / 2 + w * Math.cos(a), y + w * Math.sin(a)]);
  }
  return L.concat(L.slice(0, -1).reverse().map((p) => [-p[0], p[1]]));
}

/**
 * A pointed window or blind arch, foot at the origin, `h` high to the tip: pane (`pane` material, null = none), white frame `fw`
 * wide and `fp` proud; `mull`: a mullion.
 */
export function lancet(g, P, o) {
  const { w, h, x = 0, y = 0, z = 0, fw = 0.16, fp = 0.12, pane = P.glass, mat = P.white } = o;
  if (g.far && !o.keep) return;
  const pts = pointed(w, h - w * 0.866, g.seg(5, 2, 1));
  g.push().at(x, y, z);
  if (pane) g.mat(pane).face([[-w / 2, 0, 0.02], [w / 2, 0, 0.02], ...pts.slice().reverse().map((p) => [p[0], p[1], 0.02])]);
  if (fw && !g.far) {
    g.mat(mat).sweepV({ path: [[-w / 2, 0], ...pts, [w / 2, 0]], profile: g.near ? [[0, 0], [fp, 0], [fp, fw], [0, fw]] : [[fp, 0], [fp, fw]], z: 0, caps: g.near });
    if (o.mull && g.near) g.box({ w: 0.12, h: h - w * 0.4, d: 0.1, z: 0.05, open: 'kb' });
  }
  g.pop();
}

/** A steep gablet with crockets and a knob, `w` wide and `h` high, foot at the origin. */
export function gablet(g, P, o) {
  const { w, h, x = 0, y = 0, z = 0, rim = 0.2, field = P.brick } = o;
  if (g.far) return;
  g.push().at(x, y, z);
  // concave sides: narrow above, spreading at the foot
  const L = [[-w / 2, 0], [-w * 0.44, h * 0.3], [-w * 0.27, h * 0.58], [0, h]];
  const pts = L.concat(L.slice(0, -1).reverse().map((p) => [-p[0], p[1]]));
  if (field) g.mat(field).face([...pts].reverse().map((p) => [p[0], p[1], 0.03]), { concave: true });
  g.mat(P.white).sweepV({ path: pts, profile: g.near ? [[0, 0], [0.16, 0], [0.16, rim], [0, rim]] : [[0.14, -rim * 0.4], [0.14, rim]], z: 0, caps: g.near });
  if (g.near) {
    const c = g.part((p) => p.mat(P.white).box({ w: 0.17, h: 0.17, d: 0.14, y: -0.02, open: 'kb' }));
    for (const t of [0.15, 0.32, 0.5, 0.68, 0.84]) {
      const i = t < 0.3 ? 0 : t < 0.58 ? 1 : 2, a = L[i], b = L[i + 1], u = (t * h - a[1]) / (b[1] - a[1]), X = a[0] + (b[0] - a[0]) * u;
      for (const s of [-1, 1]) g.put(c, s * (X - rim * 1.15), t * h, 0.03, 0);
    }
    g.lathe({ profile: [[0.07, h], [0.07, h + 0.25], [0.2, h + 0.35], [0.12, h + 0.45], [0.2, h + 0.62], [0.02, h + 0.72]], z: 0.05, segments: 6 });
  }
  g.pop();
}

/** A flat ring in the wall plane. */
export function hoop(g, mat, x, y, z, r, w, n = 10) {
  g.mat(mat);
  const p = (R, i) => [x + R * Math.sin((i * 2 * Math.PI) / n), y + R * Math.cos((i * 2 * Math.PI) / n), z];
  for (let i = 0; i < n; i++) g.quad(p(r + w, i + 1), p(r + w, i), p(r, i), p(r, i + 1));
}

/** A quatrefoil of four small hoops with a dark eye. */
export function quatrefoil(g, P, x, y, z, r, field = null) {
  if (!g.near) return;
  if (field) g.mat(field).face(Array.from({ length: 8 }, (_, i) => [x + r * Math.sin((-i * Math.PI) / 4), y + r * Math.cos((i * Math.PI) / 4), z - 0.01]));
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) hoop(g, P.white, x + dx * r * 0.42, y + dy * r * 0.42, z, r * 0.34, r * 0.17, 8);
}

/**
 * An arcaded white cornice hung under a line: scallops `pitch` apart with a pendant between, `h` high, its top at `y`, along
 * `w` metres centred.
 */
export function arcadeCornice(g, P, o) {
  const { w, y, h = 1.4, pitch = 1.2, z = 0 } = o;
  if (g.far) return;
  const n = Math.max(1, Math.round(w / pitch)), p = w / n;
  if (g.mid) {
    g.mat({ ...P.white, pattern: 10, param: Math.min(255, p * 50) }).box({ w, h: h * 0.7, d: 0.12, y: y - h * 0.75, z: z + 0.06, open: 'k' });
    return;
  }
  const bay = g.part((q) => {
    const r = p * 0.42;
    q.mat(P.white).arch({ w: 2 * r * 0.72, thick: r * 0.36, depth: 0.16, y: -h * 0.45, z: 0.16, faces: 'fse', segments: 7 });
    q.box({ w: p * 0.24, h: h * 0.5, d: 0.16, x: -p / 2, y: -h * 0.92, z: 0.08, open: 'k' });
    q.box({ w: p * 0.4, h: h * 0.12, d: 0.24, x: -p / 2, y: -h * 0.5, z: 0.12, open: 'k' });
    // the shell in the arch
    for (const a of [-50, -17, 17, 50]) {
      const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), R = r * 0.66;
      q.quad([s * R * 0.3 - 0.035 * c, -h * 0.45 + c * R * 0.3 + 0.035 * s, 0.05], [s * R * 0.3 + 0.035 * c, -h * 0.45 + c * R * 0.3 - 0.035 * s, 0.05], [s * R + 0.06 * c, -h * 0.45 + c * R - 0.06 * s, 0.05], [s * R - 0.06 * c, -h * 0.45 + c * R + 0.06 * s, 0.05]);
    }
    for (const s of [-1, 1]) q.lathe({ profile: [[0.02, -h], [0.09, -h * 0.86], [0.03, -h * 0.7]], x: s * p * 0.24, z: 0.06, sides: 4 });
  });
  for (let i = 0; i < n; i++) g.put(bay, -w / 2 + (i + 0.5) * p, y, z);
  g.mat(P.white).box({ w, h: 0.1, d: 0.2, y: y - 0.05, z: z + 0.1, open: 'k' });
}
