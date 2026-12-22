/**
 * The cast-iron railing of Anichkov Bridge (after Schinkel's Palace Bridge in Berlin; landmarks.md 3.23), one bay for
 * patterns.js: two panels between flat pilasters, the first with the pair of seahorses holding a trident, the second
 * with the pair of mermaids holding a shell, as they alternate along the bridge. Every panel is pierced inside a border
 * of meander with a rosette in each corner; under it a plinth, over it a broad handrail.
 *
 * The figures are little cast bodies (swept tubes, ellipsoids), the same on both sides, drawn in the pixels of the two
 * photographs they were read from: x 251, y 148 is the middle of the window, `S` metres a pixel. DOM-free.
 */
const PI = Math.PI;
const S = 0.0034;
/** The figures stand out of the plane of the frame, but not as deep as they are wide. */
const FLAT = 0.62;

/** Catmull-Rom through [x, y, r] points, `sub` pieces between two. */
function smooth(pts, sub) {
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let j = 1; j <= sub; j++) {
      const t = j / sub;
      out.push([0, 1, 2].map((k) => (k === 2 ? b[2] + (c[2] - b[2]) * t : 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))));
    }
  }
  return out;
}

/** A mesh in picture pixels (x right, y down, z to the viewer), turned into metres of the bay by `place`. */
class Cast {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.idx = [];
  }

  vert(x, y, z, nx, ny, nz) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z);
    this.nor.push(nx / l, ny / l, nz / l);
    return this.pos.length / 3 - 1;
  }

  tri(a, b, c) {
    // the winding follows the normals, so that nothing here has to think about it
    const P = this.pos, N = this.nor, u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    let d = 0;
    for (let k = 0; k < 3; k++) d += n[k] * (N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
    if (d >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** A limb: a tube along [x, y, radius] points, round-ended; `scales`: every other ring drawn in, a scaled tail. */
  tube(pts, o = {}) {
    const n = o.n || 6, P = smooth(pts, o.sub || 2), flat = o.flat || FLAT, z = o.z || 0;
    if (o.scales) for (let i = 1; i < P.length - 1; i += 2) P[i] = [P[i][0], P[i][1], P[i][2] * (1 - o.scales)];
    let prev = null;
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, ring = [];
      for (let k = 0; k < n; k++) {
        const c = Math.cos((k / n) * 2 * PI), s = Math.sin((k / n) * 2 * PI);
        ring.push(this.vert(p[0] - ty * p[2] * c, p[1] + tx * p[2] * c, z + p[2] * flat * s, -ty * c * flat, tx * c * flat, s));
      }
      if (prev) for (let k = 0; k < n; k++) { const m = (k + 1) % n; this.tri(prev[k], prev[m], ring[m]); this.tri(prev[k], ring[m], ring[k]); }
      if (i === 0 || i === P.length - 1) {
        const e = i === 0 ? -0.6 : 0.6, tip = this.vert(p[0] + tx * p[2] * e, p[1] + ty * p[2] * e, z, tx * e, ty * e, 0);
        for (let k = 0; k < n; k++) this.tri(tip, ring[k], ring[(k + 1) % n]);
      }
      prev = ring;
    });
  }

  ball(x, y, rx, ry, rz, z = 0, n = 8, m = 4) {
    let prev = null;
    for (let j = 0; j <= m; j++) {
      const b = (j / m) * PI, ring = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI, nx = Math.sin(b) * Math.cos(a), nz = Math.sin(b) * Math.sin(a), ny = Math.cos(b);
        ring.push(this.vert(x + rx * nx, y + ry * ny, z + rz * nz, nx / rx, ny / ry, nz / rz));
      }
      if (prev) for (let k = 0; k < n; k++) { const q = (k + 1) % n; this.tri(prev[k], prev[q], ring[q]); this.tri(prev[k], ring[q], ring[k]); }
      prev = ring;
    }
  }

  /** A ribbed fan on both sides: rim points round (x, y) from angle a0 to a1, the ribs raised. */
  fan(x, y, r0, r1, a0, a1, ribs, h) {
    for (const s of [1, -1]) {
      const hub = this.vert(x, y, s * h, 0, 0, s), rim = [];
      for (let k = 0; k <= ribs * 2; k++) {
        const a = a0 + ((a1 - a0) * k) / (ribs * 2), up = k % 2, r = up ? r1 : r0, t = up ? 0 : (k % 4 ? 0.5 : -0.5);
        rim.push(this.vert(x + Math.cos(a) * r, y + Math.sin(a) * r, s * h * (up ? 0.85 : 0.35), -Math.sin(a) * t, Math.cos(a) * t, s));
      }
      for (let k = 0; k < ribs * 2; k++) this.tri(hub, rim[k], rim[k + 1]);
    }
  }

  /** As a primitive of patterns.js: pixels to metres about the middle (cx, cy) of the window, mirrored when `mx` is -1. */
  place(cx, cy, mx) {
    const pos = this.pos.map((v, i) => (i % 3 === 0 ? cx + mx * (v - 251) * S : i % 3 === 1 ? cy - (v - 148) * S : v * S));
    const nor = this.nor.map((v, i) => (i % 3 === 0 ? v * mx : i % 3 === 1 ? -v : v));
    const idx = mx > 0 ? [] : this.idx.slice();
    // the picture's y runs down, so the unmirrored figure is the one whose winding turns over
    if (mx > 0) for (let k = 0; k < this.idx.length; k += 3) idx.push(this.idx[k], this.idx[k + 2], this.idx[k + 1]);
    return ['m', pos, nor, idx];
  }
}

