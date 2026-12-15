/**
 * The life of the sky beyond the places the player is near: flocks of pigeons wheeling high over the roofs,
 * gulls soaring over the rivers far off, screaming parties of swifts on summer evenings. They give the sky of
 * the city its life and cost almost nothing: most of them are two-triangle sprites.
 *
 * The city is cut into cells of 250 m. A cell around the player hosts a flock when its seeded number (from the
 * cell and the day) falls under the share of birds that are out (density x presence). Flocks are only made at
 * least 150 m from the player and fade in and out over many seconds, so a change of hour or weather is never
 * seen as birds popping in or out; beyond the sky distance they are gone.
 */
import { SP, SPECIES, LOOK, LOOKS } from './species.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { Bird, ST, LIFT, writeBird } from './flocks.js';

const CELL = 250;
const TAU = Math.PI * 2;
const G = 9.81;

/** Flock kinds of the sky. */
export const SKY = Object.freeze({ PIGEONS: 0, GULLS: 1, SWIFTS: 2, CROWS: 3 });

class SkyFlock {
  constructor(kind, key, cx, cz, seed) {
    this.kind = kind;
    this.key = key;
    this.cx = cx;
    this.cz = cz;
    this.rng = new Rng(seed);
    /** @type {Bird[]} */
    this.birds = [];
    this.base = 0;
    this.R = 50;
    this.H = 40;
    this.v = 12;
    this.th = 0;
    this.dir = 1;
    this.wander = this.rng.range(0, TAU);
    this.dying = false;
    /** Per bird: lag behind the leader (rad), radius offset, height offset, own circle (gulls). */
    this.lag = [];
    this.dr = [];
    this.dh = [];
    /** Lowest height (absolute) that clears the roofs under the flock's circle, and its smoothed value. */
    this.floor = -Infinity;
    this.floorS = -Infinity;
    this.floorT = 0;
    /** Crows: radius over their roost garden (0: no roost); settling into its trees, and for how long. */
    this.roost = 0;
    this.settling = false;
    this.settleT = 0;
  }
}

export class SkyBirds {
  /** @param {import('./flocks.js').BirdWorld} world */
  constructor(world) {
    this.world = world;
    /** @type {Map<string, SkyFlock>} */
    this.flocks = new Map();
    /** @type {Bird[]} */
    this.pool = [];
    this.density = 0.7;
    /** @type {import('./species.js').Presence|null} */
    this.pres = null;
    this.day = 172;
    this.time = 0;
    this.wind = { x: 0, z: 0 };
    this.counts = { flocks: 0, birds: 0 };
    this._scanT = 0;
    this._keys = new Set();
    /**
     * Winter roosts of the crows, world `{x, z, r}`: the dusk flocks wheel over these gardens and drop into
     * their trees. Empty: any cell may host one.
     * @type {{x: number, z: number, r: number}[]}
     */
    this.roosts = [];
  }

  /** @returns {{x: number, z: number, r: number}|null} the roost whose centre lies in cell (i, j) */
  _roostIn(i, j) {
    for (const r of this.roosts) if (Math.floor(r.x / CELL) === i && Math.floor(-r.z / CELL) === j) return r;
    return null;
  }

  /**
   * @param {number} dt
   * @param {{x: number, y: number, z: number}} cam
   * @param {number} range sky distance, metres
   */
  update(dt, cam, range) {
    this.time += dt;
    const P = this.pres;
    if (!P) return;
    this._scanT -= dt;
    if (this._scanT <= 0) {
      this._scanT = 1;
      this._scan(cam, range);
    }
    let n = 0;
    for (const f of this.flocks.values()) {
      this._move(f, dt);
      n += f.birds.length;
      let alive = 0;
      for (const b of f.birds) {
        b.fade += Math.sign(b.fadeTo - b.fade) * Math.min(Math.abs(b.fadeTo - b.fade), dt * 0.12);
        if (b.fade > 0.001 || b.fadeTo > 0) alive++;
      }
      if (f.dying && alive === 0) this._drop(f);
    }
    this.counts.flocks = this.flocks.size;
    this.counts.birds = n;
  }

