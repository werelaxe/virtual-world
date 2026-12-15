/**
 * Shared pieces of the south-west ensemble (Kolomna, the Fontanka and the small bridges): the Nikolsky
 * cathedral and its bell tower, Trinity (Izmailovsky) cathedral, the Mariinsky, New Holland, the sculpture of
 * the chain bridges. Pure and DOM-free like every model file: they run in the landmark workers.
 *
 * Everything here draws into the current frame of the `Geo` and in its current material unless a material is
 * passed; sizes in metres.
 */

import { M } from '../../mats.js';

const DEG = Math.PI / 180;

/**
 * A wrought-iron railing (balconies, porches, garden fences) along local x from `x0` to `x1` in the plane
 * `z`, its foot at `y`, `h` high. Near: bottom rail, handrail, posts, upright bars and a frieze of C-scrolls
 * under the handrail (the "patterned" Baroque railing); mid: rails and sparse bars; far: nothing.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{x0?: number, x1: number, y?: number, z?: number, h?: number, mat?: Object, scrolls?: boolean}} o
 */
export function ironRail(g, o) {
  if (g.far) return;
  const x0 = o.x0 || 0, x1 = o.x1, y = o.y || 0, z = o.z || 0, h = o.h || 1.05;
  const len = x1 - x0;
  if (len <= 0.05) return;
  g.push();
  if (o.mat) g.mat(o.mat);
  const t = 0.05;
  // handrail and bottom rail
  g.box({ w: len, h: 0.06, d: 0.08, x: (x0 + x1) / 2, y: y + h - 0.06, z });
  g.box({ w: len, h: 0.05, d: 0.05, x: (x0 + x1) / 2, y: y + 0.06, z });
  if (g.mid) {
    const n = Math.max(1, Math.round(len / 0.45));
    for (let i = 0; i <= n; i++) g.box({ w: 0.04, h: h - 0.12, d: 0.04, x: x0 + (len * i) / n, y: y + 0.06, z, open: 'tb' });
    g.pop();
    return;
  }
  // posts every ~1.6 m, bars between them every 0.13 m, a scroll frieze below the handrail
  const posts = Math.max(1, Math.round(len / 1.6));
  const pw = len / posts;
  const bar = g.part((p) => p.box({ w: 0.022, h: h * 0.62, d: 0.022, y: 0, open: 'tb' }));
  const post = g.part((p) => {
    p.box({ w: 0.07, h: h - 0.06, d: 0.07, open: 'b' });
    p.ball({ r: 0.05, y: h + 0.01, segments: 6, rings: 3 });
  });
  const scroll = o.scrolls === false ? null : g.part((p) => {
    // a pair of C-scrolls back to back, in the plane of the railing
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 7; i++) {
        const a = (200 - i * 32) * DEG;
        const r = 0.1 - i * 0.008;
        pts.push([s * (0.1 + Math.cos(a) * r * -1), Math.sin(a) * r, 0]);
      }
      p.tube({ path: pts, r: 0.012, segments: 3 });
    }
  });
  for (let i = 0; i <= posts; i++) g.put(post, x0 + i * pw, y, z);
  const bars = Math.max(2, Math.round(pw / 0.13));
  for (let i = 0; i < posts; i++) {
    for (let j = 1; j < bars; j++) g.put(bar, x0 + i * pw + (pw * j) / bars, y + 0.11, z);
    if (scroll) {
      const ns = Math.max(1, Math.round(pw / 0.44));
      for (let j = 0; j < ns; j++) g.put(scroll, x0 + i * pw + (pw * (j + 0.5)) / ns, y + h * 0.82, z);
    }
  }
  g.box({ w: len, h: t * 0.6, d: 0.04, x: (x0 + x1) / 2, y: y + h * 0.7, z });
  g.pop();
}

/**
 * A cherub head with two little wings, the Elizabethan Baroque keystone ornament: `s` = width of the wings.
 * Faces +z, centred on `x, y, z`.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{s?: number, x?: number, y?: number, z?: number}} o
 */
export function cherub(g, o = {}) {
  if (g.far) return;
  const s = o.s || 0.8;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  g.ball({ r: s * 0.2, z: s * 0.08, segments: g.seg(8, 5), rings: g.seg(5, 3) });
  if (g.near) {
    for (const sx of [-1, 1]) {
      g.push().at(sx * s * 0.3, s * 0.02, 0).rotZ(sx * -18).scale(1, 0.55, 0.22);
      g.ball({ r: s * 0.24, segments: 7, rings: 4 });
      g.pop();
    }
  }
  g.pop();
}