/** The left one of the pair: a horse to the waist, a coiled fish tail behind, hooves on the trident. */
function seahorse() {
  const c = new Cast();
  c.tube([[182, 174, 25], [158, 178, 25], [128, 182, 21], [101, 185, 18], [79, 174, 15], [73, 155, 13], [85, 141, 12], [107, 144, 10.5], [127, 144, 9.5], [138, 133, 8.5], [130, 121, 7.5], [114, 120, 6.5]], { n: 7, sub: 3, scales: 0.1 });
  c.tube([[114, 121, 6], [98, 128, 8], [82, 126, 7], [65, 131, 2]], { flat: 0.4 }); // the two lobes of the tail fin
  c.tube([[112, 118, 6], [100, 108, 9], [92, 101, 7], [112, 97, 3]], { flat: 0.4 });
  c.ball(181, 171, 27, 29, 18, 0, 9, 5);
  c.tube([[180, 172, 25], [174, 150, 21], [174, 130, 16.5], [182, 112, 13.5]], { n: 8 }); // chest and neck
  c.tube([[180, 109, 13], [195, 110, 12], [208, 115, 8.5], [217, 118, 7], [221, 120, 6]]); // head
  c.tube([[180, 103, 4], [177, 93, 1.5]]); // ear
  for (const [x, y, dx, dy] of [[167, 101, -5, -6], [162, 111, -7, -4], [158, 122, -7, -2], [155, 134, -7, 1], [153, 146, -7, 3]]) c.tube([[x + 6, y + 2, 7], [x + dx, y + dy, 1.5]], { sub: 1, n: 4, flat: 0.5 }); // the crest
  c.tube([[190, 160, 11], [205, 158, 9], [213, 147, 6.5], [232, 143, 4.5], [241, 150, 5.5]], { z: 5 }); // the hoof on the trident
  c.tube([[190, 182, 13], [212, 178, 10], [231, 171, 6], [236, 187, 4.5], [240, 199, 6.5]], { z: -5 });
  c.tube([[98, 201, 3], [128, 197, 7], [158, 197, 8], [184, 200, 3]], { flat: 0.45 }); // fin along the ground
  return c;
}

