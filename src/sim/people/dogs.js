/**
 * Dogs on leads (life.md 6.5 "dog walkers"): one dog per walker, small breeds 55 %, medium 30 %, large 15 %, on
 * a lead of 1.5-3 m. The walker is an ordinary agent of the crowd with the role `DOG_WALKER` (the left hand
 * holds the lead: rig.js `ACT.LEAD`); this file owns the dog: it trots a little ahead on the lead side, stops
 * to sniff when the walker halts (5-40 s at walls, posts and kerbs), sits down when the halt is long, and is
 * drawn with its lead by the gear renderer (gear.js `DOG`, `DOG_SMALL`, `DOG_SIT`, `LEAD`). The coat decides the
 * breed's ears and tail (`COATS`), the size its build.
 */
import { ROLE, applyRole } from './roles.js';
import { LAYOUT, STRIDE } from './look.js';
import { GEAR, DOG, VARIANT } from './gear.js';
import { ZONE } from './demand.js';
import { BLOCK } from './places.js';

const L = LAYOUT;
const MAX = 160;
/** `crowd.why` of a walker halted for the dog. */
export const WHY_DOG = 14;
const MODE_WALK = 1;
const MODE_STAND = 2;
/** Two walkers with dogs closer than this let them meet (metres between the walkers). */
const MEET_R = 4.2;

const PRICK = VARIANT.DOG_PRICK;
const DROP = VARIANT.DOG_DROP;
/** Coats: [body, markings] in sRGB, then the ears and tail that go with the coat on a small dog and on a larger one. */
const COATS = [
  [0xe8e2d4, 0xe8e2d4, PRICK, PRICK], // white (spitz, westie; samoyed)
  [0xc9a26a, 0xf0e8d8, DROP, PRICK], // tan and white (jack russell; akita)
  [0x2a2420, 0xb88a55, DROP, PRICK], // black and tan (dachshund; shepherd)
  [0xc9a067, 0xc9a067, DROP, DROP], // golden (spaniel; retriever, labrador)
  [0x3a3632, 0xd8d3c8, PRICK, PRICK], // black and white (papillon; husky, collie)
  [0x8a8479, 0xe8e2d4, DROP, PRICK], // grey and white (schnauzer; husky)
  [0x6b4a2e, 0x6b4a2e, DROP, DROP], // brown (poodle; pointer)
  [0x1e1c1a, 0x1e1c1a, PRICK, DROP], // black (scottie; labrador)
  [0xb8763a, 0xf0e8d8, PRICK, PRICK], // red and white (corgi, pomeranian; shiba)
  [0xd9c7a0, 0xd9c7a0, DROP, DROP], // cream (pug; labrador)
];
const LEADS = [0x8a1e2b, 0x1e1f22, 0x2b4a7a, 0x2e6c54, 0xc77a1e, 0x4a3325];

/**
 * The share of people walking alone on a pavement of `zone` who have a dog with them: 1 walker in 12 on the
 * ordinary streets at 07-09 and 19-23, 1 in 40 otherwise (life.md 6.5); yards, embankments and garden paths as
 * the ordinary streets, main streets half of it, none on Nevsky and the pedestrian streets.
 * @param {number} zone ZONE.* @param {number} hour 0..24
 */
export function dogShare(zone, hour) {
  const h = ((hour % 24) + 24) % 24;
  const peak = (h >= 7 && h < 9) || (h >= 19 && h < 23);
  let k = peak ? 1 / 12 : 1 / 40;
  if (h >= 1 && h < 6) k = 1 / 60;
  switch (zone) {
    case ZONE.C:
    case ZONE.D:
    case ZONE.EMB:
    case ZONE.NEVA:
    case ZONE.E:
    case ZONE.GARDEN:
    case ZONE.NIGHT:
      return k;
    case ZONE.B:
    case ZONE.SQUARE:
      return k * 0.5;
    default:
      return 0;
  }
}

/** The size of a dog from a number 0..1: scale of the model (1 = 0.6 m at the shoulder). */
export function dogScale(u) {
  // small 0.25-0.35 m at the shoulder, medium 0.45-0.55, large 0.55-0.65
  if (u < 0.55) return (0.25 + (0.1 * u) / 0.55) / DOG.back;
  if (u < 0.85) return (0.45 + (0.1 * (u - 0.55)) / 0.3) / DOG.back;
  return (0.55 + (0.1 * (u - 0.85)) / 0.15) / DOG.back;
}

const _put = { scale: 1, tint: 0xffffff, tint2: 0xffffff, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, aux: 0, stretch: 1, pose: 0, drop: 0 };
const _lead = { scale: 1, tint: 0xffffff, tint2: 0xffffff, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, aux: 0, stretch: 1, pose: 0, drop: 0 };

