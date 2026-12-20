/**
 * The Arch of New Holland, 1779–1787 after Vallin de la Mothe (docs/style/landmarks.md §3.26): the water gate of
 * the timber yard over the canal that runs from the Moika into the inner basin. A brick wall a little higher than
 * the warehouses with one tall round-headed opening rising from the water; on each side a pair of giant Tuscan
 * columns of pink granite, three-quarters round, ≈ 13 m, under a heavy granite entablature that breaks forward
 * over them; above it a lunette and a plain brick attic. Brick, granite and water, no ornament.
 *
 * Real data: the OSM outline of the arch (128981839, 13.3 × 6.5 m, 23 m) spans the canal between the ends of the
 * two Moika warehouse ranges; the ranges project there as pavilions 7–8 m wide, and the column pairs straddle the
 * joints [E for the pair spacing and the level table, sized to the dossier's 23 m height and > 8 m span].
 * The warehouses are the model `new-holland-warehouses`.
 *
 * Local frame: origin = the middle of the arch's front edge on the Moika side at quay level, +z = towards the
 * Moika (azimuth 197.9°), +x along the front (east-south-east).
 */

export const meta = {
  id: 'new-holland',
  name: 'Арка Новой Голландии',
  replaces: [128981839],
  at: { e: -1401.45, n: -1191.65 },
  facing: 197.9,
  ground: 'curb',
  radius: 18,
  height: 23.2,
  clear: [{ x: 0, z: 2.5, r: 11, props: true, barriers: true }],
  flood: { color: '#FFD9A8', strength: 1.1 },
  studio: { detail: [0, 9, 0, 22, 18, 6] },
};

