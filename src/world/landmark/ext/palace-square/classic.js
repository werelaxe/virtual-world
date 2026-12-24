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
import { TRANSOM, TRANSOM_AT } from '../../glazing.js';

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
 * - `stand`: axis distance from the wall (default 0.3 d: a three-quarter column);
 * - `capMat`: material of the capital (ochre on the Winter Palace); `fluted`: shader flutes;
 * - `plinth`: false leaves the square slab out; `segments`: steps round a full circle (near default 11).
 * Near about 160 (Ionic) to 230 (Composite) triangles for a three-quarter column, mid 16, far 8.
 * Returns `{ top, capH, abacus, front }` (`front` = z of the face of the shaft at its top).
 * @param {Object} k kit @param {import('../../kit/geo.js').Geo} g @param {Object} o
 */
export function column(k, g, o) {
  const name = o.order || 'composite';
  const h = o.h, d = o.d || h / 10;
  const R = d / 2, rTop = R * 0.86;
  const stand = o.stand === undefined ? d * 0.3 : o.stand;
  const free = stand >= R * 1.2;
  const th0 = free ? 180 : Math.min(180, Math.acos(Math.max(-1, -stand / R)) / DEG + 6);
  const sweep = free ? 360 : 2 * th0, start = free ? 0 : -th0;
  const tuscan = name === 'tuscan' || name === 'doric';
  const leafy = name === 'corinthian' || name === 'composite';
  const baseH = 0.5 * d;
  const capH = tuscan ? 0.5 * d : name === 'ionic' ? 0.42 * d : 1.12 * d;
  const shaftH = h - baseH - capH;
  const abacus = (tuscan ? 1.3 : name === 'ionic' ? 1.28 : 1.42) * d;
  const segsFull = o.segments || (g.near ? Math.max(7, Math.round(9.5 * g.quality)) : g.mid ? 5 : 4);
  const segs = Math.max(3, Math.round((segsFull * sweep) / 360));
  const L = { sweep, start, segments: segs, z: stand };
  const abD = free ? abacus : abacus / 2 + stand; // depth of the abacus from the wall
  const abZ = free ? stand : abD / 2;
  const front = stand + rTop;
  g.push().at(o.x || 0, o.y || 0, 0);
  const shaftMat = g.cur.slice();
  if (g.far) {
    k.box(g, { w: d * 0.9, h, d: free ? d * 0.9 : front, z: free ? stand : front / 2, open: free ? 'b' : 'kb' });
    g.pop();
    return { top: h, capH, abacus, front };
  }
  if (g.mid) {
    k.lathe(g, { profile: [[R * 1.05, 0], [rTop, h - capH]], ...L, segments: Math.max(3, Math.round((5 * sweep) / 360)) });
    if (o.capMat) g.mat(o.capMat);
    k.box(g, { w: abacus, h: capH, d: abD, y: h - capH, z: abZ, open: free ? 'b' : 'kb' });
    g.pop();
    return { top: h, capH, abacus, front };
  }
  // base: square plinth, torus, scotia, torus
  if (o.plinth !== false) k.box(g, { w: d * 1.32, h: baseH * 0.32, d: free ? d * 1.32 : stand + d * 0.66, z: free ? stand : (stand + d * 0.66) / 2, open: free ? 'b' : 'kb' });
  const b0 = baseH * 0.32, b = baseH - b0;
  k.lathe(g, { profile: [[R * 1.3, b0], [R * 1.28, b0 + b * 0.45], [R, baseH]], ...L, crease: 50 });
  // shaft with entasis
  if (o.fluted) g.mat({ pattern: k.PATTERN.flutes, param: 24 });
  k.lathe(g, { profile: [0, 0.45, 1].map((t) => [ent(R, rTop, t), baseH + shaftH * t]), ...L, crease: 60 });
  g.cur = shaftMat.slice();
  if (o.capMat) g.mat(o.capMat);
  const y = baseH + shaftH;
  if (tuscan) {
    k.lathe(g, { profile: [[rTop, y], [rTop * 1.08, y + capH * 0.3], [abacus * 0.46, y + capH * 0.62]], ...L, crease: 40 });
    k.box(g, { w: abacus, h: capH * 0.38, d: abD, y: y + capH * 0.62, z: abZ, open: free ? '' : 'k' });
  } else if (name === 'ionic') {
    // echinus with egg-and-dart (lobes), the cushion, two volutes seen from the front, abacus
    const eh = capH * 0.45;
    k.lathe(g, { profile: [[rTop, y], [rTop * 1.22, y + eh]], ...L, lobes: 12, lobeDepth: 0.06 });
    const vr = capH * 0.42, vx = abacus / 2 - vr * 0.7, z0 = free ? stand - rTop * 1.05 : 0, z1 = stand + rTop * 1.08;
    k.box(g, { w: vx * 2, h: capH * 0.5, d: z1 - z0, y: y + eh * 0.55, z: (z0 + z1) / 2, open: free ? 'b' : 'kb' });
    for (const s of [-1, 1]) {
      g.push().at(s * vx, y + capH * 0.48, z0).rotX(90);
      k.cyl(g, { r: vr, h: z1 - z0 + 0.02, segments: 7, caps: false });
      // the spiral read as a rolled rim and a sunk eye on the front face
      k.lathe(g, { profile: [[vr, z1 - z0 + 0.02], [0, z1 - z0 - 0.03]], segments: 7 });
      g.pop();
    }
    k.box(g, { w: abacus * 0.92, h: capH * 0.14, d: free ? abacus * 0.92 : abD, y: y + capH * 0.86, z: abZ, open: free ? 'b' : 'kb' });
  } else {
    // Corinthian / Composite: bell, two rows of leaves, (Composite: an Ionic echinus and big volutes), abacus
    const bell = capH * 0.84;
    const rb = abacus * 0.36;
    k.lathe(g, { profile: [[rTop, y], [rTop * 1.05, y + bell * 0.5], [rb * 1.06, y + bell]], ...L, crease: 50 });
    const visible = (deg) => free || Math.cos(deg * DEG) > -stand / R + 0.1;
    const lw = (2 * Math.PI * rTop) / 7;
    for (let row = 0; row < 2; row++) {
      const y0 = y + row * bell * 0.3, lh = bell * (row ? 0.42 : 0.36), rr = rTop * (row ? 1.03 : 1.0);
      for (let i = 0; i < 7; i++) {
        const a = (i + row * 0.5) * (360 / 7) - 180 + 360 / 14;
        if (!visible(a)) continue;
        g.push().at(0, 0, stand).rotY(a).at(0, y0, rr);
        leaf(g, lw * 0.95, lh, d * (row ? 0.17 : 0.13));
        g.pop();
      }
    }
    const big = name === 'composite';
    if (big) k.lathe(g, { profile: [[rb * 0.95, y + bell * 0.7], [rb * 1.12, y + bell * 0.86]], ...L, lobes: 10, lobeDepth: 0.06 });
    const vr = capH * (big ? 0.17 : 0.11);
    for (let i = 0; i < 4; i++) {
      const a = 45 + i * 90;
      if (!visible(a)) continue;
      g.push().at(0, 0, stand).rotY(a).at(0, y + bell - vr * 1.1, abacus * 0.62 - vr * 0.8);
      k.box(g, { w: vr * 1.1, h: vr * 2, d: vr * 1.6, open: 't' });
      g.pop();
    }
    // abacus with chamfered corners
    const c = abacus / 2, q = c * 0.82;
    g.push().at(0, 0, free ? stand : 0);
    const pts = free
      ? [[-c, -q], [-q, -c], [q, -c], [c, -q], [c, q], [q, c], [-q, c], [-c, q]]
      : [[-c, 0], [c, 0], [c, abD - (c - q)], [q, abD], [-q, abD], [-c, abD - (c - q)]];
    k.prism(g, { pts, y0: y + bell, y1: y + capH, bottom: true });
    g.pop();
  }
  g.pop();
  return { top: h, capH, abacus, front };
}

