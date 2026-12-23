/**
 * The carved work of the Marble Palace after the photographs of its east court: the festoons in sunk panels between the
 * storeys, the arms over the arched windows, the bronze grilles between the columns, the clock attic with its broken baroque top,
 * lamps and drainpipes. Every piece stands on the wall plane and looks along +z.
 */

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** A leaf from `p` along the angle `a` (radians in the plane of the wall): two blades with a raised rib. */
function leaf(g, x, y, z, a, l, w) {
  const c = Math.cos(a), s = Math.sin(a), q = [x + c * l * 0.5, y + s * l * 0.5], tip = [x + c * l, y + s * l, z + 0.01];
  g.face([[x, y, z], [q[0] + s * w, q[1] - c * w, z + 0.012], [q[0], q[1], z + 0.045]]);
  g.face([[q[0], q[1], z + 0.045], [q[0] + s * w, q[1] - c * w, z + 0.012], tip]);
  g.face([[x, y, z], [q[0], q[1], z + 0.045], [q[0] - s * w, q[1] + c * w, z + 0.012]]);
  g.face([[q[0], q[1], z + 0.045], tip, [q[0] - s * w, q[1] + c * w, z + 0.012]]);
}

/** Fruit: half a ball on the wall. */
const berry = (g, x, y, z, r, fine = true) => g.push().at(x, y, z).rotX(90).lathe({ profile: fine ? [[r, -r * 0.3], [r * 0.82, r * 0.5], [0, r * 0.95]] : [[r, -r * 0.3], [0, r * 0.9]], segments: fine ? 6 : 5, crease: 80 }).pop();

/** A string of fruit and leaves along `pts` (`[x, y]` on the wall), thickest in the middle: `r` its half thickness there. */
export function festoon(g, pts, r, z = 0.03) {
  const n = pts.length - 1;
  if (!g.near) {
    // a strip along the string
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i], pts[i + 1]], ra = r * (0.5 + 0.5 * Math.sin((Math.PI * i) / n)), rb = r * (0.5 + 0.5 * Math.sin((Math.PI * (i + 1)) / n)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      g.quad([a[0] - nx * ra, a[1] - ny * ra, z + 0.04], [b[0] - nx * rb, b[1] - ny * rb, z + 0.04], [b[0] + nx * rb, b[1] + ny * rb, z + 0.04], [a[0] + nx * ra, a[1] + ny * ra, z + 0.04]);
    }
    return;
  }
  g.tube({ path: pts.map((p) => [p[0], p[1], z]), radii: pts.map((_, i) => r * (0.62 + 0.38 * Math.sin((Math.PI * i) / n)) * (i % 2 ? 0.62 : 0.74)), segments: 5 });
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = r * (0.62 + 0.38 * Math.sin(Math.PI * t)), p = pts[i], q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)];
    const a = Math.atan2(q[1] - o[1], q[0] - o[0]), up = a + Math.PI / 2, sg = i % 2 ? 1 : -1;
    berry(g, p[0], p[1], z + k * 0.35, k * 0.62);
    berry(g, p[0] + Math.cos(up) * k * 0.55 * sg, p[1] + Math.sin(up) * k * 0.55 * sg, z + k * 0.1, k * 0.45, false);
    for (const s of [-1, 1]) leaf(g, p[0], p[1], z, up * 1 + (s > 0 ? 0 : Math.PI) + (0.75 - 0.5 * t) * (s > 0 ? -1 : 1) * (t < 0.5 ? 1 : -1), k * 1.15, k * 0.42);
  }
}

/** `n` + 1 points of a string hung from (x0, y0) to (x1, y1), `sag` deep. */
export const hung = (x0, y0, x1, y1, sag, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t)]; });

