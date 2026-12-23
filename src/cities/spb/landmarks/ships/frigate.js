/**
 * A three-masted sailing ship in the manner of the eighteenth century, as the restaurants on the Petrograd side have them
 * (life.md 8.5: dark hull with an ochre gun-strake, yellow masts and yards, masts to 35-40 m, the rigging lit with strings
 * of lamps at night). Pure functions over the landmark kit. Frame of ship.js: y = 0 at the water, +z the bow, +x port.
 */
import { shipHull, stations, plating, deckOf, tier, rail, edge, panel, flag, tricolour, gangway, fender, line, anchors } from './ship.js';

const rad = Math.PI / 180;

/** Materials; `c`: paint of the ship `{ hull, strake, rail }`. */
export function frigatePalette(k, c = {}) {
  const { KIND, M, PATTERN } = k;
  const flat = (h, o) => k.mat(KIND.flat, h, o), wood = (h, w = 22) => k.mat(KIND.wood, h, { pattern: PATTERN.planks, param: w });
  return {
    hull: k.mat(KIND.wood, c.hull || '#33251C'), low: k.mat(KIND.wood, c.low || '#211A16'), foot: flat(c.foot || '#6B2A22'),
    strake: k.mat(KIND.wood, c.strake || '#C6913A'), trim: k.mat(KIND.wood, c.trim || '#D9A741'), gilt: M.gold || flat('#C99A3C'),
    port: flat('#1C1A19'), lid: flat(c.lid || '#8A2A22'), deck: wood('#93744F', 14), inner: flat(c.inner || '#8E3A2A'), house: wood(c.house || '#5A3B26', 18),
    pane: M.glass, ring: flat(c.trim || '#D9A741'), mast: k.mat(KIND.wood, '#C49A56'), yard: k.mat(KIND.wood, c.yard || '#B98C48'), black: flat('#1B1917'),
    sail: flat('#E8E1CC'), rope: flat('#241E19'), tar: flat('#1E1A17'), top: k.mat(KIND.wood, '#3A2A1E'), rail: flat(c.rail || '#D9C7A0'),
    lamp: k.mat(KIND.lamp, '#FFD08A'), awning: flat(c.awning || '#EDE4CE'), iron: k.mat(KIND.iron, '#2B2C2E'), plank: M.wood('#8A6A48'), rubber: flat('#17181A'),
    flagW: flat('#F2F2EE'), flagB: flat('#1C3F94'), flagR: flat('#C8242C'), staff: k.mat(KIND.wood, '#C49A56'), wire: k.mat(KIND.iron, '#3A3C3E'),
  };
}

/**
 * @param {Object} o
 * @param {number} o.stern @param {number} o.bow ends of the hull on deck @param {number} o.beam
 * @param {number} o.waist height of the deck amidships over the water (3.4) @param {number[][]} o.masts `[z, height]`, fore first
 * @param {number} [o.strakes] gun strakes, 1 or 2 @param {string} [o.name] @param {number} [o.quay] side of the quay, +1 port
 * @param {number} [o.quayX] its wall, metres from the middle @param {number} [o.quayY] its height
 * @param {{z0: number, z1: number, h: number}} [o.hall] glazed dining hall on the waist deck
 */
export function frigateHull(o) {
  const w = o.waist ?? 3.4;
  return shipHull({
    stern: o.stern, bow: o.bow, beam: o.beam, bowLen: 0.27, bp: 2.5, bq: 1.45, sternLen: 0.2, sp: 2.2, transom: 0.7, rake: 3.2, trake: 1.4, tumble: 0.09, flare: 0.22, sternDraw: 0.34,
    top: (u) => w + 1.5 * Math.max(0, (u - 0.5) / 0.5) ** 2 + 1.9 * Math.max(0, (0.5 - u) / 0.5) ** 2.2,
  });
}

/** The raised decks: `[z0, z1, height over the deck edge]` of the quarterdeck, the poop and the forecastle. */
const raised = (o) => {
  const L = o.bow - o.stern;
  return { quarter: [o.stern, o.stern + L * 0.3, 2.1], fore: [o.stern + L * 0.8, o.bow - L * 0.03, 1.9] };
};

