/**
 * Ramparts of the Peter and Paul Fortress and its ravelins (docs/style/landmarks.md §4.1): a wall band built
 * from an OSM outline (outer ring + inner rings) with a battered outer face, a parapet, a string course, turf
 * or a walk on top, gate passages cut through it, and round sentry turrets corbelled out at the salients.
 * Pure kit calls: they run in the worker.
 *
 * Rings are `[[x, z], ...]` in the model's local metres. `orient(ring, true)` orders a ring so that the normal
 * `(-dz, dx)` of every edge points out of it (the kit order: left to right seen from outside); `orient(ring,
 * false)` makes the normals point into it (the inner face of a band faces into its hole).
 */
import { openingOutline, archPoints } from '../../kit/solids.js';

const DEG = Math.PI / 180;

/** Point in polygon (even-odd). */
export function inside(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Drop repeated and nearly collinear points (jogs of the mapping) that stray less than `tol` metres. */
export function simplify(r, tol = 0.35) {
  const pts = r.slice();
  let changed = true;
  while (changed && pts.length > 4) {
    changed = false;
    for (let i = 0; i < pts.length && pts.length > 4; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      const dist = Math.abs((b[0] - a[0]) * dz - (b[1] - a[1]) * dx) / l;
      if (dist < tol || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.4) {
        pts.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return pts;
}

/** Order a ring so that the edge normals `(-dz, dx)` point out of it (`out`) or into it. */
export function orient(r, out = true) {
  let a2 = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a2 += p[0] * q[1] - q[0] * p[1];
  }
  // (-dz, dx) points out of a ring whose signed area (x, z) is negative
  return a2 < 0 === out ? r.slice() : r.slice().reverse();
}

/** Edges of a ring: `{ i, a, b, len, deg, n: [nx, nz], d: [dx, dz], mid }`; `deg` is the `rotY` of a frame whose x runs along the edge and whose z is the normal. */
export function edgesOf(r) {
  const out = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) continue;
    const ux = dx / len, uz = dz / len;
    out.push({ i, a, b, len, deg: Math.atan2(-uz, ux) / DEG, n: [-uz, ux], d: [ux, uz], mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });
  }
  return out;
}

/** Offset a closed ring by `d` along its edge normals (positive = along `(-dz, dx)`), mitred and clamped. */
export function offsetRing(r, d) {
  const n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i - 1 + n) % n], q = r[i], s = r[(i + 1) % n];
    let ax = q[0] - p[0], az = q[1] - p[1];
    let bx = s[0] - q[0], bz = s[1] - q[1];
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
    ax /= la; az /= la; bx /= lb; bz /= lb;
    let mx = -az - bz, mz = ax + bx;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) { mx = -az; mz = ax; } else { mx /= ml; mz /= ml; }
    const cos = mx * -az + mz * ax;
    const k = d / Math.max(0.35, cos);
    out.push([q[0] + mx * k, q[1] + mz * k]);
  }
  return out;
}

/** Turn at vertex `i` of a ring in kit order, degrees: > 0 at a salient (convex) corner. */
export function turnAt(r, i) {
  const n = r.length;
  const p = r[(i - 1 + n) % n], q = r[i], s = r[(i + 1) % n];
  const a1 = Math.atan2(q[1] - p[1], q[0] - p[0]), a2 = Math.atan2(s[1] - q[1], s[0] - q[0]);
  let t = (a2 - a1) / DEG;
  while (t > 180) t -= 360;
  while (t < -180) t += 360;
  return -t;
}

/** Where a ray from `(x, z)` along `(dx, dz)` first meets an edge of `rings`: `{ t, ring, e }` or null. */
function rayHit(rings, x, z, dx, dz, maxT) {
  let best = null;
  for (let ri = 0; ri < rings.length; ri++) {
    for (const e of edgesOf(rings[ri])) {
      const ex = e.b[0] - e.a[0], ez = e.b[1] - e.a[1];
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = e.a[0] - x, wz = e.a[1] - z;
      const t = (wx * ez - wz * ex) / den;
      const s = (wx * dz - wz * dx) / den;
      if (t > 0.5 && t < maxT && s >= 0 && s <= 1 && (!best || t < best.t)) best = { t, ring: ri, e };
    }
  }
  return best;
}

