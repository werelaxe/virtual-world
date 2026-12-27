/**
 * The plan of the New Year decoration (DOM-free, pure): reads the city's list of places (src/cities/<id>/festive.js)
 * and lays out models, light strings, signs, solids, lights and the places where people stand. The system
 * (world/festive.js) draws the result; tests/festive.test.js walks through it.
 *
 * Input points are planar (e, n); everything put out is in world metres (x = e, z = -n). `y` counts from the roadway;
 * the ground of all sites is the pavement at `CURB`.
 */
import { StringSet, LIGHT, FX, HUE, placeCurves, CURVE } from './strings.js';
import * as F from './figures.js';
import { M, GREAT, CAROUSEL_R, SLIDE, slideHeight, crownRadius, BIGFIR } from './models.js';
import { Rng, seedFrom, hashFloat } from '../../core/rng.js';

export const CURB = 0.15;
const TAU = Math.PI * 2;

/** Floats per item: model, x, y, z, yaw, sx, sy, sz, seed, tint, A, spare. */
export const ITEM = 12;
/** Floats per solid: centre x, z, unit vector of its x axis (x, z), half sizes, y0, y1, 1 when people must go round. */
export const SOLID = 9;
/** Floats per light: x, y, z, linear r, g, b, intensity, radius. */
export const LAMP = 8;

/** Yaw that turns +z towards the planar direction (e, n). */
export const yawTo = (d) => Math.atan2(d[0], -d[1]);
/** Yaw that lays +x along the planar direction. */
export const yawAlong = (d) => Math.atan2(d[1], d[0]);

export class Plan {
  constructor() {
    this.items = [];
    this.solids = [];
    this.lights = [];
    this.signs = [];
    this.places = [];
    this.steam = [];
    this.S = new StringSet();
    /** Index of the site a thing belongs to, in parallel to the lists above. */
    this.site = 0;
    this.itemSite = [];
    this.solidSite = [];
    this.lightSite = [];
    this.steamSite = [];
  }

  item(m, e, n, yaw = 0, o = {}) {
    const s = o.s === undefined ? 1 : o.s;
    this.items.push(m, e, (o.y || 0) + CURB, -n, yaw, o.sx || s, o.sy || s, o.sz || s, o.seed === undefined ? hashFloat('festive-item', Math.round(e * 10), Math.round(n * 10), m) : o.seed, o.tint || 0, o.a || 0, 0);
    this.itemSite.push(this.site);
    return this;
  }

  /** A box that blocks: centre, yaw of its x axis, half sizes; `round`: people walk round it (false: they pass by). */
  solid(e, n, yaw, hx, hz, h, round = true) {
    this.solids.push(e, -n, Math.cos(yaw), -Math.sin(yaw), hx, hz, CURB, CURB + h, round ? 1 : 0);
    this.solidSite.push(this.site);
    return this;
  }

  light(e, n, y, color, intensity, radius) {
    this.lights.push(e, CURB + y, -n, color[0], color[1], color[2], intensity, radius);
    this.lightSite.push(this.site);
    return this;
  }

  place(kind, e, n, y, yaw, o = {}) {
    this.places.push({ kind, site: this.site, x: e, y: CURB + y, z: -n, yaw, ...o });
    return this;
  }

  sign(text, e, n, y, yaw, cap, width, o = {}) {
    this.signs.push({ text, site: this.site, x: e, y: CURB + y, z: -n, yaw, cap, width, ...o });
    return this;
  }
}

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const norm = (v) => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** The chalet that sells what the name over its counter says. */
const waresOf = (name) => (/ВАРЕЖ|ШАРФ|ШАПК/.test(name) ? M.chaletKnit : /МЁД|ПАСТИЛ|ВАРЕН/.test(name) ? M.chaletJars : /КЕРАМ|СВЕЧ/.test(name) ? M.chaletClay : M.chaletToys);

/** One chalet with what belongs to it. `kind`: f food, g goods, s shut. */
function chalet(P, c, e, n, face, kind, k) {
  const yaw = yawTo(face);
  const list = kind === 'f' ? c.food : c.goods;
  const text = list[k % list.length];
  const m = kind === 'f' ? M.chaletFood : kind === 'g' ? waresOf(text) : M.chaletShut;
  P.item(m, e, n, yaw).item(M.chaletFar, e, n, yaw);
  P.solid(e, n, yaw, 1.5, 1.1, 3.0);
  if (kind === 's') return;
  const f = norm(face);
  const front = add([e, n], f, 1.17);
  P.sign(text, front[0], front[1], 2.27, yaw, 0.17, 2.3, { color: [250, 232, 196], lit: 1 });
  const at = add([e, n], f, 2.1);
  P.place('seller', e - f[0] * 0.15, n - f[1] * 0.15, 0, yaw, { goods: kind === 'f' ? 'food' : 'goods', name: text });
  P.place('buyer', at[0], at[1], 0, yaw + Math.PI, { goods: kind === 'f' ? 'food' : 'goods', name: text });
  const g = add([e, n], f, 1.6);
  P.light(g[0], g[1], 2.0, [1, 0.68, 0.36], 24, 8);
  if (kind === 'f') {
    P.steam.push(e + f[0] * 0.75, CURB + 1.55, -n - f[1] * 0.75);
    P.steamSite.push(P.site);
    if (/КРЕНДЕЛ|ПЫШК/.test(text)) P.item(M.pretzel, front[0], front[1], yaw, { y: 3.45, s: 1.15 });
  }
}

