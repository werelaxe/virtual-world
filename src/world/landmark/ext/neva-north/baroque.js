/**
 * Petrine Baroque pieces shared by the models of the Neva north bank (Peter and Paul Cathedral, the fortress
 * gates, the Kunstkamera, the Twelve Collegia): scroll consoles (volutes), cherub heads on keystones, the flying
 * angel of the spire, curly gables. Pure kit calls: they run in the worker like the models.
 *
 * Every function takes the `Geo` first and draws in its current frame and material unless it says otherwise.
 */

const DEG = Math.PI / 180;

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/**
 * A scroll console (volute) seen from the front, in the x-y plane, extruded from `z0` to `z1`: it falls from the
 * inner top `(0, h)` to the outer foot `(w, 0)` in an ogee curve, the space under the curve filled, with a rolled
 * eye at the foot and a smaller one at the top. Mirror the frame for the left-hand one. `curve: 'concave'` makes the
 * curve fall steeply from the top and sweep out to a bigger roll at the foot (the tower volutes of Peter and Paul,
 * which must read as scrolls, not as a straight gable, from across the river).
 * `mat` the body, `rollMat` the rolls and the moulded edge (default the current material).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{w: number, h: number, z0?: number, z1?: number, eye?: number, curve?: 'ogee'|'concave', mat?: Object, rollMat?: Object}} o
 */
export function volute(g, o) {
  const w = o.w, h = o.h;
  const z0 = o.z0 === undefined ? -0.6 : o.z0, z1 = o.z1 === undefined ? 0.6 : o.z1;
  const concave = o.curve === 'concave';
  const r = o.eye || Math.min(w, h) * (concave ? 0.2 : 0.17);
  const n = g.near ? 16 : g.mid ? 8 : concave ? 5 : 3;
  g.push();
  if (o.mat) g.mat(o.mat);
  const curve = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    // ogee: flat at both ends; concave: falls steeply from the upper tier and sweeps out to the big roll at the foot
    curve.push([(w - r) * s, concave ? 2 * r + (h - 2 * r) * Math.pow(1 - s, 2.2) : h - (h - 2 * r) * smooth(s)]);
  }
  const pts = [[0, 0], [w - r, 0]];
  for (let i = n; i >= 0; i--) pts.push(curve[i]);
  g.extrude({ pts, z0, z1 });
  if (o.rollMat) g.mat(o.rollMat);
  if (g.near) {
    // the moulded edge along the curve, standing a little proud of both faces
    const band = [];
    for (let i = 0; i <= n; i++) band.push(curve[i]);
    const th = Math.max(0.12, r * 0.35);
    for (let i = 0; i < n; i++) {
      const a = band[i], b = band[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = dy / l, ny = -dx / l; // pointing up-out of the curve
      g.extrude({
        pts: [[a[0], a[1]], [b[0], b[1]], [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]],
        z0: z0 - 0.05,
        z1: z1 + 0.05,
      });
    }
  }
  // the rolls: discs on the z axis
  const seg = g.seg(16, 10, 6);
  const roll = (cx, cy, rr) => {
    g.push().at(cx, cy, 0).rotX(90);
    // after rotX(90) the axis of the cylinder (local y) runs along +z
    const e = g.far ? 0 : 0.05;
    g.cyl({ r: rr, h: z1 - z0 + 2 * e, y: z0 - e, segments: seg });
    if (g.near) {
      // the spiral read as two stepped discs on each face
      g.cyl({ r: rr * 0.62, h: z1 - z0 + 0.24, y: z0 - 0.12, segments: seg });
      g.cyl({ r: rr * 0.28, h: z1 - z0 + 0.38, y: z0 - 0.19, segments: 8 });
    }
    g.pop();
  };
  if (!g.far) {
    roll(w - r, r, r);
    roll(r * 0.55, h - r * 0.55, r * 0.55);
  }
  g.pop();
  return g;
}

/**
 * A cherub head with two little wings, facing +z, centred on the origin (keystones of windows). `s` = height of the
 * head in metres. Near only (call it inside `if (g.near)`).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{s?: number, mat?: Object, wingMat?: Object}} [o]
 */
export function cherub(g, o = {}) {
  const s = o.s || 0.4;
  g.push();
  if (o.mat) g.mat(o.mat);
  g.ball({ rx: s * 0.42, ry: s * 0.5, rz: s * 0.4, y: 0, z: s * 0.18, segments: 10, rings: 6 });
  // curls of hair
  g.ball({ rx: s * 0.46, ry: s * 0.3, rz: s * 0.38, y: s * 0.22, z: s * 0.12, segments: 8, rings: 4 });
  if (o.wingMat) g.mat(o.wingMat);
  for (const m of [-1, 1]) {
    g.extrude({
      pts: [[m * s * 0.3, -s * 0.1], [m * s * 1.15, s * 0.25], [m * s * 1.05, s * 0.05], [m * s * 0.9, -s * 0.12], [m * s * 0.6, -s * 0.3]],
      z0: 0,
      z1: s * 0.12,
    });
  }
  g.pop();
  return g;
}

