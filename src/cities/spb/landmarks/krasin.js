/**
 * Ледокол «Красин» (built as «Святогор» in 1916, rebuilt in 1953–1960; museum ship), at the Lieutenant Schmidt
 * Embankment near the 23rd line. Style bible: docs/style/life.md §8.5 — black hull, cream upperworks, two buff funnels.
 *
 * Local frame: origin on the waterline amidships (ground = the water level, world y −2.6); +z = the bow, azimuth 16°
 * (upstream); +x = port, the side of the quay.
 *
 * Fitted to the OSM outline of relation 3283438 (93.7 × 20.5, its sharp end upstream); the hull has the length and the beam
 * of the style bible (99.8 × 21.6). Where the houses, the funnels and the masts stand, and how tall they are, is an
 * estimate from the general arrangement of the ship after its rebuild: a long forecastle with the foremast, the bridge a
 * third of the way aft, two funnels close behind it, boats along the boat deck, a low house aft.
 */
import { shipHull, stations, plating, deckOf, tier, rail, edge, boat, cowl, flag, tricolour, gangway, anchors, fender, line, scuttles, panel, hullRing } from './ships/ship.js';

const BOW = 50, STERN = -49.6;
const DECK = 5.6;
const QUAY_X = 13.6, QUAY_Y = 2.75;
const FUNNELS = [7.5, -4.5];
const FORE = 31, MAIN = -21;

const H = shipHull({
  stern: STERN, bow: BOW, beam: 21.4, bowLen: 0.4, bp: 1.9, bq: 1.25, sternLen: 0.3, sp: 2.4, transom: 0.26, rake: 7.5, trake: 4.5, tumble: 0.03, flare: 0.3,
  top: (u) => DECK + (u > 0.55 ? 2.5 * ((u - 0.55) / 0.45) ** 1.7 : 0) + (u < 0.3 ? 0.9 * ((0.3 - u) / 0.3) ** 2 : 0),
});

export const meta = {
  id: 'krasin',
  name: 'Ледокол «Красин»',
  replaces: [-3283438],
  at: { e: -2606.98, n: -1244.52 },
  facing: 16,
  ground: -2.6,
  radius: 58,
  height: 33,
  flood: { color: '#FFF1D8', strength: 0.4 },
  studio: { detail: [-34, 9, 46, 0, 7, 18] },
};

function palette(k) {
  const { KIND, M } = k;
  const iron = (c) => k.mat(KIND.iron, c), flat = (c) => k.mat(KIND.flat, c);
  return {
    hull: iron('#24272A'), red: flat('#7E2C24'), line: flat('#E4E0D2'), cream: iron('#E9DFC0'), buff: iron('#D9A24A'), black: iron('#202224'),
    deck: k.mat(KIND.wood, '#8C6A4A', { pattern: k.PATTERN.planks, param: 0 }), top: flat('#8A5A45'), inner: iron('#DDD3B4'),
    pane: M.glass, ring: flat('#CFC5A6'), rail: iron('#EDE6CF'), boat: flat('#F2EFE6'), cover: flat('#D8742C'), davit: iron('#E9DFC0'), iron: iron('#2B2E31'),
    vent: iron('#E9DFC0'), ventIn: flat('#A83226'), staff: iron('#E6DFC8'), plank: M.wood('#8A6A48'), rope: flat('#B9A988'), rubber: flat('#17181A'),
    flagW: flat('#F2F2EE'), flagB: flat('#1C3F94'), flagR: flat('#C8242C'), star: flat('#B3261E'), hatch: iron('#8D9294'), canvas: flat('#8E8468'), wire: iron('#3A3C3E'),
  };
}

/** Port half of a deckhouse plan with a rounded front, from the front to the back. */
const roundFront = (w, front, back, r, n = 4) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 0.5;
    out.push([w - r + r * Math.sin(a), front - r * 0.55 * (1 - Math.cos(a))]);
  }
  out.push([w, back]);
  return out;
};

