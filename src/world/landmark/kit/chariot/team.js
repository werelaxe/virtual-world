/**
 * The team of a chariot: horses abreast, each with its own place, turn and pose, in the harness of the antique
 * quadriga as the sculptors of the 1820s and 30s drew it: a broad strap round the root of the neck and another
 * round the breast that meet at a boss, a girth, a bridle and reins that run back to one point (the charioteer's
 * hand or the rim of the car).
 *
 * `drawTeam` draws in the frame of the group (origin under the middle of the team, +z the way it drives, +x the
 * viewer's right when he stands in front of it) and returns, for every horse, the key points of the horse kit in
 * its own frame (`K`) and `to(p)`, which carries a point of that frame into the frame of the group.
 */
import { Finish, DEG, norm, sub, madd, blob, ribbon, tube } from '../beast/mesh.js';
import { horse } from '../horse/api.js';

/** A strap laid on the horse: `path` = `[[u, angle], ...]` stations of `K.surface`, `w` wide and `th` thick (h). */
function strap(g, F, K, path, w, th, n, off = 0.006) {
  const h = K.h, pts = [], outs = [];
  const m = path.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)), f = t - k;
    // a smooth course through the stations
    const at = (j) => path[Math.max(0, Math.min(m, j))];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
    const u = cr(at(k - 1)[0], at(k)[0], at(k + 1)[0], at(k + 2)[0]), a = cr(at(k - 1)[1], at(k)[1], at(k + 1)[1], at(k + 2)[1]);
    const p = K.surface(u, a, off), q = K.surface(u, a, off + 0.04);
    pts.push(p);
    outs.push(norm(sub(q, p), [0, 1, 0]));
  }
  ribbon(g, F, pts, outs, { w: () => w * h, th: () => th * h, strands: 1, sink: 1.2, cav: 0.05 });
  return pts;
}

/**
 * The harness of one horse, drawn in its frame. `o`: `neck` (the strap round the root of the neck), `breast` (the
 * band round the breast), `girth`, `boss` (radius of the medallion on the breast, h; 0 = none), `w` (width of the
 * straps, h), `n` (steps along a strap).
 */
export function harness(g, F, K, o = {}) {
  const w = o.w || 0.042, th = o.th || 0.011, n = o.n || 14, h = K.h;
  if (o.neck !== false) for (const s of [1, -1]) strap(g, F, K, [[11.7, 0], [12.1, s * 38], [12.75, s * 80], [13.25, s * 125], [13.35, s * 180]], w, th, n);
  if (o.breast !== false) for (const s of [1, -1]) strap(g, F, K, [[9.75, s * 92], [10.9, s * 96], [12.2, s * 112], [13.0, s * 140], [13.35, s * 180]], w, th, n);
  if (o.girth !== false) strap(g, F, K, [[9.8, -180], [9.8, -120], [9.75, -60], [9.75, 0], [9.75, 60], [9.8, 120], [9.8, 180]], w, th, n * 2);
  if (o.boss !== 0) {
    const c = K.surface(13.35, 180, 0.012), d = norm(sub(K.surface(13.35, 180, 0.06), c));
    const r = (o.boss || 0.034) * h;
    const x = norm([d[2], 0, -d[0]], [1, 0, 0]);
    const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
    blob(g, F, c, [r, r, r * 0.55], { seg: 8, rings: 5, axes: [x, y, d] });
  }
}

/** A strap or a cable hanging between two points of the group: `sag` in metres. */
export function cable(g, F, a, b, sag, r, o = {}) {
  const n = o.n || 6, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  tube(g, F, pts, pts.map((_, i) => [i, r, (o.flat || 1) * r]), { seg: o.seg || 4, ref: [0, 1, 0.01], cav: () => 0.1 });
}

/** The change of frame of one horse: `{ x, y, z, yaw, mirror }` → a function from its frame into the group's. */
export function placeOf(q) {
  const a = (q.yaw || 0) * DEG, c = Math.cos(a), s = Math.sin(a), m = q.mirror ? -1 : 1;
  return (p) => {
    const x = p[0] * m;
    return [x * c + p[2] * s + (q.x || 0), p[1] + (q.y || 0), -x * s + p[2] * c + (q.z || 0)];
  };
}

/**
 * Draw the horses. `o`:
 * - `h`: height at the withers;
 * - `horses`: `[{ x, z, y, yaw, mirror, ...options of horse }]`: the place of the horse's origin (the middle of its
 *   standing base) in the frame of the group, `yaw` (degrees, + turns it to the viewer's right), `mirror` (the same
 *   horse in a mirror: the other hand of a symmetrical group);
 * - `common`: horse options shared by all of them (`build`, `mane`, `tail`, `detail`, `tack`);
 * - `harness`: options of `harness`, or `false`.
 */
export function drawTeam(g, o) {
  const out = [];
  o.horses.forEach((q, i) => {
    const { x, y, z, yaw, mirror, harness: own, ...rest } = q;
    g.push().at(x || 0, y || 0, z || 0).rotY(yaw || 0);
    if (mirror) g.mirrorX();
    const K = horse(g, { h: o.h, seed: 11 + i * 7, ...o.common, ...rest });
    const hz = own === undefined ? o.harness : own;
    if (hz !== false && g.near) harness(g, new Finish(g, o.h * 1.5), K, { n: rest.detail === 'high' || (o.common || {}).detail === 'high' ? 18 : 12, ...hz });
    g.pop();
    out.push({ K, to: placeOf(q), q });
  });
  return out;
}
