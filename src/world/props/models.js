/**
 * The street furniture of Saint Petersburg as procedural models (DOM-free, pure): docs/style/street.md §10.
 *
 * Every model is built in metres, y up, standing on y = 0 (the pavement), its front towards +z. The catalogue
 * `MODELS` is shared by the worker (placement, which only needs the indices) and the main thread (which
 * uploads the geometry once). Flat faces with artwork (road signs, dials, posters, the names of the stops) are
 * not geometry: they are quads of the face atlas (faces.js) placed next to the models.
 *
 * Sizes and colours follow street.md §10.1–10.14 and the palette §12; anything marked [E] there may be tuned.
 */
import { Builder, PART, FLAG, shade } from './geom.js';
import { SOFA, treillageSofa } from '../vegetation/benches.js';

/* ------------------------------------------------------------------------------------------- palette */

export const COL = Object.freeze({
  iron: '#1C1E1F',
  ironOld: '#2A2420',
  black: '#141516',
  binBlack: '#1E1E1E',
  lampBlack: '#18191B',
  galv: '#9A9EA2',
  galvDark: '#7E8286',
  signalGrey: '#6E7377',
  graphite: '#4A4D52',
  graphiteDark: '#2E3034',
  benchWhite: '#ECEAE2',
  benchBrown: '#4A3526',
  benchGreen: '#2F5A3C',
  granitePink: '#B5958A',
  graniteGrey: '#9C9A94',
  graniteWeathered: '#A8938B',
  concrete: '#9A978F',
  concreteDark: '#7D7A73',
  postBlue: '#0055A6',
  metroBlue: '#0A5DA8',
  stopBlue: '#1E3A6E',
  bronze: '#4A4431',
  bronzeLight: '#6B5F3E',
  gold: '#D4AF37',
  glass: '#8D999D', // toughened glass of a shelter: nearly clear, a pale grey-green film
  polycarbonate: '#A3ADB0', // its roof sheet
  glassDark: '#2A3138',
  white: '#E8E8E4',
  soil: '#3A2E24',
  wood: '#7A5A3C',
  red: '#C8201E',
  yellow: '#E9B000',
  cabinet: '#8E918F',
});

/* ------------------------------------------------------------------------------------------ helpers */

/** A lens (shallow dome) of radius r on the plane z = z0, facing +z, centre (x, y). */
function lens(b, x, y, z0, r, colour, part) {
  b.push().translate(x, y, z0).rotateX(Math.PI / 2);
  b.color(colour).rough(0.15).metal(0).flags(FLAG.NOSNOW).part(part);
  b.lathe(
    [
      [r, 0],
      [r * 0.85, r * 0.18],
      [r * 0.45, r * 0.27],
      [0, r * 0.3],
    ],
    12,
  );
  b.part(0).flags(0);
  b.pop();
}

/** A round visor over the upper half of a lens: a half tube along +z, both skins. */
function visor(b, x, y, z0, r, len, colour) {
  b.push().translate(x, y, z0).rotateX(Math.PI / 2);
  b.color(colour).rough(0.55).metal(0.2);
  b.twoSided((bb) =>
    bb.lathe(
      [
        [r, 0],
        [r, len],
      ],
      8,
      { a0: Math.PI / 2 - 0.25, a1: Math.PI * 1.5 + 0.25 },
    ),
  );
  b.pop();
}

/** A circle polygon (counter-clockwise) for prisms. */
function circle(cx, cy, r, n = 12) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** A slanted box: a bar from point a to point b (3D) with a square section of side s. */
function bar(b, a, c, s) {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const dz = c[2] - a[2];
  const L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return;
  b.push().translate(a[0], a[1], a[2]);
  // orient local +y along the bar
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.acos(Math.max(-1, Math.min(1, dy / L)));
  b.rotateY(yaw).rotateX(pitch);
  b.box(-s / 2, 0, -s / 2, s / 2, L, s / 2);
  b.pop();
}

/* ---------------------------------------------------------------------------------- traffic signals */

/** Grey post of a signal head, 3.6 m (street.md 10.8: grey post 0.10–0.14 across). */
function sigPost(b) {
  b.mat(COL.signalGrey, 0.55, 0.55);
  b.box(-0.15, 0, -0.15, 0.15, 0.02, 0.15);
  b.cyl(0.075, 0, 0.25, 8, { r1: 0.06, cap0: false, cap1: false });
  b.cyl(0.06, 0.25, 3.55, 8, { cap0: false });
  b.sphere(0.06, 3.55, 8, 3, 0, Math.PI / 2);
  // a band of black and white at eye height (many posts carry it)
  b.color('#1A1A1A').rough(0.6).metal(0.2);
  b.cyl(0.0615, 1.0, 1.25, 8, { caps: false });
  b.color('#E2E2DC');
  b.cyl(0.0615, 1.25, 1.5, 8, { caps: false });
}

/** Mast of an overhead arm, 6.6 m. */
function sigMast(b) {
  b.mat(COL.signalGrey, 0.5, 0.6);
  b.box(-0.22, 0, -0.22, 0.22, 0.03, 0.22);
  b.cyl(0.13, 0.03, 0.6, 10, { r1: 0.11, cap0: false, cap1: false });
  b.cyl(0.11, 0.6, 6.6, 10, { r1: 0.085, cap0: false });
  b.sphere(0.085, 6.6, 8, 3, 0, Math.PI / 2);
}

/** Overhead arm: a tube from x = 0 to x = 1 (scaled to its length along x) with a thin brace. */
function sigArm(b) {
  b.mat(COL.signalGrey, 0.5, 0.6);
  b.push().rotateZ(-Math.PI / 2);
  b.cyl(0.065, 0, 1, 8, { r1: 0.05, cap0: false });
  b.pop();
  // brace from the mast down to a third of the arm
  b.push().translate(0, -0.6, 0);
  b.push().rotateZ(-Math.atan2(0.33, 0.6));
  b.cyl(0.025, 0, Math.hypot(0.33, 0.6), 5, { caps: false });
  b.pop();
  b.pop();
}

/**
 * Vehicle head: three round lenses red / amber / green in a black housing with long visors (street.md 10.8).
 * `small` is the repeater (lens 0.20, housing 0.30 × 0.85). Origin: the middle of the back at the bottom edge;
 * the bracket reaches 0.12 behind it to the post.
 */
function sigHead(b, small = false) {
  const W = small ? 0.3 : 0.42;
  const H = small ? 0.85 : 1.2;
  const D = small ? 0.2 : 0.25;
  const r = small ? 0.1 : 0.15;
  const step = H / 3;
  b.mat(COL.black, 0.45, 0.25);
  // housing with rounded-looking chamfered edges
  b.box(-W / 2, 0, 0, W / 2, H, D);
  b.color('#202224');
  b.box(-W / 2 - 0.01, -0.01, -0.01, W / 2 + 0.01, 0.0, D + 0.01);
  b.box(-W / 2 - 0.01, H, -0.01, W / 2 + 0.01, H + 0.012, D + 0.01);
  // backboard with a white rim (common on main heads)
  if (!small) {
    b.color('#101112').rough(0.6);
    b.box(-W / 2 - 0.13, -0.08, -0.025, W / 2 + 0.13, H + 0.08, -0.005);
    b.color('#D8D8D2').rough(0.5);
    for (const [x0, x1, y0, y1] of [
      [-W / 2 - 0.13, W / 2 + 0.13, -0.08, -0.05],
      [-W / 2 - 0.13, W / 2 + 0.13, H + 0.05, H + 0.08],
      [-W / 2 - 0.13, -W / 2 - 0.1, -0.08, H + 0.08],
      [W / 2 + 0.1, W / 2 + 0.13, -0.08, H + 0.08],
    ]) b.box(x0, y0, -0.006, x1, y1, -0.003);
  }
  // bracket to the post
  b.mat(COL.signalGrey, 0.5, 0.5);
  b.box(-0.03, H * 0.25, -0.13, 0.03, H * 0.25 + 0.05, 0);
  b.box(-0.03, H * 0.75, -0.13, 0.03, H * 0.75 + 0.05, 0);
  // lenses, top to bottom red, amber, green
  const lamps = [
    [PART.LAMP_RED, '#4A0D0A'],
    [PART.LAMP_AMBER, '#4A3208'],
    [PART.LAMP_GREEN, '#0A3A2A'],
  ];
  for (let k = 0; k < 3; k++) {
    const y = H - step * (k + 0.5);
    b.mat('#0B0B0C', 0.7, 0);
    b.box(-r - 0.02, y - r - 0.02, D, r + 0.02, y + r + 0.02, D + 0.005);
    lens(b, 0, y, D + 0.005, r, lamps[k][1], lamps[k][0]);
    visor(b, 0, y, D + 0.005, r + 0.025, small ? 0.16 : 0.26, COL.black);
  }
}

