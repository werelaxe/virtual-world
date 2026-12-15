/**
 * Solids of the landmark kit: boxes, wedges, prisms, lathes, lofts, sweeps, stairs, arches, vaults, niches.
 * Every function takes the `Geo` first and an options object; all of them are also methods of `Geo`
 * (`g.box({...})`). Units are metres and degrees. Unless said otherwise `x, y, z` place the solid: `x, z` its
 * centre in plan, `y` its bottom.
 */
import { ringArea2 } from './geo.js';
import { PATTERN } from '../mats.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/**
 * Box. `w` along x, `h` up, `d` along z; centred on `x, z`, standing on `y`.
 * `open`: letters of faces to leave out: `f` front (+z), `k` back (−z), `l` left, `r` right, `t` top, `b` bottom.
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, h: number, d: number, x?: number, y?: number, z?: number, open?: string}} o
 */
export function box(g, o) {
  const x0 = (o.x || 0) - o.w / 2, x1 = x0 + o.w;
  const y0 = o.y || 0, y1 = y0 + o.h;
  const z0 = (o.z || 0) - o.d / 2, z1 = z0 + o.d;
  const open = o.open || '';
  if (!open.includes('f')) g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  if (!open.includes('k')) g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
  if (!open.includes('r')) g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
  if (!open.includes('l')) g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
  if (!open.includes('t')) g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  if (!open.includes('b')) g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  return g;
}

/**
 * Wedge: a roof-shaped prism on a `w` x `d` base, ridge parallel to x at height `h`.
 * `apex` 0..1 places the ridge between the front (0) and the back (1) eaves: 0.5 a gable roof, 1 a ramp rising
 * towards the back. `hip` shortens the ridge at both ends (a hipped roof; `hip = w / 2` gives a pyramid).
 * `open`: `b` bottom, `l` / `r` ends.
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, h: number, d: number, x?: number, y?: number, z?: number, apex?: number, hip?: number, open?: string}} o
 */
export function wedge(g, o) {
  const x0 = (o.x || 0) - o.w / 2, x1 = x0 + o.w;
  const y0 = o.y || 0, y1 = y0 + o.h;
  const z0 = (o.z || 0) - o.d / 2, z1 = z0 + o.d;
  const apex = o.apex === undefined ? 0.5 : o.apex;
  const zr = z1 - apex * o.d;
  const hip = Math.min(o.hip || 0, o.w / 2);
  const rx0 = x0 + hip, rx1 = x1 - hip;
  const open = o.open || '';
  const pt = hip >= o.w / 2 - 1e-9;
  if (pt) {
    g.face([[x0, y0, z1], [x1, y0, z1], [rx0, y1, zr]]);
    g.face([[x1, y0, z0], [x0, y0, z0], [rx0, y1, zr]]);
  } else {
    g.quad([x0, y0, z1], [x1, y0, z1], [rx1, y1, zr], [rx0, y1, zr]);
    g.quad([x1, y0, z0], [x0, y0, z0], [rx0, y1, zr], [rx1, y1, zr]);
  }
  if (!open.includes('r')) g.face([[x1, y0, z1], [x1, y0, z0], [rx1, y1, zr]]);
  if (!open.includes('l')) g.face([[x0, y0, z0], [x0, y0, z1], [rx0, y1, zr]]);
  if (!open.includes('b')) g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  return g;
}

function orient(pts, positive) {
  const a = ringArea2(pts);
  return a > 0 === positive ? pts : pts.slice().reverse();
}

/**
 * Prism: a plan polygon `pts` (`[[x, z], ...]`, any winding, not closed) with optional `holes`, extruded from
 * `y0` to `y1`. `smooth: true` shades the sides as one curved surface (round towers drawn as polygons).
 * @param {import('./geo.js').Geo} g
 * @param {{pts: number[][], holes?: number[][][], y0?: number, y1?: number, h?: number, top?: boolean, bottom?: boolean, sides?: boolean, smooth?: boolean}} o
 */
export function prism(g, o) {
  const y0 = o.y0 || 0;
  const y1 = o.y1 !== undefined ? o.y1 : y0 + (o.h || 1);
  const outer = orient(o.pts, true);
  const holes = (o.holes || []).map((h) => orient(h, false));
  if (o.sides !== false) {
    for (const ring of [outer, ...holes]) {
      const n = ring.length;
      if (o.smooth) {
        // averaged normals at the vertices
        const nx = new Float64Array(n), nz = new Float64Array(n);
        for (let i = 0; i < n; i++) {
          const a = ring[i], b = ring[(i + 1) % n];
          const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
          for (const k of [i, (i + 1) % n]) {
            nx[k] += dz / l;
            nz[k] -= dx / l;
          }
        }
        let u = 0;
        for (let i = 0; i < n; i++) {
          const a = ring[i], b = ring[(i + 1) % n], j = (i + 1) % n;
          const la = Math.hypot(nx[i], nz[i]) || 1, lb = Math.hypot(nx[j], nz[j]) || 1;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const v0 = g.vert(b[0], y0, b[1], nx[j] / lb, 0, nz[j] / lb, u + len, y0);
          g.vert(a[0], y0, a[1], nx[i] / la, 0, nz[i] / la, u, y0);
          g.vert(a[0], y1, a[1], nx[i] / la, 0, nz[i] / la, u, y1);
          g.vert(b[0], y1, b[1], nx[j] / lb, 0, nz[j] / lb, u + len, y1);
          g.quadi(v0, v0 + 1, v0 + 2, v0 + 3);
          u += len;
        }
      } else {
        for (let i = 0; i < n; i++) {
          const a = ring[i], b = ring[(i + 1) % n];
          g.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]);
        }
      }
    }
  }
  if (o.top !== false) {
    g.face(outer.slice().reverse().map((p) => [p[0], y1, p[1]]), { concave: true, holes: holes.map((h) => h.map((p) => [p[0], y1, p[1]])) });
  }
  if (o.bottom !== false) {
    g.face(outer.map((p) => [p[0], y0, p[1]]), { concave: true, holes: holes.map((h) => h.map((p) => [p[0], y0, p[1]])) });
  }
  return g;
}

