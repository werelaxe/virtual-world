/**
 * The way of the camera in the opening flight (src/world/opening.js): pure numbers, no three.js, tested by
 * tests/opening.test.js.
 *
 * A path is given by a few keys in the metres of the data (`e` east, `n` north, `h` height over the roadway) with
 * the look at each (`yaw` compass degrees, `pitch` degrees); the pose of the player ends it. Between the keys the
 * position is a smooth curve run by its length, so uneven keys do not make the camera jerk; how fast it is run
 * is `ease`: it starts and ends at rest, is quickest early and spends its last part slowing down over the street.
 */
import { clamp, DEG2RAD } from '../../core/geo.js';

const SEG_SAMPLES = 40;
/** The speed over the flight is tau^A (1 - tau)^B: quickest at A / (A + B), and it stops without a jolt. */
const EASE_A = 1.1;
const EASE_B = 1.9;
const EASE_N = 400;
/** The camera leans into a turn by this many radians for each radian of turn in a whole flight, up to BANK_MAX. */
const BANK = 0.025;
const BANK_MAX = 4.5 * DEG2RAD;

const EASE = (() => {
  const t = new Float64Array(EASE_N + 1);
  const f = (x) => Math.pow(x, EASE_A) * Math.pow(1 - x, EASE_B);
  for (let k = 1; k <= EASE_N; k++) t[k] = t[k - 1] + f((k - 0.5) / EASE_N);
  for (let k = 1; k <= EASE_N; k++) t[k] /= t[EASE_N];
  return t;
})();

/** Share of the way done at the time `tau` (0..1). Monotone, 0 at 0 and 1 at 1, at rest at both ends. */
export function ease(tau) {
  const x = clamp(tau, 0, 1) * EASE_N;
  const k = Math.min(EASE_N - 1, Math.floor(x));
  return EASE[k] + (EASE[k + 1] - EASE[k]) * (x - k);
}

/** Smooth step 0..1. */
export function smooth(x) {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Slopes of a curve through (x, y) that never overshoots a key (Fritsch and Carlson); at rest at both ends. */
function slopes(x, y) {
  const n = x.length, m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
    const d0 = (y[i] - y[i - 1]) / h0, d1 = (y[i + 1] - y[i]) / h1;
    if (d0 * d1 > 0) m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  }
  return m;
}

function hermite(p0, p1, m0, m1, h, t) {
  const t2 = t * t, t3 = t2 * t;
  return p0 * (2 * t3 - 3 * t2 + 1) + p1 * (3 * t2 - 2 * t3) + h * (m0 * (t3 - 2 * t2 + t) + m1 * (t3 - t2));
}

/**
 * @typedef {{e: number, n: number, h: number, yaw: number, pitch: number}} Key
 * @typedef {{x: number, y: number, z: number, yaw: number, pitch: number, roll: number}} Pose world metres, radians
 */

/** A pose to be filled by `FlightPath.at`. @returns {Pose} */
export function newPose() {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
}

export class FlightPath {
  /**
   * @param {Key[]} keys from the start of the flight on
   * @param {{x: number, y: number, z: number, yaw: number, pitch: number}} end the eyes of the player (world, radians)
   */
  constructor(keys, end) {
    const P = keys.map((k) => [k.e, k.h, -k.n]);
    P.push([end.x, end.y, end.z]);
    const n = P.length;
    // knots by the distance of the keys; the slope at a key from its neighbours
    const u = [0];
    for (let i = 1; i < n; i++) u.push(u[i - 1] + Math.max(1e-3, Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])));
    const D = [];
    for (let i = 0; i + 1 < n; i++) D.push([0, 1, 2].map((c) => (P[i + 1][c] - P[i][c]) / (u[i + 1] - u[i])));
    const M = [];
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) M.push(D[i === 0 ? 0 : n - 2]);
      else {
        const a = u[i] - u[i - 1], b = u[i + 1] - u[i];
        M.push([0, 1, 2].map((c) => (D[i - 1][c] * b + D[i][c] * a) / (a + b)));
      }
    }
    // the height never rises again and never dips under the end
    const hs = slopes(u, P.map((p) => p[1]));
    for (let i = 0; i < n; i++) M[i] = [M[i][0], i === 0 ? D[0][1] : hs[i], M[i][2]];
    this._u = u;
    this._P = P;
    this._M = M;
    const N = (n - 1) * SEG_SAMPLES;
    this._N = N;
    this._len = new Float64Array(N + 1);
    this._par = new Float64Array(N + 1);
    let last = P[0];
    const atKey = [0];
    for (let k = 1; k <= N; k++) {
      const seg = Math.floor((k - 1) / SEG_SAMPLES);
      const t = (k - seg * SEG_SAMPLES) / SEG_SAMPLES;
      const p = [0, 1, 2].map((c) => this._coord(seg, t, c));
      this._len[k] = this._len[k - 1] + Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
      this._par[k] = seg + t;
      last = p;
      if (t === 1) atKey.push(this._len[k]);
    }
    /** Length of the way, metres. */
    this.length = this._len[N];
    // the look, keyed on the length; the compass is unwound so that it never turns the long way round
    this._s = atKey.map((l) => l / this.length);
    const yaw = keys.map((k) => k.yaw * DEG2RAD);
    yaw.push(end.yaw);
    for (let i = n - 2; i >= 0; i--) yaw[i] = yaw[i + 1] + Math.atan2(Math.sin(yaw[i] - yaw[i + 1]), Math.cos(yaw[i] - yaw[i + 1]));
    this._yaw = yaw;
    this._pitch = [...keys.map((k) => k.pitch * DEG2RAD), end.pitch];
    this._yawM = slopes(this._s, this._yaw);
    this._pitchM = slopes(this._s, this._pitch);
  }

  _coord(seg, t, c) {
    return hermite(this._P[seg][c], this._P[seg + 1][c], this._M[seg][c], this._M[seg + 1][c], this._u[seg + 1] - this._u[seg], t);
  }

  _look(Y, M, s) {
    const S = this._s;
    let i = 0;
    while (i < S.length - 2 && s > S[i + 1]) i++;
    const h = S[i + 1] - S[i];
    return hermite(Y[i], Y[i + 1], M[i], M[i + 1], h, clamp((s - S[i]) / h, 0, 1));
  }

  /**
   * The camera at the time `tau` of the flight (0 the sky, 1 the street).
   * @param {number} tau
   * @param {Pose} out
   * @returns {Pose}
   */
  at(tau, out) {
    const s = ease(tau);
    const L = s * this.length;
    let a = 0, b = this._N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this._len[m] <= L) a = m;
      else b = m;
    }
    const w = this._len[b] - this._len[a];
    // between two samples the curve is run by its own parameter, so its direction stays smooth
    let q = this._par[a] + (this._par[b] - this._par[a]) * (w > 0 ? clamp((L - this._len[a]) / w, 0, 1) : 0);
    const seg = Math.min(this._P.length - 2, Math.floor(q));
    q -= seg;
    out.x = this._coord(seg, q, 0);
    out.y = this._coord(seg, q, 1);
    out.z = this._coord(seg, q, 2);
    out.yaw = this._look(this._yaw, this._yawM, s);
    out.pitch = this._look(this._pitch, this._pitchM, s);
    const d = 0.01;
    const turn = tau <= d || tau >= 1 - d ? 0 : (this._look(this._yaw, this._yawM, ease(tau + d)) - this._look(this._yaw, this._yawM, ease(tau - d))) / (2 * d);
    out.roll = clamp(-turn * BANK, -BANK_MAX, BANK_MAX) * smooth(Math.min(tau, 1 - tau) / 0.12);
    return out;
  }
}