/** A stick figure (standing or walking) as polygons in the x-y plane, centred at (0, 0), height h. */
function figure(walking, h) {
  const s = h / 1.0;
  const P = (x, y) => [x * s, y * s];
  const parts = [];
  parts.push(circle(0, 0.4 * s, 0.085 * s, 10));
  if (!walking) {
    parts.push([P(-0.11, 0.3), P(0.11, 0.3), P(0.12, -0.05), P(0.07, -0.05), P(0.07, -0.5), P(0.01, -0.5), P(0.0, -0.08), P(-0.01, -0.5), P(-0.07, -0.5), P(-0.07, -0.05), P(-0.12, -0.05)]);
  } else {
    parts.push([P(-0.07, 0.3), P(0.09, 0.3), P(0.1, 0.05), P(0.04, 0.0), P(0.2, -0.5), P(0.12, -0.5), P(0.0, -0.12), P(-0.12, -0.5), P(-0.21, -0.48), P(-0.05, -0.02), P(-0.08, 0.1)]);
    parts.push([P(0.08, 0.27), P(0.24, 0.02), P(0.19, -0.01), P(0.05, 0.17)]);
    parts.push([P(-0.06, 0.27), P(-0.22, 0.05), P(-0.17, 0.0), P(-0.05, 0.13)]);
  }
  return parts;
}

/** Pedestrian head: two square sections, red standing figure above, green walking figure below. */
function sigPed(b) {
  const W = 0.32;
  const H = 0.64;
  const D = 0.2;
  b.mat(COL.black, 0.45, 0.25);
  b.box(-W / 2, 0, 0, W / 2, H, D);
  b.mat(COL.signalGrey, 0.5, 0.5);
  b.box(-0.03, 0.12, -0.13, 0.03, 0.17, 0);
  b.box(-0.03, 0.47, -0.13, 0.03, 0.52, 0);
  for (const [cy, walking, part, off] of [
    [H * 0.75, false, PART.PED_RED, '#3A0C0A'],
    [H * 0.25, true, PART.PED_GREEN, '#0A3324'],
  ]) {
    b.mat('#070707', 0.3, 0).flags(FLAG.NOSNOW);
    b.box(-0.13, cy - 0.13, D, 0.13, cy + 0.13, D + 0.004);
    b.color(off).rough(0.2).part(part);
    for (const poly of figure(walking, 0.22)) {
      const pts = poly.map((p) => [p[0], p[1] + cy]);
      b.prism(pts, D + 0.004, D + 0.007, { back: false, sides: false });
    }
    b.part(0).flags(0);
    // square hood: top and sides
    b.mat(COL.black, 0.5, 0.2);
    b.twoSided((bb) => {
      bb.quad([-0.15, cy + 0.15, D], [0.15, cy + 0.15, D], [0.15, cy + 0.15, D + 0.14], [-0.15, cy + 0.15, D + 0.14]);
      bb.quad([-0.15, cy - 0.12, D + 0.1], [-0.15, cy - 0.12, D], [-0.15, cy + 0.15, D], [-0.15, cy + 0.15, D + 0.14]);
      bb.quad([0.15, cy - 0.12, D], [0.15, cy - 0.12, D + 0.1], [0.15, cy + 0.15, D + 0.14], [0.15, cy + 0.15, D]);
    });
  }
}

/** Controller cabinet 0.6 × 1.3 × 0.35 on a concrete plinth (street.md 10.8). */
function sigBox(b) {
  b.mat(COL.concrete, 0.9, 0);
  b.box(-0.36, 0, -0.22, 0.36, 0.12, 0.22);
  b.mat(COL.cabinet, 0.55, 0.35);
  b.box(-0.3, 0.12, -0.175, 0.3, 1.42, 0.175);
  // roof with a drip edge
  b.color(shade(COL.cabinet, 0.9));
  b.box(-0.33, 1.42, -0.2, 0.33, 1.46, 0.2);
  // door seams and the lock
  b.color('#5A5D5C');
  b.box(-0.005, 0.18, 0.175, 0.005, 1.36, 0.178);
  b.box(-0.27, 0.18, 0.175, -0.26, 1.36, 0.178);
  b.box(0.26, 0.18, 0.175, 0.27, 1.36, 0.178);
  b.box(0.05, 0.75, 0.175, 0.08, 0.82, 0.19);
  // vents
  for (let k = 0; k < 4; k++) b.box(-0.2, 1.2 - k * 0.04, 0.175, -0.05, 1.212 - k * 0.04, 0.183);
}

/** Galvanised sign post, 3.3 m (street.md 10.9). */
function signPost(b) {
  b.mat(COL.galv, 0.42, 0.85);
  b.cyl(0.034, 0, 3.3, 7, { cap0: false });
  b.color(COL.galvDark);
  b.cyl(0.036, 3.3, 3.33, 7, { cap0: false });
}

/** Clamps behind a sign face at height y (the face itself is a quad of the atlas). */
function signClamp(b) {
  b.mat(COL.galvDark, 0.5, 0.8);
  b.box(-0.3, -0.02, -0.035, 0.3, 0.02, -0.012);
  b.box(-0.04, -0.03, -0.05, 0.04, 0.03, -0.012);
}

/* ------------------------------------------------------------------------------------------ benches */

/** BN1 garden sofa: white slats on four black cast legs, back gently raked (street.md 10.1). 2.7 m long. */
function benchBN1(b) {
  const L = 2.7;
  // cast frames
  b.mat(COL.iron, 0.55, 0.45);
  for (const x of [-1.22, -0.41, 0.41, 1.22]) {
    b.push().translate(x, 0, 0);
    bar(b, [0, 0, 0.24], [0, 0.42, 0.2], 0.045);
    bar(b, [0, 0, -0.22], [0, 0.42, -0.18], 0.045);
    bar(b, [0, 0.4, 0.26], [0, 0.4, -0.24], 0.04);
    bar(b, [0, 0.38, -0.2], [0, 0.88, -0.36], 0.04);
    // scrolled feet
    b.box(-0.03, 0, 0.18, 0.03, 0.04, 0.3);
    b.box(-0.03, 0, -0.28, 0.03, 0.04, -0.16);
    b.pop();
  }
  // slats: 6 on the seat, 6 on the back
  b.mat(COL.benchWhite, 0.7, 0).flags(FLAG.TINT);
  for (let k = 0; k < 6; k++) {
    const z = 0.25 - k * 0.083;
    b.box(-L / 2, 0.43, z - 0.06, L / 2, 0.455, z);
  }
  for (let k = 0; k < 6; k++) {
    const t = 0.1 + k * 0.08;
    const y = 0.46 + t * 0.9;
    const z = -0.2 - t * 0.31;
    b.push().translate(0, y, z).rotateX(-0.33);
    b.box(-L / 2, -0.03, -0.012, L / 2, 0.03, 0.012);
    b.pop();
  }
  b.flags(0);
}

/** BN2 Soviet park bench: cast-iron scroll ends, slats stained brown or painted green; 2.0 m. */
function benchBN2(b) {
  const L = 2.0;
  b.mat(COL.iron, 0.6, 0.4);
  const side = [
    [0.27, 0],
    [0.21, 0],
    [0.18, 0.37],
    [-0.16, 0.37],
    [-0.2, 0],
    [-0.27, 0],
    [-0.23, 0.41],
    [-0.33, 0.8],
    [-0.27, 0.82],
    [-0.17, 0.44],
    [0.22, 0.44],
    [0.29, 0.5],
    [0.31, 0.44],
    [0.25, 0.39],
  ];
  for (const x of [-0.92, 0.92]) {
    b.push().translate(x, 0, 0).rotateY(Math.PI / 2);
    b.prism(
      side.map((p) => [-p[0], p[1]]),
      -0.025,
      0.025,
    );
    b.pop();
  }
  b.mat(COL.benchBrown, 0.75, 0).flags(FLAG.TINT);
  for (let k = 0; k < 4; k++) {
    const z = 0.22 - k * 0.11;
    b.box(-L / 2, 0.44, z - 0.085, L / 2, 0.47, z);
  }
  for (let k = 0; k < 3; k++) {
    const t = 0.15 + k * 0.12;
    b.push().translate(0, 0.46 + t * 0.95, -0.19 - t * 0.27).rotateX(-0.28);
    b.box(-L / 2, -0.045, -0.014, L / 2, 0.045, 0.014);
    b.pop();
  }
  b.flags(0);
}

/** BN3 modern: timber slats on two granite blocks, no back; 3.0 m. */
function benchBN3(b) {
  b.mat(COL.graniteGrey, 0.75, 0).flags(FLAG.TINT);
  b.box(-1.35, 0, -0.22, -0.95, 0.4, 0.22);
  b.box(0.95, 0, -0.22, 1.35, 0.4, 0.22);
  b.mat('#8A6A48', 0.7, 0);
  for (let k = 0; k < 7; k++) {
    const z = -0.25 + k * 0.072;
    b.box(-1.5, 0.4, z, 1.5, 0.45, z + 0.06);
  }
  b.mat(COL.graphite, 0.5, 0.6);
  b.box(-1.5, 0.38, -0.25, 1.5, 0.4, 0.25);
  b.flags(0);
}