/**
 * A window drawn into a hole the wall already has (cut it with `wallOpenings`), cheaper than the kit's:
 * `w`, `h`, `head` (`'flat' | 'segment' | 'round'`), `rise`; `sw`, `sp` width and projection of the band
 * surround (0 = none); `reveal`; `lit` probability; `bars` = `[cols, rows]`, or `[2, TRANSOM]`: two leaves under one
 * transom, one great pane each; `sill` (true). `x` middle, `y` sill
 * line, wall plane z = 0. Near 50–95 triangles, mid 4 (no hole needed), far nothing.
 */
export function win(k, g, o) {
  if (g.far) return;
  const w = o.w, h = o.h, x = o.x || 0, y = o.y || 0;
  const head = o.head || 'flat';
  const rise = head === 'round' ? w / 2 : head === 'segment' ? o.rise || w / 6 : 0;
  const sw = o.sw === undefined ? 0.16 : o.sw, sp = o.sp === undefined ? 0.07 : o.sp;
  const glass = { kind: k.KIND.glass, rgb: [27, 36, 48], pattern: 0, param: 0, aux: g.litAux(o.lit === undefined ? 0.35 : o.lit) };
  const FRAME = { kind: k.KIND.flat, rgb: [226, 221, 208], pattern: 0, param: 0 };
  g.push();
  const wallMat = g.cur.slice();
  if (g.mid) {
    if (sw > 0) {
      if (o.trimMat) g.mat(o.trimMat);
      g.quad([x - w / 2 - sw, y - 0.05, 0.03], [x + w / 2 + sw, y - 0.05, 0.03], [x + w / 2 + sw, y + h + sw, 0.03], [x - w / 2 - sw, y + h + sw, 0.03]);
    }
    g.mat(glass);
    g.pane({ x, y, w, h, z: 0.06, head, bars: o.bars || [2, 3], frame: FRAME.rgb, glass: o.glass, drawn: 1 });
    g.pop();
    return;
  }
  const n = head === 'flat' ? 1 : head === 'round' ? 6 : 4;
  const out = k.openingOutline({ x, y, w, h, head, rise }, n);
  const rv = o.reveal === undefined ? 0.22 : o.reveal;
  g.cur[7] = Math.round(g.cur[7] * 0.78);
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -rv], [a[0], a[1], -rv]);
  }
  g.mat(glass);
  g.pane({ x, y, w, h, z: -rv, head, bars: o.bars || [2, 3], frame: FRAME.rgb, glass: o.glass, drawn: 2, pts: out });
  g.mat(FRAME);
  g.cur[3] = 100;
  const bars = o.bars || [2, 3];
  const leaves = bars[1] === TRANSOM;
  const zf = -rv + 0.03, f = leaves ? 0.1 : 0.06;
  const ys = h - rise;
  const bar = (x0, y0, x1, y1) => g.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]);
  for (let i = 1; i < bars[0]; i++) {
    const bx = x - w / 2 + (w * i) / bars[0];
    bar(bx - f / 2, y, bx + f / 2, y + h - (head === 'round' ? rise * 0.2 : 0));
  }
  if (leaves) bar(x - w / 2, y + h * TRANSOM_AT - f / 2, x + w / 2, y + h * TRANSOM_AT + f / 2);
  else for (let j = 1; j < bars[1]; j++) {
    const by = y + (ys * j) / bars[1];
    bar(x - w / 2, by - f / 2, x + w / 2, by + f / 2);
  }
  if (head !== 'flat' && !leaves) bar(x - w / 2, y + ys - f / 2, x + w / 2, y + ys + f / 2);
  g.cur = wallMat.slice();
  if (o.trimMat) g.mat(o.trimMat);
  if (sw > 0) {
    // surround: up the left jamb, over the head, down the right jamb (clockwise seen from the front)
    const path = [[x - w / 2, y]];
    if (head === 'flat') path.push([x - w / 2, y + h], [x + w / 2, y + h]);
    else for (const p of k.archPoints(w, rise, n)) path.push([x + p[0], y + h - rise + p[1]]);
    path.push([x + w / 2, y]);
    k.sweepV(g, { path, profile: [[0, 0], [sp, 0], [sp, sw], [0, sw]], z: 0, caps: true });
  }
  if (o.sill !== false) k.box(g, { w: w + 2 * sw + 0.1, h: 0.09, d: 0.13, x, y: y - 0.09, z: 0.065, open: 'k' });
  if (o.keystone) k.box(g, { w: 0.2, h: sw + 0.22, d: sp + 0.06, x, y: y + h - 0.1, z: (sp + 0.06) / 2, open: 'k' });
  g.pop();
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
    k.lathe(p, { profile: [[h * 0.12, 0], [h * 0.16, h * 0.34], [h * 0.07, h]], segments: 4, start: 45, crease: 80 });
  });
}