function hull(g, Q, o, H) {
  const us = stations(H, g.seg(8, 3, 2), g.seg(12, 5, 2), g.seg(14, 6, 3));
  const L = H.L, w = o.waist ?? 3.4, two = (o.strakes ?? 2) > 1;
  const top = (u) => H.top(u);
  // the bulwark steps up over the forecastle and over the quarterdeck
  const rise = (u) => 1.15 + (u > 0.8 ? 1.75 * Math.min(1, (u - 0.8) / 0.012) : 0) + (u < 0.3 ? 1.95 * Math.min(1, (0.3 - u) / 0.012) : 0) + (u < 0.17 ? 1.7 * Math.min(1, (0.17 - u) / 0.012) : 0);
  const cuts = g.far ? [] : [0.17, 0.158, 0.3, 0.288, 0.8, 0.812];
  const U = [...us, ...cuts].sort((a, b) => a - b).filter((u, i, a) => !i || u - a[i - 1] > 1e-4);
  const cap = (u) => top(u) + rise(u);
  const S = [[0.16, 0.5], [0.62, 0.92]]; // the strakes, parts of the height between water and deck
  const at = (f) => (u) => 0.5 + (top(u) - 0.5) * f;
  if (g.far) {
    plating(g, H, U, [{ y: cap, mat: Q.hull }, { y: at(0.75), mat: Q.strake }, { y: at(0.4), mat: Q.hull }, { y: () => -0.8 }]);
    deckOf(g, H, U, (u) => top(u) + 0.6, Q.deck);
    return { cap, at, rise };
  }
  const rows = [{ y: cap, mat: Q.hull }, { y: (u) => top(u) + 0.12, mat: Q.hull }];
  rows.push({ y: at(S[1][1]), mat: Q.strake }, { y: at(S[1][0]), mat: Q.low });
  if (two) rows.push({ y: at(S[0][1]), mat: Q.strake }, { y: at(S[0][0]), mat: Q.low });
  rows.push({ y: () => 0.36, mat: Q.foot }, { y: () => -0.9 });
  plating(g, H, U, rows);
  if (g.near) plating(g, H, U, [{ y: cap, mat: Q.inner }, { y: top }], { inside: 0.22 });
  deckOf(g, H, U, top, Q.deck, 0.2);
  // wales and rails along the sides
  const belt = (mat, y, r) => {
    g.mat(mat);
    for (const s of [1, -1]) g.tube({ path: U.map((u) => { const p = H.point(u, y(u)); return [s * (p[0] + 0.03), p[1], p[2]]; }), r, segments: g.near ? 5 : 3 });
  };
  belt(Q.trim, (u) => cap(u) + 0.04, 0.13);
  belt(Q.trim, (u) => top(u) + 0.14, 0.1);
  if (g.near) {
    belt(Q.trim, at(S[1][0]), 0.07);
    if (two) belt(Q.trim, at(S[0][1]), 0.07);
    belt(Q.hull, (u) => top(u) + 0.7, 0.07);
  }
  // gun ports with their lids up, windows of the halls behind them
  const n = Math.round((L * 0.74) / 3.1);
  for (let b = 0; b < (two ? 2 : 1); b++) for (let i = 0; i < n; i++) {
    const u = 0.1 + (0.76 * (i + (b ? 0.5 : 0.25))) / n, f = b ? (S[0][0] + S[0][1]) / 2 : (S[1][0] + S[1][1]) / 2;
    const y = at(f)(u), p = H.point(u, y), q = H.point(u + 0.01, y), t = Math.atan2(p[0] - q[0], q[2] - p[2]);
    const e = (H.point(u, y + 0.4)[0] - H.point(u, y - 0.4)[0]) / 0.8;
    for (const s of [1, -1]) {
      const h = 0.92, wd = 0.86, nx = s * Math.cos(t), nz = Math.sin(t);
      const P = (a, v, d = 0.05) => [s * (p[0] + e * v) + nx * d + nz * a * s * -1 * s, y + v, p[2] + nz * d + a * Math.cos(t)];
      const quad = (m, a0, a1, v0, v1, d) => {
        g.mat(m);
        if (m === Q.pane) g.litAux(0.75);
        const c = [P(a0, v0, d), P(a1, v0, d), P(a1, v1, d), P(a0, v1, d)];
        g.quad(...(s > 0 ? [c[1], c[0], c[3], c[2]] : c), [[0, 0], [1, 0], [1, 1], [0, 1]]);
      };
      if (g.near) quad(Q.trim, -wd / 2 - 0.09, wd / 2 + 0.09, -h / 2 - 0.09, h / 2 + 0.09, 0.03);
      quad(Q.pane, -wd / 2, wd / 2, -h / 2, h / 2, 0.055);
      if (g.near) {
        g.mat(Q.lid);
        g.push().at(s * (p[0] + e * 0.5) + nx * 0.36, y + h / 2 + 0.16, p[2] + nz * 0.36).rotY(s * 90 - s * t / rad).rotX(-14);
        g.box({ w: wd, h: 0.06, d: 0.72 });
        g.pop();
      }
    }
  }
  return { cap, at, rise };
}