function hull(g, Q) {
  const us = stations(H, g.seg(9, 4, 2), g.seg(8, 4, 2), g.seg(18, 7, 4));
  const top = (u) => H.top(u);
  if (g.far) {
    plating(g, H, us, [{ y: top, mat: Q.hull }, { y: () => 0.45, mat: Q.red }, { y: () => -1 }]);
    return deckOf(g, H, us, top, Q.deck);
  }
  const bul = (u) => top(u) + (u > 0.68 ? 1.15 : 0.12);
  plating(g, H, us, [{ y: bul, mat: Q.hull }, { y: top, mat: Q.hull }, { y: (u) => 0.6 + (top(u) - 0.6) * 0.5, mat: Q.hull }, { y: () => 0.62, mat: Q.line }, { y: () => 0.46, mat: Q.red }, { y: () => -1.2 }]);
  if (g.near) {
    // the inner face of the bulwark and its cap, forward
    const fw = us.filter((u) => u >= 0.68);
    plating(g, H, fw, [{ y: bul, mat: Q.inner }, { y: top }], { inside: 0.16 });
    g.mat(Q.black);
    for (const s of [1, -1]) g.tube({ path: fw.map((u) => { const p = H.point(u, bul(u)); return [s * Math.max(0, p[0] - 0.08), p[1], p[2]]; }), r: 0.13, segments: 4 });
    // the rubbing belt of the ice strake
    for (const s of [1, -1]) g.tube({ path: us.map((u) => { const p = H.point(u, 2.1); return [s * (p[0] + 0.02), p[1], p[2]]; }), r: 0.16, segments: 5 });
  }
  deckOf(g, H, us, top, Q.deck);
  if (!g.near) return;
  scuttles(g, Q, H, 3.9, -40, 34, 3.1, 0.24);
  scuttles(g, Q, H, 2.9, -26, 18, 3.1, 0.22);
  // the name on both bows and on the stern
  for (const s of [1, -1]) {
    const z = 37.5, y = 5.4, t = (Math.atan2(H.half(z - 2, y) - H.half(z + 2, y), 4) * 180) / Math.PI;
    const v = (Math.atan2(H.half(z, y + 0.6) - H.half(z, y - 0.4), 1) * 180) / Math.PI;
    g.push().at(s * (H.half(z, y) + 0.16), y, z).rotY(s * (90 - t)).rotX(v);
    g.text({ text: 'КРАСИН', h: 0.95, w: 6.4, font: 'sans', bold: true, mat: Q.line, z: 0.05 });
    g.pop();
  }
  const st = H.point(0, 4.7);
  g.push().at(0, 0, st[2] - 0.08).rotY(180);
  g.text({ text: 'КРАСИН\nСАНКТ-ПЕТЕРБУРГ', h: 0.5, w: 4.6, y: 4.9, font: 'sans', bold: true, mat: Q.line, z: 0.05 });
  g.pop();
  anchors(g, Q, H, 39.5, 3.6, 1.15);
  // guard rails along the open deck
  for (const s of [1, -1]) rail(g, Q.rail, edge(H, s, -46, 17, 3.2));
  // fenders and mooring lines on the side of the quay
  for (const z of [-28, -14, 0, 14, 26]) fender(g, Q, H.half(z, 1.4) + 0.42, 1.4, z, 0.8);
  line(g, Q, [H.half(42, 7.6) - 0.4, 8.0, 42], [QUAY_X + 4, QUAY_Y + 0.4, 56], 1.0, 0.06);
  line(g, Q, [H.half(36, 7) - 0.4, 7.2, 36], [QUAY_X + 2, QUAY_Y + 0.4, 28], 0.6, 0.06);
  line(g, Q, [H.half(-42, 6) - 0.4, 6.4, -42], [QUAY_X + 4, QUAY_Y + 0.4, -55], 1.0, 0.06);
  line(g, Q, [H.half(-38, 6) - 0.4, 6.2, -38], [QUAY_X + 1, QUAY_Y + 0.4, -30], 0.6, 0.06);
  // windlass, bitts, hatches
  g.mat(Q.iron);
  const fy = H.deck(39);
  g.push().at(0, fy + 0.7, 38.6).rotZ(90);
  g.cyl({ r: 0.55, h: 3.4, y: -1.7, segments: 10 });
  g.cyl({ r: 0.8, h: 0.4, y: -1.0, segments: 12 });
  g.cyl({ r: 0.8, h: 0.4, y: 0.6, segments: 12 });
  g.pop();
  for (const z of [43.2, 33.5, -34, -44]) for (const s of [1, -1]) for (const d of [-0.45, 0.45]) {
    const y = H.deck(z);
    g.cyl({ r: 0.2, h: 0.75, x: s * (H.half(z, y) - 1.4), y, z: z + d, segments: 8 });
  }
}