/**
 * A balustrade along the x axis of the current frame from `x0` to `x1`, on `y`, `h` high (1.2), its face on
 * z = 0 (the wall line below), pedestals of width `pw` at `posts` (x positions, or `{ x, w }` for one of its own width). Near: plinth, real balusters
 * at `pitch`, handrail. Mid: plinth, a slotted panel and the rail. Far: a band.
 * `bal` = a baluster part from `balusterPart` (share it). The parapet stands `inset` behind the wall line.
 */
export function balustradeRun(k, g, o) {
  const { x0, x1, y } = o;
  const h = o.h || 1.2, pw = o.pw || 0.75, pitch = o.pitch || 0.36, t = o.thick || 0.42;
  const z = -(o.inset || 0) - t / 2;
  const posts = (o.posts || []).map((p) => (typeof p === 'number' ? { x: p, w: pw } : p)).filter((p) => p.x > x0 - p.w / 2 && p.x < x1 + p.w / 2).sort((a, b) => a.x - b.x);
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
  for (const { x: px, w } of posts) {
    k.box(g, { w, h: h + 0.08, d: pd, x: px, y, z: pz, open: 'b' });
    if (g.near) k.box(g, { w: w + 0.12, h: 0.1, d: pd + 0.12, x: px, y: y + h + 0.08, z: pz });
  }
  // the fields between pedestals
  const edges = [x0 - 1e9, ...posts.map((p) => p.x), x1 + 1e9], half = (i) => posts[i - 1].w / 2;
  const yb = y + ph, bh = h - ph - rh;
  for (let i = 0; i + 1 < edges.length; i++) {
    const a = Math.max(x0, edges[i] + (i > 0 ? half(i) : 0)), b = Math.min(x1, edges[i + 1] - (i + 1 < edges.length - 1 ? half(i + 1) : 0));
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

/* ------------------------------------------------------------------------------------- wall helpers */

/** Open paths along `ring` that leave out the gaps `[edge index, x0, x1]` (all on one edge, sorted). */
export function cutRing(ring, edgeIndex, gaps) {
  const n = ring.length;
  const a = ring[edgeIndex], b = ring[(edgeIndex + 1) % n];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const P = (x) => [a[0] + ((b[0] - a[0]) * x) / len, a[1] + ((b[1] - a[1]) * x) / len];
  const main = [P(gaps[gaps.length - 1][1])];
  for (let i = 1; i <= n; i++) main.push(ring[(edgeIndex + i) % n]);
  main.push(P(gaps[0][0]));
  const paths = [main];
  for (let i = 0; i + 1 < gaps.length; i++) paths.push([P(gaps[i][1]), P(gaps[i + 1][0])]);
  return paths;
}

/** The front polygon of a wall panel from y0 to y1 with arched notches rising from its foot. */
export function notchedPanel(k, g, x0, x1, y0, y1, arches, holes) {
  const pts = [[x0, y0]];
  for (const a of [...arches].sort((p, q) => p.x - q.x)) {
    const l = a.x - a.w / 2, r = a.x + a.w / 2, spring = a.top - a.w / 2;
    pts.push([l, y0], [l, spring]);
    for (const p of k.archPoints(a.w, a.w / 2, g.seg(10, 6))) pts.push([a.x + p[0], spring + p[1]]);
    pts.push([r, spring], [r, y0]);
  }
  pts.push([x1, y0], [x1, y1], [x0, y1]);
  const hs = (holes || []).map((h) => k.openingOutline(h, g.seg(10, 6, 3)).map((p) => [p[0], p[1], 0]));
  g.face(pts.map((p) => [p[0], p[1], 0]), { concave: true, holes: hs.length ? hs : undefined });
}

/** Reveals (jambs and soffit) of an arched opening from its foot `y0`, `depth` into the wall. */
export function archReveal(k, g, x, y0, w, top, depth) {
  const out = k.openingOutline({ x, y: y0, w, h: top - y0, head: 'round' }, g.seg(10, 6));
  for (let i = 1; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    if (i === out.length - 1) break;
    g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -depth], [a[0], a[1], -depth]);
  }
}

