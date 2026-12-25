/**
 * What stands behind the front of the Warsaw Station: the two-storey ends of the side fronts, the long ranges with their arched
 * windows, the pavilions half way down, the glazed roof over the former platforms and the walls round it.
 *
 * The walls follow the mapped outline (the head and the train shed of way 31018309). Known from photographs: the corner by the canal and
 * the east range (PastVu 134070 and 134047, 2000: windows in threes between pilasters with drainpipes, blind arches on the pavilion),
 * the roof from within (2022: a gable of glass on iron trusses over the whole length). Estimated [E]: the heights here (about
 * half a metre at the range, a metre further back), the west side as the mirror of the east, everything south of the pavilions.
 */
/** Heights over the pavement; `half` the glazed roof to each side of its axis `x`. */
export const HALL = { x: 1, half: 10.8, eave: 12.7, ridge: 16.7, lean: 11.7, end: 10, range: 8.7, pavilion: 11.9, shed: 9.4, wing: 7.4, south: 10.2, zf: -11.3, zb: -285.6 };

/** One lit seed for all panes of the glazed roof: the hall under it is a single room. */
const GLOW = 24;

/** The corners of the plan, local metres (the mapped outline); west = +x. */
const W = { end: [[27, -6.4], [26.9, -16.72], [22.59, -16.69]], range: [[22.59, -16.69], [22.71, -68.73]], pav: [[22.41, -68.72], [34.51, -68.71], [34.61, -107.97], [22.41, -107.86]], shed: [[22.41, -107.86], [22.82, -272.78], [24.49, -272.78], [24.47, -287.07]] };
const E = { end: [[-21.56, -17], [-26.81, -17], [-26.88, -6.4]], range: [[-21.41, -68.65], [-21.56, -17]], pav: [[-21.05, -107.44], [-36.25, -107.45], [-36.31, -68.7], [-21.05, -68.66]], shed: [[-20.66, -287.22], [-20.75, -244]], wing: [[-20.75, -244], [-36.57, -244.21], [-36.79, -178.65], [-19.74, -178.53]], shed2: [[-19.74, -178.53], [-19.86, -123.35], [-20.99, -123.36], [-21.05, -107.44]] };
/** The mapped entrances on the long sides: [x, z, wide]. */
const DOORS = [[22.6, -202.2, 1], [-19.8, -144.9, 1], [22.8, -257.9, 0], [22.7, -52.9, 0]];

