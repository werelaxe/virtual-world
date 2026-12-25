/**
 * Lidval House: the living things of the northern modern style, cut in soapstone, stucco and iron. Every piece stands on the plane
 * z = 0 of its own frame, facing +z. Drawn after PastVu 1428509, 1428512, 2637574, 2637615, 1428507, 1110416 and Commons
 * «Lidval House …» [P].
 */

/** Leaf spray: a stalk `h` high with `n` pairs of pointed leaves, `w` wide at the foot. */
export function fern(g, { h = 1, w = 0.4, n = 11, lean = 0 }) {
  g.tube({ path: [[0, 0, 0.02], [lean * 0.4, h * 0.5, 0.03], [lean, h, 0.02]], radii: [0.02, 0.014, 0.005], segments: 4 });
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (0.88 * i) / n, l = w * 0.5 * (1 - t) + 0.02;
    for (const s of [-1, 1]) {
      g.push().at(lean * t * t + s * l * 0.5, h * t + l * 0.18, 0.02).rotZ(s * 22);
      g.wedge({ w: l * 1.05, h: 0.03, d: h * 0.05, hip: l * 0.45, apex: 0 });
      g.pop();
    }
  }
}

/** A toadstool with its cap. */
export function mushroom(g, { h = 0.3, r = 0.13, lean = 0 }) {
  g.capsule([0, 0, 0.03], [lean, h * 0.7, 0.05], r * 0.36, r * 0.26, { segments: 6 });
  g.push().at(lean, h * 0.62, 0.05).scale(1, 1, 0.75);
  g.lathe({ segments: 9, profile: [[r * 0.3, 0], [r, -h * 0.02], [r * 1.02, h * 0.05], [r * 0.72, h * 0.24], [r * 0.3, h * 0.36], [0, h * 0.4]] });
  g.pop();
}

/** The relief on the piers of the veranda: ferns over toadstools, a lizard among the roots; `w` x `h`. */
export function forest(g, { w = 0.62, h = 1.45 }) {
  g.push().at(0, h * 0.3, 0);
  fern(g, { h: h * 0.7, w: w * 0.62, n: 12 });
  g.pop();
  for (const s of [-1, 1]) {
    g.push().at(s * w * 0.3, h * 0.24, 0);
    fern(g, { h: h * 0.36, w: w * 0.34, n: 7, lean: s * 0.04 });
    g.pop();
  }
  g.push().at(0, h * 0.12, 0.02);
  mushroom(g, { h: 0.32, r: 0.13 });
  g.at(-w * 0.27, -0.03, 0);
  mushroom(g, { h: 0.2, r: 0.075, lean: -0.03 });
  g.pop();
  for (const s of [-1, 1]) g.tube({ path: [[0, 0.04, 0.02], [s * w * 0.2, 0.05, 0.05], [s * w * 0.38, 0.16, 0.03], [s * w * 0.46, 0.36, 0]], radii: [0.045, 0.05, 0.035, 0.01], segments: 5 });
  g.tube({ path: [[-w * 0.2, 0.1, 0.08], [-w * 0.05, 0.16, 0.09], [w * 0.1, 0.1, 0.08], [w * 0.22, 0.14, 0.07], [w * 0.32, 0.07, 0.04]], radii: [0.028, 0.036, 0.03, 0.016, 0.006], segments: 5 });
}

/** A fish that dives between the waves, its tail spread over it. */
export function fish(g, { h = 1 }) {
  const p = [[0, 0.16], [0.07, 0.3], [-0.06, 0.46], [-0.02, 0.6], [0.05, 0.72], [0, 0.82]].map(([x, y]) => [x * h, y * h, 0.05]);
  g.tube({ path: p, radii: [0.13, 0.115, 0.09, 0.065, 0.045, 0.03].map((r) => r * h), segments: 8 });
  g.ball({ rx: 0.155 * h, ry: 0.13 * h, rz: 0.1 * h, y: 0.15 * h, z: 0.05, segments: 9, rings: 6 });
  for (const s of [-1, 1]) {
    g.ball({ r: 0.04 * h, x: s * 0.09 * h, y: 0.19 * h, z: 0.05 + 0.08 * h, segments: 6, rings: 4 });
    g.push().at(s * 0.1 * h, 0.9 * h, 0.03).rotZ(-s * 62);
    g.ball({ rx: 0.045 * h, ry: 0.14 * h, rz: 0.03, segments: 6, rings: 3 });
    g.pop();
    g.push().at(s * 0.15 * h, 0.07 * h, 0.05).rotZ(s * 50);
    g.ball({ rx: 0.045 * h, ry: 0.1 * h, rz: 0.04, segments: 6, rings: 3 });
    g.pop();
  }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.tube({ path: [[s * 0.2 * h, (0.3 + i * 0.09) * h, 0.004], [s * 0.15 * h, (0.315 + i * 0.09) * h, 0.012], [s * 0.1 * h, (0.3 + i * 0.09) * h, 0.004]], r: 0.007, segments: 3 });
}