/**
 * The plan of a rampart without drawing it (also what `rampartSolids` needs): the oriented rings, the top ring
 * of the battered face, the inner line of the parapet and the gates. Options as `rampart`.
 */
export function planRampart(o) {
  const outer = orient(o.outer, true);
  const holes = (o.holes || []).map((h) => orient(h, false));
  const foot = o.foot === undefined ? -3 : o.foot;
  const walk = o.walk, top = o.top;
  const thick = o.thick || 0.9;
  const batter = o.batter || 0;
  const tan = batter / (top - foot);
  const edges = edgesOf(outer);
  const topRing = batter ? offsetRing(outer, -batter) : outer;
  const pin = offsetRing(topRing, -thick);
  const gates = [];
  for (const gt of o.gates || []) {
    let best = null, bd = 1e9;
    for (const e of edges) {
      const u = (gt.x - e.a[0]) * e.d[0] + (gt.z - e.a[1]) * e.d[1];
      if (u < -2 || u > e.len + 2) continue;
      const dist = Math.abs((gt.x - e.a[0]) * e.n[0] + (gt.z - e.a[1]) * e.n[1]);
      if (dist < bd) { bd = dist; best = { e, u }; }
    }
    if (!best || bd > 12) continue;
    const e = best.e;
    const u = Math.min(e.len - gt.w / 2 - 0.2, Math.max(gt.w / 2 + 0.2, best.u));
    const x = e.a[0] + e.d[0] * u, z = e.a[1] + e.d[1] * u;
    // the inner end: where the axis meets a hole, or the far side of the band (ring index holes.length)
    const hit = rayHit([...holes, outer], x, z, -e.n[0], -e.n[1], gt.maxDepth || 45);
    gates.push({ ...gt, e, u, x, z, deg: e.deg, hit, depth: hit ? hit.t : 0 });
  }
  return { outer, holes, edges, topRing, pin, gates, tan, foot, walk, top, thick, batter };
}