export function halls(g, k, M) {
  const plinth = { h: 0.75, proj: 0.1, mat: M.plinth }, KF = k.KIND;
  const pipe = k.mat(KF.flat, '#CBBC98');
  const arched = (w, h, sill, bars, extra = {}) => ({ w, h, sill, head: 'round', bars, frameMat: M.frame, reveal: 0.22, lit: 0.75, surround: { type: 'band', w: 0.2, proj: 0.05 }, ...extra });
  const near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z);
  const door = (seg, centre) => DOORS.find((d) => near([seg.a[0] + ((seg.b[0] - seg.a[0]) * centre) / seg.len, seg.a[1] + ((seg.b[1] - seg.a[1]) * centre) / seg.len], d[0], d[1]) < 2.35);

  /** One run of wall: `h` high, bays of `bay` metres; pilasters every `every` bays with a drainpipe beside them. */
  const run = (path, h, bay, win, o = {}) => {
    const f = g.facade({
      path, bay, margin: 0.5, trimMat: M.trim, plinth, segments: o.segments,
      storeys: o.storeys || [{ h: h - 0.75, mat: M.wall, window: win }],
      cornice: { h: 0.55, proj: 0.42, mat: M.trim },
    });
    if (g.far) return f;
    for (const s of f.segments) {
      if (!s.bays || !s.centres || !s.centres.length) continue;
      s.frame(() => {
        const every = o.every || 3, step = s.centres.length > 1 ? s.centres[1] - s.centres[0] : bay;
        for (let i = 0; i <= s.centres.length; i++) {
          if (i % every && i !== s.centres.length) continue;
          const x = Math.max(0.3, Math.min(s.len - 0.3, i ? s.centres[i - 1] + step / 2 : s.centres[0] - step / 2));
          g.mat(M.wall).box({ w: 0.62, h: h - 0.75, d: 0.14, x, y: 0.75, z: 0.07, open: 'ktb' });
          g.mat(M.trim).box({ w: 0.74, h: 0.2, d: 0.2, x, y: h - 0.95, z: 0.1, open: 'k' });
          if (g.near) g.mat(pipe).cyl({ r: 0.07, h: h - 0.5, segments: 6, caps: false, x: Math.min(s.len - 0.1, x + 0.42), y: 0.2, z: 0.16 });
        }
        for (const c of s.centres) {
          const d = door(s, c);
          if (d) entrance(c, d[2]);
          else if (o.hood) o.hood(c);
        }
      });
    }
    return f;
  };
  /** A mapped entrance: a glazed porch of metal under a flat canopy [E]. */
  const entrance = (x, wide) => {
    const w = wide ? 3.8 : 2.4, h = 3.3, d = wide ? 1.2 : 0.5;
    g.push().at(x, 0, 0);
    g.mat(M.bar).box({ w: w + 0.5, h: 0.28, d: d + 0.9, y: h, z: (d + 0.9) / 2, open: 'k' });
    g.box({ w, h: 0.12, d, y: 0, z: d / 2, open: 'kb' });
    for (const s of [-1, 1]) {
      g.mat(M.bar).box({ w: 0.12, h, d: 0.12, x: s * (w / 2), y: 0, z: d, open: 'b' });
      g.mat({ ...k.M.glass, aux: g.litAux(1) });
      if (s > 0) g.quad([w / 2, 0.1, d], [w / 2, 0.1, 0], [w / 2, h, 0], [w / 2, h, d]); else g.quad([-w / 2, 0.1, 0], [-w / 2, 0.1, d], [-w / 2, h, d], [-w / 2, h, 0]);
    }
    const n = wide ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = -w / 2 + (w * i) / n, b = a + w / n;
      g.mat({ ...k.M.glass, aux: g.litAux(1) }).quad([a + 0.05, 0.12, d], [b - 0.05, 0.12, d], [b - 0.05, h, d], [a + 0.05, h, d]);
      if (g.near) { g.mat(M.bar).box({ w: 0.08, h, d: 0.08, x: b, y: 0, z: d + 0.02, open: 'b' }); g.box({ w: w / n - 0.1, h: 0.1, d: 0.07, x: (a + b) / 2, y: 2.35, z: d + 0.02, open: 'k' }); g.box({ w: 0.05, h: 0.9, d: 0.06, x: i % 2 ? a + 0.22 : b - 0.22, y: 0.8, z: d + 0.06 }); }
    }
    g.pop();
  };

  // the two-storey ends beside the corner pavilions: small windows, the upper ones under blind arches
  const small = { w: 1.25, h: 1.9, sill: 1.5, bars: [2, 3], frameMat: M.frame, reveal: 0.2, lit: 0.5, surround: false };
  const ends = { storeys: [{ h: 4.9, mat: M.wall, window: small, belt: { h: 0.2, proj: 0.09, mat: M.trim } }, { h: HALL.end - 5.65, mat: M.wall, window: { ...small, h: 1.7, sill: 0.75 } }], every: 9, hood: (c) => arch(c, 1.15, 7.75, 0.24) };
  const arch = (x, r, spring, w) => {
    if (!g.near) return;
    const p = [[x - r, spring - 0.45]].concat(k.archPoints(2 * r, r, 12).map((q) => [x + q[0], spring + q[1]]), [[x + r, spring - 0.45]]);
    g.mat(M.trim).sweepV({ path: p, profile: [[0, 0], [0.1, 0], [0.16, w * 0.6], [0.16, w], [0, w]], z: 0, caps: true });
  };
  run(W.end, HALL.end, 3.3, null, { ...ends, segments: { 1: { blank: true } } });
  run(E.end, HALL.end, 3.3, null, { ...ends, segments: { 0: { blank: true } } });
  // the long ranges: arched windows in threes
  const rangeWin = arched(2.05, 5.0, 1.35, [4, 6]);
  run(W.range, HALL.range, 3.35, rangeWin);
  run(E.range, HALL.range, 3.35, rangeWin);
  // the pavilions half way down: tall windows in blind arches on imposts
  const tall = arched(2.3, 6.2, 1.6, [4, 7], { surround: false });
  const blind = (c) => arch(c, 1.62, 7.1, 0.34);
  run(W.pav, HALL.pavilion, 4.7, tall, { every: 1, hood: blind });
  run(E.pav, HALL.pavilion, 4.7, tall, { every: 1, hood: blind });
  // round the former platforms
  const shedWin = arched(2.2, 5.2, 1.6, [4, 6]);
  run(W.shed, HALL.shed, 4.4, shedWin, { every: 2 });
  run(E.shed, HALL.shed, 4.4, shedWin, { every: 2 });
  run(E.shed2, HALL.shed, 4.4, shedWin, { every: 2 });
  run(E.wing, HALL.wing, 4.4, { w: 2.6, h: 3.0, sill: 1.5, bars: [3, 2], frameMat: M.frame, reveal: 0.15, lit: 0.6, surround: false }, { every: 3 });

  roofs(g, k, M);
}