/** A way down for a city without one of its own: from behind and above the place where the player stands. */
export function defaultKeys(end) {
  const back = (d, side, h, pitch, turn) => {
    const s = Math.sin(end.yaw), c = Math.cos(end.yaw);
    return { e: end.x - s * d + c * side, n: -end.z - c * d - s * side, h: end.y + h, yaw: end.yaw / DEG2RAD + turn, pitch };
  };
  return [back(620, -260, 330, -24, 35), back(380, -190, 230, -24, 28), back(170, -80, 130, -30, 14), back(45, -12, 58, -28, 3), back(8, 0, 18, -14, 0)];
}

/**
 * Seconds for the flight per frame. The engine's `dt` stops at 0.1 s, which would stretch the flight to a minute on a
 * machine that draws two frames a second; this follows the real clock there, but a single long frame (an upload, a
 * shader) is not made good, so the camera never leaps over a piece of the way.
 */
export class Pace {
  constructor() {
    this.start(0);
  }

  start(t) {
    this._t = t;
    this._mean = 0;
  }

  /** @param {number} dt the engine's step @param {number} t real time, both in seconds */
  step(dt, t) {
    const real = Math.max(0, t - this._t);
    this._t = t;
    if (!(real > dt)) return dt;
    if (this._mean === 0) this._mean = dt;
    const out = Math.max(dt, Math.min(real, this._mean * 1.6));
    this._mean += (Math.min(real, 1) - this._mean) * 0.35;
    return out;
  }
}

/**
 * The time of the flight. It runs evenly; while the street is not there yet it slows down before `hold` and waits
 * there, high over the city, until nothing new has arrived for `patience` seconds (`progress()` says that something
 * has), and at most `longest` seconds in all.
 */
export class FlightClock {
  constructor({ seconds = 8, hold = 0.3, patience = 25, longest = 75 } = {}) {
    this.seconds = seconds;
    this.hold = hold;
    this.patience = patience;
    this.longest = longest;
    this.stalled = 0;
    this.tau = 0;
    this.rate = 1 / seconds;
    this.elapsed = 0;
    this.waited = 0;
  }

  /** A piece of the street has arrived: worth waiting on. */
  progress() {
    this.stalled = 0;
  }

  /**
   * @param {number} dt seconds
   * @param {boolean} ready the street of the landing is on screen
   * @returns {number} tau, 0..1, never less than before
   */
  step(dt, ready) {
    // in small steps: one long frame must not carry the camera past the place where it waits
    for (let left = dt; left > 1e-9; left -= 0.05) this._step(Math.min(0.05, left), ready);
    return this.tau;
  }

  _step(dt, ready) {
    this.elapsed += dt;
    const full = 1 / this.seconds;
    const go = ready || this.tau >= this.hold || this.stalled > this.patience || this.waited > this.longest;
    const want = go ? full : Math.min(full, (this.hold - this.tau) / 1.2);
    if (want < full) {
      this.waited += dt;
      this.stalled += dt;
    }
    // slowing is exact (it must not run past the hold), getting under way again takes a second
    this.rate = want < this.rate ? want : Math.min(want, this.rate + full * dt);
    this.tau = Math.min(1, this.tau + this.rate * dt);
  }
}