/**
 * Extrusion of a front-view polygon: `pts` are `[[x, y], ...]` in the plane of the facade (any winding), the
 * solid runs from `z0` (back) to `z1` (front). For pediments, brackets, silhouettes, scrolls.
 * `front` / `back` / `sides`: false leaves those faces out.
 * @param {import('./geo.js').Geo} g
 * @param {{pts: number[][], holes?: number[][][], z0?: number, z1?: number, depth?: number, front?: boolean, back?: boolean, sides?: boolean, smooth?: boolean}} o
 */
export function extrude(g, o) {
  const z0 = o.z0 || 0;
  const z1 = o.z1 !== undefined ? o.z1 : z0 + (o.depth || 0.1);
  g.push().rotX(90);
  prism(g, {
    pts: o.pts.map((p) => [p[0], -p[1]]),
    holes: o.holes ? o.holes.map((h) => h.map((p) => [p[0], -p[1]])) : undefined,
    y0: z0,
    y1: z1,
    top: o.front !== false,
    bottom: o.back !== false,
    sides: o.sides !== false,
    smooth: o.smooth,
  });
  return g.pop();
}

/* ------------------------------------------------------------------------------------------- lathes */

/** Unit normals of the segments of a profile `[[r, y], ...]` listed bottom to top along the outside. */
function profileNormals(prof, crease) {
  const n = prof.length;
  const sn = [];
  for (let i = 0; i + 1 < n; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1];
    const l = Math.hypot(dr, dy) || 1;
    sn.push([dy / l, -dr / l]);
  }
  // per segment: normal at its lower and upper end
  const cosC = Math.cos(crease * DEG);
  const lo = [], hi = [];
  for (let i = 0; i + 1 < n; i++) {
    const a = sn[i];
    let l = a, h = a;
    if (i > 0) {
      const p = sn[i - 1];
      if (p[0] * a[0] + p[1] * a[1] >= cosC) {
        const x = p[0] + a[0], y = p[1] + a[1], m = Math.hypot(x, y) || 1;
        l = [x / m, y / m];
      }
    }
    if (i + 2 < n) {
      const q = sn[i + 1];
      if (q[0] * a[0] + q[1] * a[1] >= cosC) {
        const x = q[0] + a[0], y = q[1] + a[1], m = Math.hypot(x, y) || 1;
        h = [x / m, y / m];
      }
    }
    lo.push(l);
    hi.push(h);
  }
  return { lo, hi };
}