/** The stern: two rows of windows, the balcony, the carved frame and the lanterns. */
function sternGallery(g, Q, o, H, K) {
  if (g.far) return;
  const top = K.cap(0), z = H.point(0, top)[2], w = H.point(0, H.top(0))[0];
  g.push().at(0, 0, z - 0.06).rotY(180);
  const rows = [[H.top(0) - 1.9, 1.25], [H.top(0) + 0.4, 1.35], [H.top(0) + 2.6, 1.1]];
  rows.forEach(([y, h], r) => {
    const n = r === 2 ? 5 : 7, half = w * (r === 2 ? 0.74 : 0.92);
    for (let i = 0; i < n; i++) {
      const x = -half + (2 * half * (i + 0.5)) / n, d = -0.3 * (r === 0 ? 0.6 : 0.2);
      if (g.near) { g.mat(Q.trim); g.box({ w: (2 * half) / n - 0.12, h: h + 0.24, d: 0.1, x, y: y - 0.12, z: d + 0.28 }); }
      g.mat(Q.pane); g.litAux(0.85);
      panel(g, x, y, d + 0.33, 0, 1, (2 * half) / n - 0.42, h, 0.02);
    }
    g.mat(Q.trim);
    g.box({ w: 2 * half + 0.5, h: 0.16, d: 0.5, y: y - 0.36, z: 0.16 });
  });
  // the taffrail: a carved arch over the stern
  g.mat(Q.strake);
  const m = g.near ? 12 : 6;
  for (let i = 0; i < m; i++) {
    const a = -1 + (2 * i) / m, b = -1 + (2 * (i + 1)) / m, y = (t) => top + 0.95 * (1 - t * t);
    g.quad([a * w, top - 0.5, 0.1], [b * w, top - 0.5, 0.1], [b * w, y(b), 0.1], [a * w, y(a), 0.1]);
    g.quad([b * w, top - 0.5, -0.12], [a * w, top - 0.5, -0.12], [a * w, y(a), -0.12], [b * w, y(b), -0.12]);
  }
  g.mat(Q.gilt);
  if (g.near) {
    g.push().at(0, top + 0.12, 0.14).rotX(90);
    g.torus({ R: 0.42, r: 0.09, y: 0, segments: 16, tube: 5 });
    g.pop();
  }
  g.pop();
  for (const x of [-w * 0.72, 0, w * 0.72]) {
    const y = top + (x ? 0.55 : 1.05);
    g.mat(Q.gilt);
    g.cyl({ r: 0.05, h: 0.9, x, y, z: z - 0.3, segments: 5 });
    g.mat(Q.lamp);
    g.cyl({ r: 0.2, r2: 0.28, h: 0.6, x, y: y + 0.9, z: z - 0.3, segments: 6 });
    g.mat(Q.gilt);
    g.cyl({ r: 0.32, r2: 0.05, h: 0.28, x, y: y + 1.5, z: z - 0.3, segments: 6 });
  }
}

