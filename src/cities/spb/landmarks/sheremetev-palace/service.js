/**
 * Fountain House: the low buildings round the court: the lodge on the embankment with its round end, the range with the
 * Baroque portal of the passage to Liteyny, the three-storey wing along the garden (the Akhmatova Museum), the link behind the
 * lodge and the café. The lodge and the portal are built after photographs (PastVu 599248, 721540, 131843); of the garden wing,
 * the link and the backs none was found: they are drawn plainly on the mapped lines [P]. Pure, worker-safe.
 */
import { onRun } from '../../../../world/landmark/ext/south-west/common.js';
import { casement } from './fronts.js';
import { WING, LINK, LODGE, RANGE, CAFE, RING, len } from './plan.js';
import { hip4, upQuad, grow } from './crown.js';
import { stroke, scroll, leaf } from './ornament.js';

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * A plain wall from `a` to `b` with rows of windows: `rows` = heights of the glass `[y, h]`, `w` their width, `pitch` the
 * bay wished for, `eave` its top, `skip(x, row)` leaves windows out. A belt under every upper row, a plinth, a cornice.
 */
function plainWall(g, M, W, a, b, { rows, w = 1.1, pitch = 3.1, eave, skip, y0 = -0.4 }) {
  const L = len(a, b), n = Math.max(0, Math.floor((L - 0.6) / pitch)), step = n ? L / n : L;
  onRun(g, a, b, () => {
    if (g.far) {
      g.mat(n ? M.plain : M.wall).quad([0, 0, 0], [L, 0, 0], [L, eave, 0], [0, eave, 0], [[0, 0], [n, 0], [n, rows.length], [0, rows.length]]);
      return;
    }
    const at = [];
    for (let i = 0; i < n; i++) rows.forEach(([y, h], r) => {
      const x = (i + 0.5) * step;
      if (!skip || !skip(x, r)) at.push({ x, y, w, h, r });
    });
    g.mat(M.wall).wallOpenings({ x0: 0, y0, w: L, h: eave - y0, holes: g.near ? at.map(({ x, y, w: q, h }) => ({ x, y, w: q, h })) : [] });
    for (const o of at) g.put(W(o.w, o.h), o.x, o.y, 0);
    if (y0 < 0) g.mat(M.base).box({ w: L, h: 0.95, d: 0.08, x: L / 2, y: -0.4, z: 0.04, open: 'kb' });
    g.mat(M.trim);
    const prof = g.near ? [[0, 0], [0.06, 0.06], [0.1, 0.16], [0.26, 0.24], [0.3, 0.36], [0, 0.38]] : [[0, 0], [0.3, 0.36], [0, 0.38]];
    g.sweep({ path: [[0, 0], [L, 0]], y: eave - 0.36, profile: prof, caps: true });
    for (let r = 1; r < rows.length; r++) g.box({ w: L, h: 0.16, d: 0.06, x: L / 2, y: rows[r][0] - 0.62, z: 0.03, open: 'k' });
  });
}
function windowKit(g, M) {
  const made = new Map();
  return (w, h) => {
    const id = `${w.toFixed(2)}x${h.toFixed(2)}`;
    if (!made.has(id)) made.set(id, g.part((p) => casement(p.mat(M.trim), { y: 0, w, h, frameMat: M.frame, trimMat: M.trim, reveal: 0.2, frame: 0.07, lit: 0.3, surround: { type: 'band', w: 0.13, proj: 0.04 } })));
    return made.get(id);
  };
}