/** An owl on its perch, `h` high; `wide` spreads the wings. */
export function owl(g, { h = 0.5, wide }) {
  g.ball({ rx: h * 0.24, ry: h * 0.36, rz: h * 0.17, y: h * 0.36, z: h * 0.06, segments: 8, rings: 6 });
  g.ball({ rx: h * 0.22, ry: h * 0.19, rz: h * 0.17, y: h * 0.76, z: h * 0.09, segments: 8, rings: 6 });
  for (const s of [-1, 1]) {
    g.push().at(s * h * 0.095, h * 0.78, h * 0.22).rotX(90);
    g.torus({ R: h * 0.075, r: h * 0.02, segments: 8, sides: 4 });
    g.pop();
    g.ball({ r: h * 0.03, x: s * h * 0.095, y: h * 0.78, z: h * 0.23, segments: 5, rings: 3 });
    g.cyl({ r: h * 0.05, r2: 0, x: s * h * 0.14, y: h * 0.88, z: h * 0.09, h: h * 0.15, segments: 4 });
    for (let i = 0; i < (wide ? 5 : 1); i++) {
      g.push().at(s * h * 0.22, h * 0.5, 0.02).rotZ(-s * (wide ? 25 + i * 22 : 165)).at(0, h * (wide ? 0.42 : 0.24), 0);
      g.ball({ rx: h * (wide ? 0.07 : 0.09), ry: h * (wide ? 0.42 : 0.3), rz: h * 0.05, segments: 5, rings: 4 });
      g.pop();
    }
    g.capsule([s * h * 0.08, h * 0.06, h * 0.14], [s * h * 0.08, 0, h * 0.2], h * 0.05, h * 0.03, { segments: 5 });
  }
  g.push().at(0, h * 0.72, h * 0.25).rotX(120);
  g.cyl({ r: h * 0.035, r2: 0, h: h * 0.09, segments: 4 });
  g.pop();
}

/** Lion's mask with an open mouth. */
export function lion(g, { h = 0.42 }) {
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) * 27 * Math.PI) / 180;
    g.push().at(Math.sin(a) * h * 0.32, h * 0.5 + Math.cos(a) * h * 0.3, 0).rotZ((-a * 180) / Math.PI);
    g.ball({ rx: h * 0.09, ry: h * 0.2, rz: h * 0.1, segments: 5, rings: 4 });
    g.pop();
  }
  g.ball({ rx: h * 0.27, ry: h * 0.32, rz: h * 0.22, y: h * 0.5, z: h * 0.06, segments: 8, rings: 6 });
  g.ball({ rx: h * 0.09, ry: h * 0.13, rz: h * 0.1, y: h * 0.5, z: h * 0.24, segments: 6, rings: 4 });
  for (const s of [-1, 1]) {
    g.ball({ rx: h * 0.1, ry: h * 0.04, rz: h * 0.05, x: s * h * 0.12, y: h * 0.63, z: h * 0.23, segments: 5, rings: 3 });
    g.ball({ rx: h * 0.09, ry: h * 0.07, rz: h * 0.08, x: s * h * 0.09, y: h * 0.38, z: h * 0.25, segments: 6, rings: 4 });
  }
  g.push().at(0, h * 0.27, h * 0.2).rotX(90);
  g.torus({ R: h * 0.075, r: h * 0.035, segments: 8, sides: 4 });
  g.pop();
}

