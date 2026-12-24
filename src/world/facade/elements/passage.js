/**
 * What hangs on the walls of a carriage passage (relief level only): the gas pipe in its yellow paint, a run of old
 * cables on clips, a meter cabinet, a board with house notices, a caged lamp. Seeded per wall, so the two sides of a
 * passage and two neighbouring passages differ. Colours follow the light of the tunnel (`shade`, emit.js
 * `passageFace`).
 */
import { hashFloat } from '../../../core/rng.js';
import { SURF_METAL, SURF_PLAIN } from '../writer.js';
import { MAT_PLASTER } from '../styles.js';
import { lin } from '../modern/util.js';

const GAS = lin('#b08a2c');
const PIPE = lin('#6d6a62');
const CABLE = lin('#1d1c1b');
const CABINET = lin('#8b8f8c');
const BOARD = lin('#4a3524');
const PAPERS = [lin('#d8d5cb'), lin('#d9cf9f'), lin('#c9d3d6'), lin('#dcdad4'), lin('#cfae9e')];
const LAMP = lin('#d9d2bd');
const CAGE = lin('#2b2b2a');

/**
 * @param {Object} E emit context
 * @param {Object} seg a wall of a passage volume
 * @param {{x0: number, x1: number, y1: number}|null} door a door in this wall
 * @param {(x: number) => number} shade light of the tunnel at `x`, a factor on colours
 */
export function passageFittings(E, seg, door, shade) {
  const { W, vp } = E;
  const L = seg.L;
  const H = vp.H;
  if (L < 3 || H < 2.6) return;
  const r = (n) => hashFloat('passage-fit', vp.bid, seg.key, n);
  const free = (a, b, y0) => a > 0.3 && b < L - 0.3 && (!door || b < door.x0 - 0.15 || a > door.x1 + 0.15 || y0 > door.y1 + 0.1);
  W.target(E.detail);
  W.win();
  // pipes along the wall, over the head of the door, in pieces that take the light of their place
  const n = Math.max(2, Math.ceil(L / 2));
  const along = (y, rad, col, w, surf) => {
    W.surf(surf, surf === SURF_PLAIN ? MAT_PLASTER : 0).cell();
    for (let i = 0; i < n; i++) {
      const a = (L * i) / n;
      const b = (L * (i + 1)) / n;
      W.col(col, shade((a + b) / 2) * 1.15);
      W.box(a, b, y - rad, y + rad, w, w + 2 * rad, 1 | 8 | 16);
    }
  };
  const top = Math.min(H - 0.35, 3.3);
  if (top > 2.35) {
    const gas = r(1) < 0.55;
    along(top, 0.028, gas ? GAS : PIPE, 0.05, SURF_METAL);
    W.col(CAGE);
    for (let x = 0.6; x < L; x += 1.8) W.box(x, x + 0.03, top - 0.05, top + 0.05, 0, 0.11, 1 | 2 | 4 | 8);
    if (r(2) < 0.7) {
      along(top - 0.16, 0.012, CABLE, 0.02, SURF_PLAIN);
      along(top - 0.2, 0.009, CABLE, 0.02, SURF_PLAIN);
      if (r(3) < 0.5) along(top - 0.235, 0.012, CABLE, 0.02, SURF_PLAIN);
    }
    if (gas) {
      // a riser with its valve
      const x = L * (r(4) < 0.5 ? 0.18 : 0.8);
      if (free(x - 0.1, x + 0.1, 0)) {
        W.surf(SURF_METAL).cell().col(GAS, shade(x));
        W.box(x - 0.026, x + 0.026, 0.02, top, 0.05, 0.1, 1 | 2 | 4);
        W.col(lin('#7c1d16'), shade(x));
        W.box(x - 0.07, x + 0.07, 1.28, 1.31, 0.1, 0.15, 1 | 2 | 4 | 8 | 16);
      }
    }
  }
  // a cabinet for the meters, a thinner one beside it
  if (r(5) < 0.65) {
    const x = L * (0.3 + 0.35 * r(6));
    const w = 0.5 + 0.35 * r(7);
    if (free(x, x + w + 0.45, 1.0)) {
      W.surf(SURF_METAL).cell().col(CABINET, shade(x));
      W.box(x, x + w, 0.95, 0.95 + 0.75 + 0.3 * r(8), 0, 0.2, 1 | 2 | 4 | 8 | 16);
      W.col(CABINET, shade(x) * 0.7);
      W.box(x + 0.03, x + w - 0.03, 0.99, 1.0, 0.2, 0.204, 1 | 8);
      W.box(x + w - 0.07, x + w - 0.045, 1.25, 1.36, 0.2, 0.225, 1 | 2 | 4 | 8);
      if (r(9) < 0.5) {
        W.col(lin('#77807a'), shade(x));
        W.box(x + w + 0.08, x + w + 0.38, 1.25, 1.7, 0, 0.13, 1 | 2 | 4 | 8 | 16);
      }
      W.surf(SURF_PLAIN, MAT_PLASTER).cell().col(CABLE);
      W.box(x + 0.12, x + 0.15, 1.7, Math.max(1.75, top - 0.2), 0, 0.03, 1 | 2 | 4);
    }
  }
  // a board with notices near the street end or the yard end
  if (r(10) < 0.6) {
    const x = r(11) < 0.5 ? 0.55 : L - 1.65;
    if (free(x, x + 1.0, 1.1)) {
      W.surf(SURF_PLAIN, MAT_PLASTER).cell().col(BOARD, shade(x));
      W.box(x, x + 1.0, 1.15, 1.85, 0, 0.035, 1 | 2 | 4 | 8 | 16);
      let u = x + 0.05;
      for (let i = 0; i < 4; i++) {
        const w = 0.15 + 0.07 * r(20 + i);
        const h = w * (r(30 + i) < 0.3 ? 0.7 : 1.41);
        if (u + w > x + 0.96) break;
        const y = 1.8 - 0.06 * r(40 + i) - h;
        W.col(PAPERS[Math.floor(r(50 + i) * PAPERS.length)], shade(x) * 1.2);
        W.face(u, y, u + w, y + h, 0.038);
        if (h < 0.24 && r(60 + i) < 0.7) W.face(u + 0.02, y - 0.24, u + w - 0.02, y - 0.03, 0.038);
        u += w + 0.03 + 0.05 * r(70 + i);
      }
    }
  }
  // a caged lamp in the middle, over the pipes
  if (r(12) < 0.6 && H > 2.7) {
    const x = L * 0.5;
    const y = Math.min(H - 0.25, top + 0.22);
    W.surf(SURF_METAL).cell().col(CAGE);
    W.box(x - 0.13, x + 0.13, y - 0.075, y + 0.075, 0, 0.05, 1 | 2 | 4 | 8 | 16);
    W.col(LAMP);
    W.box(x - 0.1, x + 0.1, y - 0.05, y + 0.05, 0.05, 0.1, 1 | 2 | 4 | 8 | 16);
  }
  W.target(E.shell);
  W.cell().win();
}
