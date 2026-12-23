/**
 * `Standing`: the vehicles that stand still now (a queue, a car at its line, a tram at its stop) as obstacles for
 * people on foot, beside the parked cars of `parkedAt`, and those that creep, for whoever asks for them (somebody
 * walking along a lane steps out of the way of a car that comes). Rebuilt on the first question after a step; a
 * hashed grid, no allocations once warm.
 */

/** Slower than this a vehicle stands, m/s: people walk round it instead of waiting for it to pass. */
export const STILL = 0.3;
/** Faster than this nobody can step aside for it, m/s: not kept. */
const CREEP = 4.5;
/** Floats per body: x z fx fz hl hw y v. */
const F = 8;
const CELL = 12;
const HASH = 512;
const hash = (ix, iz) => ((ix * 73856093) ^ (iz * 19349663)) & (HASH - 1);

export class Standing {
  constructor() {
    this.n = 0;
    this._o = new Float32Array(F * 128);
    this._next = new Int32Array(128);
    this._head = new Int32Array(HASH).fill(-1);
    this._at = -1;
  }

  _add(x, y, z, fx, fz, hl, hw, v) {
    const k = this.n;
    if (k >= this._next.length) {
      const o = new Float32Array(this._o.length * 2);
      o.set(this._o);
      this._o = o;
      const q = new Int32Array(this._next.length * 2);
      q.set(this._next);
      this._next = q;
    }
    const o = k * F;
    // (one that creeps is as long as the way it makes in the next second)
    const go = v > STILL ? v * 0.5 : 0;
    this._o[o] = x + fx * go;
    this._o[o + 1] = z + fz * go;
    this._o[o + 2] = fx;
    this._o[o + 3] = fz;
    this._o[o + 4] = hl + go;
    this._o[o + 5] = hw;
    this._o[o + 6] = y;
    this._o[o + 7] = v;
    const h = hash(Math.floor(x / CELL), Math.floor(z / CELL));
    this._next[k] = this._head[h];
    this._head[h] = k;
    this.n = k + 1;
  }

  /** @param {number} stamp the step the bodies belong to @param {Object[]} cars @param {Object[]|null} big buses and trams */
  update(stamp, cars, big) {
    if (stamp === this._at) return;
    this._at = stamp;
    this._head.fill(-1);
    this.n = 0;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c.v < CREEP) this._add(c.x, c.y, c.z, c.bx, c.bz, c.L / 2, c.W / 2, c.v);
    }
    if (!big) return;
    for (let i = 0; i < big.length; i++) {
      const v = big[i];
      const p = v.pose;
      const info = v.def.sections;
      if (v.v >= STILL || !p || !info) continue;
      for (let k = 0; k < info.length; k++) this._add(p.sx[k], v.cy, p.sz[k], -Math.sin(p.yaw[k]), -Math.cos(p.yaw[k]), info[k].L / 2, v.def.hw, v.v);
    }
  }

  /**
   * As `ParkedRows.at`: is (x, z) within `pad` metres of one of them (on the level `y`, when given)? `vMax`: those
   * up to this speed.
   */
  at(x, z, pad, out, y = NaN, vMax = STILL) {
    if (this.n === 0) return false;
    const O = this._o;
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      for (let ix = cx - 1; ix <= cx + 1; ix++) {
        for (let k = this._head[hash(ix, iz)]; k >= 0; k = this._next[k]) {
          const o = k * F;
          if (O[o + 7] > vMax) continue;
          const dx = x - O[o];
          const dz = z - O[o + 1];
          const hl = O[o + 4] + pad;
          const hw = O[o + 5] + pad;
          if (dx * dx + dz * dz > hl * hl + hw * hw) continue;
          const fx = O[o + 2];
          const fz = O[o + 3];
          const a = dx * fx + dz * fz;
          const c = dz * fx - dx * fz;
          if (y === y && Math.abs(O[o + 6] - y) > 2.5) continue;
          if (a > hl || a < -hl || c > hw || c < -hw) continue;
          if (out) {
            out.x = O[o];
            out.z = O[o + 1];
            out.fx = fx;
            out.fz = fz;
            out.hl = O[o + 4];
            out.hw = O[o + 5];
            out.live = true;
            const ea = hl - Math.abs(a) + 0.01;
            const ec = hw - Math.abs(c) + 0.01;
            if (ec <= ea) {
              out.px = c < 0 ? fz * ec : -fz * ec;
              out.pz = c < 0 ? -fx * ec : fx * ec;
            } else {
              out.px = a < 0 ? -fx * ea : fx * ea;
              out.pz = a < 0 ? -fz * ea : fz * ea;
            }
          }
          return true;
        }
      }
    }
    return false;
  }
}
