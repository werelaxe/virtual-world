/**
 * The inside of a vehicle for the passenger who rides it: floor with the yellow door thresholds, the wheel
 * arch podiums of buses, ceiling with cold white light strips (life.md 6) and air ducts, wall panels below and
 * above the windows with advertising cards, window holes framed in black rubber with pillars between them,
 * door leaves, shaped seats (plastic shell, fabric cushion and back, grab handle), round handrail poles with
 * red stop buttons, validators at the doors, straps under the ceiling rails, the route display over the cab
 * partition. Pure (worker task `transit.interior`): returns per section `{ pos, nrm, col, lamp }` typed
 * arrays in section coordinates (centred, -Z forward), non-indexed triangles; `lamp` marks the light strips.
 */
import { MODELS } from './catalog.js';
import { doorTop, sectionGeom } from './build.js';

/** sRGB-ish albedo colours (the material is lit; vertex colours are linear). */
const C = {
  floor: [0.05, 0.05, 0.048],
  aisle: [0.085, 0.08, 0.07],
  wall: [0.32, 0.32, 0.31],
  low: [0.12, 0.12, 0.13],
  ceil: [0.55, 0.55, 0.52],
  lamp: [0.94, 0.97, 1],
  seat: [0.03, 0.045, 0.11],
  shell: [0.16, 0.165, 0.17],
  seatFrame: [0.25, 0.25, 0.26],
  chrome: [0.55, 0.56, 0.58],
  pole: [0.62, 0.42, 0.02],
  pillar: [0.03, 0.03, 0.035],
  rubber: [0.012, 0.012, 0.013],
  door: [0.2, 0.2, 0.21],
  cab: [0.08, 0.08, 0.085],
  yellow: [0.62, 0.45, 0.02],
  stop: [0.5, 0.02, 0.015],
  validator: [0.06, 0.065, 0.07],
  screen: [0.35, 0.8, 0.45],
  amber: [1, 0.45, 0.05],
  duct: [0.4, 0.4, 0.39],
  strap: [0.02, 0.02, 0.022],
  cardFrame: [0.7, 0.7, 0.68],
};

/** Advertising cards above the windows: muted print colours. */
const ADS = [
  [0.5, 0.12, 0.08],
  [0.1, 0.25, 0.45],
  [0.55, 0.45, 0.1],
  [0.12, 0.35, 0.2],
  [0.45, 0.45, 0.45],
  [0.35, 0.1, 0.3],
];

class Tris {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.l = [];
  }

  tri(a, b, c, col, lamp = 0) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c]) {
      this.p.push(p[0], p[1], p[2]);
      this.n.push(nx, ny, nz);
      this.c.push(col[0], col[1], col[2]);
      this.l.push(lamp);
    }
  }

  /** Quad a b c d, wound so that its normal points towards `want`. */
  quad(a, b, c, d, col, want, lamp = 0) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      this.tri(a, c, b, col, lamp);
      this.tri(a, d, c, col, lamp);
    } else {
      this.tri(a, b, c, col, lamp);
      this.tri(a, c, d, col, lamp);
    }
  }

  box(x0, y0, z0, x1, y1, z1, col) {
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col, [1, 0, 0]);
    this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], col, [-1, 0, 0]);
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col, [0, 1, 0]);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, [0, -1, 0]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1]);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, [0, 0, -1]);
  }

  /**
   * A solid of eight corners: `a` is the bottom ring, `b` the top ring, each listed round the same way. Faces
   * are wound outwards (by the centroid).
   */
  prism(a, b, col) {
    const c = [0, 0, 0];
    for (const p of [...a, ...b]) for (let i = 0; i < 3; i++) c[i] += p[i] / 8;
    const face = (p, q, r, t) => {
      const m = [(p[0] + q[0] + r[0] + t[0]) / 4 - c[0], (p[1] + q[1] + r[1] + t[1]) / 4 - c[1], (p[2] + q[2] + r[2] + t[2]) / 4 - c[2]];
      this.quad(p, q, r, t, col, m);
    };
    face(a[0], a[1], a[2], a[3]);
    face(b[0], b[1], b[2], b[3]);
    for (let k = 0; k < 4; k++) face(a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]);
  }

  /** A vertical round bar (six sides) from y0 to y1. */
  bar(x, z, y0, y1, r, col) {
    for (let k = 0; k < 6; k++) {
      const t0 = (k / 6) * Math.PI * 2;
      const t1 = ((k + 1) / 6) * Math.PI * 2;
      const a = [x + r * Math.cos(t0), y0, z + r * Math.sin(t0)];
      const b = [x + r * Math.cos(t1), y0, z + r * Math.sin(t1)];
      const tm = (t0 + t1) / 2;
      this.quad(a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], col, [Math.cos(tm), 0, Math.sin(tm)]);
    }
  }

  done() {
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), col: new Float32Array(this.c), lamp: new Float32Array(this.l) };
  }
}