/** The garden wing: two bent slopes over the strip. */
function gardenWing(g, k, M, W) {
  const R = WING.ring, rows = [[1.1, 1.9], [4.9, 1.9], [8.3, 1.55]];
  // the long sides and the ends: walls that stand against the palace stay blind
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length];
    if (i === 7) continue; // against the southern wing
    plainWall(g, M, W, a, b, { rows, eave: WING.eave, w: 1.15, pitch: 3.15, skip: i === 0 ? (x, r) => r < 2 && x < 9 : undefined });
  }
  const s = [[[48.8, -14.8], [60.06, -14.84]], [[50.4, -36.4], [60.6, -36.4]], [[52.1, -53.8], [61.01, -53.81]], [[54.35, -102], [63.64, -101.6]]].map(([l, r]) => [[l[0] - 0.4, l[1]], [r[0] + 0.4, r[1]]]);
  s[0].forEach((p) => (p[1] += 0.4));
  s[3].forEach((p) => (p[1] -= 0.4));
  const y = WING.eave, top = WING.ridge, rid = s.map(([l, r], i) => { const m = lerp(l, r, 0.5); return [m[0], top, m[1] + (i === 0 ? -4.6 : i === 3 ? 4.6 : 0)]; });
  g.mat(M.roof);
  const e = (p) => [p[0], y, p[1]];
  for (let i = 0; i < 3; i++) {
    upQuad(g, e(s[i][0]), e(s[i + 1][0]), rid[i + 1], rid[i]);
    upQuad(g, e(s[i][1]), e(s[i + 1][1]), rid[i + 1], rid[i]);
  }
  upQuad(g, e(s[0][0]), e(s[0][1]), rid[0], rid[0]);
  upQuad(g, e(s[3][0]), e(s[3][1]), rid[3], rid[3]);
  g.mat(M.chimney);
  for (const t of [0.16, 0.36, 0.58, 0.8]) {
    const p = lerp([55, -20], [59, -98], t);
    g.box({ w: 0.8, h: 2.2, d: 1.5, x: p[0], y: top - 1, z: p[1], open: 'b' });
    if (g.near) g.mat(M.trim).box({ w: 0.95, h: 0.13, d: 1.65, x: p[0], y: top + 0.95, z: p[1] }).mat(M.chimney);
  }
}