/** BN5 yard bench: two planks on steel tube legs, a third as a back, thick paint; 1.5 m. */
function benchBN5(b) {
  b.mat('#3B3E3A', 0.6, 0.5);
  for (const x of [-0.6, 0.6]) {
    b.tube(
      [
        [x, 0, 0.18],
        [x, 0.4, 0.18],
        [x, 0.4, -0.15],
        [x, 0, -0.15],
      ],
      0.022,
      5,
    );
    b.tube(
      [
        [x, 0.4, -0.15],
        [x, 0.78, -0.24],
      ],
      0.02,
      5,
    );
  }
  b.mat(COL.benchGreen, 0.55, 0).flags(FLAG.TINT);
  b.box(-0.75, 0.42, 0.02, 0.75, 0.465, 0.2);
  b.box(-0.75, 0.42, -0.17, 0.75, 0.465, -0.0);
  b.push().translate(0, 0.66, -0.21).rotateX(-0.22);
  b.box(-0.75, -0.08, -0.02, 0.75, 0.08, 0.02);
  b.pop();
  b.flags(0);
}

/* --------------------------------------------------------------------------------------------- bins */

/** U1 tipping bin: a slightly conical bucket pivoted between two posts; `hood` adds the small hood. */
function binU1(b, hood) {
  b.mat(COL.binBlack, 0.55, 0.35);
  for (const x of [-0.235, 0.235]) b.box(x - 0.025, 0, -0.025, x + 0.025, 0.96, 0.025);
  b.box(-0.235, 0.94, -0.015, 0.235, 0.96, 0.015);
  // bucket
  b.lathe(
    [
      [0.0, 0.37],
      [0.15, 0.37],
      [0.18, 0.84],
      [0.19, 0.85],
    ],
    12,
    { smooth: true },
  );
  b.flipped((bb) =>
    bb.lathe(
      [
        [0.165, 0.42],
        [0.175, 0.84],
      ],
      12,
    ),
  );
  // galvanised liner rim
  b.mat(COL.galv, 0.4, 0.8);
  b.lathe(
    [
      [0.175, 0.84],
      [0.19, 0.86],
      [0.175, 0.87],
    ],
    12,
  );
  b.disc(0.168, 0.6, 10, 1);
  // pivots
  b.mat(COL.binBlack, 0.5, 0.5);
  b.box(-0.235, 0.7, -0.02, 0.235, 0.74, 0.02);
  if (hood) {
    b.mat(COL.binBlack, 0.5, 0.4);
    b.twoSided((bb) => bb.sphere(0.21, 0.9, 10, 3, 0, Math.PI / 2));
  }
}

/** U2 cast urn: fluted vase on a square foot, black; the band under the lip takes the tint (gilt or black). */
function binU2(b) {
  b.mat(COL.binBlack, 0.5, 0.45);
  b.box(-0.17, 0, -0.17, 0.17, 0.06, 0.17);
  b.box(-0.14, 0.06, -0.14, 0.14, 0.1, 0.14);
  b.lathe(
    [
      [0.09, 0.1],
      [0.07, 0.16],
      [0.13, 0.22],
      [0.2, 0.36],
      [0.225, 0.5],
      [0.2, 0.62],
    ],
    16,
    { smooth: false },
  );
  b.flags(FLAG.TINT).color(COL.gold).rough(0.35).metal(0.9);
  b.lathe(
    [
      [0.2, 0.62],
      [0.205, 0.66],
    ],
    16,
  );
  b.flags(0).color(COL.binBlack).rough(0.5).metal(0.45);
  b.lathe(
    [
      [0.205, 0.66],
      [0.235, 0.72],
      [0.23, 0.75],
      [0.19, 0.75],
    ],
    16,
  );
  b.flipped((bb) =>
    bb.lathe(
      [
        [0.18, 0.5],
        [0.19, 0.75],
      ],
      12,
    ),
  );
  b.color('#2A2A28');
  b.disc(0.18, 0.55, 10, 1);
}

/** U3 precast concrete urn, bell-shaped, painted or bare (tint). */
function binU3(b) {
  b.mat(COL.concrete, 0.95, 0).flags(FLAG.TINT);
  b.lathe(
    [
      [0.17, 0],
      [0.19, 0.05],
      [0.13, 0.13],
      [0.15, 0.3],
      [0.24, 0.52],
      [0.25, 0.6],
      [0.21, 0.6],
    ],
    12,
    { smooth: true },
  );
  b.flags(0).color('#2E2A26');
  b.disc(0.21, 0.5, 10, 1);
}

/** 1.1 m³ wheeled yard container (architecture.md 6.3), body tint per coat. */
function container(b) {
  const W = 1.37;
  const D = 1.1;
  b.mat('#2f5b3a', 0.6, 0.15).flags(FLAG.TINT);
  // tapered body
  const y0 = 0.2;
  const y1 = 1.18;
  const bot = [W * 0.44, D * 0.42];
  const top = [W * 0.5, D * 0.5];
  const c = (sx, sz, y, x, z) => [x * sx, y, z * sz];
  for (const [ax, az, bx, bz] of [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ]) {
    b.quad(c(bot[0], bot[1], y0, ax, az), c(bot[0], bot[1], y0, bx, bz), c(top[0], top[1], y1, bx, bz), c(top[0], top[1], y1, ax, az));
  }
  b.quad(c(bot[0], bot[1], y0, -1, -1), c(bot[0], bot[1], y0, 1, -1), c(bot[0], bot[1], y0, 1, 1), c(bot[0], bot[1], y0, -1, 1));
  // rim
  b.box(-W / 2 - 0.02, y1, -D / 2 - 0.02, W / 2 + 0.02, y1 + 0.06, D / 2 + 0.02);
  // lid, darker, slightly raised to the back
  b.color(shade('#2f5b3a', 0.85));
  b.quad([-W / 2, y1 + 0.06, D / 2 + 0.03], [W / 2, y1 + 0.06, D / 2 + 0.03], [W / 2, y1 + 0.15, -D / 2], [-W / 2, y1 + 0.15, -D / 2]);
  b.tri([-W / 2, y1 + 0.06, D / 2 + 0.03], [-W / 2, y1 + 0.15, -D / 2], [-W / 2, y1 + 0.06, -D / 2]);
  b.tri([W / 2, y1 + 0.06, D / 2 + 0.03], [W / 2, y1 + 0.06, -D / 2], [W / 2, y1 + 0.15, -D / 2]);
  b.quad([-W / 2, y1 + 0.06, -D / 2], [-W / 2, y1 + 0.15, -D / 2], [W / 2, y1 + 0.15, -D / 2], [W / 2, y1 + 0.06, -D / 2]);
  b.box(-W / 2, y1 + 0.02, D / 2 + 0.01, W / 2, y1 + 0.07, D / 2 + 0.06);
  b.flags(0);
  // side pins and the front handle
  b.mat(COL.galvDark, 0.5, 0.8);
  b.box(-W / 2 - 0.06, 0.85, -0.04, -W / 2 + 0.01, 0.92, 0.04);
  b.box(W / 2 - 0.01, 0.85, -0.04, W / 2 + 0.06, 0.92, 0.04);
  // castors
  b.mat('#1A1A1A', 0.8, 0);
  for (const [x, z] of [
    [-0.5, -0.38],
    [0.5, -0.38],
    [-0.5, 0.38],
    [0.5, 0.38],
  ]) {
    b.box(x - 0.04, 0.12, z - 0.04, x + 0.04, 0.2, z + 0.04);
    b.push().translate(x, 0.08, z).rotateZ(Math.PI / 2);
    b.cyl(0.08, -0.03, 0.03, 8);
    b.pop();
  }
}

/* ------------------------------------------------------------------------------- bollards and guards */

/** K2 street bollard: slim cast-iron post with a ball head and two collars, 0.85 high. */
function bollardK2(b) {
  b.mat(COL.iron, 0.5, 0.5);
  b.lathe(
    [
      [0.085, 0],
      [0.085, 0.04],
      [0.07, 0.07],
      [0.05, 0.12],
      [0.05, 0.6],
      [0.065, 0.62],
      [0.065, 0.66],
      [0.05, 0.67],
      [0.05, 0.69],
      [0.06, 0.71],
      [0.04, 0.73],
    ],
    8,
  );
  b.sphere(0.07, 0.79, 8, 4);
}

/** K3 concrete hemisphere, 0.50 across × 0.32 high (tint: grey, whitewash, yellow). */
function bollardK3(b) {
  b.mat(COL.concrete, 0.95, 0).flags(FLAG.TINT);
  b.lathe(
    [
      [0.25, 0],
      [0.25, 0.05],
      [0.235, 0.13],
      [0.19, 0.22],
      [0.12, 0.29],
      [0.0, 0.32],
    ],
    10,
  );
  b.flags(0);
}