/**
 * Lathe: revolve a profile about the vertical axis through `x, z`.
 * `profile` is `[[radius, height], ...]` listed **bottom to top along the outer surface**. Angles are measured
 * from +z (the front) towards +x.
 *
 * - `segments`: steps round the axis (default by level of detail); `sides`: a faceted solid with that many flat
 *   sides instead (an octagonal spire: `sides: 8`), one side facing the front;
 * - `sweep` / `start`: part of a turn, degrees (default 360 from 0);
 * - `crease`: profile angle in degrees above which an edge stays sharp (default 30);
 * - `lobes`, `lobeDepth`: ripple the radius round the axis (gadrooned domes, drapery folds); `twist`: degrees by
 *   which the surface turns between the bottom and the top of the profile (twisted onion domes);
 * - `paint(a, t, i, k)`: return a material per facet (`a` 0..1 round, `t` 0..1 up, `i` step round, `k` profile
 *   segment) for striped and chequered domes, or nothing to keep the current one;
 * - `capTop` / `capBottom`: close the ends with flat discs.
 * `uv.x` is metres round the widest ring (0..1 round when the current material has flutes or ribs), `uv.y` metres up.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function lathe(g, o) {
  const prof = o.profile;
  if (!prof || prof.length < 2) return g;
  const sides = o.sides | 0;
  const segs = sides > 0 ? sides : o.segments || g.seg(24, 12, 6);
  const sweep = (o.sweep === undefined ? 360 : o.sweep) * DEG;
  const full = Math.abs(sweep - TAU) < 1e-6;
  const start = (o.start || 0) * DEG - (sides > 0 && full ? Math.PI / sides : 0);
  const flat = sides > 0 || !!o.flat;
  const { lo, hi } = profileNormals(prof, o.crease === undefined ? 30 : o.crease);
  const lobes = o.lobes | 0;
  const depth = lobes ? o.lobeDepth || 0.05 : 0;
  const twist = (o.twist || 0) * DEG;
  const paint = o.paint;
  const cx = o.x || 0, cy = o.y || 0, cz = o.z || 0;
  let rMax = 0, yMin = Infinity, yMax = -Infinity;
  for (const p of prof) {
    if (p[0] > rMax) rMax = p[0];
    if (p[1] < yMin) yMin = p[1];
    if (p[1] > yMax) yMax = p[1];
  }
  const span = yMax - yMin || 1;
  const pat = g.cur[1];
  const around = pat === PATTERN.flutes || pat === PATTERN.ribs;
  const uOf = (a01) => (around ? a01 * (sweep / TAU) : a01 * sweep * rMax);
  const m = g.m;
  const rootY = (x, y, z) => m[4] * x + m[5] * y + m[6] * z + m[7];
  const perQuad = flat || !!paint;
  const cols = segs + 1;

  for (let k = 0; k + 1 < prof.length; k++) {
    const r0 = prof[k][0], y0 = prof[k][1], r1 = prof[k + 1][0], y1 = prof[k + 1][1];
    if (r0 <= 1e-9 && r1 <= 1e-9) continue;
    const n0 = lo[k], n1 = hi[k];
    const t0 = (y0 - yMin) / span, t1 = (y1 - yMin) / span;
    const emit = (i, top, aMid) => {
      const a01 = i / segs;
      const r = top ? r1 : r0, y = top ? y1 : y0, t = top ? t1 : t0, nn = top ? n1 : n0;
      const a = start + a01 * sweep + twist * t;
      let rr = r, nt = 0;
      if (lobes) {
        rr = r * (1 + depth * Math.cos(lobes * (a - twist * t)));
        nt = depth * lobes * Math.sin(lobes * (a - twist * t));
      }
      const s = Math.sin(a), c = Math.cos(a);
      const an = aMid === undefined ? a : aMid + twist * t;
      const sn = Math.sin(an), cn = Math.cos(an);
      // radial (sn, cn), tangent (cn, -sn)
      let nx = nn[0] * sn + nt * nn[0] * cn, ny = nn[1], nz = nn[0] * cn - nt * nn[0] * sn;
      if (lobes) {
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
      }
      const px = cx + rr * s, py = cy + y, pz = cz + rr * c;
      return g.vert(px, py, pz, nx, ny, nz, uOf(a01), rootY(px, py, pz));
    };
    if (perQuad) {
      for (let i = 0; i < segs; i++) {
        let restore = null;
        if (paint) {
          const pm = paint((i + 0.5) / segs, (t0 + t1) / 2, i, k);
          if (pm) {
            restore = g.cur.slice();
            g.mat(pm);
          }
        }
        const aMid = flat ? start + ((i + 0.5) / segs) * sweep : undefined;
        const a = emit(i, false, aMid), b = emit(i + 1, false, aMid), c = emit(i + 1, true, aMid), d = emit(i, true, aMid);
        if (r0 > 1e-9) g.tri(a, b, c);
        if (r1 > 1e-9) g.tri(a, c, d);
        if (restore) g.cur = restore;
      }
    } else {
      const v0 = g.nv;
      for (let i = 0; i < cols; i++) emit(i, false);
      for (let i = 0; i < cols; i++) emit(i, true);
      for (let i = 0; i < segs; i++) {
        const a = v0 + i, b = v0 + i + 1, c = v0 + cols + i + 1, d = v0 + cols + i;
        if (r0 > 1e-9) g.tri(a, b, c);
        if (r1 > 1e-9) g.tri(a, c, d);
      }
    }
  }
  const cap = (k, up) => {
    const r = prof[k][0], y = cy + prof[k][1];
    if (r <= 1e-9) return;
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = start + (i / segs) * sweep;
      pts.push([cx + r * Math.sin(a), y, cz + r * Math.cos(a)]);
    }
    g.face(up ? pts : pts.reverse());
  };
  if (o.capTop) cap(prof.length - 1, true);
  if (o.capBottom) cap(0, false);
  return g;
}

/**
 * Cylinder or cone frustum: radius `r` at the bottom, `r2` at the top (default `r`; 0 = a cone), height `h`.
 * `sides` makes it a prism with flat sides. Caps are on unless `caps: false`.
 * @param {import('./geo.js').Geo} g
 * @param {{r: number, r2?: number, h: number, x?: number, y?: number, z?: number, segments?: number, sides?: number, caps?: boolean}} o
 */
export function cyl(g, o) {
  const r2 = o.r2 === undefined ? o.r : o.r2;
  return lathe(g, {
    profile: [[o.r, 0], [r2, o.h]],
    x: o.x, y: o.y, z: o.z,
    segments: o.segments || g.seg(16, 8, 5),
    sides: o.sides,
    capTop: o.caps !== false && r2 > 0,
    capBottom: o.caps !== false && !!o.capBottom,
  });
}

/**
 * Ball or ellipsoid centred on `x, y, z` (note: `y` is the **centre** here). `r`, or `rx, ry, rz`.
 * @param {import('./geo.js').Geo} g
 * @param {{r?: number, rx?: number, ry?: number, rz?: number, x?: number, y?: number, z?: number, segments?: number, rings?: number}} o
 */
export function ball(g, o) {
  const rx = o.rx || o.r || 1, ry = o.ry || o.r || rx, rz = o.rz || o.r || rx;
  const rings = o.rings || g.seg(8, 5, 3);
  const prof = [];
  for (let i = 0; i <= rings; i++) {
    const t = -Math.PI / 2 + (i / rings) * Math.PI;
    prof.push([Math.max(0, Math.cos(t)), Math.sin(t)]);
  }
  prof[0][0] = 0;
  prof[rings][0] = 0;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  if (rx !== 1 || ry !== 1 || rz !== 1) g.scale(rx, ry, rz);
  lathe(g, { profile: prof, segments: o.segments || g.seg(12, 8, 5), crease: 80 });
  return g.pop();
}

/**
 * Capsule between two points `a` and `b` (`[x, y, z]`), radius `ra` at `a` and `rb` at `b`: limbs, necks, poles.
 * `caps: false` leaves the round ends off (a plain tapered tube).
 * @param {import('./geo.js').Geo} g
 */
