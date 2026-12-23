/**
 * What the cast-iron lions of Rossi's palaces stand on, shared by the Mikhailovsky Palace (mikhailovsky-lions.js) and the
 * Yelagin Palace (yelagin-lions.js): the plinth cast with the lion, which carries the mark of the foundry, and the
 * scrolled consoles that lean on the two ends of the pedestal. Read off photographs of the Mikhailovsky pair.
 *
 * Frame: the beast looks along +z; its plinth lies on y = 0.
 */

const TAU = Math.PI * 2;

/** The plinth of a lion of `u` metres at the withers: length, width, height. */
export const plinthOf = (u) => ({ d: 2.24 * u, w: 0.98 * u, h: 0.215 * u, z: 0.06 * u });

/**
 * The plinth, with the foundry's mark cast on both flanks.
 * @param {import('../../../../world/landmark/kit/geo.js').Geo} g
 * @param {{u: number, mat: Object, ink: Object, mark: string[]}} o `mark`: the lines cast on it, from the top
 * @returns {number} the height of its top
 */
export function castPlinth(g, o) {
  const p = plinthOf(o.u);
  g.mat(o.mat);
  g.box({ w: p.w, d: p.d, h: p.h, z: p.z, open: 'b' });
  if (g.near) {
    for (const s of [-1, 1]) {
      g.push().at((s * p.w) / 2, 0, p.z).rotY(s * 90);
      const n = o.mark.length, h = 0.05 * o.u;
      o.mark.forEach((text, i) => g.text({ text, h, x: 0, y: p.h * (n > 2 ? 0.7 - 0.25 * i : 0.6 - 0.32 * i), z: 0.004, mat: o.ink }));
      g.pop();
    }
  }
  return p.h;
}

/** The S of a console in its side view: the middle line from inside the big volute to inside the small one. */
function scrollLine(big, small) {
  const pts = [];
  // the big volute winds outwards, clockwise, and leaves over its top
  for (let i = 0; i <= big; i++) {
    const t = i / big, a = Math.PI / 2 + TAU * 1.45 * (1 - t), r = 0.085 + 0.135 * t;
    pts.push([0.27 + r * Math.cos(a), 0.25 + r * Math.sin(a)]);
  }
  pts.push([0.4, 0.452], [0.53, 0.396], [0.65, 0.295], [0.76, 0.185], [0.86, 0.1], [0.96, 0.055]);
  // the small one winds inwards the other way
  for (let i = 0; i <= small; i++) {
    const t = i / small, a = -Math.PI / 2 + TAU * 1.2 * t, r = 0.105 - 0.065 * t;
    pts.push([1.07 + r * Math.cos(a), 0.155 + r * Math.sin(a)]);
  }
  return pts;
}

/**
 * A scrolled console: a band that rolls up at both ends, its back swollen into `rolls` rolls with a twisted cord in the
 * middle; rosettes in the volutes, a leaf under the bend. It leans with the big volute against the plane x = 0 and runs
 * out along +x for 1.19 m, `depth` metres deep across z, 0.5 m high.
 * @param {import('../../../../world/landmark/kit/geo.js').Geo} g
 * @param {{depth: number, mat: Object, rolls?: number}} o
 */