/** K1 cast-iron wheel guard: a stout cone with a domed cap bearing a rosette, 0.91 high (street.md 10.3). */
function guardIron(b) {
  b.mat(COL.ironOld, 0.65, 0.4);
  b.lathe(
    [
      [0.16, 0],
      [0.16, 0.04],
      [0.145, 0.07],
      [0.12, 0.72],
      [0.13, 0.75],
      [0.12, 0.78],
      [0.105, 0.82],
      [0.07, 0.87],
      [0.0, 0.89],
    ],
    10,
  );
  b.sphere(0.03, 0.895, 6, 3);
}

/** K1 granite wheel guard: a truncated hewn cone with a rounded top, 0.91 high. Granite tint. */
function guardGranite(b) {
  b.mat(COL.graniteGrey, 0.85, 0).flags(FLAG.TINT);
  b.lathe(
    [
      [0.17, 0],
      [0.155, 0.3],
      [0.12, 0.76],
      [0.1, 0.84],
      [0.06, 0.89],
      [0.0, 0.91],
    ],
    9,
    { smooth: false },
  );
  b.flags(0);
}

/** K4 chain post (granite), 0.75 high with a ring on top. */
function chainPost(b) {
  b.mat(COL.graniteGrey, 0.85, 0).flags(FLAG.TINT);
  b.box(-0.125, 0, -0.125, 0.125, 0.66, 0.125);
  b.push().translate(0, 0.66, 0);
  b.lathe(
    [
      [0.125, 0],
      [0.09, 0.07],
      [0.0, 0.09],
    ],
    4,
    { smooth: false },
  );
  b.pop();
  b.flags(0);
  b.mat(COL.iron, 0.6, 0.5);
  b.box(-0.02, 0.6, -0.14, 0.02, 0.64, 0.14);
}

/* ------------------------------------------------------------------------------ post, flags, clocks */

/** Underground hydrant's cast-iron cover, flush with the pavement. */
function hydrantCover(b) {
  b.mat('#2B2826', 0.7, 0.45);
  b.lathe(
    [
      [0.34, 0],
      [0.34, 0.012],
      [0.31, 0.018],
      [0.0, 0.016],
    ],
    14,
  );
  b.color('#3A3633');
  b.box(-0.2, 0.016, -0.02, 0.2, 0.022, 0.02);
  b.box(-0.02, 0.016, -0.2, 0.02, 0.022, 0.2);
}

function postboxBody(b, y0) {
  b.mat(COL.postBlue, 0.45, 0.3);
  b.box(-0.21, y0, -0.125, 0.21, y0 + 0.5, 0.125);
  // slanted lid, higher at the back
  b.quad([-0.23, y0 + 0.5, 0.145], [0.23, y0 + 0.5, 0.145], [0.23, y0 + 0.58, -0.135], [-0.23, y0 + 0.58, -0.135]);
  b.tri([-0.23, y0 + 0.5, 0.145], [-0.23, y0 + 0.58, -0.135], [-0.23, y0 + 0.5, -0.135]);
  b.tri([0.23, y0 + 0.5, 0.145], [0.23, y0 + 0.5, -0.135], [0.23, y0 + 0.58, -0.135]);
  b.quad([-0.23, y0 + 0.5, -0.135], [-0.23, y0 + 0.58, -0.135], [0.23, y0 + 0.58, -0.135], [0.23, y0 + 0.5, -0.135]);
  b.box(-0.23, y0 + 0.47, -0.135, 0.23, y0 + 0.5, 0.145);
  // the slot
  b.color('#0A1A30');
  b.box(-0.12, y0 + 0.4, 0.125, 0.12, y0 + 0.425, 0.132);
  // collection door seam
  b.color(shade(COL.postBlue, 0.75));
  b.box(-0.17, y0 + 0.04, 0.125, 0.17, y0 + 0.05, 0.128);
}

function postboxPost(b) {
  b.mat(COL.graphiteDark, 0.6, 0.4);
  b.box(-0.03, 0, -0.03, 0.03, 0.95, 0.03);
  postboxBody(b, 0.95);
}

function postboxWall(b) {
  b.mat(COL.graphiteDark, 0.6, 0.4);
  b.box(-0.12, 1.1, -0.15, 0.12, 1.16, -0.12);
  b.push().translate(0, 0, 0.01);
  postboxBody(b, 1.0);
  b.pop();
}

/** White tapered flagpole, 10 m with a finial (street.md 10.14). */
function flagpole(b) {
  b.mat(COL.white, 0.35, 0.4);
  b.box(-0.2, 0, -0.2, 0.2, 0.05, 0.2);
  b.cyl(0.07, 0.05, 10, 8, { r1: 0.035, cap0: false });
  b.color(COL.gold).rough(0.3).metal(0.9);
  b.sphere(0.07, 10.07, 8, 4);
}

/**
 * Flag cloth 1.5 × 1.0 streaming along +x from the pole (x = 0); the shader turns it with the wind and waves
 * it. White, blue and red stripes: the national flag.
 */
function flag(b) {
  const L = 1.5;
  const H = 1.0;
  const nx = 10;
  const stripes = ['#F2F2F0', '#1C3F94', '#D52B1E'];
  for (let s = 0; s < 3; s++) {
    const y1 = H - (s * H) / 3;
    const y0 = H - ((s + 1) * H) / 3;
    b.mat(stripes[s], 0.85, 0).part(PART.FLAG).flags(FLAG.NOSNOW);
    for (let k = 0; k < nx; k++) {
      const x0 = (k * L) / nx;
      const x1 = ((k + 1) * L) / nx;
      // aux.x: distance from the pole, both skins
      const v = (x, y, z, nz) => {
        b.aux(x, 0, 0);
        return b.v(x, y, z, 0, 0, nz);
      };
      const f = [v(x0, y0, 0, 1), v(x1, y0, 0, 1), v(x1, y1, 0, 1), v(x0, y1, 0, 1)];
      b.I.push(f[0], f[1], f[2], f[0], f[2], f[3]);
      const r = [v(x0, y0, 0, -1), v(x1, y0, 0, -1), v(x1, y1, 0, -1), v(x0, y1, 0, -1)];
      b.I.push(r[0], r[2], r[1], r[0], r[3], r[2]);
    }
  }
  b.part(0).flags(0).aux();
}

/** Clock case: a drum of radius 0.47 along z centred at (0, y, 0) with hands on both dials (z = ±(d/2)). */
function clockCase(b, y) {
  const R = 0.47;
  const d = 0.2;
  b.mat(COL.lampBlack, 0.4, 0.55);
  b.push().translate(0, y, -d / 2).rotateX(Math.PI / 2);
  b.lathe(
    [
      [R, 0],
      [R + 0.015, 0.03],
      [R + 0.015, d - 0.03],
      [R, d],
    ],
    20,
  );
  b.pop();
  // bezel rings
  for (const z of [d / 2, -d / 2]) {
    b.push().translate(0, y, z).rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2);
    b.lathe(
      [
        [R + 0.015, 0],
        [R + 0.01, 0.025],
        [R - 0.025, 0.02],
      ],
      20,
    );
    b.pop();
  }
  // hands: built pointing up (12 o'clock); the shader turns them around the pivot (aux)
  for (const [z, hour, minute] of [
    [d / 2 + 0.012, PART.HAND_HOUR, PART.HAND_MIN],
    [-d / 2 - 0.012, PART.HAND_HOUR_BACK, PART.HAND_MIN_BACK],
  ]) {
    const dz = z > 0 ? 0.006 : -0.006;
    b.mat('#111111', 0.5, 0.3).part(hour).aux(0, y, z);
    b.box(-0.016, y - 0.05, Math.min(z, z + dz), 0.016, y + 0.23, Math.max(z, z + dz));
    b.part(minute).aux(0, y, z + dz);
    b.box(-0.01, y - 0.06, Math.min(z + dz, z + 2 * dz), 0.01, y + 0.37, Math.max(z + dz, z + 2 * dz));
    b.part(0).aux();
    b.box(-0.022, y - 0.022, Math.min(z, z + 3 * dz), 0.022, y + 0.022, Math.max(z, z + 3 * dz));
  }
  b.part(0).aux();
}

/** Street clock on a post 4 m high, dial centre at 4.45 m. */
function clockPost(b) {
  b.mat(COL.lampBlack, 0.45, 0.5);
  b.lathe(
    [
      [0.2, 0],
      [0.2, 0.1],
      [0.14, 0.16],
      [0.13, 0.45],
      [0.09, 0.55],
      [0.075, 0.6],
      [0.06, 3.8],
      [0.08, 3.85],
      [0.08, 3.95],
    ],
    10,
  );
  b.box(-0.05, 3.95, -0.05, 0.05, 4.0, 0.05);
  clockCase(b, 4.45);
}

/** Street clock on a wall bracket: the wall is at x = −0.7 (outward normal +x); dial centre at the origin's 4.0 m. */
function clockWall(b) {
  b.mat(COL.lampBlack, 0.45, 0.5);
  b.box(-0.72, 3.7, -0.12, -0.68, 4.3, 0.12);
  bar(b, [-0.7, 4.0, 0], [-0.47, 4.0, 0], 0.05);
  bar(b, [-0.7, 3.75, 0], [-0.4, 3.98, 0], 0.03);
  clockCase(b, 4.0);
}