/** Half width of the arch's own wall, depth, span of the opening, springing, top of the attic. */
const A = { half: 6.7, depth: 6.5, span: 8.4, spring: 9.6, top: 23.0 };
/** The order: column foot, height, diameter, axes of the inner and outer column of a pair. */
const O = { y: 1.0, h: 13.0, d: 1.6, xi: 5.25, xo: 7.75, ent: 2.6 };

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const M = k.M;
  const wl = (Number.isFinite(env.waterLevel) ? env.waterLevel : -2.6) - (Number.isFinite(env.curbHeight) ? env.curbHeight : 0.15);
  const m = {
    brick: M.brick,
    pink: k.mat(K.polished, '#A8938B'),
    pinkRough: M.granitePinkBlocks,
    grey: k.mat(K.stone, '#8A8682', { pattern: k.PATTERN.ashlar, param: 40 }),
    dark: k.mat(K.brick, '#6E3A2E', { pattern: k.PATTERN.brick, param: 38 }),
  };
  const yE = O.y + O.h; // foot of the entablature
  const yA = yE + O.ent; // top of the entablature
  const crown = A.spring + A.span / 2;
  const hw = A.half;
  g.flood(1);

  /* the wall with the opening; the reveal is the vault through the whole depth */
  g.mat(m.brick);
  const hole = { x: 0, y: wl - 0.2, w: A.span, h: crown - wl + 0.2, head: 'round' };
  if (g.far) {
    // far: the wall as quads round the opening
    g.quad([-hw, wl, 0], [-A.span / 2, wl, 0], [-A.span / 2, A.top, 0], [-hw, A.top, 0]);
    g.quad([A.span / 2, wl, 0], [hw, wl, 0], [hw, A.top, 0], [A.span / 2, A.top, 0]);
    g.quad([-A.span / 2, crown - A.span * 0.2, 0], [A.span / 2, crown - A.span * 0.2, 0], [A.span / 2, A.top, 0], [-A.span / 2, A.top, 0]);
  } else {
    g.wallOpenings({ x0: -hw, y0: wl - 0.6, w: 2 * hw, h: A.top - wl + 0.6, holes: [hole], depth: A.depth, z: 0 });
    // the back face on the basin side
    g.push().at(0, 0, -A.depth).rotY(180);
    g.wallOpenings({ x0: -hw, y0: wl - 0.6, w: 2 * hw, h: A.top - wl + 0.6, holes: [hole], depth: 0, z: 0 });
    g.pop();
  }
  // the ends of the arch's wall above the warehouse roofs, and its top
  for (const s of [-1, 1]) {
    g.push().at(s * hw, 0, -A.depth / 2).rotY(s * 90);
    g.quad([-A.depth / 2, 19.6, 0], [A.depth / 2, 19.6, 0], [A.depth / 2, A.top, 0], [-A.depth / 2, A.top, 0]);
    g.pop();
  }
  g.mat(m.grey);
  g.box({ w: 2 * hw + 0.5, h: 0.45, d: A.depth + 0.5, y: A.top - 0.2, z: -A.depth / 2, open: 'b' });

  /* granite: the footing in the water, the impost band at the springing, the archivolt and the keystone */
  g.mat(m.pinkRough);
  // the footing runs along the front either side of the opening: the canal passes through the arch
  for (const s of [-1, 1]) {
    const fw = hw + 0.1 - A.span / 2;
    g.box({ w: fw, h: 1.0 - wl + 0.05, d: 0.5, x: s * (A.span / 2 + fw / 2), y: wl, z: 0.05, open: 'bk' });
  }
  if (!g.far) {
    for (const s of [-1, 1]) {
      g.box({ w: 0.6, h: 1.0 - wl, d: A.depth, x: s * (A.span / 2 + 0.3), y: wl, z: -A.depth / 2, open: 'b' });
      g.box({ w: hw - A.span / 2 + 0.25, h: 0.55, d: 0.3, x: s * (A.span / 2 + (hw - A.span / 2) / 2), y: A.spring - 0.55, z: 0.1, open: 'b' });
    }
    const pts = [];
    const n = g.seg(16, 8);
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      pts.push([Math.cos(a) * (A.span / 2 + 0.05), A.spring + Math.sin(a) * (A.span / 2 + 0.05)]);
    }
    g.mat(m.pink);
    g.sweepV({ path: pts, profile: [[0, 0], [0.18, 0], [0.18, 0.75], [0, 0.75]], z: 0 });
    g.box({ w: 1.0, h: 1.5, d: 0.35, y: crown - 0.35, z: 0.17, open: 'b' });
    if (g.near) {
      // near: the voussoirs drawn as stones on the band, every other one a little proud
      const nv = 15;
      for (let i = 0; i < nv; i++) {
        if (i === (nv - 1) / 2) continue;
        const a = Math.PI - ((i + 0.5) / nv) * Math.PI;
        const r = A.span / 2 + 0.42;
        g.push().at(Math.cos(a) * r, A.spring + Math.sin(a) * r, 0.18).rotZ(a / (Math.PI / 180) - 90);
        g.box({ w: 0.72 * (i % 2 ? 0.9 : 1), h: 0.8, d: i % 2 ? 0.05 : 0.09, y: -0.4, open: 'bk' });
        g.pop();
      }
      // iron mooring rings on the footing, both faces
      g.mat(k.M.iron);
      for (const s of [-1, 1]) for (const z of [0.32, -A.depth - 0.02]) {
        g.push().at(s * (A.span / 2 + 1.2), 0.3, z).rotX(90);
        g.torus({ R: 0.16, r: 0.025, segments: 10, tube: 4 });
        g.pop();
      }
      // a corbel table of brick under the top band
      g.mat(m.brick);
      for (let x = -hw + 0.35; x < hw - 0.2; x += 0.6) g.box({ w: 0.3, h: 0.25, d: 0.22, x, y: A.top - 1.25, z: 0.11, open: 'bk' });
    }
  }

  /* the column pairs on granite pedestals rising from the water and the quay */
  // mid: the shafts at the far level's detail (from 600 m a Tuscan column is a cylinder and a slab)
  const col = g.part((p) => p.withLod(g.near ? 'near' : 'far', () => p.column({ order: 'tuscan', h: O.h, d: O.d, mat: m.pink, capMat: m.pink, baseMat: m.pink })));
  for (const s of [-1, 1]) {
    // pedestal under the pair
    g.mat(m.pinkRough);
    const x0 = s * O.xi, x1 = s * O.xo;
    const cx = (x0 + x1) / 2, w = Math.abs(x1 - x0) + O.d + 0.5;
    g.box({ w, h: O.y - wl, d: O.d * 0.85 + 0.6, x: cx, y: wl, z: (O.d * 0.85 + 0.6) / 2 - 0.3, open: 'bk' });
    g.mat(m.pink);
    for (const x of [x0, x1]) g.put(col, x, O.y, O.d * 0.25);
    // the entablature breaks forward over the pair
    g.mat(m.pinkRough);
    const dz = O.d * 0.25 + O.d * 0.62;
    g.box({ w: w - 0.2, h: O.ent * 0.62, d: dz + 0.2, x: cx, y: yE, z: dz / 2 - 0.1, open: 'b' });
    g.mat(m.pink);
    g.box({ w: w + 0.5, h: O.ent * 0.38, d: dz + 0.75, x: cx, y: yE + O.ent * 0.62, z: (dz + 0.75) / 2 - 0.35, open: 'b' });
  }
  // the entablature across the arch between the ressauts
  g.mat(m.pinkRough);
  g.box({ w: 2 * hw, h: O.ent * 0.62, d: 0.5, y: yE, z: 0.2, open: 'bk' });
  g.mat(m.pink);
  g.box({ w: 2 * hw, h: O.ent * 0.38, d: 0.95, y: yE + O.ent * 0.62, z: 0.42, open: 'bk' });

  /* the lunette over the entablature: a round-headed recess with a dark window, and the attic band */
  if (!g.far) {
    const lw = 4.6, ly = yA + 0.5, lh = 4.2;
    const yc = ly + lh - lw / 2; // centre of the round head
    const arc = [];
    const n = g.seg(12, 6);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      arc.push([Math.cos(a) * lw / 2, yc + Math.sin(a) * lw / 2, 0.02]);
    }
    // the glazed lunette: dark glass (never lit: a store behind it), a fan of iron glazing bars, a sill
    g.mat({ ...k.M.glass, aux: g.litAux(0) });
    g.quad([-lw / 2, ly, 0.02], [lw / 2, ly, 0.02], [lw / 2, yc, 0.02], [-lw / 2, yc, 0.02]);
    g.face([[lw / 2, yc, 0.02], ...arc.slice(1, -1), [-lw / 2, yc, 0.02]]);
    if (g.near) {
      g.mat(k.M.iron);
      for (let i = 1; i < 6; i++) {
        const a = Math.PI - (i / 6) * Math.PI;
        g.push().at(0, yc, 0.05).rotZ(a / (Math.PI / 180) - 90);
        g.box({ w: 0.07, h: lw / 2 - 0.05, d: 0.06, open: 'bk' });
        g.pop();
      }
      g.box({ w: lw, h: 0.08, d: 0.06, y: yc - 0.04, z: 0.05, open: 'k' });
      for (const x of [-lw / 4, 0, lw / 4]) g.box({ w: 0.07, h: yc - ly, d: 0.06, x, y: ly, z: 0.05, open: 'k' });
    }
    g.mat(m.pink);
    const rim = arc.map((p) => [p[0] * 1.06, ly + lh - lw / 2 + (p[1] - (ly + lh - lw / 2)) * 1.06]);
    // the frame: up the left jamb, over the head from left to right, down the right jamb (`arc` runs right to left)
    rim.reverse();
    g.sweepV({ path: [[rim[0][0], ly], ...rim, [rim[rim.length - 1][0], ly]], profile: [[0, 0], [0.12, 0], [0.12, 0.3], [0, 0.3]], z: 0 });
    g.box({ w: lw + 0.6, h: 0.3, d: 0.35, y: ly - 0.3, z: 0.17, open: 'b' });
    g.mat(m.grey);
    g.box({ w: 2 * hw + 0.2, h: 0.35, d: 0.25, y: A.top - 1.6, z: 0.12, open: 'b' });
  } else {
    g.mat({ ...k.M.glass, aux: g.litAux(0) });
    g.quad([-2.3, yA + 0.5, 0.03], [2.3, yA + 0.5, 0.03], [2.3, yA + 4.2, 0.03], [-2.3, yA + 4.2, 0.03]);
  }
  return g;
}

/** The piers block the way, the opening is open water; the top is walkable. */
export function collision(c, env) {
  const wl = (Number.isFinite(env.waterLevel) ? env.waterLevel : -2.6) - (Number.isFinite(env.curbHeight) ? env.curbHeight : 0.15);
  const pw = A.half - A.span / 2;
  for (const s of [-1, 1]) {
    c.box({ x: s * (A.span / 2 + pw / 2), z: -A.depth / 2, w: pw, d: A.depth, deg: 0, y0: wl, y1: A.top, top: true });
    for (const x of [O.xi, O.xo]) c.cylinder({ x: s * x, z: O.d * 0.25, r: O.d / 2, n: 10, y0: wl, y1: O.y + O.h });
  }
  c.box({ x: 0, z: -A.depth / 2, w: A.span, d: A.depth, deg: 0, y0: A.spring + A.span / 2, y1: A.top, top: true });
}
