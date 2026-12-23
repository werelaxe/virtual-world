/**
 * Small carved work the three fronts share: the lion's mask of keystones and friezes, the theatre mask, the Greek key.
 * All face +z round the origin and take the current material; `dark` is a material for the holes of eyes and mouths.
 */

/** A lion's mask in a ring of mane, `h` high. */
export function lionMask(g, h) {
  g.push().rotX(90).lathe({ profile: [[h * 0.48, 0], [h * 0.45, h * 0.1], [h * 0.3, h * 0.17]], segments: 26, lobes: 13, lobeDepth: 0.12 }).pop();
  g.ball({ rx: h * 0.27, ry: h * 0.31, rz: h * 0.17, y: h * 0.04, z: h * 0.07, segments: 9, rings: 6 });
  g.ball({ rx: h * 0.18, ry: h * 0.13, rz: h * 0.13, y: -h * 0.12, z: h * 0.18, segments: 8, rings: 5 });
  g.capsule([0, h * 0.2, h * 0.2], [0, -h * 0.06, h * 0.3], h * 0.035, h * 0.055, { segments: 5 });
  for (const s of [-1, 1]) {
    g.ball({ r: h * 0.09, x: s * h * 0.26, y: h * 0.31, z: h * 0.09, segments: 6, rings: 4 });
    g.ball({ rx: h * 0.11, ry: h * 0.05, rz: h * 0.06, x: s * h * 0.13, y: h * 0.16, z: h * 0.21, segments: 6, rings: 4 });
  }
}

/** A theatre mask about `r` high from chin to brow: hollow eyes and an open mouth in a head of curls. */
export function theatreMask(g, dark, r) {
  g.ball({ rx: r * 0.4, ry: r * 0.54, rz: r * 0.24, segments: 9, rings: 7 });
  g.ball({ rx: r * 0.3, ry: r * 0.1, rz: r * 0.12, y: r * 0.24, z: r * 0.17, segments: 8, rings: 4 });
  g.capsule([0, r * 0.2, r * 0.24], [0, -r * 0.05, r * 0.31], r * 0.045, r * 0.07, { segments: 5 });
  for (const s of [-1, 1]) {
    g.ball({ rx: r * 0.12, ry: r * 0.11, rz: r * 0.07, x: s * r * 0.17, y: -r * 0.08, z: r * 0.2, segments: 6, rings: 4 });
    for (let i = 0; i < 4; i++) g.ball({ r: r * (0.17 - i * 0.012), x: s * r * (0.16 + 0.12 * i + (i === 3 ? -0.04 : 0)), y: r * (0.52 - 0.13 * i * (1 + i * 0.28)), z: r * 0.06, segments: 6, rings: 4 });
  }
  g.push().mat(dark);
  for (const s of [-1, 1]) g.ball({ rx: r * 0.085, ry: r * 0.05, rz: r * 0.05, x: s * r * 0.165, y: r * 0.1, z: r * 0.215, segments: 6, rings: 4 });
  g.ball({ rx: r * 0.12, ry: r * 0.1, rz: r * 0.05, y: -r * 0.24, z: r * 0.205, segments: 7, rings: 4 });
  g.pop();
}

/** A Greek key in relief `w` wide and `h` high (its foot on y = 0), `n` turns, the hooks facing each other; seen from below. */
export function greekKey(g, w, h, n) {
  const p = w / n, t = h * 0.13, bar = (x0, x1, y0, y1) => g.box({ w: x1 - x0, h: y1 - y0, d: 0.045, x: (x0 + x1) / 2, y: y0, z: 0.022, open: 'kt' });
  bar(-w / 2, w / 2, h - t, h);
  bar(-w / 2, w / 2, 0, t);
  for (let i = 0; i < n; i++) {
    const c = -w / 2 + (i + 0.5) * p, q = p * 0.4;
    bar(c - q, c - q + t, t, h * 0.62);
    bar(c - q + t, c - q * 0.2, h * 0.62 - t, h * 0.62);
    bar(c + q - t, c + q, h * 0.38, h - t);
    bar(c + q * 0.2, c + q - t, h * 0.38, h * 0.38 + t);
    bar(c - t / 2, c + t / 2, h * 0.42, h * 0.58);
  }
}