/* ----------------------------------------------------------------------------------- advertising */

/** Apothem of the three-sided advertising pillar (side 1.6 m). */
export const ADCOLUMN_APOTHEM = 1.6 / (2 * Math.sqrt(3));

/** Three-sided pillar (street.md 10.7): posters 1.4 × 3.0 behind glass, dark frame, a domed cap, 3.9 m. */
function adcolumn(b) {
  const tri = (r) => [0, 1, 2].map((k) => [Math.sin(Math.PI + (k * Math.PI * 2) / 3) * r, Math.cos(Math.PI + (k * Math.PI * 2) / 3) * r]);
  const R = (2 * ADCOLUMN_APOTHEM) / 1; // circumradius = 2 × apothem
  b.mat(COL.graphiteDark, 0.5, 0.5);
  // base
  const base = tri(R + 0.08);
  b.push().rotateX(-Math.PI / 2);
  b.prism(
    base.map((p) => [p[0], -p[1]]),
    0,
    0.42,
  );
  b.pop();
  // frame: corner columns and bands
  const c = tri(R);
  for (const p of c) b.box(p[0] - 0.06, 0.42, p[1] - 0.06, p[0] + 0.06, 3.5, p[1] + 0.06);
  b.push().rotateX(-Math.PI / 2);
  b.prism(
    tri(R - 0.02).map((p) => [p[0], -p[1]]),
    0.42,
    3.5,
    { front: false, back: false },
  );
  b.prism(
    tri(R + 0.05).map((p) => [p[0], -p[1]]),
    3.5,
    3.6,
  );
  b.pop();
  // cap with a finial
  b.push().translate(0, 3.6, 0);
  b.lathe(
    [
      [R * 0.75, 0],
      [R * 0.6, 0.12],
      [0.25, 0.24],
      [0.05, 0.27],
    ],
    6,
    { smooth: false },
  );
  b.pop();
  b.cyl(0.03, 3.85, 3.97, 5);
  b.sphere(0.05, 3.98, 6, 3);
  // light strips at night along the top band
  b.mat('#E8E4D8', 0.4, 0).part(PART.LIT);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI + (k * Math.PI * 2) / 3 + Math.PI / 3;
    b.push().rotateY(a);
    b.box(-0.6, 3.46, ADCOLUMN_APOTHEM - 0.01, 0.6, 3.48, ADCOLUMN_APOTHEM + 0.015);
    b.pop();
  }
  b.part(0);
}

/** Billboard 3 × 6 on a single mast 4.5 high (street.md 10.7, outside the old core). Boards at ±0.15 z. */
function billboard(b) {
  b.mat(COL.graphite, 0.55, 0.5);
  b.cyl(0.25, 0, 4.6, 10, { r1: 0.22 });
  b.box(-3.1, 4.5, -0.15, 3.1, 7.6, 0.15);
  b.box(-3.1, 4.3, 0.15, 3.1, 4.36, 0.75);
}

/* ------------------------------------------------------------------------------------------- stops */

/**
 * Stop shelter (street.md 10.4): graphite frame 5.0 × 1.7 × 2.6, a roof of tinted polycarbonate projecting
 * 0.3, a glass back wall, a city-format light box as the west end wall, a slatted bench, the name band along
 * the front edge of the roof. Front (the open side) towards +z. `board`: an arrivals board under the roof.
 */
function shelter(b, board) {
  const W = 5.0;
  const D = 1.7;
  const H = 2.6;
  const zb = -D / 2;
  const zf = D / 2;
  b.mat(COL.graphite, 0.45, 0.65);
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) b.box(x - 0.045, 0, zb - 0.045, x + 0.045, H, zb + 0.045);
  for (const x of [-W / 2, W / 2]) b.box(x - 0.045, 0, zf - 0.25 - 0.045, x + 0.045, H, zf - 0.25 + 0.045);
  // roof frame and the slab (shallow vault)
  b.box(-W / 2 - 0.3, H, zb - 0.1, W / 2 + 0.3, H + 0.08, zb + 0.02);
  b.box(-W / 2 - 0.3, H, zf - 0.04, W / 2 + 0.3, H + 0.08, zf + 0.25);
  b.mat(COL.polycarbonate, 0.3, 0).flags(FLAG.GLASS);
  const xs = [-W / 2 - 0.3, W / 2 + 0.3];
  const prof = [
    [zb - 0.1, H + 0.08],
    [0, H + 0.16],
    [zf + 0.25, H + 0.08],
  ];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [za, ya] = prof[k];
    const [zc, yc] = prof[k + 1];
    b.quad([xs[0], ya, za], [xs[0], yc, zc], [xs[1], yc, zc], [xs[1], ya, za]);
    b.quad([xs[0], ya - 0.02, za], [xs[1], ya - 0.02, za], [xs[1], yc - 0.02, zc], [xs[0], yc - 0.02, zc]);
  }
  b.flags(0);
  // name band along the front edge (its text is a face quad)
  b.mat(COL.stopBlue, 0.5, 0.2);
  b.box(-W / 2, H - 0.22, zf + 0.2, W / 2, H + 0.06, zf + 0.26);
  // back wall: glass panels with a white dot band
  b.mat(COL.glass, 0.08, 0.2).flags(FLAG.GLASS | FLAG.NOSNOW);
  b.box(-W / 2 + 0.05, 0.12, zb - 0.012, W / 2 - 0.05, H - 0.05, zb + 0.012);
  b.flags(0).mat('#D8DCDC', 0.5, 0);
  b.box(-W / 2 + 0.05, 1.4, zb + 0.012, W / 2 - 0.05, 1.46, zb + 0.016);
  b.box(-W / 2 + 0.05, 1.4, zb - 0.016, W / 2 - 0.05, 1.46, zb - 0.012);
  // east end: glass
  b.mat(COL.glass, 0.08, 0.2).flags(FLAG.GLASS | FLAG.NOSNOW);
  b.box(W / 2 - 0.012, 0.12, zb + 0.05, W / 2 + 0.012, H - 0.05, zf - 0.3);
  b.flags(0);
  // west end: the light box (posters are faces on both sides)
  b.mat(COL.graphiteDark, 0.45, 0.6);
  b.box(-W / 2 - 0.09, 0.05, zb + 0.02, -W / 2 + 0.09, 2.2, zf - 0.28);
  // bench inside
  b.mat(COL.graphite, 0.45, 0.6);
  for (const x of [-1.0, 1.0]) b.box(x - 0.03, 0, zb + 0.05, x + 0.03, 0.44, zb + 0.4);
  b.mat('#7B6A55', 0.6, 0.1);
  for (let k = 0; k < 4; k++) b.box(-1.25, 0.44, zb + 0.07 + k * 0.09, 1.25, 0.47, zb + 0.14 + k * 0.09);
  // light under the roof (lit at night)
  b.mat('#F0EEE6', 0.4, 0).part(PART.LIT);
  b.box(-1.6, H - 0.04, -0.1, 1.6, H - 0.01, 0.0);
  b.part(0);
  if (board) {
    b.mat('#0D0D0E', 0.4, 0.4);
    b.box(-0.02, H - 0.25, zf - 0.6, 0.02, H, zf - 0.56);
    b.box(-0.5, H - 0.55, zf - 0.68, 0.5, H - 0.25, zf - 0.56);
    b.mat('#3A2200', 0.3, 0).part(PART.LED);
    b.box(-0.45, H - 0.5, zf - 0.56, 0.45, H - 0.3, zf - 0.555);
    b.part(0);
  }
}

/* ---------------------------------------------------------------------------------------- fountains */

/** One block of a fountain rim: x from 0 to 1 (scaled to the chord), the water inside at z < 0. */
function fountRim(b) {
  b.mat(COL.graniteGrey, 0.6, 0).flags(FLAG.TINT);
  b.box(0, 0, -0.22, 1, 0.38, 0.22);
  b.box(0, 0.38, -0.26, 1, 0.44, 0.26);
  b.quad([0, 0.44, 0.26], [1, 0.44, 0.26], [1, 0.47, 0.2], [0, 0.47, 0.2]);
  b.quad([0, 0.47, -0.2], [1, 0.47, -0.2], [1, 0.44, -0.26], [0, 0.44, -0.26]);
  b.quad([0, 0.47, 0.2], [1, 0.47, 0.2], [1, 0.47, -0.2], [0, 0.47, -0.2]);
  b.flags(0);
}

/** The floor of the basin, a disc of radius 1 (scaled), dark wet stone, a little below the water. */
function fountFloor(b) {
  b.mat('#4E4C47', 0.5, 0);
  b.disc(1, 0.05, 24, 1);
}

