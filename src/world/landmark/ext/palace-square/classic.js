/**
 * Classical elements shared by the models of the Palace Square ensemble (Winter Palace, General Staff,
 * Hermitage): engaged columns with real capitals at a third of the kit's triangle cost, entablature
 * sections and the blocks that break forward over every column, cheap balustrades with pedestals, a low
 * roof over a ring building with courtyards, roof statues and the walk along a plan ring that the facades
 * of these long buildings are made of. Pure and DOM-free (runs in the landmark workers and in node).
 *
 * Every function takes the kit `k` (for its solids) and a `Geo` `g`, draws in the current frame and material.
 * Frame of a wall element: the wall plane is z = 0 facing +z, x runs along the wall, y = 0 is its foot.
 */

const DEG = Math.PI / 180;

/* -------------------------------------------------------------------------------------------- columns */

/** Entasis radius at height share `t` (0 foot .. 1 top): straight for the lower third, then curving in. */
function ent(R, rTop, t) {
  if (t <= 1 / 3) return R;
  const u = (t - 1 / 3) / (2 / 3);
  return R + (rTop - R) * (1 - Math.cos((u * Math.PI) / 2)) / (1 - Math.cos(Math.PI / 2));
}

/** A curled leaf facing +z: `w` wide, `h` high, the tip `out` forward. 6 triangles. */
function leaf(g, w, h, out) {
  const a = [-w / 2, 0, 0], b = [w / 2, 0, 0];
  const c = [w * 0.45, h * 0.62, out * 0.35], d = [-w * 0.45, h * 0.62, out * 0.35];
  const e = [0, h, out * 1.05];
  g.quad(a, b, c, d);
  g.face([d, c, e]);
}

/**
 * A column standing on y = 0 in front of the wall plane z = 0: free-standing when `stand` (distance of its
 * axis from the wall) is at least 1.2 radii, otherwise engaged and drawn only where it shows.
 *
 * - `order`: `'tuscan' | 'doric' | 'ionic' | 'corinthian' | 'composite'`; `h` total height; `d` lower diameter;
 * - `stand`: axis distance from the wall (default 0.6 d: a three-quarter column);
 * - `capMat`: material of the capital (ochre on the Winter Palace); `fluted`: shader flutes;
 * - `plinth`: false leaves the square slab out.
 * Near about 230 (Ionic) to 330 (Composite) triangles, mid 40, far 8.
 * Returns `{ top, capH, abacus, front }` (`front` = z of the face of the shaft at its top).
 * @param {Object} k kit @param {import('../../kit/geo.js').Geo} g @param {Object} o
 */
