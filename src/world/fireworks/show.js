/**
 * The programme of a show of fireworks (pure, DOM-free): which shell leaves the beach at which second, how high it
 * opens and with what stars. A show is written once from its id and stays the same for ever.
 *
 * The figures are those of display shells of 125-250 mm, which open 100-300 m up and 100-200 m wide [E]; docs/style/life.md
 * 10.3 asks for bursts 150-250 m up and ten minutes. Which kinds follow which is made up [E].
 *
 * A star leaves the burst at `R k` m/s and is braked by the air (`k` per second), so it comes to rest `R` metres out and
 * then sinks at `9.8 / k` m/s: `travel()`; the vertex shader of batch.js computes the same.
 */
import { Rng, seedFrom } from '../../core/rng.js';

/** Kinds of shells; the numbers are the codes of the shader. */
export const KIND = Object.freeze({ PEONY: 0, CHRYSANTHEMUM: 1, WILLOW: 2, PALM: 3, CROSSETTE: 4, RING: 5, BROCADE: 6, MINE: 7, STROBE: 8 });

/**
 * Per kind: radius of the ball of stars, m; seconds the stars burn; `k`; seconds of glowing tail behind a star; light of
 * the burst (1 = a peony of 150 mm).
 */
export const KINDS = Object.freeze([
  { name: 'peony', R: [62, 92], life: [2.4, 3.1], k: 2, trail: 0.13, light: 1 },
  { name: 'chrysanthemum', R: [70, 98], life: [3, 3.8], k: 1.6, trail: 0.55, light: 1.1 },
  { name: 'willow', R: [66, 90], life: [5.6, 7], k: 1.15, trail: 1.5, light: 0.9 },
  { name: 'palm', R: [78, 104], life: [3.1, 3.9], k: 1.25, trail: 1.25, light: 1 },
  { name: 'crossette', R: [62, 82], life: [2.6, 3.1], k: 1.1, trail: 0.4, light: 0.7 },
  { name: 'ring', R: [58, 76], life: [2.4, 2.9], k: 2, trail: 0.13, light: 0.8 },
  { name: 'brocade', R: [70, 94], life: [4, 5], k: 1.4, trail: 1, light: 1.1 },
  { name: 'mine', R: [46, 66], life: [1.7, 2.2], k: 0.9, trail: 0.4, light: 0.5 },
  { name: 'strobe', R: [54, 72], life: [4.4, 5.4], k: 2.4, trail: 0.05, light: 0.8 },
]);

/** Seconds after the burst when the stars of a crossette break into four. */
export const SPLIT = 1.05;

/** Colours of stars, linear. */
export const COLOURS = Object.freeze({
  red: [1, 0.055, 0.035],
  green: [0.1, 1, 0.16],
  blue: [0.1, 0.24, 1],
  violet: [0.6, 0.13, 1],
  lemon: [1, 0.84, 0.16],
  orange: [1, 0.34, 0.05],
  gold: [1, 0.55, 0.17],
  silver: [0.86, 0.93, 1],
  turquoise: [0.08, 0.9, 0.75],
  pink: [1, 0.22, 0.38],
});

/**
 * @typedef {Object} Shell
 * @property {number} t second of the show when it leaves the mortar
 * @property {number} rise seconds of the way up (0 for a mine)
 * @property {number} x metres along the line of mortars, `dx` the drift on the way up @property {number} dx
 * @property {number} z metres across it
 * @property {number} h height of the burst above the beach
 * @property {number} kind KIND.* @property {number} R @property {number} life
 * @property {string} a colour of the stars @property {string} b their colour later, or of the heart
 * @property {number} seed 0..1
 */

/** How far a star is from the burst after `t` seconds, and how far it has sunk. */
export function travel(R, k, t) {
  const e = 1 - Math.exp(-k * t);
  return { out: R * e, fall: (9.8 / k) * (t - e / k) };
}

const BRIGHT = ['red', 'green', 'blue', 'violet', 'lemon', 'orange', 'turquoise', 'pink', 'silver'];
/** Pairs that change one into the other, as the shells of the catalogues do. */
const PAIRS = [['red', 'silver'], ['green', 'violet'], ['blue', 'lemon'], ['gold', 'red'], ['gold', 'green'], ['violet', 'lemon'], ['red', 'green'], ['turquoise', 'orange'], ['silver', 'blue'], ['pink', 'turquoise']];