/** The centre of a fountain: a pedestal with a round bowl, 1.5 m. */
function fountBowl(b) {
  b.mat(COL.graniteGrey, 0.45, 0).flags(FLAG.TINT);
  b.lathe(
    [
      [0.45, 0],
      [0.42, 0.1],
      [0.25, 0.2],
      [0.18, 0.9],
      [0.25, 1.05],
      [0.7, 1.2],
      [0.85, 1.32],
      [0.82, 1.38],
      [0.7, 1.33],
    ],
    16,
  );
  b.flags(0);
  b.color('#5A5852');
  b.disc(0.7, 1.32, 14, 1);
  b.color(COL.graniteGrey).flags(FLAG.TINT);
  b.lathe(
    [
      [0.1, 1.32],
      [0.08, 1.55],
      [0.12, 1.6],
      [0.0, 1.65],
    ],
    8,
  );
  b.flags(0);
}

/** Water surface of radius 1 (scaled), drawn with the water material. */
function waterDisc(b) {
  b.mat('#5B7A86', 0.05, 0).part(PART.WATER).aux(0, 0, 0);
  b.disc(1, 0, 28, 1);
  b.part(0);
}

/** A jet 1 × 1 × 1 (scaled): a rising column that breaks into a crown; aux.y = height along the jet. */
function waterJet(b) {
  b.mat('#DDE8EC', 0.1, 0).part(PART.WATER);
  const prof = [
    [0.03, 0],
    [0.025, 0.5],
    [0.035, 0.85],
    [0.09, 0.97],
    [0.16, 1.0],
    [0.22, 0.95],
    [0.27, 0.8],
    [0.3, 0.6],
    [0.31, 0.45],
  ];
  // aux.y along the jet: 0 at the nozzle, 1 at the crown, 2 at the end of the fall
  const seg = 8;
  const n = prof.length;
  for (let k = 0; k + 1 < n; k++) {
    for (let s = 0; s < seg; s++) {
      const a0 = (s / seg) * Math.PI * 2;
      const a1 = ((s + 1) / seg) * Math.PI * 2;
      const t0 = k < 4 ? prof[k][1] : 1 + (k - 4) / 4;
      const t1 = k + 1 < 4 ? prof[k + 1][1] : 1 + (k + 1 - 4) / 4;
      const vtx = (r, y, a, t) => {
        b.aux(0, t, a);
        return b.v(r * Math.sin(a), y, r * Math.cos(a), Math.sin(a), 0.3, Math.cos(a));
      };
      const p0 = vtx(prof[k][0], prof[k][1], a0, t0);
      const p1 = vtx(prof[k][0], prof[k][1], a1, t0);
      const p2 = vtx(prof[k + 1][0], prof[k + 1][1], a1, t1);
      const p3 = vtx(prof[k + 1][0], prof[k + 1][1], a0, t1);
      b.I.push(p0, p1, p2, p0, p2, p3);
      // both sides for the crown and the falling veil
      if (k >= 3) b.I.push(p0, p2, p1, p0, p3, p2);
    }
  }
  b.part(0).aux();
}

/* ---------------------------------------------------------------------------- memorials and artworks */

/** Granite pedestal with a step and a cornice; top at 1.55 m. */
function pedestal(b) {
  b.mat(COL.graniteGrey, 0.55, 0).flags(FLAG.TINT);
  b.box(-0.75, 0, -0.75, 0.75, 0.2, 0.75);
  b.box(-0.62, 0.2, -0.62, 0.62, 0.32, 0.62);
  b.box(-0.5, 0.32, -0.5, 0.5, 1.32, 0.5);
  b.box(-0.58, 1.32, -0.58, 0.58, 1.42, 0.58);
  b.box(-0.62, 1.42, -0.62, 0.62, 1.55, 0.62);
  b.flags(0);
}

/** Tall narrow pedestal (herm) for a bust; top at 1.75 m. */
function herm(b) {
  b.mat(COL.graniteGrey, 0.5, 0).flags(FLAG.TINT);
  b.box(-0.4, 0, -0.4, 0.4, 0.18, 0.4);
  b.box(-0.33, 0.18, -0.33, 0.33, 0.3, 0.33);
  b.push().translate(0, 0.3, 0);
  b.lathe(
    [
      [0.33, 0],
      [0.25, 1.3],
    ],
    4,
    { smooth: false, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 },
  );
  b.pop();
  b.box(-0.3, 1.6, -0.3, 0.3, 1.75, 0.3);
  b.flags(0);
}

function bronze(b) {
  b.mat(COL.bronze, 0.45, 0.65);
}

/** Bronze bust on its own base, 0.75 high: shoulders, neck, head. */
function bust(b) {
  bronze(b);
  b.box(-0.17, 0, -0.13, 0.17, 0.08, 0.13);
  b.lathe(
    [
      [0.0, 0.08],
      [0.12, 0.08],
      [0.2, 0.12],
      [0.25, 0.22],
      [0.24, 0.32],
      [0.14, 0.39],
      [0.07, 0.44],
      [0.065, 0.49],
    ],
    12,
  );
  b.lathe(
    [
      [0.065, 0.49],
      [0.09, 0.51],
      [0.115, 0.58],
      [0.12, 0.65],
      [0.105, 0.72],
      [0.06, 0.755],
      [0.0, 0.765],
    ],
    12,
  );
  b.push().translate(0, 0.6, 0.11);
  b.box(-0.015, -0.03, 0, 0.015, 0.02, 0.025);
  b.pop();
}

/** A restrained standing figure in a long coat, 1.95 m (bronze), for the plain monuments. */
function statue(b) {
  bronze(b);
  b.lathe(
    [
      [0.0, 0],
      [0.34, 0],
      [0.32, 0.06],
      [0.3, 0.12],
    ],
    12,
  );
  b.lathe(
    [
      [0.3, 0.12],
      [0.27, 0.45],
      [0.22, 0.95],
      [0.2, 1.22],
      [0.25, 1.4],
      [0.23, 1.52],
      [0.09, 1.6],
      [0.07, 1.66],
    ],
    12,
  );
  b.lathe(
    [
      [0.07, 1.66],
      [0.1, 1.7],
      [0.115, 1.78],
      [0.105, 1.87],
      [0.06, 1.92],
      [0.0, 1.935],
    ],
    10,
  );
  // arms
  bar(b, [0.22, 1.44, 0.02], [0.26, 0.98, 0.06], 0.09);
  bar(b, [-0.22, 1.44, 0.02], [-0.18, 1.08, 0.16], 0.09);
}

/** Granite stele on a base, 2.6 m. */
function stele(b) {
  b.mat(COL.graniteGrey, 0.55, 0).flags(FLAG.TINT);
  b.box(-0.7, 0, -0.35, 0.7, 0.3, 0.35);
  b.box(-0.5, 0.3, -0.14, 0.5, 2.4, 0.14);
  b.quad([-0.5, 2.4, 0.14], [0.5, 2.4, 0.14], [0.5, 2.55, 0.0], [-0.5, 2.55, 0.0]);
  b.quad([0.5, 2.4, -0.14], [-0.5, 2.4, -0.14], [-0.5, 2.55, 0.0], [0.5, 2.55, 0.0]);
  b.tri([-0.5, 2.4, -0.14], [-0.5, 2.4, 0.14], [-0.5, 2.55, 0]);
  b.tri([0.5, 2.4, 0.14], [0.5, 2.4, -0.14], [0.5, 2.55, 0]);
  b.flags(0);
  // a bronze inscription plate
  bronze(b);
  b.box(-0.32, 1.3, 0.14, 0.32, 1.75, 0.155);
}

/** Granite obelisk 4 m. */
function obelisk(b) {
  b.mat(COL.granitePink, 0.5, 0).flags(FLAG.TINT);
  b.box(-0.55, 0, -0.55, 0.55, 0.3, 0.55);
  b.box(-0.42, 0.3, -0.42, 0.42, 0.75, 0.42);
  b.push().translate(0, 0.75, 0);
  b.lathe(
    [
      [0.38, 0],
      [0.22, 3.0],
      [0.0, 3.3],
    ],
    4,
    { smooth: false, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 },
  );
  b.pop();
  b.flags(0);
}

/** A memorial boulder with a bronze plate, about 1.2 × 0.9 × 0.8. */
function boulder(b) {
  b.mat('#8A8780', 0.9, 0).flags(FLAG.TINT);
  const prof = [
    [0.0, 0],
    [0.55, 0],
    [0.6, 0.2],
    [0.55, 0.5],
    [0.4, 0.75],
    [0.15, 0.88],
    [0.0, 0.9],
  ];
  const seg = 7;
  // a lumpy lathe: radius varies around
  for (let k = 0; k + 1 < prof.length; k++) {
    for (let s = 0; s < seg; s++) {
      const f = (a) => 1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.cos(a * 5);
      const p = (r, y, a) => [r * f(a) * Math.sin(a) * 1.2, y, r * f(a) * Math.cos(a) * 0.8];
      const a0 = (s / seg) * Math.PI * 2;
      const a1 = ((s + 1) / seg) * Math.PI * 2;
      const q = [p(prof[k][0], prof[k][1], a0), p(prof[k][0], prof[k][1], a1), p(prof[k + 1][0], prof[k + 1][1], a1), p(prof[k + 1][0], prof[k + 1][1], a0)];
      if (prof[k][0] === 0) b.tri(q[0], q[2], q[3]);
      else if (prof[k + 1][0] === 0) b.tri(q[0], q[1], q[2]);
      else b.quad(q[0], q[1], q[2], q[3]);
    }
  }
  b.flags(0);
  bronze(b);
  b.push().translate(0, 0.45, 0.47).rotateX(-0.25);
  b.box(-0.22, -0.13, 0, 0.22, 0.13, 0.02);
  b.pop();
}