export function scrollConsole(g, o) {
  const D = o.depth, rolls = o.rolls || 7;
  g.mat(o.mat);
  if (g.far) {
    g.extrude({ pts: [[0, 0], [1.15, 0], [1.15, 0.24], [0.6, 0.3], [0.4, 0.48], [0, 0.48]], z0: -D / 2, z1: D / 2, back: true });
    return;
  }
  const line = scrollLine(g.near ? 26 : 9, g.near ? 18 : 6);
  const n = line.length, per = g.near ? 6 : 2, T = 0.05;
  // the left side of the line is the outside of the big volute: the back of the band
  const nor = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)];
    const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
    return [-y / l, x / l];
  });
  let run = 0;
  const s = line.map((p, i) => (run += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0));
  // how much of the swelling is there: none inside the volutes, where the windings lie close
  const full = line.map((p, i) => Math.min(1, Math.max(0, (s[i] - 0.75) / 0.2)) * Math.min(1, Math.max(0, (run - s[i] - 0.1) / 0.1)));
  // the outside with its rolls, the inside smooth from edge to edge
  const sheet = (off, side) => {
    const v0 = g.nv, m = side > 0 ? rolls * per : 1;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= m; j++) {
        const z = -D / 2 + (D * j) / m, c = (j / per) % 1, mid = Math.floor(Math.min(j, m - 1) / per) === (rolls - 1) / 2;
        const swell = side > 0 ? full[i] * (0.05 * Math.sin(Math.PI * c) ** 0.7 + (mid ? 0.012 * Math.sin(s[i] * 48 + c * 5) : 0)) : 0;
        const slope = side > 0 ? full[i] * 1.6 * Math.cos(Math.PI * c) * (c > 0 ? 1 : 0) : 0;
        const w = off + swell, l = Math.hypot(1, slope * 0.35);
        g.vert(line[i][0] + nor[i][0] * w, line[i][1] + nor[i][1] * w, z, (side * nor[i][0]) / l, (side * nor[i][1]) / l, (-slope * 0.35) / l, s[i], z);
      }
    }
    for (let i = 0; i + 1 < n; i++) {
      for (let j = 0; j < m; j++) {
        const a = v0 + i * (m + 1) + j, b = a + 1, c = a + m + 2, d = a + m + 1;
        if (side > 0) {
          g.tri(a, b, c);
          g.tri(a, c, d);
        } else {
          g.tri(a, c, b);
          g.tri(a, d, c);
        }
      }
    }
  };
  sheet(T / 2, 1);
  sheet(-T / 2, -1);
  for (const q of [-1, 1]) {
    const z = (q * D) / 2;
    // the cut edge of the band, with a fillet along both its rims
    for (let i = 0; i + 1 < n; i++) {
      const P = (k, w) => [line[k][0] + nor[k][0] * w, line[k][1] + nor[k][1] * w, z];
      const a = P(i, -T / 2), b = P(i + 1, -T / 2), c = P(i + 1, T / 2), d = P(i, T / 2);
      if (q > 0) g.quad(a, b, c, d);
      else g.quad(b, a, d, c);
    }
    if (g.near) for (const w of [-0.4, 0.4]) g.tube({ path: line.map((p, i) => [p[0] + nor[i][0] * w * T, p[1] + nor[i][1] * w * T, z]), r: 0.009, segments: 5 });
    // the web behind the scrolls, a hand deep
    const web = z - q * 0.07;
    const face = [[0.03, 0], [1.12, 0], [1.12, 0.1], [0.96, 0.04], [0.8, 0.13], [0.65, 0.28], [0.5, 0.4], [0.27, 0.46], [0.08, 0.36]];
    const ring = face.map((p) => [p[0], p[1], web]);
    g.face(q > 0 ? ring : ring.reverse(), { concave: true });
    if (g.near) {
      rosette(g, 0.27, 0.25, z - q * 0.035, 0.105, q);
      rosette(g, 1.07, 0.155, z - q * 0.02, 0.045, q);
      leaf(g, 0.63, 0, z - q * 0.03, q);
    }
  }
}

/** An eight-petalled rosette on a plane across z, `q` = the way it looks. */
function rosette(g, x, y, z, r, q) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.push().at(x, y, z).rotZ((a * 180) / Math.PI);
    g.ball({ x: r * 0.62, y: 0, z: 0, rx: r * 0.36, ry: r * 0.2, rz: 0.022, segments: 8, rings: 5 });
    g.pop();
  }
  g.ball({ x, y, z: z + q * 0.008, r: r * 0.24, segments: 8, rings: 5 });
}

/** The leaf under the bend: three lobes that hang out of a sheath. */
function leaf(g, x, y, z, q) {
  for (const [dx, h, tilt, w] of [[0, 0.26, 0, 0.05], [-0.09, 0.2, 24, 0.042], [0.09, 0.17, -30, 0.042]]) {
    g.push().at(x + dx, y + h * 0.5, z).rotZ(tilt);
    g.ball({ x: 0, y: 0, z: 0, rx: w, ry: h * 0.52, rz: 0.035, segments: 8, rings: 7 });
    g.pop();
  }
  g.ball({ x: x + 0.02, y: 0.03, z: z + q * 0.005, rx: 0.12, ry: 0.035, rz: 0.035, segments: 8, rings: 5 });
}