/** The left one of the pair: seated, legs drawn under her, two scaled tails rolling away behind, a hand on the shell. */
function mermaid() {
  const c = new Cast();
  c.ball(200, 109, 11.5, 14, 11, 0, 8, 5);
  c.tube([[190, 98, 5], [201, 94, 7], [212, 99, 5], [214, 112, 4]], { n: 5 }); // hair
  c.tube([[188, 100, 5], [187, 114, 5.5], [190, 124, 3]], { n: 5 });
  c.tube([[200, 122, 7], [199, 132, 18], [198, 148, 19], [196, 164, 17.5], [194, 180, 25], [195, 190, 24]], { n: 8 }); // neck to hips
  for (const x of [189, 208]) for (const z of [9, -9]) c.ball(x, 145, 7.5, 7.5, 6.5, z, 6, 4);
  c.tube([[182, 133, 8], [168, 150, 8], [160, 169, 6.5], [156, 186, 6], [148, 198, 6]]); // the arm she leans on
  c.tube([[216, 133, 8], [229, 150, 7.5], [239, 146, 6.5], [247, 132, 5.5]]); // the arm to the shell
  c.tube([[192, 188, 17], [214, 190, 14], [231, 178, 10], [240, 194, 7], [250, 200, 5]], { z: 4 }); // legs
  c.tube([[196, 197, 11], [225, 199, 8], [250, 202, 4]], { z: -4 });
  c.tube([[178, 188, 15], [152, 183, 19], [124, 184, 20], [97, 189, 18], [75, 180, 16], [68, 162, 15], [80, 148, 14], [99, 149, 11], [110, 142, 9], [112, 131, 8]], { n: 7, sub: 3, scales: 0.1 }); // tail
  for (const L of [[[112, 131, 7], [119, 116, 9], [135, 108, 9], [153, 116, 3]], [[112, 131, 7], [110, 114, 9], [120, 101, 8], [141, 98, 2]], [[92, 142, 8], [88, 126, 9.5], [74, 116, 10], [56, 118, 3]], [[92, 142, 8], [96, 122, 9], [90, 106, 8.5], [72, 98, 2]]]) c.tube(L, { flat: 0.45 }); // fins
  c.tube([[150, 172, 4], [144, 158, 6], [136, 154, 2]], { flat: 0.45, sub: 1 });
  return c;
}

function trident() {
  const c = new Cast();
  c.tube([[251, 204, 5], [251, 134, 5]], { sub: 1 });
  c.tube([[230, 130, 5], [272, 130, 5]], { sub: 1 });
  for (const x of [233, 251, 269]) c.tube([[x, 130, 4.5], [x, 97, 4.5]], { sub: 1 });
  return c;
}

function shell() {
  const c = new Cast();
  c.fan(251, 133, 34, 37, -PI * 1.12, PI * 0.12, 9, 7);
  c.fan(251, 135, 19, 22, -PI * 1.05, PI * 0.05, 6, 11);
  c.tube([[238, 137, 5], [251, 141, 6], [264, 137, 5]], { sub: 1 });
  return c;
}

/** A flower of eight petals on both faces. */
function rosette() {
  const c = new Cast();
  for (const s of [1, -1]) {
    const hub = c.vert(251, 148, s * 11, 0, 0, s), rim = [];
    for (let k = 0; k < 16; k++) { const a = (k * PI) / 8, r = k % 2 ? 7 : 11; rim.push(c.vert(251 + Math.cos(a) * r, 148 + Math.sin(a) * r, s * (k % 2 ? 7 : 9), Math.cos(a) * 0.5, Math.sin(a) * 0.5, s)); }
    for (let k = 0; k < 16; k++) c.tri(hub, rim[k], rim[(k + 1) % 16]);
  }
  return c;
}

/**
 * @param {number} L length of the bay (two panels) @param {number} H height of the iron
 * @returns {Array[]} primitives of patterns.js: bars `b` and meshes `m`
 */
