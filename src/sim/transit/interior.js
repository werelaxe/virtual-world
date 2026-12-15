/**
 * The inside of a vehicle for the passenger who rides it: floor, ceiling with light strips, wall panels below
 * and above the windows with pillars between open window holes, door leaves, seats, handrail poles, the cab
 * partition. Pure (worker task `transit.interior`): returns per section `{ pos, nrm, col, lamp }` typed
 * arrays in section coordinates (centred, -Z forward), non-indexed triangles; `lamp` marks the light strips.
 */
import { MODELS } from './catalog.js';
import { doorTop } from './build.js';

/** sRGB-ish albedo colours (the material is lit; vertex colours are linear). */
const C = {
  floor: [0.05, 0.05, 0.048],
  aisle: [0.085, 0.08, 0.07],
  wall: [0.32, 0.32, 0.31],
  low: [0.12, 0.12, 0.13],
  ceil: [0.55, 0.55, 0.52],
  lamp: [1, 0.97, 0.9],
  seat: [0.03, 0.045, 0.11],
  seatFrame: [0.25, 0.25, 0.26],
  pole: [0.62, 0.42, 0.02],
  pillar: [0.03, 0.03, 0.035],
  door: [0.2, 0.2, 0.21],
  cab: [0.08, 0.08, 0.085],
};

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

  done() {
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), col: new Float32Array(this.c), lamp: new Float32Array(this.l) };
  }
}

/**
 * The interior of section `si` of model `mi`.
 * @returns {{pos: Float32Array, nrm: Float32Array, col: Float32Array, lamp: Float32Array}}
 */