/** A sunk panel `w` x `h` centred on the origin: a moulded frame and the field behind it. */
export function panel(g, w, h, M) {
  const x = w / 2, y = h / 2;
  g.mat(M.field).ao(0.86);
  g.quad([-x, -y, 0.012], [x, -y, 0.012], [x, y, 0.012], [-x, y, 0.012]);
  g.ao(1).mat(M.frame);
  if (!g.near) return g; // (a shade darker than the wall is all one sees of the frame from afar)
  return g.sweepV({ path: [[-x, -y], [-x, y], [x, y], [x, -y]], closed: true, profile: [[0.012, 0], [0.05, 0.02], [0.075, 0.07], [0.05, 0.12], [0, 0.12]] });
}

/** The festoon panel between two storeys. */
export function festoonPanel(g, w, h, M) {
  panel(g, w, h, M);
  g.mat(M.relief);
  const x = w * 0.36, y = h * 0.24;
  festoon(g, hung(-x, y, x, y, h * 0.42, g.near ? 9 : 4), h * 0.125);
  if (!g.near) return g;
  for (const s of [-1, 1]) { // the ribbon it hangs by: a rosette, two loops, a long tail
    berry(g, s * x, y + 0.03, 0.03, 0.055);
    for (const [a, l] of [[1.0, 0.2], [2.3, 0.19], [-1.75, h * 0.34], [-1.35, h * 0.26]]) leaf(g, s * x, y + 0.03, 0.02, s > 0 ? a : Math.PI - a, l, 0.035);
  }
  return g;
}

/** Arms over the arched windows: an oval shield with a gorgon, a plumed helmet, banners and lances behind. */
export function armsPanel(g, w, h, M) {
  panel(g, w, h, M);
  g.mat(M.relief);
  if (!g.near) {
    g.push().at(0, -h * 0.06, 0.02).rotX(90).scale(1, 1, 1.25).lathe({ profile: [[h * 0.24, 0], [h * 0.12, 0.06], [0, 0.08]], segments: 8 }).pop();
    for (const s of [-1, 1]) g.quad([s * h * 0.1, -h * 0.2, 0.03], [s * h * 0.3, -h * 0.3, 0.03], [s * w * 0.4, h * 0.3, 0.03], [s * h * 0.25, h * 0.32, 0.03]);
    return g;
  }
  for (const s of [-1, 1]) {
    // three lances fan out behind the shield
    for (const [a, l] of [[0.42, 0.62], [0.78, 0.66], [1.12, 0.5]]) {
      const c = Math.sin(a) * s, d = Math.cos(a), r = 0.018, L = l * h * 1.2;
      g.tube({ path: [[-c * L * 0.75, -d * L * 0.75 - h * 0.05, 0.035], [c * L * 0.86, d * L * 0.86 - h * 0.05, 0.035]], r, segments: 4 });
      leaf(g, c * L * 0.84, d * L * 0.84 - h * 0.05, 0.03, Math.atan2(d, c), 0.14, 0.035);
    }
    // a banner blown off its staff: waves across its breadth
    const rows = 4, cols = 7, P = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, sx = lerp(0.12, 0.42, v) * h, sy = lerp(-0.02, 0.4, v) * h;
      P.push([s * (sx + u * w * (0.24 - 0.06 * v)), sy - u * h * (0.16 + 0.12 * (1 - v)) + 0.02 * Math.sin(u * 9), 0.045 + 0.03 * Math.sin(u * 11 + v * 2.2) * (0.4 + u)]);
    }
    sheet(g, P, cols + 1, rows + 1, s < 0);
    for (let i = 1; i < 6; i++) berry(g, s * (0.2 + 0.05 * i) * h, -h * (0.24 + 0.035 * i), 0.03, 0.03 + 0.004 * (i % 2)); // laurel below
    for (let i = 0; i < 6; i++) leaf(g, s * (0.14 + 0.06 * i) * h, -h * (0.3 + 0.012 * i), 0.03, s > 0 ? 0.5 - 0.22 * (i % 2) * 3 : Math.PI - 0.5 + 0.22 * (i % 2) * 3, 0.15, 0.035);
  }
  g.push().at(0, -h * 0.08, 0.03).rotX(90).scale(1, 1, 1.24);
  g.lathe({ profile: [[h * 0.27, 0], [h * 0.275, 0.05], [h * 0.25, 0.075], [h * 0.225, 0.05], [h * 0.13, 0.09], [0, 0.11]], segments: 18, crease: 40 });
  g.pop();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; leaf(g, Math.cos(a) * h * 0.05, -h * 0.08 + Math.sin(a) * h * 0.06, 0.12, a, h * 0.13, 0.025); }
  berry(g, 0, -h * 0.08, 0.13, h * 0.075);
  // the helmet and its plume
  g.push().at(0, h * 0.27, 0.05).ball({ r: h * 0.095, segments: 10, rings: 6 }).pop();
  g.tube({ path: [[-h * 0.13, h * 0.2, 0.06], [0, h * 0.215, 0.15], [h * 0.13, h * 0.2, 0.06]], r: 0.018, segments: 5 });
  g.tube({ path: [[-h * 0.02, h * 0.33, 0.06], [h * 0.02, h * 0.41, 0.07], [h * 0.12, h * 0.42, 0.07], [h * 0.2, h * 0.33, 0.06], [h * 0.21, h * 0.24, 0.05]], radii: [0.02, 0.045, 0.055, 0.045, 0.01], segments: 6 });
  return g;
}