/** Point in a plan ring (even-odd). */
export function inside(p, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/**
 * Distance along the ray from `p` in direction `d` (unit) to the nearest crossing of any edge of `rings`, or
 * Infinity. Used to tell a street front from a courtyard wall or a party wall.
 */
export function rayHit(p, d, rings) {
  let best = Infinity;
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const ex = b[0] - a[0], ez = b[1] - a[1];
      const den = d[0] * ez - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = a[0] - p[0], wz = a[1] - p[1];
      const t = (wx * ez - wz * ex) / den, u = (wx * d[1] - wz * d[0]) / den;
      if (t > 1e-6 && u >= 0 && u <= 1 && t < best) best = t;
    }
  }
  return best;
}

/* ------------------------------------------------------------------------------------- roof sculpture */

/**
 * A cheap statue `h` high standing on the origin and facing +z, after landmarks.md §1.4: drapery cone, torso,
 * head, two arms (one raised by `raise` degrees), an attribute (`'spear'`, `'wreath'`, `'torch'`, `'shield'` or
 * none), `wings` for a Glory. About 110 triangles near, 40 mid.
 */
export function statue(k, g, h, o = {}) {
  const s = g.near ? 6 : 4;
  const lean = o.lean || 0;
  g.push().rotZ(lean);
  // drapery: a fluted cone to the waist (lobes = folds), the torso, the head
  k.lathe(g, { profile: [[h * 0.16, 0], [h * 0.15, h * 0.06], [h * 0.12, h * 0.38], [h * 0.095, h * 0.56], [0.0, h * 0.58]], segments: s, lobes: g.near ? 6 : 0, lobeDepth: 0.12 });
  k.ball(g, { rx: h * 0.12, ry: h * 0.15, rz: h * 0.085, y: h * 0.68, segments: s, rings: 3 });
  k.ball(g, { r: h * 0.062, y: h * 0.875, z: h * 0.01, segments: s, rings: 3 });
  // arms: the right raised, the left down or holding the attribute
  const sh = h * 0.79, ax = h * 0.13;
  const raise = (o.raise === undefined ? 120 : o.raise) * DEG;
  const hand = [-ax - Math.sin(raise) * h * 0.1, sh - Math.cos(raise) * h * 0.36, h * 0.06];
  k.capsule(g, [-ax, sh, 0], hand, h * 0.035, h * 0.03, { segments: g.near ? 5 : 3, caps: false });
  const handL = [ax + h * 0.06, sh - h * 0.3, h * 0.08];
  k.capsule(g, [ax, sh, 0], handL, h * 0.035, h * 0.03, { segments: g.near ? 5 : 3, caps: false });
  const t = o.hold;
  if (t === 'spear') k.box(g, { w: h * 0.025, h: h * 1.1, d: h * 0.025, x: handL[0], y: 0.02, z: handL[2] });
  else if (t === 'torch') k.lathe(g, { profile: [[h * 0.02, 0], [h * 0.05, h * 0.16], [0, h * 0.22]], x: hand[0], y: hand[1] - h * 0.05, z: hand[2], segments: 4 });
  else if (t === 'wreath') {
    g.push().at(hand[0], hand[1] + h * 0.05, hand[2]).rotX(90);
    k.torus(g, { R: h * 0.06, r: h * 0.014, segments: 6, tube: 3 });
    g.pop();
  } else if (t === 'shield') {
    g.push().at(handL[0] + h * 0.03, handL[1] + h * 0.05, handL[2] + h * 0.02).rotZ(-90);
    k.cyl(g, { r: h * 0.13, h: h * 0.03, segments: 7, caps: true });
    g.pop();
  }
  if (o.helmet) k.lathe(g, { profile: [[h * 0.066, h * 0.87], [h * 0.03, h * 0.97], [0, h * 0.99]], segments: s });
  if (o.wings) {
    // a wing is a thin triangle seen from both sides
    for (const sx of [-1, 1]) {
      const r = [sx * h * 0.06, h * 0.8, -h * 0.07], t = [sx * h * 0.5, h * 1.05, -h * 0.25], f = [sx * h * 0.32, h * 0.55, -h * 0.15];
      g.face([r, t, f]);
      g.face([r, f, t]);
    }
  }
  g.pop();
}