/** The lodge: a Doric frieze over yellow walls, an arched window between two columns, the round end with its colonnade. */
function lodge(g, k, M, W) {
  const L = LODGE, y = L.eave, F0 = 5.62, fr = 6.3; // the architrave's foot, the frieze's top
  const inner = k.offsetPath(L.round, false, -0.5), n = L.round.length;
  const inR = 0.42; // how far the middle of the front stands back between its corners
  const FL = len(L.a, L.b);
  // the front
  const small = { w: 1.42, y: 0.85, h: 2.3 }, arch = { w: 1.9, y: 0.95, h: 3.85, head: 'round' };
  const deco = (x) => {
    g.mat(M.shade).box({ w: 1.86, h: 0.78, d: 0.02, x, y: 4.32, z: 0.01, open: 'k' });
    if (!g.near) return;
    g.mat(M.trim);
    for (let i = -1; i <= 1; i++) {
      const pts = Array.from({ length: 11 }, (_, j, t = (j / 10) * 2 * Math.PI) => [x + i * 0.57 + 0.18 * Math.sin(t), 4.68 + 0.18 * Math.cos(t)]);
      g.push().at(0, 0, 0.02);
      stroke(g, pts, 0.09, 0.06);
      for (const s of [-1, 1]) leaf(g, x + i * 0.57 + s * 0.05, 4.86, 0.26, s < 0 ? 160 : 20, s * -40, 0.07, 0.05, 2);
      g.pop();
    }
  };
  const grilleOf = (o) => {
    if (!g.near) return;
    g.mat(M.iron);
    const top = (x) => (o.head ? o.y + o.h - o.w / 2 + Math.sqrt(Math.max(0, (o.w / 2) ** 2 - (x - o.x) ** 2)) : o.y + o.h);
    const m = Math.round(o.w / 0.17);
    for (let i = 1; i < m; i++) {
      const x = o.x - o.w / 2 + (o.w * i) / m;
      g.box({ w: 0.022, h: top(x) - o.y, d: 0.022, x, y: o.y, z: 0.03, open: 'btk' });
    }
    for (const t of [0.12, 0.42, 0.72]) g.box({ w: o.w, h: 0.03, d: 0.03, x: o.x, y: o.y + (o.h - (o.head ? o.w / 2 : 0)) * t, z: 0.03, open: 'lrk' });
  };
  const win = (o, frame) => {
    casement(g.mat(M.trim), { ...o, frameMat: M.frame, trimMat: M.trim, reveal: 0.22, frame: 0.07, sill: false, lit: 0.4, surround: frame });
    g.mat(M.base).box({ w: o.w + 0.24, h: 0.1, d: 0.12, x: o.x, y: o.y - 0.1, z: 0.06, open: 'k' });
    grilleOf(o);
  };
  const side = (len0, middle, holes2) => {
    // [x0, x1]: the recessed middle with the arch, the two solid corners beside it
    const [m0, m1] = middle, xm = (m0 + m1) / 2, A = { ...arch, x: xm };
    g.mat(M.wall);
    if (g.far) return void g.quad([0, 0, 0], [len0, 0, 0], [len0, y, 0], [0, y, 0]);
    for (const [x0, x1] of [[0, m0], [m1, len0]]) {
      const hs = holes2.filter((x) => x > x0 && x < x1).map((x) => ({ ...small, x }));
      g.mat(M.wall).wallOpenings({ x0, y0: -0.4, w: x1 - x0, h: fr + 0.4, holes: g.near ? hs : [] });
      for (const h of hs) {
        win(h, { type: 'band', w: 0.12, proj: 0.04 });
        deco(h.x);
      }
      g.mat(M.trim).box({ w: x1 - x0, h: 0.12, d: 0.06, x: (x0 + x1) / 2, y: 3.98, z: 0.03, open: 'k' });
    }
    g.mat(M.wall);
    g.quad([m0, -0.4, 0], [m0, -0.4, -inR], [m0, fr, -inR], [m0, fr, 0]);
    g.quad([m1, -0.4, -inR], [m1, -0.4, 0], [m1, fr, 0], [m1, fr, -inR]);
    g.push().at(0, 0, -inR);
    g.wallOpenings({ x0: m0, y0: -0.4, w: m1 - m0, h: fr + 0.4, holes: g.near ? [A] : [] });
    win(A, { type: 'band', w: 0.24, proj: 0.07 });
    g.mat(M.trim);
    for (const [x0, x1] of [[m0, xm - A.w / 2 - 0.24], [xm + A.w / 2 + 0.24, m1]]) g.box({ w: x1 - x0, h: 0.12, d: 0.06, x: (x0 + x1) / 2, y: 3.98, z: 0.03, open: 'k' });
    g.pop();
    for (const x of [m0 + 0.62, m1 - 0.62]) g.mat(M.trim).column({ order: 'doric', d: 0.66, h: F0, x, y: 0, z: -0.14, flutes: 0 });
  };
  onRun(g, L.a, L.b, () => side(FL, [3.55, 9.1], [1.65, 11.1]));
  onRun(g, L.back, L.a, () => side(len(L.back, L.a), [3.0, 8.1], [1.5, 9.6]));
  // the round end
  g.mat(M.wall);
  for (let i = 0; i + 1 < n; i++) g.quad([inner[i][0], -0.4, inner[i][1]], [inner[i + 1][0], -0.4, inner[i + 1][1]], [inner[i + 1][0], fr, inner[i + 1][1]], [inner[i][0], fr, inner[i][1]]);
  for (const [p, q] of [[L.round[0], inner[0]], [inner[n - 1], L.round[n - 1]]]) g.quad([p[0], -0.4, p[1]], [q[0], -0.4, q[1]], [q[0], fr, q[1]], [p[0], fr, p[1]]);
  plainWall(g, M, W, L.round[n - 1], [53.17, 10.4], { rows: [[1, 2]], eave: fr, y0: -0.4 });
  plainWall(g, M, W, [53.17, 10.4], L.back, { rows: [[1, 2]], eave: fr, y0: -0.4 });
  if (!g.far) {
    for (const i of [0, 2, 3, 5, 7]) {
      const c = lerp(L.round[i], inner[i], 0.62);
      g.mat(M.trim).column({ order: 'doric', d: 0.62, h: F0, x: c[0], y: 0, z: c[1], flutes: 0 });
    }
    // blind arches between them: the memorial tablet in the first, a door in the second
    for (const [i, what] of [[1, 'tablet'], [3, 'door'], [5, 'none']]) {
      onRun(g, inner[i], inner[i + 1], (l) => {
        const w = Math.min(1.5, l - 0.2);
        g.mat(M.trim).arch({ w, rise: w / 2, thick: 0.18, depth: 0.08, x: l / 2, y: 4.0, z: 0.08, faces: 'f' });
        for (const s of [-1, 1]) g.box({ w: 0.24, h: 0.14, d: 0.12, x: l / 2 + s * (w / 2 + 0.09), y: 3.88, z: 0.06, open: 'k' });
        if (what === 'tablet') g.mat(M.granite).box({ w: 1.0, h: 1.3, d: 0.08, x: l / 2, y: 1.35, z: 0.04, open: 'k' }).box({ w: 0.6, h: 0.45, d: 0.1, x: l / 2, y: 2.65, z: 0.05, open: 'k' });
        if (what === 'door') g.mat(M.woodDark).box({ w: 0.95, h: 2.7, d: 0.06, x: l / 2, y: 0, z: 0.03, open: 'k' });
      });
    }
  }
  // architrave, Doric frieze, eaves
  const belt = [L.back, L.a, L.b, ...L.round.slice(1), [53.17, 10.4]];
  g.mat(M.trim);
  if (!g.far) g.sweep({ path: belt, closed: true, y: F0 - 0.02, profile: [[-0.5, 0], [0.05, 0], [0.05, 0.12], [0, 0.14]] });
  g.mat(M.metope).sweep({ path: belt, closed: true, y: fr - 0.55, profile: [[0.02, 0], [0.02, 0.6]] });
  g.mat(M.trim).sweep({ path: belt, closed: true, y: fr - 0.55, profile: [[0.02, 0.56], [0.1, 0.58], [0.12, 0.7], [0.34, 0.68], [0.74, 0.7], [0.78, 0.86]] });
  if (g.near) {
    const run = (a, b) => onRun(g, a, b, (l) => {
      const m = Math.max(1, Math.round(l / 0.92));
      for (let i = 0; i < m; i++) {
        const x = ((i + 0.5) * l) / m;
        g.mat(M.stucco);
        for (const q of [-0.36, -0.24, -0.12]) g.box({ w: 0.07, h: 0.44, d: 0.05, x: x + q, y: fr - 0.5, z: 0.04, open: 'k' });
        g.push().at(x + 0.2, fr - 0.28, 0.02).rotX(90);
        g.lathe({ profile: [[0.19, 0], [0.19, 0.04], [0.14, 0.05], [0.13, 0.02], [0.08, 0.04], [0.07, 0.07], [0, 0.08]], segments: 9, capBottom: false });
        g.pop();
      }
    });
    for (let i = 0; i < belt.length - 2; i++) run(belt[i], belt[i + 1]);
  }
  // the low roof: a slope all round to a level ridge, higher over the front
  g.mat(M.roof);
  const out = grow(k, belt, 0.78), c = [[50.6, 16.9], [59.6, 14.6]];
  const near = (p) => {
    const dx = c[1][0] - c[0][0], dz = c[1][1] - c[0][1], t = Math.min(1, Math.max(0, ((p[0] - c[0][0]) * dx + (p[1] - c[0][1]) * dz) / (dx * dx + dz * dz)));
    return [c[0][0] + dx * t, L.ridge, c[0][1] + dz * t];
  };
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    upQuad(g, [a[0], fr + 0.31, a[1]], [b[0], fr + 0.31, b[1]], near(b), near(a));
  }
}