/** Granite cross on a base, 1.9 m. */
function cross(b) {
  b.mat(COL.graniteGrey, 0.6, 0).flags(FLAG.TINT);
  b.box(-0.4, 0, -0.3, 0.4, 0.3, 0.3);
  b.box(-0.09, 0.3, -0.07, 0.09, 1.9, 0.07);
  b.box(-0.42, 1.35, -0.07, 0.42, 1.5, 0.07);
  b.flags(0);
}

/** A garden vase on a low pedestal (artworks of type vase, installation...). */
function vase(b) {
  b.mat(COL.graniteGrey, 0.5, 0).flags(FLAG.TINT);
  b.box(-0.4, 0, -0.4, 0.4, 0.9, 0.4);
  b.box(-0.45, 0.9, -0.45, 0.45, 1.0, 0.45);
  b.push().translate(0, 1.0, 0);
  b.lathe(
    [
      [0.18, 0],
      [0.1, 0.1],
      [0.12, 0.2],
      [0.33, 0.45],
      [0.36, 0.62],
      [0.3, 0.72],
      [0.38, 0.8],
      [0.3, 0.8],
    ],
    14,
  );
  b.pop();
  b.flags(0);
}

/* ---------------------------------------------------------------------------------- the rest */

/** A rack of four inverted-U hoops 0.8 high × 0.7 long at 0.8 centres (street.md 10.12). */
function bikeRack(b) {
  b.mat(COL.galv, 0.45, 0.8);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.8;
    const pts = [];
    pts.push([x, 0, -0.35]);
    for (let s = 0; s <= 6; s++) {
      const a = Math.PI - (s / 6) * Math.PI;
      pts.push([x, 0.62 + Math.sin(a) * 0.18, Math.cos(a) * 0.35 * (1 - 0.0)]);
    }
    pts.push([x, 0, 0.35]);
    b.tube(pts, 0.025, 5);
  }
}

/** Round planter tub 1.1 across × 0.5 with flowers in season (street.md 10.11). */
function planter(b) {
  b.mat('#A49E92', 0.9, 0).flags(FLAG.TINT);
  b.lathe(
    [
      [0.42, 0],
      [0.47, 0.06],
      [0.53, 0.44],
      [0.56, 0.5],
      [0.5, 0.5],
      [0.47, 0.42],
    ],
    14,
  );
  b.flags(0).color(COL.soil).rough(1);
  b.disc(0.48, 0.42, 12, 1);
  // flowers: a lumpy mound of mixed colours
  const cols = ['#B81E7A', '#D8305A', '#F0EAEA', '#C2185B', '#E6553A'];
  b.part(PART.FLOWERS).rough(0.9).flags(FLAG.NOSNOW);
  const rings = 4;
  const seg = 12;
  const pt = (k, s) => {
    const la = (k / rings) * (Math.PI / 2);
    const a = (s / seg) * Math.PI * 2;
    const r = 0.47 * Math.cos(la) * (1 + 0.06 * Math.sin(a * 5 + k));
    const y = 0.42 + 0.26 * Math.sin(la) + 0.03 * Math.cos(a * 4 + k * 2);
    return [r * Math.sin(a), y, r * Math.cos(a)];
  };
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < seg; s++) {
      b.color(cols[(k * 7 + s * 3) % cols.length]);
      b.aux(0, 0.42, 0);
      b.quad(pt(k, s), pt(k, s + 1), pt(k + 1, s + 1), pt(k + 1, s));
    }
  }
  b.part(0).flags(0).aux();
}

/** Concrete foundation block (FBS) 1.2 × 0.6 × 0.6, used to block cars. */
function block(b) {
  b.mat(COL.concrete, 0.95, 0).flags(FLAG.TINT);
  b.box(-0.6, 0, -0.3, 0.6, 0.55, 0.3);
  b.box(-0.56, 0.55, -0.26, 0.56, 0.6, 0.26);
  b.flags(0);
  b.mat('#55524C', 0.7, 0.4);
  b.box(-0.45, 0.6, -0.03, -0.4, 0.66, 0.03);
  b.box(0.4, 0.6, -0.03, 0.45, 0.66, 0.03);
}

/** Lift gate post (boom barrier housing). The boom is `liftArm`. */
function liftPost(b) {
  b.mat('#D9D6CE', 0.55, 0.3);
  b.box(-0.15, 0, -0.15, 0.15, 1.0, 0.15);
  b.mat(COL.red, 0.5, 0.2);
  b.box(-0.155, 0.85, -0.155, 0.155, 1.0, 0.155);
  b.mat(COL.graphiteDark, 0.6, 0.4);
  b.box(-0.18, 0, -0.18, 0.18, 0.05, 0.18);
  b.box(0.15, 0.8, -0.05, 0.25, 0.95, 0.05);
}

/** Boom from x = 0 to 1 (scaled to its length), red and white. */
function liftArm(b) {
  for (let k = 0; k < 8; k++) {
    b.mat(k % 2 ? '#F0F0EA' : COL.red, 0.5, 0.1);
    b.box(k / 8, -0.04, -0.025, (k + 1) / 8, 0.04, 0.025);
  }
}


/**
 * Underpass stairs of a metro entrance (street.md 10.5): a well 4.6 wide in the pavement, granite parapets
 * 1.0 high with a steel handrail on three sides, open at +z, the head of the stair. The stair itself cannot go
 * below the pavement here: its treads are drawn as bands growing darker towards the deep end. The well runs from
 * z = 0.6 (its closed end, just in front of the origin, where the sign pole stands) to z = 11.6.
 */
function subwayStair(b) {
  const W = 2.3;
  const z0 = 0.6;
  const z1 = 11.6;
  const t = 0.35;
  const H = 1.0;
  b.mat(COL.graniteGrey, 0.75, 0).flags(FLAG.TINT);
  // side parapets (their open-end heads step down to 0.5)
  for (const sx of [-1, 1]) {
    const xa = sx < 0 ? -W - t : W;
    const xb = sx < 0 ? -W : W + t;
    b.box(xa, 0, z0 - t, xb, H, z1 - 0.9);
    b.box(xa, 0, z1 - 0.9, xb, 0.5, z1);
    // coping
    b.box(xa - 0.04, H, z0 - t - 0.04, xb + 0.04, H + 0.08, z1 - 0.9);
  }
  // back parapet
  b.box(-W, 0, z0 - t, W, H, z0);
  b.box(-W, H, z0 - t - 0.04, W, H + 0.08, z0 + 0.04);
  b.flags(0);
  // the well: treads as bands from the light top step at the open end to near black at the deep end
  b.flags(FLAG.NOSNOW);
  const n = 14;
  for (let k = 0; k < n; k++) {
    const za = z1 - ((k + 1) * (z1 - z0)) / n;
    const zb = z1 - (k * (z1 - z0)) / n;
    const f = Math.pow(1 - k / n, 2.2);
    const g = Math.round(18 + 120 * f);
    const col = `#${g.toString(16).padStart(2, '0')}${Math.round(g * 0.98).toString(16).padStart(2, '0')}${Math.round(g * 0.95).toString(16).padStart(2, '0')}`;
    b.color(col).rough(0.95).metal(0);
    b.box(-W, 0.005, za, W, 0.02, zb, 1 | 2 | 4 | 16 | 32);
    // the nosing of each tread, a lighter line
    const gl = Math.round(g * 1.25 + 8);
    b.color(`#${gl.toString(16).padStart(2, '0')}${gl.toString(16).padStart(2, '0')}${gl.toString(16).padStart(2, '0')}`);
    b.box(-W, 0.02, zb - 0.06, W, 0.03, zb, 1 | 2 | 4 | 16 | 32);
  }
  // the heated strip down the middle
  b.color('#4A4846').rough(0.6);
  b.box(-0.16, 0.03, z0, 0.16, 0.035, z1 - 0.2, 1 | 2 | 4 | 16 | 32);
  b.flags(0);
  // handrails on top of the parapets
  b.mat('#6E7276', 0.35, 0.8);
  for (const sx of [-1, 1]) {
    const x = sx * (W + t / 2);
    b.tube(
      [
        [x, H + 0.22, z0 - t / 2],
        [x, H + 0.22, z1 - 1.0],
      ],
      0.025,
      6,
    );
    for (let z = z0; z <= z1 - 0.95; z += 2.5) b.box(x - 0.02, H + 0.08, z - 0.02, x + 0.02, H + 0.22, z + 0.02);
  }
  b.tube(
    [
      [-W - t / 2, H + 0.22, z0 - t / 2],
      [W + t / 2, H + 0.22, z0 - t / 2],
    ],
    0.025,
    6,
  );
  // the sign frame over the head of the stair: two posts and a blue fascia
  b.mat(COL.graphiteDark, 0.5, 0.5);
  for (const sx of [-1, 1]) b.box(sx * (W + t / 2) - 0.06, 0.5, z1 - 0.5, sx * (W + t / 2) + 0.06, 2.75, z1 - 0.38);
  b.mat(COL.metroBlue, 0.4, 0.1);
  b.box(-W - t / 2 - 0.06, 2.45, z1 - 0.52, W + t / 2 + 0.06, 2.85, z1 - 0.36);
  // the white letter box in the middle of the fascia, lit at night
  b.mat('#F4F4F0', 0.3, 0).part(PART.LIT).flags(FLAG.NOSNOW);
  b.box(-0.17, 2.5, z1 - 0.358, 0.17, 2.8, z1 - 0.35);
  b.part(0).flags(0);
}