/** A passage: what is fired, how many seconds between the salvoes, how many at once. */
const PASSAGES = [
  { kinds: [KIND.PEONY, KIND.PEONY, KIND.RING], every: 2.3, n: [2, 3], h: [165, 225] },
  { kinds: [KIND.CHRYSANTHEMUM, KIND.PEONY], every: 2.6, n: [2, 3], h: [170, 235] },
  { kinds: [KIND.PALM], every: 3.6, n: [2, 3], h: [150, 200], gold: true },
  { kinds: [KIND.CROSSETTE, KIND.CROSSETTE, KIND.PEONY], every: 2.2, n: [2, 3], h: [155, 215] },
  { kinds: [KIND.STROBE, KIND.RING], every: 3.4, n: [2, 3], h: [165, 220] },
  { kinds: [KIND.WILLOW], every: 5, n: [1, 3], h: [200, 250], gold: true },
  { kinds: [KIND.MINE, KIND.MINE, KIND.PEONY], every: 1.8, n: [3, 5], h: [150, 190] },
  { kinds: [KIND.BROCADE, KIND.CHRYSANTHEMUM], every: 3.4, n: [2, 3], h: [180, 240], gold: true },
];

function shell(r, o) {
  const K = KINDS[o.kind];
  const mine = o.kind === KIND.MINE;
  // (a shell of 150 mm opens 200 m up after 5 s, one of 200 mm at 250 m after 6 s [E])
  const h = mine ? 3 : o.h;
  return {
    t: o.t,
    rise: mine ? 0 : 0.36 * Math.sqrt(h),
    x: o.x,
    dx: mine ? 0 : r.range(-9, 9),
    z: r.range(-6, 6),
    h,
    kind: o.kind,
    R: r.range(K.R[0], K.R[1]) * (o.big || 1),
    life: r.range(K.life[0], K.life[1]),
    a: o.a,
    b: o.b,
    seed: r.next(),
  };
}

/** Colours of one salvo. */
function dress(r, kind, gold) {
  if (kind === KIND.WILLOW || kind === KIND.BROCADE) return ['gold', r.chance(0.3) ? 'silver' : 'gold'];
  if (kind === KIND.STROBE) return ['silver', r.pick(['red', 'green', 'silver'])];
  if (gold && r.chance(0.6)) return ['gold', r.pick(['red', 'green', 'gold', 'silver'])];
  if (r.chance(0.55)) return r.pick(PAIRS);
  const c = r.pick(BRIGHT);
  return [c, c];
}

/** One salvo: `n` shells side by side that open together at the second `at`. */
function salvo(out, r, at, n, p, spread) {
  const kind = r.pick(p.kinds);
  const [a, b] = dress(r, kind, p.gold);
  const h = r.range(p.h[0], p.h[1]);
  const width = Math.min(1, 0.35 + 0.22 * n) * spread;
  // across the river one after another now and then: a run
  const run = n > 2 && r.chance(0.35) ? 0.22 * r.sign() : 0;
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? r.range(-0.5, 0.5) : (2 * i) / (n - 1) - 1;
    const s = shell(r, { t: 0, kind, x: u * width + r.range(-4, 4), h: Math.min(250, Math.max(150, h * (1 - 0.1 * Math.abs(u)) + r.range(-6, 6))), a: n > 2 && i % 2 ? b : a, b: n > 2 && i % 2 ? a : b });
    s.t = at - s.rise + (run ? Math.abs(run) * (run > 0 ? i : n - 1 - i) : r.range(0, 0.18));
    out.push(s);
  }
}

/** The last half a minute: faster and faster, then a curtain of gold. */
function finale(out, r, from, end, spread) {
  let t = from;
  const kinds = [KIND.PEONY, KIND.CHRYSANTHEMUM, KIND.RING, KIND.CROSSETTE, KIND.PEONY];
  while (t < end - 9) {
    const u = (t - from) / (end - 9 - from);
    salvo(out, r, t, 2 + Math.round(u), { kinds, h: [150, 235] }, spread);
    if (u > 0.4 && r.chance(0.5)) salvo(out, r, t + 0.3, 3, { kinds: [KIND.MINE], h: [0, 0] }, spread);
    t += 1.7 - 0.65 * u;
  }
  // (the whole width of the line at once; the stars hang for seven seconds)
  salvo(out, r, end - 7.4, 7, { kinds: [KIND.WILLOW], h: [215, 235], gold: true }, spread * 1.25);
}