  /** Decide which cells host a flock now. */
  _scan(cam, range) {
    const P = this.pres;
    const W = this.world;
    // gulls over the water are kept a third further than the other flocks (life.md 13)
    const far = range * 1.33;
    const i0 = Math.floor((cam.x - far) / CELL);
    const i1 = Math.floor((cam.x + far) / CELL);
    const j0 = Math.floor((-cam.z - far) / CELL);
    const j1 = Math.floor((-cam.z + far) / CELL);
    const keys = this._keys;
    keys.clear();
    const swiftOut = P.swift;
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const cx = (i + 0.5) * CELL;
        const cz = -(j + 0.5) * CELL;
        const d = Math.hypot(cx - cam.x, cz - cam.z);
        if (d > far + CELL * 0.5) continue;
        const seed = seedFrom('birds-sky', i, j, this.day);
        const u = seed / 4294967296;
        const wet = W.isWater(cx, cz);
        if (!wet && d > range + CELL * 0.5) continue;
        let kind = -1;
        let share = 0;
        if (wet) {
          kind = SKY.GULLS;
          share = 0.55 * Math.max(P.gullHerring, P.gullBh, P.gullCommon) * (1 - 0.4 * P.gullRaft);
        } else {
          const v = (seed >>> 8) / 16777216;
          const roost = P.crowRoost > 0 && this.roosts.length > 0 ? this._roostIn(i, j) : null;
          if (roost !== null) {
            kind = SKY.CROWS;
            share = 0.9 * P.crowRoost;
          } else if (swiftOut > 0 && v < 0.35) {
            kind = SKY.SWIFTS;
            share = 0.5 * swiftOut;
          } else if (P.crowRoost > 0 && v > 0.8 && this.roosts.length === 0) {
            kind = SKY.CROWS;
            share = 0.6 * P.crowRoost;
          } else {
            kind = SKY.PIGEONS;
            share = 0.22 * P.pigeonAir;
          }
        }
        const want = u < share * this.density * 1.4;
        const key = `${i}_${j}`;
        const f = this.flocks.get(key);
        if (want) {
          keys.add(key);
          if (!f && d > 150) {
            const roost = kind === SKY.CROWS ? this._roostIn(i, j) : null;
            if (roost !== null) this._make(kind, key, roost.x, roost.z, seed, roost.r);
            else this._make(kind, key, cx, cz, seed);
          } else if (f && f.dying && f.kind === kind && !f.settling) {
            f.dying = false;
            for (const b of f.birds) b.fadeTo = 1;
          }
        }
      }
    }
    for (const f of this.flocks.values()) {
      if (keys.has(f.key)) continue;
      const d = Math.hypot(f.cx - cam.x, f.cz - cam.z);
      if (d > (f.kind === SKY.GULLS ? far : range) + CELL) this._drop(f);
      else if (!f.dying) {
        f.dying = true;
        // a roost flock does not fade in the air: it spirals down and drops into the trees (see _move)
        if (f.roost > 0) f.settling = true;
        else for (const b of f.birds) b.fadeTo = 0;
      }
    }
  }

  /** @param {number} [roost] radius over a roost garden, or 0 */
  _make(kind, key, cx, cz, seed, roost = 0) {
    const W = this.world;
    const f = new SkyFlock(kind, key, cx, cz, seed);
    const R = f.rng;
    f.base = W.ground(cx, cz, 200);
    const roof = Math.max(22, W.top(cx, cz) - f.base);
    let n = 0;
    let sp = SP.PIGEON;
    switch (kind) {
      case SKY.PIGEONS:
        n = R.int(8, 26);
        f.R = R.range(30, 70);
        f.H = roof + R.range(15, 40);
        f.v = R.range(11, 14);
        break;
      case SKY.GULLS:
        n = R.int(2, 6);
        f.base = W.waterY(cx, cz);
        f.R = R.range(20, 60);
        f.H = R.range(12, 45);
        f.v = R.range(9, 12);
        break;
      case SKY.SWIFTS:
        n = R.int(5, 20);
        sp = SP.SWIFT;
        f.R = R.range(35, 80);
        f.H = this.pres.swiftLow > 0.5 ? roof + R.range(4, 15) : R.range(60, 130);
        f.v = R.range(16, 24);
        break;
      case SKY.CROWS:
        n = R.int(40, 120);
        sp = SP.CROW;
        f.R = roost > 0 ? roost * R.range(0.8, 1.15) : R.range(40, 90);
        f.H = roof + R.range(10, 35);
        f.v = R.range(10, 13);
        f.roost = roost;
        break;
      default:
        break;
    }
    n = Math.max(1, Math.round(n * Math.min(1.5, this.density / 0.7)));
    f.dir = R.chance(0.5) ? 1 : -1;
    f.th = R.range(0, TAU);
    for (let k = 0; k < n; k++) {
      const b = this.pool.length ? this.pool.pop().reset() : new Bird();
      b.u = R.next();
      b.phase = R.next();
      let s = sp;
      if (kind === SKY.GULLS) s = b.u < 0.5 ? SP.GULL_HERRING : b.u < 0.8 ? SP.GULL_BH : SP.GULL_COMMON;
      if (kind === SKY.CROWS && b.u < 0.25) s = SP.JACKDAW;
      b.sp = s;
      b.look = this._look(s, R.next());
      const look = LOOKS[b.look];
      b.fam = look.family || '';
      b.size = R.range(0.93, 1.07);
      b.lift = (b.fam ? LIFT[b.fam] * look.scale : look.stand * look.length) * b.size;
      b.state = ST.FLY;
      b.fold = 0;
      b.flap = 1;
      b.fade = 0;
      b.fadeTo = 1;
      f.birds.push(b);
      if (kind === SKY.GULLS) {
        // every gull on its own circle
        f.lag.push(R.range(0, TAU));
        f.dr.push(R.range(-0.5, 0.5) * f.R);
        f.dh.push(R.range(-8, 8));
      } else if (kind === SKY.SWIFTS) {
        f.lag.push(R.range(0, 1.2));
        f.dr.push(R.range(-12, 12));
        f.dh.push(R.range(-6, 6));
      } else {
        f.lag.push(R.range(0, kind === SKY.CROWS ? 2.5 : 0.7));
        f.dr.push(R.range(-6, 6) * (kind === SKY.CROWS ? 3 : 1));
        f.dh.push(R.range(-3, 3) * (kind === SKY.CROWS ? 3 : 1));
      }
    }
    this.flocks.set(key, f);
  }

  _look(sp, u) {
    switch (sp) {
      case SP.GULL_HERRING:
        return u < 1 / 3 ? LOOK.GULL_HERRING_YOUNG : LOOK.GULL_HERRING;
      case SP.GULL_BH:
        return this.pres && this.pres.hood ? LOOK.GULL_BH_SUMMER : LOOK.GULL_BH_WINTER;
      case SP.GULL_COMMON:
        return LOOK.GULL_COMMON;
      case SP.SWIFT:
        return LOOK.SWIFT;
      case SP.CROW:
        return LOOK.CROW;
      case SP.JACKDAW:
        return LOOK.JACKDAW;
      default: {
        const m = [LOOK.PIGEON_BLUE, LOOK.PIGEON_BLUE, LOOK.PIGEON_CHEQUER, LOOK.PIGEON_DARK, LOOK.PIGEON_PIED];
        return m[Math.min(m.length - 1, Math.floor(u * m.length))];
      }
    }
  }

  _drop(f) {
    for (const b of f.birds) this.pool.push(b);
    f.birds.length = 0;
    this.flocks.delete(f.key);
  }

  /** Move the birds of a flock along their circles. */
  _move(f, dt) {
    const t = this.time;
    // the circle wanders over its cell and drifts with the wind; screaming parties of swifts race along the
    // streets and over the roofs far beyond their cell
    const sw = f.kind === SKY.SWIFTS;
    const A = sw ? 170 : f.roost > 0 ? 25 : 60;
    const wf = sw ? 2.6 : 1;
    const wx = Math.sin(t * 0.011 * wf + f.wander) * A + this.wind.x * 4;
    const wz = Math.cos(t * 0.013 * wf + f.wander * 1.7) * A + this.wind.z * 4;
    const cx = f.cx + wx;
    const cz = f.cz + wz;
    // keep clear of the roofs (and domes) under the circle: sampled twice a second, followed smoothly
    f.floorT -= dt;
    if (f.floorT <= 0) {
      f.floorT = 0.5;
      const W = this.world;
      // a ring a little wider than the circle, so the flock is up before it gets there
      let top = W.top(cx, cz);
      const rings = f.settling ? 2 : 3;
      for (let ring = 0; ring < rings; ring++) {
        const r = f.settling
          ? f.R * (ring ? 1.25 : 0.5)
          : (f.R + (f.kind === SKY.GULLS ? 0.5 * f.R : 15)) * (ring ? 1 : 0.5) + ring * ring * 25;
        const n = 6 + ring * 8;
        for (let k = 0; k < n; k++) {
          const a = ((k + ring * 0.5) / n) * TAU;
          top = Math.max(top, W.top(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
        }
      }
      f.floor = top + 8;
      if (f.floorS === -Infinity) f.floorS = f.floor;
    }
    if (f.settling) {
      // the roost at nightfall: the flock spirals down over the garden into the crowns (about 20 m), and only
      // there, among the branches, do the birds go out of sight
      f.settleT += dt;
      f.H = Math.max(18, f.H - dt * 1.5);
      f.R = Math.max(25, f.R - dt * 4);
      if (f.H <= 22 || f.settleT > 45) for (const b of f.birds) b.fadeTo = 0;
    }
    f.floorS += Math.max(-dt * 2, Math.min(dt * 8, f.floor - f.floorS));
    const w = (f.v / f.R) * f.dir;
    f.th += w * dt;
    for (let k = 0; k < f.birds.length; k++) {
      const b = f.birds[k];
      const s = SPECIES[b.sp];
      let th;
      let R;
      if (f.kind === SKY.GULLS) {
        // own circles, own speeds
        R = Math.max(12, f.R + f.dr[k]);
        th = f.lag[k] + ((f.v * f.dir * (0.8 + 0.4 * b.u)) / R) * t;
      } else {
        R = Math.max(8, f.R + f.dr[k] + Math.sin(t * 0.7 + b.u * 30) * (f.kind === SKY.SWIFTS ? 10 : 2));
        th = f.th - f.lag[k] * f.dir;
      }
      const y = f.base + f.H + f.dh[k] + Math.sin(t * (f.kind === SKY.SWIFTS ? 1.3 : 0.4) + b.u * 20) * (f.kind === SKY.SWIFTS ? 6 : 1.5);
      b.x = cx + Math.cos(th) * R;
      b.z = cz + Math.sin(th) * R;
      b.y = Math.max(y, f.floorS + f.dh[k] * 0.3);
      // heading along the tangent, banked into the turn
      const dir = f.dir;
      const tx = -Math.sin(th) * dir;
      const tz = Math.cos(th) * dir;
      b.yaw = Math.atan2(tx, -tz);
      const v = f.v;
      b.roll = Math.atan((v * v) / (R * G)) * (dir > 0 ? 1 : -1) * 0.8;
      b.pitch = 0;
      const gl = s.glide;
      const wave = Math.sin(t * (0.35 + b.u * 0.3) + b.u * 40);
      const want = wave > 1 - 2 * gl ? 0.08 : 1;
      b.flap += (want - b.flap) * Math.min(1, dt * 3);
    }
  }

  /** Write the birds into the renderer's buckets. */
  write(sink, view, D) {
    for (const f of this.flocks.values()) for (let k = 0; k < f.birds.length; k++) writeBird(sink, f.birds[k], view, D, true);
  }
}