/**
 * A rampart band.
 *
 * Options: `outer`, `holes` (rings, any order); `foot` (bottom of the outer face, under the water line), `walk`
 * (top of the band), `top` (top of the parapet), `thick` (parapet), `batter` (metres the outer face leans back
 * between `foot` and `top`); materials `faceMat(e)` (outer face of edge `e`, `e.n` = outward normal), `capMat(e)`
 * (parapet), `innerMat` (faces of the holes), `topMat` (turf); `stringY`, `stringMat(e)`: the string course;
 * `footY`, `footMat(e)`: a darker band of the outer face from the foot up to `footY` (null: none on that edge);
 * `gates`: `[{ x, z, w, h, floorMat, passMat }]` with `(x, z)` on or near the outer outline: a round-headed
 * passage `w` x `h` is cut straight through the band at the nearest outer edge.
 *
 * Returns `{ outer, holes, edges, topRing, pin, gates, tan }`; each gate gets `{ e, u, deg, x, z, depth }`: its
 * frame on the foot line of the outer face (`x` along the wall, `z` out) and the length of the passage.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function rampart(g, o) {
  const plan = planRampart(o);
  const { outer, holes, edges, topRing, pin, gates, tan, foot, walk, top, batter } = plan;
  const byI = new Map(edges.map((e) => [e.i, e]));
  const nArch = g.seg(12, 5, 3);
  const outerCut = new Map(), innerCut = new Map();
  for (const gt of gates) {
    if (!outerCut.has(gt.e.i)) outerCut.set(gt.e.i, []);
    outerCut.get(gt.e.i).push(gt);
    if (gt.hit) {
      const key = gt.hit.ring + ':' + gt.hit.e.i;
      if (!innerCut.has(key)) innerCut.set(key, []);
      innerCut.get(key).push(gt);
    }
  }
  // gate frame (x along the wall, y, z out) to model coordinates
  const P = (gt, x, y, z) => [gt.x + gt.e.d[0] * x + gt.e.n[0] * z, y, gt.z + gt.e.d[1] * x + gt.e.n[1] * z];
  // length of the passage at the lateral offset x (the inner face may be oblique)
  const depthAt = (gt, x) => {
    if (!gt.hit) return 0;
    const ie = gt.hit.e;
    const dx = ie.d[0] * gt.e.d[0] + ie.d[1] * gt.e.d[1], dz = ie.d[0] * gt.e.n[0] + ie.d[1] * gt.e.n[1];
    if (Math.abs(dx) < 0.3) return gt.depth;
    return gt.depth - (x * dz) / dx;
  };
  const outline = (gt) => openingOutline({ x: 0, y: 0, w: gt.w, h: gt.h, head: 'round' }, nArch);

  /* ------------------------------------------------------------------ outer faces (battered) */
  for (const e of edges) {
    const a1 = topRing[e.i], b1 = topRing[(e.i + 1) % outer.length];
    const quad = [[e.a[0], foot, e.a[1]], [e.b[0], foot, e.b[1]], [b1[0], top, b1[1]], [a1[0], top, a1[1]]];
    g.push().mat(o.faceMat(e));
    const cut = !g.far && outerCut.get(e.i);
    const back = !g.far && innerCut.get(holes.length + ':' + e.i);
    const hs = [];
    if (cut) for (const gt of cut) hs.push(outline(gt).map(([x, y]) => P(gt, x, y, -tan * (y - foot))));
    if (back) for (const gt of back) hs.push(outline(gt).map(([x, y]) => P(gt, x, y, -depthAt(gt, x))));
    if (hs.length) g.face(quad, { holes: hs });
    else if (o.footMat && o.footY > foot && o.footY < top && o.footMat(e)) {
      // a darker, water-stained band at the foot of the face, up to `footY` (the face is battered: interpolate)
      const t = (o.footY - foot) / (top - foot);
      const lerp = (p, q) => [p[0] + (q[0] - p[0]) * t, o.footY, p[2] + (q[2] - p[2]) * t];
      const ma = lerp(quad[0], quad[3]), mb = lerp(quad[1], quad[2]);
      g.mat(o.footMat(e));
      g.face([quad[0], quad[1], mb, ma]);
      g.mat(o.faceMat(e));
      g.face([ma, mb, quad[2], quad[3]]);
    } else g.face(quad);
    g.pop();
  }

  /* ------------------------------------------------------------------ parapet and coping */
  const pe = edgesOf(pin);
  for (const e of pe) {
    const oe = byI.get(e.i) || edges[0];
    g.push().mat(o.capMat ? o.capMat(oe) : o.faceMat(oe));
    const a0 = topRing[e.i], b0 = topRing[(e.i + 1) % outer.length];
    g.face([[a0[0], top, a0[1]], [b0[0], top, b0[1]], [e.b[0], top, e.b[1]], [e.a[0], top, e.a[1]]]);
    if (!g.far) g.face([[e.b[0], walk, e.b[1]], [e.a[0], walk, e.a[1]], [e.a[0], top, e.a[1]], [e.b[0], top, e.b[1]]]);
    g.pop();
  }

  /* ------------------------------------------------------------------ string course, in runs of one material */
  if (o.stringY && g.near) {
    const sy = o.stringY;
    const ring = batter ? offsetRing(outer, -tan * (sy - foot)) : outer;
    const prof = g.near
      ? [[0, 0], [0.1, 0.02], [0.2, 0.1], [0.24, 0.2], [0.2, 0.3], [0.1, 0.38], [0, 0.4]]
      : [[0, 0], [0.22, 0.12], [0.22, 0.28], [0, 0.4]];
    let run = [], cur = null;
    const flush = () => {
      if (run.length >= 2) {
        g.push().mat(cur);
        g.sweep({ path: run, profile: prof, y: sy, closed: false, caps: true });
        g.pop();
      }
      run = [];
    };
    const start = edges.findIndex((e, j) => o.stringMat(e) !== o.stringMat(edges[(j - 1 + edges.length) % edges.length]));
    const s0 = start < 0 ? 0 : start;
    for (let j = 0; j < edges.length; j++) {
      const e = edges[(s0 + j) % edges.length];
      const m = o.stringMat(e);
      if (m !== cur) {
        flush();
        cur = m;
        run = [ring[e.i]];
      }
      run.push(ring[(e.i + 1) % outer.length]);
    }
    if (start < 0 && run.length > 2) run.pop();
    flush();
  }

  /* ------------------------------------------------------------------ turf or walk on top */
  g.push().mat(o.topMat);
  g.prism({ pts: pin, holes, y0: walk - 0.2, y1: walk, sides: false, bottom: false });
  g.pop();

  /* ------------------------------------------------------------------ inner faces */
  holes.forEach((h, ri) => {
    for (const e of edgesOf(h)) {
      const quad = [[e.a[0], -0.5, e.a[1]], [e.b[0], -0.5, e.b[1]], [e.b[0], walk, e.b[1]], [e.a[0], walk, e.a[1]]];
      g.push().mat(o.innerMat);
      const cut = !g.far && innerCut.get(ri + ':' + e.i);
      if (cut) g.face(quad, { holes: cut.map((gt) => outline(gt).map(([x, y]) => P(gt, x, y, -depthAt(gt, x)))) });
      else g.face(quad);
      g.pop();
    }
  });

  /* ------------------------------------------------------------------ the passages */
  if (!g.far) {
    for (const gt of gates) {
      if (!gt.hit) continue;
      const w = gt.w, spring = gt.h - w / 2;
      const zo = (y) => -tan * (y - foot);
      g.push().mat(gt.passMat || o.innerMat);
      const L = -depthAt(gt, w / 2), R = -depthAt(gt, -w / 2);
      // side walls, facing into the passage
      g.face([P(gt, w / 2, 0, zo(0)), P(gt, w / 2, 0, L), P(gt, w / 2, spring, L), P(gt, w / 2, spring, zo(spring))]);
      g.face([P(gt, -w / 2, 0, R), P(gt, -w / 2, 0, zo(0)), P(gt, -w / 2, spring, zo(spring)), P(gt, -w / 2, spring, R)]);
      // barrel vault as strips
      const arc = archPoints(w, w / 2, nArch);
      for (let i = 0; i < nArch; i++) {
        const a = arc[i], b = arc[i + 1];
        const ya = spring + a[1], yb = spring + b[1];
        g.face([P(gt, a[0], ya, zo(ya)), P(gt, a[0], ya, -depthAt(gt, a[0])), P(gt, b[0], yb, -depthAt(gt, b[0])), P(gt, b[0], yb, zo(yb))]);
      }
      if (gt.floorMat) {
        g.mat(gt.floorMat);
        g.face([P(gt, -w / 2, 0.03, zo(0)), P(gt, w / 2, 0.03, zo(0)), P(gt, w / 2, 0.03, L), P(gt, -w / 2, 0.03, R)]);
      }
      g.pop();
    }
  }
  return plan;
}