/** Beak, figurehead, bowsprit. */
function head(g, Q, o, H, K) {
  const z = o.bow, y = K.cap(1);
  g.mat(Q.mast);
  const len = H.L * 0.2, a = 24 * rad;
  const root = [0, H.deck(z - 3) + 1.6, z - 4], tip = [0, root[1] + (len + 4) * Math.sin(a), z + len * Math.cos(a)];
  const mid = [0, root[1] + (tip[1] - root[1]) * 0.62, root[2] + (tip[2] - root[2]) * 0.62];
  g.tube({ path: [root, mid], r: 0.34, segments: g.seg(10, 6, 4) });
  g.tube({ path: [mid, tip], r: 0.17, segments: g.seg(8, 5, 3) });
  if (g.far) return { tip, mid };
  // the knee of the head: a board that grows out of the stem and carries the figure
  g.mat(Q.low);
  const kn = g.near ? 9 : 4, foot = 1.4, stem = (v) => H.point(1, v)[2], row = [];
  for (let i = 0; i <= kn; i++) {
    const t = i / kn, v = foot + (y - 0.7 - foot) * t;
    row.push([v, stem(v) - 0.25, v + 0.35 * t, stem(v) + 0.1 + 3.4 * t ** 2.2]);
  }
  for (const s of [1, -1]) for (let i = 0; i < kn; i++) {
    const [y0, za, y0b, zb] = row[i], [y1, zc, y1b, zd] = row[i + 1], x = s * 0.17;
    const q = [[x, y0, za], [x, y0b, zb], [x, y1b, zd], [x, y1, zc]];
    g.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q));
  }
  g.mat(Q.trim);
  g.tube({ path: row.map((r) => [0, r[2], r[3]]), r: 0.19, segments: g.seg(7, 4) });
  for (const s of [1, -1]) {
    g.tube({ path: [[s * H.half(z - 4, y - 1.2), y - 1.0, z - 4], [s * 1.0, y - 0.9, z - 0.2], [0, y - 0.8, z + 3.2]], r: 0.1, segments: 5 });
    if (g.near) g.tube({ path: [[s * H.half(z - 4, y - 2.2), y - 2.2, z - 4], [s * 0.9, y - 1.9, z - 0.4], [0, y - 1.5, z + 2.6]], r: 0.09, segments: 5 });
  }
  g.mat(Q.gilt);
  g.push().at(0, y - 0.6, z + 3.5).rotX(38);
  g.lathe({ profile: [[0.16, -0.7], [0.36, -0.1], [0.42, 0.5], [0.2, 0.86], [0.27, 1.1], [0.16, 1.42]], segments: g.seg(10, 6) });
  g.pop();
  return { tip, mid };
}

