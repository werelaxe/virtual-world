/**
 * The ways off the lanes: from the river to the stations of the night flotilla and home again, from the pier of the
 * hydrofoils to their lane and back. Worked out once, in the worker, after the survey. DOM-free.
 *
 * ```js
 * const links = buildLinks({ lanes, stations: plan.stations, pier, isWater, bridges });   // plain arrays
 * new BoatSim({ ..., links });
 * ```
 */
import { linkLane, Lane } from './lanes.js';

/** Turning circle of an excursion ship leaving its station, metres. */
const RADIUS = 30;
const TAU = Math.PI * 2;

const mod = (a) => ((a % TAU) + TAU) % TAU;

/**
 * The shortest way of a ship that can turn no tighter than `R`: an arc, a straight, an arc (Dubins).
 * @param {{x: number, z: number, hx: number, hz: number}} a @param {{x: number, z: number, hx: number, hz: number}} b
 * @param {number} R
 * @returns {{length: number, at: (s: number, out: {x: number, z: number}) => void}|null}
 */
export function dubins(a, b, R) {
  // in a frame where headings are angles from +x towards +z (a turn to the right is positive)
  const ta = Math.atan2(a.hz, a.hx);
  const tb = Math.atan2(b.hz, b.hx);
  let best = null;
  for (const [p, q] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    // centres of the two circles: to the right of the heading for p = 1
    const ax = a.x - Math.sin(ta) * R * p;
    const az = a.z + Math.cos(ta) * R * p;
    const bx = b.x - Math.sin(tb) * R * q;
    const bz = b.z + Math.cos(tb) * R * q;
    const dx = bx - ax;
    const dz = bz - az;
    const D = Math.hypot(dx, dz);
    const base = Math.atan2(dz, dx);
    let dir;
    let run;
    if (p === q) {
      dir = base;
      run = D;
    } else {
      if (D < 2 * R) continue;
      dir = base + p * Math.asin((2 * R) / D);
      run = Math.sqrt(D * D - 4 * R * R);
    }
    const u = p > 0 ? mod(dir - ta) : mod(ta - dir);
    const v = q > 0 ? mod(tb - dir) : mod(dir - tb);
    const length = R * u + run + R * v;
    if (best && best.length <= length) continue;
    best = { length, p, q, u, run, ax, az, bx, bz, dir };
  }
  if (!best) return null;
  const { p, q, u, run, ax, az, bx, bz, dir } = best;
  // where the straight begins
  const sx = ax + Math.sin(dir) * R * p;
  const sz = az - Math.cos(dir) * R * p;
  return {
    length: best.length,
    at(s, out) {
      if (s < R * u) {
        const t = ta + (p * s) / R;
        out.x = ax + Math.sin(t) * R * p;
        out.z = az - Math.cos(t) * R * p;
      } else if (s < R * u + run) {
        out.x = sx + Math.cos(dir) * (s - R * u);
        out.z = sz + Math.sin(dir) * (s - R * u);
      } else {
        const t = dir + (q * (s - R * u - run)) / R;
        out.x = bx + Math.sin(t) * R * q;
        out.z = bz - Math.cos(t) * R * q;
      }
    },
  };
}

/** Points of a lane or way as plain arrays (they are sent from the worker). */
function raw(x, z, length) {
  return { n: x.length, step: length / (x.length - 1), length, x: Float32Array.from(x), z: Float32Array.from(z), zones: [] };
}

function sample(way) {
  const n = Math.max(8, Math.round(way.length / 2) + 1);
  const x = [];
  const z = [];
  const o = { x: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    way.at((way.length * i) / (n - 1), o);
    x.push(o.x);
    z.push(o.z);
  }
  return raw(x, z, way.length);
}

/** A Lane from the arrays of buildLinks. */
export function laneOf(r) {
  if (!r) return null;
  const n = r.n;
  const lane = new Lane({ id: 'link', closed: false, n, step: r.step, length: r.length, x: r.x, z: r.z, half: new Float32Array(n).fill(120), edge: new Int32Array(n), spread: new Float32Array(n), types: [], crossings: [], gates: [] }, ['']);
  lane.zones = r.zones || [];
  return lane;
}