export function column(k, g, o) {
  const name = o.order || 'composite';
  const h = o.h, d = o.d || h / 10;
  const R = d / 2, rTop = R * 0.86;
  const stand = o.stand === undefined ? d * 0.6 : o.stand;
  const free = stand >= R * 1.2;
  const th0 = free ? 180 : Math.min(180, Math.acos(Math.max(-1, -stand / R)) / DEG + 6);
  const sweep = free ? 360 : 2 * th0, start = free ? 0 : -th0;
  const tuscan = name === 'tuscan' || name === 'doric';
  const leafy = name === 'corinthian' || name === 'composite';
  const baseH = 0.5 * d;
  const capH = tuscan ? 0.5 * d : name === 'ionic' ? 0.42 * d : 1.12 * d;
  const shaftH = h - baseH - capH;
  const abacus = (tuscan ? 1.3 : name === 'ionic' ? 1.28 : 1.42) * d;
  const segsFull = g.near ? Math.max(10, Math.round(14 * g.quality)) : g.mid ? 7 : 4;
  const segs = Math.max(3, Math.round((segsFull * sweep) / 360));
  const L = { sweep, start, segments: segs, z: stand };
  g.push().at(o.x || 0, o.y || 0, 0);
  const shaftMat = g.cur.slice();
  if (g.far) {
    k.box(g, { w: d * 0.9, h, d: d * 0.9, z: stand, open: 'kb' });
    g.pop();
    return { top: h, capH, abacus, front: stand + rTop };
  }
  // base: square plinth, torus, scotia, torus
  if (o.plinth !== false) k.box(g, { w: d * 1.32, h: baseH * 0.32, d: d * 1.32, z: stand, open: free ? 'b' : 'kb' });
  const b0 = baseH * 0.32, b = baseH - b0;
  const baseProf = g.near
    ? [[R * 1.3, b0], [R * 1.33, b0 + b * 0.22], [R * 1.22, b0 + b * 0.42], [R * 1.12, b0 + b * 0.55], [R * 1.17, b0 + b * 0.7], [R * 1.12, b0 + b * 0.88], [R, baseH]]
    : [[R * 1.3, b0], [R * 1.25, b0 + b * 0.5], [R, baseH]];
  k.lathe(g, { profile: baseProf, ...L, crease: 50 });
  // shaft with entasis
  if (o.fluted && g.near) g.mat({ pattern: k.PATTERN.flutes, param: 24 });
  const rows = g.near ? [0, 1 / 3, 0.66, 1] : [0, 1];
  k.lathe(g, { profile: rows.map((t) => [ent(R, rTop, t), baseH + shaftH * t]), ...L, crease: 60 });
  g.cur = shaftMat.slice();
  if (o.capMat) g.mat(o.capMat);
  const y = baseH + shaftH;
  if (g.mid) {
    if (leafy) k.lathe(g, { profile: [[rTop, y], [rTop * 1.18, y + capH * 0.5], [abacus * 0.42, y + capH * 0.85]], ...L, segments: Math.max(3, segs), lobes: 8, lobeDepth: 0.08 });
    else k.lathe(g, { profile: [[rTop, y], [rTop * 1.2, y + capH * 0.6]], ...L });
    k.box(g, { w: abacus, h: capH * (leafy ? 0.15 : 0.4), d: free ? abacus : abacus * 0.5 + stand, y: y + capH * (leafy ? 0.85 : 0.6), z: free ? stand : (abacus * 0.5 + stand) / 2, open: free ? '' : 'k' });
    g.pop();
    return { top: h, capH, abacus, front: stand + rTop };
  }
  // astragal
  k.lathe(g, { profile: [[rTop, y - d * 0.08], [rTop * 1.08, y - d * 0.06], [rTop * 1.08, y - d * 0.03], [rTop, y - d * 0.015]], ...L });
  const abD = free ? abacus : abacus / 2 + stand; // depth of the abacus from the wall
  const abZ = free ? stand : abD / 2;
  if (tuscan) {
    k.lathe(g, { profile: [[rTop, y], [rTop, y + capH * 0.3], [rTop * 1.06, y + capH * 0.36], [abacus * 0.46, y + capH * 0.62]], ...L, crease: 40 });
    k.box(g, { w: abacus, h: capH * 0.38, d: abD, y: y + capH * 0.62, z: abZ, open: free ? '' : 'k' });
  } else if (name === 'ionic') {
    // echinus with egg-and-dart (lobes), the cushion, two volutes seen from the front, abacus
    const eh = capH * 0.45;
    k.lathe(g, { profile: [[rTop, y], [rTop * 1.12, y + eh * 0.5], [rTop * 1.2, y + eh]], ...L, lobes: 14, lobeDepth: 0.05, crease: 40 });
    const vr = capH * 0.42, vx = abacus / 2 - vr * 0.7, z0 = free ? stand - rTop * 1.05 : 0, z1 = stand + rTop * 1.08;
    k.box(g, { w: vx * 2, h: capH * 0.5, d: z1 - z0, y: y + eh * 0.55, z: (z0 + z1) / 2, open: free ? 'b' : 'kb' });
    for (const s of [-1, 1]) {
      g.push().at(s * vx, y + capH * 0.48, z0).rotX(90);
      k.cyl(g, { r: vr, h: z1 - z0 + 0.02, segments: 9, caps: false });
      // the spiral read as a sunk eye and a rolled rim on the front face
      k.lathe(g, { profile: [[vr, z1 - z0 + 0.02], [vr * 0.75, z1 - z0 + 0.05], [vr * 0.3, z1 - z0 + 0.01], [0, z1 - z0 + 0.04]], y: 0, segments: 9 });
      g.pop();
    }
    k.box(g, { w: abacus * 0.92, h: capH * 0.14, d: free ? abacus * 0.92 : abD, y: y + capH * 0.86, z: abZ, open: free ? '' : 'k' });
  } else {
    // Corinthian / Composite: bell, two rows of leaves, (Composite: an Ionic echinus and big volutes), abacus
    const bell = capH * 0.84;
    const rb = abacus * 0.36;
    k.lathe(g, { profile: [[rTop, y], [rTop * 1.04, y + bell * 0.45], [rb * 0.95, y + bell * 0.88], [rb * 1.06, y + bell]], ...L, crease: 50 });
    const lw = (2 * Math.PI * rTop) / 8;
    const visible = (deg) => free || Math.cos(deg * DEG) > -stand / R + 0.05;
    for (let row = 0; row < 2; row++) {
      const y0 = y + row * bell * 0.3, lh = bell * (row ? 0.42 : 0.36), rr = rTop * (row ? 1.03 : 1.0);
      for (let i = 0; i < 8; i++) {
        const a = (i + row * 0.5) * 45;
        if (!visible(a)) continue;
        g.push().at(0, 0, stand).rotY(a).at(0, y0, rr);
        leaf(g, lw * 0.95, lh, d * (row ? 0.17 : 0.13));
        g.pop();
      }
    }
    const big = name === 'composite';
    if (big) k.lathe(g, { profile: [[rb * 0.9, y + bell * 0.66], [rb * 1.1, y + bell * 0.76], [rb * 1.06, y + bell * 0.86], [rb * 0.92, y + bell * 0.9]], ...L, lobes: 12, lobeDepth: 0.05 });
    const vr = capH * (big ? 0.17 : 0.1);
    for (let i = 0; i < 4; i++) {
      const a = 45 + i * 90;
      if (!visible(a)) continue;
      g.push().at(0, 0, stand).rotY(a).at(0, y + bell - vr * 0.9, abacus * 0.6 - vr);
      g.rotZ(90).at(0, -vr * 0.45, 0);
      k.cyl(g, { r: vr, h: vr * 0.9, segments: 7, caps: true });
      g.pop();
    }
    // abacus with concave sides and a rosette in front
    const c = abacus / 2, m = c * 0.82, q = c * 0.9;
    g.push().at(0, 0, stand);
    const pts = [[-c, -q], [-q, -c], [0, -m], [q, -c], [c, -q], [m, 0], [c, q], [q, c], [0, m], [-q, c], [-c, q], [-m, 0]];
    k.prism(g, { pts, y0: y + bell, y1: y + capH, bottom: free });
    k.ball(g, { r: capH * 0.07, x: 0, y: y + bell - capH * 0.05, z: m + capH * 0.02, segments: 5, rings: 3 });
    g.pop();
  }
  g.pop();
  return { top: h, capH, abacus, front: stand + rTop };
}