/**
 * The shells of a show in the order they leave the mortars.
 * @param {{id: string, minutes: number, guns?: number}} show @param {number} spread metres to each side of the middle
 * @returns {{shells: Shell[], volleys: number[]}} `volleys`: seconds at which the guns fire
 */
export function writeShow(show, spread) {
  const r = new Rng(seedFrom('salute', show.id));
  const end = show.minutes * 60;
  const out = [];
  const volleys = [];
  if (show.guns) {
    // a volley of the guns, and over it one salvo of the mortars; a second, smaller one before the next volley
    for (let t = 0, k = 0; t < end - 1; t += show.guns, k++) {
      volleys.push(t);
      const p = PASSAGES[(k * 3 + Math.floor(k / 8)) % PASSAGES.length];
      const last = t + show.guns >= end - 1;
      salvo(out, r, t + 5.7, last ? 7 : 4 + (k % 2), last ? { kinds: [KIND.WILLOW], h: [215, 235], gold: true } : p, spread * (last ? 1.25 : 1));
      if (last) break;
      salvo(out, r, t + 7.6, 3, PASSAGES[(k * 5 + 1) % PASSAGES.length], spread);
      salvo(out, r, t + 12.6, 2 + (k % 3 === 0 ? 1 : 0), PASSAGES[(k * 7 + 4) % PASSAGES.length], spread);
      if (k % 2) salvo(out, r, t + 17, 2, PASSAGES[(k * 5 + 3) % PASSAGES.length], spread);
    }
  } else {
    salvo(out, r, 5.6, 5, { kinds: [KIND.CHRYSANTHEMUM], h: [190, 215], gold: true }, spread);
    let t = 9;
    let k = 0;
    let order = r.shuffle(PASSAGES.slice());
    while (t < end - 40) {
      if (k === order.length) {
        k = 0;
        order = r.shuffle(order.slice());
      }
      const p = order[k++];
      const till = Math.min(end - 40, t + r.range(24, 38));
      while (t < till) {
        salvo(out, r, t, r.int(p.n[0], p.n[1]), p, spread);
        t += p.every * r.range(0.8, 1.25);
      }
      t += r.range(0.6, 2);
    }
    // over the passages, every few seconds, one or two big shells of another kind
    const high = [KIND.WILLOW, KIND.BROCADE, KIND.PEONY, KIND.PALM, KIND.CHRYSANTHEMUM, KIND.CROSSETTE];
    for (let u = 14, i = 0; u < end - 42; u += r.range(3.6, 6), i++) {
      salvo(out, r, u, 1 + (i % 2), { kinds: [high[i % high.length]], h: [215, 250], gold: i % 3 !== 2 }, spread);
    }
    finale(out, r, end - 38, end, spread);
  }
  for (const s of out) s.t = Math.max(0, s.t);
  out.sort((a, b) => a.t - b.t);
  return { shells: out, volleys };
}

/**
 * The show that is on or nearest in time.
 * @param {ReadonlyArray<{day: number, at: number, minutes: number}>} shows
 * @param {number} day 1..365 @param {number} hour 0..24
 * @returns {{show: Object, since: number}|null} `since`: seconds since its first shell, negative before it
 */
export function showAt(shows, day, hour) {
  let best = null;
  for (const show of shows) {
    // days run on over the end of the year
    let d = Math.round(day) - show.day;
    if (d > 182) d -= 365;
    else if (d < -182) d += 365;
    const since = (d * 24 + hour - show.at) * 3600;
    const off = since < 0 ? -since : Math.max(0, since - show.minutes * 60);
    if (off < 7200 && (!best || off < best.off)) best = { show, since, off };
  }
  return best ? { show: best.show, since: best.since } : null;
}

/** Whether something burns at this hour. @param {ReadonlyArray<{day: number, from: number, to: number}>} burn */
export const burnsAt = (burn, day, hour) => burn.some((b) => Math.round(day) === b.day && hour >= b.from && hour < b.to);

/** How bright a shell is as a lamp, 0..1.6: `age` seconds after its burst. */
export function flashOf(s, age) {
  if (!(age >= 0) || age > s.life) return 0;
  const K = KINDS[s.kind];
  const u = age / s.life;
  // the bursting charge, then the stars: they burn evenly and go out together
  return K.light * (1.1 * Math.exp(-age * 14) + 0.75 * Math.min(1, age * 8) * (1 - u) * (1 - u * u) + 0.12 * (1 - u));
}