/**
 * The interior of section `si` of model `mi`.
 * @returns {{body: {pos: Float32Array, nrm: Float32Array, col: Float32Array, lamp: Float32Array}, leaves: Object}}
 */
export function buildInterior(mi, si) {
  const m = MODELS[mi];
  const s = m.sections[si];
  const g = sectionGeom(m, si);
  const T = new Tris();
  const L = s.L;
  const cab = s.front === 'cab';
  const z0 = -L / 2 + (cab ? 0.3 : 0.02);
  const z1 = L / 2 - (s.rear === 'rear' ? 0.25 : 0.02);
  const xi = m.hw - 0.07;
  const fl = m.floor;
  // (a tram with a high floor has a thin roof: one stands upright in it)
  const ceil = Math.max(m.H - 0.3, Math.min(m.H - 0.05, fl + 2.04));
  const wb = m.winB;
  const wt = m.winT;
  const doors = g.doors;
  const dt = doorTop(m);
  const inDoor = (z, pad = 0.05) => doors.some(([a, b]) => z > a - pad && z < b + pad);
  const zc = cab ? -L / 2 + Math.max(1.3, (m.nose ? m.nose.r : 0.5) + 0.9) : z0;
  // wheel arch podiums of buses and trolleybuses (the low floor rises over the wheels)
  const arches = m.mode === 'tram' ? [] : g.axles.map((a) => [a - 0.62, a + 0.62]);
  const onArch = (z) => arches.some(([a, b]) => z > a - 0.1 && z < b + 0.1);

  // floor with a lighter aisle and yellow thresholds at the doors
  T.quad([-xi, fl, z0], [xi, fl, z0], [xi, fl, z1], [-xi, fl, z1], C.floor, [0, 1, 0]);
  T.quad([-0.45, fl + 0.003, z0], [0.45, fl + 0.003, z0], [0.45, fl + 0.003, z1], [-0.45, fl + 0.003, z1], C.aisle, [0, 1, 0]);
  for (const [a, b] of doors) {
    const y = fl + 0.005;
    T.quad([xi - 0.07, y, a], [xi + 0.06, y, a], [xi + 0.06, y, b], [xi - 0.07, y, b], C.yellow, [0, 1, 0]);
    T.quad([xi - 0.75, y, a - 0.05], [xi - 0.07, y, a - 0.05], [xi - 0.07, y, a], [xi - 0.75, y, a], C.yellow, [0, 1, 0]);
    T.quad([xi - 0.75, y, b], [xi - 0.07, y, b], [xi - 0.07, y, b + 0.05], [xi - 0.75, y, b + 0.05], C.yellow, [0, 1, 0]);
  }
  for (const sx of [-1, 1]) {
    for (const [a, b] of arches) {
      if (sx > 0 && (inDoor(a, 0) || inDoor(b, 0))) continue;
      const xo = sx * xi;
      const xn = sx * (xi - 0.62);
      T.box(Math.min(xo, xn), fl, a, Math.max(xo, xn), fl + 0.42, b, C.low);
    }
  }

  // ceiling, two light strips, air ducts along the walls, a roof hatch
  T.quad([-xi, ceil, z0], [xi, ceil, z0], [xi, ceil, z1], [-xi, ceil, z1], C.ceil, [0, -1, 0]);
  for (const sx of [-1, 1]) {
    const x = sx * 0.55;
    T.quad([x - 0.07, ceil - 0.005, z0 + 0.3], [x + 0.07, ceil - 0.005, z0 + 0.3], [x + 0.07, ceil - 0.005, z1 - 0.3], [x - 0.07, ceil - 0.005, z1 - 0.3], C.lamp, [0, -1, 0], 1);
    const xa = sx * xi;
    const xb = sx * (xi - 0.26);
    T.prism(
      [[xa, ceil - 0.2, z0], [xb, ceil - 0.02, z0], [xb, ceil - 0.02, z1], [xa, ceil - 0.2, z1]],
      [[xa, ceil, z0], [xb, ceil, z0], [xb, ceil, z1], [xa, ceil, z1]],
      C.duct,
    );
  }
  const hz = (z0 + z1) / 2;
  T.quad([-0.35, ceil - 0.004, hz - 0.4], [0.35, ceil - 0.004, hz - 0.4], [0.35, ceil - 0.004, hz + 0.4], [-0.35, ceil - 0.004, hz + 0.4], C.duct, [0, -1, 0]);

  // side walls: panels below and above the window band, rubber round the window holes, pillars between them;
  // door leaves on the right
  const pillar = m.pillar;
  const top = Math.min(ceil - 0.2, wt + 0.34);
  for (const sx of [-1, 1]) {
    const x = sx * xi;
    const want = [-sx, 0, 0];
    const cuts = [z0, z1];
    if (sx > 0) for (const [a, b] of doors) cuts.push(a, b);
    cuts.sort((a, b) => a - b);
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = cuts[k];
      const b = cuts[k + 1];
      if (b - a < 0.02) continue;
      if (sx > 0 && inDoor((a + b) / 2)) continue;
      T.quad([x, fl, a], [x, fl, b], [x, wb, b], [x, wb, a], C.low, want);
      T.quad([x, wt, a], [x, wt, b], [x, ceil, b], [x, ceil, a], C.wall, want);
      // the sill, and the rubber at the bottom and the top of the window band
      T.quad([x, wb, a], [x, wb, b], [x - sx * 0.06, wb, b], [x - sx * 0.06, wb, a], C.wall, [0, 1, 0]);
      const xr = x - sx * 0.012;
      T.quad([xr, wb, a], [xr, wb, b], [xr, wb + 0.035, b], [xr, wb + 0.035, a], C.rubber, want);
      T.quad([xr, wt - 0.035, a], [xr, wt - 0.035, b], [xr, wt, b], [xr, wt, a], C.rubber, want);
    }
    let card = 0;
    const zs = -L / 2 + (cab ? 1.0 : 0.45);
    for (let z = zs; z < z1 - 0.1; z += pillar) {
      if (z < z0 + 0.05 || (sx > 0 && inDoor(z))) continue;
      T.box(x - sx * 0.03 - 0.035, wb, z - 0.055, x - sx * 0.03 + 0.035, wt, z + 0.055, C.pillar);
      // an advertising card above every other window: in the wall panel where there is room (trams), else in
      // a frame on the sloping face of the air duct, tilted down to the passengers (buses, trolleybuses)
      const zn = z + pillar;
      if (zn < z1 - 0.1 && !(sx > 0 && (inDoor(zn) || inDoor(z + pillar / 2))) && (card++ + mi + si) % 2 === 0) {
        const k = Math.floor(z * 7 + 100) + mi * 3 + (sx > 0 ? 1 : 0);
        if (top - wt > 0.18) {
          const xc = x - sx * 0.004;
          adCard(T, [xc, wt + 0.05, z + 0.12], [0, 0, zn - z - 0.24], [0, top - wt - 0.07, 0], want, k);
        } else {
          // the duct runs from (xi, ceil - 0.2) up and in to (xi - 0.26, ceil - 0.02); lift the card off it
          const nx = -sx * 0.18 / 0.316;
          const ny = -0.26 / 0.316;
          const o = [x - sx * 0.26 * 0.1 + nx * 0.006, ceil - 0.2 + 0.18 * 0.1 + ny * 0.006, z + 0.12];
          adCard(T, o, [0, 0, zn - z - 0.24], [-sx * 0.26 * 0.8, 0.18 * 0.8, 0], [nx, ny, 0], k);
        }
      }
    }
    // seats along the side, facing forward, away from the doors and the cab
    for (let z = z0 + (cab ? 1.2 : 0.3); z + 0.5 < z1; z += 0.78) {
      if ((sx > 0 && (inDoor(z) || inDoor(z + 0.5))) || (sx < 0 && cab && z < z0 + 1.5)) continue;
      seat(T, sx, xi, fl + (onArch(z + 0.2) ? 0.42 : 0), z, onArch(z + 0.2));
    }
  }

  // the door leaves on the right side (the service hides them while open), handrails and validators
  const leaves = new Tris();
  for (const [a, b] of doors) {
    const x = xi + 0.02;
    leaves.quad([x, fl, a], [x, fl, b], [x, fl + 0.85, b], [x, fl + 0.85, a], C.door, [-1, 0, 0]);
    leaves.quad([x, dt - 0.12, a], [x, dt - 0.12, b], [x, dt, b], [x, dt, a], C.door, [-1, 0, 0]);
    for (const z of [a, (a + b) / 2, b]) leaves.box(x - 0.04, fl + 0.85, z - 0.03, x, dt - 0.12, z + 0.03, C.rubber);
    for (const z of [a - 0.1, b + 0.1]) {
      T.bar(xi - 0.23, z, fl, ceil, 0.018, C.pole);
      T.box(xi - 0.255, fl + 1.38, z - 0.025, xi - 0.205, fl + 1.44, z + 0.025, C.stop);
    }
    // a validator on the pole ahead of the door: a dark box with a lit screen facing the aisle
    const zv = a - 0.1;
    T.box(xi - 0.31, fl + 1.05, zv - 0.06, xi - 0.25, fl + 1.3, zv + 0.06, C.validator);
    T.quad([xi - 0.312, fl + 1.17, zv - 0.045], [xi - 0.312, fl + 1.17, zv + 0.045], [xi - 0.312, fl + 1.27, zv + 0.045], [xi - 0.312, fl + 1.27, zv - 0.045], C.screen, [-1, 0, 0], 1);
  }
  // poles in the aisle with stop buttons, and rails under the ceiling with straps
  for (let z = z0 + 1.3; z < z1 - 0.5; z += 2 * pillar) {
    for (const x of [-0.5, 0.5]) {
      T.bar(x, z, fl, ceil, 0.018, C.pole);
      T.box(x - 0.025, fl + 1.38, z - 0.025, x + 0.025, fl + 1.44, z + 0.025, C.stop);
    }
  }
  for (const x of [-0.5, 0.5]) {
    T.box(x - 0.015, ceil - 0.24, z0 + 0.3, x + 0.015, ceil - 0.21, z1 - 0.3, C.chrome);
    for (let z = z0 + 0.7; z < z1 - 0.5; z += 0.9) {
      if (Math.abs(((z - z0 - 1.3) / (2 * pillar)) % 1) < 0.08) continue;
      T.box(x - 0.012, ceil - 0.5, z - 0.004, x + 0.012, ceil - 0.21, z + 0.004, C.strap);
      T.box(x - 0.05, ceil - 0.53, z - 0.012, x + 0.05, ceil - 0.5, z + 0.012, C.shell);
    }
  }
  // ends: the cab partition with the route display over it, the rear wall below and above the rear window
  if (cab) {
    T.quad([-xi, fl, zc], [0.1, fl, zc], [0.1, ceil, zc], [-xi, ceil, zc], C.cab, [0, 0, 1]);
    T.quad([-xi, fl, z0], [xi, fl, z0], [xi, wb, z0], [-xi, wb, z0], C.cab, [0, 0, 1]);
    const yd = ceil - 0.08;
    T.box(-0.45, yd - 0.17, zc, 0.45, yd, zc + 0.06, C.cab);
    // two lines of amber dots: the route number at the left, the next stop
    T.quad([-0.42, yd - 0.15, zc + 0.062], [-0.3, yd - 0.15, zc + 0.062], [-0.3, yd - 0.02, zc + 0.062], [-0.42, yd - 0.02, zc + 0.062], C.amber, [0, 0, 1], 1);
    T.quad([-0.26, yd - 0.08, zc + 0.062], [0.4, yd - 0.08, zc + 0.062], [0.4, yd - 0.04, zc + 0.062], [-0.26, yd - 0.04, zc + 0.062], C.amber, [0, 0, 1], 1);
    T.quad([-0.26, yd - 0.14, zc + 0.062], [0.22, yd - 0.14, zc + 0.062], [0.22, yd - 0.1, zc + 0.062], [-0.26, yd - 0.1, zc + 0.062], C.amber, [0, 0, 1], 1);
  }
  if (s.rear === 'rear') {
    T.quad([-xi, fl, z1], [xi, fl, z1], [xi, wb + 0.1, z1], [-xi, wb + 0.1, z1], C.low, [0, 0, -1]);
    T.quad([-xi, wt, z1], [xi, wt, z1], [xi, ceil, z1], [-xi, ceil, z1], C.wall, [0, 0, -1]);
  }
  return { body: T.done(), leaves: leaves.done() };
}