/**
 * @param {Object} o
 * @param {Object} o.lanes makeLanes result
 * @param {Object[]} o.stations plan.stations
 * @param {{x: number, z: number, hx: number, hz: number}|null} o.pier
 * @param {{x: number, z: number, hx: number, hz: number}|null} [o.pier2] of the catamarans: `second`, `{pier, out, back}`
 * @param {(x: number, z: number) => boolean} o.isWater
 * @param {Iterable<{ax: ArrayLike<number>, hw: number[]}>} [o.bridges] decks (planar axis: east, north)
 * @param {Object[]} [o.guests] ships that lie in the river on some days (`plan.moored` with `days`): a station whose ways they
 *   bar is `barred` then
 * @returns {{stations: Object[], pier: Object|null, out: Object|null, back: Object|null}} `stations`: the given ones
 *   with `link` (from the lane `neva` at `from` metres) and `exit` `{astern, way, at}`; `out`, `back`: `{way, at}`; `zones`: per lane
 *   where the way of the convoy is shared or crossed
 */
export function buildLinks({ lanes, stations, pier, pier2 = null, isWater, bridges = [], guests = [] }) {
  const out = { stations: [], pier: null, out: null, back: null, second: null, zones: {} };
  // only what lies about the stations matters
  let cx = 0;
  let cz = 0;
  for (const s of stations) (cx += s.x / stations.length), (cz += s.z / stations.length);
  const about = (x, z) => Math.hypot(x - cx, z - cz) < 700;
  const decks = [];
  for (const b of bridges) if (b.ax && b.hw && (about(b.ax[0], -b.ax[1]) || about(b.ax[b.ax.length - 2], -b.ax[b.ax.length - 1]))) decks.push(b);
  const underDeck = (x, z, m) => {
    for (const b of decks) {
      const ax = b.ax;
      for (let i = 2; i < ax.length; i += 2) {
        const dx = ax[i] - ax[i - 2];
        const dz = -(ax[i + 1] - ax[i - 1]);
        const l = Math.hypot(dx, dz) || 1;
        const px = x - ax[i - 2];
        const pz = z + ax[i - 1];
        const s = (px * dx + pz * dz) / l;
        if (s > -20 && s < l + 20 && Math.abs(px * dz - pz * dx) / l < Math.max(b.hw[0], b.hw[1]) + m) return true;
      }
    }
    return false;
  };
  const wet = (w, aside, from = 0, to = w.n) => {
    for (let i = from; i < to; i += 3) {
      const j = Math.min(w.n - 1, i + 1);
      const k = Math.max(0, i - 1);
      const l = Math.hypot(w.x[j] - w.x[k], w.z[j] - w.z[k]) || 1;
      const hx = (w.x[j] - w.x[k]) / l;
      const hz = (w.z[j] - w.z[k]) / l;
      if (!isWater(w.x[i] - hz * aside, w.z[i] + hx * aside) || !isWater(w.x[i] + hz * aside, w.z[i] - hx * aside)) return false;
    }
    return true;
  };
  const neva = lanes.neva && lanes.neva.lane;
  const convoy = lanes['convoy-up'] && lanes['convoy-up'].lane;
  const ships = [];
  if (convoy) for (let i = 0; i < convoy.n; i += 5) if (about(convoy.x[i], convoy.z[i])) ships.push(convoy.x[i], convoy.z[i]);
  const nearConvoy = (x, z, m) => {
    for (let i = 0; i < ships.length; i += 2) {
      const dx = ships[i] - x;
      const dz = ships[i + 1] - z;
      if (dx * dx + dz * dz < m * m) return true;
    }
    return false;
  };
  /** Ships still lying in their places when `st` leaves (links are used rear rank first, then from the lane outwards). */
  const inWay = (st, x, z) => {
    for (const o of stations) {
      if (o === st || o.rank > st.rank || (o.rank === st.rank && o.aside < st.aside)) continue;
      const dx = x - o.x;
      const dz = z - o.z;
      if (Math.abs(dx * o.hx + dz * o.hz) < 27 && Math.abs(dz * o.hx - dx * o.hz) < 8.5) return true;
    }
    return false;
  };
  if (neva) {
    const L = neva;
    // how far each lies from the lane: the near ones leave first
    stations = stations.map((st) => {
      let aside = Infinity;
      for (let i = 0; i < L.n; i += 3) aside = Math.min(aside, Math.hypot(L.x[i] - st.x, L.z[i] - st.z));
      return { ...st, aside };
    }).filter((st) => st.aside > 11); // (nobody lies on the lane itself)
    for (const st of stations) {
      const e = { ...st, link: null, from: 0, exit: null };
      out.stations.push(e);
      // the way in: off the lane that runs towards the bridge
      let best = null;
      for (let i = 0; i < L.n; i += 5) {
        const dx = st.x - L.x[i];
        const dz = st.z - L.z[i];
        const ahead = dx * st.hx + dz * st.hz;
        const aside = Math.abs(-dx * st.hz + dz * st.hx);
        if (ahead < 90 || ahead > 420) continue;
        if (L.hx[i] * st.hx + L.hz[i] * st.hz < 0.7 || aside > ahead * 0.55) continue;
        const cost = Math.abs(ahead - 200) + aside * 1.5;
        if (!best || cost < best.cost) best = { cost, i };
      }
      if (!best) continue;
      const way = linkLane({ x: L.x[best.i], z: L.z[best.i], hx: L.hx[best.i], hz: L.hz[best.i] }, st);
      if (!wet(way, 5)) continue;
      e.link = raw(way.x, way.z, way.length);
      e.from = best.i * L.step;
      // the way home: some way astern, then round (or on under the side spans) to the lane
      best = null;
      const p = { x: 0, z: 0, hx: 0, hz: 0 };
      const o = { x: 0, z: 0, hx: 0, hz: 0 };
      for (const astern of [0, 25, 50, 75, 100, 130]) {
        if (astern > way.length - 4) break;
        way.at(way.length - astern, 0, p);
        let back = 0;
        for (let a = 4; a <= astern; a += 5) {
          way.at(way.length - a - 16, 0, o);
          if (inWay(st, o.x, o.z)) back++;
        }
        for (let i = 0; i < L.n; i += 8) {
          const d = Math.hypot(L.x[i] - p.x, L.z[i] - p.z);
          if (d < 40 || d > 300) continue;
          if (underDeck(L.x[i], L.z[i], 12)) continue;
          const w = dubins(p, { x: L.x[i], z: L.z[i], hx: L.hx[i], hz: L.hz[i] }, RADIUS);
          if (!w) continue;
          const cost = w.length + astern * 2.2 + back * 60;
          if (best && cost >= best.cost) continue;
          const s = sample(w);
          let ok = wet(s, 9);
          let cross = 0;
          for (let k = 0; ok && k < s.n; k += 4) {
            if (underDeck(s.x[k], s.z[k], 14)) ok = false;
            else {
              if (nearConvoy(s.x[k], s.z[k], 12)) cross++;
              if (inWay(st, s.x[k], s.z[k])) cross += 4;
            }
          }
          if (!ok || (best && cost + cross * 60 >= best.cost)) continue;
          best = { cost: cost + cross * 60, astern, way: s, at: i * L.step };
        }
      }
      if (best) e.exit = { astern: best.astern, way: best.way, at: best.at };
      for (const g of guests) if (g.days && [e.link, e.exit && e.exit.way].some((w) => w && passes(w, g, 9))) e.barred = g.days;
    }
  }
  const mOut = lanes.meteor && lanes.meteor.lane;
  const mBack = lanes['meteor-back'] && lanes['meteor-back'].lane;
  const ferry = (pier) => {
    const out = { pier: null, out: null, back: null };
    if (!pier || !mOut) return out;
    // the hydrofoil lies along the wall: which way its bows point depends on the way that is free
    for (const f of [1, -1]) {
      const P = { x: pier.x, z: pier.z, hx: pier.hx * f, hz: pier.hz * f };
      let best = null;
      for (let i = 0; i < mOut.n; i += 4) {
        const dx = mOut.x[i] - P.x;
        const dz = mOut.z[i] - P.z;
        const d = Math.hypot(dx, dz);
        if (d < 110 || d > 420 || dx * P.hx + dz * P.hz < 0) continue;
        const w = dubins(P, { x: mOut.x[i], z: mOut.z[i], hx: mOut.hx[i], hz: mOut.hz[i] }, 70);
        if (!w || (best && w.length >= best.w.length) || w.length > 520) continue;
        const s = sample(w);
        if (!wet(s, 7, 12)) continue;
        best = { w, s, at: i * mOut.step };
      }
      if (!best || (out.out && out.out.way.length <= best.w.length)) continue;
      out.pier = P;
      out.out = { way: best.s, at: best.at };
    }
    if (out.out && mBack) {
      const P = out.pier;
      // it comes round and lays itself along the wall: the last 40 m straight beside it
      let best = null;
      for (let i = 0; i < mBack.n; i += 4) {
        const d = Math.hypot(mBack.x[i] - P.x, mBack.z[i] - P.z);
        if (d < 60 || d > 420) continue;
        for (const R of [55, 42]) {
          const w = dubins({ x: mBack.x[i], z: mBack.z[i], hx: mBack.hx[i], hz: mBack.hz[i] }, P, R);
          if (!w || (best && w.length >= best.w.length) || w.length > 700) continue;
          const s = sample(w);
          if (!wet(s, 8, 0, s.n - 22)) continue;
          best = { w, s, at: i * mBack.step };
        }
      }
      if (best) out.back = { way: best.s, at: best.at };
    }
    return out;
  };
  Object.assign(out, ferry(pier));
  if (pier2) out.second = ferry(pier2);
  // where the way of the convoy is shared or crossed
  const big = ['convoy-up', 'convoy-down'].map((id) => lanes[id] && lanes[id].lane).filter(Boolean);
  if (big.length) {
    for (const id in lanes) if (!id.startsWith('convoy')) out.zones[id] = zonesOf(lanes[id].lane, big);
    for (const e of out.stations) {
      if (e.link) e.link.zones = zonesOf(e.link, big);
      if (e.exit) e.exit.way.zones = zonesOf(e.exit.way, big);
    }
    for (const w of [out.out, out.back, out.second && out.second.out, out.second && out.second.back]) if (w) w.way.zones = zonesOf(w.way, big);
  }
  return out;
}