/** A grid of points as a smooth surface seen from +z. */
function sheet(g, P, nu, nv, flip) {
  const id = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const at = (a, b) => P[Math.max(0, Math.min(nv - 1, b)) * nu + Math.max(0, Math.min(nu - 1, a))];
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - c[k]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (n[2] < 0) n = n.map((v) => -v);
    const l = Math.hypot(...n) || 1, p = at(i, j);
    id.push(g.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[0], p[1]));
  }
  for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
    const a = id[j * nu + i], b = id[j * nu + i + 1], c = id[(j + 1) * nu + i + 1], d = id[(j + 1) * nu + i];
    if (flip) g.quadi(a, d, c, b); else g.quadi(a, b, c, d);
  }
}

/** A bronze grille `w` wide between two columns: turned balusters between two rails, the middle ones gilded. */
export function grille(g, w, M) {
  const h = 0.78;
  g.mat(g.near ? M.bronze : M.iron); // (from afar as dark as the gaps between the balusters)
  g.box({ w, h: 0.07, d: 0.09, y: h - 0.07 }).box({ w, h: 0.06, d: 0.09, y: 0.06 });
  if (!g.near) return g.quad([-w / 2, 0.12, 0], [w / 2, 0.12, 0], [w / 2, h - 0.07, 0], [-w / 2, h - 0.07, 0]);
  const n = Math.max(4, Math.round(w / 0.2)), one = g.part((p) => p.lathe({ profile: [[0.03, 0], [0.045, 0.06], [0.02, 0.16], [0.052, 0.3], [0.022, 0.46], [0.03, 0.53]], segments: 5, crease: 70 }));
  g.mat(M.gilt);
  for (let i = 0; i < n; i++) g.put(one, ((i + 0.5) / n - 0.5) * w, 0.12, 0);
  return g;
}

/** A lamp on a wrought bracket: scroll, stay and a milk-glass globe hanging 0.85 m out. */
export function wallLamp(g, M) {
  g.mat(M.iron);
  if (g.near) {
    g.box({ w: 0.12, h: 0.5, d: 0.04, y: -0.25, z: 0.02 });
    g.tube({ path: [[0, 0.12, 0.03], [0, 0.2, 0.3], [0, 0.16, 0.6], [0, 0.03, 0.82], [0, -0.06, 0.85]], r: 0.02, segments: 5 });
    g.tube({ path: [[0, -0.2, 0.03], [0, -0.12, 0.2], [0, 0.03, 0.28], [0, 0.13, 0.2], [0, 0.08, 0.12], [0, 0.02, 0.17]], r: 0.014, segments: 4 });
    g.push().at(0, -0.1, 0.85).lathe({ profile: [[0.09, -0.02], [0.05, 0.03], [0.02, 0.06]], segments: 8 }).pop();
  }
  g.mat(M.lamp);
  g.push().at(0, -0.27, 0.85).ball({ r: 0.17, segments: g.near ? 12 : 5, rings: g.near ? 8 : 3 }).pop();
  return g;
}