/**
 * The places to sit in a section, as `buildInterior` puts its seats: `{ x, y, z }`, y the floor under the seat (the podium
 * over a wheel), z the middle of the cushion.
 */
export function seatsOf(mi, si) {
  const m = MODELS[mi];
  const s = m.sections[si];
  const g = sectionGeom(m, si);
  const cab = s.front === 'cab';
  const z0 = -s.L / 2 + (cab ? 0.3 : 0.02);
  const z1 = s.L / 2 - (s.rear === 'rear' ? 0.25 : 0.02);
  const xi = m.hw - 0.07;
  const inDoor = (z) => g.doors.some(([a, b]) => z > a - 0.05 && z < b + 0.05);
  const onArch = (z) => m.mode !== 'tram' && g.axles.some((a) => z > a - 0.72 && z < a + 0.72);
  const out = [];
  for (const sx of [-1, 1]) {
    for (let z = z0 + (cab ? 1.2 : 0.3); z + 0.5 < z1; z += 0.78) {
      if ((sx > 0 && (inDoor(z) || inDoor(z + 0.5))) || (sx < 0 && cab && z < z0 + 1.5)) continue;
      const y = m.floor + (onArch(z + 0.2) ? 0.42 : 0);
      for (const e of [0.27, 0.69]) out.push({ x: sx * (xi - e), y, z: z + 0.25 });
    }
  }
  return out;
}