/** Masts with tops, yards with furled sails, shrouds with ratlines, stays and the strings of lamps. */
function rig(g, Q, o, H, K, sprit) {
  const seg = g.seg(10, 6, 4), wire = g.near ? 0.035 : 0.05;
  const all = [];
  o.masts.forEach(([z, height], mi) => {
    const last = mi === o.masts.length - 1;
    const y0 = H.deck(z), y1 = y0 + (height - y0) * 0.44, y2 = y0 + (height - y0) * 0.76, y3 = height;
    all.push({ z, y0, y1, y2, y3 });
    g.mat(Q.mast);
    g.cyl({ r: 0.44, r2: 0.34, h: y1 + 1.6 - y0, y: y0, z, segments: seg, caps: false });
    g.cyl({ r: 0.26, r2: 0.19, h: y2 + 1.1 - y1, y: y1 - 0.2, z: z + 0.45, segments: seg, caps: false });
    g.cyl({ r: 0.15, r2: 0.06, h: y3 - y2, y: y2 - 0.1, z: z + 0.75, segments: g.seg(8, 5, 3) });
    const F = (y) => Math.min(1, Math.max(0, (y - y0) / (y3 - y0)));
    if (!g.far) {
      // the top and the crosstrees
      g.mat(Q.top);
      g.box({ w: 3.4, h: 0.16, d: 2.5, y: y1 - 0.5, z: z + 0.25 });
      g.box({ w: 1.7, h: 0.1, d: 1.1, y: y2 - 0.15, z: z + 0.55 });
      if (g.near) {
        rail(g, Q.top, [[-1.6, y1 - 0.34, z - 0.9], [1.6, y1 - 0.34, z - 0.9]], { h: 0.8, wires: [0.5], step: 0.5 });
        g.mat(Q.black);
        for (const q of [0.12, 0.2, 0.28]) g.cyl({ r: 0.47 - q * 0.1, h: 0.16, y: y0 + (y1 - y0) * q * 2.6, z, segments: seg, caps: false });
        g.mat(Q.gilt);
        g.sphere?.({ r: 0.14, y: y3 + 0.05, z: z + 0.75, segments: 8 });
      }
    }
    // yards: course, topsail, topgallant, royal; the mizzen has a gaff and a boom in place of the lowest
    const yards = [[0.36, 0.33], [0.55, 0.275], [0.74, 0.2], [0.89, 0.135]];
    yards.forEach(([f, k], i) => {
      if (last && i === 0) return;
      if (g.far && i === 3) return;
      const y = y0 + (y3 - y0) * f, w = (y3 - y0) * k * (last ? 0.86 : 1), zf = z + 0.62 + F(y) * 0.5;
      g.mat(Q.yard);
      const yard = [[-w, y, zf], [-w * 0.35, y + 0.02, zf], [w * 0.35, y + 0.02, zf], [w, y, zf]];
      g.tube({ path: yard, r: g.far ? 0.2 : 0.15, segments: g.seg(7, 4, 3) });
      // the sail furled on it, tied every metre or so
      g.mat(Q.sail);
      const n = g.near ? 12 : g.mid ? 3 : 2, P = [];
      for (let j = 0; j <= n; j++) {
        const t = -1 + (2 * j) / n;
        P.push([t * w * 0.93, y + 0.24 + 0.05 * Math.cos(j * 2.3 + i), zf + 0.05]);
      }
      const fat = (t) => (0.1 + 0.2 * (1 - t * t)) * (1 - i * 0.16);
      for (let j = 0; j < n; j++) g.tube({ path: [P[j], P[j + 1]], r: fat((P[j][0] + P[j + 1][0]) / (2 * w)), segments: g.seg(7, 4, 3) });
      if (g.near) {
        g.mat(Q.rope);
        for (const s of [1, -1]) {
          // lifts to the mast, braces aft, the foot rope under the yard
          g.tube({ path: [[s * w * 0.97, y + 0.1, zf], [0, y + (y3 - y0) * 0.12, z + 0.5]], r: 0.022, segments: 3 });
          const back = o.masts[mi + 1] || [z - 9, 0];
          g.tube({ path: [[s * w * 0.97, y, zf], [s * 0.4, Math.min(y + 1, last ? y : y0 + (back[1] - y0) * f * 0.92), back[0] + 0.5]], r: 0.018, segments: 3 });
          g.tube({ path: [[s * 0.3, y - 0.65, zf], [s * w * 0.5, y - 0.85, zf], [s * w * 0.95, y - 0.15, zf]], r: 0.018, segments: 3 });
        }
      }
    });
    if (last) {
      g.mat(Q.yard);
      const gy = y0 + (y1 - y0) * 0.72;
      g.tube({ path: [[0, gy, z - 0.4], [0, gy + 3.0, z - 8.5]], r: 0.15, segments: g.seg(7, 4, 3) });
      g.tube({ path: [[0, y0 + 3.6, z - 0.4], [0, y0 + 4.1, z - 9.5]], r: 0.17, segments: g.seg(7, 4, 3) });
      g.mat(Q.sail);
      g.tube({ path: [[0, y0 + 4.0, z - 0.8], [0, y0 + 4.45, z - 9.0]], r: g.far ? 0.2 : 0.24, segments: g.seg(7, 4, 3) });
    }
    if (g.far) return;
    // shrouds from the channels to the top, from the top to the crosstrees, with ratlines
    for (const s of [1, -1]) {
      const n = g.near ? 6 : 3, foot = (j) => {
        const zz = z - 0.6 - (j * 4.2) / (n - 1), u = H.uAt(zz, H.deck(zz)), y = K.cap(u) - 0.1;
        return [s * (H.half(zz, H.deck(zz)) + 0.42), y, zz];
      };
      if (g.near) {
        g.mat(Q.top);
        const a = foot(0), b = foot(n - 1);
        g.box({ w: 0.5, h: 0.12, d: Math.abs(a[2] - b[2]) + 0.7, x: s * (Math.abs(a[0] + b[0]) / 2 - 0.2), y: a[1] - 0.15, z: (a[2] + b[2]) / 2 });
      }
      g.mat(Q.tar);
      const head = [s * 0.5, y1 - 0.1, z + 0.05];
      for (let j = 0; j < n; j++) g.tube({ path: [foot(j), head], r: wire, segments: 3 });
      const top0 = (j) => [s * 1.55, y1 - 0.4, z + 0.9 - (j * 1.6) / 3], head2 = [s * 0.2, y2, z + 0.5];
      for (let j = 0; j < (g.near ? 4 : 2); j++) g.tube({ path: [top0(j), head2], r: wire * 0.8, segments: 3 });
      if (g.near) {
        const a = foot(0), b = foot(n - 1), m = Math.floor((y1 - a[1]) / 0.72);
        for (let r = 1; r < m; r++) {
          const f = r / m, mixp = (p, q) => p.map((v, i) => v + (q[i] - v) * f);
          g.tube({ path: [mixp(a, head), mixp(b, head)], r: 0.016, segments: 3 });
        }
        for (let r = 1; r < 8; r++) {
          const f = r / 8, mixp = (p, q) => p.map((v, i) => v + (q[i] - v) * f);
          g.tube({ path: [mixp(top0(0), head2), mixp(top0(3), head2)], r: 0.014, segments: 3 });
        }
      }
      // backstays
      const zb = z - 6.4, ub = H.uAt(zb, H.deck(zb));
      const bs = [s * (H.half(zb, H.deck(zb)) + 0.2), K.cap(ub), zb];
      g.tube({ path: [bs, [s * 0.1, y2 + 0.3, z + 0.6]], r: wire * 0.7, segments: 3 });
      if (g.near) g.tube({ path: [[bs[0], bs[1], bs[2] - 0.7], [0, y3 - 1.2, z + 0.7]], r: 0.022, segments: 3 });
    }
  });
  // stays, fore and aft
  if (g.far) return all;
  g.mat(Q.tar);
  const stay = (a, b, r = wire) => g.tube({ path: [a, b], r, segments: 3 });
  const f = all[0];
  stay(sprit.mid, [0, f.y1, f.z + 0.4]);
  stay(sprit.tip, [0, f.y2, f.z + 0.7]);
  stay([0, sprit.tip[1], sprit.tip[2] - 0.4], [0, f.y3 - 1.4, f.z + 0.8], wire * 0.7);
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i];
    stay([0, a.y0 + 2.4, a.z - 0.6], [0, b.y1, b.z + 0.4]);
    stay([0, a.y1, a.z], [0, b.y2, b.z + 0.6], wire * 0.8);
    stay([0, a.y2, a.z + 0.4], [0, b.y3 - 1.4, b.z + 0.8], wire * 0.7);
  }
  // the strings of lamps: from the bowsprit over the mastheads to the stern, and down to the sides
  const beads = (a, b, step) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const r = g.near ? 0.085 : 0.14;
      g.box({ w: r, h: r, d: r, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - r / 2, z: a[2] + (b[2] - a[2]) * t });
    }
  };
  g.mat(Q.lamp);
  const step = g.near ? 1.5 : 5;
  const peaks = [sprit.tip, ...all.map((m) => [0, m.y3 - 0.6, m.z + 0.75]), [0, K.cap(0) + 1.4, o.stern + 0.6]];
  for (let i = 0; i + 1 < peaks.length; i++) beads(peaks[i], peaks[i + 1], step);
  for (const m of all) for (const s of [1, -1]) {
    const y = m.y0 + (m.y3 - m.y0) * 0.36, w = (m.y3 - m.y0) * 0.33;
    if (m !== all[all.length - 1]) beads([0, y - 0.25, m.z + 0.8], [s * w, y - 0.25, m.z + 0.8], step);
  }
  return all;
}

