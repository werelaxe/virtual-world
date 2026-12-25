/**
 * What the courtyards of one tile hold (DOM-free, pure; runs in a worker). Rules: docs/style/architecture.md 6.2 (yard walls)
 * and 6.3 (what is on the ground), street.md 5.4. Models: yards/models.js.
 *
 * Walls come from the facade zones (facade/zones.js, kind `court`), so everything finds its pier between the windows of the
 * drawn house; the drainpipes are those of the roofscape (`drainpipeFeet`); the yards themselves are the ones the cats and
 * the containers live in (sim/animals/sites.js). Things on the ground keep off the drives (cars are parked there), the
 * doors, the arches, the mapped furniture, trees and fences, and the clear zones of the landmark models.
 *
 * Along the walls, by the document's shares (E there):
 * - over a door a canopy on rods, a gabled one or a concrete slab, a round lamp where the lamp system hangs no flood; beside it papers, a notice
 *   board, an urn, a bench;
 * - the gas main in its yellow paint over the heads of the ground floor windows (p 0.6 a house), over the arches, with risers and a cabinet;
 *   cable bundles; cables from wall to wall across the yard;
 * - at the foot: barred cellar windows, the pits before them, a covered way down or a hatch once in 30 m; under every drainpipe a stone
 *   gutter, a stain on the ground (wet after rain, ice in the frost) and a green streak on the wall; weeds in the crack;
 * - flower boxes and larder boxes at the windows, washing on a line in some yards.
 * In the yard: bicycles by the doors, a cat's corner, tyres with flowers, a carpet frame, a low fence round the lawn, and play
 * equipment on the mapped playgrounds and in 40 % of the yards over 500 m2 that have the room.
 *
 * Plan coordinates are tile metres (x east, y north); the records are those of props/kinds.js.
 */
import { rng, hashFloat } from '../../core/rng.js';
import { Out, tintOf, yawAlong } from '../props/place.js';
import { STRIDE } from '../props/kinds.js';
import { TileMask, AREA } from '../props/mask.js';
import { isDrivable } from '../roads/surfaces.js';
import { extractSites, S } from '../../sim/animals/sites.js';
import { drainpipeFeet } from '../geom/roofscape.js';
import { windowAt } from '../facade/plan.js';
import { cableBoxOn } from '../facade/wear.js';
import { Y } from './models.js';

const PAVE = 0.15;
const TAU = Math.PI * 2;
const SOVIET = new Set(['khrushchev', 'soviet_modernism']);
const NEW = new Set(['contemporary']);
const SHEDS = new Set(['industrial', 'utility']);
/** Kinds of buildings where nobody lives: no larder boxes, no washing. */
const PUBLIC = new Set(['school', 'kindergarten', 'hospital', 'clinic', 'university', 'college', 'public', 'office', 'commercial', 'retail', 'hotel', 'government', 'museum', 'theatre', 'church', 'cathedral', 'chapel', 'religious', 'monastery', 'train_station', 'civic', 'barracks', 'fire_station', 'warehouse']);
const lived = (w) => !(w.vp && w.vp.v && PUBLIC.has(w.vp.v.k));

const T = {
  canopy: ['#5B6163', '#4A5552', '#6B3F2E', '#3F5A4A', '#7E8486'].map(tintOf),
  gas: tintOf('#C9A227'),
  gasOld: tintOf('#B39248'),
  cable: tintOf('#1E1F21'),
  fence: ['#4E6F55', '#D6D3C6', '#C9A227', '#4A6C8C'].map(tintOf),
  bike: ['#3F6A8C', '#8C2F2A', '#2E2F31', '#4C7A52', '#C0C2C3', '#B9742C'].map(tintOf),
  wood: ['#7A5F43', '#8A7F70', '#5E6E5C', '#8E8A80'].map(tintOf),
  tyre: ['#C9CCCB', '#2A6FA8', '#C94B3A', '#D8B12A', '#2B2C2D'].map(tintOf),
  play: ['#C2362B', '#2F5FA0', '#D8A72A', '#3E7A4A'].map(tintOf),
  board: ['#4C5A50', '#6B6E6E', '#5A4636'].map(tintOf),
  hatch: ['#5D6260', '#6B4A38', '#4E5D50'].map(tintOf),
  bench: ['#2F5A3C', '#5A4030', '#2E4F72'].map(tintOf),
};

/** Kinds of the stain model (state A). */
export const STAIN = Object.freeze({ WET: 0, OIL: 1 });

const bytesTint = (c) => (c && c.length >= 3 ? Math.max(1, (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])) : 0);

function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}

/** One court wall with what already hangs on it. */
class Wall {
  constructor(w, pipes) {
    this.w = w;
    this.yaw = yawAlong(w.dir[0], w.dir[1]);
    this.pipes = pipes;
    this.taken = []; // u0, u1, y0, y1
    this.feet = []; // u0, u1 along the foot
    // the cable boxes the wall itself carries (facade/wear.js): one a pier at most
    if (!w.blank && w.vp) {
      let x = 0;
      for (const g of [...w.ground, { u0: w.L, u1: w.L }]) {
        const b = g.u0 > x ? cableBoxOn(w.vp.seed, x, g.u0) : null;
        if (b) this.take(b.x0 - 0.03, b.x1 + 0.03, w.base + b.y0 - 0.03, w.base + b.y1 + 0.03);
        x = Math.max(x, g.u1);
      }
    }
  }

  /** Plan point at `u` along the wall, `d` metres in front of it. */
  at(u, d) {
    const w = this.w;
    const o = d + (w.depthAt ? w.depthAt(u) || 0 : 0);
    return [w.a[0] + w.dir[0] * u + w.normal[0] * o, w.a[1] + w.dir[1] * u + w.normal[1] * o];
  }

  pipeNear(u, r) {
    for (const p of this.pipes) if (Math.abs(p - u) < r) return true;
    return false;
  }

