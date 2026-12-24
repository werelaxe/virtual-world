/**
 * Pieces of the brick churches "in the Russian style" of 1890–1910 (used by the Resurrection at the Warsaw Station):
 * corbelled cornices, drums with colonnettes and kokoshniks, onion turrets, ropes of bosses round windows and
 * crosses laid in the wall. Everything is drawn in the frame of the caller. Pure, worker-safe.
 *
 * `M` needs: brick, trim, field (sunk faces), glass, frame, dome, gold.
 */
import { onRun } from '../south-west/common.js';
import { kokRing, kubyshka, nalichnik } from '../nevsky/russian.js';

/** A corbelled brick cornice along a plan path: steps, and near a row of blocks under them. `h` high from `y`, `proj` out. */
export function corbel(g, M, o) {
  const { path, closed = false, y, h = 1, proj = 0.5, step = 0.62, mat = M.brick, trim = M.trim } = o;
  g.mat(mat).sweep({ path, closed, y, profile: g.far ? [[0, 0], [proj, h * 0.8], [0, h]] : [[0, 0], [0.08, 0], [0.08, h * 0.18], [proj * 0.55, h * 0.55], [proj * 0.55, h * 0.72], [0, h * 0.72]], caps: !closed });
  if (g.far) return;
  g.mat(trim).sweep({ path, closed, y: y + h * 0.7, profile: [[0, 0], [proj * 0.75, 0], [proj, h * 0.12], [proj, h * 0.26], [0, h * 0.3]], caps: !closed });
  if (!g.near) return;
  const block = g.part((p) => p.mat(trim).box({ w: 0.26, h: h * 0.36, d: proj * 0.62, z: proj * 0.31 + 0.02, open: 'kt' }));
  const n = path.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) onRun(g, path[i], path[(i + 1) % n], (l) => { const c = Math.max(1, Math.round(l / step)); for (let j = 0; j < c; j++) g.put(block, ((j + 0.5) * l) / c, y + h * 0.34, 0); });
}

/** Ring of `n` plan points at radius `r`, one side towards +z. */
export function ringOf(r, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = ((i - 0.5) / n) * 2 * Math.PI; out.push([r * Math.sin(a), r * Math.cos(a)]); }
  return out;
}

/**
 * The surround of an arched opening: a flat band with a raised rim, near with a rope of small cubes along jambs and head, `step`
 * apart (0 = none). Narrow openings have no band at mid.
 */
export function rope(g, k, M, o) {
  if (g.far || (g.mid && o.w < 1.7)) return;
  const { x = 0, y, w, h, z = 0, band = 0.42, mat = M.trim, step = 0.52 } = o, r = w / 2, ys = y + h - r, n = g.seg(14, 8);
  const path = [[x - r, y]];
  for (const p of k.archPoints(w, r, n)) path.push([x + p[0], ys + p[1]]);
  path.push([x + r, y]);
  g.mat(mat).sweepV({ path, profile: [[0, 0], [0.12, 0], [0.12, band * 0.4], [0.03, band * 0.45], [0.03, band]], z, caps: true });
  if (!g.near || !step) return;
  const boss = g.part((p) => p.mat(mat).box({ w: 0.27, h: 0.27, d: 0.16, y: -0.13, z: 0.08, open: 'k' }));
  const q = r + band * 0.78, len = Math.PI * q, a = Math.round(len / step);
  for (let i = 0; i <= a; i++) { const t = (Math.PI * i) / a; g.push().at(x + q * Math.cos(t), ys + q * Math.sin(t), z).rotZ((t * 180) / Math.PI - 90).put(boss); g.pop(); }
  for (let yy = ys - step; yy > y; yy -= step) for (const s of [-1, 1]) g.put(boss, x + s * q, yy, z);
}

/** An eight-pointed cross sunk in the brick: dark faces on the wall, `h` high from `y`. */
export function wallCross(g, M, x, y, z, h) {
  if (g.far) return;
  const t = h * 0.055, bar = (w, yy, d = 0) => g.quad([x - w, yy - t + d, z + 0.02], [x + w, yy - t - d, z + 0.02], [x + w, yy + t - d, z + 0.02], [x - w, yy + t + d, z + 0.02]);
  g.mat(M.dark);
  g.quad([x - t, y, z + 0.02], [x + t, y, z + 0.02], [x + t, y + h, z + 0.02], [x - t, y + h, z + 0.02]);
  bar(h * 0.27, y + h * 0.68);
  bar(h * 0.13, y + h * 0.87);
  bar(h * 0.18, y + h * 0.25, h * 0.05);
}

/**
 * A round drum with an arcade: wall of radius `r` from `y` to `y + h`, `n` arched windows (`w`, `wh`, sill `sill` over the foot),
 * colonnettes between them carrying `rows` rings of round-headed kokoshniks (`kh` high), a corbelled cornice on top.
 */