/**
 * A double seat facing forward (-z) with its front edge at `z`: two moulded plastic shells side by side, each
 * with a fabric cushion and a fabric insert in its back; the back is concave across, bulges at the small of
 * the back, leans back and has rounded shoulders. A chrome grab handle on the aisle corner, a pedestal (none on
 * an arch podium).
 */
function seat(T, sx, xi, y, z, podium) {
  const xa = sx > 0 ? xi - 0.9 : -xi + 0.05;
  const xb = sx > 0 ? xi - 0.05 : -xi + 0.9;
  const h = 0.42;
  const xm = (xa + xb) / 2;
  const pan = (x0, x1, y0, y1f, y1b, za, zb) => [
    [[x0, y0, za], [x1, y0, za], [x1, y0, zb], [x0, y0, zb]],
    [[x0, y1f, za], [x1, y1f, za], [x1, y1b, zb], [x0, y1b, zb]],
  ];
  for (const [x0, x1] of [[xa, xm - 0.012], [xm + 0.012, xb]]) {
    // the pan of the shell, a crowned cushion on it, the back
    const [pa, pb] = pan(x0, x1, y + h - 0.04, y + h, y + h - 0.02, z + 0.02, z + 0.44);
    T.prism(pa, pb, C.shell);
    const [ca, cb] = pan(x0 + 0.035, x1 - 0.035, y + h, y + h + 0.06, y + h + 0.035, z + 0.035, z + 0.4);
    T.prism(ca, cb, C.seat);
    seatBack(T, x0, x1, y + h - 0.02, z + 0.4);
  }
  // the grab handle on the aisle corner of the back: a bar standing on the shell's shoulder
  const xg = sx > 0 ? xa + 0.05 : xb - 0.17;
  T.box(xg, y + h + 0.555, z + 0.5, xg + 0.12, y + h + 0.585, z + 0.54, C.chrome);
  T.box(xg, y + h + 0.5, z + 0.505, xg + 0.02, y + h + 0.56, z + 0.535, C.chrome);
  T.box(xg + 0.1, y + h + 0.5, z + 0.505, xg + 0.12, y + h + 0.56, z + 0.535, C.chrome);
  if (!podium) T.box(xm - 0.05, y, z + 0.18, xm + 0.05, y + h - 0.04, z + 0.3, C.seatFrame);
}