export function capsule(g, a, b, ra, rb = ra, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return g;
  const prof = [];
  const cr = o.caps === false ? 0 : g.seg(3, 2, 1, 1);
  for (let i = 0; i < cr; i++) {
    const t = -Math.PI / 2 + (i / cr) * (Math.PI / 2);
    prof.push([Math.max(0, ra * Math.cos(t)), ra * Math.sin(t)]);
  }
  if (cr) prof[0][0] = 0;
  prof.push([ra, 0], [rb, len]);
  for (let i = 1; i <= cr; i++) {
    const t = (i / cr) * (Math.PI / 2);
    prof.push([i === cr ? 0 : rb * Math.cos(t), len + rb * Math.sin(t)]);
  }
  g.push().at(a[0], a[1], a[2]).aim(dx, dy, dz);
  lathe(g, { profile: prof, segments: o.segments || g.seg(8, 5, 4), crease: 60, capTop: !cr && o.flatCaps, capBottom: !cr && o.flatCaps });
  return g.pop();
}

/**
 * Torus lying flat: ring radius `R`, tube radius `r`, centred on `x, y, z` (`y` = centre of the tube).
 * `half: true` keeps only the outer half (a base moulding that sits against a shaft).
 * @param {import('./geo.js').Geo} g
 */
export function torus(g, o) {
  const n = o.tube || g.seg(8, 5, 3);
  const prof = [];
  const from = o.half ? -90 : -180, to = o.half ? 90 : 180;
  for (let i = 0; i <= n; i++) {
    const t = (from + ((to - from) * i) / n) * DEG;
    prof.push([o.R + o.r * Math.cos(t), o.r * Math.sin(t)]);
  }
  return lathe(g, { profile: prof, x: o.x, y: o.y, z: o.z, segments: o.segments || g.seg(20, 10, 6), crease: 80, lobes: o.lobes, lobeDepth: o.lobeDepth });
}

/**
 * Tube along a 3D path `[[x, y, z], ...]` with radius `r` (or one radius per point in `radii`): tails, snakes,
 * garlands, wreaths, railings. `closed` joins the ends.
 * @param {import('./geo.js').Geo} g
 */
export function tube(g, o) {
  const path = o.path;
  const n = path.length;
  if (n < 2) return g;
  const segs = o.segments || g.seg(6, 4, 3);
  const closed = !!o.closed;
  const rad = (i) => (o.radii ? o.radii[i] : o.r);
  // frames by parallel transport
  let nx = 0, ny = 1, nz = 0;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const p = path[i];
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    // make n perpendicular to t
    let d = nx * tx + ny * ty + nz * tz;
    nx -= d * tx;
    ny -= d * ty;
    nz -= d * tz;
    let l = Math.hypot(nx, ny, nz);
    if (l < 1e-4) {
      nx = Math.abs(ty) < 0.9 ? 0 : 1;
      ny = Math.abs(ty) < 0.9 ? 1 : 0;
      nz = 0;
      d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx;
      ny -= d * ty;
      nz -= d * tz;
      l = Math.hypot(nx, ny, nz);
    }
    nx /= l;
    ny /= l;
    nz /= l;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    rings.push({ p, n: [nx, ny, nz], b: [bx, by, bz], r: rad(i) });
  }
  const v0 = g.nv;
  const cols = segs + 1;
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const R = rings[i];
    if (i > 0) dist += Math.hypot(R.p[0] - rings[i - 1].p[0], R.p[1] - rings[i - 1].p[1], R.p[2] - rings[i - 1].p[2]);
    for (let k = 0; k < cols; k++) {
      const a = (k / segs) * TAU;
      const c = Math.cos(a), s = Math.sin(a);
      const ux = R.n[0] * c + R.b[0] * s, uy = R.n[1] * c + R.b[1] * s, uz = R.n[2] * c + R.b[2] * s;
      g.vert(R.p[0] + ux * R.r, R.p[1] + uy * R.r, R.p[2] + uz * R.r, ux, uy, uz, k / segs, dist);
    }
  }
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % n;
    for (let k = 0; k < segs; k++) {
      const a = v0 + i * cols + k, b = v0 + i * cols + k + 1, c = v0 + j * cols + k + 1, d = v0 + j * cols + k;
      // n x b = t: going round from n towards b is counter-clockwise seen from the tip, so the outside is a-d-c-b
      g.tri(a, d, c);
      g.tri(a, c, b);
    }
  }
  return g;
}

/* ---------------------------------------------------------------------------------- sweeps and lofts */

/**
 * Sweep: push a moulding profile along a plan path with mitred corners. This is how cornices, plinths, string
 * courses and architraves get a real section.
 *
 * - `path`: `[[x, z], ...]`, listed **left to right as seen from outside** (the outside is on the side of the
 *   normal `(-dz, dx)`); `closed: true` joins the last point to the first;
 * - `profile`: `[[out, up], ...]` listed bottom to top along the visible surface: `out` metres outwards from
 *   the path, `up` metres above `y`. A profile that starts and ends at `out = 0` sits against a wall;
 * - `caps` (open paths): close the two ends (default true);
 * - `crease`: profile angle above which an edge stays sharp (default 30).
 * See `profiles` for ready-made sections.
 * @param {import('./geo.js').Geo} g
 * @param {{path: number[][], profile: number[][], closed?: boolean, y?: number, caps?: boolean, crease?: number}} o
 */