/** Sunflower panel of an iron balcony, `w` x `h`. */
export function sunflower(g, { w = 0.3, h = 0.85 }) {
  for (const s of [-1, 1]) g.box({ w: 0.035, h, d: 0.03, x: s * (w / 2 - 0.017) });
  for (const y of [0.02, h - 0.05]) g.box({ w, h: 0.03, d: 0.03, y });
  g.box({ w: 0.02, h: h * 0.72, d: 0.02, y: 0.03 });
  const f = h * 0.84;
  g.push().at(0, f, 0.035).rotX(90);
  g.cyl({ r: w * 0.17, h: 0.04, segments: 8, caps: true });
  g.pop();
  for (let i = 0; i < 12; i++) {
    g.push().at(0, f, 0.03).rotZ(i * 30).at(0, w * 0.29, 0);
    g.ball({ rx: w * 0.07, ry: w * 0.15, rz: 0.015, segments: 4, rings: 3 });
    g.pop();
  }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    g.push().at(s * w * 0.17, h * (0.12 + i * 0.14), 0.01).rotZ(-s * 60);
    g.ball({ rx: w * 0.09, ry: w * 0.2, rz: 0.015, segments: 4, rings: 3 });
    g.pop();
  }
}

/** The web with the spider: `w` x `h`, the top rail swells in the middle. */
export function web(g, { w = 1.6, h = 0.9 }) {
  const c = [0, h * 0.5], up = (x) => h * (Math.abs(x) < w * 0.27 ? 1.12 : Math.abs(x) > w * 0.42 ? 0.9 : 0.9 + (0.22 * (w * 0.42 - Math.abs(x))) / (w * 0.15));
  const rail = [-0.5, -0.42, -0.36, -0.27, 0, 0.27, 0.36, 0.42, 0.5].map((t) => [t * w, up(t * w), 0]);
  g.tube({ path: rail, r: 0.028, segments: 5 }).box({ w, h: 0.04, d: 0.04 });
  const n = 18, ends = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n, d = [Math.cos(a), Math.sin(a)];
    let t = 0.02;
    while (t < 2 && Math.abs(c[0] + d[0] * t) < w / 2 && c[1] + d[1] * t > 0.02 && c[1] + d[1] * t < up(c[0] + d[0] * t)) t += 0.02;
    ends.push([d, t]);
    g.tube({ path: [[c[0], c[1], 0], [c[0] + d[0] * t, c[1] + d[1] * t, 0]], r: 0.009, segments: 3 });
  }
  for (const R of [0.13, 0.24, 0.36, 0.5, 0.66]) {
    let path = [];
    const flush = () => {
      if (path.length > 1) g.tube({ path, r: 0.007, segments: 3 });
      path = [];
    };
    for (let i = 0; i <= n; i++) {
      const [d, t] = ends[i % n];
      if (R > t) flush();
      else path.push([c[0] + d[0] * R, c[1] + d[1] * R, 0]);
    }
    flush();
  }
  // the spider, head down
  g.ball({ rx: 0.075, ry: 0.1, rz: 0.06, y: c[1] + 0.07, z: 0.05, segments: 8, rings: 6 });
  g.ball({ rx: 0.05, ry: 0.055, rz: 0.045, y: c[1] - 0.06, z: 0.05, segments: 7, rings: 4 });
  for (const s of [-1, 1]) for (const [a, l] of [[62, 0.3], [22, 0.24], [-28, 0.22], [-68, 0.3]]) {
    const r = (a * Math.PI) / 180, x = s * Math.cos(r), y = Math.sin(r);
    g.tube({ path: [[s * 0.03, c[1] - 0.04, 0.05], [x * l * 0.5, c[1] - 0.02 + y * l * 0.5, 0.12], [x * l, c[1] - 0.02 + y * l, 0.02]], radii: [0.013, 0.011, 0.006], segments: 4 });
  }
}

/** A stylised tulip `h` high with leaves in pairs (the friezes under the eaves). */
export function tulip(g, { h = 0.7, w = 0.34, pairs = 3 }) {
  g.box({ w: 0.035, h: h * 0.75, d: 0.03, z: 0.015, open: 'kb' });
  for (let i = 0; i < pairs; i++) for (const s of [-1, 1]) {
    g.push().at(s * w * 0.27, h * (0.12 + (0.5 * i) / pairs), 0.015).rotZ(-s * 58);
    g.ball({ rx: w * 0.1, ry: w * 0.27, rz: 0.03, segments: 5, rings: 3 });
    g.pop();
  }
  for (const [a, l] of [[-32, 1], [0, 1.05], [32, 1]]) {
    g.push().at(0, h * 0.74, 0.02).rotZ(a).at(0, h * 0.12 * l, 0);
    g.ball({ rx: w * 0.13, ry: h * 0.14, rz: 0.035, segments: 5, rings: 3 });
    g.pop();
  }
}