/** A drainpipe from the gutter at `y1` down to the pavement: swan neck round a cornice `out` deep, joints, a shoe. */
export function drainpipe(g, y0, y1, out, M) {
  g.mat(M.pipe);
  const r = 0.085, s = g.near ? 7 : 3;
  g.tube({ path: [[0, y1, out], [0, y1 - 0.35, out], [0, y1 - 1.15, 0.16], [0, y1 - 1.6, 0.14], [0, y0 + 0.35, 0.14], [0, y0 + 0.12, 0.3]], r, segments: s });
  if (!g.near) return g;
  g.push().at(0, y1 - 0.1, out).lathe({ profile: [[0.09, -0.2], [0.2, 0.1], [0.2, 0.18]], segments: 8 }).pop();
  for (let y = y0 + 1.6; y < y1 - 2; y += 2.1) g.push().at(0, y, 0.14).lathe({ profile: [[r, 0], [r * 1.25, 0.02], [r * 1.25, 0.07], [r, 0.09]], segments: s }).pop();
  return g;
}

/** An urn from the middle distance. */
export const URN = { profile: [[0.12, 0], [0.33, 0.7], [0.18, 1.0], [0, 1.35]], segments: 5 };

/** Half the outline of the top of the clock tower, from the eave to the crown: a scroll, a hollow, a swelling. */
const TOP = [[2.12, 3.92], [2.1, 4.14], [1.9, 4.2], [1.68, 4.14], [1.46, 4.12], [1.24, 4.22], [1.04, 4.44], [0.84, 4.72], [0.6, 4.92], [0.32, 5.03], [0, 5.06]];

/**
 * The clock of the court: a tower 3.6 m wide on the attic, its sides sweeping out at the foot, a broken curling cornice, the
 * dial in a moulded ring with a wreath of oak under it, strings of fruit from the scrolls, an urn on top. Origin: the middle of its
 * foot, on the face.
 */
export function clockTower(g, M) {
  const top = g.near ? TOP : [TOP[0], TOP[2], TOP[4], TOP[7], TOP[10]], d = 1.7;
  const side = g.near ? [[2.02, 0], [2.02, 0.28], [1.8, 0.4], [1.68, 0.75], [1.66, 1.6], [1.68, 2.9], [1.76, 3.45], [1.92, 3.75], [2.12, 3.92]] : [[2.0, 0], [1.7, 0.6], [1.7, 3.3], [2.12, 3.92]];
  const right = [...side, ...top.slice(1)], pts = [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  g.mat(M.wall).extrude({ pts, z0: -d, z1: 0 });
  g.mat(M.frame);
  const line = [...top].map(([x, y]) => [-x, y]).concat(top.slice(0, -1).reverse()); // left to right over the crown
  g.sweepV({ path: line, z: 0, profile: [[0, -0.26], [0.09, -0.24], [0.1, -0.16], [0.24, -0.08], [0.3, 0], [0.3, 0.09], [0, 0.11]] });
  g.sweep({ path: [[-2.02, -d], [-2.02, 0], [2.02, 0], [2.02, -d]], profile: [[0, 0], [0.12, 0], [0.12, 0.16], [0.03, 0.26], [0, 0.28]] });
  g.push().at(0, 2.35, 0.02);
  g.push().rotX(90).lathe({ profile: [[1.36, 0], [1.36, 0.1], [1.26, 0.16], [1.2, 0.12], [1.12, 0.17], [1.02, 0.08], [0.98, 0.02]], segments: g.near ? 40 : 14, crease: 40 }).pop();
  g.clock({ r: 0.98, y: 0, z: 0.0, numerals: 'roman', face: '#34352F', ink: '#C8A24B' });
  g.pop();
  if (!g.near) return g.push().at(0, 5.06, -0.4).lathe(URN).pop();
  g.mat(M.relief);
  // the wreath under the dial, thickest at the bottom, and the strings of fruit under the cornice
  festoon(g, Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1.04 + (0.92 * i) / 16); return [Math.cos(a) * 1.5, 2.35 + Math.sin(a) * 1.5]; }), 0.2);
  for (const s of [-1, 1]) {
    festoon(g, hung(s * 0.62, 4.5, s * 1.62, 3.72, 0.22, 9), 0.13, 0.05);
    festoon(g, hung(s * 1.74, 3.62, s * 1.6, 2.5, 0.0, 6), 0.11, 0.03);
    // the volutes the cornice breaks into beside the crown and over the eaves
    const roll = (cx, cy, r, t0, turn) => g.tube({ path: Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = t0 + s * turn * t * TAU * 1.3, q = r * (1 - 0.8 * t); return [s * cx + Math.cos(a) * q, cy + Math.sin(a) * q, 0.24]; }), radii: Array.from({ length: 13 }, (_, i) => 0.085 - 0.04 * (i / 12)), segments: 6 });
    g.mat(M.frame);
    roll(0.42, 4.76, 0.24, Math.PI / 2, 1);
    roll(1.9, 3.98, 0.2, Math.PI / 2, -1);
    g.mat(M.relief);
  }
  // the shell on the key of the arch
  for (let i = 0; i < 7; i++) leaf(g, 0, 4.42, 0.3, Math.PI * (0.14 + 0.12 * i), 0.44, 0.07);
  berry(g, 0, 4.42, 0.32, 0.1);
  g.mat(M.frame).push().at(0, 5.12, -0.5).box({ w: 0.62, h: 0.3, d: 0.62 }).at(0, 0.3, 0).vase({ h: 1.3, type: 'flame' }).pop();
  return g;
}