/** The portal of the passage: an arch between pairs of columns under a broken pediment with the painted arms. */
function portal(g, M, x, w, deep) {
  const spring = 2.75, r = w / 2, hw = r + 1.62, col = 3.75;
  g.push().at(x, 0, 0);
  const holes = [{ x: 0, y: 0, w, h: spring + r * 0.92, head: 'segment', rise: r * 0.92 }];
  g.mat(M.wall).wallOpenings({ x0: -hw, y0: -0.02, w: 2 * hw, h: 4.8, holes, depth: deep, z: 0.3 });
  for (const s of [-1, 1]) {
    const p = [[s * hw, 0, 0], [s * hw, 0, 0.3], [s * hw, 4.8, 0.3], [s * hw, 4.8, 0]];
    g.mat(M.wall).face(s < 0 ? p : p.reverse());
  }
  if (!g.far) {
    g.mat(M.trim);
    const arch = Array.from({ length: 13 }, (_, i, t = -1 + i / 6) => [t * r, spring + r * 0.92 * Math.sqrt(1 - t * t)]);
    g.sweepV({ path: [[-r, 0], ...arch, [r, 0]], z: 0.3, profile: [[0, 0], [0.06, 0], [0.08, 0.1], [0.12, 0.16], [0.12, 0.26], [0, 0.28]] });
    for (const s of [-1, 1]) {
      for (const q of [0.62, 1.22]) {
        g.mat(M.trim).column({ order: 'ionic', d: 0.36, h: col, x: s * (r + q), y: 0, z: 0.62, flutes: 0 });
      }
      g.mat(M.trim).box({ w: 1.36, h: 0.3, d: 0.75, x: s * (r + 0.92), y: 0, z: 0.55 });
      g.entablature({ path: [[s * (r + 0.92) - 0.62, 0.3], [s * (r + 0.92) - 0.62, 0.86], [s * (r + 0.92) + 0.62, 0.86], [s * (r + 0.92) + 0.62, 0.3]], y: col, h: 0.98, order: 'ionic', proj: 0.24, caps: false });
      g.box({ w: 1.24, h: 0.96, d: 0.5, x: s * (r + 0.92), y: col, z: 0.6 });
      g.box({ w: 1.7, h: 0.08, d: 0.85, x: s * (r + 0.92), y: col + 0.96, z: 0.62 });
    }
  }
  // the gable: a raised shield-shaped field with a bow on top and scrolls down to the entablature
  const n = g.seg(12, 6, 3), bow = Array.from({ length: n + 1 }, (_, i, t = -1 + (2 * i) / n) => [t * 1.35, 6.35 + 0.95 * Math.sqrt(1 - t * t * 0.82)]);
  const line = [[-hw + 0.2, 4.8], [-2.2, 5.05], [-1.75, 5.5], [-1.5, 6.1], ...bow, [1.5, 6.1], [1.75, 5.5], [2.2, 5.05], [hw - 0.2, 4.8]];
  g.mat(M.wall).extrude({ pts: line.slice().reverse(), z0: -0.1, z1: 0.34, back: true });
  if (!g.far) {
    g.mat(M.trim).sweepV({ path: line.slice(3, -3), z: 0.34, profile: [[0, -0.1], [0.1, -0.06], [0.14, 0.06], [0.34, 0.12], [0.36, 0.26], [-0.4, 0.28]] });
    g.push().at(0, 0, 0.36);
    if (g.near) {
      for (const s of [-1, 1]) {
        stroke(g, scroll(s * 2.0, 5.42, 0.34, s < 0 ? 0 : 180, s * -1.3, 12), 0.2, 0.2);
        stroke(g, [[s * 2.6, 4.9], [s * 2.2, 5.05], [s * 1.7, 5.4], [s * 1.42, 6.0], [s * 1.3, 6.5]], 0.22, 0.18);
        for (const [x0, y0, a] of [[0.7, 5.1, 20], [0.95, 5.55, 50], [0.95, 6.1, 80], [0.6, 6.5, 100]]) leaf(g, s * x0, y0, 0.5, s < 0 ? 180 - a : a, s * 40, 0.22, 0.14, 3);
        stroke(g, scroll(s * 0.72, 5.05, 0.22, s < 0 ? 0 : 180, s * 1.2, 10), 0.11, 0.12);
      }
      g.push().at(0, 5.75, 0).scale(0.46, 0.6, 0.14).mat(M.arms).ball({ r: 1, segments: 14, rings: 6 }).pop();
      g.mat(M.gold);
      const ring = Array.from({ length: 17 }, (_, i, a = (i / 16) * 2 * Math.PI) => [0.52 * Math.sin(a), 5.75 + 0.66 * Math.cos(a)]);
      stroke(g, ring, 0.14, 0.14);
      stroke(g, [[-0.22, 5.75], [0.22, 5.75]], 0.09, 0.19);
      stroke(g, [[0, 5.5], [0, 6.05]], 0.09, 0.19);
      for (const a of [40, 65, 90, 115, 140]) leaf(g, Math.cos((a * Math.PI) / 180) * 0.16, 6.4, 0.34, a, 0, 0.13, 0.12, 2);
      g.mat(M.trim);
    } else g.push().at(0, 5.75, 0).scale(0.6, 0.7, 0.12).mat(M.arms).ball({ r: 1, segments: 7, rings: 3 }).pop();
    g.pop();
  }
  g.pop();
}