  /** True when the rectangle of the wall holds nothing: no opening, no pipe, nothing placed before. */
  free(u0, u1, y0, y1, pipes = true) {
    if (!this.w.isFree(u0, u1, y0, y1)) return false;
    if (pipes) for (const p of this.pipes) if (p > u0 - 0.12 && p < u1 + 0.12) return false;
    for (const t of this.taken) if (u0 < t[1] && u1 > t[0] && y0 < t[3] && y1 > t[2]) return false;
    return true;
  }

  take(u0, u1, y0, y1) {
    this.taken.push([u0, u1, y0, y1]);
  }

  /** True when a thing may stand at the foot of the wall between u0 and u1: no way in, no outlet, nothing there yet. */
  footFree(u0, u1, pipes = true) {
    if (u0 < 0.05 || u1 > this.w.L - 0.05) return false;
    for (const g of this.w.ground) if (g.type !== 'window' && u0 < g.u1 + 0.3 && u1 > g.u0 - 0.3) return false;
    if (pipes) for (const p of this.pipes) if (p > u0 - 0.2 && p < u1 + 0.2) return false;
    for (const t of this.feet) if (u0 < t[1] && u1 > t[0]) return false;
    return true;
  }

  takeFoot(u0, u1) {
    this.feet.push([u0, u1]);
  }
}

class Yards {
  constructor(tile, o) {
    this.tile = tile;
    this.i = o.i;
    this.j = o.j;
    this.T = o.tileSize || 250;
    this.density = Number.isFinite(o.density) ? Math.max(0, Math.min(1, o.density)) : 1;
    this.mask = o.mask || new TileMask(tile, this.T);
    this.inZone = o.inZone || (() => false);
    this.out = new Out();
    this.circles = []; // x, y, r: spots taken on the ground
    this.doors = [];

    this.drives = [];
    this.paths = [];
    for (const w of tile.ways || []) {
      if (!w || !w.pl || w.tn) continue;
      const list = isDrivable(w.k) ? this.drives : this.paths;
      const half = isDrivable(w.k) ? Math.max(1.7, (w.w || 3) / 2) : 0.7;
      for (let k = 0; k + 3 < w.pl.length; k += 2) list.push([w.pl[k] / 100, w.pl[k + 1] / 100, w.pl[k + 2] / 100, w.pl[k + 3] / 100, half]);
    }
    this.lines = [];
    for (const b of tile.barriers || []) {
      if (!b || !b.pl) continue;
      for (let k = 0; k + 3 < b.pl.length; k += 2) this.lines.push([b.pl[k] / 100, b.pl[k + 1] / 100, b.pl[k + 2] / 100, b.pl[k + 3] / 100, 0.25]);
    }
    for (const p of tile.props || []) if (p && Number.isFinite(p.x)) this.circles.push([p.x / 100, p.y / 100, p.k === 'tree' ? 0.6 : 0.5]);

    this.holes = [];
    const sites = extractSites(tile, { tileSize: this.T, onYards: (y) => (this.found = y) });
    const ox = this.i * this.T;
    const oy = this.j * this.T;
    for (let k = 0; k < sites.holes.length; k += S.HOLE) this.holes.push(sites.holes[k] - ox, -sites.holes[k + 2] - oy);
    for (let k = 0; k < sites.bins.length; k += S.BIN) if (sites.bins[k + 4] === 1) this.circles.push([sites.bins[k] - ox, -sites.bins[k + 1] - oy, 3.2]);

    // the court walls that stand on the ground, with the drainpipes on them
    const all = ((o.facade && o.facade.walls) || []).filter((w) => w && w.kind === 'court' && w.base < 0.5 && w.L >= 1.2 && !(w.vp && (w.vp.sacral || w.vp.palace)));
    const vps = new Set(all.map((w) => w.vp));
    this.feetList = o.facade ? drainpipeFeet(tile, vps).filter((f) => !f.street) : [];
    const byVp = new Map();
    for (const f of this.feetList) {
      if (!byVp.has(f.vp)) byVp.set(f.vp, []);
      byVp.get(f.vp).push(f);
    }
    this.walls = [];
    for (const w of all) {
      const pipes = [];
      for (const f of byVp.get(w.vp) || []) {
        if (f.nx * w.normal[0] + f.ny * w.normal[1] < 0.99) continue;
        const dx = f.x - w.a[0];
        const dy = f.y - w.a[1];
        const u = dx * w.dir[0] + dy * w.dir[1];
        const d = Math.abs(dx * w.normal[0] + dy * w.normal[1]);
        if (u > -0.05 && u < w.L + 0.05 && d < 0.8) pipes.push(u);
      }
      const W = new Wall(w, pipes);
      const m = W.at(w.L / 2, 1.2);
      W.yard = this.found ? this.found.yardAt(m[0], m[1]) : -1;
      W.rnd = rng('yards.wall', w.id, Math.round(w.a[0] * 10), Math.round(w.a[1] * 10));
      this.walls.push(W);
      for (const g of w.ground) if (g.type !== 'window') this.doors.push([...W.at((g.u0 + g.u1) / 2, 0), g.type === 'arch' ? 3.4 : 1.5]);
    }
  }

  /** The point lies in this tile and in no landmark's clear zone. */
  ours(x, y) {
    if (!(x >= 0 && y >= 0 && x < this.T && y < this.T)) return false;
    return !this.inZone(this.i * this.T + x, this.j * this.T + y, 'props', 'yard');
  }

  /** Room for a thing of radius r on the ground. */
  room(x, y, r, paths = true) {
    if (!this.ours(x, y) || !this.mask.free(x, y, r, false)) return false;
    for (const s of this.drives) if (distSeg(x, y, s[0], s[1], s[2], s[3]) < s[4] + r) return false;
    if (paths) for (const s of this.paths) if (distSeg(x, y, s[0], s[1], s[2], s[3]) < s[4] + r) return false;
    for (const s of this.lines) if (distSeg(x, y, s[0], s[1], s[2], s[3]) < s[4] + r) return false;
    for (const c of this.circles) if ((c[0] - x) ** 2 + (c[1] - y) ** 2 < (c[2] + r) ** 2) return false;
    for (const d of this.doors) if ((d[0] - x) ** 2 + (d[1] - y) ** 2 < (d[2] + r) ** 2) return false;
    return true;
  }