/* --------------------------------------------------------------------------------------- entablatures */

/**
 * Section of a classical entablature `h` high whose cornice projects `p`, against a wall (starts and ends at
 * out = 0), for `k.sweep`: architrave of three fascias, frieze, cornice with bed moulding, corona and cymatium.
 * `simple` gives the mid-level section.
 */
export function entProfile(h, p, simple = false, base = 0) {
  const a = 0.3 * h, f = 0.3 * h, c = h - a - f;
  const o = base;
  if (simple) return [[o, 0], [o + 0.04 * h, 0], [o + 0.04 * h, a + f], [p * 0.5, a + f + c * 0.3], [p, a + f + c * 0.55], [p, h], [0, h]];
  return [
    [o, 0], [o + 0.02 * h, 0], [o + 0.02 * h, a * 0.33], [o + 0.035 * h, a * 0.36], [o + 0.035 * h, a * 0.66], [o + 0.05 * h, a * 0.69],
    [o + 0.05 * h, a * 0.86], [o + 0.075 * h, a], [o + 0.04 * h, a + 0.02 * h],
    [o + 0.04 * h, a + f],
    [o + 0.04 * h + p * 0.06, a + f + c * 0.08], [p * 0.3, a + f + c * 0.14], [p * 0.3, a + f + c * 0.3], [p * 0.36, a + f + c * 0.34],
    [p * 0.92, a + f + c * 0.47], [p, a + f + c * 0.5], [p, a + f + c * 0.72], [p * 0.96, a + f + c * 0.76], [p * 1.06, a + f + c * 0.92],
    [p * 1.06, h], [0, h],
  ];
}

/**
 * The block of entablature that breaks forward over a column (a ressaut): the section `prof` (see
 * `entProfile`) swept round three sides of a block `w` wide standing `dz` in front of the wall, centred on `x`,
 * from `y`. Its back runs into the continuous entablature.
 */