export function sweep(g, o) {
  const path = o.path, prof = o.profile;
  const n = path.length;
  if (n < 2 || prof.length < 2) return g;
  const closed = !!o.closed && n > 2;
  const y = o.y || 0;
  const segN = closed ? n : n - 1;
  // unit tangents and outward normals of the segments
  const tx = [], tz = [];
  for (let i = 0; i < segN; i++) {
    const a = path[i], b = path[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    tx.push(dx / l);
    tz.push(dz / l);
  }
  // mitre vector per path vertex
  const mx = [], mz = [];
  for (let i = 0; i < n; i++) {
    const prev = closed ? (i + segN - 1) % segN : i - 1, next = closed ? i % segN : i;
    const hasP = prev >= 0, hasN = next < segN;
    let ax = 0, az = 0, bx = 0, bz = 0;
    if (hasP) {
      ax = -tz[prev];
      az = tx[prev];
    }
    if (hasN) {
      bx = -tz[next];
      bz = tx[next];
    }
    if (!hasP) {
      mx.push(bx);
      mz.push(bz);
    } else if (!hasN) {
      mx.push(ax);
      mz.push(az);
    } else {
      let sx = ax + bx, sz = az + bz;
      const l = Math.hypot(sx, sz);
      if (l < 1e-6) {
        mx.push(ax);
        mz.push(az);
      } else {
        sx /= l;
        sz /= l;
        const k = 1 / Math.max(0.25, sx * ax + sz * az);
        mx.push(sx * k);
        mz.push(sz * k);
      }
    }
  }
  const { lo, hi } = profileNormals(prof.map((p) => [p[0], p[1]]), o.crease === undefined ? 30 : o.crease);
  const ty = g.m[7];
  let dist = 0;
  for (let i = 0; i < segN; i++) {
    const j = (i + 1) % n;
    const a = path[i], b = path[j];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -tz[i], nz = tx[i];
    for (let k = 0; k + 1 < prof.length; k++) {
      const p0 = prof[k], p1 = prof[k + 1];
      if (Math.abs(p0[0] - p1[0]) < 1e-9 && Math.abs(p0[1] - p1[1]) < 1e-9) continue;
      const n0 = lo[k], n1 = hi[k];
      const v0 = g.vert(a[0] + mx[i] * p0[0], y + p0[1], a[1] + mz[i] * p0[0], nx * n0[0], n0[1], nz * n0[0], dist, ty + y + p0[1]);
      g.vert(b[0] + mx[j] * p0[0], y + p0[1], b[1] + mz[j] * p0[0], nx * n0[0], n0[1], nz * n0[0], dist + len, ty + y + p0[1]);
      g.vert(b[0] + mx[j] * p1[0], y + p1[1], b[1] + mz[j] * p1[0], nx * n1[0], n1[1], nz * n1[0], dist + len, ty + y + p1[1]);
      g.vert(a[0] + mx[i] * p1[0], y + p1[1], a[1] + mz[i] * p1[0], nx * n1[0], n1[1], nz * n1[0], dist, ty + y + p1[1]);
      g.quadi(v0, v0 + 1, v0 + 2, v0 + 3);
    }
    dist += len;
  }
  if (!closed && o.caps !== false) {
    const poly = prof.map((p) => [p[0], p[1]]);
    const first = poly[0], last = poly[poly.length - 1];
    if (Math.abs(last[0]) > 1e-6) poly.push([0, last[1]]);
    if (Math.abs(first[0]) > 1e-6) poly.push([0, first[1]]);
    if (poly.length >= 3) {
      const s = path[0], e = path[n - 1];
      const sn = [-tz[0], tx[0]], en = [-tz[segN - 1], tx[segN - 1]];
      g.face(poly.map((p) => [s[0] + sn[0] * p[0], y + p[1], s[1] + sn[1] * p[0]]), { concave: true });
      g.face(poly.slice().reverse().map((p) => [e[0] + en[0] * p[0], y + p[1], e[1] + en[1] * p[0]]), { concave: true });
    }
  }
  return g;
}

/**
 * Sweep in the plane of a facade: the same as `sweep`, but the path is `[[x, y], ...]` in the wall plane `z` and
 * the moulding projects towards the viewer. Window surrounds, archivolts, raking cornices of pediments, frames.
 *
 * - `path`: the "outside" of the moulding is on the **left** of the direction of travel, so run a surround
 *   **clockwise seen from the front**: up the left jamb, across the head, down the right jamb; a raking cornice
 *   from the left eave over the apex to the right eave;
 * - `profile`: `[[forward, outward], ...]`, the same lists as for `sweep` (`profiles.cornice(h, p)` works):
 *   `forward` metres towards the viewer, `outward` metres away from the path.
 * @param {import('./geo.js').Geo} g
 * @param {{path: number[][], profile: number[][], closed?: boolean, z?: number, caps?: boolean, crease?: number}} o
 */
export function sweepV(g, o) {
  g.push().at(0, 0, o.z || 0);
  g._apply([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], true);
  sweep(g, { path: o.path, profile: o.profile.map((p) => [p[1], p[0]]).reverse(), closed: o.closed, caps: o.caps, crease: o.crease });
  return g.pop();
}

/**
 * Ready-made moulding sections for `sweep` and `lathe` (`[[out, up], ...]`, bottom to top). `h` total height,
 * `p` total projection.
 */
export const profiles = {
  /** Classical cornice: bed mould, flat corona with a drip, crowning cyma. */
  cornice(h, p) {
    return [
      [0, 0], [p * 0.12, 0], [p * 0.12, h * 0.14], [p * 0.3, h * 0.3], [p * 0.34, h * 0.34], [p * 0.34, h * 0.4],
      [p * 0.8, h * 0.44], [p * 0.8, h * 0.7], [p * 0.86, h * 0.72], [p * 0.9, h * 0.8], [p * 0.97, h * 0.9], [p, h * 0.93], [p, h], [0, h],
    ];
  },
  /** The same cornice in four points, for the middle distance. */
  corniceSimple(h, p) {
    return [[0, 0], [p * 0.3, h * 0.3], [p, h * 0.55], [p, h], [0, h]];
  },
  /** Plain band (string course, architrave fascia, plinth cap): square edge with a small chamfer underneath. */
  band(h, p) {
    return [[0, 0], [p * 0.5, h * 0.12], [p, h * 0.25], [p, h], [0, h]];
  },
  /** Plinth: a tall face with a sloped top that sheds water. */
  plinth(h, p) {
    return [[0, 0], [p, 0], [p, h * 0.88], [0, h]];
  },
  /** Rounded moulding (torus, astragal). */
  round(h, p) {
    const out = [[0, 0]];
    for (let i = 0; i <= 6; i++) {
      const t = (-90 + i * 30) * DEG;
      out.push([p * Math.cos(t), h / 2 + (h / 2) * Math.sin(t)]);
    }
    out.push([0, h]);
    return out;
  },
  /** Architrave of two fasciae and a cap moulding. */
  architrave(h, p) {
    return [[0, 0], [0, h * 0.42], [p * 0.35, h * 0.42], [p * 0.35, h * 0.8], [p * 0.7, h * 0.86], [p, h * 0.9], [p, h], [0, h]];
  },
};

/**
 * Loft: a skin over a stack of rings. `rings` is `[[[x, y, z], ...], ...]`, every ring with the same number of
 * points, listed in the same sense. `closed` (default true) joins the last point of a ring to its first.
 * `smooth` averages the normals; `capStart` / `capEnd` close the first and the last ring.
 * @param {import('./geo.js').Geo} g
 * @param {{rings: number[][][], closed?: boolean, smooth?: boolean, capStart?: boolean, capEnd?: boolean}} o
 */
export function loft(g, o) {
  const rings = o.rings;
  if (!rings || rings.length < 2) return g;
  const n = rings[0].length;
  const closed = o.closed !== false;
  // which way round do the rings run, seen along the direction of travel?
  const cen = (r) => {
    const c = [0, 0, 0];
    for (const p of r) {
      c[0] += p[0] / n;
      c[1] += p[1] / n;
      c[2] += p[2] / n;
    }
    return c;
  };
  let big = rings[0];
  let bigA = -1;
  let nw = [0, 0, 0];
  for (const r of rings) {
    let ax = 0, ay = 0, az = 0;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      ax += (a[1] - b[1]) * (a[2] + b[2]);
      ay += (a[2] - b[2]) * (a[0] + b[0]);
      az += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const A = Math.hypot(ax, ay, az);
    if (A > bigA) {
      bigA = A;
      big = r;
      nw = [ax, ay, az];
    }
  }
  const c0 = cen(rings[0]), c1 = cen(rings[rings.length - 1]);
  const along = nw[0] * (c1[0] - c0[0]) + nw[1] * (c1[1] - c0[1]) + nw[2] * (c1[2] - c0[2]);
  const rev = along > 0; // ring normal points along the travel: counter-clockwise seen from the end
  void big;
  const m = closed ? n : n - 1;
  if (o.smooth) {
    const R = rings.length;
    const acc = new Float64Array(R * n * 3);
    const fn = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    };
    for (let r = 0; r + 1 < R; r++) {
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % n;
        const q = rev ? [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]] : [rings[r][j], rings[r][i], rings[r + 1][i], rings[r + 1][j]];
        const f = fn(q[0], q[1], q[2]), f2 = fn(q[0], q[2], q[3]);
        const nx = f[0] + f2[0], ny = f[1] + f2[1], nz = f[2] + f2[2];
        for (const [rr, ii] of [[r, i], [r, j], [r + 1, i], [r + 1, j]]) {
          const k = (rr * n + ii) * 3;
          acc[k] += nx;
          acc[k + 1] += ny;
          acc[k + 2] += nz;
        }
      }
    }
    const v0 = g.nv;
    let vdist = 0;
    for (let r = 0; r < R; r++) {
      if (r > 0) {
        const a = cen(rings[r - 1]), b = cen(rings[r]);
        vdist += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
      let u = 0;
      for (let i = 0; i < n; i++) {
        const p = rings[r][i], k = (r * n + i) * 3;
        const l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1;
        if (i > 0) u += Math.hypot(p[0] - rings[r][i - 1][0], p[1] - rings[r][i - 1][1], p[2] - rings[r][i - 1][2]);
        g.vert(p[0], p[1], p[2], acc[k] / l, acc[k + 1] / l, acc[k + 2] / l, u, vdist);
      }
    }
    for (let r = 0; r + 1 < R; r++) {
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % n;
        const a = v0 + r * n + i, b = v0 + r * n + j, c = v0 + (r + 1) * n + j, d = v0 + (r + 1) * n + i;
        if (rev) g.quadi(a, b, c, d);
        else g.quadi(b, a, d, c);
      }
    }
  } else {
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % n;
        if (rev) g.face([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]]);
        else g.face([rings[r][j], rings[r][i], rings[r + 1][i], rings[r + 1][j]]);
      }
    }
  }
  // a ring that runs counter-clockwise seen from the end faces the end
  if (o.capStart) g.face(rev ? rings[0].slice().reverse() : rings[0], { concave: true });
  if (o.capEnd) g.face(rev ? rings[rings.length - 1] : rings[rings.length - 1].slice().reverse(), { concave: true });
  return g;
}