export function anichkovRail(L, H) {
  const p = [], W = L / 2, bar = (x0, y0, x1, y1, w, d) => p.push(['b', x0, y0, x1, y1, w, d]), cy = 0.565;
  // plinth and handrail, unbroken along the bridge
  bar(0, 0.035, L, 0.035, 0.07, 0.15);
  bar(0, 0.135, L, 0.135, 0.13, 0.085);
  bar(0, 0.213, L, 0.213, 0.026, 0.12);
  bar(0, H - 0.135, L, H - 0.135, 0.03, 0.115);
  bar(0, H - 0.1, L, H - 0.1, 0.04, 0.085);
  bar(0, H - 0.04, L, H - 0.04, 0.08, 0.17);
  const kinds = [[seahorse(), trident()], [mermaid(), shell()]], rose = rosette();
  // half sizes: the frame, the band of meander, the window
  const FX = W / 2 - 0.075, FY = 0.33, LIP = 0.02, BAND = 0.068, IN = 0.04;
  const y0 = 0.226, y1 = H - 0.15;
  for (let q = 0; q < 2; q++) {
    const cx = W * (q + 0.5);
    for (const s of [1, -1]) {
      // the pilaster and the plate beside the frame, the lips of the frame, the ledge round the window
      const xp = cx + s * (W / 2 - 0.0375);
      bar(xp, y0, xp, y1, 0.075, 0.07);
      bar(cx + s * (W / 2 - 0.02), y0, cx + s * (W / 2 - 0.02), y1, 0.04, 0.12);
      bar(cx + s * (FX - LIP / 2), cy - FY, cx + s * (FX - LIP / 2), cy + FY, LIP, 0.07);
      bar(cx - FX, cy + s * (FY - LIP / 2), cx + FX, cy + s * (FY - LIP / 2), LIP, 0.07);
      const wx = FX - LIP - BAND - IN / 2, wy = FY - LIP - BAND - IN / 2;
      bar(cx + s * wx, cy - wy - IN / 2, cx + s * wx, cy + wy + IN / 2, IN, 0.075);
      bar(cx - wx, cy + s * wy, cx + wx, cy + s * wy, IN, 0.075);
      for (const t of [1, -1]) {
        const rx = cx + s * (FX - LIP - BAND / 2), ry = cy + t * (FY - LIP - BAND / 2);
        bar(rx - BAND / 2, ry, rx + BAND / 2, ry, BAND, 0.04);
        p.push(rose.place(rx, ry, 1));
      }
      // the meander: along the band u, across it v (0 at the window, 1 at the lip)
      const run = (ax, ay, ux, uy, vx, vy, len) => {
        const n = Math.round(len / 0.1), k = len / n;
        for (let i = 0; i < n; i++) {
          const m = (a, b, c, d) => {
            const x = (u, v) => ax + ux * (i + u) * k + vx * v * BAND, y = (u, v) => ay + uy * (i + u) * k + vy * v * BAND;
            bar(x(a, b), y(a, b), x(c, d), y(c, d), 0.0145, 0.036);
          };
          m(0.1, 0, 0.1, 0.87);
          m(0.03, 0.8, 0.85, 0.8);
          m(0.78, 0.8, 0.78, 0.22);
          m(0.85, 0.28, 0.42, 0.28);
        }
      };
      const hx = FX - LIP - BAND, hy = FY - LIP - BAND;
      run(cx - s * hx, cy + s * hy, s, 0, 0, s, 2 * hx);
      run(cx + s * hx, cy + s * hy, 0, -s, s, 0, 2 * hy);
    }
    const [one, middle] = kinds[q];
    for (const s of [1, -1]) p.push(one.place(cx, cy, s));
    p.push(middle.place(cx, cy, 1));
    // the lines between the frame and the bands above and below
    bar(cx - W / 2, (cy + FY + y1) / 2, cx + W / 2, (cy + FY + y1) / 2, Math.max(0.004, y1 - cy - FY), 0.06);
    bar(cx - W / 2, (cy - FY + y0) / 2, cx + W / 2, (cy - FY + y0) / 2, Math.max(0.004, cy - FY - y0), 0.06);
  }
  return p;
}