/** Below this scale a dog has the build of a small breed (0.4 m at the shoulder). */
const SMALL = 0.4 / DOG.back;

export class Dogs {
  /** @param {import('./crowd.js').Crowd} host */
  constructor(host) {
    this.host = host;
    /** Setting: how many (1 = life.md). */
    this.density = 1;
    /** Agents with a dog. */
    this.owner = new Int32Array(MAX).fill(-1);
    this.gen = new Int32Array(MAX);
    this.n = 0;
    this.x = new Float32Array(MAX);
    this.z = new Float32Array(MAX);
    this.yaw = new Float32Array(MAX); // heading as atan2(hx, -hz)
    this.v = new Float32Array(MAX);
    this.phase = new Float32Array(MAX);
    this.scale = new Float32Array(MAX);
    this.coat = new Uint8Array(MAX);
    this.leadTint = new Int32Array(MAX);
    this.len = new Float32Array(MAX);
    this.ahead = new Float32Array(MAX);
    this.side = new Float32Array(MAX);
    this.pose = new Float32Array(MAX); // head down, radians
    this.sit = new Float32Array(MAX); // 0 standing .. 1 sitting
    this.t = new Float32Array(MAX); // seconds in this halt
    this.tx = new Float32Array(MAX);
    this.tz = new Float32Array(MAX);
    this.halt = new Uint8Array(MAX);
    this.check = new Float32Array(MAX);
    this.bark = new Float32Array(MAX);
    // two dogs meeting (life.md 6.5): seconds until this one may greet again, the walker of the dog it met
    // last, and whether the present halt is a greeting
    this.met = new Float32Array(MAX);
    this.mate = new Int32Array(MAX).fill(-1);
    this.greet = new Uint8Array(MAX);
    this.meetings = 0;
    this.drawn = 0;
  }

  /** Has the agent a dog? */
  has(i) {
    return this.host.role[i] === ROLE.DOG_WALKER;
  }

  /**
   * Give the walker `i` a dog.
   * @param {number} i agent @param {{next: () => number}} rng
   * @returns {boolean}
   */
  give(i, rng) {
    if (this.n >= MAX) return false;
    const H = this.host;
    const o = i * STRIDE;
    const res = applyRole(H.rec, o, ROLE.DOG_WALKER, rng, { temp: H.weather.temp });
    H.role[i] = ROLE.DOG_WALKER;
    H.act[i] = res.act;
    H.arms[i] = H.armsWalk[i] = res.arms;
    H.umb[i] = -1;
    // 1.0-1.3 m/s (life.md 6.5)
    H.vPref[i] = 1.0 + 0.3 * rng.next();
    H.nextStop[i] = 12 + rng.next() * 50;
    const k = this.n++;
    this.owner[k] = i;
    this.gen[k] = H.gen[i];
    this.scale[k] = dogScale(rng.next());
    this.coat[k] = Math.floor(rng.next() * COATS.length) % COATS.length;
    this.leadTint[k] = LEADS[Math.floor(rng.next() * LEADS.length) % LEADS.length];
    this.len[k] = 1.5 + 1.5 * rng.next();
    this.ahead[k] = 0.45 + 0.7 * rng.next();
    this.side[k] = 0.45 + 0.35 * rng.next();
    this.x[k] = H.x[i] + H.hx[i] * this.ahead[k] + H.hz[i] * this.side[k];
    this.z[k] = H.z[i] + H.hz[i] * this.ahead[k] - H.hx[i] * this.side[k];
    this.yaw[k] = Math.atan2(H.hx[i], -H.hz[i]);
    this.v[k] = 0;
    this.phase[k] = rng.next();
    this.pose[k] = 0;
    this.sit[k] = 0;
    this.t[k] = 0;
    this.halt[k] = 0;
    this.check[k] = rng.next();
    this.bark[k] = 40 + rng.next() * 200;
    this.met[k] = 4 + rng.next() * 6;
    this.mate[k] = -1;
    this.greet[k] = 0;
    return true;
  }