export function buildInterior(mi, si) {
  const m = MODELS[mi];
  const s = m.sections[si];
  const T = new Tris();
  const L = s.L;
  const z0 = -L / 2 + (s.front === 'cab' ? 0.3 : 0.02);
  const z1 = L / 2 - (s.rear === 'rear' ? 0.25 : 0.02);
  const xi = m.hw - 0.07;
  const fl = m.floor;
  const ceil = m.H - 0.3;
  const wb = m.winB;
  const wt = m.winT;
  const doors = (s.doors || []).map(([a, b]) => [a - L / 2, b - L / 2]);
  const dt = doorTop(m);
  const inDoor = (z) => doors.some(([a, b]) => z > a - 0.05 && z < b + 0.05);
  // floor with a lighter aisle
  T.quad([-xi, fl, z0], [xi, fl, z0], [xi, fl, z1], [-xi, fl, z1], C.floor, [0, 1, 0]);
  T.quad([-0.45, fl + 0.003, z0], [0.45, fl + 0.003, z0], [0.45, fl + 0.003, z1], [-0.45, fl + 0.003, z1], C.aisle, [0, 1, 0]);
  // ceiling and two light strips
  T.quad([-xi, ceil, z0], [xi, ceil, z0], [xi, ceil, z1], [-xi, ceil, z1], C.ceil, [0, -1, 0]);
  for (const sx of [-1, 1]) {
    const x = sx * 0.55;
    T.quad([x - 0.07, ceil - 0.005, z0 + 0.3], [x + 0.07, ceil - 0.005, z0 + 0.3], [x + 0.07, ceil - 0.005, z1 - 0.3], [x - 0.07, ceil - 0.005, z1 - 0.3], C.lamp, [0, -1, 0], 1);
  }
  // side walls: panels below and above the window band, pillars between the windows; door leaves on the right
  const pillar = m.pillar;
  for (const sx of [-1, 1]) {
    const x = sx * xi;
    const want = [-sx, 0, 0];
    // break the wall at the door edges
    const cuts = [z0, z1];
    if (sx > 0) for (const [a, b] of doors) cuts.push(a, b);
    cuts.sort((a, b) => a - b);
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = cuts[k];
      const b = cuts[k + 1];
      if (b - a < 0.02) continue;
      const door = sx > 0 && inDoor((a + b) / 2);
      if (door) {
        // the leaves (from inside): grey with a window, hidden by the service while the doors are open
        continue;
      }
      T.quad([x, fl, a], [x, fl, b], [x, wb, b], [x, wb, a], C.low, want);
      T.quad([x, wt, a], [x, wt, b], [x, ceil, b], [x, ceil, a], C.wall, want);
      // a window sill
      T.quad([x, wb, a], [x, wb, b], [x - sx * 0.06, wb, b], [x - sx * 0.06, wb, a], C.wall, [0, 1, 0]);
    }
    for (let z = -L / 2 + (s.front === 'cab' ? 1.0 : 0.45); z < z1 - 0.1; z += pillar) {
      if (z < z0 + 0.05 || (sx > 0 && inDoor(z))) continue;
      T.box(x - sx * 0.03 - 0.03, wb, z - 0.05, x - sx * 0.03 + 0.03, wt, z + 0.05, C.pillar);
    }
    // seats along the side, facing forward, away from the doors and the cab
    for (let z = z0 + (s.front === 'cab' ? 1.2 : 0.3); z + 0.5 < z1; z += 0.78) {
      if ((sx > 0 && (inDoor(z) || inDoor(z + 0.5))) || (sx < 0 && s.front === 'cab' && z < z0 + 1.5)) continue;
      const xa = sx > 0 ? xi - 0.9 : -xi + 0.05;
      const xb = sx > 0 ? xi - 0.05 : -xi + 0.9;
      T.box(xa, fl + 0.4, z, xb, fl + 0.48, z + 0.45, C.seat);
      T.box(xa, fl + 0.48, z + 0.38, xb, fl + 1.05, z + 0.46, C.seat);
      T.box(xa + 0.3, fl, z + 0.15, xb - 0.3, fl + 0.4, z + 0.3, C.seatFrame);
    }
  }
  // the door leaves on the right side (the service hides them while open)
  const leaves = new Tris();
  for (const [a, b] of doors) {
    const x = xi + 0.02;
    leaves.quad([x, fl, a], [x, fl, b], [x, fl + 0.85, b], [x, fl + 0.85, a], C.door, [-1, 0, 0]);
    leaves.quad([x, dt - 0.12, a], [x, dt - 0.12, b], [x, dt, b], [x, dt, a], C.door, [-1, 0, 0]);
    for (const z of [a, (a + b) / 2, b]) leaves.box(x - 0.04, fl + 0.85, z - 0.03, x, dt - 0.12, z + 0.03, C.pillar);
    // handrail poles at the door
    for (const z of [a - 0.1, b + 0.1]) T.box(xi - 0.25, fl, z - 0.018, xi - 0.215, ceil, z + 0.018, C.pole);
  }
  // poles in the aisle and a rail under the ceiling
  for (let z = z0 + 1.3; z < z1 - 0.5; z += 2 * pillar) {
    for (const x of [-0.5, 0.5]) T.box(x - 0.018, fl, z - 0.018, x + 0.018, ceil, z + 0.018, C.pole);
  }
  for (const x of [-0.5, 0.5]) T.box(x - 0.015, ceil - 0.24, z0 + 0.3, x + 0.015, ceil - 0.21, z1 - 0.3, C.seatFrame);
  // ends: the cab partition with a window, the rear wall below and above the rear window
  if (s.front === 'cab') {
    const zc = -L / 2 + Math.max(1.3, (m.nose ? m.nose.r : 0.5) + 0.9);
    T.quad([-xi, fl, zc], [0.1, fl, zc], [0.1, ceil, zc], [-xi, ceil, zc], C.cab, [0, 0, 1]);
    T.quad([-xi, fl, z0], [xi, fl, z0], [xi, wb, z0], [-xi, wb, z0], C.cab, [0, 0, 1]);
  }
  if (s.rear === 'rear') {
    T.quad([-xi, fl, z1], [xi, fl, z1], [xi, wb + 0.1, z1], [-xi, wb + 0.1, z1], C.low, [0, 0, -1]);
    T.quad([-xi, wt, z1], [xi, wt, z1], [xi, ceil, z1], [-xi, ceil, z1], C.wall, [0, 0, -1]);
  }
  return { body: T.done(), leaves: leaves.done() };
}

/** Every section of a model. */
export function buildInteriors(mi) {
  return MODELS[mi].sections.map((_, si) => buildInterior(mi, si));
}