/** Decks, houses, boats, the hall of the restaurant. */
function decks(g, Q, o, H, K) {
  const R = raised(o), L = H.L;
  if (g.far) return;
  const up = ([z0, z1, h], from) => {
    const u0 = H.uAt(z0, H.deck(z0)), u1 = H.uAt(z1, H.deck(z1)), U = stations(H, 6, 6, 8).filter((u) => u > u0 && u < u1);
    const S = [u0, ...U, u1];
    deckOf(g, H, S, (u) => H.top(u) + h - 0.75, Q.deck, 0.25);
    // the bulkhead that closes it towards the waist
    const e = from > 0 ? z1 : z0, y = H.deck(e), b = H.half(e, y) - 0.25;
    g.mat(Q.house);
    panel(g, 0, y, e, 0, from, 2 * b, h - 0.75 + 0.02, 0);
    g.mat(Q.pane); g.litAux(0.8);
    for (const x of [-b * 0.62, b * 0.62]) panel(g, x, y + 0.35, e, 0, from, 1.1, 0.85, 0.04);
    g.mat(Q.trim);
    panel(g, 0, y, e, 0, from, 1.0, 1.25, 0.05);
    if (g.near) rail(g, Q.rail, [[-b, y + h - 0.75, e], [b, y + h - 0.75, e]], { h: 0.95 });
  };
  up(R.quarter, 1);
  up(R.fore, -1);
  const hall = o.hall;
  if (hall) {
    const y = H.deck((hall.z0 + hall.z1) / 2), b = o.beam / 2 - 1.5;
    tier(g, Q, { plan: [[b, hall.z1], [b, hall.z0]], y, h: hall.h, wall: Q.house, roof: Q.awning, edge: Q.trim, over: 0.5, win: { w: 1.35, h: 1.45, y: 0.6, step: 1.65, lit: 0.95 } });
    if (g.near) {
      const t = y + hall.h + 0.12;
      rail(g, Q.rail, [[b + 0.3, t, hall.z1 + 0.3], [b + 0.3, t, hall.z0 - 0.3], [-b - 0.3, t, hall.z0 - 0.3], [-b - 0.3, t, hall.z1 + 0.3], [b + 0.3, t, hall.z1 + 0.3]], { h: 0.95, step: 1.8 });
      for (const s of [1, -1]) for (let z = hall.z0 + 2; z < hall.z1 - 1; z += 3.2) {
        g.mat(Q.plank); g.box({ w: 0.8, h: 0.05, d: 0.8, x: s * b * 0.55, y: t + 0.72, z });
        g.mat(Q.iron); g.cyl({ r: 0.04, h: 0.72, x: s * b * 0.55, y: t, z, segments: 5 });
        g.mat(Q.plank); for (const d of [-0.75, 0.75]) g.box({ w: 0.45, h: 0.45, d: 0.42, x: s * b * 0.55, y: t, z: z + d });
      }
    }
  }
  // the skylight, the capstan and the wheel
  if (g.near) {
    const zq = R.quarter[1] - L * 0.05, y = H.deck(zq) + 1.35;
    g.mat(Q.house);
    g.box({ w: 1.6, h: 0.6, d: 2.2, y, z: zq });
    g.mat(Q.pane); g.litAux(0.7);
    for (const s of [1, -1]) panel(g, s * 0.8, y + 0.12, zq, s, 0, 1.8, 0.38, 0.02);
    g.mat(Q.plank);
    g.push().at(0, y + 0.85, zq - 2.1).rotX(90);
    g.torus({ R: 0.55, r: 0.05, y: 0, segments: 14, tube: 5 });
    for (let i = 0; i < 4; i++) { g.push().rotY(i * 45); g.box({ w: 1.5, h: 0.05, d: 0.05 }); g.pop(); }
    g.pop();
    const zf = R.fore[0] - 2.4, yf = H.deck(zf);
    g.mat(Q.top);
    g.lathe({ profile: [[0.55, 0], [0.42, 0.25], [0.36, 0.7], [0.55, 0.85], [0.55, 1.1]], segments: 12, y: yf, z: zf });
  }
}