/* ------------------------------------------------------------------------------------------- stairs */

/**
 * Straight flight of `n` steps climbing towards −z (towards a building whose front faces +z). `x, y, z` is the
 * middle of the foot of the first riser. Returns `{ top, depth }`: height gained and plan depth of the flight.
 * `sides` (default true) closes the two flanks.
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, n: number, rise?: number, run?: number, x?: number, y?: number, z?: number, sides?: boolean}} o
 */
export function stairs(g, o) {
  const rise = o.rise || 0.16, run = o.run || 0.32;
  const n = Math.max(1, o.n | 0);
  const x0 = (o.x || 0) - o.w / 2, x1 = x0 + o.w, y = o.y || 0, z = o.z || 0;
  for (let k = 0; k < n; k++) {
    const zf = z - k * run, yb = y + k * rise, yt = yb + rise;
    g.quad([x0, yb, zf], [x1, yb, zf], [x1, yt, zf], [x0, yt, zf]);
    g.quad([x0, yt, zf], [x1, yt, zf], [x1, yt, zf - run], [x0, yt, zf - run]);
  }
  if (o.sides !== false) {
    const out = [[z, y]];
    for (let k = 0; k < n; k++) out.push([z - k * run, y + (k + 1) * rise], [z - (k + 1) * run, y + (k + 1) * rise]);
    out.push([z - n * run, y]);
    g.face(out.map((p) => [x0, p[1], p[0]]), { concave: true });
    g.face(out.slice().reverse().map((p) => [x1, p[1], p[0]]), { concave: true });
  }
  return { top: n * rise, depth: n * run };
}