  /** The strip before a wall between u0 and u1 is open ground to `d` metres, clear of drives and mapped things. */
  strip(W, u0, u1, d, r = 0.2) {
    const n = Math.max(1, Math.ceil((u1 - u0) / 0.6));
    for (let k = 0; k <= n; k++) {
      const [x, y] = W.at(u0 + ((u1 - u0) * k) / n, d);
      if (!this.ours(x, y) || !this.mask.free(x, y, 0, false)) return false;
      for (const s of this.drives) if (distSeg(x, y, s[0], s[1], s[2], s[3]) < s[4] - 0.5 + r) return false;
      for (const c of this.circles) if ((c[0] - x) ** 2 + (c[1] - y) ** 2 < (c[2] + r) ** 2) return false;
      for (const s of this.lines) if (distSeg(x, y, s[0], s[1], s[2], s[3]) < s[4] + r) return false;
    }
    return true;
  }

  /** Put a model on a wall: `u` along it, `y` a world height, `d` out of it. */
  hang(W, model, u, y, d = 0.004, o = {}) {
    const [px, py] = W.at(u, d);
    if (!this.ours(px, py)) return false;
    this.out.put(model, px, py, y - PAVE, W.yaw + (o.yaw || 0), o.sx || 1, o.sy || 1, o.sz || 1, o.lean || 0, o.tint || 0, o.seed === undefined ? hashFloat('yards', W.w.id, Math.round(u * 50), model) : o.seed, o.a || 0, o.b || 0);
    return true;
  }

  /** Solid box at the foot of a wall from u0 to u1, `d` deep. */
  solid(W, u0, u1, d, h) {
    const [x, y] = W.at((u0 + u1) / 2, d / 2);
    this.out.box(x, y, W.yaw, (u1 - u0) / 2, d / 2, 0, h);
  }

  run() {
    if (this.density > 0) {
      for (const W of this.walls) if (!W.w.blank) this.entrances(W);
      this.gasAndCables();
      for (const W of this.walls) {
        this.pipeFeet(W);
        if (!W.w.blank && !SHEDS.has(W.w.ar)) {
          this.cellars(W);
          this.windows(W);
        }
      }
      this.yards();
      this.playgrounds();
      this.lawns();
      for (const W of this.walls) this.weeds(W);
    }
    const o = this.out;
    return {
      inst: Float32Array.from(o.inst),
      models: Uint16Array.from(o.models),
      faces: new Float32Array(0),
      segs: Float32Array.from(o.segs),
      stats: { instances: o.models.length, solids: o.segs.length / 6, yards: this.found ? this.found.yards.length : 0, walls: this.walls.length, counts: o.counts },
    };
  }

  /* ---------------------------------------------------------------------------------------------- doors */

  entrances(W) {
    const { w, rnd } = W;
    const soviet = SOVIET.has(w.ar);
    for (const g of w.ground) {
      if (g.type !== 'door') continue;
      const r = rnd.fork(`door${Math.round(g.u0 * 10)}`);
      const uc = (g.u0 + g.u1) / 2;
      const wide = g.u1 - g.u0;
      const pick = r.next();
      const tint = r.pick(T.canopy);
      const yc = g.y1 + 0.5;
      // over the door: the stair plate hangs at +0.1 .. +0.3 (signage), the flood of the lamp system at +0.35
      if (r.chance((NEW.has(w.ar) ? 0.3 : 0.8) * this.density)) {
        const slab = soviet || pick > 0.88;
        const gable = !slab && pick > 0.62;
        const model = slab ? Y.canopy_slab : gable ? Y.canopy_gable : Y.canopy_sheet;
        const half = (slab ? 0.8 : gable ? 0.72 : 0.6) * Math.min(1.15, Math.max(0.9, (wide + 0.3) / 1.2));
        const rise = slab ? 0.16 : gable ? 0.4 : 0.8;
        const sx = half / (slab ? 0.8 : gable ? 0.72 : 0.6);
        // the rods of the sheet may pass beside a window, its sheet not
        const need = Math.min(rise, 0.3);
        if (W.free(uc - half, uc + half, yc + 0.02, yc + need, false) && !W.pipeNear(uc - half, 0.18) && !W.pipeNear(uc + half, 0.18)) {
          let k = model;
          if (model === Y.canopy_sheet && !w.isFree(uc - half, uc + half, yc + need, yc + rise)) k = Y.canopy_gable;
          this.hang(W, k, uc, yc, 0.0, { sx: k === model ? sx : half / 0.72, tint });
          W.take(uc - half, uc + half, yc - 0.02, yc + rise);
          this.out.count('canopies');
        }
      }
      // the lamps system hangs a flood over some of the doors (lamps/place.js `_floods`): a plain lamp over the others
      if (hashFloat('lamps-flood', w.id, g.u0) > 0.45 && r.chance(0.8 * this.density)) this.hang(W, Y.lamp_round, uc, g.y1 + 0.38, 0.0);

      const sides = r.chance(0.5) ? [1, -1] : [-1, 1];
      const edge = (s) => (s > 0 ? g.u1 : g.u0);
      // the board and the papers beside the door, past the intercom
      if (r.chance(0.42 * this.density)) {
        for (const s of sides) {
          const u = edge(s) + s * 0.92;
          if (!W.free(u - 0.4, u + 0.4, 1.35, 2.3)) continue;
          this.hang(W, Y.notice, u, 1.42, 0.002, { tint: r.pick(T.board) });
          W.take(u - 0.4, u + 0.4, 1.35, 2.3);
          this.out.count('boards');
          break;
        }
      }
      if (r.chance(0.5 * this.density)) {
        for (const s of [sides[1], sides[0]]) {
          const u = edge(s) + s * 0.66;
          if (!W.free(u - 0.22, u + 0.28, 1.25, 1.9)) continue;
          this.hang(W, Y.papers, u, 1.32 + 0.12 * r.next(), 0.002);
          W.take(u - 0.22, u + 0.28, 1.25, 1.9);
          break;
        }
      }
      if (r.chance(0.35 * this.density)) {
        for (const s of sides) {
          const u = edge(s) + s * 0.72;
          if (!W.footFree(u - 0.25, u + 0.25) || !this.strip(W, u - 0.2, u + 0.2, 0.35)) continue;
          this.hang(W, Y.urn, u, PAVE, 0.32, { sx: 0.85, sy: 0.8, sz: 0.85 });
          W.takeFoot(u - 0.3, u + 0.3);
          this.solid(W, u - 0.2, u + 0.2, 0.5, 0.75);
          this.out.count('urns');
          break;
        }
      }
      if (r.chance((soviet ? 0.8 : 0.3) * this.density)) {
        for (const s of sides) {
          const u = edge(s) + s * 2.05;
          if (!W.footFree(u - 0.85, u + 0.85) || !this.strip(W, u - 0.8, u + 0.8, 0.75)) continue;
          this.hang(W, Y.bench, u, PAVE, 0.42, { tint: r.pick(T.bench) });
          W.takeFoot(u - 0.9, u + 0.9);
          this.solid(W, u - 0.75, u + 0.75, 0.65, 0.8);
          this.out.count('benches');
          break;
        }
      }
      if (r.chance(0.16 * this.density)) this.bikes(W, r, edge(sides[0]) + sides[0] * 1.7, 1);
    }
  }