/**
 * The flying angel of the Peter and Paul spire holding the cross (dossier 3.10): the figure flies almost level,
 * face towards +z, wings spread, one arm reaching forward, both hands on the shaft of a Latin cross that stands
 * upright from the ball under it. Draws from the origin (top of the ball) upwards; `h` = angel height (3.2),
 * `crossH` = height of the cross (6.5), `crossY` = height of the foot of the cross above the origin.
 * Returns the top y.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{h?: number, crossH?: number, crossY?: number, mat?: Object}} [o]
 */
export function flyingAngel(g, o = {}) {
  const h = o.h || 3.2, ch = o.crossH || 6.5, cy = o.crossY === undefined ? 1.2 : o.crossY;
  g.push();
  if (o.mat) g.mat(o.mat);
  // the cross: a thin square shaft and the bar near the top; the angel hangs from its lower half
  const t = g.far ? 0.22 : 0.16;
  g.box({ w: t, h: ch, d: t, y: cy, z: 0 });
  g.box({ w: ch * 0.36, h: t, d: t, y: cy + ch * 0.74, z: 0 });
  if (!g.far) {
    // trefoil-ish ends of the arms
    for (const [x, y] of [[-ch * 0.18, cy + ch * 0.74 + t / 2], [ch * 0.18, cy + ch * 0.74 + t / 2], [0, cy + ch]]) g.ball({ r: t * 0.9, x, y, segments: 8, rings: 5 });
  }
  // the gilded rod of the vane from the ball up to the angel's foot
  g.box({ w: t * 0.7, h: cy * 0.75, d: t * 0.7, y: 0, z: -h * 0.32 });
  // the angel flies behind the cross towards +z, body inclined 55°, its hands on the shaft
  g.push().at(0, cy * 0.75, -h * 0.32).rotX(55);
  if (g.far) {
    g.box({ w: h * 0.26, h: h * 0.9, d: h * 0.16 });
    g.box({ w: h * 1.15, h: h * 0.08, d: h * 0.24, y: h * 0.72, z: -h * 0.08 });
  } else {
    g.withLod('mid', () =>
      g.figure({
        h,
        robe: 'long',
        pose: { base: 'stand', armR: [95, 5, 35], armL: [100, -5, 30], legR: [-8, 12, 0], legL: [-22, 25, 0], bow: -30 },
        wings: { span: 0.62, raise: 25, sweep: 40 },
      }),
    );
  }
  g.pop();
  g.pop();
  return cy + ch;
}

/**
 * Outline of a curly Baroque gable `w` wide and `h` high, seen from the front, foot on y = 0, centred on x = 0:
 * two reversed scrolls climb from the ends to a narrower top crowned by a segmental arch. `[[x, y], ...]`
 * counter-clockwise.
 * @param {number} w @param {number} h @param {number} [n]
 */
export function curlyGableOutline(w, h, n = 10) {
  const hw = w / 2, top = h * 0.78, tw = w * 0.22;
  const pts = [[-hw, 0], [hw, 0]];
  // right side: concave rise from the outer foot to the shoulder of the top
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    const x = hw - (hw - tw) * s;
    const y = h * 0.18 + (top - h * 0.18) * Math.sin((s * Math.PI) / 2) ** 1.6;
    pts.push([x, y]);
  }
  // the segmental crown
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([tw * Math.cos(a), top + (h - top) * Math.sin(a)]);
  }
  for (let i = 0; i < n; i++) {
    const s = 1 - i / n;
    const x = -(hw - (hw - tw) * s);
    const y = h * 0.18 + (top - h * 0.18) * Math.sin((s * Math.PI) / 2) ** 1.6;
    pts.push([x, y]);
  }
  pts.push([-hw, h * 0.18]);
  return pts;
}

/**
 * Raking moulding along an outline's upper edge: `sweepV` with a small cornice profile (the outline as given by
 * `curlyGableOutline`, its first two points are the foot and are skipped).
 * @param {import('../../kit/geo.js').Geo} g
 */
export function gableMoulding(g, outline, z, size = 0.3) {
  // clockwise seen from the front: from the left foot over the top to the right foot
  const top = outline.slice(2).reverse();
  top.unshift([outline[0][0], outline[0][1]]);
  top.push([outline[1][0], outline[1][1]]);
  // drop the vertical foot segments
  const path = top.filter((p) => p[1] > 0.01);
  g.sweepV({ path, z, profile: [[0, 0], [size * 0.5, size * 0.1], [size * 0.7, size * 0.5], [size, size * 0.6], [size, size], [0, size]] });
  return g;
}

export { DEG };