/**
 * Stepped platform: `n` steps on the sides named in `sides` (letters `f` front, `k` back, `l`, `r`; default
 * all four). The lowest step measures `w` x `d`. Returns `{ w, d, y }` of the top surface.
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, d: number, n?: number, rise?: number, run?: number, x?: number, y?: number, z?: number, sides?: string}} o
 */
export function stylobate(g, o) {
  const n = Math.max(1, o.n === undefined ? 3 : o.n | 0);
  const rise = o.rise || 0.16, run = o.run || 0.32;
  const s = o.sides || 'fklr';
  let x0 = (o.x || 0) - o.w / 2, x1 = x0 + o.w, z0 = (o.z || 0) - o.d / 2, z1 = z0 + o.d;
  const y = o.y || 0;
  for (let k = 0; k < n; k++) {
    box(g, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y: y + k * rise, h: rise, open: 'b' });
    if (k < n - 1) {
      if (s.includes('l')) x0 += run;
      if (s.includes('r')) x1 -= run;
      if (s.includes('k')) z0 += run;
      if (s.includes('f')) z1 -= run;
    }
  }
  return { w: x1 - x0, d: z1 - z0, y: y + n * rise, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}

/* --------------------------------------------------------------------------------- arches and vaults */

/**
 * Points of an arch from the left springing `(-w / 2, 0)` over the crown `(0, rise)` to the right springing,
 * each `[x, y, nx, ny]` with the outward normal. `rise = w / 2` is a semicircle, less a segmental arch (a true
 * circular segment), more a stilted (elliptical) one.
 * @param {number} w span @param {number} rise @param {number} n segments
 */
export function archPoints(w, rise, n) {
  const out = [];
  const a = w / 2;
  if (rise < a - 1e-6) {
    const R = (a * a + rise * rise) / (2 * rise);
    const half = Math.asin(Math.min(1, a / R));
    for (let i = 0; i <= n; i++) {
      const t = -half + (2 * half * i) / n;
      out.push([R * Math.sin(t), rise - R + R * Math.cos(t), Math.sin(t), Math.cos(t)]);
    }
  } else {
    for (let i = 0; i <= n; i++) {
      const t = Math.PI - (Math.PI * i) / n;
      const nx = Math.cos(t) / a, ny = Math.sin(t) / rise, l = Math.hypot(nx, ny) || 1;
      out.push([a * Math.cos(t), rise * Math.sin(t), nx / l, ny / l]);
    }
  }
  return out;
}

/**
 * Arch ring (archivolt): a band `thick` wide following an arch of span `w` and rise `rise`, `depth` deep.
 * `x` = middle, `y` = springing line, `z` = front face. `faces`: letters `f` front, `k` back, `s` soffit,
 * `e` extrados (default `fs`).
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, rise?: number, thick?: number, depth?: number, x?: number, y?: number, z?: number, segments?: number, faces?: string}} o
 */
export function arch(g, o) {
  const rise = o.rise === undefined ? o.w / 2 : o.rise;
  const th = o.thick || 0.25, depth = o.depth || 0.3;
  const n = o.segments || g.seg(16, 8, 4);
  const inner = archPoints(o.w, rise, n);
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const faces = o.faces || 'fs';
  const P = (p, off, zz) => [x + p[0] + p[2] * off, y + p[1] + p[3] * off, zz];
  for (let i = 0; i < n; i++) {
    const a = inner[i], b = inner[i + 1];
    if (faces.includes('f')) g.quad(P(a, 0, z), P(b, 0, z), P(b, th, z), P(a, th, z));
    if (faces.includes('k')) g.quad(P(b, 0, z - depth), P(a, 0, z - depth), P(a, th, z - depth), P(b, th, z - depth));
    if (faces.includes('s')) {
      const v0 = g.vert(x + b[0], y + b[1], z, -b[2], -b[3], 0, i + 1, 0);
      g.vert(x + a[0], y + a[1], z, -a[2], -a[3], 0, i, 0);
      g.vert(x + a[0], y + a[1], z - depth, -a[2], -a[3], 0, i, depth);
      g.vert(x + b[0], y + b[1], z - depth, -b[2], -b[3], 0, i + 1, depth);
      g.quadi(v0, v0 + 1, v0 + 2, v0 + 3);
    }
    if (faces.includes('e')) g.quad(P(a, th, z), P(b, th, z), P(b, th, z - depth), P(a, th, z - depth));
  }
  return g;
}

/**
 * Outline of an opening as a front-view polygon (counter-clockwise): `head` `'flat'`, `'round'` (semicircle),
 * `'segment'` (shallow arch, `rise` metres, default `w / 6`). `x` = middle, `y` = sill, `h` = total height.
 */