/**
 * The statues of a roofline: four poses as parts (on a low square plinth); `h` = figure height.
 */
export function roofStatues(k, g, h, mat) {
  const poses = [
    { raise: 150, hold: 'wreath' },
    { raise: 30, hold: 'spear', helmet: true },
    { raise: 100, hold: 'torch' },
    { raise: 60, hold: 'shield', helmet: true },
  ];
  return poses.map((p) =>
    g.part((q) => {
      q.mat(mat);
      k.box(q, { w: h * 0.3, h: h * 0.06, d: h * 0.3, open: 'b' });
      q.push().at(0, h * 0.06, 0);
      statue(k, q, h, p);
      q.pop();
    }),
  );
}

/** A cheap urn `h` high (foot, belly, neck, lid with a knob), as a part. */
export function vasePart(k, g, h, mat) {
  return g.part((q) => {
    q.mat(mat);
    k.box(q, { w: h * 0.34, h: h * 0.1, d: h * 0.34, open: 'b' });
    k.lathe(q, {
      profile: [[h * 0.12, h * 0.1], [h * 0.08, h * 0.2], [h * 0.22, h * 0.42], [h * 0.2, h * 0.62], [h * 0.12, h * 0.72], [h * 0.16, h * 0.8], [h * 0.06, h * 0.92], [0, h]],
      segments: q.near ? 7 : 4,
      crease: 60,
    });
  });
}