/** Does a way come within `m` metres of the hull of a ship that lies still? */
function passes(w, g, m) {
  for (let i = 0; i < w.n; i += 2) {
    const dx = w.x[i] - g.x;
    const dz = w.z[i] - g.z;
    if (Math.abs(dx * g.hx + dz * g.hz) < g.length / 2 + m && Math.abs(-dx * g.hz + dz * g.hx) < g.beam / 2 + m) return true;
  }
  return false;
}

/** Half the width of the water a ship of the convoy needs, with the beam of the other, metres. */
const SHIP_WAY = 16;

/**
 * Stretches of a way that lie within the way of the convoy.
 * @param {{n: number, step: number, length: number, closed?: boolean, x: Float32Array, z: Float32Array}} w
 * @param {Lane[]} big lanes of the convoy
 * @returns {{s0: number, s1: number, k: number, c0: number, c1: number}[]} metres of the way, and of the lane `big[k]`
 */
export function zonesOf(w, big) {
  const res = [];
  const D = 3; // points of the way taken at once
  big.forEach((L, k) => {
    // the points of the big lane in a coarse grid
    const G = 64;
    const grid = new Map();
    for (let i = 0; i < L.n; i += 2) {
      const key = Math.floor(L.x[i] / G) * 4096 + Math.floor(L.z[i] / G);
      (grid.get(key) || grid.set(key, []).get(key)).push(i);
    }
    let cur = null;
    const list = [];
    for (let i = 0; i < w.n; i += D) {
      const gx = Math.floor(w.x[i] / G);
      const gz = Math.floor(w.z[i] / G);
      let bd = SHIP_WAY * SHIP_WAY;
      let bi = -1;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const cell = grid.get((gx + a) * 4096 + gz + b);
          if (!cell) continue;
          for (const j of cell) {
            const d = (L.x[j] - w.x[i]) ** 2 + (L.z[j] - w.z[i]) ** 2;
            if (d < bd) (bd = d), (bi = j);
          }
        }
      }
      if (bi < 0) {
        cur = null;
        continue;
      }
      const s = i * w.step;
      const c = bi * L.step;
      if (!cur) list.push((cur = { s0: s, s1: s, k, c0: c, c1: c }));
      cur.s1 = s + D * w.step;
      cur.c0 = Math.min(cur.c0, c);
      cur.c1 = Math.max(cur.c1, c);
    }
    // two with a short gap between them are one
    for (const z of list) {
      const last = res[res.length - 1];
      if (last && last.k === k && z.s0 - last.s1 < 150) {
        last.s1 = z.s1;
        last.c0 = Math.min(last.c0, z.c0);
        last.c1 = Math.max(last.c1, z.c1);
      } else res.push(z);
    }
  });
  return res;
}