  /**
   * Where the dog of walker `i` would go to sniff: a point at the wall or the kerb beside the walker.
   * @param {number} i agent @param {{next: () => number}} rng @param {{x: number, z: number}} out
   * @returns {boolean} false when there is no free ground beside
   */
  sniffPoint(i, rng, out) {
    const H = this.host;
    const P = H.places;
    const hx = H.hx[i];
    const hz = H.hz[i];
    const first = rng.next() < 0.5 ? 1 : -1;
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? first : -first;
      const d = 1.0 + 0.8 * rng.next();
      const a = 0.5 + 0.7 * rng.next();
      // left of the heading is (hz, -hx)
      const x = H.x[i] + hx * a + s * hz * d;
      const z = H.z[i] + hz * a - s * hx * d;
      if (P && P.blockedAt(x, z) !== BLOCK.FREE) continue;
      out.x = x;
      out.z = z;
      return true;
    }
    return false;
  }

  /**
   * Two dogs meeting: when another walker with a dog passes close by, both stop for a few seconds and the dogs
   * go nose to nose between them (life.md 6.5).
   * @param {number} k dog whose walker is walking
   */
  _meet(k) {
    const H = this.host;
    const i = this.owner[k];
    if (H.cursors[i].onStep) return;
    const P = H.places;
    // where the walker comes to a halt (they slow down at 3 m/s2): the dogs meet between the two halted walkers
    const bi = (H.v[i] * H.v[i]) / 6;
    const xi = H.x[i] + H.hx[i] * bi;
    const zi = H.z[i] + H.hz[i] * bi;
    for (let q = 0; q < this.n; q++) {
      if (q === k || this.met[q] > 0 || this.halt[q]) continue;
      const j = this.owner[q];
      if (H.mode[j] !== MODE_WALK || j === this.mate[k] || H.cursors[j].onStep) continue;
      const bj = (H.v[j] * H.v[j]) / 6;
      const dx = H.x[j] + H.hx[j] * bj - xi;
      const dz = H.z[j] + H.hz[j] * bj - zi;
      const d = Math.hypot(dx, dz);
      if (d > MEET_R || Math.abs(H.y[j] - H.y[i]) > 0.5) continue;
      // not every pair is curious: half pass each other by
      if (H.rng.next() < 0.5) {
        this.mate[k] = j;
        this.mate[q] = i;
        continue;
      }
      // noses together half way, each dog on its walker's side (the model is about a metre long at scale 1):
      // room for each dog between the noses and its walker's feet, and no further than its lead reaches
      const gk = 0.5 * DOG.length * this.scale[k] + 0.05;
      const gq = 0.5 * DOG.length * this.scale[q] + 0.05;
      if (d < 4 * Math.max(gk, gq) + 0.3) continue;
      if (d * 0.5 - gk > this.len[k] * 0.95 - 0.05 || d * 0.5 - gq > this.len[q] * 0.95 - 0.05) continue;
      const mx = xi + dx * 0.5;
      const mz = zi + dz * 0.5;
      if (P && P.blockedAt(mx, mz) !== BLOCK.FREE) continue;
      const ux = dx / d;
      const uz = dz / d;
      const t = 6 + 9 * H.rng.next();
      H._startStand(i, WHY_DOG, t, mx - ux * gk, mz - uz * gk);
      if (H.mode[i] !== MODE_STAND) return;
      H._startStand(j, WHY_DOG, t, mx + ux * gq, mz + uz * gq);
      this.met[k] = this.met[q] = 90;
      this.mate[k] = j;
      this.mate[q] = i;
      if (H.mode[j] === MODE_STAND) {
        this.greet[k] = this.greet[q] = 1;
        this.meetings++;
        // one of them has something to say
        this.bark[k] = Math.min(this.bark[k], 1 + 3 * H.rng.next());
      }
      return;
    }
  }

  /** @param {number} dt seconds */
  update(dt) {
    const H = this.host;
    const P = H.places;
    for (let k = 0; k < this.n; k++) {
      const i = this.owner[k];
      if (H.mode[i] === 0 || H.gen[i] !== this.gen[k] || H.role[i] !== ROLE.DOG_WALKER) {
        // the walker is gone: so is the dog
        this._drop(k);
        k--;
        continue;
      }
      const hx = H.hx[i];
      const hz = H.hz[i];
      const sc = this.scale[k];
      const halted = H.mode[i] === MODE_STAND && H.why[i] === WHY_DOG;
      if (halted && !this.halt[k]) {
        this.halt[k] = 1;
        this.t[k] = 0;
        this.tx[k] = H.tx[i];
        this.tz[k] = H.tz[i];
      } else if (!halted && this.halt[k]) {
        this.halt[k] = 0;
        this.greet[k] = 0;
      }
      if (this.met[k] > 0) this.met[k] -= dt;
      const greet = halted && this.greet[k] === 1;
      let tx;
      let tz;
      let sitting = 0;
      let nose = 0;
      if (halted) {
        this.t[k] += dt;
        tx = this.tx[k];
        tz = this.tz[k];
        // a long halt: the dog has done sniffing and sits down by the walker
        const left = H.timer[i];
        if (!greet && this.t[k] > 14 && left > 3) {
          tx = H.x[i] + hz * 0.55;
          tz = H.z[i] - hx * 0.55;
          sitting = 1;
        } else nose = 1;
      } else {
        // a little ahead on the lead side; back to heel in a squeeze or on a crossing
        this.check[k] -= dt;
        if (this.check[k] <= 0) {
          this.check[k] = 0.6;
          const ax = H.x[i] + hx * this.ahead[k] + hz * Math.abs(this.side[k]);
          const az = H.z[i] + hz * this.ahead[k] - hx * Math.abs(this.side[k]);
          const bx = H.x[i] + hx * this.ahead[k] - hz * Math.abs(this.side[k]);
          const bz = H.z[i] + hz * this.ahead[k] + hx * Math.abs(this.side[k]);
          const fa = !P || P.blockedAt(ax, az) === BLOCK.FREE;
          const fb = !P || P.blockedAt(bx, bz) === BLOCK.FREE;
          const s = Math.abs(this.side[k]);
          this.side[k] = fa ? s : fb ? -s : s * 0.001;
        }
        if (this.met[k] <= 0 && ((H._frame + k) & 7) === 0 && H.mode[i] === MODE_WALK) this._meet(k);
        const sd = this.side[k];
        tx = H.x[i] + hx * this.ahead[k] + hz * sd;
        tz = H.z[i] + hz * this.ahead[k] - hx * sd;
      }
      let dx = tx - this.x[k];
      let dz = tz - this.z[k];
      const d = Math.hypot(dx, dz);
      // trots to its place: faster the further it is behind (small dogs run to keep up)
      const vmax = halted ? 1.1 : Math.max(2.6, H.v[i] + 1.2);
      let v = Math.min(vmax, d * 3.2);
      if (d < 0.06) v = 0;
      this.v[k] += (v - this.v[k]) * Math.min(1, dt * 8);
      v = this.v[k];
      if (d > 1e-4 && v > 0) {
        const step = Math.min(d, v * dt);
        const nx = this.x[k] + (dx / d) * step;
        const nz = this.z[k] + (dz / d) * step;
        if (P && P.blockedAt(nx, nz) === BLOCK.BUILDING) {
          // a wall in the way (the corner of a house the walker has just turned): to heel instead
          const wx = H.x[i] - this.x[k];
          const wz = H.z[i] - this.z[k];
          const wd = Math.hypot(wx, wz);
          if (wd > 0.3) {
            this.x[k] += (wx / wd) * step;
            this.z[k] += (wz / wd) * step;
          }
        } else {
          this.x[k] = nx;
          this.z[k] = nz;
        }
      }
      // never further than the lead lets it
      dx = this.x[k] - H.x[i];
      dz = this.z[k] - H.z[i];
      const far = Math.hypot(dx, dz);
      const reach = this.len[k] * 0.95;
      if (far > reach) {
        this.x[k] = H.x[i] + (dx / far) * reach;
        this.z[k] = H.z[i] + (dz / far) * reach;
      }
      // faces where it goes; at rest, its walker when sitting, the scent when sniffing
      let want = this.yaw[k];
      if (v > 0.25 && d > 0.15) want = Math.atan2(tx - this.x[k], -(tz - this.z[k]));
      else if (sitting) want = Math.atan2(H.x[i] - this.x[k], -(H.z[i] - this.z[k]));
      else if (greet && this.mate[k] >= 0) want = Math.atan2(H.x[this.mate[k]] - this.x[k], -(H.z[this.mate[k]] - this.z[k]));
      else if (!halted) want = Math.atan2(hx, -hz);
      let dy = want - this.yaw[k];
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      this.yaw[k] += dy * Math.min(1, dt * 7);
      this.phase[k] = (this.phase[k] + (v * dt) / (0.85 * sc + 0.12)) % 1;
      const still = v < 0.2 && d < 0.3;
      // (the nose to the ground at a scent, level with the other dog's in a greeting)
      this.pose[k] += ((greet ? 0.22 : nose && still ? 0.85 : nose ? 0.35 : 0) - this.pose[k]) * Math.min(1, dt * 4);
      this.sit[k] += ((sitting && still ? 1 : 0) - this.sit[k]) * Math.min(1, dt * 5);
      // a bark now and then where the player can hear it
      this.bark[k] -= dt;
      if (this.bark[k] <= 0) {
        this.bark[k] = 60 + 240 * ((this.phase[k] * 7.13 + this.len[k]) % 1);
        const A = H.ctx && H.ctx.audio;
        const ex = this.x[k] - H.px;
        const ez = this.z[k] - H.pz;
        if (A && typeof A.has === 'function' && A.has('dog.bark') && ex * ex + ez * ez < 35 * 35) A.playAt('dog.bark', { x: this.x[k], y: H.y[i] + 0.3, z: this.z[k] });
      }
    }
  }

  _drop(k) {
    const last = --this.n;
    if (k !== last) {
      for (const a of [this.owner, this.gen, this.x, this.z, this.yaw, this.v, this.phase, this.scale, this.coat, this.leadTint, this.len, this.ahead, this.side, this.pose, this.sit, this.t, this.tx, this.tz, this.halt, this.check, this.bark, this.met, this.mate, this.greet]) a[k] = a[last];
    }
    this.owner[last] = -1;
  }

  /**
   * Dogs and leads into the gear renderer.
   * @param {import('./gearRender.js').GearRenderer} G @param {number} distance metres
   */
  draw(G, distance) {
    const H = this.host;
    const D = Math.min(distance, H.drawDist);
    let drawn = 0;
    for (let k = 0; k < this.n; k++) {
      const i = this.owner[k];
      const m = H.mode[i];
      if (m !== MODE_WALK && m !== MODE_STAND) continue;
      const x = this.x[k];
      const z = this.z[k];
      const y = H.y[i];
      const dx = x - H.camX;
      const dz = z - H.camZ;
      const d = Math.hypot(dx, dz, y - H.camY);
      if (d > D) continue;
      if (H._hasCam && !H.visible(x, y, z) && !H.visible(H.x[i], y, H.z[i])) continue;
      const fade = d > D - 12 ? Math.max(0, (D - d) / 12) : 1;
      const sc = this.scale[k];
      const coat = COATS[this.coat[k]];
      // the figures' yaw: faces (-sin, -cos); the dog's heading is atan2(hx, -hz)
      const yawRec = -this.yaw[k];
      const sitting = this.sit[k] > 0.5;
      _put.scale = sc;
      _put.tint = coat[0];
      _put.tint2 = coat[1];
      _put.fade = fade;
      _put.phase = this.phase[k];
      _put.spin = sitting ? 0 : 0.62 * Math.min(1, this.v[k] / 0.9);
      _put.pose = sitting ? 0 : this.pose[k];
      _put.drop = sitting ? 0.25 : this.halt[k] ? 0.5 : 0.3;
      const small = sc < SMALL;
      _put.aux = coat[small ? 2 : 3];
      G.put(sitting ? GEAR.DOG_SIT : small ? GEAR.DOG_SMALL : GEAR.DOG, x, y, z, yawRec, _put);
      drawn++;
      if (d > 70) continue;
      // the lead: from the walker's left hand to the collar
      const kH = H.rec[i * STRIDE + L.H] / 1.75;
      const fy = H.yaw[i];
      const c = Math.cos(fy);
      const s = Math.sin(fy);
      const bx = -0.25 * kH;
      const bz = -0.16 * kH;
      const hxw = H.x[i] + c * bx + s * bz;
      const hzw = H.z[i] - s * bx + c * bz;
      const hyw = y + 0.9 * kH;
      // (to the ring at the nape: aimed at the middle of the neck it went into the shoulders on its way)
      const fwd = sitting ? 0.04 : -DOG.collarZ - 0.065;
      const cx = x + Math.sin(this.yaw[k]) * fwd * sc;
      const cz = z - Math.cos(this.yaw[k]) * fwd * sc;
      const cy = y + (sitting ? 0.685 : DOG.collarY + 0.075 - 0.28 * this.pose[k]) * sc;
      const ex = cx - hxw;
      const ez = cz - hzw;
      const eh = Math.hypot(ex, ez);
      const dist = Math.hypot(eh, cy - hyw);
      if (dist < 0.05) continue;
      // a slack lead sags
      const slack = Math.max(0, Math.min(1, (this.len[k] - dist) / this.len[k]));
      _lead.scale = 1 + 1.3 * slack;
      _lead.stretch = dist / _lead.scale;
      _lead.pitch = Math.atan2(cy - hyw, eh);
      _lead.tint = this.leadTint[k];
      _lead.fade = fade;
      // the lead's -z end points at the collar: the figures' yaw of the direction (ex, ez)
      G.put(GEAR.LEAD, hxw, hyw, hzw, Math.atan2(-ex, -ez), _lead);
    }
    this.drawn = drawn;
  }

  stats() {
    return { dogs: this.n, drawn: this.drawn, meetings: this.meetings };
  }
}