/**
 * The whole ship.
 * @param {Object} g the geometry builder of the kit @param {Object} Q `frigatePalette` @param {Object} o see `frigateHull`
 */
export function frigate(g, Q, o) {
  const H = frigateHull(o);
  const K = hull(g, Q, o, H);
  sternGallery(g, Q, o, H, K);
  const sprit = head(g, Q, o, H, K);
  decks(g, Q, o, H, K);
  rig(g, Q, o, H, K, sprit);
  if (g.far) return H;
  const back = H.point(0, K.cap(0));
  flag(g, Q, 0, back[1] + 0.4, back[2] + 0.4, 6.4, 3.4, 2.2, tricolour(Q), -14);
  if (o.name && g.near) {
    g.push().at(0, 0, H.point(0, H.top(0) - 2.4)[2] - 0.14).rotY(180);
    g.text({ text: o.name, h: 0.62, w: o.beam * 0.62, y: H.top(0) - 2.95, font: 'serif', bold: true, mat: Q.trim, z: 0.14 });
    g.pop();
  }
  const s = o.quay || 0, z = o.stern + H.L * 0.5;
  if (s) {
    for (const zz of o.ways || [z]) gangway(g, Q, s * (H.half(zz, H.deck(zz)) - 0.2), H.deck(zz) + 0.08, s * o.quayX, o.quayY + 0.05, zz, 1.7);
    if (g.near) {
      for (const f of [0.22, 0.4, 0.58, 0.72]) { const zz = o.stern + H.L * f; fender(g, Q, s * (H.half(zz, 1.2) + 0.32), 1.2, zz, 0.6); }
      const zb = o.bow - 6, zs = o.stern + 3;
      line(g, Q, [s * H.half(zb, 4), H.deck(zb) + 0.6, zb], [s * (o.quayX + 1), o.quayY + 0.35, zb + 9], 0.8, 0.05);
      line(g, Q, [s * H.half(zb, 4), H.deck(zb) + 0.6, zb], [s * (o.quayX + 1), o.quayY + 0.35, zb - 7], 0.6, 0.05);
      line(g, Q, [s * H.half(zs, 4), H.deck(zs) + 0.6, zs], [s * (o.quayX + 1), o.quayY + 0.35, zs - 8], 0.8, 0.05);
      line(g, Q, [s * H.half(zs, 4), H.deck(zs) + 0.6, zs], [s * (o.quayX + 1), o.quayY + 0.35, zs + 8], 0.6, 0.05);
    }
  }
  if (g.near) {
    anchors(g, Q, H, o.bow - 7.5, H.deck(o.bow - 7) - 0.6, 0.9);
  }
  return H;
}