  /** Bicycles leaning on the wall round `u`. */
  bikes(W, r, u, n) {
    for (let k = 0; k < n; k++) {
      let done = false;
      for (const d of [0, 1.9, -1.9, 3.8, -3.8]) {
        const c = u + d;
        if (!W.footFree(c - 0.9, c + 0.9) || !this.strip(W, c - 0.85, c + 0.85, 0.55)) continue;
        this.hang(W, Y.bicycle, c, PAVE, 0.36, { lean: -0.12, yaw: r.chance(0.5) ? Math.PI : 0, tint: r.pick(T.bike) });
        // turned about, it leans to the same wall
        const inst = this.out.inst;
        if (Math.abs(inst[inst.length - STRIDE + 3] - W.yaw) > 1) inst[inst.length - STRIDE + 7] = 0.12;
        W.takeFoot(c - 0.9, c + 0.9);
        this.solid(W, c - 0.85, c + 0.85, 0.5, 1.0);
        this.out.count('bicycles');
        done = true;
        break;
      }
      if (!done) return;
    }
  }

  /* ------------------------------------------------------------------------------------- pipes and cables */

  /** A pipe along the wall at height y from u0 to u1, broken where the wall is not free; returns the metres drawn. */
  pipeRun(W, u0, u1, y, d, o) {
    let m = 0;
    const step = 0.25;
    let from = NaN;
    const end = (to) => {
      if (to - from >= 0.8) {
        this.hang(W, Y.pipe_x, from, y, d, { sx: to - from, sy: o.k || 1, sz: o.k || 1, tint: o.tint, seed: o.seed });
        m += to - from;
        if (o.joints) for (let u = from + 0.4; u < to; u += 2.6) this.hang(W, Y.pipe_joint, u, y, d, { tint: o.tint, seed: o.seed });
      }
      from = NaN;
    };
    for (let u = u0; u < u1 - 1e-6; u += step) {
      const v = Math.min(u1, u + step);
      const ok = W.w.isFree(Math.max(0, u), Math.min(W.w.L, v), y - 0.03, y + 0.03) && !W.taken.some((t) => u < t[1] && v > t[0] && y - 0.03 < t[3] && y + 0.03 > t[2]);
      if (ok) {
        if (from !== from) from = u;
        if (v >= u1 - 1e-6) end(v);
      } else if (from === from) end(u);
    }
    return m;
  }

  gasAndCables() {
    const byHouse = new Map();
    for (const W of this.walls) {
      if (W.w.blank || SHEDS.has(W.w.ar) || W.w.L < 1.5) continue;
      if (!byHouse.has(W.w.id)) byHouse.set(W.w.id, []);
      byHouse.get(W.w.id).push(W);
    }
    for (const [id, list] of byHouse) {
      const r = rng('yards.gas', id);
      const w0 = list[0].w;
      const gas = r.next() < 0.6 && r.next() < this.density && !NEW.has(w0.ar);
      const cables = r.next() < 0.55 && r.next() < this.density;
      if (!gas && !cables) continue;
      // over the heads of the ground floor windows, under the sills of the next floor
      let head = 2.3;
      for (const W of list) for (const g of W.w.ground) if (g.type !== 'arch' && g.y1 > head) head = g.y1;
      const up = w0.floors[1] && w0.floors[1].win ? w0.floors[1].win.y0 - 0.2 : w0.top - 0.5;
      const y = head + 0.27;
      const tint = r.next() < 0.75 ? T.gas : r.next() < 0.5 ? T.gasOld : bytesTint(w0.vp.colors && w0.vp.colors.court);
      const seed = r.next();
      let box = !gas;
      for (const W of list) {
        const w = W.w;
        if (gas && y < up) {
          const arches = w.ground.filter((g) => g.type === 'arch' && g.y1 + 0.2 > y).sort((p, q) => p.u0 - q.u0);
          let u = 0.02;
          const d = 0.075;
          for (const a of arches) {
            const ya = a.y1 + 0.3;
            const l = a.u0 - 0.35;
            const q = a.u1 + 0.35;
            if (l > u) this.pipeRun(W, u, l, y, d, { tint, seed, joints: true });
            // over the arch: up, across, down (or it ends there, when a window is in the way)
            if (ya < up + 0.1 && l > 0.1 && q < w.L - 0.1 && w.isFree(l - 0.04, q + 0.04, ya - 0.04, ya + 0.04)) {
              this.pipeRun(W, l - 0.02, q + 0.02, ya, d, { tint, seed });
              for (const e of [l, q]) {
                this.hang(W, Y.pipe_y, e, y, d, { sy: ya - y, tint, seed });
                this.hang(W, Y.pipe_joint, e, y, d, { tint, seed });
                this.hang(W, Y.pipe_joint, e, ya, d, { tint, seed });
              }
            }
            u = q;
          }
          const m = u < w.L - 0.3 ? this.pipeRun(W, u, w.L - 0.02, y, d, { tint, seed, joints: true }) : 0;
          if (m > 2) this.out.count('gas');
          // risers between the windows of the upper floors
          const last = w.floors[w.floors.length - 1];
          const topY = Math.min(w.top - 1.2, last.win ? last.win.y0 + 0.5 : w.top - 1.2);
          let prev = -8;
          for (const p of w.upperPiers) {
            if (p[1] - p[0] < 0.4 || topY - y < 2) continue;
            const ur = p[0] + 0.14 + (p[1] - p[0] - 0.28) * r.next();
            if (ur - prev < 7 || W.pipeNear(ur, 0.3) || !W.free(ur - 0.05, ur + 0.05, y + 0.05, topY)) continue;
            this.hang(W, Y.pipe_y, ur, y, d, { sy: topY - y, tint, seed });
            this.hang(W, Y.pipe_joint, ur, y, d, { tint, seed });
            W.take(ur - 0.06, ur + 0.06, y, topY);
            prev = ur;
          }
          if (!box) {
            for (const ub of [w.L - 0.6, 0.6, w.L * 0.5]) {
              if (!W.footFree(ub - 0.25, ub + 0.25) || !W.free(ub - 0.24, ub + 0.24, 0.6, y - 0.05) || !this.strip(W, ub - 0.2, ub + 0.2, 0.3)) continue;
              this.hang(W, Y.gas_box, ub, PAVE, 0.1, { tint, seed });
              this.hang(W, Y.pipe_y, ub, 1.62, 0.075, { sy: y - 1.62, tint, seed });
              W.take(ub - 0.26, ub + 0.26, 0.5, y);
              W.takeFoot(ub - 0.25, ub + 0.25);
              this.out.count('gasBoxes');
              box = true;
              break;
            }
          }
        }
        if (cables && w.L > 2.5) {
          const yc = Math.min(up - 0.02, y + 0.16 + 0.12 * W.rnd.next());
          if (yc > head + 0.1) for (let k = 0; k < (W.rnd.chance(0.5) ? 2 : 1); k++) this.pipeRun(W, 0.02, w.L - 0.02, yc + k * 0.05, 0.02, { tint: T.cable, seed, k: 0.42 - 0.12 * k });
        }
      }
    }
  }