/**
 * Collision of a rampart from its plan: the outer face (open at the gates), the faces of the holes, the parapet
 * seen from the walk, the walk itself and the sides of the passages. `c` is the recorder of `collision(c, env)`.
 */
export function rampartSolids(c, plan) {
  const { outer, holes, edges, pin, gates, foot, walk, top } = plan;
  const gap = (ringIdx, e) => {
    const list = [];
    for (const gt of gates) {
      if (ringIdx < 0 && gt.e.i === e.i) list.push([gt.u - gt.w / 2, gt.u + gt.w / 2, gt.h]);
      if (gt.hit && gt.hit.ring === (ringIdx < 0 ? holes.length : ringIdx) && gt.hit.e.i === e.i) {
        const hx = gt.x - gt.e.n[0] * gt.depth, hz = gt.z - gt.e.n[1] * gt.depth;
        const u = (hx - e.a[0]) * e.d[0] + (hz - e.a[1]) * e.d[1];
        const cos = Math.abs(e.d[0] * gt.e.d[0] + e.d[1] * gt.e.d[1]) || 1;
        const hw = gt.w / 2 / Math.max(0.3, cos);
        list.push([u - hw, u + hw, gt.h]);
      }
    }
    return list.sort((a, b) => a[0] - b[0]);
  };
  const wallRun = (e, y0, y1, gaps) => {
    let u0 = 0;
    const pt = (u) => [e.a[0] + e.d[0] * u, e.a[1] + e.d[1] * u];
    for (const [a, b, h] of gaps) {
      if (a > u0) c.wall(pt(u0), pt(a), y0, y1);
      // over the opening the wall goes on above the arch
      c.wall(pt(Math.max(u0, a)), pt(Math.min(e.len, b)), h, y1);
      u0 = Math.max(u0, b);
    }
    if (u0 < e.len) c.wall(pt(u0), pt(e.len), y0, y1);
  };
  for (const e of edges) wallRun(e, foot, top, gap(-1, e));
  holes.forEach((h, ri) => {
    for (const e of edgesOf(h)) wallRun(e, -0.5, walk, gap(ri, e));
  });
  // the parapet, from the walk side
  const pr = pin.slice().reverse();
  for (let i = 0; i < pr.length; i++) c.wall(pr[i], pr[(i + 1) % pr.length], walk, top);
  c.floor(pin, walk, holes);
  // the passage sides
  for (const gt of gates) {
    if (!gt.hit) continue;
    for (const s of [-1, 1]) {
      const a = [gt.x + gt.e.d[0] * s * gt.w / 2, gt.z + gt.e.d[1] * s * gt.w / 2];
      const b = [a[0] - gt.e.n[0] * gt.depth, a[1] - gt.e.n[1] * gt.depth];
      // both sides block from inside the passage
      if (s < 0) c.wall(a, b, -0.5, walk);
      else c.wall(b, a, -0.5, walk);
    }
  }
}