/**
 * A flat pilaster on the wall plane z = 0 (facing +z), `w` wide, `h` high, standing on y = 0: a moulded base, the
 * shaft, a flared capital (`leafy` for Corinthian / Composite) under an abacus. About 40 triangles.
 */
export function pilaster(k, g, o) {
  const w = o.w, h = o.h, pj = o.proj || w * 0.16, x = o.x || 0;
  const bh = w * 0.45, ch = o.leafy ? w * 1.0 : w * 0.45;
  const three = (hw, p) => [[x - hw, 0], [x - hw, p], [x + hw, p], [x + hw, 0]];
  g.push();
  if (g.far) {
    k.box(g, { w, h, d: pj, x, z: pj / 2, open: 'kb' });
    g.pop();
    return;
  }
  k.sweep(g, { path: three(w / 2, pj), profile: [[w * 0.14, 0], [w * 0.14, bh * 0.4], [0, bh]], caps: false });
  g.quad([x - w / 2, bh, 0], [x - w / 2, bh, pj], [x - w / 2, h - ch, pj], [x - w / 2, h - ch, 0]);
  g.quad([x + w / 2, bh, pj], [x + w / 2, bh, 0], [x + w / 2, h - ch, 0], [x + w / 2, h - ch, pj]);
  g.quad([x - w / 2, bh, pj], [x + w / 2, bh, pj], [x + w / 2, h - ch, pj], [x - w / 2, h - ch, pj]);
  if (o.capMat) g.mat(o.capMat);
  k.sweep(g, { y: h - ch, path: three(w / 2, pj), profile: [[0, 0], [w * 0.05, ch * 0.45], [w * 0.2, ch * 0.8], [w * 0.2, ch], [0, ch]], caps: false });
  g.pop();
}

export { DEG, ent };
