/**
 * Bronze reliefs with a story: ships, clouds, water, flags, men on foot and on horseback, wings, each squeezed into the
 * depth of the panel. Used by the pedestals of Peter I at the castle (Gangut, Poltava) and of Alexander Nevsky.
 */
import { grid } from '../../kit/figure/mesh.js';
import { lockMesh, strap } from './dress.js';
import { prng } from './clay.js';

const TAU = Math.PI * 2;

/**
 * The tools of a relief with a scene in it (`reliefOn` in ornament.js gives `place`): `iw`, `ih` the size of the field
 * inside the frame (metres), `m` the width of the frame at the foot. All places are `[u, v]` in shares of the field, from
 * its lower left corner; depths in metres off its ground.
 */
export function sceneTools(g, F, place, iw, ih, m = 0.085) {
  const U = (u) => (u - 0.5) * iw, V = (v) => m + v * ih;
  const rnd = prng(77);
  /** Draw in the frame of the whole panel: x to the right, y up (metres from its lower left corner), z out. */
  const sheet = (fn) => place(0, 0, 1, () => fn((u, v, z = 0.02) => [U(u), V(v), z]));
  const line = (p, w, th, n) => strap(g, F, null, p, w, th, { free: true, up: [0, 0, 1], n: n || p.length - 1 });
  /** A three-cornered hat on a man `h` metres high. */
  const hat = (h) => g.lathe({ profile: [[0.05, 0.945], [0.088, 0.965], [0.082, 0.985], [0.05, 0.96], [0.045, 1.0], [0.02, 1.018], [0, 1.02]].map(([a, b]) => [a * h, b * h]), sides: 3 });
  const T = {
    g, F, U, V, sheet, line, rnd,
    lion(u, v, h) {
      place(U(u), V(v), 0.4, () => { g.push().rotY(-70); g.withLod('mid', () => g.lion({ h, pose: 'lie', detail: 'low' })); g.pop(); });
    },
    figure(u, v, depth, deg, h, pose, o = {}) {
      place(U(u), V(v), depth, () => {
        g.push();
        g.at(0, 0, (o.z || 0) / depth);
        if (o.roll) g.rotZ(o.roll);
        g.rotY(deg);
        const { roll, fine, z, tricorne, ...rest } = o, opt = { h, pose, detail: 'low', seed: Math.floor(rnd() * 90), dress: 'frock', ...rest };
        if (fine) g.figure(opt);
        else g.withLod('mid', () => g.figure(opt));
        if (tricorne) hat(h);
        g.pop();
      });
    },
    horse(u, v, depth, deg, h, pose, rider) {
      place(U(u), V(v), depth, () => {
        g.push().rotY(deg);
        const p = g.horse({ h, detail: 'low', pose: { base: pose } });
        if (rider) {
          const s = (p && p.seat) || [0, h * 0.96, 0], H = h * (rider.k || 1.08), { k: _k, fine, ...o } = rider;
          g.push().at(s[0], s[1] - H * 0.47, s[2]);
          const opt = { h: H, detail: 'low', dress: fine ? 'uniform' : 'frock', ...o };
          if (fine) g.figure(opt);
          else g.withLod('mid', () => g.figure(opt));
          hat(H);
          g.pop();
        }
        g.pop();
      });
    },
    /** A bank of cloud: round billows. */
    cloud(u, v, a, b, n = 7, seed = 1) {
      const r = prng(seed * 31 + 7);
      n = Math.round(n * 2.2);
      sheet((P) => {
        for (let i = 0; i < n; i++) {
          const x = u + (r() - 0.5) * 2 * a, y = v + (r() - 0.5) * 2 * b, R = (0.014 + 0.026 * r() * r()) * iw, c = P(x, y, 0.0), rows = [];
          for (const [k, z] of [[1, 0], [0.9, 0.26], [0.55, 0.42], [0.03, 0.46]]) rows.push(Array.from({ length: 9 }, (_, j) => { const t = (j / 9) * TAU, q = 1 + 0.12 * Math.sin(3 * t + i); return [c[0] - Math.sin(t) * R * k * q * 1.25, c[1] + Math.cos(t) * R * k * q * 0.8, z * R]; }));
          grid(g, F, rows, { closed: true, cav: rows.map((q, j) => q.map(() => (j ? 0.05 : 0.6))) });
        }
      });
    },
    /** The sea (or trodden ground): a field of short waves from `v0` down to the frame, rougher towards the spectator. */
    waves(v0, amp, k = 1) {
      const nx = 46, ny = 15, rows = [], cav = [];
      sheet((P) => {
        for (let j = 0; j <= ny; j++) {
          const row = [], cr = [];
          for (let i = 0; i <= nx; i++) {
            const u = i / nx, e = j / ny, v = v0 * (1 - e), a = amp * (0.25 + 1.2 * e * e);
            const w = Math.sin(u * 34 * k + Math.sin(e * 9 + u * 7) * 1.7 + j * 1.9) * Math.sin(u * 15 * k - e * 14), c = Math.pow(Math.abs(w), 0.7);
            row.push(P(u, v + 0.012 * w * e, 0.012 + a * c + 0.02 * e));
            cr.push(0.75 * (1 - c));
          }
          rows.push(row);
          cav.push(cr);
        }
      });
      place(0, 0, 1, () => grid(g, F, rows, { closed: false, flip: true, cav }));
    },
    /** A sail, a flag: cloth in folds along `path`. */
    cloth(path, w, o = {}) {
      sheet((P) => lockMesh(g, F, path.map(([u, v, z]) => P(u, v, z || 0.035)), w * iw, 0.034, { up: [0, 0, 1], rows: 9, seg: 14, ridges: 5, cut: 0.7, root: 0.8, full: 0.5, tip: 0.7, ...o }));
    },
    /** A ship: a hull from `u0` (stern) to `u1` (bow), masts at `m` = `[u, top]`, `s` its scale. */
    ship(u0, u1, v, s, m, o = {}) {
      const d = Math.sign(u1 - u0), l = Math.abs(u1 - u0);
      sheet((P) => {
        const hull = [[0, 0.055], [0.02, 0.05], [0.3, 0.022], [0.7, 0.02], [0.93, 0.045], [1.05, 0.075]].map(([t, h]) => [u0 + d * l * t, v + h * s]);
        const keel = [[0.03, 0.0], [0.05, -0.02], [0.3, -0.035], [0.7, -0.034], [0.88, -0.018], [1.03, 0.066]].map(([t, h]) => [u0 + d * l * t, v + h * s]);
        const row = (q, z) => q.map(([a, b]) => P(a, b, z)), mid = hull.map((a, i) => [(a[0] + keel[i][0]) / 2, (a[1] + keel[i][1]) / 2 + 0.006]);
        grid(g, F, [row(hull, 0.0), row(hull, 0.05), row(mid, 0.072), row(keel, 0.03)], { closed: false, flip: d > 0, cav: [[0.3, 0.3, 0.3, 0.3, 0.3, 0.3], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0.6, 0.6, 0.6, 0.6, 0.6, 0.6]] });
        for (const q of [0.0, 0.5]) line(hull.map(([a, b], i) => P(a, b + (keel[i][1] - b) * q, 0.056 + 0.02 * q)), 0.012, 0.014);
        for (const [mu, mt] of m) {
          line([P(mu, v + 0.02 * s, 0.04), P(mu, mt, 0.03)], 0.016, 0.018, 1);
          for (const q of [-1, 1]) for (const e of [0.35, 0.8]) line([P(mu + q * e * 0.035 * s, v + 0.03 * s, 0.03), P(mu, mt - 0.03, 0.026)], 0.005, 0.006, 1);
          line([P(mu - 0.06 * s, mt - 0.03 * s, 0.03), P(mu + 0.065 * s, mt - 0.21 * s, 0.03)], 0.008, 0.01, 1);
        }
      });
      for (const [mu, mt] of m) {
        T.cloth([[mu, mt - 0.012, 0.03], [mu - 0.02 * s, mt - 0.002, 0.04], [mu - 0.042 * s, mt - 0.016, 0.03], [mu - 0.062 * s, mt - 0.006, 0.03]], 0.0085 * s, { rows: 6, seg: 6, ridges: 0, root: 1, tip: 0.3 });
        if (o.bare) continue;
        // the lateen sail half furled on its yard, one bay of canvas under the next
        for (const [e, l] of [[0.12, 0.07], [0.42, 0.1], [0.72, 0.085]]) {
          const x = mu + (-0.06 + 0.125 * e) * s, y = mt - (0.03 + 0.18 * e) * s;
          T.cloth([[x, y], [x + 0.012 * s, y - l * 0.6 * s, 0.05], [x + 0.004 * s, y - l * 1.25 * s, 0.03]], 0.019 * s, { rows: 5, seg: 8, ridges: 3, root: 0.8, full: 0.5, tip: 0.35, ph: e * 9 });
        }
      }
    },
    /** A wing of three rows of quills from the shoulder `a` to the tip `b`. */
    wing(a, b, w) {
      sheet((P) => {
        for (let i = 0; i < 8; i++) {
          const t = i / 7, r = P(a[0] + (b[0] - a[0]) * t * 0.7, a[1] + (b[1] - a[1]) * t * 0.7, 0.05), l = w * (0.65 + 0.5 * t);
          const dx = (b[0] - a[0]) * 0.6 * t, dy = -l * (1 - 0.55 * t);
          lockMesh(g, F, [r, [r[0] + dx * iw * 0.35, r[1] + dy * 0.5, 0.055], [r[0] + dx * iw * 0.6, r[1] + dy, 0.03]], 0.022, 0.009, { up: [0, 0, 1], rows: 4, seg: 5, ridges: 0, root: 0.8, tip: 0.3 });
        }
        lockMesh(g, F, [P(a[0], a[1], 0.05), P(a[0] + (b[0] - a[0]) * 0.4, a[1] + (b[1] - a[1]) * 0.55 + 0.02, 0.07), P(b[0], b[1], 0.04)], 0.026, 0.02, { up: [0, 0, 1], rows: 6, seg: 6, ridges: 0, root: 0.8, tip: 0.2 });
      });
    },
  };
  return T;
}