/**
 * A Baroque cartouche: an oval shield in a scrolled frame, `w` wide and `h` high, centred on `x, y` in the
 * plane `z`, in the current material; `fill` = material of the oval field (gilding).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{w?: number, h?: number, x?: number, y?: number, z?: number, fill?: Object}} o
 */
export function cartouche(g, o = {}) {
  if (g.far) return;
  const w = o.w || 1.4, h = o.h || 1.8;
  g.push().at(o.x || 0, o.y || 0, o.z || 0);
  const frame = g.cur.slice();
  g.push().scale(w / 2, h / 2, 0.18);
  g.ball({ r: 1, segments: g.seg(14, 8), rings: g.seg(6, 4) });
  g.pop();
  if (g.near) {
    // scrolls at the four corners and a shell on top
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        g.push().at(sx * w * 0.42, sy * h * 0.36, 0.06).rotX(90);
        g.torus({ R: w * 0.12, r: w * 0.035, segments: 8, tube: 4 });
        g.pop();
      }
    }
    g.push().at(0, h * 0.5, 0.04).scale(1, 0.7, 0.4);
    g.ball({ r: w * 0.22, segments: 10, rings: 4 });
    g.pop();
  }
  if (o.fill) {
    g.mat(o.fill);
    g.push().at(0, 0, 0.1).scale(w * 0.32, h * 0.34, 0.1);
    g.ball({ r: 1, segments: g.seg(12, 8), rings: g.seg(5, 3) });
    g.pop();
    g.cur = frame.slice();
  }
  g.pop();
}

/**
 * A run of a closed plan path in its own frame: x along the wall from `a`, z outwards. Calls `fn(len)`.
 * @param {import('../../kit/geo.js').Geo} g
 */
export function onRun(g, a, b, fn) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const deg = Math.atan2(-dz, dx) / DEG;
  g.push().at(a[0], 0, a[1]).rotY(deg);
  try {
    fn(len);
  } finally {
    g.pop();
  }
}

/** Rotate a plan point `[x, z]` by `deg` about the origin the way `rotY` does (+z towards +x). */
export function rot(p, deg) {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c];
}

/** Points on a circle in plan, counter-clockwise seen from above is NOT the kit order: this is the kit order. */
export function circle(r, n, x = 0, z = 0, start = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (start + (i * 360) / n) * DEG;
    out.push([x + r * Math.sin(a), z + r * Math.cos(a)]);
  }
  return out;
}

/**
 * A Baroque gilded dome group: the bulbous dome, a small lantern drum, a little onion and the cross.
 * Stands on `y` (absolute) at `x, z`; returns the absolute y of the top of the cross.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{r: number, h: number, y: number, x?: number, z?: number, lantern: {r: number, h: number},
 *   onion: {r: number, h: number}, cross: number, gold: Object, ribGold?: Object, lanternMat: Object,
 *   trimMat: Object, lanternWindows?: number}} o
 */
/** A Latin cross of the far level: two thin open boxes, 16 triangles, standing on its foot at `y` = 0. */
export function farCross(g, h) {
  const t = Math.max(0.08, h * 0.07);
  g.box({ w: t, h, d: t, open: 'bt' });
  g.box({ w: h * 0.55, h: t, d: t, y: h * 0.66, open: 'lr' });
}