const PARTS = {
  /** The great tree with its garlands, star and light. */
  great(P, p) {
    const [e, n] = p.at;
    P.item(M.great, e, n, 0.3, { seed: 0.5 });
    P.solid(e, n, 0, 1.3, 1.3, 6);
    const S = P.S;
    const G = GREAT;
    // about fourteen slanting rounds of large lamps, hung in swags from bough to bough
    const rounds = 14;
    const ties = 9;
    let from = null;
    for (let r = 0; r < rounds; r++) {
      S.frame(e, CURB, -n, 0);
      S.begin();
      S.pen(LIGHT.BIG, HUE.warm);
      for (let k = 0; k <= ties; k++) {
        const t = (r + k / ties + 0.35) / (rounds + 0.6);
        const y = G.base + 0.35 + (G.h - G.base - 0.9) * Math.pow(t, 0.93);
        const a = ((r * ties + k) / ties) * TAU + 0.4;
        const R = crownRadius(G, y) * 1.03 + 0.1;
        const at = [Math.cos(a) * R, y, Math.sin(a) * R];
        if (from) {
          // the control point lies outside the chord: the swag follows the cone and hangs
          const mid = (a - TAU / ties / 2);
          const c = [Math.cos(mid) * R * 1.13, (from[1] + y) / 2 - 1.05 * Math.min(1, R / 3), Math.sin(mid) * R * 1.13];
          S.curve(from, c, at);
        }
        from = at;
      }
      S.end();
    }
    // strings of small lights between them, far weaker than the lamps
    S.frame(e, CURB, -n, 0).begin().pen(LIGHT.MICRO, HUE.warm.map((v) => v * 0.3), FX.TWINKLE);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const pts = [];
      for (let q = 0; q < 7; q++) {
        const y = G.base + 0.6 + (G.h - G.base - 1) * (q / 6);
        const R = crownRadius(G, y) * 1.02 + 0.08;
        const b = a + q * 0.55;
        pts.push([Math.cos(b) * R, y, Math.sin(b) * R]);
      }
      S.smooth(pts);
    }
    S.end();
    // the open five-pointed star of white wire
    S.frame(e, CURB + G.h + 0.55, -n, yawTo([-0.58, 0.81])).begin();
    F.star(S, 1.25, LIGHT.TUBE, HUE.white, 0.22);
    S.end();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      P.light(e + Math.cos(a) * 6.4, n + Math.sin(a) * 6.4, 5, [1, 0.72, 0.42], 170, 22);
    }
    P.place('tree', e, n, 0, 0, { r: G.r, height: G.h });
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * TAU;
      P.place('gather', e + Math.cos(a) * 11, n + Math.sin(a) * 11, 0, yawTo([-Math.cos(a), -Math.sin(a)]));
    }
  },

  /** Panels of the low blue fence in a ring. */
  fenceRing(P, p, c, m = M.fence) {
    const [e, n] = p.at;
    const w = Math.PI / p.n;
    for (let k = 0; k < p.n; k++) {
      if (p.gap && p.gap.includes(k)) continue;
      const a = (k / p.n) * TAU;
      const d = [Math.cos(a), Math.sin(a)];
      const x = e + d[0] * p.r;
      const z = n + d[1] * p.r;
      const half = p.r * Math.tan(w);
      P.item(m, x, z, yawTo(d), { sx: half, tint: p.tint || 0 });
      P.solid(x, z, yawTo(d), half, 0.06, 1, false);
    }
    // inside the ring nobody walks: two squares make a round
    if (p.r > 1.5) P.solid(e, n, 0, p.r * 0.74, p.r * 0.74, 0.02).solid(e, n, Math.PI / 4, p.r * 0.74, p.r * 0.74, 0.02);
  },
  picketRing: (P, p, c) => PARTS.fenceRing(P, p, c, M.picket),

  ring(P, p) {
    for (let k = 0; k < p.n; k++) {
      const a = ((k + 0.5) / p.n) * TAU;
      P.item(M[p.m], p.at[0] + Math.cos(a) * p.r, p.at[1] + Math.sin(a) * p.r, a, { s: (p.s || 1) * (0.9 + 0.2 * hashFloat('festive-ring', k, p.r)) });
    }
  },

  thing(P, p) {
    const yaw = p.face ? yawTo(p.face) : 0;
    P.item(M[p.m], p.at[0], p.at[1], yaw, { s: p.s || 1 });
    const h = p.m === 'fir' ? 0.45 : 0.6;
    P.solid(p.at[0], p.at[1], yaw, h * (p.s || 1), h * (p.s || 1), 1.6 * (p.s || 1));
    if (p.m === 'bigFir') {
      // a larger fir carries swags of lamps as well, and is lit from below
      const s = p.s;
      const o = { h: BIGFIR.h * s, r: BIGFIR.r * s, base: BIGFIR.base * s };
      P.S.frame(p.at[0], CURB, -p.at[1], 0).begin().pen(LIGHT.BULB, HUE.warm);
      P.S.helix(0, 0, o.base + 0.3, o.h - 0.3, crownRadius(o, o.base + 0.3) + 0.12, 0.12, 9, 0, 4);
      P.S.end();
      // two stars set crosswise: one alone is a stick from the side
      for (const turn of [0.3, 0.3 + Math.PI / 2]) {
        P.S.frame(p.at[0], CURB + o.h + 0.3, -p.at[1], turn).begin();
        F.star(P.S, 0.5, LIGHT.ROPE, HUE.white);
        P.S.end();
      }
      P.light(p.at[0], p.at[1], 5, [1, 0.72, 0.42], 30, 14);
      P.place('tree', p.at[0], p.at[1], 0, 0, { r: o.r, height: o.h });
    } else if (p.m === 'nutcracker') P.place('photo', p.at[0] + (p.face ? p.face[0] : 0) * 1.4, p.at[1] + (p.face ? p.face[1] : 1) * 1.4, 0, yaw);
  },

  /** A row of chalets between two centres, all facing `face`; `kinds` one letter each. */
  row(P, p, c) {
    for (let k = 0; k < p.n; k++) {
      const t = p.n > 1 ? k / (p.n - 1) : 0;
      chalet(P, c, p.from[0] + (p.to[0] - p.from[0]) * t, p.from[1] + (p.to[1] - p.from[1]) * t, p.face, p.kinds[k % p.kinds.length], c.next++);
    }
  },

  /** Chalets along both sides of a street, facing each other: `s` metres from the start, offsets to the sides. */
  stalls(P, p, c) {
    const d = norm([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    const w = [d[1], -d[0]]; // to the right of the way: west on Malaya Sadovaya
    for (const side of ['west', 'east']) {
      p.s[side].forEach((s, k) => {
        const at = add(add(p.from, d, s), w, p[side]);
        const face = side === 'west' ? [-w[0], -w[1]] : w;
        const kind = hashFloat('festive-stall', side, k) < 0.1 ? 's' : (k + (side === 'west' ? 0 : 1)) % 2 ? 'g' : 'f';
        chalet(P, c, at[0], at[1], face, kind, c.next++);
      });
    }
  },

  tables(P, p) {
    for (const [e, n] of p.at) {
      P.item(M.table, e, n, 0);
      P.solid(e, n, 0, 0.36, 0.36, 1.1);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + e;
        P.place('table', e + Math.cos(a) * 0.72, n + Math.sin(a) * 0.72, 0, yawTo([-Math.cos(a), -Math.sin(a)]));
      }
    }
  },

  gate(P, p) {
    const yaw = yawTo(p.face);
    P.item(M[p.m], p.at[0], p.at[1], yaw);
    const x = [Math.cos(yaw), Math.sin(yaw)]; // local +x in planar metres
    const half = p.m === 'gate' ? 2.3 : 3.9;
    for (const s of [-1, 1]) P.solid(p.at[0] + x[0] * half * s, p.at[1] + x[1] * half * s, yaw, 0.3, 0.3, 3.3);
    const f = norm(p.face);
    const z = p.m === 'gate' ? 0.215 : 0.075;
    p.sign.forEach((text, k) => {
      const y = p.signY - k * p.cap * 1.55 - (p.sign.length > 1 ? 0 : 0);
      P.sign(text, p.at[0] + f[0] * z, p.at[1] + f[1] * z, y, yaw, p.cap * (k ? 0.92 : 1), p.width, { color: [244, 214, 140], lit: 1, serif: true });
    });
    P.light(p.at[0] + f[0] * 2, p.at[1] + f[1] * 2, 3.4, [1, 0.72, 0.42], 50, 11);
    P.place('entrance', p.at[0], p.at[1], 0, yaw);
  },

  /** The ice slide: `foot` the end of the run-out, `dir` uphill. */
  slide(P, p) {
    const yaw = yawAlong(p.dir);
    P.item(M.slide, p.foot[0], p.foot[1], yaw);
    const L = SLIDE.L + 6.8;
    P.solid(p.foot[0] + (p.dir[0] * L) / 2, p.foot[1] + (p.dir[1] * L) / 2, yaw, L / 2, SLIDE.w / 2, 2.2);
    const at = (x, z) => [p.foot[0] + p.dir[0] * x + p.dir[1] * z, p.foot[1] + p.dir[1] * x - p.dir[0] * z];
    for (let k = 0; k < 4; k++) {
      const z = -2.45 + k * 1.63;
      const a = at(SLIDE.L - 1, z);
      const b = at(0.5, z);
      P.place('slideTop', a[0], a[1], slideHeight(SLIDE.L), yawTo([-p.dir[0], -p.dir[1]]), { lane: k });
      P.place('slideFoot', b[0], b[1], slideHeight(0), yawTo([-p.dir[0], -p.dir[1]]), { lane: k });
    }
    const q = at(SLIDE.L + 9, 0);
    P.place('slideQueue', q[0], q[1], 0, yawTo([-p.dir[0], -p.dir[1]]));
    for (let k = 0; k < 6; k++) {
      const x = 6 + k * 11;
      const c = at(x, 0);
      P.light(c[0], c[1], slideHeight(x) + 3.2, [0.8, 0.88, 1], 34, 10);
      // garlands along the sides
      for (const s of [-1, 1]) {
        const a = at(x - 5, (s * SLIDE.w) / 2);
        const b = at(x + 6, (s * SLIDE.w) / 2);
        P.S.frame(0, CURB, 0, 0).begin().pen(LIGHT.BULB, HUE.warm).sag([a[0], slideHeight(x - 5) + 1.2, -a[1]], [b[0], slideHeight(x + 6) + 1.2, -b[1]], 0.12);
        P.S.end();
      }
    }
  },

  /** Stars hung on wires between masts (the slide, 2024/25). */
  starLines(P, p) {
    const S = P.S;
    const pts = [];
    for (let k = 0; k < p.n; k++) {
      const t = k / (p.n - 1);
      const e = p.from[0] + (p.to[0] - p.from[0]) * t;
      const n = p.from[1] + (p.to[1] - p.from[1]) * t;
      P.item(M.mast, e, n, 0, { sy: p.h, sx: 1, sz: 1 });
      P.solid(e, n, 0, 0.45, 0.45, 1.2);
      pts.push([e, n]);
    }
    const yaw = yawAlong([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    for (let k = 0; k + 1 < pts.length; k++) {
      const L = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
      const c = [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2];
      S.frame(c[0], CURB + p.h, -c[1], yaw).begin();
      S.pen(LIGHT.BULB, HUE.warm).sag([-L / 2, 0, 0], [L / 2, 0, 0], 0.5);
      const o = S._o.slice();
      for (let q = -1; q <= 1; q++) {
        const w = S.p(q * L * 0.27, -1.15 + 0.2 * Math.abs(q), 0);
        S._o = [w[0], w[1], w[2], o[3], o[4], 1];
        F.star(S, 0.42, LIGHT.ROPE, q ? HUE.white : HUE.warm);
        S._o = o;
      }
      S.end();
    }
  },

  /** Strings from the top of the tree to the chalets all round. */
  ceiling(P, p) {
    const S = P.S;
    S.frame(0, CURB, 0, 0);
    p.to.forEach((q, k) => {
      S.begin().pen(LIGHT.BULB, k % 2 ? HUE.white : HUE.warm).sag([p.at[0], p.y, -p.at[1]], [q[0], p.ye, -q[1]], 0.9);
      S.end();
      P.light(p.at[0] * 0.45 + q[0] * 0.55, p.at[1] * 0.45 + q[1] * 0.55, 5, [1, 0.76, 0.48], 42, 14);
      if (k) {
        const o = p.to[k - 1];
        if (Math.hypot(o[0] - q[0], o[1] - q[1]) < 16) S.begin().pen(LIGHT.BULB, HUE.warm).sag([o[0], p.ye, -o[1]], [q[0], p.ye, -q[1]], 0.5).end();
      }
    });
  },

  rink(P, p) {
    const yaw = yawAlong(p.dir);
    const d = p.dir;
    const w = [d[1], -d[0]];
    P.item(M.ice, p.at[0], p.at[1], yaw, { sx: p.hx * 2, sy: 1, sz: p.hz * 2 });
    const side = (half, out, ax, un, m) => {
      const n = Math.round(half);
      for (const s of [-1, 1]) {
        for (let k = 0; k < n; k++) {
          const t = -half + ((k + 0.5) / n) * 2 * half;
          // the gate of the rink
          if (m && s > 0 && k === Math.floor(n / 2)) continue;
          const c = add(add(p.at, ax, t), un, s * out);
          P.item(M.board, c[0], c[1], yawAlong(ax), { sx: half / n });
          P.solid(c[0], c[1], yawAlong(ax), half / n, 0.06, 1.1, false);
        }
      }
    };
    side(p.hx, p.hz, d, w, false);
    side(p.hz, p.hx, w, [-d[0], -d[1]], true);
    P.solid(p.at[0], p.at[1], yaw, p.hx, p.hz, 0.02);
    P.place('rink', p.at[0], p.at[1], 0.1, yaw, { hx: p.hx - 0.6, hz: p.hz - 0.6 });
    const S = P.S;
    S.frame(p.at[0], CURB, -p.at[1], yaw);
    for (let k = -1; k <= 1; k++) S.begin().pen(LIGHT.BULB, HUE.cool).sag([k * p.hx * 0.8, 5.2, -p.hz - 0.6], [k * p.hx * 0.8, 5.2, p.hz + 0.6], 0.5).end();
    for (const [a, b] of [[-0.8, -1], [0, -1], [0.8, -1], [-0.8, 1], [0, 1], [0.8, 1]]) {
      const c = add(add(p.at, d, a * p.hx), w, b * (p.hz + 0.6));
      P.item(M.mast, c[0], c[1], 0, { sx: 1, sz: 1, sy: 5.3 });
      P.solid(c[0], c[1], 0, 0.3, 0.3, 1.2);
    }
    for (const s of [-1, 1]) P.light(p.at[0] + d[0] * s * p.hx * 0.5, p.at[1] + d[1] * s * p.hx * 0.5, 5.2, [0.85, 0.92, 1], 70, 15);
  },

  /** The vault of light over a street: arches and the strings between them. */
  vault(P, p) {
    const d = norm([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    const L = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]);
    const w = [d[1], -d[0]];
    const step = L / (p.n - 1);
    const yaw = yawTo(d); // the arches' x lies across the street
    const S = P.S;
    // the shape of the arch, as in models.js `streetArch`
    const at = (t, q) => {
      const a = Math.PI * (1 - t);
      return [Math.cos(a) * (0.5 - q * 0.028) * p.w, (0.52 + Math.pow(Math.max(0, Math.sin(a)), 0.8) * (0.48 - q * 0.045)) * p.h];
    };
    for (let k = 0; k < p.n; k++) {
      const c = add(add(p.from, d, k * step), w, p.shift || 0);
      P.item(M.arch, c[0], c[1], yaw, { sx: p.w, sy: p.h, sz: 1.6 });
      for (const s of [-1, 1]) {
        const f = add(c, w, s * p.w * 0.49);
        P.solid(f[0], f[1], yaw, 0.12, 0.25, 3, false);
      }
      S.frame(c[0], CURB, -c[1], yaw).begin();
      for (const q of [0, 1]) {
        S.pen(LIGHT.ROPE, q ? HUE.white : HUE.warm);
        S.line([at(0, q)[0], 0.3, 0.24], [at(0, q)[0], at(0, q)[1], 0.24]);
        const pts = [];
        for (let i = 0; i <= 10; i++) pts.push([...at(i / 10, q), 0.24]);
        S.smooth(pts);
        S.line([at(1, q)[0], at(1, q)[1], 0.24], [at(1, q)[0], 0.3, 0.24]);
      }
      S.end();
      if (k < p.n - 1) {
        // sixteen strings from arch to arch, in a light sag
        for (let i = 0; i < 16; i++) {
          const t = (i + 0.5) / 16;
          const [x, y] = at(t, 0.5);
          if (i % 8 === 0) S.begin();
          S.pen(LIGHT.BULB, i % 4 === 1 ? HUE.warm : HUE.cool, i % 3 ? FX.STEADY : FX.SPARKLE);
          S.sag([x, y, 0.1], [x, y, step - 0.1], 0.42 + 0.12 * ((i * 7) % 3));
          if (i % 8 === 7) S.end();
        }
        const m = add(c, d, step / 2);
        P.light(m[0], m[1], 5.6, [0.92, 0.94, 1], 46, 12);
      }
    }
  },

  /** The tiered light fountain. */
  fountain(P, p) {
    P.S.frame(p.at[0], CURB, -p.at[1], 0);
    F.lightFountain(P.S, p.h);
    P.solid(p.at[0], p.at[1], 0, 1.5, 1.5, 0.6);
    P.light(p.at[0], p.at[1], 3.4, [1, 0.8, 0.8], 50, 12);
    P.place('photo', p.at[0], p.at[1] + 3.4, 0, yawTo([0, 1]));
  },

  carousel(P, p) {
    const [e, n] = p.at;
    const s = p.s || 1;
    const R = CAROUSEL_R * s;
    P.item(M.carouselBase, e, n, 0, { s }).item(M.carousel, e, n, 0, { a: 1, s });
    P.solid(e, n, 0, R * 0.72, R * 0.72, 3).solid(e, n, Math.PI / 4, R * 0.72, R * 0.72, 3, false);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      P.light(e + Math.cos(a) * 4.8, n + Math.sin(a) * 4.8, 3.6, [1, 0.74, 0.44], 46, 11);
    }
    P.place('carousel', e, n, 0.45, 0, { r: R, horses: 12, deck: 3.02 * s });
    const gate = add([e, n], [1, 0], 6.4);
    P.place('carouselQueue', gate[0], gate[1], 0, yawTo([-1, 0]));
  },

  /** The winter garden of the Blue Bridge: rows of firs in tubs, light trees, flowers and arches. */
  garden(P, p) {
    const d = norm(p.dir);
    const w = [d[1], -d[0]];
    const S = P.S;
    const yaw = yawAlong(d);
    for (let j = 0; j < p.nz; j++) {
      for (let i = 0; i < p.nx; i++) {
        const c = add(add(p.at, d, (i - (p.nx - 1) / 2) * p.dx), w, (j - (p.nz - 1) / 2) * p.dz);
        if (p.skip && p.skip.some(([a, b]) => a === i && b === j)) continue;
        const rng = new Rng(seedFrom('festive-garden', i, j));
        const kind = (i * 2 + j * 3) % 5;
        if (kind === 0) {
          P.item(M.podium, c[0], c[1], 0);
          S.frame(c[0], CURB + 0.42, -c[1], rng.next() * TAU);
          F.lotus(S, 1.15, 0);
          P.solid(c[0], c[1], 0, 1.0, 1.0, 0.7);
          P.light(c[0], c[1], 1.6, [1, 0.92, 0.8], 16, 6);
        } else if (kind === 2) {
          S.frame(c[0], CURB, -c[1], rng.next() * TAU);
          F.lightTree(S, 3.4 + rng.next(), rng);
          P.solid(c[0], c[1], 0, 0.2, 0.2, 2, false);
          P.light(c[0], c[1], 2.8, [1, 0.92, 0.8], 18, 7);
        } else {
          P.item(M.fir, c[0], c[1], rng.next() * TAU, { s: 0.85 + 0.45 * rng.next() });
          P.solid(c[0], c[1], 0, 0.5, 0.5, 2);
        }
      }
    }
    // three arches along the middle path
    for (let k = -1; k <= 1; k++) {
      const c = add(p.at, d, k * p.dx * 2);
      S.frame(c[0], CURB, -c[1], yaw + Math.PI / 2);
      F.branchArch(S, 3.6, 3.7, new Rng(seedFrom('festive-arch', k + 1)));
      P.place('photo', c[0] + d[0] * 2, c[1] + d[1] * 2, 0, yawTo(d));
    }
  },

  /** A tunnel of light arches over an alley, a monogram on every third. */
  tunnel(P, p) {
    const S = P.S;
    const yaw = yawTo(p.dir);
    for (let k = 0; k < p.n; k++) {
      const c = add(p.from, p.dir, k * p.step);
      S.frame(c[0], CURB, -c[1], yaw);
      F.tunnelArch(S, p.w, p.h, k % 2 ? HUE.white : HUE.warm);
      if (k % 5 === 2 || k === 0) {
        const m = S.p(0, p.h + 0.75, 0);
        const o = S._o;
        S._o = [m[0], m[1], m[2], Math.cos(yaw + Math.PI), Math.sin(yaw + Math.PI), 1];
        S.begin();
        F.monogram(S, p.who);
        S.end();
        S._o = o;
      }
      if (k % 3 === 1) P.light(c[0], c[1], 3.3, [1, 0.74, 0.44], 24, 8);
    }
    const c = add(p.from, p.dir, -3);
    P.place('photo', c[0], c[1], 0, yawTo(p.dir));
  },

  /** A sky of twinkling strings over an alley. */
  sky(P, p) {
    const S = P.S;
    const d = norm([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    const L = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]);
    const w = [d[1], -d[0]];
    const n = Math.max(2, Math.round(L / p.step));
    S.frame(0, CURB, 0, 0);
    const at = (s, q, y) => {
      const c = add(add(p.from, d, s), w, q);
      return [c[0], y, -c[1]];
    };
    for (let k = 0; k < n; k++) {
      const s0 = (k / n) * L;
      const s1 = ((k + 1) / n) * L;
      const h = hashFloat('festive-sky', k, Math.round(p.from[0]));
      if (k % 4 === 0) S.begin();
      S.pen(LIGHT.MICRO, h < 0.3 ? HUE.cool : HUE.white, FX.TWINKLE);
      S.sag(at(s0, -p.w / 2, p.y), at(s1, p.w / 2, p.y + 0.3), 0.45 + 0.3 * h);
      S.sag(at(s1, -p.w / 2, p.y), at(s0, p.w / 2, p.y + 0.3), 0.6 + 0.3 * h);
      S.pen(LIGHT.MICRO, HUE.white, FX.METEOR, h);
      const a = at(s0 + p.step * 0.5, (h - 0.5) * p.w * 0.7, p.y - 0.35);
      S.line(a, [a[0], a[1] - 0.7 - 0.5 * h, a[2]]);
      if (k % 4 === 3) S.end();
      if (k % 5 === 2) {
        const c = add(p.from, d, s0);
        P.light(c[0], c[1], p.y - 1, [0.86, 0.92, 1], 20, 9);
      }
    }
    S.end();
    // the wires that carry it, from mast to mast
    const m = Math.max(2, Math.round(L / 12) + 1);
    for (let k = 0; k < m; k++) {
      for (const q of [-1, 1]) {
        const c = add(add(p.from, d, (L * k) / (m - 1)), w, (q * p.w) / 2);
        P.item(M.mast, c[0], c[1], 0, { sx: 0.8, sz: 0.8, sy: p.y + (q > 0 ? 0.35 : 0.05) });
        P.solid(c[0], c[1], 0, 0.35, 0.35, 2);
      }
    }
    S.begin().pen(LIGHT.WIRE, HUE.none);
    for (const s of [-1, 1]) S.sag(at(0, (s * p.w) / 2, p.y + (s > 0 ? 0.3 : 0)), at(L, (s * p.w) / 2, p.y + (s > 0 ? 0.3 : 0)), 0.1);
    S.end();
  },

  comets(P, p) {
    const S = P.S;
    const d = norm([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    for (let k = 0; k < p.n; k++) {
      const t = k / (p.n - 1);
      const c = [p.from[0] + (p.to[0] - p.from[0]) * t, p.from[1] + (p.to[1] - p.from[1]) * t];
      S.frame(c[0], CURB, -c[1], yawTo(d));
      F.cometArch(S, p.w, p.h);
      P.light(c[0], c[1], 3.4, [0.8, 0.88, 1], 20, 8);
    }
  },

  tent(P, p) {
    P.S.frame(p.at[0], CURB, -p.at[1], 0);
    F.lightTent(P.S, p.r, p.top, p.eave);
    P.item(M.mast, p.at[0], p.at[1], 0, { sx: 1.2, sz: 1.2, sy: p.top });
    P.solid(p.at[0], p.at[1], 0, 0.4, 0.4, 2);
    P.light(p.at[0], p.at[1], 4.6, [1, 0.76, 0.46], 55, 12);
    P.place('photo', p.at[0] + 2, p.at[1], 0, yawTo([1, 0]));
  },

  planets(P, p) {
    const n = p.list.length;
    p.list.forEach(([r, tint, ring], k) => {
      const t = k / (n - 1);
      const e = p.from[0] + (p.to[0] - p.from[0]) * t;
      const nn = p.from[1] + (p.to[1] - p.from[1]) * t;
      P.item(M.planet, e, nn, k, { y: r * 1.1, s: r, tint, seed: (k * 0.137 + 0.05) % 1 });
      P.solid(e, nn, 0, r * 0.75, r * 0.75, r * 2, true);
      const col = [((tint >> 16) & 255) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255].map((v) => v * v);
      P.light(e, nn, r * 1.6, col, 16 + 26 * r, 5 + 3.5 * r);
      if (ring) {
        P.S.frame(e, CURB + r * 1.1, -nn, 0.6).begin().pen(LIGHT.ROPE, HUE.warm);
        const c = Math.cos(0.4);
        const s = Math.sin(0.4);
        for (const q of [1.45, 1.65, 1.85]) P.S.arc([0, 0, 0], [1, 0, 0], [0, s, c], r * q, r * q);
        P.S.end();
      }
      P.place('photo', e + 2.2 + r, nn, 0, yawTo([1, 0]));
    });
  },

  /** Square frames of light one walks through (Malaya Konyushennaya) [E shape]. */
  labyrinth(P, p) {
    const S = P.S;
    const d = norm([p.to[0] - p.from[0], p.to[1] - p.from[1]]);
    const hues = [HUE.warm, HUE.white, HUE.cool];
    for (let k = 0; k < p.n; k++) {
      const t = k / (p.n - 1);
      const c = [p.from[0] + (p.to[0] - p.from[0]) * t, p.from[1] + (p.to[1] - p.from[1]) * t];
      S.frame(c[0], CURB, -c[1], yawTo(d) + 0.12 * Math.sin(k * 1.7)).begin();
      const w = p.w / 2;
      const h = p.h * (0.92 + 0.08 * Math.cos(k * 1.3));
      S.pen(LIGHT.TUBE, hues[k % 3]).poly([[-w, 0.05, 0], [-w, h, 0], [w, h, 0], [w, 0.05, 0]]);
      S.detail();
      S.pen(LIGHT.MICRO, hues[(k + 1) % 3], FX.TWINKLE);
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) S.line([s * (w - 0.12 - q * 0.11), 0.1, 0], [s * (w - 0.12 - q * 0.11), h - 0.05, 0]);
      S.end();
      if (k % 3 === 1) P.light(c[0], c[1], 2.4, [1, 0.88, 0.72], 20, 7);
    }
  },

  /** Arches of light over a canal, from parapet to parapet. */
  canalArches(P, p) {
    for (const c of p.at) {
      P.S.frame(c[0], p.y, -c[1], yawAlong(p.across));
      F.tunnelArch(P.S, p.w, p.h + p.w / 2 > p.h * 2 ? p.w / 2 : p.h, HUE.warm);
    }
  },
};

/**
 * Lay out the whole decoration of a city.
 * @param {Object} city src/cities/<id>/festive.js @param {{food?: string[], goods?: string[]}} [names]
 * @returns {Object} typed arrays and lists, all in world metres
 */
export function buildPlan(city, names = {}) {
  const P = new Plan();
  const c = { food: names.food || ['ГЛИНТВЕЙН'], goods: names.goods || ['ПОДАРКИ'], next: 0 };
  const siteInfo = [];
  city.sites.forEach((site, k) => {
    P.site = k;
    P.S.end();
    P.S.tag = k;
    for (const p of site.parts) {
      const f = PARTS[p.k];
      if (!f) throw new Error(`festive: no part "${p.k}"`);
      f(P, p, c);
    }
    siteInfo.push({ id: site.id, name: site.name, x: site.at[0], z: -site.at[1], r: site.r, fair: !!site.fair });
  });
  P.site = -1;
  P.S.end();
  P.S.tag = -1;
  // the figures on the cables across Nevsky and the stars
  const S = P.S;
  const span = (q, y, fn) => {
    const c0 = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2];
    const d = [q[2] - q[0], q[3] - q[1]];
    const W = Math.hypot(d[0], d[1]) - 0.2;
    const yaw = yawAlong(d);
    S.frame(c0[0], y, -c0[1], yaw);
    return { c0, yaw, balls: fn(W) || [] };
  };
  if (city.spans) {
    for (const q of city.spans.list) {
      const { c0, yaw, balls } = span(q, city.spans.y, (W) => F.SPANS[city.spans.figure || 'palms'](S, W, city.spans.sag));
      P.light(c0[0], c0[1], city.spans.y - 2.5, [1, 0.7, 0.38], 70, 18);
      const cs = Math.cos(yaw);
      const sn = Math.sin(yaw);
      for (const b of balls) P.item(b[3] > 0.15 ? M.ball : M.ballSmall, c0[0] + b[0] * cs, c0[1] + b[0] * sn, yaw, { y: city.spans.y - CURB + b[1], s: b[3], tint: b[4] });
    }
  }
  if (city.stars) for (const q of city.stars.list) span(q, city.stars.y, (W) => F.starSpan(S, W, city.stars.sag));
  for (const [e, n] of city.tubs || []) {
    P.item(M.fir, e, n, e, { s: 0.95 });
    P.solid(e, n, 0, 0.42, 0.42, 2);
  }
  const strings = S.finish();
  return {
    items: Float32Array.from(P.items),
    itemSite: Int16Array.from(P.itemSite),
    solids: Float32Array.from(P.solids),
    solidSite: Int16Array.from(P.solidSite),
    lights: Float32Array.from(P.lights),
    lightSite: Int16Array.from(P.lightSite),
    steam: Float32Array.from(P.steam),
    steamSite: Int16Array.from(P.steamSite),
    signs: P.signs,
    places: P.places,
    curves: strings.curves,
    clusters: strings.clusters,
    sites: siteInfo,
  };
}

/** The figure of a Nevsky post as a template about its foot: strings and balls (x, y, z, r, colour). */
export function postTemplate() {
  const S = new StringSet();
  F.postFigure(S.frame(0, 0, 0, 0));
  return { ...S.finish(), balls: F.postBalls() };
}

/** Strings of the wrapped trees: `trees` = x, y, z, height, trunk radius, crown radius, seed, 1 with a middle stem (8 floats each). */
export function wrapTrees(trees) {
  const S = new StringSet();
  for (let k = 0; k + 7 < trees.length; k += 8) {
    S.frame(trees[k], trees[k + 1], trees[k + 2], 0);
    F.wrappedTree(S, trees[k + 4], trees[k + 3], trees[k + 6], trees[k + 6] < 0.7 ? HUE.warm : HUE.white, trees[k + 7] > 0);
  }
  return S.finish();
}

export { placeCurves, CURVE };