/** The low northern range: pairs of pilasters, windows in rustic, the portal; behind it plain walls and hipped roofs. */
function range(g, k, M, W) {
  const R = RANGE, a = R.front[0], b = R.front[2], L = len(a, b), gx = a[1] - R.gate.z, hw = R.gate.w / 2 + 1.62, E = R.eave;
  const deep = 7.1 + 0.3;
  onRun(g, a, b, () => {
    const pil = g.far ? null : g.part((p) => {
      for (const q of [-0.27, 0.27]) p.mat(M.trim).pilaster({ order: 'ionic', w: 0.34, proj: 0.12, x: q, y: 0.55, h: 3.1 });
      p.mat(M.trim).box({ w: 1.06, h: 0.55, d: 0.22, z: 0.11, open: 'kb' });
      p.box({ w: 1.0, h: 0.5, d: 0.16, y: 3.65, z: 0.08, open: 'k' });
    });
    for (const [x0, x1, n] of [[0, gx - hw, 8], [gx + hw, L, 5]]) {
      const step = (x1 - x0) / n;
      if (g.far) {
        g.mat(M.plain).quad([x0, 0, 0], [x1, 0, 0], [x1, E, 0], [x0, E, 0], [[0, 0], [n, 0], [n, 1], [0, 1]]);
        continue;
      }
      const xs = Array.from({ length: n }, (_, i) => x0 + (i + 0.5) * step), o = { w: 1.05, y: 1.05, h: 1.9, head: 'segment', rise: 0.1 };
      g.mat(M.rustic).wallOpenings({ x0, y0: -0.4, w: x1 - x0, h: E + 0.4, holes: g.near ? xs.map((x) => ({ ...o, x })) : [] });
      for (const x of xs) casement(g.mat(M.trim), { ...o, x, frameMat: M.frame, trimMat: M.trim, reveal: 0.22, frame: 0.07, lit: 0.3, surround: { type: 'architrave', w: 0.16, proj: 0.07 } });
      for (let i = 0; i <= n; i++) g.put(pil, Math.min(x1 - 0.55, Math.max(x0 + 0.55, x0 + i * step)), 0, 0);
      g.mat(M.trim).sweep({ path: [[x0, 0], [x1, 0]], y: E - 0.62, profile: [[0, 0], [0.05, 0.02], [0.05, 0.2], [0.2, 0.3], [0.34, 0.42], [0.36, 0.6], [0, 0.62]] });
    }
    portal(g, M, gx, R.gate.w, deep);
  });
  // the other mouth of the passage, a plain arch
  onRun(g, RING[49], RING[50], (l) => {
    const x = 2.8, sp = 2.75, r = R.gate.w / 2;
    g.mat(M.wall).wallOpenings({ x0: 0, y0: -0.4, w: l, h: E + 0.4, holes: [{ x, y: -0.4, w: R.gate.w, h: sp + 0.4 + r * 0.92, head: 'segment', rise: r * 0.92 }], depth: 0.05, z: 0 });
    if (!g.far) g.mat(M.trim).sweep({ path: [[0, 0], [l, 0]], y: E - 0.4, profile: [[0, 0], [0.2, 0.2], [0.3, 0.38], [0, 0.4]] });
  });
  const rows = [[1.05, 1.9]], low = [[52, 0], [51, 52], [50, 51], [48, 49], [47, 48], [46, 47], [36, 37], [37, 38], [38, 39], [39, 40]];
  for (const [i, j] of low) {
    plainWall(g, M, W, RING[i], RING[j], { rows, eave: E, w: 1.05, pitch: 3.4 });
  }
  // the higher house behind: two storeys with a gable roof
  const two = [[1.05, 1.8], [4.6, 1.7]];
  for (const [i, j] of [[40, 41], [41, 42], [42, 43], [43, 44], [44, 45], [45, 46]]) plainWall(g, M, W, RING[i], RING[j], { rows: two, eave: 7.6, pitch: 3.2 });
  g.mat(M.wall).quad([-67.4, E - 0.2, -34.06], [-67.4, E - 0.2, -13.7], [-67.4, 7.6, -13.7], [-67.4, 7.6, -34.06]);
  g.mat(M.wall).quad([-67.4, E - 0.2, -13.7], [-67.4, E - 0.2, -34.06], [-67.4, 7.6, -34.06], [-67.4, 7.6, -13.7]);
  g.mat(M.roof);
  const H = (ring, hip, y = E, up = R.ridge) => hip4(g, k, ring, y, up, hip, 0.32);
  H([[-48.8, 31.46], [-48.4, 7.78], [-65, 7.75], [-64.76, 31.41]], 6.5);
  H([[-55.6, 7.6], [-48.3, 7.6], [-48.3, -0.6], [-55.6, -0.6]], 2.5, E + 0.12, 6.1);
  H([[-48.25, -0.6], [-48.25, -33.9], [-67.3, -33.9], [-64.1, -0.6]], 7);
  g.quad([-48.25, E - 0.05, -20.3], [-44.6, E - 0.05, -20.3], [-44.6, E - 0.05, -33.7], [-48.25, E - 0.05, -33.7]);
  H([[-53.9, -33.8], [-49.03, -33.8], [-49.03, -41.8], [-53.9, -41.7]], 2.2, E, 5.7);
  H([[-82.63, -13.73], [-67.4, -13.7], [-67.4, -34.06], [-83.03, -34.13]], 0.4, 7.6, 9.8);
  H([[-78.49, -3.93], [-67.63, -3.88], [-67.81, -14.2], [-78.86, -14.2]], 3.4, 7.6, 9.4);
  if (!g.far) {
    g.mat(M.chimney);
    for (const [x, z] of [[-57, 24], [-57, 14], [-56, -9], [-56, -24]]) g.box({ w: 1.1, h: 1.9, d: 0.7, x, y: R.ridge - 0.6, z, open: 'b' });
  }
}