export function ressaut(k, g, o) {
  const { x, w, dz } = o;
  k.sweep(g, { path: [[x - w / 2, 0], [x - w / 2, dz], [x + w / 2, dz], [x + w / 2, 0]], profile: o.prof, y: o.y, caps: false, crease: 40 });
}

/* ------------------------------------------------------------------------------------------- balustrade */

/**
 * A baluster `h` high (turned, four smooth sides: 16 triangles), as a part to stamp.
 * @returns {import('../../kit/geo.js').Geo}
 */
export function balusterPart(k, g, h) {
  return g.part((p) => {
    k.lathe(p, { profile: [[h * 0.11, 0], [h * 0.15, h * 0.32], [h * 0.07, h * 0.82], [h * 0.1, h]], segments: 4, start: 45, crease: 80 });
  });
}

/**
 * A balustrade along the x axis of the current frame from `x0` to `x1`, on `y`, `h` high (1.2), its face on
 * z = 0 (the wall line below), pedestals of width `pw` at `posts` (x positions). Near: plinth, real balusters
 * at `pitch`, handrail. Mid: plinth, a slotted panel and the rail. Far: a band.
 * `bal` = a baluster part from `balusterPart` (share it). The parapet stands `inset` behind the wall line.
 */
export function balustradeRun(k, g, o) {
  const { x0, x1, y } = o;
  const h = o.h || 1.2, pw = o.pw || 0.75, pitch = o.pitch || 0.36, t = o.thick || 0.42;
  const z = -(o.inset || 0) - t / 2;
  const posts = (o.posts || []).filter((px) => px > x0 - pw / 2 && px < x1 + pw / 2).sort((a, b) => a - b);
  const len = x1 - x0;
  if (len <= 0.05) return;
  if (g.far) {
    k.box(g, { w: len, h, d: t, x: (x0 + x1) / 2, y, z, open: 'b' });
    return;
  }
  const ph = h * 0.2, rh = h * 0.16;
  // plinth and handrail run through; pedestals stand proud
  k.box(g, { w: len, h: ph, d: t, x: (x0 + x1) / 2, y, z, open: 'b' });
  k.box(g, { w: len, h: rh, d: t + 0.08, x: (x0 + x1) / 2, y: y + h - rh, z });
  const pz = o.postZ === undefined ? z : o.postZ, pd = o.postD || t + 0.16;
  for (const px of posts) {
    k.box(g, { w: pw, h: h + 0.08, d: pd, x: px, y, z: pz, open: 'b' });
    if (g.near) k.box(g, { w: pw + 0.12, h: 0.1, d: pd + 0.12, x: px, y: y + h + 0.08, z: pz });
  }
  // the fields between pedestals
  const edges = [x0 - 1e9, ...posts.map((p) => p), x1 + 1e9];
  const yb = y + ph, bh = h - ph - rh;
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = Math.max(x0, edges[i] + (i > 0 ? pw / 2 : 0)), b = Math.min(x1, edges[i + 1] - (i + 1 < edges.length - 1 ? pw / 2 : 0));
    if (b - a < 0.15) continue;
    if (g.near && o.bal) {
      const n = Math.max(1, Math.round((b - a) / pitch));
      const s = (b - a) / n;
      for (let j = 0; j < n; j++) g.put(o.bal, a + (j + 0.5) * s, yb, z, 0, 1);
    } else {
      g.push().mat({ pattern: k.PATTERN.dentils, param: Math.round(pitch * 100) });
      g.quad([a, yb, z + t * 0.3], [b, yb, z + t * 0.3], [b, yb + bh, z + t * 0.3], [a, yb + bh, z + t * 0.3], [[a, 0], [b, 0], [b, 1], [a, 1]]);
      g.quad([b, yb, z - t * 0.3], [a, yb, z - t * 0.3], [a, yb + bh, z - t * 0.3], [b, yb + bh, z - t * 0.3], [[b, 0], [a, 0], [a, 1], [b, 1]]);
      g.pop();
    }
  }
}

/* ------------------------------------------------------------------------------------------------ roof */

/**
 * A low roof over a ring building with courtyards: planes rising `rise` over `run` from the eaves of the outer
 * ring (inset `inset` behind the wall line) and from the eaves of every courtyard, and a flat top between.
 * `outer` and `holes` are kit-order rings (outside on the normal side).
 */