/** Curls of white stucco on a terracotta field `w` x `h` (under the windows of the back front). */
export function bloom(g, { w = 1.1, h = 0.95, kind = 0 }) {
  for (const s of [-1, 1]) {
    if (kind) {
      // two squirrels face each other over a stem
      g.tube({ path: [[s * w * 0.12, 0.08 * h, 0.02], [s * w * 0.32, 0.1 * h, 0.02], [s * w * 0.42, 0.42 * h, 0.02], [s * w * 0.4, 0.76 * h, 0.02], [s * w * 0.27, 0.84 * h, 0.02], [s * w * 0.24, 0.66 * h, 0.02]], radii: [0.035, 0.05, 0.06, 0.055, 0.04, 0.02], segments: 5 });
      g.ball({ rx: w * 0.07, ry: h * 0.15, rz: 0.03, x: s * w * 0.2, y: h * 0.32, segments: 6, rings: 4 });
      g.ball({ rx: w * 0.055, ry: h * 0.07, rz: 0.03, x: s * w * 0.15, y: h * 0.5, segments: 6, rings: 4 });
    } else {
      g.tube({ path: [[0, 0.06 * h, 0.02], [s * w * 0.12, 0.3 * h, 0.02], [s * w * 0.33, 0.42 * h, 0.02], [s * w * 0.4, 0.66 * h, 0.02], [s * w * 0.27, 0.72 * h, 0.02]], radii: [0.03, 0.035, 0.035, 0.03, 0.02], segments: 5 });
      g.ball({ rx: w * 0.07, ry: h * 0.09, rz: 0.03, x: s * w * 0.27, y: h * 0.7, segments: 6, rings: 3 });
      g.tube({ path: [[s * w * 0.05, 0.08 * h, 0.02], [s * w * 0.28, 0.16 * h, 0.02], [s * w * 0.42, 0.1 * h, 0.02]], radii: [0.03, 0.045, 0.015], segments: 5 });
    }
  }
  g.push().at(0, kind ? h * 0.42 : h * 0.28, 0);
  tulip(g, { h: h * 0.62, w: w * 0.4, pairs: 1 });
  g.pop();
}

/** The hexagonal lantern on a gate post: `foot` of iron straps, pale glass, a wide black roof. Its foot at the origin. */
export function lantern(g, { m, h = 1.5 }) {
  const s = h / 1.5;
  g.push().scale(s);
  g.mat(m.iron);
  if (g.far) {
    g.box({ w: 0.5, h: 1.4, d: 0.5 });
    g.pop();
    return;
  }
  g.lathe({ segments: 6, sides: 6, profile: [[0.2, 0], [0.17, 0.1], [0.12, 0.38], [0.16, 0.44], [0.23, 0.5]] });
  g.mat(m.light).lathe({ segments: 6, sides: 6, y: 0.5, profile: [[0.2, 0], [0.24, 0.5]] });
  g.mat(m.iron).lathe({ segments: 6, sides: 6, y: 0.98, profile: [[0.24, 0], [0.42, 0.04], [0.42, 0.07], [0.12, 0.3], [0.05, 0.34], [0.05, 0.42], [0, 0.46]] });
  if (g.near) for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3;
    g.tube({ path: [[Math.sin(a) * 0.21, 0.48, Math.cos(a) * 0.21], [Math.sin(a) * 0.25, 1.02, Math.cos(a) * 0.25]], r: 0.02, segments: 4 });
  }
  g.pop();
}

/** A lantern on a chain from a bracket: the head of the bracket at the origin. */
export function hanging(g, { m, drop = 0.55, out = 0.35 }) {
  g.mat(m.iron).tube({ path: [[0, 0, 0], [0, 0.08, out * 0.6], [0, 0, out]], r: 0.025, segments: 4 });
  g.push().at(0, -drop, out);
  for (const s of [-1, 1]) g.tube({ path: [[0, drop, 0], [s * 0.13, 0.05, 0]], r: 0.01, segments: 3 });
  g.lathe({ segments: 6, sides: 6, profile: [[0.24, -0.06], [0.2, 0.02], [0.04, 0.12]] });
  g.mat(m.light).lathe({ segments: 6, sides: 6, y: -0.42, profile: [[0.12, 0], [0.18, 0.36]] });
  g.mat(m.iron).lathe({ segments: 6, sides: 6, y: -0.5, profile: [[0, 0], [0.13, 0.08], [0.14, 0.11]] });
  g.pop();
}