function roofs(g, k, M) {
  const { x: xm, half, eave, ridge, lean, zf, zb } = HALL, KF = k.KIND;
  const xe = [xm - half, xm + half], quadUp = (a, b, c, d) => { const n = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); if (n >= 0) g.quad(a, b, c, d); else g.quad(d, c, b, a); };
  // the lean-to roofs from the outer walls up to the glazed one
  g.mat(M.roof);
  const strip = (pts, y0, side) => { // pts: outer edge points along z; rises to the clerestory
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], xi = xe[side]; if (Math.abs(a[1] - b[1]) > 0.5) quadUp([a[0], y0, a[1]], [b[0], y0, b[1]], [xi, lean, b[1]], [xi, lean, a[1]]); }
  };
  const over = (p, d) => p.map(([x, z]) => [x + d, z]);
  strip(over([[26.9, -6.3], [26.9, -16.9]], 0.4), HALL.end + 0.5, 1);
  strip(over([[-26.85, -6.3], [-26.85, -17.2]], -0.4), HALL.end + 0.5, 0);
  strip(over([[22.6, -16.9], [22.7, -68.7]], 0.4), HALL.range + 0.5, 1);
  strip(over([[-21.55, -17.2], [-21.4, -68.7]], -0.4), HALL.range + 0.5, 0);
  strip(over([[22.4, -108], [22.8, -272.7], [24.5, -272.7], [24.5, -287]], 0.4), HALL.shed + 0.5, 1);
  strip(over([[-21, -107.4], [-20.9, -123.3], [-19.9, -123.3], [-19.8, -178.5], [-20.7, -244], [-20.7, -287.2]], -0.4), HALL.shed + 0.5, 0);
  strip(over([[22.4, -68.7], [22.4, -108]], 0.05), HALL.range + 0.5, 1);
  strip(over([[-21, -68.7], [-21, -107.4]], -0.05), HALL.range + 0.5, 0);
  // the pavilions: low hipped roofs of their own, a blind wall over the lower roofs behind them
  for (const s of [-1, 1]) {
    const xo = s < 0 ? -36.3 : 34.6, xi = s < 0 ? -21 : 22.4, z0 = -107.9, z1 = -68.7;
    const x0 = Math.min(xo, xi), x1 = Math.max(xo, xi), y = HALL.pavilion + 0.52, e = 0.45;
    g.mat(M.roof).roof({ path: [[x0 - e, z1 + e], [x1 + e, z1 + e], [x1 + e, z0 - e], [x0 - e, z0 - e]], y, h: 1.7, run: 6.2 });
    g.mat(M.plain);
    if (s > 0) g.quad([xi, 8.5, z0], [xi, 8.5, z1], [xi, y, z1], [xi, y, z0]); else g.quad([xi, 8.5, z1], [xi, 8.5, z0], [xi, y, z0], [xi, y, z1]);
  }
  g.mat(M.roof).face([[-37.1, HALL.wing + 0.5, -178.4], [-19.7, HALL.wing + 0.5, -178.5], [-20.7, HALL.wing + 0.5, -244.1], [-36.9, HALL.wing + 0.5, -244.5]]);

  // the clerestory and the gable of glass over the whole length
  const slope = (s, t) => [xm + s * half * (1 - t), eave + (ridge - eave) * t];
  const bays = g.near ? 52 : g.mid ? 13 : 1, len = zf - zb, T0 = 0.1, T1 = 0.94, rib = k.mat(KF.flat, '#A9B0B0', { flood: 0 });
  for (const s of [-1, 1]) {
    const x = xm + s * half;
    g.mat(M.plain);
    if (s > 0) g.quad([x, lean - 1.4, zf], [x, lean - 1.4, zb], [x, eave, zb], [x, eave, zf]); else g.quad([x, lean - 1.4, zb], [x, lean - 1.4, zf], [x, eave, zf], [x, eave, zb]);
    const band = (t0, t1, z0, z1, dy = 0, x0 = 0) => { const a = slope(s, t0), b = slope(s, t1); a[0] += s * x0; quadUp([a[0], a[1] + dy, z0], [a[0], a[1] + dy, z1], [b[0], b[1] + dy, z1], [b[0], b[1] + dy, z0]); };
    g.mat(M.roof);
    band(0, T0, zf, zb, 0, 0.35);
    band(T1, 1, zf, zb);
    for (let i = 0; i < bays; i++) {
      const z0 = zf - (len * i) / bays, z1 = zf - (len * (i + 1)) / bays;
      g.mat({ ...k.M.glass, aux: GLOW });
      band(T0, T1, z0, z1, -0.03);
      if (g.far) continue;
      g.mat(rib);
      band(T0, T1, z0 + 0.16, z0 - 0.16, 0.05);
      if (g.near) band(T0, T1, (z0 + z1) / 2 + 0.07, (z0 + z1) / 2 - 0.07, 0.03);
    }
    if (!g.far) for (const t of g.near ? [0.31, 0.52, 0.73] : [0.52]) { g.mat(rib); band(t - 0.01, t + 0.01, zf, zb, 0.045); }
  }
  // the south front: a glazed gable over a plain wall with arched doors [E]
  const zs = -287.1, h = HALL.south;
  g.facade({ path: [[24.47, zs + 0.03], [-20.66, zs - 0.12]], bay: 4.5, margin: 0.8, trimMat: M.trim, plinth: { h: 0.75, proj: 0.1, mat: M.plinth }, storeys: [{ h: h - 0.75, mat: M.wall, window: { w: 2.5, h: 6.2, sill: 0.6, head: 'round', bars: [4, 7], frameMat: M.frame, reveal: 0.25, lit: 0.9, surround: { type: 'band', w: 0.25, proj: 0.06 } } }], cornice: { h: 0.6, proj: 0.45, mat: M.trim } });
  const n = g.far ? 2 : 8, top = (x) => eave + (ridge - eave) * (1 - Math.abs(x - xm) / half);
  for (let i = 0; i < n; i++) {
    const a = xe[1] - (2 * half * i) / n, b = xe[1] - (2 * half * (i + 1)) / n;
    g.mat({ ...k.M.glass, aux: GLOW }).face([[a, h, zb], [b, h, zb], [b, top(b), zb], [a, top(a), zb]]);
    if (!g.far) g.mat(M.bar).box({ w: 0.12, h: top(b) - h, d: 0.12, x: b, y: h, z: zb - 0.06 });
  }
  g.mat(M.roof).quad([24.6, h + 0.4, -287.3], [-20.8, h + 0.4, -287.3], [-20.8, h + 0.6, zb], [24.6, h + 0.6, zb]);
  if (!g.far) { // the slopes beside the gable
    g.mat(M.plain);
    for (const s of [0, 1]) { const xo = s ? 24.6 : -20.8, xi = xe[s]; const f = [[xo, h, zb + 0.02], [xi, h, zb + 0.02], [xi, lean, zb + 0.02]]; g.face(s ? f : [f[1], f[0], f[2]]); }
  }
}

/** Walls and roofs one can bump into and stand on. */
export function hallCollision(c, rings) {
  for (const r of rings) c.ring(r, 0, 9);
  const { x: xm, half, eave, ridge, lean, zb } = HALL;
  for (const s of [-1, 1]) {
    const x = xm + s * half, out = xm + s * 22, a = -16.8;
    c.ramp([x, eave, -6.3], [xm, ridge, -6.3], [xm, ridge, zb], [x, eave, zb]);
    c.ramp([out, HALL.range + 0.5, a], [x, lean, a], [x, lean, zb], [out, HALL.range + 0.5, zb]);
    c.wall(s > 0 ? [x, -6.3] : [x, zb], s > 0 ? [x, zb] : [x, -6.3], lean, eave);
  }
  for (const p of [W.pav, E.pav]) { c.ring(p, 0, HALL.pavilion + 0.5); c.floor(p, HALL.pavilion + 0.6); }
  c.floor(E.wing, HALL.wing + 0.5);
  for (const p of [[[21, -6.4], [27, -6.4], [26.9, -16.7], [21, -16.7]], [[-26.88, -6.4], [-21, -6.4], [-21, -17], [-26.81, -17]]]) c.floor(p, HALL.end + 0.5);
}