function houses(g, Q) {
  const win = { w: 0.62, h: 0.8, y: 1.05, step: 2.3, lit: 0.12 }, port = { w: 0.5, h: 0.5, y: 1.55, step: 2.4, round: true };
  const box = (o) => tier(g, Q, { wall: Q.cream, roof: Q.top, ...o });
  const n = g.near ? 5 : g.mid ? 2 : 1;
  // the long house on the main deck, the boat deck over it out to the sides
  box({ plan: roundFront(7.2, 20.5, -26, 4.5, n), y: DECK, h: 2.6, win: port, over: 1.5, edge: Q.cream });
  // on the boat deck: officers' cabins and the casing of the boilers
  const b1 = DECK + 2.72;
  box({ plan: roundFront(5.6, 19.2, 12.0, 3.6, n), y: b1, h: 2.5, win, over: 0.8 });
  box({ plan: [[3.7, 11.5], [3.7, -10.5]], y: b1, h: 2.1, win: port, over: 0.1 });
  box({ plan: [[4.4, -13.5], [4.4, -24.5]], y: b1, h: 2.4, win, over: 0.5 });
  // the captain's deck and the bridge with its wings
  const b2 = b1 + 2.62;
  box({ plan: roundFront(4.9, 18.6, 12.4, 3.2, n), y: b2, h: 2.4, win, over: 0.4 });
  const b3 = b2 + 2.52;
  g.mat(Q.cream);
  g.box({ w: 21.6, h: 0.16, d: 3.6, y: b3 - 0.04, z: 16.2 });
  box({ plan: roundFront(4.4, 18.0, 13.2, 2.6, n), y: b3, h: 2.55, win: { w: 0.95, h: 0.95, y: 1.15, step: 1.15, sides: 'fs', lit: 0.5 }, over: 0.45 });
  if (!g.far) {
    // the wings: their fronts, the cabs at the ends, the stays under them
    for (const s of [1, -1]) {
      g.mat(Q.cream);
      g.box({ w: 6.3, h: 1.1, d: 0.07, x: s * 7.6, y: b3 + 0.12, z: 17.95 });
      g.box({ w: 0.07, h: 1.1, d: 3.5, x: s * 10.75, y: b3 + 0.12, z: 16.2 });
      if (g.near) {
        g.tube({ path: [[s * 10.2, b3, 16.2], [s * 5.5, b2 + 0.1, 16.2]], r: 0.09, segments: 5 });
        rail(g, Q.rail, [[s * 10.7, b3 + 0.12, 14.45], [s * 4.5, b3 + 0.12, 14.45]]);
        g.mat(Q.iron);
        g.cyl({ r: 0.34, h: 0.55, x: s * 9.8, y: b3 + 1.35, z: 17.2, segments: 10 });
      }
    }
  }
  const mon = b3 + 2.67;
  if (g.near) {
    rail(g, Q.rail, [[-4.7, mon, 13.0], [-4.7, mon, 17.4], [-2, mon, 18.4], [2, mon, 18.4], [4.7, mon, 17.4], [4.7, mon, 13.0], [-4.7, mon, 13.0]]);
    g.mat(Q.cream);
    g.cyl({ r: 0.3, h: 1.3, y: mon, z: 16.4, segments: 10 });
    // rails of the boat deck and of the after house
    const bd = DECK + 2.72;
    for (const s of [1, -1]) {
      rail(g, Q.rail, [[s * 8.6, bd, 18.6], [s * 8.6, bd, -27.2]], { step: 2.2 });
      rail(g, Q.rail, [[s * 4.7, bd + 2.4, -13.2], [s * 4.7, bd + 2.4, -24.8]], { step: 2.2 });
      // ladders from deck to deck
      for (const [z0, y0, y1, x] of [[-29.5, DECK, bd, 5.2], [11.5, bd, b2, 5.0], [11.9, b2, b3, 3.6]]) {
        g.mat(Q.rail);
        const run = (y1 - y0) * 0.75;
        g.push().at(s * x, y0, z0).rotX((-Math.atan2(run, y1 - y0) * 180) / Math.PI * (z0 < 0 ? -1 : 1));
        const L = Math.hypot(run, y1 - y0);
        for (const d of [-0.4, 0.4]) g.box({ w: 0.06, h: L, d: 0.16, x: d });
        for (let y = 0.3; y < L; y += 0.32) g.box({ w: 0.8, h: 0.04, d: 0.2, y });
        g.pop();
      }
    }
    rail(g, Q.rail, [[-8.6, bd, -27.2], [8.6, bd, -27.2]], { step: 2.2 });
    // doors of the houses
    g.mat(Q.top);
    for (const s of [1, -1]) for (const z of [9.5, -8, -20]) panel(g, s * 7.2, DECK + 0.15, z + 1.15, s, 0, 0.8, 1.85, 0.04);
  }
  // the lower house at the stern
  box({ plan: [[4.6, -30.5], [4.6, -38.5]], y: DECK, h: 2.5, win: port, over: 0.5 });
  if (g.near) rail(g, Q.rail, [[5.0, DECK + 2.6, -30.2], [5.0, DECK + 2.6, -38.8], [-5.0, DECK + 2.6, -38.8], [-5.0, DECK + 2.6, -30.2], [5.0, DECK + 2.6, -30.2]], { step: 2.2 });
}