export function openingOutline(o, n = 10) {
  const xl = o.x - o.w / 2, xr = o.x + o.w / 2;
  const head = o.head || 'flat';
  if (head === 'flat') return [[xl, o.y], [xr, o.y], [xr, o.y + o.h], [xl, o.y + o.h]];
  const rise = head === 'round' ? o.w / 2 : o.rise || o.w / 6;
  const ys = o.y + o.h - rise;
  const pts = [[xl, o.y], [xr, o.y]];
  const curve = archPoints(o.w, rise, n);
  for (let i = n; i >= 0; i--) pts.push([o.x + curve[i][0], ys + curve[i][1]]);
  return pts;
}

/**
 * Wall panel with openings: the rectangle from `(x0, y0)` to `(x0 + w, y0 + h)` in the plane `z`, facing +z,
 * with holes cut for `holes` (`{ x, y, w, h, head, rise }`, see `openingOutline`) and reveals `depth` metres
 * deep behind every hole (0 = none). Returns the hole outlines.
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, h: number, holes?: Object[], depth?: number, x0?: number, y0?: number, z?: number, segments?: number}} o
 */
export function wallOpenings(g, o) {
  const x0 = o.x0 || 0, y0 = o.y0 || 0, z = o.z || 0;
  const n = o.segments || g.seg(10, 6, 3);
  const outs = (o.holes || []).map((h) => openingOutline(h, n));
  g.face([[x0, y0, z], [x0 + o.w, y0, z], [x0 + o.w, y0 + o.h, z], [x0, y0 + o.h, z]], {
    concave: true,
    holes: outs.map((r) => r.map((p) => [p[0], p[1], z])),
  });
  const depth = o.depth || 0;
  if (depth > 0) {
    const keep = g.cur[7];
    g.cur[7] = Math.round(keep * 0.8);
    for (const r of outs) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        g.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - depth], [a[0], a[1], z - depth]);
      }
    }
    g.cur[7] = keep;
  }
  return outs;
}

/**
 * Barrel vault: the inner surface of a vault of span `w` and rise `rise`, running from `z0` back to `z1`.
 * `x` = middle, `y` = springing line. Give the current material `PATTERN.coffers` for a coffered soffit
 * (`uv` is metres across the curve and along the vault).
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, rise?: number, z0?: number, z1: number, x?: number, y?: number, segments?: number}} o
 */
export function vault(g, o) {
  const rise = o.rise === undefined ? o.w / 2 : o.rise;
  const n = o.segments || g.seg(18, 10, 5);
  const pts = archPoints(o.w, rise, n);
  const x = o.x || 0, y = o.y || 0;
  const za = Math.max(o.z0 || 0, o.z1), zb = Math.min(o.z0 || 0, o.z1);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const v0 = g.vert(x + b[0], y + b[1], za, -b[2], -b[3], 0, u + len, 0);
    g.vert(x + a[0], y + a[1], za, -a[2], -a[3], 0, u, 0);
    g.vert(x + a[0], y + a[1], zb, -a[2], -a[3], 0, u, za - zb);
    g.vert(x + b[0], y + b[1], zb, -b[2], -b[3], 0, u + len, za - zb);
    g.quadi(v0, v0 + 1, v0 + 2, v0 + 3);
    u += len;
  }
  return g;
}

/**
 * Niche: a semicircular recess `w` wide and `h` high sunk into the wall plane `z`, with a quarter-sphere head.
 * `depth` defaults to `w / 2`. `x` = middle, `y` = floor of the niche. The wall around it is the caller's
 * (cut the hole with `wallOpenings`, `head: 'round'`).
 * @param {import('./geo.js').Geo} g
 * @param {{w: number, h: number, depth?: number, x?: number, y?: number, z?: number, segments?: number, floor?: boolean}} o
 */
export function niche(g, o) {
  const r = o.w / 2, depth = o.depth || r;
  const n = o.segments || g.seg(10, 6, 3);
  const x = o.x || 0, y = o.y || 0, z = o.z || 0;
  const ys = y + Math.max(0, o.h - r);
  const keep = g.cur[7];
  g.cur[7] = Math.round(keep * 0.72);
  const col = (i) => {
    const a = (-90 + (180 * i) / n) * DEG;
    return [Math.sin(a), Math.cos(a)];
  };
  // shaft
  const v0 = g.nv;
  for (let i = 0; i <= n; i++) {
    const [s, c] = col(i);
    g.vert(x + r * s, y, z - depth * c, -s, 0, c, i, y);
    g.vert(x + r * s, ys, z - depth * c, -s, 0, c, i, ys);
  }
  for (let i = 0; i < n; i++) g.quadi(v0 + 2 * i, v0 + 2 * i + 2, v0 + 2 * i + 3, v0 + 2 * i + 1);
  // conch
  const rings = Math.max(2, n >> 1);
  const v1 = g.nv;
  for (let e = 0; e <= rings; e++) {
    const el = (e / rings) * (Math.PI / 2), ce = Math.cos(el), se = Math.sin(el);
    for (let i = 0; i <= n; i++) {
      const [s, c] = col(i);
      g.vert(x + r * ce * s, ys + r * se, z - depth * ce * c, -ce * s, -se, ce * c, i, ys + r * se);
    }
  }
  for (let e = 0; e < rings; e++) {
    for (let i = 0; i < n; i++) {
      const a = v1 + e * (n + 1) + i, b = a + 1, c = a + n + 2, d = a + n + 1;
      g.tri(a, b, c);
      if (e < rings - 1) g.tri(a, c, d);
    }
  }
  if (o.floor !== false) {
    const pts = [];
    for (let i = n; i >= 0; i--) {
      const [s, c] = col(i);
      pts.push([x + r * s, y, z - depth * c]);
    }
    g.face(pts);
  }
  g.cur[7] = keep;
  return g;
}