/* ------------------------------------------------------------------------------------- the catalogue */

/**
 * @typedef {Object} ModelDef
 * @property {string} id
 * @property {(b: Builder) => void} build
 * @property {boolean} [shadow] casts shadows when the setting allows it
 * @property {boolean} [farShadow] casts into the wide shadow cascades too (default: by size, castsFarShadow() of
 *   src/render/sky/cascades.js; small things cast into cascade 0 only)
 * @property {number} [reach] share of the furniture draw distance at which the model is still drawn
 * @property {boolean} [water] drawn with the water material
 */

/** @type {ModelDef[]} */
export const MODELS = [
  { id: 'sig_post', build: sigPost, shadow: true, reach: 1.2 },
  { id: 'sig_mast', build: sigMast, shadow: true, reach: 1.4 },
  { id: 'sig_arm', build: sigArm, shadow: true, reach: 1.4 },
  { id: 'sig_head', build: (b) => sigHead(b, false), shadow: true, reach: 1.4 },
  { id: 'sig_head_s', build: (b) => sigHead(b, true), shadow: false, reach: 1.2 },
  { id: 'sig_ped', build: sigPed, shadow: false, reach: 1.0 },
  { id: 'sig_box', build: sigBox, shadow: true, reach: 0.8 },
  { id: 'sign_post', build: signPost, shadow: true, reach: 1.0 },
  { id: 'sign_clamp', build: signClamp, shadow: false, reach: 0.5 },
  { id: 'bench_bn1', build: benchBN1, shadow: true, reach: 0.8 },
  { id: 'bench_bn2', build: benchBN2, shadow: true, reach: 0.8 },
  { id: 'bench_bn3', build: benchBN3, shadow: true, reach: 0.8 },
  { id: 'bench_bn5', build: benchBN5, shadow: true, reach: 0.7 },
  { id: 'bench_bn6', build: treillageSofa, shadow: true, reach: 0.8, until: 30 },
  { id: 'bin_u1', build: (b) => binU1(b, false), shadow: false, reach: 0.6 },
  { id: 'bin_u1h', build: (b) => binU1(b, true), shadow: false, reach: 0.6 },
  { id: 'bin_u2', build: binU2, shadow: false, reach: 0.7 },
  { id: 'bin_u3', build: binU3, shadow: false, reach: 0.6 },
  { id: 'container', build: container, shadow: true, reach: 0.8 },
  { id: 'bollard_k2', build: bollardK2, shadow: false, reach: 0.6 },
  { id: 'bollard_k3', build: bollardK3, shadow: false, reach: 0.6 },
  { id: 'guard_iron', build: guardIron, shadow: false, reach: 0.6 },
  { id: 'guard_granite', build: guardGranite, shadow: false, reach: 0.6 },
  { id: 'chain_post', build: chainPost, shadow: false, reach: 0.6 },
  { id: 'hydrant', build: hydrantCover, shadow: false, reach: 0.35 },
  { id: 'postbox_post', build: postboxPost, shadow: false, reach: 0.7 },
  { id: 'postbox_wall', build: postboxWall, shadow: false, reach: 0.7 },
  { id: 'flagpole', build: flagpole, shadow: true, reach: 1.6 },
  { id: 'flag', build: flag, shadow: false, reach: 1.6 },
  { id: 'clock_post', build: clockPost, shadow: true, reach: 1.2 },
  { id: 'clock_wall', build: clockWall, shadow: false, reach: 1.0 },
  { id: 'adcolumn', build: adcolumn, shadow: true, reach: 1.3 },
  { id: 'billboard', build: billboard, shadow: true, reach: 2.0 },
  { id: 'shelter', build: (b) => shelter(b, false), shadow: true, reach: 1.3 },
  { id: 'shelter_board', build: (b) => shelter(b, true), shadow: true, reach: 1.3 },
  { id: 'fount_rim', build: fountRim, shadow: false, reach: 1.5 },
  { id: 'fount_floor', build: fountFloor, shadow: false, reach: 1.5 },
  { id: 'fount_bowl', build: fountBowl, shadow: true, reach: 1.5 },
  { id: 'water_disc', build: waterDisc, water: true, reach: 1.5 },
  { id: 'water_jet', build: waterJet, water: true, reach: 1.5 },
  { id: 'pedestal', build: pedestal, shadow: true, reach: 1.6 },
  { id: 'herm', build: herm, shadow: true, reach: 1.3 },
  { id: 'bust', build: bust, shadow: true, reach: 1.3 },
  { id: 'statue', build: statue, shadow: true, reach: 1.6 },
  { id: 'stele', build: stele, shadow: true, reach: 1.4 },
  { id: 'obelisk', build: obelisk, shadow: true, reach: 1.6 },
  { id: 'boulder', build: boulder, shadow: true, reach: 1.0 },
  { id: 'cross', build: cross, shadow: true, reach: 1.0 },
  { id: 'vase', build: vase, shadow: true, reach: 1.0 },
  { id: 'bike_rack', build: bikeRack, shadow: false, reach: 0.6 },
  { id: 'planter', build: planter, shadow: false, reach: 0.8 },
  { id: 'block', build: block, shadow: false, reach: 0.7 },
  { id: 'lift_post', build: liftPost, shadow: false, reach: 0.8 },
  { id: 'lift_arm', build: liftArm, shadow: false, reach: 0.8 },
  { id: 'subway_stair', build: subwayStair, shadow: true, reach: 1.3 },
  // far levels: drawn for the instances of the model `of` beyond `near` metres, which itself ends there (`until`)
  { id: 'bench_bn6_far', of: 'bench_bn6', build: treillageSofaFar, shadow: true, reach: 0.8, near: 30 },
];

/** The garden sofa of `treillageSofa` from thirty metres off: the same planks, posts and splats without turning. */
function treillageSofaFar(b) {
  const { L, seat } = SOFA;
  const X = L / 2 - 0.06;
  b.mat('#5B8A6A', 0.6, 0);
  b.box(-L / 2, seat - 0.035, -0.24, L / 2, seat, 0.24);
  b.box(-X, seat - 0.115, 0.165, X, seat - 0.035, 0.195, 1 | 2 | 4 | 8);
  for (const x of [-X, 0, X]) {
    b.box(x - 0.028, 0, 0.152, x + 0.028, seat - 0.035, 0.208, 4 | 8);
    b.box(x - 0.024, 0, -0.215, x + 0.024, seat - 0.035, -0.167, 4 | 8);
  }
  b.push().translate(0, seat, -0.2).rotateX(-0.17);
  b.box(-X - 0.02, 0.02, -0.018, X + 0.02, 0.075, 0.018, 4);
  b.box(-X - 0.02, 0.355, -0.02, X + 0.02, 0.455, 0.02);
  for (const x of [-X, 0, X]) b.box(x - 0.035, 0.075, -0.017, x + 0.035, 0.355, 0.017, 1 | 2 | 4 | 8);
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const x = sd * (0.035 + ((X - 0.07) * (k + 0.5)) / 10);
      b.box(x - 0.025, 0.075, -0.01, x + 0.025, 0.355, 0.01, 1 | 2 | 4 | 8);
    }
  }
  b.pop();
  for (const x of [-X, X]) {
    b.box(x - 0.024, seat, 0.156, x + 0.024, seat + 0.18, 0.204, 4 | 8);
    b.box(x - 0.026, seat + 0.18, -0.22, x + 0.026, seat + 0.215, 0.24);
  }
}

/** Model index by id. */
export const MODEL = Object.freeze(Object.fromEntries(MODELS.map((m, k) => [m.id, k])));

/**
 * Build every model of the catalogue.
 * @returns {import('../geom/meshbuf.js').MeshData[]} in catalogue order
 */
export function buildModels() {
  return MODELS.map((def) => {
    const b = new Builder();
    def.build(b);
    return b.finish();
  });
}