function funnels(g, Q) {
  const y0 = DECK + 4.6, y1 = 23.6;
  for (const z of FUNNELS) {
    g.push().at(0, y0, z).rotX(-2.5).scale(1, 1, 1.3);
    const seg = g.seg(22, 10, 7), h = y1 - y0;
    g.mat(Q.buff);
    g.cyl({ r: 1.95, r2: 1.85, h: h * 0.8, segments: seg, caps: false });
    g.mat(Q.black);
    g.cyl({ r: 1.85, r2: 1.82, h: h * 0.2, y: h * 0.8, segments: seg, caps: false });
    g.cyl({ r: 1.7, h: 0.02, y: h - 0.35, segments: seg });
    if (!g.far) {
      g.mat(Q.cream);
      g.cyl({ r: 2.35, r2: 2.2, h: 1.2, segments: seg, caps: false });
      g.mat(Q.black);
      g.torus({ R: 1.84, r: 0.09, y: h, segments: seg, tube: 5 });
      if (g.near) {
        for (const q of [0.33, 0.66]) g.torus({ R: 1.92, r: 0.045, y: h * q, segments: seg, tube: 4 });
        // the steam pipes
        g.mat(Q.buff);
        for (const s of [-1, 1]) g.tube({ path: [[s * 0.7, 0, 2.02], [s * 0.7, h * 0.92, 1.96], [s * 0.7, h * 1.05, 1.96]], r: 0.13, segments: 6 });
        // the red star of the ice-breaking fleet
        g.mat(Q.star);
        for (const s of [1, -1]) {
          const P = [];
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.36 : 0.92;
            P.push([s * 1.97, h * 0.5 + Math.sin(a) * r, (s * Math.cos(a) * r * -1) / 1.3]);
          }
          for (let i = 0; i < 10; i++) {
            const a = P[i], b = P[(i + 1) % 10], c = [s * 1.97, h * 0.5, 0];
            g.face([a, b, c].map((p) => p.slice()));
          }
        }
      }
    }
    g.pop();
    if (g.near) {
      g.mat(Q.wire);
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) g.tube({ path: [[sx * 1.5, y1 - 2.6, z + sz * 1.2], [sx * 7.8, DECK + 2.9, z + sz * 5]], r: 0.03, segments: 3 });
    }
  }
}