/**
 * A round sentry turret (bartizan) corbelled out at a salient: centre `(x, z)`, radius `r`; the corbel runs
 * from `y0` up to `y1` (the parapet top), the wall rises `wall` metres above it with four slits, then a small
 * dome and a ball. Current material for the stone; `domeMat`, `dark` (the slits).
 * @param {import('../../kit/geo.js').Geo} g
 */
export function turret(g, { x, z, r = 1.1, y0, y1, wall = 2.2, deg = 0, domeMat, dark }) {
  const seg = g.seg(16, 8, 6);
  g.push().at(x, 0, z).rotY(deg);
  if (g.near) {
    g.lathe({ profile: [[0.2, y0], [0.55, y0 + 0.45], [0.85, y0 + 0.9], [r - 0.05, y0 + 1.25], [r + 0.1, y0 + 1.4], [r + 0.1, y0 + 1.6], [r, y0 + 1.65]], segments: seg });
    g.cyl({ r, h: y1 + wall - (y0 + 1.65), y: y0 + 1.65, segments: seg, caps: false });
    g.lathe({ profile: [[r, y1 + wall], [r + 0.14, y1 + wall + 0.08], [r + 0.14, y1 + wall + 0.2], [r - 0.02, y1 + wall + 0.26]], segments: seg });
    if (dark) {
      g.push().mat(dark).flood(0);
      for (let i = 0; i < 4; i++) {
        g.push().rotY(i * 90);
        g.box({ w: 0.14, h: 0.7, d: 0.04, y: y1 + 0.7, z: r });
        g.pop();
      }
      g.pop();
    }
  } else {
    g.cyl({ r, h: y1 + wall - y0 - 1, y: y0 + 1, segments: seg, caps: false });
  }
  const yd = y1 + wall + (g.near ? 0.26 : 0);
  if (domeMat) g.mat(domeMat);
  g.dome({ r: r - 0.02, h: r * 0.85, y: yd, segments: g.near ? seg : 6, rings: g.seg(5, 2, 2) });
  if (g.near) g.ball({ r: 0.12, y: yd + r * 0.85 + 0.1, segments: 8, rings: 5 });
  g.pop();
}

/**
 * A fortress gun on a field carriage, muzzle towards +z (the noon guns of the Naryshkin Bastion): barrel `l`
 * metres. `mat` the barrel (dark bronze or iron), `woodMat` the carriage.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function fieldGun(g, { l = 2.4, mat, woodMat } = {}) {
  const seg = g.seg(12, 6, 4);
  g.push();
  g.mat(woodMat || mat);
  g.box({ w: 0.45, h: 0.3, d: 2.2, y: 0.12, z: -1.0 });
  g.box({ w: 0.1, h: 0.55, d: 1.2, x: -0.3, y: 0.45, z: 0 });
  g.box({ w: 0.1, h: 0.55, d: 1.2, x: 0.3, y: 0.45, z: 0 });
  for (const x of [-0.48, 0.48]) {
    g.push().at(x, 0.6, 0.05).rotZ(90);
    g.cyl({ r: 0.6, h: 0.09, y: -0.045, segments: g.seg(14, 8, 5) });
    g.pop();
  }
  g.mat(mat);
  g.push().at(0, 0.95, -0.35).rotX(86);
  g.lathe({ profile: [[0, -0.42], [0.16, -0.4], [0.24, -0.3], [0.24, 0.5], [0.2, 0.55], [0.18, l - 0.25], [0.2, l - 0.2], [0.2, l - 0.08], [0.14, l - 0.05], [0.11, l]], segments: seg, crease: 40 });
  g.pop();
  g.pop();
}