/** Heights, lean (+z: back) and shoulder inset of the rows of a seat back, from the pan up. */
const BACK = [
  [0, 0, 0],
  [0.1, -0.012, 0],
  [0.24, 0.012, 0],
  [0.38, 0.05, 0.008],
  [0.5, 0.085, 0.03],
  [0.58, 0.11, 0.075],
];

/** One seat back from x0 to x1, its foot at height y and depth z: shell behind, fabric insert in front. */
function seatBack(T, x0, x1, y, z) {
  const NU = 6;
  const NV = BACK.length;
  const front = [];
  const rear = [];
  for (let v = 0; v < NV; v++) {
    const [hv, dz, inset] = BACK[v];
    const fr = [];
    const rr = [];
    for (let u = 0; u < NU; u++) {
      const t = u / (NU - 1);
      const c = 2 * t - 1;
      const x = x0 + inset + (x1 - x0 - 2 * inset) * t;
      // rounded top corners; concave across (the middle sits further back than the side bolsters)
      const yy = y + hv - (v === NV - 1 ? 0.03 * c * c : 0);
      const zz = z + dz + 0.03 * (1 - c * c);
      fr.push([x, yy, zz]);
      rr.push([x, yy, zz + 0.035 + 0.01 * (1 - c * c)]);
    }
    front.push(fr);
    rear.push(rr);
  }
  for (let v = 0; v < NV - 1; v++) {
    for (let u = 0; u < NU - 1; u++) {
      const insert = u > 0 && u < NU - 2 && v > 0 && v < NV - 2;
      T.quad(front[v][u], front[v][u + 1], front[v + 1][u + 1], front[v + 1][u], insert ? C.seat : C.shell, [0, 0.2, -1]);
      T.quad(rear[v][u], rear[v][u + 1], rear[v + 1][u + 1], rear[v + 1][u], C.shell, [0, 0, 1]);
    }
    T.quad(front[v][0], front[v + 1][0], rear[v + 1][0], rear[v][0], C.shell, [-1, 0, 0]);
    T.quad(front[v][NU - 1], front[v + 1][NU - 1], rear[v + 1][NU - 1], rear[v][NU - 1], C.shell, [1, 0, 0]);
  }
  for (let u = 0; u < NU - 1; u++) T.quad(front[NV - 1][u], front[NV - 1][u + 1], rear[NV - 1][u + 1], rear[NV - 1][u], C.shell, [0, 1, 0]);
}