function masts(g, Q) {
  const mast = (z, y0, top, plat, rake, yard) => {
    g.push().at(0, y0, z).rotX(-rake);
    g.mat(Q.buff);
    g.cyl({ r: 0.46, r2: 0.3, h: plat - y0, segments: g.seg(12, 6, 4), caps: false });
    g.cyl({ r: 0.2, r2: 0.09, h: top - plat, y: plat - y0, segments: g.seg(8, 5, 3) });
    if (!g.far) {
      g.mat(Q.cream);
      g.cyl({ r: 0.95, r2: 1.05, h: 0.9, y: plat - y0 - 0.4, segments: g.seg(12, 7) });
      g.mat(Q.black);
      g.push().at(0, yard - y0, 0).rotZ(90);
      g.cyl({ r: 0.1, h: 8.4, y: -4.2, segments: g.seg(6, 4) });
      g.pop();
    }
    g.pop();
  };
  const fy = H.deck(FORE);
  mast(FORE, fy, 31, 20.5, 2.5, 24.5);
  mast(MAIN, DECK + 5.2, 29.5, 19.5, 2.5, 23);
  // the tripod with the radar over the bridge
  if (!g.far) {
    g.mat(Q.cream);
    g.cyl({ r: 0.22, r2: 0.14, h: 5.6, y: 16, z: 13.4, segments: g.seg(8, 5) });
    g.box({ w: 2.6, h: 0.22, d: 0.35, y: 19.4, z: 13.5 });
    // derricks lying along the hold on their crutches and the cargo crane of the stern
    g.mat(Q.buff);
    for (const s of [1, -1]) {
      g.tube({ path: [[s * 0.8, fy + 2.2, FORE - 0.6], [s * 1.9, DECK + 4.2, 22.2]], r: 0.2, segments: g.seg(8, 4) });
      g.tube({ path: [[s * 0.8, DECK + 6.6, MAIN - 0.6], [s * 1.6, DECK + 4.4, -36]], r: 0.2, segments: g.seg(8, 4) });
    }
  }
  if (!g.near) return;
  g.mat(Q.wire);
  for (const s of [1, -1]) {
    for (const d of [-2.2, -0.8, 0.8]) {
      const z = FORE + d, y = H.deck(z);
      g.tube({ path: [[s * 0.3, 20, FORE - 0.6], [s * (H.half(z, y) - 0.3), y + 0.4, z]], r: 0.03, segments: 3 });
      g.tube({ path: [[s * 0.3, 19, MAIN - 0.6], [s * 8.2, DECK + 2.9, MAIN + d * 1.4]], r: 0.03, segments: 3 });
    }
  }
  // stays: stem to foremast, foremast to mainmast (the aerial), mainmast to the stern
  for (const p of [[[0, H.top(1) + 0.9, BOW - 1], [0, 29.5, FORE - 1]], [[0, 30.4, FORE - 1.2], [0, 29.2, MAIN - 1]], [[0, 28.6, MAIN - 1.1], [0, H.top(0) + 1, STERN + 2]], [[0, 20.5, FORE - 0.7], [0, 17.2, 17]]]) g.tube({ path: p, r: 0.03, segments: 3 });
  // the coaming of the hold with its hatch covers
  g.mat(Q.hatch);
  g.box({ w: 5.6, h: 1.0, d: 6.2, y: H.deck(25.4) - 0.1, z: 25.4 });
  g.mat(Q.canvas);
  g.box({ w: 5.2, h: 0.12, d: 5.8, y: H.deck(25.4) + 0.9, z: 25.4 });
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  hull(g, Q);
  houses(g, Q);
  funnels(g, Q);
  masts(g, Q);
  const bd = DECK + 2.72;
  if (!g.far) {
    for (const s of [1, -1]) for (const z of [8, -1.5, -11, -20.5]) boat(g, Q, s * 6.9, bd + 0.95, z, 7.6, g.near ? s : 0, 1.5);
    const flagAt = H.point(0, H.top(0));
    flag(g, Q, 0, flagAt[1], flagAt[2] + 0.6, 6.2, 3.6, 2.4, tricolour(Q), -8);
    const by = H.top(1);
    flag(g, Q, 0, by + 0.9, BOW - 1.6, 4.4, 1.9, 1.25, tricolour(Q));
    gangway(g, Q, H.half(-6, DECK) - 0.3, DECK + 0.05, QUAY_X + 1.2, QUAY_Y + 0.05, -6, 1.6);
    gangway(g, Q, H.half(-24, DECK) - 0.3, DECK + 0.05, QUAY_X + 1.2, QUAY_Y + 0.05, -24, 1.6);
  }
  if (g.near) {
    for (const [x, z, h, r] of [[4.9, 10.4, 2.6, 0.42], [4.9, 1.5, 2.6, 0.42], [4.9, -9, 2.6, 0.42]]) for (const s of [1, -1]) cowl(g, Q, s * x, bd, z, h, r);
    for (const s of [1, -1]) cowl(g, Q, s * 3.6, H.deck(28.5), 28.5, 1.7, 0.36);
  }
  return g;
}

export function collision(c) {
  const ring = hullRing(H, DECK, 30, 0.15);
  c.ring(ring, -3, DECK + 0.9);
  c.floor(ring, DECK);
  c.box({ x: 0, z: -2.75, w: 14.4, d: 46.5, y0: DECK, y1: DECK + 2.7 });
  c.box({ x: 0, z: 15.6, w: 10.6, d: 7, y0: DECK + 2.7, y1: 16 });
  c.box({ x: 0, z: -34.5, w: 9.2, d: 8, y0: DECK, y1: DECK + 2.6 });
  for (const z of FUNNELS) c.cylinder({ x: 0, z, r: 2.1, y0: DECK + 4, y1: 23 });
  for (const z of [-6, -24]) {
    const x0 = H.half(z, DECK) - 0.3;
    c.ramp([QUAY_X + 1.2, QUAY_Y, z - 0.8], [x0, DECK, z - 0.8], [x0, DECK, z + 0.8], [QUAY_X + 1.2, QUAY_Y, z + 0.8]);
  }
}