/**
 * The attic over the middle bays: a wall `w` wide and `h` high with sunk panels between pedestals over the columns at `xs`, the clock
 * between the inner two, a statue on each of these, urns on the outer ones. Origin: the middle of its foot on the wall face.
 */
export function attic(g, w, h, xs, M) {
  g.mat(M.wall).box({ w, h, d: 1.4, z: -0.72 });
  g.mat(M.frame);
  const ring = [[-w / 2, -1.4], [-w / 2, 0], [w / 2, 0], [w / 2, -1.4]];
  g.sweep({ path: ring, profile: g.near ? [[0, 0], [0.1, 0], [0.1, 0.2], [0.02, 0.3], [0, 0.3]] : [[0.08, 0], [0.08, 0.28]] });
  g.sweep({ path: ring, y: h - 0.26, profile: g.near ? [[0, 0], [0.05, 0.05], [0.16, 0.11], [0.18, 0.26], [0, 0.28]] : [[0, 0], [0.18, 0.12], [0.18, 0.28], [0, 0.28]] });
  xs.forEach((x, i) => {
    g.push().at(x, 0, 0.36);
    g.mat(M.wall).box({ w: 1.12, h, d: 0.8 });
    g.mat(M.frame).box({ w: 1.32, h: 0.26, d: 1.0, y: 0 }).box({ w: 1.34, h: 0.2, d: 1.02, y: h - 0.06 });
    if (i === 1 || i === 2) {
      if (g.near) g.at(0, h + 0.14, 0).figure({ h: 2.35, female: i === 2, robe: 'long', detail: 'medium', seed: 11 + i });
      else g.at(0, h + 0.14, 0).figure({ h: 2.35, female: i === 2, robe: 'long', detail: 'low' });
    } else if (g.near) g.at(0, h + 0.14, 0).vase({ h: 1.45 });
    else g.at(0, h + 0.14, 0).lathe(URN);
    g.pop();
  });
  for (let i = 0; i + 1 < xs.length; i++) {
    const pw = xs[i + 1] - xs[i] - 1.9;
    g.push().at((xs[i] + xs[i + 1]) / 2, h * 0.52, 0);
    panel(g, pw, h * 0.42, M);
    g.pop();
  }
  return g;
}