/**
 * An advertising card: a white frame, a coloured picture with a lighter block, three lines of print. `o` is a
 * corner, `u` and `v` the edges (along and up the card), `want` the side it faces.
 */
function adCard(T, o, u, v, want, k) {
  const at = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
  const lift = (p, d) => [p[0] + want[0] * d, p[1] + want[1] * d, p[2] + want[2] * d];
  const rect = (a0, b0, a1, b1, col, d) => T.quad(lift(at(a0, b0), d), lift(at(a1, b0), d), lift(at(a1, b1), d), lift(at(a0, b1), d), col, want);
  const col = ADS[k % ADS.length];
  const light = [Math.min(1, col[0] * 1.6 + 0.12), Math.min(1, col[1] * 1.6 + 0.12), Math.min(1, col[2] * 1.6 + 0.12)];
  rect(0, 0, 1, 1, C.cardFrame, 0);
  rect(0.03, 0.07, 0.97, 0.93, col, 0.002);
  // a picture block at one end, print at the other
  const left = k % 3 !== 0;
  rect(left ? 0.06 : 0.6, 0.14, left ? 0.4 : 0.94, 0.86, light, 0.004);
  const a0 = left ? 0.46 : 0.07;
  const a1 = left ? 0.93 : 0.54;
  rect(a0, 0.62, a1, 0.78, C.cardFrame, 0.004);
  rect(a0, 0.4, a0 + (a1 - a0) * 0.8, 0.5, C.cardFrame, 0.004);
  rect(a0, 0.22, a0 + (a1 - a0) * 0.55, 0.3, C.cardFrame, 0.004);
}

/** Every section of a model. */
export function buildInteriors(mi) {
  return MODELS[mi].sections.map((_, si) => buildInterior(mi, si));
}