/** The ship as an obstacle, its waist and hall as floors one can walk on. */
export function frigateCollision(c, o, hullRing) {
  const H = frigateHull(o), y = H.deck(o.stern + H.L * 0.5);
  const ring = hullRing(H, y, 24, 0.2);
  c.ring(ring, -3, y + 1.0);
  c.floor(ring, y);
  const R = raised(o);
  for (const [z0, z1, h] of [R.quarter, R.fore]) c.box({ x: 0, z: (z0 + z1) / 2, w: o.beam * 0.72, d: z1 - z0, y0: y, y1: H.deck((z0 + z1) / 2) + h - 0.7 });
  if (o.hall) c.box({ x: 0, z: (o.hall.z0 + o.hall.z1) / 2, w: o.beam - 3, d: o.hall.z1 - o.hall.z0, y0: y, y1: y + o.hall.h });
  for (const [z, h] of o.masts) c.cylinder({ x: 0, z, r: 0.5, y0: y, y1: h * 0.45 });
  const s = o.quay || 0;
  if (s) for (const zz of o.ways || [o.stern + H.L * 0.5]) {
    const x0 = s * (H.half(zz, H.deck(zz)) - 0.4), x1 = s * o.quayX;
    c.ramp([x1, o.quayY, zz - 0.85], [x0, y, zz - 0.85], [x0, y, zz + 0.85], [x1, o.quayY, zz + 0.85]);
  }
}