function link(g, k, M, W) {
  const R = LINK.ring;
  for (const [i, j] of [[2, 3], [4, 0]]) plainWall(g, M, W, R[i], R[j], { rows: [[1.1, 1.9]], eave: LINK.eave, pitch: 3.4 });
  g.mat(M.roof);
  hip4(g, k, [[59, 9.5], [60.06, -14.84], [53.11, -14.84], [53.17, 10.4]], LINK.eave, LINK.ridge, 2, 0.3);
}

/** The café: a low pavilion of dark wood and glass with an awning. */
function cafe(g, k, M) {
  const R = CAFE.ring, h = CAFE.h;
  for (let i = 0; i < 3; i++) {
    onRun(g, R[i], R[i + 1], (l) => {
      g.mat(M.cafe);
      if (g.far) return void g.quad([0, 0, 0], [l, 0, 0], [l, h, 0], [0, h, 0]);
      const n = Math.max(1, Math.round(l / 1.7)), s = l / n, holes = Array.from({ length: n }, (_, j) => ({ x: (j + 0.5) * s, y: 0.65, w: s - 0.3, h: 2.0 }));
      g.wallOpenings({ x0: 0, y0: -0.4, w: l, h: h + 0.4, holes: g.near && i < 2 ? holes : [] });
      if (i < 2) for (const o of holes) g.window({ ...o, frameMat: M.woodDark, trimMat: M.woodDark, reveal: 0.1, frame: 0.06, bars: [1, 2], sill: false, lit: 1, glass: 'shop', surround: false });
      if (i < 2) {
        g.mat(M.awning);
        g.quad([0.1, 2.65, 1.1], [l - 0.1, 2.65, 1.1], [l - 0.1, 3.1, 0.02], [0.1, 3.1, 0.02]);
        g.quad([l - 0.1, 2.64, 1.1], [0.1, 2.64, 1.1], [0.1, 3.09, 0.02], [l - 0.1, 3.09, 0.02]);
        g.quad([0.1, 2.45, 1.1], [l - 0.1, 2.45, 1.1], [l - 0.1, 2.65, 1.1], [0.1, 2.65, 1.1]);
      }
    });
  }
  g.mat(M.metal).face(R.map(([x, z]) => [x, h, z]), { concave: true });
  if (!g.far) g.mat(M.cafe).sweep({ path: R.slice(0, 4), y: h - 0.22, profile: [[0, 0], [0.12, 0], [0.12, 0.26], [-0.1, 0.26]] });
}

export function service(g, k, M) {
  const W = g.far ? null : windowKit(g, M);
  gardenWing(g, k, M, W);
  link(g, k, M, W);
  lodge(g, k, M, W);
  range(g, k, M, W);
  cafe(g, k, M);
}