export function ringRoof(k, g, o) {
  const y = o.y, rise = o.rise || 3, run = o.run || 7, inset = o.inset || 0.8;
  const outer = k.offsetPath(o.outer, true, -inset);
  const outerTop = k.offsetPath(outer, true, -run);
  const holes = (o.holes || []).map((h) => k.offsetPath(h, true, -inset));
  const holeTops = holes.map((h) => k.offsetPath(h, true, -run));
  const slope = (eaves, top) => {
    const n = eaves.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad([eaves[i][0], y, eaves[i][1]], [eaves[j][0], y, eaves[j][1]], [top[j][0], y + rise, top[j][1]], [top[i][0], y + rise, top[i][1]]);
    }
  };
  slope(outer, outerTop);
  holes.forEach((h, i) => slope(h, holeTops[i]));
  // the flat top: the outer top ring with the courtyards' top rings as holes (their winding is opposite)
  g.face(outerTop.map((p) => [p[0], y + rise, p[1]]), { concave: true, holes: holeTops.map((h) => h.map((p) => [p[0], y + rise, p[1]])) });
}

/* ------------------------------------------------------------------------------------------- the ring */

/** Signed area ×2 of a plan ring `[[x, z]]` (positive = counter-clockwise in x-z). */
export function area2(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s;
}

/**
 * The edges of a kit-order ring with what a facade needs to know about them: length, frame angle, whether each
 * end is a convex (outside) or a concave (re-entrant) corner, and a class:
 * `'front'` both ends convex (the face of a projecting block), `'back'` both concave (a recessed wall),
 * `'step'` one of each, `'return'` shorter than `minLen` (the cheek of a risalit).
 * Drops edges shorter than 0.05 m.
 */
export function ringEdges(ring, minLen = 5.5) {
  const pts = [];
  for (const p of ring) {
    const q = pts[pts.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) pts.push(p);
  }
  if (pts.length > 2) {
    const a = pts[0], b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) pts.pop();
  }
  const n = pts.length;
  // in kit order the outside is on the normal side (-dz, dx): turning towards it at a vertex = convex
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const deg = Math.atan2(dx, dz) / DEG - 90; // rotY that sends +x along the edge and +z outwards
    out.push({ i, a, b, len, dx: dx / len, dz: dz / len, deg });
  }
  const turn = (e0, e1) => e0.dx * e1.dz - e0.dz * e1.dx; // cross of consecutive directions
  for (let i = 0; i < n; i++) {
    const e = out[i], p = out[(i + n - 1) % n], q = out[(i + 1) % n];
    // outward normal is (-dz, dx): a turn towards it (left in x-z with this handedness) is convex
    e.convexA = turn(p, e) < 0;
    e.convexB = turn(e, q) < 0;
    e.cls = e.len < minLen ? 'return' : e.convexA && e.convexB ? 'front' : !e.convexA && !e.convexB ? 'back' : 'step';
  }
  return out;
}

/* ------------------------------------------------------------------------------------- roof sculpture */

/**
 * The statues of a roofline: a few poses drawn once at the mid level (nobody climbs the roof) and returned as
 * parts; `vase` a part of an urn. `h` = figure height.
 */
export function roofStatues(k, g, h, mat) {
  const poses = [
    { pose: { base: 'contrapposto', armR: [150, 25, 25], armL: [20, 20, 30] }, holdR: 'wreath', robe: 'long', female: true },
    { pose: { base: 'stand', armL: [70, 30, 70], armR: [10, 15, 20] }, holdL: 'shield', holdR: 'spear', robe: 'short', helmet: true, cloak: true },
    { pose: { base: 'contrapposto', armR: [100, 60, 40], armL: [40, 10, 60] }, holdR: 'torch', robe: 'long', female: true },
    { pose: { base: 'stand', armR: [60, 10, 90], armL: [15, 10, 20] }, holdR: 'branch', robe: 'long', cloak: true },
  ];
  return poses.map((p) =>
    g.part((q) => {
      q.mat(mat);
      q.withLod('mid', () => {
        k.box(q, { w: h * 0.3, h: h * 0.06, d: h * 0.3 });
        q.push().at(0, h * 0.06, 0);
        k.figure(q, { h, ...p });
        q.pop();
      });
    }),
  );
}

export { DEG, ent };