export function arcadeDrum(g, k, M, o) {
  const { r, y, h, n = 8, w, wh, sill, rows = 1, kh = 1.2, x = 0, z = 0, open = false, sides = 0, small = false } = o, seg = sides || (small ? g.seg(24, 12, 6) : g.seg(36, 20, 9));
  g.push().at(x, 0, z);
  g.mat(M.brick).lathe({ profile: g.far ? [[r, y], [r, y + h]] : [[r + 0.25, y], [r + 0.25, y + 0.35], [r, y + 0.5], [r, y + h]], segments: seg, ...(sides ? { sides } : {}) });
  const face = sides ? r * Math.cos(Math.PI / sides) : r;
  if (!g.far) {
    const one = g.part((p) => {
      if (open || (small && !p.near)) { p.mat(open ? M.dark : M.glass).face(k.openingOutline({ x: 0, y: y + sill, w, h: wh, head: 'round' }, p.seg(8, 5)).map((q) => [q[0], q[1], 0.03])); }
      else nalichnik(p, k, { w, h: wh, y: y + sill, z: 0, frame: Math.max(0.09, w * 0.12), proj: 0.1, hood: false, cols: false, sill: false, lit: 0.5, mats: { trim: M.trim, glass: M.glass } });
      rope(p, k, M, { y: y + sill, w: w + (open ? 0 : 0.24), h: wh + (open ? 0 : 0.12), z: 0.02, band: 0.26, step: 0 });
      if (p.near) {
        const c = (Math.PI * r) / n;
        p.mat(M.trim).box({ w: 2 * c, h: 0.16, d: 0.2, y: y + sill - 0.2, z: 0.02 });
      }
    });
    const post = (small && !g.near) ? null : g.part((p) => { p.mat(M.trim); kubyshka(p, { y: y + sill, z: 0.1, h: wh - w / 2, r: Math.min(0.16, w * 0.14) }); });
    for (let i = 0; i < n; i++) {
      g.push().rotY((i * 360) / n).at(0, 0, face).put(one).pop();
      if (post) g.push().rotY(((i + 0.5) * 360) / n).at(0, 0, sides ? r - 0.05 : r).put(post).pop();
    }
  } else if (r > 1) { g.mat(M.glass); for (let i = 0; i < n; i++) g.push().rotY((i * 360) / n).quad([-w / 2, y + sill, face + 0.05], [w / 2, y + sill, face + 0.05], [w / 2, y + sill + wh, face + 0.05], [-w / 2, y + sill + wh, face + 0.05]).pop(); }
  if (!g.far) for (let j = 0; j < rows; j++) kokRing(g, k, { r: r + (g.near ? 0.3 : 0.16), n: n + (rows > 1 ? n : 0), h: kh, y: y + sill + wh + 0.25 + j * kh * 0.72, mat: M.trim, fieldMat: M.field, type: 'round', rows: 1 });
  if (!((small || sides) && g.far)) corbel(g, M, { path: ringOf(r, sides || (small ? g.seg(20, 10) : g.seg(32, 16, 8))), closed: true, y: y + h - 0.9, h: 0.9, proj: 0.38, step: 0.5 });
  g.mat(M.dome).lathe({ profile: [...(small && g.far ? [] : [[r - 0.1, y + h - 0.03]]), [r + (small && g.far ? 0.1 : 0.4), y + h - 0.02], [r * 0.7, y + h + 0.1]], segments: sides || (small ? g.seg(20, 10, 6) : g.seg(28, 14, 8)), ...(sides ? { sides } : {}) });
  g.pop();
  return y + h;
}

/** A corner turret: kokoshniks round its foot, a slim drum with arches, an onion and a cross. Returns the top of the cross. */
export function turret(g, k, M, o) {
  const { x, z, y, r = 1.6, base = r * 1.45, foot = 2.2, h = 4.4, n = 8, onionR = r * 0.95, onionH = 4.8, bulge = 1.55, crossH = 1.8 } = o;
  g.push().at(x, 0, z);
  g.mat(M.brick).lathe({ profile: [[base, y - 0.6], ...(g.far ? [] : [[base, y + foot * 0.45]]), [r + (g.far ? 0 : 0.3), y + foot], ...(g.far ? [] : [[r, y + foot]])], segments: g.seg(16, 8, 6) });
  if (!g.far) kokRing(g, k, { r: base + (g.near ? 0.24 : 0.05), n: 8, h: foot * 0.95, y: y - 0.1, mat: M.trim, fieldMat: M.field, rows: g.near ? 2 : 1 });
  const top = arcadeDrum(g, k, M, { r, y: y + foot, h, n: g.far ? 6 : n, w: r * 0.4, wh: h * 0.55, sill: h * 0.13, rows: 1, kh: h * 0.16, small: true });
  const d = g.mat(M.dome).dome({ type: 'onion', r: onionR, h: onionH, bulge, y: top, segments: g.seg(24, 12, 7), rings: g.seg(12, 7, 3), ribs: g.near ? 12 : 0, ribW: 0.035, ribMat: M.rib });
  let t = d.top;
  if (crossH) { g.mat(M.gold).cross({ type: 'orthodox', h: crossH, y: t - 0.1, thick: g.far ? 0.12 : 0.07, ...(g.far ? { ball: 0 } : {}) }); t += crossH; }
  g.pop();
  return t;
}