export function baroqueCupola(g, o) {
  const x = o.x || 0, z = o.z || 0;
  g.push().at(x, 0, z);
  g.flood(1.6);
  g.mat(o.ribGold || o.gold);
  const d = g.dome({ type: 'baroque', r: o.r, h: o.h, y: o.y, top: o.lantern.r * 0.9, segments: g.seg(32, 16, 8), rings: g.seg(12, 7, 4) });
  // the lantern: a little drum with round-headed windows
  const L = o.lantern;
  g.flood(1.1);
  g.mat(o.lanternMat);
  const ly = d.top;
  g.lathe({ profile: [[L.r, 0], [L.r, L.h]], y: ly, segments: g.seg(12, 8, 6) });
  if (!g.far) {
    const nw = o.lanternWindows || 4;
    g.mat(M.glass);
    for (let i = 0; i < nw; i++) {
      g.push().rotY((i * 360) / nw + 45);
      const ww = Math.min(L.r * 0.7, (2 * Math.PI * L.r) / nw * 0.4), wh = L.h * 0.55;
      g.quad([-ww / 2, ly + L.h * 0.2, L.r + 0.01], [ww / 2, ly + L.h * 0.2, L.r + 0.01], [ww / 2, ly + L.h * 0.2 + wh, L.r + 0.01], [-ww / 2, ly + L.h * 0.2 + wh, L.r + 0.01]);
      g.pop();
    }
  }
  g.mat(o.trimMat);
  if (!g.far) g.lathe({ profile: [[L.r, ly + L.h - 0.02], [L.r * 1.22, ly + L.h + L.h * 0.08], [L.r * 1.22, ly + L.h + L.h * 0.14], [L.r * 0.5, ly + L.h + L.h * 0.16]], segments: g.seg(12, 8) });
  // the little onion and the cross
  g.flood(1.6);
  g.mat(o.gold);
  const on = o.onion;
  const oy = ly + L.h + (g.far ? 0 : L.h * 0.14);
  const od = g.dome({ type: 'onion', r: on.r, h: on.h, y: oy, bulge: 1.55, segments: g.seg(16, 10, 6) });
  g.push().at(0, od.top - 0.05, 0);
  if (g.far) farCross(g, o.cross);
  else g.cross({ h: o.cross, type: 'latin', ball: o.cross * 0.07 });
  g.pop();
  g.flood(1);
  g.pop();
  return od.top - 0.05 + o.cross;
}

/**
 * Gilded stars on a dome in a regular diagonal grid (Trinity-Izmailovsky, by order of Nicholas I): the dome is the
 * ellipsoid of a kit `'hemisphere'` dome `r` wide and `h` high standing on `y` at `x, z`, cut at the radius
 * `top`. Stars `size` metres across, `spacing` metres apart along the rows and between them, every other row
 * shifted by half a step. Near: five-pointed stars; mid: diamonds; far: none.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{r: number, h: number, y: number, x?: number, z?: number, top?: number, size?: number, spacing?: number, mat: Object}} o
 */
export function domeStars(g, o) {
  if (g.far) return;
  const r = o.r, h = o.h, size = o.size || 0.55, sp = o.spacing || 2.2;
  const tTop = o.top > 0 ? Math.acos(Math.min(1, o.top / r)) : Math.PI / 2;
  // arc length along the profile, to space the rows evenly over the surface
  const N = 96;
  const arc = [0];
  for (let i = 1; i <= N; i++) {
    const t0 = ((i - 1) / N) * tTop, t1 = (i / N) * tTop;
    arc.push(arc[i - 1] + Math.hypot(r * (Math.cos(t1) - Math.cos(t0)), h * (Math.sin(t1) - Math.sin(t0))));
  }
  const L = arc[N];
  const rows = Math.max(1, Math.floor((L - sp * 0.6) / sp));
  const R = size / 2, Ri = R * 0.42;
  const star = [];
  if (g.near) for (let i = 0; i < 10; i++) {
    const a = (i * 36 + 90) * DEG, rr = i % 2 ? Ri : R;
    star.push([Math.cos(a) * rr, -Math.sin(a) * rr]);
  }
  else star.push([0, -R], [R * 0.55, 0], [0, R], [-R * 0.55, 0]);
  g.push().at(o.x || 0, o.y, o.z || 0);
  g.mat(o.mat);
  for (let i = 0; i < rows; i++) {
    const s = sp * (0.6 + i);
    let j = 1;
    while (j < N && arc[j] < s) j++;
    const f = (s - arc[j - 1]) / Math.max(1e-6, arc[j] - arc[j - 1]);
    const t = ((j - 1 + f) / N) * tTop;
    const rr = r * Math.cos(t), yy = h * Math.sin(t);
    if (rr < size) break;
    const n = Math.max(3, Math.round((2 * Math.PI * rr) / sp));
    let nr = Math.cos(t) / r, ny = Math.sin(t) / h;
    const nl = Math.hypot(nr, ny);
    nr /= nl;
    ny /= nl;
    for (let k = 0; k < n; k++) {
      const a = ((k + (i % 2 ? 0.5 : 0)) / n) * 2 * Math.PI;
      const sx = Math.sin(a), cz = Math.cos(a);
      // +z radially out, then +y tipped onto the normal: the top point of every star (local -z) points up the dome
      g.push().at(sx * (rr + nr * 0.02), yy + ny * 0.02, cz * (rr + nr * 0.02)).rotY(a / DEG).rotX(Math.atan2(nr, ny) / DEG);
      g.prism({ pts: star, y0: 0, y1: 0.025, sides: false, bottom: false });
      g.pop();
    }
  }
  g.pop();
}