  /* ---------------------------------------------------------------------------------------- foot of the wall */

  pipeFeet(W) {
    for (const u of W.pipes) {
      const [x, y] = W.at(u, 0.4);
      if (!this.ours(x, y)) continue;
      const s = hashFloat('yards-foot', Math.round(x * 20), Math.round(y * 20));
      if (s > this.density) continue;
      if (hashFloat('yards-trough', W.w.id, Math.round(u * 10)) < 0.55 && this.mask.free(...W.at(u, 0.9), 0.1)) this.hang(W, Y.trough, u, PAVE, 0.16, { sz: 0.85 + 0.5 * s });
      const L = 1.3 + 0.9 * s;
      this.hang(W, Y.stain, u, PAVE, 0.12 + L / 2, { sx: 0.95 + 0.6 * s, sz: L, seed: s, a: STAIN.WET });
      this.hang(W, Y.streak, u, PAVE, 0.034, { sx: 0.75 + 0.35 * s, sy: 0.9 + 1.5 * s * s, seed: s });
      this.out.count('feet');
    }
  }

  cellars(W) {
    const { w } = W;
    const r = W.rnd.fork('cellar');
    if (NEW.has(w.ar)) return;
    const old = !SOVIET.has(w.ar);
    const d = this.density;
    // the way down, once in some 30 m of wall (architecture.md 6.2)
    if (w.L > 4 && r.next() < (w.L / 30) * d) {
      for (let k = 0; k < 8; k++) {
        const u = 1 + (w.L - 2) * r.next();
        if (!W.footFree(u - 0.95, u + 0.95)) continue;
        const hood = W.free(u - 0.85, u + 0.85, 0.75, 2.12) && this.strip(W, u - 0.8, u + 0.8, 2.3);
        const hatch = !hood && old && W.free(u - 0.7, u + 0.7, 0.75, 0.9) && this.strip(W, u - 0.7, u + 0.7, 1.7);
        if (!hood && !hatch) continue;
        const p = W.at(u, hood ? 2.2 : 1.6);
        if (this.doors.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < q[2] + 0.6)) continue;
        this.hang(W, hood ? Y.cellar_hood : Y.cellar_hatch, u, PAVE, 0, { tint: hood ? bytesTint(w.vp.colors && w.vp.colors.court) : r.pick(T.hatch) });
        if (hood) W.take(u - 0.85, u + 0.85, 0.5, 2.15);
        else W.take(u - 0.7, u + 0.7, 0.3, 0.95);
        W.takeFoot(u - 0.95, u + 0.95);
        this.solid(W, u - 0.72, u + 0.72, hood ? 1.8 : 1.2, hood ? 1.9 : 0.6);
        const c = W.at(u, 1);
        this.circles.push([c[0], c[1], 1.4]);
        this.out.count(hood ? 'hoods' : 'hatches');
        break;
      }
    }
    if (!old) return;
    for (const g of w.ground) {
      if (g.type !== 'window' || g.y0 < 0.95) continue;
      const u = (g.u0 + g.u1) / 2;
      const v = r.next();
      const vent = this.ventNear(W, u, 0.75);
      if (v < 0.1 * d) {
        if (!W.footFree(u - 0.75, u + 0.75) || !this.strip(W, u - 0.7, u + 0.7, 1.0)) continue;
        this.hang(W, Y.cellar_pit, u, PAVE, 0);
        W.takeFoot(u - 0.8, u + 0.8);
        this.solid(W, u - 0.7, u + 0.7, 0.7, 0.17);
        this.out.count('pits');
      } else if (v < 0.42 * d && !vent) {
        if (!W.footFree(u - 0.55, u + 0.55)) continue;
        this.hang(W, Y.cellar_win, u, 0.24, 0.032);
        W.take(u - 0.55, u + 0.55, 0.1, 0.75);
        this.out.count('cellarWindows');
      }
    }
  }

  ventNear(W, u, r) {
    const [x, y] = W.at(u, 0);
    for (let k = 0; k < this.holes.length; k += 2) if ((this.holes[k] - x) ** 2 + (this.holes[k + 1] - y) ** 2 < r * r) return true;
    return false;
  }

  /** Flower boxes and larder boxes at the windows. */
  windows(W) {
    const { w } = W;
    const n = w.axes.count;
    if (!n || !w.seg || !w.vp || !lived(w)) return;
    const base = w.base;
    const floors = Math.min(w.floors.length, 5);
    for (let k = 0; k < n; k++) {
      for (let f = 0; f < floors; f++) {
        const h = hashFloat('yards-sill', w.id, Math.round(w.a[0] * 10), k, f);
        if (h > 0.09 * this.density) continue;
        const win = windowAt(w.vp, w.seg, k, f);
        if (!win || win.stair || win.x1 - win.x0 < 0.7) continue;
        const u = (win.x0 + win.x1) / 2;
        if (h < 0.055 * this.density || f === 0) {
          this.hang(W, Y.sill_box, u, base + win.y0 + 0.01, 0.02, { sx: Math.min(1.25, (win.x1 - win.x0) / 0.95), tint: T.wood[(h * 1e4) & 3] });
          this.out.count('sillBoxes');
        } else if (!SOVIET.has(w.ar) && f > 0 && w.floors[f].win) {
          const y0 = base + win.y0 - 0.86;
          // clear of the head of the window below
          const under = w.floors[f - 1].win;
          if (under && under.y1 + 0.2 > y0) continue;
          if (W.taken.some((t) => u - 0.5 < t[1] && u + 0.5 > t[0] && y0 < t[3] && y0 + 0.75 > t[2])) continue;
          this.hang(W, Y.food_box, u, y0, 0.01, { sx: Math.min(1.1, (win.x1 - win.x0) / 0.95), tint: T.wood[(h * 1e5) & 3] });
          this.out.count('foodBoxes');
        }
      }
    }
  }

  weeds(W) {
    const { w } = W;
    if (NEW.has(w.ar)) return;
    const r = W.rnd.fork('weeds');
    // stretches of the wall where nobody walks and nobody sweeps
    const phase = r.next() * 10;
    for (let u = 0.15 + r.next(); u < w.L - 0.1; u += 0.22 + 1.0 * r.next()) {
      const wild = 0.5 + 0.5 * Math.sin(u * 0.55 + phase) + (W.pipeNear(u, 0.6) ? 0.4 : 0);
      if (r.next() > wild * 0.75 * this.density) continue;
      if (w.ground.some((g) => g.type !== 'window' && u > g.u0 - 0.35 && u < g.u1 + 0.35)) continue;
      let d = 0.05 + 0.09 * r.next();
      if (W.feet.some((t) => u > t[0] && u < t[1])) continue;
      if (r.chance(0.15)) d += 0.25 * r.next();
      const [x, y] = W.at(u, d + 0.1);
      if (!this.mask.free(x, y, 0, false)) continue;
      const s = 0.6 + 0.8 * r.next();
      this.hang(W, r.chance(0.62) ? Y.weed_a : Y.weed_b, u, PAVE, d, { sx: s, sy: s * (0.8 + 0.5 * r.next()), sz: s, yaw: r.next() < 0.5 ? 0 : Math.PI });
      this.out.count('weeds');
    }
  }

  /* --------------------------------------------------------------------------------------------- the yards */

  yards() {
    const F = this.found;
    if (!F) return;
    const byYard = new Map();
    for (const W of this.walls) {
      if (W.yard < 0) continue;
      if (!byYard.has(W.yard)) byYard.set(W.yard, []);
      byYard.get(W.yard).push(W);
    }
    F.yards.forEach((yd, id) => {
      const walls = (byYard.get(id) || []).filter((W) => !W.w.blank);
      if (!walls.length) return;
      const r = rng('yards.yard', this.i, this.j, Math.round(yd.x), Math.round(yd.y));
      const D = this.density;
      const long = walls.filter((W) => W.w.L > 3.5);
      if (long.length) {
        if (r.chance(0.5 * D)) {
          const W = r.pick(long);
          const u = W.pipes.length && r.chance(0.6) ? W.pipes[0] + 1.25 : 1 + (W.w.L - 2) * r.next();
          this.bikes(W, r, u, r.int(1, 3));
        }
        if (r.chance(0.3 * D)) this.cats(r, long);
        if (yd.area < 1200 && r.chance(0.35 * D)) this.wash(r, long);
        const spans = yd.area > 90 && r.chance(0.7 * D) ? r.int(1, yd.area > 400 ? 4 : 2) : 0;
        for (let k = 0; k < spans; k++) this.span(r, long);
      }
      const cells = F.cells[id];
      const spot = (rad, tries, ok) => {
        for (let k = 0; k < tries; k++) {
          const c = cells[(r.next() * cells.length) | 0];
          const x = (c % F.N) + r.next();
          const y = ((c / F.N) | 0) + r.next();
          if (this.room(x, y, rad) && (!ok || ok(x, y))) return [x, y];
        }
        return null;
      };
      const green = (x, y) => {
        const a = this.mask.areaAt(x, y);
        return a === AREA.GRASS || a === AREA.GARDEN;
      };
      if (yd.area >= 250) {
        if (r.chance(0.45 * D)) {
          const p = spot(0.6, 25, green) || spot(1.0, 12);
          if (p) {
            const n = r.int(2, 5);
            const a = r.next() * TAU;
            for (let k = 0; k < n; k++) {
              const x = p[0] + Math.cos(a) * k * 0.95;
              const y = p[1] + Math.sin(a) * k * 0.95;
              if (k && !this.room(x, y, 0.42)) break;
              this.out.put(Y.tyre, x, y, 0, r.next() * TAU, 1, 1, 1, 0, r.pick(T.tyre), r.next());
              this.out.count('tyres');
            }
            this.circles.push([p[0], p[1], 0.6]);
          }
        }
        if (r.chance(0.3 * D)) {
          const p = spot(1.5, 25);
          if (p) {
            const a = r.next() * TAU;
            this.out.put(Y.carpet, p[0], p[1], 0, a, 1, 1, 1, 0, r.pick(T.fence), r.next());
            for (const s of [-1.2, 1.2]) this.out.box(p[0] + Math.cos(a) * s, p[1] + Math.sin(a) * s, a, 0.05, 0.05, 0, 1.95);
            this.circles.push([p[0], p[1], 1.6]);
            this.out.count('carpets');
          }
        }
      }
      // play equipment where the map has no playground (architecture.md 6.3)
      if (yd.area >= 500 && r.chance(0.4 * D) && !cells.some((c) => this.mask.areaAt((c % F.N) + 0.5, ((c / F.N) | 0) + 0.5) === AREA.PLAY)) {
        const p = spot(1.9, 40);
        if (p) this.play(r, p[0], p[1], Y.sandbox, 1.7);
        const q = p && spot(2.0, 40, (x, y) => Math.hypot(x - p[0], y - p[1]) < 9);
        if (q) this.play(r, q[0], q[1], r.chance(0.5) ? Y.swing : Y.slide, 2.2);
      }
    });
  }

  /** A box for the cats with two bowls, by a vent of the cellar when there is one. */
  cats(r, walls) {
    for (let k = 0; k < 10; k++) {
      const W = r.pick(walls);
      const u = 0.6 + (W.w.L - 1.6) * r.next();
      if (k < 7 && !this.ventNear(W, u, 2.2)) continue;
      if (!W.footFree(u - 0.4, u + 0.8) || !this.strip(W, u - 0.35, u + 0.75, 0.6)) continue;
      this.hang(W, Y.cat, u, PAVE, 0.05, { tint: r.pick(T.wood) });
      W.takeFoot(u - 0.4, u + 0.8);
      this.solid(W, u - 0.3, u + 0.3, 0.5, 0.5);
      this.out.count('catCorners');
      return;
    }
  }

  /** Washing under an upper window. */
  wash(r, walls) {
    for (let k = 0; k < 8; k++) {
      const W = r.pick(walls);
      const { w } = W;
      if (!w.axes.count || w.floors.length < 3 || !lived(w)) continue;
      const a = r.int(0, w.axes.count - 1);
      const f = r.int(1, Math.min(4, w.floors.length - 1));
      const win = windowAt(w.vp, w.seg, a, f);
      if (!win || win.stair) continue;
      const u = (win.x0 + win.x1) / 2;
      const y = w.base + win.y0 - 0.22;
      if (u < 0.95 || u > w.L - 0.95 || W.pipeNear(u, 1.0) || W.taken.some((t) => u - 0.9 < t[1] && u + 0.9 > t[0] && y - 0.8 < t[3] && y > t[2])) continue;
      this.hang(W, Y.washing, u, y, 0);
      W.take(u - 0.9, u + 0.9, y - 0.8, y);
      this.out.count('washing');
      return;
    }
  }

  /** A cable from one wall of the yard to another. */
  span(r, walls) {
    for (let k = 0; k < 6; k++) {
      const W = r.pick(walls);
      const { w } = W;
      const u = 0.4 + (w.L - 0.8) * r.next();
      const t = (r.next() - 0.5) * 0.9;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const dx = w.normal[0] * c - w.normal[1] * s;
      const dy = w.normal[0] * s + w.normal[1] * c;
      const [x0, y0] = W.at(u, 0);
      let best = null;
      let L = 32;
      for (const V of this.walls) {
        const v = V.w;
        if (V === W || v.normal[0] * dx + v.normal[1] * dy > -0.4) continue;
        const den = dx * v.normal[0] + dy * v.normal[1];
        const q = ((v.a[0] - x0) * v.normal[0] + (v.a[1] - y0) * v.normal[1]) / den;
        if (q < 4 || q > L) continue;
        const e = (x0 + dx * q - v.a[0]) * v.dir[0] + (y0 + dy * q - v.a[1]) * v.dir[1];
        if (e < 0.2 || e > v.L - 0.2) continue;
        best = V;
        L = q;
      }
      if (!best || !this.mask.freeLine(x0 + dx * 0.8, y0 + dy * 0.8, x0 + dx * (L - 0.8), y0 + dy * (L - 0.8))) continue;
      const low = Math.min(w.top, best.w.top);
      if (low < 7) continue;
      const h = low - 0.6 - (low - 6.5) * 0.7 * r.next();
      if (!this.ours(x0, y0)) return;
      this.out.put(Y.cable, x0, y0, h - PAVE, yawAlong(dx, dy), L, 0.25 + 0.02 * L * (0.5 + r.next()), 1, 0, 0, r.next());
      this.out.count('spans');
      return;
    }
  }

  /* --------------------------------------------------------------------------------- playgrounds and lawns */

  play(r, x, y, model, rad) {
    const yaw = r.next() * TAU;
    this.out.put(model, x, y, 0, yaw, 1, 1, 1, 0, r.pick(T.play), r.next());
    this.circles.push([x, y, rad]);
    if (model === Y.slide) this.out.box(x, y, yaw, 0.4, 1.1, 0, 2.0);
    else if (model === Y.swing) for (const s of [-1.5, 1.5]) this.out.box(x + Math.cos(yaw) * s, y + Math.sin(yaw) * s, yaw, 0.05, 0.7, 0, 1.6);
    else if (model === Y.sandbox) this.out.box(x, y, yaw, 1.08, 1.08, 0, 0.3);
    else if (model === Y.carousel) this.out.box(x, y, yaw, 0.6, 0.6, 0, 0.8);
    this.out.count('play');
  }

  /** Equipment on the playgrounds of the map: the larger the ground the more of it, no two alike before all are there. */
  playgrounds() {
    for (const a of this.tile.areas || []) {
      if (!a || a.k !== 'playground' || !a.p || !a.p[0]) continue;
      const ring = a.p[0];
      let area = 0;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let k = 0, n = ring.length; k < n; k += 2) {
        const x = ring[k] / 100;
        const y = ring[k + 1] / 100;
        area += x * (ring[(k + 3) % n] / 100) - (ring[(k + 2) % n] / 100) * y;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      area = Math.abs(area) / 2;
      if (area < 14) continue;
      const r = rng('yards.play', this.i, this.j, ring[0], ring[1]);
      const kit = r.shuffle([[Y.sandbox, 1.6], [Y.swing, 1.9], [Y.slide, 2.1], [Y.spring, 0.8], [Y.carousel, 1.3]]);
      const n = Math.min(9, Math.max(1, Math.round((area / 32) * (0.4 + 0.6 * this.density))));
      const inside = (x, y, m) => {
        for (let q = 0; q < 8; q++) if (this.mask.areaAt(x + Math.cos((q * TAU) / 8) * m, y + Math.sin((q * TAU) / 8) * m) !== AREA.PLAY) return false;
        return true;
      };
      for (let k = 0; k < n; k++) {
        const [model, rad] = kit[k % kit.length];
        for (let t = 0; t < 30; t++) {
          const x = x0 + (x1 - x0) * r.next();
          const y = y0 + (y1 - y0) * r.next();
          if (!inside(x, y, rad * 0.75) || !this.room(x, y, rad, false)) continue;
          this.play(r, x, y, model, rad);
          break;
        }
      }
      // a bench at the edge, looking in
      for (let t = 0; t < 20 && r.chance(0.97); t++) {
        const k = 2 * r.int(0, (ring.length >> 1) - 1);
        const q = (k + 2) % ring.length;
        const ax = ring[k] / 100;
        const ay = ring[k + 1] / 100;
        const ex = ring[q] / 100 - ax;
        const ey = ring[q + 1] / 100 - ay;
        const L = Math.hypot(ex, ey);
        if (L < 2.5) continue;
        const f = 0.3 + 0.4 * r.next();
        const x = ax + ex * f - (ey / L) * 0.6;
        const y = ay + ey * f + (ex / L) * 0.6;
        if (!this.room(x, y, 0.7, false)) continue;
        const yaw = yawAlong(-ex / L, -ey / L);
        this.out.put(Y.bench, x, y, 0, yaw, 1, 1, 1, 0, r.pick(T.bench), r.next());
        this.out.box(x, y, yaw, 0.75, 0.25, 0, 0.8);
        break;
      }
    }
  }

  /** The low fence round the lawns that lie in the yards. */
  lawns() {
    const F = this.found;
    if (!F) return;
    for (const a of this.tile.areas || []) {
      if (!a || (a.k !== 'grass' && a.k !== 'garden' && a.k !== 'flowerbed') || !a.p || !a.p[0]) continue;
      const ring = a.p[0];
      const n = ring.length >> 1;
      let area = 0;
      let cx = 0;
      let cy = 0;
      for (let k = 0; k < n; k++) {
        const q = (k + 1) % n;
        area += (ring[2 * k] * ring[2 * q + 1] - ring[2 * q] * ring[2 * k + 1]) / 2e4;
        cx += ring[2 * k] / 100 / n;
        cy += ring[2 * k + 1] / 100 / n;
      }
      const ccw = area > 0;
      area = Math.abs(area);
      if (area < 8 || area > 700) continue;
      const yard = F.yardAt(cx, cy) >= 0 || F.yardAt(ring[0] / 100 + 0.5, ring[1] / 100 + 0.5) >= 0;
      if (!yard) continue;
      const r = rng('yards.lawn', this.i, this.j, ring[0], ring[1]);
      if (!r.chance(0.6 * this.density)) continue;
      const tint = r.pick(T.fence);
      const gap = r.int(0, n - 1);
      for (let k = 0; k < n; k++) {
        const q = (k + 1) % n;
        const ax = ring[2 * k] / 100;
        const ay = ring[2 * k + 1] / 100;
        const bx = ring[2 * q] / 100;
        const by = ring[2 * q + 1] / 100;
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 0.8) continue;
        // not along the border of the tile, where the lawn goes on
        const T1 = this.T - 0.02;
        if ((ax < 0.02 && bx < 0.02) || (ay < 0.02 && by < 0.02) || (ax > T1 && bx > T1) || (ay > T1 && by > T1)) continue;
        const dx = (bx - ax) / L;
        const dy = (by - ay) / L;
        // a hand inside the edge of the lawn
        const ix = (ccw ? -dy : dy) * 0.12;
        const iy = (ccw ? dx : -dx) * 0.12;
        const m = Math.max(1, Math.round(L / 2));
        const len = L / m;
        const open = k === gap && m > 2 ? r.int(0, m - 1) : -1;
        for (let c = 0; c < m; c++) {
          if (c === open) continue;
          const x = ax + dx * len * c + ix;
          const y = ay + dy * len * c + iy;
          const mx = x + dx * len * 0.5;
          const my = y + dy * len * 0.5;
          if (!this.ours(mx, my) || !this.mask.free(mx, my, 0.1, false)) continue;
          if (this.lines.some((s) => distSeg(mx, my, s[0], s[1], s[2], s[3]) < 0.9)) continue;
          if (this.paths.some((s) => distSeg(mx, my, s[0], s[1], s[2], s[3]) < 0.7) || this.drives.some((s) => distSeg(mx, my, s[0], s[1], s[2], s[3]) < 1.2)) continue;
          this.out.put(Y.fence, x, y, 0, yawAlong(dx, dy), len / 2, 1, 1, 0, tint, 0);
          this.out.wall(x, y, x + dx * len, y + dy * len, 0, 0.5);
          this.out.count('fences');
        }
      }
    }
  }
}

/**
 * @param {Object} tile decoded Tile of docs/data-format.md
 * @param {{i: number, j: number, tileSize?: number, density?: number, facade?: Object, mask?: TileMask,
 *   inZone?: (e: number, n: number, what: string, kind: string) => boolean}} opts `facade`: `facadeZones(tile, style)`
 * @returns {{inst: Float32Array, models: Uint16Array, faces: Float32Array, segs: Float32Array, stats: Object}} records of
 *   props/kinds.js, models of yards/models.js
 */
export function placeYards(tile, opts) {
  return new Yards(tile, opts).run();
}
